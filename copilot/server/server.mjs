// Máy chủ Trợ lý Sửa Bài, chạy trên máy của quản lý (chỉ nghe 127.0.0.1). CHỈ ĐỌC Pancake, không gửi tin.
// Chạy: npm run chay
import http from "node:http";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { goiAI, env, theoHoiThoai } from "../lib/ai.mjs";
import { layTinNhan, thuocPageLon, liecTinMoi } from "./pancake.mjs"; import * as CLT from "./checklist-tin.mjs";
import { deXungHo } from "./xung-ho-the.mjs"; // 13/12: xưng hô theo hồ sơ
import { batXungHo } from "./dong-bo-xung-ho.mjs";
import { batDongHanh } from "./dong-bo-dong-hanh.mjs";
import { goiChoTienIch } from "../lib/luat-goi.mjs";
import { doiMaThe, dieuKienDan as dieuKienDanGoc } from "./the-cap-nhat-dan.mjs";
import { promptThe, promptCapNhatThe, promptHoi, promptViet, promptVietC, promptVietS, promptVietT, boiCanhVietC, kiemTra, docJSON, tachBuoc, xungHo, tachPhien, kiemNguon, tuNgayAI, xuLyPhien, canLuuYChoViet, soClipLuot } from "./prompts.mjs";
import { traViTri, danhSachChon } from "./giao-trinh.mjs";
import { batChuanBiSan } from "./chuan-bi-san.mjs";
import { batQuetDem } from "./quet-dem.mjs";
import { batHieuChuan, luuNhan, thongTinHieuChuan } from "./hieu-chuan.mjs";
import { hoSoTuPancake } from "./ho-so-tu-pancake.mjs";
import { theHocVien } from "./the-hoc-vien.mjs";
import { viecCSKH } from "./viec-cskh.mjs";
import { dongBoHoSo, trangThaiDongBo, ghiTaiSheet, docThan, kiemFile, kiemFileCa, dongBoCa, kiemFileSales, dongBoSales } from "./dong-bo-ho-so.mjs";
import { quyenVideo } from "./quyen-video.mjs";
import { ghiChuPancake } from "./ghi-chu-pancake.mjs"; // 13/12 thầy duyệt: Sales Chốt ⇒ máy tự ghi dòng mã khoá vào ghi chú Pancake
import * as CL from "./checklist.mjs"; // 15/12: checklist của GV trong ca
import { xuLyBaoLuu } from "./bao-luu-tro-ly.mjs"; // 14/12: bảo lưu trong khung
import { xuLyKichHoat } from "./kich-hoat-tro-ly.mjs"; // 17/12: kích hoạt khoá học trong khung
import { xuLyBienLai } from "./bien-lai.mjs"; // 17/12: xuất biên lai thu tiền (Sales và Quản lý xuất; chỉ Quản lý sửa chính sách)
import { xuLyChuaDoc } from "./chua-doc.mjs"; // 18/12 thầy: rời hội thoại chưa đọc mà chưa xử lý ⇒ đánh dấu lại chưa đọc (công tắc tắt mặc định)
import { traNot, chanTaoHoSo, hanTraNotCua as phieuHanTraNot } from "./tra-not.mjs"; // 19/12 SCT: máy nhớ hạn trả nốt (cọc / trả một phần)
import { kiem as kiemTaoHS, tao as taoHS, layDanhMuc as dmTaoHS, xuatCsv as xuatDonMP } from "./tao-ho-so.mjs"; import { guiTin as guiTinHS, coAnh as coAnhHS } from "./gui-tin-pancake.mjs"; import { ganTag as ganTagHS } from "./gan-tag-ho-so.mjs"; import { deXuat as phieuDeXuat, chot as phieuChot, tim as phieuTim, theoId as phieuTheoId, danhDauNoi as phieuDaNoi, maTrang as maTrangPC, huy as phieuHuy } from "./phieu-chot.mjs"; // 13/12 thầy: Xác nhận + Gửi tự động // 13/12 thầy: TẠO HỒ SƠ một bấm (app Hồ sơ + Sales/nền tảng mô phỏng)
import { inPhieuLuong } from "./phieu-luong.mjs";
import { danhSach as dsNhacTB, danhDau as danhDauTB, datLuat as luatTB, datLuot as luotTB, ghiChoWeb as ghiNhacTB, xemTin as xemTinTB, phienNTB } from "./nhac-tra-bai.mjs";
import { soanThu, guiThu, hanGui, batXemHoiAm } from "./gui-thu.mjs"; // 01/12 thầy: thư thayminhpiano, CSKH duyệt 2 lần
import { dangNhap, phienCua, toi, maThu, caTruc, nhanSu, xinThemGio, ketQuaGio, traVe } from "./dang-nhap.mjs";
import { batVietSan as vietSanPhieuDG } from "./phieu-danh-gia.mjs";
import { nhacTay } from "./nhac-tay.mjs";
import { batXacNhan, kiemNgay as kiemXacNhan } from "./xac-nhan-nhac.mjs";
import { batThieuMa } from "./thieu-ma.mjs";
import { batDoiChieu } from "./doi-chieu-sales.mjs";
import { kiemDoi } from "./bao-luu-web.mjs";
import { batTagBaoLuu, baoLuuDoi, canhTag } from "./tag-bao-luu.mjs"; // tag Bảo lưu tự gắn / tự gỡ: hai công tắc GAN_THAT, GO_THAT trong file đó
import { batSoanTruoc } from "./cau-rieng.mjs"; // 02/12 thầy: máy soạn trước câu riêng (00:05 + bù trong giờ làm), chỉ đọc Pancake
import { SO_TAY, GIONG, GIONG_MOI, VIET_TAT_MOI, chonCaMau, caMauText, giongChoTacVu } from "./ref-sua-bai.mjs";
import { noiDungS, noiDungT, chonTuMa, timLoi, soThuocChoTienIch } from "./so-thuoc.mjs";
import { mucThan, chuanBiT, TEN_MUC, canCuChao } from "./sua-bai-t.mjs";
import { batCauThat, vietCauThat } from "./cau-that.mjs";
import { chenClip, galleryChoTienIch } from "./gallery.mjs"; // 03/12 (DL-049): gợi ý clip Gallery cho bản Sửa bài
import { maHv, cauTrongNhap, ghiPhien } from "./nho-cau.mjs"; // DL-046: nghỉ 5 học viên
import { xuLyVanHanh } from "./van-hanh.mjs"; // bot Zalo giao ca theo lượt (Quốc Dũng)
import { capNhatLichSuCu, docKho, docKhoCu, loiNen, dangDocNen, canKhoiDongLaiNen, choNen, khungChiTiet, dauHieu, DOC_GAN, quetLuuY, docLuuY, cauNghiVan, ngayTheoNguon } from "./lich-su-cu.mjs";
// 20/11 (ca một học viên): danh sách CẦN LƯU Ý lấy kho bản mới; chưa có thì dùng tạm kho bản cũ, KHÔNG để trống.
const khoHienThi = (convId) => docKho(convId) ?? docKhoCu(convId);
// 22/11 (founder "nối vào luôn"): thêm SỔ GIỌNG VĂN bản C (có luật từ nguồn ref 21–22/11 và lời chấm vòng 2); ca mẫu ghi rõ học gì.
// 23/11 (anh Dũng): thêm sổ giọng các tác vụ ngoài Sửa bài (giongKhac) theo tác vụ GV chọn.
const refChoViet = (card, form) => ({ soTay: SO_TAY, giong: GIONG, giongKhac: giongChoTacVu(form.tacVu), caMau: caMauText(chonCaMau({ flow: form.flow, loiText: [form.loiMoi, form.canTap, ...(form.loiCu || []).map((x) => x.ten)].join(" "), cap: card?.xung_ho?.cap, tep: card?.xung_ho?.tep }), { banC: true }) });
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
// 02/12 (anh Dũng duyệt): thử bản C ngay trong khung Trợ lý, CHỈ trên máy có data-private/cau-hinh.json "vietBanC": true.
// Không bật thì chỉ có bản A như cũ. Bản C: GV gõ Ghi chú GV (chẩn đoán + thuốc), AI lo phần khéo. "C+" = bản C với sổ giọng mới (30/11).
const batBanC = () => { try { return JSON.parse(readFileSync(join(ROOT, "data-private", "cau-hinh.json"), "utf8")).vietBanC === true; } catch { return false; } };
// 02/12 (lần 2): thêm "S" = phương án Sổ thuốc (tool gợi ý các dòng thầy kê, GV chọn, 3 khung Còn lỗi / Đạt lưu ý / Qua bài).
const dsBanViet = () => (batBanC() ? ["A", "C", "C+", "S", "T"] : ["A"]); // T = bản 1 chạm (DL-041)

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
  out = { ...out, card: deXungHo(out.card, convId) }; // 13/12: xưng hô theo hồ sơ; mọi thẻ trả về khung đi qua đây, file đã lưu không đổi
  const chon = existsSync(fileChon(convId)) ? JSON.parse(readFileSync(fileChon(convId), "utf8")) : null;
  // 19/11: kèm thông tin hiệu chuẩn Chemistry (chỉ máy quản lý bật; máy khác nhận null).
  const hieuChuan = thongTinHieuChuan(convId);
  const banViet = dsBanViet(); // 02/12: các bản viết nháp máy này được dùng
  try { return { ...out, hieuChuan, banViet, viTri: traViTri(BAN_GT, out.card?.dang_tap?.bai, out.card?.dang_tap?.trang, chon) }; }
  catch (e) { log(`lỗi tra vị trí giáo trình: ${e.message}`); return { ...out, hieuChuan, banViet }; }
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
      try { return await theBoiCanhLamMoi(convId, { tuDau: true }); } catch (e) { log(`${maskId(convId)}: làm lại thẻ chưa được (${String(e.message || e).slice(0, 120)}), dùng thẻ đã lưu`); }
    }
    const liec = await liecTinMoi(convId);
    const luotClip = soClipLuot([...(liec.tinMoi || [])].reverse()); // 03/12 (DL-049): số clip học viên gửi ở lượt đang chờ trả lời
    if (liec.newestId && saved.latestId === liec.newestId) return ganViTri({ ...lamMoiLuuY(saved, convId), card: xuLyPhien(saved.card), tuBoNho: true, kiemLuc: new Date().toISOString(), luotClip }, convId);
    // 19/11 (giảm chi phí): có tin mới nhưng toàn tin vặt ("dạ", "ok", tin của thầy) ⇒ giữ thẻ, không gọi AI.
    const tm = tinMoiSau(saved.latestId, liec);
    if (tm && !tm.dangKe) return ganViTri({ ...lamMoiLuuY(saved, convId), card: xuLyPhien(saved.card), tuBoNho: true, tinMoiNhe: tm.so, kiemLuc: new Date().toISOString(), luotClip }, convId);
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
  if (cuoi?.vai === "gv") card.phien_moi = { tac_vu: "Chưa có yêu cầu mới", ly_do: `Tin cuối là của GV (${cuoi.t})` };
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
    luotClip: soClipLuot(list), // 03/12 (DL-049): số clip học viên gửi ở lượt đang chờ trả lời
    ai: { model: r.model, modelThat: r.modelThat, usd: r.usd, giay: Math.round((Date.now() - t0) / 100) / 10, cach: dan ? "cập nhật dần" : "từ đầu" },
    // 23/11: mã tin theo thứ tự lượt đọc (để lần sau đổi mã nguồn khi cập nhật dần) + số lần đã cập nhật dần kể từ lần làm từ đầu.
    ids: list.map((m) => m.id), capNhatDan: dan ? { lan: dan.lan, tuLuc: dan.tuLuc } : null };
  writeFileSync(file, JSON.stringify(out));
  log(`thẻ bối cảnh ${maskId(convId)} (${dan ? `cập nhật dần lần ${dan.lan}, ${dan.soMoi} tin mới` : "từ đầu"}): ${list.length} tin, ${out.ai.giay}s, ${r.usd.toFixed(5)}, model chạy: ${r.modelThat ?? "?"}`);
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

