// 15/12 thầy: "lược hết" chữ thừa trên khung CSKH (câu giải thích máy chạy, ghi chú cho người viết mã, chữ lặp lại nút).
// Giữ: tên, mã, ngày, số, nút, lỗi cần người xử lý, câu gửi khách. Bài này giữ cho chữ cũ không quay lại.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readdirSync(new URL("../extension/content/cskh/", import.meta.url))
  .map((f) => fs.readFileSync(new URL("../extension/content/cskh/" + f, import.meta.url), "utf8"))
  .join("\n");
const BO = [
  "Đọc lại rồi bấm Gửi", "Đọc lại rồi bấm Enter", "máy chỉ điền sẵn, người bấm gửi", "Máy chưa điền", "Lâu hơn thường lệ",
  "Chưa có ảnh phiếu đánh giá", "Câu gốc nằm ngoài", "không nằm trong danh sách nhắc trả bài", "Không còn ai cần nhắc",
  "Quét Pancake lúc", "Chưa quét Pancake", "Máy đã tự bỏ", "Máy bỏ qua", "Đang đợi Pancake mở đúng hội thoại",
  "/api/viec-cskh). Các phần khác", "tới ngày tự mở", "chưa thấy lần nhắc nào", "chưa thấy học viên nhắn",
  // 15/12 Uỷ ban kiểm tra: một trạng thái nói một lần, một nút một tên
  "Đã đánh dấu đã nhắc", "Đã bỏ đánh dấu", "Máy soạn", "Máy đang soạn", "Điền vào ô soạn", "Điền sẵn", "Làm luôn",
  "Để lại người này", "Dừng lượt", "ĐANG CHẠY LƯỢT", "CẦN NHẮC HÔM NAY", "Đã đi hết", "Lần đổi gần nhất", "chưa rõ do đâu",
  "(không bắt buộc)", "Messenger dùng lại", "GV/CSKH", "bấm Điền lại", "Gõ câu nhắc trước",
];

test("Khung CSKH không còn câu giải thích cách máy chạy", () => {
  for (const chu of BO) assert.ok(!src.includes(chu), chu);
});

test("Lỗi cần người xử lý vẫn hiện", () => {
  for (const chu of ["Chưa kiểm được tin mới", "Báo quản lý", "Bấm Gửi là thư đi ngay, không thu hồi được", "Chưa thấy tin nhắc được gửi"]) assert.ok(src.includes(chu), chu);
  // 15/12 Uỷ ban bản 2 ("không cắt phần quan trọng"): dấu xong lượt, bước "Đã đọc", dòng chưa gửi thư (tránh gửi hai lần)
  for (const chu of ["✓ Xong lượt", "Đã đọc, vẫn điền", "Chưa gửi thư.", "✓ Lượt hôm nay · đã gửi"]) assert.ok(src.includes(chu), chu);
  assert.doesNotMatch(src, /[^"]Vẫn điền</);
  assert.doesNotMatch(src, /isCskh \? "" : `<div class="muted reply-missing">/);
});

test("15/12 + 19/12 thầy: CẦN LƯU Ý và Bảo lưu chỉ ở tab Học viên, CẦN LƯU Ý trên Bảo lưu; hồ sơ vẫn tải ở mọi tab", () => {
  const panel = fs.readFileSync(new URL("../extension/content/cskh/panel.js", import.meta.url), "utf8");
  assert.match(panel, /renderStudentCard\(\) \+ renderStaffAttention\(\) \+ renderReservationPanel\(/);
  assert.equal(panel.match(/renderReservationPanel\(/g).length, 1);
  assert.equal(panel.match(/renderStaffAttention\(/g).length, 1);
  assert.doesNotMatch(panel, /renderAskGv\(\) \+ renderReservationPanel/);
  for (const tab of ["renderDailyTasksTab()", "renderReminderTab()"]) assert.ok(panel.includes(tab), tab);
  assert.match(panel, /if \(conversationId\) loadReservation\(conversationId\)/, "tên học viên cho yêu cầu GV vẫn có ở mọi tab");
  assert.match(panel, /bindReservationPanel\(\)/, "Bảo lưu ở tab Học viên vẫn mở, lưu được");
  assert.match(panel, /bindStaffAttention\(\)/);
});

test("15/12 thầy: ngày năm nay ghi dd/mm, ngày khác năm ghi đủ dd/mm/yyyy", async () => {
  const { formatDayText, formatStampText } = await import("../extension/content/cskh/day-text.js");
  const dn = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
  const today = dn(2027, 1, 3);
  assert.equal(formatDayText(dn(2027, 1, 2), today), "02/01");
  assert.equal(formatDayText(dn(2026, 12, 30), today), "30/12/2026");
  assert.equal(formatStampText(Date.UTC(2026, 11, 31, 18), today), "01/01"); // 01:00 giờ Việt Nam ngày 01/01/2027
  const cskh = fs.readdirSync(new URL("../extension/content/cskh/", import.meta.url)).map((f) => fs.readFileSync(new URL("../extension/content/cskh/" + f, import.meta.url), "utf8")).join("\n");
  assert.doesNotMatch(cskh, /formatDayNumberShort|formatTimestampDayMonthVN/); // không còn chỗ tự viết dd/mm bỏ năm
});
