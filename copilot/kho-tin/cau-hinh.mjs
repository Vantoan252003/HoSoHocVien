// KHO TIN CHUNG (13/12/2026, ban Kho tin chung): cấu hình dùng chung — chỗ để kho, chìa Pancake, máy nào đang chạy.
// Mã ở copilot/kho-tin/ (lên git). DỮ LIỆU ở copilot/data-private/kho-tin/ (git bỏ qua) — KHÔNG BAO GIỜ đưa dữ liệu lên git.
// Chìa khoá đọc từ bi-mat.local.env của từng máy; không in, không chép qua iCloud.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const MA_DIR = path.dirname(fileURLToPath(import.meta.url));          // .../copilot/kho-tin
const COPILOT = path.resolve(MA_DIR, "..");                                   // .../copilot

/** Thư mục dữ liệu kho. Đè bằng KHO_TIN_DIR (bài kiểm dùng thư mục tạm). */
export const khoDir = () => process.env.KHO_TIN_DIR || path.join(COPILOT, "data-private", "kho-tin");

/** Cổng iCloud chung của hai máy. Đè bằng KHO_TIN_NOI. */
export const noiDir = () => process.env.KHO_TIN_NOI
  || path.join(os.homedir(), "Library", "Mobile Documents", "com~apple~CloudDocs", "doi-may", "kho-tin");

// ---------- chìa khoá (chỉ đọc file, không in) ----------
const CHO_BI_MAT = () => [
  process.env.KHO_TIN_BI_MAT,
  path.join(COPILOT, "bi-mat.local.env"),
  path.join(COPILOT, "..", "bi-mat.local.env"),
  path.join(COPILOT, "..", "van-hanh", "bi-mat.local.env"),                 // M3: kho HoSoHocVien
  path.join(os.homedir(), "Documents", "VIBECODE TEAM SB", "bi-mat.local.env"), // M1: bản gốc
].filter(Boolean);

let _env = null;
export function docBiMat() {
  if (_env) return _env;
  const f = process.env.KHO_TIN_KHONG_BI_MAT === "1" ? null : CHO_BI_MAT().find((p) => fs.existsSync(p)); // bài kiểm: không đụng chìa thật
  const env = {};
  if (f) for (const dong of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = dong.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (!m) continue;
    env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  for (const k of Object.keys(process.env)) if (k.startsWith("PANCAKE_PAGE_")) env[k] = process.env[k];
  return (_env = env);
}

/** Ba nơi đọc trên Pancake. Khoá ngắn (lon/nho/zalo) dùng làm tên thư mục trong kho. */
export const PAGE = ["lon", "nho", "zalo"];
export function page(ten) {
  const e = docBiMat(), K = { lon: "LON", nho: "NHO", zalo: "ZALO" }[ten];
  if (!K) throw new Error(`page lạ: ${ten}`);
  const id = e[`PANCAKE_PAGE_${K}_ID`], token = e[`PANCAKE_PAGE_${K}_TOKEN`];
  if (!id || !token) throw new Error(`Thiếu mã page ${ten} trong bi-mat.local.env`);
  return { ten, id: String(id), token: String(token) };
}
/** Biết mã hội thoại ⇒ page nào (mã hội thoại Pancake bắt đầu bằng mã page + "_"). */
export function pageCuaHoiThoai(conv) {
  for (const t of PAGE) { try { if (String(conv).startsWith(page(t).id + "_")) return t; } catch { /* page chưa có chìa */ } }
  return null;
}

// ---------- máy ----------
export const M1_UUID = "F58D9BEA-72ED-5148-9A32-08910DDA6C2D"; // MacBook Pro M1 2020 (giống chi-may-chu.sh)
let _may = null;
/** "M1" (máy cũ ở nhà, 24/7) hoặc "M3" (máy làm việc). Đè bằng KHO_TIN_MAY (bài kiểm). */
export function mayNay() {
  if (process.env.KHO_TIN_MAY) return process.env.KHO_TIN_MAY;
  if (_may) return _may;
  try {
    const out = execFileSync("/usr/sbin/ioreg", ["-rd1", "-c", "IOPlatformExpertDevice"], { encoding: "utf8" });
    _may = (out.match(/"IOPlatformUUID"\s*=\s*"([^"]+)"/) || [])[1] === M1_UUID ? "M1" : "M3";
  } catch { _may = "M3"; }
  return _may;
}

// ---------- giới hạn gọi Pancake ----------
// Pancake cho tối đa ~5 lượt/giây mỗi page; các việc cũ trên M3 còn gọi song song ⇒ kho tin đi chậm, chừa chỗ.
export const NHIP = {
  cachMs: Number(process.env.KHO_TIN_CACH_MS || 700),           // ≥0,7 giây giữa hai lượt gọi (≈1,4 lượt/giây)
  tranGio: Number(process.env.KHO_TIN_TRAN_GIO || 3000),        // trần lượt gọi mỗi giờ (cả máy, mọi lệnh kho tin)
  tranGioNgay: Number(process.env.KHO_TIN_TRAN_GIO_NGAY || 1200), // ban ngày 07–23h: đọc lần đầu nhường cho việc khác
};

// ---------- tiện ích ----------
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const gioVN = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).getUTCHours();
export const tem = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
export function docJSON(p, mac = null) { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return mac; } }
export function ghiJSON(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tam = `${p}.${process.pid}.kt-tam`;
  fs.writeFileSync(tam, JSON.stringify(obj)); fs.renameSync(tam, p);
}
