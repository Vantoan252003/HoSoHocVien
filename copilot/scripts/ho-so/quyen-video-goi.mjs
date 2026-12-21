// 03/12: gọi thẳng Apps Script "quyen-video" có chữ ký HMAC (không qua máy chủ Trợ lý). Dùng: node quyen-video-goi.mjs '<json lệnh>'
// Nhật ký đầy đủ ghi vào data-private/quyen-video/nhat-ky.jsonl. Lệnh THẬT phải ghi rõ "thu": false.
import crypto from "node:crypto";
import { readFileSync, appendFileSync } from "node:fs";
const TM = new URL("../../data-private/quyen-video/", import.meta.url);
const khoa = readFileSync(new URL("khoa.txt", TM), "utf8").trim(), url = readFileSync(new URL("dia-chi.txt", TM), "utf8").trim();
const d = JSON.parse(process.argv[2] === "-" ? readFileSync(0, "utf8") : process.argv[2]);
const lenh = { ...d, thu: d.thu !== false, luc: Date.now() };
const than = JSON.stringify(lenh), ky = crypto.createHmac("sha256", khoa).update(than).digest("hex");
const ctl = new AbortController(); setTimeout(() => ctl.abort(), 340e3);
let kq;
try {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ than, ky }), redirect: "follow", signal: ctl.signal });
  const t = await r.text(); try { kq = JSON.parse(t); } catch { kq = { loi: "Apps Script trả dữ liệu lạ: " + t.slice(0, 200).replace(/\s+/g, " ") }; }
} catch (e) { kq = { loi: e?.name === "AbortError" ? "chờ quá lâu" : "không gọi được: " + String(e?.message).slice(0, 80) }; }
appendFileSync(new URL("nhat-ky.jsonl", TM), JSON.stringify({ ...lenh, luc: new Date().toISOString(), ai: "claude-03-12", kq }) + "\n");
console.log(JSON.stringify(kq));
process.exit(0);