// 30/11 (founder duyệt): thầy bấm vào ca ĐÃ CÓ thẻ ⇒ không bắt ngồi chờ. Chờ tối đa 4 giây (đủ cho lượt liếc Pancake khi
// không có tin mới); quá 4 giây (đang đọc tin mới bằng AI, hoặc làm lại thẻ chưa đủ) ⇒ trả NGAY thẻ đã lưu kèm dangCapNhat,
// việc cập nhật vẫn chạy tiếp (dùng chung theBoiCanhMotLan nên không làm trùng); khung Trợ lý tự hỏi lại cho tới khi xong.
// Chưa có thẻ hoặc bấm Đọc lại ⇒ chờ như cũ. Viết nháp vẫn tự chặn khi thẻ chưa theo kịp tin mới (canCapNhat trong viet).
const CHO_KHUNG_MS = 4000;
async function theChoKhung(convId, force) {
  const file = join(CACHE, encodeURIComponent(convId) + ".json");
  if (force || !existsSync(file)) return theBoiCanhMotLan(convId, force);
  let saved; try { saved = JSON.parse(readFileSync(file, "utf8")); } catch { return theBoiCanhMotLan(convId, force); }
  const p = theBoiCanhMotLan(convId, false).then((r) => ({ r }), (e) => ({ e }));
  const xong = await Promise.race([p, new Promise((ok) => setTimeout(() => ok(null), CHO_KHUNG_MS))]);
  if (xong) { if (xong.e) throw xong.e; return xong.r; }
  p.then((x) => { if (x.e) log(`${maskId(convId)}: cập nhật ngầm chưa được (${String(x.e.message || x.e).slice(0, 120)}), khung vẫn hiện thẻ đã lưu`); });
  return ganViTri({ ...lamMoiLuuY(saved, convId), card: xuLyPhien(saved.card), tuBoNho: true, dangCapNhat: true, kiemLuc: new Date().toISOString() }, convId);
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
  if (saved) saved.card = deXungHo(saved.card, convId); // 13/12: đọc thẳng file nên phải đè ở đây nữa
  if (saved) {
    const liec = await liecTinMoi(convId);
    if (liec.newestId && liec.newestId !== saved.latestId) {
      // 19/11: chỉ bắt cập nhật khi tin mới có nội dung đáng kể; "dạ", "ok" thì viết luôn.
      const tm = tinMoiSau(saved.latestId, liec);
      if (!tm || tm.dangKe) return { canCapNhat: true, soTinMoi: tm ? tm.so : "nhiều" };
    }
  }
  // 02/12: bản C / C+ (chỉ máy bật vietBanC). Bản lạ hoặc máy không bật ⇒ bản A như cũ.
  const ban = form.ban && form.ban !== "A" && dsBanViet().includes(form.ban) ? form.ban : "A";
  if (ban === "S") return vietS(convId, form, saved);
  if (ban === "T") return vietT(convId, form, saved);
  if (ban !== "A") return vietC(convId, form, saved, ban);
  // 20/11: sổ tay + ca mẫu REF SỬA BÀI, bật bằng REF_SUA_BAI=1. 22/11: founder cho bật luôn, kèm sổ giọng bản C.
  const ref = env.REF_SUA_BAI === "1" ? refChoViet(saved?.card, form) : null;
  const r = await goiAI("vietNhap", promptViet(saved?.card, form, saved?.tinMoiNhat, ref), { maxTokens: 2500 });
  const bubbles = (docJSON(r.text).bubbles || []).map(String).map((s) => s.trim()).filter(Boolean);
  if (!bubbles.length) throw new Error("AI chưa viết được, thử lại");
  log(`viết nháp ${maskId(convId)}: ${bubbles.length} bong bóng, $${r.usd.toFixed(5)}, model chạy: ${r.modelThat ?? "?"}`);
  return { bubbles, ban: "A", kiemTra: kiemTra(bubbles, saved?.card, form.hen) };
}

