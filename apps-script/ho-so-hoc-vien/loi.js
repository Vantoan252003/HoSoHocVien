/* Lõi tính toán của Sổ hồ sơ học viên.
 * Chạy được cả trên Apps Script lẫn Node (để thử trên máy), nên ở đây KHÔNG gọi SpreadsheetApp.
 * Ngày được đổi thành "số ngày" (UTC, giống bản web) qua hàm soNgay(Date), do phần vỏ cung cấp.
 * Cách tính giữ y như demo/nap-ho-so-that.py và demo/gom-sdt-sales.py.
 */
var CHU = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
var MA_RE = /^[A-Z]\d{5}$/;
var GOI_LIST = ['20W', '12W', '8W'];
var GOI = {'20W': {ngay: 140, fp: 28, bl: true}, '12W': {ngay: 84, fp: 14, bl: false}, '8W': {ngay: 56, fp: 0, bl: false}};
var DOT_BL = [['I', 'J'], ['R', 'S'], ['AA', 'AB'], ['AJ', 'AK'], ['AS', 'AT'], ['BB', 'BC'], ['BK', 'BL'], ['BT', 'BU'], ['CC', 'CD']];
var COT_THEM = [['Q', 'Nghỉ lễ'], ['R', 'Bảo trì'], ['S', 'Đền bù'], ['T', 'Tặng thêm']];

function soMa(m) { return CHU.indexOf(m[0]) * 100000 + Number(m.slice(1)); }
function tenMa(n) { return CHU[Math.floor(n / 100000)] + String(n % 100000).padStart(5, '0'); }
/** Chữ cột → số thứ tự từ 0 (A=0, Q=16, CL=89). */
function cot(c) { var n = 0; for (var i = 0; i < c.length; i++) n = n * 26 + c.charCodeAt(i) - 64; return n - 1; }
function chu_(v) { return typeof v === 'string' ? v.trim() : ''; }
function so_(v) {
  if (typeof v === 'number') return Math.trunc(v);
  if (typeof v === 'string' && /^-?\d+$/.test(v.trim())) return parseInt(v.trim(), 10);
  return 0;
}
function laNgay(v) { return !!v && typeof v === "object" && typeof v.getTime === "function"; }
function ngay_(v) { return laNgay(v) ? soNgay(v) : null; }
function o_(hang, c) { return hang ? hang[cot(c)] : undefined; }

/**
 * Đọc 3 tab gói + tab bảo lưu của sheet cũ thành danh sách hồ sơ (cùng dạng bản web đang nạp).
 * goi[g] = {v: giá trị cả tab (dòng 1 ở chỉ số 0), nB: ghi chú cột B, nQT: ghi chú cột Q..T (4 cột)}
 * bl = giá trị cả tab "Danh sách bảo lưu".
 */
function dungHoSo(goi, bl) {
  var out = [], dem = {bo_qua_dong_trong: 0, bl_dot: 0, bl_dong_lech: 0}, maSheet = [];
  GOI_LIST.forEach(function (g) {
    var v = goi[g].v, nB = goi[g].nB || [], nQT = goi[g].nQT || [];
    for (var i = 3; i < v.length; i++) {
      var h = v[i];
      var G = chu_(o_(h, 'G'));
      if (MA_RE.test(G)) maSheet.push(soMa(G));
      if (['B', 'D', 'J'].every(function (c) { var x = o_(h, c); return x === null || x === undefined || x === ''; })) {
        dem.bo_qua_dong_trong++;
        continue;
      }
      var them = [];
      COT_THEM.forEach(function (p, k) {
        var n = so_(o_(h, p[0]));
        if (n) {
          var gc = ((nQT[i] || [])[k] || '').trim().split('\n')[0].slice(0, 40);
          them.push([p[1], n, gc || p[1]]);
        }
      });
      var dot = [], blgc = '';
      if (g === '20W') {
        var b = bl[i];
        if (chu_(o_(b, 'C')) !== G) dem.bl_dong_lech++;
        else {
          DOT_BL.forEach(function (p) {
            var s = ngay_(o_(b, p[0])), e = ngay_(o_(b, p[1]));
            if (s !== null && e !== null) dot.push([s, e]);
          });
          dem.bl_dot += dot.length;
          blgc = chu_(o_(b, 'CL'));
        }
      }
      var aq = o_(h, 'AQ'), ar = o_(h, 'AR'), gcB = (nB[i] || '').trim().replace(/\n/g, ' ').slice(0, 200);
      out.push([
        G, chu_(o_(h, 'B')) || chu_(o_(h, 'C')), chu_(o_(h, 'D')), g,
        chu_(o_(h, 'H')), chu_(o_(h, 'E')), ngay_(o_(h, 'J')), ngay_(o_(h, 'K')),
        so_(o_(h, 'P')), them, dot,
        chu_(aq) === '-' ? -1 : ngay_(aq), chu_(ar) === '-' ? -1 : ngay_(ar),
        chu_(o_(h, 'AT')) || null, chu_(o_(h, 'AL')), blgc,
        ngay_(o_(h, 'M')), chu_(o_(h, 'A')),
        chu_(o_(h, 'C')), chu_(o_(h, 'I')), gcB
      ]);
    }
  });
  return {hv: out, dem: dem, maMax: maSheet.length ? Math.max.apply(null, maSheet) : -1};
}

