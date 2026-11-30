/* Trang web của Sổ hồ sơ học viên: đăng nhập mã 6 số, rồi mở bản web (Giai đoạn 1: chỉ xem). */
var VAI = {'CSKH': 'cskh', 'GV': 'gv', 'Quản lý': 'ql'};
var SAI_TOI_DA = 5, KHOA_PHUT = 15;

function doGet() {
  return HtmlService.createHtmlOutputFromFile('dang-nhap')
    .setTitle('Hồ sơ học viên')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Kiểm tra mã 6 số. Sai 5 lần thì khoá 15 phút (theo từng tài khoản Google, và cả hệ thống nếu bị dò ồ ạt). */
function dangNhap(ma) {
  var c = CacheService.getScriptCache(), key = Session.getTemporaryActiveUserKey() || 'an-danh';
  var kSai = 'sai:' + key, kTong = 'sai:tat-ca';
  var sai = +(c.get(kSai) || 0), tong = +(c.get(kTong) || 0);
  if (sai >= SAI_TOI_DA || tong >= 50) return {ok: false, loi: 'Nhập sai nhiều lần. Đợi ' + KHOA_PHUT + ' phút rồi thử lại.'};
  ma = String(ma || '').replace(/\D/g, '');
  var nguoi = null;
  if (ma.length === 6) {
    var h = bam(ma), v = layTab(so(), TAB.nd).getDataRange().getValues();
    for (var i = 1; i < v.length; i++) if (v[i][2] && v[i][2] === h && VAI[String(v[i][1]).trim()]) { nguoi = {ten: String(v[i][0]).trim(), vai: VAI[String(v[i][1]).trim()]}; break; }
  }
  if (!nguoi) {
    c.put(kSai, String(sai + 1), KHOA_PHUT * 60);
    c.put(kTong, String(tong + 1), KHOA_PHUT * 60);
    ghiNhatKy('?', 'Đăng nhập sai mã');
    return {ok: false, loi: sai + 1 >= SAI_TOI_DA ? 'Sai 5 lần. Đợi ' + KHOA_PHUT + ' phút rồi thử lại.' : 'Mã không đúng.'};
  }
  c.remove(kSai);
  var tk = Utilities.getUuid();
  c.put('tk:' + tk, JSON.stringify(nguoi), 6 * 3600);
  ghiNhatKy(nguoi.ten, 'Đăng nhập');
  return {ok: true, token: tk, ten: nguoi.ten};
}

/** Trả về cả trang web đã chèn dữ liệu, để trình duyệt mở. */
function layTrang(tk) {
  var s = CacheService.getScriptCache().get('tk:' + tk);
  if (!s) return {ok: false, loi: 'Phiên đăng nhập đã hết. Nhập lại mã.'};
  var nguoi = JSON.parse(s), data = docDuLieu();
  data.vai = nguoi.vai;
  data.ten = nguoi.ten;
  var js = JSON.stringify(data).replace(/<\//g, '<\\/');
  var html = HtmlService.createHtmlOutputFromFile('trang').getContent();
  var moc = '<script>\n/* ===== Ngày ===== */';
  if (html.indexOf(moc) < 0) throw new Error('Không tìm thấy chỗ chèn dữ liệu trong trang');
  return {ok: true, html: html.replace(moc, '<script>window.DU_LIEU_THAT=' + js + ';</script>\n' + moc)};
}

/** Đọc Sổ thành dữ liệu cho bản web (cùng dạng nap-ho-so-that.py tạo ra). */
function docDuLieu() {
  var lock = LockService.getScriptLock();
  lock.waitLock(60000);  // đợi nếu máy đang chép đêm
  try {
    var ss = so();
    TZ_DOC = ss.getSpreadsheetTimeZone();
    var doc = function (ten) { var v = layTab(ss, ten).getDataRange().getValues(); return v.slice(1); };
    var ve = function (v) { return v === '' ? null : v === '-' ? -1 : laNgay(v) ? soNgay(v) : v; };
    var hs = doc(TAB.hs).map(function (x) {
      return x.map(function (v, j) { return NGAY_HS.indexOf(j) >= 0 ? ve(v) : j === 8 ? (v === '' ? 0 : v) : j === 11 ? v : String(v); });
    });
    var bl = doc(TAB.bl).map(function (x) { return [String(x[0]), String(x[1]), +x[2], soNgay(x[3]), soNgay(x[4])]; });
    var cn = doc(TAB.cn).map(function (x) { return [String(x[0]), String(x[1]), String(x[2]), +x[3], String(x[4])]; });
    var sdtS = {};
    doc(TAB.sdt).forEach(function (x) { if (x[0] && x[1]) sdtS[String(x[0])] = String(x[1]).split(/,\s*/); });
    var tt = {};
    doc(TAB.tt).forEach(function (x) { tt[x[0]] = x[1]; });
    var dc = layTab(ss, TAB.dc), nDc = dc.getLastRow(), dcCuoi = nDc > 1 ? dc.getRange(nDc, 1, 1, 7).getValues()[0] : null;
    TZ_DOC = TZ;
    return {
      ngay: soNgay(new Date()),
      hv: bangRaHoSo(hs, bl, cn),
      maMax: soMa(tt['Mã khoá lớn nhất đã dùng']),
      sdtS: sdtS,
      chiXem: 1,
      chepLuc: tt['Lần chép cuối'] ? Utilities.formatDate(tt['Lần chép cuối'], TZ, 'HH:mm dd/MM/yyyy') : '',
      doiChieu: dcCuoi ? 'Đối chiếu lần chép gần nhất: hết hạn khớp ' + dcCuoi[3] + ', trạng thái khớp ' + dcCuoi[4] +
        (dcCuoi[6] ? ', lệch ' + dcCuoi[6] + ' ca (xem tab Đối chiếu trong Sổ).' : ', không lệch.') : ''
    };
  } finally {
    lock.releaseLock();
  }
}
