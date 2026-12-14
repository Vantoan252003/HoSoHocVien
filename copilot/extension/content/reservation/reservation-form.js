// PURE: reservation form dates, course choice and message texts (no DOM, no chrome.*), unit-tested in Node.
// The panel never computes course end dates, limits or errors: those always come from the web Hồ sơ app.

import { addDaysIso, isoToDmy } from "../shared/dates.js";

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
export function buildReservationMessage({ start, end, courseEnd, pronoun }) {
  return (
    `thầy bảo lưu cho mình từ ngày ${formatShort(start)} nha, ngày kết thúc của mình sẽ là ngày ${formatShort(end)} nè\n` +
    `khoá học của mình sẽ kéo dài tới ngày ${courseEnd} nhé\n\n` +
    `thầy hẹn gặp lại ${pronoun ? `${pronoun} ` : ""}sau đợt bảo lưu nhé ^^`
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
  gan: "Đã có tag Bảo lưu.",
  san: "Đã có tag Bảo lưu.",
  go: "Đã gỡ tag Bảo lưu.",
  hen: "Tới ngày bắt đầu mới gắn tag Bảo lưu.",
  khong: "", // no period running and no tag to remove
  cho: "Máy đang xét tag Bảo lưu, sẽ tự làm tiếp.",
  dinhGan: "Máy chưa tự gắn tag: gắn tag Bảo lưu tay nhé.",
  dinhGo: "Máy chưa tự gỡ tag: gỡ tag Bảo lưu tay nhé.",
  bo: "Hội thoại chưa nối với hồ sơ nên máy không đổi được tag: kiểm tra tag Bảo lưu tay.",
};

export function describeTag(result) {
  if (result == null) return "";
  return TAG_TEXTS[result] ?? "Chưa xét được tag Bảo lưu, kiểm tra tag tay. Bảo lưu vẫn đã lưu.";
}
