// 04/12/2026 thầy: "vì sao phần CSKH lại yêu cầu mở web hồ sơ? Nó tạo thêm 1 action không cần thiết" ⇒ máy chủ tự tính "Việc hôm nay" của CSKH.
// Trước đây danh sách chỉ được tính trong trang web Hồ sơ (guiViecCSKH) rồi gửi sang Trợ lý; web không mở thì Trợ lý giữ danh sách cũ.
// Luật ở đây CHÉP ĐÚNG web Hồ sơ (demo/ho-so-hoc-vien-thu.html: viecNgay, den, xongV, dsViec, kieuTL, giaHanTu). Đổi luật bên nào thì đổi cả hai
// và chạy lại bài kiểm tests/viec-cskh.test.mjs. Chỉ đọc file trong data-private; không gọi Pancake, không AI, không gửi gì.
// Nguồn: the-hoc-vien.json (sheet Hồ sơ, xuất bởi demo/xuat-the-hv.py) · noi-pancake.json · xac-nhan-nhac.json (máy đọc Pancake) ·
//        nhac-tay.json (người bấm / Trợ lý thấy đã gửi) · phieu/ds.json · gia-han.json · don-sales.json.
import { theCoWeb } from "../lib/bao-luu-the.mjs"; // 14/12: bảo lưu nhập trên web cũng tính, không chờ sheet
import { kichHoatSauThe } from "../lib/dau-kich-hoat.mjs"; // 17/12: kích hoạt trong khung tính ngay, không chờ nạp sheet
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const D_HS = new URL("../data-private/ho-so-hoc-vien/", import.meta.url);
const P = (f) => fileURLToPath(new URL(f, D_HS));
const WEB = "http://127.0.0.1:8765"; // ảnh phiếu do web Hồ sơ phục vụ (nhan-ho-so.js chỉ nhận đường này)

const _bo = new Map(); // đọc lại file khi đổi
function docJ(f, mac) {
  const p = P(f);
  try { const t = fs.statSync(p).mtimeMs, c = _bo.get(p); if (c && c.t === t) return c.v; const v = JSON.parse(fs.readFileSync(p, "utf8")); _bo.set(p, { t, v }); return v; } catch { return mac; }
}

const DAY = 864e5;
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / DAY);
const dn = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
const D_ = (n) => new Date(n * DAY), f2 = (x) => String(x).padStart(2, "0");
const fmt = (n) => (n == null ? "—" : f2(D_(n).getUTCDate()) + "/" + f2(D_(n).getUTCMonth() + 1) + "/" + D_(n).getUTCFullYear());
// 15/12 thầy: chữ cho nhân viên đọc ghi dd/mm khi cùng năm nay, khác năm thì đủ dd/mm/yyyy. Câu gửi khách dùng fmt (đủ năm).
const fmtS = (n) => f2(D_(n).getUTCDate()) + "/" + f2(D_(n).getUTCMonth() + 1) + (D_(n).getUTCFullYear() === namNay ? "" : "/" + D_(n).getUTCFullYear());
let namNay = D_(ngayVN(Date.now())).getUTCFullYear(); // năm của ngày đang tính danh sách (viecCSKH đặt lại)
const tuIso = (s) => { if (!s) return null; const [y, m, d] = String(s).split("-").map(Number); return dn(y, m, d); };
const hoa = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const maGoc = (h) => h.ma.split(" ")[0];
const hanKH = (rd) => { const d = D_(rd), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1 + 6, yy = y + Math.floor((m - 1) / 12), mm = (m - 1) % 12 + 1, cuoi = new Date(Date.UTC(yy, mm, 0)).getUTCDate(); return dn(yy, mm, Math.min(d.getUTCDate(), cuoi)); };
const dauThang = (n) => { const d = D_(n); return dn(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); };
const gonGm = (g) => { g = String(g || "").replace(/\s/g, "").toLowerCase(); if (!g.includes("@")) return ""; let [u, d] = g.split("@"); if (d === "googlemail.com" || /^(gmai|gmal|gmial)/.test(d)) d = "gmail.com"; u = u.split("+")[0]; if (d === "gmail.com") u = u.replace(/\./g, ""); return u + "@" + d; };

import { xungHoSo, coDauHieuTre, mauGanNhat } from "../lib/xung-ho.mjs"; // 13/12: xưng hô lấy từ hồ sơ trước
import { laTuHoc } from "../lib/goi-tu-hoc.mjs"; // 20/12: khoá Tự học ⇒ Nhắc 1, 2 không điền câu, không phiếu
import { TUAN_GOI } from "../lib/luat-goi.mjs"; // 12/12: số tuần mỗi gói đọc từ file chung data/luat-goi.json
const KIEU = {
  l1: [{ k: "A", ten: "Có kết quả tập", sc: { em: "nhac1AT", "chị": "nhac1AG", con: "nhac1AK" } }, { k: "B", ten: "Không có clip trả bài", sc: { em: "nhac1BT", "chị": "nhac1BG", con: "nhac1BK" } }, { k: "C", ten: "Học từ kỳ thứ 2", sc: { "*": "nhac1C" } }],
  l2: [{ k: "A", ten: "Kèm bảng đánh giá, giảm 20%", sc: { "*": "nhac2A" } }, { k: "B", ten: "Không nhận được phản hồi", sc: { "*": "nhac2B" } }],
  bl: [{ k: "", ten: "", sc: { "*": "hhbl" } }] };
