// ĐỌC GROUP KẾ TOÁN (Thầy dặn 26/11): bên offline (tài khoản "Kim Lân Music And Arts Academy") gửi BIÊN LAI THU TIỀN (pdf/ảnh) vào group
// để kế toán xuất. Tiền offline cũng vào TK công ty ⇒ thấy trong email ACB nhưng KHÔNG có trong Pancake Thầy Minh ⇒ trước đây bị đỏ "chưa rõ của ai"
// (25/11: IBFT LINH 4.320.000 + PHAM NGOC ANH LINH 280.000 đều là offline của Phạm Ngọc Ánh Linh). Đọc group để loại các khoản này.
// CHỈ ĐỌC. Dùng: node doc-nhom.mjs <dd-mm-yyyy>   ⇒ DATA/nhom-<ngay>.json { bienLai:[...], tin:[...] }
import { env } from "../../lib/ai.mjs";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const run = promisify(execFile);
const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "..", "data-private", "xuat-hoa-don");
const OCR = join(HERE, "..", "ref-sua-bai", "ocr-anh.js");
const NHOM = "pzl_g_687778379196899118_5473004040073945681";
const ngay = process.argv[2];
if (!/^\d{2}-\d{2}-\d{4}$/.test(ngay || "")) { console.error("Cần ngày dạng dd-mm-yyyy"); process.exit(1); }
const [d, m, y] = ngay.split("-");
const DEN = Date.parse(`${y}-${m}-${d}T17:00:00+07:00`), TU = DEN - 24 * 3600e3;
const TU_DOC = TU - 24 * 3600e3; // đọc rộng thêm 1 ngày: biên lai có khi gửi trước/sau giờ tiền về
const DIR = join(DATA, "nhom"); mkdirSync(DIR, { recursive: true });
const P = env.PANCAKE_PAGE_ZALO_ID, T = env.PANCAKE_PAGE_ZALO_TOKEN;
const utc = (s) => Date.parse(String(s).endsWith("Z") ? s : s + "Z");
const vn = (t) => new Date(t + 7 * 3600e3).toISOString().slice(0, 16).replace(/(\d+)-(\d+)-(\d+)T/, "$3/$2/$1 ");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u) => { for (let i = 0; i < 4; i++) { try { const j = await (await fetch(u)).json(); if (j?.messages) return j; } catch {} await sleep(1500 * (i + 1)); } return null; };

