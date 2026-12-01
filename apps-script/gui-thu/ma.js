// 01/12 thầy: GỬI THƯ cho học viên nhắn Messenger không tới (khoá Facebook, mất tài khoản), LUÔN bằng tài khoản thayminhpiano@gmail.com.
// Chạy bằng tài khoản thayminhpiano (thầy cài + bấm Allow một lần). Máy chủ Trợ lý (127.0.0.1:8787) gọi vào, có chữ ký HMAC.
// Máy chủ chỉ gọi "gui" sau khi CSKH đã duyệt HAI lần trên web Hồ sơ. Script không tự gửi gì.
//
// KHOÁ AN TOÀN:
// - Script chạy không phải bằng TAI_KHOAN ⇒ từ chối mọi lệnh (không bao giờ gửi từ tài khoản khác).
// - Chữ ký HMAC + lệnh quá 5 phút bị từ chối + mỗi mã lệnh chỉ dùng một lần (gọi lặp không gửi hai lần).
// - "hoiAm" chỉ trả NGÀY và SỐ thư học viên trả lời, không trả nội dung thư.

var TAI_KHOAN = 'thayminhpiano@gmail.com';
var TEN_GUI = 'Thầy Minh Piano';

function khoa_() {
  var p = PropertiesService.getScriptProperties().getProperty('KHOA');
  return p || (typeof KHOA_ !== 'undefined' ? KHOA_ : '');
}

function doPost(e) {
  var kq;
  try { kq = xuLy_(JSON.parse(e.postData.contents)); } catch (err) { kq = { loi: String(err && err.message || err).slice(0, 300) }; }
  return ContentService.createTextOutput(JSON.stringify(kq)).setMimeType(ContentService.MimeType.JSON);
}

function kyHmac_(khoa, chuoi) {
  return Utilities.computeHmacSha256Signature(chuoi, khoa, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function xuLy_(goi) {
  var khoa = khoa_();
  if (!khoa) return { loi: 'Chưa đặt KHOA (bi-mat.js).' };
  var than = goi.than || '', ky = goi.ky || '';
  if (kyHmac_(khoa, than) !== ky) return { loi: 'Sai chữ ký.' };
  var d = JSON.parse(than);
  if (Math.abs(Date.now() - d.luc) > 5 * 60e3) return { loi: 'Lệnh quá cũ.' };
  var toi = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  if (toi !== TAI_KHOAN) return { loi: 'Script đang chạy bằng tài khoản khác ' + TAI_KHOAN + ', không gửi.' };
  if (d.hanh === 'han') return { ok: true, tk: toi, con: MailApp.getRemainingDailyQuota() };
  if (d.hanh === 'gui') return gui_(d);
  if (d.hanh === 'hoiAm') return hoiAm_(d.ds || []);
  return { loi: 'Lệnh lạ.' };
}

function gui_(d) {
  var to = String(d.to || '').trim().toLowerCase(), su = String(d.su || '').trim(), body = String(d.body || '');
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)) return { loi: 'Gmail học viên chưa đúng dạng.' };
  if (!su || su.length > 200) return { loi: 'Tiêu đề trống hoặc quá dài.' };
  if (!body.trim() || body.length > 6000) return { loi: 'Nội dung trống hoặc quá dài.' };
  var id = String(d.id || '');
  if (!/^[a-z0-9]{12,40}$/.test(id)) return { loi: 'Thiếu mã lệnh.' };
  var c = CacheService.getScriptCache();
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var cu = c.get('gui_' + id);
    if (cu) return JSON.parse(cu); // lệnh lặp: trả lại kết quả lần đầu, KHÔNG gửi lần hai
    if (MailApp.getRemainingDailyQuota() < 1) return { loi: 'Hôm nay đã hết lượt gửi thư của Google (khoảng 100 thư/ngày). Mai gửi tiếp.' };
    var m = GmailApp.createDraft(to, su, body, { name: TEN_GUI }).send();
    var kq = { ok: true, thread: m.getThread().getId(), luc: m.getDate().getTime(), con: MailApp.getRemainingDailyQuota() };
    c.put('gui_' + id, JSON.stringify(kq), 3600);
    return kq;
  } finally { lock.releaseLock(); }
}

// ds: [{k, thread, to, sau}] ⇒ { k: { luc, n } } — thư HỌC VIÊN gửi tới sau mốc "sau" (trong luồng thư đã gửi, hoặc thư mới từ Gmail đó).
function hoiAm_(ds) {
  var ra = {};
  ds.slice(0, 200).forEach(function (x) {
    var to = String(x.to || '').trim().toLowerCase(), sau = Number(x.sau) || 0, luc = 0, n = 0, thay = {};
    var dem = function (m) {
      var tu = String(m.getFrom() || '').toLowerCase(), t = m.getDate().getTime();
      if (t <= sau || tu.indexOf(TAI_KHOAN) >= 0 || tu.indexOf(to) < 0 || thay[m.getId()]) return;
      thay[m.getId()] = 1; n++; if (t > luc) luc = t;
    };
    try { if (x.thread) { var th = GmailApp.getThreadById(String(x.thread)); if (th) th.getMessages().forEach(dem); } } catch (err) {}
    try {
      if (/^[^\s@"]+@[^\s@"]+$/.test(to)) GmailApp.search('from:' + to + ' after:' + Math.floor(sau / 1000), 0, 10)
        .forEach(function (th) { th.getMessages().forEach(dem); });
    } catch (err) {}
    if (n) ra[String(x.k)] = { luc: luc, n: n };
  });
  return { ok: true, ra: ra };
}

// Thầy chạy hàm này MỘT LẦN trong trình sửa Apps Script (đăng nhập thayminhpiano) để bấm Allow. Không gửi thư nào.
function thuKetNoi() {
  var toi = Session.getEffectiveUser().getEmail();
  Logger.log('Đang chạy bằng: ' + toi + (String(toi).toLowerCase() === TAI_KHOAN ? ' (đúng)' : ' — SAI TÀI KHOẢN, cần đăng nhập ' + TAI_KHOAN));
  Logger.log('Hôm nay còn gửi được: ' + MailApp.getRemainingDailyQuota() + ' thư. Hộp thư có ' + GmailApp.getInboxUnreadCount() + ' thư chưa đọc.');
}
