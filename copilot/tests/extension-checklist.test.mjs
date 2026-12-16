// 15/12 thầy: tab Checklist beside Bối cảnh and Soạn trả lời. Fake rows only.
import { beforeEach, mock, test } from "node:test";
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
  // Uỷ ban 16/12: ca xa nhiều ngày ghi "16 ngày 17:25:20", không "401:25:20"; dưới 24 tiếng giữ như cũ
  assert.equal(view.formatLeft(now + (401 * 3600 + 25 * 60 + 20) * 1e3, now), "16 ngày 17:25:20");
  assert.equal(view.formatLeft(now + (24 * 3600 + 5) * 1e3, now), "1 ngày 00:00:05");
  assert.equal(view.formatLeft(now + (23 * 3600 + 59 * 60 + 59) * 1e3, now), "23:59:59");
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

test("Sales: một mục 'Gửi yêu cầu cho GV' với Check trình độ | Phản hồi gấp; gửi rồi thì thấy giao cho ai, còn bao lâu, đã xong", () => {
  Object.assign(appState, { user: { id: "S", ten: "Sales giả", vai: "sales" } });
  checklist.data = { thu: false, moi: null, chuyen: [] };
  const empty = view.renderAskGv();
  assert.match(empty, /<div class="cl-head">Gửi yêu cầu cho GV<\/div><div class="cl-ask"><button data-ask="check">Check trình độ<\/button><button data-ask="gap">Phản hồi gấp<\/button>/);
  assert.doesNotMatch(empty, /Request Check|Trả lời gấp|trả lời gấp/);
  const at = (h, m) => Date.UTC(2026, 11, 15, h - 7, m);
  const han = Date.now() + 18 * 60e3 + 5e3;
  checklist.data.moi = { conv: "111_1", tt: "giu", ten: "Đức Giả", han, nhoCheck: true, nho: { ai: "Sales 1", luc: at(14, 51), viec: "check" }, coRut: true };
  Object.assign(appState, { activeConvId: "111_1" });
  const html = view.renderAskGv();
  assert.doesNotMatch(html, /data-ask="check"/, "đã gửi check: không gửi lại");
  assert.match(html, /Sales 1 gửi Check trình độ lúc 14:51 · giao cho <b>Đức Giả<\/b> · còn <span [^>]*data-han="\d+">18:0\d<\/span>/);
  assert.match(html, /id="askUndo"[^>]*>Hoàn tác/);
  checklist.data.moi = { conv: "111_1", tt: "cho", nhoCheck: true, nho: { ai: "Sales 1", luc: at(14, 51), viec: "check" }, coRut: false, ly: "chưa có GV trong ca", cho: { ai: "Giả Hai", luc: at(18, 0), kieu: "vao" } };
  const waiting = view.renderAskGv();
  assert.match(waiting, /chờ GV nhận: chưa có GV trong ca · <b>Giả Hai<\/b> vào ca lúc 18:00/); assert.doesNotMatch(waiting, /askUndo/, "người khác gửi: không có nút hoàn tác");
  checklist.data.moi = { conv: "111_1", tt: "xong", nho: { ai: "Sales 1", luc: at(14, 51), viec: "gap" }, xong: { ten: "Đức Giả", luc: at(15, 2) } };
  assert.match(view.renderAskGv(), /Sales 1 gửi Phản hồi gấp lúc 14:51 · <b>Đức Giả<\/b> đã xong lúc 15:02/);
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

test("CSKH: chỉ có Phản hồi gấp, không có Check trình độ (thầy 15/12 21:55: CSKH không có thẩm quyền)", () => {
  Object.assign(appState, { user: { id: "C", ten: "CSKH giả", vai: "cskh" } });
  checklist.data = { thu: false, moi: null, chuyen: [] };
  const html = view.renderAskGv();
  assert.doesNotMatch(html, /Check trình độ|data-ask="check"/); assert.match(html, /Gửi yêu cầu cho GV.*<button data-ask="gap">Phản hồi gấp<\/button>/);
  checklist.ask = { conv: "111_1", kind: "gap", note: "" };
  assert.match(view.renderAskGv(), /id="askNote"[^>]*placeholder="Dặn GV".*id="askSend">Gửi<\/button>/);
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
  assert.match(view.renderAskGv(), /data-ask="check"/);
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
  checklist.ask = { conv: "111_2", kind: "gap", note: "" };
  assert.match(view.renderAskGv(), /id="askNote"/, "phiếu của đúng hội thoại đang mở thì vẫn hiện");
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
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  store.startAsk("check", "", "Khách");
  mock.timers.tick(10_250); // hết 10 giây: lúc này mới gửi
  mock.timers.reset();
  await new Promise((r) => setTimeout(r, 20));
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

// ---- 15/12 21:55 thầy: "Gửi yêu cầu cho GV", đếm ngược 10 giây để hoàn tác, thấy giao cho ai, GV báo gửi sai
const fakeRoot = () => {
  const els = {};
  const el = (sel) => (els[sel] ??= { dataset: {}, focus() {}, value: "" });
  appState.root = { activeElement: null, querySelector: (sel) => (sel === "#askGv" ? null : els[sel] || null), querySelectorAll: (sel) => (els[sel] ? [els[sel]] : []) };
  return el;
};

test("yêu cầu GV · nhấn giữ Hoàn tác qua nhiều nhịp đồng hồ: không gửi gì; vòng tròn đổi, nút Hoàn tác đứng yên", async () => {
  Object.assign(appState, { user: { id: "S", ten: "Sales 1", vai: "sales" }, activeConvId: "111_1" });
  checklist.data = { thu: false, moi: null, chuyen: [] };
  fakeChrome(xemTra(checklist.data));
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  try {
    let ticks = 0; const keep = checklist.tickAsk; checklist.tickAsk = (p) => (ticks++, keep(p));
    store.startAsk("check", "", "Khách A");
    const first = view.renderAskGv();
    assert.match(first, /id="askRing"[^>]*><svg[^]*<text[^>]*>10<\/text>[^]*id="askCancelSend">Hoàn tác<\/button>/);
    assert.match(first, /data-ask|askRing/); assert.doesNotMatch(first, /data-ask="check"/, "đang đếm: không bấm thêm được");
    for (let i = 0; i < 12; i++) mock.timers.tick(250); // 3 giây, 12 nhịp
    assert.ok(ticks >= 11, "mỗi nhịp chỉ đổi vòng tròn");
    const el = fakeRoot(); const undo = el("#askCancelSend");
    view.bindAskGv(() => "Khách A");
    undo.onpointerdown({ button: 0 }); // nhấn xuống ở giây thứ 3 …
    for (let i = 0; i < 40; i++) mock.timers.tick(250); // … giữ qua mốc 10 giây
    undo.onclick?.(); // … rồi mới nhả
    checklist.tickAsk = keep;
  } finally { mock.timers.reset(); appState.root = null; }
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(sent.filter((x) => x.path.endsWith("/nho")).length, 0, "Hoàn tác trong 10 giây: không có gì gửi đi");
  assert.equal(checklist.pending, null); assert.equal(checklist.msg, "Đã hoàn tác. Chưa gửi gì.");
});

test("yêu cầu GV · hết 10 giây mới gửi, đúng hội thoại đã bấm dù đã đổi sang khách khác", async () => {
  Object.assign(appState, { user: { id: "S", ten: "Sales 1", vai: "sales" }, activeConvId: "111_1" });
  checklist.data = { thu: false, moi: null, chuyen: [] };
  fakeChrome(xemTra(checklist.data));
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  try {
    checklist.ask = { conv: "111_1", kind: "gap", note: "khách bực" };
    store.startAsk("gap", "khách bực", "Khách A", "111_1");
    mock.timers.tick(9_750);
    assert.equal(sent.length, 0, "chưa tới 10 giây: chưa gửi");
    Object.assign(appState, { activeConvId: "111_2" });
    assert.doesNotMatch(view.renderAskGv(), /askRing/, "khách B không thấy vòng đếm của khách A");
    mock.timers.tick(500);
  } finally { mock.timers.reset(); }
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(sent.find((x) => x.path.endsWith("/nho")).body, { conv: "111_1", viec: "gap", ghi: "khách bực", ten: "Khách A", phien: "p" });
});

test("GV báo 'Gửi sai / không đúng thẩm quyền' chỉ ở ca do người gửi tới; Quản lý thấy ai gửi, ai báo, giữ hay huỷ", () => {
  checklist.data.giu = [row({ nho: { ai: "CSKH 1", luc: now, viec: "gap" } }), row({ conv: "111_2" })];
  checklist.exit = { conv: "111_1", kind: null, note: "" };
  assert.match(view.renderChecklist(), /data-exit-kind="sai"[^>]*>Gửi sai \/ không đúng thẩm quyền</);
  checklist.exit = { conv: "111_2", kind: null, note: "" };
  assert.doesNotMatch(view.renderChecklist(), /data-exit-kind="sai"/, "ca từ tin học viên: không có nút này");
  checklist.exit = null;
  Object.assign(appState, { user: { id: "Q", ten: "QL", vai: "ql" } });
  Object.assign(checklist.data, { gvs: [{ id: "G1", ten: "GV giả" }], cho: 0, chuyen: [{ conv: "111_1", ten: "HV giả", kieu: "sai", ai: "GV giả", luc: now, ghi: "không phải việc GV", gui: { ai: "CSKH 1", luc: now, viec: "gap" } }],
    bao: [{ conv: "111_1", ten: "HV giả", gui: "CSKH 1", guiLuc: now, viec: "gap", bao: "GV giả", luc: now, ghi: "không phải việc GV", quyet: null }] });
  checklist.answer = { conv: "111_1", note: "" };
  const html = view.renderChecklist();
  assert.match(html, /GV giả báo gửi sai \(CSKH 1 gửi Phản hồi gấp lúc \d\d:\d\d\): không phải việc GV/);
  assert.match(html, /data-answer-send="giu"[^>]*>Giữ yêu cầu<.*data-answer-send="huy"[^>]*>Huỷ yêu cầu</);
  assert.match(html, /id="reportsBtn"[^>]*>1 ca báo gửi sai ▸/);
  checklist.showReports = true;
  assert.match(view.renderChecklist(), /CSKH 1 gửi Phản hồi gấp \d\d:\d\d · GV giả báo \d\d:\d\d · chờ Quản lý/);
  Object.assign(checklist, { showReports: false, answer: null });
});

test("không còn chữ 'Request Check' / 'Trả lời gấp' ở chỗ nhân viên thấy", () => {
  const all = [];
  for (const vai of ["gv", "ql", "sales", "cskh"]) {
    Object.assign(appState, { user: { id: "X", ten: "X", vai }, activeConvId: "111_1" });
    checklist.data = { ...checklist.data, giu: [row({ nho: { ai: "S", luc: now, viec: "gap" } })], moi: { conv: "111_1", tt: "cho", nho: { ai: "S", luc: now, viec: "gap" }, ly: "x" }, chuyen: [] };
    checklist.exit = { conv: "111_1", kind: null, note: "" };
    all.push(view.renderChecklist(), view.renderAskGv());
  }
  checklist.exit = null;
  assert.doesNotMatch(all.join(""), /Request Check|[Tt]rả lời gấp/);
});

// ---- Uỷ ban đợt 4
test("đợt 4 · 6: ⋯ Chuyển Quản lý bị máy chủ từ chối (ca đã đi): báo ngay tại dòng, nói ca đi đâu, giữ ghi chú; mất kết nối cũng vậy", async () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" }, activeConvId: "111_1" });
  const gone = { ...checklist.data, giu: [], chuyenDi: [] };
  fakeChrome((m) => (m.path.endsWith("/thoat") ? { loi: "Ca này đã chuyển cho Giả Hai lúc 14:05" } : gone));
  checklist.data.giu = [row()];
  checklist.exit = { conv: "111_1", kind: "ql", note: "học viên đòi hoàn tiền", row: row() };
  await store.submitExit();
  const html = view.renderChecklist();
  assert.match(html, /<b>HV giả<\/b>/, "dòng vẫn còn trên màn hình dù đã rời danh sách");
  assert.match(html, /value="học viên đòi hoàn tiền"/, "ghi chú đã gõ còn nguyên");
  assert.match(html, /<p class="cl-note">Ca này đã chuyển cho Giả Hai lúc 14:05<\/p>/);
  assert.doesNotMatch(html, /Đã chuyển Quản lý\./, "không báo thành công");
  globalThis.chrome = { storage: { local: { get: async () => { throw new Error("Extension context invalidated."); } } }, runtime: {} };
  await store.submitExit();
  assert.equal(checklist.exit.err, store.RELOAD); assert.equal(checklist.exit.note, "học viên đòi hoàn tiền");
  checklist.exit = null;
});

test("đợt 4 · 6: thành công thì báo đã chuyển, ca nằm ở 'Đã chuyển' kèm ai nhận, kết quả", async () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" }, activeConvId: "111_1" });
  const after = { ...checklist.data, giu: [], chuyenDi: [{ conv: "111_1", ten: "HV giả", loai: "Sửa bài", luc: now, kieu: "ql", ket: null }] };
  fakeChrome((m) => (m.path.endsWith("/thoat") ? { ok: true } : after));
  checklist.data.giu = [row()];
  checklist.exit = { conv: "111_1", kind: "ql", note: "hỏi giá", row: row() };
  await store.submitExit();
  assert.equal(checklist.exit, null);
  let html = view.renderChecklist();
  assert.match(html, /Đã chuyển Quản lý\./); assert.match(html, /Sửa bài · Chuyển Quản lý · chưa ai nhận/);
  checklist.data.chuyenDi[0].ket = { ai: "QL", kq: "xong", luc: now, ghi: "đã gọi khách" };
  html = view.renderChecklist();
  assert.match(html, /Chuyển Quản lý · QL đã lo xong \d\d:\d\d: đã gọi khách/);
  checklist.msg = "";
});

test("đợt 4 · 8: GV thấy Quản lý trả lời / trả lại / giữ yêu cầu ngay trên ca", () => {
  checklist.data.giu = [row({ traLoi: { ai: "QL", vai: "ql", luc: now, ghi: "", kieu: "tra", hoi: "bài khó" } })];
  assert.match(view.renderChecklist(), /Quản lý QL trả lại \d\d:\d\d/);
  checklist.data.giu = [row({ traLoi: { ai: "QL", vai: "ql", luc: now, ghi: "sửa nhịp trước", kieu: "tra" } })];
  assert.match(view.renderChecklist(), /Quản lý QL trả lời \d\d:\d\d: sửa nhịp trước/);
  checklist.data.giu = [row({ traLoi: { ai: "QL", vai: "ql", luc: now, ghi: "GV trả lời giúp", kieu: "giu" } })];
  assert.match(view.renderChecklist(), /Quản lý QL giữ yêu cầu \d\d:\d\d: GV trả lời giúp/);
  checklist.data.giu = [row({ traLoi: { ai: "Sales 1", vai: "sales", luc: now, ghi: "khách đã chuyển khoản", kieu: "tra" } })];
  assert.match(view.renderChecklist(), /Sales 1 trả lời \d\d:\d\d: khách đã chuyển khoản/);
});

// ---- Uỷ ban G1–G4: chữ cho người gửi yêu cầu
test("G1–G3: người gửi thấy Quản lý giữ yêu cầu, GV nào báo gửi sai, ai huỷ hay ai ghi không cần trả lời, lúc nào", () => {
  Object.assign(appState, { user: { id: "S", ten: "Sales 1", vai: "sales" }, activeConvId: "111_1" });
  const at = (h, m) => Date.UTC(2026, 11, 15, h - 7, m);
  const base = { conv: "111_1", nho: { ai: "Sales 1", luc: at(14, 51), viec: "gap" } };
  checklist.data = { thu: false, chuyen: [], moi: { ...base, tt: "ql", sai: { ai: "Đức Giả", luc: at(15, 0) }, ly: null } };
  let html = view.renderAskGv();
  assert.match(html, /GV <b>Đức Giả<\/b> báo gửi sai 15:00 · chờ Quản lý quyết/); assert.doesNotMatch(html, /chờ GV nhận/);
  checklist.data.moi = { ...base, tt: "giu", ten: "Đức Giả", han: Date.now() + 60e3, giuLai: { ai: "QL", luc: at(15, 5), ghi: "khách hỏi bài" } };
  assert.match(view.renderAskGv(), /Quản lý <b>QL<\/b> giữ yêu cầu 15:05: khách hỏi bài · giao cho <b>Đức Giả<\/b>/);
  checklist.data.moi = { ...base, tt: "khong", xong: { kieu: "huy", ten: "QL", luc: at(15, 6), ghi: "" } };
  assert.match(view.renderAskGv(), /Quản lý <b>QL<\/b> huỷ yêu cầu 15:06<\/p>/);
  checklist.data.moi = { ...base, tt: "khong", xong: { kieu: "khong", ten: "Đức Giả", luc: at(15, 7), ghi: "khách tự xử lý" } };
  assert.match(view.renderAskGv(), /<b>Đức Giả<\/b>: không cần trả lời 15:07: khách tự xử lý/);
});

test("G4: lỗi về khi đã sang khách khác: câu lỗi ghi rõ tên khách cũ", async () => {
  Object.assign(appState, { user: { id: "S", ten: "Sales 1", vai: "sales" }, activeConvId: "111_1" });
  checklist.data = { thu: false, moi: null, chuyen: [] };
  fakeChrome((m) => (m.path.endsWith("/nho") ? { loi: "Chưa chọn việc cần yêu cầu" } : checklist.data));
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  try {
    store.startAsk("gap", "", "Khách A", "111_1");
    Object.assign(appState, { activeConvId: "111_2" });
    mock.timers.tick(10_250);
  } finally { mock.timers.reset(); }
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(checklist.msg, "Yêu cầu cho Khách A chưa gửi được: Chưa chọn việc cần yêu cầu");
  checklist.msg = "";
});

// ---- 16/12 thầy duyệt: đếm ngược giờ vào ca, "Bắt đầu ca ngay"
test("ngoài ca: 'Vào ca HH:MM · còn …'; tới giờ được vào sớm có ô lý do + nút xanh, không mờ; không có ca hôm nay: 'Đang ngoài ca'", () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" } });
  checklist.data = { ...checklist.data, ca: null, sap: { tu: Date.now() + 15 * 60e3 + 500, den: Date.now() + 3 * 3600e3, tuSom: Date.now() - 15 * 60e3 } };
  checklist.startNote = "";
  let html = view.renderChecklist();
  assert.match(html, /<div class="cl-head">Vào ca \d\d:\d\d( \d\d\/\d\d)? · còn <span [^>]*data-vao="1">15:0\d<\/span><\/div>/);
  assert.match(html, /id="startNote"[^>]*placeholder="Lý do vào sớm"[^>]*><\/div><button class="primary-btn" id="startNow" style="[^"]*">Bắt đầu ca ngay/, "12:10 thầy: nút xanh lá, không mờ khi ô trống");
  assert.doesNotMatch(html, /bạn/i, "không xưng hô");
  checklist.data.sap.tuSom = Date.now() + 10 * 60e3;
  html = view.renderChecklist();
  assert.match(html, /Vào ca \d\d:\d\d( \d\d\/\d\d)? · còn/); assert.doesNotMatch(html, /startNow/, "chưa tới giờ được vào sớm: chỉ đếm ngược");
  checklist.data.sap = null;
  assert.match(view.renderChecklist(), /Đang ngoài ca</);
  checklist.startNote = "";
});

// ---- 16/12 14:27 thầy: "ông luon cho đếm ngược tới thời điểm vào ca tiếp tới"
test("hết ca hôm nay: đếm ngược tới ca đăng ký kế tiếp, kèm ngày (dd/mm, khác năm đủ năm), không nút; không còn ca: 'chưa đăng ký ca tới'", () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" } });
  const vn = (ms) => new Date(ms + 7 * 3600e3);
  const at = (days, h, m = 0) => { const d = vn(Date.now()); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days, h - 7, m); };
  const dm = (ms) => vn(ms).toISOString().slice(5, 10).split("-").reverse().join("/");
  checklist.startNote = "";
  const mai = at(1, 8);
  checklist.data = { ...checklist.data, ca: null, sap: null, caToi: { tu: mai, den: mai + 3 * 3600e3 } };
  let html = view.renderChecklist();
  assert.match(html, new RegExp(`<div class="cl-head">Vào ca 08:00 ${dm(mai)} · còn <span [^>]*data-han="${mai}" data-vao="1">(\\d+ ngày )?\\d+:\\d\\d:\\d\\d<\\/span><\\/div>`), "ví dụ thầy: Vào ca 08:00 17/12 · còn 17:32:10");
  assert.doesNotMatch(html, /startNow|startNote|Đang ngoài ca/, "ngoài cửa sổ vào sớm: chỉ đếm ngược");
  const xa = at(400, 14);
  checklist.data.caToi = { tu: xa, den: xa + 3600e3 };
  assert.match(view.renderChecklist(), new RegExp(`Vào ca 14:00 ${dm(xa)}/${vn(xa).getUTCFullYear()} · còn`), "khác năm: đủ năm");
  checklist.data.caToi = null;
  assert.match(view.renderChecklist(), /Đang ngoài ca · chưa đăng ký ca tới</);
  delete checklist.data.caToi; // máy chủ chưa có lịch các ngày tới: không nói "chưa đăng ký" sai
  html = view.renderChecklist();
  assert.match(html, /Đang ngoài ca</); assert.doesNotMatch(html, /chưa đăng ký/);
  // còn ca hôm nay thì đếm theo ca hôm nay, không theo ca ngày tới
  const nay = Date.now() + 20 * 60e3;
  checklist.data = { ...checklist.data, sap: { tu: nay, den: nay + 3600e3, tuSom: Date.now() + 60e3 }, caToi: null };
  html = view.renderChecklist();
  assert.match(html, new RegExp(`data-han="${nay}"`)); assert.doesNotMatch(html, /chưa đăng ký/);
  checklist.data.sap = null; delete checklist.data.caToi;
});

