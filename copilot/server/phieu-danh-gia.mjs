// 30/11 thầy + CSKH: PHIẾU ĐÁNH GIÁ CUỐI KHOÁ (thay khâu Trí Kiệt, 11k/bảng). Gửi kèm lần nhắc hết hạn 2 để chốt gia hạn.
// Dữ liệu: hồ sơ (ngày, bảo lưu), tiến độ bài (tien-do.json, dò từ tin GV), lời sửa THẬT của GV trên Pancake (chỉ đọc).
// AI viết nhận xét theo giọng Thầy Minh (sổ giọng sửa bài), mỗi ý phải dẫn mã tin; ý không có nguồn thì bỏ.
// Ra: data-private/phieu-danh-gia/<mã>.json (bộ đệm) + data-private/ho-so-hoc-vien/phieu/<mã>.html (trang xem/in, chỉ mở trên máy này).
// Không gửi gì cho học viên, không ghi Pancake: CSKH mở phiếu, lưu PDF rồi tự gửi.
// 30/11 thầy (chốt lại): phiếu là phần CỐ ĐỊNH của hồ sơ, không viết tay, không viết lại.
//   1. Máy tự viết phiếu cho MỌI khoá vào NGÀY TRƯỚC NGÀY HẾT HẠN chính thức (lỡ thì viết bù đúng ngày hết hạn).
//      (30/11 thầy: không cần chờ xác nhận Nhắc 1, vì CSKH có thể tự gõ câu khác hoặc nhắn ở page nhỏ.)
//   2. Viết xong là khoá: phiếu gắn vào hồ sơ, không ai viết lại.
//   3. Riêng việc nhận ra Nhắc 1 trên Pancake (tin có câu mẫu /nhac1) vẫn chạy, chỉ để đèn Nhắc 1 bên CSKH tự xanh.
import { theCoWeb } from "../lib/bao-luu-the.mjs"; // 14/12: bảo lưu nhập trên web cũng tính, không chờ sheet
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFile } from "node:child_process";
import { layTinNhan } from "./pancake.mjs";
import { khoangBL } from "../nhap-phieu-khung/phieu-khung.mjs"; // 20/12 điểm 4: cùng chữ khoảng bảo lưu với phiếu khung mới
import { vietKhungMoi } from "../nhap-phieu-khung/phieu-khung-may.mjs"; // 14/12 thầy: phiếu theo khung hiện tại + Assessment details y mẫu
import { nhipKhoa, kemNhac2 } from "../lib/tra-bai-kem.mjs"; // mức trả bài kém: SỞ Y TẾ giữ
import { goiAI } from "../lib/ai.mjs";
import { laTuHoc } from "../lib/goi-tu-hoc.mjs"; // 20/12 BÍ THƯ duyệt: khoá Tự học không phiếu, không tính kém (SỞ Y TẾ)

