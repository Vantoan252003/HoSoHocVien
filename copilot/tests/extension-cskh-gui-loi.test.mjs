// 15/12 Uỷ ban đợt 4 (CHẶN), phần CSKH trên khung thật với một trang Pancake giả (không trình duyệt, không máy chủ thật):
//  mục 4: gửi Gmail quá giờ chờ ⇒ "chưa rõ thư đã đi chưa", không mời thử lại; máy chủ đã ghi thư thì không mời gì nữa.
//  mục 2 ca B: Pancake báo gửi lỗi khi khung đã sang người kế ⇒ bỏ "Đã nhắc"/✓ của người vừa gửi, báo đỏ đầu tab.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const A = "111_201", B = "111_202";
let replies = {};
let calls = [];
const intervals = [];
const observers = [];
class FakeTextarea { #v = ""; isConnected = true; get value() { return this.#v; } set value(t) { this.#v = t; } dispatchEvent() {} focus() {} }
const composer = new FakeTextarea();
globalThis.HTMLTextAreaElement = FakeTextarea;
globalThis.document = { hidden: false, body: {}, querySelector: (s) => (/textarea|reply/i.test(s) ? composer : null), querySelectorAll: () => [], getElementById: () => null, addEventListener() {} };
globalThis.location = { href: "https://pancake.vn/", search: "", pathname: "/" };
globalThis.MutationObserver = class { constructor(callback) { observers.push(callback); } observe() {} disconnect() {} };
globalThis.chrome = {
  runtime: { id: "x", onMessage: { addListener() {} }, sendMessage: (message, done) => { calls.push(message); Promise.resolve(replies[message.path]?.(message.body) ?? { loi: "không có" }).then(done); } },
  storage: { local: { get: async () => ({}), set() {}, remove() {} } },
};
const realSetInterval = globalThis.setInterval;
globalThis.setInterval = (run) => (intervals.push(run), 0);
const { appState } = await import("../extension/content/shared/app-state.js");
const { reminderState, groupRun } = await import("../extension/content/cskh/reminder-store.js");
const { renderReminderCard, bindReminderCard } = await import("../extension/content/cskh/reminder-card.js");
const { renderReminderTab } = await import("../extension/content/cskh/reminder-list.js");
const { startSendFailureWatch } = await import("../extension/content/cskh/send-failure.js");
const { dailyTasks, startDailyTasks, taskRun } = await import("../extension/content/cskh/daily-tasks.js");
const { renderDailyTasksTab } = await import("../extension/content/cskh/daily-tasks-view.js");
const { todayVietnamDayNumber } = await import("../extension/content/shared/dates.js");
const { logout } = await import("../extension/content/auth/session.js");
startSendFailureWatch();
const trackComposer = intervals[0];
replies["/api/viec-cskh"] = () => ({ loi: "chưa" });
startDailyTasks();
globalThis.setInterval = realSetInterval;
const T = todayVietnamDayNumber();
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };
async function press(selector, dataset) {
  const button = { dataset };
  appState.root = { querySelector: () => null, querySelectorAll: (w) => (w === selector ? [button] : []) };
  bindReminderCard();
  button.onclick({});
  appState.root = null;
  await settle();
}
const person = (conv, extra = {}) => ({ conv, ten: `Người ${conv.slice(-1)}`, ma: [`A9020${conv.slice(-1)}`], nhom: "nay", im: 5, han: 5, dh: [], gianGC: [], khongGC: [], gian: null, don: null, cr: 0, xh: "chi", cau: { s: "ng", i: 1, ma: "ng1" }, ...extra });

beforeEach(() => {
  appState.user = { ten: "CSKH", vai: "cskh" };
  calls = [];
  replies = { "/api/viec-cskh": () => ({ loi: "chưa" }) };
});

