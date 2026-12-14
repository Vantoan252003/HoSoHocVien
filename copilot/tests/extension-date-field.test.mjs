// 15/12 thầy: "sửa toàn bộ giao diện ngày tháng thành ddmmyyyy". Day first, whatever the browser language is.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { listMonthCells, parseTypedDate, shiftMonth } from "../extension/content/shared/dates.js";
import { appState } from "../extension/content/shared/app-state.js";
import { bindDateField, readDateField, renderCalendar, renderDateField } from "../extension/content/shared/date-field.js";

const read = (text, leaving = false) => parseTypedDate(text, { leaving, todayIso: "2026-12-15" });

test("day comes first, never month first", () => {
  assert.equal(read("05/01/2027"), "2027-01-05");
  assert.equal(read("23-12-2026"), "2026-12-23");
  assert.equal(read("23122026"), "2026-12-23");
  assert.equal(read("12/23/2026", true), null);
  assert.equal(read("31/02/2027", true), null);
});
test("no year ⇒ nearest one; half-typed text is not a date yet", () => {
  assert.equal(read("23/12"), "2026-12-23");
  assert.equal(read("05/01"), "2027-01-05");
  for (const text of ["2", "23/", "23/1", "23/12/", "23/12/20"]) assert.equal(read(text), null, text);
  assert.equal(read("23/12/27", true), "2027-12-23");
  assert.equal(read("5/1", true), "2027-01-05");
  assert.equal(read("", true), "");
});
test("field shows dd/mm/yyyy; a wrong day is marked, not guessed", () => {
  const html = renderDateField({ id: "day", value: "2026-12-23" });
  assert.match(html, /id="day"[^>]*value="23\/12\/2026"/);
  const input = { value: "", setAttribute(k, v) { this[k] = v; }, removeAttribute(k) { delete this[k]; } };
  appState.root = { querySelector: (s) => (s === "#day" ? input : {}) };
  const seen = [];
  bindDateField("day", (iso) => seen.push(iso));
  input.value = "23/12/2026"; input.oninput(); assert.equal(readDateField("day"), "2026-12-23");
  input.value = "40/12/2026"; input.onchange(); assert.equal(input["aria-invalid"], "true");
  assert.deepEqual(seen, ["2026-12-23", ""]);
  appState.root = null;
});
test("calendar: Monday first, right number of days, months roll over the year", () => {
  assert.deepEqual([listMonthCells("2026-12").indexOf("2026-12-01"), listMonthCells("2026-12").length], [1, 32]); // 01/12/2026 = thứ Ba
  assert.equal(listMonthCells("2027-02").at(-1), "2027-02-28");
  assert.equal(listMonthCells("2028-02").at(-1), "2028-02-29");
  assert.deepEqual([shiftMonth("2026-12", 1), shiftMonth("2027-01", -1)], ["2027-01", "2026-12"]);
  const html = renderCalendar({ month: "2026-12", selected: "2026-12-23", today: "2026-12-15", min: "2026-12-10" });
  assert.match(html, /Tháng 12\/2026/);
  assert.match(html, /data-day="2026-12-23"[^>]*aria-pressed="true"/);
  assert.match(html, /data-day="2026-12-15"[^>]*is-today/);
  assert.match(html, /data-day="2026-12-09"[^>]*disabled/);
  assert.doesNotMatch(html, /data-day="2026-12-10"[^>]*disabled/);
});
test("no panel file uses a bare native date input again", () => {
  const dir = new URL("../extension/content/", import.meta.url);
  const bare = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".js") && /type="date"(?!>)|showPicker/.test(fs.readFileSync(new URL(f, dir), "utf8")));
  assert.deepEqual(bare, []);
});
