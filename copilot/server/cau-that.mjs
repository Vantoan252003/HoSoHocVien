// 04/12/2026 (anh Dũng chốt, DL-054): bản "Sửa bài" CHỈ DÙNG CÂU THẬT của các thầy. Không AI nào viết câu.
// - Kho: data-private/ref-sua-bai/so-thuoc/cau-that.txt (soát bằng scripts/so-thuoc/cau-that/soat.py). Đổi file là có hiệu lực ngay.
// - Code chọn câu theo đúng điều thầy bấm, điền cách gọi, ngày hẹn, phần giao. Chữ thầy gõ ở ô lỗi được nối nguyên văn sau câu chỉ lỗi.
// - Xoay: cùng một ô (một vấn đề) thì 3 phiên liền nhau nhận 3 câu khác nhau, phiên thứ 4 mới được quay lại câu đầu ("xoayCauThat" trong cau-hinh.json).
// - Không có câu thật cho một điều thì KHÔNG bịa: bỏ câu đó và báo ở "thieu" để thầy tự gõ hoặc thêm ref.
import { readFileSync, writeFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { noiDungT, timBai, timLoi, SO_THUOC, DIEM_TOT, LOI_TAY, xepLoi } from "./so-thuoc.mjs";
import { boiCanhVietC, tinKem, ngayHen, GOI_LON, GOI_TRE } from "./prompts.mjs";
import { clipDaChon, DAU_CLIP } from "./gallery.mjs";
import { maHv } from "./nho-cau.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), ".."), DIR = join(ROOT, "data-private", "ref-sua-bai", "so-thuoc");
const F_KHO = join(DIR, "cau-that.txt"), F_NHO = join(DIR, "cau-that-da-dung.json"), F_CH = join(ROOT, "data-private", "cau-hinh.json");
const docJ = (f, d) => { try { return JSON.parse(readFileSync(f, "utf8")) ?? d; } catch { return d; } };
export const XOAY = 3, GIO_CUNG_PHIEN = 6;

/** Đọc kho chữ → { ô: [{ q, n (mã phiên), than, kinh, neu, tru }] } */
export function docKhoThat(chu) {
  const kho = {}; let o = null;
  for (const dong of String(chu || "").split("\n")) {
    const l = dong.trim(); if (!l || l.startsWith("#")) continue;
    if (l.startsWith("[")) { o = l.slice(1, -1); kho[o] ??= []; continue; }
    const [n, q, dk = ""] = l.split(" | ").map((x) => x.trim()); if (!o || !q) continue;
    const rx = (k) => (dk.startsWith(k + ":") ? new RegExp(dk.slice(k.length + 1), "i") : null);
    kho[o].push({ q, n, than: dk === "than" || /kkk|:\)\)/.test(q), kinh: /(^|[^\p{L}])(dạ|ạ)(?!\p{L})/iu.test(q), neu: rx("neu"), tru: rx("tru") });
  }
  return kho;
}
let KHO = null, MOC = -1;
export function khoThat() { let m = 0; try { m = statSync(F_KHO).mtimeMs; } catch { /* máy không có kho */ } if (m !== MOC) { MOC = m; try { KHO = docKhoThat(readFileSync(F_KHO, "utf8")); } catch { KHO = null; } } return KHO; }
/** Bật khi máy có kho và cau-hinh.json không ghi "cauThat": false. */
export const batCauThat = () => docJ(F_CH, {}).cauThat !== false && !!khoThat();
const soXoay = () => { const n = docJ(F_CH, {}).xoayCauThat; return Number.isInteger(n) && n >= 1 && n <= 20 ? n : XOAY; };

/**
 * Chọn tối đa k câu ở một ô. lich[ô] = các phiên đã dùng ô này, cũ → mới: [{ hv, luc, q: [câu] }].
 * Câu đã dùng ở (xoay − 1) phiên gần nhất của HỌC VIÊN KHÁC hoặc phiên khác thì nghỉ. Viết lại cho cùng học viên trong 6 giờ vẫn là phiên đó, và ưu tiên câu khác.
 * tuyChon: mọi câu đang nghỉ thì không lấy câu nào (dùng cho câu không bắt buộc), thay vì lặp lại câu lâu nhất chưa dùng.
 * k bị hạ để không làm hỏng luật xoay (ô 4 câu thì mỗi phiên chỉ lấy 1).
 */
