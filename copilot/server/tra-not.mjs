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
import { env } from "../lib/ai.mjs";
import { phieuHienHanh, caiDatTraNot, CAI_DAT_GOC, soTraNot, chanTaoHoSo, hanTraNotCua } from "./phieu-chot.mjs";

const D = new URL("../data-private/tao-ho-so/", import.meta.url);
const P = (f) => fileURLToPath(new URL(f, D));
const NH = new URL("../data-private/xuat-hoa-don/", import.meta.url);
const NGAY = 864e5;

const tienVN = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "đ";
const isoVN = (t = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(t));
const congNgay = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * NGAY).toISOString().slice(0, 10);
const cachNgay = (tu, den) => Math.round((Date.parse(den + "T00:00:00Z") - Date.parse(tu + "T00:00:00Z")) / NGAY);
// dd/mm; khác năm hiện tại thì đủ năm (cách viết chung 15/12)
const dm = (iso) => (!iso ? "" : `${iso.slice(8, 10)}/${iso.slice(5, 7)}${iso.slice(0, 4) !== isoVN().slice(0, 4) ? "/" + iso.slice(0, 4) : ""}`);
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

// ---------------------------------------------------------------- nối web Hồ sơ (SXD WEB 19/12; khoá chung, giống kích hoạt từ Trợ lý)
// Web giữ: trạng thái khoá (tạm dừng / mở lại, tính ngày theo giờ bấm của web), hạn kết thúc lùi, "đã trả đủ", hai ô chính sách.
// Trợ lý: Tạm dừng / Mở lại gọi web TRƯỚC, web từ chối thì không ghi sổ. Trả đủ ghi sổ trước, rồi đẩy lên web (đẩy lại tới khi web nhận).
const P_KHOA = fileURLToPath(new URL("../data-private/tro-ly/khoa-ho-so-app.txt", import.meta.url));
const APP = () => (globalThis.__HO_SO_APP || env.HO_SO_APP_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const goiFetch = (...a) => (globalThis.__APP_FETCH || fetch)(...a);
async function web(duong, body, ai) {
  let khoa = ""; try { khoa = fs.readFileSync(P_KHOA, "utf8").trim(); } catch {}
  if (!khoa) return { ok: false, status: 0, b: { detail: "Máy chủ Trợ lý chưa có khoá nối web Hồ sơ" } };
  const r = await goiFetch(APP() + "/api/tro-ly/" + duong, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", "x-tro-ly-khoa": khoa, ...(ai ? { "x-tro-ly-nguoi": String(ai.id) } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(body ? 20e3 : 8e3), // đọc (GET) chạy mỗi lần mở danh sách: web chậm thì bỏ qua lượt này, không treo khung
  }).catch(() => null);
  if (!r) return { ok: false, status: 0, b: { detail: "Web Hồ sơ chưa trả lời. Thử lại sau ít phút." } };
  return { ok: r.ok, status: r.status, b: await r.json().catch(() => ({})) };
}
const cauWeb = (r) => (typeof r.b?.detail === "string" ? r.b.detail : "Web Hồ sơ chưa nhận. Thử lại sau ít phút.");

/** Hai ô chính sách đọc từ web (Quản lý sửa ở tab Sản phẩm & giá); đọc được thì ghi vào tệp cài đặt để phiếu chốt dùng chung. */
async function docCaiDatWeb() {
  const r = await web("tra-not-cai-dat");
  if (!r.ok || !(Number(r.b?.hanNgay) >= 1)) return false;
  const moi = { hanNgay: Number(r.b.hanNgay), baoTruoc: Number(r.b.baoTruoc ?? 3), tuWeb: new Date().toISOString() };
  const cu = caiDat();
  if (cu.hanNgay === moi.hanNgay && cu.baoTruoc === moi.baoTruoc) return true;
  fs.mkdirSync(fileURLToPath(D), { recursive: true });
  fs.writeFileSync(P("tra-not-cai-dat.json"), JSON.stringify(moi, null, 1));
  return true;
}

