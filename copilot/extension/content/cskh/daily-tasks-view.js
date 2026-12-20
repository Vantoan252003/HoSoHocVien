// "Việc hôm nay" tab rendering and buttons: groups with "Làm", the running person, other tasks of the open
// person, step checklist, A/B variant switch, evaluation-sheet image copy.

import { appState, onPanelClick, queryPanel, requestRender } from "../shared/app-state.js";
import { copyImageFromProfileSite } from "../shared/clipboard.js";
import { todayVietnamDayNumber } from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import { isFrameShowingConversation } from "../shared/pancake-dom.js";
import {
  advanceTaskRun,
  completeTask,
  checkTodayMessages,
  countOpenTasks,
  dailyTasks,
  fillTaskStep,
  findTask,
  getRunTask,
  getTaskGroupLabel,
  getTasksOfGroup,
  getTaskVariant,
  getTaskWork,
  isTaskDone,
  isTaskListFresh,
  leaveTask,
  loadDailyTasks,
  markTaskDone,
  unmarkTask,
  persistTaskRun,
  startTaskRun,
  TASK_GROUPS,
  TASK_KIND_LABELS,
  taskRun,
} from "./daily-tasks.js";
import { formatDayText } from "./day-text.js";
import { getStepLabel } from "./quick-reply-text.js";
import { goToConversation, reminderState } from "./reminder-store.js";

export { countOpenTasks, isTaskListFresh };

// 14/12: text in the composer that the machine could not rewrite. Kept apart from `msg`, which other actions overwrite.
const renderNotRewritten = (task, work) =>
  work.dien && work.chuaDoi && !isTaskDone(task) ? `<div class="error-text">${escapeHtml(work.chuaDoi)}</div>` : "";

function renderSteps(task) {
  const work = getTaskWork(task);
  const steps = getTaskVariant(task)?.buoc || [];
  const done = isTaskDone(task);
  return steps
    .map((step, index) =>
      index === work.b && work.dien && !work.msg && !work.chuaDoi && !done
        ? `<div class="filled-note">${escapeHtml(getStepLabel(step))} · đã điền</div>`
        : `<div class="task-step ${index === work.b && !done ? "is-current" : ""}">${done || index < work.b ? "✓" : "○"} ${escapeHtml(getStepLabel(step))}</div>`,
    )
    .join("");
}

function renderVariantSwitch(task) {
  if (!(task.kieu?.length > 1) || isTaskDone(task)) return "";
  const work = getTaskWork(task);
  return `<div class="reminder-actions">${task.kieu
    .map(
      (variant) =>
        `<button class="variant-btn" aria-pressed="${variant.k === work.k}" data-task-variant="${escapeHtml(variant.k)}" data-task-id="${escapeHtml(task.id)}" title="${escapeHtml(variant.ten)}">${escapeHtml(variant.k)} · ${escapeHtml(variant.ten)}</button>`,
    )
    .join("")}</div>`;
}

// 14/12 thầy: student already renewed ⇒ no renewal offer is filled; say why and let the person mark the task.
const renderNoSentence = (task) =>
  task.trong && !isTaskDone(task)
    ? `<div class="student-warning is-block">${escapeHtml(task.trong)}<div class="reminder-actions"><button data-task-mark="${escapeHtml(task.id)}">Đánh dấu hoàn thành</button></div></div>`
    : "";

function renderSheetImages(task) {
  if (task.loai !== "l2" || isTaskDone(task)) return "";
  if (!task.phieu?.length) return "";
  return `<div class="reminder-actions">${task.phieu
    .map((url, index) => `<button data-sheet-image="${escapeHtml(url)}">Chép ảnh phiếu${task.phieu.length > 1 ? ` ${index + 1}` : ""}</button>`)
    .join("")}</div>`;
}

