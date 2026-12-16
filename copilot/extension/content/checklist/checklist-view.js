// Draws the GV shift checklist, the "someone else is on this" notice, and the Sales / CSKH side (Nhờ GV, rows handed over).

import { appState, getPanelMode, isManager, onPanelClick, queryPanel, queryPanelAll, requestRender } from "../shared/app-state.js";
import { renderCountdownRing } from "../shared/countdown-ring.js";
import { formatDisplayIso } from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import { getActiveConversationId, getActiveZaloConversationId } from "../shared/pancake-dom.js";
import {
  ASK_SECONDS,
  cancelAsk,
  checklist,
  closeChecklist,
  hasChecklist,
  openAway,
  openConv,
  openChecklist,
  openTask,
  setPaused,
  startAsk,
  submitStart,
  submitAskHours,
  askAlways,
  askClose,
  confirmClose,
  cancelCloseWait,
  confirmAlways,
  cancelStartWait,
  START_SECONDS,
  loadChecklist,
  submitAnswer,
  submitExit,
  submitUndo,
  viewGv,
} from "./checklist-store.js";

// Tier labels of the 15/12 frame (server/khung-phan-cong.mjs). Check, chatter and reservation rows show their work name only.
const GROUP = { "dong-hanh": ["Đồng hành", "is-mine"], cua: ["Học viên phụ trách", "is-mine"], gap: ["Gấp", "is-urgent"], check: ["", "is-check"], ton: ["Tồn", "is-late"] };
const EXITS = [
  ["hoi", "Hỏi ý, vẫn giữ ca"],
  ["ql", "Chuyển Quản lý"],
  ["sales", "Chuyển Sales"],
  ["khong", "Không cần trả lời"],
];
// 15/12 21:55 thầy: "report nếu 1 ca đc gửi đi một cách phi lý hay ko đúng thẩm quyền". Only on rows Sales / CSKH / a manager sent.
const WRONG = ["sai", "Gửi sai / không đúng thẩm quyền", "Quản lý xem rồi giữ lại hay huỷ. Chưa tính WU, không phạt ai."];
const HANDED = { hoi: "hỏi ý", ql: "chuyển Quản lý", sales: "chuyển Sales", sai: "báo gửi sai" };
const ASK_NAME = { check: "Check trình độ", gap: "Phản hồi gấp" };

const clock = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(11, 16);
// a shift start on another calendar day carries its date (15/12 rule: dd/mm this year, dd/mm/yyyy another year)
const dayVN = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
const startAt = (ms, now = Date.now()) => (dayVN(ms) === dayVN(now) ? clock(ms) : `${clock(ms)} ${formatDisplayIso(dayVN(ms), dayVN(now))}`);

// 15/12 thầy: one shared list on every page; rows of another page are marked and open in a new tab, never here.
const PAGE_NAME = { LON: "Page lớn", NHO: "Page nhỏ", ZALO: "Zalo" };
/** Which Pancake page this tab shows: "LON" | "NHO" | "ZALO". ids = { NHO, ZALO } page ids from the server. */
export function currentPage(ids = checklist.data?.trangId || {}) {
  const segment = globalThis.location?.pathname?.split("/")[1] || "";
  let zalo = null, conv = appState.activeConvId || "";
  try {
    zalo = getActiveZaloConversationId();
    conv ||= getActiveConversationId() || "";
  } catch {} // no Pancake page around (tests)
  if (zalo || segment.startsWith("pzl_") || (ids.ZALO && segment === ids.ZALO)) return "ZALO";
  if (ids.NHO && (segment === ids.NHO || conv.startsWith(`${ids.NHO}_`))) return "NHO";
  return "LON";
}
const pageOf = (row) => row.trang || "LON";
const isAway = (row) => pageOf(row) !== currentPage();
const pageTag = (row) => (isAway(row) ? `<i class="is-page">${PAGE_NAME[pageOf(row)]}</i>` : "");
/** The name cell: a button that opens the conversation here, or (other page) plain text plus "Mở Page nhỏ ↗". */
function nameCell(row, info) {
  if (!isAway(row)) return `<button class="cl-name" data-open-task="${escapeHtml(row.conv)}">${info}</button>`;
  const page = PAGE_NAME[pageOf(row)];
  const go = row.link
    ? `<button class="cl-go" data-open-away="${escapeHtml(row.conv)}" title="Ca này ở ${page}: mở đúng hội thoại trong tab mới, cạnh tab này">Mở ${page} ↗</button>`
    : "";
  return `<div class="cl-name" title="Ca này ở ${page}, không xử lý ở trang đang mở">${info}${go}</div>`;
}
const awayClass = (row) => (isAway(row) ? " is-away" : "");

