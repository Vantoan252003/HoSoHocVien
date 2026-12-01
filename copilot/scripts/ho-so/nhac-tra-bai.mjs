// 29/11 thầy: "DANH SÁCH CẦN NHẮC TRẢ BÀI HÔM NAY" cho CSKH. Máy quét Pancake CHỈ ĐỌC: không gửi tin, không gắn tag, không đổi trạng thái đọc.
// Với mỗi hội thoại của học viên ĐANG HỌC (theo Hồ sơ), máy ghi lại:
//   - lần cuối học viên nhắn (bất kỳ tin nào, kể cả clip);
//   - câu nhắc trả bài gần nhất đã gửi (nhận ra theo 5 dãy phím tắt nt/nat/ng/nag/te, mỗi dãy 35 câu, file data-private/nhac-tra-bai/mau.json);
//   - cách xưng hô thầy hay dùng (để đoán dãy cho người chưa từng được nhắc);
//   - ghi chú Pancake có dặn "không nhắc / nhắc giãn".
//   - 30/11 thầy + CSKH: lần CSKH nhắc bằng CÂU RIÊNG (không phải phím tắt): tin đầu tiên của nhân viên (người thật) sau ≥5 ngày im
//     mà không khớp câu mẫu nào ⇒ tính là đã nhắc, nhưng KHÔNG nhảy câu (lần sau vẫn đề xuất câu cũ).
// Danh sách hôm nay do máy chủ tính từ bộ đệm này (server/nhac-tra-bai.mjs). Bộ đệm không lưu chữ tin nhắn, chỉ lưu ngày, số câu và dòng ghi chú dặn nhắc.
// Chạy hết lần đầu:   node scripts/ho-so/nhac-tra-bai.mjs            (đọc các hội thoại chưa có trong bộ đệm, ~2 giây mỗi hội thoại)
// Chạy liên tục:      node scripts/ho-so/nhac-tra-bai.mjs --lap      (mỗi 5 phút đọc lại hội thoại có tin mới)
// Chỉ in số đếm, không in tên, không in nội dung tin.
import { env } from "../../lib/ai.mjs";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { timDauHieu, laCSKH } from "../../lib/dau-hieu-nhac.mjs";
// 30/11 thầy: màn duyệt cần CHỨNG CỨ ⇒ bộ đệm giữ thêm (vẫn KHÔNG lưu chữ tin nhắn):
//   ev = 8 sự kiện gần nhất {ms, ai: hv|cs|gv, k: mau|clip|anh|tim|hoi|tin}; dh = mã dấu hiệu nhạy cảm {ms, ma, ai} trong 60 ngày.
const LINK_CLIP = /drive\.google|youtu\.?be|tiktok|facebook\.com\/.*video|fb\.watch|instagram\.com\/(reel|p)\//i, BAN = 6;

const LAP_PHUT = 5;
const D_HS = new URL("../../data-private/ho-so-hoc-vien/", import.meta.url);
const D = new URL("../../data-private/nhac-tra-bai/", import.meta.url);
fs.mkdirSync(D, { recursive: true });
const F_DEM = new URL("bo-dem.json", D);
const [PID, TK] = [env.PANCAKE_PAGE_LON_ID, env.PANCAKE_PAGE_LON_TOKEN];

