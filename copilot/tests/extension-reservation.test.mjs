// 14/12 thầy: "Bảo lưu" inside the panel. Pure rules + the store against a fake Chrome and a fake Pancake page. Fake rows only.
import { beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";

import { addDaysIso, isoToDmy } from "../extension/content/shared/dates.js";
import { appState } from "../extension/content/shared/app-state.js";
import * as form from "../extension/content/reservation/reservation-form.js";
import * as store from "../extension/content/reservation/reservation-store.js";
import { isHandoverSession, isReservationSession } from "../extension/content/profile-bridge/open-profile.js";
import { applyLiveCourse } from "../extension/content/profile-bridge/student-status.js";

const TODAY = "2026-12-14";
// 20/12: chữ ngày theo luật "khác năm thì đủ năm" tính theo hôm nay ⇒ bài có ngày cố định chạy với đồng hồ giả đứng ở TODAY.
const atToday = (fn) => async (...args) => {
  mock.timers.enable({ apis: ["Date"], now: Date.parse(`${TODAY}T05:00:00Z`) });
  try { return await fn(...args); } finally { mock.timers.reset(); }
};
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

test("student message is the GV sentence of the web, with the new course end", atToday(() => {
  assert.equal(
    form.buildReservationMessage({ start: TODAY, end: "2026-12-28", courseEnd: "15/02/2027", pronoun: "chị" }),
    // 20/12 thầy chốt "Đổi câu mới": ngày 28/12 là ngày học lại ⇒ nghỉ đến hết 27/12. Các dòng khác giữ nguyên.
    "thầy bảo lưu cho mình từ ngày 14/12 đến hết ngày 27/12 nha, ngày 28/12 mình học lại nè\nkhoá học của mình sẽ kéo dài tới ngày 15/02/2027 nhé\n\nthầy hẹn gặp lại chị sau đợt bảo lưu nhé ^^",
  );
  assert.ok(!/ {2}|undefined/.test(form.buildReservationMessage({ start: TODAY, end: TODAY, courseEnd: "x", pronoun: "" })));
}));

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

test("in mourning the sentence has no '^^' and no 'chăm chỉ'", atToday(() => {
  const dates = { start: "2026-12-15", end: "2026-12-29", courseEnd: "15/02/2027", pronoun: "chị" };
  for (const serious of ["tang", "benh", "benhNha"]) {
    const text = form.buildReservationMessage({ ...dates, serious });
    assert.doesNotMatch(text, /\^|chăm|vui/);
    assert.match(text, /từ ngày 15\/12 đến hết ngày 28\/12 rồi chị nhé\n[\s\S]*15\/02\/2027/); // 20/12 thầy chốt: 29/12 là ngày học lại
  }
  assert.match(form.buildReservationMessage({ ...dates, serious: "tang" }), /lo việc gia đình/);
}));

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
test("approved sentences follow the saved pronoun, whatever its form; unknown ⇒ left out", atToday(async () => {
  const dates = { start: "2026-12-15", end: "2026-12-29", courseEnd: "02/05/2027", serious: "tang" };
  for (const name of ["anh", "em", "con", "cô", "chú", "bác", "Bom", "chị Liên", "sư cô"]) {
    assert.equal(form.buildProposal(name), `vậy ${name} có muốn thầy hỗ trợ cho mình bảo lưu một thời gian cho ổn định không ${name}`);
    assert.match(form.buildReservationMessage({ ...dates, pronoun: name }), new RegExp(`đến hết ngày 28/12 rồi ${name} nhé\\n`)); // 20/12: học lại 29/12
  }
  assert.match(form.buildReservationMessage({ ...dates, pronoun: "" }), /đến hết ngày 28\/12 rồi nhé\n/);
  assert.doesNotMatch(form.buildProposal("") + form.buildReservationMessage({ ...dates, pronoun: "" }), /undefined|null|  /);

  const conversation = `111_${++nextConversation}`;
  page.answers.xem = () => ({ ngay: TODAY, khoa: [course({ xung: "sư cô" })], deXuat: null, guiBai: [] });
  await store.loadReservation(conversation);
  appState.sessions.set(conversation, { data: { card: { xung_ho: { cap: "chị – thầy" } } } });
  assert.equal(store.getPronoun(store.getReservationState(conversation)), "sư cô"); // the profile wins over the AI's guess
}));

// 15/12, learnt from thầy's real reply to a student with exams: the reason is answered first, then the dates.
test("reason first: exams, business trip, holiday, busy; nothing is added when the reason is unknown", atToday(() => {
  for (const [text, reason] of [["em đang ôn thi ạ", "thi"], ["tuần này em vướng cuối kỳ", "thi"], ["chị đi công tác 2 tuần", "congTac"], ["nhà em đi du lịch", "diChoi"], ["dạo này em bận quá", "ban"],
    ["em chuyển công tác tỉnh khác", null], ["thi thoảng em mới tập", null], ["cho em bảo lưu nhé", null], [null, null]]) assert.equal(form.readReason(text), reason, String(text));
  const dates = { start: "2026-12-15", end: "2026-12-23", courseEnd: "26/04/2027", pronoun: "em" };
  const plain = form.buildReservationMessage(dates);
  assert.equal(form.buildReservationMessage({ ...dates, reason: "thi" }), `ráng thi cử nhe em, xong lại quay lại với cây đàn nè\nchúc em thi tốt nè\n\n${plain}`);
  assert.match(plain, /^thầy bảo lưu/);
  assert.doesNotMatch(form.buildReservationMessage({ ...dates, reason: "ban", serious: "tang" }), /\^\^|việc gia đình/); // mourning weeks ago, busy now
}));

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

// ---- 15/12 Uỷ ban đợt 2 mục 1: the server answers "already there" (coTruoc) when the profile already had this period.
test("already saved by someone else ⇒ 'Hồ sơ đã có đợt này', no second student message, no undo", async () => {
  const periods = liveServer([{ id: 9, so: 1, s: "2026-12-14", e: "2026-12-28", ngay: 14, cho: false, tt: "Đang" }]);
  page.answers.chot = { ok: true, daCo: true, coTruoc: true, cho: false, ngay: 14, nguoi: "GV giả", dot: 9, hetMoi: null, tag: null };
  const state = await ready();
  state.addingPeriod = true;
  await store.submitReservation(state);
  assert.equal(state.done.kind, "daCo");
  assert.equal(state.done.who, "GV giả");
  assert.equal(page.box.value, "", "no student message filled again");
  assert.equal(store.canUndo(state), false, "no undo: it would remove the period someone else saved");
  await store.undoLastChange(state);
  assert.deepEqual(writes().map((call) => call.action), ["chot"]);
  assert.equal(periods.length, 1);
  const { renderReservationPanel } = await import("../extension/content/reservation/reservation-panel.js");
  const html = renderReservationPanel({});
  assert.match(html, /Hồ sơ đã có đợt này \(do GV giả lưu\)/);
  assert.doesNotMatch(html, /Hoàn tác|Đã cập nhật/);
});

test("undo carries the period id the save created and asks the server to reverse only that press", async () => {
  liveServer();
  page.answers.chot = (b) => ({ ok: true, dot: 71, cho: false, ngay: 14, hetMoi: "15/02/2027", tag: null });
  page.answers.huy = { loi: "Không hoàn tác được: đợt này không còn như lúc vừa lưu (có thể người khác vừa đổi). Chưa đổi gì. Bấm ↻ xem lại." };
  const state = await ready();
  await store.submitReservation(state);
  await store.undoLastChange(state);
  const undo = writes()[1];
  assert.deepEqual([undo.action, undo.dot, undo.hoanTac], ["huy", 71, true]);
  assert.match(state.saveError, /Không hoàn tác được/);
  assert.equal(store.canUndo(state), true, "a failed undo can be pressed again while the ring runs");
});

test("undo while Pancake shows another conversation ⇒ the panel is redrawn to say why (Uỷ ban đợt 2 mục 6)", async () => {
  liveServer();
  const state = await ready();
  await store.submitReservation(state);
  let drawn = 0;
  appState.render = () => drawn++;
  page.open = "111_998";
  await store.undoLastChange(state);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(state.saveError, store.CONVERSATION_CHANGED);
  assert.ok(drawn > 0);
  page.open = state.conv;
});

// ---- 15/12 Uỷ ban đợt 2, mục Vừa 2–9 và Thấp (SỞ Y TẾ làm tiếp phần TRUNG ƯƠNG). Mỗi bài mô phỏng đúng ca Uỷ ban tả.
const panel = await import("../extension/content/reservation/reservation-panel.js");
const { bindDateField, renderDateField } = await import("../extension/content/shared/date-field.js");
const { todayIsoVN } = await import("../extension/content/shared/dates.js");
const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 2)); };
// Fake shadow root: only what a test lists is found.
function fakeRoot(elements = {}) {
  return { activeElement: elements.active || null, querySelector: (selector) => elements[selector] || null, querySelectorAll: (selector) => (elements[selector] ? [].concat(elements[selector]) : []) };
}
const fakeInput = (id, value = "") => ({ id, value, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, getBoundingClientRect: () => ({}) });

