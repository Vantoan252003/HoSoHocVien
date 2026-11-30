// 29/11 (thầy yêu cầu): đổi tag CB-G1 (179) → CB-G2 (180) cho danh sách đã lọc trong data-private/doi-tag-g1/doi-tag.json.
// Mặc định CHẠY THỬ (không gọi Pancake). Thêm --that để đổi thật.
// Thứ tự: thêm CB-G2 trước, thấy CB-G2 đã có rồi mới gỡ CB-G1 (lỡ đứt giữa chừng thì học viên vẫn có ít nhất một tag trình độ).
// Gắn tag không gửi tin, không đổi trạng thái đọc (đã kiểm 21-22/11). Ghi nhật ký từng người vào doi-tag-nhat-ky.json.
import fs from "node:fs";
import { env } from "../../lib/ai.mjs";

const D = new URL("../../data-private/doi-tag-g1/", import.meta.url);
const DS = JSON.parse(fs.readFileSync(new URL("doi-tag.json", D)));
const F_NK = new URL("doi-tag-nhat-ky.json", D);
const NK = fs.existsSync(F_NK) ? JSON.parse(fs.readFileSync(F_NK)) : {};
const THAT = process.argv.includes("--that");
const id = env.PANCAKE_PAGE_LON_ID, tk = env.PANCAKE_PAGE_LON_TOKEN;
const G1 = 179, G2 = 180;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tag(conv, action, tag_id) {
  for (let i = 1; i <= 4; i++) {
    await sleep(500);
    const r = await fetch(`https://pages.fm/api/public_api/v1/pages/${id}/conversations/${encodeURIComponent(conv)}/tags?page_access_token=${encodeURIComponent(tk)}`,
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, tag_id }) }).catch(() => ({ status: 0 }));
    if (r.status === 429 || r.status >= 500 || r.status === 0) { await sleep(1500 * i); continue; }
    const b = await r.json().catch(() => null);
    if (!r.ok || b?.success === false) throw new Error(`HTTP ${r.status}`);
    const ds = (b?.data ?? b?.tags ?? []).map((t) => +(t?.id ?? t)).filter((x) => !isNaN(x));
    return ds;
  }
  throw new Error("Pancake không phản hồi");
}

let ok = 0, bo = 0, loi = 0;
for (const x of DS) {
  if (NK[x.conv]?.ketQua === "đã đổi") { bo++; continue; }
  if (!THAT) { ok++; continue; }
  try {
    const sau1 = await tag(x.conv, "add", G2);
    if (sau1.length && !sau1.includes(G2)) throw new Error("chưa thấy CB-G2 sau khi thêm");
    const sau2 = await tag(x.conv, "remove", G1);
    if (sau2.length && sau2.includes(G1)) throw new Error("CB-G1 vẫn còn");
    NK[x.conv] = { ten: x.ten, ketQua: "đã đổi", luc: new Date().toISOString(), tagSau: sau2 };
    ok++;
  } catch (e) { NK[x.conv] = { ten: x.ten, ketQua: "lỗi", loi: String(e.message).slice(0, 80), luc: new Date().toISOString() }; loi++; }
  fs.writeFileSync(F_NK, JSON.stringify(NK, null, 1));
}
console.log(THAT ? "ĐỔI THẬT" : "CHẠY THỬ (chưa đụng Pancake)", "| cần đổi:", DS.length, "| xong:", ok, "| đã đổi từ trước:", bo, "| lỗi:", loi);
