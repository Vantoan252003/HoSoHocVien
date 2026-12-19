// Sales hand-over state machine. 13/12 thầy chốt: "TẠO HỒ SƠ một bấm" (online NLCB only, new + renewal) replaces
// "Gửi tài liệu". One click ⇒ the Copilot server (/api/tao-ho-so/*) creates the profile in the Hồ sơ app
// (MySQL, via its own /api/enrollments), writes the course code into the Pancake note, records the web-Sales order
// and opens the video-platform account (the last two are SIMULATED for now). Messages to the student are only
// pre-filled; when the person sends one the next is pre-filled. Never sends: the person presses Send in Pancake.
// 13/12 thầy duyệt ("Có, gắn vào"): the Pancake note line (new course code) is WRITTEN BY THE SERVER
// (POST /api/pancake/ghi-chu: Page lớn only, adds one note, never edits/deletes; skips if the code is already there).
// If the server cannot write it, fall back to pre-filling the note box; the person presses Enter.
/* global chrome */

import { callCopilotApi, sendExtensionMessage } from "../shared/api.js";
import { appState, queryPanel, requestRender } from "../shared/app-state.js";
import { renderCountdownRing } from "../shared/countdown-ring.js";
import { markConversationHandled } from "../shared/unread-guard.js";
import { addDaysIso, isoToDmy, todayIsoVN } from "../shared/dates.js";
import {
  countPageMessages,
  fillEmptyCustomerNote,
  fillEmptyReplyComposer,
  FRAME_MISMATCH_MESSAGE,
  isCustomerNoteEmpty,
  isFrameShowingConversation,
  isReplyComposerEmpty,
} from "../shared/pancake-dom.js";
import { filledNoteLines, noteLinesOf, noteText } from "./note-lines.js";
import { EMAIL_PATTERN, isPronounInvalid, listHandoverMessages, NEW_STUDENT_SHORTCUTS, PACKAGE_DAYS, PRONOUNS, RENEWAL_SHORTCUTS } from "./templates.js";

const PROFILE_SITE_TIMEOUT_MS = 25e3;

// conversation id -> { profile: { busy, loi, data }, flow }
const salesStates = new Map();

export function getSalesState(conversationId) {
  let state = salesStates.get(conversationId);
  if (!state) {
    state = {};
    salesStates.set(conversationId, state);
  }
  return state;
}

// 15/12 UBKT đợt 4 mục 9: re-read / start over after a profile was created used to wipe its task list (note, tag,
// messages still to do). A created flow is now kept (state.daTao) and can be opened again.
export function keepCreatedFlow(state) {
  if (state?.flow?.kqTao && !(state.daTao || []).includes(state.flow)) (state.daTao ??= []).push(state.flow);
}
export function resetSalesState(conversationId) {
  const old = salesStates.get(conversationId) || {};
  keepCreatedFlow(old);
  salesStates.set(conversationId, old.daTao?.length ? { daTao: old.daTao } : {});
}

// 15/12 UBKT đợt 4 mục 5: switching conversation during the 10-second countdown left its outcome (created, error,
// warnings to confirm) on the old conversation, and the person believed it was done. Now a running countdown and its
// outcome are shown on whatever conversation is open, with the customer's name, until that conversation is opened
// or "Đã thấy" is pressed.
export const createNotices = new Map(); // conversationId → { ten, kieu: "xong" | "loi" | "xacNhan", chu, ma }
export function listCreateNotices(activeId = appState.activeConvId) {
  const running = [...salesStates]
    .filter(([id, state]) => id !== activeId && state.flow?.dem)
    .map(([id, state]) => ({ conv: id, kieu: "dem", ten: state.flow.dem.ten || "", endsAt: state.flow.dem.endsAt, flow: state.flow }));
  const done = [...createNotices].filter(([id]) => id !== activeId).map(([id, notice]) => ({ conv: id, ...notice }));
  return [...running, ...done];
}
function noteCreateOutcome(conversationId, profile, outcome) {
  if (conversationId === appState.activeConvId) return createNotices.delete(conversationId);
  createNotices.set(conversationId, { ten: profile?.ten || "", ...outcome });
  requestRender();
}

// Read-only: server reads Pancake via `/ho-so` (gmail, code in notes, package, start date). No AI.
export async function loadSalesProfile(conversationId) {
  const state = getSalesState(conversationId);
  if (state.profile?.busy) return;
  state.profile = { busy: true };
  if (conversationId === appState.activeConvId) requestRender();
  const response = await callCopilotApi(`/api/hoi-thoai/${encodeURIComponent(conversationId)}/ho-so`);
  state.profile = response.loi ? { loi: response.loi } : { data: response };
  if (conversationId === appState.activeConvId) requestRender();
}

// Steps: "phat" (detected) → "xem" (review form) → "lam" (doing the 4 tasks).
export function createHandoverFlow(profile) {
  // 13/12 tối thầy: notes hold only the course code, no dates ⇒ never compare note dates (could pick an older course).
  // Start with the largest code; the real previous course and its end date come from Hồ sơ (setPreviousCourse).
  const previousCourse = profile.ma.length ? { ma: profile.ma.slice().sort().pop() } : null;
  return {
    buoc: "phat",
    gh: Boolean(previousCourse),
    cu: previousCourse,
    gmail: profile.gmail[0] || "",
    goi: profile.goi || "", // 15/12 thầy: Sales picks Tự học / Sửa bài / Đồng hành; no default package (a default would skip the Đồng hành tag)
    sd: profile.bd?.sd || addDaysIso(todayIsoVN(), 1),
    sdCau: profile.bd?.cau || "",
    bai: null, // 13/12 thầy: must be picked from the curriculum, no default lesson 1
    xung: profile.xungHo?.x || "", // pronoun guessed by the server: Sales note > how the page addresses them > FB gender
    xungTu: profile.xungHo?.tu || "", // where the guess came from; "" = the person picked it
    xong: {},
    tin: 0,
    msg: "",
  };
}

// Messages for this flow, with the curriculum lesson names once the catalog is loaded.
export const flowMessages = (flow) =>
  listHandoverMessages(flow, todayIsoVN(), createCatalog.lessons || [], shortcutState.texts, shortcutState.dang ? "đang đọc phím tắt…" : shortcutState.loi);

