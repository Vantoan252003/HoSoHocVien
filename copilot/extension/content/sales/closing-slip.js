// Sales closing slip (phiếu chốt), 13/12 thầy duyệt: "sales bấm chốt mới thành phiếu".
// On the small page or personal Zalo, the server drafts a slip from the conversation (phone, Gmail Pancake recorded,
// the customer's own address text); Sales checks it and presses "Chốt". No "Tạo hồ sơ" and no sending here: that is
// done on the main page, where the slip is picked up again (findSlip / applySlip in handover-flow.js).
// Read-only on Pancake: the server only reads the conversation.

import {
  bindAskGv,
  bindFollowHeaderBtn,
  bindSalesFollowingTab,
  bindSalesTabs,
  bindSalesWaitingTab,
  getSalesTab,
  renderAskGv,
  renderFollowHeaderBtn,
  renderSalesFollowingTab,
  renderSalesTabs,
  renderSalesWaitingTab,
} from "../checklist/checklist-view.js";
import { bindReceiptLauncher, canUseReceipt, openReceiptDrawer, renderReceiptLauncher } from "../receipt/receipt-panel.js";
import { bindPanelHeader, renderPanelHeader } from "../panel-header.js";
import { callCopilotApi } from "../shared/api.js";
import { appState, onPanelClick, queryPanel, requestRender } from "../shared/app-state.js";
import { markConversationHandled, unmarkConversationHandled } from "../shared/unread-guard.js";
import { escapeHtml } from "../shared/dom.js";
import { bindPronounField, fieldRow, focusPronounInput, isTypingPronoun, keepTyped, rememberTyping, renderPronounField, scrollToField } from "./form-fields.js";
import { choiceOf, choiceText, createCatalog, dropStaleChoice, formatMoney, formatMoneyInput, formatVnTime, getSalesState, loadCreateCatalog, parseMoney, pickChoice, pronounReminder, readSession, saleChoices } from "./handover-flow.js";
import { bindDebtCards, debts, renderDebtCards } from "./debt-cards.js";
import { bindDateField, readDateField, renderDateField } from "../shared/date-field.js";
import { bindNoteLines, filledNoteLines, readNoteLines, noteLinesOf, noteSummaryRows, noteText, renderNoteLines } from "./note-lines.js";
import { BOOK_JOINER, bookList, bookPriceTotal, EMAIL_PATTERN, toggleBook } from "./templates.js";

// 15/12 Uỷ ban: "Nước ngoài" is a region, as on the main-page form (no separate "Ở đâu" row).
const ABROAD = "Nước ngoài";
const REGIONS = ["", "Miền Bắc", "Miền Trung", "Miền Nam", ABROAD];
// 19/12 thầy: "lỡ tạo bậy cũng chẳng biết phải làm gì để ctrl+z", rồi "bỏ phần hoàn tác 10 giây của phiếu đi, chỉ cần có quyền
// cancel phiếu nếu muốn là dc" ⇒ nút Huỷ phiếu cạnh Sửa phiếu, hỏi lại một dòng. Phiếu đã dùng để tạo hồ sơ thì không có nút.

// 15/12 thầy: "Chắc chắn là có" ⇒ "Request Check trình độ" also on the small page and personal Zalo. The slip shows
// SỞ GIÁO DỤC's shared block (checklist-view.js): it picks the open conversation (Facebook or appState.zaloConvId) itself.

// 14/12 thầy: books = a compact drop-down, multi-choice, a tick on the chosen ones, no helper text.
// Shared with the main-page Tạo hồ sơ form. Only one menu is open at a time; the form re-renders, so the state lives here.
let openBookMenu = "";
export function renderBookChoices(id, value) {
  const chosen = bookList(value);
  const books = [...new Set([...(createCatalog.books || []), ...chosen])];
  if (createCatalog.priceListMissing) return `<input id="${id}Text" value="${escapeHtml(value || "")}" placeholder="gõ tên sách">`;
  // 15/12: "Đang tải…" ⇒ "—"; "none on sale" stays, Sales then types the book by hand
  if (!books.length) return `<div class="muted">${createCatalog.books ? "Chưa có sách nào đang bán" : "—"}</div>`;
  const open = openBookMenu === id;
  const options = books
    .map((book) => {
      const on = chosen.includes(book);
      return `<button data-book="${escapeHtml(book)}" role="option" aria-selected="${on}"><span class="book-tick">${on ? "✓" : ""}</span>${escapeHtml(book)}</button>`;
    })
    .join("");
  return `<div class="book-menu" id="${id}"><button class="book-menu-btn" data-book-toggle aria-haspopup="listbox" aria-expanded="${open}">${
    chosen.length ? escapeHtml(chosen.join(", ")) : "— chọn —"
  }</button>${open ? `<div class="book-menu-list" role="listbox" aria-multiselectable="true">${options}</div>` : ""}</div>`;
}
// Pressing anywhere else closes the menu without re-rendering, so that press still reaches its own button.
function closeBookMenuOutside(event) {
  if (event.composedPath().some((node) => node.classList?.contains("book-menu"))) return;
  openBookMenu = "";
  document.removeEventListener("pointerdown", closeBookMenuOutside, true);
  queryPanel(".book-menu-list")?.remove();
  queryPanel(".book-menu-btn")?.setAttribute("aria-expanded", "false");
}
export function toggleBookMenu(id) {
  openBookMenu = openBookMenu === id ? "" : id;
  document.removeEventListener("pointerdown", closeBookMenuOutside, true);
  if (openBookMenu) document.addEventListener("pointerdown", closeBookMenuOutside, true);
}
// 15/12 thầy: Tự học, Sửa bài, Đồng hành (the manager's items) instead of 8W / 12W / 20W. Shared with the main-page form.
export function renderSaleChoices(id, form) {
  const current = choiceOf(form);
  const buttons = saleChoices().map((choice) =>
    choice.off
      ? `<button disabled title="Quản lý chưa chọn cách tính ngày cho gói này">${escapeHtml(choice.ten)}</button>`
      : `<button data-choice="${escapeHtml(choice.key)}" aria-pressed="${current?.key === choice.key}"${choice.mon ? ` title="${escapeHtml(choice.goi)}"` : ""}>${escapeHtml(choice.ten)}</button>`,
  );
  // 15/12 Uỷ ban đợt 2: a greyed package says why under the buttons, not only on hover
  const greyed = saleChoices().filter((choice) => choice.off).map((choice) => choice.ten);
  const why = greyed.length ? `<div class="muted">${escapeHtml(greyed.join(", "))}: quản lý chưa chọn cách tính ngày</div>` : "";
  return buttons.length ? `<div class="segmented" id="${id}">${buttons.join("")}</div>${why}` : `<div class="muted">Chưa có gói nào đang bán</div>`;
}

