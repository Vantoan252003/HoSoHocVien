// 18/12 thầy: "tính năng đánh dấu chưa đọc một hội thoại bất kỳ khi GV bấm vào, miễn là hội thoại đó là hội thoại chưa đọc,
// nếu vào một hội thoại đã đọc thì việc này ko xảy ra. Nhằm tránh rủi ro trôi khi tool giờ đẩy tự động qua một hội thoại khác
// quá dễ." · "sao ko làm lớp 2 xong là ok rồi?" · "tôi nhắc lại là cái này áp dụng với ai xài tool, chứ ko chỉ GV".
// Lớp 2: tiện ích nhớ hội thoại lúc mở đang chưa đọc; rời đi mà chưa xử lý thì nhờ máy chủ đánh dấu lại "chưa đọc".
// Máy chủ chỉ gọi đúng một cửa của Pancake: POST public_api/v1/pages/{page}/conversations/{id}/unread
// (OpenAPI chính thức developer.pancake.biz). KHÔNG đổi gì khác: không tag, không ghi chú, không gửi tin.
// Công tắc: data-private/chua-doc/che-do.json { "bat": true, "chiNguoi": ["mã nhân viên", ...] }.
//   Không có file, hoặc "bat" khác true ⇒ TẮT với mọi người. Có "chiNguoi" ⇒ chỉ những người đó (để thử thật trên máy thầy).
// Phạm vi: hội thoại riêng của 3 page (Page lớn, Page nhỏ, Zalo cá nhân pzl_u_) VÀ nhóm Zalo (pzl_g_).
//   Nhóm Zalo: thầy 18/12 "áp dụng full nhé" rồi "chỉ nhóm Zalo thôi. Ko áp dụng với cmt".
//   KHÔNG áp dụng: bình luận bài viết, nhóm Messenger, mọi loại khác (giữ như cũ, có bài kiểm chặn).
//   trangCua dùng chung (Checklist) KHÔNG đổi: Checklist vẫn không đọc nhóm. Ở đây dùng trangChuaDoc riêng.
// Nhật ký: data-private/chua-doc/nhat-ky.jsonl (lúc, ai, hội thoại, đạt hay lỗi). Không log khoá, không log nội dung tin.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";
import { tinTrang, trangCua } from "./checklist-tin.mjs";

const F_CHE = fileURLToPath(new URL("../data-private/chua-doc/che-do.json", import.meta.url));
const F_LOG = fileURLToPath(new URL("../data-private/chua-doc/nhat-ky.jsonl", import.meta.url));
const TEN = { LON: "Page lớn", NHO: "Page nhỏ", ZALO: "Zalo" };
const GAP_MS = 250; // dưới giới hạn 5 lượt/giây của Pancake
let last = 0;
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));

function docCheDo() {
  try { return JSON.parse(fs.readFileSync(F_CHE, "utf8")) || {}; } catch { return {}; }
}

/** Người này có dùng tính năng không. Mặc định TẮT. */
export function batCho(ai) {
  if (!ai?.id) return false;
  const c = docCheDo();
  if (c.bat !== true) return false;
  return !Array.isArray(c.chiNguoi) || c.chiNguoi.map(String).includes(String(ai.id));
}

function ghiLog(dong) {
  try {
    fs.mkdirSync(fileURLToPath(new URL("../data-private/chua-doc/", import.meta.url)), { recursive: true });
    fs.appendFileSync(F_LOG, JSON.stringify(dong) + "\n");
  } catch {}
}

const NHOM_ZALO = /^pzl_g_\d+_\d+$/;

/** Page của hội thoại cho tính năng này: như trangCua, thêm nhóm Zalo. null = không áp dụng (bình luận, nhóm Messenger, lạ). */
export function trangChuaDoc(conv) {
  const t = trangCua(conv);
  if (t) return t;
  return String(env.PANCAKE_PAGE_ZALO_ID || "").trim() && NHOM_ZALO.test(String(conv || "")) ? "ZALO" : null;
}

