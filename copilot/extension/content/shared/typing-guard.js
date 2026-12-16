// 15/12 UỶ BAN KIỂM TRA đợt 2, mục chung: chữ đang gõ và con trỏ không được mất khi khung vẽ lại.
// Cả khung được dựng lại từ đầu mỗi lần vẽ; máy tự vẽ lại nhiều lúc (đọc lại hội thoại, danh sách nhắc, việc hôm nay…).
// Cách chặn chung cho mọi Sở (index.js đã gắn vào appState.render, nên requestRender() nào cũng qua đây):
//  1. Người đang gõ trong một ô của khung (gõ trong 1,5 giây gần nhất, ô vẫn đang chọn) ⇒ lần vẽ lại chờ tới khi ngừng gõ
//     hoặc rời ô; nhiều lần xin vẽ trong lúc chờ gộp thành một.
//  2. Khi vẽ: ô đang chọn (theo id) được chọn lại, giữ chỗ con trỏ; bản vẽ mới để trống ô đó thì trả lại chữ đang gõ.
// Ô muốn được giữ thì phải có id cố định. Bấm nút, chọn danh sách thả xuống: không bị chặn.

import { appState } from "./app-state.js";

export const TYPING_HOLD_MS = 1500;
const defaultRoot = () => appState.root;
const TEXT_INPUT = /^(text|search|email|tel|url|number|password|)$/i;

export function getEditableInPanel(root) {
  const el = root?.activeElement;
  if (!el) return null;
  if (el.tagName === "TEXTAREA" || el.isContentEditable) return el;
  return el.tagName === "INPUT" && TEXT_INPUT.test(el.getAttribute?.("type") || "") ? el : null;
}

// Hai hàm dưới do SỞ CÔNG THƯƠNG làm trước cho form Tạo hồ sơ (sales/form-fields.js, 15/12), nay đưa lên đây cho mọi khung.
/** Mỗi lần gõ, chữ trong ô ghi ngay vào bộ nhớ của khung (`state[key]`), để lần vẽ lại sau không dựng ô từ chữ cũ.
 *  `fields` = [[selector, key, onType?], ...]. Gọi sau mỗi lần vẽ (ô mới). */
export function keepTyped(state, fields, root = defaultRoot()) {
  for (const [selector, key, onType] of fields) {
    const element = root?.querySelector?.(selector);
    if (!element) continue;
    element.addEventListener("input", () => {
      state[key] = element.value; // cắt khoảng trắng lúc đọc thật, để dấu cách đang gõ không mất
      onType?.(element.value);
    });
  }
}

/** Nhớ ô đang gõ (theo id) và chỗ con trỏ; trả về hàm gọi sau khi vẽ để chọn lại ô đó.
 *  Bản vẽ mới để trống ô đang gõ thì trả lại chữ đang gõ. */
export function rememberTyping(root = defaultRoot()) {
  const element = getEditableInPanel(root);
  if (!element?.id) return () => {};
  const editable = element.isContentEditable;
  const value = element.value;
  let start = null;
  let end = null;
  try {
    start = element.selectionStart;
    end = element.selectionEnd;
  } catch {} // ô kiểu number không có con trỏ
  return () => {
    const again = root?.getElementById?.(element.id) || root?.querySelector?.(`#${element.id}`);
    if (!again || again.disabled || again.hidden) return;
    if (!editable && again.value === "" && value) again.value = value;
    if (again === root.activeElement) return;
    again.focus?.({ preventScroll: true });
    if (editable || start == null) return;
    try {
      const length = again.value.length;
      again.setSelectionRange(Math.min(start, length), Math.min(end ?? start, length));
    } catch {}
  };
}

/** Vẽ ngay, giữ ô đang gõ và con trỏ. */
export function drawKeepingCaret(root, draw) {
  const restore = rememberTyping(root);
  draw();
  restore();
}

/** Trả về hàm vẽ đã có chặn. `getRoot()` = shadow root của khung, `draw()` = hàm vẽ cả khung. */
export const COMPOSE_MAX_MS = 10e3;
export function createGuardedRender(getRoot, draw, { holdMs = TYPING_HOLD_MS, composeMaxMs = COMPOSE_MAX_MS, now = () => Date.now() } = {}) {
  let lastTypedAt = 0;
  let timer = null;
  // 16/12: a word still being composed by the Vietnamese IME (Telex "u"+"w" before it is committed). Redrawing under a
  // composition swaps the field mid-word and the IME commits the word a second time ("loư" → "loưư").
  // TRUNG ƯƠNG: some IMEs never send compositionend ⇒ a composition counts for at most COMPOSE_MAX_MS, and leaving the
  // field (focusout) or a redraw that loses the field ends it, so countdowns and lists never freeze.
  let composingSince = 0;
  const composing = () => composingSince > 0 && now() - composingSince < composeMaxMs;
  const isTyping = () => Boolean(getEditableInPanel(getRoot())) && (composing() || now() - lastTypedAt < holdMs);
  const wait = () => (composing() ? Math.max(20, Math.min(holdMs, composeMaxMs - (now() - composingSince)) + 20) : Math.max(20, holdMs - (now() - lastTypedAt) + 20));
  function run() {
    timer = null;
    if (isTyping()) {
      timer = setTimeout(run, wait());
      return;
    }
    composingSince = 0; // drawn: whatever was being composed is over
    drawKeepingCaret(getRoot(), draw);
  }
  function render() {
    if (timer) return; // đã có một lần vẽ đang chờ
    if (isTyping()) timer = setTimeout(run, wait());
    else {
      composingSince = 0;
      drawKeepingCaret(getRoot(), draw);
    }
  }
  render.noteTyping = () => {
    lastTypedAt = now();
  };
  // compositionstart: hold; compositionend: counts as a keystroke, so the usual 1.5 s wait follows
  render.noteComposing = (on) => {
    composingSince = on ? now() : 0;
    lastTypedAt = now();
  };
  // Rời ô: vẽ lần đang chờ ngay (focusout chạy trước khi ô mới được chọn, nên đợi một nhịp).
  render.flush = () => {
    composingSince = 0;
    if (!timer) return;
    clearTimeout(timer);
    timer = setTimeout(run, 0);
  };
  render.isWaiting = () => Boolean(timer);
  return render;
}

/** Gắn vào khung: mọi lần gõ trong khung đều được ghi nhận. */
export function installTypingGuard(root, render) {
  root.addEventListener("input", () => render.noteTyping(), true);
  root.addEventListener("compositionstart", () => render.noteComposing?.(true), true);
  root.addEventListener("compositionend", () => render.noteComposing?.(false), true);
  root.addEventListener("focusout", () => render.flush(), true);
}
