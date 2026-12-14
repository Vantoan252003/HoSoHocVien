// Bridge between the Pancake content script and the local Copilot server (127.0.0.1:8787).
// Never stores tokens or API keys; aborts hanging requests after 150 seconds.
/* global chrome */

export const COPILOT_SERVER_URL = "http://127.0.0.1:8787";
const REQUEST_TIMEOUT_MS = 150_000;
// Read by staff, usually while the server restarts. Keep the words "chưa chạy": content/auth/session.js uses them
// to tell "server down for a moment" from "session invalid" (otherwise every restart would sign everybody out).
export const SERVER_DOWN_MESSAGE =
  "Trợ lý đang khởi động lại hoặc chưa chạy. Đợi khoảng 1 phút rồi thử lại, vẫn vậy thì báo quản lý.";

export function registerApiProxy() {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== "api" || sender.id !== chrome.runtime.id) {
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    fetch(COPILOT_SERVER_URL + message.path, {
      signal: controller.signal,
      method: message.method || "GET",
      headers: {
        "X-Tro-Ly": "1",
        "content-type": "application/json",
      },
      body: message.body ? JSON.stringify(message.body) : undefined,
    })
      .then(async (response) => {
        const data = await response
          .json()
          .catch(() => ({ loi: "Máy chủ trả dữ liệu lạ" }));
        sendResponse(response.ok ? data : { loi: data.loi || `Lỗi ${response.status}` });
      })
      .catch((error) => {
        const isTimeout = error?.name === "AbortError";
        sendResponse({
          loi: isTimeout
            ? "Chờ quá 2,5 phút chưa có kết quả. Bấm Thử lại."
            : SERVER_DOWN_MESSAGE,
        });
      })
      .finally(() => clearTimeout(timeoutId));

    return true; // keep message channel open for async response
  });
}
