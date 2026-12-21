// Reminder locks (thầy 30/11): Ngưng (red, needs Mở khoá), Tạm ngưng tới ngày (amber, reopens itself),
// Giãn (12/12: weekend-only, one button, old NTB tag counts as Giãn), and "contact by Gmail" when Facebook
// cannot deliver (01/12: two steps Xác nhận → Gửi; only CSKH has the buttons, teachers see the status).

import { appState, getPanelMode } from "../shared/app-state.js";
import { addDaysIso, todayIsoVN } from "../shared/dates.js";
import { renderDateField } from "../shared/date-field.js";
import { escapeHtml } from "../shared/dom.js";
import { formatStampText } from "./day-text.js";
import { findReminderRow, getWorkState, loadReminders, reminderState } from "./reminder-store.js";

const SENDER_MAILBOX = "thayminhpiano@gmail.com";

function renderGmailLock(row) {
  const lock = row.khoa;
  const gmail = row.gmail || { thu: [] };
  const lastMail = gmail.thu.at(-1);
  const work = getWorkState(row);
  const draft = work.gm;
  const isCskh = getPanelMode() === "cskh";

  // 15/12 Uỷ ban đợt 4 mục 4: the last send ended without a clear answer. Once the list shows a letter sent since then,
  // the server knows it went ⇒ no retry is offered at all.
  const unsure = draft?.chuaRo && !(lastMail && lastMail.luc >= draft.luc) ? draft : null;
  if (draft?.chuaRo && !unsure) delete work.gm;

  let status;
  if (unsure) {
    status = `<div class="reminder-alert is-red"><b>${escapeHtml(unsure.loi)}</b></div>`;
  } else if (gmail.hoi) {
    status = `<div class="muted reply-ok"><b>✉ Học viên đã trả lời thư ${escapeHtml(gmail.hoi.ngay)}</b> · xem hộp thư ${SENDER_MAILBOX}</div>`;
  } else if (lastMail) {
    const sender = lastMail.may
      ? [lastMail.d1, lastMail.ai].filter((value, index, all) => value && all.indexOf(value) === index).join(" + ")
      : `${lastMail.ai || ""} gửi tay`;
    status = `<div class="muted"><b>Đã gửi thư ${escapeHtml(lastMail.ngay)}</b> · ${lastMail.n ? `${lastMail.n} ngày chưa hồi âm` : "hôm nay"}${gmail.thu.length > 1 ? ` · ${gmail.thu.length} thư` : ""} · ${escapeHtml(sender)}</div>`;
  } else {
    status = `<div class="muted reply-missing"><b>Chưa gửi thư.</b></div>`; // 15/12 Uỷ ban bản 2: kept for CSKH too, so no letter goes twice
  }

  let actions = "";
  if (isCskh && unsure) {
    actions = `<div class="reminder-actions"><button data-reminder="gmail-retry" title="Chỉ khi hộp Đã gửi không có thư này">Đã xem, thư chưa đi · Thử lại</button></div>`;
  } else if (isCskh && !work.gm) {
    actions = `<div class="reminder-actions"><button class="primary-btn" data-reminder="gmail-open">${lastMail ? "Gửi thư nhắc lại" : "Liên hệ qua Gmail"}</button>${
      work.moKhoa
        ? `<span class="muted">Facebook dùng lại được rồi?</span><button data-reminder="unlock-confirm">Đúng, nhắc lại ở đây</button><button class="link-btn" data-reminder="unlock-cancel">Quay lại</button>`
        : `<button class="link-btn" data-reminder="unlock">Đã liên lạc lại</button>`
    }</div>`;
  } else if (isCskh && !draft.body) {
    actions = draft.loi
      ? `<div class="muted error-text">${escapeHtml(draft.loi)}</div><div class="reminder-actions"><button class="link-btn" data-reminder="gmail-cancel">Đóng</button></div>`
      : `<div class="muted">Đang soạn thư…</div>`;
  } else if (isCskh) {
    const confirmed = draft.buoc === 2;
    const coolingDown = confirmed && Date.now() < draft.san;
    actions = `<div class="gmail-draft">
      <div class="mt-6 muted">Từ <b>${SENDER_MAILBOX}</b> · tới <b>${escapeHtml(draft.to)}</b></div>
      <textarea id="gmailBodyInput" rows="9"${confirmed || draft.dang ? " readonly" : ""}>${escapeHtml(draft.body)}</textarea>
      ${confirmed ? `<div class="reminder-alert is-red">Bấm Gửi là thư đi ngay, không thu hồi được.</div>` : ""}
      ${draft.loi ? `<div class="muted error-text">${escapeHtml(draft.loi)}</div>` : ""}
      <div class="reminder-actions">${
        draft.dang
          ? `<span class="muted">${confirmed ? "Đang gửi thư…" : "Đang xác nhận…"}</span>`
          : confirmed
            ? `<button class="primary-btn" data-reminder="gmail-send"${coolingDown ? " disabled" : ""}>Gửi</button><button class="link-btn" data-reminder="gmail-edit">Sửa lại</button>`
            : `<button class="primary-btn" data-reminder="gmail-confirm">Xác nhận</button><button class="link-btn" data-reminder="gmail-cancel">Huỷ</button>`
      }</div>
    </div>`;
  }

  return `<div class="reminder-lock">
    <b title="Không nhắc trả bài ở đây, học viên nhắn lại thì máy tự đưa về">✉ TIN KHÔNG GỬI TỚI · LIÊN HỆ QUA GMAIL</b>
    <div class="muted">${escapeHtml(lock.lydo || "")}${lock.lydo ? " · " : ""}${escapeHtml(lock.ai || "")} ${formatStampText(lock.luc)}</div>
    ${status}${actions}
  </div>`;
}

