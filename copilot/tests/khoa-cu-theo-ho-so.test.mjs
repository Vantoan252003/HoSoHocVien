// 13/12 thầy: ghi chú Pancake chỉ còn mã khoá ⇒ khoá cũ và ngày hết hạn lấy từ HỒ SƠ, không so ngày trong ghi chú. Dữ liệu giả.
// Bản 0.6.0: moiTL = createHandoverFlow, datCu = setPreviousCourse (sales/handover-flow.js); máy đọc ghi chú là hoSoTuPancake thật với Pancake giả.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { hopCat } from "./ho-tro/hop-cat.mjs";

import { createHandoverFlow as moiTL, setPreviousCourse as datCu } from "../extension/content/sales/handover-flow.js";

const H = hopCat(["server/ho-so-tu-pancake.mjs", "server/doan-goi.mjs"], { "server/pancake.mjs": "export const layTinNhan = async () => globalThis.__HT;\n" });
const X = await H.nap("server/ho-so-tu-pancake.mjs");
after(() => { delete globalThis.__HT; H.don(); });
const doc = (...ghiChu) => { globalThis.__HT = { list: [], meta: { name: "Khách Giả", gender: null, ghiChu: ghiChu.map((text) => ({ text })) } }; return X.hoSoTuPancake("999_1"); };
const CU = "A01111 (01/01/2026 - 01/06/2026) - GRADE 1\nBL1: 14d (01/03 - 15/03) => 15/06/2026";

test("Mã cũ có ngày + mã mới trơn ⇒ chọn mã mới, hạn lấy từ hồ sơ", async () => {
  const d = await doc(CU, "A02222"), f = moiTL(d);
  assert.deepEqual(d.ma, ["A01111", "A02222"]);
  assert.equal(f.cu.ma, "A02222"); assert.ok(!f.cu.den); // chưa hỏi Hồ sơ thì không hiện ngày của khoá khác
  const c = datCu(f, d, { cu: [{ id: 9, ma: "A02222", het: "2026-12-20" }, { id: 5, ma: "A01111", het: "2026-06-15" }] });
  assert.equal(c.id, 9); assert.deepEqual([f.cu.ma, f.cu.den], ["A02222", "20/12/2026"]);
});

test("Ghi chú chỉ có mã cũ, hồ sơ có khoá mới hơn (chưa kích hoạt) ⇒ theo hồ sơ", async () => {
  const d = await doc(CU), f = moiTL(d);
  datCu(f, d, { cu: [{ id: 9, ma: "A02222", het: "" }, { id: 5, ma: "A01111", het: "2026-06-15" }] });
  assert.deepEqual([f.cu.ma, f.cu.den, f.cu.chuaKH], ["A02222", "", true]);
});

test("Mã không có trong hồ sơ ⇒ vẫn đọc ngày từ ghi chú cũ (kể cả đợt bảo lưu)", async () => {
  const d = await doc(CU), f = moiTL(d);
  assert.equal(datCu(f, d, { cu: [] }), undefined);
  assert.deepEqual([f.cu.ma, f.cu.den], ["A01111", "15/06/2026"]);
});

test("Không có trong hồ sơ, mã mới trơn ⇒ không mượn ngày của mã cũ; Hồ sơ không trả lời ⇒ không đoán ngày", async () => {
  const d = await doc(CU, "A02222"), f = moiTL(d);
  datCu(f, d, { cu: [] }); assert.deepEqual([f.cu.ma, f.cu.den], ["A02222", ""]);
  const d2 = await doc(CU), f2 = moiTL(d2);
  datCu(f2, d2, { loi: ["App Hồ sơ chưa chạy"] }); assert.ok(!f2.cu.den);
});