test("hết đếm ngược thì hỏi máy chủ ngay, một lần cho mỗi giờ vào ca", () => {
  const at = Date.now() - 1;
  const spans = [{ dataset: { han: String(at), vao: "1" } }];
  assert.equal(view.shiftStarted(spans), true);
  assert.equal(view.shiftStarted(spans), false);
  assert.equal(view.shiftStarted([{ dataset: { han: String(Date.now() + 60e3), vao: "1" } }]), false);
});

test("bấm 'Bắt đầu ca ngay' gửi lý do rồi hỏi lại ngay; quay lại tab Pancake thì hỏi ngay", async () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" } });
  checklist.data = { ...checklist.data, ca: null, sap: { tu: Date.now() + 60e3, tuSom: Date.now() - 60e3 } };
  fakeChrome(xemTra({ ...checklist.data, sap: null, ca: { id: "G1", ten: "GV giả", tu: Date.now(), den: Date.now() + 3600e3, wu: 0, dich: 4 }, giu: [row()], ke: [], xong: [] }));
  checklist.startNote = "rảnh sớm";
  await store.submitStart();
  assert.deepEqual(sent.map((x) => x.path.split("/").pop()), ["batDau", "xem"]); assert.equal(sent[0].body.ly, "rảnh sớm");
  assert.equal(checklist.startNote, ""); assert.ok(checklist.data.ca);
  const handlers = {}; const keep = globalThis.document;
  globalThis.document = { hidden: true, addEventListener: (type, fn) => (handlers[type] = fn) };
  mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  try {
    store.startChecklistPolling();
    sent.length = 0;
    globalThis.document.hidden = false; handlers.visibilitychange();
  } finally { mock.timers.reset(); globalThis.document = keep; }
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(sent.some((x) => x.path.endsWith("/xem")), "tab hiện lại: hỏi ngay");
});

