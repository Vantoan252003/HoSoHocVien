// 13/12 thầy: xưng hô chỉ có một nguồn là chữ lưu trong hồ sơ. Dữ liệu giả.
import { test } from "node:test";
import assert from "node:assert/strict";
import { getPronounKind, getStudentPronoun, isCalledByPronoun, isPronounFromProfile } from "../extension/content/shared/student-pronoun.js";

test("chữ trong hồ sơ thắng máy đoán và không bị cắt cụt", () => {
  const saved = { xung_ho: { cap: "chị Liên – thầy", goi: "chị Liên", tuHoSo: true } };
  assert.equal(getStudentPronoun(saved), "chị Liên");
  assert.equal(getPronounKind(saved), "chị"); // theo luật nháp của "chị"
  assert.equal(isPronounFromProfile(saved), true);
});

test("hồ sơ trống ⇒ vẫn đọc chữ máy đoán như cũ", () => {
  const guessed = { xung_ho: { cap: "chị – thầy", tep: "Nữ già" } };
  assert.equal(getStudentPronoun(guessed), "chị");
  assert.equal(isPronounFromProfile(guessed), false);
  assert.equal(getStudentPronoun({}), "");
});

test("kiểm nháp: tên riêng, hai chữ, chữ có dấu chấm", () => {
  assert.equal(isCalledByPronoun("bom tập chậm lại nha", "Bom"), true);
  assert.equal(isCalledByPronoun("em tập chậm lại nha", "Bom"), false);
  assert.equal(isCalledByPronoun("thầy chào sư cô ạ", "sư cô"), true);
  assert.equal(isCalledByPronoun("thầy chào srx", "Sr."), false);
  assert.equal(isCalledByPronoun("e xem clip nhé", "em"), true);
});
