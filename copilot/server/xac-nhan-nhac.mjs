// 30/11 thầy: "bấm tay thì không khác gì tự đánh trống tự vỗ tay, quản lý khó audit" ⇒ MÁY TỰ XÁC NHẬN mọi việc nhắc của CSKH
// (Nhắc kích hoạt, Nhắc học, Nhắc 1, Nhắc 2, Hết bảo lưu) bằng cách đọc hội thoại Pancake (CHỈ ĐỌC, không gửi, không đổi trạng thái đọc).
// Cách nhận ra tin nhắc, theo thứ tự:
//   1) Câu mẫu thật trên Pancake (/hhbl, /nhac1…, /nhac2…) ⇒ chắc chắn ("câu mẫu").
//   2) Tin nhân viên có từ khoá đúng việc (hết hạn, bảo lưu, kích hoạt…) ⇒ "từ khoá".
//   3) Nhân viên có nhắn trong khoảng ngày đó nhưng không khớp ⇒ AI đọc các tin đó và trả lời có phải tin nhắc không ("AI đọc").
// Mỗi kết quả giữ BẰNG CHỨNG: ngày tin, người gửi, cách nhận ra, lý do — để quản lý kiểm lại. Không lưu chữ tin nhắn.
// Ghi data-private/ho-so-hoc-vien/xac-nhan-nhac.json (web Hồ sơ tự đọc). Chạy 07:00–22:30, 30 phút một lần.
import { theCoWeb } from "../lib/bao-luu-the.mjs"; // 14/12: bảo lưu nhập trên web cũng tính, không chờ sheet
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { layTinNhan } from "./pancake.mjs";
import { goiAI } from "../lib/ai.mjs";
import { laTinMay } from "../lib/dau-hieu-nhac.mjs";

const D_HS = new URL("../data-private/ho-so-hoc-vien/", import.meta.url);
const P = fileURLToPath(new URL("xac-nhan-nhac.json", D_HS));
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / 864e5);
const hom = () => ngayVN(Date.now());
const ms = (u) => Date.parse(String(u).replace(/(\.\d+)?$/, "Z"));
const d2 = (n) => String(n).padStart(2, "0");
const fNg = (n) => { const d = new Date(n * 864e5); return `${d2(d.getUTCDate())}/${d2(d.getUTCMonth() + 1)}`; };
const phang = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/<[^>]+>/g, " ").replace(/[^a-z0-9/]+/g, " ").trim();
const docJ = (u, mac) => { try { return JSON.parse(fs.readFileSync(u)); } catch { return mac; } };

// Câu mẫu thật (đọc từ phím tắt Pancake 27/11) và từ khoá theo việc.
const MAU = {
  l1: /con (1|mot) tuan nua .{0,60}ket thuc khoa|khong nhan (duoc|dc) clip tra bai nao/,
  l2: /hom nay la ngay het han khoa hoc|viec hoc online con nhieu bat cap/,
  bl: /thong bao het han bao luu|thoi han bao luu cua/,
  hoc: /bat dau tu video bai hoc 1|chao mung .{0,40}khoa hoc/,
  kh: /kich hoat khoa hoc/,
};
const TU = {
  l1: /het han|gia han|ket thuc khoa|han hoc|con 7 ngay|con 1 tuan/,
  l2: /het han|gia han|ket thuc khoa|han hoc|bang danh gia/,
  bl: /bao luu|hoc lai|quay lai hoc/,
  hoc: /bat dau|lich hoc|vao hoc|bai hoc 1|kich hoat/,
  kh: /kich hoat|bat dau hoc|6 thang/,
};
const TEN = { kh: "Nhắc kích hoạt khoá học (sắp hết hạn 6 tháng để bắt đầu)", hoc: "Nhắc học viên bắt đầu học đúng ngày hẹn", l1: "Nhắc lần 1: còn 1 tuần nữa khoá học kết thúc", l2: "Nhắc lần 2: hôm nay khoá học hết hạn, mời gia hạn", bl: "Báo học viên đã hết bảo lưu, mời học lại" };
const CACH = { mau: "câu mẫu", tu: "từ khoá", ai: "AI đọc", hv: "học viên tự gửi bài" };

