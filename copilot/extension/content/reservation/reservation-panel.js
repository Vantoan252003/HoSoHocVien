// "Bảo lưu" inside the panel (14/12 thầy: teachers no longer go through the web). Shared by the GV and CSKH panels:
// live usage and course end, dry-run while typing, save, change, cancel or end a period, and the notice for a
// student who sends homework while reserving. All numbers and errors come from web Hồ sơ. Never sends a message.

import { appState, onPanelClick, queryPanel, queryPanelAll, requestRender } from "../shared/app-state.js";
import { copyText } from "../shared/clipboard.js";
import { renderCountdownRing } from "../shared/countdown-ring.js";
import { bindDateField, renderDateField, writeDateField } from "../shared/date-field.js";
import { escapeHtml } from "../shared/dom.js";
import { fillEmptyReplyComposer } from "../shared/pancake-dom.js";
import { buildHomeworkQuestion, buildProposal, buildReservationMessage, listOpenPeriods, updateForm } from "./reservation-form.js";
// 15/12 thầy chốt: ngày năm nay ghi dd/mm, năm khác dd/mm/yyyy (câu gửi khách vẫn dùng formatShort của reservation-form.js).
import { addDaysIso, formatDisplayDmy, formatDisplayIso as formatShort, isoToDmy, todayIsoVN } from "../shared/dates.js";
import {
  UNDO_SECONDS,
  askConfirm,
  canUndo,
  dropTodo,
  getCourse,
  getPronoun,
  getReservationState,
  getSeriousEvent,
  keepPeriod,
  markStudentTold,
  loadReservation,
  previewReservation,
  isFormHidden,
  resetForm,
  setAsideDone,
  startAnotherPeriod,
  submitConfirmed,
  submitReservation,
  undoLastChange,
} from "./reservation-store.js";

const PREVIEW_DELAY_MS = 250;
const QUICK_DAYS = [7, 10, 14, 30];
const CANCEL_REASON = "Học viên gửi bài khi đang bảo lưu, đồng ý huỷ đợt";
const END_REASON = "Học viên gửi bài, đồng ý kết thúc bảo lưu hôm nay";
const INPUT_IDS = ["resvDays", "resvStart", "resvEnd", "resvReason", "resvConfirmReason"];

let focusedInputId = null; // input being typed in when the panel is redrawn
const activeState = () => getReservationState(appState.activeConvId);
const errorLine = (text) => (text ? `<p class="error-text resv-line" role="alert">${escapeHtml(text)}</p>` : "");

// ---------------------------------------------------------------- render
// 15/12 Uỷ ban đợt 4 mục 7: an over-limit period goes to a manager; the person who sent it must see the outcome.
// Pending ⇒ "chờ Quản lý duyệt"; approved ⇒ who and when; rejected ⇒ a notice with the reason that stays until
// someone presses "Đã báo học viên" (shared, the server keeps who pressed and when).
const nameOf = (text) => (text ? ` ${escapeHtml(text)}` : "");
function describePeriodState(period) {
  if (period.cho) return `chờ Quản lý duyệt${period.gui ? ` · gửi ${formatShort(period.gui)}` : ""}`;
  const state = escapeHtml(period.tt).toLowerCase();
  if (!period.duyetBoi) return state;
  const told = period.bao?.da ? ` · ${escapeHtml(period.bao.da.ten || "đã có người")} đã báo học viên` : "";
  return `${state} · Quản lý${nameOf(period.duyetBoi)} duyệt${period.duyetNgay ? ` ${formatShort(period.duyetNgay)}` : ""}${told}`;
}

// 20/12 thầy chốt (điểm 4): ngày Học lại (e) là ngày học đầu tiên, ngày nghỉ cuối là e − 1. Ghi "từ 01/12 đến hết 07/12", không ghi "01/12–08/12".
const isIso = (iso) => /^\d{4}-\d{2}-\d{2}/.test(String(iso || ""));
const formatPeriod = (s, e) => (isIso(e) ? `từ ${formatShort(s)} đến hết ${formatShort(addDaysIso(e, -1))}` : `từ ${formatShort(s)}`);
const formatPeriodBack = (s, e) => `${formatPeriod(s, e)}${isIso(e) ? `, học lại từ ${formatShort(e)}` : ""}`;

