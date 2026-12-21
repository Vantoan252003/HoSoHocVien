// "Nhắc trả bài" tab: run banners, the open person's card, and the grouped list
// (Cần xem / Hôm nay / Tồn / Dồn / Giãn / Đã nhắc / Đang nghỉ).

import { callCopilotApi } from "../shared/api.js";
import { appState, onPanelClick, queryPanel, requestRender } from "../shared/app-state.js";
import { formatClockVN } from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import { isFrameShowingConversation } from "../shared/pancake-dom.js";
import { isWaitingForReview } from "./reminder-autofill.js";
import { bindReminderCard, renderReminderCard } from "./reminder-card.js";
import {
  describeNewMessages,
  getReminderLabel,
  getReviewSignals,
  getRunGroup,
  isDue,
  needsReview,
  RUN_GROUP_LABELS,
} from "./reminder-rules.js";
import {
  advanceGroupRun,
  advanceWebRun,
  checkNewMessages,
  getGroupRunRemaining,
  isRunItemStillDue,
  skipInGroupRun,
  startGroupRun,
  startWebRun,
  stopGroupRun,
} from "./reminder-runs.js";
import {
  findReminderRow,
  getWebRunItem,
  getWorkState,
  goToConversation,
  groupRun,
  persistWebRun,
  reminderState,
  webRun,
} from "./reminder-store.js";

const STALE_SCAN_MS = 15 * 60e3;

function renderRow(row) {
  const [label, tone] = getReminderLabel(row);
  const hasNoteWarning = row.gianGC.length || row.khongGC.length;
  const review = needsReview(row);
  const firstSignal = review ? getReviewSignals(row)[0] : null;
  const sentence = row.cr ? "câu riêng" : `/${row.cau.ma}`;
  let detail;
  if (row.nhom === "khong") {
    detail = row.hen
      ? `hẹn nhắc sau ${row.hen}`
      : row.luat?.loai === "khong"
        ? `đặt không nhắc · ${row.luat.ai}`
        : row.khoa?.nguon === "may"
          ? String(row.khoa.lydo || "").toLowerCase()
          : row.khoa?.nguon === "gmail"
            ? row.gmail?.hoi
              ? "đã trả lời thư"
              : row.gmail?.thu?.length
                ? "đã gửi thư, chờ hồi âm"
                : "gửi không tới, chưa gửi thư"
            : "ghi chú Pancake dặn không nhắc";
  } else if (row.nhom === "da") {
    detail = `${row.kq?.rieng ? "câu soạn riêng" : `/${row.cau.ma}`} · ${row.kq?.ai || ""}`;
  } else if (row.gian) {
    detail =
      (row.gian.baiCuoi ? `bài cuối ${row.gian.baiCuoi}` : "chưa thấy bài") +
      (row.gian.nhacCuoi ? ` · nhắc cuối ${row.gian.nhacCuoi}` : "") +
      (row.gian.gn === "nay" || row.gian.gn === "ton" ? ` · ${sentence}` : "");
  } else if (review) {
    detail = firstSignal
      ? `${firstSignal.nhan}${firstSignal.n ? ` · ${firstSignal.n} ngày trước` : ""}`
      : "ghi chú Pancake dặn nhắc giãn";
  } else {
    detail = `im ${row.im} ngày · ${sentence}${hasNoteWarning ? " · ⚠ có ghi chú" : ""}`;
  }
  const name = row.ten || row.ma.join(", ");
  const classes = [
    "reminder-row",
    row.conv === appState.activeConvId ? "is-on" : "",
    row.nhom === "da" || row.nhom === "khong" ? "is-done" : "",
    review ? "needs-review" : "",
  ].filter(Boolean);
  return `<button class="${classes.join(" ")}" data-open-conv="${escapeHtml(row.conv)}" title="Mở hội thoại của ${escapeHtml(name)}"><b>${escapeHtml(name)}</b><span class="status-pill ${tone}">${label}</span><span class="muted">${escapeHtml(row.ma.join(" · "))} · ${escapeHtml(detail)}</span></button>`;
}

const runButton = (groupKey) =>
  webRun.chay || groupRun.chay
    ? ""
    : `<button class="run-btn" data-start-group="${groupKey}" title="Máy mở lần lượt từng người của nhóm này; người đọc lại và bấm gửi">Làm</button>`;

