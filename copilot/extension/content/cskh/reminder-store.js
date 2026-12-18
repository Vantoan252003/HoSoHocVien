// Homework-reminder ("Nhắc trả bài") data: list from the server, per-person working state, persisted runs,
// Pancake quick-reply texts (read-only GET on the user's own Pancake session), and light polling.
/* global chrome */

import { callCopilotApi } from "../shared/api.js";
import { appState, getPanelMode, requestRender } from "../shared/app-state.js";
import { openConversation, sleep } from "../shared/pancake-dom.js";
import { SHARED_SHORTCUTS } from "./reminder-rules.js";

// List + UI state. w[conv] = per-person working state (see getWorkState).
export const reminderState = {
  ds: null, // GET /api/nhac-tra-bai response
  dang: false,
  loi: "",
  luc: 0,
  tab: "viec", // CSKH tab: "viec" | "nhac" | "hv"
  w: {},
  mau: null, // quick-reply shortcut -> text
  cho: null, // conversation waiting to be auto-filled on arrival
  kiem: null, // live new-message check { conv, tt: "dang"|"ok"|"xet"|"loi"|"dien", ... }
  boLy: null, // skip-reason input text while asking for a reason
  tim: null, // course code currently being searched in Pancake
  dungMo: null, // 18/12: "Quay lại" at the unread warning ⇒ this conversation was not opened; the run waits on "Mở lại"
};

// Run chosen on web Hồ sơ (30/11): fixed sentences + order. Persisted as storage `luot`.
export const webRun = { chay: false, i: 0, ngay: 0 };
// "Làm" run over one list group (02/12). Persisted as storage `nb-di`.
export const groupRun = { chay: false, nhom: "", ngay: 0, muc: "", qua: {} };

export function persistWebRun() {
  webRun.ngay = reminderState.ds?.ngay || webRun.ngay;
  chrome.storage.local.set({ luot: { ...webRun } });
}

export function persistGroupRun() {
  chrome.storage.local.set({ "nb-di": { ...groupRun } });
}

export function findReminderRow(conversationId) {
  return reminderState.ds?.ds?.find((row) => row.conv === conversationId);
}

// Per-person state: chosen series/sentence, custom text, filled flag, messages…
export function getWorkState(row) {
  const saved = row.xungHS || "";
  const work = (reminderState.w[row.conv] ??= { s: row.cau.s, i: row.cau.i, k: row.cau.k || "", deXuat: row.cau.ma, rieng: Boolean(row.cr), txt: "", xungHS: saved });
  // 14/12: the server moved to another sentence (homework arrived, reminded again…) ⇒ follow it, unless text is filled.
  if (work.deXuat !== row.cau.ma && !work.dien) {
    Object.assign(work, { deXuat: row.cau.ma, s: row.cau.s, i: row.cau.i, k: row.cau.k || "" });
  }
  // 13/12: pronoun changed in the profile ⇒ drop the series and the machine draft made for the old one (typed text stays).
  if (work.xungHS !== saved && !work.dien) {
    work.xungHS = saved;
    work.s = row.cau.s;
    if (work.txt === work.mayTxt) {
      work.txt = "";
      work.tuSoan = false;
    }
  }
  return work;
}

export function getWebRunItem() {
  return (webRun.chay ? reminderState.ds?.luot?.ds?.[webRun.i] : null) || null;
}

export async function loadReminders() {
  if (reminderState.dang) return;
  reminderState.dang = true;
  const response = await callCopilotApi("/api/nhac-tra-bai");
  reminderState.dang = false;
  if (response.loi) {
    reminderState.loi = response.loi;
  } else {
    const activeId = appState.activeConvId;
    reminderState.ds = response;
    reminderState.loi = "";
    reminderState.luc = Date.now();
    if (webRun.ngay && webRun.ngay !== response.ngay) {
      webRun.chay = false;
      webRun.i = 0;
      persistWebRun();
    }
    if (!response.luot && webRun.chay) {
      webRun.chay = false;
      persistWebRun();
    }
    if (groupRun.chay && groupRun.ngay !== response.ngay) {
      groupRun.chay = false;
      groupRun.muc = "";
      persistGroupRun();
    }
    const notFilledHere = !reminderState.w[activeId]?.dien;
    if (
      groupRun.chay &&
      groupRun.muc &&
      groupRun.muc === activeId &&
      reminderState.diDaMo !== activeId &&
      !reminderState.cho &&
      notFilledHere
    ) {
      reminderState.diDaMo = activeId;
      reminderState.cho = activeId;
    }
    // Page reloaded in the middle of a run ⇒ resume auto-fill for the current person.
    const runItem = getWebRunItem();
    if (runItem && runItem.conv === activeId && !reminderState.cho && notFilledHere) {
      reminderState.cho = activeId;
    }
  }
  if (getPanelMode() === "cskh") requestRender();
}

