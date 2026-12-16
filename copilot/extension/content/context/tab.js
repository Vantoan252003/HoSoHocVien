// Context tab ("Bối cảnh"): student honorifics, session tasks, attention notes,
// current lesson, previous feedback, old errors, quick Q&A, and calibration widget.

import { callCopilotApi, sendExtensionMessage } from "../shared/api.js";
import { appState } from "../shared/app-state.js";
import { QUICK_ASK_SUGGESTIONS, TASK_CODE_LABELS } from "../shared/constants.js";
import { todayDayNumber } from "../shared/dates.js";
import { escapeHtml, renderQuotesByCode, renderWeakSourcePill } from "../shared/dom.js";
import { getStudentPronoun, isPronounFromProfile } from "../shared/student-pronoun.js";
import { bindOpenProfileButton, renderOpenProfileButton } from "../profile-bridge/open-profile.js";
import { getStudentCourses } from "../profile-bridge/student-card.js";
import { pickMainCourse } from "../profile-bridge/student-status.js";
import { bindCalibrationEvents, renderCalibrationWidget } from "./calibration.js";
import { bindCurriculumEvents, renderCurrentLesson } from "./curriculum.js";

function renderQuickAskAnswer(askState) {
  if (askState?.loading) {
    return `<div class="ask-answer muted">Đang tìm trong lịch sử…</div>`;
  }
  if (!askState?.response) return "";

  const { response } = askState;
  const sourceEntries = response.nguon ? Object.values(response.nguon) : [];
  const quotesHtml = sourceEntries.length
    ? `<div class="quotes">${sourceEntries
        .map(
          (entry) =>
            `<div><span class="muted">${escapeHtml(entry.t)} · ${entry.vai === "gv" ? "GV" : "Học viên"}:</span> ${escapeHtml(entry.text)}</div>`,
        )
        .join("")}</div>`
    : "";

  return `<div class="ask-answer">${escapeHtml(response.traLoi || response.loi)}${quotesHtml}</div>`;
}

// 13/12 thầy: pronoun = the one saved in the student profile; teachers fix it there ("sửa" opens that profile).
function renderPronounRow(card, quotesHtml) {
  const fromProfile = isPronounFromProfile(card);
  const called = fromProfile ? getStudentPronoun(card) : card.xung_ho?.cap || "chưa rõ";
  const group = card.xung_ho?.tep ? ` · ${escapeHtml(card.xung_ho.tep)}` : "";
  const code = pickMainCourse(getStudentCourses(appState.activeConvId), todayDayNumber())?.ma;
  const editLink = code
    ? ` <button type="button" class="link-btn" id="editPronounBtn" data-code="${escapeHtml(code)}" title="Mở hồ sơ để sửa cách gọi">sửa</button>`
    : "";
  return `<div class="meta-row" data-expand="honorific" title="${fromProfile ? "Theo hồ sơ" : "Máy đoán"} · bấm để xem câu gốc">Gọi: <b>${escapeHtml(called)}</b>${group}${fromProfile ? "" : ` <span class="muted">· máy đoán</span>`}${editLink}${quotesHtml}</div>`;
}

