// 13/12/2026: chép XƯNG HÔ từ app Hồ sơ về cho Trợ lý (chỉ đọc), 20 giây một lần. Người đổi trong hồ sơ ⇒ tin kế tiếp theo chữ mới.
// Hỏi GET /api/tro-ly/xung-ho bằng khoá chung của hai máy chủ; KHÔNG mượn phiên đăng nhập của nhân viên nào.
// App tắt hoặc trả lỗi ⇒ giữ nguyên bản chép gần nhất. Không log chữ xưng hô, không log khoá.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";

const P = fileURLToPath(new URL("../data-private/ho-so-hoc-vien/xung-ho.json", import.meta.url));
const P_KHOA = fileURLToPath(new URL("../data-private/tro-ly/khoa-ho-so-app.txt", import.meta.url));
const APP = () => (globalThis.__HO_SO_APP || env.HO_SO_APP_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const goi = (...a) => (globalThis.__APP_FETCH || fetch)(...a); // bài kiểm thay bằng app giả

/** Một lần hỏi. Trả { n, doi } hoặc { loi }. */
export async function chepXungHo() {
  let khoa = ""; try { khoa = fs.readFileSync(P_KHOA, "utf8").trim(); } catch {}
  if (!khoa) return { loi: "chưa có khoá nối app Hồ sơ" };
  let b = null;
  try {
    const r = await goi(APP() + "/api/tro-ly/xung-ho", { headers: { "x-tro-ly-khoa": khoa }, signal: AbortSignal.timeout(10e3) });
    if (!r.ok) return { loi: `app Hồ sơ trả lỗi ${r.status}` };
    b = await r.json();
  } catch { return { loi: "app Hồ sơ chưa chạy" }; }
  if (!b || b.ok !== true || !b.ds || typeof b.ds !== "object" || Array.isArray(b.ds)) return { loi: "app Hồ sơ trả dữ liệu lạ" };
  const ds = Object.fromEntries(Object.entries(b.ds).filter(([, x]) => typeof x === "string" && x.trim()).sort(([x], [y]) => (x < y ? -1 : 1)));
  let cu = null; try { cu = JSON.parse(fs.readFileSync(P, "utf8")).ds; } catch {}
  const n = Object.keys(ds).length;
  if (cu && JSON.stringify(cu) === JSON.stringify(ds)) return { n, doi: false };
  fs.mkdirSync(path.dirname(P), { recursive: true });
  fs.writeFileSync(P + ".tam", JSON.stringify({ luc: Date.now(), ds })); fs.renameSync(P + ".tam", P);
  return { n, doi: true };
}

export function batXungHo(log = () => {}) {
  let loiCu = "";
  const lan = async () => {
    let r; try { r = await chepXungHo(); } catch (e) { r = { loi: String(e?.message || e).slice(0, 80) }; }
    if (r.loi && r.loi !== loiCu) log(`xưng hô từ hồ sơ: ${r.loi}, dùng bản gần nhất`); // mỗi kiểu lỗi chỉ ghi một dòng
    else if (r.doi) log(`xưng hô từ hồ sơ: ${r.n} khoá có chữ đã lưu`);
    loiCu = r.loi || "";
    setTimeout(lan, 20e3).unref?.();
  };
  lan();
}
