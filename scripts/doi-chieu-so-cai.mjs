// Đối chiếu hồi cứu (Giai đoạn A, KHÔNG dùng AI): sổ cái audit một ngày ↔ tin nhắn thật trên Pancake.
// Đo lớp 1 (thu nạp chứng cứ: tìm thấy, đúng GV, đúng ca) + một phần lớp 2 (đếm phiên Sửa bài bằng code).
// KHÔNG đụng QAQC: cột "QAQC nguồn" của sổ cái giữ nguyên. Sổ cái KHÔNG mặc định là chân lý: mọi lệch đều phân nguyên nhân.
// Dùng: node scripts/doi-chieu-so-cai.mjs <so-cai.json> <pancake.json> <ngày dd/mm/yyyy> <thư mục ra> [ghep-gv-da-duyet.json] [lich-ca.json] [vai-tro-tai-khoan.json]
// Có file ghép đã duyệt ⇒ dùng đúng bảng đó; bằng chứng tự suy chỉ để đối chiếu, lệch thì cảnh báo.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tachPhien } from "../server/prompts.mjs";

const [, , fSoCai, fPancake, NGAY, RA, fGhep, fLich, fVaiTro] = process.argv;
const doc = (f) => (f && existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null);
const LICH = doc(fLich), VAI_TRO = doc(fVaiTro)?.vaiTro ?? {};
const DUYET = fGhep && existsSync(fGhep) ? JSON.parse(readFileSync(fGhep, "utf8")).ghep : null;
const soCai = JSON.parse(readFileSync(fSoCai, "utf8")).dong;
const pk = JSON.parse(readFileSync(fPancake, "utf8"));
// Tin "truoc" (giờ lùi) chỉ là bối cảnh cho ranh giới phiên Sửa bài; mọi đối chiếu việc chỉ dùng tin trong khung.
for (const c of pk.hoiThoai) { c.msgsDu = c.msgs; c.msgs = c.msgs.filter((m) => !m.truoc); c.ghiChu ??= []; }
const coGhiChu = pk.hoiThoai.some((c) => c.ghiChu.length) || "luiGio" in pk;

// ---------- chuẩn hoá ----------
const boDau = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
const nTen = (s) => boDau(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const tu = (s) => boDau(s).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
// Bỏ các dòng/đoạn ghi chú trong ngoặc vuông của sổ cái ("[CHUYỂN CHỮ TỰ ĐỘNG…]", "[Chưa trích toàn bộ nguyên văn…]")
const lamSachTrich = (s) => String(s || "").replace(/\[[^\]]*\]/g, " ").trim();

// ---------- ca làm việc (đặc tả sheet đăng ký ca) ----------
const [dd, mm, yyyy] = NGAY.split("/").map(Number);
function ca(isoUtc) {
  const d = new Date(new Date(isoUtc).getTime() + 7 * 3600e3);
  const h = d.getUTCHours(), laNgayNay = d.getUTCDate() === dd && d.getUTCMonth() + 1 === mm;
  if (laNgayNay && h >= 8 && h < 12) return "Sáng";
  if (laNgayNay && h >= 12 && h < 16) return "Trưa";
  if (laNgayNay && h >= 16 && h < 20) return "Chiều";
  if (laNgayNay && h >= 20) return "Tối";
  if (!laNgayNay && h < 3) return "Khuya";
  if (laNgayNay && h < 3) return "Khuya hôm trước";
  return "Ngoài ca";
}
// Giờ vận hành: 0–23 trong ngày; 24–26 = 00–02 giờ đêm sau (ca Khuya của ngày này); âm = khuya hôm trước
function gioVH(isoUtc) {
  const d = new Date(new Date(isoUtc).getTime() + 7 * 3600e3);
  const h = d.getUTCHours(), laNgayNay = d.getUTCDate() === dd && d.getUTCMonth() + 1 === mm;
  return laNgayNay ? (h < 3 ? h - 24 : h) : h + 24;
}
const gioVN = (iso) => { const d = new Date(new Date(iso).getTime() + 7 * 3600e3); return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };

