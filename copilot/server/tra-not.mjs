// MÁY NHỚ HẠN TRẢ NỐT (19/12/2026, thầy + BÍ THƯ duyệt sơ đồ 10 dòng). Trước kia Sales tự ghi lịch vào sổ tay; giờ máy nhớ.
// Hai diện, chọn trên phiếu chốt (phieu-chot.mjs, ô Thanh toán):
//   - Cọc: giữ chỗ, CHƯA học, CHƯA tạo hồ sơ tới khi trả đủ (chanTaoHoSo chặn nút Tạo hồ sơ ở Page lớn).
//   - Trả một phần: tạo hồ sơ, học ngay, còn nợ phần sau.
// Thầy 19/12: "khách ko trả nốt thì khoá bị suspend ngay tại khúc đó" ⇒ quá hạn, diện Trả một phần: máy ĐỀ XUẤT tạm dừng khoá,
// chỉ Quản lý bấm (giống bảo lưu: nền tảng khoá xem video, không xoá — phần khoá thật do web Hồ sơ làm, SXD WEB dựng).
// Diện Cọc quá hạn: thẻ việc cho Sales / Quản lý (gọi lại, hoặc Bỏ cọc có lý do).
// Thẻ việc: trước hạn 3 ngày, đúng hạn, quá hạn ⇒ hiện cho Sales đã chốt; Quản lý thấy tất cả. Máy KHÔNG nhắn khách.
// Trả đủ: máy dò giao dịch ngân hàng (email ACB, cùng file của xuất hoá đơn): đúng số tiền còn lại VÀ nội dung chuyển khoản có
// SĐT của phiếu ⇒ tự xác nhận. Chỉ khớp số tiền ⇒ gợi ý cho Sales bấm "Đã trả đủ". Không dò bằng tên (thầy 23/11).
// Cài đặt do Quản lý sửa (không ghi cứng): số ngày hạn mặc định (lúc đầu 30, câu Sales vẫn chào "hiệu lực 30 ngày"), số ngày báo trước.
// Thầy 19/12 chốt về ngày tạm dừng: "trả nốt đủ, ko trừ tiền. Và 14 ngày đó coi là gap, ko ai nợ ai cái gì" ⇒ những ngày
// "Tạm dừng – nợ học phí" là KHOẢNG TRỐNG: khoá đứng yên, mở lại thì hạn kết thúc lùi đúng số ngày đã tạm dừng.
// Không gọi là cộng bù hay bảo lưu, không trừ hạn mức bảo lưu 90 ngày. Sổ ghi rõ từ ngày… tới ngày… (dòng "mo-lai").
// Phần lùi hạn kết thúc trên khoá do web Hồ sơ làm (SXD WEB); Trợ lý ghi sổ và đưa thẻ.
// Mọi thao tác ghi một dòng vào sổ tra-not.jsonl (ai, lúc nào), không xoá dòng nào. Chỉ đọc Pancake: module này không gọi Pancake.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { phieuHienHanh, caiDatTraNot, CAI_DAT_GOC, soTraNot, chanTaoHoSo, hanTraNotCua } from "./phieu-chot.mjs";

const D = new URL("../data-private/tao-ho-so/", import.meta.url);
const P = (f) => fileURLToPath(new URL(f, D));
const NH = new URL("../data-private/xuat-hoa-don/", import.meta.url);
const NGAY = 864e5;

const tienVN = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "đ";
const isoVN = (t = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(t));
const congNgay = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * NGAY).toISOString().slice(0, 10);
const cachNgay = (tu, den) => Math.round((Date.parse(den + "T00:00:00Z") - Date.parse(tu + "T00:00:00Z")) / NGAY);
const dm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const so9 = (s) => String(s ?? "").replace(/\D/g, "").slice(-9);

// ---------------------------------------------------------------- cài đặt (Quản lý)
export const caiDat = caiDatTraNot;
export { CAI_DAT_GOC };
function luuCaiDat(b, ai) {
  if (ai?.vai !== "ql") return { loi: "Chỉ Quản lý sửa được cài đặt trả nốt." };
  const cu = caiDat(), hanNgay = Math.round(Number(b?.hanNgay ?? cu.hanNgay)), baoTruoc = Math.round(Number(b?.baoTruoc ?? cu.baoTruoc));
  if (!(hanNgay >= 1 && hanNgay <= 120)) return { loi: "Số ngày hạn trả nốt từ 1 đến 120." };
  if (!(baoTruoc >= 0 && baoTruoc <= 14)) return { loi: "Báo trước từ 0 đến 14 ngày." };
  const moi = { hanNgay, baoTruoc, luc: new Date().toISOString(), nguoi: { id: ai.id, ten: ai.ten } };
  fs.mkdirSync(fileURLToPath(D), { recursive: true });
  fs.writeFileSync(P("tra-not-cai-dat.json"), JSON.stringify(moi, null, 1));
  ghiSo({ viec: "cai-dat", hanNgay, baoTruoc }, ai);
  return { ok: true, caiDat: moi };
}