// 15/12 tối thầy: the hand-over messages are the Pancake quick replies of the main page, read here in the Pancake tab
// (GET, the person's own Pancake login, as CSKH reads /nt…). Nothing is written to Pancake. Re-read with the package list.
export const shortcutState = { texts: null, loi: "", dang: false, at: 0 };
export async function loadHandoverShortcuts({ fresh = false } = {}) {
  if (shortcutState.dang) return;
  const age = Date.now() - shortcutState.at;
  if (!fresh && (shortcutState.texts ? age < CATALOG_MAX_AGE_MS : age < 30000)) return;
  const pageId = createCatalog.pages?.lon;
  if (!pageId) return; // page list not loaded yet ⇒ asked again at the next render
  shortcutState.dang = true;
  try {
    const settings = await fetch(`/api/v1/pages/${encodeURIComponent(pageId)}/settings?load_quick_replies_only=true&client_version=824`, {
      credentials: "include",
    }).then((response) => response.json());
    const list = settings?.quick_replies?.data?.quick_replies;
    if (!Array.isArray(list)) throw new Error("Pancake không trả danh sách phím tắt");
    const wanted = [...NEW_STUDENT_SHORTCUTS, ...RENEWAL_SHORTCUTS];
    const texts = {};
    for (const reply of list) {
      if (wanted.includes(reply.shortcut)) {
        texts[reply.shortcut] = (reply.messages || []).map((message) => ({ text: String(message.message || ""), photos: (message.photos || []).length }));
      }
    }
    Object.assign(shortcutState, { texts, loi: "", at: Date.now() });
  } catch {
    Object.assign(shortcutState, { texts: null, loi: "chưa đọc được phím tắt trên Pancake", at: Date.now() });
  }
  shortcutState.dang = false;
  requestRender();
}
// Quick replies the machine could not use ⇒ "/gtl1: chưa đọc được phím tắt /gtl1" (send them with the quick reply).
export const manualShortcuts = (flow) => flowMessages(flow).filter((message) => message.tay);

export function fillCurrentMessage(flow, conversationId) {
  const message = flowMessages(flow)[flow.tin];
  if (!message) return false;
  const result = fillEmptyReplyComposer(message.t, conversationId);
  if (result.loi) {
    flow.msg = result.loi;
    return false;
  }
  flow.dien = true;
  flow.n0 = countPageMessages();
  flow.msg = "";
  return true;
}

export function fillNoteLine(flow, conversationId) {
  const result = fillEmptyCustomerNote(flow.gcDong || "", conversationId);
  if (result.loi) {
    flow.msg = result.loi;
    return false;
  }
  flow.xong.gc = true;
  flow.gcTT = "dien";
  return true;
}

// 13/12: web Hồ sơ saved ⇒ the server writes the note line on Pancake (the conversation need not be open).
// gcTT: "may" = server writing · "luu" = saved (gcMay: "ghi" written / "co" code already in notes).
// Error ⇒ gcLy = reason, and pre-fill the note box if this conversation is the one open.
export async function autoWriteNoteLine(conversationId, flow) {
  if (flow.gcTT === "may" || flow.gcTT === "luu" || !flow.gcDong) return;
  flow.gcTT = "may";
  flow.gcLy = "";
  if (conversationId === appState.activeConvId) requestRender();
  let phien = "";
  try {
    phien = (await chrome.storage.local.get("phien")).phien || "";
  } catch {
    // signed out / extension reloaded: the server answers 401 and we fall back below
  }
  const result = await callCopilotApi("/api/pancake/ghi-chu", "POST", { conv: conversationId, dong: flow.gcDong, phien });
  if (!result?.loi) {
    flow.xong.gc = true;
    flow.gcTT = "luu";
    flow.gcMay = result.daCo ? "co" : "ghi";
  } else {
    flow.gcTT = "";
    flow.gcLy = result.loi;
    const stillThisFlow = salesStates.get(conversationId)?.flow === flow;
    if (conversationId === appState.activeConvId && stillThisFlow && flow.buoc === "lam") fillNoteLine(flow, conversationId);
  }
  if (conversationId === appState.activeConvId) requestRender();
}

// ===== 13/12: TẠO HỒ SƠ một bấm =====
export async function readSession() {
  try {
    return (await chrome.storage.local.get("phien")).phien || "";
  } catch {
    return "";
  }
}

// Loaded once from the server: bank accounts that receive the money (data-private, not in code), curriculum lessons
// (nlcb-7) and which picture quick replies the server holds pictures for.
// `pages` = { lon: <main page id>, … } (13/12: tells the main page from the small page / Zalo).
// 14/12 thầy: books, prices and combos are set by the manager in the Hồ sơ web (Sản phẩm & giá), never written in code.
// prices = { goi: {8W: …}, sach: {name: …} }, null = no price yet; combos = [{ ten, goi, hocPhi, tienSach, sach: [names] }].
// 15/12 thầy: items = [{ id, ten, gia, goi, tagDH }] from the price list (Tự học, Sửa bài, Đồng hành…); goi null = not sellable yet.
export const createCatalog = { banks: null, lessons: null, books: null, prices: null, combos: [], items: [], priceListMissing: false, hasImages: {}, pages: null, errorAt: 0 };
// fresh = ask again although it is already loaded (a slip is opened ⇒ today's prices).
// priceListMissing: the Hồ sơ web did not answer ⇒ no prices at all, the form says so and Sales types them. Never an old price.
let catalogRequest = null;
// 15/12 Uỷ ban đợt 3: a Pancake tab opened long ago kept an old list (a new package stayed greyed) ⇒ older than 5 min ⇒ ask again.
export const CATALOG_MAX_AGE_MS = 5 * 60 * 1000;
export function loadCreateCatalog({ fresh = false } = {}) {
  if (catalogRequest) return catalogRequest;
  const stale = createCatalog.banks && Date.now() - (createCatalog.loadedAt || 0) > CATALOG_MAX_AGE_MS;
  if (!fresh && !stale && (createCatalog.banks || Date.now() - createCatalog.errorAt < 30000)) return null; // error ⇒ ask again after 30 s
  catalogRequest = fetchCreateCatalog().finally(() => {
    catalogRequest = null;
  });
  return catalogRequest;
}
async function fetchCreateCatalog() {
  const response = await callCopilotApi("/api/tao-ho-so/danh-muc", "POST", { phien: await readSession() });
  createCatalog.books = response.sach || [];
  createCatalog.prices = response.gia || null;
  createCatalog.combos = response.combo || [];
  createCatalog.items = response.mon || [];
  createCatalog.priceListMissing = !response.coBangGia;
  if (response.loi) createCatalog.errorAt = Date.now();
  else {
    createCatalog.pages = response.trang || {};
    createCatalog.banks = response.nganHang || [];
    createCatalog.lessons = response.baiHoc || [];
    createCatalog.hasImages = response.coAnh || {};
    createCatalog.loadedAt = Date.now();
  }
  requestRender();
}

