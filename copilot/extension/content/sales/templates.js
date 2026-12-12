// Pure Sales hand-over data (no DOM, no chrome.*), unit-tested in Node.
// Message texts are the real quick replies on the main page (read 28/11); gtl2/gtl4 carry images,
// so they are filled as "/gtl2" and Pancake expands the saved reply with its pictures.

import { PACKAGE_DAYS } from "../shared/constants.js";
import { addDaysIso, isoToDmy, todayIsoVN } from "../shared/dates.js";

// Package lengths live in shared/constants.js (copy of copilot/data/luat-goi.json); re-exported for the Sales panel.
export { PACKAGE_DAYS };

export function buildWelcomeMessage(startDmy, endDmy) {
  return `Mình kiểm tra gmail để nhận file tài liệu "NHẠC LÝ CƠ BẢN" thầy đã gửi nhé. Khóa học của mình có thời hạn là ${startDmy} – ${endDmy}\n\n📝 Chính sách BẢO LƯU (chỉ áp dụng với học viên đăng ký khoá 20 tuần) ✨\nNếu mình có việc bận không tập đàn được từ 7 ngày trở lên thì có thể báo lại thầy. Thầy sẽ bảo lưu khoá học cho mình để tránh bị mất ngày học. Tổng thời hạn bảo lưu TỐI ĐA của một khoá học sẽ là 90 ngày (không giới hạn số lần bảo lưu).`;
}

export function buildStartLessonMessage(lessonNumber) {
  return `Chúng ta bắt đầu từ video BÀI HỌC ${lessonNumber} nhé. Nếu có bất kỳ vấn đề gì cứ thoải mái nhắn thầy nha. Chúc mình giữ vững đam mê và kiên trì tập luyện để đàn được một ngày không xa ^^`;
}

export function buildRenewalConfirmation(dateDmy, weeks) {
  return `thầy xác nhận ngày ${dateDmy} mình gia hạn thêm ${weeks} tuần học tiếp cùng thầy nha, khóa này sẽ ở trạng thái chưa kích hoạt ạ`;
}

// Ordered messages for the hand-over. `flow`: { gh (renewal), goi (package), sd (ISO start), bai (lesson) }.
// `ma` is the quick-reply code; `anh` = the saved reply has images.
export function listHandoverMessages(flow, todayIso = todayIsoVN()) {
  if (flow.gh) {
    return [{ ma: "txn", t: buildRenewalConfirmation(isoToDmy(todayIso), PACKAGE_DAYS[flow.goi] / 7) }];
  }
  return [
    {
      ma: "gtl1",
      t: buildWelcomeMessage(isoToDmy(flow.sd), isoToDmy(addDaysIso(flow.sd, PACKAGE_DAYS[flow.goi]))),
    },
    { ma: "gtl2", t: "/gtl2", anh: 1 },
    { ma: "gtl3", t: buildStartLessonMessage(flow.bai) },
    { ma: "gtl4", t: "/gtl4", anh: 1 },
  ];
}

// Hand-over is only offered after a bank transfer in the last 7 days. With an old code it is a renewal
// only if the chat mentions renewing. Returns "moi" (new), "gh" (renewal) or null.
export function detectHandoverKind(profile, previousCourse) {
  if (!profile.ck || profile.ck.daGui) return null;
  if (!previousCourse) return "moi";
  return profile.ghTin ? "gh" : null;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