export function renderContextTab(session, lessonTitle) {
  const data = session.data;
  const card = data.card || {};
  const form = session.form;
  const currentPractice = card.dang_tap || {};
  const previousTurn = card.lan_truoc;
  const legacyNote = card.can_luu_y;

  const renderExpandableQuotes = (key, codes) =>
    session.expanded[key] ? renderQuotesByCode(session, codes) : "";

  let html = "";

  if (card.phien_moi?.tac_vu === "Chưa có yêu cầu mới") {
    html += `<div class="note-text" style="padding-bottom:0">${escapeHtml(card.phien_moi.ly_do)}</div>`;
  }

  html += renderPronounRow(card, renderExpandableQuotes("honorific", card.xung_ho?.nguon));

  const actionItems = card.phien_moi?.viec || [];
  if (actionItems.length) {
    const ruleNotes = card.phien_moi.ghi_chu_luat || [];
    html += `<div class="meta-row" data-expand="session-tasks" title="Bấm để xem câu gốc">Cần làm: ${actionItems
      .map(
        (item) =>
          `<b>${escapeHtml(TASK_CODE_LABELS[item.luong] || TASK_CODE_LABELS[item.nhom] || item.nhom)}</b>${
            item.tom_tat ? ` <span class="muted">(${escapeHtml(item.tom_tat)})</span>` : ""
          }`,
      )
      .join(" · ")}${
      ruleNotes.length
        ? `<div class="muted" style="margin-top:2px" title="${escapeHtml(ruleNotes.join("\n"))}">Quy cách: ${escapeHtml(ruleNotes.map((line) => line.split(":")[0]).join(", "))}</div>`
        : ""
    }${renderExpandableQuotes(
      "session-tasks",
      actionItems.flatMap((item) => item.nguon || []),
    )}</div>`;
  }

  // 27/11: hand the student data over to web Hồ sơ when the AI thinks this is a material hand-over.
  html += renderOpenProfileButton(session);
  // 15/12 Uỷ ban mục 8: CẦN LƯU Ý is drawn by index.js above the Bảo lưu block (always visible without scrolling).

  if (!data.phamVi && legacyNote && !legacyNote.da_qua) {
    html += `<div class="card-block tone-amber" data-expand="legacy-note">
      <div class="card-label">CẦN LƯU Ý</div>
      ${escapeHtml(legacyNote.noi_dung)}${renderWeakSourcePill(legacyNote)}
      ${legacyNote.goi_y ? `<div class="card-sub" style="margin-top:3px"><b>Nên:</b> ${escapeHtml(legacyNote.goi_y)}</div>` : ""}
      ${renderExpandableQuotes("legacy-note", legacyNote.nguon)}
    </div>`;
  }

  const lessonSubtitle = currentPractice.bai
    ? String(currentPractice.bai).split(/:\s*/).slice(1).join(": ")
    : "";
  const isStuckLong = Number(currentPractice.so_ngay) >= 21 || Number(currentPractice.so_phien) >= 4;

  html += `<div class="card-block tone-blue" data-expand="current-lesson">
    <div class="card-label">ĐANG TẬP</div>
    ${renderCurrentLesson(session, lessonTitle, lessonSubtitle)}
    ${
      currentPractice.bai && currentPractice.bat_dau
        ? `<div style="margin-top:5px"><span class="pill ${isStuckLong ? "pill-amber" : "pill-blue"}" style="margin-left:0">${escapeHtml(currentPractice.so_ngay)} ngày · ${escapeHtml(currentPractice.so_phien)} lần sửa</span> <span class="card-sub">từ ${escapeHtml(currentPractice.bat_dau)}</span></div>`
        : ""
    }
    ${renderWeakSourcePill(currentPractice)}
    ${renderExpandableQuotes("current-lesson", currentPractice.nguon)}
  </div>`;

  if (previousTurn) {
    html += `<div class="card-block tone-gray" data-expand="previous-turn">
      <div class="card-label">LẦN TRƯỚC${previousTurn.ngay ? ` · ${escapeHtml(previousTurn.ngay)}` : ""}</div>
      ${escapeHtml(previousTurn.giao)}
      ${previousTurn.khen ? `<div class="praise-line">Khen: ${escapeHtml(previousTurn.khen)}</div>` : ""}
      ${renderWeakSourcePill(previousTurn)}
      ${renderExpandableQuotes("previous-turn", previousTurn.nguon)}
    </div>`;
  } else {
    // no previous turn: nothing to show
  }

  if ((card.loi_cu || []).length) {
    html += `<div class="card-block tone-red" data-expand="old-errors">
      <div class="card-label">LỖI CŨ</div>
      ${card.loi_cu
        .map(
          (err) =>
            `<div>${escapeHtml(err.ten)}<span class="pill ${/xác nhận hết/.test(err.trang_thai || "") ? "pill-green" : "pill-red"}">${escapeHtml(err.trang_thai)}</span>${renderWeakSourcePill(err)}</div>`,
        )
        .join("")}
      ${renderExpandableQuotes(
        "old-errors",
        card.loi_cu.flatMap((err) => err.nguon || []),
      )}
    </div>`;
  }

  if (card.canh_bao_lap) {
    html += `<div class="card-block tone-red" style="cursor:default"><div class="card-label">CÂN NHẮC BÁO CASE KHÓ</div>${escapeHtml(card.canh_bao_lap)}</div>`;
  }

  if (!data.phamVi && legacyNote && legacyNote.da_qua) {
    html += `<div class="note-text" data-expand="legacy-note" style="cursor:pointer;padding-top:0">Chuyện đã qua: ${escapeHtml(legacyNote.noi_dung)}${renderExpandableQuotes("legacy-note", legacyNote.nguon)}</div>`;
  }

  if (/Sửa bài/.test(form.tacVu) && card.phien_moi?.tac_vu !== "Chưa có yêu cầu mới") {
    html += `<div class="cta-wrap"><button class="primary-btn" data-tab="draft">Soạn trả lời →</button></div>`;
  }

  const pronoun = getStudentPronoun(card);
  html += `<hr>
    <div class="quick-ask" style="margin-top:8px">
      <form id="quickAskForm">
        <input id="quickAskInput" placeholder="Hỏi về ${isPronounFromProfile(card) ? escapeHtml(pronoun) : `${escapeHtml(pronoun || "học viên")} này`}…" value="${escapeHtml(session.askDraft ?? session.ask?.question ?? "")}">
        <button>Hỏi</button>
      </form>
      <div class="suggestion-chips">
        ${QUICK_ASK_SUGGESTIONS.map((q) => `<button type="button" data-quick-question="${escapeHtml(q)}">${escapeHtml(q)}</button>`).join("")}
      </div>
      ${renderQuickAskAnswer(session.ask)}
    </div>`;

  html += renderCalibrationWidget(session);
  return html;
}

