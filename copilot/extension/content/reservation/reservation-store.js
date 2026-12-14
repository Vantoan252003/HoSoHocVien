// Reservation module state, one record per conversation, and its server calls (`/api/bao-luu/*`).
// Every write carries the conversation it was prepared for; a press that arrives after the person moved to
// another conversation is refused here, and the server checks again that the course belongs to that conversation.
/* global chrome */

import { callCopilotApi } from "../shared/api.js";
import { appState, requestRender } from "../shared/app-state.js";
import { daysAgoFromDmy } from "../shared/dates.js";
import { getStudentPronoun } from "../shared/student-pronoun.js";
import { clearReplyComposerIfUnchanged, fillEmptyReplyComposer, getActiveConversationId, isFrameShowingConversation } from "../shared/pancake-dom.js";
import { setLiveCourses } from "../profile-bridge/student-card.js";
import { buildReservationMessage, createForm, describeTag, findSeriousEvent, listOpenPeriods, pickCourse, readReason, readReturnDate, readSeriousText, updateForm } from "./reservation-form.js";

const STALE_MS = 10 * 60e3;
// 15/12 thầy: "cho khả năng hoàn tác 10 giây giống Sales, nhưng hiển thị là đã cập nhật bảo lưu, 10 giây chỉ là ân hạn".
// Unlike Sales, the change IS saved at once; undo writes the opposite change.
export const UNDO_SECONDS = 10;
const UNDO_REASON = "Hoàn tác ngay sau khi lưu";
export const CONVERSATION_CHANGED = "Vừa chuyển sang hội thoại khác. Chưa lưu gì.";

const states = new Map(); // conversation id -> state

export function getReservationState(conversationId) {
  if (!states.has(conversationId)) {
    states.set(conversationId, { conv: conversationId, open: null, data: null, error: "", form: null, preview: null, done: null, saving: "" });
  }
  return states.get(conversationId);
}

async function post(action, body) {
  let session = "";
  try {
    session = (await chrome.storage.local.get("phien")).phien || "";
  } catch {
    return { loi: "Tiện ích vừa cập nhật, tải lại trang (F5)" };
  }
  return callCopilotApi(`/api/bao-luu/${action}`, "POST", { ...body, phien: session });
}

const renderIfActive = (state) => {
  if (state.conv === appState.activeConvId) requestRender();
};

// The conversation shown on the page right now, not the one of the last 700 ms poll.
export function isConversationOpen(conversationId) {
  if (appState.activeConvId !== conversationId) return false;
  const selected = getActiveConversationId();
  return selected ? selected === conversationId : isFrameShowingConversation(conversationId); // row scrolled out of the list
}

export async function loadReservation(conversationId, { force = false } = {}) {
  const state = getReservationState(conversationId);
  if (state.loading || (!force && state.loadedAt && Date.now() - state.loadedAt < STALE_MS)) return;
  if (!force && (state.saving || state.touched)) return;
  state.loading = true;
  const response = await post("xem", { conv: conversationId });
  state.loading = false;
  state.loadedAt = Date.now();
  state.error = response.loi || "";
  if (!response.loi) {
    state.data = response;
    setLiveCourses(conversationId, response.khoa);
    if (!state.form) resetForm(state);
  }
  renderIfActive(state);
}

// 15/12 thầy: already on a reservation ⇒ only that period is shown, the empty form would look like nothing was saved.
// It stays one press away ("Bảo lưu thêm đợt"), and shows by itself when the student asks again.
export function isFormHidden(state, course) {
  return !state.editing && !state.addingPeriod && state.data.deXuat?.khoa !== course.id && listOpenPeriods(course, state.data.ngay).length > 0;
}

// The next period starts where the last one ends, otherwise the web refuses it as overlapping.
export function startAnotherPeriod(state) {
  state.done = null;
  resetForm(state);
  state.addingPeriod = true;
  const ends = listOpenPeriods(getCourse(state), state.data.ngay).map((period) => period.e).sort();
  if (ends.length) state.form = updateForm(state.form, "start", ends.at(-1));
}

export function resetForm(state) {
  const suggestion = state.data?.deXuat;
  // The teacher already told the student exact dates ⇒ do not guess over them.
  const days = suggestion && !suggestion.gvDaBao ? suggestion.soNgay : null;
  state.form = createForm(state.data?.ngay || "", days);
  // The student named the day ("tới ngày 23/12") ⇒ filled in, the person checks it before saving.
  const returnDate = suggestion && !suggestion.gvDaBao && !days ? readReturnDate(suggestion.cau, state.data.ngay) : null;
  if (returnDate) state.form = updateForm(state.form, "end", returnDate);
  state.editing = null;
  state.addingPeriod = false;
  state.preview = null;
  state.touched = false;
  state.previewAsked = null;
  state.saveError = "";
}