test("Quản lý thấy ai bắt đầu ca sớm, lúc nào, vì sao", () => {
  Object.assign(appState, { user: { id: "Q", ten: "QL", vai: "ql" } });
  Object.assign(checklist.data, { gvs: [{ id: "G1", ten: "GV giả" }], cho: 0, som: [{ ten: "GV giả", ca: Date.UTC(2026, 11, 16, 7), luc: Date.UTC(2026, 11, 16, 6, 46), ly: "rảnh sớm" }] });
  assert.match(view.renderChecklist(), /id="earlyBtn"[^>]*>1 lần bắt đầu ca sớm ▸/);
  checklist.showEarly = true;
  assert.match(view.renderChecklist(), /<b>GV giả<\/b><span>bắt đầu 13:46 · ca 14:00 · rảnh sớm<\/span>/);
  checklist.showEarly = false;
});

// ---- 16/12 thầy (lần 2): sớm tới 6 tiếng; hơn 45 phút thì hỏi lại "Bắt đầu luôn" / "Gửi Quản lý duyệt"
test("sớm hơn 45 phút: bấm Bắt đầu ca ngay thì hỏi lại, có câu nhắc nhẹ dưới nút (thầy: không ghi 'Không tính thêm giờ'); Bắt đầu luôn gửi kèm luon", async () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" } });
  const sap = { tu: Date.now() + 90 * 60e3, den: Date.now() + 150 * 60e3, tuSom: Date.now() - 270 * 60e3, hoiTu: Date.now() + 45 * 60e3, xin: null };
  checklist.data = { ...checklist.data, ca: null, sap };
  Object.assign(checklist, { startNote: "lớp đông", confirmEarly: false });
  fakeChrome(xemTra(checklist.data));
  await store.submitStart();
  assert.equal(sent.length, 0, "chưa gửi gì, chỉ hỏi lại");
  const html = view.renderChecklist();
  const x = view.extraHours(sap.tu);
  assert.match(html, new RegExp(`Cộng thêm ${x.gio} giờ \\(\\d\\d:\\d\\d–\\d\\d:\\d\\d\\), cần Quản lý duyệt`), "12:32 thầy: nêu rõ số giờ cộng thêm");
  assert.doesNotMatch(html, /45 phút/, "không nêu 45 phút");
  assert.match(html, /<button class="primary-btn" id="askHours"[^>]*>Gửi Quản lý duyệt<\/button><button class="primary-btn danger-btn" id="startAlways" style="[^"]*">Bắt đầu luôn<\/button><button class="link-btn" id="startBack">Quay lại<\/button><\/div><p style="[^"]*color:#a32d2d[^"]*">\*Lưu ý: Chọn \[Bắt đầu luôn\]: giờ vào sớm sẽ <span style="white-space:nowrap">KHÔNG được cộng vào ca<\/span><\/p>/, "một hàng; Bắt đầu luôn đỏ; 'Quay lại' thay 'Thôi'");
  assert.match(html, /<p style="margin:(9|1\d)px[^"]*">\*Lưu ý:/, "14:17 thầy: dòng lưu ý cách ba nút xa hơn chút");
  assert.doesNotMatch(html, /id="startNow"/, "khối hỏi lại thay chỗ nút, không chồng thêm");
  assert.doesNotMatch(html, /Không tính thêm giờ|cl-note|error|bạn|anyway/i, "không câu sắc lạnh, không xưng hô");
  store.askAlways();
  assert.equal(sent.length, 0, "Bắt đầu luôn: chưa vào ca, hỏi thêm một bước");
  let step = view.renderChecklist();
  assert.match(step, /Vào ca ngay, giờ vào sớm KHÔNG cộng vào ca\.<\/p>\s*<div class="cl-ask"[^>]*><button class="primary-btn danger-btn" id="startAlwaysYes"[^>]*>Xác nhận bắt đầu<\/button><button class="link-btn" id="startAlwaysBack">Quay lại<\/button>/);
  assert.match(step, /id="startNote"[^>]*value="lớp đông"/); assert.doesNotMatch(step, /id="startAlways"|askHours/);
  checklist.confirmAlways = false; // Quay lại
  step = view.renderChecklist();
  assert.match(step, /value="lớp đông"/, "Quay lại: lý do còn nguyên"); assert.match(step, /id="askHours"/, "về khối hỏi lại");
  store.askAlways(); await store.submitStart(true); // Xác nhận bắt đầu
  assert.deepEqual(sent.find((x) => x.path.endsWith("/batDau")).body, { ly: "lớp đông", luon: true, phien: "p" });
  assert.equal(checklist.confirmAlways, false);
  Object.assign(checklist, { confirmEarly: true, startNote: "lớp đông" }); sent.length = 0;
  await store.submitAskHours();
  assert.deepEqual(sent.find((x) => x.path.endsWith("/xinGio")).body, { ly: "lớp đông", phien: "p" });
  Object.assign(checklist, { confirmEarly: false, startNote: "" });
});

