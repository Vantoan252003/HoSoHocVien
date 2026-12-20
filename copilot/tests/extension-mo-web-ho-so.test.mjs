// 21/12 thầy: the panel opened the old static web (127.0.0.1:8765) instead of web Hồ sơ at localhost:3000.
// Locks: every page the extension opens is localhost:3000; an open tab under either host counts; Đăng ký ca / Giám đốc
// tabs on the same port are not used; a fresh tab gets the student / code even when the app mounts late.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const EXT = join(dirname(fileURLToPath(import.meta.url)), "../extension");

function jsFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : jsFiles(path);
    return name.endsWith(".js") ? [path] : [];
  });
}

test("Không còn trang nào tiện ích mở trỏ về web cũ 8765 (chỉ còn đường đọc ảnh phiếu)", () => {
  const offenders = [];
  for (const file of jsFiles(EXT)) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, index) => {
        const code = line.replace(/\/\/.*$/, "").trim();
        if (!/8765|DU-LIEU-THAT/.test(code)) return;
        if (code.startsWith("export const EVALUATION_IMAGE_PATTERN")) return; // image read, not a page
        offenders.push(`${file.slice(EXT.length + 1)}:${index + 1}`);
      });
  }
  assert.deepEqual(offenders, []);
});

// ---- background/profile-site.js with a fake chrome ----
function fakeChrome({ tabs = [], failSend = [] } = {}) {
  const calls = { created: [], sent: [], updated: [], storage: {} };
  let listener = null;
  globalThis.chrome = {
    runtime: { id: "ext", onMessage: { addListener: (fn) => (listener = fn) } },
    tabs: {
      query: async ({ url }) => tabs.filter((tab) => url.some((p) => tab.url.startsWith(p.replace("*", "")))),
      sendMessage: async (id, message) => {
        if (failSend.includes(id)) throw new Error("Could not establish connection");
        calls.sent.push({ id, message });
      },
      create: async (props) => calls.created.push(props),
      update: async (id) => calls.updated.push(id),
    },
    windows: { update: async () => {} },
    storage: { local: { set: async (items) => Object.assign(calls.storage, items) } },
  };
  const send = (message) =>
    new Promise((resolve) => listener(message, { id: "ext" }, resolve));
  return { calls, send };
}

const { registerProfileSiteBridge } = await import("../extension/background/profile-site.js");

test("Không có tab Hồ sơ ⇒ mở localhost:3000, không dữ liệu trên đường dẫn, mã gửi qua kho tiện ích", async () => {
  const { calls, send } = fakeChrome();
  registerProfileSiteBridge();
  assert.deepEqual(await send({ type: "mo-hv", ma: "A00001" }), { ok: true });
  assert.equal(calls.created.length, 1);
  assert.equal(calls.created[0].url, "http://localhost:3000/");
  assert.equal(calls.storage["mo-web"].xem, "A00001");
});

test("Tab 127.0.0.1:3000 đang mở ⇒ gửi vào tab đó, không mở tab mới", async () => {
  const { calls, send } = fakeChrome({ tabs: [{ id: 7, windowId: 1, url: "http://127.0.0.1:3000/hoc-vien" }] });
  registerProfileSiteBridge();
  await send({ type: "mo-hv", ma: "A00001" });
  assert.deepEqual(calls.sent, [{ id: 7, message: { type: "xem-hv", ma: "A00001" } }]);
  assert.equal(calls.created.length, 0);
  assert.deepEqual(calls.updated, [7]);
});

test("Chỉ có tab Đăng ký ca / Giám đốc trên cổng 3000 ⇒ không dùng, mở tab Hồ sơ mới", async () => {
  const { calls, send } = fakeChrome({
    tabs: [
      { id: 3, windowId: 1, url: "http://localhost:3000/dang-ky-ca/lich" },
      { id: 4, windowId: 1, url: "http://localhost:3000/giam-doc" },
    ],
  });
  registerProfileSiteBridge();
  await send({ type: "mo-ho-so", data: { conv: "1_2", luc: 1 } });
  assert.equal(calls.sent.length, 0);
  assert.equal(calls.created[0].url, "http://localhost:3000/");
  assert.match(calls.storage["mo-web"].tu, /^[\w-]+$/);
  assert.ok(calls.storage["chuyen:" + calls.storage["mo-web"].tu]);
});

