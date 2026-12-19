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

// ---- Hỏi trạng thái TRƯỚC khi Trợ lý mở (19/12) ----------------------------------------------------------------------
// Thầy 19/12: "vá luôn đi. Sao ko tìm cách nào gọn để xác định một hội thoại chưa đọc nhỉ". Chỗ hở: Trợ lý mở hội thoại
// bằng cách tải lại trang (?c_id=), dòng không có ở cột trái nên tiện ích không đọc được dấu chưa đọc trước khi Pancake xoá.
// Cách gọn, CHỈ ĐỌC, thường 2 lượt: 30 tin mới nhất ⇒ giờ tin cuối T; danh sách hội thoại tính lùi từ T + 2 phút ⇒ trường
// seen của hội thoại (seen=false = chưa đọc). Đo thật 19/12 trên 2 hội thoại thử đang chưa đọc (Page nhỏ, Page lớn): đọc tin
// rồi đọc danh sách, cả hai VẪN chưa đọc ⇒ hai phép đọc này không làm Pancake tính đã xem. Giờ tin cuối trùng updated_at.
// Trần: tối đa 3 lượt Pancake một lần tra, chờ tối đa 3 giây; nhớ kết quả 15 giây mỗi hội thoại; mỗi người 20 lần tra/phút.
// Không biết (lỗi, quá giờ, không thấy, quá trần) ⇒ null: tiện ích làm như cũ.
const NHO_MS = 15e3, TRAN_PHUT = 20, TRA_HAN_MS = 3e3;
const daTra = new Map(); // conv -> { luc, chuaDoc }
const luotNguoi = new Map(); // mã người -> [mốc ms trong 1 phút qua]
const giay = (s) => Math.floor(Date.parse(String(s || "").replace(/(\.\d+)?$/, "Z")) / 1000);

async function docJson(url, het) {
  const con = het - Date.now();
  if (con <= 0) throw new Error("quá giờ");
  const cho = last + GAP_MS - Date.now(); if (cho > 0) await ngu(cho); last = Date.now();
  const f = globalThis.__PANCAKE_FETCH || fetch;
  const r = await f(url, { method: "GET", headers: { accept: "application/json" }, signal: AbortSignal.timeout(Math.max(200, het - Date.now())) });
  const b = await r.json().catch(() => null);
  if (!r.ok || !b || b.success === false) throw new Error("đọc không được");
  return b;
}

/** true = chưa đọc, false = đã đọc, null = không biết. Chỉ GET. */
export async function chuaDocLucNay(conv, aiId = "", hanMs = TRA_HAN_MS) {
  const id = String(conv || "");
  const t = trangChuaDoc(id);
  if (!t) return null;
  const nho = daTra.get(id);
  if (nho && Date.now() - nho.luc < NHO_MS) return nho.chuaDoc;
  const ds = (luotNguoi.get(aiId) || []).filter((x) => Date.now() - x < 60e3);
  if (ds.length >= TRAN_PHUT) return null;
  luotNguoi.set(aiId, [...ds, Date.now()]);
  const pid = String(env[`PANCAKE_PAGE_${t}_ID`] || "").trim(), tk = encodeURIComponent(String(env[`PANCAKE_PAGE_${t}_TOKEN`] || "").trim());
  if (!pid || !tk) return null;
  const het = Date.now() + hanMs;
  const goc = `https://pages.fm/api/public_api`;
  try {
    const tin = await docJson(`${goc}/v1/pages/${encodeURIComponent(pid)}/conversations/${encodeURIComponent(id)}/messages?page_access_token=${tk}`, het);
    const cuoi = Math.max(...(Array.isArray(tin.messages) ? tin.messages : []).map((m) => giay(m?.inserted_at)).filter(Number.isFinite));
    const bay = Math.floor(Date.now() / 1000) + 60;
    // Lượt 2 quanh giờ tin cuối; không thấy thì lượt 3 tính từ bây giờ (updated_at có thể sau tin cuối). Không lật thêm.
    for (const until of [Number.isFinite(cuoi) ? cuoi + 120 : null, bay].filter(Boolean)) {
      const b = await docJson(`${goc}/v2/pages/${encodeURIComponent(pid)}/conversations?fields=id,seen,updated_at&since=${until - 30 * 86400}&until=${until}&page_access_token=${tk}`, het);
      const x = (Array.isArray(b.conversations) ? b.conversations : []).find((c) => c?.id === id);
      if (x && typeof x.seen === "boolean") {
        daTra.set(id, { luc: Date.now(), chuaDoc: !x.seen });
        return !x.seen;
      }
      if (until === bay) break;
    }
    return null;
  } catch { return null; }
}

/** Chỉ cho bài kiểm. */
export function _xoaNhoTra() { daTra.clear(); luotNguoi.clear(); }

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
  if (viec === "trang-thai") {
    // 19/12 (c3): hỏi TRƯỚC khi Trợ lý mở bằng đường tải lại trang. null = không biết (tiện ích làm như cũ).
    const conv = String(b?.conv || "").trim().slice(0, 80);
    if (!batCho(ai) || !trangChuaDoc(conv)) return [200, { chuaDoc: null }];
    return [200, { chuaDoc: await chuaDocLucNay(conv, ai.id) }];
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
