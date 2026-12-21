// Safe read/insert interactions with the Pancake page DOM.
// Never mutates Pancake's React-managed DOM tree (keeps host overlay mounted directly on document.body).

import { PANCAKE_SELECTORS } from "./constants.js";
import { askStateBeforeReload, confirmLeaveBefore } from "./unread-guard.js";

function detectCurrentPageId() {
  const segment = globalThis.location?.pathname?.split("/")[1] || "";
  if (/^\d+$/.test(segment)) return segment;
  const img = document.querySelector("#messageCol img[src*='/api/v1/pages/']");
  const fromImg = img && /\/api\/v1\/pages\/(\d+)\//.exec(img.getAttribute("src") || "");
  if (fromImg) return fromImg[1];
  const firstRow = document.querySelector(PANCAKE_SELECTORS.conversationListItem)?.closest("div[id]");
  const prefix = firstRow?.id?.split("_")[0] || "";
  return /^\d+$/.test(prefix) ? prefix : null;
}

export function getActiveConversationId() {
  const pattern = PANCAKE_SELECTORS.conversationIdPattern;
  const row = document.querySelector(PANCAKE_SELECTORS.selectedRow)?.closest("div[id]");
  if (row && pattern.test(row.id)) return row.id;
  // Khi mở hội thoại cũ qua ?c_id= (không nằm trong 25 dòng đầu cột trái): Pancake mở khung chat rồi xoá ?c_id= khỏi URL,
  // cột trái không có .selected ⇒ đọc từ ?c_id= (lúc mới nạp) hoặc từ avatar khách đang mở ở #messageCol + mã trang.
  const fromUrl = new URLSearchParams(globalThis.location?.search || "").get("c_id") || "";
  if (pattern.test(fromUrl)) return fromUrl;
  const segment = globalThis.location?.pathname?.split("/")[1] || "";
  if (segment.startsWith("pzl_") || getActiveZaloConversationId()) return null;
  const customerId = getFrameCustomerId();
  const pageId = customerId ? detectCurrentPageId() : null;
  const candidate = pageId && customerId ? `${pageId}_${customerId}` : "";
  return pattern.test(candidate) ? candidate : null;
}

// 13/12: the personal Zalo conversation open in Pancake (selected row id, else ?c_id= in the URL), or null.
// Separate from getActiveConversationId so Facebook-only code never sees a Zalo id.
export function getActiveZaloConversationId() {
  const pattern = PANCAKE_SELECTORS.zaloConversationIdPattern;
  const row = document.querySelector(PANCAKE_SELECTORS.selectedRow)?.closest("div[id]");
  if (row) return pattern.test(row.id) ? row.id : null;
  const fromUrl = new URLSearchParams(globalThis.location?.search || "").get("c_id") || "";
  return pattern.test(fromUrl) ? fromUrl : null;
}

// 18/12 (đánh dấu lại chưa đọc): loại hội thoại áp dụng = hội thoại riêng của 3 page + nhóm Zalo.
// Nhóm Zalo: thầy 18/12 "áp dụng full nhé" rồi "chỉ nhóm Zalo thôi. Ko áp dụng với cmt". Bình luận (mã 3 phần),
// nhóm Messenger: không. Pattern Zalo dùng chung (Checklist) giữ nguyên pzl_u_; ở đây có pattern riêng.
const UNREAD_GUARD_ZALO = /^pzl_[ug]_\d+_\d+$/;
export const isUnreadGuardConversation = (id) =>
  PANCAKE_SELECTORS.conversationIdPattern.test(String(id || "")) || UNREAD_GUARD_ZALO.test(String(id || ""));

/** Hội thoại đang mở cho tính năng đánh dấu lại chưa đọc (kể cả nhóm Zalo). null khi không đọc được / không áp dụng. */
export function getActiveUnreadGuardConversationId() {
  const fixed = getActiveConversationId() || getActiveZaloConversationId();
  if (fixed) return fixed;
  const selected = document.querySelector(PANCAKE_SELECTORS.selectedRow);
  if (selected) return conversationBoxOf(selected)?.id || null;
  const fromUrl = new URLSearchParams(globalThis.location?.search || "").get("c_id") || "";
  return UNREAD_GUARD_ZALO.test(fromUrl) ? fromUrl : null;
}

