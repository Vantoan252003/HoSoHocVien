// Kiểm GẮN TAG sau Tạo hồ sơ (13/12/2026 20:20 thầy: "Có, gắn giùm"). Chạy: npm test
// Mã thật server/gan-tag-ho-so.mjs trong hộp cát, Pancake GIẢ. Không đổi tag thật.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const PAGE = "999", CONV = PAGE + "_1";
const H = hopCat(["server/gan-tag-ho-so.mjs"], { "lib/ai.mjs": `export const env = { PANCAKE_PAGE_LON_ID: "${PAGE}", PANCAKE_PAGE_LON_TOKEN: "tk-gia" };\n` });
const M = await H.nap("server/gan-tag-ho-so.mjs");
globalThis.__GUI_TIN_NGU = 0;
after(() => { delete globalThis.__PANCAKE_FETCH; delete globalThis.__GUI_TIN_NGU; H.don(); });
const AI = { id: "NS16", ten: "Sales 1", vai: "sales" }, D = H.goc + "/data-private/tao-ho-so/";
let goi, hongLan, coSan, tenTag, dsCoTag;
beforeEach(() => {
  goi = []; hongLan = 0; coSan = []; tenTag = "HỌC VIÊN"; dsCoTag = [];
  fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
  fs.writeFileSync(D + "nhat-ky.jsonl", JSON.stringify({ khoaTrung: `${CONV}|hv@gmail.com|2026-12-13`, ma: "A09999" }) + "\n");
  globalThis.__PANCAKE_FETCH = async (url, init = {}) => {
    if (!init.method || init.method === "GET") {
      doc.push(url);
      if (/\/tags\?/.test(url) && !/conversations/.test(url)) return { ok: true, status: 200, json: async () => ({ success: true, tags: [{ id: 136, text: "BẢO LƯU " }, { id: 144, text: tenTag }] }) };
      if (/\/v2\/pages\/\d+\/conversations\?tags=144/.test(url)) return { ok: true, status: 200, json: async () => ({ success: true, conversations: dsCoTag.map((id) => ({ id, tags: [144], updated_at: new Date().toISOString() })) }) };
      return { ok: false, status: 404, json: async () => null };
    }
    const b = JSON.parse(init.body || "{}"); goi.push({ url, method: init.method, ...b });
    if (hongLan && goi.length === hongLan) return { ok: false, status: 500, json: async () => ({ success: false }) };
    coSan.push(b.tag_id); return { ok: true, status: 200, json: async () => ({ success: true, data: [...coSan] }) };
  };
  doc = [];
});
let doc = [];
const VAO = (them = {}) => ({ conv: CONV, ma: "A09999", loai: "moi", goi: "20W", bai: 1, ...them });

test("thầy 20:27: chỉ gắn ĐÚNG MỘT tag HỌC VIÊN (mới lẫn gia hạn), chỉ lệnh add, đúng Page lớn", async () => {
  const r = await M.ganTag(VAO(), AI);
  assert.equal(r.ok, true); assert.deepEqual(r.da, ["HỌC VIÊN"]); assert.deepEqual(r.deLai, []);
  assert.deepEqual(goi.map((g) => g.tag_id), [144]);
  assert.ok(goi.every((g) => g.action === "add" && g.method === "POST" && g.url.includes(`/pages/${PAGE}/conversations/${CONV}/tags`)));
  const nk = JSON.parse(fs.readFileSync(D + "gan-tag.jsonl", "utf8").trim());
  assert.equal(nk.ai, "NS16"); assert.equal(nk.ma, "A09999"); assert.deepEqual(nk.da, r.da);
  assert.equal((await M.ganTag(VAO({ loai: "gh", goi: "12W", bai: 7 }), AI)).da.join(), "HỌC VIÊN");
  assert.deepEqual(goi.map((g) => g.tag_id), [144, 144], "không gắn tag gói, không gắn tag Grade");
  assert.deepEqual(Object.values(M.TAG).map((t) => t.id), [144]);
});

test("không bao giờ gỡ tag, không nhận mã tag từ ngoài", async () => {
  await M.ganTag({ ...VAO(), action: "remove", tag_id: 136, tags: [136, 139] }, AI);
  assert.ok(goi.every((g) => g.action === "add" && g.tag_id === 144));
  const ma = fs.readFileSync(new URL("../server/gan-tag-ho-so.mjs", import.meta.url), "utf8");
  assert.ok(!/action:\s*"remove"/.test(ma), "mã nguồn không có lệnh remove");
});

test("chặn: CSKH, ngoài Page lớn, hội thoại chưa tạo hồ sơ bằng nút Tạo hồ sơ", async () => {
  assert.match((await M.ganTag(VAO(), { ...AI, vai: "cskh" })).loi, /Chỉ Sales/);
  assert.match((await M.ganTag(VAO({ conv: "111_1" }), AI)).loi, /không thuộc Page lớn/);
  assert.match((await M.ganTag(VAO({ conv: PAGE + "_2" }), AI)).loi, /Không thấy hồ sơ vừa tạo/);
  assert.match((await M.ganTag(VAO({ ma: "A00001" }), AI)).loi, /Không thấy hồ sơ vừa tạo/);
  assert.equal(goi.length, 0);
});

test("Pancake lỗi ⇒ báo máy chưa gắn được, Sales gắn tay; máy không tự thử lại", async () => {
  hongLan = 1;
  const r = await M.ganTag(VAO(), AI);
  assert.match(r.loi, /Máy chưa gắn được tag HỌC VIÊN .*Sales gắn tay/); assert.equal(goi.length, 1, "máy không tự thử lại");
});

test("BÍ THƯ: hội thoại đã có tag HỌC VIÊN ⇒ không gửi lệnh nào", async () => {
  dsCoTag = [CONV];
  const r = await M.ganTag(VAO(), AI);
  assert.equal(r.ok, true); assert.deepEqual(r.da, []); assert.deepEqual(r.coSan, ["HỌC VIÊN"]); assert.equal(goi.length, 0);
});

test("BÍ THƯ: mã tag 144 trên Pancake không còn tên HỌC VIÊN (hoặc không đọc được danh sách) ⇒ dừng, không gắn", async () => {
  tenTag = "HẾT HẠN";
  const r = await M.ganTag(VAO(), AI);
  assert.match(r.loi, /tag mã 144 trên Pancake tên là "HẾT HẠN"/); assert.equal(goi.length, 0);
  tenTag = "học viên "; // khác hoa thường, thừa dấu cách vẫn là tag đó
  assert.equal((await M.ganTag(VAO(), AI)).ok, true);
});
