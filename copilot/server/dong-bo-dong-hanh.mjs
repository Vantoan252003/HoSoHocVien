// 15/12/2026: chép huy hiệu "★ Đồng Hành" từ app Hồ sơ về cho Trợ lý (chỉ đọc), 5 phút một lần (web cũng đọc lại danh sách 5 phút/lần).
// Hỏi GET /api/tro-ly/dong-hanh bằng khoá chung của hai máy chủ; KHÔNG mượn phiên đăng nhập của nhân viên nào.
// App trả { ok, ds: [mã khoá…] } = mọi khoá của người có huy hiệu (luật ở app, Trợ lý không tính lại). Không có tên, Gmail.
// App tắt, trả lỗi, dữ liệu lạ, hay tụt quá nửa so với bản cũ ⇒ giữ nguyên bản chép gần nhất. Không log mã, không log khoá.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";

const P = fileURLToPath(new URL("../data-private/ho-so-hoc-vien/huy-hieu-dh.json", import.meta.url));
const P_KHOA = fileURLToPath(new URL("../data-private/tro-ly/khoa-ho-so-app.txt", import.meta.url));
const APP = () => (globalThis.__HO_SO_APP || env.HO_SO_APP_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const goi = (...a) => (globalThis.__APP_FETCH || fetch)(...a); // bài kiểm thay bằng app giả
const MA = /^[A-Z]\d{5}( \(\w+\))?$/;

/** Một lần hỏi. Trả { n, doi } hoặc { loi }. */
export async function chepDongHanh() {
  let khoa = ""; try { khoa = fs.readFileSync(P_KHOA, "utf8").trim(); } catch {}
  if (!khoa) return { loi: "chưa có khoá nối app Hồ sơ" };
  let b = null;
  try {
    const r = await goi(APP() + "/api/tro-ly/dong-hanh", { headers: { "x-tro-ly-khoa": khoa }, signal: AbortSignal.timeout(10e3) });
    if (!r.ok) return { loi: r.status === 404 ? "app Hồ sơ chưa có đường huy hiệu" : `app Hồ sơ trả lỗi ${r.status}` };
    b = await r.json();
  } catch { return { loi: "app Hồ sơ chưa chạy" }; }
  if (!b || b.ok !== true || !Array.isArray(b.ds) || !b.ds.every((m) => typeof m === "string" && MA.test(m))) return { loi: "app Hồ sơ trả dữ liệu lạ" };
  const ds = [...new Set(b.ds)].sort();
  let cu = null; try { cu = JSON.parse(fs.readFileSync(P, "utf8")).ds; } catch {}
  const n = ds.length;
  if (Array.isArray(cu) && cu.length > 20 && n < cu.length / 2) return { loi: `app Hồ sơ trả thiếu huy hiệu (${n}/${cu.length} mã)` };
  if (Array.isArray(cu) && JSON.stringify(cu) === JSON.stringify(ds)) return { n, doi: false };
  fs.mkdirSync(path.dirname(P), { recursive: true });
  fs.writeFileSync(P + ".tam", JSON.stringify({ luc: Date.now(), ds })); fs.renameSync(P + ".tam", P);
  return { n, doi: true };
}

export function batDongHanh(log = () => {}) {
  let loiCu = "";
  const lan = async () => {
    let r; try { r = await chepDongHanh(); } catch (e) { r = { loi: String(e?.message || e).slice(0, 80) }; }
    if (r.loi && r.loi !== loiCu) log(`huy hiệu Đồng Hành từ hồ sơ: ${r.loi}, dùng bản gần nhất`); // mỗi kiểu lỗi chỉ ghi một dòng
    else if (r.doi) log(`huy hiệu Đồng Hành từ hồ sơ: ${r.n} mã khoá`);
    loiCu = r.loi || "";
    setTimeout(lan, 5 * 60e3).unref?.();
  };
  lan();
}