// 14/12 thầy: a combo fills package, fee, books and book money at once; "" only forgets the combo, the amounts stay.
export function applyCombo(form, name) {
  const combo = (createCatalog.combos || []).find((item) => item.ten === name);
  form.combo = combo ? name : "";
  if (!combo) return;
  Object.assign(form, { goi: combo.goi, mon: null, monTen: "" });
  form.hocPhi = formatMoney(combo.hocPhi);
  form.hpTuTin = false;
  form.sach = combo.sach.join(BOOK_JOINER);
  form.tienSach = formatMoney(combo.tienSach);
}
export const toggleBookIn = (value, book) => toggleBook(value, book, createCatalog.books || []);

// 13/12 21:40 thầy: the slip needs a PACKAGE; the machine works out the money: fee (price list) + books = total.
// Fee from the conversation: the fee Sales quoted, else total minus books.
const feeOf = (x) => x.hocPhi || (x.thanhTien - (x.tienSach || 0) > 0 ? x.thanhTien - (x.tienSach || 0) : 0);
const slipTotal = (form) => parseMoney(form.hocPhi) + parseMoney(form.tienSach);
// 19/12 thầy + BÍ THƯ (máy nhớ hạn trả nốt): Cọc = giữ chỗ, chưa học, trả đủ mới tạo hồ sơ; Trả một phần = học ngay, nợ phần sau.
const PAY_KINDS = [["du", "Đủ"], ["mot-phan", "Trả một phần"], ["coc", "Cọc"]];
const PAY_TITLES = { "mot-phan": "Tạo hồ sơ, học ngay, trả nốt sau", coc: "Giữ chỗ, chưa học: trả đủ mới tạo hồ sơ" };
const AUTO_PAY_LINE = /^(Cọc|Trả trước) [\d.]+đ, còn [\d.]+đ(, hạn \d\d\/\d\d)?$/; // same as DONG_TT_MAY on the server
const slipRemain = (form) => Math.max(0, slipTotal(form) - parseMoney(form.daTra));
function renderPayRows(form) {
  const seg = `<div class="segmented" id="slipPaySeg">${PAY_KINDS.map(([kind, label]) =>
    `<button data-pay="${kind}" aria-pressed="${(form.thanhToan || "du") === kind}"${PAY_TITLES[kind] ? ` title="${PAY_TITLES[kind]}"` : ""}>${label}</button>`).join("")}</div>`;
  if ((form.thanhToan || "du") === "du") return row("Thanh toán", seg);
  const remain = slipRemain(form);
  return `${row("Thanh toán", seg)}
    ${row("Đã trả", input("slipPaidInput", form.daTra, "", ' inputmode="numeric"'))}
    ${row("Còn lại", `<b id="slipRemain">${parseMoney(form.daTra) && remain ? formatMoney(remain) : "—"}</b>`)}
    ${row("Hạn trả nốt", renderDateField({ id: "slipDueInput", value: form.hanTraNot || "" }))}`; // dd/mm/yyyy như mọi ô ngày (thầy 15/12)
}

async function loadSlip(conversationId) {
  const state = getSalesState(conversationId);
  if (state.slip?.loading) return;
  state.slip = { loading: true };
  state.slipForm = null;
  requestRender();
  const [response] = await Promise.all([
    callCopilotApi("/api/tao-ho-so/phieu-de-xuat", "POST", { conv: conversationId, phien: await readSession() }),
    loadCreateCatalog({ fresh: true }),
  ]);
  state.slip = response.loi ? { error: response.loi } : { data: response };
  if (conversationId === (appState.activeConvId || appState.zaloConvId)) requestRender();
}

