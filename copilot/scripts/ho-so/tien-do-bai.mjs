// Tiến độ bài học của học viên, đọc từ Pancake (thầy yêu cầu 28/11). CHỈ ĐỌC: không gửi tin, không gắn tag, không đổi trạng thái đọc.
// Không dùng AI: tên bài dò bằng danh mục giáo trình (server/giao-trinh.mjs, cùng danh mục extension Trợ lý đang dùng).
// Chỉ xét TIN GV (giao bài, sửa bài). Mỗi bài: ngày GV nhắc lần đầu, lần gần nhất, số ngày có nhắc.
// Lọc nhiễu:
//   - tin mẫu (cùng một nội dung xuất hiện ở từ 4 hội thoại trở lên: tin chào mừng, tin liệt kê bài) ⇒ bỏ;
//   - một tin nhắc từ 3 bài trở lên (đang liệt kê, không phải giao bài) ⇒ bỏ;
//   - tên trùng nhiều trang mà tin không ghi trang ⇒ giữ, đánh dấu "chưa rõ trang"; tên khớp nhiều bài KHÁC nhau ⇒ bỏ.
// Ra: data-private/ho-so-hoc-vien/tien-do.json (mã khoá → các bài). Bộ đệm: data-private/tien-do/bo-dem.json (chỉ ngày + mã bài, không lưu chữ tin nhắn).
// Chạy:  node scripts/ho-so/tien-do-bai.mjs --het          quét mọi hội thoại đã nối mã khoá (bỏ qua hội thoại đã quét; --lai để quét lại)
//        node scripts/ho-so/tien-do-bai.mjs --moi          chỉ quét hội thoại có tin mới từ lần chạy trước
//        node scripts/ho-so/tien-do-bai.mjs --gioi 100     dừng sau 100 hội thoại
//        node scripts/ho-so/tien-do-bai.mjs --co-bai n7-10 --den 06:45   đọc lại các hội thoại từng khớp một bài, dừng lúc 06:45
//        node scripts/ho-so/tien-do-bai.mjs --ra           chỉ gom lại file ra từ bộ đệm
// Chỉ in số đếm, không in tên, không in nội dung tin.
import fs from "node:fs";
import crypto from "node:crypto";
import { layTinNhan, hoiThoaiVuaCapNhat } from "../../server/pancake.mjs";
import { traViTri, boDau, napDanhMuc } from "../../server/giao-trinh.mjs";

const BAN = "nlcb-7", MAU_TOI_THIEU = 4, LIET_KE = 3;
const D = new URL("../../data-private/ho-so-hoc-vien/", import.meta.url);
const D_DEM = new URL("../../data-private/tien-do/", import.meta.url);
const F_DEM = new URL("bo-dem.json", D_DEM), F_RA = new URL("tien-do.json", D);
const arg = process.argv.slice(2), co = (k) => arg.includes(k), so = (k) => { const i = arg.indexOf(k); return i >= 0 ? +arg[i + 1] : null; };

const NOI = JSON.parse(fs.readFileSync(new URL("noi-pancake.json", D)));
const MA_CUA = new Map();
for (const [ma, v] of Object.entries(NOI)) if (v.page === "LON") { if (!MA_CUA.has(v.conv)) MA_CUA.set(v.conv, []); MA_CUA.get(v.conv).push(ma); }

fs.mkdirSync(D_DEM, { recursive: true });
const DEM = fs.existsSync(F_DEM) ? JSON.parse(fs.readFileSync(F_DEM)) : { ban: BAN, luc: null, hoi: {} };
const luuDem = () => { const t = new URL("bo-dem.tmp", D_DEM); fs.writeFileSync(t, JSON.stringify(DEM)); fs.renameSync(t, F_DEM); };
const dm = napDanhMuc(BAN);
const VDM = "14-12"; // đổi khi sửa tên bài trong danh mục: biết hội thoại nào đã đọc lại theo tên mới
const ngayVN = (utc) => { const d = new Date(String(utc).replace(/(\.\d+)?Z?$/, "Z")); return isNaN(d) ? null : new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10); };

// Một tin GV → các bài khớp (dạng gọn, không giữ chữ tin)
function khop(text) {
  const r = traViTri(BAN, text, "", null), out = [];
  for (const k of r.ketQua) {
    if (k.trangThai === "ro" && k.ma) out.push("m:" + k.ma);
    else if (k.trangThai === "bai_hoc" && k.soBaiHoc) out.push("b:" + k.soBaiHoc);
    else if (k.trangThai === "nhieu" && k.lua?.length) {
      const ten = new Set(k.lua.map((x) => boDau(x.ten)));
      if (ten.size === 1) out.push("n:" + k.lua.map((x) => x.ma).sort().join(","));
    }
  }
  return [...new Set(out)];
}

async function quet(conv) {
  const { list, latestId } = await layTinNhan(conv, 6000);
  const tin = [];
  for (const m of list) {
    if (m.vai !== "gv" || !m.text) continue;
    const k = khop(m.text); if (!k.length) continue;
    const d = ngayVN(m.utc); if (!d) continue;
    tin.push({ d, h: crypto.createHash("sha1").update(boDau(m.text)).digest("hex").slice(0, 12), k });
  }
  DEM.hoi[conv] = { latestId, tong: list.length, tin, dm: VDM };
}

