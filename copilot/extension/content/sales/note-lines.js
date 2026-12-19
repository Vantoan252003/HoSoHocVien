// 19/12 thầy câu 28 (BÍ THƯ chốt): the order note is several lines, each with a type (Vận đơn / Thanh toán / Đơn - học / Khác).
// It is where Sales talks to the shipping side, replacing the note column of the Sales sheet: closing slip → Tạo hồ sơ → web Sales.
// The server guesses the type of each line (loaiGhiChu in server/ghi-chu-don.mjs); Sales can change it. "Tự xếp" = let the server pick.
// Used by the closing slip (Page nhỏ / Zalo) and the main-page Tạo hồ sơ form.

import { onPanelClick, queryPanel, queryPanelAll, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";

export const NOTE_TYPES = [["", "Tự xếp"], ["van-don", "Vận đơn"], ["thanh-toan", "Thanh toán"], ["don-hoc", "Đơn - học"], ["khac", "Khác"]];
export const MAX_NOTE_LINES = 8; // same cap as the server (SO_DONG_GHI_CHU)
const TYPE_LABEL = Object.fromEntries(NOTE_TYPES);

/** Note lines of a slip / proposal / form. A slip closed before 19/12 only has the joined text ⇒ one line, type left to the server. */
export function noteLinesOf(source) {
  if (Array.isArray(source?.ghiChuDong)) return source.ghiChuDong.map((line) => ({ loai: TYPE_LABEL[line?.loai] ? line.loai : "", noiDung: String(line?.noiDung ?? "") }));
  const text = String(source?.ghiChu ?? "").trim();
  return text ? [{ loai: "", noiDung: text }] : [];
}

/** Lines worth sending: text trimmed, empty lines dropped. */
export const filledNoteLines = (lines) => (lines || []).map((line) => ({ loai: line.loai || "", noiDung: String(line.noiDung ?? "").replace(/\s+/g, " ").trim() })).filter((line) => line.noiDung);

/** Joined text, for older servers and for comparing two slips. */
export const noteText = (lines) => filledNoteLines(lines).map((line) => line.noiDung).join("; ");

/** Read-only rows [label, text] for a closed slip: the label is the type ("Khác" / unknown shows as "Ghi chú"). */
export const noteSummaryRows = (lines) =>
  filledNoteLines(lines).map((line) => [line.loai && line.loai !== "khac" ? TYPE_LABEL[line.loai] : "Ghi chú", line.noiDung]);

/** One row per line plus one empty row to type a new line (until the cap). */
export function renderNoteLines(prefix, lines) {
  const shown = [...(lines || [])];
  if (shown.length < MAX_NOTE_LINES && (!shown.length || String(shown[shown.length - 1].noiDung ?? "").trim())) shown.push({ loai: "", noiDung: "" });
  return `<div class="note-lines" id="${prefix}Lines">${shown
    .map((line, index) => {
      const options = NOTE_TYPES.map(([value, label]) => `<option value="${value}"${(line.loai || "") === value ? " selected" : ""}>${label}</option>`).join("");
      const remove = index < (lines || []).length ? `<button type="button" class="note-line-remove" data-note-remove="${prefix}:${index}" title="Bỏ dòng này" style="width:auto;min-height:26px;padding:0 8px">✕</button>` : "";
      return `<div class="note-line" style="display:flex;gap:4px;align-items:center;margin-bottom:4px">
        <select id="${prefix}Type${index}" data-note-index="${index}" style="width:auto;flex:none">${options}</select>
        <input id="${prefix}Text${index}" data-note-index="${index}" value="${escapeHtml(line.noiDung || "")}" style="flex:1;min-width:0">${remove}</div>`;
    })
    .join("")}</div>`;
}

/** Reads every row on screen into owner[key] (called with the other boxes before Chốt / Tạo hồ sơ). Empty rows are dropped. */
export function readNoteLines(owner, key, prefix) {
  const read = [];
  for (let index = 0; index <= MAX_NOTE_LINES; index++) {
    const text = queryPanel(`#${prefix}Text${index}`);
    if (!text) break;
    read.push({ loai: queryPanel(`#${prefix}Type${index}`)?.value || "", noiDung: text.value });
  }
  if (read.length) owner[key] = read.filter((line) => String(line.noiDung ?? "").trim());
}

/** Keeps owner[key] (the lines) in step with what Sales types or picks; ✕ drops a line. */
export function bindNoteLines(owner, key, prefix, onChange) {
  const lines = () => (owner[key] ||= []);
  const lineAt = (index) => {
    const list = lines();
    while (list.length <= index) list.push({ loai: "", noiDung: "" });
    return list[index];
  };
  queryPanelAll(`[id^="${prefix}Text"][data-note-index]`).forEach((element) => {
    element.addEventListener("input", () => {
      const index = Number(element.dataset.noteIndex), isNew = index >= lines().length;
      lineAt(index).noiDung = element.value;
      onChange?.();
      // first letter in the empty row ⇒ redraw so a new empty row appears (focus and caret come back after the redraw)
      if (isNew && element.value.trim() && lines().length < MAX_NOTE_LINES) requestRender();
    });
  });
  queryPanelAll(`[id^="${prefix}Type"][data-note-index]`).forEach((element) => {
    element.addEventListener("change", () => {
      lineAt(Number(element.dataset.noteIndex)).loai = element.value;
      onChange?.();
    });
  });
  onPanelClick(`[data-note-remove^="${prefix}:"]`, (element) => {
    lines().splice(Number(element.dataset.noteRemove.split(":")[1]), 1);
    onChange?.();
    requestRender();
  });
}
