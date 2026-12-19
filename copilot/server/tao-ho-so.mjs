// 13/12/2026 thầy chốt: dẹp bước "Gửi tài liệu", đổi thành TẠO HỒ SƠ một bấm trong tiện ích (chỉ khoá online NLCB).
// Một lần bấm ra 3 nơi:
//   1. Hồ sơ học viên: ghi thẳng vào app Hồ sơ (MySQL, localhost:3000) qua API có sẵn /api/enrollments (app tự kiểm, tự cấp mã khoá).
//      Rồi máy tự ghi dòng mã khoá vào ghi chú Pancake (ghi-chu-pancake.mjs).
//   2. Web Sales (bên chị Cải): MÔ PHỎNG — lưu đơn đủ cột như sheet Sales vào data-private/tao-ho-so/don-sales.jsonl, xuất CSV mở bằng Excel.
//   3. Nền tảng video (IT dựng, chưa nối): MÔ PHỎNG — tài khoản gắn đúng Gmail + mã học viên của hồ sơ, mở theo ngày học.
// Tin cho khách: giai đoạn thử CHỈ điền sẵn (tiện ích làm), máy không gửi. Khách chưa hẹn ngày: không gửi gì.
// Bắt buộc: Gmail, gói, thành tiền, ngân hàng nhận. Không log token, không log khoá.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";
import { luatGoi } from "../lib/luat-goi.mjs";
import { ghiChuPancake } from "./ghi-chu-pancake.mjs";
import { chuanGhiChu, ghiChuChuoi } from "./ghi-chu-don.mjs";

const D = new URL("../data-private/tao-ho-so/", import.meta.url);
const P = (f) => fileURLToPath(new URL(f, D));
const P_KHOA = fileURLToPath(new URL("../data-private/tro-ly/khoa-ho-so-app.txt", import.meta.url));
const APP = () => (globalThis.__HO_SO_APP || env.HO_SO_APP_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const goiFetch = (...a) => (globalThis.__APP_FETCH || fetch)(...a); // bài kiểm thay bằng app giả
const GMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const homNayIso = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const dmy = (iso) => (iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) : "");
// Ngân hàng nhận: danh sách để ở data-private (có tên chủ tài khoản), không để trong mã.
const NH_MAC_DINH = ["ACB KIM LAN MUSIC", "KHÁC"];
// 13/12 thầy: bỏ ô "Trả bằng". Ngân hàng nhận là TIỀN MẶT … thì là tiền mặt, còn lại là chuyển khoản. "KHÁC" thì phải điền tay.
const laKhac = (nh) => /^KHÁC$/i.test(String(nh || "").trim());
const nganHangThat = (d) => (laKhac(d.nganHang) ? String(d.nganHangKhac || "").trim() : String(d.nganHang || "").trim());
const ptgdTu = (nh) => (/tiền mặt|tien mat/i.test(nh) ? "Tiền mặt" : "Chuyển khoản");
// Giáo trình đang dùng (thầy 13/12: "Từ bài" phải đúng bài, đúng tên theo giáo trình). Bản 8 còn NHÁP nên chưa dùng.
const F_GT = fileURLToPath(new URL("../data/giao-trinh/nlcb-7.json", import.meta.url));
export function baiHoc() {
  try { const j = JSON.parse(fs.readFileSync(F_GT, "utf8")); return Object.entries(j.bai_hoc || {}).map(([so, b]) => ({ so: Number(so), ten: String(b.ten || "") })).filter((b) => b.so > 0).sort((a, b) => a.so - b.so); }
  catch { return []; }
}