// Form state from a closed slip (shown read-only) or from the server's proposal.
export function initialForm(data) {
  const closed = data.daChot?.phieu;
  // Guess for "Xưng hô"; Sales confirms it on the slip. A slip closed before 14/12 has none ⇒ the guess is offered when it is edited.
  const guess = data.deXuat?.xungHo;
  const pronoun = closed?.xung ? { xung: closed.xung, xungTu: "" } : { xung: guess?.x || "", xungTu: guess?.tu || "" };
  if (closed) {
    return {
      ...closed,
      ...pronoun,
      hocPhi: feeOf(closed) ? formatMoney(feeOf(closed)) : "",
      tienSach: closed.tienSach ? formatMoney(closed.tienSach) : "",
      ghiChuDong: noteLinesOf(closed), // 19/12 câu 28: a slip closed before has only the joined text ⇒ one line
      thanhToan: closed.thanhToan || "du",
      daTra: closed.daTra ? formatMoney(closed.daTra) : "",
      hanTraNot: closed.hanTraNot || "",
      buoc: "xong",
    };
  }
  const proposal = data.deXuat || {};
  return {
    // 13/12 21:21 thầy: the customer sent no number this round ⇒ leave empty, the old Pancake numbers are only chips.
    sdt: proposal.sdtTuTin === false ? "" : proposal.sdt?.[0] || "",
    gmail: proposal.gmail?.[0] || "",
    ...pronoun,
    diaChi: proposal.diaChi || "",
    khuVuc: proposal.khuVuc || "",
    nuocNgoai: Boolean(proposal.nuocNgoai),
    sach: proposal.sach || "",
    tienSach: proposal.tienSach ? formatMoney(proposal.tienSach) : "",
    goi: proposal.goi || "",
    combo: "",
    hocPhi: feeOf(proposal) ? formatMoney(feeOf(proposal)) : "",
    hpTuTin: Boolean(feeOf(proposal)), // fee read from what Sales quoted in the chat
    nganHang: proposal.nganHang || "",
    ghiChu: proposal.ghiChu || "", // 14/12 thầy: delivery requests the customer typed
    ghiChuDong: noteLinesOf(proposal), // 19/12 câu 28: one line each, type guessed by the server
    thanhToan: "du", // 19/12 trả nốt: Đủ / Trả một phần / Cọc, Sales chọn
    daTra: "",
    hanTraNot: "",
    buoc: data.dauChot ? "sua" : "cho", // cho = no sign of closing yet in this conversation
  };
}

const row = fieldRow;
const input = (id, value, placeholder, extra = "") => `<input id="${id}" value="${escapeHtml(value || "")}" placeholder="${placeholder}"${extra}>`;

function slipReceiptSeed(data, form) {
  return {
    tenKhach: data?.ten || "",
    ma: "",
    khoaHoc: choiceText(form), // the course name in front comes from the manager's receipt settings
    thoiHan: "Kích hoạt trong vòng 6 tháng kể từ ngày đăng ký",
    hocPhi: form.hocPhi || "",
    sach: form.sach && form.sach !== "Không" ? form.sach : "",
    tienSach: form.tienSach || "",
    nganHang: form.nganHang || "",
    lienHe: [form.sdt, form.gmail].filter(Boolean).join(" · "),
    goi: form.goi || "", // reservation looked up in the package table when the receipt is made (17/12 Uỷ ban)
  };
}

// 17/12: "Xuất biên lai" on a closed slip, and the manager's own link. Binds clicks only; never redraws.
function bindSlipReceipt(data, form, conversationId) {
  const getSeed = () => slipReceiptSeed(data, form);
  onPanelClick("#slipReceiptBtn", () => openReceiptDrawer(conversationId, getSeed()));
  bindReceiptLauncher(conversationId, getSeed);
}

function renderSlipActions(state, form, closed, receiptBtn) {
  if (state.slipBusy) return `<div class="muted">Đang huỷ…</div>`;
  if (state.slipAskDrop && !closed?.daNoi) {
    return `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span>Huỷ phiếu này?</span><button id="dropSlipYesBtn" class="danger-btn">Huỷ phiếu</button><button id="dropSlipNoBtn" class="link-btn">Quay lại</button></div>`;
  }
  return `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">${receiptBtn}${
    closed?.daNoi ? "" : `<button id="editSlipBtn">Sửa phiếu</button><button id="dropSlipBtn" class="link-btn">Huỷ phiếu</button>`}</div>`;
}