// Mẫu Pancake có chữ "em" (đọc từ PHIM của web 04/12) ⇒ Trợ lý đổi "em" theo cách xưng hô. Mẫu chị/con (…G, …K) không có.
const MAU_CO_EM = new Set(["nhac1AT", "nhac1BT", "nhac1C", "nhac2A", "nhac2B", "hhbl"]);
const GH_KHONG_SAU = 14, GH_QUAY_LAI = 30, DON_TRUOC = 14;
// 19/12 thầy chốt (câu 15) "Gập trong Còn tồn": việc quá 7 ngày chưa xong KHÔNG rơi khỏi Còn tồn nữa; khung gom vào nhóm "Quá 7 ngày" (qua: 1).
// Mốc: việc từ 12/12/2026 (ngày cũ nhất còn trong Còn tồn lúc thầy chốt) trở đi. Việc cũ hơn đã rơi từ trước, không kéo về.
export const MOC_TON = dn(2026, 12, 12), TON_GAN = 7;

// 11/12 thầy (hỏi CSKH): nhắc lần 1 mà học viên ĐÃ CÓ KHOÁ MỚI CHƯA KÍCH HOẠT ⇒ CSKH vẫn dùng /nhac1A… hoặc /nhac1B…,
// giữ đoạn đầu, xoá đoạn dưới, thay bằng câu riêng:
//   A · có trả bài trong 1–2 tháng gần nhất ⇒ hỏi lơi "thầy kích hoạt khoá mới cho em từ ngày <hết hạn cũ + 1> luôn nhen?"
//   B · không trả bài ⇒ hỏi vì sao chưa học, nhắc còn 1 khoá chưa kích hoạt, khuyên khoan kích hoạt khi chưa trả bài được.
// "Có trả bài" = tiến độ bài (tien-do.json, ngày GV sửa bài) có bài trong TRA_BAI_GAN ngày gần nhất.
const TRA_BAI_GAN = 60;
// Nhánh B: đoạn hỏi han do máy viết trước (server/hoi-han-het-han.mjs, trong lượt soạn trước của nhắc trả bài). Ở đây chỉ ĐỌC file.
export const P_HOI_HAN = fileURLToPath(new URL("../data-private/nhac-het-han/hoi-han.json", import.meta.url));
const P_DEM = fileURLToPath(new URL("../data-private/nhac-tra-bai/bo-dem.json", import.meta.url));
const XH = { chi: "chị", anh: "anh", con: "con", em: "em" };
let dem = { mt: 0, hoi: {} };
/** Tin mới nhất máy quét nhắc trả bài đã thấy ở hội thoại (bất kỳ bên nào) + cách xưng hô nó nhận ra. */
export function boDem(conv) {
  try { const mt = fs.statSync(P_DEM).mtimeMs; if (mt !== dem.mt) dem = { mt, hoi: JSON.parse(fs.readFileSync(P_DEM)).hoi || {} }; } catch {}
  const o = conv && dem.hoi[conv]; if (!o) return { moi: 0, xh: null };
  return { moi: Math.max(o.hv || 0, o.doc || 0, o.nh?.ms || 0, o.rieng?.ms || 0, ...(o.ev || []).map((e) => e.ms || 0)), xh: XH[o.xh] || null };
}
/** Đoạn máy đã viết cho việc "<mã>|l1@<ed>", còn dùng được: viết trong 3 ngày và hội thoại chưa có tin mới sau lúc viết. */
export function hoiHanCua(id, conv, T, xung = null) {
  let x = null; try { x = JSON.parse(fs.readFileSync(P_HOI_HAN)).ds?.[id] || null; } catch {}
  if (!x?.doan) return null;
  if (xung && x.xh !== xung) return null; // hồ sơ đã chốt chữ khác lúc viết ⇒ bỏ đoạn cũ, máy viết lại
  if (T - x.ngay > 3 || (conv && boDem(conv).moi > x.luc)) return null;
  return x;
}
const HAU_XUNG = { em: "T", "chị": "G", con: "K" };
function baiCuoi(h) {
  const td = docJ("tien-do.json", null), ds = td?.ma?.[h.ma] || td?.ma?.[maGoc(h)];
  if (!ds?.length) return null;
  return Math.max(...ds.map((b) => tuIso(b[1]) ?? -1));
}
// Hạn kích hoạt khoá mới: 6 tháng kể từ ngày hết hạn khoá cũ nếu đăng ký trước đó, còn không thì từ ngày đăng ký
// (đúng câu "quy định" CSKH vẫn gửi; quét tin CSKH 11/12: 10 tin tính từ hết hạn khoá cũ, 6 tin từ ngày đăng ký).
export const hanKichHoatMoi = (h, moi) => hanKH(Math.max(moi.rd, h.e));
// 19/12 thầy (câu 20): máy chủ động đổi nhân xưng theo hồ sơ. Hồ sơ có xưng hô ⇒ không dùng mẫu viết cho trẻ em (…K, có chữ "mẹ"),
// dùng mẫu …T rồi đổi chữ "em". Mẫu …K chỉ còn dùng khi hồ sơ trống mà hội thoại xưng "con" (như CSKH vẫn chọn).
// 19/12 thầy: mẫu viết cho trẻ em (…AK, …BK có chữ "mẹ") chỉ dùng khi xưng "con" VÀ có dấu hiệu chắc là trẻ em (lib/xung-ho.mjs coDauHieuTre:
// CSKH đã gửi câu dãy te, bấm "Trẻ em" ở thẻ, ghi chú "te"/"PH"), kể cả khi hồ sơ ghi "con". Không có dấu hiệu ⇒ mẫu thường, đổi chữ thành "con".
const mauTreEm = (x, tre) => x === "con" && !!tre;
const P_THANG = fileURLToPath(new URL("../data-private/nhac-tra-bai/thang.json", import.meta.url));
const P_TT_NHAC = fileURLToPath(new URL("../data-private/nhac-tra-bai/trang-thai.json", import.meta.url));
let treDoc = { mt: "", th: {}, day: {}, nhac: {} };
/** Hội thoại (Page lớn) có dấu hiệu trẻ em không: đọc bộ đệm máy quét, thang lịch sử, dãy CSKH bấm. Chỉ đọc file. */
export function treEm(conv) {
  if (!conv) return false;
  try {
    const mt = [P_THANG, P_TT_NHAC].map((p) => { try { return fs.statSync(p).mtimeMs; } catch { return 0; } }).join("|");
    if (mt !== treDoc.mt) { const doc = (p, d) => { try { return JSON.parse(fs.readFileSync(p)); } catch { return d; } }; const tt = doc(P_TT_NHAC, {}); treDoc = { mt, th: doc(P_THANG, {}), day: tt.day || {}, nhac: tt.nhac || {} }; }
  } catch {}
  boDem(conv); const o = dem.hoi[conv] || null;
  const th = treDoc.th[conv] || {};
  return coDauHieuTre({ tay: treDoc.day[conv], mau: mauGanNhat(o, th, treDoc.nhac[conv]), o, th }); // cùng dãy thẻ nhắc trả bài đang dùng
}
export function kieuCoKhoaMoi(h, moi, x, T, cuoi, hoiHan, treConv = false) { // treConv: hội thoại có dấu hiệu trẻ em (treEm)
  const X = hoa(x), tre = x !== "con" || mauTreEm(x, treConv), hau = (tre && HAU_XUNG[x]) || "T", xung = hau === "T" && x !== "em" ? x : undefined; // mẫu …T viết "em": xưng khác thì đổi
  const doanA = `Thầy kích hoạt khoá mới cho ${x} từ ngày ${fmt(h.e + 1)} luôn nhen?`;
  const doanB = (hoiHan || `Dạo này ${x} đang bận việc gì, hay tập tới chỗ nào bị vướng mà chưa gửi bài cho thầy được nè? ${X} kể thầy nghe với nha.`) + "\n\n" +
    `${X} vẫn còn 1 khoá chưa kích hoạt (hạn kích hoạt tới ${fmt(hanKichHoatMoi(h, moi))}). Nếu thời gian tới mình chưa sắp xếp tập và trả bài đều được thì ${x} khoan kích hoạt vội nha, để dành tới lúc sẵn sàng rồi nhắn thầy kích hoạt cũng chưa muộn.`;
  const b = (k, doan) => ({ sc: "nhac1" + k + hau, doan, ...(xung ? { xung } : {}) });
  const ds = [{ k: "A", ten: "Có trả bài · mời kích hoạt khoá mới", buoc: [b("A", doanA)] }, { k: "B", ten: "Không trả bài · còn khoá chưa kích hoạt" + (hoiHan ? " · máy viết riêng" : ""), buoc: [b("B", doanB)] }];
  ds.kmd = cuoi != null && cuoi >= T - TRA_BAI_GAN ? "A" : "B";
  return ds;
}

