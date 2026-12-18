// 18/12 (thầy, TƯ): rời hội thoại chưa đọc mà chưa xử lý ⇒ khung hỏi trước khi chuyển. Phần CSKH: bấm "Quay lại" thì
// không có gì được mở, nên không có gì chờ điền; lượt (Làm, Lượt nhắc, Việc hôm nay) đứng yên, chỉ hiện "Mở lại",
// không tự đi tiếp. Mã thật của khung trên một trang Pancake giả: không trình duyệt, không máy chủ thật.
// Mã hội thoại đều là số giả.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const PAGE = "111";
const A = `${PAGE}_801`; // hội thoại đang mở lúc vào CHƯA ĐỌC
const B = `${PAGE}_802`;
const C = `${PAGE}_803`;
let replies = {};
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
globalThis.HTMLTextAreaElement = FakeTextarea;
globalThis.document = {
  hidden: false,
  querySelector: (selector) => (/textarea|reply/i.test(selector) ? composer : null),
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

const G = await import("../extension/content/shared/unread-guard.js");
const { appState } = await import("../extension/content/shared/app-state.js");
const { reminderState, goToConversation, groupRun, webRun } = await import("../extension/content/cskh/reminder-store.js");
const { startGroupRun } = await import("../extension/content/cskh/reminder-runs.js");
const { renderReminderTab, bindReminderTab } = await import("../extension/content/cskh/reminder-list.js");
const { dailyTasks, taskRun, advanceTaskRun } = await import("../extension/content/cskh/daily-tasks.js");
const { renderDailyTasksTab, bindDailyTasksTab } = await import("../extension/content/cskh/daily-tasks-view.js");
const { todayVietnamDayNumber } = await import("../extension/content/shared/dates.js");
const T = todayVietnamDayNumber();

const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((done) => setImmediate(done)); };
async function press(bind, selector, dataset) {
  const button = { dataset };
  appState.root = { querySelector: () => null, querySelectorAll: (wanted) => (wanted === selector ? [button] : []) };
  bind();
  button.onclick({});
  appState.root = null;
  await settle();
}

beforeEach(async () => {
  calls = [];
  replies = { "/api/nhac-tra-bai": () => ({ loi: "chưa" }) };
  appState.user = { ten: "CSKH", vai: "cskh" };
  appState.activeConvId = A;
  globalThis.location.href = "https://pancake.vn/";
  G.resetUnreadGuard();
  G.configureUnreadGuard({
    api: async (path) => (path === "/api/chua-doc/che-do" ? { bat: true } : path === "/api/chua-doc/da-tra-loi" ? { daTraLoi: false } : { ok: true }),
    getPhien: async () => "phien-gia",
    schedule: () => null,
    cancel: () => {},
    onChange: () => {},
  });
  await G.refreshUnreadGuardSwitch(true);
  G.rememberRowState(A, true);
  G.trackActiveConversation(A);
  Object.assign(reminderState, { cho: null, kiem: null, dungMo: null, diDaMo: null, tab: "nhac", boLy: null });
  Object.assign(groupRun, { chay: false, nhom: "", ngay: 0, muc: "", qua: {} });
  webRun.chay = false;
  taskRun.chay = false;
});

test("Quay lại ⇒ goToConversation trả false, không có gì chờ điền; mở bị thay bằng lần mở mới thì không dọn của lần mới", async () => {
  let r = "chưa";
  goToConversation(B).then((v) => { r = v; });
  await settle();
  assert.equal(r, "chưa", "đang chờ người trả lời cảnh báo");
  assert.equal(reminderState.cho, B);
  G.answerLeaveConfirm("quay-lai");
  await settle();
  assert.equal(r, false);
  assert.equal(reminderState.cho, null, "không chờ điền ở hội thoại không mở");
  assert.equal(reminderState.dungMo, B);
  assert.equal(globalThis.location.href, "https://pancake.vn/", "không chuyển trang");

  // Lần mở B còn chờ, người bấm mở C: lần B bị thay (undefined), cho của C giữ nguyên.
  let rB = "chưa", rC = "chưa";
  goToConversation(B).then((v) => { rB = v; });
  await settle();
  assert.equal(reminderState.dungMo, null, "mở lần mới thì bỏ dấu đứng");
  goToConversation(C).then((v) => { rC = v; });
  await settle();
  assert.equal(rB, undefined);
  assert.equal(reminderState.cho, C);
  G.answerLeaveConfirm("quay-lai");
  await settle();
  assert.equal(rC, false);
  assert.equal(reminderState.dungMo, C);
});

