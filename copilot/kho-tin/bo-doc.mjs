// KHO TIN CHUNG — BỘ ĐỌC: một lượt đọc, nhiều việc (thầy duyệt 11/12, kế hoạch 15/12 mục 4C.8).
//   capNhat : hỏi Pancake hội thoại nào có cập nhật từ lần trước (1 lượt gọi / 60 hội thoại), đọc tin mới của hội thoại
//             trong phạm vi (thường 1 lượt gọi / hội thoại), cất vào kho. Tag + số tin lấy từ danh sách, không tốn thêm.
//   docDan  : đọc lần đầu TRỌN lịch sử các hội thoại trong phạm vi chưa đủ, ưu tiên học viên đang học, chia nhiều lượt,
//             trong trần lượt gọi mỗi giờ (ban ngày nhường cho việc khác).
// CHỈ ĐỌC Pancake. Không gửi tin, không đổi tag / ghi chú / trạng thái đã đọc.
import fs from "node:fs";
import path from "node:path";
import { PAGE, khoDir, noiDir, docJSON, ghiJSON, mayNay } from "./cau-hinh.mjs";
import { dsCapNhat, docHoiThoai, conLaiGio, thongKe } from "./pancake-doc.mjs";
import { cat, docMeta, maDaCo, ghiDanhSach, canDocMoi } from "./kho.mjs";

const fileTT = () => path.join(khoDir(), `trang-thai-${mayNay()}.json`);
export const docTrangThai = () => docJSON(fileTT(), { lanCuoi: {}, nhatKy: [] });
const ghiTrangThai = (tt) => { tt.nhatKy = (tt.nhatKy || []).slice(-200); ghiJSON(fileTT(), tt); };

/** Phạm vi: { lon: {conv: ưu tiên 1..3}, nho: {...}, zalo: {...}, tatCa: ["zalo"…] (page lấy mọi hội thoại) }. M3 dựng (pham-vi.mjs). */
export function docPhamVi() { // bản mới hơn giữa kho máy này và iCloud (M1 nhận phạm vi M3 dựng qua iCloud)
  const a = docJSON(path.join(khoDir(), "pham-vi.json"), null), b = docJSON(path.join(noiDir(), "pham-vi.json"), null);
  return [a, b].filter(Boolean).sort((x, y) => (y.luc || 0) - (x.luc || 0))[0] || { lon: {}, nho: {}, zalo: {}, tatCa: [] };
}
const trongPhamVi = (pv, pg, conv) => (pv.tatCa || []).includes(pg) || pv[pg]?.[conv] != null;

/** Một lượt đọc tin mới cho mọi page. `tuGiay` mặc định = lần trước − 5 phút (chồng lên cho chắc). */
export async function capNhat({ pages = PAGE, phamVi = docPhamVi(), lanDau = 2 * 86400, log = () => {} } = {}) {
  const tt = docTrangThai(); const kq = { ds: 0, doc: 0, tinMoi: 0, loi: 0, boQua: 0 };
  for (const pg of pages) {
    const batDau = Math.floor(Date.now() / 1000);
    const tu = tt.lanCuoi?.[pg] ? tt.lanCuoi[pg] - 300 : batDau - lanDau;
    let ds; try { ds = await dsCapNhat(pg, tu); } catch (e) { kq.loi++; log(`${pg}: không lấy được danh sách (${e.message})`); continue; }
    kq.ds += ds.length; let loiPg = 0;
    for (const c of ds) {
      const meta = docMeta(pg, c.id);
      if (!meta && !trongPhamVi(phamVi, pg, c.id)) { kq.boQua++; continue; } // ngoài phạm vi và chưa có trong kho
      if (!canDocMoi(meta, c)) { ghiDanhSach(pg, c); continue; }
      try {
        // Chưa có trong kho ⇒ chỉ lấy 1 trang (30 tin) cho kịp việc; phần cũ để docDan đọc dần.
        const r = await docHoiThoai(pg, c.id, { daCo: maDaCo(pg, c.id), toiDaTrang: meta ? 20 : 1, uuTien: true });
        kq.doc++;
        const hoTrong = !!meta && !r.het && !r.cham; // đọc 20 trang vẫn chưa gặp tin đã có ⇒ kho có khoảng trống
        kq.tinMoi += cat(pg, c.id, r.tin, { them: { ...r.meta, tags: c.tags, n: c.n, upd: c.upd, loai: c.loai }, het: r.het, hoTrong });
      } catch (e) { kq.loi++; loiPg++; if (e.code === "het_tran") break; }
    }
    if (!loiPg) { tt.lanCuoi = { ...(tt.lanCuoi || {}), [pg]: batDau }; } // lỗi ⇒ lần sau đọc lại từ mốc cũ (không sót)
  }
  tt.nhatKy.push({ luc: Date.now(), viec: "capNhat", ...kq, goi: thongKe.goi });
  ghiTrangThai(tt);
  return kq;
}

