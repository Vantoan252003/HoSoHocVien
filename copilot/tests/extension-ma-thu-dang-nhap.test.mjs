// 20/12 BÍ THƯ: ô "Bản thử: mã của từng người" trên màn đăng nhập không được mất hẳn khi máy chủ Trợ lý đang khởi động lại.
// Gọi /api/ma-thu lỗi ⇒ không nhớ danh sách rỗng, hỏi lại sau (giãn dần). Chỉ nhớ rỗng khi máy chủ trả nhom rỗng thật.
// Mã giả, tên giả.
import { test, mock } from "node:test";
import assert from "node:assert/strict";

const replies = [];
let calls = 0;
globalThis.chrome = {
  storage: { local: { get: async () => ({}), set: async () => {}, remove: async () => {} }, onChanged: { addListener: () => {} } },
  runtime: {
    sendMessage: (message, reply) => {
      if (message.path !== "/api/ma-thu") return reply({ loi: "không có" });
      calls += 1;
      const next = replies.shift();
      setTimeout(() => reply(next));
    },
  },
};

const { appState } = await import("../extension/content/shared/app-state.js");
const { bindSignedOutPanel } = await import("../extension/content/auth/login-view.js");

const holder = { innerHTML: "", querySelector: () => ({}), querySelectorAll: () => [] };
appState.root = { querySelector: (selector) => (selector === "#testCodes" ? holder : null) };

const DU = { nhom: [{ ten: "GV", ds: [{ ten: "GV Giả", ma: "111111" }] }, { ten: "Sales", ds: [{ ten: "Sales Giả", ma: "222222" }] }] };
const flush = async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); };

test("lần 1 máy chủ lỗi, lần 2 trả đủ ⇒ ô mã thử hiện, không cần tải lại trang", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    replies.push({ loi: "Tiện ích mất kết nối, tải lại trang Pancake" }, DU);
    bindSignedOutPanel();
    mock.timers.tick(0); await flush();
    assert.equal(calls, 1);
    assert.equal(holder.innerHTML, "", "lỗi thì chưa có ô");

    // Khung vẽ lại ngay sau lỗi: không gọi dồn, chờ hết thời gian giãn.
    bindSignedOutPanel(); bindSignedOutPanel();
    assert.equal(calls, 1, "không gọi lại trước khi hết giãn");

    mock.timers.tick(3000); mock.timers.tick(0); await flush();
    assert.equal(calls, 2, "hết giãn thì hỏi lại");
    assert.match(holder.innerHTML, /Bản thử: mã của từng người/);
    assert.match(holder.innerHTML, /data-test-code="111111"/);

    // Đã có danh sách thì giữ, không hỏi lại nữa.
    holder.innerHTML = "";
    bindSignedOutPanel();
    assert.equal(calls, 2);
    assert.match(holder.innerHTML, /data-test-code="222222"/);
  } finally {
    mock.timers.reset();
  }
});

test("máy chủ trả nhom rỗng thật (web tắt HIEN_MA_THU) ⇒ nhớ rỗng, không hỏi lại", async () => {
  const fresh = await import(`../extension/content/auth/login-view.js?rong=${Date.now()}`);
  calls = 0;
  holder.innerHTML = "";
  replies.push({ nhom: [] });
  fresh.bindSignedOutPanel();
  await new Promise((resolve) => setTimeout(resolve, 5)); await flush();
  assert.equal(calls, 1);
  fresh.bindSignedOutPanel(); fresh.bindSignedOutPanel();
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(calls, 1, "rỗng thật thì không hỏi lại");
  assert.equal(holder.innerHTML, "");
});

test("lỗi liên tiếp ⇒ thời gian chờ giãn dần (3 giây, 6 giây…), tối đa 60 giây", async () => {
  const fresh = await import(`../extension/content/auth/login-view.js?gian=${Date.now()}`);
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    calls = 0;
    holder.innerHTML = "";
    for (let i = 0; i < 8; i += 1) replies.push({ loi: "máy chủ đang khởi động lại" });
    fresh.bindSignedOutPanel();
    mock.timers.tick(0); await flush();
    assert.equal(calls, 1);
    mock.timers.tick(2999); await flush();
    assert.equal(calls, 1);
    mock.timers.tick(1); mock.timers.tick(0); await flush();
    assert.equal(calls, 2);
    mock.timers.tick(5999); await flush();
    assert.equal(calls, 2, "lần hai chờ 6 giây");
    mock.timers.tick(1); mock.timers.tick(0); await flush();
    assert.equal(calls, 3);
    for (let i = 0; i < 6; i += 1) { mock.timers.tick(60000); mock.timers.tick(0); await flush(); }
    assert.ok(calls <= 9, `không gọi dồn (${calls} lần)`);
    replies.length = 0;
  } finally {
    mock.timers.reset();
  }
});
