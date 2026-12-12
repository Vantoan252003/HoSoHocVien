// Drafting tab ("Soạn trả lời"): form state lifecycle, variant switching,
// generation request, editable bubble preview, live validation, and composer insertion.

import { callCopilotApi } from "../shared/api.js";
import {
  DRAFT_VARIANT_LABELS,
  getVisibleVariants,
  OUTCOME_TO_FLOW,
  SESSION_TASKS,
} from "../shared/constants.js";
import { formatOffsetDayChip } from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import { insertIntoReplyComposer } from "../shared/pancake-dom.js";
import { renderClassicForm } from "./classic-form.js";
import { bindOneTapEvents, renderOneTapForm } from "./one-tap-form.js";
import { bindPrescriptionEvents, renderPrescriptionForm } from "./prescription-form.js";
import { renderValidationReport, STEP_LABELS, validateSessionOutput } from "./validator.js";

export function createInitialForm(session) {
  const card = session.data.card;
  const rawTask = String(card?.phien_moi?.tac_vu || "").replace(
    /Giải đáp( ?\/ ?Xử lý( vấn đề)?)?/,
    "Giải đáp / Xử lý vấn đề",
  );
  const availableVariants = session.data.banViet || [];
  const defaultVariant = availableVariants.includes("T")
    ? "T"
    : availableVariants.includes("S")
      ? "S"
      : availableVariants.includes("C")
        ? "C"
        : "A";

  return {
    tacVu: SESSION_TASKS.includes(rawTask) ? rawTask : "Sửa bài",
    flow: null,
    khen: "",
    loiMoi: "",
    canTap: "",
    extra: "",
    ghiChu: "",
    hen: null,
    ban: defaultVariant,
    ghiChuGV: "",
    khongDua: false,
    giong: "",
    loiChinh: "",
    clipGhi: [],
    clipGallery: [],
    tLoiCu: {},
    pa: null,
    kq: null,
    sLoi: [],
    guiLai: "doan_loi",
    guiLaiO: "",
    giao: "",
    baiMoi: "",
    khoChon: [],
    quyTac: [],
    datLuuY: [],
    khenChon: [],
    dapHv: [],
    loiCu: (card?.loi_cu || []).map((err) => ({
      ten: err.ten,
      trangThai: /xác nhận hết/.test(err.trang_thai || "") ? "Đã hết" : "Vẫn còn",
    })),
  };
}

export function syncFormFromDom(root, session) {
  const form = session.form;
  if (!form) return;
  const readInput = (id) => root.querySelector(`#${id}`)?.value ?? form[id];

  form.khen = readInput("khen");
  form.loiMoi = readInput("loiMoi");
  form.canTap = readInput("canTap");
  form.extra = readInput("extra");
  form.ghiChu = readInput("ghiChu");
  form.ghiChuGV = readInput("ghiChuGV") ?? "";

  const noJokeCheckbox = root.querySelector("#khongDua");
  if (noJokeCheckbox) form.khongDua = noJokeCheckbox.checked;

  root.querySelectorAll("[data-error-location]").forEach((input) => {
    const entry = (form.sLoi || []).find((item) => item.ma === input.dataset.errorLocation);
    if (entry) entry.viTri = input.value;
  });

  form.guiLaiO = readInput("guiLaiO") ?? "";
  form.baiMoi = readInput("baiMoi") ?? "";

  root.querySelectorAll("[data-clip-note]").forEach((input) => {
    (form.clipGhi ??= [])[Number(input.dataset.clipNote)] = input.value;
  });
}

function renderFollowUpRow(form) {
  const label = form.ban === "S" || form.ban === "T" ? "Ngày hẹn" : "Hẹn";
  const buttons = [1, 2, 3, 4, 5]
    .map(formatOffsetDayChip)
    .map(
      (chip) =>
        `<button type="button" aria-pressed="${form.hen === chip.days}" data-follow-up-days="${chip.days}">${chip.label}<small>${chip.weekday} ${chip.dayMonth}</small></button>`,
    )
    .join("");
  return `<div class="field-row"><span class="field-label">${label}</span><div class="segmented day-buttons" id="followUpDays">${buttons}</div></div>`;
}