test("mục 4: gửi Gmail quá 2,5 phút ⇒ 'Chưa rõ thư đã đi chưa', không có nút Gửi; máy chủ đã ghi thư ⇒ không mời thử lại", async () => {
  const row = person(A, { nhom: "khong", khoa: { nguon: "gmail" }, gmail: { thu: [], tu: "15/12", hoi: null } });
  Object.assign(reminderState, { ds: { ngay: T, ds: [row], dem: {} }, w: {}, tab: "nhac" });
  appState.activeConvId = A;
  reminderState.w[A] = { s: "ng", i: 1, k: "", rieng: false, txt: "", gm: { buoc: 2, to: "hv-gia@example.com", su: "Tiêu đề", body: "Nội dung", id: "abc", h: "h", san: 0 } };
  replies["/api/gui-thu/gui"] = () => ({ loi: "Chờ quá 2,5 phút chưa có kết quả. Bấm Thử lại.", hetGio: true });
  await press("[data-reminder]", { reminder: "gmail-send" });
  let html = renderReminderCard(row);
  assert.match(html, /Chưa rõ thư đã đi chưa\. Xem hộp Đã gửi của thayminhpiano trước khi thử lại\./);
  assert.doesNotMatch(html, /Bấm Thử lại|data-reminder="gmail-(send|open)"|Chưa gửi thư\./);
  assert.match(html, /data-reminder="gmail-retry"/);
  // Máy chủ gửi xong sau đó và ghi lại thư ⇒ danh sách có thư mới ⇒ khung không mời thử lại nữa.
  row.gmail.thu = [{ ai: "CSKH", may: true, luc: Date.now(), ngay: "15/12", n: 0 }];
  html = renderReminderCard(row);
  assert.match(html, /Đã gửi thư 15\/12/);
  assert.doesNotMatch(html, /gmail-retry|Chưa rõ/);
});

test("mục 4: 'Đã xem, thư chưa đi · Thử lại' ⇒ soạn lại từ đầu, lần xác nhận báo máy chủ là đã xem hộp Đã gửi", async () => {
  const row = person(A, { nhom: "khong", khoa: { nguon: "gmail" }, gmail: { thu: [], tu: "15/12", hoi: null } });
  Object.assign(reminderState, { ds: { ngay: T, ds: [row], dem: {} }, w: {} });
  appState.activeConvId = A;
  reminderState.w[A] = { s: "ng", i: 1, k: "", rieng: false, txt: "", gm: { chuaRo: true, luc: Date.now(), loi: "Chưa rõ" } };
  replies["/api/gui-thu/soan"] = (body) => (body.xem ? { ok: true, to: "hv-gia@example.com", su: "Tiêu đề", body: "Nội dung" } : { ok: true, id: "moi", h: "h2" });
  await press("[data-reminder]", { reminder: "gmail-retry" });
  appState.root = { querySelector: () => null, querySelectorAll: () => [] };
  await press("[data-reminder]", { reminder: "gmail-confirm" });
  const confirm = calls.filter((c) => c.path === "/api/gui-thu/soan" && !c.body.xem).at(-1);
  assert.equal(confirm.body.daXem, 1);
});

test("mục 2 ca B: Pancake báo gửi lỗi khi khung đã sang người kế ⇒ bỏ 'Đã nhắc' của người vừa gửi, báo đỏ đầu tab", async () => {
  const rowA = person(A, { nhom: "da" });
  Object.assign(reminderState, { ds: { ngay: T, quetLuc: Date.now(), ds: [rowA, person(B)], dem: {}, day: { ng: "Nữ · giả" } }, w: {}, loiGui: null, vuaDa: { conv: A, luc: Date.now() } });
  replies["/api/nhac-tra-bai/danh-dau"] = () => ({ ok: true });
  replies["/api/nhac-tra-bai"] = () => ({ ...reminderState.ds });
  // Người làm gửi ở hội thoại A (ô soạn có chữ rồi trống), rồi khung sang người B.
  appState.activeConvId = A;
  composer.value = "câu nhắc";
  trackComposer();
  composer.value = "";
  trackComposer();
  appState.activeConvId = B;
  observers[0]([{ addedNodes: [{ nodeType: 3, data: "Gửi tin nhắn cho khách hàng Người 1 thất bại" }] }]);
  await settle();
  const undo = calls.find((c) => c.path === "/api/nhac-tra-bai/danh-dau");
  assert.deepEqual([undo?.body.conv, undo?.body.kq], [A, "chua"], "bỏ dấu Đã nhắc của người vừa gửi");
  assert.equal(reminderState.loiGui?.conv, A);
  assert.match(renderReminderTab(), /Tin cho Người 1 chưa tới học viên/);
});

