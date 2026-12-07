// Kiểm thử bản tin Zalo (dữ liệu giả, không gửi gì ra ngoài).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../server/van-hanh-luat.mjs";
import { taoBanTin, maKhoa, catTin, xuLyLenh, timNguoi, ZALO_MAC_DINH } from "../server/zalo-bao.mjs";

const NGAY = "2026-11-28";
const t = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return L.mocGio(NGAY, h < 3 ? h + 24 : h) + m * 60e3; };
const iso = (ms) => new Date(ms).toISOString().slice(0, 19);
const tin = (hhmm, w, x = "", a = []) => ({ at: iso(t(hhmm)), w, x, a });
const PL = "377733953001639";
const lich = { [NGAY]: { gio: { "Thành Vinh": [8, 9, 10, 11, 12, 13], "Đức Hiếu": [8, 9, 10, 11, 12, 13], "Ngọc Mỹ": [8, 9, 10, 11, 12, 13] }, check: {} } };
const kho = (...convs) => { const k = L.taoKho(); for (const c of convs) L.napHoiThoai(k, c); return k; };
// chiHV: bỏ thẻ "GV im lặng" (dữ liệu giả không có tin GV nên GV nào cũng "im lặng").
// st.moc = 07:00: bot đã chạy từ sáng, việc không bị coi là tồn cũ.
// Các ca cũ (28/11) chạy theo ngưỡng cũ: ghim từ 60′, tồn cũ 3 giờ. Luật 30/11 (ghim > 6 giờ) có ca riêng ở cuối file.
const banTin = (k, hhmm, st, chiHV = true, z = { ghimTu: 0, tonCu: 180, cuonChieu: false }, docLuc = null) => {
  const now = t(hhmm); st.moc ??= t("07:00");
  const ds = L.tinhCanhBao(k, lich, now).filter((c) => !chiHV || c.loai !== "gv-im");
  return taoBanTin({ ds, kho: k, lich, now, cfg: L.MAC_DINH, st, ghi: true, z, docLuc });
};

const khoMau = () => kho(
  { pid: PL, cid: "a", hv: "HV Clip", msgs: [tin("07:00", "Đức Hiếu", "sửa bài nhé"), tin("08:00", "HV", "", ["video"])],
    notes: [{ at: iso(t("06:00")), by: "Sales", x: "A01234 (01/09/2026 - 01/12/2026)" }, { at: iso(t("07:30")), by: "Sales", x: "Gia hạn: B05678 (01/12/2026 - 01/03/2027) - GRADE 2" }] },
  { pid: PL, cid: "b", hv: "Khách Mới", msgs: [tin("08:00", "HV", "Cho mình hỏi học phí khóa đồng hành bao nhiêu ạ?")] },
);

test("mã khoá lấy mã ghi sau cùng trong Ghi chú", () => {
  assert.equal(maKhoa(khoMau().convs.get("a")), "B05678");
  assert.equal(maKhoa(khoMau().convs.get("b")), null);
});

