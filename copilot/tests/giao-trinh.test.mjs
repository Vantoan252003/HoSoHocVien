// Kiểm thử tra vị trí giáo trình (P1). Chạy: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { traViTri, napDanhMuc, danhSachChon } from "../server/giao-trinh.mjs";

const B = "nlcb-7";
const tra = (bai, trang, chon) => traViTri(B, bai, trang, chon);

test("Danh mục: mã không trùng, mọi mục bài tập có bài học hợp lệ, trang PDF tính được", () => {
  const dm = napDanhMuc(B);
  assert.equal(new Set(dm.muc.map((m) => m.ma)).size, dm.muc.length);
  for (const m of dm.muc) {
    if (m.loai === "bai_tap") assert.ok(dm.bai_hoc[m.bai_hoc], m.ma);
    if (m.trang) assert.ok(m.trangPdf[0] && m.trangPdf[1], m.ma);
  }
  // Đối chiếu tận mắt 19/11/2026: PDF 16 = Trang 0, PDF 66 = Trang 44, PDF 114 = Trang 91.
  assert.deepEqual(dm.theoMa.get("n7-00a").trangPdf, [16, 16]);
  assert.deepEqual(dm.theoMa.get("n7-44a").trangPdf, [66, 66]);
  assert.deepEqual(dm.theoMa.get("n7-91").trangPdf, [114, 115]);
});

test("Tên bài rõ ⇒ đủ Grade, Chương, Bài học, Trang", () => {
  const r = tra("CON CHIM RI");
  assert.equal(r.ketQua.length, 1);
  assert.equal(r.ketQua[0].trangThai, "ro");
  assert.equal(r.ketQua[0].viTri, "Grade 1 · Chương 1 · Bài học 6 · Tr.8");
});

test("Kiểu AI ghi kèm đoạn và trang vẫn nhận đúng", () => {
  const r = tra("JE COMMENCE (tr.1): 10 ô cuối");
  assert.equal(r.ketQua[0].ma, "n7-01a");
});

test("Tên dài thắng tên ngắn: Petite Berceuse không bị nhận nhầm thành Berceuse", () => {
  assert.equal(tra("Petite Berceuse").ketQua[0].ma, "n7-44b");
  assert.equal(tra("Berceuse").ketQua[0].ma, "n7-02b");
});

test("Một bản có ở nhiều bài học ⇒ không tự chốt, đưa lựa chọn", () => {
  const r = tra("Sonatina");
  assert.equal(r.ketQua[0].trangThai, "nhieu");
  assert.deepEqual(r.ketQua[0].lua.map((x) => x.ma).sort(), ["n7-16", "n7-39", "n7-71"]);
});

test("Có số trang hoặc số bài học trong chat ⇒ phân biệt được", () => {
  assert.equal(tra("Sonatina (tr.39)").ketQua[0].ma, "n7-39");
  assert.equal(tra("A Seaside Town", "tr.32").ketQua[0].ma, "n7-32");
  assert.equal(tra("Always With Me - Bài học 13").ketQua[0].ma, "n7-42");
  assert.equal(tra("Sonatina chương II").ketQua[0].ma, "n7-71");
});

test("Ghép nhiều bài bằng ' + ' ⇒ mỗi bài một kết quả, tối đa 3, kèm số bài học để giao diện gộp", () => {
  const r = tra("CON CHIM RI + BT LUYỆN QUÃNG 6 + BT LUYỆN NGÓN 8 QUÃNG + YOU RAISE ME UP");
  assert.deepEqual(r.ketQua.map((k) => k.ma), ["n7-08", "n7-09", "n7-10"]);
  assert.deepEqual(r.ketQua.map((k) => k.baiHoc), [6, 6, 6]);
  assert.deepEqual(r.ketQua[0].trang, [8, 8]);
});

