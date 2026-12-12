// Sales hand-over state machine (thầy 29/11 "cắt gọn"): one "Chốt" click ⇒ web Hồ sơ saves the profile
// in the background, the Pancake note line and message 1 are pre-filled; when the person sends a message the
// next one is pre-filled. Never saves the note, never sends: the person presses Enter / Send in Pancake.
/* global chrome */

import { callCopilotApi, sendExtensionMessage } from "../shared/api.js";
import { appState, requestRender } from "../shared/app-state.js";
import { addDaysIso, dmyToIso, todayIsoVN } from "../shared/dates.js";
import {
  countPageMessages,
  fillEmptyCustomerNote,
  fillEmptyReplyComposer,
  isCustomerNoteEmpty,
  isReplyComposerEmpty,
} from "../shared/pancake-dom.js";
import { listHandoverMessages } from "./templates.js";

const PROFILE_SITE_TIMEOUT_MS = 25e3;

// conversation id -> { profile: { busy, loi, data }, flow }
const salesStates = new Map();

export function getSalesState(conversationId) {
  let state = salesStates.get(conversationId);
  if (!state) {
    state = {};
    salesStates.set(conversationId, state);
  }
  return state;
}

export function resetSalesState(conversationId) {
  salesStates.set(conversationId, {});
}

// Read-only: server reads Pancake via `/ho-so` (gmail, code in notes, package, start date). No AI.
export async function loadSalesProfile(conversationId) {
  const state = getSalesState(conversationId);
  if (state.profile?.busy) return;
  state.profile = { busy: true };
  if (conversationId === appState.activeConvId) requestRender();
  const response = await callCopilotApi(`/api/hoi-thoai/${encodeURIComponent(conversationId)}/ho-so`);
  state.profile = response.loi ? { loi: response.loi } : { data: response };
  if (conversationId === appState.activeConvId) requestRender();
}

// Steps: "phat" (detected) → "xem" (review form) → "lam" (doing the 4 tasks).
export function createHandoverFlow(profile) {
  const previousCourse =
    (profile.ghiMa || []).slice().sort((a, b) => dmyToIso(a.den).localeCompare(dmyToIso(b.den))).pop() ||
    (profile.ma.length ? { ma: profile.ma[profile.ma.length - 1] } : null);
  return {
    buoc: "phat",
    gh: Boolean(previousCourse),
    cu: previousCourse,
    gmail: profile.gmail[0] || "",
    goi: profile.goi || "20W",
    sd: profile.bd?.sd || addDaysIso(todayIsoVN(), 1),
    sdCau: profile.bd?.cau || "",
    bai: 1,
    xong: {},
    tin: 0,
    msg: "",
  };
}

export function fillCurrentMessage(flow, conversationId) {
  const message = listHandoverMessages(flow)[flow.tin];
  if (!message) return false;
  const result = fillEmptyReplyComposer(message.t, conversationId);
  if (result.loi) {
    flow.msg = result.loi;
    return false;
  }
  flow.dien = true;
  flow.n0 = countPageMessages();
  flow.msg = "";
  return true;
}

export function fillNoteLine(flow, conversationId) {
  const result = fillEmptyCustomerNote(flow.gcDong || "", conversationId);
  if (result.loi) {
    flow.msg = result.loi;
    return false;
  }
  flow.xong.gc = true;
  flow.gcTT = "dien";
  return true;
}

// Hand the data to web Hồ sơ. `silent` = auto-save in the background tab (Chốt);
// otherwise the Hồ sơ tab comes to the front for manual review.
export async function sendToProfileSite(flow, profile, silent) {
  const conversationId = appState.activeConvId;
  const data = {
    ...profile,
    viec: "tl",
    troLy: "",
    xungHo: "",
    luc: Date.now(),
    sales: {
      gmail: flow.gmail,
      goi: flow.goi,
      sd: flow.gh || flow.chuaKH ? "" : flow.sd,
      gh: flow.gh,
      tuLuu: silent,
    },
  };
  chrome.storage.local.remove(`hsl:${conversationId}`);
  if (silent) {
    flow.hsTT = "dang";
    flow.hsLuc = Date.now();
    flow.hsLy = "";
  }
  const response = await sendExtensionMessage({ type: "mo-ho-so", data, ngam: silent });
  if (response?.loi) {
    flow.hsTT = "loi";
    flow.hsLy = response.loi;
  } else {
    flow.moHS = true;
    if (!silent) flow.hsTT = "mo";
  }
  if (conversationId === appState.activeConvId) requestRender();
}