test("mục 2: mở Pancake qua đêm, bấm 'Kết thúc hôm nay' ⇒ đọc lại hồ sơ, chưa ghi; bấm lần nữa mới lưu, theo ngày mới", async () => {
  const old = { id: 7, so: 1, s: "2026-12-05", e: "2026-12-30", ngay: 25, cho: false, tt: "Đang" };
  liveServer([{ ...old }]);
  const state = await ready();
  state.loadedDay = "2026-12-13"; // khung đọc hồ sơ từ hôm qua
  await store.askConfirm(state, "ketThuc", 1, { ...old }, "giả");
  const reads = page.calls.filter((call) => call.action === "xem").length;
  await store.submitConfirmed(state);
  assert.equal(writes().length, 0, "chưa ghi gì: ngày 'hôm nay' trong khung đã cũ");
  assert.ok(page.calls.filter((call) => call.action === "xem").length > reads, "đã đọc lại hồ sơ");
  assert.match(state.saveError, /Đã sang ngày mới/);
  assert.equal(state.loadedDay, todayIsoVN());
  assert.ok(state.confirm?.preview, "bước xác nhận tính lại hạn khoá theo ngày mới");
  await store.submitConfirmed(state);
  assert.deepEqual([writes().length, writes()[0].action, writes()[0].e], [1, "sua", TODAY]);
});

