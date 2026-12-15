// 15/12 thầy: tab Checklist beside Bối cảnh and Soạn trả lời. Fake rows only.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

import { appState } from "../extension/content/shared/app-state.js";
import { checklist } from "../extension/content/checklist/checklist-store.js";
import * as view from "../extension/content/checklist/checklist-view.js";

const now = Date.now();
const row = (extra = {}) => ({ conv: "111_1", ten: "HV giả", ma: "A99001", loai: "Sửa bài", nhom: "ton", tu: now - 7 * 3600e3, han: now + 20 * 60e3, hoi: false, ghi: "", ...extra });
const tabs = (html) => [...html.matchAll(/data-tab="(\w+)"/g)].map((match) => match[1]);

beforeEach(() => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" }, activeConvId: "111_1", viewAs: null });
  Object.assign(checklist, { exit: null, answer: null, ask: null, msg: "", error: "", busy: false, data: { thu: false, dung: null, cu: false, loi: null, moi: null, ca: { id: "G1", ten: "GV giả", tu: now, den: now + 3 * 3600e3, dich: 18, wu: 2.3 }, giu: [row()], ke: [row({ conv: "111_2" })], xong: [{ conv: "111_3", ten: "Xong", ma: null, loai: "Giải đáp", luc: now }] } });
});

test("no checklist for this person: the panel keeps its two tabs, nothing before a card is read", () => {
  checklist.data = { an: true };
  assert.deepEqual(tabs(view.renderTeacherTabs(true, "ctx")), ["ctx", "draft"]);
  assert.equal(view.renderTeacherTabs(false, "ctx"), "");
  assert.equal(view.renderHolderNotice(), "");
});

test("with a checklist: three tabs in thầy's order, counted", () => {
  const html = view.renderTeacherTabs(false, "list");
  assert.deepEqual(tabs(html), ["list", "ctx", "draft"]);
  assert.match(html, /Checklist · 1/);
});

