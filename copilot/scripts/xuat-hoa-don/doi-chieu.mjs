// Đối chiếu Pancake (khách đã được gửi STK) với tiền vào ngân hàng (email ACB). Thầy chốt 23/11:
//  - KHÔNG dò từ tên trong nội dung CK sang Pancake (nội dung CK hay ghi họ tên thật, không phải tên FB, hoặc không ghi gì).
//  - Đi từ phía Pancake: chỉ những khách Page đã gửi STK. Ghép với ngân hàng bằng SỐ TIỀN + GIỜ (ảnh CK ↔ giờ tiền về).
//    Tên/mã GD chỉ dùng để phân xử khi có 2 ứng viên cùng số tiền cùng lúc.
// Dùng: node doi-chieu.mjs <quet.json> <ngan-hang.json> <ra.json> <ra-tin.txt>
//   ngan-hang.json = [{ luc: "dd/mm/yyyy hh:mm[:ss]", tien: 2250000, noiDung: "...", soDu: 12345678 }]
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [fQuet, fNH, fRa, fTin] = process.argv.slice(2);
const Q = JSON.parse(readFileSync(fQuet, "utf8"));
// 27/11: gop-ngan-hang ước giờ thật (lucThat) cho GD không ghi giờ trong nội dung — email ACB về trễ
// 30/11: lucThat chỉ là ĐẦU SỚM của khoảng giờ thật; đầu muộn = lucDen (hoặc giờ email) — xem gop-ngan-hang.
const NH = JSON.parse(readFileSync(fNH, "utf8")).map((x) => (x.lucThat ? { ...x, lucEmail: x.luc, luc: x.lucThat, lucDen: x.lucDen || x.luc } : x));
const GIA = 2250000, LECH_ANH = 20 * 60e3, CUA_SO_UV = 6 * 3600e3;
const ms = (s) => { const m = String(s).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/); return m ? new Date(`${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T${m[4].padStart(2, "0")}:${m[5]}:${m[6] || "00"}+07:00`).getTime() : NaN; };
const vn = (t) => { const x = new Date(t + 7 * 3600e3); const p = (n) => String(n).padStart(2, "0"); return `${p(x.getUTCDate())}/${p(x.getUTCMonth() + 1)}/${x.getUTCFullYear()} ${p(x.getUTCHours())}:${p(x.getUTCMinutes())}`; };
const bo = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toUpperCase();
const RAC = new Set("CHUYEN TIEN KHOAN DEN CONG TY TNHH GIAO DUC KIM LAN MUSIC IB MB GD FT CK NOI DUNG KHOA HOC PIANO THANH TOAN HOC PHI VND TU TAI DON CHIA SE XONG NHANH NAPAS DICH MA THAM CHIEU TRA SOAT PHUONG THUC NGAN HANG ACB THONG TIN NGUOI NHAN SO".split(" ")); // 24/11: thêm chữ giao diện app ngân hàng ("Chia hóa đơn"...) để khỏi ghép nhầm theo tên
const tu = (s) => new Set(bo(s).split(/[^A-Z]+/).filter((w) => w.length >= 2 && !RAC.has(w)));
const chung = (a, b) => [...tu(a)].filter((w) => tu(b).has(w)).length;
const maGD = (s) => (String(s).match(/\b[0-9A-Z]{10,}\b/g) || []).filter((x) => /\d/.test(x) && /[A-Z]/.test(x));
const tien = (n) => Number(n).toLocaleString("vi-VN");
// biên lai CK thành công vào TK KHÁC (không phải công ty) — dữ liệu cũ chưa có cờ tkKhac thì đọc theo ghi chú
const tkKhac = (r) => r.tkKhac || (/KHÔNG thấy người nhận Kim Lân/.test(r.ghiChu || "") && !/không thấy chữ "thành công"/.test(r.ghiChu || ""));

