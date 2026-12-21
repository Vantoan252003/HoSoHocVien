// 15/12/2026 thầy: thẻ học viên trên Trợ lý phải hiện "★ Đồng Hành" như web Hồ sơ. Trợ lý chỉ chép từ app, không tự tính.
// Dữ liệu GIẢ, app Hồ sơ giả; không gọi Pancake hay AI.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat, homNay } from "./ho-tro/hop-cat.mjs";

const P_DH = "ho-so-hoc-vien/huy-hieu-dh.json", T = homNay();
const coKhoa = (H) => { fs.mkdirSync(H.goc + "/data-private/tro-ly", { recursive: true }); fs.writeFileSync(H.goc + "/data-private/tro-ly/khoa-ho-so-app.txt", "khoa-gia\n"); };

test("Chép huy hiệu từ app Hồ sơ: chỉ GET bằng khoá chung · app tắt, lỗi, dữ liệu lạ, tụt quá nửa ⇒ giữ bản cũ", async () => {
  const H = hopCat(["server/dong-bo-dong-hanh.mjs"], { "lib/ai.mjs": "export const env = {};\n" }), M = await H.nap("server/dong-bo-dong-hanh.mjs");
  after(() => { H.don(); delete globalThis.__APP_FETCH; });
  const goi = []; let tra = async () => ({ ok: true, json: async () => ({ ok: true, ds: ["A90002", "A90001", "A90001 (12W)", "A90001"] }) });
  globalThis.__APP_FETCH = async (u, o) => { goi.push([u, o]); return tra(); };
  assert.match((await M.chepDongHanh()).loi, /khoá/); assert.equal(goi.length, 0); // chưa có khoá ⇒ không gọi
  coKhoa(H);
  assert.deepEqual(await M.chepDongHanh(), { n: 3, doi: true });
  assert.deepEqual(H.doc(P_DH).ds, ["A90001", "A90001 (12W)", "A90002"]);
  assert.match(goi[0][0], /^http:\/\/127\.0\.0\.1:8000\/api\/tro-ly\/dong-hanh$/);
  assert.equal(goi[0][1].method, undefined); assert.equal(goi[0][1].headers["x-tro-ly-khoa"], "khoa-gia"); assert.equal(goi[0][1].headers.authorization, undefined);
  assert.equal((await M.chepDongHanh()).doi, false); // không đổi ⇒ không ghi lại
  tra = async () => ({ ok: false, status: 404 }); assert.match((await M.chepDongHanh()).loi, /chưa có đường/);
  for (const t of [async () => { throw new Error("tắt"); }, async () => ({ ok: false, status: 500 }), async () => ({ ok: true, json: async () => ({ detail: "x" }) }),
    async () => ({ ok: true, json: async () => ({ ok: true, ds: ["Nguyễn Văn A"] }) }), async () => ({ ok: true, json: async () => ({ ok: true, ds: { A90001: 1 } }) })]) {
    tra = t; assert.ok((await M.chepDongHanh()).loi); assert.deepEqual(H.doc(P_DH).ds, ["A90001", "A90001 (12W)", "A90002"]);
  }
  // danh sách rỗng là hợp lệ (thầy chưa duyệt ai ⇒ tắt êm như web)
  tra = async () => ({ ok: true, json: async () => ({ ok: true, ds: [] }) }); assert.deepEqual(await M.chepDongHanh(), { n: 0, doi: true });
  // bản cũ đông mà app trả tụt quá nửa ⇒ nghi app nạp dở, giữ bản cũ
  const nhieu = Array.from({ length: 40 }, (_, i) => "B" + String(90000 + i));
  tra = async () => ({ ok: true, json: async () => ({ ok: true, ds: nhieu }) }); assert.equal((await M.chepDongHanh()).n, 40);
  tra = async () => ({ ok: true, json: async () => ({ ok: true, ds: nhieu.slice(0, 10) }) }); assert.match((await M.chepDongHanh()).loi, /thiếu/);
  assert.equal(H.doc(P_DH).ds.length, 40);
});

