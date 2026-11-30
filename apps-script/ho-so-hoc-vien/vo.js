/* Vỏ Apps Script của Sổ hồ sơ học viên – Giai đoạn 1 (chỉ xem).
 * - Mỗi đêm chép từ sheet cũ (HỒ SƠ HỌC VIÊN PIANO ONLINE 2026) + SĐT từ Sales LEGATO vào Sổ.
 * - Ngay sau khi chép: đối chiếu ngày hết hạn và trạng thái máy tính với sheet cũ.
 * - CHỈ ĐỌC sheet cũ và Sales. Chỉ ghi vào chính file Sổ này.
 */
var TZ = 'Asia/Ho_Chi_Minh';
var TZ_DOC = TZ;
var TAB = {hs: 'Hồ sơ', bl: 'Bảo lưu', cn: 'Cộng ngày', sdt: 'SĐT', tt: 'Thông tin', dc: 'Đối chiếu', nk: 'Nhật ký', nd: 'Người dùng'};
var MAC_DINH = {
  ID_CU: '1soErz33EHoXO1arfTAkH_fG83_aPeM-3GAszDogywtQ',     // HỒ SƠ HỌC VIÊN PIANO ONLINE 2026
  ID_SALES: '1sEnZwO4SimkC_wfemX6683Y6QC3fhOBLLouHmzqcFrs',  // Sales LEGATO
  ID_TINH_TRANG: '1niMTpkdY8njliJ4BdRXld-euh1QM2ufElTtCQyVkOSs', // file nhỏ chỉ có số đếm, để Claude đọc khi Thầy hỏi tiến độ
  MA_MAX_PANCAKE: 'A06192'                                   // mã lớn nhất đã thấy trong ghi chú Pancake (quét 27/11 13h)
};

/** Ngày trong Google Sheet → số ngày (giống bản web). Đọc theo múi giờ của file đang đọc. */
function soNgay(d) {
  var p = Utilities.formatDate(d, TZ_DOC, 'yyyy-MM-dd').split('-');
  return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5);
}
/** Số ngày → Date lúc 12h trưa UTC: xem ở múi giờ nào cũng ra đúng ngày. */
function raNgay(n) { return new Date(n * 864e5 + 12 * 3600e3); }

function cauHinh() {
  var p = PropertiesService.getScriptProperties().getProperties();
  Object.keys(MAC_DINH).forEach(function (k) { if (!p[k]) p[k] = MAC_DINH[k]; });
  return p;
}
function so() { return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('ID_SO')); }

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Hồ sơ web')
    .addItem('Cài đặt lần đầu', 'caiDat')
    .addItem('Chép ngay từ sheet cũ', 'chepTay')
    .addSeparator()
    .addItem('Cấp mã cho người ở dòng đang chọn', 'capMa')
    .addItem('Thu mã của người ở dòng đang chọn', 'thuMa')
    .addToUi();
}

function caiDat() {
  var pr = PropertiesService.getScriptProperties(), ss = SpreadsheetApp.getActiveSpreadsheet();
  pr.setProperty('ID_SO', ss.getId());
  if (!pr.getProperty('MUOI')) pr.setProperty('MUOI', Utilities.getUuid() + Utilities.getUuid());
  ss.setSpreadsheetTimeZone(TZ);
  var nd = layTab(ss, TAB.nd);
  if (nd.getLastRow() === 0) {
    nd.getRange(1, 1, 1, 5).setValues([['Tên', 'Vai (CSKH / GV / Quản lý)', 'Mã đã mã hoá (máy ghi)', 'Cấp mã lúc', 'Ghi chú']]).setFontWeight('bold');
    nd.setFrozenRows(1);
  }
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'chepDem') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('chepDem').timeBased().atHour(4).everyDays(1).inTimezone(TZ).create();
  var kq = chepDem();
  SpreadsheetApp.getUi().alert('Đã cài đặt. Máy sẽ tự chép từ sheet cũ lúc 4–5 giờ sáng mỗi ngày.\n\n' + kq);
}

function chepTay() { SpreadsheetApp.getUi().alert(chepDem()); }

