// ĐO (chỉ đọc, chỉ đếm, KHÔNG in nội dung tin nhắn): trong các hội thoại có hoạt động 24 giờ qua,
// tin của phía trang có kèm danh tính nhân viên (from.uid / admin_name) không, và có những dạng "người gửi" nào.
// Mục đích: trả lời câu "có tự ghi nhận chính xác GV nào gửi tin không, kể cả khi gửi qua Meta?"
import { env } from "../lib/ai.mjs";
const PAGE = env.PANCAKE_PAGE_LON_ID, TOK = env.PANCAKE_PAGE_LON_TOKEN;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
async function get(url) {
  for (let i = 0; i < 4; i++) {
    const w = last + 450 - Date.now(); if (w > 0) await sleep(w); last = Date.now();
    const res = await fetch(url).catch(() => null);
    if (!res || res.status === 429 || res.status >= 500) { await sleep(1500 * (i + 1)); continue; }
    return res.json();
  }
  throw new Error("Pancake không phản hồi");
}
const gio = Number(process.argv[2] || 24), toiDa = Number(process.argv[3] || 60);
const until = Math.floor(Date.now() / 1000), since = until - gio * 3600;
const b = await get(`https://pages.fm/api/public_api/v2/pages/${PAGE}/conversations?fields=id,updated_at&since=${since}&until=${until}&page_access_token=${TOK}`);
const convs = (b?.conversations ?? []).filter((c) => c?.id).slice(0, toiDa);

const dem = { hoiThoai: convs.length, tinTrang: 0, coUid: 0, coAdminName: 0, khongDanhTinh: 0, tinHV: 0 };
const nguoi = new Map(); const dangKhong = new Map(); const khoaFrom = new Map(); const khoaTin = new Map();
const theoGio = new Map(); // giờ VN của tin không danh tính
const mau = []; // vài mẫu tin không danh tính (chỉ cấu trúc, không nội dung)
for (const c of convs) {
  const body = await get(`https://pages.fm/api/public_api/v1/pages/${PAGE}/conversations/${encodeURIComponent(c.id)}/messages?page_access_token=${TOK}`);
  for (const m of body?.messages ?? []) {
    const f = m.from ?? {};
    for (const k of Object.keys(f)) khoaFrom.set(k, (khoaFrom.get(k) || 0) + 1);
    for (const k of Object.keys(m)) khoaTin.set(k, (khoaTin.get(k) || 0) + 1);
    const laTrang = !!f.uid || f.id === PAGE;
    if (!laTrang) { dem.tinHV++; continue; }
    if (new Date(String(m.inserted_at) + "Z") < new Date(since * 1000)) continue;
    dem.tinTrang++;
    if (f.uid) dem.coUid++;
    if (f.admin_name) { dem.coAdminName++; nguoi.set(f.admin_name, (nguoi.get(f.admin_name) || 0) + 1); }
    if (f.platform) dangKhong.set("platform=" + f.platform + (f.admin_name ? "+tên" : "-tên"), (dangKhong.get("platform=" + f.platform + (f.admin_name ? "+tên" : "-tên")) || 0) + 1);
    if (f.admin_name && !f.uid) dangKhong.set("tên-không-uid:" + Object.keys(f).sort().join("|"), (dangKhong.get("tên-không-uid:" + Object.keys(f).sort().join("|")) || 0) + 1);
    if (!f.uid && !f.admin_name) {
      dem.khongDanhTinh++;
      const dang = (m.attachments ?? []).map((a) => a?.type).join("+") || (m.message ? "chữ" : "khác");
      dangKhong.set(dang, (dangKhong.get(dang) || 0) + 1);
      const h = (new Date(String(m.inserted_at) + "Z").getUTCHours() + 7) % 24; theoGio.set(h, (theoGio.get(h) || 0) + 1);
      if (mau.length < 4) mau.push({ khoaFrom: Object.keys(f), coApp: m.app_id ?? m.application ?? null, tags: m.tags ?? null, is_removed: m.is_removed ?? null, loai: m.type ?? null });
    }
  }
}
console.log(JSON.stringify(dem));
console.log("Tỉ lệ tin của trang CÓ tên nhân viên:", (100 * dem.coAdminName / Math.max(1, dem.tinTrang)).toFixed(1) + "%", "| có uid:", (100 * dem.coUid / Math.max(1, dem.tinTrang)).toFixed(1) + "%");
console.log("Số người gửi khác nhau (đã ẩn tên):", nguoi.size, "| phân bố:", [...nguoi.values()].sort((a, b) => b - a).join(","));
console.log("Tin KHÔNG danh tính theo dạng:", Object.fromEntries(dangKhong), "| theo giờ VN:", Object.fromEntries([...theoGio].sort((a, b) => a[0] - b[0])));
console.log("Các trường trong from:", Object.fromEntries(khoaFrom));
console.log("Các trường trong tin:", [...khoaTin.keys()].join(","));
console.log("Mẫu cấu trúc tin không danh tính:", JSON.stringify(mau));
