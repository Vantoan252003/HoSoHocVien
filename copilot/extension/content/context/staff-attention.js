// "CẦN LƯU Ý" block for Sales and CSKH panels (thầy 29/11), same content as the teacher's context tab.
// Only read when the conversation belongs to a student with a Hồ sơ course code, so new leads are never sent to AI.

import { appState, getPanelMode, onPanelClick, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";
import { getStudentCourses } from "../profile-bridge/student-card.js";
import { renderAttentionNotes } from "./attention-notes.js";

const loadingHtml = `<div class="is-static card-block tone-gray"><div class="card-label">CẦN LƯU Ý</div><div class="muted">Đang đọc lịch sử chat… <b id="loadingTimer">0 giây</b></div></div>`;

export function renderStaffAttention() {
  const conversationId = appState.activeConvId;
  if (!conversationId || getPanelMode() === "gv") return "";
  if (!getStudentCourses(conversationId).length) return "";

  const session = appState.sessions.get(conversationId) ?? {};
  appState.sessions.set(conversationId, session);
  session.expanded ??= {};

  if (!session.data && !session.loading && !session.error) {
    appState.loadConversation(conversationId);
    return loadingHtml;
  }
  if (session.data) return renderAttentionNotes(session);
  if (session.loading) return loadingHtml;
  return `<div class="is-static card-block tone-gray"><div class="card-label">CẦN LƯU Ý</div><div class="muted error-text">${escapeHtml(session.error)}</div><button class="link-btn" id="retryStaffAttentionBtn">Thử lại</button></div>`;
}

export function bindStaffAttention() {
  const conversationId = appState.activeConvId;
  const session = conversationId && getPanelMode() !== "gv" ? appState.sessions.get(conversationId) : null;
  if (!session) return;
  onPanelClick("[data-note-index]", (element, event) => {
    if (event.target.closest(".quotes")) return;
    const key = `note-${element.dataset.noteIndex}`;
    session.expanded[key] = !session.expanded[key];
    requestRender();
  });
  onPanelClick("#toggleAllNotes", () => {
    session.showAllNotes = !session.showAllNotes;
    requestRender();
  });
  onPanelClick("#retryStaffAttentionBtn", () => {
    session.error = null;
    appState.loadConversation(conversationId);
  });
}
