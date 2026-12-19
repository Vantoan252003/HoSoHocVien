// CSKH homework-reminder rules and quick-reply text edits merged from Trợ lý 0.5.25 (12/12). Fake rows only.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  describeNewMessages,
  findNextDue,
  getReminderLabel,
  getRunGroup,
  getShortcut,
  highlightRanges,
  needsReview,
  pronounToApply,
  seriesForRow,
  stepOnLadder,
} from "../extension/content/cskh/reminder-rules.js";
import { fillAndRewriteShortcut } from "../extension/content/cskh/quick-reply-fill.js";
import { fillReminderTemplate } from "../extension/content/cskh/reminder-fill.js";
import { adjustHonorific, applyStepEdits, describeManualEdits, getStepLabel, getStepText, stepNeedsEdits } from "../extension/content/cskh/quick-reply-text.js";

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

test("13/12: reminder text follows the pronoun saved in the profile, custom words included", () => {
  const row = { xungHS: "Bom", cau: { s: "nt", i: 3 } };
  assert.equal(pronounToApply(row, "nt"), "Bom");
  assert.equal(pronounToApply(row, "ng"), ""); // a series picked by hand that says "chị" is left as written
  assert.equal(pronounToApply({ xungHS: null }, "nt"), "");
  assert.equal(pronounToApply({ xungHS: "em" }, "nat"), "");
  assert.equal(seriesForRow(row, "ng"), "nt");
  assert.equal(seriesForRow(row, "nat"), "nat");
  assert.equal(seriesForRow({ xungHS: null, cau: { s: "nt" } }, "ng"), "ng");
  assert.equal(seriesForRow({ xungHS: "chị", cau: { s: "ng" } }, "ng"), "ng");
  assert.equal(adjustHonorific("Hi em! Em ơi, bài của em đâu?\nEm nhớ nha", "Bom"), "Hi Bom! Bom ơi, bài của Bom đâu?\nBom nhớ nha");
  assert.equal(adjustHonorific("Em ơi, em gửi bài nhé", "sr"), "Sr ơi, sr gửi bài nhé");
  assert.equal(adjustHonorific("anh/chị/em ơi, chào anh/chị/em", "cô"), "Cô ơi, chào cô");
  assert.equal(adjustHonorific("Chào em, anh/chị/em nhé", "bé Em"), "Chào bé Em, bé Em nhé");
  assert.equal(adjustHonorific("Các em, những em, trẻ em và em bé. Nhưng em thì học nhé", "cha"), "Các em, những em, trẻ em và em bé. Nhưng cha thì học nhé");
});

// Fake composer: Pancake shows `texts[k]` at the k-th wait; what we write stays unless `redraw` puts the old text back.
function fakePage({ texts = [], mau = true, loi, leaveAt = Infinity, redraw = 0 } = {}) {
  const page = { value: "/nt1", waits: 0, writes: 0 };
  return Object.assign(page, {
    fill: async () => (loi ? { loi } : { mau }),
    isRightFrame: () => page.waits < leaveAt,
    read: () => page.value,
    write: (conv, text) => {
      page.writes++;
      page.old = page.value;
      page.value = text;
    },
    wait: async () => {
      page.waits++;
      if (texts[page.waits] !== undefined) page.value = texts[page.waits];
      else if (page.writes && page.writes <= redraw && page.old) [page.value, page.old] = [page.old, ""];
    },
  });
}

test("14/12: a sentence whose pronoun was not switched is an error, never 'filled'", async () => {
  const row = { conv: "c1", xungHS: "Bom" };
  const work = { s: "nt", i: 1 };
  const run = async (options, r = row, w = work) => {
    const page = fakePage(options);
    return { result: await fillReminderTemplate(r, w, page), page };
  };

  let { result, page } = await run({ texts: { 1: "Hi em! Em ơi" } });
  assert.deepEqual([result, page.value], [{ mau: true }, "Hi Bom! Bom ơi"]);
  // slow network: the text shows after 6 s (the old limit was 3 s)
  ({ result, page } = await run({ texts: { 30: "Hi em!" } }));
  assert.deepEqual([result, page.value], [{ mau: true }, "Hi Bom!"]);
  // Pancake redraws its own text once ⇒ switched again
  ({ result, page } = await run({ texts: { 1: "Hi em!" }, redraw: 1 }));
  assert.deepEqual([result.loi, page.value, page.writes], [undefined, "Hi Bom!", 2]);

  // never shown · redraw always wins · shortcut list missing · conversation changed ⇒ a clear message with the right word
  for (const options of [{}, { texts: { 1: "Hi em!" }, redraw: 999 }, { mau: false }, { leaveAt: 2 }]) {
    ({ result, page } = await run(options));
    assert.match(result.loi, /đổi “em” thành “Bom” trước khi gửi/, JSON.stringify(options));
    assert.doesNotMatch(result.loi, /^Đã/); // "Đã…" messages are drawn muted
    assert.equal(result.mau, undefined);
  }
  assert.equal(page.writes, 0); // conversation changed ⇒ nothing written into the other person's composer

  // nothing to switch ⇒ exactly the old flow, no waiting
  for (const r of [{ conv: "c1", xungHS: null }, { conv: "c1", xungHS: "em" }, { conv: "c1" }]) {
    ({ result, page } = await run({ mau: false }, r));
    assert.deepEqual([result, page.waits], [{ mau: false }, 0]);
  }
  ({ result } = await run({}, { conv: "c1", xungHS: "chị" }, { s: "ng", i: 1 }));
  assert.deepEqual(result, { mau: true });
  ({ result } = await run({ loi: "Ô soạn đang có chữ." }));
  assert.equal(result.loi, "Ô soạn đang có chữ.");
});