// 19/12 thầy duyệt (câu 13): Nhắc lần 2 cho người còn khoá mới CHƯA kích hoạt, hoặc Sales đã chốt mà chưa có hồ sơ ⇒ ba đoạn
// CSKH thật đã gửi (data-private/nhac-het-han/cau-that-khi-da-co-khoa-moi-14-12.md, 6/6 ca cùng ý). Máy chỉ thay xưng hô, số tuần, ngày.
// Hạn kích hoạt 6 tháng mọi khoá, kể cả 48 tuần (câu 14).
export function kieuNhac2KhoaMoi(h, moi, x) {
  const tuan = TUAN_GOI[moi.goi], tu = Math.max(moi.rd, h.e), han = hanKichHoatMoi(h, moi);
  const p1 = `Hi ${x}! Hôm nay là ngày hết hạn khoá học của mình, mình vẫn còn 1 khóa ${tuan ? tuan + " tuần " : ""}chưa kích hoạt nhen`;
  const p2 = `À mà mình lưu ý giúp thầy: trong vòng 6 tháng kể từ ${tu === h.e ? "ngày hết hạn khóa cũ" : "ngày đăng ký khóa mới"} (${fmt(tu)}) tức là đến ${fmt(han)} nếu mình chưa sắp xếp kích hoạt khóa thì khóa học này sẽ bị hệ thống hủy bỏ theo quy định nha. Và khi kích hoạt lại (trước ngày ${fmtS(han)}) thì quyền lợi của khóa và thời hạn đăng ký vẫn giữ nguyên ${x} nè. Mình đừng lo lắng nhé!!`;
  const ds = [{ k: "", ten: "Còn khoá chưa kích hoạt", buoc: [{ t: p1 }, { t: p2 }, { t: "Nào mình học lại mình ới thầy nhe" }] }];
  ds.kmd = "";
  return ds;
}