// Việc của từng khoá trong ngày D — đúng quy tắc web Hồ sơ (viecNgay).
const D_ = (n) => new Date(n * 864e5), dn = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
const hanKH = (rd) => { const d = D_(rd), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1 + 6, yy = y + Math.floor((m - 1) / 12), mm = (m - 1) % 12 + 1, cuoi = new Date(Date.UTC(yy, mm, 0)).getUTCDate(); return dn(yy, mm, Math.min(d.getUTCDate(), cuoi)); };
const dauThang = (n) => { const d = D_(n); return dn(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); };
function viecNgay(x, D) {
  const out = [];
  if (x.sd == null && x.rd != null) { const hk = hanKH(x.rd); if (dauThang(hk) === D) out.push({ key: "kh@" + hk, loai: "kh" }); }
  if (x.sd === D && x.rd != null && x.sd - x.rd >= 3) out.push({ key: "hoc", loai: "hoc" });
  if (x.ed != null && x.sd != null) { if (x.ed - 7 === D) out.push({ key: "l1@" + x.ed, loai: "l1" }); if (x.ed === D) out.push({ key: "l2@" + x.ed, loai: "l2" }); }
  dotBL(x).forEach(([, e], i) => { if (e === D) out.push({ key: "bl" + i, loai: "bl" }); });
  return out;
}

