// GỬI TIN BỔ SUNG / ĐÍNH CHÍNH báo cáo xuất hoá đơn vào Zalo "Group kế toán - Kim Lân Music" (Thầy yêu cầu 30/11/2026, việc 8).
// Thay cho các script tạm trong scratchpad (gui-bo-sung / gui-dinh-chinh / gui-hoang-nhut / gui-bo-sung-29) — 1 script cố định để Thầy cho phép riêng.
// CHỈ gửi vào group kế toán (mã nhóm viết cứng), CHỈ sau khi báo cáo chính của ngày đó đã gửi (có da-gui-<ngay>.json).
// Mỗi nội dung chỉ gửi 1 lần (file giữ chỗ theo mã nội dung). Không gửi được ⇒ báo lỗi, KHÔNG tự gửi lại.
// Dùng: node gui-bo-sung.mjs <dd-mm-yyyy> <file-tin.txt> [--xls]
//   file-tin.txt: phải bắt đầu "@Ngoc Hong" và có chữ "bổ sung" hoặc "đính chính" (chặn gửi nhầm báo cáo chính / tin khác)
//   --xls: gửi kèm file chi tiết mới nhất (DATA/BAO CAO XUAT HOA DON <ngay>.xls, tên "… BO SUNG.xls")
import { env } from "../../lib/ai.mjs";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url)), DATA = join(HERE, "..", "..", "data-private", "xuat-hoa-don");
const NHOM = "pzl_g_687778379196899118_5473004040073945681"; // Group kế toán - Kim Lân Music
const [ngay, fTin] = process.argv.slice(2).filter((x) => !x.startsWith("--")), coXls = process.argv.includes("--xls");
if (!/^\d{2}-\d{2}-\d{4}$/.test(ngay || "") || !fTin) { console.error("Dùng: node gui-bo-sung.mjs <dd-mm-yyyy> <file-tin.txt> [--xls]"); process.exit(1); }
if (!existsSync(join(DATA, `da-gui-${ngay}.json`))) { console.log(`DỪNG: báo cáo chính ${ngay} chưa gửi — tin bổ sung chỉ gửi SAU báo cáo chính (dùng gui-zalo.mjs).`); process.exit(2); }
if (!existsSync(resolve(fTin))) { console.error(`Thiếu file ${fTin}`); process.exit(1); }
const tin = readFileSync(resolve(fTin), "utf8").trim();
if (!/^@Ngoc Hong\b/.test(tin) || !/bổ sung|đính chính/i.test(tin)) { console.log('DỪNG: tin phải bắt đầu "@Ngoc Hong" và có chữ "bổ sung" hoặc "đính chính". Không gửi.'); process.exit(2); }
if (tin.length > 4000) { console.log(`DỪNG: tin dài ${tin.length} ký tự (> 4000). Không gửi.`); process.exit(2); }
const fXls = join(DATA, `BAO CAO XUAT HOA DON ${ngay}.xls`);
if (coXls && !existsSync(fXls)) { console.error(`Thiếu file ${fXls}`); process.exit(1); }

const ma = createHash("sha1").update(tin).digest("hex").slice(0, 10);
const fDa = join(DATA, `da-gui-bo-sung-${ngay}-${ma}.json`);
try { writeFileSync(fDa, JSON.stringify({ dangGui: true, luc: new Date().toISOString() }), { flag: "wx" }); }
catch { console.log(`DỪNG: tin bổ sung này đã gửi rồi (${fDa}). Không gửi lại.`); process.exit(0); }

const P = env.PANCAKE_PAGE_ZALO_ID, T = env.PANCAKE_PAGE_ZALO_TOKEN;
const base = `https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(P)}`, tk = `page_access_token=${encodeURIComponent(T)}`;
const url = `${base}/conversations/${encodeURIComponent(NHOM)}/messages?${tk}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const gui = async (body) => { const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) }); const j = await r.json().catch(() => ({})); return { ok: r.ok && j.success === true, j, status: r.status }; };

const a = await gui({ action: "reply_inbox", message: tin }).catch((e) => ({ ok: false, status: String(e.message).slice(0, 80), j: {} }));
if (!a.ok) { writeFileSync(fDa, JSON.stringify({ loi: `gửi chữ lỗi ${a.status}`, luc: new Date().toISOString() })); console.error(`LỖI gửi tin chữ (${a.status} ${JSON.stringify(a.j).slice(0, 150)}). Không gửi lại tự động — kiểm group trước khi thử lại (xoá ${fDa}).`); process.exit(1); }
let b = { ok: false };
if (coXls) {
  await sleep(2000);
  const fd = new FormData(); fd.append("file", new Blob([readFileSync(fXls)], { type: "application/vnd.ms-excel" }), `BAO CAO XUAT HOA DON ${ngay} BO SUNG.xls`);
  const u = await (await fetch(`${base}/upload_contents?${tk}`, { method: "POST", body: fd, signal: AbortSignal.timeout(60000) })).json().catch(() => ({}));
  if (u.success) { await sleep(1500); b = await gui({ action: "reply_inbox", content_ids: [u.id] }).catch(() => ({ ok: false })); }
}
writeFileSync(fDa, JSON.stringify({ noi: "Group kế toán", chu: a.j.id, file: coXls ? (b.ok ? b.j.id : null) : undefined, fileTin: resolve(fTin), luc: new Date().toISOString() }));
await sleep(4000);
const sau = (await (await fetch(url, { signal: AbortSignal.timeout(30000) })).json().catch(() => ({}))).messages || [];
const coChu = sau.some((m) => m.id === a.j.id), coFile = coXls ? b.ok && sau.some((m) => m.id === b.j.id) : null;
console.log(`ĐÃ GỬI tin bổ sung vào Group kế toán | chữ: ${coChu ? "có" : "CHƯA THẤY"}${coXls ? ` | file: ${coFile ? "có" : "CHƯA THẤY"}` : ""}`);
if (!coChu || (coXls && !coFile)) process.exitCode = 1;
