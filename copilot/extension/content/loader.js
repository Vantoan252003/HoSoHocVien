// Manifest V3 content-script bootstrapper: loads the ES module entrypoint inside the extension origin.
/* global chrome */
import(chrome.runtime.getURL("content/index.js")).catch((error) => {
  console.error("[Feedback Copilot] Failed to load content script:", error);
});