// 04/12 thầy: đánh số đợt bảo lưu (bl0, bl1…) theo THỨ TỰ SHEET như web Hồ sơ và Trợ lý (blg), không theo thứ tự đã xếp (bl).
export const dotBL = (x) => x.blg || x.bl || [];
/** Dấu cũ đánh số theo thứ tự đã xếp: chuyển về đúng số đợt (theo ngày kết thúc D), không chuyển được thì bỏ để máy đọc lại. */
export function chuanSoDot(ds, the) {
  let doi = 0;
  for (const [id, v] of Object.entries(ds)) {
    const [ma, k] = id.split("|"), x = the[ma]; if (!x?.blg || !/^bl\d+$/.test(k) || v.D == null) continue;
    const dot = dotBL(x); if (dot[+k.slice(2)]?.[1] === v.D) continue;
    const j = dot.findIndex(([, e]) => e === v.D), moi = j >= 0 ? ma + "|bl" + j : null;
    delete ds[id]; doi++;
    if (moi && !(ds[moi]?.tt === "xanh")) ds[moi] = v;
  }
  return doi;
}
const NGAY_LUI = 8; // xét việc từ 8 ngày trước tới hôm nay (đủ cho mục Còn tồn)
async function xet(viec, list, T, log, ai) {
  const tu = viec.D - 1, nv = list.filter((m) => m.vai === "gv" && !laTinMay(m.nguoi) && ngayVN(ms(m.utc)) >= tu && ngayVN(ms(m.utc)) <= T);
  for (const [cach, bo] of [["mau", MAU], ["tu", TU]]) {
    const m = nv.find((z) => bo[viec.loai].test(phang(z.text)));
    if (m) return { tt: "xanh", ngay: ngayVN(ms(m.utc)), cach, nguoi: m.nguoi, ly: `Máy thấy tin ${CACH[cach]} ngày ${fNg(ngayVN(ms(m.utc)))}` };
    // 13/12 thầy: học viên đã gửi CLIP từ ngày bắt đầu học trở đi ⇒ việc Nhắc bắt đầu học tự tính xong, ghi rõ lý do là clip (không ghi CSKH đã nhắc).
    // Xét ngay sau câu mẫu, trước từ khoá / AI: tin sửa bài hay có chữ "bắt đầu", dễ nhận nhầm là tin nhắc. Chỉ nhắn tin, chưa có clip ⇒ vẫn tồn.
    if (cach === "mau" && viec.loai === "hoc") {
      const c = list.filter((z) => z.vai === "hv" && z.clip).map((z) => ngayVN(ms(z.utc))).filter((n) => n >= viec.D).sort((x, y) => x - y)[0];
      if (c != null) return { tt: "xanh", ngay: c, cach: "hv", ly: `Học viên đã gửi clip ngày ${fNg(c)}, không cần nhắc` };
    }
  }
  // 12/12 thầy: học viên TỰ GỬI BÀI (clip) ĐÚNG NGÀY hết bảo lưu ⇒ việc Hết bảo lưu coi là ĐÃ HOÀN THÀNH (vẫn hiện trong danh sách, không bay mất), CSKH không cần nhắc.
  // Chỉ đúng ngày đó: gửi sớm hơn thì GV hỏi huỷ / cắt ngắn kỳ bảo lưu (hồ sơ đổi, tag tự gỡ); học viên không đồng ý thì kỳ vẫn giữ, tới ngày CSKH nhắc như thường.
  if (viec.loai === "bl") {
    const c = list.find((z) => z.vai === "hv" && z.clip && ngayVN(ms(z.utc)) === viec.D);
    if (c) return { tt: "xanh", ngay: viec.D, cach: "hv", ly: `Học viên tự gửi bài đúng ngày hết bảo lưu ${fNg(viec.D)}, không cần nhắc` };
  }
  const coChu = nv.filter((m) => phang(m.text).length >= 20);
  if (coChu.length && ai.con > 0) {
    ai.con--;
    const ds = coChu.slice(0, 6).map((m, i) => `[${i + 1}] ${fNg(ngayVN(ms(m.utc)))}: ${String(m.text).replace(/\s+/g, " ").slice(0, 400)}`).join("\n");
    try {
      const r = await goiAI("hoiNhanh", `Lớp piano online. Việc CSKH cần làm với học viên này: "${TEN[viec.loai]}" (ngày ${fNg(viec.D)}).
Dưới đây là các tin nhân viên đã gửi học viên từ ngày ${fNg(tu)}. Tin nào là tin làm ĐÚNG việc trên (không tính tin nhắc trả bài, tin sửa bài, tin việc khác)?
${ds}
Trả về DUY NHẤT JSON: {"co":true|false,"tin":<số thứ tự tin, 0 nếu không có>,"ly":"<≤12 chữ, không nêu tên người>"}`, { maxTokens: 200, choGiay: 60 });
      ai.usd += r.usd || 0;
      const k = JSON.parse(String(r.text).replace(/^```(json)?|```$/g, "").trim());
      const m = k.co && coChu[(k.tin | 0) - 1];
      if (m) return { tt: "xanh", ngay: ngayVN(ms(m.utc)), cach: "ai", nguoi: m.nguoi, ly: `AI đọc tin ngày ${fNg(ngayVN(ms(m.utc)))}: ${String(k.ly || "").slice(0, 80)}` };
      return { tt: T <= viec.D ? "cho" : "do", ly: `Có ${coChu.length} tin nhân viên, AI đọc: không phải tin nhắc` + (k.ly ? ` (${String(k.ly).slice(0, 60)})` : ""), ai: 1 };
    } catch (e) { log("xác nhận nhắc: AI lỗi " + String(e.message || e).slice(0, 60)); }
  }
  if (T <= viec.D) return { tt: "cho", ly: "Chưa thấy tin, máy sẽ đọc lại" };
  return { tt: coChu.length ? "vang" : "do", ly: coChu.length ? `Có ${coChu.length} tin nhân viên, chưa rõ là tin nhắc` : "Chưa thấy tin nhắc nào" };
}

