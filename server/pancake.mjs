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
export const thuocPageLon = (convId) => typeof convId === "string" && convId.startsWith(PAGE_ID + "_");

const stripHtml = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
export function vnTime(iso) {
  const d = new Date(String(iso).replace(/(\.\d+)?$/, "Z"));
  if (isNaN(d)) return String(iso);
  d.setUTCHours(d.getUTCHours() + 7);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** Lấy tối đa `max` tin gần nhất, trả theo thứ tự cũ → mới. */
export async function layTinNhan(convId, max = 240) {
  const seen = new Map(); let count = 0; let meta = {};
  while (count < max) {
    const url = `https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(PAGE_ID)}/conversations/${encodeURIComponent(convId)}/messages?page_access_token=${encodeURIComponent(TOKEN)}` + (count ? `&current_count=${count}` : "");
    const body = await get(url);
    if (!count) meta = { gender: body?.gender ?? body?.customers?.[0]?.gender ?? null, name: body?.conv_from?.name ?? null };
    const arr = Array.isArray(body?.messages) ? body.messages : [];
    let added = 0;
    for (const m of arr) {
      if (!m?.id || seen.has(m.id)) continue; added++;
      const f = m.from ?? {};
      const isGV = !!f.uid || f.id === PAGE_ID;
      const att = (m.attachments ?? []).map((a) => a?.type).filter(Boolean);
      seen.set(m.id, {
        id: m.id, utc: m.inserted_at, t: vnTime(m.inserted_at),
        vai: isGV ? "gv" : "hv", nguoi: isGV ? (f.admin_name || "Trang") : "HV",
        clip: att.includes("video"), anh: att.includes("photo"), sticker: att.includes("sticker"),
        text: stripHtml(m.original_message ?? m.message).slice(0, 1200),
      });
    }
    count += arr.length;
    if (!added || arr.length < 30) break;
  }
  const list = [...seen.values()].sort((a, b) => String(a.utc).localeCompare(String(b.utc)));
  return { list, meta, latestId: list.at(-1)?.id ?? null };
}
