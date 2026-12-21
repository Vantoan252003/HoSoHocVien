// Date field shown as day/month/year on every machine (thầy 15/12). A native <input type="date"> follows the
// browser language (month first on English Chrome), so people type in a text field or pick on our own calendar.
// The calendar is drawn here, not by Chrome: on Pancake the native one did not open from the 📅 button.

import { appState, queryPanel } from "./app-state.js";
import { isoToDmy, listMonthCells, parseTypedDate, shiftMonth, todayIsoVN } from "./dates.js";
import { escapeHtml } from "./dom.js";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const POPUP_WIDTH = 232;
const POPUP_HEIGHT = 262;
const toText = (iso) => (iso ? isoToDmy(iso) : "");

export function renderDateField({ id, value = "", min = "" }) {
  const focused = appState.root?.activeElement;
  // The panel can redraw while someone is halfway through typing a day: keep those characters.
  // 15/12 Uỷ ban đợt 2 mục 12: "20/12" being typed already means 20/12 of this year; do not turn it into "20/12/2026"
  // under the person's hand (they may still type another year).
  const typing = focused?.id === id ? focused.value : null;
  const text = typing != null && (!value || [parseTypedDate(typing), parseTypedDate(typing, { leaving: true })].includes(value)) ? typing : toText(value);
  return `<span class="date-field"><input id="${id}" inputmode="numeric" maxlength="10" autocomplete="off" placeholder="dd/mm/yyyy" value="${escapeHtml(text)}"><button type="button" tabindex="-1" data-date-open="${id}" data-date-min="${min}" aria-label="Chọn trên lịch" title="Chọn trên lịch">📅</button></span>`;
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
  input.oninput = () => {
    input.removeAttribute("aria-invalid");
    onChange(parseTypedDate(input.value) || "");
  };
  let readText = null; // the text last read on leaving the field
  input.onchange = () => {
    const iso = parseTypedDate(input.value, { leaving: true });
    if (iso === null) input.setAttribute("aria-invalid", "true");
    else input.value = toText(iso);
    readText = input.value;
    onChange(iso || "");
  };
  // 15/12 Uỷ ban đợt 2 mục 4: after a redraw the field is new; leaving it with "5/1" fires no "change" (the text did not
  // change since it was focused), so the short day was never read. Leaving always reads it.
  input.onblur = () => {
    if (input.value !== readText && input.value.trim() && parseTypedDate(input.value) !== parseTypedDate(input.value, { leaving: true })) input.onchange();
  };
  const button = queryPanel(`[data-date-open="${id}"]`);
  button.onclick = (event) => {
    event.preventDefault(); // the field sits inside a <label>
    event.stopPropagation();
    if (calendar?.id === id) closeCalendar();
    else openCalendar({ id, min: button.dataset.dateMin, anchor: input.getBoundingClientRect(), onChange });
  };
}

// ---------------------------------------------------------------- calendar (one at a time)
// Lives next to the panel in the shadow root: a panel redraw does not close it and the panel edge does not cut it.
let calendar = null; // { id, min, conv, month, element, onChange }

export function renderCalendar({ month, selected = "", today = "", min = "" }) {
  const [year, number] = month.split("-");
  const days = listMonthCells(month)
    .map((iso) => {
      if (!iso) return "<span></span>";
      const marks = `${iso === selected ? ' aria-pressed="true"' : ""}${iso === today ? ' class="is-today"' : ""}${min && iso < min ? " disabled" : ""}`;
      return `<button type="button" data-day="${iso}" aria-label="${isoToDmy(iso)}"${marks}>${Number(iso.slice(8))}</button>`;
    })
    .join("");
  return `<div class="date-popup-head"><button type="button" data-month-step="-1" aria-label="Tháng trước">‹</button><b>Tháng ${Number(number)}/${year}</b><button type="button" data-month-step="1" aria-label="Tháng sau">›</button></div>
    <div class="date-popup-days">${WEEKDAYS.map((name) => `<i>${name}</i>`).join("")}${days}</div>`;
}

function openCalendar({ id, min, anchor, onChange }) {
  closeCalendar();
  const element = document.createElement("div");
  element.className = "date-popup";
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-label", "Chọn ngày");
  // Below the field; above it when the screen ends there; never outside the window.
  const below = anchor.bottom + 4;
  const top = below + POPUP_HEIGHT > innerHeight ? Math.max(4, anchor.top - POPUP_HEIGHT - 4) : below;
  element.style.top = `${top}px`;
  element.style.left = `${Math.max(4, Math.min(anchor.left, innerWidth - POPUP_WIDTH - 8))}px`;
  calendar = { id, min, onChange, element, conv: appState.activeConvId, month: (readDateField(id) || todayIsoVN()).slice(0, 7) };
  element.onclick = onCalendarClick;
  appState.root.append(element);
  drawCalendar();
  appState.root.addEventListener("scroll", closeCalendar, true); // the field moved away from under it
  document.addEventListener("pointerdown", closeFromOutside, true);
  document.addEventListener("keydown", closeOnEscape, true);
}

function drawCalendar() {
  calendar.element.innerHTML = renderCalendar({ month: calendar.month, selected: readDateField(calendar.id), today: todayIsoVN(), min: calendar.min });
}

export function closeCalendar() {
  calendar?.element.remove();
  calendar = null;
  appState.root?.removeEventListener("scroll", closeCalendar, true);
  document.removeEventListener("pointerdown", closeFromOutside, true);
  document.removeEventListener("keydown", closeOnEscape, true);
}

function onCalendarClick(event) {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.monthStep) {
    calendar.month = shiftMonth(calendar.month, Number(button.dataset.monthStep));
    drawCalendar();
    return;
  }
  const { id, conv, onChange } = calendar;
  closeCalendar();
  if (conv !== appState.activeConvId || !queryPanel(`#${id}`)) return; // another student is open now
  writeDateField(id, button.dataset.day);
  onChange(button.dataset.day);
}

function closeFromOutside(event) {
  const path = event.composedPath();
  // The 📅 button of the same field closes it by itself.
  if (!path.includes(calendar?.element) && !path.some((node) => node.dataset?.dateOpen === calendar?.id)) closeCalendar();
}

function closeOnEscape(event) {
  if (event.key === "Escape") closeCalendar();
}