/** 02/12 · bản C trong khung Trợ lý: giống chấm mù vòng 2 (promptVietC, 1 ca mẫu Thầy Minh + 1 ca thầy Dũng),
 *  bối cảnh lấy từ chat thật đọc từ Pancake (chỉ đọc). "C+" dùng sổ giọng mới. */
async function vietC(convId, form, saved, ban) {
  const ghiChuGV = String(form.ghiChuGV || "").trim().slice(0, 2000);
  if (!ghiChuGV) throw new Error("Gõ Ghi chú GV trước nhé: bản C chỉ lấy chẩn đoán và cách tập từ ô này");
  if (!saved?.card) throw new Error("Chưa có thẻ bối cảnh của học viên này, mở lại học viên rồi viết");
  const { list } = await tin(convId);
  const card = saved.card;
  const mau = chonCaMau({ flow: form.flow, loiText: ghiChuGV, cap: card?.xung_ho?.cap, tep: card?.xung_ho?.tep }, { soMinh: 1, soDung: 1 });
  const ref = ban === "C+" ? { giong: GIONG_MOI, vietTat: VIET_TAT_MOI } : { giong: GIONG };
  ref.caMau = caMauText(mau, { banC: true });
  const formC = { flow: form.flow, hen: form.hen, ghiChuGV, khongDua: !!form.khongDua };
  const r = await goiAI("vietNhap", promptVietC(card, formC, boiCanhVietC(list, saved), ref), { maxTokens: 3000 });
  const bubbles = (docJSON(r.text).bubbles || []).map(String).map((s) => s.trim()).filter(Boolean);
  if (!bubbles.length) throw new Error("AI chưa viết được, thử lại");
  log(`viết nháp bản ${ban} ${maskId(convId)}: ${bubbles.length} bong bóng, mẫu ${mau.map((c) => c.id).join("+")}, $${r.usd.toFixed(5)}, model chạy: ${r.modelThat ?? "?"}`);
  return { bubbles, ban, caMau: mau.map((c) => c.id), kiemTra: kiemTra(bubbles, card, form.hen, { ban, ghiChuGV }) };
}

/** 02/12 · phương án Sổ thuốc: GV chọn dòng trong sổ; chữ cho câu lệnh do code soạn từ mã dòng (noiDungS), AI chỉ diễn đạt. */
async function vietS(convId, form, saved) {
  if (!saved?.card) throw new Error("Chưa có thẻ bối cảnh của học viên này, mở lại học viên rồi viết");
  const nd = noiDungS(form);
  if (nd.trong) throw new Error(nd.kq === "con_loi" ? "Chọn ít nhất một lỗi (hoặc gõ Ghi chú thêm) trước nhé" : "Chọn phần giao tiếp hoặc lưu ý trước nhé");
  const { list } = await tin(convId);
  const card = saved.card;
  const mau = chonCaMau({ flow: nd.flow, loiText: nd.loiText, cap: card?.xung_ho?.cap, tep: card?.xung_ho?.tep }, { soMinh: 1, soDung: 1 });
  // DL-040: có lời thầy đi kèm ý thì bật mục CÁCH NÓI trong câu lệnh.
  const ref = { giong: GIONG_MOI, vietTat: VIET_TAT_MOI, caMau: caMauText(mau, { banC: true }), loiThay: nd.soLoiThay > 0 };
  const r = await goiAI("vietNhap", promptVietS(card, { kq: nd.kq, hen: form.hen, khongDua: !!form.khongDua }, nd.text, boiCanhVietC(list, saved), ref), { maxTokens: 3000 });
  // 02/12 (DL-039): AI ghi bước của từng bong bóng (chao/khen/che/ly_do/sua/hen) ⇒ tách chữ và nhãn, kiểm thứ tự bằng code.
  const { bubbles, buoc } = tachBuoc(docJSON(r.text).bubbles);
  if (!bubbles.length) throw new Error("AI chưa viết được, thử lại");
  log(`viết nháp bản S (${nd.kq}) ${maskId(convId)}: ${bubbles.length} bong bóng, ${nd.soLoiThay} ý có lời thầy, mẫu ${mau.map((c) => c.id).join("+")}, $${r.usd.toFixed(5)}, model chạy: ${r.modelThat ?? "?"}`);
  return { bubbles, buoc, ban: "S", caMau: mau.map((c) => c.id), noiDung: nd.text, kiemTra: kiemTra(bubbles, card, form.hen, { ban: "S", ghiChuGV: nd.tatCa, buoc }) };
}

