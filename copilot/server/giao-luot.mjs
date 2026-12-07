// GIAO VIỆC THEO LƯỢT 30 PHÚT (luật ghim của Thầy Minh, thư 03/12/2026; anh Dũng duyệt "Đổi theo Thầy" tối 03/12).
// Bật bằng cau-hinh.json → "zalo": { "theoLuot": true }. Đặt false là quay về bản cuốn chiếu cũ.
// CHỈ ghim, giao và ghi sổ. KHÔNG cộng trừ WU (luật lương chờ Thầy ban hành).
//
// - Ca gấp (réo, bất mãn, kêu thầy liên tục, hẹn rồi bỏ) đứng trước ca tồn, bất kể chờ bao lâu. Từ 04/12 báo chuyển khoản không còn là ca gấp.
// - Ca tồn: Xử lý vấn đề → Sửa bài → Giải đáp; cùng loại thì chờ lâu hơn lên trước.
// - Mỗi GV đang trực cầm tối đa 2 WU việc; ca còn dưới 30 phút thì 1 WU; còn dưới 15 phút thì không giao.
// - Hạn 30 phút. Quá hạn: ca gấp chuyển ngay; ca tồn giữ thêm một lượt rồi mới chuyển; ca nhận chuyển quá hạn thì chuyển tiếp.
// - Không ai trực: không giao ai, ca dồn sang lượt đầu của ca sau; ca gấp thì báo quản lý.
import * as L from "./van-hanh-luat.mjs";
import { daGiaoSales, salesPin, tenDu } from "./messenger-ban-giao.mjs";
import { dongNghi, lucBotNghi } from "./bot-nghi.mjs";
import { locCa, aiTraLoi, gvGanNhat, maKhoa, gioNgay, soMoi, hetCaLuc, tgGon, LOAI_GV } from "./zalo-bao.mjs";

const PHUT = 60e3, HAN = 30 * PHUT;
export const VIEC = { // trọng số theo chính sách lương
  "xu-ly": { ten: "Xử lý vấn đề", wu: 0.3, thuTu: 0 },
  "sua-bai": { ten: "Sửa bài", wu: 1, thuTu: 1 },
  "giai-dap": { ten: "Giải đáp", wu: 0.3, thuTu: 2 },
};
// Hỏi sách, giao hàng, khoá mới: việc của Sales (chỉ xét khi không gửi bài).
const VIEC_SALES = /kho[áa] học đồng hành|(gửi|nhận|ship|giao|có).{0,12}sách.{0,25}(chưa|khi nào|bao giờ|ship|không|ko|mới)|sách.{0,20}(chưa (gửi|tới|đến|có)|khi nào|bao giờ|ship)|\+84\d{9}/i;