// ---------- cụm hoạt động: (hội thoại, tài khoản gửi, ca) ----------
const KR = "(không rõ người gửi)";
const cum = new Map();
for (const c of pk.hoiThoai) for (const m of c.msgs) {
  if (m.vai !== "gv") continue;
  const tk = m.admin_name || KR, k = `${c.convId}|${tk}|${ca(m.utc)}`;
  const v = cum.get(k) ?? { key: k, c, tk, ca: ca(m.utc), msgs: [], tuSet: new Set() };
  v.msgs.push(m); for (const w of tu(m.text)) v.tuSet.add(w); cum.set(k, v);
}
const cumTheoConv = new Map();
for (const v of cum.values()) { if (!cumTheoConv.has(v.c.convId)) cumTheoConv.set(v.c.convId, []); cumTheoConv.get(v.c.convId).push(v); }

// ---------- tìm hội thoại theo tên học viên ----------
const theoTen = new Map();
for (const c of pk.hoiThoai) { const k = nTen(c.ten); if (!theoTen.has(k)) theoTen.set(k, []); theoTen.get(k).push(c); }
function timHoiThoai(tenHV) {
  const k = nTen(tenHV); if (!k) return [];
  if (theoTen.has(k)) return theoTen.get(k);
  return pk.hoiThoai.filter((c) => { const t = nTen(c.ten); return t && t.length >= 4 && k.length >= 4 && (t.includes(k) || k.includes(t)); });
}
// điểm khớp lời GV: tỉ lệ từ của câu trích (tối đa 30 từ đầu) có mặt trong cụm
function diem(trichTu, v) { if (trichTu.length < 3) return 0; let n = 0; for (const w of trichTu) if (v.tuSet.has(w)) n++; return n / trichTu.length; }
const NGUONG = 0.6;

// ---------- lượt 1: khớp bằng lời GV để ĐỀ XUẤT bảng ghép tên (bằng chứng: cùng học viên + cùng câu) ----------
const gvSoCai = [...new Set(soCai.map((r) => r["Giáo viên"]))];
const dongInfo = soCai.map((r) => {
  const trich = lamSachTrich(r["Lời GV (trích nguồn)"]);
  return { r, trichTu: tu(trich).slice(0, 30), coTrich: tu(trich).length >= 3, ungVien: timHoiThoai(r["Học viên"]) };
});
const bangChung = {}; // tên sổ cái -> {tài khoản: số dòng khớp}
for (const d of dongInfo) {
  if (!d.coTrich) continue;
  const best = d.ungVien.flatMap((c) => cumTheoConv.get(c.convId) || []).map((v) => [v, diem(d.trichTu, v)]).sort((a, b) => b[1] - a[1])[0];
  if (best && best[1] >= 0.75) { const g = d.r["Giáo viên"]; (bangChung[g] ??= {})[best[0].tk] = (bangChung[g]?.[best[0].tk] || 0) + 1; }
}
// Ghép: tài khoản chiếm ≥ 70% số dòng khớp chắc của GV đó, và có ≥ 3 dòng. Còn lại: chưa ghép được.
const ghep = {}; const tkVeGV = new Map();
for (const g of gvSoCai) {
  const bc = Object.entries(bangChung[g] || {}).filter(([tk]) => tk !== KR).sort((a, b) => b[1] - a[1]);
  const tongBC = bc.reduce((s, [, n]) => s + n, 0);
  const trungHet = [...new Set([...cum.values()].map((v) => v.tk))].filter((tk) => tk !== KR && nTen(tk) === nTen(g));
  if (bc.length && bc[0][1] >= 3 && bc[0][1] / tongBC >= 0.7) { ghep[g] = { taiKhoan: bc[0][0], cach: "bằng chứng", soDongBangChung: bc[0][1], tongDongKhop: tongBC, trungTen: nTen(bc[0][0]).includes(nTen(g)) }; tkVeGV.set(bc[0][0], g); }
  else if (trungHet.length === 1) { ghep[g] = { taiKhoan: trungHet[0], cach: "tên trùng khớp hoàn toàn (bằng chứng câu trích yếu)", bangChung: Object.fromEntries(bc) }; tkVeGV.set(trungHet[0], g); }
  else ghep[g] = { taiKhoan: null, bangChung: Object.fromEntries(bc) };
}
if (DUYET) {
  for (const g of gvSoCai) {
    const tu = ghep[g]?.taiKhoan, tk = DUYET[g] ?? null;
    if (tu && tk && tu !== tk) console.warn(`CẢNH BÁO: ${g} — bảng đã duyệt ghép ${tk}, bằng chứng hôm nay chỉ ra ${tu}`);
    ghep[g] = { ...ghep[g], taiKhoan: tk, cach: tk ? "quản lý duyệt" : "chưa có trong bảng duyệt", tuSuy: tu ?? null };
  }
  // GV đã duyệt nhưng không có dòng nào trong sổ cái ngày này: vẫn nhận diện là GV (để chiều ngược bắt được việc chưa report).
  for (const [g, tk] of Object.entries(DUYET)) if (!ghep[g]) ghep[g] = { taiKhoan: tk, cach: "quản lý duyệt", khongCoTrongSoCai: true };
  tkVeGV.clear(); for (const [g, v] of Object.entries(ghep)) if (v.taiKhoan) tkVeGV.set(v.taiKhoan, g);
}
const gvCua = (tk) => (tk === KR ? KR : tkVeGV.get(tk) ?? `ngoài sổ: ${tk}`);

