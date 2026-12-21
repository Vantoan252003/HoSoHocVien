// 19/11 (sau vụ thử một học viên): Trợ lý phải xem TOÀN BỘ lịch sử, không chỉ 240 tin gần nhất.
// Cách làm rẻ: tin cũ không bao giờ đổi ⇒ phần nằm ngoài khung đọc chi tiết được AI tóm MỘT LẦN thành danh sách sự cố, lưu lại;
// những lần sau chỉ tóm thêm phần vừa trượt ra khỏi khung. Không đọc được hết ⇒ báo rõ "chưa xem tin trước …", không để giao diện trông như "sạch".
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { goiAI, uocTinhUsd, conLaiHoiThoai } from "../lib/ai.mjs";
import { layTinNhan } from "./pancake.mjs";
import { promptLichSuCu, promptQuetLuuY, docJSON, chuanLuuY, TINH_TRANG_CAP_NHAT, LOAI_LUU_Y } from "./prompts.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const KHO = join(ROOT, "data-private", "lich-su-cu");
const KHO_LUU_Y = join(ROOT, "data-private", "luu-y");   // kết quả lượt quét CẦN LƯU Ý trên các tin GẦN (sau phần đã tóm)
mkdirSync(KHO, { recursive: true }); mkdirSync(KHO_LUU_Y, { recursive: true });

export const DOC_GAN = 240;     // số tin đọc mỗi lần làm thẻ (như cũ)
export const KHUNG_MIN = 80;    // AI xem chi tiết ít nhất ngần này tin gần nhất (19/11: 160 → 80 để giảm chi phí; phần cũ hơn đã có bản tóm + danh sách CẦN LƯU Ý)
export const KHUNG_MAX = 140;   // vượt ngưỡng này thì tóm bớt phần cũ nhất cho gọn (phần đã quét CẦN LƯU Ý thì chỉ dời mốc, không gọi AI)
const DOAN = 400;               // số tin mỗi lượt tóm phần cũ (19/11: tăng từ 250 sau khi nén tin)
const DOC_HET = 5000;           // trần an toàn khi đọc toàn bộ lịch sử
const PHIEN_BAN = 2;            // 2 (19/11): tóm cả chuyện đời sống + cột mốc/tin vui ⇒ kho bản cũ được tóm lại một lần

const file = (convId) => join(KHO, encodeURIComponent(convId) + ".json");
const fileLuuY = (convId) => join(KHO_LUU_Y, encodeURIComponent(convId) + ".json");
export const docLuuY = (convId) => { const k = existsSync(fileLuuY(convId)) ? JSON.parse(readFileSync(fileLuuY(convId), "utf8")) : null; return k && k.ver === 1 ? k : null; };
export const docKho = (convId) => { const k = existsSync(file(convId)) ? JSON.parse(readFileSync(file(convId), "utf8")) : null; return k && k.ver === PHIEN_BAN ? k : null; };
// 20/11 (ca một học viên): kho BẢN CŨ (trước lần nâng phiên bản) vẫn dùng để HIỂN THỊ trong lúc chờ đọc lại.
// Trước đây bản cũ bị bỏ hẳn ⇒ đọc lại hỏng thì giao diện mất sạch 19 chuyện cũ (con trai mất, mẹ mất).
export const docKhoCu = (convId) => { if (!existsSync(file(convId))) return null; const k = JSON.parse(readFileSync(file(convId), "utf8")); return k && k.ver !== PHIEN_BAN && Array.isArray(k.suCo) ? k : null; };
const ngay = (m) => String(m?.t || "").split(" ")[0];

