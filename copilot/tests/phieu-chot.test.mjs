// Kiểm PHIẾU CHỐT ở Page nhỏ / Zalo (13/12/2026 thầy duyệt: "sales bấm chốt mới thành phiếu"). Chạy: npm test
// Mã thật server/phieu-chot.mjs trong hộp cát, Pancake GIẢ. Không đọc Pancake thật, không đụng dữ liệu thật.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const LON = "999", NHO = "555", ZALO = "pzl_777";
const H = hopCat(["server/phieu-chot.mjs", "server/tao-ho-so.mjs", "server/ghi-chu-pancake.mjs", "server/ho-so-tu-pancake.mjs", "server/doan-goi.mjs", "data/giao-trinh/nlcb-7.json"], {
  "server/pancake.mjs": "export const layTinNhan = async () => ({ list: [], meta: {} });\n",
  "lib/ai.mjs": `export const env = { PANCAKE_PAGE_LON_ID: "${LON}", PANCAKE_PAGE_LON_TOKEN: "tk", PANCAKE_PAGE_NHO_ID: "${NHO}", PANCAKE_PAGE_NHO_TOKEN: "tk", PANCAKE_PAGE_ZALO_ID: "${ZALO}", PANCAKE_PAGE_ZALO_TOKEN: "tk", HO_SO_APP_URL: "http://app-gia" };\n`,
});
const M = await H.nap("server/phieu-chot.mjs");
after(() => { delete globalThis.__PANCAKE_FETCH; H.don(); });

const AI = { id: "NS16", ten: "Sales 1", vai: "sales" };
const kh = (id, text, at, them = {}) => ({ id, message: text, inserted_at: at, from: { id: "kh-1", name: "Khách" }, attachments: [], ...them });
const pg = (id, text, at) => ({ id, message: text, inserted_at: at, from: { id: "x", uid: "u-1", admin_name: "Sales 1" }, attachments: [] });
let kho, goi;
beforeEach(() => {
  goi = []; kho = {};
  fs.rmSync(H.goc + "/data-private/tao-ho-so", { recursive: true, force: true });
  fs.mkdirSync(H.goc + "/data-private/tao-ho-so", { recursive: true });
  fs.writeFileSync(H.goc + "/data-private/tao-ho-so/ngan-hang.json", JSON.stringify(["ACB KIM LAN MUSIC", "ACB LE THI NGUOI GIA", "KHÁC"]));
  globalThis.__PANCAKE_FETCH = async (url, init = {}) => {
    goi.push({ url, method: init.method || "GET" });
    const conv = decodeURIComponent(/conversations\/([^/]+)\/messages/.exec(url)[1]);
    return kho[conv] ? { ok: true, status: 200, json: async () => ({ success: true, ...kho[conv] }) } : { ok: false, status: 404, json: async () => null };
  };
});
const C_NHO = NHO + "_1", C_ZALO = "pzl_u_777_42", C_LON = LON + "_9";
const khachNho = (them = {}) => ({
  global_id: "fb-chung-1", customers: [{ name: "Nguyễn Văn A", global_id: "fb-chung-1" }],
  conv_recent_phone_numbers: [{ phone_number: "0901234567", captured: "0901234567", m_id: "m3" }], recent_phone_numbers: ["0901234567"], recent_emails: ["a.nguyen@gmail.com"],
  messages: [
    pg("m1", "Thầy tổng học phí cho mình là 3,060k bao gồm khoá đặc biệt 6 tháng 2800 + sách 260 (FREESHIP) nhen", "2026-12-12T08:00:00"),
    pg("m1b", "STK: 123 Tên chủ tài khoản: LE THI NGUOI GIA Ngân hàng TMCP Á Châu (ACB) Nội dung CK: A _Online", "2026-12-12T08:00:30"),
    pg("m2", "Em cho thầy xin thông tin: sdt, địa chỉ, và gmail để thầy gửi sách và video cho mình nha", "2026-12-12T08:01:00"),
    kh("m3", "0901234567\n12 Hoà Bình, phường 5, quận 11, TP Hồ Chí Minh. Chỉ nhận giờ hành chính", "2026-12-12T08:05:00"),
    kh("m4", "a.nguyen@gmail.com", "2026-12-12T08:06:00"),
  ], ...them });

