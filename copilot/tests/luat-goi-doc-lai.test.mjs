// 15/12/2026 Uỷ ban đợt 2: máy chủ chỉ đọc luật gói lúc khởi động ⇒ Tự học, Đồng hành vừa thêm bị coi là "chưa có cách tính
// ngày" (nút mờ) tới khi khởi động lại. Nay luatGoi() đọc lại data/luat-goi.json khi file đổi. Chạy trong hộp cát, gói giả "ZZ".
import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/tao-ho-so.mjs", "server/ghi-chu-don.mjs", "server/ghi-chu-pancake.mjs", "server/doan-goi.mjs"], {
  "lib/ai.mjs": `export const env = { PANCAKE_PAGE_LON_ID: "999", PANCAKE_PAGE_LON_TOKEN: "tk-gia", HO_SO_APP_URL: "http://app-gia" };\n`,
});
after(() => { delete globalThis.__APP_FETCH; H.don(); });
const FILE = H.goc + "/data/luat-goi.json";
const goc = JSON.parse(fs.readFileSync(FILE, "utf8"));
let buoc = 0;
const ghiLuat = (text) => { fs.writeFileSync(FILE, text); const t = new Date(Date.now() + ++buoc * 60e3); fs.utimesSync(FILE, t, t); };

const L = await H.nap("lib/luat-goi.mjs");
const T = await H.nap("server/tao-ho-so.mjs");
const D = await H.nap("server/doan-goi.mjs");

test("15/12: thêm mã gói mới vào luật, không khởi động lại ⇒ luật, danh mục cho khung, đoán gói và tiện ích đều thấy ngay", async () => {
  assert.equal(T.GOI_BAN().includes("ZZ"), false);
  const sp = { goi: [], sach: [], combo: [], mon: [{ id: 9, ten: "Gói Giả", gia: 100000, goi: "ZZ" }] };
  assert.equal(T.danhMuc(sp).mon[0].goi, null, "chưa có trong luật ⇒ nút mờ");

  ghiLuat(JSON.stringify({ ...goc, goi: { ...goc.goi, ZZ: { ten: "Khoá Thử Giả", dong: "cu", ngay: 21, fp: 0, bl: false } } }));
  assert.ok(L.luatGoi().goi.ZZ, "luật đọc lại khi file đổi");
  assert.ok(T.GOI_BAN().includes("ZZ"), "tạo hồ sơ và phiếu chốt (dùng GOI_BAN) nhận gói mới");
  assert.equal(T.danhMuc(sp).mon[0].goi, "ZZ", "khung Sales bấm được gói mới");
  assert.equal(L.goiChoTienIch().goi.ZZ.ngay, 21, "/api/luat-goi trả gói mới cho tiện ích");
  assert.equal(D.motGoi("em đăng ký khoá thử giả nhé"), "ZZ", "đoán gói theo tên mới");
  assert.equal(D.motGoi("học 3 tuần"), "ZZ", "đoán gói theo số tuần mới");
  assert.ok(L.GOI.ZZ === undefined, "tên cũ (GOI) vẫn là bản lúc khởi động, mã cũ không đổi cách chạy");

  // tạo hồ sơ thật (app Hồ sơ giả) với gói mới: máy chủ gửi đúng gói, không chặn
  const goi = [];
  globalThis.__APP_FETCH = async (url, init) => {
    const path = url.replace("http://app-gia", ""), body = JSON.parse(init.body || "{}");
    goi.push({ path, body });
    if (path === "/api/auth/tro-ly") return { ok: true, status: 200, json: async () => ({ token: "p", user: { id: body.staffId } }) };
    if (path === "/api/enrollments/check") return { ok: true, status: 200, json: async () => ({ errors: {}, warnings: [], code: "A09998", preview: { endText: "05/01/2027" } }) };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  fs.mkdirSync(H.goc + "/data-private/tro-ly", { recursive: true });
  fs.writeFileSync(H.goc + "/data-private/tro-ly/khoa-ho-so-app.txt", "k".repeat(64));
  const r = await T.kiem({ conv: "999_1", hs: { loai: "moi", gmail: "hv.gia@example.com", goi: "ZZ", sd: "2026-12-16" }, don: {} }, { id: "NS1", ten: "Sales Giả", vai: "sales" });
  assert.equal(goi.find((g) => g.path === "/api/enrollments/check")?.body.goi, "ZZ");
  assert.equal(r.ma, "A09998");
});

test("15/12: file luật đang ghi dở hay hỏng ⇒ giữ bản đọc được gần nhất, sửa xong thì đọc lại", () => {
  ghiLuat("{ hỏng");
  assert.ok(L.luatGoi().goi.ZZ, "giữ bản cũ");
  assert.ok(T.GOI_BAN().includes("20W"));
  ghiLuat(JSON.stringify(goc));
  assert.equal(L.luatGoi().goi.ZZ, undefined, "bỏ gói ⇒ máy chủ thôi nhận");
  assert.equal(T.GOI_BAN().includes("ZZ"), false);
});
