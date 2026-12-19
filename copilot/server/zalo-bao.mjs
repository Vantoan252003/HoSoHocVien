// BẢN TIN VẬN HÀNH QUA ZALO (DL-035, anh Dũng duyệt 28/11/2026).
// Mỗi 10 phút gom cảnh báo thành 1 tin gửi vào nhóm Zalo, xếp theo người nhận, mỗi việc 1 số (#12).
// GV trả lời tin của bot trong nhóm: "nhận 12", "xong 12", "chuyển Hiếu 12" → bot thôi nhắc / đổi người.
// Chỉ đưa ra ngoài máy: tên FB học viên, mã khoá, page, giờ, loại việc, thời gian chờ, tên người được giao.
// KHÔNG đưa nội dung tin nhắn, gmail, số điện thoại (DL-035).
import * as L from "./van-hanh-luat.mjs";
import { daGiaoSales } from "./messenger-ban-giao.mjs";
import { dongNghi, lucBotNghi } from "./bot-nghi.mjs";
import { taoBanTinTheoLuot } from "./giao-luot.mjs";

export const ZALO_MAC_DINH = {
  bat: false,          // bật/tắt bằng cau-hinh.json → "zalo": { "bat": true }
  chatId: null,        // trống = lấy mã nhóm trong data-private/van-hanh/zalo-chat.json
  phut: 30,            // 03/12: bản tin dựng ngay sau mỗi lượt đọc (30′/lần, đầu khung :00/:30); đồng hồ chỉ để báo dữ liệu cũ
  nhac: 30,            // chưa xử lý sau 30′ kể từ lúc báo → nhắc lần 2
  leo: 60,             // chưa xử lý sau 60′ → anh Dũng điều phối
  duLieuCu: 70,        // 03/12: Pancake chưa đọc lại quá 70′ (đọc 30′/lần, lỡ 2 lượt) → tạm dừng bản tin, báo 1 lần
  gioIm: [3, 8],       // 03:00–08:00 hết ca thật: không gửi gì (anh Dũng chốt 28/11)
  khongGiao: ["Ngọc Mỹ"], // đang trainee, không giao việc
  toiDa: 25,           // mỗi bản tin tối đa 25 việc; còn lại để bản sau
  tonCu: null,         // (bỏ từ 30/11) số phút: việc đã tồn quá mức này TRƯỚC lúc bot chạy chỉ đếm 1 dòng. null = vẫn ghim và giao
  ghimTu: 360,         // 30/11 anh Dũng chốt: chỉ ghim việc học viên chờ thật quá 6 giờ (chờ 2 giờ thì quá nhiều tin). 0 = ghim hết
  cuonChieu: true,     // 30/11 (lần 2): ghim theo thứ tự ngược Pancake (tin dưới cùng lên đầu), mỗi GV trực giữ tối đa moiNguoi ca, xong ca nào ghim ca kế
  moiNguoi: 7,         // số ca đang mở tối đa cho 1 GV đang trực
  toiDaMo: 20,         // tổng ca đang mở tối đa trong 1 lượt (kể cả ca gấp)
  toiDaGap: 5,         // ca gấp (réo / nhắc lại / đã chuyển khoản / "đợi chút" rồi bỏ): ghim ngay, không cần đủ 6 giờ, tối đa 5
  quanLy: "Quốc Dũng", // 05/12: trên Zalo gọi "Quốc Dũng" thay cho "anh Dũng"
  theoLuot: false,     // 03/12 (luật ghim của Thầy): giao theo lượt 30 phút, server/giao-luot.mjs. Bật trong cau-hinh.json
  wuLuot: 2,           // phần việc tối đa một GV cầm trong một lượt (WU)
  wuCuoi: 1,           // lượt cuối, khi ca còn dưới 30 phút
};
// Ngày lịch (giờ VN) như Pancake hiện, KHÔNG phải ngày vận hành (ngày vận hành bắt đầu 03:00 nên 00:42 sáng 30/11 thuộc "ngày 29/11").
const ngayLich = (ms) => { const d = L.vn(ms); return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
export const gioNgay = (ms, now) => L.hhmm(ms) + (ngayLich(ms) !== ngayLich(now) ? ` ${ngayLich(ms)}` : "");
const gp = (m) => (m >= 60 ? `${Math.floor(m / 60)}g${String(m % 60).padStart(2, "0")}′` : `${m}′`);
const laNV = (r) => r === "GV" || r === "SALES" || r === "LEAD" || r === "STAFF" || r === "PAGE?";

// 01/12: tên quản lý trên Pancake (cfg.quanLy) → tên bot dùng khi giao ("anh Dũng", "Thầy Minh"). Trước đây lệch tên nên
// ca giao "anh Dũng" mà anh Dũng tự trả lời bị ghi "Quốc Dũng làm thay".
const tenGiaoQL = (ten, z) => (ten === "Quốc Dũng" ? z.quanLy : ten === "Hoàng Minh" ? "Thầy Minh" : ten);

/** Ai trả lời học viên đầu tiên sau mốc chờ `tu` (tin nhân viên đầu tiên sau đó). Trả { ai, luc } hoặc null. */
export function aiTraLoi(cv, tu, cfg, z = ZALO_MAC_DINH) {
  if (!cv) return null;
  for (const m of L.tinCua(cv)) {
    if (m.ts <= tu) continue;
    const r = L.vai(m.w, cfg);
    if (!laNV(r)) continue;
    const ai = r === "GV" ? L.gvCua(m.w, cfg) : r === "SALES" ? "Sales" : r === "LEAD" ? tenGiaoQL(cfg.quanLy[m.w], z) : r === "PAGE?" ? "PAGE? (trả lời từ Messenger, không rõ người)" : m.w;
    return { ai, luc: m.ts, ten: m.w };
  }
  return null;
}

export const LOAI_HV = new Set(["gap", "tin-troi", "hv-cho", "ton-dem", "sales-cho"]);
export const LOAI_GV = new Set(["gv-im", "ca-doi", "gio-trong"]);
const ICON = { gap: "🔴", cao: "🔴", vua: "🟠", thap: "🟡" };
const THU_MUC = { gap: 0, cao: 1, vua: 2, thap: 3 };
const boDau = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();

/** Mã khoá hiện tại = mã [A-Z]+5 số xuất hiện sau cùng trong Ghi chú Pancake. */
export function maKhoa(cv) {
  if (cv?.ma) return cv.ma;
  let ma = null;
  for (const n of [...(cv?.notes?.values() || [])].sort((a, b) => a.ts - b.ts)) {
    const m = String(n.x || "").match(/\b[A-Z]\d{5}\b/g); if (m) ma = m[m.length - 1];
  }
  return ma;
}
/** GV nhắn gần nhất trong hội thoại. */
export function gvGanNhat(cv, cfg) {
  const ms = cv ? L.tinCua(cv) : [];
  for (let i = ms.length - 1; i >= 0; i--) { const g = L.gvCua(ms[i].w, cfg); if (g) return g; }
  return null;
}

/** Cảnh báo → danh sách việc (mỗi học viên 1 việc; thẻ gom tồn đêm / Sales được tách ra từng người). */
export function tachViec(ds, kho, z = ZALO_MAC_DINH, now = Date.now()) {
  const out = [];
  for (const c of ds) {
    if (c.loai === "gv-im" && (z.khongGiao || []).includes(c.gv)) continue; // trainee: không báo GV im lặng
    if (LOAI_HV.has(c.loai)) {
      for (const x of c.ds || [c]) {
        const tu = x.tu ?? c.tu;
        const cho = Math.round((now - tu) / 60e3); // chờ thật (kể cả giờ không ai trực)
        if (z.ghimTu && cho < z.ghimTu) continue;
        out.push({ key: `hv|${x.cid}|${tu}`, tu, cho, loai: c.loai, muc: c.muc, hv: x.hv, cid: x.cid, page: x.page, phut: x.phut, clip: x.clip || 0,
          sales: c.loai === "sales-cho" || !!c.sales || !!c.daCK, daCK: !!c.daCK, hold: !!c.hold, xem: c.xem || [], cv: kho.convs.get(x.cid) });
      }
    } else if (LOAI_GV.has(c.loai)) out.push({ key: c.id, loai: c.loai, muc: c.muc, gv: c.gv, phut: c.phut, tieuDe: c.tieuDe, tu: c.tu, tS: c.tS, cuoi: c.cuoi });
  }
  return out;
}

const nhanViec = (v) => {
  if (v.loai === "gap") return v.daCK ? "báo đã chuyển khoản, chưa ai xác nhận" : v.hold ? "GV hẹn \"đợi chút\" rồi chưa quay lại" : "nhắc lại / réo";
  if (v.loai === "tin-troi") return `${v.xem.length ? v.xem.join(", ") + " đã xem" : "mất dấu chưa đọc"}, chưa ai trả lời${v.clip ? ` (${v.clip} clip)` : ""}`;
  if (v.loai === "ton-dem") return `nhắn lúc ${L.hhmm(v.tu)} khi không ai trực${v.clip ? ` (${v.clip} clip)` : ""}`;
  if (v.loai === "sales-cho") return "hỏi đăng ký / học phí / tư vấn";
  return v.clip ? `gửi ${v.clip} clip` : "hỏi";
};

/** Giao việc: Sales → "Sales"; tin trôi → người đã xem nếu đang trực; rồi GV nhắn gần nhất nếu đang trực; rồi GV đang trực ít việc nhất; không ai trực → quản lý. */
export function giaoViec(v, truc, dem, cfg, z = ZALO_MAC_DINH) {
  if (v.sales) return "Sales";
  if (!truc?.length) return z.quanLy;
  let ai = null;
  if (v.loai === "tin-troi") ai = v.xem.find((g) => truc.includes(g)) || null;
  if (!ai) { const g = gvGanNhat(v.cv, cfg); if (g && truc.includes(g)) ai = g; }
  if (!ai) ai = [...truc].sort((a, b) => (dem[a] || 0) - (dem[b] || 0))[0];
  return ai;
}

function noiDung(v, lich, now, traMa = maKhoa, z = ZALO_MAC_DINH) {
  if (v.loai === "gv-im") return `🟠 ${v.gv}: đang trong giờ đăng ký mà ${v.phut}′ chưa thấy tin nào`;
  if (v.loai === "ca-doi") {
    const truc = L.trucLuc(lich, L.ngayVH(now), L.gioVH(now)) || [];
    return `🔴 ${v.tieuDe}${truc.length ? ` · đang trực: ${truc.join(", ")}` : ""} · kiểm tra Pancake`;
  }
  if (v.loai === "gio-trong") return `🔴 ${v.tieuDe}`;
  const lech = Math.round((Date.parse(L.ngayVH(now)) - Date.parse(L.ngayVH(v.tu))) / 864e5);
  const ngayTu = lech <= 0 ? "" : lech === 1 ? " hôm qua" : ` ngày ${L.ddmm(L.ngayVH(v.tu))}`;
  const cho = z.ghimTu ? `chờ ${gp(v.cho)} từ ${L.hhmm(v.tu)}${ngayTu}` : `chờ ${v.phut}′`;
  return `${ICON[v.muc] || "🟠"} ${v.hv} · ${traMa(v.cv) || "chưa có mã"} · ${v.page} · ${nhanViec(v)}, ${cho}`;
}

/** Số mới cho việc: đếm lại từ 1 mỗi ngày vận hành, bỏ qua số đang dùng. */
export function soMoi(st, ngay) {
  if (st.dem?.ngay !== ngay) st.dem = { ngay, n: 0 };
  const dung = new Set(Object.values(st.viec || {}).filter((s) => !s.het && !s.xong && !s.cu).map((s) => s.so));
  do st.dem.n++; while (dung.has(st.dem.n));
  return st.dem.n;
}

/**
 * Dựng bản tin. st = { viec: { key: { gui, so, ai, n30, n60, het, xong, nhan, chuyen, cu } }, dem, moc }.
 * ghi = true thì cập nhật st (máy chủ chỉ giữ bản cập nhật khi gửi được).
 * Trả { text | null, soMoi, soNhac, soLeo, soTon }.
 */
export function taoBanTin(o) {
  const z = { ...ZALO_MAC_DINH, ...(o.z || {}) };
  if (!z.cuonChieu && o.ghi && o.st) delete o.st.stt; // bản kiểu cũ còn hiện #số → lệnh khớp theo #số, bỏ bảng số thứ tự
  if (z.theoLuot) return taoBanTinTheoLuot({ ...o, z });
  return z.cuonChieu ? taoBanTinCuonChieu({ ...o, z }) : taoBanTinCu({ ...o, z });
}

/** Bản 28/11 (ghim theo ngưỡng 60′, gom theo người). Giữ để so sánh, bật bằng zalo.cuonChieu = false. */
function taoBanTinCu({ ds, kho, lich, now, cfg, z = ZALO_MAC_DINH, st, ghi = false, traMa = maKhoa, docLuc = null }) {
  z = { ...ZALO_MAC_DINH, ...z };
  const viec = tachViec(ds, kho, z, now);
  const sv = st.viec || (st.viec = {});
  if (ghi && st.moc == null) st.moc = now;
  const moc = st.moc ?? now;
  const H = L.gioVH(now), ngay = L.ngayVH(now);
  const trucGoc = L.trucLuc(lich, ngay, H);
  const truc = trucGoc == null ? null : trucGoc.filter((g) => !(z.khongGiao || []).includes(g));
  const con = new Set(viec.map((v) => v.key));

  // Đếm việc đang mở của từng người để chia đều.
  const dem = {};
  for (const [k, s] of Object.entries(sv)) if (con.has(k) && !s.xong && !s.cu && s.ai) dem[s.ai] = (dem[s.ai] || 0) + 1;

  let ton = 0;
  const hien = [], soat = [], ketQua = [];
  // Việc cũ trước (giữ người nhận), việc mới xếp theo độ gấp.
  viec.sort((a, b) => ((sv[a.key] ? 0 : 1) - (sv[b.key] ? 0 : 1)) || (THU_MUC[a.muc] - THU_MUC[b.muc]) || (b.cho ?? b.phut) - (a.cho ?? a.phut));
  for (const v of viec) {
    const s = sv[v.key];
    if (s && ghi) s.het = null;
    if (!s && LOAI_HV.has(v.loai) && z.tonCu != null && v.tu < moc - z.tonCu * 60e3) { ton++; if (ghi) sv[v.key] = { gui: now, cu: true }; continue; }
    if (s?.cu) continue;
    // GV báo "xong" mà lượt đọc Pancake SAU lúc đó vẫn thấy học viên chờ → chưa xử lý thật, nhắc lại đúng người đó.
    let xongSai = false;
    if (s?.xong) {
      if (!(docLuc && docLuc > s.xong && LOAI_HV.has(v.loai))) continue;
      xongSai = true;
      if (ghi) { s.xongSai = (s.xongSai || 0) + 1; s.xong = null; s.gui = now; s.n30 = null; s.n60 = null; }
    }
    // Người được giao hết ca (hoặc đang để anh Dũng mà nay đã có GV trực) → giao lại cho GV đang trực, ghi lại lịch sử.
    const ve = s?.ai;
    const doiCa = !!(s && ve && LOAI_HV.has(v.loai) && ve !== "Sales" && ve !== "Thầy Minh" && truc?.length && !truc.includes(ve));
    const tt = !s ? "moi" : xongSai ? "xongSai" : doiCa ? "doiCa" : !s.n60 && now - s.gui >= z.leo * 60e3 ? "leo" : !s.n30 && now - s.gui >= z.nhac * 60e3 ? "nhac" : null;
    if (!tt) continue;
    let ai = s?.ai;
    const conHop = !doiCa && ai && (ai === "Sales" || ai === z.quanLy || s.chuyen || s.nhan || truc?.includes(ai));
    if (!conHop) {
      ai = LOAI_GV.has(v.loai) ? z.quanLy : giaoViec(v, truc, dem, cfg, z);
      dem[ai] = (dem[ai] || 0) + 1;
    }
    hien.push({ v, s, tt, ai, ve });
  }
  // Soát lại việc đã giao: việc không còn trong danh sách chờ = đã có người trả lời (hoặc HV thôi chờ). Ghi ai trả lời, có đúng người giao không.
  for (const [k, s] of Object.entries(sv)) {
    if (con.has(k) || s.het || s.cu || !s.so || !s.ai || !k.startsWith("hv|")) continue;
    const [, cid, tuS] = k.split("|"); const tu = +tuS;
    const cv = kho.convs.get(cid), r = aiTraLoi(cv, tu, cfg, z);
    const giao = s.ai, dung = !!r && r.ai === giao;
    const dong = !r ? `❔ #${s.so} ${s.hv || cv?.hv || ""}: hết chờ nhưng không thấy ai trả lời trên Pancake (giao ${giao})`
      : dung ? `✅ #${s.so} ${s.hv || cv?.hv || ""}: ${r.ai} đã trả lời ${L.hhmm(r.luc)} (đúng người giao)`
      : `↪️ #${s.so} ${s.hv || cv?.hv || ""}: ${r.ai} trả lời thay lúc ${L.hhmm(r.luc)} (giao ${giao})`;
    soat.push(dong);
    ketQua.push({ luc: now, so: s.so, ngay, hv: s.hv || cv?.hv || "", cid, page: s.page || null, tu, giao, lichSuGiao: s.lichSu || [{ ai: giao, luc: s.gui }],
      traLoi: r ? r.ai : null, lucTraLoi: r ? r.luc : null, dungNguoi: dung, baoXongSai: s.xongSai || 0 });
    if (ghi) { s.het = now; s.kq = r ? { ai: r.ai, luc: r.luc, dung } : { ai: null }; }
  }
  const thuTT = { xongSai: 0, leo: 0, doiCa: 1, nhac: 1, moi: 2 };
  hien.sort((a, b) => thuTT[a.tt] - thuTT[b.tt] || THU_MUC[a.v.muc] - THU_MUC[b.v.muc] || b.v.phut - a.v.phut);
  const lay = hien.slice(0, z.toiDa), conLai = hien.length - lay.length;

  if (ghi) {
    for (const h of lay) {
      if (!h.s) h.s = sv[h.v.key] = { gui: now, so: soMoi(st, ngay) };
      if (!h.s.so) h.s.so = soMoi(st, ngay); // việc báo từ bản cũ (chưa có số)
      if (h.v.hv) { h.s.hv = h.v.hv; h.s.page = h.v.page; }
      if (h.s.ai !== h.ai) { (h.s.lichSu ||= []).push({ ai: h.ai, luc: now }); if (h.tt === "doiCa") { h.s.gui = now; h.s.n30 = null; h.s.n60 = null; h.s.nhan = null; h.s.chuyen = false; } }
      h.s.ai = h.ai;
      if (h.tt === "leo") { h.s.n60 = now; h.s.n30 = h.s.n30 || now; }
      if (h.tt === "nhac") h.s.n30 = now;
    }
    for (const [k, s] of Object.entries(sv)) {
      if (!con.has(k) && !s.het) s.het = now;
      if ((s.het && now - s.het > 24 * 3600e3) || (s.xong && now - s.xong > 24 * 3600e3)) delete sv[k];
    }
  }
  if (!lay.length && !ton && !soat.length) return { text: null, soMoi: 0, soNhac: 0, soLeo: 0, soTon: 0, ketQua };

  const dem3 = { moi: 0, nhac: 0, leo: 0, doiCa: 0, xongSai: 0 };
  const nhom = new Map();
  for (const h of lay) {
    dem3[h.tt]++;
    const so = h.s?.so ? `#${h.s.so} ` : "";
    const duoi = h.tt === "leo" ? ` · ⚠️ quá ${z.leo}′, ${z.quanLy} điều phối` : h.tt === "nhac" ? " · ⏰ nhắc lần 2"
      : h.tt === "doiCa" ? (h.ve === z.quanLy ? " · 🔁 đã có GV trực, giao lại" : ` · 🔁 ${h.ve} hết ca, giao lại`) : h.tt === "xongSai" ? " · ⚠️ đã báo xong nhưng Pancake chưa thấy trả lời" : "";
    const nhan = h.s?.nhan && h.tt !== "doiCa" ? ` (${h.s.nhan} đã nhận)` : "";
    if (!nhom.has(h.ai)) nhom.set(h.ai, []);
    nhom.get(h.ai).push(so + noiDung(h.v, lich, now, traMa, z) + nhan + duoi);
  }
  // Thứ tự khối: quản lý → GV (nhiều việc trước) → Sales.
  const khoi = [...nhom.entries()].sort((a, b) => {
    const r = (x) => (x === z.quanLy ? 0 : x === "Sales" ? 2 : 1);
    return r(a[0]) - r(b[0]) || b[1].length - a[1].length;
  });
  const dau = [z.ghimTu && `ghim ca chờ quá ${gp(z.ghimTu)}`, dem3.moi && `${dem3.moi} mới`, dem3.doiCa && `${dem3.doiCa} giao lại`, dem3.xongSai && `${dem3.xongSai} báo xong chưa đúng`,
    dem3.nhac && `${dem3.nhac} nhắc`, dem3.leo && `${dem3.leo} quá ${z.leo}′`, ton && `${ton} tồn cũ`, soat.length && `${soat.length} đã soát`].filter(Boolean).join(" · ");
  const dong = [`📋 Bản tin vận hành ${L.hhmm(now)} · ${dau}`];
  for (const [ai, ds2] of khoi) dong.push("", `👤 ${ai} (${ds2.length})`, ...ds2);
  if (conLai) dong.push("", `… còn ${conLai} việc, đưa vào bản tin sau`);
  if (soat.length) dong.push("", `🔎 Soát lại việc đã giao (${soat.length})`, ...soat);
  if (ton) dong.push("", `📦 ${ton} việc đã tồn quá ${Math.round(z.tonCu / 60)} giờ trước khi bot chạy: không liệt kê, không nhắc (xem trang Vận hành)`);
  if (lay.length) dong.push("", `↩️ Trả lời tin này: "nhận 12" · "xong 12" · "chuyển Hiếu 12". Báo xong mà Pancake chưa thấy trả lời thì bot nhắc lại.`);
  return { text: dong.join("\n"), soMoi: dem3.moi, soNhac: dem3.nhac, soLeo: dem3.leo, soTon: ton, soSoat: soat.length, ketQua };
}

/** Mốc xếp như Pancake: tin cuối của học viên trong lượt chờ (Pancake xếp hội thoại theo tin mới nhất, nên tin cuối càng cũ thì càng nằm dưới). */
export function mocPancake(cv, tu) {
  let m = tu;
  for (const x of cv ? L.tinCua(cv) : []) if (x.w === "HV" && x.ts >= tu && x.ts > m) m = x.ts;
  return m;
}

/**
 * Bản 30/11 (anh Dũng chốt lần 2) – ghim cuốn chiếu:
 * - Ca thường: chỉ học viên chờ thật quá ghimTu (6 giờ), KHÔNG lấy việc Sales. Xếp đúng thứ tự xử lý của nội quy: tin dưới cùng Pancake lên đầu.
 * - Mỗi GV đang trực giữ tối đa moiNguoi (7) ca đang mở, cả lượt tối đa toiDaMo (20). Ca nào xong (Pancake thấy đã trả lời) thì ghim ca kế.
 * - Ca gấp (réo / nhắc lại / đã chuyển khoản / "đợi chút" rồi bỏ) ghim ngay, kể cả việc Sales, tối đa toiDaGap.
 * - Người được giao hết ca → trả ca về hàng chờ, giao lại theo thứ tự cho GV đang trực.
 * - Mỗi lượt soát lại ca đã ghim: ai trả lời, đúng người giao không; báo "xong" mà Pancake vẫn thấy chờ thì nhắc lại.
 */
/** Lúc người `g` hết ca tính từ `tu` (đầu giờ đầu tiên không còn trong lịch trực), tìm trong 24 giờ. Không có lịch → null. */
export function hetCaLuc(lich, g, tu) {
  if (!g || !lich) return null;
  let t = tu;
  for (let i = 0; i < 25; i++) {
    const truc = L.trucLuc(lich, L.ngayVH(t), L.gioVH(t));
    if (truc == null) return null;
    if (!truc.includes(g)) return i === 0 ? tu : t - (t % 3600e3);
    t = t - (t % 3600e3) + 3600e3;
  }
  return null;
}
// 01/12 (anh Dũng): thời gian chờ viết gọn "6h20p", dưới 1 giờ "45p".
export const tgGon = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}p` : `${m}p`);
// 01/12 (anh Dũng chốt): dòng chế tài cuối mỗi bản tin Tồn ca. Ngoại lệ quá tải (ưu tiên chữa cháy) KHÔNG ghi ở đây, QL tự xét.
export const CHE_TAI = [
  "⏱ Ca đã ghim xử lý theo thứ tự từ trên xuống (đúng trình tự từ dưới lên Pancake), xong trong ca của GV được giao.",
  "• Hết ca chưa xử lý, người khác làm thay: người làm thay +1 WU, người được giao −1 WU (tính vào WU của ca đó).",
  "• Thiếu trách nhiệm gây hậu quả nghiêm trọng: đền tiền.",
];

/** Lọc học viên đang chờ: ai thuộc diện ghim, ca nào gấp. Dùng chung cho bản cuốn chiếu và bản giao theo lượt (giao-luot.mjs). */
export function locCa({ ds, kho, lich, now, cfg, z, traMa = maKhoa, banGiao = null, laHV = null }) {
  const H = L.gioVH(now), ngay = L.ngayVH(now);
  const truc = (L.trucLuc(lich, ngay, H) || []).filter((g) => !(z.khongGiao || []).includes(g));
  const tatCa = tachViec(ds, kho, { ...z, ghimTu: 0 }, now);
  // 02/12 (anh Dũng duyệt): HV gửi clip nhầm sang Page nhỏ mà nhân viên đã trả lời ở Page lớn (cùng tên hiển thị, khớp
  // đúng từng chữ) → coi như đã xử lý, bỏ ghim; Page nhỏ chưa có mã thì lấy mã bên Page lớn. Chỉ nối chiều Page nhỏ → Page lớn
  // (ngược lại thì Sales trả lời BF ở Page nhỏ sẽ làm mất ca clip ở Page lớn).
  const PN = "101519556017748", PLON = "377733953001639";
  const bangLon = new Map();
  for (const c of kho.convs.values()) if (c.pid === PLON && c.hv) (bangLon.get(c.hv) || bangLon.set(c.hv, []).get(c.hv)).push(c);
  const pageLon = (cv) => (cv?.pid === PN && cv.hv ? bangLon.get(cv.hv) || [] : []);
  // Chỉ tính khi Page lớn KHÔNG còn chờ, và lấy lần trả lời khép lại lượt cuối của HV ở Page lớn (không lấy tin nhân viên
  // đầu tiên sau mốc: ví dụ 30/11 20:51 GV trả lời chuyện file ở Page lớn, còn bài thì 02/12 00:04 mới sửa).
  const traLoiPageLon = (cv, tu) => {
    for (const o of pageLon(cv)) {
      if (L.phanTichCho(o, cfg)) continue;
      const ms = L.tinCua(o); let nvCuoi = -1, hvTruoc = 0;
      for (let i = ms.length - 1; i >= 0; i--) if (laNV(L.vai(ms[i].w, cfg))) { nvCuoi = i; break; }
      for (let i = nvCuoi - 1; i >= 0; i--) if (ms[i].w === "HV") { hvTruoc = ms[i].ts; break; }
      const r = nvCuoi >= 0 ? aiTraLoi(o, Math.max(tu, hvTruoc), cfg, z) : null;
      if (r) return { ...r, oPage: L.PAGE_TEN[PLON] };
    }
    return null;
  };
  const maCo = (cv) => traMa(cv) || pageLon(cv).map((o) => traMa(o)).find(Boolean) || null;
  const hv = tatCa.filter((v) => LOAI_HV.has(v.loai) && !traLoiPageLon(v.cv, v.tu));
  const conHV = new Set(hv.map((v) => v.key));
  for (const v of hv) v.mocPk = mocPancake(v.cv, v.tu);
  const theoMoc = (a, b) => a.mocPk - b.mocPk;
  // 30/11 (anh Dũng): Page nhỏ là page Sales tư vấn, không phải nơi gửi clip sửa bài → tin đã có người Sales xem thì không ghim.
  const salesDaXem = (v) => v.page === L.PAGE_TEN["101519556017748"] && ((v.xem || []).some((n) => (cfg.sales || []).includes(n))
    || (v.cv?.tt?.rsu || []).some((u) => (cfg.sales || []).includes(u.n) && u.ts >= v.tu));
  // 01/12 (anh Dũng): bỏ hẳn việc của Sales khỏi bản tin Tồn ca, kể cả ca gấp (đã chuyển khoản, hỏi học phí…); điều chỉnh sau.
  // 01/12 (anh Dũng): ca GV đã bàn giao Sales trong nhóm Messenger (hoặc CTĐ Sales giao đã xong ❤️) sau lúc HV bắt đầu chờ → việc Sales, bỏ khỏi Tồn ca.
  const nvCuoiLaSales = (cv) => { const ms = cv ? L.tinCua(cv) : []; for (let i = ms.length - 1; i >= 0; i--) { const w = ms[i].w; if (w === "HV" || w === "BCAST" || w === "PAGE?") continue; return (cfg.sales || []).includes(w); } return false; };
  // 01/12 (bản tin 17:27): 3/5 ca ghim là khách đang làm việc với Sales (gửi bill chuyển khoản, hỏi gia hạn, chúc ngủ ngon) mà chưa
  // có tin bàn giao đọc được. Nhân viên nhắn cuối là Sales và HV không gửi clip mới → Sales đang xử lý, không ghim cho GV.
  const salesDangLam = (v) => !v.clip && nvCuoiLaSales(v.cv);
  const daGiao = (v) => salesDangLam(v) || !!(banGiao && daGiaoSales(banGiao, v.hv, v.tu, { salesDangLam: salesDangLam(v) }));
  // 02/12 (anh Dũng chốt): Tồn ca chỉ ưu tiên ca SỬA BÀI. Có bài = HV gửi clip / audio / link bài, hoặc ảnh kèm chữ nhờ sửa
  // (ảnh trơn có thể là bill chuyển khoản, ảnh lỗi app… nên không tính). Câu hỏi không kèm bài (app, sách, lịch…) bỏ khỏi ca thường.
  const NHO_SUA = /sửa|\bsua (bai|giup|dum|ho)\b|chấm|\bcham bai\b|xem (giúp|dùm|hộ|bài)|trả bài|\btra bai\b|nộp bài|\bnop bai\b|gửi bài|bài (tập|này) (em|e|chị|c) (gửi|tập)|nốt|ngón|nhịp/i;
  // 03/12 (anh Dũng duyệt): link (YouTube, Drive…) chỉ tính là bài khi kèm lời nhờ sửa; nhắc "sheet / soạn / bản nhạc / bài hát" thì
  // link là bài hát mẫu, không phải bài nộp (ca một học viên: gửi link YouTube nhờ soạn sheet tặng theo gói gia hạn).
  const SHEET = /sheet|soạn|\bsoan\b|bản nhạc|\bban nhac\b|bài hát|\bbai hat\b/i;
  const coBai = (v) => {
    const a = L.phanTichCho(v.cv, cfg); if (!a) return v.clip > 0;
    if (a.cho.some((m) => m.a.some((x) => x === "video" || x === "audio"))) return true; // clip / audio gửi thẳng
    if (!NHO_SUA.test(a.text)) return false;
    // Ảnh kèm lời nhờ sửa: tính (ảnh sheet có khoanh chỗ sai vẫn là bài). Link: thêm điều kiện không phải nhờ soạn sheet.
    return a.cho.some((m) => m.a.includes("photo")) || (a.cho.some((m) => L.laClip(m)) && !SHEET.test(a.text));
  };
  // Ca gấp: réo / nhắc lại / "đợi chút" rồi bỏ (giữ cả khi chưa gửi bài, anh Dũng chốt 02/12), CỘNG ca lai: báo đã chuyển khoản
  // VÀ có bài, vừa phải xác nhận CK vừa phải sửa bài ngay. Ca lai không bị loại vì Sales/bàn giao, vì phần sửa bài vẫn là của GV.
  const laiCK = (v) => v.daCK && coBai(v);
  // 02/12 (anh Dũng chốt): Page nhỏ không phải nơi sửa bài → ca Page nhỏ KHÔNG vào ca thường (kể cả có gửi bài), chỉ vào Ca gấp
  // khi học viên đang réo bên đó (không tính "đợi chút" của nhân viên rồi bỏ, không tính chỉ báo chuyển khoản).
  const laPN = (v) => v.cv?.pid === PN;
  const reoPN = (v) => !v.hold && !!L.phanTichCho(v.cv, cfg)?.reo;
  // 03/12 (anh Dũng chốt): Page lớn chỉ ghim hội thoại có tag HỌC VIÊN trên Pancake (khách gửi clip check trình độ không có tag này).
  // laHV trả true / false / null; null = chưa đọc được tag → GIỮ, không tự bỏ. Page nhỏ máy này không đọc được tag → theo luật réo ở trên.
  const khongPhaiHV = (v) => !laPN(v) && !!laHV && laHV(v.cid) === false;
  const gap = hv.filter((v) => v.loai === "gap" && !khongPhaiHV(v) && (!laPN(v) || reoPN(v)) && (laiCK(v) || (!v.sales && !salesDaXem(v) && !daGiao(v)))).sort(theoMoc);
  const thuong = hv.filter((v) => v.loai !== "gap" && !laPN(v) && !khongPhaiHV(v) && !v.sales && !salesDaXem(v) && !daGiao(v) && v.cho >= z.ghimTu && coBai(v)).sort(theoMoc);
  return { H, ngay, truc, tatCa, hv, conHV, gap, thuong, maCo, traLoiPageLon, coBai, laiCK, laPN, reoPN, khongPhaiHV, salesDaXem, salesDangLam, daGiao };
}

function taoBanTinCuonChieu({ ds, kho, lich, now, cfg, z, st, ghi = false, traMa = maKhoa, docLuc = null, banGiao = null, nhanLuc = null, laHV = null, nghi = null }) {
  const sv = st.viec || (st.viec = {});
  if (ghi && st.moc == null) st.moc = now;
  const { H, ngay, truc, tatCa, hv, conHV, gap, thuong, maCo, traLoiPageLon, laiCK } = locCa({ ds, kho, lich, now, cfg, z, traMa, banGiao, laHV });
  const laMo = (s) => s && s.ai && !s.het && !s.xong && !s.bo && !s.cu;

  // 1) Soát ca đã ghim: không còn trong danh sách chờ = đã có người trả lời (hoặc học viên thôi chờ).
  const soat = [], ketQua = [];
  for (const [k, s] of Object.entries(sv)) {
    if (conHV.has(k) || s.het || s.bo || s.cu || !s.so || !s.ai || !k.startsWith("hv|")) continue;
    const [, cid, tuS] = k.split("|"); const tu = +tuS;
    const cv = kho.convs.get(cid), r = aiTraLoi(cv, tu, cfg, z) || traLoiPageLon(cv, tu);
    // 02/12: so với người được giao TẠI LÚC trả lời (bot có thể thấy câu trả lời muộn, ví dụ trả lời ở Page lớn, rồi đã giao tiếp
    // cho người khác). Ca 1 bản tin 10:59: anh Dũng được giao 23:00, sửa 00:04, bot vẫn chuyển cho GV ca sáng.
    const ten = s.hv || cv?.hv || "";
    const giao = (r && [...(s.lichSu || [])].reverse().find((x) => x.ai && x.luc <= r.luc)?.ai) || s.ai, dung = !!r && r.ai === giao;
    // Câu trả lời có TRƯỚC lúc ghim = bot ghim nhầm (dữ liệu thiếu lúc ghim), không tính cho ai.
    const lucGhim = s.lichSu?.[0]?.luc ?? s.gui, nham = !!r && r.luc < lucGhim;
    const gioTL = r ? gioNgay(r.luc, now) + (r.oPage ? ` ở ${r.oPage}` : "") : "";
    // Dữ liệu hội thoại đã bị dọn (quá hạn giữ) nên không còn tin nào từ lúc HV chờ: chưa xác minh được, không kết luận.
    const matDL = !r && !(cv && L.tinCua(cv).some((m) => m.ts >= tu));
    // 01/12 (anh Dũng): ca đã ghim phải xong trong ca của người được giao ĐẦU TIÊN. Hết ca chưa xử lý mà người khác làm
    // → +1 WU người làm thay, −1 WU người được giao (cộng trừ vào WU của chính ca đó). Bot chỉ ghi "quá ca" để QL xét
    // (QL còn xét trình tự từ dưới lên và ngoại lệ quá tải); audit CHƯA tự cộng trừ (chưa có QD-AUDIT).
    const goc = s.lichSu?.find((x) => x.ai)?.ai || giao;
    const hetCa = r && !nham ? hetCaLuc(lich, goc, lucGhim) : null;
    const quaCa = !!(r && !nham && r.ai !== goc && hetCa && r.luc >= hetCa);
    // 03/12 (anh Dũng duyệt): người được giao hết ca đúng lúc bot nghỉ (máy ngủ) → đánh dấu để QL không tính cộng trừ WU.
    const botNghi = quaCa && lucBotNghi(nghi, hetCa);
    // 01/12: bản tin bỏ hẳn việc Sales → ca cũ đã giao Sales chỉ ghi sổ, không hiện dòng soát.
    if (giao !== "Sales") soat.push(matDL ? `⌛ ${ten} - chưa xác minh được ai trả lời (giao ${giao})`
      : !r ? `➖ ${ten} - bỏ ghim, tin cuối không cần trả lời (giao ${giao})`
      : nham ? `🚫 ${ten} - ghim nhầm, ${r.ai} đã trả lời ${gioTL}`
      : quaCa ? `↪️ ${ten} - ${r.ai} làm thay ${gioTL} (giao ${goc}, quá ca${botNghi ? " lúc bot nghỉ" : ""})`
      : dung ? `✅ ${ten} - ${r.ai} xong ${gioTL}`
      : `↪️ ${ten} - ${r.ai} làm thay ${gioTL} (giao ${giao})`);
    ketQua.push({ luc: now, so: s.so, ngay, hv: ten, cid, page: s.page || null, tu, giao, lichSuGiao: s.lichSu || [{ ai: giao, luc: s.gui }],
      traLoi: r ? r.ai : null, lucTraLoi: r ? r.luc : null, pageTraLoi: r?.oPage || null, dungNguoi: dung && !nham, ghimNham: nham, chuaXacMinh: matDL, baoXongSai: s.xongSai || 0,
      quaCa: quaCa ? { giaoDau: goc, lamThay: r.ai, hetCa, botNghi } : null });
    if (ghi) { s.het = now; s.kq = r ? { ai: r.ai, luc: r.luc, dung } : { ai: null }; }
  }

  // 2) Ca đang ghim: báo xong mà lượt đọc sau đó vẫn thấy chờ → mở lại; người giao hết ca → trả về hàng chờ.
  const dong = new Map(); // key → { v, s, tt, ai, ve }
  const tra = new Set(), xongSai = new Set();
  for (const v of hv) {
    const s = sv[v.key]; if (!s || s.bo || s.cu || !s.ai) continue;
    if (s.xong && docLuc && docLuc > s.xong) { xongSai.add(v.key); if (ghi) { s.xongSai = (s.xongSai || 0) + 1; s.xong = null; s.gui = now; s.n30 = null; s.n60 = null; } }
    if (s.xong) continue;
    const giuDuoc = s.ai === "Sales" || s.ai === "Thầy Minh" || (s.ai === z.quanLy ? !truc.length : truc.includes(s.ai));
    if (!giuDuoc) tra.add(v.key);
  }
  // Ca đã ghim mà nay không còn thuộc diện ghim (ví dụ việc Sales thường) → bỏ ghim, không báo.
  const thuocDien = new Set([...gap.slice(0, z.toiDaGap), ...thuong].map((v) => v.key));
  for (const [k, s] of Object.entries(sv)) if (laMo(s) && conHV.has(k) && !thuocDien.has(k) && ghi) s.bo = now;

  // 3) Tải hiện tại của từng người (ca đang mở, chưa bị trả về).
  const tai = {}; let tong = 0;
  for (const v of hv) { const s = sv[v.key]; if (laMo(s) && thuocDien.has(v.key) && !tra.has(v.key)) { tai[s.ai] = (tai[s.ai] || 0) + 1; tong++; } }
  const coChoTrong = (g) => (tai[g] || 0) < z.moiNguoi;
  const chon = (v) => {
    if (v.sales && !laiCK(v)) return "Sales"; // ca lai CK + bài: giao GV (phần sửa bài)
    if (!truc.length) return (tai[z.quanLy] || 0) < z.moiNguoi ? z.quanLy : null;
    const ung = truc.filter(coChoTrong); if (!ung.length) return null;
    if (v.loai === "tin-troi") { const g = v.xem.find((x) => ung.includes(x)); if (g) return g; }
    const g = gvGanNhat(v.cv, cfg); if (g && ung.includes(g)) return g;
    return [...ung].sort((a, b) => (tai[a] || 0) - (tai[b] || 0))[0];
  };
  const giao = (v, tt) => {
    const s = sv[v.key];
    const ai = chon(v); if (!ai) return false;
    tai[ai] = (tai[ai] || 0) + 1; tong++;
    dong.set(v.key, { v, s, tt, ai, ve: s?.ai || null });
    return true;
  };

  // 4) Ca gấp trước (ghim ngay), rồi ca thường theo thứ tự ngược Pancake tới khi hết chỗ.
  let conCho = 0;
  for (const nhom of [gap.slice(0, z.toiDaGap), thuong]) {
    for (const v of nhom) {
      const s = sv[v.key];
      if (laMo(s) && !tra.has(v.key)) {
        // 01/12 (anh Dũng duyệt): bỏ nhắc 30′/60′ ở bản cuốn chiếu. Hạn là "xong trong ca của GV được giao" và form Tồn ca
        // không còn dấu nhắc, nên trước đây tới mốc 30′/60′ bot gửi lại nguyên danh sách y hệt tin trước. Chỉ còn mở lại khi báo xong sai.
        const tt = xongSai.has(v.key) ? "xongSai" : null;
        if (tt) dong.set(v.key, { v, s, tt, ai: s.ai, ve: null });
        continue;
      }
      if (s?.xong) continue; // GV đã báo xong, chờ lượt đọc sau để kiểm (không chiếm chỗ, không ghim lại)
      if (tong >= z.toiDaMo || !giao(v, tra.has(v.key) ? "doiCa" : "moi")) { if (nhom === thuong) conCho++; }
    }
  }
  // Ca bị trả về mà chưa giao lại được (hết chỗ): bỏ ghim, chờ lượt sau.
  if (ghi) for (const k of tra) if (!dong.has(k)) { const s = sv[k]; (s.lichSu ||= []).push({ ai: null, luc: now, lyDo: "hết ca, chờ giao lại" }); s.ai = null; s.bo = now; }

  // Thẻ GV (im lặng / cả trang im / giờ không ai trực): báo 1 lần khi mới có.
  const theGV = tatCa.filter((v) => LOAI_GV.has(v.loai) && !sv[v.key]);

  if (ghi) {
    for (const h of dong.values()) {
      let s = h.s;
      if (!s || s.bo || h.tt === "moi") { s = sv[h.v.key] = { ...(s || {}), gui: now, so: s?.so || soMoi(st, ngay), bo: null, het: null, xong: null, n30: null, n60: null }; h.s = s; }
      s.hv = h.v.hv; s.page = h.v.page;
      if (s.ai !== h.ai) { (s.lichSu ||= []).push({ ai: h.ai, luc: now }); if (h.tt === "doiCa") { s.gui = now; s.n30 = null; s.n60 = null; s.nhan = null; s.chuyen = false; } }
      s.ai = h.ai;
      if (h.tt === "leo") { s.n60 = now; s.n30 = s.n30 || now; }
      if (h.tt === "nhac") s.n30 = now;
    }
    for (const v of theGV) sv[v.key] = { gui: now, so: soMoi(st, ngay), ai: z.quanLy, theGV: true };
    for (const [k, s] of Object.entries(sv)) {
      if (s.theGV && !tatCa.some((v) => v.key === k) && !s.het) s.het = now;
      const xong = s.het || s.xong || s.bo;
      if (xong && now - xong > 24 * 3600e3) delete sv[k];
    }
  }

  const ds2 = [...dong.values()];
  if (!ds2.length && !soat.length && !theGV.length) return { text: null, soMoi: 0, soNhac: 0, soLeo: 0, soTon: 0, soSoat: 0, soCho: conCho, ketQua };
  // 30/11 (anh Dũng, lần 3): mỗi bản tin liệt kê ĐỦ các ca đang ghim, đánh số 1, 2, 3… đúng thứ tự từ DƯỚI CÙNG Pancake lên,
  // mỗi dòng: "1. Tên HV - chờ … - GV xử lý: …". Ca mới / giao lại / nhắc thì có dấu ở cuối dòng.
  const dsMo = [];
  for (const v of [...gap.slice(0, z.toiDaGap), ...thuong]) {
    const h = dong.get(v.key), s = h?.s ?? sv[v.key];
    if (h) dsMo.push(h); else if (laMo(s) && !tra.has(v.key)) dsMo.push({ v, s, tt: null, ai: s.ai });
  }
  const dem = { moi: 0, doiCa: 0, xongSai: 0, nhac: 0, leo: 0 };
  // Form chốt 01/12 (anh Dũng): "1. Tên - 6h20p - A27392 - Đức Hiếu". Gộp page lớn/nhỏ, không nêu page, không chữ "đã chờ"/"GV xử lý".
  const dongVb = (h, i) => {
    if (h.tt) dem[h.tt]++;
    return `${i + 1}. ${h.v.hv} - ${tgGon(h.v.cho)} - ${maCo(h.v.cv) || "chưa có mã"} - ${h.ai}`;
  };
  const thuongDs = dsMo.filter((h) => h.v.loai !== "gap").sort((a, b) => a.v.mocPk - b.v.mocPk);
  const gapDs = dsMo.filter((h) => h.v.loai === "gap").sort((a, b) => a.v.mocPk - b.v.mocPk);
  const out = [];
  if (thuongDs.length) out.push("", ...thuongDs.map((h, i) => dongVb(h, i)));
  // 01/12 (anh Dũng duyệt): ca gấp đánh số NỐI TIẾP danh sách chính, để "xong 3" chỉ trỏ đúng 1 dòng.
  if (gapDs.length) out.push("", "🔴 Ca gấp", ...gapDs.map((h, i) => dongVb(h, thuongDs.length + i)));
  // Bảng "số thứ tự trên bản tin → việc" để lệnh nhận/xong/chuyển hiểu đúng số GV nhìn thấy (form 30/11 không còn #số).
  // Chỉ lưu khi bản tin thật sự được gửi (ghi = true, và st chỉ được giữ lại sau khi gửi Zalo thành công).
  if (ghi) st.stt = { luc: now, ds: [...thuongDs, ...gapDs].map((h) => ({ so: (h.s || sv[h.v.key])?.so ?? null, hv: h.v.hv })) };
  // 30/11 (anh Dũng): GV đang trong ca mà im từ 30 phút → báo anh Dũng, mỗi quãng im báo 1 lần.
  const imDs = theGV.filter((v) => v.loai === "gv-im"), khacGV = theGV.filter((v) => v.loai !== "gv-im");
  if (imDs.length) out.push("", "⏸ GV im trong ca", ...imDs.map((v, i) =>
    `${i + 1}. ${v.gv} - im ${tgGon(v.phut)} - ${v.cuoi ? `tin cuối ${L.hhmm(v.cuoi)}` : `chưa có tin từ ${L.hhmm(v.tS)}`}`));
  if (khacGV.length) out.push("", `👤 ${z.quanLy}`, ...khacGV.map((v) => noiDung(v, lich, now, traMa, z)));
  const giu = Object.entries(tai).filter(([g, n]) => n && g !== "Sales").map(([g, n]) => `${g} ${n}/${z.moiNguoi}`).join(" · ");
  if (giu) out.push("", `📌 Đang giữ: ${giu}`);
  // 01/12 (anh Dũng): bỏ dòng "📦 Còn … ca chờ chưa ghim" và bỏ dòng đếm ở đầu tin.
  if (soat.length) out.push("", "🔎 Soát lại", ...soat);
  if (dsMo.length || soat.length) out.push("", ...CHE_TAI);
  const dNghi = nghi ? dongNghi(nghi, now, z.gioIm) : null; // chỉ thêm vào bản tin sẵn có nội dung, không tự gửi riêng
  return { text: [`📋 Tồn ca ${L.hhmm(nhanLuc ?? now)}`, ...(dNghi ? [dNghi] : []), ...out].join("\n"),
    soMoi: dem.moi, soNhac: dem.nhac, soLeo: dem.leo, soTon: 0, soSoat: soat.length, soCho: conCho, soMo: dsMo.length, ketQua };
}

/** Tên người nhận khi "chuyển": tên GV chuẩn, tên viết tắt trên sheet, Sales, anh Dũng, Thầy Minh. Trả { ten } hoặc { loi }. */
export function timNguoi(chu, cfg, z = ZALO_MAC_DINH) {
  const q = boDau(chu).replace(/^(cho|sang|qua)\s+/, "").replace(/\s+/g, " ");
  if (!q) return { loi: "thiếu tên người nhận" };
  if (/^(sale|sales)$/.test(q)) return { ten: "Sales" };
  if (/^(anh )?dung$|^quoc dung$/.test(q)) return { ten: z.quanLy };
  if (/^(thay )?minh$|^hoang minh$/.test(q)) return { ten: "Thầy Minh" };
  const ung = new Set();
  for (const [tat, ten] of Object.entries(cfg.tenLich || {})) if (boDau(tat) === q) ung.add(ten);
  for (const g of cfg.gv || []) { const b = boDau(g); if (b === q || b.split(" ").pop() === q) ung.add(g); }
  if (ung.size === 1) return { ten: [...ung][0] };
  if (ung.size > 1) return { loi: `tên "${String(chu).trim()}" trùng (${[...ung].join(", ")}), ghi rõ hơn` };
  return { loi: `không biết "${String(chu).trim()}" là ai` };
}

/**
 * Lệnh GV trả lời trong nhóm. Trả câu xác nhận (gửi lại nhóm) hoặc null nếu không phải lệnh.
 * nhận 12 → người đó nhận, tính lại giờ nhắc · xong 12 13 → thôi nhắc · chuyển Hiếu 12 → đổi người, tính lại giờ nhắc.
 */
export function xuLyLenh(text, st, cfg, now, nguoi, z = ZALO_MAC_DINH) {
  z = { ...ZALO_MAC_DINH, ...z };
  const t = String(text || "").normalize("NFC").replace(/@Bot Vận Hành Sửa Bài|@Bot\b/gi, " ").replace(/\s+/g, " ").trim();
  const b = boDau(t);
  const m = b.match(/(^|\s)(nhan|xong|done|chuyen|giao)(\s|$|#|\d)/);
  if (!m) return null;
  const lenh = m[2] === "done" ? "xong" : m[2] === "giao" ? "chuyen" : m[2];
  // Số việc: chỉ lấy số đứng sau chữ lệnh (tránh bắt nhầm số trong tên).
  const sauLenh = t.slice(m.index + m[1].length + m[2].length); // boDau giữ nguyên độ dài chuỗi NFC
  let ten = null, phanSo = sauLenh;
  if (lenh === "chuyen") {
    const vt = sauLenh.search(/#?\b\d{1,4}\b/);
    const r = timNguoi(vt >= 0 ? sauLenh.slice(0, vt) : sauLenh, cfg, z);
    if (r.loi) return `❓ Chưa chuyển được: ${r.loi}`;
    ten = r.ten; phanSo = vt >= 0 ? sauLenh.slice(vt) : "";
  }
  const so = [...phanSo.matchAll(/#?\b(\d{1,4})\b/g)].map((x) => +x[1]);
  if (!so.length) return `❓ ${nguoi || "Bạn"} ghi thêm số việc, ví dụ "${lenh === "chuyen" ? "chuyển Hiếu 12" : lenh === "nhan" ? "nhận 12" : "xong 12"}"`;
  const viec = Object.values(st.viec || {}).filter((s) => s.so && !s.cu && !s.het);
  // 01/12: có bảng số thứ tự của bản tin gần nhất (form cuốn chiếu) thì số GV gõ là SỐ DÒNG trên bản tin, đổi sang số việc nội bộ.
  // Không có bảng (bản tin kiểu cũ còn hiện #số) thì số GV gõ chính là số việc.
  const bang = Array.isArray(st.stt?.ds) ? st.stt.ds : null;
  const soNoi = (n) => (bang ? bang[n - 1]?.so ?? null : n);
  const ok = [], khong = [];
  for (const n of so) {
    const sn = soNoi(n);
    const s = sn == null ? null : viec.find((x) => x.so === sn && !x.xong);
    if (!s) { khong.push(n); continue; }
    if (lenh === "xong") s.xong = now;
    else {
      s.gui = now; s.n30 = null; s.n60 = null;
      if (lenh === "nhan") s.nhan = nguoi || "có người";
      else { s.ai = ten; s.chuyen = true; s.nhan = null; }
    }
    ok.push(n);
  }
  // Xác nhận ghi kèm tên HV để GV thấy ngay nếu bot hiểu nhầm dòng.
  const ds = (a) => a.map((n) => (bang ? `${n}${bang[n - 1]?.hv ? ` (${bang[n - 1].hv})` : ""}` : "#" + n)).join(", ");
  const phan = [];
  // 01/12: bản cuốn chiếu không còn nhắc 30′ → câu xác nhận bỏ "30′ nữa chưa xong bot nhắc lại".
  const duoiNhac = z.cuonChieu ? "" : `, ${z.nhac}′ nữa chưa xong bot nhắc lại`;
  if (ok.length) phan.push(lenh === "xong" ? `✅ ${ds(ok)}: đã xong${nguoi ? ` (${nguoi})` : ""}, ${z.cuonChieu ? "lượt đọc sau bot kiểm lại trên Pancake" : "bot thôi nhắc"}`
    : lenh === "nhan" ? `👍 ${ds(ok)}: ${nguoi || "đã có người"} nhận${duoiNhac}`
    : `🔁 ${ds(ok)}: chuyển cho ${ten}${duoiNhac}`);
  if (khong.length) phan.push(`❓ Không thấy việc ${ds(khong)} (đã xong, đã hết hoặc sai số)`);
  return phan.join("\n");
}

/** Cắt tin dài thành nhiều tin ≤ 1900 ký tự (Zalo cho tối đa 2000), cắt ở ranh giới dòng. */
export function catTin(text, max = 1900) {
  const out = []; let cur = "";
  for (const d of text.split("\n")) {
    const dong = d.length > max ? d.slice(0, max - 1) + "…" : d;
    if (cur && cur.length + 1 + dong.length > max) { out.push(cur); cur = dong; } else cur = cur ? cur + "\n" + dong : dong;
  }
  if (cur) out.push(cur);
  return out;
}

const API = (token, m) => `https://bot-api.zaloplatforms.com/bot${token}/${m}`;
const sach = (e, token) => String(e?.message || e).split(token).join("***").slice(0, 160);