test("Chuyển ⇒ mở như cũ; hội thoại lúc vào đã đọc thì không hỏi", async () => {
  let r = "chưa";
  goToConversation(B).then((v) => { r = v; });
  await settle();
  G.answerLeaveConfirm("chuyen");
  await settle();
  assert.notEqual(r, false);
  assert.match(globalThis.location.href, /c_id=111_802/, "đã chuyển");
  assert.equal(reminderState.cho, B, "tới nơi thì điền như cũ");
  assert.equal(reminderState.dungMo, null);

  G.resetUnreadGuard();
  globalThis.location.href = "https://pancake.vn/";
  await G.refreshUnreadGuardSwitch(true);
  G.rememberRowState(A, false);
  G.trackActiveConversation(A);
  r = "chưa";
  goToConversation(C).then((v) => { r = v; });
  await settle();
  assert.notEqual(r, "chưa", "không hỏi");
  assert.notEqual(r, false);
  assert.equal(G.renderLeaveConfirm(), "");
});

test("Làm (lượt theo nhóm): Quay lại ⇒ lượt đứng ở người kế, chỉ có nút Mở lại, không tự đi tiếp; Mở lại thì hỏi lại", async () => {
  const row = (conv, ma) => ({ conv, ten: "Học viên", ma: [ma], nhom: "nay", im: 5, han: 5, dh: [], gianGC: [], khongGC: [], gian: null, don: null, cr: 1, xh: "chi", cau: { s: "ng", i: 1, ma: "ng1" } });
  reminderState.ds = { ngay: T, quetLuc: Date.now(), ds: [row(B, "A90002"), row(C, "A90003")], dem: {} };
  reminderState.luc = Date.now();
  reminderState.w = {};
  replies["/api/nhac-tra-bai"] = () => ({ ...reminderState.ds });
  startGroupRun("nay");
  await settle();
  assert.equal(groupRun.muc, B);
  G.answerLeaveConfirm("quay-lai");
  await settle();
  assert.equal(groupRun.chay, true, "lượt còn, chỉ đứng");
  assert.equal(groupRun.muc, B, "không nhảy sang người sau");
  assert.equal(reminderState.cho, null);
  const html = renderReminderTab();
  assert.match(html, /data-group-run="reopen">Mở lại</);
  assert.doesNotMatch(html, /Đang mở/, "không báo đang mở khi không mở");
  for (let i = 0; i < 3; i++) await settle();
  assert.equal(groupRun.muc, B, "đợi bao lâu cũng không tự đi tiếp");
  await press(bindReminderTab, "[data-group-run]", { groupRun: "reopen" });
  await settle();
  assert.match(G.renderLeaveConfirm(), /Chuyển/, "Mở lại ⇒ cảnh báo hỏi lại");
  G.answerLeaveConfirm("chuyen");
  await settle();
  assert.match(globalThis.location.href, /c_id=111_802/);
});

test("Việc hôm nay: Quay lại ⇒ lượt đứng, chỉ có Mở lại; Mở lại rồi Chuyển thì đi tới người đó", async () => {
  const task = { id: "A90002|bl0", ma: "A90002", ten: "Học viên", conv: B, loai: "bl", D: T, ton: 0, xong: 0, txt: "Hết bảo lưu", xung: "", kieu: [{ k: "", ten: "", buoc: [{ t: "Câu nhắc" }] }], kmd: "", bo: "", phieu: null };
  Object.assign(dailyTasks, { ds: [task], ngay: T, luc: Date.now(), nguon: T, loi: "", xong: {}, de: {}, w: {}, boLy: null, kiem: null, cho: false, on: 0 });
  Object.assign(taskRun, { chay: true, nhom: "bl", ids: [task.id], i: 0, ngay: T });
  advanceTaskRun();
  await settle();
  assert.match(G.renderLeaveConfirm(), /Chuyển/);
  G.answerLeaveConfirm("quay-lai");
  await settle();
  assert.equal(taskRun.chay, true);
  assert.equal(taskRun.i, 0, "không tự sang người sau");
  let html = renderDailyTasksTab();
  assert.match(html, /data-task-run="reopen">Mở lại</);
  assert.doesNotMatch(html, /Đang mở hội thoại/);
  await press(bindDailyTasksTab, "[data-task-run]", { taskRun: "reopen" });
  G.answerLeaveConfirm("chuyen");
  await settle();
  assert.match(globalThis.location.href, /c_id=111_802/);
  assert.equal(dailyTasks.cho, true, "tới nơi thì máy vẫn điền");
  html = renderDailyTasksTab();
  assert.match(html, /Đang mở hội thoại/);
});
