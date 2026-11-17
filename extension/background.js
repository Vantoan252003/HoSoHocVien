// Cầu nối giữa khung Trợ lý trên Pancake và máy chủ Trợ lý trên máy này (127.0.0.1). Không giữ token, không giữ key.
const MAY_CHU = "http://127.0.0.1:8787";
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== "api" || sender.id !== chrome.runtime.id) return;
  fetch(MAY_CHU + msg.path, {
    method: msg.method || "GET",
    headers: { "X-Tro-Ly": "1", "content-type": "application/json" },
    body: msg.body ? JSON.stringify(msg.body) : undefined,
  })
    .then(async (r) => {
      const j = await r.json().catch(() => ({ loi: "Máy chủ trả dữ liệu lạ" }));
      sendResponse(r.ok ? j : { loi: j.loi || "Lỗi " + r.status });
    })
    .catch(() => sendResponse({ loi: "Máy chủ Trợ lý chưa chạy trên máy này. Mở Terminal và chạy: npm run chay" }));
  return true; // trả lời bất đồng bộ
});
