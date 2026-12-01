// Bước sau khi đã có quét Pancake + dữ liệu ngân hàng: đối chiếu → Excel (.xlsx lưu) + .xls (gửi Zalo) + chữ tin nhắn.
// Dùng: node lam-bao-cao.mjs <dd-mm-yyyy>
//   cần sẵn: data-private/xuat-hoa-don/<ngay>.json (quet-ck.mjs) và data-private/xuat-hoa-don/ngan-hang-<ngay>.json
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { kiemGiuCho, aiTuThamSo } from "./giu-cho.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), DATA = join(HERE, "..", "..", "data-private", "xuat-hoa-don");
const RA = join(HERE, "..", "..", "..", "XUAT HOA DON"); mkdirSync(RA, { recursive: true });
const ngay = process.argv[2]; if (!/^\d{2}-\d{2}-\d{4}$/.test(ngay || "")) { console.error("Cần ngày dạng dd-mm-yyyy"); process.exit(1); }
// 30/11: khoá "ai đang làm báo cáo" (giu-cho.mjs). --ai <ten> (lich-17h | phien-chat) để giữ khoá; không ghi --ai (bản tạm 13h/16h) thì
// chỉ chạy được khi không ai giữ khoá. Người khác đang giữ ⇒ DỪNG, không ghi đè file của họ.
const gc = kiemGiuCho(ngay, aiTuThamSo(process.argv));
if (!gc.ok) { console.log(`DỪNG: ${gc.lyDo}. Không dựng lại báo cáo (tránh ghi đè bản người kia đang sửa).`); process.exit(2); }
const f = { quet: join(DATA, `${ngay}.json`), nh: join(DATA, `ngan-hang-${ngay}.json`), chot: join(DATA, `${ngay}-chot.json`), tin: join(DATA, `${ngay}-tin.txt`),
  xlsx: join(RA, `BAO CAO XUAT HOA DON ${ngay}.xlsx`), xls: join(DATA, `BAO CAO XUAT HOA DON ${ngay}.xls`) };
for (const k of ["quet", "nh"]) if (!existsSync(f[k])) { console.error(`Thiếu file ${f[k]}`); process.exit(1); }
const py = { env: { ...process.env, PYTHONPATH: join(HERE, "py") }, stdio: "inherit" };
// 26/11 (Thầy dặn): đọc group kế toán trước để nhận ra khoản OFFLINE (biên lai bên offline gửi group) — lỗi đọc group không chặn báo cáo
try { execFileSync(process.execPath, [join(HERE, "doc-nhom.mjs"), ngay], { stdio: "inherit", timeout: 180000 }); } catch (e) { console.log("LỖI ĐỌC GROUP KẾ TOÁN (vẫn làm báo cáo, khoản offline có thể bị đỏ):", String(e.message).slice(0, 200)); }
execFileSync(process.execPath, [join(HERE, "doi-chieu.mjs"), f.quet, f.nh, f.chot, f.tin], { stdio: "inherit" });
execFileSync("python3", [join(HERE, "lam-excel.py"), f.chot, f.xlsx], py);
execFileSync("python3", [join(HERE, "doi-xls.py"), f.xlsx, f.xls], py);
const q = JSON.parse(readFileSync(f.quet, "utf8"));
const loi = q.kenh.filter((k) => k.loi).map((k) => `${k.ten}: ${k.loi}`);
console.log(JSON.stringify({ ...f, loiKenh: loi }, null, 1));
