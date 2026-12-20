// 20/12/2026 BÍ THƯ chốt tờ trình "Đối chiếu Sales" (checklist 1/1 của thầy, mục 5): MỘT chỗ để Quản lý (và Sales, chỉ dòng của mình)
// biết từng khách đã chốt, đã có hồ sơ chưa, còn nợ không, mã khoá đã có trên Pancake chưa. Giao diện ở web Hồ sơ phần Quản lý (SXD dựng);
// khung Trợ lý KHÔNG thêm chữ. File này chỉ TÍNH: đọc file sẵn có, ghi data-private/ho-so-hoc-vien/doi-chieu-sales.json cho web đọc.
// CHỈ ĐỌC: không gọi Pancake, không gọi web, không đọc cơ sở dữ liệu, không ghi gì ngoài file kết quả.
//
// Nguồn đổi được (BÍ THƯ: sau 01/01 nguồn chính là nút Tạo hồ sơ + phiếu chốt + sổ trả nốt, sheet LEGATO chỉ còn là nguồn cũ):
//   mỗi nguồn đơn là một hàm trả { ten, tu, don: [Đơn] }; tinhDoiChieu() không biết đơn từ đâu ra. Bỏ sheet = bỏ "sheet" khỏi NGUON_DON.
//   Đơn = { id, ngay (số ngày giờ VN), nguoi: {id, ten}, ten, loai: "moi"|"quay-lai"|"", gmail, goi, kenh, nguon, cho, maHoSo, choCoc }
//   Hồ sơ = { ma, gmail, rd, loai: "Đăng ký lần đầu"|"Gia hạn", fb }
//
// Luật (tờ trình 20/12, BÍ THƯ chốt):
//   Khớp     đơn có hồ sơ cùng Gmail đăng ký từ 14 ngày trước ngày chốt trở về sau (cùng luật web, DON_TRUOC), hoặc phiếu đã nối mã hồ sơ.
//   Bình thường (không hiện, chỉ đếm): đã trả mà chưa có hồ sơ mới (thầy 19/12: chưa hẹn ngày học thì chưa có hồ sơ);
//            Gmail không khớp hồ sơ nào, chốt chưa quá 90 ngày; cọc chưa trả đủ (cọc chưa học).
//   LỆCH     L1 Gmail đơn gần giống Gmail một hồ sơ (sai ≤2 chữ, hồ sơ đăng ký cách ngày chốt ≤30 ngày, hồ sơ chưa khớp đơn nào) ⇒ nghi gõ sai
//            L2 đơn không có Gmail ⇒ không nối được
//            L3 hồ sơ "Đăng ký lần đầu" không có đơn nào cùng Gmail (trong khoảng có nguồn đơn)
//            L4 hồ sơ thiếu mã khoá trong ghi chú Pancake (thieu-ma.json)
//            L6 còn nợ trả nốt, quá hạn
//   CẦN XEM  (gập sẵn) L3b hồ sơ "Gia hạn" không có đơn · K90 đơn có Gmail không khớp hồ sơ nào, chốt quá 90 ngày
// Nối khách chỉ bằng Gmail (không nối bằng tên). Giới hạn: hồ sơ chỉ tạo trên web mà không có trong sheet Hồ sơ thì chưa thấy.
// 20/12 BÍ THƯ (Uỷ ban ĐẸP 1): tệp nguồn mất / hỏng / rỗng thì KHÔNG ghi đè tệp ra bằng số sai — giữ bản cũ, thêm loiLamMoi để web hiện.
// 20/12 BÍ THƯ (Uỷ ban ĐẸP 2): L3 / L3b có đơn cùng Gmail nhưng chốt xa ngày đăng ký (đơn gia hạn…) ⇒ câu nói đúng là có đơn, lệch bao nhiêu ngày.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const D_HS = new URL("../data-private/ho-so-hoc-vien/", import.meta.url);
export const P_RA = fileURLToPath(new URL("doi-chieu-sales.json", D_HS));
export const GHI_CHU = "Chưa thấy được hồ sơ chỉ tạo trên web mà không có trong sheet";
export const DANG_TEP = 1; // số phiên bản dạng tệp ra (web đọc trường "v"); đổi cột / đổi nghĩa trường thì tăng
export const NGUON_DON = ["sheet", "phieu"]; // sau 01/01: ["phieu"] (sheet LEGATO thôi là nguồn chính)
const DON_TRUOC = 14, GAN_NGAY = 30, CAN_XEM_SAU = 90, HO_SO_SAU = 200;
const NGAY = 864e5;
export const ngayVN = (ms = Date.now()) => Math.floor((ms + 7 * 3600e3) / NGAY);
const isoNgay = (n) => new Date(n * NGAY).toISOString().slice(0, 10);
const docJ = (u, mac) => { try { return JSON.parse(fs.readFileSync(u, "utf8")); } catch { return mac; } };
const ghiJ = (p, o) => { fs.writeFileSync(p + ".tam", JSON.stringify(o)); fs.renameSync(p + ".tam", p); };

