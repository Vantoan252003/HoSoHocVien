// 29/11 thầy: DANH SÁCH CẦN NHẮC TRẢ BÀI HÔM NAY (CSKH). Tính từ bộ đệm máy quét (scripts/ho-so/nhac-tra-bai.mjs, chỉ đọc Pancake)
// + trạng thái CSKH đánh dấu (data-private/nhac-tra-bai/trang-thai.json). Không gửi tin, không ghi gì vào Pancake.
// Luật (CSKH kể 29/11): học viên đang học, 5 ngày không tương tác ⇒ nhắc câu tiếp theo trong dãy của người đó; hết 35 câu quay lại câu 1.
//   - Chỉ hội thoại mang tag HỌC VIÊN + có hồ sơ đang chạy + có tin từ lúc đăng ký trở đi (thầy chốt 29/11).
//   - Mốc tính 5 ngày = lần tương tác cuối cùng trong hội thoại (tin của bất kỳ bên nào), như CSKH vẫn lọc trên Pancake (thầy chốt 29/11).
//   - Đến hạn mà chưa nhắc thì vẫn nằm trong danh sách (mục Tồn) tới khi được nhắc.
//   - "Không nhắc": CSKH đặt trên tool, hoặc ghi chú Pancake có dặn không nhắc ⇒ mục riêng, không điền câu được.
//   - "Nhắc giãn N ngày": thay 5 bằng N.
// 30/11 thầy + CSKH (phương án 1 + chạy lượt):
//   - KHOÁ: "Ngưng nhắc" (đặt trên tool, hoặc ghi chú Pancake dặn không nhắc) và "Tạm ngưng tới ngày…" (tool, hoặc ghi chú "ntb sau dd/mm").
//     Ai cũng đặt được (GV, CSKH, QL). Ngưng phải bấm Mở khoá; Tạm ngưng tới ngày tự mở, sau đó hiện bình thường. Mọi lần khoá/mở đều ghi lịch sử.
//   - ĐÃ NHẮC: máy tự nhận (máy quét): gửi đúng phím tắt ⇒ nhảy câu; câu riêng (tin đầu của nhân viên sau ≥5 ngày im) ⇒ không nhảy câu.
//   - LƯỢT: CSKH duyệt danh sách hôm nay trên web (phím tắt / câu riêng / bỏ qua) ⇒ khung Pancake mở lần lượt từng người, điền sẵn, người bấm gửi.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { dauHieu, cauGoi, timDauHieu, laCSKH } from "../lib/dau-hieu-nhac.mjs";
import { layTinNhan } from "./pancake.mjs";

const D = new URL("../data-private/nhac-tra-bai/", import.meta.url);
const D_HS = new URL("../data-private/ho-so-hoc-vien/", import.meta.url);
const P_TT = fileURLToPath(new URL("trang-thai.json", D));
const P_WEB = fileURLToPath(new URL("nhac-tra-bai.json", D_HS));
const HAN = 5, SO_CAU = 35;
// 01/12 thầy chốt: đã nhắc 5 lần liền mà học viên không đáp ⇒ NGƯNG câu mẫu (máy tự khoá, lý do ghi rõ). Số liệu nhiều năm: nhóm này chỉ 4% đáp lại.
// Học viên nhắn lại bất kỳ tin nào ⇒ máy tự mở. CSKH bấm "Mở khoá" (luật "van") ⇒ vẫn nhắc.
const NGUNG_SAU = 5;
const NGHI_SAU = 3, NGHI_NGAY = 14; // gợi ý chuyển Gmail: ≥3 lần nhắc chưa đáp và ≥14 ngày học viên không mở đọc tin
// Tên dãy theo cách CSKH gọi trong ghi chú Pancake (29/11): nt nữ trẻ, nat nam trẻ, ng nữ già, nag nam già, te trẻ em.
const DAY = { nt: "Nữ trẻ · em", nat: "Nam trẻ · em", ng: "Nữ già · chị", nag: "Nam già · anh", te: "Trẻ em · con" };
const XH_DAY = { chi: "ng", anh: "nag", con: "te", em: "nt" };
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / 864e5);
const hom = () => ngayVN(Date.now());
const d2 = (n) => String(n).padStart(2, "0");
const fNg = (n) => { const d = new Date(n * 864e5); return `${d2(d.getUTCDate())}/${d2(d.getUTCMonth() + 1)}`; };

