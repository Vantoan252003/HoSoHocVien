// 29/11 thầy chốt: cột "Đã gia hạn / Không gia hạn" KHÔNG AI GHI tay. Máy tự đọc Pancake để xác nhận.
// CHỈ ĐỌC Pancake: không gửi tin, không gắn tag, không đổi trạng thái đọc. Không dùng AI, chỉ dò chữ.
// Mỗi hội thoại đã nối mã khoá (noi-pancake.json) → các DẤU HIỆU có ngày, không giữ chữ tin nhắn:
//   ck  học viên báo đã chuyển khoản / gửi bill, hoặc GV xác nhận đã nhận tiền  (luật giống server/ho-so-tu-pancake.mjs)
//   gh  có nói chuyện gia hạn / khoá tiếp / học tiếp
//   xn  GV gửi tin xác nhận gia hạn (mẫu txn "xác nhận ngày … gia hạn thêm") hoặc tin gửi tài liệu (gtl1 "kiểm tra gmail để nhận file tài liệu")
//   tc  học viên nói không học tiếp / không gia hạn, ngay sau khi được nhắc hết hạn hoặc gia hạn (trong 10 ngày)
// Web Hồ sơ tự kết luận cho từng khoá (xem giaHanTu trong demo/ho-so-hoc-vien-thu.html).
// Ra: data-private/ho-so-hoc-vien/gia-han.json. Bộ đệm: data-private/gia-han/bo-dem.json (chỉ ngày + loại dấu hiệu).
// Chỉ đọc hội thoại của ỨNG VIÊN: khoá hết hạn từ 45 ngày trước tới 10 ngày tới (ngày hết hạn tính như web Hồ sơ),
// chưa có hồ sơ mới hơn cùng Gmail. Danh sách lấy từ bản Hồ sơ dữ liệu thật đã dựng (Ho-so-hoc-vien-DU-LIEU-THAT.html).
// Chạy:  node scripts/ho-so/gia-han-pancake.mjs              ứng viên chưa đọc, hoặc có tin mới từ lần đọc trước (chạy mỗi ngày)
//        node scripts/ho-so/gia-han-pancake.mjs --lai        đọc lại hết ứng viên
//        node scripts/ho-so/gia-han-pancake.mjs --gioi 20    dừng sau 20 hội thoại (thử)
//        node scripts/ho-so/gia-han-pancake.mjs --ra         chỉ gom lại file ra từ bộ đệm
// Chỉ in số đếm, không in tên, không in nội dung tin.
import fs from "node:fs";
import { layTinNhan, hoiThoaiVuaCapNhat } from "../../server/pancake.mjs";
const TRUOC = 45, SAU = 10;

const D = new URL("../../data-private/ho-so-hoc-vien/", import.meta.url);
const D_DEM = new URL("../../data-private/gia-han/", import.meta.url);
const F_DEM = new URL("bo-dem.json", D_DEM), F_RA = new URL("gia-han.json", D);
const arg = process.argv.slice(2), co = (k) => arg.includes(k), so = (k) => { const i = arg.indexOf(k); return i >= 0 ? +arg[i + 1] : null; };
const GIU_NGAY = 150; // chỉ giữ dấu hiệu trong 150 ngày gần nhất

const NOI = JSON.parse(fs.readFileSync(new URL("noi-pancake.json", D)));
const MA_CUA = new Map();
for (const [ma, v] of Object.entries(NOI)) if (v.page === "LON") { if (!MA_CUA.has(v.conv)) MA_CUA.set(v.conv, []); MA_CUA.get(v.conv).push(ma); }

