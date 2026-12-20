// 29/11 thầy: DANH SÁCH CẦN NHẮC TRẢ BÀI HÔM NAY (CSKH). Tính từ bộ đệm máy quét (scripts/ho-so/nhac-tra-bai.mjs, chỉ đọc Pancake)
// + trạng thái CSKH đánh dấu (data-private/nhac-tra-bai/trang-thai.json). Không gửi tin, không ghi gì vào Pancake.
// Luật (CSKH kể 29/11): học viên đang học, 5 ngày không tương tác ⇒ nhắc câu tiếp theo trong dãy của người đó.
//   - 14/12 (3 hình note tay của CSKH): thứ tự câu là một thang /new → nt1 → /group → nt2 → nt3…; luật ở lib/thang-nhac.mjs. Hết 35 câu quay lại câu 1.
//   - Chỉ hội thoại mang tag HỌC VIÊN + có hồ sơ đang chạy + có tin từ lúc đăng ký trở đi (thầy chốt 29/11).
//   - Mốc tính 5 ngày = lần tương tác cuối cùng trong hội thoại (tin của bất kỳ bên nào), như CSKH vẫn lọc trên Pancake (thầy chốt 29/11).
//   - Đến hạn mà chưa nhắc thì vẫn nằm trong danh sách (mục Tồn) tới khi được nhắc.
//   - "Không nhắc": CSKH đặt trên tool, hoặc ghi chú Pancake có dặn không nhắc ⇒ mục riêng, không điền câu được.
//   - (cũ) "Nhắc giãn N ngày": thay 5 bằng N. 12/12 thay bằng GIÃN (xem khối dưới).
// 12/12 thầy: GIÃN = học viên áp lực khi bị nhắc 5 ngày/lần (GV ghi "giãn" / "nhắc cuối tuần") ⇒ một nút "Giãn" (GV, CSKH, QL đều bấm được, như Ngưng / Tạm ngưng).
//   - Người Giãn chỉ được nhắc THỨ 7 và CHỦ NHẬT, và chỉ khi chưa gửi bài từ 5 ngày trở lên (tính từ bài cuối hoặc lần nhắc cuối). Vừa gửi bài ⇒ "không cần nhắc tuần này".
//   - Thứ 7 chưa nhắc thì chủ nhật vẫn ở "cần nhắc"; sang thứ 2 vẫn chưa nhắc ⇒ Tồn (trong checklist Giãn) tới cuối tuần sau. Thứ 2–6 còn lại: "chờ cuối tuần".
//   - CSKH có checklist RIÊNG "Giãn · cuối tuần", tách khỏi Hôm nay / Tồn thường (dem.gian; ds[].gian). Bảng theo ngày không tính người Giãn.
//   - Bỏ tag NTB (thầy chốt): tag NTB cũ (id 161, máy quét đọc chung lượt tag HỌC VIÊN) ⇒ máy coi là Giãn, tới khi có người bấm "Bỏ giãn" (luật "thuong").
// 30/11 thầy + CSKH (phương án 1 + chạy lượt):
//   - KHOÁ: "Ngưng nhắc" (đặt trên tool, hoặc ghi chú Pancake dặn không nhắc) và "Tạm ngưng tới ngày…" (tool, hoặc ghi chú "ntb sau dd/mm").
//     Ai cũng đặt được (GV, CSKH, QL). Ngưng phải bấm Mở khoá; Tạm ngưng tới ngày tự mở, sau đó hiện bình thường. Mọi lần khoá/mở đều ghi lịch sử.
//   - ĐÃ NHẮC: máy tự nhận (máy quét): gửi đúng phím tắt ⇒ nhảy câu; câu riêng (tin đầu của nhân viên sau ≥5 ngày im) ⇒ không nhảy câu.
//   - LƯỢT: CSKH duyệt danh sách hôm nay trên web (phím tắt / câu riêng / bỏ qua) ⇒ khung Pancake mở lần lượt từng người, điền sẵn, người bấm gửi.
import { theCoWeb } from "../lib/bao-luu-the.mjs"; // 14/12: bảo lưu nhập trên web cũng tính, không chờ sheet
import { laTuHoc } from "../lib/goi-tu-hoc.mjs"; // 20/12: khoá Tự học không nhắc trả bài
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { dauHieu, cauGoi, timDauHieu, laCSKH, laTinMay } from "../lib/dau-hieu-nhac.mjs";
import { layTinNhan } from "./pancake.mjs";
import { bacThang, batDauLaiSauNghi, cauKe, SO_CAU } from "../lib/thang-nhac.mjs"; // 14/12: /new → nt1 → /group → nt2 → …
import { xungHoSo, phienXungHo, dayTheoXung, coDauHieuTre, mauGanNhat } from "../lib/xung-ho.mjs"; // 13/12: xưng hô lấy từ hồ sơ trước

