// "HỒ SƠ HỌC VIÊN" card (28/11): course status, reservation periods, all registered courses,
// copy code / Gmail, fill the missing code into the customer-note box (person presses Enter),
// and open this student on web Hồ sơ. Never writes to Pancake on its own.
/* global chrome */

import { callCopilotApi, sendExtensionMessage } from "../shared/api.js";
import { appState, flashMessage, getPanelMode, onPanelClick, queryPanel, requestRender } from "../shared/app-state.js";
import { copyText } from "../shared/clipboard.js";
// 15/12 thầy chốt: ngày năm nay ghi dd/mm, năm khác dd/mm/yyyy.
import { DAY_MS, formatDisplayDay as formatDayNumber, todayDayNumber } from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import { getSalesState } from "../sales/handover-flow.js";
import { fillEmptyCustomerNote } from "../shared/pancake-dom.js";
import { applyActivationProbe, bindCourseActivation, renderCourseActivation } from "./course-activate.js";
import { bindReceiptLauncher, renderReceiptLauncher } from "../receipt/receipt-panel.js";
import {
  bindSheetSyncButton,
  renderSheetSyncButton,
  renderSheetSyncMessage,
  setSheetSyncFinishedListener,
} from "./sheet-sync.js";
import {
  applyLiveCourse,
  getCourseStatus,
  getReservationPeriodStatus,
  listReservationPeriods,
  mergeCourses,
  pickMainCourse,
  RESERVATION_LIMIT_DAYS,
  sumReservationDays,
} from "./student-status.js";

const SAVED_CARD_MAX_AGE_MS = 45 * DAY_MS;
const PENDING_CODE_MAX_AGE_MS = 30 * 60e3;
const COURSE_CODE_PATTERN = /^[A-Z]\d{5}$/;

// 15/12 Uỷ ban đợt 2 mục 15: the Bảo lưu block follows the course chosen on the card (set by reservation-store.js).
let courseChosenListener = () => {};
export function setCourseChosenListener(listener) {
  courseChosenListener = listener;
}

const cards = new Map(); // conversation id -> { loading, loi, data, chosenKey, msg, showAllPeriods, noteFilled }
const savedCards = {}; // storage the:<key> — card the Hồ sơ web just saved
const conversationCodes = {}; // storage thc:<conv> — codes Hồ sơ attached to this conversation
const liveCourses = new Map(); // conversation id -> courses just read from web Hồ sơ by the reservation module (14/12)
let pendingCode = null; // storage cho-ma — "Tìm trên Pancake" clicked on web Hồ sơ (30/11)

export function initStudentCardStorage() {
  chrome.storage.local.get("cho-ma").then((stored) => {
    pendingCode = stored["cho-ma"] || null;
  });
  chrome.storage.local.get(null).then((all) => {
    const expired = Object.keys(all).filter(
      (key) => key.startsWith("the:") && Date.now() - (all[key]?.luc || 0) > SAVED_CARD_MAX_AGE_MS,
    );
    if (expired.length) chrome.storage.local.remove(expired);
    for (const [key, value] of Object.entries(all)) {
      if (key.startsWith("the:") && !expired.includes(key)) savedCards[key.slice(4)] = value;
      if (key.startsWith("thc:")) conversationCodes[key.slice(4)] = value;
    }
    if (appState.activeConvId) requestRender();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    let changed = false;
    for (const [key, change] of Object.entries(changes)) {
      if (key.startsWith("the:")) {
        if (change.newValue) savedCards[key.slice(4)] = change.newValue;
        else delete savedCards[key.slice(4)];
        changed = true;
      }
      if (key.startsWith("thc:")) {
        conversationCodes[key.slice(4)] = change.newValue || [];
        changed = true;
      }
      if (key === "cho-ma") {
        pendingCode = change.newValue || null;
        changed = true;
      }
    }
    if (changed && appState.activeConvId) requestRender();
  });
  setSheetSyncFinishedListener(() => cards.clear());
}

async function loadStudentCard(conversationId) {
  const card = cards.get(conversationId) ?? {};
  cards.set(conversationId, card);
  if (card.loading) return;
  card.loading = true;
  card.loi = null;
  const response = await callCopilotApi(`/api/hoi-thoai/${encodeURIComponent(conversationId)}/the-hv`);
  card.loading = false;
  if (response.loi) card.loi = response.loi;
  else card.data = response;
  if (conversationId === appState.activeConvId) requestRender();
}

