// Đề xuất học viên có thể cần bảo lưu, đọc từ Pancake. CHỈ ĐỌC: không gửi tin, không gắn tag, không đổi trạng thái đọc.
// Chỉ xét TIN HỌC VIÊN GỬI trong 3 ngày gần nhất (founder chốt 27/11: đỡ nhiễu).
// Hai nguồn:
//   1. Từ khoá trong tin học viên: xin bảo lưu / tạm dừng; chuyện lớn (tai nạn, nhập viện, tang, lũ lụt…); bận lớn (sinh con, đi xa, đàn hỏng…).
//   2. "Cần lưu ý" Trợ lý đã đọc sẵn (data-private/luu-y): chỉ lấy loại liên quan và ngày trong 3 ngày.
// Ra: data-private/ho-so-hoc-vien/de-xuat-bl.json (trang Hồ sơ học viên tự đọc lại mỗi phút khi mở qua 127.0.0.1).
// Chạy 1 lần:      node scripts/ho-so/quet-de-xuat-bao-luu.mjs
// Chạy liên tục:   node scripts/ho-so/quet-de-xuat-bao-luu.mjs --lap      (mỗi 3 phút chỉ đọc hội thoại có tin mới)
// Chỉ in số đếm, không in tên, không in nội dung tin.
// 13/12 (thầy giao chat GIÁO VIÊN, luật 12/12 "học viên đang bảo lưu mà gửi bài"): cùng lượt đọc này ghi thêm NGÀY GỬI BÀI CUỐI
// của học viên theo hội thoại (trường "bai": "page|conv" → ms). Web Hồ sơ so với đợt bảo lưu đang chạy để GV hỏi huỷ kỳ / kết thúc hôm nay.
// Không dựng lượt quét mới (chủ trương "một lượt đọc, nhiều việc" 11/12).
import { env } from "../../lib/ai.mjs";
import fs from "node:fs";

const SO_NGAY = 3, LAP_PHUT = 3;
const D = new URL("../../data-private/ho-so-hoc-vien/", import.meta.url);
const F_RA = new URL("de-xuat-bl.json", D);
const D_LUU_Y = new URL("../../data-private/luu-y/", import.meta.url);
const PAGE = { LON: [env.PANCAKE_PAGE_LON_ID, env.PANCAKE_PAGE_LON_TOKEN], NHO: [env.PANCAKE_PAGE_NHO_ID, env.PANCAKE_PAGE_NHO_TOKEN] };