let tin = [], loi = null;
for (let p = 0; p < 15; p++) {
  const j = await get(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(P)}/conversations/${encodeURIComponent(NHOM)}/messages?page_access_token=${encodeURIComponent(T)}${p ? `&current_count=${tin.length}` : ""}`);
  if (!j) { loi = "không đọc được group (mạng?)"; break; }
  const moi = j.messages.filter((x) => x?.id && !tin.some((y) => y.id === x.id)); tin.push(...moi);
  if (j.messages.length < 30 || !moi.length || Math.min(...j.messages.map((x) => utc(x.inserted_at))) < TU_DOC) break;
  await sleep(300);
}
tin = tin.filter((x) => utc(x.inserted_at) >= TU_DOC).sort((a, b) => utc(a.inserted_at) - utc(b.inserted_at));

const pdfChu = async (f) => (await run("osascript", ["-l", "JavaScript", "-e",
  'ObjC.import("PDFKit"); function run(a){const d=$.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(a[0])); return d.isNil()?"":d.string.js}', f], { maxBuffer: 1 << 24 })).stdout;
const anhChu = async (f) => { const o = f + ".json"; if (!existsSync(o)) await run("osascript", ["-l", "JavaScript", OCR, f, o], { timeout: 60000 }); return JSON.parse(readFileSync(o)).dong.map((x) => x.text).join("\n"); };
const so = (s) => +String(s).replace(/[^\d]/g, "");

// Biên lai mẫu Kim Lân: "Thứ Tư, 25 tháng 11, 2026" ⇒ dòng sau là tên khách, rồi SĐT, khoá; dòng chỉ có số tiền ngay trên "Hình thức giao dịch" là TỔNG THU.
function docBienLai(chu) {
  const L = chu.split("Chính sách")[0].split(/\n/).map((s) => s.trim()).filter(Boolean);
  const iNgay = L.findIndex((s) => /\d{1,2}\s*tháng\s*\d{1,2},?\s*\d{4}/i.test(s));
  const nm = iNgay >= 0 ? L[iNgay].match(/(\d{1,2})\s*tháng\s*(\d{1,2}),?\s*(\d{4})/i) : null;
  const iHT = L.findIndex((s) => /Hình thức giao dịch/i.test(s));
  const dongTien = L.slice(0, iHT >= 0 ? iHT : L.length).filter((s) => /^[\d.,\s]+(đ|vnđ|vnd)?$/i.test(s) && so(s) >= 1000);
  return {
    ngay: nm ? `${nm[1].padStart(2, "0")}/${nm[2].padStart(2, "0")}/${nm[3]}` : null,
    ten: iNgay >= 0 ? L[iNgay + 1] || null : null,
    sdt: iNgay >= 0 && /^\+?\d[\d\s.]{8,}$/.test(L[iNgay + 2] || "") ? L[iNgay + 2].replace(/\D/g, "") : null,
    khoa: iNgay >= 0 ? L[iNgay + 3] || null : null,
    tong: dongTien.length ? so(dongTien.at(-1)) : null,
    hinhThuc: (L[iHT] || "").replace(/.*Hình thức giao dịch:?\s*/i, "").replace(/\s*Người nộp tiền.*/i, "") || null,
  };
}

const bienLai = [], tinChu = [];
let k = 0;
for (const x of tin) {
  const t = utc(x.inserted_at), ai = x.from?.name || "?";
  if (ai === "Thầy Minh Piano") continue; // tin của chính mình (báo cáo)
  const chu = String(x.original_message ?? x.message ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim();
  if (chu) tinChu.push({ luc: vn(t), nguoi: ai, chu: chu.slice(0, 600) });
  for (const a of x.attachments || []) {
    const laPdf = a.type === "document" && /\.pdf$/i.test(a.name || "") && /BIÊN LAI|BIEN LAI|OFFLINE/i.test(a.name || "");
    const laAnhOffline = a.type === "photo" && /Kim Lân Music And/i.test(ai);
    if (!a.url || (!laPdf && !laAnhOffline)) continue;
    const f = join(DIR, `${t}-${k++}.${laPdf ? "pdf" : "jpg"}`);
    try {
      if (!existsSync(f)) writeFileSync(f, Buffer.from(await (await fetch(a.url)).arrayBuffer()));
      const txt = laPdf ? await pdfChu(f) : await anhChu(f);
      const b = docBienLai(txt);
      bienLai.push({ guiLuc: vn(t), guiMs: t, nguoiGui: ai, tenFile: a.name || "", file: f, laBienLai: /BIÊN LAI THU TIỀN/i.test(txt), ...b });
    } catch (e) { bienLai.push({ guiLuc: vn(t), nguoiGui: ai, tenFile: a.name || "", loi: String(e.message).slice(0, 120) }); }
  }
}
writeFileSync(join(DATA, `nhom-${ngay}.json`), JSON.stringify({ ngay, tuMs: TU, denMs: DEN, docTu: vn(TU_DOC), loi, bienLai, tin: tinChu }, null, 1));
console.log(`GROUP KẾ TOÁN ${ngay} | đọc ${tin.length} tin từ ${vn(TU_DOC)} | biên lai: ${bienLai.length} | tin chữ của đội: ${tinChu.length}${loi ? " | LỖI: " + loi : ""}`);
for (const b of bienLai) console.log(`  BIÊN LAI ${b.guiLuc} (${b.nguoiGui}): ${b.loi ? "LỖI " + b.loi : `${b.ten} | ${b.khoa} | ${(b.tong || 0).toLocaleString("vi-VN")} đ | ngày ${b.ngay} | ${b.hinhThuc}`}`);