function renderStaleCardNotice(output) {
  const summaryText =
    output.soTinHv == null
      ? `Có ${output.soTinMoi === "nhiều" ? "nhiều" : escapeHtml(output.soTinMoi)} tin mới sau khi Trợ lý đọc`
      : `Học viên vừa nhắn thêm ${escapeHtml(output.soTinHv)} tin sau khi Trợ lý đọc${
          output.soTinMoi > output.soTinHv
            ? ` (cả hội thoại có ${escapeHtml(output.soTinMoi)} tin mới)`
            : ""
        }`;

  const previewHtml = (output.tinHv || []).length
    ? `<div class="muted" style="margin-top:4px">${output.tinHv
        .map(
          (msg) =>
            `<div>${msg.t ? `<b>${escapeHtml(String(msg.t).split(" ").pop())}</b> ` : ""}${escapeHtml(msg.x)}</div>`,
        )
        .join("")}</div>`
    : "";

  return `<div class="card-block tone-amber" style="cursor:default">
    ${summaryText}. Trợ lý chưa viết để tránh trả lời thiếu ý.
    ${previewHtml}
    <div class="actions-row" style="margin-top:6px">
      <button class="primary-btn" style="width:auto" id="refreshAndGenerateBtn">Cập nhật rồi viết</button>
    </div>
  </div>`;
}

function renderDraftOutput(session) {
  const output = session.out;
  if (!output) return "";
  if (output.loi) return `<p class="note-text error-text">${escapeHtml(output.loi)}</p>`;
  if (output.canCapNhat) return renderStaleCardNotice(output);
  if (!output.bubbles) return "";

  const visibleVariants = getVisibleVariants(session);
  const parts = [];

  if (visibleVariants.length > 1) {
    const sampleNote = output.caMau?.length ? ` · ca mẫu ${escapeHtml(output.caMau.join(", "))}` : "";
    parts.push(
      `<div class="muted" style="margin-bottom:4px">Nháp bản ${escapeHtml(DRAFT_VARIANT_LABELS[output.ban] || output.ban || "A")}${sampleNote}</div>`,
    );
  }

  if (output.noiDung) {
    const summaryLabel = output.cauThat
      ? "Nguồn từng câu (câu thật của thầy nào, phiên nào)"
      : output.ban === "T"
        ? "Tủ thuốc đã gửi cho AI"
        : "Nội dung thầy đã chọn (gửi cho AI)";
    parts.push(
      `<details class="muted" style="margin-bottom:6px"><summary style="cursor:pointer">${summaryLabel}</summary><div style="white-space:pre-wrap;margin-top:4px">${escapeHtml(output.noiDung)}</div></details>`,
    );
  }

  if (output.ban === "T" && output.giong?.ten) {
    parts.push(
      `<div class="muted" style="margin-bottom:6px">Giọng lượt này: <b>${escapeHtml(output.giong.ten)}</b> · ${escapeHtml(output.giong.nguon || "")}${output.giong.viSao ? ` (${escapeHtml(output.giong.viSao)})` : ""}. Chưa hợp thì bấm mức khác ở hàng Giọng rồi viết lại.</div>`,
    );
  }

  if (output.ban === "T" && output.chao?.ten) {
    const evidenceText = output.chao.canCu
      ? ` · “${escapeHtml(output.chao.canCu)}”${output.chao.khop ? "" : " (tool không tìm thấy đoạn này trong tin nhắn gửi kèm)"}`
      : "";
    const reasonLine = output.chao.lyDo
      ? `<br>Tool dò lượt này: ${output.chao.kemKhac ? "<b>khác bình thường</b>" : "bình thường"} (${escapeHtml(output.chao.lyDo)})`
      : "";
    parts.push(
      `<div class="muted" style="margin-bottom:6px">Câu chào bám theo: <b>${escapeHtml(output.chao.ten)}</b>${evidenceText}${reasonLine}</div>`,
    );
  }

  if (output.thieu?.length) {
    parts.push(
      `<div class="card-block tone-amber" style="cursor:default;margin-bottom:6px">Kho chưa có câu thật cho: ${escapeHtml(output.thieu.join("; "))}. Thầy tự gõ thêm nếu cần.</div>`,
    );
  }

  if (output.ban === "T" && output.loiChinh?.tuDua) {
    parts.push(
      `<div class="muted" style="margin-bottom:6px">Lỗi chính: <b>${escapeHtml(output.loiChinh.ten)}</b> · tool đưa lỗi về tay lên trước. Muốn lỗi khác làm lỗi chính thì bấm “Đặt làm lỗi chính” ở lỗi đó rồi viết lại.</div>`,
    );
  }

  if (output.ban === "T" && output.clipGallery?.length) {
    const clipList = output.clipGallery
      .map(
        (clip) =>
          `<b>${escapeHtml(clip.nhan)}</b> (bong bóng ${clip.o + 1}${clip.tuThem ? ", tool tự thêm link vì AI không đặt chỗ" : ""})`,
      )
      .join(" · ");
    parts.push(
      `<div class="muted" style="margin-bottom:6px">Clip Gallery gửi kèm: ${clipList}. Link do tool chèn; thầy bấm thử link trước khi gửi.</div>`,
    );
  }

  if (output.ban === "T" && output.ke?.length) {
    const switchBtn = visibleVariants.includes("S")
      ? `<div class="actions-row" style="margin-top:6px"><button type="button" id="openPrescriptionBtn" title="Mở Sổ thuốc với đúng các dòng AI đã chọn để thầy chỉnh tay">Chỉnh tay trong Sổ thuốc</button></div>`
      : "";
    parts.push(
      `<details class="muted prescription-summary" open>
        <summary style="cursor:pointer"><b>Đơn AI kê</b> · AI không xem clip, thầy soát lại</summary>
        ${output.ke
          .map(
            (item) =>
              `<div><b>${escapeHtml(item.ten)}</b><br>Nguyên nhân: ${escapeHtml(item.nguyen_nhan || "(không ghi)")}<br>Cách tập: ${escapeHtml((item.cach_tap || []).join(" · ") || "(không ghi)")}<br>Liều: ${escapeHtml(item.lieu || "(không ghi)")}</div>`,
          )
          .join("")}
        ${switchBtn}
      </details>`,
    );
  }

  const bubblesHtml = output.bubbles
    .map((text, index) => {
      const step = output.buoc?.[index];
      const stepLabel = step && step !== output.buoc?.[index - 1] ? STEP_LABELS[step] : "";
      return `${stepLabel ? `<div class="step-badge">${escapeHtml(stepLabel)}</div>` : ""}
        <div class="bubble-row">
          <div contenteditable="true" data-bubble-index="${index}">${escapeHtml(text)}</div>
          <button data-insert-bubble="${index}" title="Chèn riêng bong bóng này">Chèn</button>
        </div>`;
    })
    .join("");

  parts.push(bubblesHtml);
  parts.push(`<div class="check-report" id="validationReport">${renderValidationReport(validateSessionOutput(session))}</div>`);
  parts.push(`<div class="actions-row"><button class="primary-btn" style="width:auto" id="insertAllBtn">Chèn tất cả vào ô chat</button></div>`);
  parts.push(`<span class="muted" id="insertFeedback"></span>`);

  return `<div class="draft-output">${parts.join("")}</div>`;
}

