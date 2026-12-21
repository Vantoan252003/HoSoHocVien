// 01/12 (anh Dũng chốt): trước mỗi bản tin Tồn ca, đọc 2 nhóm Messenger nội bộ để biết ca nào GV đã bàn giao cho Sales.
// - "Team CSKH & GV (Online)": GV giao Sales theo cú pháp "<Tên HV> - <việc> - @<Sales>".
// - "Team GV & Sales Online": Sales giao GV, tin có tiêu đề "CHECK TRÌNH ĐỘ NGÀY d/m/yyyy" / "GỬI TÀI LIỆU NGÀY …" + "<Tên> - @<GV>";
//   GV làm xong thì thả ❤️. CTĐ đã xong → phần còn lại (gửi kết quả, tư vấn) là việc của Sales.
// Tiện ích chỉ ĐỌC (không gửi, không thả cảm xúc). Mở nhóm thì tài khoản anh Dũng hiện "đã xem" – anh Dũng đã chấp nhận.
// Module này chỉ phân tích chữ đọc được, không gọi mạng.

const VN = 7 * 3600e3;
const THU = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const THANG = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** Chuẩn hoá tên để so khớp: bỏ dấu, đ/Đ/Ð → d, chữ thường, bỏ ký tự lạ, gộp khoảng trắng. */
export function chuanTen(s) {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐÐð]/g, "d")
    .toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

/** "H:MM AM" → phút trong ngày; không khớp → null. */
function phutTrongNgay(s) {
  const m = String(s).match(/(\d{1,2}):(\d{2})\s*([AP]M)/i); if (!m) return null;
  let h = +m[1] % 12; if (/p/i.test(m[3])) h += 12;
  return h * 60 + +m[2];
}

/** Mốc giờ Messenger (giờ VN của người xem) → ms. luc = lúc đọc. Hỗ trợ "4:39 PM", "Mon 9:23 PM", "Nov 29 at 5:24 PM", "November 29, 2026 at 5:24 PM", "29/11/2026, 17:24". */
export function docMoc(text, luc) {
  const s = String(text || "").trim(); if (!s) return null;
  const d = new Date(luc + VN), y = d.getUTCFullYear(), mo = d.getUTCMonth(), dd = d.getUTCDate();
  const ngay0 = (yy, mm, dday) => Date.UTC(yy, mm, dday) - VN; // 00:00 giờ VN
  let p = phutTrongNgay(s);
  const m24 = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})[, ]+(\d{1,2}):(\d{2})/);
  if (m24) return ngay0(+m24[3], +m24[2] - 1, +m24[1]) + (+m24[4] * 60 + +m24[5]) * 60e3;
  if (p == null) return null;
  if (/^\d{1,2}:\d{2}\s*[AP]M$/i.test(s)) { const t = ngay0(y, mo, dd) + p * 60e3; return t > luc + 5 * 60e3 ? t - 864e5 : t; }
  const mt = s.match(/^(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/i);
  if (mt) { const want = THU[mt[1].toLowerCase()], now = d.getUTCDay(); let lui = (now - want + 7) % 7; if (lui === 0) lui = 7; return ngay0(y, mo, dd - lui) + p * 60e3; }
  const mm = s.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:,\s*(\d{4}))?/i);
  if (mm && THANG[mm[1].toLowerCase()]) {
    let yy = mm[3] ? +mm[3] : y; const t = ngay0(yy, THANG[mm[1].toLowerCase()] - 1, +mm[2]) + p * 60e3;
    return !mm[3] && t > luc + 864e5 ? ngay0(yy - 1, THANG[mm[1].toLowerCase()] - 1, +mm[2]) + p * 60e3 : t;
  }
  return null;
}

const META = /^(Original message:|Enter,|Seen by|Message removed|.*replied to (themself|you|.+)$|.* deleted a message$|.* unsent a message$|You sent|\d{1,2}:\d{2}\s*[AP]M$|(Sun|Mon|Tue|Wed|Thu|Fri|Sat)[a-z]* \d{1,2}:\d{2}\s*[AP]M$)/i;
const TIEU_DE = /^(CHECK TRÌNH ĐỘ|GỬI TÀI LIỆU)/i;

/**
 * Một khối tin tiện ích gửi lên: { moc, dong: [dòng chữ], tim } → { gio, tieuDe, noiDung, ten, loai, tim } hoặc null.
 * loai: "giao-sales" (GV giao Sales) · "ctd" (Sales giao GV check trình độ) · "tl" (gửi tài liệu) · "khac".
 */
