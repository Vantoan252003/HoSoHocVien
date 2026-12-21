import fs from "node:fs";
// 14/12 thầy: "Tạo hồ sơ" on the main page works like a Google form (empty required field ⇒ red + reminder);
// books = compact multi-choice drop-down with ticks and no helper text. No real customer data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { applySavedPronoun, applySlip, choiceText, createCatalog, createHandoverFlow, shortcutState, loadHandoverShortcuts, manualShortcuts, createProfile, listCreateNotices, createNotices, keepCreatedFlow, resetSalesState, applySendResult, acceptUnsureSending, confirmNoteOnPancake, flowMessages, getSalesState, cancelCreateCountdown, startCreateCountdown, CATALOG_MAX_AGE_MS, onMainPage, tagNewProfile, displayDate, formatMoney, formatMoneyInput, parseMoney, formatVnTime, dropSlip, dropStaleChoice, loadCreateCatalog, missingFields, pickChoice, pronounReminder, saleChoices } from "../extension/content/sales/handover-flow.js";
import { applyCombo, initialForm, renderBookChoices, renderSaleChoices } from "../extension/content/sales/closing-slip.js";
import { pronounDiffersFromProfile, renderPronounField } from "../extension/content/sales/form-fields.js";
// 15/12: the extension reads package rules from the server (GET /api/luat-goi); tests load the same shared file.
import { setPackageRules } from "../extension/content/shared/constants.js";
import { goiChoTienIch } from "../lib/luat-goi.mjs";
setPackageRules(goiChoTienIch());

const FULL = { gh: false, gmail: "khach.gia@example.com", goi: "20W", sd: "2026-12-15", bai: 1, xung: "chị", xungTu: "", tien: "3,060,000 đ", nh: "ACB GIẢ" };

test("a complete form has nothing missing; an empty one lists every required field in form order", () => {
  assert.deepEqual(missingFields(FULL), {});
  assert.deepEqual(Object.keys(missingFields({})), ["gmail", "goi", "batDau", "bai", "xung", "tien", "nhan"]);
});

test("each field has its own reminder", () => {
  const one = (change) => missingFields({ ...FULL, ...change });
  assert.deepEqual(one({ gmail: "khach" }), { gmail: "Gmail chưa đúng dạng" });
  assert.deepEqual(one({ bai: null }), { bai: "Chưa chọn bài bắt đầu" });
  assert.deepEqual(one({ xungTu: "tin nhắn" }), { xung: "Bấm “đúng” hoặc chọn lại" });
  assert.deepEqual(one({ tien: "" }), { tien: "Chưa điền thành tiền" });
  assert.deepEqual(one({ nh: "KHÁC", nhKhac: " " }), { nhan: "Ghi rõ nơi nhận tiền" });
  assert.deepEqual(one({ sdGo: "" }), { batDau: "Chưa điền ngày bắt đầu" });
  assert.deepEqual(one({ sdGo: "31/02/2026" }), { batDau: "Ngày gõ kiểu 30/11/2026" });
});

test("renewal needs no start date or lesson; not activated yet needs no pronoun either", () => {
  assert.deepEqual(missingFields({ ...FULL, gh: true, sd: "", bai: null }), {});
  assert.deepEqual(missingFields({ ...FULL, chuaKH: true, sd: "", bai: null, xung: "" }), {});
});

test("book drop-down: closed shows only the chosen names, no helper text", () => {
  createCatalog.books = ["Sách A", "Sách B"];
  assert.match(renderBookChoices("x", ""), /— chọn —/);
  const html = renderBookChoices("x", "Sách A + Sách B");
  assert.match(html, />Sách A, Sách B<\/button>/);
  assert.doesNotMatch(html, /muted|book-menu-list/);
});

test("14/12: the slip's Gmail replaces the one guessed from old messages, but never one the person typed", () => {
  const slip = { id: "p1", nguon: "Page nhỏ", phieu: { gmail: "moi@example.com", thanhTien: 3060000, nganHang: "ACB GIẢ" } };
  const flow = { gmail: "cu@example.com" };
  applySlip(flow, slip, "Sales chọn");
  assert.equal(flow.gmail, "moi@example.com");
  dropSlip(flow); // "không phải khách này" ⇒ nothing of that slip stays
  assert.equal(flow.gmail, "cu@example.com");
  assert.equal(flow.tien, "");
  assert.equal(flow.nh, "");
  const typed = { gmail: "tu.go@example.com", gmailNguoi: true };
  applySlip(typed, slip, "Sales chọn");
  assert.equal(typed.gmail, "tu.go@example.com");
  dropSlip(typed);
  assert.equal(typed.gmail, "tu.go@example.com");
});

test("14/12 GỘP: dropping a wrong slip gives the package back and forgets the check made for that slip", () => {
  const slip = { id: "p1", phieu: { gmail: "moi@example.com", goi: "8W" } };
  const flow = { gmail: "cu@example.com", goi: "20W", prevId: 5, kiemLan: 1 };
  applySlip(flow, slip, "Sales chọn");
  assert.equal(flow.goi, "8W");
  Object.assign(flow, { kq: { ma: "A09999" }, kqDang: true, canhBaoTao: ["x"], canhBaoDaDongY: ["x"] });
  const round = flow.kiemLan;
  dropSlip(flow);
  assert.equal(flow.goi, "20W");
  assert.deepEqual([flow.kq, flow.kqDang, flow.canhBaoTao, flow.canhBaoDaDongY], [null, false, null, null]);
  assert.ok(flow.kiemLan > round, "an answer still on its way is ignored");
  assert.equal(flow.prevId, 5, "the previous course belongs to the conversation, not to the slip");

  applySlip(flow, slip, "Sales chọn");
  Object.assign(flow, { goi: "12W", goiNguoi: true }); // the person picked another package
  dropSlip(flow);
  assert.equal(flow.goi, "12W");
});

test("14/12 thầy: a combo set by the manager fills package, fee, books and book money; no price lives in the extension", () => {
  createCatalog.combos = [{ ten: "Combo giả", goi: "12W", hocPhi: 2300000, tienSach: 50000, sach: ["Sách A", "Sách B"] }];
  const form = { goi: "20W", hocPhi: "", sach: "", tienSach: "" };
  applyCombo(form, "Combo giả");
  assert.deepEqual(form, { goi: "12W", mon: null, monTen: "", hocPhi: "2.300.000đ", hpTuTin: false, sach: "Sách A + Sách B", tienSach: "50.000đ", combo: "Combo giả" });
  applyCombo(form, "");
  assert.deepEqual([form.combo, form.goi, form.hocPhi], ["", "12W", "2.300.000đ"]);
  createCatalog.combos = [];
});

test("14/12 BÍ THƯ: price list not readable ⇒ no old price and no old books kept, Sales types the book name", async () => {
  const before = { ...createCatalog };
  Object.assign(createCatalog, { books: ["Sách A"], prices: { goi: { "20W": 3000 }, sach: {} }, combos: [{ ten: "C" }], priceListMissing: false });
  globalThis.chrome = { runtime: { sendMessage: (message, done) => done({ loi: "mất kết nối" }) }, storage: { local: { get: async () => ({}) } } };
  await loadCreateCatalog({ fresh: true }).catch(() => {});
  assert.deepEqual([createCatalog.books, createCatalog.prices, createCatalog.combos, createCatalog.priceListMissing], [[], null, [], true]);
  assert.match(renderBookChoices("slipBookMenu", "Sách gõ tay"), /<input id="slipBookMenuText" value="Sách gõ tay"/);
  delete globalThis.chrome;
  Object.assign(createCatalog, before);
});

