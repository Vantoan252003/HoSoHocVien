// 12/12/2026 thầy: luật gói ở một file chung (data/luat-goi.json). Mã nào cần biết gói thì nhập từ đây, không viết cứng.
import fs from "node:fs";

export const LUAT_GOI = JSON.parse(fs.readFileSync(new URL("../data/luat-goi.json", import.meta.url), "utf8"));
export const GOI = LUAT_GOI.goi; // { "20W": { ten, dong, ngay, fp, bl }, ... }
export const GOI_MD = LUAT_GOI.goi_mac_dinh; // gói dùng khi gặp tên lạ
export const TUAN_GOI = Object.fromEntries(Object.entries(GOI).map(([g, x]) => [g, (x.ngay + x.fp) / 7])); // 20W→24, 12W→14, 8W→8

// 15/12/2026 thầy chốt tạm DH, TH ("mốt sửa sau") ⇒ tiện ích không chép tay bảng gói nữa: hỏi máy chủ GET /api/luat-goi.
// Chỉ luật gói (tên, số ngày, ưu đãi, bảo lưu); không giá, không dữ liệu học viên.
export function goiChoTienIch() {
  return { macDinh: GOI_MD, goi: Object.fromEntries(Object.entries(GOI).map(([g, x]) => [g, { ten: x.ten, dong: x.dong, ngay: x.ngay, fp: x.fp, bl: x.bl === true }])) };
}