test("mục 3 ca B: Việc hôm nay đã ✓ rồi Pancake mới báo gửi lỗi ⇒ bỏ ✓, báo đỏ đầu tab", async () => {
  const task = { id: "A90203|bl0", ma: "A90203", ten: "Người 3", conv: "111_203", loai: "bl", D: T, ton: 0, xong: 0, txt: "Hết bảo lưu", xung: "", kieu: [{ k: "", ten: "", buoc: [{ t: "Câu" }] }], kmd: "", bo: "", phieu: null };
  Object.assign(dailyTasks, { ds: [task], ngay: T, luc: Date.now(), nguon: T, loi: "", xong: { [task.id]: 1 }, de: {}, w: { [task.id]: { b: 1, k: "", guiLuc: Date.now() } }, boLy: null, kiem: null, cho: false });
  replies["/api/nhac-tay"] = () => ({ ok: true });
  reminderState.ds = { ngay: T, ds: [], dem: {} };
  appState.activeConvId = task.conv;
  composer.value = "câu";
  trackComposer();
  composer.value = "";
  trackComposer();
  appState.activeConvId = B;
  observers[0]([{ addedNodes: [{ nodeType: 3, data: "Gửi tin nhắn cho khách hàng Người 3 thất bại" }] }]);
  await settle();
  const undo = calls.find((c) => c.path === "/api/nhac-tay");
  assert.equal(undo?.body.kq, "hoan");
  assert.equal(dailyTasks.xong[task.id], undefined, "bỏ ✓");
  assert.match(renderDailyTasksTab(), /Tin cho Người 3 chưa tới học viên/);
});

// 20/12 BÍ THƯ duyệt (Uỷ ban đợt 4 VƯỚNG): Facebook báo không tới ⇒ máy chuyển sang Liên hệ qua Gmail, lịch sử ghi "Máy",
// lượt DỪNG ở người đó (dòng đỏ, "Đi tiếp"); lượt đã sang người kế thì dừng lượt ("Làm tiếp"); Việc hôm nay dùng chung đường Gmail.
const guiRoi = (conv, ke, chu = "(#551) This person isn't available right now.") => {
  appState.activeConvId = conv;
  composer.value = "câu nhắc";
  trackComposer();
  composer.value = "";
  trackComposer();
  if (ke) appState.activeConvId = ke;
  observers[0]([{ addedNodes: [{ nodeType: 3, data: chu }] }]);
};

test("20/12: Facebook báo không tới khi lượt còn ở người đó ⇒ máy chuyển Gmail (may: true), lượt đứng lại, dòng đỏ có Đi tiếp", async () => {
  const C = "111_204", row = person(C);
  Object.assign(reminderState, { ds: { ngay: T, quetLuc: Date.now(), ds: [row, person("111_205")], dem: {}, day: {} }, w: {}, loiGui: null, vuaDa: null });
  Object.assign(groupRun, { chay: true, nhom: "nay", ngay: T, muc: C, qua: {} });
  replies["/api/nhac-tra-bai/luat"] = () => ({ ok: true });
  replies["/api/nhac-tra-bai"] = () => ({ ...reminderState.ds });
  guiRoi(C);
  await settle();
  const luat = calls.find((c) => c.path === "/api/nhac-tra-bai/luat");
  assert.deepEqual([luat?.body.conv, luat?.body.loai, luat?.body.may], [C, "gmail", true]);
  assert.equal(reminderState.loiGui?.gmail, "chuyen");
  assert.deepEqual([groupRun.chay, groupRun.muc], [true, C], "lượt không tự sang người kế");
  const html = renderReminderTab();
  assert.match(html, /Facebook báo không tới: đã chuyển Người 4 sang Liên hệ qua Gmail/);
  assert.match(html, /data-send-failed="next">Đi tiếp/);
  groupRun.chay = false;
});

