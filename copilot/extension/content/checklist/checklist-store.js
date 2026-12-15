// GV shift checklist (15/12 thầy: work is assigned right inside the panel and replaces the tags and the bot).
// State + server calls (`/api/checklist/*`). The server keeps the ledger (one conversation = one GV) and ticks by itself
// when it sees the reply on Pancake; this side only shows it, opens conversations and reports "cannot do".
/* global chrome */

import { callCopilotApi } from "../shared/api.js";
import { appState, getPanelMode, requestRender } from "../shared/app-state.js";
import { openConversation } from "../shared/pancake-dom.js";

const POLL_MS = 15e3;
const HIDDEN_POLL_MS = 120e3; // no checklist for this person yet: only ask now and then

export const checklist = {
  data: null, // last answer of /xem; { an: true } = this person has no checklist yet
  error: "",
  open: false, // the Checklist tab is in front
  viewGv: null, // manager: whose list to look at
  exit: null, // { conv, kind, note } row whose "⋯" is open
  answer: null, // { conv, note } manager / Sales answering a handed-over row
  ask: null, // { conv, kind, note } "Nhờ GV" form of Sales / CSKH
  showOld: false, // manager: rows waiting over 3 days are unfolded
  busy: false,
  msg: "",
  redraw: () => requestRender(), // replaced by the view: Sales / CSKH redraw only their own block, typed forms stay
};

export const hasChecklist = () => Boolean(checklist.data && !checklist.data.an);

async function post(action, body = {}) {
  const { phien } = await chrome.storage.local.get("phien");
  return callCopilotApi(`/api/checklist/${action}`, "POST", { ...body, phien: phien || "" });
}

let sequence = 0;
let lastShown = "";
let lastUserId = null;
let lastAsked = 0;

// What the panel would draw; minutes are drawn from timestamps, so the minute itself is part of it.
const fingerprint = (data) => JSON.stringify([data, Math.floor(Date.now() / 60e3)]);
const isTyping = () => Boolean(checklist.exit || checklist.answer || checklist.ask);

/** The conversation open now: Facebook (Page lớn / Page nhỏ), else the personal Zalo one Sales has open (15/12: Request Check on Zalo too). */
export const openConv = () => appState.activeConvId || appState.zaloConvId || null;

export async function loadChecklist() {
  if (!appState.user) return;
  const ticket = ++sequence;
  lastAsked = Date.now();
  const userId = appState.user.id;
  const answer = await post("xem", { conv: openConv(), gv: checklist.viewGv });
  if (ticket !== sequence || appState.user?.id !== userId) return; // a newer answer or another person
  if (answer.loi) {
    // An older server has no such door: stay silent, the panel keeps its two tabs.
    checklist.error = hasChecklist() ? answer.loi : "";
  } else {
    checklist.data = answer;
    checklist.error = "";
  }
  if (!hasChecklist()) checklist.open = false;
  const shown = fingerprint([checklist.data, checklist.error]);
  if (shown === lastShown) return;
  if (isTyping()) return; // never redraw under the person's hands; the next poll catches up
  lastShown = shown;
  if (checklist.open || getPanelMode() !== "gv") checklist.redraw();
  else checklist.onQuietUpdate?.(); // context / drafting tab in front: touch only the tab label and the notice
}

export function openChecklist() {
  checklist.open = true;
  checklist.msg = "";
  requestRender();
  loadChecklist();
}

export function closeChecklist() {
  checklist.open = false;
  checklist.exit = null;
  checklist.answer = null;
}

// 15/12 thầy: a row from another page (Page nhỏ / Zalo / Page lớn) is never handled here; it opens in a new tab beside this one.
export function openAway(task) {
  if (!task?.link) return;
  post("mo", { conv: task.conv });
  window.open(task.link, "_blank");
}

// Click a name ⇒ that conversation opens and Bối cảnh comes to front.
export function openTask(task) {
  closeChecklist();
  const session = appState.sessions.get(task.conv);
  if (session) session.tab = "ctx";
  post("mo", { conv: task.conv });
  if (task.conv === appState.activeConvId) requestRender();
  else openConversation(task.conv, task.ma);
  requestRender();
}