// Courses of the active conversation (empty = no Hồ sơ record linked yet).
export function getStudentCourses(conversationId) {
  const card = cards.get(conversationId);
  if (!card?.data) return [];
  return mergeCourses(card.data, savedCards, conversationCodes[conversationId]).map((course) =>
    applyActivationProbe(applyLiveCourse(course, liveCourses.get(conversationId)), conversationId),
  );
}

// The card data is rebuilt once a day; dates and reservation periods read live win, so both blocks show the same numbers.
export function setLiveCourses(conversationId, courses) {
  liveCourses.set(conversationId, courses);
}

function upsertLiveCourse(conversationId, patch) {
  const existing = (liveCourses.get(conversationId) || []).filter((item) => item.ma !== patch.ma);
  liveCourses.set(conversationId, [...existing, patch]);
}

function getFreshPendingCode() {
  const fresh =
    pendingCode &&
    Date.now() - (pendingCode.luc || 0) < PENDING_CODE_MAX_AGE_MS &&
    COURSE_CODE_PATTERN.test(pendingCode.ma || "");
  return fresh ? pendingCode : null;
}

function renderNoCourses(card) {
  const pending = getFreshPendingCode();
  const pendingHtml = pending
    ? `<div class="student-warning" title="Vừa chọn ở web Hồ sơ"><span>Có phải <b>${escapeHtml(pending.ten || "")}</b> · ${escapeHtml(pending.ma)}?</span><button id="fillPendingCodeBtn">Điền mã vào ghi chú</button></div>`
    : "";
  // 15/12 Uỷ ban mục 3 (bản 2): a new Sales lead has no code yet ⇒ hidden. A renewal (the Tạo hồ sơ flow found
  // an old profile) keeps "Chưa nối hồ sơ" so Sales writes the code into the note.
  const isRenewal = Boolean(getSalesState(appState.activeConvId)?.cu?.hs);
  if (getPanelMode() === "sales" && !isRenewal && !pendingHtml && !card.msg) return "";
  return `<div class="student-card"><span class="muted">Chưa nối hồ sơ: ghi chú chưa có mã khoá.</span>${pendingHtml}<span class="muted">${escapeHtml(card.msg || "")}</span></div>`;
}

const OPEN_ICON_SVG =
  '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M9 2h5v5M14 2 7.5 8.5M12 9.5V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// 15/12 thầy: same badge as web Hồ sơ (huyHieuDH). The server only passes on what the Hồ sơ app decided (per person, same Gmail).
export const DONG_HANH_BADGE =
  '<span class="dh-huy" title="Được lên Khoá Đồng Hành từ 01/01/2027">★ Đồng Hành</span>';

const definitionRow = (label, valueHtml, isMuted) =>
  `<dt>${label}</dt><dd${isMuted ? ' class="is-muted"' : ""}>${valueHtml}</dd>`;

