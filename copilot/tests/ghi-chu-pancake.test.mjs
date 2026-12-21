// Kiểm MÁY TỰ GHI GHI CHÚ PANCAKE lúc Sales Chốt (13/12/2026, thầy duyệt "Có, gắn vào"). Chạy: npm test
// Mã thật server/ghi-chu-pancake.mjs chạy trong hộp cát với Pancake GIẢ (globalThis.__PANCAKE_FETCH). Không gọi Pancake thật.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const PAGE = "999";
const H = hopCat(["server/ghi-chu-pancake.mjs"], {
  "lib/ai.mjs": `export const env = { PANCAKE_PAGE_LON_ID: "${PAGE}", PANCAKE_PAGE_LON_TOKEN: "tk-gia" };\n`,
});
const M = await H.nap("server/ghi-chu-pancake.mjs");
after(() => { delete globalThis.__PANCAKE_FETCH; H.don(); });

let goi, notes, khach;
beforeEach(() => {
  goi = []; notes = [{ id: "n1", message: "khách hỏi giá" }, { id: "n0", message: "A01234 cũ", removed_at: "2026-01-01" }]; khach = [{ id: "pc-1" }];
  globalThis.__PANCAKE_FETCH = async (url, init = {}) => {
    goi.push({ url, method: init.method || "GET", body: init.body ? JSON.parse(init.body) : null });
    if (/\/messages\?/.test(url)) return { ok: true, status: 200, json: async () => ({ success: true, customers: khach, notes }) };
    if (/\/page_customers\/pc-1\/notes\?/.test(url) && init.method === "POST") return { ok: true, status: 200, json: async () => ({ success: true, note_id: "moi-1" }) };
    return { ok: false, status: 404, json: async () => null };
  };
});
const AI = { id: "NS16", ten: "Sales 1", vai: "sales" };
const DONG = "A09999 (14/12/2026 - 02/05/2027) - GRADE 1";

test("Ghi một ghi chú mới đúng khách, chỉ mã khoá; chỉ POST, không xoá/sửa gì", async () => {
  const r = await M.ghiChuPancake({ conv: PAGE + "_1", dong: DONG }, AI);
  assert.deepEqual(r, { ok: true, noteId: "moi-1" });
  const ghi = goi.filter((g) => g.method !== "GET");
  assert.equal(ghi.length, 1);
  assert.equal(ghi[0].method, "POST");
  assert.match(ghi[0].url, /\/pages\/999\/page_customers\/pc-1\/notes\?/);
  assert.deepEqual(ghi[0].body, { message: "A09999" }); // 13/12 tối thầy: chỉ còn đúng mã khoá, dù bên gọi gửi dòng dài
});

test("Nhật ký ghi ai bấm, mã, kết quả; không có token", async () => {
  await M.ghiChuPancake({ conv: PAGE + "_2", dong: DONG }, AI);
  const fs = await import("node:fs");
  const t = fs.readFileSync(H.goc + "/data-private/ghi-chu-pancake/nhat-ky.jsonl", "utf8");
  assert.match(t, /"ai":"NS16"/); assert.match(t, /"ma":"A09999"/); assert.match(t, /"kq":"da-ghi"/);
  assert.doesNotMatch(t, /tk-gia/);
});

test("Ghi chú đã có mã này ⇒ không ghi thêm (bấm 2 lần không ra 2 dòng)", async () => {
  notes.push({ id: "n2", message: "<p>A09999 (14/12/2026 - 02/05/2027)</p>" });
  const r = await M.ghiChuPancake({ conv: PAGE + "_1", dong: DONG }, AI);
  assert.deepEqual(r, { ok: true, daCo: true });
  assert.equal(goi.filter((g) => g.method !== "GET").length, 0);
});

test("Ghi chú ĐÃ XOÁ có mã thì không tính là đã có", async () => {
  const r = await M.ghiChuPancake({ conv: PAGE + "_1", dong: "A01234 (chưa kích hoạt) - GRADE 1" }, AI);
  assert.equal(r.ok, true); assert.equal(r.noteId, "moi-1");
});

test("Từ chối: hội thoại page khác, dòng không có mã, dòng trống, không đúng 1 khách", async () => {
  assert.ok((await M.ghiChuPancake({ conv: "111_1", dong: DONG }, AI)).loi);
  assert.ok((await M.ghiChuPancake({ conv: PAGE + "_1", dong: "chưa có mã" }, AI)).loi);
  assert.ok((await M.ghiChuPancake({ conv: PAGE + "_1", dong: "" }, AI)).loi);
  khach = [{ id: "a" }, { id: "b" }];
  assert.ok((await M.ghiChuPancake({ conv: PAGE + "_1", dong: DONG }, AI)).loi);
  assert.equal(goi.filter((g) => g.method !== "GET").length, 0);
});

test("Chặn người chưa đăng nhập và vai không phải Sales/Quản lý (GV, CSKH)", async () => {
  for (const ai of [null, { id: "NS01", vai: "gv" }, { id: "NS05", vai: "cskh" }]) assert.ok((await M.ghiChuPancake({ conv: PAGE + "_1", dong: DONG }, ai)).loi);
  assert.equal(goi.length, 0); // không gọi Pancake lần nào
  assert.equal((await M.ghiChuPancake({ conv: PAGE + "_1", dong: DONG }, { id: "NS00", vai: "ql" })).ok, true);
});

test("Pancake lỗi ⇒ trả lỗi (tiện ích quay về điền sẵn), không ném", async () => {
  globalThis.__PANCAKE_FETCH = async () => ({ ok: false, status: 500, json: async () => null });
  const r = await M.ghiChuPancake({ conv: PAGE + "_1", dong: DONG }, AI);
  assert.ok(r.loi);
});
