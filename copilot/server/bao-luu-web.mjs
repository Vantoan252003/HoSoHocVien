// 14/12/2026 thầy: "Khâu BẢO LƯU phải tự động gắn tag sau khi hoàn thành" ⇒ Trợ lý phải biết đợt bảo lưu ngay khi web Hồ sơ lưu, không chờ sheet.
// Hai đường, đều CHỈ ĐỌC hồ sơ:
//   · web báo POST /api/bao-luu-doi {ma, viec: them|sua|xoa|duyet, dot} ngay lúc lưu ⇒ máy hỏi lại web rồi mới xét (không tin riêng nội dung gửi tới);
//   · mỗi lượt quét tag hỏi GET /api/tro-ly/bao-luu (mọi đợt ĐÃ CHỐT; không có đợt chờ duyệt hay bị từ chối) bằng khoá chung ⇒ lỡ một lần báo vẫn đủ.
// Bản chép: data-private/tag-bao-luu/web.json {luc, ds: {mã: [[s, e, nguồn]]}, doi: {mã: {luc, bo: [[s, e]], huy}}}. Web tắt ⇒ dùng bản gần nhất.
//   nguồn: 1 = người nhập hoặc sửa trên web, 0 = web chép từ sheet, thiếu = app Hồ sơ bản cũ.
//   doi = đợt vừa bị sửa / xoá trên web: bo = bản cũ của đợt, sheet còn ghi thì bỏ qua; huy = lúc mã này không còn đợt nào (bị huỷ).
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";
import { co, docWeb, ghiWeb } from "../lib/bao-luu-the.mjs";

const P_KHOA = fileURLToPath(new URL("../data-private/tro-ly/khoa-ho-so-app.txt", import.meta.url));
const APP = () => (globalThis.__HO_SO_APP || env.HO_SO_APP_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const goi = (...a) => (globalThis.__APP_FETCH || fetch)(...a); // bài kiểm thay bằng app giả
const MA = /^[A-Z]\d{5}( \(\w+\))?$/, VIEC = ["them", "sua", "xoa", "duyet"], GIU_DOI = 60 * 864e5;
const soNgay = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s)); return m ? Math.round(Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5) : null; };

/** Ghi nhớ đợt cũ vừa bị sửa / xoá trên web, và mã vừa bị huỷ hết đợt. */
function nhoDoi(web, ma, cu, luc) {
  const w = web.ds[ma] || [], d = web.doi[ma] || { bo: [] }, mat = cu.filter((x) => !co(w, x) && !co(d.bo || [], x));
  if (!mat.length && (w.length || d.huy)) return;
  web.doi[ma] = { ...d, luc, bo: [...(d.bo || []), ...mat] };
  if (!w.length) web.doi[ma].huy = luc;
}

/** Hỏi web mọi đợt bảo lưu đã chốt. Trả { n } hoặc { loi } (giữ nguyên bản chép cũ). */
export async function layTuWeb() {
  let khoa = ""; try { khoa = fs.readFileSync(P_KHOA, "utf8").trim(); } catch {}
  if (!khoa) return { loi: "chưa có khoá nối app Hồ sơ" };
  let b; try {
    const r = await goi(APP() + "/api/tro-ly/bao-luu", { headers: { "x-tro-ly-khoa": khoa }, signal: AbortSignal.timeout(10e3) });
    if (!r.ok) return { loi: `app Hồ sơ trả lỗi ${r.status}` };
    b = await r.json();
  } catch { return { loi: "app Hồ sơ chưa chạy" }; }
  if (b?.ok !== true || !b.ds || typeof b.ds !== "object" || Array.isArray(b.ds)) return { loi: "app Hồ sơ trả dữ liệu lạ" };
  const ds = {};
  for (const [ma, dot] of Object.entries(b.ds)) {
    if (!MA.test(ma) || !Array.isArray(dot)) return { loi: "app Hồ sơ trả dữ liệu lạ" };
    ds[ma] = dot.map((x) => [soNgay(x?.[0]), soNgay(x?.[1]), ...(x?.[2] === 0 || x?.[2] === 1 ? [x[2]] : [])]);
    if (ds[ma].some(([s, e]) => s == null || e == null || e < s)) return { loi: "app Hồ sơ trả ngày bảo lưu lạ" };
  }
  const cu = docWeb(), n = Object.keys(ds).length, nCu = Object.keys(cu.ds || {}).length, luc = Date.now();
  if (nCu > 50 && n < nCu * 0.8) return { loi: `app Hồ sơ trả thiếu bảo lưu (${n}/${nCu} mã)` };
  const web = { luc, ds, doi: cu.doi };
  const doi = Object.entries(cu.ds || {}).filter(([ma, dot]) => dot.some((x) => !co(ds[ma] || [], x)));
  if (doi.length <= 10) for (const [ma, dot] of doi) nhoDoi(web, ma, dot, luc); // đổi hàng loạt = nạp lại dữ liệu, không phải người sửa ⇒ không coi là huỷ
  for (const [ma, d] of Object.entries(web.doi)) if (d.huy && ds[ma]?.length) delete d.huy;
  ghiWeb(web);
  return { n };
}