/** Gmail gọn để so: chữ thường, bỏ khoảng trắng, bỏ phần +…, gmail bỏ dấu chấm, sửa đuôi gõ sai (cùng luật gonGm của viec-cskh.mjs). */
export function gonGm(g) {
  g = String(g || "").replace(/\s/g, "").toLowerCase();
  if (!g.includes("@")) return "";
  let [u, d] = g.split("@");
  if (d === "googlemail.com" || /^(gmai|gmal|gmial)/.test(d)) d = "gmail.com";
  u = u.split("+")[0];
  if (d === "gmail.com") u = u.replace(/\./g, "");
  return u && d ? u + "@" + d : "";
}
/** Khoảng cách sửa chữ (tối đa `tran`, quá thì trả tran+1). */
export function cachChu(a, b, tran = 2) {
  if (Math.abs(a.length - b.length) > tran) return tran + 1;
  let p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const q = [i]; let nho = i;
    for (let j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); nho = Math.min(nho, q[j]); }
    if (nho > tran) return tran + 1;
    p = q;
  }
  return Math.min(p[b.length], tran + 1);
}

/**
 * Tính đối chiếu. Hàm thuần: không đọc file.
 * @param {{don: object[], tu: number|null, hoSo: object[], thieuMa?: Record<string,{conv?:string}>, traNot?: object[], taiLieu?: Map<string,string>}} vao
 * @param {number} T  hôm nay (số ngày giờ VN)
 */
