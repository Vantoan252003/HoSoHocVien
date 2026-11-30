// 29/11 (thầy yêu cầu gấp): tìm học viên đang mang tag CB-G1 trên Page lớn mà đã học tới cuối Grade 1 sách cũ
// (Bài học 11: Always With Me, A Seaside Town, Song From a Secret Garden, Đề thi G1) hoặc xa hơn.
// CHỈ ĐỌC. Không gửi tin, không gắn tag, không đổi trạng thái đọc. Việc đổi tag làm ở script riêng.
// Bằng chứng:
//   1) Tin GV đã quét sẵn (data-private/tien-do/bo-dem.json, dò tên bài bằng danh mục nlcb-7, bỏ tin mẫu/tin liệt kê).
//   2) Đọc lại tối đa TIN_GAN tin gần nhất (cả GV lẫn HV) để bắt tin mới + lời học viên than phiền.
//      Hội thoại chưa có trong bộ đệm thì đọc tối đa 3000 tin.
// Ra: data-private/doi-tag-g1/ket-qua.json (có đoạn trích ngắn làm bằng chứng — dữ liệu thật, không gửi ra ngoài).
import fs from "node:fs";
import { env } from "../../lib/ai.mjs";
import { layTinNhan } from "../../server/pancake.mjs";
import { traViTri, boDau, napDanhMuc } from "../../server/giao-trinh.mjs";