test("Page nhỏ: phiếu đề xuất lấy SĐT + Gmail của Pancake, chép nguyên tin địa chỉ, suy miền, đọc tiền + tài khoản nhận", async () => {
  kho[C_NHO] = khachNho();
  const r = await M.deXuat({ conv: C_NHO }, AI);
  assert.equal(r.trang, "NHO"); assert.equal(r.nguon, "Page nhỏ"); assert.equal(r.ten, "Nguyễn Văn A"); assert.equal(r.dauChot, true); assert.equal(r.coMaFb, true);
  assert.deepEqual(r.deXuat.sdt, ["0901234567"]); assert.deepEqual(r.deXuat.gmail, ["a.nguyen@gmail.com"]);
  assert.match(r.deXuat.diaChi, /12 Hoà Bình, phường 5, quận 11, TP Hồ Chí Minh\. Chỉ nhận giờ hành chính/);
  assert.equal(r.deXuat.khuVuc, "Miền Nam", "đường Hoà Bình không bị nhầm thành tỉnh Hoà Bình vì tỉnh thật đứng sau");
  assert.equal(r.deXuat.thanhTien, 3060000); assert.equal(r.deXuat.tienSach, 260000);
  assert.equal(r.deXuat.sach, "", "13/12 21:34 thầy: sách là hộp chọn, máy không đoán tên sách"); assert.equal(r.deXuat.coSach, true); assert.equal(r.deXuat.banPdf, false);
  assert.equal(r.deXuat.nganHang, "ACB LE THI NGUOI GIA");
  assert.ok(goi.every((g) => g.method === "GET"), "chỉ đọc Pancake");
  assert.equal(fs.existsSync(H.goc + "/data-private/tao-ho-so/phieu-chot.jsonl"), false, "đề xuất không lưu gì");
});

test("khách ở nước ngoài: chỉ cần Gmail, sách PDF, khu vực Nước ngoài", async () => {
  kho[C_NHO] = { customers: [{ name: "B" }], recent_emails: [], messages: [
    pg("m1", "Em cho thầy xin thông tin: sdt, địa chỉ, và gmail để thầy gửi sách và video cho mình nha", "2026-12-12T08:01:00"),
    kh("m2", "thầy ơi em đang ở nước ngoài nên thầy gửi bản pdf được không ạ, gmail của e b.tran@gmail.com", "2026-12-12T08:02:00"),
    pg("m3", "em ở nước ngoài chưa tiện nhận sách thì thầy sẽ gửi bản mềm PDF cho mình học trước hen", "2026-12-12T08:03:00")] };
  const r = await M.deXuat({ conv: C_NHO }, AI);
  assert.equal(r.deXuat.nuocNgoai, true); assert.equal(r.deXuat.khuVuc, "Nước ngoài"); assert.equal(r.deXuat.sach, ""); assert.equal(r.deXuat.banPdf, true); assert.equal(r.deXuat.diaChi, "");
  assert.deepEqual(r.deXuat.gmail, ["b.tran@gmail.com"], "Pancake chưa bắt Gmail thì dò chữ cho khỏi sót");
  assert.equal((await M.chot({ conv: C_NHO, phieu: { gmail: "b.tran@gmail.com", nuocNgoai: true, khuVuc: "Nước ngoài", sach: "NLCB GRADE 1 (8th) + NLCB GRADE 2-3 (8th) + Flashcards + NLCB (7th)" } }, AI)).ok, true);
  assert.equal((await M.deXuat({ conv: C_NHO }, AI)).daChot.phieu.sach, "NLCB GRADE 1 (8th) + NLCB GRADE 2-3 (8th) + Flashcards + NLCB (7th)", "chọn đủ 4 mục vẫn lưu trọn");
});

test("15/12 thầy: phiếu lưu món đã chọn (Tự học / Sửa bài / Đồng hành) để Page lớn lấy lại; món không có gói thì bỏ", async () => {
  kho[C_NHO] = khachNho();
  assert.equal((await M.chot({ conv: C_NHO, phieu: { gmail: "mon@gmail.com", goi: "20W", mon: 5, monTen: "  Món   Giả " } }, AI)).ok, true);
  let p = (await M.deXuat({ conv: C_NHO }, AI)).daChot.phieu;
  assert.deepEqual([p.goi, p.mon, p.monTen], ["20W", 5, "Món Giả"]);
  assert.equal((await M.chot({ conv: C_NHO, phieu: { gmail: "mon@gmail.com", goi: "", mon: 5, monTen: "Món Giả" } }, AI)).ok, true);
  p = (await M.deXuat({ conv: C_NHO }, AI)).daChot.phieu;
  assert.deepEqual([p.goi, p.mon, p.monTen], ["", null, ""]);
});

