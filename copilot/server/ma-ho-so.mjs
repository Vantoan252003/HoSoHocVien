// MÃ KHOÁ HỌC VIÊN THEO HỒ SƠ (Bản quản lý của Founder, anh Dũng chốt 29/11: "lấy từ đó là chính xác nhất").
// Đọc khối window.DU_LIEU_THAT trong bản Ban-quan-ly-*.html mới nhất ở data-private/ban-quan-ly/.
// Nối mã khoá ↔ hội thoại Pancake qua mã hội thoại (pk), không theo tên (tên FB hay trùng).
// Gmail chỉ dùng trong bộ nhớ để gom các mã của cùng một người; KHÔNG ghi ra đĩa, KHÔNG gửi đi đâu.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Trạng thái còn hiệu lực (ưu tiên khi một người có nhiều mã).
const CON = new Set(["Đang học", "Sắp hết hạn", "Hết hạn hôm nay", "Đã hẹn ngày học", "Chưa kích hoạt"]);

/** Gỡ lớp chuỗi JS bọc ngoài (file đóng gói cả trang trong 1 chuỗi). Không dùng eval. */
function goChuoi(s) {
  return s.replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (_, c) => {
    if (c[0] === "u" && c.length === 5) return String.fromCharCode(parseInt(c.slice(1), 16));
    if (c[0] === "x" && c.length === 3) return String.fromCharCode(parseInt(c.slice(1), 16));
    return { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", 0: "\0" }[c] ?? c;
  });
}
/** Cắt đúng 1 giá trị JSON ở đầu chuỗi (đếm ngoặc, bỏ qua chuỗi). */
function catJSON(txt) {
  let sau = 0, q = false, e = false, k = 0;
  for (; k < txt.length; k++) {
    const c = txt[k];
    if (q) { if (e) e = false; else if (c === "\\") e = true; else if (c === '"') q = false; continue; }
    if (c === '"') q = true; else if (c === "{" || c === "[") sau++; else if (c === "}" || c === "]") { sau--; if (sau === 0) break; }
  }
  return JSON.parse(txt.slice(0, k + 1));
}

/** Đọc DU_LIEU_THAT từ nội dung file HTML. Trả { hv, pk, gop, ngay } hoặc ném lỗi. */
export function docDuLieuThat(html) {
  const dau = "window.DU_LIEU_THAT=";
  const i = html.indexOf(dau); if (i < 0) throw new Error("không thấy DU_LIEU_THAT");
  const boc = html.startsWith('{\\"', i + dau.length); // cả trang nằm trong 1 chuỗi JS: dấu " thành \"
  let j = html.indexOf(boc ? "<\\/script>" : "</script>", i); if (j < 0) j = html.length;
  const tho = html.slice(i + dau.length, j);
  const txt = boc ? goChuoi(tho) : tho;
  return catJSON(txt.trimStart());
}

/** Dựng bảng tra từ dữ liệu hồ sơ. */
export function dungBang(d) {
  const info = new Map(), theoCid = new Map(), theoNguoi = new Map();
  for (const r of d.hv || []) {
    const ma = String(r[0] || ""); if (!/^[A-Z]\d{5}$/.test(ma)) continue;
    const nguoi = String(r[2] || "").trim().toLowerCase() || "ma:" + ma;
    info.set(ma, { nguoi, tt: r[17] || "", dk: typeof r[6] === "number" ? r[6] : -1 });
    (theoNguoi.get(nguoi) || theoNguoi.set(nguoi, new Set()).get(nguoi)).add(ma);
  }
  // Hồ sơ gộp khi học viên đổi Gmail: [mã mới, mã cũ] → cùng một người.
  for (const [a, b] of d.gop || []) {
    const ia = info.get(a), ib = info.get(b); if (!ia || !ib || ia.nguoi === ib.nguoi) continue;
    const goc = theoNguoi.get(ia.nguoi), cu = ib.nguoi; // giữ tên cũ trước khi đổi (ib bị sửa trong vòng lặp)
    for (const m of theoNguoi.get(cu) || []) { goc.add(m); info.get(m).nguoi = ia.nguoi; }
    theoNguoi.delete(cu);
  }
  for (const [ma, x] of Object.entries(d.pk || {})) {
    const cid = Array.isArray(x) ? x[4] : null; if (typeof cid !== "string" || !cid.includes("_")) continue;
    (theoCid.get(cid) || theoCid.set(cid, new Set()).get(cid)).add(ma);
  }
  return { info, theoCid, theoNguoi, soMa: info.size, soHoiThoai: theoCid.size };
}

/** Mã hiện tại của hội thoại: mã nối theo hội thoại (hồ sơ) + mã trong Ghi chú → gom theo người → chọn mã còn hiệu lực, đăng ký mới nhất. */
export function maHienTai(bang, cid, maGhiChu) {
  if (!bang) return maGhiChu || null;
  const ung = new Set(bang.theoCid.get(cid) || []);
  if (maGhiChu) ung.add(maGhiChu);
  const tatCa = new Set();
  for (const m of ung) { const i = bang.info.get(m); for (const x of i ? bang.theoNguoi.get(i.nguoi) || [m] : [m]) tatCa.add(x); }
  const ds = [...tatCa].filter((m) => bang.info.has(m));
  if (!ds.length) return maGhiChu || null; // mã mới chưa có trong hồ sơ: tin Ghi chú
  ds.sort((a, b) => { const x = bang.info.get(a), y = bang.info.get(b); return (CON.has(y.tt) - CON.has(x.tt)) || (y.dk - x.dk) || (b > a ? 1 : -1); });
  const tot = ds[0];
  // Ghi chú có mã mới hơn mà hồ sơ chưa có (đăng ký sau ngày xuất hồ sơ) → ưu tiên Ghi chú.
  if (maGhiChu && !bang.info.has(maGhiChu)) return maGhiChu;
  return tot;
}

/** Nạp bản Bản quản lý mới nhất trong thư mục. Trả { bang, file, luc } hoặc { loi }. */
export function napHoSo(thuMuc) {
  try {
    const ds = readdirSync(thuMuc).filter((f) => /^Ban-quan-ly-.*\.html$/.test(f)).map((f) => ({ f, t: statSync(join(thuMuc, f)).mtimeMs })).sort((a, b) => b.t - a.t);
    if (!ds.length) return { loi: "chưa có file Bản quản lý" };
    const bang = dungBang(docDuLieuThat(readFileSync(join(thuMuc, ds[0].f), "utf8")));
    return { bang, file: ds[0].f, luc: ds[0].t };
  } catch (e) { return { loi: String(e.message || e).slice(0, 120) }; }
}
