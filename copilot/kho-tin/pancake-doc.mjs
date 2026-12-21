// KHO TIN CHUNG — BỘ ĐỌC PANCAKE DUY NHẤT. CHỈ ĐỌC (chỉ có lệnh GET; không gửi tin, không đổi tag/ghi chú,
// không đánh dấu đã đọc — Pancake public API đọc tin không đổi trạng thái "chưa đọc").
// Không log nội dung tin, không log chìa khoá.
import fs from "node:fs";
import path from "node:path";
import { page, NHIP, sleep, khoDir, gioVN, tem } from "./cau-hinh.mjs";

const API = "https://pages.fm/api/public_api";
const giauChia = (s) => String(s).replace(/(page_access_token)=[^&\s"]+/g, "$1=***");

// ---------- đếm lượt gọi mỗi giờ, dùng chung mọi tiến trình kho tin trên máy (mỗi lượt gọi thêm 1 byte vào file giờ) ----------
const fileDem = (d = new Date()) => path.join(khoDir(), "dem-goi", tem(d).slice(0, 11) + ".dem"); // 20261213-11.dem
export function soLuotGioNay() { try { return fs.statSync(fileDem()).size; } catch { return 0; } }
function demMot() { const f = fileDem(); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, "."); }
/** Còn được gọi bao nhiêu lượt trong giờ này. `uuTien`: lượt cập nhật tin mới / GV bấm ca — luôn được trần cả giờ. */
export function conLaiGio({ uuTien = false } = {}) {
  const ngay = gioVN() >= 7 && gioVN() < 23;
  const tran = uuTien || !ngay ? NHIP.tranGio : Math.min(NHIP.tranGio, NHIP.tranGioNgay);
  return Math.max(0, tran - soLuotGioNay());
}

let last = 0;
export const thongKe = { goi: 0, thuLai: 0, msTong: 0 };
async function get(url, { uuTien = false } = {}) {
  if (conLaiGio({ uuTien }) <= 0) throw Object.assign(new Error("hết trần lượt gọi giờ này"), { code: "het_tran" });
  for (let lan = 1; lan <= 5; lan++) {
    const cho = last + NHIP.cachMs - Date.now(); if (cho > 0) await sleep(cho); last = Date.now();
    demMot(); thongKe.goi++;
    const t0 = Date.now();
    const res = await fetch(url, { method: "GET", headers: { accept: "application/json" }, signal: AbortSignal.timeout(30e3) })
      .catch(() => ({ ok: false, status: 0 }));
    thongKe.msTong += Date.now() - t0;
    if (res.status === 429 || res.status >= 500 || res.status === 0) { thongKe.thuLai++; await sleep(Number(process.env.KHO_TIN_THU_LAI_MS ?? 2000) * lan * lan); continue; }
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`Pancake HTTP ${res.status}`);
    if (body?.success === false) throw new Error(giauChia(`Pancake lỗi ${body.error_code ?? ""} ${body.message ?? ""}`).slice(0, 160));
    return body;
  }
  throw new Error("Pancake không phản hồi");
}

// ---------- chuẩn hoá ----------
const stripHtml = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
/** Giờ Pancake ("2026-11-22T19:11:03.000000", UTC không có Z) → mili giây. */
export const msCua = (at) => { const x = new Date(String(at ?? "").replace(/(\.\d+)?$/, "Z")).getTime(); return Number.isFinite(x) ? x : 0; };

/** Một tin Pancake → một dòng kho. Giữ NGUYÊN VĂN chữ (không cắt), ảnh/clip chỉ giữ loại + đường dẫn. */
export function chuanTin(m, pageId) {
  const f = m.from ?? {};
  const laPage = !!f.uid || String(f.id) === String(pageId);
  const r = { id: String(m.id), at: String(m.inserted_at ?? ""), vai: laPage ? "page" : "kh" };
  if (laPage && f.uid) r.uid = String(f.uid);
  if (laPage && f.admin_name) r.ten = String(f.admin_name);
  const text = stripHtml(m.original_message ?? m.message); if (text) r.text = text;
  const tep = (Array.isArray(m.attachments) ? m.attachments : []).map((a) => {
    const t = { k: String(a?.type ?? "") }; const u = a?.url ?? a?.payload?.url; if (u) t.u = String(u);
    if (a?.type === "sticker" && a?.id) t.id = String(a.id);
    return t;
  }).filter((t) => t.k);
  if (tep.length) r.tep = tep;
  if (m.is_removed) r.xoa = 1;
  if (m.is_hidden) r.an = 1;
  if (m.type && m.type !== "INBOX") r.loai = String(m.type);
  return r;
}

