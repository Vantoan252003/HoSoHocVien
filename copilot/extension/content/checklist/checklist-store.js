// GV shift checklist (15/12 thầy: work is assigned right inside the panel and replaces the tags and the bot).
// State + server calls (`/api/checklist/*`). The server keeps the ledger (one conversation = one GV) and ticks by itself
// when it sees the reply on Pancake; this side only shows it, opens conversations and reports "cannot do".
/* global chrome */

import { onUserChange } from "../auth/session.js";
import { callCopilotApi } from "../shared/api.js";
import { appState, getPanelMode, requestRender } from "../shared/app-state.js";
import { getActiveCustomerName, openConversation } from "../shared/pancake-dom.js";
import { markConversationHandled, unmarkConversationHandled } from "../shared/unread-guard.js";
import { openReservation } from "../reservation/reservation-store.js";
import { wakeUndoBar } from "./undo-bar.js"; // BÍ THƯ 17/12: mọi đếm ngược gửi lệnh có thanh Hoàn tác chung ở mọi tab

const POLL_MS = 15e3;
const HIDDEN_POLL_MS = 120e3; // the server said "no checklist for this person" ({ an: true }): only ask now and then
// 18/12 tối (thầy đổi qua lại Đức Hiếu / Trần Huy, Đức Hiếu không có tab): ngay sau khi đăng nhập hay đổi người mà chưa có
// câu trả lời (máy chủ đang bận, lỗi mạng, phiên chưa kịp ghi) thì hỏi lại mỗi RETRY_MS trong FRESH_MS đầu, không đợi 2 phút.
const RETRY_MS = 3e3;
const FRESH_MS = 120e3;
const STUCK_MS = 8e3; // a question still unanswered after this long (server hung): ask again beside it

export const checklist = {
  data: null, // last answer of /xem; { an: true } = this person has no checklist yet
  error: "",
  open: false, // the Checklist tab is in front
  salesTab: "chat", // Sales panel: "chat" (Hội thoại) | "follow" (Đang theo dõi) | "wait" (Yêu cầu đang chờ)
  viewGv: null, // manager: whose list to look at
  exit: null, // { conv, kind, note, gvId, gvName, step, err, row } row whose "⋯" is open
  exitWait: null, // { conv, kind, note, gvId, gvName, endsAt, timer } 10-second countdown before sending /thoat
  answer: null, // { conv, note } manager / Sales answering a handed-over row
  replySales: null, // { conv, note } Sales answering a GV → Sales request (Trả lại GV / Đã lo xong)
  followEdit: null, // { conv, note } Sales editing a short note on a followed customer
  showAllFollowDone: false,
  ask: null, // { conv, kind, note } "Phản hồi gấp" form of Sales / CSKH, open before the countdown
  pending: null, // { conv, kind, note, name, endsAt, timer } 10-second countdown: nothing sent yet
  askSales: null, // { conv, group, note, handoff, err } GV → Sales request form, open before the countdown
  pendingSales: null, // { conv, group, note, handoff, name, endsAt, timer } 10-second countdown: nothing sent yet
  pendingAnswer: null, // { conv, kq, note, name, endsAt, timer } Quản lý/Sales trả lời ca GV chuyển: 10 giây, chưa gửi
  pendingReply: null, // { conv, kq, note, name, endsAt, timer } Sales "Trả lại GV" / "Đã lo xong": 10 seconds, nothing sent yet
  unfollows: {}, // conv → { conv, name, endsAt, timer } Sales gỡ khỏi Đang theo dõi (mất cả ghi chú): 10 giây, chưa gửi; gỡ song song được
  salesMsg: "",
  startNote: "", // reason typed for "Bắt đầu ca ngay"
  confirmEarly: false, // more than 45 minutes early: "Bắt đầu luôn" or "Gửi Quản lý duyệt" asked first
  startErr: false, // pressed with no reason: the reason box shows red until something is typed
  focusNote: false, // put the cursor in the reason box on the next draw
  confirmAlways: false, // "Bắt đầu luôn" pressed: one more step, "Xác nhận bắt đầu" or "Quay lại"
  startWait: null, // { endsAt, timer } 10 seconds after "Xác nhận bắt đầu" to Hoàn tác: nothing sent yet
  confirmClose: false, // "Đóng ca lập tức" pressed: one more step, "Xác nhận đóng ca" or "Quay lại"
  closeWait: null, // { endsAt, timer } 10 seconds after "Xác nhận đóng ca" to Hoàn tác: nothing sent yet
  showOld: false, // manager: rows waiting over 3 days are unfolded
  showMismatch: false, // manager: waiting rows whose HỌC VIÊN tag and profile disagree are unfolded (19/12)
  showStall: false, // manager: rows where the teacher only wrote a stalling reply are unfolded (20/12)
  busy: false,
  msg: "",
  redraw: () => requestRender(), // replaced by the view: Sales / CSKH redraw only their own block, typed forms stay
};

