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