export function tinhDoiChieu({ don = [], tu = null, hoSo = [], thieuMa = {}, traNot = [], taiLieu = new Map() }, T = ngayVN()) {
  const theoGm = new Map();
  for (const h of hoSo) { const g = gonGm(h.gmail); if (!g || h.rd == null) continue; if (!theoGm.has(g)) theoGm.set(g, []); theoGm.get(g).push(h); }
  const theoMa = new Map(hoSo.map((h) => [h.ma, h]));
  const tatCaGm = [...theoGm.keys()];
  const lech = [], canXem = [];
  const dem = { don: don.length, khop: 0, binhThuong: { chuaHoSoMoi: 0, gmailLaDuoi90: 0, cocChuaDu: 0 }, lech: { L1: 0, L2: 0, L3: 0, L4: 0, L6: 0 }, canXem: { L3b: 0, K90: 0 } };
  const hsDaKhop = new Set(), hsGanGiong = new Set();
  const dong = (o, d) => ({
    ten: d?.ten || "", kenh: d?.kenh || "", ngayChot: d ? isoNgay(d.ngay) : "", nguoi: d?.nguoi || null, goi: d?.goi || "",
    nguon: d?.nguon || "", cho: d?.cho || "", tien: null, taiLieu: "", hoSo: "", maPancake: "", ...o,
  });
  const ghiHoSo = (h) => (h ? { hoSo: h.ma, maPancake: thieuMa[h.ma] ? "thieu" : "co", taiLieu: taiLieu.get(h.ma) || "" } : {});

  // 1) đơn → hồ sơ (lượt 1: khớp đúng Gmail; lượt 2: gần giống, chỉ với hồ sơ chưa khớp đơn nào)
  const chuaKhop = [];
  for (const d of don) {
    if (d.maHoSo && theoMa.has(d.maHoSo)) { dem.khop++; hsDaKhop.add(d.maHoSo); continue; }
    if (d.maHoSo) { dem.khop++; continue; } // phiếu đã tạo hồ sơ trên web (hồ sơ chưa về sheet): coi là khớp
    const g = gonGm(d.gmail), hs = g ? theoGm.get(g) || [] : [];
    const moi = hs.filter((h) => h.rd >= d.ngay - DON_TRUOC);
    if (moi.length) { dem.khop++; moi.forEach((h) => hsDaKhop.add(h.ma)); continue; }
    chuaKhop.push({ d, g, hs });
  }
  for (const { d, g, hs } of chuaKhop) {
    if (d.choCoc) { dem.binhThuong.cocChuaDu++; continue; } // cọc chưa trả đủ: chưa tạo hồ sơ là đúng luật
    if (!g) { dem.lech.L2++; lech.push(dong({ luat: "L2", ly: "Đơn không có Gmail, chưa nối được với hồ sơ" }, d)); continue; }
    if (hs.length) { dem.binhThuong.chuaHoSoMoi++; continue; } // đã có hồ sơ cũ, chưa có hồ sơ mới: đã trả, chưa hẹn ngày học
    const [u, dm] = g.split("@");
    const gan = tatCaGm.filter((x) => x.split("@")[1] === dm && cachChu(u, x.split("@")[0]) <= 2)
      .flatMap((x) => theoGm.get(x)).filter((h) => !hsDaKhop.has(h.ma) && Math.abs(h.rd - d.ngay) <= GAN_NGAY)
      .sort((a, b) => Math.abs(a.rd - d.ngay) - Math.abs(b.rd - d.ngay))[0];
    if (gan) {
      hsGanGiong.add(gan.ma); dem.lech.L1++;
      lech.push(dong({ luat: "L1", ly: `Gmail đơn gần giống Gmail hồ sơ ${gan.ma}, nghi gõ sai`, gmailDon: d.gmail, gmailHoSo: gan.gmail, ...ghiHoSo(gan) }, d));
      continue;
    }
    if (T - d.ngay > CAN_XEM_SAU) { dem.canXem.K90++; canXem.push(dong({ luat: "K90", ly: `Gmail không khớp hồ sơ nào, đã chốt ${T - d.ngay} ngày`, gmailDon: d.gmail }, d)); }
    else dem.binhThuong.gmailLaDuoi90++;
  }

  // 2) hồ sơ → đơn: hồ sơ trong khoảng có nguồn đơn mà không có đơn nào cùng Gmail
  const donTheoGm = new Map();
  for (const d of don) { const g = gonGm(d.gmail); if (!g) continue; if (!donTheoGm.has(g)) donTheoGm.set(g, []); donTheoGm.get(g).push(d); }
  const donTheoMa = new Set(don.map((d) => d.maHoSo).filter(Boolean));
  if (tu != null) for (const h of hoSo) {
    if (h.rd == null || h.rd < tu + DON_TRUOC || h.rd > T || hsDaKhop.has(h.ma) || hsGanGiong.has(h.ma) || donTheoMa.has(h.ma)) continue;
    const g = gonGm(h.gmail), cung = g ? donTheoGm.get(g) || [] : [];
    if (cung.some((d) => h.rd >= d.ngay - GAN_NGAY && h.rd <= d.ngay + HO_SO_SAU)) continue;
    const o = { ten: h.fb || "", ngayDangKy: isoNgay(h.rd), ...ghiHoSo(h) }, giaHan = h.loai === "Gia hạn";
    let ly;
    if (!g) ly = "Hồ sơ không có Gmail, không tìm được đơn Sales";
    else if (cung.length) { // có đơn cùng Gmail nhưng chốt xa ngày đăng ký: nói đúng là có, cách bao nhiêu ngày
      const gan = [...cung].sort((a, b) => Math.abs(a.ngay - h.rd) - Math.abs(b.ngay - h.rd))[0], n = gan.ngay - h.rd;
      ly = `Không có đơn Sales lúc ${giaHan ? "gia hạn" : "đăng ký"}; Gmail này chỉ có đơn chốt ${n > 0 ? "sau" : "trước"} ngày đăng ký ${Math.abs(n)} ngày${n > 0 && !giaHan ? " (có thể là đơn gia hạn)" : ""}`; // "trước" gần như không xảy ra: đơn trước đó đã khớp ở lượt 1
      o.donGan = { ngayChot: isoNgay(gan.ngay), cho: gan.cho, nguon: gan.nguon };
    } else ly = giaHan ? "Hồ sơ gia hạn không có đơn Sales" : "Hồ sơ đăng ký lần đầu không có đơn Sales cùng Gmail";
    if (giaHan) { dem.canXem.L3b++; canXem.push(dong({ luat: "L3b", ly, ...o })); }
    else { dem.lech.L3++; lech.push(dong({ luat: "L3", ly, ...o })); }
  }

  // 3) thiếu mã khoá trên Pancake
  for (const [ma, x] of Object.entries(thieuMa)) {
    const h = theoMa.get(ma);
    dem.lech.L4++;
    lech.push(dong({ luat: "L4", ly: "Thiếu mã khoá trong ghi chú Pancake", ten: h?.fb || "", hoSo: ma, maPancake: "thieu", conv: x?.conv || "", taiLieu: taiLieu.get(ma) || "" }));
  }

  // 4) còn nợ trả nốt quá hạn
  for (const x of traNot) {
    if (!(x.conNgay < 0) || !(Number(x.conLai) > 0)) continue;
    const h = x.maHoSo ? theoMa.get(x.maHoSo) : null;
    dem.lech.L6++;
    lech.push(dong({ luat: "L6", ly: `Còn nợ, quá hạn ${-x.conNgay} ngày`, ten: x.ten || h?.fb || "", kenh: x.kenh || "", ngayChot: x.ngayChot || "", nguoi: x.nguoi || null,
      goi: x.goi || "", nguon: "phieu", cho: x.id || "", tien: { dien: x.dien, conLai: Number(x.conLai), han: x.han }, ...ghiHoSo(h), hoSo: x.maHoSo || "" }));
  }

  const thuTu = { L6: 0, L1: 1, L2: 2, L4: 3, L3: 4, L3b: 5, K90: 6 };
  const xep = (a, b) => thuTu[a.luat] - thuTu[b.luat] || String(b.ngayChot || b.ngayDangKy).localeCompare(String(a.ngayChot || a.ngayDangKy));
  return { ngay: isoNgay(T), ghiChu: GHI_CHU, dem, lech: lech.sort(xep), canXem: canXem.sort(xep) };
}

