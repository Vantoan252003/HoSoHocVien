// 14/12/2026 thầy "Dùng chung mã": Trợ lý không giữ mã, hỏi app Hồ sơ. Người, mã, khoá GIẢ; không gọi app thật.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat, COPILOT } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/dang-nhap.mjs"], { "lib/ai.mjs": "export const env = {};\n" });
fs.mkdirSync(H.goc + "/data-private/tro-ly", { recursive: true });
fs.writeFileSync(H.goc + "/data-private/tro-ly/khoa-ho-so-app.txt", "khoa-gia\n");
const M = await H.nap("server/dang-nhap.mjs");
after(() => { H.don(); delete globalThis.__APP_FETCH; });

const tl = (status, b) => ({ status, ok: status === 200, json: async () => b });
let ns, goi, tat;
beforeEach(() => {
  ns = { 481516: { id: "NS91", ten: "Cô Giả", vai: "gv", dau: "a".repeat(32) }, 234278: { id: "NS92", ten: "Sales Giả", vai: "sales", dau: "b".repeat(32) } };
  goi = []; tat = false;
  globalThis.__APP_FETCH = async (u, o) => {
    goi.push([new URL(u).pathname, o]); if (tat) throw new Error("tắt");
    if (u.endsWith("/tro-ly/ma")) { const p = ns[JSON.parse(o.body).code]; return p ? tl(200, p) : tl(401, { detail: "Mã không đúng. Còn 4 lần thử." }); }
    if (u.endsWith("/tro-ly/nhan-su")) return tl(200, { ds: Object.values(ns) });
    return tl(404, {});
  };
});

test("Đúng mã: hỏi app bằng khoá chung, trả người + phiên; phiên dùng lại được", async () => {
  const r = await M.dangNhap("481516");
  assert.deepEqual([r.ten, r.vai, r.tenVai], ["Cô Giả", "gv", "GV"]);
  assert.equal(goi[0][0], "/api/auth/tro-ly/ma"); assert.equal(goi[0][1].headers["x-tro-ly-khoa"], "khoa-gia");
  assert.ok(!r.phien.includes("481516") && !("dau" in r));
  assert.deepEqual(await M.phienCua(r.phien), { ten: "Cô Giả", id: "NS91", vai: "gv", tenVai: "GV" });
  assert.equal((await M.toi(r.phien)).id, "NS91");
});

test("Sai mã: đưa nguyên câu của app; thiếu số thì không hỏi app", async () => {
  assert.match((await M.dangNhap("999000")).loi, /Còn 4 lần/);
  const n = goi.length; assert.match((await M.dangNhap("12")).loi, /6 số/); assert.equal(goi.length, n);
});

test("Phiên sửa tay, cấp mã mới, nghỉ làm ⇒ hết phiên", async () => {
  const { phien } = await M.dangNhap("234278");
  assert.equal(await M.phienCua(phien.replace("NS92", "NS91")), null);
  assert.equal(await M.phienCua(phien.slice(0, -1) + (phien.endsWith("0") ? "1" : "0")), null);
  for (const x of ["", "NS92", null]) assert.equal(await M.phienCua(x), null);
  ns[234278].dau = "c".repeat(32); assert.equal(await M.phienCua(phien), null);
  assert.match((await M.toi(phien)).loi, /đã hết/);
  ns[234278].dau = "b".repeat(32); assert.equal((await M.phienCua(phien)).id, "NS92");
  delete ns[234278]; assert.equal(await M.phienCua(phien), null);
});

test("Web Hồ sơ tắt: người đang đăng nhập dùng tiếp; đăng nhập mới thì báo rõ; chưa có bản lưu thì giữ phiên", async () => {
  const { phien } = await M.dangNhap("481516"); await M.phienCua(phien); tat = true;
  assert.equal((await M.phienCua(phien)).id, "NS91");
  assert.match((await M.dangNhap("481516")).loi, /chưa chạy/);
  H.xoa("tro-ly/nhan-su.json"); assert.equal(await M.phienCua(phien), null);
  assert.match((await M.toi(phien)).loi, /chưa chạy/); // tiện ích thấy "chưa chạy" thì không xoá phiên đã lưu
});

test("Ô mã thử: theo app Hồ sơ, app tắt ô này (404) thì trống", async () => {
  assert.deepEqual(await M.maThu(), []);
  const cu = globalThis.__APP_FETCH;
  globalThis.__APP_FETCH = async (u, o) => (u.endsWith("/auth/ma-thu") ? tl(200, { ds: [{ ten: "Sales Giả", vai: "sales", ma: "234278" }] }) : cu(u, o));
  assert.deepEqual(await M.maThu(), [{ ten: "Sales", ds: [{ ten: "Sales Giả", ma: "234278" }] }]);
});

test("Máy chủ Trợ lý không còn đọc file mã cũ", () => {
  const sv = fs.readFileSync(COPILOT + "/server/server.mjs", "utf8"), dn = fs.readFileSync(COPILOT + "/server/dang-nhap.mjs", "utf8");
  assert.ok(!/nhan-su-chung|MA_DN/.test(sv + dn));
  assert.ok(!/(?<!await )phienCua\(/.test(sv)); // quên await thì ai cũng qua cửa
});