// 15/12 thầy: "module tạo hồ sơ giờ đây chỉ còn cho phép Tự học - Sửa bài - Đồng hành… Gói 8-12-20W ngưng bán, nên ko hiển thị nữa."
// What Sales can sell = the manager's items, plus an old package only while the manager has not retired it (it then leaves prices.goi).
// An item whose day count the manager has not chosen yet (goi null) is shown greyed out. A form holds { goi, mon, monTen }.
// The Đồng hành tag follows the item's flag on the server, never the item's name.
export function saleChoices() {
  if (!createCatalog.prices || createCatalog.priceListMissing) {
    return Object.keys(PACKAGE_DAYS).map((code) => ({ key: code, ten: code, goi: code, gia: null, mon: null }));
  }
  const items = (createCatalog.items || []).map((item) => ({ key: `m${item.id}`, ten: item.ten, goi: item.goi || "", gia: item.gia ?? null, mon: item.id, tagDH: Boolean(item.tagDH), off: !item.goi }));
  const oldPackages = Object.keys(createCatalog.prices.goi || {})
    .filter((code) => PACKAGE_DAYS[code])
    .map((code) => ({ key: code, ten: code, goi: code, gia: createCatalog.prices.goi[code] ?? null, mon: null }));
  return [...items, ...oldPackages];
}
export const choiceOf = (form) =>
  saleChoices().find((choice) => !choice.off && (form.mon ? choice.mon === form.mon && choice.goi === form.goi : !choice.mon && choice.key === form.goi)) || null;
export function pickChoice(form, key) {
  const choice = saleChoices().find((item) => item.key === key && !item.off);
  if (!choice) return null;
  Object.assign(form, { goi: choice.goi, mon: choice.mon, monTen: choice.mon ? choice.ten : "" });
  return choice;
}
// A package guessed from the chat (e.g. DH) that only one item sells ⇒ that item. Never by the item's name.
function adoptItemForPackage(form) {
  if (form.mon || !form.goi || saleChoices().some((choice) => !choice.mon && choice.key === form.goi)) return;
  const items = saleChoices().filter((choice) => choice.mon && !choice.off && choice.goi === form.goi);
  if (items.length === 1) Object.assign(form, { mon: items[0].mon, monTen: items[0].ten });
}
// A package retired / an item stopped since the form was filled ⇒ nothing chosen (Sales picks again). Only once the list is known.
export function dropStaleChoice(form) {
  if (!createCatalog.prices || createCatalog.priceListMissing || (!form.goi && !form.mon)) return false;
  adoptItemForPackage(form);
  if (choiceOf(form)) return false;
  Object.assign(form, { goi: "", mon: null, monTen: "" });
  return true;
}
export const choiceText = (form) => (form.mon ? form.monTen || form.goi : form.goi || ""); // 15/12 Uỷ ban: no package code in brackets

export const parseMoney = (value) => Number(String(value || "").replace(/\D/g, "")) || 0;
// 15/12 thầy chốt cho cả hệ thống: typing 3100000 shows "3.100.000đ" (dots, "đ" attached).
export const formatMoney = (value) => {
  const amount = parseMoney(value);
  return amount ? `${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}đ` : "";
};

// A money box after a key press, paste or delete: the formatted text and where the caret goes. The caret stays after the
// same number of digits as before formatting (never counted from the end: "đ" is attached since 15/12, the old "length − 2"
// put it one place too far left and 3100000 typed key by key became 1.000.003đ). Leading zeros are dropped, as formatMoney does.
// 16/12 Uỷ ban ô gõ, mục 4b: Backspace right after a dot (or Delete right before one) only removed the dot, which came
// straight back ⇒ the person had to press twice. `previous` = the box before this keystroke, `inputType` = the event's
// inputType: when a key deleted only a separator, the digit next to it goes too, as one expects.
export function formatMoneyInput(value, caret = String(value ?? "").length, previous = null, inputType = "") {
  let text = String(value ?? "");
  const digits = (string) => String(string ?? "").replace(/\D/g, "");
  if (previous != null && /^delete/.test(inputType) && digits(text) === digits(previous) && text.length < String(previous).length) {
    if (inputType === "deleteContentForward") {
      const at = text.slice(caret).search(/\d/);
      if (at >= 0) text = text.slice(0, caret + at) + text.slice(caret + at + 1);
    } else {
      const before = text.slice(0, caret);
      const at = before.search(/\d\D*$/);
      if (at >= 0) {
        text = text.slice(0, at) + text.slice(at + 1);
        caret -= 1;
      }
    }
  }
  const pretty = formatMoney(text);
  const leadingZeros = (text.replace(/\D/g, "").match(/^0*/) || [""])[0].length;
  const digitsBefore = Math.max(0, text.slice(0, caret).replace(/\D/g, "").length - leadingZeros);
  let position = 0;
  for (let index = 0, seen = 0; index < pretty.length && seen < digitsBefore; index += 1) {
    if (/\d/.test(pretty[index])) {
      seen += 1;
      position = index + 1;
    }
  }
  return { value: pretty, caret: position };
}

// 15/12 thầy chốt: on screen a date of this year is "dd/mm", another year "dd/mm/yyyy" (typing boxes stay dd/mm/yyyy).
// Takes "dd/mm/yyyy" or an ISO date; anything else is returned as it is.
export function displayDate(value, todayIso = todayIsoVN()) {
  const text = String(value || "");
  const iso = /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : /^(\d{2})\/(\d{2})\/(\d{4})$/.test(text) ? text.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1") : "";
  if (!iso) return text;
  return iso.slice(0, 4) === todayIso.slice(0, 4) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}
export const isOtherBank = (bank) => /^KHÁC$/i.test(String(bank || "").trim());

// 14/12 thầy: like a Google form — pressing "Tạo hồ sơ" with a required field empty marks that field in red with a reminder.
// Returns { field: reminder } for what is still missing, in form order; {} = ready.
export function missingFields(flow) {
  const fields = {
    gmail: !String(flow.gmail || "").trim() ? "Chưa điền Gmail" : !EMAIL_PATTERN.test(flow.gmail) && "Gmail chưa đúng dạng",
    goi: !flow.goi && "Chưa chọn gói", // 15/12 thầy: nhãn là "Gói" (không "món", không "Khoá")
    batDau: !flow.gh && !flow.chuaKH && (flow.sdGo != null ? (flow.sdGo ? "Ngày gõ kiểu 30/11/2026" : "Chưa điền ngày bắt đầu") : !flow.sd && "Chưa điền ngày bắt đầu"),
    bai: !flow.gh && !flow.chuaKH && !flow.bai && "Chưa chọn bài bắt đầu",
    // no messages are sent (customer has no start date yet) ⇒ the pronoun can wait
    xung: needsMessages(flow) && pronounReminder(flow),
    tien: !(parseMoney(flow.tien) > 0) && "Chưa điền thành tiền",
    nhan: !flow.nh ? "Chưa chọn nơi nhận tiền" : isOtherBank(flow.nh) && !String(flow.nhKhac || "").trim() && "Ghi rõ nơi nhận tiền",
  };
  return Object.fromEntries(Object.entries(fields).filter(([, reminder]) => reminder));
}

