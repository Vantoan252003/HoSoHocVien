// Shared panel header for every mode: title (hover shows version), role badge, mode-specific buttons,
// manager "Xem như …" switch, user button (sign out), and dock/float controls.

import { logout, cycleViewAs } from "./auth/session.js";
import { renderUserButton } from "./auth/login-view.js";
import { appState, isManager, onPanelClick, queryPanel } from "./shared/app-state.js";
import { openConversation } from "./shared/pancake-dom.js";
// 17/12 BÍ THƯ (bài học 6): one Hoàn tác bar for every 10-second countdown, right under the header on every panel and tab.
import { bindUndoBar, renderUndoBar } from "./checklist/undo-bar.js";
import { escapeHtml } from "./shared/dom.js";
// 18/12 thầy: đánh dấu lại chưa đọc hỏng thì dòng đỏ ngay dưới đầu khung, mọi vai, bấm là quay về hội thoại đó.
// 18/12 thầy: nút "Đánh dấu đã đọc" (lối để trôi) chỉ hiện khi hội thoại đang mở sẽ bị đánh dấu lại chưa đọc.
import {
  answerLeaveConfirm,
  letConversationDrift,
  renderLeaveConfirm,
  renderLetDriftButton,
  renderLetDriftHistory,
  renderUnreadFailures,
  returnToFailed,
  setLetDriftHistoryOpen,
} from "./shared/unread-guard.js";

const VIEW_AS_BUTTON = {
  gv: ["Xem như Sales", "Xem khung như Sales thấy"],
  sales: ["Xem như CSKH", "Đang xem như Sales. Bấm để xem khung CSKH"],
  cskh: ["Xem như GV", "Đang xem như CSKH. Bấm để về khung GV"],
};

// options: { mode, badge, tabsHtml, actionsHtml, letDriftHistory }
// 19/12 thầy "Cắt cả 3" (tinh gọn, chỗ 2): khối lịch sử "Đánh dấu đã đọc" của Quản lý chỉ ở tab Checklist khung GV
// (letDriftHistory: true do index.js truyền). Các tab khác và mọi vai "Xem như" không vẽ. Máy chủ vẫn ghi lịch sử như cũ.
export function renderPanelHeader(options = {}) {
  const overlay = appState.overlay;
  const title = `<b title="Bản ${escapeHtml(appState.version)}">Trợ lý</b>`;
  if (!appState.user) {
    return `<div class="header">${title}<span class="ml-auto"></span>${
      overlay?.isDocked ? "" : `<button class="icon-btn" id="closeFloatingBtn" title="Thu gọn" aria-label="Thu gọn">✕</button>`
    }</div>`;
  }

  const [viewAsLabel, viewAsTitle] = VIEW_AS_BUTTON[options.mode || "gv"];
  const viewAs = isManager()
    ? `<button class="icon-btn" id="viewAsBtn" title="${viewAsTitle}">${viewAsLabel}</button>`
    : "";
  // 15/12 thầy: "chỗ hiện đơn ẩn đơn này ở extension bỏ hết đi, ko có ý nghĩa gì" ⇒ no orders button on any panel.
  const dockControls = overlay?.isDocked
    ? ""
    : `<button class="icon-btn" id="closeFloatingBtn" title="Thu gọn" aria-label="Thu gọn">✕</button>`;
  // 15/12 Uỷ ban mục 18: the role badge only tells a manager which panel they are previewing.
  const badge = options.badge && isManager() ? `<span class="pill pill-blue">${escapeHtml(options.badge)}</span>` : "";
  const middle = options.inlineTabsHtml || `<span class="ml-auto"></span>`;

  return `<div class="header">${title}${badge}${middle}
    ${options.actionsHtml || ""}
    ${viewAs}
    ${renderUserButton()}
    ${dockControls}
    ${options.tabsHtml || ""}
  </div>${renderUndoBar()}${renderLeaveConfirm()}${renderUnreadFailures()}${renderLetDriftButton()}${options.letDriftHistory ? renderLetDriftHistory() : ""}`;
}

export function bindPanelHeader() {
  const overlay = appState.overlay;
  onPanelClick("#closeFloatingBtn", () => overlay.closeFloating());
  onPanelClick("#viewAsBtn", () => cycleViewAs());
  onPanelClick("#logoutBtn", () => logout());
  bindUndoBar();
  onPanelClick("[data-unread-return]", (button) => returnToFailed(button.dataset.unreadReturn));
  onPanelClick("#letDriftBtn", () => letConversationDrift());
  onPanelClick("[data-leave]", (button) => answerLeaveConfirm(button.dataset.leave));
  // Cảnh báo dính ngay dưới đầu khung (cũng dính) và luôn thấy khi đã cuộn (Uỷ ban lượt 23c).
  const leaveBox = queryPanel(".leave-confirm");
  const headBox = queryPanel(".header");
  if (leaveBox && headBox) leaveBox.style.setProperty("--leave-top", `${headBox.offsetHeight}px`);
  const history = queryPanel(".let-drift-history");
  if (history) history.ontoggle = () => setLetDriftHistoryOpen(history.open);
  onPanelClick("[data-drift-open]", (button) => openConversation(button.dataset.driftOpen));
}
