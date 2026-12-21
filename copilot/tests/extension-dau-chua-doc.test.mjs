// 18/12 ảnh thầy ("đây là cách phân biệt giữa đọc và chưa đọc"): dòng chưa đọc có chấm ĐỎ ghi số ở ảnh đại diện.
// Nhận theo hình (ô lá chỉ có số, nền đỏ), không theo tên lớp. Đồ giả, không có tên hay số thật.
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.document ??= { querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, hidden: false };
const { readRowUnread } = await import("../extension/content/shared/pancake-dom.js");

function el(text, bg = "rgba(0, 0, 0, 0)", kids = []) {
  const node = { text, bg, kids, parentElement: null, childElementCount: kids.length };
  kids.forEach((k) => { k.parentElement = node; });
  node.textContent = kids.length ? kids.map((k) => k.textContent).join("") : text;
  return node;
}
const all = (n) => n.kids.flatMap((k) => [k, ...all(k)]);
function row(...kids) {
  const box = el("", "rgb(240, 240, 240)", kids);
  box.querySelectorAll = () => all(box);
  box.querySelector = () => null;
  box.matches = () => false;
  return box;
}
globalThis.getComputedStyle = (n) => ({ backgroundColor: n.bg });

test("chấm đỏ có số '1' (nền đỏ ở chính ô số hoặc ô bọc) ⇒ chưa đọc", () => {
  assert.equal(readRowUnread(row(el("Khách Giả"), el("", "rgb(0,0,0,0)", [el("1", "rgb(229, 57, 53)")]), el("16.12"))), true);
  assert.equal(readRowUnread(row(el("Khách Giả"), el("", "rgb(244, 67, 54)", [el("12")]))), true, "nền đỏ ở ô bọc");
  assert.equal(readRowUnread(row(el("", "rgb(255, 59, 48)", [el("99+")]))), true);
});

test("không có chấm đỏ ⇒ đã đọc; số không nền đỏ (giờ, ngày, chấm màu khác) không tính", () => {
  assert.equal(readRowUnread(row(el("Khách Giả"), el("12:01"), el("16.12"))), false);
  assert.equal(readRowUnread(row(el("2", "rgb(156, 39, 176)"))), false, "chấm tím có số");
  assert.equal(readRowUnread(row(el("", "rgb(229, 57, 53)"))), false, "chấm đỏ không có số (nhãn màu)");
  assert.equal(readRowUnread(row(el("1", "rgba(229, 57, 53, 0.2)"))), false, "đỏ rất nhạt (nền rê chuột)");
  assert.equal(readRowUnread(row(el("Lớp 1 kèm 1", "rgb(229, 57, 53)"))), false, "chữ có số nhưng không chỉ là số");
});

test("dòng của trang thử có lớp giả vẫn nhận; khung không đọc được ⇒ null", () => {
  const box = row(el("Khách Giả"));
  box.matches = (sel) => sel.split(",").map((x) => x.trim()).includes(".tro-ly-thu-chua-doc");
  assert.equal(readRowUnread(box), true);
  assert.equal(readRowUnread(null), null);
});

test("loại hội thoại áp dụng: riêng 3 page + nhóm Zalo; KHÔNG bình luận (mã 3 phần), nhóm Messenger, loại lạ", async () => {
  const { isUnreadGuardConversation } = await import("../extension/content/shared/pancake-dom.js");
  for (const id of ["900000000000001_1", "pzl_u_700000000000001_2", "pzl_g_700000000000001_3"]) assert.equal(isUnreadGuardConversation(id), true, id);
  for (const id of ["900000000000001_111_222", "t_700000000000009", "900000000000001_t_7", "pzl_x_700000000000001_1", "", null])
    assert.equal(isUnreadGuardConversation(id), false, String(id));
});

test("nhóm Zalo đang mở (dòng chọn ở cột trái) được nhận; Checklist dùng chung vẫn không nhận nhóm", async () => {
  const D = await import("../extension/content/shared/pancake-dom.js");
  const saved = globalThis.document.querySelector;
  const box = { id: "pzl_g_700000000000001_3", parentElement: null };
  const selected = { id: "", parentElement: box, closest: () => box };
  globalThis.document.querySelector = () => selected;
  try {
    assert.equal(D.getActiveUnreadGuardConversationId(), "pzl_g_700000000000001_3");
    assert.equal(D.getActiveZaloConversationId(), null);
  } finally { globalThis.document.querySelector = saved; }
});

test("Uỷ ban lượt 12, Pancake thật: lớp 'unread' trên .conversation-list-item là dấu chính; chấm đỏ cách ô số 3 lớp vẫn nhận", () => {
  const box = row(el("Khách Giả"));
  box.querySelector = (sel) => (sel.includes(".conversation-list-item.unread") ? {} : null);
  assert.equal(readRowUnread(box), true, "có lớp unread");
  // span số (trong suốt) → span → bdi → sup nền đỏ
  const so = el("1"), onlyUnit = el("", "rgba(0, 0, 0, 0)", [so]), bdi = el("", "rgba(0, 0, 0, 0)", [onlyUnit]);
  const sup = el("", "rgb(255, 77, 79)", [bdi]);
  assert.equal(readRowUnread(row(el("Khách Giả"), sup)), true, "chấm đỏ 3 lớp bọc");
  assert.equal(readRowUnread(row(el("Khách Giả"), el("12:01"))), false, "không lớp unread, không chấm đỏ ⇒ đã đọc");
});

test("ca mở ngay lúc tải: khung dòng là tổ tiên gần nhất có mã hội thoại hợp lệ, không phải div[id] đầu tiên", async () => {
  const { conversationBoxOf } = await import("../extension/content/shared/pancake-dom.js");
  const outer = { id: "900000000000001_7", parentElement: null };
  const wrapper = { id: "rc-virtual-list-1", parentElement: outer }; // khung chứa có id lạ
  const item = { id: "", parentElement: wrapper };
  assert.equal(conversationBoxOf(item), outer);
  assert.equal(conversationBoxOf({ id: "", parentElement: { id: "search-panel", parentElement: null } }), null);
  assert.equal(conversationBoxOf(null), null);
});
