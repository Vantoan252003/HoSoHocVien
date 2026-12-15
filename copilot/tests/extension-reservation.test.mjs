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

// 15/12 thầy: saved at once, 10 seconds of grace to undo. The fake server keeps the periods like the web does.
function liveServer(dot = []) {
  let id = 70;
  const periods = [...dot];
  page.answers.xem = () => ({ ngay: TODAY, khoa: [course({ dot: structuredClone(periods) })], deXuat: null, guiBai: [] });
  page.answers.chot = (b) => (periods.push({ id: ++id, so: 1, s: b.s, e: b.e, ngay: 14, cho: false, tt: "Đang" }), { ok: true, cho: false, ngay: 14, hetMoi: "15/02/2027", tag: null });
  page.answers.sua = (b) => (Object.assign(periods.find((x) => x.id === b.dot), { s: b.s, e: b.e }), { ok: true, hetMoi: "05/02/2027", tag: null });
  page.answers.huy = (b) => (periods.splice(periods.findIndex((x) => x.id === b.dot), 1), { ok: true, hetMoi: "01/02/2027", tag: null });
  return periods;
}
test("undo within 10 s: the new period is removed, the filled sentence taken back, the typed dates return", async () => {
  const periods = liveServer();
  const state = await ready();
  await store.submitReservation(state);
  assert.equal(periods.length, 1); // really saved, the 10 seconds are only a grace period
  assert.equal(store.canUndo(state), true);
  await Promise.all([store.undoLastChange(state), store.undoLastChange(state)]);
  assert.deepEqual(writes().map((call) => call.action), ["chot", "huy"]);
  assert.equal(writes()[1].dot, 71);
  assert.equal(periods.length, 0);
  assert.equal(page.box.value, "");
  assert.deepEqual([state.done.undone, state.done.maybeSent, state.form.days, state.form.end], [true, false, "14", "2026-12-28"]);
});
test("undo after the sentence was sent or edited ⇒ box untouched, the person is warned", async () => {
  liveServer();
  const state = await ready();
  await store.submitReservation(state);
  page.box.value = "thầy sửa lại câu";
  await store.undoLastChange(state);
  assert.equal(page.box.value, "thầy sửa lại câu");
  assert.equal(state.done.maybeSent, true);
});
test("undo of 'end today' and of 'cancel' puts the old period back", async () => {
  const old = { id: 7, so: 1, s: "2026-12-05", e: "2026-12-20", ngay: 15, cho: false, tt: "Đang" };
  for (const kind of ["ketThuc", "huy"]) {
    const periods = liveServer([{ ...old }]);
    const state = await ready();
    await store.askConfirm(state, kind, 1, { ...old }, "giả");
    await store.submitConfirmed(state);
    await store.undoLastChange(state);
    assert.deepEqual([periods.length, periods[0].s, periods[0].e], [1, old.s, old.e], kind);
  }
});
test("after 10 s, or in another conversation, nothing can be undone", async () => {
  const periods = liveServer();
  const state = await ready();
  await store.submitReservation(state);
  page.open = "111_997";
  await store.undoLastChange(state);
  assert.equal(periods.length, 1);
  page.open = state.conv;
  state.done.undo.endsAt = Date.now() - 1;
  await store.undoLastChange(state);
  assert.equal(periods.length, 1);
});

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
  assert.equal(form.describeTag("dinhGan"), "Gắn tag Bảo lưu tay.");
  assert.equal(form.describeTag("dinhGo"), "Gỡ tag Bảo lưu tay.");
  for (const result of ["chua", "tenLa"]) assert.equal(form.describeTag(result), "Kiểm tra tag Bảo lưu tay.");
  // 15/12 thầy "minimal": nothing for the person to do ⇒ say nothing (also when the machine will tag later)
  for (const result of [null, "khong", "hen", "cho"]) assert.equal(form.describeTag(result), "");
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

// 15/12 thầy: the student may only say that someone died or is ill; the teacher proposes it, or reserves at once.
test("a death or an illness is recognised from the student's words, everyday 'mất' is not", () => {
  for (const text of ["bà ngoại em vừa mất hôm qua", "nhà chị có tang thầy ạ", "mẹ em mới mất rồi thầy ơi", "ba em qua đời"])
    assert.equal(form.readSeriousText(text), "tang", text);
  for (const text of ["mẹ em nằm viện", "bé nhà chị phải nhập viện"]) assert.equal(form.readSeriousText(text), "benhNha", text);
  for (const text of ["em đang bị ốm", "con bị bệnh nên chưa tập", "chị mới mổ xong"]) assert.equal(form.readSeriousText(text), "benh", text);
  for (const text of ["em mất 2 tiếng mới tập xong", "con mất ngủ", "em bận quá quên mất rồi", "chị làm mất điện thoại", "bà nội khoẻ, em chỉ bận", "", null])
    assert.equal(form.readSeriousText(text), null, String(text));
});

