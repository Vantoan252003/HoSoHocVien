// Sales panel: hand-over for a student who just paid. No AI.
// 13/12 thầy chốt: "TẠO HỒ SƠ một bấm" (online NLCB, new + renewal) replaces "Gửi tài liệu". Detection → review form
// (checked live against the Hồ sơ app) → one click creates the profile, then 5 tasks: Hồ sơ, Pancake note (written by
// the server), web-Sales order + platform account (both SIMULATED), messages (pre-filled only). Drive step removed.

import { renderStaffAttention, bindStaffAttention } from "../context/staff-attention.js";
import { bindPanelHeader, renderPanelHeader } from "../panel-header.js";
import { bindStudentCard, renderStudentCard } from "../profile-bridge/student-card.js";
import { appState, onPanelClick, queryPanel, queryPanelAll, requestRender } from "../shared/app-state.js";
import { copyText } from "../shared/clipboard.js";
import {
  activationDeadlineIso,
  addDaysIso,
  isoToDmy,
  parseDmyToIso,
  todayIsoVN,
} from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import { renderBookChoices, renderClosingSlip, toggleBookIn, toggleBookMenu } from "./closing-slip.js";
import {
  applySlip,
  cancelCreateCountdown,
  checkProfileWithApp,
  CREATE_COUNTDOWN_SECONDS,
  createCatalog,
  createHandoverFlow,
  dropSlip,
  findSlip,
  formatVnTime,
  shouldSearchSlip,
  exportSimulatedOrders,
  fillCurrentMessage,
  fillNoteLine,
  flowMessages,
  formatMoney,
  getSalesState,
  isOtherBank,
  findPreviousCourse,
  isCustomPronoun,
  isPronounUnsure,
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
import { detectHandoverKind, isPronounInvalid, lessonLabel, normalizePronoun, PACKAGE_DAYS, PRONOUNS } from "./templates.js";

const previousCourseEnd = (flow) =>
  flow.cu?.den ? ` · hết hạn ${escapeHtml(flow.cu.den)}` : flow.cu?.chuaKH ? " · chưa kích hoạt" : "";

// 13/12 tối thầy chốt: drop-down of 10 pronouns + "khác" (free text).
function renderPronounField(flow) {
  const field = isCustomPronoun(flow)
    ? `<div class="pronoun-custom"><input id="pronounCustomInput" value="${escapeHtml(flow.xung || "")}" maxlength="20" placeholder="gõ cách xưng hô"><button id="pronounListBtn" title="Chọn từ danh sách" aria-label="Chọn từ danh sách">▾</button></div>`
    : `<select id="pronounSelect"><option value="">— chọn —</option>${PRONOUNS.map(
        (pronoun) => `<option value="${pronoun}"${flow.xung === pronoun ? " selected" : ""}>${pronoun}</option>`,
      ).join("")}<option value="khác">khác</option></select>`;
  return `${field}<div class="muted" id="pronounHint">${renderPronounHint(flow)}</div>`;
}

function renderPronounHint(flow) {
  if (!flow.xung) return "chọn để tin gửi đúng nhân xưng";
  if (isPronounInvalid(flow.xung)) return "chỉ gồm chữ, tối đa 20 ký tự";
  if (isPronounUnsure(flow)) return `máy đoán từ ${escapeHtml(flow.xungTu)} · <button class="link-btn" id="pronounOkBtn">đúng</button>`;
  return `${flow.xungTu ? `lấy từ ${escapeHtml(flow.xungTu)} · ` : ""}dùng trong tin gửi học viên`;
}

function renderNoHandover(profile, flow) {
  const courseLine = flow.cu
    ? `Mã ${escapeHtml(flow.cu.ma)}${previousCourseEnd(flow)}`
    : "Chưa có mã khoá trong ghi chú";
  const reason = profile.ck?.daGui
    ? "Đã gửi tài liệu / xác nhận gia hạn sau lần chuyển khoản gần nhất."
    : profile.ck
      ? "Có chuyển khoản nhưng chưa thấy nói chuyện gia hạn."
      : "Chưa thấy học viên chuyển khoản.";
  // 13/12 20:10 thầy: a slip closed on the small page / Zalo must show here, not only after "Vẫn tạo hồ sơ".
  const slips =
    flow.phTim === "dang" && !flow.phLai
      ? `<p class="pt-0 note-text">Đang tìm phiếu chốt ở Page nhỏ / Zalo…</p>`
      : (flow.phCho || []).length
        ? `<div class="draft-form"><div class="card-label">CÓ PHIẾU CHỐT ĐANG CHỜ</div><div class="muted">Máy chưa chắc phiếu nào là của khách này. Đúng khách nào thì bấm:</div>${renderSlipChoices(flow)}</div>`
        : `<p class="pt-0 note-text">Không có phiếu chốt nào đang chờ ở Page nhỏ / Zalo.</p>`;
  return `<div class="card-block tone-gray"><div class="card-label">CHƯA CÓ VIỆC TẠO HỒ SƠ</div><div class="card-sub">${courseLine}</div><div class="card-sub">${reason}</div></div>
    ${slips}
    <p class="pt-0 note-text"><button class="link-btn" id="manualHandoverBtn">Vẫn tạo hồ sơ</button></p>`;
}

// Waiting slips as buttons (data-slip-index ⇒ applySlip with "Sales chọn").
function renderSlipChoices(flow) {
  return `<div class="suggestion-chips">${(flow.phCho || [])
    .map(
      (slip, index) =>
        `<button data-slip-index="${index}">${escapeHtml(slip.ten || "Khách")} · ${escapeHtml(slip.nguon)} · ${formatVnTime(slip.luc)}${slip.cach ? ` · ${escapeHtml(slip.cach)}` : ""}</button>`,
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
  const row = (label, valueHtml, field = "") =>
    `<div class="field-row${missing[field] ? " is-missing" : ""}"${field ? ` data-field="${field}"` : ""}><div class="field-label">${label}${
      field ? `<span class="field-required" aria-hidden="true">*</span>` : ""
    }</div><div>${valueHtml}${missing[field] ? `<div class="field-reminder" role="alert">${escapeHtml(missing[field])}</div>` : ""}</div></div>`;
  const input = (id, value, placeholder, extra = "") => `<input id="${id}" value="${escapeHtml(value || "")}" placeholder="${placeholder}"${extra}>`;
  const endText = check.xem?.endText || isoToDmy(addDaysIso(flow.sd, PACKAGE_DAYS[flow.goi] || 0));
  const packageButtons = `<div class="segmented" id="packageSeg">${Object.keys(PACKAGE_DAYS)
    .map((code) => `<button data-package="${code}" aria-pressed="${flow.goi === code}">${code}</button>`)
    .join("")}</div>${profile.goi ? `<div class="muted">đọc từ tin: gói ${escapeHtml(profile.goi)}</div>` : ""}`;

  const gmailRow = row(
    "Gmail",
    input("handoverGmailInput", flow.gmail, "gmail học viên") +
      (flow.gmail && flow.gmail === flow.phieu?.goc?.phieu?.gmail
        ? `<div class="muted">lấy từ phiếu chốt · cũng là tài khoản vào nền tảng</div>`
        : profile.gmail.length > 1
        ? `<div class="suggestion-chips">${profile.gmail.map((gmail) => `<button data-gmail="${escapeHtml(gmail)}">${escapeHtml(gmail)}</button>`).join("")}</div>`
        : `<div class="muted">${profile.gmail.length ? "lấy từ tin học viên · cũng là tài khoản vào nền tảng" : "chưa thấy trong hội thoại, gõ tay"}</div>`),
    "gmail",
  );

  let startRows;
  if (flow.gh) {
    startRows = row("Bắt đầu", `<b>Chưa kích hoạt</b><div class="muted">tự bắt đầu khi khoá cũ hết hạn</div>`);
  } else if (flow.chuaKH) {
    startRows = row(
      "Bắt đầu",
      `<b>Chưa kích hoạt</b><div class="muted">khách chưa hẹn ngày · hạn kích hoạt ${isoToDmy(activationDeadlineIso(todayIsoVN()))} · <button class="link-btn" id="hasStartDateBtn">khách đã hẹn ngày</button></div>`,
    );
  } else {
    startRows =
      row(
        "Bắt đầu",
        `<input id="handoverStartInput" value="${escapeHtml(flow.sdGo ?? isoToDmy(flow.sd))}" placeholder="dd/mm/yyyy" inputmode="numeric"><div class="muted">${
          flow.sdCau
            ? `đọc từ tin: “${escapeHtml(flow.sdCau)}” · <button class="link-btn" id="startTomorrowBtn">dùng ngày đăng ký +1</button>`
            : "ngày đăng ký +1"
        } · <button class="link-btn" id="noStartDateBtn">khách chưa hẹn ngày</button></div>`,
        "batDau",
      ) +
      row("Hết hạn", `<b>${escapeHtml(endText)}</b>`) +
      row(
        "Từ bài",
        // 13/12 thầy: pick from the curriculum in use (nlcb-7), no default, cannot go past the last lesson
        (createCatalog.lessons || []).length
          ? `<select id="handoverLessonSelect"><option value="">— chọn bài —</option>${createCatalog.lessons
              .map((lesson) => `<option value="${lesson.so}"${flow.bai === lesson.so ? " selected" : ""}>Bài ${lesson.so}: ${escapeHtml(lesson.ten)}</option>`)
              .join("")}</select><div class="muted">theo giáo trình NLCB hiện hành</div>`
          : `<div class="muted">Đang tải giáo trình…</div>`,
        "bai",
      );
  }
  const pronounRow = row("Xưng hô", renderPronounField(flow), needsMessages(flow) ? "xung" : "");

  const banks = createCatalog.banks || [];
  // 13/12 thầy: "Trả bằng" removed (TIỀN MẶT … ⇒ cash); KHÁC must be typed in.
  const bankSelect = `<select id="handoverBankSelect"><option value="">— chọn —</option>${banks
    .map((bank) => `<option${flow.nh === bank ? " selected" : ""}>${escapeHtml(bank)}</option>`)
    .join("")}</select>${isOtherBank(flow.nh) ? input("handoverOtherBankInput", flow.nhKhac, "ghi rõ nơi nhận tiền") : ""}`;
  const regionSelect = `<select id="handoverRegionSelect">${["", "Miền Bắc", "Miền Trung", "Miền Nam", "Nước ngoài"]
    .map((region) => `<option value="${region}"${(flow.khuVuc || "") === region ? " selected" : ""}>${region || "—"}</option>`)
    .join("")}</select>`;
  const moreFields = `<details id="handoverMoreFields"${flow.moThem ? " open" : ""}><summary class="muted">Sách, SĐT, địa chỉ (không bắt buộc)</summary><div class="draft-form handover-more-fields">
      ${row("SĐT", input("handoverPhoneInput", flow.sdt ?? (profile.sdt?.[0] || ""), "số điện thoại", ' inputmode="tel"'))}
      ${row("Sách", renderBookChoices("handoverBookMenu", flow.sach))}
      ${row("Tiền sách", input("handoverBookPriceInput", flow.tienSach, "0", ' inputmode="numeric"'))}
      ${row("Địa chỉ", input("handoverAddressInput", flow.diaChi, "địa chỉ giao sách"))}
      ${row("Khu vực", regionSelect)}
      ${row("Ghi chú", `<textarea id="handoverOrderNoteInput" rows="2" placeholder="ghi chú đơn">${escapeHtml(flow.ghiChu || "")}</textarea>`)}
    </div></details>`;

  const checkLine = flow.kqDang
    ? `<div class="muted">Đang kiểm với Hồ sơ…</div>`
    : check.ma && !appErrors.length
      ? `<div class="muted">Mã khoá sẽ cấp: <b>${escapeHtml(check.ma)}</b></div>`
      : "";
  const actions = flow.canhBaoTao
    ? `<button class="primary-btn" id="acceptWarningsBtn">Vẫn tạo hồ sơ</button><button id="editAfterWarningBtn">Sửa lại</button>`
    : `<button class="primary-btn" id="confirmHandoverBtn"${flow.taoDang ? " disabled" : ""}>${flow.taoDang ? "Đang tạo…" : "Tạo hồ sơ"}</button><button id="postponeHandoverBtn">Để sau</button>`;
  const oldProfile = flow.gh ? `<div class="muted">hồ sơ cũ: ${escapeHtml(flow.prevMa || (check.cu?.length ? "…" : "chưa tìm thấy trong Hồ sơ"))}${flow.prevMa ? previousCourseEnd(flow) : ""}</div>` : "";

  const slipLine = flow.phieu
    ? `<div class="muted">✓ Đã nhận phiếu chốt từ <b>${escapeHtml(flow.phieu.nguon)}</b>${flow.phieu.nguoi ? ` · ${escapeHtml(flow.phieu.nguoi)}` : ""} · ${formatVnTime(flow.phieu.luc)}${
        flow.phieu.cach ? ` · khớp theo ${escapeHtml(flow.phieu.cach)}` : ""
      } · <button class="link-btn" id="dropSlipBtn">không phải khách này</button></div>`
    : (flow.phCho || []).length
      ? `<div class="muted">Phiếu chốt đang chờ (bấm để lấy lại / chọn đúng khách):</div>${renderSlipChoices(flow)}`
      : "";

  return `<div class="draft-form">
    ${slipLine}
    ${row("Loại", `<div class="segmented" id="handoverKindSeg"><button data-renewal="0" aria-pressed="${!flow.gh}">Học viên mới</button><button data-renewal="1" aria-pressed="${flow.gh}"${flow.cu ? "" : " disabled"}>Gia hạn</button></div>${oldProfile}`)}
    ${gmailRow}
    ${row("Gói", packageButtons, "goi")}
    ${startRows}
    ${pronounRow}
    ${row("Thành tiền", input("handoverAmountInput", formatMoney(flow.tien), "vd 3,100,000 đ", ' inputmode="numeric"'), "tien")}
    ${row("Nhận tiền", bankSelect, "nhan")}
    ${moreFields}
    ${checkLine}
    ${appErrors.map((text) => `<div class="error-text">${escapeHtml(text)}</div>`).join("")}
    ${appWarnings.map((text) => `<div class="error-text">⚠ ${escapeHtml(text)}</div>`).join("")}
    ${flow.msg ? `<div class="error-text">${escapeHtml(flow.msg)}</div>` : ""}
    ${actions}
  </div>`;
}

// 13/12 17:14 thầy: a ring that empties as the countdown runs ("như hạn mức Claude 5 giờ"), seconds in the middle.
function renderCountdownRing(endsAt) {
  const leftMs = Math.max(0, endsAt - Date.now());
  const seconds = Math.ceil(leftMs / 1000);
  const circumference = 2 * Math.PI * 18;
  const offset = circumference * (1 - leftMs / (CREATE_COUNTDOWN_SECONDS * 1000));
  return `<div class="countdown-ring-row"><svg class="countdown-ring" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
      <circle class="countdown-ring-track" cx="22" cy="22" r="18"/>
      <circle class="countdown-ring-bar" cx="22" cy="22" r="18" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 22 22)"/>
      <text class="countdown-ring-number" x="22" y="27" text-anchor="middle">${seconds}</text>
    </svg><div class="muted">Đang tạo hồ sơ… bấm Hoàn tác trong ${seconds} giây nếu muốn dừng.</div></div>`;
}

// Step 2 of 2 (13/12 thầy): summary to confirm, then a 10-second countdown that can still be undone.
function renderConfirmStep(profile, flow) {
  const warnings = flow.canhBaoDaDongY || flow.kq?.canhBao || [];
  const start = flow.gh || flow.chuaKH ? "Chưa kích hoạt" : isoToDmy(flow.sd);
  const rows = [
    ["Khách", profile.ten || "—"],
    ["Loại", flow.gh ? `Gia hạn${flow.prevMa ? ` · hồ sơ cũ ${flow.prevMa}` : ""}` : "Học viên mới"],
    ["Gmail", flow.gmail],
    ["Gói", flow.goi],
    ["Bắt đầu", start],
    ["Thành tiền", formatMoney(flow.tien)],
    ["Nhận tiền", isOtherBank(flow.nh) ? `Khác: ${flow.nhKhac || ""}` : flow.nh],
    ...(flow.gh || flow.chuaKH ? [] : [["Từ bài", lessonLabel(flow.bai, createCatalog.lessons || [])]]),
    ["Xưng hô", flow.xung || "—"],
    ...(flow.phieu ? [["Phiếu chốt", `${flow.phieu.nguon}${flow.phieu.nguoi ? ` · ${flow.phieu.nguoi}` : ""}`]] : []),
  ];
  const actions = flow.dem
    ? `${renderCountdownRing(flow.dem.endsAt)}<button class="primary-btn danger-btn" id="undoCreateBtn">Hoàn tác</button>`
    : `<button class="primary-btn" id="confirmCreateBtn">${warnings.length ? "Vẫn xác nhận tạo" : "Xác nhận tạo"}</button><button id="backToFormBtn">Sửa lại</button>`;
  return `<div class="draft-form">
    <div class="card-label">${flow.dem ? "ĐANG TẠO HỒ SƠ" : "XÁC NHẬN TẠO HỒ SƠ (BƯỚC 2/2)"}</div>
    ${rows.map(([label, value]) => `<div class="field-row"><div class="field-label">${label}</div><div><b>${escapeHtml(value || "")}</b></div></div>`).join("")}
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
    m: `Đã lưu vào Hồ sơ · mã ${flow.maMoi}${created.daCo ? " (đã tạo lúc nãy, không tạo thêm)" : ""}.`,
    xong: true,
  };

  let noteTask;
  if (flow.gcTT === "luu") {
    const savedMessage =
      flow.gcMay === "ghi"
        ? "Máy đã tự ghi lên Pancake (tải lại hội thoại để thấy)."
        : flow.gcMay === "co"
          ? "Ghi chú đã có mã này, máy không ghi thêm."
          : "Đã lưu ghi chú.";
    noteTask = { k: "gc", t: "Ghi chú Pancake", m: savedMessage, dong: flow.gcDong, xong: true };
  } else {
    const failReason = flow.gcLy ? `Máy chưa ghi được (${flow.gcLy}). ` : "";
    noteTask = {
      k: "gc",
      t: "Ghi chú Pancake",
      m: failReason + (flow.xong.gc ? "Đã điền sẵn vào ô ghi chú. Nhấn Enter ở ô đó để lưu." : "Bấm Điền sẵn rồi nhấn Enter ở ô ghi chú."),
      dong: flow.gcDong,
      nut: flow.xong.gc ? "Điền lại" : "Điền sẵn",
      phu: "Chép",
    };
  }

  // BÍ THƯ 13/12: on error say clearly "Sales gắn tay"; the machine does not retry (no "Gắn lại" button).
  const tagTask = {
    k: "tag",
    t: "Tag Pancake",
    m:
      flow.tagTT === "ok"
        ? flow.tagCoSan
          ? "Hội thoại đã có tag HỌC VIÊN, máy không gắn thêm."
          : "Máy đã gắn tag HỌC VIÊN."
        : flow.tagTT === "loi"
          ? flow.tagLy
          : "Máy đang gắn tag HỌC VIÊN…",
    xong: flow.tagTT === "ok",
  };

  const order = created.donSales;
  const orderTask = { k: "ds", t: "Web Sales (mô phỏng)", m: order?.ok ? `Đã gửi đơn ${order.maDon}.` : "Chưa gửi được đơn.", xong: Boolean(order?.ok), phu: "Xuất Excel" };
  const account = created.nenTang;
  const accountTask = {
    k: "nt",
    t: "Tài khoản nền tảng (mô phỏng)",
    m: account?.ok
      ? `Gmail ${account.gmail} · ${account.chuaKichHoat ? "mở khi khách báo ngày học" : `mở từ ${isoToDmy(account.moTu)}`}.${account.canhBao ? ` ⚠ ${account.canhBao}` : ""}`
      : "Chưa tạo được.",
    xong: Boolean(account?.ok),
  };

  let messageTask;
  if (notActivated) {
    messageTask = { k: "tin", t: "Tin cho học viên: không gửi", m: "Khách chưa hẹn ngày học. CSKH sẽ nhắc kích hoạt.", xong: true };
  } else if (flow.guiBuoc === "loi") {
    // Machine unsure, or sending stopped: the rest is filled one by one, the person sends.
    const shortcutHint = current?.anh ? ` (phím tắt /${current.ma}: chọn phím tắt kèm ảnh trong Pancake)` : "";
    messageTask = {
      k: "tin",
      t: "Tin cho học viên: gửi tay phần còn lại",
      m: !hasMoreMessages
        ? "Đã gửi hết các tin."
        : flow.dien
          ? `Tin ${flow.tin + 1}/${messages.length} đã điền sẵn${shortcutHint}. Đọc lại rồi bấm gửi.`
          : `Tin ${flow.tin + 1}/${messages.length}: /${current.ma}. Bấm Điền.`,
      nut: hasMoreMessages ? (flow.dien ? "Điền lại" : "Điền") : "",
      phu: hasMoreMessages && flow.dien ? "Đã gửi" : "",
      xong: !hasMoreMessages,
    };
  } else {
    const missingImages = messages.filter((message) => message.anh && !createCatalog.hasImages[message.ma]);
    const missingText = missingImages.length
      ? ` Còn ${missingImages.map((message) => `/${message.ma}`).join(", ")} (máy chưa có ảnh): gửi tay bằng phím tắt.`
      : "";
    messageTask = {
      k: "tin",
      t: "Tin cho học viên",
      m:
        flow.guiBuoc === "xong"
          ? `Máy đã gửi ${(flow.daGuiTin || []).length} tin.${missingText}`
          : flow.guiBuoc === "dang"
            ? "Máy đang gửi…"
            : flow.guiBuoc === "xn"
              ? "Đọc lại lần cuối rồi bấm Gửi tự động."
              : "Đọc các tin bên dưới, sửa nếu cần, rồi bấm Xác nhận.",
      xong: flow.guiBuoc === "xong" && !missingImages.length,
    };
  }
  return [profileTask, noteTask, tagTask, orderTask, accountTask, messageTask];
}

