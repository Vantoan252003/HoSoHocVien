// Biến kết quả đọc chữ (ocr/*.json) thành PHIẾU CA đã xoá tên học viên.
// Chạy hoàn toàn trên máy. Dùng: node scripts/ref-sua-bai/lap-phieu-ca.mjs
// Ra: data-private/ref-sua-bai/ca/*.json + tong-hop.json + bao-cao.md (không commit).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const GOC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const THU_MUC = path.join(GOC, "data-private/ref-sua-bai");
const OCR = path.join(THU_MUC, "ocr");
const RA = path.join(THU_MUC, "ca");
const MANIFEST = path.join(GOC, "../REF SỬA BÀI/MANIFEST_200.json");

// Tên nhân viên → mã vai (giữ để biết ai viết, không lộ tên thật trong phiếu)
const NHAN_VIEN = [
  [/Nguy[eễê]n\s+Ho[aà]ng\s+Minh/gi, "[MINH]"],
  [/L[eê]\s+B[uù]i\s+Qu[oố]c\s+D[uũ]ng/gi, "[DŨNG]"],
];

// ---------- phân loại dòng theo màu nền ----------
function vaiMau([r, g, b]) {
  if (g - r >= 6 && g - b >= 15) return r < 225 ? "trich" : "thay";   // xanh lá = bong bóng thầy; xanh đậm = khung trích tin HV
  if (Math.min(r, g, b) >= 248) return "trang";                          // trắng = bong bóng học viên (hoặc phần đầu trang)
  return "nen";                                                          // nền xám = ngày, nhãn tên, giờ
}
function vaiDong(d) {
  const a = vaiMau(d.nenTrai), b = vaiMau(d.nenPhai);
  if (a === "trich" || b === "trich") return "trich";
  if (a === "thay" || b === "thay") return "thay";
  if (a === "trang") return d.y0 < 0.075 ? "dau" : "hv";
  return d.y0 < 0.075 ? "dau" : "he";
}
const laNgay = (t) => /^(H[ôồo]m (nay|qua)|\d{1,2}\s*Th[gq]|T[2-7]|CN|Th[ứu]|\d{1,2}[:/]\d{2})/i.test(t.trim());
const laGio = (t) => /^\d{1,2}:\d{2}$/.test(t.trim());
const TEN_NV_KD = ["nguyen hoang minh", "le bui quoc dung"];

// ---------- xoá thông tin cá nhân ----------
export const khongDau = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
// chữ thường gặp đầu câu, bỏ dấu ra trùng họ/tên phổ biến → không xoá khi chỉ khớp lúc bỏ dấu
const TU_THUONG = new Set(["phan", "thay", "minh", "hom", "con", "nen", "tuy", "bai", "lan", "chi", "anh", "chu", "ban", "nhung", "phai", "sau", "truoc", "vay", "thoi", "luon", "dung", "hien", "tam", "tien", "thu", "nam", "hai", "ba", "tu", "sang", "toi", "mai", "hoa", "hong", "lam", "cam", "vui", "nho", "nhe", "qua", "khoa", "hoc", "dan", "tay", "ngon", "nhac", "not", "doan", "chuong"]);
function xoaTen(text, tenHV) {
  let t = text;
  for (const [re, ma] of NHAN_VIEN) t = t.replace(re, ma);
  for (const ten of tenHV) {
    if (!ten) continue;
    const re = new RegExp(`(^|[^\\p{L}])${ten.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}])`, "gu");
    t = t.replace(re, "$1[HV]");
  }
  // OCR hay đọc sai dấu: bắt thêm chữ viết hoa trùng tên khi bỏ dấu
  const kd = new Set(tenHV.flatMap((x) => x.split(/\s+/)).filter((w) => w.length >= 3).map(khongDau));
  t = t.replace(/\p{Lu}[\p{L}]{2,}/gu, (w) => (kd.has(khongDau(w)) && !TU_THUONG.has(khongDau(w)) ? "[HV]" : w));
  return t
    .replace(/https?:\/\/\S+|\b\S+\.(com|vn|net|me|ly)\/\S*/gi, "[LINK]")
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, "[EMAIL]")
    .replace(/(\+?84|0)(\s?\d){8,10}\b/g, "[SĐT]");
}
function tachTen(ten) {
  // tên đầy đủ + từng chữ viết hoa ≥ 2 ký tự (bắt cả khi chỉ gọi tên riêng)
  const ds = [ten.trim()];
  for (const w of ten.trim().split(/\s+/)) if (/^\p{Lu}/u.test(w) && w.length >= 2) ds.push(w);
  return [...new Set(ds)].sort((a, b) => b.length - a.length);
}

