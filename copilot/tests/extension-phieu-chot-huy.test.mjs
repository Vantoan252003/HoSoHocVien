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
  deXuat: { sdt: ["0966666666"], sdtTuTin: true, gmail: ["khach.gia@example.com"], diaChi: "", khuVuc: "" },
  daChot: daChot && { id: "phieu1", luc: "2026-12-19T04:00:00.000Z", nguoi: "Sales Giả", phieu: { sdt: "0966666666", gmail: "khach.gia@example.com", xung: "chị" }, daNoi: false, ...daChot } });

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

test("Uỷ ban lượt 26c bước 5: Chốt gửi kèm phiếu khung đang thấy; người khác đã chốt ⇒ không lưu, câu báo đỏ, tự đọc lại; người khác đã huỷ ⇒ báo ai huỷ", async () => {
  const state = getSalesState(CONV);
  state.slip = { data: slipData({}) };
  draw();
  await press("editSlipBtn");
  reply = (m) => (m.path === "/api/tao-ho-so/phieu-chot" ? { loi: "Sales Hai đã chốt phiếu này lúc 19/12 11:40. Xem lại phiếu, cần đổi thì bấm Sửa phiếu.", doiLai: true }
    : m.path === "/api/tao-ho-so/phieu-de-xuat" ? slipData({ id: "phieu1", luc: "2026-12-19T04:40:00.000Z", nguoi: "Sales Hai" }) : { loi: "không có" });
  appState.root.querySelector("#slipPhoneInput").value = "0966666666"; // ô trên trang giả: khung đọc lại chữ trong ô khi bấm Chốt
  appState.root.querySelector("#slipGmailInput").value = "khach.gia@example.com";
  appState.root.querySelector("#slipNoteText0").value = "gọi trước khi giao"; // 19/12 câu 28: ghi chú là các dòng có loại
  await press("closeSlipBtn");
  await settle(); draw();
  const chot = calls.find((m) => m.path === "/api/tao-ho-so/phieu-chot");
  assert.deepEqual(chot.body.nen, { id: "phieu1", luc: "2026-12-19T04:00:00.000Z" }, "gửi đúng phiếu khung đang thấy");
  assert.ok(calls.some((m) => m.path === "/api/tao-ho-so/phieu-de-xuat"), "tự đọc lại");
  assert.match(panelEl.innerHTML, /Đã chốt phiếu[^<]*· Sales Hai/);
  assert.match(panelEl.innerHTML, /class="error-text">Sales Hai đã chốt phiếu này lúc 19\/12 11:40/);
  // Uỷ ban lượt 27: chữ vừa gõ không mất; chỉ hiện ô khác với phiếu của người kia
  assert.match(panelEl.innerHTML, /Bản vừa gõ, chưa lưu: Ghi chú: <b>gọi trước khi giao<\/b><\/div>/);
  // 27b: bấm Sửa phiếu (lúc cần gõ lại) thì dòng "Bản vừa gõ" vẫn còn, câu đỏ tắt
  await press("editSlipBtn");
  assert.match(panelEl.innerHTML, /Bản vừa gõ, chưa lưu: Ghi chú: <b>gọi trước khi giao<\/b>/);
  assert.doesNotMatch(panelEl.innerHTML, /đã chốt phiếu này lúc/);
  await press("cancelSlipEditBtn");
  // lượt 32 (sổ nợ Uỷ ban 27c): bấm Huỷ phiếu chỉ mở câu hỏi, dòng "Bản vừa gõ" còn; Quay lại thì chữ vẫn đó
  await press("dropSlipBtn");
  assert.match(panelEl.innerHTML, /Huỷ phiếu này\?/);
  assert.match(panelEl.innerHTML, /Bản vừa gõ, chưa lưu: Ghi chú: <b>gọi trước khi giao<\/b>/, "đang hỏi: dòng còn");
  await press("dropSlipNoBtn");
  assert.match(panelEl.innerHTML, /Bản vừa gõ, chưa lưu: Ghi chú: <b>gọi trước khi giao<\/b>/, "Quay lại: chữ không mất");
  assert.ok(!calls.some((m) => m.path === "/api/tao-ho-so/phieu-huy"), "chưa huỷ gì");
  await press("rereadSlipBtn");
  await settle(); draw();
  assert.doesNotMatch(panelEl.innerHTML, /đã chốt phiếu này lúc|Bản vừa gõ/, "Đọc lại ⇒ tắt câu báo");

  // người khác huỷ trước: Huỷ ⇒ câu báo ai huỷ (không đỏ), về phiếu chưa lưu
  calls = [];
  reply = (m) => (m.path === "/api/tao-ho-so/phieu-huy" ? { loi: "Sales Hai đã huỷ phiếu này lúc 19/12 11:42.", daHuy: true }
    : m.path === "/api/tao-ho-so/phieu-de-xuat" ? slipData(null) : { loi: "không có" });
  G.markConversationHandled(CONV, "phieu-chot");
  await press("dropSlipBtn");
  getSalesState(CONV).slipKept = { ghiChu: "chữ chưa lưu" }; // có dòng "Bản vừa gõ" lúc bấm Huỷ
  await press("dropSlipYesBtn");
  await settle(); draw();
  assert.equal(getSalesState(CONV).slipKept, null, "Huỷ đã xác nhận ⇒ tắt dòng Bản vừa gõ");
  assert.match(panelEl.innerHTML, /class="muted">Sales Hai đã huỷ phiếu này lúc 19\/12 11:42\./);
  assert.doesNotMatch(panelEl.innerHTML, /Đã chốt phiếu/);
  assert.equal(G.isConversationHandled(CONV), false);
});

