// Draws the GV shift checklist, the "someone else is on this" notice, and the Sales / CSKH side (Nhờ GV, rows handed over).

import { appState, getPanelMode, isManager, onPanelClick, queryPanel, queryPanelAll, requestRender } from "../shared/app-state.js";
import { renderCountdownRing } from "../shared/countdown-ring.js";
import { formatDisplayIso } from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import { rememberTyping } from "../shared/typing-guard.js";
import { getActiveConversationId, getActiveCustomerName, getActiveZaloConversationId } from "../shared/pancake-dom.js";
import {
  ASK_SECONDS,
  askExitConfirm,
  cancelAsk,
  cancelAskSales,
  cancelExitCountdown,
  checklist,
  closeChecklist,
  hasChecklist,
  isFollowingConv,
  openAway,
  openConv,
  openChecklist,
  openTask,
  setPaused,
  setSalesTab,
  startAsk,
  startAskSales,
  noteError,
  startExitCountdown,
  submitDoneSales,
  startReplySales,
  cancelReplySales,
  startUnfollow,
  cancelUnfollow,
  submitFollow,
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
  cancelAnswer,
  submitExit,
  submitUndo,
  submitUndoSales,
  viewGv,
} from "./checklist-store.js";
import { registerUndoSource } from "./undo-bar.js";

// Tier labels of the 15/12 frame (server/khung-phan-cong.mjs). Check, chatter and reservation rows show their work name only.
const GROUP = { "dong-hanh": ["Đồng hành", "is-mine"], cua: ["Học viên phụ trách", "is-mine"], gap: ["Gấp", "is-urgent"], check: ["", "is-check"], ton: ["Tồn", "is-late"] };
const EXITS = [
  ["hotro", "Yêu cầu hỗ trợ"],
  ["khong", "Bỏ qua"],
];
// 15/12 & 17/12 thầy: "Báo cáo" chỉ hiện ở ca do Sales / CSKH gửi sang; bấm vào xác nhận lại rõ + đếm ngược 10 giây Hoàn tác; kết quả trả về bảng theo dõi của Sales.
const WRONG = ["sai", "Báo cáo", "Báo ca này gửi sai việc hoặc không đúng thẩm quyền. Kết quả trả về cho Sales và Quản lý."];
const HANDED = { hoi: "hỏi ý", ql: "chuyển Quản lý", sales: "chuyển Sales", sai: "báo cáo gửi sai" };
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
  let zalo = null, conv = appState.activeConvId || "", listRow = "";
  try {
    zalo = getActiveZaloConversationId();
    conv ||= getActiveConversationId() || "";
    listRow = globalThis.document?.querySelector?.(".conversation-list-item")?.closest?.("div[id]")?.id || "";
  } catch {} // no Pancake page around (tests)
  if (zalo || segment.startsWith("pzl_") || (ids.ZALO && segment === ids.ZALO)) return "ZALO";
  const hint = conv || listRow;
  if (ids.NHO && (segment === ids.NHO || hint.startsWith(`${ids.NHO}_`))) return "NHO";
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
// BÍ THƯ 19/12: "quá hạn" from one day on drops the seconds: "quá hạn 2 ngày 03 giờ". The countdown before the deadline keeps them.
const overdueText = (seconds) => {
  if (seconds < 86400) return clockText(seconds);
  const d = Math.floor(seconds / 86400), h = Math.floor((seconds % 86400) / 3600);
  return `${d} ngày ${String(h).padStart(2, "0")} giờ`;
};
export function formatLeft(deadline, now = Date.now()) {
  const left = Math.ceil((deadline - now) / 1000);
  return left > 0 ? clockText(left) : `quá hạn ${overdueText(Math.floor((now - deadline) / 1000))}`;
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
  const cols = hasChecklist() ? 3 : 2;
  const tab = (key, label, disabled = false) =>
    `<button role="tab" data-tab="${key}" aria-selected="${activeTab === key}"${disabled ? " disabled" : ""} style="flex:none;width:100%;min-width:0;display:flex;align-items:center;justify-content:center;text-align:center;font-size:11.5px;padding:0 3px">${label}</button>`;
  const own = hasChecklist() ? tab("list", `Checklist · ${checklist.data.giu?.length || 0}`) : "";
  return `<div class="tabs" role="tablist" style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr))">${own}${tab("ctx", "Bối cảnh", !appState.activeConvId)}${tab("draft", "Soạn trả lời", !hasCard)}</div>`;
}

// Uỷ ban đợt 4 mục 8: the manager's (or Sales') answer sits on the row the GV holds.
function answerText(reply) {
  if (!reply) return "";
  const who = reply.vai === "ql" ? `Quản lý ${reply.ai}` : reply.vai === "sales" ? `Sales ${reply.ai}` : reply.ai;
  const did = reply.kieu === "giu" ? "giữ yêu cầu" : reply.ghi ? "trả lời" : "trả lại";
  return `${who} ${did} ${clock(reply.luc)}${reply.ghi ? `: ${reply.ghi}` : ""}`;
}

const EXIT_CONFIRM_LABEL = { hotro: "Xác nhận gửi hỗ trợ", khong: "Xác nhận bỏ qua", sai: "Xác nhận báo cáo" };
const EXIT_WAIT_LABEL = { hotro: "Đang gửi hỗ trợ", khong: "Đang bỏ qua ca", sai: "Đang gửi báo cáo" };
function renderExit(task) {
  if (checklist.exitWait?.conv === task.conv) {
    const wait = checklist.exitWait;
    const label = wait.kind === "hotro" && wait.gvName ? `Gửi hỗ trợ sang ${wait.gvName}` : EXIT_WAIT_LABEL[wait.kind] || "Đang gửi";
    return `<div class="cl-ask" style="padding:6px 0"><div class="countdown-ring-row" id="exitRing" title="Bấm Hoàn tác nếu muốn dừng">${renderCountdownRing(wait.endsAt, ASK_SECONDS)}</div><span>${escapeHtml(label)}</span><button class="primary-btn danger-btn" style="${ASK_BTN.base}" id="exitUndo">Hoàn tác</button></div>`;
  }
  if (checklist.exit?.conv !== task.conv) return "";
  const { kind, note, gvId, gvName, step, err } = checklist.exit;
  const undo = isManager() && task.nho ? `<button data-undo="${escapeHtml(task.conv)}">Rút yêu cầu của ${escapeHtml(task.nho.ai)}</button>` : "";
  const buttons = (task.nho ? [...EXITS, WRONG] : EXITS)
    .map(([key, label, hint]) => {
      const style = key === "sai" && kind !== key ? ' style="border-color:#e5b4b4;color:#a32d2d"' : "";
      return `<button data-exit-kind="${key}" aria-pressed="${kind === key}"${hint ? ` title="${hint}"` : ""}${style}>${label}</button>`;
    })
    .join("");
  if (step === "confirm" && kind) {
    const askLine =
      kind === "hotro"
        ? `Xác nhận gửi hỗ trợ sang <b>${escapeHtml(gvName || "GV")}</b>? Ca sẽ hiện ở danh sách của ${escapeHtml(gvName || "GV")}, đồng hồ bên này vẫn tiếp tục chạy.`
        : kind === "sai"
          ? `Xác nhận <b>báo cáo</b> ca này do ${escapeHtml(task.nho?.ai || "Sales")} gửi sai việc hoặc không đúng thẩm quyền? Kết quả sẽ trả về bảng theo dõi của Sales và chuyển Quản lý xem xét.`
          : `Xác nhận <b>bỏ qua</b> ca <b>${escapeHtml(task.ten)}</b>? Ca sẽ rời danh sách Đang giữ và không tính WU.`;
    const danger = kind === "khong" || kind === "sai" ? " danger-btn" : "";
    return `<div class="cl-exit" style="flex-direction:column;align-items:stretch;gap:6px"><p style="margin:0;font-size:12px;color:#1f2328">${askLine}</p><p style="margin:0;font-size:12px;color:#5f6670">Lý do: ${escapeHtml(note)}</p><div class="cl-ask" style="padding:2px 0 0"><button class="primary-btn${danger}" style="${ASK_BTN.base}" id="exitConfirmYes"${checklist.busy ? " disabled" : ""}>${EXIT_CONFIRM_LABEL[kind] || "Xác nhận"}</button><button class="link-btn" id="exitConfirmBack">Quay lại</button></div></div>${err ? `<p class="cl-note">${escapeHtml(err)}</p>` : ""}`;
  }
  let body = "";
  if (kind === "hotro") {
    const peers = task.hoTroDuoc || [];
    if (!peers.length) {
      body = `<p class="muted" style="margin:2px 0 0;font-size:12px;width:100%">Hiện chưa có GV nào khác đủ thời gian trong ca để hỗ trợ. Nếu cần Quản lý, vui lòng báo qua nhóm Zalo.</p>`;
    } else {
      const options = `<option value="">— Chọn GV hỗ trợ —</option>${peers
        .map((g) => `<option value="${escapeHtml(g.id)}"${gvId === g.id ? " selected" : ""}>${escapeHtml(g.ten)} (đến ${clock(g.den)})</option>`)
        .join("")}`;
      body = `<p class="muted" style="margin:2px 0 0;font-size:11.5px;width:100%">Đẩy sang danh sách GV được chọn như yêu cầu gấp; đồng hồ bên này vẫn tiếp tục chạy. Cần Quản lý thì báo qua nhóm Zalo.</p><select id="exitGv" style="width:100%">${options}</select><input id="exitNote" maxlength="300" placeholder="Cần hỗ trợ gì (bắt buộc)" value="${escapeHtml(note)}"><button class="primary-btn" style="${ASK_BTN.base}" id="exitSend"${checklist.busy ? " disabled" : ""}>Tiếp tục</button>`;
    }
  } else if (kind === "khong") {
    body = `<p class="muted" style="margin:2px 0 0;font-size:11.5px;width:100%">Đóng ca này, không tính WU · lưu lý do cho Quản lý.</p><input id="exitNote" maxlength="300" placeholder="Lý do bỏ qua (bắt buộc)" value="${escapeHtml(note)}"><button class="primary-btn danger-btn" style="${ASK_BTN.base}" id="exitSend"${checklist.busy ? " disabled" : ""}>Tiếp tục</button>`;
  } else if (kind === "sai") {
    body = `<p class="muted" style="margin:2px 0 0;font-size:11.5px;width:100%">Báo ca này do ${escapeHtml(task.nho?.ai || "Sales")} gửi sai việc hoặc không đúng thẩm quyền. Kết quả sẽ trả về bảng theo dõi của Sales và chuyển Quản lý xem xét.</p><input id="exitNote" maxlength="300" placeholder="Lý do báo cáo (bắt buộc)" value="${escapeHtml(note)}"><button class="primary-btn danger-btn" style="${ASK_BTN.base}" id="exitSend"${checklist.busy ? " disabled" : ""}>Tiếp tục</button>`;
  } else if (kind) {
    body = `<input id="exitNote" maxlength="300" placeholder="Lý do" value="${escapeHtml(note)}"><button class="primary-btn" style="${ASK_BTN.base}" id="exitSend"${checklist.busy ? " disabled" : ""}>Gửi</button>`;
  }
  return `<div class="cl-exit">${undo}${buttons}${body}</div>${err ? `<p class="cl-note">${escapeHtml(err)}</p>` : ""}`;
}

