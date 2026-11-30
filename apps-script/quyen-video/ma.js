// 28/11: Cấp / gỡ quyền XEM video khoá học trên Drive (pilot). Chạy bằng tài khoản Thầy Minh (writer trên mọi bản khoá học).
// Máy chủ Trợ lý (127.0.0.1:8787) gọi vào đây, có chữ ký HMAC. Không ai khác gọi được.
//
// KHOÁ AN TOÀN (đợt thử):
// - Chỉ đụng Gmail nằm trong danh sách CHI_GMAIL (Script Properties). Trống = không cho đổi gì.
// - Chỉ thêm / gỡ quyền "reader" (người xem). KHÔNG BAO GIỜ đụng owner / writer / commenter (tài khoản nhân sự).
// - Mỗi lệnh có chế độ "thu" (xem trước): trả về sẽ làm gì, không đổi gì.
//
// Cấu hình (bi-mat.js hoặc Script Properties):
//   KHOA      : chuỗi bí mật dùng chung với máy chủ (copilot/data-private/quyen-video/khoa.txt)
//   CHI_GMAIL : các Gmail được phép thử, cách nhau dấu phẩy. Bỏ trống = Apps Script từ chối mọi lệnh.
//   GOC       : [{"id":"<thư mục gốc>","sau":1|2,"ten":"7th"}]  sau=1: quyền nằm ở thư mục con; sau=2: ở cháu (Grade)

// Cấu hình nằm trong bi-mat.js (máy tạo bằng lam-bi-mat.sh, không chép vào chat). Script Properties (nếu đặt) được ưu tiên.
function cauHinh_() {
  const p = PropertiesService.getScriptProperties();
  const chi = p.getProperty('CHI_GMAIL') || (typeof CHI_GMAIL_ !== 'undefined' ? CHI_GMAIL_ : '');
  return {
    khoa: p.getProperty('KHOA') || (typeof KHOA_ !== 'undefined' ? KHOA_ : ''),
    chi: String(chi).split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(String),
    goc: JSON.parse(p.getProperty('GOC') || (typeof GOC_ !== 'undefined' ? JSON.stringify(GOC_) : '[]'))
  };
}

function doPost(e) {
  let kq;
  try { kq = xuLy_(JSON.parse(e.postData.contents)); } catch (err) { kq = { loi: String(err && err.message || err).slice(0, 300) }; }
  return ContentService.createTextOutput(JSON.stringify(kq)).setMimeType(ContentService.MimeType.JSON);
}

function kyHmac_(khoa, chuoi) {
  return Utilities.computeHmacSha256Signature(chuoi, khoa, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function xuLy_(goi) {
  const ch = cauHinh_();
  if (!ch.khoa) return { loi: 'Chưa đặt KHOA trong Script Properties.' };
  const than = goi.than || '', ky = goi.ky || '';
  if (kyHmac_(ch.khoa, than) !== ky) return { loi: 'Sai chữ ký.' };
  const d = JSON.parse(than);
  if (Math.abs(Date.now() - d.luc) > 5 * 60e3) return { loi: 'Lệnh quá cũ.' };
  const sach = function (g) { return String(g || '').trim().toLowerCase(); };
  const kiem = function (g) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g)) throw new Error('Gmail chưa đúng dạng: ' + g);
    if (ch.chi.indexOf(g) < 0) throw new Error('Đợt thử: Gmail này chưa nằm trong danh sách được phép (CHI_GMAIL).');
  };
  const ds = thuMuc_(ch.goc);
  if (d.hanh === 'xem') { const g = sach(d.gmail); kiem(g); return { thuMuc: coQuyen_(ds, g).map(gon_) }; }
  if (d.hanh === 'cap') { // cấp thử vào 1 thư mục (để có Gmail thử mà đổi)
    const g = sach(d.gmail); kiem(g);
    const tm = ds.filter(function (x) { return x.id === d.thuMuc; })[0];
    if (!tm) throw new Error('Thư mục không nằm trong các bản khoá học.');
    if (d.thu) return { seCap: [gon_(tm)] };
    themXem_(tm.id, g); return { daCap: [gon_(tm)] };
  }
  if (d.hanh === 'go') {
    const g = sach(d.gmail); kiem(g);
    const co = coQuyen_(ds, g);
    if (d.thu) return { seGo: co.map(gon_) };
    co.forEach(function (x) { Drive.Permissions.remove(x.id, x.quyen, { supportsAllDrives: true }); });
    return { daGo: co.map(gon_) };
  }
  if (d.hanh === 'doiGmail') {
    const cu = sach(d.cu), moi = sach(d.moi); kiem(cu); kiem(moi);
    if (cu === moi) throw new Error('Gmail mới trùng Gmail cũ.');
    const co = coQuyen_(ds, cu);
    if (d.thu) return { seCap: co.map(gon_), seGo: co.map(gon_) };
    const daCap = [], daGo = [], loi = [];
    co.forEach(function (x) { // cấp Gmail mới trước, được rồi mới gỡ Gmail cũ ở đúng thư mục đó
      try { themXem_(x.id, moi); daCap.push(gon_(x)); } catch (err) { loi.push(x.ten + ': không cấp được Gmail mới, giữ Gmail cũ'); return; }
      try { Drive.Permissions.remove(x.id, x.quyen, { supportsAllDrives: true }); daGo.push(gon_(x)); } catch (err) { loi.push(x.ten + ': không gỡ được Gmail cũ'); }
    });
    return { daCap: daCap, daGo: daGo, loi: loi };
  }
  return { loi: 'Lệnh lạ.' };
}

