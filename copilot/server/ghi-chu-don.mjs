// Ghi chú đơn của phiếu chốt (19/12 thầy câu 28, BÍ THƯ chốt). Dùng chung cho phiếu chốt (phieu-chot.mjs) và Tạo hồ sơ (tao-ho-so.mjs).
// Không đọc, không ghi gì: chỉ là luật chữ.
const bo = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ").trim();

// 14/12 thầy: khách dặn về giao nhận ("yêu cầu ko gửi trong giờ hành chính") ⇒ tự đưa vào ô Ghi chú của phiếu, giữ nguyên chữ khách. Câu hỏi và chuyện tiền, clip, bài tập thì bỏ.
export const DAN_GIAO = new RegExp([
  "gio hanh chinh",
  "(giao|ship|gui|nhan)( hang| sach| do)?( cho| giup)?( em| minh| toi| chi| anh| co| chu)?( vao| trong| luc)? ?(buoi|ngoai gio|cuoi tuan|chu nhat|thu (bay|[2-7])(?!\\d)|(sau|truoc) \\d+ ?(h|g|gio))",
  "(goi|nt|nhan tin|alo|bao)( tin| dien)?( cho)?( em| minh| toi| chi| anh| co| chu)? truoc",
  "nguoi nhan|(nhan|lay) (giup|ho)(?![a-z])|(gui|de)( o| cho| lai)? ?(bao ve|le tan|hang xom)",
  "(khong|ko|k|hong|hok) (co (ai )?(o )?|ai o |o )nha(?![a-z])",
].map((x) => `(?<![a-z])(?:${x})`).join("|"));
const KHONG_PHAI_DAN = /\?|khi nao|bao gio|bao lau|may ngay|(?<![a-z])(clip|video|bai tap|tra bai|chuyen khoan|ck|stk)(?![a-z])/;
// Bỏ dấu thì "nhắn thầy" thành "nhận thay", chữ đệm "nha" thành "nhà" ⇒ tin gõ có dấu thì tách hai chữ này ra trước.
export const boDan = (s) => { const t = String(s ?? "").normalize("NFC"); return bo(/[à-ỹđ]/i.test(t) ? t.replace(/(?<!\p{L})nha(?!\p{L})/giu, " ").replace(/nhắn/giu, "nt") : t); };
export const laDan = (t) => { const x = boDan(t); return !!x && x.length <= 220 && DAN_GIAO.test(x) && !KHONG_PHAI_DAN.test(x); };
// 19/12 thầy câu 28 (BÍ THƯ chốt): ghi chú đơn = nhiều dòng, mỗi dòng một loại. Đây là chỗ Sales nói với bên vận đơn, thay cột Ghi chú
// của sheet Sales; đi theo phiếu chốt → tạo hồ sơ → web Sales. Dòng Thanh toán là chỗ nối sang việc nhớ hạn trả nốt (chưa dựng).
export const LOAI_GHI_CHU = ["van-don", "thanh-toan", "don-hoc", "khac"];
export const SO_DONG_GHI_CHU = 8;
const GC_THANH_TOAN = /(?<![a-z])(coc|tra not|chuyen not|dong not|con lai|con thieu|thanh toan|payfull|pay full|tra gop|tra sau|lan 2|dot 2|chuyen khoan|giao dich|stk|so tai khoan|ngan hang)(?![a-z])|(?<![a-z])(gui|chuyen|dong|tra) truoc (?:\d+ ?(?:k|tr|trieu)|\d{3}(?:[.,]\d{3})+)(?![a-z\d])/; // "em gửi trước 1tr" (Uỷ ban lượt 32 thử lại)
const GC_DON_HOC = /(?<![a-z])(gia han|cho be|be (lon|nho|thu)|(2|hai|3|ba) be|dong nhac|nang goi|len goi|upgrade|doi goi|dang ky cho|lo trinh|khoa hoc|bao luu)(?![a-z])/;
const GC_VAN_DON = /(?<![a-z])(giao|ship|shipper|nhan hang|nhan sach|nguoi nhan|buu dien|le tan|bao ve|van don)(?![a-z])/;
/** Máy gán loại cho một dòng ghi chú; Sales đổi được trên phiếu. */
export function loaiGhiChu(text) {
  const x = boDan(text);
  if (!x) return "khac";
  if (DAN_GIAO.test(x)) return "van-don";
  if (GC_THANH_TOAN.test(x)) return "thanh-toan";
  if (GC_DON_HOC.test(x)) return "don-hoc";
  return GC_VAN_DON.test(x) ? "van-don" : "khac";
}
/** Ghi chú khung gửi lên ⇒ các dòng {loai, noiDung}. Khung bản cũ gửi một chuỗi ⇒ một dòng, máy gán loại. Loại lạ / trống ⇒ máy gán. */
export function chuanGhiChu(dong, chuoi) {
  const vao = Array.isArray(dong) ? dong : String(chuoi ?? "").trim() ? [{ noiDung: chuoi }] : [];
  const ra = [];
  for (const d of vao) {
    const noiDung = String(d?.noiDung ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
    if (!noiDung || ra.some((x) => x.noiDung === noiDung)) continue;
    ra.push({ loai: LOAI_GHI_CHU.includes(d?.loai) ? d.loai : loaiGhiChu(noiDung), noiDung });
  }
  return ra.slice(0, SO_DONG_GHI_CHU);
}
/** Các dòng ⇒ một chuỗi, cho cột Ghi Chú của sheet và khung bản cũ. */
export const ghiChuChuoi = (dong) => (dong || []).map((d) => d.noiDung).join("; ").slice(0, 300);