test("Đọc huy hiệu theo mã khoá (một nguồn cho thẻ học viên và Checklist) · chưa có bản chép ⇒ không ai có", async () => {
  const H = hopCat(["lib/dong-hanh.mjs"]), M = await H.nap("lib/dong-hanh.mjs"); after(() => H.don());
  assert.equal(M.laDongHanh("A90001"), false);
  H.ghi(P_DH, { ds: ["A90001", "A90003 (12W)"] });
  assert.equal(M.laDongHanh("A90001"), true); assert.equal(M.laDongHanh("A90002"), false);
  assert.equal(M.laDongHanh(["A90002", "A90003 (12W)"]), true); assert.equal(M.laDongHanh(undefined), false);
});

test("Thẻ học viên: huy hiệu theo NGƯỜI · app trả một mã của người đó là cả thẻ có, người khác không", async () => {
  const H = hopCat(["server/the-hoc-vien.mjs", "server/thieu-ma.mjs", "lib/dong-hanh.mjs"], { "lib/ai.mjs": "export const env = {};\n", "server/pancake.mjs": "export const layTinNhan = async () => ({ list: [] });\n" });
  after(() => H.don());
  const khoa = (ma, sd, cung = []) => ({ ma, goi: "20W", khoa: "NLCB", rd: sd, sd, goc: sd + 140, ed: sd + 140, blTinh: true, bl: [], them: [], cung });
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, conv: { c1: ["A90001"], c2: ["A90009"] },
    the: { A90001: khoa("A90001", T - 200, ["A90002"]), A90002: khoa("A90002", T - 30, ["A90001"]), A90009: khoa("A90009", T - 10) } });
  const M = await H.nap("server/the-hoc-vien.mjs");
  assert.equal((await M.theHocVien("c1", null)).dongHanh, false); // chưa có bản chép
  H.ghi(P_DH, { ds: ["A90002"] }); // app tính: người này có huy hiệu, mã mới của họ nằm trong danh sách
  const r = await M.theHocVien("c1", null);
  assert.equal(r.dongHanh, true); assert.deepEqual(r.the.map((x) => x.k).sort(), ["A90001", "A90002"]);
  assert.equal((await M.theHocVien("c2", null)).dongHanh, false);
});

test("Khung Trợ lý: thẻ hiện '★ Đồng Hành' cạnh mã khoá đúng chữ web khi máy chủ báo có, không thì không hiện", async () => {
  const tra = { c1: { ngay: T, the: [{ k: "A90001", ma: "A90001", goi: "20W", khoa: "NLCB", rd: T - 30, sd: T - 30, ed: T + 110, bl: [], them: [], blTinh: true }], thieu: [], dongHanh: true } };
  tra.c2 = { ...tra.c1, dongHanh: false };
  globalThis.chrome = {
    storage: { local: { get: async () => ({}), remove: () => {} }, onChanged: { addListener: () => {} } },
    runtime: { sendMessage: (m, reply) => setTimeout(() => reply(tra[m.path.split("/")[3]])) },
  };
  const { appState } = await import("../extension/content/shared/app-state.js");
  const { renderStudentCard, DONG_HANH_BADGE } = await import("../extension/content/profile-bridge/student-card.js");
  const ve = async (conv) => { appState.activeConvId = conv; renderStudentCard(); await new Promise((r) => setTimeout(r, 5)); return renderStudentCard(); };
  const co = await ve("c1");
  assert.ok(co.includes(DONG_HANH_BADGE));
  assert.match(DONG_HANH_BADGE, />★ Đồng Hành<\/span>$/); assert.match(DONG_HANH_BADGE, /class="dh-huy"/);
  assert.ok(co.indexOf("dh-huy") > co.indexOf("copyCourseCodeBtn") && co.indexOf("dh-huy") < co.indexOf("student-course-name"));
  assert.ok(!(await ve("c2")).includes("dh-huy"));
});