// ---- ngân hàng: chỉ tiền VÀO, trong khung ----
const bank = NH.map((b, i) => ({ ...b, i, t: ms(b.luc), tDen: b.lucDen ? ms(b.lucDen) : ms(b.luc) })).filter((b) => b.tien > 0 && !/LAI NHAP VON/i.test(b.noiDung || "") && b.t > Q.tuMs && b.t <= Q.denMs).sort((a, b) => a.t - b.t);
// kiểm chuỗi số dư: số dư sau GD trước + tiền GD này = số dư sau GD này. Lệch ⇒ thiếu email.
const luuY = [];
const cacSoDu = NH.filter((b) => Number.isFinite(b.soDu)).map((b) => ({ ...b, t: ms(b.luc) })).sort((a, b) => a.t - b.t);
// 26/11: ACB có lúc báo 2–4 giao dịch sát nhau bằng CÙNG 1 số dư (22:31+22:33), hoặc giờ ghi trong nội dung CK sớm hơn lúc tiền vào thật
// (khách A ghi 14:19 nhưng vào sau khách B 15:43) ⇒ xét theo NHÓM: số dư trước + tổng tiền cả nhóm = số dư của 1 dòng trong nhóm thì coi là khớp.
// Thiếu email thật thì tổng không khớp dòng nào ⇒ vẫn báo.
for (let i = 1, base = cacSoDu[0]?.soDu; i < cacSoDu.length; i++) {
  let ok = 0;
  for (let k = 0, sum = 0; k < 4 && i + k < cacSoDu.length; k++) {
    sum += cacSoDu[i + k].tien;
    if (cacSoDu.slice(i, i + k + 1).some((x) => Math.abs(x.soDu - base - sum) < 1)) { ok = k + 1; base += sum; break; }
  }
  if (ok) { i += ok - 1; continue; }
  const lech = cacSoDu[i].soDu - cacSoDu[i].tien - base;
  luuY.push(`Số dư lệch ${tien(lech)} đ giữa ${cacSoDu[i - 1].luc} và ${cacSoDu[i].luc}: có giao dịch ngân hàng không có email. Kiểm sao kê.`);
  base = cacSoDu[i].soDu;
}

// ---- phía Pancake ----
const coAnh = Q.dong.filter((r) => !r.chiNhan && r.tienAnh?.length && !tkKhac(r)); // có ảnh CK đọc được; 26/11: bỏ biên lai vào TK KHÁC (một khách CK vào TK cá nhân bị ghép nhầm tiền của khách khác)
const chiNhan = Q.dong.filter((r) => r.chiNhan);                              // chỉ nhắn "ck rồi"
const ungVien = [...(Q.ungVien || []), ...chiNhan];                            // đã được gửi STK, chưa có ảnh
const daDung = new Set();

const fNhom = fRa.replace(/([^/]+)-chot\.json$/, "nhom-$1.json");
const NHOM = fNhom !== fRa && existsSync(fNhom) ? JSON.parse(readFileSync(fNhom, "utf8")) : null;
if (!NHOM) console.log(`  CHƯA ĐỌC GROUP KẾ TOÁN (thiếu ${fNhom.split("/").pop()}) — chạy doc-nhom.mjs <ngay> trước, không thì khoản offline sẽ bị đỏ "chưa rõ".`);
const bienLaiOff = (NHOM?.bienLai || []).filter((x) => x.laBienLai && x.tong && x.ngay && !/tiền mặt/i.test(x.hinhThuc || ""))
  .map((x) => ({ ...x, ngayMs: ms(`${x.ngay} 12:00`) }));
