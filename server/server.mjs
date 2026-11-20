// Máy chủ Trợ lý Sửa Bài, chạy trên máy của quản lý (chỉ nghe 127.0.0.1). CHỈ ĐỌC Pancake, không gửi tin.
// Chạy: npm run chay
import http from "node:http";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { goiAI, env, theoHoiThoai } from "../lib/ai.mjs";
import { layTinNhan, thuocPageLon, liecTinMoi } from "./pancake.mjs";
import { promptThe, promptHoi, promptViet, kiemTra, docJSON, xungHo, tachPhien, kiemNguon, tuNgayAI, xuLyPhien, canLuuYChoViet } from "./prompts.mjs";
import { traViTri, danhSachChon } from "./giao-trinh.mjs";
import { batHieuChuan, luuNhan, thongTinHieuChuan } from "./hieu-chuan.mjs";
import { SO_TAY, chonCaMau, caMauText } from "./ref-sua-bai.mjs";
import { capNhatLichSuCu, docKho, docKhoCu, loiNen, dangDocNen, canKhoiDongLaiNen, khungChiTiet, dauHieu, DOC_GAN, quetLuuY, docLuuY, cauNghiVan, ngayTheoNguon } from "./lich-su-cu.mjs";
// 20/11 (ca Hoang Hoang): danh sách CẦN LƯU Ý lấy kho bản mới; chưa có thì dùng tạm kho bản cũ, KHÔNG để trống.
const khoHienThi = (convId) => docKho(convId) ?? docKhoCu(convId);
const refChoViet = (card, form) => ({ soTay: SO_TAY, caMau: caMauText(chonCaMau({ flow: form.flow, loiText: [form.loiMoi, form.canTap, ...(form.loiCu || []).map((x) => x.ten)].join(" "), cap: card?.xung_ho?.cap })) });
const BAT_DAU = new Date().toISOString();

// "dd/mm" hoặc "dd/mm/yyyy" → Date (giờ VN). Thiếu năm thì lấy năm gần nhất không vượt quá hôm nay.
function docNgay(s) {
  const m = String(s || "").match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/); if (!m) return null;
  const now = new Date(Date.now() + 7 * 3600e3);
  let y = m[3] ? +m[3] : now.getUTCFullYear();
  let d = new Date(Date.UTC(y, +m[2] - 1, +m[1]));
  if (!m[3] && d > now) d = new Date(Date.UTC(y - 1, +m[2] - 1, +m[1]));
  return isNaN(d) ? null : d;
}

const PORT = Number(env.TRO_LY_PORT || 8787);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(ROOT, "data-private", "the-boi-canh"); mkdirSync(CACHE, { recursive: true });
const maskId = (id) => String(id).replace(/\d(?=\d{4})/g, "•");
const log = (s) => console.log(`[${new Date().toLocaleTimeString("vi-VN")}] ${s}`);

const tinCache = new Map(); // convId -> { at, data }  (giữ 2 phút trong bộ nhớ, không ghi đĩa)
async function tin(convId, force) {
  const c = tinCache.get(convId);
  if (!force && c && Date.now() - c.at < 120e3) return c.data;
  const data = await layTinNhan(convId);
  tinCache.set(convId, { at: Date.now(), data });
  return data;
}
function nguonChiTiet(list, codes, ghiChu = []) {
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
const BAN_GT = env.GIAO_TRINH_BAN || "nlcb-7";
const CHON = join(ROOT, "data-private", "vi-tri-chon"); mkdirSync(CHON, { recursive: true });
const fileChon = (convId) => join(CHON, encodeURIComponent(convId) + ".json");
function ganViTri(out, convId) {
  const chon = existsSync(fileChon(convId)) ? JSON.parse(readFileSync(fileChon(convId), "utf8")) : null;
  // 19/11: kèm thông tin hiệu chuẩn Chemistry (chỉ máy quản lý bật; máy khác nhận null).
  const hieuChuan = thongTinHieuChuan(convId);
  try { return { ...out, hieuChuan, viTri: traViTri(BAN_GT, out.card?.dang_tap?.bai, out.card?.dang_tap?.trang, chon) }; }
  catch (e) { log(`lỗi tra vị trí giáo trình: ${e.message}`); return { ...out, hieuChuan }; }
}
function chonViTri(convId, ma) {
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
function tinMoiSau(latestId, liec) {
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
      try { return await theBoiCanhLamMoi(convId); } catch (e) { log(`${maskId(convId)}: làm lại thẻ chưa được (${String(e.message || e).slice(0, 120)}), dùng thẻ đã lưu`); }
    }
    const liec = await liecTinMoi(convId);
    if (liec.newestId && saved.latestId === liec.newestId) return ganViTri({ ...lamMoiLuuY(saved, convId), card: xuLyPhien(saved.card), tuBoNho: true, kiemLuc: new Date().toISOString() }, convId);
    // 19/11 (giảm chi phí): có tin mới nhưng toàn tin vặt ("dạ", "ok", tin của thầy) ⇒ giữ thẻ, không gọi AI.
    const tm = tinMoiSau(saved.latestId, liec);
    if (tm && !tm.dangKe) return ganViTri({ ...lamMoiLuuY(saved, convId), card: xuLyPhien(saved.card), tuBoNho: true, tinMoiNhe: tm.so, kiemLuc: new Date().toISOString() }, convId);
  }
  return theBoiCanhLamMoi(convId);
}

