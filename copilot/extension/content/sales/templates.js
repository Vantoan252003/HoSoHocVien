// Pure Sales hand-over data (no DOM, no chrome.*), unit-tested in Node.
// Message texts are the real quick replies on the main page (read 28/11; gtl2/gtl4 re-read 13/12 from 18 chats
// where a teacher had just sent the documents: gtl2 = 3 texts + 1 picture, gtl4 = 6 pictures + the music-style text).
// Picture entries (`anh`) are sent by the server with the saved pictures, or filled as "/gtl2" for Pancake to expand.

import { PACKAGE_DAYS, PACKAGE_RULES, packageAllowsReservation } from "../shared/constants.js";
import { addDaysIso, isoToDmy, todayIsoVN } from "../shared/dates.js";

// Package lengths live in shared/constants.js (copy of copilot/data/luat-goi.json); re-exported for the Sales panel.
export { PACKAGE_DAYS };

// 15/12 thầy chốt ("Theo đề nghị"): the reservation paragraph only for a package that allows reservation (its own flag in
// luat-goi.json, never its name); Tự học gets none. Package unknown or not given (CSKH quick reply) ⇒ paragraph kept.
const showsReservation = (packageCode) => !packageCode || !PACKAGE_RULES[packageCode] || packageAllowsReservation(packageCode);
export function buildWelcomeMessage(startDmy, endDmy, packageCode) {
  const intro = `Mình kiểm tra gmail để nhận file tài liệu "NHẠC LÝ CƠ BẢN" thầy đã gửi nhé. Khóa học của mình có thời hạn là ${startDmy} – ${endDmy}`;
  return showsReservation(packageCode) ? `${intro}\n\n${RESERVATION_POLICY}` : intro;
}
export const RESERVATION_POLICY = `📝 Chính sách BẢO LƯU (áp dụng với khoá Sửa bài và Đồng hành) ✨\nNếu mình có việc bận không tập đàn được từ 7 ngày trở lên thì có thể báo lại thầy. Thầy sẽ bảo lưu khoá học cho mình để tránh bị mất ngày học. Tổng thời hạn bảo lưu TỐI ĐA của một khoá học sẽ là 90 ngày (không giới hạn số lần bảo lưu).`;

// `lesson`: a label like "BÀI 2: Khoá Fa" (13/12 Sales, named after the curriculum) or a bare number (CSKH
// quick replies) ⇒ "BÀI HỌC 2".
export function buildStartLessonMessage(lesson) {
  const label = typeof lesson === "number" || /^\d+$/.test(String(lesson)) ? `BÀI HỌC ${lesson}` : lesson;
  return `Chúng ta bắt đầu từ video ${label} nhé. Nếu có bất kỳ vấn đề gì cứ thoải mái nhắn thầy nha. Chúc mình giữ vững đam mê và kiên trì tập luyện để đàn được một ngày không xa ^^`;
}

export function buildRenewalConfirmation(dateDmy, weeks) {
  return `thầy xác nhận ngày ${dateDmy} mình gia hạn thêm ${weeks} tuần học tiếp cùng thầy nha, khóa này sẽ ở trạng thái chưa kích hoạt ạ`;
}

export const GTL2_HOW_TO_STUDY = `Sau đây là chi tiết cách học:\n1. Mình hãy xem thật kĩ File “LỘ TRÌNH” để nắm trình tự các bài.\n2. Tiếp theo, mình mở folder “BÀI HỌC” để xem bài giảng.\n3. Mình sẽ dựa vào clip đàn mẫu trong folder "BÀI TẬP" để thực hành theo.\n4. Quan trọng nhất là sau khi luyện tập, mình hãy QUAY CLIP TRẢ BÀI và gửi cho thầy qua messenger này để thầy chỉnh bài nhé. Tránh việc tự tập luyện sai phương pháp.\nNếu có bất kỳ thắc mắc về bài học đừng ngần ngại nhắn tin hỏi thầy nhé, hỏi càng nhiều càng tốt nè!`;
export const GTL2_TRIPOD = `Để thuận tiện cho quá trình quay clip trả bài, mình nên mua tripod (cây livestream) giữ điện thoại nha. Cái này có thể đặt mua online, hoặc thậm chí ở những tiệm bán phụ kiện điện thoại cũng có.`;
export const GTL2_DAILY = `Để có thể nhanh chóng đạt được kết quả kỳ vọng, mình sẽ cần phải dành ra tầm 20 - 30 phút / ngày để tập đàn nhé. Sau mỗi buổi tập hãy quay clip trả bài cho thầy (cho dù chưa ổn) nha. Từ đó thầy mới có thể sửa thật chi tiết từng bước cho mình được.`;
export const GTL4_MUSIC_STYLE = `Trong 6 dòng nhạc sau đây, mình chọn giúp thầy một dòng nhạc mà mình yêu thích nhất nhé:\n\n1- TRỊNH CÔNG SƠN\n2- GHIBLI\n3- BALLAD VN (V-POP)\n4- THÁNH CA\n5- REVIEW PHIM\n6- BALLAD TRUNG (C-POP)\n\nĐây sẽ là lộ trình thầy thiết kế dành riêng cho mình - gồm những bài tập nằm ngoài giáo trình Nhạc lí cơ bản - Từ cơ bản đến nâng cao. Mình sẽ tập song song xuyên suốt quá trình học luôn nhé!`;

