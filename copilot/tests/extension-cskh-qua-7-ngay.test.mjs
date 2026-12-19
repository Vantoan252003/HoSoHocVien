// 19/12 thầy chốt (câu 15) "Gập trong Còn tồn": việc quá 7 ngày (máy chủ gắn qua: 1) vẫn ở Còn tồn,
// gom vào nhóm con "Quá 7 ngày · còn x/y", mặc định gập, bấm để mở. Khung thật, Pancake giả, không máy chủ.
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.document = { hidden: false, body: {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {} };
globalThis.location = { href: "https://pancake.vn/", search: "", pathname: "/" };
globalThis.MutationObserver = class { observe() {} disconnect() {} };
globalThis.chrome = {
  runtime: { id: "x", onMessage: { addListener() {} }, sendMessage: (message, done) => Promise.resolve({ loi: "không có" }).then(done) },
  storage: { local: { get: async () => ({}), set() {}, remove() {} } },
};
globalThis.setInterval = () => 0;
const { dailyTasks } = await import("../extension/content/cskh/daily-tasks.js");
const { renderDailyTasksTab } = await import("../extension/content/cskh/daily-tasks-view.js");
const { todayVietnamDayNumber } = await import("../extension/content/shared/dates.js");
const T = todayVietnamDayNumber();
const viec = (n, D, o = {}) => ({ id: `A9070${n}|l2@${D}`, ma: `A9070${n}`, ten: `Người ${n}`, conv: `111_70${n}`, loai: "l2", D, ton: D < T ? 1 : 0, xong: 0, txt: "Nhắc lần 2", xung: "", kieu: [], kmd: "", bo: "", phieu: null, ...o });

test("Còn tồn: việc quá 7 ngày gom vào nhóm 'Quá 7 ngày' có số đếm, mặc định gập; mở ra thì thấy tên", () => {
  Object.assign(dailyTasks, { ds: [viec(1, T - 3), viec(2, T - 10, { qua: 1 }), viec(3, T - 12, { qua: 1, xong: 1 }), viec(4, T)], ngay: T, luc: Date.now(), nguon: T, loi: "", xong: {}, de: {}, w: {}, boLy: null, kiem: null, cho: false, mo: { ton: true } });
  let html = renderDailyTasksTab();
  assert.match(html, /<b>Còn tồn<\/b> · còn 2\/3/);              // việc quá 7 ngày vẫn tính trong Còn tồn
  assert.match(html, /data-task-group="qua7"><b>Quá 7 ngày<\/b> · còn 1\/2 <small>▸/);
  assert.match(html, /Người 1/);
  assert.doesNotMatch(html, /Người 2|Người 3/);                    // gập: chưa thấy tên
  assert.ok(html.indexOf("Người 1") < html.indexOf("Quá 7 ngày"), "việc mới đứng trên nhóm quá 7 ngày");
  dailyTasks.mo.qua7 = true;
  html = renderDailyTasksTab();
  assert.match(html, /Quá 7 ngày<\/b> · còn 1\/2 <small>▾/);
  assert.match(html, /Người 2/); assert.match(html, /Người 3/);
  dailyTasks.mo = { ton: false, qua7: true };
  assert.doesNotMatch(renderDailyTasksTab(), /Quá 7 ngày/);       // Còn tồn gập thì nhóm con cũng ẩn
});

test("Không có việc quá 7 ngày ⇒ không có nhóm 'Quá 7 ngày'", () => {
  Object.assign(dailyTasks, { ds: [viec(1, T - 3)], mo: { ton: true } });
  assert.doesNotMatch(renderDailyTasksTab(), /Quá 7 ngày/);
});
