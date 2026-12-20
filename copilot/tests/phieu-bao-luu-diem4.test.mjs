// 20/12 thầy chốt "số 2" (điểm 4, BÍ THƯ giao SGD): end_on là NGÀY HỌC LẠI. Phiếu cuối khoá ghi đợt bảo lưu
// "từ 01/12 đến hết 07/12, học lại từ 08/12", không còn "(01/12 – 08/12)". Dữ liệu giả, AI giả.
import test from "node:test";
import assert from "node:assert/strict";

test("điểm 4: phiếu cuối khoá ghi đợt bảo lưu 'N ngày, từ … đến hết (học lại − 1), học lại từ …'", async () => {
  const { hopCat, homNay } = await import("./ho-tro/hop-cat.mjs");
  const H = hopCat(["server/phieu-danh-gia.mjs", "nhap-phieu-khung/phieu-khung-may.mjs", "nhap-phieu-khung/phieu-khung.mjs", "nhap-phieu-khung/mau-danh-gia.json", "nhap-phieu-khung/kieu.css", "data/giao-trinh/nlcb-7.json", "server/giong-sua-bai.txt", "lib/tra-bai-kem.mjs"], {
    "server/pancake.mjs": "export const layTinNhan = async () => ({ meta: {}, list: [] });\n",
    "lib/ai.mjs": "export const env = {}; export const goiAI = async () => { throw new Error('không được gọi AI'); };\n",
    "server/xung-ho-the.mjs": "export const xungTheoMa = () => null;\n",
  });
  try {
    const M = await H.nap("server/phieu-danh-gia.mjs");
    const ngay = (iso) => Date.parse(iso) / 864e5;
    const T = homNay();
    const bl = [[ngay("2026-12-01"), ngay("2026-12-08")], [ngay("2026-12-31"), ngay("2027-01-01")]];
    const html = M.trangPhieu({ luc: Date.now(), info: { ma: "A90001", khoa: "NLCB GRADE 1", goi: "20W", sd: T - 150, ed: T + 1, bl, ten: "Người giả" }, ai: null, bai: [] });
    assert.match(html, /Đợt 1: 7 ngày, từ 01\/12 đến hết 07\/12, học lại từ 08\/12/);
    assert.match(html, /Đợt 2: 1 ngày, từ 31\/12 đến hết 31\/12, học lại từ 01\/01/, "qua năm, đợt 1 ngày");
    assert.doesNotMatch(html, /\(01\/12 – 08\/12\)/);
  } finally { H.don(); }
});
