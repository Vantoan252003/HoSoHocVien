import { test } from "node:test";
import assert from "node:assert/strict";
import { shortDate, shortTimeAndDate } from "../extension/content/context/short-date.js";

test("15/12 thầy chốt: ngày năm nay ghi dd/mm, khác năm ghi đủ dd/mm/yyyy", () => {
  const now = Date.UTC(2026, 11, 15, 5);
  assert.equal(shortDate("3/2/2026", now), "03/02");
  assert.equal(shortDate("03/02/2025 10:00", now), "03/02/2025", "chuyện tang hơn một năm vẫn thấy năm");
  assert.equal(shortDate("12/12", now), "12/12");
  assert.equal(shortDate("", now), "");
  assert.equal(shortDate("31/12/2026", Date.UTC(2026, 11, 31, 18)), "31/12/2026", "giờ Việt Nam đã sang năm 2027");
  assert.match(shortTimeAndDate("2025-06-01T03:00:00Z", now), /^\d\d:\d\d 01\/06\/2025$/);
});
