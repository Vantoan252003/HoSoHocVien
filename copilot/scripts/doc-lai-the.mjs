// Buộc đọc lại thẻ của một hội thoại đã lưu (theo 4 số cuối) và in phần tóm tắt để quản lý so với Pancake.
import { readdirSync } from "node:fs";
const f = readdirSync(new URL("../data-private/the-boi-canh/", import.meta.url)).find((x) => x.includes(process.argv[2]));
const id = f.replace(/\.json$/, "");
await new Promise((r) => setTimeout(r, 1500));
const r = await fetch(`http://127.0.0.1:8787/api/hoi-thoai/${id}/the?doc_lai=1`, { headers: { "X-Tro-Ly": "1" } });
const j = await r.json(); if (j.loi) { console.log("✗", j.loi); process.exit(1); }
const c = j.card;
console.log(`đọc ${j.soTin} tin · ${j.ai.giay}s · $${j.ai.usd.toFixed(5)}`);
console.log("Gọi là:", c.xung_ho?.cap, `(${c.xung_ho?.tep})`, "|", c.xung_ho?.can_cu, c.xung_ho?.tuCode ? "[code đếm]" : "[AI đoán]");
console.log("Đang tập:", c.dang_tap?.bai, `(bắt đầu ${c.dang_tap?.bat_dau}, ${c.dang_tap?.so_phien} lần sửa)`);
console.log("Lần trước:", c.lan_truoc?.ngay, "| giao:", c.lan_truoc?.giao, "| khen:", c.lan_truoc?.khen);
console.log("Lỗi cũ:", (c.loi_cu || []).length ? c.loi_cu.map((e) => `${e.ten} [${e.trang_thai}]`).join(" ; ") : "(không có)");
console.log("Cần lưu ý:", c.can_luu_y ? `${c.can_luu_y.da_qua ? "[ĐÃ QUA] " : ""}${c.can_luu_y.noi_dung}` : "(không có)");
console.log("Phiên này:", c.phien_moi?.tac_vu, "|", c.phien_moi?.ly_do);
