// 15/12 thầy: phân công GV ngay trong Trợ lý, thành checklist của mỗi ca, thay tag và bot. File này giữ SỔ GIAO VIỆC và phần việc của màn hình.
// Luật ai làm gì trước nằm ở khung-phan-cong.mjs (khung thầy nêu lại 15/12 trưa). Đổi luật thì đổi file đó, không sửa ở đây.
//
// KHÔNG TRÙNG: sổ xếp theo mã hội thoại, mỗi hội thoại một dòng, mỗi dòng một người giữ. Không có cách nào ghi hai người cho một học viên.
// Nguồn: bo-dem.json (máy quét Pancake mỗi 2 phút) + lịch trực (app Hồ sơ) + lời nhờ của Sales, CSKH, Quản lý + AI đọc ca (checklist-ai.mjs, khi bật).
// CHỈ ĐỌC Pancake, không gửi, không gắn tag.
// Tick: máy thấy GV trả lời trên Pancake. Không ai tự tick được.
// Chế độ (data-private/checklist/che-do.json): "thu" = chỉ Quản lý thấy, chưa giao ai thật; "that" + danh sách gv = những người đó dùng thật.
//   "ai": true = cho AI đọc ca để xếp loại việc và nhận ca gấp (tốn tiền, thầy duyệt model rồi mới bật).
import fs from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import * as K from "./khung-phan-cong.mjs";
import { PHIEN as PHIEN_AI, docCa, conLuot } from "./checklist-ai.mjs";
// Đồng hành (thầy 15/12: huy hiệu hồ sơ; tag Đồng hành trên Pancake cũng tính), ba nguồn, có một là đủ:
//   - lib/dong-hanh.mjs: huy hiệu "★ Đồng Hành" của app Hồ sơ, theo người (cùng Gmail); cây chưa có file đó hay app chưa trả thì bỏ qua.
//   - dong-hanh/duoc-len.json: mã khoá trong các hội thoại có tag Đồng hành (189) trên page lớn, máy tag-dong-hanh.mjs ghi mỗi sáng.
//   - dong-hanh/tag-chua-noi-ho-so.json: hội thoại có tag đó nhưng chưa nối mã khoá nào.
const DH = await import("../lib/dong-hanh.mjs").catch(() => null);

const duong = (f) => fileURLToPath(new URL("../data-private/" + f, import.meta.url));
const F_SO = duong("checklist/so.json"), F_CHE = duong("checklist/che-do.json"), F_DEM = duong("nhac-tra-bai/bo-dem.json");
const F_NOI = duong("ho-so-hoc-vien/noi-pancake.json"), F_THE = duong("ho-so-hoc-vien/the-hoc-vien.json");
const F_DH_MA = duong("dong-hanh/duoc-len.json"), F_DH_TAG = duong("dong-hanh/tag-chua-noi-ho-so.json");
const PHUT = 60e3, GIO = 3600e3, NGAY = 864e5, CONV = /^(\d+_\d+|pzl_u_\d+_\d+)$/; // hội thoại riêng Page lớn / Page nhỏ / Zalo cá nhân
// 15/12 thầy: nút Request Check ở Page nhỏ và Zalo, "phân công phải đồng bộ khi hiển thị 2 bên". Một sổ chung cho mọi page; mỗi ca ghi page của nó.
// Máy chủ đưa vào d.trang(conv) → "LON"|"NHO"|"ZALO"|null, d.duongMo(conv) → đường mở đúng hội thoại, d.maCacTrang() → mã page nhỏ / Zalo (checklist-tin.mjs).
let NGUON_TRANG = { duongMo: () => null, maCacTrang: () => ({}) };
const nhoTrang = (d) => { if (d?.duongMo) NGUON_TRANG = { duongMo: d.duongMo, maCacTrang: d.maCacTrang || (() => ({})) }; };
const doc = (f, mac) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return mac; } };
const ghi = (f, o) => { fs.mkdirSync(duong("checklist"), { recursive: true }); fs.writeFileSync(f + ".tam", JSON.stringify(o)); fs.renameSync(f + ".tam", f); };
const chuoi = (s, n = 300) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
// Thầy 18/12: "cả hai bên cùng chặn dưới 3 ký tự". Ghi chú qua lại GV ↔ Sales/CSKH/Quản lý: ô bắt buộc cần ≥ 3 ký tự,
// ô không bắt buộc để trống được nhưng đã ghi thì ≥ 3 ký tự. Trả câu lỗi, "" khi được.
const GHI_MIN = 3;
const TRA_BAT_BUOC = "Ghi ngắn điều GV cần làm tiếp"; // thầy 18/12: "Trả lại GV" "bắt buộc ghi chú nhé"
const ghiNgan = (ghi, batBuoc = "") => (batBuoc ? (ghi.length < GHI_MIN ? batBuoc : "") : ghi.length && ghi.length < GHI_MIN ? "Ghi ít nhất 3 ký tự, hoặc để trống" : "");

let so = null, dangChay = null, dangDoc = null, lanChay = 0, lau = [], lech = { ds: [], luc: null }, truc = { ds: [], sap: [], ke: [], luc: 0, loi: null, nguon: null }, hong = 0;
function moSo() {
  if (so) return so;
  const f = doc(F_SO, {});
  const { giao: _boQua, ...con } = f; // "giao" của bản 15/12 trưa: khẩu phần nay tính theo số đang giữ, không cần nữa
  so = { viec: {}, guiSales: {}, theoDoi: {}, xong: [], chuyenDi: [], rut: [], bao: [], som: [], xin: [], vao: {}, ai: {}, guiTraVe: [], hen: [], moGan: {}, ...con };
  if (!Array.isArray(so.guiTraVe)) so.guiTraVe = [];
  if (!so.moGan || typeof so.moGan !== "object") so.moGan = {};
  if (!Array.isArray(so.hen)) so.hen = [];
  if (!so.guiSales || typeof so.guiSales !== "object") so.guiSales = {};
  if (!so.theoDoi || typeof so.theoDoi !== "object") so.theoDoi = {};
  return so;
}
const luu = () => ghi(F_SO, so);
export const cheDo = () => ({ che: "thu", gv: [], dung: null, ai: false, chanHen: false, ...doc(F_CHE, {}) });
// Nhật ký từng ngày, để đối chiếu với bot và để Quản lý tra lại. Nằm trong data-private, không lên git.
const nhatKy = (dong) => { try { const t = new Date(Date.now() + 7 * GIO).toISOString(); fs.mkdirSync(duong("checklist"), { recursive: true }); fs.appendFileSync(duong(`checklist/nhat-ky-${t.slice(0, 10)}.jsonl`), JSON.stringify({ gio: t.slice(11, 19), ...dong }) + "\n"); } catch {} };
const ls = (v, ai, viec, them = "") => { (v.ls ??= []).push({ luc: Date.now(), ai, viec, ...(them && { them }) }); if (v.ls.length > 40) v.ls.splice(0, v.ls.length - 40);
  nhatKy({ conv: v.conv, ma: v.ma || null, loai: v.loai, cac: v.cac || null, tu: v.tu, ai, viec, them }); };

// ---------------------------------------------------------------- tên trên Pancake → nhân sự
const chu = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().split(/\s+/).filter(Boolean);
// Tài khoản Pancake đặt khác tên trong danh sách nhân sự (giống tenPancake ở van-hanh-luat.mjs).
// 17/12: thiếu "Hạ Trắng", "Thieu Oscar Luong" nên ca hai GV này trả lời bị tick xong mà không cộng WU.
const TEN_KHAC = { "thu nguyen": "Minh Thư", "ha trang": "Xuân Nhiên", "thieu oscar luong": "Vĩnh Thiệu" };
export function laAi(tenPancake, ds, vai = "gv") {
  const t = chu(tenPancake), khac = TEN_KHAC[t.join(" ")];
  // Tên khác cũng phải đúng vai đang hỏi: trước 17/12 "Thu Nguyen" bị coi là cả Sales, tin của GV bị loại khỏi tự tick.
  return ds.find((p) => p.vai === vai && (khac ? p.ten === khac : chu(p.ten).every((x) => t.includes(x)))) || null;
}

// ---------------------------------------------------------------- nhắn chờ
// 20/12 thầy: "khi đã xử lý xong, đúng quy trình. Đợi thầy chút là sai quy trình rồi". Tin GV chỉ hẹn chờ thì chưa phải xử lý xong.
// BÍ THƯ 20/12: chạy CHỈ ĐẾM 2 ngày (vẫn tick như cũ, chỉ ghi sổ cho Quản lý xem), soát bắt oan rồi mới bật chặn (che-do.json "chanHen": true).
// Nghiêng về phía tính là đã trả lời: tin dài, có đính kèm, ghi âm (chữ trống), hay không khớp mẫu đều KHÔNG phải nhắn chờ.
const CHO_TOI_DA = 100; // ký tự
const DAU = String.raw`^((da|vang|ok|oke|okie|okay|uh|um|a|ah|e|em|nha|nhe|ha)\s+){0,3}`;
const AI_GV = String.raw`(thay|co|ad|admin|anh|chi|minh)`;
const MAU_CHO = [
  new RegExp(String.raw`\b(doi|cho)\s+${AI_GV}\s+((1|mot)\s+)?(xiu|chut|ti|lat|xi|it phut|vai phut)\b`), // đợi thầy xíu, chờ cô chút
  new RegExp(String.raw`${DAU}(doi|cho)\s+((1|mot)\s+)?(xiu|chut|ti|lat|xi)\b`), // (dạ) đợi chút nhé
  new RegExp(String.raw`${DAU}(de|cho)\s+${AI_GV}\s+(xem|nghe|coi|check|kiem tra)\b`), // để thầy xem, cho thầy nghe đã
  new RegExp(String.raw`\b(toi|mai|lat nua|ti nua|chut nua|xiu nua|chieu|trua|sang mai|toi nay|chieu nay)\s+${AI_GV}\s+(se\s+)?(gui|tra loi|rep|sua|xem|nghe|phan hoi|nhan xet|check)\b`), // tối thầy sửa
  new RegExp(String.raw`\b${AI_GV}\s+(se\s+)?(xem|nghe|sua|tra loi|rep|check|phan hoi)\s+(sau|lien|ngay)\b`), // thầy xem sau nhé
  new RegExp(String.raw`${DAU}(${AI_GV}\s+)?(da\s+)?nhan(\s+duoc)?\s+(bai|video|clip)(\s+(roi|cua em))?(\s+(nha|nhe|a|ha|em))*$`), // đã nhận bài rồi nha
];
/** Tin này chỉ là nhắn chờ (không có ý xử lý)? Chữ trống (ghi âm, ảnh, sticker) = không. */
export function laNhanCho(text) {
  const t = String(text || "").trim();
  if (!t || t.length > CHO_TOI_DA) return false;
  const s = chu(t.replace(/[^\p{L}\p{N}\s]/gu, " ")).join(" ");
  return MAU_CHO.some((r) => r.test(s));
}
/** Mọi tin GV (trừ ghi chú) sau tin học viên đều chỉ là nhắn chờ. */
const chiNhanCho = (sau) => sau.length > 0 && sau.every((m) => m.loai !== "ghi-chu" && !m.kem && laNhanCho(m.text));
/** Ghi sổ một lần nhắn chờ (không ghi chữ tin, không tính WU). */
function ghiHen(S, v, r) {
  if (S.hen.some((h) => h.conv === v.conv && h.luc === r.luc)) return;
  S.hen.push({ conv: v.conv, ...(v.trang ? { trang: v.trang } : {}), ten: v.ten, ma: v.ma || null, loai: v.loai, id: r.ai?.id || null, gv: r.nguoi || null, luc: r.luc, sau: null });
}
/** Có trả lời thật sau lần nhắn chờ: đóng dòng, ghi ai xử lý và lúc nào. */
function dongHen(S, conv, luc, ten, id) {
  for (const h of S.hen) if (h.conv === conv && !h.sau && h.luc < luc) h.sau = { luc, ten: ten || null, id: id || null };
}

// ---------------------------------------------------------------- lưới đỡ hoàn tiền, nghỉ học
// 20/12 BÍ THƯ (trước khi tắt bot; thư Dũng 19/12 mục 4: "hoàn tiền, nghỉ học thì bot luôn báo quản lý, không để AI tự xếp"):
// ca AI CHƯA ĐỌC (AI tắt, chạm trần tiền, hay chưa tới lượt) mà tin học viên có chữ hoàn tiền / nghỉ học / huỷ khoá ⇒ Quản lý giữ,
// KHÔNG giao GV. Chỉ đẩy về phía an toàn: không bao giờ tự gỡ ca khỏi Quản lý. Ca chưa soát xong thì chưa giao.
// Đọc Pancake hỏng LUOI_HONG lần liền thì cho qua, giao như cũ (ca không treo mãi). Không ghi chữ tin vào sổ hay nhật ký.
const LUOI_MOI_VONG = 30, LUOI_SONG = 3, LUOI_HONG = 2, LUOI_HAN = 40e3; // Pancake chậm: quá 40 giây thì để phần còn lại cho vòng sau
// Chữ có dấu khớp đúng dấu, gõ không dấu cũng khớp; "nghĩ học" (dấu ngã) KHÔNG khớp "nghỉ học".
// "thôi", "dừng" phải có dấu: không dấu dễ là "thời hạn", "đúng hạn".
const KHONG_CHU = String.raw`(?<![\p{L}\p{N}])`, HET_CHU = String.raw`(?![\p{L}\p{N}])`;
const MAU_QL = [
  ["hoàn tiền", String.raw`h(o|ò)(a|à)n\s+(l(ạ|a)i\s+)?(ti(ề|e)n|h(ọ|o)c\s+ph(í|i))`],
  ["trả lại tiền", String.raw`(tr(ả|a)|l(ấ|a)y|r(ú|u)t)\s+l(ạ|a)i\s+(ti(ề|e)n|h(ọ|o)c\s+ph(í|i))`],
  ["nghỉ học", String.raw`(ngh(ỉ|i)|b(ỏ|o)|thôi|dừng)\s+h(ọ|o)c`],
  ["nghỉ hẳn", String.raw`(ngh(ỉ|i)\s+h(ẳ|a)n|(bỏ|thôi|dừng)\s+hẳn)`],
  ["không học nữa", String.raw`kh(ô|o)ng\s+(h(ọ|o)c|theo)\s+(n(ữ|u)a|ti(ế|e)p)`],
  ["huỷ khoá", String.raw`(h(ủ|u)(ỷ|y)|dừng)\s+(kh(ó|o)(á|a)|(đ|d)(ă|a)ng\s+k(ý|y|í|i))`],
].map(([ten, m]) => [ten, new RegExp(KHONG_CHU + m + HET_CHU, "u")]);
/** Tin học viên có chữ hoàn tiền / nghỉ học / huỷ khoá? Trả tên mẫu khớp ("hoàn tiền"…), không khớp thì null. */
export function mauQL(text) {
  const t = String(text || "").normalize("NFC").toLowerCase();
  return MAU_QL.find(([, r]) => r.test(t))?.[0] || null;
}
let luoiBat = false;
/** Ca này còn phải qua lưới đỡ trước khi giao (AI chưa đọc lượt tin hiện tại, lưới chưa soát)? Ca gửi tay (Sales, CSKH, Quản lý) thì không. */
const chuaSoat = (v) => luoiBat && !v.tay && !!v.khoa && v.ai?.khoa !== v.khoa && v.luoi?.khoa !== v.khoa;
async function luoiDo(S, d, now) {
  luoiBat = !!d.doanChat;
  if (!luoiBat) return;
  const hang = Object.values(S.viec).filter((v) => (v.tt === "cho" || v.tt === "giu") && chuaSoat(v)).sort((a, b) => a.tu - b.tu).slice(0, LUOI_MOI_VONG);
  const soat = async (v) => {
    const khoa = v.khoa, tin = await d.doanChat(v.conv).catch(() => null);
    if (S.viec[v.conv] !== v || v.khoa !== khoa) return;
    if (!tin) {
      v.luoiHong = (v.luoiHong || 0) + 1;
      if (v.luoiHong >= LUOI_HONG) { v.luoi = { khoa, hong: true }; delete v.luoiHong; ls(v, "Máy", "lưới đỡ: đọc tin hỏng, cho qua"); }
      return;
    }
    delete v.luoiHong; v.luoi = { khoa };
    const mau = tin.filter((m) => m.vai === "hv" && m.ms >= v.tu).map((m) => mauQL(m.text)).find(Boolean);
    if (!mau || (v.tt !== "cho" && v.tt !== "giu")) return;
    ls(v, "Máy", "lưới đỡ: chuyển Quản lý", mau);
    Object.assign(v, { tt: "ql", nhanQL: true, chuyen: { ai: "Máy", id: v.giu?.id || null, luc: now, ghi: `Tin có chữ "${mau}": Quản lý giữ` } });
    delete v.giu; delete v.hoTro;
  };
  const bat = Date.now();
  for (let i = 0; i < hang.length && Date.now() - bat < LUOI_HAN; i += LUOI_SONG) await Promise.all(hang.slice(i, i + LUOI_SONG).map(soat));
}

