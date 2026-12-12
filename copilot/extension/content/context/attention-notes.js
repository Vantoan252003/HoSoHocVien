// "Cần lưu ý" (Attention Notes) prioritization, severity ranking, life-event rules, and rendering.

import { daysAgoFromDmy, parseDateSortableNumber } from "../shared/dates.js";
import {
  escapeHtml,
  renderQuoteList,
  renderQuotesByCode,
  renderWeakSourcePill,
  truncateWords,
} from "../shared/dom.js";

const SEVERITY_RANK = { cao: 0, "vừa": 1, "nhẹ": 2 };
const PIN_WINDOW_DAYS = 30;
const POSITIVE_MILESTONE_TYPES = new Set([
  "Cột mốc/tin vui lớn",
  "Quay lại học/chuyển giai đoạn",
]);
const LIFE_EVENT_TYPES = new Set([
  "Tang/mất mát",
  "Gia đình/tình cảm",
  "Tâm lý/nản/áp lực",
  "Bảo lưu/tạm dừng",
  "Biến cố đời sống",
]);
const BEREAVEMENT_PATTERN =
  /qua đời|từ trần|tạ thế|đám tang|tang lễ|đám ma|mất đột ngột|bất ngờ mất|\bmất\b (mẹ|bố|cha|chồng|vợ|con trai|con gái|ông nội|ông ngoại|bà nội|bà ngoại|người thân)/i;

function getCategoryGroup(type) {
  if (POSITIVE_MILESTONE_TYPES.has(type)) return "Cột mốc";
  if (type === "Sức khoẻ/tai nạn/nhập viện") return "Sức khoẻ";
  if (LIFE_EVENT_TYPES.has(type)) return "Đời sống";
  if (type === "Khác") return "Khác";
  return "Dịch vụ";
}

const getStatusText = (item) => item.tinh_trang ?? item.trang_thai ?? "";
const isStillAffecting = (item) => /còn ảnh hưởng/i.test(getStatusText(item));
const isUnresolved = (item) =>
  !/xử lý xong|đã qua/i.test(getStatusText(item)) && !POSITIVE_MILESTONE_TYPES.has(item.loai);

function isBereavement(item) {
  return (
    item.loai === "Tang/mất mát" ||
    (!POSITIVE_MILESTONE_TYPES.has(item.loai) && BEREAVEMENT_PATTERN.test(item.tom_tat || ""))
  );
}

function isMajorLifeEvent(item) {
  const group = getCategoryGroup(item.loai);
  if (group !== "Đời sống" && group !== "Sức khoẻ" && !isBereavement(item)) {
    return false;
  }
  if (isBereavement(item)) return true;
  return (
    item.muc_do === "cao" &&
    ((item.daysAgo !== null && item.daysAgo <= 365) || !/đã qua/i.test(getStatusText(item)))
  );
}

function renderStatusPill(item) {
  if (POSITIVE_MILESTONE_TYPES.has(item.loai)) {
    return `<span class="pill pill-green">mốc đáng ghi nhận</span>`;
  }
  if (isBereavement(item)) {
    return `<span class="pill pill-red">nhớ lâu dài</span>`;
  }

  const statusText = getStatusText(item);
  const group = getCategoryGroup(item.loai);

  if (group !== "Dịch vụ" && group !== "Khác") {
    const label = /xử lý xong|đã qua/i.test(statusText)
      ? "đã qua"
      : /còn ảnh hưởng/i.test(statusText)
        ? "đang ảnh hưởng"
        : "chưa rõ";
    return `<span class="pill ${label === "đã qua" ? "pill-green" : "pill-red"}">${label}</span>`;
  }

  const isDone = /xử lý xong|đã qua/i.test(statusText);
  const label = /xử lý xong/i.test(statusText)
    ? "đã xử lý"
    : /đã qua/i.test(statusText)
      ? "đã qua"
      : /còn ảnh hưởng/i.test(statusText)
        ? "đang ảnh hưởng"
        : /đã xử lý/i.test(statusText)
          ? "chưa rõ đã xử lý dứt điểm"
          : "chưa rõ";

  return `<span class="pill ${isDone ? "pill-green" : "pill-red"}">${escapeHtml(label)}</span>`;
}

