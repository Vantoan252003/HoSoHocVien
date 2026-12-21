// 15/12 BÍ THƯ: gói đoán theo luật gói chung (data/luat-goi.json), không liệt kê cứng. Câu giả, không tin thật của khách.
import { test } from "node:test";
import assert from "node:assert/strict";
import { goiTrongCau, motGoi } from "../server/doan-goi.mjs";
import { GOI, GOI_MD } from "../lib/luat-goi.mjs";

test("đoán theo tên khoá và số tuần / tháng của luật gói chung", () => {
  assert.equal(motGoi("bao gồm khoá đồng hành 6 tháng"), "DH", "có tên khoá ⇒ theo tên, bỏ qua số");
  assert.equal(motGoi("khoá Tự học 6 tháng"), "TH");
  assert.equal(motGoi("khoá 8w là 1700k"), "8W");
  assert.equal(motGoi("khoá 14 tuần"), "12W", "12W = 12 tuần + 2 tuần ưu đãi");
  assert.equal(motGoi("khoá đặc biệt 6 tháng"), GOI_MD, "24 tuần trùng nhiều gói ⇒ gói mặc định");
  assert.equal(motGoi("khoá 20t"), GOI_MD);
  assert.equal(motGoi("lớp videocall 1 tháng"), "", "không gói nào 4 tuần");
  assert.equal(motGoi("khoá 8 tuần hay 20 tuần đều được"), "", "nhắc nhiều gói ⇒ không đoán");
  assert.deepEqual(goiTrongCau("chưa nói gói"), []);
});

test("gói mới thêm vào luật gói là đoán được, không sửa mã", async () => {
  GOI.ZZ = { ten: "Khoá Thử Nghiệm", dong: "moi", ngay: 21, fp: 0, bl: false };
  try {
    const M = await import("../server/doan-goi.mjs?moi=" + Date.now());
    assert.equal(M.motGoi("đăng ký khoá thử nghiệm nhé"), "ZZ");
    assert.equal(M.motGoi("khoá 3 tuần"), "ZZ");
  } finally {
    delete GOI.ZZ;
  }
});