/* ===== Hồ sơ ⇄ bảng trong Sổ (mỗi loại một tab, mỗi việc một dòng) ===== */
var COT_HS = ['Mã khoá', 'Gói', 'Tên FB', 'Gmail', 'Khoá học', 'Loại', 'Ngày đăng ký', 'Ngày bắt đầu', 'Ngày free',
  'Nhắc lần 1', 'Nhắc lần 2', 'Gia hạn', 'Ghi chú', 'Ghi chú bảo lưu', 'Hết hạn (sheet cũ tính)', 'Trạng thái (sheet cũ)',
  'Họ & tên', 'Lộ trình', 'Ghi chú ô tên FB'];
var NGAY_HS = [6, 7, 9, 10, 14];          // cột là ngày trong tab Hồ sơ
var COT_BL = ['Mã khoá', 'Gói', 'Đợt', 'Từ ngày', 'Đến ngày'];
var NGAY_BL = [3, 4];
var COT_CN = ['Mã khoá', 'Gói', 'Loại', 'Số ngày', 'Lý do'];

function hoSoRaBang(hv) {
  var hs = [], bl = [], cn = [];
  hv.forEach(function (r) {
    hs.push([r[0], r[3], r[1], r[2], r[4], r[5], r[6], r[7], r[8], r[11], r[12], r[13], r[14], r[15], r[16], r[17], r[18], r[19], r[20]]);
    r[10].forEach(function (d, i) { bl.push([r[0], r[3], i + 1, d[0], d[1]]); });
    r[9].forEach(function (t) { cn.push([r[0], r[3], t[0], t[1], t[2]]); });
  });
  return {hs: hs, bl: bl, cn: cn};
}

function bangRaHoSo(hs, bl, cn) {
  var theo = {};
  var hv = hs.map(function (x) {
    var r = [x[0], x[2], x[3], x[1], x[4], x[5], x[6], x[7], x[8], [], [], x[9], x[10], x[11] === '' ? null : x[11],
      x[12], x[13], x[14], x[15], x[16], x[17], x[18]];
    theo[x[0] + '|' + x[1]] = r;
    return r;
  });
  bl.slice().sort(function (a, b) { return a[2] - b[2]; }).forEach(function (x) {
    var r = theo[x[0] + '|' + x[1]]; if (r) r[10].push([x[3], x[4]]);
  });
  cn.forEach(function (x) { var r = theo[x[0] + '|' + x[1]]; if (r) r[9].push([x[2], x[3], x[4]]); });
  return hv;
}

/* ===== SĐT từ sheet Sales LEGATO (các tab ONLINE: cột A ngày, F SĐT, H Gmail, dữ liệu từ dòng 3) ===== */
function tachSdt(v) {
  if (v === null || v === undefined || v === '') return {ds: [], hong: 0};
  var s = typeof v === 'number' ? String(Math.trunc(v)) : String(v), ds = [], hong = 0;
  s.split(/[\/,;|\n]|\s-\s|hoặc|hoac/).forEach(function (tok) {
    var d = (tok || '').replace(/\D/g, '');
    if (!d) return;
    if (d.indexOf('84') === 0 && d.length === 11) d = '0' + d.slice(2);
    else if (d.length === 9 && '35789'.indexOf(d[0]) >= 0) d = '0' + d;
    if (/^0\d{9}$/.test(d)) ds.push(d); else hong++;
  });
  return {ds: ds, hong: hong};
}

/** tabs: mảng các bảng giá trị (mỗi bảng là cả tab ONLINE). Trả về {gmail: [sđt mới nhất trước]}. */
function gomSales(tabs) {
  var theo = {}, dem = {dong: 0, hong: 0, khongGmail: 0, khongSdt: 0};
  tabs.forEach(function (v) {
    for (var i = 2; i < v.length; i++) {
      var r = v[i], gm = String(r[7] === null || r[7] === undefined ? '' : r[7]).trim().toLowerCase();
      var t = tachSdt(r[5]);
      if (!gm && !t.ds.length) continue;
      dem.dong++; dem.hong += t.hong;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gm)) { dem.khongGmail++; continue; }
      if (!t.ds.length) { dem.khongSdt++; continue; }
      var k = laNgay(r[0]) ? soNgay(r[0]) : -1e9;
      (theo[gm] = theo[gm] || []);
      t.ds.forEach(function (x) { theo[gm].push([k, x]); });
    }
  });
  var ra = {};
  Object.keys(theo).forEach(function (gm) {
    var ds = theo[gm].slice().sort(function (a, b) { return b[0] - a[0]; }), seen = {};
    ra[gm] = ds.map(function (p) { return p[1]; }).filter(function (x) { return seen[x] ? false : (seen[x] = 1); });
  });
  return {sales: ra, dem: dem};
}