// Lưới an toàn do CODE dò (không thay AI): câu học viên mang dấu hiệu không hài lòng / sự cố dịch vụ.
export const DAU_HIEU_HV = /trải nghiệm (tệ|tồi|kém)|\btệ\b|tệ quá|mất (thời gian|công|tính chủ động)|thất vọng|bực|khó chịu|chán nản|không hài lòng|ko hài lòng|hoàn (tiền|phí|học phí)|bỏ học|nghỉ học luôn|phàn nàn|chờ (mấy|2|3|hai|ba) lần|chờ (lâu|mãi)|xin (lại )?link|không mở được|ko mở được|k mở được|không vào được|ko vào được|link (lỗi|die|hỏng)|lỗi drive|drive (lỗi|bị lỗi)|không xem được video|ko xem được video|(không|ko|k) thấy (video|link|bài tập)|lừa|vô trách nhiệm|thiếu chuyên nghiệp/i;
// 19/11 (bản 3): lưới dò thêm chuyện đời sống / tạm dừng / quay lại / tin vui (AI có lúc bỏ sót, cùng câu lệnh lần được lần không).
export const DAU_HIEU_DOI_SONG = /bảo lưu|tạm dừng|tạm nghỉ|off đàn|nghỉ đàn|nghỉ tập|xin nghỉ|quay lại (tập|học)|học lại|ốm|bệnh|sốt|nhập viện|nằm viện|phẫu thuật|\bmổ\b|tai nạn|gãy (tay|chân)|bó bột|chấn thương|mang thai|có bầu|sinh con|sinh em bé|qua đời|mất rồi|đám tang|tang lễ|chia tay|ly hôn|trầm cảm|stress|áp lực|suy quá|buồn quá|thi đậu|đậu rồi|đỗ rồi|thi đỗ|tốt nghiệp|đạt giải|biểu diễn/i;
// 19/11 (đo trên HV 4.228 tin): bổ sung các cách nói NHẸ mà bản đọc đầy đủ bắt được còn lưới cũ bỏ sót
// (thất hẹn, tin nhắn bị trôi, chưa được xem, lịch chấm biến động, đàn hỏng, đứt tay, căng cơ, bỏ cuộc, chểnh mảng, về quê, gia hạn…).
export const DAU_HIEU_NHE = /thất hẹn|bị trôi|trôi (mất|tin)|chưa (được )?(xem|chấm|sửa|rep|trả lời)|nhắc thầy|lịch chấm|học viên khác|bảng đánh giá|đàn (bị )?(gãy|hỏng|hư|lỗi)|sửa đàn|thợ đàn|kỹ thuật viên|đứt tay|đau tay|căng cơ|mỏi tay|chấn thương|bỏ cuộc|muốn khóc|chểnh mảng|buồn buồn|tim đập|về quê|nghỉ tết|nghỉ lễ|đi du lịch|gia hạn|xin lỗi|thông cảm|ở đâu ạ|không thấy (bài|tài liệu)|run tay|tay run|học offline|lớp video/i;
// Phía thầy: lời xin lỗi / giải thích chậm trễ thường đánh dấu một sự cố dịch vụ dù HV nói rất nhẹ.
export const DAU_HIEU_GV = /xin lỗi|thông cảm|bị trôi|sót tin|lỗi phần mềm|chậm trễ|trễ hẹn|thất hẹn/i;
// Lưới HẸP: dùng cho chỉ điểm hỏi lại AI, quyết định làm lại thẻ, và dòng "chưa xếp loại" hiện cho thầy (ít nhiễu).
export const cauNghiVan = (m) => m.vai === "hv" && (DAU_HIEU_HV.test(m.text || "") || DAU_HIEU_DOI_SONG.test(m.text || ""));
// Lưới RỘNG: CHỈ dùng để chọn đoạn gửi AI khi đọc chọn lọc (thà gửi thừa còn hơn sót).
export const cauDangXem = (m) => cauNghiVan(m) || (m.vai === "hv" && DAU_HIEU_NHE.test(m.text || "")) || (m.vai === "gv" && DAU_HIEU_GV.test(m.text || ""));
const dmCua = (s) => String(s || "").match(/\d{1,2}\/\d{1,2}/)?.[0]?.split("/").map((x) => x.padStart(2, "0")).join("/") ?? "";
/** Mã các tin nghi vấn (code dò) mà CHƯA có mục nào cùng ngày (±0) ⇒ chỉ điểm cho AI xem lại. */
export function maNghiVan(msgs, items, tienTo, dau = 0) {
  const daCo = new Set(items.map((x) => dmCua(x.ngay)));
  return msgs.map((m, i) => (cauNghiVan(m) && !daCo.has(dmCua(m.t)) ? `${tienTo}${dau + i + 1}` : null)).filter(Boolean).slice(0, 12);
}
const gopKhongTrung = (a, b) => { const k = new Set(a.map((x) => x.ngay + "|" + x.loai)); return [...a, ...b.filter((x) => !k.has(x.ngay + "|" + x.loai))]; };
export const dauHieu = (msgs) => msgs.filter(cauNghiVan).map((m) => ({ id: m.id, t: m.t, text: String(m.text).slice(0, 240) }));

