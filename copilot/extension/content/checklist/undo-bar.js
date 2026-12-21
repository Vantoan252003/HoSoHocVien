// BÍ THƯ 17/12 (bài học 6; Uỷ ban báo HỎNG ở Gửi yêu cầu cho Sales, Check trình độ / Phản hồi gấp, Kích hoạt khoá):
// mọi đếm ngược 10 giây trước khi gửi lệnh có MỘT thanh Hoàn tác chung, nằm ngay dưới phần đầu khung, ở mọi tab và mọi
// hội thoại. Đổi tab hay đổi hội thoại thì vẫn thấy nút, vẫn huỷ được trước khi lệnh đi.
// Dòng nào đang có nút Hoàn tác ngay trong khối của nó trên màn hình thì thanh ẩn dòng đó (không hiện hai chỗ).
// Thanh tự cập nhật tại chỗ (thêm, bớt dòng, vòng đếm) mỗi 250 ms khi còn đếm, nên không cần vẽ lại cả khung.
// Chỉ nhập app-state, countdown-ring, dom: panel-header.js nhập được file này mà không tạo vòng nhập.

import { appState, queryPanel, queryPanelAll, requestRender } from "../shared/app-state.js";
import { renderCountdownRing } from "../shared/countdown-ring.js";
import { escapeHtml } from "../shared/dom.js";

const sources = [];
/**
 * Một nguồn đếm ngược: hàm trả về danh sách dòng đang đếm
 * { key, label, endsAt, seconds, inline?: bộ chọn nút Hoàn tác trong khối gốc, cancel(): true nếu đã huỷ, after?() }.
 */
export function registerUndoSource(fn) {
  if (!sources.includes(fn)) sources.push(fn);
  wakeUndoBar();
}

export function undoEntries() {
  const out = [];
  for (const fn of sources) {
    try {
      for (const entry of fn() || []) if (entry && entry.endsAt > Date.now() - 1000) out.push(entry);
    } catch {} // một nguồn lỗi không được làm mất nút Hoàn tác của nguồn khác
  }
  return out;
}

const BAR_STYLE = "margin:6px 12px 0;display:flex;flex-direction:column;gap:6px";
const ROW_STYLE =
  "padding:6px 10px;background:#fdf3f3;border:1px solid #e8bcbc;border-radius:8px;display:flex;align-items:center;justify-content:space-between;gap:8px";
const BTN_STYLE = "width:auto;min-height:28px;flex:none";

const GONE_STYLE = ";opacity:.4;pointer-events:none";
const rowHtml = (entry, hidden, gone = false) =>
  `<div data-undo-row="${escapeHtml(entry.key)}"${gone ? ' data-undo-gone="1"' : ""} style="${ROW_STYLE}${hidden ? ";display:none" : ""}${gone ? GONE_STYLE : ""}"${hidden ? " hidden" : ""}><div style="display:flex;align-items:center;gap:8px;min-width:0"><div class="countdown-ring-row" data-undo-ring="${escapeHtml(entry.key)}" style="margin:0" title="Bấm Hoàn tác nếu muốn dừng">${renderCountdownRing(entry.endsAt, entry.seconds || 10)}</div><span style="font-size:12px;color:#1f2328">${escapeHtml(entry.label)}</span></div><button class="primary-btn danger-btn" style="${BTN_STYLE}" data-undo-bar="${escapeHtml(entry.key)}"${gone ? " disabled" : ""}>Hoàn tác</button></div>`;

// Nút trong khối gốc phải đang thật sự hiện trên màn hình (TƯ 17/12 điều 4): khối bị lớp giữ chữ hoãn vẽ, bị ẩn,
// hay chưa có thì thanh vẫn hiện dòng đó. Không bao giờ để cả hai chỗ cùng không có nút.
const inlineShown = (entry) => {
  const el = entry.inline && queryPanel(entry.inline);
  if (!el || !el.isConnected || el.hidden || el.disabled) return false;
  return typeof el.getClientRects !== "function" || el.getClientRects().length > 0;
};

