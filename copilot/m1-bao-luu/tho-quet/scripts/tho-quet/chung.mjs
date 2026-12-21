// 06/12/2026 (thầy chốt "dựng thợ quét", kế hoạch iCloud doi-may/KE-HOACH-THO-QUET.md): phần dùng chung của các lệnh
// chép mã + dữ liệu thẻ giữa M3 (máy làm việc) và M1 (thợ quét đêm) qua iCloud doi-may/tho-quet/. KHÔNG dùng git.
//
//   M3  goiMa       gói MÃ (chỉ phần thợ quét cần, không chìa khoá)       → ma/ma-<giờ>.tgz + .json
//   M3  goiDuLieu   gói DỮ LIỆU thẻ đổi từ lần gói trước (+ danh sách K)  → du-lieu/du-lieu-<giờ>.tgz + .json
//   M1  moGoi       mở gói mã mới nhất + các gói dữ liệu chưa mở vào bản của thợ quét
//   M1  goiKetQua   gói thẻ thợ quét làm trong đêm                         → ket-qua/ket-qua-<ngày>.tgz + bao-cao-<ngày>.json
//   M3  nhanKetQua  nhận kết quả: thẻ M3 mới hơn (hoặc bằng) thì GIỮ M3
//
// Mỗi gói có file .json đi kèm ghi mã băm sha256; file .json chỉ ghi SAU khi gói xong ⇒ bên nhận thấy .json là gói đã đủ,
// băm không khớp (iCloud chưa đồng bộ xong) thì bỏ qua lần này. Ghi file luôn qua file tạm + đổi tên (không bao giờ để file dở).
// Không gửi tin, không đọc/ghi Pancake, không mang chìa khoá (bi-mat*, *.local.env, .env, .clasp.json) qua iCloud.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const GOC_MAC_DINH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".."); // thư mục copilot
export const NOI_MAC_DINH = process.env.THO_QUET_NOI
  || path.join(os.homedir(), "Library", "Mobile Documents", "com~apple~CloudDocs", "doi-may", "tho-quet");

// Mã thợ quét cần (đường làm thẻ + quét đêm + các lệnh này). KHÔNG gói scripts/xuat-hoa-don, apps-script, quyền video…:
// trên M1 thợ quét chạy ở thư mục riêng, không đụng việc hoá đơn / canh thư Dũng / Drive.
export const MA_GOI = ["server", "lib", "data", "scripts/tho-quet", "package.json", "package-lock.json", "tests/tho-quet.test.mjs"];
const BO_MA = /(^|\/)(\.DS_Store|\.git|node_modules|data-private|\.py-lib)(\/|$)|bi-mat|\.local\.env$|(^|\/)\.env(\.|$)|\.clasp\.json$|\.log$|\.tq-tam$/;
export const laFileMa = (rel) => !BO_MA.test(rel) && MA_GOI.some((m) => rel === m || rel.startsWith(m + "/"));

// Dữ liệu thẻ (trong data-private): thẻ bối cảnh + bản tóm chat cũ + danh sách CẦN LƯU Ý.
export const DU_LIEU_THU_MUC = ["the-boi-canh", "lich-su-cu", "luu-y"];
// Nhóm K của quét đêm (CSKH tới hạn nhắc) đọc danh sách nhắc trả bài ⇒ gói kèm mỗi lần. Bên M3 luôn thắng các file này.
export const DU_LIEU_K = ["nhac-tra-bai/bo-dem.json", "nhac-tra-bai/trang-thai.json", "nhac-tra-bai/theo-ngay.json",
  "ho-so-hoc-vien/the-hoc-vien.json", "ho-so-hoc-vien/noi-pancake.json"];
export const laFileK = (rel) => DU_LIEU_K.some((k) => rel === "data-private/" + k);
export const laFileDuLieu = (rel) => !/(^|\/)\.|\.tq-tam$/.test(rel.split("/").pop())
  && (DU_LIEU_THU_MUC.some((d) => rel.startsWith(`data-private/${d}/`)) || laFileK(rel));

// ---------- thời gian (giờ VN) ----------
const vn = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3);
export const ngayVN = (d = new Date()) => vn(d).toISOString().slice(0, 10);
export const tem = (d = new Date()) => vn(d).toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-"); // 20261206-193005

