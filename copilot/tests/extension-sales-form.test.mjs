import fs from "node:fs";
// 14/12 thầy: "Tạo hồ sơ" on the main page works like a Google form (empty required field ⇒ red + reminder);
// books = compact multi-choice drop-down with ticks and no helper text. No real customer data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { applySavedPronoun, applySlip, choiceText, createCatalog, createHandoverFlow, displayDate, formatMoney, formatMoneyInput, parseMoney, formatVnTime, dropSlip, dropStaleChoice, loadCreateCatalog, missingFields, pickChoice, pronounReminder, saleChoices } from "../extension/content/sales/handover-flow.js";
import { applyCombo, initialForm, renderBookChoices, renderSaleChoices } from "../extension/content/sales/closing-slip.js";
import { renderPronounField } from "../extension/content/sales/form-fields.js";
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
  applySavedPronoun(flow, profile, { xungHo: "Bom" });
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
  assert.match(formatVnTime("2026-12-14T07:05:00Z"), /^14\/12(\/2026)? 14:05$/);
});

test("15/12 Uỷ ban: removed wording does not come back on the Sales panel", () => {
  const dir = new URL("../extension/content/sales/", import.meta.url);
  const source = ["panel.js", "closing-slip.js", "handover-flow.js", "form-fields.js"].map((file) => fs.readFileSync(new URL(file, dir), "utf8")).join("\n");
  for (const gone of [
    "Máy đang gửi…", "slipAbroadSeg", "Ở nước ngoài", "gmail học viên", "địa chỉ giao sách", "ghi chú đơn", "vd 3,100,000",
    "Đang tải giáo trình", "Đang tải danh mục sách", "(mở bằng Excel)", "máy đoán từ", "Máy đang đoán",
    "Ngày bắt đầu gõ kiểu", "XÁC NHẬN TẠO HỒ SƠ", "${index + 1}. /${message.ma}</div>", "ĐANG TẠO HỒ SƠ", "Phiếu chốt đang chờ:", "hồ sơ cũ", "Quay lại",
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
  assert.match(read("closing-slip.js"), /for \(const selector of \["#slipFeeInput", "#slipBookPriceInput"\]\)[\s\S]{0,200}formatMoneyInput\(moneyInput\.value, moneyInput\.selectionStart/);
  for (const file of ["panel.js", "closing-slip.js"]) assert.equal(/pretty\.length - 2/.test(read(file)), false, file);
});
