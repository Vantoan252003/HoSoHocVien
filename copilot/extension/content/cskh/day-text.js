// 15/12 thầy chốt cách viết ngày chung: ngày trong năm nay ghi dd/mm; ngày khác năm ghi đủ dd/mm/yyyy.
// Only for dates shown to staff in the CSKH panel; typed date fields stay dd/mm/yyyy.

import { DAY_MS, todayVietnamDayNumber } from "../shared/dates.js";

const VN_OFFSET_MS = 7 * 3600e3;
const pad2 = (value) => String(value).padStart(2, "0");
const yearOf = (dayNumber) => new Date(dayNumber * DAY_MS).getUTCFullYear();

export function formatDayText(dayNumber, today = todayVietnamDayNumber()) {
  const date = new Date(dayNumber * DAY_MS);
  const short = `${pad2(date.getUTCDate())}/${pad2(date.getUTCMonth() + 1)}`;
  return yearOf(dayNumber) === yearOf(today) ? short : `${short}/${date.getUTCFullYear()}`;
}

// Same for a timestamp (ms), read in Vietnam time.
export const formatStampText = (ms, today) => formatDayText(Math.floor((ms + VN_OFFSET_MS) / DAY_MS), today);
