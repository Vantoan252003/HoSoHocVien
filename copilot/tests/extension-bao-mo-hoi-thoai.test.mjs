// 20/12 BÍ THƯ (cụm "trước khi tắt bot", mục 4; thư Dũng 19/12): GV mở hội thoại nào tiện ích cũng báo máy chủ ("mo"),
// để ca chưa ai giữ giao thẳng người vừa mở trong 10 phút. Mã thật của checklist-store.js, chrome giả, mã hội thoại giả.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

let calls = [];
globalThis.document = { hidden: false, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {} };
globalThis.location = { href: "https://pancake.vn/trang", search: "", pathname: "/trang" };
globalThis.MutationObserver = class { observe() {} disconnect() {} };
globalThis.chrome = {
  runtime: { id: "x", sendMessage: (message, done) => { calls.push(message); Promise.resolve({ ok: true }).then(done); }, onMessage: { addListener() {} } },
  storage: { local: { get: async () => ({ phien: "phien-gia" }), set: async () => {}, remove: async () => {} }, onChanged: { addListener() {} } },
};

const { appState } = await import("../extension/content/shared/app-state.js");
const { reportOpen } = await import("../extension/content/checklist/checklist-store.js");
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((done) => setImmediate(done)); };
const moSent = () => calls.filter((m) => m.path === "/api/checklist/mo").map((m) => [m.body.conv, m.body.phien]);

beforeEach(() => { calls = []; appState.user = { id: "G1", ten: "GV Một", vai: "gv" }; appState.viewAs = null; appState.render = () => {}; });

test("GV mở hội thoại: báo máy chủ một lần mỗi lần đổi hội thoại, kèm phiên; mở lại đúng hội thoại đang mở thì không báo lặp", async () => {
  reportOpen("111_801"); reportOpen("111_801"); await settle();
  assert.deepEqual(moSent(), [["111_801", "phien-gia"]]);
  reportOpen("111_802"); reportOpen("111_801"); await settle();
  assert.deepEqual(moSent().map(([c]) => c), ["111_801", "111_802", "111_801"]);
});

test("Sales, CSKH, Quản lý xem giao diện Sales, hay chưa đăng nhập: không báo", async () => {
  for (const [user, viewAs] of [[{ id: "S", ten: "Bán Hàng", vai: "sales" }, null], [{ id: "C", ten: "Chăm Sóc", vai: "cskh" }, null], [{ id: "Q", ten: "Quản Lý", vai: "ql" }, "sales"], [null, null]]) {
    Object.assign(appState, { user, viewAs }); reportOpen("111_9" + calls.length);
  }
  reportOpen(""); await settle();
  assert.deepEqual(moSent(), []);
});

test("index.js báo ngay khi phát hiện đổi hội thoại (mở thẳng trên Pancake cũng tính), không chỉ khi bấm trong Checklist", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../extension/content/index.js", import.meta.url), "utf8");
  assert.match(src, /import \{[^}]*\breportOpen\b[^}]*\} from "\.\/checklist\/checklist-store\.js"/);
  assert.match(src, /appState\.activeConvId = detectedId;\s*\n\s*reportOpen\(detectedId\);/);
});
