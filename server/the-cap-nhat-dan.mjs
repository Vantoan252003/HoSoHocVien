// 23/11 (founder duyệt "bộ nhớ"): phần thuần code của việc CẬP NHẬT DẦN thẻ bối cảnh (không gọi AI, không đọc Pancake).
// Mã m… của thẻ cũ trỏ vào vị trí tin trong lượt đọc cũ ⇒ đổi theo MÃ TIN sang vị trí trong lượt đọc mới; tin đã rơi khỏi khung thì bỏ mã.
export function doiMaThe(card, idsCu, list) {
  const viTri = new Map(list.map((m, i) => [m.id, i]));
  const doi = (c) => { if (typeof c !== "string" || !/^m\d+$/.test(c)) return c; const i = viTri.get(idsCu[Number(c.slice(1)) - 1]); return i === undefined ? null : "m" + (i + 1); };
  const duyet = (o) => Array.isArray(o) ? o.map(duyet) : o && typeof o === "object"
    ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === "nguon" && Array.isArray(v) ? v.map(doi).filter((x) => x !== null) : duyet(v)])) : o;
  return duyet(card);
}
export function dieuKienDan(saved, list, { toiDa = 6, ngay = 7, bayGio = Date.now() } = {}) {
  if (!saved?.card || !Array.isArray(saved.ids) || !saved.phamVi?.daXemHet || saved.phamVi?.banCu) return null;
  const lan = saved.capNhatDan?.lan ?? 0, tuLuc = saved.capNhatDan?.tuLuc ?? saved.luc;
  if (lan >= toiDa || !(bayGio - Date.parse(tuLuc) < ngay * 864e5)) return null;
  const i = list.findIndex((m) => m.id === saved.latestId);
  const soMoi = i < 0 ? -1 : list.length - 1 - i;
  return soMoi > 0 && soMoi <= 30 ? { tuViTri: i + 1, soMoi, lan: lan + 1, tuLuc } : null;
}