// ---------------------------------------------------------------- sổ thao tác
const docSo = soTraNot;
function ghiSo(o, ai) {
  fs.mkdirSync(fileURLToPath(D), { recursive: true });
  const dong = { ...o, luc: new Date().toISOString(), nguoi: ai ? { id: ai.id, ten: ai.ten } : { id: "may", ten: "Máy" } };
  fs.appendFileSync(P("tra-not.jsonl"), JSON.stringify(dong) + "\n");
  return dong;
}

// ---------------------------------------------------------------- giao dịch ngân hàng (email ACB, file của xuất hoá đơn)
/** [{luc: iso ngày, gio, tien, noiDung}] từ ngan-hang-dd-mm-yyyy.json, các ngày từ `tu` (iso) tới hôm nay. Không có file thì rỗng. */
function giaoDich(tu) {
  const ra = [], homNay = isoVN();
  for (let d = tu; d <= homNay; d = congNgay(d, 1)) {
    const f = new URL(`ngan-hang-${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}.json`, NH);
    let ds = [];
    try { ds = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
    for (const g of Array.isArray(ds) ? ds : []) if (Number(g?.tien) > 0) ra.push({ ngay: d, gio: String(g.luc || "").slice(11, 16), tien: Number(g.tien), noiDung: String(g.noiDung || "") });
  }
  return ra;
}

// ---------------------------------------------------------------- danh sách
const daDong = (so, id) => so.filter((x) => x.phieu === id && ["tra-du", "bo-coc"].includes(x.viec)).pop() || null;
const cuoi = (so, id, viec) => so.filter((x) => x.phieu === id && viec.includes(x.viec)).pop() || null;

/** Các khoản còn nợ (chưa trả đủ, chưa bỏ cọc). Tự xác nhận những khoản đã thấy tiền về kèm đúng SĐT. */
export function danhSach({ tuXacNhan = true } = {}) {
  const cd = caiDat(), homNay = isoVN();
  let so = docSo();
  const tatCa = phieuHienHanh().filter((p) => ["coc", "mot-phan"].includes(p.phieu?.thanhToan) && Number(p.phieu?.conLai) > 0);
  const mo = tatCa.filter((p) => !daDong(so, p.id));
  const ra = [];
  // trả đủ khi khoá đang tạm dừng ⇒ khoản đã xong, nhưng còn thẻ cho Quản lý bấm Mở lại (máy không tự mở)
  for (const p of tatCa) {
    const d = daDong(so, p.id), td = cuoi(so, p.id, ["tam-dung", "mo-lai"]);
    if (d?.viec !== "tra-du" || td?.viec !== "tam-dung") continue;
    ra.push({ id: p.id, conv: p.conv, trang: p.trang, nguon: p.nguon, ten: p.ten, nguoi: p.nguoi, dien: p.phieu.thanhToan, thanhTien: p.phieu.thanhTien,
      daTra: p.phieu.thanhTien, conLai: 0, han: "", conNgay: -9999, muc: "cho-mo-lai", maHoSo: p.daNoi?.ma || "", goiY: [], deXuat: "mo-lai",
      tamDung: { luc: td.luc, tu: td.tu || isoVN(Date.parse(td.luc)), nguoi: td.nguoi?.ten || "" }, traDu: { luc: d.luc, nguoi: d.nguoi?.ten || "" } });
  }
  // một giao dịch chỉ dùng cho một khoản
  const daDung = new Set(so.filter((x) => x.gd).map((x) => `${x.gd.ngay} ${x.gd.gio} ${x.gd.tien}`));
  for (const p of mo) {
    const ph = p.phieu, ngayChot = isoVN(Date.parse(p.luc));
    const hanThat = hanTraNotCua(p, so); // phiếu hay "Đổi hạn", cái ghi sau thắng (cùng nguồn với Page lớn và web)
    const doiHan = hanThat !== (ph.hanTraNot || congNgay(ngayChot, cd.hanNgay));
    const conNgay = cachNgay(homNay, hanThat);
    // dò tiền về: từ ngày chốt, đúng số còn lại
    const khop = giaoDich(ngayChot).filter((g) => g.tien === Number(ph.conLai) && !daDung.has(`${g.ngay} ${g.gio} ${g.tien}`));
    const sdt = so9(ph.sdt);
    const chac = sdt.length === 9 ? khop.find((g) => g.noiDung.replace(/\D/g, "").includes(sdt)) : null;
    const tamDung = cuoi(so, p.id, ["tam-dung", "mo-lai"]);
    if (chac && tuXacNhan) {
      daDung.add(`${chac.ngay} ${chac.gio} ${chac.tien}`);
      const d = ghiSo({ viec: "tra-du", phieu: p.id, cach: "ngân hàng", gd: { ngay: chac.ngay, gio: chac.gio, tien: chac.tien } }, null);
      if (tamDung?.viec === "tam-dung") ra.push({ id: p.id, conv: p.conv, trang: p.trang, nguon: p.nguon, ten: p.ten, nguoi: p.nguoi, dien: ph.thanhToan, thanhTien: ph.thanhTien,
        daTra: ph.thanhTien, conLai: 0, han: "", conNgay: -9999, muc: "cho-mo-lai", maHoSo: p.daNoi?.ma || "", goiY: [], deXuat: "mo-lai",
        tamDung: { luc: tamDung.luc, tu: tamDung.tu || isoVN(Date.parse(tamDung.luc)), nguoi: tamDung.nguoi?.ten || "" }, traDu: { luc: d.luc, nguoi: "Máy" } });
      continue;
    }
    const muc = conNgay < 0 ? "qua-han" : conNgay === 0 ? "toi-han" : conNgay <= cd.baoTruoc ? "sap-toi-han" : "chua-toi-han";
    ra.push({
      id: p.id, conv: p.conv, trang: p.trang, nguon: p.nguon, ten: p.ten, nguoi: p.nguoi, dien: ph.thanhToan,
      thanhTien: ph.thanhTien, daTra: ph.daTra, conLai: ph.conLai, han: hanThat, hanTuCaiDat: !ph.hanTraNot && !doiHan, conNgay, muc,
      maHoSo: p.daNoi?.ma || "", tamDung: tamDung?.viec === "tam-dung" ? { luc: tamDung.luc, tu: tamDung.tu || isoVN(Date.parse(tamDung.luc)), nguoi: tamDung.nguoi?.ten || "" } : null,
      goiY: khop.slice(0, 2).map((g) => ({ ngay: g.ngay, gio: g.gio, tien: g.tien })), // chỉ khớp số tiền: Sales xem rồi bấm
      deXuat: muc !== "qua-han" ? "" : ph.thanhToan === "mot-phan" ? (tamDung?.viec === "tam-dung" ? "" : "tam-dung") : "goi-hoac-bo-coc",
    });
  }
  return ra.sort((a, b) => a.conNgay - b.conNgay);
}

/** Thẻ việc: tới gần hạn / tới hạn / quá hạn. Sales thấy khoản mình chốt; Quản lý thấy tất cả. */
export function viec(ai, ds = danhSach()) {
  const can = ds.filter((x) => x.muc !== "chua-toi-han");
  // chờ mở lại: chỉ Quản lý bấm được ⇒ chỉ Quản lý thấy thẻ
  return ai?.vai === "ql" ? can : can.filter((x) => x.nguoi?.id === ai?.id && x.muc !== "cho-mo-lai");
}

/** Câu hiện trên thẻ. */
export function cauThe(x) {
  if (x.muc === "cho-mo-lai") return `Đã trả đủ · khoá tạm dừng từ ${dm(x.tamDung.tu)}, chờ Quản lý mở lại`;
  const dien = x.dien === "coc" ? "Cọc" : "Trả một phần";
  const khi = x.conNgay < 0 ? `quá hạn ${-x.conNgay} ngày (hạn ${dm(x.han)})` : x.conNgay === 0 ? `hạn hôm nay (${dm(x.han)})` : `hạn ${dm(x.han)}, còn ${x.conNgay} ngày`;
  return `${dien} · còn ${tienVN(x.conLai)} · ${khi}`;
}

// Tạo hồ sơ: cọc chưa trả đủ thì chặn (chanTaoHoSo ở phieu-chot.mjs, để ô tìm phiếu Page lớn cũng báo được)
export { chanTaoHoSo, hanTraNotCua };

// ---------------------------------------------------------------- thao tác
const HANH_DONG = {
  "tra-du": { vai: ["sales", "ql"] },
  "bo-coc": { vai: ["sales", "ql"], lyDo: true },
  "doi-han": { vai: ["sales", "ql"] },
  "tam-dung": { vai: ["ql"] },
  "mo-lai": { vai: ["ql"] },
};
function xacNhan(b, ai) {
  const hd = String(b?.hanhDong || ""), luat = HANH_DONG[hd];
  if (!luat) return { loi: "Không có thao tác này." };
  if (!luat.vai.includes(ai?.vai)) return { loi: hd === "tam-dung" || hd === "mo-lai" ? "Chỉ Quản lý tạm dừng / mở lại khoá." : "Chỉ Sales hoặc Quản lý." };
  const ds = danhSach({ tuXacNhan: false }), x = ds.find((k) => k.id === String(b?.id || ""));
  const homNay = isoVN();
  if (!x) return { loi: "Khoản này đã trả đủ, đã bỏ cọc hoặc không còn." };
  if (ai.vai === "sales" && x.nguoi?.id !== ai.id && hd !== "tra-du") return { loi: `Khoản này do ${x.nguoi?.ten || "người khác"} chốt. Nhờ người đó hoặc Quản lý.` };
  const lyDo = String(b?.lyDo || "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (luat.lyDo && !lyDo) return { loi: "Ghi lý do bỏ cọc." };
  if (hd === "tam-dung" && (x.dien !== "mot-phan" || !x.maHoSo)) return { loi: "Chỉ tạm dừng khoá của khách trả một phần đã có hồ sơ." };
  if (hd === "tam-dung" && x.muc !== "qua-han") return { loi: "Chưa quá hạn trả nốt." };
  if (hd === "tam-dung" && x.tamDung) return { loi: "Khoá đang tạm dừng rồi." };
  if (hd === "mo-lai" && !x.tamDung) return { loi: "Khoá không ở trạng thái tạm dừng." };
  if (x.muc === "cho-mo-lai" && hd !== "mo-lai") return { loi: "Khoản này đã trả đủ, chỉ còn chờ Quản lý mở lại khoá." };
  if (hd === "bo-coc" && x.dien !== "coc") return { loi: "Chỉ bỏ cọc với khoản cọc." };
  let han = "";
  if (hd === "doi-han") {
    han = String(b?.han || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(han) || han < isoVN()) return { loi: "Hạn mới phải từ hôm nay trở đi." };
  }
  const gd = hd === "tra-du" && b?.gd && x.goiY.some((g) => g.ngay === b.gd.ngay && g.gio === b.gd.gio) ? { ngay: b.gd.ngay, gio: b.gd.gio, tien: x.conLai } : undefined;
  // Uỷ ban lượt 36: bấm giao dịch gợi ý mà giao dịch đó đã dùng cho khoản khác ⇒ báo, không lặng lẽ ghi "Sales bấm"
  if (hd === "tra-du" && b?.gd && !gd) return { loi: "Giao dịch này đã được ghi cho khoản khác. Kiểm lại rồi bấm \"Đã trả đủ\" (không chọn giao dịch) nếu khách đã trả." };
  // tạm dừng: nhớ ngày bắt đầu. Mở lại: ghi khoảng trống từ ngày… tới ngày… (ngày mở lại không tính), số ngày hạn kết thúc phải lùi.
  const khoang = hd === "mo-lai" ? { tu: x.tamDung.tu, den: homNay, soNgay: Math.max(0, cachNgay(x.tamDung.tu, homNay)) } : {};
  const dong = ghiSo({ viec: hd, phieu: x.id, ma: x.maHoSo || undefined, cach: hd === "tra-du" ? (gd ? "Sales xác nhận giao dịch" : "Sales bấm") : undefined, gd, lyDo: lyDo || undefined, han: han || undefined,
    tu: hd === "tam-dung" ? homNay : khoang.tu, den: khoang.den, soNgay: khoang.soNgay }, ai);
  // tạm dừng / mở lại: web Hồ sơ khoá / mở xem video (phần web chưa nối ⇒ báo rõ)
  return { ok: true, dong, choWeb: hd === "tam-dung" || hd === "mo-lai" };
}

/** Một cửa cho máy chủ: /api/tao-ho-so/tra-not… */
export function traNot(viecApi, b, ai) {
  if (viecApi === "tra-not") {
    const ds = danhSach();
    return { viec: viec(ai, ds), tatCa: ai?.vai === "ql" ? ds : undefined, caiDat: caiDat(), the: Object.fromEntries(ds.map((x) => [x.id, cauThe(x)])) };
  }
  if (viecApi === "tra-not-xac-nhan") return xacNhan(b, ai);
  if (viecApi === "tra-not-cai-dat") return luuCaiDat(b, ai);
  return { loi: "Không có việc này" };
}
