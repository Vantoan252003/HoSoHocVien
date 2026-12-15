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
let goi, hongLan, coSan, tenTag, tenDH, dsCoTag, dsCoDH;
const DH = H.goc + "/data-private/dong-hanh/";
const taoDH = (ma) => fs.writeFileSync(D + "nhat-ky.jsonl", JSON.stringify({ khoaTrung: `${CONV}|hv@gmail.com|2026-12-15`, ma, dongHanh: true }) + "\n");
beforeEach(() => {
  goi = []; hongLan = 0; coSan = []; tenTag = "HỌC VIÊN"; tenDH = "Đồng hành"; dsCoTag = []; dsCoDH = [];
  fs.rmSync(DH, { recursive: true, force: true }); fs.mkdirSync(DH, { recursive: true });
  fs.writeFileSync(DH + "duoc-len.json", JSON.stringify({ ma: ["A09998"] }));
  fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
  fs.writeFileSync(D + "nhat-ky.jsonl", JSON.stringify({ khoaTrung: `${CONV}|hv@gmail.com|2026-12-13`, ma: "A09999" }) + "\n");
  globalThis.__PANCAKE_FETCH = async (url, init = {}) => {
    if (!init.method || init.method === "GET") {
      doc.push(url);
      if (/\/tags\?/.test(url) && !/conversations/.test(url)) return { ok: true, status: 200, json: async () => ({ success: true, tags: [{ id: 136, text: "BẢO LƯU " }, { id: 144, text: tenTag }, { id: 189, text: tenDH }] }) };
      if (/\/v2\/pages\/\d+\/conversations\?tags=144/.test(url)) return { ok: true, status: 200, json: async () => ({ success: true, conversations: dsCoTag.map((id) => ({ id, tags: [144], updated_at: new Date().toISOString() })) }) };
      if (/\/v2\/pages\/\d+\/conversations\?tags=189/.test(url)) return { ok: true, status: 200, json: async () => ({ success: true, conversations: dsCoDH.map((id) => ({ id, tags: [189], updated_at: new Date().toISOString() })) }) };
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
  assert.deepEqual(Object.values(M.TAG).map((t) => t.id), [144, 189]);
});

test("không bao giờ gỡ tag, không nhận mã tag từ ngoài", async () => {
  await M.ganTag({ ...VAO(), action: "remove", tag_id: 136, tags: [136, 139] }, AI);
  assert.ok(goi.every((g) => g.action === "add" && g.tag_id === 144));
  await M.ganTag({ ...VAO(), dongHanh: true, tag_id: 189 }, AI); // lệnh gắn tag tự xin tag Đồng hành ⇒ không nhận
  assert.ok(goi.every((g) => g.tag_id === 144));
  const ma = fs.readFileSync(new URL("../server/gan-tag-ho-so.mjs", import.meta.url), "utf8");
  assert.ok(!/action:\s*"remove"/.test(ma), "mã nguồn không có lệnh remove");
});

test("chặn: CSKH, ngoài Page lớn, hội thoại chưa tạo hồ sơ bằng nút Tạo hồ sơ", async () => {
  assert.match((await M.ganTag(VAO(), { ...AI, vai: "cskh" })).loi, /Chỉ Sales/);
  const ngoai = await M.ganTag(VAO({ conv: "111_1" }), AI);
  assert.match(ngoai.loi, /không thuộc Page lớn/);
  assert.equal(ngoai.ngoaiPageLon, true, "15/12 thầy: chỉ Page lớn ⇒ tiện ích không bảo Sales gắn tay");
  assert.equal((await M.ganTag(VAO({ conv: "pzl_u_1" }), AI)).ngoaiPageLon, true, "Zalo cá nhân");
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

// 15/12 thầy: "Tag đồng hành ok. Nếu func tạo hồ sơ của sales cho máy tự đá cái tag khi chốt hồ sơ."
test("15/12: hồ sơ tạo là khoá Đồng hành ⇒ gắn HỌC VIÊN rồi Đồng hành (189), chỉ lệnh add", async () => {
  taoDH("A09998");
  const r = await M.ganTag(VAO({ ma: "A09998" }), AI);
  assert.equal(r.ok, true); assert.deepEqual(r.da, ["HỌC VIÊN", "Đồng hành"]); assert.equal(r.baoDH, undefined, "khoá đã có trong danh sách thì không báo");
  assert.deepEqual(goi.map((g) => [g.action, g.tag_id]), [["add", 144], ["add", 189]]);
  const nk = JSON.parse(fs.readFileSync(D + "gan-tag.jsonl", "utf8").trim());
  assert.equal(nk.dongHanh, true); assert.equal(nk.dsDH, true);
});

test("15/12: khoá Đồng hành chưa có trong danh sách huy hiệu ⇒ báo người bấm, máy KHÔNG ghi vào danh sách", async () => {
  taoDH("A09999");
  const truoc = fs.readFileSync(DH + "duoc-len.json", "utf8");
  const r = await M.ganTag(VAO(), AI);
  assert.equal(r.ok, true); assert.deepEqual(r.da, ["HỌC VIÊN", "Đồng hành"]);
  assert.equal(r.baoDH, "Huy hiệu Đồng hành hiện trên web Hồ sơ từ sáng mai.");
  assert.equal(fs.readFileSync(DH + "duoc-len.json", "utf8"), truoc);
  fs.rmSync(DH + "duoc-len.json");
  assert.equal((await M.ganTag(VAO(), AI)).baoDH, undefined, "không đọc được danh sách ⇒ không báo (lượt sáng tự thêm)");
});

test("15/12: khoá thường (không có dấu Đồng hành lúc tạo) ⇒ không gắn, không báo gì về Đồng hành", async () => {
  const r = await M.ganTag(VAO(), AI);
  assert.deepEqual(r.da, ["HỌC VIÊN"]); assert.equal(r.baoDH, undefined); assert.ok(goi.every((g) => g.tag_id === 144));
});

test("15/12: hội thoại đã có tag Đồng hành ⇒ không gửi lệnh tag đó; tag 189 đổi tên ⇒ dừng, Sales gắn tay", async () => {
  taoDH("A09998"); dsCoDH = [CONV];
  let r = await M.ganTag(VAO({ ma: "A09998" }), AI);
  assert.deepEqual(r.da, ["HỌC VIÊN"]); assert.deepEqual(r.coSan, ["Đồng hành"]); assert.deepEqual(goi.map((g) => g.tag_id), [144]);
  goi = []; coSan = []; dsCoDH = []; tenDH = "ĐỒNG HÀNH CŨ";
  r = await M.ganTag(VAO({ ma: "A09998" }), AI);
  assert.match(r.loi, /Máy chưa gắn được tag Đồng hành .*tag mã 189 trên Pancake tên là "ĐỒNG HÀNH CŨ".*Sales gắn tay/);
  assert.deepEqual(goi.map((g) => g.tag_id), [144], "không gắn tag 189 khi tên lệch");
});

test("15/12: lúc tạo không đọc được bảng món (dongHanh null) ⇒ chỉ gắn HỌC VIÊN và báo Sales xem lại", async () => {
  fs.writeFileSync(D + "nhat-ky.jsonl", JSON.stringify({ khoaTrung: `${CONV}|hv@gmail.com|2026-12-15`, ma: "A09999", dongHanh: null }) + "\n");
  const r = await M.ganTag(VAO(), AI);
  assert.deepEqual(r.da, ["HỌC VIÊN"]); assert.match(r.baoDH, /Chưa rõ có phải gói Đồng hành.*gắn tay tag Đồng hành/);
});
