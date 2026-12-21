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
  NEW_STUDENT_SHORTCUTS,
  PACKAGE_DAYS,
  PRONOUNS,
} from "../extension/content/sales/templates.js";
import { activationDeadlineIso, addDaysIso, dmyToIso, isoToDmy, parseDmyToIso } from "../extension/content/shared/dates.js";
// 15/12: the extension reads package rules from the server (GET /api/luat-goi); tests load the same shared file.
import { setPackageRules } from "../extension/content/shared/constants.js";
import { goiChoTienIch } from "../lib/luat-goi.mjs";
setPackageRules(goiChoTienIch());

// 15/12 tối thầy: the hand-over messages come from the Pancake quick replies (read only). Made-up quick replies with the
// same shape as the real ones read 15/12 (gtl2 = 3 texts, the 2nd with 1 picture; gtl4 = 1 text with 6 pictures).
const FAKE = {
  gtl1: [{ text: "Mình kiểm tra gmail giả nhé. Khóa học của mình có thời hạn là dd/mm/yyyy - dd/mm/yyyy\r\n\r\n📝 Chính sách BẢO LƯU giả\r\nNếu mình có việc bận thì mình báo thầy.", photos: 0 }],
  gtl2: [
    { text: "Cách học giả: mình xem kĩ lộ trình.", photos: 0 },
    { text: "Tripod giả cho mình.", photos: 1 },
    { text: "Mỗi ngày giả mình tập 20 phút.", photos: 0 },
  ],
  gtl3: [{ text: "Chúng ta bắt đầu từ video BÀI HỌC 1 nhé, mình cứ hỏi thầy.", photos: 0 }],
  gtl4: [{ text: "Dòng nhạc giả mình thích.", photos: 6 }],
  txn: [{ text: "thầy xác nhận ngày xx/xx/xxxx mình gia hạn thêm … tuần học tiếp cùng thầy nha", photos: 0 }],
};

test("15/12 tối: new student = the quick replies /gtl1–/gtl4 in order; only dates, lesson and pronoun filled", () => {
  const messages = listHandoverMessages({ gh: false, goi: "20W", sd: "2026-12-14", bai: 3 }, "2026-12-12", [], FAKE);
  assert.deepEqual(messages.map((message) => message.ma), ["gtl1", "gtl2a", "gtl2", "gtl2b", "gtl2c", "gtl3", "gtl4", "gtl4a"]);
  assert.match(messages[0].t, /thời hạn là 14\/12\/2026 - \d\d\/\d\d\/2027\n\n📝/, "end = start + package days; Pancake line ends normalised");
  assert.deepEqual([messages[2].t, messages[2].anh, messages[6].anh], ["/gtl2", 1, 1]);
  assert.match(messages[5].t, /video BÀI HỌC 3 nhé/);
  assert.equal(messages[1].t, FAKE.gtl2[0].text, "everything else is the quick reply word for word");
  // Sales edits the quick reply ⇒ the message follows, no code change
  const edited = { ...FAKE, gtl2: [{ text: "Câu mới Củ Cải Trắng sửa.", photos: 0 }, ...FAKE.gtl2.slice(1)] };
  assert.equal(messages[3].t, "Tripod giả cho mình.", "a picture's own text follows its picture");
  assert.equal(listHandoverMessages({ gh: false, goi: "12W", sd: "2026-12-14", bai: 3 }, "2026-12-12", [], edited)[1].t, "Câu mới Củ Cải Trắng sửa.");
});

test("15/12 tối: blanks as Sales types them: a sample date, dd/mm/yyyy, xx/xx/xxxx, …", () => {
  for (const line of ["01/01/2027 – 01/06/2027", "dd/mm/yyyy - dd/mm/yyyy", "xx/xx/xxxx đến xx/xx/xxxx", "… - …", "___ - ___"]) {
    const quick = { ...FAKE, gtl1: [{ text: `Khóa học của mình có thời hạn là ${line}`, photos: 0 }] };
    const [first] = listHandoverMessages({ gh: false, goi: "12W", sd: "2026-12-14", bai: 1, het: "05/04/2027" }, "2026-12-12", [], quick);
    assert.ok(!first.tay, line);
    assert.match(first.t, /14\/12\/2026 .{1,4} 05\/04\/2027$/, `${line}: end date from the Hồ sơ app (flow.het)`);
  }
  const lessons = [{ so: 2, ten: "Khoá Fa" }];
  for (const blank of ["BÀI HỌC 1", "BÀI HỌC …", "BÀI HỌC x", "BÀI HỌC"]) {
    const quick = { ...FAKE, gtl3: [{ text: `Chúng ta bắt đầu từ video ${blank} nhé`, photos: 0 }] };
    assert.equal(listHandoverMessages({ gh: false, goi: "12W", sd: "2026-12-14", bai: 2 }, "2026-12-12", lessons, quick)[5].t, "Chúng ta bắt đầu từ video BÀI 2: Khoá Fa nhé", blank);
  }
});