test("only rows in hand can be passed on; the tick itself is not a button", () => {
  const html = view.renderChecklist();
  assert.deepEqual([...html.matchAll(/data-exit="([^"]+)"/g)].map((match) => match[1]), ["111_1"]);
  assert.ok(!/<(button|input)[^>]*cl-box/.test(html));
  assert.match(html, /2,3 \/ 18 WU/);
});

test("text typed by people is escaped", () => {
  checklist.data.giu = [row({ ten: "<img src=x>", ghi: "Sales nhờ: <b>gấp</b>" })];
  assert.ok(!/<img|<b>gấp/.test(view.renderChecklist()));
});

test("another GV is on the open conversation ⇒ notice; my own or a trial run ⇒ none", () => {
  checklist.data.moi = { tt: "giu", id: "G2", ten: "GV khác", han: now };
  assert.match(view.renderHolderNotice(), /GV khác<\/b> đang giữ ca này/);
  checklist.data.thu = true;
  assert.equal(view.renderHolderNotice(), "");
  Object.assign(checklist.data, { thu: false, moi: { tt: "giu", id: "G1", ten: "GV giả", han: now } });
  assert.equal(view.renderHolderNotice(), "");
});

// 15/12 thầy: countdown like the bot, rows moved to someone else are shown, Sales has a one-press level-check button.
test("countdown: a running clock mm:ss (h:mm:ss past an hour), then quá hạn + how long", () => {
  assert.equal(view.formatLeft(now + 27 * 60e3 + 41e3, now), "27:41");
  assert.equal(view.formatLeft(now + 4 * 60e3 + 5e3, now), "04:05");
  assert.equal(view.formatLeft(now + 3600e3 + 2 * 60e3 + 3e3, now), "1:02:03");
  assert.equal(view.formatLeft(now - 1, now), "quá hạn 00:00");
  assert.equal(view.formatLeft(now - 135e3, now), "quá hạn 02:15");
  assert.match(view.renderChecklist(), /data-han="\d+"/);
});

test("a row past its deadline went to someone else: the old GV sees to whom", () => {
  checklist.data.chuyenDi = [{ conv: "111_9", ten: "HV quá hạn", ma: null, loai: "Sửa bài", luc: now, den: "GV khác" }, { conv: "111_8", ten: "HV chờ", ma: null, loai: "Giải đáp", luc: now, den: null }];
  const html = view.renderChecklist();
  assert.match(html, /Đã chuyển · 2/); assert.match(html, /Sửa bài · quá hạn · GV khác/); assert.match(html, /quá hạn · chờ người nhận/);
  checklist.data.ca.tre = 22;
  assert.match(view.renderChecklist(), /Vào ca trễ 22 phút/);
});

test("Sales: one button sends a level check; once asked it says so instead", () => {
  Object.assign(appState, { user: { id: "S", ten: "Sales giả", vai: "sales" } });
  checklist.data = { thu: false, moi: null, chuyen: [] };
  assert.match(view.renderAskGv(), /id="checkNow"[^>]*>Request Check trình độ/);
  const at = (h, m) => Date.UTC(2026, 11, 15, h - 7, m);
  checklist.data.moi = { conv: "111_1", tt: "giu", ten: "Đức Giả", han: at(15, 21), nhoCheck: true, nho: { ai: "Sales 1", luc: at(14, 51), viec: "check" }, coRut: true };
  Object.assign(appState, { activeConvId: "111_1" });
  const html = view.renderAskGv();
  assert.doesNotMatch(html, /checkNow/);
  assert.match(html, /Sales 1 yêu cầu check trình độ lúc 14:51 · đã giao cho <b>Đức Giả<\/b> · hạn 15:21/); assert.match(html, /id="askUndo"[^>]*>Hoàn tác/);
  checklist.data.moi = { conv: "111_1", tt: "cho", nhoCheck: true, nho: { ai: "Sales 1", luc: at(14, 51), viec: "check" }, coRut: false, ly: "trong ca chưa có GV được check trình độ" };
  const waiting = view.renderAskGv();
  assert.match(waiting, /chờ GV nhận: trong ca chưa có GV được check trình độ/); assert.doesNotMatch(waiting, /askUndo/, "người khác nhờ: không có nút hoàn tác");
});

test("GV: a request taken back leaves the list with who took it back; overdue with nobody else says so; a manager can take a request back", () => {
  checklist.data.rut = [{ conv: "111_9", ten: "Khách rút", loai: "Check trình độ", luc: now, ai: "Sales 1" }];
  checklist.data.giu = [row({ qua: true, han: now - 60e3, nho: { ai: "Sales 1", luc: now, viec: "gap" }, ghi: "Sales 1 yêu cầu lúc 14:51" })];
  const html = view.renderChecklist();
  assert.match(html, /Đã rút yêu cầu · 1/); assert.match(html, /Khách rút<\/b><span>Check trình độ · Sales 1<\/span>/);
  assert.match(html, /Sales 1 yêu cầu lúc 14:51/); assert.match(html, /title="Quá hạn, chưa có người khác trong ca">quá hạn 01:00</);
  assert.equal((html.match(/quá hạn/g) || []).length, 1, "dòng ca chỉ còn một chữ quá hạn (cột giờ)");
  Object.assign(appState, { user: { id: "Q", ten: "QL giả", vai: "ql" } }); checklist.exit = { conv: "111_1", kind: null, note: "" };
  assert.match(view.renderChecklist(), /data-undo="111_1"[^>]*>Rút yêu cầu của Sales 1/);
});

test("CSKH keeps the earlier Nhờ GV form, no Request Check button (thầy asked it for Sales)", () => {
  Object.assign(appState, { user: { id: "C", ten: "CSKH giả", vai: "cskh" } });
  checklist.data = { thu: false, moi: null, chuyen: [] };
  const html = view.renderAskGv();
  assert.doesNotMatch(html, /checkNow/); assert.match(html, /id="askOpen">Gửi yêu cầu</);
  checklist.ask = { conv: "111_1", kind: null, note: "" };
  assert.match(view.renderAskGv(), /data-ask-kind="check"/);
});

test("15/12 one list on every page: a row of another page is marked, not opened here, and has a new-tab button", () => {
  checklist.data.trangId = { NHO: "222", ZALO: "pzl_9" };
  checklist.data.giu = [row(), row({ conv: "222_5", trang: "NHO", link: "https://pancake.vn/222?c_id=222_5", ten: "Khách nhỏ" }), row({ conv: "pzl_u_9_1", trang: "ZALO", link: "https://pancake.vn/pzl_9?c_id=pzl_u_9_1", ten: "Khách Zalo" })];
  Object.assign(appState, { activeConvId: "111_1" });
  const html = view.renderChecklist();
  assert.equal(view.currentPage(), "LON");
  assert.match(html, /data-open-task="111_1"/);
  assert.doesNotMatch(html, /data-open-task="222_5"/); assert.doesNotMatch(html, /data-open-task="pzl_u_9_1"/);
  assert.match(html, /class="is-page">Page nhỏ</); assert.match(html, /class="is-page">Zalo</);
  assert.match(html, /data-open-away="222_5"[^>]*>Mở Page nhỏ ↗/); assert.match(html, /data-open-away="pzl_u_9_1"[^>]*>Mở Zalo ↗/);
  assert.equal((html.match(/is-away/g) || []).length, 2);
  Object.assign(appState, { activeConvId: "222_7" }); // standing on Page nhỏ now: the Page lớn row becomes the one to open elsewhere
  const there = view.renderChecklist();
  assert.equal(view.currentPage(), "NHO");
  assert.match(there, /data-open-task="222_5"/); assert.doesNotMatch(there, /data-open-task="111_1"/); assert.match(there, /class="is-page">Page lớn</);
});

test("Sales on a personal Zalo chat: the ask block works on that chat (activeConvId stays empty there)", () => {
  Object.assign(appState, { user: { id: "S", ten: "Sales giả", vai: "sales" }, activeConvId: null, zaloConvId: "pzl_u_9_1" });
  checklist.data = { thu: false, moi: null, chuyen: [] };
  assert.match(view.renderAskGv(), /id="checkNow"/);
  Object.assign(appState, { zaloConvId: null });
});

test("Uỷ ban 15/12: Kế tiếp ngay dưới Đang giữ; nút Hỏi ý giữ đủ 'vẫn giữ ca' (bản 2); số ca đang đọc vào dòng gợi ý", () => {
  Object.assign(appState, { user: { id: "G", ten: "GV giả", vai: "gv" } });
  checklist.data = { ...checklist.data, rut: [{ conv: "111_9", ten: "Khách rút", loai: "Check trình độ", luc: now, ai: "Sales 1" }], giu: [row()], ke: [row({ conv: "111_5", ten: "HV kế" })], xong: [] };
  const html = view.renderChecklist();
  assert.ok(html.indexOf("Đang giữ") < html.indexOf("Kế tiếp") && html.indexOf("Kế tiếp") < html.indexOf("Đã rút yêu cầu"));
  checklist.exit = { conv: "111_1", kind: null, note: "" };
  assert.match(view.renderChecklist(), /data-exit-kind="hoi" aria-pressed="false">Hỏi ý, vẫn giữ ca</);
  checklist.exit = null;
  Object.assign(appState, { user: { id: "Q", ten: "QL giả", vai: "ql" } }); Object.assign(checklist.data, { gvs: [{ id: "G", ten: "GV giả" }], cho: 4, doc: 3 });
  const ql = view.renderChecklist();
  assert.match(ql, /title="3 ca đang đọc">4 ca chờ giao</); assert.doesNotMatch(ql, /· 3 ca đang đọc/);
});

test("Uỷ ban bản 2: lời nhắc tự rà trước khi gửi nằm trên mặt khung, không chỉ ở dòng rê chuột", async () => {
  const { renderValidationReport } = await import("../extension/content/drafting/validator.js");
  const html = renderValidationReport([[true, "a"], [false, "b"]]);
  assert.match(html, /<span class="muted">Tự rà cảm xúc, bệnh – thuốc trước khi gửi\.<\/span>$/);
  assert.doesNotMatch(html, /title="[^"]*Tự rà/);
});