// BÍ THƯ 13/12: a pronoun or start lesson the machine is not sure of blocks automatic sending.
// Sure = from the Sales note ("xưng anh"), saved in Hồ sơ, or picked by the person. Not-activated new students get no messages.
export const needsMessages = (flow) => !(!flow.gh && flow.chuaKH);
const pronounUnsure = (flow) =>
  !flow.xung || isPronounInvalid(flow.xung) || (Boolean(flow.xungTu) && !["ghi chú", "hồ sơ"].includes(flow.xungTu));
// Text that is not exactly a menu item is shown in the "khác" box, unchanged.
export const isCustomPronoun = (flow) => Boolean(flow.xungKhac) || (Boolean(flow.xung) && !PRONOUNS.includes(flow.xung));
export const unsureFields = (flow) =>
  needsMessages(flow) ? [pronounUnsure(flow) && "xưng hô", !flow.gh && !flow.bai && "bài bắt đầu"].filter(Boolean) : [];
export const isPronounUnsure = pronounUnsure;
// Why the pronoun is not ready yet ("" = ready). Same rule on the closing slip and on the Tạo hồ sơ form.
export const pronounReminder = (form) =>
  !form.xung
    ? "Chưa chọn xưng hô"
    : isPronounInvalid(form.xung)
      ? "Chỉ gồm chữ, tối đa 20 ký tự"
      : pronounUnsure(form)
        ? "Bấm “đúng” hoặc chọn lại"
        : "";

function buildCreateRequest(flow, profile, conversationId) {
  return {
    conv: conversationId,
    ma: profile.ma || [],
    gmailTin: profile.gmail || [],
    phieuId: flow.phieu?.id || null, // 13/12: closing slip used; the server takes source + closer from the slip itself
    hs: {
      loai: flow.gh ? "gh" : "moi",
      gmail: flow.gmail,
      goi: flow.goi,
      mon: flow.mon || null, // 15/12: item from the price list; the server reads its Đồng hành flag itself
      sd: flow.gh || flow.chuaKH ? "" : flow.sd,
      fb: profile.ten || "",
      sdt: flow.sdt ?? (profile.sdt?.[0] || ""),
      previousId: flow.prevId || null,
      xung: pronounUnsure(flow) ? "" : flow.xung, // saved per person in Hồ sơ; "" = leave what is there
    },
    don: {
      thanhTien: parseMoney(flow.tien),
      nganHang: flow.nh || "",
      nganHangKhac: flow.nhKhac || "", // the server derives cash/transfer from the bank (13/12: "Trả bằng" removed)
      sach: flow.sach || "Không",
      tienSach: parseMoney(flow.tienSach),
      diaChi: flow.khuVuc === "Nước ngoài" ? "" : flow.diaChi || "", // abroad: no address box (as on the closing slip)
      khuVuc: flow.khuVuc || "",
      // 19/12 câu 28: note lines with a type; the joined text too, for older servers and the sheet column
      ghiChu: noteText(Array.isArray(flow.ghiChuDong) ? flow.ghiChuDong : noteLinesOf(flow)),
      ghiChuDong: filledNoteLines(Array.isArray(flow.ghiChuDong) ? flow.ghiChuDong : noteLinesOf(flow)),
      gioiTinh: profile.gioiTinh || "",
      nguon: flow.phieu?.nguon || "Page lớn",
    },
  };
}

// The person already has a pronoun in Hồ sơ ⇒ it beats every guess. Never overrides what Sales picked (xungNguoi), here or on the slip.
export function applySavedPronoun(flow, profile, response) {
  flow.xungHS = response.xungHo || ""; // shown next to the slip's pronoun when they differ
  if (flow.xungNguoi || response.xungHo === undefined) return; // Hồ sơ did not answer ⇒ keep
  if (response.xungHo) {
    flow.xung = response.xungHo;
    flow.xungTu = "hồ sơ";
    flow.xungKhac = false;
  } else if (flow.xungTu === "hồ sơ") {
    // Gmail changed to another person ⇒ back to the guess
    flow.xung = profile.xungHo?.x || "";
    flow.xungTu = profile.xungHo?.tu || "";
    flow.xungKhac = false;
  }
}

// Previous course according to Hồ sơ: the server puts the course that ends last first.
// Hồ sơ answers that it does NOT have this code ⇒ only then use the date in an old note, and only next to that same code.
export function setPreviousCourse(flow, profile, response) {
  const course = response?.cu?.[0];
  if (course) flow.cu = { ma: course.ma, den: course.het ? isoToDmy(course.het) : "", chuaKH: !course.het, hs: true };
  else if (Array.isArray(response?.cu) && flow.cu && !flow.cu.hs) {
    flow.cu.den = (profile.ghiMa || []).filter((noted) => noted.ma === flow.cu.ma).pop()?.den || "";
  }
  return course;
}

// First screen: the note has a code ⇒ ask Hồ sơ once for the real previous course (dry run, writes nothing).
export async function findPreviousCourse(flow, profile) {
  if (flow.cuTim) return;
  flow.cuTim = "dang";
  const conversationId = appState.activeConvId;
  const response = await callCopilotApi("/api/tao-ho-so/kiem", "POST", { ...buildCreateRequest(flow, profile, conversationId), phien: await readSession() });
  flow.cuTim = "xong";
  setPreviousCourse(flow, profile, response);
  if (conversationId === appState.activeConvId) requestRender();
}

// Something the Hồ sơ check depends on changed ⇒ forget the old answer, including one still on its way, and ask again.
// The previous course (prevId) stays: the server finds it by conversation, note codes and Gmails in the chat, not by the form's Gmail.
export function resetProfileCheck(flow) {
  flow.kq = null;
  flow.kqDang = false;
  flow.kiemLan = (flow.kiemLan || 0) + 1;
  flow.canhBaoTao = null;
  flow.canhBaoDaDongY = null;
}