// 15/12 thầy: "đồng hồ đếm ngược real time". The clock ticks every second as mm:ss (h:mm:ss past an hour), from the deadline the
// server sent; past it, "quá hạn" + how long. Only the text of these spans changes, so typing, scrolling and the ⋯ menu stay put.
// Uỷ ban 16/12: a shift many days away read "còn 401:25:20" ⇒ past 24 hours "16 ngày 17:25:20", the seconds still run.
const clockText = (seconds) => {
  const d = Math.floor(seconds / 86400), h = Math.floor((seconds % 86400) / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
  const two = (n) => String(n).padStart(2, "0");
  if (d) return `${d} ngày ${two(h)}:${two(m)}:${two(s)}`;
  return h ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
};
export function formatLeft(deadline, now = Date.now()) {
  const left = Math.ceil((deadline - now) / 1000);
  return left > 0 ? clockText(left) : `quá hạn ${clockText(Math.floor((now - deadline) / 1000))}`;
}
const URGENT = 5 * 60e3;
export function tickClocks(spans, now = Date.now()) {
  for (const span of spans) {
    if (!span.getClientRects?.().length) continue; // panel hidden: nothing to count
    const deadline = Number(span.dataset.han);
    const text = formatLeft(deadline, now);
    if (span.textContent !== text) span.textContent = text;
    span.classList.toggle("is-urgent", deadline - now <= URGENT);
  }
}
let ticker = null;
let askedAtStart = 0;
/** 16/12: the "Ca của bạn bắt đầu …" countdown reached 0 ⇒ true once for that start time. */
export function shiftStarted(spans, now = Date.now()) {
  const start = spans.find((span) => span.dataset.vao)?.dataset.han;
  if (!start || Number(start) > now || askedAtStart === Number(start)) return false;
  askedAtStart = Number(start);
  return true;
}
const stopCountdown = () => {
  clearInterval(ticker);
  ticker = null;
};
function startCountdown() {
  if (ticker || globalThis.document?.hidden) return;
  ticker = setInterval(() => {
    const spans = queryPanelAll("[data-han]");
    if (!spans.length) return stopCountdown();
    tickClocks(spans);
    for (const line of queryPanelAll("[data-them]")) {
      const text = extraText(Number(line.dataset.them));
      if (line.textContent !== text) line.textContent = text;
    }
    if (shiftStarted(spans)) loadChecklist();
  }, 1000);
}
// Tab not shown: stop; shown again: catch up at once and go on.
globalThis.document?.addEventListener?.("visibilitychange", () => {
  if (document.hidden) return stopCountdown();
  const spans = queryPanelAll("[data-han]");
  if (spans.length) {
    tickClocks(spans);
    startCountdown();
  }
});
export function formatWait(ms) {
  const minutes = Math.max(0, Math.round(ms / 60e3));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} giờ` : `${Math.floor(hours / 24)} ngày`;
}
const decimal = (value) => String(value).replace(".", ",");

// The three tabs of the teacher panel. Without a checklist the panel looks exactly like before.
export function renderTeacherTabs(hasCard, activeTab) {
  if (!hasChecklist() && !hasCard) return "";
  const tab = (key, label, disabled = false) =>
    `<button role="tab" data-tab="${key}" aria-selected="${activeTab === key}"${disabled ? " disabled" : ""}>${label}</button>`;
  const own = hasChecklist() ? tab("list", `Checklist · ${checklist.data.giu?.length || 0}`) : "";
  return `<div class="tabs" role="tablist">${own}${tab("ctx", "Bối cảnh", !appState.activeConvId)}${tab("draft", "Soạn trả lời", !hasCard)}</div>`;
}

// Uỷ ban đợt 4 mục 8: the manager's (or Sales') answer sits on the row the GV holds.
function answerText(reply) {
  if (!reply) return "";
  const who = reply.vai === "ql" ? `Quản lý ${reply.ai}` : reply.ai;
  const did = reply.kieu === "giu" ? "giữ yêu cầu" : reply.ghi ? "trả lời" : "trả lại";
  return `${who} ${did} ${clock(reply.luc)}${reply.ghi ? `: ${reply.ghi}` : ""}`;
}

function renderExit(task) {
  if (checklist.exit?.conv !== task.conv) return "";
  const { kind, note, err } = checklist.exit;
  const undo = isManager() && task.nho ? `<button data-undo="${escapeHtml(task.conv)}">Rút yêu cầu của ${escapeHtml(task.nho.ai)}</button>` : "";
  return `<div class="cl-exit">${undo}${(task.nho ? [...EXITS, WRONG] : EXITS).map(([key, label, hint]) => `<button data-exit-kind="${key}" aria-pressed="${kind === key}"${hint ? ` title="${hint}"` : ""}>${label}</button>`).join("")}${
    kind
      ? `<input id="exitNote" maxlength="300" placeholder="${kind === "hoi" ? "Cần hỏi gì" : "Lý do"}" value="${escapeHtml(note)}"><button class="primary-btn" id="exitSend"${checklist.busy ? " disabled" : ""}>Gửi</button>`
      : ""
  }</div>${err ? `<p class="cl-note">${escapeHtml(err)}</p>` : ""}`;
}

function renderTask(task, kind) {
  const now = Date.now();
  const [label, tone] = GROUP[task.nhom] || ["", ""];
  const detail = [answerText(task.traLoi) || null, task.ghi || null, task.nhom === "gap" && task.lydo ? task.lydo : null, kind === "done" ? null : `chờ ${formatWait(now - task.tu)}`].filter(Boolean).join(" · ");
  const work = task.nhom === "check" ? `<i class="is-check">${escapeHtml(task.loai)}</i>` : `${label ? `<i class="${tone}">${label}</i>` : ""}${escapeHtml(task.loai)}`;
  const info = `<b>${escapeHtml(task.ten)}</b><span>${pageTag(task)}${work}${detail ? ` · ${escapeHtml(detail)}` : ""}</span>`;
  if (kind === "next") return `<div class="cl-row is-next${awayClass(task)}"><span class="cl-box"></span><span class="cl-name">${info}</span></div>`;
  if (kind === "done")
    return `<div class="cl-row is-done${awayClass(task)}"><span class="cl-box" aria-label="Đã xong">✓</span>${nameCell(task, info)}<span class="cl-time">${clock(task.luc)}</span></div>`;
  const time = task.hoi
    ? `<span class="cl-time">đang hỏi ý</span>`
    : `<span class="cl-time${task.han - now <= URGENT ? " is-urgent" : ""}" style="font-variant-numeric:tabular-nums" data-han="${Number(task.han)}" title="${task.qua ? "Quá hạn, chưa có người khác trong ca" : `Hạn ${clock(task.han)}. Quá hạn thì máy chuyển ca cho người khác.`}">${formatLeft(task.han, now)}</span>`;
  return `<div class="cl-row${task.conv === appState.activeConvId ? " is-open" : ""}${awayClass(task)}"><span class="cl-box" title="Máy tự tick khi thấy đã trả lời trên Pancake"></span>
    ${nameCell(task, info)}
    ${time}
    <button class="cl-more" data-exit="${escapeHtml(task.conv)}" aria-expanded="${checklist.exit?.conv === task.conv}" aria-label="Không làm được ca này" title="Không làm được ca này">⋯</button></div>${renderExit(task)}`;
}

const PASSED = { ql: "Chuyển Quản lý", sales: "Chuyển Sales", sai: "Báo gửi sai" };
const OUTCOME = { tra: "đã trả lại", xong: "đã lo xong", giu: "giữ yêu cầu", huy: "huỷ yêu cầu" };
// Rows of mine that went past the deadline: the machine gave them straight to someone else (15/12 thầy).
// Uỷ ban đợt 4 mục 6: also what I passed to Quản lý / Sales, who took it and what came of it.
function renderPassedOn() {
  const rows = checklist.data.chuyenDi || [];
  if (!rows.length) return "";
  return `<div class="cl-head">Đã chuyển · ${rows.length}</div>${rows
    .map((row) => {
      const to = row.den ? escapeHtml(row.den) : "chờ người nhận";
      const what = row.kieu
        ? `${PASSED[row.kieu]} · ${row.ket ? escapeHtml(`${row.ket.ai} ${OUTCOME[row.ket.kq]} ${clock(row.ket.luc)}${row.ket.ghi ? `: ${row.ket.ghi}` : ""}`) : "chưa ai nhận"}`
        : `quá hạn · ${to}`;
      return `<div class="cl-row is-passed${awayClass(row)}"><span class="cl-box" aria-label="Đã chuyển">→</span>${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${escapeHtml(row.loai)} · ${what}</span>`)}<span class="cl-time">${clock(row.luc)}</span></div>`;
    })
    .join("")}`;
}

// 15/12 thầy: a request taken back while I held the row: it leaves my list, with who took it back.
function renderPulled() {
  const rows = checklist.data.rut || [];
  if (!rows.length) return "";
  return `<div class="cl-head">Đã rút yêu cầu · ${rows.length}</div>${rows
    .map((row) => `<div class="cl-row is-passed${awayClass(row)}"><span class="cl-box" aria-label="Đã rút">↩</span>${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${escapeHtml(row.loai)} · ${escapeHtml(row.ai)}</span>`)}<span class="cl-time">${clock(row.luc)}</span></div>`)
    .join("")}`;
}

// Rows a GV passed on or asked about. Manager sees all, Sales sees their own.
function renderHandedOver() {
  const rows = checklist.data?.chuyen || [];
  if (!rows.length) return "";
  return `<div class="cl-head">GV cần hỗ trợ · ${rows.length}</div>${rows
    .map((row) => {
      const answering = checklist.answer?.conv === row.conv;
      const wrong = row.kieu === "sai";
      const sentBy = wrong && row.gui ? ` (${escapeHtml(row.gui.ai)} gửi ${ASK_NAME[row.gui.viec] || ""} lúc ${clock(row.gui.luc)})` : "";
      const off = checklist.busy ? " disabled" : "";
      const actions = wrong
        ? `<button class="primary-btn" data-answer-send="giu"${off}>Giữ yêu cầu</button><button data-answer-send="huy"${off}>Huỷ yêu cầu</button>`
        : `<button class="primary-btn" data-answer-send="tra"${off}>Trả lại GV</button><button data-answer-send="xong"${off}>Đã lo xong</button>`;
      return `<div class="cl-row${awayClass(row)}">${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${escapeHtml(row.ai)} ${HANDED[row.kieu]}${sentBy}: ${escapeHtml(row.ghi)}</span>`)}<span class="cl-time">${formatWait(Date.now() - row.luc)}</span><button data-answer="${escapeHtml(row.conv)}">${answering ? "Quay lại" : "Trả lời"}</button></div>${
        answering
          ? `<div class="cl-exit"><input id="answerNote" maxlength="300" placeholder="${wrong ? "Ghi chú" : "Dặn GV"}" value="${escapeHtml(checklist.answer.note)}">${actions}</div>`
          : ""
      }`;
    })
    .join("")}`;
}

// Waiting over 3 days: the reply may have gone through Messenger, so the machine does not assign them by itself.
function renderOldRows() {
  const rows = checklist.data.lau || [];
  if (!rows.length) return "";
  const list = checklist.showOld
    ? rows.map((row) => `<div class="cl-row${awayClass(row)}">${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}chờ ${formatWait(Date.now() - row.tu)}</span>`)}</div>`).join("")
    : "";
  return `<button class="link-btn" id="oldRowsBtn" aria-expanded="${checklist.showOld}">${rows.length} ca chờ quá 3 ngày ${checklist.showOld ? "▾" : "▸"}</button>${list}`;
}

function renderEarlyStarts() {
  const rows = checklist.data.som || [];
  if (!rows.length) return "";
  const day = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(5, 10).split("-").reverse().join("/");
  const list = checklist.showEarly
    ? rows
        .map((row) => `<div class="cl-row"><span class="cl-name"><b>${escapeHtml(row.ten)}</b><span>bắt đầu ${clock(row.luc)} · ca ${clock(row.ca)}${row.luon ? " · giờ vào sớm KHÔNG cộng vào ca" : ""} · ${escapeHtml(row.ly)}${row.dong ? ` · ${escapeHtml(row.dong.ai)} đóng ca lúc ${clock(row.dong.luc)}, trả ${row.dong.tra} việc` : ""}</span></span><span class="cl-time">${day(row.luc)}</span></div>`)
        .join("")
    : "";
  return `<button class="link-btn" id="earlyBtn" aria-expanded="${!!checklist.showEarly}">${rows.length} lần bắt đầu ca sớm ${checklist.showEarly ? "▾" : "▸"}</button>${list}`;
}

const VERDICT = { giu: "giữ", huy: "huỷ" };
function renderReports() {
  const rows = checklist.data.bao || [];
  if (!rows.length) return "";
  const list = checklist.showReports
    ? rows
        .map((row) => {
          const verdict = row.quyet ? `${escapeHtml(row.quyet.ai)} ${VERDICT[row.quyet.kq]}` : "chờ Quản lý";
          const why = `${row.ghi}${row.quyet?.ghi ? ` · ${row.quyet.ghi}` : ""}`;
          return `<div class="cl-row${awayClass(row)}">${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${escapeHtml(row.gui)} gửi ${ASK_NAME[row.viec] || ""} ${clock(row.guiLuc)} · ${escapeHtml(row.bao)} báo ${clock(row.luc)} · ${verdict}</span>`)}<span class="cl-time" title="${escapeHtml(why)}">${new Date(row.luc + 7 * 3600e3).toISOString().slice(8, 10)}/${new Date(row.luc + 7 * 3600e3).toISOString().slice(5, 7)}</span></div>`;
        })
        .join("")
    : "";
  return `<button class="link-btn" id="reportsBtn" aria-expanded="${!!checklist.showReports}">${rows.length} ca báo gửi sai ${checklist.showReports ? "▾" : "▸"}</button>${list}`;
}

