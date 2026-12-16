// Pure Sales hand-over data (no DOM, no chrome.*), unit-tested in Node.
// 15/12 tối: the hand-over messages are read from the Pancake quick replies (/gtl1–/gtl4, /txn), see listHandoverMessages.
// Picture entries (`anh`) are sent by the server with the saved pictures, or filled as "/gtl2" for Pancake to expand.
// buildWelcomeMessage / buildStartLessonMessage below are still used by CSKH (cskh/quick-reply-text.js), not by Sales.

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

// 15/12 tối thầy: "câu này sẽ sửa trong chính phím tắt hiện tại, Củ Cải TRắng sẽ sửa, giờ đừng quan tâm, cho thuật toán
// tham chiếu từ đó cho dễ". The messages sent after Tạo hồ sơ are the Pancake quick replies themselves (read only, in the
// Pancake tab): Sales edits a quick reply ⇒ the message changes, no code change. The machine only fills what changes
// (start/end date, first lesson, renewal date and weeks, pronoun) and drops the reservation paragraph for a package
// without reservation. A quick reply it cannot read, or a blank it cannot find ⇒ it writes nothing itself: the entry is
// `tay` (send with the quick reply on Pancake) with the reason in `loi`.
export const NEW_STUDENT_SHORTCUTS = ["gtl1", "gtl2", "gtl3", "gtl4"];
export const RENEWAL_SHORTCUTS = ["txn"];
// A blank for a date as Sales types it in a quick reply: a sample date (01/01/2027), dd/mm/yyyy, xx/xx/xxxx, … or ___.
const BLANK = String.raw`(?:\d{1,2}|[dDxX]{1,2}|…+|\.{2,}|_+)`;
const DATE_BLANK = new RegExp(
  String.raw`${BLANK}\s*\/\s*(?:\d{1,2}|[mMxX]{1,2}|…+|\.{2,}|_+)(?:\s*\/\s*(?:\d{2,4}|[yYxX]{2,4}|…+|\.{2,}|_+))?|…+|\.{3,}|_{3,}`,
  "g",
);
const LESSON_BLANK = /BÀI HỌC(?:\s*(?:\d+|…+|\.{2,}|_+|[xX]{1,3})(?![\p{L}\d]))?/giu;
const WEEKS_BLANK = /(thêm\s*)(\d+|…+|\.{2,}|_+|[xX]{1,3})(\s*tuần)/gi;
const PANCAKE_VARIABLE = /#\{[^}]*\}/;

// Replace the blanks on the one line that holds `anchor`; null when that line or its exact number of blanks is not there.
// `emptyEnd`: the real /gtl1 (read 15/12) leaves the dates out: "…có thời hạn là " then a new line ⇒ the range goes there.
function fillLine(text, anchor, values, emptyEnd = null) {
  const lines = text.split("\n");
  const index = lines.findIndex((line) => anchor.test(line));
  if (index < 0) return null;
  const blanks = lines[index].match(DATE_BLANK) || [];
  if (!blanks.length && emptyEnd?.test(lines[index])) {
    lines[index] = `${lines[index].replace(/\s+$/, "")} ${values.join(" – ")}`; // BÍ THƯ 15/12: "dd/mm/yyyy – dd/mm/yyyy"
    return lines.join("\n");
  }
  if (blanks.length !== values.length) return null;
  let next = 0;
  lines[index] = lines[index].replace(DATE_BLANK, () => values[next++]);
  return lines.join("\n");
}