// Dry-run against the Hồ sơ app (writes nothing): errors, warnings, the code it would give, end date.
// Renewal: pick the old profile that ends last, then check again.
export async function checkProfileWithApp(flow, profile) {
  const conversationId = appState.activeConvId;
  const round = (flow.kiemLan = (flow.kiemLan || 0) + 1);
  flow.kqDang = true;
  const response = await callCopilotApi("/api/tao-ho-so/kiem", "POST", { ...buildCreateRequest(flow, profile, conversationId), phien: await readSession() });
  if (round !== flow.kiemLan) return; // a newer check started meanwhile
  flow.kqDang = false;
  flow.kq = response.loi && !Array.isArray(response.loi) ? { loi: [response.loi] } : response;
  const previous = setPreviousCourse(flow, profile, response);
  applySavedPronoun(flow, profile, response);
  if (flow.gh && !flow.prevId && previous) {
    flow.prevId = previous.id;
    flow.prevMa = previous.ma;
    return checkProfileWithApp(flow, profile);
  }
  if (conversationId === appState.activeConvId) requestRender();
}

// Create for real. `acceptWarnings` = the person accepted the app's warnings. `conversationId` is fixed when the
// countdown starts, so switching conversation meanwhile still creates for the right student.
export async function createProfile(flow, profile, acceptWarnings, conversationId = appState.activeConvId) {
  flow.taoDang = true;
  flow.msg = "";
  requestRender();
  const response = await callCopilotApi("/api/tao-ho-so/tao", "POST", {
    ...buildCreateRequest(flow, profile, conversationId),
    dongYCanhBao: Boolean(acceptWarnings),
    phien: await readSession(),
  });
  flow.taoDang = false;
  if (response.canDongY) {
    flow.canhBaoTao = response.canhBao;
    noteCreateOutcome(conversationId, profile, { kieu: "xacNhan", chu: "có cảnh báo cần xác nhận ở hội thoại đó" });
  } else if (response.loi) {
    flow.msg = response.loi;
    noteCreateOutcome(conversationId, profile, { kieu: "loi", chu: response.loi });
  } else {
    noteCreateOutcome(conversationId, profile, { kieu: "xong", ma: response.ma || "" });
    // 18/12 thầy: a conversation handled in the panel is not marked unread again on leaving. Here the profile exists for
    // real (the 10-second Hoàn tác is over and the server created it), so nothing to take back later.
    markConversationHandled(conversationId, flow.gh ? "gia-han" : "tao-ho-so");
    flow.kqTao = response;
    flow.buoc = "lam";
    flow.maMoi = response.ma;
    flow.het = response.het || "";
    flow.xong.hs = true;
    flow.gcDong = response.dongGhiChu || "";
    if (response.ghiChu?.ok) {
      flow.xong.gc = true;
      flow.gcTT = "luu";
      flow.gcMay = response.ghiChu.daCo ? "co" : "ghi";
    } else {
      flow.gcLy = response.ghiChu?.loi || "";
      if (conversationId === appState.activeConvId && flow.gcDong) fillNoteLine(flow, conversationId);
    }
    tagNewProfile(flow, conversationId); // 13/12 20:27 thầy: the server adds exactly ONE tag, HỌC VIÊN (no package/Grade tags)
    flow.tin = 0;
    flow.dien = false;
    flow.guiBuoc = "xem"; // 13/12 thầy: messages drafted for review ⇒ "Xác nhận" ⇒ "Gửi tự động"
  }
  if (conversationId === appState.activeConvId) requestRender();
}

// 13/12 20:20 thầy ("Có, gắn giùm"), 20:27 ("chỉ cần gắn tag HỌC VIÊN thôi"): after the profile is created the server
// ADDS the HỌC VIÊN tag on the main page (never removes a tag; the tag id is fixed on the server and checked against
// its name on Pancake first). BÍ THƯ: already tagged ⇒ nothing sent; on error the machine does not retry, Sales tags by hand.
// tagTT: "dang" | "ok" | "loi" (tagLy = reason) | "bo" (not the main page: no tag, nothing shown); tagCoSan = already tagged.
// 15/12 thầy: "đá tag chỉ đá page lớn, sau khi sales tạo hồ sơ đồng hành bên page lớn, ko làm bên page nhỏ hay zalo nhé".
// Small page / Zalo ⇒ the extension does not ask at all; the server keeps its own check (conversation not on the main page ⇒ no tag).
export function onMainPage(conversationId) {
  const main = createCatalog.pages?.lon;
  if (!conversationId || /^pzl_/.test(conversationId)) return false; // personal Zalo
  return main ? String(conversationId).startsWith(`${main}_`) : null; // null = page list not loaded yet ⇒ the server decides
}
// 15/12 thầy: a Đồng hành course also gets the Đồng hành tag (decided on the server from the creation record).
export async function tagNewProfile(flow, conversationId) {
  if (flow.tagTT === "dang" || flow.tagTT === "ok" || flow.tagTT === "bo") return;
  if (onMainPage(conversationId) === false) {
    flow.tagTT = "bo";
    return;
  }
  flow.tagTT = "dang";
  flow.tagLy = "";
  const response = await callCopilotApi("/api/tao-ho-so/gan-tag", "POST", {
    conv: conversationId,
    ma: flow.maMoi,
    phien: await readSession(),
  });
  if (response.ngoaiPageLon) {
    flow.tagTT = "bo"; // the server says: not the main page ⇒ no tag, nothing for Sales to do
    if (conversationId === appState.activeConvId) requestRender();
    return;
  }
  flow.tagTT = response.ok ? "ok" : "loi";
  flow.tagCoSan = Boolean(response.ok && response.coSan?.length && !response.da?.length);
  flow.tagDa = response.ok ? response.da || [] : [];
  flow.tagDaCo = response.ok ? response.coSan || [] : [];
  flow.tagBao = response.ok ? response.baoDH || "" : ""; // 15/12: khoá Đồng hành chưa có trong danh sách huy hiệu
  flow.tagLy = response.ok ? "" : response.loi || "Chưa gắn được tag HỌC VIÊN. Gắn tay.";
  if (conversationId === appState.activeConvId) requestRender();
}

