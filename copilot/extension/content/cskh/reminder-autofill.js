// Arrival auto-fill and send detection for homework reminders.
// Arrive at a person from the list ⇒ frame must be this conversation and stable ~1 s, live-check new messages,
// then pre-fill the chosen reminder (composer must be empty). The person reads and presses Send;
// we see "composer emptied + one more page message" ⇒ mark reminded and move on. Never sends.

import { callCopilotApi } from "../shared/api.js";
import { appState, getPanelMode, requestRender } from "../shared/app-state.js";
import {
  countPageMessages,
  fillEmptyReplyComposer,
  getReplyComposer,
  isFrameShowingConversation,
  setFrameMismatchListener,
} from "../shared/pancake-dom.js";
import { draftCustomSentence, markReminder } from "./reminder-actions.js";
import { fillReminderTemplate } from "./reminder-fill.js";
import { isDue, needsReview, seriesForRow } from "./reminder-rules.js";
import {
  advanceWebRun,
  checkNewMessages,
  checkSinceLastScan,
  isRunItemStillDue,
  moveOnIfDone,
} from "./reminder-runs.js";
import {
  findReminderRow,
  getWebRunItem,
  getWorkState,
  groupRun,
  reminderState,
  webRun,
} from "./reminder-store.js";
import { hasRecentSendFailure } from "./send-failure.js";

const STABLE_CHECKS_BEFORE_FILL = 3;

// thầy 02/12: "cần xem" waits for a human choice unless already reviewed today.
export const isWaitingForReview = (row) =>
  needsReview(row) && reminderState.w[row.conv]?.daXem !== reminderState.ds?.ngay;

function autoFillOnArrival() {
  const activeId = appState.activeConvId;
  if (!reminderState.cho || reminderState.cho !== activeId || getPanelMode() !== "cskh") return;
  const row = findReminderRow(activeId);
  if (!row || !isDue(row)) {
    reminderState.cho = null;
    return;
  }
  const textarea = getReplyComposer();
  if (!textarea) return;
  // kẽ hở 3: frame must be this conversation, stable for 3 checks in a row (~1 s).
  if (!isFrameShowingConversation(activeId)) {
    reminderState.on = 0;
    return;
  }
  reminderState.on = (reminderState.on || 0) + 1;
  if (reminderState.on < STABLE_CHECKS_BEFORE_FILL) return;

  const runItem = getWebRunItem()?.conv === activeId ? getWebRunItem() : null;
  // thầy 02/12 13h: the student replied / sent homework today ⇒ never fill. The scanner runs every 2 min;
  // here we also live-check messages since the last scan, also when opened from the list.
  if (!runItem) {
    const check = reminderState.kiem?.conv === activeId ? reminderState.kiem : null;
    if (!check) {
      if (reminderState.ds?.quetLuc) {
        checkSinceLastScan(activeId);
        return;
      }
      reminderState.kiem = { conv: activeId, tt: "ok" };
    } else if (check.tt === "dang") {
      return;
    } else if (check.tt === "xet") {
      reminderState.cho = null;
      reminderState.on = 0;
      return; // the panel shows "vừa có tin mới", the person decides
    } else if (check.tt === "loi") {
      return; // 14/12: could not check ⇒ never fill; the panel offers "Kiểm lại" / "Đã đọc, vẫn điền"
    }
  }

  if (isWaitingForReview(row)) {
    // Stop here; a sentence chosen on the web (if any) is only kept ready for the person.
    reminderState.cho = null;
    reminderState.on = 0;
    const work = getWorkState(row);
    if (runItem) {
      if (runItem.kieu === "rieng") {
        if (runItem.txt) work.txt = runItem.txt;
      } else {
        work.s = seriesForRow(row, runItem.s);
        work.i = runItem.i;
        work.k = runItem.k || "";
      }
    }
    requestRender();
    return;
  }

  // kẽ hở 2: sentence fixed in a web run ⇒ live-check new messages first; new messages wait for a human.
  if (runItem) {
    const check = reminderState.kiem?.conv === activeId ? reminderState.kiem : null;
    if (!check) {
      checkNewMessages(activeId);
      return;
    }
    if (!(check.tt === "ok" || check.tt === "dien")) return;
  }

  reminderState.cho = null;
  reminderState.on = 0;
  const work = getWorkState(row);
  if (runItem) {
    // Pre-draft the next "machine draft" person of the run so arriving there needs no ~10 s wait.
    const nextMachine = (reminderState.ds?.luot?.ds || [])
      .slice(webRun.i + 1)
      .find((item) => item.may && isRunItemStillDue(item));
    reminderState.truoc ??= {};
    if (nextMachine && !reminderState.truoc[nextMachine.conv]) {
      reminderState.truoc[nextMachine.conv] = 1;
      // Server remembers the draft for the day; nothing is shown or filled here.
      callCopilotApi("/api/nhac-tra-bai/xem", "POST", { conv: nextMachine.conv, soan: 1 });
    }
    if (runItem.kieu === "rieng") {
      work.rieng = true;
      if (runItem.txt) work.txt = runItem.txt;
    } else {
      work.rieng = false;
      work.s = seriesForRow(row, runItem.s);
      work.i = runItem.i;
      work.k = runItem.k || "";
    }
  }
  if (work.dien || work.daGui || textarea.value.trim() || (work.rieng && !runItem && !row.cr)) return;

  if (work.rieng && !work.txt) {
    // Custom sentence by the machine: fill only after the draft arrives; on error CSKH types or presses Soạn.
    const machineDrafts = runItem ? runItem.may : row.cr;
    if (machineDrafts && activeId === row.conv) {
      draftCustomSentence(row).then((ok) => {
        if (!ok || appState.activeConvId !== row.conv || !isFrameShowingConversation(row.conv)) return;
        const composer = getReplyComposer();
        if (!composer || composer.value.trim() || work.dien) return;
        const before = countPageMessages();
        const result = fillEmptyReplyComposer(work.txt, row.conv);
        if (result.loi) work.msg = result.loi;
        else {
          work.dien = true;
          work.n0 = before;
        }
        requestRender();
      });
    } else {
      work.msg = "Chưa có câu riêng.";
      requestRender();
    }
    return;
  }

  const before = countPageMessages();
  if (work.rieng) {
    const result = fillEmptyReplyComposer(work.txt, row.conv);
    if (result.loi) work.msg = result.loi;
    else {
      work.dien = true;
      work.n0 = before;
    }
    requestRender();
    return;
  }
  fillReminderTemplate(row, work).then((result) => {
    if (!result.loi) {
      work.msg = "";
      work.dien = true;
      work.mau = result.mau;
      work.n0 = before;
    } else {
      work.msg = result.loi;
    }
    requestRender();
  });
}