function renderSelectiveScanNote(scope) {
  if (!scope?.chonLoc) return "";
  return `<div class="muted" style="margin-top:3px" title="Học viên chat rất dài: Trợ lý chỉ gửi AI các đoạn có dấu hiệu (phàn nàn, tạm dừng, sức khoẻ, tin vui, tin dài…) để tiết kiệm chi phí. Chuyện chỉ nói ngầm ở phần còn lại có thể bị sót.">Phần chat cũ đọc chọn lọc: ${escapeHtml(scope.chonLoc.doc)}/${escapeHtml(scope.chonLoc.tong)} tin, quanh các đoạn có dấu hiệu.</div>`;
}

function getPriorityTier(item) {
  const isMediumOrHigh = (SEVERITY_RANK[item.muc_do] ?? 1) <= 1;
  if (isStillAffecting(item) && isMediumOrHigh) return 0;
  if (
    (isUnresolved(item) && isMediumOrHigh) ||
    (getCategoryGroup(item.loai) === "Dịch vụ" && item.muc_do === "cao") ||
    (POSITIVE_MILESTONE_TYPES.has(item.loai) && item.muc_do === "cao")
  ) {
    return 1;
  }
  return 2;
}

function prioritizeAttentionItems(data) {
  const card = data.card || {};
  const allItems = [
    ...(data.suCoCu || []).map((item) => ({ ...item, legacyQuotes: item.nguon })),
    ...(card.su_co || []).map((item) => ({ ...item, sourceCodes: item.nguon })),
  ].map((item) => ({ ...item, daysAgo: daysAgoFromDmy(item.ngay) }));

  const hasOngoingImpact = (item) =>
    isStillAffecting(item) ||
    (getCategoryGroup(item.loai) === "Dịch vụ" && item.muc_do === "cao");

  const recentOrActive = allItems
    .filter((item) => (item.daysAgo !== null && item.daysAgo <= PIN_WINDOW_DAYS) || hasOngoingImpact(item))
    .sort(
      (a, b) =>
        getPriorityTier(a) - getPriorityTier(b) ||
        String(b.lucGoc || parseDateSortableNumber(b.ngay) * 1e4).localeCompare(
          String(a.lucGoc || parseDateSortableNumber(a.ngay) * 1e4),
        ) ||
        (SEVERITY_RANK[a.muc_do] ?? 1) - (SEVERITY_RANK[b.muc_do] ?? 1),
    );

  const olderItems = allItems
    .filter((item) => !recentOrActive.includes(item))
    .sort(
      (a, b) =>
        parseDateSortableNumber(b.ngay) - parseDateSortableNumber(a.ngay) ||
        (SEVERITY_RANK[a.muc_do] ?? 1) - (SEVERITY_RANK[b.muc_do] ?? 1),
    );

  if (!recentOrActive.length) {
    const unresolvedIndex = olderItems.findIndex(
      (item) => isUnresolved(item) && (SEVERITY_RANK[item.muc_do] ?? 1) <= 1,
    );
    if (unresolvedIndex > 0) {
      olderItems.unshift(...olderItems.splice(unresolvedIndex, 1));
    }
  }

  const baseOrder = [...recentOrActive, ...olderItems];
  // Major life events lead (bereavement first), then the pinned order. Same kind: NEWEST first by the
  // source quote's time. thầy 21/11 (ca Hoang Hoang): collapsed view shows exactly ONE item, however many
  // major events exist; the rest go behind "Xem thêm".
  const newerFirst = (a, b) =>
    String(b.lucGoc || parseDateSortableNumber(b.ngay) * 1e4).localeCompare(
      String(a.lucGoc || parseDateSortableNumber(a.ngay) * 1e4),
    );
  const majorLifeEvents = allItems
    .filter(isMajorLifeEvent)
    .sort((a, b) => Number(isBereavement(b)) - Number(isBereavement(a)) || newerFirst(a, b));

  const ordered = [
    ...majorLifeEvents,
    ...baseOrder.filter((item) => !majorLifeEvents.includes(item)),
  ];

  return {
    ordered,
    recentOrActive,
    collapsedCount: Math.min(ordered.length, 1),
  };
}

