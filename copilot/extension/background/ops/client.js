// Local Copilot operations HTTP client and shared async helpers.
import { COPILOT_SERVER_URL } from "../api-proxy.js";

export const OPS_TAB_ID = "nen";

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function requestOpsApi(path, method = "GET", body) {
  try {
    const response = await fetch(COPILOT_SERVER_URL + path, {
      method,
      headers: {
        "X-Tro-Ly": "1",
        "content-type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response
      .json()
      .catch(() => ({ loi: "Máy chủ trả dữ liệu lạ" }));
    return response.ok ? data : { loi: data.loi || `Lỗi ${response.status}` };
  } catch {
    return { loi: "Máy chủ Trợ lý chưa chạy (npm run chay)" };
  }
}
