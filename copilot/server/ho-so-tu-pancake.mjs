// 27/11: nút "Điền vào Hồ sơ học viên" trên khung Trợ lý. Gom thông tin học viên từ một hội thoại để web Hồ sơ điền sẵn form.
// CHỈ ĐỌC Pancake. Không dùng AI (chỉ dò chữ): tên Facebook, Gmail, SĐT, mã khoá trong ghi chú, gợi ý khoá/gói, câu xin bảo lưu.
// Không ghi log nội dung.
import { motGoi } from "./doan-goi.mjs";
import { layTinNhan } from "./pancake.mjs";

const KHOA = ["NLCB GRADE 1", "NLCB GRADE 2", "DCB GRADE 1", "DNC GRADE 2", "COVER GRADE 1", "COVER GRADE 2", "DTC GRADE 1"];
const bo = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
const EMAIL = /[\w.+-]+@(?:gmail|gmai|gmal|gmial|googlemail|yahoo|icloud|outlook|hotmail)\.[a-z.]{2,6}/gi;

function tachSdt(text) {
  const ra = [];
  for (const m of String(text).matchAll(/(?:\+?84|0)[\s.-]?(?:\d[\s.-]?){8,9}\d/g)) {
    let x = m[0].replace(/[\s.-]/g, "").replace(/^\+?84/, "0");
    if (/^0[35789]\d{8}$/.test(x)) ra.push(x);
  }
  return ra;
}
const NHOM_TL = /bao luu|tam (dung|ngung|nghi)|xin nghi|nghi (hoc )?(mot|1|vai|it|2|hai) (thoi gian|tuan|thang)/;

// 14/12: gói khách chọn = tin MỚI NHẤT nhắc đúng MỘT gói, rồi mới tới ghi chú. Trước đây gộp 40 tin và ưu tiên 20W ⇒ nhầm vì câu chính sách
// bảo lưu trong tin chào của mình ("chỉ áp dụng với học viên đăng ký khoá 20 tuần") và vì tin báo giá kể cả 3 gói. Tin kể nhiều gói ⇒ không đoán.
// 15/12: câu chính sách gỡ theo dạng câu, không theo số tuần; gói đoán theo luật gói chung (doan-goi.mjs), không liệt kê gói ở đây.
// Câu cũ "(chỉ áp dụng với học viên đăng ký khoá 20 tuần)" và câu 15/12 "Chính sách BẢO LƯU (áp dụng với khoá Sửa bài và Đồng hành)".
const CAU_CHINH_SACH = /CHINH SACH BAO LUU \([^)]*\)|CHI AP DUNG (VOI|CHO) (CAC )?HOC VIEN DANG KY (KHOA|GOI)[^)\n.]*/g;
export function docGoi(tinMoiTruoc, ghiChu = "") {
  for (const t of [...tinMoiTruoc, ghiChu]) {
    const x = bo(String(t || "")).toUpperCase().replace(/\s+/g, " ").replace(CAU_CHINH_SACH, " ");
    const goi = motGoi(x);
    if (goi) return goi;
  }
  return null;
}

