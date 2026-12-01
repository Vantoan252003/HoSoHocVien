// 20/11/2026 · Chấm mù vòng 2: lấy buổi sửa bài THẬT gần đây từ Pancake (CHỈ ĐỌC: không gửi, không đổi tag, không đánh dấu đã đọc).
// Chọn buổi: học viên gửi clip → toàn bộ phản hồi của thầy do MỘT người viết (admin_name = Thầy Minh hoặc thầy Dũng), ≥ 3 bong bóng, ≥ 250 ký tự.
// Mỗi hội thoại tối đa 1 buổi (buổi gần nhất đủ điều kiện). Bỏ hội thoại thuộc bộ Chemistry (tránh nhiễm blind đợt 2).
//   node scripts/ref-sua-bai/lay-ca-pancake.mjs [soNgay=45] [moiThay=9] [toiDaHoiThoai=400]
// Ra: data-private/ref-sua-bai/vong-2/ung-vien.json (không commit).
import fs from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../../lib/ai.mjs";
import { layTinNhan } from "../../server/pancake.mjs";
import { tachPhien } from "../../server/prompts.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "data-private", "ref-sua-bai", "vong-2");
fs.mkdirSync(OUT, { recursive: true });
const [soNgay = 45, moiThay = 9, toiDaHT = 400] = process.argv.slice(2).map(Number);
const PAGE = env.PANCAKE_PAGE_LON_ID, TOK = env.PANCAKE_PAGE_LON_TOKEN;
const khongDau = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
const AI_VIET = (ten) => (/hoang minh/.test(khongDau(ten)) ? "MINH" : /quoc dung/.test(khongDau(ten)) ? "DUNG" : null);

// Hội thoại thuộc bộ Chemistry (đợt 1 + dự trữ đợt 2): không dùng.
const boQua = new Set();
const quet = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name);
  if (f.isDirectory()) quet(p); else for (const m of fs.readFileSync(p, "utf8").matchAll(new RegExp(PAGE + "_\\d+", "g"))) boQua.add(m[0]); } };
quet(join(ROOT, "data-private", "chemistry-nhan"));

let last = 0; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let i = 1; i <= 4; i++) { const w = last + 500 - Date.now(); if (w > 0) await sleep(w); last = Date.now();
    const res = await fetch(url).catch(() => null);
    if (!res || res.status === 429 || res.status >= 500) { await sleep(1500 * i); continue; }
    return res.json(); }
  throw new Error("Pancake không phản hồi");
}
// Liệt kê hội thoại cập nhật trong soNgay ngày qua (lùi dần mốc `until`).
const epoch = (iso) => Math.floor(new Date(String(iso).replace(/(\.\d+)?$/, "Z")).getTime() / 1000);
const tu = Math.floor(Date.now() / 1000) - soNgay * 86400;
const convs = []; const seen = new Set(); let until = Math.floor(Date.now() / 1000) + 60;
for (let trang = 0; trang < 200; trang++) {
  const b = await get(`https://pages.fm/api/public_api/v2/pages/${PAGE}/conversations?fields=id,type,updated_at&since=${tu}&until=${until}&page_access_token=${TOK}`);
  const all = (b?.conversations ?? []).filter((c) => c?.id); if (!all.length) break;
  const moi = all.filter((c) => !seen.has(c.id)); moi.forEach((c) => { seen.add(c.id); if (!c.type || c.type === "INBOX") convs.push(c.id); });
  const minT = Math.min(...all.map((c) => epoch(c.updated_at)).filter(Number.isFinite));
  if (!moi.length || minT < tu) break; until = minT - 1;
}
// Xáo cố định để không lệch về hội thoại vừa nhắn.
let s = 20261122; const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
for (let i = convs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [convs[i], convs[j]] = [convs[j], convs[i]]; }
console.log(`${convs.length} hội thoại INBOX cập nhật trong ${soNgay} ngày; bỏ ${[...boQua].filter((x) => seen.has(x)).length} hội thoại Chemistry`);

const ra = { MINH: [], DUNG: [] }; let daXem = 0; const dem = { khongClip: 0, nhieuNguoi: 0, khongTen: 0, ngan: 0 };
for (const convId of convs) {
  if (ra.MINH.length >= moiThay && ra.DUNG.length >= moiThay) break;
  if (daXem >= toiDaHT) break;
  if (boQua.has(convId)) continue;
  daXem++;
  let list; try { ({ list } = await layTinNhan(convId, 240)); } catch (e) { console.log("bỏ (lỗi đọc)"); continue; }
  const ps = tachPhien(list).filter((p) => epoch(list[p.gv[0]].utc) >= tu);
  for (const p of [...ps].reverse()) {
    const gv = p.gv.map((i) => list[i]);
    const nguoi = new Set(gv.map((m) => AI_VIET(m.nguoi) || (m.nguoi === "Trang" ? "KHONG_TEN" : "KHAC")));
    if (nguoi.has("KHONG_TEN")) { dem.khongTen++; continue; }
    if (nguoi.size !== 1) { dem.nhieuNguoi++; continue; }
    const ai = [...nguoi][0]; if (ai === "KHAC") continue;
    const chu = gv.filter((m) => m.text.trim());
    if (chu.length < 3 || chu.reduce((a, m) => a + m.text.length, 0) < 250) { dem.ngan++; continue; }
    if (ra[ai].length >= moiThay) break;
    const dau = p.hv[0];
    ra[ai].push({ convId, thay: ai, ngay: p.ngay,
      truoc: list.slice(0, dau).slice(-150).map(({ id, utc, t, vai, nguoi, clip, anh, sticker, text }) => ({ id, utc, t, vai, nguoi: vai === "gv" ? (AI_VIET(nguoi) || "khác") : "HV", clip, anh, sticker, text })),
      luotHV: [...p.hv, ...p.chen.filter((i) => i < p.gv[0])].sort((a, b) => a - b).map((i) => ({ t: list[i].t, clip: list[i].clip, anh: list[i].anh, text: list[i].text })),
      thatGV: gv.map((m) => ({ t: m.t, anh: m.anh, clip: m.clip, text: m.text })) });
    console.log(`+ ${ai} · ${p.ngay} · ${chu.length} bong bóng · (Minh ${ra.MINH.length}, Dũng ${ra.DUNG.length}) · đã xem ${daXem}`);
    break;
  }
}
fs.writeFileSync(join(OUT, "ung-vien.json"), JSON.stringify({ luc: new Date().toISOString(), soNgay, daXem, dem, ...ra }, null, 1));
console.log(`XONG · đã xem ${daXem} hội thoại · Minh ${ra.MINH.length} · Dũng ${ra.DUNG.length} · bỏ: ${JSON.stringify(dem)}`);
