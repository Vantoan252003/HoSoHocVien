// KIỂM TAY trước 17h (lịch 16h chuẩn bị dùng): đọc trực tiếp Pancake các khách bị đỏ + khách đã được gửi STK mà máy không thấy ảnh CK,
// tải ẢNH KHÁCH gửi trong kỳ về DATA/anh-xem/<ngay>/ để người/Claude mở xem tận mắt (máy đọc ảnh có thể sót — vd 24/11 sót 2 ảnh VPBank).
// Chỉ ĐỌC Pancake. Dùng: node xem-anh-khach.mjs <dd-mm-yyyy>   (cần DATA/<ngay>.json từ quet-dan.mjs --gop)
// Ra: DATA/xem-anh-<ngay>.json + in danh sách khách có ảnh kèm đường dẫn ảnh.
import { env } from "../../lib/ai.mjs";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DATA = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data-private", "xuat-hoa-don");
const ngay = process.argv[2];
if (!/^\d{2}-\d{2}-\d{4}$/.test(ngay || "")) { console.error("Cần ngày dạng dd-mm-yyyy"); process.exit(1); }
const q = JSON.parse(readFileSync(join(DATA, `${ngay}.json`), "utf8"));
const DIR = join(DATA, "anh-xem", ngay); mkdirSync(DIR, { recursive: true });
const KENH = { [env.PANCAKE_PAGE_LON_ID]: "LON", [env.PANCAKE_PAGE_NHO_ID]: "NHO" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const utc = (s) => Date.parse(String(s).endsWith("Z") ? s : s + "Z");
const vn = (t) => new Date(t + 7 * 3600e3).toISOString().slice(5, 16).replace("T", " ");
const get = async (u) => { for (let i = 0; i < 4; i++) { try { const j = await (await fetch(u)).json(); if (j?.messages) return j; } catch {} await sleep(1500 * (i + 1)); } return null; };

// 25/11: trước đây chỉ xem dòng đỏ LÚC QUÉT ⇒ sót Daniel Nguyen (ảnh "Payment in progress" lúc quét coi là tốt, tới đối chiếu mới đỏ).
// Giờ xem MỌI khách chưa được ghép xanh trong bản đối chiếu (DATA/<ngay>-chot.json, chạy lam-bao-cao trước) + ứng viên.
const fChot = join(DATA, `${ngay}-chot.json`);
const xanh = existsSync(fChot) ? new Set(JSON.parse(readFileSync(fChot, "utf8")).dong.filter((r) => !r.do && r.hoiThoai).map((r) => r.hoiThoai)) : null;
if (!xanh) console.log("LƯU Ý: chưa có bản đối chiếu, chỉ xem dòng đỏ lúc quét — chạy lam-bao-cao.mjs trước rồi chạy lại.");
const ds = [...new Map([...q.dong.filter((r) => (xanh ? !xanh.has(r.hoiThoai) : r.do)), ...(q.ungVien || [])].map((r) => [r.hoiThoai, r])).values()]; // 1 khách 1 lần
const out = [];
for (const r of ds) {
  const ma = String(r.hoiThoai).startsWith("pzl") ? "ZALO" : KENH[String(r.hoiThoai).split("_")[0]];
  if (!ma) { out.push({ ten: r.ten, loi: "không rõ kênh" }); continue; }
  const P = env[`PANCAKE_PAGE_${ma}_ID`], T = env[`PANCAKE_PAGE_${ma}_TOKEN`];
  // đọc lùi nhiều trang (mỗi trang 30 tin) tới khi chạm đầu kỳ — khách nhắn nhiều thì ảnh CK nằm ở trang sau (24/11: Hoàng Thuý Hạnh)
  let tin = [], loiDoc = false;
  for (let trang = 0; trang < 6; trang++) {
    const j = await get(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(P)}/conversations/${encodeURIComponent(r.hoiThoai)}/messages?page_access_token=${encodeURIComponent(T)}${trang ? `&current_count=${tin.length}` : ""}`);
    if (!j) { loiDoc = !trang; break; }
    const moi = j.messages.filter((m) => m?.id && !tin.some((x) => x.id === m.id)); tin = [...tin, ...moi];
    if (j.messages.length < 30 || !moi.length || Math.min(...j.messages.map((m) => utc(m.inserted_at))) < q.tuMs) break;
    await sleep(300);
  }
  if (loiDoc) { out.push({ ten: r.ten, kenh: ma, loi: "không đọc được (mạng?)" }); continue; }
  const anh = [];
  for (const m of tin) {
    const t = utc(m.inserted_at), f = m.from || {};
    const page = !!f.uid || f.id === P || f.name === "Thầy Minh Piano";
    if (page || t < q.tuMs || t > q.denMs + 60e3) continue;
    for (const [i, a] of (m.attachments || []).filter((a) => a?.type === "photo" && a.url).entries()) {
      const file = join(DIR, `${encodeURIComponent(r.hoiThoai)}-${t}-${i}.jpg`);
      if (!existsSync(file)) { try { writeFileSync(file, Buffer.from(await (await fetch(a.url)).arrayBuffer())); } catch { continue; } }
      anh.push({ luc: vn(t), file, chuKem: String(m.original_message || m.message || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 100) });
    }
  }
  out.push({ ten: r.ten, kenh: ma, hoiThoai: r.hoiThoai, loai: r.ungVien ? "ứng viên (được gửi STK, máy không thấy ảnh CK)" : "chưa ghép được tiền về", anh });
  await sleep(300);
}
writeFileSync(join(DATA, `xem-anh-${ngay}.json`), JSON.stringify(out, null, 1));
const coAnh = out.filter((o) => o.anh?.length), loi = out.filter((o) => o.loi);
console.log(`XEM ẢNH ${ngay} | đã đọc ${out.length} khách | có ảnh cần mở xem: ${coAnh.length} | đọc lỗi: ${loi.length}`);
for (const o of coAnh) { console.log(`\n# ${o.ten} (${o.kenh}) — ${o.loai}`); for (const a of o.anh) console.log(`  ${a.luc} ${a.file}${a.chuKem ? " | " + a.chuKem : ""}`); }
for (const o of loi) console.log(`LỖI: ${o.ten} ${o.loi}`);