test("14/12 12:37 thầy: the slip has a pronoun field; a guess must be confirmed, an old slip without one gets the guess when edited", () => {
  const guess = { xungHo: { x: "chị", tu: "giới tính" } };
  const form = initialForm({ deXuat: guess, dauChot: true });
  assert.equal(form.xung, "chị");
  assert.match(pronounReminder(form), /Bấm “đúng” hoặc chọn lại/);
  assert.match(renderPronounField(form), /đoán từ giới tính · <button class="link-btn" id="pronounOkBtn">đúng/);
  assert.equal(pronounReminder(initialForm({ deXuat: {} })), "Chưa chọn xưng hô");
  assert.equal(pronounReminder({ ...form, xung: "Bom", xungTu: "" }), "");
  assert.equal(pronounReminder({ ...form, xung: "a<b", xungTu: "" }), "Chỉ gồm chữ, tối đa 20 ký tự");
  const closed = (phieu) => initialForm({ deXuat: guess, daChot: { phieu } });
  assert.deepEqual([closed({ xung: "cô" }).xung, closed({ xung: "cô" }).xungTu], ["cô", ""]);
  assert.deepEqual([closed({}).xung, closed({}).xungTu], ["chị", "giới tính"]);
});

test("14/12 12:37 thầy: the pronoun on the slip is taken as picked by a person; wrong customer ⇒ it goes away with the slip", () => {
  const profile = { xungHo: { x: "anh", tu: "tin nhắn" } };
  const slip = { id: "p1", nguon: "Zalo", phieu: { gmail: "moi@example.com", xung: "Bom" } };
  const start = () => ({ ...FULL, xung: "anh", xungTu: "tin nhắn" });

  const flow = start();
  applySlip(flow, slip, "Gmail");
  assert.deepEqual([flow.xung, missingFields(flow)], ["Bom", {}], "nothing left to confirm");
  applySavedPronoun(flow, profile, { xungHo: "chị" }); // renewal: Hồ sơ has another word ⇒ the slip wins and Sales sees the old one
  assert.equal(flow.xung, "Bom");
  assert.match(renderPronounField(flow), /hồ sơ đang ghi: chị/);
  // Uỷ ban lượt 32: Học viên mới ⇒ chữ mờ như trước, không đỏ
  assert.doesNotMatch(renderPronounField(flow), /error-text/); assert.equal(pronounDiffersFromProfile(flow), false);
  flow.gh = true;
  // 19/12 thầy câu 27: "theo phiếu, nhưng có cảnh báo" ⇒ chữ đỏ khi Gia hạn
  assert.match(renderPronounField(flow), /<span class="error-text">⚠ khác hồ sơ đang ghi: chị<\/span>/);
  assert.equal(pronounDiffersFromProfile(flow), true);
  applySavedPronoun(flow, profile, { xungHo: "Bom" });
  assert.equal(pronounDiffersFromProfile(flow), false);
  assert.doesNotMatch(renderPronounField(flow), /hồ sơ đang ghi/);
  dropSlip(flow);
  assert.deepEqual([flow.xung, flow.xungTu, flow.xungNguoi], ["anh", "tin nhắn", false]);
  applySavedPronoun(flow, profile, { xungHo: "chị" }); // as before: Hồ sơ beats the guess
  assert.deepEqual([flow.xung, flow.xungTu], ["chị", "hồ sơ"]);

  const picked = { ...start(), xung: "cô", xungTu: "", xungNguoi: true }; // already picked on this form ⇒ stays
  applySlip(picked, slip, "Gmail");
  dropSlip(picked);
  assert.deepEqual([picked.xung, picked.xungNguoi], ["cô", true]);

  const old = start(); // slip closed before 14/12 ⇒ exactly as before
  applySlip(old, { ...slip, phieu: { gmail: "moi@example.com" } }, "Gmail");
  assert.deepEqual([old.xung, old.xungTu, Object.keys(missingFields(old))], ["anh", "tin nhắn", ["xung"]]);
  assert.doesNotMatch(renderPronounField({ ...start(), xungHS: "chị" }), /hồ sơ đang ghi/);
});

// 15/12 thầy: "module tạo hồ sơ giờ đây chỉ còn cho phép Tự học - Sửa bài - Đồng hành… Gói 8-12-20W ngưng bán, nên ko hiển thị nữa."
test("15/12: Sales picks the manager's items; an item without a day count is greyed out; an old package shows only until retired", () => {
  const before = { ...createCatalog };
  Object.assign(createCatalog, { priceListMissing: false, prices: { goi: { "20W": null }, sach: {} },
    items: [{ id: 1, ten: "Món Một", gia: 1000, goi: "20W", tagDH: false }, { id: 2, ten: "Món Hai", gia: null, goi: "20W", tagDH: true }, { id: 3, ten: "Món Ba", gia: null, goi: null }] });
  assert.deepEqual(saleChoices().map((c) => [c.ten, Boolean(c.off)]), [["Món Một", false], ["Món Hai", false], ["Món Ba", true], ["20W", false]]);
  const html = renderSaleChoices("seg", {});
  assert.match(html, /<button disabled title="Quản lý chưa chọn cách tính ngày cho gói này">Món Ba</);
  const form = {};
  assert.equal(pickChoice(form, "m3"), null, "a greyed item cannot be picked");
  pickChoice(form, "m2");
  assert.deepEqual([form.goi, form.mon, form.monTen, choiceText(form)], ["20W", 2, "Món Hai", "Món Hai"]);
  assert.match(renderSaleChoices("seg", form), /data-choice="m2" aria-pressed="true"/);
  // the manager retires 20W ⇒ it leaves prices.goi: no longer offered, and a form still holding it is cleared
  createCatalog.prices = { goi: {}, sach: {} };
  const old = { goi: "20W", mon: null };
  assert.deepEqual(saleChoices().map((c) => c.ten), ["Món Một", "Món Hai", "Món Ba"]);
  assert.equal(dropStaleChoice(old), true); assert.deepEqual([old.goi, missingFields(old).goi], ["", "Chưa chọn gói"]);
  assert.equal(dropStaleChoice(form), false, "an item still on sale stays");
  Object.assign(createCatalog, before);
});

test("15/12: an item closed on the slip goes to the main-page form; dropping the slip gives the guess back", () => {
  const flow = { goi: "20W", mon: null, phCho: [] };
  const slip = { id: "p1", nguon: "Page nhỏ", phieu: { goi: "20W", mon: 2, monTen: "Món Hai" } };
  applySlip(flow, slip);
  assert.deepEqual([flow.goi, flow.mon, flow.monTen], ["20W", 2, "Món Hai"]);
  dropSlip(flow);
  assert.deepEqual([flow.goi, flow.mon, flow.monTen], ["20W", null, ""]);
});

// 15/12 thầy: "lược hết đi. Để giao diện minimal cho nhân viên làm việc" ⇒ these explanations must not come back on the Sales panel.
test("15/12: Sales panel keeps no machine-explanation text", () => {
  const dir = new URL("../extension/content/sales/", import.meta.url);
  const source = ["panel.js", "closing-slip.js", "handover-flow.js"].map((file) => fs.readFileSync(new URL(file, dir), "utf8")).join("\n");
  for (const gone of [
    "Ở đây chỉ lập phiếu",
    "CHƯA THẤY CHỐT",
    "Máy soạn sẵn từ hội thoại",
    "máy tự điền các ô này",
    "CHƯA CÓ VIỆC TẠO HỒ SƠ",
    "Không có phiếu chốt nào đang chờ",
    "(BƯỚC 1/2)",
    "(BƯỚC 2/2)",
    "CSKH sẽ nhắc kích hoạt",
    "tải lại hội thoại để thấy",
    "Bấm vào hội thoại của học viên vừa chuyển khoản",
  ]) assert.equal(source.includes(gone), false, gone);
});

test("15/12: no default package; a package guessed from the chat that one item sells becomes that item", () => {
  assert.equal(createHandoverFlow({ ma: [], gmail: [] }).goi, "", "Sales picks; a default would skip the Đồng hành tag");
  const before = { ...createCatalog };
  Object.assign(createCatalog, { priceListMissing: false, prices: { goi: { "20W": null }, sach: {} },
    items: [{ id: 1, ten: "Món Một", goi: "20W" }, { id: 2, ten: "Món Hai", goi: "DH", tagDH: true }, { id: 3, ten: "Món Ba", goi: "TH" }, { id: 4, ten: "Món Bốn", goi: "TH" }] });
  const dh = { goi: "DH" };
  assert.equal(dropStaleChoice(dh), false); assert.deepEqual([dh.mon, dh.monTen], [2, "Món Hai"]);
  const old = { goi: "20W" };
  dropStaleChoice(old); assert.equal(old.mon, undefined, "an old package still on sale stays the old package");
  const two = { goi: "TH" };
  assert.equal(dropStaleChoice(two), true, "two items sell TH ⇒ Sales picks"); assert.equal(two.goi, "");
  Object.assign(createCatalog, before);
});