test("chờ duyệt: 'Chờ Quản lý duyệt thêm giờ HH:MM–HH:MM', vẫn Bắt đầu luôn được; từ chối: tên, lý do, quay lại như cũ; duyệt: bấm thẳng", () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" } });
  const at = (h, m) => Date.UTC(2026, 11, 16, h - 7, m);
  const base = { tu: Date.now() + 90 * 60e3, den: Date.now() + 150 * 60e3, tuSom: Date.now() - 60e3, hoiTu: Date.now() + 45 * 60e3 };
  checklist.data = { ...checklist.data, ca: null, sap: { ...base, xin: { tt: "cho", tu: at(12, 0), den: at(14, 0), ai: "", ly: "" } } };
  checklist.startNote = "lớp đông";
  let html = view.renderChecklist();
  assert.match(html, /Chờ Quản lý duyệt thêm giờ 12:00–14:00/); assert.match(html, /<button class="primary-btn danger-btn" id="startAlways" style="[^"]*">Bắt đầu luôn<\/button><\/div><p style="[^"]*color:#a32d2d[^"]*">\*Lưu ý: Chọn \[Bắt đầu luôn\]: giờ vào sớm sẽ <span style="white-space:nowrap">KHÔNG được cộng vào ca<\/span><\/p>/);
  assert.doesNotMatch(html, /askHours|id="startNow"/, "không gửi trùng");
  checklist.data.sap.xin = { tt: "no", tu: at(12, 0), den: at(14, 0), ai: "QL", ly: "đủ người rồi" };
  html = view.renderChecklist();
  assert.match(html, /QL không duyệt thêm giờ 12:00–14:00 · đủ người rồi/); assert.match(html, /id="startNow"[^>]*>Bắt đầu ca ngay/);
  checklist.data.sap.xin = { tt: "ok", tu: at(12, 0), den: at(14, 0), ai: "QL", ly: "" };
  checklist.confirmEarly = true;
  html = view.renderChecklist();
  assert.match(html, /QL đã duyệt thêm giờ 12:00–14:00/); assert.doesNotMatch(html, /Cộng thêm/, "đã duyệt: không hỏi lại");
  Object.assign(checklist, { confirmEarly: false, startNote: "" });
});

