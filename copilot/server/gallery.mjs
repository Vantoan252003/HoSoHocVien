// 03/12/2026 (anh Dũng duyệt, DL-049): GỢI Ý CLIP GALLERY cho bản "Sửa bài".
// Gallery = sheet "GALLERY 2026" của Thầy Minh: mỗi dòng một clip hướng dẫn sửa một lỗi (link Google Drive).
// Luật 10: link và tên clip do CODE tra từ data-private/gallery/gallery.json (script scripts/gallery/lay-gallery.mjs lấy về, chỉ đọc);
// AI không tự gõ link, không tự tả nội dung clip. Clip nào hợp lỗi nào do bảng ghép data-private/gallery/ghep.json quyết (quản lý soát),
// GV tick clip muốn gửi kèm ở khung; không tick thì nháp không có clip nào.
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const F_GALLERY = join(ROOT, "data-private", "gallery", "gallery.json");
const F_GHEP = join(ROOT, "data-private", "gallery", "ghep.json");

/** Đọc CSV (có ô trong ngoặc kép, có xuống dòng trong ô). Trả mảng các dòng, mỗi dòng là mảng ô. */
export function docCSV(text) {
  const rows = []; let row = [], o = "", q = false;
  const s = String(text).replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { o += '"'; i++; } else q = false; } else o += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(o); o = ""; }
    else if (c === "\n") { row.push(o); rows.push(row); row = []; o = ""; }
    else o += c;
  }
  if (o !== "" || row.length) { row.push(o); rows.push(row); }
  return rows;
}

/** Mã file Google Drive trong một link (…/file/d/<mã>/view, …?id=<mã>), hoặc "". */
export const maDrive = (link) => (String(link || "").match(/\/file\/d\/([A-Za-z0-9_-]{15,})/) || String(link || "").match(/[?&]id=([A-Za-z0-9_-]{15,})/) || [])[1] || "";

/** Các dòng của sheet (dòng 1 là tiêu đề: Tình trạng, Phân loại, Vấn đề, Link, Giải pháp) → danh sách clip. Dòng trống thì bỏ; "dong" là số dòng trên sheet. */
export function dongGallery(rows) {
  const sach = (x) => String(x ?? "").replace(/\s+/g, " ").trim();
  return rows.map((r, i) => ({ dong: i + 1, tinh_trang: sach(r[0]), phan_loai: sach(r[1]), van_de: sach(r[2]), link: sach(r[3]), giai_phap: sach(r[4]) }))
    .slice(1).filter((c) => c.van_de)
    .map((c) => { const id = maDrive(c.link); return { ...c, id, link: id ? `https://drive.google.com/file/d/${id}/view` : "" }; });
}

let cache = null, cacheKhoa = "";
const mt = (f) => (existsSync(f) ? statSync(f).mtimeMs : 0);
/** Gallery + bảng ghép đang có trên máy (đọc lại khi file đổi). Thiếu file thì trả null: tính năng tự tắt. */
export function galleryHienTai() {
  const khoa = `${mt(F_GALLERY)}|${mt(F_GHEP)}`;
  if (khoa === cacheKhoa) return cache;
  cacheKhoa = khoa;
  try {
    if (!mt(F_GALLERY) || !mt(F_GHEP)) return (cache = null);
    cache = ghepGallery(JSON.parse(readFileSync(F_GALLERY, "utf8")), JSON.parse(readFileSync(F_GHEP, "utf8")));
  } catch { cache = null; }
  return cache;
}

/** Gộp sheet với bảng ghép. ghep.clip: { "<mã Drive>": { nhan, loi: [mã lỗi sổ thuốc], bai: [chữ trong tên bài], khi, tat } }.
 *  Chỉ giữ clip có link, đã có trong bảng ghép và không bị tắt. Trả { clip: [{ id, link, nhan, van_de, loi, bai, khi, dong }] }. */
export function ghepGallery(gallery, ghep) {
  const g = ghep?.clip || {};
  const clip = (gallery?.clip || []).filter((c) => c.id && g[c.id] && !g[c.id].tat).map((c) => {
    const x = g[c.id];
    return { id: c.id, link: c.link, dong: c.dong, van_de: c.van_de, nhan: String(x.nhan || c.van_de).slice(0, 60), loi: Array.isArray(x.loi) ? x.loi : [], bai: Array.isArray(x.bai) ? x.bai : [], khi: String(x.khi || "").slice(0, 300) };
  });
  return { clip };
}