// 13/12 thầy: "cho phép hoàn tác trong vòng 10 giây đếm ngược, và có xác nhận 2 bước" (17:14: 5 giây; 17:22: lại 10 giây).
// Step 2 confirmed ⇒ count down and send NOTHING yet; undo during the count = nothing is created.
// Re-read / start over / reload during the count = cancelled too (nothing is kept outside this page).
export const CREATE_COUNTDOWN_SECONDS = 10; // 13/12: 17:14 thầy đổi 5 giây + vòng tròn; 17:22 thầy cho quay lại 10 giây (giữ vòng tròn)
export function startCreateCountdown(flow, profile, acceptWarnings) {
  const conversationId = appState.activeConvId;
  const countdown = { endsAt: Date.now() + CREATE_COUNTDOWN_SECONDS * 1000, acceptWarnings, conversationId, ten: profile?.ten || "" };
  countdown.timer = setInterval(() => {
    if (flow.dem !== countdown) return clearInterval(countdown.timer);
    if (Date.now() >= countdown.endsAt) {
      clearInterval(countdown.timer);
      flow.dem = null;
      flow.xacNhan = false;
      createProfile(flow, profile, countdown.acceptWarnings, countdown.conversationId);
      return;
    }
    // 15/12 thầy "nút hoàn tác rất lag, ko nhận lệnh": redrawing the whole panel every 250 ms replaced the Hoàn tác button
    // 40 times, so a press and its release landed on two different buttons and the profile was created anyway.
    // Now only the ring and its number change; the Hoàn tác button stays the same element for all 10 seconds.
    if (conversationId === appState.activeConvId) tickCreateRing(countdown.endsAt);
    else tickCreateRing(countdown.endsAt, `[data-notice-ring="${conversationId}"]`); // shown on another conversation
  }, 250);
  flow.dem = countdown;
  requestRender();
}

export function tickCreateRing(endsAt, selector = "#createCountdownRing") {
  const ring = queryPanel(selector);
  if (ring) ring.innerHTML = renderCountdownRing(endsAt, CREATE_COUNTDOWN_SECONDS);
}

// Stop a running countdown. Returns true when one was running.
export function cancelCreateCountdown(flow) {
  if (!flow?.dem) return false;
  clearInterval(flow.dem.timer);
  flow.dem = null;
  flow.xacNhan = false;
  return true;
}

// 13/12 thầy: after the 2 clicks ("Xác nhận", "Gửi tự động") the server sends the messages through Pancake.
// guiBuoc: xem (review, editable) → xn (confirmed) → dang (sending) → xong | loi (unsure or failed ⇒ the rest is
// filled one by one for the person to send, as before). The server only sends to the conversation whose profile was
// just created, once per code, and stops at the first error without resending.
export async function sendMessagesAutomatically(flow, conversationId) {
  if (!isFrameShowingConversation(conversationId)) {
    flow.msg = FRAME_MISMATCH_MESSAGE;
    return requestRender();
  }
  const manual = manualShortcuts(flow);
  if (manual.length) {
    // 15/12 tối thầy: never a sentence the machine made up ⇒ all by hand, in order, with the quick replies on Pancake
    flow.guiBuoc = "loi";
    flow.msg = `${[...new Set(manual.map((message) => message.loi))].join("; ")}. Gửi bằng phím tắt trên Pancake.`;
    flow.tin = 0;
    return requestRender();
  }
  const unsure = unsureFields(flow);
  if (unsure.length) {
    flow.guiBuoc = "loi";
    flow.msg = `Chưa chắc ${unsure.join(", ")}: điền sẵn, gửi tay.`;
    flow.tin = 0;
    return requestRender();
  }
  const messages = flowMessages(flow).filter((message) => !message.anh || createCatalog.hasImages[message.ma]);
  flow.guiBuoc = "dang";
  flow.msg = "";
  requestRender();
  const response = await callCopilotApi("/api/tao-ho-so/gui-tin", "POST", {
    conv: conversationId,
    ma: flow.maMoi,
    xacNhan: true,
    nut: "gui-tu-dong",
    tin: messages.map((message) => (message.anh ? { ma: message.ma, anh: true } : { ma: message.ma, chu: message.t })),
    phien: await readSession(),
  });
  applySendResult(flow, response);
  if (conversationId === appState.activeConvId) requestRender();
}

// 15/12 Uỷ ban đợt 4: what went is always kept and shown; manual sending only offers messages that did not go.
// The server lists what went (`da`, also on an error). No list (timeout, server down, "already sent before", "sending now")
// ⇒ nobody knows which went ⇒ "chuaChac": say so and offer nothing to resend until the person has looked at the chat.
export function applySendResult(flow, response) {
  const all = flowMessages(flow);
  const known = Array.isArray(response?.da);
  flow.daGuiTin = known ? response.da.map((sent) => sent.ma) : flow.daGuiTin || [];
  const next = all.findIndex((message) => !flow.daGuiTin.includes(message.ma));
  flow.tin = next < 0 ? all.length : next;
  flow.dien = false;
  if (response?.ok) {
    flow.guiBuoc = "xong";
    flow.tin = all.length;
    flow.msg = "";
  } else if (known) {
    flow.guiBuoc = "loi";
    flow.msg = response.loi || "Không gửi được";
  } else {
    flow.guiBuoc = "chuaChac";
    flow.msg = response?.loi || "";
  }
}
// "Đã xem hội thoại": the person checked the chat ⇒ send by hand from the first message not known to have gone.
export function acceptUnsureSending(flow) {
  if (flow.guiBuoc !== "chuaChac") return;
  flow.guiBuoc = "loi";
  flow.msg = "";
}