test("mục 2: qua đêm mà đợt đã tự hết ⇒ bỏ bước xác nhận, không ghi", async () => {
  const old = { id: 8, so: 1, s: "2026-12-01", e: "2026-12-15", ngay: 14, cho: false, tt: "Đang" };
  liveServer([{ ...old }]);
  const state = await ready();
  page.answers.xem = () => ({ ngay: "2026-12-15", khoa: [course({ dot: [{ ...old }] })], deXuat: null, guiBai: [] });
  state.loadedDay = "2026-12-13";
  await store.askConfirm(state, "ketThuc", 1, { ...old }, "giả");
  await store.submitConfirmed(state);
  assert.equal(state.confirm, null);
  assert.equal(writes().length, 0);
});

test("mục 2: qua đêm, bấm Chốt ⇒ đọc lại, tính lại, chưa ghi", async () => {
  liveServer();
  const state = await ready();
  state.loadedDay = "2026-12-13";
  await store.submitReservation(state);
  assert.equal(writes().length, 0);
  assert.match(state.saveError, /Đã sang ngày mới/);
  assert.equal(state.preview, null, "xem trước cũ bỏ đi, khung hỏi lại web");
});

test("mục 3: học viên xin số ngày mới, form chưa ai sửa ⇒ điền lại; đã sửa thì giữ", async () => {
  const ask = (soNgay) => (page.answers.xem = () => ({ ngay: TODAY, khoa: [course()], deXuat: { khoa: 1, soNgay, cau: `em xin ${soNgay} ngày`, t: "HV", gvDaBao: false }, guiBai: [] }));
  ask(14);
  const conversation = `111_${++nextConversation}`;
  page.open = appState.activeConvId = conversation;
  await store.loadReservation(conversation);
  const state = store.getReservationState(conversation);
  assert.equal(state.form.days, "14");
  ask(30);
  await store.loadReservation(conversation, { force: true });
  assert.equal(state.form.days, "30", "form chưa ai sửa ⇒ theo lời xin mới");
  state.form = form.updateForm(state.form, "days", "20");
  state.touched = true;
  ask(45);
  await store.loadReservation(conversation, { force: true });
  assert.equal(state.form.days, "20", "người đã gõ ⇒ không đè");
});

test("mục 4: khung vẽ lại khi ô ngày đang có '5/1' ⇒ rời ô vẫn đọc ngày (Chrome không báo 'đã đổi')", () => {
  const input = fakeInput("resvEnd", "5/1");
  appState.root = fakeRoot({ "#resvEnd": input, '[data-date-open="resvEnd"]': { dataset: {} } });
  const seen = [];
  bindDateField("resvEnd", (iso) => seen.push(iso));
  input.onblur(); // rời ô, không có sự kiện change
  assert.equal(seen.length, 1);
  assert.match(seen[0], /^\d{4}-01-05$/);
  assert.match(input.value, /^05\/01\/\d{4}$/);
  input.onblur(); // rời ô lần nữa: không đọc lại
  assert.equal(seen.length, 1);
  appState.root = null;
});

