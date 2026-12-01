// 30/11 thầy: bỏ ghi chú Pancake dài, nhưng MÃ KHOÁ vẫn phải nằm trong ghi chú (tìm học viên trên Pancake, máy nối hồ sơ ↔ hội thoại).
// Máy soát mọi khoá đang chạy / chưa kích hoạt: ghi chú Pancake của học viên có mã khoá chưa. CHỈ ĐỌC Pancake, không ghi ghi chú, không gửi tin.
// Thiếu ⇒ web Hồ sơ hiện việc "Thiếu mã khoá trên Pancake"; mở hội thoại thì thẻ học viên có nút điền sẵn dòng mã vào ô ghi chú, người nhấn Enter.
// Ghi data-private/ho-so-hoc-vien/thieu-ma.json (web tự đọc). Không lưu chữ ghi chú, chỉ lưu mã tìm thấy.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";
import { layTinNhan } from "./pancake.mjs";

const D_HS = new URL("../data-private/ho-so-hoc-vien/", import.meta.url);
const P = fileURLToPath(new URL("thieu-ma.json", D_HS));
const P_QUET = fileURLToPath(new URL("thieu-ma-quet.json", D_HS)); // hội thoại mới cập nhật: chỉ mã khoá + gmail thấy trong ghi chú
export const P_NOI_THEM = fileURLToPath(new URL("noi-them.json", D_HS)); // thẻ học viên tự tìm được mã trong ghi chú (hội thoại → mã)
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / 864e5);
const docJ = (u, mac) => { try { return JSON.parse(fs.readFileSync(u)); } catch { return mac; } };
const ghiJ = (p, o) => { fs.writeFileSync(p + ".tam", JSON.stringify(o)); fs.renameSync(p + ".tam", p); };
const strip = (s) => String(s ?? "").replace(/<[^>]+>/g, " ");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Khoá cần có mã trên Pancake: đang học / bảo lưu / đã hẹn (chưa hết hạn), hoặc chưa kích hoạt đăng ký trong 6 tháng.
export const canMa = (x, T) => x.sd == null ? x.rd != null && T - x.rd <= 183 : x.ed != null && x.ed >= T;

// Danh sách hội thoại Page lớn cập nhật từ `tu` (giây), kèm ghi chú. Pancake trả 60 hội thoại/lượt.
let cuoi = 0;
async function lay(u) {
  for (let i = 1; i <= 4; i++) {
    const w = cuoi + 450 - Date.now(); if (w > 0) await sleep(w); cuoi = Date.now();
    const r = await fetch(u).catch(() => ({ status: 0 }));
    if (r.status === 429 || r.status >= 500 || r.status === 0) { await sleep(2000 * i); continue; }
    const b = await r.json().catch(() => null);
    if (!r.ok || b?.success === false) throw new Error(`Pancake HTTP ${r.status}`);
    return b;
  }
  throw new Error("Pancake không phản hồi");
}
async function quetMoi(tu, toiDaLuot = 80) {
  const id = env.PANCAKE_PAGE_LON_ID, tk = env.PANCAKE_PAGE_LON_TOKEN, ra = {};
  if (!id || !tk) return ra;
  let until = Math.floor(Date.now() / 1000) + 60, dung = 0;
  for (let luot = 0; luot < toiDaLuot; luot++) {
    const b = await lay(`https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(id)}/conversations?since=${tu}&until=${until}&page_access_token=${encodeURIComponent(tk)}`);
    const all = (b?.conversations ?? []).filter((c) => c?.id);
    if (!all.length) break;
    const moi = all.filter((c) => !ra[c.id]);
    for (const c of moi) {
      const n = ((c.page_customer ?? {}).notes ?? []).filter((x) => x && !x.removed_at).map((x) => strip(x.message)).join(" \n ");
      ra[c.id] = { ma: [...new Set(n.match(/\b[A-Z]\d{5}\b/g) ?? [])], gm: [...new Set((n.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []).map((x) => x.toLowerCase()))] };
    }
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0;
    const minT = Math.min(...all.map((c) => Math.floor(Date.parse(String(c.updated_at).replace(/(\.\d+)?$/, "Z")) / 1000)));
    until = Math.min(until - 1, minT);
    if (until < tu) break;
  }
  return ra;
}

// Mã khoá có trong ghi chú hội thoại này không (đọc 1 lượt tin, ghi chú đi kèm).
async function coMa(conv, ma) {
  const { meta } = await layTinNhan(conv, 1);
  const ds = (meta?.ghiChu || []).map((n) => n.text).join(" ");
  return { co: new RegExp(`\\b${ma}\\b`).test(ds), ma: [...new Set(ds.match(/\b[A-Z]\d{5}\b/g) ?? [])] };
}