async function theBoiCanhLamMoi(convId) {
  const file = join(CACHE, encodeURIComponent(convId) + ".json");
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
  const [r, lu] = await Promise.all([
    goiAI("tomTat", promptThe(list, meta.gender, { toiDa: ls.toiDa, kho: khoBoiCanh, ghiChu: meta.ghiChu }), { maxTokens: 3500 }),
    quetLuuY(convId, list, ls.kho, { ghiChu: meta.ghiChu, log: (s) => log(`${maskId(convId)}: ${s}`) }),
  ]);
  const card = docJSON(r.text);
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
    ai: { model: r.model, modelThat: r.modelThat, usd: r.usd, giay: Math.round((Date.now() - t0) / 100) / 10 } };
  writeFileSync(file, JSON.stringify(out));
  log(`thẻ bối cảnh ${maskId(convId)}: ${list.length} tin, ${out.ai.giay}s, $${r.usd.toFixed(5)}, model chạy: ${r.modelThat ?? "?"}`);
  return ganViTri(out, convId);
}

// 19/11: cùng một hội thoại đang làm thẻ thì yêu cầu thứ hai chờ chung kết quả, không làm lại (tránh tốn tiền gấp đôi).
const dangLam = new Map();
function theBoiCanhMotLan(convId, force) {
  const k = convId + (force ? "|f" : "");
  if (dangLam.has(convId + "|f")) return dangLam.get(convId + "|f");
  if (dangLam.has(k)) return dangLam.get(k);
  const p = theoHoiThoai(convId, () => theBoiCanh(convId, force)).finally(() => dangLam.delete(k));
  dangLam.set(k, p);
  return p;
}

async function hoi(convId, cauHoi) {
  const { list, meta } = await tin(convId);
  const coDu = list.length < DOC_GAN;
  const kho0 = khoHienThi(convId);
  const kho = kho0 && (coDu || kho0.denUtc >= list[0].utc) ? kho0 : null;
  const toiDa = khungChiTiet(list, kho, coDu);
  const lu = docLuuY(convId);
  const khoHoi = kho || lu ? { ...(kho ?? {}), suCo: [...(kho?.suCo ?? []), ...(lu?.ds ?? [])], tomLuoc: kho?.tomLuoc ?? [] } : null;
  const r = await goiAI("hoiNhanh", promptHoi(list, meta.gender, cauHoi, { toiDa, kho: khoHoi, ghiChu: meta.ghiChu }), { maxTokens: 800 });
  const j = docJSON(r.text);
  log(`hỏi nhanh ${maskId(convId)}: $${r.usd.toFixed(5)}, model chạy: ${r.modelThat ?? "?"}`);
  // v0.2 + 19/11: code tự ghi phạm vi THẬT đã đọc, để "không thấy" không bị hiểu thành "không có".
  const tu = tuNgayAI(list, toiDa);
  const pv = coDu && !kho ? ` (đã xem toàn bộ chat, từ ${tu})`
    : kho ? ` (chi tiết: chat từ ${tu}; phần trước đó, từ ${kho.tuNgay}, chỉ có bản tóm sự cố)`
    : ` ⚠ Trợ lý mới đọc chat từ ${tu}. Phần trước đó CHƯA đọc nên có thể bỏ sót.`;
  return { traLoi: `${j.tra_loi || ""}${pv}`, nguon: nguonChiTiet(list, j.nguon, meta.ghiChu) };
}

async function viet(convId, form) {
  const file = join(CACHE, encodeURIComponent(convId) + ".json");
  const saved = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  // v0.2: trước khi viết, liếc Pancake. Học viên nhắn thêm sau khi tóm tắt ⇒ KHÔNG viết từ dữ liệu cũ, báo để cập nhật.
  if (saved) {
    const liec = await liecTinMoi(convId);
    if (liec.newestId && liec.newestId !== saved.latestId) {
      // 19/11: chỉ bắt cập nhật khi tin mới có nội dung đáng kể; "dạ", "ok" thì viết luôn.
      const tm = tinMoiSau(saved.latestId, liec);
      if (!tm || tm.dangKe) return { canCapNhat: true, soTinMoi: tm ? tm.so : "nhiều" };
    }
  }
  // 20/11: sổ tay + ca mẫu REF SỬA BÀI. CHƯA BẬT cho GV (REF_SUA_BAI=1 mới bật) cho tới khi founder chấm mù xong.
  const ref = env.REF_SUA_BAI === "1" ? refChoViet(saved?.card, form) : null;
  const r = await goiAI("vietNhap", promptViet(saved?.card, form, saved?.tinMoiNhat, ref), { maxTokens: 2500 });
  const bubbles = (docJSON(r.text).bubbles || []).map(String).map((s) => s.trim()).filter(Boolean);
  if (!bubbles.length) throw new Error("AI chưa viết được, thử lại");
  log(`viết nháp ${maskId(convId)}: ${bubbles.length} bong bóng, $${r.usd.toFixed(5)}, model chạy: ${r.modelThat ?? "?"}`);
  return { bubbles, kiemTra: kiemTra(bubbles, saved?.card, form.hen) };
}