// Ứng viên: ngày hết hạn như hàm ed() của web (gói + tặng + cộng ngày + bảo lưu nếu gói cho bảo lưu)
const GOI = { "20W": { ngay: 140, fp: 28, bl: true }, "12W": { ngay: 84, fp: 14, bl: false }, "8W": { ngay: 56, fp: 0, bl: false } };
function ungVien() {
  const s = fs.readFileSync(new URL("Ho-so-hoc-vien-DU-LIEU-THAT.html", D), "utf8"), k = "window.DU_LIEU_THAT=";
  const i = s.indexOf(k); if (i < 0) throw new Error("Bản Hồ sơ dữ liệu thật chưa có dữ liệu");
  let sau = s.slice(i + k.length); sau = sau.slice(0, sau.indexOf(";</script>"));
  const N = JSON.parse(sau), T = N.ngay, theoGm = new Map(), ra = new Set();
  for (const a of N.hv) { const gm = String(a[2] || "").trim().toLowerCase(); if (gm) { if (!theoGm.has(gm)) theoGm.set(gm, []); theoGm.get(gm).push(a[6] ?? a[7]); } }
  for (const a of N.hv) {
    const [ma, , gmail, goi, , , rd, sd, fp, them, bl] = a, g = GOI[goi];
    if (sd == null || !g) continue;
    const e = sd + g.ngay + (fp ?? g.fp) + them.reduce((t, x) => t + x[1], 0) + (g.bl ? bl.reduce((t, b) => t + (b[1] - b[0]), 0) : 0);
    if (e < T - TRUOC || e > T + SAU) continue;
    const gm = String(gmail || "").trim().toLowerCase();
    if (gm && (theoGm.get(gm) || []).some((r) => r > (rd ?? sd))) continue; // đã có hồ sơ mới hơn = đã gia hạn, khỏi đọc
    ra.add(String(ma).split(" ")[0]);
  }
  return ra;
}

fs.mkdirSync(D_DEM, { recursive: true });
const DEM = fs.existsSync(F_DEM) ? JSON.parse(fs.readFileSync(F_DEM)) : { luc: null, hoi: {} };
const luuDem = () => { const t = new URL("bo-dem.tmp", D_DEM); fs.writeFileSync(t, JSON.stringify(DEM)); fs.renameSync(t, F_DEM); };

const bo = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
const gio = (m) => Date.parse(String(m.utc).replace(/(\.\d+)?Z?$/, "Z"));
const ngayVN = (t) => (isNaN(t) ? null : new Date(t + 7 * 3600e3).toISOString().slice(0, 10));

const CK_HV = /\bck\b.{0,20}\b(roi|r|xong)\b|\b(da|vua|moi) ck\b|\b(da|vua|moi) chuyen (khoan|tien)|\bchuyen (khoan|tien)\b.{0,20}\b(roi|r|xong)\b|\bchuyen (roi|r|xong)\b|\bgui bill\b|\bbill\b/;
const CK_KHONG = /\?|\bchua\b|\bkhong\b|\bk\b|bao nhieu|nhu nao|the nao|o dau|\bse\b|\bde\b|\bnho\b|dau thang|cuoi thang|giua thang|ngay mai|tuan sau|thang sau/;
const CK_GV = /nhan (duoc )?(tien|ck|chuyen khoan)|nhan duoc roi|xac nhan (da )?nhan/;
const STK = /\bstk\b|so tai khoan|thong tin chuyen khoan|noi dung ck/;
const GH = /gia han|khoa tiep|dang ky tiep|hoc tiep|tang \d+ tuan/;
const XN = /xac nhan ngay .{0,40}gia han them|kiem tra gmail de nhan file tai lieu/;
const NHAC = /het han|gia han|hoc tiep|khoa tiep/;
// học viên từ chối: "không/ko/hông gia hạn | học tiếp | tiếp tục", "dừng học", "nghỉ hẳn", "không có nhu cầu", "để dịp khác"
const TC = /\b(khong|ko|k|hong|kh) (gia han|hoc tiep|tiep tuc|dang ky tiep|dang ky them|hoc nua|theo tiep|tham gia tiep)\b|\bdung hoc\b|\bnghi han\b|\bnghi luon\b|khong co nhu cau|\bde (dip|luc|khi) khac\b|\bhen (dip|luc) khac\b/;
// ... nhưng KHÔNG tính khi là hẹn sau hoặc hỏi lại ("tháng sau em gia hạn", "không gia hạn thì sao ạ?")
const TC_KHONG = /\?|thang sau|tuan sau|dau thang|cuoi thang|ngay mai|\bmai\b|\bse\b|\bdinh\b|chua (ck|chuyen)|\bthi sao\b|\bduoc khong\b|\bk duoc\b/;