/** 02/12 · bản 1 chạm (DL-041): GV chỉ cho bệnh (lỗi + vị trí) và xác nhận lỗi cũ còn / hết; AI tự kê từ tủ thuốc của các lỗi đó và viết.
 *  Trả thêm "ke" (đơn AI kê, để GV soát) và "chon" (các dòng AI đã chọn, theo dạng form Sổ thuốc, để mở sang Sổ thuốc chỉnh tay). */
/** 04/12 (anh Dũng chốt, DL-054): nháp bản Sửa bài chỉ ghép CÂU THẬT của các thầy (server/cau-that.mjs). Không gọi AI. */
function vietThat(convId, form, saved, card, list) {
  const hc = thongTinHieuChuan(convId), giong = mucThan(form.giong, hc?.blind ? null : hc?.nhan?.mau ?? null, { khongTuXet: !!hc?.blind }), muc = giong.muc === "than" ? "than" : giong.muc === "cang" ? "cang" : "lich_su";
  const r = vietCauThat(convId, form, { card, list, saved, than: muc === "than" }), { nd } = r;
  const cc = chenClip(r.bubbles, r.buoc, r.clips), { bubbles, buoc } = cc, linkDuoc = r.clips.map((c) => c.link);
  const coDap = nd.dapKhop.length > 0 && !r.thieu.some((t) => t.startsWith("câu đáp"));
  const chao = { loai: coDap ? "tin_kem" : "binh_thuong", ten: coDap ? "tin nhắn học viên gửi kèm" : "chào bình thường", canCu: "", khop: true, kemKhac: !!r.kem.khac && !coDap, lyDo: r.kem.lyDo };
  const giongRa = { muc, ten: TEN_MUC[muc], nguon: giong.muc === "tu_xet" ? "mặc định" : giong.nguon };
  const noiDung = r.bubbles.map((b, i) => `${r.nguon[i]} · ${b}`).join("\n");
  log(`ghép câu thật (${nd.kq}) ${maskId(convId)}: ${bubbles.length} bong bóng${r.thieu.length ? `, kho thiếu: ${r.thieu.join("; ")}` : ""}`);
  return { bubbles, buoc, ban: "T", cauThat: true, thieu: r.thieu, caMau: [], noiDung, ke: [], chon: null, loiCu: nd.loiCu, coKhen: nd.coKhen, giong: giongRa, chao, loiChinh: nd.loiChinh, clipGhi: nd.clipGhi,
    clipGallery: cc.chen.map(({ id, nhan, link, o, tuThem }) => ({ id, nhan, link, o, tuThem })), linkDuoc,
    kiemTra: kiemTra(bubbles, card, form.hen, { ban: "T", ghiChuGV: noiDung, buoc, loiCu: nd.loiCu, coKhen: nd.coKhen, giong: muc, chao, clipGhi: nd.clipGhi, linkDuoc, cauThat: true }) };
}
async function vietT(convId, form, saved) {
  if (!saved?.card) throw new Error("Chưa có thẻ bối cảnh của học viên này, mở lại học viên rồi viết");
  if (noiDungT(form).trong) throw new Error((form.kq || "con_loi") === "con_loi" ? "Bấm ít nhất một lỗi (hoặc gõ Ghi thêm) trước nhé" : "Chọn phần giao tiếp hoặc bấm lưu ý trước nhé");
  const { list, meta } = await tin(convId);
  const card = saved.card;
  if (batCauThat()) return vietThat(convId, form, saved, card, list); // DL-054: chỉ dùng câu thật, không gọi AI
  // DL-045: nhãn Chemistry quản lý đã gán (CHỈ ĐỌC, không đổi, không hiện màu) → mức giọng. Máy không bật hiệu chuẩn thì không có nhãn: AI tự xét.
  // Giữ sạch chấm mù: hội thoại đang nằm trong một đợt chấm mù thì KHÔNG dùng nhãn của đợt và KHÔNG cho AI tự xét mức thân
  // (lý do AI đưa ra sẽ hiện trên khung, quản lý đọc được trước khi chấm) ⇒ giọng lịch sự mặc định, trừ khi thầy bấm chọn giọng.
  const hc = thongTinHieuChuan(convId), chamMu = !!hc?.blind;
  const nhanMau = chamMu ? null : hc?.nhan?.mau ?? null;
  // chuanBiT: xoay tủ thuốc, bốc ca mẫu và "kiểu của lượt này" từ kho câu, đánh dấu câu đáp khớp lời học viên (DL-044).
  const { prompt, nd, mau, giong, daDua, bc, clips } = chuanBiT(form, { card, list, saved, ghiChu: meta?.ghiChu, nhanMau, khongTuXet: chamMu, hv: maHv(convId) });
  const r = await goiAI("vietNhap", prompt, { maxTokens: 3500 });
  const j = docJSON(r.text);
  const tho = tachBuoc(j.bubbles);
  if (!tho.bubbles.length) throw new Error("AI chưa viết được, thử lại");
  // DL-049, luật 10: link clip Gallery do CODE chèn vào chỗ dấu [[CLIP n]] (AI quên dấu thì code tự thêm sau bước Sửa). AI tự gõ link thì dòng kiểm báo.
  const cc = chenClip(tho.bubbles, tho.buoc, clips), { bubbles, buoc } = cc;
  const cat = (x, n = 300) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const ke = (Array.isArray(j.ke) ? j.ke : []).map((k) => ({ ma: cat(k?.ma, 40), ten: timLoi(cat(k?.ma, 40))?.ten || cat(k?.loi ?? k?.ma, 80), nguyen_nhan: cat(k?.nguyen_nhan), cach_tap: (Array.isArray(k?.cach_tap) ? k.cach_tap : [k?.cach_tap]).map((x) => cat(x)).filter(Boolean).slice(0, 4), lieu: cat(k?.lieu) })).filter((k) => k.ten).slice(0, 4);
  const maBao = [...(Array.isArray(j.ke) ? j.ke : []).flatMap((k) => (Array.isArray(k?.dong) ? k.dong : [])), ...(Array.isArray(j.dong_khac) ? j.dong_khac : [])];
  const chon = chonTuMa(maBao, form);
  // DL-046: phiên đếm theo học viên; MỌI câu đã đưa cho AI ở lượt này nghỉ 5 học viên (đo đối chứng 02/12: nhớ hết thì mức lặp 18–23%,
  // chỉ nhớ câu nằm trong nháp thì 20–30%). cauDung chỉ để ghi log: bao nhiêu câu của kho thật sự vào nháp.
  const chao = canCuChao(j.chao_theo, bc); // DL-047: câu chào dựa trên điều gì, đoạn trích có thật trong bối cảnh không
  const cauDung = cauTrongNhap(daDua, bubbles);
  const phien = ghiPhien(convId, daDua);
  const coKhen = nd.coKhen; // DL-048: GV có bấm điểm tốt hoặc gõ ô Khen
  // Giọng của lượt này (không phải màu Chemistry): mức + nguồn; AI tự xét thì kèm lý do một câu, không lưu lại.
  const aiChon = ["than", "lich_su", "cang"].includes(cat(j.muc_than, 20)) ? cat(j.muc_than, 20) : "lich_su";
  const giongRa = giong.muc === "tu_xet" ? { muc: aiChon, ten: TEN_MUC[aiChon], nguon: giong.nguon, viSao: cat(j.vi_sao, 200) } : { muc: giong.muc, ten: TEN_MUC[giong.muc], nguon: giong.nguon };
  log(`viết nháp bản Sửa bài (${nd.kq}) ${maskId(convId)}: ${bubbles.length} bong bóng, ${ke.length} lỗi AI kê, giọng ${giongRa.muc} (${giong.nguon}), chào theo ${chao.loai}${chao.khop ? "" : " (KHÔNG thấy căn cứ)"}, phiên ${phien}${nd.loiChinh?.tuDua ? `, lỗi về tay lên làm lỗi chính (${nd.loiChinh.ma})` : ""}${nd.soClip >= 2 ? `, ${nd.soClip} clip một lượt` : ""}${clips.length ? `, ${clips.length} clip Gallery${cc.chen.some((x) => x.tuThem) ? " (code tự thêm link)" : ""}` : ""} · ${cauDung.length} câu của kho vào nháp, ${daDua.length} câu nghỉ 5 học viên${nd.dapKhop.length ? `, câu đáp khớp: ${nd.dapKhop.join("+")}` : ""}, mẫu ${mau.map((c) => c.id).join("+")}, $${r.usd.toFixed(5)}, model chạy: ${r.modelThat ?? "?"}`);
  const linkDuoc = clips.map((c) => c.link);
  return { bubbles, buoc, ban: "T", caMau: mau.map((c) => c.id), noiDung: nd.text, ke, chon, loiCu: nd.loiCu, coKhen, giong: giongRa, chao,
    loiChinh: nd.loiChinh, clipGhi: nd.clipGhi, clipGallery: cc.chen.map(({ id, nhan, link, o, tuThem }) => ({ id, nhan, link, o, tuThem })), linkDuoc, // DL-049
    kiemTra: kiemTra(bubbles, card, form.hen, { ban: "T", ghiChuGV: nd.tatCa, buoc, loiCu: nd.loiCu, coKhen, giong: giongRa.muc, chao, clipGhi: nd.clipGhi, linkDuoc }) };
}