// Approved in the last 30 days and nobody told the student yet ⇒ the GV tells them (thầy 15/12: "GV nhắn nhé").
const APPROVED_NOTICE_DAYS = 30;
function listApprovedToTell(course, todayIso) {
  const since = new Date(Date.parse(todayIso) - APPROVED_NOTICE_DAYS * 864e5).toISOString().slice(0, 10);
  return (course.dot || []).filter((period) => period.bao && !period.bao.da && period.duyetNgay >= since);
}

// The sentence web Hồ sơ gave the manager after approving (tinBL), now for the GV.
export function buildApprovedMessage(state, course, period) {
  return buildReservationMessage({ start: period.s, end: period.e, courseEnd: course.het ? isoToDmy(course.het) : "", pronoun: getPronoun(state), serious: getSeriousEvent(state) });
}

function renderApprovedNotice(period) {
  return `<div class="resv-notice" role="status">
    <b>Quản lý${nameOf(period.duyetBoi)} đã duyệt đợt ${formatPeriodBack(period.s, period.e)}</b>
    <div class="resv-actions"><button data-resv-okfill="${escapeHtml(period.bao.k)}">Điền vào ô soạn</button><button data-resv-told="${escapeHtml(period.bao.k)}">Đã báo học viên</button></div>
  </div>`;
}

function renderRejectedNotice(item) {
  const period = formatPeriod(item.s, item.e);
  if (item.da) {
    return `<div class="resv-kept muted">Đợt ${period} bị từ chối, ${escapeHtml(item.da.ten || "đã có người")} đã báo học viên.</div>`;
  }
  return `<div class="resv-notice" role="alert">
    <b>Quản lý${nameOf(item.boi)} từ chối đợt ${period}${item.ngay ? ` (${item.ngay} ngày)` : ""}${item.lyDo ? `: ${escapeHtml(item.lyDo)}` : ""}</b>
    <div class="muted">${item.gui ? `${escapeHtml(item.gui)} gửi duyệt · ` : ""}từ chối ${formatShort(item.luc)}. Hồ sơ không có đợt này.</div>
    <div class="resv-actions"><button data-resv-told="${escapeHtml(item.k)}">Đã báo học viên</button></div>
  </div>`;
}

function renderHomeworkNotice(item) {
  const period = formatPeriod(item.s, item.e);
  if (item.giu) {
    return `<div class="resv-kept muted">Giữ đợt bảo lưu ${period}. <button class="link-btn" data-resv-unkeep="${escapeHtml(item.k)}" title="Bỏ giữ, hiện lại lời báo học viên gửi bài khi đang bảo lưu">Bỏ giữ</button></div>`;
  }
  // 15/12 thầy "minimal": the buttons say what to do; the advice moves to hover.
  const advice = item.huy ? `Mới nghỉ ${item.sau} ngày: hỏi học viên có muốn huỷ đợt không.` : "Đề nghị học viên kết thúc bảo lưu hôm nay.";
  return `<div class="resv-notice">
    <b>Đang bảo lưu ${period} mà đã gửi bài ${formatShort(item.gui)}</b>
    <div class="resv-actions">
      <button data-resv-ask="${escapeHtml(item.k)}" title="Câu nháp, đọc lại trước khi gửi">Điền câu hỏi (nháp)</button>
      <button class="resv-strong" data-resv-agree="${escapeHtml(item.k)}" title="${escapeHtml(advice)}">${item.huy ? "Huỷ đợt bảo lưu" : "Kết thúc hôm nay"}</button>
      <button data-resv-keep="${escapeHtml(item.k)}">Giữ đợt</button>
    </div>
  </div>`;
}

function renderConfirm(state) {
  const { kind, period, reason, preview } = state.confirm;
  const ending = kind === "ketThuc";
  const range = formatPeriod(period.s, period.e);
  const effect = ending
    ? preview?.loi
      ? errorLine(preview.loi)
      : `<div>Hạn khoá: ${preview ? `${escapeHtml(formatDisplayDmy(preview.hetCu))} → <b>${escapeHtml(formatDisplayDmy(preview.hetMoi))}</b>` : "đang tính…"}</div>`
    : `<div>Đợt này sẽ xoá khỏi hồ sơ.</div>`;
  const blocked = state.saving || !reason.trim() || (ending && (!preview || preview.loi));
  return `<div class="resv-confirm">
    <b>${ending ? `Kết thúc đợt ${range} hôm nay` : `Huỷ đợt ${range}`}. Học viên đã đồng ý?</b>
    ${effect}
    <input id="resvConfirmReason" maxlength="300" placeholder="Lý do" aria-label="Lý do" value="${escapeHtml(reason)}">
    ${errorLine(state.saveError)}
    <div class="resv-actions">
      <button class="resv-strong" id="resvConfirmBtn"${blocked ? " disabled" : ""}>${state.saving ? "Đang lưu…" : ending ? "Kết thúc hôm nay" : "Huỷ đợt bảo lưu"}</button>
      <button id="resvConfirmCancelBtn"${state.saving ? " disabled" : ""}>Quay lại</button>
    </div>
  </div>`;
}