// ---------- lượt 2: đối chiếu từng dòng sổ cái ----------
const ketQua = []; const daPhu = new Set();
for (const d of dongInfo) {
  const r = d.r, gvSC = r["Giáo viên"], caSC = r["Ca"];
  const cums = d.ungVien.flatMap((c) => cumTheoConv.get(c.convId) || []);
  let chon = null, cach = "";
  if (d.coTrich) {
    // Trong hội thoại của HV: mọi cụm khớp câu trích (≥ ngưỡng) đều là bằng chứng; nếu cụm của chính GV sổ cái khớp thì chọn cụm đó.
    let ds = cums.map((v) => [v, diem(d.trichTu, v)]).filter(([, s]) => s >= NGUONG);
    cach = "tên HV + lời GV";
    if (!ds.length && d.trichTu.length >= 10) {
      // Khớp toàn cục chỉ khi câu trích dài và trùng rất cao; nhiều cụm cùng khớp (câu mẫu) ⇒ mơ hồ, không chọn.
      const all = [...cum.values()].map((v) => [v, diem(d.trichTu, v)]).filter(([, s]) => s >= 0.85);
      if (all.length === 1 || (all.length > 1 && all.every(([v]) => v.c.convId === all[0][0].c.convId))) { ds = all; cach = "lời GV (tên HV không khớp)"; }
      else if (all.length > 1) cach = "MƠ HỒ: câu trích khớp nhiều hội thoại";
    }
    ds.sort((a, b) => (gvCua(b[0].tk) === gvSC) - (gvCua(a[0].tk) === gvSC) || (b[0].ca === caSC) - (a[0].ca === caSC) || b[1] - a[1]);
    if (ds.length) chon = ds[0][0];
  }
  if (!chon) {
    const ds = cums.filter((v) => gvCua(v.tk) === gvSC && v.ca === caSC);
    if (ds.length) { chon = ds[0]; cach = d.coTrich ? "tên HV + GV + ca (lời GV không khớp đủ)" : "tên HV + GV + ca (sổ cái không có câu trích)"; }
  }
  if (!chon) {
    // Không có tin mang tên GV, nhưng có tin KHÔNG RÕ NGƯỜI GỬI (thường là trả lời từ Meta/Messenger, không qua Pancake) đúng hội thoại, đúng ca.
    const ds = cums.filter((v) => v.tk === KR && v.ca === caSC && v.msgs.some((m) => !m.att.includes("ad_click") && !m.att.includes("template")));
    if (ds.length) { chon = ds[0]; cach = "tên HV + ca, tin không rõ người gửi (có thể trả lời từ Meta)"; }
  }
  let loai;
  if (!chon) {
    if (cach.startsWith("MƠ HỒ")) loai = "D. MƠ HỒ: CÂU TRÍCH KHỚP NHIỀU NƠI";
    else if (!d.ungVien.length) loai = "E. KHÔNG THẤY HỘI THOẠI CỦA HV";
    else if (!cums.length) loai = "D. CÓ HỘI THOẠI, KHÔNG CÓ TIN CỦA TRANG TRONG NGÀY";
    else loai = "D. CÓ HỘI THOẠI, KHÔNG KHỚP ĐƯỢC TIN";
  } else {
    const gv = gvCua(chon.tk);
    if (gv === KR) loai = "C. THẤY · KHÔNG RÕ NGƯỜI GỬI";
    else if (gv !== gvSC) loai = "B. THẤY · LỆCH NGƯỜI GỬI";
    else if (chon.ca !== caSC) loai = "A2. THẤY · ĐÚNG GV, LỆCH CA";
    else loai = "A1. THẤY · ĐÚNG GV, ĐÚNG CA";
    daPhu.add(chon.key);
  }
  ketQua.push({ stt: r["STT"], gv: gvSC, ca: caSC, hv: r["Học viên"], nhom: r["Nhóm tác vụ"], wu: Number(r["WU"]) || 0, qaqc: r["QAQC nguồn"], loai, cach: chon ? cach : "", cumKey: chon?.key ?? null,
    tin: chon ? { conv: chon.c.convId, tuLuc: gioVN(chon.msgs[0].utc), caThat: chon.ca, gio: gioVH(chon.msgs[0].utc), nguoiGui: gvCua(chon.tk), soTin: chon.msgs.length } : null });
}
// Khớp toàn cục (tên HV không khớp) mà một hội thoại bị nhiều HV khác tên cùng nhận ⇒ câu mẫu (vd tin bàn giao của Sales) ⇒ mơ hồ.
{
  const nhom = new Map();
  for (const k of ketQua) if (k.tin && k.cach.startsWith("lời GV (tên HV không khớp)")) { if (!nhom.has(k.tin.conv)) nhom.set(k.tin.conv, []); nhom.get(k.tin.conv).push(k); }
  for (const ks of nhom.values()) if (new Set(ks.map((k) => nTen(k.hv))).size > 1) for (const k of ks) {
    k.loai = "D. MƠ HỒ: NHIỀU HV KHÁC TÊN CÙNG KHỚP 1 HỘI THOẠI"; k.cach = `câu trích chung (${ks.length} HV khác tên cùng khớp 1 hội thoại)`; k.tinBoQua = k.tin; k.tin = null; daPhu.delete(k.cumKey);
  }
}
// Dòng đúng tên HV + đúng GV + đúng ca cũng tính là phủ cụm đó (một cụm có thể gồm nhiều tác vụ: SB + Râu ria…)
for (const d of dongInfo) for (const c of d.ungVien) for (const v of cumTheoConv.get(c.convId) || []) if (gvCua(v.tk) === d.r["Giáo viên"] && v.ca === d.r["Ca"]) daPhu.add(v.key);