let dangChay = false;
export async function chayMot(log = () => {}, { aiToiDa = 40, chiMa = null } = {}) {
  if (dangChay) return null; dangChay = true;
  try {
    const T = hom(), the = theCoWeb(docJ(new URL("the-hoc-vien.json", D_HS), { the: {} }).the), noi = docJ(new URL("noi-pancake.json", D_HS), {});
    const cu = docJ(P, { ds: {} }), ds = cu.ds || {}, ai = { con: aiToiDa, usd: 0 };
    const doiSo = chuanSoDot(ds, the); if (doiSo) log(`xác nhận nhắc: chỉnh số đợt bảo lưu cho ${doiSo} dấu cũ (theo thứ tự sheet)`);
    const viec = [];
    for (const [ma, x] of Object.entries(the)) if (!chiMa || ma === chiMa) for (let D = T - NGAY_LUI; D <= T; D++) for (const v of viecNgay(x, D)) viec.push({ ma, ...v, D, n: noi[ma] || noi[ma.split(" ")[0]] });
    const theoConv = new Map(); let doc = 0, moi = 0;
    for (const v of viec) {
      const id = v.ma + "|" + v.key, c = ds[id];
      if (c && c.tt === "xanh") continue;
      if (!v.n || v.n.page !== "LON") { ds[id] = { tt: "xam", ly: v.n ? "Hội thoại ở page nhỏ, máy chưa đọc" : "Chưa nối được hội thoại Pancake", luc: Date.now(), D: v.D }; continue; }
      if (!chiMa && c && c.luc && Date.now() - c.luc < (v.D === T ? 25 : 85) * 60e3) continue; // đọc lại: việc hôm nay 30 phút, việc cũ ~90 phút
      if (!theoConv.has(v.n.conv)) theoConv.set(v.n.conv, []); theoConv.get(v.n.conv).push(v);
    }
    for (const [conv, vs] of theoConv) {
      let list; try { ({ list } = await layTinNhan(conv, 90)); doc++; } catch { continue; }
      for (const v of vs) { const r = await xet(v, list, T, log, ai); const id = v.ma + "|" + v.key; if (r.tt === "xanh" && ds[id]?.tt !== "xanh") moi++; ds[id] = { ...r, luc: Date.now(), D: v.D, loai: v.loai }; }
    }
    for (const [id, x] of Object.entries(ds)) if (x.D != null && x.D < T - 45) delete ds[id]; // giữ 45 ngày
    const o = { luc: Date.now(), ngay: T, ds };
    fs.writeFileSync(P + ".tam", JSON.stringify(o)); fs.renameSync(P + ".tam", P);
    if (!chiMa || moi) log(`xác nhận nhắc${chiMa ? " (sau xác nhận tay)" : ""}: đọc ${doc} hội thoại, máy xác nhận thêm ${moi} việc${ai.usd ? `, AI $${ai.usd.toFixed(3)}` : ""}`);
    return { doc, moi, usd: ai.usd, tong: Object.keys(ds).length };
  } finally { dangChay = false; }
}

// 30/11 thầy: có người xác nhận tay ⇒ máy đọc lại NGAY hội thoại đó để tìm bằng chứng (đang chạy lượt chung thì lượt chung sẽ đọc).
export function kiemNgay(ma, log = () => {}) { setTimeout(() => chayMot(log, { aiToiDa: 3, chiMa: String(ma || "") }).catch(() => {}), 500); }
export function batXacNhan(log = () => {}) {
  const lan = async () => { const g = new Date(Date.now() + 7 * 3600e3), h = g.getUTCHours() + g.getUTCMinutes() / 60; if (h < 7 || h > 22.5) return; try { await chayMot(log); } catch (e) { log("xác nhận nhắc: lỗi " + String(e.message || e).slice(0, 80)); } };
  setTimeout(lan, 90e3).unref?.(); setInterval(lan, 30 * 60e3).unref?.();
}
