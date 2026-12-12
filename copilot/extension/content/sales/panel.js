// Sales panel (28/11): "Gửi tài liệu" / renewal hand-over for a student who just paid. No AI.
// Shows the student card + attention block, then detection → review form → 4 ordered tasks
// (video access, save Hồ sơ, Pancake note, messages). Drive and note saving stay manual.

import { renderStaffAttention, bindStaffAttention } from "../context/staff-attention.js";
import { bindPanelHeader, renderPanelHeader } from "../panel-header.js";
import { bindStudentCard, renderStudentCard } from "../profile-bridge/student-card.js";
import { appState, onPanelClick, queryPanel, queryPanelAll, requestRender } from "../shared/app-state.js";
import { copyText } from "../shared/clipboard.js";
import {
  activationDeadlineIso,
  addDaysIso,
  dmyToIso,
  isoToDmy,
  parseDmyToIso,
  todayIsoVN,
} from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import {
  createHandoverFlow,
  fillCurrentMessage,
  fillNoteLine,
  getSalesState,
  loadSalesProfile,
  pullPendingNoteLine,
  resetSalesState,
  sendToProfileSite,
} from "./handover-flow.js";
import { detectHandoverKind, EMAIL_PATTERN, listHandoverMessages, PACKAGE_DAYS } from "./templates.js";

function renderNoHandover(profile, flow) {
  const courseLine = flow.cu
    ? `Mã ${escapeHtml(flow.cu.ma)}${flow.cu.den ? ` · hết hạn ${escapeHtml(flow.cu.den)}` : ""}`
    : "Chưa có mã khoá trong ghi chú";
  const reason = profile.ck?.daGui
    ? "Đã gửi tài liệu / xác nhận gia hạn sau lần chuyển khoản gần nhất."
    : profile.ck
      ? "Có chuyển khoản nhưng chưa thấy nói chuyện gia hạn."
      : "Chưa thấy học viên chuyển khoản.";
  return `<div class="card-block tone-gray"><div class="card-label">KHÔNG CÓ VIỆC GỬI TÀI LIỆU</div><div class="card-sub">${courseLine}</div><div class="card-sub">${reason}</div></div>
    <p class="pt-0 note-text"><button class="link-btn" id="manualHandoverBtn">Vẫn gửi tài liệu</button></p>`;
}

function renderReviewForm(profile, flow) {
  const row = (label, valueHtml) => `<div class="field-row"><div class="field-label">${label}</div><div>${valueHtml}</div></div>`;
  const endIso = addDaysIso(flow.sd, PACKAGE_DAYS[flow.goi]);
  const packageButtons = `<div class="segmented" id="packageSeg">${Object.keys(PACKAGE_DAYS)
    .map((code) => `<button data-package="${code}" aria-pressed="${flow.goi === code}">${code}</button>`)
    .join("")}</div>${profile.goi ? `<div class="muted">đọc từ tin: gói ${escapeHtml(profile.goi)}</div>` : ""}`;

  const gmailRow = flow.gh
    ? row("Gmail", `<b>${escapeHtml(flow.gmail || "—")}</b><div class="muted">giữ như khoá cũ</div>`)
    : row(
        "Gmail",
        `<input id="handoverGmailInput" value="${escapeHtml(flow.gmail)}" placeholder="gmail học viên">${
          profile.gmail.length > 1
            ? `<div class="suggestion-chips">${profile.gmail.map((gmail) => `<button data-gmail="${escapeHtml(gmail)}">${escapeHtml(gmail)}</button>`).join("")}</div>`
            : `<div class="muted">${profile.gmail.length ? "lấy từ tin học viên · nhìn lại cho chắc" : "chưa thấy trong hội thoại, gõ tay"}</div>`
        }`,
      );

  let startRows;
  if (flow.gh) {
    startRows = row(
      "Bắt đầu",
      `<b>Chưa kích hoạt</b><div class="muted">${flow.cu.den ? `tự bắt đầu khi khoá ${escapeHtml(flow.cu.ma)} hết hạn (${escapeHtml(flow.cu.den)})` : "tự bắt đầu khi khoá cũ hết hạn"}</div>`,
    );
  } else if (flow.chuaKH) {
    startRows = row(
      "Bắt đầu",
      `<b>Chưa kích hoạt</b><div class="muted">khách chưa hẹn ngày học · hạn kích hoạt ${isoToDmy(activationDeadlineIso(todayIsoVN()))} (6 tháng) · <button class="link-btn" id="hasStartDateBtn">khách đã hẹn ngày</button></div>`,
    );
  } else {
    startRows =
      row(
        "Bắt đầu",
        `<input id="handoverStartInput" value="${isoToDmy(flow.sd)}" placeholder="dd/mm/yyyy" inputmode="numeric"><div class="muted">${
          flow.sdCau
            ? `đọc từ tin: “${escapeHtml(flow.sdCau)}” · <button class="link-btn" id="startTomorrowBtn">dùng ngày đăng ký +1</button>`
            : "ngày đăng ký +1"
        } · <button class="link-btn" id="noStartDateBtn">khách chưa hẹn ngày</button></div>`,
      ) +
      row("Hết hạn", `<b>${isoToDmy(endIso)}</b> <span class="muted">· ${PACKAGE_DAYS[flow.goi] / 7} tuần</span>`) +
      row(
        "Từ bài",
        `<div class="segmented"><button id="lessonDownBtn">−</button><button class="is-label" disabled>BÀI HỌC ${flow.bai}</button><button id="lessonUpBtn">+</button></div>`,
      );
  }

  return `<div class="draft-form">
    ${row("Loại", `<div class="segmented" id="handoverKindSeg"><button data-renewal="0" aria-pressed="${!flow.gh}">Học viên mới</button><button data-renewal="1" aria-pressed="${flow.gh}"${flow.cu ? "" : " disabled"}>Gia hạn</button></div>`)}
    ${gmailRow}
    ${row("Gói", packageButtons)}
    ${startRows}
    ${flow.msg ? `<div class="error-text">${escapeHtml(flow.msg)}</div>` : ""}
    <button class="primary-btn" id="confirmHandoverBtn">Chốt</button><button id="postponeHandoverBtn">Để sau</button>
  </div>`;
}