const nho = new Map();
// 01/12: số phiên — đổi mỗi lần trạng thái đổi; Trợ lý trên Pancake hỏi số này mỗi 15 giây, đổi thì tải lại ngay (gửi thư xong thấy liền).
let PHIEN = Date.now();
export const phienNTB = () => { let m = 0; try { m = fs.statSync(fileURLToPath(new URL("bo-dem.json", D))).mtimeMs; } catch {} return { v: PHIEN + ":" + Math.round(m) }; };
function docJson(url, mac) { const p = fileURLToPath(url); try { const t = fs.statSync(p).mtimeMs; const c = nho.get(p); if (c && c.t === t) return c.v; const v = JSON.parse(fs.readFileSync(p)); nho.set(p, { t, v }); return v; } catch { return mac; } }
const docTT = () => { try { return JSON.parse(fs.readFileSync(P_TT)); } catch { return { nhac: {}, luat: {}, day: {} }; } };
const ghiTT = (tt) => { PHIEN++; fs.mkdirSync(fileURLToPath(D), { recursive: true }); fs.writeFileSync(P_TT + ".tam", JSON.stringify(tt)); fs.renameSync(P_TT + ".tam", P_TT); };

function dangHoc() {
  const the = docJson(new URL("the-hoc-vien.json", D_HS), { the: {} }).the, noi = docJson(new URL("noi-pancake.json", D_HS), {});
  const T = hom(), ra = new Map();
  for (const [ma, x] of Object.entries(the)) {
    const n = noi[ma]; if (!n || n.page !== "LON" || x.sd == null) continue;
    if (!(x.sd <= T && T <= x.ed) || (x.bl || []).some(([s, e]) => s <= T && T < e)) continue;
    const o = ra.get(n.conv) || { ma: [], sd: x.sd, ed: x.ed, rd: x.rd ?? x.sd, gt: n.gender || null, gm: null }; o.ma.push(ma); o.gm ||= x.gm || null; o.sd = Math.min(o.sd, x.sd); o.ed = Math.max(o.ed, x.ed); o.rd = Math.min(o.rd, x.rd ?? x.sd); ra.set(n.conv, o);
  }
  return ra;
}