// 13/12 thầy: the drafted messages, step 1 editable ("Xác nhận"), step 2 read-only ("Gửi tự động").
function renderMessageReview(flow) {
  if (!needsMessagesShown(flow)) return "";
  const editable = flow.guiBuoc === "xem";
  const items = flowMessages(flow)
    .map((message, index) => {
      if (message.anh) {
        const what = message.ma === "gtl4" ? "6 ảnh" : "Ảnh";
        const source = createCatalog.hasImages[message.ma] ? "máy gửi kèm" : "máy chưa có ảnh này, gửi tay sau";
        return `<div class="muted">${index + 1}. ${what} của phím tắt /${message.ma} · ${source}</div>`;
      }
      const body = editable
        ? `<textarea class="handover-message-edit" data-edit-message="${message.ma}" rows="${Math.min(8, Math.ceil(message.t.length / 48) + 1)}">${escapeHtml(message.t)}</textarea>`
        : `<div class="handover-message-text">${escapeHtml(message.t)}</div>`;
      return `<div class="muted">${index + 1}. /${message.ma}</div>${body}`;
    })
    .join("");
  const actions = editable
    ? `<button class="primary-btn" id="confirmMessagesBtn">Xác nhận</button>`
    : flow.guiBuoc === "xn"
      ? `<button class="primary-btn danger-btn" id="sendMessagesBtn">Gửi tự động</button><button id="backToMessagesBtn">Quay lại</button>`
      : `<div class="handover-countdown">Máy đang gửi…</div>`;
  return `<div class="card-label handover-message-title">${editable ? "TIN SẼ GỬI (BƯỚC 1/2)" : "GỬI TIN (BƯỚC 2/2)"}</div>${items}${actions}`;
}
const needsMessagesShown = (flow) => !(!flow.gh && flow.chuaKH) && ["xem", "xn", "dang"].includes(flow.guiBuoc);