// The 4 ordered tasks. Task 3 (note) waits for task 2 (the new course code comes back from Hồ sơ).
function buildTaskList(flow) {
  const messages = listHandoverMessages(flow);
  const hasMoreMessages = flow.tin < messages.length;
  const current = messages[flow.tin];
  const oldCourseExpired = flow.gh && flow.cu?.den && dmyToIso(flow.cu.den) < todayIsoVN();
  const notActivated = !flow.gh && flow.chuaKH; // new student without a start date: profile + note only

  let videoTask;
  if (notActivated) {
    videoTask = { k: "dv", t: "Video: chưa cấp", m: "Khách chưa kích hoạt. Khi khách báo ngày học: điền ngày bắt đầu vào hồ sơ, máy tự cấp quyền đúng ngày đó.", xong: true };
  } else if (!flow.gh && flow.sd >= addDaysIso(todayIsoVN(), 7)) {
    // thầy 30/11: start ≥ 7 days away ⇒ the server grants video access on the start date.
    videoTask = { k: "dv", t: `Video: máy tự cấp ngày ${isoToDmy(flow.sd)}`, m: "Khách hẹn học từ 7 ngày nữa nên Sales không cần cấp bây giờ. Lịch sử cấp/gỡ xem ở hồ sơ học viên trên web.", xong: true };
  } else if (flow.gh && !oldCourseExpired) {
    videoTask = { k: "dv", t: "Video: không cần làm gì", m: `Khoá cũ còn hạn tới ${flow.cu?.den || "…"}, quyền xem giữ nguyên.`, xong: true };
  } else {
    videoTask = { k: "dv", t: "Thêm gmail vào thư mục video", m: "Bấm Chép gmail, mở thư mục video trên Drive, thêm quyền xem cho gmail này.", nut: "Chép gmail" };
  }

  const profileMessage = flow.xong.hs
    ? `Đã lưu${flow.maMoi ? ` · mã ${flow.maMoi}` : ""}.`
    : flow.hsTT === "loi"
      ? `Cần kiểm lại: ${flow.hsLy} Trang Hồ sơ đã mở, sửa rồi bấm Lưu bên đó.`
      : flow.hsTT === "mo"
        ? "Đã mở Hồ sơ. Kiểm lại rồi bấm Lưu bên đó."
        : flow.hsTT === "dang"
          ? "Đang lưu hồ sơ…"
          : "Bấm Lưu: máy tự lưu hồ sơ.";
  const profileTask = {
    k: "hs",
    t: flow.gh ? "Lưu hồ sơ gia hạn" : "Lưu hồ sơ mới",
    m: profileMessage,
    nut: flow.hsTT === "dang" ? "" : flow.hsTT === "loi" || flow.hsTT === "mo" ? "Mở Hồ sơ" : "Lưu",
  };

  let noteTask;
  if (!flow.gcDong) {
    noteTask = { k: "gc", t: "Ghi chú Pancake", m: "Lưu hồ sơ xong thì dòng ghi chú (có mã khoá mới) tự điền vào ô ghi chú.", cho: true };
  } else if (flow.gcTT === "luu") {
    noteTask = { k: "gc", t: "Ghi chú Pancake", m: "Đã lưu ghi chú.", dong: flow.gcDong, xong: true };
  } else {
    noteTask = {
      k: "gc",
      t: "Ghi chú Pancake",
      m: flow.xong.gc ? "Đã điền sẵn vào ô ghi chú. Nhấn Enter ở ô đó để lưu." : "Bấm Điền sẵn: dòng này vào ô ghi chú bên phải, rồi nhấn Enter ở ô đó để lưu.",
      dong: flow.gcDong,
      nut: flow.xong.gc ? "Điền lại" : "Điền sẵn",
      phu: "Chép",
    };
  }

  let messageTask;
  if (notActivated) {
    messageTask = { k: "tin", t: "Tin cho học viên: chưa gửi tài liệu", m: "Gửi tài liệu khi khách kích hoạt. CSKH sẽ được nhắc vào đầu tháng chứa hạn kích hoạt.", xong: true };
  } else {
    const shortcutHint = current?.anh ? ` (phím tắt /${current.ma}: chọn phím tắt kèm ảnh trong Pancake)` : "";
    messageTask = {
      k: "tin",
      t: "Gửi tin cho học viên",
      m: !hasMoreMessages
        ? "Đã gửi hết các tin."
        : flow.dien
          ? `Tin ${flow.tin + 1}/${messages.length} đã điền sẵn${shortcutHint}. Đọc lại rồi bấm gửi. Gửi xong máy tự điền tin sau.`
          : `Tin ${flow.tin + 1}/${messages.length}: /${current.ma}. Bấm Điền.`,
      nut: hasMoreMessages ? (flow.dien ? "Điền lại" : "Điền") : "",
      phu: hasMoreMessages && flow.dien ? "Đã gửi" : "",
      xong: !hasMoreMessages,
    };
  }
  return [videoTask, profileTask, noteTask, messageTask];
}

