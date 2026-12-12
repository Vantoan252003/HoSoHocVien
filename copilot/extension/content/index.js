// Main content-script entrypoint: mounts the Shadow DOM panel on Pancake,
// tracks the active conversation, loads context cards, and routes between Context & Drafting tabs.
/* global chrome */

import { bindCalibrationEvents, renderCalibrationWidget } from "./context/calibration.js";
import { bindContextTabEvents, renderContextTab } from "./context/tab.js";
import {
  bindDraftingTabEvents,
  createInitialForm,
  renderDraftingTab,
  syncFormFromDom,
} from "./drafting/tab.js";
import { callCopilotApi } from "./shared/api.js";
import { SESSION_TASKS } from "./shared/constants.js";
import { formatTimeHm } from "./shared/dates.js";
import { escapeHtml } from "./shared/dom.js";
import { createOverlayController, getActiveConversationId } from "./shared/pancake-dom.js";

const POLL_INTERVAL_MS = 700;

function mountShadowPanel() {
  const host = document.createElement("div");
  host.id = "tro-ly-sua-bai";
  const shadowRoot = host.attachShadow({ mode: "open" });

  const styleHref = chrome.runtime.getURL("content/styles/panel.css");
  shadowRoot.innerHTML = `<link rel="stylesheet" href="${styleHref}"><div class="panel" id="panel"></div><button class="fab" id="fab" hidden>Trợ lý</button>`;
  document.body.appendChild(host);

  return {
    host,
    root: shadowRoot,
    panelEl: shadowRoot.querySelector("#panel"),
    fabEl: shadowRoot.querySelector("#fab"),
  };
}