function renderRunBanner() {
  const task = getRunTask();
  if (!task) return "";
  const total = taskRun.ids.length;
  const work = getTaskWork(task);
  const check = dailyTasks.kiem?.id === task.id ? dailyTasks.kiem : null;
  const fillAnyway = task.trong ? "" : `<button data-task-run="fill-anyway">Đã đọc, vẫn điền</button>`; // no approved sentence ⇒ nothing to fill
  let state = "";
  if (work.ghi) {
    // Uỷ ban đợt 4 mục 3: sent, not written yet ⇒ no ✓, no fill button; the error says not to send again.
    state = work.ghi === "dang" ? `<div class="muted">Tin đã gửi · đang ghi…</div>` : `<div class="reminder-actions"><button class="primary-btn" data-task-record="${escapeHtml(task.id)}">Ghi lại</button></div>`;
  } else if ((task.conv !== appState.activeConvId || !isFrameShowingConversation(task.conv)) && reminderState.dungMo === task.conv) {
    state = `<div><button class="link-btn" data-task-run="reopen">Mở lại</button></div>`; // 18/12: "Quay lại" at the unread warning
  } else if (task.conv !== appState.activeConvId || !isFrameShowingConversation(task.conv)) {
    state = `<div class="muted">Đang mở hội thoại…${
      Date.now() - (dailyTasks.choLuc || 0) > 8000 ? ` <button class="link-btn" data-task-run="reopen">Mở lại</button>` : ""
    }</div>`;
  } else if (!check || check.tt === "dang") {
    state = `<div class="muted">Đang kiểm tin mới…</div>`;
  } else if (check.tt === "loi" && !work.dien && !isTaskDone(task)) {
    state = `<div class="reminder-alert is-amber"><b>Chưa kiểm được tin mới</b> (${escapeHtml(check.ly)})<div class="reminder-actions"><button data-task-run="recheck">Kiểm lại</button>${fillAnyway}</div></div>`;
  } else if (check.tt === "xet" && !work.dien && !isTaskDone(task)) {
    state = `<div class="student-warning is-block"><b>Hôm nay học viên đã nhắn ${check.hv} tin</b>${check.bai ? ` (${check.bai} bài/ảnh)` : ""}${fillAnyway && `<div class="reminder-actions">${fillAnyway}</div>`}</div>`;
  }
  if (check && check.nv && check.tt !== "dang") state += `<div class="muted">Nhân viên đã nhắn ${check.nv} tin hôm nay</div>`;

  const leaveForm =
    dailyTasks.boLy != null
      ? `<div class="student-warning is-block is-red">Chưa thấy tin nhắc được gửi.
          <input id="leaveReasonInput" placeholder="Lý do" value="${escapeHtml(dailyTasks.boLy)}" class="full-width mt-6">
          <div class="reminder-actions"><button class="primary-btn" data-task-run="leave-confirm" title="Người này vẫn nằm trong Còn tồn">Bỏ qua</button><button data-task-run="back">Quay lại</button></div></div>`
      : "";
  // 15/12: the composer had text (or A/B was switched) ⇒ the automatic fill is over; this button fills the current step.
  const step = getTaskVariant(task)?.buoc?.[work.b];
  const canFill = step && !work.ghi && !isTaskDone(task) && !work.dien && !task.trong && !dailyTasks.cho && (check?.tt === "ok" || check?.tt === "dien");
  const fillButton = canFill ? `<button class="primary-btn" data-task-fill="${escapeHtml(task.id)}">Điền ${escapeHtml(getStepLabel(step))}</button>` : "";
  const buttons = `<div class="reminder-actions">${fillButton}${
    isTaskDone(task) ? `<button class="primary-btn" data-task-run="next">Người tiếp theo</button>` : `<button data-task-run="leave">Bỏ qua người này</button>`
  }<button class="link-btn" data-task-run="stop">Dừng</button></div>`;

  return `<div class="run-banner"><b>ĐANG LÀM · ${escapeHtml(getTaskGroupLabel(taskRun.nhom))} · người ${Math.min(taskRun.i + 1, total)}/${total}</b>
    <div class="mt-4"><b>${escapeHtml(task.ten || task.ma)}</b> <span class="muted">${escapeHtml(task.ma)}${task.xung ? ` · xưng "${escapeHtml(task.xung)}"` : ""}</span></div>
    <div class="muted">${escapeHtml(task.txt)}</div>${state}${renderNoSentence(task)}${renderVariantSwitch(task)}${renderSteps(task)}${renderNotRewritten(task, work)}${renderSheetImages(task)}
    ${work.msg ? `<div class="muted error-text">${escapeHtml(work.msg)}</div>` : ""}
    ${leaveForm || buttons}</div>`;
}

