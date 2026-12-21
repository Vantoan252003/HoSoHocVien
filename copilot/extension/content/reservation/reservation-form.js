// PURE: reservation form dates, course choice and message texts (no DOM, no chrome.*), unit-tested in Node.
// The panel never computes course end dates, limits or errors: those always come from the web Hồ sơ app.

import { addDaysIso, formatDisplayIso, isoToDmy } from "../shared/dates.js";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 365;

export const isIsoDate = (value) => ISO_DATE.test(String(value || ""));
export const formatShort = (iso) => (isIsoDate(iso) ? isoToDmy(iso).slice(0, 5) : "");
export const formatFull = (iso) => (isIsoDate(iso) ? isoToDmy(iso) : "");

export function countDays(startIso, endIso) {
  return Math.round((Date.parse(endIso) - Date.parse(startIso)) / 864e5);
}

const parseDays = (text) => {
  const days = Number(String(text).trim());
  return String(text).trim() && Number.isInteger(days) && days >= 1 && days <= MAX_DAYS ? days : null;
};

export function createForm(todayIso, days = null) {
  return updateForm({ start: todayIso, end: "", days: "", lastEdited: "days", reason: "" }, "days", days ? String(days) : "");
}

// "Số ngày" and "Học lại" follow each other, same behaviour as the reservation form of web Hồ sơ.
export function updateForm(form, field, value) {
  const next = { ...form, [field]: value };
  if (field !== "start") next.lastEdited = field;
  const days = parseDays(next.days);
  const hasStart = isIsoDate(next.start);
  const hasEnd = isIsoDate(next.end);
  if (field === "days") {
    next.end = hasStart && days ? addDaysIso(next.start, days) : "";
  } else if (field === "start" && hasStart && days && (next.lastEdited === "days" || !hasEnd)) {
    next.end = addDaysIso(next.start, days);
  } else if (hasStart && hasEnd) {
    const counted = countDays(next.start, next.end);
    next.days = counted > 0 ? String(counted) : "";
  }
  return next;
}

// Which course the form works on. More than one course can be reserved ⇒ the person must choose (null).
export function pickCourse(data, chosenId) {
  const courses = data?.khoa || [];
  const chosen = courses.find((course) => course.id === chosenId);
  if (chosen) return chosen;
  const open = courses.filter((course) => !course.chan);
  if (open.length > 1) {
    // Two people in one conversation (two children of one parent) ⇒ never guess which one.
    const samePerson = open.every((course) => course.sid === open[0].sid);
    return (samePerson && open.find((course) => course.id === data.deXuat?.khoa)) || null;
  }
  return open[0] || courses[0] || null;
}

// Periods a person can still change: running, scheduled or waiting for approval.
export function listOpenPeriods(course, todayIso) {
  return (course?.dot || []).filter((period) => period.cho || period.e > todayIso);
}

// "Câu GV hay dùng" of web Hồ sơ (tinBL). Unknown pronoun ⇒ left out, never guessed.
// In mourning or illness: no "^^", no cheerful ending.
// 20/12 thầy chốt "Đổi câu mới" (điểm 4): end là NGÀY HỌC LẠI ⇒ ngày nghỉ cuối là end − 1. Chỉ đổi dòng ngày; dd/mm, khác năm đủ năm;
// đợt 1 ngày ghi "ngày X". Các dòng khác giữ nguyên từng chữ.
const dayText = (iso) => formatDisplayIso(iso);
const restRange = (start, end) => (isIsoDate(end) && countDays(start, end) > 1 ? `từ ngày ${dayText(start)} đến hết ngày ${dayText(addDaysIso(end, -1))}` : `ngày ${dayText(start)}`);
export function buildReservationMessage({ start, end, courseEnd, pronoun, serious = null, reason = null }) {
  if (serious && !reason) {
    const opening = serious === "benh" ? "mình cứ yên tâm nghỉ ngơi" : "mình cứ yên tâm lo việc gia đình";
    return (
      `${opening}, thầy bảo lưu cho mình ${restRange(start, end)} rồi${pronoun ? ` ${pronoun}` : ""} nhé\n` +
      `khoá học của mình sẽ kéo dài tới ngày ${courseEnd}`
    );
  }
  const opening = buildOpening(reason, pronoun);
  return (
    (opening ? `${opening}\n\n` : "") +
    `thầy bảo lưu cho mình ${restRange(start, end)} nha, ngày ${dayText(end)} mình học lại nè\n` +
    `khoá học của mình sẽ kéo dài tới ngày ${courseEnd} nhé\n\n` +
    `thầy hẹn gặp lại ${pronoun ? `${pronoun} ` : ""}sau đợt bảo lưu nhé${serious ? "" : " ^^"}`
  );
}