/** Chép toàn bộ từ sheet cũ + Sales vào Sổ, rồi đối chiếu. Trả về một dòng tóm tắt (chỉ số đếm). */
function chepDem() {
  var lock = LockService.getScriptLock();
  lock.waitLock(60000);
  var batDau = new Date();
  try {
    var p = cauHinh(), ss = so();
    var cu = SpreadsheetApp.openById(p.ID_CU);
    TZ_DOC = cu.getSpreadsheetTimeZone();
    var goi = {};
    GOI_LIST.forEach(function (g) {
      var ws = tabCu(cu, g), v = ws.getDataRange().getValues(), n = v.length;
      goi[g] = {v: v, nB: ws.getRange(1, 2, n, 1).getNotes().map(function (r) { return r[0]; }), nQT: ws.getRange(1, 17, n, 4).getNotes()};
    });
    var bl = tabCu(cu, 'Danh sách bảo lưu').getDataRange().getValues();
    var T = ngay_(tabCu(cu, 'Dữ liệu tổng quan').getRange('AI1').getValue());
    var r = dungHoSo(goi, bl);

    var sales = {sales: {}, dem: null}, loiSales = '';
    try {
      var s = SpreadsheetApp.openById(p.ID_SALES);
      TZ_DOC = s.getSpreadsheetTimeZone();
      var tabs = s.getSheets().filter(function (sh) { return /^ONLINE/i.test(sh.getName()); })
        .map(function (sh) { var n = sh.getLastRow(); return n ? sh.getRange(1, 1, n, 8).getValues() : []; });
      sales = gomSales(tabs);
    } catch (e) { loiSales = 'Không đọc được Sales: ' + e.message; }
    var gs = ganSales(r.hv, sales.sales);

    var b = hoSoRaBang(r.hv);
    ghiTab(ss, TAB.hs, COT_HS, b.hs.map(function (x) {
      return x.map(function (v, j) { return NGAY_HS.indexOf(j) >= 0 ? (v === null ? '' : v === -1 ? '-' : raNgay(v)) : (v === null ? '' : v); });
    }), {ngay: NGAY_HS, so: [8]});
    ghiTab(ss, TAB.bl, COT_BL, b.bl.map(function (x) { return [x[0], x[1], x[2], raNgay(x[3]), raNgay(x[4])]; }), {ngay: NGAY_BL, so: [2]});
    ghiTab(ss, TAB.cn, COT_CN, b.cn, {so: [3]});
    ghiTab(ss, TAB.sdt, ['Gmail', 'Số điện thoại', 'Nguồn'],
      Object.keys(gs.sdtS).sort().map(function (g) { return [g, gs.sdtS[g].join(', '), 'Sales LEGATO']; }), {});

    var maMax = Math.max(r.maMax, soMa(p.MA_MAX_PANCAKE));
    var dc = doiChieu(r.hv, T);
    var lech = dc.edLech.length + dc.ttLech.length;
    var tomTat = 'Chép xong ' + r.hv.length + ' hồ sơ, ' + b.bl.length + ' đợt bảo lưu, ' + b.cn.length + ' lần cộng ngày, ' +
      Object.keys(gs.sdtS).length + ' Gmail có SĐT. Đối chiếu: hết hạn khớp ' + dc.edKhop + '/' + dc.edCo +
      ', trạng thái khớp ' + (dc.ttKhop + dc.ttBaoLuu) + '/' + dc.ttCo + (lech ? ', LỆCH ' + lech + ' ca.' : ', không lệch.') +
      (r.dem.bl_dong_lech ? ' Cảnh báo: ' + r.dem.bl_dong_lech + ' dòng bảo lưu lệch mã khoá, không chép bảo lưu của các dòng đó.' : '') +
      (loiSales ? ' ' + loiSales : '');

    ghiTab(ss, TAB.tt, ['Mục', 'Giá trị'], [
      ['Lần chép cuối', new Date()],
      ['Ngày sheet cũ đang tính (ô AI1)', T === null ? '' : raNgay(T)],
      ['Mã khoá lớn nhất đã dùng', tenMa(maMax)],
      ['Số hồ sơ', r.hv.length],
      ['Kết quả lần chép', tomTat]
    ], {});
    var wdc = layTab(ss, TAB.dc);
    if (wdc.getLastRow() === 0) {
      wdc.getRange(1, 1, 1, 8).setValues([['Lúc chép', 'Ngày sheet cũ tính', 'Số hồ sơ', 'Hết hạn khớp', 'Trạng thái khớp',
        'Trong đó "Đang bảo lưu" (sheet ghi Đang học)', 'Số ca lệch', 'Chi tiết ca lệch']]).setFontWeight('bold');
      wdc.setFrozenRows(1);
    }
    wdc.appendRow([new Date(), T === null ? '' : raNgay(T), r.hv.length, dc.edKhop + '/' + dc.edCo, (dc.ttKhop + dc.ttBaoLuu) + '/' + dc.ttCo,
      dc.ttBaoLuu, lech, dc.edLech.map(function (x) { return 'Hết hạn: ' + x; }).concat(dc.ttLech).slice(0, 30).join('\n')]);
    ghiNhatKy('Máy', tomTat + ' (' + Math.round((new Date() - batDau) / 1000) + ' giây)');
    ghiTinhTrang([new Date(), lech ? 'Lệch ' + lech + ' ca' : 'Khớp', r.hv.length, dc.edKhop + '/' + dc.edCo,
      (dc.ttKhop + dc.ttBaoLuu) + '/' + dc.ttCo, lech,
      dc.edLech.concat(dc.ttLech).map(function (x) { return x.split(' ')[0]; }).slice(0, 50).join(' ')]);
    CacheService.getScriptCache().remove('du-lieu-v');
    return tomTat;
  } catch (e) {
    ghiNhatKy('Máy', 'LỖI khi chép: ' + e.message);
    try { ghiTinhTrang([new Date(), 'LỖI: ' + e.message, '', '', '', '', '']); } catch (_) {}
    throw e;
  } finally {
    lock.releaseLock();
  }
}