function renderTaskList(flow) {
  const tasks = buildTaskList(flow);
  const isDone = (task) => Boolean(task.xong);
  // No ✓ but must not block "✓ Xong": a tag error (Sales tags by hand), and a note that is only filled in
  // (14/12: ✓ waits until the person presses Enter; the footer reminds them).
  const isSettled = (task) =>
    isDone(task) || (task.k === "tag" && flow.tagTT === "loi") || (task.k === "gc" && Boolean(flow.xong.gc));
  const rows = tasks
    .map((task, index) => {
      const done = isDone(task);
      const buttons =
        (task.nut ? `<button data-handover-task="${task.k}">${task.nut}</button>` : "") +
        (task.phu ? `<button data-handover-task="${task.k}-alt" class="secondary-btn">${task.phu}</button>` : "");
      return `<div class="handover-task${done ? " is-done" : ""}">
        <span class="handover-task-icon">${done ? "✓" : index + 1}</span>
        <div><b>${task.t}</b><div class="muted">${escapeHtml(task.m)}</div>${task.dong ? `<div class="handover-note-line">${escapeHtml(task.dong)}</div>` : ""}</div>
        ${buttons}
      </div>`;
    })
    .join("");
  const allDone = tasks.every(isSettled);
  const message = flow.msg ? `<div class="${/^Đã/.test(flow.msg) ? "muted" : "error-text"}">${escapeHtml(flow.msg)}</div>` : "";
  const footer = allDone
    ? `<div class="handover-done">✓ Xong${flow.gcTT === "dien" ? " · nhớ nhấn Enter ở ô ghi chú" : ""}</div><button class="link-btn" id="restartHandoverBtn">Làm lại từ đầu</button>`
    : `<button id="restartHandoverBtn">Làm lại từ đầu</button>`;
  return `<div class="draft-form">${rows}${renderMessageReview(flow)}${message}${footer}</div>`;
}

