// KHO TIN CHUNG — CHUYỂN M1 → M3 qua iCloud doi-may/kho-tin/ (không dùng git, không mang chìa khoá).
//   M1  goi   : gom phần mới ghi (ra/*.jsonl) ⇒ gui-ve/<giờ>-M1.jsonl.gz + gui-ve/<giờ>-M1.json (mã băm, số dòng). File .json ghi SAU ⇒
//               bên nhận thấy .json là gói đã đủ. Ghi nhịp tim nhip-M1.json (M3 biết M1 còn sống).
//   M3  nhan  : nhập mọi gói trong gui-ve/ vào kho M3 (gộp theo mã tin ⇒ nhập lại một gói không sinh trùng), nhập xong thì XOÁ gói
//               khỏi iCloud (BÍ THƯ chốt 13/12: bản chính ở M3, M1 chỉ giữ bản đệm). Băm lệch (iCloud chưa tải xong) ⇒ lần sau.
// Đã nhập rồi (da-nhan.json) mà gói còn đó (xoá lỗi) ⇒ xoá nốt, không nhập lại.
// Gói chỉ có tin + mốc đọc của hội thoại trong phạm vi học viên. Dữ liệu này là riêng tư: chỉ nằm ở iCloud của thầy + data-private.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { khoDir, noiDir, docJSON, ghiJSON, tem, mayNay, sleep } from "./cau-hinh.mjs";
import { cat, docMeta, gopMeta, fileMeta } from "./kho.mjs";

export const THU_MUC_GOI = "gui-ve";
const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");

export async function goi({ log = () => {} } = {}) {
  const ra = path.join(khoDir(), "ra"), dang = path.join(ra, "dang-goi");
  fs.mkdirSync(dang, { recursive: true });
  for (const f of fs.readdirSync(ra).filter((f) => f.endsWith(".jsonl"))) fs.renameSync(path.join(ra, f), path.join(dang, f));
  const ds = fs.readdirSync(dang).filter((f) => f.endsWith(".jsonl")).sort();
  let ketQua = null;
  if (ds.length) {
    await sleep(1000); // tiến trình khác có thể đang ghi nốt một dòng vào file vừa đổi tên
    const buf = Buffer.concat(ds.map((f) => fs.readFileSync(path.join(dang, f))));
    const soDong = buf.toString("utf8").split("\n").filter(Boolean).length;
    const gz = zlib.gzipSync(buf, { level: 9 });
    const ten = `${tem()}-${mayNay()}`, dGoi = path.join(noiDir(), THU_MUC_GOI);
    fs.mkdirSync(dGoi, { recursive: true });
    fs.writeFileSync(path.join(dGoi, ten + ".jsonl.gz.kt-tam"), gz); fs.renameSync(path.join(dGoi, ten + ".jsonl.gz.kt-tam"), path.join(dGoi, ten + ".jsonl.gz"));
    ghiJSON(path.join(dGoi, ten + ".json"), { ten, may: mayNay(), luc: Date.now(), soDong, bytes: gz.length, sha256: sha(gz) });
    for (const f of ds) fs.unlinkSync(path.join(dang, f));
    ketQua = { ten, soDong, kb: Math.round(gz.length / 1024) };
    log(`gói ${ten}: ${soDong} dòng, ${ketQua.kb} KB`);
  }
  return ketQua;
}

/** Nhịp tim: M1 ghi sau mỗi lượt. `them` = số liệu ngắn (không có dữ liệu học viên). */
export function ghiNhip(them = {}) { ghiJSON(path.join(noiDir(), `nhip-${mayNay()}.json`), { may: mayNay(), luc: Date.now(), ...them }); }
export const docNhip = (may = "M1") => docJSON(path.join(noiDir(), `nhip-${may}.json`), null);

function taiVe(p) { try { execFileSync("/usr/bin/brctl", ["download", p], { stdio: "ignore", timeout: 20e3 }); } catch { /* không phải iCloud / đã có */ } }

/** Áp một gói (các dòng) vào kho máy này. Hàm có bài kiểm. */
export function apDung(dong) {
  const theo = new Map();
  for (const x of dong) {
    if (!x?.c || !x?.p) continue;
    const k = x.p + "\0" + x.c; if (!theo.has(k)) theo.set(k, { p: x.p, c: x.c, tin: [], meta: null });
    const h = theo.get(k);
    if (x.m) h.tin.push(x.m);
    if (x.meta) h.meta = h.meta ? gopMeta(h.meta, x.meta) : { ...x.meta };
  }
  let tin = 0;
  for (const h of theo.values()) {
    const m = h.meta || {};
    if (!h.tin.length && !m.docLuc && !docMeta(h.p, h.c)) { // chỉ có tag/giờ cho hội thoại M3 chưa có ⇒ ghi meta trơn
      ghiJSON(fileMeta(h.p, h.c), { conv: h.c, page: h.p, ...m }); continue;
    }
    const { du, hoTrong, docLuc, nguon, ...them } = m;
    tin += cat(h.p, h.c, h.tin, { them: Object.keys(them).length || docLuc ? them : null, het: !!du, hoTrong: !!hoTrong, nguon: nguon || "M1", luc: docLuc || Date.now() });
  }
  return { hoiThoai: theo.size, tin };
}

