// Quét toàn bộ hội thoại Page lớn + Page nhỏ (CHỈ ĐỌC) để nối với sheet Hồ sơ học viên.
// Ghi kết quả (có dữ liệu thật) vào data-private/ho-so-hoc-vien/pancake-hoi-thoai.json.
// Chỉ in số đếm. Không in tên, nội dung, token.
import { env } from "../../lib/ai.mjs";
import fs from "node:fs";
const RA = new URL("../../data-private/ho-so-hoc-vien/pancake-hoi-thoai.json", import.meta.url);
const TU = Math.floor(Date.UTC(2023, 0, 1) / 1000);
const GAP = 450; let last = 0; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mask = (s) => String(s).replace(/(page_access_token)=[^&\s"]+/g, "$1=***");
async function get(u) {
  for (let i = 1; i <= 5; i++) {
    const w = last + GAP - Date.now(); if (w > 0) await sleep(w); last = Date.now();
    const r = await fetch(u).catch(() => ({ status: 0 }));
    if (r.status === 429 || r.status >= 500 || r.status === 0) { await sleep(2000 * i); continue; }
    const b = await r.json().catch(() => null);
    if (!r.ok || b?.success === false) throw new Error(mask(`HTTP ${r.status}`));
    return b;
  }
  throw new Error("Pancake không phản hồi");
}
const strip = (s) => String(s ?? "").replace(/<[^>]+>/g, " ");
const out = [];
for (const k of ["LON", "NHO"]) {
  const id = env[`PANCAKE_PAGE_${k}_ID`], tk = env[`PANCAKE_PAGE_${k}_TOKEN`];
  if (!id || !tk) continue;
  const seen = new Set(); let until = Math.floor(Date.now() / 1000) + 60, dung = 0, luot = 0;
  while (true) {
    const b = await get(`https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(id)}/conversations?since=${TU}&until=${until}&page_access_token=${encodeURIComponent(tk)}`);
    luot++;
    const all = (b?.conversations ?? []).filter((c) => c?.id);
    if (!all.length) break;
    const moi = all.filter((c) => !seen.has(c.id));
    for (const c of moi) {
      seen.add(c.id);
      const pc = c.page_customer ?? {};
      const notes = (pc.notes ?? []).filter((n) => n && !n.removed_at).map((n) => strip(n.message)).join(" \n ");
      out.push({
        page: k, conv: c.id, type: c.type ?? null, updated_at: c.updated_at, inserted_at: c.inserted_at,
        tags: (c.tags ?? []).map((t) => t?.id ?? t).filter((x) => x != null),
        ten: pc.name ?? c.customers?.[0]?.name ?? c.from?.name ?? "", gender: pc.gender ?? null,
        psid: pc.psid ?? null, ma: [...new Set(notes.match(/\b[A-Z]\d{5}\b/g) ?? [])],
        gmail: [...new Set((notes.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []).map((x) => x.toLowerCase()))],
        // SĐT Pancake tự nhận ra trong tin nhắn khách gõ (giữ thứ tự Pancake trả về)
        sdt: [...new Set((c.recent_phone_numbers ?? []).map((x) => String(x?.phone_number ?? x ?? "").replace(/\s/g, "").replace(/^\+?84/, "0")).filter((x) => /^0\d{8,10}$/.test(x)))],
      });
    }
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0;
    const minT = Math.min(...all.map((c) => Math.floor(new Date(String(c.updated_at).replace(/(\.\d+)?$/, "Z")).getTime() / 1000)));
    until = Math.min(until - 1, minT);
    if (until < TU) break;
    if (luot % 50 === 0) console.log(`Page ${k}: ${seen.size} hội thoại…`);
  }
  console.log(`Page ${k}: xong ${seen.size} hội thoại, ${luot} lượt gọi`);
}
fs.writeFileSync(RA, JSON.stringify(out));
console.log("Tổng:", out.length, "| có mã khoá trong ghi chú:", out.filter((x) => x.ma.length).length,
  "| có Gmail trong ghi chú:", out.filter((x) => x.gmail.length).length, "| có SĐT:", out.filter((x) => x.sdt.length).length);