// ---------- lịch đăng ký ca (DL-024) + GV phụ trách Check trình độ theo giờ ----------
if (LICH) for (const k of ketQua) {
  if (!k.tin) continue;
  const dk = LICH.gio[k.gv] || [];
  if (k.tin.nguoiGui === k.gv) k.tin.trongGioDK = dk.includes(k.tin.gio);
  if (k.loai.startsWith("A2") && k.ca === "Tối" && k.tin.caThat === "Khuya" && !dk.some((h) => h >= 24)) {
    k.loai = "A1. THẤY · ĐÚNG GV, ĐÚNG CA"; k.lamThem = true;
    k.cach += " · làm thêm sau 0 giờ nối ca Tối (GV không đăng ký Khuya, DL-024)";
  } else if (k.loai.startsWith("A2")) k.ghiChuCa = dk.includes(k.tin.gio) ? `tin nằm trong giờ GV đăng ký (ca ${k.tin.caThat}) ⇒ sổ cái có thể ghi nhầm ca` : "tin nằm ngoài giờ GV đăng ký";
  if (k.loai.startsWith("B") && /check/i.test(k.nhom)) {
    // Tin tìm thấy là tin Sales bàn giao, giờ của nó không trùng giờ GV check ⇒ so theo cả ca sổ cái.
    const GIO_CA = { Sáng: [8, 9, 10, 11], Trưa: [12, 13, 14, 15], Chiều: [16, 17, 18, 19], Tối: [20, 21, 22, 23] };
    k.gioPhuTrachCheck = (GIO_CA[k.ca] || []).filter((h) => LICH.check[String(h)] === k.gv);
    if (k.gioPhuTrachCheck.length) k.loai = "A3. CHECK · GV SỔ CÁI LÀ NGƯỜI PHỤ TRÁCH CHECK TRONG CA ĐÓ (chưa đọc Note)";
  }
}