export function renderLock(row) {
  const lock = row.khoa;
  if (!lock) return "";
  if (lock.nguon === "gmail") return renderGmailLock(row);
  const work = getWorkState(row);
  const title = lock.loai === "ngung" ? "🔒 NGƯNG NHẮC TRẢ BÀI" : `🔒 TẠM NGƯNG NHẮC TỚI ${escapeHtml(lock.den)}`;
  const byWhom =
    lock.nguon === "gc"
      ? "Theo ghi chú Pancake"
      : lock.nguon === "may"
        ? "Máy tự ngưng"
        : `${escapeHtml(lock.ai || "")} · ${formatStampText(lock.luc)}`;
  const actions = work.moKhoa
    ? `<span class="muted">Mở khoá để nhắc lại người này?</span><button class="primary-btn" data-reminder="unlock-confirm">Mở khoá</button><button class="link-btn" data-reminder="unlock-cancel">Quay lại</button>`
    : `<button data-reminder="unlock">Mở khoá</button>`;
  return `<div class="reminder-lock${lock.loai === "tam" ? " is-paused" : ""}"><b>${title}</b>
    <div class="muted">${lock.nguon === "gc" && lock.lydo ? escapeHtml(lock.lydo) : `${byWhom}${lock.lydo ? ` · ${escapeHtml(lock.lydo)}` : ""}`}</div>
    <div class="reminder-actions">${actions}</div>
  </div>`;
}

// Buttons / inline forms to set a lock.
export function renderLockControls(row) {
  const work = getWorkState(row);
  if (work.dat === "ngung") {
    return `<div class="reminder-inline-form"><input id="lockReasonInput" placeholder="Lý do" title="Không bắt buộc"><button class="primary-btn" data-reminder="stop-confirm">Ngưng nhắc</button><button class="link-btn" data-reminder="lock-cancel">Huỷ</button></div>`;
  }
  if (work.dat === "tam") {
    return `<div class="reminder-inline-form"><span class="muted">Mở lại ngày</span>${renderDateField({ id: "lockUntilInput", min: addDaysIso(todayIsoVN(), 1) })}<input id="lockReasonInput" placeholder="Lý do" title="Không bắt buộc"><button class="primary-btn" data-reminder="pause-confirm">Lưu</button><button class="link-btn" data-reminder="lock-cancel">Huỷ</button></div>`;
  }
  if (work.dat === "gmtay") {
    return `<div class="reminder-inline-form"><span class="muted" title="Xoá tài khoản, chặn trang">Tin không gửi tới người này?</span><button class="primary-btn" data-reminder="gmail-manual-confirm">Đúng, liên hệ qua Gmail</button><button class="link-btn" data-reminder="lock-cancel">Huỷ</button></div>`;
  }
  // 19/12 (bảng vướng 14/12 C3, "quá nhiều nút gần giống nhau"): CSKH sees one "Không nhắc người này"; the four ways
  // (Ngưng, Tạm ngưng, Giãn, Gửi không tới) open behind it. The teacher block keeps them in a row.
  const isCskh = getPanelMode() === "cskh";
  if (isCskh && work.dat !== "menu") return `<button class="link-btn" data-reminder="lock-menu">Không nhắc người này</button>`;
  // "Gửi không tới?": manual fallback when Pancake's failure text was not recognised automatically.
  return `<button class="link-btn danger-link" data-reminder="stop">Ngưng nhắc</button><button class="link-btn" data-reminder="pause">Tạm ngưng tới ngày…</button>${
    row.gian
      ? ""
      : `<button class="link-btn" data-reminder="space" title="Học viên áp lực khi bị nhắc: chỉ nhắc thứ 7, chủ nhật, khi chưa gửi bài từ 5 ngày">Giãn</button>`
  }${isCskh ? `<button class="link-btn" data-reminder="gmail-manual">Gửi không tới?</button><button class="link-btn" data-reminder="lock-cancel">Quay lại</button>` : ""}`;
}

