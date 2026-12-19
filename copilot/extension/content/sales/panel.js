// Sales panel: hand-over for a student who just paid. No AI.
// 13/12 thầy chốt: "TẠO HỒ SƠ một bấm" (online NLCB, new + renewal) replaces "Gửi tài liệu". Detection → review form
// (checked live against the Hồ sơ app) → one click creates the profile, then 5 tasks: Hồ sơ, Pancake note (written by
// the server), web-Sales order + platform account (both SIMULATED), messages (pre-filled only). Drive step removed.

import { checklist } from "../checklist/checklist-store.js";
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
import { renderStaffAttention, bindStaffAttention } from "../context/staff-attention.js";
import { bindPanelHeader, renderPanelHeader } from "../panel-header.js";
import {
  bindReceiptLauncher,
  canUseReceipt,
  copyReceiptFromSeed,
  openReceiptDrawer,
  renderReceiptLauncher,
} from "../receipt/receipt-panel.js";
import { bindStudentCard, getStudentCourses, renderStudentCard } from "../profile-bridge/student-card.js";
import { appState, onPanelClick, queryPanel, queryPanelAll, requestRender } from "../shared/app-state.js";
import { copyText } from "../shared/clipboard.js";
import {
  activationDeadlineIso,
  addDaysIso,
  isoToDmy,
  parseDmyToIso,
  todayIsoVN,
} from "../shared/dates.js";
import { renderCountdownRing } from "../shared/countdown-ring.js";
import { escapeHtml } from "../shared/dom.js";
import { openConversation } from "../shared/pancake-dom.js";
import { bindNoteLines, noteLinesOf, readNoteLines, noteText, renderNoteLines } from "./note-lines.js";
import { renderBookChoices, renderClosingSlip, renderSaleChoices, toggleBookIn, toggleBookMenu } from "./closing-slip.js";
import { bindDebtCards, debts, renderDebtCards } from "./debt-cards.js";
import { bindPronounField, fieldRow, focusPronounInput, isTypingPronoun, keepTyped, pronounDiffersFromProfile, rememberTyping, renderPronounField, scrollToField } from "./form-fields.js";
import {
  applySlip,
  cancelCreateCountdown,
  checkProfileWithApp,
  choiceText,
  CREATE_COUNTDOWN_SECONDS,
  dropStaleChoice,
  pickChoice, // 15/12: was used by the Gói buttons but never imported ⇒ every press threw, the choice never changed
  createCatalog,
  createHandoverFlow,
  loadHandoverShortcuts,
  createNotices,
  keepCreatedFlow,
  listCreateNotices,
  acceptUnsureSending,
  displayDate,
  dropSlip,
  findSlip,
  formatVnTime,
  shouldSearchSlip,
  exportSimulatedOrders,
  fillCurrentMessage,
  fillNoteLine,
  flowMessages,
  formatMoney,
  formatMoneyInput,
  getSalesState,
  isOtherBank,
  findPreviousCourse,
  loadCreateCatalog,
  loadSalesProfile,
  missingFields,
  needsMessages,
  parseMoney,
  pullPendingNoteLine,
  resetProfileCheck,
  resetSalesState,
  sendMessagesAutomatically,
  startCreateCountdown,
} from "./handover-flow.js";
import { detectHandoverKind, PACKAGE_DAYS } from "./templates.js";

const previousCourseEnd = (flow) =>
  flow.cu?.den ? ` · hết hạn ${escapeHtml(displayDate(flow.cu.den))}` : flow.cu?.chuaKH ? " · chưa kích hoạt" : "";

// 15/12 thầy "lược hết… minimal": no "chưa có việc" block (the course code is on the student card); the reason is on hover.
function renderNoHandover(profile, flow) {
  const reason = profile.ck?.daGui
    ? "Đã gửi tài liệu / xác nhận gia hạn sau lần chuyển khoản gần nhất"
    : profile.ck
      ? "Có chuyển khoản nhưng chưa thấy nói chuyện gia hạn"
      : "Chưa thấy chuyển khoản";
  // 13/12 20:10 thầy: a slip closed on the small page / Zalo must show here, not only after "Tạo hồ sơ".
  const slips = (flow.phCho || []).length
    ? `<div class="draft-form"><div class="card-label" title="Máy chưa chắc phiếu nào của khách này: bấm đúng phiếu">PHIẾU CHỐT ĐANG CHỜ</div>${renderSlipChoices(flow)}</div>`
    : "";
  return `${slips}
    <p class="pt-0 note-text"><button class="link-btn" id="manualHandoverBtn" title="${escapeHtml(reason)}">Tạo hồ sơ</button></p>`;
}

// Waiting slips as buttons (data-slip-index ⇒ applySlip with "Sales chọn").
function renderSlipChoices(flow) {
  return `<div class="suggestion-chips">${(flow.phCho || [])
    .map(
      (slip, index) =>
        `<button data-slip-index="${index}"${slip.cach ? ` title="${escapeHtml(slip.cach)}"` : ""}>${escapeHtml(slip.ten || "Khách")} · ${escapeHtml(slip.nguon)} · ${formatVnTime(slip.luc)}</button>`,
    )
    .join("")}</div>`;
}

function pickSlip(flow, index) {
  const slip = (flow.phCho || [])[Number(index)];
  if (slip) applySlip(flow, slip, slip.cach ? `${slip.cach}, Sales chọn` : "Sales chọn");
}

