// Gửi báo cáo xuất hoá đơn vào Zalo "Group kế toán - Kim Lân Music" qua Pancake (hiện tên Thầy Minh Piano). Thầy duyệt 23/11.
// Dùng: node gui-zalo.mjs <dd-mm-yyyy> [--thu]      --thu = gửi vào Zalo riêng của Thầy (Nguyễn Hoàng Minh) để thử
// Chặn gửi 2 lần: đã gửi thành công ngày nào thì ghi da-gui-<ngay>.json, lần sau tự dừng (xoá file đó nếu Thầy muốn gửi lại).
// Pancake: không gửi được chữ + file trong 1 tin ⇒ tin chữ trước, file sau. File luôn bị đổi tên thành document.xls ⇒ gửi bản .xls thật.
import { env } from "../../lib/ai.mjs";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { kiemGiuCho, thaGiuCho, aiTuThamSo } from "./giu-cho.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), DATA = join(HERE, "..", "..", "data-private", "xuat-hoa-don");
const ngay = process.argv[2], thu = process.argv.includes("--thu");
if (!/^\d{2}-\d{2}-\d{4}$/.test(ngay || "")) { console.error("Cần ngày dạng dd-mm-yyyy"); process.exit(1); }
const NHOM = { that: "pzl_g_687778379196899118_5473004040073945681", thu: "pzl_u_687778379196899118_1395395284275418104" };
const C = thu ? NHOM.thu : NHOM.that, P = env.PANCAKE_PAGE_ZALO_ID, T = env.PANCAKE_PAGE_ZALO_TOKEN;
const fTin = join(DATA, `${ngay}-tin.txt`), fXls = join(DATA, `BAO CAO XUAT HOA DON ${ngay}.xls`), fDaGui = join(DATA, `da-gui-${ngay}${thu ? "-thu" : ""}.json`);
if (existsSync(fDaGui)) { console.log(`DỪNG: đã gửi báo cáo ${ngay} rồi (${fDaGui}). Không gửi lại.`); process.exit(0); }
// 30/11 (ca 29/11: lịch 17h gửi bản chưa sửa trong lúc phiên chat đang sửa): gửi thật PHẢI xưng tên --ai <ten> và phải là người giữ khoá
// (hoặc chưa ai giữ thì giữ luôn). Người khác đang giữ ⇒ DỪNG, không gửi.
const ai = thu ? null : aiTuThamSo(process.argv);
if (!thu) {
  if (!ai) { console.log("DỪNG: thiếu --ai <ten> (lich-17h | phien-chat). Không gửi."); process.exit(2); }
  const gc = kiemGiuCho(ngay, ai);
  if (!gc.ok) { console.log(`DỪNG: ${gc.lyDo}. Không gửi (người đang giữ khoá sẽ gửi).`); process.exit(2); }
}
for (const x of [fTin, fXls]) if (!existsSync(x)) { console.error(`Thiếu file ${x}`); process.exit(1); }
// giữ chỗ NGAY từ đầu (tạo file kiểu "chỉ tạo nếu chưa có") ⇒ 2 lần chạy cùng lúc thì chỉ 1 lần được gửi
try { writeFileSync(fDaGui, JSON.stringify({ dangGui: true, luc: new Date().toISOString() }), { flag: "wx" }); }
catch { console.log(`DỪNG: đang có lần gửi khác cho ${ngay}. Không gửi lại.`); process.exit(0); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = `https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(P)}`, tk = `page_access_token=${encodeURIComponent(T)}`;
const urlTin = `${base}/conversations/${encodeURIComponent(C)}/messages?${tk}`;
const docLai = async () => ((await (await fetch(urlTin)).json()).messages || []);
const gui = async (body) => { const r = await fetch(urlTin, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); return { ok: r.ok && j.success === true, status: r.status, j }; };

const tin = readFileSync(fTin, "utf8").trim();
const truoc = new Set((await docLai()).map((m) => m.id));
// 1) tin chữ — KHÔNG tự gửi lại khi lỗi (tránh trùng); kiểm xem đã lên chưa rồi mới báo
const a = await gui({ action: "reply_inbox", message: tin });
if (!a.ok) {
  await sleep(4000); const moi = (await docLai()).filter((m) => !truoc.has(m.id));
  writeFileSync(fDaGui, JSON.stringify({ loi: `gửi tin chữ lỗi HTTP ${a.status}`, tinMoiThay: moi.length, luc: new Date().toISOString() }));
  console.error(`LỖI gửi tin chữ (HTTP ${a.status} ${JSON.stringify(a.j).slice(0, 200)}). Tin mới thấy trong nhóm: ${moi.length}. Không gửi tiếp file.`); process.exit(1);
}
await sleep(2000);
// 2) file .xls
const fd = new FormData(); fd.append("file", new Blob([readFileSync(fXls)], { type: "application/vnd.ms-excel" }), `BAO CAO XUAT HOA DON ${ngay}.xls`);
const u = await (await fetch(`${base}/upload_contents?${tk}`, { method: "POST", body: fd })).json().catch(() => ({}));
if (!u.success) { console.error(`LỖI tải file lên Pancake: ${JSON.stringify(u).slice(0, 200)}. Tin chữ ĐÃ gửi, file CHƯA.`); writeFileSync(fDaGui, JSON.stringify({ chu: a.j.id, file: null, luc: new Date().toISOString() })); process.exit(1); }
await sleep(1500);
const b = await gui({ action: "reply_inbox", content_ids: [u.id] });
writeFileSync(fDaGui, JSON.stringify({ noi: thu ? "Zalo riêng Thầy (thử)" : "Group kế toán", chu: a.j.id, file: b.ok ? b.j.id : null, luc: new Date().toISOString(), ai }));
if (ai) thaGiuCho(ngay, ai); // đã gửi xong (da-gui chặn gửi lại) ⇒ trả khoá để người khác làm tin bổ sung nếu cần
// 3) đọc lại nhóm để chắc chắn
await sleep(4000);
// kiểm theo đúng mã tin vừa gửi (không đếm "tin mới" — lần đọc trước khi gửi có thể trả rỗng)
const sau = await docLai(), tim = (id) => sau.find((m) => m.id === id);
const mChu = tim(a.j.id), mFile = b.ok ? tim(b.j.id) : null;
const coChu = !!mChu && /báo cáo xuất hoá đơn/i.test(String(mChu.original_message || mChu.message || ""));
const coFile = !!mFile && (mFile.attachments || []).some((x) => x.type === "document");
console.log(`ĐÃ GỬI vào ${thu ? "Zalo riêng Thầy (thử)" : "Group kế toán"} | tin chữ: ${coChu ? "có" : "CHƯA THẤY"} | file: ${coFile ? "có" : "CHƯA THẤY"}`);
if (!coChu || !coFile) process.exitCode = 1;
if (!b.ok) { console.error(`LỖI gửi file: HTTP ${b.status} ${JSON.stringify(b.j).slice(0, 200)}`); process.exit(1); }
