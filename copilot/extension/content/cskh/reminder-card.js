// Per-person reminder card for the open conversation (CSKH panel) + all `data-reminder` button handlers
// (also used by the teacher's lock block). Fills only into an empty composer of the right frame; never sends.

import { callCopilotApi } from "../shared/api.js";
import { appState, getPanelMode, queryPanel, queryPanelAll, requestRender } from "../shared/app-state.js";
import { bindDateField, readDateField } from "../shared/date-field.js";
import { addDaysIso, todayIsoVN } from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import { countPageMessages, fillEmptyReplyComposer } from "../shared/pancake-dom.js";
import {
  draftCustomSentence,
  fillReviewedSentence,
  loadSourceSentences,
  markReminder,
  setReminderRule,
} from "./reminder-actions.js";
import { adjustHonorific } from "./quick-reply-text.js";
import { isWaitingForReview, recordSentReminder } from "./reminder-autofill.js";
import { fillReminderTemplate } from "./reminder-fill.js";
import { renderChangeHistory, renderLock, renderLockControls, renderSpacedNotice } from "./reminder-lock.js";
import {
  describeNewMessages,
  findNextDue,
  getReminderLabel,
  getReviewSignals,
  getShortcut,
  highlightRanges,
  isDue,
  pronounToApply,
  SERIES_LENGTH,
  stepOnLadder,
} from "./reminder-rules.js";
import { checkSinceLastScan, moveOnIfDone } from "./reminder-runs.js";
import {
  findReminderRow,
  getWebRunItem,
  getWorkState,
  goToConversation,
  groupRun,
  loadReminders,
  reminderState,
  webRun,
} from "./reminder-store.js";

const messageLine = (work) =>
  work.msg ? `<div class="${/^Đã/.test(work.msg) ? "muted" : "error-text"}">${escapeHtml(work.msg)}</div>` : "";

function renderReviewCase(row, work) {
  const signals = getReviewSignals(row);
  const signalCodes = new Set(signals.map((signal) => signal.ma));
  if (signals.length && !work.goc) loadSourceSentences(row);
  // thầy 02/12 "gen được câu rất ok, nhưng đợi lâu" ⇒ ask the server's pre-made draft on arrival (shown, NOT filled).
  if (!work.txt && !work.soan && !work.tuSoan) {
    work.tuSoan = true;
    work.choSoan = true;
    setTimeout(() => {
      work.choSoan = false;
      if (appState.activeConvId === row.conv) draftCustomSentence(row);
      else work.tuSoan = false;
    }, 0);
  }
  const drafting = work.soan === "dang" || Boolean(work.choSoan);
  const source = work.goc || {};
  const matching = source.tt === "ok" ? source.cau.filter((message) => message.hl.some((range) => signalCodes.has(range[2]))) : [];
  const sentences = matching.length ? matching : source.cau || [];

  let sourceHtml = "";
  if (signals.length) {
    if (source.tt === "dang") sourceHtml = `<div class="mt-5 muted">Đang đọc tin…</div>`;
    else if (source.tt === "loi") sourceHtml = `<div class="mt-5 muted">Chưa đọc được tin: ${escapeHtml(source.ly)}</div>`;
    else if (sentences.length) {
      sourceHtml = sentences
        .map((message) => `<div class="source-sentence"><span class="muted">${escapeHtml(message.ai)} · ${message.n ? `${message.n} ngày trước` : "hôm nay"}</span> ${highlightRanges(message.t, message.hl)}</div>`)
        .join("");
    }
  }

  let actions;
  if (work.dat === "tamn") {
    actions = `<span class="muted">Tạm ngưng</span>${[7, 14, 30].map((days) => `<button data-reminder="pause-days" data-days="${days}">${days} ngày</button>`).join("")}<button class="link-btn" data-reminder="pause">Ngày khác…</button><button class="link-btn" data-reminder="lock-cancel">Huỷ</button>`;
  } else if (work.dat) {
    actions = renderLockControls(row);
  } else {
    actions = `${work.txt ? `<button class="primary-btn" data-reminder="review-fill"${drafting ? " disabled" : ""}>Điền</button>` : ""}<button${work.txt ? "" : ` class="primary-btn"`} data-reminder="review-draft"${drafting ? " disabled" : ""}>${drafting ? "Đang soạn…" : work.txt ? "Soạn lại" : "Soạn"}</button><button data-reminder="review-pause">Tạm ngưng</button><button class="link-btn" data-reminder="review-template">Dùng /${escapeHtml(getShortcut(work))}</button>`;
  }

  let html = `<div class="review-box"><b>CẦN XEM TRƯỚC KHI NHẮC</b>${sourceHtml}${row.an ? `<div class="mt-5 muted">${escapeHtml(row.an)}</div>` : ""}
    ${work.txt || drafting ? `<textarea id="reminderTextInput" class="mt-7"${drafting ? " readonly" : ""}>${escapeHtml(work.txt)}</textarea>` : ""}
    <div class="reminder-actions">${actions}</div></div>`;
  if (!work.dat) {
    // 19/12 Uỷ ban (C3 at the review card too): CSKH gets the same single "Không nhắc người này" as the normal card; GV keeps the old row.
    html += `<div class="reminder-actions reminder-footer">${getPanelMode() === "cskh" ? renderLockControls(row) : `<button class="link-btn danger-link" data-reminder="stop">Ngưng nhắc</button>`}</div>`;
  }
  return html + renderChangeHistory(row) + messageLine(work);
}