const D = new URL("../data-private/phieu-danh-gia/", import.meta.url);
const D_HS = new URL("../data-private/ho-so-hoc-vien/", import.meta.url);
const D_WEB = new URL("phieu/", D_HS);
const GT = JSON.parse(fs.readFileSync(new URL("../data/giao-trinh/nlcb-7.json", import.meta.url)));
const GIONG = fs.readFileSync(new URL("./giong-sua-bai.txt", import.meta.url), "utf8").split(/\n3\. ĐÙA/)[0].slice(0, 6000);
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / 864e5);
const ngayTin = (utc) => ngayVN(Date.parse(String(utc).endsWith("Z") ? utc : utc + "Z"));
const hom = () => ngayVN(Date.now());
const d2 = (n) => String(n).padStart(2, "0");
const dmy = (n) => { const d = new Date(n * 864e5); return `${d2(d.getUTCDate())}/${d2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };
const dm = (n) => dmy(n).slice(0, 5);
const isoN = (s) => Math.floor(Date.parse(s + "T00:00:00Z") / 864e5);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const docJ = (u, mac) => { try { return JSON.parse(fs.readFileSync(fileURLToPath(u))); } catch { return mac; } };
const ghi = (u, s) => { const p = fileURLToPath(u); fs.mkdirSync(p.replace(/[^/]+$/, ""), { recursive: true }); fs.writeFileSync(p + ".tam", s); fs.renameSync(p + ".tam", p); };
import { xungTheoMa } from "./xung-ho-the.mjs";
import { TUAN_GOI } from "../lib/luat-goi.mjs"; // 12/12: số tuần mỗi gói đọc từ file chung data/luat-goi.json
// tin mẫu / vận hành của page: không phải lời sửa bài
const MAU = /nhận file tài liệu|Chính sách BẢO LƯU|THÔNG BÁO|bắt đầu từ video BÀI HỌC|gia hạn|chuyển khoản|số tài khoản|STK|hết hạn|bảo lưu|kích hoạt|đăng ký|học phí/i;
const TIEU_CHI = ["Kỹ thuật", "Nhịp", "Sắc thái", "Đọc nốt", "Siêng năng"];
const MUC = ["Rất tốt", "Tốt", "Khá", "Đang tiến bộ", "Cần luyện thêm", "Chưa đủ dữ liệu"];

// Bài trong khoảng học, kèm chương (theo danh mục nlcb-7 đã duyệt).
function baiTrongKhoa(ma, sd, den) {
  const td = docJ(new URL("tien-do.json", D_HS), null); if (!td) return [];
  const goc = String(ma).split(" ")[0], ds = td.ma[goc] || [];
  return ds.filter(([tu]) => isoN(tu) >= sd && isoN(tu) <= den).map(([tu, , , k]) => {
    const loai = k[0], v = k.slice(2);
    if (loai === "b") { const b = td.baiHoc[v] || {}; return { d: isoN(tu), ten: `Bài học ${v}: ${b.ten || ""}`, chuong: b.chuong || null, bh: true }; }
    const m = v.split(",").map((x) => td.muc[x]).filter(Boolean)[0]; if (!m) return null;
    const c = /Chương (\d+)/.exec(m.vt || ""); return { d: isoN(tu), ten: m.ten, chuong: c ? +c[1] : null, vt: m.vt };
  }).filter(Boolean).sort((a, b) => a.d - b.d);
}

function promptPhieu(info, bai, tin, soClip, soTuan, xung = null) { // xung: chữ trong hồ sơ (13/12); null = AI theo cách GV gọi như cũ
  const dsChuong = Object.entries(GT.chuong).map(([k, c]) => `Chương ${k}: ${c.ten} (Grade ${c.grade})`).join("; ");
  return `Bạn viết PHIẾU ĐÁNH GIÁ CUỐI KHOÁ gửi học viên piano online, nhân danh Thầy Minh Piano. Phiếu gửi đúng ngày hết hạn khoá; mục đích: học viên thấy rõ mình đã tiến bộ ra sao, được ghi nhận thật lòng, biết chặng tiếp theo, và muốn học tiếp.

GIỌNG VĂN (rút từ tin sửa bài thật của thầy):
${GIONG}

DỮ LIỆU KHOÁ HỌC
- Khoá: ${info.khoa} · gói ${info.goi} · học ${dmy(info.sd)} → ${dmy(info.ed)} · khoảng ${soTuan} tuần học thật (đã trừ bảo lưu)
- Số lần học viên gửi clip bài tập trong khoá: ${soClip}
- Giáo trình NLCB tái bản lần 7: ${dsChuong}
- Bài GV đã giao trong khoá (ngày GV nhắc lần đầu): ${bai.length ? bai.map((b) => `${dm(b.d)} ${b.ten}${b.chuong ? " [Chương " + b.chuong + "]" : ""}`).join("; ") : "(máy chưa dò được bài nào)"}

LỜI SỬA BÀI CỦA GV TRONG KHOÁ (mã tin · ngày · chương ước theo bài đang tập · nội dung):
${tin.map((m) => `[${m.id}] ${dm(m.d)}${m.chuong ? " · C" + m.chuong : ""} · ${m.text}`).join("\n") || "(không có)"}

Trả về DUY NHẤT một JSON:
Chỉ ghi mã tin (m1, m2…) trong trường "nguon". TUYỆT ĐỐI không ghi mã tin hay ngoặc chứa mã trong câu chữ.
{"xung":${xung ? JSON.stringify(xung) : '"em|bạn|chị|anh|con|cô|chú (cách GV gọi học viên trong tin)"'},"chuong":[{"so":1,"uu_diem":["..."],"khac_phuc":["..."],"nguon":["m3","m8"]}],
"tieu_chi":[{"ten":"Kỹ thuật","muc":"${MUC.join("|")}","ghi":"một câu ngắn, cụ thể","nguon":["m2"]}, … đủ 5 mục: ${TIEU_CHI.join(", ")}],
"loi_thay":"3–5 câu, thầy nói riêng với học viên này","chang_tiep":"1–2 câu: chặng tiếp theo sẽ tập gì, vì sao hợp với học viên này"}
Quy tắc bắt buộc:
- CHỈ dùng điều có trong lời GV ở trên. Mỗi ưu điểm / khắc phục / tiêu chí phải ghi mã tin làm nguồn. Không có bằng chứng thì không viết; tiêu chí không có bằng chứng ghi muc "Chưa đủ dữ liệu", ghi "".
- Cụ thể như thầy thật: nêu tên bài, chỗ học viên làm tốt, lỗi cụ thể đã sửa được hay còn. CẤM câu chung chung kiểu "hiểu bài và thực hành đúng giai điệu", "tư thế tay tốt" nếu không có tin nói rõ.
- Chỉ ghi chương có lời sửa thuộc chương đó; tối đa 3 ưu điểm và 2 khắc phục mỗi chương; mỗi ý một câu ngắn.
- "Siêng năng" dựa vào số lần gửi clip so với số tuần học và lời GV; không trách, không nhắc chuyện gửi chậm hay bảo lưu như một lỗi.
- Không chấm điểm số. Không nói giá, không nói "gia hạn"; chặng tiếp gợi mở tự nhiên.
- Xưng "thầy", ${xung ? `gọi học viên là “${xung}” ở mọi câu (chữ đã chốt trong hồ sơ), kể cả khi tin cũ của GV gọi khác` : "gọi học viên đúng như GV vẫn gọi"}. Tiếng Việt có dấu, đời thường, ấm; không biên bản, không sáo rỗng.`;
}

const dangViet = new Map();
// 30/11 thầy: gửi qua Pancake/Messenger thì ẢNH tiện hơn PDF (học viên xem ngay, không phải tải). Phiếu ⇒ PDF A4 (Chrome) ⇒ PNG từng trang (PDFKit macOS).
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const JXA = fileURLToPath(new URL("./pdf-ra-anh.js", import.meta.url));
const lenh = (cmd, args, ms) => new Promise((ok, no) => execFile(cmd, args, { timeout: ms }, (e, so) => (e ? no(e) : ok(String(so)))));
export async function xuatAnh(ma) {
  const html = fileURLToPath(new URL(encodeURIComponent(ma) + ".html", D_WEB)), goc = html.replace(/\.html$/, "");
  const ud = fileURLToPath(new URL(".chrome/", D));
  await lenh(CHROME, ["--headless=new", "--user-data-dir=" + ud, "--no-pdf-header-footer", "--virtual-time-budget=6000", "--print-to-pdf=" + goc + ".pdf", pathToFileURL(html).href], 120e3);
  for (let i = 1; i <= 9; i++) try { fs.unlinkSync(goc + "-" + i + ".png"); } catch {}
  const ra = (await lenh("osascript", ["-l", "JavaScript", JXA, goc + ".pdf", goc, "2"], 90e3)).trim().split("\n").filter(Boolean);
  danhDau(ma, { trang: ra.length, anh: Date.now(), ban: BAN_TRANG });
  return ra.length;
}
// Dựng lại trang từ phiếu ĐÃ LƯU (cùng nội dung AI, chỉ đổi cách hiển thị). Không gọi AI.
export function dungLaiTrang(ma) { const p = docJ(new URL(encodeURIComponent(ma) + ".json", D), null); if (!p) return false; ghi(new URL(encodeURIComponent(ma) + ".html", D_WEB), trangPhieu(p)); return true; }
export function phieuCo(ma) { const x = docJ(new URL(encodeURIComponent(ma) + ".json", D), null); return x?.khung === 3 ? { luc: x.luc, usd: x.usd } : null; } // 14/12: phiếu khung cũ không còn dùng ⇒ coi như chưa có, máy viết lại theo khung mới

export async function taoPhieu(b, log = () => {}) {
  const ma = String(b?.ma || "").trim();
  if (!/^[A-Z]\d{5}( \(\w+\))?$/.test(ma)) return { loi: "Mã khoá không đúng." };
  if (laTuHoc(docJ(new URL("the-hoc-vien.json", D_HS), { the: {} }).the[ma])) return { loi: "Khoá Tự học không có phiếu cuối khoá." };
  const cu = docJ(new URL(encodeURIComponent(ma) + ".json", D), null);
  if (cu?.khung === 3) return { ok: true, file: `phieu/${encodeURIComponent(ma)}-moi.html`, cu: true, luc: cu.luc };
  if (dangViet.has(ma)) return b.cho ? dangViet.get(ma) : { ok: true, dang: true };
  // 30/11: viết mất 1–4 phút (đọc hết chat + AI) ⇒ chạy ngầm, web xem phieu/ds.json để biết lúc xong.
  danhDau(ma, { dang: Date.now(), loi: null });
  const p = vietMoi(ma, b, log).then((r) => { if (r.loi) danhDau(ma, { loi: r.loi, dang: null }); return r; },
    (e) => { const loi = String(e?.message || e).slice(0, 160); danhDau(ma, { loi, dang: null }); return { loi }; }).finally(() => dangViet.delete(ma));
  dangViet.set(ma, p); return b.cho ? p : { ok: true, dang: true };
}
function danhDau(ma, v) { const ds = docJ(new URL("ds.json", D_WEB), {}); const o = { ...(ds[ma] || {}) }; for (const [k, x] of Object.entries(v)) { if (x == null) delete o[k]; else o[k] = x; } ds[ma] = o; ghi(new URL("ds.json", D_WEB), JSON.stringify(ds)); }

// 14/12: không viết được (chưa có bài, từ bài học 13 chưa có mẫu) thì ghi lý do, không gọi AI lại cho mã đó.
async function vietMoi(ma, b, log) {
  const the = docJ(new URL("the-hoc-vien.json", D_HS), { the: {} }).the, noi = docJ(new URL("noi-pancake.json", D_HS), {}), x = the[ma];
  if (!x || x.sd == null) return { loi: "Khoá này chưa có ngày bắt đầu." };
  const n = noi[ma.split(" ")[0]] || noi[ma]; if (!n || n.page !== "LON") return { loi: "Chưa nối được hội thoại Pancake của mã này." };
  const kem = kemNhac2(docJ(new URL("ds.json", D_WEB), {})[ma], x.ed); // 19/12 thầy: phiếu theo câu Nhắc 1 đã gửi (câu B ⇒ không phiếu); chưa có Nhắc 1 thì vẫn làm phiếu
  const r = await vietKhungMoi({ ma, x, conv: n.conv, ten: b.ten, hom: hom(), kem }, { D: fileURLToPath(D), D_WEB: fileURLToPath(D_WEB), ghi: (p, t) => ghi(pathToFileURL(p), t), log });
  if (r.luc) danhDau(ma, { luc: r.luc, xong: true, khung: 3, dang: null, loi: null, kem: r.kem ? 1 : null, ...(r.trang ? { trang: r.trang } : {}) }); // kem ⇒ Nhắc 2 chọn câu không phiếu (viec-cskh.mjs, web engine.py)
  return r.loi ? { loi: r.loi } : { ok: true, file: `phieu/${encodeURIComponent(ma)}-moi.html`, luc: r.luc, usd: r.usd };
}
async function viet(ma, b, log) {
  const the = theCoWeb(docJ(new URL("the-hoc-vien.json", D_HS), { the: {} }).the), noi = docJ(new URL("noi-pancake.json", D_HS), {});
  const x = the[ma]; if (!x || x.sd == null) return { loi: "Khoá này chưa có ngày bắt đầu." };
  const n = noi[ma.split(" ")[0]] || noi[ma]; if (!n || n.page !== "LON") return { loi: "Chưa nối được hội thoại Pancake của mã này." };
  const T = hom(), den = Math.min(x.ed, T);
  const { list, meta } = await layTinNhan(n.conv, 1500);
  const bai = baiTrongKhoa(ma, x.sd - 1, den);
  const chuongLuc = (d) => { let c = null; for (const k of bai) { if (k.d > d) break; if (k.chuong) c = k.chuong; } return c; };
  const trong = list.filter((m) => { const d = ngayTin(m.utc); return d >= x.sd && d <= den + 1; });
  const soClip = trong.filter((m) => m.vai === "hv" && m.clip).length;
  const ngayBL = (x.bl || []).reduce((t, [s, e]) => t + Math.max(0, Math.min(e, den) - Math.max(s, x.sd)), 0);
  const soTuan = Math.max(1, Math.round((den - x.sd + 1 - ngayBL) / 7));
  const thay = new Set(); let gv = trong.filter((m) => m.vai === "gv" && m.text.length >= 60 && !MAU.test(m.text)).filter((m) => { const k = m.text.slice(0, 80); if (thay.has(k)) return false; thay.add(k); return true; });
  // tối đa 70 tin: giữ đều theo thời gian + 15 tin gần nhất
  if (gv.length > 70) { const cuoi = gv.slice(-15), dau = gv.slice(0, -15), buoc = dau.length / 55; gv = [...Array.from({ length: 55 }, (_, i) => dau[Math.floor(i * buoc)]), ...cuoi]; }
  const tin = gv.map((m, i) => ({ id: "m" + (i + 1), d: ngayTin(m.utc), chuong: chuongLuc(ngayTin(m.utc)), text: m.text.replace(/\s+/g, " ").slice(0, 420) }));
  const info = { ma, khoa: x.khoa || "NLCB", goi: x.goi, sd: x.sd, ed: x.ed, bl: x.bl || [], ten: String(b.ten || meta?.name || "").slice(0, 60) };
  let ai = null, usd = 0, model = null;
  const xung = xungTheoMa(ma); // 13/12: xưng hô theo hồ sơ
  if (tin.length >= 3) {
    const r = await goiAI("vietNhap", promptPhieu(info, bai, tin, soClip, soTuan, xung), { maxTokens: 3500, choGiay: 240 });
    usd = r.usd; model = r.modelThat || r.model;
    try { ai = JSON.parse(r.text.replace(/^```(json)?|```$/g, "").trim()); } catch { return { loi: "AI trả phiếu lỗi định dạng, máy sẽ thử lại." }; }
    if (xung) ai.xung = xung; // dòng "Thầy gửi …" dùng đúng chữ trong hồ sơ, không để AI đổi
    const co = new Set(tin.map((m) => m.id)), coNguon = (a) => (a || []).some((k) => co.has(k));
    ai.chuong = (ai.chuong || []).filter((c) => GT.chuong[c.so] && coNguon(c.nguon)).map((c) => ({ so: +c.so, uu_diem: (c.uu_diem || []).slice(0, 3), khac_phuc: (c.khac_phuc || []).slice(0, 2) }));
    ai.tieu_chi = TIEU_CHI.map((t) => { const y = (ai.tieu_chi || []).find((z) => z.ten === t); return y && MUC.includes(y.muc) && (y.muc === "Chưa đủ dữ liệu" || coNguon(y.nguon)) ? { ten: t, muc: y.muc, ghi: y.muc === "Chưa đủ dữ liệu" ? "" : y.ghi || "" } : { ten: t, muc: "Chưa đủ dữ liệu", ghi: "" }; });
  }
  const phieu = { luc: Date.now(), info, bai, soClip, soTuan, soTin: tin.length, ai, usd, model, ai_nguoi: String(b.ai || "").slice(0, 40) };
  ghi(new URL(encodeURIComponent(ma) + ".json", D), JSON.stringify(phieu));
  ghi(new URL(encodeURIComponent(ma) + ".html", D_WEB), trangPhieu(phieu));
  danhDau(ma, { luc: phieu.luc, xong: true, dang: null, loi: null });
  try { await xuatAnh(ma); } catch (e) { log("phiếu đánh giá: chưa xuất được ảnh " + String(e.message || e).slice(0, 80)); }
  log(`phiếu đánh giá: viết 1 phiếu (${tin.length} lời sửa, ${bai.length} bài), $${usd.toFixed(4)}`);
  return { ok: true, file: `phieu/${encodeURIComponent(ma)}.html`, luc: phieu.luc, usd, thieu: !ai };
}

// 30/11 thầy thấy "(m2,m3)" lộ trên phiếu: mã tin chỉ để máy dò nguồn, KHÔNG BAO GIỜ hiện cho học viên.
const boMa = (t) => String(t ?? "").replace(/\s*[([]\s*m\d+(?:\s*[,;–\-]\s*m?\d+)*\s*[)\]]/gi, "").replace(/\s+([.,;:!?])/g, "$1").trim();
const sachAI = (a) => a && { ...a, loi_thay: boMa(a.loi_thay), chang_tiep: boMa(a.chang_tiep),
  chuong: (a.chuong || []).map((c) => ({ ...c, uu_diem: (c.uu_diem || []).map(boMa), khac_phuc: (c.khac_phuc || []).map(boMa) })),
  tieu_chi: a.tieu_chi && a.tieu_chi.map((t) => ({ ...t, ghi: boMa(t.ghi) })) };
export const BAN_TRANG = 2; // đổi cách hiển thị ⇒ tăng số này, máy tự dựng lại trang/ảnh từ phiếu đã lưu (không viết lại nội dung)
export function trangPhieu(p) {
  const { info: f } = p, ai = sachAI(p.ai), T = ngayVN(p.luc); // ngày trên phiếu = ngày máy viết phiếu
  const ten = f.ten || "Học viên", grade = /GRADE\s*(\d)/i.exec(f.khoa)?.[1];
  // 20/12 thầy chốt "số 2" (điểm 4), Uỷ ban lượt 41: chữ chung ở khoangBL (phieu-khung.mjs). Phiếu cũ đã dựng giữ chữ cũ (BAN_TRANG không tăng).
  const bl = f.bl.map(([s, e], i) => `Đợt ${i + 1}: ${khoangBL(s, e, T)}`);
  const theoChuong = {}; p.bai.forEach((b) => { (theoChuong[b.chuong || 0] ??= []).push(b); });
  const cuoi = p.bai.filter((b) => !b.bh).at(-1) || p.bai.at(-1);
  const chuongCo = new Set([...(ai?.chuong || []).map((c) => c.so), ...p.bai.map((b) => b.chuong).filter(Boolean)]);
  const toi = Math.max(0, ...chuongCo); // chương xa nhất có bài trong khoá
  const chuongDs = Object.entries(GT.chuong).filter(([k, c]) => chuongCo.has(+k) || (grade && String(c.grade) === grade && +k > toi));
  const MAU_MUC = { "Rất tốt": "m5", "Tốt": "m4", "Khá": "m3", "Đang tiến bộ": "m2", "Cần luyện thêm": "m1", "Chưa đủ dữ liệu": "m0" };
  const ce = ""; // 30/11 thầy: phiếu tuyệt đối, không sửa chữ
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Phiếu đánh giá · ${esc(ten)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet">
<style>
:root{--ink:#1d1b18;--ink2:#5b5650;--ink3:#8d877f;--line:#e7e1d8;--paper:#fffdf9;--bg:#efebe4;--gold:#a9792b;--gold-bg:#f6eedf;--ok:#2f7a4f;--ok-bg:#e6f2ea}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.6 "Be Vietnam Pro",system-ui,sans-serif}
.thanh{position:sticky;top:0;z-index:2;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;padding:10px 16px;background:#24211d;color:#f3eee6;font-size:13px}
.thanh button{font:inherit;font-weight:600;border:0;border-radius:8px;padding:8px 14px;background:#f3eee6;color:#24211d;cursor:pointer}.thanh span{opacity:.8}
.to{max-width:794px;margin:24px auto;background:var(--paper);padding:48px 56px;box-shadow:0 2px 24px rgba(0,0,0,.08)}
.dau{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid var(--ink);padding-bottom:14px}
.dau h1{font:700 30px/1.15 "Playfair Display",serif;margin:0;letter-spacing:.01em}.dau .nhan{font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:var(--gold);font-weight:600}
.dau .ky{text-align:right;color:var(--ink2);font-size:13px}
h2{font:600 13px/1 "Be Vietnam Pro";letter-spacing:.14em;text-transform:uppercase;color:var(--gold);margin:30px 0 12px}
.tt{display:grid;grid-template-columns:repeat(3,1fr);gap:10px 18px}.tt div{border-top:1px solid var(--line);padding-top:6px}.tt b{display:block;font-weight:600}.tt span{font-size:12px;color:var(--ink3)}
.so{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.so div{background:var(--gold-bg);border-radius:10px;padding:12px 14px}.so b{font:700 26px/1.1 "Playfair Display",serif;display:block}.so span{font-size:12px;color:var(--ink2)}
.ch{border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin-bottom:12px;break-inside:avoid}.ch-h{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
.ch-h b{font-size:15px}.ch-h span{font-size:12px;color:var(--ink3)}.ch .bai{font-size:12.5px;color:var(--ink2);margin:6px 0 8px}
.hai{display:grid;grid-template-columns:1fr 1fr;gap:14px}.hai h4{margin:0 0 4px;font-size:12px;letter-spacing:.08em;text-transform:uppercase}.hai .u h4{color:var(--ok)}.hai .k h4{color:var(--gold)}
.hai ul{margin:0;padding-left:18px}.trong{color:var(--ink3);font-style:italic;font-size:13px}
.tc{display:grid;grid-template-columns:130px 130px 1fr;gap:8px 14px;align-items:baseline}.tc>div{border-top:1px solid var(--line);padding:7px 0}
.muc{display:inline-block;font-size:12px;font-weight:600;border-radius:999px;padding:2px 10px}.m5,.m4{background:var(--ok-bg);color:var(--ok)}.m3,.m2{background:var(--gold-bg);color:var(--gold)}.m1{background:#f6e6e1;color:#a24a2f}.m0{background:#f1eeea;color:var(--ink3);font-weight:500}
.loi{font-size:15px;line-height:1.75;background:linear-gradient(0deg,var(--paper),var(--paper));border-left:3px solid var(--gold);padding:4px 0 4px 18px}
.tiep{background:#24211d;color:#f3eee6;border-radius:12px;padding:16px 18px}.tiep b{color:#e7c78f}
.chan{margin-top:34px;display:flex;justify-content:space-between;align-items:flex-end;color:var(--ink2);font-size:12px}.chan .tk{font:600 20px "Playfair Display",serif;color:var(--ink)}
[contenteditable]:hover{outline:1px dashed #d8c7a6;outline-offset:3px}[contenteditable]:focus{outline:2px solid #d8c7a6;outline-offset:3px}
@media (max-width:640px){.to{padding:28px 20px;margin:0}.tt,.so{grid-template-columns:1fr 1fr}.hai{grid-template-columns:1fr}.tc{grid-template-columns:1fr 1fr}.tc .g{grid-column:1/-1}}
@media print{h2{break-after:avoid}.tc,.loi,.tiep,.dau{break-inside:avoid}body{background:#fff}.thanh{display:none}.to{box-shadow:none;margin:0;max-width:none;padding:28px 36px}@page{size:A4;margin:10mm}[contenteditable]{outline:0!important}}
</style></head><body>
<div class="thanh"><span>Phiếu máy viết ${dmy(ngayVN(p.luc))} từ ${p.soTin} lời sửa của GV. Phiếu cố định, gắn vào hồ sơ. Gửi kèm Nhắc 2.</span><button onclick="print()">Lưu PDF / In</button></div>
<main class="to">
<div class="dau"><div><div class="nhan">Thầy Minh Piano · Online</div><h1>Bảng đánh giá kết quả</h1></div><div class="ky">${esc(f.ma)}<br>${dmy(T)}</div></div>
<h2>Thông tin học viên</h2>
<div class="tt"><div><span>Học viên</span><b${ce}>${esc(ten)}</b></div><div><span>Trình độ</span><b>${esc(f.khoa)}</b></div><div><span>Thời hạn</span><b>${TUAN_GOI[f.goi] || ""} tuần</b></div>
<div><span>Bắt đầu</span><b>${dmy(f.sd)}</b></div><div><span>Kết thúc</span><b>${dmy(f.ed)}</b></div><div><span>Bảo lưu</span><b style="font-weight:500;font-size:13px">${bl.length ? bl.join("<br>") : "Không"}</b></div></div>
<h2>Hành trình khoá học</h2>
<div class="so"><div><b>${p.bai.length}</b><span>bài &amp; mục đã học</span></div><div><b>${p.soClip}</b><span>lần gửi bài cho thầy</span></div><div><b>${p.soTuan}</b><span>tuần đồng hành cùng thầy</span></div></div>
${cuoi ? `<p style="margin:10px 0 0;color:var(--ink2)">Đang ở: <b style="color:var(--ink)">${esc(cuoi.ten)}</b></p>` : ""}
<h2>Đánh giá theo chương</h2>
${chuongDs.map(([k, c]) => { const a = ai?.chuong?.find((z) => z.so === +k), b = theoChuong[k] || [];
  return `<section class="ch"><div class="ch-h"><b>Chương ${k} · ${esc(c.ten)}</b><span>Grade ${c.grade}${b.length ? ` · ${dm(b[0].d)} – ${dm(b.at(-1).d)}` : ""}</span></div>
  ${b.length ? `<div class="bai">${b.map((x) => esc(x.ten)).join(" · ")}</div>` : ""}
  ${a ? `<div class="hai"><div class="u"><h4>Điểm sáng</h4><ul${ce}>${a.uu_diem.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div><div class="k"><h4>Cần luyện thêm</h4><ul${ce}>${a.khac_phuc.length ? a.khac_phuc.map((t) => `<li>${esc(t)}</li>`).join("") : "<li>Chưa có điểm nào cần sửa lại</li>"}</ul></div></div>`
    : `<div class="trong">${b.length ? "Đang học chương này." : "Chặng sắp tới."}</div>`}</section>`; }).join("")}
<h2>Năm tiêu chí</h2>
<div class="tc">${(ai?.tieu_chi || TIEU_CHI.map((t) => ({ ten: t, muc: "Chưa đủ dữ liệu", ghi: "" }))).map((t) => `<div><b>${t.ten}</b></div><div><span class="muc ${MAU_MUC[t.muc]}">${t.muc}</span></div><div class="g"${ce}>${esc(t.ghi)}</div>`).join("")}</div>
${ai?.loi_thay ? `<h2>Thầy gửi ${esc(ai.xung || "em")}</h2><div class="loi"${ce}>${esc(ai.loi_thay)}</div>` : ""}
${ai?.chang_tiep ? `<h2>Chặng tiếp theo</h2><div class="tiep"${ce}>${esc(ai.chang_tiep)}</div>` : ""}
${!ai ? `<p class="trong">Khoá học này thầy chưa nhận đủ bài gửi để nhận xét chi tiết từng chương.</p>` : ""}
<div class="chan"><span>Phiếu dựa trên các buổi sửa bài trong khoá.</span><span class="tk">Thầy Minh Piano</span></div>
</main></body></html>`;
}