// Hội thoại → các mã khoá học (một học viên có thể có nhiều mã qua các lần gia hạn)
const NOI = JSON.parse(fs.readFileSync(new URL("noi-pancake.json", D)));
const MA_CUA = new Map();
for (const [ma, v] of Object.entries(NOI)) { const k = v.page + "|" + v.conv; if (!MA_CUA.has(k)) MA_CUA.set(k, []); MA_CUA.get(k).push(ma); }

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
const gioVN = (ms) => { const d = new Date(ms + 7 * 3600e3), p = (n) => String(n).padStart(2, "0"); return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`; };
const bo = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
const LINK_CLIP = /drive\.google|youtu\.?be|tiktok|facebook\.com\/.*video|fb\.watch|instagram\.com\/(reel|p)\//i; // như máy quét nhắc trả bài
const sach = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/* ===== Luật từ khoá =====
   co: so trên chữ CÓ dấu (để phân biệt mất/mắt, mổ/mở, lũ/lu…); kd: so trên chữ đã BỎ dấu (học viên hay gõ không dấu).
   bo: câu khớp mấy mẫu này thì bỏ (vd "hết bảo lưu rồi" là quay lại học, không phải xin). */
const LUAT = [
  { nhom: "xin", loai: "Xin bảo lưu",
    kd: /\bbao luu\b|\btam (dung|ngung|nghi|hoan)\b|\bxin (nghi|dung|ngung|hoan)\b|\b(dung|ngung|hoan) (hoc|khoa|lai)\b|\bnghi (hoc )?(mot|1|vai|it|may|2|hai) (thoi gian|tg|tuan|thang|bua)\b|\bnghi (hoc )?(mot )?(it )?lau\b|\bpause\b/,
    bo: /\bkhong can (phai )?bao luu\b|\bhoan nop\b|\b(het|xong|ket thuc|mo lai|quay lai|tiep tuc) (bao luu|hoc)\b|\bbao luu (xong|het)\b|\bhoc lai\b|\b(quay|tro) lai\b/ },
  { nhom: "lon", loai: "Sức khoẻ · tai nạn",
    kd: /\btai nan\b|\b(dung|dam|te|nga|lat|va) xe\b|\bva cham\b|\bgay (tay|chan|xuong|co|vai)\b|\bbo bot\b|\b(nhap|nam|vao|di) vien\b|\bbenh vien\b|\bcap cuu\b|\bphau thuat\b|\bchan thuong\b|\bung thu\b|\bsot xuat huyet\b|\b(om|benh|dau) nang\b|\bdot quy\b|\btai bien\b|\bnhoi mau\b|\bhoa tri\b|\bxa tri\b/,
    co: /\bmổ\b|\bmổ (ruột|tim|mắt|chân|tay)/ },
  { nhom: "lon", loai: "Tang",
    kd: /\bqua doi\b|\b(dam|chiu|de|co) tang\b|\bdam ma\b|\btang le\b/,
    co: /(bố|ba|cha|mẹ|má|ông|bà|chồng|vợ|con|anh|chị|em|cậu|dì|chú|bác|cô)( (của )?(em|mình|tôi|con|tớ|nội|ngoại|trai|gái))*( (vừa|mới|đã|bị))* (mất|qua đời|đi xa|ra đi)\b/ },
  { nhom: "lon", loai: "Thiên tai · nhà cửa",
    kd: /\bngap (nuoc|lut|het|nha|sau)\b|\blu lut\b|\b(bi|nuoc|mua) lu\b|\blu (cuon|quet|ve|to)\b|\bchay nha\b|\bsat lo\b|\bmua bao\b|\bcuon troi\b|\bhoa hoan\b/,
    co: /\blũ\b|\blụt\b|\bngập\b|\bbão\b|\bsạt lở\b|\bcháy nhà\b|\bho[aả] hoạn\b|\bmất nhà\b|\bnước cuốn\b|\bcuốn trôi\b/ },
  { nhom: "ban", loai: "Gia đình · việc lớn",
    kd: /\bsinh (con|em be|be|non)\b|\bde (con|em be)\b|\b(mang|co) bau\b|\bbau bi\b|\bthai (ki|ky)\b|\bo cu\b|\bdam cuoi\b|\b(lam|to chuc) dam cuoi\b|\bchuyen nha\b|\bchuyen (cong tac|viec)\b|\bdi cong tac\b|\bdi (xa|nuoc ngoai|du hoc|xuat khau)\b|\bve que\b|\b(on|dang|di|sap) thi\b|\bmua thi\b|\bnghia vu quan su\b|\bnhap ngu\b|\bdi bo doi\b/ },
  { nhom: "ban", loai: "Đàn hỏng · không có đàn",
    kd: /\b(dan|piano|organ) (cua )?(em |minh |e |nha em )?(bi |da )?(hong|hu|loi|chet|liet)\b|\b(hong|hu|ban|mat|chua co|khong co|ko co|k co) dan\b|\bmang dan (di )?sua\b|\bsua dan\b/ },
  { nhom: "ban", loai: "Rất bận",
    kd: /\b(qua|rat|dang|bi|that su|cuc ki|cuc ky) ban\b|\bban (qua|lam|nhieu|viec|du an|cong viec)\b|\b(khong|ko|k|chang) (co|con) (thoi gian|tg|time)\b|\bkhong sap xep duoc\b/ },
];
const UU_TIEN = { xin: 0, lon: 1, ban: 2 };
const GV_DA_BL = /bao luu (cho )?(minh|em|e|chi|c|anh|a|ban|con|co|chu)? ?(tu|bat dau|them|den)\b|\bda bao luu\b|\bbao luu (\d+|mot|hai|ba) (ngay|tuan|thang)\b.*\b(tu|den|toi)\b/;
const AI_DA_BL = /(thầy|gv|giáo viên)( đã)? (xác nhận|đồng ý|bảo lưu)|đã bảo lưu|đã được bảo lưu/i;

function trich(goc, idx) {
  // Lấy câu chứa chỗ khớp, tối đa ~170 chữ
  const s = goc.replace(/\s+/g, " ").trim();
  if (s.length <= 170) return s;
  let a = Math.max(0, idx - 70), b = Math.min(s.length, a + 170);
  const d = s.lastIndexOf(". ", idx); if (d >= 0 && d > idx - 110) { a = d + 2; b = Math.min(s.length, a + 170); }
  return (a > 0 ? "…" : "") + s.slice(a, b).trim() + (b < s.length ? "…" : "");
}
function soLuat(goc) {
  const thuong = goc.toLowerCase(), kd = bo(thuong).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ");
  const ra = [];
  // Tin mẫu của Page bị bắn hàng loạt (không có tên nhân viên) thì bỏ: có "chính sách bảo lưu" kèm thời hạn khoá
  if (/chinh sach bao luu/.test(kd) && (goc.length > 250 || /thoi han la/.test(kd))) return ra;
  for (const L of LUAT) {
    let m = L.kd && L.kd.exec(kd), idx = -1;
    if (m && L.bo && L.bo.test(kd) && !/\bxin (bao luu|nghi)\b|\bmuon (bao luu|tam)\b|\bbao luu (giup|cho|duoc)\b/.test(kd)) m = null;
    if (m) idx = Math.round((m.index / Math.max(1, kd.length)) * goc.length);
    else if (L.co) { const c = L.co.exec(thuong); if (c) idx = c.index; }
    if (idx >= 0) ra.push({ nhom: L.nhom, loai: L.loai, cau: trich(goc, idx) });
  }
  return ra;
}

/* ===== Đọc Pancake ===== */
async function hoiThoaiCapNhat(page, tuGiay) {
  const [pid, tk] = PAGE[page]; const ds = new Map(); let until = Math.floor(Date.now() / 1000) + 60, dung = 0;
  for (let vong = 0; vong < 400; vong++) {
    const b = await get(`https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(pid)}/conversations?fields=id,updated_at&since=${tuGiay}&until=${until}&page_access_token=${encodeURIComponent(tk)}`);
    const all = (b?.conversations ?? []).filter((c) => c?.id);
    if (!all.length) break;
    const moi = all.filter((c) => !ds.has(c.id)); for (const c of moi) ds.set(c.id, utcMs(c.updated_at));
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0;
    until = Math.min(until - 1, Math.floor(Math.min(...all.map((c) => utcMs(c.updated_at))) / 1000));
    if (until < tuGiay) break;
  }
  return [...ds].filter(([, t]) => t >= tuGiay * 1000).map(([id]) => id);
}
async function tinHocVien(page, conv, tuMs) {
  const [pid, tk] = PAGE[page]; let count = 0; const ra = [];
  for (let l = 0; l < 4; l++) {
    const b = await get(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(pid)}/conversations/${encodeURIComponent(conv)}/messages?page_access_token=${encodeURIComponent(tk)}` + (count ? `&current_count=${count}` : ""));
    const arr = Array.isArray(b?.messages) ? b.messages : [];
    for (const m of arr) {
      const f = m.from ?? {}, ms = utcMs(m.inserted_at);
      if (!(ms >= tuMs)) continue;                              // trong cửa sổ 3 ngày
      const txt = sach(m.original_message ?? m.message).trim(), gv = !!(f.uid || f.id === pid);
      const clip = !gv && ((m.attachments ?? []).some((a) => a?.type === "video") || LINK_CLIP.test(txt));
      if (txt || clip) ra.push({ id: m.id, ms, txt, gv, ...(clip ? { clip: 1 } : {}) });
    }
    count += arr.length;
    if (arr.length < 25 || Math.min(...arr.map((m) => utcMs(m.inserted_at))) < tuMs) break;
  }
  return ra;
}

