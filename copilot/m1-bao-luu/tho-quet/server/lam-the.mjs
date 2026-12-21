// 06/12/2026 (thầy chốt "dựng thợ quét"): ĐƯỜNG LÀM THẺ BỐI CẢNH, tách nguyên văn từ server.mjs để máy chủ (M3, ban ngày)
// và thợ quét đêm (server/tho-quet.mjs, chạy trên M1) dùng CÙNG MỘT MÃ — không chép tay luật làm thẻ sang chỗ khác.
// Sửa luật làm thẻ thì sửa ở đây; máy chủ và thợ quét cùng nhận. CHỈ ĐỌC Pancake, không gửi tin, không đổi tag.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { goiAI, env, theoHoiThoai } from "../lib/ai.mjs";
import { layTinNhan, liecTinMoi } from "./pancake.mjs";
import { doiMaThe, dieuKienDan as dieuKienDanGoc } from "./the-cap-nhat-dan.mjs";
import { promptThe, promptCapNhatThe, docJSON, xungHo, tachPhien, kiemNguon, xuLyPhien, canLuuYChoViet } from "./prompts.mjs";
import { traViTri, danhSachChon } from "./giao-trinh.mjs";
import { thongTinHieuChuan } from "./hieu-chuan.mjs";
import { deXungHo } from "./xung-ho-the.mjs"; // 13/12: xưng hô theo hồ sơ
import { capNhatLichSuCu, docKho, docKhoCu, loiNen, dangDocNen, canKhoiDongLaiNen, choNen, dauHieu, quetLuuY, docLuuY, cauNghiVan, ngayTheoNguon } from "./lich-su-cu.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const CACHE = join(ROOT, "data-private", "the-boi-canh"); mkdirSync(CACHE, { recursive: true });
export const maskId = (id) => String(id).replace(/\d(?=\d{4})/g, "•");
const log = (s) => console.log(`[${new Date().toLocaleTimeString("vi-VN")}] ${s}`);

// 20/11 (ca một học viên): danh sách CẦN LƯU Ý lấy kho bản mới; chưa có thì dùng tạm kho bản cũ, KHÔNG để trống.
export const khoHienThi = (convId) => docKho(convId) ?? docKhoCu(convId);

// "dd/mm" hoặc "dd/mm/yyyy" → Date (giờ VN). Thiếu năm thì lấy năm gần nhất không vượt quá hôm nay.
function docNgay(s) {
  const m = String(s || "").match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/); if (!m) return null;
  const now = new Date(Date.now() + 7 * 3600e3);
  let y = m[3] ? +m[3] : now.getUTCFullYear();
  let d = new Date(Date.UTC(y, +m[2] - 1, +m[1]));
  if (!m[3] && d > now) d = new Date(Date.UTC(y - 1, +m[2] - 1, +m[1]));
  return isNaN(d) ? null : d;
}

