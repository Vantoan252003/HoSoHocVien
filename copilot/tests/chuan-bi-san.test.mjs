// Kiểm thử luật chọn ca để chuẩn bị sẵn thẻ (21/11). Chạy: npm test
import { CO_MAY_CHU, testCanMayChu as test } from "./ho-tro/can-co.mjs"; // không nạp được lib/ai.mjs (thiếu openai hoặc file khoá) ⇒ bỏ qua cả file, có ghi lý do
import assert from "node:assert/strict";
const { canChuanBi } = CO_MAY_CHU ? await import("../server/chuan-bi-san.mjs") : {};

const BAY_GIO = Date.UTC(2026, 10, 21, 13, 0); // 20:00 giờ VN 21/11
const tin = (vai, t, o = {}) => ({ vai, t, text: "", clip: false, ...o });

test("Học viên vừa gửi clip, thầy chưa trả lời ⇒ chuẩn bị", () => {
  assert.equal(canChuanBi([tin("hv", "21/11/2026 19:40", { clip: true }), tin("gv", "20/11/2026 21:00")], BAY_GIO), true);
});

test("Clip rồi nhắn thêm chữ (cùng lượt học viên) ⇒ vẫn chuẩn bị", () => {
  assert.equal(canChuanBi([tin("hv", "21/11/2026 19:45"), tin("hv", "21/11/2026 19:40", { clip: true }), tin("gv", "20/11/2026 21:00")], BAY_GIO), true);
});

test("Tin cuối là của thầy ⇒ không", () => {
  assert.equal(canChuanBi([tin("gv", "21/11/2026 19:50"), tin("hv", "21/11/2026 19:40", { clip: true })], BAY_GIO), false);
});

test("Học viên chỉ nhắn chữ, clip nằm trước tin thầy ⇒ không", () => {
  assert.equal(canChuanBi([tin("hv", "21/11/2026 19:40"), tin("gv", "21/11/2026 10:00"), tin("hv", "21/11/2026 09:00", { clip: true })], BAY_GIO), false);
});

test("Clip quá 6 giờ ⇒ không (tránh dồn ca cũ lúc mới bật)", () => {
  assert.equal(canChuanBi([tin("hv", "21/11/2026 08:00", { clip: true })], BAY_GIO), false);
});

test("Không có tin ⇒ không", () => {
  assert.equal(canChuanBi([], BAY_GIO), false);
});