const DONE_TITLES = {
  chot: "Đã cập nhật bảo lưu",
  sua: "Đã cập nhật ngày bảo lưu",
  huy: "Đã huỷ đợt bảo lưu",
  ketThuc: "Đã kết thúc bảo lưu",
};

// The change is already saved: the ring only shows how long the one-press undo stays available.
function renderUndo(state) {
  if (state.undoing) return `<div class="muted">Đang hoàn tác…</div>`;
  if (!canUndo(state)) return "";
  return `<div class="countdown-ring-row" id="resvUndoRow"><span id="resvUndoRing">${renderCountdownRing(state.done.undo.endsAt, UNDO_SECONDS)}</span><button id="resvUndoBtn">Hoàn tác</button></div>`;
}

function renderDone(state) {
  const { done } = state;
  if (done.kind === "daCo") {
    return `<div class="resv-done" role="status"><b>Hồ sơ đã có đợt này${done.who ? ` (do ${escapeHtml(done.who)} lưu)` : ""}</b><div class="muted">Không lưu thêm, không điền câu báo.</div></div>`;
  }
  if (done.undone) {
    return `<div class="resv-done" role="status"><b>Đã hoàn tác</b>${
      done.maybeSent ? `<div class="resv-warn">Câu báo học viên không còn trong ô soạn. Nếu đã gửi thì nhắn lại cho học viên.</div>` : ""
    }${done.tag ? `<div class="muted">${escapeHtml(done.tag)}</div>` : ""}</div>`;
  }
  if (done.pending) {
    return `<div class="resv-done is-pending" role="status"><b>Chờ Quản lý duyệt</b><div>Vượt ${getCourse(state)?.toiDa} ngày. Quản lý duyệt trên web Hồ sơ, xong mới báo học viên.</div>${renderUndo(state)}</div>`;
  }
  const endLine = done.courseEnd ? `<div>Hạn khoá mới: <b>${escapeHtml(formatDisplayDmy(done.courseEnd))}</b></div>` : "";
  const messageHtml = !done.message
    ? ""
    : done.filled
      ? `<div>Đã điền câu báo</div>`
      : `<div class="error-text">${escapeHtml(done.fill)}</div><pre class="resv-message">${escapeHtml(done.message)}</pre>
        <div class="resv-actions"><button id="resvFillBtn">Điền vào ô soạn</button><button id="resvCopyBtn">${done.copied ? "Đã chép" : "Chép câu"}</button></div>`;
  return `<div class="resv-done" role="status"><b>✓ ${DONE_TITLES[done.kind]}${done.kind === "chot" ? ` ${done.days} ngày` : ""}</b>${endLine}${messageHtml}${renderUndo(state)}${done.tag ? `<div class="muted">${escapeHtml(done.tag)}</div>` : ""}</div>`;
}

// Uỷ ban đợt 2 mục 8: hand work left from a result the person moved on from; kept until done or "Đã xong".
function renderTodo(state) {
  return (state.todo || [])
    .map((item, index) => {
      const message = item.message
        ? `<div class="error-text">${escapeHtml(item.fill)}</div><pre class="resv-message">${escapeHtml(item.message)}</pre>
        <div class="resv-actions"><button data-resv-todo-fill="${index}">Điền vào ô soạn</button><button data-resv-todo-copy="${index}">${item.copied ? "Đã chép" : "Chép câu"}</button></div>`
        : "";
      return `<div class="resv-done" role="status">${item.maybeSent ? `<div class="resv-warn">Câu báo học viên không còn trong ô soạn. Nếu đã gửi thì nhắn lại cho học viên.</div>` : ""}${message}${
        item.tag ? `<div class="muted">${escapeHtml(item.tag)}</div>` : ""
      }<button class="link-btn" data-resv-todo-done="${index}">Đã xong</button></div>`;
    })
    .join("");
}