// ---------------------------------------------------------------- nguồn
/** Học viên đang chờ từ lúc nào (tu: tin đầu chưa được trả lời, cuoi: tin mới nhất), gửi những gì (chỉ tính sau `moc`). Câu nhắc mẫu và tin CSKH không tính là đã trả lời. */
export function dangCho(ev, moc = 0) {
  const x = [...(ev || [])].sort((a, b) => b.ms - a.ms), k = []; let tu = 0, gv = 0, cuoi = 0;
  for (const e of x) { if (e.ms <= moc) break; if (e.ai === "gv" && e.k !== "mau") { gv = e.ms; break; } if (e.ai === "hv") { tu = e.ms; cuoi ||= e.ms; k.push(e.k); } }
  return { tu, k, gv, cuoi };
}
/** Giờ các clip học viên gửi trong lượt đang chờ (cùng cách đếm của dangCho), cũ trước. */
function clipCho(ev, moc = 0) {
  const x = [...(ev || [])].sort((a, b) => b.ms - a.ms), ra = [];
  for (const e of x) { if (e.ms <= moc || (e.ai === "gv" && e.k !== "mau")) break; if (e.ai === "hv" && e.k === "clip") ra.push(e.ms); }
  return ra.reverse();
}
const ngaySo = (ms) => Math.floor((ms + 7 * GIO) / NGAY); // số ngày giờ Việt Nam, cùng thang với sd/ed/bl của hồ sơ
/** Học viên đang học ở Page lớn. dong = lần đóng tiền gần nhất (ngày đăng ký hay gia hạn trong hồ sơ). */
/** Lần đóng tiền gần nhất (ms) theo hội thoại. [thầy 15/12] lấy ngày đăng ký hoặc gia hạn trong hồ sơ (rd của từng khoá; gia hạn là một khoá mới);
 *  "chuẩn hơn thì trích xuất từ sheet sales sau này do củ cải trắng phát triển": có nguồn đó thì chỉ thay hàm này. */
function vuaDong(the, noi, T) {
  const ra = {};
  for (const [ma, x] of Object.entries(the)) {
    const n = noi[ma]; if (!n || n.page !== "LON" || x.rd == null || x.rd > T) continue;
    ra[n.conv] = Math.max(ra[n.conv] ?? -Infinity, x.rd * NGAY - 7 * GIO);
  }
  return ra;
}
/** { hv: hội thoại có khoá đang chạy (hoặc tag Đồng hành), bl: hội thoại chỉ có khoá ĐANG BẢO LƯU (không khoá nào đang chạy) }. */
function hocVien() {
  const noi = doc(F_NOI, {}), the = doc(F_THE, {}).the || {}, T = Math.floor((Date.now() + 7 * GIO) / NGAY), ra = {}, cacMa = {}, bl = {};
  const dong = vuaDong(the, noi, T), dhMa = new Set((doc(F_DH_MA, {}).ma || []).map(String)), dhTag = new Set(doc(F_DH_TAG, {}).conv || []);
  for (const [ma, x] of Object.entries(the)) {
    const n = noi[ma]; if (!n || n.page !== "LON") continue;
    (cacMa[n.conv] ??= []).push(ma);
    if (x.sd == null || x.sd > T || T > x.ed) continue;
    const dot = (x.bl || []).find(([s, e]) => s <= T && T < e);
    if (dot) { bl[n.conv] ??= { ma, phuTrach: x.gvpt || null, s: dot[0] }; continue; } // đang bảo lưu; s = ngày bắt đầu đợt (20/12: bài gửi trước ngày này vẫn sửa)
    (ra[n.conv] ??= { ma, phuTrach: x.gvpt || null, dongHanh: false }); // gvpt: GV phụ trách, thầy BẢO LƯU (sau phân theo form đầu khoá), hồ sơ chưa có ô này
  }
  for (const conv of dhTag) if (CONV.test(conv)) ra[conv] ??= { ma: null, phuTrach: null, dongHanh: true }; // có tag Đồng hành mà chưa nối hồ sơ
  for (const [conv, h] of Object.entries(ra)) {
    h.dong = dong[conv] ?? null;
    const m = cacMa[conv] || [];
    if (dhTag.has(conv) || m.some((x) => dhMa.has(x)) || DH?.laDongHanh(m)) h.dongHanh = true;
  }
  for (const conv of Object.keys(bl)) if (ra[conv]) delete bl[conv]; // còn khoá khác đang chạy: học như thường
  return { hv: ra, bl };
}

// ---------------------------------------------------------------- một vòng cập nhật
/** d: { truc(): {ds,nguon}, nhanSu(): [], tinMoi(conv): [{ms, gv, nguoi}], doanChat?(conv): [{ms, vai, nguoi, text, clip, anh}], goiAI?, log } */
export function capNhat(d, ep = false) {
  if (dangChay) return dangChay;
  if (!ep && Date.now() - lanChay < 10e3) return Promise.resolve();
  return (dangChay = vong(d).finally(() => { dangChay = null; lanChay = Date.now(); }));
}
const ketThuc = (v) => ["xong", "khong"].includes(v.tt);
async function vong(d) {
  nhoTrang(d);
  const S = moSo(), dem = doc(F_DEM, {}), { hv: HV, bl: BL } = hocVien(), che = cheDo();
  // Bên trung gian AI đang chặn (429): coi như AI tắt tới hết giờ chặn, ca xếp theo cách cũ.
  const coAI = !!(che.ai && d.doanChat && d.goiAI) && !(S.ai.chan > Date.now());
  const t = await d.truc().catch(() => null);
  const gio = (x) => ({ ...x, tu: Date.parse(x.tu + "+07:00"), den: Date.parse(x.den + "+07:00") });
  // ke: ca kế tiếp của mỗi GV ngoài hôm nay (14 ngày tới), chỉ để đếm ngược (16/12 14:27 thầy)
  if (t?.ds) truc = { ds: t.ds.map(gio), sap: (t.sap || []).map(gio), ke: (t.ke || []).map(gio), coKe: Array.isArray(t.ke), luc: Date.now(), nguon: t.nguon, loi: null };
  else truc.loi = "Chưa hỏi được lịch trực";
  const ns = (await d.nhanSu()) || [];

  // 1) ai vừa được trả lời: đọc tên người trả lời (chỉ những hội thoại đang có trong sổ)
  const traLoi = {};
  for (const v of Object.values(S.viec)) {
    if (ketThuc(v)) continue;
    const c = dangCho(dem.hoi?.[v.conv]?.ev), theoDoi = (v.tay || v.traLoi) && !HV[v.conv];
    if (!theoDoi && !(c.gv > v.tu)) continue;
    if (Date.now() - (v.docLuc || 0) < 45e3) continue; v.docLuc = Date.now();
    const tin = await d.tinMoi(v.conv).catch(() => null);
    if (!tin) { v.docHong = (v.docHong || 0) + 1; if (v.docHong < 3 || theoDoi) continue; } else v.docHong = 0;
    const khongPhaiGv = (nguoi) => !!nguoi && (!!laAi(nguoi, ns, "sales") || !!laAi(nguoi, ns, "cskh"));
    const laGvHoacQl = (nguoi) => !!nguoi && (!!laAi(nguoi, ns, "gv") || !!laAi(nguoi, ns, "ql"));
    // Ghi chú Pancake chỉ tính cho ca Check và chỉ khi đúng GV hay Quản lý ghi: ghi chú mã khoá do máy ghi (tên trang) không được tick ca.
    const sau = (tin || []).filter((m) => m.gv && m.ms > v.tu && (m.loai === "ghi-chu" ? v.loai === "check" && laGvHoacQl(m.nguoi) : v.tay ? laGvHoacQl(m.nguoi) : !khongPhaiGv(m.nguoi)));
    if (tin && !sau.length) continue;
    const ai = sau.map((m) => ({ m, p: laAi(m.nguoi, ns) })).filter((x) => x.p).at(-1);
    traLoi[v.conv] = { luc: sau.at(-1)?.ms || c.gv, ai: ai?.p || null, nguoi: ai?.p.ten || sau.at(-1)?.nguoi || null, dau: ai ? sau.find((m) => laAi(m.nguoi, ns)?.id === ai.p.id)?.ms : null,
      hen: chiNhanCho(sau) };
  }
  // 1c) 20/12: nhắn chờ mà việc đã đóng (chế độ chỉ đếm tick luôn): đọc lại thưa để biết GV có quay lại trả lời thật không. Tối đa 5 hội thoại mỗi vòng, 2 phút/lần.
  let docHen = 0;
  for (const h of S.hen) {
    if (h.sau || Date.now() - h.luc > NGAY || docHen >= 5) continue;
    const v = S.viec[h.conv]; if (v && !ketThuc(v)) continue; // việc đang mở: bước 1 tự thấy
    if (Date.now() - (h.docLuc || 0) < 2 * PHUT) continue; h.docLuc = Date.now(); docHen++;
    const tin = await d.tinMoi(h.conv).catch(() => null); if (!tin) continue;
    const that = tin.filter((m) => m.gv && m.ms > h.luc && m.loai !== "ghi-chu" && (m.kem || !laNhanCho(m.text)) && !laAi(m.nguoi, ns, "sales") && !laAi(m.nguoi, ns, "cskh")).at(-1);
    if (that) dongHen(S, h.conv, that.ms, laAi(that.nguoi, ns)?.ten || that.nguoi, laAi(that.nguoi, ns)?.id);
  }

  const now = Date.now();
  const CN = "Máy";
  for (const [conv, r] of Object.entries(traLoi)) {
    const v = S.viec[conv];
    if (!v || ketThuc(v) || r.luc <= v.tu || now - r.luc < K.YEN || v.chuyen?.sai) continue;
    if (r.hen) {
      ghiHen(S, v, r);
      if (che.chanHen) { if (v.hen?.luc !== r.luc) { v.hen = { luc: r.luc, id: r.ai?.id || null, ten: r.nguoi || null }; ls(v, CN, "GV chỉ nhắn chờ, chưa tính xong", r.nguoi || ""); } continue; }
    } else dongHen(S, conv, r.luc, r.nguoi, r.ai?.id);
    ls(v, CN, r.hen ? "thấy đã trả lời (chỉ nhắn chờ, đang chạy chỉ đếm)" : "thấy đã trả lời", r.nguoi || "");
    if (v.tay) { v.daNho = nhoCua(v); v.daCacNho = v.cacNho || null; } // người gửi yêu cầu vẫn thấy "X đã xong lúc …"
    if (r.ai) S.xong.push({ conv, trang: v.trang, ten: v.ten, ma: v.ma || null, loai: v.loai, cac: v.cac || null, id: r.ai.id, luc: r.luc, dau: r.dau || r.luc, han: v.giu?.id === r.ai.id || (v.hoTro || []).some((h) => h.id === r.ai.id) ? v.giu?.han : null });
    Object.assign(v, { tt: "xong", xong: { luc: r.luc, id: r.ai?.id || null, ten: r.nguoi }, nguoiCu: r.ai?.id || v.nguoiCu || null });
    for (const x of ["giu", "hoTro", "chuyen", "tay", "cacNho", "tranh", "gap", "chuyenTu", "traLoi", "hen"]) delete v[x];
  }
  S.xong = S.xong.filter((x) => now - x.luc < 2 * NGAY);
  S.hen = S.hen.filter((x) => now - x.luc < 30 * NGAY); // 30 ngày cho Dũng audit

  // 1b) 17/12 thầy: tự tick yêu cầu GV → Sales khi nhân viên Sales nhắn trả lời khách trên Pancake (thay thả tim trên Messenger).
  const laTenTrangChung = (s) => /^(trang|page lon|page nho|zalo|admin|he thong)$/i.test(chu(s).join(" "));
  const coSalesAo = ns.some((p) => p.vai === "sales" && /\d/.test(p.ten));
  for (const r of Object.values(S.guiSales || {})) {
    if (r.xong) continue;
    if (Date.now() - (r.docLuc || 0) < 45e3) continue;
    r.docLuc = Date.now();
    const tin = await d.tinMoi(r.conv).catch(() => null);
    if (!tin) continue;
    const sauSales = tin
      .filter((m) => m.gv && m.ms > r.luc && m.loai !== "ghi-chu")
      .map((m) => {
        const p = laAi(m.nguoi, ns, "sales");
        if (p) return { m, ai: p.ten, id: p.id };
        if (coSalesAo && m.nguoi && !laTenTrangChung(m.nguoi) && !laAi(m.nguoi, ns, "gv") && !laAi(m.nguoi, ns, "cskh") && !laAi(m.nguoi, ns, "ql")) {
          return { m, ai: chuoi(m.nguoi, 80), id: null };
        }
        return null;
      })
      .filter(Boolean);
    const cuoi = sauSales.at(-1);
    if (!cuoi || now - cuoi.m.ms < K.YEN) continue;
    r.xong = { ai: cuoi.ai, id: cuoi.id, luc: cuoi.m.ms, kieu: "pancake", ghi: "" };
    const cd = S.chuyenDi.findLast((y) => y.conv === r.conv && y.kieu === "sales" && !y.ket);
    if (cd) cd.ket = { ai: cuoi.ai, kq: "xong", ghi: "", luc: cuoi.m.ms };
    if (S.viec[r.conv]) ls(S.viec[r.conv], CN, "Sales đã trả lời yêu cầu của GV", cuoi.ai);
  }
  for (const [conv, r] of Object.entries(S.guiSales || {})) {
    if (r.xong && now - r.xong.luc > 2 * NGAY) delete S.guiSales[conv];
  }

  // 2) việc mới từ Pancake. Có AI: ca không có clip chờ AI đọc xong mới vào hàng (tt "doc").
  lau = [];
  for (const [conv, h] of Object.entries(HV)) {
    const o = dem.hoi?.[conv], v = S.viec[conv], het = v && ketThuc(v);
    const c = dangCho(o?.ev, het ? (v.xong || v.khong).luc : 0); if (!c.tu) continue;
    const loai = K.phanLoai(c.k), khoa = `${PHIEN_AI}|${c.tu}|${c.cuoi}`;
    if (!loai && !coAI) continue;
    if ((!v || het) && now - c.tu > K.QUA_LAU) { lau.push({ conv, ten: o.ten || h.ma, ma: h.ma, tu: c.tu }); continue; }
    const chung = { ma: h.ma, ten: o.ten || v?.ten || h.ma, phuTrach: h.phuTrach, dongHanh: h.dongHanh, dong: h.dong, clip: c.k.includes("clip"), khoa };
    if (!v || het) {
      // 15/12 BÍ THƯ: có clip hay dấu hỏi thì vào hàng ngay theo cách cũ (clip = Sửa bài, có dấu hỏi = Giải đáp); AI đọc xong thì xếp lại.
      // Chỉ tin chữ thường (cách cũ không giao) mới chờ AI đọc.
      S.viec[conv] = { conv, ...chung, loai: loai || null, tu: c.tu, nguoiCu: v?.nguoiCu || null, tt: coAI && !loai ? "doc" : "cho", ls: v?.ls || [] };
      if (S.viec[conv].tt === "cho" && !loai) delete S.viec[conv];
      continue;
    }
    // Hết bảo lưu mà việc còn treo: bỏ cờ bảo lưu, việc về tầng thường như mọi học viên đang học.
    if (v.baoLuu && v.loai === "bao-luu") { v.loai = loai || "giai-dap"; delete v.cac; }
    Object.assign(v, chung, { baoLuu: false, truocBL: false });
    if (v.loai !== "check" && loai === "sua-bai") v.loai = loai;
    if (v.tt === "doc" && loai) Object.assign(v, { tt: "cho", loai: v.loai || loai });
  }
  // Học viên ĐANG BẢO LƯU (luật thầy 12/12; 19/12 và 20/12 BÍ THƯ chuyển lời thầy "có chia, nhưng phải nằm ở tầng ưu tiên kém hơn"):
  //  - gửi clip từ ngày bảo lưu ⇒ việc loại Bảo lưu, tầng bét, gợi GV một hướng theo số ngày (chưa đủ 7 ngày: hỏi huỷ; đủ 7: cắt ngắn, kết thúc hôm nay); AI không xếp lại;
  //  - nhắn câu hỏi, báo lỗi video… (không clip) ⇒ vẫn giao, tầng bét, xếp loại như thường (dấu hỏi = Giải đáp, có AI thì AI đọc);
  //  - clip gửi TRƯỚC ngày bắt đầu bảo lưu ⇒ Sửa bài thường, tầng thường (thầy 20/12 "đúng").
  for (const [conv, h] of Object.entries(BL)) {
    const o = dem.hoi?.[conv], v = S.viec[conv], het = v && ketThuc(v), moc = het ? (v.xong || v.khong).luc : 0;
    const c = dangCho(o?.ev, moc); if (!c.tu) continue;
    const clip = clipCho(o?.ev, moc), batDau = h.s * NGAY - 7 * GIO;
    const truoc = clip.length > 0 && clip[0] < batDau, sau = clip.find((ms) => ms >= batDau);
    const loai = truoc ? "sua-bai" : sau ? "bao-luu" : K.phanLoai(c.k);
    if (!loai && !coAI) continue;
    if ((!v || het) && now - c.tu > K.QUA_LAU) { lau.push({ conv, ten: o.ten || h.ma, ma: h.ma, tu: c.tu }); continue; }
    const chung = { ma: h.ma, ten: o.ten || v?.ten || h.ma, phuTrach: h.phuTrach, dongHanh: false, dong: null, clip: clip.length > 0, khoa: `${PHIEN_AI}|${c.tu}|${c.cuoi}`,
      baoLuu: !truoc, truocBL: truoc, blTu: h.s, blClip: sau ? ngaySo(sau) : null };
    const cacBL = loai === "bao-luu" ? { cac: ["bao-luu"] } : {};
    if (!v || het) { S.viec[conv] = { conv, ...chung, loai: loai || null, ...cacBL, tu: c.tu, nguoiCu: v?.nguoiCu || null, tt: coAI && !loai ? "doc" : "cho", ls: v?.ls || [] }; continue; }
    Object.assign(v, chung);
    if (v.loai !== "check" && loai === "bao-luu") Object.assign(v, cacBL, { loai });
    else if (v.loai !== "check" && loai === "sua-bai") { if (v.loai === "bao-luu") delete v.cac; v.loai = loai; }
    if (v.tt === "doc" && loai) Object.assign(v, { tt: "cho", loai: v.loai || loai });
  }
  lech = lechTag(dem, HV, BL, now, d.pageLon);
  // Học viên không còn chờ nữa (xin nghỉ, hết khoá, đang bảo lưu…): rút khỏi sổ, trừ lời nhờ của người hoặc ca Sales/QL vừa trả lại GV.
  for (const v of Object.values(S.viec)) if (["cho", "giu", "doc"].includes(v.tt) && !v.tay && !v.traLoi && !HV[v.conv] && !((v.baoLuu || v.truocBL) && BL[v.conv])) delete S.viec[v.conv];
  for (const v of Object.values(S.viec)) if (ketThuc(v) && now - (v.xong || v.khong).luc > 2 * NGAY) delete S.viec[v.conv];
  // AI tắt, hết tiền trong ngày, hay đọc hỏng nhiều lần: ca chờ đọc xếp như cũ.
  for (const v of Object.values(S.viec)) if (v.tt === "doc" && (!coAI || (S.ai.usd || 0) >= (che.aiTran ?? 5) || (v.aiHong || 0) >= 3)) {
    const l = K.phanLoai(dangCho(dem.hoi?.[v.conv]?.ev).k); if (l) Object.assign(v, { tt: "cho", loai: l }); else delete S.viec[v.conv];
  }

  // 3) GV đang trực, vào ca trễ thì kéo dài cuối ca
  const gvs = dangTruc(S, now);
  // 4) hết ca, quá hạn: thầy 15/12 "quá hạn xử lý ... chuyển thẳng cho người khác"
  for (const v of Object.values(S.viec)) {
    if (v.tt !== "giu") continue;
    if (v.hoTro?.length) {
      v.hoTro = v.hoTro.filter((h) => gvs[h.id]);
      if (!v.hoTro.length) delete v.hoTro;
    }
    // 19/12 Q12: mỗi lần hết ca trả việc (kể cả ca ngắn lại vì đổi giờ, nghỉ sớm) đều báo web Đăng ký ca (ghiTraVe), thay bot.
    // 19/12 BÍ THƯ: hết ca đúng giờ (cả ca đổi giờ) ⇒ việc còn trong hạn 30 phút từ lúc giao được giữ đủ hạn, không giật ca vừa nhận.
    // Nghỉ sớm ⇒ trả ngay. Đang hỏi ý Quản lý ⇒ Quản lý giữ ngay như cũ.
    if (!gvs[v.giu.id] && !v.giu.hoi && now < v.giu.han && caNgan(S, v.giu.id, now) !== "ca ngắn lại: nghỉ sớm") continue;
    if (!gvs[v.giu.id] && v.giu.hoi) { ghiTraVe(S, v, now, "Quản lý"); v.tt = "ql"; v.chuyen = v.giu.hoi; delete v.giu; delete v.hoTro; continue; } // hết ca mà câu hỏi chưa ai đáp: Quản lý giữ
    if (!gvs[v.giu.id]) {
      if (v.hoTro?.length) {
        const tiep = v.hoTro.shift();
        if (!v.hoTro.length) delete v.hoTro;
        ghiTraVe(S, v, now, tiep.ten);
        ls(v, CN, "GV chính hết ca, chuyển hẳn sang GV hỗ trợ", tiep.ten);
        v.giu = { id: tiep.id, ten: tiep.ten, luc: now, han: Math.min(v.giu.han, gvs[tiep.id].den) };
        continue;
      }
      ghiTraVe(S, v, now); ls(v, CN, "hết ca, trả lại hàng chờ", v.giu.ten); traLai(v); continue;
    }
    if (v.giu.hoi || now < v.giu.han) continue;
    if (K.quaHan(v) === "chuyen") {
      const { id, ten } = v.giu;
      const boQua = [id, ...(v.hoTro || []).map((h) => h.id)];
      // 15/12 (BÍ THƯ thấy trên sổ: ca "chuyển" từ một GV sang lại chính người đó): trong ca không còn ai khác nhận được ca này
      // thì ca ở lại người cũ, ghi "quá hạn, chưa có người khác trong ca"; có người vào ca thì vòng sau chuyển thẳng như khung.
      if (!ungVien({ ...v, tranh: boQua }, gvs, now, S, K.TRAN).some((g) => !boQua.includes(g.id))) {
        if (!v.giu.qua) { v.giu.qua = now; ls(v, CN, "quá hạn, chưa có người khác trong ca", ten); }
        continue;
      } ls(v, CN, "quá hạn, chuyển người khác", ten); traLai(v); v.tranh = boQua;
      v.chuyenTu = { id, ten, luc: now }; S.chuyenDi.push({ conv: v.conv, trang: v.trang, ten: v.ten, ma: v.ma || null, loai: v.loai, cac: v.cac || null, id, luc: now, den: null });
    }
  }
  S.chuyenDi = S.chuyenDi.filter((x) => now - x.luc < NGAY);
  S.rut = S.rut.filter((x) => now - x.luc < NGAY);
  S.bao = S.bao.filter((x) => now - x.luc < 30 * NGAY);
  S.som = S.som.filter((x) => now - x.luc < 30 * NGAY);
  S.xin = S.xin.filter((x) => now - x.luc < 30 * NGAY);
  // Yêu cầu thêm giờ (vào sớm hơn 45 phút) đang chờ Quản lý duyệt trên web Đăng ký ca: hỏi kết quả.
  for (const x of S.xin.filter((y) => y.tt === "cho")) {
    if (!d.ketQuaGio) break;
    const k = await d.ketQuaGio(x.id).catch(() => null);
    if (!k) continue; // không hỏi được: hỏi lại vòng sau
    // GV còn có thể có yêu cầu đổi giờ thường gửi từ web: chỉ xét yêu cầu "tro-ly", và đúng giờ của yêu cầu này
    if (k.yc?.nguon === "tro-ly") continue; // còn chờ
    const kq = k.kq, khop = kq?.nguon === "tro-ly" && Date.parse(kq.tu + "+07:00") === x.tu && Date.parse(kq.den + "+07:00") === x.den;
    if (khop) Object.assign(x, { tt: kq.tt === "ok" ? "ok" : "no", ai: kq.ai || "", lyDo: kq.ly || "", quyet: now });
    else S.xin = S.xin.filter((y) => y !== x); // không còn dấu yêu cầu này (bị yêu cầu khác ghi đè): bỏ, GV gửi lại được
  }
  // 4b) lưới đỡ hoàn tiền, nghỉ học (ca AI chưa đọc): soát trước khi giao
  await luoiDo(S, d, now);
  // 5) giao
  const cu = !dem.lanCuoi || now / 1000 - dem.lanCuoi > 900; hong = cu ? 1 : 0;
  // 24/12 BÍ THƯ (GV-BOT-1-1: bot của Dũng giao tới 31/12): Quản lý tạm dừng thì Checklist không tự giao, trừ ca Sales,
  // CSKH, Quản lý gửi tay (phản hồi gấp, check trình độ): những ca này vẫn giao như thường.
  if (!cu && !truc.loi) giao(S, gvs, now, !!che.dung);
  giaoLaiTraVe(S);
  luu();
  await guiTraVe(S, d);
  // Không đọc nối tiếp: mỗi vòng (60 giây) đọc tối đa 3 ca, chừa lượt AI cho thẻ, viết nháp, xác nhận nhắc, quét đêm.
  if (coAI && !dangDoc && conLuot(NHIP) > 0) dangDoc = docAI(S, d, ns, che).catch((e) => d.log?.("checklist AI: lỗi " + String(e.message || e).slice(0, 80))).finally(() => { dangDoc = null; });
}