function docJ(f, mac) { try { return JSON.parse(fs.readFileSync(P(f), "utf8")); } catch { return mac; } }
function ghiJ(f, o) { fs.mkdirSync(D, { recursive: true }); fs.writeFileSync(P(f) + ".tam", JSON.stringify(o, null, 1)); fs.renameSync(P(f) + ".tam", P(f)); }
function themDong(f, o) { fs.mkdirSync(D, { recursive: true }); fs.appendFileSync(P(f), JSON.stringify(o) + "\n"); }
function docDong(f) { try { return fs.readFileSync(P(f), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } }

// ---------------------------------------------------------------- nói chuyện với app Hồ sơ
const phienApp = new Map(); // staffId → { token, het }
async function tokenApp(ai) {
  const c = phienApp.get(ai.id); if (c && c.het > Date.now()) return c.token;
  let khoa = ""; try { khoa = fs.readFileSync(P_KHOA, "utf8").trim(); } catch {}
  if (!khoa) throw new Error("Máy chủ Trợ lý chưa có khoá nối app Hồ sơ");
  const r = await goiFetch(APP() + "/api/auth/tro-ly", { method: "POST", headers: { "content-type": "application/json", "x-tro-ly-khoa": khoa }, body: JSON.stringify({ staffId: ai.id }), signal: AbortSignal.timeout(15e3) })
    .catch(() => null);
  if (!r) throw new Error("App Hồ sơ chưa chạy (localhost:3000)");
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.token) throw new Error(b.detail || "App Hồ sơ không cho đăng nhập");
  phienApp.set(ai.id, { token: b.token, het: Date.now() + 100 * 60e3 }); // app cấp 2 giờ, xin lại trước khi hết
  return b.token;
}
async function app(ai, path, body) {
  for (let lan = 0; lan < 2; lan++) {
    const tk = await tokenApp(ai);
    const r = await goiFetch(APP() + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", authorization: "Bearer " + tk }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20e3) })
      .catch(() => null);
    if (!r) throw new Error("App Hồ sơ chưa chạy (localhost:3000)");
    if (r.status === 401 && lan === 0) { phienApp.delete(ai.id); continue; } // phiên app hết ⇒ xin lại một lần
    const b = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, b };
  }
}

// ---------------------------------------------------------------- dữ liệu vào
// b.hs: { loai: "moi"|"gh", gmail, goi, sd (iso hoặc ""), fb, ten, sdt, khoa, previousId, xung (chữ Sales đã chọn / gõ; trống = không đụng ô xưng hô) }
// b.don: { thanhTien, nganHang, ptgd, ngayGd, sach, tienSach, diaChi, khuVuc, ghiChu, ghiChuDong, gioiTinh, nguon }
// 19/12 câu 28: ghi chú đơn nhiều dòng có loại (khung bản cũ gửi một chuỗi ghiChu).
const dongGhiChu = (d) => chuanGhiChu(d?.ghiChuDong, d?.ghiChu);
const hanMacDinh = (luc) => { const t = Date.parse(luc || "") || Date.now(); const ngay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(t));
  let n = 30; try { n = Number(JSON.parse(fs.readFileSync(new URL("../data-private/tao-ho-so/tra-not-cai-dat.json", import.meta.url), "utf8")).hanNgay) || 30; } catch {}
  return new Date(Date.parse(ngay + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10); };
