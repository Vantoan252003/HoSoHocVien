// Kiểm PHIẾU CHỐT ở Page nhỏ / Zalo (13/12/2026 thầy duyệt: "sales bấm chốt mới thành phiếu"). Chạy: npm test
// Mã thật server/phieu-chot.mjs trong hộp cát, Pancake GIẢ. Không đọc Pancake thật, không đụng dữ liệu thật.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const LON = "999", NHO = "555", ZALO = "pzl_777";
const H = hopCat(["server/phieu-chot.mjs", "server/tao-ho-so.mjs", "server/ghi-chu-don.mjs", "server/ghi-chu-pancake.mjs", "server/ho-so-tu-pancake.mjs", "server/doan-goi.mjs", "data/giao-trinh/nlcb-7.json"], {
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
  conv_recent_phone_numbers: [{ phone_number: "0987654321", captured: "0987654321", m_id: "m3" }], recent_phone_numbers: ["0987654321"], recent_emails: ["a.nguyen@gmail.com"],
  messages: [
    pg("m1", "Thầy tổng học phí cho mình là 3,060k bao gồm khoá đặc biệt 6 tháng 2800 + sách 260 (FREESHIP) nhen", "2026-12-12T08:00:00"),
    pg("m1b", "STK: 123 Tên chủ tài khoản: LE THI NGUOI GIA Ngân hàng TMCP Á Châu (ACB) Nội dung CK: A _Online", "2026-12-12T08:00:30"),
    pg("m2", "Em cho thầy xin thông tin: sdt, địa chỉ, và gmail để thầy gửi sách và video cho mình nha", "2026-12-12T08:01:00"),
    kh("m3", "0987654321\n12 Hoà Bình, phường 5, quận 11, TP Hồ Chí Minh. Chỉ nhận giờ hành chính", "2026-12-12T08:05:00"),
    kh("m4", "a.nguyen@gmail.com", "2026-12-12T08:06:00"),
  ], ...them });

test("Page nhỏ: phiếu đề xuất lấy SĐT + Gmail của Pancake, chép nguyên tin địa chỉ, suy miền, đọc tiền + tài khoản nhận", async () => {
  kho[C_NHO] = khachNho();
  const r = await M.deXuat({ conv: C_NHO }, AI);
  assert.equal(r.trang, "NHO"); assert.equal(r.nguon, "Page nhỏ"); assert.equal(r.ten, "Nguyễn Văn A"); assert.equal(r.dauChot, true); assert.equal(r.coMaFb, true);
  assert.deepEqual(r.deXuat.sdt, ["0987654321"]); assert.deepEqual(r.deXuat.gmail, ["a.nguyen@gmail.com"]);
  // 19/12 câu 28: lời dặn trong tin địa chỉ sang Ghi chú (loại Vận đơn), ô Địa chỉ chỉ còn địa chỉ
  assert.equal(r.deXuat.diaChi, "12 Hoà Bình, phường 5, quận 11, TP Hồ Chí Minh");
  assert.deepEqual(r.deXuat.ghiChuDong, [{ loai: "van-don", noiDung: "Chỉ nhận giờ hành chính" }]); assert.equal(r.deXuat.ghiChu, "Chỉ nhận giờ hành chính");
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
  const a = await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321", diaChi: "12 Hoà Bình" } }, AI);
  const b = await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321", diaChi: "12 Hoà Bình, Q11", gmail: "A.Nguyen@Gmail.com" } }, AI);
  assert.equal(a.ok, true); assert.equal(b.sua, true); assert.equal(a.id, b.id);
  const d = await M.deXuat({ conv: C_NHO }, AI);
  assert.equal(d.daChot.phieu.diaChi, "12 Hoà Bình, Q11"); assert.equal(d.daChot.phieu.gmail, "a.nguyen@gmail.com");
  assert.equal((await M.chot({ conv: C_ZALO, phieu: { gmail: "c@gmail.com" } }, AI)).ok, true, "Zalo cá nhân lập phiếu được");
  assert.match((await M.chot({ conv: C_NHO, phieu: { sdt: "1" } }, { ...AI, vai: "cskh" })).loi, /Chỉ Sales/);
  assert.match((await M.chot({ conv: C_LON, phieu: { sdt: "0987654321" } }, AI)).loi, /chỉ lập ở Page nhỏ hoặc Zalo/);
  assert.match((await M.deXuat({ conv: "pzl_g_777_1" }, AI)).loi, /nhóm Zalo/);
  assert.equal((await M.deXuat({ conv: C_LON }, AI)).trang, "LON");
});

