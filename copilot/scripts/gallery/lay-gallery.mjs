// 03/12/2026 (anh Dũng duyệt, DL-049): lấy sheet GALLERY 2026 (clip sửa lỗi của Thầy Minh) về máy, CHỈ ĐỌC.
// Chạy từ thư mục copilot:  node scripts/gallery/lay-gallery.mjs
// Ghi data-private/gallery/gallery.json (không commit, không đưa đi đâu). Sheet mở theo link nên không cần khoá.
// Link clip là dữ liệu do CODE tra: AI không bao giờ tự gõ link (luật 10 CLAUDE.md).
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { docCSV, dongGallery } from "../../server/gallery.mjs";

const R = fileURLToPath(new URL("../../", import.meta.url)).replace(/\/$/, "");
const SHEET = "1JLSRLhO10IcgPCMGnmFnwuuvfO1ieNhUZ0JR_CkDz8E";
const r = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET}/export?format=csv&gid=0`, { redirect: "follow" });
if (!r.ok) { console.error(`Không lấy được sheet Gallery: HTTP ${r.status}`); process.exit(1); }
const text = await r.text();
if (/^\s*<!doctype html|<html/i.test(text.slice(0, 200))) { console.error("Sheet trả về trang web (có thể đã tắt chia sẻ theo link). Không ghi gì."); process.exit(1); }
const clip = dongGallery(docCSV(text));
const dir = join(R, "data-private", "gallery");
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "gallery.json"), JSON.stringify({ nguon: `https://docs.google.com/spreadsheets/d/${SHEET}`, lay_luc: new Date().toISOString(), clip }, null, 1));
const coLink = clip.filter((c) => c.id).length;
console.log(`Gallery: ${clip.length} dòng có nội dung · ${coLink} dòng có link clip · ${clip.length - coLink} dòng chưa có clip (${clip.filter((c) => !c.id).map((c) => `dòng ${c.dong}`).join(", ") || "không"})`);
console.log(`Phân loại: ${Object.entries(clip.reduce((a, c) => ((a[c.phan_loai || "(trống)"] = (a[c.phan_loai || "(trống)"] || 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