test("chốt: phải bấm mới có phiếu; bấm lại là sửa, giữ mã phiếu; chặn vai khác, chặn Page lớn và nhóm Zalo", async () => {
  kho[C_NHO] = khachNho(); kho[C_ZALO] = { customers: [{ name: "Zalo C" }], messages: [] };
  assert.match((await M.chot({ conv: C_NHO, phieu: {} }, AI)).loi, /ít nhất SĐT hoặc Gmail/);
  assert.match((await M.chot({ conv: C_NHO, phieu: { gmail: "sai" } }, AI)).loi, /Gmail chưa đúng/);
  const a = await M.chot({ conv: C_NHO, phieu: { sdt: "0901234567", diaChi: "12 Hoà Bình" } }, AI);
  const b = await M.chot({ conv: C_NHO, phieu: { sdt: "0901234567", diaChi: "12 Hoà Bình, Q11", gmail: "A.Nguyen@Gmail.com" } }, AI);
  assert.equal(a.ok, true); assert.equal(b.sua, true); assert.equal(a.id, b.id);
  const d = await M.deXuat({ conv: C_NHO }, AI);
  assert.equal(d.daChot.phieu.diaChi, "12 Hoà Bình, Q11"); assert.equal(d.daChot.phieu.gmail, "a.nguyen@gmail.com");
  assert.equal((await M.chot({ conv: C_ZALO, phieu: { gmail: "c@gmail.com" } }, AI)).ok, true, "Zalo cá nhân lập phiếu được");
  assert.match((await M.chot({ conv: C_NHO, phieu: { sdt: "1" } }, { ...AI, vai: "cskh" })).loi, /Chỉ Sales/);
  assert.match((await M.chot({ conv: C_LON, phieu: { sdt: "0901234567" } }, AI)).loi, /chỉ lập ở Page nhỏ hoặc Zalo/);
  assert.match((await M.deXuat({ conv: "pzl_g_777_1" }, AI)).loi, /nhóm Zalo/);
  assert.equal((await M.deXuat({ conv: C_LON }, AI)).trang, "LON");
});

test("Page lớn tìm phiếu: mã Facebook chung ⇒ Gmail ⇒ SĐT ⇒ danh sách chờ (tên trùng lên đầu, khác mã Facebook thì loại)", async () => {
  kho[C_NHO] = khachNho(); kho[NHO + "_2"] = khachNho({ global_id: "fb-khac", customers: [{ name: "Trần B", global_id: "fb-khac" }] });
  kho[C_ZALO] = { customers: [{ name: "zalo nick" }], messages: [] }; kho["pzl_u_777_43"] = { customers: [{ name: "Lê D" }], messages: [] };
  await M.chot({ conv: C_NHO, phieu: { sdt: "0901234567", diaChi: "A" } }, AI);
  await M.chot({ conv: NHO + "_2", phieu: { sdt: "0911111111" } }, AI);
  await M.chot({ conv: C_ZALO, phieu: { gmail: "zalo.c@gmail.com", sdt: "0922222222" } }, AI);
  await M.chot({ conv: "pzl_u_777_43", phieu: { sdt: "0933333333" } }, AI);
  // 1. cùng người bên Page lớn (cùng mã Facebook, tên khác cũng khớp)
  kho[C_LON] = { global_id: "fb-chung-1", customers: [{ name: "Tên Khác Hẳn" }], messages: [] };
  let r = await M.tim({ conv: C_LON, gmail: [], ten: "Tên Khác Hẳn" }, AI);
  assert.equal(r.khop.cach, "mã Facebook"); assert.equal(r.khop.phieu.diaChi, "A"); assert.equal(r.khop.nguon, "Page nhỏ");
  // 2. khách Zalo: khớp bằng Gmail có trong hội thoại / ghi chú Page lớn
  kho[C_LON] = { global_id: "fb-moi", customers: [{ name: "Ai Đó" }], messages: [] };
  r = await M.tim({ conv: C_LON, gmail: ["Zalo.C@gmail.com"] }, AI);
  assert.equal(r.khop.cach, "Gmail"); assert.equal(r.khop.nguon, "Zalo");
  // 3. khớp bằng SĐT Pancake bắt được ở Page lớn
  kho[C_LON] = { global_id: "fb-moi", customers: [{ name: "Ai Đó" }], recent_phone_numbers: ["+84933333333"], messages: [] };
  r = await M.tim({ conv: C_LON, gmail: [] }, AI);
  assert.equal(r.khop.cach, "SĐT");
  // 4. không khớp gì ⇒ danh sách chờ: tên trùng lên đầu; phiếu Page nhỏ khác mã Facebook bị loại
  kho[C_LON] = { global_id: "fb-moi", customers: [{ name: "Lê D" }], messages: [] };
  r = await M.tim({ conv: C_LON, gmail: [], ten: "Lê D" }, AI);
  assert.equal(r.khop, undefined); assert.equal(r.cho[0].ten, "Lê D"); assert.equal(r.cho[0].cach, "trùng tên");
  assert.ok(r.cho.every((p) => p.nguon === "Zalo"), "phiếu Page nhỏ có mã Facebook khác thì không phải người này");
  assert.match((await M.tim({ conv: C_NHO }, AI)).loi, /Page lớn/);
});