function renderReviewForm(profile, flow) {
  // 13/12 thầy: confirm right in the panel, no other page. The Hồ sơ app checks every change (dry run).
  if (!flow.kq && !flow.kqDang) checkProfileWithApp(flow, profile);
  if (!flow.phTim) findSlip(flow, profile); // 13/12: closing slip made on the small page / Zalo
  const check = flow.kq || {};
  const appErrors = check.loi || [];
  const appWarnings = flow.canhBaoTao || check.canhBao || [];
  // `field` = key in missingFields(): a required field, red once "Tạo hồ sơ" was pressed while it is missing
  const missing = flow.nhacThieu ? missingFields(flow) : {};
  const row = (label, valueHtml, field = "") => fieldRow(label, valueHtml, field, missing[field]);
  const input = (id, value, placeholder, extra = "") => `<input id="${id}" value="${escapeHtml(value || "")}" placeholder="${placeholder}"${extra}>`;
  const endText = check.xem?.endText || isoToDmy(addDaysIso(flow.sd, PACKAGE_DAYS[flow.goi] || 0));
  // 15/12 thầy: Tự học / Sửa bài / Đồng hành from the price list; a retired package is not offered (nor kept as the default).
  if (dropStaleChoice(flow)) resetProfileCheck(flow);
  const packageButtons = renderSaleChoices("packageSeg", flow);

  const gmailRow = row(
    "Gmail",
    input("handoverGmailInput", flow.gmail, "") +
      (profile.gmail.length > 1 && flow.gmail !== flow.phieu?.goc?.phieu?.gmail
        ? `<div class="suggestion-chips">${profile.gmail.map((gmail) => `<button data-gmail="${escapeHtml(gmail)}">${escapeHtml(gmail)}</button>`).join("")}</div>`
        : ""),
    "gmail",
  );

  let startRows;
  if (flow.gh) {
    startRows = row("Bắt đầu", `<b>Chưa kích hoạt</b>`);
  } else if (flow.chuaKH) {
    startRows = row(
      "Bắt đầu",
      `<b>Chưa kích hoạt</b><div class="muted">hạn kích hoạt ${displayDate(activationDeadlineIso(todayIsoVN()))} · <button class="link-btn" id="hasStartDateBtn">khách đã hẹn ngày</button></div>`,
    );
  } else {
    startRows =
      row(
        "Bắt đầu",
        `<input id="handoverStartInput" value="${escapeHtml(flow.sdGo ?? isoToDmy(flow.sd))}" placeholder="dd/mm/yyyy" inputmode="numeric"${flow.sdCau ? ` title="${escapeHtml(flow.sdCau)}"` : ""}><div class="muted">${
          flow.sdCau ? `<button class="link-btn" id="startTomorrowBtn">dùng ngày đăng ký +1</button> ·` : ""
        } <button class="link-btn" id="noStartDateBtn">khách chưa hẹn ngày</button></div>`,
        "batDau",
      ) +
      row("Hết hạn", `<b>${escapeHtml(displayDate(endText))}</b>`) +
      row(
        "Từ bài",
        // 13/12 thầy: pick from the curriculum in use (nlcb-7), no default, cannot go past the last lesson
        (createCatalog.lessons || []).length
          ? `<select id="handoverLessonSelect"><option value="">— chọn bài —</option>${createCatalog.lessons
              .map((lesson) => `<option value="${lesson.so}"${flow.bai === lesson.so ? " selected" : ""}>${escapeHtml(lessonOption(lesson.so))}</option>`)
              .join("")}</select>`
          : `<div class="muted">—</div>`,
        "bai",
      );
  }
  const pronounRow = row("Xưng hô", renderPronounField(flow, needsMessages(flow) ? missing.xung : ""), needsMessages(flow) ? "xung" : "");

  const banks = createCatalog.banks || [];
  // 13/12 thầy: "Trả bằng" removed (TIỀN MẶT … ⇒ cash); KHÁC must be typed in.
  const bankSelect = `<select id="handoverBankSelect"><option value="">— chọn —</option>${banks
    .map((bank) => `<option${flow.nh === bank ? " selected" : ""}>${escapeHtml(bank)}</option>`)
    .join("")}</select>${isOtherBank(flow.nh) ? input("handoverOtherBankInput", flow.nhKhac, "ghi rõ nơi nhận tiền") : ""}`;
  const regionSelect = `<select id="handoverRegionSelect">${["", "Miền Bắc", "Miền Trung", "Miền Nam", "Nước ngoài"]
    .map((region) => `<option value="${region}"${(flow.khuVuc || "") === region ? " selected" : ""}>${region || "—"}</option>`)
    .join("")}</select>`;
  const moreFields = `<details id="handoverMoreFields"${flow.moThem ? " open" : ""}><summary class="muted">Sách, SĐT, địa chỉ</summary><div class="draft-form handover-more-fields">
      ${row("SĐT", input("handoverPhoneInput", flow.sdt ?? (profile.sdt?.[0] || ""), "", ' inputmode="tel"'))}
      ${row("Sách", renderBookChoices("handoverBookMenu", flow.sach))}
      ${row("Tiền sách", input("handoverBookPriceInput", flow.tienSach, "0", ' inputmode="numeric"'))}
      ${flow.khuVuc === "Nước ngoài" ? "" : row("Địa chỉ", input("handoverAddressInput", flow.diaChi, ""))}
      ${row("Khu vực", regionSelect)}
      ${row("Ghi chú", renderNoteLines("handoverNote", (flow.ghiChuDong = Array.isArray(flow.ghiChuDong) ? flow.ghiChuDong : noteLinesOf(flow))))}
    </div></details>`;

  const checkLine = !flow.kqDang && check.ma && !appErrors.length ? `<div class="muted">Mã mới: <b>${escapeHtml(check.ma)}</b></div>` : "";
  // 19/12 trả nốt: khách mới cọc (chưa trả đủ) ⇒ chưa tạo hồ sơ; Sales bấm "Đã trả đủ" ở Checklist (hoặc máy thấy tiền về) thì mở
  const depositBlock = flow.phieu?.goc?.choTraDu || "";
  const actions = flow.canhBaoTao
    ? `<button class="primary-btn" id="acceptWarningsBtn">Vẫn tạo hồ sơ</button><button id="editAfterWarningBtn">Sửa lại</button>`
    : `<button class="primary-btn" id="confirmHandoverBtn"${flow.taoDang || depositBlock ? " disabled" : ""}${depositBlock ? ' style="opacity:.45;cursor:not-allowed"' : ""}>${flow.taoDang ? "Đang tạo…" : "Tạo hồ sơ"}</button><button id="postponeHandoverBtn">Để sau</button>`;
  const oldProfile = flow.gh ? `<div class="muted">mã cũ ${escapeHtml(flow.prevMa || (check.cu?.length ? "…" : "chưa tìm thấy trong Hồ sơ"))}${flow.prevMa ? previousCourseEnd(flow) : ""}</div>` : "";

  const slipLine = flow.phieu
    ? `<div class="muted"${flow.phieu.cach ? ` title="khớp theo ${escapeHtml(flow.phieu.cach)}"` : ""}>✓ Phiếu chốt <b>${escapeHtml(flow.phieu.nguon)}</b>${
        flow.phieu.nguoi ? ` · ${escapeHtml(flow.phieu.nguoi)}` : ""
      } · ${formatVnTime(flow.phieu.luc)} · <button class="link-btn" id="dropSlipBtn">không phải khách này</button></div>${
        flow.phieu.goc?.choTraDu ? `<div class="error-text">${escapeHtml(flow.phieu.goc.choTraDu)}</div>` : ""}`
    : (flow.phCho || []).length
      ? `<div class="card-label">PHIẾU CHỐT ĐANG CHỜ</div>${renderSlipChoices(flow)}`
      : "";

  return `<div class="draft-form">
    ${slipLine}
    ${row("Loại", `<div class="segmented" id="handoverKindSeg"><button data-renewal="0" aria-pressed="${!flow.gh}">Học viên mới</button><button data-renewal="1" aria-pressed="${flow.gh}"${flow.cu ? "" : " disabled"}>Gia hạn</button></div>${oldProfile}${
      flow.cu ? "" : `<div class="muted">Gia hạn: ghi chú chưa có mã khoá cũ</div>` // 15/12 Uỷ ban đợt 2: a greyed button says why
    }`)}
    ${gmailRow}
    ${row("Gói", packageButtons, "goi")}
    ${startRows}
    ${pronounRow}
    ${row("Thành tiền", input("handoverAmountInput", formatMoney(flow.tien), "", ' inputmode="numeric"'), "tien")}
    ${row("Nhận tiền", bankSelect, "nhan")}
    ${moreFields}
    ${checkLine}
    ${appErrors.map((text) => `<div class="error-text">${escapeHtml(text)}</div>`).join("")}
    ${appWarnings.map((text) => `<div class="error-text">⚠ ${escapeHtml(text)}</div>`).join("")}
    ${flow.msg ? `<div class="${/^Đã/.test(flow.msg) ? "muted" : "error-text"}">${escapeHtml(flow.msg)}</div>` : ""}
    ${actions}
  </div>`;
}