test("20/12: Facebook báo không tới khi lượt đã sang người kế ⇒ dừng lượt, dòng đỏ có Làm tiếp", async () => {
  const C = "111_206", K = "111_207";
  Object.assign(reminderState, { ds: { ngay: T, quetLuc: Date.now(), ds: [person(C), person(K)], dem: {}, day: {} }, w: {}, loiGui: null, vuaDa: null });
  Object.assign(groupRun, { chay: true, nhom: "nay", ngay: T, muc: K, qua: { [C]: 1 } });
  replies["/api/nhac-tra-bai/luat"] = () => ({ ok: true });
  replies["/api/nhac-tra-bai"] = () => ({ ...reminderState.ds });
  guiRoi(C, K);
  await settle();
  assert.equal(groupRun.chay, false, "dừng lượt");
  assert.equal(reminderState.loiGui?.lam, "nay");
  assert.match(renderReminderTab(), /data-send-failed="resume">Làm tiếp/);
});

test("20/12: Việc hôm nay, Facebook báo không tới ⇒ cùng đường Gmail, dừng lượt; ngoài danh sách nhắc thì nói rõ vì sao", async () => {
  const C = "111_208";
  const task = { id: "A90208|l1@" + (T + 7), ma: "A90208", ten: "Người 8", conv: C, loai: "l1", D: T, ton: 0, xong: 0, txt: "Nhắc lần 1", xung: "", kieu: [{ k: "A", ten: "", buoc: [{ sc: "nhac1AT" }] }], kmd: "A", bo: "", phieu: null };
  const ke = { ...task, id: "A90209|l1@" + (T + 7), ma: "A90209", ten: "Người 9", conv: "111_209" };
  Object.assign(dailyTasks, { ds: [task, ke], ngay: T, luc: Date.now(), nguon: T, loi: "", xong: {}, de: {}, w: { [task.id]: { b: 0, k: "A", dien: true } }, boLy: null, kiem: null, cho: false, loiGui: null });
  Object.assign(taskRun, { chay: true, dung: false, nhom: "khoa", ids: [task.id, ke.id], i: 0, ngay: T });
  Object.assign(reminderState, { ds: { ngay: T, ds: [], dem: {} }, loiGui: null, vuaDa: null });
  replies["/api/nhac-tra-bai/luat"] = () => ({ loi: "Người này không ở danh sách nhắc trả bài (chưa học, đang bảo lưu hoặc đã hết khoá), chưa gửi thư Gmail từ Trợ lý được.", ngoai: true });
  guiRoi(C);
  await settle();
  assert.equal(calls.find((c) => c.path === "/api/nhac-tra-bai/luat")?.body.may, true);
  assert.deepEqual([taskRun.chay, taskRun.dung, taskRun.i], [false, true, 1], "dừng lượt, Làm tiếp đi người kế");
  assert.equal(dailyTasks.loiGui?.gmail, "ngoai");
  const html = renderDailyTasksTab();
  assert.match(html, /Tin cho Người 8 chưa tới học viên/);
  assert.match(html, /không ở danh sách nhắc trả bài/);
  assert.match(html, /ĐÃ DỪNG LƯỢT/);
});

test("20/12 (Uỷ ban đợt 4 ĐẸP): ✓ ghi căn cứ khi rê chuột; việc đánh dấu tay có Bỏ đánh dấu, việc máy đọc Pancake thì không", async () => {
  const tay = { id: "A90210|hoc", ma: "A90210", ten: "Người 10", conv: "111_210", loai: "hoc", D: T, ton: 0, xong: 1, tay: 1, cc: "Đánh dấu tay · CSKH Một · 20/12 10:00", txt: "Bắt đầu học", xung: "", kieu: [], kmd: "", bo: "", phieu: null };
  const may = { ...tay, id: "A90211|hoc", ma: "A90211", ten: "Người 11", conv: "111_211", tay: undefined, cc: "Máy thấy tin từ khoá ngày 19/12 · máy đọc lúc 19/12 08:00" };
  Object.assign(dailyTasks, { ds: [tay, may], ngay: T, luc: Date.now(), nguon: T, loi: "", xong: {}, de: {}, w: {}, mo: { hoc: true }, loiGui: null });
  Object.assign(taskRun, { chay: false, dung: false });
  const html = renderDailyTasksTab();
  assert.match(html, /title="Đánh dấu tay · CSKH Một · 20\/12 10:00">✓/);
  assert.match(html, /title="Máy thấy tin từ khoá ngày 19\/12 · máy đọc lúc 19\/12 08:00">✓/);
  assert.match(html, /data-task-unmark="A90210\|hoc"/);
  assert.doesNotMatch(html, /data-task-unmark="A90211\|hoc"/);
});

