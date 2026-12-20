// Main content-script entrypoint: mounts the Shadow DOM panel on Pancake, restores the staff sign-in,
// tracks the active conversation and routes to the panel of the signed-in role:
// teacher (Context & Drafting tabs), Sales (hand-over) or CSKH (daily tasks & homework reminders).
/* global chrome */

import { createGuardedRender, installTypingGuard } from "./shared/typing-guard.js";
import { replaceHeaderNotices } from "./shared/header-notices.js";
import {
  bindAskSales,
  bindChecklist,
  bindExitWaitBanner,
  bindTeacherTabs,
  renderAskSales,
  renderChecklist,
  renderExitWaitBanner,
  renderHolderNotice,
  renderTeacherTabs,
} from "./checklist/checklist-view.js";
import { checklist, closeChecklist, reportOpen, startChecklistPolling } from "./checklist/checklist-store.js";
import { renderSignedOutPanel, bindSignedOutPanel } from "./auth/login-view.js";
import { onUserChange, restoreSession, restoreViewAs, startSessionSync } from "./auth/session.js";
import { renderAttentionNotes } from "./context/attention-notes.js";
import { bindContextTabEvents, renderContextTab } from "./context/tab.js";
import { startDailyTasks } from "./cskh/daily-tasks.js";
import { renderCskhPanel } from "./cskh/panel.js";
import { startReminderAutofill } from "./cskh/reminder-autofill.js";
import { bindReminderCard } from "./cskh/reminder-card.js";
import { renderTeacherReminderBlock } from "./cskh/reminder-lock.js";
import { startReminderPolling } from "./cskh/reminder-store.js";
import { addSendFailureListener, startSendFailureWatch } from "./cskh/send-failure.js";
import {
  bindDraftingTabEvents,
  createInitialForm,
  renderDraftingTab,
  syncFormFromDom,
} from "./drafting/tab.js";
import { bindPanelHeader, renderPanelHeader } from "./panel-header.js";
import { isReservationSession } from "./profile-bridge/open-profile.js";
import { renderSyncWarning, startSyncWarningPolling } from "./profile-bridge/sheet-sync.js";
import { bindStudentCard, initStudentCardStorage, renderStudentCard } from "./profile-bridge/student-card.js";
import { openReservation } from "./reservation/reservation-store.js";
import { loadPackageRules } from "./shared/package-rules.js";
import { bindReservationPanel, renderReservationPanel } from "./reservation/reservation-panel.js";
import { startSalesWatchers } from "./sales/handover-flow.js";
import { renderSalesPanel } from "./sales/panel.js";
import { callCopilotApi } from "./shared/api.js";
import { appState, getPanelMode } from "./shared/app-state.js";
import { SESSION_TASKS } from "./shared/constants.js";
import { formatTimeHm } from "./shared/dates.js";
import { escapeHtml } from "./shared/dom.js";
import {
  conversationBoxOf,
  createOverlayController,
  getActiveConversationId,
  getActiveCustomerName,
  getActiveUnreadGuardConversationId,
  getActiveZaloConversationId,
  openConversation,
  readRowUnread,
  scanConversationRows,
} from "./shared/pancake-dom.js";
import {
  configureUnreadGuard,
  leaveOnPageHide,
  noteSendFailure,
  refreshUnreadGuardSwitch,
  endVisitsForUserChange,
  notePancakeMarkedUnread,
  refreshLetDriftOffer,
  rememberRowState,
  trackActiveConversation,
  applyStateBeforeReload,
} from "./shared/unread-guard.js";