// Same words in the drop-down and on the confirm step (the customer message keeps its own "BÀI 2: …").
const lessonOption = (number) => {
  const lesson = (createCatalog.lessons || []).find((item) => item.so === number);
  return lesson ? `Bài ${lesson.so}: ${lesson.ten}` : number ? `Bài ${number}` : "";
};

function renderCreateCountdown(endsAt) {
  return `<div class="countdown-ring-row" id="createCountdownRing" title="Bấm Hoàn tác nếu muốn dừng">${renderCountdownRing(endsAt, CREATE_COUNTDOWN_SECONDS)}</div>`;
}

// Step 2 of 2 (13/12 thầy): summary to confirm, then a 10-second countdown that can still be undone.
function renderConfirmStep(profile, flow) {
  const warnings = flow.canhBaoDaDongY || flow.kq?.canhBao || [];
  const start = flow.gh || flow.chuaKH ? "Chưa kích hoạt" : displayDate(flow.sd);
  const rows = [
    ["Học viên", profile.ten || "—"],
    ["Loại", flow.gh ? `Gia hạn${flow.prevMa ? ` · mã cũ ${flow.prevMa}` : ""}` : "Học viên mới"],
    ["Gmail", flow.gmail],
    ["Gói", choiceText(flow)],
    ["Bắt đầu", start],
    ["Thành tiền", formatMoney(flow.tien)],
    ["Nhận tiền", isOtherBank(flow.nh) ? `Khác: ${flow.nhKhac || ""}` : flow.nh],
    ...(flow.gh || flow.chuaKH ? [] : [["Từ bài", lessonOption(flow.bai)]]),
    ["Xưng hô", flow.xung || "—"],
    ...(flow.phieu ? [["Phiếu chốt", `${flow.phieu.nguon}${flow.phieu.nguoi ? ` · ${flow.phieu.nguoi}` : ""}`]] : []),
  ];
  const actions = flow.dem
    ? `${renderCreateCountdown(flow.dem.endsAt)}<button class="primary-btn danger-btn" id="undoCreateBtn">Hoàn tác</button>`
    : `<button class="primary-btn" id="confirmCreateBtn">${warnings.length ? "Vẫn xác nhận tạo" : "Xác nhận tạo"}</button><button id="backToFormBtn">Sửa lại</button>`;
  return `<div class="draft-form">
    <div class="card-label">${flow.dem ? "ĐANG TẠO" : "XÁC NHẬN"}</div>
    ${rows.map(([label, value]) => `<div class="field-row"><div class="field-label">${label}</div><div><b>${escapeHtml(value || "")}</b></div></div>`).join("")}
    ${pronounDiffersFromProfile(flow) ? `<div class="error-text">⚠ Xưng hô theo phiếu chốt, khác hồ sơ đang ghi: ${escapeHtml(flow.xungHS)}</div>` : ""}
    ${warnings.map((text) => `<div class="error-text">⚠ ${escapeHtml(text)}</div>`).join("")}
    ${actions}
  </div>`;
}