let dangChay = false;
export async function chayMot(log = () => {}, { kiemToiDa = 250 } = {}) {
  if (dangChay) return null; dangChay = true;
  try {
    const T = ngayVN(Date.now());
    const k = docJ(new URL("the-hoc-vien.json", D_HS), null); if (!k) return null;
    const noi = docJ(new URL("noi-pancake.json", D_HS), {}), them = docJ(P_NOI_THEM, {}), cu = docJ(P, { ds: {} });
    // 1) hội thoại mới cập nhật kể từ lần trước (lần đầu: từ 26/11, ngày bản quét toàn bộ)
    const q = docJ(P_QUET, { den: Math.floor(Date.UTC(2026, 10, 25, 17) / 1000), conv: {} });
    const batDau = Math.floor(Date.now() / 1000);
    try { Object.assign(q.conv, await quetMoi(q.den - 3600)); q.den = batDau; ghiJ(P_QUET, q); }
    catch (e) { log("thiếu mã: chưa quét được hội thoại mới · " + String(e.message || e).slice(0, 60)); }
    const theoMa = new Map(), theoGm = new Map();
    for (const [c, x] of Object.entries(q.conv)) { for (const m of x.ma) theoMa.set(m, c); for (const g of x.gm) { if (!theoGm.has(g)) theoGm.set(g, new Set()); theoGm.get(g).add(c); } }
    for (const [c, ds] of Object.entries(them)) for (const m of ds) if (!theoMa.has(m)) theoMa.set(m, c);
    // 2) xét từng khoá
    const ds = {}, dem = { tong: 0, co: 0, thieu: 0, chua_noi: 0, nho: 0 };
    let kiem = 0;
    for (const [key, x] of Object.entries(k.the)) {
      if (!canMa(x, T)) continue;
      dem.tong++;
      const ma = x.ma, n = noi[key] || noi[ma];
      if (theoMa.has(ma)) { dem.co++; continue; } // ghi chú mới quét có mã
      if (n && n.cach === "mã") { dem.co++; continue; } // bản quét toàn bộ 27/11: ghi chú có mã
      let conv = n?.conv || null, page = n?.page || "LON", cach = n?.cach || "";
      if (!conv && x.gm && theoGm.get(x.gm)?.size === 1) { conv = [...theoGm.get(x.gm)][0]; cach = "gmail"; page = "LON"; }
      if (!conv) { ds[key] = { tt: "chua_noi" }; dem.chua_noi++; continue; }
      if (page !== "LON") { ds[key] = { tt: "thieu", conv, page, cach }; dem.thieu++; dem.nho++; continue; } // page nhỏ: máy chưa đọc được ghi chú
      // đã nối mà ghi chú chưa thấy mã ⇒ đọc lại ghi chú (đã bấm Enter thì hết thiếu)
      const truoc = cu.ds?.[key];
      if (kiem < kiemToiDa && !(truoc && truoc.luc && Date.now() - truoc.luc < 25 * 60e3)) {
        kiem++;
        try { const r = await coMa(conv, ma); if (r.co) { dem.co++; q.conv[conv] = { ma: r.ma, gm: q.conv[conv]?.gm || [] }; continue; } }
        catch { /* đọc lỗi: giữ kết quả cũ */ }
        ds[key] = { tt: "thieu", conv, page, cach, luc: Date.now() };
      } else ds[key] = { ...(truoc || {}), tt: "thieu", conv, page, cach, luc: truoc?.luc || Date.now() };
      dem.thieu++;
    }
    if (kiem) ghiJ(P_QUET, q);
    ghiJ(P, { luc: Date.now(), ngay: T, dem, ds });
    log(`thiếu mã khoá trên Pancake: ${dem.thieu} khoá thiếu, ${dem.chua_noi} chưa tìm được hội thoại / ${dem.tong} khoá đang chạy · đọc lại ${kiem} ghi chú`);
    return dem;
  } finally { dangChay = false; }
}

// Thẻ học viên tự tìm được mã trong ghi chú (hội thoại chưa có trong bảng nối) ⇒ nhớ lại, lần soát sau coi là đã có.
export function nhoNoiThem(conv, ma) {
  if (!/^\d+_\d+$/.test(String(conv)) || !Array.isArray(ma) || !ma.length) return;
  const o = docJ(P_NOI_THEM, {}), cu = o[conv] || [], moi = [...new Set([...cu, ...ma.filter((m) => /^[A-Z]\d{5}$/.test(m))])];
  if (moi.length === cu.length) return;
  o[conv] = moi; try { ghiJ(P_NOI_THEM, o); } catch {}
}

// Hội thoại này có khoá nào thiếu mã trong ghi chú (thẻ học viên dùng để hiện nút điền sẵn).
export function thieuCuaConv(conv) {
  const o = docJ(P, { ds: {} });
  return Object.entries(o.ds || {}).filter(([, x]) => x.tt === "thieu" && x.conv === conv).map(([k]) => k);
}

export function batThieuMa(log = () => {}) {
  const lan = async () => {
    const g = new Date(Date.now() + 7 * 3600e3), h = g.getUTCHours() + g.getUTCMinutes() / 60;
    if (h < 7 || h > 22.5) return;
    try { await chayMot(log); } catch (e) { log("thiếu mã: lỗi " + String(e.message || e).slice(0, 80)); }
  };
  setTimeout(lan, 4 * 60e3).unref?.(); setInterval(lan, 30 * 60e3).unref?.();
}
