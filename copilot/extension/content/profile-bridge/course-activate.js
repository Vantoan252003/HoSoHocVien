// 17/12 thầy: kích hoạt khoá học CHƯA KÍCH HOẠT ngay trong thẻ Hồ sơ học viên (CSKH, Sales, Quản lý; 19/12 bỏ GV).
// Dùng chung date-field (dd/mm/yyyy), đếm ngược 10 giây Hoàn tác, mọi con số hạn khoá lấy từ web Hồ sơ (/api/kich-hoat/*).
/* global chrome */

import { applyPronoun, RESERVATION_POLICY } from "../sales/templates.js";
import { callCopilotApi } from "../shared/api.js";
import { appState, onPanelClick, queryPanel, requestRender } from "../shared/app-state.js";
import { registerUndoSource, wakeUndoBar } from "../checklist/undo-bar.js";
import { renderCountdownRing } from "../shared/countdown-ring.js";
import { bindDateField, renderDateField, writeDateField } from "../shared/date-field.js";
import { addDaysIso, formatDayNumber, formatDisplayIso, isoToDmy, todayIsoVN } from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import { fillEmptyReplyComposer } from "../shared/pancake-dom.js";

export const ACTIVATE_SECONDS = 10;
const BTN_COMPACT = "width:auto;min-height:26px;padding:0 10px;font-size:12px;flex:none";

const states = new Map(); // convId -> activation UI state

export function getActivationState(convId) {
  if (!convId) return null;
  let s = states.get(convId);
  if (!s) {
    s = {
      open: false,
      courseCode: "",
      loading: false,
      saving: false,
      error: "",
      msg: "",
      live: null,
      sd: "",
      reason: "",
      preview: null,
      previewTimer: null,
      wait: null,
      done: null,
      probe: null, // 18/12: {ma, hetHan, hanChu} đọc một lần từ web Hồ sơ cho khoá chưa kích hoạt
      probing: "",
    };
    states.set(convId, s);
  }
  return s;
}

export function resetActivationState(convId) {
  const s = states.get(convId);
  if (!s) return;
  if (s.wait?.timer) clearInterval(s.wait.timer);
  if (s.previewTimer) clearTimeout(s.previewTimer);
  states.delete(convId);
}

async function postActivate(action, body = {}) {
  try {
    const { phien } = await chrome.storage.local.get("phien");
    return (await callCopilotApi(`/api/kich-hoat/${action}`, "POST", { ...body, phien: phien || "" })) || { loi: "Chưa kết nối được máy chủ Trợ lý." };
  } catch {
    return { loi: "Tiện ích vừa được cập nhật, tải lại trang Pancake (F5)." };
  }
}

export function buildActivationMessage({ bdChu, hetChu, choPhepBaoLuu = true, xung = "" }) {
  const intro = `Thầy đã kích hoạt khoá học cho mình rồi nha. Khoá học của mình có thời hạn là ${bdChu} – ${hetChu}.`;
  const text = choPhepBaoLuu ? `${intro}\n\n${RESERVATION_POLICY}` : intro;
  return applyPronoun(text, xung);
}

// 18/12 thầy: "khoá quá 6 tháng chưa học thì chuyển sang 'Hết hạn kích hoạt', chỉ Quản lý mở lại được kèm lý do".
// Thẻ có hkHet thì hỏi lại web Hồ sơ một lần (chỉ đọc) xem Quản lý đã mở lại chưa.
const expiredOf = (found, ma) => ({ ma, hetHan: Boolean(found?.hetHanKh), hanChu: found?.hanKhChu || "" });

/** SXD + Uỷ ban 18/12 lượt 5: thẻ dựng buổi sáng; web vừa trả lời (Quản lý mở lại giữa ngày, hay vừa hết hạn) thì
 *  ô trạng thái, hàng Thời gian và nút đều theo câu trả lời đó. Thẻ gọi khi dựng danh sách khoá mỗi lần vẽ. */
export function applyActivationProbe(course, convId) {
  const probe = states.get(convId)?.probe;
  if (!course || course.sd != null || probe?.ma !== course.ma || typeof probe.hetHan !== "boolean") return course;
  if (probe.hetHan === Boolean(course.hkHet)) return course;
  return probe.hetHan ? { ...course, hkHet: true, hkMoLai: false } : { ...course, hkHet: false, hkMoLai: true };
}