test("Quản lý thấy dòng Bắt đầu luôn ghi 'giờ vào sớm KHÔNG cộng vào ca'", () => {
  Object.assign(appState, { user: { id: "Q", ten: "QL", vai: "ql" } });
  Object.assign(checklist.data, { ca: null, gvs: [{ id: "G1", ten: "GV giả" }], cho: 0, som: [{ ten: "GV giả", ca: Date.UTC(2026, 11, 16, 7), luc: Date.UTC(2026, 11, 16, 5, 30), ly: "rảnh", luon: true }] });
  checklist.showEarly = true;
  assert.match(view.renderChecklist(), /bắt đầu 12:30 · ca 14:00 · giờ vào sớm KHÔNG cộng vào ca · rảnh/);
  checklist.showEarly = false;
});

test("UBKT 16/12: đã gửi duyệt, Quản lý chưa trả lời, còn dưới 45 phút: hiện lại ô lý do + Bắt đầu ca ngay, giữ dòng chờ duyệt", async () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" } });
  const at = (h, m) => Date.UTC(2026, 11, 16, h - 7, m);
  const sap = { tu: Date.now() + 40 * 60e3, den: Date.now() + 100 * 60e3, tuSom: Date.now() - 300 * 60e3, hoiTu: Date.now() - 5 * 60e3,
    xin: { tt: "cho", tu: at(12, 0), den: at(14, 0), ai: "", ly: "" } };
  checklist.data = { ...checklist.data, ca: null, sap };
  Object.assign(checklist, { startNote: "lớp đông", confirmEarly: false });
  const html = view.renderChecklist();
  assert.match(html, /Chờ Quản lý duyệt thêm giờ 12:00–14:00/);
  assert.match(html, /id="startNote"[^>]*><\/div><button class="primary-btn" id="startNow" style="[^"]*">Bắt đầu ca ngay/);
  assert.doesNotMatch(html, /Cộng thêm|askHours/, "dưới 45 phút: không hỏi lại");
  fakeChrome(xemTra(checklist.data)); sent.length = 0;
  await store.submitStart();
  assert.deepEqual(sent.find((x) => x.path.endsWith("/batDau")).body, { ly: "lớp đông", luon: false, phien: "p" }, "bấm là gửi thẳng");
  Object.assign(checklist, { startNote: "" });
});

