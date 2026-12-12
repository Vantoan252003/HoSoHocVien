// Sales hand-over texts merged from Trợ lý 0.5.25 (12/12). No real student data.
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  detectHandoverKind,
  EMAIL_PATTERN,
  listHandoverMessages,
  PACKAGE_DAYS,
} from "../extension/content/sales/templates.js";
import { activationDeadlineIso, addDaysIso, dmyToIso, isoToDmy, parseDmyToIso } from "../extension/content/shared/dates.js";

test("new student: four ordered messages, end date = start + package days", () => {
  const messages = listHandoverMessages({ gh: false, goi: "12W", sd: "2026-12-14", bai: 3 }, "2026-12-12");
  assert.deepEqual(messages.map((message) => message.ma), ["gtl1", "gtl2", "gtl3", "gtl4"]);
  assert.match(messages[0].t, /14\/12\/2026 – 22\/03\/2027/);
  assert.equal(messages[1].t, "/gtl2");
  assert.equal(messages[1].anh, 1);
  assert.match(messages[2].t, /BÀI HỌC 3 /);
});

test("renewal: one confirmation dated today with the package weeks", () => {
  const [message] = listHandoverMessages({ gh: true, goi: "20W" }, "2026-12-12");
  assert.equal(message.ma, "txn");
  assert.match(message.t, /ngày 12\/12\/2026 mình gia hạn thêm 24 tuần/);
  assert.equal(PACKAGE_DAYS["8W"] / 7, 8);
});

test("hand-over kind needs an unsent bank transfer; renewal needs renewal talk", () => {
  assert.equal(detectHandoverKind({}, null), null);
  assert.equal(detectHandoverKind({ ck: { daGui: true } }, null), null);
  assert.equal(detectHandoverKind({ ck: {} }, null), "moi");
  assert.equal(detectHandoverKind({ ck: {} }, { ma: "Z00001" }), null);
  assert.equal(detectHandoverKind({ ck: {}, ghTin: true }, { ma: "Z00001" }), "gh");
});

test("date helpers", () => {
  assert.equal(addDaysIso("2026-12-30", 3), "2027-01-02");
  assert.equal(isoToDmy("2026-03-07"), "07/03/2026");
  assert.equal(parseDmyToIso("7/3/2026"), "2026-03-07");
  assert.equal(parseDmyToIso("7/3"), null);
  assert.equal(dmyToIso("07/03/2026"), "2026-03-07");
  assert.equal(activationDeadlineIso("2026-08-31"), "2027-02-28");
  assert.equal(activationDeadlineIso("2026-01-15"), "2026-07-15");
  assert.equal(activationDeadlineIso("2026-07-31"), "2027-01-31");
  assert.ok(EMAIL_PATTERN.test("hoc.vien@example.com"));
  assert.ok(!EMAIL_PATTERN.test("hoc vien@example"));
});

// 12/12: package rules moved to copilot/data/luat-goi.json. The extension keeps a copy; it must stay equal.
test("package days match the shared package rules (luat-goi.json)", () => {
  assert.deepEqual(PACKAGE_DAYS, { "20W": 168, "12W": 98, "8W": 56 });
  const shared = new URL("../data/luat-goi.json", import.meta.url);
  if (!existsSync(shared)) return; // file lives in the running copilot repo; this repo has no copy yet
  const rules = JSON.parse(readFileSync(shared, "utf8")).goi;
  assert.deepEqual(
    PACKAGE_DAYS,
    Object.fromEntries(Object.entries(rules).map(([code, item]) => [code, item.ngay + item.fp])),
  );
});
