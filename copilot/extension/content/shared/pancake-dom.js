// Safe read/insert interactions with the Pancake page DOM.
// Never mutates Pancake's React-managed DOM tree (keeps host overlay mounted directly on document.body).

import { PANCAKE_SELECTORS } from "./constants.js";

export function getActiveConversationId() {
  const row = document.querySelector(PANCAKE_SELECTORS.selectedRow)?.closest("div[id]");
  return row && PANCAKE_SELECTORS.conversationIdPattern.test(row.id) ? row.id : null;
}

export function insertIntoReplyComposer(text) {
  const textarea = document.querySelector(PANCAKE_SELECTORS.replyComposer);
  if (!textarea) {
    return "Không thấy ô soạn tin trên trang";
  }

  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
  nativeSetter.call(textarea, textarea.value ? `${textarea.value}\n${text}` : text);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  textarea.focus();
  return "Đã chèn vào ô chat. Đọc lại rồi tự bấm gửi.";
}

export function createOverlayController(host, panelEl, fabEl, onDockChanged) {
  const pageStyleEl = document.createElement("style");
  pageStyleEl.id = "tro-ly-sua-bai-css";
  document.head.appendChild(pageStyleEl);

  let isDocked = false;
  let isFloatOpen = false;
  let shouldHideOrders = true;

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
      setOrdersHidden(shouldHideOrders);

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
    get shouldHideOrders() {
      return shouldHideOrders;
    },
    toggleOrders() {
      shouldHideOrders = !shouldHideOrders;
      updateLayout();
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