// 15/12 UỶ BAN KIỂM TRA (lời thầy: "polish hoá, tinh gọn hoá, minimal hoá mà vẫn tối đa đc hiệu quả làm việc").
test("15/12 Uỷ ban: red reminder under Xưng hô hides the grey hint (said once); slip times carry the year", () => {
  const form = { xung: "chị", xungTu: "giới tính" };
  assert.match(renderPronounField(form), /đoán từ giới tính/);
  assert.doesNotMatch(renderPronounField(form, pronounReminder(form)), /đoán từ/);
  // Uỷ ban lượt 26c: câu đỏ bảo "Bấm “đúng”" thì nút "đúng" phải còn đó
  assert.equal(pronounReminder(form), "Bấm “đúng” hoặc chọn lại");
  assert.match(renderPronounField(form, pronounReminder(form)), /id="pronounOkBtn">đúng</);
  assert.doesNotMatch(renderPronounField({ xung: "" }, pronounReminder({ xung: "" })), /pronounOkBtn/, "chưa chọn thì không có nút đúng");
  assert.doesNotMatch(renderPronounField({ xung: "chị" }, ""), /pronounOkBtn/, "người đã chọn thì không có nút");
  assert.match(formatVnTime("2026-12-14T07:05:00Z"), /^14\/12(\/2026)? 14:05$/);
});

test("15/12 Uỷ ban: removed wording does not come back on the Sales panel", () => {
  const dir = new URL("../extension/content/sales/", import.meta.url);
  const source = ["panel.js", "closing-slip.js", "handover-flow.js", "form-fields.js"].map((file) => fs.readFileSync(new URL(file, dir), "utf8")).join("\n");
  for (const gone of [
    "Máy đang gửi…", "slipAbroadSeg", "Ở nước ngoài", "gmail học viên", "địa chỉ giao sách", "ghi chú đơn", "vd 3,100,000",
    "Đang tải giáo trình", "Đang tải danh mục sách", "(mở bằng Excel)", "máy đoán từ", "Máy đang đoán",
    "Ngày bắt đầu gõ kiểu", "XÁC NHẬN TẠO HỒ SƠ", "${index + 1}. /${message.ma}</div>", "ĐANG TẠO HỒ SƠ", "Phiếu chốt đang chờ:", "hồ sơ cũ",
    // Uỷ ban đợt 1 bỏ nút "Quay lại" thừa ở bước Gửi tự động; 16/12 thầy: nút huỷ "Thôi" đổi thành "Quay lại" khắp nơi.
    'id="backToMessagesBtn">Quay lại',
  ]) assert.equal(source.includes(gone), false, gone);
});

// 15/12 thầy chốt 4 cách viết chung ("duyệt hết. số 4 đừng gọi món, môi trường giáo dục").
test("15/12 thầy: money 1.700.000đ, this-year dates dd/mm, label Gói (not chương trình, not món), no \"món\" on screen", () => {
  assert.equal(formatMoney("1700000"), "1.700.000đ");
  assert.equal(formatMoney("3.100.000đ"), "3.100.000đ", "typing over a formatted amount keeps it");
  assert.equal(formatMoney(""), "");
  assert.equal(displayDate("2026-12-20", "2026-12-15"), "20/12");
  assert.equal(displayDate("05/01/2027", "2026-12-15"), "05/01/2027");
  assert.equal(displayDate("2027-01-05T00:00:00Z", "2027-01-01"), "05/01");
  assert.equal(displayDate("Chưa kích hoạt"), "Chưa kích hoạt");
  const dir = new URL("../extension/content/sales/", import.meta.url);
  const source = ["panel.js", "closing-slip.js", "handover-flow.js", "form-fields.js"].map((file) => fs.readFileSync(new URL(file, dir), "utf8")).join("\n");
  for (const gone of ['row("Khoá"', '["Khoá"', "Chưa chọn khoá", "món này", 'toLocaleString("en-US")', '"0 đ"']) assert.equal(source.includes(gone), false, gone);
  assert.ok(source.includes('row("Gói"'));
  for (const gone of ["hương trình", "Chưa chọn khoá"]) assert.equal(source.includes(gone), false, gone);
});

// 15/12 thầy: "chắc chắn ko cắt bỏ những phần quan trọng nhé" ⇒ Uỷ ban, đối chiếu bản 2: these stay on the Sales panel.
test("15/12 thầy: a warned create still needs a second press (Vẫn xác nhận tạo); key working words kept", () => {
  const panel = fs.readFileSync(new URL("../extension/content/sales/panel.js", import.meta.url), "utf8");
  const accept = panel.slice(panel.indexOf('on("#acceptWarningsBtn"'), panel.indexOf('on("#confirmCreateBtn"'));
  assert.ok(accept.length > 0 && accept.includes("flow.xacNhan = true"), "goes to the confirm step");
  assert.equal(accept.includes("startCreateCountdown"), false, "never straight to the countdown");
  assert.ok(panel.includes('"Vẫn xác nhận tạo"'), "the confirm step says it again for a warning");
  const slip = fs.readFileSync(new URL("../extension/content/sales/closing-slip.js", import.meta.url), "utf8");
  for (const kept of ["Web Sales (mô phỏng)", "Tài khoản nền tảng (mô phỏng)", "Nhấn Enter ở ô ghi chú.", "Dán vào ô ghi chú rồi Enter"]) assert.ok(panel.includes(kept), kept);
  for (const kept of ["Chưa có sách nào đang bán", "không bắt buộc", "bấm số cũ bên dưới hoặc gõ số mới"]) assert.ok(slip.includes(kept), kept);
});

// 15/12 thầy: "chữ nhờ đổi hết thành yêu cầu, kiểu "Gửi yêu cầu"" ⇒ no "nhờ" anywhere in the Sales files.
test("15/12 thầy: the Sales panel never says \"nhờ\"", () => {
  const dir = new URL("../extension/content/sales/", import.meta.url);
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".js"))) {
    assert.equal(/nhờ/i.test(fs.readFileSync(new URL(file, dir), "utf8")), false, file);
  }
});

// 15/12 thầy thử thật: "sao module của sales bấm đồng hành hay tự học đều ko dc?" ⇒ panel.js called pickChoice without
// importing it: every press threw "pickChoice is not defined" and the form kept Sửa bài (20W, the old course's package).
// The old tests only called pickChoice from handover-flow.js directly, never through the panel's own imports.
test("15/12: every handover-flow helper the Sales panel and slip call is imported (Gói buttons threw before)", async () => {
  const flowModule = await import("../extension/content/sales/handover-flow.js");
  for (const file of ["panel.js", "closing-slip.js"]) {
    const source = fs.readFileSync(new URL(`../extension/content/sales/${file}`, import.meta.url), "utf8");
    const block = source.match(/import\s*\{([^}]*)\}\s*from\s*"\.\/handover-flow\.js"/)?.[1] || "";
    const imported = new Set(block.split(",").map((name) => name.replace(/\/\/[^\n]*/g, "").trim()).filter(Boolean));
    for (const name of Object.keys(flowModule)) {
      const called = new RegExp(`(?<![.\\w$])${name}\\(`).test(source);
      const local = new RegExp(`(?:function|const|let)\\s+${name}\\b`).test(source);
      if (called && !local) assert.ok(imported.has(name), `${file} calls ${name} without importing it`);
    }
  }
});