const ra = [], conLai = [];
// 1) ảnh CK: cùng số tiền, giờ lệch ≤ 20 phút; điểm cộng nếu trùng mã GD / họ tên trên ảnh.
// 24/11: ghép TOÀN CỤC theo điểm cao nhất trước (trùng mã GD > sát giờ > trùng tên), không ghép lần lượt theo giờ ngân hàng —
// trước đây khoản 23:07 "THANH TOAN HOA DON" lấy mất ảnh 23:32 của một khách dù ảnh đó trùng mã GD với khoản 23:32.
const capAnh = [];
for (const b of bank) for (const r of coAnh) if (r.tienAnh.includes(b.tien)) {
  // 30/11: GD có khoảng giờ (lucThat→lucDen): ảnh nằm trong khoảng ⇒ lệch = khoảng cách tới đầu gần nhất, tối đa LECH_ANH (vẫn ghép được)
  const trong = b.tDen > b.t && r.lucMs >= b.t - 2 * 60e3 && r.lucMs <= b.tDen + 2 * 60e3;
  const lech = trong ? Math.min(Math.abs(r.lucMs - b.t), Math.abs(r.lucMs - b.tDen), LECH_ANH) : Math.min(Math.abs(r.lucMs - b.t), Math.abs(r.lucMs - b.tDen)); let d = 0;
  if (maGD(b.noiDung).some((m) => bo(r.ocr).includes(m))) d += 100;
  d += 10 * chung(b.noiDung, r.ocr); if (lech <= LECH_ANH) d += 20 - lech / 60e3;
  if (d >= 100 || lech <= LECH_ANH || d >= 20) capAnh.push({ b, r, d, lech });
}
capAnh.sort((x, y) => y.d - x.d);
const anhCua = new Map();
for (const c of capAnh) if (!anhCua.has(c.b) && !daDung.has(c.r)) { anhCua.set(c.b, c); daDung.add(c.r); }
for (const b of bank) {
  const cands = capAnh.filter((c) => c.b === b);
  if (anhCua.has(b)) {
    const { r } = anhCua.get(b);
    const ghi = [];
    if (b.tien !== GIA) ghi.push(`Số tiền ${tien(b.tien)} khác giá khoá 24W, kiểm tra tên khoá.`);
    if (b.ghiChu) ghi.push(b.ghiChu); // ghi chú tay kèm giao dịch ngân hàng (vd lấy từ SMS / ảnh Thầy chụp)
    if (cands.length > 1 && cands[1].d >= cands[0].d - 5) ghi.push(`Cùng lúc có ${cands.length} khách gửi ảnh ${tien(b.tien)}: ${cands.map((c) => c.r.ten).join(", ")} — kiểm lại.`);
    // 30/11: GD chỉ biết khoảng giờ ⇒ ghi giờ theo ảnh CK (kẹp trong khoảng), không ghi đầu sớm (một ca 29/11 bị ghi 11:41 thay vì 12:49)
    const lucGhi = b.tDen > b.t ? vn(Math.min(Math.max(r.lucMs, b.t), b.tDen)) : b.luc;
    if (b.tDen > b.t) ghi.push(`Email ACB không ghi giờ, giờ thật trong khoảng ${b.luc.slice(11, 16)}–${vn(b.tDen).slice(11)}; ghi theo giờ ảnh CK.`);
    ra.push({ ten: r.ten, sdt: r.sdt, tien: b.tien, luc: lucGhi, do: false, vang: b.tien !== GIA, ghiChu: ghi.join(" "), kenh: r.kenh, nh: b.noiDung, hoiThoai: r.hoiThoai });
    continue;
  }
  // 1b) (24/11) khách chỉ nhắn "ck rồi", không ảnh: tín hiệu yếu ⇒ chỉ ghép khi CẢ 3 khớp: đúng số tiền, khách nhắn trong
  //     khoảng 20 phút trước → 60 phút sau giờ tiền về, VÀ tên khách có trong nội dung CK. Thiếu 1 ⇒ vẫn đỏ như cũ.
  const nhan = chiNhan.filter((r) => !daDung.has(r) && r.tien === b.tien && r.lucMs >= b.t - LECH_ANH && r.lucMs <= b.t + 60 * 60e3
    && chung(b.noiDung, `${r.ten} ${r.tenFB}`) >= 1).sort((x, y) => Math.abs(x.lucMs - b.t) - Math.abs(y.lucMs - b.t));
  if (nhan.length === 1) {
    const r = nhan[0]; daDung.add(r);
    ra.push({ ten: r.ten, sdt: r.sdt, tien: b.tien, luc: b.luc, do: false, vang: b.tien !== GIA, kenh: r.kenh, nh: b.noiDung, hoiThoai: r.hoiThoai,
      ghiChu: `Khách chỉ nhắn đã CK (không gửi ảnh); khớp số tiền, giờ và tên trên sao kê.${b.tien !== GIA ? ` Số tiền ${tien(b.tien)} khác giá khoá 24W, kiểm tra tên khoá.` : ""}` });
    continue;
  }
  // 1c) (25/11) nội dung CK có ĐỦ tên (≥2 chữ) của đúng 1 khách đã được gửi STK trong kỳ ⇒ ghép, tô vàng, ghi rõ để sales xác nhận.
  //     Vd 25/11: "<TÊN KHÁCH>- KHOA HOC 24 TUAN" ↔ khách cùng tên (STK gửi 15:04, tiền về 14:54) — trước đây để đỏ "chưa rõ của ai".
  const duTen = (r) => [r.ten, r.tenFB].some((n) => { const w = [...tu(n)]; return w.length >= 2 && w.every((x) => tu(b.noiDung).has(x)); });
  const theoTen = [...new Map([...ungVien, ...coAnh].filter((r) => !daDung.has(r) && duTen(r)
    && r.lucMs >= Q.tuMs - CUA_SO_UV && r.lucMs <= Q.denMs + CUA_SO_UV).map((r) => [r.hoiThoai, r])).values()];
  // 01/12 (khách online trùng một chữ tên với người nộp tiền sách offline có biên lai, cùng số tiền): có biên lai offline cùng số tiền, ±1 ngày,
  //     trùng ≥1 chữ tên ⇒ KHÔNG ghép theo tên khách online, để bước 1e xếp vào offline.
  const coBienLai = bienLaiOff.some((x) => !x.daDung && x.tong === b.tien && Math.abs(x.ngayMs - b.t) <= 36 * 3600e3 && chung(b.noiDung, x.ten) >= 1);
  if (theoTen.length === 1 && !coBienLai) {
    const r = theoTen[0]; daDung.add(r);
    ra.push({ ten: r.ten, sdt: r.sdt, tien: b.tien, luc: b.luc, do: false, vang: true, kenh: r.kenh, nh: b.noiDung, hoiThoai: r.hoiThoai, theoTen: true,
      ghiChu: `Ghép theo TÊN: nội dung CK có đủ tên khách ${r.ten} (${r.kenh}, được gửi STK ${r.luc}); khách không gửi ảnh CK khớp giờ — sales xác nhận giúp.${b.tien !== GIA ? ` Số tiền ${tien(b.tien)} khác giá khoá 24W.` : ""}` });
    continue;
  }
  conLai.push(b);
}
// 1d) (25/11) Page đã nhắn khách "thầy nhận được học phí rồi" trong 2 phút trước → 90 phút sau giờ tiền về ⇒ ghép, tô vàng.
//     Chỉ nhận khi 1 khoản ↔ đúng 1 khách và khách đó không ứng với khoản nào khác (staff hay xác nhận dồn nhiều khách 1 lúc).
const daXanh = new Set(ra.map((r) => r.hoiThoai).filter(Boolean));
const offline = [];
const theoHTx = new Map([...ungVien, ...coAnh].filter((r) => r.xacNhan?.length && !daXanh.has(r.hoiThoai) && !daDung.has(r)
  && !tkKhac(r) && !r.stkCaNhan).map((r) => [r.hoiThoai, r])); // khách CK vào TK khác (vd TK cá nhân) thì lời "đã nhận" không phải cho TK công ty