/** Số tin gần nhất AI xem chi tiết, theo kho đã tóm. */
export function khungChiTiet(list, kho, coDuLichSu) {
  if (!kho) return coDuLichSu ? list.length : Math.min(list.length, KHUNG_MIN);
  const sau = list.filter((m) => m.utc > kho.denUtc).length;
  return Math.min(list.length, Math.max(sau, KHUNG_MIN));
}

// 19/11: hội thoại 4.228 tin tốn $0,92 và 135 giây ⇒ nén trước khi tóm. Điều cần lưu ý nằm chủ yếu ở lời HV;
// lời thầy chỉ cần đủ để biết thầy đã xử lý gì.
const GV_TOI_DA = 300;
const nenTin = (msgs) => msgs.filter((m) => String(m.text || "").trim()).map((m) => (m.vai === "gv" && m.text.length > GV_TOI_DA ? { ...m, text: m.text.slice(0, GV_TOI_DA) + "…" } : m));

// 19/11: ngày của mục lấy theo CÂU GỐC (mới nhất trong các nguồn), không để AI tự ghi (ca Hanh Quyen: AI ghi 11/11 cho đợt 14/11).
export const ngayTheoNguon = (x) => {
  // Kèm lucGoc = "yyyymmddHHMM" của câu gốc mới nhất: để giao diện biết trong CÙNG MỘT NGÀY chuyện nào xảy ra sau cùng.
  const ds = (x.nguon || []).map((n) => String(n.t || "").match(/(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}):(\d{2}))?/)).filter(Boolean)
    .map((m) => ({ m, k: m[3] + m[2] + m[1] + (m[4] || "00") + (m[5] || "00") })).sort((a, b) => a.k.localeCompare(b.k));
  return ds.length ? { ...x, ngay: ds.at(-1).m.slice(1, 4).join("/"), lucGoc: ds.at(-1).k } : x;
};
// 19/11 (cách 5): học viên chat RẤT dài ⇒ tóm CHỌN LỌC. Code dò các tin có dấu hiệu (phàn nàn, tạm dừng, sức khoẻ, tang, tin vui…)
// và tin HV dài (thường là bộc bạch / feedback), lấy kèm ±6 tin xung quanh làm ngữ cảnh; phần còn lại không gửi AI.
// Bật khi phần cũ (đã nén) > NGUONG_CHON_LOC tin, HOẶC khi ước tiền tóm đầy đủ vượt quá 70% hạn mức còn lại của học viên hôm nay.
// Đánh đổi: chuyện HV chỉ nói ngầm, không chữ nào khớp dấu hiệu, có thể bị bỏ sót ⇒ thẻ ghi rõ "phần chat cũ đọc chọn lọc".
// 19/11: chỉ đọc chọn lọc khi thật sự dài (đo: đọc chọn lọc sót ~14% mục, còn đọc đầy đủ không sót) hoặc khi vượt hạn mức của học viên.
const NGUONG_CHON_LOC = 2500, BIEN = 6, HV_DAI = 200;
export function chonLoc(msgs) {
  const giu = new Set();
  msgs.forEach((m, i) => {
    if (cauDangXem(m) || (m.vai === "hv" && String(m.text).length >= HV_DAI)) for (let k = Math.max(0, i - BIEN); k <= Math.min(msgs.length - 1, i + BIEN); k++) giu.add(k);
  });
  return [...giu].sort((a, b) => a - b).map((i) => msgs[i]);
}

