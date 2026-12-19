// Pure rules for the "Nhắc trả bài" (homework reminder) list (no DOM, no chrome.*), unit-tested in Node.
// A row `x` comes from GET /api/nhac-tra-bai: conv, ten, ma[], nhom ("nay" today | "ton" overdue | "da" done |
// "chua" not due | "khong" paused), im (silent days), tre, han, cau {s,i,k,ma,vi}, cr (custom sentence), dh (signals),
// gianGC/khongGC (Pancake note hints), gian (weekend-only "Giãn" state), don (piled up during a pause), khoa, luat, kq, ls.

import { escapeHtml } from "../shared/dom.js";

export const isDue = (row) => row.nhom === "ton" || row.nhom === "nay";

// Signals that need a human look (sick, bereavement, away, promised date…); "nhac_lien" is just a counter.
export const getReviewSignals = (row) => (row.dh || []).filter((signal) => signal.ma !== "nhac_lien");

// thầy 02/12: cases with signals, or Pancake notes asking to space reminders (and not already Giãn) ⇒ never auto-fill.
export const needsReview = (row) =>
  isDue(row) && (getReviewSignals(row).length > 0 || ((row.gianGC || []).length > 0 && !row.gian));

// Giãn row due this weekend (or overdue from last weekend).
export const isSpacedDue = (row) => Boolean(row.gian) && (row.gian.gn === "nay" || row.gian.gn === "ton");

export const RUN_GROUP_LABELS = {
  xem: "Cần xem",
  nay: "Hôm nay",
  ton: "Tồn",
  don: "Dồn",
  gian: "Giãn · cuối tuần",
};

// Rows of one "Làm" group. Giãn rows have their own checklist (12/12), never mixed into Hôm nay / Tồn.
export function getRunGroup(rows, groupKey) {
  const candidates = (rows || []).filter((row) => (groupKey === "gian") === Boolean(row.gian));
  if (groupKey === "xem") {
    return candidates
      .filter((row) => needsReview(row) && !row.don)
      .sort((a, b) => Number(a.nhom === "ton") - Number(b.nhom === "ton"));
  }
  if (groupKey === "nay") return candidates.filter((row) => row.nhom === "nay" && !needsReview(row));
  if (groupKey === "ton") return candidates.filter((row) => row.nhom === "ton" && !row.don && !needsReview(row));
  if (groupKey === "don") return candidates.filter((row) => row.nhom === "ton" && row.don);
  if (groupKey === "gian") {
    return candidates
      .filter(isSpacedDue)
      .sort((a, b) => Number(b.gian.gn === "ton") - Number(a.gian.gn === "ton"));
  }
  return [];
}

const SPACED_LABELS = {
  nay: ["Giãn · cần nhắc", "tt-warn"],
  ton: null,
  da: ["Giãn · đã nhắc", "tt-ok"],
  bo: ["Giãn · không cần", "tt-mute"],
  cho: ["Giãn · chờ cuối tuần", "tt-mute"],
};

// Status pill [label, tone] for a row.
export function getReminderLabel(row) {
  if (row.gian && row.nhom !== "khong") {
    if (row.gian.gn === "ton") return [`Giãn · tồn ${row.gian.tre} ngày`, "tt-bad"];
    return SPACED_LABELS[row.gian.gn] || ["Giãn", "tt-mute"];
  }
  if (row.nhom === "ton" && row.don) return [`Dồn · hạn ${row.don.han}`, "tt-mute"];
  if (row.nhom === "ton") return [`Tồn ${row.tre} ngày`, "tt-bad"];
  if (row.nhom === "nay") return ["Hôm nay", "tt-warn"];
  if (row.nhom === "da") return ["Đã nhắc", "tt-ok"];
  if (row.nhom === "chua") return ["Chưa tới hạn", "tt-mute"];
  if (row.khoa?.loai === "tam") return ["Tạm ngưng", "tt-warn"];
  return ["Ngưng nhắc", "tt-bad"];
}

// Next due person after `row` (wrapping), same Giãn-ness, for the "Người tiếp theo" button.
export function findNextDue(rows, row) {
  const list = rows || [];
  const index = list.indexOf(row);
  return list
    .slice(index + 1)
    .concat(list.slice(0, Math.max(0, index)))
    .find((other) => isDue(other) && Boolean(other.gian) === Boolean(row.gian) && other.conv !== row.conv);
}

// Escape `text` and wrap the highlighted ranges [[start, end, code], ...] in <mark>.
export function highlightRanges(text, ranges) {
  let html = "";
  let cursor = 0;
  for (const [start, end] of [...(ranges || [])].sort((a, b) => a[0] - b[0])) {
    if (start < cursor) continue;
    html += `${escapeHtml(text.slice(cursor, start))}<mark>${escapeHtml(text.slice(start, end))}</mark>`;
    cursor = end;
  }
  return html + escapeHtml(text.slice(cursor));
}

// "3 bài/ảnh của học viên, 2 tin học viên nhắn, 1 tin nhân viên" from a live new-message check.
export function describeNewMessages(check) {
  return [
    check.bai ? `${check.bai} bài/ảnh của học viên` : "",
    check.hv - check.bai > 0 ? `${check.hv - check.bai} tin học viên nhắn` : "",
    check.nv ? `${check.nv} tin nhân viên` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

export const RUN_SKIP_REASONS = {
  da: "đã được nhắc",
  chua: "học viên đã gửi bài / chưa tới hạn",
  khoa: "đã khoá hoặc tạm ngưng nhắc",
};

// 13/12 thầy: reminders use the pronoun saved in the student profile (row.xungHS; null = server's guess, unchanged flow).
// Each Pancake series is written for one pronoun. Series "nt"/"nat" say "em" and can be switched to any pronoun or name.
const SERIES_PRONOUN = { nt: "em", nat: "em", ng: "chị", nag: "anh", te: "con" };

// Word that must replace "em" after Pancake expands a shortcut of this series ("" = leave the text alone).
// /new and /group are shared by every series ⇒ always adjusted to the saved pronoun.
export const pronounToApply = (row, series, shared = "") =>
  (shared || SERIES_PRONOUN[series] === "em") && row.xungHS && row.xungHS !== "em" ? row.xungHS : "";

// 14/12 thầy: reminder ladder /new → nt1 → /group → nt2 → … nt35 (server: lib/thang-nhac.mjs).
// A sentence is { s: series, i: number, k: "new" | "group" | "" }.
// 19/12 thầy duyệt: after sentence 34 comes sentence 2 (sentence 35 is no longer on the ladder).
export const SERIES_LENGTH = 34;
const LADDER = ["new", 1, "group", ...Array.from({ length: SERIES_LENGTH - 1 }, (_, index) => index + 2)];
export const SHARED_SHORTCUTS = ["new", "group"];

export const getShortcut = (sentence) => sentence.k || sentence.s + sentence.i;

// Next (+1) or previous (-1) rung, wrapping at both ends.
export function stepOnLadder(sentence, direction) {
  if (direction === 1 && !sentence.k && sentence.i >= SERIES_LENGTH) return { k: "", i: 2 };
  const rung = LADDER[(LADDER.indexOf(sentence.k || sentence.i) + direction + LADDER.length) % LADDER.length];
  return typeof rung === "string" ? { k: rung, i: 1 } : { k: "", i: rung };
}

// Series chosen earlier (a web run, or before the profile changed) that says another pronoun ⇒ the server's series.
export function seriesForRow(row, series) {
  if (!row.xungHS || SERIES_PRONOUN[series] === row.xungHS || SERIES_PRONOUN[series] === "em") return series;
  return row.cau.s;
}