// Tasks of the open person outside the run (do the other tabs' tasks right here too).
function renderOpenPersonTasks() {
  const conversationId = appState.activeConvId;
  if (!conversationId) return "";
  const runTask = getRunTask();
  const tasks = (dailyTasks.ds || []).filter((task) => task.conv === conversationId && !isTaskDone(task) && task.id !== runTask?.id);
  if (!tasks.length) return "";
  return `<div class="person-tasks"><b>${runTask ? "NGƯỜI NÀY CÒN VIỆC KHÁC" : "VIỆC CỦA NGƯỜI NÀY HÔM NAY"}</b>${tasks
    .map((task) => {
      const work = getTaskWork(task);
      const multiStep = (getTaskVariant(task)?.buoc?.length || 0) > 1 || work.dien || work.b;
      const step = getTaskVariant(task)?.buoc?.[work.b];
      return `<div class="mt-6"><div>${TASK_KIND_LABELS[task.loai] || escapeHtml(task.loai)}${task.ton ? ` · từ ${formatDayText(task.D)}` : ""}</div>
        ${task.txt && task.txt !== TASK_KIND_LABELS[task.loai] ? `<div class="muted">${escapeHtml(task.txt)}</div>` : ""}
        ${renderNoSentence(task)}${renderVariantSwitch(task)}${multiStep ? renderSteps(task) : ""}${renderNotRewritten(task, work)}${renderSheetImages(task)}
        ${work.msg ? `<div class="muted error-text">${escapeHtml(work.msg)}</div>` : ""}
        ${work.ghi === "loi" ? `<div class="reminder-actions"><button class="primary-btn" data-task-record="${escapeHtml(task.id)}">Ghi lại</button></div>` : ""}
        <div class="reminder-actions">${
          work.dien || task.trong || work.ghi || !step
            ? ""
            : `<button class="primary-btn" data-task-fill="${escapeHtml(task.id)}">Điền${step ? ` ${escapeHtml(getStepLabel(step))}` : ""}</button>`
        }</div></div>`;
    })
    .join("")}</div>`;
}

// 14/12: show the day of the profile data itself, not the minute the server computed the list
// (a failed sheet sync looked fresh). Data from the day before is normal until the morning sync.
function renderDataDay() {
  if (!Number.isFinite(dailyTasks.nguon)) return `<div class="mt-8 muted">Chưa rõ ngày dữ liệu hồ sơ</div>`;
  const day = formatDayText(dailyTasks.nguon);
  return todayVietnamDayNumber() - dailyTasks.nguon > 1
    ? `<div class="mt-8 error-text"><b>Dữ liệu hồ sơ đang dừng ở ngày ${day}.</b> Báo quản lý.</div>`
    : `<div class="mt-8 muted">Dữ liệu hồ sơ ngày ${day}</div>`;
}