/** Phần "hồ sơ" đi kèm trang tin đầu (không tốn thêm lượt gọi): tên, giới tính, ghi chú nội bộ, lần cuối khách mở đọc. */
export function chuanMeta(b) {
  const notes = (Array.isArray(b?.notes) ? b.notes : []).filter((n) => n && !n.removed_at && n.message).map((n) => {
    const x = Number(n.created_at); return { ms: x > 1e12 ? x : x * 1000, nguoi: n.created_by?.fb_name || "nhân viên", text: stripHtml(n.message) };
  }).sort((a, c) => a.ms - c.ms);
  const wm = (Array.isArray(b?.read_watermarks) ? b.read_watermarks : []).map((x) => x?.watermark)
    .map((x) => (typeof x === "number" ? (x > 1e12 ? x : x * 1000) : x ? msCua(x) : 0)).filter((x) => x > 0);
  return {
    ten: String(b?.conv_from?.name || b?.customers?.[0]?.name || "").slice(0, 120) || null,
    gt: b?.gender ?? b?.customers?.[0]?.gender ?? null,
    ghiChu: notes,
    wm: wm.length ? Math.max(...wm) : null,
  };
}

// ---------- danh sách hội thoại ----------
/** Hội thoại có cập nhật từ `tuGiay` (giây Unix), mới → cũ. Mỗi lượt gọi trả 60 hội thoại kèm số tin, tag, giờ. */
export async function dsCapNhat(ten, tuGiay, { tag = null, toiDa = 1e6, uuTien = true } = {}) {
  const p = page(ten); const ds = new Map(); let until = Math.floor(Date.now() / 1000) + 60, dung = 0;
  for (let vong = 0; vong < 5000 && ds.size < toiDa; vong++) {
    const b = await get(`${API}/v2/pages/${encodeURIComponent(p.id)}/conversations?since=${tuGiay}&until=${until}` + (tag != null ? `&tags=${tag}` : "")
      + `&page_access_token=${encodeURIComponent(p.token)}`, { uuTien });
    const all = (b?.conversations ?? []).filter((c) => c?.id);
    if (!all.length) break;
    const moi = all.filter((c) => !ds.has(c.id));
    for (const c of moi) ds.set(c.id, {
      id: String(c.id), loai: c.type ?? null, upd: msCua(c.updated_at), n: c.message_count ?? null,
      tags: (c.tags ?? []).map((t) => +(t?.id ?? t)).filter((x) => !isNaN(x)),
    });
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0;
    until = Math.min(until - 1, Math.floor(Math.min(...all.map((c) => msCua(c.updated_at))) / 1000));
    if (until < tuGiay) break;
  }
  // Pancake trả cả hội thoại cũ hơn `since` ⇒ lọc lại.
  return [...ds.values()].filter((c) => c.upd >= tuGiay * 1000);
}

// ---------- tin của một hội thoại ----------
/** Một trang tin (30 tin, mới → cũ), bắt đầu sau `count` tin mới nhất. */
async function trang(p, conv, count, uuTien) {
  return get(`${API}/v1/pages/${encodeURIComponent(p.id)}/conversations/${encodeURIComponent(conv)}/messages?page_access_token=${encodeURIComponent(p.token)}`
    + (count ? `&current_count=${count}` : ""), { uuTien });
}

/**
 * Đọc tin của một hội thoại, mới → cũ, dừng khi:
 *   - gặp tin đã có trong kho (`daCo`: Set mã tin) ⇒ "đọc tin mới" (thường chỉ 1 lượt gọi);
 *   - hoặc hết lịch sử ⇒ `het: true`;
 *   - hoặc đủ `toiDaTrang` trang (đọc lần đầu chia nhiều lần cũng được, gộp theo mã tin).
 * `tuCount`: bỏ qua bấy nhiêu tin mới nhất (đọc tiếp hội thoại dài). Trả { tin, meta, het, cham, soTrang, count }.
 */
export async function docHoiThoai(ten, conv, { daCo = new Set(), toiDaTrang = 400, uuTien = false, tuCount = 0 } = {}) {
  const p = page(ten); const tin = new Map(); let count = tuCount, meta = null, het = false, soTrang = 0, chamCu = false;
  while (soTrang < toiDaTrang) {
    const b = await trang(p, conv, count, uuTien); soTrang++;
    if (!meta) meta = chuanMeta(b);
    const arr = (Array.isArray(b?.messages) ? b.messages : []).filter((m) => m?.id);
    let cham = false, them = 0;
    for (const m of arr) {
      const id = String(m.id);
      if (daCo.has(id)) { cham = true; continue; }
      if (!tin.has(id)) { tin.set(id, chuanTin(m, p.id)); them++; }
    }
    count += arr.length;
    if (arr.length < 25 || (!them && !cham)) { het = true; chamCu = chamCu || cham; break; } // trang cuối ⇒ đã tới tin đầu tiên
    if (cham) { chamCu = true; break; }
  }
  return { tin: [...tin.values()], meta, het, cham: chamCu, soTrang, count };
}
