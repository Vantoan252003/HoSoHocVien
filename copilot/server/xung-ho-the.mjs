// 13/12/2026 thầy: "cho nó tham chiếu 1 nguồn thôi (và nhớ nguồn đó GV có quyền sửa khi cần)".
// Xưng hô của THẺ BỐI CẢNH (Trợ lý GV, máy soạn câu sửa bài) và PHIẾU ĐÁNH GIÁ lấy từ hồ sơ (students.salutation, đọc qua lib/xung-ho.mjs).
// Đè lúc ĐỌC thẻ, không đè lúc làm thẻ: thẻ đã lưu từ trước cũng theo, GV đổi trong hồ sơ là lần mở sau đổi theo, không gọi lại AI.
// Hồ sơ trống, chưa nối được mã, hoặc hai người khác chữ chung hội thoại ⇒ giữ chữ máy đếm như cũ. Không hỏi Pancake, không ghi gì.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { xungHoSo } from "../lib/xung-ho.mjs";

const D = new URL("../data-private/ho-so-hoc-vien/", import.meta.url);
const nho = new Map();
function docJ(ten) { // nhớ theo giờ sửa file: the-hoc-vien.json vài MB, không đọc lại mỗi lần mở thẻ
  const p = fileURLToPath(new URL(ten, D));
  let mt = 0; try { mt = fs.statSync(p).mtimeMs; } catch { return {}; }
  const cu = nho.get(ten); if (cu?.mt === mt) return cu.v;
  let v; try { v = JSON.parse(fs.readFileSync(p, "utf8")) || {}; } catch { return cu?.v ?? {}; }
  nho.set(ten, { mt, v }); return v;
}
// Xưng hô theo NGƯỜI: gộp mọi khoá của cùng học viên (cung). Mã có đuôi gói "A09999 (12W)" thì tra cả mã gốc.
const moiMa = (ma) => { const the = docJ("the-hoc-vien.json").the || {}, ra = new Set();
  for (const m of [].concat(ma ?? [])) for (const x of [m, ...(the[m]?.cung || [])]) { ra.add(x); ra.add(String(x).split(" ")[0]); }
  return [...ra]; };

/** Chữ trong hồ sơ theo mã khoá, hoặc null. */
export const xungTheoMa = (ma) => xungHoSo(moiMa(ma));
/** Chữ trong hồ sơ theo hội thoại Page lớn, hoặc null. Bảng nối sẵn trước, rồi mã mà thẻ học viên tự tìm được trong ghi chú. */
export function xungTheoHoiThoai(convId) {
  const ma = docJ("the-hoc-vien.json").conv?.[convId];
  return xungTheoMa(ma?.length ? ma : docJ("noi-them.json")[convId]);
}

/** Trả thẻ mới có xưng hô theo hồ sơ; không sửa thẻ đưa vào. Tệp KHÔNG suy từ xưng hô: chỉ giữ nhóm "Trẻ em/Phụ huynh" máy đã thấy trong chat. */
export function deXungHo(card, convId) {
  const goi = card ? xungTheoHoiThoai(convId) : null;
  if (!goi) return card;
  const tep = card.xung_ho?.tep;
  return { ...card, xung_ho: { cap: `${goi} – thầy`, goi, tuHoSo: true, tep: tep === "Trẻ em/Phụ huynh" ? tep : "", can_cu: "Chữ đã lưu trong hồ sơ học viên", nguon: [] } };
}
