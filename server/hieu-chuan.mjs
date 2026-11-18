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

/** Thống kê: số hội thoại đã gán, theo màu. */
export function tienDo() {
  const ds = readdirSync(KHO).filter((f) => f.endsWith(".json")).map((f) => { try { return JSON.parse(readFileSync(join(KHO, f), "utf8")); } catch { return null; } }).filter((x) => x?.mau);
  const theoMau = Object.fromEntries(Object.keys(MAU).map((k) => [k, ds.filter((x) => x.mau === k).length]));
  return { daGan: ds.length, mucTieu: MUC_TIEU, theoMau };
}

/** Lưu nhãn; gán lại thì giữ lịch sử các lần trước. */
export function luuNhan(convId, { mau, lyDo, soTin, tuNgay }) {
  if (!MAU[mau]) throw new Error("Màu không hợp lệ");
  const cu = docNhan(convId);
  const moi = { convId, mau, lyDo: String(lyDo || "").trim().slice(0, 500) || null, luc: new Date().toISOString(), soTin: soTin ?? null, tuNgay: tuNgay ?? null,
    lichSu: cu ? [...(cu.lichSu || []), { mau: cu.mau, lyDo: cu.lyDo, luc: cu.luc }] : [] };
  writeFileSync(file(convId), JSON.stringify(moi, null, 1));
  return moi;
}

/** Gắn vào thẻ trả về panel (null khi máy này không bật hiệu chuẩn). */
export const thongTinHieuChuan = (convId) => (batHieuChuan() ? { nhan: docNhan(convId), ...tienDo() } : null);