test("16/12 11:45 thầy: ô lý do bắt buộc kiểu Google Form: bấm khi trống thì viền đỏ, dòng 'Cần ghi lý do' ngay dưới, con trỏ vào ô; không gửi gì", async () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" } });
  checklist.data = { ...checklist.data, ca: null, sap: { tu: Date.now() + 20 * 60e3, den: Date.now() + 80 * 60e3, tuSom: Date.now() - 60e3, hoiTu: Date.now() - 60e3, xin: null } };
  Object.assign(checklist, { startNote: "  ", startErr: false, focusNote: false });
  fakeChrome(xemTra(checklist.data)); sent.length = 0;
  await store.submitStart();
  assert.equal(sent.length, 0, "không gửi gì");
  assert.deepEqual([checklist.startErr, checklist.focusNote], [true, true]);
  const html = view.renderChecklist();
  assert.match(html, /<input id="startNote"[^>]*style="width:100%;border-color:#c0392b;background:#fdf0ee" aria-invalid="true" aria-describedby="startNoteErr"><p class="error-text" id="startNoteErr"[^>]*>Cần ghi lý do<\/p><\/div><button class="primary-btn" id="startNow"/);
  Object.assign(checklist, { confirmEarly: true }); checklist.data.sap.hoiTu = Date.now() + 60 * 60e3;
  sent.length = 0; await store.submitAskHours();
  assert.equal(sent.length, 0, "Gửi Quản lý duyệt cũng đòi lý do");
  store.askAlways(); assert.equal(checklist.confirmAlways, false, "Bắt đầu luôn cũng đòi lý do trước bước xác nhận");
  Object.assign(checklist, { startNote: "lớp đông", startErr: false, focusNote: false, confirmEarly: false });
  assert.doesNotMatch(view.renderChecklist(), /Cần ghi lý do|aria-invalid/, "có chữ rồi thì hết đỏ");
  checklist.startNote = "";
});