/** Gọi cửa unread của Pancake cho một hội thoại. Trả { ok } hoặc { loi }. */
export async function danhDauChuaDoc(conv, hanMs = 15e3) {
  const t = trangChuaDoc(conv);
  if (!t) return { loi: "Hội thoại không thuộc page nào máy chủ có khoá" };
  const pid = String(env[`PANCAKE_PAGE_${t}_ID`] || "").trim(), tk = String(env[`PANCAKE_PAGE_${t}_TOKEN`] || "").trim();
  if (!pid || !tk) return { loi: `Máy chủ chưa có khoá ${TEN[t]}` };
  const cho = last + GAP_MS - Date.now(); if (cho > 0) await ngu(cho); last = Date.now();
  const f = globalThis.__PANCAKE_FETCH || fetch;
  const r = await f(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(pid)}/conversations/${encodeURIComponent(conv)}/unread?page_access_token=${encodeURIComponent(tk)}`,
    { method: "POST", headers: { accept: "application/json" }, signal: AbortSignal.timeout(hanMs) }).catch(() => ({ ok: false, status: 0, json: async () => null }));
  const b = await r.json().catch(() => null);
  if (!r.ok || !b || b.success !== true) return { loi: r.status ? `Pancake báo lỗi (${r.status})` : "Không gọi được Pancake" };
  return { ok: true };
}

/** Từ lúc mở (`tuMs`) tới giờ, trang đã gửi tin nào cho khách chưa (người dùng trả lời trên Pancake = đã xử lý, luôn tính).
 *  Đọc không được thì trả null: coi như chưa xử lý, vẫn đánh dấu lại (thà dư một dấu chưa đọc còn hơn để trôi). */
export async function daTraLoiTu(conv, tuMs) {
  if (!Number.isFinite(tuMs)) return null;
  const moc = tuMs - 2000; // Pancake ghi giờ theo giây
  try {
    if (trangCua(conv) === "LON") {
      const { layTinNhan } = await import("./pancake.mjs");
      const { list } = await layTinNhan(conv, 30, 15e3);
      return list.some((m) => m.vai === "gv" && Date.parse(String(m.utc).replace(/(\.\d+)?$/, "Z")) >= moc);
    }
    if (NHOM_ZALO.test(String(conv))) return (await tinNhomZalo(conv)).some((ms) => ms >= moc);
    return (await tinTrang(conv)).some((m) => m.gv && m.loai !== "ghi-chu" && m.ms >= moc); // ghi chú nội bộ không phải tin gửi khách
  } catch { return null; }
}

/** Nhóm Zalo: giờ (ms) các tin do trang gửi (nhân viên), trong 30 tin mới nhất. Chỉ đọc tin, không đọc ghi chú. */
async function tinNhomZalo(conv, hanMs = 15e3) {
  const pid = String(env.PANCAKE_PAGE_ZALO_ID || "").trim(), tk = String(env.PANCAKE_PAGE_ZALO_TOKEN || "").trim();
  if (!pid || !tk) throw new Error("Máy chủ chưa có khoá Zalo");
  const cho = last + GAP_MS - Date.now(); if (cho > 0) await ngu(cho); last = Date.now();
  const f = globalThis.__PANCAKE_FETCH || fetch;
  const r = await f(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(pid)}/conversations/${encodeURIComponent(conv)}/messages?page_access_token=${encodeURIComponent(tk)}`,
    { headers: { accept: "application/json" }, signal: AbortSignal.timeout(hanMs) }).catch(() => ({ ok: false, status: 0, json: async () => null }));
  const b = await r.json().catch(() => null);
  if (!r.ok || !b || b.success === false) throw new Error("đọc tin nhóm không được");
  return (Array.isArray(b.messages) ? b.messages : []).filter((m) => m?.id && !m.is_removed)
    .filter((m) => !!m.from?.uid || String(m.from?.id) === pid)
    .map((m) => Date.parse(String(m.inserted_at).replace(/(\.\d+)?$/, "Z"))).filter(Number.isFinite);
}

