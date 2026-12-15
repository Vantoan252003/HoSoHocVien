// Sales closing slip (phiếu chốt), 13/12 thầy duyệt: "sales bấm chốt mới thành phiếu".
// On the small page or personal Zalo, the server drafts a slip from the conversation (phone, Gmail Pancake recorded,
// the customer's own address text); Sales checks it and presses "Chốt". No "Tạo hồ sơ" and no sending here: that is
// done on the main page, where the slip is picked up again (findSlip / applySlip in handover-flow.js).
// Read-only on Pancake: the server only reads the conversation.

import { bindAskGv, renderAskGv } from "../checklist/checklist-view.js";
import { bindPanelHeader, renderPanelHeader } from "../panel-header.js";
import { callCopilotApi } from "../shared/api.js";
import { appState, onPanelClick, queryPanel, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";
import { bindPronounField, fieldRow, focusPronounInput, isTypingPronoun, renderPronounField, scrollToField } from "./form-fields.js";
import { choiceOf, choiceText, createCatalog, dropStaleChoice, formatMoney, formatVnTime, getSalesState, loadCreateCatalog, parseMoney, pickChoice, pronounReminder, readSession, saleChoices } from "./handover-flow.js";
import { BOOK_JOINER, bookList, bookPriceTotal, EMAIL_PATTERN, toggleBook } from "./templates.js";

const REGIONS = ["", "Miền Bắc", "Miền Trung", "Miền Nam"];

// 15/12 thầy: "Chắc chắn là có" ⇒ "Request Check trình độ" also on the small page and personal Zalo. The slip shows
// SỞ GIÁO DỤC's shared block (checklist-view.js): it picks the open conversation (Facebook or appState.zaloConvId) itself.

// 14/12 thầy: books = a compact drop-down, multi-choice, a tick on the chosen ones, no helper text.
// Shared with the main-page Tạo hồ sơ form. Only one menu is open at a time; the form re-renders, so the state lives here.
let openBookMenu = "";
export function renderBookChoices(id, value) {
  const chosen = bookList(value);
  const books = [...new Set([...(createCatalog.books || []), ...chosen])];
  if (createCatalog.priceListMissing) return `<input id="${id}Text" value="${escapeHtml(value || "")}" placeholder="gõ tên sách">`;
  if (!books.length) return `<div class="muted">${createCatalog.books ? "Chưa có sách nào đang bán" : "Đang tải danh mục sách…"}</div>`;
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
      ? `<button disabled title="Quản lý chưa chọn cách tính ngày cho món này">${escapeHtml(choice.ten)}</button>`
      : `<button data-choice="${escapeHtml(choice.key)}" aria-pressed="${current?.key === choice.key}">${escapeHtml(choice.ten)}</button>`,
  );
  return buttons.length ? `<div class="segmented" id="${id}">${buttons.join("")}</div>` : `<div class="muted">Chưa có khoá nào đang bán</div>`;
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
    buoc: data.dauChot ? "sua" : "cho", // cho = no sign of closing yet in this conversation
  };
}

const row = fieldRow;
const input = (id, value, placeholder, extra = "") => `<input id="${id}" value="${escapeHtml(value || "")}" placeholder="${placeholder}"${extra}>`;

function renderClosedSlip(form, closed) {
  const book = form.sach + (parseMoney(form.tienSach) ? ` · ${formatMoney(form.tienSach)}` : "");
  const rows = [
    ["SĐT", form.sdt],
    ["Gmail", form.gmail],
    ["Xưng hô", closed?.phieu?.xung],
    ["Địa chỉ", form.nuocNgoai ? "Ở nước ngoài" : form.diaChi],
    ["Khu vực", form.khuVuc],
    ["Combo", form.combo],
    ["Khoá", choiceText(form)],
    ["Học phí", formatMoney(form.hocPhi)],
    ["Sách", book],
    ["Thành tiền", formatMoney(slipTotal(form))],
    ["Nhận tiền", form.nganHang],
    ["Ghi chú", form.ghiChu],
  ].filter(([, value]) => String(value || "").trim());
  return `<div class="draft-form">${rows.map(([label, value]) => row(label, `<b>${escapeHtml(value)}</b>`)).join("")}
    <div class="handover-done">✓ Đã chốt phiếu${closed?.luc ? ` lúc ${formatVnTime(closed.luc)}` : ""}${closed?.nguoi ? ` · ${escapeHtml(closed.nguoi)}` : ""}</div>
    <div class="muted">${closed?.daNoi ? "Phiếu này đã dùng để tạo hồ sơ ở Page lớn." : "Khách sang Page lớn, bấm Tạo hồ sơ là máy tự điền các ô này."}</div>
    ${form.msg ? `<div class="error-text">${escapeHtml(form.msg)}</div>` : ""}
    ${closed?.daNoi ? "" : `<button id="editSlipBtn">Sửa phiếu</button>`}</div>`;
}

