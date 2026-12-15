// 15/12 thầy chốt cách ghi ngày trên màn hình: ngày trong năm nay ghi dd/mm, ngày khác năm ghi đủ dd/mm/yyyy.
import { formatTimeHm } from "../shared/dates.js";

const yearVN = (ms) => new Date(ms + 7 * 3600e3).getUTCFullYear();

/** "3/2/2025" or "03/02/2025 10:00" → "03/02/2025"; a date in this year → "03/02". Text with no year is left as dd/mm. */
export function shortDate(text, now = Date.now()) {
  const match = String(text || "").match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/);
  if (!match) return String(text || "");
  const dayMonth = `${match[1].padStart(2, "0")}/${match[2].padStart(2, "0")}`;
  return match[3] && Number(match[3]) !== yearVN(now) ? `${dayMonth}/${match[3]}` : dayMonth;
}

/** ISO time → "hh:mm dd/mm" (or "hh:mm dd/mm/yyyy" for another year). */
export function shortTimeAndDate(isoString, now = Date.now()) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return `${formatTimeHm(isoString)} ${shortDate(`${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`, now)}`;
}