export function chonCau(ds, lichO = [], { k = 1, xoay = XOAY, hv = "", bayGio = Date.now(), rnd = Math.random, bo = new Set(), tuyChon = false } = {}) {
  const ok = ds.filter((c) => !bo.has(c.q)); if (!ok.length) return [];
  const cung = (p) => p.hv === hv && bayGio - p.luc <= GIO_CUNG_PHIEN * 36e5;
  const truoc = lichO.filter((p) => !cung(p)), nay = new Set(lichO.filter(cung).flatMap((p) => p.q));
  const nghi = new Set(truoc.slice(-(xoay - 1) || truoc.length).flatMap((p) => p.q)), cuaHv = new Set(truoc.filter((p) => p.hv === hv).flatMap((p) => p.q));
  const lan = (q) => { for (let i = truoc.length - 1; i >= 0; i--) if (truoc[i].q.includes(q)) return i + 1; return 0; }; // 0 = chưa dùng bao giờ
  const diem = (q) => (xoay > 1 && nghi.has(q) ? 1e6 : 0) + (nay.has(q) ? 1e5 : 0) + (cuaHv.has(q) ? 1e4 : 0) + lan(q);
  const so = Math.max(1, Math.min(k, Math.floor(ok.length / xoay)));
  return ok.map((c) => ({ c, d: diem(c.q), r: rnd() })).filter((x) => !tuyChon || x.d < 1e6).sort((a, b) => a.d - b.d || a.r - b.r).slice(0, so).map((x) => x.c);
}

const sach = (x, n = 300) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const tenGon = (t) => sach(t, 80).replace(/\s*\((CHƯƠNG [IVX]+)\)/i, " $1").replace(/\s*\(.*?\)|!/g, "").replace(/ - HANDEL/i, "").trim();
/** Phần giao, nói như thầy: "4 ô đầu bài X" khi sang bài mới, "4 ô tiếp theo" khi đi tiếp bài đang tập. */
export function phanGiao(form) {
  const ten = sach(form.baiMoi, 80), bai = timBai(ten), b = ten ? `bài ${tenGon(bai?.ten || ten)}` : "", g = form.giao, khac = sach(form.giaoKhac, 80);
  if (khac) return [khac, b].filter(Boolean).join(" ");
  if (b) return ({ 4: "4 ô đầu ", 8: "8 ô đầu ", dong: "dòng đầu ", ca_bai: "cả " }[g] || "") + b;
  return { 4: "4 ô tiếp theo", 8: "8 ô tiếp theo", dong: "dòng tiếp theo", ca_bai: "" }[g] ?? "";
}

/**
 * Ghép một tin chỉ bằng câu thật.
 * opts: cap ("em – thầy"), hvVuaNhan, baiDangTap, than (bool), soClip, clips, lich (sổ xoay, sửa tại chỗ), hv, rnd, bayGio, xoay, kho
 * Trả { bubbles, buoc, nguon: [mã], thieu: [điều kho chưa có câu], dung: {ô: [câu]} }
 */
