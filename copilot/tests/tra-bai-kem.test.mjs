// 14/12 thầy: trả bài kém thì không có phiếu cuối khoá, Nhắc 2 dùng câu không phiếu. Dữ liệu giả.
import test from "node:test";
import assert from "node:assert/strict";
import { traBaiKem } from "../lib/tra-bai-kem.mjs";
const deu = (n, a, b) => Array.from({ length: n }, (_, i) => Math.round(a + (i * (b - a)) / Math.max(1, n - 1)));
const K = (clip, o = {}) => traBaiKem({ sd: 0, den: 188, clip, ...o }).kem;

test("Không clip, hoặc cả khoá chỉ vài clip ⇒ kém", () => { assert.equal(K([]), true); assert.equal(K([10, 60, 120, 185]), true); });
test("Ít clip nhưng tới cuối khoá vẫn còn gửi ⇒ vẫn có phiếu", () => assert.equal(K(deu(12, 5, 170)), false));
test("Gửi vài clip rồi bỏ từ giữa khoá ⇒ kém", () => assert.equal(K(deu(14, 3, 66)), true));
test("Gửi dày rồi ngừng ⇒ vẫn có phiếu", () => assert.equal(K(deu(75, 1, 76)), false));
test("Ngày bảo lưu không tính là im", () => { assert.equal(K(deu(14, 3, 100), { den: 220, bl: [[110, 200]] }), false); assert.equal(K(deu(14, 3, 60), { den: 220, bl: [[110, 130]] }), true); });
test("Khoá 8 tuần xét theo tỉ lệ, không cần đủ số clip như khoá 20 tuần", () => assert.equal(traBaiKem({ sd: 0, den: 76, clip: deu(6, 5, 70) }).kem, false));
test("Hội thoại trên Page lớn mở muộn ⇒ chỉ xét từ ngày mở", () => assert.equal(traBaiKem({ sd: 0, den: 76, clip: [67, 70, 75], tuDau: 60 }).kem, false));
test("nhipKhoa đọc clip của học viên từ tin Pancake (giờ VN)", async () => {
  const { nhipKhoa } = await import("../lib/tra-bai-kem.mjs");
  const tin = (d, vai = "hv", clip = true) => ({ utc: new Date(d * 864e5).toISOString().slice(0, 19), vai, clip });
  assert.equal(nhipKhoa({ sd: 0 }, [tin(0, "gv", false)], 188).kem, true);
  assert.equal(nhipKhoa({ sd: 0 }, Array.from({ length: 75 }, (_, i) => tin(i + 1)), 188).kem, false);
});