// ---------- tệp ----------
export function docJSON(p, mac = null) { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return mac; } }
export function ghiJSON(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p + ".tq-tam", JSON.stringify(obj, null, 1)); fs.renameSync(p + ".tq-tam", p);
}
export const sha256File = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
/** Liệt kê file (đường tương đối từ `goc`) trong các mục `muc` (thư mục hoặc file), lọc bằng `loc`. */
export function dsFile(goc, muc, loc = () => true) {
  const ra = [];
  const di = (rel) => {
    const p = path.join(goc, rel); let st; try { st = fs.lstatSync(p); } catch { return; }
    if (st.isSymbolicLink()) return;
    if (st.isDirectory()) { for (const t of fs.readdirSync(p).sort()) di(rel ? `${rel}/${t}` : t); return; }
    if (st.isFile() && loc(rel, st)) ra.push(rel);
  };
  for (const m of muc) di(m);
  return ra;
}
/** Vân tay của bộ mã: đổi khi đổi tên / thêm / bớt / sửa nội dung bất kỳ file nào. */
export function vanTay(goc, files) {
  const h = crypto.createHash("sha256");
  for (const f of [...files].sort()) h.update(f + "\0" + sha256File(path.join(goc, f)) + "\n");
  return h.digest("hex");
}
/** Chép file, giữ giờ sửa của bản gốc (để còn so mới/cũ), ghi qua file tạm + đổi tên. */
export function chepDe(nguon, dich) {
  fs.mkdirSync(path.dirname(dich), { recursive: true });
  const st = fs.statSync(nguon);
  fs.copyFileSync(nguon, dich + ".tq-tam"); fs.utimesSync(dich + ".tq-tam", st.atime, st.mtime); fs.renameSync(dich + ".tq-tam", dich);
}
const ENV_TAR = { ...process.env, COPYFILE_DISABLE: "1" }; // macOS: không kèm file ._ (thuộc tính Finder)
export function taoTgz(out, goc, files) {
  if (!files.length) throw new Error("không có file nào để gói");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const ds = out + ".ds.tq-tam"; fs.writeFileSync(ds, files.join("\n") + "\n");
  try { execFileSync("tar", ["-czf", out + ".tq-tam", "-C", goc, "-T", ds], { env: ENV_TAR, stdio: ["ignore", "ignore", "pipe"] }); }
  finally { fs.rmSync(ds, { force: true }); }
  fs.renameSync(out + ".tq-tam", out);
}
export function moTgz(tgz, dich) {
  fs.mkdirSync(dich, { recursive: true });
  execFileSync("tar", ["-xzf", tgz, "-C", dich], { env: ENV_TAR, stdio: ["ignore", "ignore", "pipe"] });
  return dsFile(dich, fs.readdirSync(dich));
}

// ---------- iCloud ----------
/** Tải về các file iCloud đang "chỉ nằm trên mây" (file .ten.icloud) trong thư mục, chờ tối đa `choGiay`. */
export function keoVe(thuMuc, choGiay = 120) {
  if (!fs.existsSync(thuMuc)) return;
  const cho = () => fs.readdirSync(thuMuc).filter((t) => /^\..+\.icloud$/.test(t)).map((t) => t.slice(1, -7));
  let thieu = cho(); if (!thieu.length) return;
  for (const t of thieu) { try { execFileSync("brctl", ["download", path.join(thuMuc, t)], { stdio: "ignore" }); } catch { /* máy không có brctl */ } }
  const het = Date.now() + choGiay * 1000;
  while ((thieu = cho()).length && Date.now() < het) execFileSync("sleep", ["3"]);
}

// ---------- so mới / cũ ----------
/** Thời điểm của một bản dữ liệu: thẻ bối cảnh lấy `luc` (lúc làm thẻ); file khác lấy giờ sửa. */
export function thoiDiem(p, rel) {
  const st = fs.statSync(p);
  if (rel.startsWith("data-private/the-boi-canh/")) { const t = Date.parse(docJSON(p)?.luc); if (Number.isFinite(t)) return t; }
  return st.mtimeMs;
}
/** Bên nhận (`dich`) đã có bản mới hơn hoặc bằng ⇒ "giu"; chưa có ⇒ "moi"; bản đến mới hơn ⇒ "lay". */
export const soSanh = (tDich, tDen) => (tDich == null ? "moi" : tDen > tDich ? "lay" : "giu");

