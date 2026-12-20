// Detect Pancake's "message not delivered" notices right after the person pressed Send (01/12, thầy chốt):
// Gmail fallback ONLY when FACEBOOK says the message cannot reach the student (not a Pancake / network error).
// Read-only: we only read text Pancake adds to the page.

import { onUserChange } from "../auth/session.js";
import { callCopilotApi } from "../shared/api.js";
import { appState, requestRender } from "../shared/app-state.js";
import { getReplyComposer } from "../shared/pancake-dom.js";
import { stopGroupRun } from "./reminder-runs.js";
import { findReminderRow, getWorkState, groupRun, loadReminders, reminderState } from "./reminder-store.js";

// Exact Vietnamese strings Pancake shows on failure (read from Pancake's locale bundle 01/12).
const FACEBOOK_FAILURES = [
  [/họ đã xóa tài khoản hoặc chặn tài khoản|isn'?t available right now|\(#551\)/i, "Facebook báo: học viên đã xoá tài khoản hoặc chặn trang"],
  [/Khách hàng đã chặn bạn thực hiện gửi tin nhắn/i, "Facebook báo: học viên đã chặn tin nhắn của trang"],
  [/Vui lòng đợi tới khi khách hàng phản hồi để tiếp tục cuộc trò chuyện/i, "Facebook báo: quá hạn nhắn, phải đợi học viên nhắn trước"],
];
const OTHER_SEND_FAILURE = /Gửi tin nhắn cho khách hàng .{0,80} thất bại|^Gửi (lỗi|thất bại|không thành công)/i;

const failures = {}; // conv -> { luc, cau, fb }
const listeners = [];
let lastSendAttempt = null; // { conv, luc } when the composer went from text to empty
let previousComposerText = "";

export function addSendFailureListener(listener) {
  listeners.push(listener);
}

// True when a send failure was seen for this conversation within `windowMs`.
export function hasRecentSendFailure(conversationId, windowMs = 20e3) {
  const failure = failures[conversationId];
  return Boolean(failure) && Date.now() - failure.luc < windowMs;
}

async function handleSendFailure(sentence, isFacebook) {
  const recent = lastSendAttempt && Date.now() - lastSendAttempt.luc < 30e3;
  const conversationId = recent ? lastSendAttempt.conv : null;
  // 15/12 Uỷ ban đợt 4 mục 2 (ca B): the run may already be on the next person when Pancake reports the failure;
  // the failed send still belongs to the conversation that was sent from (`lastSendAttempt`, 30 s).
  if (!conversationId || hasRecentSendFailure(conversationId, 60e3)) return;
  const elsewhere = conversationId !== appState.activeConvId;
  failures[conversationId] = { luc: Date.now(), cau: sentence, fb: isFacebook };

  const row = findReminderRow(conversationId);
  if (row) {
    const work = getWorkState(row);
    work.dien = false;
    work.msg = `${sentence}.`;
  }
  const justMarked = reminderState.vuaDa?.conv === conversationId && Date.now() - reminderState.vuaDa.luc < 120e3;
  if (row && justMarked && !(isFacebook && !row.gmail)) {
    // Not a Facebook block: the message did not arrive, so "Đã nhắc" is taken back; the person sends again.
    const work = getWorkState(row);
    delete work.daGui;
    await callCopilotApi("/api/nhac-tra-bai/danh-dau", "POST", { conv: conversationId, kq: "chua", ai: appState.user?.ten });
    reminderState.loiGui = { conv: conversationId, ten: row.ten || row.ma.join(", "), cau: sentence, luc: Date.now() };
    reminderState.luc = 0;
    await loadReminders();
  } else if (row && elsewhere) {
    reminderState.loiGui = { conv: conversationId, ten: row.ten || row.ma.join(", "), cau: sentence, luc: Date.now() };
  }
  // 20/12 BÍ THƯ duyệt (Uỷ ban đợt 4): Facebook says the message cannot reach the student ⇒ the machine moves the person to
  // "contact by Gmail" (history says "Máy"), from the reminder list AND from today's tasks. The run STOPS on this person:
  // a red line says what happened, "Đi tiếp" continues. Not in the reminder list ⇒ the server records nothing and says why.
  let gmail = null; // "chuyen" moved now · "san" already on Gmail · "ngoai" not in the reminder list · "loi" not recorded
  let gmailLoi = "";
  if (isFacebook && row?.gmail) gmail = "san";
  else if (isFacebook) {
    // The machine may have just marked "reminded" for this failed send ⇒ undo, then move to "contact by Gmail".
    if (row && reminderState.vuaDa?.conv === conversationId && Date.now() - reminderState.vuaDa.luc < 120e3) {
      await callCopilotApi("/api/nhac-tra-bai/danh-dau", "POST", { conv: conversationId, kq: "chua", ai: appState.user?.ten });
    }
    const response = await callCopilotApi("/api/nhac-tra-bai/luat", "POST", {
      conv: conversationId,
      loai: "gmail",
      may: true,
      ai: appState.user?.ten,
      lydo: sentence,
    });
    gmail = response.ngoai ? "ngoai" : response.loi ? "loi" : response.san ? "san" : "chuyen";
    gmailLoi = response.loi || "";
    if (row) {
      reminderState.loiGui = { conv: conversationId, ten: row.ten || row.ma.join(", "), cau: sentence, luc: Date.now(), gmail, gmailLoi };
      // The run already moved to the next person before Pancake reported (ca B) ⇒ stop the run there; "Làm tiếp" restarts the group.
      if (gmail === "chuyen" && groupRun.chay && groupRun.muc !== conversationId) {
        reminderState.loiGui.lam = groupRun.nhom;
        stopGroupRun(false);
      }
      reminderState.luc = 0;
      await loadReminders();
    }
  }
  listeners.forEach((listener) => listener(conversationId, sentence, { facebook: isFacebook, gmail, gmailLoi }));
  requestRender();
}

export function startSendFailureWatch() {
  // 20/12 Uỷ ban ĐẸP: the red "tin chưa tới" line belongs to whoever was signed in; a new account starts clean.
  onUserChange(() => {
    reminderState.loiGui = null;
    requestRender();
  });
  setInterval(() => {
    const textarea = getReplyComposer();
    const text = textarea ? textarea.value.trim() : "";
    if (previousComposerText && !text && appState.activeConvId) {
      lastSendAttempt = { conv: appState.activeConvId, luc: Date.now() };
    }
    previousComposerText = text;
  }, 250);

  new MutationObserver((mutations) => {
    if (!lastSendAttempt || Date.now() - lastSendAttempt.luc > 30e3) return;
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        const text = (node.nodeType === 1 ? node.textContent : node.nodeType === 3 ? node.data : "") || "";
        if (text.length < 8 || text.length > 600) continue;
        const facebook = FACEBOOK_FAILURES.find(([pattern]) => pattern.test(text));
        if (facebook) {
          handleSendFailure(facebook[1], true);
          return;
        }
        if (OTHER_SEND_FAILURE.test(text.trim())) {
          handleSendFailure("Pancake báo gửi không thành công", false);
          return;
        }
      }
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: false });
}