// 30/11 thầy: CHỨNG CỨ cho màn duyệt (CSKH duyệt không cần mở Pancake).
//   dh  = dấu hiệu nên xem tay (từ máy quét: mã + ngày, không có chữ), chỉ tính khi còn mới và học viên CHƯA gửi clip sau đó.
//   an  = một câu "vì sao an toàn" cho người không có dấu hiệu (tin cuối là gì, của ai, mấy ngày).
//   ev  = 5 sự kiện gần nhất để vẽ dòng thời gian.
const AI_TEN = { hv: "HV", cs: "CSKH", gv: "GV" };
const VIEC_TEN = { mau: "nhắc mẫu", clip: "gửi clip", anh: "gửi ảnh", tim: "thả tim", hoi: "hỏi", tin: "nhắn" };
const HAN_DH = { do: 30, vang: 14 };
// 01/12: trạng thái thư Gmail cho web + Trợ lý. hoi = học viên trả lời thư (chỉ ngày + số thư) sau lần gửi cuối.
function gmRa(g, T) {
  const thu = (g.thu || []).map((t) => ({ ai: t.ai, d1: t.d1 || null, may: !!t.may, luc: t.luc, ngay: fNg(ngayVN(t.luc)), n: T - ngayVN(t.luc) }));
  const cuoi = thu.at(-1), hoi = g.hoi && cuoi && g.hoi.luc > cuoi.luc ? { ngay: fNg(ngayVN(g.hoi.luc)), n: g.hoi.n, cach: T - ngayVN(g.hoi.luc) } : null;
  return { thu, tu: fNg(ngayVN(g.luc)), hoi };
}
function chungCu(o, T) {
  const ev0 = (o.ev || []).slice().sort((a, b) => b.ms - a.ms), dh = [];
  // ảnh đi kèm câu mẫu (phím tắt điền cả chữ lẫn ảnh) ⇒ gộp vào câu mẫu
  const ev = ev0.filter((e) => !(e.k === "anh" && e.ai !== "hv" && ev0.some((x) => x.k === "mau" && Math.abs(x.ms - e.ms) < 180e3)));
  const clipSau = (ms) => ev.some((e) => e.ai === "hv" && e.k === "clip" && e.ms > ms);
  const da = new Set();
  for (const d of (o.dh || []).slice().sort((a, b) => b.ms - a.ms)) {
    const def = dauHieu(d.ma); if (!def || da.has(d.ma)) continue;
    const n = T - ngayVN(d.ms); if (n > (d.ma === "phien_nhac" ? 60 : HAN_DH[def.muc])) continue;
    if (d.ma !== "phien_nhac" && clipSau(d.ms)) continue;
    da.add(d.ma); dh.push({ ma: d.ma, nhan: def.nhan, muc: def.muc, n, ai: AI_TEN[d.ai] || "", goi: cauGoi(d.ma, o.xh), viec: def.viec });
  }
  const c = ev[0];
  if (c && c.ai === "hv" && c.k === "clip") dh.push({ ma: "cho_gv", nhan: "HV đã gửi bài, chưa ai sửa", muc: "do", n: T - ngayVN(c.ms), ai: "HV", goi: null, viec: "bao_gv" });
  else if (c && c.ai === "hv" && c.k === "hoi") dh.push({ ma: "hv_hoi", nhan: "HV hỏi, chưa ai trả lời", muc: "do", n: T - ngayVN(c.ms), ai: "HV", goi: null, viec: null });
  // 01/12: máy quét đếm sẵn số ngày đã nhắc kể từ lần cuối HV nhắn (o.kd.n); bộ đệm đời cũ chưa có thì đếm tạm trên 8 sự kiện gần nhất.
  let lien = 0; if (o.kd) lien = o.kd.n || 0; else for (const e of ev) { if (e.ai === "hv") break; if (e.k === "mau") lien++; }
  if (lien >= NGUNG_SAU) dh.push({ ma: "nhac_lien", nhan: `Nhắc ${lien} lần chưa đáp`, muc: "vang", n: 0, ai: "", goi: null, viec: null });
  const moTa = (e) => `${AI_TEN[e.ai] || "?"} ${VIEC_TEN[e.k] || "nhắn"} · ${T - ngayVN(e.ms)} ngày`;
  const an = !ev.length ? null : "Tin cuối: " + moTa(ev[0]) + (ev[0].ai !== "hv" && ev.find((e) => e.ai === "hv") ? ` · HV lần cuối: ${VIEC_TEN[ev.find((e) => e.ai === "hv").k]} ${T - ngayVN(ev.find((e) => e.ai === "hv").ms)} ngày` : "");
  const an2 = an && lien >= 2 && lien < NGUNG_SAU ? an + ` · đã nhắc ${lien} lần chưa đáp` : an;
  return { lien, dh, an: an2, ev: ev.slice(0, 5).map((e) => ({ ai: AI_TEN[e.ai] || "?", k: e.k, n: T - ngayVN(e.ms) })) };
}