const D = new URL("../data-private/nhac-tra-bai/", import.meta.url);
const D_HS = new URL("../data-private/ho-so-hoc-vien/", import.meta.url);
const P_TT = fileURLToPath(new URL("trang-thai.json", D));
const P_WEB = fileURLToPath(new URL("nhac-tra-bai.json", D_HS));
const HAN = 5;
// 01/12 đêm, thầy chốt lại khung lọc (sau khi thử thật + gọi CSKH):
//   - Đã nhắc 5 lần liền mà học viên không đáp ⇒ KHÔNG ngưng, KHÔNG giãn: vẫn 5 ngày một lần, nhưng thôi câu mẫu, dùng CÂU RIÊNG (máy soạn nháp, CSKH sửa/gửi).
//   - Hôm nay = đúng 5 ngày. Ai nằm trên danh sách hôm nay mà chưa có xác nhận (nhắc / bỏ qua có lý do / ngưng…) thì mai rơi vào Tồn, cuốn chiếu.
//   - ĐỢT NGHỈ NHẮC (quản lý khai, vd Black Friday 21/11–04/12): ai tới hạn trong đợt nghỉ ⇒ "Dồn từ đợt nghỉ", KHÔNG tính là Tồn (Tồn = bỏ sót ngày làm việc thường).
//   - Bảng theo ngày cho quản lý: tới hạn / đã xử lý / rớt sang tồn / nhắc bù.
//   - Giữ nguyên: mốc 5 ngày tính theo tin cuối của bất kỳ bên nào (kể cả tin hàng loạt), vẫn đọc ghi chú Pancake.
const RIENG_SAU = 5;
const P_NGAY = fileURLToPath(new URL("theo-ngay.json", D));
// Tên dãy theo cách CSKH gọi trong ghi chú Pancake (29/11): nt nữ trẻ, nat nam trẻ, ng nữ già, nag nam già, te trẻ em.
const DAY = { nt: "Nữ trẻ · em", nat: "Nam trẻ · em", ng: "Nữ già · chị", nag: "Nam già · anh", te: "Trẻ em · con" };
const NGOAI = new Set(["new", "group"]); // hai câu dùng chung mọi dãy
const XH_DAY = { chi: "ng", anh: "nag", con: "te", em: "nt" };
const XH_CHU = { chi: "chị", anh: "anh", con: "con", em: "em" };
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / 864e5);
const hom = () => ngayVN(Date.now());
const d2 = (n) => String(n).padStart(2, "0");
// 15/12 thầy: ngày trong năm nay ghi dd/mm, ngày khác năm ghi đủ dd/mm/yyyy (chữ cho nhân viên đọc, không phải câu gửi khách).
const fNg = (n) => { const d = new Date(n * 864e5), nam = new Date(hom() * 864e5).getUTCFullYear(); return `${d2(d.getUTCDate())}/${d2(d.getUTCMonth() + 1)}` + (d.getUTCFullYear() === nam ? "" : `/${d.getUTCFullYear()}`); };

// Bài cuối máy quét thấy (ms, 0 = chưa thấy). Chỉ chắc trong phần tin vừa đọc; bài cũ hơn lấy ở thang.json.
const baiCuoi = (o) => Math.max(o?.bai || 0, ...(o?.ev || []).filter((e) => e.ai === "hv" && e.k === "clip").map((e) => e.ms || 0));

// GIÃN (12/12): trạng thái theo tuần. T = hôm nay (số ngày), thứ trong tuần (T + 4) % 7: 0 = chủ nhật … 6 = thứ 7.
//   gn: "nay" cần nhắc (cuối tuần) · "da" đã nhắc cuối tuần này · "bo" không cần (vừa gửi bài / vừa nhắc) · "ton" cuối tuần trước bỏ sót · "cho" chờ cuối tuần.
export function trangThaiGian(o, lanNhac, T, datLuc) {
  const dow = (T + 4) % 7, cuoiTuan = dow === 6 || dow === 0, S = dow === 6 ? T : dow === 0 ? T - 1 : T - dow - 1; // S = thứ 7 của cuối tuần này / tuần trước
  const bai = baiCuoi(o), nBai = bai ? ngayVN(bai) : null, nNhac = lanNhac ? ngayVN(lanNhac) : null;
  const moc = Math.max(nBai ?? -1e6, nNhac ?? -1e6), im = T - moc, ra = { nBai, nNhac, im: moc > -1e6 ? im : null };
  if (cuoiTuan) return { ...ra, gn: nNhac != null && nNhac >= S ? "da" : im >= HAN ? "nay" : "bo" };
  if ((nNhac != null && nNhac >= S) || (nBai != null && nBai >= S) || (datLuc && ngayVN(datLuc) > S)) return { ...ra, gn: "cho" };
  return S + 1 - moc >= HAN ? { ...ra, gn: "ton", tre: T - (S + 1) } : { ...ra, gn: "cho" };
}

const nho = new Map();
// 01/12: số phiên — đổi mỗi lần trạng thái đổi; Trợ lý trên Pancake hỏi số này mỗi 15 giây, đổi thì tải lại ngay (gửi thư xong thấy liền).
let PHIEN = Date.now();
export const phienNTB = () => { let m = 0; try { m = fs.statSync(fileURLToPath(new URL("bo-dem.json", D))).mtimeMs; } catch {} return { v: PHIEN + ":" + Math.round(m) + ":" + phienXungHo() }; };
function docJson(url, mac) { const p = fileURLToPath(url); try { const t = fs.statSync(p).mtimeMs; const c = nho.get(p); if (c && c.t === t) return c.v; const v = JSON.parse(fs.readFileSync(p)); nho.set(p, { t, v }); return v; } catch { return mac; } }
const docTT = () => { try { return JSON.parse(fs.readFileSync(P_TT)); } catch { return { nhac: {}, luat: {}, day: {} }; } };
const ghiTT = (tt) => { PHIEN++; fs.mkdirSync(fileURLToPath(D), { recursive: true }); fs.writeFileSync(P_TT + ".tam", JSON.stringify(tt)); fs.renameSync(P_TT + ".tam", P_TT); };

