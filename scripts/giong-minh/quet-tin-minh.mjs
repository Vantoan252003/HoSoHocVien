// 30/11/2026 — Quét tin thầy Minh (admin_name "Nguyễn Hoàng Minh") tự tay gửi trên Page lớn, 01/12/2024 → nay.
// CHỈ ĐỌC Pancake (chỉ gọi GET danh sách hội thoại + tin nhắn). Không gửi tin, không gắn tag, không đổi trạng thái đọc.
// Dữ liệu thô lưu ở data-private/giong-minh/ (không git, không gửi ra ngoài).
//
//   node scripts/giong-minh/quet-tin-minh.mjs list   → lấy danh sách hội thoại mới, xếp hàng đợi ưu tiên
//   node scripts/giong-minh/quet-tin-minh.mjs quet   → quét theo hàng đợi, lưu chỗ đang quét (dừng rồi chạy lại sẽ làm tiếp)
//   node scripts/giong-minh/quet-tin-minh.mjs tom    → in tóm tắt tiến độ
import { readFileSync, writeFileSync, mkdirSync, existsSync, appendFileSync, renameSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { env } from "../../lib/ai.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "data-private", "giong-minh");
mkdirSync(OUT, { recursive: true });
const PAGE_ID = env.PANCAKE_PAGE_LON_ID, TOKEN = env.PANCAKE_PAGE_LON_TOKEN;
if (!PAGE_ID || !TOKEN) { console.log("Thiếu ID/token Page lớn"); process.exit(1); }

const MOC_UTC = "2024-11-30T17:00:00";            // = 01/12/2024 00:00 giờ VN
const MOC_GIAY = Math.floor(Date.parse(MOC_UTC + "Z") / 1000);
const GAP_MS = Number(process.env.GAP_MS ?? 450);
const TEN_MINH = /^nguy[eễ]n ho[aà]ng minh$/i;
const TAG_HV = 144;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mask = (s) => String(s).replace(/(page_access_token)=[^&\s"]+/g, "$1=***");
const log = (s) => { const l = `[${new Date().toLocaleString("vi-VN")}] ${s}`; console.log(l); appendFileSync(join(OUT, "tien-do.log"), l + "\n"); };
const ghi = (f, o) => { const p = join(OUT, f); writeFileSync(p + ".tmp", JSON.stringify(o)); renameSync(p + ".tmp", p); };
const doc = (f, d) => existsSync(join(OUT, f)) ? JSON.parse(readFileSync(join(OUT, f), "utf8")) : d;
const strip = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
const tok = () => `page_access_token=${encodeURIComponent(TOKEN)}`;

let last = 0;
async function get(url) {
  for (let i = 1; i <= 6; i++) {
    const w = last + GAP_MS - Date.now(); if (w > 0) await sleep(w); last = Date.now();
    try {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      if (res.status === 429 || res.status >= 500) { await sleep(2500 * i); continue; }
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (body?.success === false) throw new Error(mask(`Pancake lỗi ${body.error_code ?? ""} ${body.message ?? ""}`).slice(0, 160));
      return body;
    } catch (e) { if (i === 6) throw new Error(mask(e.message)); await sleep(2000 * i); }
  }
  throw new Error("Pancake không phản hồi");
}

async function list() {
  const ds = new Map(); let until = Math.floor(Date.now() / 1000) + 60, dung = 0, n = 0;
  const epoch = (iso) => Math.floor(Date.parse(String(iso).replace(/(\.\d+)?$/, "Z")) / 1000);
  while (true) {
    const b = await get(`https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(PAGE_ID)}/conversations?fields=id,type,updated_at,message_count,tags&since=${MOC_GIAY}&until=${until}&${tok()}`); n++;
    const all = (b?.conversations ?? []).filter((c) => c?.id);
    if (!all.length) break;
    const moi = all.filter((c) => !ds.has(c.id));
    for (const c of moi) ds.set(c.id, { id: c.id, type: c.type ?? null, u: c.updated_at, mc: c.message_count ?? null, hv: (c.tags ?? []).some((t) => (t?.id ?? t) === TAG_HV) });
    if (!moi.length) { if (++dung > 50) break; until -= 1; continue; }
    dung = 0; until = Math.min(until - 1, Math.min(...all.map((c) => epoch(c.updated_at)).filter(Number.isFinite)));
    if (until < MOC_GIAY) break;
    if (n % 50 === 0) log(`liệt kê ${ds.size} hội thoại, lùi tới ${new Date(until * 1000).toISOString().slice(0, 10)}`);
  }
  const moi = [...ds.values()].filter((c) => String(c.u) >= MOC_UTC && c.type !== "COMMENT");
  // Danh sách cũ (17/11) cho biết hội thoại nào trước đợt Black Friday 2026 (22/11) thật sự có hoạt động.
  const cu = new Map();
  const fCu = join(ROOT, "data-private", "dem-founder", "hoi-thoai.json");
  if (existsSync(fCu)) for (const c of JSON.parse(readFileSync(fCu, "utf8"))) cu.set(c.id, c.updated_at);
  const BF = (u) => /^2025-11-2[56]/.test(String(u));
  for (const c of moi) {
    const uc = cu.get(c.id);
    // Mức ưu tiên: 1 = HV có hoạt động thật; 2 = hội thoại khác có hoạt động thật; 3 = chỉ dính BF 2025; 4 = cũ, chỉ dính BF 2026
    if (uc === undefined) c.p = c.hv ? 1 : 2;                     // hội thoại mới sau 17/11 (hoặc ngoài danh sách cũ)
    else if (String(uc) < MOC_UTC) c.p = 4;
    else if (BF(uc)) c.p = 3;
    else c.p = c.hv ? 1 : 2;
    c.uc = uc ?? null;
  }
  moi.sort((a, b) => a.p - b.p || String(b.uc ?? b.u).localeCompare(String(a.uc ?? a.u)));
  ghi("hang-doi.json", moi);
  const dem = {}; for (const c of moi) dem[c.p] = (dem[c.p] ?? 0) + 1;
  log(`XONG danh sách: ${moi.length} hội thoại INBOX cập nhật từ 01/12/2024. Theo mức ưu tiên: ${JSON.stringify(dem)}`);
}

async function quet() {
  const hd = doc("hang-doi.json", null); if (!hd) { console.log("Chạy list trước"); return; }
  const st = doc("trang-thai.json", { done: {}, nguoiGui: {}, soTinTrongKhoang: 0, soGoi: 0, loi: 0, cuNhat: null, moiNhat: null, batDau: new Date().toISOString() });
  const MAX = Number(process.env.MAX ?? Infinity), PMAX = Number(process.env.PMAX ?? 9);
  let lam = 0, i = 0, coMinh = Object.values(st.done).filter((d) => d.m).length;
  for (const c of hd) {
    i++; if (st.done[c.id] || c.p > PMAX) continue;
    if (lam >= MAX) break;
    try {
      const tin = new Map(); let count = 0, trang = 0, meta = null, quaMoc = false;
      while (trang < 300) {
        const b = await get(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(PAGE_ID)}/conversations/${encodeURIComponent(c.id)}/messages?${tok()}` + (count ? `&current_count=${count}` : "")); trang++; st.soGoi++;
        if (!meta) meta = { ten: b?.conv_from?.name ?? b?.customers?.[0]?.name ?? null, gt: b?.gender ?? b?.customers?.[0]?.gender ?? null,
          ghiChu: (b?.notes ?? []).filter((n) => n && !n.removed_at && n.message).map((n) => strip(n.message).slice(0, 300)) };
        const arr = Array.isArray(b?.messages) ? b.messages : [];
        let them = 0;
        for (const m of arr) {
          if (!m?.id || tin.has(m.id)) continue; them++;
          if (String(m.inserted_at) < MOC_UTC) { quaMoc = true; continue; }
          const f = m.from ?? {};
          const gv = !!f.uid || !!f.admin_id || f.id === PAGE_ID || !!f.admin_name;
          const att = (m.attachments ?? []).map((a) => a?.type).filter(Boolean);
          tin.set(m.id, { id: m.id, t: m.inserted_at, gv, an: f.admin_name ?? null, uid: f.uid ?? f.admin_id ?? null,
            auto: !!f.is_automated || !!f.ai_generated, att, text: strip(m.original_message ?? m.message).slice(0, 3000) });
        }
        count += arr.length;
        if (!them || arr.length < 30 || quaMoc) break;
      }
      const ds = [...tin.values()].sort((a, b) => String(a.t).localeCompare(String(b.t)));
      let m = 0;
      for (const x of ds) {
        if (!st.cuNhat || x.t < st.cuNhat) st.cuNhat = x.t; if (!st.moiNhat || x.t > st.moiNhat) st.moiNhat = x.t;
        if (!x.gv) continue;
        const k = `${x.an ?? "(không tên — gửi hàng loạt/bot)"}|${x.uid ?? "-"}`;
        const N = st.nguoiGui[k] ??= { tin: 0, hoiThoai: 0 }; N.tin++;
        if (x.an && TEN_MINH.test(x.an.normalize("NFC").trim())) m++;
      }
      for (const k of new Set(ds.filter((x) => x.gv).map((x) => `${x.an ?? "(không tên — gửi hàng loạt/bot)"}|${x.uid ?? "-"}`))) st.nguoiGui[k].hoiThoai++;
      st.soTinTrongKhoang += ds.length;
      if (m) {
        appendFileSync(join(OUT, "hoi-thoai-co-minh.jsonl"), JSON.stringify({ id: c.id, p: c.p, hv: c.hv, meta, soTinMinh: m, tin: ds }) + "\n");
        coMinh++;
      }
      st.done[c.id] = { n: ds.length, m, trang, ...(trang >= 300 ? { catTrang: 1 } : {}) };
      lam++;
    } catch (e) { st.loi++; log(`lỗi hội thoại #${i}: ${e.message}`); }
    if (lam % 50 === 0) { ghi("trang-thai.json", st); }
    if (lam % 250 === 0) log(`đã quét ${Object.keys(st.done).length}/${hd.length} (đang ở #${i}, mức ${c.p}) · có tin thầy Minh: ${coMinh} hội thoại · ${st.soGoi} lượt gọi`);
  }
  ghi("trang-thai.json", st);
  log(`DỪNG: đã quét ${Object.keys(st.done).length}/${hd.length} · có thầy Minh: ${coMinh} · lỗi ${st.loi}`);
}

function tom() {
  const hd = doc("hang-doi.json", []), st = doc("trang-thai.json", { done: {}, nguoiGui: {} });
  const theoMuc = {}; for (const c of hd) { const o = theoMuc[c.p] ??= { tong: 0, xong: 0, coMinh: 0, tinMinh: 0 }; o.tong++; const d = st.done[c.id]; if (d) { o.xong++; if (d.m) { o.coMinh++; o.tinMinh += d.m; } } }
  console.log("Theo mức ưu tiên:", theoMuc);
  console.log("Tin trong khoảng:", st.soTinTrongKhoang, "· cũ nhất", st.cuNhat, "· mới nhất", st.moiNhat, "· lỗi", st.loi);
  console.log("Người gửi có tên Minh:", Object.entries(st.nguoiGui).filter(([k]) => /minh/i.test(k)));
  console.log("Top người gửi:", Object.entries(st.nguoiGui).sort((a, b) => b[1].tin - a[1].tin).slice(0, 15).map(([k, v]) => `${k.split("|")[0]}: ${v.tin} tin/${v.hoiThoai} HT`).join(" · "));
}

const cmd = process.argv[2];
if (cmd === "list") await list(); else if (cmd === "quet") await quet(); else if (cmd === "tom") tom();
else console.log("Dùng: list | quet | tom");