function renderCoverageWarning(scope) {
  const bgError = scope.loiNen;
  if (!scope.daXemHet) {
    const retryTime = bgError?.thuLaiLuc
      ? ` Sẽ tự thử lại lúc ${escapeHtml(
          new Date(bgError.thuLaiLuc).toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        )}.`
      : "";
    return `<div style="background:#FAEEDA;color:#633806;border-radius:6px;padding:5px 7px;margin:2px 0 6px;font-weight:600">⚠ Chưa đọc đủ chat cũ trước ${escapeHtml(scope.chiTietTu)}: có thể còn chuyện quan trọng chưa hiện ở đây.${scope.dangDocCu ? " Trợ lý đang đọc (chạy nền), bấm ↻ sau ít phút." : ""}${bgError ? `<div style="font-weight:400;margin-top:2px">Lần đọc gần nhất bị lỗi: ${escapeHtml(bgError.loi)}${retryTime}</div>` : ""}</div>`;
  }
  if (scope.banCu) {
    const statusText = scope.dangDocCu
      ? "đang đọc lại bản mới"
      : bgError
        ? `đọc lại bản mới chưa được (${escapeHtml(bgError.loi)})`
        : "sẽ đọc lại bản mới";
    return `<div class="muted" style="margin:0 0 4px">Chat cũ (đến ${escapeHtml(scope.banCu.denNgay)}) đang dùng bản tóm trước đây; Trợ lý ${statusText}.</div>`;
  }
  return "";
}