// 20/11: chạy nền thì chia đoạn nhỏ hơn, chờ lâu hơn, gọi tối đa vài đoạn một lúc và thử lại riêng đoạn bị chậm
// (trước đây 5 đoạn 400 tin gọi cùng lúc, một đoạn quá giờ là hỏng cả lượt).
async function goiCoThuLai(viec, prompt, opt, lan = 2) {
  for (let i = 1; ; i++) {
    try { return await goiAI(viec, prompt, opt); }
    catch (e) { if (e.code !== "ai_cham" || i >= lan) throw e; }
  }
}
async function chayGioiHan(viecs, toiDa) {
  const kq = new Array(viecs.length); let k = 0;
  await Promise.all(Array.from({ length: Math.min(toiDa, viecs.length) }, async () => { while (k < viecs.length) { const i = k++; kq[i] = await viecs[i](); } }));
  return kq;
}
export async function tomDoan(msgsGoc, ghiChu, { doanTin = DOAN, choGiay, songSong = Infinity } = {}) {
  const nen = nenTin(msgsGoc);
  const uocDayDu = uocTinhUsd("lichSuCu", nen.reduce((s, m) => s + String(m.text).length + 40, 0)) + Math.ceil(nen.length / DOAN) * uocTinhUsd("lichSuCu", 9000, 0);
  const canChonLoc = nen.length > NGUONG_CHON_LOC || uocDayDu > 0.7 * conLaiHoiThoai();
  const msgs = canChonLoc ? chonLoc(nen) : nen;
  const doan = [];
  for (let i = 0; i < msgs.length; i += doanTin) doan.push({ dau: i, tin: msgs.slice(i, i + doanTin) });
  const opt = { maxTokens: 3000, ...(choGiay ? { choGiay } : {}) };
  // Các đoạn độc lập ⇒ gọi song song cho nhanh (chạy nền thì giới hạn số đoạn gọi cùng lúc).
  const kq = await chayGioiHan(doan.map(({ dau, tin }) => async () => {
    const docKq = (j) => (Array.isArray(j.su_co) ? j.su_co : []).filter((x) => x && x.tom_tat).map((x) => ({
      ...chuanLuuY({ ngay: String(x.ngay || ""), loai: String(x.loai || "Khác"), tom_tat: String(x.tom_tat), cach_xu_ly: x.cach_xu_ly || null,
        tinh_trang: x.tinh_trang ?? x.trang_thai ?? null, muc_do: x.muc_do, goi_y: x.goi_y || null }),
      nguon: (x.nguon || []).map((c) => msgs[Number(String(c).replace(/\D/g, "")) - 1]).filter(Boolean).slice(0, 4)
        .map((m) => ({ t: m.t, vai: m.vai, text: (m.clip ? "[clip] " : "") + String(m.text).slice(0, 240) })),
    })).filter((x) => x.tom_tat).map(ngayTheoNguon);
    const r = await goiCoThuLai("lichSuCu", promptLichSuCu(tin, dau, ghiChu), opt);
    const j = docJSON(r.text);
    let suCo = docKq(j), usd = r.usd;
    const goiY = maNghiVan(tin, suCo, "c", dau);
    if (goiY.length) { // AI có lúc bỏ sót ⇒ hỏi lại một lần, chỉ thẳng các tin nghi vấn
      const r2 = await goiCoThuLai("lichSuCu", promptLichSuCu(tin, dau, ghiChu, goiY), opt);
      suCo = gopKhongTrung(suCo, docKq(docJSON(r2.text))); usd += r2.usd;
    }
    return { suCo, tomLuoc: j.tom_luoc ? `${ngay(tin[0])}–${ngay(tin.at(-1))}: ${String(j.tom_luoc)}` : null, usd, model: r.modelThat || r.model };
  }), songSong);
  return { suCo: kq.flatMap((k) => k.suCo), tomLuoc: kq.map((k) => k.tomLuoc).filter(Boolean), usd: kq.reduce((s, k) => s + k.usd, 0), model: kq[0]?.model,
    chonLoc: canChonLoc ? { tong: nen.length, doc: msgs.length } : null };
}

function ghiKho(convId, kho, moi, tin, tuUtc) {
  const out = {
    ver: PHIEN_BAN, tuUtc: kho?.tuUtc ?? tuUtc, tuNgay: kho?.tuNgay ?? ngay(tin[0]),
    denUtc: tin.at(-1).utc, denNgay: ngay(tin.at(-1)), soTinCu: (kho?.soTinCu ?? 0) + tin.length,
    suCo: [...(kho?.suCo ?? []), ...moi.suCo], tomLuoc: [...(kho?.tomLuoc ?? []), ...moi.tomLuoc],
    dauHieu: [...(kho?.dauHieu ?? []), ...dauHieu(tin)],
    // Đọc chọn lọc ⇒ ghi lại để thẻ nói rõ, không để trông như đã đọc kỹ toàn bộ.
    chonLoc: moi.chonLoc ? { tong: (kho?.chonLoc?.tong ?? 0) + moi.chonLoc.tong, doc: (kho?.chonLoc?.doc ?? 0) + moi.chonLoc.doc } : (kho?.chonLoc ?? null),
    usd: (kho?.usd ?? 0) + moi.usd, luc: new Date().toISOString(),
  };
  writeFileSync(file(convId), JSON.stringify(out));
  return out;
}

