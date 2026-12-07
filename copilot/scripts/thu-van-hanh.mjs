// Chạy riêng phần Cảnh báo vận hành ở cổng khác (mặc định 8788) để thử, không đụng máy chủ Trợ lý đang chạy ở 8787.
// Dùng: node scripts/thu-van-hanh.mjs [cổng]
import http from "node:http";
import { xuLyVanHanh } from "../server/van-hanh.mjs";
const PORT = Number(process.argv[2] || 8788);
const send = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(obj)); };
http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") { res.writeHead(403); return res.end(); }
  const url = new URL(req.url, "http://127.0.0.1");
  try { if (await xuLyVanHanh(req, res, url, send)) return; send(res, 404, { loi: "Chỉ có /van-hanh" }); }
  catch (e) { send(res, 500, { loi: String(e.message || e) }); }
}).listen(PORT, "127.0.0.1", () => console.log(`Thử Cảnh báo vận hành: http://127.0.0.1:${PORT}/van-hanh`));