export function bindContextTabEvents(root, session, getActiveId, onRender) {
  bindOpenProfileButton(session);
  const editPronounBtn = root.querySelector("#editPronounBtn");
  if (editPronounBtn) {
    editPronounBtn.onclick = async (event) => {
      event.stopPropagation(); // the row itself toggles the quotes
      const response = await sendExtensionMessage({ type: "mo-hv", ma: editPronounBtn.dataset.code });
      if (response?.loi) editPronounBtn.title = response.loi;
    };
  }
  root.querySelectorAll("[data-expand]").forEach((element) => {
    element.onclick = (event) => {
      if (event.target.closest(".quotes, .curriculum-editor")) return;
      const key = element.dataset.expand;
      session.expanded[key] = !session.expanded[key];
      onRender();
    };
  });

  root.querySelectorAll("[data-note-index]").forEach((element) => {
    element.onclick = (event) => {
      if (event.target.closest(".quotes")) return;
      const key = `note-${element.dataset.noteIndex}`;
      session.expanded[key] = !session.expanded[key];
      onRender();
    };
  });

  const toggleNotesBtn = root.querySelector("#toggleAllNotes");
  if (toggleNotesBtn) {
    toggleNotesBtn.onclick = () => {
      session.showAllNotes = !session.showAllNotes;
      onRender();
    };
  }

  bindCurriculumEvents(root, session, getActiveId, onRender);
  bindCalibrationEvents(root, session, getActiveId, onRender);

  const submitQuestion = async (question) => {
    if (!question.trim()) return;
    session.askDraft = undefined;
    session.ask = { question, loading: true };
    onRender();
    const response = await callCopilotApi(
      `/api/hoi-thoai/${encodeURIComponent(getActiveId())}/hoi`,
      "POST",
      { cauHoi: question },
    );
    session.ask = { question, response };
    onRender();
  };

  const askForm = root.querySelector("#quickAskForm");
  // UỶ BAN 16/12 (3b): the question being typed is kept on every keystroke, so a redraw never puts the old question back
  const askInput = root.querySelector("#quickAskInput");
  if (askInput) askInput.addEventListener("input", () => (session.askDraft = askInput.value));
  if (askForm) {
    askForm.onsubmit = (event) => {
      event.preventDefault();
      submitQuestion(root.querySelector("#quickAskInput").value);
    };
  }

  root.querySelectorAll("[data-quick-question]").forEach((button) => {
    button.onclick = () => submitQuestion(button.dataset.quickQuestion);
  });
}
