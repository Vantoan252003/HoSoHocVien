// KHO TIN CHUNG — PHẠM VI: hội thoại nào được cất vào kho, ưu tiên đọc lần đầu thế nào.
// Dựng trên M3 (có hồ sơ học viên), chép sang M1 qua iCloud (chỉ mã hội thoại + mức ưu tiên, KHÔNG tên, SĐT, Gmail, chữ tin).
//   1 = đang học (trong hạn, không bảo lưu) · 2 = bảo lưu / hết hạn trong 180 ngày / mang tag HỌC VIÊN · 3 = học viên cũ hơn
//   Zalo: ít (1.884 hội thoại, đo 13/12) ⇒ lấy hết (tatCa). Page nhỏ: rất đông (>50.000 hội thoại) ⇒ chỉ học viên có hồ sơ.
import fs from "node:fs";
import path from "node:path";
import { khoDir, noiDir, docJSON, ghiJSON } from "./cau-hinh.mjs";
import { dsCapNhat } from "./pancake-doc.mjs";

export const TAG_HOC_VIEN = 144; // tag HỌC VIÊN page lớn (giống scripts/ho-so/nhac-tra-bai.mjs)
const ngayVN = (ms = Date.now()) => Math.floor((ms + 7 * 3600e3) / 864e5);

/** Từ hồ sơ (the-hoc-vien.json + noi-pancake.json) ⇒ { lon: {conv: ưu tiên}, nho: {...} }. Hàm thuần (có bài kiểm). */
export function tuHoSo(the, noi, hom = ngayVN()) {
  const ra = { lon: {}, nho: {}, zalo: {} };
  for (const [ma, x] of Object.entries(the || {})) {
    const n = noi?.[ma]; if (!n?.conv) continue;
    const pg = { LON: "lon", NHO: "nho", ZALO: "zalo" }[n.page] || "lon";
    const dangBL = (x.bl || []).some(([s, e]) => s <= hom && hom < e);
    const dangHoc = x.sd != null && x.sd <= hom && hom <= x.ed;
    const uu = dangHoc && !dangBL ? 1 : dangBL || (x.ed != null && x.ed >= hom - 180) ? 2 : 3;
    ra[pg][n.conv] = Math.min(ra[pg][n.conv] ?? 9, uu);
  }
  return ra;
}

export async function dungPhamVi({ dHoSo, coTag = true, log = () => {} } = {}) {
  const the = docJSON(path.join(dHoSo, "the-hoc-vien.json"), {})?.the || {};
  const noi = docJSON(path.join(dHoSo, "noi-pancake.json"), {});
  const pv = tuHoSo(the, noi);
  let soTag = 0;
  if (coTag) {
    try {
      const ds = await dsCapNhat("lon", Math.floor(Date.UTC(2023, 0, 1) / 1000), { tag: TAG_HOC_VIEN });
      for (const c of ds) if (c.tags.includes(TAG_HOC_VIEN)) { soTag++; pv.lon[c.id] = Math.min(pv.lon[c.id] ?? 9, 2); }
    } catch (e) { log(`không đọc được tag HỌC VIÊN: ${e.message} (giữ phạm vi từ hồ sơ)`); }
  }
  const tatCa = ["zalo"];
  for (const pg of tatCa) { // page lấy hết: liệt kê mọi hội thoại (một lượt gọi / 60 hội thoại) để đọc dần cả phần cũ
    try { for (const c of await dsCapNhat(pg, 0)) pv[pg][c.id] = Math.min(pv[pg][c.id] ?? 9, Date.now() - c.upd < 180 * 864e5 ? 2 : 3); }
    catch (e) { log(`không liệt kê được ${pg}: ${e.message}`); }
  }
  const ra = { luc: Date.now(), ...pv, tatCa, soTagHV: soTag };
  ghiJSON(path.join(khoDir(), "pham-vi.json"), ra);
  try { ghiJSON(path.join(noiDir(), "pham-vi.json"), ra); } catch (e) { log(`chưa ghi được iCloud: ${e.message}`); }
  return ra;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const dHoSo = process.env.KHO_TIN_HO_SO || path.join(khoDir(), "..", "ho-so-hoc-vien");
  if (!fs.existsSync(path.join(dHoSo, "the-hoc-vien.json"))) { console.log("Máy này không có hồ sơ học viên ⇒ phạm vi do M3 dựng."); process.exit(0); }
  const pv = await dungPhamVi({ dHoSo, coTag: !process.argv.includes("--khong-tag"), log: console.log });
  const dem = (o) => Object.values(o).reduce((a, u) => (a[u] = (a[u] || 0) + 1, a), {});
  console.log(`phạm vi: page lớn ${Object.keys(pv.lon).length} hội thoại ${JSON.stringify(dem(pv.lon))} · tag HỌC VIÊN ${pv.soTagHV} · page nhỏ ${Object.keys(pv.nho).length} · Zalo ${Object.keys(pv.zalo).length} (lấy hết)`);
}