function renderTemplateChooser(row, work) {
  const pronoun = pronounToApply(row, work.s, work.k);
  const savedText = reminderState.mau?.[getShortcut(work)];
  const templateText = savedText && pronoun ? adjustHonorific(savedText, pronoun) : savedText;
  const series = reminderState.ds.day;
  const preview = templateText
    ? escapeHtml(templateText.slice(0, 220))
    : reminderState.mau
      ? "Không thấy phím tắt này trên Pancake."
      : "Đang đọc phím tắt…";
  const shortcut = escapeHtml(getShortcut(work));
  // 14/12: why the machine chose this sentence; a sentence picked by hand shows its position instead.
  const reason = getShortcut(work) === row.cau.ma ? row.cau.vi : work.k ? "" : `câu ${work.i}/${SERIES_LENGTH}`;
  const buttons = work.dien
    ? `<div class="filled-note">${work.mau ? `/${shortcut} · đã điền` : `Đã gõ /${shortcut}: chọn phím tắt trong Pancake.`}</div>
      <div class="reminder-actions"><button class="link-btn" data-reminder="fill-template">Điền lại</button><button class="link-btn" data-reminder="mark-done">Đã nhắc</button><button class="link-btn" data-reminder="custom">Soạn câu riêng</button></div>`
    : `<div class="reminder-actions"><button class="primary-btn" data-reminder="fill-template">Điền /${shortcut}</button><button data-reminder="mark-done">Đã nhắc</button><button class="link-btn" data-reminder="custom">Soạn câu riêng</button></div>`;
  // 19/12 (bảng vướng 14/12 C4): the series chips and ‹ › stay behind "Đổi câu" while the machine's sentence is in use.
  const changing = work.doiCau || getShortcut(work) !== row.cau.ma;
  const chips = changing
    ? `<div class="series-chips">${Object.keys(series)
        .map((code) => `<button data-series="${escapeHtml(code)}" aria-pressed="${work.s === code}">${escapeHtml(series[code].split(" · ")[0])}</button>`)
        .join("")}</div>`
    : "";
  const steps = changing
    ? `<button class="link-btn" data-reminder="prev">‹</button> <button class="link-btn" data-reminder="next">›</button>`
    : `<button class="link-btn" data-reminder="change-sentence">Đổi câu</button>`;
  return `${chips}
    <div class="template-preview" title="${escapeHtml(templateText || "")}"><b title="${escapeHtml(reason || "")}">/${shortcut}</b> ${steps}<br>${preview}</div>
    ${buttons}`;
}