// ---------------------------------------------------------------- nguồn (đọc file sẵn có)
const KENH = { LON: "Page lớn", NHO: "Page nhỏ", ZALO: "Zalo" };
const LOAI_SHEET = { "Khách mới": "moi", "Khách quay lại": "quay-lai" };
/** Sheet Sales LEGATO (don-sales.json, tải 07:00 mỗi sáng). Nguồn cũ sau 01/01. */
export function nguonSheet(f = new URL("don-sales.json", D_HS)) {
  const o = docJ(f, null);
  if (!o?.ds) return { ten: "sheet", tu: null, don: [] };
  const don = o.ds.map(([ngay, nguoi, , ten, loai, , gmail, thoiLuong, cho]) => ({
    id: "sheet:" + cho, ngay, nguoi: { id: "", ten: String(nguoi || "").trim() }, ten, loai: LOAI_SHEET[loai] || "", gmail, goi: thoiLuong || "",
    kenh: "", nguon: "sheet", cho: String(cho || "").replace("!", " · dòng "), maHoSo: "", choCoc: false,
  }));
  return { ten: "sheet", tu: o.tu ?? null, don };
}
/** Phiếu chốt của Trợ lý (phieu-chot.jsonl) + sổ trả nốt. Nguồn chính sau 01/01. `pc` = module phieu-chot.mjs (nạp ngoài để bài kiểm thay được). */
export function nguonPhieu(pc) {
  const so = pc.soTraNot(), ds = pc.phieuHienHanh();
  const daDong = (id) => { const d = so.filter((x) => x.phieu === id && ["tra-du", "bo-coc", "mo-khoan"].includes(x.viec)).pop(); return d && d.viec !== "mo-khoan" ? d : null; };
  const don = [], traNot = [], T = ngayVN();
  for (const p of ds) {
    const ph = p.phieu || {}, ngay = ngayVN(Date.parse(p.luc)), dong = daDong(p.id);
    if (dong?.viec === "bo-coc") continue; // bỏ cọc: không còn là đơn
    const no = ["coc", "mot-phan"].includes(ph.thanhToan) && Number(ph.conLai) > 0 && !dong;
    const d = { id: "phieu:" + p.id, ngay, nguoi: p.nguoi ? { id: p.nguoi.id || "", ten: p.nguoi.ten || "" } : null, ten: p.ten || "", loai: "", gmail: ph.gmail || "",
      goi: ph.goi || "", kenh: KENH[p.trang] || "", nguon: "phieu", cho: p.id, maHoSo: p.daNoi?.ma || "", choCoc: no && ph.thanhToan === "coc" };
    don.push(d);
    if (no) {
      const han = pc.hanTraNotCua(p, so), conNgay = Math.round((Date.parse(han + "T00:00:00Z") / NGAY) - T);
      traNot.push({ id: p.id, ten: d.ten, kenh: d.kenh, ngayChot: isoNgay(ngay), nguoi: d.nguoi, goi: d.goi, dien: ph.thanhToan, conLai: Number(ph.conLai), han, conNgay, maHoSo: d.maHoSo });
    }
  }
  const tu = don.length ? Math.min(...don.map((x) => x.ngay)) : null;
  return { ten: "phieu", tu, don, traNot };
}
/** Hồ sơ từ sheet Hồ sơ (the-hoc-vien.json, dựng mỗi sáng). */
export function nguonHoSo(f = new URL("the-hoc-vien.json", D_HS)) {
  const k = docJ(f, null);
  return Object.entries(k?.the || {}).map(([key, x]) => ({ ma: key, gmail: x.gm || "", rd: x.rd ?? null, loai: x.loai || "", fb: x.fb || "" }));
}
/** Khoá thiếu mã trong ghi chú Pancake (thieu-ma.json, 30 phút một lần). */
export function nguonThieuMa(f = new URL("thieu-ma.json", D_HS)) {
  const o = docJ(f, { ds: {} });
  return Object.fromEntries(Object.entries(o.ds || {}).filter(([, x]) => x?.tt === "thieu").map(([k, x]) => [k, { conv: x.conv || "" }]));
}
/** Tài liệu đã gửi bằng nút Tạo hồ sơ (gui-tin.jsonl): mã → ngày (yyyy-mm-dd) lượt gửi xong gần nhất. */
export function nguonTaiLieu(f = new URL("../data-private/tao-ho-so/gui-tin.jsonl", import.meta.url)) {
  const m = new Map();
  let s = ""; try { s = fs.readFileSync(f, "utf8"); } catch { return m; }
  for (const l of s.split("\n")) { let o; try { o = JSON.parse(l); } catch { continue; } if (o?.ma && o.xong) m.set(o.ma, String(o.luc || "").slice(0, 10)); }
  return m;
}