export function phanTichKhoi(k, luc, salesTen = []) {
  const dong = (k.dong || []).map((x) => String(x).trim()).filter(Boolean);
  const iTd = dong.findIndex((x) => TIEU_DE.test(x));
  const tieuDe = iTd >= 0 ? dong[iTd] : null;
  // Có tiêu đề (CTĐ / gửi tài liệu): nội dung là dòng ngay sau tiêu đề (có thể chỉ là tên, vd "Hoc Vien Nam").
  // Không tiêu đề: dòng cuối có " - " hoặc "@" (dòng tên người gửi như "Hạ Trắng (GV)", "Thành Vinh" bị bỏ qua).
  const noiDung = tieuDe ? dong.slice(iTd + 1).find((x) => !META.test(x)) || null
    : dong.filter((x) => !META.test(x) && /\s[-–]|[-–]\s|@/.test(x)).pop() || null;
  if (!noiDung) return null;
  // Tên HV = phần trước dấu gạch đầu tiên (chấp nhận "Tên - việc", "Tên- việc", "Tên -việc") hoặc trước "@".
  const ten = noiDung.split(/\s*[-–]\s+|\s+[-–]\s*|\s*@/)[0].replace(/[-–]\s*$/, "").trim();
  if (!ten || ten.length > 60) return null;
  const sales = salesTen.map(chuanTen);
  const nhac = [...noiDung.matchAll(/@([^@\-–]+?)(?:\s*\((?:Sales|GV)\))?(?=$|\s[-–]|\s@)/g)].map((m) => chuanTen(m[1]));
  const giaoSales = /\(Sales\)/.test(noiDung) || nhac.some((n) => sales.some((s) => s && (n === s || n.startsWith(s) || s.startsWith(n))));
  const loai = tieuDe && /CHECK/i.test(tieuDe) ? "ctd" : tieuDe ? "tl" : giaoSales ? "giao-sales" : "khac";
  // Giờ chính xác nếu Messenger có nhãn "Message sent 4:39 PM by …"; không thì lấy mốc chia nhóm gần nhất phía trên.
  const chinhXac = dong.map((x) => x.match(/Message sent (\d{1,2}:\d{2}\s*[AP]M)/i)).find(Boolean);
  let gio = docMoc(k.moc, luc);
  if (chinhXac && gio != null) { const p = phutTrongNgay(chinhXac[1]); const d0 = gio - ((gio + VN) % 864e5); const t = d0 + p * 60e3; gio = t >= gio - 60e3 ? t : t + 864e5; }
  return { gio, moc: k.moc || null, tieuDe, noiDung: noiDung.slice(0, 200), ten, loai, tim: !!k.tim };
}

/** Gộp bản đọc mới vào sổ (giữ 72 giờ, khử trùng theo nhóm + giờ + nội dung). */
export function gopSo(so, nhom, khoi, luc, salesTen) {
  const ds = (so[nhom]?.tin || []).filter((x) => x.gio == null || luc - x.gio < 72 * 3600e3);
  const key = (x) => `${x.gio ?? x.moc}|${x.noiDung}`;
  const co = new Map(ds.map((x) => [key(x), x]));
  for (const k of khoi) { const r = phanTichKhoi(k, luc, salesTen); if (!r) continue; const c = co.get(key(r)); if (c) c.tim = c.tim || r.tim; else co.set(key(r), r); }
  so[nhom] = { luc, tin: [...co.values()].sort((a, b) => (a.gio ?? 0) - (b.gio ?? 0)) };
  return so;
}

/**
 * Học viên `hv` (tên Pancake) đang chờ từ `tu` đã được bàn giao sang Sales chưa?
 * Có khi sau lúc (tu − 60 phút): GV nhắn "Tên - … - @Sales", hoặc Sales giao CTĐ và GV đã thả ❤️ (xong).
 * salesDangLam = nhân viên nhắn cuối trong hội thoại là Sales và HV không gửi clip mới → nới tới 72 giờ trước lúc chờ.
 * Trả { nhom, noiDung, gio } hoặc null.
 */
export function daGiaoSales(so, hv, tu, { salesDangLam = false } = {}) {
  const t = chuanTen(hv); if (!t || !so) return null;
  // Bàn giao trước lúc HV chờ vẫn tính nếu Sales đang nhắn tiếp (nhân viên nhắn cuối là Sales, HV không gửi clip mới):
  // 01/12 thấy 3 ca bị ghim nhầm kiểu này (HV hỏi chuyển tiền, chúc ngủ ngon… sau khi Sales nhận việc). Giới hạn 72 giờ.
  const tuSom = salesDangLam ? tu - 72 * 3600e3 : tu - 60 * 60e3;
  for (const [nhom, v] of Object.entries(so)) {
    for (const x of v?.tin || []) {
      if (x.gio == null || x.gio < tuSom) continue;
      if (chuanTen(x.ten) !== t) continue;
      if (x.loai === "giao-sales" || (x.loai === "ctd" && x.tim)) return { nhom, noiDung: x.noiDung, gio: x.gio, loai: x.loai };
    }
  }
  return null;
}

/** Tên giữ nguyên dấu (Sales chép tên từ Pancake): "Thủy Mộc Thử" khác "Thuy Moc Thu". Chỉ gộp chữ hoa, khoảng trắng, Ð / đ. */
export const tenDu = (s) => String(s || "").normalize("NFC").toLowerCase().replace(/ð/g, "đ").replace(/\s+/g, " ").trim();
/**
 * 04/12 (anh Dũng): ca Sales đã pin trong nhóm "Team GV & Sales" là ưu tiên cao nhất, GV phải làm trước → bot Zalo không giao lại.
 * Tính là đang pin khi: tên khớp đúng cả dấu; tin pin có từ lúc học viên bắt đầu chờ (trừ 15 phút, vì Messenger ghi mốc giờ theo cụm tin);
 * GV chưa thả ❤️ (❤️ = làm xong; xong rồi mà học viên vẫn chờ thì bot giao như thường). Trả { nhom, noiDung, gio } (tin pin sớm nhất) hoặc null.
 */
export function salesPin(so, hv, tu) {
  const t = tenDu(hv); if (!t || !so) return null;
  const ds = Object.entries(so).filter(([n]) => /GV & Sales/i.test(n)).flatMap(([nhom, v]) => (v?.tin || []).map((x) => ({ ...x, nhom })))
    .filter((x) => x.gio != null && x.gio >= tu - 15 * 60e3 && x.loai !== "giao-sales" && tenDu(x.ten) === t).sort((a, b) => a.gio - b.gio);
  return ds.length && !ds.some((x) => x.tim) ? { nhom: ds[0].nhom, noiDung: ds[0].noiDung, gio: ds[0].gio } : null;
}
