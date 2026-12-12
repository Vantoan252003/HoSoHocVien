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

export async function restoreSession() {
  const { phien } = await chrome.storage.local.get("phien");
  if (phien) {
    const response = await callCopilotApi("/api/toi", "POST", { phien });
    if (!response.loi) {
      appState.user = response;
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
  appState.user = user;
  appState.activeConvId = null;
  chrome.storage.local.set({ phien });
  requestRender();
}

export function logout() {
  appState.user = null;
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