export function renderSpacedNotice(row) {
  const spaced = row.gian;
  if (!spaced) return "";
  const source = spaced.nguon === "tag" ? "tag NTB cũ" : `${escapeHtml(spaced.ai || "")} · ${formatStampText(spaced.luc)}`;
  let state;
  if (spaced.gn === "nay") state = "Cuối tuần này cần nhắc.";
  else if (spaced.gn === "ton") state = `Cuối tuần trước chưa nhắc (tồn ${spaced.tre} ngày).`;
  else if (spaced.gn === "da") state = `Đã nhắc cuối tuần này (${escapeHtml(spaced.nhacCuoi || "")}).`;
  else if (spaced.gn === "bo") {
    state = `Không cần nhắc tuần này${spaced.baiCuoi ? ` · bài cuối ${escapeHtml(spaced.baiCuoi)}` : spaced.nhacCuoi ? ` · vừa nhắc ${escapeHtml(spaced.nhacCuoi)}` : ""}.`;
  } else state = `Chờ cuối tuần${spaced.baiCuoi ? ` · bài cuối ${escapeHtml(spaced.baiCuoi)}` : ""}.`;
  // 15/12: CSKH sees the state on the status pill ⇒ here only in the hover text; the teacher block has no pill, so it keeps it.
  const rule = "Chỉ nhắc thứ 7, chủ nhật, khi chưa gửi bài từ 5 ngày";
  const cskh = getPanelMode() === "cskh";
  return `<div class="reminder-alert is-amber"><b title="${escapeHtml(cskh ? `${rule}. ${state}` : rule)}">GIÃN</b> (${source})${cskh ? "" : `. ${state}`} <button class="link-btn" data-reminder="unspace">Bỏ giãn</button></div>`;
}

export function renderChangeHistory(row) {
  if (!row.ls?.length) return "";
  const last = row.ls.at(-1);
  const full = row.ls
    .map((entry) => `${formatStampText(entry.luc)} ${entry.ai}: ${entry.viec}${entry.lydo ? ` (${entry.lydo})` : ""}`)
    .join("\n");
  return `<div class="mt-5 muted" title="${escapeHtml(full)}">Đổi gần nhất: ${escapeHtml(last.viec)} · ${escapeHtml(last.ai)} · ${formatStampText(last.luc)}</div>`;
}

// Teacher panel (context tab footer): only the lock part — teachers often learn a student asked to pause.
export function renderTeacherReminderBlock() {
  const conversationId = appState.activeConvId;
  if (!conversationId) return "";
  if (!reminderState.ds) {
    if (!reminderState.dang && !reminderState.loi) loadReminders();
    return "";
  }
  const row = findReminderRow(conversationId);
  if (!row) return "";
  const work = getWorkState(row);
  return `<div class="reminder-panel teacher-reminder"><div class="group-heading">NHẮC TRẢ BÀI</div>
    ${row.khoa ? renderLock(row) : `${renderSpacedNotice(row)}<div class="reminder-actions">${renderLockControls(row)}</div>`}
    ${renderChangeHistory(row)}
    ${work.msg ? `<div class="muted">${escapeHtml(work.msg)}</div>` : ""}
  </div>`;
}