/** Đẩy các dòng "trả đủ" đã có hồ sơ mà web chưa nhận. Web báo "đã trả đủ rồi" (409) cũng coi là xong. */
async function dayTraDu() {
  const so = docSo();
  // mỗi khoản: lần "trả đủ" còn hiệu lực mà web chưa nhận (khoản đã mở lại rồi trả đủ lần nữa thì đẩy lần mới)
  for (const d of so.filter((x) => x.viec === "tra-du" && daDong(so, x.phieu) === x && !webDaNhan(so, x))) {
    const ma = d.ma || phieuHienHanh().find((p) => p.id === d.phieu)?.daNoi?.ma;
    if (!ma) continue; // cọc chưa có hồ sơ: web không có khoá để ghi
    const may = d.nguoi?.id === "may";
    const r = await web("tra-du", { ma, cach: may ? "ngan-hang" : "bam" }, may ? null : d.nguoi);
    if (r.ok || r.status === 409) ghiSo({ viec: "web-tra-du", phieu: d.phieu, ma, ok: true, dangTamDung: !!r.b?.dangTamDung, cau: r.ok ? undefined : cauWeb(r) }, null);
    else if (r.status === 404) ghiSo({ viec: "web-tra-du", phieu: d.phieu, ma, ok: true, cau: cauWeb(r) }, null); // khoá không có khoản trả nốt trên web: thôi đẩy
  }
}

/** Theo web (GET /api/tro-ly/tra-not-trang-thai): Sales / Quản lý cũng bấm "Đã trả đủ", đổi hạn, Tạm dừng / Mở lại ngay trên web.
 *  Khoản nào web đã khác sổ Trợ lý ⇒ ghi một dòng "theo web" vào sổ (ai bấm trên web, lúc nào) để thẻ không treo. Chỉ khoản đã có mã hồ sơ. */
async function theoWeb() {
  const so = docSo();
  // khoản còn mở, và khoản đã trả đủ mà khoá còn tạm dừng (Quản lý có thể Mở lại ngay trên web)
  // BÍ THƯ 20/12: web là nguồn gốc ⇒ MỌI khoản đã có mã hồ sơ đều hỏi web, kể cả khoản Trợ lý đã đóng (web có thể hoàn tác "trả đủ")
  const mo = phieuHienHanh().filter((p) => p.daNoi?.ma && ["coc", "mot-phan"].includes(p.phieu?.thanhToan) && Number(p.phieu?.conLai) > 0);
  for (let i = 0; i < mo.length; i += 200) {
    const lo = mo.slice(i, i + 200);
    // GỘP: một lần hỏi cho tối đa 200 mã (không hỏi từng khoản)
    const r = await web("tra-not-trang-thai?ma=" + encodeURIComponent(lo.map((p) => p.daNoi.ma).join(",")));
    if (!r.ok || !r.b || typeof r.b !== "object") return false;
    for (const p of lo) {
      const w = r.b[p.daNoi.ma];
      if (!w || !w.coTraNot) continue;
      webTT.set(p.id, { chanTamDung: typeof w.chanTamDung === "string" ? w.chanTamDung : "", conLai: Number(w.conLai) > 0 ? Number(w.conLai) : 0 });
      // Uỷ ban VƯỚNG 1 (20/12): bấm trên web ⇒ sổ ghi người bấm trên web, không ghi "Máy"; ngày theo web
      // BÍ THƯ 20/12: web chưa gửi người ⇒ không ghi người (ten ""), không ghi "Máy"
      const nguoiWeb = (ai) => ({ id: "web", ten: ai || "" });
      const theo = (o, ai) => ghiSo({ ...o, phieu: p.id, ma: p.daNoi.ma, cach: "theo web" }, nguoiWeb(ai));
      const dong = daDong(so, p.id);
      // web hoàn tác "đã trả đủ" (web đã nhận lần trả đủ này, nay lại còn nợ) ⇒ mở lại khoản
      if (dong?.viec === "tra-du" && !w.traDu && Number(w.conLai) > 0 && webDaNhan(so, dong)) {
        theo({ viec: "mo-khoan", lyDo: "Web Hồ sơ hoàn tác đã trả đủ" }, "");
        continue;
      }
      if ((w.traDu || Number(w.conLai) === 0) && !dong) {
        theo({ viec: "tra-du", ai: w.traDu?.ai || "", luc0: w.traDu?.luc || "" }, w.traDu?.ai);
        ghiSo({ viec: "web-tra-du", phieu: p.id, ma: p.daNoi.ma, ok: true }, null); // web đã có, khỏi đẩy lại
        continue;
      }
      // Hạn: web không có chỗ đổi hạn (giữ ngày lúc tạo hồ sơ) ⇒ không theo hạn của web, kẻo "Đổi hạn" bên Trợ lý bị kéo về ngày cũ
      const td = cuoi(so, p.id, ["tam-dung", "mo-lai"]), dang = td?.viec === "tam-dung";
      if (w.dangTamDung && !dang) theo({ viec: "tam-dung", tu: w.tamDung?.tu || "", luc0: w.tamDung?.luc || undefined }, w.tamDung?.ai);
      // lần trước web chưa gửi ngày, người ("Tạm dừng trên web") ⇒ nay web có thì ghi bổ sung
      if (w.dangTamDung && dang && !td.tu && w.tamDung?.tu) theo({ viec: "tam-dung", tu: w.tamDung.tu, luc0: w.tamDung.luc || undefined, boSung: true }, w.tamDung.ai);
      if (!w.dangTamDung && dang) {
        const m = w.moLaiCuoi; // web chưa gửi đợt vừa mở ⇒ không đoán ngày, chỉ ghi đã mở
        theo(m ? { viec: "mo-lai", tu: m.tu, den: m.den, soNgay: m.soNgay, hetMoi: m.hetMoi } : { viec: "mo-lai", tu: td.tu || "" }, m?.ai);
      }
    }
  }
  return true;
}
export const WEB_CHUA_SO = "Chưa so được với web Hồ sơ, đang hiện theo lần so trước.";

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
// "mo-khoan" = web Hồ sơ hoàn tác "đã trả đủ" (Uỷ ban 20/12) ⇒ khoản mở lại, Sales / Quản lý lại được nhắc
const daDong = (so, id) => { const d = so.filter((x) => x.phieu === id && ["tra-du", "bo-coc", "mo-khoan"].includes(x.viec)).pop(); return d && d.viec !== "mo-khoan" ? d : null; };
/** lần "trả đủ" này web đã nhận chưa (dòng web-tra-du ghi sau nó) */
const webDaNhan = (so, d) => so.some((x) => x.phieu === d.phieu && x.viec === "web-tra-du" && x.ok && x.luc >= d.luc);