test("tạo hồ sơ xong ⇒ phiếu được đánh dấu đã dùng: không đưa ra nữa, không sửa được", async () => {
  kho[C_NHO] = khachNho(); kho[C_LON] = { global_id: "fb-chung-1", customers: [{ name: "A" }], messages: [] };
  const a = await M.chot({ conv: C_NHO, phieu: { sdt: "0901234567" } }, AI);
  assert.equal(M.theoId(a.id).nguon, "Page nhỏ"); assert.equal(M.theoId(a.id).nguoi.ten, "Sales 1");
  assert.equal(M.danhDauNoi(a.id, C_LON, "A09999", AI), true);
  assert.equal(M.danhDauNoi(a.id, C_LON, "A09999", AI), false, "đánh dấu 2 lần không ra 2 dòng");
  assert.deepEqual((await M.tim({ conv: C_LON, gmail: [] }, AI)).cho, []);
  assert.match((await M.chot({ conv: C_NHO, phieu: { sdt: "0901234567" } }, AI)).loi, /đã dùng để tạo hồ sơ A09999/);
});

test("đọc tiền và miền", () => {
  assert.equal(M.tienTu("3tr100"), 3100000); assert.equal(M.tienTu("2tr850"), 2850000); assert.equal(M.tienTu("3,060k"), 3060000); assert.equal(M.tienTu("2800k"), 2800000); assert.equal(M.tienTu("3.100.000"), 3100000);
  assert.equal(M.khuVucTu("110 Xuân Đỉnh, Bắc Từ Liêm, Hà Nội"), "Miền Bắc"); assert.equal(M.khuVucTu("K12 Lê Duẩn, Đà Nẵng"), "Miền Trung"); assert.equal(M.khuVucTu("ấp 3, Cần Thơ"), "Miền Nam"); assert.equal(M.khuVucTu("nhà em"), "");
});

test("BÍ THƯ 13/12: nhiều phiếu cùng khớp ⇒ không tự nhận, đưa danh sách cho Sales chọn", async () => {
  kho[C_ZALO] = { customers: [{ name: "Zalo 1" }], messages: [] }; kho["pzl_u_777_43"] = { customers: [{ name: "Zalo 2" }], messages: [] };
  await M.chot({ conv: C_ZALO, phieu: { gmail: "chung@gmail.com" } }, AI);
  await M.chot({ conv: "pzl_u_777_43", phieu: { gmail: "chung@gmail.com", sdt: "0944444444" } }, AI);
  kho[C_LON] = { global_id: "fb-x", customers: [{ name: "Ai Đó" }], messages: [] };
  const r = await M.tim({ conv: C_LON, gmail: ["chung@gmail.com"] }, AI);
  assert.equal(r.khop, undefined); assert.equal(r.nhieu, true); assert.equal(r.cho.length, 2); assert.equal(r.cho[0].cach, "trùng Gmail");
});