/** Như catTin nhưng giữ đúng vị trí các đoạn in đậm / đổi màu. Trả [{ text, styles }]. */
export function catCoMau(text, styles = [], max = 1900) {
  const out = []; let dau = 0;
  while (dau < text.length) {
    let het = text.length; if (het - dau > max) { const x = text.lastIndexOf("\n", dau + max); het = x > dau ? x : dau + max; }
    out.push({ text: text.slice(dau, het), styles: styles.filter((s) => s.start < het && s.start + s.len > dau).map((s) => { const a = Math.max(s.start, dau), b = Math.min(s.start + s.len, het); return { ...s, start: a - dau, len: b - a }; }) });
    dau = text[het] === "\n" ? het + 1 : het;
  }
  return out;
}

/** Gửi tin qua Zalo Bot. `styles` (03/12): đoạn in đậm / đổi màu theo text_styles của Zalo. Không bao giờ ghi mã bot ra log. */
export async function guiZalo(token, chatId, text, styles = null) {
  for (const phan of styles?.length ? catCoMau(text, styles) : catTin(text).map((x) => ({ text: x }))) {
    const gui = async (kem) => {
      const r = await fetch(API(token, "sendMessage"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chatId, text: phan.text, ...kem }), signal: AbortSignal.timeout(20e3) });
      return { r, j: await r.json().catch(() => ({})) };
    };
    try {
      let { r, j } = await gui(phan.styles?.length ? { text_styles: phan.styles } : {});
      if (!j.ok && phan.styles?.length) ({ r, j } = await gui({})); // Zalo không nhận định dạng → gửi chữ thường, không để mất tin
      if (!j.ok) return { ok: false, loi: `Zalo trả lỗi ${j.error_code ?? r.status}: ${String(j.description || "").slice(0, 120)}` };
    } catch (e) { return { ok: false, loi: sach(e, token) }; }
  }
  return { ok: true };
}

/** Chờ tin mới gửi tới bot (long-poll 30 giây). Lỗi 408 = không có tin mới. */
export async function layTinMoi(token) {
  try {
    const r = await fetch(API(token, "getUpdates"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ timeout: "30" }), signal: AbortSignal.timeout(45e3) });
    const j = await r.json().catch(() => ({}));
    if (j.ok) return { ds: Array.isArray(j.result) ? j.result : j.result ? [j.result] : [] };
    if (j.error_code === 408) return { ds: [] };
    return { ds: [], loi: `Zalo trả lỗi ${j.error_code ?? r.status}: ${String(j.description || "").slice(0, 120)}` };
  } catch (e) { return { ds: [], loi: sach(e, token) }; }
}