function gom() {
  // tin mẫu: cùng nội dung ở từ MAU_TOI_THIEU hội thoại trở lên
  const dem = new Map();
  for (const [c, v] of Object.entries(DEM.hoi)) for (const h of new Set(v.tin.map((t) => t.h))) dem.set(h, (dem.get(h) || 0) + 1);
  const mau = new Set([...dem].filter(([, n]) => n >= MAU_TOI_THIEU).map(([h]) => h));
  const ra = { ban: BAN, tenBan: dm.ten_ban, chuaDuyet: !dm.trang_duyet?.ngay_duyet, luc: new Date().toISOString(), daQuet: Object.keys(DEM.hoi).length, tong: MA_CUA.size, muc: {}, baiHoc: {}, ma: {} };
  let soBai = 0, boMau = 0, boLietKe = 0;
  for (const [c, v] of Object.entries(DEM.hoi)) {
    const ev = new Map();
    for (const t of v.tin) {
      if (mau.has(t.h)) { boMau++; continue; }
      if (t.k.length >= LIET_KE) { boLietKe++; continue; }
      for (const k of t.k) {
        if (!ev.has(k)) ev.set(k, { k, tu: t.d, den: t.d, ngay: new Set() });
        const e = ev.get(k); if (t.d < e.tu) e.tu = t.d; if (t.d > e.den) e.den = t.d; e.ngay.add(t.d);
      }
    }
    const ds = [...ev.values()].sort((a, b) => a.tu.localeCompare(b.tu) || (a.k.startsWith("b:") ? -1 : 1)).map((e) => [e.tu, e.den, e.ngay.size, e.k]);
    for (const [, , , k] of ds) for (const ma of k.startsWith("m:") || k.startsWith("n:") ? k.slice(2).split(",") : []) {
      const m = dm.theoMa.get(ma); if (m && !ra.muc[ma]) ra.muc[ma] = { ten: m.ten, vt: m.viTri, bh: m.bai_hoc ?? null };
    }
    for (const [, , , k] of ds) if (k.startsWith("b:")) { const s = k.slice(2), bh = dm.bai_hoc[s]; if (bh) ra.baiHoc[s] = { ten: bh.ten, chuong: bh.chuong, grade: dm.chuong[bh.chuong]?.grade ?? null }; }
    soBai += ds.length;
    for (const ma of MA_CUA.get(c) || []) ra.ma[ma] = ds;
  }
  const t = new URL("tien-do.tmp", D); fs.writeFileSync(t, JSON.stringify(ra)); fs.renameSync(t, F_RA);
  console.log(`Gom: ${Object.keys(DEM.hoi).length} hội thoại, ${Object.keys(ra.ma).length} mã khoá, ${soBai} dòng bài · bỏ ${mau.size} tin mẫu (${boMau} lần), ${boLietKe} tin liệt kê`);
}

if (!co("--ra")) {
  let ds;
  if (co("--moi")) {
    const tu = DEM.luc ? Math.floor(Date.parse(DEM.luc) / 1000) - 600 : Math.floor(Date.now() / 1000) - 86400;
    const moi = new Set(await hoiThoaiVuaCapNhat(tu, 3000));
    ds = [...MA_CUA.keys()].filter((c) => moi.has(c));
  } else if (co("--co-bai")) { // 14/12: sửa tên một bài trong danh mục ⇒ chỉ đọc lại hội thoại từng khớp bài đó, ca gần đây trước; đứt thì chạy tiếp được
    const b = arg[arg.indexOf("--co-bai") + 1], gan = (c) => DEM.hoi[c].tin.reduce((x, t) => (t.d > x ? t.d : x), "");
    ds = [...MA_CUA.keys()].filter((c) => DEM.hoi[c] && DEM.hoi[c].dm !== VDM && DEM.hoi[c].tin.some((t) => t.k.some((k) => k.slice(2).split(",").includes(b)))).sort((x, y) => gan(y).localeCompare(gan(x)));
  } else ds = [...MA_CUA.keys()].filter((c) => co("--lai") || !DEM.hoi[c]);
  const gioi = so("--gioi"); if (gioi) ds = ds.slice(0, gioi);
  const batDau = new Date().toISOString(), t0 = Date.now();
  console.log(`Quét ${ds.length} hội thoại${co("--moi") ? " có tin mới" : ""}…`);
  let i = 0, loi = 0;
  const den = co("--den") ? arg[arg.indexOf("--den") + 1] : null; // "06:45": tới giờ thì dừng, lưu lại
  for (const c of ds) {
    if (den && new Date().toTimeString().slice(0, 5) >= den) { console.log(`  dừng ${den}, còn ${ds.length - i}`); break; }
    try { await quet(c); } catch (e) { loi++; }
    if (++i % 25 === 0 || i === ds.length) { luuDem(); console.log(`  ${i}/${ds.length} · lỗi ${loi} · ${((Date.now() - t0) / 60000).toFixed(1)} phút`); }
  }
  if ((!gioi || co("--moi")) && !co("--co-bai")) DEM.luc = batDau;
  luuDem();
}
gom();