export function ghepCauThat(form = {}, { cap = "", goiHS = "", hvVuaNhan = "", baiDangTap = "", than = false, soClip = 0, clips = [], lich = {}, hv = "", rnd = Math.random, bayGio = Date.now(), xoay = XOAY, kho = khoThat() } = {}) {
  const dau = String(cap).split(/[ –-]/)[0].toLowerCase(), goi = goiHS || dau; // goiHS (13/12): nguyên chữ trong hồ sơ ("chị Liên", "Bom")
  const biet = !!goiHS || GOI_LON.includes(dau) || GOI_TRE.includes(dau), lon = GOI_LON.includes(dau);
  const nd = noiDungT(form, hvVuaNhan, { soClip, clipGallery: clips }), kq = nd.kq, h = ngayHen(Number(form.hen) || 3), phan = phanGiao(form);
  const bubbles = [], buoc = [], nguon = [], thieu = [], dung = {}, daCo = new Set();
  const dien = (q, vt) => q.replace(/\{hv\}/g, () => goi).replace(/\{ngay\}/g, h.thu === "Chủ nhật" ? "Chủ nhật" : h.thu.toLowerCase()).replace(/\{phan\}/g, phan).replace(/\{vt\}/g, vt);
  const them = (b, t, n) => { bubbles.push(t); buoc.push(b); nguon.push(n); };
  const duoc = (o, vt = "", giu = () => true) => (kho?.[o] || []).filter((c) => (than || !c.than) && (lon || !c.kinh) && (biet || !c.q.includes("{hv}"))
    && (!c.neu || c.neu.test(`${vt} ${baiDangTap}`)) && !(c.tru && c.tru.test(vt)) && giu(c));
  const lay = (b, o, { k = 1, vt = "", noi = false, giu, tuyChon = false } = {}) => { // noi: nối chữ thầy gõ sau câu chỉ lỗi
    const ung = duoc(o, vt, giu); if (ung.length) dung[o] ??= []; // ô có câu mà phiên này bỏ qua vẫn tính là một phiên
    const ds = chonCau(ung, lich[o], { k, xoay, hv, bayGio, rnd, bo: daCo, tuyChon });
    for (const c of ds) { daCo.add(c.q); (dung[o] ??= []).push(c.q); const t = dien(c.q, vt); them(b, noi && vt && !c.q.includes("{vt}") ? `${t.replace(/\s*\^\^?$/, "")}: ${vt}` : t, c.n); }
    return ds.length;
  };
  const thuong = (x) => { const s = sach(x, 160); return /^\p{Lu}(?!\p{Lu})/u.test(s) && !/^(Đô|Rê|Mi|Fa|Sol|La|Si|Do|Re)(?!\p{L})/u.test(s) ? s[0].toLowerCase() + s.slice(1) : s; };

  // 1. CHÀO
  lay("chao", "mo", { giu: (c) => !lon || c.kinh }); for (const ma of nd.dapKhop.slice(0, 1)) if (!lay("chao", `mo.${ma}`)) thieu.push("câu đáp điều học viên vừa nhắn");
  // 2. KHEN: chỉ điều thầy bấm hoặc gõ
  if (nd.loiCu.some((e) => e.tt === "het")) lay("khen", "khen.het_loi");
  const CUOI = ["cho_kho", "doc_not"]; // câu nối ý ("Điều này không nhiều học viên làm được đâu") phải đứng sau lời khen khác
  for (const ma of [...new Set(Array.isArray(form.khenChon) ? form.khenChon : [])].slice(0, 4).sort((a, b) => CUOI.includes(a) - CUOI.includes(b))) { const d = DIEM_TOT.find((x) => x.ma === ma); if (d && !lay("khen", `khen.${ma}`)) thieu.push(`câu khen “${d.nhan}”`); }
  if (sach(form.khen)) them("khen", thuong(form.khen), "chữ thầy gõ");
  (nd.clipGhi || []).forEach((g, i) => { if (g) them("khen", `clip ${i + 1}: ${thuong(g)}`, "chữ thầy gõ"); });
  if (kq === "qua_bai") lay("khen", "dat");
  // 3. CHÊ hết → 4. LÝ DO (lỗi chính) → 5. SỬA
  const bam = kq === "qua_bai" ? [] : (Array.isArray(form.sLoi) ? form.sLoi : []).map((x) => ({ x, ma: x?.ma, loi: timLoi(x?.ma) })).filter((y) => y.loi).slice(0, 4);
  const ds = kq === "con_loi" ? xepLoi(bam, sach(form.loiChinh, 40)).ds : bam;
  for (const e of nd.loiCu.filter((x) => x.tt === "con")) if (!ds.some(({ x }) => thuong(x.viTri) === thuong(e.ten))) lay("che", "che.loi_cu", { vt: thuong(e.ten), noi: true });
  for (const { x, ma, loi } of ds) { const vt = thuong(x.viTri); if (!lay("che", `che.${ma}`, { vt, noi: true, tuyChon: !!vt }) && !(vt && lay("che", "che.chung", { vt }))) thieu.push(`câu chỉ lỗi “${loi.ten}”: thầy gõ rõ ở ô lỗi thì tool có câu để nói`); }
  if (ds[0]) lay("ly_do", `vs.${ds[0].ma}`, { vt: thuong(ds[0].x.viTri), tuyChon: true });
  ds.forEach(({ x, ma, loi }, i) => { if (!lay("sua", `tap.${ma}`, { vt: thuong(x.viTri) }) && ma !== "goc_quay") thieu.push(`câu cách tập cho “${loi.ten}”`);
    // Liều tập của lỗi chính, khi câu cách tập chưa nói số lần hay số phút.
    if (i === 0 && kq === "con_loi" && buoc.at(-1) === "sua" && !/lần|phút/.test(bubbles.at(-1)) && !["pedal", "goc_quay"].includes(ma)) lay("sua", LOI_TAY.includes(ma) ? "lieu_tay" : "lieu", { tuyChon: true });
  });
  if (kq === "dat_luu_y" && ds.length) lay("sua", "song_song");
  const coClip = (b) => clips.slice(0, 2).forEach((c, i) => { if (lay(b, ds.length ? "clip" : "clip_bai")) bubbles[bubbles.length - 1] += ` ${DAU_CLIP(i)}`; });
  if (ds.length) coClip("sua");
  if (sach(form.ghiChu)) them(kq === "qua_bai" ? "hen" : "sua", sach(form.ghiChu, 1500), "chữ thầy gõ");
  // 6. HẸN
  if (kq !== "con_loi") {
    if (phan) lay("hen", "giao"); else if (form.giao === "ca_bai") lay("hen", "giao_het", { giu: (c) => !c.q.includes("{phan}") });
    const bai = timBai(form.baiMoi); if (sach(form.baiMoi) && !(bai && lay("hen", `bai.${bai.ma}`))) lay("hen", "tap_moi");
    if (!ds.length) coClip("hen");
  }
  const coGoi = bubbles.some((t) => new RegExp(`(^|[^\\p{L}])${goi.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\p{L})`, "iu").test(t));
  lay("hen", kq === "con_loi" ? "hen.lai" : "hen.moi", { giu: (c) => coGoi || !biet || c.q.includes("{hv}") });
  if (rnd() < 0.4) lay("hen", "chuc", { tuyChon: true });
  if (nd.dapKhop.length === 0 && tinKem(hvVuaNhan).khac) thieu.push("câu đáp điều học viên nhắn kèm");
  return { bubbles, buoc, nguon, thieu, dung, nd };
}

