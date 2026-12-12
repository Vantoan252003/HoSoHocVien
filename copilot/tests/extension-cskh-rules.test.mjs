// CSKH homework-reminder rules and quick-reply text edits merged from Trợ lý 0.5.25 (12/12). Fake rows only.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  describeNewMessages,
  findNextDue,
  getReminderLabel,
  getRunGroup,
  highlightRanges,
  needsReview,
} from "../extension/content/cskh/reminder-rules.js";
import { adjustHonorific, applyStepEdits, getStepLabel, getStepText, stepNeedsEdits } from "../extension/content/cskh/quick-reply-text.js";

const row = (conv, fields = {}) => ({ conv, nhom: "nay", dh: [], gianGC: [], gian: null, don: null, ...fields });

test("run groups split review / today / overdue / piled-up / spaced", () => {
  const rows = [
    row("1_1"),
    row("1_2", { dh: [{ ma: "om" }] }),
    row("1_3", { nhom: "ton", tre: 3 }),
    row("1_4", { nhom: "ton", don: { han: "01/12" } }),
    row("1_5", { gian: { gn: "nay" } }),
    row("1_6", { gian: { gn: "ton", tre: 2 } }),
    row("1_7", { nhom: "ton", gianGC: ["giãn"] }),
    row("1_8", { dh: [{ ma: "nhac_lien" }] }),
    row("1_9", { nhom: "da" }),
  ];
  const ids = (key) => getRunGroup(rows, key).map((item) => item.conv);
  assert.deepEqual(ids("xem"), ["1_2", "1_7"]);
  assert.deepEqual(ids("nay"), ["1_1", "1_8"]);
  assert.deepEqual(ids("ton"), ["1_3"]);
  assert.deepEqual(ids("don"), ["1_4"]);
  assert.deepEqual(ids("gian"), ["1_6", "1_5"]);
  assert.deepEqual(ids("other"), []);
  assert.equal(needsReview(row("x", { nhom: "da", dh: [{ ma: "om" }] })), false);
});

test("status labels", () => {
  assert.deepEqual(getReminderLabel(row("a", { nhom: "ton", tre: 4 })), ["Tồn 4 ngày", "tt-bad"]);
  assert.deepEqual(getReminderLabel(row("a", { nhom: "ton", don: { han: "02/12" } })), ["Dồn · hạn 02/12", "tt-mute"]);
  assert.deepEqual(getReminderLabel(row("a", { gian: { gn: "ton", tre: 2 } })), ["Giãn · tồn 2 ngày", "tt-bad"]);
  assert.deepEqual(getReminderLabel(row("a", { gian: { gn: "cho" } })), ["Giãn · chờ cuối tuần", "tt-mute"]);
  assert.deepEqual(getReminderLabel(row("a", { nhom: "khong", gian: { gn: "nay" }, khoa: { loai: "tam" } })), ["Tạm ngưng", "tt-warn"]);
  assert.deepEqual(getReminderLabel(row("a", { nhom: "khong" })), ["Ngưng nhắc", "tt-bad"]);
});

test("next due person wraps around and keeps Giãn separate", () => {
  const rows = [row("1_1"), row("1_2", { nhom: "da" }), row("1_3", { gian: { gn: "nay" } }), row("1_4", { nhom: "ton" })];
  assert.equal(findNextDue(rows, rows[3]).conv, "1_1");
  assert.equal(findNextDue(rows, rows[0]).conv, "1_4");
  assert.equal(findNextDue(rows, rows[2]), undefined);
});

test("highlight escapes text and marks ranges", () => {
  assert.equal(highlightRanges("a <b> c", [[2, 5]]), "a <mark>&lt;b&gt;</mark> c");
  assert.equal(highlightRanges("abc", [[1, 2], [0, 2]]), "<mark>ab</mark>c");
  assert.equal(describeNewMessages({ bai: 1, hv: 3, nv: 0 }), "1 bài/ảnh của học viên, 2 tin học viên nhắn");
});

test("quick-reply edits: honorific, find/replace, keep first paragraph", () => {
  assert.equal(adjustHonorific("Em ơi, em gửi bài nhé. anh/chị/em nhớ nha", "chị"), "Chị ơi, chị gửi bài nhé. Chị nhớ nha");
  assert.equal(adjustHonorific("Mem em-em", "anh"), "Mem anh-anh");
  const step = { sua: ["__/__", "15/12"], doan: "Đoạn mới.", xung: "anh" };
  assert.ok(stepNeedsEdits(step));
  assert.equal(applyStepEdits("Hạn em là __/__.\n\nĐoạn cũ em.", step), "Hạn anh là 15/12.\n\nĐoạn mới.");
  assert.equal(getStepText({ t: "abc" }), "abc");
  assert.equal(getStepText({ sc: "nt12" }), null);
  assert.match(getStepText({ mau: "gtl3", bai: 2 }), /BÀI HỌC 2 /);
  assert.equal(getStepLabel({ sc: "nt12" }), "/nt12");
  assert.equal(getStepLabel({}), "câu nhắc");
});
