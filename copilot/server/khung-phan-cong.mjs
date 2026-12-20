// KHUNG PHÂN CÔNG GV TRONG CA. Cả luật nằm trong file này; server/checklist.mjs chỉ giữ sổ, không tự quyết ai làm gì.
// 15/12 ~12:45 thầy nêu lại khung, thứ tự từ trên xuống (SỞ GIÁO DỤC viết theo lời thầy, chưa có phần Dũng gửi sau):
//   1. Khách ĐỒNG HÀNH: hạng 1, hết Đồng hành mới xét xuống dưới.
//   2. Học viên của GV phụ trách: có tin trong khung ca GV đó đang làm thì tự giao cho GV đó. Chỉ là râu ria, bảo lưu, tâm sự thì lọt xuống các bậc dưới.
//   3. CA GẤP (chỉ AI nhận ra): hai ca cùng gấp thì xét 3 màng lọc: vừa đóng tiền 14 ngày → chờ lâu hơn → tác vụ (Sửa bài → Xử lý v.đề → Giải đáp → Tâm sự; hybrid theo trọng số).
//   4. CHECK TRÌNH ĐỘ (Sales bấm Request Check): ngay sau ca gấp.
//   5. CA TỒN: chờ lâu nhất trước, cùng 3 màng lọc như ca gấp.
//   6. Râu ria, rồi BẢO LƯU đứng bét trong mọi hoàn cảnh.
//   Mỗi GV tối đa 5 WU / 30 phút (10 WU/giờ), co giãn theo lưu lượng. Quá hạn thì chuyển thẳng người khác. Vào ca trễ y như bot (mục 6 thư Dũng 15/12).
// 15/12 chiều thầy chốt 12 chỗ (BÍ THƯ chuyển lời): Đồng hành = huy hiệu hồ sơ hoặc tag Đồng hành trên Pancake; GV phụ trách BẢO LƯU (để trống, không đoán);
//   râu ria giao khi mọi bậc khác đã xong, chỉ trên bảo lưu; WU theo chính sách lương, râu ria 0,1; hybrid cộng WU; chờ chênh dưới 5 phút = bằng nhau;
//   bỏ mốc tồn: ca không gấp, không check xếp theo thời gian chờ, ngang nhau xét 3 lọc; vừa đóng tiền = ngày đăng ký/gia hạn trong hồ sơ;
//   co giãn = WU đang chờ chia số GV đang trực, làm tròn lên, tối đa 5, tính theo số đang giữ cùng lúc; quá hạn 30 phút chuyển thẳng mọi ca; vào ca trễ như bot mục 6.
// Thay khung = thay file này, giữ nguyên các tên được export.
const PHUT = 60e3, GIO = 3600e3, NGAY = 864e5;

/** wu: theo chính sách lương GV sửa bài (bảng 7 tác vụ, mục 6.1 van-hanh/BOI_CANH_TONG_THE_HE_THONG_SUA_BAI_ONLINE_THAY_MINH_PIANO_V1_0.md; thầy 15/12 "giữ luật WU … Râu ria là 0,1 WU").
 *  nang: trọng số tác vụ khi hai ca ngang nhau (thầy: Sửa bài → Xử lý v.đề → Giải đáp → Tâm sự). */
export const LOAI = {
  "sua-bai": { ten: "Sửa bài", wu: 1, nang: 8 },
  "xu-ly": { ten: "Xử lý vấn đề", wu: 0.3, nang: 4 },
  "giai-dap": { ten: "Giải đáp", wu: 0.3, nang: 2 },
  "tam-su": { ten: "Tâm sự", wu: 0.5, nang: 1 },
  "check": { ten: "Check trình độ", wu: 1, nang: 0 },
  "rau-ria": { ten: "Râu ria", wu: 0.1, nang: 0 },
  "bao-luu": { ten: "Bảo lưu", wu: 0.3, nang: 0 },
};
/** Loại "kém quan trọng": ca của học viên phụ trách chỉ có những loại này thì không tự giao cho GV phụ trách. */
const NHE = new Set(["tam-su", "rau-ria", "bao-luu"]);