// web Hồ sơ saved ⇒ new course code + Pancake note line arrive via profile-site/bridge.js (storage gc:<conv>).
export function receiveNoteLine(conversationId, value) {
  const flow = salesStates.get(conversationId)?.flow;
  if (!flow || !value?.ghiChu) return false;
  flow.gcDong = value.ghiChu;
  flow.maMoi = value.ma || "";
  flow.xong.hs = true;
  flow.hsTT = "xong";
  chrome.storage.local.remove(`gc:${conversationId}`);
  // The note box belongs to the open conversation ⇒ only fill when it is this one.
  if (conversationId === appState.activeConvId && flow.buoc === "lam" && !flow.xong.gc) {
    fillNoteLine(flow, conversationId);
  }
  if (conversationId === appState.activeConvId) requestRender();
  return true;
}

// web Hồ sơ could not auto-save (missing field, duplicate Gmail, signed out…) ⇒ its tab is already in front.
function receiveAutoSaveResult(conversationId, value) {
  const flow = salesStates.get(conversationId)?.flow;
  if (!flow || flow.xong.hs || value.ok) return;
  flow.hsTT = "loi";
  flow.hsLy = value.ly || "";
  if (conversationId === appState.activeConvId) requestRender();
}

// Ask storage once for a note line that arrived while this panel was not watching.
export function pullPendingNoteLine(conversationId, flow) {
  if (!flow.moHS || flow.gcDong || flow.hoiGC) return;
  flow.hoiGC = true;
  chrome.storage.local.get(`gc:${conversationId}`).then((stored) => {
    flow.hoiGC = false;
    const value = stored[`gc:${conversationId}`];
    if (value) receiveNoteLine(conversationId, value);
  });
}

function watchHandoverProgress() {
  const conversationId = appState.activeConvId;
  const flow = conversationId && salesStates.get(conversationId)?.flow;
  if (!flow || flow.buoc !== "lam") return;
  let changed = false;

  // Sent = composer emptied and the page has one more outgoing message ⇒ pre-fill the next message.
  if (flow.dien && isReplyComposerEmpty() && countPageMessages() > flow.n0) {
    flow.dien = false;
    flow.tin++;
    changed = true;
    const total = listHandoverMessages(flow).length;
    if (flow.tin < total) {
      setTimeout(() => {
        const stillHere =
          appState.activeConvId === conversationId &&
          salesStates.get(conversationId)?.flow === flow &&
          flow.buoc === "lam" &&
          !flow.dien &&
          flow.tin < total;
        if (stillHere) {
          fillCurrentMessage(flow, conversationId);
          requestRender();
        }
      }, 900);
    }
  }
  if (flow.gcTT === "dien" && isCustomerNoteEmpty()) {
    flow.gcTT = "luu"; // the person pressed Enter in the note box
    changed = true;
  }
  if (flow.hsTT === "dang" && Date.now() - flow.hsLuc > PROFILE_SITE_TIMEOUT_MS) {
    flow.hsTT = "loi";
    flow.hsLy = "Chưa thấy trang Hồ sơ trả lời.";
    changed = true;
  }
  if (changed) requestRender();
}

export function startSalesWatchers() {
  setInterval(watchHandoverProgress, 800);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const [key, change] of Object.entries(changes)) {
      if (key.startsWith("gc:") && change.newValue) receiveNoteLine(key.slice(3), change.newValue);
      if (key.startsWith("hsl:") && change.newValue) receiveAutoSaveResult(key.slice(4), change.newValue);
    }
  });
}