function gonGmail(g) {
  g = g.replace(/\s/g, '');
  if (g.indexOf('@') < 0) return g;
  var u = g.slice(0, g.indexOf('@')), d = g.slice(g.indexOf('@') + 1);
  if (d === 'googlemail.com' || /^(gmai|gmal|gmial)/.test(d)) d = 'gmail.com';
  return u.split('+')[0].replace(/\./g, '') + '@' + d;
}

/** Gán SĐT Sales cho từng Gmail trong hồ sơ: khớp đúng trước, rồi khớp khi bỏ dấu chấm / sửa đuôi gõ sai. */
function ganSales(hv, sales) {
  var theoGon = {};
  Object.keys(sales).forEach(function (g) {
    var k = gonGmail(g); theoGon[k] = (theoGon[k] || []).concat(sales[g]);
  });
  var gm = {}, ra = {}, lech = 0;
  hv.forEach(function (r) { var g = (r[2] || '').trim().toLowerCase(); if (g) gm[g] = 1; });
  Object.keys(gm).forEach(function (g) {
    var ds = sales[g];
    if (!(ds && ds.length) && theoGon[gonGmail(g)] && theoGon[gonGmail(g)].length) { ds = theoGon[gonGmail(g)]; lech++; }
    if (ds && ds.length) {
      var seen = {};
      ra[g] = ds.filter(function (x) { return seen[x] ? false : (seen[x] = 1); }).slice(0, 4);
    }
  });
  return {sdtS: ra, lech: lech};
}

/* ===== Đối chiếu: máy tính lại ngày hết hạn và trạng thái, so với sheet cũ ===== */
function edCua(r) {
  var g = GOI[r[3]], sd = r[7];
  if (sd === null || sd === undefined || sd === '') return null;
  var them = r[9].reduce(function (t, x) { return t + x[1]; }, 0);
  var bl = g.bl ? r[10].reduce(function (t, d) { return t + (d[1] - d[0]); }, 0) : 0;
  return sd + (r[8] === null || r[8] === undefined ? g.fp : r[8]) + g.ngay + them + bl;
}

function trangThaiCua(r, T) {
  var e = edCua(r);
  if (r[7] === null || r[7] === undefined || r[7] === '') return 'Chưa kích hoạt';
  if (r[7] > T) return 'Đã hẹn ngày học';
  if (r[10].some(function (d) { return d[0] <= T && T < d[1]; })) return 'Đang bảo lưu';
  if (T > e) return 'Đã hết hạn';
  if (T === e) return 'Hết hạn hôm nay';
  if (e - T <= 10) return 'Sắp hết hạn';
  return 'Đang học';
}

/** T = ngày "hôm nay" mà sheet cũ đang tính (ô Dữ liệu tổng quan!AI1). */
function doiChieu(hv, T) {
  var kq = {hoSo: hv.length, edCo: 0, edKhop: 0, edLech: [], ttCo: 0, ttKhop: 0, ttBaoLuu: 0, ttLech: []};
  hv.forEach(function (r) {
    var e = edCua(r);
    if (r[16] !== null && r[16] !== undefined && r[16] !== '' && e !== null) {
      kq.edCo++;
      if (e === r[16]) kq.edKhop++; else kq.edLech.push(r[0] + ' (' + r[3] + ')');
    }
    if (r[17] && T !== null) {
      kq.ttCo++;
      var t = trangThaiCua(r, T);
      if (t === r[17]) kq.ttKhop++;
      else if (t === 'Đang bảo lưu' && r[17] === 'Đang học') kq.ttBaoLuu++;  // web tách riêng "Đang bảo lưu", sheet gộp vào "Đang học"
      else kq.ttLech.push(r[0] + ' (' + r[3] + '): sheet "' + r[17] + '", web "' + t + '"');
    }
  });
  return kq;
}

if (typeof module !== 'undefined') module.exports = {dungHoSo: dungHoSo, hoSoRaBang: hoSoRaBang, bangRaHoSo: bangRaHoSo,
  gomSales: gomSales, ganSales: ganSales, doiChieu: doiChieu, tenMa: tenMa, COT_HS: COT_HS, NGAY_HS: NGAY_HS, NGAY_BL: NGAY_BL};