// 27/11: khách nhắn "đã ck" sát giờ tiền về (−5 → +30 phút) mà Page tới mấy tiếng sau mới báo "đã nhận" ⇒ cho cửa sổ xác nhận 6 giờ.
const ungXN = new Map(conLai.map((b) => [b, [...theoHTx.values()].filter((r) => (r.xacNhan.some((x) => x >= b.t - 2 * 60e3 && x <= b.t + 90 * 60e3)
    || (r.chiNhan && r.lucMs >= b.t - 5 * 60e3 && r.lucMs <= b.t + 30 * 60e3 && r.xacNhan.some((x) => x >= b.t && x <= b.t + 6 * 3600e3)))
  && (!r.tienAnh?.length || r.tienAnh.includes(b.tien)))]));
const soKhoan = new Map(); for (const ds of ungXN.values()) for (const r of ds) soKhoan.set(r, (soKhoan.get(r) || 0) + 1);
for (const b of conLai) {
  const ds = ungXN.get(b);
  if (ds.length === 1 && soKhoan.get(ds[0]) === 1) {
    const r = ds[0], x = r.xacNhan.find((x) => x >= b.t - 2 * 60e3) ?? r.xacNhan.at(-1); daDung.add(r);
    ra.push({ ten: r.ten, sdt: r.sdt, tien: b.tien, luc: b.luc, do: false, vang: true, kenh: r.kenh, nh: b.noiDung, hoiThoai: r.hoiThoai, theoXacNhan: true,
      ghiChu: `Ghép theo tin Page báo khách "đã nhận học phí" lúc ${vn(x).slice(11)} (tiền về ${b.luc.slice(11, 16)}); khách không gửi ảnh CK khớp — sales xác nhận giúp.${b.tien !== GIA ? ` Số tiền ${tien(b.tien)} khác giá khoá 24W.` : ""}` });
    continue;
  }
  // 1e) (26/11, Thầy dặn) khoản OFFLINE: bên offline gửi BIÊN LAI THU TIỀN vào group kế toán (doc-nhom.mjs ⇒ nhom-<ngay>.json).
  //     Tiền vào TK công ty nhưng không có trong Pancake ⇒ trước đây đỏ "chưa rõ". Khớp số tiền = tổng thu + ngày biên lai ±1 ngày;
  //     ưu tiên trùng ≥2 chữ trong tên khách. Không đưa vào danh sách xuất online (kế toán xuất theo biên lai offline).
  {
    const ds = bienLaiOff.filter((x) => !x.daDung && x.tong === b.tien && Math.abs(x.ngayMs - b.t) <= 36 * 3600e3)
      .map((x) => ({ x, d: chung(b.noiDung, x.ten) })).sort((p, q) => q.d - p.d);
    const chon = ds[0] && (ds[0].d >= 2 ? ds[0] : ds.length === 1 ? ds[0] : null);
    if (chon) {
      chon.x.daDung = true;
      offline.push({ ten: chon.x.ten, tien: b.tien, luc: b.luc, nh: b.noiDung, khoa: chon.x.khoa, bienLai: `${chon.x.guiLuc} (${chon.x.nguoiGui})`,
        chac: chon.d >= 2 ? "trùng tên + số tiền" : "chỉ trùng số tiền + ngày" });
      continue;
    }
  }
  // 2) không ghép được ⇒ tiền vào chưa rõ của ai. Gợi ý khách đã được gửi STK gần giờ đó (không kết luận).
  const goiY = [...ungVien, ...coAnh.filter((r) => !daDung.has(r))]
    .filter((r) => r.lucMs <= b.t + 30 * 60e3 && r.lucMs >= b.t - CUA_SO_UV)
    .map((r) => ({ r, d: 10 * chung(b.noiDung, `${r.ten} ${r.tenFB} ${r.ocr || ""}`) - Math.abs(b.t - r.lucMs) / 3600e3 }))
    .sort((a, b) => b.d - a.d).slice(0, 3);
  const tenNH = b.noiDung.replace(/^(IB|MB|FT\w*)\s+/i, "").split(/\s+(?:CHUYEN|CK|TT|THANH TOAN|NOP)\b/i)[0].slice(0, 40);
  ra.push({ ten: `(chưa rõ) ${tenNH}`, sdt: "", tien: b.tien, luc: b.luc, do: true, nh: b.noiDung, ...(b.tDen > b.t ? { khoang: `${b.luc.slice(11, 16)}–${vn(b.tDen).slice(11)}` } : {}),
    lyDo: "tiền đã về tài khoản nhưng em chưa xác định được là học viên nào, em kiểm tra xong sẽ báo lại chị ạ",
    ghiChu: `CẦN XEM: tiền về nhưng không khách nào gửi ảnh CK khớp số tiền/giờ.` + (goiY.length ? ` Khách được gửi STK gần giờ này: ${goiY.map(({ r }) => `${r.ten}${r.sdt ? " " + r.sdt : ""} (${r.kenh}, ${r.luc})`).join("; ")}.` : " Không có khách nào được gửi STK gần giờ này — có thể không phải học phí.") });
  if (ds.length) ra.at(-1).ghiChu += ` Page đã báo "nhận được học phí" cho: ${ds.map((r) => r.ten).join(", ")} — chưa rõ ai là khoản này.`;
}
// 3) (25/11, sửa sau giải trình của Cải) ảnh CK / tin "ck rồi" mà KHÔNG có tiền về ⇒ KHÔNG đưa vào báo cáo kế toán.
//    Kế toán chỉ xuất theo tiền đã về TK; 4/4 dòng loại này ngày 25/11 đều là "không có giao dịch" (CK nhầm TK khác, lệnh đang xử lý,
//    nhắn ý định "để chị nhờ em chuyển", câu hỏi "chuyển khoản xong khi nào học"). Đưa vào choSales để Thầy/sales hỏi khách.
//    Ngoại lệ: ảnh CK HỢP LỆ (đúng TK công ty + thành công) mà chuỗi số dư bị lệch (có thể thiếu email) ⇒ vẫn nhờ kế toán xem sao kê.
const sat = (t, moc) => t >= moc && t < moc + 60e3;
const choSales = [];
for (const r of coAnh) if (!daDung.has(r) && r.lucMs >= Q.tuMs - CUA_SO_UV && r.lucMs < Q.denMs + 60e3) {
  // Thầy chốt 25/11: chỉ xét CK vào TK công ty ⇒ ảnh không thấy người nhận Kim Lân Music mà không có tiền về thì bỏ hẳn, không báo ai.
  if (tkKhac(r)) continue;
  const satMoc = sat(r.lucMs, Q.tuMs) || sat(r.lucMs, Q.denMs), hopLe = !r.do;
  const vi = !hopLe ? `ảnh không hợp lệ (${(r.ghiChu || "").replace(/^CẦN XEM THỦ CÔNG: /, "")})`
    : satMoc ? `ảnh CK sát mốc 17:00 (${r.luc.slice(11, 16)}), chưa thấy tiền về trong kỳ — kỳ sau kiểm lại`
    : `ảnh CK đúng TK công ty nhưng KHÔNG thấy tiền về trong kỳ`;
  if (hopLe && luuY.length && r.lucMs >= Q.tuMs) ra.push({ ten: r.ten, sdt: r.sdt, tien: r.tien, luc: r.luc, do: true, kenh: r.kenh, hoiThoai: r.hoiThoai,
    lyDo: "học viên gửi ảnh chuyển khoản thành công vào tài khoản công ty nhưng email ngân hàng của em bị thiếu đoạn này, nhờ chị đối chiếu sao kê giúp em ạ",
    ghiChu: `CẦN XEM: ${vi}; chuỗi số dư lệch nên có thể thiếu email ACB.` });
  else choSales.push({ ten: r.ten, sdt: r.sdt, tien: r.tien, luc: r.luc, kenh: r.kenh, hoiThoai: r.hoiThoai, vi });
}
for (const r of chiNhan) if (!daDung.has(r))
  choSales.push({ ten: r.ten, sdt: r.sdt, tien: r.tien, luc: r.luc, kenh: r.kenh, hoiThoai: r.hoiThoai, vi: `chỉ nhắn chữ, không ảnh, không thấy tiền về: ${(r.ghiChu || "").match(/"[^"]*"/)?.[0] || ""}` });

