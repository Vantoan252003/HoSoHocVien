// Pure student-course helpers (no DOM, no chrome.*), unit-tested in Node.
// A course record `t` comes from `/api/hoi-thoai/:id/the-hv` (server reads the-hoc-vien.json):
//   ma (course code), k (key), sd/ed/rd/goc (start/end/registration/original-end day numbers),
//   bl ([[start, end], ...] reservation periods), blTinh (package counts reservations), them, gh, gm, blgc, loai, khoa, goi.

import { formatDayNumber, formatDayNumberShort } from "../shared/dates.js";

export const RESERVATION_LIMIT_DAYS = 90;

// Same rules as trangThai() on web Hồ sơ. Returns [label, tone class].
export function getCourseStatus(course, today) {
  if (course.sd == null) return ["Chưa kích hoạt", "tt-mute"];
  if (course.sd > today) return ["Đã hẹn ngày học", "tt-moi"];
  if (course.bl.some(([start, end]) => start <= today && today < end)) return ["Đang bảo lưu", "tt-bl"];
  if (today > course.ed) return ["Đã hết hạn", "tt-mute"];
  if (today === course.ed) return ["Hết hạn hôm nay", "tt-bad"];
  if (course.ed - today <= 10) return ["Sắp hết hạn", "tt-warn"];
  return ["Đang học", "tt-ok"];
}

// Pancake note line in the team's format (the server parses it back):
// "A05403 (11/09/2026 - 26/02/2027) - GRADE 1", then per period "BL1: 14d (19/07 - 02/08) => 28/12/2026".
export function buildPancakeNoteLines(course) {
  const grade = (String(course.khoa || "").match(/GRADE \d+/) || [""])[0];
  const gradeSuffix = grade ? ` - ${grade}` : "";
  if (course.sd == null) return `${course.ma} (chưa kích hoạt)${gradeSuffix}`;

  const lines = [`${course.ma} (${formatDayNumber(course.sd)} - ${formatDayNumber(course.goc)})${gradeSuffix}`];
  if (course.blTinh) {
    let usedDays = 0;
    course.bl.forEach(([start, end], index) => {
      usedDays += end - start;
      lines.push(
        `BL${index + 1}: ${end - start}d (${formatDayNumberShort(start)} - ${formatDayNumberShort(end)}) => ${formatDayNumber(course.goc + usedDays)}`,
      );
    });
  }
  return lines.join("\n");
}

const MAIN_COURSE_PRIORITY = [
  "Đang bảo lưu",
  "Đang học",
  "Sắp hết hạn",
  "Hết hạn hôm nay",
  "Đã hẹn ngày học",
  "Chưa kích hoạt",
];

// Lower = shown first. Registered >60 days ago and never activated sinks below expired courses.
export function getCourseRank(course, today) {
  const [status] = getCourseStatus(course, today);
  if (status === "Chưa kích hoạt" && (course.rd == null || today - course.rd > 60)) return 8;
  const index = MAIN_COURSE_PRIORITY.indexOf(status);
  return index < 0 ? 7 : index;
}

// thầy 29/11: the big line is the running course (studying / reserving / ending soon); a scheduled course
// only leads when nothing else runs. This conversation's own code only breaks ties.
export function pickMainCourse(courses, today, chosenKey) {
  const chosen = courses.find((course) => course.k === chosenKey);
  if (chosen) return chosen;
  return courses
    .slice()
    .sort(
      (a, b) =>
        getCourseRank(a, today) - getCourseRank(b, today) ||
        Number(Boolean(b.laCuaHoiThoai)) - Number(Boolean(a.laCuaHoiThoai)) ||
        (b.ed ?? b.rd ?? 0) - (a.ed ?? a.rd ?? 0),
    )[0];
}

// Each reservation period with running totals, newest first.
export function listReservationPeriods(course) {
  let usedDays = 0;
  return course.bl
    .map(([start, end], index) => {
      usedDays += end - start;
      return { index: index + 1, start, end, days: end - start, newEnd: course.goc + usedDays };
    })
    .reverse();
}

export function getReservationPeriodStatus(period, today) {
  if (period.end === today) return ["Kết thúc hôm nay", "tt-bad", "is-active"];
  if (period.start > today) return ["Đã hẹn", "outline-reserve", "is-scheduled"];
  if (period.start <= today && today < period.end) return ["Đang bảo lưu", "tt-bl", "is-active"];
  return ["Đã kết thúc", "tt-mute", "is-done"];
}

export function sumReservationDays(course) {
  return course.bl.reduce((total, [start, end]) => total + (end - start), 0);
}

// Merge server courses with fresher copies the Hồ sơ web just saved (storage `the:<key>`)
// and new codes it attached to this conversation (storage `thc:<conv>`).
export function mergeCourses(serverData, savedCards, conversationCodes) {
  if (!serverData) return [];
  const courses = serverData.the.map((course) => {
    const saved = savedCards[course.k];
    return saved && saved.ngay >= serverData.ngay
      ? { ...course, ...saved.the, k: course.k, laCuaHoiThoai: course.laCuaHoiThoai, moi: true }
      : course;
  });
  for (const key of conversationCodes || []) {
    if (!courses.some((course) => course.k === key) && savedCards[key]) {
      courses.unshift({ ...savedCards[key].the, k: key, laCuaHoiThoai: true, moi: true });
    }
  }
  return courses;
}
