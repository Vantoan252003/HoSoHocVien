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
const ghiTT = () => writeFileSync(TT, JSON.stringify(tt, null, 1));

export const trangThaiDongBo = () => ({ ...tt });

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
  p.on("close", (c) => { docGH = false; log(c === 0 ? `gia hạn từ Pancake: ${cuoi.slice(0, 160)}` : "gia hạn từ Pancake: lỗi khi đọc"); });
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
