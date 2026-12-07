// Phát lại một ngày đã audit để xem Cảnh báo vận hành sẽ báo gì, vào từng giờ. Chỉ đọc file trên máy, không gọi Pancake, không gọi AI.
// Dùng: node scripts/van-hanh-phat-lai.mjs <pancake_DD-MM-YYYY.json (file audit)> <lich.json: {tab: csv}> <YYYY-MM-DD> [HH:MM …]
import { readFileSync } from "node:fs";
import * as L from "../server/van-hanh-luat.mjs";

const [fData, fLich, ngay, ...gio] = process.argv.slice(2);
if (!ngay) { console.log("Dùng: node scripts/van-hanh-phat-lai.mjs <pancake.json> <lich.json> <YYYY-MM-DD> [HH:MM …]"); process.exit(1); }
const nam = +ngay.slice(0, 4);
const D = JSON.parse(readFileSync(fData, "utf8"));
const lich = {};
for (const [tab, csv] of Object.entries(JSON.parse(readFileSync(fLich, "utf8")))) Object.assign(lich, L.docLichCSV(csv, tab, L.MAC_DINH));
const moc = (gio.length ? gio : ["08:30", "09:00", "09:30", "10:00", "12:00", "15:00", "18:00", "21:00", "23:00"]).map((g) => {
  const [h, m] = g.split(":").map(Number); return L.mocGio(ngay, h < 3 ? h + 24 : h) + m * 60e3;
});
for (const now of moc) {
  // Chỉ nạp tin ≤ thời điểm đang xét, như lúc chạy thật.
  const kho = L.taoKho();
  for (const r of D.results) {
    const conv = r.conv.filter((m) => L.tsTu(m.t, nam) <= now);
    const notes = (r.notes || []).filter((n) => (L.tsTu(n.at, nam) ?? Infinity) <= now);
    if (conv.length || notes.length) L.napHoiThoai(kho, { pid: r.pid, cid: r.cid, hv: r.hv, msgs: conv, notes }, nam);
  }
  const cb = L.tinhCanhBao(kho, lich, now);
  const dem = cb.reduce((o, c) => ((o[c.loai] = (o[c.loai] || 0) + 1), o), {});
  console.log(`\n=== ${L.ddmm(ngay)} ${L.hhmm(now)} · ${cb.length} cảnh báo ${JSON.stringify(dem)}`);
  const truc = L.dangTruc(kho, lich, now);
  if (truc) console.log("   đang trực: " + truc.map((t) => `${t.gv} (cuối ${t.cuoi ? L.hhmm(t.cuoi) : "–"})`).join(", "));
  for (const c of cb.filter((c) => c.loai !== "thieu-hen")) console.log(`   [${c.muc}] ${c.tieuDe}\n          ${c.chiTiet.slice(0, 170)}`);
  const hen = cb.filter((c) => c.loai === "thieu-hen");
  if (hen.length) console.log(`   + ${hen.length} phiên nghi thiếu hẹn: ` + hen.map((c) => `${c.gv}→${c.hv}`).slice(0, 8).join("; "));
}
