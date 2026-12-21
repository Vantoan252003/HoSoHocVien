// 20/12 Uỷ ban (lượt SYT): dấu tay / "Trợ lý thấy đã gửi" / Bỏ đánh dấu cho MỌI loại việc của Việc hôm nay, kể cả Nhắc 1/2 ("l1@…", "l2@…").
// Mã thật server/nhac-tay.mjs trong hộp cát, mã khoá giả; không đọc data-private thật.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/nhac-tay.mjs", "server/viec-cskh.mjs"], { "server/xac-nhan-nhac.mjs": "export const kiemNgay = () => {};\n" });
H.ghi("ho-so-hoc-vien/nhac-tay.json", { ds: {}, ls: [] });
const M = await H.nap("server/nhac-tay.mjs");
const V = await H.nap("server/viec-cskh.mjs");
after(() => H.don());

test("Nhắc 1, Nhắc 2, kích hoạt, bắt đầu học, hết bảo lưu: đánh dấu, Trợ lý thấy gửi, bỏ đánh dấu đều nhận", () => {
  for (const k of ["l1@20814", "l2@20807", "kh@20900", "hoc", "bl0", "bl12"]) {
    assert.deepEqual(M.nhacTay({ ma: "A99901", k, kq: "da", ai: "CSKH Một" }), { ok: true }, k);
    assert.ok(H.doc("ho-so-hoc-vien/nhac-tay.json").ds["A99901|" + k], k);
    assert.deepEqual(M.nhacTay({ ma: "A99901", k, kq: "hoan", ai: "CSKH Một" }), { ok: true }, k);
    assert.equal(H.doc("ho-so-hoc-vien/nhac-tay.json").ds["A99901|" + k], undefined, k);
    assert.deepEqual(M.nhacTay({ ma: "A99901", k, kq: "gui", ai: "CSKH Một" }), { ok: true }, k);
  }
});

test("Mã việc lạ vẫn bị từ chối", () => {
  for (const k of ["l3@20814", "l1@123", "x", "L1@20814", "../a", "l1@20814x", ""]) assert.equal(M.nhacTay({ ma: "A99901", k, kq: "da" }).loi, "Việc không đúng.", k);
});

test("KHOÁ (BÍ THƯ 20/12): mọi loại việc Việc hôm nay sinh ra đều đánh dấu tay được, và đánh dấu xong thì việc thành ✓", () => {
  const dn = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
  const T = dn(2027, 1, 1), LUC = T * 864e5 + 5 * 3600e3;
  const hs = (o) => ({ goi: "20W", khoa: "NLCB", loai: "Đăng ký lần đầu", rd: T - 200, sd: T - 150, ed: null, bl: [], them: [], gm: "", fb: "", tpk: "", n1: null, n2: null, ...o });
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: {
    A99801: hs({ rd: dn(2026, 7, 15), sd: null }),            // kh@
    A99802: hs({ rd: T - 10, sd: T, ed: T + 168 }),           // hoc
    A99803: hs({ ed: T + 7 }),                                // l1@
    A99804: hs({ ed: T }),                                    // l2@
    A99805: hs({ bl: [[T - 60, T - 50], [T - 20, T - 1]] }),  // bl1
    A99806: hs({ goi: "TH", ed: T + 7 }),                     // l1@ khoá Tự học
  } });
  H.ghi("ho-so-hoc-vien/nhac-tay.json", { ds: {}, ls: [] });
  const ds = V.viecCSKH(LUC).ds;
  const loai = new Set(ds.map((v) => v.id.split("|")[1].replace(/@\d+$/, "@").replace(/\d+$/, "")));
  assert.deepEqual([...loai].sort(), ["bl", "hoc", "kh@", "l1@", "l2@"], "dữ liệu giả phải có đủ mọi loại việc");
  for (const v of ds) {
    const [ma, k] = v.id.split("|");
    assert.deepEqual(M.nhacTay({ ma, k, kq: "da", ai: "CSKH Một" }), { ok: true }, v.id);
    assert.deepEqual(M.nhacTay({ ma, k, kq: "bo", ai: "CSKH Một", lydo: "thử" }), { ok: true }, v.id + " (để lại)");
    assert.deepEqual(M.nhacTay({ ma, k, kq: "da", ai: "CSKH Một" }), { ok: true }, v.id);
  }
  for (const v of V.viecCSKH(LUC).ds) { assert.equal(v.xong, 1, v.id); assert.equal(v.tay, 1, v.id); }
});