/** 16/12 thầy: "Bắt đầu ca ngay bây giờ kèm lý do bắt buộc. Quản lý sẽ nhận dc data, nhưng ko cần quản lý phê duyệt."
 *  16/12 thầy (lần 2): "có thể lên đến 6 tiếng max. Nhưng những trường hợp nhiều hơn 45p … cần đc quản lý phê duyệt …
 *  bắt đầu anyway hoặc Gửi quản lý phê duyệt. Nhớ cảnh báo bắt đầu anyway thì ko tính thêm giờ".
 *  Chỉ trong ngày có ca đã đăng ký. Việc làm lúc vào sớm tính vào ca đó; giờ đăng ký, mục tiêu WU, giờ hết ca giữ nguyên. */
export const SOM_TOI_DA = 6 * GIO;
export const SOM_HOI = 45 * PHUT;
const batDauSom = (S, g) => S.som.find((x) => x.id === g.id && x.ca === g.tu && !x.dong) || null;
/** Lần vào sớm sớm nhất của ca, kể cả đã đóng: việc đã xong lúc vào sớm vẫn tính vào ca (luật 16/12). */
const somNhat = (S, g) => Math.min(g.tu, ...S.som.filter((x) => x.id === g.id && x.ca === g.tu).map((x) => x.luc));
// Ngày vận hành như web Đăng ký ca: từ 3 giờ sáng, ca 0–3h thuộc ngày hôm trước (ca Khuya 00:00 vào sớm được từ tối hôm trước).
const ngayVN = (ms) => new Date(ms + 7 * GIO - 3 * GIO).toISOString().slice(0, 10);
/** Ca kế tiếp hôm nay của người này (chưa tới giờ, chưa bấm bắt đầu sớm). */
function caSap(S, id, now) {
  return [...truc.ds, ...truc.sap].filter((g) => g.id === id && g.tu > now && ngayVN(g.tu) === ngayVN(now) && !batDauSom(S, g)).sort((a, c) => a.tu - c.tu)[0] || null;
}
/** 16/12 14:27 thầy: "ông luon cho đếm ngược tới thời điểm vào ca tiếp tới". Hôm nay hết ca thì lấy ca đăng ký kế tiếp
 *  (web trả `ke`, 14 ngày tới). Chỉ để đếm ngược: vào sớm vẫn chỉ trong ngày có ca (caSap), luật 6 tiếng / 45 phút giữ nguyên. */
function caKe(id, now) {
  return truc.ke.filter((g) => g.id === id && g.tu > now).sort((a, c) => a.tu - c.tu)[0] || null;
}
const xinCua = (S, id, ca) => S.xin.findLast((x) => x.id === id && x.ca === ca) || null;
/** Chung cho "Bắt đầu ca ngay" và "Gửi Quản lý duyệt": lý do, ca hôm nay, không sớm quá 6 tiếng. */
function kiemSom(S, ai, ly, now) {
  if (ly.length < 3) return { loi: "Ghi lý do vào ca sớm" };
  const g = caSap(S, ai.id, now);
  if (!g) return { loi: dangTruc(S, now)[ai.id] ? "Đang trong ca rồi" : "Hôm nay chưa có ca đăng ký" };
  if (g.tu - now > SOM_TOI_DA) return { loi: `Chỉ bắt đầu sớm được từ ${gioPhut(g.tu - SOM_TOI_DA)}` };
  return { g };
}
/** b.luon: "Bắt đầu luôn" (sớm hơn 45 phút, không tính thêm giờ). Quản lý đã duyệt thêm giờ thì không hỏi lại. */
export function batDau(b, ai) {
  const S = moSo(), now = Date.now(), ly = chuoi(b.ly), k = kiemSom(S, ai, ly, now);
  if (k.loi) return k;
  if (dangTruc(S, now)[ai.id]) return { loi: "Đang trong ca rồi" };
  const g = k.g, duyet = xinCua(S, ai.id, g.tu)?.tt === "ok";
  const luon = g.tu - now > SOM_HOI && !duyet;
  if (luon && !b.luon) return { loi: "Vào sớm hơn 45 phút: chọn Bắt đầu luôn hoặc Gửi Quản lý duyệt", hoiLai: true };
  S.som.push({ id: ai.id, ten: ai.ten, ca: g.tu, den: g.den, luc: now, ly, ...(luon ? { luon: true } : {}), ...(duyet ? { duyet: true } : {}) });
  luu(); return { ok: true };
}
/** 16/12 thầy: "trong khoảng 30p này luôn hiện nút Đóng ca lập tức màu đỏ, để GV có thể cancel và lượng hv sẽ đẩy phân bổ
 *  sang kẻ khác liền. Nhưng việc này sẽ lưu lại vết. Còn quản lý đã duyệt thì ko đc đóng nữa".
 *  Chỉ trước giờ ca đăng ký. Việc đang giữ trả về hàng chờ như hết ca (đang hỏi Quản lý thì Quản lý giữ); việc đã xong giữ nguyên.
 *  Đóng rồi vẫn vào sớm lại được (mỗi lần một dòng S.som). */
// Đã duyệt lúc vào ca, hoặc Quản lý duyệt SAU khi GV đã "Bắt đầu luôn" lúc yêu cầu còn chờ (TRUNG ƯƠNG soát 16/12).
const daDuyet = (S, x) => !!x.duyet || xinCua(S, x.id, x.ca)?.tt === "ok";
export function dongSom(b, ai) {
  const S = moSo(), now = Date.now();
  const x = S.som.find((y) => y.id === ai.id && !y.dong && now < y.ca && now - y.luc < NGAY);
  if (!x) return { loi: "Không còn ca vào sớm nào để đóng" };
  if (daDuyet(S, x)) return { loi: "Quản lý đã duyệt thêm giờ, không đóng sớm được" };
  let tra = 0;
  for (const v of dangGiu(S, ai.id)) {
    ls(v, ai.ten, "đóng ca sớm, trả lại", v.giu.ten);
    if (v.giu.hoi) { v.tt = "ql"; v.chuyen = v.giu.hoi; delete v.giu; } else traLai(v);
    tra++;
  }
  x.dong = { luc: now, ai: ai.ten, tra };
  delete S.vao[`${ai.id}|${x.ca}`]; // vào ca thật thì tính lại từ đầu
  luu(); return { ok: true, tra };
}
const isoVN = (ms) => new Date(ms + 7 * GIO).toISOString().slice(0, 19);
/** "Gửi Quản lý duyệt": yêu cầu đăng ký thêm giờ từ lúc bấm tới giờ vào ca, vào luồng "Yêu cầu đổi giờ" của web Đăng ký ca. */
export async function xinGio(b, ai, d) {
  const S = moSo(), now = Date.now(), ly = chuoi(b.ly), k = kiemSom(S, ai, ly, now);
  if (k.loi) return k;
  const g = k.g;
  if (g.tu - now <= SOM_HOI) return { loi: "Vào sớm từ 45 phút trở xuống không cần duyệt" };
  if (xinCua(S, ai.id, g.tu)?.tt === "cho") return { loi: "Đã gửi, đang chờ Quản lý duyệt" };
  if (!d?.xinThemGio) return { loi: "Web Đăng ký ca chưa nhận yêu cầu thêm giờ từ Trợ lý" };
  const r = await d.xinThemGio({ sid: ai.id, tu: isoVN(now), den: isoVN(g.tu), ly }).catch(() => null);
  if (!r?.ok) return { loi: r?.loi || "Chưa gửi được yêu cầu lên web Đăng ký ca" };
  // giờ đã làm tròn theo cách Đăng ký ca tính giờ (web trả về)
  const tu = Date.parse((r.tu || "") + "+07:00"), den = Date.parse((r.den || "") + "+07:00");
  S.xin.push({ id: ai.id, ten: ai.ten, ca: g.tu, tu: Number.isFinite(tu) ? tu : now, den: Number.isFinite(den) ? den : g.tu, luc: now, ly, tt: "cho" });
  luu(); return { ok: true };
}

