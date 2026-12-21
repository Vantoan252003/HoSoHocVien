// Form pieces shared by the closing slip (closing-slip.js) and the main-page Tạo hồ sơ form (panel.js):
// a field row that turns red when a required field is empty, and the "Xưng hô" field.
// 14/12 12:37 thầy: on the small page / Zalo the pronoun is chosen once, on the slip ⇒ both forms use this same field.

import { appState, onPanelClick, queryPanel, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";
import { isCustomPronoun, isPronounUnsure } from "./handover-flow.js";
import { isPronounInvalid, normalizePronoun, PRONOUNS } from "./templates.js";

// `field` = name of a required field (adds the star); `reminder` = text under the field, which is then red.
export const fieldRow = (label, valueHtml, field = "", reminder = "") =>
  `<div class="field-row${reminder ? " is-missing" : ""}"${field ? ` data-field="${field}"` : ""}><div class="field-label">${label}${
    field ? `<span class="field-required" aria-hidden="true">*</span>` : ""
  }</div><div>${valueHtml}${reminder ? `<div class="field-reminder" role="alert">${escapeHtml(reminder)}</div>` : ""}</div></div>`;

// Scrolls only the Trợ lý panel when it can, so Pancake's own columns do not jump.
export function scrollToField(element) {
  const panelEl = queryPanel("#panel");
  if (!element || !panelEl) return;
  if (panelEl.scrollHeight > panelEl.clientHeight + 1) {
    const top = panelEl.scrollTop + element.getBoundingClientRect().top - panelEl.getBoundingClientRect().top;
    panelEl.scrollTop = Math.max(0, top - 70);
  } else element.scrollIntoView({ block: "nearest" });
}

// `form` = the slip form or the hand-over flow. Fields: xung (the word), xungTu (where the guess came from, "" = picked by a
// person), xungKhac ("khác" chosen), xungNguoi (picked by a person ⇒ no guess replaces it), xungPhieu (came from the slip).
// 13/12 tối thầy chốt: drop-down of 10 pronouns + "khác" (free text).
// `reminder` = the red line under the field; when it shows, the grey hint is not repeated (15/12 Uỷ ban).
export function renderPronounField(form, reminder = "") {
  const field = isCustomPronoun(form)
    ? `<div class="pronoun-custom"><input id="pronounCustomInput" value="${escapeHtml(typedPronoun(form))}" maxlength="20" placeholder="gõ cách xưng hô"><button id="pronounListBtn" title="Chọn từ danh sách" aria-label="Chọn từ danh sách">▾</button></div>`
    : `<select id="pronounSelect"><option value="">— chọn —</option>${PRONOUNS.map(
        (pronoun) => `<option value="${pronoun}"${form.xung === pronoun ? " selected" : ""}>${pronoun}</option>`,
      ).join("")}<option value="khác">khác</option></select>`;
  // Uỷ ban lượt 26c: câu đỏ "Bấm “đúng” hoặc chọn lại" mà nút "đúng" lại mất ⇒ khi đang nhắc, chỉ giữ NÚT "đúng" (không lặp chữ "đoán từ …").
  const hint = !reminder ? renderPronounHint(form) : form.xung && isPronounUnsure(form) && !isPronounInvalid(form.xung) ? PRONOUN_OK_BUTTON : "";
  return `${field}<div class="muted" id="pronounHint">${hint}</div>`;
}

// Gia hạn: xưng hô lấy theo phiếu chốt mà hồ sơ đang ghi khác.
const slipPronounDiffers = (form) => Boolean(form.phieu?.goc?.phieu?.xung && form.xungHS && form.xungHS !== form.xung);
// Uỷ ban lượt 32: chữ đỏ chỉ khi Gia hạn (câu 27 nói về gia hạn); Học viên mới giữ dòng chữ mờ như trước.
export const pronounDiffersFromProfile = (form) => Boolean(form.gh) && slipPronounDiffers(form);

const PRONOUN_OK_BUTTON = `<button class="link-btn" id="pronounOkBtn">đúng</button>`;

function renderPronounHint(form) {
  if (!form.xung) return "";
  if (isPronounInvalid(form.xung)) return "chỉ gồm chữ, tối đa 20 ký tự";
  if (isPronounUnsure(form)) return `đoán từ ${escapeHtml(form.xungTu)} · ${PRONOUN_OK_BUTTON}`;
  // The slip wins over what Hồ sơ has saved, so Sales must see that the two differ.
  // 19/12 thầy (câu 27): "theo phiếu, nhưng có cảnh báo" ⇒ chữ đỏ, không còn là chữ mờ.
  if (pronounDiffersFromProfile(form)) return `<span class="error-text">⚠ khác hồ sơ đang ghi: ${escapeHtml(form.xungHS)}</span>`;
  if (slipPronounDiffers(form)) return `hồ sơ đang ghi: ${escapeHtml(form.xungHS)}`;
  return "";
}

// `readInputs` keeps what is typed in the other fields before a re-render.
export function bindPronounField(form, readInputs) {
  const setPronoun = (pronoun, custom) => {
    form.xung = pronoun;
    form.xungKhac = custom;
    form.xungTu = "";
    form.xungNguoi = true;
    form.xungPhieu = false;
    form.sua = null; // messages edited for the old pronoun
  };
  onPanelClick("#pronounOkBtn", () => {
    readInputs();
    form.xungTu = "";
    form.xungNguoi = true;
    requestRender();
  });
  const select = queryPanel("#pronounSelect");
  if (select) {
    select.onchange = () => {
      readInputs();
      const custom = select.value === "khác";
      setPronoun(custom ? "" : select.value, custom);
      requestRender();
      if (custom) focusPronounInput();
    };
  }
  const input = queryPanel("#pronounCustomInput");
  if (input) {
    input.oninput = () => {
      setPronoun(normalizePronoun(input.value), true);
      form.xungGo = input.value; // as typed, trailing space included (16/12 Uỷ ban ô gõ, mục 4c)
      const hint = queryPanel("#pronounHint"); // no re-render while typing
      if (hint) hint.innerHTML = renderPronounHint(form);
    };
  }
  onPanelClick("#pronounListBtn", () => {
    readInputs();
    setPronoun("", false);
    requestRender();
  });
}

// 15/12 Uỷ ban đợt 2: keepTyped / rememberTyping were made here first; they now live in shared/typing-guard.js for every panel.
export { keepTyped, rememberTyping } from "../shared/typing-guard.js";

// 16/12 Uỷ ban ô gõ, mục 4c: the box was redrawn from the cleaned pronoun ("chị", no trailing space), so a redraw right
// after a space glued the next word on ("chịLan"). The box shows what was typed as long as it still means the same pronoun.
export const typedPronoun = (form) =>
  form.xungGo != null && normalizePronoun(form.xungGo) === (form.xung || "") ? form.xungGo : form.xung || "";
export const isTypingPronoun = () => appState.root?.activeElement?.id === "pronounCustomInput";
export function focusPronounInput() {
  const input = queryPanel("#pronounCustomInput");
  if (!input) return;
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}