function renderReservationBlock(course, card, today) {
  const periods = course.bl;
  if (!course.blTinh) {
    return periods.length
      ? definitionRow("Bảo lưu", `Gói ${escapeHtml(course.goi)} không cộng ngày bảo lưu`, true)
      : "";
  }
  if (!periods.length) return ""; // 15/12 thầy "minimal": the Bảo lưu block below already shows the days used

  const used = sumReservationDays(course);
  const usageTone = used > RESERVATION_LIMIT_DAYS ? "is-over" : used >= 72 ? "is-near" : "";
  const all = listReservationPeriods(course);
  const renderPeriod = (period) => {
    const [label, pillTone, rowTone] = getReservationPeriodStatus(period, today);
    // 20/12 BÍ THƯ: the last rest day says only "Kết thúc hôm nay", without "· còn 1 ngày".
    const extra =
      period.start > today
        ? `bắt đầu sau ${period.start - today} ngày`
        : period.start <= today && today < period.end - 1
          ? `còn ${period.end - today} ngày`
          : "";
    return `<div class="reserve-period ${rowTone}" title="Hết hạn mới sau đợt này: ${formatDayNumber(period.newEnd)}">
      <div class="reserve-period-head"><b>Đợt ${period.index}</b><span>${period.days} ngày</span><span class="status-pill ${pillTone}">${label}</span></div>
      <div class="reserve-period-sub">${formatDayNumber(period.start)} – hết ${formatDayNumber(period.end - 1)} · học lại ${formatDayNumber(period.end)}${extra ? ` · <b>${extra}</b>` : ""}</div>
    </div>`;
  };
  // Running / scheduled periods always show; finished ones only the latest, the rest behind "Xem thêm".
  const notFinished = all.filter((period) => period.end >= today);
  const collapsed = notFinished.length ? notFinished : all.slice(0, 1);
  const visible = card.showAllPeriods ? all : collapsed;
  const hiddenCount = all.length - collapsed.length;

  // 15/12 Uỷ ban mục 1: GV and CSKH have the Bảo lưu block right below with the days used ⇒ the card lists the periods only.
  // Sales has no Bảo lưu block, so the usage line and bar stay there.
  const usageHtml =
    getPanelMode() === "sales"
      ? `<span class="reserve-usage">đã dùng <b class="${usageTone}">${used}</b>/${RESERVATION_LIMIT_DAYS} ngày · còn ${Math.max(0, RESERVATION_LIMIT_DAYS - used)}</span></div>
    <div class="reserve-bar ${usageTone}"><i style="width:${Math.min(100, Math.round((used / RESERVATION_LIMIT_DAYS) * 100))}%"></i></div>`
      : "</div>";
  return `<div class="reserve-block">
    <div class="reserve-head"><dt>Bảo lưu</dt><span>${periods.length} đợt</span>${usageHtml}
    ${visible.map(renderPeriod).join("")}
    ${hiddenCount > 0 ? `<button class="link-btn" id="togglePeriodsBtn">${card.showAllPeriods ? "Thu gọn" : `Xem thêm ${hiddenCount} đợt trước`}</button>` : ""}
  </div>`;
}

function renderCourseList(allCourses, mainCourse, today) {
  const kindLabel = (course) =>
    /gia hạn/i.test(course.loai)
      ? "Gia hạn"
      : /lần đầu/i.test(course.loai)
        ? "Đăng ký lần đầu"
        : escapeHtml(course.loai || "");
  return allCourses
    .map((course) => {
      const [label, tone] = getCourseStatus(course, today);
      const isMain = course === mainCourse;
      return `<button class="course-row${isMain ? " is-on" : ""}" data-course-key="${escapeHtml(course.k)}" title="${isMain ? "Đang xem khoá này · bấm lần nữa để chép mã" : "Bấm để xem khoá này"}">
        <span><b>${escapeHtml(course.ma)}</b> <span class="muted">· ${kindLabel(course)}${course.nguon ? ` · sổ ${escapeHtml(course.nguon)}` : ""}</span></span>
        <span class="${tone}">${label}</span>
        <span class="muted course-row-dates">${course.sd == null ? "chưa kích hoạt" : `${formatDayNumber(course.sd)} → ${formatDayNumber(course.ed)}`}</span>
      </button>`;
    })
    .join("");
}