export const HAN = 30 * PHUT;
export const QUA_LAU = 3 * NGAY; // [nền] chờ quá 3 ngày: có thể đã trả lời qua Messenger nên máy không thấy ⇒ không tự giao, Quản lý xem lại
export const TRAN = 5, CUA_SO = 30 * PHUT; // [thầy] tối đa 5 WU mỗi 30 phút
export const WU_MOI_GIO = (TRAN * GIO) / CUA_SO; // 10 WU/giờ: khẩu phần tối đa cả ca
export const YEN = 2 * PHUT; // GV (hay học viên) nhắn xong, im 2 phút thì coi là xong lượt
export const MOI_DONG = 14 * NGAY; // [thầy] vừa đóng tiền trong 14 ngày
export const BANG_NHAU = 5 * PHUT; // [thầy] chờ chênh nhau dưới 5 phút thì coi là bằng nhau
export const VAO_TRE = 15 * PHUT; // [bot mục 6] quá 15 phút mới là vào ca trễ
export const MO_GAN = 10 * PHUT; // [bot, BÍ THƯ 20/12] GV vừa mở hội thoại trong 10 phút thì ca chưa ai giữ giao thẳng người đó

/** Các loại việc của một ca (hybrid = nhiều loại). */
export const cac = (v) => (v.cac?.length ? v.cac : [v.loai]);
/** Trọng số tác vụ của ca, hybrid cộng lại [thầy]: Sửa bài + Xử lý nặng hơn Sửa bài + Tâm sự. */
export const nang = (v) => cac(v).reduce((s, x) => s + (LOAI[x]?.nang || 0), 0);
/** WU của ca: hybrid cộng WU các loại [thầy "đúng rồi"]. Theo chính sách lương: Giải đáp và Xử lý vấn đề là MỘT tác vụ (0,3 tính một lần);
 *  "Bảo lưu + Tâm sự không Hybrid" (chuyện kể trong chính yêu cầu bảo lưu không cộng thêm Tâm sự). */
export function wu(v) {
  const c = new Set(cac(v).map((x) => (x === "xu-ly" ? "giai-dap" : x)));
  if (c.has("bao-luu")) c.delete("tam-su");
  return Math.round([...c].reduce((s, x) => s + (LOAI[x]?.wu ?? 0.3), 0) * 10) / 10;
}
const chiNhe = (v) => cac(v).every((x) => NHE.has(x));
const moiDong = (v, now) => v.dong != null && now - v.dong <= MOI_DONG;

/** Bậc của một việc với một GV. Số nhỏ làm trước. ma: nhãn hiện trên màn hình. */
export function nhom(v, gv, now) {
  const c = cac(v);
  // 20/12 thầy "có chia, nhưng phải nằm ở tầng ưu tiên kém hơn": học viên ĐANG bảo lưu nhắn gì (bài, câu hỏi, lỗi video) cũng đứng bét,
  // kể cả AI thấy gấp. Riêng ca Sales, CSKH hay Quản lý ghim tay (v.tay) giữ tầng ghim như cũ (BÍ THƯ 20/12).
  if (v.baoLuu) { if (!v.tay) return { so: 8, ma: "bao-luu" }; }
  else if (c.every((x) => x === "bao-luu")) return { so: 8, ma: "bao-luu" }; // việc xin bảo lưu đứng bét trong mọi hoàn cảnh
  else if (c.every((x) => x === "rau-ria" || x === "bao-luu")) return { so: 7, ma: "rau-ria" }; // đứng trước bảo lưu là râu ria
  if (v.dongHanh) return { so: 0, ma: "dong-hanh" };
  if (v.phuTrach && v.phuTrach === gv?.id && !chiNhe(v)) return { so: 1, ma: "cua" }; // GV phụ trách: thầy BẢO LƯU; hồ sơ chưa có ô này nên bậc này đang trống
  if (v.gap) return { so: 2, ma: "gap" };
  if (v.loai === "check") return { so: 3, ma: "check" };
  return { so: 4, ma: "" }; // ca tồn: thầy "chỉ cần ưu tiên từ dưới lên trên thôi, xét theo thời gian chờ", không có mốc giờ
}