test("13/12: pronoun replaces the first 'mình' of each paragraph; edits win", () => {
  const flow = { gh: false, goi: "20W", sd: "2026-12-14", bai: 2, xung: "chị" };
  const messages = listHandoverMessages(flow, "2026-12-12", [], FAKE);
  assert.match(messages[0].t, /^Chị kiểm tra gmail/);
  assert.match(messages[0].t, /Nếu chị có việc bận thì mình báo/); // second paragraph: its first "mình" too; later ones stay
  assert.equal(applyPronoun("Mình ơi, mình nhé", ""), "Mình ơi, mình nhé");
  const edited = listHandoverMessages({ ...flow, sua: { gtl4a: "tin sửa tay" } }, "2026-12-12", [], FAKE);
  assert.equal(edited[7].t, "tin sửa tay");
  assert.ok(PRONOUNS.includes("chị"));
});

test("15/12 tối: renewal = /txn with today's date and the package weeks", () => {
  const [message, ...rest] = listHandoverMessages({ gh: true, goi: "20W" }, "2026-12-12", [], FAKE);
  assert.equal(rest.length, 0);
  assert.equal(message.ma, "txn");
  assert.equal(message.t, "thầy xác nhận ngày 12/12/2026 mình gia hạn thêm 24 tuần học tiếp cùng thầy nha");
  assert.equal(PACKAGE_DAYS["8W"] / 7, 8);
});

test("15/12 tối: a quick reply the machine cannot read or fill ⇒ no made-up sentence, send it with the quick reply", () => {
  const flow = { gh: false, goi: "12W", sd: "2026-12-14", bai: 1 };
  // nothing read at all (signed out of Pancake…)
  const none = listHandoverMessages(flow, "2026-12-12", [], null, "chưa đọc được phím tắt trên Pancake");
  assert.deepEqual(none.map((m) => [m.ma, m.t, m.tay]), NEW_STUDENT_SHORTCUTS.map((code) => [code, `/${code}`, true]));
  // one quick reply missing
  const { gtl3, ...noGtl3 } = FAKE;
  const missing = listHandoverMessages(flow, "2026-12-12", [], noGtl3).find((m) => m.ma === "gtl3");
  assert.deepEqual([missing.tay, missing.loi], [true, "chưa đọc được phím tắt /gtl3"]);
  // blank not found / not exactly two dates / a Pancake variable the API would send as is
  const cases = [
    ["gtl1", "Khóa học của mình bắt đầu sớm nhé", "chưa nhận ra chỗ điền ngày bắt đầu – hết hạn trong /gtl1"],
    ["gtl1", "Khóa học có thời hạn là dd/mm/yyyy", "chưa nhận ra chỗ điền ngày bắt đầu – hết hạn trong /gtl1"],
    ["gtl3", "Bắt đầu từ video đầu tiên nhé", "chưa nhận ra chỗ điền bài bắt đầu trong /gtl3"],
    ["gtl2", "Chào #{FULL_NAME} nhé", "phím tắt /gtl2 có chỗ #{FULL_NAME} máy không điền được"],
  ];
  for (const [code, text, why] of cases) {
    const entry = listHandoverMessages(flow, "2026-12-12", [], { ...FAKE, [code]: [{ text, photos: 0 }] }).find((m) => m.ma === code);
    assert.deepEqual([entry.tay, entry.t, entry.loi], [true, `/${code}`, why], text);
  }
  // 16/12: no end date (package not chosen) or no lesson ⇒ never a half-filled sentence
  const noPackage = listHandoverMessages({ gh: false, goi: "", sd: "2026-12-14", bai: 0 }, "2026-12-12", [], FAKE);
  assert.deepEqual(noPackage.filter((m) => m.tay).map((m) => [m.ma, m.loi]), [
    ["gtl1", "chưa có ngày bắt đầu hoặc ngày hết hạn để điền vào /gtl1"],
    ["gtl3", "chưa chọn bài bắt đầu để điền vào /gtl3"],
  ]);
  const renewal = listHandoverMessages({ gh: true, goi: "20W" }, "2026-12-12", [], { txn: [{ text: "thầy xác nhận gia hạn nha", photos: 0 }] });
  assert.deepEqual([renewal[0].tay, renewal[0].loi], [true, "chưa nhận ra chỗ điền ngày, số tuần trong /txn"]);
  // the old fixed sentences are gone from the Sales code
  const source = readFileSync(new URL("../extension/content/sales/templates.js", import.meta.url), "utf8");
  assert.ok(!/GTL2_|GTL4_|buildRenewalConfirmation|Trong 6 dòng nhạc|tripod/.test(source));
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
  // Tạo hồ sơ from the quick reply: the reservation paragraph dropped for Tự học, kept word for word for Sửa bài / Đồng hành
  const th = listHandoverMessages({ gh: false, goi: "TH", sd: "2027-01-01", bai: 1 }, "2026-12-31", [{ so: 1, ten: "Bài giả" }], FAKE);
  assert.ok(!/bảo lưu/i.test(th[0].t), "Tạo hồ sơ Tự học ⇒ first message has no reservation paragraph");
  assert.match(th[0].t, /01\/01\/2027 - \d\d\/\d\d\/2027$/);
  for (const code of reservable) {
    const kept = listHandoverMessages({ gh: false, goi: code, sd: "2027-01-01", bai: 1 }, "2026-12-31", [], FAKE);
    assert.ok(kept[0].t.includes("📝 Chính sách BẢO LƯU giả"), code);
  }
});

