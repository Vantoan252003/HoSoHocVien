// Draws the GV shift checklist, the "someone else is on this" notice, and the Sales / CSKH side (Nhờ GV, rows handed over).

import { appState, getPanelMode, isManager, onPanelClick, queryPanel, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";
import {
  checklist,
  closeChecklist,
  hasChecklist,
  openChecklist,
  openTask,
  setPaused,
  submitAnswer,
  submitAsk,
  submitExit,
  viewGv,
} from "./checklist-store.js";

const GROUP = { gap: ["Gấp", "is-urgent"], ton: ["Tồn", "is-late"], check: ["", "is-check"], cua: ["Học viên của bạn", "is-mine"] };
const EXITS = [
  ["hoi", "Hỏi ý, vẫn giữ ca"],
  ["ql", "Chuyển Quản lý"],
  ["sales", "Chuyển Sales"],
  ["khong", "Không cần trả lời"],
];
const HANDED = { hoi: "hỏi ý", ql: "chuyển Quản lý", sales: "chuyển Sales" };

const clock = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(11, 16);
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
  const { kind, note } = checklist.exit;
  return `<div class="cl-exit">${EXITS.map(([key, label]) => `<button data-exit-kind="${key}" aria-pressed="${kind === key}">${label}</button>`).join("")}${
    kind
      ? `<input id="exitNote" maxlength="300" placeholder="${kind === "hoi" ? "Cần hỏi gì" : "Lý do"}" value="${escapeHtml(note)}"><button class="primary-btn" id="exitSend"${checklist.busy ? " disabled" : ""}>Gửi</button>`
      : ""
  }</div>`;
}

function renderTask(task, kind) {
  const now = Date.now();
  const [label, tone] = GROUP[task.nhom] || ["", ""];
  const detail = [task.ghi || null, kind === "done" ? null : `chờ ${formatWait(now - task.tu)}`].filter(Boolean).join(" · ");
  const work = task.nhom === "check" ? `<i class="is-check">${escapeHtml(task.loai)}</i>` : `${label ? `<i class="${tone}">${label}</i>` : ""}${escapeHtml(task.loai)}`;
  const info = `<b>${escapeHtml(task.ten)}</b><span>${work}${detail ? ` · ${escapeHtml(detail)}` : ""}</span>`;
  if (kind === "next") return `<div class="cl-row is-next"><span class="cl-box"></span><span class="cl-name">${info}</span></div>`;
  if (kind === "done")
    return `<div class="cl-row is-done"><span class="cl-box" aria-label="Đã xong">✓</span><button class="cl-name" data-open-task="${escapeHtml(task.conv)}">${info}</button><span class="cl-time">${clock(task.luc)}</span></div>`;
  const left = Math.ceil((task.han - now) / 60e3);
  const time = task.hoi ? "đang hỏi ý" : left > 0 ? `${left} phút` : "quá hạn";
  return `<div class="cl-row${task.conv === appState.activeConvId ? " is-open" : ""}"><span class="cl-box" title="Máy tự tick khi thấy đã trả lời trên Pancake"></span>
    <button class="cl-name" data-open-task="${escapeHtml(task.conv)}">${info}</button>
    <span class="cl-time${!task.hoi && left <= 5 ? " is-urgent" : ""}">${time}</span>
    <button class="cl-more" data-exit="${escapeHtml(task.conv)}" aria-expanded="${checklist.exit?.conv === task.conv}" aria-label="Không làm được ca này" title="Không làm được ca này">⋯</button></div>${renderExit(task)}`;
}

