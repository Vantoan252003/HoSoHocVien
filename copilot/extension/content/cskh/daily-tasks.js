// CSKH "Việc hôm nay" (30/11; since 04/12 computed by the server at /api/viec-cskh, fetched on open and every minute).
// "Làm" on a group ⇒ open people one by one, check the frame + today's new messages, pre-fill the step;
// the PERSON reads and presses Send. Seen sent ⇒ POST /api/nhac-tay "gui" (server re-reads the chat for proof)
// ⇒ next person. "Để lại" always needs a reason. No auto-send, no tag change, no note writes.
/* global chrome */

import { onUserChange } from "../auth/session.js";
import { callCopilotApi } from "../shared/api.js";
import { appState, getPanelMode, requestRender } from "../shared/app-state.js";
import { todayVietnamDayNumber } from "../shared/dates.js";
import {
  countPageMessages,
  fillEmptyReplyComposer,
  fillQuickReplyShortcut,
  getReplyComposer,
  isFrameShowingConversation,
} from "../shared/pancake-dom.js";
import { fillAndRewriteShortcut } from "./quick-reply-fill.js";
import { applyStepEdits, describeManualEdits, getStepText, stepNeedsEdits } from "./quick-reply-text.js";
import { goToConversation, reminderState } from "./reminder-store.js";
import { addSendFailureListener, hasRecentSendFailure } from "./send-failure.js";

export const TASK_GROUPS = [
  ["ton", "Còn tồn"],
  ["l2", "Hết hạn hôm nay"],
  ["l1", "Sắp hết hạn"],
  ["bl", "Hết bảo lưu"],
  ["hoc", "Nhắc học"],
  ["kh", "Nhắc kích hoạt"],
];
export const TASK_KIND_LABELS = {
  l1: "Nhắc lần 1",
  l2: "Nhắc lần 2 · hết hạn",
  bl: "Hết bảo lưu",
  hoc: "Nhắc học",
  kh: "Nhắc kích hoạt",
};

// ds: tasks { id "<code>|<kind>", ma, ten, conv, loai, D, ton, xong, txt, xung, kmd, kieu[{k, ten, buoc[]}], phieu[], bo,
//   trong? = why the machine has no approved sentence (student already renewed, 14/12): kieu is empty, nothing is filled }
export const dailyTasks = { ds: null, ngay: 0, luc: 0, nguon: null, loi: "", xong: {}, de: {}, mo: {}, w: {}, boLy: null, kiem: null, cho: false };
// Persisted run (storage `vh-luot`) so a page reload resumes.
export const taskRun = { chay: false, nhom: "", ids: [], i: 0, ngay: 0 };

let lastPayload = "";

export const isTaskListFresh = () => Boolean(dailyTasks.ds) && dailyTasks.ngay === todayVietnamDayNumber();
export const isTaskDone = (task) => Boolean(dailyTasks.xong[task.id] || task.xong);
export const getTasksOfGroup = (groupKey) =>
  (dailyTasks.ds || []).filter((task) => (groupKey === "ton" ? task.ton : !task.ton && task.loai === groupKey));
export const countOpenTasks = () => (dailyTasks.ds || []).filter((task) => !isTaskDone(task)).length;
export const findTask = (id) => dailyTasks.ds?.find((task) => task.id === id) || null;
export const getTaskGroupLabel = (groupKey) => TASK_GROUPS.find(([key]) => key === groupKey)?.[1] || "";

export function getTaskWork(task) {
  dailyTasks.w[task.id] ??= { k: task.kmd || task.kieu?.[0]?.k || "", b: 0 };
  return dailyTasks.w[task.id];
}

// Chosen variant (e.g. A/B branch) of a task, with its ordered steps.
export function getTaskVariant(task) {
  const work = getTaskWork(task);
  return task.kieu?.find((variant) => variant.k === work.k) || task.kieu?.[0] || null;
}

export const getRunTask = () => (taskRun.chay && taskRun.ngay === todayVietnamDayNumber() ? findTask(taskRun.ids[taskRun.i]) : null);

export const persistTaskRun = () => chrome.storage.local.set({ "vh-luot": { ...taskRun } });

const splitTaskId = (task) => {
  const index = task.id.indexOf("|");
  return { ma: task.id.slice(0, index), k: task.id.slice(index + 1) };
};

function acceptTaskList(payload) {
  if (!payload || !Array.isArray(payload.ds)) return;
  dailyTasks.ds = payload.ds;
  dailyTasks.ngay = payload.ngay;
  dailyTasks.luc = payload.luc;
  dailyTasks.nguon = payload.nguon ?? null; // day of the profile data the list was computed from
  for (const task of payload.ds) if (task.xong) delete dailyTasks.xong[task.id];
}