/** Ghi phiên này vào sổ xoay (viết lại trong 6 giờ thì thay phiên cũ, không tính thêm phiên). */
export function ghiXoay(lich, dung, hv, bayGio = Date.now()) {
  for (const [o, q] of Object.entries(dung)) lich[o] = [...(lich[o] || []).filter((p) => !(p.hv === hv && bayGio - p.luc <= GIO_CUNG_PHIEN * 36e5)), { hv, luc: bayGio, q }].slice(-40);
  return lich;
}

/** Viết nháp cho một hội thoại thật: đọc sổ xoay, ghép, ghi lại. */
export function vietCauThat(convId, form, { card, list = [], saved = null, than = false }) {
  const bc = boiCanhVietC(list, saved ?? { card }), clips = clipDaChon(form), hv = maHv(convId), lich = docJ(F_NHO, {});
  const r = ghepCauThat(form, { cap: card?.xung_ho?.cap, goiHS: card?.xung_ho?.goi, hvVuaNhan: bc.hvKem ?? bc.hvVuaNhan, baiDangTap: sach(card?.dang_tap?.bai), than, soClip: bc.soClip, clips, lich, hv, xoay: soXoay() });
  try { writeFileSync(F_NHO, JSON.stringify(ghiXoay(lich, r.dung, hv))); } catch { /* máy không có data-private */ }
  return { ...r, bc, clips, kem: tinKem(bc.hvKem ?? bc.hvVuaNhan, r.nd.dapKhop) };
}
