// Opens web Hồ sơ học viên (localhost:3000) from the Pancake panel (27/11–29/11; 21/12 moved off the old 8765 web).
// Student data never goes into a URL: it is parked in extension storage under a one-time id
// and the Hồ sơ page (profile-site/bridge.js) picks it up and deletes it.
/* global chrome */

import { FRESH_TAB_KEY, PROFILE_SITE_OTHER_APPS, PROFILE_SITE_TABS, PROFILE_SITE_URL } from "./config.js";

const STUDENT_CODE_PATTERN = /^[A-Z]\d{5}$/;

const isProfileTab = (tab) => {
  try {
    return !PROFILE_SITE_OTHER_APPS.test(new URL(tab.url).pathname);
  } catch {
    return false;
  }
};

async function findProfileTab() {
  const tabs = (await chrome.tabs.query({ url: PROFILE_SITE_TABS })).filter(isProfileTab);
  return tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0] || null;
}

async function bringToFront(tab) {
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}

// The newest Hồ sơ tab, if its bridge answers. A tab opened before the extension was reloaded has no live bridge:
// then a fresh tab is opened instead of failing.
async function tellOpenTab(message) {
  const tab = await findProfileTab();
  if (!tab) return null;
  try {
    await chrome.tabs.sendMessage(tab.id, message);
    return tab;
  } catch {
    return null;
  }
}

async function openFreshTab(pending, active) {
  await chrome.storage.local.set({ [FRESH_TAB_KEY]: { ...pending, luc: Date.now() } });
  await chrome.tabs.create({ url: PROFILE_SITE_URL, active });
}

// "mo-ho-so": hand a student's data over. `ngam` (29/11) = Sales pressed Chốt: save silently without switching tabs.
async function openWithStudentData(data, silent) {
  const id = crypto.randomUUID();
  await chrome.storage.local.set({ ["chuyen:" + id]: data });
  const tab = await tellOpenTab({ type: "tu-pancake-moi", id });
  if (!tab) await openFreshTab({ tu: id }, !silent);
  else if (!silent) await bringToFront(tab);
}

// "mo-hv": show one student's profile by course code.
async function openStudent(code) {
  const tab = await tellOpenTab({ type: "xem-hv", ma: code });
  if (!tab) await openFreshTab({ xem: code }, true);
  else await bringToFront(tab);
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
