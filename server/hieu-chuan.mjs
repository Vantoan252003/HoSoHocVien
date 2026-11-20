// 19/11: CHẾ ĐỘ HIỆU CHUẨN CHEMISTRY. Quản lý tự gán màu tay để làm "đáp án chuẩn" (Framework Chemistry v0.3, mục 11).
// - Chỉ bật trên máy có data-private/cau-hinh.json với "hieuChuanChemistry": true (máy quản lý). Máy GV không thấy.
// - Gán MÙ: lúc này Copilot chưa chấm Chemistry; khi có màu AI, panel cũng không được hiện màu AI trước khi quản lý gán.
// - Không phải "đổi màu": nhãn này chỉ để đo độ khớp của AI về sau. Dữ liệu ở data-private (không lên git, không gửi đi đâu).
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CAU_HINH = join(ROOT, "data-private", "cau-hinh.json");
const KHO = join(ROOT, "data-private", "chemistry-nhan");
mkdirSync(KHO, { recursive: true });

export const MAU = { xanh: "🟢 Xanh", vang: "🟡 Vàng", do: "🔴 Đỏ", chua_ro: "⚪ Chưa đủ căn cứ" };
export const MUC_TIEU = 30;

const cauHinh = () => { try { return JSON.parse(readFileSync(CAU_HINH, "utf8")); } catch { return {}; } };
export const batHieuChuan = () => cauHinh().hieuChuanChemistry === true;
const file = (convId) => join(KHO, encodeURIComponent(convId) + ".json");
export const docNhan = (convId) => (existsSync(file(convId)) ? JSON.parse(readFileSync(file(convId), "utf8")) : null);

// 19/11: ĐỢT BLIND TEST. Claude bốc học viên và khoá dự đoán trước; founder gán mù. Học viên thuộc đợt đang chạy thì:
// - nhãn lưu RIÊNG trong blind/<đợt>/ (không lẫn bộ hiệu chuẩn cũ, không ghi đè nhãn cũ của ca gán lại);
// - panel KHÔNG hiện nhãn cũ (để ca gán lại thật sự mù), chỉ hiện nhãn của đợt.
const BLIND = join(KHO, "blind");
const dotDangChay = () => { try { return JSON.parse(readFileSync(join(BLIND, "dang-chay.json"), "utf8")); } catch { return null; } };
const fileDot = (dot, convId) => join(BLIND, dot, encodeURIComponent(convId) + ".json");
function trongDot(convId) { const d = dotDangChay(); return d && d.ids.includes(convId) ? d : null; }
function tienDoDot(d) {
  const thuMuc = join(BLIND, d.ten); if (!existsSync(thuMuc)) return 0;
  return readdirSync(thuMuc).filter((f) => f.endsWith(".json")).length;
}

/** Thống kê: số hội thoại đã gán, theo màu. */
export function tienDo() {
  const ds = readdirSync(KHO).filter((f) => f.endsWith(".json")).map((f) => { try { return JSON.parse(readFileSync(join(KHO, f), "utf8")); } catch { return null; } }).filter((x) => x?.mau);
  const theoMau = Object.fromEntries(Object.keys(MAU).map((k) => [k, ds.filter((x) => x.mau === k).length]));
  return { daGan: ds.length, mucTieu: MUC_TIEU, theoMau };
}

/** Lưu nhãn; gán lại thì giữ lịch sử các lần trước. */
export function luuNhan(convId, { mau, lyDo, soTin, tuNgay }) {
  if (!MAU[mau]) throw new Error("Màu không hợp lệ");
  const dot = trongDot(convId);
  if (dot) { // nhãn của đợt blind: lưu riêng
    mkdirSync(join(BLIND, dot.ten), { recursive: true });
    const f = fileDot(dot.ten, convId); const cuDot = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null;
    const moiDot = { convId, dot: dot.ten, mau, lyDo: String(lyDo || "").trim().slice(0, 500) || null, luc: new Date().toISOString(),
      lichSu: cuDot ? [...(cuDot.lichSu || []), { mau: cuDot.mau, lyDo: cuDot.lyDo, luc: cuDot.luc }] : [] };
    writeFileSync(f, JSON.stringify(moiDot, null, 1));
    return moiDot;
  }
  const cu = docNhan(convId);
  const moi = { convId, mau, lyDo: String(lyDo || "").trim().slice(0, 500) || null, luc: new Date().toISOString(), soTin: soTin ?? null, tuNgay: tuNgay ?? null,
    lichSu: cu ? [...(cu.lichSu || []), { mau: cu.mau, lyDo: cu.lyDo, luc: cu.luc }] : [] };
  writeFileSync(file(convId), JSON.stringify(moi, null, 1));
  return moi;
}

/** Gắn vào thẻ trả về panel (null khi máy này không bật hiệu chuẩn). */
export function thongTinHieuChuan(convId) {
  if (!batHieuChuan()) return null;
  const dot = trongDot(convId);
  if (dot) {
    const f = fileDot(dot.ten, convId);
    return { blind: dot.ten, nhan: existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null, daGan: tienDoDot(dot), mucTieu: dot.ids.length, theoMau: {} };
  }
  return { nhan: docNhan(convId), ...tienDo() };
}