/** Gộp các file dữ liệu đã giải nén ở `tam` vào `goc`. `epK`: file K luôn lấy bản đến (M3 → M1). */
export function gopDuLieu(tam, goc, files, { chiXem = false, epK = false } = {}) {
  const dem = { moi: 0, lay: 0, giu: 0, bo: 0, loi: 0, theLay: 0, theGiu: 0 };
  for (const rel of files) {
    if (!laFileDuLieu(rel)) { dem.bo++; continue; } // không bao giờ ghi ra ngoài phần dữ liệu thẻ
    try {
      const den = path.join(tam, rel), dich = path.join(goc, rel);
      const kq = epK && laFileK(rel) ? "lay" : soSanh(fs.existsSync(dich) ? thoiDiem(dich, rel) : null, thoiDiem(den, rel));
      dem[kq]++;
      if (rel.startsWith("data-private/the-boi-canh/")) { if (kq === "giu") dem.theGiu++; else dem.theLay++; }
      if (kq !== "giu" && !chiXem) chepDe(den, dich);
    } catch { dem.loi++; }
  }
  return dem;
}

// ---------- danh sách gói ----------
/** Các gói đã đủ (có file .json) trong thư mục, cũ → mới. */
export function dsGoi(thuMuc, tienTo) {
  if (!fs.existsSync(thuMuc)) return [];
  return fs.readdirSync(thuMuc).filter((t) => t.startsWith(tienTo + "-") && t.endsWith(".json"))
    .map((t) => ({ ...docJSON(path.join(thuMuc, t), {}), _json: t })).filter((m) => m.ten && m.goiLuc)
    .sort((a, b) => a.goiLuc.localeCompare(b.goiLuc));
}
/** Gói dữ liệu cần mở trên M1: từ gói ĐẦY ĐỦ mới nhất (lần đầu) hoặc mọi gói sau lần mở trước. */
export function chonGoiDuLieu(ds, daMoLuc) {
  if (!daMoLuc) { const i = ds.findLastIndex((m) => m.du); return i < 0 ? { ds: [], loi: "chưa có gói dữ liệu đầy đủ nào (M3 chạy: goi-du-lieu --du)" } : { ds: ds.slice(i) }; }
  const sau = ds.filter((m) => m.goiLuc > daMoLuc);
  // gói đầu tiên chưa mở phải nối liền lần mở trước (mốc của nó ≤ lúc gói lần trước); nếu không là thiếu gói ở giữa
  const hong = sau.length && !sau[0].du && sau[0].mocTruoc && sau[0].mocTruoc > daMoLuc;
  if (hong) { const i = sau.findLastIndex((m) => m.du); if (i >= 0) return { ds: sau.slice(i) }; return { ds: sau, loi: "thiếu gói dữ liệu ở giữa: M3 nên chạy goi-du-lieu --du" }; }
  return { ds: sau };
}
/** Dọn gói cũ do chính lệnh này tạo: mã giữ `giu` gói mới nhất; dữ liệu giữ từ gói ĐẦY ĐỦ mới nhất trở đi (chuỗi phần đổi không đứt). */
export function donGoi(thuMuc, tienTo, giu = 5) {
  const ds = dsGoi(thuMuc, tienTo);
  const bo = tienTo === "du-lieu" ? ds.slice(0, Math.max(0, ds.findLastIndex((m) => m.du))) : ds.slice(0, Math.max(0, ds.length - giu));
  for (const m of bo) { fs.rmSync(path.join(thuMuc, m.ten), { force: true }); fs.rmSync(path.join(thuMuc, m._json), { force: true }); }
  return bo.length;
}

