// Server actions on one reminder row: mark reminded / not, set lock rules, machine-draft a custom sentence,
// read the student's original sentences for "cần xem" cases, and fill a custom sentence.

import { callCopilotApi } from "../shared/api.js";
import { appState, getPanelMode, requestRender } from "../shared/app-state.js";
import { countPageMessages, fillEmptyReplyComposer, isFrameShowingConversation, isReplyComposerEmpty } from "../shared/pancake-dom.js";
import { getReviewSignals } from "./reminder-rules.js";
import { moveOnIfDone } from "./reminder-runs.js";
import { getWorkState, loadReminders, reminderState } from "./reminder-store.js";

export async function markReminder(row, result, extra = {}) {
  const response = await callCopilotApi("/api/nhac-tra-bai/danh-dau", "POST", {
    conv: row.conv,
    kq: result,
    ai: appState.user?.ten,
    ...extra,
  });
  getWorkState(row).msg = response.loi || ""; // 15/12: the status pill already shows it
  reminderState.luc = 0;
  await loadReminders();
  return !response.loi; // 15/12 Uỷ ban đợt 4 mục 2: callers change state only once the server has written
}

// Rule kinds (`loai`): khong (stop), tam (pause until `den`), gian (weekend-only), bogian, van, xoa,
// day (change series `s`), gmail (contact by e-mail instead).
export async function setReminderRule(row, kind, extra = {}) {
  const response = await callCopilotApi("/api/nhac-tra-bai/luat", "POST", {
    conv: row.conv,
    loai: kind,
    ai: appState.user?.ten,
    ...extra,
  });
  const work = getWorkState(row);
  work.msg = response.loi || "";
  delete work.gian;
  delete work.dat;
  delete work.moKhoa;
  if (!response.loi && (kind === "tam" || kind === "khong" || kind === "gmail")) work.vuaKhoa = Date.now();
  reminderState.luc = 0;
  await loadReminders();
  requestRender();
  moveOnIfDone(row.conv);
}

// Machine draft (server reads the 40 newest messages, read-only; remembers drafts for the day).
// A few template sentences of the series are sent along to match the teacher's voice.
export async function draftCustomSentence(row, redo) {
  const work = getWorkState(row);
  if (work.soan === "dang") return false;
  work.soan = "dang";
  work.msg = "";
  requestRender();
  const samples = reminderState.mau
    ? [1, 8, 15].map((index) => reminderState.mau[row.cau.s + index]).filter(Boolean)
    : undefined;
  const response = await callCopilotApi("/api/nhac-tra-bai/xem", "POST", {
    conv: row.conv,
    soan: 1,
    lai: redo ? 1 : 0,
    mau: samples,
    xem: getReviewSignals(row).length ? 1 : 0,
  });
  work.soan = "";
  if (response.loi) {
    work.msg = response.loi;
    requestRender();
    return false;
  }
  work.rieng = true;
  work.txt = response.cau;
  work.mayTxt = response.cau;
  work.msg = response.canh || "";
  requestRender();
  return true;
}

// "Cần xem" case: what the student actually said (read live, not stored), with highlights.
export async function loadSourceSentences(row) {
  const work = getWorkState(row);
  if (work.goc) return;
  work.goc = { tt: "dang" };
  const response = await callCopilotApi("/api/nhac-tra-bai/xem", "POST", { conv: row.conv, n: 6 });
  work.goc =
    response.loi || !response.ds
      ? { tt: "loi", ly: response.loi || "máy chủ chưa trả lời" }
      : { tt: "ok", cau: [...(response.cu || []), ...response.ds].filter((message) => message.hl?.length && message.t) };
  if (appState.activeConvId === row.conv && getPanelMode() === "cskh") requestRender();
}

// Fill the reviewed custom sentence (composer must be empty, frame must be this person).
export function fillReviewedSentence(row) {
  const work = getWorkState(row);
  const ready =
    appState.activeConvId === row.conv &&
    isFrameShowingConversation(row.conv) &&
    !work.dien &&
    (work.txt || "").trim() &&
    isReplyComposerEmpty();
  if (!ready) {
    if (!work.dien && (work.txt || "").trim() && !isReplyComposerEmpty()) work.msg = "Ô soạn đang có chữ.";
    return;
  }
  const before = countPageMessages();
  const result = fillEmptyReplyComposer(work.txt, row.conv);
  if (result.loi) work.msg = result.loi;
  else {
    work.dien = true;
    work.n0 = before;
  }
}