test("mục 12: đang gõ '20/12' mà khung vẽ lại ⇒ ô giữ nguyên chữ đang gõ, không tự thêm năm", () => {
  const typing = fakeInput("resvEnd", "20/12");
  appState.root = fakeRoot({ active: typing });
  const iso = `${todayIsoVN().slice(0, 4)}-12-20`;
  assert.match(renderDateField({ id: "resvEnd", value: iso }), /value="20\/12"/);
  appState.root = fakeRoot({});
  assert.match(renderDateField({ id: "resvEnd", value: iso }), /value="20\/12\/\d{4}"/, "không gõ nữa thì ghi đủ");
  appState.root = null;
});

test("mục 5: GV đã gõ hay bấm trong khối Bảo lưu ⇒ máy đoán khác đi, khối vẫn mở", async () => {
  const state = await ready();
  const handlers = {};
  const section = { classList: { contains: (name) => name === "is-open" }, addEventListener: (type, fn) => (handlers[type] = fn), scrollIntoView() {} };
  appState.root = fakeRoot({ ".resv": section });
  assert.match(panel.renderReservationPanel({ suggested: true }), /aria-expanded="true"/);
  panel.bindReservationPanel();
  handlers.input({ target: { id: "resvDays" } });
  assert.equal(state.open, true);
  assert.match(panel.renderReservationPanel({ suggested: false }), /aria-expanded="true"/, "máy đoán không còn là bảo lưu, khối vẫn mở");
  appState.root = null;
});

test("mục 6 + 7: Hoàn tác lỗi ⇒ câu lỗi hiện trên khung, bấm lại được; lỗi 'Điền câu hỏi' hiện cả khi khoá bị chặn hay chưa chọn khoá", async () => {
  liveServer();
  page.answers.huy = { loi: "Web Hồ sơ không huỷ được (giả)" };
  const state = await ready();
  await store.submitReservation(state);
  await store.undoLastChange(state);
  let html = panel.renderReservationPanel({});
  assert.match(html, /Web Hồ sơ không huỷ được \(giả\)/);
  assert.match(html, /resvUndoBtn/, "bấm lại được trong 10 giây");
  // khoá bị chặn
  page.answers.xem = () => ({ ngay: TODAY, khoa: [course({ chan: "Khoá đã hết hạn. Không bảo lưu được." })], deXuat: null, guiBai: [] });
  const blocked = await ready();
  blocked.open = true;
  blocked.saveError = "Ô soạn đang có chữ.";
  html = panel.renderReservationPanel({});
  assert.match(html, /Khoá đã hết hạn/);
  assert.match(html, /Ô soạn đang có chữ\./);
  // chưa chọn khoá (hai người trong một hội thoại)
  page.answers.xem = () => ({ ngay: TODAY, khoa: [course(), course({ id: 2, sid: 12, ma: "A99002" })], deXuat: null, guiBai: [] });
  const choose = await ready();
  choose.open = true;
  choose.saveError = "Ô soạn đang có chữ.";
  assert.match(panel.renderReservationPanel({}), /Chọn khoá:[\s\S]*Ô soạn đang có chữ\./);
});

test("mục 8: câu báo chưa điền được và việc gắn tag tay ⇒ sửa ô khác vẫn còn, tới khi bấm 'Đã xong'", async () => {
  liveServer();
  page.answers.chot = (b) => ({ ok: true, dot: 71, cho: false, ngay: 14, hetMoi: "15/02/2027", tag: "dinhGan" });
  const state = await ready();
  page.box.value = "chữ đang soạn dở"; // ô soạn có chữ ⇒ câu báo không điền được
  await store.submitReservation(state);
  assert.equal(state.done.filled, false);
  store.startAnotherPeriod(state); // bấm "Bảo lưu thêm đợt" (như sửa ô, chip khoá, ↻)
  assert.equal(state.done, null);
  let html = panel.renderReservationPanel({});
  assert.match(html, /thầy bảo lưu cho mình/, "câu báo chưa gửi vẫn còn");
  assert.match(html, /Gắn tag Bảo lưu tay\./);
  assert.match(html, /data-resv-todo-done="0">Đã xong/);
  store.dropTodo(state, 0);
  html = panel.renderReservationPanel({});
  assert.doesNotMatch(html, /Gắn tag Bảo lưu tay|data-resv-todo/);
  page.box.value = "";
});

test("mục 8: hoàn tác xong rồi gõ lại ngày ⇒ lời dặn 'Nếu đã gửi thì nhắn lại' không mất", async () => {
  liveServer();
  const state = await ready();
  await store.submitReservation(state);
  page.box.value = "câu đã sửa";
  await store.undoLastChange(state);
  assert.equal(state.done.maybeSent, true);
  store.setAsideDone(state); // lần gõ đầu tiên vào form
  assert.match(panel.renderReservationPanel({}), /Nếu đã gửi thì nhắn lại cho học viên/);
  page.box.value = "";
});

