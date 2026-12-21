// 28/11: đăng nhập khung Trợ lý bằng mã 6 số. 14/12 thầy "Dùng chung mã": cùng mã với web Hồ sơ và Đăng ký ca.
// Máy chủ này KHÔNG giữ mã nào. Người dùng gõ mã ⇒ hỏi app Hồ sơ đó là ai (khoá chung của hai máy chủ, không cấp phiên app).
// Phiên = mã nhân sự + chữ ký HMAC (khoá ở data-private). Người được cấp mã mới hoặc nghỉ làm thì phiên cũ tự hết.
// App Hồ sơ tắt: ai đang đăng nhập vẫn dùng tiếp theo danh sách gần nhất; đăng nhập mới thì phải chờ. Không log mã.
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import { env } from "../lib/ai.mjs";

const duong = (f) => fileURLToPath(new URL("../data-private/tro-ly/" + f, import.meta.url));
const F_KHOA = duong("khoa-phien.txt"), F_KHOA_APP = duong("khoa-ho-so-app.txt"), F_NS = duong("nhan-su.json");
const APP = () => (globalThis.__HO_SO_APP || env.HO_SO_APP_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const goiFetch = (...a) => (globalThis.__APP_FETCH || fetch)(...a); // bài kiểm thay bằng app giả
const VAI = { gv: "GV", ql: "Quản lý", cskh: "CSKH", sales: "Sales" };
const NHOM_VAI = [["gv", "GV"], ["cskh", "CSKH"], ["sales", "Sales"], ["ql", "Quản lý"]];
const LOI_TAT = "Web Hồ sơ chưa chạy nên chưa kiểm được mã. Thử lại sau ít phút."; // có chữ "chưa chạy": tiện ích giữ phiên đã lưu

const khoa = (() => {
  if (!existsSync(F_KHOA)) { mkdirSync(path.dirname(F_KHOA), { recursive: true }); writeFileSync(F_KHOA, crypto.randomBytes(32).toString("hex"), { mode: 0o600 }); }
  return readFileSync(F_KHOA, "utf8").trim();
})();
const ky = (id, dau) => crypto.createHmac("sha256", khoa).update(id + ":" + dau).digest("hex").slice(0, 32);
const nguoi = (p) => ({ ten: p.ten, id: p.id, vai: p.vai, tenVai: VAI[p.vai] || p.vai });
const hopLe = (p) => p && typeof p.id === "string" && typeof p.ten === "string" && typeof p.dau === "string" && p.dau.length >= 16 && VAI[p.vai];

/** Hỏi app Hồ sơ. Trả { st, b }; app tắt ⇒ null. */
async function hoi(duongDan, init = {}) {
  let k = ""; try { k = readFileSync(F_KHOA_APP, "utf8").trim(); } catch {}
  try {
    const r = await goiFetch(APP() + duongDan, { ...init, headers: { "content-type": "application/json", "x-tro-ly-khoa": k }, signal: AbortSignal.timeout(8e3) });
    return { st: r.status, b: await r.json().catch(() => ({})) };
  } catch { return null; }
}

export async function dangNhap(ma) {
  ma = String(ma || "").replace(/\D/g, "");
  if (ma.length !== 6) return { loi: "Mã gồm 6 số." };
  const r = await hoi("/api/auth/tro-ly/ma", { method: "POST", body: JSON.stringify({ code: ma }) });
  if (!r) return { loi: LOI_TAT };
  if (r.st !== 200 || !hopLe(r.b)) return { loi: [401, 403, 423].includes(r.st) && typeof r.b.detail === "string" ? r.b.detail : LOI_TAT };
  return { ...nguoi(r.b), phien: r.b.id + "." + ky(r.b.id, r.b.dau) };
}

/** Danh sách người đang làm: hỏi app, app tắt thì dùng bản gần nhất đã lưu. Không có gì ⇒ null. */
async function dsNhanSu() {
  const r = await hoi("/api/auth/tro-ly/nhan-su");
  if (r?.st === 200 && Array.isArray(r.b.ds)) {
    const ds = r.b.ds.filter(hopLe), chu = JSON.stringify({ ds });
    let cu = ""; try { cu = readFileSync(F_NS, "utf8"); } catch {}
    if (cu !== chu) { const tam = `${F_NS}.${crypto.randomUUID()}.tam`; writeFileSync(tam, chu, { mode: 0o600 }); renameSync(tam, F_NS); }
    return ds;
  }
  try { return JSON.parse(readFileSync(F_NS, "utf8")).ds.filter(hopLe); } catch { return null; }
}

/** 15/12 (checklist): mọi người đang làm, và ai đang trực giờ này theo web Đăng ký ca. */
export const nhanSu = async () => ((await dsNhanSu()) || []).map(nguoi);
export async function caTruc() { const r = await hoi("/api/tro-ly/ca-truc"); if (r?.st !== 200) throw new Error("chưa hỏi được lịch trực"); return r.b; }
/** 16/12 thầy: GV vào sớm hơn 45 phút bấm "Gửi Quản lý duyệt" ⇒ một yêu cầu thêm giờ trong luồng "Yêu cầu đổi giờ" của web Đăng ký ca.
 *  Web chưa có cửa này (404) thì báo rõ, không giả là đã gửi. */
export async function xinThemGio({ sid, tu, den, ly }) {
  const r = await hoi("/api/tro-ly/xin-them-gio", { method: "POST", body: JSON.stringify({ sid, tu, den, ly }) });
  if (!r) return { loi: "Web Hồ sơ chưa chạy. Thử lại sau ít phút." };
  if (r.st === 404) return { loi: "Web Đăng ký ca chưa nhận yêu cầu thêm giờ từ Trợ lý" };
  if (r.st !== 200) return { loi: r.b?.detail || "Chưa gửi được yêu cầu lên web Đăng ký ca" };
  return { ok: true, tu: r.b.tu, den: r.b.den };
}
/** 19/12 Q12 (thầy: "bot sẽ khai tử"): Checklist báo web Đăng ký ca các bài đã trả về khi GV hết ca (kể cả đổi giờ, nghỉ sớm)
 *  và ai nhận lại. Web chỉ hiện. ds: [{ ma, gv, hv, cid, page, lyDo, giaoLuc, traLuc, giaoLai?, giaoLaiLuc? }]. */
export async function traVe(ds) {
  const r = await hoi("/api/tro-ly/tra-ve", { method: "POST", body: JSON.stringify({ ds }) });
  if (!r) return { loi: "web Hồ sơ chưa chạy" };
  if (r.st === 404) return { loi: "web chưa có cửa nhận bài trả về" };
  // 401/403 (khoá) là lỗi cả cửa; lỗi khác (422, 500…) có thể do một dòng: Checklist chia lô ra tìm dòng hỏng (Uỷ ban lượt 37).
  if (r.st !== 200) return { loi: String(r.b?.detail || "web trả lỗi " + r.st).slice(0, 120), dong: r.st !== 401 && r.st !== 403 };
  return { ok: true, nhan: r.b?.nhan || 0, khongRo: r.b?.khongRo || [] };
}
/** Kết quả yêu cầu thêm giờ: { yc } còn chờ; { kq: { tt: "ok" | "no", ai, ly } } đã duyệt / từ chối. */
export async function ketQuaGio(sid) {
  const r = await hoi(`/api/tro-ly/them-gio?sid=${encodeURIComponent(sid)}`);
  return r?.st === 200 ? r.b : null;
}

/** Người đang giữ phiên, hoặc null. `doDuoc` = false khi không hỏi được ai (app tắt, chưa có bản lưu). */
export async function kiemPhien(phien) {
  const [id, chu] = String(phien || "").split(".");
  if (!id || !chu) return { ai: null, doDuoc: true };
  const ds = await dsNhanSu();
  if (!ds) return { ai: null, doDuoc: false };
  const p = ds.find((x) => x.id === id);
  if (!p) return { ai: null, doDuoc: true };
  const a = Buffer.from(chu), b = Buffer.from(ky(id, p.dau));
  return { ai: a.length === b.length && crypto.timingSafeEqual(a, b) ? nguoi(p) : null, doDuoc: true };
}
export const phienCua = async (phien) => (await kiemPhien(phien)).ai;
/** Cho /api/toi: người, hoặc câu báo lỗi (app tắt thì tiện ích giữ phiên, thử lại sau). */
export async function toi(phien) {
  const { ai, doDuoc } = await kiemPhien(phien);
  return ai || { loi: doDuoc ? "Phiên đăng nhập đã hết, nhập lại mã." : LOI_TAT };
}

/** Ô "Bản thử: mã của từng người" ở màn đăng nhập. Mã lấy từ app Hồ sơ, chỉ khi ở đó bật HIEN_MA_THU; tắt ⇒ ô này trống. */
export async function maThu() {
  const r = await hoi("/api/auth/ma-thu"), ds = r?.st === 200 && Array.isArray(r.b.ds) ? r.b.ds : [];
  return NHOM_VAI.map(([v, ten]) => ({ ten, ds: ds.filter((p) => p.vai === v).map((p) => ({ ten: p.ten, ma: p.ma })) })).filter((n) => n.ds.length);
}