test("notes of the AI card: recent and serious only", () => {
  const ages = { gan: 5, cu: 120 };
  const note = (extra) => [{ ngay: "gan", loai: "Tang/mất mát", muc_do: "cao", ...extra }];
  const find = (notes) => form.findSeriousEvent(notes, (day) => ages[day] ?? null);
  assert.equal(find(note()), "tang");
  assert.equal(find(note({ tinh_trang: "Đã qua" })), "tang"); // "đã qua" on a death only means the talk is over
  assert.equal(find(note({ muc_do: "vừa" })), null); // e.g. a funeral in the neighbourhood
  assert.equal(find(note({ ngay: "cu" })), null);
  assert.equal(find(note({ ngay: "?" })), null);
  assert.equal(find(note({ loai: "Sức khoẻ/tai nạn/nhập viện" })), "benh");
  assert.equal(find(note({ loai: "Sức khoẻ/tai nạn/nhập viện", tinh_trang: "Đã qua" })), null);
  assert.equal(find(undefined), null);
});

test("in mourning the sentence has no '^^' and no 'chăm chỉ'", () => {
  const dates = { start: "2026-12-15", end: "2026-12-29", courseEnd: "15/02/2027", pronoun: "chị" };
  for (const serious of ["tang", "benh", "benhNha"]) {
    const text = form.buildReservationMessage({ ...dates, serious });
    assert.doesNotMatch(text, /\^|chăm|vui/);
    assert.match(text, /15\/12.*29\/12[\s\S]*15\/02\/2027/);
  }
  assert.match(form.buildReservationMessage({ ...dates, serious: "tang" }), /lo việc gia đình/);
});

test("opened on purpose: the form is there although the student never asked", async () => {
  const conversation = page.open;
  page.answers.xem = () => ({ ngay: TODAY, khoa: [course()], deXuat: null, guiBai: [] });
  await store.loadReservation(conversation);
  const state = store.openReservation(conversation);
  assert.equal(state.open, true);
  assert.equal(state.form.start, TODAY);
  assert.equal(state.form.days, "");
});

// 15/12 thầy duyệt hai câu, "nhớ cho máy tự sửa theo nhân xưng": the saved pronoun is used whole, in both places.
test("approved sentences follow the saved pronoun, whatever its form; unknown ⇒ left out", async () => {
  const dates = { start: "2026-12-15", end: "2026-12-29", courseEnd: "02/05/2027", serious: "tang" };
  for (const name of ["anh", "em", "con", "cô", "chú", "bác", "Bom", "chị Liên", "sư cô"]) {
    assert.equal(form.buildProposal(name), `vậy ${name} có muốn thầy hỗ trợ cho mình bảo lưu một thời gian cho ổn định không ${name}`);
    assert.match(form.buildReservationMessage({ ...dates, pronoun: name }), new RegExp(`đến 29/12 rồi ${name} nhé\\n`));
  }
  assert.match(form.buildReservationMessage({ ...dates, pronoun: "" }), /đến 29\/12 rồi nhé\n/);
  assert.doesNotMatch(form.buildProposal("") + form.buildReservationMessage({ ...dates, pronoun: "" }), /undefined|null|  /);

  const conversation = `111_${++nextConversation}`;
  page.answers.xem = () => ({ ngay: TODAY, khoa: [course({ xung: "sư cô" })], deXuat: null, guiBai: [] });
  await store.loadReservation(conversation);
  appState.sessions.set(conversation, { data: { card: { xung_ho: { cap: "chị – thầy" } } } });
  assert.equal(store.getPronoun(store.getReservationState(conversation)), "sư cô"); // the profile wins over the AI's guess
});