/**
 * Bảo đảm phần lịch sử ngoài khung chi tiết đã được tóm. Gọi khi làm thẻ.
 * @param list 240 tin gần nhất vừa đọc (cũ → mới)
 * @returns { kho, toiDa, phamVi, ghiChu? }  — không ném lỗi: tóm thất bại thì phamVi.daXemHet = false + loi.
 */
export async function capNhatLichSuCu(convId, list, { ghiChu = [], log = () => {} } = {}) {
  let kho = docKho(convId);
  const coDu = list.length < DOC_GAN; // Pancake trả ít hơn số xin ⇒ đã có toàn bộ lịch sử
  try {
    if (!kho && coDu) return ketQua(list, null, coDu);
    const lienMach = kho && (coDu || kho.denUtc >= list[0].utc);
    if (lienMach) {
      const sau = list.filter((m) => m.utc > kho.denUtc);
      if (sau.length > KHUNG_MAX) {
        const tin = sau.slice(0, sau.length - KHUNG_MIN);
        const lu = docLuuY(convId);
        const daQuet = lu?.quetDenUtc && lu.quetDenUtc >= tin.at(-1).utc;
        const moi = daQuet ? { suCo: [], tomLuoc: [], usd: 0 } : await tomDoan(tin, ghiChu);
        kho = ghiKho(convId, kho, moi, tin);
        log(`tóm thêm lịch sử cũ: ${tin.length} tin, $${moi.usd.toFixed(5)}`);
      }
      return ketQua(list, kho, coDu);
    }
    // Chưa có kho mà còn tin cũ hơn 240 tin, hoặc kho bị hở ⇒ đọc toàn bộ lịch sử và tóm phần cũ — CHẠY NỀN (19/11):
    // học viên chat rất dài (vd 4.228 tin) mất hơn 2 phút; thẻ hiện trước với "đang đọc phần chat cũ", lần mở sau có đủ.
    if (!nenDangChay.has(convId)) chayNen(convId, kho, ghiChu, log);
    const r = ketQua(list, null, coDu);
    r.phamVi.dangDocCu = true;
    return r;
  } catch (e) {
    log(`chưa tóm được lịch sử cũ: ${String(e.message || e).slice(0, 160)}`);
    const k = kho && (coDu || kho.denUtc >= list[0].utc) ? kho : null;
    const r = ketQua(list, k, coDu);
    if (!k && !coDu) r.phamVi.loi = e.code === "het_han_muc_ngay" ? e.message : "Chưa đọc được phần chat cũ (lỗi tạm thời). Bấm ↻ để thử lại.";
    return r;
  }
}

const nenDangChay = new Map();
// 20/11: đọc nền hỏng ⇒ tự thử lại sau ít phút (tối đa 3 lượt), không đợi thầy bấm ↻. Ghi lại lỗi để giao diện báo rõ.
const NEN_THU_TOI_DA = 3, NEN_CHO_PHUT = 4;
const loiNenMap = new Map(); // convId -> { lan, loi, luc, thuLaiLuc }
export const loiNen = (convId) => loiNenMap.get(convId) ?? null;
function chayNen(convId, kho, ghiChu, log, lan = 1) {
  const p = docToanBo(convId, kho, ghiChu, log)
    .then(() => loiNenMap.delete(convId))
    .catch((e) => {
      const loi = String(e.message || e).slice(0, 160);
      const conThu = lan < NEN_THU_TOI_DA && e.code !== "het_han_muc_ngay" && e.code !== "het_han_muc_hoi_thoai";
      log(`chưa tóm được lịch sử cũ (lượt ${lan}/${NEN_THU_TOI_DA}): ${loi}${conThu ? ` · tự thử lại sau ${NEN_CHO_PHUT} phút` : ""}`);
      const thuLaiLuc = conThu ? new Date(Date.now() + NEN_CHO_PHUT * 60e3).toISOString() : null;
      loiNenMap.set(convId, { lan, loi, luc: new Date().toISOString(), thuLaiLuc, hetHanMuc: !!e.code?.startsWith?.("het_han_muc") });
      if (conThu) setTimeout(() => { if (!nenDangChay.has(convId) && !docKho(convId)) chayNen(convId, docKho(convId), ghiChu, log, lan + 1); }, NEN_CHO_PHUT * 60e3).unref?.();
    })
    .finally(() => { if (nenDangChay.get(convId) === p) nenDangChay.delete(convId); });
  nenDangChay.set(convId, p);
  return p;
}
/** Thẻ lưu sẵn còn báo "chưa đọc đủ" mà không có việc nền nào đang chạy hay hẹn thử lại ⇒ nên làm lại thẻ để khởi động đọc nền. */
// Đã hỏng đủ 3 lượt thì chờ 30 phút mới thử lại, tránh mỗi lần mở khung lại tốn tiền gọi AI.
export const canKhoiDongLaiNen = (convId) => { const l = loiNenMap.get(convId);
  // Hết hạn mức chi: chờ sang ngày mới (giờ VN) mới thử lại.
  const cungNgay = l && new Date(Date.parse(l.luc) + 7 * 3600e3).toISOString().slice(0, 10) === new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  return !nenDangChay.has(convId) && !docKho(convId) && !(l && (l.thuLaiLuc || (l.hetHanMuc && cungNgay) || Date.now() - Date.parse(l.luc) < 30 * 60e3)); };
