// Đối chiếu thẻ bối cảnh đã lưu với lịch sử thật của CHÍNH hội thoại đó. In tối thiểu để chẩn đoán.
import { readFileSync, readdirSync } from "node:fs";
import { layTinNhan } from "../server/pancake.mjs";
const dir = new URL("../data-private/the-boi-canh/", import.meta.url);
const file = readdirSync(dir).find((f) => f.includes(process.argv[2]));
const convId = decodeURIComponent(file.replace(/\.json$/, ""));
const saved = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
const { list } = await layTinNhan(convId);
console.log(`Hội thoại …${convId.slice(-4)}: ${list.length} tin, từ ${list[0]?.t} đến ${list.at(-1)?.t}`);
console.log("5 tin cuối (người · giờ · 60 ký tự đầu):");
for (const m of list.slice(-5)) console.log(`  ${m.vai} · ${m.t} · ${m.clip ? "[clip] " : ""}${m.text.slice(0, 60)}`);
const tail = list.slice(-160);
console.log(`AI chỉ thấy 160 tin cuối: từ ${tail[0]?.t} đến ${tail.at(-1)?.t}`);
const c = saved.card;
console.log("\nThẻ: đang tập =", c.dang_tap?.bai, "| lần trước =", c.lan_truoc?.ngay, "| lỗi cũ =", (c.loi_cu || []).map((e) => e.ten.slice(0, 30)).join(" ; "));
console.log("Nguồn được trích (mã → ngày):", Object.entries(saved.nguon || {}).map(([k, v]) => `${k}→${v.t.slice(0, 10)}`).join(", "));
const tim = (w) => list.map((m, i) => (m.text.toLowerCase().includes(w) ? `m${i + 1}@${m.t.slice(0, 10)}` : null)).filter(Boolean);
for (const w of (process.argv.slice(3))) console.log(`Tìm "${w}":`, tim(w.toLowerCase()).slice(-6).join(", ") || "KHÔNG CÓ");
