// Opens web Hồ sơ học viên from the Pancake panel (27/11–29/11).
// Student data never goes into a URL: it is parked in extension storage under a one-time id
// and the Hồ sơ page (profile-site/bridge.js) picks it up and deletes it.
/* global chrome */

import { PROFILE_SITE_URL } from "./config.js";

const STUDENT_CODE_PATTERN = /^[A-Z]\d{5}$/;

async function findProfileTab() {
  const tabs = await chrome.tabs.query({ url: PROFILE_SITE_URL + "*" });
  return tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0] || null;
}

async function bringToFront(tab) {
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}

// "mo-ho-so": hand a student's data over. `ngam` (29/11) = Sales pressed Chốt: save silently without switching tabs.
async function openWithStudentData(data, silent) {
  const id = crypto.randomUUID();
  await chrome.storage.local.set({ ["chuyen:" + id]: data });
  const tab = await findProfileTab();
  if (tab) {
    await chrome.tabs.sendMessage(tab.id, { type: "tu-pancake-moi", id });
    if (!silent) await bringToFront(tab);
  } else {
    await chrome.tabs.create({ url: `${PROFILE_SITE_URL}#tu-pancake=${id}`, active: !silent });
  }
}

// "mo-hv": show one student's profile by course code.
async function openStudent(code) {
  const tab = await findProfileTab();
  if (!tab) {
    await chrome.tabs.create({ url: `${PROFILE_SITE_URL}#xem=${code}` });
    return;
  }
  await chrome.tabs.sendMessage(tab.id, { type: "xem-hv", ma: code });
  await bringToFront(tab);
}

export function registerProfileSiteBridge() {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) return;

    if (message?.type === "mo-ho-so") {
      openWithStudentData(message.data, Boolean(message.ngam))
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ loi: "Không mở được Hồ sơ học viên. Tải lại tiện ích rồi thử lại." }));
      return true;
    }

    if (message?.type === "mo-hv" && STUDENT_CODE_PATTERN.test(String(message.ma || ""))) {
      openStudent(message.ma)
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ loi: "Không mở được Hồ sơ học viên. F5 trang Hồ sơ rồi thử lại." }));
      return true;
    }

    // "len-truoc": the Hồ sơ page asks to come to the front (it needs a person to double-check).
    if (message?.type === "len-truoc" && sender.tab) {
      bringToFront(sender.tab).catch(() => {});
    }
    return undefined;
  });
}
