// Sales hand-over texts merged from Trợ lý 0.5.25 (12/12). No real student data.
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyPronoun,
  buildWelcomeMessage,
  detectHandoverKind,
  EMAIL_PATTERN,
  listHandoverMessages,
  PACKAGE_DAYS,
  PRONOUNS,
} from "../extension/content/sales/templates.js";
import { activationDeadlineIso, addDaysIso, dmyToIso, isoToDmy, parseDmyToIso } from "../extension/content/shared/dates.js";
// 15/12: the extension reads package rules from the server (GET /api/luat-goi); tests load the same shared file.
import { setPackageRules } from "../extension/content/shared/constants.js";
import { goiChoTienIch } from "../lib/luat-goi.mjs";
setPackageRules(goiChoTienIch());

test("new student: eight ordered messages (13/12 real quick replies), end date = start + package days", () => {
  const messages = listHandoverMessages({ gh: false, goi: "12W", sd: "2026-12-14", bai: 3 }, "2026-12-12");
  assert.deepEqual(
    messages.map((message) => message.ma),
    ["gtl1", "gtl2a", "gtl2", "gtl2c", "gtl2d", "gtl3", "gtl4", "gtl4b"],
  );
  assert.match(messages[0].t, /14\/12\/2026 – 22\/03\/2027/);
  assert.equal(messages[2].t, "/gtl2");
  assert.equal(messages[2].anh, 1);
  assert.equal(messages[6].anh, 1);
  assert.match(messages[5].t, /video BÀI HỌC 3 /);
});

test("13/12: start lesson named from the curriculum; pronoun replaces the first 'mình' of each paragraph; edits win", () => {
  const lessons = [{ so: 2, ten: "Khoá Fa" }];
  // 15/12: a package with reservation, so the welcome has its second (reservation) paragraph
  const flow = { gh: false, goi: "20W", sd: "2026-12-14", bai: 2, xung: "chị" };
  const messages = listHandoverMessages(flow, "2026-12-12", lessons);
  assert.match(messages[5].t, /video BÀI 2: Khoá Fa nhé/);
  assert.match(messages[0].t, /^Chị kiểm tra gmail/);
  assert.match(messages[0].t, /Nếu chị có việc bận/); // second paragraph: its first "mình" too
  assert.match(messages[0].t, /cho mình để tránh/); // later ones stay "mình"
  assert.equal(applyPronoun("Mình ơi, mình nhé", ""), "Mình ơi, mình nhé");
  const edited = listHandoverMessages({ ...flow, sua: { gtl4b: "tin sửa tay" } }, "2026-12-12", lessons);
  assert.equal(edited[7].t, "tin sửa tay");
  assert.ok(PRONOUNS.includes("chị"));
});

test("13/12: welcome message uses the end date the Hồ sơ app computed (flow.het) when there is one", () => {
  const [first] = listHandoverMessages({ gh: false, goi: "12W", sd: "2026-12-14", bai: 1, het: "05/04/2027" }, "2026-12-12");
  assert.match(first.t, /14\/12\/2026 – 05\/04\/2027/);
});

test("renewal: one confirmation dated today with the package weeks", () => {
  const [message] = listHandoverMessages({ gh: true, goi: "20W" }, "2026-12-12");
  assert.equal(message.ma, "txn");
  assert.match(message.t, /ngày 12\/12\/2026 mình gia hạn thêm 24 tuần/);
  assert.equal(PACKAGE_DAYS["8W"] / 7, 8);
});

test("hand-over kind needs an unsent bank transfer; renewal needs renewal talk", () => {
  assert.equal(detectHandoverKind({}, null), null);
  assert.equal(detectHandoverKind({ ck: { daGui: true } }, null), null);
  assert.equal(detectHandoverKind({ ck: {} }, null), "moi");
  assert.equal(detectHandoverKind({ ck: {} }, { ma: "Z00001" }), null);
  assert.equal(detectHandoverKind({ ck: {}, ghTin: true }, { ma: "Z00001" }), "gh");
});

test("date helpers", () => {
  assert.equal(addDaysIso("2026-12-30", 3), "2027-01-02");
  assert.equal(isoToDmy("2026-03-07"), "07/03/2026");
  assert.equal(parseDmyToIso("7/3/2026"), "2026-03-07");
  assert.equal(parseDmyToIso("7/3"), null);
  assert.equal(dmyToIso("07/03/2026"), "2026-03-07");
  assert.equal(activationDeadlineIso("2026-08-31"), "2027-02-28");
  assert.equal(activationDeadlineIso("2026-01-15"), "2026-07-15");
  assert.equal(activationDeadlineIso("2026-07-31"), "2027-01-31");
  assert.ok(EMAIL_PATTERN.test("hoc.vien@example.com"));
  assert.ok(!EMAIL_PATTERN.test("hoc vien@example"));
});

