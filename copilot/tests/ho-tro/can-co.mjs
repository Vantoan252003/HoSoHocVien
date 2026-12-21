// 13/12/2026: bài kiểm cần thứ máy này có thể chưa có ⇒ bỏ qua và ghi lý do, không báo hỏng.
// Máy chủ nạp lib/ai.mjs ngay khi khởi động; file đó cần gói openai (npm install) và file khoá bi-mat.local.env.
// Không tự cài gói, không tạo file khoá: IT duyệt trước.
import { test as goc } from "node:test";

let lyDo = "";
try {
  await import("../../lib/ai.mjs");
} catch (e) {
  const t = String(e?.message || e);
  lyDo = /openai/.test(t) ? "chưa cài gói openai (chạy npm install trong copilot/)"
    : /bi-mat\.local\.env/.test(t) ? "máy này không có file khoá bi-mat.local.env"
    : "không nạp được lib/ai.mjs";
}

/** Nạp được lib/ai.mjs (có openai + file khoá) chưa. */
export const CO_MAY_CHU = !lyDo;
export const LY_DO = lyDo;

/** `test` thay thế: không nạp được lib/ai.mjs thì mọi bài trong file thành "bỏ qua" kèm lý do. */
export const testCanMayChu = CO_MAY_CHU ? goc : (ten) => goc(ten, { skip: LY_DO }, () => {});