function renderTaskList(flow) {
  const tasks = buildTaskList(flow);
  const isDone = (task) => task.xong || Boolean(flow.xong[task.k]);
  const rows = tasks
    .map((task, index) => {
      const done = isDone(task);
      const hideMain = done && (task.k === "dv" || task.k === "hs");
      const buttons =
        (task.nut && !hideMain ? `<button data-handover-task="${task.k}">${task.nut}</button>` : "") +
        (task.phu ? `<button data-handover-task="${task.k}-alt" class="secondary-btn">${task.phu}</button>` : "");
      return `<div class="handover-task${done ? " is-done" : ""}${task.cho ? " is-waiting" : ""}">
        <span class="handover-task-icon">${done ? "✓" : index + 1}</span>
        <div><b>${task.t}</b><div class="muted">${escapeHtml(task.m)}</div>${task.dong ? `<div class="handover-note-line">${escapeHtml(task.dong)}</div>` : ""}</div>
        ${buttons}
      </div>`;
    })
    .join("");
  const allDone = tasks.every(isDone);
  const message = flow.msg ? `<div class="${/^Đã/.test(flow.msg) ? "muted" : "error-text"}">${escapeHtml(flow.msg)}</div>` : "";
  const footer = allDone
    ? `<div class="handover-done">✓ Xong${flow.gcTT === "dien" ? " · nhớ nhấn Enter ở ô ghi chú" : ""}</div><button class="link-btn" id="restartHandoverBtn">Làm lại từ đầu</button>`
    : `<button id="restartHandoverBtn">Làm lại từ đầu</button>`;
  return `<div class="draft-form">${rows}${message}${footer}</div>`;
}

export function renderSalesPanel(panelEl) {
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

  const detected = detectHandoverKind(profile, flow.cu);
  if (!detected && flow.buoc === "phat") {
    panelEl.innerHTML = header + renderNoHandover(profile, flow);
    finish();
    onPanelClick("#manualHandoverBtn", () => {
      flow.buoc = "xem";
      requestRender();
    });
    return;
  }
  if (detected && !flow.daChon) {
    flow.gh = detected === "gh";
    flow.daChon = true;
  }

  const reason = [
    detected ? profile.ck.ly : "làm thủ công",
    profile.gmail.length ? "có gmail" : "chưa thấy gmail",
    flow.cu ? `ghi chú có mã ${flow.cu.ma}` : "ghi chú chưa có mã khoá",
  ].join(" · ");
  const summary = `<div class="card-block ${detected ? "tone-green" : "tone-gray"}">
    <div class="card-label">${flow.gh ? "PHIÊN GIA HẠN" : "PHIÊN GỬI TÀI LIỆU"}</div>
    <div class="lesson-title">${flow.gh ? `Gia hạn · mã cũ ${escapeHtml(flow.cu.ma)}` : "Học viên mới"}</div>
    <div class="card-sub">${escapeHtml(reason)}</div>
  </div>`;

  let body;
  if (flow.buoc === "phat") {
    body = `<div class="draft-form"><button class="primary-btn" id="startHandoverBtn">${flow.gh ? "Cập nhật gia hạn" : "Gửi tài liệu"}</button></div>`;
  } else if (flow.buoc === "xem") {
    body = renderReviewForm(profile, flow);
  } else {
    body = renderTaskList(flow);
  }
  panelEl.innerHTML = header + summary + body;
  finish();
  bindHandover(state, profile, conversationId);
}

