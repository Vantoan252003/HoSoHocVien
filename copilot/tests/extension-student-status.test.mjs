// Student card rules merged from Trợ lý 0.5.25 (12/12). Fake courses only, no real student data.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildPancakeNoteLines,
  getCourseRank,
  getCourseStatus,
  getReservationPeriodStatus,
  listReservationPeriods,
  mergeCourses,
  pickMainCourse,
  sumReservationDays,
} from "../extension/content/profile-bridge/student-status.js";

const day = (iso) => Date.UTC(...iso.split("-").map((value, index) => Number(value) - (index === 1 ? 1 : 0))) / 864e5;
const TODAY = day("2026-12-12");
const course = (fields) => ({ ma: "Z00001", k: "z1", sd: null, ed: null, goc: null, rd: null, bl: [], blTinh: true, ...fields });

test("course status follows the web Hồ sơ order", () => {
  assert.deepEqual(getCourseStatus(course({}), TODAY), ["Chưa kích hoạt", "tt-mute"]);
  assert.deepEqual(getCourseStatus(course({ sd: TODAY + 3, ed: TODAY + 100 }), TODAY), ["Đã hẹn ngày học", "tt-moi"]);
  assert.deepEqual(
    getCourseStatus(course({ sd: TODAY - 50, ed: TODAY + 60, bl: [[TODAY - 2, TODAY + 5]] }), TODAY),
    ["Đang bảo lưu", "tt-bl"],
  );
  assert.deepEqual(getCourseStatus(course({ sd: TODAY - 99, ed: TODAY - 1 }), TODAY), ["Đã hết hạn", "tt-mute"]);
  assert.deepEqual(getCourseStatus(course({ sd: TODAY - 98, ed: TODAY }), TODAY), ["Hết hạn hôm nay", "tt-bad"]);
  assert.deepEqual(getCourseStatus(course({ sd: TODAY - 90, ed: TODAY + 10 }), TODAY), ["Sắp hết hạn", "tt-warn"]);
  assert.deepEqual(getCourseStatus(course({ sd: TODAY - 10, ed: TODAY + 88 }), TODAY), ["Đang học", "tt-ok"]);
});

test("Pancake note lines use the team format with reservation periods", () => {
  const start = day("2026-09-11");
  const originalEnd = day("2027-02-26");
  const note = buildPancakeNoteLines(
    course({ ma: "Z05403", sd: start, goc: originalEnd, khoa: "PIANO GRADE 1", bl: [[day("2026-07-19"), day("2026-08-02")]] }),
  );
  assert.equal(note, "Z05403 (11/09/2026 - 26/02/2027) - GRADE 1\nBL1: 14d (19/07 - 02/08) => 12/03/2027");
  assert.equal(buildPancakeNoteLines(course({ ma: "Z00002", khoa: "PIANO" })), "Z00002 (chưa kích hoạt)");
  assert.equal(
    buildPancakeNoteLines(course({ sd: start, goc: originalEnd, blTinh: false, bl: [[start, start + 7]] })),
    "Z00001 (11/09/2026 - 26/02/2027)",
  );
});

test("main course: running course first, old never-activated codes sink, chosen key wins", () => {
  const running = course({ k: "run", sd: TODAY - 10, ed: TODAY + 80 });
  const scheduled = course({ k: "next", sd: TODAY + 20, ed: TODAY + 120 });
  const staleCode = course({ k: "old", rd: TODAY - 90 });
  const expired = course({ k: "exp", sd: TODAY - 200, ed: TODAY - 100 });
  assert.equal(pickMainCourse([scheduled, staleCode, running], TODAY).k, "run");
  assert.equal(pickMainCourse([staleCode, expired], TODAY).k, "exp");
  assert.equal(getCourseRank(staleCode, TODAY), 8);
  assert.equal(getCourseRank(course({ rd: TODAY - 5 }), TODAY), 5);
  assert.equal(pickMainCourse([running, scheduled], TODAY, "next").k, "next");
  const tieA = course({ k: "a", sd: TODAY - 5, ed: TODAY + 50 });
  const tieB = course({ k: "b", sd: TODAY - 5, ed: TODAY + 50, laCuaHoiThoai: true });
  assert.equal(pickMainCourse([tieA, tieB], TODAY).k, "b");
});

test("reservation periods: running totals, newest first, status classes", () => {
  const base = course({ sd: TODAY - 100, goc: TODAY, ed: TODAY + 30, bl: [[TODAY - 60, TODAY - 50], [TODAY - 2, TODAY + 18]] });
  assert.equal(sumReservationDays(base), 30);
  const periods = listReservationPeriods(base);
  assert.deepEqual(periods.map((period) => [period.index, period.days, period.newEnd - TODAY]), [[2, 20, 30], [1, 10, 10]]);
  assert.deepEqual(getReservationPeriodStatus(periods[0], TODAY), ["Đang bảo lưu", "tt-bl", "is-active"]);
  assert.deepEqual(getReservationPeriodStatus(periods[1], TODAY), ["Đã kết thúc", "tt-mute", "is-done"]);
  assert.deepEqual(getReservationPeriodStatus({ start: TODAY + 1, end: TODAY + 9 }, TODAY), ["Đã hẹn", "outline-reserve", "is-scheduled"]);
  assert.deepEqual(getReservationPeriodStatus({ start: TODAY - 9, end: TODAY }, TODAY), ["Kết thúc hôm nay", "tt-bad", "is-active"]);
});

test("mergeCourses prefers fresher saved cards and adds codes attached to the conversation", () => {
  const server = { ngay: 100, the: [course({ k: "a", ma: "Z00001", laCuaHoiThoai: true }), course({ k: "b", ma: "Z00002" })] };
  const saved = {
    a: { ngay: 101, the: { ma: "Z00001", sd: 5, k: "ignored" } },
    b: { ngay: 99, the: { ma: "Z00002", sd: 7 } },
    c: { ngay: 102, the: { ma: "Z00003", sd: 9 } },
  };
  const merged = mergeCourses(server, saved, ["c", "a"]);
  assert.deepEqual(merged.map((item) => item.k), ["c", "a", "b"]);
  assert.equal(merged[1].sd, 5);
  assert.equal(merged[1].moi, true);
  assert.equal(merged[1].laCuaHoiThoai, true);
  assert.equal(merged[2].sd, null);
  assert.equal(merged[0].laCuaHoiThoai, true);
  assert.deepEqual(mergeCourses(null, saved, ["c"]), []);
});
