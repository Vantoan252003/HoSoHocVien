// 20/12 thầy chốt "số 2" (điểm 4, BÍ THƯ giao SGD): end_on là NGÀY HỌC LẠI. Phiếu cuối khoá ghi đợt bảo lưu
// "từ 01/12 đến hết 07/12, học lại từ 08/12", không còn "(01/12 – 08/12)". Dữ liệu giả, AI giả.
import test from "node:test";
import assert from "node:assert/strict";
import { ghepPhieu, khoangBL } from "../nhap-phieu-khung/phieu-khung.mjs";

const ngay = (iso) => Date.parse(iso) / 864e5;
// Uỷ ban lượt 41, BÍ THƯ duyệt: khác năm với ngày lập phiếu thì ghi đủ năm; đợt 1 ngày ghi "ngày dd/mm".
const BL = [[ngay("2026-12-01"), ngay("2026-12-08")], [ngay("2026-12-31"), ngay("2027-01-01")], [ngay("2026-12-25"), ngay("2027-01-15")], [ngay("2025-12-29"), ngay("2026-01-05")]];
const DUNG = ["7 ngày, từ 01/12 đến hết 07/12, học lại từ 08/12", "1 ngày, ngày 31/12, học lại từ 01/01/2027", "21 ngày, từ 25/12 đến hết 14/01/2027, học lại từ 15/01/2027", "7 ngày, từ 29/12/2025 đến hết 04/01, học lại từ 05/01"];

test("điểm 4: khoangBL và phiếu khung mới (phiếu gửi khách hiện nay) ghi 'N ngày, từ … đến hết …, học lại từ …', khác năm đủ năm, đợt 1 ngày 'ngày dd/mm'", () => {
  const den = ngay("2026-12-20");
  assert.deepEqual(BL.map(([s, e]) => khoangBL(s, e, den)), DUNG);
  const info = { ma: "A90001", ten: "Người giả", khoa: "NLCB GRADE 1", sd: den - 400, ed: den + 1, bl: BL, tuan: 24 };
  const kq = { bai: [{ ma: "b1", ten: "b1", bh: 1, tt: "dang", dau: den - 10, cuoi: den - 5 }], o: {}, muc: {}, sua: null };
  // Uỷ ban lượt 42, BÍ THƯ gật: từ 2 đợt có "Đợt N:"; chữ và ngày nối bằng dấu cách không ngắt (chỉ phiếu khung mới).
  const nb = (t) => t.replace(/(từ|đến hết|học lại từ|ngày) (\d\d\/)/g, "$1\u00a0$2");
  assert.deepEqual(ghepPhieu(info, kq, { den, soClip: 1 }).bl, DUNG.map((c, i) => `Đợt ${i + 1}: ${nb(c)}`));
  const mot = ghepPhieu({ ...info, bl: [BL[0]] }, kq, { den, soClip: 1 }).bl;
  assert.deepEqual(mot, ["7 ngày, từ\u00a001/12 đến hết\u00a007/12, học lại từ\u00a008/12"], "1 đợt: không có 'Đợt 1:'");
  assert.equal(ghepPhieu({ ...info, bl: [] }, kq, { den, soClip: 1 }).bl.length, 0);
});

test("điểm 4: phiếu cuối khoá ghi đợt bảo lưu 'N ngày, từ … đến hết (học lại − 1), học lại từ …'", async () => {
  const { hopCat } = await import("./ho-tro/hop-cat.mjs");
  const H = hopCat(["server/phieu-danh-gia.mjs", "nhap-phieu-khung/phieu-khung-may.mjs", "nhap-phieu-khung/phieu-khung.mjs", "nhap-phieu-khung/mau-danh-gia.json", "nhap-phieu-khung/kieu.css", "data/giao-trinh/nlcb-7.json", "server/giong-sua-bai.txt", "lib/tra-bai-kem.mjs"], {
    "server/pancake.mjs": "export const layTinNhan = async () => ({ meta: {}, list: [] });\n",
    "lib/ai.mjs": "export const env = {}; export const goiAI = async () => { throw new Error('không được gọi AI'); };\n",
    "server/xung-ho-the.mjs": "export const xungTheoMa = () => null;\n",
  });
  try {
    const M = await H.nap("server/phieu-danh-gia.mjs");
    const T = ngay("2026-12-20"); // phiếu viết 20/12/2026 ⇒ năm 2026 ghi dd/mm, năm khác ghi đủ năm
    const html = M.trangPhieu({ luc: Date.parse("2026-12-20T05:00:00Z"), info: { ma: "A90001", khoa: "NLCB GRADE 1", goi: "20W", sd: T - 400, ed: T + 1, bl: BL, ten: "Người giả" }, ai: null, bai: [] });
    DUNG.forEach((cau, i) => assert.ok(html.includes(`Đợt ${i + 1}: ${cau}`), cau));
    assert.doesNotMatch(html, /\(01\/12 – 08\/12\)|từ 31\/12 đến hết 31\/12/);
  } finally { H.don(); }
});