export async function probeActivation(convId, courseCode) {
  const s = getActivationState(convId);
  if (!s || !courseCode || s.probing === courseCode || s.probe?.ma === courseCode) return;
  if (s.open && s.courseCode === courseCode) return; // form đang mở: openActivation đã đọc rồi
  s.probing = courseCode;
  const res = await postActivate("xem", { conv: convId });
  if (s.probing !== courseCode) return;
  s.probing = "";
  // đọc hỏng: hetHan null = giữ theo hkHet của bản dựng sáng, không mở nút bừa, không hỏi lại liên tục
  if (res.loi) {
    s.probe = { ma: courseCode, hetHan: null, hanChu: "" };
    return;
  }
  s.probe = expiredOf((res.khoa || []).find((k) => k.ma === courseCode), courseCode);
  requestRender();
}

export async function openActivation(convId, courseCode) {
  const s = getActivationState(convId);
  if (!s) return;
  if (s.wait?.timer) clearInterval(s.wait.timer);
  Object.assign(s, {
    open: true,
    courseCode,
    loading: true,
    saving: false,
    error: "",
    msg: "",
    live: null,
    preview: null,
    reason: "",
    wait: null,
    done: null,
  });
  requestRender();
  const res = await postActivate("xem", { conv: convId });
  if (!s.open || s.courseCode !== courseCode) return;
  s.loading = false;
  if (res.loi) {
    s.error = res.loi;
    return requestRender();
  }
  const found = (res.khoa || []).find((k) => k.ma === courseCode) || (res.khoa || []).find((k) => k.chuaKichHoat);
  if (!found) {
    s.error = `Không tìm thấy khoá ${courseCode} trên web Hồ sơ.`;
    return requestRender();
  }
  if (!found.chuaKichHoat) {
    s.error = `Khoá ${found.ma} đã kích hoạt từ ${formatDisplayIso(found.bd)}.`;
    return requestRender();
  }
  s.probe = expiredOf(found, courseCode);
  if (s.probe.hetHan) {
    s.open = false; // về dòng gọn: nút xám + "Hết hạn kích hoạt …"
    return requestRender();
  }
  s.live = found;
  s.sd = found.deXuatNgay || res.ngay || todayIsoVN();
  requestRender();
  await previewActivation(convId);
}

export async function previewActivation(convId) {
  const s = getActivationState(convId);
  if (!s?.live || !s.sd) return;
  const targetSd = s.sd;
  const eid = s.live.id;
  const res = await postActivate("thu", { khoa: eid, sd: targetSd });
  if (!s.open || s.live?.id !== eid || s.sd !== targetSd) return;
  s.preview = res;
  s.error = res.loi && !res.bd ? res.loi : "";
  requestRender();
}

export function startActivationCountdown(convId, onActivated) {
  const s = getActivationState(convId);
  if (!s?.live || !s.sd || s.saving || s.wait) return;
  if (s.preview?.loi) return;
  s.error = "";
  const wait = {
    conv: convId,
    eid: s.live.id,
    ma: s.live.ma,
    sd: s.sd,
    reason: s.reason.trim(),
    endsAt: Date.now() + ACTIVATE_SECONDS * 1000,
    timer: null,
  };
  wait.timer = setInterval(() => {
    if (s.wait !== wait) return clearInterval(wait.timer);
    if (Date.now() >= wait.endsAt) {
      clearInterval(wait.timer);
      s.wait = null;
      return commitActivation(wait, onActivated);
    }
    const ring = queryPanel("#actRing");
    if (ring && convId === appState.activeConvId) ring.innerHTML = renderCountdownRing(wait.endsAt, ACTIVATE_SECONDS);
  }, 250);
  s.wait = wait;
  wakeUndoBar();
  requestRender();
}

// Bài học 6 (BÍ THƯ 17/12): đếm ngược kích hoạt vào thanh Hoàn tác chung (checklist/undo-bar.js), hiện ở mọi tab và mọi
// hội thoại. Hội thoại đang mở có sẵn nút trong thẻ (#actCancelWaitBtn) thì thanh ẩn dòng đó.
registerUndoSource(() =>
  [...states.entries()]
    .filter(([, s]) => s.wait)
    .map(([conv, s]) => ({
      key: `act|${conv}`,
      endsAt: s.wait.endsAt,
      seconds: ACTIVATE_SECONDS,
      inline: conv === appState.activeConvId ? "#actCancelWaitBtn" : null,
      cancel: () => cancelActivationCountdown(conv),
      label: `Kích hoạt khoá ${s.wait.ma || ""}`.trim(),
    })),
);