// The quick replies as BÍ THƯ read them on 15/12 (Page lớn, read only): no blank marks. /gtl1 leaves the dates out after
// "thời hạn là ", /txn has a sample date and "24 tuần", /gtl3 has "BÀI HỌC 1". These are company texts, no customer data.
const REAL_15_12 = {
  txn: [{ text: "thầy xác nhận ngày 04/12/2026 mình gia hạn thêm 24 tuần học tiếp cùng thầy nha, khóa này sẽ ở trạng thái chưa kích hoạt ạ", photos: 0 }],
  gtl1: [{ text: 'Mình kiểm tra gmail để nhận file tài liệu "NHẠC LÝ CƠ BẢN" thầy đã gửi nhé. Khóa học của mình có thời hạn là \n\n📝 Chính sách BẢO LƯU (chỉ áp dụng với học viên đăng ký khoá 20 tuần) ✨\nNếu mình có việc bận không tập đàn được từ 7 ngày trở lên thì có thể báo lại thầy.', photos: 0 }],
  gtl2: [{ text: "Sau đây là chi tiết cách học:\n1. Mình hãy xem thật kĩ File.", photos: 0 }, { text: "Để thuận tiện cho quá trình quay clip trả bài, mình nên mua tripod.", photos: 1 }, { text: "Để có thể nhanh chóng đạt được kết quả kỳ vọng, mình sẽ cần phải dành ra tầm 20 - 30 phút / ngày.", photos: 0 }],
  gtl3: [{ text: "Chúng ta bắt đầu từ video BÀI HỌC 1 nhé. Nếu có bất kỳ vấn đề gì cứ thoải mái nhắn thầy nha.", photos: 0 }],
  gtl4: [{ text: "Trong 6 dòng nhạc sau đây, mình chọn giúp thầy một dòng nhạc mà mình yêu thích nhất nhé:\n\n1- TRỊNH CÔNG SƠN", photos: 6 }],
};
test("15/12 tối: the real quick replies as they are today are filled without any blank mark", () => {
  const lessons = [{ so: 2, ten: "Khoá Fa" }];
  const messages = listHandoverMessages({ gh: false, goi: "20W", sd: "2026-12-20", bai: 2, xung: "chị", het: "09/05/2027" }, "2026-12-15", lessons, REAL_15_12);
  assert.equal(messages.filter((m) => m.tay).length, 0);
  assert.match(messages[0].t, /^Chị kiểm tra gmail .* có thời hạn là 20\/12\/2026 – 09\/05\/2027\n\n📝 Chính sách BẢO LƯU/);
  assert.equal(messages.find((m) => m.ma === "gtl3").t, "Chúng ta bắt đầu từ video BÀI 2: Khoá Fa nhé. Nếu có bất kỳ vấn đề gì cứ thoải mái nhắn thầy nha.");
  assert.deepEqual(messages.filter((m) => m.anh).map((m) => m.ma), ["gtl2", "gtl4"]);
  const [renewal] = listHandoverMessages({ gh: true, goi: "12W", xung: "anh" }, "2026-12-15", [], REAL_15_12);
  assert.equal(renewal.t, `thầy xác nhận ngày 15/12/2026 anh gia hạn thêm ${PACKAGE_DAYS["12W"] / 7} tuần học tiếp cùng thầy nha, khóa này sẽ ở trạng thái chưa kích hoạt ạ`); // weeks from the package rules
  const th = listHandoverMessages({ gh: false, goi: "TH", sd: "2026-12-20", bai: 1 }, "2026-12-15", [], REAL_15_12);
  assert.ok(!/bảo lưu/i.test(th[0].t), "Tự học: no reservation paragraph");
  // a date already typed twice on the line (someone pasted a sample range) is replaced too; one date alone is not trusted
  const typed = { ...REAL_15_12, gtl1: [{ text: "Khóa học của mình có thời hạn là 01/01/2027 - 01/06/2027", photos: 0 }] };
  assert.match(listHandoverMessages({ gh: false, goi: "20W", sd: "2026-12-20", bai: 1, het: "09/05/2027" }, "2026-12-15", [], typed)[0].t, /20\/12\/2026 - 09\/05\/2027$/);
  const one = { ...REAL_15_12, gtl1: [{ text: "Khóa học của mình có thời hạn là 01/01/2027", photos: 0 }] };
  assert.equal(listHandoverMessages({ gh: false, goi: "20W", sd: "2026-12-20", bai: 1 }, "2026-12-15", [], one)[0].tay, true);
});