test("nhật ký máy chủ không in SĐT, Gmail, địa chỉ của phiếu", () => {
  const ma = fs.readFileSync(new URL("../server/server.mjs", import.meta.url), "utf8");
  const dong = ma.split("\n").find((l) => l.includes('viec === "phieu-chot"'));
  assert.ok(dong && dong.includes("maskId(") && !/b\.phieu/.test(dong));
});

test("13/12 20:57 thầy thử Zalo: địa chỉ gõ gọn, không có chữ phường/quận/đường, vẫn nhận; tin chỉ có Gmail hay chỉ có số thì không", async () => {
  kho[C_ZALO] = { customers: [{ name: "Zalo" }], conv_recent_phone_numbers: [{ phone_number: "0901234567", m_id: "m2" }], recent_emails: ["z@gmail.com"], messages: [
    pg("m1", "STK: 1 Tên chủ tài khoản: LE THI NGUOI GIA Ngân hàng ACB", "2026-12-13T08:00:00"),
    kh("m2", "45 trần văn giả , tân giả , tphcm\n0901234567\nz@gmail.com", "2026-12-13T08:05:00"),
    kh("m3", "z@gmail.com", "2026-12-13T08:06:00"), kh("m4", "0901234567", "2026-12-13T08:07:00"), kh("m5", "ok thầy", "2026-12-13T08:08:00")] };
  const r = await M.deXuat({ conv: C_ZALO }, AI);
  assert.equal(r.deXuat.diaChi, "45 trần văn giả, tân giả, tphcm", "13/12 21:21 thầy: ô địa chỉ không chép lại SĐT và Gmail"); assert.equal(r.deXuat.khuVuc, "Miền Nam");
  kho[C_ZALO].messages = [pg("m1", "Em cho thầy xin thông tin: sdt, địa chỉ, và gmail", "2026-12-13T08:00:00"), kh("m3", "z@gmail.com", "2026-12-13T08:06:00"), kh("m4", "0901234567", "2026-12-13T08:07:00"), kh("m5", "dạ để em gửi sau nha thầy", "2026-12-13T08:08:00")];
  assert.equal((await M.deXuat({ conv: C_ZALO }, AI)).deXuat.diaChi, "");
  kho[C_ZALO].messages = [kh("m6", "12/5 Lê Lợi", "2026-12-13T08:09:00"), kh("m7", "mai em học được chưa thầy", "2026-12-13T08:10:00")];
  assert.equal((await M.deXuat({ conv: C_ZALO }, AI)).deXuat.diaChi, "", "số nhà + tên đường trơ trọi, không có gì khác đi kèm, thì chưa đủ chắc");
});

test("13/12 21:21 thầy (máy điền dư): SĐT, Gmail lấy cái khách VỪA GỬI trong tin, không lấy số cũ trong lịch sử Pancake", async () => {
  const cu = ["0811111111", "0822222222", "0833333333", "0844444444", "0855555555"];
  kho[C_ZALO] = { customers: [{ name: "Zalo" }], recent_phone_numbers: cu, recent_emails: ["cu@gmail.com"], messages: [
    pg("m1", "STK: 1 Tên chủ tài khoản: LE THI NGUOI GIA Ngân hàng ACB", "2026-11-28T08:00:00"),
    kh("m2", "45 trần văn giả , tân giả , tphcm\n0638000111\nMoi@Gmail.com", "2026-12-13T08:05:00"), pg("m3", "ok", "2026-12-13T08:06:00")] };
  let d = (await M.deXuat({ conv: C_ZALO }, AI)).deXuat;
  assert.equal(d.sdt[0], "0638000111", "số trong tin khách, kể cả khi Pancake chưa bắt"); assert.equal(d.sdtTuTin, true);
  assert.equal(d.sdt.length, 4, "số cũ chỉ đưa tối đa 3 gợi ý"); assert.equal(d.gmail[0], "moi@gmail.com"); assert.equal(d.diaChi, "45 trần văn giả, tân giả, tphcm");
  // khách chưa gửi số nào trong lượt này, Pancake có nhiều số cũ ⇒ không tự điền
  kho[C_ZALO].messages = [kh("m2", "dạ em đăng ký nha thầy", "2026-12-13T08:05:00")];
  d = (await M.deXuat({ conv: C_ZALO }, AI)).deXuat;
  assert.equal(d.sdtTuTin, false); assert.equal(d.sdt.length, 4);
  // Pancake chỉ có đúng một số ⇒ dùng được
  kho[C_ZALO].recent_phone_numbers = ["0811111111"];
  d = (await M.deXuat({ conv: C_ZALO }, AI)).deXuat;
  assert.equal(d.sdtTuTin, true); assert.deepEqual(d.sdt, ["0811111111"]);
});