function hoSoVao(b) {
  const h = b?.hs || {}, d = b?.don || {};
  // 19/12 câu 28 (dạng chốt với SXD WEB): địa chỉ, khu vực, ghi chú đơn đi kèm hồ sơ, cả đơn mới lẫn gia hạn; trống thì không gửi trường đó.
  const diaChi = String(d.diaChi || "").replace(/\s+/g, " ").trim().slice(0, 400), khuVuc = String(d.khuVuc || "").trim().slice(0, 20), ghiChu = dongGhiChu(d);
  // 19/12 trả nốt (mục 10 gửi SXD WEB): khách trả một phần ⇒ khoá mang đã trả / còn lại / hạn trả nốt. Chỉ lấy từ phiếu trên máy chủ (server.mjs gán).
  // Hạn trống trên phiếu = ngày chốt + số ngày Quản lý cài. Web bản cũ bỏ qua trường lạ.
  const traNot = d.thanhToan === "mot-phan" && Number(d.conLai) > 0
    ? { daTra: Number(d.daTra) || 0, conLai: Number(d.conLai), hanTraNot: d.hanTraNot || hanMacDinh(d.luc) } : {};
  // Uỷ ban lượt 36 VƯỚNG 2: dòng ghi chú Thanh toán máy viết đi theo hạn đang có hiệu lực (đã "Đổi hạn" thì ngày mới), không lệch với khoá
  if (traNot.hanTraNot) for (const g of ghiChu) g.noiDung = g.noiDung.replace(/^((?:Cọc|Trả trước) [\d.]+đ, còn [\d.]+đ), hạn \d\d\/\d\d$/, `$1, hạn ${traNot.hanTraNot.slice(8, 10)}/${traNot.hanTraNot.slice(5, 7)}`);
  return {
    ...(diaChi ? { diaChi } : {}), ...(khuVuc ? { khuVuc } : {}), ...(ghiChu.length ? { ghiChu } : {}), ...traNot,
    regType: h.loai === "gh" ? "renewal" : "first", previousId: h.loai === "gh" ? Number(h.previousId) || null : null,
    fb: String(h.fb || "").trim(), gmail: String(h.gmail || "").trim().toLowerCase(), fullName: String(h.ten || "").trim(), phone: String(h.sdt || "").trim(),
    goi: String(h.goi || ""), course: h.khoa || null, studyPath: "", rd: homNayIso(), sd: h.loai === "gh" ? null : (h.sd || null),
    salutation: String(h.xung || "").replace(/\s+/g, " ").trim() || null, // 13/12: lưu vào ô xưng hô có sẵn của web Hồ sơ, theo người
    mon: Number.isInteger(Number(h.mon)) && Number(h.mon) > 0 ? Number(h.mon) : null, // 15/12: món trong bảng Sản phẩm & giá (goi = gói món đó tính ngày theo)
  };
}
function thieuBatBuoc(b) {
  const h = b?.hs || {}, d = b?.don || {}, l = [];
  if (!GMAIL.test(String(h.gmail || "").trim())) l.push("Gmail");
  if (!h.goi) l.push("gói");
  if (!(Number(d.thanhTien) > 0)) l.push("thành tiền");
  if (!String(d.nganHang || "").trim()) l.push("ngân hàng nhận");
  else if (laKhac(d.nganHang) && !String(d.nganHangKhac || "").trim()) l.push("nơi nhận tiền (mục KHÁC phải điền tay)");
  return l;
}

/** Danh mục cho khung: ngân hàng nhận, bài học, sách, giá, combo. */
// 14/12 thầy: giá, sách, combo KHÔNG viết cứng trong mã. Quản lý sửa trên web Hồ sơ (tab Sản phẩm & giá, backend/app/ho_so/san_pham.py).
// Mỗi lần khung mở phiếu, máy hỏi app Hồ sơ. KHÔNG giữ bản cũ: không đọc được bảng giá thì coBangGia = false, không có giá nào,
// khung báo rõ và Sales gõ tay. Gói không có trong luật gói thì bỏ.
// 15/12: đọc lại mỗi lần dùng (luatGoi), mã gói mới Quản lý vừa thêm được nhận ngay, không chờ khởi động lại máy chủ.
export const GOI_BAN = () => Object.keys(luatGoi().goi);
export function danhMuc(sp = null) {
  const nh = docJ("ngan-hang.json", null);
  const gia = (ds, ten) => Object.fromEntries(ds.map((x) => [x[ten], x.gia ?? null]));
  const goiBan = GOI_BAN(); // luật gói lúc này (mã gói mới nhận ngay)
  return { nganHang: Array.isArray(nh) && nh.length ? nh : NH_MAC_DINH, baiHoc: baiHoc(), coBangGia: !!sp, sach: (sp?.sach || []).map((x) => x.ten),
    gia: { goi: sp ? gia(sp.goi.filter((x) => goiBan.includes(x.ma)), "ma") : Object.fromEntries(goiBan.map((g) => [g, null])), sach: gia(sp?.sach || [], "ten") },
    combo: (sp?.combo || []).filter((x) => goiBan.includes(x.goi)),
    // 15/12 thầy: "module tạo hồ sơ giờ đây chỉ còn cho phép Tự học - Sửa bài - Đồng hành". Món = { id, ten, gia, goi, tagDH }; goi null = Quản lý
    // chưa chọn cách tính ngày ⇒ khung hiện mờ. Gói cũ Quản lý cho nghỉ hưu thì biến khỏi gia.goi. goiMoi = mã gói hồ sơ mới được ghi.
    mon: (sp?.mon || []).map((x) => ({ id: x.id, ten: x.ten, gia: x.gia ?? null, goi: goiBan.includes(x.goi) ? x.goi : null, tagDH: x.tagDH === true })),
    goiMoi: Array.isArray(sp?.goiMoi) ? sp.goiMoi : null };
}
export async function layDanhMuc(ai) {
  const r = await app(ai, "/api/san-pham/dang-ban").catch(() => null);
  return danhMuc(r?.ok && Array.isArray(r.b?.goi) && Array.isArray(r.b?.sach) ? r.b : null);
}