export function danhSach() {
  const T = hom(), dem = docJson(new URL("bo-dem.json", D), { hoi: {} }), tt = docTT(), act = dangHoc();
  // 29/11 thầy: chỉ học viên thật sự đang học — hội thoại phải mang tag HỌC VIÊN trên Pancake (máy quét đọc mỗi 30 phút).
  const tag = dem.tagHV ? new Set(dem.tagHV.ds) : null;
  if (tag) for (const c of [...act.keys()]) if (!tag.has(c)) act.delete(c);
  const ds = []; let chuaQuet = 0, noiNham = 0;
  for (const [conv, h] of act) {
    const o = dem.hoi[conv]; if (!o) { chuaQuet++; continue; }
    // Hội thoại im từ TRƯỚC ngày đăng ký khoá ⇒ nối nhầm (mã khoá cũ trùng số, ghi chú cũ) — bỏ, không nhắc.
    if (o.doc && h.rd != null && ngayVN(o.doc) < h.rd - 3) { noiNham++; continue; }
    const tay = tt.nhac?.[conv], luat = tt.luat?.[conv];
    // lần nhắc theo mẫu gần nhất (máy thấy trên Pancake, hoặc CSKH đánh dấu) — để biết câu tiếp theo
    const mauTay = tay && !tay.rieng && tay.i ? { ms: tay.ms, i: tay.i, s: tay.s } : null;
    // + số câu CSKH tự ghi trong ghi chú Pancake ("nữ trẻ' 21") — chỉ dùng để biết dãy/số câu, không coi là ngày nhắc.
    const mau = [o.nh && { ms: o.nh.ms, i: o.nh.i, ds: o.nh.ds }, mauTay, o.gc && { ms: o.gc.ms, i: o.gc.i, s: o.gc.s }].filter(Boolean).sort((a, b) => b.ms - a.ms)[0] || null;
    const lanNhac = Math.max(o.nh?.ms || 0, tay?.ms || 0, o.rieng?.ms || 0);
    const moc = Math.max(o.doc ? ngayVN(o.doc) : 0, o.hv ? ngayVN(o.hv) : 0, lanNhac ? ngayVN(lanNhac) : 0);
    const han = luat?.loai === "gian" ? luat.ngay : HAN, im = T - moc;
    const ghiKhong = (o.khong || []).length > 0 && luat?.loai !== "van";
    const hen = o.hen && o.hen > T && luat?.loai !== "van" ? o.hen : null; // ghi chú "ntb sau 21/11"
    const tam = luat?.loai === "tam" && luat.den > T ? luat : null;
    // 01/12 thầy: nhắn Messenger không tới (khoá Facebook, mất tài khoản) ⇒ CSKH chuyển sang LIÊN HỆ QUA GMAIL: ra khỏi danh sách nhắc, vào mục riêng.
    //   Học viên nhắn lại trên Pancake sau lúc chuyển ⇒ máy tự đưa về danh sách thường.
    const gmL = luat?.loai === "gmail" && !(o.hv && o.hv > luat.luc) ? luat : null;
    const khoa0 = luat?.loai === "khong" ? { loai: "ngung", nguon: "tool", ai: luat.ai, luc: luat.luc, lydo: luat.lydo || "" }
      : gmL ? { loai: "ngung", nguon: "gmail", ai: gmL.ai, luc: gmL.luc, lydo: gmL.lydo || "" }
      : tam ? { loai: "tam", nguon: "tool", den: fNg(tam.den), ai: tam.ai, luc: tam.luc, lydo: tam.lydo || "" }
      : ghiKhong ? { loai: "ngung", nguon: "gc", lydo: o.khong.at(-1) }
      : hen ? { loai: "tam", nguon: "gc", den: fNg(hen), lydo: "Ghi chú Pancake hẹn nhắc sau " + fNg(hen) } : null;
    const cc = chungCu(o, T);
    // Máy gợi ý chuyển Gmail: đã nhắc ≥3 lần chưa đáp VÀ học viên không mở đọc tin từ ≥14 ngày (Pancake ghi lần cuối HV đọc), lần nhắc cuối chưa được đọc.
    const docN = o.wm ? T - ngayVN(o.wm) : null;
    if (!gmL && luat?.loai !== "van" && luat?.loai !== "khong" && cc.lien >= NGHI_SAU && docN != null && docN >= NGHI_NGAY && o.nh && o.wm < o.nh.ms)
      cc.dh.unshift({ ma: "khong_doc", nhan: `Không mở tin ${docN} ngày`, muc: "do", n: 0, ai: "", goi: null, viec: "gmail" });
    const khoa5 = !khoa0 && cc.lien >= NGUNG_SAU && luat?.loai !== "van" ? { loai: "ngung", nguon: "may", ai: "Máy", lydo: `Đã nhắc ${cc.lien} lần chưa đáp` } : null;
    const khoa = khoa0 || khoa5;
    const khong = !!khoa;
    const homNay = lanNhac && ngayVN(lanNhac) === T;
    const cuoiLa = lanNhac === (o.rieng?.ms || -1) ? "rieng" : lanNhac === (tay?.ms || -1) ? "tay" : "mau";
    const xhDay = o.xh === "em" ? (h.gt === "male" ? "nat" : "nt") : XH_DAY[o.xh];
    let nhom = null;
    if (khong) nhom = "khong";
    else if (homNay) nhom = "da";
    else if (im >= han) nhom = im === han ? "nay" : "ton";
    else nhom = "chua"; // chưa tới hạn: khung Pancake vẫn cần biết để hiện "còn N ngày"

    const goiY = tt.day?.[conv] || (mau?.s) || o.gc?.s || (mau?.ds?.length === 1 ? mau.ds[0] : null) || (mau?.ds?.includes(xhDay) ? xhDay : null) || xhDay || mau?.ds?.[0] || (h.gt === "male" ? "nat" : "nt");
    const i = homNay ? (mau?.i || 1) : mau ? (mau.i % SO_CAU) + 1 : 1;
    ds.push({
      ...cc, canh: cc.dh.map((d) => `${d.nhan}${d.n ? ` · ${d.n} ngày trước` : ""}`), xh: o.xh || null,
      conv, ma: h.ma, ten: o.ten || "", nhom, im, han, tre: Math.max(0, im - han),
      cau: { s: goiY, i, ma: goiY + i }, truoc: mau ? { i: mau.i, ngay: fNg(ngayVN(mau.ms)) } : null,
      hvCuoi: o.hv ? fNg(ngayVN(o.hv)) : null, hen: hen ? fNg(hen) : null, khongGC: luat?.loai === "van" ? [] : o.khong || [], gianGC: o.gian || [], luat: luat || null,
      kq: homNay ? { ai: cuoiLa === "tay" ? tay.ai : "máy thấy trên Pancake", rieng: cuoiLa === "rieng" || !!(cuoiLa === "tay" && tay.rieng), tuMay: cuoiLa !== "tay" } : null,
      khoa, ls: (tt.ls?.[conv] || []).slice(-4),
      docN, gm: gmL || cc.dh.some((d) => d.ma === "khong_doc") ? h.gm || null : undefined,
      gmail: gmL ? gmRa(gmL, T) : null,
    });
  }
  const thu = { ton: 0, nay: 1, da: 2, khong: 3, chua: 4 };
  ds.sort((a, b) => thu[a.nhom] - thu[b.nhom] || b.tre - a.tre || b.im - a.im || a.ten.localeCompare(b.ten));
  const dem2 = { nay: 0, ton: 0, da: 0, khong: 0, chua: 0 }; for (const x of ds) dem2[x.nhom]++;
  const luot = tt.luot?.ngay === T ? tt.luot : null;
  const guiMay = fs.existsSync(fileURLToPath(new URL("../data-private/gui-thu/dia-chi.txt", import.meta.url))); // 01/12: đã nối Apps Script gửi thư thayminhpiano
  return { ngay: T, ngayChu: fNg(T), dangHoc: act.size - noiNham, chuaQuet, noiNham, coTag: !!tag, quetLuc: dem.lanCuoi ? dem.lanCuoi * 1000 : null, dem: dem2, ds, day: DAY, luot, guiMay };
}