function renderClosedSlip(form, closed, conversationId, state = {}) {
  const book = form.sach + (parseMoney(form.tienSach) ? ` · ${formatMoney(form.tienSach)}` : "");
  const rows = [
    ["SĐT", form.sdt],
    ["Gmail", form.gmail],
    ["Xưng hô", closed?.phieu?.xung],
    ["Địa chỉ", form.nuocNgoai ? "" : form.diaChi], // "Nước ngoài" shows as the region
    ["Khu vực", form.nuocNgoai ? ABROAD : form.khuVuc],
    ["Combo", form.combo],
    ["Gói", choiceText(form)],
    ["Học phí", formatMoney(form.hocPhi)],
    ["Sách", book],
    ["Thành tiền", formatMoney(slipTotal(form))],
    ["Nhận tiền", form.nganHang],
    ...noteSummaryRows(noteLinesOf(form)),
  ].filter(([, value]) => String(value || "").trim());
  const receiptBtn = canUseReceipt()
    ? `<button type="button" id="slipReceiptBtn" style="width:auto;min-height:28px;padding:0 12px;font-size:12px;font-weight:600;border:1px solid #d5b878;background:#faf6ee;color:#8c6520;border-radius:7px;cursor:pointer;flex:none">Xuất biên lai</button>`
    : "";
  return `<div class="draft-form">${rows.map(([label, value]) => row(label, `<b>${escapeHtml(value)}</b>`)).join("")}
    <div class="handover-done">✓ Đã chốt phiếu${closed?.luc ? ` lúc ${formatVnTime(closed.luc)}` : ""}${closed?.nguoi ? ` · ${escapeHtml(closed.nguoi)}` : ""}</div>
    ${closed?.daNoi ? `<div class="handover-done">✓ Đã tạo hồ sơ${closed.maHoSo ? ` ${escapeHtml(closed.maHoSo)}` : ""}</div>` : ""}
    ${form.msg || state.slipDropErr ? `<div class="error-text">${escapeHtml(form.msg || state.slipDropErr)}</div>` : ""}
    ${renderKeptTyping(state, closed?.phieu)}
    ${renderSlipActions(state, form, closed, receiptBtn)}
    ${renderReceiptLauncher(conversationId, { mode: "embedded" })}</div>`;
}

// 14/12 11:50 thầy: no small helper lines under the fields, here and on the main-page form.
function renderSlipForm(form, proposal, closed) {
  const banks = [...new Set([...(createCatalog.banks || []), form.nganHang].filter(Boolean))];
  const missing = [
    !form.sdt && !form.nuocNgoai && "SĐT",
    !form.gmail && "Gmail",
    !form.diaChi && !form.nuocNgoai && "địa chỉ",
    !form.goi && "gói",
    !parseMoney(form.hocPhi) && "học phí",
  ].filter(Boolean);
  const total = slipTotal(form);
  // Packages on sale and combos: the manager's price list. No combo on sale ⇒ no Combo row.
  const combos = createCatalog.combos || [];
  const comboNames = [...new Set([...combos.map((combo) => combo.ten), form.combo].filter(Boolean))];
  const comboRow = comboNames.length
    ? row("Combo", `<select id="slipComboSelect"><option value="">— không —</option>${comboNames.map((name) => `<option value="${escapeHtml(name)}"${form.combo === name ? " selected" : ""}>${escapeHtml(name)}</option>`).join("")}</select>`)
    : "";
  dropStaleChoice(form); // a retired package / stopped item guessed from the chat is not offered
  const packages = renderSaleChoices("slipPackageSeg", form);
  // old numbers only (none sent this round) ⇒ even one is offered as a button, matching the hint in the box
  const chips = (values, kind) =>
    (values || []).length > 1 || (kind === "phone" && proposal.sdtTuTin === false && (values || []).length)
      ? `<div class="suggestion-chips">${values.map((value) => `<button data-slip-${kind}="${escapeHtml(value)}">${escapeHtml(value)}</button>`).join("")}</div>`
      : "";
  const region = row(
    "Khu vực",
    `<select id="slipRegionSelect">${REGIONS.map((item) => `<option value="${item}"${(form.nuocNgoai ? ABROAD : form.khuVuc || "") === item ? " selected" : ""}>${item || "—"}</option>`).join("")}</select>`,
  );
  const address = form.nuocNgoai
    ? ""
    : row("Địa chỉ", `<textarea id="slipAddressInput" class="slip-address" rows="3" placeholder="địa chỉ nhận sách">${escapeHtml(form.diaChi)}</textarea>`);
  const pronounReminderText = form.nhacXung ? pronounReminder(form) : "";
  return `<div class="draft-form">
    ${row("SĐT", input("slipPhoneInput", form.sdt, phonePlaceholder(form, proposal), ' inputmode="tel"') + chips(proposal.sdt, "phone"))}
    ${row("Gmail", input("slipGmailInput", form.gmail, "") + chips(proposal.gmail, "gmail"))}
    ${row("Xưng hô", renderPronounField(form, pronounReminderText), "xung", pronounReminderText)}
    ${region}
    ${address}
    ${proposal.khacNlcb ? `<div class="error-text">Lớp videocall / trực tiếp: phiếu chốt chỉ cho NLCB online.</div>` : ""}
    ${createCatalog.priceListMissing ? `<div class="error-text">Chưa đọc được bảng giá. Gõ tay học phí, sách, tiền sách.</div>` : ""}
    ${comboRow}
    ${row("Gói", packages)}
    ${row("Học phí", input("slipFeeInput", form.hocPhi, "", ' inputmode="numeric"'))}
    ${row("Sách", renderBookChoices("slipBookMenu", form.sach))}
    ${row("Tiền sách", input("slipBookPriceInput", form.tienSach, bookList(form.sach).length ? "" : "0", ' inputmode="numeric"'))}
    ${row("Thành tiền", `<b id="slipTotal">${total ? formatMoney(total) : "—"}</b>`)}
    ${row("Nhận tiền", `<select id="slipBankSelect"><option value="">— chọn —</option>${banks.map((bank) => `<option${form.nganHang === bank ? " selected" : ""}>${escapeHtml(bank)}</option>`).join("")}</select>`)}
    ${renderPayRows(form)}
    ${row("Ghi chú", renderNoteLines("slipNote", form.ghiChuDong))}
    ${missing.length ? `<div class="muted" title="Vẫn chốt được, bổ sung sau bằng Sửa phiếu">Còn thiếu: ${missing.join(", ")}</div>` : ""}
    ${form.msg ? `<div class="error-text">${escapeHtml(form.msg)}</div>` : ""}
    <button class="primary-btn" id="closeSlipBtn"${form.dang ? " disabled" : ""}>${form.dang ? "Đang lưu…" : closed ? "Lưu lại phiếu" : "Chốt"}</button>${closed ? `<button id="cancelSlipEditBtn">Quay lại</button>` : ""}
  </div>`;
}