function renderGroupRunBanner() {
  if (!groupRun.chay) {
    return reminderState.diXong ? `<div class="my-6 muted">✓ Xong lượt ${RUN_GROUP_LABELS[reminderState.diXong] || ""}</div>` : "";
  }
  const row = findReminderRow(groupRun.muc);
  const arrived = row && row.conv === appState.activeConvId && isFrameShowingConversation(row.conv);
  const waiting = arrived
    ? ""
    : reminderState.dungMo === row?.conv // 18/12: "Quay lại" at the unread warning ⇒ not opening; wait for "Mở lại"
    ? `<div><button class="link-btn" data-group-run="reopen">Mở lại</button></div>`
    : `<div class="muted">Đang mở ${escapeHtml(row?.ten || row?.ma?.join(", ") || "người kế")}…${
        Date.now() - (reminderState.choLuc || 0) > 8000 ? ` <button class="link-btn" data-group-run="reopen">Mở lại</button>` : ""
      }</div>`;
  const skipForm =
    reminderState.boLy != null
      ? `<div class="reminder-inline-form"><input id="skipReasonInput" placeholder="Lý do" value="${escapeHtml(reminderState.boLy)}"><button class="primary-btn" data-group-run="skip-confirm">Bỏ qua</button><button class="link-btn" data-group-run="back">Quay lại</button></div>`
      : "";
  return `<div class="run-banner is-compact"><div class="run-banner-head"><b>ĐANG LÀM · ${RUN_GROUP_LABELS[groupRun.nhom] || ""} · còn ${getGroupRunRemaining().length}</b>${
    skipForm ? "" : `<button class="link-btn" data-group-run="skip">Bỏ qua người này</button>`
  }<button class="link-btn" data-group-run="stop">Dừng</button></div>${waiting}${skipForm}</div>`;
}

function renderWebRunBanner() {
  const run = reminderState.ds?.luot;
  if (!run) return "";
  const total = run.ds.length;
  const done = run.ds.filter((item) => findReminderRow(item.conv)?.nhom === "da").length;
  if (!webRun.chay) {
    if (done >= total) return `<div class="my-6 muted">✓ Lượt hôm nay · đã gửi ${done}/${total}</div>`; // 15/12: sent ⇒ one line, not the big block
    return `<div class="run-banner"><b>LƯỢT NHẮC HÔM NAY · ${total} người</b><div class="muted" title="${escapeHtml(run.ai)} chốt trên web">đã gửi ${done}/${total}${reminderState.luotXong ? " · ✓ Xong lượt" : ""}</div><div class="reminder-actions"><button class="primary-btn" data-web-run="start">${done ? "Chạy tiếp lượt" : "Bắt đầu lượt nhắc"}</button></div></div>`;
  }

  const item = run.ds[webRun.i];
  const row = item && findReminderRow(item.conv);
  const sentence = item?.kieu === "rieng" ? "câu riêng" : `/${escapeHtml((item?.s || "") + (item?.i || ""))}`;
  const sent = row?.nhom === "da";
  const check = reminderState.kiem?.conv === item?.conv ? reminderState.kiem : null;
  const work = row && reminderState.w[row.conv];

  let state;
  if (sent) state = `<div class="muted run-ok">✓ Đã gửi</div>`;
  // 15/12 Uỷ ban đợt 4 mục 2: sent, not yet written ⇒ the run waits here; the card below has "Ghi lại".
  else if (work?.daGui) state = work.daGui.loi ? `<div class="error-text">Tin đã gửi, chưa ghi được</div>` : `<div class="muted">Tin đã gửi · đang ghi…</div>`;
  else if ((item?.conv !== appState.activeConvId || !isFrameShowingConversation(item?.conv)) && reminderState.dungMo === item?.conv) {
    state = `<div class="reminder-actions"><button data-web-run="reopen">Mở lại</button></div>`; // 18/12: "Quay lại" at the unread warning
  } else if (item?.conv !== appState.activeConvId || !isFrameShowingConversation(item?.conv)) {
    state = `<div class="muted">Đang mở hội thoại…</div>${
      Date.now() - (reminderState.choLuc || 0) > 8000
        ? `<div class="reminder-actions"><button data-web-run="reopen">Mở lại</button></div>`
        : ""
    }`;
  } else if (row && !isDue(row)) state = `<div class="muted">Đã ngưng nhắc</div>`;
  else if (row && isWaitingForReview(row)) state = `<div class="reminder-alert is-red">Cần xem trước khi nhắc</div>`;
  else if (!check || check.tt === "dang") state = `<div class="muted">Đang kiểm tin mới…</div>`;
  else if (check.tt === "loi") {
    state = `<div class="reminder-alert is-amber">Chưa kiểm được tin mới (${escapeHtml(check.ly)})</div><div class="reminder-actions"><button data-web-run="recheck">Kiểm lại</button><button data-web-run="fill-anyway">Đã đọc, vẫn điền</button></div>`;
  } else if (check.tt === "xet") {
    state = `<div class="reminder-alert is-amber"><b>Tin mới:</b> ${describeNewMessages(check)}</div><div class="reminder-actions"><button data-web-run="fill-anyway">Đã đọc, vẫn điền</button></div>`;
  } else {
    state = `<div class="muted">${sentence} · ${work?.dien ? "đã điền" : "sắp điền"}</div>`;
  }
  if (reminderState.lech && Date.now() - reminderState.lech < 15000) {
    state += `<div class="reminder-alert is-amber">Hội thoại vừa đổi, đã xoá câu vừa điền</div>`;
  }
  // kẽ hở 1: not recorded as sent but want to move on ⇒ warn; go back or skip WITH a reason (stays in Tồn).
  const skipForm =
    reminderState.boLy != null && !sent
      ? `<div class="reminder-alert is-red"><b>Chưa thấy tin nhắc được gửi</b></div>
        <div class="reminder-inline-form"><input id="skipReasonInput" placeholder="Lý do" value="${escapeHtml(reminderState.boLy)}"><button class="primary-btn" data-web-run="skip-confirm" title="Người này vẫn nằm trong Còn tồn">Bỏ qua</button><button class="link-btn" data-web-run="back">Quay lại</button></div>`
      : "";
  const canAdvance = sent || (row && !isDue(row));
  const buttons = `<div class="reminder-actions">${
    canAdvance ? `<button class="primary-btn" data-web-run="next">Người tiếp theo</button>` : `<button data-web-run="next">Bỏ qua người này</button>`
  }<button class="link-btn" data-web-run="stop">Dừng</button></div>`;
  return `<div class="run-banner"><b>ĐANG LÀM · người ${Math.min(webRun.i + 1, total)}/${total}</b><div class="muted">${row ? escapeHtml(row.ten || row.ma.join(", ")) : ""}</div>${state}${skipForm || buttons}</div>`;
}