test("mục 9: gõ lý do lúc vượt hạn, rồi rút ngắn ngày ⇒ lý do không gửi kèm đợt thường", async () => {
  liveServer();
  const state = await ready();
  state.form.reason = "lý do vượt hạn cũ";
  await store.submitReservation(state);
  assert.equal(writes()[0].lyDo, "");
});

test("mục 10: bấm ↻ đúng lúc đang đọc hồ sơ ⇒ đọc thêm một lần, không đợi 10 phút", async () => {
  const state = await ready();
  page.delay = 5;
  const before = page.calls.filter((call) => call.action === "xem").length;
  const first = store.loadReservation(state.conv, { force: true });
  const second = store.loadReservation(state.conv, { force: true });
  await Promise.all([first, second]);
  assert.equal(page.calls.filter((call) => call.action === "xem").length - before, 2);
  page.delay = 0;
});

test("mục 11: hoàn tác xong mà đọc lại hồ sơ lỗi ⇒ vẫn còn form với ngày đã gõ", async () => {
  liveServer();
  const state = await ready();
  await store.submitReservation(state);
  page.answers.xem = { loi: "mất mạng (giả)" };
  await store.undoLastChange(state);
  assert.equal(state.form?.end, "2026-12-28");
  assert.match(panel.renderReservationPanel({}), /resvSubmitBtn/);
});

test("mục 13: nút Chốt mờ thì nói vì sao", async () => {
  const state = await ready();
  state.open = true;
  state.form = form.updateForm(state.form, "days", "400");
  assert.match(panel.renderReservationPanel({}), /id="resvSubmitWhy">Số ngày từ 1 đến 365\./);
  state.form = form.updateForm(state.form, "start", "");
  assert.match(panel.renderReservationPanel({}), /id="resvSubmitWhy">Chưa có ngày Nghỉ từ\./);
});

test("mục 14: đang ở bước xác nhận, bấm ▾ thì khối gập thật (mũi tên khớp)", async () => {
  const old = { id: 7, so: 1, s: "2026-12-05", e: "2026-12-30", ngay: 25, cho: false, tt: "Đang" };
  liveServer([{ ...old }]);
  const state = await ready();
  await store.askConfirm(state, "huy", 1, { ...old }, "giả");
  assert.match(panel.renderReservationPanel({ quiet: true }), /aria-expanded="true"[\s\S]*Học viên đã đồng ý\?/);
  state.open = false;
  const html = panel.renderReservationPanel({ quiet: true });
  assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(html, /Học viên đã đồng ý\?/);
});

test("mục 16: người khác đăng nhập trên cùng Chrome ⇒ không thấy form gõ dở của người trước", async () => {
  appState.user = { id: 1, ten: "Người A" };
  const conversation = `111_${++nextConversation}`;
  const state = store.getReservationState(conversation);
  state.form = { reason: "chữ của A" };
  appState.user = { id: 2, ten: "Người B" };
  assert.notEqual(store.getReservationState(conversation).form?.reason, "chữ của A");
  appState.user = null;
});

// 15/12 Uỷ ban đợt 2 mục 15: one course choice for the card and the Bảo lưu block.
test("choosing a course on the student card also chooses it in the Bảo lưu block, never under typed dates", async () => {
  const two = () => ({ ngay: TODAY, khoa: [course(), course({ id: 2, ma: "A99002" })], deXuat: null, guiBai: [] });
  page.answers.xem = two;
  const conversation = `111_${++nextConversation}`;
  page.open = conversation;
  appState.activeConvId = conversation;
  await store.loadReservation(conversation);
  const state = store.getReservationState(conversation);
  assert.equal(store.getCourse(state), null, "two courses: no guess");
  store.followCardCourse(conversation, "A99002");
  assert.equal(store.getCourse(state).id, 2);
  state.touched = true;
  store.followCardCourse(conversation, "A99001");
  assert.equal(store.getCourse(state).id, 2, "dates being typed are not thrown away");
});