test("tin khách báo tài khoản ngân hàng không bị coi là địa chỉ", async () => {
  kho[C_ZALO] = { customers: [{ name: "Zalo" }], messages: [kh("m1", "123456789, Nguyen Van Gia, Vcb hcm", "2026-12-13T08:05:00")] };
  assert.equal((await M.deXuat({ conv: C_ZALO }, AI)).deXuat.diaChi, "");
});

test("gọn địa chỉ: bỏ SĐT, Gmail và nhãn; giữ tên người nhận và ghi chú nhận hàng", () => {
  assert.equal(M.gonDiaChi("Sđt: 0901 234 567\nĐc: 5/8, đường B4, phường Tây Giả, tpHCM\nGmail: x@gmail.com"), "5/8, đường B4, phường Tây Giả, tpHCM");
  assert.equal(M.gonDiaChi("Lan 0901234567, Email: x@y.com, 218 Nguyễn Văn Giả, HCM (giao giờ hành chính 8h-17h)"), "Lan, 218 Nguyễn Văn Giả, HCM (giao giờ hành chính 8h-17h)");
  assert.equal(M.gonDiaChi("Họ tên: Nguyễn Văn A\nSđt: +84 901 234 567\nĐịa chỉ: Lô D 7.05, chung cư Giả 2"), "Họ tên: Nguyễn Văn A, Lô D 7.05, chung cư Giả 2");
  assert.equal(M.gonDiaChi("12 Hoà Bình, phường 5, quận 11. Người nhận là Dung, chỉ nhận giờ hành chính"), "12 Hoà Bình, phường 5, quận 11. Người nhận là Dung, chỉ nhận giờ hành chính");
  assert.deepEqual(M.sdtTrong("nhà số 12345678 đường 9, gọi 0901.234.567 hoặc +84 912 345 678"), ["0901234567", "0912345678"]);
});

test("13/12 21:40 thầy: phiếu có GÓI và máy tự ra tiền (đọc từ câu Sales báo; thành tiền = học phí + tiền sách)", async () => {
  kho[C_NHO] = khachNho();
  const d = (await M.deXuat({ conv: C_NHO }, AI)).deXuat;
  assert.equal(d.goi, "20W"); assert.equal(d.hocPhi, 2800000); assert.equal(d.tienSach, 260000); assert.equal(d.khacNlcb, false);
  const doc = async (cau) => { kho[C_NHO] = khachNho(); kho[C_NHO].messages[0] = pg("m1", cau, "2026-12-12T08:00:00"); return (await M.deXuat({ conv: C_NHO }, AI)).deXuat; };
  let x = await doc("Thầy tổng học phí cho mình là 2000k bao gồm khoá 8w là 1700k + sách 300 (FREESHIP) nhen"); assert.equal(x.goi, "8W"); assert.equal(x.hocPhi, 1700000);
  x = await doc("Thầy tổng học phí cho mình là 2800k bao gồm khoá 20t là 2540k + sách 260 (FREESHIP) nhen"); assert.equal(x.goi, "20W"); assert.equal(x.hocPhi, 2540000);
  // 15/12: khoá Đồng hành / Tự học (số liệu giả)
  x = await doc("Thầy tổng học phí cho mình là 1000k bao gồm khoá đồng hành 6 tháng là 900k + sách 100 nhen"); assert.equal(x.goi, "DH");
  x = await doc("Thầy tổng học phí cho mình là 1000k bao gồm khoá tự học 6 tháng là 900k + sách 100 nhen"); assert.equal(x.goi, "TH");
  x = await doc("Thầy tổng học phí cho mình là 1300k bao gồm khoá videocall 1 tháng là 1000k + sách 300 (FREESHIP) nhen"); assert.equal(x.goi, ""); assert.equal(x.khacNlcb, true);
  // chốt: thành tiền phải bằng học phí + tiền sách; gói không có trong luat-goi.json thì bỏ
  // BÍ THƯ: số trên khung khác học phí + tiền sách ⇒ chặn, không tự sửa rồi lưu
  const lech = await M.chot({ conv: C_NHO, phieu: { sdt: "0901234567", goi: "20W", hocPhi: 2800000, tienSach: 260000, thanhTien: 3000000 } }, AI);
  assert.match(lech.loi, /không bằng học phí \+ tiền sách/); assert.equal((await M.deXuat({ conv: C_NHO }, AI)).daChot, null);
  await M.chot({ conv: C_NHO, phieu: { sdt: "0901234567", goi: "20W", hocPhi: 2800000, tienSach: 260000, thanhTien: 3060000 } }, AI);
  let p = (await M.deXuat({ conv: C_NHO }, AI)).daChot.phieu;
  assert.equal(p.goi, "20W"); assert.equal(p.hocPhi, 2800000); assert.equal(p.thanhTien, 3060000);
  await M.chot({ conv: C_NHO, phieu: { sdt: "0901234567", goi: "99W", hocPhi: -5 } }, AI);
  p = (await M.deXuat({ conv: C_NHO }, AI)).daChot.phieu; assert.equal(p.goi, ""); assert.equal(p.hocPhi, 0);
});

