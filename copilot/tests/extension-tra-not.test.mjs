// 19/12/2026 thầy + BÍ THƯ: MÁY NHỚ HẠN TRẢ NỐT, phía khung.
// (1) Phiếu chốt có ô Thanh toán: Đủ / Trả một phần / Cọc; chọn khác Đủ thì có Đã trả, Còn lại, Hạn trả nốt (điền sẵn hạn Quản lý cài).
// (2) Thẻ "Trả nốt" ở tab Chờ của Sales: Đã trả đủ / Đổi hạn / Bỏ cọc (phải ghi lý do); Tạm dừng khoá chỉ Quản lý.
// Mã thật của khung, máy chủ giả. Tên, số, mã đều giả.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

let calls = [];
let reply = () => ({ loi: "không có" });
globalThis.chrome = {
  storage: { local: { get: async () => ({ phien: "phien-gia" }), set: async () => {}, remove: async () => {} }, onChanged: { addListener: () => {} } },
  runtime: { id: "x", sendMessage: (m, cb) => { calls.push(m); Promise.resolve(reply(m)).then(cb); }, onMessage: { addListener() {} } },
};

const { appState } = await import("../extension/content/shared/app-state.js");
const { getSalesState } = await import("../extension/content/sales/handover-flow.js");
const { renderClosingSlip } = await import("../extension/content/sales/closing-slip.js");
const D = await import("../extension/content/sales/debt-cards.js");