// ---- 15/12 Uỷ ban đợt 4 mục 7: the outcome of an over-limit period is shown to the GV.
test("over 90 days: pending says 'chờ Quản lý duyệt', approved says who, a refusal stays with its reason until 'Đã báo học viên'", async () => {
  const reject = { k: "1|2027-01-01|2027-05-01|2026-12-14", s: "2027-01-01", e: "2027-05-01", ngay: 120, boi: "QL giả", luc: "2026-12-14", lyDo: "Quá dài", gui: "GV giả", da: null };
  page.answers.xem = () => ({
    ngay: TODAY,
    khoa: [course({ dot: [
      { id: 7, so: 1, s: "2026-12-20", e: "2027-04-20", ngay: 121, cho: true, tt: "Chờ duyệt", gui: "2026-12-14" },
      { id: 8, so: 2, s: "2026-06-01", e: "2026-09-01", ngay: 92, cho: false, tt: "Đã xong", duyetBoi: "QL giả", duyetNgay: "2026-05-30" },
    ], tuChoi: [reject] })],
    deXuat: null, guiBai: [],
  });
  page.answers.daBaoHocVien = { ok: true };
  const conversation = `111_${++nextConversation}`;
  page.open = conversation; appState.activeConvId = conversation;
  appState.user = { ten: "GV giả", id: "g", vai: "gv", tenVai: "GV" };
  await store.loadReservation(conversation);
  const state = store.getReservationState(conversation);
  const { renderReservationPanel } = await import("../extension/content/reservation/reservation-panel.js");
  state.open = false;
  const collapsed = renderReservationPanel({});
  // 20/12 thầy chốt (điểm 4): ngày Học lại là ngày học đầu tiên ⇒ "đến hết" ngày trước đó.
  assert.match(collapsed, /Quản lý QL giả từ chối đợt từ 01\/01\/2027 đến hết 30\/04\/2027 \(120 ngày\): Quá dài/, "seen even when collapsed");
  assert.match(collapsed, /data-resv-told/);
  state.open = true; state.addingPeriod = false;
  const open = renderReservationPanel({});
  assert.match(open, /chờ Quản lý duyệt · gửi 14\/12/);
  await store.markStudentTold(state, reject.k);
  assert.deepEqual(page.calls.at(-1), { action: "daBaoHocVien", conv: conversation, khoa: 1, k: reject.k, phien: "fake" });
  state.open = false;
  assert.doesNotMatch(renderReservationPanel({}), /từ chối/, "once told, the collapsed block is quiet again");
  state.open = true;
  assert.match(renderReservationPanel({}), /bị từ chối, GV giả đã báo học viên/);
});

test("refusal mark fails on the server ⇒ the notice comes back with the reason why", async () => {
  const reject = { k: "1|2027-01-01|2027-05-01|2026-12-14", s: "2027-01-01", e: "2027-05-01", ngay: 120, boi: "QL giả", luc: "2026-12-14", lyDo: "", gui: "", da: null };
  page.answers.xem = () => ({ ngay: TODAY, khoa: [course({ tuChoi: [reject] })], deXuat: null, guiBai: [] });
  page.answers.daBaoHocVien = { loi: "Khoá này không phải của hội thoại đang mở. Chưa lưu gì. Bấm Tải lại." };
  const conversation = `111_${++nextConversation}`;
  page.open = conversation; appState.activeConvId = conversation;
  await store.loadReservation(conversation);
  const state = store.getReservationState(conversation);
  await store.markStudentTold(state, reject.k);
  assert.equal(state.data.khoa[0].tuChoi[0].da, null);
  assert.match(state.saveError, /không phải của hội thoại/);
});

test("approved over-limit period says which manager approved it and when", async () => {
  page.answers.xem = () => ({ ngay: TODAY, khoa: [course({ dot: [{ id: 9, so: 1, s: "2026-12-10", e: "2027-04-10", ngay: 121, cho: false, tt: "Đang bảo lưu", duyetBoi: "QL giả", duyetNgay: "2026-12-09" }] })], deXuat: null, guiBai: [] });
  const conversation = `111_${++nextConversation}`;
  page.open = conversation; appState.activeConvId = conversation;
  await store.loadReservation(conversation);
  store.getReservationState(conversation).open = true;
  const { renderReservationPanel } = await import("../extension/content/reservation/reservation-panel.js");
  assert.match(renderReservationPanel({}), /đang bảo lưu · Quản lý QL giả duyệt 09\/12/);
});