function renderTask(task, kind) {
  const now = Date.now();
  const [label, tone] = task.laHoTro ? ["Hỗ trợ", "is-urgent"] : GROUP[task.nhom] || ["", ""];
  const helping = task.hoTro?.length ? `Đã yêu cầu ${task.hoTro.map((h) => h.ten).join(", ")} hỗ trợ` : null;
  // 20/12 thầy "Đợi thầy chút là sai quy trình": once blocking is on, a stalling reply does not tick the row; say why.
  const stalled = task.hen && kind !== "done" ? "Tin vừa rồi chỉ là nhắn chờ, chưa tính xong" : null;
  const detail = [answerText(task.traLoi) || null, helping, task.ghi || null, stalled, task.nhom === "gap" && task.lydo ? task.lydo : null, kind === "done" ? null : `chờ ${formatWait(now - task.tu)}`].filter(Boolean).join(" · ");
  const work = task.nhom === "check" && !task.laHoTro ? `<i class="is-check">${escapeHtml(task.loai)}</i>` : `${label ? `<i class="${tone}">${label}</i>` : ""}${escapeHtml(task.loai)}`;
  const info = `<b>${escapeHtml(task.ten)}</b><span>${pageTag(task)}${work}${detail ? ` · ${escapeHtml(detail)}` : ""}</span>`;
  if (kind === "next") return `<div class="cl-row is-next${awayClass(task)}"><span class="cl-box"></span><span class="cl-name">${info}</span></div>`;
  if (kind === "done")
    return `<div class="cl-row is-done${awayClass(task)}"><span class="cl-box" aria-label="Đã xong">✓</span>${nameCell(task, info)}<span class="cl-time">${clock(task.luc)}</span></div>`;
  const time = task.hoi
    ? `<span class="cl-time">đang hỏi ý</span>`
    : `<span class="cl-time${task.han - now <= URGENT ? " is-urgent" : ""}" style="font-variant-numeric:tabular-nums" data-han="${Number(task.han)}" title="${task.qua ? "Quá hạn, chưa có người khác trong ca" : `Hạn ${clock(task.han)}. Quá hạn sẽ tự chuyển ca cho người khác.`}">${formatLeft(task.han, now)}</span>`;
  const moreBtn = task.laHoTro
    ? ""
    : `<button class="cl-more" data-exit="${escapeHtml(task.conv)}" aria-expanded="${checklist.exit?.conv === task.conv || checklist.exitWait?.conv === task.conv}" aria-label="Tuỳ chọn ca này" title="Yêu cầu hỗ trợ / Bỏ qua">⋯</button>`;
  // 20/12 BÍ THƯ: a student on reservation sent work ⇒ one button opens the conversation with the Bảo lưu block, to cancel or cut it short.
  const reserveBtn = task.baoLuu && !task.laHoTro && !isAway(task)
    ? `<button class="cl-go" data-open-reservation="${escapeHtml(task.conv)}" title="Mở hội thoại và phần Bảo lưu của khung">Mở Bảo lưu</button>`
    : "";
  return `<div class="cl-row${task.conv === appState.activeConvId ? " is-open" : ""}${awayClass(task)}"><span class="cl-box" title="Tự đánh dấu xong khi thấy đã trả lời trên Pancake"></span>
    ${nameCell(task, info)}
    ${time}
    ${reserveBtn}
    ${moreBtn}</div>${renderExit(task)}`;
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

// Rows a GV passed on or asked about. Manager sees all, Sales sees their own (`kieu === "sales"`).
const ANSWER_LABEL = { tra: "Trả lại GV", xong: "Đã lo xong", giu: "Giữ yêu cầu", huy: "Huỷ yêu cầu" };
function renderHandedOver(onlyKind = null) {
  const rows = (checklist.data?.chuyen || []).filter((row) => !onlyKind || row.kieu === onlyKind);
  if (!rows.length) return "";
  return `<div class="cl-head">GV cần hỗ trợ · ${rows.length}</div>${rows
    .map((row) => {
      const answering = checklist.answer?.conv === row.conv;
      const waiting = checklist.pendingAnswer?.conv === row.conv ? checklist.pendingAnswer : null;
      const wrong = row.kieu === "sai";
      const sentBy = wrong && row.gui ? ` (${escapeHtml(row.gui.ai)} gửi ${ASK_NAME[row.gui.viec] || ""} lúc ${clock(row.gui.luc)})` : "";
      const off = checklist.busy ? " disabled" : "";
      const actions = wrong
        ? `<button class="primary-btn" data-answer-send="giu"${off}>Giữ yêu cầu</button><button data-answer-send="huy"${off}>Huỷ yêu cầu</button>`
        : `<button class="primary-btn" data-answer-send="tra"${off}>Trả lại GV</button><button data-answer-send="xong"${off}>Đã lo xong</button>`;
      return `<div class="cl-row${awayClass(row)}">${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${escapeHtml(row.ai)} ${HANDED[row.kieu]}${sentBy}: ${escapeHtml(row.ghi)}</span>`)}<span class="cl-time">${formatWait(Date.now() - row.luc)}</span>${waiting ? "" : `<button data-answer="${escapeHtml(row.conv)}">${answering ? "Quay lại" : "Trả lời"}</button>`}</div>${
        waiting
          ? `<div class="cl-ask" style="padding:4px 0;justify-content:space-between"><div style="display:flex;align-items:center;gap:8px"><div class="countdown-ring-row" id="answerRing" data-undo-ends="${waiting.endsAt}" data-undo-secs="${ASK_SECONDS}" style="margin:0" title="Bấm Hoàn tác nếu muốn dừng">${renderCountdownRing(waiting.endsAt, ASK_SECONDS)}</div><span style="font-size:12px">${ANSWER_LABEL[waiting.kq] || "Trả lời"}</span></div><button class="primary-btn danger-btn" style="${ASK_BTN.base}" id="answerCancel">Hoàn tác</button></div>`
          : answering
          ? `<div class="cl-exit">${noteWithErr("answerNote", checklist.answer.err, `<input id="answerNote" maxlength="300" placeholder="${wrong ? "Ghi chú" : "Dặn GV"}" value="${escapeHtml(checklist.answer.note)}">`)}${actions}</div>`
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

// 19/12 BÍ THƯ: Page lớn lấy hồ sơ làm chuẩn. Ca đang chờ mà tag HỌC VIÊN lệch hồ sơ: chỉ liệt kê cho Quản lý, cách giao không đổi.
const MISMATCH = { tag: "có tag HỌC VIÊN, không có khoá đang chạy", hoso: "có khoá đang chạy, chưa có tag HỌC VIÊN" };
function renderMismatchRows() {
  const rows = checklist.data.lech || [];
  if (!rows.length) return "";
  const list = checklist.showMismatch
    ? rows.map((row) => `<div class="cl-row${awayClass(row)}">${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${escapeHtml(MISMATCH[row.kieu] || "")} · chờ ${formatWait(Date.now() - row.tu)}</span>`)}</div>`).join("")
    : "";
  return `<button class="link-btn" id="mismatchRowsBtn" aria-expanded="${checklist.showMismatch}">${rows.length} ca lệch tag HỌC VIÊN và hồ sơ ${checklist.showMismatch ? "▾" : "▸"}</button>${list}`;
}

// 20/12 thầy "Đợi thầy chút là sai quy trình": the teacher only wrote a stalling reply. Open rows hung over 30 minutes; rows someone
// answered properly afterwards stay for the working day. A list for the manager only: no WU is counted here.
function renderStallRows() {
  const stall = checklist.data.hen;
  const rows = stall?.ds || [];
  if (!rows.length) return "";
  const open = rows.filter((row) => !row.sau).length;
  const later = rows.length - open;
  const line = (row) => {
    const who = `${escapeHtml(row.gv || "GV")} nhắn chờ lúc ${clock(row.luc)}`;
    const after = row.sau
      ? `${escapeHtml(row.sau.ten || "GV")} trả lời lúc ${clock(row.sau.luc)}`
      : `treo ${formatWait(Date.now() - row.luc)}${row.giu ? ` · ${escapeHtml(row.giu)} đang giữ` : ""}`;
    return `<div class="cl-row${awayClass(row)}">${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${who} · ${after}</span>`)}</div>`;
  };
  const list = checklist.showStall ? rows.map(line).join("") : "";
  // Uỷ ban lượt 40 (ĐẸP): không còn ca treo thì không ghi "0 ca … rồi bỏ đó".
  const label = `${open ? `${open} ca nhắn chờ rồi bỏ đó${later ? ` · ${later} đã xử lý sau` : ""}` : `${later} ca nhắn chờ, đã xử lý sau`}${stall.chan ? "" : " (đang chỉ đếm)"}`;
  return `<button class="link-btn" id="stallRowsBtn" aria-expanded="${checklist.showStall}">${label} ${checklist.showStall ? "▾" : "▸"}</button>${list}`;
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
  return `<div class="cl-manager">${options}<span class="muted"${reading}>${data.cho} ca chờ giao</span><button id="checklistPause">${data.dung ? "Giao lại" : "Tạm dừng giao"}</button></div>${renderOldRows()}${renderMismatchRows()}${renderStallRows()}${renderReports()}${renderEarlyStarts()}`;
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

const DONE_PREVIEW = 5;

function renderDoneSection(rows, drawRow, expanded, toggleId) {
  if (!rows.length) return "";
  const shown = expanded || rows.length <= DONE_PREVIEW ? rows : rows.slice(0, DONE_PREVIEW);
  const hidden = rows.length - DONE_PREVIEW;
  const more =
    hidden > 0
      ? `<button class="link-btn" id="${toggleId}" aria-expanded="${Boolean(expanded)}">${expanded ? "Thu gọn ▴" : `Xem thêm ${hidden} ca đã xong ▸`}</button>`
      : "";
  return `<div class="cl-head">Đã xong · ${rows.length}</div>${shown.map(drawRow).join("")}${more}`;
}

// 17/12 thầy: mục "Đã gửi Sales" ngay trong tab Checklist của GV để theo dõi mọi yêu cầu đang chờ Sales / đã xong / đã trả lại.
function renderSentToSales() {
  const all = checklist.data?.guiSales || [];
  const rows = isManager() && checklist.data?.ca?.id
    ? all.filter((row) => !row.gvId || row.gvId === checklist.data.ca.id)
    : all;
  if (!rows.length) return "";
  const openCount = rows.filter((row) => !row.xong).length;
  const title = openCount ? `Đã gửi Sales · ${openCount} đang chờ` : `Đã gửi Sales · ${rows.length}`;
  return `<div class="cl-head">${title}</div>${rows
    .map((row) => {
      const done = Boolean(row.xong);
      const returned = row.xong?.kieu === "tra";
      const label = row.nhanNhom || SALES_GROUP_LABEL[row.nhom] || SALES_GROUP_LABEL.gap;
      const cls = SALES_GROUP_CLASS[row.nhom] || "is-urgent";
      const note = row.ghi ? ` (${escapeHtml(row.ghi)})` : "";
      const status = !done
        ? "Đang chờ Sales xử lý"
        : returned
          ? `${inlineStrong(`Sales ${row.xong.ai || ""}`)} trả lại lúc ${clock(row.xong.luc)}${row.xong.ghi ? `: ${escapeHtml(row.xong.ghi)}` : ""}`
          : `${inlineStrong(`Sales ${row.xong.ai || ""}`)} đã xử lý lúc ${clock(row.xong.luc)}${row.xong.ghi ? `: ${escapeHtml(row.xong.ghi)}` : ""}`;
      const box = !done
        ? `<span class="cl-box" aria-label="Đang chờ Sales">→</span>`
        : returned
          ? `<span class="cl-box" aria-label="Sales trả lại">↩</span>`
          : `<span class="cl-box" aria-label="Đã xong">✓</span>`;
      const right = !done && row.coRut
        ? `<button class="link-btn" data-undo-sales="${escapeHtml(row.conv)}"${checklist.busy ? " disabled" : ""}>Hoàn tác</button>`
        : `<span class="cl-time">${clock(done ? row.xong.luc : row.luc)}</span>`;
      const rowCls = !done ? " is-passed" : returned ? " is-passed" : " is-done";
      const active = row.conv === openConv() ? " is-open" : "";
      return `<div class="cl-row${rowCls}${active}${awayClass(row)}">${box}${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}<i class="${cls}">${escapeHtml(label)}</i>${clock(row.luc)}${note} · ${status}</span>`)}${right}</div>`;
    })
    .join("")}`;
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
  // 19/12 BÍ THƯ: hết ca đúng giờ mà còn việc nhận trong 30 phút cuối ca ⇒ giữ đủ 30 phút từ lúc nhận, vẫn hiện để làm cho xong.
  const afterShift = !isManager() && data.giu?.length
    ? `<p class="note-text">Hết ca. Việc nhận trong 30 phút cuối ca giữ đủ 30 phút từ lúc nhận; quá hạn tự trả về hàng chờ.</p><div class="cl-head">Đang giữ</div>${data.giu.map((task) => renderTask(task, "now")).join("")}`
    : "";
  if (afterShift) startCountdown();
  if (!data.ca) return `<div class="cl">${head}${afterShift}${isManager() ? "" : renderOffShift(data.sap, data.caToi)}${renderSentToSales()}</div>`;
  const { ca, giu, ke, xong } = data;
  const share = ca.dich ? Math.min(100, (ca.wu / ca.dich) * 100) : 0;
  const late = ca.tre ? `<p class="note-text">Vào ca trễ ${ca.tre} phút · ca tới ${clock(ca.den)}</p>`
    : ca.batDau && ca.batDau < ca.tu ? `<p style="${EARLY.fyi};padding-top:4px">Vào sớm từ ${clock(ca.batDau)}</p>${renderCloseEarly(ca)}` : "";
  startCountdown();
  return `<div class="cl">${head}
    <div class="cl-shift"><b>Ca ${clock(ca.tu)} – ${clock(ca.den)}</b><span>${decimal(ca.wu)} / ${ca.dich} WU</span></div>
    <div class="cl-bar" role="progressbar" aria-valuenow="${Math.round(share)}" aria-valuemin="0" aria-valuemax="100" aria-label="Tiến độ ca"><i style="width:${share}%"></i></div>${late}
    ${renderLostExit(giu)}
    ${giu.length ? `<div class="cl-head">Đang giữ</div>${giu.map((task) => renderTask(task, "now")).join("")}` : ""}
    ${ke.length ? `<div class="cl-head">Kế tiếp</div>${ke.map((task) => renderTask(task, "next")).join("")}` : ""}
    ${renderSentToSales()}
    ${renderPassedOn()}
    ${renderPulled()}
    ${renderDoneSection(xong, (task) => renderTask(task, "done"), checklist.showAllGvDone, "moreGvDoneBtn")}</div>`;
}

// On Bối cảnh / Soạn trả lời: keep the 10s Hoàn tác countdown visible if GV switches tabs mid-countdown.
// BÍ THƯ 17/12: dải Hoàn tác riêng của ⋯ nay gộp vào thanh Hoàn tác chung (undo-bar.js) nằm trong phần đầu khung.
// Giữ hai hàm này (index.js còn gọi) nhưng không vẽ gì nữa, để không hiện hai thanh.
export function renderExitWaitBanner() {
  return "";
}
export function bindExitWaitBanner() {}

// Uỷ ban 17/12: Hoàn tác "Trả lại GV" / "Đã lo xong" thì ô Dặn GV mở lại còn chữ VÀ con trỏ về cuối ô để sửa tiếp.
// Uỷ ban 17/12 lượt 4c: con trỏ phải ở CUỐI ô. Ô có thể được vẽ trễ (lớp giữ chữ hoãn vẽ) ⇒ ghi cờ, lúc gắn ô thì đặt;
// nhịp sau soát lại một lần nếu có gì đó đưa con trỏ về đầu.
// Lượt 4d: dùng chung cho mọi Hoàn tác mở lại ô ghi chú (Dặn GV, Phản hồi gấp, Gửi Sales).
let caretEnd = { id: "", until: 0 };
function caretToEnd(note) {
  note.focus({ preventScroll: true });
  try { note.setSelectionRange(note.value.length, note.value.length); } catch {}
}
/** Gọi khi gắn ô: nếu ô này vừa được mở lại bởi Hoàn tác thì con trỏ về cuối ô. Gõ rồi thì thôi. */
function keepCaretEnd(note) {
  if (!note || caretEnd.id !== note.id) return;
  note.addEventListener("input", () => { caretEnd.until = 0; }, { once: true });
  if (caretEnd.until > Date.now()) caretToEnd(note);
}
function focusFieldEnd(id, redraw = requestRender) {
  caretEnd = { id, until: Date.now() + 2000 };
  redraw();
  for (const ms of [0, 150, 400])
    setTimeout(() => {
      const note = queryPanel(`#${id}`);
      if (!note || caretEnd.id !== id || Date.now() > caretEnd.until) return;
      const active = appState.root?.activeElement;
      if (active && active !== note && active.tagName !== "BUTTON") return; // người đã sang ô khác: để yên
      if (active !== note || (note.selectionStart === 0 && note.value.length)) caretToEnd(note);
    }, ms);
}
const focusReplyNote = () => focusFieldEnd("salesReplyNote");

// Thầy 18/12: ghi chú dưới 3 ký tự không gửi được. Lỗi hiện ngay dưới ô, chữ giữ nguyên, con trỏ về cuối ô;
// gõ đủ (hoặc xoá hết ở ô không bắt buộc) thì lỗi tự tắt tại chỗ, không vẽ lại khung.
const ERR_FIELD = "border-color:#c0392b;background:#fdf0ee";
const noteErrHtml = (id, err) => (err ? `<p class="error-text" id="${id}Err" style="margin:0;font-size:11.5px">${escapeHtml(err)}</p>` : "");
// Uỷ ban lượt 7 (ĐẸP): câu đỏ phải sát ngay dưới ô, không rơi xuống dưới hàng nút. .cl-exit là hàng flex gói dòng
// (panel.css, không sửa) ⇒ khi có lỗi thì bọc ô + câu đỏ trong một cột chiếm chỗ của ô.
function noteWithErr(id, err, inputHtml) {
  if (!err) return inputHtml;
  const input = inputHtml.replace(/>$/, ` style="${ERR_FIELD};flex:none;width:100%;box-sizing:border-box" aria-invalid="true" aria-describedby="${id}Err">`);
  return `<div style="display:flex;flex-direction:column;gap:3px;flex:1 1 180px;min-width:0">${input}${noteErrHtml(id, err)}</div>`;
}
function clearNoteErrWhenOk(input, state, required = "") {
  if (!state?.err || noteError(input.value, required)) return;
  state.err = "";
  input.style.borderColor = "";
  input.style.background = "";
  input.removeAttribute("aria-invalid");
  queryPanel(`#${input.id}Err`)?.remove();
}
function undoReply() {
  if (cancelReplySales()) focusReplyNote();
}
function undoAnswer() {
  if (cancelAnswer()) focusFieldEnd("answerNote", () => checklist.redraw());
}
function undoAsk() {
  if (cancelAsk()) focusFieldEnd("askNote", () => checklist.redraw());
}
function undoAskSales() {
  if (cancelAskSales()) focusFieldEnd("askSalesNote", () => checklist.redrawSales());
}

// Mọi đếm ngược 10 giây của Checklist vào thanh Hoàn tác chung. Dòng đang có nút trong khối gốc thì thanh tự ẩn.
const withName = (label, name) => (name ? `${label} (${name})` : label);
registerUndoSource(() => {
  const out = [];
  const exit = checklist.exitWait;
  if (exit)
    out.push({ key: "exit", endsAt: exit.endsAt, seconds: ASK_SECONDS, inline: "#exitUndo", cancel: cancelExitCountdown,
      label: withName(exit.kind === "hotro" && exit.gvName ? `Gửi hỗ trợ sang ${exit.gvName}` : EXIT_WAIT_LABEL[exit.kind] || "Đang gửi", exit.ten) });
  if (checklist.startWait)
    out.push({ key: "start", endsAt: checklist.startWait.endsAt, seconds: START_SECONDS, inline: "#startUndo", cancel: cancelStartWait, label: "Bắt đầu ca" });
  if (checklist.closeWait)
    out.push({ key: "close", endsAt: checklist.closeWait.endsAt, seconds: START_SECONDS, inline: "#closeUndo", cancel: cancelCloseWait, label: "Đóng ca" });
  const ask = checklist.pending;
  if (ask)
    out.push({ key: "ask", endsAt: ask.endsAt, seconds: ASK_SECONDS, inline: "#askCancelSend", cancel: cancelAsk,
      after: () => (checklist.ask ? focusFieldEnd("askNote", () => checklist.redraw()) : checklist.redraw()),
      label: withName(`Gửi GV: ${ASK_NAME[ask.kind] || "yêu cầu"}`, ask.name) });
  const sales = checklist.pendingSales;
  if (sales)
    out.push({ key: "askSales", endsAt: sales.endsAt, seconds: ASK_SECONDS, inline: "#askSalesCancelSend", cancel: cancelAskSales, after: () => focusFieldEnd("askSalesNote", () => checklist.redrawSales()),
      label: withName(`Gửi Sales: ${SALES_GROUP_LABEL[sales.group] || "yêu cầu"}`, sales.name) });
  for (const unfollow of Object.values(checklist.unfollows || {}))
    if (!unfollow.sending)
      out.push({ key: `unfollow|${unfollow.conv}`, endsAt: unfollow.endsAt, seconds: ASK_SECONDS, inline: `[data-unfollow-undo="${unfollow.conv}"]`,
        cancel: () => cancelUnfollow(unfollow.conv), label: withName("Gỡ khỏi Đang theo dõi", unfollow.name) });
  const ans = checklist.pendingAnswer;
  if (ans)
    out.push({ key: "answer", endsAt: ans.endsAt, seconds: ASK_SECONDS, inline: "#answerCancel", cancel: cancelAnswer,
      after: () => focusFieldEnd("answerNote", () => checklist.redraw()), label: withName(ANSWER_LABEL[ans.kq] || "Trả lời", ans.name) });
  const reply = checklist.pendingReply;
  if (reply)
    out.push({ key: "reply", endsAt: reply.endsAt, seconds: ASK_SECONDS, inline: "#salesReplyCancel", cancel: cancelReplySales, after: focusReplyNote,
      label: withName(reply.kq === "tra" ? "Trả lại GV" : "Đã lo xong", reply.name) });
  return out;
});

// On Bối cảnh / Soạn trả lời: the open conversation belongs to somebody else right now.
export function renderHolderNotice() {
  const open = checklist.data?.moi;
  if (!hasChecklist() || checklist.data.thu || open?.tt !== "giu" || open.id === appState.user?.id) return "";
  if (open.conv && open.conv !== openConv()) return ""; // a notice for the conversation that was open before
  return `<p class="cl-note" id="holderNotice"><b>${escapeHtml(open.ten)}</b> đang giữ ca này, hạn ${clock(open.han)}.</p>`;
}

export const rowOf = (conv) => {
  const data = checklist.data || {};
  return [...(data.giu || []), ...(data.xong || []), ...(data.chuyen || []), ...(data.yeuCau || []), ...(data.guiSales || []), ...(data.theoDoi || []), ...(data.lau || []), ...(data.lech || []), ...(data.hen?.ds || []), ...(data.chuyenDi || []), ...(data.rut || []), ...(data.bao || [])].find((row) => row.conv === conv);
};

function bindRows() {
  onPanelClick("[data-open-task]", (button) => {
    const row = rowOf(button.dataset.openTask);
    if (row) openTask(row);
  });
  onPanelClick("[data-open-away]", (button) => openAway(rowOf(button.dataset.openAway)));
  onPanelClick("[data-open-reservation]", (button) => {
    const row = rowOf(button.dataset.openReservation);
    if (row) openTask(row, { reservation: true });
  });
  onPanelClick("[data-undo]", (button) => submitUndo(button.dataset.undo));
  onPanelClick("[data-undo-sales]", (button) => submitUndoSales(button.dataset.undoSales));
  onPanelClick("[data-answer]", (button) => {
    checklist.answer = checklist.answer?.conv === button.dataset.answer ? null : { conv: button.dataset.answer, note: "" };
    checklist.redraw();
    queryPanel("#answerNote")?.focus();
  });
  onPanelClick("[data-answer-send]", (button) => {
    const conv = checklist.answer?.conv;
    submitAnswer(button.dataset.answerSend, (checklist.data?.chuyen || []).find((x) => x.conv === conv)?.ten || "");
    if (checklist.answer?.err) focusFieldEnd("answerNote", () => checklist.redraw());
  });
  // Hoàn tác ngay lúc nhấn xuống (bên an toàn), click là đường dự phòng cho bàn phím
  const answerUndo = queryPanel("#answerCancel");
  if (answerUndo)
    answerUndo.onpointerdown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      undoAnswer();
    };
  onPanelClick("#answerCancel", () => undoAnswer());
  const note = queryPanel("#answerNote");
  keepCaretEnd(note);
  if (note)
    note.oninput = () => {
      if (!checklist.answer) return;
      checklist.answer.note = note.value;
      clearNoteErrWhenOk(note, checklist.answer, checklist.answer.req);
    };
}

export function bindChecklist() {
  bindRows();
  onPanelClick("[data-exit]", (button) => {
    const conv = button.dataset.exit;
    if (checklist.exitWait?.conv === conv) return;
    checklist.exit = checklist.exit?.conv === conv ? null : { conv, kind: null, note: "", gvId: "", gvName: "", step: "edit", err: "", row: rowOf(conv) };
    checklist.msg = "";
    requestRender();
  });
  onPanelClick("[data-exit-kind]", (button) => {
    if (!checklist.exit) return;
    const nextKind = button.dataset.exitKind;
    const peers = checklist.exit.row?.hoTroDuoc || [];
    const defaultPeer = nextKind === "hotro" && peers.length === 1 ? peers[0] : null;
    Object.assign(checklist.exit, {
      kind: nextKind,
      step: "edit",
      err: "",
      gvId: nextKind === "hotro" ? (checklist.exit.gvId || defaultPeer?.id || "") : "",
      gvName: nextKind === "hotro" ? (checklist.exit.gvName || defaultPeer?.ten || "") : "",
    });
    requestRender();
    queryPanel("#exitNote")?.focus();
  });
  const exitGv = queryPanel("#exitGv");
  if (exitGv) {
    exitGv.onchange = () => {
      if (!checklist.exit) return;
      const peers = checklist.exit.row?.hoTroDuoc || [];
      const found = peers.find((g) => g.id === exitGv.value);
      checklist.exit.gvId = exitGv.value;
      checklist.exit.gvName = found?.ten || "";
      checklist.exit.err = "";
    };
  }
  const note = queryPanel("#exitNote");
  if (note) {
    note.oninput = () => checklist.exit && (checklist.exit.note = note.value);
    note.onkeydown = (event) => {
      // 16/12 12:36: never return a value here. An on… handler that returns false cancels the key, so every key but Enter
      // (Backspace, arrows, letters typed without the Vietnamese IME) was swallowed; only IME letters got through.
      // Uỷ ban 17/12: như ô "Bắt đầu ca ngay": sang được bước xác nhận thì rời ô, để lớp giữ chữ vẽ ngay, không chờ 1,5 giây.
      // Thiếu lý do thì giữ ô và con trỏ để gõ tiếp.
      if (event.key === "Enter" && !event.isComposing) {
        askExitConfirm();
        if (checklist.exit?.step === "confirm") note.blur();
      }
    };
  }
  onPanelClick("#exitSend", () => askExitConfirm());
  onPanelClick("#exitConfirmYes", () => startExitCountdown());
  onPanelClick("#exitConfirmBack", () => {
    if (checklist.exit) checklist.exit.step = "edit";
    requestRender();
  });
  const exitUndo = queryPanel("#exitUndo");
  if (exitUndo) {
    exitUndo.onpointerdown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (cancelExitCountdown()) requestRender();
    };
  }
  onPanelClick("#exitUndo", () => cancelExitCountdown() && requestRender());
  onPanelClick("#checklistPause", () => setPaused(!checklist.data.dung));
  onPanelClick("#oldRowsBtn", () => {
    checklist.showOld = !checklist.showOld;
    requestRender();
  });
  onPanelClick("#stallRowsBtn", () => {
    checklist.showStall = !checklist.showStall;
    requestRender();
  });
  onPanelClick("#mismatchRowsBtn", () => {
    checklist.showMismatch = !checklist.showMismatch;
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
  onPanelClick("#moreGvDoneBtn", () => {
    checklist.showAllGvDone = !checklist.showAllGvDone;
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

// ---- Sales and CSKH: hand a conversation to the GV on shift, plus Sales "Đang chờ" tab
const ASK_BTN = {
  base: "width:auto;min-height:28px;flex:none",
  grey: "width:auto;min-height:28px;flex:none;background:#e5e7eb;border-color:#d0d5db;color:#8a929c;cursor:not-allowed",
};
// Inline bold inside `.cl-name > span` must not use `<b>` because panel.css styles `.cl-name b { display: block }`.
const inlineStrong = (text) => `<strong style="font-weight:600;color:#1f2328">${escapeHtml(text)}</strong>`;

let askGvCompact = false;
export const renderAskGv = ({ compact = false } = {}) => {
  askGvCompact = Boolean(compact);
  return `<div id="askGv">${askGvHtml()}</div>`;
};

/** 16/12 thầy: tinh gọn dòng trạng thái còn 2 trường hợp (đang có GV trong ca nhận ngay, hoặc bối cảnh ngắn + chỉ đích danh GV gần nhất
 *  và thời điểm dự kiến xong); bỏ hẳn "khẩu phần", "rảnh chậm nhất", "máy". Dùng chung cho dòng dưới nút và tab "Đang chờ" của Sales. */
function describeAskProgress(open, gvName = open.ten || open.tenGv) {
  const said = (ghi) => (ghi ? `: ${escapeHtml(ghi)}` : "");
  const who = (name) => inlineStrong(name || "GV");
  const done = open.xong;
  // Uỷ ban G1–G3 & 17/12 thầy: trả kết quả báo cáo gửi sai về bảng theo dõi của Sales (kèm lý do GV báo cáo)
  const kept = open.giuLai ? `Quản lý ${who(open.giuLai.ai)} giữ yêu cầu ${clock(open.giuLai.luc)}${said(open.giuLai.ghi)} · ` : "";
  if (done) {
    const reported = done.kieu === "huy" && open.bao ? `GV ${who(open.bao.ai)} báo cáo${said(open.bao.ghi)} · ` : "";
    const end =
      done.kieu === "huy"
        ? `${reported}Quản lý ${who(done.ten)} huỷ yêu cầu ${clock(done.luc)}${said(done.ghi)}`
        : done.kieu === "khong"
          ? `${who(done.ten)} bỏ qua ${clock(done.luc)}${said(done.ghi)}`
          : done.kieu === "xong" && open.tt === "khong"
            ? `${who(done.ten)} đã lo xong ${clock(done.luc)}${said(done.ghi)}`
            : `${who(done.ten)} đã xong lúc ${clock(done.luc)}`;
    return kept + end;
  }
  if (open.sai) return `${kept}GV ${who(open.sai.ai)} báo cáo gửi sai ${clock(open.sai.luc)}${said(open.sai.ghi)} · chờ Quản lý xem xét`;
  if (open.tt === "sales") return `${kept}GV chuyển lại Sales cần hỗ trợ`;
  if (open.tt === "giu") {
    const due = open.han
      ? ` · dự kiến xong trước ${startAt(open.han)} (<span style="font-variant-numeric:tabular-nums" data-han="${Number(open.han)}">${formatLeft(open.han)}</span>)`
      : "";
    const lone = open.qua ? ` <span title="Chưa có người khác trong ca">(chưa có người khác)</span>` : "";
    return `${kept}giao cho ${who(gvName)}${due}${lone}`;
  }
  const why = open.ly ? escapeHtml(open.ly) : "Chưa có GV trong ca";
  const waitFor = open.cho
    ? open.cho.kieu === "vao"
      ? ` · giao cho ${who(open.cho.ai)} (vào ca ${startAt(open.cho.luc)}), dự kiến xong trước ${startAt(open.cho.xong ?? open.cho.luc + 30 * 60e3)}`
      : ` · dự kiến giao cho ${who(open.cho.ai)}, xong trước ${startAt(open.cho.xong ?? open.cho.luc + 30 * 60e3)}`
    : "";
  return `${kept}${why}${waitFor}`;
}

export function renderAskStatus(open = checklist.data?.moi) {
  if (!open?.nho || !open.conv || open.conv !== openConv()) return "";
  const what = ASK_NAME[open.nho.viec] || ASK_NAME.gap;
  const where = describeAskProgress(open);
  const undo = open.coRut && !open.xong ? ` <button class="link-btn" id="askUndo" data-conv="${escapeHtml(open.conv)}"${checklist.busy ? " disabled" : ""}>Hoàn tác</button>` : "";
  return `<p class="cl-asked">${escapeHtml(open.nho.ai)} gửi ${what} lúc ${clock(open.nho.luc)} · ${where}${undo}</p>`;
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
checklist.tickExit = (wait) => {
  const ring = queryPanel("#exitRing");
  if (ring) ring.innerHTML = renderCountdownRing(wait.endsAt, ASK_SECONDS);
};
checklist.tickAsk = (pending) => {
  const ring = queryPanel("#askRing");
  if (ring) ring.innerHTML = renderCountdownRing(pending.endsAt, ASK_SECONDS);
};

function isKindAsked(moi, kind) {
  if (!moi || moi.xong || ["xong", "khong"].includes(moi.tt)) return false;
  if (kind === "check") return Boolean(moi.nhoCheck || moi.loai === "check" || moi.nho?.viec === "check");
  return Boolean(moi.nhoGap || moi.nho?.viec === "gap");
}

// SỞ Y TẾ 17/12 (bài học 3): Quản lý nhận yêu cầu của cả Sales lẫn CSKH; khung tự lọc theo vai đang xem.
// Yêu cầu cũ chưa ghi vai người gửi là của Sales (CSKH chỉ gửi được từ khi có vai).
// Sales, CSKH thật: máy chủ đã lọc sẵn, giữ nguyên.
export function requestsForMode(rows = checklist.data?.yeuCau || [], mode = getPanelMode()) {
  if (!isManager()) return rows;
  if (mode === "cskh") return rows.filter((row) => row.nho?.vai === "cskh");
  if (mode === "sales") return rows.filter((row) => row.nho?.vai !== "cskh");
  return rows;
}

function renderCskhSentList(collapsible = false) {
  const rows = requestsForMode();
  if (!rows.length) return "";
  const openCount = rows.filter((row) => !row.xong).length;
  if (rows.some((row) => !row.xong && row.han)) startCountdown();
  if (collapsible) {
    const label = openCount ? `Đã gửi GV · ${openCount} đang chờ` : `Đã gửi GV · ${rows.length} đã xong`;
    const body = checklist.showCskhSent ? `<div style="margin-top:4px">${rows.map(renderSalesRequestRow).join("")}</div>` : "";
    return `<div class="cl" style="margin:6px 12px 2px;padding:6px 10px;background:#f8f9fa;border:1px solid #e6e9ed;border-radius:10px"><button class="link-btn" id="cskhSentToggle" aria-expanded="${Boolean(checklist.showCskhSent)}" style="font-size:12px;font-weight:600;color:#1f2328">${label} ${checklist.showCskhSent ? "▾" : "▸"}</button>${body}</div>`;
  }
  const title = openCount ? `Yêu cầu đã gửi GV · ${openCount} đang chờ` : `Yêu cầu đã gửi GV · ${rows.length}`;
  return `<div style="margin-top:8px;padding-top:6px;border-top:1px solid #e6e9ed"><div style="font-size:10.5px;font-weight:700;letter-spacing:.4px;color:#5f6670;text-transform:uppercase;margin-bottom:4px">${title}</div>${rows.map(renderSalesRequestRow).join("")}</div>`;
}

function askGvHtml() {
  if (!hasChecklist() || !["sales", "cskh"].includes(getPanelMode())) return "";
  const conv = openConv();
  // 4: a form opened for another conversation closes on the first draw after the switch
  if (checklist.ask && checklist.ask.conv !== conv) checklist.ask = null;
  const moi = conv && checklist.data.moi?.conv === conv ? checklist.data.moi : null; // 1: never a line of the previous customer
  const status = moi ? renderAskStatus(moi) : "";
  const holder = !status && moi?.tt === "giu" ? `<span class="muted">${escapeHtml(moi.ten)} đang giữ</span>` : "";
  const pending = checklist.pending?.conv === conv ? checklist.pending : null;
  // 15/12 21:55 & 16/12 thầy: "Check trình độ" xanh lá, "Phản hồi gấp" đỏ; gửi xong nút vẫn hiện nhưng xám (unavailable), lấy từ máy chủ.
  const sales = getPanelMode() === "sales";
  if (!sales && askGvCompact && !pending && !checklist.ask && !checklist.msg) {
    return renderCskhSentList(true);
  }
  const askedCheck = isKindAsked(moi, "check");
  const askedGap = isKindAsked(moi, "gap");
  const busy = Boolean(checklist.busy || checklist.pending);
  const off = busy ? " disabled" : "";
  const checkBtn = sales
    ? `<button class="primary-btn" data-ask="check" style="${askedCheck ? ASK_BTN.grey : ASK_BTN.base}"${askedCheck || busy ? " disabled" : ""}${askedCheck ? ' aria-disabled="true"' : ""}>Check trình độ</button>`
    : "";
  const gapBtn = `<button class="primary-btn${askedGap ? "" : " danger-btn"}" data-ask="gap" style="${askedGap ? ASK_BTN.grey : ASK_BTN.base}"${askedGap || busy ? " disabled" : ""}${askedGap ? ' aria-disabled="true"' : ""}>Phản hồi gấp</button>`;
  const form = !conv
    ? ""
    : pending
      ? `<div class="cl-ask" style="padding:2px 0">${ringHtml(pending)}<span>${ASK_NAME[pending.kind]}</span><button class="primary-btn danger-btn" style="${ASK_BTN.base}" id="askCancelSend">Hoàn tác</button></div>`
      : checklist.ask
        ? `<div class="cl-exit">${noteWithErr("askNote", checklist.ask.err, `<input id="askNote" maxlength="300" placeholder="Dặn GV" value="${escapeHtml(checklist.ask.note)}">`)}<button class="primary-btn" style="${ASK_BTN.base}" id="askSend"${off}>Gửi</button><button class="link-btn" id="askCancel">Quay lại</button></div>`
        : `<div class="cl-ask" style="padding:2px 0">${checkBtn}${gapBtn}${holder}</div>`;
  const head = conv ? `<div style="font-size:10.5px;font-weight:700;letter-spacing:.4px;color:#5f6670;text-transform:uppercase;margin-bottom:6px">Gửi yêu cầu cho GV</div>` : "";
  const note = checklist.msg ? `<p class="cl-note" style="margin:6px 0 0">${escapeHtml(checklist.msg)}</p>` : "";
  const cskhList = !sales ? renderCskhSentList(false) : "";
  return form || note || status || cskhList
    ? `<div class="cl" style="margin:8px 12px 6px;padding:8px 10px;background:#f8f9fa;border:1px solid #e6e9ed;border-radius:10px">${head}${form}${note}${status}${cskhList}</div>`
    : "";
}

// 16/12 & 17/12 thầy: 3 tab bên Sales ("Hội thoại" | "Đang theo dõi" | "Yêu cầu đang chờ") trên thanh tiêu đề để không đè ô lập phiếu.
const SALES_GROUPS = [
  ["sach", "Sách / Ship", "is-mine"],
  ["khoa", "Khoá học / Gia hạn", "is-check"],
  ["ck", "Check CK", "is-late"],
  ["gap", "Gấp / Khác", "is-urgent"],
];
const SALES_GROUP_LABEL = Object.fromEntries(SALES_GROUPS.map(([k, label]) => [k, label]));
const SALES_GROUP_CLASS = Object.fromEntries(SALES_GROUPS.map(([k, , cls]) => [k, cls]));

// Badge đỏ kiểu Messenger chỉ đếm thông báo gửi TỚI cần Sales xử lý (GV yêu cầu Sales / chuyển Sales),
// không cộng các yêu cầu chính Sales gửi đi chờ GV.
export function countSalesOpen() {
  const data = checklist.data || {};
  const openGvReqs = (data.guiSales || []).filter((row) => !row.xong).length;
  const handed = (data.chuyen || []).filter((row) => row.kieu === "sales").length;
  return openGvReqs + handed;
}

export const getSalesTab = () => (hasChecklist() && ["follow", "wait"].includes(checklist.salesTab) ? checklist.salesTab : "chat");
export const isSalesWaitingOpen = () => getSalesTab() === "wait";
export const isSalesFollowingOpen = () => getSalesTab() === "follow";

const SALES_TAB_BADGE_STYLE =
  "position:absolute;top:-6px;right:-3px;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:#e53935;color:#fff;font-size:10px;font-weight:700;line-height:16px;text-align:center;box-shadow:0 0 0 1.5px #fff;pointer-events:none;font-variant-numeric:tabular-nums";
const salesWaitLabel = (count) =>
  `Yêu cầu đang chờ${count ? `<span data-sales-badge aria-label="${count} yêu cầu đang chờ" style="${SALES_TAB_BADGE_STYLE}">${count > 99 ? "99+" : count}</span>` : ""}`;

export function renderSalesTabs() {
  if (!hasChecklist()) return "";
  const count = countSalesOpen();
  const active = getSalesTab();
  const tab = (key, label) =>
    `<button role="tab" data-sales-tab="${key}" aria-selected="${active === key}" style="flex:none;width:100%;min-width:0;position:relative;overflow:visible;display:flex;align-items:center;justify-content:center;text-align:center;font-size:11px;padding:0 2px;letter-spacing:-0.1px">${label}</button>`;
  return `<div class="tabs" role="tablist" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));overflow:visible;margin-top:2px">${tab("chat", "Hội thoại")}${tab("follow", "Đang theo dõi")}${tab("wait", salesWaitLabel(count))}</div>`;
}

// 17/12 thầy: nút "+ Theo dõi" nổi bật mà gọn ngay thanh tiêu đề Sales (bấm 1 cái để thêm / gỡ hội thoại đang mở).
export function renderFollowHeaderBtn() {
  if (!hasChecklist() || getPanelMode() !== "sales") return "";
  const conv = openConv();
  if (!conv) return "";
  const following = isFollowingConv(conv);
  const off = checklist.busy ? " disabled" : "";
  if (checklist.unfollows[conv]) return unfollowUndoBtn(conv);
  if (following) {
    return `<button class="icon-btn" id="followToggleBtn" data-following="1" title="Đang theo dõi — bấm để gỡ khỏi danh sách" style="height:24px;min-height:24px;padding:0 7px;border:1px solid #b8dfd2;background:#edf8f4;color:#0f6e56;border-radius:999px;font-size:11px;font-weight:600;display:inline-flex;align-items:center;gap:3px;flex:none"${off}>✓ Theo dõi</button>`;
  }
  return `<button class="icon-btn" id="followToggleBtn" title="Thêm hội thoại này vào Đang theo dõi" style="height:24px;min-height:24px;padding:0 7px;border:1px solid #bfd7ef;background:#f0f7fe;color:#185fa5;border-radius:999px;font-size:11px;font-weight:600;display:inline-flex;align-items:center;gap:3px;flex:none"${off}><span style="font-size:13px;line-height:1;font-weight:700">+</span>Theo dõi</button>`;
}

// Nút Hoàn tác thay cho "✓ Theo dõi" / "×" trong 10 giây chờ gỡ. Ăn lúc nhấn xuống (bên an toàn).
function unfollowUndoBtn(conv) {
  const row = checklist.unfollows[conv];
  return `<button type="button" class="primary-btn danger-btn" data-unfollow-undo="${escapeHtml(conv)}" title="Đang gỡ khỏi Đang theo dõi, ghi chú sẽ mất. Bấm để giữ lại." style="height:24px;min-height:24px;padding:0 8px;border-radius:999px;font-size:11px;font-weight:600;display:inline-flex;align-items:center;gap:4px;flex:none;width:auto">Hoàn tác <span data-undo-ends="${row.endsAt}" data-undo-text style="font-variant-numeric:tabular-nums">${Math.max(0, Math.ceil((row.endsAt - Date.now()) / 1000))}</span>s</button>`;
}

const followName = (conv) => (checklist.data?.theoDoi || []).find((row) => row.conv === conv)?.ten || "";

function bindUnfollowUndo() {
  queryPanelAll("[data-unfollow-undo]").forEach((button) => {
    button.onpointerdown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (cancelUnfollow(button.dataset.unfollowUndo)) requestRender();
    };
    button.onclick = () => cancelUnfollow(button.dataset.unfollowUndo) && requestRender();
  });
}

export function bindFollowHeaderBtn(getStudentName = () => "") {
  onPanelClick("#followToggleBtn", (button) => {
    const conv = openConv();
    if (!conv || checklist.busy) return;
    if (button.dataset.following === "1") return startUnfollow(conv, followName(conv) || getStudentName() || getActiveCustomerName());
    submitFollow("them", conv, { ten: getStudentName() || getActiveCustomerName() });
  });
  bindUnfollowUndo();
}

function renderFollowActiveRow(row) {
  const editing = checklist.followEdit?.conv === row.conv;
  const off = checklist.busy ? " disabled" : "";
  const active = row.conv === openConv() ? " is-open" : "";
  const editTrigger = `<button class="link-btn" data-follow-edit="${escapeHtml(row.conv)}" style="font-size:11.5px;margin-left:4px">${row.ghi ? "Sửa" : "+ Ghi chú"}</button>`;
  const meta = row.ghi
    ? `${escapeHtml(row.ghi)} · ${startAt(row.luc)}`
    : `Theo dõi từ ${startAt(row.luc)}`;
  const info = `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${meta}</span>`;
  const tickBox = `<button type="button" class="cl-box" data-follow-done="${escapeHtml(row.conv)}" title="Tick để đánh dấu đã xong" aria-label="Đánh dấu đã xong" style="min-height:0;padding:0;margin-top:2px;background:#fff;border-color:#0f6e56;cursor:pointer"${off}></button>`;
  const removeBtn = `<button type="button" data-follow-remove="${escapeHtml(row.conv)}" title="Gỡ khỏi danh sách theo dõi" aria-label="Gỡ" style="min-height:24px;height:24px;padding:0 7px;border:1px solid #dde2e7;background:#fff;color:#6b7280;border-radius:6px;font-size:13px;line-height:1;cursor:pointer;flex:none"${off}>×</button>`;
  const noteRow = editing
    ? `<div class="cl-exit" style="padding:4px 0 6px"><input id="followNoteInput" maxlength="300" placeholder="Ghi chú ngắn cho khách này…" value="${escapeHtml(checklist.followEdit.note || "")}"><button class="primary-btn" style="${ASK_BTN.base}" id="followNoteSave"${off}>Lưu</button><button class="link-btn" id="followNoteCancel">Huỷ</button></div>`
    : `<div style="padding:0 0 4px 26px">${editTrigger}</div>`;
  // Uỷ ban 17/12 V7: chỉ MỘT nút Hoàn tác mỗi lúc. Nút nằm ở đầu khung (hội thoại đang mở) hoặc ở thanh chung (hội thoại khác);
  // dòng trong danh sách chỉ ghi "Đang gỡ…".
  const removeOrUndo = checklist.unfollows[row.conv]
    ? `<span class="muted" style="font-size:11px;flex:none;white-space:nowrap">Đang gỡ…</span>`
    : removeBtn;
  return `<div class="cl-row${active}${awayClass(row)}" style="align-items:flex-start">${tickBox}${nameCell(row, info)}${removeOrUndo}</div>${noteRow}`;
}

function renderFollowDoneRow(row) {
  const active = row.conv === openConv() ? " is-open" : "";
  const off = checklist.busy ? " disabled" : "";
  const detail = [row.ghi ? escapeHtml(row.ghi) : null, `xong ${startAt(row.xong.luc)}`].filter(Boolean).join(" · ");
  const info = `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${detail}</span>`;
  const tickBox = `<button type="button" class="cl-box" data-follow-reopen="${escapeHtml(row.conv)}" title="Bấm để bỏ tick (đưa lại lên Đang theo dõi)" aria-label="Đã xong" style="min-height:0;padding:0;cursor:pointer"${off}>✓</button>`;
  return `<div class="cl-row is-done${active}${awayClass(row)}">${tickBox}${nameCell(row, info)}</div>`;
}

export function renderSalesFollowingTab() {
  const rows = checklist.data?.theoDoi || [];
  const active = rows.filter((row) => !row.xong);
  const done = rows.filter((row) => row.xong);
  const conv = openConv();
  const canQuickAdd = Boolean(conv && !active.some((row) => row.conv === conv));
  const openName = getActiveCustomerName() || "hội thoại đang mở";
  const quickAdd = canQuickAdd
    ? `<button type="button" id="followQuickAddBtn" style="width:100%;margin:8px 0 4px;padding:7px 10px;background:#f8fafc;border:1px dashed #b9cde2;border-radius:8px;color:#185fa5;font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:5px;cursor:pointer"${checklist.busy ? " disabled" : ""}><span style="font-size:15px;line-height:1">+</span>Thêm ${escapeHtml(openName)} vào Đang theo dõi</button>`
    : "";
  const notice = checklist.msg ? `<p class="cl-note">${escapeHtml(checklist.msg)}</p>` : "";
  const activeHtml = active.length
    ? `<div class="cl-head">Đang theo dõi · ${active.length}</div>${active.map(renderFollowActiveRow).join("")}`
    : "";
  const doneHtml = renderDoneSection(done, renderFollowDoneRow, checklist.showAllFollowDone, "moreFollowDoneBtn");
  const empty = !active.length && !done.length
    ? `<p class="note-text">Chưa có ca nào đang theo dõi. Bấm <b>+ Theo dõi</b> ở góc trên để lưu hội thoại cần đeo đuổi.</p>`
    : "";
  return `<div class="cl" style="padding:0 12px 10px">${notice}${quickAdd}${activeHtml}${doneHtml}${empty}</div>`;
}

export function bindSalesFollowingTab(getStudentName = () => "") {
  bindRows();
  onPanelClick("#followQuickAddBtn", () => {
    const conv = openConv();
    if (!conv || checklist.busy) return;
    submitFollow("them", conv, { ten: getStudentName() || getActiveCustomerName() });
  });
  onPanelClick("[data-follow-edit]", (button) => {
    const conv = button.dataset.followEdit;
    const row = (checklist.data?.theoDoi || []).find((item) => item.conv === conv);
    checklist.followEdit = checklist.followEdit?.conv === conv ? null : { conv, note: row?.ghi || "" };
    requestRender();
    queryPanel("#followNoteInput")?.focus();
  });
  const noteInput = queryPanel("#followNoteInput");
  if (noteInput) {
    noteInput.oninput = () => checklist.followEdit && (checklist.followEdit.note = noteInput.value);
    noteInput.onkeydown = (event) => {
      if (event.key === "Enter" && !event.isComposing && checklist.followEdit) {
        submitFollow("ghi", checklist.followEdit.conv, { ghi: checklist.followEdit.note });
      } else if (event.key === "Escape") {
        // TRUNG ƯƠNG 17/12: Esc chỉ huỷ sửa ghi chú, không lọt ra Pancake (đóng khung, bỏ chọn hội thoại). Không return, không chặn phím khác.
        // Uỷ ban 17/12: rời ô trước khi vẽ lại, để lớp giữ chữ không hoãn 1,5 giây mới đóng ô.
        event.stopPropagation();
        checklist.followEdit = null;
        noteInput.blur();
        requestRender();
      }
    };
  }
  onPanelClick("#followNoteSave", () => {
    if (!checklist.followEdit) return;
    submitFollow("ghi", checklist.followEdit.conv, { ghi: checklist.followEdit.note });
  });
  onPanelClick("#followNoteCancel", () => {
    checklist.followEdit = null;
    requestRender();
  });
  onPanelClick("[data-follow-done]", (button) => submitFollow("xong", button.dataset.followDone));
  onPanelClick("[data-follow-remove]", (button) => startUnfollow(button.dataset.followRemove, followName(button.dataset.followRemove)));
  bindUnfollowUndo();
  onPanelClick("[data-follow-reopen]", (button) => submitFollow("moLai", button.dataset.followReopen));
  onPanelClick("#moreFollowDoneBtn", () => {
    checklist.showAllFollowDone = !checklist.showAllFollowDone;
    requestRender();
  });
}

export function bindSalesTabs(beforeSwitch) {
  onPanelClick("[data-sales-tab]", (button) => {
    const next = button.dataset.salesTab;
    if ((checklist.salesTab || "chat") === next) return;
    beforeSwitch?.();
    setSalesTab(next);
  });
}

function renderSalesRequestRow(row) {
  const done = Boolean(row.xong);
  const cancelled = row.xong?.kieu === "huy";
  const reported = Boolean(!done && row.sai);
  const kinds = (row.cacViec?.length ? row.cacViec : [row.viec || "gap"]).map((kind) =>
    kind === "check" ? `<i class="is-mine">Check trình độ</i>` : `<i class="is-urgent">Phản hồi gấp</i>`,
  ).join("");
  const reportTag = reported ? `<i class="is-urgent">Bị báo cáo</i>` : "";
  const note = row.nho?.ghi ? ` (${escapeHtml(row.nho.ghi)})` : "";
  const askedBy = row.nho ? `${escapeHtml(row.nho.ai)} gửi ${clock(row.nho.luc)}${note}` : "";
  const progress = describeAskProgress(row, row.tenGv);
  const info = `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${reportTag}${kinds}${askedBy ? ` · ${askedBy}` : ""} · ${progress}</span>`;
  const box = cancelled
    ? `<span class="cl-box" aria-label="Đã huỷ" style="border-color:#a32d2d;background:#a32d2d;color:#fff">✕</span>`
    : done
      ? `<span class="cl-box" aria-label="Đã xong">✓</span>`
      : reported
        ? `<span class="cl-box" aria-label="Bị báo cáo" style="border-color:#a32d2d;color:#a32d2d;font-weight:700">!</span>`
        : `<span class="cl-box"></span>`;
  const right = done
    ? `<span class="cl-time">${clock(row.xong.luc)}</span>`
    : row.coRut
      ? `<button class="link-btn" data-undo="${escapeHtml(row.conv)}"${checklist.busy ? " disabled" : ""}>Hoàn tác</button>`
      : "";
  const active = row.conv === openConv() ? " is-open" : "";
  return `<div class="cl-row${done ? " is-done" : ""}${active}${awayClass(row)}">${box}${nameCell(row, info)}${right}</div>`;
}

function renderGvToSalesRow(row) {
  const done = Boolean(row.xong);
  const returned = row.xong?.kieu === "tra";
  const label = row.nhanNhom || SALES_GROUP_LABEL[row.nhom] || SALES_GROUP_LABEL.gap;
  const cls = SALES_GROUP_CLASS[row.nhom] || "is-urgent";
  const note = row.ghi ? ` (${escapeHtml(row.ghi)})` : "";
  const progress = !done
    ? "Đang chờ Sales xử lý"
    : returned
      ? `${inlineStrong(`Sales ${row.xong.ai || ""}`)} trả lại GV lúc ${clock(row.xong.luc)}${row.xong.ghi ? `: ${escapeHtml(row.xong.ghi)}` : ""}`
      : `${inlineStrong(`Sales ${row.xong.ai || ""}`)} đã xử lý lúc ${clock(row.xong.luc)}${row.xong.ghi ? `: ${escapeHtml(row.xong.ghi)}` : ""}`;
  const info = `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}<i class="${cls}">${escapeHtml(label)}</i>${escapeHtml(row.ai)} gửi ${clock(row.luc)}${note} · ${progress}</span>`;
  const box = done ? `<span class="cl-box" aria-label="Đã xong">✓</span>` : `<span class="cl-box"></span>`;
  const waiting = !done && checklist.pendingReply?.conv === row.conv ? checklist.pendingReply : null;
  const replying = !done && !waiting && checklist.replySales?.conv === row.conv;
  const off = checklist.busy ? " disabled" : "";
  const right = done
    ? `<span class="cl-time">${clock(row.xong.luc)}</span>`
    : waiting
      ? ""
      : `<button data-sales-reply-open="${escapeHtml(row.conv)}">${replying ? "Quay lại" : "Trả lời"}</button>`;
  const replyForm = waiting
    ? `<div class="cl-ask" style="padding:4px 0;justify-content:space-between"><div style="display:flex;align-items:center;gap:8px"><div class="countdown-ring-row" id="salesReplyRing" data-undo-ends="${waiting.endsAt}" data-undo-secs="${ASK_SECONDS}" style="margin:0" title="Bấm Hoàn tác nếu muốn dừng">${renderCountdownRing(waiting.endsAt, ASK_SECONDS)}</div><span style="font-size:12px">${waiting.kq === "tra" ? "Trả lại GV" : "Đã lo xong"}</span></div><button class="primary-btn danger-btn" style="${ASK_BTN.base}" id="salesReplyCancel">Hoàn tác</button></div>`
    : replying
    ? `<div class="cl-exit">${noteWithErr("salesReplyNote", checklist.replySales.err, `<input id="salesReplyNote" maxlength="300" placeholder="Dặn GV (bắt buộc khi Trả lại GV)" value="${escapeHtml(checklist.replySales.note || "")}">`)}<button class="primary-btn" data-sales-reply="tra"${off}>Trả lại GV</button><button data-sales-reply="xong"${off}>Đã lo xong</button></div>`
    : "";
  const active = row.conv === openConv() ? " is-open" : "";
  return `<div class="cl-row${done ? " is-done" : ""}${active}${awayClass(row)}">${box}${nameCell(row, info)}${right}</div>${replyForm}`;
}

export function renderSalesWaitingTab() {
  const data = checklist.data || {};
  const notices = [
    data.dung ? `${data.dung.ai} tạm dừng phân công từ ${clock(data.dung.luc)}.` : "",
    data.cu ? "Chưa cập nhật được tin mới trên Pancake." : "",
    data.loi || "",
    checklist.error,
    checklist.msg,
  ].filter(Boolean).map((text) => `<p class="cl-note">${escapeHtml(text)}</p>`).join("");
  const handed = renderHandedOver("sales");
  const gvReqs = data.guiSales || [];
  const openGvReqs = gvReqs.filter((row) => !row.xong);
  const doneGvReqs = gvReqs.filter((row) => row.xong);
  const gvReqHtml = openGvReqs.length
    ? `<div class="cl-head">Yêu cầu cần xử lý · ${openGvReqs.length}</div>${openGvReqs.map(renderGvToSalesRow).join("")}`
    : "";
  const rows = requestsForMode(data.yeuCau || []);
  const openRows = rows.filter((row) => !row.xong);
  const doneRows = rows.filter((row) => row.xong);
  if (openRows.some((row) => row.han)) startCountdown();
  const openHtml = openRows.length ? `<div class="cl-head">Yêu cầu đang chờ · ${openRows.length}</div>${openRows.map(renderSalesRequestRow).join("")}` : "";
  const allDone = [
    ...doneRows.map((row) => ({ kind: "yc", luc: row.xong?.luc || 0, row })),
    ...doneGvReqs.map((row) => ({ kind: "gs", luc: row.xong?.luc || 0, row })),
  ].sort((a, b) => b.luc - a.luc);
  const doneHtml = renderDoneSection(
    allDone,
    (item) => (item.kind === "gs" ? renderGvToSalesRow(item.row) : renderSalesRequestRow(item.row)),
    checklist.showAllSalesDone,
    "moreSalesDoneBtn",
  );
  const empty = !handed && !gvReqHtml && !openHtml && !doneHtml ? `<p class="note-text">Chưa có yêu cầu nào đang chờ.</p>` : "";
  return `<div class="cl" style="padding:0 12px 10px">${notices}${gvReqHtml}${handed}${openHtml}${doneHtml}${empty}</div>`;
}

export function bindSalesWaitingTab() {
  bindRows();
  onPanelClick("[data-sales-reply-open]", (button) => {
    const conv = button.dataset.salesReplyOpen;
    checklist.replySales = checklist.replySales?.conv === conv ? null : { conv, note: "" };
    requestRender();
    queryPanel("#salesReplyNote")?.focus();
  });
  const replyNote = queryPanel("#salesReplyNote");
  if (replyNote) {
    replyNote.oninput = () => {
      if (!checklist.replySales) return;
      checklist.replySales.note = replyNote.value;
      clearNoteErrWhenOk(replyNote, checklist.replySales, checklist.replySales.req);
    };
    keepCaretEnd(replyNote);
  }
  onPanelClick("[data-sales-reply]", (button) => {
    if (!checklist.replySales) return;
    const conv = checklist.replySales.conv;
    const row = (checklist.data?.guiSales || []).find((x) => x.conv === conv);
    startReplySales(conv, button.dataset.salesReply, checklist.replySales.note, row?.ten || "");
    if (checklist.replySales?.err) focusReplyNote();
  });
  const replyUndo = queryPanel("#salesReplyCancel");
  if (replyUndo)
    replyUndo.onpointerdown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      undoReply();
    };
  onPanelClick("#salesReplyCancel", () => undoReply());
  onPanelClick("#moreSalesDoneBtn", () => {
    checklist.showAllSalesDone = !checklist.showAllSalesDone;
    requestRender();
  });
  if (queryPanel("[data-han]")) startCountdown();
}

// ---- 17/12 thầy: GV gửi yêu cầu cho Sales ngay trên đầu tab Bối cảnh (chọn chip lý do + ghi chú tuỳ chọn + tuỳ chọn Chuyển hẳn → đếm ngược 10 giây)
export const renderAskSales = () => `<div id="askSales">${askSalesHtml()}</div>`;

export function renderAskSalesStatus(req = checklist.data?.guiSalesMoi) {
  if (!req || !req.conv || req.conv !== openConv()) return "";
  const label = req.nhanNhom || SALES_GROUP_LABEL[req.nhom] || SALES_GROUP_LABEL.gap;
  const note = req.ghi ? ` (${escapeHtml(req.ghi)})` : "";
  const pStyle = "margin:7px 0 0;font-size:12px;line-height:1.4;color:#3d434b";
  if (req.xong) {
    const doneNote = req.xong.ghi ? `: ${escapeHtml(req.xong.ghi)}` : "";
    if (req.xong.kieu === "tra") {
      return `<p class="cl-asked" style="${pStyle}"><span style="color:#185fa5;font-weight:600">↩</span> ${escapeHtml(req.ai)} gửi ${escapeHtml(label)} cho Sales lúc ${clock(req.luc)}${note} · <b>Sales ${escapeHtml(req.xong.ai || "")}</b> trả lại GV lúc ${clock(req.xong.luc)}${doneNote}</p>`;
    }
    return `<p class="cl-asked" style="${pStyle}"><span style="color:#0f6e56;font-weight:600">✓</span> ${escapeHtml(req.ai)} gửi ${escapeHtml(label)} cho Sales lúc ${clock(req.luc)}${note} · <b>Sales ${escapeHtml(req.xong.ai || "")}</b> đã xử lý lúc ${clock(req.xong.luc)}${doneNote}</p>`;
  }
  const undo = req.coRut
    ? ` <button class="link-btn" id="askSalesUndo" data-conv="${escapeHtml(req.conv)}"${checklist.busy ? " disabled" : ""}>Hoàn tác</button>`
    : "";
  return `<p class="cl-asked" style="${pStyle}">${escapeHtml(req.ai)} gửi ${escapeHtml(label)} cho Sales lúc ${clock(req.luc)}${note} · Đang chờ Sales xử lý${undo}</p>`;
}

checklist.tickAskSales = (pending) => {
  const ring = queryPanel("#askSalesRing");
  if (ring) ring.innerHTML = renderCountdownRing(pending.endsAt, ASK_SECONDS);
};

function salesChipStyle(key, selected, locked) {
  const base = "width:100%;min-height:28px;padding:0 8px;font-size:12px;font-weight:500;border-radius:7px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
  if (locked) return `${base};background:#e5e7eb;border-color:#d0d5db;color:#8a929c;cursor:not-allowed`;
  if (selected) {
    return key === "gap"
      ? `${base};background:#a32d2d;border-color:#a32d2d;color:#fff;font-weight:600`
      : `${base};background:#0f6e56;border-color:#0f6e56;color:#fff;font-weight:600`;
  }
  return key === "gap"
    ? `${base};background:#fdf3f3;border-color:#e8bcbc;color:#a32d2d`
    : `${base};background:#fff;border-color:#d5dae0;color:#1f2328`;
}

function askSalesHtml() {
  if (!hasChecklist() || getPanelMode() !== "gv") return "";
  const conv = openConv();
  if (!conv) return "";
  if (checklist.askSales && checklist.askSales.conv !== conv) checklist.askSales = null;
  const req = checklist.data?.guiSalesMoi?.conv === conv ? checklist.data.guiSalesMoi : null;
  const activeOpen = Boolean(req && !req.xong);
  const pending = checklist.pendingSales?.conv === conv ? checklist.pendingSales : null;
  const busy = Boolean(checklist.busy || checklist.pendingSales);
  const status = req ? renderAskSalesStatus(req) : "";
  const chips = (selectedKey, locked) =>
    `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${SALES_GROUPS.map(([key, label]) =>
      `<button type="button" data-ask-sales="${key}" style="${salesChipStyle(key, selectedKey === key, locked)}"${locked || busy ? " disabled" : ""}${locked ? ' aria-disabled="true"' : ""}${selectedKey === key ? ' aria-pressed="true"' : ""}>${escapeHtml(label)}</button>`,
    ).join("")}</div>`;

  let form = "";
  if (pending) {
    const ring = `<div class="countdown-ring-row" id="askSalesRing" style="margin:0" title="Bấm Hoàn tác nếu muốn dừng">${renderCountdownRing(pending.endsAt, ASK_SECONDS)}</div>`;
    const label = SALES_GROUP_LABEL[pending.group] || "";
    form = `<div class="cl-ask" style="padding:2px 0;justify-content:space-between"><div style="display:flex;align-items:center;gap:8px">${ring}<span style="font-size:12.5px">Gửi Sales: <b>${escapeHtml(label)}</b></span></div><button class="primary-btn danger-btn" style="${ASK_BTN.base}" id="askSalesCancelSend">Hoàn tác</button></div>`;
  } else if (checklist.askSales) {
    const cur = checklist.askSales;
    const isGap = cur.group === "gap";
    const errStyle = cur.err ? "border-color:#c0392b;background:#fdf0ee" : "background:#fff";
    const errHtml = cur.err ? `<p class="error-text" id="askSalesNoteErr" style="margin:0;font-size:11.5px">${escapeHtml(cur.err)}</p>` : "";
    const handoffHtml = checklist.data?.dangGiuNay
      ? `<label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#3d434b;cursor:pointer;user-select:none"><input type="checkbox" id="askSalesHandoff" style="width:auto;height:auto;margin:0"${cur.handoff ? " checked" : ""}>Chuyển hẳn cho Sales (rút khỏi Đang giữ)</label>`
      : "";
    form = `${chips(cur.group, false)}<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px"><input id="askSalesNote" maxlength="300" placeholder="${isGap ? "Ghi ngắn lý do cần Sales xử lý" : "Ghi chú ngắn cho Sales (không bắt buộc)"}" value="${escapeHtml(cur.note || "")}" style="${errStyle}"${cur.err ? ' aria-invalid="true" aria-describedby="askSalesNoteErr"' : ""}>${errHtml}${handoffHtml}<div style="display:flex;align-items:center;gap:10px;padding-top:2px"><button class="primary-btn${isGap ? " danger-btn" : ""}" style="${ASK_BTN.base}" id="askSalesSend"${busy ? " disabled" : ""}>Gửi Sales</button><button class="link-btn" id="askSalesCancel" style="font-size:12px">Quay lại</button></div></div>`;
  } else {
    form = chips(null, activeOpen);
  }
  const note = checklist.salesMsg ? `<p class="cl-note" style="margin:7px 0 0">${escapeHtml(checklist.salesMsg)}</p>` : "";
  return `<div style="margin:8px 12px 6px;padding:8px 10px;background:#f8f9fa;border:1px solid #e6e9ed;border-radius:10px"><div style="font-size:10.5px;font-weight:700;letter-spacing:.4px;color:#5f6670;text-transform:uppercase;margin-bottom:6px">Gửi yêu cầu cho Sales</div>${form}${note}${status}</div>`;
}

let getSalesStudentName = () => "";
checklist.redrawSales = () => {
  const box = queryPanel("#askSales");
  if (!box) return requestRender();
  // BÍ THƯ 17/12: vẽ lại riêng khối này (Enter khi thiếu ghi chú, đếm ngược) không được làm mất con trỏ trong ô đang gõ.
  const restore = rememberTyping(appState.root);
  box.innerHTML = askSalesHtml();
  bindAskSales(getSalesStudentName);
  restore();
  // Uỷ ban 17/12: bấm nút "Gửi Sales" (không phải Enter) mà thiếu ghi chú thì ô không còn được chọn, chữ gõ tiếp rơi ra
  // ngoài khung. Có lỗi ghi chú ⇒ đưa con trỏ về cuối ô ghi chú.
  const note = checklist.askSales?.err ? queryPanel("#askSalesNote") : null;
  if (note && appState.root?.activeElement !== note) {
    note.focus({ preventScroll: true });
    try { note.setSelectionRange(note.value.length, note.value.length); } catch {}
  }
};

export function bindAskSales(getStudentName = () => "") {
  getSalesStudentName = getStudentName;
  onPanelClick("[data-ask-sales]", (button) => {
    if (button.disabled) return;
    const conv = openConv();
    if (!conv) return;
    const req = checklist.data?.guiSalesMoi?.conv === conv ? checklist.data.guiSalesMoi : null;
    if (req && !req.xong) return;
    const prev = checklist.askSales?.conv === conv ? checklist.askSales : null;
    checklist.askSales = {
      conv,
      group: button.dataset.askSales,
      note: prev?.note || "",
      handoff: Boolean(prev?.handoff),
      err: "",
    };
    checklist.salesMsg = "";
    checklist.redrawSales();
    queryPanel("#askSalesNote")?.focus();
  });
  onPanelClick("#askSalesUndo", (button) => submitUndoSales(button.dataset.conv));
  onPanelClick("#askSalesCancel", () => {
    checklist.askSales = null;
    checklist.redrawSales();
  });
  const note = queryPanel("#askSalesNote");
  keepCaretEnd(note);
  if (note) {
    note.oninput = () => {
      if (!checklist.askSales) return;
      checklist.askSales.note = note.value;
      clearNoteErrWhenOk(note, checklist.askSales, checklist.askSales.group === "gap" ? "gap" : "");
    };
    note.onkeydown = (event) => {
      if (event.key === "Enter" && !event.isComposing) sendSalesReq();
    };
  }
  const handoff = queryPanel("#askSalesHandoff");
  if (handoff) {
    handoff.onchange = () => {
      if (checklist.askSales) checklist.askSales.handoff = Boolean(handoff.checked);
    };
  }
  onPanelClick("#askSalesSend", () => sendSalesReq());
  const undo = queryPanel("#askSalesCancelSend");
  if (undo) {
    undo.onpointerdown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      undoAskSales();
    };
  }
  onPanelClick("#askSalesCancelSend", () => undoAskSales());

  function sendSalesReq() {
    const ask = checklist.askSales;
    if (!ask || ask.conv !== openConv()) {
      checklist.askSales = null;
      return checklist.redrawSales();
    }
    startAskSales(ask.group, ask.note, ask.handoff, getStudentName() || getActiveCustomerName(), ask.conv);
    if (checklist.askSales?.err) focusFieldEnd("askSalesNote", () => checklist.redrawSales());
  }
}

let getName = () => "";
// A whole-panel redraw would wipe what Sales is typing in the hand-over form ⇒ redraw this block only (unless "Yêu cầu đang chờ" tab is open).
checklist.redraw = () => {
  if (getPanelMode() === "sales" && (isSalesWaitingOpen() || isSalesFollowingOpen())) return requestRender();
  const waitTab = queryPanel('[data-sales-tab="wait"]');
  if (waitTab && hasChecklist()) {
    waitTab.innerHTML = salesWaitLabel(countSalesOpen());
  }
  const box = getPanelMode() === "gv" ? null : queryPanel("#askGv");
  if (!box) return requestRender();
  box.innerHTML = askGvHtml();
  bindAskGv(getName);
};

export function bindAskGv(getStudentName = () => "") {
  getName = getStudentName;
  bindRows();
  onPanelClick("[data-ask]", (button) => {
    if (button.disabled) return;
    const moi = checklist.data?.moi?.conv === openConv() ? checklist.data.moi : null;
    if (button.dataset.ask === "check") {
      if (isKindAsked(moi, "check")) return;
      return startAsk("check", "", getStudentName() || getActiveCustomerName());
    }
    if (isKindAsked(moi, "gap")) return;
    checklist.ask = { conv: openConv(), kind: "gap", note: "" };
    checklist.msg = "";
    checklist.redraw();
    queryPanel("#askNote")?.focus();
  });
  onPanelClick("#askUndo", (button) => submitUndo(button.dataset.conv));
  onPanelClick("#cskhSentToggle", () => {
    checklist.showCskhSent = !checklist.showCskhSent;
    checklist.redraw();
  });
  onPanelClick("#askCancel", () => {
    checklist.ask = null;
    checklist.redraw();
  });
  const note = queryPanel("#askNote");
  keepCaretEnd(note);
  if (note) {
    note.oninput = () => {
      if (!checklist.ask) return;
      checklist.ask.note = note.value;
      clearNoteErrWhenOk(note, checklist.ask, "gap");
    };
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
      undoAsk();
    };
  onPanelClick("#askCancelSend", () => undoAsk());
  if (queryPanel("[data-han]")) startCountdown();

  function sendGap() {
    const ask = checklist.ask;
    if (!ask || ask.conv !== openConv()) {
      checklist.ask = null;
      return checklist.redraw();
    }
    startAsk("gap", ask.note, getStudentName() || getActiveCustomerName(), ask.conv);
    if (checklist.ask?.err) focusFieldEnd("askNote", () => checklist.redraw());
  }
}