/** Kiểm tin web báo. Trả { ma, viec } hoặc { loi }. */
export function kiemDoi(b) {
  const ma = String(b?.ma || "").trim(), viec = String(b?.viec || "");
  if (!MA.test(ma)) return { loi: "Mã khoá không đúng." };
  return VIEC.includes(viec) ? { ma, viec } : { loi: "Việc không đúng." };
}
/** Web báo vừa SỬA / XOÁ: đợt nào sheet còn ghi mà web không còn thì là bản cũ. */
export function danhDauDoi(ma, sheet) { const web = docWeb(); if (!web.ds) return; nhoDoi(web, ma, sheet.map(([s, e]) => [s, e]), Date.now()); ghiWeb(web); }
/** Bỏ dấu đã hết việc: sheet không còn bản cũ, hoặc quá 60 ngày. Trả true nếu có đổi. */
export function donDoi(web, sheetCua) {
  let doi = false;
  for (const [ma, d] of Object.entries(web.doi)) {
    const bo = (d.bo || []).filter((x) => co(sheetCua(ma), x) && !co(web.ds?.[ma] || [], x));
    if (bo.length !== (d.bo || []).length) { d.bo = bo; doi = true; }
    if ((!bo.length && !d.huy && Date.now() - d.luc > 864e5) || Date.now() - d.luc > GIU_DOI) { delete web.doi[ma]; doi = true; }
  }
  return doi;
}

/**
 * Các đợt của một mã để xét TAG, gộp sheet với web. Trả [{ s, e, k }], k = số đợt theo thứ tự sheet, đợt chỉ có trên web đứng sau.
 * Lấy CẢ HAI bên: đợt chỉ có ở một bên vẫn tính, để không ai bị gỡ tag vì bên kia chưa ghi kịp. Bỏ bản cũ của đợt đã sửa / xoá trên web.
 * Đợt sheet chồng ngày với đợt NGƯỜI nhập hay sửa trên web (số thứ ba = 1) thì theo web, đúng luật nạp sáng của web.
 * Đợt web chỉ chép từ sheet (0, hoặc app cũ chưa ghi) thì giữ cả hai: sheet có thể vừa được kéo dài mà web chưa nạp, bỏ là gỡ tag sớm.
 */
export function ghepDot(ma, sheet, web) {
  const cua = sheet.map(([s, e], k) => ({ s, e, k })); if (!web.ds) return cua;
  const w = web.ds[ma] || [], bo = web.doi?.[ma]?.bo || [];
  const theoWeb = (x) => w.some((d) => d[2] === 1 && d[0] < x.e && x.s < d[1]);
  return [...cua.filter((x) => co(w, [x.s, x.e]) || (!co(bo, [x.s, x.e]) && !theoWeb(x))), ...w.filter((x) => !co(sheet, x)).map(([s, e], j) => ({ s, e, k: sheet.length + j }))];
}
