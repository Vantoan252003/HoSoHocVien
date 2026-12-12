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