// 15/12 thầy "không cắt phần quan trọng": abroad ⇒ the number is not required; no number this round ⇒ pick an old one or type.
const phonePlaceholder = (form, proposal) =>
  form.nuocNgoai ? "không bắt buộc" : proposal.sdtTuTin === false && (proposal.sdt || []).length ? "bấm số cũ bên dưới hoặc gõ số mới" : "";

// Uỷ ban lượt 26b: câu báo đỏ khi Huỷ phiếu bị chặn tắt khi đổi hội thoại hoặc bấm Đọc lại.
let lastSlipConversation = null;

export function renderClosingSlip(panelEl, conversationId) {
  if (lastSlipConversation !== conversationId) {
    if (lastSlipConversation) Object.assign(getSalesState(lastSlipConversation), { slipDropErr: "", slipKept: null, slipSavedNote: "" });
    lastSlipConversation = conversationId;
  }
  const state = getSalesState(conversationId);
  const salesTab = getSalesTab();
  const nonChat = salesTab !== "chat";
  let syncInputs = null;
  const header = renderPanelHeader({
    mode: "sales",
    badge: "Sales",
    tabsHtml: renderSalesTabs(),
    actionsHtml:
      renderFollowHeaderBtn() +
      (!nonChat && state.slip?.data ? `<button class="icon-btn" id="rereadSlipBtn" title="Đọc lại hội thoại" aria-label="Đọc lại">↻</button>` : ""),
  });
  const studentName = () => state.slip?.data?.ten || "";
  const finish = () => {
    bindPanelHeader();
    bindFollowHeaderBtn(studentName);
    bindSalesTabs(() => syncInputs?.());
    onPanelClick("#rereadSlipBtn", () => {
      debts.at = 0; // ↻ cũng hỏi lại khối Trả nốt
      state.slipSavedNote = "";
      state.slipDropErr = "";
      state.slipKept = null;
      state.slip = null;
      state.slipForm = null;
      requestRender();
    });
  };

  if (nonChat) {
    panelEl.innerHTML = header + (salesTab === "wait" ? renderDebtCards() + renderSalesWaitingTab() : renderSalesFollowingTab()); // 19/12: thẻ Trả nốt trên đầu tab Chờ
    finish();
    if (salesTab === "wait") bindSalesWaitingTab(), bindDebtCards();
    if (salesTab === "follow") bindSalesFollowingTab(studentName);
    return;
  }

  // 17/12 thầy: đưa khối "Gửi yêu cầu cho GV" lên đầu khung Hội thoại (trước Phiếu chốt)
  const askGv = renderAskGv();
  if (!state.slip) loadSlip(conversationId);
  if (!state.slip || state.slip.loading || state.slip.data?.trang === "LON") {
    panelEl.innerHTML = `${header}${askGv}<p class="note-text">Đang đọc hội thoại…</p>`;
    finish();
    bindAskGv(() => "");
    return;
  }
  if (state.slip.error) {
    panelEl.innerHTML = `${header}${askGv}<p class="note-text error-text">${escapeHtml(state.slip.error)}</p><p class="note-text"><button id="retrySlipBtn">Thử lại</button></p>`;
    finish();
    bindAskGv(() => "");
    onPanelClick("#retrySlipBtn", () => {
      state.slip = null;
      requestRender();
    });
    return;
  }

  const data = state.slip.data;
  const proposal = data.deXuat || {};
  const closed = data.daChot;
  state.slipForm ??= initialForm(data);
  const form = state.slipForm;

  const summary = `<div class="card-block ${form.buoc === "xong" ? "tone-green" : "tone-gray"}">
    <div class="card-label">PHIẾU CHỐT · ${escapeHtml(data.nguon)}</div>
    <div class="lesson-title">${escapeHtml(data.ten || "Khách")}</div>
    ${state.slipNote && form.buoc !== "xong" ? `<div class="muted">${escapeHtml(state.slipNote)}</div>` : ""}
    ${state.slipDropErr && form.buoc !== "xong" ? `<div class="error-text">${escapeHtml(state.slipDropErr)}</div>` : ""}
    ${state.slipSavedNote && form.buoc === "xong" ? `<div class="error-text">${escapeHtml(state.slipSavedNote)}</div>` : ""}
    ${form.buoc !== "xong" ? renderKeptTyping(state, closed?.phieu) : ""}
  </div>`;
  let body;
  if (form.buoc === "cho") {
    // 15/12 thầy: minimal ⇒ no "chưa thấy chốt" block, only the button (the reason is on hover)
    body = `<p class="pt-0 note-text"><button class="link-btn" id="openSlipBtn" title="Chưa thấy xin thông tin, báo học phí hay gửi số tài khoản">Lập phiếu</button></p>`;
  } else if (form.buoc === "xong") {
    body = renderClosedSlip(form, closed, conversationId, state);
  } else {
    body = renderSlipForm(form, proposal, closed);
  }
  const typingPronoun = isTypingPronoun(); // a re-render while typing ⇒ keep the caret
  const managerReceipt = form.buoc !== "xong" ? renderReceiptLauncher(conversationId, { mode: "manager" }) : "";
  const restoreTyping = rememberTyping();
  panelEl.innerHTML = header + askGv + managerReceipt + summary + body;
  finish();
  bindAskGv(() => data.ten || "");
  bindSlipReceipt(data, form, conversationId); // binds only, no redraw
  syncInputs = bindSlip(state, form, conversationId);
  if (typingPronoun) focusPronounInput();
  restoreTyping();
}

