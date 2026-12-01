// Viết báo cáo đối chiếu (markdown) từ ket-qua.json. Có tên học viên ⇒ chỉ ghi vào data-private.
// Dùng: node scripts/bao-cao-doi-chieu.mjs <thư mục doi-chieu> <pancake.json> <ngày>
import { readFileSync, writeFileSync } from "node:fs";
const [, , DIR, fPk, NGAY] = process.argv;
const j = JSON.parse(readFileSync(`${DIR}/ket-qua.json`, "utf8"));
const pk = JSON.parse(readFileSync(fPk, "utf8"));
for (const c of pk.hoiThoai) c.msgs = c.msgs.filter((m) => !m.truoc);
const t = j.tomTat; const kq = j.ketQua;
const tk = Object.fromEntries(Object.entries(j.ghep).map(([g, v]) => [g, v.taiKhoan]));
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + "%" : "-");
const wu = (arr) => arr.reduce((s, k) => s + k.wu, 0);
const L = (p) => kq.filter((k) => k.loai.startsWith(p));
const A1 = L("A1"), A4 = L("A4"), A3 = L("A3"), A2 = L("A2"), B = L("B"), C = L("C"), D = L("D"), E = L("E");
const coTinTrongHT = (k) => pk.hoiThoai.find((h) => h.convId === k.tin.conv).msgs.some((m) => m.admin_name === tk[k.gv]);
const B_khongCo = B.filter((k) => !coTinTrongHT(k)), B_coTin = B.filter(coTinTrongHT);
const LICH = j.lich, VT = j.vaiTro || {};
const tenTK = (n) => String(n).replace("ngoài sổ: ", "");
const nhanNguoi = (n) => (String(n).startsWith("ngoài sổ") ? `${tenTK(n)} (${VT[tenTK(n)] || "chưa rõ vai trò"})` : n);
const lamThem = A1.filter((k) => k.lamThem);
const ngoaiGio = kq.filter((k) => k.tin && k.tin.trongGioDK === false && !k.lamThem);
const coTinDung = kq.filter((k) => k.tin && k.tin.trongGioDK !== undefined);
const tkVeGV = Object.fromEntries(Object.entries(j.ghep).map(([g, v]) => [v.taiKhoan, g]));
const tinTheoGio = {};
for (const c of pk.hoiThoai) for (const m of c.msgs) {
  const gv = tkVeGV[m.admin_name]; if (!gv) continue;
  const d = new Date(new Date(m.utc).getTime() + 7 * 3600e3); let h = d.getUTCHours();
  const [dd, mm] = NGAY.split("/").map(Number); const nay = d.getUTCDate() === dd && d.getUTCMonth() + 1 === mm;
  h = nay ? (h < 3 ? h - 24 : h) : h + 24;
  (tinTheoGio[gv] ??= {})[h] = (tinTheoGio[gv][h] || 0) + 1;
}
const gioTxt = (h) => (h >= 24 ? `${String(h - 24).padStart(2, "0")}h đêm sau` : h < 0 ? `${String(h + 24).padStart(2, "0")}h (khuya hôm trước)` : `${String(h).padStart(2, "0")}h`);
const khoang = (arr) => { const a = [...arr].sort((x, y) => x - y), r = []; for (const h of a) { const last = r[r.length - 1]; if (last && last[1] === h - 1) last[1] = h; else r.push([h, h]); } return r.map(([x, y]) => `${String(x % 24).padStart(2, "0")}–${String((y + 1) % 24).padStart(2, "0")}`).join(", ") || "không đăng ký"; };
const daDuyet = Object.values(j.ghep).some((v) => v.cach === "quản lý duyệt");
const gvSo = new Set(Object.keys(j.ghep)); const nGV = gvSo.size;
const nguoc = j.khongCo.filter((v) => gvSo.has(v.nguoi) && v.ca !== "Khuya hôm trước");
const nguocKhuyaTruoc = j.khongCo.filter((v) => gvSo.has(v.nguoi) && v.ca === "Khuya hôm trước");
const ngoaiSo = j.khongCo.filter((v) => String(v.nguoi).startsWith("ngoài sổ"));
const kr = pk.hoiThoai.flatMap((h) => h.msgs.filter((m) => m.vai === "gv" && !m.admin_name));
const krTuDong = kr.filter((m) => m.att.includes("ad_click") || m.att.includes("template")).length;
const dem = (arr, f) => Object.entries(arr.reduce((m, x) => (m[f(x)] = (m[f(x)] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
const bang = (rows) => rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
const ds = (arr) => arr.map((k) => `| ${k.stt} | ${k.gv} | ${k.ca} | ${k.hv} | ${k.nhom} | ${k.wu} | ${k.tin ? `${nhanNguoi(k.tin.nguoiGui)} · ${k.tin.caThat} · ${k.tin.tuLuc}${k.tin.trongGioDK === false && !k.lamThem ? " · ⚑ ngoài giờ ĐK" : ""}` : "-"} | ${k.cach || "-"} |`).join("\n");
const HDR = "| STT sổ cái | GV sổ cái | Ca sổ cái | Học viên | Nhóm | WU | Tin tìm thấy (người gửi · ca · lúc) | Cách khớp |\n|---|---|---|---|---|---|---|---|";

const md = `# Đối chiếu hồi cứu ngày ${NGAY} — Giai đoạn A (không dùng AI)

> Chỉ đọc Pancake (Page lớn). Không chấm chất lượng: cột QAQC của sổ cái giữ nguyên. Sổ cái KHÔNG được coi là chân lý tuyệt đối — mọi chỗ lệch đều ghi nguyên nhân để quản lý phân định.
> Tệp này có dữ liệu cá nhân học viên. Chỉ lưu trên máy, không chia sẻ.

## 1. Kết quả chính

| Chỉ số | Giá trị |
|---|---|
| Hội thoại quét (cập nhật từ ${pk.tu}) | ${t.hoiThoaiQuet} |
| Hội thoại có tin trong ngày làm việc | ${t.hoiThoaiCoTin} |
| Tin của phía trang trong ngày | ${t.tinCuaTrang} (có mã nhân viên: ${pct(t.tinCoUid, t.tinCuaTrang)}; không rõ người gửi: ${t.tinKhongDanhTinh} = ${pct(t.tinKhongDanhTinh, t.tinCuaTrang)}, trong đó ${krTuDong} là tin tự động quảng cáo/mẫu) |
| Tác vụ trong sổ cái | ${t.soCai} (${t.wuSoCai} WU) |
| **A1. Tìm thấy, đúng GV, đúng ca** | **${A1.length} = ${pct(A1.length, t.soCai)}** (${wu(A1).toFixed(2)} WU = ${pct(wu(A1), t.wuSoCai)} WU) |
| ↳ trong đó làm thêm sau 0 giờ nối ca Tối (không đăng ký Khuya, DL-024) | ${lamThem.length} việc |
| A4. Check trình độ: không thấy tin của GV, nhưng có **Ghi chú Pancake do chính GV sổ cái viết** trong ngày vận hành | ${A4.length} (${wu(A4).toFixed(2)} WU) |
| A3. Check trình độ: không thấy tin của GV, nhưng GV sổ cái **là người phụ trách check trong ca đó** theo lịch | ${A3.length} (${wu(A3).toFixed(2)} WU) — bằng chứng phân công, chưa phải bằng chứng làm việc; cần đọc Ghi chú Pancake |
| A2. Tìm thấy, đúng GV, lệch ca | ${A2.length} (${wu(A2).toFixed(2)} WU) |
| **Đúng người (A1 + A2 + A4)** | **${A1.length + A2.length + A4.length} = ${pct(A1.length + A2.length + A4.length, t.soCai)}** (${pct(wu(A1) + wu(A2) + wu(A4), t.wuSoCai)} WU) |
| Đúng người hoặc có bằng chứng phân công (A1 + A2 + A4 + A3) | ${A1.length + A2.length + A4.length + A3.length} = ${pct(A1.length + A2.length + A4.length + A3.length, t.soCai)} (${pct(wu(A1) + wu(A2) + wu(A4) + wu(A3), t.wuSoCai)} WU) |
| B. Tin khớp câu trích thuộc người khác | ${B.length} (${wu(B).toFixed(2)} WU) — trong đó GV sổ cái **không có tin nào** trong hội thoại đó cả ngày: ${B_khongCo.length} (${wu(B_khongCo).toFixed(2)} WU) |
| C. Tin khớp nhưng không rõ người gửi | ${C.length} |
| D. Có hội thoại nhưng không khớp được / mơ hồ | ${D.length} |
| E. Không thấy hội thoại của học viên | ${E.length} |

## 2. Ghép tên GV ↔ tài khoản Pancake ${daDuyet ? "(QUẢN LÝ ĐÃ DUYỆT)" : "(ĐỀ XUẤT — CẦN QUẢN LÝ DUYỆT)"}

${bang([["GV sổ cái", "Tài khoản Pancake", "Căn cứ"], ["---", "---", "---"], ...Object.entries(j.ghep).map(([g, v]) => [g, v.taiKhoan || "(chưa ghép)", v.cach === "bằng chứng" ? `${v.soDongBangChung}/${v.tongDongKhop} dòng khớp chắc${v.trungTen ? "" : " — **tên khác, cần xác nhận**"}` : v.cach === "quản lý duyệt" ? `quản lý duyệt${v.khongCoTrongSoCai ? " — **không có dòng nào trong sổ cái ngày này**" : ""}${v.tuSuy && v.tuSuy !== v.taiKhoan ? ` — **bằng chứng hôm nay chỉ ra ${v.tuSuy}**` : ""}` : v.cach || "-"])])}

## 2b. Lịch đăng ký ca ${NGAY}

${LICH ? `Nguồn: ${LICH.nguon}` : ""}

${LICH ? bang([["GV", "Giờ đăng ký", "Giờ thực có tin nhắn (số tin)"], ["---", "---", "---"], ...Object.keys(j.ghep).map((g) => [g, khoang(LICH.gio[g] || []), Object.entries(tinTheoGio[g] || {}).sort((a, b) => a[0] - b[0]).map(([h, n]) => `${gioTxt(+h)}: ${n}`).join(" · ")])]) + `\n\nGV phụ trách Check trình độ theo giờ: ${Object.entries(LICH.check).map(([h, g]) => `${h}h ${g}`).join(" · ")}` : "_Chưa có lịch._"}

## 3. Theo GV × ca

${bang([["GV · ca", "Sổ cái (việc / WU)", "A1 đúng GV+ca (việc / WU)", "A2 lệch ca", "B người khác", "C không rõ", "D", "E"], ["---", "---", "---", "---", "---", "---", "---", "---"],
  ...Object.entries(j.theoGVCa).map(([k, o]) => [k, `${o.soCai} / ${o.wuSoCai.toFixed(2)}`, `${o.A1} / ${o.wuA1.toFixed(2)}`, o.A2, o.B, o.C, o.D, o.E])])}

## 4. Nguyên nhân các chỗ lệch (để quản lý phân định)

- **Làm thêm sau 0 giờ (${lamThem.length} việc, đã tính đúng ca Tối theo DL-024):** ${dem(lamThem, (k) => k.gv).map(([k, n]) => `${k} ${n}`).join(", ")}.
- **Việc của đúng GV nhưng tin nằm ngoài giờ đăng ký** (không tính làm thêm sau 0 giờ): ${ngoaiGio.length}/${coTinDung.length} việc. ${dem(ngoaiGio, (k) => `${k.gv} lúc ${gioTxt(k.tin.gio)} (đăng ký ${khoang(LICH.gio[k.gv] || [])})`).map(([k, n]) => `${k}: ${n}`).join("; ")}. Theo DL-026: **vẫn tính, gắn cờ "ngoài giờ đăng ký"** để quản lý xem (có thể GV đổi giờ mà không sửa lịch, hoặc lịch chép từ ảnh bị sai). Danh sách ở mục 8.

- **Lệch ca còn lại (A2, ${A2.length} việc):** ${A2.map((k) => `${k.gv}: sổ cái ${k.ca} → tin lúc ${k.tin.tuLuc} (ca ${k.tin.caThat}) — ${k.ghiChuCa || ""}`).join("; ")}.
- **Người khác gửi (B, ${B.length} việc)** — theo người gửi: ${dem(B, (k) => (String(k.tin.nguoiGui).startsWith("ngoài sổ") ? VT[tenTK(k.tin.nguoiGui)] || "chưa rõ vai trò" : "GV khác")).map(([k, n]) => `${k} ${n}`).join(", ")}. Chi tiết: ${B_coTin.length} việc GV sổ cái có tin trong cùng hội thoại (thường là câu mẫu Râu ria giống nhau giữa các GV ⇒ code chưa phân định được cụm nào) và ${B_khongCo.length} việc GV sổ cái **không gửi tin nào** trong hội thoại đó cả ngày (${dem(B_khongCo, (k) => k.nhom).map(([k, n]) => `${k} ${n}`).join(", ")}). Với **Check trình độ**, phần việc của GV nằm ở **Ghi chú (Note) + bàn giao Sales**, không phải tin nhắn ⇒ bộ thu cần đọc thêm Ghi chú Pancake.
- **Mơ hồ / không khớp (D, ${D.length}):** câu trích quá chung hoặc khớp nhiều hội thoại.
- **Không thấy hội thoại (E, ${E.length}):** ${dem(E, (k) => k.nhom).map(([k, n]) => `${k} ${n}`).join(", ")}. Có thể do Page nhỏ (chưa có token), tên học viên đã đổi, hoặc việc ở ngoài tin nhắn.

## 5. Chiều ngược: hoạt động của ${nGV} GV mà sổ cái không ghi

- ${nguoc.length} cụm hoạt động (hội thoại × GV × ca) của ${nGV} GV trong ngày làm việc không có dòng sổ cái nào; ${nguoc.filter((v) => v.coClipHV).length} cụm có clip học viên trong hội thoại. Số tin mỗi cụm: ${dem(nguoc, (v) => (v.soTin >= 3 ? "≥3 tin" : v.soTin + " tin")).map(([k, n]) => `${k}: ${n}`).join(", ")}.
- Trong giờ GV đăng ký: ${nguoc.filter((v) => v.trongGioDK).length}; ngoài giờ đăng ký: ${nguoc.filter((v) => v.trongGioDK === false).length}.
- Theo GV × ca: ${dem(nguoc, (v) => `${v.nguoi} ${v.ca}`).map(([k, n]) => `${k} ${n}`).join("; ")}.
- Không tính ${nguocKhuyaTruoc.length} cụm "Khuya hôm trước" (00–03 giờ ngày ${NGAY}, thuộc sổ cái ngày hôm trước).
- Đây là **ứng viên** cho: việc chưa report, việc không đủ điều kiện WU (vd tự sửa sai, nhắc lịch), hoặc phần nối của một tác vụ đã ghi. Cần quản lý xem mẫu.

## 5b. Số phiên Sửa bài: code đếm ↔ số dòng Sửa bài trong sổ cái (theo hội thoại)

${(() => { const sb = t.sbDemPhien; return `- ${sb.hoiThoai} hội thoại có dòng Sửa bài tìm thấy. Khớp số phiên: **${sb.khop} = ${pct(sb.khop, sb.hoiThoai)}**; code đếm ít hơn sổ cái: ${sb.codeItHon}; code đếm nhiều hơn: ${sb.codeNhieuHon}.
- Code tách phiên: một lượt học viên gửi clip rồi thầy trả lời = 1 phiên; chỉ đếm phiên có tin thầy trong ngày vận hành.${t.luiGio ? ` Có ${t.luiGio} giờ tin trước làm bối cảnh.` : " **Chưa có tin hôm trước** ⇒ phiên mà clip gửi từ hôm trước sẽ bị đếm thiếu."}
- Lệch số phiên **chưa chắc là sổ cái sai**: luật SB-01..05 (gộp/tách phiên) chưa được mã hoá đầy đủ trong code.`; })()}

## 6. Tài khoản gửi tin không thuộc ${nGV} GV

${dem(ngoaiSo, (v) => tenTK(v.nguoi)).map(([k, n]) => `- ${k} — **${VT[k] || "chưa rõ vai trò"}**: ${n} cụm`).join("\n")}

Các tài khoản này không phải GV sửa bài ⇒ việc của họ không tính WU cho GV.

## 7. Giới hạn của lần đo này

- Chỉ Page lớn (Page nhỏ chưa có token).
${t.ghiChuTrongNgay === undefined ? "- Chưa đọc **Ghi chú (Note)** của Pancake — cần cho Check trình độ.\n" : `- Ghi chú Pancake: đã đọc (${t.ghiChuTrongNgay} ghi chú tạo trong ngày vận hành); hiện chỉ dùng cho Check trình độ.\n`}${t.luiGio ? `- Ranh giới phiên Sửa bài: đã thu thêm ${t.luiGio} giờ trước làm bối cảnh.\n` : "- Chưa đo đúng **ranh giới phiên Sửa bài**: thiếu tin trước 00:00 ⇒ thu thêm 1 ngày trước.\n"}${daDuyet ? "" : "- Bảng ghép tên GV là đề xuất của code, chưa được quản lý duyệt.\n"}- Chưa phân loại tác vụ bằng AI (Giai đoạn B) và không chấm chất lượng.

## 8. Danh sách chi tiết các dòng lệch

### B. Người khác gửi — GV sổ cái không có tin nào trong hội thoại
${HDR}
${ds(B_khongCo)}

### B. Người khác gửi — GV sổ cái có tin trong hội thoại (chưa phân định được cụm)
${HDR}
${ds(B_coTin)}

### Cờ "ngoài giờ đăng ký" (vẫn tính, DL-026)
${HDR}
${ds(ngoaiGio)}

### Check trình độ — toàn bộ (tin · Ghi chú · phân công)
| STT sổ cái | GV sổ cái | Ca | Học viên | Loại | Ghi chú trong ngày (người · lúc) |
|---|---|---|---|---|---|
${kq.filter((k) => /check/i.test(k.nhom)).map((k) => `| ${k.stt} | ${k.gv} | ${k.ca} | ${k.hv} | ${k.loai.split(" ·")[0]} | ${(k.ghiChuTrongNgay || []).map((n) => `${nhanNguoi(n.nguoi)} · ${n.luc}`).join("; ") || "không có"} |`).join("\n")}

### A3. Check trình độ — GV sổ cái là người phụ trách check trong ca
${HDR}
${ds(A3)}

### A2. Đúng GV, lệch ca
${HDR}
${ds(A2)}

### C, D, E
${HDR}
${ds([...C, ...D, ...E])}
`;
writeFileSync(`${DIR}/BAO_CAO_DOI_CHIEU_${NGAY.replace(/\//g, "-")}.md`, md);
console.log(JSON.stringify({ A1: A1.length, A1wu: +wu(A1).toFixed(2), A2: A2.length, A2wu: +wu(A2).toFixed(2), dungNguoi: A1.length + A2.length, B: B.length, B_khongCo: B_khongCo.length, B_khongCoWu: +wu(B_khongCo).toFixed(2), C: C.length, D: D.length, E: E.length, nguoc: nguoc.length, nguocCoClip: nguoc.filter((v) => v.coClipHV).length, krTuDong, kr: kr.length }));