/** GV đang trực lúc now, cuối ca đã cộng phút vào ca trễ (bot mục 6). Ghi mốc vào ca của từng người vào S.vao. */
function dangTruc(S, now) {
  const ra = {};
  // "sap" (web 16/12): quãng sau trong ngày; vào sớm, hoặc tới giờ mà lịch trực chưa hỏi lại, vẫn tính là đang trực
  for (const g of [...truc.ds, ...truc.sap]) {
    const k = `${g.id}|${g.tu}`, r = (S.vao[k] ??= { tu: g.tu, den: g.den, dau: [], vao: null });
    r.ten = g.ten; r.denMoi = g.den;
    if (r.vao == null) { const x = S.xong.filter((y) => y.id === g.id && y.dau >= g.tu - 10 * PHUT).sort((a, b) => a.dau - b.dau)[0]; if (x) r.vao = Math.max(g.tu, x.dau); }
    const dauDungHan = r.dau.length > 0 && r.dau.every((c) => S.xong.some((y) => y.conv === c && y.id === g.id && y.han && y.luc <= y.han + 10 * PHUT));
    const som = batDauSom(S, g);
    r.tre = som ? 0 : K.phutTre({ tu: g.tu, vao: r.vao, dauCo: r.dau.length > 0, dauDungHan });
    r.som = !!som; r.luotDau = !som && !!r.vao && r.vao - g.tu > K.VAO_TRE && r.dau.length > 0 && dauDungHan; // trễ được bỏ qua nhờ lượt đầu xong đúng hạn
    // 19/12 BÍ THƯ: ca bị cắt vì "Xin nghỉ sớm" thì KHÔNG kéo dài cuối ca theo phút vào trễ (GV đã xin về: việc rời đúng giờ mới).
    // Đổi giờ thường giữ luật vào trễ. Web không cho GV đổi giờ đã bắt đầu, nên ca bị cắt về một giờ ĐÃ QUA lúc máy thấy = nghỉ sớm
    // (hoặc Quản lý sửa giờ đang chạy, tính như nghỉ sớm); cắt về giờ chưa tới = đổi giờ.
    if (g.den < r.den && r.catDen !== g.den) { r.catDen = g.den; r.nghi = g.den <= now; }
    const tre = r.catDen === g.den && r.nghi ? 0 : r.tre;
    const den = g.den + tre * PHUT;
    if ((g.tu <= now || (som && som.luc <= now)) && now < den) ra[g.id] = { ...g, den, dangKy: g.den, tre, ...(som ? { batDau: som.luc } : {}) };
  }
  // Quãng đã bắt đầu mà biến khỏi lịch (nghỉ sớm từ giờ đầu quãng): cũng là nghỉ sớm, để ghi đúng lý do trả về.
  const con = new Set([...truc.ds, ...truc.sap].map((g) => `${g.id}|${g.tu}`));
  for (const [k, r] of Object.entries(S.vao)) if (!con.has(k) && r.tu <= now && now < r.den && r.catDen == null) { r.catDen = r.tu; r.nghi = true; }
  // 20/12 BÍ THƯ (thay sổ vi phạm của bot): hết mỗi quãng ca ghi MỘT dòng nhật ký ngày, chỉ số phút thô, không tính WU.
  for (const [k, r] of Object.entries(S.vao)) {
    if (r.ghiSo) continue;
    const nghi = r.catDen != null && r.nghi, keo = nghi ? 0 : r.tre || 0, het = (r.catDen ?? r.denMoi ?? r.den) + keo * PHUT;
    if (now < het) continue;
    r.ghiSo = true;
    nhatKy({ viec: "hết quãng ca", gv: k.split("|")[0], ten: r.ten || null, ca: `${gioPhut(r.tu)}–${gioPhut(r.denMoi ?? r.den)}`,
      vao: r.vao ? gioPhut(r.vao) : null, phutVaoTre: r.vao ? Math.max(0, Math.round((r.vao - r.tu) / PHUT)) : null,
      phutKeoDai: keo, luatLuotDau: !!r.luotDau, vaoSom: !!r.som, nghiSom: !!nghi });
  }
  for (const [k, r] of Object.entries(S.vao)) if (now - r.den > NGAY) delete S.vao[k];
  return ra;
}

/** AI đọc các ca đang chờ có tin mới (học viên đã im 2 phút). Chạy nền, không giữ vòng cập nhật. */
/** 15/12 14:40 (BÍ THƯ, sau lỗi 429): đọc từng ca một, tối đa 3 lượt mỗi 60 giây (NHIP = mốc các lượt đã gọi). Trần $5/ngày vẫn giữ. */
const NHIP = [];
async function docAI(S, d, ns, che) {
  const now = Date.now(), dem = doc(F_DEM, {}), hn = new Date(now + 7 * GIO).toISOString().slice(0, 10);
  // Log mỗi ngày: số lượt đọc và tiền đã chi (tiền cũng đã cộng vào sổ chi chung chi-tieu-ai.json qua goiAI).
  if (S.ai.ngay && S.ai.ngay !== hn) { d.log?.(`checklist AI ngày ${S.ai.ngay}: ${S.ai.luot || 0} lượt đọc, $${(S.ai.usd || 0).toFixed(2)}`); Object.assign(S.ai, { ngay: hn, usd: 0, luot: 0, tran: false }); luu(); }
  const cho = Object.values(S.viec).filter((v) => ["doc", "cho", "giu"].includes(v.tt) && v.khoa && !(v.baoLuu && v.loai === "bao-luu") && v.ai?.khoa !== v.khoa && (v.aiHong || 0) < 3
    && now - Number(v.khoa.split("|")[2] || 0) >= K.YEN);
  // 15/12 BÍ THƯ: Đồng hành trước, rồi ca chưa vào hàng (tin chữ, chỉ AI giao được), rồi tin mới nhất trước (dấu hiệu gấp thường ở tin mới).
  const cuoi = (v) => Number(v.khoa.split("|")[2] || 0);
  const tat = cho.sort((a, b) => !!b.dongHanh - !!a.dongHanh || (b.tt === "doc") - (a.tt === "doc") || cuoi(b) - cuoi(a));
  const hang = tat.slice(0, conLuot(NHIP)).map((v) => ({ conv: v.conv, ten: v.ten, tu: v.tu, khoa: v.khoa, coClip: !!v.clip }));
  if (!hang.length) return;
  const sales = (nguoi) => !!laAi(nguoi, ns, "sales");
  const r = await docCa({ hang, layTin: d.doanChat, goiAI: d.goiAI, sales, so: S.ai, nhip: NHIP, tranUsd: che.aiTran ?? 5, hanChot: 75e3, song: 1 });
  if (r.chan) {
    S.ai.chan = r.chan;
    d.log?.(`checklist AI: bên trung gian AI báo vượt giới hạn (429), dừng AI checklist tới ${new Date(r.chan + 7 * GIO).toISOString().slice(0, 16).replace("T", " ")}, ca xếp theo cách cũ`);
  }
  for (const c of hang) {
    const v = S.viec[c.conv], k = r.kq[c.conv];
    if (!v || v.khoa !== c.khoa) continue; // có tin mới trong lúc đọc: lượt sau đọc lại
    if (!k) { v.aiHong = (v.aiHong || 0) + (r.con || r.chan ? 0 : 1); continue; }
    v.aiHong = 0;
    if (k.bo) {
      v.ai = { khoa: c.khoa, bo: k.bo };
      if (v.tt === "doc" || (v.tt === "cho" && !v.tay)) { ls(v, "Máy", "AI: không giao GV", k.bo); Object.assign(v, { tt: "khong", khong: { ai: "Máy", luc: Number(c.khoa.split("|")[2]) || now, ghi: "AI: " + k.bo } }); }
      continue;
    }
    // 19/12 BÍ THƯ: hoàn tiền, nghỉ học hẳn ⇒ AI gắn nhãn "QL": không giao GV, chuyển thẳng Quản lý giữ (như câu hỏi chưa đáp).
    if (k.cac.includes("ql")) {
      const con = k.cac.filter((x) => x !== "ql");
      v.ai = { khoa: c.khoa, cac: k.cac, gap: k.gap, lydo: k.lydo };
      if (v.loai !== "check") { v.cac = con.length ? con : ["giai-dap"]; v.loai = v.cac[0]; }
      if (!ketThuc(v) && v.tt !== "ql") {
        ls(v, "Máy", "AI: nhãn QL, chuyển Quản lý", k.lydo);
        Object.assign(v, { tt: "ql", nhanQL: true, chuyen: { ai: "Máy (AI)", id: v.giu?.id || null, luc: now, ghi: `Nhãn QL: ${k.lydo || "hoàn tiền hoặc nghỉ học"}` } });
        delete v.giu; delete v.hoTro;
      }
      continue;
    }
    v.ai = { khoa: c.khoa, cac: k.cac, gap: k.gap, lydo: k.lydo };
    if (v.loai !== "check") { v.cac = k.cac; v.loai = k.cac[0]; }
    if (k.gap && !v.gap) { v.gap = true; ls(v, "Máy", "AI: gấp", k.lydo); }
    if (v.tt === "doc") v.tt = "cho";
  }
  if (r.loi && !r.chan) d.log?.("checklist AI: " + r.loi);
  if (!S.ai.tran && (S.ai.usd || 0) >= (che.aiTran ?? 5)) { S.ai.tran = true; d.log?.(`checklist AI: chạm trần $${che.aiTran ?? 5} hôm nay (${S.ai.luot} lượt), ca chưa đọc xếp như cũ`); }
  luu();
  if (Object.keys(r.kq).length || r.chan) await capNhat(d, true); // có ca mới đọc xong (hay vừa bị chặn): giao luôn
}

// ---------------------------------------------------------------- 19/12 Q12: báo web "Bài đã trả về" (thầy: "bot sẽ khai tử")
// Web Đăng ký ca chỉ hiện (Độ phủ, Đổi giờ, trang GV), không giao. Gửi lại cùng `ma` thì web cập nhật dòng cũ (thêm người nhận lại).
const TRA_VE_GIU = 2 * NGAY, TRA_VE_NGHI = 5 * PHUT;
const isoMui = (ms) => isoVN(ms) + "+07:00"; // web lưu giờ Việt Nam
/** Ca của GV ngắn lại so với lúc máy thấy lần đầu (đổi giờ, nghỉ sớm Quản lý đã duyệt): còn một quãng đã đăng ký chưa tới giờ hết. */
function caNgan(S, id, now) {
  const r = Object.entries(S.vao).find(([k, x]) => k.startsWith(id + "|") && x.tu <= now && now < x.den)?.[1];
  return !r ? "hết ca" : r.nghi ? "ca ngắn lại: nghỉ sớm" : "ca ngắn lại: đổi giờ";
}
/** Mã một lần trả, dưới 80 ký tự (web cắt ở 80: hai mã trùng 80 ký tự đầu sẽ đè nhau). */
export function maTraVe(conv, id, now) {
  const ma = `cl|${conv}|${id}|${now}`;
  return ma.length <= 80 ? ma : `cl|${createHash("sha1").update(conv).digest("hex").slice(0, 24)}|${id}|${now}`.slice(0, 80);
}
/** Ghi một lần trả việc (gọi TRƯỚC khi bỏ v.giu). giaoLai: người nhận ngay (GV hỗ trợ, "Quản lý"); không có thì chờ lần giao sau. */
function ghiTraVe(S, v, now, giaoLai = null) {
  const g = v.giu;
  const dong = { ma: maTraVe(v.conv, g.id, now), gv: g.id, hv: v.ten || "", cid: v.conv, page: v.trang || "LON",
    lyDo: caNgan(S, g.id, now), giaoLuc: isoMui(g.luc), traLuc: isoMui(now) };
  v.traVe = { dong, luc: now, ...(giaoLai ? { xong: true } : {}) };
  S.guiTraVe.push(giaoLai ? { ...dong, giaoLai, giaoLaiLuc: isoMui(now) } : dong);
}
/** Việc đã trả mà vừa có người nhận lại (giao thường, Quản lý trả lại, chuyển Quản lý): báo web người nhận.
 *  Có người trả lời học viên trước khi giao lại (BÍ THƯ 19/12): giaoLai = tên người trả lời, không nhận ra thì "không rõ"; lúc trả lời. */
function giaoLaiTraVe(S) {
  for (const v of Object.values(S.viec)) {
    const t = v.traVe;
    if (!t || t.xong) continue;
    if (v.tt === "giu" && v.giu.luc >= t.luc) S.guiTraVe.push({ ...t.dong, giaoLai: v.giu.ten, giaoLaiLuc: isoMui(v.giu.luc) });
    else if (v.tt === "ql") S.guiTraVe.push({ ...t.dong, giaoLai: "Quản lý", giaoLaiLuc: isoMui(Date.now()) });
    // BÍ THƯ 19/12: chỉ ghi tên khi máy nhận ra người trả lời trong danh sách nhân sự (laAi); không nhận ra thì "không rõ", không đoán.
    else if (v.tt === "xong" && v.xong) S.guiTraVe.push({ ...t.dong, giaoLai: v.xong.id ? v.xong.ten : "không rõ", giaoLaiLuc: isoMui(v.xong.luc || Date.now()) });
    else if (!ketThuc(v)) continue;
    t.xong = true;
  }
}
/** Gửi hàng chờ lên web, tối đa 200 dòng một lần. Web chưa có cửa (404) hay tắt: giữ, 5 phút sau thử lại; quá 2 ngày thì bỏ. */
/** Uỷ ban lượt 37: dòng "trả về" và dòng "giao lại" cùng mã nằm chung một lần gửi thì web trả 500 và cả hàng chờ kẹt.
 *  Gộp mọi dòng cùng mã thành một (giữ chỗ dòng đầu, dòng sau ghi đè: có giaoLai thì lấy giaoLai). Hàng chờ cũ trên đĩa cũng được gộp. */
export function gopTraVe(ds) {
  const theoMa = new Map();
  for (const x of ds) theoMa.set(x.ma, theoMa.has(x.ma) ? { ...theoMa.get(x.ma), ...x } : x);
  return [...theoMa.values()];
}
/** Gửi một lô. Web lỗi kiểu có thể do dòng (r.dong) thì chia đôi lô tìm dòng hỏng, các dòng khác vẫn đi.
 *  Lỗi cả cửa (web tắt, 404, khoá) thì dừng ngay, giữ nguyên. Uỷ ban lượt 37 lần 2: chưa dòng nào qua mà đã hỏng quá
 *  (số tầng chia + 2) lần liền thì coi là web hỏng mọi dòng (cơ sở dữ liệu tắt…): dừng, giữ nguyên, không gọi thêm.
 *  Trả { ok: [dòng đã nhận], hong: [[dòng, lỗi]], loiWeb, khongRo }. */