// ---------- khoá máy (chống chạy đôi) ----------
/** "chu" = chỉ M1 (chi-may-chu.sh), "lam-viec" = mọi máy trừ M1 (chi-may-lam-viec.sh). Không có khoá ⇒ coi như sai máy. */
export function dungMay(loai) {
  const f = path.join(os.homedir(), ".local", "bin", loai === "chu" ? "chi-may-chu.sh" : "chi-may-lam-viec.sh");
  try { execFileSync("/bin/zsh", [f, "--kiem"], { stdio: "ignore" }); return true; } catch { return false; }
}

// ================= các việc =================
const TT = (goc) => path.join(goc, "data-private", "tho-quet"); // sổ trạng thái các lệnh (trên mỗi máy)
const ra = (s) => console.log(`[${new Date().toLocaleTimeString("vi-VN")}] ${s}`);

/** M3: gói mã khi mã đổi (hoặc `ep`). */
export function goiMa({ goc = GOC_MAC_DINH, noi = NOI_MAC_DINH, ep = false, log = ra } = {}) {
  const files = dsFile(goc, MA_GOI, (rel) => laFileMa(rel));
  const vt = vanTay(goc, files), cuoi = docJSON(path.join(TT(goc), "goi-ma-cuoi.json"), {});
  if (!ep && cuoi.vanTay === vt) { log(`gói mã: mã không đổi từ ${cuoi.tem}, không gói`); return { khongDoi: true, tem: cuoi.tem }; }
  const t = tem(), thu = path.join(noi, "ma"), ten = `ma-${t}.tgz`;
  taoTgz(path.join(thu, ten), goc, files);
  const lock = path.join(goc, "package-lock.json");
  const m = { loai: "ma", ten, tem: t, goiLuc: new Date().toISOString(), vanTay: vt, sha256: sha256File(path.join(thu, ten)), soFile: files.length,
    tuMay: os.hostname(), khoaGoi: fs.existsSync(lock) ? sha256File(lock) : null };
  ghiJSON(path.join(thu, `ma-${t}.json`), m); ghiJSON(path.join(TT(goc), "goi-ma-cuoi.json"), m);
  const don = donGoi(thu, "ma", 5);
  log(`gói mã: ${ten} · ${files.length} file${don ? ` · dọn ${don} gói cũ` : ""}`);
  return m;
}

/** M3: gói dữ liệu thẻ đổi từ lần gói trước (`du`: gói hết). Danh sách K luôn kèm. */
export function goiDuLieu({ goc = GOC_MAC_DINH, noi = NOI_MAC_DINH, du = false, log = ra } = {}) {
  const batDau = Date.now(), cuoi = docJSON(path.join(TT(goc), "goi-du-lieu-cuoi.json"), {});
  const day = du || !cuoi.moc;
  const moc = day ? 0 : Date.parse(cuoi.moc) - 120e3; // chồng 2 phút cho chắc (file đang ghi dở lúc gói trước)
  const the = dsFile(goc, DU_LIEU_THU_MUC.map((d) => `data-private/${d}`), (rel, st) => laFileDuLieu(rel) && st.mtimeMs > moc);
  const k = DU_LIEU_K.map((x) => `data-private/${x}`).filter((x) => fs.existsSync(path.join(goc, x)));
  const files = [...the, ...k];
  const t = tem(), thu = path.join(noi, "du-lieu"), ten = `du-lieu-${t}.tgz`;
  taoTgz(path.join(thu, ten), goc, files);
  const m = { loai: "du-lieu", ten, tem: t, goiLuc: new Date(batDau).toISOString(), du: day, mocTruoc: day ? null : cuoi.moc,
    sha256: sha256File(path.join(thu, ten)), soFile: files.length, soThe: the.filter((x) => x.startsWith("data-private/the-boi-canh/")).length, tuMay: os.hostname() };
  ghiJSON(path.join(thu, `du-lieu-${t}.json`), m);
  ghiJSON(path.join(TT(goc), "goi-du-lieu-cuoi.json"), { moc: m.goiLuc, tem: t, ten });
  const don = donGoi(thu, "du-lieu");
  log(`gói dữ liệu: ${ten} · ${day ? "ĐẦY ĐỦ" : "phần đổi"} · ${m.soThe} thẻ, ${files.length} file${don ? ` · dọn ${don} gói cũ` : ""}`);
  return m;
}