// 26/11 (Thầy chốt sau vụ gửi trễ): kiểm tay thấy dòng xanh/vàng nghi ghép sai ⇒ KHÔNG giữ cả báo cáo, mà ghi vào
// nghi-ngo-<ngay>.json = [{"luc":"dd/mm/yyyy HH:MM:SS","tien":2250000,"lyDo":"..."}] ⇒ dòng đó thành đỏ "chưa rõ", báo cáo vẫn gửi đúng giờ.
const fNghi = fRa.replace(/([^/]+)-chot\.json$/, "nghi-ngo-$1.json");
if (fNghi !== fRa && existsSync(fNghi)) for (const n of JSON.parse(readFileSync(fNghi, "utf8"))) {
  const r = ra.find((r) => !r.do && r.tien === n.tien && String(r.luc).startsWith(String(n.luc).slice(0, 16)));
  if (!r) { console.log(`  NGHI NGỜ: không thấy dòng xanh ${n.luc} ${tien(n.tien)} đ (bỏ qua)`); continue; }
  const tenNH = (r.nh || "").replace(/^(IB|MB|FT\w*)\s+/i, "").split(/\s+(?:CHUYEN|CK|TT|THANH TOAN|NOP)\b/i)[0].slice(0, 40);
  Object.assign(r, { ten: `(chưa rõ) ${tenNH}`, do: true, vang: false, theoTen: false, theoXacNhan: false, sdt: "",
    lyDo: "tiền đã về tài khoản nhưng em chưa xác định được là học viên nào, em kiểm tra xong sẽ báo lại chị ạ",
    ghiChu: `KIỂM TAY: máy ghép cho ${r.ten} nhưng nghi sai — ${n.lyDo || ""}` });
  console.log(`  NGHI NGỜ ⇒ đỏ: ${r.luc} ${tien(r.tien)} đ (${n.lyDo || ""})`);
}
const xanh = ra.filter((r) => !r.do), tong = xanh.reduce((s, r) => s + r.tien, 0);
writeFileSync(fRa, JSON.stringify({ tu: Q.tu, den: Q.den, ngay: Q.ngay, dong: ra, luuY, choSales, offline, docNhom: !!NHOM }, null, 1));