const readBody = (req) => new Promise((ok, bad) => { let s = ""; req.on("data", (c) => { s += c; if (s.length > 1e5) req.destroy(); }); req.on("end", () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { bad(e); } }); });
const send = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(obj)); };

// 15/12: nguồn cho checklist (lịch trực của web Đăng ký ca, nhân sự, 30 tin gần nhất của một hội thoại). Không gọi AI.
// 15/12 thầy: Request Check ở Page nhỏ và Zalo ⇒ checklist biết page của từng ca, đọc 30 tin Page nhỏ / Zalo bằng checklist-tin.mjs (chỉ đọc, không đọc nhóm).
const CL_NGUON = { truc: caTruc, nhanSu, log, xinThemGio, ketQuaGio, traVe, pageLon: thuocPageLon, trang: CLT.trangCua, duongMo: CLT.duongMo, maCacTrang: CLT.maCacTrang,
  tinMoi: async (conv) => (CLT.trangCua(conv) === "NHO" || CLT.trangCua(conv) === "ZALO" ? CLT.tinTrang(conv) : (await layTinNhan(conv, 30, 15e3)).list.map((m) => ({ ms: Date.parse(String(m.utc).replace(/(\.\d+)?$/, "Z")), gv: m.vai === "gv", nguoi: m.nguoi, text: m.text || "", kem: !!(m.clip || m.anh || m.sticker) }))),
  // 15/12 thầy: AI đọc 20 tin để xếp loại việc, nhận ca gấp (checklist-ai.mjs). Chỉ chạy khi che-do.json có "ai": true.
  doanChat: async (conv) => (await layTinNhan(conv, 20, 15e3)).list.map((m) => ({ ms: Date.parse(String(m.utc).replace(/(\.\d+)?$/, "Z")), vai: m.vai, nguoi: m.nguoi, text: m.text, clip: !!m.clip, anh: !!m.anh })),
  goiAI: (viec, lenh, o) => theoHoiThoai(null, () => goiAI(viec, lenh, o)) };
setInterval(() => CL.capNhat(CL_NGUON).catch((e) => log("checklist: lỗi " + String(e.message || e).slice(0, 80))), 60e3);