function layGoi(thu, m) {
  keoVe(thu);
  const p = path.join(thu, m.ten);
  if (!fs.existsSync(p)) throw new Error(`chưa thấy ${m.ten} (iCloud chưa tải xong?)`);
  if (sha256File(p) !== m.sha256) throw new Error(`${m.ten} chưa đủ (mã băm chưa khớp, iCloud đang đồng bộ?)`);
  return p;
}

/** M1: mở gói mã mới nhất + gói dữ liệu chưa mở vào bản của thợ quét (`goc`). */
export function moGoi({ goc = GOC_MAC_DINH, noi = NOI_MAC_DINH, log = ra } = {}) {
  const fTT = path.join(TT(goc), "da-mo.json"), daMo = docJSON(fTT, {}), kq = { luc: new Date().toISOString(), ma: null, duLieu: [], loi: [] };
  const tam = path.join(TT(goc), `tam-mo-${process.pid}`);
  try {
    // 1. mã
    keoVe(path.join(noi, "ma"));
    const ma = dsGoi(path.join(noi, "ma"), "ma").at(-1);
    if (ma && ma.tem !== daMo.ma) {
      try {
        const p = layGoi(path.join(noi, "ma"), ma), d = path.join(tam, "ma");
        const lockTruoc = fs.existsSync(path.join(goc, "package-lock.json")) ? sha256File(path.join(goc, "package-lock.json")) : null;
        const files = moTgz(p, d).filter((rel) => laFileMa(rel));
        for (const rel of files) chepDe(path.join(d, rel), path.join(goc, rel));
        ghiJSON(path.join(goc, "BAN-MA.json"), { tem: ma.tem, goiLuc: ma.goiLuc, vanTay: ma.vanTay, tuMay: ma.tuMay, moLuc: kq.luc });
        daMo.ma = ma.tem; kq.ma = { tem: ma.tem, soFile: files.length, canCaiGoi: !!ma.khoaGoi && ma.khoaGoi !== lockTruoc };
        log(`mở gói mã ${ma.ten}: ${files.length} file${kq.ma.canCaiGoi ? " · package-lock ĐỔI: cần chạy npm ci trong thư mục thợ quét" : ""}`);
      } catch (e) { kq.loi.push(`mã: ${e.message}`); log(`mở gói mã chưa được: ${e.message}`); }
    } else log(`mã: đang dùng bản mới nhất (${daMo.ma ?? "chưa có gói nào"})`);
    // 2. dữ liệu
    keoVe(path.join(noi, "du-lieu"));
    const chon = chonGoiDuLieu(dsGoi(path.join(noi, "du-lieu"), "du-lieu"), daMo.duLieu);
    if (chon.loi) { kq.loi.push(`dữ liệu: ${chon.loi}`); log(`dữ liệu: ${chon.loi}`); }
    for (const m of chon.ds) {
      try {
        const p = layGoi(path.join(noi, "du-lieu"), m), d = path.join(tam, m.tem);
        const dem = gopDuLieu(d, goc, moTgz(p, d), { epK: true });
        daMo.duLieu = m.goiLuc; kq.duLieu.push({ ten: m.ten, ...dem });
        log(`mở gói dữ liệu ${m.ten}: mới ${dem.moi} · lấy ${dem.lay} · giữ bản máy này ${dem.giu}${dem.loi ? ` · lỗi ${dem.loi}` : ""}`);
      } catch (e) { kq.loi.push(`dữ liệu ${m.ten}: ${e.message}`); log(`mở gói dữ liệu chưa được: ${e.message}`); break; } // dừng để không nhảy cóc gói
    }
  } finally { fs.rmSync(tam, { recursive: true, force: true }); ghiJSON(fTT, daMo); }
  ghiJSON(path.join(TT(goc), "mo-goi-cuoi.json"), kq);
  return kq;
}