// ---------- gộp dòng thành bong bóng ----------
function gopBongBong(dong) {
  const ds = [];
  for (const d of dong) {
    const cuoi = ds[ds.length - 1];
    const cao = d.y1 - d.y0;
    const cung = cuoi && cuoi.vai === d.vai && d.y0 - cuoi.y1 < cao * 0.9 && Math.abs(d.x0 - cuoi.x0Dau) < 0.04;
    if (cung) { cuoi.text += " " + d.text; cuoi.y1 = d.y1; cuoi.conf = Math.min(cuoi.conf, d.conf); }
    else ds.push({ vai: d.vai, text: d.text, y0: d.y0, y1: d.y1, x0Dau: d.x0, conf: d.conf });
  }
  return ds;
}

function docAnh(file) {
  const o = JSON.parse(fs.readFileSync(file, "utf8"));
  const dong = o.dong
    .map((d) => ({ ...d, vai: vaiDong(d) }))
    .filter((d) => d.text.replace(/[^\p{L}\p{N}]/gu, "").length >= 2 || d.vai === "thay" || d.vai === "hv")
    .sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
  const dau = dong.filter((d) => d.vai === "dau");
  const xem = dau.find((d) => /đ[ãa] xem/i.test(d.text));
  const dauTen = dau.filter((d) => d !== xem && !/đ[ãa] xem/i.test(d.text));
  const tenHV = dauTen.sort((a, b) => b.y0 - a.y0)[0]?.text || "";   // dòng tên nằm ngay trên dòng "đã xem"
  const tenDauKhac = dauTen.map((d) => d.text);
  const nguoiXem = xem ? xem.text.replace(/\s*đ[ãa] xem.*$/i, "").trim() : "";
  // nhãn tên người gửi nằm bên trái bong bóng thầy (vd "Nguyễn Hoàng Minh 23:03")
  // nhãn người gửi = dòng ngắn chỉ gồm tên nhân viên (không phải dòng "đã xem" ở đầu trang); vị trí có thể trái hoặc phải
  const laNhanNV = (d) => d.vai !== "dau" && !/xem/i.test(d.text) && TEN_NV_KD.some((n) => { const t = khongDau(d.text).replace(/[^a-z ]/g, "").trim(); return t === n || (t.includes(n) && t.length <= n.length + 4); });
  const nhanGui = dong.filter(laNhanNV).map((d) => TEN_NV_KD.find((n) => khongDau(d.text).includes(n)) === "le bui quoc dung" ? "[DŨNG]" : "[MINH]");
  for (const d of dong) if (laNhanNV(d) || laGio(d.text)) d.vai = "bo";
  // khung trích chỉ là trích thật khi dòng đầu khối là tên học viên; không thì là bong bóng thầy (vd bong bóng đang được rê chuột, màu đậm hơn)
  const tokTen = [...new Set([tenHV, ...tenDauKhac].flatMap((t) => t.split(/\s+/)).filter((w) => w.length >= 2).map(khongDau))];
  for (let i = 0; i < dong.length; i++) {
    if (dong[i].vai !== "trich" || (i > 0 && dong[i - 1].vai === "trich")) continue;
    let j = i; while (j < dong.length && dong[j].vai === "trich") j++;
    const dauKhoi = khongDau(dong[i].text);
    if (!tokTen.some((t) => dauKhoi.split(/\s+/).includes(t))) for (let k = i; k < j; k++) dong[k].vai = "thay";
  }
  // khung trích: dòng đầu là tên HV được trích → coi là tên cần xoá
  const trich = dong.filter((d) => d.vai === "trich");
  const tenTrich = trich.length ? trich[0].text : "";
  const than = dong.filter((d) => ["thay", "hv", "trich"].includes(d.vai) || (d.vai === "he" && laNgay(d.text) && !laGio(d.text)));
  const bb = gopBongBong(than.map((d) => (d.vai === "he" ? { ...d, vai: "ngay" } : d)));
  return { tenHV, tenDauKhac, tenTrich, nguoiXem, nhanGui, rong: o.rong, bb, confTB: o.dong.length ? o.dong.reduce((s, d) => s + d.conf, 0) / o.dong.length : 0 };
}

