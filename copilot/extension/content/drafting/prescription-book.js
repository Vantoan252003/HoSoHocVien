// Shared prescription-book catalog loader, piece/gallery matchers, and hand-error prioritization.

import { callCopilotApi } from "../shared/api.js";
import { escapeHtml, normalizeVietnamese } from "../shared/dom.js";

export const HAND_TECHNIQUE_ERRORS = ["gay_ngon", "co_tay", "chia_ngon", "gong_tay"];

export const STEP_GROUPS = {
  che: ["nguyen_nhan", "tran_an"],
  ly_do: ["vi_sao"],
  sua: ["song_song", "cach_tap", "lieu"],
};

export const OUTCOME_GROUPS = {
  con_loi: ["nguyen_nhan", "vi_sao", "cach_tap", "lieu", "tran_an"],
  dat_luu_y: ["song_song", "vi_sao", "cach_tap", "lieu", "tran_an"],
  qua_bai: [],
};

let cachedCatalog = null;
let isLoadingCatalog = false;

export function getPrescriptionBook() {
  return cachedCatalog;
}

export function ensurePrescriptionBookLoaded(onLoaded, onError) {
  if (cachedCatalog || isLoadingCatalog) return;
  isLoadingCatalog = true;
  callCopilotApi("/api/so-thuoc").then((response) => {
    isLoadingCatalog = false;
    if (!response.loi) {
      cachedCatalog = response;
    } else if (onError) {
      onError(response.loi);
    }
    if (onLoaded) onLoaded();
  });
}

export function findPieceInBook(pieceName, checkAmbiguous = false) {
  const normalized = normalizeVietnamese(pieceName);
  if (normalized.length < 3 || !cachedCatalog) return null;

  const getNames = (piece) => [piece.ten, ...(piece.ten_khac || [])].map(normalizeVietnamese);
  const exactMatches = cachedCatalog.bai.filter((piece) => getNames(piece).includes(normalized));
  const candidates = exactMatches.length
    ? exactMatches
    : cachedCatalog.bai.filter((piece) =>
        getNames(piece).some(
          (name) => name.length >= 4 && (name.includes(normalized) || normalized.includes(name)),
        ),
      );

  if (checkAmbiguous) return candidates.length > 1;
  return candidates.length === 1 ? candidates[0] : null;
}

export function prioritizeSelectedErrors(errors, manualPrimaryCode = "") {
  const list = [...(errors || [])];
  if (list.length < 2) {
    return { items: list, autoPromotedHandError: false };
  }

  const moveToFront = (index) => {
    const [picked] = list.splice(index, 1);
    list.unshift(picked);
  };

  const manualIndex = list.findIndex((item) => item.ma === manualPrimaryCode);
  if (manualPrimaryCode && manualIndex >= 0) {
    moveToFront(manualIndex);
    return { items: list, autoPromotedHandError: false };
  }

  const handErrorIndex = list.findIndex((item) => HAND_TECHNIQUE_ERRORS.includes(item.ma));
  if (handErrorIndex > 0 && !HAND_TECHNIQUE_ERRORS.includes(list[0].ma)) {
    moveToFront(handErrorIndex);
    return { items: list, autoPromotedHandError: true };
  }

  return { items: list, autoPromotedHandError: false };
}

export function getGalleryClipsByError(errorCode) {
  return (cachedCatalog?.gallery || []).filter(
    (clip) => !(clip.bai || []).length && (clip.loi || []).includes(errorCode),
  );
}

export function getGalleryClipsByPiece(pieceNames) {
  const normalizedTargets = pieceNames.map(normalizeVietnamese).filter(Boolean);
  return (cachedCatalog?.gallery || []).filter((clip) =>
    (clip.bai || []).some((piece) => {
      const normalizedPiece = normalizeVietnamese(piece);
      return normalizedPiece && normalizedTargets.some((target) => target.includes(normalizedPiece));
    }),
  );
}

export function formatSourceTooltip(sources, teacherLines) {
  return escapeHtml(
    [
      ...(teacherLines || []).map((line) => `Thầy nói: “${line.q}” (${line.n})`),
      sources?.length ? `Nguồn: ${sources.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

export function renderCheckOption(attrName, value, checked, label, sources, teacherLines) {
  return `<label class="check-option" title="${formatSourceTooltip(sources, teacherLines)}">
    <input type="checkbox" ${attrName}="${escapeHtml(value)}" ${checked ? "checked" : ""}>
    <span>${escapeHtml(label)}</span>
  </label>`;
}
