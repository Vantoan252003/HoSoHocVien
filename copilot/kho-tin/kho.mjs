// KHO TIN CHUNG — phần cất và lấy tin. Không gọi Pancake.
//
// Dạng kho (data-private/kho-tin/, git bỏ qua):
//   hoi-thoai/<page>/<mã hội thoại>.jsonl      mỗi dòng một tin, GHI NỐI THÊM, không sửa dòng cũ.
//                                              Cùng mã tin xuất hiện lại (sửa/thu hồi) ⇒ dòng sau thắng.
//   hoi-thoai/<page>/<mã hội thoại>.meta.json  mốc "đã đọc tới đâu" + tên, giới tính, ghi chú nội bộ, tag, lần khách mở đọc.
//   ra/<giờ>-<pid>.jsonl                        (chỉ máy làm nguồn — M1) phần mới ghi, chờ gói gửi M3 qua iCloud.
//
// Dòng tin: { id, at (giờ Pancake UTC), vai: "kh"|"page", uid?, ten? (nhân viên), text?, tep?: [{k, u?}], xoa?, an?, loai? }
// Meta: { conv, page, ten, gt, ghiChu, wm, tags, n (số tin Pancake báo), upd, moi/moiId (tin mới nhất), cu (tin cũ nhất có trong kho),
//         du (đã đọc trọn lịch sử), soTin, docLuc, nguon }
import fs from "node:fs";
import path from "node:path";
import { khoDir, mayNay, docJSON, ghiJSON, tem, PAGE } from "./cau-hinh.mjs";
import { msCua } from "./pancake-doc.mjs";

const tenFile = (conv) => encodeURIComponent(String(conv));
export const fileTin = (pg, conv) => path.join(khoDir(), "hoi-thoai", pg, tenFile(conv) + ".jsonl");
export const fileMeta = (pg, conv) => path.join(khoDir(), "hoi-thoai", pg, tenFile(conv) + ".meta.json");

/** Máy này có gói phần mới gửi đi không (M1 = nguồn). Đè bằng KHO_TIN_GHI_RA=1/0. */
const ghiRa = () => (process.env.KHO_TIN_GHI_RA ? process.env.KHO_TIN_GHI_RA === "1" : mayNay() === "M1");
function raHop(dong) {
  if (!ghiRa() || !dong.length) return;
  const f = path.join(khoDir(), "ra", `${tem().slice(0, 11)}-${process.pid}.jsonl`); // gom theo giờ, mỗi tiến trình một file
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.appendFileSync(f, dong.map((x) => JSON.stringify(x)).join("\n") + "\n");
}

/** Tìm page của hội thoại trong kho (khi chỉ biết mã). */
export function pageTrongKho(conv) {
  for (const pg of PAGE) if (fs.existsSync(fileMeta(pg, conv)) || fs.existsSync(fileTin(pg, conv))) return pg;
  return null;
}

export const docMeta = (pg, conv) => docJSON(fileMeta(pg, conv), null);

/** Mọi tin trong kho của một hội thoại, cũ → mới, mỗi mã tin một bản (bản ghi sau cùng thắng). */
export function docTin(pg, conv) {
  let raw; try { raw = fs.readFileSync(fileTin(pg, conv), "utf8"); } catch { return []; }
  const m = new Map();
  for (const dong of raw.split("\n")) { if (!dong) continue; try { const t = JSON.parse(dong); if (t?.id) m.set(t.id, t); } catch { /* dòng dở (máy tắt giữa chừng) ⇒ bỏ */ } }
  return [...m.values()].sort((a, b) => msCua(a.at) - msCua(b.at) || (a.id < b.id ? -1 : 1));
}
export function maDaCo(pg, conv) { return new Set(docTin(pg, conv).map((t) => t.id)); }

/**
 * Cất tin mới (bỏ tin đã có, trừ khi chữ/trạng thái đổi) và cập nhật mốc.
 * `them` = phần meta mới (từ Pancake hoặc từ gói M1). `het` = lượt đọc vừa chạm tin đầu tiên ⇒ đã đủ lịch sử.
 * Trả số tin thật sự ghi thêm.
 */