async function send(action, body) {
  if (checklist.busy) return null;
  checklist.busy = true;
  checklist.redraw();
  const answer = await post(action, body);
  checklist.busy = false;
  checklist.msg = answer.loi || "";
  return answer;
}

export async function submitExit() {
  const { conv, kind, note } = checklist.exit;
  const answer = await send("thoat", { conv, kieu: kind, ghi: note });
  if (answer && !answer.loi) checklist.exit = null;
  lastShown = "";
  if (answer && !answer.loi) await loadChecklist();
  checklist.redraw();
}

export async function submitAnswer(result) {
  const { conv, note } = checklist.answer;
  const answer = await send("nhan", { conv, kq: result, ghi: note });
  if (answer && !answer.loi) checklist.answer = null;
  lastShown = "";
  if (answer && !answer.loi) await loadChecklist();
  checklist.redraw();
}

// 15/12 thầy: "cần có nút hoàn tác". The person who asked (or a manager) takes the request back.
export async function submitUndo(conv = openConv()) {
  if (!conv) return;
  const answer = await send("rut", { conv });
  if (answer && !answer.loi) checklist.msg = answer.gvGiu ? `Đã rút lời nhờ. ${answer.gvGiu} thấy ca đã được rút.` : "Đã rút lời nhờ.";
  else if (answer?.loi) checklist.msg = answer.loi;
  lastShown = "";
  await loadChecklist();
  checklist.redraw();
}

export async function submitAsk(studentName) {
  const { conv, kind, note } = checklist.ask;
  const answer = await send("nho", { conv, viec: kind, ghi: note, ten: studentName });
  if (answer && !answer.loi) {
    checklist.ask = null;
    checklist.msg = answer.dangGiu ? `Đã nhờ. ${answer.dangGiu} đang giữ ca này.` : "Đã nhờ. GV đang trực sẽ nhận.";
  }
  lastShown = "";
  if (answer && !answer.loi) await loadChecklist();
  checklist.redraw();
}

// One press: the conversation goes straight into the GV assignment as a level check (right after urgent rows).
/** conv: mã hội thoại, bỏ trống thì lấy hội thoại đang mở (Sales gọi được từ chỗ khác, như Zalo, khi máy chủ nhận). */
export async function submitCheck(studentName, conv = openConv()) {
  if (!conv) return;
  const answer = await send("nho", { conv, viec: "check", ghi: "", ten: studentName });
  if (answer && !answer.loi) checklist.msg = answer.dangGiu ? `Đã nhờ check trình độ. ${answer.dangGiu} đang giữ ca này.` : "Đã nhờ check trình độ. GV trực check sẽ nhận.";
  lastShown = "";
  if (answer && !answer.loi) await loadChecklist();
  checklist.redraw();
}

export async function setPaused(paused) {
  await send("dung", { dung: paused });
  lastShown = "";
  await loadChecklist();
  checklist.redraw();
}

export function viewGv(id) {
  checklist.viewGv = id;
  lastShown = "";
  loadChecklist();
}

export function startChecklistPolling() {
  let lastConversation = null;
  setInterval(() => {
    const userId = appState.user?.id || null;
    if (userId !== lastUserId) {
      lastUserId = userId;
      lastShown = "";
      Object.assign(checklist, { data: null, open: false, viewGv: null, exit: null, answer: null, ask: null, msg: "" });
      if (userId) loadChecklist();
      return;
    }
    // Another conversation came to front: ask at once, somebody else may be on it.
    if (userId && openConv() !== lastConversation) {
      lastConversation = openConv();
      checklist.msg = "";
      if (checklist.ask && checklist.ask.conv !== lastConversation) checklist.ask = null;
      if (hasChecklist()) loadChecklist();
    }
  }, 500);
  setInterval(() => {
    if (appState.user && !document.hidden && (hasChecklist() || Date.now() - lastAsked > HIDDEN_POLL_MS)) loadChecklist();
  }, POLL_MS);
}