const readBody = (req) => new Promise((ok, bad) => { let s = ""; req.on("data", (c) => { s += c; if (s.length > 1e5) req.destroy(); }); req.on("end", () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { bad(e); } }); });
const send = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(obj)); };

http.createServer(async (req, res) => {
  // Chỉ nhận lời gọi từ tiện ích (có header riêng). Trang web lạ không gửi được header này mà không qua preflight, và server không trả preflight.
  if (req.method === "OPTIONS") { res.writeHead(403); return res.end(); }
  if (req.headers["x-tro-ly"] !== "1") return send(res, 403, { loi: "Không phải tiện ích Trợ lý" });
  const url = new URL(req.url, "http://127.0.0.1");
  try {
    if (url.pathname === "/api/suc-khoe") return send(res, 200, { ok: true, page: "Page lớn", batDau: BAT_DAU,
      model: { tomTat: `${env.AI_MODEL_TOM_TAT} (${env.AI_EFFORT_TOM_TAT || "low"})`, vietNhap: `${env.AI_MODEL_VIET_NHAP} (${env.AI_EFFORT_VIET_NHAP || "low"})`, hoiNhanh: `${env.AI_MODEL_HOI_NHANH} (${env.AI_EFFORT_HOI_NHANH || "low"})` } });
    if (url.pathname === "/api/giao-trinh") return send(res, 200, danhSachChon(BAN_GT));
    const m = url.pathname.match(/^\/api\/hoi-thoai\/([^/]+)\/(the|hoi|viet|vi-tri|chemistry)$/);
    if (!m) return send(res, 404, { loi: "Không có đường này" });
    const convId = decodeURIComponent(m[1]);
    if (!thuocPageLon(convId)) return send(res, 400, { loi: "Hội thoại không thuộc Page lớn (bản thử chỉ hỗ trợ Page lớn)" });
    if (m[2] === "the") return send(res, 200, await theBoiCanhMotLan(convId, url.searchParams.get("doc_lai") === "1"));
    // 19/11: dòng gán màu hiệu chuẩn lấy riêng, không chờ thẻ (thẻ có thể đang đọc lâu hoặc lỗi chi tiêu).
    if (m[2] === "chemistry" && req.method === "GET") return send(res, 200, { hieuChuan: thongTinHieuChuan(convId) });
    const body = await readBody(req);
    if (m[2] === "hoi") return send(res, 200, await theoHoiThoai(convId, () => hoi(convId, body.cauHoi || "")));
    if (m[2] === "viet") return send(res, 200, await theoHoiThoai(convId, () => viet(convId, body.form || {})));
    if (m[2] === "vi-tri") return send(res, 200, { viTri: chonViTri(convId, body.ma ?? null) });
    if (m[2] === "chemistry") {
      // Chỉ máy bật hiệu chuẩn mới được ghi nhãn.
      if (!batHieuChuan()) return send(res, 403, { loi: "Máy này không bật chế độ hiệu chuẩn Chemistry" });
      const f = join(CACHE, encodeURIComponent(convId) + ".json");
      const saved = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null;
      luuNhan(convId, { mau: body.mau, lyDo: body.lyDo, soTin: saved?.phamVi?.tongTin ?? saved?.soTin ?? null, tuNgay: saved?.phamVi?.tuNgay ?? null });
      log(`hiệu chuẩn Chemistry ${maskId(convId)}: đã gán`);
      return send(res, 200, { hieuChuan: thongTinHieuChuan(convId) });
    }
  } catch (e) {
    const msg = e.code === "het_han_muc_ngay" || e.code === "het_han_muc_hoi_thoai" ? e.message : e.code === "tu_choi" ? "AI từ chối yêu cầu này" : String(e.message || e).slice(0, 200);
    log(`lỗi: ${msg}`);
    return send(res, 500, { loi: msg });
  }
}).listen(PORT, "127.0.0.1", () => log(`Trợ lý đang chạy tại http://127.0.0.1:${PORT} · tóm tắt ${env.AI_MODEL_TOM_TAT} · viết ${env.AI_MODEL_VIET_NHAP} · hỏi ${env.AI_MODEL_HOI_NHANH} · chỉ đọc Pancake`));