/* ===== "Cần lưu ý" Trợ lý đã đọc ===== */
const LOAI_AI = { "Bảo lưu/tạm dừng": ["xin", "Xin bảo lưu"], "Sức khoẻ/tai nạn/nhập viện": ["lon", "Sức khoẻ · tai nạn"], "Tang/mất mát": ["lon", "Tang"], "Gia đình/tình cảm": ["ban", "Gia đình · việc lớn"] };
function tuTroLy(tuNgay) {
  const ra = new Map(); let n = 0;
  if (!fs.existsSync(D_LUU_Y)) return ra;
  for (const f of fs.readdirSync(D_LUU_Y)) {
    if (!f.endsWith(".json")) continue;
    const conv = f.slice(0, -5), k = "LON|" + conv; if (!MA_CUA.has(k)) continue;
    let o; try { o = JSON.parse(fs.readFileSync(new URL(f, D_LUU_Y))); } catch { continue; }
    for (const x of o.ds ?? []) {
      const l = LOAI_AI[x.loai]; if (!l) continue;
      if (/Đã xử lý xong|Đã qua/.test(x.tinh_trang || "")) continue;
      const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(x.ngay || ""); if (!m) continue;
      const d = Math.floor(Date.UTC(+m[3], +m[2] - 1, +m[1]) / 864e5); if (d < tuNgay) continue;
      if (!ra.has(k)) ra.set(k, []);
      ra.get(k).push({ d, t: x.ngay.slice(0, 5), nhom: l[0], loai: l[1], cau: String(x.tom_tat || "").slice(0, 220), nguon: "ai", ...(AI_DA_BL.test(x.tom_tat || "") ? { xong: 1 } : {}) }); n++;
    }
  }
  return ra;
}

/* ===== Gom và ghi ===== */
let KQ = new Map(); // "page|conv" → [tin khớp]
const BAI = new Map(); // "page|conv" → ms lần học viên gửi bài (clip) gần nhất máy thấy
if (fs.existsSync(F_RA)) { try { const o = JSON.parse(fs.readFileSync(F_RA)); for (const x of o.ds ?? []) KQ.set(x.page + "|" + x.conv, x.tin.filter((t) => t.nguon !== "ai")); for (const [k, v] of Object.entries(o.bai ?? {})) BAI.set(k, v); } catch {} }
const GIU_BAI = 120; // ngày giữ dấu gửi bài (đợt bảo lưu dài nhất ~90 ngày)