// 13/12 tối thầy chốt: a drop-down with exactly these items in this order, then "khác" = type it ("Bom" works right away).
// A pronoun never implies the age group ("con" ≠ trẻ em).
export const PRONOUNS = ["cô", "chú", "anh", "chị", "em", "bạn", "bác", "con", "sr", "cha"];
// Same rule as the Hồ sơ web (write.chuan_xung_ho): letters first, up to 20 characters.
export const isPronounInvalid = (pronoun) => Boolean(pronoun) && !/^\p{L}[\p{L}\p{M}\p{N} .'-]{0,19}$/u.test(pronoun);
// Common pronouns typed with a capital ("Chị") ⇒ lower case to fit the templates; names and "Sr" stay as typed.
// Same list as write.DANH_XUNG in the Hồ sơ web.
const COMMON_PRONOUNS = ["cô", "chú", "anh", "chị", "em", "bạn", "bác", "con", "cha", "mẹ", "ba", "bố", "má", "sơ", "sư cô", "sư thầy", "thầy", "ông", "bà", "dì", "cậu", "mợ", "thím", "dượng"];
export const normalizePronoun = (text) => {
  const typed = String(text || "").normalize("NFC").replace(/\s+/g, " ").trim();
  const lower = typed.toLowerCase();
  return COMMON_PRONOUNS.includes(lower) ? lower : typed;
};

// 13/12 21:34 thầy: "Sách" is a multi-choice list (catalog from the server). Stored as text joined by " + "
// so the profile, notes and slips keep using one string.
export const BOOK_JOINER = " + ";
export const bookList = (value) =>
  String(value || "")
    .split(BOOK_JOINER)
    .map((book) => book.trim())
    .filter((book) => book && book !== "Không");
// Toggle one book; catalog books keep catalog order, books outside the catalog stay after them.
export function toggleBook(value, book, catalogBooks = []) {
  const chosen = bookList(value);
  const next = chosen.includes(book)
    ? chosen.filter((x) => x !== book)
    : [
        ...catalogBooks.filter((x) => chosen.includes(x) || x === book),
        ...chosen.filter((x) => !catalogBooks.includes(x)),
        ...(catalogBooks.includes(book) ? [] : [book]),
      ];
  return [...new Set(next)].join(BOOK_JOINER);
}
// Sum of book prices, or null when a chosen book has no price (then the typed amount stays).
export function bookPriceTotal(value, prices = {}) {
  const chosen = bookList(value);
  if (!chosen.every((book) => prices[book] != null)) return null;
  return chosen.reduce((sum, book) => sum + Number(prices[book]), 0);
}

// 13/12 thầy: messages must use the right pronoun. In each paragraph the FIRST "mình" becomes the chosen pronoun;
// later ones stay "mình" so it does not repeat (thầy's voice rule 03/12). No pronoun ⇒ text unchanged.
export function applyPronoun(text, pronoun) {
  if (!pronoun) return text;
  const capital = pronoun.charAt(0).toUpperCase() + pronoun.slice(1);
  return text
    .split("\n\n")
    .map((paragraph) => {
      let seen = 0;
      return paragraph.replace(/(^|[^\p{L}])(M|m)ình(?![\p{L}])/gu, (whole, before, letter) =>
        seen++ ? whole : before + (letter === "M" ? capital : pronoun),
      );
    })
    .join("\n\n");
}

// "BÀI 2: Khoá Fa" from the curriculum list [{ so, ten }], else "BÀI HỌC 2".
export function lessonLabel(lessonNumber, lessons = []) {
  const lesson = lessons.find((item) => item.so === lessonNumber);
  return lesson ? `BÀI ${lessonNumber}: ${lesson.ten}` : `BÀI HỌC ${lessonNumber}`;
}

// Ordered messages for the hand-over. `flow`: { gh (renewal), goi (package), sd (ISO start), bai (lesson), het? (end
// dd/mm/yyyy), xung? (pronoun), sua? ({code: text} edited by the person) }. `lessons`: curriculum [{ so, ten }].
// `ma` is the quick-reply code; `anh` = picture message (gtl2: 1 picture, gtl4: 6 pictures).
export function listHandoverMessages(flow, todayIso = todayIsoVN(), lessons = []) {
  const messages = flow.gh
    ? [{ ma: "txn", t: buildRenewalConfirmation(isoToDmy(todayIso), PACKAGE_DAYS[flow.goi] / 7) }]
    : [
        {
          ma: "gtl1",
          // 13/12: end date as the Hồ sơ app computed it when the profile was created (flow.het), else start + package
          t: buildWelcomeMessage(isoToDmy(flow.sd), flow.het || isoToDmy(addDaysIso(flow.sd, PACKAGE_DAYS[flow.goi])), flow.goi),
        },
        { ma: "gtl2a", t: GTL2_HOW_TO_STUDY },
        { ma: "gtl2", t: "/gtl2", anh: 1 },
        { ma: "gtl2c", t: GTL2_TRIPOD },
        { ma: "gtl2d", t: GTL2_DAILY },
        { ma: "gtl3", t: buildStartLessonMessage(lessonLabel(flow.bai, lessons)) },
        { ma: "gtl4", t: "/gtl4", anh: 1 },
        { ma: "gtl4b", t: GTL4_MUSIC_STYLE },
      ];
  return messages.map((message) =>
    message.anh ? message : { ...message, t: flow.sua?.[message.ma] ?? applyPronoun(message.t, flow.xung) },
  );
}

// Hand-over is only offered after a bank transfer in the last 7 days. With an old code it is a renewal
// only if the chat mentions renewing. Returns "moi" (new), "gh" (renewal) or null.
export function detectHandoverKind(profile, previousCourse) {
  if (!profile.ck || profile.ck.daGui) return null;
  if (!previousCourse) return "moi";
  return profile.ghTin ? "gh" : null;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