function renderCustomSentence(row, work) {
  const drafting = work.soan === "dang";
  const draftLabel = drafting ? "Đang soạn…" : work.txt ? "Soạn lại" : "Soạn";
  // 01/12: reminded 5 times without reply ⇒ custom sentence in the teacher's voice.
  return `${row.cr ? `<div class="reminder-alert is-amber">Nhắc ${row.lien} lần chưa đáp: dùng câu riêng</div>` : ""}
    <textarea id="reminderTextInput" placeholder="${drafting ? "" : "Câu nhắc riêng"}"${drafting ? " readonly" : ""}>${escapeHtml(work.txt)}</textarea>
    ${
      work.dien
        ? `<div class="filled-note">Đã điền</div>
          <div class="reminder-actions"><button class="link-btn" data-reminder="fill-custom">Điền lại</button><button class="link-btn" data-reminder="draft"${drafting ? " disabled" : ""}>${drafting ? "Đang soạn…" : "Soạn lại"}</button><button class="link-btn" data-reminder="mark-done-custom">Đã nhắc</button><button class="link-btn" data-reminder="template">Dùng phím tắt</button></div>`
        : `<div class="reminder-actions"><button class="primary-btn" data-reminder="fill-custom"${drafting ? " disabled" : ""}>Điền</button><button data-reminder="draft"${drafting ? " disabled" : ""}>${draftLabel}</button><button data-reminder="mark-done-custom">Đã nhắc</button><button class="link-btn" data-reminder="template">Dùng phím tắt</button></div>`
    }`;
}