function bindSlip(state, form, conversationId) {
  const readInputs = () => {
    const fields = [
      ["#slipPhoneInput", "sdt"],
      ["#slipGmailInput", "gmail"],
      ["#slipAddressInput", "diaChi"],
      ["#slipRegionSelect", "khuVuc"],
      ["#slipBookMenuText", "sach"],
      ["#slipBookPriceInput", "tienSach"],
      ["#slipFeeInput", "hocPhi"],
      ["#slipBankSelect", "nganHang"],
      ["#slipPaidInput", "daTra"],
    ];
    for (const [selector, key] of fields) {
      const element = queryPanel(selector);
      if (element) form[key] = element.value.trim();
    }
    readNoteLines(form, "ghiChuDong", "slipNote");
    form.ghiChu = noteText(form.ghiChuDong);
    if (queryPanel("#slipDueInput")) form.hanTraNot = readDateField("slipDueInput");
  };
  const on = (selector, handler) =>
    onPanelClick(selector, (element) => {
      handler(element);
      requestRender();
    });
  // 15/12 Uỷ ban đợt 2: typed text is kept on every key press (a redraw from a server answer never loses it)
  keepTyped(form, [
    ["#slipPhoneInput", "sdt"],
    ["#slipGmailInput", "gmail"],
    ["#slipAddressInput", "diaChi"],
  ]);
  // 19/12 câu 28: note lines (type + text), kept on every key press like the boxes above
  bindNoteLines(form, "ghiChuDong", "slipNote", () => {
    form.ghiChu = noteText(form.ghiChuDong);
  });

  on("#openSlipBtn", () => {
    form.buoc = "sua";
  });
  on("#editSlipBtn", () => {
    form.buoc = "sua";
    state.slipSavedNote = "";
    // Uỷ ban lượt 36: the Thanh toán line the server wrote is left out while editing (it showed the old numbers); the server writes it again
    form.ghiChuDong = noteLinesOf(form).filter((line) => !AUTO_PAY_LINE.test(line.noiDung));
    form.ghiChu = noteText(form.ghiChuDong);
    form.msg = "";
    state.slipDropErr = "";
  });
  bindSlipDrop(state, form, conversationId);
  on("#cancelSlipEditBtn", () => {
    state.slipForm = null;
  });
  bindPronounField(form, readInputs);
  // The red field turns normal as soon as it is filled in, without re-rendering while the person types.
  const missingRow = queryPanel(".field-row.is-missing");
  missingRow?.addEventListener("input", () => {
    if (pronounReminder(form)) return;
    missingRow.classList.remove("is-missing");
    missingRow.querySelector(".field-reminder")?.remove();
  });
  if (form.cuonThieu) {
    form.cuonThieu = false;
    scrollToField(missingRow);
  }
  // "Nước ngoài" chosen ⇒ no address box (21:34: the book line just notes "gửi bản PDF").
  const regionSelect = queryPanel("#slipRegionSelect");
  if (regionSelect) {
    regionSelect.onchange = () => {
      readInputs();
      form.nuocNgoai = form.khuVuc === ABROAD;
      requestRender();
    };
  }
  on("#slipBookMenu [data-book-toggle]", () => {
    readInputs();
    toggleBookMenu("slipBookMenu");
  });
  on("#slipBookMenu [data-book]", (button) => {
    readInputs();
    form.sach = toggleBookIn(form.sach, button.dataset.book);
    form.combo = ""; // no longer what the combo says
    // every chosen book has a price ⇒ the machine adds them up; a missing price keeps the typed amount
    const sum = bookPriceTotal(form.sach, createCatalog.prices?.sach || {});
    if (!bookList(form.sach).length) form.tienSach = "";
    else if (sum != null) form.tienSach = formatMoney(sum) || "0đ";
    // 14/12: unticking every book cleared the amount Sales quoted in the chat and it never came back ⇒ the total was short.
    else if (!parseMoney(form.tienSach)) form.tienSach = formatMoney(state.slip?.data?.deXuat?.tienSach || 0);
  });
  on("#slipPackageSeg [data-choice]", (button) => {
    readInputs();
    const before = `${form.goi}|${form.mon || ""}`;
    const choice = pickChoice(form, button.dataset.choice);
    if (!choice) return;
    const changed = before !== `${form.goi}|${form.mon || ""}`;
    form.combo = "";
    const price = choice.gia;
    if (price) {
      form.hocPhi = formatMoney(price);
      form.hpTuTin = false;
    } else if (changed) form.hocPhi = ""; // no price for this package ⇒ never keep the fee of the previous one
  });
  const comboSelect = queryPanel("#slipComboSelect");
  if (comboSelect) {
    comboSelect.onchange = () => {
      readInputs();
      applyCombo(form, comboSelect.value);
      requestRender();
    };
  }
  on("[data-slip-phone]", (button) => {
    readInputs();
    form.sdt = button.dataset.slipPhone;
  });
  on("[data-slip-gmail]", (button) => {
    readInputs();
    form.gmail = button.dataset.slipGmail;
  });
  bindDateField("slipDueInput", (iso) => {
    form.hanTraNot = iso;
  });
  on("#slipPaySeg [data-pay]", (button) => {
    readInputs();
    form.thanhToan = button.dataset.pay;
    // the due date starts at the manager's number of days; Sales changes it to what the customer promised
    if (form.thanhToan !== "du" && !form.hanTraNot) form.hanTraNot = state.slip?.data?.hanTraNotGoc || "";
  });
  for (const selector of ["#slipFeeInput", "#slipBookPriceInput", "#slipPaidInput"]) {
    const moneyInput = queryPanel(selector);
    if (!moneyInput) continue;
    let shown = moneyInput.value; // what the box showed before this keystroke (for Backspace over a dot)
    moneyInput.oninput = (event) => {
      const { value: pretty, caret } = formatMoneyInput(moneyInput.value, moneyInput.selectionStart ?? undefined, shown, event?.inputType || "");
      shown = pretty;
      moneyInput.value = pretty;
      try {
        moneyInput.setSelectionRange(caret, caret);
      } catch {}
      if (selector === "#slipFeeInput") form.hpTuTin = false;
      if (selector !== "#slipPaidInput") {
        form.combo = "";
        if (comboSelect) comboSelect.value = "";
      }
      readInputs();
      const totalEl = queryPanel("#slipTotal");
      if (totalEl) totalEl.textContent = slipTotal(form) ? formatMoney(slipTotal(form)) : "—";
      const remainEl = queryPanel("#slipRemain");
      if (remainEl) remainEl.textContent = parseMoney(form.daTra) && slipRemain(form) ? formatMoney(slipRemain(form)) : "—";
    };
  }

  const closeButton = queryPanel("#closeSlipBtn");
  if (closeButton) {
    closeButton.onclick = async () => {
      readInputs();
      if (form.gmail && !EMAIL_PATTERN.test(form.gmail)) {
        form.msg = "Gmail chưa đúng dạng.";
        return requestRender();
      }
      if (!form.sdt && !form.gmail) {
        form.msg = "Phiếu cần ít nhất SĐT hoặc Gmail của khách.";
        return requestRender();
      }
      form.nhacXung = Boolean(pronounReminder(form)); // required: red field + reminder, like Tạo hồ sơ
      if (form.nhacXung) {
        form.msg = "";
        form.cuonThieu = true;
        return requestRender();
      }
      form.dang = true;
      form.msg = "";
      requestRender();
      const seen = state.slip?.data?.daChot; // Uỷ ban lượt 26c: phiếu khung đang thấy ⇒ máy chủ chặn chốt đè
      const response = await callCopilotApi("/api/tao-ho-so/phieu-chot", "POST", {
        conv: conversationId,
        nen: { id: seen?.id || "", luc: seen?.luc || "" },
        phieu: {
          sdt: form.sdt,
          gmail: form.gmail,
          xung: form.xung,
          diaChi: form.nuocNgoai ? "" : form.diaChi,
          khuVuc: form.khuVuc,
          nuocNgoai: Boolean(form.nuocNgoai),
          goi: form.goi || "",
          mon: form.mon || null,
          monTen: form.mon ? form.monTen || "" : "",
          combo: form.combo || "",
          hocPhi: parseMoney(form.hocPhi),
          sach: form.sach,
          tienSach: parseMoney(form.tienSach),
          thanhTien: slipTotal(form),
          nganHang: form.nganHang,
          ghiChu: noteText(form.ghiChuDong), // older servers read only this
          ghiChuDong: filledNoteLines(form.ghiChuDong),
          thanhToan: form.thanhToan || "du",
          daTra: form.thanhToan && form.thanhToan !== "du" ? parseMoney(form.daTra) : 0,
          hanTraNot: form.thanhToan && form.thanhToan !== "du" ? form.hanTraNot || "" : "",
        },
        phien: await readSession(),
      });
      form.dang = false;
      if (response.doiLai) {
        // người khác đã chốt hoặc huỷ phiếu này sau lúc khung mở ⇒ không lưu, giữ câu báo, đọc lại phiếu
        state.slipDropErr = response.loi;
        state.slipKept = Object.fromEntries(KEPT_FIELDS.map(([, key]) => [key, keptValue(form, key)])); // Uỷ ban lượt 27: chữ vừa gõ không mất
        state.slip = null;
        state.slipForm = null;
        return requestRender();
      }
      if (response.loi) {
        form.msg = response.loi;
        return requestRender();
      }
      markConversationHandled(conversationId, "phieu-chot"); // 18/12 thầy: handled ⇒ not marked unread again on leaving
      state.slipNote = "";
      state.slipDropErr = "";
      state.slipKept = null;
      state.slipAskDrop = false;
      state.slip = null; // read again ⇒ shows the closed slip
      state.slipForm = null;
      // BÍ THƯ 20/12: the due date was changed on the Trả nốt card while this slip was open ⇒ the new date was kept; say so once
      state.slipSavedNote = response.bao || "";
      // Uỷ ban lượt 36 ĐẸP: the Trả nốt block drops its old line ("Đã đổi hạn … sang …") and asks again (the slip may carry a new due date)
      debts.msg = "";
      debts.at = 0;
      requestRender();
    };
  }
  return readInputs;
}

