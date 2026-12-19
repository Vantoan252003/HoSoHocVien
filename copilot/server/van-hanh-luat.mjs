// CẢNH BÁO VẬN HÀNH – bộ luật (bản thử 28/11/2026, anh Dũng duyệt "Bước 2").
// Thuần tính toán: KHÔNG gọi Pancake, KHÔNG gọi AI, không ghi đĩa. Dùng chung cho máy chủ, kiểm thử và phát lại ngày cũ.
// Cảnh báo chỉ để quản lý hỏi han. Không gắn lương, không tự ghi vi phạm (DL-019: nội quy chưa ban hành).

export const PAGE_TEN = { "377733953001639": "Page lớn", "101519556017748": "Page nhỏ", "pzl_687778379196899118": "Zalo" };

export const MAC_DINH = {
  phutDoc: 20, // 30/11 anh Dũng chốt: 20 phút đọc 1 lần
  nguong: {
    gvImLang: 30, gvImLangCao: 90, // 30/11 anh Dũng: báo khi GV trong ca im từ 30 phút // phút GV đang trong giờ đăng ký mà không có tin / ghi chú nào
    clip: 60, cauHoi: 30,          // phút HV chờ (chỉ tính phút nằm trong giờ có người đăng ký trực)
    gapToiThieu: 10,               // HV réo/nhắc lại hoặc báo đã chuyển khoản: báo sau 10 phút chưa ai đáp
    gioTrong: 15,                  // giờ không ai đăng ký mà có HV chờ quá 15 phút
    caDoi: 30,                     // cả trang không ai trả lời 30 phút dù có GV đăng ký và có tin HV
    phienDong: 30,                 // GV ngưng 30 phút trong hội thoại = phiên đã xong (để xét thiếu hẹn)
    troi: 20,                      // tin trôi: đã có người xem (hoặc mất dấu chưa đọc) mà 20 phút sau vẫn chưa ai trả lời
  },
  // Tên tài khoản Pancake → tên GV chuẩn (giống bf_common.py). Tên trùng tên GV thì không cần ghi.
  tenPancake: { "Hạ Trắng": "Xuân Nhiên", "Đỗ Nguyễn Gia Hoà": "Gia Hoà", "Nguyễn Thành Vinh": "Thành Vinh", "Thieu Oscar Luong": "Vĩnh Thiệu", "Lê Phan Ngọc Mỹ": "Ngọc Mỹ" },
  // Tên viết tắt trên sheet Đăng ký ca → tên GV chuẩn
  tenLich: { "Huy": "Huy Trần", "Th.Vinh": "Thành Vinh", "Hiếu": "Đức Hiếu", "Thiệu": "Vĩnh Thiệu", "Trung": "Phú Trung", "T.Vinh": "Tuấn Vinh",
    "Thư": "Thư Nguyễn", "Hoà": "Gia Hoà", "Nhiên": "Xuân Nhiên", "Phương": "Phương", "Nguyên": "Công Nguyên", "Mỹ": "Ngọc Mỹ" },
  gv: ["Huy Trần", "Thành Vinh", "Đức Hiếu", "Vĩnh Thiệu", "Phú Trung", "Tuấn Vinh", "Thư Nguyễn", "Gia Hoà", "Xuân Nhiên", "Phương", "Công Nguyên", "Ngọc Mỹ"],
  sales: ["Mateo Nguyen", "Nguyễn T. Kim Hồng", "Củ Cải Trắng", "Htoilatt Rosa", "Kim Lân"],
  quanLy: { "Nguyễn Hoàng Minh": "Hoàng Minh", "Lê Bùi Quốc Dũng": "Quốc Dũng" },
};

