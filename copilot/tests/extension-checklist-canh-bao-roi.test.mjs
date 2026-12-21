// 19/12 thầy: "theo tôi nên cho ô cảnh báo hiện chỗ checklist, nói chung hiện liền ở vị trí công tác, bất cứ tab nào, sao cần
// đẩy qua tab bối cảnh làm gì". Phần Checklist (SGD): bấm tên một việc khi đang ở hội thoại CHƯA ĐỌC chưa xử lý ⇒ cảnh báo
// hiện trong lúc Checklist vẫn mở; Checklist chỉ đóng, chỉ đổi sang Bối cảnh, chỉ báo máy chủ "mo" SAU khi người chọn Chuyển.
// Chọn Quay lại ⇒ Checklist giữ nguyên, không báo "mo", không bấm dòng nào.
// Mã thật của Checklist + tầng chưa đọc + openConversation trên một trang Pancake giả: không trình duyệt, không máy chủ thật.
// Mã hội thoại đều là số giả.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const A = "111_901"; // hội thoại đang mở lúc vào CHƯA ĐỌC
const B = "111_902"; // việc trong Checklist, dòng có ở cột trái
const C = "111_903"; // việc trong Checklist, KHÔNG có ở cột trái (phải tìm bằng ô tìm kiếm)
let calls = [];
let clicked = [];

const rowOf = (id) => ({ querySelector: () => ({ click: () => clicked.push(id) }) });
let rows = new Set([B]);
globalThis.HTMLInputElement = class {};
globalThis.document = {
  hidden: false,
  querySelector: () => null,
  querySelectorAll: () => [],
  getElementById: (id) => (rows.has(id) ? rowOf(id) : null),
  addEventListener() {},
};
globalThis.location = { href: "https://pancake.vn/trang", search: "", pathname: "/trang" };
globalThis.MutationObserver = class { observe() {} disconnect() {} };
globalThis.chrome = {
  runtime: {
    id: "x",
    sendMessage: (message, done) => { calls.push(message); Promise.resolve({ ok: true }).then(done); },
    onMessage: { addListener() {} },
  },
  storage: { local: { get: async () => ({ phien: "phien-gia" }), set: async () => {}, remove: async () => {} }, onChanged: { addListener() {} } },
};

const G = await import("../extension/content/shared/unread-guard.js");
const { appState } = await import("../extension/content/shared/app-state.js");
const { checklist, openTask } = await import("../extension/content/checklist/checklist-store.js");

const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((done) => setImmediate(done)); };
const moSent = () => calls.filter((m) => m.path === "/api/checklist/mo").map((m) => m.body.conv);

beforeEach(async () => {
  calls = [];
  clicked = [];
  rows = new Set([B]);
  appState.user = { id: "G1", ten: "GV Một", vai: "gv" };
  appState.activeConvId = A;
  appState.render = () => {};
  appState.sessions = new Map([[B, { tab: "notes" }], [C, { tab: "notes" }]]);
  globalThis.location.href = "https://pancake.vn/trang";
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
  Object.assign(checklist, { open: true, salesTab: "wait" });
  calls = [];
});

test("Quay lại: Checklist vẫn mở, tab không đổi, không báo 'mo', không bấm dòng nào", async () => {
  let r = "chưa";
  openTask({ conv: B, ten: "Khách B" }).then((v) => { r = v; });
  await settle();
  assert.equal(r, "chưa", "đang chờ người trả lời cảnh báo");
  assert.match(G.renderLeaveConfirm(), /Đánh dấu chưa đọc/, "cảnh báo đang hiện");
  assert.equal(checklist.open, true, "cảnh báo hiện ngay chỗ Checklist: Checklist chưa đóng");
  assert.deepEqual(moSent(), [], "chưa báo máy chủ mở việc");
  assert.equal(appState.sessions.get(B).tab, "notes", "chưa đẩy sang Bối cảnh");
  G.answerLeaveConfirm("quay-lai");
  await settle();
  assert.equal(checklist.open, true, "Quay lại: Checklist giữ nguyên");
  assert.equal(checklist.salesTab, "wait");
  assert.equal(appState.sessions.get(B).tab, "notes");
  assert.deepEqual(moSent(), []);
  assert.deepEqual(clicked, [], "không chuyển hội thoại");
});

test("Chuyển: lúc đó mới bấm dòng, đóng Checklist, sang Bối cảnh và báo 'mo' đúng một lần", async () => {
  openTask({ conv: B, ten: "Khách B" });
  await settle();
  assert.equal(checklist.open, true);
  assert.deepEqual(moSent(), []);
  G.answerLeaveConfirm("chuyen");
  await settle();
  assert.deepEqual(clicked, [B]);
  assert.equal(checklist.open, false);
  assert.equal(checklist.salesTab, "chat");
  assert.equal(appState.sessions.get(B).tab, "ctx");
  assert.deepEqual(moSent(), [B], "báo 'mo' một lần, sau khi người chọn Chuyển");
});

test("Chuyển, việc không có ở cột trái (đi đường tìm kiếm / tải lại ?c_id=): Checklist đóng và báo 'mo' ngay khi được chuyển, một lần", async () => {
  openTask({ conv: C, ma: "A0999" });
  await settle();
  assert.equal(checklist.open, true);
  G.answerLeaveConfirm("chuyen");
  await settle();
  assert.equal(checklist.open, false);
  assert.equal(appState.sessions.get(C).tab, "ctx");
  assert.deepEqual(moSent(), [C]);
  assert.match(globalThis.location.href, /c_id=111_903/, "không thấy dòng thì mở bằng ?c_id=");
});

test("Không có cảnh báo (hội thoại đang mở đã được xử lý): chuyển ngay như trước, báo 'mo' một lần", async () => {
  G.markConversationHandled(A, "tra-gv");
  await openTask({ conv: B });
  await settle();
  assert.equal(G.renderLeaveConfirm(), "");
  assert.deepEqual(clicked, [B]);
  assert.equal(checklist.open, false);
  assert.deepEqual(moSent(), [B]);
});

test("Bấm việc của chính hội thoại đang mở: không hỏi, đóng Checklist, sang Bối cảnh, báo 'mo'", async () => {
  appState.sessions.set(A, { tab: "notes" });
  await openTask({ conv: A });
  await settle();
  assert.equal(G.renderLeaveConfirm(), "");
  assert.equal(checklist.open, false);
  assert.equal(appState.sessions.get(A).tab, "ctx");
  assert.deepEqual(moSent(), [A]);
  assert.deepEqual(clicked, []);
});