export async function loadDailyTasks() {
  const response = await callCopilotApi("/api/viec-cskh");
  if (!response || !Array.isArray(response.ds)) {
    // Route missing on an older server ⇒ a calm message in the tab, the rest of the panel keeps working.
    dailyTasks.loi = /Không có đường này|Lỗi 404/.test(response?.loi || "")
      ? "Máy chủ chưa có Việc hôm nay. Báo quản lý."
      : response?.loi || "Không lấy được danh sách việc.";
    if (!dailyTasks.ds && getPanelMode() === "cskh" && dailyTasks.boLy == null) requestRender();
    return;
  }
  dailyTasks.loi = "";
  const payload = JSON.stringify([response.ngay, response.nguon, response.ds]);
  if (payload === lastPayload) return;
  lastPayload = payload;
  acceptTaskList(response);
  if (getPanelMode() === "cskh" && dailyTasks.boLy == null) requestRender();
}

export async function fillTaskStep(task) {
  const work = getTaskWork(task);
  const step = getTaskVariant(task)?.buoc?.[work.b];
  if (!step) return;
  const composer = getReplyComposer();
  if (composer && composer.value.trim()) {
    work.msg = "Ô soạn đang có chữ. Xoá đi rồi bấm Điền.";
    requestRender();
    return;
  }
  const before = countPageMessages();
  const literal = getStepText(step, task.goi);
  let result;
  if (literal) {
    result = fillEmptyReplyComposer(literal, task.conv);
  } else if (stepNeedsEdits(step)) {
    result = await fillAndRewriteShortcut(step.sc, task.conv, (text) => applyStepEdits(text, step));
  } else {
    result = await fillQuickReplyShortcut(step.sc, task.conv);
  }
  if (result.loi) work.msg = result.loi;
  else {
    // dien = watch for the person's Send. chuaDoi = the text still has the old words: shown in red, never as ready (14/12).
    work.dien = true;
    work.chuaDoi = result.chuaDoi ? `${result.chuaDoi} ${describeManualEdits(step)}` : "";
    work.n0 = before;
    work.msg = result.mau === false ? `Pancake chưa hiện phím tắt /${step.sc}: gõ lại /${step.sc} rồi chọn mẫu.` : "";
  }
  requestRender();
}

// 15/12 Uỷ ban đợt 4 mục 3: the last message HAS gone. ✓ only once the server wrote it; until then "đang ghi…".
// Error ⇒ no ✓, the run stays on this person, the error shows on the person's line, "Ghi lại" writes again (no refill).
export async function completeTask(task) {
  const work = getTaskWork(task);
  if (work.ghi === "dang") return;
  work.ghi = "dang";
  work.msg = "";
  requestRender();
  const response = await callCopilotApi("/api/nhac-tay", "POST", { ...splitTaskId(task), kq: "gui", ai: appState.user?.ten });
  if (response.loi) {
    work.ghi = "loi";
    work.msg = `Tin ĐÃ gửi, chỉ chưa ghi được. Đừng gửi lại. (${response.loi})`;
    requestRender();
    return;
  }
  work.ghi = "";
  work.guiLuc = Date.now();
  dailyTasks.xong[task.id] = 1;
  const current = getRunTask();
  if (current && current.id === task.id) {
    taskRun.i++;
    setTimeout(advanceTaskRun, 700);
  } else {
    requestRender();
  }
}

// Tasks with no approved sentence: the person writes (or decides not to) and marks the task. Same mark as web Hồ sơ.
export async function markTaskDone(task) {
  const response = await callCopilotApi("/api/nhac-tay", "POST", { ...splitTaskId(task), kq: "da", ai: appState.user?.ten });
  if (response.loi) {
    getTaskWork(task).msg = response.loi;
    requestRender();
    return;
  }
  dailyTasks.xong[task.id] = 1;
  if (getRunTask()?.id === task.id) {
    taskRun.i++;
    advanceTaskRun();
  } else {
    requestRender();
  }
}

// 20/12 BÍ THƯ duyệt (Uỷ ban đợt 4 ĐẸP): take back a ✓ kept in nhac-tay (marked by hand, or "Trợ lý thấy đã gửi").
// A ✓ the machine read from Pancake is not taken back here (the server keeps that proof).
export async function unmarkTask(task) {
  const response = await callCopilotApi("/api/nhac-tay", "POST", { ...splitTaskId(task), kq: "hoan", ai: appState.user?.ten });
  if (response.loi) {
    // 20/12 Uỷ ban ĐẸP: the row shows why it was refused (msg alone only shows in the open card).
    getTaskWork(task).boLoi = "Chưa bỏ được: " + response.loi;
    requestRender();
    return;
  }
  delete dailyTasks.xong[task.id];
  getTaskWork(task).boLoi = "";
  getTaskWork(task).b = 0;
  await loadDailyTasks();
  requestRender();
}