// 15/12, learnt from thầy's real reply to a student with exams: the reason is answered first, then the dates.
test("reason first: exams, business trip, holiday, busy; nothing is added when the reason is unknown", () => {
  for (const [text, reason] of [["em đang ôn thi ạ", "thi"], ["tuần này em vướng cuối kỳ", "thi"], ["chị đi công tác 2 tuần", "congTac"], ["nhà em đi du lịch", "diChoi"], ["dạo này em bận quá", "ban"],
    ["em chuyển công tác tỉnh khác", null], ["thi thoảng em mới tập", null], ["cho em bảo lưu nhé", null], [null, null]]) assert.equal(form.readReason(text), reason, String(text));
  const dates = { start: "2026-12-15", end: "2026-12-23", courseEnd: "26/04/2027", pronoun: "em" };
  const plain = form.buildReservationMessage(dates);
  assert.equal(form.buildReservationMessage({ ...dates, reason: "thi" }), `ráng thi cử nhe em, xong lại quay lại với cây đàn nè\nchúc em thi tốt nè\n\n${plain}`);
  assert.match(plain, /^thầy bảo lưu/);
  assert.doesNotMatch(form.buildReservationMessage({ ...dates, reason: "ban", serious: "tang" }), /\^\^|việc gia đình/); // mourning weeks ago, busy now
});

test("'tới ngày 23/12' fills the return date; unclear dates are left to the person", () => {
  const read = (text) => form.readReturnDate(text, TODAY);
  assert.equal(read("Cho em xin bảo lưu tới ngày 23/12 được không ạ"), "2026-12-23");
  assert.equal(read("thầy cho em nghỉ đến hết 5/1 nha"), "2027-01-05");
  for (const text of ["bảo lưu đến 20/10", "bảo lưu đến 32/12", "bảo lưu từ 15/12 đến 20/12 hoặc tới 25/12", "em gửi bài tới ngày 23/12", "bảo lưu 1/2 khoá", "", null]) {
    const date = read(text);
    assert.ok(date === null, `${text} → ${date}`);
  }
});

test("the reason is found in the lines around the request; illness in the request wins", async () => {
  const open = async (cau, card) => {
    const conversation = `111_${++nextConversation}`;
    page.answers.xem = () => ({ ngay: TODAY, khoa: [course()], deXuat: { khoa: 1, t: "", cau, soNgay: null, gvDaBao: false }, guiBai: [] });
    appState.sessions.set(conversation, { data: { card } });
    await store.loadReservation(conversation);
    return store.getReservationState(conversation);
  };
  const viec = (tom_tat) => ({ phien_moi: { viec: [{ nhom: "BAO_LUU", luong: null, tom_tat }] } });
  const exam = await open("Cho em xin bảo lưu tới ngày 23/12 ạ", viec("Em xin bảo lưu vì đang ôn thi."));
  assert.equal(store.getReservationReason(exam), "thi");
  assert.deepEqual([exam.form.end, exam.form.days], ["2026-12-23", "9"]);
  const ill = await open("mẹ em nằm viện nên em bận quá, cho em bảo lưu", viec("Em xin bảo lưu."));
  assert.equal(store.getReservationReason(ill), null);
  assert.equal(store.getSeriousEvent(ill), "benhNha");
});

// 15/12 thầy: "giấu đi. Nhưng để lại khả năng GV có thể bảo lưu nếu cần".
test("already reserving ⇒ the empty form is hidden, one press brings it back starting after the last period", async () => {
  const open = async (extra, deXuat = null) => {
    const conversation = `111_${++nextConversation}`;
    page.answers.xem = () => ({ ngay: TODAY, khoa: [course(extra)], deXuat, guiBai: [] });
    await store.loadReservation(conversation);
    const state = store.getReservationState(conversation);
    return { state, hidden: () => store.isFormHidden(state, store.getCourse(state)) };
  };
  const period = { id: 7, so: 1, s: "2026-12-10", e: "2026-12-23", ngay: 13, cho: false, tt: "Đang bảo lưu" };
  assert.equal((await open({})).hidden(), false);
  assert.equal((await open({ dot: [{ ...period, s: "2026-11-01", e: "2026-11-10" }] })).hidden(), false); // finished long ago
  assert.equal((await open({ dot: [period] }, { khoa: 1, t: "", cau: "cho em bảo lưu thêm", soNgay: null })).hidden(), false);
  const { state, hidden } = await open({ dot: [period] });
  assert.equal(hidden(), true);
  store.startAnotherPeriod(state);
  assert.equal(hidden(), false);
  assert.equal(state.form.start, "2026-12-23");
  store.resetForm(state);
  assert.equal(hidden(), true);
});