// 19/12 thầy (câu 17): "Nhắc học" bỏ các tin Sales đã gửi lúc tạo hồ sơ (nút Tạo hồ sơ, nhật ký data-private/tao-ho-so/gui-tin.jsonl).
// Mảnh tin (gtl2a, gtl4b…) tính cho tin gốc, nhưng phải ĐỦ mảnh (BÍ THƯ 19/12, Uỷ ban lượt 30 câu 17). Lượt gửi dừng giữa chừng:
// tin cuối trong danh sách đã đi có thể chưa đủ mảnh ⇒ vẫn điền lại tin đó.
// Tên mảnh theo tiện ích (templates.js): phần chữ thứ i là gốc + chữ cái thứ i; cả bộ ảnh là một tin mang đúng tên gốc, đứng ở chỗ
// phần có ảnh (gtl2 = gtl2a, ảnh, gtl2c, gtl2d; gtl4 = ảnh, gtl4b). Tiện ích bỏ tin ảnh khi máy chủ thiếu ảnh, nên "xong" chưa chắc đủ.
// Luật: các chữ cái phải liền nhau từ "a"; có tin ảnh thì được đúng một chỗ trống (chỗ của ảnh).
// Giới hạn: thiếu mảnh ở CUỐI (vd. ảnh là phần cuối mà bị bỏ) thì nhật ký không đủ để biết.
export function duManh(tenMa) {
  const goc = new Map();
  for (const x of tenMa) {
    const m = /^(gtl\d+)([a-z]?)$/.exec(String(x)); if (!m) continue;
    const g = goc.get(m[1]) || { anh: false, chu: new Set() };
    if (m[2]) g.chu.add(m[2]); else g.anh = true;
    goc.set(m[1], g);
  }
  const du = [];
  for (const [ten, g] of goc) {
    const maxI = Math.max(-1, ...[...g.chu].map((c) => c.charCodeAt(0) - 97));
    const thieu = maxI + 1 - g.chu.size;
    if (g.chu.size ? thieu === 0 || (g.anh && thieu === 1) : g.anh) du.push(ten);
  }
  return du;
}
const P_GUI_TIN = fileURLToPath(new URL("../data-private/tao-ho-so/gui-tin.jsonl", import.meta.url));
let _gt = { mt: -1, theoMa: new Map() };
export function tinSalesDaGui(ma) {
  let mt = 0; try { mt = fs.statSync(P_GUI_TIN).mtimeMs; } catch {}
  if (mt !== _gt.mt) {
    const theoMa = new Map();
    if (mt) for (const l of fs.readFileSync(P_GUI_TIN, "utf8").split("\n")) {
      let o; try { o = JSON.parse(l); } catch { continue; }
      if (!o?.ma || !Array.isArray(o.da) || !(o.xong || o.loi)) continue;
      const ten = o.da.map((x) => String(x?.ma ?? x)), cuoi = /^(gtl\d+)/.exec(ten.at(-1) || "")?.[1];
      const goc = duManh(ten).filter((g) => !(o.loi && g === cuoi)); // dừng vì lỗi: tin cuối có thể thiếu mảnh
      const s = theoMa.get(o.ma) || new Set(); goc.forEach((m) => s.add(m)); theoMa.set(o.ma, s);
    }
    _gt = { mt, theoMa };
  }
  return _gt.theoMa.get(ma) || new Set();
}

const loaiTin = (v) => (v.key === "hoc" ? "hoc" : v.key.slice(0, 2));
// 14–15/12 thầy: trả bài kém ⇒ Nhắc 1 chọn sẵn câu B (/nhac1B…, không nhận được clip), Nhắc 2 không có phiếu nên chọn sẵn câu B (/nhac2B), đúng như CSKH vẫn gửi. Người vẫn đổi được.
const kemCua = (v, p) => (loaiTin(v) === "l1" ? p?.kem1?.ed === v.h.e && p.kem1.kem : loaiTin(v) === "l2" && p?.kem);
const kieuMacDinh = (v, p) => (kemCua(v, p) ? "B" : loaiTin(v) === "l1" && v.h.loai === "Gia hạn" ? "C" : KIEU[loaiTin(v)][0].k);

/** Dựng danh sách hồ sơ như web (napThat + phần "sheet cũ không ghi ngày nhắc"). */
function dungHV(T) {
  const goc = docJ("the-hoc-vien.json", null);
  if (!goc?.the) return null;
  const th = { ...goc, the: theCoWeb(goc.the) };
  const TS = th.ngay, noi = docJ("noi-pancake.json", {}), HV = [];
  // 17/12: khoá vừa kích hoạt trong khung Trợ lý (web đã lưu, thẻ chưa dựng lại) ⇒ coi như đã có ngày bắt đầu, như web đang thấy.
  let theLuc = 0; try { theLuc = fs.statSync(P("the-hoc-vien.json")).mtimeMs; } catch {}
  const vuaKH = kichHoatSauThe(theLuc);
  for (const [ma, x] of Object.entries(th.the)) {
    const bl = (x.blg || x.bl || []).map(([s, e]) => ({ s, e }));
    const kh = x.sd == null ? vuaKH[ma] : null, sd = kh ? tuIso(kh.sd) : x.sd, ed = kh && x.ed == null && kh.het ? tuIso(kh.het) : x.ed;
    const h = { ma, fb: x.fb || "(chưa có tên FB)", tpk: x.tpk || "", gmail: x.gm || "", goi: x.goi, loai: x.loai || "Không rõ", rd: x.rd ?? x.sd ?? T, sd, e: ed, bl, nhac: {}, tay: {}, n: noi[ma] || null };
    if (h.sd != null && h.sd < TS) h.nhac.hoc = -1;
    bl.forEach((b, i) => { if (b.e < TS) h.nhac["bl" + i] = -1; });
    if (h.e != null) {
      // sheet cũ không ghi ngày nhắc ⇒ việc trước mốc coi như đã xong (trước 19/12: trước TS - 7; nay trước MOC_TON, câu 15)
      const cu = Math.min(TS - 7, MOC_TON);
      if (x.n1 != null) h.nhac["l1@" + h.e] = x.n1; else if (h.e - 7 < cu) h.nhac["l1@" + h.e] = -1;
      if (x.n2 != null) h.nhac["l2@" + h.e] = x.n2; else if (h.e < cu) h.nhac["l2@" + h.e] = -1;
    }
    HV.push(h);
  }
  return { HV, th };
}

