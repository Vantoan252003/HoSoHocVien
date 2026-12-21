// Signed-out panel: 6-digit code form (shared with the shift-registration web) + pilot list of test codes.

import { callCopilotApi } from "../shared/api.js";
import { appState, queryPanel } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";
import { authState, submitLoginCode } from "./session.js";

// Pilot build only: codes grouped by team (GV, CSKH, Sales, Quản lý), click to fill. Production has no such list.
// groups: null = not asked yet (or the last ask failed), [] = the server said "no list" (web HIEN_MA_THU off).
const testCodes = { groups: null, isOpen: false, asking: false, retryMs: 0, retryTimer: null };
const RETRY_FIRST_MS = 3000;
const RETRY_MAX_MS = 60000;

// 20/12 BÍ THƯ: a failed call (8787 restarting, extension just updated) must not be remembered as "no list".
// Ask again later, waiting longer each time so a restarting server is not hammered.
function askTestCodes() {
  testCodes.asking = true;
  callCopilotApi("/api/ma-thu").then((response) => {
    testCodes.asking = false;
    if (!response?.loi && Array.isArray(response?.nhom)) {
      testCodes.groups = response.nhom;
      testCodes.retryMs = 0;
    } else {
      testCodes.retryMs = Math.min(testCodes.retryMs ? testCodes.retryMs * 2 : RETRY_FIRST_MS, RETRY_MAX_MS);
      clearTimeout(testCodes.retryTimer);
      testCodes.retryTimer = setTimeout(() => {
        testCodes.retryTimer = null;
        renderTestCodes();
      }, testCodes.retryMs);
    }
    renderTestCodes();
  });
}

export function renderSignedOutPanel(headerHtml) {
  if (authState.checking) {
    return `${headerHtml}<p class="note-text">Đang kiểm đăng nhập…</p>`;
  }
  const disabled = authState.submitting ? " disabled" : "";
  return `${headerHtml}
    <form class="login-form" id="loginForm">
      <div class="field-label" title="Dùng chung mã Đăng ký ca">Mã đăng nhập</div>
      <input id="loginCodeInput" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••••"${disabled}>
      ${authState.error ? `<div class="error-text">${escapeHtml(authState.error)}</div>` : ""}
      <button class="primary-btn"${disabled}>${authState.submitting ? "Đang kiểm…" : "Vào"}</button>
    </form>
    <div id="testCodes" class="test-codes"></div>`;
}

function renderTestCodes() {
  const holder = queryPanel("#testCodes");
  if (!holder) return;
  if (!testCodes.groups) {
    if (!testCodes.asking && !testCodes.retryTimer) askTestCodes();
    return;
  }
  if (!testCodes.groups.length) return;

  holder.innerHTML = `<details class="test-codes-box"${testCodes.isOpen ? " open" : ""}>
    <summary>Bản thử: mã của từng người</summary>
    ${testCodes.groups
      .map(
        (group) => `<div class="test-codes-role">${escapeHtml(group.ten)}</div>
        <div class="test-codes-grid">${group.ds
          .map(
            (person) =>
              `<button type="button" data-test-code="${escapeHtml(person.ma)}"><span>${escapeHtml(person.ten)}</span><span class="test-code">${escapeHtml(person.ma)}</span></button>`,
          )
          .join("")}</div>`,
      )
      .join("")}
    <div class="mt-6 muted">Bấm một dòng để điền mã. Bản thật không có ô này.</div>
  </details>`;

  holder.querySelector("details").ontoggle = (event) => {
    testCodes.isOpen = event.target.open;
  };
  holder.querySelectorAll("[data-test-code]").forEach((button) => {
    button.onclick = () => {
      const input = queryPanel("#loginCodeInput");
      if (input) {
        input.value = button.dataset.testCode;
        input.focus();
      }
    };
  });
}

export function bindSignedOutPanel() {
  const input = queryPanel("#loginCodeInput");
  if (input && !authState.submitting) setTimeout(() => input.focus(), 0);
  const form = queryPanel("#loginForm");
  if (form) {
    form.onsubmit = (event) => {
      event.preventDefault();
      submitLoginCode(input.value.trim());
    };
  }
  renderTestCodes();
}

export function renderUserButton() {
  const user = appState.user;
  return `<button class="icon-btn" id="logoutBtn" title="${escapeHtml(user.ten)} · ${escapeHtml(user.id)} · ${escapeHtml(user.tenVai)}. Bấm để thoát">${escapeHtml(user.ten)}</button>`;
}
