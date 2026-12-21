// 12/12/2026 thầy chốt: "Cách tốt nhất là xác định những tay nào có tag đồng hành trong pancake page lớn là ổn".
// Máy đọc các hội thoại page lớn đang mang tag Đồng hành, tìm mã khoá của từng người rồi ghi danh sách được lên
// vào data-private/dong-hanh/duoc-len.json. Web Hồ sơ (nap-ho-so-that.py) đọc file này để gắn huy hiệu ★ Đồng Hành.
// CHỈ ĐỌC Pancake: không gửi tin, không gắn/tháo tag, không ghi ghi chú, không đổi trạng thái đọc.
// Chỉ ghi mã khoá, mã hội thoại và số đếm; không ghi tên, Gmail, SĐT hay chữ tin nhắn. Màn hình chỉ in số đếm.
//
// 12/12 thầy: "sao ko giao cho M1 luôn" ⇒ hai chế độ:
//   M1 (máy 24/7):  node scripts/ho-so/tag-dong-hanh.mjs --m1
//       đọc Pancake, ghi kết quả thô (mã hội thoại + mã khoá trong ghi chú Pancake) vào iCloud doi-may/dong-hanh/tag-dh-m1.json.
//       M1 không cần hồ sơ: việc ghép với hồ sơ làm ở M3.
//   M3 (lượt đồng bộ sáng, server/dong-bo-ho-so.mjs):  node scripts/ho-so/tag-dong-hanh.mjs --tu-icloud
//       lấy kết quả M1 nếu còn mới (dưới 30 giờ); M1 chưa gửi thì M3 tự đọc Pancake thay, để huy hiệu không bị trễ.
//   Không tham số: M3 tự đọc Pancake.
// Không đọc Pancake trong 01:00–07:00 (thoát mã 2), trừ khi thêm --dem.
// Ra 0 mã hoặc số hội thoại có mã tụt hơn nửa so với lần trước ⇒ giữ file cũ, thoát mã 1 (--ep: vẫn ghi).
// Mỗi lần chạy ghi một dòng vào data-private/dong-hanh/nhat-ky.jsonl (chỉ số đếm).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const TAG_DH = 189; // tag "Đồng hành" của page lớn
const co = (x) => process.argv.includes(x);
const CHE_DO = co("--m1") ? "m1" : co("--tu-icloud") ? "tu-icloud" : "m3";
const D = new URL("../../data-private/dong-hanh/", import.meta.url);
fs.mkdirSync(D, { recursive: true });
const F_RA = new URL("duoc-len.json", D), F_KHONG_MA = new URL("tag-chua-noi-ho-so.json", D);
const F_ICLOUD = process.env.DOI_MAY_DONG_HANH
  || path.join(os.homedir(), "Library", "Mobile Documents", "com~apple~CloudDocs", "doi-may", "dong-hanh", "tag-dh-m1.json");
const CU_GIO = 30; // kết quả M1 cũ hơn 30 giờ thì coi như M1 chưa gửi
const docJ = (u, mac) => { try { return JSON.parse(fs.readFileSync(u)); } catch { return mac; } };
const luc = new Date().toISOString();
const ghiNK = (o) => fs.appendFileSync(new URL("nhat-ky.jsonl", D), JSON.stringify({ luc, cheDo: CHE_DO, ...o }) + "\n");
const ghiAnToan = (p, s) => { const f = p instanceof URL ? fileURLToPath(p) : p; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + ".tam", s); fs.renameSync(f + ".tam", f); };
const gioVN = new Date(Date.now() + 7 * 3600e3).getUTCHours();
const trongDem = gioVN >= 1 && gioVN < 7 && !co("--dem");

