// 14/12/2026: bản chép các đợt bảo lưu trên web Hồ sơ (data-private/tag-bao-luu/web.json, do server/bao-luu-web.mjs ghi) và cách ghép vào hồ sơ từ sheet.
// Không gọi mạng. Mọi danh sách NHẮC đọc hồ sơ qua theCoWeb để thấy cả bảo lưu chỉ nhập trên web.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const D = new URL("../data-private/tag-bao-luu/", import.meta.url), P = fileURLToPath(new URL("web.json", D));
export const co = (ds, [s, e]) => ds.some((x) => x[0] === s && x[1] === e);
export function docWeb() { try { const o = JSON.parse(fs.readFileSync(P, "utf8")); return { luc: o.luc || 0, ds: o.ds || null, doi: o.doi || {} }; } catch { return { luc: 0, ds: null, doi: {} }; } }
export function ghiWeb(o) { fs.mkdirSync(fileURLToPath(D), { recursive: true }); fs.writeFileSync(P + ".tam", JSON.stringify(o)); fs.renameSync(P + ".tam", P); }

let nhoThe = { the: null, mt: -1, ra: null };
/**
 * Hồ sơ từ sheet + bảo lưu từ web, cho mọi danh sách NHẮC (Việc hôm nay, nhắc trả bài, tự xác nhận, phiếu, thẻ học viên): ngày hết hạn tính lại theo đợt.
 * Khác ghepDot: hai bên lệch ngày cùng một đợt thì chỉ lấy một, không cộng hai lần: lấy web, trừ khi đợt web chỉ là bản chép từ sheet (0) thì sheet mới hơn. Giữ số thứ tự đợt (bl0, bl1…) theo sheet.
 */
export function theCoWeb(the) {
  let mt = 0; try { mt = fs.statSync(P).mtimeMs; } catch { return the; }
  if (nhoThe.the === the && nhoThe.mt === mt) return nhoThe.ra;
  const web = docWeb(); let ra = the;
  if (web.ds) for (const ma of new Set([...Object.keys(web.ds), ...Object.keys(web.doi)])) {
    const x = the[ma]; if (!x) continue;
    const sheet = x.blg || x.bl || [], w = web.ds[ma] || [], bo = web.doi[ma]?.bo || [];
    if (sheet.length === w.length && sheet.every((d) => co(w, d))) continue;
    const moi = w.filter((d) => !co(sheet, d)), blg = [];
    for (const d of sheet) {
      if (co(w, d)) { blg.push(d); continue; }
      const i = moi.findIndex((m) => m[0] < d[1] && d[0] < m[1]);
      if (i >= 0) { const m = moi.splice(i, 1)[0]; blg.push(m[2] === 0 ? d : m.slice(0, 2)); } else if (!co(bo, d) && !w.some((m) => m[0] < d[1] && d[0] < m[1])) blg.push(d);
    }
    blg.push(...moi.map((m) => m.slice(0, 2)));
    if (ra === the) ra = { ...the };
    ra[ma] = { ...x, blg, bl: [...blg].sort((a, b) => a[0] - b[0]), ed: x.goc == null ? x.ed : x.goc + (x.blTinh === false ? 0 : blg.reduce((t, [s, e]) => t + e - s, 0)) };
  }
  nhoThe = { the, mt, ra };
  return ra;
}
