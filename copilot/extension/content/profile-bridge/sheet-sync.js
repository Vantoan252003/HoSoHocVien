// Manager-only: "Cập nhật từ sheet" (download the real Hồ sơ / shift / Sales sheets, server rebuilds)
// and the red sync warning line under the header (06/12: the sheet silently stalled for days).

import { callCopilotApi, sendExtensionMessage } from "../shared/api.js";
import { appState, isManager, queryPanel, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";

export const sheetSyncState = { running: false, msg: "", isError: false };
let syncWarnings = [];
let onSyncFinished = () => {};

export function setSheetSyncFinishedListener(listener) {
  onSyncFinished = listener;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runSheetSync() {
  Object.assign(sheetSyncState, { running: true, isError: false, msg: "Đang tải sheet…" });
  requestRender();

  const download = await sendExtensionMessage({ type: "dong-bo-ho-so", ai: appState.user?.ten });
  if (download.loi && !download.caXong) {
    Object.assign(sheetSyncState, { running: false, isError: true, msg: download.loi });
    requestRender();
    return;
  }
  sheetSyncState.msg = "Đã tải sheet, đang dựng lại dữ liệu (khoảng 1 phút)…";
  requestRender();

  for (let attempt = 0; attempt < 100; attempt++) {
    await wait(3000);
    const status = await callCopilotApi("/api/ho-so/dong-bo");
    if (status.loi && !("dang" in status)) continue;
    if (status.dang) continue;

    const shiftError =
      download.loiCa ||
      (download.caXong
        ? null
        : status.ca?.loi && !(status.ca.lanCuoi > status.ca.loiTu)
          ? `Đăng ký ca: ${status.ca.loi}`
          : null);
    const summary = download.loi
      ? download.loi
      : status.loi
        ? `Chưa dựng lại được: ${status.loi}`
        : `Xong: ${status.ketQua?.hoSo || "?"} hồ sơ, sheet ngày ${status.ketQua?.ngaySheet || "?"}; Đăng ký ca cũng đã cập nhật. F5 hai web là thấy.`;
    Object.assign(sheetSyncState, {
      running: false,
      isError: Boolean(status.loi || download.loi || shiftError),
      msg: summary + (shiftError ? ` ${shiftError}` : ""),
    });
    onSyncFinished();
    requestRender();
    setTimeout(() => {
      if (!sheetSyncState.running) {
        sheetSyncState.msg = "";
        requestRender();
      }
    }, 15000);
    return;
  }
  Object.assign(sheetSyncState, {
    running: false,
    isError: true,
    msg: "Dựng lại lâu bất thường, xem Terminal máy chủ.",
  });
  requestRender();
}

export function renderSheetSyncButton() {
  if (!isManager()) return "";
  return `<button class="link-btn" id="sheetSyncBtn" title="Tải lại sheet Hồ sơ và sheet Đăng ký ca thật rồi dựng lại dữ liệu (tự chạy mỗi sáng sau 7:00)"${sheetSyncState.running ? " disabled" : ""}>${sheetSyncState.running ? "Đang cập nhật…" : "Cập nhật từ sheet"}</button>`;
}

export function renderSheetSyncMessage() {
  if (!sheetSyncState.msg) return "";
  return `<div class="mt-4 muted${sheetSyncState.isError ? " error-text" : ""}">${escapeHtml(sheetSyncState.msg)}</div>`;
}

export function bindSheetSyncButton() {
  const button = queryPanel("#sheetSyncBtn");
  if (button) button.onclick = () => runSheetSync();
}

async function refreshSyncWarnings() {
  if (!isManager()) {
    if (syncWarnings.length) {
      syncWarnings = [];
      requestRender();
    }
    return;
  }
  const status = await callCopilotApi("/api/ho-so/dong-bo");
  if (!Array.isArray(status?.canh)) return;
  const previous = JSON.stringify(syncWarnings);
  syncWarnings = status.canh;
  if (JSON.stringify(syncWarnings) !== previous) requestRender();
}

export function startSyncWarningPolling() {
  setInterval(refreshSyncWarnings, 5 * 60e3);
  setTimeout(refreshSyncWarnings, 3000);
}

// Managers see the warning in every panel mode; others never do.
export function renderSyncWarning() {
  if (!isManager() || !syncWarnings.length) return "";
  return `<div class="sync-warning error-text">${syncWarnings.map((item) => escapeHtml(item.txt)).join("<br>")}</div>`;
}