// 19/12 thầy: CẦN LƯU Ý and Bảo lưu are only in the Học viên tab (cskh/panel.js), no longer here.
export function renderDailyTasksTab() {
  if (!isTaskListFresh()) {
    if (!dailyTasks.loi && dailyTasks.ds) loadDailyTasks();
    return (dailyTasks.loi
      ? `<div class="reminder-panel"><div class="my-8 muted">${escapeHtml(dailyTasks.loi)}</div><div class="reminder-actions"><button data-task-run="reload">Thử lại</button></div></div>`
      : `<div class="reminder-panel"><div class="my-8 muted">Đang lấy việc hôm nay…</div></div>`);
  }
  // 15/12 Uỷ ban bản 2: empty groups go to the bottom with "· 0", never hidden ("no task" ≠ "not loaded").
  const empty = TASK_GROUPS.filter(([key]) => !getTasksOfGroup(key).length)
    .map(([key, label]) => `<div class="task-group"><button class="task-name" data-task-group="${key}" disabled><b>${label}</b> · 0</button></div>`)
    .join("");
  const groups = TASK_GROUPS.map(([key, label]) => {
    const tasks = getTasksOfGroup(key);
    if (!tasks.length) return "";
    const open = tasks.filter((task) => !isTaskDone(task));
    const doable = open.filter((task) => task.conv);
    const expanded = dailyTasks.mo[key];
    const action =
      doable.length && !taskRun.chay ? `<button data-task-group-run="${key}">Làm</button>` : "";
    // 19/12 thầy chốt (câu 15) "Gập trong Còn tồn": tasks older than 7 days (server flag `qua`) stay in Còn tồn,
    // gathered in a "Quá 7 ngày" sub-group with its count, folded by default.
    const old = key === "ton" ? tasks.filter((task) => task.qua) : [];
    const oldOpen = old.filter((task) => !isTaskDone(task)).length;
    const oldExpanded = dailyTasks.mo.qua7;
    const renderRow = (task) => {
      // 20/12 BÍ THƯ duyệt (Uỷ ban đợt 4 ĐẸP): ✓ says what it is based on (hover); a ✓ kept in nhac-tay can be taken back.
      const status = isTaskDone(task)
        ? ` · <span title="${escapeHtml(task.cc || "Đã đánh dấu trong lần mở này")}">✓</span>${
            task.tay || dailyTasks.xong[task.id] ? ` <button class="link-btn" data-task-unmark="${escapeHtml(task.id)}">Bỏ đánh dấu</button>` : ""
          }${getTaskWork(task).boLoi ? ` <span class="error-text">${escapeHtml(getTaskWork(task).boLoi)}</span>` : ""}`
        : getTaskWork(task).ghi === "loi"
          ? ` · <span class="error-text">chưa ghi được</span>`
          : !task.conv
          ? " · chưa nối hội thoại"
          : dailyTasks.de[task.id] || task.bo
            ? ` · để lại: ${escapeHtml(dailyTasks.de[task.id] || task.bo)}`
            : "";
      return `<div class="task-row ${isTaskDone(task) ? "is-done" : ""}"><button class="task-name" data-task-open="${escapeHtml(task.id)}"${task.conv ? "" : " disabled"}>${escapeHtml(task.ten || task.ma)}</button><span class="muted">${escapeHtml(task.ma)}${key === "ton" ? ` · ${TASK_KIND_LABELS[task.loai] || escapeHtml(task.loai)} ${formatDayText(task.D)}` : ""}${status}</span></div>`;
    };
    const oldGroup = old.length
      ? `<div class="task-row"><button class="task-name" data-task-group="qua7"><b>Quá 7 ngày</b> · còn ${oldOpen}/${old.length} <small>${oldExpanded ? "▾" : "▸"}</small></button></div>${oldExpanded ? old.map(renderRow).join("") : ""}`
      : "";
    const rows = expanded ? tasks.filter((task) => !old.includes(task)).map(renderRow).join("") + oldGroup : "";
    return `<div class="task-group"><button class="task-name" data-task-group="${key}"><b>${label}</b> · còn ${open.length}/${tasks.length} <small>${expanded ? "▾" : "▸"}</small></button>${action}</div>${rows}`;
  }).join("");

  const pausedLeft =
    taskRun.dung && !taskRun.chay && taskRun.ngay === todayVietnamDayNumber()
      ? taskRun.ids.slice(taskRun.i).map(findTask).filter((task) => task && task.conv && !isTaskDone(task)).length
      : 0;
  const paused = pausedLeft
    ? `<div class="run-banner"><b>ĐÃ DỪNG LƯỢT · ${escapeHtml(getTaskGroupLabel(taskRun.nhom))}</b><div class="muted">Còn ${pausedLeft} người</div><div class="reminder-actions"><button class="primary-btn" data-task-run="resume">Làm tiếp</button><button class="link-btn" data-task-run="drop">Bỏ lượt này</button></div></div>`
    : "";

  const total = dailyTasks.ds.length;
  const open = dailyTasks.ds.filter((task) => !isTaskDone(task)).length;
  // Uỷ ban đợt 4 mục 3: Pancake reported a failed send after the ✓ (the run had moved on) ⇒ the ✓ was taken back.
  const failed = dailyTasks.loiGui;
  // 20/12 BÍ THƯ duyệt: Facebook says the message cannot reach the student ⇒ same Gmail path as the reminder list.
  const failedHead = failed?.gmail === "chuyen"
    ? `Facebook báo không tới: đã chuyển ${escapeHtml(failed.ten)} sang Liên hệ qua Gmail ở tab Nhắc trả bài`
    : failed?.gmail === "san"
      ? `Facebook báo không tới: ${escapeHtml(failed.ten)} đã ở Liên hệ qua Gmail ở tab Nhắc trả bài`
      : `Tin cho ${escapeHtml(failed?.ten || "")} chưa tới học viên`;
  const failedNote = failed?.gmailLoi ? `<div>${escapeHtml(failed.gmailLoi)}</div>` : "";
  const failedLine = failed
    ? `<div class="reminder-alert is-red"><b>${failedHead}</b> (${escapeHtml(failed.cau)})${failedNote}<div class="reminder-actions"><button data-task-open="${escapeHtml(failed.id)}">Mở</button><button class="link-btn" data-task-failed="seen">Đã xem</button></div></div>`
    : "";
  return `<div class="reminder-panel">${failedLine}${renderRunBanner()}${paused}${renderOpenPersonTasks()}
    ${dailyTasks.xongLuot && !taskRun.chay ? `<div class="my-6 muted">✓ Xong lượt ${escapeHtml(getTaskGroupLabel(dailyTasks.xongLuot))}</div>` : ""}
    <div class="mt-8 muted">còn ${open}/${total}</div>${groups}${empty}
    ${renderDataDay()}</div>`;
}

