// Date field shown as day/month/year on every machine (thầy 15/12). A native <input type="date"> follows the
// browser language (month first on English Chrome), so people type in a text field; the native one stays
// invisible and only opens the calendar.

import { appState, queryPanel } from "./app-state.js";
import { isoToDmy, parseTypedDate } from "./dates.js";
import { escapeHtml } from "./dom.js";

const toText = (iso) => (iso ? isoToDmy(iso) : "");

export function renderDateField({ id, value = "", min = "" }) {
  const focused = appState.root?.activeElement;
  // The panel can redraw while someone is halfway through typing a day: keep those characters.
  const text = toText(value) || (focused?.id === id ? focused.value : "");
  return `<span class="date-field"><input id="${id}" inputmode="numeric" maxlength="10" autocomplete="off" placeholder="ngày/tháng" value="${escapeHtml(text)}"><button type="button" tabindex="-1" data-date-open="${id}" aria-label="Chọn trên lịch" title="Chọn trên lịch">📅</button><input type="date" lang="vi" tabindex="-1" aria-hidden="true" data-date-native="${id}" value="${escapeHtml(value)}"${min ? ` min="${min}"` : ""}></span>`;
}

// ISO day currently in the field, or "" while it is empty or not a date.
export const readDateField = (id) => parseTypedDate(queryPanel(`#${id}`)?.value, { leaving: true }) || "";

export function writeDateField(id, iso) {
  const input = queryPanel(`#${id}`);
  if (!input) return;
  input.value = toText(iso);
  input.removeAttribute("aria-invalid");
}

// `onChange(iso)` runs on every change; "" means "no valid day yet".
export function bindDateField(id, onChange = () => {}) {
  const input = queryPanel(`#${id}`);
  if (!input) return;
  const native = queryPanel(`[data-date-native="${id}"]`);
  input.oninput = () => {
    input.removeAttribute("aria-invalid");
    onChange(parseTypedDate(input.value) || "");
  };
  input.onchange = () => {
    const iso = parseTypedDate(input.value, { leaving: true });
    if (iso === null) input.setAttribute("aria-invalid", "true");
    else input.value = toText(iso);
    onChange(iso || "");
  };
  native.onchange = () => {
    if (!native.value) return;
    writeDateField(id, native.value);
    onChange(native.value);
  };
  queryPanel(`[data-date-open="${id}"]`).onclick = (event) => {
    event.preventDefault(); // the field sits inside a <label>
    native.value = readDateField(id);
    native.showPicker();
  };
}