export async function leaveTask(task, reason) {
  const response = await callCopilotApi("/api/nhac-tay", "POST", { ...splitTaskId(task), kq: "bo", lydo: reason, ai: appState.user?.ten });
  if (response.loi) {
    getTaskWork(task).msg = response.loi;
    dailyTasks.boLy = null;
    requestRender();
    return;
  }
  dailyTasks.de[task.id] = reason;
  getTaskWork(task).dien = false;
  taskRun.i++;
  advanceTaskRun();
}

// Live read of Pancake (read-only): did the student write today?
export async function checkTodayMessages(task) {
  dailyTasks.kiem = { id: task.id, tt: "dang" };
  requestRender();
  const since = todayVietnamDayNumber() * 864e5 - 7 * 3600e3;
  const response = await callCopilotApi("/api/nhac-tra-bai/xem", "POST", { conv: task.conv, kiem: 1, tu: since });
  if (dailyTasks.kiem?.id !== task.id) return;
  dailyTasks.kiem =
    response.loi || !response.kiem
      ? { id: task.id, tt: "loi", ly: response.loi || "Máy chủ chưa trả lời" }
      : { id: task.id, tt: response.kiem.hv ? "xet" : "ok", ...response.kiem };
  requestRender();
}

export async function advanceTaskRun() {
  dailyTasks.boLy = null;
  dailyTasks.kiem = null;
  dailyTasks.cho = false;
  dailyTasks.choLuc = Date.now();
  if (!taskRun.chay) {
    requestRender();
    return;
  }
  while (taskRun.i < taskRun.ids.length) {
    const task = findTask(taskRun.ids[taskRun.i]);
    if (task && task.conv && !isTaskDone(task)) break;
    if (task && isTaskDone(task)) dailyTasks.tuBo = (dailyTasks.tuBo || 0) + 1;
    taskRun.i++;
  }
  if (taskRun.i >= taskRun.ids.length) {
    taskRun.chay = false;
    persistTaskRun();
    dailyTasks.xongLuot = taskRun.nhom;
    requestRender();
    return;
  }
  persistTaskRun();
  const task = findTask(taskRun.ids[taskRun.i]);
  dailyTasks.cho = true;
  if (task.conv !== appState.activeConvId) goToConversation(task.conv, task.ma.split(" ")[0], false);
  requestRender();
}

export function startTaskRun(groupKey) {
  Object.assign(taskRun, {
    chay: true,
    dung: false,
    nhom: groupKey,
    ids: getTasksOfGroup(groupKey).filter((task) => task.conv && !isTaskDone(task)).map((task) => task.id),
    i: 0,
    ngay: todayVietnamDayNumber(),
  });
  dailyTasks.tuBo = 0;
  dailyTasks.xongLuot = null;
  advanceTaskRun();
}

// Arrived at the run's person ⇒ frame stable ~1 s, check today's messages, then fill.
function autoFillRunTask() {
  if (getPanelMode() !== "cskh" || !dailyTasks.cho) return;
  const task = getRunTask();
  if (!task || task.conv !== appState.activeConvId) return;
  const composer = getReplyComposer();
  if (!composer) return;
  if (!isFrameShowingConversation(task.conv)) {
    dailyTasks.on = 0;
    return;
  }
  dailyTasks.on = (dailyTasks.on || 0) + 1;
  if (dailyTasks.on < 3) return;
  const check = dailyTasks.kiem?.id === task.id ? dailyTasks.kiem : null;
  if (!check) {
    checkTodayMessages(task);
    return;
  }
  if (!(check.tt === "ok" || check.tt === "dien")) return;
  dailyTasks.cho = false;
  dailyTasks.on = 0;
  const work = getTaskWork(task);
  if (work.dien || composer.value.trim()) return;
  fillTaskStep(task);
}