function dangHoc() {
  const the = theCoWeb(docJson(new URL("the-hoc-vien.json", D_HS), { the: {} }).the), noi = docJson(new URL("noi-pancake.json", D_HS), {});
  const T = hom(), ra = new Map(), dau = new Map(); // dau = ngày bắt đầu khoá ĐẦU TIÊN của hội thoại
  for (const [ma, x] of Object.entries(the)) {
    const n = noi[ma]; if (!n || n.page !== "LON" || x.sd == null) continue;
    dau.set(n.conv, Math.min(dau.get(n.conv) ?? Infinity, x.sd));
    if (laTuHoc(x)) continue; // 20/12 BÍ THƯ duyệt: khoá Tự học không có GV sửa bài ⇒ không nhắc trả bài, không thư Gmail
    if (!(x.sd <= T && T <= x.ed) || (x.bl || []).some(([s, e]) => s <= T && T < e)) continue;
    const o = ra.get(n.conv) || { ma: [], sd: x.sd, ed: x.ed, rd: x.rd ?? x.sd, gt: n.gender || null, gm: null }; o.ma.push(ma); o.gm ||= x.gm || null; o.sd = Math.min(o.sd, x.sd); o.ed = Math.max(o.ed, x.ed); o.rd = Math.min(o.rd, x.rd ?? x.sd); ra.set(n.conv, o);
  }
  for (const [c, o] of ra) o.dau = dau.get(c);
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
function chungCu(o, T, xung = null) {
  const ev0 = (o.ev || []).slice().sort((a, b) => b.ms - a.ms), dh = [];
  // ảnh đi kèm câu mẫu (phím tắt điền cả chữ lẫn ảnh) ⇒ gộp vào câu mẫu
  const ev = ev0.filter((e) => !(e.k === "anh" && e.ai !== "hv" && ev0.some((x) => x.k === "mau" && Math.abs(x.ms - e.ms) < 180e3)));
  const clipSau = (ms) => ev.some((e) => e.ai === "hv" && e.k === "clip" && e.ms > ms);
  const da = new Set();
  for (const d of (o.dh || []).slice().sort((a, b) => b.ms - a.ms)) {
    const def = dauHieu(d.ma); if (!def || da.has(d.ma)) continue;
    const n = T - ngayVN(d.ms); if (n > (d.ma === "phien_nhac" ? 60 : HAN_DH[def.muc])) continue;
    if (d.ma !== "phien_nhac" && clipSau(d.ms)) continue;
    da.add(d.ma); dh.push({ ma: d.ma, nhan: def.nhan, muc: def.muc, n, ai: AI_TEN[d.ai] || "", goi: cauGoi(d.ma, xung || o.xh), viec: def.viec });
  }
  const c = ev[0];
  if (c && c.ai === "hv" && c.k === "clip") dh.push({ ma: "cho_gv", nhan: "HV đã gửi bài, chưa ai sửa", muc: "do", n: T - ngayVN(c.ms), ai: "HV", goi: null, viec: "bao_gv" });
  else if (c && c.ai === "hv" && c.k === "hoi") dh.push({ ma: "hv_hoi", nhan: "HV hỏi, chưa ai trả lời", muc: "do", n: T - ngayVN(c.ms), ai: "HV", goi: null, viec: null });
  // 01/12: máy quét đếm sẵn số ngày đã nhắc kể từ lần cuối HV nhắn (o.kd.n); bộ đệm đời cũ chưa có thì đếm tạm trên 8 sự kiện gần nhất.
  let lien = 0; if (o.kd) lien = o.kd.n || 0; else for (const e of ev) { if (e.ai === "hv") break; if (e.k === "mau") lien++; }
  if (lien >= RIENG_SAU) dh.push({ ma: "nhac_lien", nhan: `Đã nhắc ${lien} lần chưa đáp · dùng câu riêng`, muc: "vang", n: 0, ai: "", goi: null, viec: "rieng" });
  const moTa = (e) => `${AI_TEN[e.ai] || "?"} ${VIEC_TEN[e.k] || "nhắn"} · ${T - ngayVN(e.ms)} ngày`;
  const an = !ev.length ? null : "Tin cuối: " + moTa(ev[0]) + (ev[0].ai !== "hv" && ev.find((e) => e.ai === "hv") ? ` · HV lần cuối: ${VIEC_TEN[ev.find((e) => e.ai === "hv").k]} ${T - ngayVN(ev.find((e) => e.ai === "hv").ms)} ngày` : "");
  const an2 = an && lien >= 2 && lien < RIENG_SAU ? an + ` · đã nhắc ${lien} lần chưa đáp` : an;
  return { lien, dh, an: an2, ev: ev.slice(0, 5).map((e) => ({ ai: AI_TEN[e.ai] || "?", k: e.k, n: T - ngayVN(e.ms) })) };
}

export function danhSach() {
  const T = hom(), dem = docJson(new URL("bo-dem.json", D), { hoi: {} }), thang = docJson(new URL("thang.json", D), {}), tt = docTT(), act = dangHoc();
  // 29/11 thầy: chỉ học viên thật sự đang học — hội thoại phải mang tag HỌC VIÊN trên Pancake (máy quét đọc mỗi 30 phút).
  const tag = dem.tagHV ? new Set(dem.tagHV.ds) : null;
  if (tag) for (const c of [...act.keys()]) if (!tag.has(c)) act.delete(c);
  const ds = []; let chuaQuet = 0, noiNham = 0;
  const nghi = (tt.nghi || []).filter((n) => n.tu <= n.den);
  const ntb = new Set(dem.tagNTB?.ds || []);
  for (const [conv, h] of act) {
    const o = dem.hoi[conv]; if (!o) { chuaQuet++; continue; }
    // Hội thoại im từ TRƯỚC ngày đăng ký khoá ⇒ nối nhầm (mã khoá cũ trùng số, ghi chú cũ) — bỏ, không nhắc.
    if (o.doc && h.rd != null && ngayVN(o.doc) < h.rd - 3) { noiNham++; continue; }
    const tay = tt.nhac?.[conv], luat = tt.luat?.[conv];
    // lần nhắc theo mẫu gần nhất (máy thấy trên Pancake, hoặc CSKH đánh dấu) — để biết câu tiếp theo
    // + số câu CSKH tự ghi trong ghi chú Pancake ("nữ trẻ' 21") — chỉ dùng để biết dãy/số câu, không coi là ngày nhắc.
    const th = thang[conv] || {}; // 14/12: mốc lấy từ lịch sử đầy đủ (máy quét đọc trọn một lần)
    const mau = mauGanNhat(o, th, tay); // 19/12: hàm chung với Việc hôm nay (mẫu …K theo đúng dãy thẻ này)
    const ngoai = { new: Math.max(o.nw || 0, th.nw || 0, tay?.k === "new" ? tay.ms : 0), group: Math.max(o.gr || 0, th.gr || 0, tay?.k === "group" ? tay.ms : 0) };
    const lanNhac = Math.max(o.nh?.ms || 0, tay?.ms || 0, o.rieng?.ms || 0, ngoai.new, ngoai.group);
    const moc = Math.max(o.doc ? ngayVN(o.doc) : 0, o.hv ? ngayVN(o.hv) : 0, lanNhac ? ngayVN(lanNhac) : 0);
    const han = HAN, im = T - moc; // 12/12: bỏ "giãn N ngày"; người Giãn đi theo luật cuối tuần (trangThaiGian)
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
    const xungHS = xungHoSo(h.ma), cc = chungCu(o, T, xungHS); // xungHS: chữ đã lưu trong hồ sơ, null = để máy đoán
    // 01/12 tối thầy bỏ phần "máy gợi ý chuyển Gmail" (không mở đọc tin lâu ngày): Gmail chỉ bắt đầu khi Facebook báo gửi không tới, ngay trên Trợ lý.
    // docN (số ngày từ lần cuối học viên mở đọc tin, theo Pancake) vẫn trả ra để dùng khi bàn lại cách lọc.
    const docN = o.wm ? T - ngayVN(o.wm) : null;
    const khoa = khoa0;
    const khong = !!khoa;
    const homNay = lanNhac && ngayVN(lanNhac) === T;
    const cuoiLa = lanNhac === (o.rieng?.ms || -1) && lanNhac > Math.max(o.nh?.ms || 0, ngoai.new, ngoai.group) ? "rieng" : lanNhac === (tay?.ms || -1) ? "tay" : "mau";
    // 19/12 thầy: xưng "con" (hồ sơ hay hội thoại) KHÔNG suy ra là trẻ em ⇒ dãy te chỉ khi có dấu hiệu chắc (coDauHieuTre); không thì dãy thường, đổi chữ thành "con".
    const tre = coDauHieuTre({ tay: tt.day?.[conv], mau, o, th }), chuXung = xungHS || XH_CHU[o.xh];
    const xhDay = chuXung === "con" && tre ? "te" : o.xh === "em" || o.xh === "con" ? (h.gt === "male" ? "nat" : "nt") : XH_DAY[o.xh];
    let nhom = null;
    if (khong) nhom = "khong";
    else if (homNay) nhom = "da";
    else if (im >= han) nhom = im === han ? "nay" : "ton";
    else nhom = "chua"; // chưa tới hạn: khung Pancake vẫn cần biết để hiện "còn N ngày"
    // 12/12 GIÃN: thay nhóm theo luật cuối tuần (khoá Ngưng / Tạm ngưng / Gmail vẫn đứng trước)
    const gianL = khong ? null : luat?.loai === "gian" ? { nguon: "nut", ai: luat.ai, luc: luat.luc } : ntb.has(conv) && luat?.loai !== "thuong" ? { nguon: "tag" } : null;
    let gian = null, imG = null;
    if (gianL) {
      const g = trangThaiGian(o, lanNhac, T, gianL.luc);
      gian = { ...gianL, gn: g.gn, baiCuoi: g.nBai != null ? fNg(g.nBai) : null, nhacCuoi: g.nNhac != null ? fNg(g.nNhac) : null, tre: g.tre || 0 };
      nhom = g.gn === "nay" ? "nay" : g.gn === "ton" ? "ton" : g.gn === "da" ? "da" : "chua"; imG = g.im;
    }
    // Tồn mà ngày tới hạn (T − số ngày trễ) rơi vào một đợt nghỉ nhắc ⇒ "dồn": vẫn nhắc được, nhưng không tính là bỏ sót.
    const ngayHan = T - Math.max(0, im - han), ng = nhom === "ton" ? nghi.find((n) => n.tu <= ngayHan && ngayHan <= n.den) : null;

    // 13/12: hồ sơ có xưng hô ⇒ chọn dãy viết đúng chữ đó; không có dãy nào thì dãy "em", Trợ lý đổi chữ "em" (xungHS).
    const goiY = dayTheoXung(tt.day?.[conv] || (mau?.s) || o.gc?.s || (mau?.ds?.length === 1 ? mau.ds[0] : null) || (mau?.ds?.includes(xhDay) ? xhDay : null) || xhDay || mau?.ds?.[0] || (h.gt === "male" ? "nat" : "nt"), xungHS, h.gt === "male");
    // 14/12: câu gần nhất theo thang (kể cả /new, /group). Đã nhắc hôm nay ⇒ hiện câu vừa gửi; chưa ⇒ câu kế tiếp.
    const cuoiK = Math.max(ngoai.new, ngoai.group) > (mau?.ms || 0) ? (ngoai.group >= ngoai.new ? "group" : "new") : "";
    const truoc = cuoiK ? { ms: ngoai[cuoiK], k: cuoiK, i: 1 } : mau ? { ms: mau.ms, k: "", i: mau.i } : null, tenCau = (c) => c.k || goiY + c.i;
    const bai = Math.max(baiCuoi(o), th.clip || 0); // clip gửi trước ngày bắt đầu học là clip lúc tư vấn, không phải trả bài (CSKH vẫn gửi /new)
    // 19/12 thầy (câu 11): khoá mới bắt đầu sau hơn 1 năm không nhắc ⇒ thang bắt đầu lại; bài chỉ tính từ ngày bắt đầu khoá mới.
    const nhacCuoiMs = Math.max(mau?.ms || 0, ngoai.new, ngoai.group), lai = nhacCuoiMs > 0 && batDauLaiSauNghi(ngayVN(nhacCuoiMs), h.sd);
    const ke = homNay && truoc && cuoiLa !== "rieng" && !(cuoiLa === "tay" && tay.rieng) && ngayVN(truoc.ms) === T ? { k: truoc.k, i: truoc.i, vi: "" }
      : lai ? (({ vi, ...k }) => ({ ...k, vi: "Khoá mới sau hơn 1 năm nghỉ · " + vi }))(cauKe(bacThang({ clip: bai && ngayVN(bai) >= h.sd ? bai : 0 })))
      : cauKe({ ...bacThang({ mau, nw: ngoai.new, gr: ngoai.group, clip: bai && ngayVN(bai) >= h.dau ? bai : 0 }), truoc: mau ? "/" + goiY + mau.i : "" });
    ds.push({
      ...cc, canh: cc.dh.map((d) => `${d.nhan}${d.n ? ` · ${d.n} ngày trước` : ""}`), xh: o.xh || null, xungHS, xung: xungHS || XH_CHU[o.xh] || "",
      conv, ma: h.ma, ten: o.ten || "", nhom, im: imG ?? im, han, tre: gian ? gian.tre : Math.max(0, im - han), gian,
      don: ng && !gian ? { ten: ng.ten, han: fNg(ngayHan), hanN: ngayHan } : null, cr: cc.lien >= RIENG_SAU, // cr = tới lượt thì dùng câu riêng
      cau: { s: goiY, i: ke.i, k: ke.k, ma: tenCau(ke), vi: ke.vi }, truoc: truoc ? { i: truoc.i, ma: tenCau(truoc), ngay: fNg(ngayVN(truoc.ms)) } : null,
      hvCuoi: o.hv ? fNg(ngayVN(o.hv)) : null, hen: hen ? fNg(hen) : null, khongGC: luat?.loai === "van" ? [] : o.khong || [], gianGC: o.gian || [], luat: luat || null,
      kq: homNay ? { ai: cuoiLa === "tay" ? tay.ai : "máy thấy trên Pancake", rieng: cuoiLa === "rieng" || !!(cuoiLa === "tay" && tay.rieng), tuMay: cuoiLa !== "tay" } : null,
      khoa, ls: (tt.ls?.[conv] || []).slice(-4),
      docN, gm: gmL ? h.gm || null : undefined,
      gmail: gmL ? gmRa(gmL, T) : null,
    });
  }
  const thu = { ton: 0, nay: 1, da: 2, khong: 3, chua: 4 };
  ds.sort((a, b) => thu[a.nhom] - thu[b.nhom] || !!a.don - !!b.don || b.tre - a.tre || b.im - a.im || a.ten.localeCompare(b.ten));
  // dem.ton = tồn thường (bỏ sót); dem.don = dồn từ đợt nghỉ; dem.cr = số người tới lượt (hôm nay + tồn + dồn) phải dùng câu riêng
  const dem2 = { nay: 0, ton: 0, don: 0, da: 0, khong: 0, chua: 0, cr: 0, gian: { nay: 0, ton: 0, da: 0, bo: 0, cho: 0, can: 0 } };
  for (const x of ds) {
    if (x.gian) { dem2.gian[x.gian.gn]++; if (x.gian.gn === "nay" || x.gian.gn === "ton") dem2.gian.can++; continue; } // checklist Giãn riêng
    dem2[x.nhom === "ton" && x.don ? "don" : x.nhom]++; if (x.cr && (x.nhom === "ton" || x.nhom === "nay")) dem2.cr++;
  }
  const luot = tt.luot?.ngay === T ? tt.luot : null;
  const guiMay = fs.existsSync(fileURLToPath(new URL("../data-private/gui-thu/dia-chi.txt", import.meta.url))); // 01/12: đã nối Apps Script gửi thư thayminhpiano
  return { ngay: T, ngayChu: fNg(T), dangHoc: act.size - noiNham, chuaQuet, noiNham, coTag: !!tag, quetLuc: dem.lanCuoi ? dem.lanCuoi * 1000 : null, dem: dem2, ds, day: DAY, luot, guiMay,
    nghi: nghi.map((n) => ({ tu: fNg(n.tu), den: fNg(n.den), tuN: n.tu, denN: n.den, ten: n.ten, ai: n.ai, dang: n.tu <= T && T <= n.den })), theoNgay: bangNgay(T, nghi) };
}

// ===== Bảng theo ngày cho quản lý: mỗi ngày bao nhiêu người TỚI HẠN (đúng 5 ngày), bao nhiêu ĐÃ XỬ LÝ trong ngày, bao nhiêu RỚT sang tồn, nhắc BÙ bao nhiêu.
// Ghi dần trong ngày (mỗi lần danh sách được ghi lại). Chỉ lưu mã hội thoại, không lưu tên. Bắt đầu có số từ ngày bật (01/12/2026).
const docNgay = () => { try { return JSON.parse(fs.readFileSync(P_NGAY)); } catch { return {}; } };
function capNhatNgay(r, tt) {
  const so = docNgay(), T = r.ngay, d = (so[T] ??= { due: {}, cu: {}, xl: {}, bu: {} });
  const boLuot = tt.luot?.ngay === T ? tt.luot.bo || {} : {};
  for (const x of r.ds) {
    const c = x.conv; if (x.gian) continue; // 12/12: người Giãn có checklist riêng, không vào bảng tới hạn 5 ngày
    if (x.nhom === "nay") d.due[c] = 1; else if (x.nhom === "ton") d.cu[c] = 1;
    // 02/12 13h thầy: tới hạn hôm nay mà học viên nhắn lại / gửi bài trong ngày (hoặc GV vừa trả lời) ⇒ đồng hồ quay về 0, người đó rời danh sách.
    //   Trước đây bảng tính nhầm họ là "rớt sang tồn". Nay ghi "hv" (học viên tự nhắn) hoặc "tin" (có tin mới của lớp); không đè lên việc CSKH đã nhắc.
    const tuVe = x.nhom === "chua" && d.due[c] ? (x.hvCuoi === fNg(T) ? "hv" : "tin") : null;
    const xl = x.nhom === "da" ? "nhac" : x.nhom === "khong" && x.khoa?.luc && ngayVN(x.khoa.luc) === T ? "khoa" : boLuot[c] && !boLuot[c].tu ? "bo" : tuVe;
    if (!xl) continue;
    if (d.due[c]) { if (!tuVe || xl !== tuVe || !d.xl[c] || d.xl[c] === "bo") d.xl[c] = xl; } else if (d.cu[c] && xl === "nhac") d.bu[c] = 1;
  }
  for (const k of Object.keys(so)) if (Number(k) < T - 60) delete so[k];
  fs.writeFileSync(P_NGAY + ".tam", JSON.stringify(so)); fs.renameSync(P_NGAY + ".tam", P_NGAY);
}
function bangNgay(T, nghi) {
  const so = docNgay(), n = (o) => Object.keys(o || {}).length;
  return Object.keys(so).map(Number).filter((k) => k > T - 21).sort((a, b) => b - a).map((k) => { const d = so[k], toi = n(d.due), xl = n(d.xl);
    const tuNhan = Object.values(d.xl || {}).filter((v) => v === "hv" || v === "tin").length;
    return { ngay: fNg(k), toiHan: toi, xuLy: xl, tuNhan, rot: k < T ? toi - xl : null, bu: n(d.bu), nghi: nghi.some((g) => g.tu <= k && k <= g.den) }; });
}

// Ghi bản cho web Hồ sơ (mở qua 127.0.0.1:8765 tự đọc lại). Chỉ trong data-private, không gửi đi đâu.
export function ghiChoWeb() { try { const r = danhSach(); try { capNhatNgay(r, docTT()); r.theoNgay = bangNgay(r.ngay, (docTT().nghi || [])); } catch {} fs.writeFileSync(P_WEB + ".tam", JSON.stringify({ luc: Date.now(), ...r })); fs.renameSync(P_WEB + ".tam", P_WEB); return r; } catch { return null; } }

export function danhDau(b) {
  const conv = String(b?.conv || ""); if (!/^\d+_\d+$/.test(conv)) return { loi: "Thiếu hội thoại." };
  const ai = String(b.ai || "").slice(0, 40) || "CSKH", tt = docTT(); tt.nhac ??= {};
  if (b.kq === "da") {
    const s = DAY[b.s] ? b.s : null, i = Number(b.i) >= 1 && Number(b.i) <= SO_CAU ? Number(b.i) : null;
    const k = NGOAI.has(b.k) ? b.k : ""; // 14/12: /new, /group không có số câu
    tt.nhac[conv] = { ms: Date.now(), ai, ...(b.rieng ? { rieng: true } : k ? { k } : { s, i }) };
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

// Đợt nghỉ nhắc: quản lý khai trên web (đi chung đường /luat để khỏi thêm đường mới). ngay = từ ngày, den = tới ngày (yyyy-mm-dd), lydo = tên đợt.
function datNghi(b) {
  const ai = String(b.ai || "").slice(0, 40) || "Quản lý", tt = docTT(); tt.nghi ??= [];
  const so = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? Math.floor(Date.parse(v + "T00:00:00Z") / 864e5) : NaN;
  if (b.loai === "nghi_xoa") { const tu = so(b.ngay), i = tt.nghi.findIndex((n) => n.tu === tu); if (i < 0) return { loi: "Không thấy đợt nghỉ này." }; const [x] = tt.nghi.splice(i, 1); (tt.lsNghi ??= []).push({ luc: Date.now(), ai, viec: `Bỏ đợt nghỉ ${x.ten} ${fNg(x.tu)}–${fNg(x.den)}` }); }
  else {
    const tu = so(b.ngay), den = so(b.den), ten = String(b.lydo || "").trim().slice(0, 60) || "Đợt nghỉ nhắc";
    if (!(tu <= den) || den - tu > 60) return { loi: "Từ ngày phải trước hoặc bằng tới ngày, tối đa 60 ngày." };
    if (tt.nghi.some((n) => !(den < n.tu || tu > n.den))) return { loi: "Trùng với một đợt nghỉ đã khai." };
    tt.nghi.push({ tu, den, ten, ai, luc: Date.now() }); tt.nghi.sort((a, c) => a.tu - c.tu);
    (tt.lsNghi ??= []).push({ luc: Date.now(), ai, viec: `Khai đợt nghỉ ${ten} ${fNg(tu)}–${fNg(den)}` });
  }
  tt.lsNghi = tt.lsNghi.slice(-40); ghiTT(tt); ghiChoWeb(); return { ok: true };
}
export function datLuat(b) {
  if (b?.loai === "nghi" || b?.loai === "nghi_xoa") return datNghi(b);
  const conv = String(b?.conv || ""); if (!/^\d+_\d+$/.test(conv)) return { loi: "Thiếu hội thoại." };
  let ai = String(b.ai || "").slice(0, 40) || "CSKH", lydo = String(b.lydo || "").slice(0, 200);
  const tt = docTT(); tt.luat ??= {}; tt.day ??= {};
  const cu = tt.luat[conv];
  // 20/12 BÍ THƯ duyệt (Uỷ ban đợt 4): máy tự chuyển sang Gmail khi Facebook báo không tới ⇒ lịch sử ghi "Máy", kèm người đang mở hội thoại.
  //   Chỉ người đang trong danh sách nhắc trả bài (thư Gmail chỉ gửi được cho người đó); ngoài danh sách thì không ghi gì, báo lại cho khung.
  const mayChuyen = b.loai === "gmail" && !!b.may;
  if (mayChuyen) {
    if (!dangHoc().has(conv)) return { loi: "Người này không ở danh sách nhắc trả bài (chưa học, đang bảo lưu hoặc đã hết khoá), chưa gửi thư Gmail từ Trợ lý được.", ngoai: true };
    if (cu?.loai === "gmail") return { ok: true, san: true };
    lydo = (lydo + " · " + ai + " đang mở hội thoại").slice(0, 200); ai = "Máy";
  }
  if (b.loai === "xoa") delete tt.luat[conv];
  else if (b.loai === "tam") {
    const den = typeof b.den === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.den) ? Math.floor(Date.parse(b.den + "T00:00:00Z") / 864e5) : Math.round(Number(b.den));
    if (!(den > hom() && den <= hom() + 180)) return { loi: "Ngày mở lại phải sau hôm nay, tối đa 6 tháng." };
    tt.luat[conv] = { loai: "tam", den, ai, luc: Date.now(), lydo: String(b.lydo || "").slice(0, 200) };
  }
  // 01/12: "gmail" = chuyển sang liên hệ qua Gmail; "gmail_gui" = CSKH báo đã gửi thư (ghi thêm một lần gửi, giữ nguyên ngày chuyển).
  else if (b.loai === "gmail") tt.luat[conv] = { loai: "gmail", ai, luc: Date.now(), lydo, thu: cu?.loai === "gmail" ? cu.thu || [] : [], ...(mayChuyen ? { may: 1 } : {}) };
  else if (b.loai === "gmail_gui") {
    if (cu?.loai !== "gmail") return { loi: "Người này chưa chuyển sang liên hệ qua Gmail." };
    // may = máy gửi qua Apps Script thayminhpiano sau 2 lần duyệt (d1 = người duyệt lần 1); không có may = CSKH tự gửi trong Gmail rồi bấm Đã gửi
    const t = { ai, luc: Date.now() }; if (b.may) { t.may = true; t.d1 = String(b.d1 || "").slice(0, 40); if (/^[\w-]{6,40}$/.test(String(b.thread || ""))) t.thread = String(b.thread); }
    cu.thu = [...(cu.thu || []), t].slice(-10);
  }
  else if (b.loai === "khong" || b.loai === "van") tt.luat[conv] = { loai: b.loai, ai, luc: Date.now(), lydo: String(b.lydo || "").slice(0, 200) };
  else if (b.loai === "gian") tt.luat[conv] = { loai: "gian", ai, luc: Date.now(), lydo: String(b.lydo || "").slice(0, 200) }; // 12/12: một nút, không số ngày
  else if (b.loai === "bogian") {
    // tag NTB cũ còn trên Pancake ⇒ ghi "thuong" để máy thôi coi là Giãn; không có tag ⇒ xoá luật
    const coTag = (docJson(new URL("bo-dem.json", D), {}).tagNTB?.ds || []).includes(conv);
    if (cu?.loai !== "gian" && !coTag) return { loi: "Người này đang không giãn." };
    if (coTag) tt.luat[conv] = { loai: "thuong", ai, luc: Date.now() }; else delete tt.luat[conv];
  }
  else if (b.loai === "day") { if (!DAY[b.s]) return { loi: "Dãy câu không đúng." }; tt.day[conv] = b.s; }
  else return { loi: "Thiếu loại." };
  if (b.loai !== "day") {
    const viec = mayChuyen ? "Máy chuyển sang liên hệ qua Gmail (Facebook báo không tới)" : b.loai === "gmail" ? "Chuyển sang liên hệ qua Gmail" : b.loai === "gmail_gui" ? (b.may ? "Gửi thư từ thayminhpiano (xác nhận 2 bước)" : "Đã gửi thư Gmail (gửi tay)") : b.loai === "khong" ? "Ngưng nhắc" : b.loai === "tam" ? "Tạm ngưng tới " + fNg(tt.luat[conv].den) : b.loai === "van" ? "Mở khoá, vẫn nhắc (bỏ qua ghi chú Pancake / máy ngưng sau 5 lần)" : b.loai === "gian" ? "Giãn: chỉ nhắc cuối tuần" : b.loai === "bogian" ? "Bỏ giãn" : "Mở khoá";
    tt.ls ??= {}; (tt.ls[conv] ??= []).push({ luc: Date.now(), ai, viec, lydo }); tt.ls[conv] = tt.ls[conv].slice(-20);
  }
  ghiTT(tt); ghiChoWeb(); return { ok: true };
}

// LƯỢT NHẮC HÔM NAY: CSKH chốt trên web, khung Pancake đi lần lượt. Chỉ lưu câu đã chọn; không gửi gì.
export function datLuot(b) {
  const ai = String(b?.ai || "").slice(0, 40) || "CSKH";
  const ds = (Array.isArray(b?.ds) ? b.ds : []).filter((x) => /^\d+_\d+$/.test(String(x?.conv || "")) && (x.kieu === "mau" || x.kieu === "rieng"))
    // 01/12: câu riêng để trống + may ⇒ Trợ lý nhờ máy soạn nháp NGAY LÚC tới người đó (đọc tin mới nhất), CSKH sửa trong ô soạn rồi gửi
    .map((x) => x.kieu === "mau" ? { conv: x.conv, kieu: "mau", s: DAY[x.s] ? x.s : "nt", i: Math.min(SO_CAU, Math.max(1, Math.round(Number(x.i)) || 1)), ...(NGOAI.has(x.k) ? { k: x.k } : {}) } : { conv: x.conv, kieu: "rieng", txt: String(x.txt || "").slice(0, 2000), ...(x.may || x.s === "may" ? { may: true } : {}) })
    .filter((x) => x.kieu === "mau" || x.txt.trim() || x.may);
  if (!ds.length) return { loi: "Chưa có ai trong lượt." };
  const tt = docTT(); tt.luot = { ngay: hom(), ai, luc: Date.now(), ds }; ghiTT(tt); ghiChoWeb();
  return { ok: true, n: ds.length };
}

// Bộ đệm máy quét thay đổi ⇒ ghi lại bản cho web.
let mtCu = 0, ghiLuc = 0; // ít nhất 10 phút ghi lại một lần để bảng theo ngày không sót người tới hạn
setInterval(() => { try { const t = fs.statSync(fileURLToPath(new URL("bo-dem.json", D))).mtimeMs; if (t !== mtCu || Date.now() - ghiLuc > 600e3) { mtCu = t; ghiLuc = Date.now(); ghiChoWeb(); } } catch {} }, 60e3).unref();

// 14/12: người đang đứng chờ ở màn hình ⇒ quá 10 giây thì báo chưa kiểm được, không bắt chờ 4 lượt × 30 giây như việc quét nền.
const CHO_NGUOI_MS = 10e3;
// 30/11: "5 tin cuối" — đọc TRỰC TIẾP từ Pancake (chỉ đọc) khi CSKH bấm, trả về để xem, KHÔNG lưu ra file.
const coViecHomNay = async (conv) => { const r = (await import("./viec-cskh.mjs")).viecCSKH(); return (r.ds || []).some((v) => v.conv === conv); };
export async function xemTin(b) {
  if (b?.soan || b?.loai === "soan") return (await import("./cau-rieng.mjs")).soanRieng(b); // 01/12: máy soạn nháp câu riêng (xem cau-rieng.mjs)
  const conv = String(b?.conv || ""); if (!/^\d+_\d+$/.test(conv)) return { loi: "Thiếu hội thoại." };
  const dem = docJson(new URL("bo-dem.json", D), { hoi: {} });
  // 14/12: Việc hôm nay có người chưa từng vào danh sách nhắc trả bài (vd khoá vừa bắt đầu) ⇒ vẫn kiểm được tin mới, chỉ đọc.
  if (!dem.hoi[conv] && !(b.kiem && (await coViecHomNay(conv)))) return { loi: "Hội thoại này không trong danh sách nhắc." };
  const { list } = await layTinNhan(conv, 40, CHO_NGUOI_MS), T = hom(), n = Math.min(12, Math.max(3, Number(b.n) || 6));
  if (b.kiem && !list.length) return { loi: "Pancake không trả tin nào" }; // 14/12: hội thoại thật luôn có tin ⇒ rỗng là chưa đọc được, không phải "không có tin mới"
  // 30/11 thầy (kẽ hở 2): trước khi điền câu đã chốt, đếm tin MỚI sau lúc chốt lượt (học viên gửi bài/nhắn, GV/CSKH nhắn).
  if (b.kiem) {
    const tu = Number(b.tu) || 0, moi = list.filter((m) => Date.parse(String(m.utc).replace(/(\.\d+)?$/, "Z")) > tu);
    const hv = moi.filter((m) => m.vai === "hv");
    return { ok: true, kiem: { hv: hv.length, bai: hv.filter((m) => m.clip || m.anh).length, nv: moi.length - hv.length } };
  }
  const doi = (m) => {
    const ai = m.vai === "hv" ? "HV" : laTinMay(m.nguoi) ? "MÁY" : laCSKH(m.nguoi) ? "CSKH" : "GV", t = String(m.text || "").replace(/\s+/g, " ").trim().slice(0, 320);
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