function viecNgay(h, D, gh) {
  const out = [];
  if (h.sd == null && h.rd != null) { const hk = hanKH(h.tuKH ?? h.rd); if (dauThang(hk) === D) out.push({ key: "kh@" + hk, nhom: "kh", hk, txt: `Nhắc kích hoạt: hạn ${fmt(hk)} (6 tháng từ ${h.tuKH > h.rd ? "ngày hết hạn khoá cũ " + fmtS(h.tuKH) : "ngày đăng ký " + fmtS(h.rd)})` }); }
  if (h.sd === D && h.sd - h.rd >= 3) out.push({ key: "hoc", nhom: "hoc", txt: "Bắt đầu học" });
  const e = h.e;
  if (e != null) {
    const g = e - 7 === D || e === D ? gh(h) : "";
    if (e - 7 === D) out.push({ key: "l1@" + e, nhom: "khoa", txt: "Nhắc lần 1: còn 7 ngày, hết hạn " + fmtS(e) + g });
    if (e === D) out.push({ key: "l2@" + e, nhom: "khoa", txt: "Nhắc lần 2: hết hạn hôm nay" + g });
  }
  h.bl.forEach((b, i) => { if (b.e === D) out.push({ key: "bl" + i, nhom: "bl", txt: "Hết bảo lưu đợt " + (i + 1) + ", mời học lại" }); });
  return out;
}

/** Chỉ phần "Đã gia hạn" của giaHanTu (web): dòng việc Nhắc 1/2 ghi thêm " · đã gia hạn: <lý do>". */
function lamGiaHan(HV, th, T) {
  const cha = new Map(), goc = (k) => { while (cha.has(k)) k = cha.get(k); return k; };
  const kNg0 = (h) => (h.gmail || "").trim().toLowerCase() || "#" + h.ma, kNg = (h) => goc(kNg0(h));
  const theoMa = new Map(); HV.forEach((h) => { const m = h.ma.split(" ")[0]; if (!theoMa.has(m)) theoMa.set(m, h); });
  for (const [a, b] of th.gop || []) { const x = theoMa.get(a), y = theoMa.get(b); if (!x || !y) continue; const ka = goc(kNg0(x)), kb = goc(kNg0(y)); if (ka !== kb) cha.set(ka, kb); }
  const nh = new Map(); HV.forEach((h) => { const k = kNg(h); if (!nh.has(k)) nh.set(k, []); nh.get(k).push(h); });
  const theoKey = new Map(HV.map((h) => [h.ma, h])), hc = new Map();
  for (const [conv, ds] of Object.entries(th.conv || {})) hc.set(conv, ds.map((m) => theoKey.get(m)).filter(Boolean));
  const convCua = new Map(); for (const [conv, ds] of Object.entries(th.conv || {})) for (const m of ds) convCua.set(m, conv);
  // 12/12 thầy chốt: khoá chưa kích hoạt đăng ký khi khoá cũ (cùng người) chưa hết ⇒ hạn kích hoạt 6 tháng tính từ ngày hết hạn khoá cũ (h.tuKH),
  // như hanKichHoatMoi và cách CSKH vẫn làm. Web: tinhGiaHan (h._tuKH) cùng luật.
  for (const h of HV) {
    h.tuKH = null; if (h.sd != null || h.rd == null) continue;
    const cv = convCua.get(h.ma); let e = -1;
    for (const x of new Set([...(nh.get(kNg(h)) || []), ...((cv && hc.get(cv)) || [])])) if (x !== h && x.e != null && x.rd <= h.rd && x.e > h.rd && x.e > e) e = x.e;
    if (e > h.rd) h.tuKH = e;
  }
  // đơn Sales chưa có hồ sơ mới (donChoHS)
  const sales = docJ("don-sales.json", null), theoK = new Map();
  if (sales?.ds) {
    const theoGon = new Map(); HV.forEach((h) => { const g = gonGm(h.gmail); if (g && !theoGon.has(g)) theoGon.set(g, kNg(h)); });
    for (const [d, nguoi, , , , , gm] of sales.ds) {
      const k = theoGon.get(gonGm(gm)) || null, hs = k ? nh.get(k) || [] : [];
      if (hs.some((h) => h.rd >= d - DON_TRUOC)) continue;
      if (k) { if (!theoK.has(k)) theoK.set(k, []); theoK.get(k).push({ d, nguoi }); }
    }
  }
  const GHP = docJ("gia-han.json", null), nho = new Map(), moiCua = new Map(), donCua = new Map();
  const f = (h) => {
    if (nho.has(h)) return nho.get(h);
    const e = h.e; let ly = null;
    if (e != null) {
      const cv = convCua.get(h.ma), cung = [...new Set([...(nh.get(kNg(h)) || []), ...((cv && hc.get(cv)) || [])])];
      const sau = cung.filter((x) => x !== h && (x.rd > h.rd || (x.rd === h.rd && (x.sd ?? 1e9) > (h.sd ?? 1e9)))).sort((x, y) => x.rd - y.rd);
      const moi = sau.find((x) => x.loai === "Gia hạn" || x.rd <= e + GH_QUAY_LAI);
      if (moi) { ly = "có hồ sơ mới " + moi.ma; moiCua.set(h, moi); }
      else {
        const don = sales?.ds && [...new Set(cung.map(kNg))].flatMap((k) => theoK.get(k) || []).filter((o) => o.d > h.rd + DON_TRUOC).sort((x, y) => x.d - y.d)[0];
        if (don) { donCua.set(h, don); ly = `Sales đã chốt ${fmtS(don.d)}${don.nguoi ? " (" + don.nguoi + ")" : ""}, chưa có hồ sơ mới`; }
        else {
          const dh = GHP?.ma?.[maGoc(h)] || null;
          if (dh) {
            const trong = dh.map(([d, k]) => [tuIso(d), k]).filter(([n]) => n >= e - 21 && n <= T), co = (k) => trong.filter((x) => x[1] === k).map((x) => x[0]);
            const ck = co("ck"), gh = co("gh"), xn = co("xn"), cuoi = (x) => Math.max(...x);
            const ckGh = ck.filter((c) => gh.some((g) => Math.abs(g - c) <= 14));
            if (xn.length && gh.length) ly = `Pancake: GV đã xác nhận gia hạn ${fmtS(cuoi(xn))}, chưa có hồ sơ mới`;
            else if (ckGh.length) ly = `Pancake: học viên chuyển khoản gia hạn ${fmtS(cuoi(ckGh))}, chưa có hồ sơ mới`;
          }
        }
      }
    }
    const r = ly ? " · đã gia hạn: " + ly : ""; nho.set(h, r); return r;
  };
  f.moi = (h) => (f(h), moiCua.get(h) || null); // hồ sơ mới của học viên (nếu có)
  f.don = (h) => (f(h), donCua.get(h) || null); // đơn Sales đã chốt mà chưa có hồ sơ mới {d, nguoi}
  return f;
}