// Ghi bản cho web Hồ sơ (mở qua 127.0.0.1:8765 tự đọc lại). Chỉ trong data-private, không gửi đi đâu.
export function ghiChoWeb() { try { const r = danhSach(); fs.writeFileSync(P_WEB + ".tam", JSON.stringify({ luc: Date.now(), ...r })); fs.renameSync(P_WEB + ".tam", P_WEB); return r; } catch { return null; } }

export function danhDau(b) {
  const conv = String(b?.conv || ""); if (!/^\d+_\d+$/.test(conv)) return { loi: "Thiếu hội thoại." };
  const ai = String(b.ai || "").slice(0, 40) || "CSKH", tt = docTT(); tt.nhac ??= {};
  if (b.kq === "da") {
    const s = DAY[b.s] ? b.s : null, i = Number(b.i) >= 1 && Number(b.i) <= SO_CAU ? Number(b.i) : null;
    tt.nhac[conv] = { ms: Date.now(), ai, ...(b.rieng ? { rieng: true } : { s, i }) };
  } else if (b.kq === "chua") {
    const x = tt.nhac[conv]; if (x && ngayVN(x.ms) === hom()) delete tt.nhac[conv];
    else return { loi: "Lần nhắc hôm nay máy thấy trên Pancake (đã gửi thật), không bỏ đánh dấu được." };
  } else if (b.kq === "bo") {
    // 30/11 thầy (kẽ hở 1): chưa ghi nhận tin đã gửi mà sang người sau ⇒ phải có lý do; người đó vẫn nằm trong Còn tồn (không ghi đã nhắc).
    const lydo = String(b.lydo || "").trim().slice(0, 200), tu = !!b.tu;
    if (!lydo) return { loi: "Cần ghi lý do bỏ qua." };
    if (tt.luot?.ngay === hom()) (tt.luot.bo ??= {})[conv] = { ai, luc: Date.now(), lydo, tu };
    tt.ls ??= {}; (tt.ls[conv] ??= []).push({ luc: Date.now(), ai: tu ? "Máy" : ai, viec: tu ? "Máy bỏ khỏi lượt" : "Bỏ qua trong lượt", lydo }); tt.ls[conv] = tt.ls[conv].slice(-20);
  } else return { loi: "Thiếu kết quả." };
  ghiTT(tt); ghiChoWeb(); return { ok: true };
}