const tinCache = new Map(); // convId -> { at, data }  (giữ 2 phút trong bộ nhớ, không ghi đĩa)
export async function tin(convId, force) {
  const c = tinCache.get(convId);
  if (!force && c && Date.now() - c.at < 120e3) return c.data;
  const data = await layTinNhan(convId);
  tinCache.set(convId, { at: Date.now(), data });
  return data;
}
export function nguonChiTiet(list, codes, ghiChu = []) {
  const out = {};
  for (const code of new Set((codes || []).map(String))) {
    const i = Number(code.replace(/\D/g, "")) - 1;
    // 19/11: mã g… = Ghi chú nội bộ Pancake (vai "note").
    if (code.startsWith("g")) { const g = ghiChu[i]; if (g) out[code] = { t: g.t, vai: "note", text: `[Ghi chú · ${g.nguoi}] ${g.text.slice(0, 240)}` }; continue; }
    const m = list[i];
    if (m) out[code] = { t: m.t, vai: m.vai, text: (m.clip ? "[clip] " : "") + m.text.slice(0, 240) };
  }
  return out;
}
const allCodes = (card) => JSON.stringify(card).match(/"[mg]\d+"/g)?.map((s) => s.replace(/"/g, "")) ?? [];

// 19/11: câu học viên mang dấu hiệu không hài lòng (code dò, cả phần cũ lẫn khung chi tiết) mà KHÔNG trùng ngày với sự cố AI đã xếp
// ⇒ hiện riêng "dấu hiệu chưa xếp loại" để thầy tự xem. Lưới an toàn khi AI bỏ sót.
function dauHieuChuaXep(kho, list, toiDa, suCoTatCa) {
  const dm = (s) => String(s || "").match(/\d{1,2}\/\d{1,2}/)?.[0]?.split("/").map((x) => x.padStart(2, "0")).join("/") ?? "";
  const daXep = new Set(suCoTatCa.map((x) => dm(x.ngay)));
  const tat = [...(kho?.dauHieu ?? []), ...dauHieu(list.slice(-toiDa))].filter((x) => !daXep.has(dm(x.t)));
  const theoNgay = new Map();
  for (const x of tat) { const k = x.t.split(" ")[0]; if (!theoNgay.has(k)) theoNgay.set(k, []); theoNgay.get(k).push(x); }
  return [...theoNgay].map(([ngay, ds]) => ({ ngay, so: ds.length, mau: ds.slice(0, 3).map((x) => ({ t: x.t, vai: "hv", text: x.text })) }));
}

// P1: vị trí bài trong giáo trình do CODE tra từ danh mục (không lưu vào thẻ, để sửa danh mục là thẻ cũ cũng cập nhật).
// Bản giáo trình đang dùng là cấu hình: đổi bản = thêm file data/giao-trinh/<bản>.json + đổi GIAO_TRINH_BAN.
export const BAN_GT = env.GIAO_TRINH_BAN || "nlcb-7";
const CHON = join(ROOT, "data-private", "vi-tri-chon"); mkdirSync(CHON, { recursive: true });
const fileChon = (convId) => join(CHON, encodeURIComponent(convId) + ".json");
function ganViTri(out, convId) {
  out = { ...out, card: deXungHo(out.card, convId) }; // 13/12: mọi thẻ trả về khung đi qua đây; file đã lưu không đổi
  const chon = existsSync(fileChon(convId)) ? JSON.parse(readFileSync(fileChon(convId), "utf8")) : null;
  // 19/11: kèm thông tin hiệu chuẩn Chemistry (chỉ máy quản lý bật; máy khác nhận null).
  const hieuChuan = thongTinHieuChuan(convId);
  try { return { ...out, hieuChuan, viTri: traViTri(BAN_GT, out.card?.dang_tap?.bai, out.card?.dang_tap?.trang, chon) }; }
  catch (e) { log(`lỗi tra vị trí giáo trình: ${e.message}`); return { ...out, hieuChuan }; }
}
export function chonViTri(convId, ma) {
  const file = join(CACHE, encodeURIComponent(convId) + ".json");
  if (!existsSync(file)) throw new Error("Chưa có thẻ bối cảnh cho hội thoại này");
  const saved = JSON.parse(readFileSync(file, "utf8"));
  if (ma === null || ma === "") { if (existsSync(fileChon(convId))) writeFileSync(fileChon(convId), "null"); }
  else {
    if (ma !== "ngoai" && !danhSachChon(BAN_GT).nhom.some((g) => g.muc.some((m) => m.ma === ma))) throw new Error("Mã bài không có trong danh mục");
    // Gắn với tên bài AI đang đọc: khi học viên sang bài mới (tên bài đổi), lựa chọn này tự hết hiệu lực.
    writeFileSync(fileChon(convId), JSON.stringify({ ban: BAN_GT, ma, baiLuc: String(saved.card?.dang_tap?.bai || ""), luc: new Date().toISOString() }));
  }
  return ganViTri(saved, convId).viTri;
}

// Ghép danh sách CẦN LƯU Ý: chỉ bỏ trùng GIỮA hai nguồn (mục quét gần trùng ngày + loại với mục đã tóm ở vùng giáp ranh).
// KHÔNG gộp các mục trong cùng một nguồn: cùng ngày có thể có hai vụ khác nhau (Casey 04/08: một vụ "vừa", một vụ "cao").
function ghepLuuY(muCuGoc, muGanGoc) {
  // Ngày theo câu gốc, áp cả cho dữ liệu đã lưu trước khi có luật này.
  const muCu = muCuGoc.map(ngayTheoNguon), muGan = muGanGoc.map(ngayTheoNguon);
  const daCo = new Set(muCu.map((x) => x.ngay + "|" + x.loai));
  return [...muCu, ...muGan.filter((x) => !daCo.has(x.ngay + "|" + x.loai))];
}
// Thẻ dùng lại từ bộ nhớ: ghép lại danh sách từ kho đã lưu (không gọi AI), để danh sách luôn mới nhất
// (kể cả trạng thái được cập nhật, và sửa các thẻ lưu lúc còn lỗi gộp nhầm).
function lamMoiLuuY(saved, convId) {
  if (!saved.phamVi) return saved; // thẻ đời cũ, chưa có khối CẦN LƯU Ý
  const suCoCu = ghepLuuY(khoHienThi(convId)?.suCo ?? [], docLuuY(convId)?.ds ?? []);
  // Trạng thái đọc nền là của LÚC NÀY, không phải lúc lưu thẻ (trước đây thẻ lưu "đang đọc" mãi dù việc nền đã hỏng).
  const phamVi = saved.phamVi.daXemHet && !saved.phamVi.banCu ? saved.phamVi : { ...saved.phamVi, dangDocCu: dangDocNen(convId), loiNen: loiNen(convId) };
  return suCoCu.length || !saved.suCoCu?.length ? { ...saved, suCoCu, phamVi } : { ...saved, phamVi };
}

// 19/11 (giảm chi phí): tin mới kể từ thẻ đã lưu có "đáng kể" không. Đáng kể = học viên gửi clip/ảnh, nhắn dài (> 40 ký tự),
// hoặc câu có dấu hiệu cần lưu ý (code dò: tạm dừng, sức khoẻ, tin vui, phàn nàn…). Tin của thầy và "dạ/ok/cảm ơn" thì không.
// Trả null khi không xác định được (mất dấu tin cũ hoặc quá 30 tin mới) ⇒ làm lại thẻ như cũ cho chắc.
export function tinMoiSau(latestId, liec) {
  const i = liec.idsMoiTruoc.indexOf(latestId);
  if (i <= 0) return null;
  const moi = liec.tinMoi.slice(0, i);
  const dangKe = moi.some((m) => m.vai === "hv" && (m.clip || m.anh || m.text.length > 40 || cauNghiVan(m)));
  return { so: moi.length, dangKe };
}

async function theBoiCanh(convId, force) {
  const file = join(CACHE, encodeURIComponent(convId) + ".json");
  // v0.2: luôn "liếc" tin mới nhất trên Pancake (1 lượt gọi). Không có tin mới ⇒ dùng thẻ đã lưu, không gọi AI.
  if (!force && existsSync(file)) {
    const saved = JSON.parse(readFileSync(file, "utf8"));
    // 20/11: thẻ lưu lúc chưa đọc đủ chat cũ (hoặc đang dùng bản tóm cũ) ⇒ bản mới đã xong thì làm lại thẻ;
    // không có việc nền nào đang chạy hay hẹn thử lại thì cũng làm lại để khởi động đọc nền. Ngoài ra dùng thẻ đã lưu như cũ.
    const chuaDu = saved.phamVi && (!saved.phamVi.daXemHet || saved.phamVi.banCu);
    // Làm lại thẻ hỏng (vd hết hạn mức chi) ⇒ vẫn hiện thẻ đã lưu như cũ, không thay bằng lỗi.
    if (chuaDu && (docKho(convId) || canKhoiDongLaiNen(convId))) {
      try { return await theBoiCanhLamMoi(convId, { tuDau: true }); } catch (e) { log(`${maskId(convId)}: làm lại thẻ chưa được (${String(e.message || e).slice(0, 120)}), dùng thẻ đã lưu`); }
    }
    const liec = await liecTinMoi(convId);
    if (liec.newestId && saved.latestId === liec.newestId) return ganViTri({ ...lamMoiLuuY(saved, convId), card: xuLyPhien(saved.card), tuBoNho: true, kiemLuc: new Date().toISOString() }, convId);
    // 19/11 (giảm chi phí): có tin mới nhưng toàn tin vặt ("dạ", "ok", tin của thầy) ⇒ giữ thẻ, không gọi AI.
    const tm = tinMoiSau(saved.latestId, liec);
    if (tm && !tm.dangKe) return ganViTri({ ...lamMoiLuuY(saved, convId), card: xuLyPhien(saved.card), tuBoNho: true, tinMoiNhe: tm.so, kiemLuc: new Date().toISOString() }, convId);
  }
  // 23/11: bấm Đọc lại (force) ⇒ làm từ đầu; còn lại được cập nhật dần nếu đủ điều kiện.
  return theBoiCanhLamMoi(convId, { tuDau: !!force });
}

// 23/11 (founder duyệt "bộ nhớ"): CẬP NHẬT DẦN thẻ thay vì để AI đọc lại 240 tin mỗi lần có tin mới.
// Viết lại TỪ ĐẦU khi: bấm Đọc lại; thẻ chưa có danh sách mã tin (thẻ đời cũ); quá 30 tin mới; đã cập nhật dần
// THE_CAP_NHAT_DAN_TOI_DA lần (mặc định 6) hoặc quá THE_CAP_NHAT_DAN_NGAY ngày (mặc định 7) kể từ lần viết từ đầu;
// và mỗi đêm (quet-dem.mjs) viết lại các thẻ đã cập nhật dần trong ngày ⇒ sai lệch không cộng dồn quá 1 ngày.
const DAN_TOI_DA = Number(env.THE_CAP_NHAT_DAN_TOI_DA || 6);
const DAN_NGAY = Number(env.THE_CAP_NHAT_DAN_NGAY || 7);
const dieuKienDan = (saved, list) => dieuKienDanGoc(saved, list, { toiDa: DAN_TOI_DA, ngay: DAN_NGAY });

async function theBoiCanhLamMoi(convId, { tuDau = false } = {}) {
  const file = join(CACHE, encodeURIComponent(convId) + ".json");
  const saved = !tuDau && existsSync(file) ? (() => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return null; } })() : null;
  // Có tin mới (hoặc chưa có thẻ, hoặc bấm Đọc lại) ⇒ đọc ĐỦ lịch sử như cũ (240 tin), bỏ qua bộ nhớ tạm.
  const { list, meta, latestId } = await tin(convId, true);
  const t0 = Date.now();
  // 19/11: bảo đảm phần chat cũ hơn khung chi tiết đã được tóm (một lần, lưu lại); báo phạm vi đọc thật.
  const ls = await capNhatLichSuCu(convId, list, { ghiChu: meta.ghiChu, log: (s) => log(`${maskId(convId)}: ${s}`) });
  // 20/11: chưa có kho bản mới nhưng còn kho bản cũ nối liền với các tin gần ⇒ phạm vi vẫn là toàn bộ chat, ghi rõ "bản tóm cũ".
  const khoCu = ls.kho ? null : docKhoCu(convId);
  if (khoCu && list.length && khoCu.denUtc >= list[0].utc) {
    ls.phamVi = { ...ls.phamVi, daXemHet: true, tongTin: khoCu.soTinCu + list.filter((m) => m.utc > khoCu.denUtc).length, tuNgay: khoCu.tuNgay, coTomCu: true,
      banCu: { denNgay: khoCu.denNgay } };
  }
  ls.phamVi.loiNen = loiNen(convId);
  const khoDung = ls.kho ?? khoCu;
  log(`đang tóm tắt ${maskId(convId)} (${ls.toiDa}/${list.length} tin chi tiết${khoDung ? `, + tóm ${khoDung.soTinCu} tin cũ${khoCu ? " (bản tóm cũ)" : ""}` : ""})…`);
  const luCu = docLuuY(convId);
  const khoBoiCanh = khoDung || luCu ? { ...(khoDung ?? {}), suCo: [...(khoDung?.suCo ?? []), ...(luCu?.ds ?? [])] } : null;
  let dan = dieuKienDan(saved, list);
  const luP = quetLuuY(convId, list, ls.kho, { ghiChu: meta.ghiChu, log: (s) => log(`${maskId(convId)}: ${s}`) });
  let r = null, card = null;
  if (dan) {
    const { can_luu_y, ...con } = saved.card; // can_luu_y do code tính lại từ danh sách CẦN LƯU Ý
    const cu = doiMaThe({ ...con, phien_moi: { viec: con.phien_moi?.viec ?? [], ly_do: con.phien_moi?.ly_do ?? null } }, saved.ids, list);
    try {
      r = await goiAI("tomTat", promptCapNhatThe(cu, list, dan.tuViTri, meta.gender, { ghiChu: meta.ghiChu }), { maxTokens: 3000 });
      card = { ...cu, ...docJSON(r.text) };
      // Chốt an toàn (23/11, chạy thử thấy AI giữ nguyên buổi cũ): tin mới có GV trả lời một buổi (≥2 tin GV có chữ)
      // mà lan_truoc y nguyên thẻ cũ ⇒ coi như cập nhật hỏng, làm từ đầu.
      const gvMoi = list.slice(dan.tuViTri).filter((m) => m.vai === "gv" && m.text.length > 30).length;
      if (gvMoi >= 2 && JSON.stringify(card.lan_truoc ?? null) === JSON.stringify(cu.lan_truoc ?? null)) throw new Error("lan_truoc chưa theo buổi GV mới trả lời");
    } catch (e) { log(`${maskId(convId)}: cập nhật dần chưa được (${String(e.message || e).slice(0, 100)}), làm thẻ từ đầu`); dan = null; }
  }
  if (!card) {
    r = await goiAI("tomTat", promptThe(list, meta.gender, { toiDa: ls.toiDa, kho: khoBoiCanh, ghiChu: meta.ghiChu }), { maxTokens: 3500 });
    card = docJSON(r.text);
  }
  const lu = await luP;
  // Xưng hô: dùng kết quả đếm của code, ghi đè đoán của AI (AI từng gọi sai "chị" khi thầy gọi "em").
  const xh = xungHo(list, meta.gender);
  if (xh) card.xung_ho = { cap: xh.cap, tep: xh.tep, can_cu: xh.can_cu, nguon: xh.nguonTin.map((m) => "m" + (list.indexOf(m) + 1)), tuCode: true };
  else if (card.xung_ho) card.xung_ho.can_cu = "AI đoán, chưa đủ căn cứ: thầy kiểm tra lại";
  // v0.2: số lần sửa + số ngày ở bài do CODE đếm từ các buổi đã tách (AI chỉ chỉ ra ngày bắt đầu bài).
  const bd = docNgay(card.dang_tap?.bat_dau);
  if (card.dang_tap && bd) {
    const sau = tachPhien(list).filter((p) => { const d = docNgay(p.ngay); return d && d > bd; });
    card.dang_tap.so_phien = sau.length;
    card.dang_tap.so_ngay = Math.max(0, Math.round((Date.now() + 7 * 3600e3 - bd.getTime()) / 864e5) - 0);
    card.dang_tap.tuCode = true;
  }
  // v0.2: kiểm nguồn thô — mã nguồn phải tồn tại; lỗi cũ phải có ít nhất 1 câu nguồn chứa từ khoá của lỗi.
  kiemNguon(card, list);
  // Tin cuối là của thầy ⇒ chưa có yêu cầu mới (code kiểm, không để AI đoán).
  const cuoi = list.at(-1);
  if (cuoi?.vai === "gv") card.phien_moi = { tac_vu: "Chưa có yêu cầu mới", ly_do: `Tin cuối là của thầy (${cuoi.t}). Học viên chưa nhắn gì thêm.` };
  // v0.4 (DL-021): danh sách việc theo 7 nhóm chính thức + áp luật đã khóa trong Quy cách V1.0.
  xuLyPhien(card);
  // 19/11 (bản 2): AI không còn trả can_luu_y riêng; bước Viết nháp lấy chuyện đời sống/tin vui gần nhất từ danh sách CẦN LƯU Ý.
  // Danh sách CẦN LƯU Ý = phần chat cũ (đã tóm) + các tin gần (đã quét riêng). card.su_co không còn.
  delete card.su_co;
  // Chỉ bỏ trùng GIỮA hai nguồn (mục quét gần trùng ngày + loại với mục đã tóm ở vùng giáp ranh).
  // KHÔNG gộp các mục trong cùng một nguồn: cùng ngày có thể có hai vụ khác nhau (Casey 04/08: một vụ "vừa", một vụ "cao").
  const suCoCu = ghepLuuY(khoHienThi(convId)?.suCo ?? lu.kho?.suCo ?? [], lu.ds);
  card.can_luu_y = canLuuYChoViet(suCoCu);
  if (lu.loi) ls.phamVi.loiLuuY = lu.loi;
  const out = { card, latestId, soTin: list.length, nguon: nguonChiTiet(list, allCodes(card), meta.ghiChu), hv: { gioiTinh: meta.gender ?? null },
    phamVi: ls.phamVi, suCoCu, dauHieuChuaXep: dauHieuChuaXep(ls.kho, list, ls.toiDa, suCoCu),
    tinMoiNhat: [...list].reverse().find((m) => m.vai === "hv")?.text?.slice(0, 600) ?? "", luc: new Date().toISOString(),
    tinCuoi: cuoi ? { t: cuoi.t, vai: cuoi.vai } : null, tuNgay: list[0]?.t ?? null,
    ai: { model: r.model, modelThat: r.modelThat, usd: r.usd, giay: Math.round((Date.now() - t0) / 100) / 10, cach: dan ? "cập nhật dần" : "từ đầu" },
    // 23/11: mã tin theo thứ tự lượt đọc (để lần sau đổi mã nguồn khi cập nhật dần) + số lần đã cập nhật dần kể từ lần làm từ đầu.
    ids: list.map((m) => m.id), capNhatDan: dan ? { lan: dan.lan, tuLuc: dan.tuLuc } : null };
  writeFileSync(file, JSON.stringify(out));
  log(`thẻ bối cảnh ${maskId(convId)} (${dan ? `cập nhật dần lần ${dan.lan}, ${dan.soMoi} tin mới` : "từ đầu"}): ${list.length} tin, ${out.ai.giay}s, ${r.usd.toFixed(5)}, model chạy: ${r.modelThat ?? "?"}`);
  return ganViTri(out, convId);
}