function renderSuggestion(state, course) {
  const suggestion = state.data.deXuat;
  if (!suggestion || suggestion.khoa !== course.id || (state.done && !state.done.undone) || state.editing) return "";
  const quote = suggestion.ai ? escapeHtml(suggestion.cau) : `“${escapeHtml(suggestion.cau)}”`;
  const hint = suggestion.gvDaBao ? "Đã báo học viên nhưng hồ sơ chưa có đợt này." : "";
  return `<div class="resv-quote"><span class="muted">${escapeHtml(suggestion.t)}</span> ${quote}${hint ? `<div class="muted">${hint}</div>` : ""}</div>`;
}

function renderPreview(state) {
  const { preview, form } = state;
  if (!form.start || !form.end) return ""; // 15/12 thầy: no empty box before there are dates
  if (!preview || preview.start !== form.start || preview.end !== form.end) return `<span class="muted">Đang tính…</span>`;
  if (preview.loi) return errorLine(preview.loi);
  const limit = getCourse(state)?.toiDa;
  // 15/12 Uỷ ban bản 2 mục 5: keep the read-back line of the dates before "Chốt bảo lưu" (safety step).
  return `<div>Hạn khoá: ${escapeHtml(formatDisplayDmy(preview.hetCu))} → <b>${escapeHtml(formatDisplayDmy(preview.hetMoi))}</b></div>
    <div>Nghỉ ${formatPeriodBack(form.start, form.end)} · ${preview.ngay} ngày</div>
    <div>${preview.dung != null ? `Đã dùng ${preview.dung} → ` : "Tổng "}<b>${preview.sau}/${limit}</b> ngày</div>
    ${preview.tre && !state.editing ? `<div class="resv-warn">Ngày nghỉ đã qua, kiểm lại.</div>` : ""}
    ${preview.vuot ? `<div class="resv-warn">Vượt ${limit} ngày</div>` : ""}`;
}

function getSubmitState(state) {
  const { preview, form, editing, saving } = state;
  const ready = preview && preview.start === form.start && preview.end === form.end && !preview.loi && preview.ngay != null;
  const needsReason = Boolean(editing) || Boolean(ready && preview.vuot);
  const label = saving ? "Đang lưu…" : editing ? "Lưu ngày mới" : ready && preview.vuot ? "Gửi quản lý duyệt" : "Chốt bảo lưu";
  const title = ready && preview.vuot && !editing ? "Ghi lý do; quản lý duyệt mới có hiệu lực" : "";
  const disabled = Boolean(saving) || !ready || (needsReason && !form.reason.trim());
  // Uỷ ban đợt 2 mục 13 + mục chung: a greyed button says why (a wrong day count, a missing day, a missing reason).
  const why = !disabled || saving || (preview && !preview.loi && !ready && form.start && form.end)
    ? ""
    : !form.start
      ? "Chưa có ngày Nghỉ từ."
      : !form.end
        ? form.days.trim() ? "Số ngày từ 1 đến 365." : "Chưa có ngày Học lại."
        : ready && needsReason ? "Cần lý do." : "";
  return { label, title, needsReason, disabled, why };
}

function renderForm(state) {
  const { form, editing } = state;
  const submit = getSubmitState(state);
  const field = (id, label, inputHtml) => `<label class="resv-field" for="${id}"><span>${label}</span>${inputHtml}</label>`;
  return `<div class="resv-form">
    ${editing ? `<b>Sửa đợt ${formatPeriod(editing.s, editing.e)}</b>` : ""}
    <div class="resv-fields">
      ${field("resvDays", "Số ngày", `<input id="resvDays" inputmode="numeric" maxlength="3" autocomplete="off" value="${escapeHtml(form.days)}">`)}
      ${field("resvStart", "Nghỉ từ", renderDateField({ id: "resvStart", value: form.start }))}
      ${field("resvEnd", "Học lại", renderDateField({ id: "resvEnd", value: form.end }))}
    </div>
    <div class="chip-grid">${QUICK_DAYS.map((days) => `<button data-resv-days="${days}" aria-pressed="${form.days === String(days)}">${days} ngày</button>`).join("")}</div>
    <div class="resv-preview" id="resvPreview" aria-live="polite">${renderPreview(state)}</div>
    <input id="resvReason" maxlength="300" placeholder="${editing ? "Lý do sửa" : `Lý do vượt ${getCourse(state)?.toiDa} ngày`}" aria-label="Lý do" value="${escapeHtml(form.reason)}"${submit.needsReason ? "" : " hidden"}>
    ${errorLine(state.saveError)}
    <button class="primary-btn" id="resvSubmitBtn" title="${escapeHtml(submit.title)}"${submit.disabled ? " disabled" : ""}>${submit.label}</button>
    <span class="muted" id="resvSubmitWhy">${submit.why}</span>
    ${editing ? `<button class="link-btn" id="resvStopEditBtn">Quay lại</button>` : ""}
    ${state.addingPeriod && !editing ? `<button class="link-btn" id="resvStopAddBtn">Quay lại</button>` : ""}
    ${editing || state.addingPeriod || state.data.deXuat ? "" : `<button class="link-btn" id="resvProposeBtn" title="Điền câu hỏi vào ô soạn, chưa lưu gì">Hỏi học viên trước</button>`}
  </div>`;
}