test("14/12 Việc hôm nay: text that could not be rewritten is reported, with what to change by hand", async () => {
  const step = { sc: "nhac2A", xung: "chị", sua: ["từ ngày \n", "từ ngày 23/11/2026.\n"], doan: "Đoạn riêng." };
  const saved = "Hi anh/chị/em! Bảo lưu từ ngày \n hôm nay.\n\nĐoạn cũ của em.";
  const run = async (options) => {
    const page = fakePage(options);
    page.value = "/nhac2A";
    return { result: await fillAndRewriteShortcut(step.sc, "c1", (text) => applyStepEdits(text, step), page), page };
  };
  let { result, page } = await run({ texts: { 30: saved } }); // 6 s: the old code looked once after 0.45 s
  assert.deepEqual([result, page.value], [{ mau: true }, "Hi chị! Bảo lưu từ ngày 23/11/2026.\n hôm nay.\n\nĐoạn riêng."]);
  for (const options of [{}, { mau: false }, { leaveAt: 2 }, { texts: { 1: saved }, redraw: 999 }]) {
    ({ result } = await run(options));
    assert.ok(result.chuaDoi && !result.mau && !result.loi, JSON.stringify(options));
  }
  assert.deepEqual((await run({ loi: "Ô soạn đang có chữ." })).result, { loi: "Ô soạn đang có chữ." });

  const byHand = describeManualEdits(step);
  for (const part of ["thành “chị”", "thành “từ ngày 23/11/2026.”", "“Đoạn riêng.”"]) assert.ok(byHand.includes(part), part);
  assert.equal(describeManualEdits({ xung: "em" }), "Trước khi gửi nhớ đổi “anh/chị/em” thành “em”.");
});

test("14/12: reminder ladder /new → nt1 → /group → nt2 … nt34 → nt2 (19/12), both directions", () => {
  const walk = (sentence, direction, steps) => {
    const seen = [];
    for (let step = 0; step < steps; step++) {
      sentence = { ...sentence, ...stepOnLadder(sentence, direction) };
      seen.push(getShortcut(sentence));
    }
    return seen;
  };
  assert.deepEqual(walk({ s: "ng", i: 1, k: "new" }, 1, 4), ["ng1", "group", "ng2", "ng3"]);
  assert.deepEqual(walk({ s: "nt", i: 2, k: "" }, -1, 4), ["group", "nt1", "new", "nt34"]);
  assert.deepEqual(walk({ s: "nt", i: 33, k: "" }, 1, 3), ["nt34", "nt2", "nt3"]); // 19/12 thầy duyệt: after 34 comes 2
  assert.deepEqual(walk({ s: "nt", i: 35, k: "" }, 1, 1), ["nt2"]); // an old run at 35 also goes back to 2
  assert.equal(getShortcut({ s: "nt", i: 5 }), "nt5"); // a run chosen on an older web page has no k
});

test("14/12: /new and /group fill the shared shortcut and still follow the saved pronoun, whatever the series", async () => {
  const filled = [];
  const fill = async (shortcut) => (filled.push(shortcut), { mau: true });
  const fake = fakePage({ texts: { 1: "Mình xem được bài chưa, em cần gì cứ nhắn nha" } });
  fake.fill = fill;
  assert.deepEqual(await fillReminderTemplate({ conv: "c1", xungHS: "chị" }, { s: "ng", i: 1, k: "new" }, fake), { mau: true });
  assert.equal(fake.value, "Mình xem được bài chưa, chị cần gì cứ nhắn nha");
  // a text without "em" stays exactly as saved on Pancake
  const plain = fakePage({ texts: { 1: "Hiện thầy có một group học tập" } });
  plain.fill = fill;
  assert.deepEqual(await fillReminderTemplate({ conv: "c1", xungHS: "Bom" }, { s: "nt", i: 1, k: "group" }, plain), { mau: true });
  assert.equal(plain.value, "Hiện thầy có một group học tập");
  assert.deepEqual(filled, ["new", "group"]);
});

test("15/12 thầy: tin chào CSKH điền có đoạn bảo lưu theo gói — Đồng hành có, Tự học không", async () => {
  const fs = await import("node:fs");
  const { setPackageRules } = await import("../extension/content/shared/constants.js");
  assert.ok(setPackageRules(JSON.parse(fs.readFileSync(new URL("../data/luat-goi.json", import.meta.url), "utf8"))));
  const step = { mau: "gtl1", bd: "15/12/2026", kt: "01/06/2027" };
  const BL = /Chính sách BẢO LƯU \(áp dụng với khoá Sửa bài và Đồng hành\)/;
  assert.match(getStepText(step, "DH"), BL);
  assert.match(getStepText(step, "20W"), BL);
  assert.doesNotMatch(getStepText(step, "TH"), /BẢO LƯU/);
  assert.match(getStepText(step, "TH"), /thời hạn là 15\/12\/2026 – 01\/06\/2027$/);
  // Việc hôm nay truyền gói của khoá đang xét
  const src = fs.readFileSync(new URL("../extension/content/cskh/daily-tasks.js", import.meta.url), "utf8");
  assert.match(src, /getStepText\(step, task\.goi\)/);
});
