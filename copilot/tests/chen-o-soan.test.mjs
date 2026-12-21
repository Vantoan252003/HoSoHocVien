// 15/12 Uỷ ban đợt 4 (SỞ GIÁO DỤC tìm ra): nút Chèn không được nối thêm vào chữ đã có trong ô soạn Pancake.
import { test } from "node:test";
import assert from "node:assert/strict";

class FakeTextArea {
  #value = "";
  events = 0;
  get value() { return this.#value; }
  set value(text) { this.#value = text; }
  dispatchEvent() { this.events++; }
  focus() {}
}
globalThis.HTMLTextAreaElement = FakeTextArea;
const box = new FakeTextArea();
globalThis.document = { querySelector: (selector) => (/reply|composer/i.test(selector) ? box : null) };
const dom = await import("../extension/content/shared/pancake-dom.js");

test("ô trống thì chèn; bấm lại cùng câu thì không chèn lần nữa", () => {
  box.value = "";
  assert.equal(dom.insertIntoReplyComposer("chào em"), "Đã điền vào ô soạn");
  assert.equal(dom.insertIntoReplyComposer("chào em"), dom.INSERT_ALREADY_THERE);
  assert.equal(box.value, "chào em", "không lặp chữ");
});

test("ô đã có chữ khác thì không nối vào, báo để người gửi quyết", () => {
  box.value = "em đang gõ dở";
  const before = box.events;
  assert.equal(dom.insertIntoReplyComposer("câu nháp"), dom.INSERT_BOX_NOT_EMPTY);
  assert.equal(box.value, "em đang gõ dở");
  assert.equal(box.events, before, "không đụng ô soạn");
});
