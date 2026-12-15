// Draws the GV shift checklist, the "someone else is on this" notice, and the Sales / CSKH side (Nhờ GV, rows handed over).

import { appState, getPanelMode, isManager, onPanelClick, queryPanel, queryPanelAll, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";
import { getActiveConversationId, getActiveZaloConversationId } from "../shared/pancake-dom.js";
import {
  checklist,
  closeChecklist,
  hasChecklist,
  openAway,
  openConv,
  openChecklist,
  openTask,
  setPaused,
  submitAnswer,
  submitAsk,
  submitCheck,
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
const HANDED = { hoi: "hỏi ý", ql: "chuyển Quản lý", sales: "chuyển Sales" };

const clock = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(11, 16);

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
const clockText = (seconds) => {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
  const two = (n) => String(n).padStart(2, "0");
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
const stopCountdown = () => {
  clearInterval(ticker);
  ticker = null;
};
function startCountdown() {
  if (ticker || globalThis.document?.hidden) return;
  ticker = setInterval(() => {
    const spans = queryPanelAll(".cl-time[data-han]");
    if (!spans.length) return stopCountdown();
    tickClocks(spans);
  }, 1000);
}
// Tab not shown: stop; shown again: catch up at once and go on.
globalThis.document?.addEventListener?.("visibilitychange", () => {
  if (document.hidden) return stopCountdown();
  const spans = queryPanelAll(".cl-time[data-han]");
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

function renderExit(task) {
  if (checklist.exit?.conv !== task.conv) return "";
  const { kind, note, err } = checklist.exit;
  const undo = isManager() && task.nho ? `<button data-undo="${escapeHtml(task.conv)}">Rút yêu cầu của ${escapeHtml(task.nho.ai)}</button>` : "";
  return `<div class="cl-exit">${undo}${EXITS.map(([key, label, hint]) => `<button data-exit-kind="${key}" aria-pressed="${kind === key}"${hint ? ` title="${hint}"` : ""}>${label}</button>`).join("")}${
    kind
      ? `<input id="exitNote" maxlength="300" placeholder="${kind === "hoi" ? "Cần hỏi gì" : "Lý do"}" value="${escapeHtml(note)}"><button class="primary-btn" id="exitSend"${checklist.busy ? " disabled" : ""}>Gửi</button>`
      : ""
  }</div>${err ? `<p class="cl-note">${escapeHtml(err)}</p>` : ""}`;
}

function renderTask(task, kind) {
  const now = Date.now();
  const [label, tone] = GROUP[task.nhom] || ["", ""];
  const detail = [task.ghi || null, task.nhom === "gap" && task.lydo ? task.lydo : null, kind === "done" ? null : `chờ ${formatWait(now - task.tu)}`].filter(Boolean).join(" · ");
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

// Rows of mine that went past the deadline: the machine gave them straight to someone else (15/12 thầy).
function renderPassedOn() {
  const rows = checklist.data.chuyenDi || [];
  if (!rows.length) return "";
  return `<div class="cl-head">Đã chuyển · ${rows.length}</div>${rows
    .map((row) => {
      const to = row.den ? escapeHtml(row.den) : "chờ người nhận";
      return `<div class="cl-row is-passed${awayClass(row)}"><span class="cl-box" aria-label="Đã chuyển">→</span>${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${escapeHtml(row.loai)} · quá hạn · ${to}</span>`)}<span class="cl-time">${clock(row.luc)}</span></div>`;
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
      return `<div class="cl-row${awayClass(row)}">${nameCell(row, `<b>${escapeHtml(row.ten)}</b><span>${pageTag(row)}${escapeHtml(row.ai)} ${HANDED[row.kieu]}: ${escapeHtml(row.ghi)}</span>`)}<span class="cl-time">${formatWait(Date.now() - row.luc)}</span><button data-answer="${escapeHtml(row.conv)}">${answering ? "Thôi" : "Trả lời"}</button></div>${
        answering
          ? `<div class="cl-exit"><input id="answerNote" maxlength="300" placeholder="Dặn GV" value="${escapeHtml(checklist.answer.note)}"><button class="primary-btn" data-answer-send="tra"${checklist.busy ? " disabled" : ""}>Trả lại GV</button><button data-answer-send="xong"${checklist.busy ? " disabled" : ""}>Đã lo xong</button></div>`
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

function renderManagerBar() {
  const data = checklist.data;
  if (!isManager()) return "";
  const gone = checklist.viewGv && !(data.gvs || []).some((gv) => gv.id === checklist.viewGv);
  const goneOption = gone ? `<option value="" selected>${escapeHtml(checklist.viewGvName || "GV")} đã hết ca</option>` : "";
  const options = data.gvs?.length
    ? `<select id="checklistGv" aria-label="Xem checklist của">${goneOption}${data.gvs.map((gv) => `<option value="${escapeHtml(gv.id)}"${gv.id === data.ca?.id ? " selected" : ""}>${escapeHtml(gv.ten)}</option>`).join("")}</select>`
    : `<span class="muted">Chưa có GV trong ca</span>`;
  const reading = data.doc ? ` title="${data.doc} ca đang đọc"` : "";
  return `<div class="cl-manager">${options}<span class="muted"${reading}>${data.cho} ca chờ giao</span><button id="checklistPause">${data.dung ? "Giao lại" : "Tạm dừng giao"}</button></div>${renderOldRows()}`;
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
  if (!data.ca) return `<div class="cl">${head}${isManager() ? "" : `<p class="note-text">Đang ngoài ca.</p>`}</div>`;
  const { ca, giu, ke, xong } = data;
  const share = ca.dich ? Math.min(100, (ca.wu / ca.dich) * 100) : 0;
  const late = ca.tre ? `<p class="note-text">Vào ca trễ ${ca.tre} phút · ca tới ${clock(ca.den)}</p>` : "";
  startCountdown();
  return `<div class="cl">${head}
    <div class="cl-shift"><b>Ca ${clock(ca.tu)} – ${clock(ca.den)}</b><span>${decimal(ca.wu)} / ${ca.dich} WU</span></div>
    <div class="cl-bar" role="progressbar" aria-valuenow="${Math.round(share)}" aria-valuemin="0" aria-valuemax="100" aria-label="Khẩu phần ca"><i style="width:${share}%"></i></div>${late}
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
  return [...(data.giu || []), ...(data.xong || []), ...(data.chuyen || []), ...(data.lau || []), ...(data.chuyenDi || []), ...(data.rut || [])].find((row) => row.conv === conv);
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
    checklist.exit = checklist.exit?.conv === button.dataset.exit ? null : { conv: button.dataset.exit, kind: null, note: "" };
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
    note.onkeydown = (event) => event.key === "Enter" && !event.isComposing && submitExit();
  }
  onPanelClick("#exitSend", () => submitExit());
  onPanelClick("#checklistPause", () => setPaused(!checklist.data.dung));
  onPanelClick("#oldRowsBtn", () => {
    checklist.showOld = !checklist.showOld;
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

/** 15/12 thầy: "có lưu lại ai gửi request ko? … cần có nút hoàn tác … nêu rõ cái này đc phân bổ cho GV nào". */
export function renderAskStatus(open = checklist.data?.moi) {
  if (!open?.nho || !open.conv || open.conv !== openConv()) return "";
  const what = open.nho.viec === "check" ? "check trình độ" : "trả lời gấp";
  const where =
    open.tt === "giu"
      ? `đã giao cho <b>${escapeHtml(open.ten)}</b> · hạn ${clock(open.han)}${open.qua ? ` · <span title="Chưa có người khác trong ca">quá hạn</span>` : ""}`
      : `chờ GV nhận${open.ly ? `: ${escapeHtml(open.ly)}` : ""}`;
  const undo = open.coRut ? ` <button class="link-btn" id="askUndo" data-conv="${escapeHtml(open.conv)}"${checklist.busy ? " disabled" : ""}>Hoàn tác</button>` : "";
  return `<p class="cl-asked">${escapeHtml(open.nho.ai)} yêu cầu ${what} lúc ${clock(open.nho.luc)} · ${where}${undo}</p>`;
}

function askGvHtml() {
  if (!hasChecklist() || !["sales", "cskh"].includes(getPanelMode())) return "";
  const conv = openConv();
  // 4: a form opened for another conversation closes on the first draw after the switch
  if (checklist.ask && checklist.ask.conv !== conv) checklist.ask = null;
  const moi = conv && checklist.data.moi?.conv === conv ? checklist.data.moi : null; // 1: never a line of the previous customer
  const status = moi ? renderAskStatus(moi) : "";
  const holder = !status && moi?.tt === "giu" ? `<span class="muted">${escapeHtml(moi.ten)} đang giữ</span>` : "";
  const ask = checklist.ask;
  // 15/12 thầy: "nút bấm Request Check trình độ để bấm một phát là lệnh đi thẳng qua phân công GV".
  const asked = moi?.nhoCheck;
  const check = asked ? "" : `<button id="checkNow"${checklist.busy ? " disabled" : ""}>Request Check trình độ</button>`;
  // Sales: one-press level check + urgent form (15/12). CSKH keeps the earlier form: thầy asked the button for Sales only.
  const sales = getPanelMode() === "sales";
  const kinds = sales
    ? ""
    : `<button data-ask-kind="check" aria-pressed="${ask?.kind === "check"}">Check trình độ</button><button data-ask-kind="gap" aria-pressed="${ask?.kind === "gap"}">Trả lời gấp</button>`;
  const form = !conv
    ? ""
    : ask
      ? `<div class="cl-exit">${kinds}<input id="askNote" maxlength="300" placeholder="Dặn GV" value="${escapeHtml(ask.note)}"><button class="primary-btn" id="askSend"${ask.kind && !checklist.busy ? "" : " disabled"}>Gửi yêu cầu</button><button class="link-btn" id="askCancel">Thôi</button></div>${ask.kind ? "" : `<p class="muted">Chọn loại yêu cầu</p>`}`
      : sales
        ? `<div class="cl-ask">${check}<button id="askOpen">Yêu cầu trả lời gấp</button>${asked ? "" : holder}</div>`
        : `<div class="cl-ask"><button id="askOpen">Gửi yêu cầu</button>${holder}</div>`;
  const note = checklist.msg ? `<p class="cl-note">${escapeHtml(checklist.msg)}</p>` : "";
  return form || note || status || checklist.data.chuyen?.length ? `<div class="cl">${note}${status}${form}${getPanelMode() === "sales" ? renderHandedOver() : ""}</div>` : "";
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
  onPanelClick("#checkNow", () => submitCheck(getStudentName()));
  onPanelClick("#askUndo", (button) => submitUndo(button.dataset.conv));
  onPanelClick("#askOpen", () => {
    checklist.ask = { conv: openConv(), kind: getPanelMode() === "sales" ? "gap" : null, note: "" };
    checklist.msg = "";
    checklist.redraw();
    queryPanel("#askNote")?.focus();
  });
  onPanelClick("[data-ask-kind]", (button) => {
    checklist.ask.kind = button.dataset.askKind;
    checklist.redraw();
    queryPanel("#askNote")?.focus();
  });
  onPanelClick("#askCancel", () => {
    checklist.ask = null;
    checklist.redraw();
  });
  const note = queryPanel("#askNote");
  if (note) note.oninput = () => checklist.ask && (checklist.ask.note = note.value);
  onPanelClick("#askSend", () => submitAsk(getStudentName()));
}