export const hasChecklist = () => Boolean(checklist.data && !checklist.data.an);

export const RELOAD = "Tiện ích vừa được cập nhật, tải lại trang Pancake (F5)";
async function post(action, body = {}) {
  try {
    const { phien } = await chrome.storage.local.get("phien");
    return (await callCopilotApi(`/api/checklist/${action}`, "POST", { ...body, phien: phien || "" })) || { loi: RELOAD };
  } catch {
    return { loi: RELOAD }; // the extension was reloaded under an open Pancake page
  }
}

let sequence = 0;
let applied = 0; // ticket of the newest answer drawn: an older one arriving later is dropped, an older one arriving FIRST is kept
let lastShown = "";
let lastUserId = null;
let lastAsked = 0;
let asking = 0; // questions still on their way: no second one beside them before STUCK_MS
let freshUntil = 0; // until then (just signed in / switched person) a missing answer is asked again every RETRY_MS
/** No answer worth keeping yet: nothing came back, or only an error. `{ an: true }` is an answer. */
const noAnswer = () => !checklist.data;

// What the panel would draw; minutes are drawn from timestamps, so the minute itself is part of it.
const fingerprint = (data) => JSON.stringify([data, Math.floor(Date.now() / 60e3)]);
const FIELD = /^(INPUT|SELECT|TEXTAREA)$/;
let heldSince = 0;
function fieldInFocus() {
  if (!FIELD.test(appState.root?.activeElement?.tagName || "")) return (heldSince = 0), false;
  heldSince ||= Date.now();
  return Date.now() - heldSince < 60e3;
}
const isTyping = () => Boolean(checklist.exit || checklist.exitWait || checklist.answer || checklist.replySales || checklist.followEdit || checklist.ask || checklist.pending || checklist.askSales || checklist.pendingSales || checklist.pendingReply || checklist.pendingAnswer || Object.keys(checklist.unfollows).length || checklist.startWait || checklist.closeWait) || fieldInFocus();

/** 2: an open "⋯", "Trả lời" or "Gửi yêu cầu" whose row is gone (or another conversation is open) closes by itself,
 *  so the list never stands still behind a form that points at nothing. */
export function dropStale(data = checklist.data || {}) {
  if (checklist.exit && !checklist.exit.err && !(data.giu || []).some((row) => row.conv === checklist.exit.conv)) checklist.exit = null;
  if (checklist.answer && !(data.chuyen || []).some((row) => row.conv === checklist.answer.conv)) checklist.answer = null;
  if (checklist.replySales && !(data.guiSales || []).some((row) => row.conv === checklist.replySales.conv && !row.xong)) checklist.replySales = null;
  if (checklist.followEdit && !(data.theoDoi || []).some((row) => row.conv === checklist.followEdit.conv && !row.xong)) checklist.followEdit = null;
  if (checklist.ask && checklist.ask.conv !== openConv()) checklist.ask = null;
  if (checklist.askSales && checklist.askSales.conv !== openConv()) checklist.askSales = null;
}

/** The conversation open now: Facebook (Page lớn / Page nhỏ), else the personal Zalo one Sales has open (15/12: Request Check on Zalo too). */
export const openConv = () => appState.activeConvId || appState.zaloConvId || null;

// 16/12 (Uỷ ban): at the minute the shift starts, ask at once whatever tab is in front (the work used to show 15–30 s late).
let startTimer = null, startAt = 0;
function atShiftStart(at) {
  if (!at || at === startAt || at <= Date.now() || at - Date.now() > 6 * 3600e3) return;
  clearTimeout(startTimer);
  startAt = at;
  startTimer = setTimeout(() => loadChecklist(), at - Date.now() + 300);
  startTimer?.unref?.(); // Node (tests): a timer hours away must not keep the process alive
}

