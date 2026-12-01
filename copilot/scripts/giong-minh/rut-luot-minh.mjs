// 30/11/2026 — Từ dữ liệu thô (hoi-thoai-co-minh.jsonl) rút các LƯỢT thầy Minh tự tay viết, bỏ tin mẫu, kèm ngữ cảnh.
// Chạy offline, không gọi Pancake, không gọi AI.
//   node scripts/giong-minh/rut-luot-minh.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data-private", "giong-minh");
const TEN_MINH = /^nguy[eễ]n ho[aà]ng minh$/i;
const laMinh = (x) => x.gv && x.an && TEN_MINH.test(x.an.normalize("NFC").trim());
const vn = (iso) => { const d = new Date(String(iso).replace(/(\.\d+)?$/, "Z")); d.setUTCHours(d.getUTCHours() + 7); const p = (n) => String(n).padStart(2, "0"); return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`; };
const chuan = (s) => String(s).normalize("NFC").toLowerCase().replace(/https?:\/\/\S+/g, "<link>").replace(/\d+/g, "#").replace(/\s+/g, " ").trim();

// Tin mẫu đã biết (founder dặn bỏ) + mẫu chung của Page.
const MAU = [
  /chào mừng/i, /sau đây là chi tiết cách học/i, /tripod/i, /trong 6 dòng nhạc/i,
  /black friday/i, /ưu đãi duy nhất/i, /cô chú, anh chị em học viên thân mến/i,
  // 30/11: mẫu có chèn tên/ngày nên không trùng y hệt giữa các hội thoại
  /thông báo hết hạn bảo lưu/i, /mình kiểm tra gmail để nhận file tài liệu/i, /hiện tại như mình thấy thầy đang bị rep sửa bài/i,
  /hiện thầy có một group học tập/i, /nhân ngày phụ nữ việt nam/i,
];

const hts = readFileSync(join(OUT, "hoi-thoai-co-minh.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
// Đếm mỗi câu chuẩn hoá xuất hiện ở bao nhiêu hội thoại (tin dán giống hệt nhau ⇒ tin mẫu).
const soHT = new Map();
for (const h of hts) for (const k of new Set(h.tin.filter((x) => x.gv && x.text.length >= 25).map((x) => chuan(x.text).slice(0, 120)))) soHT.set(k, (soHT.get(k) ?? 0) + 1);
// Regex mẫu chỉ áp khi câu MỞ ĐẦU bằng cụm đó hoặc tin dài (>200 ký tự): tránh loại nhầm câu viết tay như "trong 6 dòng nhạc của thầy ko có…".
const mauRegex = (s) => MAU.some((r) => new RegExp("^[^\\p{L}]*" + r.source, "iu").test(s) || (s.length > 200 && r.test(s)));
const laMau = (x) => x.text.length >= 25 && ((soHT.get(chuan(x.text).slice(0, 120)) ?? 0) >= 3 || mauRegex(x.text));

const luot = []; const dem = { hoiThoai: hts.length, tinMinh: 0, tinMinhMau: 0, tinMinhAnhFile: 0, tinMinhTay: 0, cuNhat: null, moiNhat: null };
const lyDoMau = new Map();
for (const h of hts) {
  const ds = h.tin;
  for (let i = 0; i < ds.length; i++) {
    if (!laMinh(ds[i])) continue;
    let j = i; while (j + 1 < ds.length && laMinh(ds[j + 1])) j++;
    const bong = ds.slice(i, j + 1);
    const tay = [], mau = [];
    for (const b of bong) {
      dem.tinMinh++;
      if (!dem.cuNhat || b.t < dem.cuNhat) dem.cuNhat = b.t; if (!dem.moiNhat || b.t > dem.moiNhat) dem.moiNhat = b.t;
      if (laMau(b)) { mau.push(b); dem.tinMinhMau++; const k = chuan(b.text).slice(0, 60); lyDoMau.set(k, (lyDoMau.get(k) ?? 0) + 1); }
      else if (!b.text) { dem.tinMinhAnhFile++; tay.push(b); }
      else { dem.tinMinhTay++; tay.push(b); }
    }
    if (tay.some((b) => b.text)) {
      const truoc = ds.slice(Math.max(0, i - 5), i), sau = ds.slice(j + 1, j + 4);
      luot.push({ ht: h.id, ten: h.meta?.ten ?? null, gt: h.meta?.gt ?? null, hv: h.hv, ghiChu: h.meta?.ghiChu?.slice(0, 2) ?? [],
        t: bong[0].t, truoc, minh: bong.map((b) => ({ ...b, mau: laMau(b) })), sau });
    }
    i = j;
  }
}
luot.sort((a, b) => String(a.t).localeCompare(String(b.t)));
writeFileSync(join(OUT, "luot-minh.json"), JSON.stringify({ dem, luot }));

const ten = (x) => laMinh(x) ? "MINH" : x.gv ? `GV:${x.an ?? "trang/bot"}` : "HV";
const dong = (x, mau) => `  [${vn(x.t)}] ${ten(x)}${mau ? " (MẪU)" : ""}: ${x.text ? x.text.replace(/\n/g, "\n      ") : `<${x.att.join(",") || "trống"}>`}${x.text && x.att.length ? ` <${x.att.join(",")}>` : ""}`;
let txt = `LƯỢT THẦY MINH TỰ VIẾT — ${luot.length} lượt, ${hts.length} hội thoại\n`;
for (const [k, L] of luot.entries()) {
  txt += `\n=== #${k + 1} · ${L.ten ?? "?"} (${L.gt ?? "?"}${L.hv ? ", tag HV" : ""}) · ${vn(L.t)} · ${L.ht}\n`;
  for (const x of L.truoc) txt += dong(x) + "\n";
  txt += "  ----\n";
  for (const x of L.minh) txt += dong(x, x.mau) + "\n";
  txt += "  ----\n";
  for (const x of L.sau) txt += dong(x) + "\n";
}
writeFileSync(join(OUT, "doc-luot-minh.txt"), txt);
console.log(dem, "lượt:", luot.length);
console.log("Mẫu hay gặp:", [...lyDoMau.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15));