export const getCourse = (state) => pickCourse(state.data, state.courseId);

// Saved pronoun first; GV panel may fall back to the one on the AI card; otherwise empty (texts then avoid it).
export function getPronoun(state) {
  const card = appState.sessions.get(state.conv)?.data?.card;
  return getCourse(state)?.xung || (card ? getStudentPronoun(card) : "");
}

// A death or illness the student told about, in the request itself or in the notes of the AI card.
export function getSeriousEvent(state) {
  const data = appState.sessions.get(state.conv)?.data;
  return readSeriousText(state.data?.deXuat?.cau) || findSeriousEvent([...(data?.suCoCu || []), ...(data?.card?.su_co || [])], daysAgoFromDmy);
}

// Why the student pauses ("thi", "ban"…). The request itself often does not say it; the AI card has the lines around it.
export function getReservationReason(state) {
  const data = appState.sessions.get(state.conv)?.data;
  const tasks = (data?.card?.phien_moi?.viec || []).filter((item) => [item.luong, item.nhom].includes("BAO_LUU"));
  const request = `${state.data?.deXuat?.cau || ""}. ${tasks.map((item) => item.tom_tat).join(". ")}`;
  if (readSeriousText(request)) return null; // "bố em nằm viện nên em bận": the illness speaks, not the work
  const notes = [...(data?.suCoCu || []), ...(data?.card?.su_co || [])].filter((item) => {
    const age = daysAgoFromDmy(item.ngay);
    return age !== null && age >= 0 && age <= 7 && /Tâm lý|Bảo lưu|Gia đình/.test(item.loai || "");
  });
  return readReason(request) || readReason(notes.map((item) => item.tom_tat).join(". "));
}

// Open the module on purpose (header button, or "Phiên này" changed to Bảo lưu), whether or not the student asked.
export function openReservation(conversationId) {
  const state = getReservationState(conversationId);
  Object.assign(state, { open: true, bringIntoView: true });
  if (state.error) loadReservation(conversationId, { force: true });
  return state;
}

// Dry run on the app. Only the answer for the dates still in the form is kept.
export async function previewReservation(state) {
  const course = getCourse(state);
  const { start, end } = state.form;
  const request = (state.previewSeq = (state.previewSeq || 0) + 1);
  state.preview = null;
  if (!course || !start || !end) return;
  const response = await post("thu", { khoa: course.id, dot: state.editing?.id, s: start, e: end });
  if (request === state.previewSeq) state.preview = { ...response, start, end, courseId: course.id };
}

const canSave = (state) => {
  if (state.saving) return false;
  if (isConversationOpen(state.conv)) return true;
  state.saveError = CONVERSATION_CHANGED;
  return false;
};

async function save(state, action, body) {
  state.saving = action;
  state.saveError = "";
  renderIfActive(state);
  const response = await post(action, { conv: state.conv, ...body });
  state.saving = "";
  if (response.loi) {
    state.saveError = response.loi;
    renderIfActive(state);
    return null;
  }
  return response;
}

async function finish(state, done, undo = null) {
  state.done = done;
  if (undo) done.undo = { ...undo, endsAt: Date.now() + UNDO_SECONDS * 1000 };
  state.open = true; // the result and the tag reminder must be seen, also when the module was collapsed
  state.form = null;
  state.editing = null;
  state.confirm = null;
  renderIfActive(state);
  state.refreshing = loadReservation(state.conv, { force: true }); // fresh numbers; also rebuilds the form
  await state.refreshing;
}

export const canUndo = (state) => Boolean(state.done?.undo && Date.now() < state.done.undo.endsAt);

