// Reservation module state, one record per conversation, and its server calls (`/api/bao-luu/*`).
// Every write carries the conversation it was prepared for; a press that arrives after the person moved to
// another conversation is refused here, and the server checks again that the course belongs to that conversation.
/* global chrome */

import { callCopilotApi } from "../shared/api.js";
import { appState, requestRender } from "../shared/app-state.js";
import { daysAgoFromDmy, todayIsoVN } from "../shared/dates.js";
import { getStudentPronoun } from "../shared/student-pronoun.js";
import { clearReplyComposerIfUnchanged, fillEmptyReplyComposer, getActiveConversationId, isFrameShowingConversation } from "../shared/pancake-dom.js";
import { setCourseChosenListener, setLiveCourses } from "../profile-bridge/student-card.js";
import { buildReservationMessage, createForm, describeTag, findSeriousEvent, listOpenPeriods, pickCourse, readReason, readReturnDate, readSeriousText, updateForm } from "./reservation-form.js";

const STALE_MS = 10 * 60e3;
// 15/12 thầy: "cho khả năng hoàn tác 10 giây giống Sales, nhưng hiển thị là đã cập nhật bảo lưu, 10 giây chỉ là ân hạn".
// Unlike Sales, the change IS saved at once; undo writes the opposite change.
export const UNDO_SECONDS = 10;
const UNDO_REASON = "Hoàn tác ngay sau khi lưu";
export const CONVERSATION_CHANGED = "Vừa chuyển sang hội thoại khác. Chưa lưu gì.";

const states = new Map(); // conversation id -> state
let statesOwner; // 15/12 Uỷ ban đợt 2 mục 16: another person signs in on the same Chrome ⇒ never see the previous one's typing

