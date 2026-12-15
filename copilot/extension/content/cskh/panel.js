// CSKH panel: three tabs — "Việc hôm nay" (server task list + runs), "Nhắc trả bài" (homework reminders),
// "Học viên" (student card). No AI except the "CẦN LƯU Ý" block for real students.

import { bindAskGv, renderAskGv } from "../checklist/checklist-view.js";
import { bindStaffAttention, renderStaffAttention } from "../context/staff-attention.js";
import { bindPanelHeader, renderPanelHeader } from "../panel-header.js";
import { bindStudentCard, renderStudentCard } from "../profile-bridge/student-card.js";
import { bindReservationPanel, renderReservationPanel } from "../reservation/reservation-panel.js";
import { appState, onPanelClick, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";
import { loadDailyTasks } from "./daily-tasks.js";
import { bindDailyTasksTab, countOpenTasks, isTaskListFresh, renderDailyTasksTab } from "./daily-tasks-view.js";
import { bindReminderTab, renderReminderTab } from "./reminder-list.js";
import { loadQuickReplyTexts, loadReminders, reminderState } from "./reminder-store.js";

function renderTabs() {
  const counts = reminderState.ds?.dem;
  const due = counts ? counts.ton + counts.nay : 0;
  const spacedDue = counts?.gian?.can || 0;
  const tab = (key, label) =>
    `<button role="tab" data-cskh-tab="${key}" aria-selected="${reminderState.tab === key}">${label}</button>`;
  return `<div class="tabs" role="tablist">${tab("viec", `Việc hôm nay${isTaskListFresh() ? ` · ${countOpenTasks()}` : ""}`)}${tab(
    "nhac",
    `Nhắc trả bài${counts ? ` · ${due + spacedDue}` : ""}`,
  )}${tab("hv", "Học viên")}</div>`;
}

// 15/12: CẦN LƯU Ý (tang, bệnh) always sits above the Bảo lưu block, so opening Bảo lưu never pushes it out of view.
// `notes` = CẦN LƯU Ý + Bảo lưu of the open person; each tab puts it right under the person being worked on.
function renderBody() {
  const conversationId = appState.activeConvId;
  const notes = conversationId ? renderStaffAttention() + renderReservationPanel({ quiet: true }) : "";
  if (reminderState.tab === "viec") return renderDailyTasksTab(notes);
  if (reminderState.tab === "hv") {
    return conversationId ? renderStudentCard() + notes : `<p class="note-text">Bấm vào hội thoại của học viên.</p>`;
  }
  if (reminderState.loi && !reminderState.ds) return `<p class="note-text error-text">${escapeHtml(reminderState.loi)}</p>${notes}`;
  if (!reminderState.ds) return `<p class="note-text">Đang tải danh sách…</p>${notes}`;
  return renderReminderTab(notes);
}

export function renderCskhPanel(panelEl) {
  if (!reminderState.ds && !reminderState.dang && !reminderState.loi) loadReminders();
  if (reminderState.ds && !reminderState.mau) loadQuickReplyTexts();

  const header = renderPanelHeader({
    mode: "cskh",
    badge: "CSKH",
    actionsHtml: `<button class="icon-btn" id="reloadRemindersBtn" title="Tải lại danh sách" aria-label="Tải lại">↻</button>`,
    tabsHtml: renderTabs(),
  });
  panelEl.innerHTML = header + renderAskGv() + renderBody();

  bindPanelHeader();
  bindAskGv();
  bindReservationPanel();
  onPanelClick("#reloadRemindersBtn", () => {
    reminderState.luc = 0;
    reminderState.mau = null;
    loadReminders();
    loadDailyTasks(); // 15/12: ↻ also reloads Việc hôm nay
  });
  onPanelClick("[data-cskh-tab]", (button) => {
    reminderState.tab = button.dataset.cskhTab;
    requestRender();
  });
  bindStaffAttention();
  if (reminderState.tab === "hv") bindStudentCard();
  if (reminderState.tab === "viec") bindDailyTasksTab();
  if (reminderState.tab === "nhac" && reminderState.ds) bindReminderTab();
}