// Person pressed Send (composer empty + one more page message + right frame) ⇒ next step, or task done.
function detectTaskStepSent() {
  if (getPanelMode() !== "cskh" || !appState.activeConvId || !dailyTasks.ds) return;
  for (const task of dailyTasks.ds) {
    if (task.conv !== appState.activeConvId) continue;
    const work = dailyTasks.w[task.id];
    if (!work?.dien) continue;
    const composer = getReplyComposer();
    const isEmpty = composer && !composer.value.trim();
    if (isEmpty && countPageMessages() > work.n0 && isFrameShowingConversation(task.conv)) {
      if (hasRecentSendFailure(task.conv)) {
        work.dien = false;
        work.du = 0;
        continue;
      }
      work.du = (work.du || 0) + 1;
      if (work.du < 3) continue;
      work.dien = false;
      work.du = 0;
      work.trong = 0;
      work.b++;
      if (work.b < (getTaskVariant(task)?.buoc?.length || 1)) {
        requestRender();
        setTimeout(() => fillTaskStep(task), 900);
      } else {
        completeTask(task);
      }
    } else if (isEmpty && isFrameShowingConversation(task.conv)) {
      work.trong = (work.trong || 0) + 1;
      if (work.trong >= 7) {
        // the person deleted the pre-filled text
        work.dien = false;
        work.trong = 0;
        work.msg = "";
        requestRender();
      }
    } else {
      work.du = 0;
      work.trong = 0;
    }
  }
}

function redrawWhileOpening() {
  const task = getRunTask();
  if (!task || dailyTasks.boLy != null || getPanelMode() !== "cskh" || reminderState.tab !== "viec") return;
  if (!isFrameShowingConversation(task.conv) && Date.now() - (dailyTasks.veLuc || 0) > 2000) {
    dailyTasks.veLuc = Date.now();
    requestRender();
  }
}

export function startDailyTasks() {
  // 20/12 Uỷ ban ĐẸP: red lines (send failure, "Chưa bỏ được") of the previous account do not carry over.
  onUserChange(() => {
    dailyTasks.loiGui = null;
    // Uỷ ban thử lại: the red line inside "Việc của người này hôm nay" (work.msg) too — every msg is this session's UI note.
    for (const work of Object.values(dailyTasks.w || {})) if (work) work.boLoi = work.msg = "";
    requestRender();
  });
  loadDailyTasks();
  setInterval(loadDailyTasks, 60e3);
  chrome.storage.local.get(["vh-luot"]).then((stored) => {
    if (stored["vh-luot"]) {
      Object.assign(taskRun, stored["vh-luot"]);
      if (taskRun.chay) dailyTasks.cho = true;
    }
    if (getPanelMode() === "cskh") requestRender();
  });
  addSendFailureListener(async (conversationId, sentence, info = {}) => {
    // 20/12 BÍ THƯ duyệt: Facebook says the message cannot reach the student ⇒ same Gmail path as the reminder list
    // (send-failure.js moved the person, or says why not) and the run STOPS; "Làm tiếp" goes on with the next person.
    if (info.facebook) {
      const task = (dailyTasks.ds || []).find((item) => item.conv === conversationId && dailyTasks.w[item.id]);
      if (task) dailyTasks.loiGui = { id: task.id, ten: task.ten || task.ma, cau: sentence, gmail: info.gmail, gmailLoi: info.gmailLoi || "" };
      if (taskRun.chay) {
        if (getRunTask()?.conv === conversationId) taskRun.i++;
        taskRun.chay = false;
        taskRun.dung = true;
        dailyTasks.cho = false;
        persistTaskRun();
      }
    }
    for (const task of dailyTasks.ds || []) {
      const work = dailyTasks.w[task.id];
      if (task.conv !== conversationId || !work) continue;
      if (work.dien) {
        work.dien = false;
        work.msg = `${sentence}. Tin chưa tới học viên.`;
      } else if (dailyTasks.xong[task.id] && Date.now() - (work.guiLuc || 0) < 120e3) {
        // Uỷ ban đợt 4 mục 3: Pancake reported the failure after the ✓ (the run may be on the next person) ⇒ take the ✓ back.
        const response = await callCopilotApi("/api/nhac-tay", "POST", { ...splitTaskId(task), kq: "hoan", ai: appState.user?.ten });
        if (!response.loi) {
          delete dailyTasks.xong[task.id];
          work.b = 0;
        }
        work.guiLuc = 0;
        work.msg = `${sentence}. Tin chưa tới học viên.${response.loi ? ` Chưa bỏ được dấu ✓ (${response.loi}).` : ""}`;
        if (!info.facebook) dailyTasks.loiGui = { id: task.id, ten: task.ten || task.ma, cau: sentence };
      }
    }
    requestRender();
  });
  setInterval(autoFillRunTask, 300);
  setInterval(detectTaskStepSent, 900);
  setInterval(redrawWhileOpening, 1000);
}