const BAN = "nlcb-7", TIN_GAN = 90;
const D = new URL("../../data-private/doi-tag-g1/", import.meta.url);
fs.mkdirSync(D, { recursive: true });
const F_RA = new URL("ket-qua.json", D), F_DS = new URL("ds-tag-g1.json", D);
const id = env.PANCAKE_PAGE_LON_ID, tk = env.PANCAKE_PAGE_LON_TOKEN;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mask = (s) => String(s).replace(/(page_access_token)=[^&\s"]+/g, "$1=***");
let last = 0;
async function get(u) {
  for (let i = 1; i <= 5; i++) {
    const w = last + 450 - Date.now(); if (w > 0) await sleep(w); last = Date.now();
    const r = await fetch(u).catch(() => ({ status: 0 }));
    if (r.status === 429 || r.status >= 500 || r.status === 0) { await sleep(2000 * i); continue; }
    const b = await r.json().catch(() => null);
    if (!r.ok || b?.success === false) throw new Error(mask(`HTTP ${r.status}`));
    return b;
  }
  throw new Error("Pancake không phản hồi");
}
const strip = (s) => String(s ?? "").replace(/<[^>]+>/g, " ");

// ---- 1. Danh sách hội thoại đang mang tag CB-G1 (179), lấy mới từ Pancake
async function dsTag() {
  const ds = new Map(); let until = Math.floor(Date.now() / 1000) + 60, dung = 0; const TU = Math.floor(Date.UTC(2023, 0, 1) / 1000);
  while (true) {
    const b = await get(`https://pages.fm/api/public_api/v2/pages/${id}/conversations?tags=179&since=${TU}&until=${until}&page_access_token=${encodeURIComponent(tk)}`);
    const all = (b?.conversations ?? []).filter((c) => c?.id);
    if (!all.length) break;
    const moi = all.filter((c) => !ds.has(c.id));
    for (const c of moi) {
      const pc = c.page_customer ?? {};
      const notes = (pc.notes ?? []).filter((n) => n && !n.removed_at).map((n) => strip(n.message)).join(" \n ");
      ds.set(c.id, { conv: c.id, ten: pc.name ?? c.customers?.[0]?.name ?? c.from?.name ?? "", updated_at: c.updated_at,
        tags: (c.tags ?? []).map((t) => t?.id ?? t), ghiChu: notes.slice(0, 800),
        ma: [...new Set(notes.match(/\b[A-Z]\d{5}\b/g) ?? [])],
        gmail: [...new Set((notes.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []).map((x) => x.toLowerCase()))],
        sdt: [...new Set([...(c.recent_phone_numbers ?? []).map((x) => String(x?.phone_number ?? x ?? "")), ...(notes.match(/(?:\+?84|0)\d[\d .]{7,12}\d/g) ?? [])]
          .map((x) => x.replace(/[\s.]/g, "").replace(/^\+?84/, "0")).filter((x) => /^0\d{8,10}$/.test(x)))] });
    }
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0;
    const minT = Math.min(...all.map((c) => Math.floor(new Date(String(c.updated_at).replace(/(\.\d+)?$/, "Z")).getTime() / 1000)));
    until = Math.min(until - 1, minT);
    if (until < TU) break;
  }
  return [...ds.values()].filter((x) => x.tags.includes(179));
}

// ---- 2. Phân loại bài
const dm = napDanhMuc(BAN);
const CUOI_G1 = new Set(["n7-30", "n7-32", "n7-34", "n7-36", "n7-dt-g1-lt"]); // Bài học 11 phần bài hát + đề thi G1
const GAN_CUOI = new Set(["n7-24", "n7-25", "n7-26", "n7-27", "n7-28", "n7-29"]); // Bài học 10, đầu Bài học 11
const capBai = (ma) => {
  const m = dm.theoMa.get(ma); if (!m) return 0;
  if (CUOI_G1.has(ma)) return 3;
  if (m.grade === 2) return 4;
  if (GAN_CUOI.has(ma)) return 2;
  return 1;
};
// tên trùng G1/G2 (Always With Me n7-30/n7-42, A Seaside Town n7-32/n7-37): người đang tag G1 ⇒ coi là bản G1
const capKhoa = (k) => {
  if (k.startsWith("b:")) { const n = +k.slice(2); return n === 11 ? 3 : n >= 13 ? 4 : n === 10 ? 2 : 1; }
  const mas = k.slice(2).split(",");
  if (k.startsWith("n:")) { const g1 = mas.filter((m) => dm.theoMa.get(m)?.grade === 1); if (g1.length) return Math.max(...g1.map(capBai)); }
  return Math.max(...mas.map(capBai));
};
const tenKhoa = (k) => k.startsWith("b:") ? `Bài học ${k.slice(2)}` : (dm.theoMa.get(k.slice(2).split(",")[0])?.ten ?? k);
function khop(text) {
  const r = traViTri(BAN, text, "", null), out = [];
  for (const k of r.ketQua) {
    if (k.trangThai === "ro" && k.ma) out.push("m:" + k.ma);
    else if (k.trangThai === "bai_hoc" && k.soBaiHoc) out.push("b:" + k.soBaiHoc);
    else if (k.trangThai === "nhieu" && k.lua?.length) { const ten = new Set(k.lua.map((x) => boDau(x.ten))); if (ten.size === 1) out.push("n:" + k.lua.map((x) => x.ma).sort().join(",")); }
  }
  return [...new Set(out)];
}
// Lời học viên than / báo đã học rồi
const THAN = [/\b(da|hoc|hoc het|hoc xong|xong|gan xong|gan het|het|qua) (roi )?(grade|g) ?1\b/, /\bsach (cu|moi)\b/, /\b(grade|g) ?1 (roi|lai|nua)\b/,
  /\bhoc (lai|lại) (tu dau|grade 1|g1)\b/, /\b(nham|sai) (sach|grade|giao trinh)\b/, /\b(grade|g) ?2\b/, /\bdang hoc (toi|den|bai) .*(always|secret|seaside)\b/];

// Tin mẫu: cùng nội dung ở ≥4 hội thoại (dùng bộ đệm toàn page)
const DEM = JSON.parse(fs.readFileSync(new URL("../../data-private/tien-do/bo-dem.json", import.meta.url))).hoi;
const demH = new Map();
for (const v of Object.values(DEM)) for (const h of new Set(v.tin.map((t) => t.h))) demH.set(h, (demH.get(h) || 0) + 1);
const MAU = new Set([...demH].filter(([, n]) => n >= 4).map(([h]) => h));

import crypto from "node:crypto";
const ngayVN = (utc) => { const d = new Date(String(utc).replace(/(\.\d+)?Z?$/, "Z")); return isNaN(d) ? null : new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10); };
const bam = (t) => crypto.createHash("sha1").update(boDau(t)).digest("hex").slice(0, 12);

// ---- chạy
const RA = fs.existsSync(F_RA) && process.argv.includes("--tiep") ? JSON.parse(fs.readFileSync(F_RA)) : { luc: null, ds: {} };
let DS;
if (process.argv.includes("--tiep") && fs.existsSync(F_DS)) DS = JSON.parse(fs.readFileSync(F_DS));
else { DS = await dsTag(); fs.writeFileSync(F_DS, JSON.stringify(DS)); }
console.log("Đang mang tag CB-G1:", DS.length);
let i = 0;
for (const h of DS) {
  i++;
  if (RA.ds[h.conv]) continue;
  const bc = []; // bằng chứng {d, vai, k, cap, trich}
  // a) tin GV trong bộ đệm
  const dem = DEM[h.conv];
  for (const t of dem?.tin ?? []) {
    if (MAU.has(t.h) || t.k.length >= 3) continue;
    for (const k of t.k) bc.push({ d: t.d, vai: "gv", k, cap: capKhoa(k), nguon: "dem" });
  }
  // b) đọc lại tin gần nhất
  let loi = null, soTin = 0;
  try {
    const { list } = await layTinNhan(h.conv, dem ? TIN_GAN : 3000);
    soTin = list.length;
    for (const m of list) {
      if (!m.text) continue;
      const d = ngayVN(m.utc), b = boDau(m.text);
      const ks = khop(m.text);
      const laMau = m.vai === "gv" && MAU.has(bam(m.text));
      if (!laMau && ks.length < 3) for (const k of ks) bc.push({ d, vai: m.vai, k, cap: capKhoa(k), nguon: "moi", trich: m.text.slice(0, 220) });
      if (m.vai === "hv" && THAN.some((r) => r.test(b))) bc.push({ d, vai: "hv", k: "than", cap: 0, nguon: "moi", trich: m.text.slice(0, 300) });
    }
  } catch (e) { loi = String(e.message).slice(0, 80); }
  const capMax = Math.max(0, ...bc.filter((x) => x.vai === "gv" || x.k !== "than").map((x) => x.cap));
  const capGV = Math.max(0, ...bc.filter((x) => x.vai === "gv").map((x) => x.cap));
  // gọn: mỗi khoá giữ lần đầu + lần cuối
  const gon = new Map();
  for (const x of bc.sort((a, b) => String(a.d).localeCompare(String(b.d)))) {
    const key = x.vai + "|" + x.k; const g = gon.get(key);
    if (!g) gon.set(key, { ...x, ten: x.k === "than" ? "lời HV" : tenKhoa(x.k), tu: x.d, den: x.d, lan: 1 });
    else { g.den = x.d; g.lan++; if (x.trich) g.trich = x.trich; }
  }
  RA.ds[h.conv] = { ...h, soTin, loi, capMax, capGV, than: bc.filter((x) => x.k === "than").map((x) => ({ d: x.d, trich: x.trich })).slice(-4), bang: [...gon.values()].map(({ d, nguon, ...r }) => r) };
  if (i % 25 === 0) { RA.luc = new Date().toISOString(); fs.writeFileSync(F_RA, JSON.stringify(RA)); console.log(`${i}/${DS.length}`); }
}
RA.luc = new Date().toISOString(); fs.writeFileSync(F_RA, JSON.stringify(RA));
const v = Object.values(RA.ds);
console.log("Xong.", v.length, "| cuối G1 (GV):", v.filter((x) => x.capGV === 3).length, "| đã sang G2 (GV):", v.filter((x) => x.capGV === 4).length,
  "| gần cuối:", v.filter((x) => x.capGV === 2).length, "| có lời than:", v.filter((x) => x.than.length).length, "| lỗi:", v.filter((x) => x.loi).length);