test("Tab Hồ sơ mở từ trước khi tải lại tiện ích (không ai nghe) ⇒ mở tab mới thay vì báo lỗi", async () => {
  const { calls, send } = fakeChrome({ tabs: [{ id: 9, windowId: 1, url: "http://localhost:3000/viec" }], failSend: [9] });
  registerProfileSiteBridge();
  assert.deepEqual(await send({ type: "mo-hv", ma: "B00002" }), { ok: true });
  assert.equal(calls.created.length, 1);
});

test("Sales Chốt (ngầm) không có tab ⇒ tab mới mở nền, không giật màn hình", async () => {
  const { calls, send } = fakeChrome();
  registerProfileSiteBridge();
  await send({ type: "mo-ho-so", data: { conv: "1_2", luc: 1 }, ngam: true });
  assert.equal(calls.created[0].active, false);
});

// ---- profile-site/bridge.js on the page ----
function runBridge({ url, stored = {} }) {
  const parsed = new URL(url);
  const posted = [];
  const handlers = [];
  const store = { ...stored };
  const window = {
    addEventListener: (type, fn) => type === "message" && handlers.push(fn),
    postMessage: (message) => posted.push(message),
  };
  const context = {
    window,
    location: { origin: parsed.origin, port: parsed.port, pathname: parsed.pathname, search: "", hash: parsed.hash },
    history: { replaceState: () => {} },
    chrome: {
      runtime: { onMessage: { addListener: () => {} }, sendMessage: () => {} },
      storage: {
        local: {
          get: async (key) => (key === null ? { ...store } : { [key]: store[key] }),
          set: async (items) => Object.assign(store, items),
          remove: async (keys) => [].concat(keys).forEach((key) => delete store[key]),
        },
      },
    },
  };
  vm.runInNewContext(readFileSync(join(EXT, "profile-site/bridge.js"), "utf8"), context);
  const pagePosts = (type) => handlers.forEach((fn) => fn({ source: window, data: { type } }));
  return { posted, store, pagePosts };
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const views = (posted) => posted.filter((m) => m.type === "xem-hv").map((m) => m.ma);

test("Tab mới: trang dựng sau tiện ích vẫn nhận mã (gửi lại một lần khi trang hỏi), không nhận hai lần", async () => {
  const bridge = runBridge({ url: "http://localhost:3000/", stored: { "mo-web": { xem: "A00001", luc: Date.now() } } });
  await tick();
  assert.deepEqual(views(bridge.posted), ["A00001"]);
  assert.equal(bridge.store["mo-web"], undefined, "đọc một lần rồi xoá");
  bridge.pagePosts("hoi-tro-ly");
  bridge.pagePosts("hoi-tro-ly");
  assert.deepEqual(views(bridge.posted), ["A00001", "A00001"]);
});

test("Tab mới: dữ liệu Pancake chuyển sang được giao cho trang", async () => {
  const bridge = runBridge({
    url: "http://localhost:3000/",
    stored: { "mo-web": { tu: "abc-1", luc: Date.now() }, "chuyen:abc-1": { conv: "1_2", luc: Date.now() } },
  });
  await tick();
  await tick();
  const sent = bridge.posted.filter((m) => m.type === "tu-pancake");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].data.conv, "1_2");
});

test("Tab Đăng ký ca và web cũ 8765 không lấy mất phần của tab Hồ sơ; quá 1 phút thì bỏ", async () => {
  for (const url of ["http://localhost:3000/dang-ky-ca", "http://127.0.0.1:8765/Ho-so.html"]) {
    const bridge = runBridge({ url, stored: { "mo-web": { xem: "A00001", luc: Date.now() } } });
    await tick();
    assert.deepEqual(views(bridge.posted), []);
    assert.ok(bridge.store["mo-web"]);
  }
  const stale = runBridge({ url: "http://localhost:3000/", stored: { "mo-web": { xem: "A00001", luc: Date.now() - 61e3 } } });
  await tick();
  assert.deepEqual(views(stale.posted), []);
});
