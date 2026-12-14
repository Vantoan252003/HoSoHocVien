// KHO TIN CHUNG — CỔNG CHO CÁC VIỆC: thay thẳng cho layTinNhan / liecTinMoi của server/pancake.mjs (cùng dạng trả về).
// Việc nào chuyển sang kho chỉ cần đổi dòng import, không đổi gì khác:
//     import { layTinNhan } from "../kho-tin/cho-tro-ly.mjs";   // thay cho "./pancake.mjs"
// Cách lấy:
//   1. Lấy từ kho. Lần đọc cuối cũ hơn `tuoiMs` (mặc định 60 giây) ⇒ hỏi Pancake MỘT lượt phần tin mới (GV bấm ca là có tin mới nhất),
//      tin mới cũng cất vào kho.
//   2. Kho chưa đủ lịch sử mà việc cần nhiều tin hơn kho đang có ⇒ đọc thêm từ Pancake rồi cất (chỉ xảy ra khi đọc lần đầu chưa xong).
//   3. Pancake lỗi ⇒ trả phần đang có trong kho (kèm `cu: true`), không làm hỏng việc.
import { pageCuaHoiThoai } from "./cau-hinh.mjs";
import { docHoiThoai, msCua } from "./pancake-doc.mjs";
import { cat, docMeta, docTin, maDaCo, pageTrongKho } from "./kho.mjs";

export const LINK_CLIP = /(drive\.google\.com|youtu\.be|youtube\.com\/(watch|shorts)|tiktok\.com|fb\.watch|facebook\.com\/\S*videos|instagram\.com\/(reel|p)\/)/i;
export function vnTime(at) {
  const ms = typeof at === "number" ? at : msCua(at); if (!ms) return String(at);
  const d = new Date(ms + 7 * 3600e3), p = (n) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** Dòng kho → dạng tin cũ của server/pancake.mjs (để các việc không phải sửa). */
export function dangCu(t, cat_ = 1200) {
  const gv = t.vai === "page", k = (t.tep || []).map((x) => x.k), text = String(t.text || "").slice(0, cat_);
  return {
    id: t.id, utc: t.at, t: vnTime(t.at), vai: gv ? "gv" : "hv", nguoi: gv ? (t.ten || "Trang") : "HV",
    clip: k.includes("video") || (!gv && LINK_CLIP.test(text)), anh: k.includes("photo"), sticker: k.includes("sticker"),
    like: (t.tep || []).some((x) => x.k === "sticker" && String(x.u || "").includes("369239263222822")),
    text,
  };
}
const metaCu = (m) => ({
  gender: m?.gt ?? null, name: m?.ten ?? null,
  ghiChu: (m?.ghiChu || []).map((n) => ({ t: n.ms ? vnTime(n.ms) : "", nguoi: n.nguoi, text: String(n.text || "").slice(0, 600) })),
});

export const thongKeCong = { kho: 0, lamMoi: 0, docThem: 0, loi: 0 };

async function chuanBi(convId, can, tuoiMs) {
  const pg = pageTrongKho(convId) || pageCuaHoiThoai(convId);
  if (!pg) throw new Error("Không rõ hội thoại thuộc page nào");
  let meta = docMeta(pg, convId), cu = false;
  try {
    if (!meta?.docLuc || Date.now() - meta.docLuc > tuoiMs) {
      const r = await docHoiThoai(pg, convId, { daCo: maDaCo(pg, convId), toiDaTrang: meta ? 5 : Math.max(1, Math.ceil(can / 30)), uuTien: true });
      cat(pg, convId, r.tin, { them: r.meta, het: r.het, hoTrong: !!meta && !r.het && !r.cham });
      thongKeCong.lamMoi++; meta = docMeta(pg, convId);
    }
    if (!meta?.du && (meta?.soTin || 0) < can) {
      const r = await docHoiThoai(pg, convId, { toiDaTrang: Math.ceil(can / 30) + 1, uuTien: true });
      cat(pg, convId, r.tin, { them: r.meta, het: r.het });
      thongKeCong.docThem++; meta = docMeta(pg, convId);
    }
  } catch (e) {
    thongKeCong.loi++;
    if (!meta) throw e; // kho chưa có gì ⇒ báo lỗi như cũ
    cu = true;
  }
  thongKeCong.kho++;
  return { pg, meta, cu };
}

/** Như server/pancake.mjs layTinNhan: tối đa `max` tin gần nhất, cũ → mới. */
export async function layTinNhan(convId, max = 240, { tuoiMs = 60e3 } = {}) {
  const { pg, meta, cu } = await chuanBi(convId, max, tuoiMs);
  const list = docTin(pg, convId).slice(-max).map((t) => dangCu(t));
  return { list, meta: metaCu(meta), latestId: list.at(-1)?.id ?? null, ...(cu ? { cu: true } : {}) };
}

/** Như server/pancake.mjs liecTinMoi: 30 tin mới nhất (mới → cũ), chữ cắt 600. */
export async function liecTinMoi(convId, { tuoiMs = 60e3 } = {}) {
  const { pg } = await chuanBi(convId, 30, tuoiMs);
  const arr = docTin(pg, convId).slice(-30).reverse();
  return {
    newestId: arr[0]?.id ?? null, idsMoiTruoc: arr.map((t) => t.id),
    tinMoi: arr.map((t) => { const x = dangCu(t, 600); return { id: x.id, t: x.t, vai: x.vai, text: x.text, clip: x.clip, anh: x.anh }; }),
  };
}

/** Đọc thẳng kho, KHÔNG gọi Pancake (cho việc chạy nền / audit: chấp nhận trễ tới lượt cập nhật kế tiếp). */
export function tinTrongKho(convId, { max = Infinity } = {}) {
  const pg = pageTrongKho(convId); if (!pg) return null;
  const meta = docMeta(pg, convId);
  return { page: pg, meta, tin: docTin(pg, convId).slice(-max) };
}
