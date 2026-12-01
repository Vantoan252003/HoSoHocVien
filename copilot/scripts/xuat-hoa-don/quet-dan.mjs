// Quét Pancake DẦN TỪNG GIỜ cho kỳ xuất hoá đơn (17:00 hôm trước → 17:00 hôm sau), để 17h chỉ còn quét phần cuối.
// Máy Mac tự chạy mỗi giờ (launchd: ~/Library/LaunchAgents/com.kimlanmusic.quet-dan.plist), không cần mở Claude; máy ngủ thì bỏ qua,
// lần sau tự quét bù từ chỗ còn thiếu. Chỉ ĐỌC Pancake.
// Dùng: node quet-dan.mjs                 quét phần còn thiếu của kỳ đang chạy
//       node quet-dan.mjs <dd-mm-yyyy> --gop   (lịch 17h) quét nốt kỳ kết thúc 17:00 ngày đó rồi GỘP ra data-private/xuat-hoa-don/<ngay>.json
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, "..", "..", "data-private", "xuat-hoa-don");
const DAN = join(OUT, "dan"); mkdirSync(DAN, { recursive: true });
const LOG = join(DAN, "quet-dan.log"), KHOA = join(DAN, ".dang-quet");
const GIO = 3600e3, CHONG = 5 * 60e3;
const log = (s) => { const l = `${new Date(Date.now() + 7 * GIO).toISOString().slice(0, 19).replace("T", " ")} ${s}`; console.log(l); appendFileSync(LOG, l + "\n"); };
const vnNgay = (t) => { const x = new Date(t + 7 * GIO); const p = (n) => String(n).padStart(2, "0"); return `${p(x.getUTCDate())}-${p(x.getUTCMonth() + 1)}-${x.getUTCFullYear()}`; };
const moc17 = (ngay) => { const [d, m, y] = ngay.split("-"); return new Date(`${y}-${m}-${d}T17:00:00+07:00`).getTime(); };

const arg = process.argv.slice(2), gop = arg.includes("--gop");
const ngayArg = arg.find((a) => /^\d{2}-\d{2}-\d{4}$/.test(a));
const now = Date.now();
// kỳ đang chạy: trước 17:00 ⇒ kết thúc 17:00 hôm nay; từ 17:00 ⇒ kết thúc 17:00 ngày mai
const ngay = ngayArg || (now < moc17(vnNgay(now)) ? vnNgay(now) : vnNgay(now + 24 * GIO));
const kyDen = moc17(ngay), kyTu = kyDen - 24 * GIO, thuMuc = join(DAN, ngay); mkdirSync(thuMuc, { recursive: true });

// ---- khoá: không cho 2 lần quét chạy chồng (lịch 17h đợi lần quét hằng giờ xong) ----
const songKhong = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (let i = 0; existsSync(KHOA); i++) {
  const k = JSON.parse(readFileSync(KHOA, "utf8") || "{}");
  if (!songKhong(k.pid) || now - k.luc > 3 * GIO) { rmSync(KHOA, { force: true }); break; }
  if (!gop) { log(`bỏ qua: đang có lần quét khác (pid ${k.pid})`); process.exit(0); }
  if (i > 120) { log("LỖI: đợi lần quét khác quá 60 phút"); process.exit(1); }
  execFileSync("sleep", ["30"]);
}
writeFileSync(KHOA, JSON.stringify({ pid: process.pid, luc: Date.now() }));
const moKhoa = () => rmSync(KHOA, { force: true });
process.on("exit", moKhoa);

const cacPhan = () => readdirSync(thuMuc).filter((f) => /^\d+-\d+\.json$/.test(f)).map((f) => {
  try { const j = JSON.parse(readFileSync(join(thuMuc, f), "utf8")); return { f, j, ok: j.kenh.every((k) => !k.loi) }; } catch { return null; }
}).filter(Boolean).sort((a, b) => a.j.quetTuMs - b.j.quetTuMs);
// quét liền mạch tới đâu (bỏ qua phần lỗi ⇒ quét lại)
const daPhu = () => { let cur = kyTu; for (const p of cacPhan()) if (p.ok && p.j.quetTuMs <= cur + 60e3) cur = Math.max(cur, p.j.quetDenMs); return cur; };

