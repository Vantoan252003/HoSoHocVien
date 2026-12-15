// 15/12 thầy: "lược hết" chữ thừa trên khung CSKH (câu giải thích máy chạy, ghi chú cho người viết mã, chữ lặp lại nút).
// Giữ: tên, mã, ngày, số, nút, lỗi cần người xử lý, câu gửi khách. Bài này giữ cho chữ cũ không quay lại.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = ["daily-tasks-view.js", "daily-tasks.js", "reminder-list.js", "reminder-card.js", "reminder-lock.js"]
  .map((f) => fs.readFileSync(new URL("../extension/content/cskh/" + f, import.meta.url), "utf8"))
  .join("\n");
const BO = [
  "Đọc lại rồi bấm Gửi", "Đọc lại rồi bấm Enter", "máy chỉ điền sẵn, người bấm gửi", "Máy chưa điền", "Lâu hơn thường lệ",
  "Chưa có ảnh phiếu đánh giá", "Câu gốc nằm ngoài", "không nằm trong danh sách nhắc trả bài", "Không còn ai cần nhắc",
  "Quét Pancake lúc", "Chưa quét Pancake", "Máy đã tự bỏ", "Máy bỏ qua", "Đang đợi Pancake mở đúng hội thoại",
  "/api/viec-cskh). Các phần khác", "tới ngày tự mở", "chưa thấy lần nhắc nào", "chưa thấy học viên nhắn",
];

test("Khung CSKH không còn câu giải thích cách máy chạy", () => {
  for (const chu of BO) assert.ok(!src.includes(chu), chu);
});

test("Lỗi cần người xử lý vẫn hiện", () => {
  for (const chu of ["Chưa kiểm được tin mới", "Báo quản lý", "Bấm Gửi là thư đi ngay, không thu hồi được", "Chưa thấy tin nhắc được gửi"]) assert.ok(src.includes(chu), chu);
});