// ===== 13/12 thầy duyệt: closing slip (phiếu chốt) made on the small page / Zalo, picked up here on the main page.
// "dd/mm hh:mm" in Vietnam time; another year ⇒ "dd/mm/yyyy hh:mm" (15/12 thầy chốt).
export function formatVnTime(iso) {
  const date = new Date(Date.parse(iso) + 7 * 3600e3);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${displayDate(date.toISOString())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

/** Uỷ ban 20/12 ĐẸP 1: the Trả nốt card changed a slip ⇒ every Page lớn form holding that slip shows it at once (no ↻).
 *  Only the slip's own facts change (red "cọc chưa trả đủ" line, due date); boxes Sales typed stay. */
export function updateHeldSlip(id, change) {
  for (const state of salesStates.values()) {
    const goc = state.flow?.phieu?.id === id ? state.flow.phieu.goc : null;
    if (goc) change(goc);
  }
}

// Fill the form from a slip. `how` = how it matched (shared FB id ⇒ Gmail ⇒ phone, or "Sales chọn").
// `late` = found by itself while Sales is already on the form ⇒ one line says so.
export function applySlip(flow, slip, how, late = false) {
  const data = slip.phieu || {};
  flow.phieu = { id: slip.id, nguon: slip.nguon, nguoi: slip.nguoi, luc: slip.luc, cach: how || slip.cach, ten: slip.ten, goc: slip };
  // 15/12 Uỷ ban đợt 2: a slip found late (Sales already filling in) only fills the boxes still empty; what was typed or
  // picked on this form stays. phieuDien = the boxes the slip filled, so "không phải khách này" empties only those.
  const filled = [];
  const fill = (key, value, isEmpty = !String(flow[key] ?? "").trim()) => {
    if (!value || !isEmpty) return;
    flow[key] = value;
    filled.push(key);
  };
  fill("sdt", data.sdt);
  // 14/12 thầy: the Gmail guessed from old main-page messages used to win over the slip. The slip was checked and closed by
  // Sales ⇒ it wins; only a Gmail the person typed or picked on this form (gmailNguoi) stays.
  if (data.gmail && !flow.gmailNguoi) {
    flow.gmailDoan ??= flow.gmail || "";
    flow.gmail = data.gmail;
  }
  fill("diaChi", data.nuocNgoai ? "" : data.diaChi);
  fill("khuVuc", data.nuocNgoai ? "Nước ngoài" : data.khuVuc);
  fill("sach", data.sach);
  fill("tienSach", data.tienSach ? formatMoney(data.tienSach) : "", !parseMoney(flow.tienSach));
  // 19/12 câu 28: the slip's note lines (type + text) come over only when no note was typed here
  if (!noteText(Array.isArray(flow.ghiChuDong) ? flow.ghiChuDong : noteLinesOf(flow)) && noteLinesOf(data).length) {
    flow.ghiChuDong = noteLinesOf(data);
    flow.ghiChu = noteText(flow.ghiChuDong);
    flow.ghiChuPhieu = flow.ghiChuDong.map((line) => line.noiDung); // the lines the slip brought; "không phải khách này" drops only these

  }
  // a package Sales pressed on this form (goiNguoi) stays; otherwise the item closed on the small page / Zalo wins
  if (data.goi && PACKAGE_DAYS[data.goi] && !flow.goiNguoi) {
    flow.goiDoan ??= { goi: flow.goi, mon: flow.mon || null, monTen: flow.monTen || "" };
    Object.assign(flow, { goi: data.goi, mon: data.mon || null, monTen: data.mon ? data.monTen || "" : "" });
  }
  // 14/12 12:37 thầy: the pronoun is chosen once, on the slip ⇒ counts as picked by a person. Only one already picked on this form stays.
  if (data.xung && (!flow.xungNguoi || flow.xungPhieu)) {
    flow.xungDoan ??= { xung: flow.xung, xungTu: flow.xungTu, xungKhac: flow.xungKhac };
    Object.assign(flow, { xung: data.xung, xungTu: "", xungKhac: false, xungNguoi: true, xungPhieu: true });
  }
  if (data.thanhTien && !parseMoney(flow.tien)) flow.tien = formatMoney(data.thanhTien);
  if (data.nganHang && !flow.nh) flow.nh = data.nganHang;
  flow.phieuDien = filled;
  if (late) flow.msg = "Đã nhận phiếu chốt, đã điền các ô còn trống.";
  flow.moThem = true;
  resetProfileCheck(flow);
}

// Drop a wrongly matched slip ("không phải khách này") and the fields it filled.
// 13/12 20:14 thầy: a mistaken click must not lose the slip ⇒ it goes back to the top of the waiting list.
export function dropSlip(flow) {
  const original = flow.phieu?.goc;
  if (original) flow.phCho = [original, ...(flow.phCho || []).filter((slip) => slip.id !== original.id)];
  // what came from this customer's slip must not stay on another customer's form
  const data = original?.phieu || {};
  if (data.gmail && flow.gmail === data.gmail && !flow.gmailNguoi) flow.gmail = flow.gmailDoan || "";
  if (flow.goiDoan && !flow.goiNguoi) Object.assign(flow, flow.goiDoan);
  if (flow.xungPhieu) Object.assign(flow, flow.xungDoan, { xungNguoi: false, xungPhieu: false }); // back to the guess for this customer
  flow.xungDoan = undefined;
  flow.gmailDoan = undefined;
  flow.goiDoan = undefined;
  if (data.thanhTien && parseMoney(flow.tien) === data.thanhTien) flow.tien = "";
  if (data.nganHang && flow.nh === data.nganHang) flow.nh = "";
  flow.phieu = null;
  // only what the slip filled goes; a box Sales typed stays
  for (const key of flow.phieuDien || []) flow[key] = key === "sdt" ? undefined : "";
  // Uỷ ban lượt 32: note lines are dropped one by one — a line Sales typed after the slip filled the box stays
  if (flow.ghiChuPhieu?.length) {
    const fromSlip = new Set(flow.ghiChuPhieu);
    flow.ghiChuDong = (Array.isArray(flow.ghiChuDong) ? flow.ghiChuDong : noteLinesOf(flow)).filter((line) => !fromSlip.has(line.noiDung));
    flow.ghiChu = noteText(flow.ghiChuDong);
  }
  flow.ghiChuPhieu = undefined;
  flow.phieuDien = [];
  flow.phCho ??= [];
  resetProfileCheck(flow); // code, warnings and end date on the form were for the wrong customer's Gmail / package
}

// Look for this customer's slip; no match ⇒ the waiting slips (phCho) for Sales to pick.
// 13/12 20:15: nothing found ⇒ search again after 10 s (21:40, was 30 s) (the slip may be closed on the small page after this chat
// was opened), only while nothing is chosen and no profile is being created.
export const shouldSearchSlip = (flow) =>
  !flow.phTim ||
  (flow.phTim === "xong" &&
    !flow.phieu &&
    !(flow.phCho || []).length &&
    flow.buoc !== "lam" &&
    !flow.dem &&
    Date.now() - (flow.phLuc || 0) > 10000);
export async function findSlip(flow, profile) {
  const conversationId = appState.activeConvId;
  flow.phLai = Boolean(flow.phTim); // searching again ⇒ no "Đang tìm…" flicker
  flow.phTim = "dang";
  flow.phLuc = Date.now();
  const response = await callCopilotApi("/api/tao-ho-so/phieu-tim", "POST", {
    conv: conversationId,
    gmail: profile.gmail || [],
    sdt: profile.sdt || [],
    ten: profile.ten || "",
    phien: await readSession(),
  });
  flow.phTim = "xong";
  flow.phLuc = Date.now();
  if (response.khop && !flow.phieu) applySlip(flow, response.khop, undefined, flow.buoc === "xem");
  else flow.phCho = response.cho || [];
  if (conversationId === appState.activeConvId) requestRender();
}

// Simulated web-Sales orders as a CSV Excel opens (same columns as the Sales sheet).
export async function exportSimulatedOrders() {
  const response = await callCopilotApi("/api/tao-ho-so/xuat", "POST", { phien: await readSession() });
  if (response.loi) return response.loi;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([response.csv], { type: "text/csv;charset=utf-8" }));
  link.download = `don-sales-mo-phong-${todayIsoVN()}.csv`;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(link.href);
    link.remove();
  }, 1000);
  return `Đã xuất ${response.soDon} đơn.`;
}