export function cat(pg, conv, tin, { them = null, het = false, hoTrong = false, nguon = mayNay(), luc = Date.now() } = {}) {
  const cu = new Map(docTin(pg, conv).map((t) => [t.id, t]));
  const moi = tin.filter((t) => { const c = cu.get(t.id); return !c || JSON.stringify(c) !== JSON.stringify(t); });
  if (moi.length) {
    fs.mkdirSync(path.dirname(fileTin(pg, conv)), { recursive: true });
    fs.appendFileSync(fileTin(pg, conv), moi.map((t) => JSON.stringify(t)).join("\n") + "\n");
    for (const t of moi) cu.set(t.id, t);
  }
  const tat = [...cu.values()];
  const msMoi = tat.length ? Math.max(...tat.map((t) => msCua(t.at))) : null;
  const msCu = tat.length ? Math.min(...tat.map((t) => msCua(t.at))) : null;
  const truoc = docMeta(pg, conv) || {};
  const meta = gopMeta(truoc, { ...(them || {}), conv: String(conv), page: pg, du: het || undefined, docLuc: them ? luc : undefined, nguon: them ? nguon : undefined });
  if (hoTrong) meta.du = false; // có khoảng tin chưa đọc giữa phần mới và phần cũ ⇒ đọc trọn lại
  meta.moi = msMoi; meta.moiId = tat.find((t) => msCua(t.at) === msMoi)?.id ?? null; meta.cu = msCu; meta.soTin = tat.length;
  ghiJSON(fileMeta(pg, conv), meta);
  raHop([...moi.map((t) => ({ c: String(conv), p: pg, m: t })), ...(them || het || hoTrong ? [{ c: String(conv), p: pg, meta: { ...(them || {}), du: het || undefined, hoTrong: hoTrong || undefined, docLuc: luc, nguon } }] : [])]);
  return moi.length;
}

/** Gộp meta: phần chụp nhanh (tên, ghi chú, tag…) lấy bản đọc sau; "đã đủ lịch sử" một khi đúng thì giữ. */
export function gopMeta(a, b) {
  const sau = (b.docLuc || 0) >= (a.docLuc || 0) ? b : a, truoc = sau === b ? a : b;
  const ra = { ...truoc, ...Object.fromEntries(Object.entries(sau).filter(([, v]) => v !== undefined)) };
  ra.du = b.hoTrong ? false : !!(a.du || b.du);
  delete ra.hoTrong;
  ra.docLuc = Math.max(a.docLuc || 0, b.docLuc || 0) || null;
  return ra;
}

/** Cập nhật phần lấy từ danh sách hội thoại (tag, giờ cập nhật) — không tốn lượt đọc tin.
 *  KHÔNG đổi `n` (số tin Pancake báo): `n` chỉ đổi khi đã đọc tin thật, để còn biết có tin chưa đọc. */
export function ghiDanhSach(pg, c) {
  const truoc = docMeta(pg, c.id); if (!truoc) return false;
  if (JSON.stringify(truoc.tags) === JSON.stringify(c.tags) && truoc.upd === c.upd) return false;
  ghiJSON(fileMeta(pg, c.id), { ...truoc, tags: c.tags, upd: c.upd });
  raHop([{ c: c.id, p: pg, meta: { tags: c.tags, upd: c.upd, docLuc: truoc.docLuc || 0 } }]);
  return true;
}

/** Hội thoại này có cần đọc tin mới không: chưa có trong kho, hoặc Pancake báo số tin khác lần đọc cuối. */
export function canDocMoi(meta, c) {
  if (!meta || !meta.docLuc) return true;
  if (c.n != null && meta.n != null) return c.n !== meta.n;
  return (c.upd || 0) > meta.docLuc;
}

/** Liệt kê mọi hội thoại đã có trong kho (đọc meta). */
export function* moiHoiThoai() {
  for (const pg of PAGE) {
    const d = path.join(khoDir(), "hoi-thoai", pg); let ds = []; try { ds = fs.readdirSync(d); } catch { continue; }
    for (const f of ds) if (f.endsWith(".meta.json")) { const m = docJSON(path.join(d, f)); if (m) yield m; }
  }
}