// 18/12: dấu chưa đọc của một dòng cột trái (khung div[id] của dòng). true / false, hoặc null khi không đọc được.
// Dấu chính: lớp "unread" trên .conversation-list-item (PANCAKE_SELECTORS.unreadRowMarker, Uỷ ban lượt 12 đọc trên Pancake thật).
// Dự phòng, theo ảnh thầy 12:55 18/12 ("đây là cách phân biệt giữa đọc và chưa đọc"): chấm ĐỎ ghi số ở góc ảnh đại diện.
// Nhận theo hình: ô lá chỉ chứa số (1–3 chữ số, có thể "+"), nền đỏ ở chính ô đó hoặc tới 4 lớp bọc ngoài (Pancake thật:
// span số → span → bdi → sup.ant-badge-count nền đỏ). Nền xám của dòng KHÔNG dùng (trùng nền khi rê chuột).
const COUNT_TEXT = /^\d{1,3}\+?$/;
function isReddish(color) {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(String(color || ""));
  if (!m) return false;
  const [r, g, b, a] = [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
  return a > 0.5 && r >= 180 && g <= 110 && b <= 110;
}

export function hasRedCountBadge(rowBox) {
  const getStyle = globalThis.getComputedStyle;
  if (!rowBox?.querySelectorAll || typeof getStyle !== "function") return false;
  for (const el of rowBox.querySelectorAll("span, div, sup, i, b")) {
    if (el.childElementCount || !COUNT_TEXT.test((el.textContent || "").trim())) continue;
    for (let node = el, up = 0; node && node !== rowBox && up < 5; node = node.parentElement, up++) {
      if (isReddish(getStyle(node).backgroundColor)) return true;
    }
  }
  return false;
}

export function readRowUnread(rowBox) {
  if (!rowBox?.querySelector) return null;
  try {
    const marker = PANCAKE_SELECTORS.unreadRowMarker;
    if (marker && (rowBox.matches?.(marker) || rowBox.querySelector(marker))) return true;
    return hasRedCountBadge(rowBox);
  } catch {
    return null;
  }
}

// 18/12: các dòng đang hiện ở cột trái: [{ conv, unread }]. Chỉ đọc.
// Khung của một dòng = tổ tiên gần nhất có id là mã hội thoại hợp lệ. Không dừng ở div[id] đầu tiên: ở chế độ tìm kiếm
// hoặc khi Pancake bọc thêm lớp, div[id] gần nhất có thể là khung chứa, không phải dòng (ca mở ngay lúc tải 18/12).
export function conversationBoxOf(el) {
  for (let node = el, up = 0; node && up < 8; node = node.parentElement, up++) {
    if (node.id && isUnreadGuardConversation(node.id)) return node;
  }
  return null;
}

export function scanConversationRows() {
  return [...document.querySelectorAll(PANCAKE_SELECTORS.conversationListItem)]
    .map((item) => conversationBoxOf(item))
    .filter(Boolean)
    .map((box) => ({ conv: box.id, unread: readRowUnread(box) }));
}

export function getActiveCustomerName() {
  try {
    // 17/12 BÍ THƯ: no fallback to .personal-info, it can hold a phone number; better no name than a wrong one saved.
    const el =
      document.querySelector("#messageCol .selected-customer .customer-name") ||
      document.querySelector(`${PANCAKE_SELECTORS.selectedRow} .customer-name`);
    return (el?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80);
  } catch {
    return "";
  }
}

export const INSERT_ALREADY_THERE = "Câu này đã có trong ô soạn";
export const INSERT_BOX_NOT_EMPTY = "Ô soạn còn chữ. Gửi hoặc xoá tin đó trước.";
// Returns the sentence to show: "Đã điền vào ô soạn", or why nothing was written.
export function insertIntoReplyComposer(text) {
  const textarea = document.querySelector(PANCAKE_SELECTORS.replyComposer);
  if (!textarea) {
    return "Không thấy ô soạn trên trang";
  }

  // 15/12 Uỷ ban đợt 4 (SỞ GIÁO DỤC tìm ra): never append to what is already in the box. Pressing twice used to
  // repeat the text; text the person typed must not be mixed with the draft. The person sends or clears it first.
  const current = textarea.value.trim();
  if (current && current === String(text).trim()) return INSERT_ALREADY_THERE;
  if (current) return INSERT_BOX_NOT_EMPTY;
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
  nativeSetter.call(textarea, text);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  textarea.focus();
  return "Đã điền vào ô soạn";
}

export function createOverlayController(host, panelEl, fabEl, onDockChanged) {
  const pageStyleEl = document.createElement("style");
  pageStyleEl.id = "tro-ly-sua-bai-css";
  document.head.appendChild(pageStyleEl);

  let isDocked = false;
  let isFloatOpen = true; // thầy 29/11: opening Pancake shows the panel right away (login / CSKH list)
  // While docked the panel sits exactly on Pancake's Đơn hàng area (it starts at that area's top), so that area stays
  // hidden under it. 15/12 thầy removed the show/hide button: there is nothing to switch any more.
  const setOrdersHidden = (hidden) => {
    pageStyleEl.textContent = hidden
      ? `${PANCAKE_SELECTORS.rightColumn} > ${PANCAKE_SELECTORS.ordersSection}{visibility:hidden!important}`
      : "";
  };

  function updateLayout() {
    const wrapper = document.querySelector(PANCAKE_SELECTORS.rightColumn);
    const rect = wrapper?.getBoundingClientRect();
    const hasWideSidebar = Boolean(rect && rect.width > 220 && rect.height > 200);

    if (hasWideSidebar) {
      const ordersEl = wrapper.querySelector(`:scope > ${PANCAKE_SELECTORS.ordersSection}`);
      const top = Math.max(
        ordersEl ? ordersEl.getBoundingClientRect().top : rect.top + rect.height / 2,
        rect.top,
      );
      Object.assign(host.style, {
        position: "fixed",
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        top: `${top}px`,
        height: `${Math.max(160, rect.bottom - top)}px`,
        zIndex: "20",
        display: "block",
      });
      setOrdersHidden(true);

      if (!isDocked) {
        isDocked = true;
        panelEl.classList.remove("is-floating");
        fabEl.hidden = true;
        panelEl.hidden = false;
        onDockChanged();
      }
      return;
    }

    Object.assign(host.style, {
      position: "static",
      left: "",
      width: "",
      top: "",
      height: "",
      zIndex: "",
      display: "block",
    });
    setOrdersHidden(false);

    if (isDocked || !panelEl.classList.contains("is-floating")) {
      isDocked = false;
      panelEl.classList.add("is-floating");
      onDockChanged();
    }
    panelEl.hidden = !isFloatOpen;
    fabEl.hidden = isFloatOpen;
  }

  return {
    updateLayout,
    get isDocked() {
      return isDocked;
    },
    openFloating() {
      isFloatOpen = true;
      updateLayout();
    },
    closeFloating() {
      isFloatOpen = false;
      updateLayout();
    },
  };
}

// ---------------------------------------------------------------------------
// Guarded writes (0.5.25 rules, thầy 30/11 "kẽ hở 3"): only write into the reply composer or the
// customer-note box when the open message frame is provably the target conversation, the box is
// empty, and re-check right after writing. Nothing here ever sends a message or saves a note.
// ---------------------------------------------------------------------------

export const FRAME_MISMATCH_MESSAGE =
  "Pancake chưa mở xong hội thoại này. Đợi chút rồi bấm lại.";

let frameMismatchListener = () => {};

// Called when a just-written text had to be wiped because the frame switched to someone else.
export function setFrameMismatchListener(listener) {
  frameMismatchListener = listener;
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function getFrameCustomerId() {
  const avatar = document.querySelector(PANCAKE_SELECTORS.frameCustomerAvatar);
  const match = avatar && /customer-avatar-(\d+)/.exec(String(avatar.className));
  return match ? match[1] : null;
}

// True only when the right-hand message frame shows `conversationId` (and the left list agrees, if it has a selection).
export function isFrameShowingConversation(conversationId) {
  if (!PANCAKE_SELECTORS.conversationIdPattern.test(String(conversationId || ""))) return false;
  if (getFrameCustomerId() !== String(conversationId).split("_")[1]) return false;
  const selected = getActiveConversationId();
  return !selected || selected === conversationId;
}

function setNativeTextareaValue(textarea, text) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(textarea, text);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

function writeAndVerify(textarea, text, conversationId) {
  setNativeTextareaValue(textarea, text);
  textarea.focus();
  setTimeout(() => {
    const frameChanged = !isFrameShowingConversation(conversationId);
    if (frameChanged && textarea.isConnected && textarea.value === text) {
      setNativeTextareaValue(textarea, "");
      frameMismatchListener();
    }
  }, 400);
}

export function getReplyComposer() {
  return document.querySelector(PANCAKE_SELECTORS.replyComposer);
}

export function isReplyComposerEmpty() {
  const textarea = getReplyComposer();
  return Boolean(textarea) && !textarea.value.trim();
}

// Fill an EMPTY reply composer (never append, so two drafts can never be sent glued together).
export function fillEmptyReplyComposer(text, conversationId) {
  if (!isFrameShowingConversation(conversationId)) return { loi: FRAME_MISMATCH_MESSAGE };
  const textarea = getReplyComposer();
  if (!textarea) return { loi: "Không thấy ô soạn trên trang" };
  if (textarea.value.trim()) return { loi: "Ô soạn còn chữ. Gửi hoặc xoá tin đó trước." };
  writeAndVerify(textarea, text, conversationId);
  return {};
}

// Fill an EMPTY customer-note box. The person presses Enter in Pancake to save; we never save.
export function fillEmptyCustomerNote(text, conversationId) {
  if (!isFrameShowingConversation(conversationId)) return { loi: FRAME_MISMATCH_MESSAGE };
  const textarea = document.querySelector(PANCAKE_SELECTORS.customerNote);
  if (!textarea) {
    return { loi: "Không thấy ô ghi chú bên phải. Mở khung Ghi chú của khách rồi bấm lại." };
  }
  if (textarea.value.trim()) return { loi: "Ô ghi chú đang có chữ. Lưu hoặc xoá chữ đó trước." };
  writeAndVerify(textarea, text, conversationId);
  try {
    textarea.setSelectionRange(text.length, text.length);
  } catch {
    // Some Pancake builds swap the textarea while focusing; caret position is cosmetic.
  }
  return {};
}

export function isCustomerNoteEmpty() {
  const textarea = document.querySelector(PANCAKE_SELECTORS.customerNote);
  return Boolean(textarea) && !textarea.value.trim();
}

// Take back a sentence WE filled, only while it is still there untouched. Returns false when it is no longer in the box.
export function clearReplyComposerIfUnchanged(conversationId, text) {
  const textarea = getReplyComposer();
  if (!textarea || !isFrameShowingConversation(conversationId) || textarea.value.trim() !== text.trim()) return false;
  setNativeTextareaValue(textarea, "");
  return true;
}

// Rewrite the composer text in place (used after Pancake expanded a quick reply), frame-guarded.
export function replaceReplyComposerText(conversationId, transform) {
  const textarea = getReplyComposer();
  if (!textarea || !isFrameShowingConversation(conversationId) || !textarea.value) return;
  const next = transform(textarea.value);
  if (next !== textarea.value) setNativeTextareaValue(textarea, next);
}

// Type "/nt12" into the empty composer, then click exactly the "/nt12" suggestion (not "/nt120")
// so Pancake inserts the saved text + images. The person still reads and presses Send.
export async function fillQuickReplyShortcut(shortcut, conversationId) {
  const result = fillEmptyReplyComposer(`/${shortcut}`, conversationId);
  if (result.loi) return result;
  const exactShortcut = new RegExp(`^/${shortcut}(?!\\d)`);
  for (let attempt = 0; attempt < 15; attempt++) {
    await sleep(150);
    if (!isFrameShowingConversation(conversationId)) return { loi: FRAME_MISMATCH_MESSAGE };
    const suggestion = [...document.querySelectorAll(PANCAKE_SELECTORS.quickReplySuggestion)].find(
      (element) => exactShortcut.test(element.textContent.trim()),
    );
    if (suggestion) {
      (suggestion.querySelector(PANCAKE_SELECTORS.quickReplySuggestionRow) || suggestion).click();
      return { mau: true };
    }
  }
  return { mau: false };
}

// Number of page-sent messages in the open frame (grows by one when the person presses Send).
export function countPageMessages() {
  const list = document.querySelector(PANCAKE_SELECTORS.messageList) || document;
  return list.querySelectorAll(PANCAKE_SELECTORS.pageMessage).length;
}

// Last course code the Trợ lý typed into Pancake's search box: left there (no clear icon), it is not the person's text.
let codeTypedByAssistant = "";

function findConversationRow(conversationId) {
  return document.getElementById(conversationId)?.querySelector(PANCAKE_SELECTORS.conversationListItem);
}

// Open a conversation: click its row; otherwise paste the course code into Pancake's search box
// (no page reload); last resort navigates to `?c_id=`. Read-only: only selects a conversation.
// Trả false khi người chọn Quay lại ở cảnh báo "hội thoại chưa được Đánh dấu chưa đọc" (18/12 thầy): không chuyển.
export async function openConversation(conversationId, searchCode, onSearchStateChange = () => {}) {
  if (!(await confirmLeaveBefore(conversationId))) return false;
  if (findConversationRow(conversationId)) {
    findConversationRow(conversationId).click();
    return;
  }
  const searchInput = document.querySelector(PANCAKE_SELECTORS.conversationSearchInput);
  if (searchCode && searchInput?.form) {
    // 19/12 (bảng vướng CSKH 14/12 C6, "ô tìm Pancake bị máy ghi đè"): what the PERSON had typed comes back afterwards;
    // a code the Trợ lý itself left there is not put back (the list would stay filtered on the old person).
    // Limit: the last-resort ?c_id= path reloads the page, so the typed text is lost there.
    const before = searchInput.value || "";
    const typedBefore = before === codeTypedByAssistant ? "" : before;
    codeTypedByAssistant = searchCode;
    onSearchStateChange(searchCode);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(searchInput, searchCode);
    searchInput.dispatchEvent(new Event("input", { bubbles: true }));
    await sleep(150);
    searchInput.form.requestSubmit();
    for (let attempt = 0; attempt < 40 && !findConversationRow(conversationId); attempt++) {
      await sleep(200);
    }
    onSearchStateChange(null);
    if (findConversationRow(conversationId)) {
      findConversationRow(conversationId).click();
      // Reset Pancake's search box after selecting the row so the left sidebar is not stuck filtering 1 customer;
      // the person's own search, if any, is put back instead of an empty box.
      const clearBtn = searchInput.parentElement?.querySelector(".ant-input-clear-icon") || searchInput.form.querySelector(".ant-input-clear-icon");
      if (typedBefore && typedBefore !== searchCode) {
        codeTypedByAssistant = "";
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(searchInput, typedBefore);
        searchInput.dispatchEvent(new Event("input", { bubbles: true }));
        searchInput.form.requestSubmit();
      } else if (clearBtn) {
        clearBtn.click();
      } else {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(searchInput, "");
        searchInput.dispatchEvent(new Event("input", { bubbles: true }));
        searchInput.form.requestSubmit();
      }
      return;
    }
  }
  onSearchStateChange(null);
  // c3 (19/12): tải lại trang thì cột trái không có dòng để đọc dấu chưa đọc ⇒ hỏi máy chủ trước (chờ tối đa 3,5 giây).
  if (isUnreadGuardConversation(conversationId)) await askStateBeforeReload(conversationId);
  const pageSlug = globalThis.location?.pathname?.split("/")[1] || "hocvienlegato";
  globalThis.location.href = `/${pageSlug}?c_id=${encodeURIComponent(conversationId)}`;
}
