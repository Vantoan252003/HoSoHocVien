// Kiểm tra token Pancake: CHỈ ĐỌC, chỉ xin trường id + thời gian của hội thoại.
// Không in token, không in tên khách, không in nội dung tin nhắn.
// Chạy: node scripts/kiem-tra-token.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries(
  readFileSync(join(here, "..", "bi-mat.local.env"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);

const BASE = "https://pages.fm/api/public_api/v2";
const mask = (s) => String(s).replace(/(page_access_token|access_token)=[^&\s"]+/g, "$1=***");

async function check(label, id, token) {
  if (!token) return console.log(`${label}: bỏ qua (chưa dán token)`);
  if (!id) return console.log(`${label}: có token nhưng thiếu ID trang, chưa gọi được`);
  const url = `${BASE}/pages/${encodeURIComponent(id)}/conversations?fields=id,updated_at&page_access_token=${encodeURIComponent(token)}`;
  try {
    const res = await fetch(url, { headers: { accept: "application/json" } });
    const text = await res.text();
    let body; try { body = JSON.parse(text); } catch { body = null; }
    if (res.status === 401 || res.status === 403) return console.log(`${label}: ✗ token bị từ chối (HTTP ${res.status})`);
    if (res.status === 429) return console.log(`${label}: ⚠ Pancake báo gọi quá nhanh (429), thử lại sau ít giây`);
    if (!res.ok) return console.log(`${label}: ✗ HTTP ${res.status} ${mask(body?.message ?? "").slice(0, 120)}`);
    if (body && body.success === false) return console.log(`${label}: ✗ Pancake trả lỗi: error_code=${body.error_code ?? "?"} ${mask(body.message ?? "").slice(0, 120)}`);
    const convs = Array.isArray(body?.conversations) ? body.conversations : null;
    if (!convs) return console.log(`${label}: ⚠ gọi được nhưng không thấy danh sách hội thoại (cấu trúc lạ, các khoá: ${Object.keys(body ?? {}).join(", ")})`);
    const times = convs.map((c) => c.updated_at).filter(Boolean).sort();
    console.log(`${label}: ✓ TOKEN HỢP LỆ. Đọc được ${convs.length} hội thoại gần nhất` +
      (times.length ? ` (cập nhật từ ${times[0]} đến ${times[times.length - 1]})` : ""));
    console.log(`   định dạng thời gian mẫu: ${JSON.stringify(times[times.length - 1] ?? null)}`);
  } catch (e) {
    console.log(`${label}: ✗ không kết nối được: ${mask(e?.cause?.code ?? e?.message ?? e)}`);
  }
}

await check("Page lớn", env.PANCAKE_PAGE_LON_ID, env.PANCAKE_PAGE_LON_TOKEN);
await check("Page nhỏ", env.PANCAKE_PAGE_NHO_ID, env.PANCAKE_PAGE_NHO_TOKEN);