// 14/12 thầy: "Khâu NHẮC HẾT HẠN phải xem khoá mới hay ko -> phím tắt đẩy khác". Học viên ĐÃ GIA HẠN thì máy không điền câu mời gia hạn:
//   Nhắc 1 · khoá mới chưa kích hoạt, hoặc Sales đã chốt mà chưa có hồ sơ ⇒ bộ câu khoá mới (kieuCoKhoaMoi, duyệt 11/12). Không qua hàm này.
//   Nhắc 2 · khoá mới chưa kích hoạt, hoặc Sales đã chốt mà chưa có hồ sơ ⇒ ba đoạn CSKH thật (kieuNhac2KhoaMoi, thầy duyệt 19/12).
//   Khoá mới đã có ngày bắt đầu, hoặc mới chỉ có dấu hiệu trên Pancake (Nhắc 1 lẫn 2) ⇒ CHƯA có câu được duyệt, máy để trống và nói rõ vì sao.
//   19/12 thầy (câu 12) muốn người đã hẹn ngày VẪN được nhắc, bằng cách nhắn CSKH đã đề xuất; tin thật chưa có câu nào cho trường hợp này
//   (69/71 ca CSKH không nhắn, 2 ca nhắn là nhầm) ⇒ chờ thầy duyệt câu, chưa điền.
// Trả dòng chữ hiện trên khung thay cho câu mẫu, hoặc "" khi vẫn điền như thường. Web: cùng luật (backend/app/ho_so/kich_hoat.py).
export const TU_HOC_TRONG = "Khoá Tự học, chưa có câu nhắc hết hạn. Máy không điền câu.";
function khongDien(v, gh) {
  const h = v.h, L = loaiTin(v);
  if (L === "hoc" && ["gtl1", "gtl2", "gtl3", "gtl4"].every((m) => tinSalesDaGui(h.ma).has(m) || tinSalesDaGui(maGoc(h)).has(m))) return "Sales đã gửi đủ bộ tài liệu lúc tạo hồ sơ, không cần gửi lại.";
  // 20/12 BÍ THƯ duyệt: khoá Tự học (không GV sửa bài) vẫn hiện Nhắc 1, Nhắc 2 nhưng không điền câu: câu thường nói về clip, bảng đánh giá.
  if ((L === "l1" || L === "l2") && laTuHoc(h)) return TU_HOC_TRONG;
  if ((L !== "l1" && L !== "l2") || !gh(h)) return "";
  const moi = gh.moi(h), don = gh.don(h), duoi = " Chưa có câu được duyệt cho trường hợp này, máy không điền câu mời gia hạn.";
  if ((moi && moi.sd == null) || (!moi && don)) return "";
  if (moi && moi.sd != null) return `Khoá mới ${maGoc(moi)} đã có ngày bắt đầu ${fmt(moi.sd)}.` + duoi;
  if (moi) return `Đã có khoá mới ${maGoc(moi)}, chưa kích hoạt.` + duoi;
  if (don) return `Sales đã chốt gia hạn ngày ${fmtS(don.d)}, chưa có hồ sơ mới.` + duoi;
  return "Pancake có dấu hiệu học viên đã gia hạn, chưa có hồ sơ mới." + duoi;
}