// Tasks after the profile is created (13/12). The profile is already saved; the note is written by the server.
function buildTaskList(flow) {
  const messages = flowMessages(flow);
  const hasMoreMessages = flow.tin < messages.length;
  const current = messages[flow.tin];
  const created = flow.kqTao || {};
  const notActivated = !flow.gh && flow.chuaKH; // new student without a start date: send nothing (thầy 13/12)

  const profileTask = {
    k: "hs",
    t: "Hồ sơ học viên",
    m: `Mã ${flow.maMoi}${created.daCo ? " · đã tạo trước đó" : ""}`,
    xong: true,
  };

  let noteTask;
  if (flow.gcTT === "kiem") {
    noteTask = { k: "gc", t: "Ghi chú Pancake", m: "Đang kiểm trên Pancake…", dong: flow.gcDong };
  } else if (flow.gcTT === "luu") {
    const savedMessage = flow.gcMay === "co" ? "Đã có sẵn" : "Đã ghi";
    noteTask = { k: "gc", t: "Ghi chú Pancake", m: savedMessage, xong: true }; // the code is on the line above
  } else {
    const failReason = flow.gcLy ? `Chưa ghi được (${flow.gcLy})` : "";
    noteTask = {
      k: "gc",
      t: "Ghi chú Pancake",
      // 15/12 thầy "không cắt phần quan trọng": without Enter the course code never reaches the note ⇒ said here too
      m: failReason + (flow.xong.gc ? `${failReason ? ". " : ""}Nhấn Enter ở ô ghi chú.` : `${failReason ? ". " : ""}Điền sẵn rồi nhấn Enter ở ô ghi chú.`),
      dong: flow.gcDong,
      nut: flow.xong.gc ? "Điền lại" : "Điền sẵn",
      phu: "Chép",
    };
  }

  // 15/12: HỌC VIÊN, plus Đồng hành for a Đồng hành course; a note when the course is not on the badge list yet.
  const tagResultText = ({ tagDa = [], tagDaCo = [], tagCoSan, tagBao }) => {
    const done = tagDa.length ? tagDa : tagCoSan ? [] : ["HỌC VIÊN"];
    const lines = [];
    if (done.length) lines.push(`Đã gắn ${done.join(", ")}`);
    if (tagDaCo.length) lines.push(`Đã có sẵn ${tagDaCo.join(", ")}`);
    if (tagBao) lines.push(tagBao);
    return lines.join(" · ");
  };

  // BÍ THƯ 13/12: on error say clearly "Sales gắn tay"; the machine does not retry (no "Gắn lại" button).
  const tagTask = {
    k: "tag",
    t: "Tag Pancake",
    m:
      flow.tagTT === "ok"
        ? tagResultText(flow)
        : flow.tagTT === "loi"
          ? flow.tagLy
          : "Đang gắn…",
    xong: flow.tagTT === "ok",
  };

  const order = created.donSales;
  const orderTask = { k: "ds", t: "Web Sales (mô phỏng)", m: order?.ok ? `Đơn ${order.maDon}` : "Chưa gửi được", xong: Boolean(order?.ok), phu: "Xuất Excel" };
  const account = created.nenTang;
  const accountTask = {
    k: "nt",
    t: "Tài khoản nền tảng (mô phỏng)", // Sales must see these are not real yet
    m: account?.ok
      ? `${account.gmail} · ${account.chuaKichHoat ? "chưa kích hoạt" : `mở từ ${displayDate(account.moTu)}`}${account.canhBao ? ` ⚠ ${account.canhBao}` : ""}`
      : "Chưa tạo được",
    xong: Boolean(account?.ok),
  };

  let messageTask;
  if (notActivated) {
    messageTask = { k: "tin", t: "Tin cho học viên", m: "Không gửi: khách chưa hẹn ngày học", xong: true };
  } else if (flow.guiBuoc === "chuaChac") {
    // 15/12 Uỷ ban đợt 4: nobody knows which messages went ⇒ no offer to send again until the chat has been looked at
    const known = (flow.daGuiTin || []).length;
    messageTask = {
      k: "tin",
      t: "Tin cho học viên",
      m: `${known ? `Đã đi ${known} tin. ` : ""}Chưa chắc tin ${flow.tin + 1} trở đi đã đi, xem hội thoại trước khi gửi.`,
      phu: hasMoreMessages ? "Đã xem hội thoại" : "",
      xong: false,
    };
  } else if (flow.guiBuoc === "loi") {
    // Machine unsure, or sending stopped: the rest is filled one by one, the person sends.
    const shortcutHint = current?.anh ? ` (ảnh: phím tắt /${current.ma})` : current?.tay ? ` (phím tắt /${current.ma}, chọn trong gợi ý)` : "";
    messageTask = {
      k: "tin",
      t: "Tin cho học viên: gửi tay",
      m: !hasMoreMessages
        ? "Đã gửi hết"
        : (flow.daGuiTin || []).length && !flow.dien && flow.tin === (flow.daGuiTin || []).length
          ? `Đã đi ${flow.daGuiTin.length} tin. Gửi tay từ tin ${flow.tin + 1}/${messages.length}${current.anh || current.tay ? `: /${current.ma}` : ""}`
        : flow.dien
          ? `Tin ${flow.tin + 1}/${messages.length} đã điền sẵn${shortcutHint}`
          : `Tin ${flow.tin + 1}/${messages.length}${current.anh || current.tay ? `: /${current.ma}` : ""}`,
      nut: hasMoreMessages ? (flow.dien ? "Điền lại" : "Điền") : "",
      phu: hasMoreMessages && flow.dien ? "Đã gửi" : "",
      xong: !hasMoreMessages,
    };
  } else {
    const missingImages = messages.filter((message) => message.anh && !createCatalog.hasImages[message.ma]);
    const missingText = missingImages.length
      ? ` Gửi tay bằng phím tắt: ${missingImages.map((message) => `/${message.ma}`).join(", ")}`
      : "";
    messageTask = {
      k: "tin",
      t: "Tin cho học viên",
      m:
        flow.guiBuoc === "xong"
          ? `Đã gửi ${(flow.daGuiTin || []).length} tin.${missingText}`
          : flow.guiBuoc === "dang"
            ? "Đang gửi…"
            : "",
      xong: flow.guiBuoc === "xong" && !missingImages.length,
    };
  }
  const receiptTask = canUseReceipt()
    ? {
        k: "bl",
        t: "Biên lai thu tiền",
        m: flow.xong?.bl
          ? `Đã xuất${flow.blSo ? ` · ${flow.blSo}` : ""}`
          : [flow.maMoi ? `Mã ${flow.maMoi}` : "", formatMoney(flow.tien)].filter(Boolean).join(" · "),
        nut: flow.xong?.bl ? "Chép lại" : "Chép ảnh",
        phu: "Xem",
        xong: Boolean(flow.xong?.bl),
      }
    : null;
  // 15/12 thầy: tags only on the main page ⇒ small page / Zalo show no tag line at all (nothing to tag by hand)
  return [
    profileTask,
    noteTask,
    ...(flow.tagTT === "bo" ? [] : [tagTask]),
    orderTask,
    accountTask,
    messageTask,
    ...(receiptTask ? [receiptTask] : []),
  ];
}

// 13/12 thầy: the drafted messages, step 1 editable ("Xác nhận"), step 2 read-only ("Gửi tự động").
// 16/12 Uỷ ban ô gõ, mục 3c: each edit box has a fixed id (from the message code), so the shared typing guard finds it
// again after a redraw and puts back the caret and the selection; the text itself is kept in flow.sua on every keystroke.
export function renderMessageReview(flow) {
  if (!needsMessagesShown(flow)) return "";
  const editable = flow.guiBuoc === "xem";
  const items = flowMessages(flow)
    .map((message, index) => {
      // 15/12 tối thầy: a quick reply the machine could not use is never replaced by a made-up sentence
      if (message.tay) return `<div class="muted error-text">${index + 1}. /${message.ma} · ${escapeHtml(message.loi)}. Gửi bằng phím tắt trên Pancake</div>`;
      if (message.anh) {
        const what = message.ma === "gtl4" ? "6 ảnh" : "ảnh";
        const source = createCatalog.hasImages[message.ma] ? "" : " · gửi tay";
        return `<div class="muted">${index + 1}. /${message.ma} · ${what}${source}</div>`;
      }
      const body = editable
        ? `<textarea class="handover-message-edit" id="handoverMessage-${message.ma}" data-edit-message="${message.ma}" rows="${Math.min(8, Math.ceil(message.t.length / 48) + 1)}">${escapeHtml(message.t)}</textarea>`
        : `<div class="handover-message-text">${escapeHtml(message.t)}</div>`;
      // 15/12 Uỷ ban: text pieces (gtl2a, gtl4b…) are not Pancake shortcuts ⇒ number only; the text is shown in full
      return `<div class="muted" title="${message.ma}">${index + 1}.</div>${body}`;
    })
    .join("");
  const actions = editable
    ? `<button class="primary-btn" id="confirmMessagesBtn">Xác nhận</button>`
    : flow.guiBuoc === "xn"
      ? `<button class="primary-btn danger-btn" id="sendMessagesBtn">Gửi tự động</button><button id="backToMessagesBtn">Sửa lại</button>`
      : ""; // 15/12 Uỷ ban: "Đang gửi…" is already on the task line
  return `<div class="card-label handover-message-title">${editable ? "TIN SẼ GỬI" : "GỬI TIN"}</div>${items}${actions}`;
}
const needsMessagesShown = (flow) => !(!flow.gh && flow.chuaKH) && ["xem", "xn", "dang"].includes(flow.guiBuoc);

function handoverReceiptSeed(profile, flow) {
  const totalAmount = parseMoney(flow.tien);
  const bookAmount = parseMoney(flow.tienSach);
  const tuitionFee = totalAmount > bookAmount ? totalAmount - bookAmount : totalAmount;
  const endText = flow.kq?.xem?.endText || (flow.sd ? isoToDmy(addDaysIso(flow.sd, PACKAGE_DAYS[flow.goi] || 0)) : "");
  const thoiHan =
    flow.gh || flow.chuaKH
      ? "Chưa kích hoạt (hạn 6 tháng kể từ ngày đăng ký)"
      : flow.sd && endText
        ? `${displayDate(flow.sd)} – ${displayDate(endText)}`
        : "";
  return {
    tenKhach: profile?.ten || "",
    ma: flow.maMoi || "",
    khoaHoc: choiceText(flow), // the course name in front comes from the manager's receipt settings
    thoiHan,
    hocPhi: tuitionFee || "",
    sach: flow.sach && flow.sach !== "Không" ? flow.sach : "",
    tienSach: bookAmount || "",
    nganHang: isOtherBank(flow.nh) ? flow.nhKhac || "" : flow.nh || "",
    lienHe: [flow.sdt, flow.gmail].filter(Boolean).join(" · "),
    goi: flow.goi || "", // reservation looked up in the package table when the receipt is made (17/12 Uỷ ban)
  };
}