export function datLuat(b) {
  const conv = String(b?.conv || ""); if (!/^\d+_\d+$/.test(conv)) return { loi: "Thiếu hội thoại." };
  const ai = String(b.ai || "").slice(0, 40) || "CSKH", tt = docTT(); tt.luat ??= {}; tt.day ??= {};
  const cu = tt.luat[conv];
  if (b.loai === "xoa") delete tt.luat[conv];
  else if (b.loai === "tam") {
    const den = typeof b.den === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.den) ? Math.floor(Date.parse(b.den + "T00:00:00Z") / 864e5) : Math.round(Number(b.den));
    if (!(den > hom() && den <= hom() + 180)) return { loi: "Ngày mở lại phải sau hôm nay, tối đa 6 tháng." };
    tt.luat[conv] = { loai: "tam", den, ai, luc: Date.now(), lydo: String(b.lydo || "").slice(0, 200) };
  }
  // 01/12: "gmail" = chuyển sang liên hệ qua Gmail; "gmail_gui" = CSKH báo đã gửi thư (ghi thêm một lần gửi, giữ nguyên ngày chuyển).
  else if (b.loai === "gmail") tt.luat[conv] = { loai: "gmail", ai, luc: Date.now(), lydo: String(b.lydo || "").slice(0, 200), thu: cu?.loai === "gmail" ? cu.thu || [] : [] };
  else if (b.loai === "gmail_gui") {
    if (cu?.loai !== "gmail") return { loi: "Người này chưa chuyển sang liên hệ qua Gmail." };
    // may = máy gửi qua Apps Script thayminhpiano sau 2 lần duyệt (d1 = người duyệt lần 1); không có may = CSKH tự gửi trong Gmail rồi bấm Đã gửi
    const t = { ai, luc: Date.now() }; if (b.may) { t.may = true; t.d1 = String(b.d1 || "").slice(0, 40); if (/^[\w-]{6,40}$/.test(String(b.thread || ""))) t.thread = String(b.thread); }
    cu.thu = [...(cu.thu || []), t].slice(-10);
  }
  else if (b.loai === "khong" || b.loai === "van") tt.luat[conv] = { loai: b.loai, ai, luc: Date.now(), lydo: String(b.lydo || "").slice(0, 200) };
  else if (b.loai === "gian") { const n = Math.round(Number(b.ngay)); if (!(n >= 6 && n <= 60)) return { loi: "Số ngày giãn từ 6 tới 60." }; tt.luat[conv] = { loai: "gian", ngay: n, ai, luc: Date.now(), lydo: String(b.lydo || "").slice(0, 200) }; }
  else if (b.loai === "day") { if (!DAY[b.s]) return { loi: "Dãy câu không đúng." }; tt.day[conv] = b.s; }
  else return { loi: "Thiếu loại." };
  if (b.loai !== "day") {
    const viec = b.loai === "gmail" ? "Chuyển sang liên hệ qua Gmail" : b.loai === "gmail_gui" ? (b.may ? "Gửi thư từ thayminhpiano (duyệt 2 lần)" : "Đã gửi thư Gmail (gửi tay)") : b.loai === "khong" ? "Ngưng nhắc" : b.loai === "tam" ? "Tạm ngưng tới " + fNg(tt.luat[conv].den) : b.loai === "van" ? "Mở khoá, vẫn nhắc (bỏ qua ghi chú Pancake / máy ngưng sau 5 lần)" : b.loai === "gian" ? "Nhắc giãn " + tt.luat[conv].ngay + " ngày" : cu?.loai === "gian" ? "Bỏ nhắc giãn" : "Mở khoá";
    tt.ls ??= {}; (tt.ls[conv] ??= []).push({ luc: Date.now(), ai, viec, lydo: String(b.lydo || "").slice(0, 200) }); tt.ls[conv] = tt.ls[conv].slice(-20);
  }
  ghiTT(tt); ghiChoWeb(); return { ok: true };
}

