// Cầu nối giữa khung Trợ lý trên Pancake và máy chủ Trợ lý trên máy này (127.0.0.1). Không giữ token, không giữ key.
const MAY_CHU = "http://127.0.0.1:8787";
// 27/11: web Hồ sơ học viên (bản thử chạy trên máy, dữ liệu thật). Bản chính thức sẽ đổi sang đường web thật.
const HO_SO = "http://127.0.0.1:8765/Ho-so-hoc-vien-DU-LIEU-THAT.html";
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // 27/11: chuyển thông tin học viên sang Hồ sơ. Không đưa dữ liệu lên đường link: cất tạm trong tiện ích, link chỉ mang mã dùng 1 lần.
  if (msg?.type === "mo-ho-so" && sender.id === chrome.runtime.id) {
    // 29/11 thầy: "ngam" = Sales bấm Chốt, Hồ sơ tự lưu mà không phải chuyển sang trang Hồ sơ.
    // Trang Hồ sơ đang mở sẵn (đã đăng nhập) thì gửi vào đó; chưa có thì mở một trang nằm sau. Cần kiểm lại thì trang tự lên trước.
    const id = crypto.randomUUID(), ngam = !!msg.ngam;
    chrome.storage.local.set({ ["chuyen:" + id]: msg.data })
      .then(() => chrome.tabs.query({ url: HO_SO + "*" }))
      .then(async (tabs) => {
        const t = tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
        if (t) {
          await chrome.tabs.sendMessage(t.id, { type: "tu-pancake-moi", id });
          if (!ngam) { await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); }
        } else await chrome.tabs.create({ url: HO_SO + "#tu-pancake=" + id, active: !ngam });
      })
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ loi: "Không mở được Hồ sơ học viên. Tải lại tiện ích rồi thử lại." }));
    return true;
  }
  if (msg?.type === "mo-hv" && sender.id === chrome.runtime.id && /^[A-Z]\d{5}$/.test(String(msg.ma || ""))) {
    chrome.tabs.query({ url: HO_SO + "*" })
      .then(async (tabs) => {
        const t = tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
        if (!t) return chrome.tabs.create({ url: HO_SO + "#xem=" + msg.ma });
        await chrome.tabs.sendMessage(t.id, { type: "xem-hv", ma: msg.ma });
        await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true });
      })
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ loi: "Không mở được Hồ sơ học viên. F5 trang Hồ sơ rồi thử lại." }));
    return true;
  }
  if (msg?.type === "len-truoc" && sender.tab && sender.id === chrome.runtime.id) {
    chrome.tabs.update(sender.tab.id, { active: true }).then(() => chrome.windows.update(sender.tab.windowId, { focused: true })).catch(() => {});
    return;
  }
  if (msg?.type !== "api" || sender.id !== chrome.runtime.id) return;
  // v0.3: tự ngắt sau 150 giây để khung không quay mãi (máy chủ đã tự giới hạn chờ AI; đây là lớp phòng hờ).
  const ctl = new AbortController(); const hen = setTimeout(() => ctl.abort(), 150e3);
  fetch(MAY_CHU + msg.path, {
    signal: ctl.signal,
    method: msg.method || "GET",
    headers: { "X-Tro-Ly": "1", "content-type": "application/json" },
    body: msg.body ? JSON.stringify(msg.body) : undefined,
  })
    .then(async (r) => {
      const j = await r.json().catch(() => ({ loi: "Máy chủ trả dữ liệu lạ" }));
      sendResponse(r.ok ? j : { loi: j.loi || "Lỗi " + r.status });
    })
    .catch((e) => sendResponse({ loi: e?.name === "AbortError" ? "Chờ quá 2,5 phút chưa có kết quả. Bấm Thử lại." : "Máy chủ Trợ lý chưa chạy trên máy này. Mở Terminal và chạy: npm run chay" }))
    .finally(() => clearTimeout(hen));
  return true; // trả lời bất đồng bộ
});