/** Bước xem lại: app kiểm hồ sơ (lỗi, cảnh báo, mã sẽ cấp, dòng ghi chú) + tìm hồ sơ cũ theo hội thoại / Gmail. Không ghi gì. */
export async function kiem(b, ai) {
  try {
    const tim = await app(ai, "/api/pancake/find", { conv: String(b?.conv || ""), ma: b?.ma || [], gmail: b?.gmailTin || [] });
    const cu = tim.ok ? (tim.b.rows || []) : [];
    const k = await app(ai, "/api/enrollments/check", hoSoVao(b));
    if (!k.ok) return { loi: k.b?.detail?.message || k.b?.detail || "App Hồ sơ báo lỗi khi kiểm" };
    return { cu: cu.slice(0, 5).map((r) => ({ id: r.id, ma: r.code, goi: r.goi, gmail: r.gmail, trangThai: r.status || "", khoa: r.course || "", het: r.end || "" })), // app xếp khoá hết hạn muộn nhất trước
      xungHo: k.b.salutation || "", // xưng hô đã lưu của người này (gia hạn / Gmail cũ)
      // 15/12: chưa chọn khoá ⇒ khung đã nhắc "Chưa chọn khoá" khi bấm; không hiện thêm lỗi gói của app trước đó
      loi: Object.entries(k.b.errors || {}).filter(([o]) => o !== "goi" || b?.hs?.goi).map(([, v]) => v), canhBao: (k.b.warnings || []).map((w) => w.text), ma: k.b.code, xem: k.b.preview || null, thieu: thieuBatBuoc(b) };
  } catch (e) { return { loi: [e.message] }; }
}