http.createServer(async (req, res) => {
  // Chỉ nhận lời gọi từ tiện ích (có header riêng). Trang web lạ không gửi được header này mà không qua preflight, và server không trả preflight.
  if (req.method === "OPTIONS") { res.writeHead(403); return res.end(); }
  // 28/11: Cảnh báo vận hành / bot Zalo (trang /van-hanh + /api/van-hanh/*), xem server/van-hanh.mjs.
  const url0 = new URL(req.url, "http://127.0.0.1");
  if (url0.pathname === "/van-hanh" || url0.pathname.startsWith("/api/van-hanh/")) {
    try { if (await xuLyVanHanh(req, res, url0, send)) return; } catch (e) { log(`vận hành lỗi: ${e.message}`); return send(res, 500, { loi: String(e.message || e).slice(0, 200) }); }
  }
  if (req.headers["x-tro-ly"] !== "1") return send(res, 403, { loi: "Không phải tiện ích Trợ lý" });
  const url = new URL(req.url, "http://127.0.0.1");
  try {
    if (url.pathname === "/api/suc-khoe") return send(res, 200, { ok: true, page: "Page lớn", batDau: BAT_DAU,
      model: { tomTat: `${env.AI_MODEL_TOM_TAT} (${env.AI_EFFORT_TOM_TAT || "low"})`, vietNhap: `${env.AI_MODEL_VIET_NHAP} (${env.AI_EFFORT_VIET_NHAP || "low"})`, hoiNhanh: `${env.AI_MODEL_HOI_NHANH} (${env.AI_EFFORT_HOI_NHANH || "low"})` } });
    if (url.pathname === "/api/giao-trinh") return send(res, 200, danhSachChon(BAN_GT));
    if (url.pathname === "/api/luat-goi") return send(res, 200, goiChoTienIch()); // 15/12: tiện ích đọc luật gói chung, không viết cứng
    // 28/11: đăng nhập mã 6 số (dùng chung Đăng ký ca / Hồ sơ học viên). Log chỉ ghi tên nhân sự, không ghi mã.
    if (url.pathname === "/api/dang-nhap" && req.method === "POST") { const r = await dangNhap((await readBody(req)).ma); log(r.loi ? "đăng nhập Trợ lý: không thành công" : `đăng nhập Trợ lý: ${r.ten} · ${r.id}`); return send(res, r.loi ? 401 : 200, r); }
    if (url.pathname === "/api/ma-thu") return send(res, 200, { nhom: await maThu() });
    if (url.pathname === "/api/toi" && req.method === "POST") { const r = await toi((await readBody(req)).phien); return send(res, r.loi ? 401 : 200, r); }
    // 28/11: đồng bộ sheet Hồ sơ thật (tiện ích tải sheet trong Chrome rồi gửi file về; máy chủ dựng lại dữ liệu). Một chiều, không ghi sheet.
    // 28/11: pilot cấp / gỡ quyền xem video Drive (web Hồ sơ → tiện ích → đây → Apps Script của thầy)
    // 29/11: quản lý xuất phiếu lương mỗi GV một file PDF (web Đăng ký ca gửi trang phiếu đã dựng, máy in bằng Chrome không giao diện)
    if (url.pathname === "/api/phieu-luong" && req.method === "POST") { let b; try { b = JSON.parse((await docThan(req, 40e6)).toString("utf8")); } catch { return send(res, 400, { loi: "Dữ liệu phiếu lỗi" }); } const r = await inPhieuLuong(b, log); return send(res, r.loi ? 400 : 200, r); }
    // 29/11 thầy: danh sách cần nhắc trả bài (CSKH). Chỉ đọc bộ đệm + ghi trạng thái CSKH đánh dấu; không gửi gì lên Pancake.
    if (url.pathname === "/api/nhac-tra-bai" && req.method === "GET") return send(res, 200, dsNhacTB());
    if (url.pathname === "/api/nhac-tra-bai/danh-dau" && req.method === "POST") { const b = await readBody(req); const r = danhDauTB(b); if (!r.loi) log(`nhắc trả bài: ${b.ai || "CSKH"} đánh dấu ${b.kq === "da" ? "đã nhắc" : "chưa nhắc"}`); return send(res, r.loi ? 400 : 200, r); }
    if (url.pathname === "/api/nhac-tra-bai/luot" && req.method === "POST") { const b = await readBody(req); const r = luotTB(b); if (!r.loi) log(`nhắc trả bài: ${b.ai || "CSKH"} chốt lượt ${r.n} người`); return send(res, r.loi ? 400 : 200, r); }
    if (url.pathname === "/api/nhac-tra-bai/luat" && req.method === "POST") { const b = await readBody(req); const r = luatTB(b); if (!r.loi) log(`nhắc trả bài: ${b.ai || "CSKH"} đặt ${b.loai}`); return send(res, r.loi ? 400 : 200, r); }
    if (url.pathname === "/api/nhac-tra-bai/phien") return send(res, 200, phienNTB()); // 01/12: Trợ lý hỏi mỗi 15 giây, đổi thì tải lại
    if (url.pathname === "/api/gui-thu/soan" && req.method === "POST") { const r = soanThu(await readBody(req), log); return send(res, r.loi ? 400 : 200, r); }
    if (url.pathname === "/api/gui-thu/gui" && req.method === "POST") { const r = await guiThu(await readBody(req), log); return send(res, r.loi ? 400 : 200, r); }
    if (url.pathname === "/api/gui-thu/han" && req.method === "POST") { const r = await hanGui(); return send(res, r.loi ? 400 : 200, r); }
    if (url.pathname === "/api/nhac-tra-bai/xem" && req.method === "POST") { const b = await readBody(req); const r = await xemTinTB(b); return send(res, r.loi ? 400 : 200, r); } // 30/11: 5 tin cuối, chỉ đọc, không lưu
    if (url.pathname === "/api/viec-cskh" && req.method === "GET") { const r = viecCSKH(); return send(res, r.loi ? 500 : 200, r); }
    // 14/12 thầy: web Hồ sơ vừa lưu bảo lưu ⇒ xét tag đúng hội thoại đó ngay. Trả lời liền, việc xét chạy nền để web không phải chờ.
    if (url.pathname === "/api/bao-luu-doi" && req.method === "POST") { const b = await readBody(req), k = kiemDoi(b); if (!k.loi) baoLuuDoi(b, log).catch((e) => log("tag bảo lưu: lỗi " + String(e.message || e).slice(0, 80))); return send(res, k.loi ? 400 : 200, k.loi ? k : { ok: true }); }
    if (url.pathname === "/api/nhac-tay" && req.method === "POST") { const b = await readBody(req); const r = nhacTay(b); if (!r.loi) { log(`hồ sơ: ${b.ai || "CSKH"} ${b.kq === "da" ? "xác nhận tay đã nhắc" : b.kq === "gui" ? "Trợ lý thấy đã gửi" : b.kq === "bo" ? `để lại: ${String(b.lydo || "").trim().slice(0, 200)}` : "bỏ xác nhận tay"} ${b.k}`); if (b.kq === "da") kiemXacNhan(b.ma, log); } return send(res, r.loi ? 400 : 200, r); } // 30/11: dấu bấm tay CSKH lưu máy chủ
    // 30/11: phiếu đánh giá cuối khoá (AI viết theo giọng thầy từ lời sửa GV trên Pancake). Chỉ ghi file trong data-private.
    if (url.pathname === "/api/quyen-video" && req.method === "POST") { const r = await quyenVideo(await readBody(req), log); return send(res, r.loi ? 400 : 200, r); }
    if (url.pathname === "/api/pancake/ghi-chu" && req.method === "POST") { const b = await readBody(req); const ai = await phienCua(b.phien); if (!ai || !["sales", "ql"].includes(ai.vai)) return send(res, 401, { loi: "Chỉ Sales hoặc Quản lý đã đăng nhập mới được ghi" }); const r = await ghiChuPancake(b, ai, log); return send(res, r.loi ? 400 : 200, r); }
    // 14/12 thầy: bảo lưu ngay trong khung Trợ lý (GV, CSKH, Quản lý đã đăng nhập). Luật và ngày do app Hồ sơ tính.
    // 15/12 thầy: checklist phân công trong ca. Chỉ đọc Pancake; luật ở khung-phan-cong.mjs.
    if (url.pathname.startsWith("/api/checklist/") && req.method === "POST") { const b = await readBody(req); const [ma, r] = await CL.xuLy(url.pathname.slice("/api/checklist/".length), b, await phienCua(b.phien), CL_NGUON); return send(res, ma, r); }
    if (url.pathname.startsWith("/api/bao-luu/") && req.method === "POST") { const b = await readBody(req), ai = await phienCua(b.phien); const [ma, r] = await xuLyBaoLuu(url.pathname.slice("/api/bao-luu/".length), b, ai, { log, maCua: async (conv) => ((await theHocVien(conv, thuocPageLon(conv) ? async () => (await hoSoTuPancake(conv)).ma : null)).the || []).filter((x) => x.laCuaHoiThoai && !x.nguon).map((x) => x.ma) }); return send(res, ma, r); }
    if (url.pathname.startsWith("/api/kich-hoat/") && req.method === "POST") { const b = await readBody(req), ai = await phienCua(b.phien); const [ma, r] = await xuLyKichHoat(url.pathname.slice("/api/kich-hoat/".length), b, ai, { log, maCua: async (conv) => ((await theHocVien(conv, thuocPageLon(conv) ? async () => (await hoSoTuPancake(conv)).ma : null)).the || []).filter((x) => x.laCuaHoiThoai && !x.nguon).map((x) => x.ma) }); return send(res, ma, r); }
    if (url.pathname.startsWith("/api/bien-lai/") && req.method === "POST") { const b = await readBody(req), ai = await phienCua(b.phien); const [ma, r] = xuLyBienLai(url.pathname.slice("/api/bien-lai/".length), b, ai, { log }); return send(res, ma, r); }
    if (url.pathname.startsWith("/api/chua-doc/") && req.method === "POST") { const b = await readBody(req), ai = await phienCua(b.phien); const [ma, r] = await xuLyChuaDoc(url.pathname.slice("/api/chua-doc/".length), b, ai); return send(res, ma, r); }
    if (url.pathname.startsWith("/api/tao-ho-so/") && req.method === "POST") { // 13/12: chỉ Sales / Quản lý đã đăng nhập Trợ lý
      const b = await readBody(req); const ai = await phienCua(b.phien); if (!ai || !["sales", "ql"].includes(ai.vai)) return send(res, 401, { loi: "Chỉ Sales hoặc Quản lý đã đăng nhập mới được tạo hồ sơ" });
      const viec = url.pathname.slice("/api/tao-ho-so/".length);
      if (viec === "danh-muc") return send(res, 200, { ...(await dmTaoHS(ai)), coAnh: coAnhHS(), trang: maTrangPC() });
      // 13/12 thầy: PHIẾU CHỐT ở Page nhỏ / Zalo (chỉ đọc Pancake) ⇒ Page lớn tự nhận lại khi Tạo hồ sơ.
      if (viec === "phieu-de-xuat") return send(res, 200, await phieuDeXuat(b, ai));
      if (viec === "phieu-chot") { const r = await phieuChot(b, ai); log(`phiếu chốt ${maskId(String(b.conv || ""))}: ${r.ok ? (r.sua ? "sửa" : "mới") + " " + r.id : r.loi}`); return send(res, r.ok ? 200 : 400, r); }
      if (viec === "phieu-tim") return send(res, 200, await phieuTim(b, ai));
      if (viec === "phieu-huy") { const r = phieuHuy(b, ai); log(`phiếu chốt ${maskId(String(b.conv || ""))}: ${r.ok ? "huỷ " + String(b.id || "") : r.loi}`); return send(res, r.ok ? 200 : 400, r); } // 19/12 thầy: Huỷ phiếu (xoá mềm)
      if (viec === "gan-tag") { const r = await ganTagHS(b, ai); log(`gắn tag tạo hồ sơ ${b.ma || ""}: ${r.ok ? r.da.join(", ") : r.loi}`); return send(res, r.ok ? 200 : 400, r); } // 13/12 20:20 thầy: "Có, gắn giùm" (chỉ thêm, không gỡ)
      if (viec === "gui-tin") { const r = await guiTinHS(b, ai); log(`gửi tin tạo hồ sơ ${b.ma || ""}: ${r.ok ? "xong " + r.da.length + " tin" : r.loi}`); return send(res, r.ok ? 200 : 400, r); }
      if (viec === "kiem") { const r = await kiemTaoHS(b, ai); return send(res, 200, r); }
      if (viec.startsWith("tra-not")) { const r = await traNot(viec, b, ai); if (viec !== "tra-not") log(`trả nốt ${viec.slice(8)}: ${r.ok ? (r.dong?.viec || "cài đặt") + " " + String(b.id || "") : r.loi}`); return send(res, r.loi ? 400 : 200, r); }
      if (viec === "tao") {
        const ph = b.phieuId ? phieuTheoId(b.phieuId) : null; // nguồn + người chốt lấy từ phiếu trên máy chủ, không lấy từ tiện ích
        const chan = chanTaoHoSo(ph); if (chan) return send(res, 400, { loi: chan }); // 19/12: cọc chưa trả đủ thì chưa tạo hồ sơ
        if (ph && !ph.daNoi) b.don = { ...(b.don || {}), nguon: ph.nguon, nguoiChot: ph.nguoi?.ten || "", thanhToan: ph.phieu?.thanhToan || "du", daTra: ph.phieu?.daTra || 0, conLai: ph.phieu?.conLai || 0, hanTraNot: ph.phieu?.thanhToan === "mot-phan" ? phieuHanTraNot(ph) : ph.phieu?.hanTraNot || "", luc: ph.luc }; // 19/12: trả một phần ⇒ web nhớ phần còn nợ
        const r = await taoHS(b, ai, log);
        if (ph && r.ma && !r.daCo) phieuDaNoi(ph.id, b.conv, r.ma, ai);
        return send(res, r.loi ? 400 : 200, r);
      }
      if (viec === "xuat") return send(res, 200, xuatDonMP());
      return send(res, 404, { loi: "Không có việc này" });
    }
    if (url.pathname === "/api/ca/dong-bo" && req.method === "POST") { const buf = await docThan(req); let ai = "tự động"; try { ai = decodeURIComponent(String(req.headers["x-ai"] || "tự động")).slice(0, 40); } catch {} const loi = kiemFileCa(buf); if (loi) { log(`đồng bộ đăng ký ca (${ai}): không nhận file — ${loi}`); return send(res, 400, { loi }); } const r = await dongBoCa(buf, ai, req.headers["x-con-ho-so"] === "1", log); return send(res, r.loi && !("dang" in r) ? 400 : 200, r); }
    if (url.pathname === "/api/sales/dong-bo" && req.method === "POST") { const buf = await docThan(req); let ai = "tự động"; try { ai = decodeURIComponent(String(req.headers["x-ai"] || "tự động")).slice(0, 40); } catch {} const loi = kiemFileSales(buf); if (loi) { log(`đồng bộ Sales LEGATO (${ai}): không nhận file — ${loi}`); return send(res, 400, { loi }); } const r = await dongBoSales(buf, ai, req.headers["x-con-ho-so"] === "1", log); return send(res, r.loi ? 400 : 200, r); }
    if (url.pathname === "/api/ho-so/dong-bo" && req.method === "GET") { const tt = trangThaiDongBo(); return send(res, 200, { ...tt, canh: [...tt.canh, ...canhTag()] }); }
    if (url.pathname === "/api/ho-so/tai-sheet" && req.method === "POST") { const b = await readBody(req); return send(res, 200, ghiTaiSheet(b, b.ai, log)); }
    if (url.pathname === "/api/ho-so/dong-bo" && req.method === "POST") { const buf = await docThan(req); let ai = "tự động"; try { ai = decodeURIComponent(String(req.headers["x-ai"] || "tự động")).slice(0, 40); } catch {} const loi = kiemFile(buf); if (loi) { log(`đồng bộ hồ sơ (${ai}): không nhận file — ${loi}`); return send(res, 400, { loi }); } dongBoHoSo(buf, ai, log); return send(res, 202, { ...trangThaiDongBo(), dang: true }); }
    // 02/12: sổ thuốc cho phương án "S" (chỉ máy bật vietBanC).
    if (url.pathname === "/api/so-thuoc") return dsBanViet().includes("S") ? send(res, 200, { ...soThuocChoTienIch(), gallery: galleryChoTienIch() }) : send(res, 403, { loi: "Máy này chưa bật phương án Sổ thuốc" });
    const m = url.pathname.match(/^\/api\/hoi-thoai\/([^/]+)\/(the|hoi|viet|vi-tri|chemistry|ho-so|the-hv)$/);
    if (!m) return send(res, 404, { loi: "Không có đường này" });
    const convId = decodeURIComponent(m[1]);
    // 28/11: thẻ học viên (dữ liệu Hồ sơ trên máy, mọi Page). Dò mã trong ghi chú Pancake chỉ khi chưa nối sẵn, và chỉ Page lớn.
    if (m[2] === "the-hv") { const r = await theHocVien(convId, thuocPageLon(convId) ? async () => (await hoSoTuPancake(convId)).ma : null); log(`thẻ học viên ${maskId(convId)}: ${r.the ? r.the.length + " mã (" + r.nguon + ")" : "chưa có dữ liệu"}`); return send(res, 200, r); }
    if (!thuocPageLon(convId)) return send(res, 400, { loi: "Hội thoại không thuộc Page lớn (bản thử chỉ hỗ trợ Page lớn)" });
    // 27/11: gom thông tin học viên để web Hồ sơ học viên điền sẵn (chỉ đọc, không AI)
    if (m[2] === "ho-so") { const r = await hoSoTuPancake(convId); log(`gom hồ sơ ${maskId(convId)}: ${r.gmail.length} gmail, ${r.sdt.length} sđt, ${r.ma.length} mã`); return send(res, 200, r); }
    if (m[2] === "the") return send(res, 200, await theChoKhung(convId, url.searchParams.get("doc_lai") === "1"));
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
vietSanPhieuDG(log); // 30/11 thầy: máy tự xác nhận Nhắc 1 trên Pancake, viết phiếu đánh giá ngày trước hết hạn (cố định)
batXungHo(log); // 13/12 thầy: xưng hô lấy từ hồ sơ; chỉ đọc app Hồ sơ, 20 giây/lần
batDongHanh(log); // 15/12 thầy: huy hiệu ★ Đồng Hành lấy từ hồ sơ cho thẻ học viên + Checklist; chỉ đọc, 5 phút/lần
batXacNhan(log); // 30/11 thầy: máy tự xác nhận MỌI việc nhắc của CSKH trên Pancake (bằng chứng cho quản lý kiểm), 07:00–22:30, 30 phút/lần
batXemHoiAm(log); // 01/12: học viên trả lời thư thayminhpiano chưa (chỉ ngày + số thư), 30 phút/lần, chỉ khi đã nối Apps Script
batThieuMa(log); // 30/11 thầy: soát khoá đang chạy mà ghi chú Pancake chưa có mã khoá (chỉ đọc), 07:00–22:30, 30 phút/lần
batDoiChieu(log); // 20/12 BÍ THƯ: đối chiếu Sales / hồ sơ / Pancake (chỉ đọc file sẵn có), 07:00–22:30, 30 phút/lần ⇒ doi-chieu-sales.json cho web
batTagBaoLuu(log); // 12/12 + 14/12 thầy: có đợt bảo lưu đang chạy thì có tag, hết thì gỡ; công tắc ở đầu tag-bao-luu.mjs; 07:00–22:30
batSoanTruoc(log); // 02/12 thầy: "prefer máy luôn tự gen trước" ⇒ mở Trợ lý là có câu, không phải đợi; nháp ở data-private/nhac-tra-bai/nhap-rieng.json

// 21/11: chuẩn bị sẵn thẻ cho ca vừa gửi clip (bật bằng CHUAN_BI_SAN=1). Dùng đúng đường làm thẻ của khung Trợ lý.
function daCoThe(convId, newestId) {
  const f = join(CACHE, encodeURIComponent(convId) + ".json");
  if (!newestId || !existsSync(f)) return false;
  try { return JSON.parse(readFileSync(f, "utf8")).latestId === newestId; } catch { return false; }
}
// Học viên đọc lần đầu: thẻ đầu làm khi phần chat cũ chưa tóm xong ⇒ chờ việc nền xong rồi làm lại ngay,
// để GV mở ra là có thẻ ĐỦ lịch sử, không phải chờ làm lại lúc mở.
async function lamTheSan(convId) {
  const r = await theBoiCanhMotLan(convId, false);
  if (r?.phamVi && (!r.phamVi.daXemHet || r.phamVi.banCu)) { await choNen(convId); return theBoiCanhMotLan(convId, false); }
  return r;
}
batChuanBiSan({ lamThe: lamTheSan, daCoThe, log });
// 23/11 ("bộ nhớ"): quét đêm (bật bằng QUET_DEM=1) — làm thẻ cho học viên chưa có, viết lại từ đầu thẻ đã cập nhật dần.
batQuetDem({ lamTuDau: (id) => theBoiCanhMotLan(id, true), lamTheMoi: lamTheSan, cache: CACHE,
  trangThaiFile: join(ROOT, "data-private", "quet-dem.json"), log });