// One quick reply ⇒ its messages, blanks filled. Returns { list } or { loi } (then nothing of it is sent by the machine).
function fillShortcut(code, parts, values, packageCode) {
  const texts = parts.map((part) => String(part.text || "").replace(/\r\n?/g, "\n"));
  const joined = texts.join("\n");
  const variable = joined.match(PANCAKE_VARIABLE);
  if (variable) return { loi: `phím tắt /${code} có chỗ ${variable[0]} máy không điền được` };
  let filled = texts;
  if (code === "gtl1") {
    // a half-filled range ("20/12/2026 – ") must never go to a customer
    if (!values.start || !values.end) return { loi: "chưa có ngày bắt đầu hoặc ngày hết hạn để điền vào /gtl1" };
    const index = texts.findIndex((text) => /thời hạn/i.test(text));
    const line = index < 0 ? null : fillLine(texts[index], /thời hạn/i, [values.start, values.end], /thời hạn là\s*$/i);
    if (!line) return { loi: "chưa nhận ra chỗ điền ngày bắt đầu – hết hạn trong /gtl1" };
    filled = texts.map((text, i) => (i === index ? line : text));
    // 15/12 thầy chốt: the reservation paragraph only for a package that allows reservation (Tự học: none)
    if (!showsReservation(packageCode)) {
      filled = filled.map((text) => text.split(/\n[ \t]*\n/).filter((paragraph) => !/bảo lưu/i.test(paragraph)).join("\n\n").trim());
    }
  }
  if (code === "gtl3") {
    if (!values.lesson) return { loi: "chưa chọn bài bắt đầu để điền vào /gtl3" };
    const count = (joined.match(LESSON_BLANK) || []).length;
    if (count !== 1) return { loi: "chưa nhận ra chỗ điền bài bắt đầu trong /gtl3" };
    filled = texts.map((text) => text.replace(LESSON_BLANK, values.lesson));
  }
  if (code === "txn") {
    const index = texts.findIndex((text) => /gia hạn/i.test(text) && (text.match(WEEKS_BLANK) || []).length === 1);
    const weeksDone = index < 0 ? "" : texts[index].replace(WEEKS_BLANK, (_, before, __, after) => `${before}${values.weeks}${after}`);
    const line = index < 0 ? null : fillLine(weeksDone, /ngày/i, [values.today]);
    if (!line || !values.weeks) return { loi: "chưa nhận ra chỗ điền ngày, số tuần trong /txn" };
    filled = texts.map((text, i) => (i === index ? line : text));
  }
  // Names: the picture is the quick reply's code (the server's saved pictures, e.g. gtl2, gtl4); a text is the code alone
  // when the quick reply is one text without picture (gtl1, gtl3, txn), else code + its place (gtl2a, gtl2b, gtl2c, gtl4a).
  const list = [];
  const withPicture = parts.some((part) => part.photos);
  let pictured = false; // the server sends all saved pictures of a quick reply in one message ⇒ one picture entry
  parts.forEach((part, index) => {
    const name = parts.length === 1 && !withPicture ? code : `${code}${"abcdefghij"[index]}`;
    if (part.photos && !pictured) list.push({ ma: code, t: `/${code}`, anh: 1 });
    if (part.photos) pictured = true;
    if (filled[index].trim()) list.push({ ma: name, t: filled[index] });
  });
  return { list };
}

// Ordered messages for the hand-over. `flow`: { gh (renewal), goi (package), sd (ISO start), bai (lesson), het? (end
// dd/mm/yyyy), xung? (pronoun), sua? ({code: text} edited by the person) }. `lessons`: curriculum [{ so, ten }].
// `shortcuts`: { gtl1: [{ text, photos }], … } as read from Pancake (null = not read). Entry: { ma, t } text,
// { ma, t: "/gtl2", anh } picture, or { ma, t: "/gtl1", tay, loi } = send this quick reply by hand on Pancake.
export function listHandoverMessages(flow, todayIso = todayIsoVN(), lessons = [], shortcuts = null, shortcutError = "") {
  const values = {
    start: isoToDmy(flow.sd),
    // 13/12: end date as the Hồ sơ app computed it when the profile was created (flow.het), else start + package
    end: flow.het || (flow.sd && PACKAGE_DAYS[flow.goi] ? isoToDmy(addDaysIso(flow.sd, PACKAGE_DAYS[flow.goi])) : ""),
    lesson: flow.bai ? lessonLabel(flow.bai, lessons) : "",
    today: isoToDmy(todayIso),
    weeks: PACKAGE_DAYS[flow.goi] ? PACKAGE_DAYS[flow.goi] / 7 : "",
  };
  const messages = [];
  for (const code of flow.gh ? RENEWAL_SHORTCUTS : NEW_STUDENT_SHORTCUTS) {
    const parts = shortcuts?.[code];
    const result = parts?.length
      ? fillShortcut(code, parts, values, flow.goi)
      : { loi: shortcuts ? `chưa đọc được phím tắt /${code}` : shortcutError || `chưa đọc được phím tắt /${code}` };
    if (result.loi) messages.push({ ma: code, t: `/${code}`, tay: true, loi: result.loi });
    else messages.push(...result.list);
  }
  return messages.map((message) =>
    message.anh || message.tay ? message : { ...message, t: flow.sua?.[message.ma] ?? applyPronoun(message.t, flow.xung) },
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
