// 28/11: pilot cấp / gỡ quyền XEM video khoá học trên Drive. Máy chủ ký lệnh (HMAC) rồi gọi Apps Script "quyen-video"
// chạy bằng tài khoản Thầy Minh (copilot/apps-script/quyen-video/ma.js). Apps Script tự chặn Gmail ngoài danh sách thử.
// Nhật ký đầy đủ (có Gmail) chỉ ghi vào data-private/quyen-video/nhat-ky.jsonl; log Terminal chỉ ghi số đếm.
import crypto from "node:crypto";
import { readFileSync, existsSync, mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const TM = join(dirname(fileURLToPath(import.meta.url)), "..", "data-private", "quyen-video");
mkdirSync(TM, { recursive: true });
const F_KHOA = join(TM, "khoa.txt"), F_DIA_CHI = join(TM, "dia-chi.txt"), F_NK = join(TM, "nhat-ky.jsonl");
if (!existsSync(F_KHOA)) writeFileSync(F_KHOA, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });

const HANH = new Set(["xem", "cap", "go", "doiGmail"]);
export async function quyenVideo(d, log) {
  if (!HANH.has(d?.hanh)) return { loi: "Lệnh lạ." };
  if (!existsSync(F_DIA_CHI)) return { loi: "Chưa nối Drive: chưa đưa Apps Script quyền video lên (thiếu dia-chi.txt)." };
  const khoa = readFileSync(F_KHOA, "utf8").trim(), url = readFileSync(F_DIA_CHI, "utf8").trim();
  const lenh = { hanh: d.hanh, gmail: d.gmail, cu: d.cu, moi: d.moi, thuMuc: d.thuMuc, thu: d.thu !== false, luc: Date.now() };
  const than = JSON.stringify(lenh), ky = crypto.createHmac("sha256", khoa).update(than).digest("hex");
  let kq;
  try {
    const ctl = new AbortController(), hen = setTimeout(() => ctl.abort(), 170e3);
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ than, ky }), redirect: "follow", signal: ctl.signal });
    clearTimeout(hen);
    kq = await r.json().catch(() => ({ loi: "Apps Script trả dữ liệu lạ (có thể chưa cấp quyền Drive cho script)." }));
  } catch (e) { kq = { loi: e?.name === "AbortError" ? "Drive chờ quá lâu, thử lại." : "Không gọi được Apps Script quyền video." }; }
  const dem = (k) => (kq[k] || []).length;
  appendFileSync(F_NK, JSON.stringify({ luc: new Date().toISOString(), ai: String(d.ai || "?").slice(0, 40), ...lenh, kq }) + "\n");
  log(`quyền video (${String(d.ai || "?").slice(0, 40)}): ${d.hanh}${lenh.thu ? " · xem trước" : " · THẬT"} · ${kq.loi ? "lỗi" : `cấp ${dem("daCap") || dem("seCap")}, gỡ ${dem("daGo") || dem("seGo")}, có ${dem("thuMuc")}`}`);
  return kq;
}
