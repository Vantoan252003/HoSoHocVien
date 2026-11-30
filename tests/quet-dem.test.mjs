// Kiểm thử phần thuần code của quét đêm (23/11). Chạy: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { trongKhung, viecTuThe } from "../server/quet-dem.mjs";

const p = (h, m = 0) => h * 60 + m;

test("Khung 02:30–07:00: trong/ngoài giờ", () => {
  assert.equal(trongKhung(p(2, 30), p(2, 30), p(7)), true);
  assert.equal(trongKhung(p(6, 59), p(2, 30), p(7)), true);
  assert.equal(trongKhung(p(7), p(2, 30), p(7)), false);
  assert.equal(trongKhung(p(1, 59), p(2, 30), p(7)), false); // thầy còn làm tới ~2h
});

test("Khung qua nửa đêm (23:00–05:00)", () => {
  assert.equal(trongKhung(p(23, 30), p(23), p(5)), true);
  assert.equal(trongKhung(p(4), p(23), p(5)), true);
  assert.equal(trongKhung(p(12), p(23), p(5)), false);
});

test("Chọn việc từ thẻ đã lưu: đã cập nhật dần ⇒ A, đời cũ chưa có mã tin ⇒ C, thẻ đã chuẩn ⇒ bỏ qua", () => {
  const the = new Map([
    ["x", { ids: ["a"], capNhatDan: { lan: 2 } }],
    ["y", { ids: ["a"], capNhatDan: null }],
    ["z", { card: {} }],
  ]);
  assert.deepEqual(viecTuThe(the), { A: [["A", "x"]], C: [["C", "z"]] });
});