function ghi(soHoiThoai, lan) {
  const tuNgay = ngayVN(Date.now()) - (SO_NGAY - 1);
  const ai = tuTroLy(tuNgay);
  const ds = [];
  for (const k of new Set([...KQ.keys(), ...ai.keys()])) {
    const tin = [...(KQ.get(k) ?? []).filter((t) => t.d >= tuNgay), ...(ai.get(k) ?? [])];
    if (!tin.length) continue;
    tin.sort((a, b) => UU_TIEN[a.nhom] - UU_TIEN[b.nhom] || b.d - a.d || String(b.t).localeCompare(String(a.t)));
    const [page, conv] = k.split("|");
    ds.push({ ma: MA_CUA.get(k), page, conv, tin: tin.slice(0, 6) });
  }
  for (const [k, v] of BAI) if (ngayVN(v) < tuNgay - GIU_BAI) BAI.delete(k);
  const ra = { luc: new Date().toISOString(), soNgay: SO_NGAY, tuNgay, docHoiThoai: soHoiThoai, lan, ds, bai: Object.fromEntries(BAI) };
  fs.writeFileSync(new URL("de-xuat-bl.json.tmp", D), JSON.stringify(ra));
  fs.renameSync(new URL("de-xuat-bl.json.tmp", D), F_RA);
  const dem = { xin: 0, lon: 0, ban: 0 }; for (const x of ds) dem[x.tin[0].nhom]++;
  console.log(`${new Date().toLocaleTimeString("vi-VN")} · đọc ${soHoiThoai} hội thoại · đề xuất ${ds.length} học viên (xin BL ${dem.xin}, chuyện lớn ${dem.lon}, bận ${dem.ban}) · dấu gửi bài ${BAI.size}`);
}

async function quet(tuGiay, lan) {
  const tuMs = (ngayVN(Date.now()) - (SO_NGAY - 1)) * 864e5 - 7 * 3600e3; // 0h ngày đầu cửa sổ, giờ VN
  let doc = 0;
  for (const page of Object.keys(PAGE)) {
    if (!PAGE[page][0] || !PAGE[page][1]) continue;
    const ids = (await hoiThoaiCapNhat(page, tuGiay)).filter((id) => MA_CUA.has(page + "|" + id));
    for (const conv of ids) {
      const tin = await tinHocVien(page, conv, tuMs); doc++;
      const khop = [];
      // GV đã báo ngày bảo lưu sau tin học viên (câu GV hay dùng: "thầy bảo lưu cho mình từ ngày …")
      const gvBaoBL = tin.filter((m) => m.gv && GV_DA_BL.test(bo(m.txt.toLowerCase()))).map((m) => m.ms);
      for (const m of tin) if (m.clip) { const k = page + "|" + conv; if (!(BAI.get(k) >= m.ms)) BAI.set(k, m.ms); }
      for (const m of tin) if (!m.gv) for (const h of soLuat(m.txt)) khop.push({ d: ngayVN(m.ms), t: gioVN(m.ms), ...h, nguon: "tin", id: m.id, ...(gvBaoBL.some((x) => x > m.ms) ? { xong: 1 } : {}) });
      // mỗi loại giữ tin mới nhất
      const theoLoai = new Map(); for (const x of khop.sort((a, b) => b.d - a.d || b.t.localeCompare(a.t))) if (!theoLoai.has(x.loai)) theoLoai.set(x.loai, x);
      if (theoLoai.size) KQ.set(page + "|" + conv, [...theoLoai.values()]); else KQ.delete(page + "|" + conv);
      if (lan === "dau" && doc % 100 === 0) console.log(`  … đã đọc ${doc} hội thoại`);
    }
  }
  ghi(doc, lan);
}

if (process.argv.includes("--thu-luat")) { for (const c of process.argv.slice(3)) console.log(JSON.stringify(soLuat(c).map((x) => x.loai)), "<=", c); process.exit(0); }
const batDau = Math.floor(Date.now() / 1000);
await quet(Math.floor(((ngayVN(Date.now()) - (SO_NGAY - 1)) * 864e5 - 7 * 3600e3) / 1000), "dau");
if (process.argv.includes("--lap")) {
  let moc = batDau - 60;
  for (;;) {
    await sleep(LAP_PHUT * 60e3);
    const bay = Math.floor(Date.now() / 1000);
    try { await quet(moc, "lap"); moc = bay - 60; } catch (e) { console.log("Lỗi lượt này, thử lại lượt sau:", String(e.message).slice(0, 80)); }
  }
}