function renderTaskList(flow, conversationId) {
  const tasks = buildTaskList(flow);
  const isDone = (task) => Boolean(task.xong);
  // No ✓ but must not block "✓ Xong": a tag error (Sales tags by hand), a note only filled in,
  // and Biên lai (optional here if Sales already sent it from Phiếu chốt).
  const isSettled = (task) =>
    isDone(task) ||
    task.k === "bl" ||
    (task.k === "tag" && flow.tagTT === "loi") ||
    (task.k === "gc" && Boolean(flow.xong.gc) && flow.gcTT !== "kiem");
  const rows = tasks
    .map((task, index) => {
      const done = isDone(task);
      const buttons =
        (task.nut ? `<button data-handover-task="${task.k}">${task.nut}</button>` : "") +
        (task.phu ? `<button data-handover-task="${task.k}-alt" class="secondary-btn">${task.phu}</button>` : "");
      return `<div class="handover-task${done ? " is-done" : ""}">
        <span class="handover-task-icon">${done ? "✓" : index + 1}</span>
        <div><b>${task.t}</b>${task.m ? `<div class="muted">${escapeHtml(task.m)}</div>` : ""}${task.dong ? `<div class="handover-note-line">${escapeHtml(task.dong)}</div>` : ""}</div>
        ${buttons}
      </div>`;
    })
    .join("");
  const allDone = tasks.every(isSettled);
  const message = flow.msg ? `<div class="${/^Đã/.test(flow.msg) ? "muted" : "error-text"}">${escapeHtml(flow.msg)}</div>` : "";
  const footer = allDone
    ? `<div class="handover-done">✓ Xong${flow.gcTT === "dien" ? " · nhớ nhấn Enter ở ô ghi chú" : ""}</div><button class="link-btn" id="restartHandoverBtn">Làm lại từ đầu</button>`
    : `<button id="restartHandoverBtn">Làm lại từ đầu</button>`;
  return `<div class="draft-form">${rows}${renderReceiptLauncher(conversationId, { mode: "embedded" })}${renderMessageReview(flow)}${message}${footer}</div>`;
}

// 15/12 UBKT đợt 4 mục 5: a countdown or its outcome that belongs to another conversation, shown on the one open.
function renderCreateNotices() {
  return listCreateNotices()
    .map((notice) => {
      const who = escapeHtml(notice.ten || "khách");
      const open = `<button class="secondary-btn" data-notice-open="${escapeHtml(notice.conv)}">Mở hội thoại</button>`;
      const seen = `<button class="link-btn" data-notice-seen="${escapeHtml(notice.conv)}">Đã thấy</button>`;
      if (notice.kieu === "dem") {
        return `<div class="card-block tone-amber create-notice"><b>Sắp tạo hồ sơ cho ${who}</b>
          <span data-notice-ring="${escapeHtml(notice.conv)}">${renderCountdownRing(notice.endsAt, CREATE_COUNTDOWN_SECONDS)}</span>
          <button class="primary-btn danger-btn" data-notice-undo="${escapeHtml(notice.conv)}">Hoàn tác</button>${open}</div>`;
      }
      const text =
        notice.kieu === "xong"
          ? `Đã tạo hồ sơ ${escapeHtml(notice.ma || "")} cho ${who}. Việc còn lại ở hội thoại đó.`
          : `Chưa tạo hồ sơ cho ${who}: ${escapeHtml(notice.chu || "")}`;
      return `<div class="card-block ${notice.kieu === "xong" ? "tone-green" : "tone-red"} create-notice"><b>${text}</b>${open}${seen}</div>`;
    })
    .join("");
}
export function bindCreateNotices() {
  const undo = (conv) => {
    const flow = listCreateNotices().find((notice) => notice.conv === conv && notice.kieu === "dem")?.flow;
    if (flow && cancelCreateCountdown(flow)) flow.msg = "Đã hoàn tác. Chưa tạo gì.";
    requestRender();
  };
  queryPanelAll("[data-notice-undo]").forEach((button) => {
    // undo on press-down, as on the conversation's own Hoàn tác button
    button.onpointerdown = (event) => (event.button === undefined || event.button === 0) && undo(button.dataset.noticeUndo);
    button.onclick = () => undo(button.dataset.noticeUndo);
  });
  onPanelClick("[data-notice-seen]", (button) => {
    createNotices.delete(button.dataset.noticeSeen);
    requestRender();
  });
  // 19/12 thầy: mọi danh sách bấm mở hội thoại đều qua cửa cảnh báo chưa đọc (openConversation hỏi trước khi chuyển).
  // Không làm gì khác ở đây: thông báo giữ nguyên dù chọn Chuyển hay Quay lại, không đổi tab, không đóng khung.
  onPanelClick("[data-notice-open]", (button) => openConversation(button.dataset.noticeOpen));
}

// 15/12 UBKT đợt 4 mục 9: created profiles whose task list was set aside by "Làm lại từ đầu" / re-read.
function renderKeptFlows(state) {
  return (state.daTao || [])
    .map((kept, index) => {
      const left = buildTaskList(kept).filter((task) => !task.xong && task.k !== "bl").length;
      return `<div class="note-text handover-kept">Hồ sơ ${escapeHtml(kept.maMoi || "")} đã tạo${left ? ` · còn ${left} việc` : ""}
        <button class="link-btn" data-kept-index="${index}">Mở lại danh sách việc</button></div>`;
    })
    .join("");
}
function bindKeptFlows(state) {
  onPanelClick("[data-kept-index]", (button) => {
    const [kept] = state.daTao.splice(Number(button.dataset.keptIndex), 1);
    if (!kept) return;
    keepCreatedFlow(state); // the flow now on screen, if it was created too
    cancelCreateCountdown(state.flow);
    state.flow = kept;
    requestRender();
  });
}

