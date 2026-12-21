// 02/12/2026 (DL-045): soạn câu lệnh cho bản "Sửa bài" (ban "T"), tách khỏi server.mjs để script đo mức lặp và test dùng chung một đường.
// Mỗi lượt: xoay tủ thuốc, đổi câu lời thầy, bốc 2 trong 6 ca mẫu Thầy Minh hợp nhất, bốc "kiểu của lượt này" từ kho câu, chọn giọng theo mức thân.
import { promptVietT, boiCanhVietC, tinKem } from "./prompts.mjs";
import { noiDungT } from "./so-thuoc.mjs";
import { chonCaMau, caMauText, GIONG_MOI, VIET_TAT_MOI } from "./ref-sua-bai.mjs";
import { boc, bocKieu, bienTheCua, batBienThe } from "./kho-cau.mjs";
import { docNho, luatTranh, soPhienNghi } from "./nho-cau.mjs";
import { clipDaChon } from "./gallery.mjs";

/** Mức thân → giọng của nháp. Nguồn, theo thứ tự: GV bấm chọn ở khung → nhãn Chemistry quản lý đã gán (CHỈ ĐỌC) → AI tự xét qua tin nhắn.
 *  Luật 8: không đổi màu, không hiện màu cho GV, không lưu điều AI tự xét thành màu. Ở đây chỉ đổi màu thành mức giọng. */
export const MUC_THEO_MAU = { xanh: "than", vang: "lich_su", do: "cang" };
export const TEN_MUC = { than: "Thân", lich_su: "Lịch sự", cang: "Nghiêm" };
export function mucThan(chonTay, nhanMau, { khongTuXet = false } = {}) {
  if (TEN_MUC[chonTay]) return { muc: chonTay, nguon: "thầy chọn" };
  // Hội thoại đang trong đợt chấm mù: không dùng nhãn, không cho AI tự xét (để quản lý không đọc được ý AI trước khi chấm).
  if (khongTuXet) return { muc: "lich_su", nguon: "mặc định" };
  if (MUC_THEO_MAU[nhanMau]) return { muc: MUC_THEO_MAU[nhanMau], nguon: "theo nhãn quản lý đã gán" };
  return { muc: "tu_xet", nguon: "AI tự xét qua tin nhắn" };
}

/**
 * @param form   form của khung (kq, sLoi, khen, loiCu, tLoiCu, giao, baiMoi, ghiChu, hen, khongDua, giong)
 * @param opts   card, list (tin đã đọc), saved (thẻ lưu, để lấy chuyện cần lưu ý), ghiChu (ghi chú ghim), nhanMau (màu quản lý gán, hoặc null),
 *               khongTuXet (hội thoại trong đợt chấm mù: giọng lịch sự mặc định, AI không tự xét),
 *               hv (mã băm hội thoại, để đếm phiên theo học viên), nho ({ chan, tuoi } từ luatTranh; không đưa thì đọc sổ nhớ trên đĩa),
 *               daDung (cách cũ, cho test: danh sách câu coi như đang nghỉ), rnd (tiêm ngẫu nhiên để test), bienThe (ép bật / tắt biến thể; mặc định theo cau-hinh.json)
 *               gallery (cho test: bảng Gallery đã ghép; mặc định đọc data-private/gallery)
 * @returns { prompt, nd, mau, kieu, giong, bc, clips (clip Gallery GV tick, DL-049), daDua (các câu của kho và của tủ thuốc đã đưa cho AI lượt này; viết xong thì ghiPhien để các câu đó nghỉ 5 học viên) }
 */
