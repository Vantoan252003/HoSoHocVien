// Đọc tin nhân viên quanh ngày bắt đầu bảo lưu, để xem GV thường báo ngày bảo lưu cho học viên bằng câu nào. CHỈ ĐỌC.
// Vào/ra trong data-private/ho-so-hoc-vien/. Chỉ in số đếm.
import { env } from "../../lib/ai.mjs";
import fs from "node:fs";
const D = new URL("../../data-private/ho-so-hoc-vien/", import.meta.url);
const ds = JSON.parse(fs.readFileSync(new URL("tin-gv-bl-viec.json", D)));
const PAGE = { LON: [env.PANCAKE_PAGE_LON_ID, env.PANCAKE_PAGE_LON_TOKEN], NHO: [env.PANCAKE_PAGE_NHO_ID, env.PANCAKE_PAGE_NHO_TOKEN] };
const GAP = 450; let last = 0; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) {
  for (let i = 1; i <= 5; i++) {
    const w = last + GAP - Date.now(); if (w > 0) await sleep(w); last = Date.now();
    const r = await fetch(u).catch(() => ({ status: 0 }));
    if (r.status === 429 || r.status >= 500 || r.status === 0) { await sleep(2000 * i); continue; }
    const b = await r.json().catch(() => null);
    return r.ok && b?.success !== false ? b : null;
  }
  return null;
}
const ngayVN = (iso) => Math.floor((Date.parse(String(iso).replace(/(\.\d+)?$/, "Z")) + 7 * 3600e3) / 864e5);
const ra = []; let n = 0;
for (const t of ds) {
  const [pid, tk] = PAGE[t.page]; let count = 0; const tin = [];
  for (let l = 0; l < 8; l++) {
    const b = await get(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(pid)}/conversations/${encodeURIComponent(t.conv)}/messages?page_access_token=${encodeURIComponent(tk)}` + (count ? `&current_count=${count}` : ""));
    const arr = Array.isArray(b?.messages) ? b.messages : [];
    for (const m of arr) {
      const f = m.from ?? {};
      tin.push({ d: ngayVN(m.inserted_at), nv: !!f.uid || f.id === pid, uid: f.uid ?? null, txt: String(m.original_message ?? m.message ?? "").replace(/<[^>]+>/g, " ") });
    }
    count += arr.length;
    if (arr.length < 25 || Math.min(...arr.map((m) => ngayVN(m.inserted_at))) < t.s - 12) break;
  }
  ra.push({ ma: t.ma, s: t.s, e: t.e, ten: t.ten, tin: tin.filter((m) => m.d >= t.s - 10 && m.d <= t.s + 3) });
  if (++n % 50 === 0) console.log(`${n}/${ds.length}`);
}
fs.writeFileSync(new URL("tin-gv-bl-ketqua.json", D), JSON.stringify(ra));
console.log("xong", ra.length);