const tu = Math.max(kyTu, daPhu() - CHONG), den = Math.min(Date.now(), kyDen);
if (den - tu > CHONG + 60e3) {
  const ra = join(thuMuc, `${tu}-${den}.json`);
  log(`quét kỳ ${ngay}: ${new Date(tu).toISOString()} → ${new Date(den).toISOString()}`);
  try {
    const out = execFileSync(process.execPath, [join(HERE, "quet-ck.mjs"), new Date(tu).toISOString(), new Date(den).toISOString(), new Date(kyTu).toISOString(), new Date(kyDen).toISOString(), ra], { encoding: "utf8", maxBuffer: 64e6 });
    log(out.trim().split("\n").filter((l) => /XONG|LỖI|hội thoại$/.test(l)).join(" | "));
  } catch (e) { log(`LỖI quét: ${String(e.stderr || e.message).slice(0, 400)}`); }
} else log(`kỳ ${ngay}: đã quét tới ${new Date(daPhu()).toISOString()}, chưa cần quét thêm`);

if (!gop) process.exit(0);

// ---- GỘP các phần thành <ngay>.json (cùng dạng quet-ck.mjs) ----
const P = cacPhan(), phu = daPhu();
const thieu = phu < kyDen ? `chưa quét đủ kỳ: thiếu từ ${new Date(phu + 7 * GIO).toISOString().slice(0, 16).replace("T", " ")}` : null;
const hang = (r) => (!r.chiNhan && r.tienAnh?.length ? (r.do ? 3 : 4) : r.chiNhan ? 2 : 1); // ảnh tốt > ảnh cần xem > chỉ nhắn > ứng viên
const theoHT = new Map();
for (const p of P) for (const r of [...p.j.dong, ...(p.j.ungVien || [])]) {
  const k = r.hoiThoai || `${r.kenh}|${r.tenFB}`; if (!theoHT.has(k)) theoHT.set(k, []); theoHT.get(k).push(r);
}
const dong = [], ungVien = [];
for (const rs of theoHT.values()) {
  // 25/11: dấu "Page báo đã nhận học phí" có thể nằm ở phần quét khác ⇒ gom về mọi dòng của hội thoại
  const xn = [...new Set(rs.flatMap((r) => r.xacNhan || []))].sort(); if (xn.length) for (const r of rs) r.xacNhan = xn; if (rs.some((r) => r.stkCaNhan)) for (const r of rs) r.stkCaNhan = true;
  const anh = rs.filter((r) => hang(r) >= 3);
  if (anh.length) { const daCo = new Set(); for (const r of anh.sort((a, b) => hang(b) - hang(a))) { const k = r.anh || `${r.tien}|${r.luc}`; if (!daCo.has(k)) { daCo.add(k); dong.push(r); } } continue; }
  const cuoi = (arr) => arr.sort((a, b) => b.lucMs - a.lucMs)[0];
  const nhan = rs.filter((r) => r.chiNhan); if (nhan.length) { dong.push(cuoi(nhan)); continue; }
  ungVien.push(cuoi(rs));
}
const kenh = ["Page lớn", "Page nhỏ", "Zalo"].map((ten) => {
  const cuaKenh = P.flatMap((p) => p.j.kenh.filter((k) => k.ten === ten));
  return { ten, soHoiThoai: cuaKenh.reduce((s, k) => s + (k.soHoiThoai || 0), 0), ...(thieu ? { loi: thieu } : {}) };
});
const vn = (t) => { const x = new Date(t + 7 * GIO); const p = (n) => String(n).padStart(2, "0"); return `${p(x.getUTCDate())}/${p(x.getUTCMonth() + 1)}/${x.getUTCFullYear()} ${p(x.getUTCHours())}:${p(x.getUTCMinutes())}`; };
writeFileSync(join(OUT, `${ngay}.json`), JSON.stringify({ tu: vn(kyTu), den: vn(kyDen), tuMs: kyTu, denMs: kyDen, ngay, soPhan: P.length, kenh, dong, ungVien }, null, 1));
log(`GỘP ${ngay}: ${P.length} phần | dòng: ${dong.length} | ứng viên: ${ungVien.length}${thieu ? " | " + thieu : ""}`);
