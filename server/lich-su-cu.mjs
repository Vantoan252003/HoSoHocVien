// 19/11 (sau vụ thử Casey Khuc): Trợ lý phải xem TOÀN BỘ lịch sử, không chỉ 240 tin gần nhất.
// Cách làm rẻ: tin cũ không bao giờ đổi ⇒ phần nằm ngoài khung đọc chi tiết được AI tóm MỘT LẦN thành danh sách sự cố, lưu lại;
// những lần sau chỉ tóm thêm phần vừa trượt ra khỏi khung. Không đọc được hết ⇒ báo rõ "chưa xem tin trước …", không để giao diện trông như "sạch".
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { goiAI } from "../lib/ai.mjs";
import { layTinNhan } from "./pancake.mjs";
import { promptLichSuCu, docJSON, chuanLuuY } from "./prompts.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const KHO = join(ROOT, "data-private", "lich-su-cu");
mkdirSync(KHO, { recursive: true });

export const DOC_GAN = 240;     // số tin đọc mỗi lần làm thẻ (như cũ)
export const KHUNG_MIN = 160;   // AI xem chi tiết ít nhất ngần này tin gần nhất
export const KHUNG_MAX = 220;   // vượt ngưỡng này thì tóm bớt phần cũ nhất cho gọn
const DOAN = 250;               // số tin mỗi lượt tóm phần cũ
const DOC_HET = 5000;           // trần an toàn khi đọc toàn bộ lịch sử
const PHIEN_BAN = 2;            // 2 (19/11): tóm cả chuyện đời sống + cột mốc/tin vui ⇒ kho bản cũ được tóm lại một lần

const file = (convId) => join(KHO, encodeURIComponent(convId) + ".json");
export const docKho = (convId) => { const k = existsSync(file(convId)) ? JSON.parse(readFileSync(file(convId), "utf8")) : null; return k && k.ver === PHIEN_BAN ? k : null; };
const ngay = (m) => String(m?.t || "").split(" ")[0];

// Lưới an toàn do CODE dò (không thay AI): câu học viên mang dấu hiệu không hài lòng / sự cố dịch vụ.
export const DAU_HIEU_HV = /trải nghiệm (tệ|tồi|kém)|\btệ\b|tệ quá|mất (thời gian|công|tính chủ động)|thất vọng|bực|khó chịu|chán nản|không hài lòng|ko hài lòng|hoàn (tiền|phí|học phí)|bỏ học|nghỉ học luôn|phàn nàn|chờ (mấy|2|3|hai|ba) lần|chờ (lâu|mãi)|xin (lại )?link|không mở được|ko mở được|k mở được|không vào được|ko vào được|link (lỗi|die|hỏng)|lỗi drive|drive (lỗi|bị lỗi)|không xem được video|ko xem được video|lừa|vô trách nhiệm|thiếu chuyên nghiệp/i;
export const dauHieu = (msgs) => msgs.filter((m) => m.vai === "hv" && DAU_HIEU_HV.test(m.text || "")).map((m) => ({ id: m.id, t: m.t, text: String(m.text).slice(0, 240) }));

/** Số tin gần nhất AI xem chi tiết, theo kho đã tóm. */
export function khungChiTiet(list, kho, coDuLichSu) {
  if (!kho) return coDuLichSu ? list.length : Math.min(list.length, KHUNG_MIN);
  const sau = list.filter((m) => m.utc > kho.denUtc).length;
  return Math.min(list.length, Math.max(sau, KHUNG_MIN));
}

