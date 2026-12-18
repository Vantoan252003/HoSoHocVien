// Sign-in session (6-digit staff code, 28/11) and the manager's "Xem như" preview mode.
// Signed out = the panel only shows the code form and reads no conversation.
/* global chrome */

import { callCopilotApi } from "../shared/api.js";
import { appState, getPanelMode, requestRender } from "../shared/app-state.js";

export const authState = {
  checking: true, // restoring a saved session at startup
  submitting: false,
  error: "",
};

// Errors that mean "server unreachable / extension reloaded": keep the saved session and retry later.
const TRANSIENT_ERROR_PATTERN = /chưa chạy|mất kết nối|cập nhật/;

// 18/12 tối (thầy đổi qua lại hai GV, Đức Hiếu không có tab Checklist): mọi chỗ đổi người đi qua setUser, để phần nào giữ
// trạng thái theo người (Checklist…) dọn NGAY lúc đổi, không đợi vòng hỏi kế (Uỷ ban lượt 19: 0,1 giây thấy tên người mới
// với Checklist người cũ).
const userChangeHandlers = new Set();
/** fn(user) chạy ngay khi người đăng nhập trong tab này đổi (đăng nhập, đăng xuất, tab khác đổi). Trả hàm gỡ. */
export function onUserChange(fn) {
  userChangeHandlers.add(fn);
  return () => userChangeHandlers.delete(fn);
}
function setUser(user) {
  const before = appState.user?.id || null;
  appState.user = user;
  if ((user?.id || null) === before) return;
  for (const fn of userChangeHandlers) {
    try {
      fn(user);
    } catch {} // one module failing never blocks the sign-in itself
  }
}

export async function restoreSession() {
  const { phien } = await chrome.storage.local.get("phien");
  if (phien) {
    const response = await callCopilotApi("/api/toi", "POST", { phien });
    if (!response.loi) {
      setUser(response);
    } else if (!TRANSIENT_ERROR_PATTERN.test(response.loi)) {
      chrome.storage.local.remove("phien");
    } else {
      authState.error = response.loi;
    }
  }
  authState.checking = false;
  requestRender();
}

export async function submitLoginCode(code) {
  if (!/^\d{6}$/.test(code)) {
    authState.error = "Mã gồm 6 số.";
    requestRender();
    return;
  }
  authState.submitting = true;
  authState.error = "";
  requestRender();

  const response = await callCopilotApi("/api/dang-nhap", "POST", { ma: code });
  authState.submitting = false;
  if (response.loi) {
    authState.error = response.loi;
    requestRender();
    return;
  }
  const { phien, ...user } = response;
  // the session is stored BEFORE the person changes: whatever asks the server at the change (Checklist) sends the new one
  try {
    await chrome.storage.local.set({ phien });
  } catch {} // extension reloaded under the page: the sign-in still shows; the next F5 asks again
  appState.activeConvId = null;
  setUser(user);
  requestRender();
}

export function logout() {
  setUser(null);
  authState.error = "";
  chrome.storage.local.remove("phien");
  requestRender();
}

export async function restoreViewAs() {
  const stored = await chrome.storage.local.get("xemNhu");
  appState.viewAs = stored.xemNhu || null;
}

// Manager cycles teacher view → Sales → CSKH → teacher view.
export function cycleViewAs() {
  const next = { null: "sales", sales: "cskh", cskh: null }[String(appState.viewAs)];
  appState.viewAs = next ?? null;
  chrome.storage.local.set({ xemNhu: appState.viewAs });
  const activeId = appState.activeConvId;
  if (getPanelMode() === "gv" && activeId && !appState.sessions.get(activeId)?.data) {
    appState.loadConversation(activeId);
  }
  requestRender();
}

// 18/12 tối (S3, BÍ THƯ duyệt; TƯ soát): phiên đăng nhập lưu chung (chrome.storage "phien") cho mọi tab Pancake, nhưng mỗi tab
// giữ người của riêng nó ⇒ đăng nhập / đăng xuất ở tab này thì tab kia gửi đi bằng phiên mới mà vẫn hiện tên cũ.
// Nay tab nào cũng nghe "phien" đổi: bị xoá ⇒ đăng xuất tại chỗ; phiên của người khác ⇒ hỏi /api/toi rồi đổi sang người đó.
// Không ghi hay xoá gì vào kho chung (để các tab không đẩy qua đẩy lại).
const SYNC_RETRY_MS = 5e3;
const SYNC_RETRY_MAX = 12; // server restarting: try again for about a minute
let syncStarted = false;
let syncTicket = 0;

/** Gắn một lần (gọi nhiều lần cũng chỉ nghe một lần). index.js gọi cạnh restoreSession. */
export function startSessionSync() {
  if (syncStarted) return;
  syncStarted = true;
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.phien) return;
      followStoredSession(changes.phien.newValue || "");
    });
  } catch {} // extension reloaded under the page: nothing to follow
}

async function followStoredSession(phien, attempt = 0) {
  const ticket = attempt ? syncTicket : ++syncTicket;
  if (!phien) {
    if (appState.user) {
      authState.error = "";
      setUser(null);
      requestRender();
    }
    return;
  }
  const response = await callCopilotApi("/api/toi", "POST", { phien });
  if (ticket !== syncTicket) return; // the session changed again meanwhile: only the latest counts
  if (response.loi) {
    if (TRANSIENT_ERROR_PATTERN.test(response.loi)) {
      // server down for a moment: keep what is shown, ask again
      if (attempt < SYNC_RETRY_MAX) setTimeout(() => ticket === syncTicket && followStoredSession(phien, attempt + 1), SYNC_RETRY_MS);
      return;
    }
    // the stored session is not valid: sign out here (no removal from the shared store; restoreSession does that at startup)
    if (appState.user) {
      setUser(null);
      requestRender();
    }
    return;
  }
  if (appState.user?.id === response.id) return; // this tab's own sign-in, or the same person again
  authState.error = "";
  appState.activeConvId = null; // as submitLoginCode: start from no open conversation
  setUser(response);
  requestRender();
}