// 15/12 thầy, mục 7: "GV nhắn nhé" — after a manager approves, the GV tells the student with the web's sentence.
test("approved over-limit period: notice with the web sentence to fill, 'Đã báo học viên' shared, then quiet", atToday(async () => {
  const bao = { k: "1|2026-12-20|2027-04-20|2026-12-13|duyet", da: null };
  const approved = { id: 9, so: 1, s: "2026-12-20", e: "2027-04-20", ngay: 121, cho: false, tt: "Sắp bảo lưu", duyetBoi: "QL giả", duyetNgay: "2026-12-13", bao };
  const old = { id: 5, so: 2, s: "2026-06-01", e: "2026-09-01", ngay: 92, cho: false, tt: "Đã xong", duyetBoi: "QL giả", duyetNgay: "2026-05-30", bao: { k: "1|2026-06-01|2026-09-01|2026-05-30|duyet", da: null } };
  page.answers.xem = () => ({ ngay: TODAY, khoa: [course({ het: "2027-06-01", dot: [approved, old] })], deXuat: null, guiBai: [] });
  page.answers.daBaoHocVien = { ok: true };
  const conversation = `111_${++nextConversation}`;
  page.open = conversation; appState.activeConvId = conversation;
  appState.user = { ten: "GV giả", id: "g", vai: "gv", tenVai: "GV" };
  await store.loadReservation(conversation);
  const state = store.getReservationState(conversation);
  const panel = await import("../extension/content/reservation/reservation-panel.js");
  state.open = false;
  const html = panel.renderReservationPanel({});
  // 20/12 thầy chốt (điểm 4): "từ … đến hết …, học lại từ …".
  assert.match(html, /Quản lý QL giả đã duyệt đợt từ 20\/12 đến hết 19\/04\/2027, học lại từ 20\/04\/2027/, "seen even when collapsed");
  assert.equal(html.match(/data-resv-told/g).length, 1, "an approval older than 30 days is not brought up again");
  assert.match(html, /data-resv-okfill/);
  const message = panel.buildApprovedMessage(state, state.data.khoa[0], state.data.khoa[0].dot[0]);
  assert.match(message, /^thầy bảo lưu cho mình từ ngày 20\/12 đến hết ngày 19\/04(\/2027)? nha, ngày 20\/04(\/2027)? mình học lại nè\nkhoá học của mình sẽ kéo dài tới ngày 01\/06\/2027 nhé\n\nthầy hẹn gặp lại chị sau đợt bảo lưu nhé \^\^$/);
  await store.markStudentTold(state, bao.k);
  assert.deepEqual(page.calls.at(-1), { action: "daBaoHocVien", conv: conversation, khoa: 1, k: bao.k, phien: "fake" });
  assert.doesNotMatch(panel.renderReservationPanel({}), /đã duyệt đợt/, "told ⇒ no more notice");
  state.open = true; state.addingPeriod = false;
  assert.match(panel.renderReservationPanel({}), /Quản lý QL giả duyệt 13\/12 · GV giả đã báo học viên/);
  assert.equal(page.box.value, "", "nothing written to Pancake without a press");
}));

// 20/12 thầy chốt "số 2" (điểm 4): end_on là NGÀY HỌC LẠI. Bảo lưu 7 ngày từ 15/12 ⇒ nghỉ hết 21/12, học lại 22/12.
// Chữ GV đọc trong khung ghi "từ 15/12 đến hết 21/12", không còn "15/12–22/12". Câu gửi khách chờ thầy chốt câu, chưa đổi.
test("điểm 4: danh sách đợt, dòng đọc lại, bước xác nhận, lời báo gửi bài, form sửa đều ghi 'từ … đến hết (Học lại − 1)'", atToday(async () => {
  const dot = { id: 7, so: 1, s: "2026-12-15", e: "2026-12-22", ngay: 7, cho: false, tt: "Sắp bảo lưu" };
  liveServer([{ ...dot }]);
  const state = await ready("7");
  state.open = true; state.addingPeriod = false;
  let html = panel.renderReservationPanel({});
  assert.match(html, /Đợt 1: <b>từ 15\/12 đến hết 21\/12<\/b>/);
  assert.doesNotMatch(html, /\d\d\/\d\d–\d\d\/\d\d/, "không còn kiểu 15/12–22/12");
  state.addingPeriod = true;
  html = panel.renderReservationPanel({});
  assert.match(html, /<div>Nghỉ từ 14\/12 đến hết 20\/12, học lại từ 21\/12 · 14 ngày<\/div>/, "dòng đọc lại trước khi chốt (form 7 ngày, máy chủ giả trả 14)");
  await store.askConfirm(state, "huy", 1, { ...dot }, "giả");
  assert.match(panel.renderReservationPanel({}), /Huỷ đợt từ 15\/12 đến hết 21\/12\. Học viên đã đồng ý\?/);
  state.confirm = null;
  state.data.guiBai = [{ k: "g1", s: dot.s, e: dot.e, gui: "2026-12-16", sau: 1, huy: true }];
  assert.match(panel.renderReservationPanel({}), /Đang bảo lưu từ 15\/12 đến hết 21\/12 mà đã gửi bài 16\/12/);
  state.data.guiBai = [{ ...state.data.guiBai[0], giu: true }];
  assert.match(panel.renderReservationPanel({}), /Giữ đợt bảo lưu từ 15\/12 đến hết 21\/12\./);
  state.data.guiBai = [];
  state.editing = { ...dot, courseId: 1 };
  assert.match(panel.renderReservationPanel({}), /<b>Sửa đợt từ 15\/12 đến hết 21\/12<\/b>/);
  state.editing = null;
  // đợt 1 ngày: nghỉ đúng một ngày
  state.data.khoa[0].dot = [{ ...dot, e: "2026-12-16", ngay: 1 }];
  assert.match(panel.renderReservationPanel({}), /Đợt 1: <b>từ 15\/12 đến hết 15\/12<\/b>/);
  // câu gửi khách: thầy chốt "Đổi câu mới" (20/12), xem bài kế
  assert.match(form.buildReservationMessage({ start: "2026-12-15", end: "2026-12-22", courseEnd: "", pronoun: "chị", serious: false }), /từ ngày 15\/12 đến hết ngày 21\/12 nha, ngày 22\/12 mình học lại nè/);
}));

