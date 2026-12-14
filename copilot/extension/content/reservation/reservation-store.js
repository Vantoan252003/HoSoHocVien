// Reservation module state, one record per conversation, and its server calls (`/api/bao-luu/*`).
// Every write carries the conversation it was prepared for; a press that arrives after the person moved to
// another conversation is refused here, and the server checks again that the course belongs to that conversation.
/* global chrome */

import { callCopilotApi } from "../shared/api.js";
import { appState, requestRender } from "../shared/app-state.js";
import { getStudentPronoun } from "../shared/student-pronoun.js";
import { fillEmptyReplyComposer, getActiveConversationId, isFrameShowingConversation } from "../shared/pancake-dom.js";
import { setLiveCourses } from "../profile-bridge/student-card.js";
import { buildReservationMessage, createForm, describeTag, pickCourse } from "./reservation-form.js";

const STALE_MS = 10 * 60e3;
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

export function resetForm(state) {
  const suggestion = state.data?.deXuat;
  // The teacher already told the student exact dates ⇒ do not guess over them.
  const days = suggestion && !suggestion.gvDaBao ? suggestion.soNgay : null;
  state.form = createForm(state.data?.ngay || "", days);
  state.editing = null;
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

async function finish(state, done) {
  state.done = done;
  state.open = true; // the result and the tag reminder must be seen, also when the module was collapsed
  state.form = null;
  state.editing = null;
  state.confirm = null;
  renderIfActive(state);
  await loadReservation(state.conv, { force: true }); // fresh numbers; also rebuilds the form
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
    done.message = buildReservationMessage({ start: form.start, end: form.end, courseEnd, pronoun: getPronoun(state) });
    done.fill = fillEmptyReplyComposer(done.message, state.conv).loi || "";
    done.filled = !done.fill;
  }
  await finish(state, done);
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
  await finish(state, {
    kind: confirm.kind,
    courseEnd: response.hetMoi || confirm.preview?.hetMoi || "",
    tag: describeTag(response.tag),
  });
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