export function renderSalesPanel(panelEl) {
  loadCreateCatalog();
  // 13/12: small page / Zalo ⇒ closing slip only (no Tạo hồ sơ, no sending).
  const mainPage = createCatalog.pages?.lon;
  const smallPage = checklist.data?.trangId?.NHO;
  const slipConversationId = !appState.activeConvId
    ? appState.zaloConvId
    : (smallPage && appState.activeConvId.startsWith(`${smallPage}_`)) || (mainPage && !appState.activeConvId.startsWith(`${mainPage}_`))
      ? appState.activeConvId
      : null;
  if (slipConversationId) {
    renderClosingSlip(panelEl, slipConversationId);
    const notices = renderCreateNotices();
    if (notices) {
      panelEl.firstElementChild?.insertAdjacentHTML("afterend", notices);
      bindCreateNotices();
    }
    return;
  }

  const conversationId = appState.activeConvId;
  const state = conversationId ? getSalesState(conversationId) : null;
  const salesTab = getSalesTab();
  if (salesTab !== "chat") {
    const tabHeader =
      renderPanelHeader({
        mode: "sales",
        badge: "Sales",
        actionsHtml: renderFollowHeaderBtn(),
        tabsHtml: renderSalesTabs(),
      }) + renderCreateNotices();
    panelEl.innerHTML = tabHeader + (salesTab === "wait" ? renderDebtCards() + renderSalesWaitingTab() : renderSalesFollowingTab()); // 19/12: thẻ Trả nốt trên đầu tab Chờ
    const studentName = () => state?.profile?.data?.ten || "";
    bindPanelHeader();
    bindFollowHeaderBtn(studentName);
    bindSalesTabs();
    bindCreateNotices();
    if (salesTab === "wait") bindSalesWaitingTab(), bindDebtCards();
    if (salesTab === "follow") bindSalesFollowingTab(studentName);
    return;
  }
  createNotices.delete(conversationId); // its own outcome is on screen now
  if (conversationId) loadHandoverShortcuts(); // main page only: the hand-over messages are its quick replies
  let syncInputs = null;
  // 17/12 thầy: đưa khối "Gửi yêu cầu cho GV" (Check trình độ + Phản hồi gấp) lên đầu khung Hội thoại, không để cuối
  const askGv = renderAskGv();
  const hideCardReceipt = state?.flow?.buoc === "xong";
  const header =
    renderPanelHeader({
      mode: "sales",
      badge: "Sales",
      tabsHtml: renderSalesTabs(),
      actionsHtml:
        renderFollowHeaderBtn() +
        (state?.profile?.data
          ? `<button class="icon-btn" id="rereadSalesBtn" title="Đọc lại hội thoại" aria-label="Đọc lại">↻</button>`
          : ""),
    }) +
    renderCreateNotices() +
    askGv +
    (state ? renderKeptFlows(state) : "") +
    renderStudentCard({ hideReceipt: hideCardReceipt }) +
    renderStaffAttention();

  const finish = () => {
    const studentName = () => state?.profile?.data?.ten || "";
    bindPanelHeader();
    bindFollowHeaderBtn(studentName);
    bindSalesTabs(() => syncInputs?.());
    bindStudentCard({ hideReceipt: hideCardReceipt });
    bindStaffAttention();
    bindAskGv(studentName);
    bindCreateNotices();
    if (state) bindKeptFlows(state);
    onPanelClick("#rereadSalesBtn", () => {
      debts.at = 0; // ↻ cũng hỏi lại khối Trả nốt
      cancelCreateCountdown(state?.flow); // re-reading during the countdown = cancel, nothing is created
      resetSalesState(conversationId);
      requestRender();
    });
  };

  if (!conversationId) {
    panelEl.innerHTML = `${header}<p class="note-text">Bấm vào hội thoại khách hàng để làm việc.</p>`;
    finish();
    return;
  }
  if (!state.profile) loadSalesProfile(conversationId);
  if (!state.profile || state.profile.busy) {
    panelEl.innerHTML = `${header}<p class="note-text">Đang đọc hội thoại…</p>`;
    finish();
    return;
  }
  if (state.profile.loi) {
    panelEl.innerHTML = `${header}<p class="note-text error-text">${escapeHtml(state.profile.loi)}</p><p class="note-text"><button id="retrySalesBtn">Thử lại</button></p>`;
    finish();
    onPanelClick("#retrySalesBtn", () => {
      state.profile = null;
      requestRender();
    });
    return;
  }

  const profile = state.profile.data;
  state.flow ??= createHandoverFlow(profile);
  const flow = state.flow;
  pullPendingNoteLine(conversationId, flow);

  // 13/12 20:10 thầy: closed on the small page / Zalo ⇒ no transfer message here, but a matched slip also means
  // there is a profile to create, shown on the first screen.
  if (flow.cu && !flow.cuTim) findPreviousCourse(flow, profile);
  if (shouldSearchSlip(flow)) findSlip(flow, profile);
  const paid = detectHandoverKind(profile, flow.cu);
  const detected = paid || (flow.phieu ? (flow.cu ? "gh" : "moi") : null);
  if (!detected && flow.buoc === "phat") {
    const managerNoCardReceipt = !getStudentCourses(conversationId).length
      ? renderReceiptLauncher(conversationId, { mode: "manager" })
      : "";
    panelEl.innerHTML = header + managerNoCardReceipt + renderNoHandover(profile, flow);
    finish();
    if (managerNoCardReceipt) bindReceiptLauncher(conversationId, () => handoverReceiptSeed(profile, flow));
    onPanelClick("#manualHandoverBtn", () => {
      loadCreateCatalog({ fresh: true }); // 15/12 Uỷ ban đợt 3: today's packages and books, as the other Tạo hồ sơ button
      loadHandoverShortcuts({ fresh: true }); // 15/12 tối: the messages are today's Pancake quick replies
      flow.buoc = "xem";
      requestRender();
    });
    onPanelClick("[data-slip-index]", (button) => {
      pickSlip(flow, button.dataset.slipIndex);
      requestRender();
    });
    return;
  }
  if (detected && !flow.daChon) {
    flow.gh = detected === "gh";
    flow.daChon = true;
  }

  const slipReason = flow.phieu
    ? `phiếu chốt từ ${flow.phieu.nguon}${flow.phieu.nguoi ? ` · ${flow.phieu.nguoi}` : ""} · ${formatVnTime(flow.phieu.luc)}`
    : "";
  const reason = [
    paid ? profile.ck.ly : slipReason || "làm thủ công",
    profile.gmail.length ? "có Gmail" : "chưa thấy Gmail",
    flow.cu ? `đã có mã ${flow.cu.ma}` : "ghi chú chưa có mã khoá",
  ].join(" · ");
  // 15/12 thầy "minimal": why the machine thinks so is on hover, not on the card.
  const summary = `<div class="card-block ${detected ? "tone-green" : "tone-gray"}" title="${escapeHtml(reason)}">
    <div class="card-label">TẠO HỒ SƠ</div>
    ${flow.buoc === "phat" ? `<div class="lesson-title">${flow.gh ? `Gia hạn · mã cũ ${escapeHtml(flow.cu.ma)}` : "Học viên mới"}</div>` : ""}
  </div>`; // 15/12 Uỷ ban: once the form is open, the kind and old code are on the form itself

  // 15/12 Uỷ ban: a transfer or a closing slip seen ⇒ the form opens by itself (one press less). Safety steps unchanged:
  // nothing is created before "Xác nhận" + 10 s, nothing is sent before "Xác nhận" + "Gửi tự động". "Để sau" keeps it closed.
  if (flow.buoc === "phat" && detected && !flow.deSau) {
    loadCreateCatalog({ fresh: true }); // today's packages and books
    loadHandoverShortcuts({ fresh: true }); // 15/12 tối: the messages are today's Pancake quick replies
    flow.buoc = "xem";
  }
  let body;
  if (flow.buoc === "phat") {
    body = `<div class="draft-form"><button class="primary-btn" id="startHandoverBtn">Tạo hồ sơ</button></div>`;
  } else if (flow.buoc === "xem") {
    body = flow.dem || flow.xacNhan ? renderConfirmStep(profile, flow) : renderReviewForm(profile, flow);
  } else {
    body = renderTaskList(flow, conversationId);
  }
  const managerReceipt =
    flow.buoc !== "xong" && !getStudentCourses(conversationId).length
      ? renderReceiptLauncher(conversationId, { mode: "manager" })
      : "";
  const typingPronoun = isTypingPronoun(); // a check finished while typing ⇒ keep the caret
  const restoreTyping = rememberTyping(); // any other box: focus and caret come back after the redraw
  panelEl.innerHTML = header + managerReceipt + summary + body;
  finish();
  syncInputs = bindHandover(state, profile, conversationId, managerReceipt);
  if (typingPronoun) focusPronounInput();
  restoreTyping();
}