// 04/12 (anh Dũng duyệt ở chat Tối ưu bot, "Duyệt cả 3"): việc tiền nong, bảo lưu, giao sách mà mẫu Sales cũ chưa bắt (chỉ xét khi không gửi bài).
const SALES_THEM = /bảo lưu|\bbao luu\b|hoàn (lại )?tiền|(trả|đòi) lại tiền|(dừng|ngưng|hu[ỷy]) (luôn )?kho[áa]|chi phí|phụ thu|shipper|giao hàng|nhận (được |đc |dc )?(tiền|tìn)|(tiền|tìn) (về |tới |đến )?chưa/i;
// Học viên nhắn chữ rồi mới gửi ảnh: mốc chờ tính từ tấm ảnh nên phần chữ đứng trước bị rơi (ca Tống Nhi 04/12: "em gửi địa chỉ để nhận sách ạ" + ảnh).
// Khi lượt chờ chỉ có ảnh / tệp, không chữ, thì xét thêm chữ học viên nhắn từ sau tin nhân viên cuối để biết có phải việc Sales không.
const SALES_ANH = /địa chỉ|\bstk\b|chuyển khoản|\bck\b|bill|biên lai/i;
export const chuTruocAnh = (cv) => { const ms = cv ? L.tinCua(cv) : []; let i = ms.length - 1; while (i >= 0 && ["HV", "BCAST", "PAGE?"].includes(ms[i].w)) i--; return ms.slice(i + 1).filter((m) => m.w === "HV" && m.x).map((m) => m.x).join(" / "); };
// 04/12 (anh Dũng duyệt "Bỏ"): lượt chờ chỉ có ảnh / tệp, không chữ, và từ sau tin nhân viên cuối học viên cũng không nhắn câu nào có nghĩa
// → không ai giải đáp được, không giao GV (ca A04598: 1 ảnh từ 01/12 đứng đầu mục Giải đáp vì chờ lâu nhất).
export const coNguCanh = (cv) => { const ms = cv ? L.tinCua(cv) : []; let i = ms.length - 1; while (i >= 0 && ["HV", "BCAST", "PAGE?"].includes(ms[i].w)) i--; return ms.slice(i + 1).some((m) => m.w === "HV" && (m.x || "").trim() && L.coNghia({ ...m, a: [] })); };
/** Việc của Sales (không giao GV): máy đã gắn cờ Sales, hoặc không gửi bài mà báo chuyển khoản / hỏi sách, tiền, bảo lưu. */
export const laViecSales = (v, a, text, coBai) => !!v.sales || (!coBai && (!!a?.daCK || VIEC_SALES.test(text) || SALES_THEM.test(text)));
// 04/12 (anh Dũng duyệt): Giải đáp chỉ nhận câu hỏi thật. Lời báo bận, hẹn lại ngày gửi bài, cảm ơn (không kèm câu hỏi) và lời rút lại câu hỏi
// ("thầy bỏ qua tin nhắn giùm e", "e hiểu rồi") không giao GV. Đo trên kho 01:00 ngày 04/12: 27 ca Giải đáp thì khoảng 12 ca là loại này.
const HOI = /\?|(?<![a-zà-ỹ])(sao|nào|gì|(ở|là|tới|đến|chỗ) đâu|đâu (ạ|thầy|vậy|nhỉ|rồi|ta)|bao (giờ|lâu|nhiêu)|ntn|thế nào|như nào|hả|hỏi|xin (phép|hỏi|link|tài liệu|bài|sheet|thêm|lại|file|video)|nhờ|giúp|dùm|giùm|hộ|(được|đc|dc|phải|đúng) (không|ko|k|hông)|(không|ko|k|hông|chưa) (ạ|ah?|thầy|vậy|nhỉ))(?![a-zà-ỹ])/i;
const KHONG_HOI = /c[ảá]m [ơo]n|thanks?|\btks\b|bận|công tác|(về|ở) quê|đi (chơi|vắng|du lịch)|(gửi|nộp|trả) (lại )?(bài|thầy|cô)|chưa (có )?(time|thời gian|kịp) (để )?tập/i;
const RUT_LAI = /bỏ qua tin|(?<![a-zà-ỹ])(em|e|chị|c|mình|anh|a) hiểu (rồi|rùi|ròi|r)(?![a-zà-ỹ])|(không|ko|k) cần (nữa|trả lời)/i;
/** Ca Giải đáp có phải câu hỏi thật không (true = giao GV). Chỉ có ảnh / tệp mà không có chữ thì vẫn giữ. */
export const laHoiThat = (cacTin) => {
  const chu = cacTin.map((m) => (m.x || "").trim()).filter(Boolean); if (!chu.length) return true;
  if (RUT_LAI.test(chu[chu.length - 1])) return false;
  const text = chu.join(" / ");
  return HOI.test(text) || !KHONG_HOI.test(text);
};

// 05/12 (anh Dũng duyệt, DL-056): AI đọc cả đoạn chat rồi phân loại (server/ai-doc-ca.mjs). Riêng chuyện hoàn tiền, nghỉ học thì luôn báo quản lý, không tuỳ AI.
const NGHI_HOC = /hoàn (lại )?tiền|(trả|đòi) lại tiền|hu[ỷy] (luôn )?kho[áa]|(dừng|ngưng|nghỉ) (luôn )?kho[áa]|nghỉ học luôn/i;

// Có clip thật thì là Sửa bài. Báo lỗi kèm ảnh chụp màn hình là Xử lý vấn đề, không phải bài.
// Trình bày: tên GV, tên học viên, mã khoá in đậm; chữ GẤP in đậm màu đỏ, TỒN in đậm màu xanh (anh Dũng 03/12). Mỗi dòng là mảng các mẩu chữ.
const dam = (x) => ({ x: String(x), st: ["b"] }), DO = (x) => ({ x: String(x), st: ["b", "c_db342e"] }), XANH = (x) => ({ x: String(x), st: ["b", "c_f7b503"] }); // 05/12 Quốc Dũng: TỒN màu vàng (Zalo không có xanh nước biển; trước là cam, xanh lá)
export function veBong(cacDong) {
  let text = ""; const styles = [];
  cacDong.forEach((d, i) => { if (i) text += "\n"; for (const p of [].concat(d)) { const o = typeof p === "string" ? { x: p } : p; if (o.st && o.x) styles.push({ start: text.length, len: o.x.length, st: o.st }); text += o.x; } });
  return { text, styles };
}

