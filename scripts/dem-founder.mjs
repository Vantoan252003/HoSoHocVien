// Đếm founder corpus (M0.5a, DL-013). CHỈ ĐỌC Pancake.
// Lưu xuống đĩa CHỈ: id hội thoại, thời gian, và các bộ đếm. KHÔNG lưu nội dung tin nhắn, KHÔNG lưu tên khách.
// Tên nhân viên (admin_name) được giữ để biết ai là ai trong bảng đếm (dữ liệu nội bộ).
//
// node scripts/dem-founder.mjs list     → giai đoạn 1: liệt kê hội thoại, ước tính thời gian
// node scripts/dem-founder.mjs scan     → giai đoạn 2: đếm tin (có lưu tiến độ, dừng giữa chừng chạy lại sẽ làm tiếp)
// node scripts/dem-founder.mjs report   → in báo cáo từ dữ liệu đã đếm
import { readFileSync, writeFileSync, mkdirSync, existsSync, appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "data-private", "dem-founder");
mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(readFileSync(join(ROOT, "bi-mat.local.env"), "utf8").split(/\r?\n/)
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const PAGE = { label: "Page lớn", id: env.PANCAKE_PAGE_LON_ID, token: env.PANCAKE_PAGE_LON_TOKEN };
if (!PAGE.id || !PAGE.token) { console.log("Thiếu ID hoặc token Page lớn"); process.exit(1); }

const GAP_MS = 500; // ~2 request/giây, dưới giới hạn 5/giây của Pancake
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mask = (s) => String(s).replace(/(page_access_token|access_token)=[^&\s"]+/g, "$1=***");
const log = (s) => { const line = `[${new Date().toLocaleTimeString("vi-VN")}] ${s}`; console.log(line); appendFileSync(join(OUT, "tien-do.log"), line + "\n"); };
let last = 0;
async function get(url) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const wait = last + GAP_MS - Date.now(); if (wait > 0) await sleep(wait); last = Date.now();
    try {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      if (res.status === 429 || res.status >= 500) { await sleep(3000 * attempt); continue; }
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (body && body.success === false) throw new Error(`error_code=${body.error_code} ${mask(body.message ?? "")}`.slice(0, 160));
      return body;
    } catch (e) {
      if (attempt === 6) throw new Error(mask(e.message));
      await sleep(2000 * attempt);
    }
  }
}
const tok = () => `page_access_token=${encodeURIComponent(PAGE.token)}`;
const vnMonth = (iso) => { if (!iso) return "?"; const d = new Date(String(iso).replace(/(\.\d+)?$/, "Z")); d.setUTCHours(d.getUTCHours() + 7); return d.toISOString().slice(0, 7); };

async function list() {
  // last_conversation_id quay vòng sau ~7 trang (thử thật 17/11/2026) ⇒ đi lùi bằng mốc `until` (giây, theo updated_at).
  const convs = []; const seen = new Set(); let until = Math.floor(Date.now() / 1000) + 60; let pages = 0, stale = 0;
  const epoch = (iso) => Math.floor(new Date(String(iso).replace(/(\.\d+)?$/, "Z")).getTime() / 1000);
  while (true) {
    const url = `https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(PAGE.id)}/conversations?fields=id,type,updated_at,inserted_at,message_count&since=1262304000&until=${until}&${tok()}`;
    const body = await get(url); pages++;
    const all = (body?.conversations ?? []).filter((c) => c?.id);
    if (!all.length) break;
    const batch = all.filter((c) => !seen.has(c.id));
    for (const c of batch) { seen.add(c.id); convs.push({ id: c.id, type: c.type ?? null, updated_at: c.updated_at ?? null, inserted_at: c.inserted_at ?? null, message_count: c.message_count ?? null }); }
    const minT = Math.min(...all.map((c) => epoch(c.updated_at)).filter(Number.isFinite));
    if (!batch.length) { stale++; until -= 1; if (stale > 50) { log("dừng: kẹt ở cùng một mốc thời gian"); break; } continue; }
    stale = 0; until = Math.min(until - 1, minT);
    if (pages % 20 === 0) log(`đã liệt kê ${convs.length} hội thoại, đang lùi tới ${new Date(until * 1000).toISOString().slice(0, 10)}`);
  }
  convs.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  writeFileSync(join(OUT, "hoi-thoai.json"), JSON.stringify(convs));
  const byType = {}; let msgs = 0, known = 0;
  for (const c of convs) { byType[c.type ?? "?"] = (byType[c.type ?? "?"] ?? 0) + 1; if (typeof c.message_count === "number") { msgs += c.message_count; known++; } }
  const inbox = convs.filter((c) => !c.type || c.type === "INBOX");
  const estCalls = inbox.reduce((s, c) => s + Math.max(1, Math.ceil((c.message_count ?? 30) / 30)), 0);
  log(`XONG giai đoạn 1: ${convs.length} hội thoại (${JSON.stringify(byType)}), cũ nhất cập nhật ${convs.at(-1)?.updated_at ?? "?"}`);
  log(`Tổng message_count (của ${known} hội thoại có số liệu): ${msgs}. Hội thoại INBOX: ${inbox.length}`);
  log(`Ước tính giai đoạn 2: ~${estCalls} lượt gọi ≈ ${Math.round(estCalls * GAP_MS / 60000)} phút ở tốc độ 2 lượt/giây`);
}

// Mẫu phân tầng theo năm (giờ VN của updated_at): mỗi năm lấy tối đa N hội thoại INBOX, ngẫu nhiên có hạt giống cố định.
function pickSample(perYear) {
  const all = JSON.parse(readFileSync(join(OUT, "hoi-thoai.json"), "utf8")).filter((c) => c.type === "INBOX");
  let seed = 20261117; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const byYear = {};
  for (const c of all) (byYear[vnMonth(c.updated_at).slice(0, 4)] ??= []).push(c);
  const chosen = [], pop = {};
  for (const [y, arr] of Object.entries(byYear)) {
    pop[y] = arr.length;
    const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    chosen.push(...a.slice(0, perYear).map((c) => ({ ...c, year: y })));
  }
  writeFileSync(join(OUT, "mau.json"), JSON.stringify({ perYear, pop, ids: chosen }));
  return chosen;
}

async function scan(sampleMode) {
  const perYear = Number(process.argv[3] ?? 200);
  const convs = sampleMode
    ? (existsSync(join(OUT, "mau.json")) ? JSON.parse(readFileSync(join(OUT, "mau.json"), "utf8")).ids : pickSample(perYear))
    : JSON.parse(readFileSync(join(OUT, "hoi-thoai.json"), "utf8")).filter((c) => !c.type || c.type === "INBOX");
  if (sampleMode) log(`đếm MẪU: ${convs.length} hội thoại INBOX (tối đa ${perYear}/năm)`);
  const stateFile = join(OUT, sampleMode ? "dem-mau.json" : "dem.json");
  const st = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, "utf8")) :
    { done: {}, admins: {}, noAdminPageMsgs: 0, automated: 0, aiGenerated: 0, customerMsgs: 0, customerVideos: 0, convsTotal: 0, oldest: null, pagesCapped: 0, errors: 0 };
  const bump = (o, k, n = 1) => { o[k] = (o[k] ?? 0) + n; };
  let i = 0;
  for (const c of convs) {
    i++; if (st.done[c.id]) continue;
    try {
      const msgs = new Map(); let count = 0, pagesN = 0;
      while (pagesN < 200) {
        const url = `https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(PAGE.id)}/conversations/${encodeURIComponent(c.id)}/messages?${tok()}` + (count ? `&current_count=${count}` : "");
        const body = await get(url); pagesN++;
        const arr = Array.isArray(body?.messages) ? body.messages : [];
        let added = 0;
        for (const m of arr) { if (m?.id && !msgs.has(m.id)) { msgs.set(m.id, { t: m.inserted_at, f: m.from ?? {}, a: (m.attachments ?? []).map((x) => x?.type), auto: !!m.from?.is_automated, ai: !!m.from?.ai_generated, cust: m.from?.id === undefined ? null : null }); added++; } }
        count += arr.length;
        if (!added || arr.length < 30) break;
      }
      if (pagesN >= 200) st.pagesCapped++;
      // Phân biệt tin của trang (có admin) và tin của khách
      const list = [...msgs.values()].sort((x, y) => String(x.t).localeCompare(String(y.t)));
      let sawVideoSinceLastReply = false, inRun = null;
      for (const m of list) {
        const adminId = m.f.admin_id ?? m.f.uid ?? null;
        const isPage = !!adminId || m.f.id === PAGE.id || m.auto || m.ai;
        if (!st.oldest || String(m.t) < st.oldest) st.oldest = m.t;
        if (!isPage) { st.customerMsgs++; if (m.a.includes("video")) { st.customerVideos++; sawVideoSinceLastReply = true; } inRun = null; continue; }
        if (m.auto) { st.automated++; inRun = null; continue; }
        if (m.ai) { st.aiGenerated++; inRun = null; continue; }
        if (!adminId) { st.noAdminPageMsgs++; continue; }
        const A = st.admins[adminId] ??= { name: m.f.admin_name ?? null, msgs: 0, byMonth: {}, convs: 0, sessions: 0, sessionsAfterVideo: 0, sessionsByMonth: {} };
        if (!A.name && m.f.admin_name) A.name = m.f.admin_name;
        A.msgs++; bump(A.byMonth, vnMonth(m.t));
        if (c.year) { A.byStratum ??= {}; A.byStratum[c.year] ??= { msgs: 0, convs: 0 }; A.byStratum[c.year].msgs++; }
        if (inRun !== adminId) { A.sessions++; bump(A.sessionsByMonth, vnMonth(m.t)); if (sawVideoSinceLastReply) A.sessionsAfterVideo++; sawVideoSinceLastReply = false; inRun = adminId; }
      }
      for (const id of new Set(list.map((m) => m.f.admin_id ?? m.f.uid).filter(Boolean))) { const A = st.admins[id]; if (!A) continue; A.convs++; if (c.year && A.byStratum?.[c.year]) A.byStratum[c.year].convs++; }
      st.convsTotal++; st.done[c.id] = 1;
    } catch (e) { st.errors++; log(`lỗi ở hội thoại #${i}: ${e.message}`); }
    if (i % 25 === 0) { writeFileSync(stateFile, JSON.stringify(st)); log(`đã đếm ${i}/${convs.length} hội thoại`); }
  }
  writeFileSync(stateFile, JSON.stringify(st));
  log(`XONG giai đoạn 2: ${st.convsTotal} hội thoại, lỗi ${st.errors}`);
  report(sampleMode);
}