function renderMoreButton(attribute, shown, total) {
  return total > shown
    ? `<button class="my-4 link-btn" ${attribute}>Xem thêm ${Math.min(30, total - shown)} người</button>`
    : "";
}

// 19/12 thầy: CẦN LƯU Ý and Bảo lưu are only in the Học viên tab (cskh/panel.js), no longer here.
export function renderReminderTab() {
  const data = reminderState.ds;
  const counts = data.dem;
  const activeId = appState.activeConvId;
  const activeRow = activeId && findReminderRow(activeId);
  const byGroup = (key) => data.ds.filter((row) => row.nhom === key && !row.gian);
  const review = getRunGroup(data.ds, "xem");
  const today = getRunGroup(data.ds, "nay");
  const overdue = getRunGroup(data.ds, "ton");
  const piled = getRunGroup(data.ds, "don");
  const spacedDue = getRunGroup(data.ds, "gian");
  const spacedAll = data.ds.filter((row) => row.gian && row.nhom !== "khong");
  const spacedDone = spacedAll.filter((row) => row.gian.gn === "da");
  const spacedSkip = spacedAll.filter((row) => row.gian.gn === "bo");
  const spacedWait = spacedAll.filter((row) => row.gian.gn === "cho");
  const shownReview = reminderState.soXem || 10;
  const shownOverdue = reminderState.soTon || 30;
  const shownPiled = reminderState.soDon || 30;
  const shownToday = reminderState.soNay || 30; // 19/12 (bảng vướng 14/12 C7): 135 people today ⇒ 30 at a time

  const currentCard = activeRow
    ? renderReminderCard(activeRow)
    : "";

  // 15/12 Uỷ ban đợt 4 mục 2 (ca B): Pancake reported a failed send after the run had moved on.
  const failed = reminderState.loiGui;
  // 20/12 BÍ THƯ duyệt: the machine moved the person to "contact by Gmail" ⇒ the run waits here ("Đi tiếp" continues).
  const failedHead = failed?.gmail === "chuyen"
    ? `Facebook báo không tới: đã chuyển ${escapeHtml(failed.ten)} sang Liên hệ qua Gmail`
    : `Tin cho ${escapeHtml(failed?.ten || "")} chưa tới học viên`;
  const failedNote = failed?.gmailLoi ? `<div>${escapeHtml(failed.gmailLoi)}</div>` : "";
  const goOn = !failed
    ? ""
    : groupRun.chay && groupRun.muc === failed.conv
      ? `<button class="primary-btn" data-send-failed="next">Đi tiếp</button>`
      : failed.lam && !groupRun.chay && !webRun.chay
        ? `<button class="primary-btn" data-send-failed="resume">Làm tiếp</button>`
        : "";
  const failedLine = failed
    ? `<div class="reminder-alert is-red"><b>${failedHead}</b> (${escapeHtml(failed.cau)})${failedNote}<div class="reminder-actions">${goOn}<button data-open-conv="${escapeHtml(failed.conv)}">Mở</button><button class="link-btn" data-send-failed="seen">Đã xem</button></div></div>`
    : "";
  return `<div class="reminder-panel">${failedLine}${renderWebRunBanner()}${renderGroupRunBanner()}${currentCard}
    ${reminderState.tim ? `<div class="my-4 muted">Đang tìm ${escapeHtml(reminderState.tim)} trên Pancake…</div>` : ""}
    ${data.quetLuc && Date.now() - data.quetLuc > STALE_SCAN_MS ? `<div class="reminder-alert is-red">Máy quét dừng từ ${formatClockVN(data.quetLuc)}. Báo quản lý.</div>` : ""}
    ${review.length ? `<div class="group-heading is-red">CẦN XEM TRƯỚC KHI NHẮC · ${review.length}${runButton("xem")}</div>${review.slice(0, shownReview).map(renderRow).join("")}${renderMoreButton('data-more="xem"', shownReview, review.length)}` : ""}
    ${today.length ? `<div class="group-heading">HÔM NAY · ${today.length}${runButton("nay")}</div>${today.slice(0, shownToday).map(renderRow).join("")}${renderMoreButton('data-more="nay"', shownToday, today.length)}` : ""}
    ${overdue.length ? `<div class="group-heading is-red">TỒN · ${overdue.length}${runButton("ton")}</div>${overdue.slice(0, shownOverdue).map(renderRow).join("")}${renderMoreButton('data-more="ton"', shownOverdue, overdue.length)}` : ""}
    ${counts.don ? `<div class="group-heading" title="Tới hạn trong đợt nghỉ nhắc, không tính là tồn. Cũ nhất ở trên.">DỒN TỪ ĐỢT NGHỈ · ${counts.don}${runButton("don")}<button class="link-btn" data-toggle-group="don">${reminderState.moDon ? "Ẩn" : "Xem"}</button></div>${
      reminderState.moDon
        ? `${piled.slice(0, shownPiled).map(renderRow).join("")}${renderMoreButton('data-more="don"', shownPiled, counts.don)}`
        : ""
    }` : ""}
    ${spacedAll.length ? `<div class="group-heading with-divider" title="Chỉ nhắc thứ 7, chủ nhật, người chưa gửi bài từ 5 ngày. Sang thứ 2 chưa nhắc thì thành tồn.">GIÃN · CUỐI TUẦN · ${spacedDue.length ? `cần nhắc ${spacedDue.length}` : `${spacedAll.length} người`}${spacedDue.length ? runButton("gian") : ""}<button class="link-btn" data-toggle-group="gian">${reminderState.moGian ? "Ẩn" : "Xem"}</button></div>
      <div class="muted">${[spacedDone.length ? `Đã nhắc ${spacedDone.length}` : "", spacedSkip.length ? `Không cần ${spacedSkip.length}` : "", spacedWait.length ? `Chờ cuối tuần ${spacedWait.length}` : ""].filter(Boolean).join(" · ")}</div>
      ${spacedDue.map(renderRow).join("")}${reminderState.moGian ? [...spacedDone, ...spacedSkip, ...spacedWait].map(renderRow).join("") : ""}` : ""}
    ${counts.da ? `<div class="group-heading">ĐÃ NHẮC HÔM NAY · ${counts.da}<button class="link-btn" data-toggle-group="da">${reminderState.moDa ? "Ẩn" : "Xem"}</button></div>${reminderState.moDa ? byGroup("da").map(renderRow).join("") : ""}` : ""}
    ${counts.khong ? `<div class="group-heading">ĐANG NGHỈ NHẮC · ${counts.khong}<button class="link-btn" data-toggle-group="khong">${reminderState.moKhong ? "Ẩn" : "Xem"}</button></div>${reminderState.moKhong ? byGroup("khong").map(renderRow).join("") : ""}` : ""}
    ${data.chuaQuet ? `<div class="mt-8 muted">Còn ${data.chuaQuet}/${data.dangHoc} hội thoại chưa quét</div>` : ""}
  </div>`;
}