export function renderDraftingTab(session, lessonTitle, onReloadBook) {
  const card = session.data.card || {};
  const form = session.form;
  const oldErrorsSummary = (card.loi_cu || []).length
    ? ` · lỗi cũ: ${escapeHtml(card.loi_cu.map((err) => err.ten).join(", "))}`
    : "";

  let html = `<div class="context-summary">${escapeHtml(lessonTitle || "Chưa rõ tên bài")}${oldErrorsSummary}</div>`;

  if (!/Sửa bài/.test(form.tacVu)) {
    html += `<p class="note-text">Bản thử nghiệm mới hỗ trợ soạn cho phiên có Sửa bài. Đổi “Phiên này” ở trên nếu Trợ lý đoán sai.</p>`;
  } else {
    const visibleVariants = getVisibleVariants(session);
    if (!visibleVariants.includes(form.ban)) form.ban = visibleVariants[0];

    const variantSelectorHtml =
      visibleVariants.length > 1
        ? `<div class="field-row">
            <span class="field-label">Bản thử</span>
            <div class="segmented" id="variantSegment">
              ${visibleVariants
                .map(
                  (variant) =>
                    `<button type="button" aria-pressed="${form.ban === variant}" data-variant="${escapeHtml(variant)}" title="${session.outs?.[variant]?.bubbles ? "Đã có nháp của bản này" : ""}">${escapeHtml(DRAFT_VARIANT_LABELS[variant] || variant)}${session.outs?.[variant]?.bubbles ? " ✓" : ""}</button>`,
                )
                .join("")}
            </div>
          </div>`
        : visibleVariants[0] === "T"
          ? `<div class="segmented" id="variantSegment"><button type="button" aria-pressed="true" data-variant="T">${escapeHtml(DRAFT_VARIANT_LABELS.T)}</button></div>`
          : "";

    const followUpRowHtml = renderFollowUpRow(form);
    const formBodyHtml =
      form.ban === "S"
        ? renderPrescriptionForm(session, followUpRowHtml, onReloadBook)
        : form.ban === "T"
          ? renderOneTapForm(session, followUpRowHtml, onReloadBook)
          : renderClassicForm(form, followUpRowHtml);

    html += `<div class="draft-form">
      ${variantSelectorHtml}
      ${formBodyHtml}
      <div class="error-text" id="formError">${escapeHtml(session.formError || "")}</div>
      <button class="${session.out?.bubbles ? "" : "primary-btn"}" style="width:100%;min-height:32px" id="generateDraftBtn" ${session.generating ? "disabled" : ""}>${
        session.generating ? "Đang viết…" : session.out?.bubbles ? "Viết lại" : "Viết câu trả lời"
      }</button>
    </div>`;
  }

  html += renderDraftOutput(session);
  return html;
}

