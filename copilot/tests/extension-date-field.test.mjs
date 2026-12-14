// 15/12 thầy: "sửa toàn bộ giao diện ngày tháng thành ddmmyyyy". Day first, whatever the browser language is.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseTypedDate } from "../extension/content/shared/dates.js";
import { appState } from "../extension/content/shared/app-state.js";
import { bindDateField, readDateField, renderDateField } from "../extension/content/shared/date-field.js";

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
test("field shows dd/mm/yyyy, the calendar writes back in the same form", () => {
  const html = renderDateField({ id: "day", value: "2026-12-23" });
  assert.match(html, /id="day"[^>]*value="23\/12\/2026"/);
  assert.doesNotMatch(html, /id="day"[^>]*type="date"/);
  const input = { value: "", setAttribute(k, v) { this[k] = v; }, removeAttribute(k) { delete this[k]; } };
  const native = { value: "", showPicker() { this.opened = true; } };
  const button = {};
  appState.root = { querySelector: (s) => (s === "#day" ? input : s.includes("native") ? native : button) };
  const seen = [];
  bindDateField("day", (iso) => seen.push(iso));
  input.value = "23/12/2026"; input.oninput();
  button.onclick({ preventDefault() {} }); assert.equal(native.value, "2026-12-23"); assert.ok(native.opened);
  native.value = "2027-01-05"; native.onchange(); assert.equal(input.value, "05/01/2027"); assert.equal(readDateField("day"), "2027-01-05");
  input.value = "40/12/2026"; input.onchange(); assert.equal(input["aria-invalid"], "true");
  assert.deepEqual(seen, ["2026-12-23", "2027-01-05", ""]);
  appState.root = null;
});
test("no panel file uses a bare native date input again", () => {
  const dir = new URL("../extension/content/", import.meta.url);
  const bare = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".js") && !f.endsWith("date-field.js") && /type="date"/.test(fs.readFileSync(new URL(f, dir), "utf8")));
  assert.deepEqual(bare, []);
});
