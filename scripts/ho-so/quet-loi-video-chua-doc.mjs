// 30/11 (thầy yêu cầu): hội thoại CHƯA ĐỌC + tag HỌC VIÊN (144) trên Page lớn → ai đang báo lỗi xem video.
// CHỈ ĐỌC (đọc tin qua API không làm mất trạng thái chưa đọc — đã kiểm 21-22/11). Không gửi tin, không gắn tag.
// "Tin chưa đọc" = tin học viên gửi sau tin cuối cùng của Page. Ra: data-private/loi-video/chua-doc.json
import fs from "node:fs";
import { env } from "../../lib/ai.mjs";
import { layTinNhan } from "../../server/pancake.mjs";
import { boDau } from "../../server/giao-trinh.mjs";

const D = new URL("../../data-private/loi-video/", import.meta.url);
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

// 1. Toàn bộ hội thoại tag HỌC VIÊN, giữ cái chưa đọc
const ds = new Map(); let until = Math.floor(Date.now() / 1000) + 60, dung = 0, tong = 0; const TU = Math.floor(Date.UTC(2023, 0, 1) / 1000);
while (true) {
  const b = await get(`https://pages.fm/api/public_api/v2/pages/${id}/conversations?tags=144&since=${TU}&until=${until}&page_access_token=${encodeURIComponent(tk)}`);
  const all = (b?.conversations ?? []).filter((c) => c?.id);
  if (!all.length) break;
  const moi = all.filter((c) => !ds.has(c.id));
  for (const c of moi) {
    const pc = c.page_customer ?? {};
    const notes = (pc.notes ?? []).filter((n) => n && !n.removed_at).map((n) => strip(n.message)).join(" \n ");
    ds.set(c.id, { conv: c.id, seen: c.seen, ten: pc.name ?? c.customers?.[0]?.name ?? c.from?.name ?? "", updated_at: c.updated_at,
      tags: (c.tags ?? []).map((t) => +(t?.id ?? t)), snippet: String(c.snippet ?? "").slice(0, 120),
      ma: [...new Set(notes.match(/\b[A-Z]\d{5}\b/g) ?? [])], gmailGhiChu: [...new Set((notes.match(GMAIL) ?? []).map((x) => x.toLowerCase()))], ghiChu: notes.slice(0, 600) });
  }
  if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
  dung = 0;
  const minT = Math.min(...all.map((c) => Math.floor(new Date(String(c.updated_at).replace(/(\.\d+)?$/, "Z")).getTime() / 1000)));
  until = Math.min(until - 1, minT);
  if (until < TU) break;
}
const tat = [...ds.values()].filter((x) => x.tags.includes(144));
const CD = tat.filter((x) => x.seen === false);
console.log("Tag HỌC VIÊN:", tat.length, "| chưa đọc:", CD.length);

// 2. Đọc tin chưa đọc
const VIDEO = /(video|vid\b|clip|drive|link|bai giang|bai hoc|bai tap|tep|file|flie|playback|phat lai)/;
const LOI = /(loi|khong (xem|mo|vao|chay|phat|load|tai|co quyen|truy cap|duoc)|ko (xem|mo|vao|chay|phat|load|tai|co quyen|truy cap|duoc)|k (xem|mo|vao|chay|phat|load|duoc)|kh (xem|mo|vao)|hong (xem|mo|vao)|chua (xem|mo|vao) duoc|bi chan|chan|gioi han|limit|het luot|qua (so )?luot|vuot qua|yeu cau (quyen|cap quyen|truy cap)|xin quyen|cap quyen|quyen truy cap|request access|need access|access|unavailable|can'?t play|cannot play|khong the (phat|xem|mo)|quay (vong|mai)|xoay (vong|mai)|error|het quyen|mat quyen|bi khoa)/;
const ra = []; let i = 0, loiDoc = 0;
for (const h of CD) {
  i++; if (i % 25 === 0) console.log(`${i}/${CD.length}`);
  try {
    const { list } = await layTinNhan(h.conv, 60);
    let k = list.length - 1; while (k >= 0 && list[k].vai === "hv") k--;
    const chuaDoc = list.slice(k + 1).filter((m) => m.text || m.clip || m.anh);
    const truoc = list.slice(Math.max(0, k - 3), k + 1).filter((m) => m.text).map((m) => ({ t: m.t, vai: m.vai, text: m.text.slice(0, 200) }));
    const hit = chuaDoc.filter((m) => m.text && (() => { const b = boDau(m.text).toLowerCase(); return VIDEO.test(b) && LOI.test(b); })());
    const gmTin = new Set(); for (const m of list) if (m.vai === "hv") for (const g of m.text?.match(GMAIL) ?? []) gmTin.add(g.toLowerCase());
    ra.push({ ...h, nghi: hit.length > 0, chuaDoc: chuaDoc.map((m) => ({ t: m.t, text: (m.text || (m.clip ? "[clip]" : "[ảnh]")).slice(0, 300) })), truoc, gmailTin: [...gmTin] });
  } catch (e) { loiDoc++; ra.push({ ...h, loi: String(e.message).slice(0, 60) }); }
}
fs.writeFileSync(new URL("chua-doc.json", D), JSON.stringify({ luc: new Date().toISOString(), tagHV: tat.length, chuaDoc: CD.length, loiDoc, ds: ra }, null, 1));
console.log("Xong. Chưa đọc:", CD.length, "| nghi lỗi video:", ra.filter((x) => x.nghi).length, "| lỗi đọc:", loiDoc);