test("Page lớn tìm phiếu: mã Facebook chung ⇒ Gmail ⇒ SĐT ⇒ danh sách chờ (tên trùng lên đầu, khác mã Facebook thì loại)", async () => {
  kho[C_NHO] = khachNho(); kho[NHO + "_2"] = khachNho({ global_id: "fb-khac", customers: [{ name: "Trần B", global_id: "fb-khac" }] });
  kho[C_ZALO] = { customers: [{ name: "zalo nick" }], messages: [] }; kho["pzl_u_777_43"] = { customers: [{ name: "Lê D" }], messages: [] };
  await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321", diaChi: "A" } }, AI);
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
  const a = await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321" } }, AI);
  assert.equal(M.theoId(a.id).nguon, "Page nhỏ"); assert.equal(M.theoId(a.id).nguoi.ten, "Sales 1");
  assert.equal(M.danhDauNoi(a.id, C_LON, "A09999", AI), true);
  assert.equal(M.danhDauNoi(a.id, C_LON, "A09999", AI), false, "đánh dấu 2 lần không ra 2 dòng");
  assert.deepEqual((await M.tim({ conv: C_LON, gmail: [] }, AI)).cho, []);
  assert.match((await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321" } }, AI)).loi, /đã dùng để tạo hồ sơ A09999/);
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
  kho[C_ZALO] = { customers: [{ name: "Zalo" }], conv_recent_phone_numbers: [{ phone_number: "0987654321", m_id: "m2" }], recent_emails: ["z@gmail.com"], messages: [
    pg("m1", "STK: 1 Tên chủ tài khoản: LE THI NGUOI GIA Ngân hàng ACB", "2026-12-13T08:00:00"),
    kh("m2", "45 trần văn giả , tân giả , tphcm\n0987654321\nz@gmail.com", "2026-12-13T08:05:00"),
    kh("m3", "z@gmail.com", "2026-12-13T08:06:00"), kh("m4", "0987654321", "2026-12-13T08:07:00"), kh("m5", "ok thầy", "2026-12-13T08:08:00")] };
  const r = await M.deXuat({ conv: C_ZALO }, AI);
  assert.equal(r.deXuat.diaChi, "45 trần văn giả, tân giả, tphcm", "13/12 21:21 thầy: ô địa chỉ không chép lại SĐT và Gmail"); assert.equal(r.deXuat.khuVuc, "Miền Nam");
  kho[C_ZALO].messages = [pg("m1", "Em cho thầy xin thông tin: sdt, địa chỉ, và gmail", "2026-12-13T08:00:00"), kh("m3", "z@gmail.com", "2026-12-13T08:06:00"), kh("m4", "0987654321", "2026-12-13T08:07:00"), kh("m5", "dạ để em gửi sau nha thầy", "2026-12-13T08:08:00")];
  assert.equal((await M.deXuat({ conv: C_ZALO }, AI)).deXuat.diaChi, "");
  kho[C_ZALO].messages = [kh("m6", "12/5 Lê Lợi", "2026-12-13T08:09:00"), kh("m7", "mai em học được chưa thầy", "2026-12-13T08:10:00")];
  assert.equal((await M.deXuat({ conv: C_ZALO }, AI)).deXuat.diaChi, "", "số nhà + tên đường trơ trọi, không có gì khác đi kèm, thì chưa đủ chắc");
});

test("13/12 21:21 thầy (máy điền dư): SĐT, Gmail lấy cái khách VỪA GỬI trong tin, không lấy số cũ trong lịch sử Pancake", async () => {
  const cu = ["0811111111", "0822222222", "0833333333", "0844444444", "0855555555"];
  kho[C_ZALO] = { customers: [{ name: "Zalo" }], recent_phone_numbers: cu, recent_emails: ["cu@gmail.com"], messages: [
    pg("m1", "STK: 1 Tên chủ tài khoản: LE THI NGUOI GIA Ngân hàng ACB", "2026-11-28T08:00:00"),
    kh("m2", "45 trần văn giả , tân giả , tphcm\n0638000111\n Moi@Gmail.com", "2026-12-13T08:05:00"), pg("m3", "ok", "2026-12-13T08:06:00")] };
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
  assert.equal(M.gonDiaChi("Sđt: 0987 654 321\nĐc: 5/8, đường B4, phường Tây Giả, tpHCM\nGmail: x@gmail.com"), "5/8, đường B4, phường Tây Giả, tpHCM");
  assert.equal(M.gonDiaChi("Lan 0987654321, Email: x@y.com, 218 Nguyễn Văn Giả, HCM (giao giờ hành chính 8h-17h)"), "Lan, 218 Nguyễn Văn Giả, HCM (giao giờ hành chính 8h-17h)");
  assert.equal(M.gonDiaChi("Họ tên: Nguyễn Văn A\nSđt: +84 987 654 321\nĐịa chỉ: Lô D 7.05, chung cư Giả 2"), "Họ tên: Nguyễn Văn A, Lô D 7.05, chung cư Giả 2");
  assert.equal(M.gonDiaChi("12 Hoà Bình, phường 5, quận 11. Người nhận là Dung, chỉ nhận giờ hành chính"), "12 Hoà Bình, phường 5, quận 11. Người nhận là Dung, chỉ nhận giờ hành chính");
  assert.deepEqual(M.sdtTrong("nhà số 12345678 đường 9, gọi 0987.654.321 hoặc +84 912 345 678"), ["0987654321", "0912345678"]);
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
  const lech = await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321", goi: "20W", hocPhi: 2800000, tienSach: 260000, thanhTien: 3000000 } }, AI);
  assert.match(lech.loi, /không bằng học phí \+ tiền sách/); assert.equal((await M.deXuat({ conv: C_NHO }, AI)).daChot, null);
  await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321", goi: "20W", hocPhi: 2800000, tienSach: 260000, thanhTien: 3060000 } }, AI);
  let p = (await M.deXuat({ conv: C_NHO }, AI)).daChot.phieu;
  assert.equal(p.goi, "20W"); assert.equal(p.hocPhi, 2800000); assert.equal(p.thanhTien, 3060000);
  await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321", goi: "99W", hocPhi: -5 } }, AI);
  p = (await M.deXuat({ conv: C_NHO }, AI)).daChot.phieu; assert.equal(p.goi, ""); assert.equal(p.hocPhi, 0);
});

test("14/12: phiếu đã dùng, Sales báo học phí lần nữa ⇒ lập được phiếu mới (mã khác), Page lớn nhận phiếu mới; chưa có dấu hiệu mới thì vẫn khoá", async () => {
  kho[C_ZALO] = { customers: [{ name: "Zalo C" }], messages: [pg("z1", "Tổng học phí khoá 20 tuần 2,800k", "2026-12-12T08:00:00")] };
  kho[C_LON] = { customers: [{ name: "Zalo C" }], recent_emails: ["c.zalo@example.com"], messages: [] };
  const phieu = { gmail: "c.zalo@example.com", sdt: "0955555555" };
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
    kh("m2", "0966666666", "2026-12-14T04:01:00"), kh("m3", "Chung cư Giả tháp A, TPHCM", "2026-12-14T04:02:00"),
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
  assert.equal(M.gonDiaChi("E gửi thầy\nSdt 0966666666\n9 duong gia, quan gia\nmail: khach.gia@example.com"), "9 duong gia, quan gia");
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

  const phieu = { sdt: "0987654321", gmail: "a.nguyen@gmail.com" };
  assert.match((await M.chot({ conv: C_NHO, phieu: { ...phieu, xung: "chị <b>" } }, AI)).loi, /Xưng hô chỉ gồm chữ/);
  assert.match((await M.chot({ conv: C_NHO, phieu: { ...phieu, xung: "x".repeat(21) } }, AI)).loi, /tối đa 20 ký tự/);
  assert.equal((await M.chot({ conv: C_NHO, phieu: { ...phieu, xung: "sư cô" } }, AI)).ok, true);
  assert.equal((await M.deXuat({ conv: C_NHO }, AI)).daChot.phieu.xung, "sư cô");
  kho[C_LON] = { global_id: "fb-chung-1", customers: [{ name: "Nguyễn Văn A", global_id: "fb-chung-1" }], messages: [] };
  assert.equal((await M.tim({ conv: C_LON }, AI)).khop.phieu.xung, "sư cô");
  assert.equal((await M.chot({ conv: C_NHO, phieu }, AI)).ok, true, "khung bản cũ chưa có ô này vẫn chốt được");
});

test("19/12 thầy thử Page nhỏ: khách gửi 3 tin liền (SĐT, địa chỉ KHÔNG có chữ \"địa chỉ\", Gmail) ⇒ phiếu tự điền đủ cả ba", async () => {
  const hoi = pg("p1", "Em cho thầy xin sdt, địa chỉ, và gmail để thầy gửi sách cho mình nha", "2026-12-19T03:50:00");
  // Pancake không bắt được số nào: SĐT, Gmail phải lấy từ chính tin khách gửi.
  kho[C_NHO] = { customers: [{ name: "Khách Giả" }], messages: [
    hoi,
    kh("k1", "Dạ sdt 0977777777", "2026-12-19T03:53:00"),
    kh("k2", "357/21B Nguyễn Văn Giả, Phú Hữu Giả", "2026-12-19T03:53:20"),
    kh("k3", "khach.gia157@example.com", "2026-12-19T03:53:40"),
  ] };
  const r = (await M.deXuat({ conv: C_NHO }, AI)).deXuat;
  assert.deepEqual(r.sdt, ["0977777777"]); assert.equal(r.sdtTuTin, true);
  assert.deepEqual(r.gmail, ["khach.gia157@example.com"]);
  assert.equal(r.diaChi, "357/21B Nguyễn Văn Giả, Phú Hữu Giả");
  assert.equal(r.khuVuc, "", "không có tên tỉnh, quận ⇒ khu vực để trống, không đoán");

  // số nhà thường (không hẻm) + tên đường, phẩy, tên phường: vẫn nhận nhờ đứng ngay sau câu xin thông tin
  kho[C_NHO].messages = [hoi, kh("k1", "Dạ sdt 0977777777", "2026-12-19T03:53:00"), kh("k2", "45 Lê Giả Lập, Bến Giả", "2026-12-19T03:53:20")];
  assert.equal((await M.deXuat({ conv: C_NHO }, AI)).deXuat.diaChi, "45 Lê Giả Lập, Bến Giả");
  // số kiểu hẻm có tên tỉnh ⇒ suy miền như cũ
  kho[C_NHO].messages = [hoi, kh("k2", "12/3A Trần Giả, Ninh Kiều, Cần Thơ", "2026-12-19T03:53:20")];
  assert.equal((await M.deXuat({ conv: C_NHO }, AI)).deXuat.khuVuc, "Miền Nam");

  // không bắt nhầm: ngày tháng, giờ, câu trả lời thường, tin chỉ có SĐT
  for (const text of ["20/12 em bắt đầu học được không ạ", "5/1/2027 em mới rảnh, thầy giữ chỗ giúp em", "Dạ vâng ạ, em gửi liền", "12 tuổi, bé học lớp 6", "Dạ sdt 0977777777"]) {
    kho[C_NHO].messages = [hoi, kh("k9", text, "2026-12-19T03:55:00")];
    assert.equal((await M.deXuat({ conv: C_NHO }, AI)).deXuat.diaChi, "", text);
  }
  // trước câu xin thông tin thì không cộng điểm "trả lời câu xin": tin cũ kiểu "45 Lê Giả Lập, Bến Giả" không bị chép
  kho[C_NHO].messages = [kh("k0", "45 Lê Giả Lập, Bến Giả", "2026-12-19T03:40:00"), hoi];
  assert.equal((await M.deXuat({ conv: C_NHO }, AI)).deXuat.diaChi, "");
});

test("19/12 thầy: phiếu đã dùng để tạo hồ sơ biến khỏi ô tìm phiếu và danh sách chờ, nhưng dữ liệu + mã hồ sơ vẫn giữ để tra (xoá mềm)", async () => {
  kho[C_NHO] = khachNho(); kho[C_LON] = { global_id: "fb-chung-1", customers: [{ name: "Nguyễn Văn A" }], messages: [] };
  const a = await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321", gmail: "a.nguyen@gmail.com" } }, AI);
  assert.equal((await M.tim({ conv: C_LON, gmail: ["a.nguyen@gmail.com"] }, AI)).khop.id, a.id, "trước khi tạo: tìm thấy");
  M.danhDauNoi(a.id, C_LON, "A09998", AI);
  const sau = await M.tim({ conv: C_LON, gmail: ["a.nguyen@gmail.com"], sdt: ["0987654321"], ten: "Nguyễn Văn A" }, AI);
  assert.equal(sau.khop, undefined); assert.deepEqual(sau.cho, [], "không còn trong danh sách nào");
  assert.equal(M.theoId(a.id).daNoi.ma, "A09998", "liên kết phiếu ↔ hồ sơ còn tra được");
  assert.equal(fs.readFileSync(H.goc + "/data-private/tao-ho-so/phieu-chot.jsonl", "utf8").includes("0987654321"), true, "không xoá cứng");
});

test("19/12 thầy: Huỷ phiếu (không có Hoàn tác 10 giây) — xoá mềm, ra khỏi mọi danh sách; phiếu đã dùng thì không huỷ được", async () => {
  kho[C_NHO] = khachNho(); kho[C_LON] = { global_id: "fb-chung-1", customers: [{ name: "A" }], messages: [] };
  const so = () => fs.readFileSync(H.goc + "/data-private/tao-ho-so/phieu-chot.jsonl", "utf8").split("\n").filter(Boolean).length;
  assert.match(M.huy({ id: "x", conv: C_NHO }, { ...AI, vai: "gv" }).loi, /Chỉ Sales/);

  const a = await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321", gmail: "a.nguyen@gmail.com" } }, AI);
  await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321", gmail: "a.nguyen@gmail.com", ghiChu: "sửa lần 2" } }, AI);
  const truoc = so();
  assert.deepEqual(M.huy({ id: a.id, conv: C_NHO }, AI), { ok: true });
  assert.equal(so(), truoc + 1, "chỉ thêm một dòng, không xoá dòng nào");
  assert.equal((await M.deXuat({ conv: C_NHO }, AI)).daChot, null, "Page nhỏ: về phiếu chưa lưu");
  assert.equal(M.theoId(a.id), null);
  const t = await M.tim({ conv: C_LON, gmail: ["a.nguyen@gmail.com"], sdt: ["0987654321"] }, AI);
  assert.equal(t.khop, undefined); assert.deepEqual(t.cho, [], "Page lớn: không tìm thấy");
  const lai = M.huy({ id: a.id, conv: C_NHO }, AI); // Uỷ ban lượt 26c: huỷ rồi ⇒ báo ai huỷ, lúc nào
  assert.match(lai.loi, /^Sales 1 đã huỷ phiếu này lúc \d\d\/\d\d \d\d:\d\d\.$/); assert.equal(lai.daHuy, true);
  assert.match(M.huy({ id: a.id, conv: "555_khac" }, AI).loi, /Không còn phiếu này/, "đúng phiếu của đúng hội thoại");
  const b = await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321" } }, AI);
  assert.notEqual(b.id, a.id, "chốt lại ⇒ mã phiếu mới"); assert.equal(b.sua, false);

  // phiếu đã dùng để tạo hồ sơ ⇒ không huỷ được; Page nhỏ thấy mã hồ sơ
  M.danhDauNoi(b.id, C_LON, "A09997", AI);
  assert.match(M.huy({ id: b.id, conv: C_NHO }, AI).loi, /đã dùng để tạo hồ sơ A09997, không huỷ được/);
  const dc = (await M.deXuat({ conv: C_NHO }, AI)).daChot;
  assert.equal(dc.daNoi, true); assert.equal(dc.maHoSo, "A09997");
});

test("Uỷ ban lượt 26: địa chỉ gõ gọn nhận đúng; câu giờ, tuổi, tiền, buổi, lớp, ngày không vào ô Địa chỉ, cũng không thắng địa chỉ thật", async () => {
  const hoi = pg("p1", "Bạn gửi thầy xin sđt, địa chỉ nhận sách và gmail nhé", "2026-12-19T04:00:00");
  const ra = async (...ds) => { kho[C_NHO] = { customers: [{ name: "Khách Thử" }], messages: [hoi, kh("k1", "0988888888", "2026-12-19T04:02:00"),
    ...ds.map((t, i) => kh("k" + (i + 2), t, `2026-12-19T04:0${3 + i}:00`))] }; return (await M.deXuat({ conv: C_NHO }, AI)).deXuat.diaChi; };
  const DUNG = [
    ["88/14C Lý Thử Nghiệm, Tân Giả"], ["120/5/2 Phan Văn Giả, Hiệp Thử"], ["27B Ngô Giả Tự, An Thử"], ["9 Nguyễn Thị Giả, Thạnh Thử"],
    ["88/14c ly thu nghiem, tan gia"], ["45 Lê Thử, Bến Giả"],
    ["Dạ 88/14C Lý Thử Nghiệm, Tân Giả", "88/14C Lý Thử Nghiệm, Tân Giả"],
    ["0988888888\n88/14C Lý Thử Nghiệm, Tân Giả", "88/14C Lý Thử Nghiệm, Tân Giả"],
  ];
  for (const [text, mong = text] of DUNG) assert.equal(await ra(text), mong, text);
  const SAI = ["20/12 em bắt đầu học được không ạ", "20/12 em rảnh, thầy xếp giúp em", "31/12/2026 em mới chuyển khoản được, thầy giữ chỗ",
    "1/1 em về quê, mùng 5 em học lại", "7h30 tối em rảnh, thầy gọi em nha", "5A Bé học lớp này, cô chủ nhiệm khó lắm",
    "2tr8 là trọn khoá luôn hả thầy, em chuyển nha", "12 tuổi rồi thầy, bé học nhạc lý được không", "Dạ em cảm ơn thầy, em gửi liền ạ",
    "8h sáng mai, em rảnh", "2 bé nhà em, một bé 7 tuổi", "3 buổi một tuần, thầy xếp giúp em"];
  for (const text of SAI) {
    assert.equal(await ra(text), "", text);
    assert.equal(await ra("45 Lê Thử, Bến Giả", text), "45 Lê Thử, Bến Giả", "địa chỉ rồi: " + text);
    assert.equal(await ra(text, "88/14C Lý Thử Nghiệm, Tân Giả"), "88/14C Lý Thử Nghiệm, Tân Giả", "rồi địa chỉ: " + text);
  }
  assert.equal(await ra("45 Lê Thử, phường Bến Giả, quận 1", "7h30 tối em rảnh, thầy gọi em nha"), "45 Lê Thử, phường Bến Giả, quận 1");
  // địa chỉ gửi TRƯỚC câu xin thông tin thì không lấy (như cũ)
  kho[C_NHO] = { customers: [{ name: "Khách Thử" }], messages: [kh("k0", "88/14C Lý Thử Nghiệm, Tân Giả", "2026-12-19T03:00:00"), hoi] };
  assert.equal((await M.deXuat({ conv: C_NHO }, AI)).deXuat.diaChi, "");
});

test("Uỷ ban lượt 26b: tên đường trùng chữ nói chuyện, địa chỉ kèm lời dặn giờ giao, \"Vâng/OK\" ở đầu ⇒ vẫn nhận; câu nói chuyện còn lại không vào ô Địa chỉ", async () => {
  const hoi = pg("p1", "Bạn gửi thầy xin sđt, địa chỉ nhận sách và gmail nhé", "2026-12-19T04:00:00");
  const ra = async (...ds) => { kho[C_NHO] = { customers: [{ name: "Khách Thử" }], messages: [hoi, kh("k1", "0988888888", "2026-12-19T04:02:00"),
    ...ds.map((t, i) => kh("k" + (i + 2), t, `2026-12-19T04:0${3 + i}:00`))] }; return (await M.deXuat({ conv: C_NHO }, AI)).deXuat.diaChi; };
  // tên đường công khai (khuôn tên đường thật) + tên khu giả
  const DUNG = ["12 Cô Giang, Cô Bắc", "Số 5 Cô Giang, Cô Bắc", "34 Nguyễn Thị Minh Khai, Đa Kao", "56 Chi Lăng, Hà Đông", "11 Kỳ Đồng, Võ Thị Sáu",
    "22 Mai Hắc Đế, Bùi Thị Xuân", "44 Thủ Khoa Huân, Bến Thành", "55 Học Lạc, Chợ Lớn Giả", "66 Bãi Sậy, Bình Tây", "88 Bến Em, Xóm Bé",
    "99/3 Đường Em Bé, khu Con Cò", "12 Lê Văn Việt, khu A, Hiệp Phú", "Xóm 3, thôn Đông Giả, xã An Thử", "Ấp Bình Giả, xã Tân Thử, huyện Châu Thành",
    "7h30 em ở nhà, 12/3 Lê Thử, Bến Giả", "45 Lê Thử, Bến Giả (sau 5h chiều em mới ở nhà)"];
  for (const text of DUNG) assert.equal(await ra(text), text, text);
  // 19/12 câu 28 (thay luật 14/12 "lời dặn cùng dòng địa chỉ thì giữ"): lời dặn giao hàng sang Ghi chú, địa chỉ vẫn nhận
  assert.equal(await ra("12/3 Lê Thử, Bến Giả. Giao sau 17h giúp em"), "12/3 Lê Thử, Bến Giả");
  assert.equal(await ra("Giao giờ hành chính: 45 Lê Thử, Bến Giả"), "45 Lê Thử, Bến Giả");
  assert.equal(await ra("Vâng 45 Lê Thử, Bến Giả"), "45 Lê Thử, Bến Giả");
  assert.equal(await ra("OK 27B Ngô Giả Tự, An Thử"), "27B Ngô Giả Tự, An Thử");
  // "6 tháng … em tính": bỏ dấu thì "tính" thành "tinh" (tỉnh) ⇒ bản cũ chép nhầm câu này
  const SAI = ["15 phút nữa em gửi, thầy chờ em xíu", "2 cuốn sách luôn hả thầy, gửi giúp em", "6 tháng thì sao thầy, em tính",
    "100k ship hả thầy, đắt quá", "3/4 bài em tập rồi, còn bài cuối", "10 Điểm, cảm ơn thầy"];
  for (const text of SAI) {
    assert.equal(await ra(text), "", text);
    assert.equal(await ra("12 Cô Giang, Cô Bắc", text), "12 Cô Giang, Cô Bắc", "địa chỉ rồi: " + text);
  }
  // không dấu thì vẫn so như cũ: "tinh" là tỉnh
  assert.equal(await ra("so 4 ngo 12, tinh Thu Gia"), "so 4 ngo 12, tinh Thu Gia");
});

test("Uỷ ban lượt 26c bước 5: hai Sales cùng mở một phiếu ⇒ người sau bấm Chốt không đè lên người trước; phiếu bị huỷ trước thì báo", async () => {
  kho[C_NHO] = khachNho();
  const S2 = { id: "NS17", ten: "Sales 2", vai: "sales" };
  const nhin = async () => { const d = (await M.deXuat({ conv: C_NHO }, AI)).daChot; return { id: d?.id || "", luc: d?.luc || "" }; };
  const nenMot = await nhin(); // Sales 1 mở khung: chưa chốt
  assert.deepEqual(nenMot, { id: "", luc: "" });
  const hai = await M.chot({ conv: C_NHO, nen: await nhin(), phieu: { sdt: "0987654321", ghiChu: "người nhận là Dung" } }, S2);
  assert.equal(hai.ok, true);
  const so = () => fs.readFileSync(H.goc + "/data-private/tao-ho-so/phieu-chot.jsonl", "utf8").split("\n").filter(Boolean).length;
  const truoc = so();
  const mot = await M.chot({ conv: C_NHO, nen: nenMot, phieu: { sdt: "0987654321" } }, AI);
  assert.match(mot.loi, /^Sales 2 đã chốt phiếu này lúc \d\d\/\d\d \d\d:\d\d\. Xem lại phiếu, cần đổi thì bấm Sửa phiếu\.$/); assert.equal(mot.doiLai, true);
  assert.equal(so(), truoc, "không ghi gì vào sổ");
  const dc = (await M.deXuat({ conv: C_NHO }, AI)).daChot;
  assert.equal(dc.nguoi, "Sales 2"); assert.equal(dc.phieu.ghiChu, "người nhận là Dung", "ghi chú của Sales 2 còn nguyên");
  // đọc lại rồi Sửa phiếu ⇒ được
  const sua = await M.chot({ conv: C_NHO, nen: await nhin(), phieu: { sdt: "0987654321", ghiChu: "người nhận là Dung, gọi trước" } }, AI);
  assert.equal(sua.ok, true); assert.equal(sua.sua, true);
  // Sales 2 còn cầm bản cũ (trước lúc Sales 1 sửa) ⇒ bị chặn
  assert.match((await M.chot({ conv: C_NHO, nen: { id: hai.id, luc: hai.luc }, phieu: { sdt: "0987654321" } }, S2)).loi, /^Sales 1 đã chốt phiếu này lúc/);
  // Sales 2 huỷ; Sales 1 còn cầm phiếu đó: bấm Chốt ⇒ báo đã huỷ, không lưu; bấm Huỷ ⇒ báo đã huỷ
  const nenSua = await nhin();
  assert.deepEqual(M.huy({ id: nenSua.id, conv: C_NHO }, S2), { ok: true });
  const chotLai = await M.chot({ conv: C_NHO, nen: nenSua, phieu: { sdt: "0987654321" } }, AI);
  assert.match(chotLai.loi, /^Sales 2 đã huỷ phiếu này lúc \d\d\/\d\d \d\d:\d\d\. Xem lại rồi chốt lại nếu cần\.$/); assert.equal(chotLai.doiLai, true);
  assert.equal((await M.deXuat({ conv: C_NHO }, AI)).daChot, null);
  const huyLai = M.huy({ id: nenSua.id, conv: C_NHO }, AI);
  assert.match(huyLai.loi, /^Sales 2 đã huỷ phiếu này lúc/); assert.equal(huyLai.daHuy, true);
  // đọc lại (chưa chốt) rồi chốt ⇒ phiếu mới
  const moi = await M.chot({ conv: C_NHO, nen: await nhin(), phieu: { sdt: "0987654321" } }, AI);
  assert.equal(moi.ok, true); assert.notEqual(moi.id, nenSua.id);
  // khung bản cũ không gửi "nen" ⇒ như cũ
  assert.equal((await M.chot({ conv: C_NHO, phieu: { sdt: "0987654321" } }, S2)).ok, true);
});

test("Uỷ ban lượt 26c: chữ thừa ở đầu tin địa chỉ bỏ khi điền; câu viết hoa kiểu \"8 Giờ Tối, …\", \"32 Tuổi, Hà Nội\" không vào ô Địa chỉ", async () => {
  const hoi = pg("p1", "Bạn gửi thầy xin sđt, địa chỉ nhận sách và gmail nhé", "2026-12-19T04:00:00");
  const ra = async (...ds) => { kho[C_NHO] = { customers: [{ name: "Khách Thử" }], messages: [hoi, kh("k1", "0988888888", "2026-12-19T04:02:00"),
    ...ds.map((t, i) => kh("k" + (i + 2), t, `2026-12-19T04:0${3 + i}:00`))] }; return (await M.deXuat({ conv: C_NHO }, AI)).deXuat.diaChi; };
  const BO_DAU = [["Em ở 12 Lê Thử, Bến Giả nha thầy", "12 Lê Thử, Bến Giả"], ["Em Ở 12 Lê Thử, Bến Giả Nha Thầy", "12 Lê Thử, Bến Giả"],
    ["Dạ, địa chỉ 45 Lê Thử, Bến Giả", "45 Lê Thử, Bến Giả"], ["À thầy, địa chỉ nhà em là 45 Lê Thử, Bến Giả ạ", "45 Lê Thử, Bến Giả"],
    ["nhà em: 12/3 Lê Thử, Bến Giả, Q1", "12/3 Lê Thử, Bến Giả, Q1"], ["Giao về: Xóm 2, thôn Đông Giả, xã An Thử", "Xóm 2, thôn Đông Giả, xã An Thử"],
    // 19/12 câu 28: lời dặn cùng tin sang Ghi chú (thay luật 14/12 "lời dặn cùng tin vẫn giữ")
    ["12A Lê Thử, Bến Giả, sau 6h tối mới có người nhận", "12A Lê Thử, Bến Giả"]];
  for (const [text, ok] of BO_DAU) assert.equal(await ra(text), ok, text);
  const SAI = ["8 Giờ Tối, Zalo Em Nha", "5 Ngón Tay Phải, Tay Trái em yếu", "2 Đứa Nhỏ, Bé Bi Bé Bo học chung", "3 Chị Em, Bé Na Bé Mai học chung",
    "Em là Nguyễn Thị Giả, 32 Tuổi, Hà Nội", "6 Tháng, Thầy Minh ơi em đăng ký luôn", "3 Con Bướm Xinh, bé nhà em thích", "2 Hợp Âm Đô Trưởng, Son Trưởng em chưa chuyển được",
    "100 Nghìn, Thầy Minh ơi phí ship nhiêu", "Bé 8 Tuổi, Bé Na, học được không thầy", "12 Lê Thử là nhà cũ em, giờ em chuyển rồi, mai em gửi địa chỉ mới",
    "15/12 em đã chuyển khoản rồi, thầy kiểm tra giúp em", "2 bé nhà em cùng học, thầy giảm giá được không", "5 Nguyễn Huệ, chỗ em làm, thầy đừng gửi đó nha"];
  for (const text of SAI) {
    assert.equal(await ra(text), "", text);
    assert.equal(await ra("45 Lê Thử, Bến Giả", text), "45 Lê Thử, Bến Giả", "địa chỉ rồi: " + text);
  }
  // tên đường viết hoa vẫn nhận; ô Ghi chú vẫn giữ nguyên chữ khách
  for (const text of ["12 Cô Giang, Cô Bắc", "22 Mai Hắc Đế, Bùi Thị Xuân", "11 Kỳ Đồng, Võ Thị Sáu", "55 Học Lạc, Chợ Lớn Giả", "45 le thu, ben gia, q1"]) assert.equal(await ra(text), text, text);
});

test("Uỷ ban lượt 27: chữ thừa cuối (á, ạ, nha) chỉ cắt khi đứng riêng — tên đất tận cùng bằng á/ạ giữ nguyên; \"Mẹ Suốt\" là tên đường", async () => {
  const hoi = pg("p1", "Bạn gửi thầy xin sđt, địa chỉ nhận sách và gmail nhé", "2026-12-19T04:00:00");
  const ra = async (text) => { kho[C_NHO] = { customers: [{ name: "Khách Thử" }], messages: [hoi, kh("k1", "0988888888", "2026-12-19T04:02:00"), kh("k2", text, "2026-12-19T04:03:00")] };
    return (await M.deXuat({ conv: C_NHO }, AI)).deXuat; };
  const GIU = [["Xóm 3, xã Thử, huyện Giả, Thanh Hoá", "Miền Trung"], ["12 Lê Thử, TP Thanh Hoá", "Miền Trung"], ["Thôn 2, xã Đông Giả, Thanh Hóa", "Miền Trung"],
    ["45 Tân Hoá, phường 14, quận 6", "Miền Nam"], ["12 Lê Thử, Cầu Đá", ""], ["số 5 ngõ 3, Văn Xá", ""], ["12 Lê Thử, Phú Hạ", ""], ["12 Lê Thử, Chợ Cá", ""],
    ["45 Nguyễn Văn Bá, Thủ Đức", "Miền Nam"], ["27 Trần Thử, Phú Giá", ""], ["12 Mẹ Suốt, Hoà Khê", ""], ["7 Mẹ Nhu, Thanh Khê, Đà Nẵng", "Miền Trung"]];
  for (const [text, kv] of GIU) { const d = await ra(text); assert.equal(d.diaChi, text, text); assert.equal(d.khuVuc, kv, "khu vực: " + text); }
  const CAT = [["12 Lê Thử, Bến Giả, Thanh Hoá nha", "12 Lê Thử, Bến Giả, Thanh Hoá"], ["12 Lê Thử, Gia Lạ ạ", "12 Lê Thử, Gia Lạ"], ["12 Lê Thử, Bến Giả ạ thầy", "12 Lê Thử, Bến Giả"],
    ["Nhà mình ở 45 Lê Thử, Bến Giả á", "45 Lê Thử, Bến Giả"], ["Cô ơi, 45 Lê Thử, Bến Giả", "45 Lê Thử, Bến Giả"], ["Thầy ơi 45 Lê Thử, Bến Giả", "45 Lê Thử, Bến Giả"],
    ["Em ở tại 45 Lê Thử, Bến Giả", "45 Lê Thử, Bến Giả"], ["Gửi về Ngõ 5, phố Thử, Hà Nội", "Ngõ 5, phố Thử, Hà Nội"]];
  for (const [text, ok] of CAT) assert.equal((await ra(text)).diaChi, ok, text);
  assert.equal((await ra("3 Mẹ Con em học, Thầy Minh giảm giá không")).diaChi, "", "câu nói chuyện có chữ Mẹ vẫn để trống");
});

test("Uỷ ban lượt 27b: tin gộp có lời gọi \"… ơi\", SĐT, Gmail rồi mới tới địa chỉ ⇒ vẫn điền, bỏ hết phần mở đầu; dấu chấm cuối bỏ", async () => {
  const hoi = pg("p1", "Bạn gửi thầy xin sđt, địa chỉ nhận sách và gmail nhé", "2026-12-19T04:00:00");
  const ra = async (text) => { kho[C_NHO] = { customers: [{ name: "Khách Thử" }], messages: [hoi, kh("k2", text, "2026-12-19T04:03:00")] };
    return (await M.deXuat({ conv: C_NHO }, AI)).deXuat; };
  const DC = "45 Nguyễn Giả, Hải Châu, Đà Nẵng";
  for (const text of [`Cô ơi sđt 0912345678, đ/c ${DC} ạ`, `Anh ơi sđt 0912345678, địa chỉ ${DC}`, `Thầy ơi sđt 0912345678, địa chỉ ${DC}`, `Cô ơi, đ/c ${DC} ạ`,
    `Chị ơi 0912345678, ${DC}`, `Dạ sdt 0912345678, gmail a.nguyen@gmail.com, địa chỉ ${DC}`, `sđt 0912345678, đ/c ${DC} ạ`]) {
    const d = await ra(text); assert.equal(d.diaChi, DC, text); assert.equal(d.khuVuc, "Miền Trung", text);
  }
  assert.equal((await ra("12 Lê Thử, Bến Giả, Thanh Hoá.")).diaChi, "12 Lê Thử, Bến Giả, Thanh Hoá");
  for (const text of ["Cô ơi sđt 0912345678 em gửi rồi nha", "Anh ơi sđt 0912345678, 7h tối gọi em nha", "Dạ sdt 0912345678, gmail a.nguyen@gmail.com, em học 6 tháng"])
    assert.equal((await ra(text)).diaChi, "", text);
});

test("19/12 câu 28: ghi chú đơn nhiều dòng có loại — tách lời dặn khỏi Địa chỉ, giữ tên đơn vị cũ/mới; máy gán loại, Sales đổi được; khung cũ gửi chuỗi vẫn lưu", async () => {
  const t = (a) => M.tachDanGiao(a);
  assert.deepEqual(t("45 Trần Giả (người nhận: chị Lan), Hà Đông, Hà Nội"), { diaChi: "45 Trần Giả, Hà Đông, Hà Nội", dan: ["người nhận: chị Lan"] });
  assert.deepEqual(t("12 Lê Giả, TP. HCM - người nhận là Dung"), { diaChi: "12 Lê Giả, TP. HCM", dan: ["người nhận là Dung"] }, "dấu chấm trong TP. HCM giữ nguyên");
  assert.deepEqual(t("Xóm 2, xã Văn Giả - gọi trước khi giao"), { diaChi: "Xóm 2, xã Văn Giả", dan: ["gọi trước khi giao"] });
  for (const a of ["88 Nguyễn Giả, Quận 5 (cũ), TP HCM", "12 Lê Giả, phường Bến Thử (nay là phường Sài Giả)", "12 Lê Giả, gần đình làng Thử", "12 Lê Giả, Thanh Hoá", "TP. HCM"])
    assert.deepEqual(t(a), { diaChi: a, dan: [] }, a);
  const loai = Object.fromEntries(["Cọc 500k 19/12 - trả nốt 15/01", "giao sau 17h", "người nhận là Dung", "ship tới công ty", "gia hạn cho bé nhỏ", "+1 dòng nhạc", "Upgrade gói 20W", "khách khó tính"].map((x) => [x, M.loaiGhiChu(x)]));
  assert.deepEqual(Object.values(loai), ["thanh-toan", "van-don", "van-don", "van-don", "don-hoc", "don-hoc", "don-hoc", "khac"], JSON.stringify(loai));
  kho[C_NHO] = { customers: [{ name: "A" }], messages: [
    pg("m1", "Em cho thầy xin thông tin: sdt, địa chỉ, và gmail để thầy gửi sách và video cho mình nha", "2026-12-19T04:00:00"),
    kh("m2", "0966666666", "2026-12-19T04:01:00"), kh("m3", "12/3 Lê Thử, Bến Giả. Người nhận là chị Giả", "2026-12-19T04:02:00"),
    kh("m4", "giao sau 17h giúp em nhé", "2026-12-19T04:03:00")] };
  const r = (await M.deXuat({ conv: C_NHO }, AI)).deXuat;
  assert.equal(r.diaChi, "12/3 Lê Thử, Bến Giả");
  assert.deepEqual(r.ghiChuDong, [{ loai: "van-don", noiDung: "Người nhận là chị Giả" }, { loai: "van-don", noiDung: "giao sau 17h giúp em nhé" }]);
  assert.equal(r.ghiChu, "Người nhận là chị Giả; giao sau 17h giúp em nhé", "chuỗi gộp cho khung bản cũ và cột Ghi Chú của sheet");
  // lưu: Sales đổi loại thì giữ; loại lạ / trống thì máy gán; dòng trống, trùng bỏ; tối đa 8 dòng
  const dong = [{ loai: "khac", noiDung: " giao  sau 17h " }, { loai: "?", noiDung: "Cọc 500k, trả nốt 15/01" }, { noiDung: "" }, { loai: "khac", noiDung: "giao sau 17h" },
    ...Array.from({ length: 9 }, (_, i) => ({ loai: "khac", noiDung: "dòng " + i }))];
  const a = await M.chot({ conv: C_NHO, phieu: { sdt: "0966666666", ghiChuDong: dong } }, AI);
  assert.equal(a.ok, true, a.loi);
  const daLuu = async () => (await M.deXuat({ conv: C_NHO }, AI)).daChot.phieu;
  const luu = await daLuu();
  assert.equal(luu.ghiChuDong.length, 8);
  assert.deepEqual(luu.ghiChuDong.slice(0, 2), [{ loai: "khac", noiDung: "giao sau 17h" }, { loai: "thanh-toan", noiDung: "Cọc 500k, trả nốt 15/01" }]);
  assert.ok(luu.ghiChu.startsWith("giao sau 17h; Cọc 500k, trả nốt 15/01; dòng 0"));
  // khung bản cũ (chưa có ô nhiều dòng) gửi một chuỗi ⇒ một dòng, máy gán loại
  await M.chot({ conv: C_NHO, phieu: { sdt: "0966666666", ghiChu: "người nhận là Dung" } }, AI);
  assert.deepEqual((await daLuu()).ghiChuDong, [{ loai: "van-don", noiDung: "người nhận là Dung" }]);
});

test("Uỷ ban lượt 32: tin khách nói chuyện tiền (cọc, chuyển nốt, 500k) không vào ô Địa chỉ", async () => {
  const hoi = pg("p1", "Bạn gửi thầy xin sđt, địa chỉ nhận sách và gmail nhé", "2026-12-19T04:00:00");
  const ra = async (...ds) => { kho[C_NHO] = { customers: [{ name: "Khách Thử" }], messages: [hoi, kh("k1", "0988888888", "2026-12-19T04:02:00"),
    ...ds.map((t, i) => kh("k" + (i + 2), t, `2026-12-19T04:0${3 + i}:00`))] }; return (await M.deXuat({ conv: C_NHO }, AI)).deXuat.diaChi; };
  for (const t of ["em cọc 500k còn lại chuyển nốt sau", "2 tuần nữa em chuyển nốt 2tr ạ", "em trả góp được không thầy, 3 tháng"]) {
    assert.equal(await ra(t), "", t);
    assert.equal(await ra("12 Cô Giang, Cô Bắc", t), "12 Cô Giang, Cô Bắc", "địa chỉ rồi: " + t);
  }
  assert.equal(await ra("Km 5, đường 13, xã An Thử"), "Km 5, đường 13, xã An Thử", "Km không phải tiền");
  // thử lại lượt 32: tin có CẢ địa chỉ CẢ chuyện tiền ⇒ giữ địa chỉ, phần tiền sang ghi chú Thanh toán
  const ca = async (t) => { kho[C_NHO] = { customers: [{ name: "Khách Thử" }], messages: [hoi, kh("k1", "0988888888", "2026-12-19T04:02:00"), kh("k2", t, "2026-12-19T04:03:00")] };
    return (await M.deXuat({ conv: C_NHO }, AI)).deXuat; };
  for (const [t, dc, gc] of [["11 Lê Thử, Huế, em cọc 500k còn lại chuyển nốt sau", "11 Lê Thử, Huế", "em cọc 500k còn lại chuyển nốt sau"],
    ["35 Phan Thử, Q1, HCM - em gửi trước 1tr", "35 Phan Thử, Q1, HCM", "em gửi trước 1tr"], ["11 Lê Thử, Huế. Em cọc 500k rồi nha", "11 Lê Thử, Huế", "Em cọc 500k rồi"]]) {
    const d = await ca(t);
    assert.equal(d.diaChi, dc, t);
    assert.deepEqual(d.ghiChuDong.find((x) => x.noiDung === gc)?.loai, "thanh-toan", "ghi chú: " + t);
  }
  // thử lại lần 2: nhắc chuyển khoản / ngân hàng / STK kèm địa chỉ ⇒ giữ địa chỉ, phần đó sang ghi chú Thanh toán
  for (const [t, dc, gc] of [["11 Lê Thử, Huế. Em chuyển khoản rồi nha", "11 Lê Thử, Huế", "Em chuyển khoản rồi"],
    ["11 Lê Thử, Huế. STK em là VCB nha", "11 Lê Thử, Huế", "STK em là VCB"], ["Số 5 ngõ 12 Thử, Hà Nội - em chuyển khoản 500k rồi ạ", "Số 5 ngõ 12 Thử, Hà Nội", "em chuyển khoản 500k rồi"]]) {
    const d = await ca(t);
    assert.equal(d.diaChi, dc, t);
    assert.deepEqual(d.ghiChuDong.find((x) => x.noiDung.startsWith(gc))?.loai, "thanh-toan", "ghi chú: " + t + " → " + JSON.stringify(d.ghiChuDong));
  }
  assert.equal((await ca("em chuyển khoản rồi nha thầy")).diaChi, "", "tin chỉ nói chuyển khoản thì vẫn bỏ");
  for (const t of ["Toà 2k, 12 Lê Thử, Huế", "Lô 5tr, khu phố 3, Bến Giả", "Kiot 10k chợ Thử, phường Bến Giả"]) assert.equal((await ca(t)).diaChi, t, "tên chỗ không phải tiền: " + t);
});

test("19/12 trả nốt: chốt phiếu Cọc ⇒ phiếu nhớ đã trả / còn lại / hạn, thêm một dòng ghi chú Thanh toán; chốt lại thì thay dòng đó, dòng Sales gõ giữ; hạn mặc định theo cài đặt", async () => {
  kho[C_NHO] = khachNho();
  const dx = await M.deXuat({ conv: C_NHO }, AI);
  assert.match(dx.hanTraNotGoc, /^\d{4}-\d{2}-\d{2}$/);
  const han = dx.hanTraNotGoc, dmHan = `${han.slice(8, 10)}/${han.slice(5, 7)}`;
  const vao = (them) => ({ conv: C_NHO, phieu: { gmail: "a.nguyen@gmail.com", goi: "20W", hocPhi: 2540000, thanhTien: 2540000, nganHang: "ACB KIM LAN MUSIC",
    ghiChuDong: [{ loai: "van-don", noiDung: "giao giờ hành chính" }], ...them } });
  const r = await M.chot(vao({ thanhToan: "coc", daTra: 500000, hanTraNot: han }), AI);
  assert.equal(r.ok, true, r.loi);
  let p = M.theoId(r.id).phieu;
  assert.deepEqual([p.thanhToan, p.daTra, p.conLai, p.hanTraNot], ["coc", 500000, 2040000, han]);
  assert.deepEqual(p.ghiChuDong, [{ loai: "thanh-toan", noiDung: `Cọc 500.000đ, còn 2.040.000đ, hạn ${dmHan}` }, { loai: "van-don", noiDung: "giao giờ hành chính" }]);
  // khách chuyển thêm, Sales sửa thành Trả một phần: dòng máy viết được thay, không thành hai dòng
  const seen = (await M.deXuat({ conv: C_NHO }, AI)).daChot;
  const r2 = await M.chot({ ...vao({ thanhToan: "mot-phan", daTra: 1000000, hanTraNot: han, ghiChuDong: p.ghiChuDong }), nen: { id: seen.id, luc: seen.luc } }, AI);
  assert.equal(r2.ok, true, r2.loi);
  p = M.theoId(r.id).phieu;
  assert.deepEqual(p.ghiChuDong.map((d) => d.noiDung), [`Trả trước 1.000.000đ, còn 1.540.000đ, hạn ${dmHan}`, "giao giờ hành chính"]);
  // trả đủ ⇒ dòng máy viết bỏ đi
  const seen3 = (await M.deXuat({ conv: C_NHO }, AI)).daChot;
  await M.chot({ ...vao({ thanhToan: "du", ghiChuDong: p.ghiChuDong }), nen: { id: seen3.id, luc: seen3.luc } }, AI);
  assert.deepEqual(M.theoId(r.id).phieu.ghiChuDong.map((d) => d.noiDung), ["giao giờ hành chính"]);
});
