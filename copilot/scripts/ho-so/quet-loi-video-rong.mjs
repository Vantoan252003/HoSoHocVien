// 04/12 (điều tra canh đêm sót người): quét RỘNG Page lớn — MỌI hội thoại có cập nhật từ mốc (mặc định 03/12 22:00),
// KHÔNG lọc tag, KHÔNG lọc chưa đọc. Đọc tin học viên từ mốc, đánh dấu ai nghi lỗi video (chữ) hoặc chỉ gửi ảnh.
// CHỈ ĐỌC: không gửi tin, không gắn tag. Dùng: node quet-loi-video-rong.mjs ["03/12/2026 22:00"]
// Ra: data-private/loi-video/rong.json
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
const mocStr = process.argv[2] || "03/12/2026 22:00";
const [dd, mm, yy, hh, mi] = mocStr.match(/\d+/g).map(Number);
const MOC = Date.UTC(yy, mm - 1, dd, hh - 7, mi) / 1000;
const vnKey = (t) => { const [a, b, c, h, m] = t.match(/\d+/g).map(Number); return Date.UTC(c, b - 1, a, h - 7, m) / 1000; };

const ds = new Map(); let until = Math.floor(Date.now() / 1000) + 60, dung = 0, trang = 0;
while (true) {
  const b = await get(`https://pages.fm/api/public_api/v2/pages/${id}/conversations?since=${MOC}&until=${until}&page_access_token=${encodeURIComponent(tk)}`);
  trang++;
  const all = (b?.conversations ?? []).filter((c) => c?.id);
  if (!all.length) break;
  const moi = all.filter((c) => !ds.has(c.id));
  for (const c of moi) {
    const pc = c.page_customer ?? {};
    const notes = (pc.notes ?? []).filter((n) => n && !n.removed_at).map((n) => strip(n.message)).join(" \n ");
    ds.set(c.id, { conv: c.id, loai: c.type, seen: c.seen, ten: pc.name ?? c.customers?.[0]?.name ?? c.from?.name ?? "", updated_at: c.updated_at,
      tags: (c.tags ?? []).map((t) => +(t?.id ?? t)),
      ma: [...new Set(notes.match(/\b[A-Z]\d{5}\b/g) ?? [])], gmailGhiChu: [...new Set((notes.match(GMAIL) ?? []).map((x) => x.toLowerCase()))] });
  }
  if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
  dung = 0;
  const minT = Math.min(...all.map((c) => Math.floor(new Date(String(c.updated_at).replace(/(\.\d+)?$/, "Z")).getTime() / 1000)));
  until = Math.min(until - 1, minT);
  if (until < MOC) break;
}
const conv = [...ds.values()].filter((c) => c.loai !== "COMMENT");
console.log("Hội thoại cập nhật từ", mocStr, ":", ds.size, "| tin nhắn (bỏ bình luận):", conv.length, "| trang:", trang);

const VIDEO = /(video|vid\b|clip|drive|driver|link|bai giang|bai hoc|bai tap|tep|file|flie|playback|phat lai|xem bai|mo bai)/;
const LOI = /(loi|khong (xem|mo|vao|chay|phat|load|tai|co quyen|truy cap|duoc)|ko (xem|mo|vao|chay|phat|load|tai|co quyen|truy cap|duoc)|k (xem|mo|vao|chay|phat|load|duoc)|kh (xem|mo|vao)|hong (xem|mo|vao)|chua (xem|mo|vao) duoc|van (chua|khong|ko|k) |bi chan|chan|gioi han|limit|het luot|qua (so )?luot|vuot qua|yeu cau (quyen|cap quyen|truy cap)|xin quyen|cap quyen|quyen truy cap|request access|need access|access|unavailable|can'?t play|cannot play|khong the (phat|xem|mo)|quay (vong|mai)|xoay (vong|mai)|error|het quyen|mat quyen|bi khoa|no connection)/;
const ra = []; let i = 0, loiDoc = 0;
for (const h of conv) {
  i++; if (i % 50 === 0) console.log(`${i}/${conv.length}`);
  try {
    const { list } = await layTinNhan(h.conv, 60);
    const tu = list.filter((m) => m.utc && vnKey(m.t) >= MOC);
    const hv = tu.filter((m) => m.vai === "hv");
    if (!hv.length) continue;
    const hit = hv.filter((m) => m.text && (() => { const b = boDau(m.text).toLowerCase(); return VIDEO.test(b) && LOI.test(b); })());
    const chiAnh = hv.length > 0 && hv.every((m) => !m.text || m.anh || m.clip) && hv.some((m) => m.anh);
    let k = list.length - 1; while (k >= 0 && list[k].vai === "hv") k--;
    const gmTin = new Set(); for (const m of list) if (m.vai === "hv") for (const g of m.text?.match(GMAIL) ?? []) gmTin.add(g.toLowerCase());
    ra.push({ ...h, nghi: hit.length > 0, chiAnh, cuoiLaHV: k < list.length - 1,
      tin: tu.map((m) => ({ t: m.t, vai: m.vai, text: (m.text || (m.clip ? "[clip]" : m.anh ? "[ảnh]" : "[khác]")).slice(0, 300) + (m.text && m.anh ? " +ảnh" : "") })),
      gmailTin: [...gmTin] });
  } catch (e) { loiDoc++; ra.push({ ...h, loi: String(e.message).slice(0, 60) }); }
}
fs.writeFileSync(new URL("rong.json", D), JSON.stringify({ luc: new Date().toISOString(), moc: mocStr, tongHT: ds.size, tinNhan: conv.length, coTinHV: ra.length, loiDoc, ds: ra }, null, 1));
console.log("Xong. Có tin học viên từ mốc:", ra.length, "| nghi lỗi video (chữ):", ra.filter((x) => x.nghi).length, "| chỉ ảnh:", ra.filter((x) => x.chiAnh).length, "| lỗi đọc:", loiDoc);
