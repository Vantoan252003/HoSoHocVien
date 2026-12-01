// 27/11: chạy trên web Hồ sơ học viên (bản thử 127.0.0.1:8765). Nhận thông tin học viên mà khung Trợ lý trên Pancake vừa gửi,
// đưa vào trang để điền sẵn form. Mỗi lần chuyển dùng 1 lần rồi xoá; dữ liệu cũ hơn 10 phút thì bỏ.
(() => {
  const m = /#tu-pancake=([\w-]+)/.exec(location.hash);
  const gui = (data) => window.postMessage({ type: "tu-pancake", data }, location.origin);
  // dọn các lần chuyển cũ còn sót
  chrome.storage.local.get(null).then((all) => {
    const cu = Object.keys(all).filter((k) => k.startsWith("chuyen:") && Date.now() - (all[k]?.luc || 0) > 10 * 60e3);
    if (cu.length) chrome.storage.local.remove(cu);
  });
  // 28/11: Hồ sơ lưu xong hồ sơ đến từ Pancake ⇒ gửi mã khoá mới + dòng ghi chú về khung Trợ lý (khung Sales hiện để chép).
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window || d?.type !== "ve-pancake" || !/^\d+_\d+$/.test(String(d.conv || ""))) return;
    chrome.storage.local.set({ ["gc:" + d.conv]: { ma: String(d.ma || "").slice(0, 20), ghiChu: String(d.ghiChu || "").slice(0, 200), luc: Date.now() } });
    // 28/11: hội thoại này có thêm mã khoá mới ⇒ thẻ học viên trên Pancake hiện luôn mã đó
    const kc = "thc:" + d.conv, ma = String(d.ma || "").slice(0, 30);
    if (ma) chrome.storage.local.get(kc).then((r) => chrome.storage.local.set({ [kc]: [...new Set([...(r[kc] || []), ma])].slice(-6) }));
  });
  // 28/11: Hồ sơ vừa lưu thay đổi của một học viên ⇒ cất thẻ mới, khung Trợ lý trên Pancake vẽ lại ngay.
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window || d?.type !== "the-hv" || !d.k || typeof d.the !== "object") return;
    chrome.storage.local.set({ ["the:" + String(d.k).slice(0, 30)]: { the: d.the, ngay: +d.ngay || 0, luc: Date.now() } });
  });
  // 30/11 thầy: web Hồ sơ bấm "Tìm trên Pancake" một khoá chưa có mã trong ghi chú ⇒ nhớ 30 phút; khung Trợ lý mời điền dòng mã (người nhấn Enter).
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window || d?.type !== "cho-ma" || !/^[A-Z]\d{5}$/.test(String(d.ma || ""))) return;
    chrome.storage.local.set({ "cho-ma": { ma: String(d.ma), ten: String(d.ten || "").slice(0, 80), dong: String(d.dong || "").slice(0, 200), luc: Date.now() } });
  });
  // 30/11 thầy: web Hồ sơ (một nơi tính) gửi danh sách việc CSKH hôm nay ⇒ khung Trợ lý CSKH trên Pancake chia theo nghiệp vụ, chạy lượt.
  window.addEventListener("message", (e) => {
    const d = e.data?.d;
    if (e.source !== window || e.data?.type !== "viec-cskh" || !d || !Array.isArray(d.ds)) return;
    const S = (x, n) => String(x ?? "").slice(0, n), cv = (x) => /^\d+_\d+$/.test(String(x || "")) ? String(x) : null;
    const buoc = (b) => ({ sc: b?.sc ? S(b.sc, 20) : undefined, t: b?.t ? S(b.t, 3000) : undefined, mau: b?.mau ? S(b.mau, 10) : undefined, bd: S(b?.bd, 12), kt: S(b?.kt, 12), bai: Number(b?.bai) || 1, xung: b?.xung ? S(b.xung, 6) : undefined, sua: Array.isArray(b?.sua) ? b.sua.slice(0, 2).map((z) => S(z, 60)) : undefined });
    const ds = d.ds.slice(0, 600).map((x) => ({ id: S(x.id, 40), ma: S(x.ma, 20), ten: S(x.ten, 80), conv: cv(x.conv), loai: S(x.loai, 4), D: Number(x.D) || 0, ton: x.ton ? 1 : 0, xong: x.xong ? 1 : 0, txt: S(x.txt, 200), xung: S(x.xung, 6), goi: S(x.goi, 6), kmd: S(x.kmd, 2), bo: S(x.bo, 200),
      kieu: (Array.isArray(x.kieu) ? x.kieu : []).slice(0, 4).map((k) => ({ k: S(k?.k, 2), ten: S(k?.ten, 40), buoc: (Array.isArray(k?.buoc) ? k.buoc : []).slice(0, 6).map(buoc) })),
      phieu: Array.isArray(x.phieu) ? x.phieu.slice(0, 4).map((u) => S(u, 300)).filter((u) => u.startsWith("http://127.0.0.1:8765/phieu/")) : null }));
    chrome.storage.local.set({ "viec-cskh": { ngay: Number(d.ngay) || 0, luc: Number(d.luc) || Date.now(), ai: S(d.ai, 40), ds } });
  });
  // 28/11: pilot Drive thật. Web Hồ sơ hỏi có tiện ích không, và nhờ chuyển lệnh cấp/gỡ quyền xem video về máy chủ Trợ lý.
  const bao = () => window.postMessage({ type: "tro-ly-co" }, location.origin);
  bao();
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window) return;
    if (d?.type === "hoi-tro-ly") return bao();
    if (d?.type !== "quyen-video" || typeof d.id !== "string" || typeof d.d !== "object") return;
    const x = d.d, body = { hanh: x.hanh, gmail: x.gmail, cu: x.cu, moi: x.moi, thuMuc: x.thuMuc, thu: x.thu !== false, ai: String(x.ai || "").slice(0, 40) };
    try {
      chrome.runtime.sendMessage({ type: "api", path: "/api/quyen-video", method: "POST", body }, (kq) =>
        window.postMessage({ type: "quyen-video-kq", id: d.id, kq: kq || { loi: "Tiện ích mất kết nối, tải lại trang." } }, location.origin));
    } catch { window.postMessage({ type: "quyen-video-kq", id: d.id, kq: { loi: "Tiện ích vừa cập nhật, F5 trang." } }, location.origin); }
  });
  // 29/11: web Hồ sơ (CSKH) đánh dấu đã nhắc / chưa nhắc trả bài ⇒ chuyển về máy chủ Trợ lý (cùng danh sách với khung CSKH trên Pancake).
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window || d?.type !== "nhac-tb" || typeof d.id !== "string" || !["danh-dau", "luat", "luot", "xem", "tay"].includes(d.path) || typeof d.body !== "object") return;
    const b = d.body, body = d.path === "tay" ? { ma: String(b.ma || "").slice(0, 20), k: String(b.k || "").slice(0, 20), kq: b.kq, ai: String(b.ai || "").slice(0, 40) } // 30/11: dấu bấm tay CSKH
      : d.path === "luot"
      ? { ai: String(b.ai || "").slice(0, 40), ds: (Array.isArray(b.ds) ? b.ds : []).slice(0, 400).map((x) => ({ conv: String(x?.conv || ""), kieu: x?.kieu, s: x?.s, i: x?.i, txt: String(x?.txt || "").slice(0, 2000) })) }
      : { conv: String(b.conv || ""), kq: b.kq, loai: b.loai, s: b.s, i: b.i, ngay: b.ngay, den: b.den, lydo: String(b.lydo || "").slice(0, 200), rieng: !!b.rieng, ai: String(b.ai || "").slice(0, 40), n: Number(b.n) || undefined }; // 30/11: path "xem" = 5 tin cuối, chỉ đọc
    try {
      chrome.runtime.sendMessage({ type: "api", path: d.path === "tay" ? "/api/nhac-tay" : "/api/nhac-tra-bai/" + d.path, method: "POST", body }, (kq) =>
        window.postMessage({ type: "nhac-tb-kq", id: d.id, kq: kq || { loi: "Tiện ích mất kết nối, tải lại trang." } }, location.origin));
    } catch { window.postMessage({ type: "nhac-tb-kq", id: d.id, kq: { loi: "Tiện ích vừa cập nhật, F5 trang." } }, location.origin); }
  });
  // 01/12 thầy: web Hồ sơ soạn thư cho học viên mất Messenger ⇒ máy chủ (Duyệt 1 giữ bản thư, Duyệt 2 gửi bằng thayminhpiano qua Apps Script).
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window || d?.type !== "gui-thu" || typeof d.id !== "string" || !["soan", "gui", "han"].includes(d.path) || typeof d.body !== "object") return;
    const b = d.body, body = { conv: String(b.conv || ""), su: String(b.su || "").slice(0, 200), body: String(b.body || "").slice(0, 6000), id: String(b.id || "").slice(0, 40), h: String(b.h || "").slice(0, 40), ai: String(b.ai || "").slice(0, 40) };
    try {
      chrome.runtime.sendMessage({ type: "api", path: "/api/gui-thu/" + d.path, method: "POST", body }, (kq) =>
        window.postMessage({ type: "gui-thu-kq", id: d.id, kq: kq || { loi: "Tiện ích mất kết nối, tải lại trang." } }, location.origin));
    } catch { window.postMessage({ type: "gui-thu-kq", id: d.id, kq: { loi: "Tiện ích vừa cập nhật, F5 trang." } }, location.origin); }
  });
  // 29/11: web Đăng ký ca (quản lý) nhờ máy chủ in phiếu lương mỗi GV một file PDF. Chỉ chuyển lệnh, không giữ dữ liệu.
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window || d?.type !== "phieu-luong" || typeof d.id !== "string" || typeof d.d !== "object") return;
    const body = { thang: String(d.d.thang || ""), ds: (Array.isArray(d.d.ds) ? d.d.ds : []).slice(0, 60).map((x) => ({ ten: String(x?.ten || "").slice(0, 60), html: String(x?.html || "") })) };
    try {
      chrome.runtime.sendMessage({ type: "api", path: "/api/phieu-luong", method: "POST", body }, (kq) =>
        window.postMessage({ type: "phieu-luong-kq", id: d.id, kq: kq || { loi: "Tiện ích mất kết nối, tải lại trang." } }, location.origin));
    } catch { window.postMessage({ type: "phieu-luong-kq", id: d.id, kq: { loi: "Tiện ích vừa cập nhật, F5 trang." } }, location.origin); }
  });
  // 29/11 thầy: "xoá hồ sơ" (quản lý đã duyệt) ⇒ bỏ thẻ của mã đó khỏi khung Trợ lý trên Pancake.
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window || d?.type !== "the-hv-xoa" || !/^[A-Z]\d{5}$/.test(String(d.k || ""))) return;
    const ma = String(d.k);
    chrome.storage.local.get(null).then((all) => {
      chrome.storage.local.remove("the:" + ma);
      for (const [k, v] of Object.entries(all)) if (k.startsWith("thc:") && Array.isArray(v) && v.includes(ma)) chrome.storage.local.set({ [k]: v.filter((x) => x !== ma) });
    });
  });
  // 29/11 thầy: Sales bấm "Chốt" trên Pancake ⇒ Hồ sơ tự lưu ngầm. Trang báo kết quả về đây; cần kiểm lại thì đưa trang Hồ sơ lên trước.
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window || d?.type !== "ho-so-tu-luu" || !/^\d+_\d+$/.test(String(d.conv || ""))) return;
    chrome.storage.local.set({ ["hsl:" + d.conv]: { ok: !!d.ok, ly: String(d.ly || "").slice(0, 200), luc: Date.now() } });
    if (!d.ok) try { chrome.runtime.sendMessage({ type: "len-truoc" }); } catch {}
  });
  // Mỗi lần chuyển dùng 1 lần rồi xoá. Trang mới mở thì đọc mã trên đường link; trang đang mở sẵn thì tiện ích báo mã qua tin nhắn.
  let daGui = null;
  const nhan = (id) => {
    const k = "chuyen:" + id;
    chrome.storage.local.get(k).then((r) => {
      const data = r[k];
      chrome.storage.local.remove(k);
      if (!data || Date.now() - (data.luc || 0) > 10 * 60e3) return gui({ hetHan: true });
      daGui = data; gui(data);
    });
  };
  // trang chưa sẵn sàng thì trang tự xin lại
  window.addEventListener("message", (e) => { if (e.source === window && e.data?.type === "xin-tu-pancake" && daGui) gui(daGui); });
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === "tu-pancake-moi" && /^[\w-]+$/.test(String(msg.id || ""))) nhan(msg.id);
    if (msg?.type === "xem-hv" && /^[A-Z]\d{5}$/.test(String(msg.ma || ""))) window.postMessage({ type: "xem-hv", ma: msg.ma }, location.origin);
  });
  // 29/11: nút "mở hồ sơ" trên thẻ Pancake, trang Hồ sơ chưa mở sẵn ⇒ mở trang mới với #xem=<mã>
  const xm = /#xem=([A-Z]\d{5})/.exec(location.hash);
  if (xm) { history.replaceState(null, "", location.pathname + location.search); window.postMessage({ type: "xem-hv", ma: xm[1] }, location.origin); }
  if (!m) return;
  history.replaceState(null, "", location.pathname + location.search);
  nhan(m[1]);
})();