// 19/11: cùng một hội thoại đang làm thẻ thì yêu cầu thứ hai chờ chung kết quả, không làm lại (tránh tốn tiền gấp đôi).
const dangLam = new Map();
export function theBoiCanhMotLan(convId, force) {
  const k = convId + (force ? "|f" : "");
  if (dangLam.has(convId + "|f")) return dangLam.get(convId + "|f");
  if (dangLam.has(k)) return dangLam.get(k);
  const p = theoHoiThoai(convId, () => theBoiCanh(convId, force)).finally(() => dangLam.delete(k));
  dangLam.set(k, p);
  return p;
}

// 30/11 (founder duyệt): thầy bấm vào ca ĐÃ CÓ thẻ ⇒ không bắt ngồi chờ. Chờ tối đa 4 giây (đủ cho lượt liếc Pancake khi
// không có tin mới); quá 4 giây (đang đọc tin mới bằng AI, hoặc làm lại thẻ chưa đủ) ⇒ trả NGAY thẻ đã lưu kèm dangCapNhat,
// việc cập nhật vẫn chạy tiếp (dùng chung theBoiCanhMotLan nên không làm trùng); khung Trợ lý tự hỏi lại cho tới khi xong.
// Chưa có thẻ hoặc bấm Đọc lại ⇒ chờ như cũ. Viết nháp vẫn tự chặn khi thẻ chưa theo kịp tin mới (canCapNhat trong viet).
const CHO_KHUNG_MS = 4000;
export async function theChoKhung(convId, force) {
  const file = join(CACHE, encodeURIComponent(convId) + ".json");
  if (force || !existsSync(file)) return theBoiCanhMotLan(convId, force);
  let saved; try { saved = JSON.parse(readFileSync(file, "utf8")); } catch { return theBoiCanhMotLan(convId, force); }
  const p = theBoiCanhMotLan(convId, false).then((r) => ({ r }), (e) => ({ e }));
  const xong = await Promise.race([p, new Promise((ok) => setTimeout(() => ok(null), CHO_KHUNG_MS))]);
  if (xong) { if (xong.e) throw xong.e; return xong.r; }
  p.then((x) => { if (x.e) log(`${maskId(convId)}: cập nhật ngầm chưa được (${String(x.e.message || x.e).slice(0, 120)}), khung vẫn hiện thẻ đã lưu`); });
  return ganViTri({ ...lamMoiLuuY(saved, convId), card: xuLyPhien(saved.card), tuBoNho: true, dangCapNhat: true, kiemLuc: new Date().toISOString() }, convId);
}

export function daCoThe(convId, newestId) {
  const f = join(CACHE, encodeURIComponent(convId) + ".json");
  if (!newestId || !existsSync(f)) return false;
  try { return JSON.parse(readFileSync(f, "utf8")).latestId === newestId; } catch { return false; }
}
// Học viên đọc lần đầu: thẻ đầu làm khi phần chat cũ chưa tóm xong ⇒ chờ việc nền xong rồi làm lại ngay,
// để GV mở ra là có thẻ ĐỦ lịch sử, không phải chờ làm lại lúc mở.
export async function lamTheSan(convId) {
  const r = await theBoiCanhMotLan(convId, false);
  if (r?.phamVi && (!r.phamVi.daXemHet || r.phamVi.banCu)) { await choNen(convId); return theBoiCanhMotLan(convId, false); }
  return r;
}
