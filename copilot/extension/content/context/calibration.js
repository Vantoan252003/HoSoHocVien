// Manager-only blind Chemistry calibration widget (hidden when server returns hieuChuan = null).

import { callCopilotApi } from "../shared/api.js";
import { formatTimeAndDate } from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";

const CALIBRATION_LABELS = {
  xanh: "🟢 Xanh",
  vang: "🟡 Vàng",
  do: "🔴 Đỏ",
  chua_ro: "⚪ Chưa đủ căn cứ",
};

export function renderCalibrationWidget(session) {
  const calibration = session?.data?.hieuChuan ?? session?.standaloneCalibration;
  if (!calibration) return "";

  const currentLabel = calibration.nhan;
  const countSummary = Object.entries(calibration.theoMau || {})
    .map(([key, count]) => `${CALIBRATION_LABELS[key]}: ${count}`)
    .join(" · ");
  const isEditing = !currentLabel || session.editingCalibration;

  const heading = calibration.blind
    ? `BLIND TEST ${escapeHtml(calibration.blind)} · gán theo cảm nhận, Claude đã khoá dự đoán`
    : "HIỆU CHUẨN CHEMISTRY · chỉ máy quản lý";

  const bodyHtml = isEditing
    ? `<div class="segmented calibration-seg">${Object.entries(CALIBRATION_LABELS)
        .map(
          ([key, label]) =>
            `<button type="button" data-calibration="${key}" aria-pressed="${currentLabel?.mau === key}">${label}</button>`,
        )
        .join("")}</div>
      <input id="calibrationReason" style="margin-top:5px" placeholder="Lý do ngắn (không bắt buộc), bấm màu để lưu" value="${escapeHtml(session.calibrationReason ?? currentLabel?.lyDo ?? "")}">
      ${session.calibrationError ? `<div class="error-text">${escapeHtml(session.calibrationError)}</div>` : ""}`
    : `<div class="card-sub">Ông đã gán <b>${escapeHtml(CALIBRATION_LABELS[currentLabel.mau])}</b> lúc ${escapeHtml(formatTimeAndDate(currentLabel.luc))}${currentLabel.lyDo ? ` · ${escapeHtml(currentLabel.lyDo)}` : ""} <button type="button" class="icon-btn" id="editCalibrationBtn" style="min-height:20px">Gán lại</button></div>`;

  return `<div class="calibration-box">
    <div class="card-label" title="${escapeHtml(countSummary)}">${heading} · đã gán ${escapeHtml(calibration.daGan)}/${escapeHtml(calibration.mucTieu)}</div>
    ${bodyHtml}
    <div class="muted" style="margin-top:4px">Gán theo cảm nhận của ông (Framework Chemistry v0.3). Trợ lý chưa chấm màu, nên ông không bị dẫn dắt.</div>
  </div>`;
}

export function bindCalibrationEvents(root, session, getActiveId, onRender) {
  if (!session) return;

  const editBtn = root.querySelector("#editCalibrationBtn");
  if (editBtn) {
    editBtn.onclick = () => {
      session.editingCalibration = true;
      onRender();
    };
  }

  const reasonInput = root.querySelector("#calibrationReason");
  if (reasonInput) {
    reasonInput.oninput = () => {
      session.calibrationReason = reasonInput.value;
    };
  }

  root.querySelectorAll("[data-calibration]").forEach((button) => {
    button.onclick = async () => {
      const conversationId = getActiveId();
      const color = button.dataset.calibration;
      const reason = root.querySelector("#calibrationReason")?.value ?? "";
      const response = await callCopilotApi(
        `/api/hoi-thoai/${encodeURIComponent(conversationId)}/chemistry`,
        "POST",
        { mau: color, lyDo: reason },
      );

      if (response.loi) {
        session.calibrationError = response.loi;
      } else {
        session.standaloneCalibration = response.hieuChuan;
        if (session.data) session.data.hieuChuan = response.hieuChuan;
        session.editingCalibration = false;
        session.calibrationError = "";
        session.calibrationReason = undefined;
      }

      if (conversationId === getActiveId()) {
        onRender();
      }
    };
  });
}