/** M1: gói thẻ thợ quét làm trong đêm (file dữ liệu sửa từ lúc thợ quét khởi động). */
export function goiKetQua({ goc = GOC_MAC_DINH, noi = NOI_MAC_DINH, log = ra } = {}) {
  const ds = fs.existsSync(TT(goc)) ? fs.readdirSync(TT(goc)).filter((t) => /^bao-cao-\d{4}-\d{2}-\d{2}\.json$/.test(t)).sort() : [];
  if (!ds.length) { log("gói kết quả: chưa có báo cáo đêm nào"); return null; }
  const fBC = path.join(TT(goc), ds.at(-1)), bc = docJSON(fBC);
  if (bc.goi) { log(`gói kết quả: báo cáo ${bc.ngay} đã gói rồi (${bc.goi.ten ?? "không có thẻ mới"})`); return bc; }
  const moc = Date.parse(bc.khoiDong);
  const files = dsFile(goc, DU_LIEU_THU_MUC.map((d) => `data-private/${d}`), (rel, st) => laFileDuLieu(rel) && st.mtimeMs >= moc);
  const thu = path.join(noi, bc.thu ? "ket-qua-thu" : "ket-qua"), ten = `ket-qua-${bc.ngay}.tgz`;
  let goi = { ten: null, soFile: 0, soThe: 0 };
  if (files.length) {
    taoTgz(path.join(thu, ten), goc, files);
    goi = { ten, sha256: sha256File(path.join(thu, ten)), soFile: files.length, soThe: files.filter((x) => x.startsWith("data-private/the-boi-canh/")).length };
  }
  const ra2 = { ...bc, goi: { ...goi, goiLuc: new Date().toISOString() } };
  ghiJSON(path.join(thu, `bao-cao-${bc.ngay}.json`), ra2); ghiJSON(fBC, ra2);
  log(`gói kết quả ${bc.ngay}${bc.thu ? " (CHẠY THỬ, để riêng)" : ""}: ${goi.soThe} thẻ, ${goi.soFile} file → ${path.basename(thu)}/`);
  return ra2;
}

/** M3: nhận kết quả đêm (thẻ M3 mới hơn hoặc bằng thì giữ M3). `thu`: đọc thư mục chạy thử. `chiXem`: chỉ đếm, không ghi. */
export function nhanKetQua({ goc = GOC_MAC_DINH, noi = NOI_MAC_DINH, thu = false, chiXem = false, log = ra } = {}) {
  const thuMuc = path.join(noi, thu ? "ket-qua-thu" : "ket-qua"), fTT = path.join(TT(goc), thu ? "da-nhan-thu.json" : "da-nhan.json");
  keoVe(thuMuc);
  const daNhan = docJSON(fTT, { ngay: [] }), ketQua = [];
  const ds = fs.existsSync(thuMuc) ? fs.readdirSync(thuMuc).filter((t) => /^bao-cao-\d{4}-\d{2}-\d{2}\.json$/.test(t)).sort() : [];
  const tam = path.join(TT(goc), `tam-nhan-${process.pid}`);
  try {
    for (const t of ds) {
      const bc = docJSON(path.join(thuMuc, t)); if (!bc?.ngay || !bc.goi || (!chiXem && daNhan.ngay.includes(bc.ngay))) continue;
      const kq = { ngay: bc.ngay, coQuet: bc.coQuet, chi: bc.chi ?? null, luc: new Date().toISOString(), chiXem };
      try {
        if (bc.goi.ten) {
          const p = layGoi(thuMuc, bc.goi), d = path.join(tam, bc.ngay);
          Object.assign(kq, gopDuLieu(d, goc, moTgz(p, d), { chiXem }));
        }
        if (!chiXem) { daNhan.ngay.push(bc.ngay); ghiJSON(path.join(TT(goc), `nhan-${bc.ngay}${thu ? "-thu" : ""}.json`), kq); }
        log(`${chiXem ? "xem" : "nhận"} kết quả ${bc.ngay}: thẻ lấy từ M1 ${kq.theLay ?? 0} · thẻ giữ bản M3 ${kq.theGiu ?? 0} · file mới ${kq.moi ?? 0} · lỗi ${kq.loi ?? 0}`);
      } catch (e) { kq.loiGoi = e.message; log(`nhận kết quả ${bc.ngay} chưa được: ${e.message}`); }
      ketQua.push(kq);
    }
  } finally { fs.rmSync(tam, { recursive: true, force: true }); if (!chiXem) ghiJSON(fTT, daNhan); }
  if (!ketQua.length) log("nhận kết quả: không có kết quả mới");
  return ketQua;
}