// Hand the data to web Hồ sơ. `silent` = auto-save in the background tab (Chốt);
// otherwise the Hồ sơ tab comes to the front for manual review.
export async function sendToProfileSite(flow, profile, silent) {
  const conversationId = appState.activeConvId;
  const data = {
    ...profile,
    viec: "tl",
    troLy: "",
    xungHo: "",
    luc: Date.now(),
    sales: {
      gmail: flow.gmail,
      goi: flow.goi,
      sd: flow.gh || flow.chuaKH ? "" : flow.sd,
      gh: flow.gh,
      tuLuu: silent,
    },
  };
  chrome.storage.local.remove(`hsl:${conversationId}`);
  if (silent) {
    flow.hsTT = "dang";
    flow.hsLuc = Date.now();
    flow.hsLy = "";
  }
  const response = await sendExtensionMessage({ type: "mo-ho-so", data, ngam: silent });
  if (response?.loi) {
    flow.hsTT = "loi";
    flow.hsLy = response.loi;
  } else {
    flow.moHS = true;
    if (!silent) flow.hsTT = "mo";
  }
  if (conversationId === appState.activeConvId) requestRender();
}

// web Hồ sơ saved ⇒ new course code + Pancake note line arrive via profile-site/bridge.js (storage gc:<conv>).
export function receiveNoteLine(conversationId, value) {
  const flow = salesStates.get(conversationId)?.flow;
  if (!flow || !value?.ghiChu) return false;
  flow.gcDong = value.ma || value.ghiChu; // 13/12 tối: notes hold only the course code
  flow.maMoi = value.ma || "";
  flow.xong.hs = true;
  flow.hsTT = "xong";
  chrome.storage.local.remove(`gc:${conversationId}`);
  // 13/12: the server writes the note; on error it pre-fills only when this conversation is open.
  if (flow.buoc === "lam" && !flow.xong.gc) autoWriteNoteLine(conversationId, flow);
  if (conversationId === appState.activeConvId) requestRender();
  return true;
}

// web Hồ sơ could not auto-save (missing field, duplicate Gmail, signed out…) ⇒ its tab is already in front.
function receiveAutoSaveResult(conversationId, value) {
  const flow = salesStates.get(conversationId)?.flow;
  if (!flow || flow.xong.hs || value.ok) return;
  flow.hsTT = "loi";
  flow.hsLy = value.ly || "";
  if (conversationId === appState.activeConvId) requestRender();
}

// Ask storage once for a note line that arrived while this panel was not watching.
export function pullPendingNoteLine(conversationId, flow) {
  if (!flow.moHS || flow.gcDong || flow.hoiGC) return;
  flow.hoiGC = true;
  chrome.storage.local.get(`gc:${conversationId}`).then((stored) => {
    flow.hoiGC = false;
    const value = stored[`gc:${conversationId}`];
    if (value) receiveNoteLine(conversationId, value);
  });
}

export const NOTE_CHECK_WAITS_MS = [1500, 4000, 8000];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export async function confirmNoteOnPancake(flow, conversationId, waits = NOTE_CHECK_WAITS_MS) {
  const code = flow.maMoi || (String(flow.gcDong || "").match(/\b[A-Z]\d{5}\b/) || [""])[0];
  for (const ms of waits) {
    await wait(ms);
    if (flow.gcTT !== "kiem" || salesStates.get(conversationId)?.flow !== flow) return;
    const profile = await callCopilotApi(`/api/hoi-thoai/${encodeURIComponent(conversationId)}/ho-so`); // read only
    if (!profile?.loi && code && (profile.ma || []).includes(code)) {
      Object.assign(flow, { gcTT: "luu", gcMay: "ghi", gcLy: "" });
      if (conversationId === appState.activeConvId) requestRender();
      return;
    }
  }
  if (flow.gcTT !== "kiem") return;
  Object.assign(flow, { gcTT: "", gcLy: `Pancake chưa có mã ${code || "khoá"} trong ghi chú` });
  flow.xong.gc = false; // ⇒ "Điền sẵn" again, then Enter
  if (conversationId === appState.activeConvId) requestRender();
}

function watchHandoverProgress() {
  const conversationId = appState.activeConvId;
  const flow = conversationId && salesStates.get(conversationId)?.flow;
  if (!flow || flow.buoc !== "lam") return;
  let changed = false;

  // Sent = composer emptied and the page has one more outgoing message ⇒ pre-fill the next message.
  if (flow.dien && isReplyComposerEmpty() && countPageMessages() > flow.n0) {
    flow.dien = false;
    flow.tin++;
    changed = true;
    const total = flowMessages(flow).length;
    if (flow.tin < total) {
      setTimeout(() => {
        const stillHere =
          appState.activeConvId === conversationId &&
          salesStates.get(conversationId)?.flow === flow &&
          flow.buoc === "lam" &&
          !flow.dien &&
          flow.tin < total;
        if (stillHere) {
          fillCurrentMessage(flow, conversationId);
          requestRender();
        }
      }, 900);
    }
  }
  // 15/12 Uỷ ban đợt 4: an empty note box used to count as "Đã ghi", even when the text was deleted without Enter.
  // Now an empty box only starts a read-only check: "Đã ghi" once Pancake's notes really hold the course code.
  if (flow.gcTT === "dien" && isCustomerNoteEmpty()) {
    flow.gcTT = "kiem";
    confirmNoteOnPancake(flow, conversationId);
    changed = true;
  }
  if (flow.hsTT === "dang" && Date.now() - flow.hsLuc > PROFILE_SITE_TIMEOUT_MS) {
    flow.hsTT = "loi";
    flow.hsLy = "Chưa thấy trang Hồ sơ trả lời.";
    changed = true;
  }
  if (changed) requestRender();
}

export function startSalesWatchers() {
  setInterval(watchHandoverProgress, 800);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const [key, change] of Object.entries(changes)) {
      if (key.startsWith("gc:") && change.newValue) receiveNoteLine(key.slice(3), change.newValue);
      if (key.startsWith("hsl:") && change.newValue) receiveAutoSaveResult(key.slice(4), change.newValue);
    }
  });
}