export const loaiViec = (text, coBai, clip = coBai) => (clip ? "sua-bai" : L.XU_LY.test(text) ? "xu-ly" : coBai ? "sua-bai" : "giai-dap");

// 04/12 (anh Dũng): 03:00–08:00 không gửi bản tin, đúng 08:00 thì đưa ngay các tin học viên nhắn trong đêm vào lượt sáng.
// Vì sao cần: ngưỡng "chờ" chỉ đếm phút có GV trực, nên lúc 08:01 tin nhắn 04:00 mới tính 1 phút và chưa thành việc (thử trên tin thật 02 và 03/12).
// Tính từ 00:00 để người nhắn 02:10 (sau lượt cuối, không ai trực) không bị xếp sau người nhắn 04:00. Giữ suốt ngày để ca không tự biến mất ở lượt 08:30.
export function themTinDem(ds, kho, now, cfg, gioIm = [3, 8]) {
  const VN = 7 * 3600e3, dauNgay = Math.floor((now + VN) / 864e5) * 864e5 - VN, hetIm = dauNgay + gioIm[1] * 3600e3;
  if (now < hetIm) return ds;
  const daCo = new Set(ds.flatMap((c) => (c.ds || [c]).map((x) => x.cid)).filter(Boolean)), them = [];
  for (const cv of kho.convs.values()) {
    if (daCo.has(cv.cid)) continue;
    const a = L.phanTichCho(cv, cfg); if (!a || a.tCho < dauNgay || a.tCho >= hetIm) continue;
    them.push({ id: `dem|${cv.cid}|${a.tCho}`, loai: "hv-cho", muc: "vua", phut: Math.round((now - a.tCho) / 60e3), hv: cv.hv, page: L.PAGE_TEN[cv.pid] || cv.pid, cid: cv.cid, tu: a.tCho, clip: a.clip, sales: a.sales, daCK: a.daCK });
  }
  return them.length ? [...ds, ...them] : ds;
}