// Mọi thư mục có thể chứa quyền xem của học viên: con (sau=1) hoặc cháu (sau=2) của từng thư mục gốc.
function thuMuc_(goc) {
  const ra = [];
  const con = function (id) {
    const out = []; let tok;
    do {
      const r = Drive.Files.list({ q: "'" + id + "' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false",
        fields: 'nextPageToken,files(id,name)', pageSize: 200, pageToken: tok, supportsAllDrives: true, includeItemsFromAllDrives: true });
      (r.files || []).forEach(function (f) { out.push(f); }); tok = r.nextPageToken;
    } while (tok);
    return out;
  };
  goc.forEach(function (g) {
    con(g.id).forEach(function (a) {
      if (g.sau === 1) ra.push({ id: a.id, ten: g.ten + ' / ' + a.name });
      else con(a.id).forEach(function (b) { ra.push({ id: b.id, ten: g.ten + ' / ' + a.name + ' / ' + b.name }); });
    });
  });
  return ra;
}

// Thư mục mà Gmail này đang là NGƯỜI XEM (reader). Bỏ qua owner/writer/commenter.
function coQuyen_(ds, gmail) {
  const ra = [];
  ds.forEach(function (x) {
    let tok;
    do {
      const r = Drive.Permissions.list(x.id, { fields: 'nextPageToken,permissions(id,emailAddress,role,type)', pageSize: 100, pageToken: tok, supportsAllDrives: true });
      (r.permissions || []).forEach(function (p) {
        if (p.type === 'user' && p.role === 'reader' && String(p.emailAddress || '').toLowerCase() === gmail) ra.push({ id: x.id, ten: x.ten, quyen: p.id });
      });
      tok = r.nextPageToken;
    } while (tok);
  });
  return ra;
}

// Google tự gửi email báo chia sẻ cho học viên (tin gtl1 bảo học viên "kiểm tra gmail").
function themXem_(id, gmail) {
  Drive.Permissions.create({ role: 'reader', type: 'user', emailAddress: gmail }, id, { sendNotificationEmail: true, supportsAllDrives: true });
}

function gon_(x) { return { id: x.id, ten: x.ten }; }

// Thầy chạy hàm này MỘT LẦN trong trình sửa Apps Script để cấp quyền Drive (bấm Allow). Chỉ đọc, không đổi gì.
function thuKetNoi() {
  const ds = thuMuc_(cauHinh_().goc);
  Logger.log('Đọc được ' + ds.length + ' thư mục khoá học.');
}