// Uỷ ban lượt 27: bị chặn chốt đè thì chữ Sales vừa gõ không mất: hiện cạnh phiếu của người kia những ô khác với phiếu đó.
// Chỉ hiện cùng câu báo đỏ, nên tắt cùng lúc (Đọc lại, đổi hội thoại, Sửa phiếu, chốt xong).
// 27b: dòng còn hiện khi bấm Sửa phiếu (đúng lúc cần gõ lại); có cả Gói, Tiền sách, Khu vực. Tắt khi Đọc lại, đổi hội thoại, Huỷ, chốt xong.
const KEPT_FIELDS = [["SĐT", "sdt"], ["Gmail", "gmail"], ["Xưng hô", "xung"], ["Địa chỉ", "diaChi"], ["Khu vực", "khuVuc"], ["Gói", "goi"], ["Học phí", "hocPhi"],
  ["Sách", "sach"], ["Tiền sách", "tienSach"], ["Nhận tiền", "nganHang"], ["Ghi chú", "ghiChu"]];
const keptValue = (form, key) =>
  key === "diaChi" && form.nuocNgoai ? "" : key === "goi" ? choiceText(form) : key === "ghiChu" ? noteText(noteLinesOf(form)) : String(form[key] ?? "");
function renderKeptTyping(state, other) {
  if (!state.slipKept) return "";
  const same = (key, value) =>
    key === "hocPhi" || key === "tienSach" ? parseMoney(value) === Number(other?.[key] || 0)
    : key === "goi" ? value === (other ? choiceText(other) : "")
    : value === String(other?.[key] ?? "").trim();
  const rows = KEPT_FIELDS.map(([label, key]) => [label, String(state.slipKept[key] ?? "").trim(), key]).filter(([, value, key]) => value && !same(key, value));
  return rows.length ? `<div class="muted">Bản vừa gõ, chưa lưu: ${rows.map(([label, value]) => `${label}: <b>${escapeHtml(value)}</b>`).join(" · ")}</div>` : "";
}