export function cancelActivationCountdown(convId) {
  const s = getActivationState(convId);
  if (!s?.wait) return false;
  clearInterval(s.wait.timer);
  s.wait = null;
  s.msg = "Đã hoàn tác. Chưa kích hoạt.";
  return true;
}

async function commitActivation(wait, onActivated) {
  const s = getActivationState(wait.conv);
  if (!s) return;
  s.saving = true;
  s.error = "";
  s.msg = "";
  requestRender();
  const res = await postActivate("chot", { conv: wait.conv, khoa: wait.eid, sd: wait.sd, lyDo: wait.reason });
  s.saving = false;
  if (res.loi) {
    s.error = res.loi;
    return requestRender();
  }
  const bdChu = res.bdChu || isoToDmy(res.bd || wait.sd);
  const hetChu = res.hetChu || isoToDmy(res.het || "");
  s.open = false;
  s.done = {
    eid: res.id || wait.eid,
    ma: res.ma || wait.ma,
    goi: res.goi || s.live?.goi || "",
    choPhepBaoLuu: res.choPhepBaoLuu ?? s.live?.choPhepBaoLuu ?? true,
    xung: res.xung || s.live?.xung || "",
    bd: res.bd || wait.sd,
    bdChu,
    het: res.het || "",
    hetChu,
    soNgay: res.soNgay ?? null,
    daHoanTac: false,
  };
  onActivated?.(wait.conv, { ma: s.done.ma, bd: s.done.bd, het: s.done.het });
  requestRender();
}

export async function undoCommittedActivation(convId, onActivated) {
  const s = getActivationState(convId);
  if (!s?.done || s.saving) return;
  s.saving = true;
  s.error = "";
  requestRender();
  const res = await postActivate("hoanTac", { conv: convId, khoa: s.done.eid });
  s.saving = false;
  if (res.loi) {
    s.error = res.loi;
    return requestRender();
  }
  const ma = s.done.ma;
  s.done = null;
  s.msg = `Đã hoàn tác kích hoạt khoá ${ma}.`;
  onActivated?.(convId, { ma, bd: null, het: null });
  requestRender();
}

// 19/12 thầy: "GV ko có quyền" kích hoạt khoá. Theo vai đăng nhập: GV không thấy khối này (máy chủ web cũng chặn GV).
// CSKH, Sales, Quản lý giữ nguyên, kể cả Quản lý đang xem dưới dạng GV.
export const canActivate = () => Boolean(appState.user) && appState.user.vai !== "gv";