test("15/12 thầy: đồng hồ chạy từng giây chỉ đổi chữ trong ô; dưới 5 phút có màu cam; khung ẩn thì không đếm", () => {
  const span = (han, shown = true) => {
    const cls = new Set();
    return { dataset: { han: String(han) }, textContent: "x", sets: 0, getClientRects: () => (shown ? [1] : []),
      classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), has: (c) => cls.has(c) } };
  };
  const a = span(now + 27 * 60e3 + 41e3), b = span(now + 4 * 60e3), c = span(now + 60e3, false);
  view.tickClocks([a, b, c], now);
  assert.deepEqual([a.textContent, b.textContent, c.textContent], ["27:41", "04:00", "x"]);
  assert.deepEqual([a.classList.has("is-urgent"), b.classList.has("is-urgent")], [false, true]);
  view.tickClocks([a], now + 1000); assert.equal(a.textContent, "27:40");
  const html = view.renderChecklist();
  assert.match(html, /class="cl-time[^"]*" style="font-variant-numeric:tabular-nums" data-han="\d+"/);
});

test("15/12 thầy: chữ \"nhờ\" đổi hết thành \"yêu cầu\" ở mọi chỗ Checklist và khối yêu cầu GV hiện ra", () => {
  const at = Date.now();
  const strip = (html) => html.replace(/<[^>]*>/g, " ");
  const seen = [];
  for (const vai of ["gv", "ql", "sales", "cskh"]) {
    Object.assign(appState, { user: { id: "U", ten: "Người giả", vai }, activeConvId: "111_1" });
    checklist.data = { thu: true, dung: { ai: "QL", luc: at }, ca: { id: "U", tu: at, den: at + 3600e3, wu: 1, dich: 10 }, gvs: [{ id: "U", ten: "Người giả" }], cho: 1,
      giu: [row({ nho: { ai: "Sales 1", luc: at, viec: "check" }, ghi: "Sales 1 yêu cầu lúc 14:51" })], ke: [row({ conv: "111_2" })], xong: [],
      rut: [{ conv: "111_9", ten: "Khách", loai: "Check trình độ", luc: at, ai: "Sales 1" }], chuyenDi: [{ conv: "111_8", ten: "K", loai: "Giải đáp", luc: at, den: null }],
      moi: { tt: "cho", nhoCheck: false, nho: { ai: "Sales 1", luc: at, viec: "gap" }, coRut: true, ly: "đang chờ vòng giao sau" } };
    checklist.exit = vai === "ql" ? { conv: "111_1", kind: null, note: "" } : null;
    checklist.ask = vai === "cskh" ? { conv: "111_1", kind: "check", note: "" } : null;
    seen.push(strip(view.renderChecklist()), strip(view.renderAskGv()));
    checklist.ask = null; seen.push(strip(view.renderAskGv()));
  }
  checklist.exit = null;
  assert.doesNotMatch(seen.join(" "), /nhờ/i);
  assert.match(seen.join(" "), /Gửi yêu cầu/); assert.match(seen.join(" "), /Đã rút yêu cầu/);
});

