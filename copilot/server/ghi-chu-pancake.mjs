// 13/12/2026 thầy duyệt ("Có, gắn vào"): Sales bấm Chốt, Hồ sơ lưu xong ⇒ MÁY TỰ GHI dòng mã khoá vào ghi chú Pancake, khỏi nhấn Enter.
// Đã thử thật 13/12 trên 1 hội thoại thầy chọn: ghi rồi xoá qua API, ghi chú cũ còn nguyên.
// Phạm vi hẹp: chỉ Page lớn, chỉ THÊM một ghi chú mới (không sửa, không xoá ghi chú nào), dòng phải có mã khoá.
// Ghi chú đã có đúng mã này ⇒ không ghi nữa (bấm 2 lần không ra 2 dòng). Lỗi gì thì tiện ích quay về điền sẵn như cũ.
// 13/12 tối thầy chốt: ghi chú máy ghi CHỈ còn đúng mã khoá ("A09999"). Ai gửi dòng dài (ngày, Grade, tuần…) thì máy vẫn chỉ ghi mã.
// Không log token, không log chữ ghi chú cũ. Nhật ký: data-private/ghi-chu-pancake/nhat-ky.jsonl (ai bấm, hội thoại, mã, kết quả).
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";

const D = new URL("../data-private/ghi-chu-pancake/", import.meta.url);
const P_NK = fileURLToPath(new URL("nhat-ky.jsonl", D));
const MA = /\b[A-Z]\d{5}\b/;
const strip = (s) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ");
const dangGhi = new Set(); // chống bấm trùng cùng lúc trên một hội thoại

function nhatKy(o) {
  try { fs.mkdirSync(D, { recursive: true }); fs.appendFileSync(P_NK, JSON.stringify({ luc: new Date().toISOString(), ...o }) + "\n"); } catch {}
}

async function goi(url, init = {}) {
  const f = globalThis.__PANCAKE_FETCH || fetch; // bài kiểm thay bằng Pancake giả
  const r = await f(url, { ...init, headers: { accept: "application/json", "content-type": "application/json" }, signal: AbortSignal.timeout(25e3) })
    .catch(() => ({ ok: false, status: 0, json: async () => null }));
  const b = await r.json().catch(() => null);
  if (!r.ok || b?.success === false) throw new Error(r.status ? `Pancake báo lỗi (${r.status})` : "Không gọi được Pancake");
  return b;
}

/**
 * @param {{conv:string, dong:string}} b   hội thoại + dòng ghi chú (do web Hồ sơ trả về sau khi lưu)
 * @param {{ten:string,id:string,vai:string}} ai  người đang đăng nhập Trợ lý (đã kiểm phiên ở server.mjs)
 */
export async function ghiChuPancake(b, ai, log = () => {}) {
  const PAGE = env.PANCAKE_PAGE_LON_ID, TK = env.PANCAKE_PAGE_LON_TOKEN;
  const conv = String(b?.conv || ""), dong = String(b?.dong || "").replace(/\s+/g, " ").trim();
  if (!ai || !["sales", "ql"].includes(ai.vai)) return { loi: "Chỉ Sales hoặc Quản lý đã đăng nhập mới được ghi" }; // server.mjs cũng chặn; chặn lại ở đây cho chắc
  if (!PAGE || !TK) return { loi: "Máy chủ chưa có khoá Page lớn" };
  if (!conv.startsWith(PAGE + "_")) return { loi: "Hội thoại không thuộc Page lớn, máy chưa ghi được" };
  if (!dong || dong.length > 200) return { loi: "Dòng ghi chú trống hoặc quá dài" };
  const ma = (dong.match(MA) || [])[0];
  if (!ma) return { loi: "Dòng ghi chú không có mã khoá" };
  if (dangGhi.has(conv)) return { loi: "Đang ghi, chờ một chút" };
  dangGhi.add(conv);
  const tk = `page_access_token=${encodeURIComponent(TK)}`;
  const nk = { ai: ai?.id || "", conv, ma };
  try {
    const doc = await goi(`https://pages.fm/api/public_api/v1/pages/${PAGE}/conversations/${encodeURIComponent(conv)}/messages?${tk}`);
    const kh = Array.isArray(doc?.customers) ? doc.customers : [];
    if (kh.length !== 1 || !kh[0]?.id) { nhatKy({ ...nk, kq: "bo", ly: `${kh.length} khách` }); return { loi: "Không xác định được đúng một khách trong hội thoại" }; }
    const con = (Array.isArray(doc?.notes) ? doc.notes : []).filter((n) => n && !n.removed_at);
    if (con.some((n) => strip(n.message).includes(ma))) { nhatKy({ ...nk, kq: "da-co" }); return { ok: true, daCo: true }; }
    const r = await goi(`https://pages.fm/api/public_api/v1/pages/${PAGE}/page_customers/${encodeURIComponent(kh[0].id)}/notes?${tk}`,
      { method: "POST", body: JSON.stringify({ message: ma }) });
    const noteId = r?.note_id || null;
    nhatKy({ ...nk, kq: "da-ghi", noteId });
    log(`ghi chú Pancake: ${ai?.ten || "?"} ghi mã ${ma}`);
    return { ok: true, noteId };
  } catch (e) {
    nhatKy({ ...nk, kq: "loi", ly: String(e.message).slice(0, 120) });
    return { loi: e.message };
  } finally { dangGhi.delete(conv); }
}