test("Hai bài tập luyện quãng 8 khác nhau không lẫn", () => {
  assert.equal(tra("BT LUYỆN QUÃNG 8").ketQua[0].ma, "n7-27");
  assert.equal(tra("BT luyện ngón 8 quãng").ketQua[0].ma, "n7-10");
  // 14/12: "BT luyện ngón" trống không thường là bài luyện ngón 1, 2 đầu khoá ⇒ không được đoán là bài 8 quãng (đọc 40 ca: 29 ca sai).
  assert.equal(tra("em tập BT luyện ngón nhé").ketQua.some((k) => k.ma === "n7-10"), false);
  assert.equal(tra("bài tập luyện ngón 1").ketQua.some((k) => k.ma === "n7-10"), false);
  assert.equal(tra("BT luyện ngón (trang 10)").ketQua[0].ma, "n7-10");
});

test("Chỉ có số bài học ⇒ vị trí cả bài học, ghi rõ chưa biết bài tập nào", () => {
  const r = tra("Bài học 6");
  assert.equal(r.ketQua[0].trangThai, "bai_hoc");
  assert.equal(r.ketQua[0].viTri, "Grade 1 · Chương 1 · Bài học 6 · Tr.8–10");
  const r12 = tra("BÀI HỌC 12");
  assert.equal(r12.ketQua[0].viTri, "Grade 1 · Chương 2 · Bài học 12");
});

test("Bài ngoài sách hoặc không có tên ⇒ không bịa vị trí", () => {
  assert.deepEqual(tra("Nhật ký của mẹ (đoạn 2)").ketQua, []);
  assert.deepEqual(tra(null).ketQua, []);
  assert.deepEqual(tra("bài mới").ketQua, []);
});

test("Phần không có Chương: Luyện tập tổng hợp, Đề thi", () => {
  assert.equal(tra("Ướt mi").ketQua[0].viTri, "Grade 2 · Luyện tập tổng hợp · Tr.78");
  assert.equal(tra("Fur Elise").ketQua[0].viTri, "Grade 2 · Đề thi · Tr.83–86");
});

test("Thầy chọn tay ⇒ dùng lựa chọn của thầy; AI đổi sang bài khác ⇒ lựa chọn tự hết hiệu lực", () => {
  const chon = { ban: B, ma: "n7-71", baiLuc: "Sonatina" };
  const r = tra("Sonatina", null, chon);
  assert.equal(r.ketQua[0].ma, "n7-71");
  assert.equal(r.ketQua[0].tuThay, true);
  assert.equal(tra("Kiss the rain", null, { ...chon, baiLuc: "Sonatina" }).ketQua[0].ma, "n7-50");
  assert.equal(tra("Nhật ký của mẹ", null, { ban: B, ma: "ngoai", baiLuc: "Nhật ký của mẹ" }).ngoai, true);
  // Lựa chọn thuộc bản giáo trình khác ⇒ bỏ qua
  assert.equal(tra("Sonatina", null, { ...chon, ban: "nlcb-8" }).ketQua[0].trangThai, "nhieu");
});

test("Danh sách chọn tay nhóm theo Grade/Chương, đủ mọi mục", () => {
  const d = danhSachChon(B);
  assert.equal(d.nhom.reduce((s, g) => s + g.muc.length, 0), napDanhMuc(B).muc.length);
  assert.match(d.nhom[0].nhan, /^Grade 1 · Chương 1/);
});

test("Cách gọi của đội: 'BÀI luyện…' = 'BT luyện…', 'dấu móc đơn' = 'nốt móc đơn'", () => {
  assert.equal(tra("BÀI LUYỆN NGÓN 8 QUÃNG").ketQua[0].ma, "n7-10");
  assert.equal(tra("BT LUYỆN DẤU MÓC ĐƠN").ketQua[0].ma, "n7-12");
  assert.equal(tra("bài tập luyện đảo phách").ketQua[0].ma, "n7-62");
});

test("Có bài tập cụ thể thì không hiện thêm dòng 'cả bài học' cùng số", () => {
  const r = tra("BÀI HỌC 11 + BT LUYỆN QUÃNG 8");
  assert.deepEqual(r.ketQua.map((k) => k.ma), ["n7-27"]);
});

test("Nhãn của dòng 'nhiều vị trí' là chữ trong thẻ, không phải tên một mục cụ thể", () => {
  assert.equal(tra("BT LUYỆN DẤU THĂNG").ketQua[0].ten, "BT LUYỆN DẤU THĂNG");
});