// Put the profile back as it was before the change just saved.
export async function undoLastChange(state) {
  const { done } = state;
  if (!canUndo(state) || !canSave(state)) return;
  const { undo } = done;
  done.undo = null; // one press only
  state.undoing = true;
  state.saving = "hoanTac";
  renderIfActive(state);
  await state.refreshing;
  const findPeriod = () => state.data.khoa.find((course) => course.id === undo.courseId)?.dot.find((period) => period.s === undo.s && period.e === undo.e);
  if (undo.kind === "chot" && !findPeriod()) await loadReservation(state.conv, { force: true });
  const periodId = undo.dot ?? findPeriod()?.id;
  state.saving = "";
  let response = null;
  if (undo.kind === "huy") response = await save(state, "chot", { khoa: undo.courseId, s: undo.before.s, e: undo.before.e, lyDo: UNDO_REASON });
  else if (!periodId) state.saveError = "Chưa hoàn tác được. Bấm Tải lại, rồi dùng nút Huỷ của đợt này.";
  else if (undo.kind === "chot") response = await save(state, "huy", { khoa: undo.courseId, dot: periodId, lyDo: UNDO_REASON });
  else response = await save(state, "sua", { khoa: undo.courseId, dot: periodId, s: undo.before.s, e: undo.before.e, lyDo: UNDO_REASON });
  state.undoing = false;
  if (!response) {
    renderIfActive(state);
    return;
  }
  const maybeSent = Boolean(done.filled) && !clearReplyComposerIfUnchanged(state.conv, done.message);
  await finish(state, { kind: "hoanTac", undone: true, pending: Boolean(response.cho), maybeSent, tag: describeTag(response.tag) });
  if (undo.form && state.form) {
    state.form = undo.form; // back to the dates just typed, ready to correct
    state.addingPeriod = true; // visible also when an earlier period is still there
    state.previewAsked = null;
    renderIfActive(state);
  }
}

// "Chốt bảo lưu" / "Gửi quản lý duyệt", or save the changed dates of an existing period.
export async function submitReservation(state) {
  const course = getCourse(state);
  const { form, preview, editing } = state;
  const isFresh = preview && preview.start === form.start && preview.end === form.end && preview.courseId === course?.id;
  if (!course || !isFresh || preview.loi || preview.ngay == null || !canSave(state)) return;

  const body = { khoa: course.id, dot: editing?.id, s: form.start, e: form.end, lyDo: form.reason.trim() };
  const response = await save(state, editing ? "sua" : "chot", body);
  if (!response) return;

  const courseEnd = response.hetMoi || preview.hetMoi;
  const done = { kind: editing ? "sua" : "chot", pending: Boolean(response.cho), days: preview.ngay, courseEnd, tag: describeTag(response.tag) };
  if (!editing && !response.cho) {
    done.message = buildReservationMessage({ start: form.start, end: form.end, courseEnd, pronoun: getPronoun(state), serious: getSeriousEvent(state), reason: editing ? null : getReservationReason(state) });
    done.fill = fillEmptyReplyComposer(done.message, state.conv).loi || "";
    done.filled = !done.fill;
  }
  await finish(state, done, {
    kind: done.kind,
    courseId: course.id,
    dot: editing?.id,
    s: form.start,
    e: form.end,
    before: editing && { s: editing.s, e: editing.e },
    form: editing ? null : form,
  });
}

// confirm = { kind: "huy" | "ketThuc", period, reason, preview } (the person confirms once before anything is written).
export async function submitConfirmed(state) {
  const { confirm } = state;
  if (!confirm?.reason.trim() || !canSave(state)) return;
  const body = { khoa: confirm.courseId, dot: confirm.period.id, lyDo: confirm.reason.trim() };
  const ending = confirm.kind === "ketThuc";
  const response = ending
    ? await save(state, "sua", { ...body, s: confirm.period.s, e: state.data.ngay })
    : await save(state, "huy", body);
  if (!response) return;
  const done = { kind: confirm.kind, courseEnd: response.hetMoi || confirm.preview?.hetMoi || "", tag: describeTag(response.tag) };
  const { id, s, e } = confirm.period;
  await finish(state, done, { kind: confirm.kind, courseId: confirm.courseId, dot: id, before: { s, e } });
}

export async function askConfirm(state, kind, courseId, period, reason) {
  state.saveError = "";
  state.done = null;
  const confirm = (state.confirm = { kind, courseId, period, reason, preview: null });
  renderIfActive(state);
  if (kind !== "ketThuc") return;
  const response = await post("thu", { khoa: courseId, dot: period.id, s: period.s, e: state.data.ngay });
  if (state.confirm !== confirm) return;
  confirm.preview = response;
  renderIfActive(state);
}

// The student wants to keep the period: stop telling every teacher about it (shared on the server, profile unchanged).
export async function keepPeriod(state, item, keep) {
  item.giu = keep;
  renderIfActive(state);
  const response = await post("giu", { conv: state.conv, k: item.k, bo: !keep });
  if (response.loi) {
    item.giu = !keep;
    state.saveError = response.loi;
    renderIfActive(state);
  }
}