export function renderCourseActivation(mainCourse, convId) {
  if (!canActivate() || !mainCourse || !convId) return "";
  const s = getActivationState(convId);

  // Sau khi vừa kích hoạt xong: hiện dải xác nhận + nút điền câu báo HV + Hoàn tác trong 2 phút
  if (s.done && s.done.ma === mainCourse.ma) {
    const off = s.saving ? " disabled" : "";
    return `<div style="margin-top:8px;padding:8px 10px;background:#edf8f4;border:1px solid #b8dfd2;border-radius:8px;font-size:12px">
      <div style="color:#0f6e56;font-weight:600">✓ Đã kích hoạt ${escapeHtml(s.done.ma)}: ${escapeHtml(s.done.bdChu)} → ${escapeHtml(s.done.hetChu)}</div>
      ${s.msg ? `<div class="muted" style="margin-top:3px">${escapeHtml(s.msg)}</div>` : ""}
      ${s.error ? `<div class="error-text" style="margin-top:3px">${escapeHtml(s.error)}</div>` : ""}
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px">
        <button type="button" class="primary-btn" id="actFillMsgBtn" style="${BTN_COMPACT}"${off}>Điền tin báo học viên</button>
        <button type="button" class="link-btn" id="actUndoSavedBtn" style="font-size:12px"${off}>Hoàn tác</button>
        <button type="button" class="link-btn" id="actDismissDoneBtn" style="font-size:12px;margin-left:auto">Đóng</button>
      </div>
    </div>`;
  }

  // Khoá đã kích hoạt rồi (không có done vừa xong): 0px
  if (mainCourse.sd != null) {
    return s.msg
      ? `<div style="margin-top:6px;font-size:11.5px" class="muted">${escapeHtml(s.msg)}</div>`
      : "";
  }

  // Khoá CHƯA KÍCH HOẠT: khi chưa mở form → hiện gọn 1 dòng + nút Kích hoạt khoá
  if (!s.open || s.courseCode !== mainCourse.ma) {
    // SỞ XÂY DỰNG 18/12: thẻ có sẵn hkHet / hk (app tính lúc dựng thẻ buổi sáng). Có hkHet thì nút xám ngay, rồi vẫn hỏi
    // /xem một lần (Quản lý có thể vừa mở lại giữa ngày). Khoá thường thì không hỏi; bấm vào máy chủ vẫn chặn nếu có.
    const probed = s.probe?.ma === mainCourse.ma ? s.probe : null;
    if (mainCourse.hkHet && !probed) setTimeout(() => probeActivation(convId, mainCourse.ma), 0);
    const expired = probed && probed.hetHan !== null ? probed.hetHan : Boolean(mainCourse.hkHet);
    if (expired) {
      const hanChu = probed?.hanChu || (mainCourse.hk != null ? formatDayNumber(mainCourse.hk) : "");
      const han = hanChu ? ` ${escapeHtml(hanChu)}` : "";
      return `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #eef0f2;display:flex;align-items:center;justify-content:space-between;gap:8px">
      <span id="actExpiredLine" style="font-size:11.5px;color:#a32d2d">Hết hạn kích hoạt${han} · cần Quản lý mở lại trên web</span>
      <button type="button" class="primary-btn" id="actOpenBtn" style="${BTN_COMPACT};background:#e9ecef;border-color:#d0d5db;color:#8a9099;cursor:not-allowed" disabled title="Khoá đã hết hạn kích hoạt. Quản lý mở lại trên web Hồ sơ.">Kích hoạt khoá</button>
    </div>`;
    }
    return `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #eef0f2;display:flex;align-items:center;justify-content:space-between;gap:8px">
      <span class="muted" style="font-size:11.5px">${s.msg ? escapeHtml(s.msg) : "Khoá chưa bắt đầu"}</span>
      <button type="button" class="primary-btn" id="actOpenBtn" style="${BTN_COMPACT}">Kích hoạt khoá</button>
    </div>`;
  }

  const today = todayIsoVN();
  const tomorrow = addDaysIso(today, 1);
  const suggested = s.live?.deXuatNgay;
  const showAfterPrev = Boolean(suggested && suggested > tomorrow);
  const chipStyle = (active) =>
    `min-height:22px;padding:0 7px;border-radius:999px;font-size:11px;cursor:pointer;border:1px solid ${active ? "#0f6e56" : "#d0d5db"};background:${active ? "#edf8f4" : "#fff"};color:${active ? "#0f6e56" : "#3d434b"};font-weight:${active ? "600" : "400"}`;

  let body = "";
  if (s.loading) {
    body = `<p class="muted" style="margin:4px 0 0;font-size:12px">Đang kiểm tra hồ sơ…</p>`;
  } else if (s.wait) {
    const range = s.preview?.bdChu && s.preview?.hetChu ? `${s.preview.bdChu} → ${s.preview.hetChu}` : isoToDmy(s.wait.sd);
    body = `<div class="cl-ask" style="padding:4px 0 0;justify-content:space-between">
      <div style="display:flex;align-items:center;gap:8px">
        <div class="countdown-ring-row" id="actRing" style="margin:0" title="Bấm Hoàn tác nếu muốn dừng">${renderCountdownRing(s.wait.endsAt, ACTIVATE_SECONDS)}</div>
        <span style="font-size:12px">Kích hoạt <b>${escapeHtml(s.wait.ma)}</b> (${escapeHtml(range)})</span>
      </div>
      <button type="button" class="primary-btn danger-btn" style="${BTN_COMPACT}" id="actCancelWaitBtn">Hoàn tác</button>
    </div>`;
  } else if (s.live) {
    const pv = s.preview;
    const deadlineLine = s.live.hanKhChu
      ? `<div class="muted" style="font-size:11.5px;margin-top:4px">Hạn kích hoạt 6 tháng: <b>${escapeHtml(s.live.hanKhChu)}</b>${s.live.tuChu ? ` (từ ${escapeHtml(s.live.tuChu)})` : ""}</div>`
      : "";
    const previewLine = pv && !pv.loi && pv.hetChu
      ? `<div style="font-size:12px;margin-top:5px;color:#1f2328">Thời hạn mới: <b>${escapeHtml(pv.bdChu)} → ${escapeHtml(pv.hetChu)}</b>${pv.soNgay ? ` <span class="muted">(${pv.soNgay} ngày)</span>` : ""}</div>`
      : "";
    const warnHtml = (pv?.canhBao || []).length
      ? `<p style="margin:5px 0 0;font-size:11.5px;color:#a32d2d">${escapeHtml(pv.canhBao.join(" "))}</p>`
      : "";
    const errText = pv?.loi || s.error;
    const errHtml = errText ? `<p class="error-text" style="margin:5px 0 0;font-size:11.5px">${escapeHtml(errText)}</p>` : "";
    // 18/12: không còn ô lý do quá hạn; web chặn thì câu chặn hiện ở errHtml và nút tắt
    const canSubmit = Boolean(!s.saving && s.sd && pv && !pv.loi);
    body = `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:4px">
        <label style="font-size:12px;color:#3d434b;display:flex;align-items:center;gap:6px">Ngày bắt đầu ${renderDateField({ id: "actStart", value: s.sd })}</label>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px">
        <button type="button" data-act-pick="${today}" style="${chipStyle(s.sd === today)}">Hôm nay</button>
        <button type="button" data-act-pick="${tomorrow}" style="${chipStyle(s.sd === tomorrow)}">Ngày mai</button>
        ${showAfterPrev ? `<button type="button" data-act-pick="${suggested}" style="${chipStyle(s.sd === suggested)}">Sau khoá cũ (${formatDisplayIso(suggested)})</button>` : ""}
      </div>
      ${deadlineLine}${previewLine}${warnHtml}${errHtml}
      ${s.msg ? `<p class="muted" style="margin:5px 0 0;font-size:11.5px">${escapeHtml(s.msg)}</p>` : ""}
      <div style="display:flex;align-items:center;gap:8px;margin-top:8px">
        <button type="button" class="primary-btn" id="actSubmitBtn" style="${BTN_COMPACT}"${canSubmit ? "" : " disabled"}>${s.saving ? "Đang lưu…" : "Kích hoạt"}</button>
        <button type="button" class="link-btn" id="actCloseBtn" style="font-size:12px">Đóng</button>
      </div>`;
  } else {
    body = `${s.error ? `<p class="error-text" style="margin:4px 0 0;font-size:11.5px">${escapeHtml(s.error)}</p>` : ""}<div style="margin-top:6px"><button type="button" class="link-btn" id="actCloseBtn" style="font-size:12px">Đóng</button></div>`;
  }

  return `<div id="courseActivateBox" style="margin-top:8px;padding:8px 10px;background:#f8f9fa;border:1px solid #e6e9ed;border-radius:8px">
    <div style="font-size:10.5px;font-weight:700;letter-spacing:.4px;color:#5f6670;text-transform:uppercase">Kích hoạt khoá ${escapeHtml(mainCourse.ma)}</div>
    ${body}
  </div>`;
}

