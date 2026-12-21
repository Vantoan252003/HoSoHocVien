// 13/12/2026 thầy duyệt "Nối luôn": mọi tin CSKH lấy XƯNG HÔ TỪ HỒ SƠ trước (ô students.salutation của app Hồ sơ, theo người);
// ô trống thì mới dùng chữ máy đoán như cũ. File này CHỈ ĐỌC bản chép data-private/ho-so-hoc-vien/xung-ho.json
// (server/dong-bo-xung-ho.mjs chép về 20 giây một lần). Không có đường nào ghi ngược vào hồ sơ.
// Xưng hô KHÔNG suy ra tệp học viên: "con" không phải trẻ em, "sr" / "cha" là người tu.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const P = fileURLToPath(new URL("../data-private/ho-so-hoc-vien/xung-ho.json", import.meta.url));
let nho = { mt: -1, ds: {} };
function doc() {
  let mt = 0; try { mt = fs.statSync(P).mtimeMs; } catch {}
  if (mt !== nho.mt) { let ds = {}; if (mt) try { ds = JSON.parse(fs.readFileSync(P, "utf8")).ds || {}; } catch { return nho.ds; } nho = { mt, ds }; }
  return nho.ds;
}
/** Chữ xưng hô đã lưu trong hồ sơ của mã khoá (hoặc nhiều mã cùng hội thoại). Trống, hoặc hai người khác chữ chung hội thoại ⇒ null. */
export function xungHoSo(ma) {
  const ds = doc(), co = new Set([].concat(ma ?? []).map((m) => String(ds[m] || "").trim()).filter(Boolean));
  return co.size === 1 ? [...co][0] : null;
}
/** Đổi mỗi khi có người đổi xưng hô trong hồ sơ (để Trợ lý tải lại danh sách). */
export const phienXungHo = () => { doc(); return Math.round(nho.mt); };
/** Viết hoa chữ đầu (đầu câu), phần còn lại giữ nguyên chữ người gõ. */
export const hoaDau = (x) => x.charAt(0).toUpperCase() + x.slice(1);

// 5 dãy câu nhắc trả bài trên Pancake: mỗi dãy viết sẵn một cách gọi. Cách gọi khác thì dùng dãy "em" rồi đổi chữ "em".
const CHU_DAY = { nt: "em", nat: "em", ng: "chị", nag: "anh", te: "con" };
/**
 * Dãy phải dùng khi hồ sơ có xưng hô. Dãy đang dùng đã viết đúng chữ đó ⇒ giữ. "con" không tự chuyển sang dãy "te":
 * dãy đó viết cho trẻ em ("bé ơi", "ba mẹ"), mà người lớn cũng có thể xưng con.
 */
export function dayTheoXung(dayCu, xung, nam) {
  if (!xung || CHU_DAY[dayCu] === xung) return dayCu;
  return xung === "chị" ? "ng" : xung === "anh" ? "nag" : CHU_DAY[dayCu] === "em" ? dayCu : nam ? "nat" : "nt";
}

// 19/12 thầy duyệt ("1. ok"): xưng "con" KHÔNG suy ra là trẻ em (có người lớn xưng con). Chỉ dùng dãy te và mẫu …K (/nhac1AK, /nhac1BK)
// khi có dấu hiệu chắc: CSKH đã từng gửi câu chỉ dãy te mới có, CSKH bấm "Trẻ em" ở thẻ nhắc, hoặc ghi chú Pancake có "te" / "PH".
// Không dò chữ trong tin ("bé", "phụ huynh"…): dễ bắt nhầm. Câu mẫu đầu dãy giống nhau ở cả 5 dãy ⇒ chỉ tính câu có đúng một dãy là te.
// "PH" phải viết hoa ("ph" thường hay là "phút": "gọi lại sau 15 ph"); không tính chữ dính gạch nối ("note-te"). Ghi chú thật 19/12: CSKH viết
// "TRẺ EM' 14" (đã đọc là dãy te qua ghi chú dãy), "XƯNG CON - NỮ TRẺ ' 4" (người lớn xưng con), "FB phụ" (không phải phụ huynh).
const TRE_GHI_CHU = /(^|[^\p{L}\p{N}_-])(te|TE|Te|PH|Ph)(?=$|[^\p{L}\p{N}_-])/u;
/** Ghi chú Pancake (chữ còn dấu) có đánh dấu trẻ em: chữ "te" hoặc "PH" (viết hoa) đứng riêng. "tê", "tế", "phụ", "15 ph" không tính. */
export const ghiChuTre = (t) => TRE_GHI_CHU.test(String(t ?? ""));
/** Câu mẫu gần nhất (để biết dãy, số câu): máy quét thấy (o.nh), lịch sử đầy đủ (th.nh), CSKH đánh dấu tay (tayNhac), ghi chú dãy (o.gc). Dùng chung nhắc trả bài và Việc hôm nay. */
export function mauGanNhat(o, th, tayNhac) {
  const mauTay = tayNhac && !tayNhac.rieng && tayNhac.i ? { ms: tayNhac.ms, i: tayNhac.i, s: tayNhac.s } : null;
  return [o?.nh && { ms: o.nh.ms, i: o.nh.i, ds: o.nh.ds }, th?.nh, mauTay, o?.gc && { ms: o.gc.ms, i: o.gc.i, s: o.gc.s }].filter(Boolean).sort((a, b) => b.ms - a.ms)[0] || null;
}
/** Dãy CSKH đã chọn, đúng thứ tự thẻ nhắc trả bài dùng (server/nhac-tra-bai.mjs goiY): nút ở thẻ, rồi câu mẫu gần nhất, ghi chú dãy, câu chỉ có một dãy. null = chưa rõ. */
export const dayDaChon = ({ tay, mau, o }) => tay || mau?.s || o?.gc?.s || (mau?.ds?.length === 1 ? mau.ds[0] : null) || null;
/**
 * Có dấu hiệu chắc là trẻ em không. tay: dãy CSKH bấm ở thẻ; mau: mauGanNhat(…);
 * o: bộ đệm máy quét (nh, gc, teGc: ghi chú te/PH, teMs: lần cuối gửi câu chỉ dãy te); th: thang đọc trọn lịch sử (nh, te, teGc).
 * 19/12 (Uỷ ban VƯỚNG): theo dãy CSKH chọn sau cùng, ĐÚNG dãy thẻ nhắc đang dùng (dayDaChon): dãy đó là te ⇒ có; dãy khác ⇒ không,
 * dù trước đó từng gửi câu te hay ghi chú có "PH". Chưa rõ dãy (chưa nhắc, hoặc chỉ có câu chung 5 dãy) ⇒ từng gửi câu te, hoặc ghi chú te/PH.
 */
export function coDauHieuTre({ tay, mau, o, th } = {}) {
  const d = dayDaChon({ tay, mau: mau === undefined ? mauGanNhat(o, th) : mau, o });
  if (d) return d === "te";
  return !!(o?.teMs || th?.te || o?.teGc || th?.teGc);
}
