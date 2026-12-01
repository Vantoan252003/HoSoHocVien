// Thử: tự đọc hội thoại Pancake quanh ngày cần nhắc để đoán "đã nhắc chưa". CHỈ ĐỌC.
// Đầu vào/ra trong data-private/ho-so-hoc-vien/. Chỉ in số đếm, không in nội dung tin.
import { env } from "../../lib/ai.mjs";
import fs from "node:fs";
const D = new URL("../../data-private/ho-so-hoc-vien/", import.meta.url);
const tasks = JSON.parse(fs.readFileSync(new URL("thu-tu-dong-viec.json", D)));
const PAGE = { LON: [env.PANCAKE_PAGE_LON_ID, env.PANCAKE_PAGE_LON_TOKEN], NHO: [env.PANCAKE_PAGE_NHO_ID, env.PANCAKE_PAGE_NHO_TOKEN] };
const GAP = 450; let last = 0; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) {
  for (let i = 1; i <= 5; i++) {
    const w = last + GAP - Date.now(); if (w > 0) await sleep(w); last = Date.now();
    const r = await fetch(u).catch(() => ({ status: 0 }));
    if (r.status === 429 || r.status >= 500 || r.status === 0) { await sleep(2000 * i); continue; }
    const b = await r.json().catch(() => null);
    if (!r.ok || b?.success === false) return null;
    return b;
  }
  return null;
}
const bo = (s) => String(s ?? "").replace(/<[^>]+>/g, " ").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
const ngayVN = (iso) => Math.floor((Date.parse(String(iso).replace(/(\.\d+)?$/, "Z")) + 7 * 3600e3) / 864e5);
const KW = { l1: /het han|gia han|han khoa|ket thuc khoa|han hoc/, l2: /het han|gia han|han khoa|ket thuc khoa|han hoc/, bl: /bao luu/, hoc: /bat dau|vao hoc|lich hoc|kich hoat|chao mung/ };
const theoConv = new Map();
for (const t of tasks) { const k = t.page + "|" + t.conv; if (!theoConv.has(k)) theoConv.set(k, []); theoConv.get(k).push(t); }
let xong = 0; const ketQua = [];
for (const [k, ds] of theoConv) {
  const [page, conv] = k.split("|"); const [pid, tk] = PAGE[page];
  const minD = Math.min(...ds.map((t) => Math.min(t.D, t.dap > 0 ? t.dap : t.D))) - 2;
  const tin = []; let count = 0;
  for (let l = 0; l < 6; l++) {
    const b = await get(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(pid)}/conversations/${encodeURIComponent(conv)}/messages?page_access_token=${encodeURIComponent(tk)}` + (count ? `&current_count=${count}` : ""));
    const arr = Array.isArray(b?.messages) ? b.messages : [];
    for (const m of arr) {
      const f = m.from ?? {}; const nv = !!f.uid || f.id === pid;
      tin.push({ d: ngayVN(m.inserted_at), nv, coUid: !!f.uid, txt: bo(m.original_message ?? m.message) });
    }
    count += arr.length;
    if (arr.length < 25 || Math.min(...arr.map((m) => ngayVN(m.inserted_at))) < minD) break;
  }
  for (const t of ds) {
    const cua = tin.filter((m) => m.nv && m.d >= t.D - 1 && m.d <= t.D + 3);
    const khop = cua.filter((m) => KW[t.loai].test(m.txt));
    const quanhDap = t.dap > 0 ? tin.filter((m) => m.nv && Math.abs(m.d - t.dap) <= 1 && KW[t.loai].test(m.txt)) : [];
    ketQua.push({ ...t, coTinNV: cua.length > 0, khopTu: khop.length > 0, ngayKhop: khop[0]?.d ?? null, banHangLoat: khop.length > 0 && khop.every((m) => !m.coUid), quanhDap: quanhDap.length > 0, docDuoc: tin.length > 0 });
  }
  if (++xong % 100 === 0) console.log(`${xong}/${theoConv.size} hội thoại…`);
}
fs.writeFileSync(new URL("thu-tu-dong-ketqua.json", D), JSON.stringify(ketQua));
console.log("xong", ketQua.length, "việc");