function renderManagerBar() {
  const data = checklist.data;
  if (!isManager()) return "";
  const gone = checklist.viewGv && !(data.gvs || []).some((gv) => gv.id === checklist.viewGv);
  const goneOption = gone ? `<option value="" selected>${escapeHtml(checklist.viewGvName || "GV")} đã hết ca</option>` : "";
  const options = data.gvs?.length
    ? `<select id="checklistGv" aria-label="Xem checklist của">${goneOption}${data.gvs.map((gv) => `<option value="${escapeHtml(gv.id)}"${gv.id === data.ca?.id ? " selected" : ""}>${escapeHtml(gv.ten)}</option>`).join("")}</select>`
    : `<span class="muted">Chưa có GV trong ca</span>`;
  const reading = data.doc ? ` title="${data.doc} ca đang đọc"` : "";
  return `<div class="cl-manager">${options}<span class="muted"${reading}>${data.cho} ca chờ giao</span><button id="checklistPause">${data.dung ? "Giao lại" : "Tạm dừng giao"}</button></div>${renderOldRows()}${renderReports()}${renderEarlyStarts()}`;
}

function renderLostExit(giu) {
  const exit = checklist.exit;
  if (!exit?.err || !exit.row || giu.some((row) => row.conv === exit.conv)) return "";
  const row = exit.row;
  return `<div class="cl-row is-passed${awayClass(row)}"><span class="cl-box"></span>${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${escapeHtml(row.loai)}</span>`)}<button class="cl-more" data-exit="${escapeHtml(row.conv)}" aria-expanded="true" aria-label="Đóng" title="Đóng">⋯</button></div>${renderExit(row)}`;
}

// 16/12 thầy: countdown to the shift and "Bắt đầu ca ngay" with a required reason; up to 6 hours early, more than
// 45 minutes asks first: "Gửi Quản lý duyệt" (extra registered hours) or "Bắt đầu luôn" (early time not added).
// 16/12 11:45 thầy: "giao diện lõ quá … Kể cả ngôn ngữ" ⇒ one tight block in the size and spacing of the other blocks,
// no "bạn", one main button at most, and the reason box goes red like a required Google Form field.
// panel.css belongs to TRUNG ƯƠNG, so the few layout touches live inline here.
const EARLY = {
  line: "margin:2px 0 0;font-size:12px;color:#3d434b",
  fyi: "margin:2px 0 0;font-size:11.5px;color:#7a828c",
  // 16/12 14:17 thầy: the "Bắt đầu luôn" note in red (the button's own red, panel.css .danger-btn), a little lower
  warn: "margin:9px 0 0;font-size:11.5px;color:#a32d2d",
  row: "align-items:flex-start;padding:6px 0 4px",
  main: "width:auto;min-height:28px;flex:none",
  bad: "border-color:#c0392b;background:#fdf0ee",
  err: "margin:3px 0 0;font-size:11.5px",
};
const NOTE_PLACEHOLDER = "Lý do vào sớm";
// 16/12 12:32 thầy: "Bắt đầu luôn" thì KHÔNG cộng vào ca chứ ko phải là "chưa"
// 16/12 14:17 thầy: "sửa chỗ này lại thành *Lưu ý: Chọn [Bắt đầu luôn]: giờ vào sớm sẽ KHÔNG được cộng vào ca (và chữ
// màu đỏ) - cho cách xuống dưới chút xíu, hơi sát các buttons"
// Uỷ ban 16/12: at 360–421px the last word fell alone onto a second line ⇒ the closing phrase stays in one piece.
const FYI_ALWAYS = '*Lưu ý: Chọn [Bắt đầu luôn]: giờ vào sớm sẽ <span style="white-space:nowrap">KHÔNG được cộng vào ca</span>';

// 16/12 12:32 thầy: "nên nêu rõ luôn số giờ làm đc cộng thêm mà cần quản lý duyệt … ko cần nêu thông tin 45p".
// Same rounding as the Đăng ký ca web (ca_truc.o_them): the press time rounds to the nearest hour at :30
// (12:20 → 12:00, 12:30 → 13:00), the shift start rounds up, and Đăng ký ca has no hours from 03:00 to 08:00.
const HOUR = 3600e3;
const hourVN = (ms) => new Date(ms + 7 * HOUR).getUTCHours();
export function extraHours(start, now = Date.now()) {
  const floor = (ms) => Math.floor((ms + 7 * HOUR) / HOUR) * HOUR - 7 * HOUR;
  const den = floor(start) < start ? floor(start) + HOUR : floor(start);
  const tu = floor(now) + (now - floor(now) >= HOUR / 2 ? HOUR : 0);
  let h = den - HOUR;
  while (h >= tu && !(hourVN(h) >= 3 && hourVN(h) < 8)) h -= HOUR;
  return { tu: h + HOUR, den, gio: Math.max(0, (den - h - HOUR) / HOUR) };
}
const extraText = (start, now = Date.now()) => {
  const x = extraHours(start, now);
  return `Cộng thêm ${x.gio} giờ (${clock(x.tu)}–${clock(x.den)}), cần Quản lý duyệt`;
};

function noteField() {
  const bad = checklist.startErr;
  return `<div style="flex:1 1 180px;min-width:0"><input id="startNote" maxlength="300" placeholder="${NOTE_PLACEHOLDER}" value="${escapeHtml(checklist.startNote)}" style="width:100%${bad ? `;${EARLY.bad}` : ""}"${bad ? ' aria-invalid="true" aria-describedby="startNoteErr"' : ""}>${bad ? `<p class="error-text" id="startNoteErr" style="${EARLY.err}">Cần ghi lý do</p>` : ""}</div>`;
}

// 16/12 14:27 thầy: "ông luon cho đếm ngược tới thời điểm vào ca tiếp tới" ⇒ no shift left today: count down to the next
// registered one (caToi, any later day), no button; starting early stays within the shift's own day and 6 hours.
// caToi undefined = the web does not send the next shifts yet ⇒ the old plain line, never "chưa đăng ký" by mistake.
const startHead = (tu) => `<div class="cl-head">Vào ca ${startAt(tu)} · còn <span style="font-variant-numeric:tabular-nums" data-han="${Number(tu)}" data-vao="1">${formatLeft(tu)}</span></div>`;
function renderOffShift(next, later) {
  if (!next && later) {
    startCountdown();
    return startHead(later.tu);
  }
  if (!next) return `<p style="${EARLY.line};padding:4px 0">${later === null ? "Đang ngoài ca · chưa đăng ký ca tới" : "Đang ngoài ca"}</p>`;
  startCountdown();
  const head = startHead(next.tu);
  if (Date.now() < next.tuSom) return head;
  const off = checklist.busy ? " disabled" : "";
  const xin = next.xin;
  const hours = xin ? `${clock(xin.tu)}–${clock(xin.den)}` : "";
  const waiting = xin?.tt === "cho";
  const status =
    waiting ? `<p style="${EARLY.line}">Chờ Quản lý duyệt thêm giờ ${hours}</p>`
    : xin?.tt === "no" ? `<p class="cl-note">${escapeHtml(xin.ai)} không duyệt thêm giờ ${hours}${xin.ly ? ` · ${escapeHtml(xin.ly)}` : ""}</p>`
    : xin?.tt === "ok" ? `<p style="${EARLY.line}">${escapeHtml(xin.ai)} đã duyệt thêm giờ ${hours}</p>`
    : "";
  const early = Date.now() < next.hoiTu && xin?.tt !== "ok";
  const fyi = `<p style="${EARLY.warn}">${FYI_ALWAYS}</p>`;
  // 16/12 12:10 thầy: "Bắt đầu luôn" is red, "kiểu một cái nghiêm trọng, và có xác nhận thêm 1 bước nữa" ⇒ one more step in place.
  const always = `<button class="primary-btn danger-btn" id="startAlways" style="${EARLY.main}"${off}>Bắt đầu luôn</button>`;
  if (checklist.startWait)
    return `${head}${status}<div class="cl-ask" style="padding:6px 0 0"><div class="countdown-ring-row" id="startRing" title="Bấm Hoàn tác nếu muốn dừng">${renderCountdownRing(checklist.startWait.endsAt, START_SECONDS)}</div><span>Bắt đầu luôn</span><button class="primary-btn danger-btn" id="startUndo" style="${EARLY.main}">Hoàn tác</button></div>`;
  if (early && checklist.confirmAlways)
    return `${head}${status}<div class="cl-exit" style="${EARLY.row}">${noteField()}</div>
      <p style="${EARLY.line}">Vào ca ngay, giờ vào sớm KHÔNG cộng vào ca.</p>
      <div class="cl-ask" style="padding:6px 0 0"><button class="primary-btn danger-btn" id="startAlwaysYes" style="${EARLY.main}"${off}>Xác nhận bắt đầu</button><button class="link-btn" id="startAlwaysBack">Quay lại</button></div>`;
  // UBKT 16/12: from 45 minutes before the shift no approval is needed, so "Bắt đầu ca ngay" comes back even while a request waits.
  if (early && waiting)
    return `${head}${status}<div class="cl-exit" style="${EARLY.row}">${noteField()}${always}</div>${fyi}`;
  // no registered hour before the shift to add (03:00–08:00): nothing to send for approval, only "Bắt đầu luôn"
  const canAdd = extraHours(next.tu).gio > 0;
  if (early && checklist.confirmEarly)
    return `${head}${status}<div class="cl-exit" style="${EARLY.row}">${noteField()}</div>
      ${canAdd ? `<p style="${EARLY.line}" data-them="${Number(next.tu)}">${extraText(next.tu)}</p>` : ""}
      <div class="cl-ask" style="padding:6px 0 0">${canAdd ? `<button class="primary-btn" id="askHours" style="${EARLY.main}"${off}>Gửi Quản lý duyệt</button>` : ""}${always}<button class="link-btn" id="startBack">Quay lại</button></div>${fyi}`;
  return `${head}${status}<div class="cl-exit" style="${EARLY.row}">${noteField()}<button class="primary-btn" id="startNow" style="${EARLY.main}"${off}>Bắt đầu ca ngay</button></div>`;
}

// 16/12 thầy: "Đóng ca lập tức" while in a shift started early, until the registered start. A hidden clock on the
// registered start asks the server again then, and the button is gone.
function renderCloseEarly(ca) {
  if (!ca.dongDuoc || Date.now() >= ca.tu) return "";
  const clockAt = `<span hidden data-han="${Number(ca.tu)}" data-vao="1"></span>`;
  if (checklist.closeWait)
    return `<div class="cl-ask" style="padding:6px 0 0">${clockAt}<div class="countdown-ring-row" id="closeRing" title="Bấm Hoàn tác nếu muốn dừng">${renderCountdownRing(checklist.closeWait.endsAt, START_SECONDS)}</div><span>Đóng ca</span><button class="primary-btn danger-btn" id="closeUndo" style="${EARLY.main}">Hoàn tác</button></div>`;
  if (checklist.confirmClose)
    return `<p style="${EARLY.line};padding-top:4px">Đóng ca sớm: việc đang giữ chuyển cho GV khác.</p>
      <div class="cl-ask" style="padding:6px 0 0">${clockAt}<button class="primary-btn danger-btn" id="closeYes" style="${EARLY.main}"${checklist.busy ? " disabled" : ""}>Xác nhận đóng ca</button><button class="link-btn" id="closeBack">Quay lại</button></div>`;
  return `<div class="cl-ask" style="padding:6px 0 0">${clockAt}<button class="primary-btn danger-btn" id="closeNow" style="${EARLY.main}"${checklist.busy ? " disabled" : ""}>Đóng ca lập tức</button></div>`;
}

export function renderChecklist() {
  const data = checklist.data;
  const notices = [
    data.thu ? "Chạy thử, chưa giao GV." : "",
    data.dung ? `${data.dung.ai} tạm dừng giao từ ${clock(data.dung.luc)}.` : "",
    data.cu ? "Chưa đọc được Pancake, tạm dừng giao." : "",
    data.loi ? `${data.loi}, tạm dừng giao.` : "",
    checklist.error,
    checklist.msg,
  ].filter(Boolean);
  const head = `${notices.map((text) => `<p class="cl-note">${escapeHtml(text)}</p>`).join("")}${renderManagerBar()}${renderHandedOver()}`;
  if (!data.ca) return `<div class="cl">${head}${isManager() ? "" : renderOffShift(data.sap, data.caToi)}</div>`;
  const { ca, giu, ke, xong } = data;
  const share = ca.dich ? Math.min(100, (ca.wu / ca.dich) * 100) : 0;
  const late = ca.tre ? `<p class="note-text">Vào ca trễ ${ca.tre} phút · ca tới ${clock(ca.den)}</p>`
    : ca.batDau && ca.batDau < ca.tu ? `<p style="${EARLY.fyi};padding-top:4px">Vào sớm từ ${clock(ca.batDau)}</p>${renderCloseEarly(ca)}` : "";
  startCountdown();
  return `<div class="cl">${head}
    <div class="cl-shift"><b>Ca ${clock(ca.tu)} – ${clock(ca.den)}</b><span>${decimal(ca.wu)} / ${ca.dich} WU</span></div>
    <div class="cl-bar" role="progressbar" aria-valuenow="${Math.round(share)}" aria-valuemin="0" aria-valuemax="100" aria-label="Khẩu phần ca"><i style="width:${share}%"></i></div>${late}
    ${renderLostExit(giu)}
    ${giu.length ? `<div class="cl-head">Đang giữ</div>${giu.map((task) => renderTask(task, "now")).join("")}` : ""}
    ${ke.length ? `<div class="cl-head">Kế tiếp</div>${ke.map((task) => renderTask(task, "next")).join("")}` : ""}
    ${renderPassedOn()}
    ${renderPulled()}
    ${xong.length ? `<div class="cl-head">Đã xong · ${xong.length}</div>${xong.map((task) => renderTask(task, "done")).join("")}` : ""}</div>`;
}

// On Bối cảnh / Soạn trả lời: the open conversation belongs to somebody else right now.
export function renderHolderNotice() {
  const open = checklist.data?.moi;
  if (!hasChecklist() || checklist.data.thu || open?.tt !== "giu" || open.id === appState.user?.id) return "";
  if (open.conv && open.conv !== openConv()) return ""; // a notice for the conversation that was open before
  return `<p class="cl-note" id="holderNotice"><b>${escapeHtml(open.ten)}</b> đang giữ ca này, hạn ${clock(open.han)}.</p>`;
}

const rowOf = (conv) => {
  const data = checklist.data || {};
  return [...(data.giu || []), ...(data.xong || []), ...(data.chuyen || []), ...(data.lau || []), ...(data.chuyenDi || []), ...(data.rut || []), ...(data.bao || [])].find((row) => row.conv === conv);
};

function bindRows() {
  onPanelClick("[data-open-task]", (button) => {
    const row = rowOf(button.dataset.openTask);
    if (row) openTask(row);
  });
  onPanelClick("[data-open-away]", (button) => openAway(rowOf(button.dataset.openAway)));
  onPanelClick("[data-undo]", (button) => submitUndo(button.dataset.undo));
  onPanelClick("[data-answer]", (button) => {
    checklist.answer = checklist.answer?.conv === button.dataset.answer ? null : { conv: button.dataset.answer, note: "" };
    checklist.redraw();
    queryPanel("#answerNote")?.focus();
  });
  onPanelClick("[data-answer-send]", (button) => submitAnswer(button.dataset.answerSend));
  const note = queryPanel("#answerNote");
  if (note) note.oninput = () => checklist.answer && (checklist.answer.note = note.value);
}

export function bindChecklist() {
  bindRows();
  onPanelClick("[data-exit]", (button) => {
    checklist.exit = checklist.exit?.conv === button.dataset.exit ? null : { conv: button.dataset.exit, kind: null, note: "", row: rowOf(button.dataset.exit) };
    checklist.msg = "";
    requestRender();
  });
  onPanelClick("[data-exit-kind]", (button) => {
    checklist.exit.kind = button.dataset.exitKind;
    requestRender();
    queryPanel("#exitNote")?.focus();
  });
  const note = queryPanel("#exitNote");
  if (note) {
    note.oninput = () => checklist.exit && (checklist.exit.note = note.value);
    note.onkeydown = (event) => {
      // 16/12 12:36: never return a value here. An on… handler that returns false cancels the key, so every key but Enter
      // (Backspace, arrows, letters typed without the Vietnamese IME) was swallowed; only IME letters got through.
      if (event.key === "Enter" && !event.isComposing) submitExit();
    };
  }
  onPanelClick("#exitSend", () => submitExit());
  onPanelClick("#checklistPause", () => setPaused(!checklist.data.dung));
  onPanelClick("#oldRowsBtn", () => {
    checklist.showOld = !checklist.showOld;
    requestRender();
  });
  onPanelClick("#reportsBtn", () => {
    checklist.showReports = !checklist.showReports;
    requestRender();
  });
  const startNote = queryPanel("#startNote");
  if (startNote) {
    // a required field like Google Form: red after a press with no reason, the red goes as soon as something is typed
    // (in place: nothing is redrawn under the hands)
    startNote.oninput = () => {
      checklist.startNote = startNote.value;
      if (!checklist.startErr) return;
      checklist.startErr = false;
      startNote.removeAttribute("aria-invalid");
      startNote.removeAttribute("aria-describedby");
      startNote.style.borderColor = startNote.style.background = "";
      queryPanel("#startNoteErr")?.remove();
    };
    if (checklist.focusNote) {
      checklist.focusNote = false;
      startNote.focus();
    }
    startNote.onkeydown = (event) => {
      // 16/12 12:36: never return a value here. An on… handler that returns false cancels the key, so every key but Enter
      // (Backspace, arrows, letters typed without the Vietnamese IME) was swallowed; only IME letters got through.
      if (event.key === "Enter" && !event.isComposing) {
        // Uỷ ban 16/12: Enter showed the next step 1.5 s late (the typing guard waits while the field still has focus),
        // a press on the button at once ⇒ leave the field first, like the press does. A missing reason focuses it again.
        startNote.blur();
        submitStart();
      }
    };
  }
  onPanelClick("#startNow", () => submitStart());
  onPanelClick("#startAlways", () => askAlways());
  onPanelClick("#startAlwaysYes", () => confirmAlways());
  onPanelClick("#closeNow", () => askClose());
  onPanelClick("#closeYes", () => confirmClose());
  onPanelClick("#closeBack", () => {
    checklist.confirmClose = false;
    requestRender();
  });
  const closeUndo = queryPanel("#closeUndo");
  if (closeUndo)
    closeUndo.onpointerdown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (cancelCloseWait()) requestRender();
    };
  onPanelClick("#closeUndo", () => cancelCloseWait() && requestRender());
  // Hoàn tác on press-down, like "Gửi yêu cầu cho GV": holding it past the 10 seconds never starts the shift
  const startUndo = queryPanel("#startUndo");
  if (startUndo)
    startUndo.onpointerdown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (cancelStartWait()) requestRender();
    };
  onPanelClick("#startUndo", () => cancelStartWait() && requestRender());
  onPanelClick("#startAlwaysBack", () => {
    checklist.confirmAlways = false; // the reason typed stays
    requestRender();
  });
  onPanelClick("#askHours", () => submitAskHours());
  onPanelClick("#startBack", () => {
    checklist.confirmEarly = false;
    requestRender();
  });
  onPanelClick("#earlyBtn", () => {
    checklist.showEarly = !checklist.showEarly;
    requestRender();
  });
  const select = queryPanel("#checklistGv");
  if (select) select.onchange = () => viewGv(select.value, select.selectedOptions?.[0]?.textContent || "");
}

// Tab clicks of the teacher panel. `showTab` switches the conversation's own tab.
export function bindTeacherTabs(showTab) {
  onPanelClick("[data-tab]", (button) => {
    if (button.dataset.tab === "list") return openChecklist();
    closeChecklist();
    showTab(button.dataset.tab);
  });
}

// ---- Sales and CSKH: hand a conversation to the GV on shift
export const renderAskGv = () => `<div id="askGv">${askGvHtml()}</div>`;

/** 15/12 thầy: "có lưu lại ai gửi request ko? … cần có nút hoàn tác … nêu rõ cái này đc phân bổ cho GV nào".
 *  15/12 21:55: "thể hiện đang giao cho GV nào và hoàn thành trong bao lâu" ⇒ GV name + live countdown to the deadline,
 *  "đã xong" when done, and while nobody holds it: why, and whom it waits for until what time. */
export function renderAskStatus(open = checklist.data?.moi) {
  if (!open?.nho || !open.conv || open.conv !== openConv()) return "";
  const what = ASK_NAME[open.nho.viec] || ASK_NAME.gap;
  const waitFor = open.cho
    ? ` · <b>${escapeHtml(open.cho.ai)}</b> ${open.cho.kieu === "ranh" ? "rảnh chậm nhất" : "vào ca lúc"} ${clock(open.cho.luc)}`
    : "";
  const said = (ghi) => (ghi ? `: ${escapeHtml(ghi)}` : "");
  const who = (name) => `<b>${escapeHtml(name || "GV")}</b>`;
  const done = open.xong;
  // Uỷ ban G1–G3: who decided, when, and the manager's words if any
  const kept = open.giuLai ? `Quản lý ${who(open.giuLai.ai)} giữ yêu cầu ${clock(open.giuLai.luc)}${said(open.giuLai.ghi)} · ` : "";
  const where = done
    ? done.kieu === "huy"
      ? `Quản lý ${who(done.ten)} huỷ yêu cầu ${clock(done.luc)}${said(done.ghi)}`
      : done.kieu === "khong"
        ? `${who(done.ten)}: không cần trả lời ${clock(done.luc)}${said(done.ghi)}`
        : done.kieu === "xong" && open.tt === "khong"
          ? `${who(done.ten)} đã lo xong ${clock(done.luc)}${said(done.ghi)}`
          : `${who(done.ten)} đã xong lúc ${clock(done.luc)}`
    : open.sai
      ? `GV ${who(open.sai.ai)} báo gửi sai ${clock(open.sai.luc)} · chờ Quản lý quyết`
      : open.tt === "giu"
      ? `giao cho <b>${escapeHtml(open.ten)}</b> · còn <span style="font-variant-numeric:tabular-nums" data-han="${Number(open.han)}">${formatLeft(open.han)}</span>${open.qua ? ` <span title="Chưa có người khác trong ca">(chưa có người khác)</span>` : ""}`
      : `chờ GV nhận${open.ly ? `: ${escapeHtml(open.ly)}` : ""}${waitFor}`;
  const undo = open.coRut && !open.xong ? ` <button class="link-btn" id="askUndo" data-conv="${escapeHtml(open.conv)}"${checklist.busy ? " disabled" : ""}>Hoàn tác</button>` : "";
  return `<p class="cl-asked">${escapeHtml(open.nho.ai)} gửi ${what} lúc ${clock(open.nho.luc)} · ${kept}${where}${undo}</p>`;
}

const ringHtml = (pending) =>
  `<div class="countdown-ring-row" id="askRing" title="Bấm Hoàn tác nếu muốn dừng">${renderCountdownRing(pending.endsAt, ASK_SECONDS)}</div>`;
checklist.tickClose = (wait) => {
  const ring = queryPanel("#closeRing");
  if (ring) ring.innerHTML = renderCountdownRing(wait.endsAt, START_SECONDS);
};
checklist.tickStart = (wait) => {
  const ring = queryPanel("#startRing");
  if (ring) ring.innerHTML = renderCountdownRing(wait.endsAt, START_SECONDS);
};
checklist.tickAsk = (pending) => {
  const ring = queryPanel("#askRing");
  if (ring) ring.innerHTML = renderCountdownRing(pending.endsAt, ASK_SECONDS);
};

function askGvHtml() {
  if (!hasChecklist() || !["sales", "cskh"].includes(getPanelMode())) return "";
  const conv = openConv();
  // 4: a form opened for another conversation closes on the first draw after the switch
  if (checklist.ask && checklist.ask.conv !== conv) checklist.ask = null;
  const moi = conv && checklist.data.moi?.conv === conv ? checklist.data.moi : null; // 1: never a line of the previous customer
  const status = moi ? renderAskStatus(moi) : "";
  const holder = !status && moi?.tt === "giu" ? `<span class="muted">${escapeHtml(moi.ten)} đang giữ</span>` : "";
  const pending = checklist.pending?.conv === conv ? checklist.pending : null;
  // 15/12 21:55 thầy: one block "Gửi yêu cầu cho GV" with "Check trình độ | Phản hồi gấp". CSKH has no say on level checks.
  const sales = getPanelMode() === "sales";
  const asked = moi?.nhoCheck;
  const off = checklist.busy || checklist.pending ? " disabled" : "";
  const form = !conv
    ? ""
    : pending
      ? `<div class="cl-ask">${ringHtml(pending)}<span>${ASK_NAME[pending.kind]}</span><button class="primary-btn danger-btn" id="askCancelSend">Hoàn tác</button></div>`
      : checklist.ask
        ? `<div class="cl-exit"><input id="askNote" maxlength="300" placeholder="Dặn GV" value="${escapeHtml(checklist.ask.note)}"><button class="primary-btn" id="askSend"${off}>Gửi</button><button class="link-btn" id="askCancel">Quay lại</button></div>`
        : `<div class="cl-ask">${sales && !asked ? `<button data-ask="check"${off}>Check trình độ</button>` : ""}<button data-ask="gap"${off}>Phản hồi gấp</button>${holder}</div>`;
  const head = conv ? `<div class="cl-head">Gửi yêu cầu cho GV</div>` : "";
  const note = checklist.msg ? `<p class="cl-note">${escapeHtml(checklist.msg)}</p>` : "";
  const handed = sales ? renderHandedOver() : "";
  return form || note || status || handed ? `<div class="cl">${head}${form}${note}${status}${handed}</div>` : "";
}

let getName = () => "";
// A whole-panel redraw would wipe what Sales is typing in the hand-over form ⇒ redraw this block only.
checklist.redraw = () => {
  const box = getPanelMode() === "gv" ? null : queryPanel("#askGv");
  if (!box) return requestRender();
  box.innerHTML = askGvHtml();
  bindAskGv(getName);
};

export function bindAskGv(getStudentName = () => "") {
  getName = getStudentName;
  bindRows();
  onPanelClick("[data-ask]", (button) => {
    if (button.dataset.ask === "check") return startAsk("check", "", getStudentName());
    checklist.ask = { conv: openConv(), kind: "gap", note: "" };
    checklist.msg = "";
    checklist.redraw();
    queryPanel("#askNote")?.focus();
  });
  onPanelClick("#askUndo", (button) => submitUndo(button.dataset.conv));
  onPanelClick("#askCancel", () => {
    checklist.ask = null;
    checklist.redraw();
  });
  const note = queryPanel("#askNote");
  if (note) {
    note.oninput = () => checklist.ask && (checklist.ask.note = note.value);
    note.onkeydown = (event) => {
      // 16/12 12:36: never return a value here. An on… handler that returns false cancels the key, so every key but Enter
      // (Backspace, arrows, letters typed without the Vietnamese IME) was swallowed; only IME letters got through.
      if (event.key === "Enter" && !event.isComposing) sendGap();
    };
  }
  onPanelClick("#askSend", () => sendGap());
  // Undo already on press-down (the safe side): a redraw before the release can no longer let the request through.
  const undo = queryPanel("#askCancelSend");
  if (undo)
    undo.onpointerdown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (cancelAsk()) checklist.redraw();
    };
  onPanelClick("#askCancelSend", () => cancelAsk() && checklist.redraw());
  if (queryPanel("[data-han]")) startCountdown();

  function sendGap() {
    const ask = checklist.ask;
    if (!ask || ask.conv !== openConv()) {
      checklist.ask = null;
      return checklist.redraw();
    }
    startAsk("gap", ask.note, getStudentName(), ask.conv);
  }
}