// ---------- nhãn sơ bộ (chỉ để thầy duyệt, không phải kết luận) ----------
const LOAI_LOI = {
  "Sai nốt / dấu hoá": /sai nốt|nhầm nốt|dấu ho[áa]|thăng|giáng|bình|#|nốt (đen|trắng|móc)/i,
  "Nhịp / trường độ": /nhịp|metronome|phách|trường độ|ngân|đếm/i,
  "Khựng / chưa trôi chảy": /khựng|vấp|ngập ngừng|trôi chảy|ngắt quãng|dừng lại/i,
  "Form tay / ngón": /form|ngón|cổ tay|bàn tay|gồng|thả lỏng|rotation|xoay tay|khớp/i,
  "Tư thế / góc quay": /tư thế|ngồi|góc quay|góc này|tripod|quay (lại|góc|ngang)|camera/i,
  "Đọc sheet": /đọc (nốt|sheet|nhạc)|sheet|khóa (sol|fa)/i,
  "Ghép tay / từng tay": /ghép tay|ráp|từng tay|tay (trái|phải) riêng/i,
  "Pedal": /pedal|bàn đạp/i,
  "Sắc thái / tốc độ": /sắc thái|to nhỏ|legato|staccato|tốc độ|tăng tốc|chậm lại/i,
};
const CHI_FOUNDER = [
  [/cho qua bài|skip|bỏ qua bài|không cần tập bài|ko cần tập bài|ko cần tập/i, "Cho học viên bỏ qua / không cần tập bài"],
  [/sách mới|bản 8|tái bản/i, "Nói về giáo trình bản mới"],
  [/tặng|miễn phí|ưu đãi|giảm giá|hoàn (tiền|phí)/i, "Ưu đãi / quyền lợi"],
  [/bảo lưu|gia hạn/i, "Bảo lưu / gia hạn"],
  [/video riêng|quay riêng/i, "Hứa video riêng"],
  [/xin lỗi.{0,40}(trễ|chậm|muộn|quá tải|lâu)/i, "Xin lỗi vì chậm/quá tải"],
];
function nhanSoBo(bb) {
  const thay = bb.filter((x) => x.vai === "thay").map((x) => x.text).join(" \n ");
  const loi = Object.entries(LOAI_LOI).filter(([, re]) => re.test(thay)).map(([k]) => k);
  let ketQua = "Chưa rõ";
  if (/cho qua bài|(?<!xem )qua bài (mới|tiếp|này)|sang bài (mới|tiếp)|đạt rồi|chuyển (sang )?(bài|chương)|qua (chương|bài mới)/i.test(thay)) ketQua = "Đạt / qua bài";
  else if (/gửi lại|trả bài lại|tập (lại|tiếp|thêm)|sửa lại|quay lại|chưa (đạt|ổn)/i.test(thay)) ketQua = "Chưa đạt, gửi lại";
  const hen = (thay.match(/\b(T[2-7]|CN|thứ (hai|ba|tư|năm|sáu|bảy|[2-7])|chủ nhật|tuần sau|mai)\b/i) || [])[0] || null;
  const goi = /\b(e|em)\b/i.test(thay) ? "em" : /\bchị\b/i.test(thay) ? "chị" : /\banh\b/i.test(thay) ? "anh" : /\b(cô|chú)\b/i.test(thay) ? "cô/chú" : /\bbé|con\b/i.test(thay) ? "phụ huynh / bé" : /\bmình\b/i.test(thay) ? "mình" : "chưa rõ";
  const dua = /kkk|haha|hihi|:\)\)|=\)\)|:v|\bkk\b|bựa|đùa/i.test(thay) || /[A-ZÀ-Ỹ]{3,}(\s+[A-ZÀ-Ỹ]{3,}){2,}/u.test(thay);
  const founder = CHI_FOUNDER.filter(([re]) => re.test(thay)).map(([, m]) => m);
  return { ket_qua: ketQua, loai_loi: loi, hen, goi_hoc_vien: goi, co_dua: dua, chi_founder_duoc_noi: founder };
}

// ---------- chạy ----------
const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const meta = Object.fromEntries(manifest.items.map((i) => [i.ref_id, i]));
// bản soát chữ (giữ qua các lần chạy lại): khoá = ảnh|đầu dòng bỏ dấu
const FILE_SOAT = path.join(THU_MUC, "soat-chu.json");
const SOAT = fs.existsSync(FILE_SOAT) ? JSON.parse(fs.readFileSync(FILE_SOAT, "utf8")) : { dong: {}, anh_da_soat: [] };
const khoaSoat = (anh, t) => `${anh}|${khongDau(t).replace(/[^a-z0-9]/g, "").slice(0, 30)}`;
let daApSoat = 0;
fs.mkdirSync(RA, { recursive: true });
for (const f of fs.readdirSync(RA)) if (f.endsWith(".json")) fs.unlinkSync(path.join(RA, f));

