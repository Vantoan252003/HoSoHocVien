// 03/12/2026 (anh Dũng duyệt tải clip về máy, DL-049): tải TỪNG clip Gallery về máy, đọc phụ đề gắn sẵn trong hình bằng OCR của máy, rồi XOÁ clip.
// Chạy từ thư mục copilot (cần gallery.json, xem lay-gallery.mjs):
//   node scripts/gallery/doc-clip.mjs <đường dẫn file chạy doc-phu-de> [số dòng sheet, cách nhau dấu phẩy]
// Mỗi clip một thư mục tạm riêng data-private/gallery/tam/<mã>/ ; lời đọc được ghi vào data-private/gallery/loi-thoai/<dòng>.txt.
// Không gửi clip hay lời thoại đi đâu. Clip đã có file lời thoại thì bỏ qua (chạy lại được).
import { readFileSync, existsSync, mkdirSync, rmSync, statSync, appendFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const R = fileURLToPath(new URL("../../", import.meta.url)).replace(/\/$/, "");
const [may, chiDong] = process.argv.slice(2);
if (!may || !existsSync(may)) { console.error("Thiếu file chạy doc-phu-de (biên dịch từ scripts/gallery/doc-phu-de.swift)"); process.exit(2); }
const G = join(R, "data-private", "gallery"), RA = join(G, "loi-thoai"), TAM = join(G, "tam"), NK = join(RA, "_tien-do.txt");
mkdirSync(RA, { recursive: true });
const chon = chiDong ? new Set(chiDong.split(",").map(Number)) : null;
const ds = JSON.parse(readFileSync(join(G, "gallery.json"), "utf8")).clip.filter((c) => c.id && (!chon || chon.has(c.dong)));
const ghi = (s) => { const d = `${new Date().toLocaleTimeString("vi-VN", { hour12: false })} ${s}`; console.log(d); appendFileSync(NK, d + "\n"); };
ghi(`BẮT ĐẦU: ${ds.length} clip`);
let xong = 0, loi = 0;
for (const c of ds) {
  const ra = join(RA, `${c.dong}.txt`);
  if (existsSync(ra)) { xong++; continue; }
  const dir = join(TAM, c.id), f = join(dir, "clip.mov");
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const t0 = Date.now();
  const tai = spawnSync("curl", ["-sL", "--fail", "--max-time", "2400", "-o", f, `https://drive.usercontent.google.com/download?id=${c.id}&export=download&confirm=t`], { stdio: "ignore" });
  const mb = existsSync(f) ? Math.round(statSync(f).size / 1048576) : 0;
  if (tai.status !== 0 || mb < 1) { loi++; ghi(`dòng ${c.dong}: TẢI LỖI (curl ${tai.status}, ${mb}MB)`); rmSync(dir, { recursive: true, force: true }); continue; }
  const t1 = Date.now();
  const doc = spawnSync(may, [f, ra], { encoding: "utf8" });
  rmSync(dir, { recursive: true, force: true }); // xoá clip ngay sau khi đọc
  if (doc.status !== 0 || !existsSync(ra)) { loi++; ghi(`dòng ${c.dong}: ĐỌC LỖI (${String(doc.stderr || "").trim().slice(0, 120)})`); continue; }
  xong++;
  ghi(`dòng ${c.dong}: ${mb}MB tải ${Math.round((t1 - t0) / 1000)}s, đọc ${Math.round((Date.now() - t1) / 1000)}s · ${String(doc.stdout || "").trim().replace(/^# /, "")}`);
}
rmSync(TAM, { recursive: true, force: true });
ghi(`XONG: ${xong}/${ds.length} clip có lời thoại, ${loi} lỗi`);
writeFileSync(join(RA, "_xong.txt"), `${xong}/${ds.length} · ${loi} lỗi\n`);