// 12/12: package rules moved to copilot/data/luat-goi.json. The extension keeps a copy; it must stay equal.
test("package days match the shared package rules (luat-goi.json)", () => {
  assert.equal(PACKAGE_DAYS["20W"], 168); // 15/12: every package of the shared rules (DH, TH too), none written here
  const shared = new URL("../data/luat-goi.json", import.meta.url);
  if (!existsSync(shared)) return; // file lives in the running copilot repo; this repo has no copy yet
  const rules = JSON.parse(readFileSync(shared, "utf8")).goi;
  assert.deepEqual(
    PACKAGE_DAYS,
    Object.fromEntries(Object.entries(rules).map(([code, item]) => [code, item.ngay + item.fp])),
  );
});

test("13/12 21:34 thầy: Sách chọn nhiều mục, lưu nối bằng ' + ', tự cộng giá khi đủ giá", async () => {
  const { bookList, toggleBook, bookPriceTotal } = await import("../extension/content/sales/templates.js");
  const catalog = ["Sách A", "Sách B", "Flashcards"];
  let v = toggleBook("", "Flashcards", catalog);
  v = toggleBook(v, "Sách A", catalog);
  assert.equal(v, "Sách A + Flashcards"); // theo thứ tự danh mục
  assert.equal(toggleBook(v, "Sách A", catalog), "Flashcards"); // bấm lần nữa để bỏ
  assert.equal(toggleBook("Sách cũ", "Sách B", catalog), "Sách B + Sách cũ"); // sách ngoài danh mục giữ lại
  assert.deepEqual(bookList("Không"), []);
  assert.equal(bookPriceTotal(v, { "Sách A": 150000, Flashcards: 0 }), 150000);
  assert.equal(bookPriceTotal(v, { "Sách A": 150000 }), null); // thiếu giá ⇒ giữ số đang gõ
});

test("13/12 tối thầy chốt: trình đơn xưng hô đúng mục, đúng thứ tự; mục khác gõ tay tối đa 20 chữ", async () => {
  const { isPronounInvalid, normalizePronoun } = await import("../extension/content/sales/templates.js");
  assert.deepEqual(PRONOUNS, ["cô", "chú", "anh", "chị", "em", "bạn", "bác", "con", "sr", "cha"]);
  for (const ok of ["Bom", "sư cô", "chị Liên", "Sr"]) assert.equal(isPronounInvalid(ok), false, ok);
  for (const bad of ["1", "anh/chị", "<b>", "a".repeat(21)]) assert.equal(isPronounInvalid(bad), true, bad);
  assert.equal(normalizePronoun("  Sư   cô "), "sư cô");
  assert.deepEqual(["Chị", "Bom", "Sr"].map(normalizePronoun), ["chị", "Bom", "Sr"]);
  assert.equal(applyPronoun("Mình kiểm tra gmail nhé", "Bom"), "Bom kiểm tra gmail nhé");
});

test("13/12 tối: danh sách xưng hô ở tiện ích khớp máy chủ", () => {
  const source = readFileSync(new URL("../server/ho-so-tu-pancake.mjs", import.meta.url), "utf8");
  assert.deepEqual(PRONOUNS, JSON.parse(/DS_XUNG = (\[.*?\]);/.exec(source)[1]));
});

// 15/12 thầy chốt ("Theo đề nghị"): reservation paragraph by the package's own flag; Tự học gets none.
test("15/12: welcome message shows the new reservation sentence only for a package that allows reservation", () => {
  const sentence = "📝 Chính sách BẢO LƯU (áp dụng với khoá Sửa bài và Đồng hành) ✨";
  const reservable = Object.keys(PACKAGE_DAYS).filter((code) => goiChoTienIch().goi[code].bl);
  const notReservable = Object.keys(PACKAGE_DAYS).filter((code) => !goiChoTienIch().goi[code].bl);
  assert.ok(reservable.includes("DH") && notReservable.includes("TH"), "shared rules: DH allows reservation, TH does not");
  for (const code of reservable) assert.ok(buildWelcomeMessage("01/01/2027", "18/06/2027", code).includes(sentence), code);
  for (const code of notReservable) {
    const text = buildWelcomeMessage("01/01/2027", "18/06/2027", code);
    assert.ok(!/BẢO LƯU|bảo lưu/.test(text), code);
    assert.ok(text.endsWith("01/01/2027 – 18/06/2027"), code);
  }
  assert.ok(!buildWelcomeMessage("01/01/2027", "18/06/2027", "20W").includes("20 tuần"), "old wording gone");
  assert.ok(buildWelcomeMessage("01/01/2027", "18/06/2027").includes(sentence), "no package (CSKH quick reply) ⇒ kept");
  const th = listHandoverMessages({ gh: false, goi: "TH", sd: "2027-01-01", bai: 1 }, "2026-12-31", [{ so: 1, ten: "Bài giả" }]);
  assert.ok(!th[0].t.includes("BẢO LƯU"), "Tạo hồ sơ Tự học ⇒ first message has no reservation paragraph");
});