// 17/12: Biên lai in the task list (after Tạo hồ sơ) or the manager's own link. Binds clicks only; never redraws.
function bindHandoverReceipt(flow, profile, conversationId, managerReceipt) {
  if (flow.buoc !== "xong" && !managerReceipt) return;
  bindReceiptLauncher(conversationId, () => handoverReceiptSeed(profile, flow), {
    onIssued: (model) => {
      if (flow.buoc === "xong") {
        (flow.xong ??= {}).bl = true;
        flow.blSo = model?.soBienLai || "";
      }
    },
  });
}

function bindHandover(state, profile, conversationId, managerReceipt = "") {
  const flow = state.flow;
  bindHandoverReceipt(flow, profile, conversationId, managerReceipt); // binds clicks only, no redraw
  // Read every field before re-rendering (re-rendering loses what is being typed).
  const readInputs = () => {
    const value = (selector) => {
      const element = queryPanel(selector);
      return element ? element.value.trim() : undefined;
    };
    const gmail = value("#handoverGmailInput");
    if (gmail !== undefined) flow.gmail = gmail;
    const startInput = queryPanel("#handoverStartInput");
    if (startInput) {
      const iso = parseDmyToIso(startInput.value);
      flow.sdGo = iso ? null : startInput.value.trim(); // emptied or mistyped date: keep it as typed, do not fall back silently
      if (iso) {
        if (iso !== flow.sd) flow.sdCau = "";
        flow.sd = iso;
      }
    }
    const fields = [
      ["#handoverAmountInput", "tien"],
      ["#handoverBankSelect", "nh"],
      ["#handoverOtherBankInput", "nhKhac"],
      ["#handoverPhoneInput", "sdt"],
      ["#handoverBookMenuText", "sach"],
      ["#handoverBookPriceInput", "tienSach"],
      ["#handoverAddressInput", "diaChi"],
      ["#handoverRegionSelect", "khuVuc"],
    ];
    for (const [selector, key] of fields) {
      const fieldValue = value(selector);
      if (fieldValue !== undefined) flow[key] = fieldValue;
    }
    if (Array.isArray(flow.ghiChuDong)) {
      readNoteLines(flow, "ghiChuDong", "handoverNote");
      flow.ghiChu = noteText(flow.ghiChuDong);
    }
    const more = queryPanel("#handoverMoreFields");
    if (more) flow.moThem = more.open;
  };
  // A change that affects the profile ⇒ ask the Hồ sơ app again.
  const recheck = () => resetProfileCheck(flow);
  const on = (selector, handler) =>
    onPanelClick(selector, (element) => {
      handler(element);
      requestRender();
    });

  on("#startHandoverBtn", () => {
    loadCreateCatalog({ fresh: true }); // the manager may have changed packages or books since this tab was opened
    loadHandoverShortcuts({ fresh: true }); // 15/12 tối: the messages are today's Pancake quick replies
    flow.buoc = "xem";
  });
  on("#postponeHandoverBtn", () => {
    readInputs();
    flow.buoc = "phat";
    flow.deSau = true; // not opened again by itself
    flow.msg = "";
  });
  on("#restartHandoverBtn", () => {
    cancelCreateCountdown(flow);
    keepCreatedFlow(state); // 15/12 UBKT đợt 4: a created profile keeps its task list (Mở lại danh sách việc)
    state.flow = null;
  });
  on("#noStartDateBtn", () => {
    readInputs();
    flow.chuaKH = true;
    flow.sdGo = null;
    recheck();
  });
  on("#hasStartDateBtn", () => {
    readInputs();
    flow.chuaKH = false;
    recheck();
  });
  on("#startTomorrowBtn", () => {
    readInputs();
    flow.sd = addDaysIso(todayIsoVN(), 1);
    flow.sdGo = null;
    flow.sdCau = "";
    flow.kq = null;
  });
  bindPronounField(flow, readInputs);
  on("#editAfterWarningBtn", () => {
    readInputs();
    flow.canhBaoTao = null;
  });
  on("#packageSeg [data-choice]", (button) => {
    readInputs();
    if (!pickChoice(flow, button.dataset.choice)) return;
    flow.goiNguoi = true;
    recheck();
  });
  on("#handoverKindSeg [data-renewal]", (button) => {
    readInputs();
    flow.gh = button.dataset.renewal === "1";
    flow.prevId = null;
    flow.prevMa = "";
    recheck();
  });
  on("[data-gmail]", (button) => {
    readInputs();
    flow.gmail = button.dataset.gmail;
    flow.gmailNguoi = true;
    recheck();
  });

  const gmailInput = queryPanel("#handoverGmailInput");
  if (gmailInput) {
    gmailInput.onchange = () => {
      readInputs();
      flow.gmailNguoi = Boolean(flow.gmail);
      recheck();
      requestRender();
    };
  }
  const startInput = queryPanel("#handoverStartInput");
  if (startInput) {
    startInput.onchange = () => {
      flow.msg = parseDmyToIso(startInput.value) || flow.nhacThieu ? "" : "Ngày gõ kiểu 30/11/2026";
      readInputs();
      recheck();
      requestRender();
    };
  }
  // 15/12 Uỷ ban đợt 2: what is typed is kept on every key press, so a redraw from a server answer never loses it
  keepTyped(flow, [
    ["#handoverGmailInput", "gmail", (value) => (flow.gmailNguoi = Boolean(value.trim()))],
    ["#handoverStartInput", "sdGo"], // parsed when the box is left (onchange), as before
    ["#handoverPhoneInput", "sdt"],
    ["#handoverOtherBankInput", "nhKhac"],
    ["#handoverBookPriceInput", "tienSach"],
    ["#handoverAddressInput", "diaChi"],
  ]);
  // 19/12 câu 28: note lines (type + text), kept on every key press like the boxes above
  bindNoteLines(flow, "ghiChuDong", "handoverNote", () => {
    flow.ghiChu = noteText(flow.ghiChuDong);
  });
  const regionSelect = queryPanel("#handoverRegionSelect");
  if (regionSelect) {
    regionSelect.onchange = () => {
      readInputs();
      requestRender(); // "Nước ngoài" ⇒ no address box, as on the closing slip
    };
  }
  const lessonSelect = queryPanel("#handoverLessonSelect");
  if (lessonSelect) {
    lessonSelect.onchange = () => {
      readInputs();
      flow.bai = Number(lessonSelect.value) || null;
      requestRender();
    };
  }
  const amountInput = queryPanel("#handoverAmountInput");
  if (amountInput) {
    let shown = amountInput.value; // what the box showed before this keystroke (for Backspace over a dot)
    amountInput.oninput = (event) => {
      const { value: pretty, caret } = formatMoneyInput(amountInput.value, amountInput.selectionStart ?? undefined, shown, event?.inputType || "");
      shown = pretty;
      amountInput.value = pretty;
      flow.tien = pretty;
      try {
        amountInput.setSelectionRange(caret, caret);
      } catch {}
    };
  }
  const bankSelect = queryPanel("#handoverBankSelect");
  if (bankSelect) {
    bankSelect.onchange = () => {
      readInputs();
      requestRender();
    };
  }
  const more = queryPanel("#handoverMoreFields");
  if (more) {
    more.ontoggle = () => {
      flow.moThem = more.open;
    };
  }

  // A red field turns normal as soon as it is filled in, without re-rendering while the person types.
  queryPanelAll(".field-row.is-missing").forEach((element) => {
    element.addEventListener("input", () => {
      readInputs();
      if (missingFields(flow)[element.dataset.field]) return;
      element.classList.remove("is-missing");
      element.querySelector(".field-reminder")?.remove();
    });
  });
  if (flow.cuonThieu) {
    flow.cuonThieu = false;
    scrollToField(queryPanel(".field-row.is-missing"));
  }

  on("#confirmHandoverBtn", () => {
    readInputs();
    flow.nhacThieu = Object.keys(missingFields(flow)).length > 0;
    if (flow.nhacThieu) {
      flow.msg = "";
      flow.cuonThieu = true; // after this re-render, scroll to the first missing field
      return;
    }
    if (flow.kq?.loi?.length) {
      flow.msg = "Hồ sơ đang báo lỗi ở trên, sửa trước đã.";
      return;
    }
    if (flow.kqDang || !flow.kq) {
      flow.msg = "Đang kiểm, bấm lại sau giây lát.";
      return;
    }
    flow.msg = "";
    flow.xacNhan = true; // step 1 done ⇒ step 2 (confirm)
  });
  // A new warning returned by "tạo" also goes through step 2 and the countdown; it is remembered as accepted.
  on("#acceptWarningsBtn", () => {
    readInputs();
    flow.canhBaoDaDongY = flow.canhBaoTao;
    flow.canhBaoTao = null;
    flow.xacNhan = true; // ⇒ step 2 with the warning: "Vẫn xác nhận tạo" must still be pressed (thầy 15/12: safety step kept)
  });
  on("#confirmCreateBtn", () => {
    const accepted = Boolean((flow.canhBaoDaDongY || flow.kq?.canhBao || []).length); // warnings were shown in step 2
    startCreateCountdown(flow, profile, accepted);
  });
  on("#backToFormBtn", () => {
    flow.xacNhan = false;
  });
  // Messages: edits are kept as typed; step 1 "Xác nhận" ⇒ step 2 "Gửi tự động" ⇒ the server sends.
  const keepEdits = () =>
    queryPanelAll("textarea[data-edit-message]").forEach((area) => {
      (flow.sua ??= {})[area.dataset.editMessage] = area.value;
    });
  queryPanelAll("textarea[data-edit-message]").forEach((area) => {
    area.oninput = () => {
      (flow.sua ??= {})[area.dataset.editMessage] = area.value;
    };
  });
  on("#confirmMessagesBtn", () => {
    keepEdits();
    if (flowMessages(flow).some((message) => !message.anh && !message.t.trim())) {
      flow.msg = "Có tin trống, sửa lại đã.";
      return;
    }
    flow.msg = "";
    flow.guiBuoc = "xn";
  });
  on("#backToMessagesBtn", () => {
    flow.guiBuoc = "xem";
  });
  on("#sendMessagesBtn", () => {
    if (flow.guiBuoc === "xn") sendMessagesAutomatically(flow, conversationId);
  });
  on("#handoverBookMenu [data-book-toggle]", () => {
    readInputs();
    toggleBookMenu("handoverBookMenu");
  });
  on("#handoverBookMenu [data-book]", (button) => {
    readInputs();
    flow.sach = toggleBookIn(flow.sach, button.dataset.book);
  });
  on("#dropSlipBtn", () => {
    readInputs();
    dropSlip(flow);
  });
  on("[data-slip-index]", (button) => {
    readInputs();
    pickSlip(flow, button.dataset.slipIndex);
  });
  on("#undoCreateBtn", () => {
    if (cancelCreateCountdown(flow)) flow.msg = "Đã hoàn tác. Chưa tạo gì.";
  });
  // 15/12 Uỷ ban đợt 3: undo already on press-down (undo is the safe side). Even if something else redraws the panel before
  // the release, the countdown is stopped; the click that may follow finds nothing running and does nothing.
  const undoButton = queryPanel("#undoCreateBtn");
  if (undoButton) {
    undoButton.onpointerdown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (cancelCreateCountdown(flow)) flow.msg = "Đã hoàn tác. Chưa tạo gì.";
      requestRender();
    };
  }

  queryPanelAll("[data-handover-task]").forEach((button) => {
    button.onclick = async () => {
      const task = button.dataset.handoverTask;
      flow.msg = "";
      if (task === "gc") fillNoteLine(flow, conversationId);
      if (task === "gc-alt") {
        const copied = await copyText(flow.gcDong || "");
        flow.msg = copied ? "Đã chép. Dán vào ô ghi chú rồi Enter." : "Không chép được, chép tay giúp.";
      }
      if (task === "ds-alt") flow.msg = await exportSimulatedOrders();
      if (task === "bl") {
        const res = await copyReceiptFromSeed(conversationId, handoverReceiptSeed(profile, flow));
        if (res.ok) {
          (flow.xong ??= {}).bl = true;
          flow.blSo = res.soBienLai || "";
          flow.msg = res.msg;
        } else {
          flow.msg = res.err || "Chưa chép được ảnh biên lai.";
          openReceiptDrawer(conversationId, handoverReceiptSeed(profile, flow));
        }
      }
      if (task === "bl-alt") {
        openReceiptDrawer(conversationId, handoverReceiptSeed(profile, flow));
      }
      if (task === "tin") fillCurrentMessage(flow, conversationId);
      if (task === "tin-alt" && flow.guiBuoc === "chuaChac") {
        acceptUnsureSending(flow); // "Đã xem hội thoại" ⇒ only now the next message is offered
        return requestRender();
      }
      if (task === "tin-alt") {
        flow.dien = false;
        flow.tin++;
        if (flow.tin < flowMessages(flow).length) fillCurrentMessage(flow, conversationId);
      }
      requestRender();
    };
  });
  return readInputs;
}
