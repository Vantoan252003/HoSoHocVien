// Hộp cát cho bài kiểm (02/12/2026): chép mã máy chủ sang một thư mục tạm kèm dữ liệu GIẢ, rồi nạp bản chép đó.
// Nhờ vậy mã chạy đúng như thật nhưng KHÔNG đọc / ghi copilot/data-private thật và KHÔNG gọi Pancake hay AI.
// Dùng: const H = hopCat(["server/nhac-tra-bai.mjs", "lib/dau-hieu-nhac.mjs"], { "server/pancake.mjs": "export const layTinNhan = async () => [];" });
//       H.ghi("ho-so-hoc-vien/the-hoc-vien.json", {...}); const M = await H.nap("server/nhac-tra-bai.mjs"); ... H.don();
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const COPILOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const NGAY = 864e5;
/** Số ngày (giờ Việt Nam) của hôm nay, cùng cách tính với máy chủ. */
export const homNay = () => Math.floor((Date.now() + 7 * 3600e3) / NGAY);
/** Mốc giờ (ms) của `n` ngày trước, lúc `gio` giờ Việt Nam. */
export const luc = (n, gio = 3) => (homNay() - n) * NGAY - 7 * 3600e3 + gio * 3600e3;
export const fNg = (n) => { const d = new Date(n * NGAY); return String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0"); };

/**
 * @param {string[]} chep  file mã thật cần chép (đường dẫn tính từ copilot/)
 * @param {Record<string,string>} gia  file thay thế (vd pancake.mjs giả) — nội dung chữ
 */
export function hopCat(chep, gia = {}) {
  const goc = fs.mkdtempSync(path.join(os.tmpdir(), "tro-ly-thu-"));
  const dat = (f) => { const p = path.join(goc, f); fs.mkdirSync(path.dirname(p), { recursive: true }); return p; };
  // 12/12: luật gói dùng chung (không phải dữ liệu riêng) luôn đi kèm, vì máy chủ nhập lib/luat-goi.mjs
  // 13/12 (bản 0.6.0): cây này chưa có lib/luat-goi.mjs ⇒ file đi kèm nào không có thì bỏ qua.
  const kem = ["lib/luat-goi.mjs", "data/luat-goi.json", "lib/xung-ho.mjs", "lib/thang-nhac.mjs", "lib/bao-luu-the.mjs", "lib/dau-kich-hoat.mjs", "lib/goi-tu-hoc.mjs"].filter((f) => fs.existsSync(path.join(COPILOT, f)));
  for (const f of new Set([...chep, ...kem])) fs.copyFileSync(path.join(COPILOT, f), dat(f));
  for (const [f, t] of Object.entries(gia)) fs.writeFileSync(dat(f), t);
  fs.mkdirSync(path.join(goc, "data-private"), { recursive: true });
  let dem = 0;
  return {
    goc,
    /** Ghi một file dữ liệu giả vào data-private/. Mỗi lần ghi đổi giờ sửa của file, để mã đọc lại (mã nhớ theo giờ sửa). */
    ghi(f, v) { const p = dat(path.join("data-private", f)); fs.writeFileSync(p, JSON.stringify(v)); const t = new Date(Date.now() - 3600e3 + ++dem * 2000); fs.utimesSync(p, t, t); },
    doc(f) { try { return JSON.parse(fs.readFileSync(path.join(goc, "data-private", f), "utf8")); } catch { return null; } },
    xoa(f) { fs.rmSync(path.join(goc, "data-private", f), { force: true }); },
    nap: (f) => import(pathToFileURL(path.join(goc, f)).href),
    don() { fs.rmSync(goc, { recursive: true, force: true }); },
  };
}