function renderPeriods(state, course) {
  const periods = listOpenPeriods(course, state.data.ngay);
  if (!periods.length || state.editing) return "";
  return `<div class="resv-periods">${periods
    .map(
      (period) => `<div><span>Đợt ${period.so}: <b>${formatPeriod(period.s, period.e)}</b> · ${describePeriodState(period)}</span>
        <span class="resv-links">${period.cho ? "" : `<button class="link-btn" data-resv-edit="${period.id}">Sửa</button>`}<button class="link-btn danger-link" data-resv-cancel="${period.id}">Huỷ</button></span></div>`,
    )
    .join("")}</div>`;
}

function renderCourseChoice(state, course) {
  const open = state.data.khoa.filter((item) => !item.chan);
  if (open.length < 2) return "";
  return `<div class="resv-choice"><div>${course ? "Khoá" : "Chọn khoá:"}</div><div class="chip-grid">${open
    .map((item) => `<button data-resv-course="${item.id}" aria-pressed="${item.id === course?.id}">${escapeHtml(item.ma)} · ${escapeHtml(item.ten)}</button>`)
    .join("")}</div></div>`;
}

const renderAddPeriodButton = () => `<button class="link-btn" id="resvAgainBtn">Bảo lưu thêm đợt</button>`;

// Uỷ ban đợt 2 mục 7: the error of any button ("Điền câu hỏi", "Giữ đợt"…) shows whatever state the block is in.
function renderBody(state, course) {
  if (state.confirm) return renderConfirm(state);
  const parts = [state.done ? renderDone(state) : "", renderCourseChoice(state, course)];
  const formShown = course && !course.chan && !(state.done && !state.done.undone) && !isFormHidden(state, course) && state.form;
  if (course) {
    parts.push(renderSuggestion(state, course));
    if (course.chan) parts.push(errorLine(course.chan));
    parts.push(renderPeriods(state, course));
    if (formShown) parts.push(renderForm(state));
    else if (!course.chan && !state.loading) parts.push(renderAddPeriodButton()); // also when the form is missing after an undo
  }
  if (!formShown) parts.push(errorLine(state.saveError));
  return `<div class="resv-body">${parts.join("")}</div>`;
}