// Wait for an in-flight list load, then force a fresh one.
export async function reloadRemindersNow() {
  for (let attempt = 0; attempt < 40 && reminderState.dang; attempt++) await sleep(250);
  reminderState.luc = 0;
  await loadReminders();
}

const QUICK_REPLY_PATTERN = /^(nt|nat|ng|nag|te)\d+$/;

// Reminder shortcut texts from Pancake page settings, so CSKH can preview the sentence. Read-only GET.
export async function loadQuickReplyTexts() {
  if (reminderState.mau || reminderState.dangMau) return;
  reminderState.dangMau = true;
  try {
    const pageId = (reminderState.ds?.ds?.[0]?.conv || appState.activeConvId || "").split("_")[0];
    if (!pageId) {
      reminderState.dangMau = false;
      return;
    }
    const settings = await fetch(
      `/api/v1/pages/${pageId}/settings?load_quick_replies_only=true&client_version=824`,
      { credentials: "include" },
    ).then((response) => response.json());
    const texts = {};
    for (const reply of settings?.quick_replies?.data?.quick_replies || []) {
      if (QUICK_REPLY_PATTERN.test(reply.shortcut) || SHARED_SHORTCUTS.includes(reply.shortcut)) {
        texts[reply.shortcut] = (reply.messages || []).map((message) => message.message || "").join("\n");
      }
    }
    reminderState.mau = texts;
  } catch {
    reminderState.mau = {};
  }
  reminderState.dangMau = false;
  if (getPanelMode() === "cskh") requestRender();
}

// Open a person's conversation from the list. `forReminder` = auto-fill the reminder on arrival.
// 18/12 (thầy, TƯ): openConversation first waits for the warning "hội thoại chưa được Đánh dấu chưa đọc" when the
// conversation being left was unread and not handled. "Quay lại" ⇒ false: nothing opens, so nothing may wait to be
// filled; runs stay where they are and show only "Mở lại" (never move on by themselves).
// Returns false only for the latest open; an open replaced by a newer one (Mở lại, Bỏ qua…) returns undefined.
let openSeq = 0;
export async function goToConversation(conversationId, searchCode = null, forReminder = true) {
  const seq = ++openSeq;
  reminderState.dungMo = null;
  if (forReminder) {
    reminderState.cho = conversationId;
    reminderState.kiem = null;
  }
  const code = searchCode || findReminderRow(conversationId)?.ma?.[0];
  const opened = await openConversation(conversationId, code, (searching) => {
    reminderState.tim = searching;
    requestRender();
  });
  if (seq !== openSeq) return undefined;
  if (opened === false) {
    if (reminderState.cho === conversationId) reminderState.cho = null;
    if (reminderState.kiem?.conv === conversationId) reminderState.kiem = null;
    if (reminderState.diDaMo === conversationId) reminderState.diDaMo = null; // never opened ⇒ arriving later still fills
    reminderState.dungMo = conversationId;
    requestRender();
  }
  return opened;
}

let sessionVersion = null;

export function startReminderPolling() {
  chrome.storage.local.get("luot", (stored) => {
    if (stored?.luot) Object.assign(webRun, stored.luot);
  });
  chrome.storage.local.get("nb-di", (stored) => {
    if (stored?.["nb-di"]) Object.assign(groupRun, stored["nb-di"]);
  });
  setInterval(() => {
    if (appState.user && getPanelMode() === "cskh" && Date.now() - (reminderState.luc || 0) > 120e3) {
      loadReminders();
    }
  }, 30e3);
  // 01/12: ask the cheap version counter every 15 s ⇒ web Hồ sơ just mailed / locked / unlocked ⇒ reload now.
  setInterval(async () => {
    if (!appState.user || !reminderState.ds || document.hidden) return;
    const response = await callCopilotApi("/api/nhac-tra-bai/phien");
    if (response?.loi || !response?.v) return;
    if (sessionVersion && response.v !== sessionVersion) {
      reminderState.luc = 0;
      await loadReminders();
      requestRender();
    }
    sessionVersion = response.v;
  }, 15e3);
}