const chuan = (x) => String(x || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Clip hợp với một lượt: theo các lỗi GV bấm (maLoi) và theo bài đang tập / bài mới (tenBai). Trả danh sách clip kèm "vi" (vì sao gợi ý). */
export function clipGoiY({ maLoi = [], tenBai = [] } = {}, gal = galleryHienTai()) {
  if (!gal?.clip?.length) return [];
  const bai = tenBai.map(chuan).filter(Boolean), out = [];
  for (const c of gal.clip) {
    const loiKhop = c.loi.find((m) => maLoi.includes(m));
    const baiKhop = c.bai.find((b) => { const k = chuan(b); return k && bai.some((t) => t.includes(k)); });
    if (c.bai.length ? baiKhop : loiKhop) out.push({ ...c, vi: c.bai.length ? "bai" : "loi", maKhop: c.bai.length ? null : loiKhop });
  }
  return out;
}

/** Bảng gửi cho tiện ích: đủ để khung tự gợi ý theo lỗi GV bấm (không cần gọi lại máy chủ). */
export const galleryChoTienIch = (gal = galleryHienTai()) => (gal?.clip || []).map(({ id, nhan, van_de, loi, bai, khi, link }) => ({ id, nhan, van_de, loi, bai, khi, link }));

/** Clip GV đã tick (form.clipGallery: [mã Drive], tối đa 2) → clip thật trong Gallery. Mã lạ thì bỏ. */
export function clipDaChon(form = {}, gal = galleryHienTai()) {
  const ds = [...new Set(Array.isArray(form.clipGallery) ? form.clipGallery.map(String) : [])];
  return ds.map((id) => (gal?.clip || []).find((c) => c.id === id)).filter(Boolean).slice(0, 2);
}

export const DAU_CLIP = (i) => `[[CLIP ${i + 1}]]`;
const CO_LINK = /https?:\/\/\S+|(?:drive\.google|youtu\.be|youtube)\.\S+/i;
/** Sau khi AI viết: thay dấu [[CLIP n]] bằng link thật. AI quên dấu thì code tự thêm một bong bóng "clip hướng dẫn (tên clip): link" ngay sau bong bóng cuối của bước Sửa
 *  (không có bước Sửa, vd Qua bài: ngay trước câu hẹn cuối cùng). Khung báo cho GV biết bong bóng nào là tool tự thêm để GV sửa lời dẫn. Bong bóng nào AI tự gõ link (không phải dấu) thì báo về để dòng kiểm chặn.
 *  Trả { bubbles, buoc, chen: [{ id, nhan, link, o: chỉ số bong bóng }], aiTuGo: có bong bóng chứa link lạ }. */
export function chenClip(bubbles, buoc, clips = []) {
  const bb = bubbles.map(String), bu = Array.isArray(buoc) && buoc.length === bb.length ? [...buoc] : bb.map(() => null);
  const aiTuGo = bb.some((t) => CO_LINK.test(t));
  const tuThem = new Set();
  clips.forEach((c, i) => {
    const re = new RegExp(`\\[\\[\\s*CLIP\\s*${i + 1}\\s*\\]\\]`, "gi");
    const o = bb.findIndex((t) => new RegExp(re.source, "i").test(t));
    if (o >= 0) {
      let lan = 0; // dấu lặp lại nhiều lần thì chỉ lần đầu thành link
      for (let k = 0; k < bb.length; k++) bb[k] = bb[k].replace(re, () => (lan++ ? "" : c.link)).replace(/\s+/g, " ").trim();
      return;
    }
    let sau = -1; bu.forEach((p, k) => { if (p === "sua") sau = k; }); // bong bóng cuối của bước Sửa (kể cả link vừa tự thêm)
    if (sau < 0) sau = bb.length >= 2 ? bb.length - 2 : bb.length - 1; // không có bước Sửa: đặt ngay trước bong bóng cuối (câu hẹn)
    bb.splice(sau + 1, 0, `clip hướng dẫn (${c.nhan}): ${c.link}`); bu.splice(sau + 1, 0, bu[sau + 1] === "hen" && bu[sau] !== "sua" ? "hen" : bu[sau] ?? "sua"); tuThem.add(c.id);
  });
  // dấu [[CLIP …]] thừa (AI bịa thêm số, hoặc GV không tick clip nào) thì gỡ khỏi nháp; bong bóng rỗng sau khi gỡ thì bỏ
  for (let k = 0; k < bb.length; k++) bb[k] = bb[k].replace(/\[\[\s*CLIP\s*\d+\s*\]\]/gi, "").replace(/\s+/g, " ").trim();
  const giu = bb.map((t, k) => k).filter((k) => bb[k]);
  const ra = giu.map((k) => bb[k]);
  return { bubbles: ra, buoc: giu.map((k) => bu[k]), aiTuGo,
    chen: clips.map((c, i) => ({ id: c.id, nhan: c.nhan, link: c.link, dau: DAU_CLIP(i), tuThem: tuThem.has(c.id), o: ra.findIndex((t) => t.includes(c.link)) })) };
}

/** Link có trong nháp mà không thuộc clip GV đã tick (AI tự gõ, hoặc GV dán nhầm). Trả danh sách link lạ. */
export function linkLa(bubbles, clips = []) {
  const duoc = new Set(clips.map((c) => c.link));
  return [...new Set(bubbles.flatMap((t) => String(t).match(/https?:\/\/[^\s)]+/g) || []))].filter((l) => !duoc.has(l.replace(/[.,;]+$/, "")));
}
