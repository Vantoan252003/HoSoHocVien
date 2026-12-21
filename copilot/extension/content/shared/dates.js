// Date & time formatting helpers for Vietnam local time (UTC+7).

const SHORT_WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const FULL_WEEKDAYS = {
  0: "Chủ nhật",
  1: "thứ 2",
  2: "thứ 3",
  3: "thứ 4",
  4: "thứ 5",
  5: "thứ 6",
  6: "thứ 7",
};

const pad2 = (value) => String(value).padStart(2, "0");

export function formatOffsetDayChip(daysAhead) {
  const date = new Date(Date.now() + daysAhead * 864e5);
  return {
    days: daysAhead,
    label: daysAhead === 1 ? "Mai" : `${daysAhead} ngày`,
    weekday: SHORT_WEEKDAYS[date.getDay()],
    dayMonth: `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`,
  };
}

export function getFollowUpDateInfo(daysAhead) {
  const vnDate = new Date(Date.now() + 7 * 3600e3 + daysAhead * 864e5);
  return {
    weekday: FULL_WEEKDAYS[vnDate.getUTCDay()],
    dayMonth: `${pad2(vnDate.getUTCDate())}/${pad2(vnDate.getUTCMonth() + 1)}`,
  };
}

export function formatTimeHm(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatTimeAndDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return `${formatTimeHm(isoString)} ${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
}

export function parseDateSortableNumber(dateText) {
  const match = String(dateText || "").match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/);
  if (!match) return 0;
  return Number(match[3] || 0) * 1e4 + Number(match[2]) * 100 + Number(match[1]);
}

export function daysAgoFromDmy(dateText) {
  const match = String(dateText || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!match) return null;
  const target = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((today - target) / 864e5);
}

// ---------------------------------------------------------------------------
// Day-number and ISO-date helpers used by the student card, Sales and CSKH panels.
// A "day number" is whole days since 1970-01-01 (same encoding the local server and web Hồ sơ use).
// ---------------------------------------------------------------------------

export const DAY_MS = 864e5;
const VN_OFFSET_MS = 7 * 3600e3;

// Today's local calendar day as a day number (matches web Hồ sơ `homNay`).
export function todayDayNumber() {
  const now = new Date();
  return Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY_MS);
}

// Today in Vietnam time as a day number (server-side lists are keyed by this).
export function todayVietnamDayNumber() {
  return Math.floor((Date.now() + VN_OFFSET_MS) / DAY_MS);
}

export function formatDayNumber(dayNumber) {
  if (dayNumber == null) return "—";
  const date = new Date(dayNumber * DAY_MS);
  return `${pad2(date.getUTCDate())}/${pad2(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;
}

export function formatDayNumberShort(dayNumber) {
  const date = new Date(dayNumber * DAY_MS);
  return `${pad2(date.getUTCDate())}/${pad2(date.getUTCMonth() + 1)}`;
}

// "dd/mm" of a timestamp in Vietnam time.
export function formatTimestampDayMonthVN(ms) {
  const date = new Date(ms + VN_OFFSET_MS);
  return `${pad2(date.getUTCDate())}/${pad2(date.getUTCMonth() + 1)}`;
}

export function formatClockVN(ms) {
  return new Date(ms).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

export function todayIsoVN() {
  return new Date(Date.now() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDaysIso(iso, days) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function isoToDmy(iso) {
  const [year, month, day] = String(iso).split("-");
  return `${day}/${month}/${year}`;
}

// Strict "d/m/yyyy" → ISO, or null when the text is not a full date.
export function parseDmyToIso(text) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(text).trim());
  return match ? `${match[3]}-${pad2(match[2])}-${pad2(match[1])}` : null;
}

// Lenient "dd/mm/yyyy" → ISO for values that came from the server already formatted.
export function dmyToIso(text) {
  const [day, month, year] = String(text).split("/");
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

// Activation deadline: 6 months after the start date; short months clamp to their last day (same as web Hồ sơ).
export function activationDeadlineIso(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const rawMonth = month + 6;
  const deadlineYear = year + Math.floor((rawMonth - 1) / 12);
  const deadlineMonth = ((rawMonth - 1) % 12) + 1;
  const lastDay = new Date(Date.UTC(deadlineYear, deadlineMonth, 0)).getUTCDate();
  return `${deadlineYear}-${pad2(deadlineMonth)}-${pad2(Math.min(day, lastDay))}`;
}

// Day typed by a person, always day first: "23/12/2026", "23-12-2026", "23122026" → ISO. Without a year
// ("23/12") the nearest year is taken. `leaving` (field committed) also accepts "2312" and "23/12/26".
// Returns "" for an empty field and null when the text is not a date (yet).
export function parseTypedDate(text, { leaving = false, todayIso = todayIsoVN() } = {}) {
  const value = String(text || "").trim();
  if (!value) return "";
  const match =
    /^(\d{1,2})[/.\- ](\d{2}|\d(?=[/.\- ]))(?:[/.\- ](\d{4}))?$/.exec(value) ||
    /^(\d{2})(\d{2})(\d{4})$/.exec(value) ||
    (leaving && (/^(\d{1,2})[/.\- ](\d{1,2})(?:[/.\- ](\d{4}|\d{2}))?$/.exec(value) || /^(\d{2})(\d{2})(\d{2})?$/.exec(value)));
  if (!match) return null;
  const toIso = (year) => {
    const date = new Date(Date.UTC(year, Number(match[2]) - 1, Number(match[1])));
    return date.getUTCDate() === Number(match[1]) && date.getUTCMonth() + 1 === Number(match[2]) ? date.toISOString().slice(0, 10) : null;
  };
  if (match[3]) {
    const year = Number(match[3]) + (match[3].length === 2 ? 2000 : 0);
    return year >= 2015 && year <= 2100 ? toIso(year) : null;
  }
  const distance = (iso) => Math.abs(Date.parse(iso) - Date.parse(todayIso));
  const thisYear = Number(todayIso.slice(0, 4));
  return [thisYear - 1, thisYear, thisYear + 1].map(toIso).filter(Boolean).sort((a, b) => distance(a) - distance(b))[0] || null;
}

// Days shown by the calendar of one month, weeks starting on Monday; null = blank cell. `month` is "YYYY-MM".
export function listMonthCells(month) {
  const first = Date.parse(`${month}-01`);
  const [year, number] = month.split("-").map(Number);
  const blanks = (new Date(first).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return [...Array(blanks).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
}

export function shiftMonth(month, step) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + step, 1)).toISOString().slice(0, 7);
}

// 15/12 thầy chốt (cả hệ thống): ngày trên màn hình trong năm nay ghi "dd/mm", năm khác ghi đủ "dd/mm/yyyy".
// Ô gõ ngày vẫn dd/mm/yyyy (date-field.js). Câu gửi khách không dùng các hàm này.
export function formatDisplayIso(iso, todayIso = todayIsoVN()) {
  const text = String(iso || "");
  if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return "";
  const [year, month, day] = text.slice(0, 10).split("-");
  return year === todayIso.slice(0, 4) ? `${day}/${month}` : `${day}/${month}/${year}`;
}

// Same rule for a day number (days since 1970-01-01). Missing ⇒ "—".
export function formatDisplayDay(dayNumber, todayIso) {
  if (dayNumber == null || !Number.isFinite(Number(dayNumber))) return "—";
  return formatDisplayIso(new Date(Number(dayNumber) * DAY_MS).toISOString().slice(0, 10), todayIso);
}

// Same rule for a "dd/mm/yyyy" text from the server; anything else is returned as it came.
export function formatDisplayDmy(text, todayIso) {
  const iso = parseDmyToIso(text);
  return iso ? formatDisplayIso(iso, todayIso) : String(text ?? "");
}
