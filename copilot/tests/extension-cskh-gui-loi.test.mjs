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
const { reminderState } = await import("../extension/content/cskh/reminder-store.js");
const { renderReminderCard, bindReminderCard } = await import("../extension/content/cskh/reminder-card.js");
const { renderReminderTab } = await import("../extension/content/cskh/reminder-list.js");
const { startSendFailureWatch } = await import("../extension/content/cskh/send-failure.js");
const { dailyTasks, startDailyTasks } = await import("../extension/content/cskh/daily-tasks.js");
const { renderDailyTasksTab } = await import("../extension/content/cskh/daily-tasks-view.js");
const { todayVietnamDayNumber } = await import("../extension/content/shared/dates.js");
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