const CONV = "555_1";
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };
const panelEl = { innerHTML: "", firstElementChild: null };
const elements = new Map();
const fakeEl = (attrs = {}) => ({ value: "", setAttribute() {}, removeAttribute() {}, getBoundingClientRect: () => ({}), dataset: attrs, style: {}, classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, removeEventListener() {}, focus() {}, remove() {}, setSelectionRange() {}, scrollIntoView() {} });
// Trang giả: phần tử có id trong HTML vừa vẽ thì tìm được; nút [data-…] cũng tìm được (đọc thuộc tính data- từ HTML).
const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const unq = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&");
appState.root = {
  querySelector: (sel) => /^\[[\w-]+="[^"]*"\]$/.test(sel) ? (panelEl.innerHTML.includes(sel.slice(1, -1)) ? (elements.get(sel) || elements.set(sel, fakeEl()).get(sel)) : null) : (/^#[\w-]+$/.test(sel) && panelEl.innerHTML.includes(`id="${sel.slice(1)}"`) ? (elements.get(sel) || elements.set(sel, fakeEl()).get(sel)) : null),
  querySelectorAll: (sel) => {
    if (/^#[\w-]+$/.test(sel)) { const el = appState.root.querySelector(sel); return el ? [el] : []; }
    const attr = /^\[([\w-]+)\]$/.exec(sel)?.[1] || /\[([\w-]+)\]$/.exec(sel)?.[1];
    if (!attr) return [];
    const key = sel + "|";
    const found = [...panelEl.innerHTML.matchAll(new RegExp(`<button[^>]*\\b${attr}="[^"]*"[^>]*>`, "g"))].map((m, i) => {
      if (sel.includes(" ") && !panelEl.innerHTML.includes(`id="${sel.split(" ")[0].slice(1)}"`)) return null;
      const data = Object.fromEntries([...m[0].matchAll(/data-([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [camel(k), unq(v)]));
      const id = key + i + JSON.stringify(data);
      return elements.get(id) || elements.set(id, fakeEl(data)).get(id);
    }).filter(Boolean);
    return found;
  },
};
const clickWhere = async (sel, pick = () => true) => {
  const el = appState.root.querySelectorAll(sel).find((e) => pick(e.dataset));
  assert.ok(el?.onclick, `có nút ${sel}`);
  el.onclick({}); await settle(); appState.render();
};

beforeEach(() => {
  calls = []; elements.clear();
  appState.user = { id: "S1", ten: "Sales Giả", vai: "sales" };
  appState.activeConvId = CONV;
  const state = getSalesState(CONV);
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(D.debts, { data: null, at: 0, asking: false, busy: false, msg: "", open: null, user: "S1" });
});

test("phiếu chốt: ô Thanh toán; Cọc ⇒ Đã trả, Còn lại, Hạn trả nốt (điền sẵn hạn mặc định); chốt gửi diện, đã trả, hạn", async () => {
  appState.render = () => { elements.clear(); renderClosingSlip(panelEl, CONV); };
  const state = getSalesState(CONV);
  state.slip = { data: { trang: "NHO", nguon: "Page nhỏ", conv: CONV, ten: "Khách Giả", dauChot: true, hanTraNotGoc: "2027-01-18",
    deXuat: { sdt: ["0966666666"], sdtTuTin: true, gmail: ["khach.gia@example.com"], diaChi: "12 Lê Giả", khuVuc: "Miền Nam", goi: "20W", hocPhi: 2540000 },
    daChot: { id: "p1", luc: "2026-12-19T04:00:00.000Z", nguoi: "Sales Giả", phieu: { sdt: "0966666666", gmail: "khach.gia@example.com", xung: "chị", goi: "20W", hocPhi: 2540000, thanhTien: 2540000 }, daNoi: false } } };
  state.slipForm = null;
  appState.render();
  appState.root.querySelector("#editSlipBtn").onclick({}); appState.render(); // phiếu đã chốt (có xưng hô) ⇒ Sửa phiếu
  assert.match(panelEl.innerHTML, /id="slipPaySeg"><button data-pay="du" aria-pressed="true">Đủ<\/button><button data-pay="mot-phan"[^>]*>Trả một phần<\/button><button data-pay="coc"[^>]*>Cọc</);
  assert.doesNotMatch(panelEl.innerHTML, /slipPaidInput|slipDueInput/, "Đủ ⇒ không có ô đã trả / hạn");
  await clickWhere("#slipPaySeg [data-pay]", (d) => d.pay === "coc");
  assert.match(panelEl.innerHTML, /data-pay="coc" aria-pressed="true"/);
  assert.match(panelEl.innerHTML, /id="slipPaidInput"/);
  assert.match(panelEl.innerHTML, /<input id="slipDueInput"[^>]*placeholder="dd\/mm\/yyyy" value="18\/01\/2027">/, "ô ngày dd/mm/yyyy như mọi ô ngày");
  appState.root.querySelector("#slipPaidInput").value = "500.000";
  appState.root.querySelector("#slipFeeInput").value = "2.540.000";
  appState.root.querySelector("#slipDueInput").value = "18/01/2027";
  appState.root.querySelector("#slipPaidInput").oninput({});
  assert.equal(appState.root.querySelector("#slipRemain").textContent, "2.040.000đ", "Còn lại = Thành tiền − Đã trả, tính ngay khi gõ");
  reply = (m) => (m.path === "/api/tao-ho-so/phieu-chot" ? { ok: true, id: "p1" } : { loi: "không có" });
  appState.root.querySelector("#slipGmailInput").value = "khach.gia@example.com";
  appState.root.querySelector("#slipPhoneInput").value = "0966666666";
  appState.root.querySelector("#closeSlipBtn").onclick(); await settle();
  const sent = calls.find((c) => c.path === "/api/tao-ho-so/phieu-chot")?.body?.phieu;
  assert.ok(sent, "đã gửi chốt");
  assert.deepEqual([sent.thanhToan, sent.daTra, sent.hanTraNot], ["coc", 500000, "2027-01-18"]);
});

const ROWS = [
  { id: "pB", ten: "Khách Bê", nguon: "Page nhỏ", dien: "mot-phan", conLai: 1400000, han: "2026-12-19", conNgay: 0, muc: "toi-han", maHoSo: "A09992", nguoi: { id: "S1", ten: "Sales Giả" }, goiY: [{ ngay: "2026-12-19", gio: "10:20", tien: 1400000 }], deXuat: "" },
  { id: "pC", ten: "Khách Xê", nguon: "Zalo", dien: "mot-phan", conLai: 1400000, han: "2026-12-17", conNgay: -2, muc: "qua-han", maHoSo: "A09991", nguoi: { id: "S1", ten: "Sales Giả" }, goiY: [], deXuat: "tam-dung" },
  { id: "pE", ten: "Khách E", nguon: "Page nhỏ", dien: "coc", conLai: 1800000, han: "2026-12-18", conNgay: -1, muc: "qua-han", maHoSo: "", nguoi: { id: "S1", ten: "Sales Giả" }, goiY: [], deXuat: "goi-hoac-bo-coc" },
];
const THE = { pB: "Trả một phần · còn 1.400.000đ · hạn hôm nay (19/12)", pC: "Trả một phần · còn 1.400.000đ · quá hạn 2 ngày (hạn 17/12)", pE: "Cọc · còn 1.800.000đ · quá hạn 1 ngày (hạn 18/12)" };
const drawCards = () => { elements.clear(); panelEl.innerHTML = D.renderDebtCards(); D.bindDebtCards(); };

test("thẻ Trả nốt: tải từ máy chủ, câu hạn, quá hạn chữ đỏ; Sales không có Tạm dừng; Bỏ cọc chỉ ở diện Cọc, phải ghi lý do; gợi ý giao dịch", async () => {
  appState.render = drawCards;
  reply = (m) => (m.path === "/api/tao-ho-so/tra-not" ? { viec: ROWS, the: THE, caiDat: { hanNgay: 30 } } : { loi: "không có" });
  drawCards(); await settle(); drawCards();
  assert.equal(calls.filter((c) => c.path === "/api/tao-ho-so/tra-not").length, 1, "một lần, không hỏi lại mỗi lần vẽ");
  assert.match(panelEl.innerHTML, /Trả nốt · 3/);
  assert.match(panelEl.innerHTML, /<div class="muted">Trả một phần · còn 1\.400\.000đ · hạn hôm nay \(19\/12\)<\/div>/);
  assert.match(panelEl.innerHTML, /<div class="error-text">Cọc · còn 1\.800\.000đ · quá hạn 1 ngày \(hạn 18\/12\)<\/div>/);
  assert.match(panelEl.innerHTML, /Có tiền về 19\/12 10:20 đúng 1\.400\.000đ/);
  assert.doesNotMatch(panelEl.innerHTML, /Tạm dừng khoá/, "Sales không thấy nút tạm dừng");
  assert.equal((panelEl.innerHTML.match(/>Bỏ cọc</g) || []).length, 1, "Bỏ cọc chỉ ở khoản cọc");
  // Bỏ cọc không lý do ⇒ chặn, không gọi máy chủ
  await clickWhere("[data-debt-act]", (d) => d.debtAct === "bo-coc");
  assert.match(panelEl.innerHTML, /id="debtReasonInput"/);
  await clickWhere("[data-debt-go]");
  assert.match(panelEl.innerHTML, /Ghi lý do bỏ cọc\./);
  assert.equal(calls.filter((c) => c.path === "/api/tao-ho-so/tra-not-xac-nhan").length, 0);
  // gõ lý do ⇒ gửi
  reply = (m) => (m.path === "/api/tao-ho-so/tra-not-xac-nhan" ? { ok: true } : m.path === "/api/tao-ho-so/tra-not" ? { viec: ROWS.slice(0, 2), the: THE } : { loi: "x" });
  appState.root.querySelector("#debtReasonInput").value = "khách đổi ý";
  await clickWhere("[data-debt-go]");
  const sent = calls.find((c) => c.path === "/api/tao-ho-so/tra-not-xac-nhan").body;
  assert.deepEqual([sent.id, sent.hanhDong, sent.lyDo, sent.phien], ["pE", "bo-coc", "khách đổi ý", "phien-gia"]);
  assert.match(panelEl.innerHTML, /Đã ghi Khách E bỏ cọc\./);
  assert.match(panelEl.innerHTML, /Trả nốt · 2/);
});

test("thẻ Trả nốt: bấm giao dịch gợi ý ⇒ hỏi lại rồi mới ghi trả đủ kèm giao dịch; Quay lại không gọi máy chủ; Quản lý có Tạm dừng khoá", async () => {
  appState.render = drawCards;
  D.debts.data = { viec: ROWS, the: THE }; D.debts.at = Date.now();
  drawCards();
  await clickWhere("[data-debt-act]", (d) => d.debtAct === "tra-du" && d.debtGd);
  assert.match(panelEl.innerHTML, /Xác nhận đã trả đủ \(giao dịch 19\/12 10:20\)/);
  await clickWhere("[data-debt-back]");
  assert.doesNotMatch(panelEl.innerHTML, /Xác nhận đã trả đủ/);
  assert.equal(calls.length, 0);
  await clickWhere("[data-debt-act]", (d) => d.debtAct === "tra-du" && d.debtGd);
  reply = (m) => (m.path === "/api/tao-ho-so/tra-not-xac-nhan" ? { ok: true } : { viec: [], the: {} });
  await clickWhere("[data-debt-go]");
  const sent = calls.find((c) => c.path === "/api/tao-ho-so/tra-not-xac-nhan").body;
  assert.deepEqual([sent.id, sent.hanhDong, sent.gd], ["pB", "tra-du", { ngay: "2026-12-19", gio: "10:20", tien: 1400000 }]);
  // Quản lý
  appState.user = { id: "Q1", ten: "Quản Lý Giả", vai: "ql" };
  D.debts.data = { viec: ROWS, the: THE }; D.debts.msg = ""; D.debts.at = Date.now(); D.debts.user = "Q1";
  drawCards();
  assert.equal((panelEl.innerHTML.match(/>Tạm dừng khoá</g) || []).length, 1, "chỉ khoản Trả một phần quá hạn");
  assert.match(panelEl.innerHTML, /A09991 · Sales Giả/, "Quản lý thấy ai chốt");
  calls = [];
  reply = (m) => (m.path === "/api/tao-ho-so/tra-not-xac-nhan" ? { ok: true, choWeb: true } : { viec: [], the: {} });
  await clickWhere("[data-debt-act]", (d) => d.debtAct === "tam-dung");
  await clickWhere("[data-debt-go]");
  assert.match(panelEl.innerHTML, /Đã ghi tạm dừng khoá A09991\. Web Hồ sơ chưa tự khoá video, phần đó đang làm\./);
});

test("thầy 19/12: trả đủ lúc khoá đang tạm dừng ⇒ thẻ chỉ có Mở lại (Quản lý); mở lại báo khoảng trống từ–tới, hạn lùi, không tính bảo lưu", async () => {
  appState.render = drawCards;
  appState.user = { id: "Q1", ten: "Quản Lý Giả", vai: "ql" };
  const row = { id: "pC", ten: "Khách Xê", nguon: "Zalo", dien: "mot-phan", conLai: 0, han: "", conNgay: -9999, muc: "cho-mo-lai", maHoSo: "A09991",
    nguoi: { id: "S1", ten: "Sales Giả" }, goiY: [], deXuat: "mo-lai", tamDung: { tu: "2026-12-16", nguoi: "Quản Lý Giả" } };
  D.debts.data = { viec: [row], the: { pC: "Đã trả đủ · khoá tạm dừng từ 16/12, chờ Quản lý mở lại" } }; D.debts.at = Date.now(); D.debts.user = "Q1";
  drawCards();
  assert.match(panelEl.innerHTML, /<div class="muted">Đã trả đủ · khoá tạm dừng từ 16\/12, chờ Quản lý mở lại<\/div>/);
  assert.doesNotMatch(panelEl.innerHTML, />Đã trả đủ<|>Đổi hạn<|>Bỏ cọc<|>Tạm dừng khoá</);
  reply = (m) => (m.path === "/api/tao-ho-so/tra-not-xac-nhan" ? { ok: true, choWeb: true, dong: { viec: "mo-lai", tu: "2026-12-16", den: "2026-12-19", soNgay: 3 } } : { viec: [], the: {} });
  await clickWhere("[data-debt-act]", (d) => d.debtAct === "mo-lai");
  await clickWhere("[data-debt-go]");
  assert.match(panelEl.innerHTML, /Đã ghi mở lại khoá A09991\. Tạm dừng 16\/12–19\/12 \(3 ngày\): hạn kết thúc lùi 3 ngày, không tính bảo lưu\./);
  appState.user = { id: "S1", ten: "Sales Giả", vai: "sales" };
  D.debts.data = { viec: [row], the: {} }; D.debts.msg = ""; D.debts.at = Date.now(); D.debts.user = "S1";
  drawCards();
  assert.doesNotMatch(panelEl.innerHTML, /data-debt-act/, "Sales không có nút ở thẻ chờ mở lại");
});

test("Uỷ ban lượt 36 VƯỚNG 1: đổi người trên cùng trang ⇒ khối Trả nốt của người trước mất ngay, hỏi lại bằng người mới; câu trả lời muộn của người trước bị bỏ; ↻ hỏi lại", async () => {
  appState.render = drawCards;
  let lan = 0;
  reply = (m) => (m.path === "/api/tao-ho-so/tra-not" ? (lan++, { viec: appState.user.id === "S1" ? ROWS : [], the: THE }) : { loi: "x" });
  drawCards(); await settle(); drawCards();
  assert.match(panelEl.innerHTML, /Trả nốt · 3/);
  D.debts.msg = "Đã ghi Khách E bỏ cọc.";
  appState.user = { id: "S2", ten: "Sales Hai Giả", vai: "sales" };
  drawCards();
  assert.equal(panelEl.innerHTML, "", "không còn danh sách, câu báo của người trước");
  await settle(); drawCards();
  assert.equal(lan, 2, "hỏi lại ngay cho người mới, không đợi 60 giây");
  assert.equal(panelEl.innerHTML, "");
  // câu trả lời của người trước về muộn sau khi đã đổi người ⇒ bỏ
  appState.user = { id: "S1", ten: "Sales Giả", vai: "sales" };
  let tra; reply = (m) => new Promise((r) => { tra = () => r({ viec: ROWS, the: THE }); });
  drawCards(); await settle();
  appState.user = { id: "S2", ten: "Sales Hai Giả", vai: "sales" };
  reply = () => ({ viec: [], the: {} });
  drawCards(); await settle();
  tra(); await settle(); drawCards();
  assert.equal(panelEl.innerHTML, "", "danh sách của S1 về muộn không hiện cho S2");
  // ↻ trong khối Trả nốt hỏi lại ngay
  appState.user = { id: "S1", ten: "Sales Giả", vai: "sales" };
  lan = 0; reply = (m) => (m.path === "/api/tao-ho-so/tra-not" ? (lan++, { viec: ROWS, the: THE }) : { loi: "x" });
  drawCards(); await settle(); drawCards();
  assert.equal(lan, 1);
  await clickWhere("[data-debt-reload]");
  assert.equal(lan, 2);
});

test("Uỷ ban lượt 36 ĐẸP: Sửa phiếu không còn hiện dòng Thanh toán cũ (máy chủ viết lại khi lưu); phiếu đã chốt vẫn hiện dòng đó", async () => {
  appState.render = () => { elements.clear(); renderClosingSlip(panelEl, CONV); };
  const state = getSalesState(CONV);
  state.slip = { data: { trang: "NHO", nguon: "Page nhỏ", conv: CONV, ten: "Khách Giả", dauChot: true, hanTraNotGoc: "2027-01-18", deXuat: { sdt: [], gmail: [] },
    daChot: { id: "p1", luc: "2026-12-19T04:00:00.000Z", nguoi: "Sales Giả", daNoi: false, phieu: { sdt: "0966666666", gmail: "khach.gia@example.com", xung: "chị", goi: "20W", hocPhi: 2540000, thanhTien: 2540000,
      thanhToan: "coc", daTra: 500000, conLai: 2040000, hanTraNot: "2027-01-18",
      ghiChuDong: [{ loai: "thanh-toan", noiDung: "Cọc 500.000đ, còn 2.040.000đ, hạn 18/01" }, { loai: "van-don", noiDung: "giao sau 17h" }] } } } };
  state.slipForm = null;
  appState.render();
  assert.match(panelEl.innerHTML, /Cọc 500\.000đ, còn 2\.040\.000đ, hạn 18\/01/, "phiếu đã chốt hiện dòng Thanh toán");
  appState.root.querySelector("#editSlipBtn").onclick({}); appState.render();
  assert.doesNotMatch(panelEl.innerHTML, /Cọc 500\.000đ, còn 2\.040\.000đ/, "đang sửa: không còn dòng số cũ");
  assert.match(panelEl.innerHTML, /giao sau 17h/, "dòng Sales gõ vẫn còn");
  assert.match(panelEl.innerHTML, /data-pay="coc" aria-pressed="true"/);
});