// 14/12 11:50 thầy: no small helper lines under the fields, here and on the main-page form.
function renderSlipForm(form, proposal, closed) {
  const banks = [...new Set([...(createCatalog.banks || []), form.nganHang].filter(Boolean))];
  const missing = [
    !form.sdt && !form.nuocNgoai && "SĐT",
    !form.gmail && "Gmail",
    !form.diaChi && !form.nuocNgoai && "địa chỉ",
    !form.goi && "khoá",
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
  const chips = (values, kind) =>
    (values || []).length > 1
      ? `<div class="suggestion-chips">${values.map((value) => `<button data-slip-${kind}="${escapeHtml(value)}">${escapeHtml(value)}</button>`).join("")}</div>`
      : "";
  const address = form.nuocNgoai
    ? row("Địa chỉ", `<b>Ở nước ngoài</b>`)
    : row(
        "Địa chỉ",
        `<textarea id="slipAddressInput" class="slip-address" rows="3" placeholder="địa chỉ nhận sách + ghi chú nhận hàng">${escapeHtml(form.diaChi)}</textarea>`,
      ) +
      row(
        "Khu vực",
        `<select id="slipRegionSelect">${REGIONS.map((region) => `<option value="${region}"${(form.khuVuc || "") === region ? " selected" : ""}>${region || "—"}</option>`).join("")}</select>`,
      );
  return `<div class="draft-form">
    <div class="muted">Máy soạn sẵn từ hội thoại. Xem lại, sửa chỗ sai rồi bấm Chốt.</div>
    ${row("Ở đâu", `<div class="segmented" id="slipAbroadSeg"><button data-abroad="0" aria-pressed="${!form.nuocNgoai}">Trong nước</button><button data-abroad="1" aria-pressed="${Boolean(form.nuocNgoai)}">Nước ngoài</button></div>`)}
    ${row("SĐT", input("slipPhoneInput", form.sdt, phonePlaceholder(form, proposal), ' inputmode="tel"') + chips(proposal.sdt, "phone"))}
    ${row("Gmail", input("slipGmailInput", form.gmail, "gmail học viên") + chips(proposal.gmail, "gmail"))}
    ${row("Xưng hô", renderPronounField(form), "xung", form.nhacXung ? pronounReminder(form) : "")}
    ${address}
    ${proposal.khacNlcb ? `<div class="error-text">Sales đang báo giá lớp videocall / trực tiếp trong hội thoại này. Phiếu chốt chỉ dùng cho khoá NLCB online.</div>` : ""}
    ${createCatalog.priceListMissing ? `<div class="error-text">Chưa đọc được bảng giá trên web Hồ sơ. Gõ tay học phí, sách và tiền sách.</div>` : ""}
    ${comboRow}
    ${row("Khoá", packages)}
    ${row("Học phí", input("slipFeeInput", form.hocPhi, "chọn gói để máy điền", ' inputmode="numeric"'))}
    ${row("Sách", renderBookChoices("slipBookMenu", form.sach))}
    ${row("Tiền sách", input("slipBookPriceInput", form.tienSach, bookList(form.sach).length ? "gõ tiền sách" : "0", ' inputmode="numeric"'))}
    ${row("Thành tiền", `<b id="slipTotal">${total ? formatMoney(total) : "—"}</b>`)}
    ${row("Nhận tiền", `<select id="slipBankSelect"><option value="">— chọn —</option>${banks.map((bank) => `<option${form.nganHang === bank ? " selected" : ""}>${escapeHtml(bank)}</option>`).join("")}</select>`)}
    ${row("Ghi chú", `<textarea id="slipNoteInput" rows="2" placeholder="vd người nhận là Dung, khách khó tính">${escapeHtml(form.ghiChu || "")}</textarea>`)}
    ${missing.length ? `<div class="muted">Còn thiếu: ${missing.join(", ")}. Vẫn chốt được, bổ sung sau bằng Sửa phiếu.</div>` : ""}
    ${form.msg ? `<div class="error-text">${escapeHtml(form.msg)}</div>` : ""}
    <button class="primary-btn" id="closeSlipBtn"${form.dang ? " disabled" : ""}>${form.dang ? "Đang lưu…" : closed ? "Lưu lại phiếu" : "Chốt"}</button>${closed ? `<button id="cancelSlipEditBtn">Thôi</button>` : ""}
  </div>`;
}

// The customer sent no number this round ⇒ the old numbers Pancake knows are only buttons under the box.
const phonePlaceholder = (form, proposal) =>
  proposal.sdtTuTin === false ? "bấm số cũ bên dưới hoặc gõ số mới" : form.nuocNgoai ? "không bắt buộc" : "số điện thoại";

export function renderClosingSlip(panelEl, conversationId) {
  const state = getSalesState(conversationId);
  const header = renderPanelHeader({
    mode: "sales",
    badge: "Sales",
    actionsHtml: state.slip?.data ? `<button class="icon-btn" id="rereadSlipBtn" title="Đọc lại hội thoại" aria-label="Đọc lại">↻</button>` : "",
  });
  const finish = () => {
    bindPanelHeader();
    onPanelClick("#rereadSlipBtn", () => {
      state.slip = null;
      state.slipForm = null;
      requestRender();
    });
  };

  if (!state.slip) loadSlip(conversationId);
  if (!state.slip || state.slip.loading || state.slip.data?.trang === "LON") {
    panelEl.innerHTML = `${header}<p class="note-text">Đang đọc hội thoại…</p>`;
    return finish();
  }
  if (state.slip.error) {
    panelEl.innerHTML = `${header}<p class="note-text error-text">${escapeHtml(state.slip.error)}</p><p class="note-text"><button id="retrySlipBtn">Thử lại</button></p>`;
    finish();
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
    <div class="card-sub">Ở đây chỉ lập phiếu. Tạo hồ sơ và gửi tài liệu làm ở Page lớn, máy tự nhận lại phiếu này.</div>
  </div>${renderAskGv()}`;
  let body;
  if (form.buoc === "cho") {
    body = `<div class="card-block tone-gray"><div class="card-label">CHƯA THẤY CHỐT</div><div class="card-sub">Chưa thấy Sales xin thông tin, báo học phí hay gửi số tài khoản trong hội thoại này.</div></div>
      <p class="pt-0 note-text"><button class="link-btn" id="openSlipBtn">Vẫn lập phiếu</button></p>`;
  } else if (form.buoc === "xong") {
    body = renderClosedSlip(form, closed);
  } else {
    body = renderSlipForm(form, proposal, closed);
  }
  const typingPronoun = isTypingPronoun(); // a re-render while typing ⇒ keep the caret
  panelEl.innerHTML = header + summary + body;
  finish();
  bindAskGv(() => data.ten || "");
  bindSlip(state, form, conversationId);
  if (typingPronoun) focusPronounInput();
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
      ["#slipNoteInput", "ghiChu"],
    ];
    for (const [selector, key] of fields) {
      const element = queryPanel(selector);
      if (element) form[key] = element.value.trim();
    }
  };
  const on = (selector, handler) =>
    onPanelClick(selector, (element) => {
      handler(element);
      requestRender();
    });

  on("#openSlipBtn", () => {
    form.buoc = "sua";
  });
  on("#editSlipBtn", () => {
    form.buoc = "sua";
    form.msg = "";
  });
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
  on("#slipAbroadSeg [data-abroad]", (button) => {
    readInputs();
    form.nuocNgoai = button.dataset.abroad === "1";
    // 21:34: no longer turns "Sách" into "PDF"; the book line just notes "gửi bản PDF".
    if (form.nuocNgoai) form.khuVuc = "Nước ngoài";
    else if (form.khuVuc === "Nước ngoài") form.khuVuc = "";
  });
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
    else if (sum != null) form.tienSach = formatMoney(sum) || "0 đ";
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
  for (const selector of ["#slipFeeInput", "#slipBookPriceInput"]) {
    const moneyInput = queryPanel(selector);
    if (!moneyInput) continue;
    moneyInput.oninput = () => {
      const pretty = formatMoney(moneyInput.value);
      moneyInput.value = pretty;
      const caret = Math.max(0, pretty.length - 2); // keep the caret before " đ"
      try {
        moneyInput.setSelectionRange(caret, caret);
      } catch {}
      if (selector === "#slipFeeInput") form.hpTuTin = false;
      form.combo = "";
      if (comboSelect) comboSelect.value = "";
      readInputs();
      const totalEl = queryPanel("#slipTotal");
      if (totalEl) totalEl.textContent = slipTotal(form) ? formatMoney(slipTotal(form)) : "—";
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
      const response = await callCopilotApi("/api/tao-ho-so/phieu-chot", "POST", {
        conv: conversationId,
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
          ghiChu: form.ghiChu,
        },
        phien: await readSession(),
      });
      form.dang = false;
      if (response.loi) {
        form.msg = response.loi;
        return requestRender();
      }
      state.slip = null; // read again ⇒ shows the closed slip
      state.slipForm = null;
      requestRender();
    };
  }
}