// 30/11 thầy: MÁY TỰ XÁC NHẬN NHẮC 1 + TỰ VIẾT PHIẾU (7:00–22:00, 30 phút một lần).
//   - Khoá còn 0–7 ngày hết hạn (không đang bảo lưu), chưa thấy Nhắc 1 ⇒ đọc hội thoại Pancake (chỉ đọc), mỗi khoá tối đa 2 giờ một lần.
//   - Thấy tin Nhắc 1 trong khoảng 12 ngày trước hết hạn ⇒ ghi nhac1.json + phieu/ds.json (web hiện "Máy thấy Nhắc 1 ngày …").
//   - Ngày trước hết hạn (hoặc bù ngày hết hạn), chưa có phiếu ⇒ viết phiếu (không phụ thuộc Nhắc 1). Lỗi thì thử lại, tối đa 3 lần một ngày.
const boDau = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/\s+/g, " ");
const NHAC1 = /con (1|mot) tuan nua.{0,40}ket thuc khoa hoc/;
// 19/12: câu Nhắc 1 B ("…thầy rất tiếc rằng đã không nhận dc clip…") không có chữ "còn 1 tuần nữa" ⇒ trước đây máy không thấy. Nay thấy cả câu B, ghi lại là câu B.
const NHAC1_B = /khong nhan (duoc|dc) clip/;
/** Ngày máy thấy tin Nhắc 1 (12 ngày trước tới ngày hết hạn), null nếu chưa thấy. kieu = true ⇒ trả { d, b } (b: tin cuối là câu B "không nhận được clip"). */
export function thayNhac1(list, ed, kieu = false) {
  const d = list.filter((m) => m.vai === "gv" && (NHAC1.test(boDau(m.text)) || NHAC1_B.test(boDau(m.text))))
    .map((m) => ({ z: ngayTin(m.utc), b: NHAC1_B.test(boDau(m.text)) })).filter((o) => o.z >= ed - 12 && o.z <= ed);
  const o = d.at(-1);
  return !o ? null : kieu ? { d: o.z, b: o.b } : o.z;
}
const P_N1 = new URL("nhac1.json", D);
const docN1 = () => docJ(P_N1, {});
const lanDoc = new Map(), thu = new Map();
let dangChay = false;
/** 15/12 thầy duyệt: Nhắc 1 của người trả bài kém chọn sẵn câu "không nhận được clip". Máy đọc hội thoại từ hôm trước mốc Nhắc 1, mỗi khoá một lần, ghi kem1 vào ds.json. Chỉ đọc, không AI. */
export async function soatKem1(the, noi, T, log = () => {}) {
  let n = 0, kem = 0;
  for (const [ma, x] of Object.entries(the)) {
    const con = x.sd != null && x.sd <= T ? x.ed - T : -1; if (con < 0 || con > 8 || laTuHoc(x)) continue;
    const conv = noi[ma.split(" ")[0]]; if (conv?.page !== "LON" || docJ(new URL("ds.json", D_WEB), {})[ma]?.kem1?.ed === x.ed) continue;
    try { const r = nhipKhoa(x, (await layTinNhan(conv.conv, 1500)).list, T); danhDau(ma, { kem1: { ed: x.ed, kem: r.kem ? 1 : 0, clip: r.clip, im: r.im } }); n++; kem += r.kem ? 1 : 0; }
    catch (e) { log("nhắc 1: chưa tính được nhịp trả bài " + String(e.message || e).slice(0, 80)); }
  }
  if (n) log(`nhắc 1: tính nhịp trả bài ${n} khoá, ${kem} khoá trả bài kém`);
  return { n, kem };
}
export function batVietSan(log) {
  const chay = async () => {
    const gio = new Date(Date.now() + 7 * 3600e3).getUTCHours(); if (gio < 7 || gio >= 22 || dangChay) return;
    dangChay = true;
    try {
      const T = hom(), the = theCoWeb(docJ(new URL("the-hoc-vien.json", D_HS), { the: {} }).the), noi = docJ(new URL("noi-pancake.json", D_HS), {});
      await soatKem1(the, noi, T, log);
      const n1 = docN1(); let moi = 0, viet = 0;
      const ds = Object.entries(the).filter(([ma, x]) => x.sd != null && x.sd <= T && x.ed - T >= 0 && x.ed - T <= 7 && !laTuHoc(x)
        && !(x.bl || []).some(([s, e]) => s <= T && T < e) && noi[ma.split(" ")[0]]?.page === "LON");
      for (const [ma, x] of ds) {
        if (n1[ma]?.ed === x.ed) continue;
        if (Date.now() - (lanDoc.get(ma) || 0) < 2 * 3600e3) continue;
        lanDoc.set(ma, Date.now());
        try {
          const { list } = await layTinNhan(noi[ma.split(" ")[0]].conv, 150);
          const t = thayNhac1(list, x.ed, true);
          if (t) { n1[ma] = { d: t.d, ed: x.ed, luc: Date.now(), ...(t.b ? { b: 1 } : {}) }; ghi(P_N1, JSON.stringify(n1)); danhDau(ma, { n1: t.d, ed: x.ed, n1b: t.b ? 1 : null, ...(t.b ? { kem: 1 } : {}) }); moi++; } // 19/12: thấy câu B sau lúc làm phiếu ⇒ Nhắc 2 vẫn chọn câu B, ẩn phiếu
        } catch (e) { log("nhắc 1: đọc lỗi " + String(e.message || e).slice(0, 80)); }
      }
      for (const [ma, x] of ds) {
        if (x.ed - T > 1 || phieuCo(ma)) continue;
        const k = ma + "@" + T, n = thu.get(k) || 0; if (n >= 3) continue; thu.set(k, n + 1);
        try { const r = await taoPhieu({ ma, ai: "máy", cho: true }, log); if (r?.ok) viet++; } catch (e) { log("phiếu đánh giá: lỗi " + String(e.message || e).slice(0, 80)); }
      }
      for (const [ma, x] of Object.entries(docJ(new URL("ds.json", D_WEB), {}))) if (x.xong && !x.khung && (!x.trang || (x.ban || 1) < BAN_TRANG)) { try { if ((x.ban || 1) < BAN_TRANG) dungLaiTrang(ma); await xuatAnh(ma); } catch {} }
      if (moi || viet) log(`phiếu đánh giá: thấy Nhắc 1 thêm ${moi} khoá · viết ${viet} phiếu`);
    } finally { dangChay = false; }
  };
  setTimeout(chay, 60e3).unref(); setInterval(chay, 30 * 60e3).unref();
}
