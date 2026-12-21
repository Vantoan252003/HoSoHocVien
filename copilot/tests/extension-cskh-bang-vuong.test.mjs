// 19/12 (BÍ THƯ giao, bảng vướng CSKH 14/12 nhóm C "khó dùng"; không đổi luật):
//  C3: CSKH thấy MỘT nút "Không nhắc người này", bốn cách (Ngưng, Tạm ngưng, Giãn, Gửi không tới) nằm sau nút đó; GV giữ hàng nút cũ.
//  C4: dãy câu và ‹ › nằm sau "Đổi câu" khi đang dùng câu máy chọn.
//  C6: máy mở người bằng ô tìm Pancake xong thì trả lại chữ NGƯỜI đã gõ; mã khoá Trợ lý gõ sót lại thì không điền lại
//      (EXTENSION 19/12). Giới hạn: đường cuối ?c_id= tải lại trang nên chữ đã gõ vẫn mất.
//  C7: HÔM NAY hiện 30 người một lần, có "Xem thêm".
// Mã thật của khung, trang Pancake giả, số hội thoại và mã khoá giả.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const A = "111_301";
let searched = false;
class FakeInput {
  #v = "";
  get value() { return this.#v; }
  set value(t) { this.#v = t; }
  dispatchEvent() {}
  focus() {}
}
globalThis.HTMLInputElement = FakeInput;
const searchInput = new FakeInput();
searchInput.form = { requestSubmit() { searched = /^A903/.test(searchInput.value); }, querySelector: () => null };
searchInput.parentElement = { querySelector: () => null };
let clicked = null;
globalThis.document = {
  hidden: false, body: {},
  querySelector: (s) => (s === "input.conversation-menu-search-input" ? searchInput : null),
  querySelectorAll: () => [],
  getElementById: (id) => (searched && id.startsWith("111_3") ? { querySelector: () => ({ click() { clicked = id; } }) } : null),
  addEventListener() {},
};
globalThis.location = { href: "https://pancake.vn/", search: "", pathname: "/" };
globalThis.MutationObserver = class { observe() {} disconnect() {} };
globalThis.chrome = {
  runtime: { id: "x", onMessage: { addListener() {} }, sendMessage: (m, done) => Promise.resolve({ loi: "không có" }).then(done) },
  storage: { local: { get: async () => ({}), set() {}, remove() {} } },
};

const { appState } = await import("../extension/content/shared/app-state.js");
const { openConversation } = await import("../extension/content/shared/pancake-dom.js");
const { reminderState } = await import("../extension/content/cskh/reminder-store.js");
const { renderReminderCard, bindReminderCard } = await import("../extension/content/cskh/reminder-card.js");
const { renderReminderTab } = await import("../extension/content/cskh/reminder-list.js");
const { renderTeacherReminderBlock } = await import("../extension/content/cskh/reminder-lock.js");
const { todayVietnamDayNumber } = await import("../extension/content/shared/dates.js");
const T = todayVietnamDayNumber();
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };
async function press(dataset) {
  const button = { dataset };
  appState.root = { querySelector: () => null, querySelectorAll: (w) => (w === "[data-reminder]" ? [button] : []) };
  bindReminderCard();
  button.onclick({});
  appState.root = null;
  await settle();
}
const person = (conv, extra = {}) => ({ conv, ten: "Học viên", ma: ["A90301"], nhom: "nay", im: 5, han: 5, dh: [], gianGC: [], khongGC: [], gian: null, don: null, cr: 0, xh: "chi", cau: { s: "ng", i: 1, ma: "ng1", vi: "" }, ...extra });

beforeEach(() => {
  appState.user = { ten: "CSKH", vai: "cskh" };
  appState.activeConvId = A;
  Object.assign(reminderState, { ds: { ngay: T, ds: [person(A)], dem: {}, day: { ng: "Nữ · giả", nm: "Nam · giả" } }, w: {}, tab: "nhac", mau: {} });
});

test("C3: CSKH chỉ thấy 'Không nhắc người này'; bấm thì hiện đủ bốn cách và Quay lại; GV vẫn giữ hàng nút cũ", async () => {
  const row = reminderState.ds.ds[0];
  let html = renderReminderCard(row);
  assert.match(html, /data-reminder="lock-menu">Không nhắc người này</);
  assert.doesNotMatch(html, /data-reminder="(stop|pause|space|gmail-manual)"/);
  await press({ reminder: "lock-menu" });
  html = renderReminderCard(row);
  for (const kind of ["stop", "pause", "space", "gmail-manual", "lock-cancel"]) assert.match(html, new RegExp(`data-reminder="${kind}"`), kind);
  await press({ reminder: "stop" });
  assert.match(renderReminderCard(row), /data-reminder="stop-confirm"/, "Ngưng nhắc vẫn hỏi lý do như cũ");
  await press({ reminder: "lock-cancel" });
  assert.match(renderReminderCard(row), /data-reminder="lock-menu"/);

  appState.user = { ten: "GV", vai: "gv" };
  html = renderTeacherReminderBlock();
  assert.match(html, /data-reminder="stop"/);
  assert.doesNotMatch(html, /lock-menu/);
});

test("C3 (Uỷ ban 19/12): thẻ CẦN XEM TRƯỚC KHI NHẮC cũng chỉ có 'Không nhắc người này' ở chân thẻ, không còn 'Ngưng nhắc · Gửi không tới?'", async () => {
  const row = person(A, { dh: [{ ma: "hv_hoi", nhan: "HV hỏi, chưa ai trả lời", muc: "do", n: 1, ai: "HV", goi: null, viec: null }] });
  reminderState.ds.ds = [row];
  Object.assign((reminderState.w[A] ||= {}), { tuSoan: true, txt: "Câu giả", goc: { tt: "ok", cau: [] } });
  let html = renderReminderCard(row);
  assert.match(html, /CẦN XEM TRƯỚC KHI NHẮC/);
  assert.match(html, /reminder-footer"><button class="link-btn" data-reminder="lock-menu">Không nhắc người này</);
  assert.doesNotMatch(html, /data-reminder="(stop|gmail-manual)"/);
  await press({ reminder: "lock-menu" });
  html = renderReminderCard(row);
  for (const kind of ["stop", "gmail-manual", "lock-cancel"]) assert.match(html, new RegExp(`data-reminder="${kind}"`), kind);
});

test("C4: câu máy chọn ⇒ không có dãy câu và ‹ ›, chỉ 'Đổi câu'; bấm thì hiện lại", async () => {
  const row = reminderState.ds.ds[0];
  let html = renderReminderCard(row);
  assert.match(html, /data-reminder="change-sentence">Đổi câu</);
  assert.doesNotMatch(html, /series-chips|data-reminder="(prev|next)"/);
  assert.match(html, /data-reminder="fill-template"/, "nút Điền vẫn còn");
  await press({ reminder: "change-sentence" });
  html = renderReminderCard(row);
  assert.match(html, /series-chips[\s\S]*data-series="ng"[\s\S]*data-reminder="prev"[\s\S]*data-reminder="next"/);
  assert.doesNotMatch(html, /change-sentence/);
});

test("C7: HÔM NAY hiện 30 người, có 'Xem thêm 10 người'; số đầu nhóm vẫn đủ 40", () => {
  reminderState.ds.ds = Array.from({ length: 40 }, (_, i) => person(`111_${400 + i}`, { ma: [`A9${String(400 + i)}`] }));
  appState.activeConvId = null;
  const html = renderReminderTab();
  assert.match(html, /HÔM NAY · 40/);
  assert.equal((html.match(/data-open-conv="111_4\d\d"/g) || []).length, 30);
  assert.match(html, /data-more="nay">Xem thêm 10 người/);
});

test("C6: mở người bằng ô tìm ⇒ xong thì ô tìm trả lại chữ người đã gõ; ô trống thì vẫn để trống", async () => {
  searchInput.value = "chữ người gõ";
  searched = false;
  await openConversation(A, "A90301");
  assert.equal(clicked, A);
  assert.equal(searchInput.value, "chữ người gõ");
  searchInput.value = "";
  searched = false;
  clicked = null;
  await openConversation(A, "A90301");
  assert.equal(clicked, A);
  assert.equal(searchInput.value, "");
  // Pancake không có nút xoá và giữ lại mã Trợ lý vừa gõ: lần mở sau KHÔNG điền lại mã đó (cột trái không kẹt người cũ).
  searchInput.value = "A90301";
  await openConversation("111_302", "A90302");
  assert.equal(clicked, "111_302");
  assert.equal(searchInput.value, "", "mã do Trợ lý gõ không phải chữ của người");
  // Người gõ chữ của mình sau đó thì vẫn được trả lại.
  searchInput.value = "tên khách";
  await openConversation(A, "A90301");
  assert.equal(searchInput.value, "tên khách");
});