// 14/12 DRAFT: no approved wording exists yet for a student who sends homework while reserving.
export function buildHomeworkQuestion(item, pronoun) {
  const name = pronoun || "mình";
  const question = item.huy
    ? `${name} có muốn huỷ đợt bảo lưu ${formatShort(item.s)}–${formatShort(item.e)} để học tiếp luôn không?`
    : `${name} có muốn kết thúc bảo lưu từ hôm nay để học tiếp luôn không?`;
  return `thầy nhận được bài của ${name} rồi nè ^^\n${question}`;
}

// What to tell the person about the Pancake tag after a save (result names: server/tag-bao-luu.mjs `baoLuuDoi`).
// A hand job is asked for only when the machine will not do it (switch off, conversation not linked, unknown result).
const TAG_TEXTS = {
  // 15/12 Uỷ ban mục 15: the tag is right ⇒ say nothing; only a hand job is shown.
  gan: "",
  san: "",
  go: "",
  hen: "",
  khong: "", // no period running and no tag to remove
  cho: "",
  dinhGan: "Gắn tag Bảo lưu tay.",
  dinhGo: "Gỡ tag Bảo lưu tay.",
  bo: "Kiểm tra tag Bảo lưu tay.",
};

// 15/12 thầy: a student often tells of a death or an illness without saying "bảo lưu"; the teacher then proposes it,
// or reserves at once. Newest serious event of the AI card ⇒ "tang" | "benh" (the student) | "benhNha" (a relative) | null. `daysAgo` = age of the note.
const BEREAVEMENT = /qua đời|từ trần|tạ thế|đám tang|tang lễ|đám ma|(?:có|chịu|việc|về quê) tang(?!\p{L})|(?<!\p{L})mất (?:mẹ|bố|cha|chồng|vợ|con trai|con gái|người thân)(?!\p{L})|(?<!\p{L})(?:mẹ|má|bố|ba|cha|chồng|vợ|ông|bà|nội|ngoại|con trai|con gái|anh trai|chị gái|em trai|em gái)(?: \p{L}+){0,2}? mất(?=\s*(?:$|[.,!?\n])| (?:rồi|hôm|sáng|tối|đêm|chiều|đột ngột|vì|do|nên|tuần|tháng trước|cách đây))/iu;
const ILLNESS = /nhập viện|nằm viện|vào viện|bệnh viện|cấp cứu|tai nạn|phẫu thuật|(?<!\p{L})(?:mổ|ốm|bệnh)(?!\p{L})/iu;
// A relative is ill, not the student: "cứ yên tâm nghỉ ngơi" would be wrong. "con" alone may be the student.
const RELATIVE_ILL = /(?<!\p{L})(?:mẹ|má|bố|ba|cha|chồng|vợ|ông|bà|nội|ngoại|cháu|anh trai|chị gái|em trai|em gái|con trai|con gái|con bé|bé nhà|người nhà|người thân|con (?:em|chị|anh|mình|cô|chú))(?: \p{L}+){0,4}? (?:nhập viện|nằm viện|vào viện|bệnh|cấp cứu|tai nạn|phẫu thuật|mổ|ốm)(?!\p{L})/iu;
const illnessKind = (text) => (RELATIVE_ILL.test(text || "") ? "benhNha" : "benh");
const SERIOUS_DAYS = { tang: 60, benh: 21 };

