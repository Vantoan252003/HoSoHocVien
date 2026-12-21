// 14/12/2026 thầy: "Để hành trình GV khỏi qua web bảo lưu". GV (và CSKH khi cần) bảo lưu NGAY trong khung Trợ lý.
// Máy chủ này chỉ chuyển lời giữa khung và app Hồ sơ. KHÔNG tính lại luật, ngày, hạn khoá: mọi con số và câu báo lỗi là của app (backend/app/ho_so/checks.py).
// Cửa vào app: /api/tro-ly/bao-luu/* (backend/app/ho_so/bao_luu_tro_ly.py), gửi khoá chung + mã nhân sự của đúng người đang đăng nhập khung. Không mượn phiên ai.
//   xem  → các khoá của hội thoại + đợt bảo lưu + đề nghị máy đọc được + "đang bảo lưu mà gửi bài"
//   thu  → tính thử, không ghi        chot → chốt đợt mới (vượt 90 ngày: app đưa quản lý duyệt)
//   sua  → đổi ngày / kết thúc sớm    huy  → xoá đợt        giu  → học viên muốn giữ kỳ, thôi nhắc người làm
// An toàn: trước khi ghi luôn hỏi lại app xem khoá có đúng của hội thoại đang mở không. Mỗi khoá chỉ một lệnh ghi một lúc.
// Web không trả lời giữa chừng ⇒ đọc lại hồ sơ xem đã lưu chưa, không đoán.
// Tag Bảo lưu: lưu xong thì gọi xét tag (tag-bao-luu.mjs của CSKH, gọi trùng với app không sao), chỉ để báo người làm. Tag hỏng thì bảo lưu vẫn đã lưu.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";
import * as TAG from "./tag-bao-luu.mjs"; // nhập cả khối: cây nào chưa có baoLuuDoi thì máy chủ vẫn chạy

