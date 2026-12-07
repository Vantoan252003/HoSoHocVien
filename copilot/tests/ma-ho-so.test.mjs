// Kiểm thử tra mã khoá theo hồ sơ (dữ liệu giả).
import { test } from "node:test";
import assert from "node:assert/strict";
import { docDuLieuThat, dungBang, maHienTai } from "../server/ma-ho-so.mjs";

// Dòng hv: [mã, tên FB, gmail, gói, giáo trình, loại, ngày ĐK, ..., cột 17 = trạng thái]
const dong = (ma, gmail, dk, tt) => { const r = Array(22).fill(""); r[0] = ma; r[1] = "Tên"; r[2] = gmail; r[6] = dk; r[17] = tt; return r; };
const DL = {
  ngay: 20785,
  hv: [dong("A04416", "a@x", 20000, "Đã hết hạn"), dong("A06201", "a@x", 20780, "Đã hẹn ngày học"),
    dong("A05508", "b@x", 20350, "Đang học"), dong("A01217", "c-moi@x", 20500, "Đang học"), dong("A00131", "c-cu@x", 19900, "Đã hết hạn")],
  pk: { A04416: ["Tên", 0, "LON", [], "377733953001639_111"], A05508: ["Tên", 0, "LON", [], "377733953001639_222"], A00131: ["Tên", 0, "NHO", [], "101519556017748_333"] },
  gop: [["A01217", "A00131"]],
};

test("đọc DU_LIEU_THAT cả khi cả trang bị bọc trong 1 chuỗi JS", () => {
  const thuong = `<script>window.DU_LIEU_THAT=${JSON.stringify(DL)};</script>`;
  const boc = `<script>var trang="<script>window.DU_LIEU_THAT=${JSON.stringify(DL).replace(/"/g, '\\"')};\\n<\\/script>";</script>`;
  assert.deepEqual(docDuLieuThat(thuong).pk, DL.pk);
  assert.deepEqual(docDuLieuThat(boc).hv[1], DL.hv[1]);
});

test("mã hiện tại: nối theo hội thoại, gom theo người, chọn mã còn hiệu lực mới nhất", () => {
  const b = dungBang(DL);
  assert.equal(maHienTai(b, "377733953001639_222", null), "A05508");              // hồ sơ có, Ghi chú đã bị dọn
  assert.equal(maHienTai(b, "377733953001639_111", null), "A06201");              // hồ sơ nối mã cũ → lấy mã gia hạn cùng người
  assert.equal(maHienTai(b, "377733953001639_111", "A06201"), "A06201");
  assert.equal(maHienTai(b, "101519556017748_333", null), "A01217");              // đổi Gmail (gộp hồ sơ)
  assert.equal(maHienTai(b, "999_999", "A09999"), "A09999");                      // mã mới chưa có trong hồ sơ: tin Ghi chú
  assert.equal(maHienTai(b, "999_999", null), null);
  assert.equal(maHienTai(null, "x", "A01111"), "A01111");                         // chưa nạp hồ sơ
});
