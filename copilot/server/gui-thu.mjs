// 01/12 thầy: GỬI THƯ bằng thayminhpiano@gmail.com cho học viên nhắn Messenger không tới (khoá Facebook, mất tài khoản).
// Thầy chốt: máy soạn sẵn, CSKH bấm 2 lần (Xác nhận → Gửi) rồi mới gửi. Bắt đầu từ Trợ lý trên Pancake khi Facebook báo gửi không tới. Gửi xong: trạng thái liên thông Trợ lý trên Pancake, người này không vào danh sách
// nhắc trả bài nữa tới khi có dấu hiệu đã khắc phục (học viên nhắn lại trên Pancake, hoặc CSKH bấm "Đã liên lạc lại").
//   Duyệt 1 (soan): kiểm người đang ở mục Liên hệ qua Gmail + hồ sơ có Gmail ⇒ giữ bản thư, trả mã duyệt. Chưa gửi gì.
//   Duyệt 2 (gui) : đúng mã duyệt, nội dung không đổi, cách lần 1 ít nhất 2 giây ⇒ gọi Apps Script (chạy bằng thayminhpiano) gửi.
// Gmail người nhận lấy từ HỒ SƠ (không nhận từ trình duyệt). Nhật ký có Gmail chỉ ghi data-private/gui-thu/nhat-ky.jsonl; log Terminal chỉ số đếm.
import crypto from "node:crypto";
import fs from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { danhSach, datLuat, ghiHoiAm, choHoiAm } from "./nhac-tra-bai.mjs";

const TM = join(dirname(fileURLToPath(import.meta.url)), "..", "data-private", "gui-thu");
const F_KHOA = join(TM, "khoa.txt"), F_DIA_CHI = join(TM, "dia-chi.txt"), F_NK = join(TM, "nhat-ky.jsonl");
export const GUI_TU = "thayminhpiano@gmail.com";
const CHO = new Map(); // mã duyệt ⇒ bản thư chờ duyệt lần 2 (mất khi khởi động lại máy chủ: CSKH duyệt lại từ đầu)
const HET_CHO = 30 * 60e3, CACH_TOI_THIEU = 2000;
// 15/12 Uỷ ban đợt 4 mục 4: Google chậm thì một lần gửi có thể chạy quá 4 phút (3 lần × 90 giây) trong khi khung đã thôi chờ.
// DANG_GUI: khoá người này khi lệnh gửi còn chạy (không xác nhận, không gửi thêm). CHUA_RO: lần gửi trước không rõ đã đi chưa
// ⇒ muốn gửi lại phải nói rõ đã xem hộp Đã gửi (`daXem`), trong 30 phút.
const DANG_GUI = new Map(), CHUA_RO = new Map();
const DANG_GUI_LOI = "Thư trước cho người này còn đang gửi. Chưa gửi thêm; chờ có kết quả rồi tải lại.";
const CHUA_RO_LOI = "Lần gửi trước chưa rõ thư đã đi chưa. Xem hộp Đã gửi của thayminhpiano trước khi thử lại.";
const chuaRoGan = (conv) => { const l = CHUA_RO.get(conv); return l && Date.now() - l < HET_CHO; };

export const daNoi = () => fs.existsSync(F_DIA_CHI) && fs.existsSync(F_KHOA);
const bam = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 16);
const nk = (o) => { try { fs.mkdirSync(TM, { recursive: true }); fs.appendFileSync(F_NK, JSON.stringify({ luc: new Date().toISOString(), ...o }) + "\n"); } catch {} };