function bindHandover(state, profile, conversationId) {
  const flow = state.flow;
  const readInputs = () => {
    const gmailInput = queryPanel("#handoverGmailInput");
    if (gmailInput) flow.gmail = gmailInput.value.trim();
    const startInput = queryPanel("#handoverStartInput");
    if (startInput) {
      const iso = parseDmyToIso(startInput.value);
      if (iso) {
        if (iso !== flow.sd) flow.sdCau = "";
        flow.sd = iso;
      }
    }
  };
  const on = (selector, handler) =>
    onPanelClick(selector, (element) => {
      handler(element);
      requestRender();
    });

  on("#startHandoverBtn", () => {
    flow.buoc = "xem";
  });
  on("#postponeHandoverBtn", () => {
    flow.buoc = "phat";
    flow.msg = "";
  });
  on("#restartHandoverBtn", () => {
    state.flow = null;
  });
  on("#noStartDateBtn", () => {
    readInputs();
    flow.chuaKH = true;
  });
  on("#hasStartDateBtn", () => {
    flow.chuaKH = false;
  });
  on("#startTomorrowBtn", () => {
    readInputs();
    flow.sd = addDaysIso(todayIsoVN(), 1);
    flow.sdCau = "";
  });
  on("#lessonDownBtn", () => {
    readInputs();
    flow.bai = Math.max(1, flow.bai - 1);
  });
  on("#lessonUpBtn", () => {
    readInputs();
    flow.bai++;
  });
  on("#packageSeg [data-package]", (button) => {
    readInputs();
    flow.goi = button.dataset.package;
  });
  on("#handoverKindSeg [data-renewal]", (button) => {
    readInputs();
    flow.gh = button.dataset.renewal === "1";
  });
  on("[data-gmail]", (button) => {
    flow.gmail = button.dataset.gmail;
  });

  const startInput = queryPanel("#handoverStartInput");
  if (startInput) {
    startInput.onchange = () => {
      flow.msg = parseDmyToIso(startInput.value) ? "" : "Ngày bắt đầu gõ kiểu 30/11/2026.";
      readInputs();
      requestRender();
    };
  }

  on("#confirmHandoverBtn", () => {
    readInputs();
    if (!flow.gh && !EMAIL_PATTERN.test(flow.gmail)) {
      flow.msg = "Gmail chưa đúng.";
      return;
    }
    flow.msg = "";
    flow.buoc = "lam";
    flow.tin = 0;
    flow.dien = false;
    sendToProfileSite(flow, profile, true);
    if (!(!flow.gh && flow.chuaKH)) fillCurrentMessage(flow, conversationId);
  });

  queryPanelAll("[data-handover-task]").forEach((button) => {
    button.onclick = async () => {
      const task = button.dataset.handoverTask;
      flow.msg = "";
      if (task === "dv") {
        const copied = await copyText(flow.gmail);
        flow.msg = copied ? "Đã chép gmail." : "Không chép được, chép tay giúp.";
        if (copied) flow.xong.dv = true;
      }
      if (task === "gc") fillNoteLine(flow, conversationId);
      if (task === "gc-alt") {
        const copied = await copyText(flow.gcDong || "");
        flow.msg = copied ? "Đã chép. Dán vào ô ghi chú rồi Enter." : "Không chép được, chép tay giúp.";
      }
      if (task === "hs") {
        sendToProfileSite(flow, profile, !(flow.hsTT === "loi" || flow.hsTT === "mo"));
        requestRender();
        return;
      }
      if (task === "tin") fillCurrentMessage(flow, conversationId);
      if (task === "tin-alt") {
        flow.dien = false;
        flow.tin++;
        if (flow.tin < listHandoverMessages(flow).length) fillCurrentMessage(flow, conversationId);
      }
      requestRender();
    };
  });
}