async function tomDoan(msgs, ghiChu) {
  const doan = [];
  for (let i = 0; i < msgs.length; i += DOAN) doan.push({ dau: i, tin: msgs.slice(i, i + DOAN) });
  // Các đoạn độc lập ⇒ gọi song song cho nhanh.
  const kq = await Promise.all(doan.map(async ({ dau, tin }) => {
    const r = await goiAI("lichSuCu", promptLichSuCu(tin, dau, ghiChu), { maxTokens: 3000 });
    const j = docJSON(r.text);
    const suCo = (Array.isArray(j.su_co) ? j.su_co : []).filter((x) => x && x.tom_tat).map((x) => ({
      ...chuanLuuY({ ngay: String(x.ngay || ""), loai: String(x.loai || "Khác"), tom_tat: String(x.tom_tat), cach_xu_ly: x.cach_xu_ly || null,
        tinh_trang: x.tinh_trang ?? x.trang_thai ?? null, muc_do: x.muc_do, goi_y: x.goi_y || null }),
      nguon: (x.nguon || []).map((c) => msgs[Number(String(c).replace(/\D/g, "")) - 1]).filter(Boolean).slice(0, 4)
        .map((m) => ({ t: m.t, vai: m.vai, text: (m.clip ? "[clip] " : "") + String(m.text).slice(0, 240) })),
    })).filter((x) => x.tom_tat);
    return { suCo, tomLuoc: j.tom_luoc ? `${ngay(tin[0])}–${ngay(tin.at(-1))}: ${String(j.tom_luoc)}` : null, usd: r.usd, model: r.modelThat || r.model };
  }));
  return { suCo: kq.flatMap((k) => k.suCo), tomLuoc: kq.map((k) => k.tomLuoc).filter(Boolean), usd: kq.reduce((s, k) => s + k.usd, 0), model: kq[0]?.model };
}

function ghiKho(convId, kho, moi, tin, tuUtc) {
  const out = {
    ver: PHIEN_BAN, tuUtc: kho?.tuUtc ?? tuUtc, tuNgay: kho?.tuNgay ?? ngay(tin[0]),
    denUtc: tin.at(-1).utc, denNgay: ngay(tin.at(-1)), soTinCu: (kho?.soTinCu ?? 0) + tin.length,
    suCo: [...(kho?.suCo ?? []), ...moi.suCo], tomLuoc: [...(kho?.tomLuoc ?? []), ...moi.tomLuoc],
    dauHieu: [...(kho?.dauHieu ?? []), ...dauHieu(tin)],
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
        const moi = await tomDoan(tin, ghiChu);
        kho = ghiKho(convId, kho, moi, tin);
        log(`tóm thêm lịch sử cũ: ${tin.length} tin, $${moi.usd.toFixed(5)}`);
      }
      return ketQua(list, kho, coDu);
    }
    // Chưa có kho mà còn tin cũ hơn 240 tin, hoặc kho bị hở (quá nhiều tin mới từ lần tóm trước) ⇒ đọc toàn bộ lịch sử một lần.
    const t0 = Date.now();
    const { list: tatCa } = await layTinNhan(convId, DOC_HET);
    const cat = Math.max(0, tatCa.length - KHUNG_MIN);
    const tin = tatCa.slice(0, cat).filter((m) => !kho || m.utc > kho.denUtc);
    if (!kho && tatCa.length <= DOC_GAN) return ketQua(list, null, true); // vừa đủ 240 tin, không còn gì cũ hơn
    if (tin.length) {
      const moi = await tomDoan(tin, ghiChu);
      kho = ghiKho(convId, kho, moi, tin, tatCa[0].utc);
      log(`đọc toàn bộ ${tatCa.length} tin, tóm ${tin.length} tin cũ: ${Math.round((Date.now() - t0) / 100) / 10}s, $${moi.usd.toFixed(5)}`);
    }
    return ketQua(list, kho, coDu);
  } catch (e) {
    log(`chưa tóm được lịch sử cũ: ${String(e.message || e).slice(0, 160)}`);
    const k = kho && (coDu || kho.denUtc >= list[0].utc) ? kho : null;
    const r = ketQua(list, k, coDu);
    if (!k && !coDu) r.phamVi.loi = e.code === "het_han_muc_ngay" ? e.message : "Chưa đọc được phần chat cũ (lỗi tạm thời). Bấm ↻ để thử lại.";
    return r;
  }
}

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
    },
  };
}