// Huỷ phiếu: hỏi lại một dòng, rồi máy chủ xoá mềm.
function bindSlipDrop(state, form, conversationId) {
  const closed = state.slip?.data?.daChot;
  const drop = async () => {
    if (!closed || state.slipBusy) return;
    state.slipBusy = true;
    state.slipAskDrop = false;
    state.slipKept = null; // 19/12 lượt 32: chỉ tắt dòng "Bản vừa gõ" khi Huỷ đã xác nhận
    form.msg = "";
    requestRender();
    const response = await callCopilotApi("/api/tao-ho-so/phieu-huy", "POST", { conv: conversationId, id: closed.id, phien: await readSession() });
    state.slipBusy = false;
    if (response.daHuy) {
      // Uỷ ban lượt 26c: người khác huỷ trước ⇒ báo ai huỷ, lúc nào
      unmarkConversationHandled(conversationId, "phieu-chot");
      state.slipNote = response.loi;
      state.slip = null;
      state.slipForm = null;
      return requestRender();
    }
    if (response.loi) {
      // Uỷ ban lượt 26: máy chủ chặn (vd Page lớn vừa tạo hồ sơ từ phiếu này) ⇒ đọc lại ngay để khung đúng trạng thái, giữ câu báo
      state.slipDropErr = response.loi;
      state.slipKept = null;
      state.slip = null;
      state.slipForm = null;
      return requestRender();
    }
    unmarkConversationHandled(conversationId, "phieu-chot"); // không còn phiếu ⇒ chưa xử lý
    state.slipNote = "Đã huỷ phiếu.";
    state.slip = null; // read again
    state.slipForm = null;
    requestRender();
  };
  onPanelClick("#dropSlipBtn", () => {
    state.slipAskDrop = true;
    state.slipDropErr = "";
    form.msg = ""; // dòng "Bản vừa gõ" còn nguyên: bấm Quay lại thì chữ vẫn đó (Uỷ ban 27c, sổ nợ 1)
    requestRender();
  });
  onPanelClick("#dropSlipNoBtn", () => {
    state.slipAskDrop = false;
    requestRender();
  });
  onPanelClick("#dropSlipYesBtn", drop);
}