async function docToanBo(convId, kho, ghiChu, log) {
  const t0 = Date.now();
  const { list: tatCa } = await layTinNhan(convId, DOC_HET);
  if (!kho && tatCa.length <= DOC_GAN) return; // vừa đủ 240 tin, không còn gì cũ hơn
  const cat = Math.max(0, tatCa.length - KHUNG_MIN);
  const tin = tatCa.slice(0, cat).filter((m) => !kho || m.utc > kho.denUtc);
  if (!tin.length) return;
  const moi = await tomDoan(tin, ghiChu, { doanTin: 200, choGiay: 150, songSong: 3 });
  ghiKho(convId, kho, moi, tin, tatCa[0].utc);
  log(`(nền) đọc toàn bộ ${tatCa.length} tin, tóm ${tin.length} tin cũ${moi.chonLoc ? ` (CHỌN LỌC ${moi.chonLoc.doc}/${moi.chonLoc.tong} tin có chữ)` : ""}: ${Math.round((Date.now() - t0) / 100) / 10}s, $${moi.usd.toFixed(5)}`);
}
export const dangDocNen = (convId) => nenDangChay.has(convId);
/** Chờ việc tóm chat cũ đang chạy nền xong (dùng cho script; máy chủ thì không chờ). */
export const choNen = (convId) => nenDangChay.get(convId) ?? Promise.resolve();

function ketQua(list, kho, coDu) {
  const toiDa = khungChiTiet(list, kho, coDu);
  const daXemHet = coDu || !!kho;
  const sau = kho ? list.filter((m) => m.utc > kho.denUtc).length : list.length;
  return {
    kho, toiDa,
    phamVi: {
      daXemHet,
      tongTin: daXemHet ? (kho ? kho.soTinCu + sau : list.length) : null,
      tuNgay: kho ? kho.tuNgay : ngay(list[0]),
      chiTietTu: ngay(list[list.length - toiDa]),
      soChiTiet: toiDa,
      coTomCu: !!kho,
      chonLoc: kho?.chonLoc ?? null,
    },
  };
}

/** 19/11: AI làm thẻ thấy chuyện cũ đã khép lại / vẫn tiếp diễn ⇒ cập nhật trạng thái mục cũ (có câu gốc làm bằng chứng), lưu vào kho. */
export function capNhatTrangThaiCu(convId, dsCapNhat) {
  const kho = docKho(convId);
  if (!kho || !dsCapNhat.length) return kho;
  for (const u of dsCapNhat) {
    const x = kho.suCo[u.i];
    if (!x || (x.tinh_trang ?? null) === u.tinh_trang) continue;
    x.capNhat = { truoc: x.tinh_trang ?? x.trang_thai ?? null, luc: u.nguon[0]?.t ?? null, nguon: u.nguon };
    x.tinh_trang = u.tinh_trang;
  }
  writeFileSync(file(convId), JSON.stringify(kho));
  return kho;
}

/**
 * 19/11 (bản 3): quét CẦN LƯU Ý trên các tin CHƯA QUÉT (sau phần đã tóm và sau lần quét trước), lưu lại; cập nhật trạng thái mục cũ khi có bằng chứng.
 * Không ném lỗi: thất bại thì giữ kết quả cũ + loi.
 */
