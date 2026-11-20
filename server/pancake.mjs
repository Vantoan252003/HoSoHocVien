// Đọc tin nhắn một hội thoại từ Pancake. CHỈ ĐỌC. Không log nội dung, không log token.
import { env } from "../lib/ai.mjs";

const PAGE_ID = env.PANCAKE_PAGE_LON_ID;
const TOKEN = env.PANCAKE_PAGE_LON_TOKEN;
const GAP_MS = 450; // ~2 lượt/giây, cộng với job khác vẫn dưới giới hạn 5/giây của Pancake
let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mask = (s) => String(s).replace(/(page_access_token)=[^&\s"]+/g, "$1=***");

async function get(url) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const wait = last + GAP_MS - Date.now(); if (wait > 0) await sleep(wait); last = Date.now();
    const res = await fetch(url, { headers: { accept: "application/json" } }).catch((e) => ({ ok: false, status: 0, err: e }));
    if (res.status === 429 || res.status >= 500 || res.status === 0) { await sleep(1500 * attempt); continue; }
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`Pancake HTTP ${res.status}`);
    if (body?.success === false) throw new Error(mask(`Pancake lỗi ${body.error_code ?? ""}`));
    return body;
  }
  throw new Error("Pancake không phản hồi");
}

export const pageId = PAGE_ID;
export const LINK_CLIP = /(drive\.google\.com|youtu\.be|youtube\.com\/(watch|shorts)|tiktok\.com|fb\.watch|facebook\.com\/\S*videos|instagram\.com\/(reel|p)\/)/i;
export const thuocPageLon = (convId) => typeof convId === "string" && convId.startsWith(PAGE_ID + "_");

const stripHtml = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
export function vnTime(iso) {
  const d = new Date(String(iso).replace(/(\.\d+)?$/, "Z"));
  if (isNaN(d)) return String(iso);
  d.setUTCHours(d.getUTCHours() + 7);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** v0.2: "liếc" 1 lượt (30 tin mới nhất) chỉ để biết có tin mới không. KHÔNG thay việc đọc đủ lịch sử. */
export async function liecTinMoi(convId) {
  const url = `https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(PAGE_ID)}/conversations/${encodeURIComponent(convId)}/messages?page_access_token=${encodeURIComponent(TOKEN)}`;
  const body = await get(url);
  const arr = (Array.isArray(body?.messages) ? body.messages : []).filter((m) => m?.id)
    .sort((a, b) => String(b.inserted_at).localeCompare(String(a.inserted_at)));
  // 19/11: trả kèm nội dung rút gọn (mới → cũ) để quyết định có cần làm lại thẻ không (tin "dạ", "ok" thì không).
  const tinMoi = arr.map((m) => {
    const f = m.from ?? {}; const isGV = !!f.uid || f.id === PAGE_ID;
    const att = (m.attachments ?? []).map((a) => a?.type).filter(Boolean);
    const text = stripHtml(m.original_message ?? m.message).slice(0, 600);
    return { id: m.id, t: vnTime(m.inserted_at), vai: isGV ? "gv" : "hv", text, clip: att.includes("video") || (!isGV && LINK_CLIP.test(text)), anh: att.includes("photo") };
  });
  return { newestId: arr[0]?.id ?? null, idsMoiTruoc: arr.map((m) => m.id), tinMoi };
}

/** Lấy tối đa `max` tin gần nhất, trả theo thứ tự cũ → mới. */
export async function layTinNhan(convId, max = 240) {
  const seen = new Map(); let count = 0; let meta = {};
  while (count < max) {
    const url = `https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(PAGE_ID)}/conversations/${encodeURIComponent(convId)}/messages?page_access_token=${encodeURIComponent(TOKEN)}` + (count ? `&current_count=${count}` : "");
    const body = await get(url);
    if (!count) meta = { gender: body?.gender ?? body?.customers?.[0]?.gender ?? null, name: body?.conv_from?.name ?? null,
      // 19/11: Ghi chú nội bộ Pancake (toàn thời gian, do nhân viên viết) đi kèm lượt đọc đầu, không tốn thêm lượt gọi. Bỏ ghi chú đã xoá.
      ghiChu: (Array.isArray(body?.notes) ? body.notes : []).filter((n) => n && !n.removed_at && n.message)
        .map((n) => { const x = Number(n.created_at); const d = new Date(x > 1e12 ? x : x * 1000);
          return { t: isNaN(d) ? "" : vnTime(d.toISOString().replace("Z", "")), nguoi: n.created_by?.fb_name || "nhân viên", text: stripHtml(n.message).slice(0, 600) }; })
        .sort((a, b) => a.t.split(" ")[0].split("/").reverse().join("").localeCompare(b.t.split(" ")[0].split("/").reverse().join(""))) };
    const arr = Array.isArray(body?.messages) ? body.messages : [];
    let added = 0;
    for (const m of arr) {
      if (!m?.id || seen.has(m.id)) continue; added++;
      const f = m.from ?? {};
      const isGV = !!f.uid || f.id === PAGE_ID;
      const att = (m.attachments ?? []).map((a) => a?.type).filter(Boolean);
      const text = stripHtml(m.original_message ?? m.message).slice(0, 1200);
      seen.set(m.id, {
        id: m.id, utc: m.inserted_at, t: vnTime(m.inserted_at),
        vai: isGV ? "gv" : "hv", nguoi: isGV ? (f.admin_name || "Trang") : "HV",
        // v0.2: học viên gửi link Drive/YouTube/TikTok… cũng tính là gửi clip
        clip: att.includes("video") || (!isGV && LINK_CLIP.test(text)), anh: att.includes("photo"), sticker: att.includes("sticker"),
        // 19/11: sticker LIKE (ngón cái Messenger) nghiêng về lạnh, khác sticker vui ⇒ tách riêng (Framework Chemistry).
        like: (m.attachments ?? []).some((a) => a?.type === "sticker" && String(a.url || "").includes("369239263222822")),
        text,
      });
    }
    count += arr.length;
    if (!added || arr.length < 30) break;
  }
  const list = [...seen.values()].sort((a, b) => String(a.utc).localeCompare(String(b.utc)));
  return { list, meta, latestId: list.at(-1)?.id ?? null };
}