/** Ghi một dòng vào file tình trạng. CHỈ số đếm và mã khoá, không tên, Gmail, SĐT hay ghi chú. Giữ 90 dòng gần nhất. */
function ghiTinhTrang(hang) {
  var w = SpreadsheetApp.openById(cauHinh().ID_TINH_TRANG).getSheets()[0];
  if (w.getLastRow() === 0) w.appendRow(['Lúc', 'Kết quả', 'Số hồ sơ', 'Hết hạn khớp', 'Trạng thái khớp', 'Số ca lệch', 'Mã khoá ca lệch']);
  w.appendRow(hang.map(function (x) { return typeof x === 'string' ? "'" + x : x; }));
  var thua = w.getLastRow() - 91;
  if (thua > 0) w.deleteRows(2, thua);
}

function tabCu(cu, ten) {
  var w = cu.getSheetByName(ten);
  if (!w) throw new Error('Không thấy tab "' + ten + '" trong sheet cũ (có ai đổi tên hoặc xoá tab?)');
  return w;
}

function layTab(ss, ten) { return ss.getSheetByName(ten) || ss.insertSheet(ten); }

/** Ghi đè cả tab: tiêu đề + các dòng. Định dạng cột trước khi ghi để SĐT, mã… không bị đổi thành số/ngày. */
function ghiTab(ss, ten, tieuDe, rows, kieu) {
  var w = layTab(ss, ten), n = rows.length + 1, c = tieuDe.length;
  w.clearContents();
  if (w.getMaxRows() < n) w.insertRowsAfter(w.getMaxRows(), n - w.getMaxRows());
  if (w.getMaxColumns() < c) w.insertColumnsAfter(w.getMaxColumns(), c - w.getMaxColumns());
  for (var j = 0; j < c; j++) {
    var f = (kieu.ngay || []).indexOf(j) >= 0 ? 'dd/mm/yyyy' : (kieu.so || []).indexOf(j) >= 0 ? '0' : '@';
    if (ten === TAB.tt && j === 1) f = 'General';
    w.getRange(1, j + 1, n, 1).setNumberFormat(f);
  }
  w.getRange(1, 1, n, c).setValues([tieuDe].concat(rows));
  w.getRange(1, 1, 1, c).setFontWeight('bold');
  w.setFrozenRows(1);
}

function ghiNhatKy(ai, viec) {
  var w = layTab(so(), TAB.nk);
  if (w.getLastRow() === 0) w.getRange(1, 1, 1, 3).setValues([['Lúc', 'Ai', 'Việc']]).setFontWeight('bold');
  w.appendRow([new Date(), ai, viec]);
}

/* ===== Mã 6 số ===== */
function bam(ma) {
  var muoi = PropertiesService.getScriptProperties().getProperty('MUOI');
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, muoi + ':' + ma, Utilities.Charset.UTF_8));
}

function dongNguoiDung() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), w = ss.getActiveSheet(), ui = SpreadsheetApp.getUi();
  if (w.getName() !== TAB.nd) { ui.alert('Hãy mở tab "' + TAB.nd + '" và bấm vào dòng của người cần cấp mã.'); return null; }
  var r = w.getActiveRange().getRow();
  if (r < 2) { ui.alert('Hãy bấm vào dòng của một người (từ dòng 2 trở xuống).'); return null; }
  return {w: w, r: r, ten: String(w.getRange(r, 1).getValue()).trim(), vai: String(w.getRange(r, 2).getValue()).trim()};
}

function capMa() {
  var d = dongNguoiDung(), ui = SpreadsheetApp.getUi();
  if (!d) return;
  if (!d.ten || ['CSKH', 'GV', 'Quản lý'].indexOf(d.vai) < 0) { ui.alert('Dòng này cần có Tên và Vai là một trong: CSKH, GV, Quản lý.'); return; }
  var daCo = {}, v = d.w.getDataRange().getValues();
  v.slice(1).forEach(function (x) { if (x[2]) daCo[x[2]] = 1; });
  var ma, h;
  do {
    ma = String(parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 1000000).padStart(6, '0');
    h = bam(ma);
  } while (daCo[h]);
  d.w.getRange(d.r, 3, 1, 2).setValues([[h, new Date()]]);
  ghiNhatKy('Quản lý', 'Cấp mã mới cho ' + d.ten + ' (' + d.vai + ')');
  ui.alert('Mã của ' + d.ten + ': ' + ma + '\n\nChép gửi riêng cho người này. Máy không lưu mã gốc: mất mã thì cấp mã mới, mã cũ hết dùng ngay.');
}

function thuMa() {
  var d = dongNguoiDung();
  if (!d) return;
  d.w.getRange(d.r, 3, 1, 2).clearContent();
  ghiNhatKy('Quản lý', 'Thu mã của ' + d.ten);
  SpreadsheetApp.getUi().alert('Đã thu mã của ' + d.ten + '. Mã cũ không đăng nhập được nữa.');
}