test("14/12: phiếu đã dùng, Sales báo học phí lần nữa ⇒ lập được phiếu mới (mã khác), Page lớn nhận phiếu mới; chưa có dấu hiệu mới thì vẫn khoá", async () => {
  kho[C_ZALO] = { customers: [{ name: "Zalo C" }], messages: [pg("z1", "Tổng học phí khoá 20 tuần 2,800k", "2026-12-12T08:00:00")] };
  kho[C_LON] = { customers: [{ name: "Zalo C" }], recent_emails: ["c.zalo@example.com"], messages: [] };
  const phieu = { gmail: "c.zalo@example.com", sdt: "0900000009" };
  const a = await M.chot({ conv: C_ZALO, phieu }, AI);
  assert.equal(M.danhDauNoi(a.id, C_LON, "A09999", AI), true);
  assert.equal((await M.deXuat({ conv: C_ZALO }, AI)).daChot.daNoi, true);
  assert.match((await M.chot({ conv: C_ZALO, phieu }, AI)).loi, /đã dùng/);
  kho[C_ZALO].messages.push(pg("z2", "Tổng học phí khoá 12 tuần 2,400k", new Date(Date.now() + 60e3).toISOString().slice(0, 19)));
  const d = await M.deXuat({ conv: C_ZALO }, AI);
  assert.equal(d.daChot, null); assert.equal(d.dauChot, true); assert.equal(d.deXuat.goi, "12W");
  const b = await M.chot({ conv: C_ZALO, phieu: { ...phieu, goi: "12W" } }, AI);
  assert.equal(b.ok, true); assert.equal(b.sua, false); assert.notEqual(b.id, a.id);
  assert.equal((await M.tim({ conv: C_LON }, AI)).khop.id, b.id);
  assert.equal((await M.chot({ conv: C_ZALO, phieu: { ...phieu, goi: "8W" } }, AI)).sua, true, "phiếu mới chưa dùng thì sửa được, giữ mã");
});

test("14/12 thầy: khách dặn giao hàng ⇒ tự vào ô Ghi chú; câu gõ dở được gõ lại thì bỏ khúc dở; không lẫn với địa chỉ", async () => {
  kho[C_NHO] = { customers: [{ name: "A" }], messages: [
    pg("m1", "Em cho thầy xin thông tin: sdt, địa chỉ, và gmail để thầy gửi sách và video cho mình nha", "2026-12-14T04:00:00"),
    kh("m2", "0900000001", "2026-12-14T04:01:00"), kh("m3", "Chung cư Giả tháp A, TPHCM", "2026-12-14T04:02:00"),
    kh("m4", "yêu cầu ko gửi trong giờ hành chính nhé thầy, tôi ko có", "2026-12-14T04:03:00"),
    kh("m5", "khach.gia@example.com", "2026-12-14T04:04:00"), kh("m6", "tôi ko có nhà", "2026-12-14T04:05:00"),
    pg("m7", "Thầy tổng học phí cho mình là 3,060k bao gồm khoá đặc biệt 6 tháng 2800 + sách 260 (FREESHIP) nhen", "2026-12-14T04:06:00")] };
  const r = (await M.deXuat({ conv: C_NHO }, AI)).deXuat;
  assert.equal(r.diaChi, "Chung cư Giả tháp A, TPHCM");
  assert.equal(r.ghiChu, "yêu cầu ko gửi trong giờ hành chính nhé thầy; tôi ko có nhà");
  assert.equal(r.tienSach, 260000); assert.equal(r.thanhTien, 3060000);
});

