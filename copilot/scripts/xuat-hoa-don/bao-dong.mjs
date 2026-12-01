// BÁO ĐỘNG CHƯA GỬI KẾ TOÁN (Thầy duyệt 28/11/2026 sau 2 ngày gửi trễ 26–27/11).
// Chạy bằng lịch Mac (com.kimlanmusic.bao-dong) lúc 17:10, 17:20, 17:40 — KHÔNG cần Claude, nên vẫn báo được khi Claude hết lượt / treo.
// Nếu tới giờ đó chưa có DATA/da-gui-<hôm nay>.json ⇒ hiện thông báo trên Mac + nhắn Zalo RIÊNG cho Thầy (Nguyễn Hoàng Minh) qua Pancake.
// CHỈ nhắn Zalo riêng của Thầy, không nhắn group, không nhắn ai khác. Mỗi mốc giờ nhắn tối đa 1 lần.
// Dùng: node bao-dong.mjs [--thu]   (--thu = nhắn thử ngay, không cần kiểm giờ)
import { env } from "../../lib/ai.mjs";
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "..", "data-private", "xuat-hoa-don");
const DIR = join(DATA, "bao-dong"); mkdirSync(DIR, { recursive: true });
const THAY = "pzl_u_687778379196899118_1395395284275418104"; // Zalo riêng Thầy (như gui-zalo.mjs --thu)
const thu = process.argv.includes("--thu");
const vn = new Date(Date.now() + 7 * 3600e3), p = (n) => String(n).padStart(2, "0");
const ngay = `${p(vn.getUTCDate())}-${p(vn.getUTCMonth() + 1)}-${vn.getUTCFullYear()}`, gio = `${p(vn.getUTCHours())}:${p(vn.getUTCMinutes())}`;
const log = (s) => { const f = join(DIR, "bao-dong.log"), t = new Date(Date.now() + 7 * 3600e3); writeFileSync(f, `${ngay} ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}:${p(t.getUTCSeconds())} ${s}\n`, { flag: "a" }); console.log(s); };

if (!thu && existsSync(join(DATA, `da-gui-${ngay}.json`))) { log("đã gửi kế toán — không báo"); process.exit(0); }
if (!thu && vn.getUTCHours() < 17) { log("chưa tới 17h — bỏ qua"); process.exit(0); }
// 30/11 (ca 29/11: Mac ngủ ⇒ lịch 17:10 chạy trễ lúc 17:15, bị xếp vào mốc "b" của 17:20; mạng rớt nên nhắn lỗi; 17:20 thấy mốc "b" đã có file
// ⇒ "đã báo rồi" và KHÔNG nhắn lại): mốc = mốc lịch gần nhất đã qua (17:10 a / 17:20 b / 17:40 c), và chỉ coi là "đã báo" khi nhắn Zalo THÀNH CÔNG.
const ph = vn.getUTCMinutes();
const moc = thu ? `thu-${Date.now()}` : `${ngay}-${vn.getUTCHours()}${vn.getUTCHours() > 17 || ph >= 40 ? "c" : ph >= 20 ? "b" : "a"}`;
const fMoc = join(DIR, `${moc}.json`);
const daBao = (() => { try { return JSON.parse(readFileSync(fMoc, "utf8")).ok === true; } catch { return false; } })();
if (daBao) { log("mốc này đã báo rồi"); process.exit(0); }

// Đoán lý do để Thầy biết nhanh
const co = (f) => existsSync(join(DATA, f));
let lyDo = "chưa rõ lý do";
try {
  const ql = readFileSync(join(DATA, "dan", "quet-dan.log"), "utf8").trim().split("\n").slice(-3).join(" ");
  // 30/11: file tin của bản tạm 13h/16h có từ trưa ⇒ chỉ tính "đã làm" khi file tin được làm SAU 17:00 hôm nay
  const moc17 = Date.parse(`${ngay.split("-").reverse().join("-")}T17:00:00+07:00`);
  const tinCuoi = co(`${ngay}-tin.txt`) && statSync(join(DATA, `${ngay}-tin.txt`)).mtimeMs >= moc17;
  let khoa = ""; try { const k = JSON.parse(readFileSync(join(DATA, `giu-cho-${ngay}.json`), "utf8")); khoa = ` "${k.ai}" đang giữ khoá làm báo cáo.`; } catch {}
  if (/LỖI/.test(ql)) lyDo = "quét Pancake bị lỗi (có thể mạng rớt)";
  else if (!tinCuoi) lyDo = "chưa làm xong báo cáo cuối ngày (có thể Claude hết lượt, lịch 17h không chạy, hoặc đang quét)";
  else lyDo = "báo cáo đã làm nhưng chưa gửi (có thể đang chạy hoặc bị giữ)";
  lyDo += khoa;
} catch {}
const chu = `${thu ? "[THỬ] " : ""}⚠️ ${gio} CHƯA GỬI báo cáo xuất hoá đơn ${ngay} cho kế toán — ${lyDo}. Thầy nhắn chị Hồng giúp em, rồi mở Claude chạy "xuất hoá đơn".`;

try { execFileSync("osascript", ["-e", `display notification ${JSON.stringify(chu)} with title "Kim Lân: CHƯA GỬI KẾ TOÁN" sound name "Basso"`]); } catch {}

const P = env.PANCAKE_PAGE_ZALO_ID, T = env.PANCAKE_PAGE_ZALO_TOKEN;
const u = `https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(P)}/conversations/${encodeURIComponent(THAY)}/messages?page_access_token=${encodeURIComponent(T)}`;
// 30/11: mạng rớt thì thử lại mỗi 30 giây, tối đa ~8 phút (chưa tới mốc lịch sau). Vẫn lỗi ⇒ mốc sau tự thử lại (file mốc ghi ok:false).
let ok = false, loi = "";
const HAN = Date.now() + (thu ? 60e3 : 8 * 60e3);
for (let i = 0; !ok && Date.now() < HAN; i++) {
  if (i > 0) { await new Promise((x) => setTimeout(x, 30000)); if (!thu && existsSync(join(DATA, `da-gui-${ngay}.json`))) { log("trong lúc chờ mạng, báo cáo đã được gửi — không báo"); process.exit(0); } }
  try {
    const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "reply_inbox", message: chu }), signal: AbortSignal.timeout(25000) });
    const j = await r.json().catch(() => ({}));
    ok = r.ok && j.success === true; if (!ok) loi = `HTTP ${r.status} ${String(j.message || "").slice(0, 100)}`;
  } catch (e) { loi = String(e.message).slice(0, 100); }
  if (!ok) log(`thử nhắn Zalo lần ${i + 1} lỗi (${loi}) — thử lại sau 30 giây`);
}
writeFileSync(fMoc, JSON.stringify({ ok, loi, chu, luc: new Date().toISOString() }));
log(ok ? `ĐÃ BÁO Thầy qua Zalo: ${chu}` : `LỖI nhắn Zalo Thầy (${loi}) sau ~8 phút thử lại — chỉ hiện thông báo trên Mac; mốc sau sẽ thử nhắn lại`);
if (!ok) try { execFileSync("osascript", ["-e", `display notification ${JSON.stringify("Không nhắn được Zalo (mạng?). " + chu)} with title "Kim Lân: CHƯA GỬI KẾ TOÁN" sound name "Basso"`]); } catch {}
