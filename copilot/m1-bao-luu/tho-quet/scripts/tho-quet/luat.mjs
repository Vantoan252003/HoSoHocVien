// 06/12/2026: luật thuần (không đọc/ghi gì) của thợ quét đêm, tách riêng để kiểm bằng tests/tho-quet.test.mjs.
import { THU_LAI_TOI_DA } from "../../server/quet-dem.mjs";

/** Mở thợ quét sớm hơn giờ bắt đầu tối đa ngần này phút (launchd mở 00:50 cho khung 01:00). Sớm hơn nữa / ngoài khung ⇒ không làm gì. */
export const choToiDaPhut = 90;
/** Hết khung mà việc đang dở vẫn chưa xong sau ngần này phút ⇒ vẫn viết báo cáo, thoát. */
export const choViecDoPhut = 45;

/** Trạng thái quét đêm `tt` (data-private/quet-dem.json) có phải của đêm nay không (cùng ngày VN, bắt đầu trong 12 giờ qua). */
export const laDemNay = (tt, homNay, bayGio) => !!tt?.batDau && tt.ngay === homNay && bayGio - Date.parse(tt.batDau) < 12 * 3600e3;

/** Lượt trước dừng giữa chừng (máy tắt / thợ quét bị giết) để lại dung=null ⇒ quet-dem.mjs coi là "đang chạy" và bỏ cả đêm.
 *  Thợ quét mới mở (đã giữ khoá, chắc chắn không còn ai chạy) đổi thành lỗi để quet-dem.mjs thử lại. Trả null nếu không cần sửa. */
export const suaLuotDo = (tt, homNay) => (tt?.ngay === homNay && tt.dung == null && tt.batDau
  ? { ...tt, dung: "lỗi: lượt trước dừng giữa chừng (thợ quét mở lại)" } : null);

/** Thợ quét đã xong đêm chưa. Trả { xong, lyDo, hetKhungLuc }. */
export function tinhKetThuc({ trong, daVaoKhung, dangChay, tt, homNay, bayGio, hetKhungLuc = null }) {
  if (!trong && daVaoKhung) hetKhungLuc ??= bayGio;
  if (dangChay) {
    if (hetKhungLuc != null && bayGio - hetKhungLuc > choViecDoPhut * 60e3) return { xong: true, lyDo: `hết khung giờ, việc dở quá ${choViecDoPhut} phút`, hetKhungLuc };
    return { xong: false, hetKhungLuc };
  }
  if (laDemNay(tt, homNay, bayGio) && tt.dung) {
    if (!String(tt.dung).startsWith("lỗi")) return { xong: true, lyDo: `quét xong (${tt.dung})`, hetKhungLuc };
    if ((tt.lan || 1) > THU_LAI_TOI_DA) return { xong: true, lyDo: `lỗi quá ${THU_LAI_TOI_DA} lần thử`, hetKhungLuc };
  }
  if (hetKhungLuc != null) return { xong: true, lyDo: "hết khung giờ", hetKhungLuc };
  return { xong: false, hetKhungLuc };
}