// `suggested` = the panel already believes this session is about a reservation ⇒ open by itself.
// `quiet` (CSKH, where this is a side tool) = one line until the person opens it.
export function renderReservationPanel({ suggested = false, quiet = false } = {}) {
  const conversationId = appState.activeConvId;
  if (!conversationId) return "";
  focusedInputId = INPUT_IDS.find((id) => appState.root?.activeElement?.id === id) || null;
  const state = getReservationState(conversationId);
  loadReservation(conversationId);

  if (!state.data) {
    if (!state.error) return "";
    return `<section class="resv"><span class="error-text">Bảo lưu: ${escapeHtml(state.error)}</span> <button class="link-btn" id="resvReloadBtn">Tải lại</button></section>`;
  }
  if (!state.data.khoa.length) {
    if (!state.open) return ""; // the student card already says the course code is missing
    return `<section class="resv is-open"><b>Bảo lưu</b> <button class="link-btn" id="resvReloadBtn">Tải lại</button><p class="error-text resv-line" role="alert">Chưa nối hồ sơ: ghi mã khoá vào ghi chú khách rồi bấm Tải lại.</p></section>`;
  }

  const course = getCourse(state);
  const isOpen = state.open ?? (!quiet && Boolean(suggested || state.data.deXuat));
  // 15/12 Uỷ ban mục 2, 4: nothing used ⇒ no "0/90"; the course end only for CSKH (on the GV panel the card just above has it).
  // Bản 2 mục 1: the card no longer has the purple bar on GV/CSKH ⇒ the number here turns amber/red near or over the limit
  // (same 80% mark as the card: 72/90).
  const usageTone = course && course.dung > course.toiDa ? "is-over" : course && course.dung >= course.toiDa * 0.8 ? "is-near" : "";
  const summaryParts = course
    ? !course.chan
      ? [course.dung ? `đã dùng <b${usageTone ? ` class="${usageTone}"` : ""}>${course.dung}/${course.toiDa}</b> ngày` : "", quiet && course.het ? `hạn <b>${formatShort(course.het)}</b>` : ""]
      : [escapeHtml(course.chan.split(". ")[0].replace(/\.$/, ""))]
    : ["chọn khoá"];
  const summary = summaryParts.filter(Boolean).join(" · ");
  // Collapsed CSKH line still tells the person there is something to handle.
  const waiting = !quiet || isOpen ? "" : state.data.guiBai.some((item) => !item.giu) ? "đã gửi bài khi đang bảo lưu" : state.data.deXuat ? "vừa xin bảo lưu" : "";
  const serious = !isOpen && !course?.chan && !course?.dot.some((period) => period.e > state.data.ngay) && getSeriousEvent(state);
  const seriousHint = serious ? `<span class="resv-warn">${{ tang: "nhà có tang", benh: "đang bệnh", benhNha: "người nhà đang bệnh" }[serious]}, cân nhắc bảo lưu</span>` : "";
  const notices = (state.confirm && isOpen) || (quiet && !isOpen) ? "" : state.data.guiBai.map(renderHomeworkNotice).join("");
  // A rejection is shown even on a collapsed block: the student is waiting for an answer. Once told, only on the open block.
  const rejected = state.data.khoa.flatMap((item) => (item.tuChoi || []).filter((x) => !x.da || isOpen)).map(renderRejectedNotice).join("") +
    state.data.khoa.flatMap((item) => listApprovedToTell(item, state.data.ngay || todayIsoVN())).map(renderApprovedNotice).join("");
  const todo = quiet && !isOpen ? "" : renderTodo(state);
  return `<section class="resv${isOpen ? " is-open" : ""}" aria-label="Bảo lưu">
    <div class="resv-head">
      <button class="resv-toggle" id="resvToggleBtn" aria-expanded="${isOpen}">${isOpen ? "▾" : "▸"} Bảo lưu</button>
      <span class="muted">${[summary, waiting ? `<span class="resv-warn">${waiting}</span>` : seriousHint].filter(Boolean).join(" · ")}</span>
      <button class="icon-btn" id="resvReloadBtn" title="Đọc lại hồ sơ trên web" aria-label="Đọc lại hồ sơ">↻</button>
    </div>
    ${state.error ? errorLine(state.error) : ""}${rejected}${notices}${todo}
    ${!isOpen ? errorLine(state.saveError) : ""}
    ${isOpen ? renderBody(state, course) : ""}
  </section>`;
}

// ---------------------------------------------------------------- events
// Typing only refreshes the preview and the button, so the caret never jumps.
function refreshFormResult(state) {
  const previewEl = queryPanel("#resvPreview");
  if (!previewEl || state.conv !== appState.activeConvId) return;
  previewEl.innerHTML = renderPreview(state);
  const submit = getSubmitState(state);
  const button = queryPanel("#resvSubmitBtn");
  button.textContent = submit.label;
  button.title = submit.title;
  button.disabled = submit.disabled;
  const why = queryPanel("#resvSubmitWhy");
  if (why) why.textContent = submit.why;
  queryPanel("#resvReason").hidden = !submit.needsReason;
  queryPanelAll("[data-resv-days]").forEach((chip) =>
    chip.setAttribute("aria-pressed", String(chip.dataset.resvDays === state.form.days)),
  );
}

function schedulePreview(state, delayMs = PREVIEW_DELAY_MS) {
  clearTimeout(state.previewTimer);
  state.preview = null;
  state.previewTimer = setTimeout(async () => {
    const running = previewReservation(state);
    refreshFormResult(state);
    await running;
    refreshFormResult(state);
  }, delayMs);
}

