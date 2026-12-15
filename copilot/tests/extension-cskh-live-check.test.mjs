// 14/12: live check of new messages failed ⇒ the panel never fills by itself; the person presses "Kiểm lại" or
// "Đã đọc, vẫn điền". Real panel code on a tiny fake Pancake page: no browser, no server, no real conversation.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const PAGE = "111";
const CONV = `${PAGE}_222`;
const timers = [];
let replies = {}; // path -> function(body)
let calls = [];

class FakeTextarea {
  #value = "";
  isConnected = true;
  get value() { return this.#value; }
  set value(text) { this.#value = text; }
  dispatchEvent() {}
  focus() {}
}
const composer = new FakeTextarea();
const avatar = { className: "customer-avatar-222" };
globalThis.HTMLTextAreaElement = FakeTextarea;
globalThis.document = {
  hidden: false,
  querySelector: (selector) => {
    if (/customer-avatar/.test(selector)) return avatar;
    return /textarea|reply/i.test(selector) ? composer : null;
  },
  querySelectorAll: () => [],
  getElementById: () => null,
  addEventListener() {},
};
globalThis.location = { href: "https://pancake.vn/", search: "", pathname: "/" };
globalThis.MutationObserver = class { observe() {} disconnect() {} };
globalThis.chrome = {
  runtime: {
    id: "x",
    sendMessage: (message, done) => {
      calls.push(message);
      Promise.resolve(replies[message.path]?.(message.body) ?? { loi: "không có" }).then(done);
    },
    onMessage: { addListener() {} },
  },
  storage: { local: { get: async () => ({}), set() {}, remove() {} } },
};
const realSetInterval = globalThis.setInterval;
globalThis.setInterval = (run) => (timers.push(run), 0);

const { appState } = await import("../extension/content/shared/app-state.js");
const { reminderState, webRun } = await import("../extension/content/cskh/reminder-store.js");
const { startReminderAutofill } = await import("../extension/content/cskh/reminder-autofill.js");
const { renderReminderCard, bindReminderCard } = await import("../extension/content/cskh/reminder-card.js");
const { dailyTasks, startDailyTasks, taskRun } = await import("../extension/content/cskh/daily-tasks.js");
const { renderDailyTasksTab, bindDailyTasksTab } = await import("../extension/content/cskh/daily-tasks-view.js");
const { todayVietnamDayNumber } = await import("../extension/content/shared/dates.js");
startReminderAutofill();
const autoFillOnArrival = timers[0];
const detectReminderSent = timers[1];
timers.length = 0;
replies["/api/viec-cskh"] = () => ({ loi: "chưa" });
startDailyTasks();
const autoFillRunTask = timers[1];
const detectTaskStepSent = timers[2];
globalThis.setInterval = realSetInterval;

const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((done) => setImmediate(done)); };
const pass = async (step, times = 8) => { for (let i = 0; i < times; i++) { step(); await settle(); } };
// Press a button of the panel: the fake shadow root hands the module one element per selector.
async function press(bind, selector, dataset) {
  const button = { dataset };
  appState.root = { querySelector: () => null, querySelectorAll: (wanted) => (wanted === selector ? [button] : []) };
  bind();
  button.onclick({});
  appState.root = null;
  await settle();
}
const XEM = "/api/nhac-tra-bai/xem";
const T = todayVietnamDayNumber();

beforeEach(() => {
  appState.user = { ten: "CSKH", vai: "cskh" };
  appState.activeConvId = CONV;
  composer.value = "";
  calls = [];
});

const row = { conv: CONV, ten: "Học viên", ma: ["A90001"], nhom: "nay", im: 5, han: 5, dh: [], gianGC: [], gian: null, don: null, cr: 1, xh: "chi", cau: { s: "ng", i: 1, ma: "ng1" } };
function openReminder() {
  Object.assign(reminderState, { ds: { ngay: T, quetLuc: Date.now() - 60e3, ds: [{ ...row }], dem: {} }, w: {}, cho: CONV, kiem: null, on: 0, mau: {} });
  reminderState.w[CONV] = { s: "ng", i: 1, rieng: true, txt: "Câu riêng của máy", xungHS: "" };
  webRun.chay = false;
}
const card = () => renderReminderCard(reminderState.ds.ds[0]);

test("Nhắc trả bài: check ok ⇒ filled; check failed ⇒ nothing filled and two buttons", async () => {
  openReminder();
  replies[XEM] = () => ({ ok: true, kiem: { hv: 0, bai: 0, nv: 0 } });
  await pass(autoFillOnArrival);
  assert.equal(composer.value, "Câu riêng của máy"); // the fake page really lets the normal flow fill

  composer.value = "";
  openReminder();
  replies[XEM] = () => ({ loi: "Pancake trả lời quá lâu" });
  await pass(autoFillOnArrival, 20);
  assert.equal(composer.value, "");
  const html = card();
  assert.match(html, /Chưa kiểm được tin mới.*Pancake trả lời quá lâu/s);
  assert.match(html, /data-reminder="recheck">Kiểm lại/);
  assert.match(html, /data-reminder="fill-anyway">Đã đọc, vẫn điền/);
  assert.equal(calls.filter((call) => call.body?.kiem).length, 1 + 1); // no retry storm against Pancake
});

test("Nhắc trả bài: 'Kiểm lại' fills once the check works; new messages still stop it", async () => {
  openReminder();
  replies[XEM] = () => ({ loi: "Pancake không phản hồi" });
  await pass(autoFillOnArrival);
  await press(bindReminderCard, "[data-reminder]", { reminder: "recheck" });
  await pass(autoFillOnArrival);
  assert.equal(composer.value, ""); // still failing
  replies[XEM] = () => ({ ok: true, kiem: { hv: 1, bai: 1, nv: 0 } });
  await press(bindReminderCard, "[data-reminder]", { reminder: "recheck" });
  await pass(autoFillOnArrival);
  assert.equal(composer.value, "");
  assert.match(card(), /Vừa có tin mới/);
  openReminder();
  replies[XEM] = () => ({ loi: "x" });
  await pass(autoFillOnArrival);
  replies[XEM] = () => ({ ok: true, kiem: { hv: 0, bai: 0, nv: 0 } });
  await press(bindReminderCard, "[data-reminder]", { reminder: "recheck" });
  await pass(autoFillOnArrival);
  assert.equal(composer.value, "Câu riêng của máy");
});

test("Nhắc trả bài: 'Đã đọc, vẫn điền' is the person's choice ⇒ filled, notice gone", async () => {
  openReminder();
  replies[XEM] = () => ({ loi: "x" });
  await pass(autoFillOnArrival);
  await press(bindReminderCard, "[data-reminder]", { reminder: "fill-anyway" });
  await pass(autoFillOnArrival);
  assert.equal(composer.value, "Câu riêng của máy");
  assert.doesNotMatch(card(), /Chưa kiểm được tin mới/);
});

const task = { id: "A90001|bl0", ma: "A90001", ten: "Học viên", conv: CONV, loai: "bl", D: T, ton: 0, xong: 0, txt: "Hết bảo lưu", xung: "", kieu: [{ k: "", ten: "", buoc: [{ t: "Câu nhắc hết bảo lưu" }] }], kmd: "", bo: "", phieu: null };
function openTask(nguon = T) {
  Object.assign(dailyTasks, { ds: [{ ...task }], ngay: T, luc: Date.now(), nguon, loi: "", xong: {}, de: {}, w: {}, boLy: null, kiem: null, cho: true, on: 0 });
  Object.assign(taskRun, { chay: true, nhom: "bl", ids: [task.id], i: 0, ngay: T });
}

test("Việc hôm nay: check failed ⇒ not stuck any more, 'Đã đọc, vẫn điền' continues", async () => {
  openTask();
  replies[XEM] = () => ({ loi: "Pancake trả lời quá lâu" });
  await pass(autoFillRunTask, 20);
  assert.equal(composer.value, "");
  assert.equal(calls.length, 1);
  const html = renderDailyTasksTab();
  assert.match(html, /Chưa kiểm được tin mới.*data-task-run="recheck".*data-task-run="fill-anyway">Đã đọc, vẫn điền/s);
  await press(bindDailyTasksTab, "[data-task-run]", { taskRun: "fill-anyway" });
  await pass(autoFillRunTask);
  assert.equal(composer.value, "Câu nhắc hết bảo lưu");
  assert.doesNotMatch(renderDailyTasksTab(), /Chưa kiểm được tin mới/);
});

test("Việc hôm nay: 'Kiểm lại' fills when the check works", async () => {
  openTask();
  replies[XEM] = () => ({ loi: "x" });
  await pass(autoFillRunTask);
  replies[XEM] = () => ({ ok: true, kiem: { hv: 0, bai: 0, nv: 0 } });
  await press(bindDailyTasksTab, "[data-task-run]", { taskRun: "recheck" });
  await pass(autoFillRunTask);
  assert.equal(composer.value, "Câu nhắc hết bảo lưu");
});

test("Việc hôm nay: shows the day of the profile data; red when it is more than a day old", () => {
  const dayText = (n) => new Date(n * 864e5).toISOString().slice(5, 10).split("-").reverse().join("/");
  for (const [nguon, red] of [[T, false], [T - 1, false], [T - 2, true]]) {
    openTask(nguon);
    const html = renderDailyTasksTab();
    assert.ok(html.includes(dayText(nguon)));
    assert.equal(/đang dừng ở ngày/.test(html), red, `cũ ${T - nguon} ngày`);
    assert.doesNotMatch(html, /Danh sách từ web Hồ sơ/);
  }
  openTask(null);
  assert.match(renderDailyTasksTab(), /Chưa rõ ngày dữ liệu hồ sơ/);
});

test("server down: staff wording without a terminal command, and the sign-in is kept", async () => {
  const { SERVER_DOWN_MESSAGE, registerApiProxy } = await import("../extension/background/api-proxy.js");
  let listener;
  chrome.runtime.onMessage.addListener = (run) => { listener = run; };
  registerApiProxy();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
  const answer = await new Promise((done) => listener({ type: "api", path: "/api/toi" }, { id: "x" }, done));
  const { requestOpsApi } = await import("../extension/background/ops/client.js");
  assert.deepEqual(await requestOpsApi("/x"), { loi: SERVER_DOWN_MESSAGE });
  globalThis.fetch = realFetch;
  assert.deepEqual(answer, { loi: SERVER_DOWN_MESSAGE });
  assert.doesNotMatch(SERVER_DOWN_MESSAGE, /npm|Terminal/i);

  // session.js must still see it as "down for a moment": the saved sign-in stays
  const removed = [];
  chrome.storage.local.get = async () => ({ phien: "p" });
  chrome.storage.local.remove = (key) => removed.push(key);
  const { restoreSession } = await import("../extension/content/auth/session.js");
  replies["/api/toi"] = () => ({ loi: SERVER_DOWN_MESSAGE });
  await restoreSession();
  assert.deepEqual(removed, []);
  replies["/api/toi"] = () => ({ loi: "Phiên hết hạn" });
  await restoreSession();
  assert.deepEqual(removed, ["phien"]);
});

// ---- 15/12 Uỷ ban kiểm tra: khung CSKH gọn mà không mất bước.
test("Việc hôm nay: CẦN LƯU Ý nằm ngay dưới người đang làm, trên các nhóm việc; nhóm trống và dòng Nhắc trả bài không còn", () => {
  openTask();
  const html = renderDailyTasksTab('<div id="CAN-LUU-Y"></div>');
  const [run, note, group] = ["ĐANG LÀM", "CAN-LUU-Y", 'data-task-group="bl"'].map((part) => html.indexOf(part));
  assert.ok(run >= 0 && run < note && note < group, html);
  assert.doesNotMatch(html, /data-cskh-tab|VIỆC HÔM NAY/);
  // bản 2: nhóm trống không ẩn, dồn xuống dưới nhóm có việc, ghi "· 0"; tổng "còn x/y" vẫn còn
  assert.ok(html.indexOf('data-task-group="l2" disabled><b>Hết hạn hôm nay</b> · 0') > group, html);
  assert.match(html, /còn 1\/1/);
  dailyTasks.ds = null; dailyTasks.luc = 0;
  assert.match(renderDailyTasksTab('<div id="CAN-LUU-Y"></div>'), /CAN-LUU-Y/); // still shown while the list loads
});

test("Việc hôm nay: ô soạn có chữ ⇒ máy không điền, khối ĐANG LÀM có nút Điền; xoá chữ rồi bấm thì điền", async () => {
  openTask();
  replies[XEM] = () => ({ ok: true, kiem: { hv: 0, bai: 0, nv: 0 } });
  composer.value = "chữ cũ";
  await pass(autoFillRunTask, 12);
  assert.equal(composer.value, "chữ cũ");
  assert.match(renderDailyTasksTab(), /data-task-fill="A90001\|bl0">Điền câu nhắc</);
  composer.value = "";
  await press(bindDailyTasksTab, "[data-task-fill]", { taskFill: task.id });
  assert.equal(composer.value, "Câu nhắc hết bảo lưu");
  assert.doesNotMatch(renderDailyTasksTab(), /data-task-fill=/); // filled ⇒ no second fill button
});

// ---- 15/12 Uỷ ban đợt 4 mục 2, 3 (CHẶN): tin đã gửi mà máy chủ lỗi ⇒ không có "Đã nhắc"/✓ giả, không mời điền lại.
const DANH_DAU = "/api/nhac-tra-bai/danh-dau";
const NHAC_TAY = "/api/nhac-tay";
// The person pressed Send on Pancake: the composer is empty and the page has one more message than at the fill.
const sendFromComposer = (work) => { composer.value = ""; work.n0 = -1; };

test("Nhắc trả bài: tin đã gửi, máy chủ lỗi ⇒ thẻ báo 'Tin ĐÃ gửi, chỉ chưa ghi được', không có nút Điền; Ghi lại được thì mới Đã nhắc", async () => {
  openReminder();
  const work = reminderState.w[CONV];
  work.dien = true;
  sendFromComposer(work);
  let marked = 0;
  replies[DANH_DAU] = () => ({ loi: "Máy chủ lỗi (giả)" });
  replies["/api/nhac-tra-bai"] = () => ({ ...reminderState.ds, ds: [{ ...row, nhom: marked ? "da" : "nay" }] });
  await pass(detectReminderSent, 3);
  let html = card();
  assert.match(html, /Tin ĐÃ gửi, chỉ chưa ghi được\. Đừng gửi lại\..*Máy chủ lỗi \(giả\)/s);
  assert.match(html, /data-reminder="record-again">Ghi lại/);
  assert.doesNotMatch(html, /data-reminder="fill-(template|custom)"|Đã đọc, vẫn điền/, "không mời điền lại khi tin đã đi");
  await pass(autoFillOnArrival, 10);
  assert.equal(composer.value, "", "máy không tự điền lại");
  replies[DANH_DAU] = () => ((marked = 1), { ok: true });
  await press(bindReminderCard, "[data-reminder]", { reminder: "record-again" });
  assert.equal(calls.filter((call) => call.path === DANH_DAU).at(-1).body.kq, "da");
  assert.equal(work.daGui, undefined);
});

test("Nhắc trả bài: đang chờ máy chủ ghi ⇒ 'đang ghi…', chưa đổi trạng thái", async () => {
  openReminder();
  const work = reminderState.w[CONV];
  work.dien = true;
  sendFromComposer(work);
  let answer;
  replies[DANH_DAU] = () => new Promise((done) => (answer = done));
  await pass(detectReminderSent, 3);
  assert.match(card(), /Tin đã gửi · đang ghi…/);
  assert.doesNotMatch(card(), /data-reminder="fill-/);
  answer({ ok: true });
  await settle();
});

test("Việc hôm nay: tin đã gửi, máy chủ lỗi ⇒ không ✓, lượt đứng ở người này, lỗi hiện ngay dòng đó; Ghi lại được mới ✓", async () => {
  openTask();
  const work = (dailyTasks.w[task.id] = { b: 0, k: "", dien: true, n0: -1, msg: "" });
  composer.value = "";
  replies[NHAC_TAY] = () => ({ loi: "Máy chủ lỗi (giả)" });
  await pass(detectTaskStepSent, 3);
  assert.equal(dailyTasks.xong[task.id], undefined, "không có ✓ giả");
  assert.equal(taskRun.i, 0, "lượt chưa sang người kế");
  let html = renderDailyTasksTab();
  assert.match(html, /Tin ĐÃ gửi, chỉ chưa ghi được\. Đừng gửi lại\. \(Máy chủ lỗi \(giả\)\)/);
  assert.match(html, /data-task-record="A90001\|bl0">Ghi lại/);
  assert.doesNotMatch(html, /data-task-fill=/, "không mời điền lại");
  dailyTasks.mo.bl = true; // mở nhóm: dòng của người đó ghi rõ
  assert.match(renderDailyTasksTab(), /A90001 · <span class="error-text">chưa ghi được<\/span>/);
  replies[NHAC_TAY] = () => ({ ok: true });
  await press(bindDailyTasksTab, "[data-task-record]", { taskRecord: task.id });
  assert.equal(dailyTasks.xong[task.id], 1);
  assert.equal(work.ghi, "");
  assert.equal(taskRun.i, 1);
});