// cho phép thay đường gọi khi chạy thử (tests), mặc định gọi Apps Script thật
let goi = goiThat;
export const _datGoi = (f) => { goi = f || goiThat; };
async function goiThat(lenh) {
  if (!daNoi()) return { loi: "Chưa nối Gmail thayminhpiano (thiếu dia-chi.txt). Tạm dùng nút Mở Gmail." };
  const khoa = fs.readFileSync(F_KHOA, "utf8").trim(), url = fs.readFileSync(F_DIA_CHI, "utf8").trim();
  const than = JSON.stringify({ ...lenh, luc: Date.now() }), ky = crypto.createHmac("sha256", khoa).update(than).digest("hex");
  // Google đôi lúc trả trang lỗi (404 / "lỗi đọc bộ nhớ") thay vì kết quả ⇒ thử lại tối đa 3 lần. An toàn với lệnh gửi:
  // Apps Script nhớ mã lệnh (id), lần gọi sau cùng mã chỉ trả lại kết quả cũ, không gửi thư thứ hai.
  for (let lan = 1; ; lan++) {
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ than, ky }), redirect: "follow", signal: AbortSignal.timeout(90e3) });
      const t = await r.text();
      if (t.trim().startsWith("{")) return JSON.parse(t);
      if (lan >= 3) return { loi: "Google đang trả lỗi khi gọi Apps Script (đã thử 3 lần). Thử lại sau ít phút." };
    } catch (e) {
      return { loi: e?.name === "TimeoutError" ? "Gmail chờ quá lâu. Chưa chắc đã gửi: mở mục Đã gửi của thayminhpiano xem trước khi gửi lại." : "Không gọi được Apps Script gửi thư." };
    }
    await new Promise((ok) => setTimeout(ok, 2500 * lan));
  }
}

const timNguoi = (conv) => danhSach().ds.find((x) => x.conv === conv);
// Thư mẫu CSKH vẫn gửi tay (ảnh thầy đưa 01/12), đổi tên + cách xưng theo hồ sơ / Pancake.
export const TIEU_DE = "THẦY MINH PIANO THÔNG BÁO ĐẾN HỌC VIÊN";
export function mauThu(ten, xh) {
  const b = { chi: "chị" }[xh] || xh || "em", B = b[0].toUpperCase() + b.slice(1), t = String(ten || "").trim();
  return `Thầy Minh thân chào ${t ? "học viên " + t : b},\n\nHiện tại, thầy không thể nhắn tin và liên lạc với tài khoản Messenger của ${b} như bình thường.\nĐiều này có thể khiến tin nhắn của ${b} không được phản hồi kịp thời. ${B} vui lòng kiểm tra lại hội thoại giữa thầy và ${b}, xem liệu mình có vô tình chặn tin nhắn từ thầy hay khóa Facebook không nha.\n\nThầy mong sớm nhận được phản hồi từ ${b} qua luồng email này để giải quyết vấn đề nhé.\n\nThân mến!\nThầy Minh Piano`;
}

export function soanThu(b, log) {
  const conv = String(b?.conv || ""); if (!/^\d+_\d+$/.test(conv)) return { loi: "Thiếu hội thoại." };
  const ai = String(b.ai || "").slice(0, 40) || "CSKH";
  // b.xem: Trợ lý xin bản thư soạn sẵn để hiện cho CSKH đọc (chưa giữ gì, chưa gửi gì)
  if (b.xem) { const y = timNguoi(conv); if (!y?.gmail) return { loi: "Người này chưa ở mục Liên hệ qua Gmail." }; if (!y.gm) return { loi: "Hồ sơ chưa có Gmail của học viên." }; return { ok: true, to: y.gm, tu: GUI_TU, su: TIEU_DE, body: mauThu(y.ten, y.xung), noi: daNoi() }; }
  const su = String(b.su || "").trim(), than = String(b.body || "").replace(/\r\n/g, "\n");
  if (!su || su.length > 200) return { loi: "Tiêu đề trống hoặc quá dài." };
  if (!than.trim() || than.length > 6000) return { loi: "Nội dung thư trống hoặc quá dài." };
  const x = timNguoi(conv);
  if (!x?.gmail) return { loi: "Người này chưa ở mục Liên hệ qua Gmail." };
  if (!x.gm) return { loi: "Hồ sơ chưa có Gmail của học viên." };
  if (DANG_GUI.has(conv)) return { loi: DANG_GUI_LOI, dangGui: true };
  if (chuaRoGan(conv) && !b.daXem) return { loi: CHUA_RO_LOI, chuaRo: true };
  const gan = x.gmail.thu.at(-1);
  if (gan && gan.luc && Date.now() - gan.luc < 10 * 60e3) return { loi: "Vừa gửi thư cho người này chưa tới 10 phút." };
  for (const [k, v] of CHO) if (v.conv === conv || Date.now() - v.luc1 > HET_CHO) CHO.delete(k); // mỗi người một bản chờ
  const id = crypto.randomBytes(10).toString("hex");
  CHO.set(id, { conv, to: x.gm, su, than, ai1: ai, luc1: Date.now(), h: bam(su + "\n" + than) });
  log?.(`gửi thư: ${ai} xác nhận (1 thư, chưa gửi)`);
  return { ok: true, id, to: x.gm, tu: GUI_TU, h: bam(su + "\n" + than), noi: daNoi() };
}