// ---------- Đọc Pancake (chỉ đọc) ----------
async function docPancake() {
  const { env } = await import("../../lib/ai.mjs");
  const id = env.PANCAKE_PAGE_LON_ID, tk = env.PANCAKE_PAGE_LON_TOKEN;
  if (!id || !tk) { console.log("Thiếu mã page lớn trong bi-mat.local.env"); process.exit(1); }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const mask = (s) => String(s).replace(/(page_access_token)=[^&\s"]+/g, "$1=***");
  let last = 0, soGoi = 0;
  async function get(u) {
    for (let i = 1; i <= 5; i++) {
      const w = last + 550 - Date.now(); if (w > 0) await sleep(w); last = Date.now(); soGoi++;
      const r = await fetch(u).catch(() => ({ status: 0 }));
      if (r.status === 429 || r.status >= 500 || r.status === 0) { await sleep(2000 * i); continue; }
      const b = await r.json().catch(() => null);
      if (!r.ok || b?.success === false) throw new Error(mask(`HTTP ${r.status}`));
      return b;
    }
    throw new Error("Pancake không phản hồi");
  }
  const strip = (s) => String(s ?? "").replace(/<[^>]+>/g, " ");
  const fold = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
  // Mọi hội thoại page lớn đang mang tag Đồng hành (lọc theo tag ngay ở Pancake, đi lùi theo thời gian cập nhật)
  const hoi = new Map(), tenTag = new Set();
  let until = Math.floor(Date.now() / 1000) + 60, dung = 0;
  const TU = Math.floor(Date.UTC(2023, 0, 1) / 1000);
  while (true) {
    const b = await get(`https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(id)}/conversations?tags=${TAG_DH}&since=${TU}&until=${until}&page_access_token=${encodeURIComponent(tk)}`);
    const all = (b?.conversations ?? []).filter((c) => c?.id);
    if (!all.length) break;
    const moi = all.filter((c) => !hoi.has(c.id));
    for (const c of moi) {
      const tags = (c.tags ?? []).map((t) => (t && typeof t === "object" ? { id: +t.id, ten: t.text ?? t.name ?? "" } : { id: +t, ten: "" }));
      const dh = tags.find((t) => t.id === TAG_DH);
      if (!dh) continue; // Pancake đôi khi trả kèm hội thoại không mang tag: bỏ
      if (dh.ten) tenTag.add(dh.ten);
      const notes = ((c.page_customer ?? {}).notes ?? []).filter((n) => n && !n.removed_at).map((n) => strip(n.message)).join(" \n ");
      hoi.set(c.id, [...new Set(notes.match(/\b[A-Z]\d{5}\b/g) ?? [])]);
    }
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0;
    const minT = Math.min(...all.map((c) => Math.floor(new Date(String(c.updated_at).replace(/(\.\d+)?$/, "Z")).getTime() / 1000)));
    until = Math.min(until - 1, minT);
    if (until < TU) break;
  }
  const ten = [...tenTag];
  if (ten.length && !ten.some((t) => /dong hanh/.test(fold(t)))) { console.log("Tag", TAG_DH, "không mang tên Đồng hành. Dừng, không ghi gì."); process.exit(1); }
  return { hoi, soGoi, nguon: "pancake", may: os.hostname(), lucDoc: new Date().toISOString() };
}

// ---------- Kết quả M1 trong iCloud ----------
function docICloud() {
  try { execFileSync("/usr/bin/brctl", ["download", F_ICLOUD], { stdio: "ignore", timeout: 60e3 }); } catch {}
  const o = docJ(F_ICLOUD, null);
  if (!o?.lucDoc || !Array.isArray(o.hoi)) return { loi: "chưa có kết quả M1" };
  const gio = (Date.now() - Date.parse(o.lucDoc)) / 3600e3;
  if (gio > CU_GIO) return { loi: `kết quả M1 cũ ${Math.round(gio)} giờ` };
  if (!o.hoi.length) return { loi: "kết quả M1 rỗng" };
  return { hoi: new Map(o.hoi), soGoi: 0, nguon: "M1", may: o.may, lucDoc: o.lucDoc };
}

// ---------- Chạy ----------
if (CHE_DO === "m1") {
  if (trongDem) { console.log("Đang trong giờ 01:00–07:00, không đọc Pancake. Chạy lại sau 07:00 (hoặc thêm --dem)."); process.exit(2); }
  const r = await docPancake();
  if (!r.hoi.size) { ghiNK({ kq: "rong-khong-gui", soHoiThoai: 0, soGoi: r.soGoi }); console.log("Pancake trả 0 hội thoại mang tag. Không ghi đè kết quả cũ trong iCloud."); process.exit(1); }
  ghiAnToan(F_ICLOUD, JSON.stringify({
    _ghi_chu: "M1 đọc tag Đồng hành page lớn (chỉ đọc). Mỗi dòng: [mã hội thoại, mã khoá thấy trong ghi chú Pancake]. M3 ghép với hồ sơ. Không có tên, Gmail, SĐT hay chữ tin nhắn.",
    lucDoc: r.lucDoc, may: r.may, tag: TAG_DH, soHoiThoai: r.hoi.size, hoi: [...r.hoi],
  }));
  ghiNK({ kq: "gui-icloud", soHoiThoai: r.hoi.size, soGoi: r.soGoi });
  console.log(`M1: tag Đồng hành page lớn ${r.hoi.size} hội thoại → iCloud doi-may/dong-hanh/tag-dh-m1.json · ${r.soGoi} lần gọi Pancake`);
  process.exit(0);
}

let r = null, viSao = "";
if (CHE_DO === "tu-icloud") { const k = docICloud(); if (k.loi) viSao = k.loi; else r = k; }
if (!r) {
  if (trongDem) { console.log(`${viSao ? viSao + "; " : ""}đang trong giờ 01:00–07:00, không đọc Pancake.`); process.exit(2); }
  r = await docPancake();
}

// Ghép với hồ sơ: mã khoá nối sẵn qua noi-pancake.json (M3) + mã trong ghi chú Pancake
const NOI = docJ(new URL("../../data-private/ho-so-hoc-vien/noi-pancake.json", import.meta.url), {});
const MA_CUA = new Map();
for (const [ma, v] of Object.entries(NOI)) { if (!v?.conv) continue; if (!MA_CUA.has(v.conv)) MA_CUA.set(v.conv, new Set()); MA_CUA.get(v.conv).add(ma.split(" ")[0]); }
const ma = new Set(), khongMa = [];
let tuHoSo = 0, chiGhiChu = 0;
for (const [conv, ghiChu] of r.hoi) {
  const m = new Set([...(MA_CUA.get(conv) ?? []), ...(ghiChu ?? [])]);
  if (!m.size) { khongMa.push(conv); continue; }
  m.forEach((x) => ma.add(x));
  if (MA_CUA.has(conv)) tuHoSo++; else chiGhiChu++;
}
const soHoiThoai = r.hoi.size, soCoMa = soHoiThoai - khongMa.length;
const dem = { nguon: r.nguon, lucDoc: r.lucDoc, soHoiThoai, soCoMa, soChuaNoi: khongMa.length, soMa: ma.size, soGoi: r.soGoi };
// Giữ file cũ khi kết quả bất thường (hỏng token, Pancake trả rỗng): không ghi đè danh sách tốt bằng danh sách rỗng hay tụt mạnh.
const cu = docJ(F_RA, {});
if (!ma.size || (!co("--ep") && cu.soCoMa && soCoMa < cu.soCoMa * 0.5)) {
  ghiNK({ kq: "giu-file-cu", ...dem });
  console.log(`Bất thường: lần này ${soCoMa} hội thoại có mã (lần trước ${cu.soCoMa ?? 0}). Giữ nguyên danh sách cũ. Kiểm token/Pancake; nếu đúng là tụt thật thì chạy lại với --ep.`);
  process.exit(1);
}
ghiNK({ kq: "ghi", ...dem });
ghiAnToan(F_RA, JSON.stringify({
  _ghi_chu: "Danh sách mã khoá được lên Khoá Đồng Hành từ 01/01/2027. Máy tag-dong-hanh.mjs ghi lại mỗi lần chạy. Chỉ có mã khoá, không có tên, Gmail hay chữ tin nhắn.",
  duyet: "12/12/2026 thầy: lấy theo tag Đồng hành trên page lớn",
  luc, tag: TAG_DH, ...dem, ma: [...ma].sort(),
}, null, 1));
// Bản cho web Hồ sơ đọc lại mỗi 5 phút (thư mục web chỉ phục vụ data-private/ho-so-hoc-vien): chỉ mã khoá
ghiAnToan(new URL("../../data-private/ho-so-hoc-vien/dong-hanh.json", import.meta.url), JSON.stringify({ luc, ma: [...ma].sort() }));
ghiAnToan(F_KHONG_MA, JSON.stringify({ _ghi_chu: "Hội thoại mang tag Đồng hành mà máy chưa tìm ra mã khoá (chưa nối hồ sơ, ghi chú Pancake không có mã). Chỉ có mã hội thoại.", luc, conv: khongMa }, null, 1));
console.log(`Tag Đồng hành page lớn (${r.nguon === "M1" ? "kết quả M1 đọc lúc " + new Date(Date.parse(r.lucDoc) + 7 * 3600e3).toISOString().slice(11, 16) + " giờ VN" : "M3 tự đọc" + (viSao ? ", vì " + viSao : "")}): ${soHoiThoai} hội thoại · có mã khoá: ${soCoMa} (nối hồ sơ ${tuHoSo}, chỉ từ ghi chú ${chiGhiChu}) · chưa tìm ra mã: ${khongMa.length} · ${ma.size} mã khoá · ${r.soGoi} lần gọi Pancake`);
