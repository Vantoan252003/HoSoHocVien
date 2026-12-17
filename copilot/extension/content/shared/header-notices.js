// Notices drawn right under the panel header outside a full redraw: "X đang giữ ca này" and the 10-second Hoàn tác bar of
// the ⋯ menu (Bối cảnh / Soạn trả lời). 17/12: the quiet poll used to insert a second Hoàn tác bar on top of the first, its
// button unbound, so a press there did nothing and the request still went out. Replace, never stack, and bind again.

export const HEADER_NOTICE_SELECTOR = "#holderNotice, #exitWaitBanner";

export function replaceHeaderNotices(root, panelEl, html, bind) {
  root.querySelectorAll(HEADER_NOTICE_SELECTOR).forEach((element) => element.remove());
  if (html) panelEl.querySelector(".header")?.insertAdjacentHTML("afterend", html);
  bind?.();
}