test("14/12: lời dặn giao hàng — nhận đúng, không bắt nhầm", () => {
  const d = (...t) => M.danGiao(t.map((text) => ({ text })));
  for (const t of ["giao sau 17h giúp em", "gọi trước khi giao nha thầy", "người nhận là Dung", "gửi bảo vệ giúp em nhé", "trong gio hanh chinh nhe", "giao cuối tuần giúp chị"]) assert.equal(d(t), t);
  for (const t of ["em sẽ nhắn thầy sau nhé", "thầy nhắn giúp em qua số này", "học online được không nha thầy", "em có đàn ở nhà rồi", "bao giờ giao sách vậy thầy?", "buổi tối em gửi clip ạ", "dạ em chuyển khoản sau 5h nha"]) assert.equal(d(t), "", t);
});

test("14/12: câu chào đứng riêng một dòng không dính vào Địa chỉ; tên người nhận và lời dặn cùng dòng địa chỉ thì giữ", () => {
  assert.equal(M.gonDiaChi("E gửi thầy\nSdt 0900000001\n9 duong gia, quan gia\nmail: khach.gia@example.com"), "9 duong gia, quan gia");
  assert.equal(M.gonDiaChi("Dạ em gửi thầy ạ\n12 Đường Giả, Quận 3"), "12 Đường Giả, Quận 3");
  assert.equal(M.gonDiaChi("Chị Giả\n12 Đường Giả, gửi cô Lan giúp em"), "Chị Giả, 12 Đường Giả, gửi cô Lan giúp em");
});

test("14/12 12:37 thầy: xưng hô chọn trên phiếu — máy đoán kèm nguồn đoán, lưu nguyên chữ Sales chọn, Page lớn nhận được", async () => {
  kho[C_NHO] = khachNho({ gender: "female" });
  assert.deepEqual((await M.deXuat({ conv: C_NHO }, AI)).deXuat.xungHo, { x: "chị", tu: "giới tính" });
  kho[C_NHO] = khachNho({ gender: "female", notes: [{ message: "xưng cô" }, { message: "xưng bác", removed_at: "2026-12-12" }] });
  assert.deepEqual((await M.deXuat({ conv: C_NHO }, AI)).deXuat.xungHo, { x: "cô", tu: "ghi chú" }, "ghi chú đã xoá thì bỏ qua");
  kho[C_NHO] = khachNho();
  assert.equal((await M.deXuat({ conv: C_NHO }, AI)).deXuat.xungHo, null, "không có gì để đoán thì để trống");

  const phieu = { sdt: "0901234567", gmail: "a.nguyen@gmail.com" };
  assert.match((await M.chot({ conv: C_NHO, phieu: { ...phieu, xung: "chị <b>" } }, AI)).loi, /Xưng hô chỉ gồm chữ/);
  assert.match((await M.chot({ conv: C_NHO, phieu: { ...phieu, xung: "x".repeat(21) } }, AI)).loi, /tối đa 20 ký tự/);
  assert.equal((await M.chot({ conv: C_NHO, phieu: { ...phieu, xung: "sư cô" } }, AI)).ok, true);
  assert.equal((await M.deXuat({ conv: C_NHO }, AI)).daChot.phieu.xung, "sư cô");
  kho[C_LON] = { global_id: "fb-chung-1", customers: [{ name: "Nguyễn Văn A", global_id: "fb-chung-1" }], messages: [] };
  assert.equal((await M.tim({ conv: C_LON }, AI)).khop.phieu.xung, "sư cô");
  assert.equal((await M.chot({ conv: C_NHO, phieu }, AI)).ok, true, "khung bản cũ chưa có ô này vẫn chốt được");
});