export const readSeriousText = (text) => (BEREAVEMENT.test(text || "") ? "tang" : ILLNESS.test(text || "") ? illnessKind(text) : null);

export function findSeriousEvent(notes, daysAgoOf) {
  const recent = (item, kind) => {
    const age = daysAgoOf(item.ngay);
    return age !== null && age >= 0 && age <= SERIOUS_DAYS[kind];
  };
  const isOver = (item) => /đã qua|xử lý xong/i.test(item.tinh_trang ?? item.trang_thai ?? "");
  if ((notes || []).some((item) => item.loai === "Tang/mất mát" && item.muc_do === "cao" && recent(item, "tang"))) return "tang";
  const ill = (item) => item.loai === "Sức khoẻ/tai nạn/nhập viện" && item.muc_do !== "nhẹ" && !isOver(item) && recent(item, "benh");
  const illness = (notes || []).find(ill);
  return illness ? illnessKind(illness.tom_tat) : null;
}

// 15/12, learnt from thầy's own reply to a student with exams: answer the REASON first, then give the dates.
// "thi" is thầy's wording; the others come from what teachers already write (approved by thầy 15/12). No clear reason ⇒ nothing is added.
const REASONS = [
  ["thi", /(?<!\p{L})thi(?!\p{L})(?! (?:thoảng|công|hành|đấu|đua))|(?:cuối|giữa|học) k[ìỳ]/iu],
  ["congTac", /(?<!chuyển )công tác/iu],
  ["diChoi", /du lịch|đi chơi|nghỉ mát/iu],
  ["ban", /(?<!\p{L})(?:bận|deadline|tăng ca|lu bu|nhiều việc|công việc)(?!\p{L})/iu],
];
export const readReason = (text) => REASONS.find(([, pattern]) => pattern.test(text || ""))?.[0] || null;

function buildOpening(reason, pronoun) {
  const name = pronoun || "mình";
  const call = pronoun ? ` ${pronoun}` : "";
  switch (reason) {
    case "thi": return `ráng thi cử nhe${call}, xong lại quay lại với cây đàn nè\nchúc ${name} thi tốt nè`;
    case "congTac": return `chúc ${name} đi công tác thuận lợi nè`;
    case "diChoi": return `chúc ${name} đi chơi vui vẻ nè`;
    case "ban": return `${name} cứ yên tâm lo công việc, nhớ giữ gìn sức khoẻ nhe`;
    default: return "";
  }
}

// "bảo lưu tới ngày 23/12" ⇒ return date. Only when the sentence names one single date, 1–90 days ahead.
// Teachers kept exactly that day in 9 of 13 past cases; the person still checks before saving.
export function readReturnDate(text, todayIso) {
  if (!/bảo lưu|(?<!\p{L})(?:nghỉ|off)(?!\p{L})|tạm (?:dừng|hoãn|ngưng)/iu.test(text || "")) return null;
  const found = [...text.matchAll(/(?<!\p{L})(?:hết|tới|đến|sang)\s+(?:khoảng |tầm )?(?:ngày\s*)?(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*(\d{4}))?(?!\d)/giu)];
  if (found.length !== 1) return null;
  const [, day, month, year] = found[0];
  const make = (y) => `${y}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  let iso = make(year || todayIso.slice(0, 4));
  if (!year && iso < todayIso) iso = make(Number(todayIso.slice(0, 4)) + 1);
  const days = countDays(todayIso, iso);
  return days >= 1 && days <= 90 && new Date(Date.parse(iso)).toISOString().slice(0, 10) === iso ? iso : null;
}

// Based on how teachers already offer a reservation in Pancake.
export function buildProposal(pronoun) {
  return pronoun
    ? `vậy ${pronoun} có muốn thầy hỗ trợ cho mình bảo lưu một thời gian cho ổn định không ${pronoun}`
    : "vậy mình có muốn thầy hỗ trợ bảo lưu một thời gian cho ổn định không nè";
}

export function describeTag(result) {
  if (result == null) return "";
  return TAG_TEXTS[result] ?? "Kiểm tra tag Bảo lưu tay.";
}
