// 14/12/2026 thầy: "những người có mật độ trả bài kém thì ko gen phiếu… nhắc 2 ko có phiếu đâu".
// Mức lấy từ việc CSKH làm thật: 157 khoá hết hạn 12/11–14/12, 100 khoá đọc được rõ Nhắc 2 (67 gửi bảng đánh giá, 33 gửi câu "Thầy biết là việc học online…").
// Không dùng riêng số ngày một clip: CSKH vẫn gửi bảng cho người ít clip mà tháng cuối còn gửi, và không gửi cho người bỏ từ giữa khoá.
//   Kém = hơn 30 ngày mới có một clip, hoặc hơn 9 ngày một clip mà im từ nửa khoá trở lên tới lúc hết hạn.
// Khớp 90/100 ca; 7 ca lệch là CSKH vẫn gửi bảng cho người đã im 70–182 ngày, 3 ca ngược lại. Đổi mức thì đổi ở đây, phiếu và câu Nhắc 2 theo cùng.
// 19/12 đo lại trên khoá hết hạn 06–12/2026 (đọc lại cả hội thoại Pancake): Nhắc 1 khớp 516/537 (96,1%); Nhắc 2 tính lại lúc hết hạn chỉ 90%,
//   vì CSKH quyết ở Nhắc 1 rồi Nhắc 2 giữ đúng câu đó (305/306), còn khoá không có Nhắc 1 thì CSKH gửi bảng. Thầy duyệt "theo đề xuất" ⇒ kemNhac2:
//   Nhắc 2 theo câu Nhắc 1 đã gửi thật, khớp 375/389 khoá hết hạn 01/08–14/12 (96,4%). Mức ở trên vẫn dùng cho Nhắc 1 (máy chọn sẵn câu B).
export const NGAY_MOT_CLIP = 30, NGAY_MOT_CLIP_KHI_IM = 9, IM_TU = 0.5;

/** sd, den: ngày đầu và ngày cuối đang xét (số ngày); bl: [[từ, tới]]; clip: ngày của từng clip học viên gửi; tuDau: ngày tin đầu tiên (hội thoại mở sau ngày bắt đầu thì chỉ xét từ đó). */
export function traBaiKem({ sd, den, bl = [], clip = [], tuDau = null }) {
  const dau = tuDau != null && tuDau > sd ? Math.min(tuDau, den) : sd;
  const nghi = (a, b) => bl.reduce((t, [s, e]) => t + Math.max(0, Math.min(e, b) - Math.max(s, a)), 0);
  const trong = clip.filter((d) => d >= dau && d <= den), n = trong.length, ngay = Math.max(1, den - dau - nghi(dau, den));
  const cuoi = n ? Math.max(...trong) : dau, im = den - cuoi - nghi(cuoi, den), mat = n ? ngay / n : Infinity;
  return { kem: mat > NGAY_MOT_CLIP || (mat > NGAY_MOT_CLIP_KHI_IM && im >= IM_TU * ngay), clip: n, ngay, im };
}

const ngayTin = (utc) => Math.floor((Date.parse(String(utc).endsWith("Z") ? utc : utc + "Z") + 7 * 3600e3) / 864e5);
/** Nhịp trả bài của khoá x (thẻ học viên: sd, bl) tính tới ngày den, từ tin Pancake đã đọc. Dùng chung cho phiếu, Nhắc 1 và Nhắc 2. */
export const nhipKhoa = (x, list, den) => traBaiKem({ sd: x.sd, den, bl: x.bl || [], clip: list.filter((m) => m.vai === "hv" && m.clip).map((m) => ngayTin(m.utc)), tuDau: list.length ? ngayTin(list[0].utc) : null });

/**
 * 19/12 thầy duyệt ("theo đề xuất", BÍ THƯ trình: "Đã có Nhắc 1 thì giữ quyết định của Nhắc 1. Chưa có Nhắc 1 thì gửi bảng đánh giá"):
 * Nhắc 2 và phiếu KHÔNG tính lại lúc hết hạn mà theo câu Nhắc 1 đã gửi thật (máy đọc Pancake, server/phieu-danh-gia.mjs thayNhac1).
 *   Đã gửi câu B ("không nhận được clip") ⇒ kém: không phiếu, Nhắc 2 câu B.
 *   Gửi câu A, câu C, hoặc máy chưa thấy Nhắc 1 ⇒ không kém: có phiếu, Nhắc 2 gửi bảng đánh giá.
 * p = dòng của khoá trong phieu/ds.json ({ n1: ngày thấy Nhắc 1, ed, n1b: 1 nếu là câu B }); ed = ngày hết hạn đang xét.
 */
export const kemNhac2 = (p, ed) => !!(p && p.n1 != null && p.ed === ed && p.n1b);
