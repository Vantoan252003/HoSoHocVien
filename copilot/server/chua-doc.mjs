// 18/12 thầy: "tính năng đánh dấu chưa đọc một hội thoại bất kỳ khi GV bấm vào, miễn là hội thoại đó là hội thoại chưa đọc,
// nếu vào một hội thoại đã đọc thì việc này ko xảy ra. Nhằm tránh rủi ro trôi khi tool giờ đẩy tự động qua một hội thoại khác
// quá dễ." · "sao ko làm lớp 2 xong là ok rồi?" · "tôi nhắc lại là cái này áp dụng với ai xài tool, chứ ko chỉ GV".
// Lớp 2: tiện ích nhớ hội thoại lúc mở đang chưa đọc; rời đi mà chưa xử lý thì nhờ máy chủ đánh dấu lại "chưa đọc".
// Máy chủ chỉ gọi đúng một cửa của Pancake: POST public_api/v1/pages/{page}/conversations/{id}/unread
// (OpenAPI chính thức developer.pancake.biz). KHÔNG đổi gì khác: không tag, không ghi chú, không gửi tin.
// Công tắc: data-private/chua-doc/che-do.json { "bat": true, "chiNguoi": ["mã nhân viên", ...] }.
//   Không có file, hoặc "bat" khác true ⇒ TẮT với mọi người. Có "chiNguoi" ⇒ chỉ những người đó (để thử thật trên máy thầy).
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

/** Gọi cửa unread của Pancake cho một hội thoại. Trả { ok } hoặc { loi }. */
export async function danhDauChuaDoc(conv, hanMs = 15e3) {
  const t = trangCua(conv);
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
    return (await tinTrang(conv)).some((m) => m.gv && m.loai !== "ghi-chu" && m.ms >= moc); // ghi chú nội bộ không phải tin gửi khách
  } catch { return null; }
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
  const dong = { luc: new Date().toISOString(), ai: ai.id, ten: String(ai.ten || "").slice(0, 60), vai: ai.vai, conv, ly: String(b?.ly || "").slice(0, 20), ...(b?.guiLoi === true ? { guiLoi: true } : {}) };
  // Facebook báo tin không tới (tiện ích thấy): tin trang ghi nhận nhưng khách không nhận ⇒ không tính là đã trả lời.
  if (b?.guiLoi !== true && await daTraLoiTu(conv, Number(b?.tu)) === true) { ghiLog({ ...dong, boQua: "da-tra-loi" }); return [200, { ok: true, boQua: "da-tra-loi" }]; }
  const r = await danhDauChuaDoc(conv);
  ghiLog({ ...dong, ...(r.ok ? { ok: true } : { loi: r.loi }) });
  return r.ok ? [200, { ok: true }] : [502, { loi: r.loi }];
}
