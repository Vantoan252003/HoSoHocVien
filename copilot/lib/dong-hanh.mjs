// 15/12/2026 thầy: "rõ hồ sơ bây giờ đám đó đều có huy hiệu mà. … Trong tool extension hiện tại ko thể hiện là lỗi tắc trách quản trị"
// ⇒ thẻ học viên trên Trợ lý hiện "★ Đồng Hành" y web Hồ sơ. Trợ lý KHÔNG tự tính: app Hồ sơ (dong_hanh.khoa_dh, theo người cùng Gmail)
// trả mọi mã khoá của người có huy hiệu, server/dong-bo-dong-hanh.mjs chép về data-private/ho-so-hoc-vien/huy-hieu-dh.json.
// Một nguồn cho cả thẻ học viên lẫn Checklist (xếp khách Đồng hành lên đầu). Chưa có bản chép ⇒ không ai có huy hiệu (tắt êm như web).
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const P = fileURLToPath(new URL("../data-private/ho-so-hoc-vien/huy-hieu-dh.json", import.meta.url));
let nho = { mt: -1, ds: new Set() };
function doc() {
  let mt = 0; try { mt = fs.statSync(P).mtimeMs; } catch {}
  if (mt !== nho.mt) {
    let ds = new Set();
    if (mt) try { const o = JSON.parse(fs.readFileSync(P, "utf8")); ds = new Set(Array.isArray(o.ds) ? o.ds.map(String) : []); } catch { return nho.ds; }
    nho = { mt, ds };
  }
  return nho.ds;
}
/** Mã khoá này (hoặc một trong các mã) thuộc người được lên Khoá Đồng Hành. */
export function laDongHanh(ma) {
  const ds = doc();
  return [].concat(ma ?? []).some((m) => ds.has(String(m)));
}
