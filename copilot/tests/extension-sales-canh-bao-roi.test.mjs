// 19/12 thầy: mọi hội thoại nhân viên bấm mở được từ danh sách của Trợ lý đều phải cảnh báo nếu hội thoại đang mở lúc vào
// CHƯA ĐỌC, chưa gửi tin, chưa đánh dấu chưa đọc. Phần Sales (SCT): nút "Mở hội thoại" ở thông báo tạo hồ sơ của hội thoại
// khác là lối mở duy nhất trong file Sales; nó đi qua cửa cảnh báo chung (openConversation → confirmLeaveBefore).
// Quay lại ⇒ không bấm dòng nào, không chuyển trang, thông báo giữ nguyên. Chuyển ⇒ mới mở.
// Các tab Sales trong Checklist (checklist-view) là file SGD, SGD kiểm riêng.
// Mã thật của khung Sales + tầng chưa đọc + openConversation trên một trang Pancake giả. Mã hội thoại đều là số giả.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const A = "111_701"; // hội thoại đang mở lúc vào CHƯA ĐỌC
const B = "111_702"; // hội thoại có thông báo tạo hồ sơ, dòng có ở cột trái
let clicked = [];

globalThis.HTMLInputElement = class {};
globalThis.document = {
  hidden: false,
  querySelector: () => null,
  querySelectorAll: () => [],
  getElementById: (id) => (id === B ? { querySelector: () => ({ click: () => clicked.push(id) }) } : null),
  addEventListener() {},
};
globalThis.location = { href: "https://pancake.vn/trang", search: "", pathname: "/trang" };
globalThis.MutationObserver = class { observe() {} disconnect() {} };
globalThis.chrome = {
  runtime: {
    id: "x",
    sendMessage: (message, done) => { Promise.resolve({ loi: "không có" }).then(done); },
    onMessage: { addListener() {} },
  },
  storage: { local: { get: async () => ({ phien: "phien-gia" }), set: async () => {}, remove: async () => {} }, onChanged: { addListener() {} } },
};

const G = await import("../extension/content/shared/unread-guard.js");
const { appState } = await import("../extension/content/shared/app-state.js");
const { createNotices, listCreateNotices } = await import("../extension/content/sales/handover-flow.js");
const { bindCreateNotices } = await import("../extension/content/sales/panel.js");

const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((done) => setImmediate(done)); };
function pressOpen(conv) {
  const button = { dataset: { noticeOpen: conv } };
  appState.root = { querySelector: () => null, querySelectorAll: (wanted) => (wanted === "[data-notice-open]" ? [button] : []) };
  bindCreateNotices();
  appState.root = null;
  button.onclick({});
}

beforeEach(async () => {
  clicked = [];
  appState.user = { id: "S1", ten: "Sales Giả", vai: "sales" };
  appState.activeConvId = A;
  globalThis.location.href = "https://pancake.vn/trang";
  createNotices.clear();
  createNotices.set(B, { ten: "Khách B Giả", kieu: "xong", ma: "A90001" });
  G.resetUnreadGuard();
  G.configureUnreadGuard({
    api: async (p) => (p === "/api/chua-doc/che-do" ? { bat: true } : p === "/api/chua-doc/da-tra-loi" ? { daTraLoi: false } : { ok: true }),
    getPhien: async () => "phien-gia",
    schedule: () => null,
    cancel: () => {},
    onChange: () => {},
  });
  await G.refreshUnreadGuardSwitch(true);
  G.rememberRowState(A, true);
  G.trackActiveConversation(A);
});

test("Mở hội thoại ở thông báo: hỏi trước; Quay lại ⇒ không mở gì, thông báo giữ nguyên", async () => {
  pressOpen(B);
  await settle();
  assert.match(G.renderLeaveConfirm(), /Đánh dấu chưa đọc/, "cảnh báo hiện ngay tại khung Sales");
  assert.deepEqual(clicked, [], "chưa trả lời thì chưa bấm dòng nào");
  G.answerLeaveConfirm("quay-lai");
  await settle();
  assert.deepEqual(clicked, []);
  assert.equal(globalThis.location.href, "https://pancake.vn/trang", "không chuyển trang");
  assert.equal(listCreateNotices().length, 1, "thông báo vẫn còn");
  assert.equal(G.renderLeaveConfirm(), "");
});

test("Mở hội thoại ở thông báo: Chuyển ⇒ mới bấm dòng; lúc vào đã đọc thì không hỏi", async () => {
  pressOpen(B);
  await settle();
  G.answerLeaveConfirm("chuyen");
  await settle();
  assert.deepEqual(clicked, [B]);
  assert.equal(listCreateNotices().length, 1, "mở xong thông báo vẫn còn (tự mất khi khung Hội thoại của B hiện)");

  clicked = [];
  G.resetUnreadGuard();
  await G.refreshUnreadGuardSwitch(true);
  G.rememberRowState(A, false);
  G.trackActiveConversation(A);
  pressOpen(B);
  await settle();
  assert.equal(G.renderLeaveConfirm(), "", "không hỏi");
  assert.deepEqual(clicked, [B]);
});

test("file Sales không có lối mở hội thoại nào khác ngoài cửa có cảnh báo", () => {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../extension/content");
  const files = ["sales", "receipt"].flatMap((dir) =>
    fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith(".js")).map((f) => path.join(dir, f)));
  const found = [];
  for (const file of files) {
    const src = fs.readFileSync(path.join(root, file), "utf8");
    // Lối vòng qua cửa: bấm thẳng dòng Pancake, đổi trang tới ?c_id=, gán location.
    for (const bad of [/conversationListItem|conversation-list-item/, /c_id/, /location\.(href\s*=|assign|replace)/, /findConversationRow/]) {
      if (bad.test(src)) found.push(`${file}: ${bad}`);
    }
    for (const m of src.matchAll(/openConversation\(([^)]*)\)/g)) found.push(`${file}: openConversation(${m[1]})`);
  }
  assert.deepEqual(found, ["sales/panel.js: openConversation(button.dataset.noticeOpen)"],
    "lối mở mới trong file Sales phải đi qua openConversation và có bài kiểm Quay lại / Chuyển");
});