export function chuanBiT(form, { card, list = [], saved = null, ghiChu = [], nhanMau = null, khongTuXet = false, rnd = Math.random, hv = "", nho = null, daDung = null, bienThe = batBienThe(), gallery = undefined } = {}) {
  const bc = boiCanhVietC(list, saved ?? { card });
  bc.ghiChu = (ghiChu || []).slice(-2).map((g) => `- ${g.t} · ${String(g.text || "").replace(/\s+/g, " ").slice(0, 300)}`).join("\n");
  const giong = mucThan(form.giong, nhanMau, { khongTuXet });
  // DL-046: câu đã đưa cho AI khi viết cho một học viên thì nghỉ 5 học viên; với chính học viên đó thì không đưa lại.
  const luat = nho ?? (daDung ? { chan: ((s) => (q) => s.has(q))(new Set(daDung)), tuoi: () => 0 } : luatTranh(docNho(), hv, { nghi: soPhienNghi() }));
  // DL-049: clip Gallery GV tick (code tra theo mã, AI không gõ link) và số clip học viên gửi ở lượt này (đếm từ tin nhắn).
  const clips = gallery === undefined ? clipDaChon(form) : clipDaChon(form, gallery);
  const nd = noiDungT(form, bc.hvVuaNhan, { xoay: true, rnd, bienThe: (nhom, t) => bienTheCua(nhom, t, { bienThe }), tranh: luat.chan, tuoi: luat.tuoi, soClip: bc.soClip, clipGallery: clips });
  bc.kem = tinKem(bc.hvKem, nd.dapKhop); // DL-047: lượt này học viên có nhắn kèm điều gì khác bình thường không (để câu chào bám sát)
  // 6 ca Thầy Minh hợp nhất với buổi này, mỗi lượt bốc 2 (trước đây luôn là 2 ca đứng đầu nên 4/5 lượt trùng ca mẫu).
  const mau = boc(chonCaMau({ flow: nd.flow, loiText: nd.loiText, cap: card?.xung_ho?.cap, tep: card?.xung_ho?.tep }, { soMinh: 6, soDung: 0 }), 2, rnd);
  const goi = String(card?.xung_ho?.cap || "").split(/[ –-]/)[0].toLowerCase(); // "chị – thầy" → "chị"
  const kieu = bocKieu({ than: giong.muc === "than", coLoi: nd.kq !== "qua_bai", giaoMoi: nd.kq !== "con_loi", soLoi: nd.soLoi, kinh: !!goi && goi !== "em", coKhen: nd.coKhen, rnd, chan: luat.chan, tuoi: luat.tuoi, bienThe });
  const prompt = promptVietT(card, { kq: nd.kq, hen: form.hen, khongDua: !!form.khongDua }, nd.text, bc,
    { giong: GIONG_MOI, vietTat: VIET_TAT_MOI, caMau: caMauText(mau, { banC: true }), kieu, mucThan: giong.muc });
  return { prompt, nd, mau, kieu, giong, bc, clips, daDua: [...kieu.mo, ...kieu.chuyen, ...kieu.ket, ...(kieu.gocKhen ? [kieu.gocKhen] : []), ...nd.cauDua] };
}

const chuanChu = (x) => String(x || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const TEN_CHAO = { tin_kem: "tin nhắn học viên gửi kèm", binh_thuong: "chào bình thường" };
/** 02/12 tối (anh Dũng, DL-047): lượt khác bình thường (học viên nhắn kèm tâm sự…) thì câu chào bám sát tin nhắn gửi kèm.
 *  AI ghi "chao_theo" { loai: tin_kem | binh_thuong, can_cu }; code dò lại đoạn trích trong chính TIN NHẮN GỬI KÈM (nguyên văn, hoặc ít nhất 70% các cụm 3 từ).
 *  Trả kèm kemKhac + lyDo (tool dò lượt này có khác bình thường không) để khung hiện cho GV và để báo khi câu chào không đáp. */
export function canCuChao(chaoTheo, bc = {}) {
  const kem = bc.kem || tinKem(bc.hvKem ?? bc.hvVuaNhan), kemKhac = !!kem.khac, lyDo = kem.lyDo;
  let loai = ["tin_kem", "tin_vua_nhan"].includes(chaoTheo?.loai) ? "tin_kem" : "binh_thuong";
  if (loai === "tin_kem" && (!kem.chu || kem.thuong)) loai = "binh_thuong"; // học viên không viết gì, hoặc chỉ "em gửi bài ạ": không có gì để bám
  if (loai === "binh_thuong") return { loai, ten: TEN_CHAO[loai], canCu: "", khop: true, kemKhac, lyDo };
  const canCu = String(chaoTheo?.can_cu ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  const nguon = chuanChu(kem.chu), w = chuanChu(canCu).split(" ").filter(Boolean);
  let khop = false;
  if (w.length >= 2 && nguon.includes(w.join(" "))) khop = true;
  else if (w.length >= 4) { let co = 0, tong = 0; for (let i = 0; i + 3 <= w.length; i++) { tong++; if (nguon.includes(w.slice(i, i + 3).join(" "))) co++; } khop = co / tong >= 0.7; }
  return { loai, ten: TEN_CHAO[loai], canCu, khop, kemKhac, lyDo };
}