test("15/12: renewal from a 20W course ⇒ Tự học / Đồng hành / Sửa bài can each be picked and stay picked", () => {
  const saved = { ...createCatalog };
  Object.assign(createCatalog, { prices: { goi: {}, sach: {} }, priceListMissing: false, items: [
    { id: 1, ten: "Tự học", gia: 800000, goi: "TH", tagDH: false }, { id: 2, ten: "Sửa bài", gia: null, goi: "20W", tagDH: false }, { id: 3, ten: "Đồng hành", gia: null, goi: "DH", tagDH: true }] });
  try {
    const flow = createHandoverFlow({ ma: ["A90001"], gmail: ["khach.gia@example.com"], goi: "20W", ten: "Khách Giả" });
    assert.equal(flow.gh, true);
    dropStaleChoice(flow); // what the form does on every render
    assert.deepEqual([flow.goi, flow.mon], ["20W", 2], "the old course's 20W shows as Sửa bài");
    for (const [key, goi, mon] of [["m1", "TH", 1], ["m3", "DH", 3], ["m2", "20W", 2]]) {
      assert.ok(pickChoice(flow, key));
      assert.equal(dropStaleChoice(flow), false, `${goi} kept after the next render`);
      assert.deepEqual([flow.goi, flow.mon], [goi, mon]);
      assert.match(renderSaleChoices("packageSeg", flow), new RegExp(`data-choice="${key}" aria-pressed="true"`));
    }
  } finally {
    Object.assign(createCatalog, saved);
  }
});