function changeForm(state, field, value) {
  state.form = updateForm(state.form, field, value);
  state.touched = true;
  setAsideDone(state);
  state.saveError = "";
  const daysInput = queryPanel("#resvDays");
  if (daysInput && field !== "days") daysInput.value = state.form.days;
  if (field !== "start") writeDateField("resvStart", state.form.start);
  if (field !== "end") writeDateField("resvEnd", state.form.end);
  schedulePreview(state);
  refreshFormResult(state);
}

function bindForm(state) {
  const daysInput = queryPanel("#resvDays");
  if (daysInput) daysInput.oninput = () => changeForm(state, "days", daysInput.value);
  // Leaving a field without a new day must not count as an edit (it would clear the "done" result).
  const changeDate = (field) => (iso) => iso !== state.form[field] && changeForm(state, field, iso);
  bindDateField("resvStart", changeDate("start"));
  bindDateField("resvEnd", changeDate("end"));
  const reasonInput = queryPanel("#resvReason");
  if (reasonInput) {
    reasonInput.oninput = () => {
      state.form.reason = reasonInput.value;
      state.touched = true;
      refreshFormResult(state);
    };
  }
  onPanelClick("[data-resv-days]", (button) => {
    changeForm(state, "days", button.dataset.resvDays);
    requestRender();
  });
  onPanelClick("#resvProposeBtn", () => {
    state.saveError = fillEmptyReplyComposer(buildProposal(getPronoun(state)), state.conv).loi || "";
    if (state.saveError) requestRender();
  });
  onPanelClick("#resvSubmitBtn", () => submitReservation(state).then(requestRender));
  onPanelClick("#resvStopEditBtn", () => {
    resetForm(state);
    requestRender();
  });
  // Dates were filled in by the machine, or the form was rebuilt ⇒ ask the app once.
  const { form, preview } = state;
  if (queryPanel("#resvPreview") && form.end && !preview && state.previewAsked !== `${getCourse(state)?.id}|${state.editing?.id}|${form.start}|${form.end}`) {
    state.previewAsked = `${getCourse(state)?.id}|${state.editing?.id}|${form.start}|${form.end}`;
    schedulePreview(state, 0);
  }
}

function bindPeriods(state) {
  const findPeriod = (id) => getCourse(state)?.dot.find((period) => period.id === Number(id));
  onPanelClick("[data-resv-edit]", (button) => {
    const period = findPeriod(button.dataset.resvEdit);
    if (!period) return;
    resetForm(state);
    setAsideDone(state);
    Object.assign(state, { editing: period, touched: true });
    state.form = { ...state.form, start: period.s, end: period.e, days: String(period.ngay), lastEdited: "end" };
    requestRender();
  });
  onPanelClick("[data-resv-cancel]", (button) => {
    const period = findPeriod(button.dataset.resvCancel);
    if (period) askConfirm(state, "huy", getCourse(state).id, period, "");
  });
}

function bindHomeworkNotices(state) {
  const find = (key) => state.data.guiBai.find((item) => item.k === key);
  onPanelClick("[data-resv-ask]", (button) => {
    const result = fillEmptyReplyComposer(buildHomeworkQuestion(find(button.dataset.resvAsk), getPronoun(state)), state.conv);
    state.saveError = result.loi || "";
    if (result.loi) requestRender();
  });
  onPanelClick("[data-resv-agree]", (button) => {
    const item = find(button.dataset.resvAgree);
    const period = { id: item.dot, s: item.s, e: item.e };
    askConfirm(state, item.huy ? "huy" : "ketThuc", item.khoa, period, item.huy ? CANCEL_REASON : END_REASON);
  });
  onPanelClick("[data-resv-keep]", (button) => keepPeriod(state, find(button.dataset.resvKeep), true));
  onPanelClick("[data-resv-unkeep]", (button) => keepPeriod(state, find(button.dataset.resvUnkeep), false));
  onPanelClick("[data-resv-told]", (button) => markStudentTold(state, button.dataset.resvTold));
  onPanelClick("[data-resv-okfill]", (button) => {
    const course = state.data?.khoa.find((item) => (item.dot || []).some((period) => period.bao?.k === button.dataset.resvOkfill));
    const period = course?.dot.find((item) => item.bao?.k === button.dataset.resvOkfill);
    if (!period) return;
    state.saveError = fillEmptyReplyComposer(buildApprovedMessage(state, course, period), state.conv).loi || "";
    requestRender();
  });
}