// 15/12 Uỷ ban đợt 4 mục 2: the message HAS gone. "Đã nhắc" (and the next person of a run) only once the server wrote it;
// until then the card says "đang ghi…", and on error "Tin ĐÃ gửi, chỉ chưa ghi được" with "Ghi lại", never "Điền /x".
export async function recordSentReminder(row) {
  const work = getWorkState(row);
  if (!work.daGui || work.daGui.dang) return;
  work.daGui.dang = true;
  work.daGui.loi = "";
  requestRender();
  const isRunPerson = getWebRunItem()?.conv === row.conv;
  const ok = await markReminder(row, "da", work.daGui.extra);
  work.daGui.dang = false;
  if (!ok) {
    work.daGui.loi = work.msg || "Máy chủ chưa trả lời";
    work.msg = "";
    requestRender(); // the run stays on this person
    return;
  }
  delete work.daGui;
  if (isRunPerson && webRun.chay) {
    webRun.i++;
    setTimeout(advanceWebRun, 700);
  } else {
    moveOnIfDone(row.conv);
  }
}

function detectReminderSent() {
  const activeId = appState.activeConvId;
  if (!activeId || getPanelMode() !== "cskh") return;
  const row = findReminderRow(activeId);
  const work = row && reminderState.w[row.conv];
  if (!work?.dien) return;
  const textarea = getReplyComposer();
  const isEmpty = textarea && !textarea.value.trim();

  if (isEmpty && countPageMessages() > work.n0 && isFrameShowingConversation(row.conv)) {
    if (hasRecentSendFailure(row.conv)) {
      work.dien = false; // Facebook / Pancake just reported a failed send ⇒ do not mark reminded
      work.du = 0;
      return;
    }
    work.du = (work.du || 0) + 1;
    if (work.du < 3) return; // wait ~2 s for a failure notice before recording
    work.dien = false;
    work.du = 0;
    work.trong = 0;
    reminderState.vuaDa = { conv: row.conv, luc: Date.now() };
    work.daGui = { extra: work.rieng ? { rieng: true } : { s: work.s, i: work.i, k: work.k }, loi: "" };
    recordSentReminder(row);
  } else if (isEmpty && isFrameShowingConversation(row.conv)) {
    // thầy 01/12: deleted the filled text ⇒ empty ~6 s with no new message = drop the "filled" state.
    work.trong = (work.trong || 0) + 1;
    if (work.trong >= 7) {
      work.dien = false;
      work.trong = 0;
      work.msg = "";
      requestRender();
    }
  } else {
    work.du = 0;
    work.trong = 0;
  }
}

// While waiting for Pancake to open the right person, redraw now and then so "Mở lại" appears.
function redrawWhileWaiting() {
  if (getPanelMode() !== "cskh" || reminderState.boLy != null) return;
  const runItem = getWebRunItem();
  if (runItem && !isFrameShowingConversation(runItem.conv) && Date.now() - (reminderState.veLuc || 0) > 2000) {
    reminderState.veLuc = Date.now();
    requestRender();
    return;
  }
  const waitingGroupRun =
    groupRun.chay &&
    reminderState.tab === "nhac" &&
    !isFrameShowingConversation(groupRun.muc) &&
    Date.now() - (reminderState.choLuc || 0) < 12000;
  if (waitingGroupRun && Date.now() - (reminderState.veLuc || 0) > 2000) {
    reminderState.veLuc = Date.now();
    requestRender();
  }
}

export function startReminderAutofill() {
  setFrameMismatchListener(() => {
    reminderState.lech = Date.now();
    requestRender();
  });
  setInterval(autoFillOnArrival, 300);
  setInterval(detectReminderSent, 900);
  setInterval(redrawWhileWaiting, 1000);
}
