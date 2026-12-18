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
  // 18/12 (đánh dấu chưa đọc khi rời): dấu chưa đọc của dòng cột trái. Uỷ ban lượt 12 đọc trên Pancake thật (Page nhỏ):
  // dòng chưa đọc có lớp "unread" ngay trên .conversation-list-item (khớp seen=false của API cả 10 dòng). Dự phòng: chấm đỏ
  // có số (pancake-dom.js hasRedCountBadge). .tro-ly-thu-chua-doc chỉ có trên trang thử của Uỷ ban.
  unreadRowMarker: ".conversation-list-item.unread, .tro-ly-thu-chua-doc",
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

// Package rules (14/12 thầy: prices, packages, combos are never written in code). Filled from copilot/data/luat-goi.json
// through the server (GET /api/luat-goi, shared/package-rules.js), so a new package (15/12: DH, TH) needs no code change.
// Both objects are filled in place: modules that imported them see the packages once loaded.
export const PACKAGE_RULES = {}; // code -> { ten, dong, ngay, fp, bl }
export const PACKAGE_DAYS = {}; // code -> length in days incl. bonus days (ngay + fp)

// Replace the rules with what the server sent. Returns false (and keeps the old rules) when the answer looks wrong.
export function setPackageRules(answer) {
  const packages = answer?.goi;
  if (!packages || typeof packages !== "object" || Array.isArray(packages)) return false;
  const entries = Object.entries(packages).filter(([, rule]) => Number.isInteger(rule?.ngay) && Number.isInteger(rule?.fp));
  if (!entries.length) return false;
  for (const target of [PACKAGE_RULES, PACKAGE_DAYS]) for (const code of Object.keys(target)) delete target[code];
  for (const [code, rule] of entries) {
    PACKAGE_RULES[code] = { ...rule, bl: rule.bl === true };
    PACKAGE_DAYS[code] = rule.ngay + rule.fp;
  }
  return true;
}

// Whether a package counts reservation days: the package's own flag, never its name.
export const packageAllowsReservation = (code) => PACKAGE_RULES[code]?.bl === true;
