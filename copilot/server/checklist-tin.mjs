// 15/12 thầy chốt nút Request Check trình độ ở Page nhỏ và Zalo: "Chắc chắn là có … phân công phải đồng bộ khi hiển thị 2 bên".
// File này cho checklist biết hội thoại thuộc page nào, và đọc 30 tin mới nhất của một hội thoại Page nhỏ / Zalo
// để thấy GV đã trả lời (tự tick). Page lớn vẫn đọc qua pancake.mjs như cũ.
// CHỈ ĐỌC Pancake. Chỉ hội thoại riêng: Zalo cá nhân pzl_u_…; nhóm Zalo (pzl_g_…) và nhóm Messenger không đọc (thầy cấm).
// Không log nội dung, không log khoá.
import { env } from "../lib/ai.mjs";

const TEN = { LON: "Page lớn", NHO: "Page nhỏ", ZALO: "Zalo" };
const id = (t) => String(env[`PANCAKE_PAGE_${t}_ID`] || "").trim();
const GAP_MS = 450; // như pancake.mjs: dưới giới hạn 5 lượt/giây của Pancake
let last = 0;
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));

/** Hội thoại thuộc page nào: "LON" | "NHO" | "ZALO" | null (nhóm, page lạ). */
export function trangCua(conv) {
  const c = String(conv || "");
  for (const t of ["LON", "NHO"]) if (id(t) && /^\d+_\d+$/.test(c) && c.startsWith(id(t) + "_")) return t;
  if (id("ZALO") && /^pzl_u_\d+_\d+$/.test(c)) return "ZALO";
  return null;
}

/** Mã page của Page nhỏ và Zalo, để tiện ích biết GV đang đứng ở page nào (đường dẫn pancake.vn/<mã page>). Không phải khoá. */
export const maCacTrang = () => ({ NHO: id("NHO"), ZALO: id("ZALO") });

/** Đường mở đúng hội thoại trong tab mới. */
export function duongMo(conv) {
  const t = trangCua(conv);
  return t ? `https://pancake.vn/${encodeURIComponent(id(t))}?c_id=${encodeURIComponent(conv)}` : null;
}

/** 30 tin mới nhất của một hội thoại Page nhỏ / Zalo: [{ ms, gv, nguoi, text, kem }]. gv = tin do trang gửi (nhân viên). */
export async function tinTrang(conv, hanMs = 15e3) {
  const t = trangCua(conv);
  if (!t || t === "LON") throw new Error("không phải hội thoại Page nhỏ / Zalo");
  const pid = id(t), tk = String(env[`PANCAKE_PAGE_${t}_TOKEN`] || "").trim();
  if (!tk) throw new Error(`Máy chủ chưa có khoá ${TEN[t]}`);
  const cho = last + GAP_MS - Date.now(); if (cho > 0) await ngu(cho); last = Date.now();
  const f = globalThis.__PANCAKE_FETCH || fetch;
  const r = await f(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(pid)}/conversations/${encodeURIComponent(conv)}/messages?page_access_token=${encodeURIComponent(tk)}`,
    { headers: { accept: "application/json" }, signal: AbortSignal.timeout(hanMs) }).catch(() => ({ ok: false, status: 0, json: async () => null }));
  const b = await r.json().catch(() => null);
  if (!r.ok || !b || b.success === false) throw new Error(r.status ? `Pancake báo lỗi (${r.status})` : "Không gọi được Pancake");
  const tin = (Array.isArray(b.messages) ? b.messages : []).filter((m) => m?.id && !m.is_removed).map((m) => {
    const fr = m.from ?? {}, gv = !!fr.uid || String(fr.id) === pid;
    // 20/12: chữ tin và cờ đính kèm chỉ để xét "nhắn chờ" trong lúc đọc, checklist không lưu chữ.
    const text = String(m.original_message ?? m.message ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600);
    return { ms: Date.parse(String(m.inserted_at).replace(/(\.\d+)?$/, "Z")), gv, nguoi: gv ? fr.admin_name || TEN[t] : "HV", text, kem: (m.attachments ?? []).length > 0 };
  });
  // 16/12 thầy: Check trình độ ở Page nhỏ / Zalo có thể ghi kết quả vào Ghi chú Pancake cho Sales mà không nhắn thẳng khách.
  const ghiChu = (Array.isArray(b.notes) ? b.notes : []).filter((n) => n && !n.removed_at && n.message).map((n) => {
    const x = Number(n.created_at);
    return { ms: x > 1e12 ? x : x * 1000, gv: true, nguoi: n.created_by?.fb_name || TEN[t], loai: "ghi-chu" };
  });
  return [...tin, ...ghiChu].filter((m) => Number.isFinite(m.ms) && m.ms > 0).sort((a, c) => a.ms - c.ms);
}
