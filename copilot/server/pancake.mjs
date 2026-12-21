// Đọc tin nhắn một hội thoại từ Pancake. CHỈ ĐỌC. Không log nội dung, không log token.
import { env } from "../lib/ai.mjs";

const PAGE_ID = env.PANCAKE_PAGE_LON_ID;
const TOKEN = env.PANCAKE_PAGE_LON_TOKEN;
const GAP_MS = 450; // ~2 lượt/giây, cộng với job khác vẫn dưới giới hạn 5/giây của Pancake
let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mask = (s) => String(s).replace(/(page_access_token)=[^&\s"]+/g, "$1=***");

// 14/12: `het` = giờ chót (ms) cho việc NGƯỜI đang đứng chờ (kiểm tin mới trước khi nhắc). Không truyền ⇒ chờ như cũ, các lượt quét nền không đổi.
const QUA_LAU = "Pancake trả lời quá lâu";
async function get(url, het = Infinity) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const wait = last + GAP_MS - Date.now(); if (wait > 0) await sleep(wait); last = Date.now();
    // 11/12: máy ngủ giữa chừng thì kết nối chết mà fetch chờ mãi ⇒ quá 30 giây thì bỏ, thử lại.
    const con = het - Date.now(); if (con <= 0) throw new Error(QUA_LAU);
    const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(Math.min(30e3, con)) }).catch((e) => ({ ok: false, status: 0, err: e }));
    if (res.status === 429 || res.status >= 500 || res.status === 0) { if (Date.now() + 1500 * attempt >= het) throw new Error(QUA_LAU); await sleep(1500 * attempt); continue; }
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`Pancake HTTP ${res.status}`);
    if (!body && het !== Infinity) throw new Error(QUA_LAU); // đứt giữa chừng: không được coi là "không có tin nào"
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
    const clip = att.includes("video") || (!isGV && LINK_CLIP.test(text));
    return { id: m.id, t: vnTime(m.inserted_at), vai: isGV ? "gv" : "hv", text, clip, soClip: att.filter((x) => x === "video").length || (clip ? 1 : 0), anh: att.includes("photo") }; // 03/12 (DL-049): soClip = số video trong tin
  });
  return { newestId: arr[0]?.id ?? null, idsMoiTruoc: arr.map((m) => m.id), tinMoi };
}

/** 21/11 (chuẩn bị sẵn thẻ): mã các hội thoại Page lớn có cập nhật từ `tuGiay` (giây Unix). CHỈ ĐỌC.
 *  Đi lùi theo mốc `until` như scripts/thu-ngay.mjs; tối đa `toiDa` hội thoại để một lượt không kéo quá lâu. */
export async function hoiThoaiVuaCapNhat(tuGiay, toiDa = 200) {
  const ids = new Map(); let until = Math.floor(Date.now() / 1000) + 60; let dung = 0;
  while (ids.size < toiDa) {
    const b = await get(`https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(PAGE_ID)}/conversations?fields=id,updated_at&since=${tuGiay}&until=${until}&page_access_token=${encodeURIComponent(TOKEN)}`);
    const all = (b?.conversations ?? []).filter((c) => c?.id);
    if (!all.length) break;
    const moi = all.filter((c) => !ids.has(c.id));
    for (const c of moi) ids.set(c.id, c.updated_at);
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0;
    const minT = Math.min(...all.map((c) => Math.floor(new Date(String(c.updated_at).replace(/(\.\d+)?$/, "Z")).getTime() / 1000)));
    until = Math.min(until - 1, minT);
    if (until < tuGiay) break;
  }
  return [...ids.keys()];
}

/** 23/11 (quét đêm): hội thoại Page lớn có cập nhật từ `tuGiay`, kèm loại và lúc cập nhật, mới → cũ. CHỈ ĐỌC. */
export async function danhSachHoiThoai(tuGiay, toiDa = 8000) {
  const ds = new Map(); let until = Math.floor(Date.now() / 1000) + 60; let dung = 0;
  while (ds.size < toiDa) {
    const b = await get(`https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(PAGE_ID)}/conversations?fields=id,type,updated_at&since=${tuGiay}&until=${until}&page_access_token=${encodeURIComponent(TOKEN)}`);
    const all = (b?.conversations ?? []).filter((c) => c?.id);
    if (!all.length) break;
    const moi = all.filter((c) => !ds.has(c.id));
    for (const c of moi) ds.set(c.id, { id: c.id, type: c.type ?? null, updated_at: c.updated_at });
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0;
    const minT = Math.min(...all.map((c) => Math.floor(new Date(String(c.updated_at).replace(/(\.\d+)?$/, "Z")).getTime() / 1000)));
    until = Math.min(until - 1, minT);
    if (until < tuGiay) break;
  }
  // 23/11: Pancake trả cả hội thoại cũ hơn `since` ⇒ lọc lại theo updated_at (giờ UTC, không có "Z").
  const moc = new Date(tuGiay * 1000).toISOString().slice(0, 19);
  return [...ds.values()].filter((c) => String(c.updated_at) >= moc);
}

/** Lấy tối đa `max` tin gần nhất, trả theo thứ tự cũ → mới. `hanMs` (14/12): chờ tối đa bấy nhiêu ms rồi báo lỗi; bỏ trống ⇒ chờ như cũ. */
export async function layTinNhan(convId, max = 240, hanMs = 0) {
  const het = hanMs > 0 ? Date.now() + hanMs : Infinity;
  const seen = new Map(); let count = 0; let meta = {};
  while (count < max) {
    const url = `https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(PAGE_ID)}/conversations/${encodeURIComponent(convId)}/messages?page_access_token=${encodeURIComponent(TOKEN)}` + (count ? `&current_count=${count}` : "");
    const body = await get(url, het);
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
        soClip: att.filter((x) => x === "video").length || (!isGV && LINK_CLIP.test(text) ? 1 : 0), // 03/12 (DL-049): số video trong tin (link clip tính 1)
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

/**
 * 03/12 (anh Dũng): tag Pancake của các hội thoại page lớn cần xem. CHỈ ĐỌC (GET danh sách hội thoại, không mở hội thoại).
 * Lật danh sách từ mới tới cũ, dừng khi đủ. Trả Map(mã hội thoại → [tên tag]); hội thoại không tìm thấy thì không có trong Map.
 */
export async function docTag(cids, toiDaTrang = 60) {
  if (!PAGE_ID || !TOKEN) throw new Error("thiếu khoá đọc page lớn");
  const con = new Set(cids), out = new Map(); let cuoi = "";
  for (let p = 0; con.size && p < toiDaTrang; p++) {
    const body = await get(`https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(PAGE_ID)}/conversations?page_access_token=${encodeURIComponent(TOKEN)}` + (cuoi ? `&last_conversation_id=${encodeURIComponent(cuoi)}` : ""));
    const ds = Array.isArray(body?.conversations) ? body.conversations : []; if (!ds.length) break;
    for (const c of ds) if (con.delete(c.id)) out.set(c.id, (c.tags ?? []).filter(Boolean).map((t) => String(t.text ?? "").trim()));
    cuoi = ds[ds.length - 1].id;
  }
  return out;
}