function bindConfirm(state) {
  const input = queryPanel("#resvConfirmReason");
  if (input) {
    input.oninput = () => {
      state.confirm.reason = input.value;
      const waiting = state.confirm.kind === "ketThuc" && (!state.confirm.preview || state.confirm.preview.loi);
      queryPanel("#resvConfirmBtn").disabled = Boolean(state.saving) || !input.value.trim() || Boolean(waiting);
    };
  }
  onPanelClick("#resvConfirmBtn", () => submitConfirmed(state).then(requestRender));
  onPanelClick("#resvConfirmCancelBtn", () => {
    state.confirm = null;
    state.saveError = "";
    requestRender();
  });
}

// Only the ring is redrawn while it runs, so the panel never jumps under the person's hand.
function bindUndo(state) {
  onPanelClick("#resvUndoBtn", () => undoLastChange(state));
  clearInterval(state.undoTimer);
  if (!canUndo(state)) return;
  state.undoTimer = setInterval(() => {
    const ring = queryPanel("#resvUndoRing");
    if (canUndo(state) && ring && state.conv === appState.activeConvId) {
      ring.innerHTML = renderCountdownRing(state.done.undo.endsAt, UNDO_SECONDS);
      return;
    }
    clearInterval(state.undoTimer);
    if (state.conv === appState.activeConvId) queryPanel("#resvUndoRow")?.remove();
  }, 200);
}

export function bindReservationPanel() {
  if (!appState.activeConvId) return;
  const state = activeState();
  onPanelClick("#resvReloadBtn", () => {
    setAsideDone(state);
    Object.assign(state, { form: null, editing: null, confirm: null, preview: null, saveError: "", touched: false });
    if (state.data) resetForm(state);
    loadReservation(state.conv, { force: true });
    requestRender();
  });
  if (state.bringIntoView) {
    queryPanel(".resv")?.scrollIntoView({ block: "start" });
    if (state.data || state.error) state.bringIntoView = false; // once more when the profile has arrived
  }
  if (!state.data) return;
  onPanelClick("#resvToggleBtn", (button) => {
    state.open = button.getAttribute("aria-expanded") !== "true";
    requestRender();
  });
  onPanelClick("[data-resv-course]", (button) => {
    state.courseId = Number(button.dataset.resvCourse);
    resetForm(state);
    setAsideDone(state);
    requestRender();
  });
  onPanelClick("#resvAgainBtn", () => {
    startAnotherPeriod(state);
    requestRender();
  });
  onPanelClick("#resvStopAddBtn", () => {
    resetForm(state);
    requestRender();
  });
  onPanelClick("#resvFillBtn", () => {
    state.done.fill = fillEmptyReplyComposer(state.done.message, state.conv).loi || "";
    state.done.filled = !state.done.fill;
    requestRender();
  });
  onPanelClick("#resvCopyBtn", async () => {
    state.done.copied = await copyText(state.done.message);
    requestRender();
  });
  const todoAt = (button, key) => state.todo?.[Number(button.dataset[key])];
  onPanelClick("[data-resv-todo-fill]", (button) => {
    const item = todoAt(button, "resvTodoFill");
    if (!item) return;
    item.fill = fillEmptyReplyComposer(item.message, state.conv).loi || "";
    if (!item.fill) item.message = ""; // filled: that part is done; the note stays while a tag job is left
    if (!item.fill && !item.tag && !item.maybeSent) dropTodo(state, Number(button.dataset.resvTodoFill));
    requestRender();
  });
  onPanelClick("[data-resv-todo-copy]", async (button) => {
    const item = todoAt(button, "resvTodoCopy");
    if (item) item.copied = await copyText(item.message);
    requestRender();
  });
  onPanelClick("[data-resv-todo-done]", (button) => {
    dropTodo(state, Number(button.dataset.resvTodoDone));
    requestRender();
  });
  // Uỷ ban đợt 2 mục 5: once the person typed or pressed inside the block, it stays open whatever the machine guesses next.
  const section = queryPanel(".resv");
  if (section && state.open == null) {
    const keepOpen = (event) => {
      if (event.target?.id !== "resvToggleBtn" && section.classList.contains("is-open")) state.open = true;
    };
    section.addEventListener("input", keepOpen, true);
    section.addEventListener("pointerdown", keepOpen, true);
  }
  bindUndo(state);
  bindHomeworkNotices(state);
  bindPeriods(state);
  bindForm(state);
  bindConfirm(state);
  if (focusedInputId) {
    const input = queryPanel(`#${focusedInputId}`);
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
    focusedInputId = null;
  }
}