export async function quetLuuY(convId, list, kho, { ghiChu = [], log = () => {} } = {}) {
  let st = docLuuY(convId) ?? { ver: 1, quetDenUtc: null, ds: [], usd: 0 };
  const moc = [st.quetDenUtc, kho?.denUtc].filter(Boolean).sort().at(-1) ?? null;
  const viTri = moc ? list.findIndex((m) => m.utc > moc) : 0;
  if (viTri < 0) return { ds: st.ds, kho };
  const moi = list.slice(viTri); // tối đa 240 tin (một lượt đọc), vừa một lượt gọi
  const nguCanh = list.slice(Math.max(0, viTri - 12), viTri);
  const daCo = [...(kho?.suCo ?? []), ...st.ds];
  try {
    const cau = (codes) => (codes || []).map((c) => moi[Number(String(c).replace(/\D/g, "")) - 1]).filter(Boolean).slice(0, 4)
      .map((m) => ({ t: m.t, vai: m.vai, text: (m.clip ? "[clip] " : "") + String(m.text).slice(0, 240) }));
    const docKq = (j) => (Array.isArray(j.su_co) ? j.su_co : []).filter((x) => x && x.tom_tat).map((x) => ({
      ...chuanLuuY({ ngay: String(x.ngay || ""), loai: String(x.loai || "Khác"), tom_tat: String(x.tom_tat), cach_xu_ly: x.cach_xu_ly || null,
        tinh_trang: x.tinh_trang ?? null, muc_do: x.muc_do, goi_y: x.goi_y || null }), nguon: cau(x.nguon) })).map(ngayTheoNguon);
    const r = await goiAI("lichSuCu", promptQuetLuuY(daCo, nguCanh, moi, ghiChu), { maxTokens: 3000 });
    let j = docJSON(r.text), usd = r.usd;
    let them = docKq(j);
    const goiY = maNghiVan(moi, [...daCo, ...them], "n");
    let soHoiLai = 0;
    if (goiY.length) { // AI có lúc bỏ sót ⇒ hỏi lại một lần, chỉ thẳng các tin nghi vấn
      const r2 = await goiAI("lichSuCu", promptQuetLuuY(daCo, nguCanh, moi, ghiChu, goiY), { maxTokens: 3000 });
      const j2 = docJSON(r2.text); usd += r2.usd; soHoiLai = goiY.length;
      them = gopKhongTrung(them, docKq(j2));
      j = { ...j, cap_nhat_cu: [...(j.cap_nhat_cu || []), ...(j2.cap_nhat_cu || [])] };
    }
    let soCapNhat = 0;
    for (const u of Array.isArray(j.cap_nhat_cu) ? j.cap_nhat_cu : []) {
      const i = Number(String(u?.ma || "").replace(/\D/g, "")) - 1; const x = daCo[i]; const nguon = cau(u?.nguon);
      if (!x || !TINH_TRANG_CAP_NHAT.has(u?.tinh_trang) || !nguon.length || (x.tinh_trang ?? null) === u.tinh_trang) continue;
      // "Đã xử lý xong" chỉ dành cho sự cố dịch vụ; chuyện đời sống dùng "Đã qua".
      if (u.tinh_trang === "Đã xử lý xong" && LOAI_LUU_Y.indexOf(x.loai) > 5) continue;
      x.capNhat = { truoc: x.tinh_trang ?? null, luc: nguon[0].t, nguon }; x.tinh_trang = u.tinh_trang; soCapNhat++;
    }
    st = { ver: 1, quetDenUtc: moi.at(-1).utc, ds: [...st.ds, ...them], usd: (st.usd ?? 0) + usd, luc: new Date().toISOString() };
    writeFileSync(fileLuuY(convId), JSON.stringify(st));
    if (kho && soCapNhat) writeFileSync(file(convId), JSON.stringify(kho)); // mục cũ (trong kho) được cập nhật tại chỗ
    log(`quét CẦN LƯU Ý ${moi.length} tin mới: +${them.length} mục, cập nhật ${soCapNhat}${soHoiLai ? `, hỏi lại vì ${soHoiLai} tin nghi vấn` : ""}, $${usd.toFixed(5)}`);
    return { ds: st.ds, kho };
  } catch (e) {
    log(`chưa quét được CẦN LƯU Ý: ${String(e.message || e).slice(0, 160)}`);
    return { ds: st.ds, kho, loi: "Chưa quét được các tin gần đây để tìm điều cần lưu ý (lỗi tạm thời). Bấm ↻ để thử lại." };
  }
}