export function bindDailyTasksTab() {
  onPanelClick("[data-task-group]", (button) => {
    const key = button.dataset.taskGroup;
    dailyTasks.mo[key] = !dailyTasks.mo[key];
    requestRender();
  });
  onPanelClick("[data-task-group-run]", (button) => startTaskRun(button.dataset.taskGroupRun));
  onPanelClick("[data-task-open]", (button) => {
    const task = findTask(button.dataset.taskOpen);
    if (task?.conv && task.conv !== appState.activeConvId) goToConversation(task.conv, task.ma.split(" ")[0], false);
  });
  onPanelClick("[data-task-variant]", (button) => {
    const task = findTask(button.dataset.taskId);
    if (!task) return;
    const work = getTaskWork(task);
    if (work.dien) {
      work.msg = "Xoá chữ trong ô soạn rồi đổi kiểu.";
      requestRender();
      return;
    }
    work.k = button.dataset.taskVariant;
    work.b = 0;
    requestRender();
  });
  onPanelClick("[data-task-fill]", (button) => {
    const task = findTask(button.dataset.taskFill);
    if (task) fillTaskStep(task);
  });
  onPanelClick("[data-task-record]", (button) => {
    const task = findTask(button.dataset.taskRecord);
    if (task) completeTask(task);
  });
  onPanelClick("[data-task-failed]", () => {
    dailyTasks.loiGui = null;
    requestRender();
  });
  onPanelClick("[data-task-unmark]", (button) => {
    const task = findTask(button.dataset.taskUnmark);
    if (task) unmarkTask(task);
  });
  onPanelClick("[data-task-mark]", (button) => {
    const task = findTask(button.dataset.taskMark);
    if (task) markTaskDone(task);
  });
  onPanelClick("[data-sheet-image]", async (button) => {
    const task = getRunTask() || (dailyTasks.ds || []).find((item) => item.conv === appState.activeConvId && item.loai === "l2");
    const message = await copyImageFromProfileSite(button.dataset.sheetImage);
    if (task) getTaskWork(task).msg = message;
    requestRender();
  });

  onPanelClick("[data-task-run]", (button) => {
    const action = button.dataset.taskRun;
    const task = getRunTask();
    if (action === "reload") {
      dailyTasks.loi = "";
      requestRender();
      loadDailyTasks();
    }
    if (action === "stop") {
      taskRun.chay = false;
      taskRun.dung = true;
      dailyTasks.boLy = null;
      persistTaskRun();
      requestRender();
    }
    if (action === "resume") {
      taskRun.chay = true;
      taskRun.dung = false;
      advanceTaskRun();
    }
    if (action === "drop") {
      taskRun.dung = false;
      persistTaskRun();
      requestRender();
    }
    if (action === "next") {
      taskRun.i++;
      advanceTaskRun();
    }
    if (action === "leave") {
      dailyTasks.boLy = "";
      requestRender();
      setTimeout(() => queryPanel("#leaveReasonInput")?.focus(), 0);
    }
    if (action === "back") {
      dailyTasks.boLy = null;
      requestRender();
    }
    if (action === "leave-confirm" && task) {
      const reason = (queryPanel("#leaveReasonInput")?.value || "").trim();
      dailyTasks.boLy = reason;
      if (!reason) {
        requestRender();
        queryPanel("#leaveReasonInput")?.focus();
        return;
      }
      leaveTask(task, reason);
    }
    if (action === "recheck" && task) checkTodayMessages(task);
    if (action === "fill-anyway" && task && dailyTasks.kiem?.id === task.id) {
      dailyTasks.kiem.tt = "dien";
      dailyTasks.cho = true;
      dailyTasks.on = 0;
      requestRender();
    }
    if (action === "reopen" && task) {
      dailyTasks.choLuc = Date.now();
      goToConversation(task.conv, task.ma.split(" ")[0], false);
      requestRender();
    }
  });
  const leaveInput = queryPanel("#leaveReasonInput");
  if (leaveInput) {
    leaveInput.oninput = () => {
      dailyTasks.boLy = leaveInput.value;
    };
  }
}
