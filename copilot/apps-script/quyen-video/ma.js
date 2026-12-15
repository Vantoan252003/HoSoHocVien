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
//   GOC       : [{"id":"<thư mục gốc>","sau":0|1|2,"ten":"7th"}]  sau=0: chính thư mục đó; sau=1: quyền nằm ở thư mục con; sau=2: ở cháu (Grade)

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
  if (d.hanh === 'chuyen') { // 03/12 (thầy giao): gỡ quyền xem của nhiều Gmail ở MỌI bản khoá học TRƯỚC, rồi cấp lại vào một thư mục đích
    const gs = (d.gmails || []).map(sach); gs.forEach(kiem);
    const dich = ds.filter(function (x) { return x.id === d.thuMuc; })[0];
    if (!dich) throw new Error('Thư mục đích không nằm trong các bản khoá học.');
    const tap = {}; gs.forEach(function (g) { tap[g] = 1; });
    const go = [], sanCo = {}, loi = [];
    ds.forEach(function (x) {
      let tok;
      do {
        const r = Drive.Permissions.list(x.id, { fields: 'nextPageToken,permissions(id,emailAddress,role,type)', pageSize: 100, pageToken: tok, supportsAllDrives: true });
        (r.permissions || []).forEach(function (p) {
          const e = String(p.emailAddress || '').toLowerCase();
          if (p.type !== 'user' || p.role !== 'reader' || !tap[e]) return;
          if (x.id === dich.id) { sanCo[e] = 1; return; }
          go.push({ g: e, id: x.id, ten: x.ten, quyen: p.id });
        });
        tok = r.nextPageToken;
      } while (tok);
    });
    const canCap = gs.filter(function (g) { return !sanCo[g]; });
    const gonGo = function (x) { return { g: x.g, ten: x.ten }; };
    if (d.thu) return { seGo: go.map(gonGo), seCap: canCap, sanCo: Object.keys(sanCo) };
    const daGo = [], daCap = [];
    go.forEach(function (x) {
      try { Drive.Permissions.remove(x.id, x.quyen, { supportsAllDrives: true }); daGo.push(gonGo(x)); }
      catch (err) { loi.push('gỡ ' + x.g + ' @ ' + x.ten + ': ' + String(err && err.message || err).slice(0, 80)); }
    });
    canCap.forEach(function (g) {
      try { themXem_(dich.id, g, d.loiNhan, d.im === true); daCap.push(g); }
      catch (err) {
        try { Utilities.sleep(1500); themXem_(dich.id, g, d.loiNhan, d.im === true); daCap.push(g); }
        catch (err2) {
          const cu = go.filter(function (x) { return x.g === g; })[0];
          try { if (cu) themXem_(cu.id, g, '', true); loi.push('cấp ' + g + ' hỏng' + (cu ? ', đã trả lại ' + cu.ten : '') + ': ' + String(err2 && err2.message || err2).slice(0, 80)); }
          catch (err3) { loi.push('MẤT QUYỀN ' + g + ': ' + String(err3 && err3.message || err3).slice(0, 80)); }
        }
      }
    });
    return { daGo: daGo, daCap: daCap, sanCo: Object.keys(sanCo), loi: loi };
  }
  // 04/12 (thầy giao): chuyển cả nhóm người xem từ MỘT thư mục nguồn sang MỘT thư mục đích. Không qua danh sách CHI_GMAIL
  // (thầy ra lệnh chuyển hàng loạt), nhưng vẫn chỉ đụng quyền "reader" và cả hai thư mục phải là bản khoá học.
  const trongDs = function (id) { const t = ds.filter(function (x) { return x.id === id; })[0]; if (!t) throw new Error('Thư mục không nằm trong các bản khoá học.'); return t; };
  const docXem = function (id) {
    const ra = {}; let tok;
    do {
      const r = Drive.Permissions.list(id, { fields: 'nextPageToken,permissions(id,emailAddress,role,type)', pageSize: 100, pageToken: tok, supportsAllDrives: true });
      (r.permissions || []).forEach(function (p) { if (p.type === 'user' && p.role === 'reader' && p.emailAddress) ra[String(p.emailAddress).toLowerCase()] = p.id; });
      tok = r.nextPageToken;
    } while (tok);
    return ra;
  };
  if (d.hanh === 'docNguon') { const tm = trongDs(d.thuMuc); return { ten: tm.ten, nguoiXem: Object.keys(docXem(tm.id)) }; }
  if (d.hanh === 'chuyenDs') {
    const nguon = trongDs(d.nguon), dich2 = trongDs(d.thuMuc);
    if (nguon.id === dich2.id) throw new Error('Nguồn trùng đích.');
    const gs2 = (d.gmails || []).map(sach).slice(0, 45);
    const o = docXem(nguon.id), c = docXem(dich2.id);
    const lam = gs2.filter(function (g) { return o[g]; }), khongCo = gs2.filter(function (g) { return !o[g]; });
    if (d.thu) return { seChuyen: lam, khongCo: khongCo };
    const da = [], loi2 = [];
    const thong = function (e) { return String(e && e.message || e).slice(0, 80); };
    lam.forEach(function (g) {
      try { Drive.Permissions.remove(nguon.id, o[g], { supportsAllDrives: true }); } catch (err) { loi2.push('gỡ ' + g + ': ' + thong(err)); return; }
      if (c[g]) { da.push(g); return; }
      try { themXem_(dich2.id, g, d.loiNhan, d.im === true); da.push(g); }
      catch (err) {
        try { Utilities.sleep(1500); themXem_(dich2.id, g, d.loiNhan, d.im === true); da.push(g); }
        catch (err2) {
          try { themXem_(nguon.id, g, '', true); loi2.push('cấp ' + g + ' hỏng, đã trả lại thư mục cũ: ' + thong(err2)); }
          catch (err3) { loi2.push('MẤT QUYỀN ' + g + ': ' + thong(err3)); }
        }
      }
    });
    return { daChuyen: da, khongCo: khongCo, loi: loi2 };
  }
  if (d.hanh === 'capDs') { // 04/12: cấp quyền xem cho một nhóm vào một thư mục khoá học (vá khi lượt chuyển bị đứt giữa chừng)
    const tm3 = trongDs(d.thuMuc), c3 = docXem(tm3.id), da3 = [], san3 = [], loi3 = [];
    (d.gmails || []).map(sach).slice(0, 45).forEach(function (g) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g)) { loi3.push('sai dạng: ' + g); return; }
      if (c3[g]) { san3.push(g); return; }
      if (d.thu) { da3.push(g); return; }
      try { themXem_(tm3.id, g, d.loiNhan, d.im === true); da3.push(g); } catch (err) { loi3.push('cấp ' + g + ': ' + String(err && err.message || err).slice(0, 80)); }
    });
    return d.thu ? { seCap: da3, sanCo: san3, loi: loi3 } : { daCap: da3, sanCo: san3, loi: loi3 };
  }
  if (d.hanh === 'saoTep') { // 04/12: sao một file từ thư mục con của bản khoá học này sang thư mục con của bản khoá học khác, khoá tải với người xem
    const ong = function (x) { return (x.parents || [])[0]; };
    const r4 = Drive.Files.list({ q: "'" + d.trong + "' in parents and name contains '" + String(d.tim).replace(/'/g, '') + "' and trashed=false", fields: 'files(id,name,parents)', supportsAllDrives: true, includeItemsFromAllDrives: true });
    const ung = r4.files || [];
    if (ung.length !== 1) throw new Error('Tìm thấy ' + ung.length + ' file khớp, cần đúng 1.');
    const f4 = ung[0];
    const nguon4 = Drive.Files.get(d.trong, { fields: 'id,name,parents', supportsAllDrives: true });
    const dich4 = Drive.Files.get(d.den, { fields: 'id,name,parents', supportsAllDrives: true });
    if (!ds.some(function (x) { return x.id === ong(nguon4); }) || !ds.some(function (x) { return x.id === ong(dich4); })) throw new Error('Nguồn hoặc đích không nằm trong các bản khoá học.');
    const co4 = Drive.Files.list({ q: "'" + dich4.id + "' in parents and name = '" + String(d.ten || f4.name).replace(/'/g, "\\'") + "' and trashed=false", fields: 'files(id)', supportsAllDrives: true, includeItemsFromAllDrives: true });
    if ((co4.files || []).length) return { sanCo: d.ten || f4.name };
    if (d.thu) return { seSao: f4.name, vao: dich4.name, tenMoi: d.ten || f4.name };
    const moi4 = Drive.Files.copy({ name: d.ten || f4.name, parents: [dich4.id], copyRequiresWriterPermission: true }, f4.id, { supportsAllDrives: true, fields: 'id,name' });
    return { daSao: moi4.name, id: moi4.id };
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
    // sau=0: chính thư mục này là một bản khoá học (vd NLCB-52/53 đã bị Drive dời ra khỏi thư mục gốc khi đổi chủ)
    if (g.sau === 0) { ra.push({ id: g.id, ten: g.ten }); return; }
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

// Google tự gửi email báo chia sẻ cho học viên (kèm lời nhắn nếu có). im=true: cấp lặng lẽ, không gửi thư (dùng khi trả lại quyền cũ).
function themXem_(id, gmail, loiNhan, im) {
  const tuy = { sendNotificationEmail: !im, supportsAllDrives: true };
  if (!im && loiNhan) tuy.emailMessage = String(loiNhan).slice(0, 1800);
  Drive.Permissions.create({ role: 'reader', type: 'user', emailAddress: gmail }, id, tuy);
}

function gon_(x) { return { id: x.id, ten: x.ten }; }

// Thầy chạy hàm này MỘT LẦN trong trình sửa Apps Script để cấp quyền Drive (bấm Allow). Chỉ đọc, không đổi gì.
function thuKetNoi() {
  const ds = thuMuc_(cauHinh_().goc);
  Logger.log('Đọc được ' + ds.length + ' thư mục khoá học.');
}