function renderStatusBar(session) {
  const data = session.data;
  const scope = data.phamVi;
  const form = session.form;

  const tooltipDetails = [
    data.tinCuoi
      ? `Tin cuối ${data.tinCuoi.t} (${data.tinCuoi.vai === "gv" ? "thầy" : "học viên"})`
      : "",
    `Đọc ${data.soTin} tin${data.tuNgay ? `, từ ${String(data.tuNgay).split(" ")[0]}` : ""}`,
    data.ai ? `AI: ${data.ai.model}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const scopeSuffix = scope
    ? ` · AI xem chi tiết ${scope.soChiTiet} tin từ ${scope.chiTietTu}${scope.coTomCu ? ", phần trước đó qua bản tóm sự cố" : ""}`
    : "";

  const statusText = session.loading
    ? session.silentCheck
      ? "Đang kiểm tin mới…"
      : "Đang đọc lại…"
    : scope
      ? `${scope.daXemHet ? `Đã xem toàn bộ ${scope.tongTin} tin (từ ${scope.tuNgay})` : `Chưa xem tin trước ${scope.chiTietTu}`} · ${formatTimeHm(data.luc)}${data.tinMoiNhe ? ` · +${data.tinMoiNhe} tin ngắn, chưa cần đọc lại` : ""}`
      : `${data.soTin < 240 ? "Đã đọc đủ chat" : `Đã đọc ${data.soTin} tin gần nhất`} · ${formatTimeHm(data.luc)}`;

  const hasModelMismatch =
    data.ai?.modelThat &&
    !String(data.ai.modelThat)
      .replace(/^.*\//, "")
      .startsWith(String(data.ai.model).replace(/^.*\//, ""));

  const incompleteScopeStyle =
    scope && !scope.daXemHet && !session.loading ? ' style="color:#854F0B;font-weight:600"' : "";
  const incompleteDotStyle = scope && !scope.daXemHet ? ' style="background:#EF9F27"' : "";

  return `<div class="status-bar" title="${escapeHtml(tooltipDetails + scopeSuffix)}">
      <span class="status-dot${session.loading ? " is-busy" : ""}"${incompleteDotStyle}></span>
      <span${incompleteScopeStyle}>${escapeHtml(statusText)}</span>
      <select id="sessionTaskSelect" title="Loại phiên này (Trợ lý đoán, thầy đổi được)">
        ${SESSION_TASKS.map(
          (task) =>
            `<option value="${escapeHtml(task)}" ${task === form.tacVu ? "selected" : ""}>Phiên này: ${escapeHtml(task)}</option>`,
        ).join("")}
      </select>
    </div>
    ${
      hasModelMismatch
        ? `<div class="status-bar" style="color:#854F0B">Nơi bán AI báo đã chạy ${escapeHtml(data.ai.modelThat)} (yêu cầu ${escapeHtml(data.ai.model)})</div>`
        : ""
    }
    ${session.error ? `<div class="status-bar error-text">${escapeHtml(session.error)}</div>` : ""}`;
}

function bootstrap() {
  const { host, root, panelEl, fabEl } = mountShadowPanel();
  const sessions = new Map();
  let activeConvId = null;

  const overlay = createOverlayController(host, panelEl, fabEl, () => render());
  fabEl.onclick = () => overlay.openFloating();

  const getActiveId = () => activeConvId;

  async function loadConversation(conversationId, forceReread = false, silentCheck = false) {
    const session = sessions.get(conversationId) ?? {};
    sessions.set(conversationId, session);
    if (session.loading) return;

    session.loading = true;
    session.startedAt = Date.now();
    session.silentCheck = Boolean(silentCheck);
    session.error = null;

    if (session.standaloneCalibration === undefined) {
      session.standaloneCalibration = null;
      callCopilotApi(`/api/hoi-thoai/${encodeURIComponent(conversationId)}/chemistry`).then(
        (res) => {
          session.standaloneCalibration = res.hieuChuan ?? null;
          if (conversationId === activeConvId && !session.data) render();
        },
      );
    }

    if (conversationId === activeConvId) render();

    const response = await callCopilotApi(
      `/api/hoi-thoai/${encodeURIComponent(conversationId)}/the${forceReread ? "?doc_lai=1" : ""}`,
    );

    session.loading = false;
    if (response.loi) {
      if (!silentCheck || !session.data) session.error = response.loi;
    } else {
      const hasChanged =
        forceReread || !session.data || session.data.latestId !== response.latestId;
      session.data = response;
      if (hasChanged) {
        session.form = null;
        session.out = null;
        session.outs = {};
        session.tab = "ctx";
      }
    }

    if (conversationId === activeConvId) render();
  }

  function bindHeaderEvents() {
    const ordersBtn = root.querySelector("#toggleOrdersBtn");
    if (ordersBtn) {
      ordersBtn.onclick = () => {
        overlay.toggleOrders();
        render();
      };
    }

    const closeBtn = root.querySelector("#closeFloatingBtn");
    if (closeBtn) closeBtn.onclick = () => overlay.closeFloating();

    const rereadBtn = root.querySelector("#rereadBtn");
    if (rereadBtn) rereadBtn.onclick = () => loadConversation(activeConvId, true);
  }

  function render() {
    const session = activeConvId ? sessions.get(activeConvId) : null;
    const activeTab = session?.tab || "ctx";

    const headerHtml = `<div class="header">
      <b>Trợ lý</b>
      ${
        session?.data
          ? `<div class="tabs" role="tablist">
              <button role="tab" data-tab="ctx" aria-selected="${activeTab === "ctx"}">Bối cảnh</button>
              <button role="tab" data-tab="draft" aria-selected="${activeTab === "draft"}">Soạn trả lời</button>
            </div>`
          : `<span style="flex:1"></span>`
      }
      ${session?.data ? `<button class="icon-btn" id="rereadBtn" title="Đọc lại toàn bộ chat" aria-label="Đọc lại">↻</button>` : ""}
      ${
        overlay.isDocked
          ? `<button class="icon-btn" id="toggleOrdersBtn" title="${overlay.shouldHideOrders ? "Hiện" : "Ẩn"} khu Đơn hàng của Pancake">${overlay.shouldHideOrders ? "Đơn hàng" : "Ẩn đơn"}</button>`
          : `<button class="icon-btn" id="closeFloatingBtn" title="Thu gọn" aria-label="Thu gọn">✕</button>`
      }
    </div>`;

    if (!activeConvId) {
      panelEl.innerHTML = `${headerHtml}<p class="note-text">Bấm vào một hội thoại học viên để Trợ lý đọc lịch sử.</p>`;
      bindHeaderEvents();
      return;
    }

    if (session?.loading && !session.data) {
      panelEl.innerHTML = `${headerHtml}<p class="note-text">Đang đọc lịch sử chat và tóm tắt… <b id="loadingTimer">0 giây</b><br>Thường mất 10–20 giây. Học viên có lịch sử rất dài thì lần đầu lâu hơn.</p>${renderCalibrationWidget(session)}`;
      bindHeaderEvents();
      bindCalibrationEvents(root, session, getActiveId, render);
      return;
    }

    if (session?.error && !session.data) {
      panelEl.innerHTML = `${headerHtml}<p class="note-text error-text">${escapeHtml(session.error)}</p><p class="note-text"><button id="retryLoadBtn">Thử lại</button></p>${renderCalibrationWidget(session)}`;
      bindHeaderEvents();
      bindCalibrationEvents(root, session, getActiveId, render);
      root.querySelector("#retryLoadBtn").onclick = () => loadConversation(activeConvId, false);
      return;
    }

    if (!session?.data) {
      panelEl.innerHTML = headerHtml;
      bindHeaderEvents();
      return;
    }

    session.form ??= createInitialForm(session);
    session.expanded ??= {};

    const practiceTitle = session.data.card?.dang_tap?.bai
      ? String(session.data.card.dang_tap.bai).split(/:\s*/)[0]
      : "";

    const bodyHtml =
      activeTab === "ctx"
        ? renderContextTab(session, practiceTitle)
        : renderDraftingTab(session, practiceTitle, render);

    panelEl.innerHTML = headerHtml + renderStatusBar(session) + bodyHtml;
    bindHeaderEvents();

    root.querySelectorAll("[data-tab]").forEach((button) => {
      button.onclick = () => {
        syncFormFromDom(root, session);
        session.tab = button.dataset.tab;
        render();
      };
    });

    const taskSelect = root.querySelector("#sessionTaskSelect");
    if (taskSelect) {
      taskSelect.onchange = () => {
        syncFormFromDom(root, session);
        session.form.tacVu = taskSelect.value;
        render();
      };
    }

    if (activeTab === "ctx") {
      bindContextTabEvents(root, session, getActiveId, render);
    } else {
      bindDraftingTabEvents(root, session, {
        getActiveId,
        reloadConversation: loadConversation,
        onRender: render,
      });
    }
  }

  function pollActiveConversation() {
    overlay.updateLayout();

    const timerEl = root.querySelector("#loadingTimer");
    const activeSession = activeConvId && sessions.get(activeConvId);
    if (timerEl && activeSession?.loading) {
      const elapsedSec = Math.round((Date.now() - activeSession.startedAt) / 1000);
      timerEl.textContent = `${elapsedSec} giây${elapsedSec > 30 ? " · AI bên bán đang chậm hơn thường lệ" : ""}`;
    }

    const detectedId = getActiveConversationId();
    if (detectedId && detectedId !== activeConvId) {
      activeConvId = detectedId;
      const session = sessions.get(detectedId);
      if (!session?.data) {
        if (!session?.loading) {
          loadConversation(detectedId);
        } else {
          render();
        }
      } else {
        render();
        loadConversation(detectedId, false, true);
      }
    }
  }

  render();
  pollActiveConversation();
  setInterval(pollActiveConversation, POLL_INTERVAL_MS);
  window.addEventListener("resize", () => overlay.updateLayout());
}

bootstrap();
