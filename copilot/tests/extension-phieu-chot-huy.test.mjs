// 19/12 thầy: "việc tạo phiếu chốt có thể nên có khả năng cancel dc", rồi "bỏ phần hoàn tác 10 giây của phiếu đi, chỉ cần có
// quyền cancel phiếu nếu muốn là dc", "đổi thành đã tạo hồ sơ màu xanh". Khung phiếu chốt (Page nhỏ / Zalo): nút Huỷ phiếu cạnh
// Sửa phiếu, hỏi lại một dòng "Huỷ phiếu này?" [Huỷ phiếu] [Quay lại]; không có Hoàn tác 10 giây. Phiếu đã dùng để tạo hồ sơ:
// không có nút, hiện "✓ Đã tạo hồ sơ A0xxxx". Mã thật của khung, máy chủ giả. Tên, số, mã đều giả.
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
const G = await import("../extension/content/shared/unread-guard.js");

const CONV = "555_1";
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };
const panelEl = { innerHTML: "", firstElementChild: null };
const elements = new Map();
const fakeEl = () => ({ value: "", dataset: {}, style: {}, classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, removeEventListener() {}, focus() {}, remove() {}, setSelectionRange() {}, scrollIntoView() {} });
// Trang giả: một phần tử có id trong HTML vừa vẽ thì tìm được, bấm được (onclick do khung gắn).
appState.root = {
  querySelector: (sel) => (sel.startsWith("#") && panelEl.innerHTML.includes(`id="${sel.slice(1)}"`) ? (elements.get(sel) || elements.set(sel, fakeEl()).get(sel)) : null),
  querySelectorAll: (sel) => { const el = appState.root.querySelector(sel); return el ? [el] : []; },
};
const draw = () => { elements.clear(); renderClosingSlip(panelEl, CONV); };
const press = async (id) => { const el = appState.root.querySelector(`#${id}`); assert.ok(el?.onclick, `có nút ${id}`); el.onclick({}); await settle(); draw(); };
const slipData = (daChot) => ({ trang: "NHO", nguon: "Page nhỏ", conv: CONV, ten: "Khách Giả", dauChot: true,
  deXuat: { sdt: ["0900000001"], sdtTuTin: true, gmail: ["khach.gia@example.com"], diaChi: "", khuVuc: "" },
  daChot: daChot && { id: "phieu1", luc: "2026-12-19T04:00:00.000Z", nguoi: "Sales Giả", phieu: { sdt: "0900000001", gmail: "khach.gia@example.com", xung: "chị" }, daNoi: false, ...daChot } });

beforeEach(() => {
  calls = [];
  appState.user = { id: "S1", ten: "Sales Giả", vai: "sales" };
  appState.activeConvId = CONV;
  appState.render = () => draw();
  const state = getSalesState(CONV);
  for (const k of Object.keys(state)) delete state[k];
});

test("chốt xong: không có Hoàn tác 10 giây; có Huỷ phiếu cạnh Sửa phiếu; bấm thì hỏi lại; Quay lại ⇒ không gọi máy chủ; Huỷ phiếu ⇒ huỷ", async () => {
  const state = getSalesState(CONV);
  state.slip = { data: slipData({}) };
  draw();
  assert.doesNotMatch(panelEl.innerHTML, /Hoàn tác|countdown-ring/);
  assert.match(panelEl.innerHTML, /id="editSlipBtn">Sửa phiếu<\/button><button id="dropSlipBtn" class="link-btn">Huỷ phiếu</);
  await press("dropSlipBtn");
  assert.match(panelEl.innerHTML, /Huỷ phiếu này\?.*id="dropSlipYesBtn"[^>]*>Huỷ phiếu<.*id="dropSlipNoBtn"[^>]*>Quay lại</s);
  assert.doesNotMatch(panelEl.innerHTML, /editSlipBtn/, "đang hỏi thì chỉ có hai nút trả lời");
  await press("dropSlipNoBtn");
  assert.equal(calls.length, 0, "Quay lại không gọi gì");
  assert.match(panelEl.innerHTML, /id="dropSlipBtn"/);

  reply = (m) => (m.path === "/api/tao-ho-so/phieu-huy" ? { ok: true } : m.path === "/api/tao-ho-so/phieu-de-xuat" ? slipData(null) : { loi: "không có" });
  G.markConversationHandled(CONV, "phieu-chot");
  await press("dropSlipBtn");
  await press("dropSlipYesBtn");
  const huy = calls.find((m) => m.path === "/api/tao-ho-so/phieu-huy");
  assert.deepEqual({ ...huy.body, phien: undefined }, { conv: CONV, id: "phieu1", phien: undefined });
  await settle(); draw();
  assert.match(panelEl.innerHTML, /Đã huỷ phiếu\./);
  assert.doesNotMatch(panelEl.innerHTML, /Đã chốt phiếu/);
  assert.equal(G.isConversationHandled(CONV), false, "không còn phiếu ⇒ hội thoại không còn tính là đã xử lý");
});

