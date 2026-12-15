// Safe HTML escaping, text normalization, and source-quote rendering utilities.

const HTML_ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"]/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

export function normalizeVietnamese(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function truncateWords(text, maxLength = 120) {
  const raw = String(text);
  if (raw.length <= maxLength) return raw;
  return `${raw.slice(0, maxLength).replace(/\s+\S*$/, "")}…`;
}

export function getSpeakerLabel(role) {
  // 15/12 thầy chốt: không xưng hô với nhân viên; "học viên" viết đủ.
  if (role === "gv") return "GV";
  if (role === "note") return "Ghi chú";
  return "Học viên";
}

export function renderWeakSourcePill(item) {
  if (!item?.nguonYeu) return "";
  return `<span class="pill pill-warn" title="Câu gốc kèm theo không khớp rõ với nội dung này">chưa khớp nguồn</span>`;
}

export function renderQuoteList(items) {
  const rows = (items || []).map(
    (entry) =>
      `<div><span class="muted">${escapeHtml(entry.t)} · ${getSpeakerLabel(entry.vai)}:</span> ${escapeHtml(entry.text)}</div>`,
  );
  if (!rows.length) {
    // 15/12 Uỷ ban bản 2: keep the line, an empty box looks broken.
    return `<div class="quotes">Không có câu gốc kèm theo.</div>`;
  }
  return `<div class="quotes">${rows.join("")}</div>`;
}

export function renderQuotesByCode(session, sourceCodes) {
  const sources = session.data?.nguon || {};
  const entries = (sourceCodes || []).map((code) => sources[code]).filter(Boolean);
  return renderQuoteList(entries);
}
