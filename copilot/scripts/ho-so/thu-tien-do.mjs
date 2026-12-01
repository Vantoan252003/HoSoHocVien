// THỬ (28/11): đo độ dài hội thoại và độ bắt tên bài trên vài hội thoại. CHỈ ĐỌC Pancake. Chỉ in số đếm + tên bài trong danh mục, không in tin nhắn, không in tên học viên.
import fs from "node:fs";
import { layTinNhan } from "../../server/pancake.mjs";
import { traViTri } from "../../server/giao-trinh.mjs";
const NOI = JSON.parse(fs.readFileSync(new URL("../../data-private/ho-so-hoc-vien/noi-pancake.json", import.meta.url)));
const conv = [...new Set(Object.values(NOI).filter((v) => v.page === "LON").map((v) => v.conv))];
const N = +(process.argv[2] || 15), MAX = +(process.argv[3] || 3000);
// lấy mẫu rải đều
const mau = Array.from({ length: N }, (_, i) => conv[Math.floor((i + 0.5) * conv.length / N)]);
let tong = 0, gvTong = 0, t0 = Date.now();
for (const c of mau) {
  const a = Date.now();
  const { list } = await layTinNhan(c, MAX);
  const gv = list.filter((m) => m.vai === "gv");
  const ev = new Map();
  for (const m of gv) {
    const r = traViTri("nlcb-7", m.text, "", null);
    for (const k of r.ketQua) {
      const key = k.ma || "?" + k.ten; const d = String(m.utc).slice(0, 10);
      if (!ev.has(key)) ev.set(key, { ten: k.ten, tt: k.trangThai, tu: d, den: d, n: new Set() });
      const e = ev.get(key); e.den = d; e.n.add(d);
    }
  }
  tong += list.length; gvTong += gv.length;
  console.log(`hội thoại #${mau.indexOf(c) + 1}: ${list.length} tin (${gv.length} GV), ${list.length ? String(list[0].utc).slice(0, 10) + "→" + String(list.at(-1).utc).slice(0, 10) : ""}, ${((Date.now() - a) / 1000).toFixed(0)}s, ${ev.size} bài`);
  for (const e of [...ev.values()].sort((x, y) => x.tu.localeCompare(y.tu))) console.log(`   ${e.tu}→${e.den} · ${e.n.size} ngày · ${e.tt} · ${e.ten}`);
}
console.log(`Tổng ${tong} tin, ${gvTong} tin GV, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
