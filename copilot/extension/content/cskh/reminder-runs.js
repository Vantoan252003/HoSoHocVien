// Reminder runs: (1) the run chosen on web Hồ sơ (fixed sentences + order, 30/11) and
// (2) "Làm" over one list group (02/12). The machine opens people one by one; whether it fills follows the
// usual rules (template / machine draft / "cần xem" never fills). Skipping always needs a reason; nothing is sent.

import { callCopilotApi } from "../shared/api.js";
import { appState, requestRender } from "../shared/app-state.js";
import { getRunGroup, isDue, RUN_SKIP_REASONS } from "./reminder-rules.js";
import {
  findReminderRow,
  getWebRunItem,
  getWorkState,
  goToConversation,
  groupRun,
  persistGroupRun,
  persistWebRun,
  reloadRemindersNow,
  reminderState,
  webRun,
} from "./reminder-store.js";

export const isRunItemStillDue = (item) => {
  const row = findReminderRow(item.conv);
  return Boolean(row) && isDue(row);
};

export const getGroupRunRemaining = () =>
  getRunGroup(reminderState.ds?.ds, groupRun.nhom).filter((row) => !groupRun.qua[row.conv]);

export function stopGroupRun(finished) {
  groupRun.chay = false;
  groupRun.muc = "";
  reminderState.boLy = null;
  reminderState.diXong = finished ? groupRun.nhom : null;
  persistGroupRun();
  requestRender();
}

export async function advanceGroupRun() {
  reminderState.boLy = null;
  reminderState.choLuc = Date.now();
  await reloadRemindersNow();
  if (!groupRun.chay) {
    requestRender();
    return;
  }
  const next = getGroupRunRemaining()[0];
  if (!next) {
    stopGroupRun(true);
    return;
  }
  groupRun.muc = next.conv;
  reminderState.diDaMo = next.conv;
  persistGroupRun();
  if (next.conv === appState.activeConvId) {
    reminderState.cho = next.conv;
    reminderState.kiem = null;
    reminderState.on = 0;
  } else {
    goToConversation(next.conv);
  }
  requestRender();
}

export function startGroupRun(groupKey) {
  if (webRun.chay) return;
  Object.assign(groupRun, { chay: true, nhom: groupKey, ngay: reminderState.ds.ngay, muc: "", qua: {} });
  reminderState.diXong = null;
  reminderState.diDaMo = null;
  advanceGroupRun();
}

// The current person is no longer due (reminded, paused, stopped, moved to Gmail, replied) ⇒ next person.
export function moveOnIfDone(conversationId) {
  if (!groupRun.chay || groupRun.muc !== conversationId) return;
  const row = findReminderRow(conversationId);
  if (!row || !isDue(row)) setTimeout(advanceGroupRun, 700);
}

export async function skipInGroupRun(row, reason) {
  const response = await callCopilotApi("/api/nhac-tra-bai/danh-dau", "POST", {
    conv: row.conv,
    kq: "bo",
    lydo: reason,
    ai: appState.user?.ten,
  });
  if (response.loi) {
    getWorkState(row).msg = response.loi;
    requestRender();
    return;
  }
  const work = reminderState.w[row.conv];
  if (work) work.dien = false; // text left in the composer is for the person to delete
  groupRun.qua[row.conv] = 1;
  persistGroupRun();
  advanceGroupRun();
}

// Web run, before each person (kẽ hở 2): reload the latest state; people no longer eligible
// (sent homework, locked, already reminded) are dropped with a reason, never filled with the old sentence.
export async function advanceWebRun() {
  reminderState.boLy = null;
  reminderState.kiem = null;
  reminderState.lech = 0;
  reminderState.choLuc = Date.now();
  await reloadRemindersNow();
  const items = reminderState.ds?.luot?.ds || [];
  if (!webRun.chay) {
    requestRender();
    return;
  }
  while (webRun.i < items.length && !isRunItemStillDue(items[webRun.i])) {
    const item = items[webRun.i];
    const row = findReminderRow(item.conv);
    const reason = row ? RUN_SKIP_REASONS[row.nhom] || RUN_SKIP_REASONS.khoa : "không còn trong danh sách nhắc";
    if (!reminderState.ds.luot.bo?.[item.conv]) {
      callCopilotApi("/api/nhac-tra-bai/danh-dau", "POST", {
        conv: item.conv,
        kq: "bo",
        tu: true,
        lydo: `Máy bỏ khỏi lượt: ${reason}`,
        ai: appState.user?.ten,
      });
    }
    reminderState.tuBo = (reminderState.tuBo || 0) + 1;
    webRun.i++;
  }
  if (webRun.i >= items.length) {
    webRun.chay = false;
    persistWebRun();
    reminderState.luotXong = true;
    requestRender();
    return;
  }
  persistWebRun();
  const item = items[webRun.i];
  if (item.conv === appState.activeConvId) reminderState.cho = item.conv;
  else goToConversation(item.conv);
  requestRender();
}

export function startWebRun() {
  if (groupRun.chay) {
    groupRun.chay = false;
    groupRun.muc = "";
    persistGroupRun();
  }
  webRun.chay = true;
  webRun.i = 0;
  reminderState.tuBo = 0;
  advanceWebRun();
}

// Messages since the scanner's last pass (1 minute of overlap): what the list itself cannot know yet.
export const checkSinceLastScan = (conversationId) =>
  checkNewMessages(conversationId, Math.max(0, (reminderState.ds?.quetLuc || 0) - 60e3));

// Live read of Pancake (read-only): messages since `since` (default: when the web run was chosen).
export async function checkNewMessages(conversationId, since) {
  reminderState.kiem = { conv: conversationId, tt: "dang" };
  requestRender();
  const response = await callCopilotApi("/api/nhac-tra-bai/xem", "POST", {
    conv: conversationId,
    kiem: 1,
    tu: since ?? (reminderState.ds?.luot?.luc || 0),
  });
  if (reminderState.kiem?.conv !== conversationId) return;
  reminderState.kiem =
    response.loi || !response.kiem
      ? { conv: conversationId, tt: "loi", ly: response.loi || "Máy chủ chưa trả lời" }
      : { conv: conversationId, tt: response.kiem.hv || response.kiem.nv ? "xet" : "ok", ...response.kiem };
  requestRender();
}

export { getWebRunItem };
