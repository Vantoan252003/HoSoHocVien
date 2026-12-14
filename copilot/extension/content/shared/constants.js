// Pancake DOM selectors, session task taxonomy, and draft variant metadata.

export const PANCAKE_SELECTORS = {
  selectedRow: ".conversation-list-item.selected",
  conversationIdPattern: /^\d+_\d+$/,
  // 13/12: personal Zalo conversations in Pancake (pzl_u_…), read only for the Sales closing slip.
  zaloConversationIdPattern: /^pzl_u_\d+_\d+$/,
  rightColumn: ".info-view__wrapper",
  ordersSection: ".order-list",
  replyComposer: "#replyBoxComposer",
  // Right-column "Nhập ghi chú" textarea (Pancake DOM survey 17/11).
  customerNote: "#infoview-customer-note textarea#note-content, textarea#note-content",
  // Customer avatar at the top of the open message frame: class `customer-avatar-<customerId>`
  // follows the real frame (not the left list), so it proves which conversation is open.
  frameCustomerAvatar: "#messageCol .selected-customer [class*='customer-avatar-']",
  conversationSearchInput: "input.conversation-menu-search-input",
  conversationListItem: ".conversation-list-item",
  quickReplySuggestion: ".suggestions-list .suggestion-element",
  quickReplySuggestionRow: ".suggestion-row",
  messageList: ".message-list",
  pageMessage: ".media-message-from-page",
};

export const TASK_CODE_LABELS = {
  SUA_BAI: "Sửa bài",
  CHECK: "Check trình độ",
  TAM_SU: "Tâm sự",
  GIAI_DAP: "Giải đáp",
  XU_LY_VAN_DE: "Xử lý vấn đề",
  BAO_LUU: "Bảo lưu",
  GUI_TL: "Gửi tài liệu",
  RAU_RIA: "Râu ria",
};

export const SESSION_TASKS = [
  "Sửa bài",
  "Sửa bài + Tâm sự",
  "Sửa bài + Giải đáp / Xử lý vấn đề",
  "Tâm sự",
  "Giải đáp / Xử lý vấn đề",
  "Bảo lưu",
  "Gửi tài liệu",
  "Râu ria",
  "Check trình độ",
];

export const TONE_OPTIONS = [
  ["", "Tự động"],
  ["than", "Thân"],
  ["lich_su", "Lịch sự"],
  ["cang", "Nghiêm"],
];

export const DRAFT_VARIANT_LABELS = {
  A: "A · cũ",
  C: "C",
  "C+": "C + giọng mới",
  S: "Sổ thuốc",
  T: "Sửa bài",
};

export const OUTCOME_LABELS = {
  con_loi: "Còn lỗi",
  dat_luu_y: "Đạt, lưu ý",
  qua_bai: "Qua bài",
};

export const OUTCOME_TO_FLOW = {
  con_loi: 0,
  dat_luu_y: 1,
  qua_bai: 2,
};

export const QUICK_ASK_SUGGESTIONS = [
  "Đã bảo lưu mấy lần?",
  "Lỗi lặp nhiều nhất là gì?",
  "Lần đầu gặp lỗi này khi nào?",
];

export function getVisibleVariants(session) {
  const available = session.data?.banViet || ["A"];
  return available.includes("T") ? ["T"] : available;
}

// Package length in days incl. bonus weeks (ngay + fp), keyed by package code.
// MUST match copilot/data/luat-goi.json (shared package rules since 12/12, read by the server via lib/luat-goi.mjs).
// Kept as a copy because the content script cannot read that file yet; see MERGE-NOTES.md §5.
export const PACKAGE_DAYS = { "20W": 168, "12W": 98, "8W": 56 };