// ---- Uỷ ban đợt 2 (luồng bấm), mỗi ca mô phỏng đúng tình huống
const sent = [];
const fakeChrome = (reply = () => ({ ok: true })) => {
  sent.length = 0;
  globalThis.chrome = {
    storage: { local: { get: async () => ({ phien: "p" }) } },
    runtime: { sendMessage: (m, cb) => { sent.push({ path: m.path, body: m.body }); setTimeout(() => cb(reply(m)), 0); } },
  };
};
const store = await import("../extension/content/checklist/checklist-store.js");
const xemTra = (data) => (m) => (m.path.endsWith("/xem") ? data : { ok: true });

test("đợt 2 · 1: đổi hội thoại thì dòng yêu cầu của khách cũ không hiện; Hoàn tác rút đúng ca nó được vẽ cho", async () => {
  Object.assign(appState, { user: { id: "S", ten: "Sales 1", vai: "sales" }, activeConvId: "111_2" });
  const moiA = { conv: "111_1", tt: "cho", nho: { ai: "Sales 1", luc: now, viec: "gap" }, coRut: true, ly: "đang chờ vòng giao sau" };
  checklist.data = { thu: false, moi: moiA, chuyen: [] };
  const html = view.renderAskGv();
  assert.doesNotMatch(html, /Hoàn tác|Sales 1 yêu cầu/, "đang ở khách B: không có dòng của khách A");
  Object.assign(appState, { activeConvId: "111_1" });
  assert.match(view.renderAskGv(), /id="askUndo" data-conv="111_1"/);
  fakeChrome(xemTra({ thu: false, moi: null, chuyen: [] }));
  Object.assign(appState, { activeConvId: "111_2" }); // khách đổi trước khi bấm
  await store.submitUndo("111_1");
  assert.deepEqual(sent.find((x) => x.path.endsWith("/rut")).body.conv, "111_1");
});