export async function nhan({ log = () => {}, giuGoi = false } = {}) {
  const dGoi = path.join(noiDir(), THU_MUC_GOI); if (!fs.existsSync(dGoi)) return { goi: 0 };
  const pDa = path.join(khoDir(), "da-nhan.json"), da = docJSON(pDa, { ten: [] }), daSet = new Set(da.ten);
  const kq = { goi: 0, tin: 0, cho: 0 };
  for (const f of fs.readdirSync(dGoi).filter((f) => /^\d{8}-\d{6}-M\d\.json$/.test(f)).sort()) {
    const m = docJSON(path.join(dGoi, f)); if (!m?.ten || m.may === mayNay()) continue;
    if (daSet.has(m.ten)) { if (!giuGoi) for (const x of [f, m.ten + ".jsonl.gz"]) try { fs.unlinkSync(path.join(dGoi, x)); } catch { /* */ } continue; }
    const pGz = path.join(dGoi, m.ten + ".jsonl.gz"); taiVe(pGz);
    let gz; try { gz = fs.readFileSync(pGz); } catch { kq.cho++; continue; }
    if (sha(gz) !== m.sha256) { kq.cho++; log(`gói ${m.ten} chưa tải xong (băm lệch) ⇒ lần sau`); continue; } // gộp theo mã tin ⇒ thứ tự gói không quan trọng
    const dong = zlib.gunzipSync(gz).toString("utf8").split("\n").filter(Boolean).map((s) => { try { return JSON.parse(s); } catch { return null; } });
    const r = apDung(dong);
    kq.goi++; kq.tin += r.tin; da.ten.push(m.ten); daSet.add(m.ten);
    ghiJSON(pDa, { ten: da.ten.slice(-5000), luc: Date.now() });
    if (!giuGoi) for (const x of [f, m.ten + ".jsonl.gz"]) try { fs.unlinkSync(path.join(dGoi, x)); } catch { /* đã xoá */ }
  }
  if (kq.goi) try { ghiJSON(path.join(noiDir(), `da-nhan-${mayNay()}.json`), { ten: da.ten.slice(-500), luc: Date.now() }); } catch { /* iCloud chưa sẵn */ }
  return kq;
}

// ---------- chép MÃ kho tin M3 → M1 (chỉ file .mjs/.md/.plist trong copilot/kho-tin, không dữ liệu, không chìa khoá) ----------
export function goiMa({ log = () => {} } = {}) {
  const goc = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."); // .../copilot
  const ds = [];
  const di = (rel) => { for (const t of fs.readdirSync(path.join(goc, rel)).sort()) {
    const r = `${rel}/${t}`, st = fs.lstatSync(path.join(goc, r));
    if (st.isDirectory()) di(r); else if (st.isFile() && /\.(mjs|md|plist|sh)$/.test(t) && !/bi-mat|\.env/.test(t)) ds.push(r);
  } };
  di("kho-tin");
  const ten = `kho-tin-ma-${tem()}`, dMa = path.join(noiDir(), "ma"); fs.mkdirSync(dMa, { recursive: true });
  const out = path.join(dMa, ten + ".tgz");
  execFileSync("tar", ["-czf", out + ".kt-tam", "-C", goc, ...ds], { env: { ...process.env, COPYFILE_DISABLE: "1" } });
  fs.renameSync(out + ".kt-tam", out);
  ghiJSON(path.join(dMa, ten + ".json"), { ten, luc: Date.now(), soFile: ds.length, sha256: sha(fs.readFileSync(out)) });
  log(`gói mã ${ten}: ${ds.length} file`);
  return { ten, soFile: ds.length };
}
/** M1: mở gói mã mới nhất vào thư mục copilot của máy này (kiểm mã băm trước). */
export function moMa({ log = () => {} } = {}) {
  const dMa = path.join(noiDir(), "ma"), goc = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
  const m = fs.readdirSync(dMa).filter((f) => /^kho-tin-ma-.*\.json$/.test(f)).sort().map((f) => docJSON(path.join(dMa, f))).filter(Boolean).at(-1);
  if (!m) throw new Error("chưa có gói mã");
  const p = path.join(dMa, m.ten + ".tgz"); taiVe(p);
  if (sha(fs.readFileSync(p)) !== m.sha256) throw new Error(`gói ${m.ten} chưa tải xong (băm lệch), thử lại sau`);
  execFileSync("tar", ["-xzf", p, "-C", goc]);
  ghiJSON(path.join(goc, "kho-tin", "BAN-MA.json"), { ten: m.ten, mo: Date.now() });
  log(`đã mở ${m.ten} (${m.soFile} file) vào ${goc}/kho-tin`);
  return m;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const lenh = process.argv[2], log = (s) => console.log(`${new Date().toLocaleTimeString("vi-VN")} ${s}`);
  if (lenh === "goi") log(JSON.stringify(await goi({ log })));
  else if (lenh === "nhan") log(JSON.stringify(await nhan({ log })));
  else if (lenh === "goi-ma") goiMa({ log });
  else if (lenh === "mo-ma") moMa({ log });
  else console.log("dùng: node kho-tin/chuyen.mjs goi | nhan | goi-ma | mo-ma");
}
