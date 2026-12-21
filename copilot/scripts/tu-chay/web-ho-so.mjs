// Phục vụ thư mục web Hồ sơ / Đăng ký ca tại http://127.0.0.1:8765 (thay cho "python3 -m http.server" bật tay).
// Chỉ đọc file trong data-private/ho-so-hoc-vien, chỉ nghe trên máy này (127.0.0.1). Không ghi gì, không gọi ra ngoài.
// 02/12/2026 thầy duyệt "cho tự chạy cùng máy Mac": chạy bằng launchd (com.kimlanmusic.web-ho-so), xem tu-chay.sh.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const GOC = fileURLToPath(new URL("../../data-private/ho-so-hoc-vien/", import.meta.url));
const CONG = Number(process.env.CONG_WEB || 8765);
const KIEU = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".pdf": "application/pdf", ".txt": "text/plain; charset=utf-8", ".csv": "text/csv; charset=utf-8", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".woff2": "font/woff2" };
const gio = () => new Date().toLocaleTimeString("vi-VN", { hour12: false });

http.createServer((req, res) => {
  const tra = (ma, chu) => { res.writeHead(ma, { "Content-Type": "text/plain; charset=utf-8" }); res.end(chu); };
  if (req.method !== "GET" && req.method !== "HEAD") return tra(405, "Chỉ đọc");
  let p; try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { return tra(400, "Đường dẫn hỏng"); }
  const f = path.join(GOC, path.normalize(p));
  if (f !== GOC.replace(/\/$/, "") && !f.startsWith(GOC)) return tra(403, "Ngoài thư mục web");
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) return tra(404, "Không có file này");
    res.writeHead(200, { "Content-Type": KIEU[path.extname(f).toLowerCase()] || "application/octet-stream", "Content-Length": st.size, "Last-Modified": st.mtime.toUTCString(), "Cache-Control": "no-cache" });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(f).on("error", () => res.destroy()).pipe(res);
  });
}).on("error", (e) => { console.log(`[${gio()}] web Hồ sơ không mở được cổng ${CONG}: ${e.code || e.message}`); process.exit(1); })
  .listen(CONG, "127.0.0.1", () => console.log(`[${gio()}] web Hồ sơ đang chạy tại http://127.0.0.1:${CONG} (chỉ đọc thư mục ho-so-hoc-vien)`));
