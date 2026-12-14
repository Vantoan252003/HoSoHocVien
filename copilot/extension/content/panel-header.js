// Shared panel header for every mode: title (hover shows version), role badge, mode-specific buttons,
// manager "Xem như …" switch, user button (sign out), and dock/float controls.

import { logout, cycleViewAs } from "./auth/session.js";
import { renderUserButton } from "./auth/login-view.js";
import { appState, isManager, onPanelClick } from "./shared/app-state.js";
import { escapeHtml } from "./shared/dom.js";

const VIEW_AS_BUTTON = {
  gv: ["Xem như Sales", "Xem khung Trợ lý như Sales thấy"],
  sales: ["Xem như CSKH", "Đang xem như Sales. Bấm để xem khung CSKH"],
  cskh: ["Xem như GV", "Đang xem như CSKH. Bấm để về khung GV"],
};

// 15/12 thầy: a reservation may be needed at any moment, also when the student never asked ⇒ always one press away.
const renderReservationButton = () =>
  appState.activeConvId ? `<button class="icon-btn" id="openReservationBtn" title="Bảo lưu cho học viên đang mở">Bảo lưu</button>` : "";

// options: { mode, badge, tabsHtml, actionsHtml, showOrdersToggle }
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
  const dockControls = overlay?.isDocked
    ? options.showOrdersToggle
      ? `<button class="icon-btn" id="toggleOrdersBtn" title="${overlay.shouldHideOrders ? "Hiện" : "Ẩn"} khu Đơn hàng của Pancake">${overlay.shouldHideOrders ? "Đơn hàng" : "Ẩn đơn"}</button>`
      : ""
    : `<button class="icon-btn" id="closeFloatingBtn" title="Thu gọn" aria-label="Thu gọn">✕</button>`;
  const badge = options.badge ? `<span class="pill pill-blue">${escapeHtml(options.badge)}</span>` : "";
  const middle = options.inlineTabsHtml || `<span class="ml-auto"></span>`;

  return `<div class="header">${title}${badge}${middle}
    ${options.actionsHtml || ""}
    ${options.mode === "sales" ? "" : renderReservationButton()}
    ${viewAs}
    ${renderUserButton()}
    ${dockControls}
    ${options.tabsHtml || ""}
  </div>`;
}

export function bindPanelHeader() {
  const overlay = appState.overlay;
  onPanelClick("#toggleOrdersBtn", () => {
    overlay.toggleOrders();
    appState.render();
  });
  onPanelClick("#closeFloatingBtn", () => overlay.closeFloating());
  onPanelClick("#openReservationBtn", () => appState.openReservation());
  onPanelClick("#viewAsBtn", () => cycleViewAs());
  onPanelClick("#logoutBtn", () => logout());
}