test("máy chủ từ chối ⇒ báo lỗi ngay trên phiếu, phiếu giữ nguyên; phiếu đã dùng ⇒ không có nút, hiện ✓ Đã tạo hồ sơ + mã, màu xanh", async () => {
  const state = getSalesState(CONV);
  state.slip = { data: slipData({}) };
  draw();
  // Uỷ ban lượt 26: Page lớn vừa tạo hồ sơ từ phiếu này ⇒ máy chủ chặn; khung đọc lại ngay, không còn nút Sửa / Huỷ, câu báo vẫn hiện
  reply = (m) => (m.path === "/api/tao-ho-so/phieu-huy" ? { loi: "Phiếu này đã dùng để tạo hồ sơ A09997, không huỷ được." }
    : m.path === "/api/tao-ho-so/phieu-de-xuat" ? slipData({ daNoi: true, maHoSo: "A09997" }) : { loi: "không có" });
  await press("dropSlipBtn");
  await press("dropSlipYesBtn");
  await settle(); draw();
  assert.ok(calls.some((m) => m.path === "/api/tao-ho-so/phieu-de-xuat"), "tự đọc lại");
  assert.match(panelEl.innerHTML, /Đã chốt phiếu/);
  assert.match(panelEl.innerHTML, /không huỷ được/);
  assert.match(panelEl.innerHTML, /✓ Đã tạo hồ sơ A09997/);
  assert.doesNotMatch(panelEl.innerHTML, /dropSlipBtn|editSlipBtn/, "không phải bấm Đọc lại mới hết nút");
  // Uỷ ban lượt 26b: câu báo đỏ tắt khi bấm Đọc lại, và khi đổi sang hội thoại khác rồi quay lại
  await press("rereadSlipBtn");
  await settle(); draw();
  assert.doesNotMatch(panelEl.innerHTML, /không huỷ được/, "Đọc lại ⇒ tắt câu báo");
  state.slipDropErr = "Phiếu này đã dùng để tạo hồ sơ A09997, không huỷ được.";
  draw();
  assert.match(panelEl.innerHTML, /không huỷ được/);
  const other = getSalesState("555_2");
  other.slip = { data: { ...slipData({}), conv: "555_2" } };
  renderClosingSlip(panelEl, "555_2");
  draw();
  assert.doesNotMatch(panelEl.innerHTML, /không huỷ được/, "đổi hội thoại rồi quay lại ⇒ đã tắt");

  state.slip = { data: slipData({ daNoi: true, maHoSo: "A09997" }) };
  state.slipForm = null;
  draw();
  assert.doesNotMatch(panelEl.innerHTML, /dropSlipBtn|editSlipBtn/);
  assert.match(panelEl.innerHTML, /<div class="handover-done">✓ Đã tạo hồ sơ A09997<\/div>/);
  assert.doesNotMatch(panelEl.innerHTML, /Đã tạo hồ sơ ở Page lớn/, "dòng chữ mờ cũ không còn");
});
