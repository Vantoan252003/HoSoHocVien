// 02/12/2026 (anh Dũng duyệt, DL-046): "qua 5 phiên sửa mới dùng lại câu cũ", để nhiều học viên không nhận cùng một câu.
// - PHIÊN đếm theo HỌC VIÊN, không theo lần bấm "Viết": viết lại cho cùng một học viên trong 6 giờ vẫn là phiên đó.
// - Một câu đã nằm trong nháp của một học viên thì 5 học viên kế tiếp không nhận lại (số 5 đổi được: "khoNghiPhien" trong data-private/cau-hinh.json).
// - Câu nào đã đưa cho AI khi viết cho một học viên thì các lần sau không đưa lại cho chính học viên đó (lặp với cùng một người là dễ lộ nhất).
// - Nhớ MỌI câu đã đưa cho AI ở lượt đó (30–40 câu), không chỉ câu nằm trong nháp: đo đối chứng 02/12, mỗi kiểu 3 lần, nhớ hết thì mức lặp 18–23%,
//   chỉ nhớ câu nằm trong nháp thì 20–30%. Dòng ít câu không bị "cạn" vì đã có luật lấy câu lâu nhất chưa dùng. cauTrongNhap chỉ còn dùng để ghi log và đo.
// - Dòng nào mọi câu đều đang nghỉ thì lấy câu LÂU NHẤT chưa dùng (không bốc ngẫu nhiên), nên khoảng cách giữa hai lần lặp luôn dài nhất có thể.
// Sổ nhớ ở data-private/ref-sua-bai/so-thuoc/kho-cau-da-dung.json (không commit); mã hội thoại được băm, không lưu mã thật.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const F_NHO = join(ROOT, "data-private", "ref-sua-bai", "so-thuoc", "kho-cau-da-dung.json");
const F_CAU_HINH = join(ROOT, "data-private", "cau-hinh.json");
export const NGHI_PHIEN = 5; // một câu dùng xong thì nghỉ 5 học viên
const GIO_CUNG_PHIEN = 6; // viết lại cho cùng học viên trong 6 giờ: không tính thêm phiên
const NHO_MOI_HV = 400, NHO_SO_HV = 3000; // giữ sổ không phình: 400 câu gần nhất mỗi học viên, 3000 học viên gần nhất

/** Số phiên nghỉ đang áp dụng (mặc định 5; quản lý đổi bằng "khoNghiPhien" trong cau-hinh.json). */
export const soPhienNghi = () => { try { const n = JSON.parse(readFileSync(F_CAU_HINH, "utf8")).khoNghiPhien; return Number.isInteger(n) && n >= 0 && n <= 50 ? n : NGHI_PHIEN; } catch { return NGHI_PHIEN; } };
/** Sổ nhớ: dem = số phiên đã viết; cau[câu] = số thứ tự phiên gần nhất có câu đó; hv[mã băm] = { p: phiên gần nhất, luc, cau: các câu học viên này đã nhận }. */
export const nhoRong = () => ({ dem: 0, cau: {}, hv: {} });
/** Mã băm của hội thoại (không lưu mã Pancake thật trong sổ nhớ). */
export const maHv = (convId) => createHash("sha256").update(String(convId)).digest("hex").slice(0, 16);

/** Số thứ tự phiên nếu viết cho học viên này ngay bây giờ. */
export function phienCua(nho, hv, bayGio = Date.now()) {
  const cu = nho.hv?.[hv];
  return cu && bayGio - cu.luc <= GIO_CUNG_PHIEN * 36e5 ? nho.dem : (nho.dem || 0) + 1;
}

/** Luật tránh của lượt viết này.
 *  chan(q): câu q chưa được dùng lại (học viên này đã nhận, hoặc mới dùng trong `nghi` phiên gần đây).
 *  tuoi(q): càng nhỏ càng lâu chưa dùng; câu học viên này đã nhận thì xếp cuối. Dùng khi mọi câu của một dòng đều đang nghỉ. */
export function luatTranh(nho, hv, { nghi = NGHI_PHIEN, bayGio = Date.now() } = {}) {
  const phien = phienCua(nho, hv, bayGio), cuaHv = new Set(nho.hv?.[hv]?.cau || []), lan = (q) => nho.cau?.[q];
  return { phien, chan: (q) => cuaHv.has(q) || (lan(q) != null && phien - lan(q) <= nghi), tuoi: (q) => (cuaHv.has(q) ? 1e9 : 0) + (lan(q) ?? 0) };
}

/** Ghi nhận các câu của lượt viết cho học viên này (sửa sổ tại chỗ, trả lại sổ). Gọi cả khi không có câu nào: vẫn tính là một phiên. */
export function capNhatNho(nho, hv, dsCau = [], bayGio = Date.now()) {
  const phien = phienCua(nho, hv, bayGio), moi = [...new Set(dsCau.map(String))];
  nho.dem = phien; nho.cau ??= {}; nho.hv ??= {};
  for (const q of moi) nho.cau[q] = phien;
  nho.hv[hv] = { p: phien, luc: bayGio, cau: [...(nho.hv[hv]?.cau || []).filter((q) => !moi.includes(q)), ...moi].slice(-NHO_MOI_HV) };
  const ds = Object.entries(nho.hv);
  if (ds.length > NHO_SO_HV) nho.hv = Object.fromEntries(ds.sort((a, b) => b[1].luc - a[1].luc).slice(0, NHO_SO_HV));
  return nho;
}

// So chữ: bỏ dấu câu, viết thường, đổi vài chữ viết tắt hay gặp (thầy viết "e", "ko", "đc"; AI hay viết đủ chữ).
const TAT = { e: "em", ko: "không", k: "không", hông: "không", đc: "được", dc: "được" };
const tachTu = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean).map((w) => TAT[w] || w);
/** Trong các câu đã đưa cho AI, câu nào thật sự nằm trong nháp: nháp có một cụm 5 từ liền của câu đó (câu dưới 8 từ: 4 từ, hoặc cả câu nếu ngắn hơn).
 *  Câu có "…" (chỗ đã lược) thì xét từng mảnh. */
export function cauTrongNhap(dsCau, bubbles) {
  const nhap = (bubbles || []).map((b) => " " + tachTu(b).join(" ") + " ");
  const co = (q) => String(q).split("…").some((manh) => {
    const w = tachTu(manh); if (w.length < 3) return false;
    const n = w.length >= 8 ? 5 : Math.min(4, w.length);
    for (let i = 0; i + n <= w.length; i++) { const g = " " + w.slice(i, i + n).join(" ") + " "; if (nhap.some((b) => b.includes(g))) return true; }
    return false;
  });
  return [...new Set((dsCau || []).map(String))].filter(co);
}

// ---------- đọc / ghi sổ trên đĩa ----------
export function docNho() {
  try { const d = JSON.parse(readFileSync(F_NHO, "utf8")); return d && typeof d === "object" && !Array.isArray(d) ? { dem: d.dem || 0, cau: d.cau || {}, hv: d.hv || {} } : nhoRong(); } // sổ kiểu cũ (mảng câu) thì bắt đầu lại
  catch { return nhoRong(); }
}
/** Viết xong một nháp: ghi phiên của hội thoại này và các câu đã đưa cho AI ở lượt đó. Trả số thứ tự phiên. */
export function ghiPhien(convId, dsCau, bayGio = Date.now()) {
  const nho = capNhatNho(docNho(), maHv(convId), dsCau, bayGio);
  try { writeFileSync(F_NHO, JSON.stringify(nho)); } catch { /* máy không có data-private: bỏ qua */ }
  return nho.dem;
}
