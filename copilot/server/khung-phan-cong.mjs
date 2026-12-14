// KHUNG PHÂN CÔNG GV TRONG CA. 15/12/2026 thầy giao DŨNG lo khung này; Dũng đổi gì phải trình thầy, thầy đồng ý rồi mới chốt.
// Đây là bản NỀN để giao diện chạy được. Cả luật nằm trong file này; server/checklist.mjs chỉ giữ sổ, không tự quyết ai làm gì.
// Thay khung = thay file này, giữ nguyên các tên được export.
//
// [thầy] thứ tự: case ghim → check trình độ → sửa bài của học viên mình phụ trách → sửa bài khác. Không phân trùng. Giữ tối đa 3 WU một lúc,
//        hạn 30 phút, còn dưới 30 phút cuối ca thì 2 WU (chỉ thị cho bot 14/12).
// [nền]  các con số và chi tiết còn lại.
const PHUT = 60e3, GIO = 3600e3;

export const LOAI = {
  "sua-bai": { ten: "Sửa bài", wu: 1 },
  "check": { ten: "Check trình độ", wu: 1 },
  "xu-ly": { ten: "Xử lý vấn đề", wu: 0.3 },
  "giai-dap": { ten: "Giải đáp", wu: 0.3 },
  "bao-luu": { ten: "Bảo lưu", wu: 0.3 },
};
export const HAN = 30 * PHUT;
export const QUA_LAU = 3 * 24 * GIO; // [nền] chờ quá 3 ngày: có thể đã trả lời qua Messenger nên máy không thấy ⇒ không tự giao, Quản lý xem lại
export const WU_MOI_GIO = 6; // khẩu phần cả ca = số giờ × 6 (3 WU mỗi 30 phút)
export const YEN = 2 * PHUT; // GV nhắn xong, im 2 phút thì coi là đã trả lời

/** Nhóm ưu tiên của một việc với một GV. Số nhỏ làm trước. */
export function nhom(v, gv, now) {
  const cho = now - v.tu;
  if (v.gap) return { so: 0, ma: "gap" };
  if (v.loai === "check") return cho > 30 * PHUT ? { so: 1, ma: "check" } : { so: 3, ma: "check" };
  if (cho >= 6 * GIO) return { so: 2, ma: "ton" };
  if (v.loai === "sua-bai") return v.phuTrach && v.phuTrach === gv?.id ? { so: 4, ma: "cua" } : { so: 5, ma: "" };
  return { so: 6, ma: "" };
}

/** Việc nào trước: theo nhóm, cùng nhóm thì chờ lâu hơn lên trước. */
export const soSanh = (a, b, gv, now) => nhom(a, gv, now).so - nhom(b, gv, now).so || a.tu - b.tu;

/** Người này có được nhận việc này lúc này không (chưa xét còn chỗ hay không). */
export function duocNhan(v, gv) {
  if (v.loai === "check" && !gv.check) return false;
  return !(v.tranh || []).includes(gv.id); // vừa để quá hạn hoặc vừa chuyển đi
}

/** Còn giữ thêm được bao nhiêu WU. */
export const sucChua = (gv, now) => (gv.den - now < 5 * PHUT ? 0 : gv.den - now < 30 * PHUT ? 2 : 3);

/** Nhiều người cùng nhận được một việc: chọn ai. GV phụ trách → người vừa trả lời học viên này → người đang giữ ít nhất. */
export function chonNguoi(v, ds) {
  return [...ds].sort((a, b) => (b.id === v.phuTrach) - (a.id === v.phuTrach) || (b.id === v.nguoiCu) - (a.id === v.nguoiCu) || a.giu - b.giu || (a.id < b.id ? -1 : 1))[0];
}

/** Quá hạn mà chưa trả lời: giữ thêm một lượt như bot đang làm, lần sau thì chuyển người. */
export const quaHan = (v) => (v.giu.them ? "chuyen" : "them");

/** Học viên đang chờ gửi những gì (clip | anh | hoi | tin | tim) ⇒ loại việc, null = chưa cần ai làm.
 *  [nền] chỉ nhận clip và câu hỏi. Lời "dạ", "cảm ơn", ảnh không kèm câu hỏi: bộ lọc đọc chữ của bot Dũng phân được, ở đây thì chưa. */
export const phanLoai = (k) => (k.includes("clip") ? "sua-bai" : k.includes("hoi") ? "giai-dap" : null);
