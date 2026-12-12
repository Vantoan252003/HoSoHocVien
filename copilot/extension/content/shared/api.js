// Content-script RPC wrapper that sends API requests through the background service worker.
/* global chrome */

export function callCopilotApi(path, method = "GET", body) {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage({ type: "api", path, method, body }, (response) => {
        resolve(response || { loi: "Tiện ích mất kết nối, tải lại trang Pancake" });
      });
    } catch {
      resolve({ loi: "Tiện ích vừa được cập nhật, tải lại trang Pancake (F5)" });
    }
  });
}