const P_GIU = fileURLToPath(new URL("../data-private/bao-luu/giu-ky.json", import.meta.url));
const GIU_TOI_DA = 120 * 864e5;
// 15/12 Uỷ ban đợt 4 mục 7: Quản lý duyệt hay từ chối đợt vượt 90 ngày ⇒ khung giữ dòng báo tới khi có người bấm
// "Đã báo học viên" (thầy 15/12: "GV nhắn nhé"). Ai bấm, lúc nào được lưu lại (các bên cùng xem). Giữ 60 ngày.
const P_DA_BAO = fileURLToPath(new URL("../data-private/bao-luu/da-bao-hoc-vien.json", import.meta.url));
const DA_BAO_TOI_DA = 60 * 864e5;
const tenNguoi = (x) => String(x || "").split(" · ")[0].trim(); // app: "Tên · NSxx"; chỉ đưa tên ra khung
const khoaTuChoi = (eid, x) => `${eid}|${x.s}|${x.e}|${x.ngayTuChoi}`;
const khoaDuyet = (eid, b) => `${eid}|${b.s}|${b.e}|${b.duyetNgay}|duyet`;
const daBaoRa = (v) => (v ? { ten: v.ten, luc: v.luc } : null);
const P_KHOA = fileURLToPath(new URL("../data-private/tro-ly/khoa-ho-so-app.txt", import.meta.url));
const APP = () => (globalThis.__HO_SO_APP || env.HO_SO_APP_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const goiFetch = (...a) => (globalThis.__APP_FETCH || fetch)(...a); // bài kiểm thay bằng app giả
const CONV = /^\d+_\d+$/, NGAY = /^\d{4}-\d{2}-\d{2}$/;
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const cauLoi = (r, mac) => { const d = r?.b?.detail; return d === "Not Found" || d === "Method Not Allowed" ? "Web Hồ sơ chưa mở đường bảo lưu cho Trợ lý. Báo quản lý." : typeof d === "string" ? d : mac; };
class Loi extends Error {}
const can = (r, mac) => { if (!r.ok) throw new Loi(cauLoi(r, mac)); return r.b; };

/** Gọi app Hồ sơ dưới tên người đang đăng nhập khung. Ném lỗi khi app không trả lời. */
async function app(ai, duong, body) {
  let khoa = ""; try { khoa = fs.readFileSync(P_KHOA, "utf8").trim(); } catch {}
  if (!khoa) throw new Loi("Máy chủ Trợ lý chưa có khoá nối app Hồ sơ");
  const r = await goiFetch(APP() + "/api/tro-ly/bao-luu/" + duong, { method: "POST", headers: { "content-type": "application/json", "x-tro-ly-khoa": khoa, "x-tro-ly-nguoi": String(ai.id) }, body: JSON.stringify(body), signal: AbortSignal.timeout(20e3) }).catch(() => null);
  if (!r) throw new Loi("Web Hồ sơ chưa trả lời. Thử lại sau ít phút.");
  return { ok: r.ok, status: r.status, b: await r.json().catch(() => ({})) };
}

// ---------------------------------------------------------------- học viên muốn giữ kỳ
function docDaBao() { try { return JSON.parse(fs.readFileSync(P_DA_BAO, "utf8")); } catch { return {}; } }
function ghiDaBao(o) {
  fs.mkdirSync(fileURLToPath(new URL("../data-private/bao-luu/", import.meta.url)), { recursive: true });
  fs.writeFileSync(P_DA_BAO + ".tam", JSON.stringify(o)); fs.renameSync(P_DA_BAO + ".tam", P_DA_BAO);
}
function docGiu() { try { return JSON.parse(fs.readFileSync(P_GIU, "utf8")); } catch { return {}; } }
function ghiGiu(o) {
  fs.mkdirSync(fileURLToPath(new URL("../data-private/bao-luu/", import.meta.url)), { recursive: true });
  fs.writeFileSync(P_GIU + ".tam", JSON.stringify(o)); fs.renameSync(P_GIU + ".tam", P_GIU);
}

// ---------------------------------------------------------------- đọc
/** Số ngày học viên tự nói trong câu xin nghỉ ("bảo lưu 2 tuần"). Chỉ để ĐIỀN SẴN; không chắc thì null. */
export function soNgayTrongCau(cau) {
  const chu = { một: 1, hai: 2, ba: 3, bốn: 4 }, don = { ngày: 1, tuần: 7, tháng: 30 }, ra = new Set();
  const re = /(?:bảo lưu|bảo toàn|nghỉ|tạm (?:dừng|hoãn|ngưng))[^.?!\n]{0,30}?(?<![\d/])(\d{1,2}|một|hai|ba|bốn)\s*(ngày|tuần|tháng)(?!\s*(?:nay|trước|rồi|qua))/giu;
  for (const m of String(cau || "").normalize("NFC").matchAll(re)) ra.add((chu[m[1].toLowerCase()] || Number(m[1])) * don[m[2].toLowerCase()]);
  const n = [...ra][0];
  return ra.size === 1 && n >= 1 && n <= 90 ? n : null;
}

/** Các khoá của hội thoại này theo app. Mã khoá do máy chủ Trợ lý tự tìm (bảng nối / ghi chú Pancake), không nhận từ tiện ích, không dò theo Gmail. */
async function hoiThoai(conv, ai, maCua) {
  const ma = (await Promise.resolve(maCua(conv)).catch(() => [])) || [];
  return can(await app(ai, "hoi-thoai", { conv, ma }), "Web Hồ sơ chưa tìm được học viên");
}

const khoaRa = (k, daBao = {}) => ({
  id: k.id, sid: k.studentId, ma: k.ma, ten: k.ten, goi: k.goi, trangThai: k.trangThai, bd: k.batDau, het: k.ketThuc, dung: k.daDung, toiDa: k.toiDa, chan: k.chan || null, xung: k.xungHo || "",
  dot: (k.dot || []).map((b) => {
    const duyetNgay = NGAY.test(b.duyetNgay || "") ? b.duyetNgay : "", duyetBoi = tenNguoi(b.duyetBoi);
    // Đợt Quản lý đã duyệt: GV báo học viên. `bao.da` = đã có người báo.
    const bao = duyetBoi && duyetNgay && NGAY.test(b.s) && NGAY.test(b.e) ? { k: khoaDuyet(k.id, { s: b.s, e: b.e, duyetNgay }) } : null;
    if (bao) bao.da = daBaoRa(daBao[bao.k]);
    return { id: b.id, so: b.so, s: b.s, e: b.e, ngay: b.ngay, cho: !!b.choDuyet, tt: b.trangThai, nguoi: tenNguoi(b.nguoi),
      gui: NGAY.test(b.guiNgay || "") ? b.guiNgay : "", duyetBoi, duyetNgay, bao };
  }),
  // Đợt Quản lý từ chối (app giữ 30 ngày). `da` = đã có người báo lại học viên.
  tuChoi: (Array.isArray(k.tuChoi) ? k.tuChoi : []).filter((x) => NGAY.test(x?.s) && NGAY.test(x?.e) && NGAY.test(x?.ngayTuChoi)).map((x) => {
    const key = khoaTuChoi(k.id, x), da = daBao[key];
    return { k: key, s: x.s, e: x.e, ngay: x.ngay ?? null, boi: tenNguoi(x.boi), luc: x.ngayTuChoi, lyDo: String(x.lyDo || "").slice(0, 300), gui: tenNguoi(x.gui), da: daBaoRa(da) };
  }),
});

export async function xem(b, ai, maCua = async () => []) {
  const conv = String(b?.conv || ""); if (!CONV.test(conv)) return { loi: "Hội thoại này chưa dùng được" };
  const daBao = docDaBao();
  const a = await hoiThoai(conv, ai, maCua), khoa = (a.khoa || []).map((k) => khoaRa(k, daBao));
  khoa.sort((x, y) => Number(!!x.chan) - Number(!!y.chan)); // khoá bảo lưu được đứng đầu, còn lại giữ thứ tự của app
  const r = [...(a.xin || []), ...(a.xong || [])].find((x) => x.conv === conv), t = r?.messages?.[0], giu = docGiu();
  return {
    ngay: a.khoa?.[0]?.homNay || homNay(), khoa,
    deXuat: t ? { khoa: r.enrollment.id, t: t.t || "", loai: t.loai || "", cau: String(t.cau || "").slice(0, 400), ai: t.nguon === "ai", gvDaBao: !!r.teacherDone, soNgay: soNgayTrongCau(t.cau) } : null,
    guiBai: (a.dangGui || []).map((g) => ({ k: g.key, khoa: g.enrollment.id, dot: g.resId, s: g.s, e: g.e, ngay: g.days, gui: g.sent, sau: g.after, huy: !!g.cancel, giu: !!giu[g.key] })),
  };
}

const soRa = (k) => ({ loi: k.error || null, ngay: k.days ?? null, tre: !!k.late, vuot: !!k.over, dung: k.used ?? null, sau: k.after ?? k.total ?? null, hetCu: k.endOldText || null, hetMoi: k.endNewText || null });

/** Tính thử, không ghi. Có `dot` ⇒ thử sửa đợt đó. */
export async function thu(b, ai) {
  const eid = Number(b?.khoa), rid = Number(b?.dot) || 0, vao = { s: NGAY.test(b?.s) ? b.s : null, e: NGAY.test(b?.e) ? b.e : null };
  if (!eid) return { loi: "Chưa chọn khoá" };
  return soRa(can(await app(ai, rid ? `dot/${rid}/kiem-sua` : `ho-so/${eid}/kiem`, vao), "Web Hồ sơ chưa tính được"));
}

// ---------------------------------------------------------------- ghi
const dangGhi = new Map(); // khoá → lệnh đang chạy
/** Mỗi khoá một lệnh ghi một lúc. Bấm đúp đúng lệnh đó ⇒ dùng chung kết quả; lệnh khác ⇒ báo chờ. */
function motLan(eid, dau, f) {
  const c = dangGhi.get(eid);
  if (c) return c.dau === dau ? c.p : Promise.resolve({ loi: "Đang lưu một thay đổi khác của học viên này. Đợi vài giây." });
  const p = f().finally(() => dangGhi.delete(eid));
  dangGhi.set(eid, { dau, p });
  return p;
}
/** Đọc lại hồ sơ sau khi ghi mà không rõ kết quả. null = cũng không đọc được. */
const dotHienCo = (b, eid, ai, maCua) => hoiThoai(String(b.conv), ai, maCua).then((a) => (a.khoa || []).map((k) => khoaRa(k)).find((k) => k.id === eid)?.dot || null, () => null);
// 15/12 Uỷ ban đợt 2 mục 1: Hoàn tác chỉ được đảo đúng việc lần bấm vừa rồi của chính người này làm ra.
// Ghi lại việc vừa làm (đợt nào, ngày nào) 2 phút; lệnh Hoàn tác (`hoanTac`) không khớp ⇒ từ chối, không đụng đợt của người khác.
const VUA_LAM_MS = 2 * 60e3;
const vuaLam = new Map();
const khoaVuaLam = (ai, viec, eid, cai) => `${ai.id}|${viec}|${eid}|${cai}`;
function ghiVuaLam(ai, viec, eid, cai, ngay = {}) {
  for (const [k, v] of vuaLam) if (Date.now() - v.luc > VUA_LAM_MS) vuaLam.delete(k);
  vuaLam.set(khoaVuaLam(ai, viec, eid, cai), { luc: Date.now(), ...ngay });
}
function layVuaLam(ai, viec, eid, cai) {
  const k = khoaVuaLam(ai, viec, eid, cai), v = vuaLam.get(k);
  if (!v || Date.now() - v.luc > VUA_LAM_MS) return null;
  vuaLam.delete(k); // một lần
  return v;
}
const KHONG_HOAN_TAC = "Không hoàn tác được: đợt này không còn như lúc vừa lưu (có thể người khác vừa đổi). Chưa đổi gì. Bấm ↻ xem lại.";
const daCoTruoc = (x) => ({ ok: true, daCo: true, coTruoc: true, cho: !!x.cho, ngay: x.ngay ?? null, nguoi: x.nguoi || "", dot: x.id ?? null, hetMoi: null, tag: null });
const CHUA_RO = "Web Hồ sơ chưa trả lời nên chưa biết đã lưu chưa. Bấm Tải lại để xem rồi hãy làm tiếp.";
const KHAC_NGUOI = "Khoá này không phải của hội thoại đang mở. Chưa lưu gì. Bấm Tải lại.";

/** Khoá (và đợt) phải thuộc hội thoại đang mở. */
async function dungNguoi(b, ai, maCua) {
  const conv = String(b?.conv || ""), eid = Number(b?.khoa);
  if (!CONV.test(conv) || !eid) throw new Loi(KHAC_NGUOI);
  const h = ((await hoiThoai(conv, ai, maCua)).khoa || []).map((k) => khoaRa(k)).find((k) => k.id === eid);
  if (!h) throw new Loi(KHAC_NGUOI);
  return h;
}
/** Gọi đường ghi của app. null = không biết đã ghi chưa (mất kết nối, app lỗi giữa chừng). */
const goiGhi = (ai, ...a) => app(ai, ...a).then((r) => (r.status >= 500 ? null : r), () => null);
const CHO_TAG = () => globalThis.__CHO_TAG || 5000;
const KQ_TAG = ["gan", "san", "hen", "go", "dinhGan", "dinhGo", "khong", "bo"], THU_LAI = ["cho", "loi", "qua"];
/**
 * Xét tag sau khi đã lưu. Trả tên kết quả cho khung hiện. Không bao giờ làm hỏng việc lưu.
 * "cho" = máy còn làm tiếp (đang xét lâu, hoặc sẽ tự thử lại), chỉ khi công tắc đổi tag thật đang bật.
 * "chua" = chưa xét được mà máy cũng không tự đổi tag (công tắc tắt, lỗi lạ, tên lạ) ⇒ người làm phải kiểm tay.
 */
async function xetTag(ma, viec, log) {
  if (typeof TAG.baoLuuDoi !== "function") return "chua";
  const bat = TAG.GAN_THAT === true && (viec === "them" || TAG.GO_THAT === true);
  const k = await Promise.race([Promise.resolve().then(() => TAG.baoLuuDoi({ ma, viec }, log)).catch(() => null), new Promise((ok) => setTimeout(ok, CHO_TAG(), { cho: 1 }))]);
  return KQ_TAG.find((x) => k && k[x] != null) || (bat && THU_LAI.some((x) => k && k[x] != null) ? "cho" : "chua");
}

export function chot(b, ai, maCua = async () => [], log = () => {}) {
  const eid = Number(b?.khoa), { s, e } = b || {}, lyDo = String(b?.lyDo || "").trim().slice(0, 500);
  if (!NGAY.test(s) || !NGAY.test(e)) return Promise.resolve({ loi: "Chọn đủ hai ngày." });
  return motLan(eid, `chot|${b?.conv}|${s}|${e}`, async () => {
    const h = await dungNguoi(b, ai, maCua);
    const trung = (ds) => (ds || []).find((x) => x.s === s && x.e === e);
    // Hồ sơ đã có đúng đợt này từ trước lần bấm (người khác vừa chốt, hoặc bấm lại): không ghi, báo "đã có sẵn".
    const truoc = trung(h.dot);
    if (truoc) return daCoTruoc(truoc);
    if (b.hoanTac && !layVuaLam(ai, "huy", eid, `${s}|${e}`)) return { loi: KHONG_HOAN_TAC };
    const r = await goiGhi(ai, `ho-so/${eid}/chot`, { s, e, reason: lyDo });
    if (r?.ok && r.b.daCo) return daCoTruoc({ id: r.b.id, cho: r.b.pending, ngay: r.b.days }); // người khác lưu đúng lúc này
    if (r?.ok) {
      log(`bảo lưu trong Trợ lý: ${ai.ten} ${r.b.pending ? "gửi duyệt" : "chốt"} ${r.b.days} ngày, ${h.ma}`);
      if (r.b.id != null) ghiVuaLam(ai, "chot", eid, r.b.id, { s, e });
      return { ok: true, dot: r.b.id ?? null, cho: !!r.b.pending, ngay: r.b.days, hetMoi: r.b.endNew || null, tag: r.b.pending ? null : await xetTag(h.ma, "them", log) };
    }
    // Mất kết nối giữa chừng: đọc lại hồ sơ. Trước lần bấm chưa có đợt này ⇒ đợt vừa thấy là do lần bấm này.
    const co = trung(await dotHienCo(b, eid, ai, maCua));
    if (co && !r) {
      ghiVuaLam(ai, "chot", eid, co.id, { s, e });
      return { ok: true, daCo: true, dot: co.id, cho: !!co.cho, ngay: co.ngay, hetMoi: null, tag: co.cho ? null : await xetTag(h.ma, "them", log) };
    }
    if (co) return daCoTruoc(co);
    return { loi: r ? cauLoi(r, "Web Hồ sơ không lưu được") : CHUA_RO };
  });
}

async function doiDot(b, ai, maCua, goi) {
  const eid = Number(b?.khoa), rid = Number(b?.dot), h = await dungNguoi(b, ai, maCua);
  const dot = h.dot.find((x) => x.id === rid);
  if (!dot) throw new Loi("Không thấy đợt bảo lưu này nữa. Bấm Tải lại.");
  return goi({ eid, rid, h, dot });
}

/** Đổi ngày một đợt. Kết thúc sớm = đổi ngày học lại thành hôm nay. */
export function sua(b, ai, maCua = async () => [], log = () => {}) {
  const { s, e } = b || {}, lyDo = String(b?.lyDo || "").trim().slice(0, 500);
  if (!NGAY.test(s) || !NGAY.test(e)) return Promise.resolve({ loi: "Chọn đủ hai ngày." });
  if (!lyDo) return Promise.resolve({ loi: "Cần lý do sửa." });
  return motLan(Number(b?.khoa), `sua|${b?.conv}|${b?.dot}|${s}|${e}`, () => doiDot(b, ai, maCua, async ({ eid, rid, h, dot }) => {
    if (dot.s === s && dot.e === e) return daCoTruoc(dot); // đã đúng ngày này từ trước: lần bấm này không đổi gì
    if (b.hoanTac) {
      const v = layVuaLam(ai, "sua", eid, rid);
      if (!v || v.s !== dot.s || v.e !== dot.e) return { loi: KHONG_HOAN_TAC };
    }
    const r = await goiGhi(ai, `dot/${rid}/sua`, { s, e, reason: lyDo });
    if (r?.ok) {
      log(`bảo lưu trong Trợ lý: ${ai.ten} sửa đợt, ${h.ma}`);
      if (!b.hoanTac) ghiVuaLam(ai, "sua", eid, rid, { s, e });
      return { ok: true, dot: rid, hetMoi: r.b.endNew || null, tag: dot.cho ? null : await xetTag(h.ma, "sua", log) };
    }
    if (r) return { loi: cauLoi(r, "Web Hồ sơ không lưu được") };
    const x = (await dotHienCo(b, eid, ai, maCua))?.find((y) => y.id === rid);
    if (!(x && x.s === s && x.e === e)) return { loi: CHUA_RO };
    if (!b.hoanTac) ghiVuaLam(ai, "sua", eid, rid, { s, e });
    return { ok: true, daCo: true, dot: rid, hetMoi: null, tag: dot.cho ? null : await xetTag(h.ma, "sua", log) };
  }));
}

export function huy(b, ai, maCua = async () => [], log = () => {}) {
  const lyDo = String(b?.lyDo || "").trim().slice(0, 500);
  if (!lyDo) return Promise.resolve({ loi: "Cần lý do huỷ." });
  return motLan(Number(b?.khoa), `huy|${b?.conv}|${b?.dot}`, () => doiDot(b, ai, maCua, async ({ eid, rid, h, dot }) => {
    if (b.hoanTac) {
      const v = layVuaLam(ai, "chot", eid, rid); // chỉ huỷ được đợt chính lần bấm vừa rồi tạo ra, ngày còn y nguyên
      if (!v || v.s !== dot.s || v.e !== dot.e) return { loi: KHONG_HOAN_TAC };
    }
    const r = await goiGhi(ai, `dot/${rid}/xoa`, { reason: lyDo });
    const xong = (them) => { if (!b.hoanTac) ghiVuaLam(ai, "huy", eid, `${dot.s}|${dot.e}`); return { ok: true, ...them }; };
    if (r?.ok) { log(`bảo lưu trong Trợ lý: ${ai.ten} huỷ đợt, ${h.ma}`); return xong({ hetMoi: r.b.endNew || null, tag: dot.cho ? null : await xetTag(h.ma, "xoa", log) }); }
    if (r) return { loi: cauLoi(r, "Web Hồ sơ không huỷ được") };
    const ds = await dotHienCo(b, eid, ai, maCua);
    return ds && !ds.some((x) => x.id === rid) ? xong({ daCo: true, hetMoi: null, tag: dot.cho ? null : await xetTag(h.ma, "xoa", log) }) : { loi: CHUA_RO };
  }));
}

/** Học viên muốn giữ kỳ: thôi báo đợt đó cho mọi người. `bo` ⇒ báo lại. Không đổi hồ sơ. */
export async function giu(b, ai) {
  const k = String(b?.k || ""), conv = String(b?.conv || "");
  if (!CONV.test(conv) || !/^\d+_\d+\|\d+$/.test(k)) return { loi: "Đợt bảo lưu không đúng" };
  const o = Object.fromEntries(Object.entries(docGiu()).filter(([, v]) => Date.now() - v.luc < GIU_TOI_DA));
  if (b.bo) delete o[k]; else o[k] = { luc: Date.now(), ai: ai.id };
  ghiGiu(o);
  return { ok: true };
}

/** Quản lý duyệt / từ chối một đợt: người làm đã báo học viên ⇒ thôi hiện dòng báo cho mọi người. Lưu ai bấm, lúc nào. `bo` ⇒ hiện lại. */
export async function daBaoHocVien(b, ai, maCua = async () => []) {
  const k = String(b?.k || ""), eid = Number(b?.khoa);
  if (!/^\d+\|\d{4}-\d{2}-\d{2}\|\d{4}-\d{2}-\d{2}\|\d{4}-\d{2}-\d{2}(\|duyet)?$/.test(k) || !k.startsWith(`${eid}|`)) return { loi: "Đợt bảo lưu không đúng" };
  await dungNguoi(b, ai, maCua); // khoá phải của hội thoại đang mở
  const o = Object.fromEntries(Object.entries(docDaBao()).filter(([, v]) => Date.now() - v.luc < DA_BAO_TOI_DA));
  if (b.bo) delete o[k]; else o[k] = { luc: Date.now(), ai: ai.id, ten: ai.ten || "" };
  ghiDaBao(o);
  return { ok: true };
}

const VIEC = { xem, thu, chot, sua, huy, giu, daBaoHocVien };
/** Cửa chung cho server.mjs. Trả [mã http, nội dung]. */
export async function xuLyBaoLuu(viec, b, ai, { maCua, log } = {}) {
  if (!ai || !["gv", "cskh", "ql"].includes(ai.vai)) return [401, { loi: "Đăng nhập khung Trợ lý rồi mới bảo lưu được" }];
  if (!Object.hasOwn(VIEC, viec)) return [404, { loi: "Không có đường này" }];
  try {
    const r = viec === "xem" ? await xem(b, ai, maCua) : viec === "thu" || viec === "giu" ? await VIEC[viec](b, ai) : await VIEC[viec](b, ai, maCua, log);
    return [viec === "thu" || !r.loi ? 200 : 400, r];
  } catch (e) {
    if (e instanceof Loi) return [400, { loi: e.message }];
    log?.("bảo lưu trong Trợ lý: lỗi " + String(e.message || e).slice(0, 80));
    return [400, { loi: "Trợ lý gặp lỗi, chưa rõ đã lưu chưa. Bấm Tải lại để xem." }];
  }
}
