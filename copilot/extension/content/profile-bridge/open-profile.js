// Teacher panel: "Bảo lưu bên Hồ sơ học viên →" / "Điền hồ sơ mới / gia hạn →" when the AI thinks
// this session is a reservation or a material hand-over (27/11). Data travels via extension storage
// (one-time id), never in a URL.

import { callCopilotApi, sendExtensionMessage } from "../shared/api.js";
import { appState, queryPanel, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";

// "bl" = reservation, "tl" = new profile or renewal, null = no button.
export function getProfileTaskKind(form, actionItems) {
  const codes = actionItems.map((item) => item.luong || item.nhom);
  if (/Bảo lưu/.test(form.tacVu) || codes.includes("BAO_LUU")) return "bl";
  if (/Gửi tài liệu/.test(form.tacVu) || codes.includes("GUI_TL")) return "tl";
  return null;
}

export function renderOpenProfileButton(session) {
  const actionItems = session.data.card?.phien_moi?.viec || [];
  const kind = getProfileTaskKind(session.form, actionItems);
  if (!kind) return "";
  const busy = session.profileHandoff?.busy;
  const label = busy
    ? "Đang gom thông tin…"
    : kind === "bl"
      ? "Bảo lưu bên Hồ sơ học viên →"
      : "Điền hồ sơ mới / gia hạn →";
  const hint = session.profileHandoff?.loi
    ? `<div class="muted error-text">${escapeHtml(session.profileHandoff.loi)}</div>`
    : `<div class="muted">Tự điền tên, Gmail, SĐT, mã khoá. Kiểm tra lại rồi mới lưu.</div>`;
  return `<div class="cta-wrap profile-cta"><button class="primary-btn" id="openProfileBtn"${busy ? " disabled" : ""}>${label}</button>${hint}</div>`;
}

async function handOffToProfileSite(session) {
  const conversationId = appState.activeConvId;
  const card = session.data?.card || {};
  const actionItems = card.phien_moi?.viec || [];
  const kind = getProfileTaskKind(session.form, actionItems);
  session.profileHandoff = { busy: true };
  requestRender();

  const profile = await callCopilotApi(`/api/hoi-thoai/${encodeURIComponent(conversationId)}/ho-so`);
  if (profile.loi) {
    session.profileHandoff = { loi: profile.loi };
    if (conversationId === appState.activeConvId) requestRender();
    return;
  }
  const matchingItem = actionItems.find(
    (item) => (item.luong || item.nhom) === (kind === "bl" ? "BAO_LUU" : "GUI_TL"),
  );
  const data = {
    ...profile,
    viec: kind,
    troLy: matchingItem?.tom_tat || "",
    xungHo: card.xung_ho?.cap || "",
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