function validateFormBeforeGenerate(form) {
  if (form.ban === "T" || form.ban === "S") {
    if (!form.kq) {
      return form.ban === "T"
        ? "Chọn một phương án hoặc “Kết quả” trước nhé."
        : "Chọn “Kết quả” trước nhé.";
    }
    if (form.kq !== "qua_bai" && !form.sLoi.length && !String(form.ghiChu || "").trim()) {
      const verb = form.ban === "T" ? "Bấm" : "Chọn";
      return form.kq === "con_loi"
        ? `${verb} ít nhất một lỗi nhé.`
        : `${verb} ít nhất một lưu ý nhé.`;
    }
    if (form.kq !== "con_loi" && !form.giao && !String(form.baiMoi || "").trim()) {
      return "Chọn phần giao tiếp nhé.";
    }
    form.flow = OUTCOME_TO_FLOW[form.kq];
  } else {
    if (form.flow === null) return "Chọn “Bài này” trước nhé.";
    if (form.ban && form.ban !== "A") {
      if (!String(form.ghiChuGV || "").trim()) return "Gõ “Ghi chú GV” trước nhé.";
    } else if (form.flow !== 2 && !form.canTap.trim()) {
      return "Điền ô “Cần tập” trước nhé.";
    }
  }

  if (!form.hen) return "Chọn ngày hẹn nhé.";
  return "";
}