test("đã vào sớm, đang trong ca: một dòng nhỏ 'Vào sớm từ HH:MM' dưới thanh ca", () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" } });
  const tu = Date.UTC(2026, 11, 16, 6), batDau = Date.UTC(2026, 11, 16, 5, 44);
  checklist.data = { ...checklist.data, ca: { id: "G1", ten: "GV giả", tu, den: tu + 3 * 3600e3, tre: 0, batDau, wu: 0, dich: 30 }, giu: [], ke: [], xong: [] };
  assert.match(view.renderChecklist(), /Vào sớm từ 12:44</);
});

// ---- 16/12 thầy: "bước vào ca anyway nên cho phép hoàn tác 10 giây nhé ông (sau khi xác nhận bước 2)"
const earlyBlock = () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" } });
  checklist.data = { ...checklist.data, ca: null, sap: { tu: Date.now() + 90 * 60e3, den: Date.now() + 150 * 60e3, tuSom: Date.now() - 60e3, hoiTu: Date.now() + 45 * 60e3, xin: null } };
  Object.assign(checklist, { startNote: "lớp đông", confirmEarly: true, confirmAlways: true, startWait: null, startErr: false });
  fakeChrome(xemTra(checklist.data)); sent.length = 0;
};

test("Xác nhận bắt đầu → 10 giây Hoàn tác: vòng đếm, nhấn giữ Hoàn tác qua mốc 10 giây không vào ca, về khối trước, lý do còn nguyên", async () => {
  earlyBlock();
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  try {
    let ticks = 0; const keep = checklist.tickStart; checklist.tickStart = (w) => (ticks++, keep(w));
    store.confirmAlways();
    const html = view.renderChecklist();
    assert.match(html, /id="startRing"[^>]*><svg[^]*<text[^>]*>10<\/text>[^]*<span>Bắt đầu luôn<\/span><button class="primary-btn danger-btn" id="startUndo"[^>]*>Hoàn tác<\/button>/);
    assert.doesNotMatch(html, /startAlwaysYes|id="startNote"/, "đang đếm: không bấm thêm, không sửa lý do");
    for (let i = 0; i < 12; i++) mock.timers.tick(250);
    assert.ok(ticks >= 11, "mỗi nhịp chỉ đổi vòng tròn");
    const el = fakeRoot(); const undo = el("#startUndo");
    view.bindChecklist();
    undo.onpointerdown({ button: 0 }); // nhấn xuống ở giây thứ 3 …
    for (let i = 0; i < 40; i++) mock.timers.tick(250); // … giữ qua mốc 10 giây
    undo.onclick?.(); // … rồi mới nhả
    checklist.tickStart = keep;
  } finally { mock.timers.reset(); appState.root = null; }
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(sent.filter((x) => x.path.endsWith("/batDau")).length, 0, "Hoàn tác: không gửi lệnh vào ca");
  assert.deepEqual([checklist.startWait, checklist.confirmAlways, checklist.confirmEarly, checklist.startNote], [null, false, true, "lớp đông"]);
  const back = view.renderChecklist();
  assert.match(back, /id="askHours"/); assert.match(back, /id="startNote"[^>]*value="lớp đông"/, "về khối trước, lý do còn nguyên");
  Object.assign(checklist, { startNote: "", confirmEarly: false });
});

test("Xác nhận bắt đầu, không Hoàn tác: chưa gửi gì trước 10 giây, hết 10 giây mới gửi lệnh vào ca (Bắt đầu luôn)", async () => {
  earlyBlock();
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  try {
    store.confirmAlways();
    mock.timers.tick(9_750);
    assert.equal(sent.length, 0, "chưa tới 10 giây: chưa gửi");
    mock.timers.tick(500);
  } finally { mock.timers.reset(); }
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(sent.find((x) => x.path.endsWith("/batDau")).body, { ly: "lớp đông", luon: true, phien: "p" });
  assert.equal(checklist.startWait, null);
  Object.assign(checklist, { startNote: "", confirmEarly: false });
});

// ---- 16/12 thầy: "Đóng ca lập tức" trong lúc vào sớm, trước giờ ca đăng ký
const earlyShift = (extra = {}) => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" } });
  const tu = Date.now() + 20 * 60e3;
  checklist.data = { ...checklist.data, ca: { id: "G1", ten: "GV giả", tu, den: tu + 3 * 3600e3, tre: 0, batDau: Date.now() - 10 * 60e3, dongDuoc: true, wu: 0, dich: 30, ...extra }, giu: [row()], ke: [], xong: [] };
  Object.assign(checklist, { confirmClose: false, closeWait: null });
  fakeChrome(xemTra(checklist.data)); sent.length = 0;
};

test("Đóng ca lập tức: nút đỏ dưới 'Vào sớm từ'; bấm thì xác nhận tại chỗ; Quay lại thì về như cũ", () => {
  earlyShift();
  let html = view.renderChecklist();
  assert.match(html, /Vào sớm từ \d\d:\d\d<\/p><div class="cl-ask"[^>]*><span hidden data-han="\d+" data-vao="1"><\/span><button class="primary-btn danger-btn" id="closeNow"[^>]*>Đóng ca lập tức<\/button>/);
  store.askClose();
  html = view.renderChecklist();
  assert.match(html, /Đóng ca sớm: việc đang giữ chuyển cho GV khác\.<\/p>\s*<div class="cl-ask"[^>]*><span hidden[^>]*><\/span><button class="primary-btn danger-btn" id="closeYes"[^>]*>Xác nhận đóng ca<\/button><button class="link-btn" id="closeBack">Quay lại<\/button>/);
  assert.equal(sent.length, 0, "chưa gửi gì");
  checklist.confirmClose = false;
  assert.match(view.renderChecklist(), /id="closeNow"/);
});