export async function guiThu(b, log) {
  const id = String(b?.id || ""), v = CHO.get(id), ai = String(b?.ai || "").slice(0, 40) || "CSKH";
  if (!v) return { loi: "Bản xác nhận đã hết hạn hoặc máy chủ vừa khởi động lại. Bấm Xác nhận lại." };
  if (v.conv !== String(b.conv || "")) return { loi: "Mã duyệt không khớp người này." };
  if (String(b.h || "") !== v.h) return { loi: "Nội dung đã đổi sau khi xác nhận. Bấm Xác nhận lại." };
  if (Date.now() - v.luc1 < CACH_TOI_THIEU) return { loi: "Đọc lại thư một chút rồi mới bấm Gửi." };
  if (Date.now() - v.luc1 > HET_CHO) { CHO.delete(id); return { loi: "Bản xác nhận quá 30 phút. Bấm Xác nhận lại." }; }
  const x = timNguoi(v.conv);
  if (!x?.gmail || x.gm !== v.to) { CHO.delete(id); return { loi: "Trạng thái người này vừa đổi (đã liên lạc lại hoặc đổi Gmail). Tải lại trang." }; }
  CHO.delete(id); // dùng một lần: bấm lặp không gửi hai thư
  if (DANG_GUI.has(v.conv)) return { loi: DANG_GUI_LOI, dangGui: true };
  DANG_GUI.set(v.conv, Date.now());
  CHUA_RO.delete(v.conv);
  let kq;
  try { kq = await goi({ hanh: "gui", id, to: v.to, su: v.su, body: v.than }); }
  catch (e) { kq = { loi: "Không gọi được Apps Script gửi thư." }; }
  finally { DANG_GUI.delete(v.conv); }
  nk({ viec: "gui", conv: v.conv, to: v.to, su: v.su, ai1: v.ai1, ai2: ai, kq: kq.loi ? { loi: kq.loi } : { thread: kq.thread, con: kq.con } });
  if (kq.loi) {
    log?.(`gửi thư: lỗi · ${String(kq.loi).slice(0, 80)}`);
    if (/^Chưa nối Gmail/.test(kq.loi)) return { loi: kq.loi }; // chưa gọi Google: chắc chắn chưa gửi
    CHUA_RO.set(v.conv, Date.now()); // đã gọi Google mà lỗi hay chờ lâu: có thể thư đã đi
    return { loi: `${CHUA_RO_LOI} (${kq.loi})`, chuaRo: true };
  }
  const r = datLuat({ conv: v.conv, loai: "gmail_gui", ai, d1: v.ai1, thread: kq.thread, may: true, lydo: `Xác nhận: ${v.ai1} · Gửi: ${ai}` });
  log?.(`gửi thư: ${ai} bấm Gửi · đã gửi 1 thư từ ${GUI_TU}${kq.con != null ? ` · hôm nay còn ${kq.con}` : ""}`);
  return r.loi ? { ok: true, canh: "Đã gửi thư nhưng chưa ghi được trạng thái: " + r.loi } : { ok: true, con: kq.con ?? null };
}

export const _xoaTrangThaiGui = () => { DANG_GUI.clear(); CHUA_RO.clear(); CHO.clear(); };

export async function hanGui() { const k = await goi({ hanh: "han" }); return k.loi ? k : { ok: true, tk: k.tk, con: k.con }; }

// Xem học viên đã trả lời thư chưa: chỉ lấy NGÀY + SỐ thư, không lấy nội dung. 30 phút/lần, chỉ khi có người chờ hồi âm.
let dangXem = false;
export async function xemHoiAm(log) {
  if (dangXem || !daNoi()) return; const ds = choHoiAm(); if (!ds.length) return;
  dangXem = true;
  try {
    const k = await goi({ hanh: "hoiAm", ds });
    if (k.loi) { log?.(`gửi thư: xem hồi âm lỗi · ${String(k.loi).slice(0, 80)}`); return; }
    const moi = ghiHoiAm(k.ra || {});
    if (moi) log?.(`gửi thư: ${moi} học viên vừa trả lời thư`);
  } finally { dangXem = false; }
}
export function batXemHoiAm(log) { setTimeout(() => xemHoiAm(log), 60e3).unref?.(); setInterval(() => xemHoiAm(log), 30 * 60e3).unref?.(); }
