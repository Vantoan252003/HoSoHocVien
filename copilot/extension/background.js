// Cầu nối giữa khung Trợ lý trên Pancake và máy chủ Trợ lý trên máy này (127.0.0.1). Không giữ token, không giữ key.
const MAY_CHU = "http://127.0.0.1:8787";
// 28/11 tối: Cảnh báo vận hành đọc Pancake ngay ở phần nền (hẹn giờ mỗi phút), không cần tab robots.txt.
importScripts("van-hanh-nen.js");
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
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
