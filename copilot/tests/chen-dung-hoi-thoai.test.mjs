// Uỷ ban đợt 4 mục 10: "Chèn" ở Soạn trả lời chỉ chèn vào đúng hội thoại câu đó được soạn cho. Không gọi Pancake thật.
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.document ??= { querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, hidden: false };
const { insertTargetError, WRONG_CONVERSATION } = await import("../extension/content/drafting/tab.js");

test("soạn cho A, Pancake đã sang B: không chèn, báo sai hội thoại", () => {
  assert.equal(insertTargetError("111_1", "111_2", () => true), WRONG_CONVERSATION);
  assert.equal(insertTargetError(null, "111_2", () => true), WRONG_CONVERSATION);
});

test("đúng hội thoại nhưng khung tin Pancake còn hiện người cũ: chờ, không chèn", () => {
  assert.match(insertTargetError("111_1", "111_1", () => false), /Pancake chưa mở xong/);
});

test("đúng hội thoại, khung tin đã mở đúng người: chèn", () => {
  assert.equal(insertTargetError("111_1", "111_1", () => true), "");
});

test("bấm 'Chèn tất cả' sau khi Pancake đã sang hội thoại khác: báo ngay, ô soạn không bị đụng tới", async () => {
  const { bindDraftingTabEvents } = await import("../extension/content/drafting/tab.js");
  const els = { "#insertAllBtn": {}, "#insertFeedback": { className: "", textContent: "" } };
  let touched = 0;
  globalThis.document.querySelector = () => (touched++, null); // ô soạn của Pancake
  const root = { querySelector: (s) => els[s] || null, querySelectorAll: () => [] };
  let active = "111_1";
  const session = { form: {}, out: { bubbles: ["Chào em"], conv: "111_1" } };
  bindDraftingTabEvents(root, session, { getActiveId: () => active, reloadConversation() {}, onRender() {} });
  active = "111_2";
  els["#insertAllBtn"].onclick();
  assert.equal(els["#insertFeedback"].textContent, WRONG_CONVERSATION);
  assert.equal(els["#insertFeedback"].className, "error-text");
  assert.equal(touched, 0);
  globalThis.document.querySelector = () => null;
});

test("ô soạn còn chữ khác hay không thấy ô soạn: câu báo tô đỏ; đã điền hay câu đã có sẵn: chữ mờ", async () => {
  const { insertFeedbackTone } = await import("../extension/content/drafting/tab.js");
  const { INSERT_ALREADY_THERE, INSERT_BOX_NOT_EMPTY } = await import("../extension/content/shared/pancake-dom.js");
  assert.equal(insertFeedbackTone(INSERT_BOX_NOT_EMPTY), "error-text");
  assert.equal(insertFeedbackTone("Không thấy ô soạn trên trang"), "error-text");
  assert.equal(insertFeedbackTone(INSERT_ALREADY_THERE), "muted");
  assert.equal(insertFeedbackTone("Đã điền vào ô soạn"), "muted");
});