test("19/12 câu 28: Ghi chú là các dòng có loại — máy gán sẵn, Sales đổi loại, gõ thêm dòng; Chốt gửi đủ các dòng; phiếu đã chốt hiện theo loại; Page lớn nhận đúng các dòng", async () => {
  const state = getSalesState(CONV);
  const data = slipData(null);
  data.deXuat.ghiChuDong = [{ loai: "van-don", noiDung: "giao sau 17h" }];
  data.deXuat.xungHo = { x: "chị", tu: "hồ sơ" }; // xưng hô bắt buộc trước khi Chốt (lấy từ hồ sơ thì không cần bấm "đúng")
  state.slip = { data };
  draw();
  assert.match(panelEl.innerHTML, /<select id="slipNoteType0"[^>]*>[^]*?<option value="van-don" selected>Vận đơn<\/option>/);
  assert.match(panelEl.innerHTML, /id="slipNoteText0"[^>]*value="giao sau 17h"/);
  assert.match(panelEl.innerHTML, /id="slipNoteText1"[^>]*value=""/, "luôn có một dòng trống để gõ thêm");
  assert.doesNotMatch(panelEl.innerHTML, /slipNoteText2/);
  for (const [value, label] of [["", "Tự xếp"], ["van-don", "Vận đơn"], ["thanh-toan", "Thanh toán"], ["don-hoc", "Đơn-học"], ["khac", "Khác"]])
    assert.match(panelEl.innerHTML, new RegExp(`<option value="${value}"( selected)?>${label}</option>`));
  appState.root.querySelector("#slipNoteText0").value = "giao sau 17h"; // trang giả không tự lấy value="…" trong HTML như trình duyệt
  appState.root.querySelector("#slipNoteType0").value = "khac"; // Sales đổi loại
  appState.root.querySelector("#slipNoteText1").value = "Cọc 500k, trả nốt 15/01"; // dòng mới, để máy xếp loại
  reply = (m) => (m.path === "/api/tao-ho-so/phieu-chot" ? { ok: true, id: "phieu1" }
    : m.path === "/api/tao-ho-so/phieu-de-xuat" ? slipData({ phieu: { sdt: "0966666666", gmail: "khach.gia@example.com", xung: "chị", ghiChu: "giao sau 17h; Cọc 500k, trả nốt 15/01",
      ghiChuDong: [{ loai: "khac", noiDung: "giao sau 17h" }, { loai: "thanh-toan", noiDung: "Cọc 500k, trả nốt 15/01" }] } }) : { loi: "không có" });
  appState.root.querySelector("#slipPhoneInput").value = "0966666666";
  await press("closeSlipBtn");
  await settle(); draw();
  const chot = calls.find((m) => m.path === "/api/tao-ho-so/phieu-chot");
  assert.deepEqual(chot.body.phieu.ghiChuDong, [{ loai: "khac", noiDung: "giao sau 17h" }, { loai: "", noiDung: "Cọc 500k, trả nốt 15/01" }]);
  assert.equal(chot.body.phieu.ghiChu, "giao sau 17h; Cọc 500k, trả nốt 15/01", "máy chủ bản cũ vẫn đọc được");
  if (!/Đã chốt phiếu/.test(panelEl.innerHTML)) { state.slip = { data: reply({ path: "/api/tao-ho-so/phieu-de-xuat" }) }; state.slipForm = null; draw(); }
  assert.match(panelEl.innerHTML, /Ghi chú<\/[^>]+>[^]*?<b>giao sau 17h<\/b>/);
  assert.match(panelEl.innerHTML, /Thanh toán<\/[^>]+>[^]*?<b>Cọc 500k, trả nốt 15\/01<\/b>/);
  assert.doesNotMatch(panelEl.innerHTML, /slipNoteText/, "phiếu đã chốt chỉ xem");

  // Page lớn: phiếu mang các dòng sang form Tạo hồ sơ; "không phải khách này" thì bỏ đúng các dòng đó
  const { applySlip, dropSlip } = await import("../extension/content/sales/handover-flow.js");
  const flow = {};
  applySlip(flow, { id: "phieu1", nguon: "Page nhỏ", luc: "2026-12-19T04:00:00.000Z", phieu: { ghiChu: "x", ghiChuDong: [{ loai: "thanh-toan", noiDung: "Cọc 500k" }] } }, undefined, true);
  assert.deepEqual(flow.ghiChuDong, [{ loai: "thanh-toan", noiDung: "Cọc 500k" }]); assert.equal(flow.ghiChu, "Cọc 500k");
  dropSlip(flow);
  assert.deepEqual([flow.ghiChu, flow.ghiChuDong], ["", []]);
  // Uỷ ban lượt 32: dòng Sales gõ thêm sau khi phiếu điền thì "không phải khách này" không xoá
  const f2 = {};
  applySlip(f2, { id: "phieu1", nguon: "Page nhỏ", luc: "2026-12-19T04:00:00.000Z", phieu: { ghiChuDong: [{ loai: "thanh-toan", noiDung: "Cọc 500k" }] } }, undefined, true);
  f2.ghiChuDong.push({ loai: "van-don", noiDung: "gọi trước khi giao" });
  dropSlip(f2);
  assert.deepEqual(f2.ghiChuDong, [{ loai: "van-don", noiDung: "gọi trước khi giao" }]); assert.equal(f2.ghiChu, "gọi trước khi giao");
  // phiếu chốt trước 19/12 chỉ có chuỗi ⇒ một dòng, loại để máy xếp
  const cu = {};
  applySlip(cu, { id: "p0", nguon: "Page nhỏ", luc: "2026-12-18T04:00:00.000Z", phieu: { ghiChu: "người nhận là Dung" } }, undefined, true);
  assert.deepEqual(cu.ghiChuDong, [{ loai: "", noiDung: "người nhận là Dung" }]);
});