export async function hoSoTuPancake(convId) {
  const { list, meta } = await layTinNhan(convId, 120);
  const hv = list.filter((m) => m.vai === "hv").reverse();            // mới → cũ
  const tatCa = list.slice().reverse();
  const ghiChu = (meta.ghiChu || []).map((n) => n.text).join("\n");

  const gmail = [], sdt = [];
  for (const m of hv) { for (const g of m.text.match(EMAIL) ?? []) gmail.push(g.toLowerCase()); sdt.push(...tachSdt(m.text)); }
  for (const g of ghiChu.match(EMAIL) ?? []) gmail.push(g.toLowerCase());
  sdt.push(...tachSdt(ghiChu));

  // Mã khoá trong ghi chú Pancake, dạng "A09999 (01/01/2026 - 18/06/2026) - GRADE 1"
  const ma = [...new Set(ghiChu.match(/\b[A-Z]\d{5}\b/g) ?? [])];

  // Gợi ý khoá học + gói: tìm trong 40 tin gần nhất (cả GV lẫn HV) rồi ghi chú
  const gan = tatCa.slice(0, 40).map((m) => m.text).join("\n") + "\n" + ghiChu;
  const ganKd = bo(gan).toUpperCase();
  const khoa = KHOA.find((k) => ganKd.includes(k)) || null;
  const goi = docGoi(tatCa.slice(0, 40).map((m) => m.text), ghiChu);

  // 28/11 (khung Sales): ngày của từng mã trong ghi chú, để biết khoá cũ còn hạn hay đã hết.
  // Bảo lưu ghi ngay dưới mã trong cùng ghi chú, dạng "BL1: 14d (19/07 - 02/08) => 28/12/2026": lấy ngày sau "=>" cuối cùng làm hết hạn mới.
  const ghiMa = [];
  for (const n of meta.ghiChu || []) {
    const t = String(n.text || "");
    for (const m of t.matchAll(/\b([A-Z]\d{5})\b[^\n(]*\((\d{1,2}\/\d{1,2}\/\d{4})\s*[-–]\s*(\d{1,2}\/\d{1,2}\/\d{4})\)/g)) {
      const sau = t.slice(m.index + m[0].length).split(/\b[A-Z]\d{5}\b/)[0];
      const bl = [...sau.matchAll(/=>\s*(\d{1,2}\/\d{1,2}\/\d{4})/g)].pop();
      ghiMa.push({ ma: m[1], tu: m[2], den: bl ? bl[1] : m[3], denGoc: m[3], coBL: !!bl });
    }
  }
  // 28/11 (thầy: khách chưa chốt cũng hiện nút là không ổn): dấu hiệu ĐÃ CHUYỂN KHOẢN chỉ tính trong 7 ngày gần nhất:
  //  - học viên báo đã chuyển ("ck rồi", "em chuyển khoản rồi", "gửi bill"), không tính câu hỏi / "chưa chuyển";
  //  - học viên gửi ảnh ngay sau tin có số tài khoản (ảnh bill);
  //  - GV/Sales xác nhận đã nhận tiền.
  const hvGan = hv.slice(0, 20);
  const moc = Date.now() - 7 * 864e5;
  const gan7 = list.filter((m) => Date.parse(String(m.utc).replace(/(\.\d+)?Z?$/, "Z")) >= moc); // cũ → mới
  const chu = (m) => bo(String(m.text || "").toLowerCase());
  const gio = (m) => Date.parse(String(m.utc).replace(/(\.\d+)?Z?$/, "Z"));
  let ck = null;
  gan7.forEach((m, i) => {
    const t = chu(m);
    // phải là việc ĐÃ làm ("ck rồi", "đã chuyển", "gửi bill"), không phải hẹn ("đầu tháng 12 mẹ ck", "nhờ em chuyển")
    if (m.vai === "hv" && /\bck\b.{0,20}\b(roi|r|xong)\b|\b(da|vua|moi) ck\b|\b(da|vua|moi) chuyen (khoan|tien)|\bchuyen (khoan|tien)\b.{0,20}\b(roi|r|xong)\b|\bchuyen (roi|r|xong)\b|\bgui bill\b|\bbill\b/.test(t)
      && !/\?|\bchua\b|\bkhong\b|\bk\b|bao nhieu|nhu nao|the nao|o dau|\bse\b|\bde\b|\bnho\b|dau thang|cuoi thang|giua thang|ngay mai|tuan sau|thang sau/.test(t)) { ck = { ly: "học viên báo đã chuyển khoản", i }; }
    // ảnh bill: học viên gửi ảnh trong 3 giờ, cách không quá 3 tin, sau tin số tài khoản (ảnh bài tập gửi muộn hơn thì không tính)
    else if (m.vai === "hv" && m.anh && gan7.slice(Math.max(0, i - 3), i).some((x) => x.vai === "gv" && /\bstk\b|so tai khoan|thong tin chuyen khoan|noi dung ck/.test(chu(x)) && gio(m) - gio(x) <= 3 * 3600e3)) ck = { ly: "học viên gửi ảnh sau tin số tài khoản", i };
    else if (m.vai === "gv" && /nhan (duoc )?(tien|ck|chuyen khoan)|nhan duoc roi|xac nhan (da )?nhan/.test(t)) ck = { ly: "đã xác nhận nhận tiền", i };
  });
  // Đã gửi tài liệu / xác nhận gia hạn SAU lần chuyển khoản đó thì xong việc, không hiện nút nữa.
  const daGui = ck && gan7.slice(ck.i).some((m) => m.vai === "gv" && /kiem tra gmail de nhan file tai lieu|xac nhan ngay .{0,40}gia han them/.test(chu(m)));
  if (ck) { delete ck.i; if (daGui) ck.daGui = true; }
  // Có nói chuyện gia hạn trong 14 ngày gần nhất không (để mã cũ + chuyển khoản không bị nhầm thành gia hạn khi chỉ mua sách).
  const moc14 = Date.now() - 14 * 864e5;
  const ghTin = list.some((m) => Date.parse(String(m.utc).replace(/(\.\d+)?Z?$/, "Z")) >= moc14 && /gia han|khoa tiep|dang ky tiep|tang \d+ tuan/.test(chu(m)));
  // Ngày bắt đầu học viên tự nói (chỉ dò chữ, không đoán): "mai", "thứ N (tuần sau)", "dd/mm" đi cùng "bắt đầu / học".
  const bd = ngayBatDau(hvGan);

  // Câu xin bảo lưu mới nhất của học viên (để hiện lý do bên Hồ sơ)
  const xin = hv.slice(0, 30).find((m) => NHOM_TL.test(bo(m.text.toLowerCase())));

  // 13/12 thầy: tin gửi khách phải đúng nhân xưng. Đoán: ghi chú Sales ("xưng anh") > cách page gọi khách gần đây > giới tính FB. Sales vẫn chọn lại được.
  const xungHo = doanXungHo(ghiChu, list.filter((m) => m.vai !== "hv").slice(-40).map((m) => m.text), meta.gender);

  return {
    conv: convId, page: "LON", ten: meta.name || "", gioiTinh: meta.gender || null, xungHo, // 13/12: cột Giới tính của đơn Sales
    gmail: [...new Set(gmail)].slice(0, 4), sdt: [...new Set(sdt)].slice(0, 4), ma, khoa, goi, ghiMa, ck, ghTin, bd,
    lyDo: xin ? { t: xin.t, cau: xin.text.replace(/\s+/g, " ").slice(0, 220) } : null,
  };
}

// Hôm nay theo giờ VN, dạng [năm, tháng, ngày, thứ (0 = CN)]
function homNay() { const d = new Date(Date.now() + 7 * 3600e3); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCDay()]; }
const isoTu = (y, m, d) => { const x = new Date(Date.UTC(y, m - 1, d)); return x.toISOString().slice(0, 10); };
export function ngayBatDau(tin) {
  const [y, mo, d, thu] = homNay();
  for (const m of tin) {
    const t = bo(String(m.text).toLowerCase());
    if (!/bat dau|hoc tu|hoc vao|vao hoc|hoc luon|start/.test(t)) continue;
    const cau = String(m.text).replace(/\s+/g, " ").slice(0, 120);
    const dm = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);
    if (dm) { let yy = dm[3] ? +dm[3] : y; if (!dm[3] && (+dm[2] < mo - 6)) yy++; return { sd: isoTu(yy, +dm[2], +dm[1]), cau }; }
    if (/\b(ngay )?mai\b/.test(t)) return { sd: isoTu(y, mo, d + 1), cau };
    if (/hom nay/.test(t)) return { sd: isoTu(y, mo, d), cau };
    const th = t.match(/\b(thu ?([2-7]|hai|ba|tu|nam|sau|bay)|chu nhat|cn)\b/);
    if (th) {
      const so = { hai: 2, ba: 3, tu: 4, nam: 5, sau: 6, bay: 7 };
      const n = th[0].startsWith("chu") || th[0] === "cn" ? 0 : (+th[2] || so[th[2]]) - 1; // 0 = CN, 1 = thứ 2 …
      let them = (n - thu + 7) % 7 || 7;
      if (/tuan sau|tuan toi/.test(t) && them < 7 && n >= thu) them += 7;
      return { sd: isoTu(y, mo, d + them), cau };
    }
  }
  return null;
}