/** Hàng đợi đọc lần đầu: hội thoại trong phạm vi chưa đọc trọn lịch sử, ưu tiên 1 → 3, cùng ưu tiên thì hội thoại ít tin trước. */
export function hangDoi(phamVi = docPhamVi()) {
  const ra = [];
  for (const pg of PAGE) for (const [conv, uu] of Object.entries(phamVi[pg] || {})) {
    const m = docMeta(pg, conv); if (m?.du) continue;
    ra.push({ pg, conv, uu: Number(uu) || 3, n: m?.n ?? 1e9 });
  }
  return ra.sort((a, b) => a.uu - b.uu || a.n - b.n);
}

/** Đọc dần lịch sử cũ tới `hetLuc` (ms) hoặc hết trần giờ. Mỗi 30 trang cất một lần (máy tắt giữa chừng không mất phần đã đọc). */
export async function docDan({ hetLuc = Date.now() + 8 * 60e3, toiDa = Infinity, phamVi = docPhamVi(), log = () => {} } = {}) {
  const kq = { doc: 0, xong: 0, tin: 0, loi: 0, dung: "hết hàng đợi" };
  const conGio = () => Date.now() < hetLuc && conLaiGio() >= 40;
  for (const h of hangDoi(phamVi)) {
    if (kq.doc >= toiDa) { kq.dung = "đủ số thử"; break; }
    if (!conGio()) { kq.dung = Date.now() >= hetLuc ? "hết giờ lượt" : "chạm trần giờ"; break; }
    kq.doc++;
    try {
      // Đọc trọn từ tin mới nhất (không dừng ở tin đã có: phần mới có từ capNhat, phần cũ thì chưa).
      let count = 0, dau = true;
      for (;;) {
        const r = await docHoiThoai(h.pg, h.conv, { toiDaTrang: 30, tuCount: count });
        kq.tin += cat(h.pg, h.conv, r.tin, { them: dau ? { ...r.meta } : null, het: r.het });
        dau = false; count = r.count;
        if (r.het) { kq.xong++; break; }
        if (!conGio()) break; // lần sau đọc lại hội thoại này từ đầu (gộp theo mã tin, không trùng)
      }
    } catch (e) { kq.loi++; if (e.code === "het_tran") { kq.dung = "chạm trần giờ"; break; } log(`đọc dần lỗi: ${e.message}`); }
  }
  const tt = docTrangThai(); tt.nhatKy.push({ luc: Date.now(), viec: "docDan", ...kq, goi: thongKe.goi }); ghiTrangThai(tt);
  return kq;
}

// ---------- chạy tay ----------
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const a = process.argv.slice(2), so = (k) => { const x = a.find((s) => s.startsWith(k + "=")); return x ? Number(x.split("=")[1]) : null; };
  const log = (s) => console.log(`${new Date().toLocaleTimeString("vi-VN")} ${s}`);
  if (a.includes("--cap-nhat")) log("cập nhật: " + JSON.stringify(await capNhat({ log, lanDau: (so("--gio") ?? 48) * 3600 })));
  if (a.includes("--doc-dan")) log("đọc dần: " + JSON.stringify(await docDan({ toiDa: so("--thu") ?? Infinity, hetLuc: Date.now() + (so("--phut") ?? 8) * 60e3, log })));
  log(`lượt gọi Pancake: ${thongKe.goi}, thử lại ${thongKe.thuLai}`);
}
