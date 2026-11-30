// Gộp giao dịch ngân hàng (từ email ACB) vào DATA/ngan-hang-<ngay>.json, ĐỌC DẦN được: lịch 16h chuẩn bị ghi trước, lịch 17h chỉ thêm email mới.
// Dùng: node gop-ngan-hang.mjs <dd-mm-yyyy> [moi.json]
//   moi.json = [{"luc":"dd/mm/yyyy HH:MM:SS","tien":2250000,"noiDung":"...","soDu":270403561}]  (tiền ra để số âm)
//   Tự gộp thêm DATA/ngan-hang-them-<ngay>.json nếu có (giao dịch Thầy chụp ảnh / SMS, email không có).
// Bỏ trùng theo mã GD trong nội dung, không có mã thì theo giờ + số tiền. In ra: số dòng, email mới nhất, chỗ lệch số dư.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DATA = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data-private", "xuat-hoa-don");
const [ngay, fMoi] = process.argv.slice(2);
if (!/^\d{2}-\d{2}-\d{4}$/.test(ngay || "")) { console.error("Cần ngày dạng dd-mm-yyyy"); process.exit(1); }
const fNH = join(DATA, `ngan-hang-${ngay}.json`), fThem = join(DATA, `ngan-hang-them-${ngay}.json`);
const doc = (f) => (f && existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : []);
const ms = (s) => { const m = String(s).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/); return m ? Date.parse(`${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T${m[4].padStart(2, "0")}:${m[5]}:${m[6] || "00"}+07:00`) : NaN; };
const ma = (s) => (String(s).match(/\b[0-9A-Z]{12,}\b/g) || []).filter((x) => /\d/.test(x) && /[A-Z]/.test(x)).at(-1);
const khoa = (x) => ma(x.noiDung) || `${x.luc}|${x.tien}`;

const cu = doc(fNH), them = [...doc(fMoi), ...doc(fThem)];
const m = new Map(cu.map((x) => [khoa(x), x]));
let moi = 0;
for (const x of them) {
  if (!x?.luc || !Number.isFinite(x.tien) || isNaN(ms(x.luc))) { console.error("Bỏ dòng sai dạng:", JSON.stringify(x).slice(0, 120)); continue; }
  const k = khoa(x); if (!m.has(k)) moi++; m.set(k, { ...m.get(k), ...x });
}
// 27/11: nội dung CK không có giờ (vd "IB TRAN M LY", "IB TR VINH") thì giờ = giờ email, mà email ACB về TRỄ 1–4 tiếng ⇒ ghép sai giờ.
// Ước giờ thật theo chuỗi số dư: GD đứng ngay sau dòng có số dư = số dư dòng này − tiền ⇒ lucThat = giờ dòng đó + 30 giây.
const coGio = (x) => /\d{6}-\d{2}:\d{2}:\d{2}/.test(x.noiDung || "");
const fmt = (t) => { const x = new Date(t + 7 * 3600e3); const p = (n) => String(n).padStart(2, "0"); return `${p(x.getUTCDate())}/${p(x.getUTCMonth() + 1)}/${x.getUTCFullYear()} ${p(x.getUTCHours())}:${p(x.getUTCMinutes())}:${p(x.getUTCSeconds())}`; };
for (const x of m.values()) {
  if (coGio(x) || !Number.isFinite(x.soDu)) continue;
  const truoc = [...m.values()].filter((p) => p !== x && coGio(p) && Number.isFinite(p.soDu) && Math.abs(p.soDu + x.tien - x.soDu) < 1 && ms(p.luc) <= ms(x.luc) && ms(p.luc) > ms(x.luc) - 8 * 3600e3)
    .sort((a, b) => ms(b.luc) - ms(a.luc))[0];
  // 30/11 (ca Kim Ngân 29/11: GD trước 11:41, tiền vào thật 12:49, email 12:51 ⇒ ước 11:41:59 SAI 1 tiếng, đỏ oan):
  // giờ thật chỉ biết nằm TRONG KHOẢNG [GD liền trước, min(giờ email, GD liền sau có giờ)] ⇒ ghi cả 2 đầu: lucThat (đầu sớm, giữ để chia kỳ như cũ)
  // và lucDen (đầu muộn). doi-chieu ghép ảnh CK nằm trong khoảng này; dòng đỏ ghi "khoảng HH:MM–HH:MM".
  if (truoc) {
    x.lucThat = fmt(ms(truoc.luc) + 30e3);
    const sau = [...m.values()].filter((n) => n !== x && coGio(n) && Number.isFinite(n.soDu) && Math.abs(x.soDu + n.tien - n.soDu) < 1 && ms(n.luc) >= ms(truoc.luc) && ms(n.luc) <= ms(x.luc))
      .sort((a, b) => ms(a.luc) - ms(b.luc))[0];
    x.lucDen = sau ? fmt(ms(sau.luc)) : x.luc;
  } else { delete x.lucThat; delete x.lucDen; }
}
const lucX = (x) => ms(x.lucThat || x.luc);
const ds = [...m.values()].sort((a, b) => lucX(a) - lucX(b));
writeFileSync(fNH, JSON.stringify(ds, null, 1));

const coSoDu = ds.filter((x) => Number.isFinite(x.soDu)), lech = [];
// 26/11: xét theo NHÓM như doi-chieu (ACB báo chung 1 số dư cho GD sát nhau, hoặc giờ trong nội dung lệch thứ tự) ⇒ không báo lệch giả
for (let i = 1, base = coSoDu[0]?.soDu; i < coSoDu.length; i++) {
  let ok = 0;
  for (let k = 0, sum = 0; k < 4 && i + k < coSoDu.length; k++) { sum += coSoDu[i + k].tien; if (coSoDu.slice(i, i + k + 1).some((x) => Math.abs(x.soDu - base - sum) < 1)) { ok = k + 1; base += sum; break; } }
  if (ok) { i += ok - 1; continue; }
  lech.push(`${coSoDu[i - 1].luc} → ${coSoDu[i].luc}`); base = coSoDu[i].soDu;
}
const tongVao = ds.filter((x) => x.tien > 0).reduce((s, x) => s + x.tien, 0);
for (const x of ds) if (x.lucThat) console.log(`  GIỜ ƯỚC THEO SỐ DƯ: ${x.noiDung.slice(0, 40)} — email ${x.luc} ⇒ thật trong khoảng ${x.lucThat} → ${x.lucDen || x.luc}`);
console.log(`NGÂN HÀNG ${ngay} | ${ds.length} dòng (mới thêm ${moi}) | tiền vào ${tongVao.toLocaleString("vi-VN")} đ | giao dịch mới nhất: ${ds.at(-1)?.luc || "-"} | lệch số dư: ${lech.length ? lech.join("; ") : "không"}`);
