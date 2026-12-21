// 15/12 Uỷ ban đợt 2 (chung): khung vẽ lại khi người đang gõ ⇒ chờ, rồi giữ chữ và con trỏ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createGuardedRender, drawKeepingCaret } from "../extension/content/shared/typing-guard.js";

function fakeRoot() {
  const make = (id, value = "") => ({ id, tagName: "INPUT", value, selectionStart: 0, selectionEnd: 0, getAttribute: () => "text",
    focus() { root.activeElement = this; }, setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; } });
  const root = { activeElement: null, els: {}, getElementById: (id) => root.els[id] };
  root.put = (id, value) => (root.els[id] = make(id, value));
  return root;
}

test("đang gõ thì lần vẽ lại chờ, nhiều lần xin gộp làm một; ngừng gõ thì vẽ", async () => {
  const root = fakeRoot(); root.put("o", "ab").focus();
  let draws = 0;
  const render = createGuardedRender(() => root, () => draws++, { holdMs: 40 });
  render.noteTyping(); render(); render(); render();
  assert.equal(draws, 0);
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(draws, 1);
  render(); assert.equal(draws, 2, "không gõ thì vẽ ngay");
});

test("vẽ lại: ô đang gõ được chọn lại, giữ con trỏ; bản vẽ mới để trống thì trả lại chữ", () => {
  const root = fakeRoot(); const o = root.put("ly", "xin nghỉ"); o.focus(); o.setSelectionRange(3, 3);
  drawKeepingCaret(root, () => { root.put("ly", "xin nghỉ"); root.activeElement = null; });
  assert.equal(root.activeElement.id, "ly"); assert.deepEqual([root.activeElement.selectionStart, root.activeElement.selectionEnd], [3, 3]);
  drawKeepingCaret(root, () => { root.put("ly", ""); root.activeElement = null; });
  assert.equal(root.els.ly.value, "xin nghỉ");
});

test("số bản tiện ích chỉ nằm ở dòng rê chuột trên chữ 'Trợ lý', không thêm chữ lên mặt khung", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../extension/content/panel-header.js", import.meta.url), "utf8");
  assert.match(src, /<b title="Bản \$\{escapeHtml\(appState\.version\)\}">Trợ lý<\/b>/);
});

test("một cách chung: Sales dùng đúng keepTyped / rememberTyping của shared/ (không có bản thứ hai)", async () => {
  const shared = await import("../extension/content/shared/typing-guard.js");
  const sales = await import("../extension/content/sales/form-fields.js");
  assert.equal(sales.keepTyped, shared.keepTyped);
  assert.equal(sales.rememberTyping, shared.rememberTyping);
});

test("keepTyped: mỗi lần gõ ghi ngay vào bộ nhớ của khung, kể cả dấu cách đang gõ", async () => {
  const { keepTyped } = await import("../extension/content/shared/typing-guard.js");
  const listeners = {};
  const el = { value: "", addEventListener: (type, fn) => (listeners[type] = fn) };
  const root = { querySelector: (sel) => (sel === "#diaChi" ? el : null) };
  const form = {};
  let seen = "";
  keepTyped(form, [["#diaChi", "diaChi", (v) => (seen = v)]], root);
  el.value = "12 Lê Lợi ";
  listeners.input();
  assert.equal(form.diaChi, "12 Lê Lợi ");
  assert.equal(seen, "12 Lê Lợi ");
});

test("16/12 chữ đang ghép (Telex): ghép quá 1,5 giây vẫn không vẽ; compositionend xong chờ 1,5 giây mới vẽ; rời ô thì vẽ ngay; ghép quá trần thì thôi chờ", async () => {
  const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
  const root = fakeRoot(); root.put("o", "lo").focus();
  let draws = 0;
  const render = createGuardedRender(() => root, () => draws++, { holdMs: 40, composeMaxMs: 400 });
  render.noteComposing(true); render();
  await ngu(120); assert.equal(draws, 0, "đang ghép quá thời gian chờ gõ: chưa vẽ");
  render.noteComposing(false);
  await ngu(15); assert.equal(draws, 0, "vừa ghép xong: vẫn chờ như một lần gõ");
  await ngu(100); assert.equal(draws, 1, "ghép xong qua thời gian chờ: vẽ, không bỏ lần nào");

  render.noteComposing(true); render();
  await ngu(60); assert.equal(draws, 1);
  root.activeElement = null; render.flush(); // rời ô giữa lúc ghép (focusout)
  await ngu(20); assert.equal(draws, 2, "rời ô: vẽ ngay");

  root.els.o.focus(); render.noteComposing(true); render(); // bộ gõ không gửi compositionend
  await ngu(250); assert.equal(draws, 2);
  await ngu(300); assert.equal(draws, 3, "ghép quá trần: coi như hết ghép, khung không đứng hình");
});
