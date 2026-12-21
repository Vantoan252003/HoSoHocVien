// 19/12 thầy (c3): "vá luôn đi. Sao ko tìm cách nào gọn để xác định một hội thoại chưa đọc nhỉ" · duyệt: "cho thử đi".
// Trợ lý mở hội thoại không có dòng ở cột trái bằng cách tải lại trang (?c_id=). Trước khi tải: hỏi máy chủ hội thoại đó có
// đang chưa đọc không; chưa đọc thì cất qua lần tải; trang mới tính lần mở đầu tiên đúng hội thoại đó là "lúc mở chưa đọc".
// Mã thật openConversation + tầng chưa đọc, trang Pancake giả. Mã hội thoại đều là số giả.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

const X = "900000000000001_3"; // hội thoại Trợ lý mở, KHÔNG có dòng ở cột trái
const Y = "900000000000001_4"; // hội thoại có dòng ở cột trái
const Z = "900000000000001_5";
let rows;

globalThis.HTMLInputElement = class {};
globalThis.document = {
  hidden: false,
  querySelector: () => null,
  querySelectorAll: () => [],
  getElementById: (id) => (rows.has(id) ? { querySelector: () => ({ click: () => rows.get(id).push(id) }) } : null),
  addEventListener() {},
};
globalThis.location = { href: "https://pancake.vn/trang", search: "", pathname: "/trang" };

const G = await import("../extension/content/shared/unread-guard.js");
const { openConversation } = await import("../extension/content/shared/pancake-dom.js");

let calls, chuaDoc, now, timers, saved, bat, cham;
beforeEach(async () => {
  G.resetUnreadGuard();
  rows = new Map([[Y, []]]);
  calls = []; chuaDoc = true; now = 5_000_000; timers = []; saved = []; bat = true; cham = false;
  globalThis.location.href = "https://pancake.vn/trang";
  G.configureUnreadGuard({
    api: async (path, method, body) => {
      calls.push({ path, body });
      if (path === "/api/chua-doc/che-do") return { bat };
      if (path === "/api/chua-doc/trang-thai") return cham ? new Promise(() => {}) : { chuaDoc };
      return { ok: true };
    },
    getPhien: async () => "phien-gia",
    now: () => now,
    onChange() {},
    schedule: (fn, ms) => { const t = { fn, ms, done: false }; timers.push(t); return t; },
    cancel: (t) => { if (t) t.done = true; },
    savePre: (pre) => { saved.push(pre); },
  });
  await G.refreshUnreadGuardSwitch(true);
});
const asks = () => calls.filter((c) => c.path === "/api/chua-doc/trang-thai");
const marks = () => calls.filter((c) => c.path === "/api/chua-doc/danh-dau").map((c) => c.body.conv);
const grace = async () => {
  for (const t of timers.splice(0)) if (!t.done && t.ms === G.GRACE_MS) { t.done = true; t.fn(); }
  await new Promise((r) => setTimeout(r, 0));
};

test("đường ?c_id=: hỏi máy chủ đúng một lần TRƯỚC khi tải lại, chưa đọc thì cất mã hội thoại + giờ", async () => {
  const r = await openConversation(X);
  assert.equal(r, undefined, "đã chuyển");
  assert.equal(globalThis.location.href, `/trang?c_id=${X}`);
  assert.deepEqual(asks().map((c) => c.body), [{ phien: "phien-gia", conv: X }]);
  assert.deepEqual(saved, [{ conv: X, at: now }]);
});

test("đã đọc hoặc không biết: không cất gì, vẫn mở như cũ", async () => {
  chuaDoc = false;
  await openConversation(X);
  chuaDoc = null;
  await openConversation(Z);
  assert.equal(asks().length, 2);
  assert.deepEqual(saved, []);
  assert.equal(globalThis.location.href, `/trang?c_id=${Z}`);
});

test("có dòng ở cột trái: bấm dòng, KHÔNG hỏi máy chủ (dấu đọc ngay trên dòng)", async () => {
  await openConversation(Y);
  assert.deepEqual(rows.get(Y), [Y]);
  assert.equal(asks().length, 0);
  assert.equal(globalThis.location.href, "https://pancake.vn/trang");
});

test("công tắc tắt: không hỏi, không cất, vẫn mở", async () => {
  bat = false;
  await G.refreshUnreadGuardSwitch(true);
  await openConversation(X);
  assert.equal(asks().length, 0);
  assert.deepEqual(saved, []);
  assert.equal(globalThis.location.href, `/trang?c_id=${X}`);
});

test("bình luận (mã 3 phần) không áp dụng: không hỏi", async () => {
  await openConversation("900000000000001_3_7");
  assert.equal(asks().length, 0);
});

test("máy chủ chậm: chờ tối đa 3,5 giây rồi vẫn mở, không cất", async () => {
  cham = true;
  const p = openConversation(X);
  await new Promise((r) => setTimeout(r, 0));
  const wait = timers.find((t) => !t.done && t.ms !== G.GRACE_MS);
  assert.equal(wait?.ms, 3500);
  wait.fn();
  await p;
  assert.deepEqual(saved, []);
  assert.equal(globalThis.location.href, `/trang?c_id=${X}`);
});

test("trang mới: lần mở đầu tiên đúng hội thoại đã cất ⇒ lúc mở chưa đọc ⇒ rời mà chưa xử lý thì đánh dấu lại", async () => {
  assert.equal(G.applyStateBeforeReload({ conv: X, at: now - 4000 }), true);
  G.trackActiveConversation(X);
  assert.equal(G.getCurrentVisit().wasUnread, true);
  G.trackActiveConversation(Y);
  await grace();
  assert.deepEqual(marks(), [X]);
});

test("trang mới: cảnh báo hỏi khi Trợ lý tự chuyển khỏi hội thoại vừa mở bằng ?c_id=", async () => {
  G.applyStateBeforeReload({ conv: X, at: now - 1000 });
  G.trackActiveConversation(X);
  const p = openConversation(Y);
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
  assert.match(G.renderLeaveConfirm(), /leave-confirm/);
  G.answerLeaveConfirm("quay-lai");
  assert.equal(await p, false);
  assert.deepEqual(rows.get(Y), [], "không chuyển");
});

test("điều đã cất chỉ dùng cho lần mở đầu tiên: mở hội thoại khác trước thì bỏ", async () => {
  G.applyStateBeforeReload({ conv: X, at: now });
  G.trackActiveConversation(Z);
  G.trackActiveConversation(X);
  assert.equal(G.getCurrentVisit().wasUnread, false);
});

test("cũ quá 60 giây, giờ lạ, thiếu mã, hay đã có lần mở: bỏ", async () => {
  assert.equal(G.applyStateBeforeReload({ conv: X, at: now - 61_000 }), false);
  assert.equal(G.applyStateBeforeReload({ conv: X, at: now + 60_000 }), false);
  assert.equal(G.applyStateBeforeReload({ at: now }), false);
  assert.equal(G.applyStateBeforeReload(null), false);
  G.trackActiveConversation(Z);
  assert.equal(G.applyStateBeforeReload({ conv: X, at: now }), false);
  G.trackActiveConversation(X);
  assert.equal(G.getCurrentVisit().wasUnread, false);
});