/** Lịch sử cho Quản lý: các dòng mới nhất trước. */
export function lichSu(gioiHan = 300) {
  try {
    return fs.readFileSync(F_LOG, "utf8").trim().split("\n").filter(Boolean).slice(-gioiHan).reverse().map((l) => JSON.parse(l));
  } catch { return []; }
}

/** /api/chua-doc/<viec>: "che-do" (tiện ích hỏi có bật không), "danh-dau" (đánh dấu lại chưa đọc),
 *  "de-troi" (nút "Đánh dấu đã đọc": chỉ ghi lịch sử, KHÔNG gọi Pancake), "lich-su" (Quản lý xem). Trả [mã HTTP, thân]. */
export async function xuLyChuaDoc(viec, b, ai) {
  if (!ai) return [401, { loi: "Chưa đăng nhập" }];
  if (viec === "che-do") return [200, { bat: batCho(ai) }];
  if (viec === "lich-su") return ai.vai === "ql" ? [200, { ds: lichSu() }] : [403, { loi: "Chỉ Quản lý xem lịch sử" }];
  if (viec === "da-tra-loi") {
    // Cảnh báo trước khi chuyển (18/12): đã gửi tin cho khách sau lúc mở chưa. null = không biết (tiện ích sẽ hỏi người).
    const conv = String(b?.conv || "").trim().slice(0, 80);
    if (!batCho(ai) || !trangChuaDoc(conv)) return [200, { daTraLoi: null }];
    return [200, { daTraLoi: await daTraLoiTu(conv, Number(b?.tu)) }];
  }
  if (viec === "de-troi") {
    // 18/12 thầy: "thực ra ta chỉ KHÔNG làm gì, chứ ko phải thực sự đánh dấu đã đọc hội thoại đó". Chỉ ghi ai, lúc nào, hội thoại nào.
    const conv = String(b?.conv || "").trim().slice(0, 80);
    if (!conv) return [400, { loi: "Thiếu hội thoại" }];
    ghiLog({ luc: new Date().toISOString(), ai: ai.id, ten: String(ai.ten || "").slice(0, 60), vai: ai.vai, conv, khach: String(b?.khach || "").slice(0, 60), deTroi: true });
    return [200, { ok: true }];
  }
  if (viec !== "danh-dau") return [404, { loi: "Không có việc này" }];
  if (!batCho(ai)) return [403, { loi: "Tính năng đánh dấu chưa đọc đang tắt" }];
  const conv = String(b?.conv || "").trim().slice(0, 80);
  if (!conv) return [400, { loi: "Thiếu hội thoại" }];
  // Loại không áp dụng (bình luận bài viết, nhóm Messenger, page lạ): bỏ qua êm, không gọi Pancake, không hiện dòng đỏ.
  if (!trangChuaDoc(conv)) return [200, { ok: true, boQua: "khong-ap-dung" }];
  const dong = { luc: new Date().toISOString(), ai: ai.id, ten: String(ai.ten || "").slice(0, 60), vai: ai.vai, conv, ly: String(b?.ly || "").slice(0, 20), ...(b?.guiLoi === true ? { guiLoi: true } : {}) };
  // Facebook báo tin không tới (tiện ích thấy): tin trang ghi nhận nhưng khách không nhận ⇒ không tính là đã trả lời.
  if (b?.guiLoi !== true && await daTraLoiTu(conv, Number(b?.tu)) === true) { ghiLog({ ...dong, boQua: "da-tra-loi" }); return [200, { ok: true, boQua: "da-tra-loi" }]; }
  const r = await danhDauChuaDoc(conv);
  ghiLog({ ...dong, ...(r.ok ? { ok: true } : { loi: r.loi }) });
  return r.ok ? [200, { ok: true }] : [502, { loi: r.loi }];
}
