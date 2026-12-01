// Kiểm thử phần thuần code của "cập nhật dần" thẻ bối cảnh (23/11). Chạy: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { doiMaThe, dieuKienDan } from "../server/the-cap-nhat-dan.mjs";

const tin = (...ids) => ids.map((id) => ({ id }));
const BAY_GIO = Date.parse("2026-11-23T05:00:00Z");

test("Đổi mã nguồn theo mã tin khi khung đọc trượt", () => {
  // Lượt cũ: a b c d (m1..m4). Lượt mới: c d e f (tin a, b đã rơi khỏi khung).
  const card = { lan_truoc: { giao: "x", nguon: ["m3", "m4", "g2"] }, loi_cu: [{ ten: "y", nguon: ["m1", "m4"] }], xung_ho: { nguon: ["m2"] } };
  const ra = doiMaThe(card, ["a", "b", "c", "d"], tin("c", "d", "e", "f"));
  assert.deepEqual(ra.lan_truoc.nguon, ["m1", "m2", "g2"]); // ghi chú g… giữ nguyên
  assert.deepEqual(ra.loi_cu[0].nguon, ["m2"]);            // m1 (tin a) rơi khỏi khung ⇒ bỏ
  assert.deepEqual(ra.xung_ho.nguon, []);
  assert.equal(card.lan_truoc.nguon[0], "m3");             // không sửa thẻ gốc
});

test("Nguồn dạng câu trích (object) không bị đụng", () => {
  const card = { can_luu_y: { nguon: [{ t: "21/11", vai: "hv", text: "..." }] } };
  assert.deepEqual(doiMaThe(card, ["a"], tin("a")).can_luu_y.nguon, card.can_luu_y.nguon);
});

const saved = (o = {}) => ({ card: {}, ids: ["a", "b"], latestId: "b", luc: "2026-11-22T05:00:00Z", phamVi: { daXemHet: true }, capNhatDan: null, ...o });

test("Có 2 tin mới ⇒ được cập nhật dần, bắt đầu từ tin mới đầu tiên", () => {
  assert.deepEqual(dieuKienDan(saved(), tin("a", "b", "c", "d"), { bayGio: BAY_GIO }), { tuViTri: 2, soMoi: 2, lan: 1, tuLuc: "2026-11-22T05:00:00Z" });
});

test("Thẻ đời cũ (chưa lưu mã tin) ⇒ làm từ đầu", () => {
  assert.equal(dieuKienDan(saved({ ids: undefined }), tin("a", "b", "c"), { bayGio: BAY_GIO }), null);
});

test("Chưa đọc đủ chat cũ hoặc đang dùng bản tóm cũ ⇒ làm từ đầu", () => {
  assert.equal(dieuKienDan(saved({ phamVi: { daXemHet: false } }), tin("a", "b", "c"), { bayGio: BAY_GIO }), null);
  assert.equal(dieuKienDan(saved({ phamVi: { daXemHet: true, banCu: {} } }), tin("a", "b", "c"), { bayGio: BAY_GIO }), null);
});

test("Đã cập nhật dần đủ 6 lần, hoặc quá 7 ngày từ lần làm từ đầu ⇒ làm từ đầu", () => {
  assert.equal(dieuKienDan(saved({ capNhatDan: { lan: 6, tuLuc: "2026-11-22T05:00:00Z" } }), tin("a", "b", "c"), { bayGio: BAY_GIO }), null);
  assert.equal(dieuKienDan(saved({ luc: "2026-11-15T05:00:00Z" }), tin("a", "b", "c"), { bayGio: BAY_GIO }), null);
});

test("Mất dấu tin cũ, không có tin mới, hoặc quá 30 tin mới ⇒ không cập nhật dần", () => {
  assert.equal(dieuKienDan(saved({ latestId: "z" }), tin("a", "b", "c"), { bayGio: BAY_GIO }), null);
  assert.equal(dieuKienDan(saved(), tin("a", "b"), { bayGio: BAY_GIO }), null);
  const nhieu = tin("b", ...Array.from({ length: 31 }, (_, i) => "n" + i));
  assert.equal(dieuKienDan(saved(), nhieu, { bayGio: BAY_GIO }), null);
});
