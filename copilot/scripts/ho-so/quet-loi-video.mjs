// 30/11 (thầy yêu cầu gấp): 500 hội thoại mới nhất trên Page lớn → ai đang báo lỗi xem video (Drive chặn, không có quyền…)
// CHỈ ĐỌC. Không gửi tin, không gắn tag, không đổi trạng thái đọc.
// Ra: data-private/loi-video/ket-qua.json (có đoạn trích ngắn — dữ liệu thật, không gửi ra ngoài).
import fs from "node:fs";
import { env } from "../../lib/ai.mjs";
import { layTinNhan } from "../../server/pancake.mjs";
import { boDau } from "../../server/giao-trinh.mjs";

const SO_HOI = +(process.argv.find((a) => a.startsWith("--so="))?.slice(5) ?? 500);
const NGAY_LUI = 30, TIN_GAN = 60;
const D = new URL("../../data-private/loi-video/", import.meta.url);
fs.mkdirSync(D, { recursive: true });
const id = env.PANCAKE_PAGE_LON_ID, tk = env.PANCAKE_PAGE_LON_TOKEN;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
async function get(u) {
  for (let i = 1; i <= 5; i++) {
    const w = last + 450 - Date.now(); if (w > 0) await sleep(w); last = Date.now();
    const r = await fetch(u).catch(() => ({ status: 0 }));
    if (r.status === 429 || r.status >= 500 || r.status === 0) { await sleep(2000 * i); continue; }
    const b = await r.json().catch(() => null);
    if (!r.ok || b?.success === false) throw new Error(`HTTP ${r.status}`);
    return b;
  }
  throw new Error("Pancake không phản hồi");
}
const strip = (s) => String(s ?? "").replace(/<[^>]+>/g, " ");
const GMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

// 1. 500 hội thoại cập nhật gần nhất
const ds = new Map(); let until = Math.floor(Date.now() / 1000) + 60, dung = 0;
const TU = until - 120 * 86400;
while (ds.size < SO_HOI) {
  const b = await get(`https://pages.fm/api/public_api/v2/pages/${id}/conversations?since=${TU}&until=${until}&page_access_token=${encodeURIComponent(tk)}`);
  const all = (b?.conversations ?? []).filter((c) => c?.id);
  if (!all.length) break;
  const moi = all.filter((c) => !ds.has(c.id));
  for (const c of moi) {
    const pc = c.page_customer ?? {};
    const notes = (pc.notes ?? []).filter((n) => n && !n.removed_at).map((n) => strip(n.message)).join(" \n ");
    ds.set(c.id, { conv: c.id, ten: pc.name ?? c.customers?.[0]?.name ?? c.from?.name ?? "", updated_at: c.updated_at, type: c.type,
      tags: (c.tags ?? []).map((t) => +(t?.id ?? t)), ma: [...new Set(notes.match(/\b[A-Z]\d{5}\b/g) ?? [])],
      gmailGhiChu: [...new Set((notes.match(GMAIL) ?? []).map((x) => x.toLowerCase()))] });
  }
  if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
  dung = 0;
  const minT = Math.min(...all.map((c) => Math.floor(new Date(String(c.updated_at).replace(/(\.\d+)?$/, "Z")).getTime() / 1000)));
  until = Math.min(until - 1, minT);
}
const DS = [...ds.values()].sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))).slice(0, SO_HOI);
console.log("Hội thoại:", DS.length, "| cũ nhất:", DS.at(-1)?.updated_at);

// 2. Lời báo lỗi video (đã bỏ dấu, chữ thường)
const VIDEO = /\b(video|vid|clip|drive|link|bai giang)\b/;
const LOI = /(loi|khong (xem|mo|vao|chay|phat|load|tai|co quyen|truy cap)|ko (xem|mo|vao|chay|phat|load|tai|co quyen|truy cap)|k (xem|mo|vao|chay|phat|load)|kh (xem|mo|vao)|chua (xem|mo|vao) duoc|bi chan|chan|yeu cau (quyen|cap quyen|truy cap)|xin quyen|request access|need access|you need|access denied|unavailable|can't play|cannot play|khong the (phat|xem|mo)|quay (vong|mai)|xoay (vong|mai)|bao loi|error|het quyen|mat quyen|bi khoa|khoa roi)/;
const MANH = /(google (chan|block)|drive (chan|loi|bi|khong)|yeu cau quyen truy cap|request access|you need access|need permission|khong co quyen (xem|truy cap)|ko co quyen|khong xem duoc video|ko xem duoc video|k xem duoc video|video (bi )?loi|loi video|video khong (xem|chay|mo|phat)|video ko (xem|chay|mo|phat)|khong (xem|mo) duoc (video|bai|link)|ko (xem|mo) duoc (video|bai|link))/;
const nguong = Date.now() - NGAY_LUI * 86400e3;
const ngayVN = (utc) => { const d = new Date(String(utc).replace(/(\.\d+)?Z?$/, "Z")); return isNaN(d) ? null : d; };

const ra = [];
let i = 0, loiDoc = 0;
for (const h of DS) {
  i++; if (i % 50 === 0) console.log(`${i}/${DS.length}`);
  try {
    const { list } = await layTinNhan(h.conv, TIN_GAN);
    const bao = [], gmTin = new Set();
    for (const m of list) {
      if (!m.text) continue;
      if (m.vai === "hv") for (const g of m.text.match(GMAIL) ?? []) gmTin.add(g.toLowerCase());
      const d = ngayVN(m.utc); if (m.vai !== "hv" || !d || d.getTime() < nguong) continue;
      const b = boDau(m.text).toLowerCase();
      if (MANH.test(b) || (VIDEO.test(b) && LOI.test(b))) bao.push({ d: new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 16).replace("T", " "), trich: m.text.slice(0, 260), manh: MANH.test(b) });
    }
    if (bao.length) ra.push({ ...h, bao, gmailTin: [...gmTin] });
  } catch (e) { loiDoc++; }
}
fs.writeFileSync(new URL("ket-qua.json", D), JSON.stringify({ luc: new Date().toISOString(), soHoi: DS.length, cuNhat: DS.at(-1)?.updated_at, loiDoc, ds: ra }, null, 1));
console.log("Xong. Báo lỗi video:", ra.length, "| mạnh:", ra.filter((x) => x.bao.some((b) => b.manh)).length, "| lỗi đọc:", loiDoc);