// Rows a GV passed on or asked about. Manager sees all, Sales sees their own.
function renderHandedOver() {
  const rows = checklist.data?.chuyen || [];
  if (!rows.length) return "";
  return `<div class="cl-head">GV cần hỗ trợ · ${rows.length}</div>${rows
    .map((row) => {
      const answering = checklist.answer?.conv === row.conv;
      return `<div class="cl-row"><button class="cl-name" data-open-task="${escapeHtml(row.conv)}"><b>${escapeHtml(row.ten)}</b><span>${escapeHtml(row.ai)} ${HANDED[row.kieu]}: ${escapeHtml(row.ghi)}</span></button><span class="cl-time">${formatWait(Date.now() - row.luc)}</span><button data-answer="${escapeHtml(row.conv)}">${answering ? "Thôi" : "Trả lời"}</button></div>${
        answering
          ? `<div class="cl-exit"><input id="answerNote" maxlength="300" placeholder="Lời dặn cho GV" value="${escapeHtml(checklist.answer.note)}"><button class="primary-btn" data-answer-send="tra"${checklist.busy ? " disabled" : ""}>Trả lại GV</button><button data-answer-send="xong"${checklist.busy ? " disabled" : ""}>Đã lo xong</button></div>`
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
    ? rows.map((row) => `<div class="cl-row"><button class="cl-name" data-open-task="${escapeHtml(row.conv)}"><b>${escapeHtml(row.ten)}</b><span>chờ ${formatWait(Date.now() - row.tu)}</span></button></div>`).join("")
    : "";
  return `<button class="link-btn" id="oldRowsBtn" aria-expanded="${checklist.showOld}">${rows.length} ca chờ quá 3 ngày, máy không tự giao ${checklist.showOld ? "▾" : "▸"}</button>${list}`;
}

function renderManagerBar() {
  const data = checklist.data;
  if (!isManager()) return "";
  const options = data.gvs?.length
    ? `<select id="checklistGv" aria-label="Xem checklist của">${data.gvs.map((gv) => `<option value="${escapeHtml(gv.id)}"${gv.id === data.ca?.id ? " selected" : ""}>${escapeHtml(gv.ten)}</option>`).join("")}</select>`
    : `<span class="muted">Chưa có GV trong ca</span>`;
  return `<div class="cl-manager">${options}<span class="muted">${data.cho} ca chờ giao</span><button id="checklistPause">${data.dung ? "Giao lại" : "Tạm dừng giao"}</button></div>${renderOldRows()}`;
}

export function renderChecklist() {
  const data = checklist.data;
  const notices = [
    data.thu ? "Bản chạy thử: chưa giao cho GV nào, bot vẫn chạy như cũ." : "",
    data.dung ? `${data.dung.ai} tạm dừng giao việc từ ${clock(data.dung.luc)}.` : "",
    data.cu ? "Máy chưa đọc được tin mới trên Pancake nên tạm chưa giao thêm." : "",
    data.loi ? `${data.loi}, tạm chưa giao thêm.` : "",
    checklist.error,
    checklist.msg,
  ].filter(Boolean);
  const head = `${notices.map((text) => `<p class="cl-note">${escapeHtml(text)}</p>`).join("")}${renderManagerBar()}${renderHandedOver()}`;
  if (!data.ca) return `<div class="cl">${head}${isManager() ? "" : `<p class="note-text">Bạn đang ngoài ca. Vào ca thì việc tự hiện ở đây.</p>`}</div>`;
  const { ca, giu, ke, xong } = data;
  const share = ca.dich ? Math.min(100, (ca.wu / ca.dich) * 100) : 0;
  return `<div class="cl">${head}
    <div class="cl-shift"><b>Ca ${clock(ca.tu)} – ${clock(ca.den)}</b><span>${decimal(ca.wu)} / ${ca.dich} WU</span></div>
    <div class="cl-bar" role="progressbar" aria-valuenow="${Math.round(share)}" aria-valuemin="0" aria-valuemax="100" aria-label="Khẩu phần ca"><i style="width:${share}%"></i></div>
    <div class="cl-head">Đang giữ</div>${giu.length ? giu.map((task) => renderTask(task, "now")).join("") : `<p class="note-text">Chưa có ca nào.</p>`}
    ${ke.length ? `<div class="cl-head">Kế tiếp</div>${ke.map((task) => renderTask(task, "next")).join("")}` : ""}
    ${xong.length ? `<div class="cl-head">Đã xong · ${xong.length}</div>${xong.map((task) => renderTask(task, "done")).join("")}` : ""}</div>`;
}

// On Bối cảnh / Soạn trả lời: the open conversation belongs to somebody else right now.
export function renderHolderNotice() {
  const open = checklist.data?.moi;
  if (!hasChecklist() || checklist.data.thu || open?.tt !== "giu" || open.id === appState.user?.id) return "";
  return `<p class="cl-note" id="holderNotice"><b>${escapeHtml(open.ten)}</b> đang giữ ca này, hạn ${clock(open.han)}.</p>`;
}

const rowOf = (conv) => {
  const data = checklist.data || {};
  return [...(data.giu || []), ...(data.xong || []), ...(data.chuyen || []), ...(data.lau || [])].find((row) => row.conv === conv);
};

function bindRows() {
  onPanelClick("[data-open-task]", (button) => {
    const row = rowOf(button.dataset.openTask);
    if (row) openTask(row);
  });
  onPanelClick("[data-answer]", (button) => {
    checklist.answer = checklist.answer?.conv === button.dataset.answer ? null : { conv: button.dataset.answer, note: "" };
    checklist.redraw();
    queryPanel("#answerNote")?.focus();
  });
  onPanelClick("[data-answer-send]", (button) => submitAnswer(button.dataset.answerSend));
  const note = queryPanel("#answerNote");
  if (note) note.oninput = () => (checklist.answer.note = note.value);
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
    note.oninput = () => (checklist.exit.note = note.value);
    note.onkeydown = (event) => event.key === "Enter" && !event.isComposing && submitExit();
  }
  onPanelClick("#exitSend", () => submitExit());
  onPanelClick("#checklistPause", () => setPaused(!checklist.data.dung));
  onPanelClick("#oldRowsBtn", () => {
    checklist.showOld = !checklist.showOld;
    requestRender();
  });
  const select = queryPanel("#checklistGv");
  if (select) select.onchange = () => viewGv(select.value);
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

function askGvHtml() {
  if (!hasChecklist() || !["sales", "cskh"].includes(getPanelMode())) return "";
  const conv = appState.activeConvId;
  const holder = checklist.data.moi?.tt === "giu" ? `<span class="muted">${escapeHtml(checklist.data.moi.ten)} đang giữ</span>` : "";
  const ask = checklist.ask;
  const form = !conv
    ? ""
    : ask
      ? `<div class="cl-exit"><button data-ask-kind="check" aria-pressed="${ask.kind === "check"}">Check trình độ</button><button data-ask-kind="gap" aria-pressed="${ask.kind === "gap"}">Trả lời gấp</button><input id="askNote" maxlength="300" placeholder="Dặn GV (không bắt buộc)" value="${escapeHtml(ask.note)}"><button class="primary-btn" id="askSend"${ask.kind && !checklist.busy ? "" : " disabled"}>Nhờ GV</button><button class="link-btn" id="askCancel">Thôi</button></div>`
      : `<div class="cl-ask"><button id="askOpen">Nhờ GV</button>${holder}</div>`;
  const note = checklist.msg ? `<p class="cl-note">${escapeHtml(checklist.msg)}</p>` : "";
  return form || note || checklist.data.chuyen?.length ? `<div class="cl">${note}${form}${getPanelMode() === "sales" ? renderHandedOver() : ""}</div>` : "";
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
  onPanelClick("#askOpen", () => {
    checklist.ask = { conv: appState.activeConvId, kind: null, note: "" };
    checklist.msg = "";
    checklist.redraw();
  });
  onPanelClick("#askCancel", () => {
    checklist.ask = null;
    checklist.redraw();
  });
  onPanelClick("[data-ask-kind]", (button) => {
    checklist.ask.kind = button.dataset.askKind;
    checklist.redraw();
    queryPanel("#askNote")?.focus();
  });
  const note = queryPanel("#askNote");
  if (note) note.oninput = () => (checklist.ask.note = note.value);
  onPanelClick("#askSend", () => submitAsk(getStudentName()));
}
