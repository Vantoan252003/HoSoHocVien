// 14/12 thầy: "Bảo lưu" inside the panel. Pure rules + the store against a fake Chrome and a fake Pancake page. Fake rows only.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

import { addDaysIso, isoToDmy } from "../extension/content/shared/dates.js";
import { appState } from "../extension/content/shared/app-state.js";
import * as form from "../extension/content/reservation/reservation-form.js";
import * as store from "../extension/content/reservation/reservation-store.js";
import { isHandoverSession, isReservationSession } from "../extension/content/profile-bridge/open-profile.js";
import { applyLiveCourse } from "../extension/content/profile-bridge/student-status.js";

const TODAY = "2026-12-14";
const course = (extra = {}) => ({ id: 1, sid: 11, ma: "A99001", ten: "HV giả", goi: "20W", bd: "2026-11-01", het: "2027-02-01", dung: 0, toiDa: 90, chan: null, xung: "chị", dot: [], ...extra });

let page; // fake Pancake: which conversation is open, the reply box, the fake server
class FakeTextArea {
  #value = "";
  isConnected = true;
  get value() { return this.#value; }
  set value(text) { this.#value = text; }
  dispatchEvent() {}
  focus() {}
}
beforeEach(() => {
  page = { open: "111_1", box: new FakeTextArea(), calls: [], answers: {}, delay: 0 };
  globalThis.HTMLTextAreaElement = FakeTextArea;
  globalThis.document = {
    querySelector: (selector) => {
      if (selector === "#replyBoxComposer") return page.box;
      if (selector.includes("customer-avatar-")) return { className: `customer-avatar-${page.open.split("_")[1]}` };
      if (selector.includes("selected")) return { parentElement: { id: page.open }, closest: () => ({ id: page.open }), id: page.open };
      return null;
    },
  };
  globalThis.chrome = {
    storage: { local: { get: async () => ({ phien: "fake" }) } },
    runtime: {
      sendMessage: (message, reply) => {
        const action = message.path.replace("/api/bao-luu/", "");
        page.calls.push({ action, ...message.body });
        const answer = page.answers[action];
        setTimeout(() => reply(typeof answer === "function" ? answer(message.body) : answer || { loi: "không có" }), page.delay);
      },
    },
  };
  appState.activeConvId = "111_1";
  page.answers.xem = () => ({ ngay: TODAY, khoa: [course()], deXuat: null, guiBai: [] });
  page.answers.thu = (body) => ({ loi: null, ngay: 14, vuot: false, dung: 0, sau: 14, hetCu: "01/02/2027", hetMoi: "15/02/2027", s: body.s });
  page.answers.chot = { ok: true, cho: false, ngay: 14, hetMoi: "15/02/2027", tag: "dinhGan" };
});
// The fake page stays in place after the last test: the composer re-checks the open frame 400 ms after writing.

let nextConversation = 1;
// Each test uses its own conversation id: the store keeps state per conversation.
async function ready(days = "14") {
  const conversation = `111_${++nextConversation}`;
  page.open = conversation;
  appState.activeConvId = conversation;
  await store.loadReservation(conversation);
  const state = store.getReservationState(conversation);
  state.form = form.updateForm(state.form, "days", days);
  await store.previewReservation(state);
  return state;
}
const writes = () => page.calls.filter((call) => ["chot", "sua", "huy"].includes(call.action));

test("days and return date follow each other; start defaults to today", () => {
  let f = form.createForm(TODAY, 14);
  assert.deepEqual([f.start, f.end, f.days], [TODAY, "2026-12-28", "14"]);
  f = form.updateForm(f, "end", "2026-12-24");
  assert.equal(f.days, "10");
  f = form.updateForm(f, "start", "2026-12-16"); // the person picked the return date last ⇒ it stays
  assert.deepEqual([f.end, f.days], ["2026-12-24", "8"]);
  f = form.updateForm(f, "days", "abc");
  assert.equal(f.end, "");
  assert.equal(form.updateForm(form.createForm(TODAY, 10), "start", "2026-12-20").end, addDaysIso("2026-12-20", 10));
});

test("course choice: never guesses between two people, even when the machine has a suggestion", () => {
  const two = { khoa: [course(), course({ id: 2, sid: 12 })], deXuat: { khoa: 2 } };
  assert.equal(form.pickCourse(two), null);
  assert.equal(form.pickCourse(two, 2).id, 2);
  assert.equal(form.pickCourse({ ...two, khoa: [course(), course({ id: 2 })] }).id, 2); // same person
  assert.equal(form.pickCourse({ khoa: [course({ chan: "hết hạn" }), course({ id: 3 })] }).id, 3);
});

test("student message is the GV sentence of the web, with the new course end", () => {
  assert.equal(
    form.buildReservationMessage({ start: TODAY, end: "2026-12-28", courseEnd: "15/02/2027", pronoun: "chị" }),
    "thầy bảo lưu cho mình từ ngày 14/12 nha, ngày kết thúc của mình sẽ là ngày 28/12 nè\nkhoá học của mình sẽ kéo dài tới ngày 15/02/2027 nhé\n\nthầy hẹn gặp lại chị sau đợt bảo lưu nhé ^^",
  );
  assert.ok(!/ {2}|undefined/.test(form.buildReservationMessage({ start: TODAY, end: TODAY, courseEnd: "x", pronoun: "" })));
});

test("tag wording: report-only tells the person to do it; unknown results never claim success", () => {
  assert.match(form.describeTag("dinhGan"), /gắn tag Bảo lưu tay/);
  for (const result of ["chua", "tenLa"]) assert.match(form.describeTag(result), /Chưa xét được tag.*vẫn đã lưu/);
  for (const result of [null, "khong"]) assert.equal(form.describeTag(result), ""); // nothing to do ⇒ say nothing
  for (const result of ["gan", "san", "go", "hen", "cho"]) assert.doesNotMatch(form.describeTag(result), /tay/);
  assert.match(form.describeTag("bo"), /tay/);
});

test("save: writes once for a double press, then fills the empty reply box; nothing is sent", async () => {
  const state = await ready();
  page.delay = 10;
  await Promise.all([store.submitReservation(state), store.submitReservation(state)]);
  assert.equal(writes().length, 1);
  assert.deepEqual([writes()[0].conv, writes()[0].khoa, writes()[0].s, writes()[0].e], [state.conv, 1, TODAY, "2026-12-28"]);
  assert.match(page.box.value, /kéo dài tới ngày 15\/02\/2027/);
  assert.equal(state.done.filled, true);
});

test("conversation changed before the press ⇒ nothing is written and the person is told", async () => {
  const state = await ready();
  page.open = "111_999"; // Pancake already shows someone else, the 700 ms poll has not run yet
  await store.submitReservation(state);
  state.confirm = { kind: "huy", courseId: 1, period: { id: 7 }, reason: "x" };
  await store.submitConfirmed(state);
  assert.equal(writes().length, 0);
  assert.equal(state.saveError, store.CONVERSATION_CHANGED);
});

test("conversation changed while saving ⇒ saved for the right person, message not put in the other person's box", async () => {
  const state = await ready();
  page.answers.chot = () => {
    page.open = "111_998";
    return { ok: true, cho: false, ngay: 14, hetMoi: "15/02/2027", tag: "gan" };
  };
  await store.submitReservation(state);
  assert.equal(writes()[0].conv, state.conv);
  assert.equal(page.box.value, "");
  assert.equal(state.done.filled, false);
  assert.match(state.done.message, /bảo lưu cho mình/);
});

test("over the limit ⇒ waiting for approval, no 'đã chốt' message", async () => {
  page.answers.thu = { loi: null, ngay: 100, vuot: true, dung: 0, sau: 100, hetCu: "a", hetMoi: "b" };
  page.answers.chot = { ok: true, cho: true, ngay: 100, hetMoi: null, tag: null };
  const state = await ready("100");
  state.form.reason = "lý do giả";
  await store.submitReservation(state);
  assert.equal(state.done.pending, true);
  assert.equal(state.done.message, undefined);
  assert.equal(page.box.value, "");
});

test("web error or no answer ⇒ shown as is, form kept, reply box untouched", async () => {
  const state = await ready();
  page.answers.chot = { loi: "Trùng với đợt 1 (giả)." };
  await store.submitReservation(state);
  assert.equal(state.saveError, "Trùng với đợt 1 (giả).");
  assert.equal(state.done, null);
  assert.equal(state.form.days, "14");
  assert.equal(page.box.value, "");
});

test("dates changed after the preview ⇒ the old preview cannot be saved", async () => {
  const state = await ready();
  state.form = form.updateForm(state.form, "days", "20");
  await store.submitReservation(state);
  assert.equal(writes().length, 0);
});

test("reply box already has text ⇒ kept; the sentence stays in the panel", async () => {
  const state = await ready();
  page.box.value = "thầy đang gõ dở";
  await store.submitReservation(state);
  assert.equal(page.box.value, "thầy đang gõ dở");
  assert.match(state.done.fill, /Ô soạn còn chữ/);
});

test("end today: keeps the start, return date = today, needs a reason", async () => {
  const state = await ready();
  page.answers.sua = { ok: true, hetMoi: "05/02/2027", tag: "khong" };
  await store.askConfirm(state, "ketThuc", 1, { id: 7, s: "2026-12-05", e: "2026-12-20" }, "giả");
  assert.equal(state.confirm.preview.hetMoi, "15/02/2027");
  await store.submitConfirmed(state);
  const call = writes()[0];
  assert.deepEqual([call.action, call.dot, call.s, call.e, call.lyDo], ["sua", 7, "2026-12-05", TODAY, "giả"]);
  assert.equal(state.done.kind, "ketThuc");
});

test("already told the student exact dates ⇒ no days are pre-filled", async () => {
  const suggestion = { khoa: 1, t: "", cau: "", soNgay: 14 };
  for (const [gvDaBao, days] of [[false, "14"], [true, ""]]) {
    const conversation = `111_${++nextConversation}`;
    page.answers.xem = () => ({ ngay: TODAY, khoa: [course()], deXuat: { ...suggestion, gvDaBao }, guiBai: [] });
    await store.loadReservation(conversation);
    assert.equal(store.getReservationState(conversation).form.days, days);
  }
});

test("teacher panel: reservation sessions stay in the panel, hand-over keeps its web button", () => {
  const session = (task, code) => ({ form: { tacVu: task }, data: { card: { phien_moi: { viec: code ? [{ luong: code }] : [] } } } });
  assert.equal(isReservationSession(session("Bảo lưu")), true);
  assert.equal(isHandoverSession(session("Sửa bài", "BAO_LUU")), false);
  assert.equal(isHandoverSession(session("Gửi tài liệu")), true);
  assert.equal(isReservationSession(null), false);
});

test("student card shows the live dates; periods waiting for approval do not count", () => {
  const live = [course({ bd: "2026-11-01", het: "2027-02-15", dot: [{ s: TODAY, e: "2026-12-28", cho: false }, { s: "2027-01-01", e: "2027-01-20", cho: true }] })];
  const card = applyLiveCourse({ ma: "A99001", sd: 1, ed: 2, bl: [], k: "x" }, live);
  assert.equal(card.bl.length, 1);
  assert.equal(isoToDmy(new Date(card.ed * 864e5).toISOString().slice(0, 10)), "15/02/2027");
  assert.deepEqual(applyLiveCourse({ ma: "B99001", bl: [] }, live), { ma: "B99001", bl: [] });
});