async function guiLo(d, lo, ctx = { qua: 0, hong: 0, tran: Math.ceil(Math.log2(lo.length || 1)) + 2 }) {
  const r = await d.traVe(lo.map(({ hong, ...x }) => x)).catch((e) => ({ loi: String(e?.message || e) }));
  if (r?.ok) { ctx.qua += lo.length; return { ok: lo, hong: [], khongRo: r.khongRo || [] }; }
  const loi = String(r?.loi || "chưa rõ").slice(0, 80);
  if (!r?.dong || (!ctx.qua && ++ctx.hong > ctx.tran)) return { ok: [], hong: [], loiWeb: loi, khongRo: [] };
  if (lo.length === 1) return { ok: [], hong: [[lo[0], loi]], khongRo: [] };
  const a = await guiLo(d, lo.slice(0, lo.length >> 1), ctx);
  if (a.loiWeb) return a;
  const b = await guiLo(d, lo.slice(lo.length >> 1), ctx);
  return { ok: [...a.ok, ...b.ok], hong: [...a.hong, ...b.hong], loiWeb: b.loiWeb, khongRo: [...a.khongRo, ...b.khongRo] };
}
async function guiTraVe(S, d) {
  const now = Date.now();
  const truoc = S.guiTraVe.length;
  S.guiTraVe = gopTraVe(S.guiTraVe.filter((x) => now - Date.parse(x.traLuc) < TRA_VE_GIU));
  if (!S.guiTraVe.length || !d.traVe || now < (S.traVeNghi || 0)) { if (S.guiTraVe.length !== truoc) luu(); return; }
  const lo = S.guiTraVe.slice(0, 200);
  const kq = await guiLo(d, lo);
  // Uỷ ban lượt 37 lần 2: chỉ bỏ dòng hỏng khi CÙNG lượt có dòng khác qua được. Không dòng nào qua = lỗi cả cửa: giữ cả hàng.
  const bo = new Set(kq.ok);
  if (kq.ok.length) for (const [x, loi] of kq.hong) { bo.add(x); d.log?.(`checklist trả về: web không nhận dòng ${x.ma} (${loi}), bỏ dòng này; ${kq.ok.length} dòng khác đã tới web`); }
  S.guiTraVe = S.guiTraVe.filter((x) => !bo.has(x));
  if (kq.khongRo.length) d.log?.(`checklist trả về: web không biết GV ở ${kq.khongRo.length} dòng`);
  const loi = kq.loiWeb || (kq.hong.length && !kq.ok.length ? kq.hong[0][1] : null);
  if (!loi) { delete S.traVeNghi; delete S.traVeLoi; }
  else {
    S.traVeNghi = now + TRA_VE_NGHI;
    if (S.traVeLoi !== loi) d.log?.(`checklist trả về: chưa báo được web (${loi}), giữ ${S.guiTraVe.length} dòng, thử lại sau`);
    S.traVeLoi = loi;
  }
  luu();
}

/** 19/12 BÍ THƯ: Page lớn lấy HỒ SƠ làm chuẩn (cách giao không đổi). Ca đang chờ trả lời mà tag HỌC VIÊN (bộ quét nhắc trả bài ghi
 *  ở bo-dem.json, ô tagHV) lệch với hồ sơ thì liệt kê cho Quản lý xem: có tag mà không có khoá đang chạy (Checklist không giao),
 *  hoặc có khoá đang chạy mà chưa có tag (Checklist vẫn giao). Học viên đang bảo lưu không tính là lệch. Danh sách tag cũ quá 2 ngày thì thôi. */
export const TAG_CU = 2 * NGAY;
function lechTag(dem, HV, BL, now, laLon = () => true) {
  const t = dem.tagHV, luc = Number(t?.luc) || null;
  if (!Array.isArray(t?.ds) || !luc || now - luc > TAG_CU) return { ds: [], luc, cu: !!luc };
  const tag = new Set(t.ds), ds = [];
  for (const conv of new Set([...tag, ...Object.keys(HV)])) {
    if (BL[conv] || !CONV.test(conv) || !laLon(conv)) continue;
    const coTag = tag.has(conv), coHoSo = !!HV[conv]?.ma;
    if (coTag === coHoSo) continue;
    const o = dem.hoi?.[conv], c = dangCho(o?.ev); if (!c.tu || now - c.tu > K.QUA_LAU) continue;
    ds.push({ conv, ten: o.ten || HV[conv]?.ma || "Học viên", ma: HV[conv]?.ma || null, tu: c.tu, kieu: coTag ? "tag" : "hoso" });
  }
  return { ds: ds.sort((a, b) => a.tu - b.tu), luc };
}

const traLai = (v) => { v.nguoiCu = v.nguoiCu || v.giu?.id || null; v.tt = "cho"; delete v.giu; delete v.hoTro; };
// 18/12 tối (thầy thử Đức Hiếu không thấy tab): hỏi "ai đang giữ gì" lục cả sổ mỗi lần, lặp trong nhiều vòng lồng nhau ⇒
// một lượt xem của GV đang trong ca tốn ~1 giây, máy chủ đứng từng quãng. Trong đoạn CHỈ ĐỌC (docMotLan) bảng dựng một lần.
let bangGiu = null;
const dangGiu = (S, id) => bangGiu ? (bangGiu.get(id) || []).slice() : Object.values(S.viec).filter((v) => v.tt === "giu" && v.giu.id === id);
/** Chạy fn với bảng "ai giữ gì" dựng sẵn. CHỈ dùng cho đoạn không giao, không trả việc (sổ không đổi người giữ trong lúc chạy). */
function docMotLan(S, fn) {
  if (bangGiu) return fn();
  bangGiu = new Map();
  for (const v of Object.values(S.viec)) if (v.tt === "giu") (bangGiu.get(v.giu.id) || bangGiu.set(v.giu.id, []).get(v.giu.id)).push(v);
  try { return fn(); } finally { bangGiu = null; }
}
/** WU một người đang giữ cùng lúc [thầy 15/12]. bo = hội thoại đang xét, không tính chính nó. */
const daGiao = (S, id, bo = null) => Math.round(dangGiu(S, id).filter((v) => v.conv !== bo).reduce((s, v) => s + K.wu(v), 0) * 10) / 10;
const choGiao = (S) => Object.values(S.viec).filter((v) => v.tt === "cho");
/** Việc chờ được giao ngay: đã qua lưới đỡ hoàn tiền, nghỉ học (hoặc AI đã đọc). */
const choGiaoDuoc = (S) => choGiao(S).filter((v) => !chuaSoat(v));

/** Mức mỗi GV giữ cùng lúc, co giãn theo lưu lượng (khung). */
function muc(S, gvs) {
  const can = Object.values(S.viec).filter((v) => v.tt === "cho" || v.tt === "giu").reduce((s, v) => s + K.wu(v), 0);
  return K.mucGiao(can, Object.keys(gvs).length);
}
function ungVien(v, gvs, now, S, m) {
  const coCheck = Object.values(gvs).some((g) => g.check);
  const ds = Object.values(gvs).map((g) => ({ ...g, check: coCheck ? g.check : g.quyenCheck, daGiao: daGiao(S, g.id, v.conv), suc: K.sucChua(g, now, m, daGiao(S, g.id, v.conv)) }));
  let hop = ds.filter((g) => K.duocNhan(v, g, gvs));
  if (!hop.length && v.tranh) hop = ds.filter((g) => K.duocNhan({ ...v, tranh: [] }, g, gvs)); // chỉ còn đúng người vừa để quá hạn
  return hop;
}
/** chiTay: Quản lý đang tạm dừng giao ⇒ chỉ giao ca gửi tay (v.tay), không bắt ca khác nhường chỗ. */
function giao(S, gvs, now, chiTay = false) {
  const m = muc(S, gvs), vua = (g, v) => g.suc + 0.01 >= K.wu(v);
  const cho = () => choGiaoDuoc(S).filter((v) => !chiTay || !!v.tay);
  const giaoCho = (v, g, viec = "giao") => {
    // 19/12 BÍ THƯ: hạn luôn đủ 30 phút từ lúc giao, kể cả khi lấn qua giờ hết ca (bot cũng vậy); hết ca thì giữ tới hạn rồi mới trả.
    v.tt = "giu"; v.giu = { id: g.id, ten: g.ten, luc: now, han: now + K.HAN };
    const r = S.vao[`${g.id}|${g.tu}`]; if (r && now - g.tu < K.CUA_SO && !r.dau.includes(v.conv)) r.dau.push(v.conv); // lượt đầu ca
    if (v.chuyenTu) {
      const x = S.chuyenDi.findLast((y) => y.conv === v.conv && y.id === v.chuyenTu.id && !y.den);
      if (x && g.id === x.id) S.chuyenDi.splice(S.chuyenDi.indexOf(x), 1); // về lại đúng người cũ: không phải "đã chuyển cho" chính mình
      else if (x) Object.assign(x, { den: g.ten, denId: g.id, denLuc: now });
      delete v.chuyenTu;
    }
    ls(v, "Máy", viec, g.ten);
  };
  // Mỗi vòng, người được giao ít nhất chọn việc đầu hàng của mình. Giao xong là ra khỏi hàng chờ nên không ai lấy trùng.
  const chia = (loc) => {
    for (let con = true; con; ) {
      con = false;
      for (const g of docMotLan(S, () => Object.values(gvs).sort((a, b) => daGiao(S, a.id) - daGiao(S, b.id) || (a.id < b.id ? -1 : 1)))) {
        // chọn việc và người: chỉ đọc; giao (ghi sổ) ở ngoài docMotLan
        const [v, trong] = docMotLan(S, () => {
          const v = cho().filter((x) => { if (!loc(x)) return false; const me = ungVien(x, gvs, now, S, m).find((y) => y.id === g.id); return me && vua(me, x); }).sort((a, b) => K.soSanh(a, b, g, now))[0];
          return [v, v ? ungVien(v, gvs, now, S, m).filter((x) => vua(x, v)) : null];
        });
        if (!v) continue;
        giaoCho(v, K.chonNguoi(v, trong)); con = true;
      }
    }
  };
  // 0) 20/12 BÍ THƯ (thay bot): ca chưa ai giữ mà GV đang trực vừa mở hội thoại trong 10 phút ⇒ giao thẳng người mở GẦN NHẤT,
  //    kể cả khi người đó đã kín khẩu phần (người đang nhìn ca; tránh hai người cùng làm một ca). Không giao khi người đó
  //    còn dưới 5 phút cuối ca, hay chính người đó vừa để ca này quá hạn. BÍ THƯ 20/12: chỉ được vượt trần 5 WU tối đa 1 việc;
  //    đang giữ quá trần rồi thì không ưu tiên nữa, giao bình thường (không ai mở dồn nhiều hội thoại để gom ca).
  for (const [c, ds] of Object.entries(S.moGan)) { const con = ds.filter((x) => now - x.luc < K.MO_GAN); if (con.length) S.moGan[c] = con; else delete S.moGan[c]; }
  for (const v of cho()) {
    const ds = (S.moGan[v.conv] || []).filter((x) => gvs[x.id]).sort((a, b) => b.luc - a.luc); if (!ds.length) continue;
    const hop = ungVien(v, gvs, now, S, m).filter((g) => !(v.tranh || []).includes(g.id) && K.sucChua(g, now, K.TRAN, 0) > 0 && daGiao(S, g.id, v.conv) <= K.TRAN + 0.01);
    const g = ds.map((x) => hop.find((y) => y.id === x.id)).find(Boolean);
    if (g) giaoCho(v, g, "giao (vừa mở hội thoại)");
  }
  const bac = (v) => K.nhom(v, gvs[v.phuTrach] || null, now).so;
  // 1) Đồng hành và học viên của GV phụ trách đang trực: đứng trên ca gấp (thầy 15/12).
  chia((v) => bac(v) <= 1);
  // 2) Yêu cầu từ Sales / CSKH (Phản hồi gấp, Check trình độ) và ca gấp: khi GV trong ca đã kín thì trả ca CHƯA MỞ đứng sau nó để lấy chỗ;
  //    nếu mọi ca đang giữ đều đã mở thì yêu cầu gửi tay (v.tay) VẪN BẮT BUỘC CHEN NGANG giao thẳng cho GV phù hợp trong ca (thầy 16/12).
  for (const v of cho().filter((x) => (x.gap || x.loai === "check" || x.tay) && bac(x) <= 3).sort((a, b) => K.soSanh(a, b, null, now))) {
    const hop = ungVien(v, gvs, now, S, m).filter((g) => K.sucChua(g, now, K.TRAN, 0) > 0); if (!hop.length) continue;
    const coCho = hop.filter((g) => vua(g, v)), g = K.chonNguoi(v, coCho.length ? coCho : hop);
    const bacV = K.nhom(v, g, now).so;
    const con = () => K.sucChua(g, now, m, daGiao(S, g.id, v.conv));
    while (!chiTay && con() + 0.01 < K.wu(v)) { // tạm dừng: ca nhường ra không ai nhận, nên ca gửi tay chen ngang thẳng
      const bo = dangGiu(S, g.id).filter((x) => K.nhom(x, g, now).so > bacV && !x.giu.mo && !x.giu.hoi).sort((a, b) => K.soSanh(b, a, g, now))[0]; if (!bo) break;
      ls(bo, "Máy", "nhường chỗ ca gấp", g.ten); traLai(bo);
    }
    if (con() + 0.01 >= K.wu(v) || v.tay || v.traLoi?.kieu === "tra") giaoCho(v, g);
  }
  // 3) Còn lại theo thứ tự của khung.
  chia(() => true);
}
/** Phần "Kế tiếp": chia thử hàng chờ cho mọi người đang trực, mỗi việc chỉ hiện ở một người. Chỉ để xem trước. */
export function keTiep(S, gvs, now, moi = 3) {
  return docMotLan(S, () => keTiepTho(S, gvs, now, moi));
}
function keTiepTho(S, gvs, now, moi) {
  const ra = Object.fromEntries(Object.keys(gvs).map((id) => [id, []])), con = choGiao(S), m = K.TRAN;
  for (let i = 0; i < moi; i++) for (const g of Object.values(gvs).sort((a, b) => a.id.localeCompare(b.id))) {
    const v = con.filter((x) => ungVien(x, gvs, now, S, m).some((y) => y.id === g.id)).sort((a, b) => K.soSanh(a, b, g, now))[0]; if (!v) continue;
    ra[g.id].push(v); con.splice(con.indexOf(v), 1);
  }
  return ra;
}

// ---------------------------------------------------------------- cho màn hình
// 20/12 BÍ THƯ (luật thầy 12/12): thẻ việc học viên đang bảo lưu gửi bài gợi ĐÚNG MỘT hướng theo số ngày từ ngày bắt đầu bảo lưu tới ngày gửi clip. Câu ngắn.
export const BAO_LUU_GHI = { huy: "Bảo lưu chưa đủ 7 ngày: hỏi khách có muốn huỷ bảo lưu không", cat: "Bảo lưu đủ 7 ngày: đề nghị cắt ngắn, kết thúc hôm nay", dang: "Đang bảo lưu", truoc: "Bài gửi trước ngày bảo lưu" };
/** "huy" | "cat" khi học viên đang bảo lưu gửi bài, null với mọi việc khác. */
const huongBL = (v) => (v.baoLuu && v.loai === "bao-luu" && v.blClip != null && v.blTu != null ? (v.blClip - v.blTu < 7 ? "huy" : "cat") : null);
const ghiBL = (v) => (huongBL(v) ? BAO_LUU_GHI[huongBL(v)] : v.baoLuu ? BAO_LUU_GHI.dang : v.truocBL ? BAO_LUU_GHI.truoc : "");
const tenLoai = (v) => (v.cac?.length > 1 ? v.cac : [v.loai]).map((x) => K.LOAI[x]?.ten || x).join(" + ");
const trangVa = (x) => ({ trang: x.trang || "LON", link: NGUON_TRANG.duongMo(x.conv) });
const gon = (v, gv, now) => ({ conv: v.conv, ...trangVa(v), ten: v.ten, ma: v.ma || null, loai: tenLoai(v), nhom: K.nhom(v, gv, now).ma, tu: v.tu, han: v.giu?.han || null, hoi: !!v.giu?.hoi,
  ghi: v.tay ? `${v.tay.ai} yêu cầu lúc ${gioPhut(v.tay.luc)}${v.tay.ghi ? ": " + v.tay.ghi : ""}` : ghiBL(v), baoLuu: huongBL(v), hen: v.hen?.luc || null, nho: nhoCua(v), qua: !!v.giu?.qua,
  traLoi: v.traLoi ? { ai: v.traLoi.ai, vai: v.traLoi.vai, luc: v.traLoi.luc, ghi: v.traLoi.ghi || "", kieu: v.traLoi.kieu, hoi: v.traLoi.hoi || "" } : null,
  lydo: v.ai?.lydo || "", moiDong: v.dong != null && now - v.dong <= K.MOI_DONG });
