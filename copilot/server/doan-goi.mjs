// 15/12 BÍ THƯ (luật 14/12 "gói không viết cứng"): đoán gói khách nói tới trong một câu, chỉ dựa vào luật gói chung
// (data/luat-goi.json): tên khoá ("Khoá Đồng hành" ⇒ "khoá đồng hành") và độ dài (ngay/7 hoặc (ngay+fp)/7 tuần; "N tháng" = 4N tuần).
// Cùng một độ dài mà nhiều gói (vd 20 tuần: 20W và DH) ⇒ lấy gói mặc định nếu có trong số đó, không thì không đoán.
// Thêm gói mới vào luat-goi.json là đoán được, không sửa ở đây.
import { luatGoi } from "../lib/luat-goi.mjs";

const bo = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ").trim();

// 15/12: luật gói đọc lại khi file đổi (luatGoi) ⇒ bảng tên và số tuần dựng lại theo bản luật đang dùng.
let daDung = null;
function bang() {
  const { goi, macDinh } = luatGoi();
  if (daDung?.goi === goi) return daDung;
  daDung = {
    goi,
    macDinh,
    // Tên khoá không mở đầu bằng số (tên kiểu "Khoá 24 tuần" đã đoán theo độ dài).
    theoTen: Object.entries(goi).map(([ma, g]) => [ma, bo(g.ten).replace(/^khoa /, "")]).filter(([, ten]) => ten && !/^\d/.test(ten)),
    tuan: Object.entries(goi).map(([ma, g]) => [ma, new Set([g.ngay / 7, (g.ngay + (g.fp || 0)) / 7])]),
  };
  return daDung;
}
function theoTuan(n) {
  const { tuan, macDinh } = bang();
  const co = tuan.filter(([, ds]) => ds.has(n)).map(([ma]) => ma);
  return co.length === 1 ? co[0] : co.includes(macDinh) ? macDinh : null;
}

/** Các mã gói câu này nhắc tới (không trùng). Có tên khoá ⇒ chỉ theo tên. */
export function goiTrongCau(cau) {
  const x = bo(cau);
  const theoTen = bang().theoTen.filter(([, ten]) => x.includes("khoa " + ten)).map(([ma]) => ma);
  if (theoTen.length) return theoTen;
  const ra = new Set();
  for (const m of x.matchAll(/(?<!\d)(\d{1,2}) ?(w|t|tuan|thang)(?![a-z])/g)) {
    const ma = theoTuan(m[2] === "thang" ? Number(m[1]) * 4 : Number(m[1]));
    if (ma) ra.add(ma);
  }
  return [...ra];
}

/** Một gói duy nhất, hoặc "" khi không nhắc gói nào hay nhắc nhiều gói. */
export const motGoi = (cau) => {
  const ds = goiTrongCau(cau);
  return ds.length === 1 ? ds[0] : "";
};
