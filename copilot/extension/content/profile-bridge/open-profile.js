// Teacher panel: "Điền hồ sơ mới / gia hạn →" when the AI thinks this session is a material hand-over (27/11).
// Data travels via extension storage (one-time id), never in a URL.
// 14/12 thầy: reservations are done inside the panel (content/reservation/), so they no longer open the web.

import { callCopilotApi, sendExtensionMessage } from "../shared/api.js";
import { appState, queryPanel, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";

const listTaskCodes = (session) => (session?.data?.card?.phien_moi?.viec || []).map((item) => item.luong || item.nhom);

// Before the form exists (first render) the AI's own guess is used; afterwards what the teacher picked.
export function isReservationSession(session) {
  const task = session?.form?.tacVu ?? session?.data?.card?.phien_moi?.tac_vu ?? "";
  return /Bảo lưu/.test(task) || listTaskCodes(session).includes("BAO_LUU");
}

export function isHandoverSession(session) {
  if (isReservationSession(session)) return false;
  return /Gửi tài liệu/.test(session.form.tacVu) || listTaskCodes(session).includes("GUI_TL");
}

export function renderOpenProfileButton(session) {
  if (!isHandoverSession(session)) return "";
  const busy = session.profileHandoff?.busy;
  const hint = session.profileHandoff?.loi
    ? `<div class="muted error-text">${escapeHtml(session.profileHandoff.loi)}</div>`
    : `<div class="muted">Tự điền tên, Gmail, SĐT, mã khoá. Kiểm tra lại rồi mới lưu.</div>`;
  return `<div class="cta-wrap profile-cta"><button class="primary-btn" id="openProfileBtn"${busy ? " disabled" : ""}>${
    busy ? "Đang gom thông tin…" : "Điền hồ sơ mới / gia hạn →"
  }</button>${hint}</div>`;
}

async function handOffToProfileSite(session) {
  const conversationId = appState.activeConvId;
  const actionItems = session.data?.card?.phien_moi?.viec || [];
  session.profileHandoff = { busy: true };
  requestRender();

  const profile = await callCopilotApi(`/api/hoi-thoai/${encodeURIComponent(conversationId)}/ho-so`);
  if (profile.loi) {
    session.profileHandoff = { loi: profile.loi };
    if (conversationId === appState.activeConvId) requestRender();
    return;
  }
  const matchingItem = actionItems.find((item) => (item.luong || item.nhom) === "GUI_TL");
  const data = {
    ...profile,
    viec: "tl",
    troLy: matchingItem?.tom_tat || "",
    luc: Date.now(),
  };
  const response = await sendExtensionMessage({ type: "mo-ho-so", data });
  session.profileHandoff = response?.loi ? { loi: response.loi } : null;
  if (conversationId === appState.activeConvId) requestRender();
}

export function bindOpenProfileButton(session) {
  const button = queryPanel("#openProfileBtn");
  if (button) button.onclick = () => handOffToProfileSite(session);
}