const gioPhut = (ms) => new Date(ms + 7 * GIO).toISOString().slice(11, 16);
/** 15/12 thầy: "có lưu lại ai gửi request ko?" ⇒ ai nhờ, lúc nào, nhờ gì. */
const nhoCua = (v) => (v.tay ? { ai: v.tay.ai, vai: v.tay.vai || null, luc: v.tay.luc, viec: v.tay.viec || (v.loai === "check" ? "check" : "gap"), ghi: v.tay.ghi || "" } : null);
const duocRut = (v, ai) => !!v?.tay && !ketThuc(v) && (ai.vai === "ql" || (v.tay.id ? v.tay.id === ai.id : v.tay.ai === ai.ten));
/** Ca chưa ai giữ thì vì sao (thầy 15/12 & 16/12: ngôn ngữ chuyên nghiệp, không từ lóng "khẩu phần", không "máy"). */
function lyDoCho(S, v, now) {
  if (v.tt === "doc") return "Đang phân loại nội dung hội thoại";
  if (v.tt === "ql") return "Đang chờ Quản lý xem xét";
  if (v.tt === "sales") return "GV chuyển lại Sales";
  if (v.tt !== "cho") return null;
  if (cheDo().dung && !v.tay) return "Quản lý đang tạm dừng phân công";
  if (hong) return "Chưa cập nhật được tin mới trên Pancake";
  const gvs = dangTruc(S, now);
  if (!Object.keys(gvs).length) return truc.loi ? "Chưa tải được lịch trực" : "Chưa có GV trong ca";
  const ds = ungVien(v, gvs, now, S, muc(S, gvs));
  if (!ds.length) return v.loai === "check" ? "Trong ca chưa có GV thẩm quyền check trình độ" : "Trong ca chưa có GV phù hợp nhận yêu cầu này";
  if (ds.every((g) => K.sucChua(g, now, K.TRAN, 0) <= 0)) return "GV trong ca sắp hết giờ làm";
  if (!ds.some((g) => g.suc + 0.01 >= K.wu(v))) return "GV trong ca đã đủ số học viên đang xử lý";
  return "Đang phân công cho GV trong ca";
}
/** 15/12 21:55 & 16/12 thầy: luôn bắt GV phù hợp gần nhất và mốc dự kiến xong (cả khi trống ca hoặc chưa có GV đủ thẩm quyền trong ca).
 *  ⇒ { ai, luc, xong, kieu: "vao" | "ranh" | "ngay" } hay null. */
function choAi(S, v, now) {
  // BÍ THƯ 17/12: Quản lý đang tạm dừng phân công thì không ai được giao, nên không ghi "dự kiến giao cho X" (như trước 17/12).
  // 24/12: trừ ca gửi tay (vẫn giao khi tạm dừng), nên ca gửi tay vẫn có dự kiến.
  if (v.tt !== "cho" || (cheDo().dung && !v.tay)) return null;
  const gvs = dangTruc(S, now), ds = Object.keys(gvs).length ? ungVien(v, gvs, now, S, muc(S, gvs)).filter((g) => K.sucChua(g, now, K.TRAN, 0) > 0) : [];
  if (ds.length) {
    const coCho = ds.filter((g) => g.suc + 0.01 >= K.wu(v));
    if (coCho.length) {
      const g = K.chonNguoi(v, coCho);
      return { ai: g.ten, luc: now, xong: Math.min(now + K.HAN, g.den), kieu: "ngay" };
    }
    const ranh = ds.map((g) => ({ g, luc: Math.min(...dangGiu(S, g.id).map((x) => x.giu.han).filter(Boolean)) })).filter((x) => Number.isFinite(x.luc)).sort((a, c) => a.luc - c.luc)[0];
    return ranh ? { ai: ranh.g.ten, luc: ranh.luc, xong: Math.min(ranh.luc + K.HAN, ranh.g.den), kieu: "ranh" } : null;
  }
  const quyen = new Set([...truc.ds, ...truc.sap, ...(truc.ke || [])].filter((g) => g.check || g.quyenCheck).map((g) => g.id));
  const tatCaSap = [...truc.ds, ...truc.sap, ...(truc.ke || [])].filter((g) => g.tu > now);
  const hop = v.loai === "check" ? tatCaSap.filter((g) => g.check || g.quyenCheck || quyen.has(g.id)) : tatCaSap;
  const sau = hop.sort((a, c) => a.tu - c.tu || String(a.id || "").localeCompare(String(c.id || "")))[0];
  return sau ? { ai: sau.ten, luc: sau.tu, xong: Math.min(sau.tu + K.HAN, sau.den || sau.tu + K.HAN), kieu: "vao" } : null;
}
const gonChuyen = (v) => ({ conv: v.conv, ...trangVa(v), ten: v.ten, ma: v.ma || null, loai: tenLoai(v), tu: v.tu, kieu: v.tt === "giu" ? "hoi" : v.chuyen?.sai ? "sai" : v.tt,
  gui: v.chuyen?.sai ? { ai: v.chuyen.gui, luc: v.chuyen.guiLuc, viec: v.chuyen.viec } : null, ai: (v.giu?.hoi || v.chuyen).ai, luc: (v.giu?.hoi || v.chuyen).luc, ghi: (v.giu?.hoi || v.chuyen).ghi });
/** 16/12 thầy: danh sách yêu cầu gửi GV (Sales: Check trình độ + Phản hồi gấp; CSKH: Phản hồi gấp), kèm dấu tick khi xong. */
function dsYeuCauSales(S, ai, now, locVai = "sales") {
  const ra = [];
  for (const v of Object.values(S.viec)) {
    const het = ketThuc(v), nho = het ? v.daNho || null : nhoCua(v);
    if (!nho) continue;
    // locVai "tat" (Quản lý): nhận cả hai loại, khung Xem như Sales / CSKH tự lọc (SỞ Y TẾ 17/12, bài học 3).
    if (locVai !== "tat" && (locVai === "cskh" ? nho.vai !== "cskh" : nho.vai === "cskh")) continue;
    const xong = v.tt === "xong" ? { ten: v.xong?.ten || null, luc: v.xong?.luc, kieu: "xong" }
      : v.tt === "khong" ? { ten: v.khong?.ai || null, luc: v.khong?.luc, ghi: v.khong?.ghi || "", kieu: v.khong?.kieu || "khong" } : null;
    // 16/12 22:41 thầy: biến mất theo ngày vận hành (03:00 sáng), trừ các case tồn chưa được xử lý xong (!xong) thì giữ xuyên ngày.
    if (xong && ngayVN(xong.luc || 0) !== ngayVN(now)) continue;
    const cac = het ? v.daCacNho : v.cacNho;
    const cacViec = [v.loai === "check" || cac?.check || nho.viec === "check" ? "check" : null, cac?.gap || nho.viec === "gap" ? "gap" : null].filter(Boolean);
    const ten = (v.ten && v.ten !== "Học viên" ? v.ten : tenTuNguon(v.conv, v)) || "Học viên";
    ra.push({ conv: v.conv, ...trangVa(v), ten, ma: v.ma || null, tt: v.tt, loai: v.loai, viec: nho.viec, cacViec: cacViec.length ? cacViec : [nho.viec],
      nho, coRut: duocRut(v, ai), tenGv: v.giu?.ten || null, han: v.giu?.han || null, qua: !!v.giu?.qua,
      ly: v.chuyen?.sai ? null : lyDoCho(S, v, now), cho: choAi(S, v, now),
      sai: v.tt === "ql" && v.chuyen?.sai ? { ai: v.chuyen.ai, luc: v.chuyen.luc, ghi: v.chuyen.ghi || "" } : null,
      bao: v.daBao || null,
      giuLai: !het && v.traLoi?.kieu === "giu" ? { ai: v.traLoi.ai, luc: v.traLoi.luc, ghi: v.traLoi.ghi || "" } : null,
      xong });
  }
  return ra.sort((a, b) => Boolean(a.xong) - Boolean(b.xong) || (a.xong ? (b.xong.luc || 0) - (a.xong.luc || 0) : Boolean(b.sai) - Boolean(a.sai) || (b.tt === "sales") - (a.tt === "sales") || a.nho.luc - b.nho.luc));
}
const NHOM_SALES = { sach: "Sách / Ship", khoa: "Khoá học / Gia hạn", ck: "Check CK", gap: "Gấp / Khác" };
const duocRutSales = (r, ai) => !!r && !r.xong && (ai.vai === "ql" || (r.id ? r.id === ai.id : r.ai === ai.ten));
function tenTuNguon(conv, v) {
  const tuV = v?.ten && v.ten !== "Học viên" ? v.ten : "";
  if (tuV) return tuV;
  const tuDem = chuoi(doc(F_DEM, {}).hoi?.[conv]?.ten, 80);
  if (tuDem && tuDem !== "Học viên") return tuDem;
  const noi = doc(F_NOI, {}), the = doc(F_THE, {}).the || {};
  for (const [ma, x] of Object.entries(noi)) {
    if (x?.conv === conv && the[ma]?.ten) return chuoi(the[ma].ten, 80);
  }
  return "";
}
const gonGuiSales = (r, ai, S) => ({
  conv: r.conv, ...trangVa(r), ten: (r.ten && r.ten !== "Học viên" ? r.ten : tenTuNguon(r.conv, S?.viec?.[r.conv])) || "Học viên", ma: r.ma || null, nhom: r.nhom, nhanNhom: NHOM_SALES[r.nhom] || NHOM_SALES.gap,
  ghi: r.ghi || "", ai: r.ai, gvId: r.id || null, luc: r.luc, chuyenHan: !!r.chuyenHan, coRut: duocRutSales(r, ai), xong: r.xong || null,
});
/** 17/12 thầy: danh sách yêu cầu từ GV gửi sang Sales (tự dọn mục Đã xong qua 03:00 sáng, giữ ca tồn chưa xử lý xuyên ngày). */
function dsGuiSales(S, ai, now) {
  const ra = [];
  for (const r of Object.values(S.guiSales || {})) {
    if (r.xong && ngayVN(r.xong.luc || 0) !== ngayVN(now)) continue;
    ra.push(gonGuiSales(r, ai, S));
  }
  return ra.sort((a, b) => Boolean(a.xong) - Boolean(b.xong) || (a.xong ? (b.xong.luc || 0) - (a.xong.luc || 0) : (b.nhom === "gap") - (a.nhom === "gap") || a.luc - b.luc));
}
/** 17/12 thầy: danh sách "Đang theo dõi" cá nhân của từng Sales (chủ động đánh dấu khách muốn đeo đuổi, ghi chú ngắn, Gỡ hẳn hoặc đánh dấu Đã xong lưu trữ ở dưới). */
const gonTheoDoi = (r, S) => ({
  conv: r.conv, ...trangVa(r),
  ten: (r.ten && r.ten !== "Học viên" ? r.ten : tenTuNguon(r.conv, S?.viec?.[r.conv])) || "Học viên",
  ghi: r.ghi || "", ai: r.ai || "", ownerId: r.ownerId || null, luc: r.luc, xong: r.xong || null,
});
function dsTheoDoi(S, ai) {
  const ra = [];
  for (const r of Object.values(S.theoDoi || {})) {
    if (r.ownerId ? r.ownerId !== ai.id : r.ai !== ai.ten) continue;
    ra.push(gonTheoDoi(r, S));
  }
  return ra.sort((a, b) => Boolean(a.xong) - Boolean(b.xong) || (a.xong ? (b.xong.luc || 0) - (a.xong.luc || 0) : b.luc - a.luc));
}
export function xem(b, ai) {
  return docMotLan(moSo(), () => xemTho(b, ai)); // xem không giao, không trả việc (chỉ sửa tên "Học viên")
}
function xemTho(b, ai) {
  const S = moSo(), now = Date.now(), che = cheDo(), ql = ai.vai === "ql", that = che.che === "that";
  if (!ql && !that) return { an: true };
  if (ai.vai === "gv" && !che.gv.includes(ai.id)) return { an: true };
  const ra = { thu: !that, dung: che.dung, cu: !!hong, loi: truc.loi, trangId: NGUON_TRANG.maCacTrang() };
  const tenXem = CONV.test(b.conv || "") ? chuoi(b.ten, 80) : "";
  if (tenXem && tenXem !== "Học viên") {
    let suaTen = false;
    if (S.viec[b.conv] && (!S.viec[b.conv].ten || S.viec[b.conv].ten === "Học viên")) { S.viec[b.conv].ten = tenXem; suaTen = true; }
    if (S.guiSales?.[b.conv] && (!S.guiSales[b.conv].ten || S.guiSales[b.conv].ten === "Học viên")) { S.guiSales[b.conv].ten = tenXem; suaTen = true; }
    const khoaTd = `${ai.id}|${b.conv}`;
    if (S.theoDoi?.[khoaTd] && (!S.theoDoi[khoaTd].ten || S.theoDoi[khoaTd].ten === "Học viên")) { S.theoDoi[khoaTd].ten = tenXem; suaTen = true; }
    if (suaTen) luu();
  }
  const moi = CONV.test(b.conv || "") ? S.viec[b.conv] : null;
  if (moi) ra.moi = { conv: moi.conv, tt: moi.tt, id: moi.giu?.id || null, ten: moi.giu?.ten || null, han: moi.giu?.han || null, loai: moi.loai,
    nhoCheck: !ketThuc(moi) && (moi.loai === "check" || !!moi.cacNho?.check),
    nhoGap: !ketThuc(moi) && (!!moi.cacNho?.gap || moi.tay?.viec === "gap"),
    nho: ketThuc(moi) ? moi.daNho || null : nhoCua(moi), coRut: duocRut(moi, ai), ly: moi.chuyen?.sai ? null : lyDoCho(S, moi, now), qua: !!moi.giu?.qua,
    sai: moi.tt === "ql" && moi.chuyen?.sai ? { ai: moi.chuyen.ai, luc: moi.chuyen.luc, ghi: moi.chuyen.ghi || "" } : null,
    bao: moi.daBao || null,
    giuLai: !ketThuc(moi) && moi.traLoi?.kieu === "giu" ? { ai: moi.traLoi.ai, luc: moi.traLoi.luc, ghi: moi.traLoi.ghi || "" } : null,
    cho: choAi(S, moi, now), xong: moi.tt === "xong" ? { ten: moi.xong?.ten || null, luc: moi.xong?.luc, kieu: "xong" } : moi.tt === "khong" && moi.daNho ? { ten: moi.khong?.ai, luc: moi.khong?.luc, ghi: moi.khong?.ghi || "", kieu: moi.khong?.kieu || "khong" } : null };
  const gsMoi = CONV.test(b.conv || "") ? S.guiSales?.[b.conv] || null : null;
  ra.guiSalesMoi = gsMoi && (!gsMoi.xong || ngayVN(gsMoi.xong.luc || 0) === ngayVN(now)) ? gonGuiSales(gsMoi, ai, S) : null;
  ra.dangGiuNay = Boolean(moi && moi.tt === "giu" && (ql || moi.giu?.id === ai.id));
  if (ai.vai === "sales" || ai.vai === "cskh") {
    ra.chuyen = ai.vai === "sales" ? Object.values(S.viec).filter((v) => v.tt === "sales").map(gonChuyen) : [];
    if (ai.vai === "sales") { ra.yeuCau = dsYeuCauSales(S, ai, now, "sales"); ra.guiSales = dsGuiSales(S, ai, now); ra.theoDoi = dsTheoDoi(S, ai); }
    else ra.yeuCau = dsYeuCauSales(S, ai, now, "cskh");
    return ra;
  }
  if (ql) { ra.yeuCau = dsYeuCauSales(S, ai, now, "tat"); ra.guiSales = dsGuiSales(S, ai, now); ra.theoDoi = dsTheoDoi(S, ai); }
  else ra.guiSales = dsGuiSales(S, ai, now).filter((r) => (r.gvId ? r.gvId === ai.id : r.ai === ai.ten));
  const gvs = dangTruc(S, now);
  if (ql) {
    ra.gvs = Object.values(gvs).map((g) => ({ id: g.id, ten: g.ten }));
    ra.chuyen = Object.values(S.viec).filter((v) => v.tt === "ql" || v.tt === "sales" || v.giu?.hoi).map(gonChuyen).sort((a, b) => a.luc - b.luc);
    ra.cho = choGiao(S).length;
    ra.doc = Object.values(S.viec).filter((v) => v.tt === "doc").length;
    ra.ai = che.ai ? { usd: Math.round((S.ai.usd || 0) * 100) / 100, luot: S.ai.luot || 0 } : null;
    ra.lau = [...lau].sort((a, c) => c.tu - a.tu).map((x) => ({ ...x, ...trangVa(x) }));
    ra.lech = lech.ds.map((x) => ({ ...x, ...trangVa(x) })); ra.lechCu = !!lech.cu;
    // 20/12 thầy "Đợi thầy chút là sai quy trình": ca GV chỉ nhắn chờ, treo quá 30 phút; ca đã có người trả lời thật sau đó giữ trong ngày vận hành. Không tính WU.
    const homNay = ngayVN(now);
    ra.hen = { chan: !!che.chanHen, ds: S.hen.filter((h) => (h.sau ? ngayVN(h.sau.luc) === homNay : now - h.luc >= K.HAN && now - h.luc < 2 * NGAY))
      .sort((a, c) => Boolean(a.sau) - Boolean(c.sau) || a.luc - c.luc)
      .map((h) => ({ conv: h.conv, ...trangVa(h), ten: h.ten, ma: h.ma, gv: h.gv, luc: h.luc, sau: h.sau ? { ten: h.sau.ten, luc: h.sau.luc } : null, giu: S.viec[h.conv]?.tt === "giu" ? S.viec[h.conv].giu.ten : null })) };
    // 15/12 21:55 thầy: GV báo ca gửi sai thẩm quyền ⇒ lịch sử ai gửi, ai báo, lúc nào, Quản lý quyết gì.
    ra.som = [...S.som].filter((x) => now - x.luc < 7 * NGAY).sort((a, c) => c.luc - a.luc).slice(0, 30).map((x) => ({ ten: x.ten, ca: x.ca, luc: x.luc, ly: x.ly, luon: !!x.luon, ...(x.dong ? { dong: x.dong } : {}) }));
    ra.bao = [...S.bao].sort((a, c) => c.luc - a.luc).slice(0, 30).map((x) => ({ conv: x.conv, ...trangVa(x), ten: x.ten, gui: x.gui, guiLuc: x.guiLuc, viec: x.viec, bao: x.bao, luc: x.luc, ghi: x.ghi, quyet: x.quyet || null }));
  }
  const g = gvs[ql ? b.gv || ra.gvs[0]?.id : ai.id];
  if (!g) {
    const sap = ql ? null : caSap(S, ai.id, now);
    const xin = sap && xinCua(S, ai.id, sap.tu);
    // caToi (không phải "ke": "ke" là các việc Kế tiếp): ca đăng ký kế tiếp ngoài hôm nay, chỉ của chính người hỏi
    const toi = ql || sap ? null : caKe(ai.id, now);
    // 19/12: hết ca mà còn việc trong hạn 30 phút (giữ đủ hạn) ⇒ GV vẫn thấy để làm cho xong.
    const conGiu = ql ? [] : dangGiu(S, ai.id).sort((a, c) => a.giu.han - c.giu.han).map((v) => ({ ...gon(v, { id: ai.id }, now), hoTroDuoc: [], hoTro: (v.hoTro || []).map((h) => ({ id: h.id, ten: h.ten, luc: h.luc, ghi: h.ghi || "" })) }));
    return { ...ra, ca: null, ...(conGiu.length ? { giu: conGiu } : {}), sap: sap ? { tu: sap.tu, den: sap.den, tuSom: sap.tu - SOM_TOI_DA, hoiTu: sap.tu - SOM_HOI,
      xin: xin ? { tt: xin.tt, tu: xin.tu, den: xin.den, ai: xin.ai || "", ly: xin.lyDo || "" } : null } : null,
      ...(ql || !truc.coKe ? {} : { caToi: toi ? { tu: toi.tu, den: toi.den } : null }) }; // web chưa gửi ke: không nói "chưa đăng ký"
  }
  const tu = Math.min(somNhat(S, g), g.batDau ?? g.tu);
  const som = g.batDau && now < g.tu ? batDauSom(S, g) : null;
  ra.ca = { id: g.id, ten: g.ten, tu: g.tu, den: g.den, tre: g.tre || 0, ...(g.batDau ? { batDau: g.batDau } : {}),
    ...(som && !daDuyet(S, som) && !ql ? { dongDuoc: true } : {}), dich: Math.round(((g.den - g.tu) / GIO) * K.WU_MOI_GIO), muc: muc(S, gvs), daGiao: daGiao(S, g.id) };
  const hoTroDuocCua = (v) => {
    if (!v?.giu) return [];
    const coCheck = Object.values(gvs).some((x) => x.check);
    const da = new Set((v.hoTro || []).map((h) => h.id));
    return Object.values(gvs)
      .filter((x) => x.id !== v.giu.id && !da.has(x.id) && x.den >= v.giu.han && (v.loai !== "check" || (coCheck ? x.check : x.quyenCheck)))
      .sort((a, b) => a.ten.localeCompare(b.ten, "vi"))
      .map((x) => ({ id: x.id, ten: x.ten, den: x.den }));
  };
  const hoTroDen = Object.values(S.viec)
    .filter((v) => v.tt === "giu" && v.giu.id !== g.id && (v.hoTro || []).some((h) => h.id === g.id))
    .sort((a, c) => (a.giu.han || 0) - (c.giu.han || 0))
    .map((v) => {
      const h = v.hoTro.find((x) => x.id === g.id);
      return {
        ...gon(v, g, now),
        nhom: "gap",
        laHoTro: true,
        ghi: `${h.tuTen} yêu cầu hỗ trợ lúc ${gioPhut(h.luc)}${h.ghi ? `: ${h.ghi}` : ""}`,
        hoTroDuoc: [],
        hoTro: [],
      };
    });
  const giuChinh = dangGiu(S, g.id)
    .sort((a, c) => K.soSanh(a, c, g, now))
    .map((v) => ({
      ...gon(v, g, now),
      hoTroDuoc: hoTroDuocCua(v),
      hoTro: (v.hoTro || []).map((h) => ({ id: h.id, ten: h.ten, luc: h.luc, ghi: h.ghi || "" })),
    }));
  ra.giu = [...hoTroDen, ...giuChinh];
  ra.ke = keTiep(S, gvs, now)[g.id].map((v) => gon(v, g, now));
  // Một học viên nhắn qua nhắn lại trong ca chỉ tính một lần cho mỗi loại việc; WU tính riêng ca hiện tại, còn danh sách Đã xong giữ trong ngày vận hành hôm đó (thầy 16/12 22:41).
  const xongCa = [...new Map(S.xong.filter((x) => x.id === g.id && x.luc >= tu).sort((a, c) => a.luc - c.luc).map((x) => [x.conv + x.loai, x])).values()];
  const homNay = ngayVN(now);
  const xongNgay = [...new Map(S.xong.filter((x) => x.id === g.id && (x.luc >= tu || ngayVN(x.luc) === homNay)).sort((a, c) => a.luc - c.luc).map((x) => [`${x.luc >= tu ? "ca" : "ngay"}|${x.conv}|${x.loai}`, x])).values()].reverse();
  ra.xong = xongNgay.map((x) => ({ conv: x.conv, ...trangVa(x), ten: x.ten, ma: x.ma, loai: tenLoai(x), luc: x.luc }));
  ra.ca.wu = Math.round(xongCa.reduce((s, v) => s + K.wu(v), 0) * 10) / 10;
  // Ca của người này đã quá hạn và bị chuyển: thầy muốn GV cũ thấy rõ đã chuyển cho ai.
  ra.chuyenDi = S.chuyenDi.filter((x) => x.id === g.id && x.denId !== g.id && x.luc >= tu && S.viec[x.conv]?.giu?.id !== g.id).sort((a, c) => c.luc - a.luc)
    .map((x) => ({ conv: x.conv, ...trangVa(x), ten: x.ten, ma: x.ma, loai: tenLoai(x), luc: x.luc, den: x.den || null, kieu: x.kieu || null, ket: x.ket || null }));
  // Lời nhờ bị rút khi người này đang giữ: ca biến khỏi danh sách, kèm dòng "X đã rút lời nhờ".
  ra.rut = S.rut.filter((x) => x.id === g.id && x.luc >= tu).sort((a, c) => c.luc - a.luc)
    .map((x) => ({ conv: x.conv, ...trangVa(x), ten: x.ten, ma: x.ma, loai: tenLoai(x), luc: x.luc, ai: x.ai }));
  return ra;
}