// ---------- Ghi chú Pancake: bằng chứng cho Check trình độ ----------
const uidTen = new Map();
for (const c of pk.hoiThoai) for (const m of c.msgsDu) if (m.uid && m.admin_name) uidTen.set(m.uid, m.admin_name);
const tkGhiChu = (n) => uidTen.get(n.uid) ?? n.nguoiViet ?? KR;
const NGAY_DAU = Date.UTC(yyyy, mm - 1, dd, 3 - 7), NGAY_CUOI = NGAY_DAU + 24 * 3600e3; // 03:00 → 03:00 hôm sau, giờ VN
const trongNgayVH = (iso) => { const t = new Date(iso).getTime(); return t >= NGAY_DAU && t < NGAY_CUOI; };
if (coGhiChu) ketQua.forEach((k, i) => {
  if (!/check/i.test(k.nhom)) return;
  // Chỉ xét hội thoại đã xác định: hội thoại của tin tìm thấy; nếu chưa có thì chỉ khi tên HV ra đúng 1 hội thoại (tên trùng ⇒ dễ lấy nhầm ghi chú của người khác).
  const uv = dongInfo[i].ungVien;
  const convs = new Set(k.tin ? [k.tin.conv] : uv.length === 1 ? [uv[0].convId] : []);
  k.phamViGhiChu = k.tin ? "hội thoại của tin tìm thấy" : uv.length === 1 ? "hội thoại duy nhất theo tên HV" : uv.length ? `tên HV khớp ${uv.length} hội thoại ⇒ không xét` : "không thấy hội thoại";
  const notes = pk.hoiThoai.filter((c) => convs.has(c.convId)).flatMap((c) => c.ghiChu.map((n) => ({ ...n, conv: c.convId })))
    .filter((n) => !n.xoa && (trongNgayVH(n.tao) || (n.sua && trongNgayVH(n.sua))));
  k.ghiChuTrongNgay = notes.map((n) => ({ nguoi: gvCua(tkGhiChu(n)), luc: gioVN(n.tao), ca: ca(n.tao), daSua: n.soLanSua }));
  const cuaGV = k.ghiChuTrongNgay.filter((n) => n.nguoi === k.gv);
  if (cuaGV.length && !k.loai.startsWith("A1") && !k.loai.startsWith("A2")) {
    k.loai = "A4. CHECK · CÓ GHI CHÚ CỦA ĐÚNG GV TRONG NGÀY"; k.cach = `ghi chú lúc ${cuaGV.map((n) => `${n.luc} (ca ${n.ca})`).join(", ")}`;
  }
});

// ---------- chiều ngược: cụm hoạt động không có dòng sổ cái nào ----------
const khongCo = [...cum.values()].filter((v) => !daPhu.has(v.key)).map((v) => ({ conv: v.c.convId, nguoi: gvCua(v.tk), ca: v.ca, soTin: v.msgs.length,
  coClipHV: v.c.msgs.some((m) => m.vai === "hv" && m.clip), tuLuc: gioVN(v.msgs[0].utc), gio: gioVH(v.msgs[0].utc) }));
if (LICH) for (const v of khongCo) if (LICH.gio[v.nguoi]) v.trongGioDK = LICH.gio[v.nguoi].includes(v.gio);
const gvTrongSo = new Set(gvSoCai);

