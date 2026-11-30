// KHOÁ "AI ĐANG LÀM BÁO CÁO HÔM NAY" (Thầy duyệt 30/11/2026, sau ca 29/11: Thầy bảo phiên chat chạy tay 17:16, lịch 17h cũng chạy song song
// ⇒ lịch gửi bản CHƯA SỬA lúc 17:22 trong khi phiên chat đang sửa 3 dòng, phải gửi tin bổ sung).
// Chỉ 1 "người làm" được dựng (lam-bao-cao) và gửi (gui-zalo) báo cáo của 1 ngày. Người khác gặp khoá ⇒ DỪNG, không ghi đè file, không gửi.
// Khoá tự hết hạn sau HET_HAN phút không làm gì (mỗi lần lam-bao-cao / gui-zalo của người giữ khoá tự gia hạn) ⇒ phiên treo không giữ khoá mãi.
// Dùng (dòng lệnh):
//   node giu-cho.mjs <dd-mm-yyyy> <ai>          giữ khoá (vd ai = lich-17h | phien-chat). In "GIỮ CHỖ OK" hoặc "DỪNG: ..." (mã thoát 2)
//   node giu-cho.mjs <dd-mm-yyyy> <ai> --cuop   giành khoá dù người khác đang giữ (chỉ khi Thầy bảo, vd lịch 17h treo)
//   node giu-cho.mjs <dd-mm-yyyy> <ai> --tha    trả khoá
//   node giu-cho.mjs <dd-mm-yyyy>               xem ai đang giữ
// Trong script: import { kiemGiuCho } from "./giu-cho.mjs"; kiemGiuCho(ngay, ai) ⇒ { ok, ai, luc, lyDo }
import { existsSync, readFileSync, writeFileSync, unlinkSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DATA = join(HERE, "..", "..", "data-private", "xuat-hoa-don");
export const HET_HAN = 45; // phút
const fKhoa = (ngay) => join(DATA, `giu-cho-${ngay}.json`);
const gio = (t) => new Date(t + 7 * 3600e3).toISOString().slice(11, 16);
const doc = (ngay) => { try { return JSON.parse(readFileSync(fKhoa(ngay), "utf8")); } catch { return null; } };
const ghi = (ngay, k) => { const tam = `${fKhoa(ngay)}.${process.pid}`; writeFileSync(tam, JSON.stringify(k)); renameSync(tam, fKhoa(ngay)); };

// ai = null/"" ⇒ người làm không xưng tên (vd lịch 13h/16h làm bản tạm): được chạy khi KHÔNG ai giữ khoá, nhưng không giữ khoá.
export function kiemGiuCho(ngay, ai, { cuop = false, giu = true } = {}) {
  const now = Date.now(), k = doc(ngay);
  const conHan = k && now - k.capNhat < HET_HAN * 60e3;
  if (conHan && k.ai !== ai && !cuop) return { ok: false, ai: k.ai, luc: k.tu, lyDo: `"${k.ai}" đang làm báo cáo ${ngay} (từ ${gio(k.tu)}, lần cuối ${gio(k.capNhat)}; tự hết hạn sau ${HET_HAN} phút không làm gì)` };
  if (!ai || !giu) return { ok: true, ai: k?.ai || null };
  if (!conHan || k.ai !== ai) {
    // tạo mới "chỉ khi chưa có" để 2 người cùng lấy 1 lúc thì 1 người thua
    if (!k) { try { writeFileSync(fKhoa(ngay), JSON.stringify({ ai, tu: now, capNhat: now }), { flag: "wx" }); } catch { return kiemGiuCho(ngay, ai, { cuop, giu }); } }
    else ghi(ngay, { ai, tu: now, capNhat: now, truoc: { ai: k.ai, tu: k.tu, capNhat: k.capNhat, ly: cuop && conHan ? "bị giành" : "hết hạn" } });
    const lai = doc(ngay); if (lai?.ai !== ai) return { ok: false, ai: lai?.ai, luc: lai?.tu, lyDo: `"${lai?.ai}" vừa giữ khoá trước` };
    return { ok: true, ai, moi: true };
  }
  ghi(ngay, { ...k, capNhat: now }); return { ok: true, ai };
}
export function thaGiuCho(ngay, ai) { const k = doc(ngay); if (k && k.ai === ai) { unlinkSync(fKhoa(ngay)); return true; } return false; }
export const aiTuThamSo = (argv) => { const i = argv.indexOf("--ai"); return i >= 0 ? argv[i + 1] : process.env.XHD_AI || null; };

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [ngay, ai] = process.argv.slice(2).filter((x) => !x.startsWith("--"));
  if (!/^\d{2}-\d{2}-\d{4}$/.test(ngay || "")) { console.error("Cần ngày dạng dd-mm-yyyy"); process.exit(1); }
  if (!ai) { const k = doc(ngay); console.log(k ? `ĐANG GIỮ: "${k.ai}" từ ${gio(k.tu)}, lần cuối ${gio(k.capNhat)}${Date.now() - k.capNhat >= HET_HAN * 60e3 ? " (ĐÃ HẾT HẠN)" : ""}` : "Không ai giữ khoá."); process.exit(0); }
  if (process.argv.includes("--tha")) { console.log(thaGiuCho(ngay, ai) ? "ĐÃ TRẢ KHOÁ" : "Không giữ khoá này"); process.exit(0); }
  const r = kiemGiuCho(ngay, ai, { cuop: process.argv.includes("--cuop") });
  if (!r.ok) { console.log(`DỪNG: ${r.lyDo}. Không dựng / không gửi báo cáo.`); process.exit(2); }
  console.log(`GIỮ CHỖ OK: "${ai}" làm báo cáo ${ngay}${r.moi ? " (mới giữ)" : " (gia hạn)"}`);
}
