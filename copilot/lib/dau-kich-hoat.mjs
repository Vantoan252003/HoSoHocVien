// 17/12/2026 BÍ THƯ giao SỞ Y TẾ: kích hoạt khoá ngay trong khung Trợ lý ghi thẳng vào web Hồ sơ, nhưng Việc hôm nay của CSKH
// tính từ the-hoc-vien.json, file này chỉ dựng lại khi nạp sheet buổi sáng ⇒ người vừa kích hoạt vẫn còn dòng "Nhắc kích hoạt",
// CSKH có thể nhắc nhầm người đã kích hoạt. Dấu ở đây: kích hoạt xong thì ghi, Hoàn tác thì xoá; Việc hôm nay bỏ dòng ngay.
// Dấu chỉ có hiệu lực tới lần dựng lại the-hoc-vien.json kế tiếp (thẻ mới đã có ngày bắt đầu từ web, khỏi cần dấu).
// Chỉ đọc / ghi data-private/ho-so-hoc-vien/kich-hoat-trong-khung.json. Không tên, Gmail hay số điện thoại: chỉ mã khoá, ngày, mã người bấm.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const P = fileURLToPath(new URL("../data-private/ho-so-hoc-vien/kich-hoat-trong-khung.json", import.meta.url));
const NGAY = /^\d{4}-\d{2}-\d{2}$/, GIU_MS = 7 * 864e5;

let nho = { mt: -1, ds: {} };
/** {mã khoá: {sd: "yyyy-mm-dd", het: "yyyy-mm-dd" | null, luc: ms, ai: mã người bấm}} */
export function docDauKichHoat() {
  let mt = -1; try { mt = fs.statSync(P).mtimeMs; } catch { return {}; }
  if (mt === nho.mt) return nho.ds;
  let ds = {}; try { ds = JSON.parse(fs.readFileSync(P, "utf8")).ds || {}; } catch {}
  nho = { mt, ds };
  return ds;
}

function ghi(ds) {
  fs.mkdirSync(path.dirname(P), { recursive: true });
  fs.writeFileSync(P + ".tam", JSON.stringify({ ds }));
  fs.renameSync(P + ".tam", P);
  try { nho = { mt: fs.statSync(P).mtimeMs, ds }; } catch {}
}

/** Kích hoạt xong trong khung (kể cả lần rớt mạng mà đọc lại thấy đã lưu). Lỗi ghi dấu không làm hỏng việc kích hoạt. */
export function ghiDauKichHoat(ma, sd, het = null, ai = "", luc = Date.now()) {
  if (!ma || !NGAY.test(String(sd || ""))) return;
  try {
    const ds = { ...docDauKichHoat() };
    for (const [k, v] of Object.entries(ds)) if (!(luc - (v?.luc || 0) < GIU_MS)) delete ds[k];
    ds[String(ma)] = { sd: String(sd), het: NGAY.test(String(het || "")) ? String(het) : null, luc, ai: String(ai || "").slice(0, 40) };
    ghi(ds);
  } catch {}
}

/** Hoàn tác kích hoạt trong khung ⇒ bỏ dấu, dòng "Nhắc kích hoạt" hiện lại. */
export function boDauKichHoat(ma) {
  try {
    const ds = { ...docDauKichHoat() };
    if (!Object.hasOwn(ds, String(ma))) return;
    delete ds[String(ma)];
    ghi(ds);
  } catch {}
}

/**
 * {mã khoá: {sd, het}} ("yyyy-mm-dd") của các khoá vừa kích hoạt trong khung mà thẻ học viên chưa kịp có.
 * Dấu cũ hơn lần dựng thẻ (`theLuc`, giờ sửa file the-hoc-vien.json) thì bỏ: thẻ đã đọc lại từ web, theo thẻ.
 */
export function kichHoatSauThe(theLuc) {
  const ra = {};
  for (const [ma, v] of Object.entries(docDauKichHoat())) if (v && NGAY.test(v.sd) && v.luc > theLuc) ra[ma] = { sd: v.sd, het: NGAY.test(String(v.het || "")) ? v.het : null };
  return ra;
}