// Uỷ ban 17/12 V7: dòng và thanh có display:flex viết thẳng trong style ⇒ thuộc tính hidden không đủ, phải đặt style.display.
function show(el, on) {
  el.hidden = !on;
  el.style.display = on ? "flex" : "none";
}

// Uỷ ban 17/12 V8: dòng vừa HẾT GIỜ không rút ngay (các dòng dưới sẽ nhảy lên, bấm hụt): làm mờ, khoá nút, giữ chỗ
// thêm 1 giây rồi mới rút, kể cả khi cả khung vẽ lại đúng lúc đó. Dòng người vừa bấm Hoàn tác ở thanh, hay dòng đang
// ẩn (nút nằm trong khối gốc), thì rút ngay. Dòng mới luôn thêm ở dưới cùng, nên dòng cũ không bị đẩy xuống.
// Uỷ ban 18/12 lượt 6: nhiều dòng chồng, dòng trên hết giờ, 1 giây sau các dòng dưới nhảy lên ⇒ bấm chậm thì giữ nhầm
// người. Nay dòng hết giờ giữ chỗ (mờ, khoá) chừng nào bên dưới nó còn dòng đang đếm hiện trên thanh: dòng đang đếm
// không bao giờ bị kéo lên. Dòng hết giờ chỉ rút khi bên dưới không còn gì đang đếm (rút thì không ai bị dời chỗ).
const HOLD_MS = 1000;
const justCancelled = new Set();
let shown = []; // [{ key, entry, goneAt, hid }] theo thứ tự trên màn hình

function reconcile() {
  const entries = appState.user ? undoEntries() : [];
  if (!entries.length) {
    shown = [];
    justCancelled.clear();
    return shown;
  }
  const now = Date.now();
  const live = new Map(entries.map((entry) => [entry.key, entry]));
  shown = shown.filter((row) => {
    const entry = live.get(row.key);
    if (entry) {
      if (row.goneAt) return false; // cùng việc vừa bắt đầu lại: dòng mới ở dưới
      row.entry = entry;
      return true;
    }
    if (justCancelled.has(row.key) || row.hid) return false;
    row.goneAt ??= now;
    return true;
  });
  // rút dòng hết giờ từ dưới lên: chỉ rút khi đã quá HOLD_MS và không còn dòng đang đếm nào hiện bên dưới
  let liveBelow = false;
  for (let i = shown.length - 1; i >= 0; i--) {
    const row = shown[i];
    if (!row.goneAt) {
      if (!row.hid) liveBelow = true;
      continue;
    }
    if (!liveBelow && now - row.goneAt >= HOLD_MS) shown.splice(i, 1);
  }
  for (const entry of entries)
    if (!shown.some((row) => row.key === entry.key && !row.goneAt)) shown.push({ key: entry.key, entry, goneAt: null, hid: false });
  justCancelled.clear();
  return shown;
}

/** Gọi trong phần đầu khung (panel-header.js). Rỗng khi không có gì đang đếm. */
export function renderUndoBar() {
  if (!appState.user) return ""; // TƯ 17/12 điều 1: chưa đăng nhập thì không có thanh
  const rows = reconcile();
  if (!rows.length) return "";
  wakeUndoBar();
  // ẩn/hiện từng dòng theo lần đo gần nhất; bindUndoBar → syncUndoBar đo lại ngay sau khi khung mới lên
  const visible = rows.some((row) => row.goneAt || !row.hid);
  return `<div id="undoBar" style="${BAR_STYLE}${visible ? "" : ";display:none"}"${visible ? "" : " hidden"}>${rows.map((row) => rowHtml(row.entry, !row.goneAt && row.hid, Boolean(row.goneAt))).join("")}</div>`;
}

function cancelByKey(key) {
  const entry = undoEntries().find((x) => x.key === key);
  if (!entry || !entry.cancel()) return false;
  justCancelled.add(key);
  if (entry.after) entry.after();
  else requestRender();
  syncUndoBar();
  return true;
}