/** Dựng các bong bóng của một lượt. Ghi thẳng vào `st` (máy chủ truyền bản sao, chỉ giữ lại khi gửi được). */
export function taoBanTinTheoLuot({ ds, kho, lich, now, cfg, z, st, traMa = maKhoa, docLuc = null, banGiao = null, nhanLuc = null, laHV = null, nghi = null, aiDoc = null }) {
  const sv = st.viec || (st.viec = {}), ngay = L.ngayVH(now);
  // Lượt gửi trễ dưới 5 phút thì hạn tính theo mốc khung (22:30 → 23:00); trễ hơn (máy vừa thức) thì đủ 30 phút từ lúc gửi.
  const goc = nhanLuc != null && now >= nhanLuc && now - nhanLuc <= 5 * PHUT ? nhanLuc : now, hanMoi = goc + HAN;
  ds = themTinDem(ds, kho, now, cfg, z.gioIm);
  const c = locCa({ ds, kho, lich, now, cfg, z, traMa, banGiao, laHV });

  // 1) Những ca thuộc diện giao, xếp theo thứ tự ưu tiên.
  const cho = [], salesQL = [], thanQL = [], pinTre = [], trungTen = new Map(); let soPin = 0, soAI = 0;
  for (const cid of new Set(c.hv.map((v) => v.cid))) { const t = tenDu(kho.convs.get(cid)?.hv); trungTen.set(t, (trungTen.get(t) || 0) + 1); }
  for (const v of c.hv) {
    const a = L.phanTichCho(v.cv, cfg), text = a?.text || "", coBai = c.coBai(v);
    v.viec = loaiViec(text, coBai, !!a?.cho.some((m) => m.a.some((x) => x === "video" || x === "audio"))); v.wu = VIEC[v.viec].wu; v.gap = v.loai === "gap";
    if (c.khongPhaiHV(v)) continue;
    // 04/12 (anh Dũng): Sales đã pin ca này cho GV trong nhóm Messenger thì không giao lại. Hai học viên cùng tên đang chờ thì không biết Sales pin ai → vẫn giao.
    // Pin quá 60 phút mà vẫn chưa ai trả lời thì báo quản lý một lần, kẻo bot né rồi không còn ai nhắc (02/12 có ca pin 23:01, 12:32 hôm sau mới trả lời).
    const pin = banGiao && trungTen.get(tenDu(v.hv)) === 1 ? salesPin(banGiao, v.hv, v.tu) : null;
    if (pin) { soPin++; if (now - pin.gio >= 60 * PHUT) pinTre.push({ v, pin }); continue; }
    // 04/12 (anh Dũng: "bỏ hẳn việc của sales ra khỏi bảng tin… tập trung tối đa vào các tác vụ đã chốt"):
    // - Báo chuyển khoản không còn làm ca thành GẤP. Có bài kèm theo thì vẫn giao như một ca Sửa bài; gấp chỉ khi học viên réo, bất mãn,
    //   kêu thầy liên tục hoặc bị hẹn "đợi chút" rồi bỏ. Chỉ báo chuyển khoản mà không có bài là việc Sales.
    // - Kêu thầy liên tục hoặc bất mãn mà nội dung là việc Sales (hoàn tiền, học phí, gia hạn…; không có bài) thì KHÔNG giao GV;
    //   báo một lần trong bong bóng quản lý để vẫn có người biết (anh Dũng duyệt 04/12; luật ghim 03/12 của Thầy: bất mãn phải có người xử lý).
    // - Giải đáp chỉ nhận câu hỏi thật (laHoiThat).
    if (v.gap && a && !a.reo) v.gap = false;
    const viecSales = laViecSales(v, a, text, coBai) || (!coBai && !text && SALES_ANH.test(chuTruocAnh(v.cv)));
    const ai = a && aiDoc ? aiDoc(v.cv) : null;
    // 06/12 (Quốc Dũng): chữ dễ bị nghi là gấp ("lâu", "hoài", "alo"…) thì AI phải đọc cả đoạn rồi mới được xếp GẤP.
    // Bật AI mà ca này AI chưa đọc xong → xếp TỒN, lượt sau AI đọc rồi quyết (ca A06013 "Lâu quá mới gửi bài cho thầy" bị xếp GẤP lúc 00:30).
    if (aiDoc && !ai && v.gap) v.gap = false;
    // Page nhỏ chỉ vào bản tin khi đang réo thật: AI đọc rồi mới quyết (chưa đọc thì chờ lượt sau).
    if (c.laPN(v)) { if (!(ai ? ai.gap : v.gap) || !c.reoPN(v) || v.sales || c.salesDaXem(v) || c.daGiao(v)) continue; v.gap = true; }
    else if (ai) {
      // Có clip thật thì luôn là Sửa bài, AI chỉ quyết gấp hay không (không để AI làm rơi bài học viên gửi).
      const clip = a.cho.some((m) => m.a.some((x) => x === "video" || x === "audio")), loai = clip ? "sua-bai" : ai.loai, nghiHoc = NGHI_HOC.test(text);
      if (!VIEC[loai]) {
        if (nghiHoc) salesQL.push({ v, vi: "hỏi hoàn tiền / nghỉ học" });
        else if (loai === "sales" && ai.gap) salesQL.push({ v, vi: "đang khó chịu" });
        else if (ai.gap || a.batMan) thanQL.push(v); // than phiền mà không phải việc Sales (chê khoá học, phương pháp…)
        continue;
      }
      if (!clip && banGiao && daGiaoSales(banGiao, v.hv, v.tu, { salesDangLam: false })) continue;
      v.viec = loai; v.wu = VIEC[loai].wu; v.gap = ai.gap || nghiHoc; soAI++;
      if (a.batMan && !v.gap) thanQL.push(v); // 05/12: AI từng xếp "phí tiền, không học được gì" là không cần trả lời
    }
    else if (c.laiCK(v) || ((a?.batMan || a?.keu) && !viecSales)) { /* bất mãn, kêu liên tục về bài vở, chuyển khoản + có bài: luôn phải có người xử lý */ }
    else if (viecSales) { if (a?.batMan || a?.keu) salesQL.push({ v, vi: a.batMan ? "bất mãn" : "gọi thầy nhiều lần" }); continue; }
    else if (v.viec === "xu-ly") { if (banGiao && daGiaoSales(banGiao, v.hv, v.tu, { salesDangLam: false })) continue; } // lỗi video: dù Sales nhắn cuối vẫn là việc GV
    else if (c.daGiao(v)) continue;
    else if (v.viec === "giai-dap" && a && !a.reo && (!laHoiThat(a.cho) || (!text && !coNguCanh(v.cv)))) continue;
    cho.push(v);
  }
  // 04/12 (anh Dũng chốt): giữ thứ tự của Thầy (Xử lý vấn đề → Sửa bài → Giải đáp), nhưng Giải đáp không được tồn quá ngưỡng (mặc định 20,
  // đổi bằng zalo.giaiDapTon trong cau-hinh.json). Khi số ca Giải đáp đang chờ vượt ngưỡng, mỗi lượt chèn phần vượt lên trước Sửa bài,
  // ca chờ lâu nhất trước, tối đa mỗi GV đang trực một ca ("mỗi lần một ít"). Lý do: Giải đáp 0,3 WU chỉ lấp phần WU lẻ, GV nhận đủ 2 bài thì không còn chỗ.
  const gdCho = cho.filter((v) => !v.gap && v.viec === "giai-dap").sort((a, b) => b.cho - a.cho), gdDu = gdCho.length - (z.giaiDapTon ?? 20);
  if (gdDu > 0) for (const v of gdCho.filter((v) => { const s = sv[v.key]; return !(s?.ai && !s.bo && !s.het); }).slice(0, Math.min(gdDu, Math.max(1, c.truc.length)))) v.chen = true;
  const bac = (v) => (v.chen ? 0.5 : VIEC[v.viec].thuTu);
  cho.sort((a, b) => (b.gap - a.gap) || (a.gap ? 0 : bac(a) - bac(b)) || b.cho - a.cho);

  const thuocDien = new Set(cho.map((v) => v.key));
  for (const [k, s] of Object.entries(sv)) if (k.startsWith("hv|") && c.conHV.has(k) && !thuocDien.has(k) && s.ai && !s.het && !s.bo) s.bo = now; // thành việc Sales…: bỏ ghim, không quy lỗi

  // 2) Soát ca đã giao mà học viên không còn chờ: ai trả lời, đúng người không, trong hạn không.
  const soat = [], ketQua = [];
  for (const [k, s] of Object.entries(sv)) {
    if (!k.startsWith("hv|") || c.conHV.has(k) || s.het || s.bo || s.cu) continue;
    s.het = now;
    const dau = (s.lichSu || []).find((x) => x.ai); if (!dau) continue; // chưa từng giao ai
    const [, cid, tuS] = k.split("|"), tu = +tuS, cv = kho.convs.get(cid), r = aiTraLoi(cv, tu, cfg, z) || c.traLoiPageLon(cv, tu);
    const ten = s.hv || cv?.hv || "", nguoi = [...s.lichSu].reverse().find((x) => x.ai && (!r || x.luc <= r.luc)) || dau;
    const khongRo = !!r && String(r.ai).startsWith("PAGE?"), nham = !!r && r.luc < dau.luc, matDL = khongRo || (!r && !(cv && L.tinCua(cv).some((m) => m.ts >= tu)));
    const dung = !!r && !nham && r.ai === nguoi.ai, lamThay = !!r && !nham && !dung && !khongRo && r.ai !== "Sales", quaHan = !!r && !nham && nguoi.han != null && r.luc > nguoi.han;
    const gio = r ? gioNgay(r.luc, now) + (r.oPage ? ` ở ${r.oPage}` : "") : "", hv = [dam(ten), " - ", dam(c.maCo(cv) || "chưa có mã"), " - "];
    s.xongBoi = dung ? r.ai : null; // để đếm "xong 2/6"
    s.mien = !r || nham || khongRo || r.ai === "Sales"; // không phải lỗi của ai (học viên thôi chờ, ghim nhầm, Sales đáp…) → không tính vào mẫu số
    if (matDL) soat.push(["⌛ ", ...hv, khongRo ? "trả lời từ Messenger, không rõ người" : "chưa xác minh được ai trả lời"]);
    else if (nham) soat.push(["🚫 ", ...hv, "ghim nhầm, ", dam(r.ai), ` đã trả lời ${gio}`]);
    else if (dung && quaHan) soat.push(["⏰ ", ...hv, dam(r.ai), ` xong trễ ${gio}`]);
    else if (dung) { /* xong đúng hạn: chỉ đếm ở dòng "xong 2/6" */ }
    else if (lamThay) soat.push(["↪️ ", ...hv, dam(r.ai), ` làm thay ${gio} (giao `, dam(nguoi.ai), quaHan ? ", đã quá hạn)" : ")"]);
    ketQua.push({ luc: now, so: s.so, ngay, hv: ten, cid, page: s.page || null, tu, giao: nguoi.ai, lichSuGiao: s.lichSu, traLoi: r ? r.ai : null, lucTraLoi: r ? r.luc : null,
      pageTraLoi: r?.oPage || null, dungNguoi: dung, ghimNham: nham, chuaXacMinh: matDL, baoXongSai: s.xongSai || 0, quaCa: null,
      luot: { viec: s.viec || null, wu: s.wu ?? null, gap: !!s.gap, han: nguoi.han ?? null, quaHan, lamThay, botNghi: lucBotNghi(nghi, nguoi.han) } });
  }

  // 3) Ca đang có người giữ: hết ca → trả về hàng chờ; quá hạn → giữ thêm một lượt hoặc chuyển.
  const tra = (s, lyDo) => { (s.lichSu ||= []).push({ ai: null, luc: now, lyDo }); s.ai = null; s.han = null; s.tre = false; };
  for (const v of cho) {
    const s = sv[v.key]; if (!s || s.bo || s.het || s.cu) continue;
    if (s.xong) { if (!(docLuc && docLuc > s.xong)) { v.tam = true; continue; } s.xong = null; s.xongSai = (s.xongSai || 0) + 1; v.xongSai = true; } // báo xong mà Pancake vẫn thấy chờ
    if (!s.ai) continue;
    if (!s.han && !s.chuyen) { tra(s, "đổi sang giao theo lượt"); continue; } // ca ghim từ bản cũ, chưa có hạn
    if ([...(s.lichSu || [])].reverse().find((x) => x.ai)?.ai !== s.ai || !s.han) { // lệnh "chuyển … 3" trong nhóm: người mới có đủ 30 phút
      s.han = (s.gui || now) + HAN; s.tre = false; s.nhanChuyen = false; (s.lichSu ||= []).push({ ai: s.ai, luc: s.gui || now, han: s.han, tay: true });
    }
    const laGV = c.truc.includes(s.ai), tay = !laGV && s.chuyen && (s.ai === z.quanLy || s.ai === "Thầy Minh");
    if (!laGV && !tay) { tra(s, "hết ca, chưa xong"); s.nhanChuyen = false; s.daBo = []; continue; }
    if (tay || now < s.han) continue;
    if (v.gap || s.nhanChuyen || s.tre) { (s.daBo ||= []).push(s.ai); tra(s, "quá hạn, chuyển người khác"); s.nhanChuyen = true; }
    else { s.tre = true; s.han += HAN; }
  }

  // 4) GV nhận việc lượt này và phần việc còn nhận được.
  const tai = {}, sucChua = {};
  for (const g of c.truc) { const con = (hetCaLuc(lich, g, goc) ?? goc + 8 * 3600e3) - goc; if (con >= 15 * PHUT) sucChua[g] = con < HAN ? z.wuCuoi : z.wuLuot; }
  for (const v of cho) { const s = sv[v.key]; if (s?.ai && !v.tam && !s.bo && !s.het) tai[s.ai] = (tai[s.ai] || 0) + v.wu; }
  const ungVien = Object.keys(sucChua);

  // 5) Giao theo thứ tự ưu tiên, chia đều; bằng nhau thì ưu tiên GV vừa nhắn với học viên.
  let soMoiGiao = 0; const gapKhongAi = [];
  for (const v of cho) {
    let s = sv[v.key]; if (v.tam || (s?.ai && !s.bo && !s.het)) continue;
    const nhanDuoc = ungVien.filter((g) => (tai[g] || 0) + v.wu <= sucChua[g] + 1e-9);
    if (!nhanDuoc.length) { if (v.gap) gapKhongAi.push(v); continue; }
    const chuaBo = nhanDuoc.filter((g) => !(s?.daBo || []).includes(g)); // ưu tiên người chưa bỏ ca này
    if (!chuaBo.length && v.gap) gapKhongAi.push(v); // ai đang trực cũng đã bỏ: vẫn giao lại, và báo quản lý
    const truoc = [...(s?.lichSu || [])].reverse().find((x) => x.ai)?.ai, quen = gvGanNhat(v.cv, cfg);
    const ai = (chuaBo.length ? chuaBo : nhanDuoc).sort((a, b) => (tai[a] || 0) - (tai[b] || 0) || (b === quen) - (a === quen))[0];
    tai[ai] = (tai[ai] || 0) + v.wu; soMoiGiao++;
    if (!s || s.bo || s.het) s = sv[v.key] = { so: s?.so, lichSu: s?.lichSu || [] };
    s.so ||= soMoi(st, ngay);
    Object.assign(s, { gui: now, ai, han: hanMoi, tre: false, chuyen: false, nhan: null, hv: v.hv, page: v.page, viec: v.viec, wu: v.wu, gap: v.gap, nhanChuyen: !!s.nhanChuyen && truoc !== ai });
    (s.lichSu ||= []).push({ ai, luc: now, han: hanMoi });
  }

  // 6) Bong bóng riêng cho từng GV đang có việc.
  const bong = [], stt = [];
  for (const g of c.truc) {
    const ca = cho.filter((v) => { const s = sv[v.key]; return s?.ai === g && !v.tam && !s.bo && !s.het; }); if (!ca.length) continue;
    const dong = ca.map((v) => {
      const s = sv[v.key]; stt.push({ so: s.so, hv: v.hv });
      return [`${stt.length}. `, v.gap ? DO("GẤP") : XANH("TỒN"), " - ", dam(v.hv), ` - ${tgGon(v.cho)} - `, dam(c.maCo(v.cv) || "chưa có mã"), ` - ${VIEC[v.viec].ten}`
        + (s.tre ? " - TRỄ, làm ngay" : s.nhanChuyen ? " - nhận chuyển" : "") + (v.xongSai ? " - đã báo xong nhưng Pancake chưa thấy trả lời" : "")];
    });
    bong.push({ ai: g, keys: ca.map((v) => v.key), ...veBong([[`📋 ${L.hhmm(goc)} - `, dam(g), ` - hạn ${L.hhmm(Math.min(...ca.map((v) => sv[v.key].han)))}`], ...dong]) });
  }
  if (stt.length) st.stt = { luc: now, ds: stt };

  // 7) Bong bóng soát lại và bong bóng cho quản lý.
  // Mỗi GV xong mấy trên mấy việc được giao ở lượt trước (kể cả 0/6), dựa trên đúng danh sách đã gửi cho người đó.
  const tiLe = Object.entries(st.luotTruoc?.ds || {}).map(([g, keys]) => [g, keys.filter((k) => !sv[k]?.mien && !sv[k]?.bo)]).filter(([, keys]) => keys.length)
    .map(([g, keys]) => [dam(g), " xong ", dam(`${keys.filter((k) => sv[k]?.xongBoi === g).length}/${keys.length}`)]);
  if (soat.length || tiLe.length) bong.push(veBong([`🔎 Soát lại${st.luotTruoc ? ` lượt ${L.hhmm(st.luotTruoc.luc)}` : ""}`, ...tiLe, ...soat]));
  st.luotTruoc = { luc: goc, ds: Object.fromEntries(bong.filter((b) => b.ai).map((b) => [b.ai, b.keys])) };
  const ql = [], baoMoi = gapKhongAi.filter((v) => !sv[v.key]?.baoQL);
  if (baoMoi.length) {
    ql.push(ungVien.length ? "Ca gấp chưa có người xử lý:" : "Không ai trực, ca gấp đang chờ:", ...baoMoi.map((v) => [DO("GẤP"), " - ", dam(v.hv), ` - ${tgGon(v.cho)} - `, dam(c.maCo(v.cv) || "chưa có mã")]));
    for (const v of baoMoi) sv[v.key] = { ...(sv[v.key] || { lichSu: [] }), so: sv[v.key]?.so || soMoi(st, ngay), hv: v.hv, page: v.page, baoQL: now };
  }
  const pinMoi = pinTre.filter((o) => !sv[o.v.key]?.baoQL);
  if (pinMoi.length) {
    ql.push("Sales đã pin cho GV, quá 60 phút chưa ai trả lời:", ...pinMoi.map((o) => [dam(o.v.hv), ` - pin lúc ${gioNgay(o.pin.gio, now)} - `, dam(c.maCo(o.v.cv) || "chưa có mã")]));
    for (const o of pinMoi) sv[o.v.key] = { ...(sv[o.v.key] || { lichSu: [] }), so: sv[o.v.key]?.so || soMoi(st, ngay), hv: o.v.hv, page: o.v.page, baoQL: now };
  }
  const thanMoi = thanQL.filter((v) => !sv[v.key]?.baoQL);
  if (thanMoi.length) {
    ql.push("Học viên có thể đang than phiền, nhờ xem:", ...thanMoi.map((v) => [dam(v.hv), ` - ${tgGon(v.cho)} - `, dam(c.maCo(v.cv) || "chưa có mã")]));
    for (const v of thanMoi) sv[v.key] = { ...(sv[v.key] || { lichSu: [] }), so: sv[v.key]?.so || soMoi(st, ngay), hv: v.hv, page: v.page, baoQL: now };
  }
  const salesMoi = salesQL.filter((o) => !sv[o.v.key]?.baoQL);
  if (salesMoi.length) {
    ql.push("Việc Sales, học viên bất mãn hoặc gọi nhiều lần (không giao GV):", ...salesMoi.map((o) => [dam(o.v.hv), ` - ${tgGon(o.v.cho)} - `, dam(c.maCo(o.v.cv) || "chưa có mã"), ` - ${o.vi}`]));
    for (const o of salesMoi) sv[o.v.key] = { ...(sv[o.v.key] || { lichSu: [] }), so: sv[o.v.key]?.so || soMoi(st, ngay), hv: o.v.hv, page: o.v.page, baoQL: now, viecSales: true };
  }
  // 05/12 (anh Dũng): bỏ dòng "GV im trong ca" khỏi Zalo; Claude báo anh qua chat (đọc canh-bao/<ngày>.json).
  const theGV = c.tatCa.filter((v) => LOAI_GV.has(v.loai) && v.loai !== "gio-trong" && v.loai !== "gv-im" && !sv[v.key]);
  for (const v of theGV) {
    ql.push(v.loai === "gv-im" ? ["GV im trong ca: ", dam(v.gv), ` - ${tgGon(v.phut)} - ${v.cuoi ? `tin cuối ${L.hhmm(v.cuoi)}` : `chưa có tin từ ${L.hhmm(v.tS)}`}`] : v.tieuDe);
    sv[v.key] = { gui: now, so: soMoi(st, ngay), ai: z.quanLy, theGV: true };
  }
  const dNghi = nghi && (bong.length || ql.length) ? dongNghi(nghi, now, z.gioIm) : null;
  if (dNghi) ql.unshift(dNghi);
  if (ql.length) bong.push({ keysQL: [...baoMoi.map((v) => v.key), ...salesMoi.map((o) => o.v.key), ...pinMoi.map((o) => o.v.key), ...thanMoi.map((v) => v.key)], ...veBong([`👤 ${z.quanLy}, Thầy Minh`, ...ql]) });

  // 8) Dọn sổ; ghi giờ trống để cuối tuần biết giờ nào thiếu người.
  for (const [k, s] of Object.entries(sv)) {
    if (s.theGV && !s.het && !c.tatCa.some((v) => v.key === k)) s.het = now;
    const xong = s.het || s.bo; if (xong && now - xong > 24 * 3600e3) delete sv[k];
  }
  const tongWu = Math.round(cho.reduce((t, v) => t + v.wu, 0) * 10) / 10;
  return { aiDoc: soAI, salesPin: soPin, giaiDapCho: gdCho.length, giaiDapChen: cho.filter((v) => v.chen).length, text: bong.length ? bong.map((b) => b.text).join("\n\n") : null, bong, soMoi: soMoiGiao, soNhac: 0, soLeo: 0, soTon: 0, soSoat: ketQua.length, soCho: cho.length, ketQua,
    trong: ungVien.length ? null : { luc: now, gio: L.hhmm(now), soCa: cho.length, gap: cho.filter((v) => v.gap).length, wu: tongWu } };
}

/** Bong bóng gửi không được: trả các ca trong đó về hàng chờ để lượt sau giao lại (người đó chưa hề nhận tin). */
export function hoanTra(st, bong, now) {
  if (bong.ai && st.luotTruoc?.ds) delete st.luotTruoc.ds[bong.ai]; // người này chưa nhận tin, không tính xong mấy trên mấy
  for (const k of bong.keysQL || []) if (st.viec?.[k]) st.viec[k].baoQL = null; // chưa báo được quản lý thì lượt sau báo lại
  for (const k of bong.keys || []) { const s = st.viec?.[k]; if (!s) continue; s.lichSu = (s.lichSu || []).filter((x) => x.luc !== now); s.ai = null; s.han = null; }
}