/** Bấm "Tạo hồ sơ": ghi app Hồ sơ → ghi chú Pancake → đơn Sales (mô phỏng) → tài khoản nền tảng (mô phỏng). */
export async function tao(b, ai, log = () => {}) {
  const conv = String(b?.conv || "");
  const thieu = thieuBatBuoc(b);
  if (thieu.length) return { loi: "Còn thiếu: " + thieu.join(", ") };
  const hs = hoSoVao(b), d = b?.don || {};
  // Bấm 2 lần (mạng chậm, bấm lại) ⇒ không tạo hồ sơ thứ hai cùng hội thoại + Gmail.
  // 13/12 17:20 sửa: chỉ chặn trong 10 phút. Trước đây chặn cả ngày ⇒ hồ sơ đã bị xoá trên web mà bấm lại vẫn báo "đã tạo", không tạo mới.
  // Quá 10 phút thì để app Hồ sơ tự kiểm trùng (cảnh báo "hồ sơ đã có", người phải đồng ý).
  // 14/12 soát nghiệm thu: (a) kể cả loại + hồ sơ cũ, vì tạo mới xong mà gia hạn ngay trong 10 phút thì trước đây máy trả lại mã cũ, không tạo gia hạn;
  // (b) hỏi app mã đó còn không: hồ sơ vừa bị xoá thì tạo lại bình thường. App không trả lời được ⇒ vẫn chặn cho an toàn.
  const khoaTrung = `${conv}|${hs.gmail}|${hs.rd}|${hs.regType}|${hs.previousId || ""}`;
  const cu = docDong("nhat-ky.jsonl").filter((x) => x.khoaTrung === khoaTrung && x.ma && Date.now() - Date.parse(x.luc) < 10 * 60e3).pop();
  if (cu) {
    const t = await app(ai, "/api/pancake/find", { conv: "", ma: [cu.ma], gmail: [] }).catch(() => null);
    if (!t?.ok || (t.b.rows || []).some((r) => r.code === cu.ma)) return { ...cu.ketQua, daCo: true };
  }
  const k = await app(ai, "/api/enrollments/check", hs).catch((e) => ({ ok: false, b: { detail: e.message } }));
  if (!k.ok) return { loi: k.b?.detail?.message || k.b?.detail || "App Hồ sơ báo lỗi khi kiểm" };
  if (Object.keys(k.b.errors || {}).length) return { loi: Object.values(k.b.errors).join(" ") };
  const cb = (k.b.warnings || []).map((w) => w.text);
  if (cb.length && !b?.dongYCanhBao) return { canhBao: cb, canDongY: true };
  // 15/12 thầy: "Sales chọn món đó thì máy gắn tag" ⇒ khoá Đồng hành = món mang cờ Đồng hành trong bảng (không theo tên, không nhận từ khung).
  // Không đọc được bảng ⇒ null: bước gắn tag báo Sales xem lại, không tự gắn.
  // Không có món (khung lúc chưa đọc được bảng giá) mà gói thuộc dòng mới ⇒ xét các món bán gói đó: toàn Đồng hành = có, lẫn = chưa rõ.
  const dongHanh = hs.mon || luatGoi().goi[hs.goi]?.dong === "moi"
    ? await app(ai, "/api/san-pham/dang-ban").then((r) => {
        if (!r.ok || !Array.isArray(r.b?.mon)) return null;
        if (hs.mon) return r.b.mon.some((x) => x.id === hs.mon && x.tagDH === true);
        const cung = r.b.mon.filter((x) => x.goi === hs.goi);
        return cung.length && cung.every((x) => x.tagDH === true) ? true : cung.some((x) => x.tagDH === true) ? null : false;
      }).catch(() => null)
    : false;
  const t = await app(ai, "/api/enrollments", hs).catch((e) => ({ ok: false, b: { detail: e.message } }));
  if (!t.ok) return { loi: t.b?.detail?.message || t.b?.detail || "App Hồ sơ không lưu được" };
  const { code: ma, studentId } = t.b;
  const ketQua = { ma, studentId, hoSo: { ok: true, ma }, het: k.b.preview?.endText || "" };
  log(`tạo hồ sơ: ${ai.ten} tạo ${ma} (${hs.regType === "renewal" ? "gia hạn" : "mới"}, ${hs.goi})`);

  // 1b. Ghi chú Pancake (chỉ mã khoá). Lỗi thì tiện ích điền sẵn như cũ.
  // 13/12 tối thầy: ghi chú chỉ còn đúng mã khoá.
  ketQua.ghiChu = ma ? await ghiChuPancake({ conv, dong: ma }, ai, log) : { loi: "App không trả mã khoá" };
  ketQua.dongGhiChu = ma || "";

  // 2. Đơn web Sales (mô phỏng): đủ cột như sheet Sales tab "ONLINE quý".
  const ngay = homNayIso(), sach = !!(d.sach && d.sach !== "Không");
  const don = {
    moPhong: "MÔ PHỎNG — chưa nối web Sales thật", maDon: "MP-" + ngay.replace(/-/g, "") + "-" + ma, ngay: dmy(ngay), nguoiChot: String(d.nguoiChot || ai.ten), tinhTrang: sach ? "Chưa lên đơn" : "Không GH",
    ten: hs.fb, phanLoai: hs.regType === "renewal" ? "gia hạn" : "mới", sdt: hs.phone, diaChi: String(d.diaChi || ""), gmail: hs.gmail,
    ghiChu: ghiChuChuoi(dongGhiChu(d)), ghiChuDong: dongGhiChu(d), thoiLuong: hs.goi, khoaHoc: "NLCB", comboSach: sach ? String(d.sach) : "", tienSach: Number(d.tienSach) || 0,
    thanhTien: Number(d.thanhTien), ptgd: ptgdTu(nganHangThat(d)), nganHang: nganHangThat(d), ngayGd: dmy(d.ngayGd || ngay), tinhTrangGd: "Chờ đối soát",
    nguon: d.nguon || "Page lớn", gioiTinh: d.gioiTinh || "", khuVuc: d.khuVuc || "", maKhoa: ma, conv, luc: new Date().toISOString(),
  };
  themDong("don-sales.jsonl", don);
  ketQua.donSales = { ok: true, maDon: don.maDon, moPhong: true };

  // 3. Tài khoản nền tảng (mô phỏng): khoá theo Gmail của hồ sơ + mã học viên app. Đăng nhập bằng Gmail, không mật khẩu.
  const nt = docJ("nen-tang.json", { tk: {} });
  nt.moPhong = "MÔ PHỎNG — chưa nối nền tảng thật";
  const tk = nt.tk[hs.gmail] || { gmail: hs.gmail, studentId, taoLuc: new Date().toISOString(), taoBoi: ai.ten, khoa: [] };
  if (tk.studentId !== studentId) tk.canhBao = `Gmail này đang gắn mã học viên ${tk.studentId}, hồ sơ mới là ${studentId}`;
  const xem = k.b.preview || {};
  tk.khoa.push({ ma, tu: hs.sd || null, den: xem.endText || null, chuaKichHoat: !hs.sd, luc: new Date().toISOString() });
  nt.tk[hs.gmail] = tk; ghiJ("nen-tang.json", nt);
  ketQua.nenTang = { ok: true, moPhong: true, gmail: hs.gmail, studentId, moTu: hs.sd || null, chuaKichHoat: !hs.sd, canhBao: tk.canhBao || null };

  // 15/12: khoá Đồng hành ⇒ bước gắn tag thêm tag Đồng hành. Dấu chỉ ghi ở đây, không nhận lúc gắn tag.
  themDong("nhat-ky.jsonl", { luc: new Date().toISOString(), ai: ai.id, khoaTrung, ma, ketQua, ...(dongHanh !== false ? { dongHanh } : {}), ...(hs.mon ? { mon: hs.mon } : {}) });
  return ketQua;
}