export function bindDraftingTabEvents(root, session, { getActiveId, reloadConversation, onRender }) {
  const sync = (s) => syncFormFromDom(root, s);

  root.querySelectorAll("#flowSegment button").forEach((button) => {
    button.onclick = () => {
      sync(session);
      session.form.flow = Number(button.dataset.flowIndex);
      session.formError = "";
      onRender();
    };
  });

  root.querySelectorAll("#variantSegment button").forEach((button) => {
    button.onclick = () => {
      sync(session);
      session.form.ban = button.dataset.variant;
      session.out = (session.outs ??= {})[session.form.ban] || null;
      session.formError = "";
      session.confirmOverride = false;
      onRender();
    };
  });

  root.querySelectorAll("[data-old-error]").forEach((button) => {
    button.onclick = () => {
      sync(session);
      session.form.loiCu[Number(button.dataset.oldError)].trangThai = button.dataset.status;
      onRender();
    };
  });

  if (session.form?.ban === "S" || session.form?.ban === "T") {
    bindPrescriptionEvents(root, session, sync, onRender);
  }
  bindOneTapEvents(root, session, sync, onRender);

  root.querySelectorAll("#followUpDays button").forEach((button) => {
    button.onclick = () => {
      sync(session);
      session.form.hen = Number(button.dataset.followUpDays);
      session.formError = "";
      onRender();
    };
  });

  const generateDraft = async () => {
    sync(session);
    const form = session.form;
    const errorMessage = validateFormBeforeGenerate(form);
    if (errorMessage) {
      session.formError = errorMessage;
      onRender();
      return;
    }

    session.formError = "";
    session.generating = true;
    onRender();

    const conversationId = getActiveId();
    const variant = form.ban || "A";
    const response = await callCopilotApi(
      `/api/hoi-thoai/${encodeURIComponent(conversationId)}/viet`,
      "POST",
      { form },
    );

    session.generating = false;
    session.out = response.loi
      ? { loi: response.loi }
      : {
          ...response,
          hen: form.hen,
          ban: response.ban || variant,
          ghiChuGV: variant === "S" || variant === "T" ? response.noiDung || "" : form.ghiChuGV,
        };
    (session.outs ??= {})[variant] = session.out;

    if (conversationId === getActiveId()) {
      onRender();
    }
  };

  const generateBtn = root.querySelector("#generateDraftBtn");
  if (generateBtn) generateBtn.onclick = generateDraft;

  const refreshAndGenBtn = root.querySelector("#refreshAndGenerateBtn");
  if (refreshAndGenBtn) {
    refreshAndGenBtn.onclick = async () => {
      sync(session);
      const preserved = { ...session.form };
      const conversationId = getActiveId();
      session.out = null;
      await reloadConversation(conversationId, false);
      if (!session.data || session.error) return;

      session.form = {
        ...createInitialForm(session),
        flow: preserved.flow,
        khen: preserved.khen,
        loiMoi: preserved.loiMoi,
        canTap: preserved.canTap,
        extra: preserved.extra,
        ghiChu: preserved.ghiChu,
        hen: preserved.hen,
        ban: preserved.ban,
        ghiChuGV: preserved.ghiChuGV,
        khongDua: preserved.khongDua,
        kq: preserved.kq,
        giong: preserved.giong,
        sLoi: preserved.sLoi,
        guiLai: preserved.guiLai,
        guiLaiO: preserved.guiLaiO,
        giao: preserved.giao,
        baiMoi: preserved.baiMoi,
        khoChon: preserved.khoChon,
        quyTac: preserved.quyTac,
        datLuuY: preserved.datLuuY,
        khenChon: preserved.khenChon,
        dapHv: preserved.dapHv,
        loiChinh: preserved.loiChinh,
        clipGhi: preserved.clipGhi,
        clipGallery: preserved.clipGallery,
      };
      session.tab = "draft";

      if (conversationId !== getActiveId()) return;
      onRender();
      if (/Sửa bài/.test(session.form.tacVu)) generateDraft();
    };
  }

  const revalidateEditedDraft = () => {
    const reportEl = root.querySelector("#validationReport");
    if (reportEl) reportEl.innerHTML = renderValidationReport(validateSessionOutput(session));
    session.confirmOverride = false;
    const msgEl = root.querySelector("#insertFeedback");
    if (msgEl) msgEl.textContent = "";
  };

  root.querySelectorAll("[data-bubble-index]").forEach((bubbleEl) => {
    bubbleEl.oninput = () => {
      session.out.bubbles[Number(bubbleEl.dataset.bubbleIndex)] = bubbleEl.innerText;
      revalidateEditedDraft();
    };
  });

  const insertWithGuard = (text) => {
    const msgEl = root.querySelector("#insertFeedback");
    const failures = validateSessionOutput(session).filter(([passed]) => !passed);
    if (failures.length && !session.confirmOverride) {
      session.confirmOverride = true;
      msgEl.className = "error-text";
      msgEl.textContent = `Còn ${failures.length} mục chưa đạt (${failures.map(([, label]) => label).join("; ")}). Sửa lại, hoặc bấm chèn lần nữa nếu thầy vẫn muốn chèn.`;
      return;
    }
    session.confirmOverride = false;
    msgEl.className = "muted";
    msgEl.textContent = insertIntoReplyComposer(text);
  };

  root.querySelectorAll("[data-insert-bubble]").forEach((button) => {
    button.onclick = () =>
      insertWithGuard(session.out.bubbles[Number(button.dataset.insertBubble)].trim());
  });

  const insertAllBtn = root.querySelector("#insertAllBtn");
  if (insertAllBtn) {
    insertAllBtn.onclick = () =>
      insertWithGuard(
        session.out.bubbles
          .map((line) => line.trim())
          .filter(Boolean)
          .join("\n"),
      );
  }
}