function dauHieu(list) {
  const ra = [], moc = Date.now() - GIU_NGAY * 864e5;
  let nhacLuc = -Infinity;
  list.forEach((m, i) => { // cũ → mới
    const t = gio(m); if (isNaN(t)) return;
    const c = bo(m.text);
    if (c && NHAC.test(c)) { if (m.vai === "gv") nhacLuc = t; }
    if (t < moc) return;
    const d = ngayVN(t), them = (k) => ra.push([d, k]);
    if (m.vai === "hv" && c && CK_HV.test(c) && !CK_KHONG.test(c)) them("ck");
    else if (m.vai === "hv" && m.anh && list.slice(Math.max(0, i - 3), i).some((x) => x.vai === "gv" && STK.test(bo(x.text)) && t - gio(x) <= 3 * 3600e3)) them("ck");
    else if (m.vai === "gv" && c && CK_GV.test(c)) them("ck");
    if (c && GH.test(c)) them("gh");
    if (m.vai === "gv" && c && XN.test(c)) them("xn");
    if (m.vai === "hv" && c && TC.test(c) && !TC_KHONG.test(c) && t - nhacLuc <= 10 * 864e5) them("tc");
  });
  const thay = new Set();
  return ra.filter((x) => { const k = x.join("|"); if (thay.has(k)) return false; thay.add(k); return true; });
}

async function quet(conv) {
  const { list, latestId } = await layTinNhan(conv, 400);
  DEM.hoi[conv] = { latestId, luc: new Date().toISOString(), dh: dauHieu(list) };
}

function gom() {
  const ra = { luc: new Date().toISOString(), daQuet: Object.keys(DEM.hoi).length, truoc: TRUOC, sau: SAU, ma: {} };
  const dem = { ck: 0, gh: 0, xn: 0, tc: 0 };
  for (const [c, v] of Object.entries(DEM.hoi)) {
    v.dh.forEach(([, k]) => dem[k]++);
    for (const ma of MA_CUA.get(c) || []) ra.ma[ma] = v.dh; // ma có trong bộ đệm = hội thoại đã được đọc (kể cả khi không có dấu hiệu)
  }
  const t = new URL("gia-han.tmp", D); fs.writeFileSync(t, JSON.stringify(ra)); fs.renameSync(t, F_RA);
  console.log(`Gom: ${ra.daQuet} hội thoại, ${Object.keys(ra.ma).length} mã khoá · dấu hiệu: chuyển khoản ${dem.ck}, nói gia hạn ${dem.gh}, xác nhận ${dem.xn}, từ chối ${dem.tc}`);
}

if (!co("--ra")) {
  const uv = ungVien(), conv = [...new Set([...uv].map((m) => NOI[m]?.page === "LON" && NOI[m].conv).filter(Boolean))];
  let moi = new Set();
  if (!co("--lai") && DEM.luc) moi = new Set(await hoiThoaiVuaCapNhat(Math.floor(Date.parse(DEM.luc) / 1000) - 600, 3000));
  let ds = conv.filter((c) => co("--lai") || !DEM.hoi[c] || moi.has(c));
  const gioi = so("--gioi"); if (gioi) ds = ds.slice(0, gioi);
  const batDau = new Date().toISOString(), t0 = Date.now();
  console.log(`Ứng viên: ${uv.size} khoá hết hạn từ ${TRUOC} ngày trước tới ${SAU} ngày tới, ${conv.length} hội thoại đã nối. Cần đọc ${ds.length}…`);
  let i = 0, loi = 0;
  for (const c of ds) {
    try { await quet(c); } catch (e) { loi++; }
    if (++i % 25 === 0 || i === ds.length) { luuDem(); console.log(`  ${i}/${ds.length} · lỗi ${loi} · ${((Date.now() - t0) / 60000).toFixed(1)} phút`); }
  }
  if (!gioi) DEM.luc = batDau;
  luuDem();
}
gom();