const CHUYEN = { hoi: "hỏi ý, vẫn giữ ca", ql: "chuyển Quản lý", sales: "chuyển Sales", khong: "bỏ qua", sai: "báo cáo gửi sai thẩm quyền", hotro: "yêu cầu hỗ trợ" };
/** GV không làm được ca đang giữ. Lý do luôn bắt buộc, Quản lý xem được. */
/** Uỷ ban đợt 4 mục 6: ca đã rời tay GV thì nói rõ nó đã đi đâu, không chỉ "không còn". */
function daDiDau(v) {
  if (!v) return "Ca này không còn trong sổ";
  if (v.tt === "xong") return `Ca này đã xong${v.xong?.ten ? `: ${v.xong.ten} trả lời lúc ${gioPhut(v.xong.luc)}` : ""}`;
  if (v.tt === "khong") return `Ca này đã đóng${v.khong?.ghi ? `: ${v.khong.ghi}` : ""}`;
  if (v.tt === "giu") return `Ca này đã chuyển cho ${v.giu.ten} lúc ${gioPhut(v.giu.luc)}`;
  if (v.tt === "ql") return "Ca này đang ở Quản lý";
  if (v.tt === "sales") return "Ca này đang ở Sales";
  return "Ca này đã về hàng chờ, chưa ai giữ";
}
export function thoat(b, ai) {
  const S = moSo(), v = S.viec[b.conv], ghiChu = chuoi(b.ghi);
  if (!CHUYEN[b.kieu]) return { loi: "Chưa chọn cách xử lý" };
  if (!v || v.tt !== "giu" || (ai.vai !== "ql" && v.giu.id !== ai.id)) return { loi: daDiDau(v) };
  if (ghiChu.length < 3) return { loi: "Ghi lý do ngắn" };
  const now = Date.now();
  const x = { ai: ai.ten, id: v.giu.id, luc: now, ghi: ghiChu };
  if (b.kieu === "hotro") {
    const gvs = dangTruc(S, now), den = gvs[b.gvId];
    const coCheck = Object.values(gvs).some((g) => g.check);
    const hopQuyen = den && (v.loai !== "check" || (coCheck ? den.check : den.quyenCheck));
    if (!den || den.id === v.giu.id || den.den < v.giu.han || !hopQuyen) return { loi: "GV được chọn không còn đủ thời gian trong ca cho ca này" };
    if ((v.hoTro || []).some((h) => h.id === den.id)) return { loi: `${den.ten} đã được yêu cầu hỗ trợ ca này` };
    (v.hoTro ??= []).push({ id: den.id, ten: den.ten, tuId: ai.id, tuTen: ai.ten, luc: now, ghi: ghiChu, han: v.giu.han });
    ls(v, ai.ten, `yêu cầu ${den.ten} hỗ trợ`, ghiChu);
    luu(); return { ok: true };
  }
  if (b.kieu === "sai" && !v.tay) return { loi: "Ca này không do Sales hay CSKH gửi" };
  ls(v, ai.ten, CHUYEN[b.kieu], ghiChu);
  if (["ql", "sales", "sai"].includes(b.kieu))
    S.chuyenDi.push({ conv: v.conv, trang: v.trang, ten: v.ten, ma: v.ma || null, loai: v.loai, cac: v.cac || null, id: v.giu.id, luc: x.luc, den: null, kieu: b.kieu, ket: null });
  delete v.traLoi;
  if (b.kieu === "hoi") v.giu.hoi = x;
  else if (b.kieu === "sai") {
    // 15/12 21:55 & 17/12 thầy: báo cáo gửi sai / không đúng thẩm quyền ⇒ trả kết quả về bảng theo dõi của Sales + chuyển Quản lý quyết.
    Object.assign(x, { sai: true, gui: v.tay.ai, guiLuc: v.tay.luc, viec: v.tay.viec });
    moSo().bao.push({ conv: v.conv, trang: v.trang, ten: v.ten, gui: v.tay.ai, guiLuc: v.tay.luc, viec: v.tay.viec, bao: ai.ten, baoId: v.giu.id, luc: x.luc, ghi: ghiChu, quyet: null });
    v.tt = "ql"; v.chuyen = x; delete v.giu; delete v.hoTro;
  }
  else if (b.kieu === "khong") { if (v.tay) { v.daNho = nhoCua(v); v.daCacNho = v.cacNho || null; } v.tt = "khong"; v.khong = { ...x, kieu: "khong" }; delete v.giu; delete v.hoTro; delete v.tay; delete v.cacNho; }
  else { v.tt = b.kieu; v.chuyen = x; delete v.giu; delete v.hoTro; }
  luu(); return { ok: true };
}
/** Dòng "Đã chuyển" của GV: ai nhận, kết quả ra sao. */
function ketChuyen(v, ai, kq, ghi, luc) {
  const x = moSo().chuyenDi.findLast((y) => y.conv === v.conv && y.kieu && !y.ket);
  if (x) x.ket = { ai: ai.ten, kq, ghi, luc };
}
/** Quản lý / Sales nhận ca GV chuyển: "tra" = trả lại cho GV kèm lời dặn, "xong" = đã lo xong. */
export function nhan(b, ai) {
  const v = moSo().viec[b.conv], duoc = v && (ai.vai === "ql" ? v.tt === "ql" || v.tt === "sales" || v.giu?.hoi : ai.vai === "sales" && v.tt === "sales");
  if (!duoc) return { loi: "Ca này đã được xử lý" };
  const ghiChu = chuoi(b.ghi);
  // thầy 18/12: "Trả lại GV" bắt buộc ghi chú (≥ 3 ký tự); các nút khác để trống được
  const loiGhi = ghiNgan(ghiChu, b.kq === "tra" && !v.chuyen?.sai ? TRA_BAT_BUOC : "");
  if (loiGhi) return { loi: loiGhi };
  if (v.chuyen?.sai) {
    if (ai.vai !== "ql") return { loi: "Chỉ Quản lý quyết ca GV báo gửi sai" };
    if (!["giu", "huy"].includes(b.kq)) return { loi: "Chọn giữ yêu cầu hay huỷ" };
    const now = Date.now(), bc = moSo().bao.findLast((x) => x.conv === v.conv && !x.quyet);
    if (bc) bc.quyet = { ai: ai.ten, luc: now, kq: b.kq, ghi: ghiChu };
    v.daBao = { ai: v.chuyen.ai, luc: v.chuyen.luc, ghi: v.chuyen.ghi || "" };
    ketChuyen(v, ai, b.kq, ghiChu, now);
    ls(v, ai.ten, b.kq === "giu" ? "giữ yêu cầu (GV báo gửi sai)" : "huỷ yêu cầu (GV báo gửi sai)", ghiChu);
    if (b.kq === "giu") { v.traLoi = { ai: ai.ten, vai: ai.vai, luc: now, ghi: ghiChu, kieu: "giu" }; v.nguoiCu = v.chuyen.id; v.tt = "cho"; delete v.chuyen; }
    else {
      if (v.tay) { v.daNho = nhoCua(v); v.daCacNho = v.cacNho || null; }
      Object.assign(v, { tt: "khong", khong: { ai: ai.ten, luc: now, ghi: ghiChu, kieu: "huy" } });
      for (const x of ["giu", "chuyen", "tay", "cacNho", "tranh", "gap", "chuyenTu", "traLoi"]) delete v[x];
    }
    luu(); return { ok: true };
  }
  ls(v, ai.ten, b.kq === "tra" ? "trả lại GV" : "đã xử lý", ghiChu);
  ketChuyen(v, ai, b.kq === "tra" ? "tra" : "xong", ghiChu, Date.now());
  if (b.kq !== "tra") { if (v.tay) { v.daNho = nhoCua(v); v.daCacNho = v.cacNho || null; } v.tt = "khong"; v.khong = { ai: ai.ten, luc: Date.now(), ghi: ghiChu || "đã xử lý", kieu: "xong" }; delete v.giu; delete v.chuyen; delete v.tay; delete v.cacNho; }
  else {
    // Uỷ ban đợt 4 mục 8: GV thấy "Quản lý X trả lời hh:mm: …" (để trống: "trả lại hh:mm"), kèm câu mình đã hỏi.
    v.traLoi = { ai: ai.ten, vai: ai.vai, luc: Date.now(), ghi: ghiChu, kieu: "tra", hoi: (v.giu?.hoi || v.chuyen)?.ghi || "" };
    if (v.giu) { delete v.giu.hoi; v.giu.han = Date.now() + K.HAN; } else { v.nguoiCu = v.chuyen.id; v.tt = "cho"; delete v.chuyen; }
  }
  luu(); return { ok: true };
}
/** Sales, CSKH, Quản lý nhờ GV: check trình độ (nút Request Check của Sales), hoặc một ca gấp. Ca đang có người giữ thì vẫn của người đó, chỉ lên gấp. */
export function nho(b, ai, d) {
  nhoTrang(d);
  const trang = !CONV.test(b.conv || "") ? null : d?.trang ? d.trang(b.conv) : d?.pageLon ? (d.pageLon(b.conv) ? "LON" : null) : "LON";
  if (!trang) return { loi: "Chỉ gửi yêu cầu được với hội thoại riêng ở Page lớn, Page nhỏ hoặc Zalo" };
  if (!["check", "gap"].includes(b.viec)) return { loi: "Chưa chọn việc cần yêu cầu" };
  if (b.viec === "check" && ai.vai === "cskh") return { loi: "CSKH không gửi yêu cầu check trình độ" };
  const loiGhi = ghiNgan(chuoi(b.ghi), b.viec === "gap" ? "Ghi ngắn nội dung cần GV xử lý" : "");
  if (loiGhi) return { loi: loiGhi };
  const S = moSo(), now = Date.now(), tay = { ai: ai.ten, id: ai.id, vai: ai.vai, viec: b.viec, luc: now, ghi: chuoi(b.ghi) }; let v = S.viec[b.conv];
  const daCheck = !!v && !ketThuc(v) && (v.loai === "check" || !!v.cacNho?.check);
  const daGap = !!v && !ketThuc(v) && (!!v.cacNho?.gap || v.tay?.viec === "gap");
  if ((b.viec === "check" && daCheck) || (b.viec === "gap" && daGap)) return { ok: true, daNho: true, dangGiu: v.giu?.ten || null }; // bấm lại: không tạo thêm
  // Để rút được: ca do lời nhờ tạo ra thì "moi"; ca có sẵn từ tin học viên thì nhớ nó trước lời nhờ đầu tiên ra sao.
  const cuCac = v && !ketThuc(v) ? v.cacNho : null;
  if (!v || ketThuc(v)) tay.moi = true;
  else if (v.tay) Object.assign(tay, { moi: v.tay.moi, truoc: v.tay.truoc });
  else tay.truoc = { loai: v.loai, cac: v.cac || null, gap: !!v.gap, tt: v.tt, chuyen: v.chuyen || null };
  const tenMoi = chuoi(b.ten, 80) || tenTuNguon(b.conv, v);
  if (!v || ketThuc(v)) v = S.viec[b.conv] = { conv: b.conv, ...(trang !== "LON" ? { trang } : {}), ten: tenMoi || "Học viên", ma: v?.ma || null, loai: b.viec === "check" ? "check" : "xu-ly", tu: now, nguoiCu: v?.nguoiCu || null, tt: "cho", ls: v?.ls || [] };
  else {
    if ((!v.ten || v.ten === "Học viên") && tenMoi) v.ten = tenMoi;
    if (["ql", "sales"].includes(v.tt)) { v.tt = "cho"; delete v.chuyen; }
    else if (v.tt === "doc") v.tt = "cho";
  }
  if (b.viec === "check" && v.tt === "cho") { v.loai = "check"; delete v.cac; }
  v.loai ||= "xu-ly";
  v.tay = tay; v.cacNho = { ...cuCac, [b.viec]: { ai: ai.ten, id: ai.id, vai: ai.vai, luc: now, ghi: tay.ghi } };
  if (b.viec === "gap") v.gap = true;
  delete v.daNho; delete v.daCacNho; delete v.daBao;
  ls(v, ai.ten, b.viec === "check" ? "yêu cầu check trình độ" : "yêu cầu phản hồi gấp", tay.ghi);
  luu(); return { ok: true, dangGiu: v.giu?.ten || null };
}
/** 15/12 thầy: "cần có nút hoàn tác". Người nhờ (hay Quản lý) rút lời nhờ check / nhờ gấp. Không tính WU, lịch sử giữ nguyên.
 *  Ca do lời nhờ tạo ra: thôi giao (GV đang giữ thấy "X đã rút lời nhờ"). Ca có sẵn từ tin học viên: chỉ bỏ phần nhờ, ca vẫn còn. */
