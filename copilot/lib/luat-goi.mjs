// 12/12/2026 thầy: luật gói ở một file chung (data/luat-goi.json). Mã nào cần biết gói thì nhập từ đây, không viết cứng.
import fs from "node:fs";

const FILE_LUAT = new URL("../data/luat-goi.json", import.meta.url);
const docFile = () => JSON.parse(fs.readFileSync(FILE_LUAT, "utf8"));
export const LUAT_GOI = docFile();
export const GOI = LUAT_GOI.goi; // { "20W": { ten, dong, ngay, fp, bl }, ... }
export const GOI_MD = LUAT_GOI.goi_mac_dinh; // gói dùng khi gặp tên lạ
export const TUAN_GOI = Object.fromEntries(Object.entries(GOI).map(([g, x]) => [g, (x.ngay + x.fp) / 7])); // 20W→24, 12W→14, 8W→8

// 15/12/2026 thầy chốt tạm DH, TH ("mốt sửa sau") ⇒ tiện ích không chép tay bảng gói nữa: hỏi máy chủ GET /api/luat-goi.
// Chỉ luật gói (tên, số ngày, ưu đãi, bảo lưu); không giá, không dữ liệu học viên.
export function goiChoTienIch() {
  const { goi, macDinh } = luatGoi();
  return { macDinh, goi: Object.fromEntries(Object.entries(goi).map(([g, x]) => [g, { ten: x.ten, dong: x.dong, ngay: x.ngay, fp: x.fp, bl: x.bl === true }])) };
}

// 15/12/2026 (Uỷ ban đợt 2, BÍ THƯ giao): Quản lý thêm mã gói mới thì máy chủ thấy ngay, không chờ khởi động lại.
// luatGoi() đọc lại data/luat-goi.json khi giờ sửa file đổi; file hỏng hay đọc không được thì giữ bản đọc được gần nhất
// (lần sau thử lại). Các tên cũ ở trên (LUAT_GOI, GOI, GOI_MD, TUAN_GOI) vẫn là bản lúc khởi động, để mã cũ không đổi cách chạy.
let banDoc = { luc: gioSua(), luat: LUAT_GOI };
function gioSua() {
  try {
    return fs.statSync(FILE_LUAT).mtimeMs;
  } catch {
    return null;
  }
}
export function luatGoi() {
  const luc = gioSua();
  if (luc != null && luc !== banDoc.luc) {
    try {
      const moi = docFile();
      if (moi && moi.goi && typeof moi.goi === "object" && Object.keys(moi.goi).length) banDoc = { luc, luat: moi };
    } catch {} // đang ghi dở hay hỏng ⇒ giữ bản cũ, lần gọi sau đọc lại
  }
  return { goi: banDoc.luat.goi, macDinh: banDoc.luat.goi_mac_dinh };
}