function report(sampleMode) {
  const st = JSON.parse(readFileSync(join(OUT, sampleMode ? "dem-mau.json" : "dem.json"), "utf8"));
  const admins = Object.entries(st.admins).sort((a, b) => b[1].msgs - a[1].msgs);
  let out = `# Báo cáo đếm Page lớn (chỉ metadata)\n\nHội thoại đã đếm: ${st.convsTotal} · lỗi: ${st.errors} · tin cũ nhất: ${st.oldest} (UTC)\n`;
  out += `Tin khách: ${st.customerMsgs} (có video: ${st.customerVideos}) · tin tự động: ${st.automated} · tin AI: ${st.aiGenerated} · tin trang không rõ người gửi: ${st.noAdminPageMsgs}\n\n`;
  out += `| Người gửi | Tin | Hội thoại | Lượt trả lời | Lượt sau khi khách gửi video |\n|---|---:|---:|---:|---:|\n`;
  for (const [id, a] of admins) out += `| ${a.name ?? id} | ${a.msgs} | ${a.convs} | ${a.sessions} | ${a.sessionsAfterVideo} |\n`;
  const minh = admins.find(([, a]) => /ho[aà]ng minh/i.test((a.name ?? "").normalize("NFC")));
  if (minh) {
    out += `\n## Thầy Minh (${minh[1].name}) theo tháng (giờ VN)\n| Tháng | Tin | Lượt trả lời |\n|---|---:|---:|\n`;
    for (const m of Object.keys(minh[1].byMonth).sort()) out += `| ${m} | ${minh[1].byMonth[m]} | ${minh[1].sessionsByMonth[m] ?? 0} |\n`;
  } else out += `\n⚠ Không thấy người gửi tên giống "Hoàng Minh". Xem bảng trên để xác định.\n`;
  if (sampleMode && minh) {
    const { pop, ids } = JSON.parse(readFileSync(join(OUT, "mau.json"), "utf8"));
    const n = {}; for (const c of ids) n[c.year] = (n[c.year] ?? 0) + 1;
    let totM = 0, totC = 0;
    out += `\n## Suy ra cho TOÀN BỘ Page lớn (theo năm hội thoại cập nhật lần cuối)\n| Năm | Hội thoại INBOX | Mẫu | Tin Thầy Minh trong mẫu | Ước tính tin Thầy Minh | Ước tính hội thoại có Thầy Minh |\n|---|---:|---:|---:|---:|---:|\n`;
    for (const y of Object.keys(pop).sort()) {
      const s = minh[1].byStratum?.[y] ?? { msgs: 0, convs: 0 }; const f = pop[y] / (n[y] || 1);
      const em = Math.round(s.msgs * f), ec = Math.round(s.convs * f); totM += em; totC += ec;
      out += `| ${y} | ${pop[y]} | ${n[y] ?? 0} | ${s.msgs} | ~${em} | ~${ec} |\n`;
    }
    out += `| **Tổng** | | | | **~${totM}** | **~${totC}** |\n\n_Ước tính từ mẫu ngẫu nhiên; năm có ít mẫu sai số lớn._\n`;
  }
  writeFileSync(join(OUT, sampleMode ? "bao-cao-mau.md" : "bao-cao.md"), out); console.log(out);
}

const cmd = process.argv[2];
if (cmd === "list") await list(); else if (cmd === "scan") await scan(false); else if (cmd === "scan-mau") await scan(true);
else if (cmd === "report") report(false); else if (cmd === "report-mau") report(true);
else console.log("Dùng: list | scan | report");
