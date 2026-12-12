// Daily READ-ONLY sync of the Google Sheets behind web Hồ sơ (28/11): download .xlsx with the Chrome user's
// Google session and post it to the local Copilot server, which rebuilds web Hồ sơ + student cards.
// Nothing is written to the sheets and the files go nowhere else.
/* global chrome */

import { COPILOT_SERVER_URL, DAILY_SYNC_HOUR, SHEET_OWNER_STORAGE_KEY, SHEETS } from "./config.js";

const DOWNLOAD_TIMEOUT_MS = 240_000; // 06/12: a hanging download used to block every later sync
const KEEP_AWAKE_MS = 20_000;
const RETRY_AFTER_ERROR_MS = 30 * 60e3;
const ALARM_NAME = "dong-bo-ho-so";

let isSyncing = false;
// 01/12: remember WHY a download failed, so the error message says it.
const failureReasons = {};

async function downloadOnce(url) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
  try {
    const response = await fetch(url, { credentials: "include", signal: controller.signal });
    const isHtml = /text\/html/.test(response.headers.get("content-type") || "");
    if (response.ok && !isHtml) return { buffer: await response.arrayBuffer() };
    const needsLogin = /accounts\.google\.com/.test(response.url || "");
    return {
      loi: needsLogin
        ? "Google đòi đăng nhập"
        : !response.ok
          ? `Google trả mã ${response.status}${response.status === 403 ? " (không có quyền tải)" : ""}`
          : "Google trả trang web thay vì file (không có quyền, hoặc sheet tắt quyền tải)",
    };
  } catch (error) {
    return { loi: error?.name === "AbortError" ? "tải quá 4 phút chưa xong" : "mất mạng khi tải" };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function readSheetOwner() {
  const stored = await chrome.storage.local.get(SHEET_OWNER_STORAGE_KEY);
  const owner = String(stored[SHEET_OWNER_STORAGE_KEY] || "").trim();
  return /^[^\s@]+@[^\s@]+$/.test(owner) ? owner : "";
}

// Try the owner account by e-mail (when set), then the default account, then authuser 1–3 (still read-only).
async function downloadSheet(url, owner) {
  let firstError = "";
  const candidates = [
    ...(owner ? [`${url}&authuser=${encodeURIComponent(owner)}`] : []),
    url,
    ...[1, 2, 3].map((index) => `${url}&authuser=${index}`),
  ];
  for (const candidate of candidates) {
    const result = await downloadOnce(candidate);
    if (result.buffer) {
      delete failureReasons[url];
      return result.buffer;
    }
    firstError ||= result.loi;
    if (result.loi === "mất mạng khi tải" || result.loi === "tải quá 4 phút chưa xong") break;
  }
  failureReasons[url] = firstError;
  return null;
}

const describeFailure = (url) => (failureReasons[url] ? ` Lý do: ${failureReasons[url]}.` : "");

async function postToServer(route, buffer, who, extraHeaders = {}) {
  const response = await fetch(COPILOT_SERVER_URL + route, {
    method: "POST",
    headers: {
      "X-Tro-Ly": "1",
      "X-Ai": encodeURIComponent(who || "tự động"),
      "content-type": "application/octet-stream",
      ...extraHeaders,
    },
    body: buffer,
  });
  const data = await response.json().catch(() => ({}));
  return response.ok ? data : { loi: data.loi || `Máy chủ báo lỗi ${response.status}` };
}

// 06/12: Chrome stops an idle service worker after 30 s, even while waiting on the server ⇒ ping every 20 s.
function keepAwake() {
  const intervalId = setInterval(() => chrome.runtime.getPlatformInfo(() => {}), KEEP_AWAKE_MS);
  return () => clearInterval(intervalId);
}

async function syncSheets(who) {
  if (isSyncing) return { loi: "Đang tải sheet, chờ chút." };
  isSyncing = true;
  const release = keepAwake();
  try {
    const owner = await readSheetOwner();
    const [profiles, shifts, sales] = await Promise.all([
      downloadSheet(SHEETS.profiles, owner),
      downloadSheet(SHEETS.shifts, owner),
      downloadSheet(SHEETS.sales, owner),
    ]);
    // 06/12: tell the server which sheet failed and why (reasons only, no data). Older servers lack this route: ignore.
    try {
      await fetch(COPILOT_SERVER_URL + "/api/ho-so/tai-sheet", {
        method: "POST",
        headers: { "X-Tro-Ly": "1", "content-type": "application/json" },
        body: JSON.stringify({
          ai: who,
          hoSo: profiles ? null : failureReasons[SHEETS.profiles] || "không rõ",
          ca: shifts ? null : failureReasons[SHEETS.shifts] || "không rõ",
          sales: sales ? null : failureReasons[SHEETS.sales] || "không rõ",
        }),
      });
    } catch {
      // reporting is best effort
    }
    // Sales first (server reads ~1 min) so the Hồ sơ rebuild has the newest orders. A Sales failure never blocks the others.
    if (sales) {
      try {
        await postToServer("/api/sales/dong-bo", sales, who, { "X-Con-Ho-So": profiles || shifts ? "1" : "0" });
      } catch {
        // keep going
      }
    }
    if (!profiles && !shifts) {
      return {
        loi: `Không tải được sheet Hồ sơ và Đăng ký ca.${describeFailure(SHEETS.profiles)} Kiểm tra Chrome đã đăng nhập tài khoản Google có quyền xem và tải 2 sheet này.`,
      };
    }
    let shiftError = shifts ? null : `Không tải được sheet Đăng ký ca.${describeFailure(SHEETS.shifts)}`;
    if (shifts) {
      const result = await postToServer("/api/ca/dong-bo", shifts, who, { "X-Con-Ho-So": profiles ? "1" : "0" });
      if (result.loi) shiftError = `Sheet Đăng ký ca: ${result.loi}`;
    }
    if (!profiles) {
      return {
        loi: `Không tải được sheet Hồ sơ.${describeFailure(SHEETS.profiles)}${shiftError ? ` ${shiftError}` : " Đăng ký ca vẫn cập nhật."}`,
        caXong: !shiftError,
      };
    }
    const result = await postToServer("/api/ho-so/dong-bo", profiles, who);
    return shiftError && !result.loi ? { ...result, loiCa: shiftError } : result;
  } catch {
    return { loi: "Máy chủ Trợ lý chưa chạy, hoặc mất mạng khi tải sheet." };
  } finally {
    isSyncing = false;
    release();
  }
}

async function syncIfDue() {
  const now = new Date();
  if (now.getHours() < DAILY_SYNC_HOUR) return;
  const todayMark = new Date(now);
  todayMark.setHours(DAILY_SYNC_HOUR, 0, 0, 0);
  try {
    const status = await (await fetch(COPILOT_SERVER_URL + "/api/ho-so/dong-bo", { headers: { "X-Tro-Ly": "1" } })).json();
    const isFresh = (value) => value && new Date(value) >= todayMark;
    if (status.dang || (isFresh(status.lanCuoi) && isFresh(status.ca?.lanCuoi))) return;
    if (
      status.ca?.loiTu &&
      !isFresh(status.ca?.lanCuoi) &&
      isFresh(status.lanCuoi) &&
      Date.now() - Date.parse(status.ca.loiTu) < RETRY_AFTER_ERROR_MS
    ) {
      return;
    }
    if (status.loiTu && Date.now() - Date.parse(status.loiTu) < RETRY_AFTER_ERROR_MS) return;
  } catch {
    return; // server not running: try again next round
  }
  await syncSheets("tự động");
}

export function registerSheetSync() {
  // 06/12: re-creating an alarm with the same name restarts its 30-minute clock ⇒ create only when missing.
  chrome.alarms.get(ALARM_NAME).then((alarm) => {
    if (!alarm) chrome.alarms.create(ALARM_NAME, { delayInMinutes: 1, periodInMinutes: 30 });
  });
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM_NAME) syncIfDue();
  });
  chrome.runtime.onStartup.addListener(syncIfDue);
  chrome.runtime.onInstalled.addListener(() => setTimeout(syncIfDue, 5000));

  // Manual "Đồng bộ sheet" button in the student card (managers).
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== "dong-bo-ho-so" || sender.id !== chrome.runtime.id) return undefined;
    syncSheets(message.ai).then(sendResponse);
    return true;
  });
}
