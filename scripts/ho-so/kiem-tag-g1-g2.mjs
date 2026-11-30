// Kiểm lại trên Pancake (chỉ đọc): Người đã đổi còn CB-G1 (179) không, đã có CB-G2 (180) chưa.
import fs from "node:fs";
import { env } from "../../lib/ai.mjs";
const D = new URL("../../data-private/doi-tag-g1/", import.meta.url);
const DS = JSON.parse(fs.readFileSync(new URL("doi-tag.json", D)));
const id = env.PANCAKE_PAGE_LON_ID, tk = env.PANCAKE_PAGE_LON_TOKEN;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) {
  for (let i = 1; i <= 5; i++) {
    await sleep(450);
    const r = await fetch(u).catch(() => ({ status: 0 }));
    if (r.status === 429 || r.status >= 500 || r.status === 0) { await sleep(2000 * i); continue; }
    const b = await r.json().catch(() => null);
    if (!r.ok || b?.success === false) throw new Error(`HTTP ${r.status}`);
    return b;
  }
  throw new Error("Pancake không phản hồi");
}
async function ds(tag) {
  const m = new Map(); let until = Math.floor(Date.now() / 1000) + 60, dung = 0; const TU = Math.floor(Date.UTC(2023, 0, 1) / 1000);
  while (true) {
    const b = await get(`https://pages.fm/api/public_api/v2/pages/${id}/conversations?tags=${tag}&since=${TU}&until=${until}&page_access_token=${encodeURIComponent(tk)}`);
    const all = (b?.conversations ?? []).filter((c) => c?.id);
    if (!all.length) break;
    const moi = all.filter((c) => !m.has(c.id));
    for (const c of moi) m.set(c.id, (c.tags ?? []).map((t) => +(t?.id ?? t)));
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0;
    const minT = Math.min(...all.map((c) => Math.floor(new Date(String(c.updated_at).replace(/(\.\d+)?$/, "Z")).getTime() / 1000)));
    until = Math.min(until - 1, minT);
    if (until < TU) break;
  }
  return m;
}
const g1 = await ds(179), g2 = await ds(180);
const conG1 = DS.filter((x) => g1.has(x.conv) && g1.get(x.conv).includes(179));
const chuaG2 = DS.filter((x) => !(g2.has(x.conv) && g2.get(x.conv).includes(180)));
console.log("Đang mang CB-G1:", g1.size, "| đang mang CB-G2:", g2.size);
console.log("Người đã đổi → còn CB-G1:", conG1.length, conG1.map((x) => x.ten).join(", "));
console.log("Người đã đổi → chưa thấy CB-G2:", chuaG2.length, chuaG2.map((x) => x.ten).join(", "));