/** 3 màng lọc của thầy: vừa đóng tiền 14 ngày → chờ lâu hơn → tác vụ nặng hơn. */
function locBa(a, b, now) {
  const d = moiDong(b, now) - moiDong(a, now); if (d) return d;
  if (Math.abs(a.tu - b.tu) > BANG_NHAU) return a.tu - b.tu;
  return nang(b) - nang(a) || a.tu - b.tu;
}
/** Việc nào trước. Râu ria, bảo lưu: chờ lâu trước. */
export function soSanh(a, b, gv, now) {
  const na = nhom(a, gv, now).so, nb = nhom(b, gv, now).so;
  return na - nb || (na >= 7 ? a.tu - b.tu : locBa(a, b, now));
}

/** Người này có được nhận việc này không (chưa xét còn chỗ). truc: id → GV đang trực. */
export function duocNhan(v, gv, truc = {}) {
  if (v.loai === "check" && !gv.check) return false;
  if (v.phuTrach && truc[v.phuTrach] && v.phuTrach !== gv.id && !chiNhe(v) && !(v.tranh || []).includes(v.phuTrach)) return false; // GV phụ trách đang trực: để cho người đó
  return !(v.tranh || []).includes(gv.id); // vừa để quá hạn hay vừa chuyển đi
}

/** Mức mỗi GV giữ cùng lúc, co giãn theo lưu lượng [thầy "ừ"]: WU đang chờ chia đều số GV đang trực, làm tròn lên, tối đa 5.
 *  can = WU chưa giao + WU đang có người giữ (đều là học viên còn chờ trả lời). Tính lại mỗi lượt quét (2 phút). */
export const mucGiao = (can, soGV) => Math.min(TRAN, Math.max(1, Math.ceil(can / Math.max(1, soGV) - 1e-9)));

/** Còn nhận thêm được bao nhiêu WU. daGiao = WU người này đang giữ cùng lúc [thầy]. */
export function sucChua(gv, now, muc, daGiao) {
  const con = gv.den - now;
  if (con < 5 * PHUT) return 0; // [nền] không giao ca chắc chắn không kịp
  return Math.max(0, (con < 30 * PHUT ? Math.min(muc, 2) : muc) - daGiao); // [bot] còn dưới 30 phút thì tối đa 2 WU
}

/** Nhiều người cùng nhận được một việc: GV phụ trách → người vừa trả lời học viên này → người đang giữ ít nhất. */
export function chonNguoi(v, ds) {
  return [...ds].sort((a, b) => (b.id === v.phuTrach) - (a.id === v.phuTrach) || (b.id === v.nguoiCu) - (a.id === v.nguoiCu) || a.daGiao - b.daGiao || (a.id < b.id ? -1 : 1))[0];
}

/** Quá hạn 30 phút mà chưa trả lời, mọi loại ca: [thầy] chuyển thẳng cho người khác (bot giữ thêm một lượt, thầy bỏ). */
export const quaHan = () => "chuyen";

/** Vào ca trễ (bot mục 6): tính bằng tin trả lời đầu tiên; quá 15 phút và đầu ca có bài mới là trễ; xong đúng hạn mọi ca lượt đầu thì không tính.
 *  Trả số phút trễ, ca kéo dài đúng chừng ấy. */
export function phutTre({ tu, vao, dauCo, dauDungHan }) {
  if (!vao || !dauCo || dauDungHan || vao - tu <= VAO_TRE) return 0;
  return Math.round((vao - tu) / PHUT);
}

/** Không có AI: chỉ nhận clip và câu hỏi (clip = Sửa bài, có dấu hỏi = Giải đáp). */
export const phanLoai = (k) => (k.includes("clip") ? "sua-bai" : k.includes("hoi") ? "giai-dap" : null);