export function bindCourseActivation(mainCourse, convId, onActivated) {
  if (!canActivate() || !mainCourse || !convId) return;
  const s = getActivationState(convId);

  onPanelClick("#actOpenBtn", (button) => !button.disabled && openActivation(convId, mainCourse.ma));
  onPanelClick("#actCloseBtn", () => {
    if (s.wait?.timer) clearInterval(s.wait.timer);
    Object.assign(s, { open: false, wait: null, error: "", msg: "" });
    requestRender();
  });
  onPanelClick("[data-act-pick]", (button) => {
    const iso = button.dataset.actPick;
    if (!iso || s.wait) return;
    s.sd = iso;
    s.error = "";
    s.msg = "";
    writeDateField("actStart", iso);
    requestRender();
    previewActivation(convId);
  });
  bindDateField("actStart", (iso) => {
    s.sd = iso || "";
    s.error = "";
    s.msg = "";
    if (s.previewTimer) clearTimeout(s.previewTimer);
    if (!iso) {
      s.preview = null;
      return requestRender();
    }
    s.previewTimer = setTimeout(() => previewActivation(convId), 200);
  });
  onPanelClick("#actSubmitBtn", () => startActivationCountdown(convId, onActivated));
  const cancelBtn = queryPanel("#actCancelWaitBtn");
  if (cancelBtn) {
    cancelBtn.onpointerdown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (cancelActivationCountdown(convId)) requestRender();
    };
  }
  onPanelClick("#actCancelWaitBtn", () => cancelActivationCountdown(convId) && requestRender());
  onPanelClick("#actFillMsgBtn", () => {
    if (!s.done) return;
    const text = buildActivationMessage(s.done);
    const result = fillEmptyReplyComposer(text, convId);
    s.msg = result.loi || "Đã điền tin báo học viên vào ô soạn.";
    requestRender();
  });
  onPanelClick("#actUndoSavedBtn", () => undoCommittedActivation(convId, onActivated));
  onPanelClick("#actDismissDoneBtn", () => {
    s.done = null;
    s.msg = "";
    requestRender();
  });
}