const anh = Object.keys(meta).sort((a, b) => +a.slice(1) - +b.slice(1)).map((id) => ({ id, m: meta[id], d: docAnh(path.join(OCR, `${id}.json`)) }));
const bam = (s) => crypto.createHash("sha1").update(khongDau(s).replace(/\s+/g, " ").trim()).digest("hex").slice(0, 10);

// ghép ảnh liền số + cùng học viên + cùng nhóm thành một ca
const ca = [];
for (const a of anh) {
  const k = a.d.tenHV ? bam(a.d.tenHV) : null;
  const cuoi = ca[ca.length - 1];
  const sau = cuoi && cuoi.anh[cuoi.anh.length - 1];
  const noiTiep = (a.m.reason_to_review.match(/cùng ca (R\d+)/) || [])[1];   // manifest ghi rõ là phần tiếp của ca trước
  if (cuoi && noiTiep && cuoi.anh.some((x) => x.id === noiTiep)) { cuoi.anh.push(a); continue; }
  if (cuoi && k && cuoi.khoaHV === k && cuoi.nhom === a.m.grouping.split("_")[0] && +a.id.slice(1) - +sau.id.slice(1) <= 2) cuoi.anh.push(a);
  else ca.push({ khoaHV: k, nhom: a.m.grouping.split("_")[0], anh: [a] });
}

const tong = [];
let soCa = { FOUNDER: 0, DUNG: 0 };
for (const c of ca) {
  soCa[c.nhom]++;
  const caId = `${c.nhom === "FOUNDER" ? "M" : "D"}${String(soCa[c.nhom]).padStart(3, "0")}`;
  const ten = [...new Set(c.anh.flatMap((a) => [...tachTen(a.d.tenHV || ""), ...a.d.tenDauKhac.flatMap(tachTen), ...(a.d.tenTrich ? tachTen(a.d.tenTrich) : [])]))].filter(Boolean);
  const luot = [];
  const daCo = new Set();   // ảnh chụp nối tiếp hay chồng lên nhau: bỏ bong bóng đã có ở ảnh trước
  const khoa = (t) => khongDau(t).replace(/[^a-z0-9]/g, "").slice(0, 30);
  for (const a of c.anh) {
    luot.push({ vai: "anh", text: a.id });
    for (const b of a.d.bb) {
      if (b.vai !== "ngay" && b.text.replace(/[^\p{L}]/gu, "").length < 3) continue;   // chữ số lẻ trong ảnh sheet
      if (b.y0 < 0.012 && b.vai !== "ngay") continue;                                      // dòng bị cắt ở mép trên
      if (b.vai !== "ngay") { const k = khoa(b.text); if (daCo.has(k)) continue; daCo.add(k); }
      // dòng đầu khung trích là tên HV → bỏ
      if (b.vai === "trich" && a.d.tenTrich && b.text.startsWith(a.d.tenTrich)) b.text = b.text.slice(a.d.tenTrich.length).trim();
      if (!b.text) continue;
      const tOcr = xoaTen(b.text, ten), s = SOAT.dong[khoaSoat(a.id, tOcr)];
      if (s) { daApSoat++; if (s.sua === null) continue; luot.push({ vai: b.vai, text: s.sua, text_ocr: tOcr, conf: +b.conf.toFixed(2) }); }
      else luot.push({ vai: b.vai, text: tOcr, conf: +b.conf.toFixed(2) });
    }
  }
  const nguoiXem = [...new Set(c.anh.map((a) => xoaTen(a.d.nguoiXem, [])))];
  const nhanGui = [...new Set(c.anh.flatMap((a) => a.d.nhanGui.map((t) => xoaTen(t, []).replace(/\s*\d{1,2}:\d{2}.*/, ""))))];
  const nho = c.anh.some((a) => a.d.rong < 1100);
  const confThap = luot.filter((l) => (l.vai === "thay" || l.vai === "hv") && l.conf < 0.5).length;
  const phieu = {
    ca_id: caId,
    nhom: c.nhom === "FOUNDER" ? "Giọng Thầy Minh" : "Sư phạm Dũng",
    thu_muc: [...new Set(c.anh.map((a) => a.m.grouping))],
    anh: c.anh.map((a) => a.id),
    ma_hoc_vien: c.khoaHV,   // mã băm tên HV, chỉ để nhận ra cùng một người; không đảo ngược ra tên
    nguoi_xem_tren_dau_trang: nguoiXem,
    nhan_nguoi_gui_thay_duoc: nhanGui,
    tac_gia_da_xac_minh: false,
    soat_chu: c.anh.every((a) => SOAT.anh_da_soat.includes(a.id)) ? `${SOAT.nguoi_soat}, ${SOAT.ngay}: đã sửa lỗi dấu; chưa ai đối chiếu với ảnh` : null,
    canh_bao_chu: c.anh.every((a) => SOAT.anh_da_soat.includes(a.id)) ? null : nho ? "Ảnh nhỏ, chữ dễ sai dấu: cần soát lại với ảnh" : confThap ? `${confThap} dòng đọc chưa chắc` : null,
    canh_bao_ten: c.anh.some((a) => !a.d.tenHV) ? "Ảnh không có đầu trang (không biết tên học viên): cần soát tên bằng mắt" : null,
    luot,
    nhan_so_bo: nhanSoBo(luot),
    duyet: { trang_thai: "Chưa duyệt", dung_lam: null, ghi_chu: "" },
  };
  fs.writeFileSync(path.join(RA, `${caId}.json`), JSON.stringify(phieu, null, 2));
  tong.push(phieu);
}
fs.writeFileSync(path.join(THU_MUC, "tong-hop.json"), JSON.stringify(tong, null, 2));