test("Đóng ca lập tức: không có nút khi Quản lý đã duyệt (máy chủ không gửi dongDuoc), và khi đã tới giờ ca", () => {
  earlyShift({ dongDuoc: undefined });
  assert.doesNotMatch(view.renderChecklist(), /closeNow|Đóng ca lập tức/);
  earlyShift({ tu: Date.now() - 1000 });
  assert.doesNotMatch(view.renderChecklist(), /closeNow|Đóng ca lập tức/, "tới giờ ca: nút mất");
});

test("Đóng ca lập tức: xác nhận rồi 10 giây Hoàn tác; nhấn giữ Hoàn tác qua mốc 10 giây thì không đóng, ca vẫn chạy", async () => {
  earlyShift(); checklist.confirmClose = true;
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  try {
    let ticks = 0; const keep = checklist.tickClose; checklist.tickClose = (w) => (ticks++, keep(w));
    store.confirmClose();
    const html = view.renderChecklist();
    assert.match(html, /id="closeRing"[^>]*><svg[^]*<text[^>]*>10<\/text>[^]*<span>Đóng ca<\/span><button class="primary-btn danger-btn" id="closeUndo"[^>]*>Hoàn tác<\/button>/);
    for (let i = 0; i < 12; i++) mock.timers.tick(250);
    assert.ok(ticks >= 11, "mỗi nhịp chỉ đổi vòng tròn");
    const el = fakeRoot(); const undo = el("#closeUndo");
    view.bindChecklist();
    undo.onpointerdown({ button: 0 });
    for (let i = 0; i < 40; i++) mock.timers.tick(250);
    undo.onclick?.();
    checklist.tickClose = keep;
  } finally { mock.timers.reset(); appState.root = null; }
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(sent.filter((x) => x.path.endsWith("/dongSom")).length, 0, "Hoàn tác: không đóng");
  assert.deepEqual([checklist.closeWait, checklist.confirmClose], [null, false]);
  assert.match(view.renderChecklist(), /id="closeNow"/, "ca vẫn chạy, nút vẫn đó");
});

test("Đóng ca lập tức: không Hoàn tác thì đúng 10 giây mới gửi lệnh đóng ca", async () => {
  earlyShift(); checklist.confirmClose = true;
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  try {
    store.confirmClose();
    mock.timers.tick(9_750);
    assert.equal(sent.length, 0, "chưa tới 10 giây");
    mock.timers.tick(500);
  } finally { mock.timers.reset(); }
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(sent.filter((x) => x.path.endsWith("/dongSom")).length, 1);
  assert.deepEqual([checklist.closeWait, checklist.confirmClose], [null, false]);
});

test("Quản lý thấy dòng vào sớm đã đóng: ai đóng, lúc mấy giờ, trả mấy việc", () => {
  Object.assign(appState, { user: { id: "Q", ten: "QL", vai: "ql" } });
  Object.assign(checklist.data, { ca: null, gvs: [{ id: "G1", ten: "GV giả" }], cho: 0, som: [{ ten: "GV giả", ca: Date.UTC(2026, 11, 16, 7), luc: Date.UTC(2026, 11, 16, 6, 30), ly: "rảnh", luon: false, dong: { luc: Date.UTC(2026, 11, 16, 6, 40), ai: "GV giả", tra: 3 } }] });
  checklist.showEarly = true;
  assert.match(view.renderChecklist(), /bắt đầu 13:30 · ca 14:00 · rảnh · GV giả đóng ca lúc 13:40, trả 3 việc/);
  checklist.showEarly = false;
});

test("12:32 thầy: số giờ cộng thêm làm tròn như web Đăng ký ca (mốc :30, giờ vào ca tròn lên, không có giờ 03:00–08:00)", () => {
  const at = (h, m) => Date.UTC(2026, 11, 16, h - 7, m);
  const r = (start, now) => { const x = view.extraHours(start, now); return [x.gio, new Date(x.tu + 7 * 3600e3).toISOString().slice(11, 16), new Date(x.den + 7 * 3600e3).toISOString().slice(11, 16)]; };
  assert.deepEqual(r(at(16, 0), at(12, 20)), [4, "12:00", "16:00"], "12:20 tròn xuống 12:00");
  assert.deepEqual(r(at(16, 0), at(12, 30)), [3, "13:00", "16:00"], "12:30 tròn lên 13:00");
  assert.deepEqual(r(at(16, 0), at(12, 50)), [3, "13:00", "16:00"]);
  assert.deepEqual(r(at(14, 0), at(13, 10)), [1, "13:00", "14:00"], "46–50 phút sớm: 1 giờ");
  assert.deepEqual(r(at(10, 0), at(5, 0)), [2, "08:00", "10:00"], "không có giờ 03:00–08:00");
  assert.deepEqual(r(at(8, 0), at(4, 0))[0], 0, "ca 8:00: không có giờ nào để cộng");
  assert.deepEqual(r(at(0, 0) + 864e5, at(22, 0)), [2, "22:00", "00:00"], "ca Khuya: qua nửa đêm");
});

test("không có giờ nào để cộng (ca 8:00 vào sớm từ 4:00): không có dòng cộng thêm, không có Gửi Quản lý duyệt, chỉ Bắt đầu luôn", () => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" } });
  const H = 3600e3, now = Date.UTC(2026, 11, 17, 5 - 7, 0), tu = Date.UTC(2026, 11, 17, 8 - 7, 0); // 05:00, ca 08:00
  checklist.data = { ...checklist.data, ca: null, sap: { tu, den: tu + 4 * H, tuSom: now - 60e3, hoiTu: tu - 45 * 60e3, xin: null } };
  Object.assign(checklist, { startNote: "rảnh", confirmEarly: true });
  mock.timers.enable({ apis: ["Date"], now });
  let html; try { html = view.renderChecklist(); } finally { mock.timers.reset(); }
  assert.doesNotMatch(html, /Cộng thêm|askHours/); assert.match(html, /id="startAlways"/);
  Object.assign(checklist, { startNote: "", confirmEarly: false });
});