const bo = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
const phang = (s) => bo(s).replace(/<[^>]+>/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const MAU = JSON.parse(fs.readFileSync(new URL("mau.json", D))).ds.map(([s, i, dau]) => ({ s, i, dau: dau.slice(0, 30) }));
// Câu không xưng hô giống nhau giữa các dãy (vd câu 3, 12, 24…) ⇒ biết số câu, dãy thì đoán theo lần nhắc trước / xưng hô.
function nhanMau(txt) {
  const p = phang(txt); if (p.length < 20) return null;
  const k = MAU.filter((m) => p.startsWith(m.dau)); if (!k.length) return null;
  return { i: k[0].i, ds: [...new Set(k.map((m) => m.s))] };
}
// Ghi chú dặn nhắc. "khong" ⇒ đưa vào mục Không nhắc; "gian" ⇒ chỉ cảnh báo, CSKH tự quyết.
const GC_KHONG = /\b(khong|ko|k|dung|deo|ngung|tam ngung|thoi|cam) (duoc )?nhac\b|\bkhong muon (bi |duoc )?nhac\b|\bkhong (can|nen) nhac\b|\bmien nhac\b|\bno nhac\b/;
const GC_GIAN = /\bnhac gian\b|\bgian (ra|nhac|thoi gian)\b|\bnhac (it|thua|nhe|cham)\b|\bhan che nhac\b|\bap luc\b|\bkho chiu (khi|vi) (bi )?nhac\b/;

// 29/11: CSKH đang ghi trong ghi chú Pancake dãy + số câu vừa nhắc: "nữ trẻ' 21", "nam trẻ' 11", "nữ già' 24"… và hẹn "ntb sau 21/11".
// Dãy phím tắt: nt = nữ trẻ, nat = nam trẻ, ng = nữ già (chị), nag = nam già (anh), te = trẻ em.
const GC_DAY = /\b(nu|nam) (tre|gia)\s*'?\s*(\d{1,2})\b|\b(tre em|te|be)\s*'\s*(\d{1,2})\b/g;
const DAY_GC = { "nu tre": "nt", "nam tre": "nat", "nu gia": "ng", "nam gia": "nag" };
const GC_HEN = /\bntb sau (\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/;
function docGhiChu(notes) {
  const ra = { khong: [], gian: [], gc: null, hen: null };
  const ds = (Array.isArray(notes) ? notes : []).filter((n) => n && !n.removed_at && n.message)
    .map((n) => { const x = Number(n.updated_at || n.created_at); return { ms: x > 1e12 ? x : x * 1000, t: String(n.message).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() }; })
    .sort((a, b) => a.ms - b.ms);
  for (const n of ds) {
    const b = bo(n.t);
    if (GC_KHONG.test(b)) ra.khong.push(n.t.slice(0, 160)); else if (GC_GIAN.test(b)) ra.gian.push(n.t.slice(0, 160));
    let m, cuoi = null; GC_DAY.lastIndex = 0;
    while ((m = GC_DAY.exec(b))) cuoi = m[1] ? { s: DAY_GC[m[1] + " " + m[2]], i: +m[3] } : { s: "te", i: +m[5] };
    if (cuoi && cuoi.i >= 1 && cuoi.i <= 35) ra.gc = { ...cuoi, ms: n.ms };
    const h = GC_HEN.exec(b);
    if (h) { const nam = h[3] ? (+h[3] < 100 ? 2000 + +h[3] : +h[3]) : new Date(n.ms + 7 * 3600e3).getUTCFullYear(); let d = Math.floor(Date.UTC(nam, +h[2] - 1, +h[1]) / 864e5); if (!h[3] && d < ngayVN(n.ms) - 31) d = Math.floor(Date.UTC(nam + 1, +h[2] - 1, +h[1]) / 864e5); ra.hen = d; }
  }
  ra.khong = ra.khong.slice(-2); ra.gian = ra.gian.slice(-2);
  return ra;
}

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
const utcMs = (s) => Date.parse(String(s).replace(/(\.\d+)?$/, "Z"));
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / 864e5);

function hocVienDangHoc() {
  const the = JSON.parse(fs.readFileSync(new URL("the-hoc-vien.json", D_HS))).the;
  const noi = JSON.parse(fs.readFileSync(new URL("noi-pancake.json", D_HS)));
  const T = ngayVN(Date.now()), ra = new Map();
  for (const [ma, x] of Object.entries(the)) {
    const n = noi[ma]; if (!n || n.page !== "LON" || x.sd == null) continue;
    if (!(x.sd <= T && T <= x.ed) || (x.bl || []).some(([s, e]) => s <= T && T < e)) continue;
    if (!ra.has(n.conv)) ra.set(n.conv, []); ra.get(n.conv).push(ma);
  }
  return ra;
}

// Đọc tin mới → cũ, dừng khi đã thấy đủ (đã có lần nhắc + lần học viên nhắn) hoặc chạm mốc đã đọc trước đó.
async function doc(conv, cu, sauLop) {
  const o = { ...(cu || {}) }; let count = 0, moiNhat = 0, moc = null; const tin = [], ev = [], dh = [];
  const xh = { chi: 0, anh: 0, em: 0, con: 0 };
  for (let l = 0; l < sauLop; l++) {
    const b = await get(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(PID)}/conversations/${encodeURIComponent(conv)}/messages?page_access_token=${encodeURIComponent(TK)}` + (count ? `&current_count=${count}` : ""));
    if (!b) return null;
    if (!count) {
      o.ten = String(b.conv_from?.name || b.customers?.[0]?.name || o.ten || "").slice(0, 80);
      Object.assign(o, docGhiChu(b.notes)); o.v = BAN;
      // 01/12: Pancake ghi lần cuối HỌC VIÊN mở đọc tin (read_watermarks). Không mở đọc nhiều ngày dù đã nhắc ⇒ nghi khoá Facebook / mất tài khoản.
      const w = (Array.isArray(b.read_watermarks) ? b.read_watermarks : []).map((x) => x?.watermark).map((x) => (typeof x === "number" ? (x > 1e12 ? x : x * 1000) : x ? utcMs(x) : 0)).filter((x) => x > 0);
      if (w.length) o.wm = Math.max(...w);
    }
    const arr = (Array.isArray(b.messages) ? b.messages : []).filter((m) => m?.id).sort((a, c) => utcMs(c.inserted_at) - utcMs(a.inserted_at));
    let cham = false;
    for (const m of arr) {
      const ms = utcMs(m.inserted_at); if (!(ms > 0)) continue;
      moiNhat = Math.max(moiNhat, ms);
      if (cu?.doc && ms <= cu.doc) { cham = true; moc = cu.doc; break; }
      const f = m.from ?? {}, gv = !!(f.uid || f.id === PID), txt = String(m.original_message ?? m.message ?? "");
      tin.push({ ms, gv, nguoi: !!f.uid, mau: gv && !!nhanMau(txt) });
      const att = (m.attachments ?? []).map((a) => a?.type), ai = !gv ? "hv" : laCSKH(f.admin_name) ? "cs" : "gv", laMau = gv && !!nhanMau(txt);
      const kieu = laMau ? "mau" : att.includes("video") || (!gv && LINK_CLIP.test(txt)) ? "clip" : att.includes("photo") ? "anh"
        : (m.attachments ?? []).some((a) => a?.type === "sticker" && String(a.url || "").includes("369239263222822")) ? "tim" : /\?\s*$|\?\s/.test(txt) ? "hoi" : "tin";
      ev.push({ ms, ai, k: kieu });
      if (!laMau) for (const d of timDauHieu(txt)) if (ai === "hv" || d.ma === "tang_su") dh.push({ ms, ma: d.ma, ai }); // nhân viên: chỉ câu chia buồn
      if (!gv) { if (!o.hv || ms > o.hv) o.hv = ms; continue; }
      const k = nhanMau(txt);
      if (k && (!o.nh || ms > o.nh.ms)) o.nh = { ms, i: k.i, ds: k.ds };
      const p = " " + phang(txt) + " ";
      for (const w of Object.keys(xh)) xh[w] += (p.match(new RegExp(` ${w} `, "g")) || []).length;
    }
    count += arr.length;
    // 30/11: đọc về ít nhất 30 ngày (tối đa 2 trang) để không sót dấu hiệu (tin báo tang, ốm…) cho màn duyệt
    const cuNhat = arr.length ? utcMs(arr.at(-1).inserted_at) : 0;
    if (cham || arr.length < 25 || (o.nh && o.hv && (count >= 50 || cuNhat < Date.now() - 30 * 864e5))) break;
  }
  // tin mở đầu sau ≥5 ngày im của nhân viên, không phải câu mẫu ⇒ nhắc bằng câu riêng
  tin.sort((a, b) => a.ms - b.ms);
  // 01/12 thầy: "ngưng câu mẫu sau 5 lần không đáp" ⇒ đếm kd.n = số NGÀY đã nhắc (câu mẫu hoặc câu riêng) kể từ lần cuối học viên nhắn.
  //   Học viên nhắn bất kỳ tin nào ⇒ về 0. Đọc dần thì đếm tiếp từ số cũ; đọc lại từ đầu thì đếm trong phần lịch sử vừa đọc (≥30 ngày).
  let kd = cu?.kd ? { ...cu.kd } : { n: 0, d: 0 };
  for (const t of tin) {
    const rieng = moc && t.gv && t.nguoi && !t.mau && ngayVN(t.ms) - ngayVN(moc) >= 5;
    if (rieng && (!o.rieng || t.ms > o.rieng.ms)) o.rieng = { ms: t.ms, gap: ngayVN(t.ms) - ngayVN(moc) };
    if (!t.gv) kd = { n: 0, d: 0 };
    else if ((t.mau || rieng) && ngayVN(t.ms) !== kd.d) kd = { n: kd.n + 1, d: ngayVN(t.ms) };
    moc = t.ms;
  }
  o.kd = kd;
  const tong = Object.values(xh).reduce((a, c) => a + c, 0);
  if (tong >= 3) o.xh = Object.entries(xh).sort((a, c) => c[1] - a[1])[0][0];
  const gop = (moi, cu2, n) => { const m = new Map(); for (const x of [...moi, ...(cu2 || [])]) m.set(x.ms + "|" + (x.ma || x.ai), x); return [...m.values()].sort((a, b) => b.ms - a.ms).slice(0, n); };
  o.ev = gop(ev, cu?.ev, 8); o.dh = gop(dh, cu?.dh, 12).filter((x) => Date.now() - x.ms < 60 * 864e5);
  o.doc = Math.max(moiNhat, cu?.doc || 0); o.luc = Date.now();
  return o;
}

async function capNhatTu(tuGiay) {
  const ds = new Map(); let until = Math.floor(Date.now() / 1000) + 60, dung = 0;
  for (let vong = 0; vong < 300; vong++) {
    const b = await get(`https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(PID)}/conversations?fields=id,updated_at&since=${tuGiay}&until=${until}&page_access_token=${encodeURIComponent(TK)}`);
    const all = (b?.conversations ?? []).filter((c) => c?.id); if (!all.length) break;
    const moi = all.filter((c) => !ds.has(c.id)); for (const c of moi) ds.set(c.id, utcMs(c.updated_at));
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0; until = Math.min(until - 1, Math.floor(Math.min(...all.map((c) => utcMs(c.updated_at))) / 1000));
    if (until < tuGiay) break;
  }
  return [...ds].filter(([, t]) => t >= tuGiay * 1000).map(([id]) => id);
}

// 29/11 thầy: chỉ nhắc học viên thật sự đang học ⇒ chỉ lấy hội thoại mang tag HỌC VIÊN (id 144) trên Pancake, đọc lại mỗi 30 phút.
const TAG_HV = 144, TAG_PHUT = 30;
async function dsTagHV() {
  const m = new Set(); let until = Math.floor(Date.now() / 1000) + 60, dung = 0; const TU = Math.floor(Date.UTC(2023, 0, 1) / 1000);
  for (let vong = 0; vong < 2000; vong++) {
    const b = await get(`https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(PID)}/conversations?tags=${TAG_HV}&since=${TU}&until=${until}&page_access_token=${encodeURIComponent(TK)}`);
    if (!b) return null;
    const all = (b.conversations ?? []).filter((c) => c?.id); if (!all.length) break;
    const moi = all.filter((c) => !m.has(c.id)); for (const c of moi) if ((c.tags ?? []).some((t) => +(t?.id ?? t) === TAG_HV)) m.add(c.id);
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0; until = Math.min(until - 1, Math.floor(Math.min(...all.map((c) => utcMs(c.updated_at))) / 1000));
    if (until < TU) break;
  }
  return [...m];
}

const docDem = () => { try { return JSON.parse(fs.readFileSync(F_DEM)); } catch { return { hoi: {}, lanCuoi: 0 }; } };
const P_DEM = fileURLToPath(F_DEM);
const ghiDem = (d) => { fs.writeFileSync(P_DEM + ".tam", JSON.stringify(d)); fs.renameSync(P_DEM + ".tam", P_DEM); };

async function mot(lap) {
  const dem = docDem(), batDau = Math.floor(Date.now() / 1000);
  if (!dem.tagHV || Date.now() - dem.tagHV.luc > TAG_PHUT * 60e3) { const ds = await dsTagHV(); if (ds && ds.length) { dem.tagHV = { luc: Date.now(), ds }; ghiDem(dem); console.log(`tag HỌC VIÊN: ${ds.length} hội thoại`); } }
  const act = hocVienDangHoc(), tag = dem.tagHV ? new Set(dem.tagHV.ds) : null;
  if (tag) for (const c of [...act.keys()]) if (!tag.has(c)) act.delete(c);
  let can = [...act.keys()].filter((c) => !dem.hoi[c] || dem.hoi[c].v !== BAN);
  if (lap && dem.lanCuoi) { const moi = await capNhatTu(dem.lanCuoi - 120); can = [...new Set([...can, ...moi.filter((c) => act.has(c))])]; }
  const gioi = Number((process.argv.find((a) => a.startsWith("--thu=")) || "").slice(6)) || 0; if (gioi) can = can.slice(0, gioi);
  let ok = 0, loi = 0;
  for (const [j, c] of can.entries()) {
    const h = dem.hoi[c], cu = h?.v === BAN ? h : null;
    // bản cũ (v2) ⇒ đọc lại trang tin mới nhất để có ev/dh, giữ các mốc đã biết (lần nhắc theo mẫu, ghi chú…)
    const r = await doc(c, cu ?? (h && h.v >= 2 ? { ...h, doc: 0, ev: [], dh: [] } : null), cu ? 2 : 4);
    if (r) { dem.hoi[c] = r; ok++; } else loi++;
    if ((j + 1) % 50 === 0) { ghiDem(dem); console.log(`… ${j + 1}/${can.length}`); }
  }
  dem.lanCuoi = batDau; dem.dangHoc = act.size; ghiDem(dem);
  const co = Object.keys(dem.hoi).filter((c) => act.has(c));
  console.log(`${new Date().toLocaleTimeString("vi-VN")} nhắc trả bài: đọc ${ok} hội thoại${loi ? `, lỗi ${loi}` : ""} · đang học ${act.size} hội thoại, đã có ${co.length} · từng được nhắc ${co.filter((c) => dem.hoi[c].nh).length} · ghi chú không nhắc ${co.filter((c) => dem.hoi[c].khong?.length).length} · ghi chú có dãy câu ${co.filter((c) => dem.hoi[c].gc).length}`);
}

const lap = process.argv.includes("--lap");
await mot(lap);
if (lap) for (;;) { await sleep(LAP_PHUT * 60e3); try { await mot(true); } catch (e) { console.log("lỗi lượt quét:", e.message); } }