// LƯỢT NHẮC HÔM NAY: CSKH chốt trên web, khung Pancake đi lần lượt. Chỉ lưu câu đã chọn; không gửi gì.
export function datLuot(b) {
  const ai = String(b?.ai || "").slice(0, 40) || "CSKH";
  const ds = (Array.isArray(b?.ds) ? b.ds : []).filter((x) => /^\d+_\d+$/.test(String(x?.conv || "")) && (x.kieu === "mau" || x.kieu === "rieng"))
    .map((x) => x.kieu === "mau" ? { conv: x.conv, kieu: "mau", s: DAY[x.s] ? x.s : "nt", i: Math.min(SO_CAU, Math.max(1, Math.round(Number(x.i)) || 1)) } : { conv: x.conv, kieu: "rieng", txt: String(x.txt || "").slice(0, 2000) })
    .filter((x) => x.kieu === "mau" || x.txt.trim());
  if (!ds.length) return { loi: "Chưa có ai trong lượt." };
  const tt = docTT(); tt.luot = { ngay: hom(), ai, luc: Date.now(), ds }; ghiTT(tt); ghiChoWeb();
  return { ok: true, n: ds.length };
}

// Bộ đệm máy quét thay đổi ⇒ ghi lại bản cho web.
let mtCu = 0;
setInterval(() => { try { const t = fs.statSync(fileURLToPath(new URL("bo-dem.json", D))).mtimeMs; if (t !== mtCu) { mtCu = t; ghiChoWeb(); } } catch {} }, 60e3).unref();

