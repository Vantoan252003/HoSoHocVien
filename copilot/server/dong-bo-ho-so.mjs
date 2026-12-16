// 28/11: đồng bộ sheet HỒ SƠ HỌC VIÊN thật → web Hồ sơ, Đăng ký ca, thẻ học viên trên Pancake (một chiều, CHỈ ĐỌC sheet).
// Tiện ích Trợ lý (đã đăng nhập Google trong Chrome của thầy) tải sheet dạng .xlsx rồi gửi về đây; máy chủ cất file, giữ bản cũ, dựng lại dữ liệu.
// Không ghi gì vào sheet. Không ghi log nội dung học viên (chỉ số đếm, thời gian).
import { spawn } from "node:child_process";
import { writeFileSync, readFileSync, existsSync, mkdirSync, readdirSync, unlinkSync, copyFileSync, renameSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const COPILOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const GOC = join(COPILOT, "..");
const FILE_GOC = join(GOC, "HỒ SƠ HỌC VIÊN PIANO ONLINE 2026.xlsx");
const KHO = join(COPILOT, "data-private", "ho-so-hoc-vien", "sheet-tai-ve"); mkdirSync(KHO, { recursive: true });
const TT = join(COPILOT, "data-private", "ho-so-hoc-vien", "dong-bo.json");
const PY_LIB = join(COPILOT, ".py-lib");
const GIU = 7; // giữ 7 bản tải gần nhất

let tt = existsSync(TT) ? JSON.parse(readFileSync(TT, "utf8")) : { lanCuoi: null, ketQua: null, loi: null };
tt.dang = false;
// 06/12 (chat CỔNG M1–M3 giao, thầy duyệt): Hồ sơ đứng từ 02/12, Đăng ký ca từ 28/11 mà không ai biết, vì lý do tải hỏng chỉ nằm trong
// bộ nhớ tiện ích. Giờ: tiện ích báo về sau MỖI lần thử tải (ghiTaiSheet), máy chủ ghi log; sheet nào hỏng hoặc quá 26 giờ chưa đồng bộ
// thì có một dòng cảnh báo (canhDongBo) — web Hồ sơ đọc dong-bo.json, khung Trợ lý đọc /api/ho-so/dong-bo, cả hai chỉ hiện cho quản lý.
const TEN_SHEET = { hoSo: "Hồ sơ", ca: "Đăng ký ca", sales: "Sales LEGATO" };
const CU_GIO = 26; // mỗi sáng sau 7:00 tải một lần ⇒ quá 26 giờ là đã lỡ ít nhất một buổi sáng
const p2 = (n) => String(n).padStart(2, "0");
const gioVN = (iso) => { const d = new Date(Date.parse(iso) + 7 * 3600e3); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())} ${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}`; };
const oCua = (t, k) => (k === "hoSo" ? t : t[k] || {});
export function canhDongBo(t, bay = Date.now()) {
  const ra = [];
  for (const k of Object.keys(TEN_SHEET)) {
    const o = oCua(t, k), tot = o.lanCuoi || null;
    const sau = (x) => x && (!tot || Date.parse(x) > Date.parse(tot)); // lỗi xảy ra SAU lần tốt cuối mới tính
    const ly = (t.tai?.[k] && sau(t.tai.luc) ? t.tai[k] : null) || (o.loi && sau(o.loiTu) ? o.loi : null);
    const cu = !tot || bay - Date.parse(tot) > CU_GIO * 3600e3;
    if (!ly && !cu) continue;
    const vi = ly || (t.tai?.luc && sau(t.tai.luc) ? "tiện ích tải được nhưng máy chủ chưa nhận" : "tiện ích Trợ lý chưa thử tải (Chrome trên máy chủ có đang mở không?)");
    ra.push({ k, txt: `Sheet ${TEN_SHEET[k]} ${tot ? "chưa đồng bộ được từ " + gioVN(tot) : "chưa đồng bộ lần nào"}: ${String(vi).replace(/[.\s]+$/, "")}.` });
  }
  return ra;
}
const ghiTT = () => writeFileSync(TT, JSON.stringify({ ...tt, canh: canhDongBo(tt) }, null, 1));
// cảnh báo "quá 26 giờ" tự tới theo đồng hồ, không cần sự kiện ⇒ 10 phút xem lại một lần, đổi thì ghi file cho web đọc
let canhCu = JSON.stringify(canhDongBo(tt));
setInterval(() => { const c = JSON.stringify(canhDongBo(tt)); if (c !== canhCu) { canhCu = c; ghiTT(); } }, 10 * 60e3).unref();

export const trangThaiDongBo = () => ({ ...tt, canh: canhDongBo(tt) });
// j = { hoSo, ca, sales }: null = tải được, chữ = lý do tải hỏng. KHÔNG có dữ liệu sheet trong đây.
export function ghiTaiSheet(j, ai, log) {
  const s = (v) => (v == null || v === "" ? null : String(v).replace(/\s+/g, " ").slice(0, 200));
  tt.tai = { luc: new Date().toISOString(), ai: String(ai || "tự động").slice(0, 40), hoSo: s(j?.hoSo), ca: s(j?.ca), sales: s(j?.sales) };
  ghiTT();
  const hong = Object.keys(TEN_SHEET).filter((k) => tt.tai[k]);
  if (hong.length) log(`tải sheet (${tt.tai.ai}) hỏng: ` + hong.map((k) => `${TEN_SHEET[k]} — ${tt.tai[k]}`).join("; "));
  return { ok: true, canh: canhDongBo(tt) };
}

// 13/12 (chat CSKH): nối mã khoá ↔ hội thoại Pancake (noi-pancake.json) phải làm mới mỗi lần dựng hồ sơ.
// Trước đây bước này không nằm trong lượt đồng bộ ⇒ file đứng ở 30/11, 273/285 hồ sơ mới không có hội thoại cho Trợ lý.
// Chỉ đọc file sẵn có (bản quét Pancake + thieu-ma-quet + noi-them), ~1 giây. Lỗi thì bỏ qua, dùng bản nối cũ.
async function noiPancake(log) {
  try { await chay("python3", ["demo/noi-pancake-ho-so.py"]); }
  catch (e) { (log || console.error)(`nối hồ sơ ↔ hội thoại Pancake: LỖI, dùng bản nối cũ · ${String(e.message || e).slice(0, 160)}`); }
}
function chay(lenh, args) {
  return new Promise((ok, bad) => {
    const p = spawn(lenh, args, { cwd: GOC });
    let ra = "";
    p.stdout.on("data", (d) => { ra += d; }); p.stderr.on("data", (d) => { ra += d; });
    p.on("close", (c) => (c === 0 ? ok(ra) : bad(new Error(`${args.find((x) => x.endsWith(".py"))} lỗi: ${ra.trim().split("\n").pop().slice(0, 200)}`))));
  });
}

// 29/11 thầy: Đã/Không gia hạn KHÔNG AI GHI, máy tự đọc Pancake. Sau mỗi lần dựng lại thì đọc dấu hiệu gia hạn (chỉ đọc Pancake,
// chạy nền vài phút). Web Hồ sơ mở qua 127.0.0.1 tự đọc lại gia-han.json, không phải dựng lại.
let docGH = false;
function docGiaHanNen(log) {
  if (docGH) return; docGH = true;
  const p = spawn(process.execPath, ["copilot/scripts/ho-so/gia-han-pancake.mjs"], { cwd: GOC });
  let cuoi = ""; p.stdout.on("data", (d) => { cuoi = String(d).trim().split("\n").pop(); }); p.stderr.on("data", () => {});
  p.on("close", (c) => { docGH = false; log(c === 0 ? `gia hạn từ Pancake: ${cuoi.slice(0, 160)}` : "gia hạn từ Pancake: lỗi khi đọc"); docTienDoNen(log); });
}
// 11/12: nhắc lần 1 cho học viên đã có khoá mới chọn kiểu A/B theo lần trả bài gần nhất (tien-do.json) ⇒ đọc lại tiến độ bài mỗi ngày
// sau gia hạn (chỉ đọc Pancake, chỉ hội thoại có tin mới).
let docTD = false;
function docTienDoNen(log) {
  if (docTD) return; docTD = true;
  const p = spawn(process.execPath, ["copilot/scripts/ho-so/tien-do-bai.mjs", "--moi"], { cwd: GOC });
  let cuoi = ""; p.stdout.on("data", (d) => { cuoi = String(d).trim().split("\n").pop(); }); p.stderr.on("data", () => {});
  p.on("close", (c) => { docTD = false; log(c === 0 ? `tiến độ bài: ${cuoi.slice(0, 160)}` : "tiến độ bài: lỗi khi đọc"); docTagDHNen(log); });
}
// 12/12 thầy: danh sách được lên Khoá Đồng Hành = hội thoại page lớn mang tag Đồng hành. Đọc lại mỗi lượt đồng bộ, sau tiến độ bài
// (chỉ đọc Pancake, ~15 lượt gọi). Ghi dong-hanh/duoc-len.json + ho-so-hoc-vien/dong-hanh.json; web đọc lại sau 5 phút.
// Kết quả bất thường (0 mã, tụt hơn nửa) thì máy giữ file cũ và thoát mã 1.
let docDH = false;
function docTagDHNen(log) {
  if (docDH) return; docDH = true;
  const p = spawn(process.execPath, ["copilot/scripts/ho-so/tag-dong-hanh.mjs", "--tu-icloud"], { cwd: GOC }); // lấy kết quả M1, M1 chưa gửi thì tự đọc
  let cuoi = ""; p.stdout.on("data", (d) => { cuoi = String(d).trim().split("\n").pop(); }); p.stderr.on("data", () => {});
  p.on("close", (c) => { docDH = false; log(c === 0 ? `tag Đồng hành: ${cuoi.slice(0, 160)}` : `tag Đồng hành: ${c === 2 ? "trong giờ đêm, bỏ qua" : "giữ danh sách cũ — " + cuoi.slice(0, 140)}`); });
}

// buf: nội dung .xlsx; ai: ai bấm / "tự động"
export function kiemFile(buf) {
  if (tt.dang) return "Đang đồng bộ, chờ chút.";
  if (!buf || buf.length < 1e6 || buf[0] !== 0x50 || buf[1] !== 0x4b) return "File tải về không phải sheet Excel (có thể Google bắt đăng nhập lại).";
  return null;
}
// 28/11 thầy gửi link sheet Đăng ký ca: tải mỗi sáng cùng lúc với Hồ sơ. Kiểm file bằng nap-ca-that.py (đọc được tab tháng
// thì mới nhận), cất bản tải, chép ra thư mục dự án với tên mới nhất (nap-ca-that.py lấy file Đăng ký ca mới nhất).
const FILE_CA = join(GOC, "Đăng ký ca - Team GV sửa bài Piano online (2026) (tự tải).xlsx");
export function kiemFileCa(buf) {
  if (tt.dang) return "Đang đồng bộ, chờ chút.";
  if (!buf || buf.length < 2e5 || buf[0] !== 0x50 || buf[1] !== 0x4b) return "File Đăng ký ca tải về không phải sheet Excel (có thể Google bắt đăng nhập lại).";
  return null;
}
// conHoSo: tiện ích sắp gửi tiếp sheet Hồ sơ (sẽ dựng lại cả hai) → ở đây chỉ cất file, không dựng lại.
export async function dongBoCa(buf, ai, conHoSo, log) {
  const luc = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const moi = join(KHO, `DANG-KY-CA_${luc}.xlsx`);
  writeFileSync(moi, buf);
  for (const f of readdirSync(KHO).filter((x) => x.startsWith("DANG-KY-CA_")).sort().slice(0, -GIU)) unlinkSync(join(KHO, f));
  tt.ca = tt.ca || {};
  try {
    const ra = await chay("python3", ["demo/nap-ca-that.py", moi]);
    const n = (ra.match(/ngày thứ (-?\d+)/) || [])[1];
    if (n == null) throw new Error("không đọc được tab tháng trong sheet Đăng ký ca");
    copyFileSync(moi, FILE_CA);
    Object.assign(tt.ca, { lanCuoi: new Date().toISOString(), homNay: +n, loi: null, ai });
    log(`đồng bộ đăng ký ca (${ai}): sheet tới ngày thứ ${n} kể từ 02/11`);
  } catch (e) {
    Object.assign(tt.ca, { loi: String(e.message || e).slice(0, 300), loiTu: new Date().toISOString() });
    ghiTT(); log(`đồng bộ đăng ký ca (${ai}): lỗi`);
    return { loi: tt.ca.loi };
  }
  ghiTT();
  if (!conHoSo) dungLai(ai, log); // chỉ có sheet ca mới: dựng lại từ sheet Hồ sơ đang có
  return trangThaiDongBo();
}
// 29/11 thầy: sheet Sales LEGATO (CHỈ ĐỌC) tải mỗi sáng cùng 2 sheet kia → đơn ONLINE cho tab "Chờ hồ sơ" (đã chốt mà chưa có hồ sơ)
// + SĐT theo Gmail. Chỉ cất file và đọc ra don-sales.json / sdt-sales.json; dựng lại web do lần gửi sheet Hồ sơ ngay sau đó làm.
const FILE_SALES = join(COPILOT, "data-private", "ho-so-hoc-vien", "sales-legato.xlsx");
export function kiemFileSales(buf) {
  if (!buf || buf.length < 1e6 || buf[0] !== 0x50 || buf[1] !== 0x4b) return "File Sales LEGATO tải về không phải sheet Excel (có thể Google bắt đăng nhập lại).";
  return null;
}
export async function dongBoSales(buf, ai, conHoSo, log) {
  tt.sales = tt.sales || {};
  const tam = FILE_SALES + ".tai.xlsx";
  writeFileSync(tam, buf);
  try {
    const ra = await chay("python3", ["-I", "demo/nap-don-sales.py", tam, PY_LIB]);
    if (existsSync(FILE_SALES)) copyFileSync(FILE_SALES, join(KHO, "SALES-truoc.xlsx")); // giữ 1 bản trước (file lớn)
    renameSync(tam, FILE_SALES);
    await chay("python3", ["-I", "demo/gom-sdt-sales.py", PY_LIB]);
    const n = (ra.match(/Đơn Sales: (\d+) đơn/) || [])[1];
    Object.assign(tt.sales, { lanCuoi: new Date().toISOString(), don: n ? +n : null, loi: null, ai });
    log(`đồng bộ Sales LEGATO (${ai}): ${n} đơn`);
  } catch (e) {
    if (existsSync(tam)) unlinkSync(tam);
    Object.assign(tt.sales, { loi: String(e.message || e).slice(0, 300), loiTu: new Date().toISOString() });
    ghiTT(); log(`đồng bộ Sales LEGATO (${ai}): lỗi`);
    // don-sales.json cũ vẫn giữ nguyên, web dùng đơn của lần tải trước
    return { loi: tt.sales.loi };
  }
  ghiTT();
  if (!conHoSo && !tt.dang) dungLai(ai, log);
  return trangThaiDongBo();
}
async function dungLai(ai, log) {
  tt.dang = true; tt.batDau = new Date().toISOString();
  try {
    await chay("python3", ["demo/dong-bo-nhan-su.py"]);
    await noiPancake(log);
    await chay("python3", ["-I", "demo/nap-ho-so-that.py", FILE_GOC, PY_LIB]);
    await chay("python3", ["demo/lam-ban-cho-gv.py"]);
    await chay("python3", ["demo/lam-ban-gui-gv-that.py"]);
    log(`dựng lại sau khi tải sheet Đăng ký ca (${ai})`);
  } catch (e) { tt.ca = tt.ca || {}; tt.ca.loi = String(e.message || e).slice(0, 300); tt.ca.loiTu = new Date().toISOString(); }
  finally { tt.dang = false; ghiTT(); docGiaHanNen(log); }
}

export async function dongBoHoSo(buf, ai, log) {
  tt.dang = true; tt.batDau = new Date().toISOString(); tt.ai = ai; tt.loi = null;
  const luc = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const moi = join(KHO, `HO-SO-2026_${luc}.xlsx`);
  writeFileSync(moi, buf);
  for (const f of readdirSync(KHO).filter((x) => x.startsWith("HO-SO-2026_")).sort().slice(0, -GIU)) unlinkSync(join(KHO, f));
  const t0 = Date.now();
  try {
    await noiPancake(log);
    const nap = await chay("python3", ["-I", "demo/nap-ho-so-that.py", moi, PY_LIB]);
    // Nạp được rồi mới thay file gốc ở thư mục dự án (bản đầu tiên trước khi đồng bộ được giữ lại 1 lần).
    const truoc = join(KHO, "ban-goc-truoc-dong-bo.xlsx");
    if (existsSync(FILE_GOC) && !existsSync(truoc)) renameSync(FILE_GOC, truoc);
    copyFileSync(moi, FILE_GOC);
    await chay("python3", ["demo/dong-bo-nhan-su.py"]);
    await chay("python3", ["demo/lam-ban-cho-gv.py"]);
    await chay("python3", ["demo/lam-ban-gui-gv-that.py"]);
    const dem = (re) => (nap.match(re) || [])[1] || null;
    tt.ketQua = { hoSo: dem(/Số hồ sơ nạp: (\d+)/), ngaySheet: dem(/Ngày xuất sheet: ([\d/]+)/), the: dem(/Thẻ học viên cho Trợ lý: (\d+) mã/), giay: Math.round((Date.now() - t0) / 1000) };
    tt.lanCuoi = new Date().toISOString();
    log(`đồng bộ hồ sơ (${ai}): ${tt.ketQua.hoSo} hồ sơ, sheet ngày ${tt.ketQua.ngaySheet}, ${tt.ketQua.giay}s`);
  } catch (e) {
    tt.loi = String(e.message || e).slice(0, 300);
    tt.loiTu = new Date().toISOString();
    log(`đồng bộ hồ sơ (${ai}): lỗi`);
  } finally { tt.dang = false; ghiTT(); docGiaHanNen(log); }
  return trangThaiDongBo();
}

export const docThan = (req, max = 60e6) => new Promise((ok, bad) => {
  const ds = []; let n = 0;
  req.on("data", (c) => { n += c.length; if (n > max) { req.destroy(); bad(new Error("File quá lớn")); } else ds.push(c); });
  req.on("end", () => ok(Buffer.concat(ds))); req.on("error", bad);
});