// ---------- báo cáo ----------
const dem = (arr, f) => arr.reduce((m, x) => { for (const k of [].concat(f(x))) m[k] = (m[k] || 0) + 1; return m; }, {});
const bang = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`).join("\n");
const theoNhom = (n) => tong.filter((p) => p.nhom === n);
let md = `# Phiếu ca REF SỬA BÀI (tự lập, chưa duyệt)\n\nLập lúc ${new Date().toISOString()} · chạy trên máy, không gửi ảnh/chữ ra ngoài.\n\n`;
for (const n of ["Giọng Thầy Minh", "Sư phạm Dũng"]) {
  const ds = theoNhom(n);
  md += `## ${n}: ${ds.length} ca từ ${ds.reduce((s, p) => s + p.anh.length, 0)} ảnh\n\n`;
  md += `Ca nhiều ảnh: ${ds.filter((p) => p.anh.length > 1).length} · bong bóng thầy: ${ds.reduce((s, p) => s + p.luot.filter((l) => l.vai === "thay").length, 0)} · cần soát chữ: ${ds.filter((p) => p.canh_bao_chu).length} · có nhãn người gửi: ${ds.filter((p) => p.nhan_nguoi_gui_thay_duoc.length).length} · không thấy tên đầu trang: ${ds.filter((p) => p.canh_bao_ten).length}\n\n`;
  md += `| Kết quả bài | Số ca |\n|---|---:|\n${bang(dem(ds, (p) => p.nhan_so_bo.ket_qua))}\n\n`;
  md += `| Loại lỗi (một ca có thể nhiều loại) | Số ca |\n|---|---:|\n${bang(dem(ds, (p) => p.nhan_so_bo.loai_loi.length ? p.nhan_so_bo.loai_loi : ["(chưa nhận ra)"]))}\n\n`;
  md += `| Gọi học viên | Số ca |\n|---|---:|\n${bang(dem(ds, (p) => p.nhan_so_bo.goi_hoc_vien))}\n\n`;
  md += `Có đùa: ${ds.filter((p) => p.nhan_so_bo.co_dua).length} · có hẹn ngày: ${ds.filter((p) => p.nhan_so_bo.hen).length}\n\n`;
  const f = ds.filter((p) => p.nhan_so_bo.chi_founder_duoc_noi.length);
  md += `Câu nghi "chỉ founder được nói": ${f.length} ca${f.length ? " (" + f.map((p) => `${p.ca_id}: ${p.nhan_so_bo.chi_founder_duoc_noi.join(", ")}`).join("; ") + ")" : ""}\n\n`;
}
md += `\nBản soát chữ: áp ${daApSoat}/${Object.keys(SOAT.dong).length} dòng (${SOAT.anh_da_soat.length} ảnh đã soát).\n`;
fs.writeFileSync(path.join(THU_MUC, "bao-cao.md"), md);
console.log(md);