const POLL_INTERVAL_MS = 700;
// 30/11: the server returned a saved card while still reading new messages ⇒ ask again silently.
const UPDATING_RETRY_MS = 8000;
const UPDATING_MAX_RETRIES = 30;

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
      ? `Tin cuối ${data.tinCuoi.t} (${data.tinCuoi.vai === "gv" ? "GV" : "học viên"})`
      : "",
    `Đọc ${data.soTin} tin${data.tuNgay ? `, từ ${String(data.tuNgay).split(" ")[0]}` : ""}`,
    data.ai ? `Máy dùng ${data.ai.model}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const scopeSuffix = scope
    ? ` · Máy xem chi tiết ${scope.soChiTiet} tin từ ${scope.chiTietTu}${scope.coTomCu ? ", phần trước đó qua bản tóm sự cố" : ""}`
    : "";

  // 15/12 thầy "minimal": a full read says nothing on the panel (hover shows it); only reading, or a partial read, shows.
  const readText = scope
    ? `${scope.daXemHet ? `Đã xem toàn bộ ${scope.tongTin} tin (từ ${scope.tuNgay})` : `Chưa xem tin trước ${scope.chiTietTu}`} · ${formatTimeHm(data.luc)}${data.tinMoiNhe ? ` · +${data.tinMoiNhe} tin ngắn, chưa cần đọc lại` : ""}`
    : `${data.soTin < 240 ? "Đã đọc đủ chat" : `Đã đọc ${data.soTin} tin gần nhất`} · ${formatTimeHm(data.luc)}`;
  const statusText = session.loading
    ? session.silentCheck
      ? "Đang kiểm tin mới…"
      : "Đang đọc lại…"
    : scope && !scope.daXemHet
      ? `Chưa xem tin trước ${scope.chiTietTu}`
      : "";

  const hasModelMismatch =
    data.ai?.modelThat &&
    !String(data.ai.modelThat)
      .replace(/^.*\//, "")
      .startsWith(String(data.ai.model).replace(/^.*\//, ""));
  const modelNote = hasModelMismatch ? ` · Bên cung cấp báo máy đã chạy ${data.ai.modelThat} (yêu cầu ${data.ai.model})` : "";

  const incompleteScopeStyle =
    scope && !scope.daXemHet && !session.loading ? ' style="color:#854F0B;font-weight:600"' : "";
  const incompleteDotStyle = scope && !scope.daXemHet ? ' style="background:#EF9F27"' : "";

  return `<div class="status-bar" title="${escapeHtml(`${readText}\n${tooltipDetails}${scopeSuffix}${modelNote}`)}">
      <span class="status-dot${session.loading ? " is-busy" : ""}"${incompleteDotStyle}></span>
      <span${incompleteScopeStyle}>${escapeHtml(statusText)}</span>
      <select id="sessionTaskSelect" title="Loại phiên này (máy đoán, đổi được)">
        ${SESSION_TASKS.map(
          (task) =>
            `<option value="${escapeHtml(task)}" ${task === form.tacVu ? "selected" : ""}>Phiên này: ${escapeHtml(task)}</option>`,
        ).join("")}
      </select>
    </div>
    ${session.error ? `<div class="status-bar error-text">${escapeHtml(session.error)}</div>` : ""}`;
}

function bootstrap() {
  const { host, root, panelEl, fabEl } = mountShadowPanel();
  const sessions = appState.sessions;

  // 15/12 Uỷ ban đợt 2 (chung): every redraw goes through the typing guard (shared/typing-guard.js).
  const guardedRender = createGuardedRender(() => root, () => drawPanel());
  installTypingGuard(root, guardedRender);
  const overlay = createOverlayController(host, panelEl, fabEl, () => render());
  fabEl.onclick = () => overlay.openFloating();

  Object.assign(appState, {
    root,
    overlay,
    version: chrome.runtime.getManifest().version,
    render: () => render(),
    loadConversation: (...args) => loadConversation(...args),
  });

  function showReservation() {
    const session = sessions.get(appState.activeConvId);
    if (session?.form) syncFormFromDom(root, session);
    closeChecklist();
    if (session) session.tab = "ctx"; // the module lives on the context tab
    openReservation(appState.activeConvId);
    render();
  }

  const getActiveId = () => appState.activeConvId;

  // `silentCheck` = only check for new messages, keep the card on screen. The card changes only on new messages or "Đọc lại".
  async function loadConversation(conversationId, forceReread = false, silentCheck = false) {
    const session = sessions.get(conversationId) ?? {};
    sessions.set(conversationId, session);
    if (session.loading) return;

    session.loading = true;
    session.startedAt = Date.now();
    session.silentCheck = Boolean(silentCheck);
    session.error = null;

    if (conversationId === appState.activeConvId) render();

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
      // 30/11: a silent re-check while the teacher is filling the form / has a draft keeps what they typed.
      if (hasChanged && !(silentCheck && (session.form || session.out))) {
        session.form = null;
        session.out = null;
        session.outs = {};
        session.tab = "ctx";
      }
    }

    if (!response.loi && response.dangCapNhat) {
      session.updateRetries = (session.updateRetries ?? 0) + 1;
      if (session.updateRetries <= UPDATING_MAX_RETRIES) {
        setTimeout(() => loadConversation(conversationId, false, true), UPDATING_RETRY_MS);
      }
    } else {
      session.updateRetries = 0;
    }

    if (conversationId === appState.activeConvId) render();
  }

  // 15/12 Uỷ ban mục 8: "Phiên này" right under the header (it opens the Bảo lưu block); CẦN LƯU Ý (tang, bệnh) above the
  // Bảo lưu block, so opening that block never pushes the warning out of sight.
  function renderTeacherHeader(session, activeTab, statusHtml = "") {
    const tabsHtml = renderTeacherTabs(Boolean(session?.data), activeTab);
    const header = renderPanelHeader({
      mode: "gv",
      tabsHtml,
      letDriftHistory: activeTab === "list",
      actionsHtml: session?.data
        ? `<button class="icon-btn" id="rereadBtn" title="Đọc lại toàn bộ chat" aria-label="Đọc lại">↻</button>`
        : "",
    });
    // 28/11: the drafting tab does not need the student card.
    if (activeTab === "list") return header;
    const notice = renderExitWaitBanner() + renderHolderNotice();
    if (activeTab !== "ctx") return header + notice + statusHtml;
    const attention = session?.data ? renderAttentionNotes(session) : "";
    return header + notice + statusHtml + renderStudentCard() + attention + renderReservationPanel({ suggested: isReservationSession(session) });
  }

  function bindTeacherHeader(activeTab) {
    bindPanelHeader();
    bindTeacherTabs((tab) => {
      const session = sessions.get(appState.activeConvId);
      if (session) {
        if (session.form) syncFormFromDom(root, session);
        session.tab = tab;
      }
      render();
    });
    if (activeTab !== "list") bindExitWaitBanner();
    if (activeTab === "ctx") {
      bindStudentCard();
      bindReservationPanel();
    }
    const rereadBtn = root.querySelector("#rereadBtn");
    if (rereadBtn) rereadBtn.onclick = () => loadConversation(appState.activeConvId, true);
  }

  function renderTeacherPanel() {
    const activeConvId = appState.activeConvId;
    const session = activeConvId ? sessions.get(activeConvId) : null;
    const activeTab = checklist.open ? "list" : session?.tab || "ctx";
    if (session?.data) {
      session.form ??= createInitialForm(session);
      session.expanded ??= {};
    }
    const headerHtml = renderTeacherHeader(session, activeTab, session?.data && activeTab !== "list" ? renderStatusBar(session) : "");

    // 15/12: the checklist is about the shift, not about the open conversation.
    if (activeTab === "list") {
      panelEl.innerHTML = headerHtml + renderChecklist();
      bindTeacherHeader(activeTab);
      bindChecklist();
      return;
    }

    if (!activeConvId) {
      panelEl.innerHTML = `${headerHtml}<p class="note-text">Bấm vào hội thoại của học viên.</p>`;
      bindTeacherHeader(activeTab);
      return;
    }

    const askSalesHtml = activeTab === "ctx" ? renderAskSales() : "";
    const studentName = () => getActiveCustomerName() || session?.data?.ten || session?.data?.card?.hoc_vien || "";

    if (session?.loading && !session.data) {
      panelEl.innerHTML = `${headerHtml}${askSalesHtml}<p class="note-text">Đang đọc chat… <b id="loadingTimer">0 giây</b></p>`;
      bindTeacherHeader(activeTab);
      if (activeTab === "ctx") bindAskSales(studentName);
      return;
    }

    if (session?.error && !session.data) {
      panelEl.innerHTML = `${headerHtml}${askSalesHtml}<p class="note-text error-text">${escapeHtml(session.error)}</p><p class="note-text"><button id="retryLoadBtn">Thử lại</button></p>`;
      bindTeacherHeader(activeTab);
      if (activeTab === "ctx") bindAskSales(studentName);
      root.querySelector("#retryLoadBtn").onclick = () => loadConversation(activeConvId, false);
      return;
    }

    if (!session?.data) {
      panelEl.innerHTML = headerHtml + askSalesHtml;
      bindTeacherHeader(activeTab);
      if (activeTab === "ctx") bindAskSales(studentName);
      return;
    }

    const practiceTitle = session.data.card?.dang_tap?.bai
      ? String(session.data.card.dang_tap.bai).split(/:\s*/)[0]
      : "";

    const bodyHtml =
      activeTab === "ctx"
        ? askSalesHtml + renderContextTab(session, practiceTitle) + renderTeacherReminderBlock()
        : renderDraftingTab(session, practiceTitle, render);

    panelEl.innerHTML = headerHtml + bodyHtml;
    bindTeacherHeader(activeTab);

    const taskSelect = root.querySelector("#sessionTaskSelect");
    if (taskSelect) {
      taskSelect.onchange = () => {
        syncFormFromDom(root, session);
        session.form.tacVu = taskSelect.value;
        if (/Bảo lưu/.test(taskSelect.value)) showReservation();
        else render();
      };
    }

    if (activeTab !== "list") bindExitWaitBanner();
    if (activeTab === "ctx") {
      bindAskSales(studentName);
      bindContextTabEvents(root, session, getActiveId, render);
      bindReminderCard();
    } else {
      bindDraftingTabEvents(root, session, {
        getActiveId,
        reloadConversation: loadConversation,
        onRender: render,
      });
    }
  }

  function render() {
    guardedRender();
  }

  function drawPanel() {
    if (!appState.user) {
      panelEl.innerHTML = renderSignedOutPanel(renderPanelHeader());
      bindPanelHeader();
      bindSignedOutPanel();
      return;
    }
    const mode = getPanelMode();
    if (mode === "sales") renderSalesPanel(panelEl);
    else if (mode === "cskh") renderCskhPanel(panelEl);
    else renderTeacherPanel();

    // Managers: sheet-sync warning right under the header, in every mode.
    const warning = renderSyncWarning();
    if (warning) panelEl.querySelector(".header")?.insertAdjacentHTML("afterend", warning);
  }

  function pollActiveConversation() {
    overlay.updateLayout();

    const timerEl = root.querySelector("#loadingTimer");
    const activeSession = appState.activeConvId && sessions.get(appState.activeConvId);
    if (timerEl && activeSession?.loading) {
      const elapsedSec = Math.round((Date.now() - activeSession.startedAt) / 1000);
      timerEl.textContent = `${elapsedSec} giây`;
    }

    // Signed out: read no conversation at all.
    if (!appState.user) return;

    // 18/12 thầy: rời hội thoại chưa đọc mà chưa xử lý ⇒ đánh dấu lại chưa đọc. Mọi vai. Công tắc máy chủ, mặc định TẮT.
    // Ghi lần mở và dấu chưa đọc luôn (chỉ trong bộ nhớ); công tắc chỉ quyết lúc gửi (ca mở ngay lúc tải: bấm ngay lúc Pancake vừa tải).
    refreshUnreadGuardSwitch();
    trackActiveConversation(getActiveUnreadGuardConversationId(), getActiveCustomerName());
    for (const row of scanConversationRows()) rememberRowState(row.conv, row.unread);
    refreshLetDriftOffer();

    // 13/12: Sales closing slip on Zalo. Zalo ids (pzl_u_…) never become activeConvId; Sales mode tracks them here.
    if (getPanelMode() === "sales") {
      const zaloId = getActiveZaloConversationId();
      if (zaloId !== appState.zaloConvId) {
        appState.zaloConvId = zaloId;
        if (zaloId) appState.activeConvId = null;
        render();
        return;
      }
    }

    const detectedId = getActiveConversationId();
    if (!detectedId || detectedId === appState.activeConvId) return;
    appState.activeConvId = detectedId;
    reportOpen(detectedId); // 20/12: the server gives an unheld case to the GV who just opened it

    // Sales / CSKH: no automatic AI card; their panels load what they need.
    if (getPanelMode() !== "gv") {
      render();
      return;
    }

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

  const PRE_KEY = "tro-ly-chua-doc-truoc-khi-tai";
  configureUnreadGuard({
    api: callCopilotApi,
    getPhien: async () => (await chrome.storage.local.get("phien")).phien || "",
    onChange: () => render(),
    open: (conv) => openConversation(conv),
    isManager: () => appState.user?.vai === "ql",
    rowUnreadNow: (conv) => {
      const box = document.getElementById(conv);
      return box ? readRowUnread(box) : null;
    },
    // c3: cất qua lần tải lại trang của CHÍNH tab này (sessionStorage theo tab), chỉ mã hội thoại và giờ.
    savePre: (pre) => sessionStorage.setItem(PRE_KEY, JSON.stringify(pre)),
    log: (...parts) => console.debug("[Trợ lý chưa đọc]", ...parts),
  });
  // c3: Trợ lý vừa tải lại trang để mở một hội thoại chưa đọc ⇒ lần mở đầu tiên đúng hội thoại đó tính là "lúc mở chưa đọc".
  try {
    const pre = JSON.parse(sessionStorage.getItem(PRE_KEY) || "null");
    sessionStorage.removeItem(PRE_KEY); // dùng một lần
    applyStateBeforeReload(pre);
  } catch { /* hỏng thì làm như cũ */ }
  // Dấu chưa đọc phải đọc TRƯỚC khi Pancake mở hội thoại (và xoá dấu): bắt lúc bấm dòng ở cột trái, kể cả bấm do công cụ.
  const noteRowBeforeOpen = (event) => {
    if (event.button) return; // chuột phải / giữa không mở hội thoại (Uỷ ban lượt 22, ĐẸP)
    const box = conversationBoxOf(event.target?.closest?.(".conversation-list-item"));
    if (!box) return; // không phải dòng hội thoại, hoặc bình luận / nhóm Messenger: không áp dụng
    rememberRowState(box.id, readRowUnread(box));
    // Uỷ ban lượt 10: cú bấm dòng (kể cả công cụ tự bấm) là một lần mở luôn, không chờ nhịp 700 ms.
    // Mở rồi rời trong một nhịp thì trước đây bị sót, không bao giờ được đánh dấu lại.
    trackActiveConversation(box.id);
  };
  document.addEventListener("pointerdown", noteRowBeforeOpen, true);
  document.addEventListener("click", noteRowBeforeOpen, true);
  // Nút "Đánh dấu chưa đọc" của chính Pancake (thanh đầu hội thoại đang mở): người đã tự đánh dấu (Uỷ ban lượt 22).
  document.addEventListener("click", (event) => {
    if (event.target?.closest?.('[aria-label="Đánh dấu chưa đọc"]')) notePancakeMarkedUnread();
  }, true);
  window.addEventListener("pagehide", leaveOnPageHide);
  // 19/12: cảnh báo và lần mở của người cũ không sang người mới. Lần đăng nhập đầu (chưa có ai ⇒ có người) không tính là đổi:
  // lần mở ngay lúc tải trang vẫn là của người vừa đăng nhập lại.
  let lastUserId = null;
  onUserChange((user) => {
    const before = lastUserId;
    lastUserId = user?.id || null;
    if (before && before !== lastUserId) endVisitsForUserChange();
  });
  // Đăng nhập / đăng xuất ở tab Pancake khác: phiên chung đổi ⇒ hỏi lại công tắc ngay (tầng chưa đọc nhớ sẵn phiên cho lúc đóng tab).
  chrome.storage.onChanged?.addListener?.((changes, area) => {
    if (area === "local" && changes.phien) refreshUnreadGuardSwitch(true);
  });
  // Facebook báo tin không tới: tin đó không tính là đã trả lời khách (SYT 18/12).
  addSendFailureListener((conv) => noteSendFailure(conv));

  render();
  restoreViewAs().then(() => restoreSession());
  startSessionSync(); // 18/12 tối (S3): đăng nhập / đăng xuất ở tab Pancake khác thì tab này theo
  initStudentCardStorage();
  loadPackageRules(); // 15/12: package list (DH, TH…) from the shared rules on the server
  startSyncWarningPolling();
  startSalesWatchers();
  startReminderPolling();
  startReminderAutofill();
  startSendFailureWatch();
  startDailyTasks();
  // New assignments while the teacher is reading or writing: only the tab label and the notice change.
  checklist.onQuietUpdate = () => {
    const label = root.querySelector('[data-tab="list"]');
    const hasTabs = renderTeacherTabs(false, "ctx").includes('data-tab="list"');
    if (Boolean(label) !== hasTabs) {
      const session = sessions.get(appState.activeConvId);
      if (session?.form) syncFormFromDom(root, session);
      render();
      return;
    }
    if (label) label.textContent = `Checklist · ${checklist.data?.giu?.length || 0}`;
    replaceHeaderNotices(root, panelEl, renderExitWaitBanner() + renderHolderNotice(), bindExitWaitBanner);
    if (!checklist.askSales && !checklist.pendingSales && root.querySelector("#askSales")) checklist.redrawSales?.();
  };
  startChecklistPolling();

  pollActiveConversation();
  setInterval(pollActiveConversation, POLL_INTERVAL_MS);
  window.addEventListener("resize", () => overlay.updateLayout());
}

bootstrap();