function askSkipReason() {
  reminderState.boLy = "";
  requestRender();
  setTimeout(() => queryPanel("#skipReasonInput")?.focus(), 0);
}

function readSkipReason() {
  const reason = (queryPanel("#skipReasonInput")?.value || "").trim();
  reminderState.boLy = reason;
  if (!reason) {
    requestRender();
    queryPanel("#skipReasonInput")?.focus();
  }
  return reason;
}

export function bindReminderTab() {
  const toggles = { da: "moDa", don: "moDon", gian: "moGian", khong: "moKhong" };
  const moreKeys = { nay: ["soNay", 30], xem: ["soXem", 10], ton: ["soTon", 30], don: ["soDon", 30] };
  onPanelClick("[data-more]", (button) => {
    const [key, initial] = moreKeys[button.dataset.more];
    reminderState[key] = (reminderState[key] || initial) + 30;
    requestRender();
  });
  onPanelClick("[data-toggle-group]", (button) => {
    const key = toggles[button.dataset.toggleGroup];
    reminderState[key] = !reminderState[key];
    requestRender();
  });
  onPanelClick("[data-send-failed]", (button) => {
    const failed = reminderState.loiGui;
    reminderState.loiGui = null;
    if (button.dataset.sendFailed === "next" && failed && groupRun.chay && groupRun.muc === failed.conv) return advanceGroupRun();
    if (button.dataset.sendFailed === "resume" && failed?.lam && !groupRun.chay) return startGroupRun(failed.lam);
    return requestRender();
  });
  onPanelClick("[data-open-conv]", (button) => {
    if (button.dataset.openConv !== appState.activeConvId) goToConversation(button.dataset.openConv);
  });
  onPanelClick("[data-start-group]", (button) => startGroupRun(button.dataset.startGroup));

  onPanelClick("[data-group-run]", (button) => {
    const action = button.dataset.groupRun;
    const row = findReminderRow(groupRun.muc);
    if (action === "stop") return stopGroupRun(false);
    if (action === "back") {
      reminderState.boLy = null;
      return requestRender();
    }
    if (action === "reopen" && row) {
      reminderState.choLuc = Date.now();
      goToConversation(row.conv);
      return requestRender();
    }
    if (action === "skip") {
      if (!row || !isDue(row)) return advanceGroupRun();
      if (reminderState.kiem?.conv === row.conv && reminderState.kiem.tt === "xet") {
        return skipInGroupRun(row, "Vừa có tin mới trong hội thoại"); // reason is already clear
      }
      return askSkipReason();
    }
    if (action === "skip-confirm" && row) {
      const reason = readSkipReason();
      if (reason) skipInGroupRun(row, reason);
    }
    return undefined;
  });

  onPanelClick("[data-web-run]", async (button) => {
    const action = button.dataset.webRun;
    const item = getWebRunItem();
    if (action === "start") startWebRun();
    if (action === "stop") {
      webRun.chay = false;
      reminderState.boLy = null;
      persistWebRun();
      requestRender();
    }
    if (action === "next") {
      if (item && (findReminderRow(item.conv)?.nhom === "da" || !isRunItemStillDue(item))) {
        webRun.i++;
        advanceWebRun();
      } else {
        askSkipReason();
      }
    }
    if (action === "back") {
      reminderState.boLy = null;
      requestRender();
    }
    if (action === "skip-confirm" && item) {
      const reason = readSkipReason();
      if (!reason) return;
      const response = await callCopilotApi("/api/nhac-tra-bai/danh-dau", "POST", {
        conv: item.conv,
        kq: "bo",
        lydo: reason,
        ai: appState.user?.ten,
      });
      const row = findReminderRow(item.conv);
      if (response.loi) {
        if (row) getWorkState(row).msg = response.loi;
        requestRender();
        return;
      }
      const work = row && reminderState.w[row.conv];
      if (work) work.dien = false; // text left in the composer is for the person to delete
      webRun.i++;
      advanceWebRun();
    }
    if (action === "recheck" && item) checkNewMessages(item.conv);
    if (action === "fill-anyway" && item && reminderState.kiem?.conv === item.conv) {
      reminderState.kiem.tt = "dien";
      reminderState.cho = item.conv;
      reminderState.on = 0;
      requestRender();
    }
    if (action === "reopen" && item) {
      reminderState.choLuc = Date.now();
      goToConversation(item.conv);
      requestRender();
    }
  });

  const skipInput = queryPanel("#skipReasonInput");
  if (skipInput) {
    skipInput.oninput = () => {
      reminderState.boLy = skipInput.value;
    };
  }
  bindReminderCard();
}