export function renderStudentCard({ hideReceipt = false } = {}) {
  const conversationId = appState.activeConvId;
  if (!conversationId) return "";
  const card = cards.get(conversationId);
  if (!card) {
    loadStudentCard(conversationId);
    return "";
  }
  if (card.loi) {
    return `<div class="student-card"><span class="muted">Thẻ học viên: ${escapeHtml(card.loi)}</span></div>`;
  }
  if (!card.data) return "";

  const today = todayDayNumber();
  const courses = getStudentCourses(conversationId);
  if (!courses.length) return renderNoCourses(card);

  const main = pickMainCourse(courses, today, card.chosenKey);
  const [statusLabel, statusTone] = getCourseStatus(main, today);
  const lastPeriod = main.bl[main.bl.length - 1];
  const isReserving = Boolean(lastPeriod) && lastPeriod[0] <= today && today < lastPeriod[1];
  const daysLeft =
    main.sd != null && main.sd <= today && today <= main.ed && !isReserving ? main.ed - today : null;
  const statusSub = isReserving
    ? `học lại ${formatDayNumber(lastPeriod[1])}`
    : daysLeft != null
      ? `còn ${daysLeft} ngày`
      : "";

  let rows =
    main.sd == null
      ? definitionRow(
          "Thời gian",
          // Uỷ ban 18/12 lượt 5: khoá đã hết hạn kích hoạt thì không ghi "Chưa kích hoạt"
          `${main.hkHet ? `Hết hạn kích hoạt${main.hk != null ? ` ${formatDayNumber(main.hk)}` : ""}` : "Chưa kích hoạt"}${main.rd != null ? ` · đăng ký ${formatDayNumber(main.rd)}` : ""}`,
          true,
        )
      : definitionRow("Thời gian", `${formatDayNumber(main.sd)} → <b>${formatDayNumber(main.ed)}</b>`);
  rows += renderReservationBlock(main, card, today);
  const extraDays = main.them || [];
  if (extraDays.length) {
    const extraTitle = extraDays.map((item) => `${item[0]} ${item[1]} ngày`).join("\n");
    rows += definitionRow(
      "Cộng thêm",
      `<span title="${escapeHtml(extraTitle)}">${extraDays.reduce((total, item) => total + item[1], 0)} ngày</span>`,
    );
  }
  if (main.gh) rows += definitionRow("Gia hạn", escapeHtml(main.gh));
  if (main.gm) {
    rows += definitionRow(
      "Gmail",
      `<button class="copy-gmail" id="copyGmailBtn" title="Bấm để chép Gmail">${escapeHtml(main.gm)}</button>`,
    );
  }
  if (main.blgc) rows += definitionRow("Ghi chú", escapeHtml(main.blgc));

  // thầy 28/11: always show every code this person ever had (same Gmail), newest first, to rewrite the Pancake note.
  const allCourses = courses.slice().sort((a, b) => (b.sd ?? b.rd ?? 0) - (a.sd ?? a.rd ?? 0));
  // 15/12 thầy "minimal": one course ⇒ no list; the renewal-without-earlier-code hint moves to hover.
  const courseNameTitle =
    allCourses.length === 1 && /gia hạn/i.test(main.loai)
      ? "Sổ ghi là gia hạn nhưng chưa tìm thấy mã trước (Gmail có thể khác)."
      : "";
  const missingFromNote = allCourses.filter(
    (course) => (card.data.thieu || []).includes(course.k) && !card.noteFilled,
  );
  const missingHtml = missingFromNote.length
    ? `<div class="student-warning"><span>Ghi chú thiếu <b>${missingFromNote.map((course) => escapeHtml(course.ma)).join(", ")}</b></span><button id="fillMissingCodeBtn">Điền mã vào ghi chú</button></div>`
    : "";
  // 14/12 thầy: no "Chép ghi chú" button; notes hold only the course code. Row shown only when it has something.
  const syncButtonHtml = renderSheetSyncButton();
  const actionsHtml =
    card.msg || syncButtonHtml
      ? `<div class="student-actions"><span class="muted">${escapeHtml(card.msg || "")}</span>${syncButtonHtml}</div>`
      : "";
  const sourceTitle = `Theo Hồ sơ học viên${main.moi ? " · vừa lưu bên Hồ sơ" : ` · dữ liệu ngày ${formatDayNumber(card.data.ngay)}`}`;

  return `<div class="student-card ${statusTone.replace("tt-", "tone-")}" title="${escapeHtml(sourceTitle)}">
    <div class="student-head">
      <div>
        <div class="student-label">HỒ SƠ HỌC VIÊN</div>
        <div class="student-code-row">
          <button class="student-code" id="copyCourseCodeBtn" title="Bấm để chép mã khoá">${escapeHtml(main.ma)}</button>
          <button class="student-open" id="openStudentProfileBtn" data-code="${escapeHtml(main.ma)}" title="Mở hồ sơ ${escapeHtml(main.ma)} trên web Hồ sơ học viên" aria-label="Mở hồ sơ ${escapeHtml(main.ma)} trên web Hồ sơ">${OPEN_ICON_SVG}</button>${card.data.dongHanh === true ? DONG_HANH_BADGE : ""}
        </div>
        <div class="student-course-name"${courseNameTitle ? ` title="${escapeHtml(courseNameTitle)}"` : ""}>${escapeHtml([main.khoa, main.goi].filter(Boolean).join(" · "))}</div>
      </div>
      <div class="student-status"><span class="status-pill ${statusTone}">${statusLabel}</span>${statusSub ? `<small>${statusSub}</small>` : ""}</div>
    </div>
    <dl class="student-grid">${rows}</dl>
    ${renderCourseActivation(main, conversationId)}
    ${hideReceipt ? "" : renderReceiptLauncher(conversationId, { mode: "card" })}
    ${
      allCourses.length > 1
        ? `<div class="student-courses">
      <div class="student-label-muted">CÁC KHOÁ ĐÃ ĐĂNG KÝ · ${allCourses.length}</div>
      ${renderCourseList(allCourses, main, today)}
    </div>`
        : ""
    }
    ${missingHtml}
    ${actionsHtml}
    ${renderSheetSyncMessage()}
  </div>`;
}

