// 28/11: thẻ học viên trên khung Trợ lý (thầy: "bảo lưu xong phải điền note Pancake rất thủ công").
// Đọc data-private/ho-so-hoc-vien/the-hoc-vien.json (demo/xuat-the-hv.py ghi khi dựng lại web Hồ sơ). CHỈ ĐỌC, không AI, không ghi Pancake.
// Hội thoại → mã khoá: bảng nối sẵn (noi-pancake) trước; không có thì dò mã trong ghi chú Pancake (chỉ đọc).
// Không ghi log nội dung học viên.
import { theCoWeb } from "../lib/bao-luu-the.mjs"; // 14/12: bảo lưu nhập trên web cũng tính, không chờ sheet
import { readFileSync, statSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { nhoNoiThem, thieuCuaConv } from "./thieu-ma.mjs";
import { laDongHanh } from "../lib/dong-hanh.mjs"; // 15/12: huy hiệu ★ Đồng Hành do app Hồ sơ tính, ở đây chỉ đọc

const F = join(dirname(fileURLToPath(import.meta.url)), "..", "data-private", "ho-so-hoc-vien", "the-hoc-vien.json");
let kho = null, mtime = 0;
function doc() {
  if (!existsSync(F)) return null;
  const t = statSync(F).mtimeMs;
  if (!kho || t !== mtime) { kho = JSON.parse(readFileSync(F, "utf8")); mtime = t; }
  return { ...kho, the: theCoWeb(kho.the) };
}

// tuGhiChu: async () => [mã…] — chỉ gọi khi bảng nối không có hội thoại này.
export async function theHocVien(convId, tuGhiChu) {
  const k = doc();
  if (!k) return { loi: "Chưa có dữ liệu hồ sơ cho Trợ lý. Dựng lại web Hồ sơ (nap-ho-so-that.py)." };
  let ma = k.conv[convId] || [], nguon = "noi";
  if (!ma.length && tuGhiChu) {
    const tu = (await tuGhiChu()) || [];
    ma = Object.keys(k.the).filter((x) => tu.includes(k.the[x].ma) && !k.the[x].nguon);
    nguon = "ghi-chu";
    if (ma.length) nhoNoiThem(convId, ma.map((x) => k.the[x].ma)); // 30/11: lần soát "thiếu mã" sau coi là đã có
  }
  const hay = new Set();
  for (const m of ma) { hay.add(m); for (const c of k.the[m]?.cung || []) hay.add(c); }
  const ds = [...hay].map((x) => ({ k: x, ...k.the[x], cung: undefined, laCuaHoiThoai: ma.includes(x) }))
    .sort((a, b) => (b.sd ?? b.rd ?? 0) - (a.sd ?? a.rd ?? 0));
  // 30/11 thầy: khoá mà ghi chú Pancake của hội thoại này chưa có mã ⇒ thẻ hiện nút điền sẵn dòng mã vào ô ghi chú (người nhấn Enter).
  const thieu = nguon === "noi" ? thieuCuaConv(convId).filter((x) => hay.has(x)) : [];
  // 15/12 thầy: huy hiệu theo NGƯỜI (app trả mọi mã của người đó); mã nào trong thẻ có là cả thẻ có.
  const dongHanh = ds.some((x) => laDongHanh(x.k));
  return { ngay: k.ngay, nguon, the: ds, thieu, dongHanh };
}