// TƯ 17/12 điều 2: nghe MỘT lần ở #undoBar rồi tìm dòng được bấm, nên nhịp cập nhật hay thêm, bớt dòng giữa lúc nhấn
// không làm trượt cú bấm. Hoàn tác ngay lúc nhấn xuống (bên an toàn); click chỉ là đường dự phòng cho bàn phím.
function listen(bar) {
  if (!bar || bar.dataset.undoBound) return;
  bar.dataset.undoBound = "1";
  const hit = (event) => {
    const button = event.target?.closest?.("[data-undo-bar]");
    if (button) cancelByKey(button.dataset.undoBar);
  };
  bar.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    hit(event);
  });
  bar.addEventListener("click", hit);
}

/** Gọi sau khi vẽ phần đầu khung: gắn nghe bấm, ẩn dòng đang có nút trong khối gốc. */
export function bindUndoBar() {
  listen(queryPanel("#undoBar"));
  syncUndoBar();
}

/** Cập nhật thanh tại chỗ: thêm, bớt dòng, vòng đếm, ẩn dòng đang có trong khối gốc. */
export function syncUndoBar() {
  const root = appState.root;
  if (!root) return;
  const rows = reconcile();
  let bar = queryPanel("#undoBar");
  if (!rows.length) {
    bar?.remove();
    return;
  }
  tickInlineRings();
  if (!bar) {
    const header = queryPanel(".header");
    if (!header) return;
    header.insertAdjacentHTML("afterend", `<div id="undoBar" style="${BAR_STYLE}"></div>`);
    bar = queryPanel("#undoBar");
  }
  listen(bar);
  const want = new Map(rows.map((row) => [row.key, row]));
  bar.querySelectorAll("[data-undo-row]").forEach((el) => {
    const row = want.get(el.dataset.undoRow);
    if (!row || (!row.goneAt && el.dataset.undoGone)) el.remove();
  });
  for (const row of rows) {
    let el = [...bar.querySelectorAll("[data-undo-row]")].find((x) => x.dataset.undoRow === row.key);
    if (!el) {
      bar.insertAdjacentHTML("beforeend", rowHtml(row.entry, false, Boolean(row.goneAt)));
      el = bar.lastElementChild;
    }
    if (row.goneAt) {
      if (!el.dataset.undoGone) {
        el.dataset.undoGone = "1";
        el.style.opacity = ".4";
        el.style.pointerEvents = "none";
        const button = el.querySelector("[data-undo-bar]");
        if (button) button.disabled = true;
      }
      continue; // giữ nguyên chỗ, không đổi gì nữa
    }
    row.hid = inlineShown(row.entry);
    show(el, !row.hid);
    const ring = el.querySelector("[data-undo-ring]");
    if (ring) ring.innerHTML = renderCountdownRing(row.entry.endsAt, row.entry.seconds || 10);
  }
  show(bar, rows.some((row) => row.goneAt || !row.hid));
}

let timer = null;
/** Có đếm ngược mới: bật nhịp cập nhật thanh; hết đếm thì nhịp tự tắt. */
export function wakeUndoBar() {
  if (timer) return;
  timer = setInterval(() => {
    syncUndoBar();
    if (!undoEntries().length) {
      clearInterval(timer);
      timer = null;
    }
  }, 250);
}

// Vòng đếm trong khối gốc không có nhịp riêng (Trả lại GV / Đã lo xong, Gỡ theo dõi): đánh dấu
// data-undo-ends="<ms>" (+ data-undo-secs) thì nhịp 250 ms của thanh chung vẽ lại vòng; thêm data-undo-text thì chỉ ghi số giây.
function tickInlineRings() {
  queryPanelAll("[data-undo-ends]").forEach((el) => {
    const endsAt = Number(el.dataset.undoEnds);
    el.innerHTML = el.dataset.undoText !== undefined
      ? String(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)))
      : renderCountdownRing(endsAt, Number(el.dataset.undoSecs) || 10);
  });
}