export async function loadChecklist() {
  if (!appState.user) return;
  const ticket = ++sequence;
  lastAsked = Date.now();
  const userId = appState.user.id;
  const conv = openConv();
  const ten = conv ? getActiveCustomerName() : "";
  asking++;
  let answer;
  try {
    answer = await post("xem", { conv, gv: checklist.viewGv, ...(ten ? { ten } : {}) });
  } finally {
    asking--;
  }
  if (ticket < applied || appState.user?.id !== userId) return; // a newer answer already drawn, or another person
  applied = ticket;
  if (answer.loi) {
    // An older server has no such door: stay silent, the panel keeps its two tabs.
    checklist.error = hasChecklist() ? answer.loi : "";
  } else {
    checklist.data = answer;
    checklist.error = "";
  }
  if (!hasChecklist()) {
    checklist.open = false;
    checklist.salesTab = "chat";
  }
  atShiftStart(checklist.data?.sap?.tu);
  dropStale();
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

export function setSalesTab(tab) {
  checklist.salesTab = tab === "wait" || tab === "follow" ? tab : "chat";
  checklist.msg = "";
  if (checklist.salesTab !== "wait") { checklist.answer = null; checklist.replySales = null; }
  if (checklist.salesTab !== "follow") checklist.followEdit = null;
  requestRender();
  if ((checklist.salesTab === "wait" || checklist.salesTab === "follow") && hasChecklist()) loadChecklist();
}

// 20/12 BÍ THƯ (replaces the bot, Dũng 19/12): every conversation a GV opens is reported to the server, so a case nobody
// holds goes straight to the GV who opened it in the last 10 minutes (no two people on one case). Once per change of conversation.
let lastOpened = null;
export function reportOpen(conv) {
  if (!conv || conv === lastOpened || !appState.user || getPanelMode() !== "gv") return;
  lastOpened = conv;
  post("mo", { conv });
}

// 15/12 thầy: a row from another page (Page nhỏ / Zalo / Page lớn) is never handled here; it opens in a new tab beside this one.
let lastAway = { conv: null, at: 0 };
export function openAway(task) {
  if (!task?.link) return;
  if (lastAway.conv === task.conv && Date.now() - lastAway.at < 2000) return; // a double click opens one tab
  lastAway = { conv: task.conv, at: Date.now() };
  if (getPanelMode() === "gv") post("mo", { conv: task.conv });
  window.open(task.link, "_blank");
}

// Click a name ⇒ that conversation opens and Bối cảnh (or Sales Hội thoại) comes to front.
// 19/12 thầy ("cho ô cảnh báo hiện chỗ checklist, nói chung hiện liền ở vị trí công tác, bất cứ tab nào, sao cần đẩy qua tab
// bối cảnh làm gì"): Checklist đóng, đổi sang Bối cảnh và báo máy chủ "mo" CHỈ SAU khi được chuyển (không có cảnh báo, hoặc
// người chọn Chuyển). Chọn Quay lại ⇒ Checklist giữ nguyên, không báo "mo".
// 20/12: { reservation: true } also opens the Bảo lưu block of that conversation (row of a student on reservation who sent work).
export async function openTask(task, { reservation = false } = {}) {
  let moved = false;
  const leaveChecklist = () => {
    if (moved) return;
    moved = true;
    closeChecklist();
    if (reservation) openReservation(task.conv);
    checklist.salesTab = "chat";
    const session = appState.sessions.get(task.conv);
    if (session) session.tab = "ctx";
    if (getPanelMode() === "gv") post("mo", { conv: task.conv });
    requestRender();
  };
  if (task.conv === appState.activeConvId) return leaveChecklist();
  // openConversation calls onSearchStateChange only after the warning let it through: the search path (several seconds)
  // and the ?c_id= reload still close the Checklist at once.
  const opened = await openConversation(task.conv, task.ma || task.ten, leaveChecklist);
  if (opened === false) return requestRender(); // Quay lại: stay where the person was working
  leaveChecklist();
}

async function send(action, body) {
  if (checklist.busy) return null;
  checklist.busy = true;
  let answer = { loi: RELOAD };
  try {
    checklist.redraw();
    answer = await post(action, body);
  } finally {
    checklist.busy = false; // 6: always, even when something failed half way
  }
  checklist.msg = answer.loi || "";
  return answer;
}

// Uỷ ban đợt 4 mục 6: "done" only once the server said so; a failure keeps the form, the note and the reason.
const SENT = {
  hoi: "Đã gửi câu hỏi cho Quản lý.",
  ql: "Đã chuyển Quản lý.",
  sales: "Đã chuyển Sales.",
  hotro: "Đã gửi yêu cầu hỗ trợ sang GV.",
  khong: "Đã bỏ qua ca.",
  sai: "Đã báo cáo gửi sai, chờ Quản lý xem xét.",
};
function validateExit() {
  const ex = checklist.exit;
  if (!ex || !ex.kind) return false;
  if (ex.kind === "hotro" && !ex.gvId) {
    ex.err = "Chọn GV cần hỗ trợ";
    checklist.redraw();
    return false;
  }
  if (String(ex.note || "").trim().length < 3) {
    ex.err = ex.kind === "hotro" ? "Ghi ngắn nội dung cần hỗ trợ" : "Ghi lý do ngắn (tối thiểu 3 ký tự)";
    checklist.redraw();
    return false;
  }
  ex.err = "";
  return true;
}
/** 17/12 thầy: mọi nút trong ⋯ đều có bước xác nhận lần 2 trước khi chạy đếm ngược 10 giây Hoàn tác. */
export function askExitConfirm() {
  if (!validateExit()) return;
  checklist.exit.step = "confirm";
  checklist.redraw();
}
export function startExitCountdown() {
  if (!validateExit() || checklist.exitWait || checklist.busy) return;
  const { conv, kind, note, gvId, gvName, row } = checklist.exit;
  const wait = { conv, kind, note: String(note || "").trim(), gvId: gvId || null, gvName: gvName || "", ten: row?.ten || "", endsAt: Date.now() + ASK_SECONDS * 1000 };
  wait.timer = setInterval(() => {
    if (checklist.exitWait !== wait) return clearInterval(wait.timer);
    if (Date.now() >= wait.endsAt) {
      clearInterval(wait.timer);
      checklist.exitWait = null;
      return sendExitPayload(wait);
    }
    checklist.tickExit?.(wait);
  }, 250);
  checklist.exitWait = wait;
  wakeUndoBar();
  checklist.exit.step = "edit";
  checklist.msg = "";
  checklist.redraw();
}
export function cancelExitCountdown() {
  if (!checklist.exitWait) return false;
  clearInterval(checklist.exitWait.timer);
  checklist.exitWait = null;
  checklist.msg = "Đã hoàn tác. Chưa gửi gì.";
  return true;
}
async function sendExitPayload({ conv, kind, note, gvId }) {
  const answer = await send("thoat", { conv, kieu: kind, ghi: note, ...(gvId ? { gvId } : {}) });
  if (!answer) return;
  // Thầy 18/12 (đánh dấu lại chưa đọc khi rời hội thoại): việc trong khung đã xử lý hội thoại mà không nhắn khách thì
  // báo tầng chung, rời đi sẽ không bị đánh dấu chưa đọc lại. Chỉ báo khi máy chủ đã nhận (hết 10 giây Hoàn tác).
  if (!answer.loi) markConversationHandled(conv, "ba-cham");
  if (checklist.exit?.conv === conv) {
    if (answer.loi) Object.assign(checklist.exit, { err: answer.loi, step: "edit" });
    else checklist.exit = null;
  }
  checklist.msg = answer.loi ? "" : SENT[kind] || "";
  lastShown = "";
  await loadChecklist();
  checklist.redraw();
}
export async function submitExit() {
  if (!checklist.exit) return;
  const { conv, kind, note, gvId } = checklist.exit;
  return sendExitPayload({ conv, kind, note, gvId });
}

// BÍ THƯ 18/12 (Uỷ ban lượt 8): câu trả lời của Quản lý cho ca GV chuyển (Trả lại GV / Đã lo xong, Giữ / Huỷ yêu cầu)
// trước đây gửi ngay. Nay đếm 10 giây có Hoàn tác như mọi nút gửi khác (bài học 6), đi qua thanh Hoàn tác chung.
export function submitAnswer(result, name = "") {
  if (!checklist.answer || checklist.pendingAnswer || checklist.busy) return;
  const { conv, note } = checklist.answer;
  const req = result === "tra" ? RETURN_REQUIRED : "";
  const err = noteError(note, req);
  if (err) {
    Object.assign(checklist.answer, { err, req });
    checklist.redraw();
    return;
  }
  const pending = { conv, kq: result, note: String(note || "").trim(), raw: String(note || ""), name, endsAt: Date.now() + ASK_SECONDS * 1000 };
  pending.timer = setInterval(() => {
    if (checklist.pendingAnswer !== pending) return clearInterval(pending.timer);
    if (Date.now() < pending.endsAt || checklist.busy) return; // đang gửi việc khác: nhịp sau gửi
    clearInterval(pending.timer);
    checklist.pendingAnswer = null;
    sendAnswer(pending);
  }, 250);
  Object.assign(checklist, { pendingAnswer: pending, answer: null, msg: "" });
  wakeUndoBar();
  checklist.redraw();
}

/** Hoàn tác trong 10 giây: chưa gửi gì, ô trả lời mở lại còn nguyên chữ. */
export function cancelAnswer() {
  if (!checklist.pendingAnswer) return false;
  const { conv, raw } = checklist.pendingAnswer;
  clearInterval(checklist.pendingAnswer.timer);
  checklist.pendingAnswer = null;
  checklist.answer = { conv, note: raw };
  checklist.msg = "Đã hoàn tác. Chưa gửi gì.";
  return true;
}

async function sendAnswer({ conv, kq, note, raw, name }) {
  const answer = await send("nhan", { conv, kq, ghi: note });
  if (answer && !answer.loi) markConversationHandled(conv, "tra-gv");
  if (answer?.loi) {
    // không mất chữ: mở lại ô (nếu người chưa mở ô khác) và nói rõ ca nào chưa gửi được
    if (!checklist.answer) checklist.answer = { conv, note: raw };
    checklist.msg = `Trả lời cho ${name || "ca GV chuyển"} chưa gửi được: ${answer.loi}`;
  }
  lastShown = "";
  await loadChecklist();
  checklist.redraw();
}

// 15/12 thầy: "cần có nút hoàn tác". The person who asked (or a manager) takes the request back.
export async function submitUndo(conv) {
  if (!conv) return;
  const answer = await send("rut", { conv });
  if (!answer) return;
  if (!answer.loi) unmarkConversationHandled(conv, "gui-gv");
  if (checklist.exit?.conv === conv) checklist.exit = null;
  if (!answer.loi) checklist.msg = "Đã rút yêu cầu.";
  else if (answer?.loi) checklist.msg = answer.loi;
  lastShown = "";
  await loadChecklist();
  checklist.redraw();
}

// 15/12 21:55 thầy: "Check trình độ" / "Phản hồi gấp" count down 10 seconds with Hoàn tác; only then the request goes to the GV.
// Like Sales "Tạo hồ sơ": the countdown keeps its own conversation, so switching meanwhile still sends for the right one,
// and only the ring changes each tick (the Hoàn tác button stays the same element, it cancels on press-down).
export const ASK_SECONDS = 10;
// Thầy 18/12: "cả hai bên cùng chặn dưới 3 ký tự". Mọi ghi chú gửi qua lại giữa GV và Sales/CSKH/Quản lý:
// ô bắt buộc (Phản hồi gấp, Gấp / Khác, lý do chuyển) cần ít nhất 3 ký tự; ô không bắt buộc để trống được,
// nhưng đã gõ thì cũng ít nhất 3 ký tự. Bỏ khoảng trắng hai đầu trước khi đếm. Không có mức dài nhất ngoài maxlength sẵn có.
export const NOTE_MIN = 3;
export const NOTE_SHORT = "Ghi ít nhất 3 ký tự, hoặc để trống";
// Thầy 18/12: "Trả lại GV" "bắt buộc ghi chú nhé" (GV phải biết làm tiếp gì). "Đã lo xong" vẫn để trống được.
export const RETURN_REQUIRED = "Ghi ngắn điều GV cần làm tiếp";
/** Trả câu lỗi khi ghi chú quá ngắn, "" khi gửi được. */
export function noteError(note, required = "") {
  const len = String(note || "").trim().length;
  if (required) return len < NOTE_MIN ? required : "";
  return len > 0 && len < NOTE_MIN ? NOTE_SHORT : "";
}

export function startAsk(kind, note = "", name = "", conv = openConv()) {
  if (!conv || checklist.pending || checklist.busy) return;
  const err = kind === "gap" ? noteError(note, "Ghi ngắn nội dung cần GV xử lý") : "";
  if (err) {
    checklist.ask = { conv, kind, note: String(note || ""), err };
    checklist.redraw();
    return;
  }
  note = String(note || "").trim();
  const pending = { conv, kind, note, name, endsAt: Date.now() + ASK_SECONDS * 1000 };
  pending.timer = setInterval(() => {
    if (checklist.pending !== pending) return clearInterval(pending.timer);
    if (Date.now() >= pending.endsAt) {
      clearInterval(pending.timer);
      checklist.pending = null;
      return sendAsk(pending);
    }
    if (pending.conv === openConv()) checklist.tickAsk?.(pending);
  }, 250);
  Object.assign(checklist, { pending, ask: null, msg: "" });
  wakeUndoBar();
  checklist.redraw();
}

/** Hoàn tác during the 10 seconds: nothing was sent. Returns true when a countdown was running. */
// Uỷ ban 17/12 lượt 4d: Hoàn tác "Phản hồi gấp" mở lại ô còn nguyên chữ đã gõ (như "Đã lo xong"), không bắt gõ lại.
export function cancelAsk() {
  if (!checklist.pending) return false;
  const { conv, kind, note } = checklist.pending;
  clearInterval(checklist.pending.timer);
  checklist.pending = null;
  if (kind === "gap") checklist.ask = { conv, kind, note: note || "" };
  checklist.msg = "Đã hoàn tác. Chưa gửi gì.";
  return true;
}

async function sendAsk({ conv, kind, note, name }) {
  const answer = await send("nho", { conv, viec: kind, ghi: note, ten: name });
  if (answer && !answer.loi) markConversationHandled(conv, "gui-gv");
  // Uỷ ban G4: already on another customer ⇒ say whose request did not go through
  if (answer?.loi && conv !== openConv()) checklist.msg = `Yêu cầu cho ${name || "khách trước"} chưa gửi được: ${answer.loi}`;
  if (answer && !answer.loi) checklist.msg = ""; // the status line says who holds it and until when
  lastShown = "";
  if (answer && !answer.loi) await loadChecklist();
  checklist.redraw();
}

// 17/12 thầy: GV gửi yêu cầu cho Sales (chọn chip lý do + ghi chú tuỳ chọn + tuỳ chọn Chuyển hẳn cho Sales → đếm ngược 10 giây Hoàn tác).
export function startAskSales(group, note = "", handoff = false, name = "", conv = openConv()) {
  if (!conv || !group || checklist.pendingSales || checklist.busy) return;
  const cleanNote = String(note || "").trim();
  const err = noteError(cleanNote, group === "gap" ? "Ghi ngắn nội dung cần Sales xử lý" : "");
  if (err) {
    checklist.askSales = { conv, group, note: String(note || ""), handoff: Boolean(handoff), err };
    checklist.redrawSales?.();
    return;
  }
  const pending = { conv, group, note: cleanNote, handoff: Boolean(handoff), name, endsAt: Date.now() + ASK_SECONDS * 1000 };
  pending.timer = setInterval(() => {
    if (checklist.pendingSales !== pending) return clearInterval(pending.timer);
    if (Date.now() >= pending.endsAt) {
      clearInterval(pending.timer);
      checklist.pendingSales = null;
      return sendAskSales(pending);
    }
    if (pending.conv === openConv()) checklist.tickAskSales?.(pending);
  }, 250);
  Object.assign(checklist, { pendingSales: pending, askSales: null, salesMsg: "" });
  wakeUndoBar();
  checklist.redrawSales?.();
}

export function cancelAskSales() {
  if (!checklist.pendingSales) return false;
  const { conv, group, note, handoff } = checklist.pendingSales;
  clearInterval(checklist.pendingSales.timer);
  checklist.pendingSales = null;
  checklist.askSales = { conv, group, note: note || "", handoff: Boolean(handoff), err: "" }; // ô mở lại còn chữ
  checklist.salesMsg = "Đã hoàn tác. Chưa gửi gì.";
  return true;
}

async function sendAskSales({ conv, group, note, handoff, name }) {
  const answer = await send("nhoSales", { conv, nhom: group, ghi: note, chuyenHan: handoff, ten: name });
  if (answer && !answer.loi) markConversationHandled(conv, "gui-sales");
  if (answer?.loi) {
    checklist.salesMsg = conv !== openConv() ? `Yêu cầu Sales cho ${name || "khách trước"} chưa gửi được: ${answer.loi}` : answer.loi;
    checklist.msg = "";
  } else {
    checklist.salesMsg = "";
  }
  lastShown = "";
  if (answer && !answer.loi) await loadChecklist();
  checklist.redrawSales?.();
}

export async function submitUndoSales(conv) {
  if (!conv) return;
  const answer = await send("rutSales", { conv });
  if (!answer) return;
  if (!answer.loi) unmarkConversationHandled(conv, "gui-sales");
  checklist.salesMsg = answer.loi || "Đã rút yêu cầu gửi Sales.";
  checklist.msg = "";
  lastShown = "";
  await loadChecklist();
  checklist.redrawSales?.();
}

// BÍ THƯ 17/12 (Uỷ ban): "Trả lại GV" / "Đã lo xong" của Sales cũng đếm 10 giây Hoàn tác như mọi lệnh gửi khác,
// giữ đúng hội thoại của nó; chỉ gửi khi hết 10 giây. Thanh Hoàn tác chung (undo-bar.js) hiện ở mọi tab.
export function startReplySales(conv, kq = "xong", note = "", name = "") {
  if (!conv || checklist.pendingReply || checklist.busy) return;
  const req = kq === "tra" ? RETURN_REQUIRED : "";
  const err = noteError(note, req);
  if (err) {
    checklist.replySales = { conv, note: String(note || ""), err, req };
    requestRender();
    return;
  }
  const pending = { conv, kq, note: String(note || "").trim(), name, endsAt: Date.now() + ASK_SECONDS * 1000 };
  pending.timer = setInterval(() => {
    if (checklist.pendingReply !== pending) return clearInterval(pending.timer);
    if (Date.now() >= pending.endsAt) {
      clearInterval(pending.timer);
      checklist.pendingReply = null;
      return submitDoneSales(pending.conv, pending.kq, pending.note);
    }
  }, 250);
  Object.assign(checklist, { pendingReply: pending, msg: "" });
  wakeUndoBar();
  requestRender();
}

/** Hoàn tác trong 10 giây: chưa gửi gì, ô dặn GV còn nguyên chữ. */
export function cancelReplySales() {
  if (!checklist.pendingReply) return false;
  const { conv, note } = checklist.pendingReply;
  clearInterval(checklist.pendingReply.timer);
  checklist.pendingReply = null;
  checklist.replySales = { conv, note };
  checklist.msg = "Đã hoàn tác. Chưa gửi gì.";
  return true;
}

// SỞ CÔNG THƯƠNG qua Uỷ ban 17/12: bấm "✓ Theo dõi" (hoặc ×) là gỡ luôn cả ghi chú, không hỏi lại, không Hoàn tác.
// Bài học 6: đếm 10 giây có Hoàn tác (ngay ở nút và trên thanh chung), hết giờ mới gỡ.
// Uỷ ban lượt 4d: đang gỡ người này vẫn bấm gỡ được người khác (trước: bấm × người thứ hai không có gì xảy ra).
export function startUnfollow(conv, name = "") {
  if (!conv || checklist.unfollows[conv]) return;
  const pending = { conv, name, endsAt: Date.now() + ASK_SECONDS * 1000 };
  pending.timer = setInterval(async () => {
    if (checklist.unfollows[conv] !== pending) return clearInterval(pending.timer);
    if (Date.now() < pending.endsAt || checklist.busy || pending.sending) return; // đang gửi việc khác: nhịp sau gửi
    pending.sending = true;
    clearInterval(pending.timer);
    await submitFollow("bo", conv);
    if (checklist.unfollows[conv] === pending) delete checklist.unfollows[conv];
    requestRender();
  }, 250);
  checklist.unfollows[conv] = pending;
  checklist.msg = "";
  wakeUndoBar();
  requestRender();
}

/** Hoàn tác trong 10 giây: chưa gỡ gì, ghi chú còn nguyên. Không có conv = huỷ hết (đổi người dùng). */
export function cancelUnfollow(conv) {
  const list = conv ? [checklist.unfollows[conv]] : Object.values(checklist.unfollows);
  let done = false;
  for (const pending of list) {
    if (!pending || pending.sending) continue;
    clearInterval(pending.timer);
    delete checklist.unfollows[pending.conv];
    done = true;
  }
  return done;
}

export async function submitDoneSales(conv, kq = "xong", note = "") {
  if (!conv) return;
  const answer = await send("xongSales", { conv, kq, ghi: note });
  if (!answer) return;
  if (!answer.loi) markConversationHandled(conv, "tra-gv");
  if (!answer.loi) {
    if (checklist.replySales?.conv === conv) checklist.replySales = null;
    checklist.msg = kq === "tra" ? "Đã trả lại GV." : "";
  }
  lastShown = "";
  await loadChecklist();
  checklist.redraw();
}

export async function setPaused(paused) {
  await send("dung", { dung: paused });
  lastShown = "";
  await loadChecklist();
  checklist.redraw();
}

// 16/12 thầy: "Bắt đầu ca ngay bây giờ kèm lý do bắt buộc". Done ⇒ ask at once, the work shows right away.
// 16/12 thầy (lần 2): up to 6 hours early; more than 45 minutes ⇒ ask first: "Bắt đầu luôn" (no extra hours) or "Gửi Quản lý duyệt".
function needNote() {
  if (checklist.startNote.trim().length >= 3) return false;
  Object.assign(checklist, { startErr: true, focusNote: true });
  checklist.redraw();
  return true;
}

// 16/12 12:10 thầy: "Bắt đầu luôn" asks once more before the shift starts.
export function askAlways() {
  if (needNote()) return;
  checklist.confirmAlways = true;
  checklist.redraw();
}

// 16/12 thầy: "bước vào ca anyway nên cho phép hoàn tác 10 giây (sau khi xác nhận bước 2)" — same as "Gửi yêu cầu cho GV":
// each tick only turns the ring, Hoàn tác acts on press-down, the start is sent only when the 10 seconds are over.
export const START_SECONDS = 10;
export function confirmAlways() {
  if (needNote() || checklist.startWait || checklist.busy) return;
  const wait = { endsAt: Date.now() + START_SECONDS * 1000 };
  wait.timer = setInterval(() => {
    if (checklist.startWait !== wait) return clearInterval(wait.timer);
    if (Date.now() >= wait.endsAt) {
      clearInterval(wait.timer);
      checklist.startWait = null;
      return submitStart(true);
    }
    checklist.tickStart?.(wait);
  }, 250);
  checklist.startWait = wait;
  wakeUndoBar();
  checklist.redraw();
}

/** Hoàn tác during the 10 seconds: back to the block before, reason kept, nothing sent. True when a countdown was running. */
export function cancelStartWait() {
  if (!checklist.startWait) return false;
  clearInterval(checklist.startWait.timer);
  Object.assign(checklist, { startWait: null, confirmAlways: false });
  return true;
}

// 16/12 thầy: early in the shift (before the registered start) "luôn hiện nút Đóng ca lập tức màu đỏ … lưu lại vết".
// Same pattern as "Bắt đầu luôn": one confirm step, then 10 seconds to Hoàn tác, sent only when they are over.
export function askClose() {
  checklist.confirmClose = true;
  checklist.redraw();
}
export function confirmClose() {
  if (checklist.closeWait || checklist.busy) return;
  const wait = { endsAt: Date.now() + START_SECONDS * 1000 };
  wait.timer = setInterval(() => {
    if (checklist.closeWait !== wait) return clearInterval(wait.timer);
    if (Date.now() >= wait.endsAt) {
      clearInterval(wait.timer);
      Object.assign(checklist, { closeWait: null, confirmClose: false });
      return submitClose();
    }
    checklist.tickClose?.(wait);
  }, 250);
  checklist.closeWait = wait;
  wakeUndoBar();
  checklist.redraw();
}
/** Hoàn tác during the 10 seconds: the shift goes on, nothing sent. True when a countdown was running. */
export function cancelCloseWait() {
  if (!checklist.closeWait) return false;
  clearInterval(checklist.closeWait.timer);
  Object.assign(checklist, { closeWait: null, confirmClose: false });
  return true;
}
async function submitClose() {
  const answer = await send("dongSom", {});
  if (!answer) return;
  lastShown = "";
  await loadChecklist();
  checklist.redraw();
}

export async function submitStart(always = false) {
  if (needNote()) return;
  if (always) checklist.confirmAlways = false;
  const note = checklist.startNote.trim();
  const next = checklist.data?.sap;
  if (!always && next && Date.now() < next.hoiTu && next.xin?.tt !== "ok") {
    checklist.confirmEarly = true;
    return checklist.redraw();
  }
  const answer = await send("batDau", { ly: note, luon: always });
  if (!answer) return;
  if (answer.hoiLai) Object.assign(checklist, { confirmEarly: true, msg: "" });
  else if (!answer.loi) Object.assign(checklist, { startNote: "", confirmEarly: false, startErr: false });
  lastShown = "";
  await loadChecklist();
  checklist.redraw();
}

export async function submitAskHours() {
  if (needNote()) return;
  const note = checklist.startNote.trim();
  const answer = await send("xinGio", { ly: note });
  if (!answer) return;
  if (!answer.loi) checklist.confirmEarly = false;
  lastShown = "";
  await loadChecklist();
  checklist.redraw();
}

export const isFollowingConv = (conv = openConv()) =>
  Boolean(conv && (checklist.data?.theoDoi || []).some((row) => row.conv === conv && !row.xong));

export async function submitFollow(hanhDong, conv, { ten = "", ghi } = {}) {
  if (!conv) return;
  const payload = { hanhDong, conv };
  if (ten) payload.ten = ten;
  if (ghi !== undefined) payload.ghi = ghi;
  const answer = await send("theoDoi", payload);
  if (!answer) return;
  // Sales đưa vào Đang theo dõi = còn nằm trong danh sách của mình, không trôi; gỡ khỏi danh sách thì thôi tính
  if (!answer.loi) (hanhDong === "bo" ? unmarkConversationHandled : markConversationHandled)(conv, "theo-doi");
  if (!answer.loi && checklist.followEdit?.conv === conv) checklist.followEdit = null;
  if (answer.loi) checklist.msg = answer.loi;
  else checklist.msg = "";
  lastShown = "";
  await loadChecklist();
  requestRender();
}

export function viewGv(id, name = "") {
  Object.assign(checklist, { viewGv: id || null, viewGvName: name, exit: null, answer: null });
  lastShown = "";
  requestRender();
  loadChecklist();
}

/** Another person in this tab (or nobody): drop everything of the previous one at once, then ask for the new one. */
function switchPerson(userId) {
  if (userId === lastUserId) return;
  lastUserId = userId;
  lastShown = "";
  cancelAsk(); // another person signed in: a countdown of the previous one never sends
  cancelAskSales();
  cancelExitCountdown();
  cancelStartWait();
  cancelCloseWait();
  cancelReplySales();
  cancelAnswer();
  cancelUnfollow();
  Object.assign(checklist, { data: null, error: "", open: false, salesTab: "chat", viewGv: null, exit: null, exitWait: null, answer: null, replySales: null, followEdit: null, ask: null, askSales: null, msg: "", salesMsg: "" });
  freshUntil = userId ? Date.now() + FRESH_MS : 0;
  if (userId) loadChecklist();
}

export function startChecklistPolling() {
  let lastConversation = null;
  // Uỷ ban lượt 19: sign-in / sign-out (here or in another Pancake tab) clears the previous person's checklist BEFORE the
  // panel is drawn with the new name, instead of up to 0.5 s later.
  onUserChange((user) => switchPerson(user?.id || null));
  setInterval(() => {
    const userId = appState.user?.id || null;
    if (userId !== lastUserId) return switchPerson(userId); // set without session.js (tests): caught here within 0.5 s
    // Just signed in or switched person, and still no answer: ask again soon; a question still on its way gets STUCK_MS first.
    if (userId && noAnswer() && Date.now() < freshUntil && Date.now() - lastAsked >= (asking ? STUCK_MS : RETRY_MS)) loadChecklist();
    // Another conversation came to front: ask at once, somebody else may be on it.
    if (userId && openConv() !== lastConversation) {
      lastConversation = openConv();
      checklist.msg = "";
      checklist.salesMsg = "";
      if (checklist.ask && checklist.ask.conv !== lastConversation) checklist.ask = null;
      if (checklist.askSales && checklist.askSales.conv !== lastConversation) checklist.askSales = null;
      checklist.answer = null; // 2c: a "Trả lời" form never follows into another conversation
      if (hasChecklist()) loadChecklist();
    }
  }, 500);
  setInterval(() => {
    // No answer yet (error): every 15 s. "No checklist for this person": every 2 minutes.
    if (appState.user && !document.hidden && (hasChecklist() || (noAnswer() && !asking) || Date.now() - lastAsked > HIDDEN_POLL_MS)) loadChecklist();
  }, POLL_MS);
  // 16/12 (Uỷ ban): the Pancake tab comes back to front ⇒ ask at once instead of waiting for the next 15-second turn.
  document.addEventListener?.("visibilitychange", () => {
    if (!document.hidden && appState.user && hasChecklist()) loadChecklist();
  });
}