// ---------------------------------------------------------------- thời gian (giờ Việt Nam, ngày vận hành 03:00 → 03:00)
const p2 = (n) => String(n).padStart(2, "0");
const VN = 7 * 3600e3;
export const vn = (ms) => new Date(ms + VN);
export const hhmm = (ms) => `${p2(vn(ms).getUTCHours())}:${p2(vn(ms).getUTCMinutes())}`;
export const ngayVH = (ms) => { const d = vn(ms - 3 * 3600e3); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`; };
/** Giờ trong ngày vận hành: 3…23, 0–2 giờ sáng hôm sau ghi thành 24–26 (như sheet Đăng ký ca). */
export const gioVH = (ms) => { const h = vn(ms).getUTCHours(); return h < 3 ? h + 24 : h; };
/** Mốc thời gian (ms) của giờ h trong ngày vận hành `ngay` (h = 8 → 08:00, h = 25 → 01:00 sáng hôm sau). */
export const mocGio = (ngay, h) => Date.parse(ngay + "T00:00:00Z") - VN + h * 3600e3;
export const ddmm = (ngay) => `${ngay.slice(8, 10)}/${ngay.slice(5, 7)}`;

/** Đọc mốc giờ: "2026-11-28T01:02:03" (UTC từ Pancake), số giây/mili giây, hoặc "MM-DD HH:MM" (giờ VN, dạng file audit). */
export function tsTu(s, nam = 2026) {
  if (s == null || s === "") return null;
  if (typeof s === "number") return s > 1e12 ? s : s * 1000;
  const t = String(s);
  let m = t.match(/^(\d{2})-(\d{2}) (\d{2}):(\d{2})$/);
  if (m) return Date.parse(`${nam}-${m[1]}-${m[2]}T${m[3]}:${m[4]}:00Z`) - VN;
  m = t.match(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?/);
  if (m) return Date.parse(m[0].replace(" ", "T") + (m[1] ? "" : ":00") + "Z");
  const x = Date.parse(t); return isNaN(x) ? null : x;
}

// Kiểu bỏ dấu cũ "khóa, hòa, thủy" → "khoá, hoà, thuỷ" để mẫu chữ bắt được cả hai.
const chuan = (s) => s.normalize("NFC").replace(/óa/g, "oá").replace(/òa/g, "oà").replace(/ỏa/g, "oả").replace(/õa/g, "oã").replace(/ọa/g, "oạ")
  .replace(/Óa/g, "Oá").replace(/úy/g, "uý").replace(/ùy/g, "uỳ").replace(/ủy/g, "uỷ").replace(/ũy/g, "uỹ").replace(/ụy/g, "uỵ");

// ---------------------------------------------------------------- vai trò người gửi
const BCAST = /BLACK FRIDAY|ƯU ĐÃI DUY NHẤT 1 NĂM/i;
const AUTO = /đã trả lời một quảng cáo|replied to an ad|followed your Page|Chúng tôi có thể giúp gì|Bạn đang phản hồi bình luận|You are responding to a user comment/i;
export function gvCua(w, cfg) { const n = cfg.tenPancake[w] || w; return cfg.gv.includes(n) ? n : null; }
export function vai(w, cfg) {
  if (w === "HV") return "HV";
  if (w === "BCAST") return "BCAST";
  if (gvCua(w, cfg)) return "GV";
  if (cfg.sales.includes(w)) return "SALES";
  if (cfg.quanLy[w]) return "LEAD";
  if (w === "PAGE?") return "PAGE?";
  return "STAFF";
}
const laNhanVien = (r) => r === "GV" || r === "SALES" || r === "LEAD" || r === "STAFF" || r === "PAGE?";

// ---------------------------------------------------------------- kho hội thoại (trong bộ nhớ)
export const taoKho = () => ({ convs: new Map() });

/** Nạp 1 hội thoại. msgs: [{id?, at|t, w, x, a}] · notes: [{at, by, x}]. Gộp với bản đã có theo id tin. */
export function napHoiThoai(kho, c, nam = 2026) {
  let cv = kho.convs.get(c.cid);
  if (!cv) { cv = { pid: c.pid, cid: c.cid, hv: c.hv || "", msgs: new Map(), notes: new Map() }; kho.convs.set(c.cid, cv); }
  if (c.hv) cv.hv = c.hv;
  if ((c.notes || []).some((n) => /\b[A-Z]\d{5}\b/.test(String(n.x ?? "")))) cv.coMa = true; // HV đã có mã khoá
  if (c.cust) cv.cust = c.cust;
  if (c.tt) cv.tt = docTT(c.tt);
  // Mã khoá mới nhất giữ riêng: Ghi chú cũ hơn 48 giờ bị dọn khỏi kho nhưng mã vẫn còn (anh Dũng báo 29/11: ai cũng "chưa có mã").
  if (c.ma && (!cv.maLuc || (c.maLuc ?? 0) >= cv.maLuc)) { cv.ma = c.ma; cv.maLuc = c.maLuc ?? 0; cv.coMa = true; }
  for (const n of c.notes || []) {
    const ms = String(n.x ?? "").match(/\b[A-Z]\d{5}\b/g); const ts = tsTu(n.at, nam);
    if (ms && ts != null && (!cv.maLuc || ts >= cv.maLuc)) { cv.ma = ms[ms.length - 1]; cv.maLuc = ts; }
  }
  for (const m of c.msgs || c.conv || []) {
    const ts = tsTu(m.at ?? m.t, nam); if (ts == null) continue;
    const x = chuan(String(m.x ?? "").slice(0, 800));
    let w = m.w || "PAGE?";
    if (w === "PAGE?" && (BCAST.test(x) || AUTO.test(x))) w = "BCAST";
    const id = m.id || `${ts}|${w}|${x.slice(0, 24)}`;
    cv.msgs.set(id, { id, ts, w, x, a: (m.a || []).filter(Boolean) });
  }
  for (const n of c.notes || []) {
    const ts = tsTu(n.at, nam); if (ts == null) continue;
    cv.notes.set(`${ts}|${n.by}`, { ts, by: n.by || "", x: String(n.x ?? "").replace(/<[^>]+>/g, " ").slice(0, 300) });
  }
  return cv;
}
/** Trạng thái đọc của hội thoại trên Pancake: { seen, unread, rsu: [{n, ts}], luc }. rsu = nhân viên đã xem, lúc nào. */
export function docTT(t) {
  return { seen: !!t.seen, unread: Number(t.unread ?? 0), luc: tsTu(t.luc) ?? Date.now(),
    rsu: (t.rsu || []).map((u) => ({ n: u.n || "", ts: tsTu(u.ts ?? u.at) })).filter((u) => u.ts) };
}
export const tinCua = (cv) => [...cv.msgs.values()].sort((a, b) => a.ts - b.ts);

/** Bỏ tin cũ hơn `giuMs` (mặc định 48 giờ) để kho không phình. */
export function donKho(kho, now, giuMs = 72 * 3600e3) { // 30/11: 48 → 72 giờ (HV chờ quá 48 giờ bị dọn mất, tưởng đã xong)
  for (const [cid, cv] of kho.convs) {
    for (const [k, m] of cv.msgs) if (now - m.ts > giuMs) cv.msgs.delete(k);
    for (const [k, n] of cv.notes) if (now - n.ts > giuMs) cv.notes.delete(k);
    if (!cv.msgs.size && !cv.notes.size) kho.convs.delete(cid);
  }
}

// ---------------------------------------------------------------- lịch ca (sheet Đăng ký ca, tab "Tháng M/YYYY")
// Bố cục (xem scripts/doc-lich-ca.py): mỗi khối tuần có hàng ngày (ô "d/m" ở cột 2 + 16k, tính từ cột A = 0),
// hàng dưới là tên viết tắt 12 GV (cột c … c+11), rồi 20 hàng giờ; cột c+12 = "GV phụ trách check trình độ".
export const GIO_HANG = [8, 9, 10, 11, null, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26];

/** Tách CSV (có ô nhiều dòng, dấu "" trong ô). */
export function tachCSV(s) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && s[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** CSV của tab "Tháng M/YYYY" → { "YYYY-MM-DD": { gio: {GV: [h…]}, check: {h: GV}, tenLa: [] } }. Tab sai (Google trả tab đầu) → {}. */
export function docLichCSV(csv, tenTab, cfg) {
  const mt = String(tenTab).match(/(\d{1,2})\s*\/\s*(\d{4})/); if (!mt) return {};
  const thangTab = +mt[1], namTab = +mt[2];
  const R = tachCSV(csv);
  const a1 = (R[0]?.[0] || "").match(/THÁNG\s*(\d{1,2})/i);
  if (!a1 || +a1[1] !== thangTab) return {}; // Google trả nhầm tab khác khi tên tab không khớp
  const out = {};
  for (let r = 0; r < R.length; r++) {
    for (let c = 2; c < (R[r]?.length || 0); c += 16) {
      const m = String(R[r][c] || "").trim().match(/^(\d{1,2})\/(\d{1,2})$/); if (!m) continue;
      const d = +m[1], th = +m[2];
      let nam = namTab; if (th - thangTab > 6) nam--; if (thangTab - th > 6) nam++;
      const ngay = `${nam}-${p2(th)}-${p2(d)}`;
      const gio = {}, check = {}, tenLa = new Set();
      for (let k = 0; k < 12; k++) {
        const vt = String(R[r + 1]?.[c + k] || "").trim(); if (!vt) continue;
        const ten = cfg.tenLich[vt]; if (!ten) tenLa.add(vt);
        GIO_HANG.forEach((h, i) => { if (h != null && String(R[r + 2 + i]?.[c + k] || "").trim()) (gio[ten || vt] ||= []).push(h); });
      }
      GIO_HANG.forEach((h, i) => { const v = String(R[r + 2 + i]?.[c + 12] || "").trim(); if (h != null && v) check[h] = cfg.tenLich[v] || v; });
      // Cùng một ngày có thể nằm ở 2 tab (tuần vắt tháng): ưu tiên tab đúng tháng của ngày đó.
      if (!out[ngay] || th === thangTab) out[ngay] = { gio, check, tenLa: [...tenLa], nguon: `${tenTab} · hàng ${r + 1}` };
    }
  }
  return out;
}

// 02/12 tối: CSV gviz tự đoán kiểu cột, cột phần lớn là số thì CHỮ BỊ XOÁ TRẮNG → mất tên Th.Vinh, T.Vinh, Nhiên, Mỹ
// (02/12 sheet 45 giờ, tool thấy 23; 30/11, 01/12 cũng thiếu). Từ tiện ích 0.3.28 gửi bảng HTML (htmlview: đúng chữ hiển thị).
// htmlview bỏ cột ẩn (khối ngày rộng 14 cột chứ không phải 16) và có ô "freezebar" → dò khối theo NỘI DUNG, không theo bước cột.
const THUC_THE = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const giaiMa = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === "#"
  ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)) : (THUC_THE[e.toLowerCase()] ?? m));

/** Bảng HTML (Google htmlview) → lưới ô chữ, xét rowspan/colspan. Ô tiêu đề (th) bỏ, ô freezebar coi như trống. */
export function luoiTuHTML(html) {
  const G = []; let ri = 0;
  for (const tr of String(html).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    if (/header-shim|column-headers-background/i.test(tr[1]) && !/<td\b/i.test(tr[1])) continue; // hàng chữ cái cột A, B, C…
    const row = (G[ri] ||= []); let ci = 0;
    for (const m of tr[1].matchAll(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
      if (m[1].toLowerCase() !== "td") continue;
      const attr = m[2];
      while (row[ci] !== undefined) ci++;
      const rs = +(attr.match(/rowspan="?(\d+)/i)?.[1] || 1), cs = +(attr.match(/colspan="?(\d+)/i)?.[1] || 1);
      const v = /freezebar/i.test(attr) ? "" : giaiMa(m[3].replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
      for (let a = 0; a < rs; a++) for (let b = 0; b < cs; b++) (G[ri + a] ||= [])[ci + b] = a === 0 && b === 0 ? v : "";
      ci += cs;
    }
    ri++;
  }
  return G.map((r) => Array.from(r, (x) => x ?? ""));
}

/** Lưới ô (từ HTML) → lịch từng ngày. Khối lịch = ô "d/m", hàng dưới có ≥3 tên GV viết tắt (12 cột), 20 hàng giờ, cột thứ 13 = GV phụ trách check. */
export function docLichLuoi(R, tenTab, cfg) {
  const mt = String(tenTab).match(/(\d{1,2})\s*\/\s*(\d{4})/); if (!mt) return {};
  const thangTab = +mt[1], namTab = +mt[2];
  const dau = R.slice(0, 6).flat().join(" ").match(/THÁNG\s*(\d{1,2})/i);
  if (!dau || +dau[1] !== thangTab) return {}; // trang khác tab
  const out = {}, diem = {};
  for (let r = 0; r < R.length; r++) for (let c = 0; c < (R[r]?.length || 0); c++) {
    const m = String(R[r][c] || "").trim().match(/^(\d{1,2})\/(\d{1,2})$/); if (!m) continue;
    const ten = Array.from({ length: 12 }, (_, k) => String(R[r + 1]?.[c + k] || "").trim());
    const quen = ten.filter((v) => cfg.tenLich[v]).length;
    if (quen < 3) continue; // bảng tổng hợp / ô ngày lẻ, không phải khối lịch
    const d = +m[1], th = +m[2];
    let nam = namTab; if (th - thangTab > 6) nam--; if (thangTab - th > 6) nam++;
    const ngay = `${nam}-${p2(th)}-${p2(d)}`;
    const gio = {}, check = {}, tenLa = new Set();
    ten.forEach((vt, k) => {
      if (!vt) return;
      const t = cfg.tenLich[vt]; if (!t) tenLa.add(vt);
      GIO_HANG.forEach((h, i) => { if (h != null && String(R[r + 2 + i]?.[c + k] || "").trim()) (gio[t || vt] ||= []).push(h); });
    });
    GIO_HANG.forEach((h, i) => { const v = String(R[r + 2 + i]?.[c + 12] || "").trim(); if (h != null && v) check[h] = cfg.tenLich[v] || v; });
    const dm = (th === thangTab ? 100 : 0) + quen; // cùng một ngày ở 2 khối: ưu tiên khối đúng tháng của tab, rồi khối nhận ra nhiều tên hơn
    if (!out[ngay] || dm > diem[ngay]) { out[ngay] = { gio, check, tenLa: [...tenLa], nguon: `${tenTab} · hàng ${r + 1} (HTML)` }; diem[ngay] = dm; }
  }
  return out;
}
export const docLichHTML = (html, tenTab, cfg) => docLichLuoi(luoiTuHTML(html), tenTab, cfg);

/** GV đăng ký giờ h của ngày vận hành `ngay`. lich = { "YYYY-MM-DD": {gio} }. Không có lịch → null. */
export function trucLuc(lich, ngay, h) {
  const L = lich?.[ngay]; if (!L) return null;
  return Object.entries(L.gio).filter(([, hs]) => hs.includes(h)).map(([g]) => g);
}
/** Số phút trong [t0, t1] rơi vào giờ có người đăng ký trực. Ngày chưa có lịch: tính hết. */
export function phutTrongGioTruc(t0, t1, lich) {
  let phut = 0, t = t0;
  while (t < t1) {
    const ngay = ngayVH(t), h = gioVH(t);
    const het = Math.min(t1, mocGio(ngay, h + 1));
    const ds = trucLuc(lich, ngay, h);
    if (ds == null || ds.length) phut += (het - t) / 60e3;
    t = het;
  }
  return Math.round(phut);
}

// ---------------------------------------------------------------- phân tích 1 hội thoại (theo bf_hourly.py)
const TRIVIAL = /^\W*(dạ+|vâng+|ok+|oke+|okie+|okay|ạ|vg|v|uhm*|ừ+|hihi+|haha+|hehe+|kk+|thanks?|thank you|tks|(em |e |mình |chị |c |anh |a )?(xin )?c[ảá]m [ơo]n( thầy| thầy nhiều| nhiều)?( ạ| nha| nhé| nhen| ha)?|dạ (em |e )?(cảm ơn|cám ơn) thầy( ạ)?|dạ thầy|vâng thầy|dạ vâng|dạ em hiểu|em hiểu rồi|dạ được|được ạ|oki thầy|ok thầy)[\s\W]*(ạ|nha|nhé|nhen|ạaa|à)?[\s\W]*$/i;
const HOLD = /(đợi|chờ) (thầy|t|mình)? ?(1 |một )?(chút|xíu|lát|tí)|thầy (xem|check|kiểm tra)( lại)?( rồi)? (báo|trả lời|rep)|lát (nữa )?thầy|thầy (đang )?(kiểm tra|check) (lại )?(nhé|nha|nhen|ạ)/i;
// 03/12 (anh Dũng duyệt): bỏ "xem giúp em với" — câu nhờ sửa bài lịch sự khi nộp bài, không phải réo (ca một học viên bị xếp gấp oan).
// 03/12: bỏ "??" khỏi mẫu réo. Nhiều học viên viết "????" trong câu hỏi thường, không phải hối thúc.
// 04/12 (anh Dũng duyệt): "thầy ơi còn…" chỉ là réo khi hỏi thầy còn đó không ("còn đó / đấy / ở đó / thức / onl"). Ca A04233 bị xếp gấp oan vì
// "Thầy ơi còn chương trình này nữa không thầy"; đo trên 12.007 tin học viên 72 giờ: nhánh "còn" khớp 3 tin, cả 3 đều là hỏi khoá, sale, chương trình.
const REO = /thầy ơi (đâu|ơi|còn (đó|đấy|ở (đó|đây)|thức|onl(ine)?)(?![a-zà-ỹ]))|đâu rồi|sao (chưa|không|ko|k) (ai|thấy|trả lời|rep|phản hồi|sửa)|chờ (lâu|mãi|hoài)|quên trả lời|quên (rep|sửa)|có ai (không|ko|k)\b|\balo\b|nhắc lại|chưa (thấy|được) (sửa|trả lời|rep)/i;
// 03/12 (luật ghim của Thầy, anh Dũng duyệt): học viên bất mãn, than phiền, đòi hoàn tiền → ca gấp. Đo trên 6.089 tin 72 giờ: khớp khoảng chục tin, gần như đều đúng.
// 04/12 (anh Dũng duyệt): "N lần rồi" chỉ là bất mãn khi đi cùng nhắn / báo / hỏi / nhắc / gọi. Ca A05705 "quay trên 50 lần rồi mà chưa đc cái nào ưng" từng bị xếp gấp oan.
const BAT_MAN = /thất vọng|(không|ko|k|chẳng|chưa) hài lòng|bực (mình|quá|thật|bội)|khó chịu (quá|thật|với thầy)|bất mãn|vô trách nhiệm|thiếu tôn trọng|mất tinh thần|làm ăn (kiểu|gì|vậy|như)|(quá|rất) tệ|tệ (quá|thật|hại)|hoàn (lại )?tiền|(trả|đòi) lại tiền|hu[ỷy] (luôn )?kho[áa]|lừa đảo|phí tiền|bóc phốt|(?<![a-zà-ỹ])(nhắn|báo|bảo|hỏi|nhắc|gọi)(?![a-zà-ỹ]).{0,25}(mấy|nhiều|\d+) lần rồi|(chờ|đợi) (hoài|mãi|mấy ngày|cả ngày|cả tuần|lâu)|thầy .{0,12}(không|ko|k) (trả lời|rep|phản hồi)|(không|ko|k|chẳng) (thấy )?ai (trả lời|rep|sửa)|sao lâu|lâu quá/i;
// "Kêu thầy liên tục" (anh Dũng thêm): gọi thầy từ 2 lần trở lên, cách nhau ít nhất 10 phút, mà chưa ai trả lời.
const GOI_THAY = /th[aầ]y( minh)? ?(ơi?|oi|ơ)(?![a-zà-ỹ])|\balo+\b|thầy (đâu|còn)|\bt(h)? ơi/i;
const keuLienTuc = (cho) => {
  let truoc = null;
  for (const m of cho) { if (!GOI_THAY.test(m.x || "")) continue; const cach = truoc == null ? 0 : m.ts - truoc; if (cach >= 10 * 60e3 && cach <= 24 * 3600e3) return true; if (truoc == null || cach > 24 * 3600e3) truoc = m.ts; }
  return false;
};
// Học viên tự báo lỗi đã hết ("xem lại được rồi thầy") → phần báo lỗi trước đó không còn phải chờ.
const TU_HET = /(xem|mở|coi|vô|vào)\s*(\S+\s){0,2}(được|đc|dc)\s*(\S+\s){0,3}(rồi|rùi|ròi|bình thường)|hết lỗi|bình thường (lại )?(rồi|rùi)/i;
const tuHet = (m) => TU_HET.test(m.x || "") && !XU_LY.test(m.x || "") && !m.a.some((x) => x === "video" || x === "audio");
const DA_CK = /đã (chuyển|ck|thanh toán|đóng)|(chuyển|ck) (rồi|xong)|bill|biên lai|(gửi|gui|chuyển|ck)\s*\d+\s*k?\s*(rồi|roi)/i;
const BF = /kho[áa] đồng hành|black ?friday|\bbf\b|ưu đãi|giảm giá|khuyến mãi|học phí|gói mới|gia hạn|cộng dồn|giáo trình mới|video ?call|bao nhiêu (tiền|ạ)|giá (bao|khoá|khóa)/i;
// Việc của Sales (đăng ký, gia hạn, học phí, BF…) – GV không chịu trách nhiệm, gom riêng.
// 04/12: "\\bđk\\b" không bao giờ khớp vì "đ" không phải chữ ASCII (125 tin "đk / đki" trong kho 72 giờ bị sót) → đổi sang chặn chữ hai bên.
const SALES_Q = /kho[áa] đồng hành|black ?friday|\bbf\b|ưu đãi|giảm giá|khuyến mãi|còn (chương trình|sale)|học phí|gói|gia hạn|cộng dồn|giáo trình (mới|giấy)|video ?call|bao nhiêu (tiền|ạ)|giá|đăng k[ýí]|(?<![a-zà-ỹ])(?:đk|dk|đki|dki|đky|dky|đkí|đký)(?![a-zà-ỹ])|\d+\s?(tuần|w)\b|đóng (phí|tiền)|chuyển khoản|\bck\b|\bstk\b|tài khoản|bank|nâng cấp|địa chỉ|nhận sách|mua (thêm|khoá|khóa)|\b0\d{9}\b|phường|quận|huyện|\bxã\b|thôn|tỉnh|thành phố|voucher|mã qr|quét mã/i;
// 04/12: thêm dạng hỏi "còn … không" ("còn chương trình này nữa không thầy", không có dấu hỏi), để câu hỏi này không rơi mất khi đã bỏ khỏi mẫu réo.
// Chữ "không / ko / k" phải đứng cuối câu hoặc ngay trước "thầy, ạ, vậy, nhỉ…": tin cảm ơn có "chỉ còn lại phản xạ tay thôi chứ mắt cũng nhìn k kịp" không tính.
// Tin chữ chỉ tính là "chờ trả lời" khi có dấu hiệu hỏi / nhờ / gửi, hoặc đủ dài. "Em cảm ơn thầy, em sẽ tập rồi gửi nhé" không tính.
// 05/12 (rà điểm mù, Quốc Dũng duyệt "Sửa rồi gửi"): \b của JavaScript không hiểu chữ có dấu, nên "gì, đâu, hả, nào" cuối câu không bao giờ khớp
// (khoảng 19 câu hỏi thật trong 72 giờ bị coi là không cần trả lời). Đổi sang chặn chữ Unicode.
const CAN_DAP = /\?|(?<![\p{L}\p{N}_])(sao|nào|gì|đâu|bao (giờ|lâu|nhiêu)|ntn|thế nào|như nào|hả|hem|ko ạ|không ạ|chưa ạ|giúp|hỏi|xin (phép|hỏi|gửi|đăng|link|tài liệu|lại|thêm|số|sđt|sheet|bài|tư vấn|ibox|info)|nhờ|muốn|check|kiểm tra|xem (giúp|dùm|hộ|lại|bài)|gửi (lại|giúp|cho)|sửa (giúp|bài|lại))(?![\p{L}\p{N}_])|(được|đc|dc) (không|ko|k|hông)(?![\p{L}\p{N}_])|có (được|đc) (không|ko|k)|(?<![a-zà-ỹ])còn .{0,40}?(?<![a-zà-ỹ])(không|ko|k|hông)(?= ?(thầy|cô|ạ|ah?|vậy|nhỉ|ta|hả)(?![a-zà-ỹ])|\s*[?.!,]|\s*$)/iu;
// Tin dài mà chỉ cảm ơn / báo sẽ tập rồi gửi, không có câu hỏi → không cần trả lời gấp.
const KHONG_CAN = /c[ảá]m [ơo]n|thanks?|\btks\b|sẽ (tập|gửi|thử|cố)|tập (thêm|tiếp)[^?]{0,30}gửi|(gửi|nộp) (lại )?(thầy|cô)? ?sau/i;
// 03/12: học viên báo không xem / mở được video, link, file là cần xử lý, kể cả khi nhắn không có dấu hỏi.
// 04/12 (anh Dũng duyệt): chữ phủ định phải đứng đầu từ. Trước đây "Chec[k xem] nhận đc tiền chưa" và "k[hong coi]" bị bắt nhầm là "k xem", "hong coi"
// (ca A04620: học viên hỏi Sales đã nhận tiền chưa mà thành Xử lý vấn đề). Đo trên 10.178 tin học viên 72 giờ: 4 tin đổi, 3 tin hết bắt nhầm.
const K = "(?<![a-zà-ỹ0-9])(?:không|ko|k|kg|kh|hong|hông|hok|chưa|chx|khum)", DC = "(?:thể |được |đc |dc )?";
// Không xem / mở được video, link, file; xin link dự phòng; gửi nhầm, hết hạn.
export const XU_LY = new RegExp(`${K} ?${DC}(?:thể )?(?:mở|xem|coi|vô|vào|phát|chạy|load|tải|kết nối|đăng nhập)|(?:mở|xem|coi|vô|vào|phát|chạy|tải|kết nối)\\s*(?:\\S+\\s){0,3}?${K}\\s*(?:đc|dc|được|nổi)|${K} (?:có )?(?:kết nối|access|quyền (?:truy cập|xem|vào))|(?:video|clip|file|link|web|app)\\b.{0,25}(?:lỗi|hỏng|hết hạn|het han|trục trặc)|lỗi.{0,15}(?:video|clip|link|file|xem)|link (?:mới|dự phòng)|xin dự phòng|gửi (?:lại|nhầm).{0,12}(?:link|file|tài liệu)|gửi nhầm|sự cố`, "i");
export const canDap = (m) => {
  if (m.a.some((x) => x !== "reaction" && x !== "replied_message" && x !== "sticker")) return true;
  const x = (m.x || "").trim();
  if (CAN_DAP.test(x) || (XU_LY.test(x) && !/^(dạ |vâng )?c[ảá]m [ơo]n/i.test(x))) return true;
  return x.length >= 60 && !KHONG_CAN.test(x);
};
export const laClip = (m) => m.a.some((x) => x === "video" || x === "audio") || /drive\.google|youtu|photos\.app|icloud\.com|tiktok\.com|fb\.watch/i.test(m.x || "");
// Có mốc ngày cụ thể. "Hẹn gửi lại" mà không có ngày = thiếu hẹn (QD-AUDIT-022 (4)).
// Phiên có dáng sửa bài (giao tập / chỉ ô / số lần), để bớt bắt nhầm phiên giải đáp, râu ria.
const GIAO_TAP = /tập|ô\s?\d|ô nhịp|\d+\s*(lần|ô)|bài (tiếp|mới|học)|chương|đoạn|qua bài|đi tiếp|vỡ/i;
const HEN = /(thứ|\bt)\s?[2-7]\b|chủ nhật|\bcn\b|ngày mai|\bmai\b|ngày kia|tuần (sau|tới)|cuối tuần|\d{1,2}\s*\/\s*\d{1,2}|(tối|trưa|chiều|sáng) (nay|mai)|hôm nay|\d+\s*(ngày|hôm) (nữa|tới|sau)/i;

export function coNghia(m) {
  if (m.w !== "HV") return false;
  const a = m.a.filter((x) => x !== "reaction" && x !== "replied_message");
  const x = (m.x || "").trim();
  if (a.length && a.every((t) => t === "sticker") && !x) return false;
  if (a.length) return true;
  if (!x || TRIVIAL.test(x)) return false;
  if (x.length <= 14 && !x.includes("?") && !/\d/.test(x) && !CAN_DAP.test(x)) return false; // 05/12: "sách ở đâu", "bài này là gì" là câu hỏi, không phải tin vặt
  return /[A-Za-zÀ-ỹ0-9]/.test(x);
}

/** HV đang chờ ở hội thoại này? → { cho: [tin], tCho, hold, clip, text } hoặc null. */
export function phanTichCho(cv, cfg) {
  const ms = tinCua(cv).filter((m) => m.w !== "BCAST");
  const r = ms.map((m) => vai(m.w, cfg));
  let last = -1; for (let i = ms.length - 1; i >= 0; i--) if (laNhanVien(r[i])) { last = i; break; }
  let hold = false;
  if (last >= 0) {
    // Nhóm tin nhân viên ở cuối chỉ toàn "đợi thầy chút" → coi như chưa trả lời thật.
    let j = last; const burst = [];
    while (j >= 0 && laNhanVien(r[j])) { burst.push(ms[j]); j--; }
    const coChu = burst.filter((m) => m.x);
    if (coChu.length && coChu.every((m) => m.x.length < 80 && HOLD.test(m.x))) {
      let k = j; while (k >= 0 && !laNhanVien(r[k])) k--;
      if (ms.slice(k + 1, j + 1).some(coNghia)) { hold = true; last = k; }
    }
  }
  let choGoc = ms.slice(last + 1).filter(coNghia);
  // 03/12: ca báo lỗi video 01/12, đến 03/12 nhắn "xem lại được bình thường rồi" và gửi bài → chờ từ lúc gửi bài, không phải 62 giờ.
  for (let i = choGoc.length - 1; i >= 0; i--) if (tuHet(choGoc[i])) { if (choGoc.slice(0, i).every((m) => !laClip(m) && (XU_LY.test(m.x || "") || !canDap(m)))) choGoc = choGoc.slice(i + 1); break; }
  if (!choGoc.length) return null;
  // 01/12 (anh Dũng duyệt): mốc chờ = tin đầu tiên CẦN trả lời. Tin cảm ơn / "dạ thầy" đứng trước thì bỏ, kẻo HV nhắn
  // "Thanks thầy" 28/11 rồi 3 ngày sau mới gửi clip lại bị tính chờ 70 giờ.
  const iDau = choGoc.findIndex((m) => canDap(m) || REO.test(m.x || "") || BAT_MAN.test(m.x || "") || DA_CK.test(m.x || ""));
  const cho = iDau > 0 ? choGoc.slice(iDau) : choGoc;
  // 30/11 (anh Dũng): nhân viên đã trả lời rồi HV chỉ gửi đúng 1 ảnh, không chữ (thường là sticker dạng ảnh "ok", giơ ngón cái) → không coi là chờ.
  // Ảnh kèm chữ, từ 2 ảnh trở lên, hay clip thì vẫn tính.
  if (last >= 0 && cho.length === 1 && !(cho[0].x || "").trim()) {
    const loai = cho[0].a.filter((t) => t !== "reaction" && t !== "replied_message");
    if (loai.length === 1 && (loai[0] === "photo" || loai[0] === "sticker")) return null;
  }
  const text = cho.map((m) => m.x).filter(Boolean).join(" / ").replace(/\s+/g, " ");
  const batMan = BAT_MAN.test(text), keu = keuLienTuc(ms.slice(last + 1).filter((m) => m.w === "HV" && m.ts >= cho[0].ts)); // xét cả tin ngắn "Thầy ơi"
  const reo = REO.test(text) || hold || batMan || keu, daCK = DA_CK.test(text);
  if (!reo && !daCK && !cho.some(canDap)) return null; // chỉ cảm ơn / báo sẽ tập, không cần trả lời
  const clip = cho.filter(laClip).length;
  // Người chưa từng có GV nhắn và chưa có mã khoá trong Ghi chú = khách mới đang hỏi → việc của Sales.
  const lead = !cv.coMa && !ms.some((m) => vai(m.w, cfg) === "GV");
  return { cho, tCho: cho[0].ts, hold, clip, text, reo, batMan, keu, daCK, bf: BF.test(text) && !clip, sales: !clip && (lead || SALES_Q.test(text)) };
}

/** Các phiên trả lời của GV trong hội thoại: gom tin cùng GV cách nhau ≤ phienDong phút. */
export function phienGV(cv, cfg) {
  const ms = tinCua(cv).filter((m) => m.w !== "BCAST");
  const theo = new Map();
  for (const m of ms) { const g = gvCua(m.w, cfg); if (!g) continue; (theo.get(g) || theo.set(g, []).get(g)).push(m); }
  const out = [];
  for (const [g, ds] of theo) {
    let cur = null;
    for (const m of ds) {
      if (cur && m.ts - cur.t1 <= cfg.nguong.phienDong * 60e3) { cur.t1 = m.ts; cur.tin.push(m); continue; }
      cur = { gv: g, t0: m.ts, t1: m.ts, tin: [m] }; out.push(cur);
    }
  }
  for (const s of out) {
    // Phiên sửa bài: HV gửi clip sau lần nhân viên trả lời trước đó (trong vòng 48 giờ) rồi GV mới vào.
    const truoc = ms.filter((m) => m.ts < s.t0);
    let k = truoc.length - 1; while (k >= 0 && !laNhanVien(vai(truoc[k].w, cfg))) k--;
    s.clipTruoc = truoc.slice(k + 1).some((m) => m.w === "HV" && laClip(m) && s.t0 - m.ts < 48 * 3600e3);
    s.text = s.tin.map((m) => m.x).filter(Boolean).join("\n");
  }
  return out;
}

// ---------------------------------------------------------------- cảnh báo
/**
 * kho: hội thoại đã đọc · lich: { "YYYY-MM-DD": {gio, check} } · now: ms.
 * Trả mảng cảnh báo { id, loai, muc, tieuDe, chiTiet, gv?, hv?, page?, cid?, tu, phut }.
 * muc: "gap" (báo ngay) · "cao" · "vua" · "thap".
 */
export function tinhCanhBao(kho, lich, now, cfg = MAC_DINH) {
  const N = cfg.nguong, out = [];
  const ngay = ngayVH(now), H = gioVH(now);
  const trucNay = trucLuc(lich, ngay, H);
  const page = (cv) => PAGE_TEN[cv.pid] || cv.pid;

  // ---- HV chờ / réo / chuyển khoản (luật 2, 3) + giờ không ai trực (luật 4)
  const choTrongGioTrong = [], nhomSales = [], nhomDem = [];
  for (const cv of kho.convs.values()) {
    const a = phanTichCho(cv, cfg); if (!a) continue;
    const phutThat = Math.round((now - a.tCho) / 60e3);
    const phut = phutTrongGioTruc(a.tCho, now, lich);
    const tom = a.text ? a.text.slice(0, 140) : `[${[...new Set(a.cho.flatMap((m) => m.a))].join(", ")}]`;
    const chung = { hv: cv.hv, page: page(cv), cid: cv.cid, tu: a.tCho };
    if ((a.reo || a.daCK) && phutThat >= N.gapToiThieu) {
      out.push({ id: `gap|${cv.cid}|${a.tCho}`, loai: "gap", muc: "gap", phut: phutThat, ...chung, daCK: a.daCK, hold: a.hold, sales: a.sales, clip: a.clip,
        tieuDe: a.daCK ? `${cv.hv} báo đã chuyển khoản, chưa ai xác nhận` : a.hold ? `${cv.hv}: GV hẹn "đợi chút" rồi chưa quay lại` : `${cv.hv} nhắc lại / réo`,
        chiTiet: `Chờ ${phutThat} phút từ ${hhmm(a.tCho)}${a.daCK || a.sales ? " · cần Sales" : ""} · "${tom}"` });
      continue;
    }
    // ---- tin trôi: đã có người xem sau tin cuối của HV, hoặc Pancake đã mất dấu chưa đọc, mà vẫn chưa ai trả lời
    const tt = cv.tt;
    if (tt) {
      const cuoiHV = a.cho[a.cho.length - 1].ts;
      const xem = tt.rsu.filter((u) => u.ts >= cuoiHV).sort((x, y) => x.ts - y.ts);
      const matDau = tt.unread === 0 || tt.seen;
      const tu = xem.length ? xem[0].ts : cuoiHV;
      const phutTuXem = Math.round((now - tu) / 60e3);
      if ((xem.length || matDau) && phutTuXem >= N.troi) {
        const ai = [...new Set(xem.map((u) => (gvCua(u.n, cfg) || cfg.quanLy[u.n] || u.n)))];
        out.push({ id: `troi|${cv.cid}|${a.tCho}`, loai: "tin-troi", muc: matDau ? "cao" : "vua", phut: phutThat, ...chung, xem: ai, matDau, sales: a.sales, clip: a.clip,
          tieuDe: `${cv.hv}: ${ai.length ? `${ai.join(", ")} đã xem lúc ${hhmm(xem[0].ts)}` : "đã mất dấu chưa đọc"} nhưng chưa ai trả lời${a.sales ? " (việc Sales)" : a.clip ? ` · ${a.clip} clip` : ""}`,
          chiTiet: `${matDau ? "Pancake KHÔNG còn dấu chưa đọc, dễ trôi mất. " : "Vẫn còn dấu chưa đọc. "}Học viên chờ ${phutThat} phút từ ${hhmm(a.tCho)} · "${tom}"` });
        continue;
      }
    }
    const nguong = a.clip ? N.clip : N.cauHoi;
    if (phut < nguong) { if (trucNay && !trucNay.length && phutThat >= N.gioTrong) choTrongGioTrong.push(cv.hv); continue; }
    const muc = { ...chung, phut, clip: a.clip, tom };
    if (a.sales) { nhomSales.push(muc); continue; }                       // việc Sales: gom 1 thẻ
    const dsGio = trucLuc(lich, ngayVH(a.tCho), gioVH(a.tCho));
    if (dsGio && !dsGio.length) { nhomDem.push(muc); continue; }           // gửi lúc không ai trực (đêm): gom 1 thẻ
    out.push({ id: `cho|${cv.cid}|${a.tCho}`, loai: "hv-cho", muc: phut >= nguong * 2 ? "cao" : "vua", phut, ...chung, clip: a.clip,
      tieuDe: a.clip ? `${cv.hv} gửi ${a.clip} clip, chờ ${phut} phút` : `${cv.hv} hỏi, chờ ${phut} phút`,
      chiTiet: `Từ ${hhmm(a.tCho)} · "${tom}"` });
  }
  const dong = (ds) => ds.sort((x, y) => y.phut - x.phut).slice(0, 8).map((x) => `${x.hv}${x.clip ? ` (${x.clip} clip)` : ""} – ${x.phut}′`).join(" · ") + (ds.length > 8 ? ` · và ${ds.length - 8} người nữa` : "");
  if (nhomDem.length) out.push({ id: `dem|${ngay}`, loai: "ton-dem", muc: nhomDem.some((x) => x.phut >= N.clip * 2) ? "cao" : "vua", tu: Math.min(...nhomDem.map((x) => x.tu)), phut: Math.max(...nhomDem.map((x) => x.phut)),
    ds: nhomDem.map((x) => ({ hv: x.hv, cid: x.cid, page: x.page, phut: x.phut, clip: x.clip, tom: x.tom, tu: x.tu })),
    tieuDe: `${nhomDem.length} học viên nhắn lúc không ai trực, vẫn chưa ai trả lời (${nhomDem.reduce((s, x) => s + x.clip, 0)} clip)`,
    chiTiet: dong(nhomDem) + " · số phút chỉ tính từ khi có người vào ca" });
  if (nhomSales.length) out.push({ id: `sales|${ngay}`, loai: "sales-cho", muc: "thap", tu: Math.min(...nhomSales.map((x) => x.tu)), phut: Math.max(...nhomSales.map((x) => x.phut)),
    ds: nhomSales.map((x) => ({ hv: x.hv, cid: x.cid, page: x.page, phut: x.phut, clip: 0, tom: x.tom, tu: x.tu })),
    tieuDe: `${nhomSales.length} người hỏi đăng ký / tư vấn / học phí / BF đang chờ (việc của Sales)`,
    chiTiet: dong(nhomSales) });
  if (trucNay && !trucNay.length && H >= 8 && H <= 23 && choTrongGioTrong.length) {
    out.push({ id: `trong|${ngay}|${H}`, loai: "gio-trong", muc: "cao", tu: mocGio(ngay, H), phut: 0,
      tieuDe: `${p2(H)}:00–${p2(H + 1)}:00 không ai đăng ký trực, có ${choTrongGioTrong.length} học viên chờ`,
      chiTiet: choTrongGioTrong.slice(0, 6).join(", ") + (choTrongGioTrong.length > 6 ? "…" : "") });
  }

  // ---- GV đang trong giờ đăng ký mà im lặng (luật 1) — cần lịch
  if (trucNay) {
    const L = lich[ngay];
    const tatCa = [...kho.convs.values()].flatMap((cv) => tinCua(cv).map((m) => ({ ...m, cv })));
    for (const g of trucNay) {
      let S = H; while (L.gio[g].includes(S - 1)) S--;
      const tS = mocGio(ngay, S);
      let cuoi = null, hvCuoi = "";
      for (const m of tatCa) if (m.ts >= tS && m.ts <= now && gvCua(m.w, cfg) === g && (cuoi == null || m.ts > cuoi)) { cuoi = m.ts; hvCuoi = m.cv.hv; }
      for (const cv of kho.convs.values()) for (const n of cv.notes.values()) if (n.ts >= tS && n.ts <= now && gvCua(n.by, cfg) === g && (cuoi == null || n.ts > cuoi)) { cuoi = n.ts; hvCuoi = cv.hv + " (ghi chú)"; }
      const tu = Math.max(tS, cuoi ?? 0);
      const phut = Math.round((now - tu) / 60e3);
      if (phut < N.gvImLang) continue;
      const khongTen = tatCa.filter((m) => m.w === "PAGE?" && m.ts >= tu && m.ts <= now).length;
      // id theo từng quãng im (30/11): GV làm lại rồi im tiếp thì báo lần mới.
      out.push({ id: `im|${g}|${ngay}|${S}|${tu}`, loai: "gv-im", tS, cuoi, muc: phut >= N.gvImLangCao ? "cao" : "vua", gv: g, tu, phut,
        tieuDe: `${g} đang trong giờ đăng ký (từ ${p2(S % 24)}:00) mà ${phut} phút chưa thấy tin nào`,
        chiTiet: (cuoi ? `Tin cuối lúc ${hhmm(cuoi)} (${hvCuoi})` : "Chưa có tin nào từ đầu giờ đăng ký") +
          (khongTen ? ` · Có ${khongTen} tin không hiện tên người gửi trong lúc này (có thể gửi từ Messenger), chưa kết luận` : "") });
    }
    // ---- cả trang im lặng (luật 6): có người đăng ký, có tin HV, mà không nhân viên nào trả lời
    if (trucNay.length) {
      const tu = now - N.caDoi * 60e3;
      const nv = tatCa.filter((m) => m.ts >= tu && laNhanVien(vai(m.w, cfg))).length;
      const hv = tatCa.filter((m) => m.ts >= tu && coNghia(m)).length;
      if (!nv && hv >= 3) out.push({ id: `doi|${ngay}|${Math.floor(tu / (N.caDoi * 60e3))}`, loai: "ca-doi", muc: "gap", tu, phut: N.caDoi,
        tieuDe: `${N.caDoi} phút qua không ai trả lời trên Pancake dù có ${hv} tin học viên`,
        chiTiet: `Đang đăng ký trực: ${trucNay.join(", ")}. Kiểm tra Pancake có lỗi không.` });
    }
  }

  // ---- nghi thiếu hẹn sau phiên sửa bài (luật 5) — phiên trong ngày vận hành, đã xong
  const dauNgay = mocGio(ngay, 3);
  for (const cv of kho.convs.values()) {
    for (const s of phienGV(cv, cfg)) {
      if (s.t0 < dauNgay || now - s.t1 < N.phienDong * 60e3 || !s.clipTruoc || s.text.length < 150 || !GIAO_TAP.test(s.text) || HEN.test(s.text)) continue;
      out.push({ id: `hen|${cv.cid}|${s.t0}`, loai: "thieu-hen", muc: "thap", gv: s.gv, hv: cv.hv, page: page(cv), cid: cv.cid, tu: s.t0, phut: 0,
        tieuDe: `${s.gv} sửa bài ${cv.hv} lúc ${hhmm(s.t0)}, không thấy ngày hẹn`,
        chiTiet: `Nghi thiếu hẹn (chỉ dò chữ, audit cuối ngày mới kết luận) · "…${s.text.replace(/\s+/g, " ").slice(-120)}"` });
    }
  }
  const thu = { gap: 0, cao: 1, vua: 2, thap: 3 };
  return out.sort((a, b) => thu[a.muc] - thu[b.muc] || b.phut - a.phut);
}

/** Ai đang trực giờ này + hoạt động cuối (cho trang Vận hành). */
export function dangTruc(kho, lich, now, cfg = MAC_DINH) {
  const ngay = ngayVH(now), H = gioVH(now), ds = trucLuc(lich, ngay, H);
  if (!ds) return null;
  const cuoi = {};
  for (const cv of kho.convs.values()) {
    for (const m of cv.msgs.values()) { const g = gvCua(m.w, cfg); if (g && m.ts <= now && (!cuoi[g] || m.ts > cuoi[g])) cuoi[g] = m.ts; }
    for (const n of cv.notes.values()) { const g = gvCua(n.by, cfg); if (g && n.ts <= now && (!cuoi[g] || n.ts > cuoi[g])) cuoi[g] = n.ts; }
  }
  return ds.map((g) => ({ gv: g, cuoi: cuoi[g] ?? null, check: lich[ngay].check?.[H] === g }));
}
