// CSKH panel: three tabs — "Việc hôm nay" (server task list + runs), "Nhắc trả bài" (homework reminders),
// "Học viên" (student card). No AI except the "CẦN LƯU Ý" block for real students.

import { checklist, openConv } from "../checklist/checklist-store.js";
import { bindAskGv, renderAskGv } from "../checklist/checklist-view.js";
import { bindStaffAttention, renderStaffAttention } from "../context/staff-attention.js";
import { bindPanelHeader, renderPanelHeader } from "../panel-header.js";
import { bindStudentCard, renderStudentCard } from "../profile-bridge/student-card.js";
import { bindReservationPanel, renderReservationPanel } from "../reservation/reservation-panel.js";
import { getReservationState, loadReservation } from "../reservation/reservation-store.js";
import { appState, onPanelClick, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";
import { dailyTasks, loadDailyTasks } from "./daily-tasks.js";
import { bindDailyTasksTab, countOpenTasks, isTaskListFresh, renderDailyTasksTab } from "./daily-tasks-view.js";
import { bindReminderTab, renderReminderTab } from "./reminder-list.js";
import { loadQuickReplyTexts, loadReminders, reminderState } from "./reminder-store.js";

function renderTabs() {
  const counts = reminderState.ds?.dem;
  const due = counts ? counts.ton + counts.nay : 0;
  const spacedDue = counts?.gian?.can || 0;
  const tab = (key, label) =>
    `<button role="tab" data-cskh-tab="${key}" aria-selected="${reminderState.tab === key}" style="flex:none;width:100%;min-width:0;display:flex;align-items:center;justify-content:center;text-align:center;font-size:11px;padding:0 2px">${label}</button>`;
  return `<div class="tabs" role="tablist" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr))">${tab("viec", `Việc hôm nay${isTaskListFresh() ? ` · ${countOpenTasks()}` : ""}`)}${tab(
    "nhac",
    `Nhắc trả bài${counts ? ` · ${due + spacedDue}` : ""}`,
  )}${tab("hv", "Học viên")}</div>`;
}

// 19/12 thầy ("phần cần lưu ý đang đc thể hiện ở cả 3 tab luôn … nằm ở bên tab học viên là đủ rồi"): CẦN LƯU Ý and
// Bảo lưu show only in Học viên. CẦN LƯU Ý (tang, bệnh) sits above Bảo lưu (15/12), so opening Bảo lưu never pushes it
// out of view. The profile still loads on every tab: getOpenStudentName gives the request to GV the student's name.
function renderBody() {
  const conversationId = appState.activeConvId;
  if (conversationId) loadReservation(conversationId);
  if (reminderState.tab === "viec") return renderDailyTasksTab();
  if (reminderState.tab === "hv") {
    return conversationId
      ? renderStudentCard() + renderStaffAttention() + renderReservationPanel({ quiet: true })
      : `<p class="note-text">Bấm vào hội thoại của học viên.</p>`;
  }
  if (reminderState.loi && !reminderState.ds) return `<p class="note-text error-text">${escapeHtml(reminderState.loi)}</p>`;
  if (!reminderState.ds) return `<p class="note-text">Đang tải danh sách…</p>`;
  return renderReminderTab();
}

// 15/12 SỞ GIÁO DỤC: a request to GV must carry the student's name (on Page nhỏ and Zalo the GV saw only "Học viên").
// Profile first (the Bảo lưu block reads it for every open conversation), then the reminder and task lists.
export function getOpenStudentName(conversationId = appState.activeConvId) {
  if (!conversationId) return "";
  const names = [...new Set((getReservationState(conversationId).data?.khoa || []).map((course) => course.ten).filter(Boolean))];
  if (names.length) return names.join(", "); // two children of one parent: both names
  const row = reminderState.ds?.ds?.find((item) => item.conv === conversationId) || dailyTasks.ds?.find((task) => task.conv === conversationId);
  return row?.ten || "";
}

// 19/12 thầy ("Cắt cả 3", tinh gọn khung mục A): "Gửi yêu cầu cho GV" and its "Đã gửi GV · N đang chờ" line are only in
// Học viên. On the other two tabs the block shows only while a send is in progress (10 s Hoàn tác), the "Dặn GV" form is
// open, or there is a message to read: a button or a message never disappears because the tab changed.
export function renderAskGvForTab() {
  if (reminderState.tab === "hv") return renderAskGv();
  const conv = openConv();
  const busy = (conv && (checklist.pending?.conv === conv || checklist.ask?.conv === conv)) || checklist.msg;
  return busy ? renderAskGv({ compact: true }) : "";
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
  panelEl.innerHTML = header + renderAskGvForTab() + renderBody();

  bindPanelHeader();
  bindAskGv(() => getOpenStudentName());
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