export function getReservationState(conversationId) {
  const owner = appState.user ? `${appState.user.id ?? ""}|${appState.user.ten ?? ""}` : "";
  if (owner !== statesOwner) {
    states.clear();
    statesOwner = owner;
  }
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

// 15/12 Uỷ ban đợt 2 mục 2: the panel stayed open over midnight ⇒ "today" of the profile is yesterday.
export const isDayOld = (state) => Boolean(state.loadedDay) && state.loadedDay !== todayIsoVN();
const DAY_RELOAD_MS = 60e3; // at most once a minute, in case the server clock is a little behind

// Returns the running read (a press during a read waits for a fresh one: Uỷ ban đợt 2 mục 10).
export function loadReservation(conversationId, { force = false } = {}) {
  const state = getReservationState(conversationId);
  if (state.loading) {
    if (force) state.loadAgain = true;
    return state.loading;
  }
  const dayOld = isDayOld(state) && Date.now() - state.loadedAt > DAY_RELOAD_MS;
  if (!force && !dayOld && state.loadedAt && Date.now() - state.loadedAt < STALE_MS) return Promise.resolve();
  if (!force && (state.saving || (state.touched && !dayOld))) return Promise.resolve();
  state.loading = (async () => {
    do {
      state.loadAgain = false;
      const response = await post("xem", { conv: conversationId });
      state.loadedAt = Date.now();
      state.loadedDay = todayIsoVN();
      state.error = response.loi || "";
      if (!response.loi) applyProfile(state, response);
    } while (state.loadAgain);
  })().finally(() => {
    state.loading = null;
    renderIfActive(state);
  });
  return state.loading;
}

const suggestionKey = (data) => (data?.deXuat ? JSON.stringify([data.deXuat.khoa, data.deXuat.soNgay, data.deXuat.cau, data.deXuat.gvDaBao]) : "");

function applyProfile(state, response) {
  const before = state.data;
  state.data = response;
  setLiveCourses(state.conv, response.khoa);
  // Uỷ ban đợt 2 mục 3: nobody changed the form yet ⇒ it follows the newest request ("xin 30 ngày" after "14 ngày").
  const untouched = !state.touched && !state.editing && !state.addingPeriod && !state.confirm;
  if (!state.form || (untouched && suggestionKey(before) !== suggestionKey(response))) resetForm(state);
  else if (untouched && before?.ngay !== response.ngay) resetForm(state); // new day: the start is today again
}

// Before a save: the day changed since the profile was read ⇒ read it again and let the person look once more.
const NEW_DAY = "Đã sang ngày mới, vừa đọc lại hồ sơ. Xem lại rồi bấm lần nữa.";
async function refreshIfDayOld(state) {
  if (!isDayOld(state)) return false;
  await loadReservation(state.conv, { force: true });
  state.saveError = NEW_DAY;
  return true;
}

// 15/12 thầy: already on a reservation ⇒ only that period is shown, the empty form would look like nothing was saved.
// It stays one press away ("Bảo lưu thêm đợt"), and shows by itself when the student asks again.
export function isFormHidden(state, course) {
  return !state.editing && !state.addingPeriod && state.data.deXuat?.khoa !== course.id && listOpenPeriods(course, state.data.ngay).length > 0;
}

// The next period starts where the last one ends, otherwise the web refuses it as overlapping.
export function startAnotherPeriod(state) {
  setAsideDone(state);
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

// 15/12 Uỷ ban đợt 2 mục 15: a course chosen on the student card is also the course of the Bảo lưu block,
// unless the person is halfway through something there (typed dates, editing, confirming, saving).
export function followCardCourse(conversationId, courseKey) {
  const state = states.get(conversationId);
  const code = String(courseKey || "").split(" ")[0];
  const course = state?.data?.khoa.find((item) => item.ma === code && !item.chan);
  if (!course || course.id === getCourse(state)?.id || state.touched || state.editing || state.confirm || state.saving) return;
  state.courseId = course.id;
  resetForm(state);
  setAsideDone(state);
}
setCourseChosenListener(followCardCourse);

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

// Open the module on purpose ("Phiên này" changed to Bảo lưu), whether or not the student asked.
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

// 15/12 Uỷ ban đợt 2 mục 8: pressing something else must not drop what the person still has to do by hand
// (the student message that could not be filled, the tag to put or take off, "maybe already sent").
// It stays as a note until done, or until "Đã xong".
export function setAsideDone(state) {
  const { done } = state;
  state.done = null;
  if (!done) return;
  const message = done.message && !done.filled ? done.message : "";
  if (!message && !done.tag && !done.maybeSent) return;
  state.todo = [...(state.todo || []), { message, fill: done.fill || "", tag: done.tag || "", maybeSent: Boolean(done.maybeSent) }].slice(-3);
}

export function dropTodo(state, index) {
  state.todo = (state.todo || []).filter((_, i) => i !== index);
}

export const canUndo = (state) => Boolean(state.done?.undo && Date.now() < state.done.undo.endsAt);

// 15/12 Uỷ ban đợt 2 mục 1: the profile already had this exact period (someone else saved it, or a second press).
// Nothing was written by this press ⇒ no "saved", no student message filled again, no undo (undo would remove THEIR period).
async function finishAlreadyThere(state, response) {
  await finish(state, { kind: "daCo", pending: false, days: response.ngay, who: response.nguoi || "" });
}

// Put the profile back as it was before the change just saved.
export async function undoLastChange(state) {
  const { done } = state;
  if (!canUndo(state)) return;
  if (!canSave(state)) return renderIfActive(state); // 15/12 Uỷ ban đợt 2 mục 6: say why nothing happened
  const { undo } = done;
  done.undo = null; // one press only; given back below if the undo could not be written
  state.undoing = true;
  state.saving = "hoanTac";
  renderIfActive(state);
  await state.refreshing;
  const findPeriod = () => state.data.khoa.find((course) => course.id === undo.courseId)?.dot.find((period) => period.s === undo.s && period.e === undo.e);
  if (undo.kind === "chot" && undo.dot == null && !findPeriod()) await loadReservation(state.conv, { force: true });
  const periodId = undo.dot ?? findPeriod()?.id;
  state.saving = "";
  let response = null;
  // `hoanTac`: the server only reverses what this very press did (same person, same period, dates unchanged since).
  const undoBody = { khoa: undo.courseId, lyDo: UNDO_REASON, hoanTac: true };
  if (undo.kind === "huy") response = await save(state, "chot", { ...undoBody, s: undo.before.s, e: undo.before.e });
  else if (!periodId) state.saveError = "Chưa hoàn tác được. Bấm ↻ đọc lại hồ sơ, rồi dùng nút Huỷ của đợt này.";
  else if (undo.kind === "chot") response = await save(state, "huy", { ...undoBody, dot: periodId });
  else response = await save(state, "sua", { ...undoBody, dot: periodId, s: undo.before.s, e: undo.before.e });
  state.undoing = false;
  if (!response) {
    if (Date.now() < undo.endsAt) done.undo = undo; // a failed undo can be pressed again while the ring runs
    renderIfActive(state);
    return;
  }
  const maybeSent = Boolean(done.filled) && !clearReplyComposerIfUnchanged(state.conv, done.message);
  await finish(state, { kind: "hoanTac", undone: true, pending: Boolean(response.cho), maybeSent, tag: describeTag(response.tag) });
  if (undo.form && state.data) { // also when the read after the undo failed (Uỷ ban đợt 2 mục 11)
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
  if (isDayOld(state) && (await refreshIfDayOld(state))) { // checked first: no wait before `saving` is set (double press)
    state.preview = null;
    state.previewAsked = null; // the panel asks the app again for the dates in the form
    return;
  }

  // Uỷ ban đợt 2 mục 9: a reason typed while over the limit, then the days shortened ⇒ not sent with a normal period.
  const reason = editing || preview.vuot ? form.reason.trim() : "";
  const body = { khoa: course.id, dot: editing?.id, s: form.start, e: form.end, lyDo: reason };
  const response = await save(state, editing ? "sua" : "chot", body);
  if (!response) return;
  if (response.coTruoc) return finishAlreadyThere(state, response);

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
    dot: editing?.id ?? response.dot ?? undefined, // the period this press created (by id, never guessed from the dates)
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
  if (isDayOld(state) && (await refreshIfDayOld(state))) { // checked first: no wait before `saving` is set (double press)
    // "Kết thúc hôm nay" must end on the new today: the period may also have ended by itself overnight.
    const course = state.data?.khoa.find((item) => item.id === confirm.courseId);
    const period = course?.dot.find((item) => item.id === confirm.period.id);
    if (!period || !listOpenPeriods(course, state.data.ngay).includes(period)) state.confirm = null;
    else if (confirm.kind === "ketThuc") await askConfirm(state, confirm.kind, confirm.courseId, period, confirm.reason, { keepError: true });
    return;
  }
  const body = { khoa: confirm.courseId, dot: confirm.period.id, lyDo: confirm.reason.trim() };
  const ending = confirm.kind === "ketThuc";
  const response = ending
    ? await save(state, "sua", { ...body, s: confirm.period.s, e: state.data.ngay })
    : await save(state, "huy", body);
  if (!response) return;
  if (response.coTruoc) return finishAlreadyThere(state, response);
  const done = { kind: confirm.kind, courseEnd: response.hetMoi || confirm.preview?.hetMoi || "", tag: describeTag(response.tag) };
  const { id, s, e } = confirm.period;
  await finish(state, done, { kind: confirm.kind, courseId: confirm.courseId, dot: id, before: { s, e } });
}

export async function askConfirm(state, kind, courseId, period, reason, { keepError = false } = {}) {
  if (!keepError) state.saveError = "";
  setAsideDone(state);
  state.open = true; // Uỷ ban đợt 2 mục 14: the confirm step only shows in an open block
  const confirm = (state.confirm = { kind, courseId, period, reason, preview: null });
  renderIfActive(state);
  if (kind !== "ketThuc") return;
  const response = await post("thu", { khoa: courseId, dot: period.id, s: period.s, e: state.data.ngay });
  if (state.confirm !== confirm) return;
  confirm.preview = response;
  renderIfActive(state);
}

// The student wants to keep the period: stop telling every teacher about it (shared on the server, profile unchanged).
// 15/12 Uỷ ban đợt 4 mục 7: a manager approved or refused an over-limit period; the GV tells the student
// (thầy: "GV nhắn nhé") ⇒ shared mark (who, when). `item` is a refusal or the `bao` of an approved period.
export function findToldItem(state, key) {
  for (const course of state.data?.khoa || []) {
    const item = (course.tuChoi || []).find((x) => x.k === key) || (course.dot || []).find((period) => period.bao?.k === key)?.bao;
    if (item) return { course, item };
  }
  return {};
}

export async function markStudentTold(state, key) {
  const { course, item } = findToldItem(state, key);
  if (!item || item.da) return;
  item.da = { ten: appState.user?.ten || "", luc: Date.now() };
  renderIfActive(state);
  const response = await post("daBaoHocVien", { conv: state.conv, khoa: course.id, k: key });
  if (response.loi) {
    item.da = null;
    state.saveError = response.loi;
    renderIfActive(state);
  }
}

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
