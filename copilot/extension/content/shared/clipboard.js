// Clipboard helpers: copy plain text, or copy an evaluation-sheet image fetched by the background worker.
/* global ClipboardItem */

import { sendExtensionMessage } from "./api.js";

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(",");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: /:(.*?);/.exec(header)?.[1] || "image/png" });
}

// Evaluation sheet image (web Hồ sơ on this machine) → clipboard; the person pastes it with Ctrl+V.
export async function copyImageFromProfileSite(url) {
  const blobPromise = sendExtensionMessage({ type: "lay-anh", url }).then((response) => {
    if (!response?.data) throw new Error(response?.loi || "Không tải được ảnh");
    return dataUrlToBlob(response.data);
  });
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blobPromise })]);
    return "Đã chép ảnh phiếu. Bấm vào ô soạn rồi Ctrl+V (Cmd+V).";
  } catch (error) {
    return `Chưa chép được ảnh: ${String(error.message || error).slice(0, 60)}`;
  }
}
