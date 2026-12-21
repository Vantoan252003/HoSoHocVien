// 19/12 thầy, tinh gọn khung CSKH: CẦN LƯU Ý + Bảo lưu chỉ ở tab Học viên ("nằm ở bên tab học viên là đủ rồi");
// "Gửi yêu cầu cho GV" và dòng "Đã gửi GV · N đang chờ" chỉ ở tab Học viên ("Cắt cả 3", mục A chỗ 1).
// Không mất nút: đang trong 10 giây Hoàn tác, đang mở ô "Dặn GV" hay có câu báo thì khối vẫn hiện ở tab đang đứng.
// Mã thật của khung, trang giả, số hội thoại giả.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

globalThis.document = { hidden: false, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {} };
globalThis.location = { href: "https://pancake.vn/", search: "", pathname: "/" };
globalThis.MutationObserver = class { observe() {} disconnect() {} };
globalThis.chrome = {
  runtime: { id: "x", sendMessage: (m, done) => Promise.resolve({ loi: "không có" }).then(done), onMessage: { addListener() {} } },
  storage: { local: { get: async () => ({}), set() {}, remove() {} }, onChanged: { addListener() {} } },
};

const { appState } = await import("../extension/content/shared/app-state.js");
const { checklist } = await import("../extension/content/checklist/checklist-store.js");
await import("../extension/content/checklist/checklist-view.js");
const { renderAskGvForTab } = await import("../extension/content/cskh/panel.js");
const { reminderState } = await import("../extension/content/cskh/reminder-store.js");

const CONV = "111_9";
beforeEach(() => {
  Object.assign(appState, { user: { id: "C1", ten: "CSKH 1", vai: "cskh" }, viewAs: null, activeConvId: CONV });
  Object.assign(checklist, { pending: null, ask: null, msg: "", showCskhSent: false });
  checklist.data = {
    thu: false, trangId: {}, moi: null,
    yeuCau: [{ conv: CONV, trang: "LON", ten: "HV giả", viec: "gap", cacViec: ["gap"], tt: "giu", tenGv: "GV giả", han: Date.now() + 30 * 60e3, nho: { ai: "CSKH 1", luc: Date.now(), ghi: "" }, coRut: true, xong: null }],
  };
});

test("Việc hôm nay, Nhắc trả bài: không còn dòng Đã gửi GV; Học viên: khối đủ nút và danh sách đã gửi", () => {
  for (const tab of ["viec", "nhac"]) {
    reminderState.tab = tab;
    assert.equal(renderAskGvForTab(), "", tab);
  }
  reminderState.tab = "hv";
  assert.match(renderAskGvForTab(), /Gửi yêu cầu cho GV[\s\S]*data-ask="gap"[\s\S]*Yêu cầu đã gửi GV · 1 đang chờ/);
});

test("Đang 10 giây Hoàn tác, đang mở ô Dặn GV hay có câu báo: khối vẫn hiện ở tab đang đứng (không mất nút)", () => {
  reminderState.tab = "viec";
  checklist.pending = { conv: CONV, kind: "gap", luc: Date.now() };
  assert.match(renderAskGvForTab(), /askCancelSend[^>]*>Hoàn tác/);
  checklist.pending = { conv: "111_8", kind: "gap", luc: Date.now() };
  assert.equal(renderAskGvForTab(), "", "Hoàn tác của hội thoại khác không hiện ở đây");
  checklist.pending = null;
  checklist.ask = { conv: CONV, kind: "gap", note: "" };
  assert.match(renderAskGvForTab(), /id="askNote"/);
  checklist.ask = null;
  checklist.msg = "Chưa gửi được";
  assert.match(renderAskGvForTab(), /Chưa gửi được/);
});