export function renderReminderCard(row) {
  const work = getWorkState(row);
  const [label, tone] = getReminderLabel(row);
  const meta = [
    `im ${row.im} ngày`,
    row.hvCuoi ? `nhắn cuối ${row.hvCuoi}` : "",
    row.truoc ? `nhắc trước /${row.truoc.ma || row.cau.s + row.truoc.i} (${row.truoc.ngay})` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const rows = reminderState.ds?.ds;
  let html = `<div class="reminder-card"><div class="reminder-card-title"><b>${escapeHtml(row.ten || row.ma.join(", "))}</b><span class="muted">${escapeHtml(row.ma.join(" · "))}</span><span class="status-pill ${tone}">${label}</span></div><div class="mt-3 muted">${escapeHtml(meta)}</div>`;

  if (row.nhom === "khong") {
    const justLocked = !groupRun.chay && !webRun.chay && work.vuaKhoa && Date.now() - work.vuaKhoa < 600e3 && findNextDue(rows, row);
    return `${html}${renderLock(row)}${renderChangeHistory(row)}${work.msg ? `<div class="muted">${escapeHtml(work.msg)}</div>` : ""}${
      justLocked ? `<div class="reminder-actions"><button class="primary-btn" data-reminder="next-person">Người tiếp theo</button></div>` : ""
    }</div>`;
  }
  for (const warning of row.canh || []) html += `<div class="reminder-alert is-red">⚠ ${escapeHtml(warning)}</div>`;
  for (const note of row.gianGC) {
    html += `<div class="reminder-alert is-amber">Ghi chú Pancake: ${escapeHtml(note)}${row.gian ? "" : ` <button class="link-btn" data-reminder="space">Đặt Giãn</button>`}</div>`;
  }
  const liveCheck = reminderState.kiem?.conv === row.conv && getWebRunItem()?.conv !== row.conv ? reminderState.kiem : null;
  // 14/12: the check failed ⇒ nothing was filled; the person checks again, or reads the chat and decides.
  if (liveCheck?.tt === "loi" && isDue(row) && !work.dien && !work.daGui) {
    html += `<div class="reminder-alert is-amber"><b>Chưa kiểm được tin mới</b> (${escapeHtml(liveCheck.ly)})<div class="reminder-actions"><button data-reminder="recheck">Kiểm lại</button>${
      isWaitingForReview(row) ? "" : `<button data-reminder="fill-anyway">Đã đọc, vẫn điền</button>`
    }</div></div>`;
  }
  if (liveCheck?.tt === "dang" && isDue(row) && !work.dien && !work.daGui) html += `<div class="mt-3 muted">Đang kiểm tin mới…</div>`;
  const check = liveCheck?.tt === "xet" && !work.daGui ? liveCheck : null;
  if (check) {
    html += `<div class="reminder-alert is-amber"><b>Vừa có tin mới:</b> ${describeNewMessages(check)}${
      isWaitingForReview(row) ? "" : ` <button class="link-btn" data-reminder="fill-anyway">Đã đọc, vẫn điền</button>`
    }</div>`;
  }
  html += renderSpacedNotice(row);

  if (row.nhom === "chua") {
    return `${html}${row.gian ? "" : `<div class="mt-6 muted">còn ${row.han - row.im} ngày · lần tới /${escapeHtml(row.cau.ma)}</div>`}<div class="reminder-actions">${renderLockControls(row)}</div>${renderChangeHistory(row)}${work.msg ? `<div class="muted">${escapeHtml(work.msg)}</div>` : ""}</div>`;
  }
  if (row.nhom === "da") {
    html += `<div class="reminder-actions">${row.kq?.ai ? `<span class="muted">${escapeHtml(row.kq.ai)}</span>` : ""}${row.kq?.tuMay ? "" : `<button class="link-btn" data-reminder="mark-undone">Chưa nhắc</button>`}${
      findNextDue(rows, row) ? `<button class="primary-btn push-right" data-reminder="next-person">Người tiếp theo</button>` : ""
    }</div>`;
    return `${html}${work.msg ? `<div class="muted">${escapeHtml(work.msg)}</div>` : ""}</div>`;
  }
  // 15/12 Uỷ ban đợt 4 mục 2: the message went; no fill button may come back while the server has not written it.
  if (work.daGui) {
    return `${html}${
      work.daGui.loi
        ? `<div class="reminder-alert is-red"><b>Tin ĐÃ gửi, chỉ chưa ghi được. Đừng gửi lại.</b> (${escapeHtml(work.daGui.loi)})<div class="reminder-actions"><button class="primary-btn" data-reminder="record-again">Ghi lại</button></div></div>`
        : `<div class="filled-note">Tin đã gửi · đang ghi…</div>`
    }</div>`;
  }
  if (isWaitingForReview(row)) return `${html}${renderReviewCase(row, work)}</div>`;

  html += work.rieng ? renderCustomSentence(row, work) : renderTemplateChooser(row, work);
  html += `<div class="reminder-actions reminder-footer">${renderLockControls(row)}</div>${renderChangeHistory(row)}`;
  return `${html}${messageLine(work)}</div>`;
}

async function fillTemplate(row, work) {
  const before = countPageMessages();
  const result = await fillReminderTemplate(row, work);
  if (result.loi) work.msg = result.loi;
  else {
    work.msg = "";
    work.dien = true;
    work.mau = result.mau;
    work.n0 = before;
  }
}

function readReminderText(work) {
  work.txt = queryPanel("#reminderTextInput")?.value ?? work.txt;
}

// Gmail draft textarea: keep typed text + caret across the periodic redraws.
function preserveGmailDraftInput() {
  const textarea = queryPanel("#gmailBodyInput");
  const row = findReminderRow(appState.activeConvId);
  const draft = row && reminderState.w[row.conv]?.gm;
  if (!textarea || !draft) return;
  const remember = () => {
    draft.body = textarea.value;
    draft.sel = [textarea.selectionStart, textarea.selectionEnd, textarea.scrollTop];
  };
  textarea.oninput = remember;
  textarea.onkeyup = remember;
  textarea.onclick = remember;
  textarea.onfocus = () => {
    draft.foc = true;
  };
  textarea.onblur = () => {
    if (textarea.isConnected) draft.foc = false;
  };
  if (draft.foc && draft.buoc === 1 && !draft.dang) {
    textarea.focus();
    if (draft.sel) {
      try {
        textarea.setSelectionRange(draft.sel[0], draft.sel[1]);
      } catch {
        // caret restore is best-effort
      }
      textarea.scrollTop = draft.sel[2];
    }
  }
}

const GMAIL_UNSURE = "Chưa rõ thư đã đi chưa. Xem hộp Đã gửi của thayminhpiano trước khi thử lại.";

async function handleGmailAction(action, row, work) {
  if (action === "gmail-open") {
    work.gm = { dang: true };
    requestRender();
    const response = await callCopilotApi("/api/gui-thu/soan", "POST", { conv: row.conv, xem: 1 });
    work.gm = response.loi ? { loi: response.loi } : { buoc: 1, to: response.to, su: response.su, body: response.body };
    requestRender();
    return true;
  }
  if (action === "gmail-retry") {
    // The person looked in the Sent box and the letter is not there: start again from the draft (Xác nhận, then Gửi).
    await handleGmailAction("gmail-open", row, work);
    if (work.gm && !work.gm.loi) work.gm.daXem = true;
    requestRender();
    return true;
  }
  if (action === "gmail-cancel") {
    delete work.gm;
    return false;
  }
  if (action === "gmail-edit" && work.gm) {
    work.gm.buoc = 1;
    work.gm.loi = "";
    return false;
  }
  if (action === "gmail-confirm" && work.gm) {
    const draft = work.gm;
    draft.body = queryPanel("#gmailBodyInput")?.value ?? draft.body;
    if (!draft.body.trim()) {
      draft.loi = "Thư đang trống.";
      requestRender();
      return true;
    }
    draft.dang = true;
    draft.loi = "";
    requestRender();
    // Step 1: server keeps the letter (nothing sent yet).
    const response = await callCopilotApi("/api/gui-thu/soan", "POST", { conv: row.conv, su: draft.su, body: draft.body, ai: appState.user?.ten, ...(draft.daXem ? { daXem: 1 } : {}) });
    draft.dang = false;
    if (response.loi) draft.loi = response.loi;
    else {
      Object.assign(draft, { buoc: 2, id: response.id, h: response.h, san: Date.now() + 2500 });
      setTimeout(requestRender, 2600);
    }
    requestRender();
    return true;
  }
  if (action === "gmail-send" && work.gm?.buoc === 2) {
    const draft = work.gm;
    if (Date.now() < draft.san || draft.dang) return true;
    draft.dang = true;
    draft.loi = "";
    requestRender();
    // Step 2: the person explicitly pressed Gửi after confirming.
    const sentAt = Date.now();
    const response = await callCopilotApi("/api/gui-thu/gui", "POST", { conv: row.conv, id: draft.id, h: draft.h, ai: appState.user?.ten });
    draft.dang = false;
    // 15/12 Uỷ ban đợt 4 mục 4: no answer in time, or Google failed after the call ⇒ the letter may have gone.
    // Never "Thử lại" here: the panel says to look in the Sent box first, and re-reads the list to see if it went.
    if (response.hetGio || response.chuaRo || response.dangGui) {
      work.gm = { chuaRo: true, luc: sentAt, loi: response.hetGio ? GMAIL_UNSURE : response.loi };
      for (const delay of [30e3, 120e3, 300e3]) {
        setTimeout(() => ((reminderState.luc = 0), loadReminders().then(requestRender)), delay)?.unref?.(); // unref: tests only
      }
      requestRender();
      return true;
    }
    if (response.loi) {
      draft.loi = response.loi;
      if (/Xác nhận lại/.test(response.loi)) draft.buoc = 1;
      requestRender();
      return true;
    }
    delete work.gm;
    work.msg = response.canh || `Đã gửi thư.${response.con != null ? ` Hôm nay còn gửi được ${response.con} thư.` : ""}`;
    reminderState.luc = 0;
    await loadReminders();
    requestRender();
    return true;
  }
  return null; // not a Gmail action
}

export function bindReminderCard() {
  bindDateField("lockUntilInput");
  preserveGmailDraftInput();
  const textInput = queryPanel("#reminderTextInput");
  if (textInput) {
    textInput.oninput = () => {
      const row = findReminderRow(appState.activeConvId);
      if (row) getWorkState(row).txt = textInput.value;
    };
  }
  queryPanelAll("[data-series]").forEach((button) => {
    button.onclick = () => {
      const row = findReminderRow(appState.activeConvId);
      if (!row) return;
      getWorkState(row).s = button.dataset.series;
      setReminderRule(row, "day", { s: button.dataset.series });
    };
  });

  queryPanelAll("[data-reminder]").forEach((button) => {
    button.onclick = async () => {
      const row = findReminderRow(appState.activeConvId);
      if (!row) return;
      const work = getWorkState(row);
      const action = button.dataset.reminder;
      work.msg = "";

      const gmailHandled = await handleGmailAction(action, row, work);
      if (gmailHandled === true) return;

      switch (action) {
        case "unlock":
          work.moKhoa = true;
          break;
        case "unlock-cancel":
          delete work.moKhoa;
          break;
        case "unlock-confirm":
          // Locks from Pancake notes / the machine need an explicit "van" override; manual ones are removed.
          return setReminderRule(row, row.khoa?.nguon === "gc" || row.khoa?.nguon === "may" ? "van" : "xoa");
        case "stop":
        case "pause":
        case "gmail-manual":
          work.dat = action === "stop" ? "ngung" : action === "pause" ? "tam" : "gmtay";
          break;
        case "gmail-manual-confirm":
          return setReminderRule(row, "gmail", { lydo: "CSKH báo: tin không gửi tới" });
        case "change-sentence":
          work.doiCau = true;
          break;
        case "lock-menu":
          work.dat = "menu";
          break;
        case "lock-cancel":
          delete work.dat;
          break;
        case "stop-confirm":
          return setReminderRule(row, "khong", { lydo: queryPanel("#lockReasonInput")?.value || "" });
        case "pause-confirm": {
          const until = readDateField("lockUntilInput");
          if (!until) {
            work.msg = "Chọn ngày mở lại.";
            break;
          }
          return setReminderRule(row, "tam", { den: until, lydo: queryPanel("#lockReasonInput")?.value || "" });
        }
        case "prev":
          Object.assign(work, stepOnLadder(work, -1));
          break;
        case "next":
          Object.assign(work, stepOnLadder(work, 1));
          break;
        case "fill-template":
          await fillTemplate(row, work);
          break;
        case "custom":
          work.rieng = true;
          work.dien = false;
          break;
        case "draft":
          readReminderText(work);
          draftCustomSentence(row, Boolean(work.txt));
          return;
        case "template":
          work.rieng = false;
          work.dien = false;
          break;
        case "recheck":
          reminderState.cho = row.conv;
          reminderState.on = 0;
          checkSinceLastScan(row.conv);
          return;
        case "fill-anyway":
          if (reminderState.kiem?.conv === row.conv) {
            reminderState.kiem.tt = "dien";
            reminderState.cho = row.conv;
            reminderState.on = 0;
          }
          break;
        case "review-pause":
          work.dat = "tamn";
          break;
        case "pause-days": {
          const signals = getReviewSignals(row).map((signal) => signal.nhan).join(", ");
          return setReminderRule(row, "tam", {
            den: addDaysIso(todayIsoVN(), Number(button.dataset.days) || 14),
            lydo: `CSKH xem tại hội thoại${signals ? `: ${signals}` : ""}`,
          });
        }
        case "review-template":
          work.daXem = reminderState.ds.ngay;
          work.rieng = false;
          await fillTemplate(row, work);
          break;
        case "review-fill":
          readReminderText(work);
          if (!(work.txt || "").trim()) work.msg = "Chưa có câu để điền.";
          else {
            work.daXem = reminderState.ds.ngay;
            work.rieng = true;
            fillReviewedSentence(row);
          }
          break;
        case "review-draft":
          // The draft stays in the panel; only "Điền" puts it into the composer.
          readReminderText(work);
          draftCustomSentence(row, Boolean(work.txt));
          return;
        case "fill-custom": {
          const text = (work.txt || "").trim();
          if (!text) work.msg = "Chưa có câu để điền.";
          else {
            const before = countPageMessages();
            const result = fillEmptyReplyComposer(text, row.conv);
            if (result.loi) work.msg = result.loi;
            else {
              work.dien = true;
              work.n0 = before;
            }
          }
          break;
        }
        case "record-again":
          return recordSentReminder(row);
        case "mark-done":
          return markReminder(row, "da", { s: work.s, i: work.i, k: work.k }).then(() => moveOnIfDone(row.conv));
        case "mark-done-custom":
          return markReminder(row, "da", { rieng: true }).then(() => moveOnIfDone(row.conv));
        case "mark-undone":
          return markReminder(row, "chua");
        case "next-person": {
          const next = findNextDue(reminderState.ds?.ds, row);
          if (next) return goToConversation(next.conv);
          break;
        }
        case "space":
          return setReminderRule(row, "gian"); // 12/12: one button, no day count
        case "unspace":
          return setReminderRule(row, "bogian");
        default:
          break;
      }
      requestRender();
    };
  });
}