// ---------- lớp 2 một phần: số phiên Sửa bài (code đếm) ↔ số dòng SB sổ cái, theo hội thoại ----------
const sbSoCai = new Map();
for (const k of ketQua) if (k.nhom === "Sửa bài" && k.tin) sbSoCai.set(k.tin.conv, (sbSoCai.get(k.tin.conv) || 0) + 1);
const sb = { hoiThoai: sbSoCai.size, khop: 0, codeItHon: 0, codeNhieuHon: 0 }; const sbLechDs = [];
for (const [conv, n] of sbSoCai) {
  const c = pk.hoiThoai.find((h) => h.convId === conv);
  // Đủ bối cảnh (cả tin giờ lùi), chỉ đếm phiên có tin thầy trong ngày vận hành (bỏ khuya hôm trước).
  const ds = c.msgsDu.map((m) => ({ vai: m.vai, text: m.text, clip: m.clip, t: gioVN(m.utc) + "/" + yyyy, trongNgay: !m.truoc && ca(m.utc) !== "Khuya hôm trước" }));
  const nCode = tachPhien(ds).filter((ph) => ph.gv.some((x) => ds[x].trongNgay)).length;
  if (nCode === n) sb.khop++; else { nCode < n ? sb.codeItHon++ : sb.codeNhieuHon++; sbLechDs.push({ conv, soCai: n, code: nCode }); }
}

// ---------- tổng hợp ----------
const dem = (arr, f) => arr.reduce((m, x) => (m[f(x)] = (m[f(x)] || 0) + 1, m), {});
const tinTrang = pk.hoiThoai.flatMap((c) => c.msgs.filter((m) => m.vai === "gv"));
const theoGVCa = {};
for (const k of ketQua) {
  const o = (theoGVCa[`${k.gv} · ${k.ca}`] ??= { soCai: 0, wuSoCai: 0, A1: 0, wuA1: 0, A2: 0, A3: 0, A4: 0, B: 0, C: 0, D: 0, E: 0 });
  o.soCai++; o.wuSoCai += k.wu; const l = k.loai.split(".")[0]; o[l]++; if (l === "A1") o.wuA1 += k.wu;
}
const tomTat = {
  ngay: NGAY, page: pk.page, hoiThoaiQuet: pk.soHoiThoaiQuet, hoiThoaiCoTin: pk.hoiThoai.filter((c) => c.msgs.length).length, luiGio: pk.luiGio ?? 0, ghiChuTrongNgay: pk.hoiThoai.reduce((s, c) => s + c.ghiChu.filter((n) => trongNgayVH(n.tao)).length, 0),
  tinCuaTrang: tinTrang.length, tinKhongDanhTinh: tinTrang.filter((m) => !m.admin_name).length, tinCoUid: tinTrang.filter((m) => m.uid).length,
  soCai: ketQua.length, wuSoCai: +ketQua.reduce((s, k) => s + k.wu, 0).toFixed(2),
  phanLoai: dem(ketQua, (k) => k.loai), cachKhop: dem(ketQua.filter((k) => k.tin), (k) => k.cach),
  sbDemPhien: sb,
  cumKhongCoTrongSoCai: { tong: khongCo.length, cuaGVTrongSo: khongCo.filter((v) => gvTrongSo.has(v.nguoi)).length, theoNguoi: dem(khongCo, (v) => v.nguoi) },
};
writeFileSync(`${RA}/ket-qua.json`, JSON.stringify({ tomTat, lich: LICH, vaiTro: VAI_TRO, ghep, bangChung, theoGVCa, ketQua, khongCo, sbLechDs }, null, 1));
console.log(JSON.stringify(tomTat, null, 1));
console.log(DUYET ? "GHÉP TÊN (theo bảng quản lý đã duyệt):" : "GHÉP TÊN (đề xuất, CHƯA DUYỆT):"); for (const [g, v] of Object.entries(ghep)) console.log(`  ${g} → ${v.taiKhoan ? (v.cach === "bằng chứng" ? `${v.taiKhoan} (${v.soDongBangChung}/${v.tongDongKhop} dòng khớp chắc${v.trungTen ? ", trùng tên" : ", KHÁC TÊN"})` : `${v.taiKhoan} (${v.cach})`) : `CHƯA GHÉP ĐƯỢC ${JSON.stringify(v.bangChung)}`}`);
console.log("THEO GV × CA:"); for (const [k, o] of Object.entries(theoGVCa)) console.log(`  ${k}: sổ cái ${o.soCai} (${o.wuSoCai.toFixed(2)} WU) · A1 đúng GV+ca ${o.A1} (${o.wuA1.toFixed(2)} WU) · A2 lệch ca ${o.A2} · B lệch người ${o.B} · C không rõ ${o.C} · D ${o.D} · E ${o.E}`);