// 28/11: đồng bộ sheet HỒ SƠ HỌC VIÊN thật mỗi ngày (thầy chốt). CHỈ ĐỌC sheet: tải bản .xlsx bằng tài khoản Google đang đăng nhập Chrome,
// gửi về máy chủ Trợ lý trên máy này để dựng lại web Hồ sơ + thẻ học viên. Không ghi gì vào sheet, không gửi file đi đâu khác.
const SHEET_HO_SO = "https://docs.google.com/spreadsheets/d/1soErz33EHoXO1arfTAkH_fG83_aPeM-3GAszDogywtQ/export?format=xlsx";
const GIO_DONG_BO = 7; // sau 7:00 sáng, mỗi ngày một lần (Chrome phải đang mở)
let dangTai = false;
// 28/11: thêm sheet Đăng ký ca (thầy gửi link). Tải cả hai rồi mới gửi: ca gửi trước (máy chủ chỉ cất file), Hồ sơ gửi sau sẽ dựng lại cả hai.
const SHEET_CA = "https://docs.google.com/spreadsheets/d/1B6YjUDFH9B0Exu8Q5tQo4uvsaiqzJ1YGgT6Yd6n-kiI/export?format=xlsx";
// 29/11 thầy: thêm sheet Sales LEGATO (CHỈ ĐỌC, thầy có quyền xem) → tab "Chờ hồ sơ": đơn đã chốt mà chưa có hồ sơ.
const SHEET_SALES = "https://docs.google.com/spreadsheets/d/1sEnZwO4SimkC_wfemX6683Y6QC3fhOBLLouHmzqcFrs/export?format=xlsx";
async function taiSheet(url) {
  try {
    const r = await fetch(url, { credentials: "include" });
    if (!r.ok || /text\/html/.test(r.headers.get("content-type") || "")) return null;
    return await r.arrayBuffer();
  } catch { return null; }
}
const guiMayChu = async (duong, buf, ai, them = {}) => {
  const p = await fetch(MAY_CHU + duong, { method: "POST", headers: { "X-Tro-Ly": "1", "X-Ai": encodeURIComponent(ai || "tự động"), "content-type": "application/octet-stream", ...them }, body: buf });
  const j = await p.json().catch(() => ({}));
  return p.ok ? j : { loi: j.loi || "Máy chủ báo lỗi " + p.status };
};
async function dongBoHoSo(ai) {
  if (dangTai) return { loi: "Đang tải sheet, chờ chút." };
  dangTai = true;
  try {
    const [hs, ca, sl] = await Promise.all([taiSheet(SHEET_HO_SO), taiSheet(SHEET_CA), taiSheet(SHEET_SALES)]);
    // Sales gửi trước và chờ máy chủ đọc xong (khoảng 1 phút), để lần dựng lại theo sheet Hồ sơ có đơn mới nhất. Lỗi Sales không chặn 2 sheet kia.
    if (sl) { try { await guiMayChu("/api/sales/dong-bo", sl, ai, { "X-Con-Ho-So": hs ? "1" : "0" }); } catch {} }
    if (!hs && !ca) return { loi: "Không tải được sheet Hồ sơ và Đăng ký ca. Kiểm tra Chrome đã đăng nhập đúng tài khoản Google có quyền xem sheet." };
    let loiCa = ca ? null : "Không tải được sheet Đăng ký ca.";
    if (ca) { const r = await guiMayChu("/api/ca/dong-bo", ca, ai, { "X-Con-Ho-So": hs ? "1" : "0" }); if (r.loi) loiCa = "Sheet Đăng ký ca: " + r.loi; }
    if (!hs) return { loi: "Không tải được sheet Hồ sơ." + (loiCa ? " " + loiCa : " Đăng ký ca vẫn cập nhật."), caXong: !loiCa };
    const j = await guiMayChu("/api/ho-so/dong-bo", hs, ai);
    return loiCa && !j.loi ? { ...j, loiCa } : j;
  } catch { return { loi: "Máy chủ Trợ lý chưa chạy, hoặc mất mạng khi tải sheet." }; }
  finally { dangTai = false; }
}
async function kiemDongBo() {
  const now = new Date(); if (now.getHours() < GIO_DONG_BO) return;
  const moc = new Date(now); moc.setHours(GIO_DONG_BO, 0, 0, 0);
  try {
    const t = await (await fetch(MAY_CHU + "/api/ho-so/dong-bo", { headers: { "X-Tro-Ly": "1" } })).json();
    const moi = (x) => x && new Date(x) >= moc;
    if (t.dang || (moi(t.lanCuoi) && moi(t.ca?.lanCuoi))) return;
    if (t.ca?.loiTu && !moi(t.ca?.lanCuoi) && moi(t.lanCuoi) && Date.now() - Date.parse(t.ca.loiTu) < 30 * 60e3) return;
    if (t.loiTu && Date.now() - Date.parse(t.loiTu) < 30 * 60e3) return;
  } catch { return; } // máy chủ chưa chạy thì thôi, giờ sau thử lại
  await dongBoHoSo("tự động");
}
chrome.alarms.create("dong-bo-ho-so", { periodInMinutes: 30 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "dong-bo-ho-so") kiemDongBo(); });
chrome.runtime.onStartup.addListener(kiemDongBo);
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== "dong-bo-ho-so" || sender.id !== chrome.runtime.id) return;
  dongBoHoSo(msg.ai).then(sendResponse);
  return true;
});
// 30/11: khung Trợ lý CSKH chép ảnh phiếu đánh giá (web Hồ sơ trên máy này) vào khay nhớ để người dán vào ô soạn. Chỉ đọc ảnh trong thư mục phieu/.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== "lay-anh" || sender.id !== chrome.runtime.id || !/^http:\/\/127\.0\.0\.1:8765\/phieu\/[^/]+\.png(\?[\w.-]*)?$/.test(String(msg.url || ""))) return;
  fetch(msg.url, { cache: "no-store" }).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.blob(); })
    .then((b) => new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }))
    .then((data) => sendResponse({ data })).catch((e) => sendResponse({ loi: String(e.message || e) }));
  return true;
});