export function bindStudentCard({ hideReceipt = false } = {}) {
  bindSheetSyncButton();
  const conversationId = appState.activeConvId;
  const card = conversationId && cards.get(conversationId);
  if (!card) return;

  // thầy 30/11: only FILL the note box; the person presses Enter to save (no auto-save, no Pancake write API).
  const fillNote = (text, onFilled) => {
    const result = fillEmptyCustomerNote(text, conversationId);
    card.msg = result.loi || "Đã điền · nhấn Enter ở ô ghi chú";
    if (!result.loi) onFilled();
    requestRender();
  };
  const copyWithMessage = async (text, okText, failText, durationMs) => {
    flashMessage(card, (await copyText(text)) ? okText : failText, durationMs);
  };

  const courses = getStudentCourses(conversationId);
  if (courses.length) {
    const main = pickMainCourse(courses, todayDayNumber(), card.chosenKey);
    bindCourseActivation(main, conversationId, (conv, patch) => upsertLiveCourse(conv, patch));
    if (!hideReceipt) {
      bindReceiptLauncher(conversationId, () => ({
        tenKhach: main.ten || "",
        ma: main.ma || "",
        khoaHoc: [main.khoa, main.goi].filter(Boolean).join(" · "),
        thoiHan: main.sd == null ? "Chưa kích hoạt" : `${formatDayNumber(main.sd)} – ${formatDayNumber(main.ed)}`,
        lienHe: main.gm || "",
        goi: main.goi || "", // reservation looked up in the package table when the receipt is made (17/12 Uỷ ban)
      }));
    }
  }

  onPanelClick("#fillMissingCodeBtn", () => {
    const courses = getStudentCourses(conversationId);
    const missing = courses
      .slice()
      .sort((a, b) => (a.sd ?? a.rd ?? 0) - (b.sd ?? b.rd ?? 0))
      .filter((course) => (card.data.thieu || []).includes(course.k));
    // 13/12 tối thầy: notes hold only the course code (no dates, Grade, weeks)
    fillNote(missing.map((course) => course.ma).join("\n"), () => {
      card.noteFilled = true;
    });
  });
  onPanelClick("#fillPendingCodeBtn", () => {
    const pending = getFreshPendingCode();
    if (!pending) return;
    fillNote(pending.ma, () => chrome.storage.local.remove("cho-ma"));
  });
  onPanelClick("#copyGmailBtn", (button) =>
    copyWithMessage(button.textContent, "Đã chép Gmail.", "Không chép được Gmail.", 3000),
  );
  onPanelClick("#togglePeriodsBtn", () => {
    card.showAllPeriods = !card.showAllPeriods;
    requestRender();
  });
  const copyCode = (code) =>
    copyWithMessage(code, `Đã chép mã ${code}.`, "Không chép được mã.", 3000);
  onPanelClick("#copyCourseCodeBtn", (button) => copyCode(button.textContent.trim()));
  // thầy 29/11: open this exact profile on web Hồ sơ (switch to the open tab, or open a new one).
  onPanelClick("#openStudentProfileBtn", async (button) => {
    const response = await sendExtensionMessage({ type: "mo-hv", ma: button.dataset.code });
    if (response?.loi) {
      card.msg = response.loi;
      requestRender();
    }
  });
  onPanelClick("[data-course-key]", (button) => {
    if (button.classList.contains("is-on")) {
      copyCode(button.querySelector("b")?.textContent.trim() || "");
      return;
    }
    card.chosenKey = button.dataset.courseKey;
    card.showAllPeriods = false;
    courseChosenListener(appState.activeConvId, card.chosenKey);
    requestRender();
  });
}
