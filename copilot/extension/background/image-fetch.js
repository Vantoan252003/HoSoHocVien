// "lay-anh" (30/11): the CSKH panel copies an evaluation-sheet image from local web Hồ sơ to the clipboard,
// so a person pastes it into the reply box. Only images under 127.0.0.1:8765/phieu/ are readable.
/* global chrome */

import { EVALUATION_IMAGE_PATTERN } from "./config.js";

function blobToDataUrl(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

export function registerImageFetch() {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== "lay-anh" || sender.id !== chrome.runtime.id) return undefined;
    if (!EVALUATION_IMAGE_PATTERN.test(String(message.url || ""))) return undefined;

    fetch(message.url, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.blob();
      })
      .then(blobToDataUrl)
      .then((data) => sendResponse({ data }))
      .catch((error) => sendResponse({ loi: String(error.message || error) }));
    return true;
  });
}
