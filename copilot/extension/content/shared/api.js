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

// Message to the extension's own background worker (profile site, sheet sync, image fetch).
// Resolves with `{ loi }` instead of throwing when the extension was reloaded under the page.
export function sendExtensionMessage(message, disconnectedError = "Tiện ích mất kết nối, tải lại trang") {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(message, (response) => resolve(response || { loi: disconnectedError }));
    } catch {
      resolve({ loi: "Tiện ích vừa cập nhật, tải lại trang (F5)" });
    }
  });
}