/** Tệp nguồn bắt buộc mà mất / hỏng / rỗng ⇒ danh sách câu lỗi ("thiếu the-hoc-vien.json"…). Rỗng = đủ nguồn.
 *  Phiếu chốt, sổ trả nốt, gửi tài liệu chưa có là bình thường (chưa ai dùng) nên không xét. */
export function loiNguon(nguon = NGUON_DON, dir = D_HS) {
  const can = [["the-hoc-vien.json", (o) => o?.the && Object.keys(o.the).length > 0], ["thieu-ma.json", (o) => o && typeof o.ds === "object" && o.ds !== null]];
  if (nguon.includes("sheet")) can.unshift(["don-sales.json", (o) => Array.isArray(o?.ds) && o.ds.length > 0]);
  return can.map(([f, du]) => {
    let s; try { s = fs.readFileSync(new URL(f, dir), "utf8"); } catch { return `thiếu ${f}`; }
    let o; try { o = JSON.parse(s); } catch { return `hỏng ${f}`; }
    return du(o) ? "" : `${f} rỗng`;
  }).filter(Boolean);
}
/** "14:05 20/12", giờ Việt Nam. */
export const gioVN = (iso) => { const d = new Date(Date.parse(iso) + 7 * 3600e3), p = (n) => String(n).padStart(2, "0");
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} ${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}`; };

/** Gộp đơn hai nguồn: cùng Gmail, ngày chốt cách ≤3 ngày ⇒ một đơn, giữ phiếu (đủ người chốt, mã hồ sơ, tiền). */
export function gopDon(...nguon) {
  const phieu = nguon.flatMap((n) => (n.ten === "phieu" ? n.don : [])), khac = nguon.flatMap((n) => (n.ten !== "phieu" ? n.don : []));
  const giu = khac.filter((d) => { const g = gonGm(d.gmail); return !g || !phieu.some((p) => gonGm(p.gmail) === g && Math.abs(p.ngay - d.ngay) <= 3); });
  const tus = nguon.map((n) => n.tu).filter((x) => x != null);
  return { don: [...phieu, ...giu], tu: tus.length ? Math.min(...tus) : null };
}

/** Chạy một lượt và ghi file cho web. `nguon` = danh sách nguồn đơn (mặc định NGUON_DON). */
export async function chayDoiChieu({ nguon = NGUON_DON, log = () => {} } = {}) {
  const loi = loiNguon(nguon);
  if (loi.length) { // giữ số lần trước, ghi kèm lỗi; chưa có bản cũ thì không ghi gì (web hiện "Chưa có dữ liệu")
    const cu = docJ(P_RA, null), luc = new Date().toISOString();
    const loiLamMoi = { luc, loi, cau: `Lần làm mới cuối lỗi lúc ${gioVN(luc)}: ${loi.join(", ")}` };
    if (cu) ghiJ(P_RA, { ...cu, loiLamMoi });
    log(`đối chiếu Sales: không làm mới (${loi.join(", ")}), ${cu ? "giữ số lần trước" : "chưa có bản cũ"}`);
    return cu ? { ...cu, loiLamMoi } : null;
  }
  const cac = [];
  let traNot = [];
  if (nguon.includes("sheet")) cac.push(nguonSheet());
  if (nguon.includes("phieu")) { const p = nguonPhieu(await import("./phieu-chot.mjs")); cac.push(p); traNot = p.traNot; }
  const { don, tu } = gopDon(...cac);
  const ra = { v: DANG_TEP, luc: new Date().toISOString(), nguon, ...tinhDoiChieu({ don, tu, hoSo: nguonHoSo(), thieuMa: nguonThieuMa(), traNot, taiLieu: nguonTaiLieu() }) };
  ghiJ(P_RA, ra);
  const L = ra.dem.lech, C = ra.dem.canXem;
  log(`đối chiếu Sales: ${ra.dem.don} đơn, khớp ${ra.dem.khop} · lệch L1 ${L.L1}, L2 ${L.L2}, L3 ${L.L3}, L4 ${L.L4}, L6 ${L.L6} · cần xem L3b ${C.L3b}, K90 ${C.K90}`);
  return ra;
}

/** Máy chủ gọi một lần lúc khởi động: 5 phút sau rồi 30 phút một lần, 07:00–22:30 (sheet tải sau 07:00; thieu-ma 30 phút một lần). */
export function batDoiChieu(log = () => {}) {
  const lan = async () => {
    const g = new Date(Date.now() + 7 * 3600e3), h = g.getUTCHours() + g.getUTCMinutes() / 60;
    if (h < 7 || h > 22.5) return;
    try { await chayDoiChieu({ log }); } catch (e) { log("đối chiếu Sales: lỗi " + String(e.message || e).slice(0, 80)); }
  };
  setTimeout(lan, 5 * 60e3).unref?.(); setInterval(lan, 30 * 60e3).unref?.();
}