// 14/12: người đang đứng chờ ở màn hình ⇒ quá 10 giây thì báo chưa kiểm được, không bắt chờ 4 lượt × 30 giây như việc quét nền.
const CHO_NGUOI_MS = 10e3;
// 30/11: "5 tin cuối" — đọc TRỰC TIẾP từ Pancake (chỉ đọc) khi CSKH bấm, trả về để xem, KHÔNG lưu ra file.
export async function xemTin(b) {
  const conv = String(b?.conv || ""); if (!/^\d+_\d+$/.test(conv)) return { loi: "Thiếu hội thoại." };
  const dem = docJson(new URL("bo-dem.json", D), { hoi: {} }); if (!dem.hoi[conv]) return { loi: "Hội thoại này không trong danh sách nhắc." };
  const { list } = await layTinNhan(conv, 40, CHO_NGUOI_MS), T = hom(), n = Math.min(12, Math.max(3, Number(b.n) || 6));
  if (b.kiem && !list.length) return { loi: "Pancake không trả tin nào" }; // 14/12: hội thoại thật luôn có tin ⇒ rỗng là chưa đọc được, không phải "không có tin mới"
  // 30/11 thầy (kẽ hở 2): trước khi điền câu đã chốt, đếm tin MỚI sau lúc chốt lượt (học viên gửi bài/nhắn, GV/CSKH nhắn).
  if (b.kiem) {
    const tu = Number(b.tu) || 0, moi = list.filter((m) => Date.parse(String(m.utc).replace(/(\.\d+)?$/, "Z")) > tu);
    const hv = moi.filter((m) => m.vai === "hv");
    return { ok: true, kiem: { hv: hv.length, bai: hv.filter((m) => m.clip || m.anh).length, nv: moi.length - hv.length } };
  }
  const doi = (m) => {
    const ai = m.vai === "hv" ? "HV" : laCSKH(m.nguoi) ? "CSKH" : "GV", t = String(m.text || "").replace(/\s+/g, " ").trim().slice(0, 320);
    const hl = (m.vai === "hv" ? timDauHieu(t) : timDauHieu(t).filter((d) => d.ma === "tang_su")).filter((d) => d.tu >= 0).map((d) => [d.tu, d.den, d.ma]);
    return { ai, n: T - ngayVN(Date.parse(String(m.utc).replace(/(\.\d+)?$/, "Z"))), clip: !!m.clip, anh: !!m.anh, tim: !!m.like, t, hl };
  };
  const tat = list.slice(-40).map(doi), ds = tat.slice(-n);
  // câu có dấu hiệu nằm ngoài n tin cuối ⇒ trả riêng (tối đa 3) để CSKH thấy đúng câu gốc
  const cu = tat.slice(0, -n).filter((x) => x.hl.length).slice(-3);
  return { ok: true, ds, cu };
}

// 01/12: những người đang chờ hồi âm thư (có mã luồng thư do máy gửi) ⇒ Apps Script xem có thư học viên trả lời không.
export function choHoiAm() {
  const ds = [], luat = docTT().luat || {};
  for (const x of danhSach().ds) {
    const g = x.gmail; if (!g || !x.gm) continue;
    const thu = luat[x.conv]?.thu || []; if (!thu.length) continue;
    const dau = thu.find((t) => t.thread) || thu[0];
    ds.push({ k: x.conv, thread: (thu.filter((t) => t.thread).at(-1) || {}).thread || "", to: x.gm, sau: dau.luc - 60e3 });
  }
  return ds.slice(0, 200);
}
// ra = { conv: { luc, n } } ⇒ ghi vào luật Gmail; lần đầu thấy thư trả lời mới ⇒ ghi lịch sử. Trả số người vừa có thư trả lời mới.
export function ghiHoiAm(ra) {
  const tt = docTT(); let moi = 0;
  for (const [conv, h] of Object.entries(ra || {})) {
    const g = tt.luat?.[conv]; if (g?.loai !== "gmail" || !(Number(h?.luc) > 0)) continue;
    if (!g.hoi || h.luc > g.hoi.luc) {
      g.hoi = { luc: Number(h.luc), n: Math.min(99, Number(h.n) || 1) }; moi++;
      tt.ls ??= {}; (tt.ls[conv] ??= []).push({ luc: Date.now(), ai: "Máy", viec: "Học viên trả lời thư Gmail", lydo: "" }); tt.ls[conv] = tt.ls[conv].slice(-20);
    }
  }
  if (moi) { ghiTT(tt); ghiChoWeb(); }
  return moi;
}