export function renderAttentionNotes(session) {
  const data = session.data;
  const scope = data.phamVi;
  if (!scope) return "";

  const { ordered, recentOrActive, collapsedCount } = prioritizeAttentionItems(data);
  const unclassifiedSignals = data.dauHieuChuaXep || [];

  if (!ordered.length && !unclassifiedSignals.length && scope.loiLuuY) {
    return `<div class="card-block tone-amber" style="cursor:default"><div class="card-label">CHƯA KIỂM HẾT</div>${escapeHtml(scope.loiLuuY)}</div>`;
  }

  if (!ordered.length && !unclassifiedSignals.length) {
    if (scope.daXemHet) {
      return `<div class="note-text" style="padding-top:4px">Không thấy điều cần lưu ý trong toàn bộ ${escapeHtml(scope.tongTin)} tin (từ ${escapeHtml(scope.tuNgay)}).${renderSelectiveScanNote(scope)}</div>`;
    }
    const statusMessage = scope.dangDocCu
      ? `Trợ lý đang đọc phần chat cũ trước ${escapeHtml(scope.chiTietTu)} (chạy nền, học viên chat dài có thể mất vài phút). Bấm ↻ sau ít phút để xem đủ.`
      : `Trợ lý chưa xem chat trước ${escapeHtml(scope.chiTietTu)}, nên chưa biết học viên có chuyện gì cần lưu ý hay không.`;
    return `<div class="card-block tone-amber" style="cursor:default"><div class="card-label">CHƯA KIỂM HẾT</div>${statusMessage}${scope.loi ? `<div class="card-sub" style="margin-top:3px">${escapeHtml(scope.loi)}</div>` : ""}</div>`;
  }

  const visibleItems = session.showAllNotes ? ordered : ordered.slice(0, collapsedCount);
  const itemRowsHtml = visibleItems
    .map((item, index) => {
      const isExpanded = Boolean(session.expanded[`note-${index}`]);
      const relativeTime =
        item.daysAgo === null
          ? ""
          : item.daysAgo <= 0
            ? " · hôm nay"
            : ` · ${item.daysAgo} ngày trước`;
      const group = getCategoryGroup(item.loai);
      const tagClass =
        group === "Cột mốc"
          ? "note-tag-milestone"
          : group === "Dịch vụ"
            ? "note-tag-service"
            : "note-tag-life";
      const updatedSuffix = item.capNhat
        ? ` <span class="muted" title="Trạng thái cũ: ${escapeHtml(item.capNhat.truoc || "chưa rõ")}">· cập nhật ${escapeHtml(String(item.capNhat.luc || "").split(" ")[0].replace(/\/\d{4}$/, ""))}</span>`
        : "";
      const summaryText = isExpanded ? item.tom_tat : truncateWords(item.tom_tat);
      const summaryStyle =
        item.muc_do === "cao" && !POSITIVE_MILESTONE_TYPES.has(item.loai)
          ? ' style="font-weight:600"'
          : "";
      const adviceHtml =
        isExpanded && item.goi_y
          ? `<div class="card-sub" style="margin-top:3px;color:#633806"><b>Nên:</b> ${escapeHtml(item.goi_y)}</div>`
          : "";
      const quotesHtml = isExpanded
        ? item.legacyQuotes
          ? renderQuoteList(item.legacyQuotes)
          : renderQuotesByCode(session, item.sourceCodes)
        : "";
      const statusUpdateEvidenceHtml =
        isExpanded && item.capNhat?.nguon?.length
          ? `<div class="muted" style="margin-top:4px">Căn cứ cập nhật trạng thái:</div>${renderQuoteList(item.capNhat.nguon)}`
          : "";

      return `<div class="attention-item" data-note-index="${index}" title="${escapeHtml(item.loai)} · bấm để xem đầy đủ và câu gốc">
        <span class="note-tag ${tagClass}">${escapeHtml(group)}</span>
        <span class="muted">${escapeHtml(String(item.ngay).replace(/\/\d{4}$/, ""))}${escapeHtml(relativeTime)}</span>:
        <span${summaryStyle}>${escapeHtml(summaryText)}</span>
        ${renderStatusPill(item)}${updatedSuffix}${renderWeakSourcePill(item)}${adviceHtml}${quotesHtml}${statusUpdateEvidenceHtml}
      </div>`;
    })
    .join("");

  const remainingCount = ordered.length - collapsedCount + (unclassifiedSignals.length ? 1 : 0);
  const remainingRecentCount = recentOrActive.filter(
    (item) => !ordered.slice(0, collapsedCount).includes(item),
  ).length;
  const toggleMoreHtml =
    remainingCount > 0
      ? `<button type="button" class="icon-btn" id="toggleAllNotes" style="padding:0;min-height:20px">${
          session.showAllNotes
            ? "Thu gọn"
            : `Xem thêm ${remainingCount} mục${remainingRecentCount ? ` (${remainingRecentCount} trong 30 ngày qua)` : ""}`
        }</button>`
      : "";

  const unclassifiedHtml =
    unclassifiedSignals.length && session.showAllNotes
      ? `<div class="attention-item" data-note-index="signals"><span class="muted">Câu học viên có thể cần lưu ý, Trợ lý chưa xếp loại:</span> ${unclassifiedSignals
          .map((entry) => `${escapeHtml(entry.ngay)} (${entry.so} câu)`)
          .join(", ")}${
          session.expanded["note-signals"]
            ? renderQuoteList(unclassifiedSignals.flatMap((entry) => entry.mau))
            : ""
        }</div>`
      : "";

  const headerSuffix = !recentOrActive.length && ordered.length ? " · 30 ngày qua không có chuyện mới" : "";
  const blockTone = ordered.length && POSITIVE_MILESTONE_TYPES.has(ordered[0].loai) ? "tone-green" : "tone-red";
  const scanErrorHtml = scope.loiLuuY
    ? `<div class="card-sub" style="color:#854F0B;margin-top:3px">${escapeHtml(scope.loiLuuY)}</div>`
    : "";

  return `<div class="card-block ${blockTone}" style="cursor:default">
    <div class="card-label">CẦN LƯU Ý${escapeHtml(headerSuffix)}</div>
    ${renderCoverageWarning(scope)}
    ${itemRowsHtml}
    ${unclassifiedHtml}
    ${toggleMoreHtml}
    ${scanErrorHtml}
    ${renderSelectiveScanNote(scope)}
  </div>`;
}