export function renderSalesPanel(panelEl) {
  loadCreateCatalog();
  // 13/12: small page / Zalo ⇒ closing slip only (no Tạo hồ sơ, no sending).
  const mainPage = createCatalog.pages?.lon;
  const slipConversationId = !appState.activeConvId
    ? appState.zaloConvId
    : mainPage && !appState.activeConvId.startsWith(`${mainPage}_`)
      ? appState.activeConvId
      : null;
  if (slipConversationId) return renderClosingSlip(panelEl, slipConversationId);

  const conversationId = appState.activeConvId;
  const state = conversationId ? getSalesState(conversationId) : null;
  const header =
    renderPanelHeader({
      mode: "sales",
      badge: "Sales",
      actionsHtml: state?.profile?.data
        ? `<button class="icon-btn" id="rereadSalesBtn" title="Đọc lại hội thoại" aria-label="Đọc lại">↻</button>`
        : "",
    }) +
    renderStudentCard() +
    renderStaffAttention();

  const finish = () => {
    bindPanelHeader();
    bindStudentCard();
    bindStaffAttention();
    onPanelClick("#rereadSalesBtn", () => {
      cancelCreateCountdown(state?.flow); // re-reading during the countdown = cancel, nothing is created
      resetSalesState(conversationId);
      requestRender();
    });
  };

  if (!conversationId) {
    panelEl.innerHTML = `${header}<p class="note-text">Bấm vào hội thoại của học viên vừa chuyển khoản.</p>`;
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
    panelEl.innerHTML = header + renderNoHandover(profile, flow);
    finish();
    onPanelClick("#manualHandoverBtn", () => {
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
    profile.gmail.length ? "có gmail" : "chưa thấy gmail",
    flow.cu ? `đã có mã ${flow.cu.ma}` : "ghi chú chưa có mã khoá",
  ].join(" · ");
  const summary = `<div class="card-block ${detected ? "tone-green" : "tone-gray"}">
    <div class="card-label">${flow.gh ? "TẠO HỒ SƠ GIA HẠN" : "TẠO HỒ SƠ MỚI"}</div>
    <div class="lesson-title">${flow.gh ? `Gia hạn · mã cũ ${escapeHtml(flow.cu.ma)}` : "Học viên mới"}</div>
    <div class="card-sub">${escapeHtml(reason)}</div>
  </div>`;

  let body;
  if (flow.buoc === "phat") {
    body = `<div class="draft-form"><button class="primary-btn" id="startHandoverBtn">Tạo hồ sơ</button></div>`;
  } else if (flow.buoc === "xem") {
    body = flow.dem || flow.xacNhan ? renderConfirmStep(profile, flow) : renderReviewForm(profile, flow);
  } else {
    body = renderTaskList(flow);
  }
  const typingPronoun = appState.root?.activeElement?.id === "pronounCustomInput"; // a check finished while typing ⇒ keep the caret
  panelEl.innerHTML = header + summary + body;
  finish();
  bindHandover(state, profile, conversationId);
  if (typingPronoun) focusPronounInput();
}

function focusPronounInput() {
  const input = queryPanel("#pronounCustomInput");
  if (!input) return;
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}

// Scrolls only the Trợ lý panel when it can, so Pancake's own columns do not jump.
function scrollToField(element) {
  const panelEl = queryPanel("#panel");
  if (!element || !panelEl) return;
  if (panelEl.scrollHeight > panelEl.clientHeight + 1) {
    const top = panelEl.scrollTop + element.getBoundingClientRect().top - panelEl.getBoundingClientRect().top;
    panelEl.scrollTop = Math.max(0, top - 70);
  } else element.scrollIntoView({ block: "nearest" });
}

function bindHandover(state, profile, conversationId) {
  const flow = state.flow;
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
      ["#handoverBookPriceInput", "tienSach"],
      ["#handoverAddressInput", "diaChi"],
      ["#handoverRegionSelect", "khuVuc"],
      ["#handoverOrderNoteInput", "ghiChu"],
    ];
    for (const [selector, key] of fields) {
      const fieldValue = value(selector);
      if (fieldValue !== undefined) flow[key] = fieldValue;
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
    flow.buoc = "xem";
  });
  on("#postponeHandoverBtn", () => {
    readInputs();
    flow.buoc = "phat";
    flow.msg = "";
  });
  on("#restartHandoverBtn", () => {
    cancelCreateCountdown(flow);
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
  // Picked or typed by the person = sure (xungTu "") and never overridden by Hồ sơ (xungNguoi).
  const setPronoun = (pronoun, custom) => {
    flow.xung = pronoun;
    flow.xungKhac = custom;
    flow.xungTu = "";
    flow.xungNguoi = true;
    flow.sua = null;
  };
  on("#pronounOkBtn", () => {
    readInputs();
    flow.xungTu = "";
    flow.xungNguoi = true;
  });
  const pronounSelect = queryPanel("#pronounSelect");
  if (pronounSelect) {
    pronounSelect.onchange = () => {
      readInputs();
      const custom = pronounSelect.value === "khác";
      setPronoun(custom ? "" : pronounSelect.value, custom);
      requestRender();
      if (custom) focusPronounInput();
    };
  }
  const pronounInput = queryPanel("#pronounCustomInput");
  if (pronounInput) {
    pronounInput.oninput = () => {
      setPronoun(normalizePronoun(pronounInput.value), true);
      const hint = queryPanel("#pronounHint"); // no re-render while typing
      if (hint) hint.innerHTML = renderPronounHint(flow);
    };
  }
  on("#pronounListBtn", () => {
    readInputs();
    setPronoun("", false);
  });
  on("#editAfterWarningBtn", () => {
    readInputs();
    flow.canhBaoTao = null;
  });
  on("#packageSeg [data-package]", (button) => {
    readInputs();
    flow.goi = button.dataset.package;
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
      flow.msg = parseDmyToIso(startInput.value) || flow.nhacThieu ? "" : "Ngày bắt đầu gõ kiểu 30/11/2026.";
      readInputs();
      recheck();
      requestRender();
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
    amountInput.oninput = () => {
      const pretty = formatMoney(amountInput.value);
      amountInput.value = pretty;
      flow.tien = pretty;
      const caret = Math.max(0, pretty.length - 2); // keep the caret before " đ"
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
      flow.msg = "Đang kiểm với Hồ sơ, đợi một chút rồi bấm lại.";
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
    flow.xacNhan = true;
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
      if (task === "tin") fillCurrentMessage(flow, conversationId);
      if (task === "tin-alt") {
        flow.dien = false;
        flow.tin++;
        if (flow.tin < flowMessages(flow).length) fillCurrentMessage(flow, conversationId);
      }
      requestRender();
    };
  });
}