export function rut(b, ai) {
  const S = moSo(), v = S.viec[b.conv], now = Date.now();
  if (!v?.tay) return { loi: "Ca này không có yêu cầu nào để rút" };
  if (ketThuc(v)) return { loi: "Ca này đã xong, không rút được nữa" };
  if (!duocRut(v, ai)) return { loi: "Chỉ người yêu cầu hoặc Quản lý rút được yêu cầu" };
  const tay = v.tay, giu = v.tt === "giu" ? v.giu : null;
  ls(v, ai.ten, "rút yêu cầu", tay.viec === "check" ? "check trình độ" : "phản hồi gấp");
  // Lời nhờ ghi bằng bản trước 15/12 15:00 chưa có dấu "moi"/"truoc": ca không đến từ tin học viên (không có khoá đọc) thì coi là do lời nhờ tạo ra.
  const doNho = tay.moi ?? (!tay.truoc && !v.khoa);
  if (doNho) {
    if (giu) S.rut.push({ conv: v.conv, trang: v.trang, ten: v.ten, ma: v.ma || null, loai: v.loai, cac: v.cac || null, id: giu.id, ai: ai.ten, luc: now });
    Object.assign(v, { tt: "khong", khong: { ai: ai.ten, luc: now, ghi: `${ai.ten} đã rút yêu cầu` } });
    for (const x of ["giu", "chuyen", "tay", "cacNho", "tranh", "gap", "chuyenTu", "traLoi"]) delete v[x];
  } else {
    const t = tay.truoc || {};
    if (t.loai) v.loai = t.loai;
    if (t.cac) v.cac = t.cac; else delete v.cac;
    if (!t.gap) delete v.gap;
    if (v.tt === "cho" && ["ql", "sales"].includes(t.tt)) Object.assign(v, { tt: t.tt, chuyen: t.chuyen });
    delete v.tay; delete v.cacNho;
  }
  luu(); return { ok: true, gvGiu: giu && doNho ? giu.ten : null };
}
/** 17/12 thầy: GV gửi yêu cầu cho Sales (thay group "Team CSKH & GV (Online)"). Hoạt động trên mọi hội thoại đang mở.
 *  Mặc định giữ nguyên ca Đang giữ để GV chấm bài nếu cần; khi b.chuyenHan=true thì rút khỏi Đang giữ của GV. */
export function nhoSales(b, ai, d) {
  nhoTrang(d);
  const trang = !CONV.test(b.conv || "") ? null : d?.trang ? d.trang(b.conv) : d?.pageLon ? (d.pageLon(b.conv) ? "LON" : null) : "LON";
  if (!trang) return { loi: "Chỉ gửi yêu cầu được với hội thoại riêng ở Page lớn, Page nhỏ hoặc Zalo" };
  if (!NHOM_SALES[b.nhom]) return { loi: "Chọn loại yêu cầu cần gửi cho Sales" };
  const ghiChu = chuoi(b.ghi);
  const loiGhi = ghiNgan(ghiChu, b.nhom === "gap" ? "Ghi ngắn nội dung cần Sales xử lý" : "");
  if (loiGhi) return { loi: loiGhi };
  const S = moSo(), now = Date.now(), cu = S.guiSales[b.conv];
  if (cu && !cu.xong) return { ok: true, daNho: true };
  const v = S.viec[b.conv];
  const dangGiuNay = Boolean(v && v.tt === "giu" && (ai.vai === "ql" || v.giu.id === ai.id));
  const chuyenHan = Boolean(b.chuyenHan && dangGiuNay);
  const ten = chuoi(b.ten, 80) || tenTuNguon(b.conv, v) || "Học viên";
  S.guiSales[b.conv] = {
    conv: b.conv, ...(trang !== "LON" ? { trang } : {}), ten, ma: v?.ma || null, nhom: b.nhom, ghi: ghiChu,
    ai: ai.ten, id: ai.id, luc: now, chuyenHan, xong: null,
  };
  if (v) ls(v, ai.ten, `yêu cầu Sales (${NHOM_SALES[b.nhom]})`, ghiChu);
  if (chuyenHan && v) {
    const oldId = v.giu.id;
    v.nguoiCu = oldId;
    v.tt = "khong";
    v.khong = { ai: ai.ten, luc: now, ghi: `${NHOM_SALES[b.nhom]}${ghiChu ? ": " + ghiChu : ""}`, kieu: "sales" };
    delete v.giu;
    delete v.traLoi;
  }
  luu(); return { ok: true };
}
/** GV hoặc Quản lý rút yêu cầu gửi cho Sales (Hoàn tác). Nếu đã "Chuyển hẳn cho Sales", trả ca lại hàng chờ GV. */
export function rutSales(b, ai) {
  const S = moSo(), r = S.guiSales[b.conv];
  if (!r) return { loi: "Hội thoại này chưa có yêu cầu gửi cho Sales" };
  if (r.xong) return { loi: "Yêu cầu này Sales đã xử lý xong, không rút được nữa" };
  if (!duocRutSales(r, ai)) return { loi: "Chỉ người gửi yêu cầu hoặc Quản lý rút được" };
  const v = S.viec[b.conv];
  if (v) {
    ls(v, ai.ten, "rút yêu cầu gửi Sales", NHOM_SALES[r.nhom] || "");
    if (r.chuyenHan && v.tt === "khong" && v.khong?.kieu === "sales" && v.khong.luc === r.luc) {
      v.tt = "cho";
      delete v.khong;
    }
  }
  delete S.guiSales[b.conv];
  luu(); return { ok: true };
}
/** Sales hoặc Quản lý xử lý yêu cầu từ GV:
 *  - kq !== "tra": xác nhận đã lo xong (khi không nhắn trực tiếp trên Pancake, vd gọi điện / lên đơn).
 *  - kq === "tra": trả lại GV kèm lời dặn ⇒ đẩy thẳng ca quay lại checklist Đang giữ của GV đã gửi (hoặc GV trong ca) để làm tiếp. */
export function xongSales(b, ai) {
  const S = moSo(), r = S.guiSales[b.conv];
  if (!r || r.xong) return { loi: "Yêu cầu này đã được xử lý" };
  const now = Date.now(), ghiChu = chuoi(b.ghi), traLaiGv = b.kq === "tra";
  const loiGhi = ghiNgan(ghiChu, traLaiGv ? TRA_BAT_BUOC : "");
  if (loiGhi) return { loi: loiGhi };
  r.xong = { ai: ai.ten, id: ai.id, luc: now, kieu: traLaiGv ? "tra" : "tay", ghi: ghiChu };
  const cd = S.chuyenDi.findLast((y) => y.conv === b.conv && y.kieu === "sales" && !y.ket);
  if (cd) cd.ket = { ai: ai.ten, kq: traLaiGv ? "tra" : "xong", ghi: ghiChu, luc: now };
  let v = S.viec[b.conv];
  if (traLaiGv) {
    const tu = `${NHOM_SALES[r.nhom] || ""}${r.ghi ? ": " + r.ghi : ""}`;
    if (!v || ketThuc(v)) {
      v = S.viec[b.conv] = {
        conv: b.conv, ...(r.trang ? { trang: r.trang } : {}), ten: r.ten, ma: r.ma || v?.ma || null,
        loai: "xu-ly", tu: now, nguoiCu: r.id || v?.nguoiCu || null, tt: "cho", ls: v?.ls || [],
      };
    } else {
      v.nguoiCu = r.id || v.nguoiCu || null;
      if (v.tt === "giu") v.giu.han = now + K.HAN;
      else v.tt = "cho";
    }
    v.gap = true;
    v.traLoi = { ai: ai.ten, vai: ai.vai, luc: now, ghi: ghiChu, kieu: "tra", hoi: tu };
    ls(v, ai.ten, "Sales trả lại GV", ghiChu || tu);
  } else if (v) {
    ls(v, ai.ten, "Sales xác nhận đã xử lý yêu cầu GV", ghiChu);
  }
  luu(); return { ok: true };
}
/** 17/12 thầy: Sales tự đánh dấu hội thoại cần theo dõi sâu (them / ghi / xong / moLai / bo).
 *  "xong" lưu trữ bền dưới mục Đã xong kèm dấu tick; "bo" gỡ hẳn khỏi danh sách (không vào Đã xong). */
export function theoDoi(b, ai, d) {
  nhoTrang(d);
  if (!CONV.test(b.conv || "")) return { loi: "Chưa chọn hội thoại hợp lệ" };
  const hanhDong = b.hanhDong || "them";
  if (!["them", "ghi", "xong", "moLai", "bo"].includes(hanhDong)) return { loi: "Thao tác không hợp lệ" };
  const S = moSo(), now = Date.now(), k = `${ai.id}|${b.conv}`;
  if (hanhDong === "them") {
    const trang = d?.trang ? d.trang(b.conv) : d?.pageLon ? (d.pageLon(b.conv) ? "LON" : null) : "LON";
    if (!trang) return { loi: "Chỉ theo dõi được hội thoại riêng ở Page lớn, Page nhỏ hoặc Zalo" };
    const cu = S.theoDoi[k];
    const ten = chuoi(b.ten, 80) || tenTuNguon(b.conv, S.viec[b.conv]) || (cu?.ten && cu.ten !== "Học viên" ? cu.ten : "") || "Học viên";
    if (cu) {
      cu.ten = ten;
      cu.xong = null;
      cu.luc = now;
      if (b.ghi != null) cu.ghi = chuoi(b.ghi, 300);
    } else {
      S.theoDoi[k] = {
        conv: b.conv, ...(trang !== "LON" ? { trang } : {}), ten, ghi: chuoi(b.ghi, 300),
        ai: ai.ten, ownerId: ai.id, luc: now, xong: null,
      };
    }
    luu(); return { ok: true };
  }
  if (hanhDong === "bo") {
    delete S.theoDoi[k];
    luu(); return { ok: true };
  }
  const r = S.theoDoi[k];
  if (!r) return { loi: "Hội thoại này chưa nằm trong danh sách Đang theo dõi" };
  if (hanhDong === "ghi") {
    r.ghi = chuoi(b.ghi, 300);
    const ten = chuoi(b.ten, 80);
    if (ten && ten !== "Học viên" && (!r.ten || r.ten === "Học viên")) r.ten = ten;
  } else if (hanhDong === "xong") {
    r.xong = { luc: now };
  } else if (hanhDong === "moLai") {
    r.xong = null;
    r.luc = now;
  }
  luu(); return { ok: true };
}
/** Tiện ích báo GV vừa mở một hội thoại (bấm trong Checklist, hay mở thẳng trên Pancake). Việc người đó đang giữ: đánh dấu đã mở.
 *  20/12 BÍ THƯ (thay bot, thư Dũng 19/12 mục 4): ghi người mở để khung giao thẳng ca chưa ai giữ cho người vừa mở trong 10 phút. */
export function mo(b, ai) {
  const S = moSo(), conv = chuoi(b?.conv, 80), now = Date.now(), v = S.viec[conv];
  if (v?.tt === "giu" && v.giu.id === ai.id) v.giu.mo ??= now;
  if (ai.vai === "gv" && CONV.test(conv)) S.moGan[conv] = [...(S.moGan[conv] || []).filter((x) => x.id !== ai.id && now - x.luc < K.MO_GAN), { id: ai.id, ten: ai.ten, luc: now }];
  luu(); return { ok: true };
}
export function dung(b, ai) { const c = cheDo(); c.dung = b.dung ? { ai: ai.ten, luc: Date.now() } : null; ghi(F_CHE, c); return { ok: true }; }

const VUA_VAO = 2 * PHUT;
function vuaVaoCa(ai) {
  if (ai.vai !== "gv" || !truc.ds.length && !truc.sap.length) return false;
  const S = moSo(), now = Date.now(), g = dangTruc(S, now)[ai.id];
  return !!g && now - Math.min(g.tu, g.batDau ?? g.tu) < VUA_VAO && !dangGiu(S, g.id).length;
}
/** Một cửa cho /api/checklist/*. Trả [mã, nội dung]. */
export async function xuLy(viec, b, ai, d) {
  if (!ai) return [401, { loi: "Đăng nhập Trợ lý trước" }];
  if (viec === "xem") {
    if (cheDo().che === "that" || ai.vai === "ql") {
      // 16/12 (Uỷ ban): lượt xem đầu tiên lúc GV vừa vào ca từng trả danh sách trống, 15–30 giây sau mới có việc.
      // GV vừa vào ca (2 phút đầu) mà chưa giữ việc nào: chạy vòng giao ngay và chờ xong rồi mới trả.
      const ep = vuaVaoCa(ai);
      const c = capNhat(d, ep).catch((e) => d.log?.("checklist: lỗi " + String(e.message || e).slice(0, 80)));
      if (!lanChay || ep) await c;
    }
    return [200, xem(b, ai)];
  }
  const quyen = { thoat: ["gv", "ql"], mo: ["gv", "ql"], nhan: ["ql", "sales"], nho: ["sales", "cskh", "ql"], rut: ["sales", "cskh", "ql"], nhoSales: ["gv", "ql"], rutSales: ["gv", "ql"], xongSales: ["sales", "ql"], theoDoi: ["sales", "ql"], dung: ["ql"], batDau: ["gv"], xinGio: ["gv"], dongSom: ["gv"] }[viec];
  if (!quyen) return [404, { loi: "Không có việc này" }];
  if (!quyen.includes(ai.vai) || (ai.vai !== "ql" && cheDo().che !== "that")) return [403, { loi: "Chưa có quyền dùng phần này" }];
  if (dangChay) await dangChay;
  const r = await { thoat, mo, nhan, nho, rut, nhoSales, rutSales, xongSales, theoDoi, dung, batDau, xinGio, dongSom }[viec](b, ai, d);
  if (r.ok && viec !== "mo" && viec !== "theoDoi" && !r.daNho) { d.log?.(`checklist: ${ai.ten} ${viec} ${b.kieu || b.kq || b.viec || b.nhom || ""}`); await capNhat(d, true); }
  return [r.loi ? 400 : 200, r];
}