// 13/12 thầy chốt trình đơn xưng hô: đúng các mục này, đúng thứ tự, rồi tới "khác" (gõ tay).
export const DS_XUNG = ["cô", "chú", "anh", "chị", "em", "bạn", "bác", "con", "sr", "cha"];
const XUNG_NGOAI = ["mẹ", "ba", "bố", "má", "sơ", "sư cô", "sư thầy", "thầy", "ông", "bà", "dì", "cậu", "mợ", "thím", "dượng"]; // danh từ chung ⇒ viết thường
const TIENG_DEM = /^(nhé|nha|nhen|ạ|thôi|luôn|cho|với)$/i;
/**
 * Chữ xưng hô trong ghi chú: "XƯNG CÔ", "xưng hô: chị", "xưng Bom". Không dùng \b vì JS coi chữ có dấu (ị, ô, ú) không phải chữ ⇒ trước đây trượt.
 * tu === "ghi chú" = ghi rõ, khỏi hỏi lại. Còn chữ lạ / có chữ theo sau ⇒ điền sẵn nguyên chữ đó nhưng Sales xác nhận.
 */
function xungTuGhiChu(ghiChu) {
  const m = /(?<![\p{L}\p{M}])xưng(?:\s+hô)?(?![\p{L}\p{M}])[ \t]*(?:là(?![\p{L}\p{M}]))?[ \t]*[:=]?[ \t]*["“'‘]?(\p{L}[^\n\r,.;:()|–"”\-/+&]*)(\/[^\s,.;:()|]*)?/iu.exec(String(ghiChu || "").normalize("NFC"));
  if (!m) return null;
  const cum = m[1].replace(/\s+/g, " ").trim(), thuong = cum.toLowerCase(), tu = cum.split(" "), chua = `ghi chú “${cum.slice(0, 30)}${m[2] || ""}”`;
  if (!m[2] && DS_XUNG.includes(thuong)) return { x: thuong, tu: "ghi chú" };
  if (!m[2] && XUNG_NGOAI.includes(thuong)) return { x: thuong, tu: "ghi chú" };
  const dau = tu[0].toLowerCase();
  if (DS_XUNG.includes(dau)) {
    if (!m[2] && tu.length === 2 && TIENG_DEM.test(tu[1])) return { x: dau, tu: "ghi chú" };
    if (tu.length === 2 && /^\p{Lu}/u.test(tu[1])) return { x: `${dau} ${tu[1]}`.slice(0, 20), tu: chua }; // "xưng chị Liên": giữ cả tên
    return { x: dau, tu: chua }; // "anh/chị", "xưng em gọi chị"…
  }
  return tu.length <= 3 && cum.length <= 20 ? { x: cum, tu: chua } : null;
}
export function doanXungHo(ghiChu, tinPage = [], gioiTinh = null) {
  const g = xungTuGhiChu(ghiChu);
  if (g) return g;
  const dem = {};
  for (const t of tinPage) for (const m of String(t || "").toLowerCase().matchAll(/(?:^|[\s,.!?])(?:dạ\s+|vâng\s+|cảm ơn\s+)?(anh|chị|bạn|cô|chú|bác)(?=\s+(?:ơi|nhé|nha|ạ|à|có|đã|cần|muốn|kiểm|xem|nhận|gửi|học)|[\s,.!?]*$)/g)) dem[m[1]] = (dem[m[1]] || 0) + 1;
  const tot = Object.entries(dem).sort((a, b) => b[1] - a[1])[0];
  if (tot && tot[1] >= 2) return { x: tot[0], tu: "tin nhắn" };
  if (gioiTinh === "male") return { x: "anh", tu: "giới tính" };
  if (gioiTinh === "female") return { x: "chị", tu: "giới tính" };
  return null;
}