function kieuTL(v, T, gh) {
  // 13/12: xưng hô lấy từ hồ sơ; ô trống thì theo cách nhân viên vẫn xưng trong hội thoại (máy quét nhắc trả bài nhận ra: chị/anh/con/em);
  // chưa nhận ra thì "bạn" như cũ. Trước đây máy chủ luôn dùng "bạn" ⇒ mọi tin Nhắc 1/2, Hết bảo lưu điền sẵn đều xưng "bạn".
  const h = v.h, L = loaiTin(v), x = xungCua(h), X = hoa(x);
  if ((L === "l1" || L === "l2") && gh(h)) {
    // 14/12 thầy: Sales đã chốt mà chưa có hồ sơ mới cũng là "đã có khoá mới chưa kích hoạt"; ngày đăng ký tính theo ngày Sales chốt.
    const don = gh.don(h), moi = gh.moi(h) || (don ? { rd: don.d, sd: null } : null);
    if (moi && moi.sd == null && L === "l2") return kieuNhac2KhoaMoi(h, moi, x);
    if (moi && moi.sd == null) {
      const hs = xungHoSo(h.ma), conv = h.n?.page === "LON" ? h.n.conv : null, hh = hoiHanCua(h.ma + "|" + v.key, conv, T, hs);
      return kieuCoKhoaMoi(h, moi, hh?.xh || x, T, baiCuoi(h), hh?.doan, treEm(conv));
    }
  }
  if (L === "kh") {
    const hk = +v.key.slice(3);
    return [{ k: "", ten: "", buoc: [{ t: `Hi ${X}, như thầy đã gửi thông báo từ trước về việc mình có thời gian 6 tháng để kích hoạt khóa ${h.loai === "Gia hạn" ? "gia hạn" : "học"} ${TUAN_GOI[h.goi] || ""} tuần. Hôm nay là đầu tháng ${D_(T).getUTCMonth() + 1} rồi nè, ${x} nhớ tranh thủ sắp xếp thời gian nhắn thầy để kích hoạt trước ngày ${fmt(hk)} kẻo hệ thống hủy khóa học của mình nha` }] }];
  }
  if (L === "hoc") {
    const da = tinSalesDaGui(h.ma).size ? tinSalesDaGui(h.ma) : tinSalesDaGui(maGoc(h));
    const buoc = [{ mau: "gtl1", bd: fmt(h.sd), kt: fmt(h.e) }, { sc: "gtl2" }, { mau: "gtl3", bai: 1 }, { sc: "gtl4" }].filter((b) => !da.has(b.mau || b.sc));
    return buoc.length ? [{ k: "", ten: "", buoc }] : [];
  }
  const ds = KIEU[L]; if (!ds) return [];
  return ds.map((k) => {
    // 13/12: /nhac1AK viết cho trẻ em (có "mẹ"). "con" người ta chọn trong hồ sơ không có nghĩa là trẻ em ⇒ dùng mẫu thường, đổi "em" thành "con".
    // 19/12 thầy (câu 20): áp cho mọi mẫu trẻ em (…AK, …BK), không riêng /nhac1AK.
    const rieng = k.sc[x] && !(x === "con" && !mauTreEm(x, treEm(h.n?.page === "LON" ? h.n.conv : null))) ? k.sc[x] : null, sc = rieng || k.sc["*"] || k.sc.em, b = { sc };
    // 13/12 tối: xưng "em" cũng phải gửi xung, vì /nhac1C, /nhac2A, /nhac2B viết "anh/chị/em" (không đổi thì học viên nhận nguyên chữ đó).
    if (!rieng && MAU_CO_EM.has(sc)) b.xung = x;
    if (sc === "hhbl") { const bb = h.bl[+v.key.slice(2)]; b.sua = ["từ ngày \n", "từ ngày " + fmt(bb ? bb.s : v.D) + ".\n"]; }
    return { k: k.k, ten: k.ten, buoc: [b] };
  });
}

/** Xưng hô của học viên: hồ sơ ⇒ hội thoại page lớn (máy quét nhắc trả bài) ⇒ "bạn". */
export const xungCua = (h) => xungHoSo(h.ma) || boDem(h.n?.page === "LON" ? h.n.conv : null).xh || "bạn";