test("đợt 2 · 2: rút xong thì ⋯ đóng; dòng ⋯ / Trả lời không còn thì tự đóng; đổi hội thoại đóng Trả lời", async () => {
  Object.assign(appState, { user: { id: "Q", ten: "QL", vai: "ql" } });
  checklist.exit = { conv: "111_1", kind: null, note: "" };
  fakeChrome(xemTra({ ...checklist.data, giu: [], rut: [{ conv: "111_1", ten: "HV giả", loai: "Sửa bài", luc: now, ai: "QL" }] }));
  await store.submitUndo("111_1");
  assert.equal(checklist.exit, null, "(a) ⋯ đóng sau khi rút");
  checklist.exit = { conv: "111_7", kind: "khong", note: "abc" }; checklist.answer = { conv: "111_8", note: "" };
  store.dropStale({ giu: [row()], chuyen: [] });
  assert.deepEqual([checklist.exit, checklist.answer], [null, null], "(b) dòng đã mất thì phần đang mở tự đóng");
  checklist.answer = { conv: "111_1", note: "" }; store.dropStale({ giu: [], chuyen: [{ conv: "111_1" }] });
  assert.ok(checklist.answer, "dòng còn thì giữ nguyên chữ đang gõ");
});

test("đợt 2 · 3: CSKH gửi yêu cầu không kèm tên thì máy lấy tên hội thoại Pancake, GV không thấy chữ 'Học viên'", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../server/checklist.mjs", import.meta.url), "utf8");
  assert.match(src, /ten: chuoi\(b\.ten, 80\) \|\| chuoi\(doc\(F_DEM, \{\}\)\.hoi\?\.\[b\.conv\]\?\.ten, 80\) \|\| "Học viên"/);
});

test("đợt 2 · 4: đổi hội thoại ngay sau khi mở 'Gửi yêu cầu' thì phiếu đóng ở lần vẽ đầu, bấm gửi không đi sai khách", async () => {
  Object.assign(appState, { user: { id: "C", ten: "CSKH", vai: "cskh" }, activeConvId: "111_2" });
  checklist.data = { thu: false, moi: null, chuyen: [] };
  checklist.ask = { conv: "111_1", kind: "gap", note: "gấp" };
  assert.doesNotMatch(view.renderAskGv(), /askNote/); assert.equal(checklist.ask, null);
  fakeChrome();
  checklist.ask = { conv: "111_1", kind: "gap", note: "gấp" };
  await store.submitAsk("Khách B");
  assert.equal(sent.length, 0, "không gửi gì cho hội thoại cũ");
  checklist.ask = { conv: "111_2", kind: null, note: "" };
  assert.match(view.renderAskGv(), /id="askSend" disabled>Gửi yêu cầu<\/button>.*<p class="muted">Chọn loại yêu cầu<\/p>/, "nút mờ nói vì sao ngay dưới");
});

