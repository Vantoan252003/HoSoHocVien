// Thu TOÀN BỘ tin nhắn của Page lớn trong một khung thời gian (chỉ đọc; không đánh dấu đọc, không gửi gì).
// Dùng: node scripts/thu-ngay.mjs <từ, giờ VN "2026-11-14T00:00"> <đến, giờ VN "2026-11-15T06:00"> <file ra.json> [số giờ lùi thêm, vd 24]
// Giờ lùi: tin trước mốc "từ" được giữ lại với cờ truoc=true, chỉ làm bối cảnh (ranh giới phiên Sửa bài), không tính là việc trong ngày.
// Ghi chú (Note) Pancake: lấy từ chính lượt đọc tin (không tốn thêm lượt gọi), giữ ghi chú tạo/sửa từ (từ − giờ lùi) trở đi.
// Kết quả có dữ liệu cá nhân ⇒ chỉ ghi vào data-private. Không in nội dung ra màn hình.
import { writeFileSync } from "node:fs";
import { env } from "../lib/ai.mjs";
import { LINK_CLIP } from "../server/pancake.mjs";

const PAGE = env.PANCAKE_PAGE_LON_ID, TOK = env.PANCAKE_PAGE_LON_TOKEN;
const vn = (s) => new Date(s + ":00+07:00");
const TU = vn(process.argv[2]), DEN = vn(process.argv[3]), RA = process.argv[4];
const LUI = Number(process.argv[5] || 0), MOC = new Date(TU.getTime() - LUI * 3600e3);
const giay = (x) => (x == null ? null : new Date(x > 1e12 ? x : x * 1000));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0, goi = 0;
async function get(url) {
  for (let i = 1; i <= 5; i++) {
    const w = last + 350 - Date.now(); if (w > 0) await sleep(w); last = Date.now(); goi++;
    const res = await fetch(url).catch(() => null);
    if (!res || res.status === 429 || res.status >= 500) { await sleep(2000 * i); continue; }
    const b = await res.json().catch(() => null);
    if (b?.success === false) throw new Error("Pancake lỗi " + (b.error_code ?? ""));
    return b;
  }
  throw new Error("Pancake không phản hồi");
}
const log = (s) => console.log(`[${new Date().toLocaleTimeString("vi-VN")}] ${s}`);
const utc = (s) => new Date(String(s).replace(/(\.\d+)?$/, "Z"));
const strip = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();

// 1) Liệt kê mọi hội thoại có updated_at >= TU (đi lùi theo mốc until; last_conversation_id bị quay vòng).
const convs = new Map(); let until = Math.floor(Date.now() / 1000) + 60; let stale = 0;
const since = Math.floor(TU.getTime() / 1000);
while (true) {
  const b = await get(`https://pages.fm/api/public_api/v2/pages/${PAGE}/conversations?fields=id,type,updated_at,inserted_at&since=${since}&until=${until}&page_access_token=${TOK}`);
  const all = (b?.conversations ?? []).filter((c) => c?.id);
  const moi = all.filter((c) => !convs.has(c.id));
  for (const c of moi) convs.set(c.id, c);
  if (!all.length) break;
  const minT = Math.min(...all.map((c) => Math.floor(utc(c.updated_at).getTime() / 1000)));
  if (!moi.length) { stale++; until -= 1; if (stale > 50) break; continue; }
  stale = 0; until = Math.min(until - 1, minT);
  if (until < since) break;
  if (convs.size % 300 < moi.length) log(`đã liệt kê ${convs.size} hội thoại`);
}
log(`liệt kê xong: ${convs.size} hội thoại có cập nhật từ ${process.argv[2]}`);

// 2) Với mỗi hội thoại, lấy tin lùi dần tới khi ra khỏi khung thời gian.
const out = []; let i = 0, coTin = 0;
for (const c of convs.values()) {
  i++;
  const msgs = []; let count = 0, ten = null, gioiTinh = null, ra = false, ghiChu = [];
  while (!ra) {
    const b = await get(`https://pages.fm/api/public_api/v1/pages/${PAGE}/conversations/${encodeURIComponent(c.id)}/messages?page_access_token=${TOK}` + (count ? `&current_count=${count}` : ""));
    if (!count) {
      ten = b?.conv_from?.name ?? null; gioiTinh = b?.gender ?? null;
      for (const n of Array.isArray(b?.notes) ? b.notes : []) {
        const tao = giay(n.created_at), sua = giay(n.updated_at);
        if (!((tao && tao >= MOC) || (sua && sua >= MOC))) continue;
        ghiChu.push({ id: n.id, tao: tao?.toISOString() ?? null, sua: sua?.toISOString() ?? null, xoa: !!n.removed_at, uid: n.created_by?.uid ?? null,
          nguoiViet: n.created_by?.fb_name ?? null, soLanSua: Array.isArray(n.edit_history) ? n.edit_history.length : 0, text: strip(n.message).slice(0, 2000) });
      }
    }
    const arr = Array.isArray(b?.messages) ? b.messages : [];
    for (const m of arr) {
      const t = utc(m.inserted_at);
      if (t < MOC) { ra = true; continue; }
      if (t > DEN) continue;
      const f = m.from ?? {};
      const laTrang = !!f.uid || f.id === PAGE;
      const att = (m.attachments ?? []).map((a) => a?.type).filter(Boolean);
      const text = strip(m.original_message ?? m.message).slice(0, 2000);
      msgs.push({ id: m.id, utc: t.toISOString(), vai: laTrang ? "gv" : "hv", uid: f.uid ?? null, admin_name: f.admin_name ?? null, nen_tang: f.platform ?? null,
        att, clip: att.includes("video") || (!laTrang && LINK_CLIP.test(text)), text, xoa: !!m.is_removed, ...(t < TU ? { truoc: true } : {}) });
    }
    count += arr.length;
    if (arr.length < 30) break;
  }
  if (msgs.some((m) => !m.truoc) || ghiChu.length) { coTin++; out.push({ convId: c.id, ten, gioiTinh, ghiChu, msgs: msgs.sort((a, b) => a.utc.localeCompare(b.utc)) }); }
  if (i % 100 === 0) log(`đã đọc ${i}/${convs.size} hội thoại · ${coTin} có tin trong khung · ${goi} lượt gọi`);
}
writeFileSync(RA, JSON.stringify({ tu: process.argv[2], den: process.argv[3], luiGio: LUI, page: "Page lớn", soHoiThoaiQuet: convs.size, hoiThoai: out }));
log(`XONG: quét ${convs.size} hội thoại, ${coTin} có tin trong khung, ${out.reduce((s, c) => s + c.msgs.length, 0)} tin, ${goi} lượt gọi API`);