test("bản tin gom theo người nhận, có số; HV clip → GV nhắn gần nhất đang trực; khách mới → Sales; không lộ nội dung tin", () => {
  const b = banTin(khoMau(), "09:10", { viec: {} });
  assert.match(b.text, /👤 Đức Hiếu \(1\)\n#\d+ 🟠 HV Clip · B05678 · Page lớn · gửi 1 clip, chờ \d+′/);
  assert.match(b.text, /👤 Sales \(1\)\n#\d+ 🟡 Khách Mới · chưa có mã · Page lớn · hỏi đăng ký \/ học phí \/ tư vấn/);
  assert.ok(b.text.indexOf("👤 Đức Hiếu") < b.text.indexOf("👤 Sales")); // Sales xếp cuối
  assert.doesNotMatch(b.text, /học phí khóa đồng hành bao nhiêu/);
  assert.match(b.text, /Trả lời tin này/);
  assert.equal(b.soMoi, 2);
});

test("không có việc mới thì không gửi; quá 30′ nhắc lần 2; quá 60′ anh Dũng điều phối; mỗi mốc 1 lần; giữ nguyên số", () => {
  const k = khoMau(), st = { viec: {} };
  const dau = banTin(k, "09:10", st).text.match(/#(\d+) 🟠 HV Clip/)[1];
  assert.equal(banTin(k, "09:20", st).text, null);
  const n30 = banTin(k, "09:40", st);
  assert.equal(n30.soNhac, 2); assert.match(n30.text, new RegExp(`#${dau} .*HV Clip.*⏰ nhắc lần 2`));
  assert.equal(banTin(k, "09:50", st).text, null);
  const n60 = banTin(k, "10:10", st);
  assert.equal(n60.soLeo, 2); assert.match(n60.text, /quá 60′, Quốc Dũng điều phối/);
  assert.equal(banTin(k, "10:20", st).text, null);
});

test("HV đã được trả lời thì thôi nhắc", () => {
  const k = khoMau(), st = { viec: {} };
  banTin(k, "09:10", st);
  L.napHoiThoai(k, { pid: PL, cid: "a", msgs: [tin("09:15", "Đức Hiếu", "Thầy sửa bài nhé, tập ô 3 thêm 5 lần, thứ 3 gửi lại")] });
  const b = banTin(k, "09:40", st);
  assert.equal(b.soNhac, 1);
  assert.doesNotMatch(b.text, /#\d+ \S+ HV Clip ·/); // không còn trong danh sách chờ
  assert.match(b.text, /✅ #\d+ HV Clip: Đức Hiếu đã trả lời 09:15 \(đúng người giao\)/); // 30/11: soát lại
});

test("GV nhắn gần nhất không trực thì chia đều cho GV đang trực, bỏ qua trainee", () => {
  const k = kho(
    { pid: PL, cid: "c", hv: "HV1", msgs: [tin("07:00", "Phú Trung", "sửa"), tin("08:00", "HV", "", ["video"])] },
    { pid: PL, cid: "d", hv: "HV2", msgs: [tin("07:00", "Phú Trung", "sửa"), tin("08:01", "HV", "", ["video"])] },
  );
  const b = banTin(k, "09:10", { viec: {} });
  assert.match(b.text, /👤 Thành Vinh \(1\)/); assert.match(b.text, /👤 Đức Hiếu \(1\)/);
  assert.doesNotMatch(b.text, /Ngọc Mỹ/);
});

test("GV im lặng nằm trong khối anh Dũng, xếp đầu; trainee không bị báo", () => {
  const b = banTin(khoMau(), "09:10", { viec: {} }, false);
  assert.match(b.text, /^📋.*\n\n👤 Quốc Dũng \(\d\)\n#\d+ 🟠 (Thành Vinh|Đức Hiếu): đang trong giờ đăng ký/);
  assert.doesNotMatch(b.text, /Ngọc Mỹ/);
});

test("việc đã tồn quá 3 giờ trước lúc bot chạy: chỉ đếm 1 dòng, không nhắc về sau", () => {
  const k = khoMau(), st = { viec: {}, moc: t("12:30") };
  const b = banTin(k, "12:30", st);
  assert.equal(b.soTon, 2); assert.equal(b.soMoi, 0);
  assert.match(b.text, /2 việc đã tồn quá 3 giờ/);
  assert.equal(banTin(k, "13:40", st).text, null);
});

test("lệnh trong nhóm: nhận / xong / chuyển, kể cả có @Bot và không dấu", () => {
  const k = khoMau(), st = { viec: {} };
  const b = banTin(k, "09:10", st);
  const so = (ten) => +b.text.match(new RegExp(`#(\\d+) \\S+ ${ten}`))[1];
  const a = so("HV Clip"), kh = so("Khách Mới");
  assert.match(xuLyLenh(`@Bot Vận Hành Sửa Bài nhận ${a}`, st, L.MAC_DINH, t("09:12"), "Hiếu Đức"), /👍 #\d+: Hiếu Đức nhận/);
  assert.equal(banTin(k, "09:40", st).soNhac, 1); // việc đã nhận: tính lại 30′ từ 09:12, chưa nhắc
  assert.match(xuLyLenh(`chuyen hieu ${kh}`, st, L.MAC_DINH, t("09:41"), "Dũng"), /🔁 #\d+: chuyển cho Đức Hiếu/);
  assert.match(xuLyLenh(`xong #${a} #${kh}`, st, L.MAC_DINH, t("09:45"), "Hiếu"), /✅ #\d+, #\d+: đã xong/);
  assert.equal(banTin(k, "10:30", st).text, null); // đã xong: thôi nhắc dù Pancake vẫn thấy chờ
  assert.match(xuLyLenh("xong 999", st, L.MAC_DINH, t("10:31"), "Hiếu"), /Không thấy việc #999/);
  assert.equal(xuLyLenh("cảm ơn bot nha", st, L.MAC_DINH, t("10:31"), "Hiếu"), null);
  assert.match(xuLyLenh("chuyển Vinh 3", st, L.MAC_DINH, t("10:31"), "Hiếu"), /trùng/);
});

test("tìm người: tên tắt trên sheet, tên cuối, Sales, anh Dũng, Thầy Minh", () => {
  assert.equal(timNguoi("Th.Vinh", L.MAC_DINH).ten, "Thành Vinh");
  assert.equal(timNguoi("hiếu", L.MAC_DINH).ten, "Đức Hiếu");
  assert.equal(timNguoi("sales", L.MAC_DINH).ten, "Sales");
  assert.equal(timNguoi("anh Dũng", L.MAC_DINH).ten, "Quốc Dũng");
  assert.equal(timNguoi("thầy Minh", L.MAC_DINH).ten, "Thầy Minh");
});

test("tin dài được cắt ở ranh giới dòng, mỗi phần ≤ 1900 ký tự", () => {
  const ds = catTin(Array.from({ length: 80 }, (_, i) => `dòng ${i} ` + "x".repeat(60)).join("\n"));
  assert.ok(ds.length >= 3 && ds.every((p) => p.length <= 1900));
  assert.equal(ZALO_MAC_DINH.bat, false);
  assert.deepEqual(ZALO_MAC_DINH.gioIm, [3, 8]);
});

test("mã khoá vẫn còn sau khi Ghi chú cũ hơn 48 giờ bị dọn khỏi kho", () => {
  const k = kho({ pid: PL, cid: "m", hv: "HV Cũ", msgs: [tin("08:00", "HV", "", ["video"])],
    notes: [{ at: "2026-10-09T02:00:00", by: "Phú Trung", x: "A05508 (20/09/2026 - 07/03/2027) - GRADE 1" }] });
  L.donKho(k, t("09:00"));
  const cv = k.convs.get("m");
  assert.equal(cv.notes.size, 0);
  assert.equal(maKhoa(cv), "A05508");
  L.napHoiThoai(k, { pid: PL, cid: "m", notes: [{ at: iso(t("08:30")), by: "Sales", x: "Gia hạn B07777 (…)" }] });
  assert.equal(maKhoa(cv), "B07777"); // mã mới hơn thay mã cũ
  L.napHoiThoai(k, { pid: PL, cid: "m", ma: "A05508", maLuc: Date.parse("2026-10-09T02:00:00Z") }); // nạp lại từ đĩa: không đè mã mới
  assert.equal(maKhoa(cv), "B07777");
});

// ---- Luật 30/11 (anh Dũng chốt, lần 2): ghim cuốn chiếu. Ca chờ thật quá 6 giờ, xếp từ dưới cùng Pancake lên,
// mỗi GV đang trực giữ tối đa 7 ca, cả lượt tối đa 20; bỏ việc Sales thường, ca gấp ghim ngay; mỗi lượt soát lại ai đã trả lời.
const H = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const lich6 = { [NGAY]: { gio: { "Đức Hiếu": H(8, 14), "Thành Vinh": H(8, 20) }, check: {} } };
const lich1 = { [NGAY]: { gio: { "Thành Vinh": H(8, 20) }, check: {} } };
const ban6 = (k, hhmm, st, docLuc = null, lc = lich6) => {
  const now = t(hhmm);
  const ds = L.tinhCanhBao(k, lc, now).filter((c) => c.loai !== "gv-im" && c.loai !== "ca-doi");
  return taoBanTin({ ds, kho: k, lich: lc, now, cfg: L.MAC_DINH, st, ghi: true, docLuc });
};
const kho6 = () => kho(
  { pid: PL, cid: "x", hv: "HV Lâu", msgs: [tin("07:00", "Đức Hiếu", "sửa bài nhé"), tin("08:00", "HV", "", ["video"])] },
  { pid: PL, cid: "y", hv: "HV Mới Chờ", msgs: [tin("07:00", "Thành Vinh", "sửa bài nhé"), tin("13:00", "HV", "", ["video"])] },
);
const SUA = "Thầy xem bài rồi nha, ô 3 tập chậm 5 lần đúng liền, thứ 4 gửi lại";

test("30/11: chỉ ghim ca chờ quá 6 giờ, xếp đúng thứ tự từ dưới cùng Pancake lên (theo tin cuối của HV), bỏ Sales thường", () => {
  const k = kho(
    { pid: PL, cid: "x", hv: "HV Tám Giờ", msgs: [tin("07:00", "Đức Hiếu", "sửa"), tin("08:00", "HV", "", ["video"])] },
    { pid: PL, cid: "w", hv: "HV Gửi Thêm", msgs: [tin("07:00", "Đức Hiếu", "sửa"), tin("07:30", "HV", "", ["video"]), tin("08:30", "HV", "", ["video"])] },
    { pid: PL, cid: "y", hv: "HV Mới Chờ", msgs: [tin("07:00", "Thành Vinh", "sửa"), tin("13:00", "HV", "", ["video"])] },
    { pid: PL, cid: "s", hv: "Khách Hỏi Giá", msgs: [tin("07:00", "HV", "Cho mình hỏi học phí khóa đồng hành bao nhiêu ạ?")] },
  );
  const st = { viec: {} };
  const b = ban6(k, "14:40", st);
  // dưới cùng Pancake (tin cuối 08:00) đứng đầu; HV Gửi Thêm chờ lâu hơn nhưng tin cuối 08:30 nên nằm trên
  assert.match(b.text, /^📋 Tồn ca 14:40\n\n1\. HV Tám Giờ - 6h40p - chưa có mã - Đức Hiếu\n2\. HV Gửi Thêm - 7h10p - chưa có mã - Đức Hiếu\n/); // 01/12: form Tồn ca
  assert.doesNotMatch(b.text, /Page lớn|Page nhỏ|GV xử lý|đã chờ|ca đang ghim/);
  assert.match(b.text, /⏱ Ca đã ghim xử lý theo thứ tự.*\n• Hết ca chưa xử lý, người khác làm thay: người làm thay \+1 WU, người được giao −1 WU.*\n• Thiếu trách nhiệm gây hậu quả nghiêm trọng: đền tiền\.$/);
  assert.doesNotMatch(b.text, /⬇️|↩️|🆕/);
  assert.doesNotMatch(b.text, /HV Mới Chờ|Khách Hỏi Giá|Sales/);
  assert.equal(ban6(kho6(), "13:50", { viec: {} }).text, null); // chưa đủ 6 giờ thì chưa ghim
});

test("30/11: 1 GV trực giữ tối đa 7 ca; ai xong ca nào bot soát lại rồi ghim ca kế (cuốn chiếu)", () => {
  const convs = Array.from({ length: 9 }, (_, i) => ({ pid: PL, cid: "c" + i, hv: `HV ${i + 1}`,
    msgs: [tin("06:00", "Thành Vinh", "sửa"), tin(`07:${String(10 + i).padStart(2, "0")}`, "HV", "", ["video"])] }));
  const k = kho(...convs), st = { viec: {} };
  const b = ban6(k, "14:00", st, null, lich1);
  assert.equal(b.soMoi, 7); assert.equal(b.soCho, 2);
  assert.match(b.text, /📌 Đang giữ: Thành Vinh 7\/7/); assert.doesNotMatch(b.text, /📦|chưa ghim/); // 01/12: bỏ dòng 📦
  assert.match(b.text, /\n7\. HV 7 - .* - Thành Vinh/); assert.doesNotMatch(b.text, /HV 8 -|HV 9 -/);
  L.napHoiThoai(k, { pid: PL, cid: "c0", msgs: [tin("14:10", "Nguyễn Thành Vinh", SUA)] });
  const b2 = ban6(k, "14:20", st, t("14:15"), lich1);
  assert.match(b2.text, /🔎 Soát lại\n✅ HV 1 - Thành Vinh xong 14:10/);
  assert.equal(b2.soMoi, 1); assert.match(b2.text, /\n7\. HV 8 - .* - Thành Vinh/); assert.doesNotMatch(b2.text, /HV 9 -/); assert.match(b2.text, /\n1\. HV 2 -/);
  assert.equal(b2.soCho, 1);
});

test("30/11: 2 GV trực → tối đa 14 ca; cả lượt không quá 20", () => {
  const convs = Array.from({ length: 30 }, (_, i) => ({ pid: PL, cid: "d" + i, hv: `HV ${i + 1}`,
    msgs: [tin(`07:${String(i).padStart(2, "0")}`, "HV", "", ["video"])], notes: [{ at: iso(t("06:00")), by: "Sales", x: "A0" + String(1000 + i) }] }));
  const k = kho(...convs);
  const b = ban6(k, "14:10", { viec: {} });
  assert.equal(b.soMoi, 14); assert.equal(b.soCho, 16);
  assert.match(b.text, /Đức Hiếu 7\/7/); assert.match(b.text, /Thành Vinh 7\/7/);
  const lich4 = { [NGAY]: { gio: { "Đức Hiếu": H(8, 20), "Thành Vinh": H(8, 20), "Thư Nguyễn": H(8, 20), "Gia Hoà": H(8, 20) }, check: {} } };
  assert.equal(ban6(k, "14:10", { viec: {} }, null, lich4).soMoi, 20);
});

test("30/11: ca gấp (réo) ghim ngay, không cần đủ 6 giờ; 01/12: việc Sales (đã chuyển khoản) bỏ hẳn khỏi bản tin", () => {
  const k = kho(
    { pid: PL, cid: "g1", hv: "Khách Đã CK", msgs: [tin("14:00", "HV", "Mình đã chuyển khoản rồi nhé, bill đây ạ", ["photo"])] },
    { pid: PL, cid: "g2", hv: "HV Réo", msgs: [tin("10:00", "Đức Hiếu", "sửa"), tin("13:00", "HV", "", ["video"]), tin("14:00", "HV", "thầy ơi sao chưa ai sửa bài cho em vậy??")] },
  );
  const b = ban6(k, "14:20", { viec: {} });
  assert.doesNotMatch(b.text, /Khách Đã CK|Sales/);
  assert.match(b.text, /🔴 Ca gấp\n1\. HV Réo - 1h20p - chưa có mã - Đức Hiếu/);
});

test("30/11: người khác trả lời thay → ghi rõ, kèm kết quả để lưu sổ", () => {
  const k = kho6(), st = { viec: {} };
  const so = (ban6(k, "14:10", st), Object.values(st.viec).find((x) => x.hv === "HV Lâu").so);
  L.napHoiThoai(k, { pid: PL, cid: "x", msgs: [tin("14:30", "Nguyễn Thành Vinh", SUA)] });
  const b = ban6(k, "14:40", st);
  assert.ok(so);
  assert.match(b.text, /↪️ HV Lâu - Thành Vinh làm thay 14:30 \(giao Đức Hiếu\)/); // còn trong ca của Đức Hiếu: không "quá ca"
  assert.equal(b.ketQua.length, 1); assert.equal(b.ketQua[0].dungNguoi, false); assert.equal(b.ketQua[0].traLoi, "Thành Vinh"); assert.equal(b.ketQua[0].quaCa, null);
  assert.equal(ban6(k, "15:00", st).text, null); // đã soát thì không báo lại
});

test("30/11: GV báo xong mà lượt đọc sau đó vẫn thấy HV chờ → nhắc lại đúng người đó", () => {
  const k = kho6(), st = { viec: {} };
  const so = (ban6(k, "14:10", st), Object.values(st.viec).find((x) => x.hv === "HV Lâu").so);
  assert.match(xuLyLenh(`xong ${so}`, st, L.MAC_DINH, t("14:15"), "Hiếu"), /đã xong/);
  assert.equal(ban6(k, "14:20", st, t("14:12")).text, null); // lượt đọc cũ hơn lúc báo xong: chưa kết luận, không ghim lại
  const b = ban6(k, "14:40", st, t("14:35"));
  assert.match(b.text, /1\. HV Lâu - .* - Đức Hiếu/); assert.equal(Object.values(st.viec).find((x) => x.so === so).xongSai, 1);
});

test("30/11: người được giao hết ca → giao lại GV đang trực, giữ lịch sử giao", () => {
  const k = kho6(), st = { viec: {} };
  ban6(k, "14:10", st);
  const b = ban6(k, "15:10", st);
  assert.match(b.text, /1\. HV Lâu - .* - Thành Vinh/);
  const s = Object.values(st.viec).find((x) => x.hv === "HV Lâu");
  assert.deepEqual(s.lichSu.map((x) => x.ai), ["Đức Hiếu", "Thành Vinh"]);
});

test("30/11: dữ liệu thiếu tin GV lúc ghim, lượt sau đọc lại thấy đã trả lời từ trước → báo ghim nhầm, không tính cho ai", () => {
  const k = kho6(), st = { viec: {} };
  const so = (ban6(k, "14:10", st), Object.values(st.viec).find((x) => x.hv === "HV Lâu").so);
  L.napHoiThoai(k, { pid: PL, cid: "x", msgs: [tin("09:00", "Đức Hiếu", SUA)] }); // tin trả lời lúc 09:00 mà lượt đọc trước bị lỡ
  const b = ban6(k, "14:30", st);
  assert.ok(so); assert.match(b.text, /🚫 HV Lâu - ghim nhầm, Đức Hiếu đã trả lời 09:00/);
  assert.equal(b.ketQua[0].ghimNham, true); assert.equal(b.ketQua[0].dungNguoi, false);
});

test("30/11: ca đã ghim mà dữ liệu hội thoại bị dọn (quá hạn giữ) → ghi 'chưa xác minh', không kết luận không ai trả lời", () => {
  const k = kho6(), st = { viec: {} };
  const so = (ban6(k, "14:10", st), Object.values(st.viec).find((x) => x.hv === "HV Lâu").so);
  L.donKho(k, t("14:20"), 60e3); // dọn hết tin cũ hơn 1 phút
  const b = ban6(k, "14:30", st);
  assert.ok(so); assert.match(b.text, /⌛ HV Lâu - chưa xác minh được ai trả lời \(giao Đức Hiếu\)/);
  assert.equal(b.ketQua[0].chuaXacMinh, true);
});

test("30/11: nhân viên đã trả lời rồi HV chỉ gửi 1 ảnh không chữ (sticker dạng ảnh) → không coi là chờ; 2 ảnh hay ảnh kèm câu hỏi thì vẫn chờ", () => {
  const cho = (...msgs) => L.phanTichCho(kho({ pid: PL, cid: "s", hv: "HV", msgs: [tin("07:00", "Củ Cải Trắng", "có gì thầy gửi thêm 1 quyển nữa cho chị hen"), ...msgs] }).convs.get("s"), L.MAC_DINH);
  assert.equal(cho(tin("07:01", "HV", "", ["photo"])), null);
  assert.equal(cho(tin("07:01", "HV", "", ["photo", "reaction"])), null);
  assert.notEqual(cho(tin("07:01", "HV", "", ["photo"]), tin("07:02", "HV", "", ["photo"])), null);
  assert.notEqual(cho(tin("07:01", "HV", "Thầy ơi chỗ khoanh đỏ này là nốt gì ạ?", ["photo"])), null);
  assert.notEqual(cho(tin("07:01", "HV", "", ["video"])), null);
});

test("30/11: Page nhỏ (page Sales) – tin đã có người Sales xem thì không ghim", () => {
  const PN = "101519556017748";
  const k = kho(
    { pid: PN, cid: "n1", hv: "Khách Page Nhỏ", msgs: [tin("06:00", "Củ Cải Trắng", "chào chị"), tin("07:00", "HV", "", ["video"])],
      tt: { seen: true, unread_count: 0, luc: iso(t("07:30")), rsu: [{ n: "Củ Cải Trắng", at: iso(t("07:10")) }] } },
    { pid: PN, cid: "n2", hv: "Khách Chưa Ai Xem", msgs: [tin("06:00", "Đức Hiếu", "sửa"), tin("07:00", "HV", "", ["video"])] },
  );
  const b = ban6(k, "14:10", { viec: {} });
  assert.doesNotMatch(b.text || "", /Khách Page Nhỏ/);
  assert.doesNotMatch(b.text || "", /Khách Chưa Ai Xem/); // 02/12: Page nhỏ không vào ca thường, kể cả có clip
  // 02/12: học viên réo ở Page nhỏ thì vào Ca gấp.
  L.napHoiThoai(k, { pid: PN, cid: "n2", msgs: [tin("14:00", "HV", "Thầy ơi sao chưa ai sửa bài cho em vậy??")] });
  assert.match(ban6(k, "14:20", { viec: {} }).text, /🔴 Ca gấp\n1\. Khách Chưa Ai Xem - 7h20p - chưa có mã - Đức Hiếu/);
});

test("30/11: GV trong ca im từ 30 phút → khối '⏸ GV im lặng' báo anh Dũng; làm lại rồi im tiếp thì báo lần mới", () => {
  const lc = { [NGAY]: { gio: { "Đức Hiếu": H(8, 14) }, check: {} } };
  const k = kho({ pid: PL, cid: "a", hv: "HV A", msgs: [tin("09:00", "Đức Hiếu", "thầy xem rồi nha")] }), st = { viec: {} };
  const ban = (hhmm) => { const now = t(hhmm); return taoBanTin({ ds: L.tinhCanhBao(k, lc, now), kho: k, lich: lc, now, cfg: L.MAC_DINH, st, ghi: true }); };
  assert.equal(ban("09:25").text, null); // mới 25 phút
  assert.match(ban("09:31").text, /⏸ GV im trong ca\n1\. Đức Hiếu - im 31p - tin cuối 09:00/);
  assert.equal(ban("09:50").text, null); // cùng quãng im: không báo lại
  L.napHoiThoai(k, { pid: PL, cid: "a", msgs: [tin("10:00", "Đức Hiếu", "ok em")] });
  assert.match(ban("10:35").text, /1\. Đức Hiếu - im 35p - tin cuối 10:00/);
});

test("01/12: lệnh 'xong/nhận 3' hiểu là SỐ DÒNG trên bản tin gần nhất (form cuốn chiếu không còn #số); ca gấp đánh số nối tiếp", () => {
  const k = kho(
    { pid: PL, cid: "x", hv: "HV Lâu", msgs: [tin("07:00", "Đức Hiếu", "sửa bài nhé"), tin("08:00", "HV", "", ["video"])] },
    { pid: PL, cid: "g2", hv: "HV Réo", msgs: [tin("10:00", "Đức Hiếu", "sửa"), tin("13:00", "HV", "", ["video"]), tin("14:00", "HV", "thầy ơi sao chưa ai sửa bài cho em vậy??")] },
  );
  const st = { viec: {} };
  const b1 = ban6(k, "14:10", st);
  assert.match(b1.text, /\n1\. HV Lâu /);
  assert.match(b1.text, /🔴 Ca gấp\n2\. HV Réo/); // nối tiếp, không đánh lại từ 1
  // Một ca chờ lâu hơn mới lọt vào kho: nó nằm dưới cùng Pancake nên lên dòng 1, nhưng số việc nội bộ lại lớn hơn.
  L.napHoiThoai(k, { pid: PL, cid: "z", hv: "HV Cũ Hơn", msgs: [tin("06:30", "Đức Hiếu", "sửa bài nhé"), tin("07:00", "HV", "", ["video"])] });
  const b2 = ban6(k, "14:20", st);
  assert.match(b2.text, /\n1\. HV Cũ Hơn /);
  assert.match(b2.text, /\n2\. HV Lâu /);
  assert.match(b2.text, /🔴 Ca gấp\n3\. HV Réo/);
  const so = (ten) => Object.values(st.viec).find((x) => x.hv === ten).so;
  assert.notEqual(so("HV Cũ Hơn"), 1); // số nội bộ khác số dòng → trước đây "xong 1" sẽ đánh xong nhầm HV Lâu
  assert.match(xuLyLenh("xong 1", st, L.MAC_DINH, t("14:25"), "Hiếu"), /✅ 1 \(HV Cũ Hơn\): đã xong/);
  assert.ok(Object.values(st.viec).find((x) => x.hv === "HV Cũ Hơn").xong);
  assert.ok(!Object.values(st.viec).find((x) => x.hv === "HV Lâu").xong);
  assert.match(xuLyLenh("nhận 3", st, L.MAC_DINH, t("14:26"), "Hiếu"), /👍 3 \(HV Réo\): Hiếu nhận/);
  assert.match(xuLyLenh("xong 9", st, L.MAC_DINH, t("14:27"), "Hiếu"), /Không thấy việc 9/);
});

test("01/12: người được giao hết ca chưa xử lý, người khác làm thay → soát ghi 'quá ca' (QL xét +1/−1 WU), lưu sổ người giao đầu", () => {
  const k = kho6(), st = { viec: {} };
  ban6(k, "14:10", st);            // ghim cho Đức Hiếu (trực tới 15:00)
  ban6(k, "15:10", st);            // Đức Hiếu hết ca → giao lại Thành Vinh
  L.napHoiThoai(k, { pid: PL, cid: "x", msgs: [tin("15:20", "Nguyễn Thành Vinh", SUA)] });
  const b = ban6(k, "15:30", st);
  assert.match(b.text, /↪️ HV Lâu - Thành Vinh làm thay 15:20 \(giao Đức Hiếu, quá ca\)/);
  assert.equal(b.ketQua[0].quaCa.giaoDau, "Đức Hiếu"); assert.equal(b.ketQua[0].quaCa.lamThay, "Thành Vinh");
});

test("01/12: ca GV đã bàn giao Sales trong nhóm Messenger (sau lúc HV chờ) → bỏ khỏi Tồn ca", () => {
  const k = kho6(), now = t("14:10");
  const ds = L.tinhCanhBao(k, lich6, now).filter((c) => c.loai !== "gv-im" && c.loai !== "ca-doi");
  const banGiao = { "Team CSKH & GV (Online)": { tin: [{ gio: t("08:30"), ten: "HV Lâu", loai: "giao-sales", noiDung: "HV Lâu - ck - @Củ Cải Trắng (Sales)", tim: false }] } };
  const b = taoBanTin({ ds, kho: k, lich: lich6, now, cfg: L.MAC_DINH, st: { viec: {} }, ghi: true, banGiao });
  assert.ok(!b.text || !/HV Lâu/.test(b.text));
  const b2 = taoBanTin({ ds, kho: k, lich: lich6, now, cfg: L.MAC_DINH, st: { viec: {} }, ghi: true, banGiao: { x: { tin: [{ ...banGiao["Team CSKH & GV (Online)"].tin[0], gio: t("06:00") }] } } });
  assert.match(b2.text, /1\. HV Lâu - /); // bàn giao từ trước lúc HV gửi bài (08:00) → bài mới vẫn là việc GV
});

test("01/12: nhân viên nhắn cuối là Sales, HV không gửi clip (vd gửi bill) → Sales đang xử lý, không ghim; HV gửi clip thì vẫn ghim", () => {
  const k = kho(
    { pid: PL, cid: "b", hv: "Khách Gửi Bill", msgs: [tin("07:00", "Củ Cải Trắng", "Thầy gửi mình thông tin CK nè"), tin("07:15", "HV", "Em gửi ha", ["photo"])] },
    { pid: PL, cid: "c", hv: "HV Gửi Clip", msgs: [tin("07:00", "Củ Cải Trắng", "mình gửi bài cho thầy nha"), tin("07:15", "HV", "", ["video"])] },
  );
  const b = ban6(k, "14:10", { viec: {} });
  assert.doesNotMatch(b.text, /Khách Gửi Bill/);
  assert.match(b.text, /HV Gửi Clip - /);
});

test("01/12: bản cuốn chiếu bỏ nhắc 30′/60′ – không có gì mới thì không gửi lại nguyên danh sách", () => {
  const k = kho6(), st = { viec: {} };
  assert.match(ban6(k, "14:10", st).text, /1\. HV Lâu /);
  assert.equal(ban6(k, "14:40", st).text, null); // trước đây: gửi lại y hệt vì "nhắc 30′"
  assert.equal(ban6(k, "14:55", st).text, null); // trước đây: gửi lại vì "quá 60′"
});

test("01/12: anh Dũng tự trả lời ca giao 'anh Dũng' → soát ghi đúng người, không phải 'Quốc Dũng làm thay'", () => {
  const trong = { [NGAY]: { gio: { "Đức Hiếu": H(8, 12) }, check: {} } }; // từ 13:00 không ai trực → giao anh Dũng
  const k = kho6(), st = { viec: {} };
  assert.match(ban6(k, "14:10", st, null, trong).text, /1\. HV Lâu - .* - Quốc Dũng/);
  L.napHoiThoai(k, { pid: PL, cid: "x", msgs: [tin("14:20", "Lê Bùi Quốc Dũng", SUA)] });
  const b = ban6(k, "14:30", st, null, trong);
  assert.match(b.text, /✅ HV Lâu - Quốc Dũng xong 14:20/);
  assert.doesNotMatch(b.text, /↪️/);
  assert.equal(b.ketQua.find((x) => x.hv === "HV Lâu").dungNguoi, true);
});

test("01/12: câu xác nhận lệnh ở bản cuốn chiếu không còn hứa 'nhắc lại sau 30′'", () => {
  const k = kho6(), st = { viec: {} };
  ban6(k, "14:10", st);
  const nhan = xuLyLenh("nhận 1", st, L.MAC_DINH, t("14:12"), "Hiếu");
  assert.match(nhan, /👍 1 \(HV Lâu\): Hiếu nhận$/);
  assert.match(xuLyLenh("chuyển Vinh Thành 1", st, L.MAC_DINH, t("14:13"), "Dũng") || "", /chuyển cho|trùng|không biết/);
  assert.doesNotMatch(xuLyLenh("chuyen hieu 1", st, L.MAC_DINH, t("14:14"), "Dũng"), /nhắc lại/);
  assert.match(xuLyLenh("xong 1", st, L.MAC_DINH, t("14:15"), "Hiếu"), /đã xong \(Hiếu\), lượt đọc sau bot kiểm lại trên Pancake/);
});

test("01/12: mốc chờ tính từ tin đầu tiên cần trả lời – bỏ tin cảm ơn / 'dạ' đứng trước (ca 70 giờ)", () => {
  const k = kho({ pid: PL, cid: "c", hv: "HV Cảm Ơn", msgs: [
    tin("07:00", "Đức Hiếu", SUA), tin("07:10", "HV", "Thanks thầy nhiều"), tin("07:12", "HV", "Dạ thầy, em cảm ơn thầy nhiều lắm, em tập tiếp ạ"),
    tin("13:45", "HV", "", ["video"]), tin("14:08", "HV", "Thầy thấy em xếp ngón vậy được không thầy?????")] });
  const a = L.phanTichCho(k.convs.get("c"), L.MAC_DINH);
  assert.equal(a.tCho, t("13:45")); // trước đây 07:10
  assert.equal(a.clip, 1);
  // Chỉ có tin cảm ơn thì vẫn không tính là chờ.
  const k2 = kho({ pid: PL, cid: "d", hv: "HV Chỉ Cảm Ơn", msgs: [tin("07:00", "Đức Hiếu", SUA), tin("07:10", "HV", "Thanks thầy nhiều")] });
  assert.equal(L.phanTichCho(k2.convs.get("d"), L.MAC_DINH), null);
});

test("02/12: HV gửi clip nhầm Page nhỏ, nhân viên đã sửa ở Page lớn (cùng tên) → không ghim; Page nhỏ chưa mã thì lấy mã Page lớn", () => {
  const PN = "101519556017748";
  const lon = (msgs) => ({ pid: PL, cid: "lon", hv: "HV Hai Page", msgs, notes: [{ at: iso(t("06:00")), by: "Sales", x: "A06244 (01/09/2026 - 01/12/2026)" }] });
  const nho = { pid: PN, cid: "nho", hv: "HV Hai Page", msgs: [tin("06:00", "Củ Cải Trắng", "chào em"), tin("07:00", "HV", "Thầy xem bài giúp e"), tin("07:01", "HV", "", ["video"]), tin("07:30", "HV", "Thầy ơi sao chưa ai sửa bài cho em vậy??")] };
  // Chưa ai trả lời ở đâu: ghim, mã lấy từ Page lớn.
  const k1 = kho(nho, lon([tin("06:30", "Đức Hiếu", SUA)]));
  const st = { viec: {} };
  assert.match(ban6(k1, "14:10", st).text, /1\. HV Hai Page - \d+h\d+p - A06244 - /);
  // Đã sửa ở Page lớn sau lúc HV chờ: lượt sau soát ghi rõ "ở Page lớn", không còn ghim.
  L.napHoiThoai(k1, { pid: PL, cid: "lon", msgs: [tin("14:15", "Đức Hiếu", SUA)] });
  const b = ban6(k1, "14:20", st);
  assert.match(b.text, /✅ HV Hai Page - Đức Hiếu xong 14:15 ở Page lớn/);
  assert.doesNotMatch(b.text, /\n1\. HV Hai Page/);
  assert.equal(b.ketQua[0].pageTraLoi, "Page lớn");
  // Trả lời ở Page lớn từ TRƯỚC lúc chờ thì không tính.
  const k2 = kho({ ...nho, cid: "nho2" }, lon([tin("06:30", "Đức Hiếu", SUA)]));
  assert.match(ban6(k2, "14:10", { viec: {} }).text, /1\. HV Hai Page/);
  // Chiều ngược lại không nối: Sales trả lời ở Page nhỏ không làm mất ca clip ở Page lớn.
  const k3 = kho(
    { pid: PL, cid: "lon3", hv: "HV Ba", msgs: [tin("06:00", "Đức Hiếu", SUA), tin("07:00", "HV", "", ["video"])] },
    { pid: PN, cid: "nho3", hv: "HV Ba", msgs: [tin("06:50", "HV", "Cho em hỏi học phí BF?"), tin("08:00", "Củ Cải Trắng", "Dạ học phí BF…")] });
  assert.match(ban6(k3, "14:10", { viec: {} }).text, /1\. HV Ba /);
});

test("02/12: nối Page lớn – Page lớn còn chờ thì chưa tính; lấy lần trả lời khép lại lượt cuối, không lấy tin đầu tiên sau mốc", () => {
  const PN = "101519556017748";
  const nho = { pid: PN, cid: "nho4", hv: "HV Bốn", msgs: [tin("06:00", "Củ Cải Trắng", "chào em"), tin("07:00", "HV", "Thầy xem bài giúp e"), tin("07:01", "HV", "", ["video"]), tin("07:30", "HV", "Thầy ơi sao chưa ai sửa bài cho em vậy??")] };
  const k = kho(nho, { pid: PL, cid: "lon4", hv: "HV Bốn", msgs: [tin("06:30", "HV", "Sao em chưa thấy file?"), tin("07:05", "Phú Trung", "thầy gửi lại file rồi nè"),
    tin("07:10", "HV", "Em vẫn không mở được file ạ?"), tin("08:00", "HV", "", ["video"])] });
  const st = { viec: {} };
  assert.match(ban6(k, "14:10", st).text, /1\. HV Bốn /); // Page lớn còn chờ (07:10, 08:00) → ca Page nhỏ vẫn ghim
  L.napHoiThoai(k, { pid: PL, cid: "lon4", msgs: [tin("14:15", "Đức Hiếu", SUA)] });
  assert.match(ban6(k, "14:20", st).text, /✅ HV Bốn - Đức Hiếu xong 14:15 ở Page lớn/); // không phải "Phú Trung 07:05"
});

test("02/12: bot thấy câu trả lời muộn (sau khi đã giao lại) → so với người được giao TẠI LÚC trả lời", () => {
  const k = kho6(), st = { viec: {} };
  ban6(k, "14:10", st);   // ghim Đức Hiếu
  ban6(k, "15:10", st);   // Đức Hiếu hết ca → giao Thành Vinh
  L.napHoiThoai(k, { pid: PL, cid: "x", msgs: [tin("14:30", "Đức Hiếu", SUA)] }); // lượt đọc sau mới thấy tin 14:30
  const b = ban6(k, "15:20", st);
  assert.match(b.text, /✅ HV Lâu - Đức Hiếu xong 14:30/);
  assert.doesNotMatch(b.text, /↪️ HV Lâu/);
});

test("02/12: Tồn ca chỉ ghim ca sửa bài; ca chuyển khoản + có bài vào Ca gấp và giao GV; réo không bài vẫn gấp", () => {
  const c = (cid, hv, ...m) => ({ pid: PL, cid, hv, msgs: [tin("06:00", "Đức Hiếu", SUA), ...m], notes: [{ at: iso(t("05:00")), by: "Sales", x: "A01111 (01/09/2026 - 01/12/2026)" }] });
  const k = kho(
    c("q", "HV Hỏi App", tin("07:00", "HV", "Đầu tiên mình vào mục bài học rồi vào bài tập phải không thầy?")),
    c("s", "HV Gửi Sách", tin("07:00", "HV", "Thầy ơi nhớ gửi đủ giúp chị 2 cuốn sách nhé, cảm ơn thầy nhiều")),
    c("p", "HV Ảnh Trơn", tin("07:00", "HV", "Em vẫn không mở được file bài tập ạ, nó báo là không cho mở xem?"), tin("07:01", "HV", "", ["photo"]), tin("07:01", "HV", "", ["photo"])),
    c("pb", "HV Ảnh Bài", tin("07:00", "HV", "Thầy sửa giúp em ngón tay chỗ này ạ"), tin("07:01", "HV", "", ["photo"])),
    c("v", "HV Clip", tin("07:00", "HV", "", ["video"])),
    c("ck", "HV CK Bài", tin("13:30", "HV", "", ["video"]), tin("13:31", "HV", "Em đã chuyển khoản gia hạn rồi ạ, thầy sửa bài giúp em", ["photo"])),
    c("ck0", "HV CK Không Bài", tin("13:30", "HV", "Em đã chuyển khoản rồi ạ", ["photo"])),
    c("r", "HV Réo", tin("10:00", "HV", "Thầy ơi cho em hỏi lịch học tuần sau?"), tin("13:00", "HV", "Thầy ơi sao chưa ai trả lời em vậy??")),
  );
  const b = ban6(k, "14:10", { viec: {} });
  for (const ten of ["HV Hỏi App", "HV Gửi Sách", "HV Ảnh Trơn", "HV CK Không Bài"]) assert.doesNotMatch(b.text, new RegExp(ten));
  assert.match(b.text, /HV Ảnh Bài - /);
  assert.match(b.text, /HV Clip - /);
  const gap = b.text.split("🔴 Ca gấp")[1] || "";
  assert.match(gap, /HV CK Bài - \d+p - A01111 - (Đức Hiếu|Thành Vinh)/); // ca lai: Ca gấp, giao GV chứ không phải Sales
  assert.match(gap, /HV Réo - /);
});

test("02/12: Page nhỏ chỉ vào Ca gấp khi học viên réo; gửi bài / báo chuyển khoản ở Page nhỏ mà không réo thì không ghim", () => {
  const PN = "101519556017748";
  const k = kho(
    { pid: PN, cid: "pn1", hv: "PN Clip", msgs: [tin("06:00", "Đức Hiếu", SUA), tin("07:00", "HV", "", ["video"])] },
    { pid: PN, cid: "pn2", hv: "PN CK Bài", msgs: [tin("06:00", "Đức Hiếu", SUA), tin("13:30", "HV", "", ["video"]), tin("13:31", "HV", "Em đã chuyển khoản rồi ạ, thầy sửa bài giúp em")] },
    { pid: PN, cid: "pn3", hv: "PN Réo", msgs: [tin("06:00", "Đức Hiếu", SUA), tin("13:00", "HV", "", ["video"]), tin("13:30", "HV", "Thầy ơi sao chưa ai sửa bài cho em vậy??")] },
    { pid: PL, cid: "pl1", hv: "PL CK Bài", msgs: [tin("06:00", "Đức Hiếu", SUA), tin("13:30", "HV", "", ["video"]), tin("13:31", "HV", "Em đã chuyển khoản rồi ạ, thầy sửa bài giúp em")] },
  );
  const b = ban6(k, "14:10", { viec: {} });
  assert.doesNotMatch(b.text, /PN Clip|PN CK Bài/);
  const gap = b.text.split("🔴 Ca gấp")[1] || "";
  assert.match(gap, /PN Réo - /);
  assert.match(gap, /PL CK Bài - /); // ca lai ở Page lớn vẫn gấp
});

test("03/12: link chỉ tính là bài khi kèm lời nhờ sửa; link bài hát nhờ soạn sheet không ghim; clip gửi thẳng vẫn tính", () => {
  const c = (cid, hv, ...m) => ({ pid: PL, cid, hv, msgs: [tin("06:00", "Đức Hiếu", SUA), ...m] });
  const k = kho(
    c("l1", "HV Soạn Sheet", tin("07:13", "HV", "thua thay, vay truoc mat minh chon 2 bai nay, nho thay soan gium ban sheet nhé: Before I Go (Yanni)"), tin("07:13", "HV", "https://youtu.be/abc", ["link"])),
    c("l2", "HV Link Trơn", tin("07:00", "HV", "https://youtu.be/xyz cho em hỏi bài này có học được không ạ?")),
    c("l3", "HV Link Bài", tin("07:00", "HV", "Em trả bài ạ, thầy sửa giúp em https://drive.google.com/file/d/1")),
    c("l4", "HV Clip Thẳng", tin("07:00", "HV", "", ["video"])),
  );
  const b = ban6(k, "14:10", { viec: {} });
  assert.doesNotMatch(b.text, /HV Soạn Sheet|HV Link Trơn/);
  assert.match(b.text, /HV Link Bài - /);
  assert.match(b.text, /HV Clip Thẳng - /);
});

test("03/12: 'thầy xem giúp em với ạ' khi nộp bài không phải réo → ca thường, không vào Ca gấp", () => {
  const k = kho({ pid: PL, cid: "an", hv: "HV Nộp Bài", msgs: [tin("06:00", "Đức Hiếu", SUA), tin("13:39", "HV", "Dạ em trả bài tập thầy xem giúp em với ạ"), tin("13:41", "HV", "", ["video"])] });
  assert.equal(L.phanTichCho(k.convs.get("an"), L.MAC_DINH).reo, false);
  assert.equal(ban6(k, "14:10", { viec: {} }).text, null); // chưa đủ 6 giờ, không gấp
});

test("03/12: đầu bản tin ghi mốc lượt đọc (đối soát :00/:30) khi có nhanLuc", () => {
  const k = kho6(), now = t("14:02");
  const ds = L.tinhCanhBao(k, lich6, now).filter((c) => c.loai !== "gv-im" && c.loai !== "ca-doi");
  const b = taoBanTin({ ds, kho: k, lich: lich6, now, nhanLuc: t("14:00"), cfg: L.MAC_DINH, st: { viec: {} }, ghi: true });
  assert.match(b.text, /^📋 Tồn ca 14:00\n/);
});

test("03/12: Page lớn chỉ ghim hội thoại có tag HỌC VIÊN; chưa đọc được tag thì giữ; ca đang ghim mà không có tag thì bỏ ghim, không quy lỗi", () => {
  const c = (cid, hv) => ({ pid: PL, cid, hv, msgs: [tin("06:00", "Đức Hiếu", "ok"), tin("07:00", "HV", "", ["video"])] });
  const k = kho(c("t1", "Có Tag"), c("t2", "Khách Check Trình Độ"), c("t3", "Chưa Đọc Tag"),
    { pid: PL, cid: "t4", hv: "Khách Réo", msgs: [tin("13:00", "Đức Hiếu", "ok"), tin("13:10", "HV", "", ["video"]), tin("13:30", "HV", "Thầy ơi sao chưa ai trả lời vậy??")] });
  const tag = { t1: true, t2: false, t4: false }, laHV = (cid) => tag[cid] ?? null;
  const ban = (hhmm, st, f) => { const now = t(hhmm); return taoBanTin({ ds: L.tinhCanhBao(k, lich6, now).filter((x) => x.loai !== "gv-im" && x.loai !== "ca-doi"), kho: k, lich: lich6, now, cfg: L.MAC_DINH, st, ghi: true, laHV: f }); };
  const b = ban("14:10", { viec: {} }, laHV);
  assert.match(b.text, /Có Tag - /); assert.match(b.text, /Chưa Đọc Tag - /);
  assert.doesNotMatch(b.text, /Khách Check Trình Độ|Khách Réo/);
  const st = { viec: {} };
  assert.match(ban("14:10", st, null).text, /Khách Check Trình Độ - /); // chưa có luật tag: đang ghim
  const b2 = ban("14:40", st, laHV);
  assert.doesNotMatch(b2.text || "", /Khách Check Trình Độ/);
  assert.equal((b2.ketQua || []).length, 0); // bỏ ghim im lặng, không ghi sổ giao việc
});