test("20/12 Uỷ ban ĐẸP: Bỏ đánh dấu bị máy chủ từ chối ⇒ dòng việc báo lý do, không im lặng", async () => {
  const { unmarkTask } = await import("../extension/content/cskh/daily-tasks.js");
  const tay = { id: "A90212|l1@" + (T + 7), ma: "A90212", ten: "Người 12", conv: "111_212", loai: "l1", D: T, ton: 0, xong: 1, tay: 1, cc: "Đánh dấu tay", txt: "Nhắc lần 1", xung: "", kieu: [], kmd: "", bo: "", phieu: null };
  Object.assign(dailyTasks, { ds: [tay], ngay: T, luc: Date.now(), nguon: T, loi: "", xong: {}, de: {}, w: {}, mo: { l1: true }, loiGui: null });
  Object.assign(taskRun, { chay: false, dung: false });
  replies["/api/nhac-tay"] = () => ({ loi: "Việc không đúng." });
  await unmarkTask(tay);
  assert.match(renderDailyTasksTab(), /Chưa bỏ được: Việc không đúng\./);
});

test("20/12 Uỷ ban ĐẸP 1: đổi tài khoản ⇒ dòng đỏ 'tin chưa tới' và 'Chưa bỏ được' của người trước không hiện cho người sau", () => {
  Object.assign(reminderState, { ds: { ngay: T, quetLuc: Date.now(), ds: [person("111_213")], dem: {}, day: {} }, loiGui: { conv: "111_213", ten: "Người 3", cau: "x", luc: Date.now(), gmail: "chuyen" } });
  const task = { id: "A90213|bl0", ma: "A90213", ten: "Người 13", conv: "111_213", loai: "bl", D: T, ton: 0, xong: 1, tay: 1, cc: "Đánh dấu tay", txt: "Hết bảo lưu", xung: "", kieu: [], kmd: "", bo: "", phieu: null };
  Object.assign(dailyTasks, { ds: [task], ngay: T, luc: Date.now(), nguon: T, loi: "", xong: {}, de: {}, w: { [task.id]: { b: 0, boLoi: "Chưa bỏ được: lỗi thử", msg: "Facebook báo: lỗi thử. Tin chưa tới học viên." } }, mo: { bl: true }, loiGui: { id: task.id, ten: "Người 13", cau: "x", gmail: "ngoai" } });
  Object.assign(taskRun, { chay: false, dung: false });
  assert.match(renderReminderTab(), /Facebook báo không tới/);
  assert.match(renderDailyTasksTab(), /Tin cho Người 13 chưa tới|Chưa bỏ được/);
  appState.user = { id: "1", ten: "CSKH Một", vai: "cskh" };
  logout();
  assert.equal(reminderState.loiGui, null);
  assert.equal(dailyTasks.loiGui, null);
  assert.deepEqual([dailyTasks.w[task.id].msg, dailyTasks.w[task.id].boLoi], ["", ""], "câu đỏ trong thẻ người này cũng xoá");
  appState.user = { id: "2", ten: "CSKH Hai", vai: "cskh" };
  assert.doesNotMatch(renderReminderTab(), /Facebook báo không tới|chưa tới học viên/);
  assert.doesNotMatch(renderDailyTasksTab(), /chưa tới học viên|Chưa bỏ được/);
});