/** Danh sách Việc hôm nay của CSKH: cùng dạng web gửi sang Trợ lý ({ngay, luc, ai, ds}). */
export function viecCSKH(luc = Date.now()) {
  const T = ngayVN(luc), d = dungHV(T);
  namNay = D_(T).getUTCFullYear();
  if (!d) return { loi: "Chưa có dữ liệu hồ sơ (the-hoc-vien.json)." };
  const { HV, th } = d;
  const XN = docJ("xac-nhan-nhac.json", { ds: {} }).ds || {}, nt = docJ("nhac-tay.json", { ds: {} }), NTAY = nt.ds || {}, NTAY_BO = nt.bo || {};
  const PDG = docJ("phieu/ds.json", {}), PMOI = docJ("phieu/moi.json", {}); // 14/12 thầy: chỉ đưa phiếu khung mới đã duyệt, phiếu khung cũ không dùng nữa
  const theoMa = new Map(HV.map((h) => [h.ma, h]));
  for (const [id, x] of Object.entries(NTAY)) { const [m, k] = id.split("|"), h = theoMa.get(m); if (!h) continue; h.nhac[k] = x.ngay; h.tay[k] = 2; }
  const tay = (v) => !!v.h.tay[v.key];
  const den = (v) => {
    const x = XN[v.h.ma + "|" + v.key];
    if (x && x.tt === "xanh") return "xanh";
    if (x && x.tt && x.tt !== "xam") return x.tt;
    if (loaiTin(v) === "l1") { const p = PDG[v.h.ma]; if (p && p.n1 != null && p.ed === v.D + 7) return "xanh"; }
    return null; // web còn bảng dò Pancake cũ (tới 26/11), không còn chạm cửa sổ 8 ngày
  };
  const xongV = (v) => { if (tay(v)) return true; const L = den(v); return L ? L === "xanh" : v.h.nhac[v.key] != null; };
  // 20/12 BÍ THƯ duyệt (Uỷ ban đợt 4 ĐẸP): việc đã xong ghi DỰA VÀO ĐÂU, lúc nào (khung hiện khi rê chuột vào ✓).
  //   tay = 1: dấu nằm ở nhac-tay.json (CSKH đánh dấu, hoặc Trợ lý thấy CSKH đã gửi) ⇒ khung cho "Bỏ đánh dấu" (/api/nhac-tay kq "hoan").
  const gio = (ms) => { const d = new Date(ms + 7 * 3600e3); return fmtS(ngayVN(ms)) + " " + String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0"); };
  const canCu = (v) => {
    const id = v.h.ma + "|" + v.key, t = NTAY[id];
    if (tay(v) && t) return (t.tl ? "Trợ lý thấy đã gửi tin" : "Đánh dấu tay") + (t.ai ? " · " + t.ai : "") + (t.luc ? " · " + gio(t.luc) : "");
    const x = XN[id];
    if (x && x.tt === "xanh") return (x.ly || "Máy đọc Pancake thấy đã nhắc") + (x.nguoi ? " · " + x.nguoi : "") + (x.luc ? " · máy đọc lúc " + gio(+x.luc) : "");
    if (loaiTin(v) === "l1") { const p = PDG[v.h.ma]; if (p && p.n1 != null && p.ed === v.D + 7) return "Máy thấy câu Nhắc 1 ngày " + fmtS(p.n1); }
    return v.h.nhac[v.key] != null ? "Sheet Hồ sơ ghi đã nhắc" : "";
  };
  const gh = lamGiaHan(HV, th, T), hom = [], sot = [];
  const tu = Math.min(T - TON_GAN, MOC_TON);
  // chỉ xét những ngày có thể ra việc (viecNgay): đầu tháng nhắc kích hoạt, ngày bắt đầu, hết hạn - 7, hết hạn, hết bảo lưu
  const ngayCo = (h) => [h.sd == null && h.rd != null ? dauThang(hanKH(h.tuKH ?? h.rd)) : null, h.sd, h.e != null ? h.e - 7 : null, h.e, ...h.bl.map((b) => b.e)];
  for (const h of HV) for (const D of new Set(ngayCo(h))) if (D != null && D >= tu && D <= T) for (const v of viecNgay(h, D, gh)) {
    if (v.nhom === "kh" && v.hk < T) continue; // 18/12 BÍ THƯ duyệt: qua hạn kích hoạt (web: "Hết hạn kích hoạt") thì thôi nhắc, kể cả dòng Còn tồn. Web cùng luật.
    v.h = h; v.D = D; const da = h.nhac[v.key];
    if (D === T) hom.push(v); else if (!xongV(v) || (tay(v) && da === T)) sot.push(v);
  }
  const ds = [];
  for (const [v, ton] of [...sot.map((v) => [v, 1]), ...hom.map((v) => [v, 0])]) {
    const h = v.h, L = loaiTin(v), pm = PMOI[h.ma], id = h.ma + "|" + v.key, trong = khongDien(v, gh), kieu = trong ? [] : kieuTL(v, T, gh);
    ds.push({ id, ma: h.ma, ten: h.tpk || h.fb, conv: h.n && h.n.page === "LON" ? h.n.conv : null, loai: L, D: v.D, ton, xong: xongV(v) ? 1 : 0, txt: v.txt, xung: xungCua(h) === "bạn" ? "" : xungCua(h), goi: h.goi,
      ...(ton && v.D < T - TON_GAN ? { qua: 1 } : {}), ...(xongV(v) ? { cc: canCu(v), ...(tay(v) ? { tay: 1 } : {}) } : {}), kieu, kmd: kieu.kmd ?? (KIEU[L] && !trong ? kieuMacDinh(v, PDG[h.ma]) : ""), ...(trong ? { trong } : {}), bo: NTAY_BO[id] && NTAY_BO[id].ngay === T ? NTAY_BO[id].lydo : "",
      phieu: L === "l2" && pm && !pm.thu && !PDG[h.ma]?.kem && !laTuHoc(h) ? Array.from({ length: pm.trang || 1 }, (_, i) => WEB + "/phieu/" + encodeURIComponent(h.ma) + "-moi-" + (i + 1) + ".png?" + (pm.luc || "")) : null });
  }
  return { ngay: T, luc, ai: "Máy chủ", nguon: th.ngay, ds };
}