// 15/12 UỶ BAN chạy thử: typing 3100000 key by key gave 1.000.003đ. Since "đ" is attached (1.700.000đ) the caret was put at
// "length − 2", one place left of the end, so each next digit landed inside. A browser money box is simulated key by key.
function moneyBox() {
  const box = { value: "", caret: 0 };
  const settle = () => Object.assign(box, (({ value, caret }) => ({ value, caret }))(formatMoneyInput(box.value, box.caret)));
  return Object.assign(box, {
    type(text) { for (const key of text) { box.value = box.value.slice(0, box.caret) + key + box.value.slice(box.caret); box.caret += 1; settle(); } return box; },
    paste(text) { box.value = box.value.slice(0, box.caret) + text + box.value.slice(box.caret); box.caret += text.length; settle(); return box; },
    backspace(times = 1) { for (let i = 0; i < times; i += 1) { if (!box.caret) continue; box.value = box.value.slice(0, box.caret - 1) + box.value.slice(box.caret); box.caret -= 1; settle(); } return box; },
    selectAll() { box.selection = true; return box; },
    replaceAll(text) { box.value = text; box.caret = text.length; settle(); return box; },
    at(caret) { box.caret = caret; return box; },
  });
}
test("15/12 Uỷ ban: money boxes keep the caret before đ — typing, deleting, pasting give the right amount", () => {
  assert.equal(moneyBox().type("3100000").value, "3.100.000đ", "typed key by key");
  const typed = moneyBox().type("3100000");
  assert.equal(typed.caret, "3.100.000".length, "caret right before đ");
  assert.equal(typed.backspace().value, "310.000đ", "Backspace removes the last digit, not đ");
  assert.equal(typed.backspace(6).value, "");
  assert.equal(moneyBox().paste("2.300.000đ").value, "2.300.000đ", "pasting a formatted amount");
  assert.equal(moneyBox().paste("1,700,000 đ").value, "1.700.000đ", "pasting the old way of writing it");
  assert.equal(moneyBox().type("1700000").at(1).type("0").value, "10.700.000đ", "a digit typed in the middle stays where it was typed");
  assert.equal(moneyBox().type("0050").value, "50đ", "leading zeros dropped");
  assert.equal(moneyBox().type("1700000").replaceAll("2400000").value, "2.400.000đ");
  // what reaches the server is the number, dots and đ removed
  assert.equal(parseMoney("3.100.000đ"), 3100000);
  assert.equal(parseMoney(moneyBox().type("3100000").value), 3100000);
  assert.equal(missingFields({ ...FULL, tien: "3.100.000đ" }).tien, undefined);
  // all three boxes use it: Thành tiền (Tạo hồ sơ), Học phí and Tiền sách (phiếu chốt); none counts from the end any more
  const read = (file) => fs.readFileSync(new URL(`../extension/content/sales/${file}`, import.meta.url), "utf8");
  assert.match(read("panel.js"), /formatMoneyInput\(amountInput\.value, amountInput\.selectionStart/);
  assert.match(read("closing-slip.js"), /for \(const selector of \["#slipFeeInput", "#slipBookPriceInput"(, "#slipPaidInput")?\]\)[\s\S]{0,400}formatMoneyInput\(moneyInput\.value, moneyInput\.selectionStart/);
  for (const file of ["panel.js", "closing-slip.js"]) assert.equal(/pretty\.length - 2/.test(read(file)), false, file);
});

// 15/12 UỶ BAN đợt 2 (luồng bấm), mục Sales 2: a closing slip found late (Sales already filling in the form) used to
// overwrite the package Sales pressed and empty the address Sales typed. Now it only fills the boxes still empty.
test("15/12 Uỷ ban đợt 2: a late slip keeps the pressed package and typed boxes, fills only the empty ones", () => {
  const saved = { ...createCatalog };
  Object.assign(createCatalog, { prices: { goi: {}, sach: {} }, priceListMissing: false, items: [
    { id: 1, ten: "Tự học", gia: 800000, goi: "TH", tagDH: false }, { id: 2, ten: "Sửa bài", gia: null, goi: "20W", tagDH: false }] });
  try {
    const flow = createHandoverFlow({ ma: [], gmail: ["khach.gia@example.com"], goi: "", ten: "Khách Giả" });
    flow.buoc = "xem";
    pickChoice(flow, "m1");
    flow.goiNguoi = true; // what the Gói button does
    flow.diaChi = "Số 1 Đường Giả"; // typed by Sales
    const slip = { id: "p1", nguon: "Page nhỏ", luc: "2026-12-15T09:00:00Z", phieu: { goi: "20W", mon: 2, monTen: "Sửa bài", diaChi: "", khuVuc: "Miền Bắc", sach: "Sách A", tienSach: 50000, ghiChu: "giao giờ hành chính", thanhTien: 3100000 } };
    applySlip(flow, slip, undefined, true);
    assert.deepEqual([flow.goi, flow.mon], ["TH", 1], "the pressed package stays");
    assert.equal(flow.diaChi, "Số 1 Đường Giả", "the typed address is not emptied");
    assert.deepEqual([flow.khuVuc, flow.sach, flow.tienSach, flow.ghiChu], ["Miền Bắc", "Sách A", "50.000đ", "giao giờ hành chính"], "empty boxes filled");
    assert.equal(flow.msg, "Đã nhận phiếu chốt, đã điền các ô còn trống.");
    dropSlip(flow); // "không phải khách này": only what the slip filled goes
    assert.equal(flow.diaChi, "Số 1 Đường Giả");
    assert.deepEqual([flow.khuVuc, flow.sach, flow.tienSach, flow.ghiChu], ["", "", "", ""]);
    assert.deepEqual([flow.goi, flow.mon], ["TH", 1]);
    // nothing pressed yet ⇒ the package closed on the small page still wins, as before
    const fresh = createHandoverFlow({ ma: [], gmail: [], goi: "", ten: "Khách Giả" });
    applySlip(fresh, slip);
    assert.deepEqual([fresh.goi, fresh.mon, fresh.diaChi || ""], ["20W", 2, ""]);
    assert.equal(fresh.msg, "", "Sales picked or the form not open yet ⇒ no extra line");
    // abroad on the slip ⇒ region "Nước ngoài" on the main-page form, no address
    const abroad = createHandoverFlow({ ma: [], gmail: [], goi: "", ten: "Khách Giả" });
    applySlip(abroad, { ...slip, phieu: { nuocNgoai: true, diaChi: "123 Fake St" } });
    assert.deepEqual([abroad.khuVuc, abroad.diaChi || ""], ["Nước ngoài", ""]);
  } finally {
    Object.assign(createCatalog, saved);
  }
});

// Mục Sales 3: a server answer redraws the form; what was being typed used to vanish. A tiny fake panel stands in for the page.
test("15/12 Uỷ ban đợt 2: typed text is kept on each key press and the caret comes back after a redraw", async () => {
  const { appState } = await import("../extension/content/shared/app-state.js");
  const { keepTyped, rememberTyping } = await import("../extension/content/sales/form-fields.js");
  const makeBox = (id) => {
    const box = { id, tagName: "INPUT", value: "", selectionStart: 0, selectionEnd: 0, listeners: [],
      addEventListener: (type, fn) => type === "input" && box.listeners.push(fn),
      focus: () => (root.activeElement = box), setSelectionRange: (a, b) => Object.assign(box, { selectionStart: a, selectionEnd: b }) };
    return box;
  };
  let boxes = {};
  const root = { activeElement: null, querySelector: (selector) => boxes[selector.slice(1)] || null, querySelectorAll: () => [] };
  const savedRoot = appState.root;
  appState.root = root;
  try {
    const form = { diaChi: "" };
    boxes = { handoverAddressInput: makeBox("handoverAddressInput") };
    keepTyped(form, [["#handoverAddressInput", "diaChi"]]);
    const box = boxes.handoverAddressInput;
    box.focus();
    for (const key of "Số 1 Đường ") { box.value += key; box.selectionStart = box.selectionEnd = box.value.length; box.listeners.forEach((fn) => fn()); }
    assert.equal(form.diaChi, "Số 1 Đường ", "kept on each key press, the space being typed included");
    const restore = rememberTyping();
    boxes = { handoverAddressInput: Object.assign(makeBox("handoverAddressInput"), { value: form.diaChi }) }; // the redraw
    root.activeElement = null;
    restore();
    assert.equal(root.activeElement, boxes.handoverAddressInput, "focus back in the same box");
    assert.equal(boxes.handoverAddressInput.selectionStart, "Số 1 Đường ".length, "caret where it was");
  } finally {
    appState.root = savedRoot;
  }
  // every text box of both forms is kept this way
  const read = (file) => fs.readFileSync(new URL(`../extension/content/sales/${file}`, import.meta.url), "utf8");
  for (const id of ["handoverGmailInput", "handoverStartInput", "handoverPhoneInput", "handoverOtherBankInput", "handoverBookPriceInput", "handoverAddressInput"])
    assert.match(read("panel.js"), new RegExp(`\\["#${id}", "\\w+"`), id);
  for (const id of ["slipPhoneInput", "slipGmailInput", "slipAddressInput"]) assert.match(read("closing-slip.js"), new RegExp(`\\["#${id}", "\\w+"\\]`), id);
  // 19/12 câu 28: note lines are kept on every key press too (bindNoteLines) and read again before sending (readNoteLines)
  for (const [file, prefix] of [["panel.js", "handoverNote"], ["closing-slip.js", "slipNote"]]) {
    assert.match(read(file), new RegExp(`bindNoteLines\\((flow|form), "ghiChuDong", "${prefix}"`), file);
    assert.match(read(file), new RegExp(`readNoteLines\\((flow|form), "ghiChuDong", "${prefix}"\\)`), file);
  }
  for (const file of ["panel.js", "closing-slip.js"]) assert.match(read(file), /const restoreTyping = rememberTyping\(\);[\s\S]{0,300}restoreTyping\(\);/, file);
});

// Mục Sales 4–6 + đề nghị chung: a greyed button says why in a short line; "Nước ngoài" works the same on both forms.
test("15/12 Uỷ ban đợt 2: greyed Gói / Gia hạn say why; Nước ngoài hides the address on the Tạo hồ sơ form too", () => {
  const saved = { ...createCatalog };
  Object.assign(createCatalog, { prices: { goi: {}, sach: {} }, priceListMissing: false, items: [
    { id: 1, ten: "Tự học", gia: 800000, goi: "TH" }, { id: 3, ten: "Đồng hành", gia: null, goi: null }] });
  try {
    assert.match(renderSaleChoices("packageSeg", {}), /<\/div><div class="muted">Đồng hành: quản lý chưa chọn cách tính ngày<\/div>$/);
  } finally {
    Object.assign(createCatalog, saved);
  }
  const panel = fs.readFileSync(new URL("../extension/content/sales/panel.js", import.meta.url), "utf8");
  assert.ok(panel.includes("Gia hạn: ghi chú chưa có mã khoá cũ"));
  assert.match(panel, /flow\.khuVuc === "Nước ngoài" \? "" : row\("Địa chỉ"/);
  assert.match(panel, /regionSelect\.onchange/);
  const flowSource = fs.readFileSync(new URL("../extension/content/sales/handover-flow.js", import.meta.url), "utf8");
  assert.match(flowSource, /diaChi: flow\.khuVuc === "Nước ngoài" \? "" : flow\.diaChi/);
});

// 15/12 thầy: "đừng quên việc đá tag chỉ đá page lớn, sau khi sales tạo hồ sơ đồng hành bên page lớn, ko làm bên page nhỏ
// hay zalo nhé". Small page / Zalo ⇒ the extension never asks for tags and shows no tag line (no "gắn tay" either).
test("15/12 thầy: tags only on the main page — small page and Zalo never ask, never show a tag line", async () => {
  const savedPages = createCatalog.pages;
  const calls = [];
  const reply = { "/api/tao-ho-so/gan-tag": { ok: true, da: ["HỌC VIÊN", "Đồng hành"], coSan: [] } };
  globalThis.chrome = { runtime: { sendMessage: (message, done) => { calls.push(message.path); done(reply[message.path] || {}); } }, storage: { local: { get: async () => ({}) } } };
  try {
    createCatalog.pages = { lon: "111", nho: "222" };
    assert.equal(onMainPage("111_9"), true);
    assert.equal(onMainPage("222_9"), false);
    assert.equal(onMainPage("pzl_u_9"), false);
    // main page, a Đồng hành course: asks once; the server adds HỌC VIÊN (144) and Đồng hành (189)
    const main = { maMoi: "A90001" };
    await tagNewProfile(main, "111_9");
    assert.deepEqual(calls, ["/api/tao-ho-so/gan-tag"]);
    assert.deepEqual([main.tagTT, main.tagDa], ["ok", ["HỌC VIÊN", "Đồng hành"]]);
    // small page and Zalo: nothing asked, nothing to do by hand
    for (const conv of ["222_9", "pzl_u_9"]) {
      const other = { maMoi: "A90002" };
      await tagNewProfile(other, conv);
      assert.equal(other.tagTT, "bo", conv);
      assert.equal(other.tagLy, undefined, `${conv}: no "Gắn tay"`);
    }
    assert.equal(calls.length, 1, "no tag call off the main page");
    // page list not loaded yet ⇒ the server decides; its "not the main page" answer is not shown as an error
    createCatalog.pages = null;
    reply["/api/tao-ho-so/gan-tag"] = { loi: "Hội thoại không thuộc Page lớn, máy không gắn tag", ngoaiPageLon: true };
    const unknown = { maMoi: "A90003" };
    await tagNewProfile(unknown, "333_9");
    assert.deepEqual([unknown.tagTT, unknown.tagLy], ["bo", ""]);
    // the task list leaves the tag line out when there is nothing to tag
    const panel = fs.readFileSync(new URL("../extension/content/sales/panel.js", import.meta.url), "utf8");
    assert.match(panel, /\.\.\.\(flow\.tagTT === "bo" \? \[\] : \[tagTask\]\)/);
  } finally {
    createCatalog.pages = savedPages;
    delete globalThis.chrome;
  }
});

// 15/12 thầy: "tôi từng test thấy nút hoàn tác rất lag, ko nhận lệnh, nhất là khi sales tạo hồ sơ". Uỷ ban đợt 3: the 10-second
// countdown redrew the whole panel every 250 ms, so the Hoàn tác button was a new element 40 times; a press held 0.1–0.4 s
// went down on one button and up on another ⇒ no click, and the profile was created. Here a press is held across clock ticks.
test("15/12 Uỷ ban đợt 3: during the countdown only the ring changes, the Hoàn tác button survives a held press", async () => {
  const { appState } = await import("../extension/content/shared/app-state.js");
  const saved = { root: appState.root, render: appState.render, conv: appState.activeConvId };
  let redraws = 0;
  const ring = { innerHTML: "" };
  const undoButton = { id: "undoCreateBtn" }; // the element a press goes down on
  let buttonOnScreen = undoButton;
  appState.render = () => { redraws += 1; buttonOnScreen = { id: "undoCreateBtn" }; }; // a full redraw puts a NEW button in its place
  appState.root = { querySelector: (selector) => (selector === "#createCountdownRing" ? ring : selector === "#undoCreateBtn" ? buttonOnScreen : null), querySelectorAll: () => [] };
  appState.activeConvId = "111_1";
  const flow = { xacNhan: true };
  try {
    startCreateCountdown(flow, {}, false);
    const afterStart = redraws; // one redraw to show the confirm step with the ring
    const pressedOn = buttonOnScreen; // press down…
    await new Promise((resolve) => setTimeout(resolve, 700)); // …held across two clock ticks…
    const releasedOn = buttonOnScreen; // …then released
    assert.equal(redraws, afterStart, "no full redraw while counting down");
    assert.match(ring.innerHTML, /countdown-ring-number[^>]*>(9|10)</, "the ring and number keep moving");
    assert.equal(releasedOn, pressedOn, "press and release on the same Hoàn tác button ⇒ the click counts");
    assert.equal(cancelCreateCountdown(flow), true, "Hoàn tác stops the countdown");
    assert.equal(flow.dem, null);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(redraws, afterStart, "nothing ticks after Hoàn tác (no profile is created)");
  } finally {
    cancelCreateCountdown(flow);
    Object.assign(appState, { root: saved.root, render: saved.render, activeConvId: saved.conv });
  }
  // and the press itself already undoes (pointerdown), so even a redraw from elsewhere cannot swallow it
  const panel = fs.readFileSync(new URL("../extension/content/sales/panel.js", import.meta.url), "utf8");
  assert.match(panel, /undoButton\.onpointerdown = [\s\S]{0,160}cancelCreateCountdown\(flow\)/);
});

test("15/12 Uỷ ban đợt 3: a package list older than 5 minutes is asked for again; the manual Tạo hồ sơ button asks too", async () => {
  const saved = { banks: createCatalog.banks, loadedAt: createCatalog.loadedAt, errorAt: createCatalog.errorAt };
  const calls = [];
  globalThis.chrome = { runtime: { sendMessage: (message, done) => { calls.push(message.path); done({ loi: "giả" }); } }, storage: { local: { get: async () => ({}) } } };
  try {
    Object.assign(createCatalog, { banks: ["ACB GIẢ"], loadedAt: Date.now() - 60 * 1000, errorAt: 0 });
    assert.equal(loadCreateCatalog(), null, "fresh list ⇒ not asked again");
    createCatalog.loadedAt = Date.now() - CATALOG_MAX_AGE_MS - 1000;
    await loadCreateCatalog();
    assert.deepEqual(calls, ["/api/tao-ho-so/danh-muc"], "older than 5 minutes ⇒ asked again");
  } finally {
    Object.assign(createCatalog, saved);
    delete globalThis.chrome;
  }
  const panel = fs.readFileSync(new URL("../extension/content/sales/panel.js", import.meta.url), "utf8");
  assert.match(panel, /onPanelClick\("#manualHandoverBtn", \(\) => \{\s*loadCreateCatalog\(\{ fresh: true \}\)/);
});

// 15/12 UỶ BAN đợt 4 (CHẶN): the server stopped midway and listed what went (`da`), but the extension's relay kept only `loi`,
// so the panel offered to send from message 1 again ⇒ duplicates to the customer. The relay and the panel are run together.
test("15/12 Uỷ ban đợt 4: a send stopped midway keeps what went; manual sending starts after it; unknown ⇒ no resend offer", async () => {
  const { registerApiProxy } = await import("../extension/background/api-proxy.js");
  let listener;
  globalThis.chrome = { runtime: { id: "tro-ly", onMessage: { addListener: (fn) => (listener = fn) } } };
  const savedFetch = globalThis.fetch;
  const relay = (status, body) => {
    globalThis.fetch = async () => ({ ok: status < 300, status, json: async () => body });
    return new Promise((resolve) => listener({ type: "api", path: "/api/tao-ho-so/gui-tin", method: "POST", body: {} }, { id: "tro-ly" }, resolve));
  };
  try {
    registerApiProxy();
    // server: message 3 failed, 1 and 2 went (HTTP 400)
    const stopped = await relay(400, { loi: "Tin 3/8 chưa gửi được (giả). 2 tin trước đã đi.", da: [{ ma: "gtl1" }, { ma: "gtl2a" }] });
    assert.deepEqual(stopped.da.map((x) => x.ma), ["gtl1", "gtl2a"], "the relay passes on what went");
    shortcutState.texts = FAKE_SHORTCUTS; // quick replies read from Pancake (made up here)
    const flow = createHandoverFlow({ ma: [], gmail: ["khach.gia@example.com"], goi: "20W", ten: "Khách Giả" });
    Object.assign(flow, { goi: "20W", sd: "2026-12-20", bai: 1, xung: "chị", maMoi: "A90001", guiBuoc: "dang" });
    const all = flowMessages(flow).map((message) => message.ma);
    applySendResult(flow, stopped);
    assert.equal(flow.guiBuoc, "loi");
    assert.deepEqual(flow.daGuiTin, ["gtl1", "gtl2a"]);
    assert.equal(all[flow.tin], all[2], "manual sending offers message 3, never message 1 again");
    // timeout / server down: no list ⇒ unsure, nothing offered until the chat has been looked at
    const lost = await relay(500, "<html>");
    const unsure = createHandoverFlow({ ma: [], gmail: ["khach.gia@example.com"], goi: "20W", ten: "Khách Giả" });
    Object.assign(unsure, { goi: "20W", sd: "2026-12-20", bai: 1, xung: "chị", maMoi: "A90001", guiBuoc: "dang" });
    applySendResult(unsure, lost);
    assert.equal(unsure.guiBuoc, "chuaChac");
    acceptUnsureSending(unsure); // "Đã xem hội thoại"
    assert.equal(unsure.guiBuoc, "loi");
    // "already sent before" from the server: also unsure, never "from message 1"
    const before = createHandoverFlow({ ma: [], gmail: [], goi: "20W", ten: "Khách Giả" });
    applySendResult(before, await relay(400, { loi: "Bộ tin của mã này đã gửi rồi (hoặc đã gửi dở).", daGui: true }));
    assert.equal(before.guiBuoc, "chuaChac");
    // stopped before sending anything (da: []) ⇒ known: nothing went, manual from message 1 is right
    const none = createHandoverFlow({ ma: [], gmail: [], goi: "20W", ten: "Khách Giả" });
    Object.assign(none, { goi: "20W", sd: "2026-12-20", bai: 1, xung: "chị" });
    applySendResult(none, await relay(400, { loi: "Chưa có ảnh của /gtl2 trên máy chủ", da: [] }));
    assert.deepEqual([none.guiBuoc, none.tin], ["loi", 0]);
  } finally {
    globalThis.fetch = savedFetch;
    delete globalThis.chrome;
    shortcutState.texts = null;
  }
  const panel = fs.readFileSync(new URL("../extension/content/sales/panel.js", import.meta.url), "utf8");
  assert.ok(panel.includes("xem hội thoại trước khi gửi"));
});

// 15/12 UỶ BAN đợt 4: an empty note box counted as "Đã ghi", even when the text was deleted without Enter.
test("15/12 Uỷ ban đợt 4: the note is 'Đã ghi' only when Pancake's notes really hold the course code", async () => {
  const conv = "111_77";
  const state = getSalesState(conv);
  let notes = [];
  globalThis.chrome = { runtime: { sendMessage: (message, done) => done(message.path.endsWith("/ho-so") ? { ma: notes } : {}) }, storage: { local: { get: async () => ({}) } } };
  try {
    // text deleted without Enter: the box is empty but Pancake has no code
    state.flow = { maMoi: "A90001", gcDong: "A90001", gcTT: "kiem", xong: { gc: true } };
    await confirmNoteOnPancake(state.flow, conv, [0, 0]);
    assert.equal(state.flow.gcTT, "", "not saved");
    assert.equal(state.flow.xong.gc, false, "Điền sẵn is offered again");
    assert.match(state.flow.gcLy, /Pancake chưa có mã A90001/);
    // Enter pressed: Pancake holds the code (second look)
    state.flow = { maMoi: "A90001", gcDong: "A90001", gcTT: "kiem", xong: { gc: true } };
    let looks = 0;
    globalThis.chrome.runtime.sendMessage = (message, done) => done({ ma: ++looks >= 2 ? ["A90001"] : [] });
    await confirmNoteOnPancake(state.flow, conv, [0, 0, 0]);
    assert.deepEqual([state.flow.gcTT, state.flow.gcMay], ["luu", "ghi"]);
  } finally {
    delete globalThis.chrome;
    state.flow = undefined;
  }
  const source = fs.readFileSync(new URL("../extension/content/sales/handover-flow.js", import.meta.url), "utf8");
  assert.match(source, /if \(flow\.gcTT === "dien" && isCustomerNoteEmpty\(\)\) \{\s*flow\.gcTT = "kiem";/, "an empty box only starts the check");
});

// 15/12 UBKT đợt 4 mục 5 (CHẶN): switching conversation during the 10-second countdown left the outcome on the old one.
test("15/12 UBKT đợt 4: the countdown and its outcome show on the conversation that is open, with the customer's name", async () => {
  const { appState } = await import("../extension/content/shared/app-state.js");
  const guard = await import("../extension/content/shared/unread-guard.js");
  guard.resetUnreadGuard();
  const saved = { root: appState.root, render: appState.render, conv: appState.activeConvId };
  let reply = {};
  globalThis.chrome = { runtime: { sendMessage: (message, done) => done(message.path === "/api/tao-ho-so/tao" ? reply : {}) }, storage: { local: { get: async () => ({}) } } };
  appState.render = () => {};
  appState.root = { querySelector: () => null, querySelectorAll: () => [] };
  const profile = { ma: [], gmail: ["khach.a@example.com"], goi: "20W", ten: "Khách A Giả" };
  try {
    // counting down on A, the person opens B
    appState.activeConvId = "111_A";
    const flow = getSalesState("111_A").flow = createHandoverFlow(profile);
    startCreateCountdown(flow, profile, false);
    appState.activeConvId = "111_B";
    const running = listCreateNotices();
    assert.deepEqual(running.map((n) => [n.conv, n.kieu, n.ten]), [["111_A", "dem", "Khách A Giả"]], "B sees A's countdown, with Hoàn tác");
    assert.deepEqual(listCreateNotices("111_A"), [], "A itself shows its own countdown, no notice");
    cancelCreateCountdown(flow);
    // outcomes while B is open: error, warnings to confirm, created
    for (const [server, kieu] of [[{ loi: "Gmail đã có hồ sơ khác (giả)" }, "loi"], [{ canDongY: true, canhBao: ["giả"] }, "xacNhan"], [{ ma: "A90001" }, "xong"]]) {
      reply = server;
      await createProfile(flow, profile, false, "111_A");
      // 18/12 thầy (đánh dấu lại chưa đọc khi rời): only a profile the server really created counts as handled
      assert.equal(guard.isConversationHandled("111_A"), kieu === "xong", `${kieu}: đã xử lý chỉ khi hồ sơ tạo xong`);
      const [notice] = listCreateNotices();
      assert.equal(notice.kieu, kieu);
      assert.equal(notice.ten, "Khách A Giả", "the notice names the customer");
      assert.equal(listCreateNotices().length, 1, "one notice per conversation");
    }
    assert.equal(listCreateNotices()[0].ma, "A90001");
    // stays until seen: still there on another conversation, gone once A is opened (or Đã thấy)
    appState.activeConvId = "111_C";
    assert.equal(listCreateNotices().length, 1);
    createNotices.delete("111_A");
    assert.equal(listCreateNotices().length, 0);
    // outcome while staying on A ⇒ no notice
    appState.activeConvId = "111_A";
    reply = { loi: "giả" };
    await createProfile(createHandoverFlow(profile), profile, false, "111_A");
    assert.equal(createNotices.has("111_A"), false);
    // Gia hạn is reported under its own name, so the server's log tells the two apart
    guard.resetUnreadGuard();
    reply = { ma: "A90002" };
    const renewal = createHandoverFlow(profile);
    renewal.gh = true;
    await createProfile(renewal, profile, false, "111_R");
    assert.equal(guard.isConversationHandled("111_R"), true);
    guard.unmarkConversationHandled("111_R", "tao-ho-so");
    assert.equal(guard.isConversationHandled("111_R"), true, "nguồn là gia-han, không phải tao-ho-so");
    guard.unmarkConversationHandled("111_R", "gia-han");
    assert.equal(guard.isConversationHandled("111_R"), false);
  } finally {
    guard.resetUnreadGuard();
    createNotices.clear();
    resetSalesState("111_A");
    delete globalThis.chrome;
    Object.assign(appState, { root: saved.root, render: saved.render, activeConvId: saved.conv });
  }
  const panel = fs.readFileSync(new URL("../extension/content/sales/panel.js", import.meta.url), "utf8");
  assert.match(panel, /renderCreateNotices\(\) \+/, "notices are drawn on the main-page panel");
  assert.match(panel, /renderClosingSlip\(panelEl, slipConversationId\);\s*const notices = renderCreateNotices\(\)/, "and on the small page / Zalo");
  // 18/12: a closed slip (Page nhỏ / Zalo) counts as handled, only once the server accepted it
  const slip = fs.readFileSync(new URL("../extension/content/sales/closing-slip.js", import.meta.url), "utf8");
  assert.match(slip, /if \(response\.loi\) \{[^}]*\}\s*markConversationHandled\(conversationId, "phieu-chot"\)/);
});

// 15/12 UBKT đợt 4 mục 9: "Làm lại từ đầu" after creating wiped the task list.
test("15/12 UBKT đợt 4: start over or re-read after a profile was created keeps its task list", () => {
  const state = { flow: { kqTao: { ma: "A90002" }, maMoi: "A90002", xong: {} } };
  const created = state.flow;
  keepCreatedFlow(state);
  state.flow = null; // "Làm lại từ đầu"
  assert.deepEqual(state.daTao, [created]);
  keepCreatedFlow(state);
  assert.equal(state.daTao.length, 1);
  // a flow not created yet is not kept (nothing to do there)
  const fresh = { flow: { xong: {} } };
  keepCreatedFlow(fresh);
  assert.equal(fresh.daTao, undefined);
  // ↻ Đọc lại
  const live = getSalesState("111_R");
  live.flow = { kqTao: {}, maMoi: "A90003", xong: {} };
  resetSalesState("111_R");
  assert.equal(getSalesState("111_R").daTao[0].maMoi, "A90003");
  resetSalesState("111_R");
  assert.equal(getSalesState("111_R").daTao.length, 1);
  const panel = fs.readFileSync(new URL("../extension/content/sales/panel.js", import.meta.url), "utf8");
  assert.match(panel, /on\("#restartHandoverBtn", \(\) => \{\s*cancelCreateCountdown\(flow\);\s*keepCreatedFlow\(state\);/);
  assert.ok(panel.includes("Mở lại danh sách việc"));
});

// 15/12 tối thầy: hand-over messages from the Pancake quick replies. Made-up quick replies, same shape as the real ones.
const FAKE_SHORTCUTS = {
  gtl1: [{ text: "Khóa học của mình có thời hạn là dd/mm/yyyy - dd/mm/yyyy\n\n📝 BẢO LƯU giả", photos: 0 }],
  gtl2: [{ text: "Cách học giả.", photos: 0 }, { text: "", photos: 1 }, { text: "Tripod giả.", photos: 0 }, { text: "Mỗi ngày giả.", photos: 0 }],
  gtl3: [{ text: "Bắt đầu từ video BÀI HỌC 1 nhé", photos: 0 }],
  gtl4: [{ text: "", photos: 6 }, { text: "Dòng nhạc giả.", photos: 0 }],
  txn: [{ text: "thầy xác nhận ngày xx/xx/xxxx mình gia hạn thêm … tuần nha", photos: 0 }],
};

test("15/12 tối: the quick replies are read from Pancake (GET only); unreadable ⇒ nothing sent by the machine, all by hand", async () => {
  const saved = { pages: createCatalog.pages, fetch: globalThis.fetch };
  const { appState } = await import("../extension/content/shared/app-state.js");
  const savedRender = appState.render;
  appState.render = () => {};
  const asked = [];
  try {
    createCatalog.pages = { lon: "111" };
    globalThis.fetch = async (url, options) => {
      asked.push([url, options.method || "GET"]);
      return { json: async () => ({ quick_replies: { data: { quick_replies: [
        ...Object.entries(FAKE_SHORTCUTS).map(([shortcut, parts]) => ({ shortcut, messages: parts.map((part) => ({ message: part.text, photos: Array(part.photos).fill({}) })) })),
        { shortcut: "nt1", messages: [{ message: "không cần" }] },
      ] } } }) };
    };
    await loadHandoverShortcuts({ fresh: true });
    assert.deepEqual(asked, [["/api/v1/pages/111/settings?load_quick_replies_only=true&client_version=824", "GET"]]);
    assert.deepEqual(Object.keys(shortcutState.texts).sort(), ["gtl1", "gtl2", "gtl3", "gtl4", "txn"]);
    assert.equal(shortcutState.texts.gtl4[0].photos, 6);
    const flow = createHandoverFlow({ ma: [], gmail: ["khach.gia@example.com"], goi: "20W", ten: "Khách Giả" });
    Object.assign(flow, { goi: "20W", sd: "2026-12-20", bai: 1, xung: "chị", xungOk: true });
    assert.deepEqual(manualShortcuts(flow), []);
    assert.match(flowMessages(flow)[0].t, /20\/12\/2026 - /);
    // Pancake signed out ⇒ every quick reply by hand, the panel says why
    globalThis.fetch = async () => ({ json: async () => ({ error_code: 102, message: "Invalid access_token", success: false }) });
    await loadHandoverShortcuts({ fresh: true });
    assert.equal(shortcutState.texts, null);
    assert.deepEqual(manualShortcuts(flow).map((m) => [m.t, m.loi]), ["gtl1", "gtl2", "gtl3", "gtl4"].map((c) => [`/${c}`, "chưa đọc được phím tắt trên Pancake"]));
  } finally {
    Object.assign(shortcutState, { texts: null, loi: "", dang: false, at: 0 });
    createCatalog.pages = saved.pages;
    globalThis.fetch = saved.fetch;
    appState.render = savedRender;
  }
  const source = fs.readFileSync(new URL("../extension/content/sales/handover-flow.js", import.meta.url), "utf8");
  assert.match(source, /const manual = manualShortcuts\(flow\);\s*if \(manual\.length\) \{[\s\S]{0,200}flow\.guiBuoc = "loi"/, "Gửi tự động refuses and goes by hand");
});

// 16/12 Uỷ ban ô gõ, mục 3c: the Sales message edit boxes had no id, so after a redraw the caret left the box (typing went
// nowhere). A tiny stand-in for the shadow root: each draw builds new boxes from the panel's own HTML, as innerHTML does.
test("16/12 Uỷ ban ô gõ: editing a message, a redraw keeps the text, the caret and the selection in the same box", async () => {
  const { renderMessageReview } = await import("../extension/content/sales/panel.js");
  const { rememberTyping } = await import("../extension/content/shared/typing-guard.js");
  shortcutState.texts = FAKE_SHORTCUTS;
  try {
    const flow = createHandoverFlow({ ma: [], gmail: [], goi: "20W", ten: "Khách Giả" });
    Object.assign(flow, { goi: "20W", sd: "2026-12-20", bai: 1, xung: "chị", guiBuoc: "xem" });
    const root = { activeElement: null, boxes: new Map() };
    const draw = () => {
      root.boxes = new Map();
      for (const [, id, code] of renderMessageReview(flow).matchAll(/<textarea [^>]*id="([^"]+)" data-edit-message="([^"]+)"/g)) {
        const box = { id, tagName: "TEXTAREA", value: flowMessages(flow).find((m) => m.ma === code).t, selectionStart: 0, selectionEnd: 0 };
        box.focus = () => (root.activeElement = box);
        box.setSelectionRange = (start, end) => Object.assign(box, { selectionStart: start, selectionEnd: end });
        root.boxes.set(id, box);
      }
      root.activeElement = null; // innerHTML replaced: nothing is focused any more
    };
    root.getElementById = (id) => root.boxes.get(id) || null;
    root.querySelector = (selector) => root.boxes.get(selector.replace(/^#/, "")) || null;
    draw();
    assert.ok(root.boxes.size >= 5, "every text message has its own box with an id");
    assert.equal(new Set(root.boxes.keys()).size, root.boxes.size, "ids are unique");
    // type in the 3rd box, select a word, then the panel redraws
    const [, , third] = [...root.boxes.values()];
    third.focus();
    third.value = `${third.value} thêm chữ`;
    (flow.sua ??= {})[third.id.replace("handoverMessage-", "")] = third.value; // what the box's oninput does
    Object.assign(third, { selectionStart: 3, selectionEnd: 9 });
    const restore = rememberTyping(root);
    draw();
    restore();
    const again = root.activeElement;
    assert.ok(again && again !== third, "a new box after the redraw…");
    assert.equal(again.id, third.id, "…and it is the same message's box that has the focus");
    assert.ok(again.value.endsWith(" thêm chữ"), "the typed text is still there");
    assert.deepEqual([again.selectionStart, again.selectionEnd], [3, 9], "the caret and the selected part are back");
  } finally {
    shortcutState.texts = null;
  }
});

// 16/12 Uỷ ban ô gõ, mục 4b: Backspace right after a dot only removed the dot, which came straight back.
test("16/12 Uỷ ban ô gõ: Backspace after a dot / Delete before a dot remove the digit in one press", () => {
  // what the browser leaves in the box for each key, then what the box shows
  const key = (shown, caretBefore, inputType) => {
    const value = inputType === "deleteContentBackward" ? shown.slice(0, caretBefore - 1) + shown.slice(caretBefore) : shown.slice(0, caretBefore) + shown.slice(caretBefore + 1);
    const caret = inputType === "deleteContentBackward" ? caretBefore - 1 : caretBefore;
    return formatMoneyInput(value, caret, shown, inputType);
  };
  // "1.700.000đ", caret right after the first dot (position 2): Backspace removes the 1
  assert.deepEqual(key("1.700.000đ", 2, "deleteContentBackward"), { value: "700.000đ", caret: 0 });
  // caret after the second dot: Backspace removes the second 0 of 700 ⇒ 170.000đ
  assert.deepEqual(key("1.700.000đ", 6, "deleteContentBackward"), { value: "170.000đ", caret: 3 });
  // caret right before a dot: Delete removes the digit after it
  assert.deepEqual(key("1.700.000đ", 1, "deleteContentForward"), { value: "100.000đ", caret: 1 });
  // a normal Backspace on a digit is unchanged
  assert.deepEqual(key("1.700.000đ", 9, "deleteContentBackward"), { value: "170.000đ", caret: 7 });
  // typing is unchanged
  assert.deepEqual(formatMoneyInput("1.700.0005đ", 10, "1.700.000đ", "insertText"), { value: "17.000.005đ", caret: 10 });
  const panel = fs.readFileSync(new URL("../extension/content/sales/panel.js", import.meta.url), "utf8");
  const slip = fs.readFileSync(new URL("../extension/content/sales/closing-slip.js", import.meta.url), "utf8");
  for (const source of [panel, slip]) assert.match(source, /formatMoneyInput\([^)]*, shown, event\?\.inputType \|\| ""\)/);
});

// 16/12 Uỷ ban ô gõ, mục 4c: a redraw right after a space glued the next word on ("chịLan").
test("16/12 Uỷ ban ô gõ: the typed pronoun keeps its trailing space through a redraw", async () => {
  const { typedPronoun } = await import("../extension/content/sales/form-fields.js");
  const form = { xung: "chị", xungKhac: true, xungGo: "chị " };
  assert.equal(typedPronoun(form), "chị ", "the box is redrawn with the space, so the next word lands after it");
  assert.match(renderPronounField(form), /id="pronounCustomInput" value="chị "/);
  assert.equal(typedPronoun({ xung: "chị", xungGo: "Chị" }), "Chị", "typed capital kept in the box (stored lower case)");
  assert.equal(typedPronoun({ xung: "anh", xungGo: "chị " }), "anh", "chosen from the list since ⇒ the list's value");
  assert.equal(typedPronoun({ xung: "em" }), "em");
});