test("đợt 2 · 5: Quản lý xem một GV vừa hết ca: ô chọn ghi 'X đã hết ca', chọn GV đầu danh sách là đổi được", () => {
  Object.assign(appState, { user: { id: "Q", ten: "QL", vai: "ql" } });
  Object.assign(checklist, { viewGv: "G9", viewGvName: "Giả Chín" });
  Object.assign(checklist.data, { gvs: [{ id: "G1", ten: "GV giả" }], cho: 0, ca: null });
  const html = view.renderChecklist();
  assert.match(html, /<option value="" selected>Giả Chín đã hết ca<\/option><option value="G1">/);
  Object.assign(checklist, { viewGv: null, viewGvName: "" });
});

test("đợt 2 · 6: nạp lại tiện ích khi Pancake đang mở: không kẹt 'đang gửi', báo tải lại trang (F5)", async () => {
  globalThis.chrome = { storage: { local: { get: async () => { throw new Error("Extension context invalidated."); } } }, runtime: {} };
  Object.assign(appState, { user: { id: "S", ten: "Sales 1", vai: "sales" }, activeConvId: "111_1" });
  checklist.data = { thu: false, moi: null, chuyen: [] };
  await store.submitCheck("Khách");
  assert.equal(checklist.busy, false);
  assert.equal(checklist.msg, store.RELOAD); assert.match(view.renderAskGv(), /tải lại trang Pancake \(F5\)/);
});

test("đợt 2 · 9: lý do quá ngắn báo ngay dưới ô; ⋯ mở ở dòng khác trong lúc gửi vẫn mở; bấm đúp 'Mở Page nhỏ' chỉ mở một tab; Quản lý ghi thì hiện tên Quản lý", async () => {
  fakeChrome((m) => (m.path.endsWith("/thoat") ? { loi: "Ghi lý do ngắn" } : checklist.data));
  checklist.exit = { conv: "111_1", kind: "khong", note: "ab" };
  await store.submitExit();
  assert.match(view.renderChecklist(), /<p class="cl-note">Ghi lý do ngắn<\/p>/); assert.equal(checklist.msg, "");
  checklist.data.giu = [row(), row({ conv: "111_5" })];
  fakeChrome(xemTra(checklist.data));
  checklist.exit = { conv: "111_1", kind: "khong", note: "abcd" };
  const p = store.submitExit(); checklist.exit = { conv: "111_5", kind: null, note: "" }; await p;
  assert.equal(checklist.exit?.conv, "111_5");
  let opened = 0; globalThis.window = { open: () => opened++ };
  store.openAway({ conv: "222_1", link: "x" }); store.openAway({ conv: "222_1", link: "x" });
  assert.equal(opened, 1);
  const src = (await import("node:fs")).readFileSync(new URL("../server/checklist.mjs", import.meta.url), "utf8");
  assert.match(src, /const x = \{ ai: ai\.ten, id: v\.giu\.id,/);
});

test("đợt 2 · 8: Quản lý đang mở ô 'Xem checklist của' thì lần vẽ lại theo phút chờ, tối đa một phút", async () => {
  Object.assign(appState, { user: { id: "Q", ten: "QL", vai: "ql" }, root: { activeElement: { tagName: "SELECT" }, querySelector: () => null, querySelectorAll: () => [] } });
  let drawn = 0; const keep = checklist.redraw; checklist.redraw = () => drawn++;
  Object.assign(checklist, { open: true });
  fakeChrome(xemTra({ ...checklist.data, cho: 99 }));
  await store.loadChecklist();
  assert.equal(drawn, 0, "đang chọn GV: không vẽ lại dưới tay");
  appState.root.activeElement = { tagName: "BUTTON" };
  fakeChrome(xemTra({ ...checklist.data, cho: 98 }));
  await store.loadChecklist();
  assert.equal(drawn, 1, "rời ô chọn: vẽ lại ngay");
  checklist.redraw = keep; appState.root = null;
});