// 20/12 thầy chốt nguyên văn "Đổi câu mới" (BÍ THƯ chuyển ~14:15): chỉ đổi dòng ngày; dd/mm, khác năm đủ năm; đợt 1 ngày "ngày X".
// Hạn khoá, hẹn gặp lại, "^^", lời mở, xưng hô giữ nguyên từng chữ. Câu nháp hỏi huỷ chưa đổi.
test("câu gửi khách mới: thường, tang/bệnh, 1 ngày, khác năm, lời mở; các dòng khác giữ nguyên", atToday(() => {
  const y = Number(TODAY.slice(0, 4)) + 1; // năm sau so với hôm nay ⇒ phải ghi đủ năm
  const msg = (extra) => form.buildReservationMessage({ courseEnd: "15/02/2027", pronoun: "chị", ...extra });
  assert.equal(msg({ start: "2026-12-01", end: "2026-12-08" }),
    "thầy bảo lưu cho mình từ ngày 01/12 đến hết ngày 07/12 nha, ngày 08/12 mình học lại nè\nkhoá học của mình sẽ kéo dài tới ngày 15/02/2027 nhé\n\nthầy hẹn gặp lại chị sau đợt bảo lưu nhé ^^");
  assert.equal(msg({ start: "2026-12-31", end: `${y}-01-01` }).split("\n")[0], `thầy bảo lưu cho mình ngày 31/12 nha, ngày 01/01/${y} mình học lại nè`, "1 ngày, sang năm");
  assert.equal(msg({ start: "2026-12-25", end: `${y}-01-15` }).split("\n")[0], `thầy bảo lưu cho mình từ ngày 25/12 đến hết ngày 14/01/${y} nha, ngày 15/01/${y} mình học lại nè`);
  assert.equal(msg({ start: "2026-12-01", end: "2026-12-08", serious: "benh" }),
    "mình cứ yên tâm nghỉ ngơi, thầy bảo lưu cho mình từ ngày 01/12 đến hết ngày 07/12 rồi chị nhé\nkhoá học của mình sẽ kéo dài tới ngày 15/02/2027");
  assert.equal(msg({ start: "2026-12-01", end: "2026-12-02", serious: "tang", pronoun: "" }).split("\n")[0], "mình cứ yên tâm lo việc gia đình, thầy bảo lưu cho mình ngày 01/12 rồi nhé");
  assert.match(msg({ start: "2026-12-01", end: "2026-12-08", reason: "thi", pronoun: "em" }), /^ráng thi cử nhe em, xong lại quay lại với cây đàn nè\nchúc em thi tốt nè\n\nthầy bảo lưu cho mình từ ngày 01\/12 đến hết ngày 07\/12 nha, ngày 08\/12 mình học lại nè\n/);
  assert.doesNotMatch(msg({ start: "2026-12-01", end: "2026-12-08" }), /ngày kết thúc|  |undefined/);
  // câu nháp hỏi huỷ chưa có câu thầy duyệt ⇒ giữ nguyên
  assert.equal(form.buildHomeworkQuestion({ huy: true, s: "2026-12-01", e: "2026-12-08" }, "chị"), "thầy nhận được bài của chị rồi nè ^^\nchị có muốn huỷ đợt bảo lưu 01/12–08/12 để học tiếp luôn không?");
}));