// ---- tin nhắn Zalo cho kế toán (không ghi số TK để Zalo không tự chèn thẻ ngân hàng) ----
const [dTu, gTu] = Q.tu.split(" "), [dDen, gDen] = Q.den.split(" ");
const tin = [
  `@Ngoc Hong Dạ em chào chị Hồng ạ. Em gửi chị báo cáo xuất hoá đơn kỳ từ ${gTu} ngày ${dTu.slice(0, 5)} đến ${gDen} ngày ${dDen.slice(0, 5)} ạ.`,
  "",
  xanh.length ? `✅ Nhờ chị xuất hoá đơn giúp em ${xanh.length} giao dịch, tổng cộng ${tien(tong)} đ ạ.` : "✅ Kỳ này chưa có giao dịch nào cần xuất hoá đơn ạ.",
  ...(ra.some((r) => r.do) ? ["", "🔴 Có mấy giao dịch em nhờ chị xem giúp, chưa xuất vội ạ:", ...ra.filter((r) => r.do).map((r) => `- ${r.ten.replace(/^\(chưa rõ\) /, "Người chuyển ").slice(0, 60)} – ${tien(r.tien)} đ ${r.khoang ? `trong khoảng ${r.khoang} (ngân hàng không ghi giờ chính xác)` : `lúc ${r.luc.slice(11, 16)}`}: ${r.lyDo || "nhờ chị xem giúp em ạ"}`)] : []),
  ...(xanh.some((r) => r.vang && !r.theoTen && !r.theoXacNhan) ? ["", `🟡 Mấy giao dịch có số tiền khác học phí khoá thông thường, chị xuất giúp em nhưng lưu ý giúp em tên khoá ạ: ${xanh.filter((r) => r.vang && !r.theoTen && !r.theoXacNhan).map((r) => `${r.ten} ${tien(r.tien)} đ`).join("; ")}`] : []),
  ...(xanh.some((r) => r.theoXacNhan) ? ["", `🟡 Mấy giao dịch học viên không gửi ảnh nhưng bên em đã xác nhận với học viên là nhận được học phí, em đã tính vào danh sách xuất ạ: ${xanh.filter((r) => r.theoXacNhan).map((r) => `${r.ten} ${tien(r.tien)} đ lúc ${r.luc.slice(11, 16)}`).join("; ")}`] : []),
  ...(xanh.some((r) => r.theoTen) ? ["", `🟡 Mấy giao dịch em nhận ra học viên qua tên trong nội dung chuyển khoản (học viên không gửi ảnh), em đã tính vào danh sách xuất ạ: ${xanh.filter((r) => r.theoTen).map((r) => `${r.ten} ${tien(r.tien)} đ lúc ${r.luc.slice(11, 16)}`).join("; ")}`] : []),
  ...(luuY.length ? ["", "⚠️ Em thấy số dư tài khoản có chỗ chưa khớp, nhờ chị đối chiếu sao kê giúp em ạ:", ...luuY.map((x) => "- " + x)] : []),
  ...(offline.length ? ["", `ℹ️ Mấy khoản là học phí lớp offline, bên offline đã gửi biên lai trong group nên em không tính vào danh sách này ạ: ${offline.map((o) => `${o.ten} ${tien(o.tien)} đ lúc ${o.luc.slice(11, 16)}`).join("; ")}`] : []),
  "", "Chi tiết em để trong file đính kèm. Em cảm ơn chị nhiều ạ!",
].join("\n");
writeFileSync(fTin, tin);
for (const o of offline) console.log(`  OFFLINE: ${o.luc} ${tien(o.tien)} đ ⇒ ${o.ten} (${o.khoa}; biên lai gửi group ${o.bienLai}; ${o.chac})`);
console.log(`ĐỐI CHIẾU | ngân hàng: ${bank.length} | khớp: ${xanh.length} (${tien(tong)} đ) | đỏ: ${ra.filter((r) => r.do).length} | lưu ý: ${luuY.length} | cho sales hỏi khách (KHÔNG gửi kế toán): ${choSales.length}`);
for (const r of choSales) console.log(`  SALES: ${r.ten} (${r.kenh}) ${tien(r.tien)} đ ${r.luc} — ${r.vi}`);