const cuoi = (so, id, viec) => so.filter((x) => x.phieu === id && viec.includes(x.viec)).pop() || null;

/** Các khoản còn nợ (chưa trả đủ, chưa bỏ cọc). Tự xác nhận những khoản đã thấy tiền về kèm đúng SĐT. */
// đợt tạm dừng đưa ra thẻ: ngày bắt đầu và người bấm. Bấm trên web mà web chưa gửi ngày ⇒ tu "" (không đoán là hôm nay)
const tamRa = (td) => ({ luc: td.luc, tu: td.tu ?? isoVN(Date.parse(td.luc)), nguoi: td.nguoi?.ten || "" });
// trạng thái web đọc ở lần hỏi gần nhất (theoWeb): chanTamDung = web sẽ không cho tạm dừng (hết hạn, bảo lưu…) ⇒ ẩn nút
const webTT = new Map();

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
      tamDung: tamRa(td), traDu: { luc: d.luc, nguoi: d.nguoi?.ten || "" } });
  }
  // một giao dịch chỉ dùng cho một khoản
  const daDung = new Set(so.filter((x) => x.gd).map((x) => `${x.gd.ngay} ${x.gd.gio} ${x.gd.tien}`));
  for (const p of mo) {
    // số còn nợ: web là nguồn gốc (khoản đã có hồ sơ); chưa hỏi được web thì theo phiếu
    const ph = { ...p.phieu, conLai: webTT.get(p.id)?.conLai || Number(p.phieu.conLai) }, ngayChot = isoVN(Date.parse(p.luc));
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
        tamDung: tamRa(tamDung), traDu: { luc: d.luc, nguoi: "Máy" } });
      continue;
    }
    const muc = conNgay < 0 ? "qua-han" : conNgay === 0 ? "toi-han" : conNgay <= cd.baoTruoc ? "sap-toi-han" : "chua-toi-han";
    ra.push({
      id: p.id, conv: p.conv, trang: p.trang, nguon: p.nguon, ten: p.ten, nguoi: p.nguoi, dien: ph.thanhToan,
      thanhTien: ph.thanhTien, daTra: ph.daTra, conLai: ph.conLai, han: hanThat, hanTuCaiDat: !ph.hanTraNot && !doiHan, conNgay, muc,
      maHoSo: p.daNoi?.ma || "", tamDung: tamDung?.viec === "tam-dung" ? tamRa(tamDung) : null,
      chanTamDung: webTT.get(p.id)?.chanTamDung || "",
      goiY: khop.slice(0, 2).map((g) => ({ ngay: g.ngay, gio: g.gio, tien: g.tien })), // chỉ khớp số tiền: Sales xem rồi bấm
      deXuat: muc !== "qua-han" ? "" : ph.thanhToan === "mot-phan" ? (tamDung?.viec === "tam-dung" || webTT.get(p.id)?.chanTamDung ? "" : "tam-dung") : "goi-hoac-bo-coc",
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
  if (x.muc === "cho-mo-lai") return `Đã trả đủ · ${x.tamDung.tu ? `khoá tạm dừng từ ${dm(x.tamDung.tu)}` : "Tạm dừng trên web"}, chờ Quản lý mở lại`;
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
async function xacNhan(b, ai) {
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
  if (hd === "tam-dung" && x.chanTamDung) return { loi: x.chanTamDung };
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
  let khoang = hd === "mo-lai" ? { tu: x.tamDung.tu, den: homNay, soNgay: x.tamDung.tu ? Math.max(0, cachNgay(x.tamDung.tu, homNay)) : undefined } : {};
  let tuWeb = homNay;
  if (hd === "tam-dung" || hd === "mo-lai") {
    // web giữ trạng thái khoá và tự tính ngày; web từ chối (đang bảo lưu, chưa kích hoạt, hết hạn…) ⇒ không ghi sổ, đưa nguyên câu của web
    const r = await web("tam-dung", { ma: x.maHoSo, viec: hd === "tam-dung" ? "tam" : "mo", lyDo: "Nợ học phí, quá hạn trả nốt" }, ai);
    if (!r.ok) return { loi: cauWeb(r) };
    if (hd === "tam-dung") tuWeb = r.b.tu || homNay;
    else khoang = { tu: r.b.tu || khoang.tu, den: r.b.den || khoang.den, soNgay: Number(r.b.soNgay ?? khoang.soNgay), hetMoi: r.b.hetMoi || undefined };
  }
  const dong = ghiSo({ viec: hd, phieu: x.id, ma: x.maHoSo || undefined, cach: hd === "tra-du" ? `${ai.vai === "ql" ? "Quản lý" : "Sales"} ${gd ? "xác nhận giao dịch" : "bấm"}` : undefined, gd, lyDo: lyDo || undefined, han: han || undefined,
    tu: hd === "tam-dung" ? tuWeb : khoang.tu, den: khoang.den, soNgay: khoang.soNgay, hetMoi: khoang.hetMoi }, ai);
  if (hd === "tra-du") await dayTraDu();
  return { ok: true, dong };
}

/** Một cửa cho máy chủ: /api/tao-ho-so/tra-not… */
export async function traNot(viecApi, b, ai) {
  if (viecApi === "tra-not") {
    // BÍ THƯ 20/12: web lỗi / tắt thì danh sách vẫn mở, giữ trạng thái cũ, kèm một dòng báo; không hỏi tiếp web trong lượt này (khỏi chờ lâu)
    const soDuoc = (await theoWeb()) && (await docCaiDatWeb());
    const ds = danhSach(); // máy tự xác nhận tiền về ⇒ ghi sổ, rồi đẩy lên web ngay dưới đây (lượt sau đẩy lại nếu web tắt)
    if (soDuoc) await dayTraDu();
    return { viec: viec(ai, ds), tatCa: ai?.vai === "ql" ? ds : undefined, caiDat: caiDat(), the: Object.fromEntries(ds.map((x) => [x.id, cauThe(x)])),
      webLoi: soDuoc ? "" : WEB_CHUA_SO };
  }
  if (viecApi === "tra-not-xac-nhan") return xacNhan(b, ai);
  if (viecApi === "tra-not-cai-dat") return { loi: "Hai ô chính sách trả nốt nay sửa trên web Hồ sơ (tab Sản phẩm & giá)." };
  return { loi: "Không có việc này" };
}