/** Xuất đơn Sales mô phỏng ra CSV (Excel mở được, có dấu tiếng Việt). */
export function xuatCsv() {
  const COT = [["ngay", "Ngày"], ["nguoiChot", "Người chốt"], ["tinhTrang", "Tình trạng"], ["ten", "Tên"], ["phanLoai", "Phân loại"], ["sdt", "SĐT"], ["diaChi", "Địa chỉ"],
    ["gmail", "Địa chỉ GMAIL"], ["ghiChu", "Ghi Chú"], ["thoiLuong", "Thời lượng"], ["khoaHoc", "Khoá học"], ["comboSach", "Combo sách"], ["tienSach", "Tiền sách"],
    ["thanhTien", "Thành tiền"], ["ptgd", "Phân loại giao dịch"], ["nganHang", "Ngân hàng nhận"], ["ngayGd", "Ngày"], ["tinhTrangGd", "Tình trạng giao dịch"],
    ["nguon", "Nguồn"], ["gioiTinh", "Giới tính"], ["khuVuc", "Khu vực"], ["maKhoa", "Mã khoá"], ["maDon", "Mã đơn (mô phỏng)"]];
  const o = (v) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const ds = docDong("don-sales.jsonl");
  return { soDon: ds.length, csv: "﻿" + [COT.map((c) => c[1]).join(","), ...ds.map((x) => COT.map((c) => o(x[c[0]])).join(","))].join("\r\n") };
}
