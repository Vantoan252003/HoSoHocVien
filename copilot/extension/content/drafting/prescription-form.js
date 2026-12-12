// Variant S ("Sổ thuốc"): 6-step prescription-book form renderer and event bindings.

import { OUTCOME_LABELS } from "../shared/constants.js";
import { escapeHtml } from "../shared/dom.js";
import {
  ensurePrescriptionBookLoaded,
  findPieceInBook,
  formatSourceTooltip,
  getPrescriptionBook,
  OUTCOME_GROUPS,
  renderCheckOption,
  STEP_GROUPS,
} from "./prescription-book.js";

function renderStepHeading(stepNumber, title, subtitle = "") {
  return `<div class="step-heading"><b>${stepNumber}</b>${escapeHtml(title)}${subtitle ? `<span>${escapeHtml(subtitle)}</span>` : ""}</div>`;
}

export function renderPrescriptionForm(session, followUpRowHtml, onReloadBook) {
  const form = session.form;
  const catalog = getPrescriptionBook();
  if (!catalog) {
    ensurePrescriptionBookLoaded(onReloadBook, (err) => {
      session.formError = err;
    });
    return `<p class="muted" style="margin:0">Đang tải sổ thuốc…</p>`;
  }

  let html = `<div class="field-row">
    <span class="field-label">Kết quả</span>
    <div class="segmented" id="outcomeSegment">
      ${Object.entries(OUTCOME_LABELS)
        .map(
          ([key, label]) =>
            `<button type="button" aria-pressed="${form.kq === key}" data-outcome="${key}">${label}</button>`,
        )
        .join("")}
    </div>
  </div>`;

  if (!form.kq) {
    return (
      html +
      `<p class="muted" style="margin:0">Chọn kết quả để tool gợi ý các dòng thầy thường kê, xếp theo 6 bước: Chào → Khen → Chê → Lý do phải tập → Sửa → Hẹn.</p>`
    );
  }

  const isFailed = form.kq === "con_loi";
  const hasErrors = form.kq !== "qua_bai";
  const indexLabel = (index) => (isFailed ? `${index + 1}.` : `${String.fromCharCode(97 + index)})`);

  const selectedErrors = hasErrors
    ? form.sLoi
        .map((entry, index) => ({
          entry,
          index,
          meta: catalog.dsLoi.find((item) => item.ma === entry.ma),
        }))
        .filter((item) => item.meta)
    : [];

  const renderGroupsForStep = (selected, stepKey) =>
    STEP_GROUPS[stepKey]
      .filter((groupKey) => OUTCOME_GROUPS[form.kq].includes(groupKey) && (selected.meta[groupKey] || []).length)
      .map(
        (groupKey) => `<div class="option-group">
          <div class="group-heading">${escapeHtml(catalog.nhom[groupKey])}</div>
          ${selected.meta[groupKey]
            .map((line, lineIndex) =>
              renderCheckOption(
                "data-error-line",
                `${selected.meta.ma}|${groupKey}.${lineIndex}`,
                selected.entry.chon.includes(`${groupKey}.${lineIndex}`),
                line.t,
                line.n,
                line.lt,
              ),
            )
            .join("")}
        </div>`,
      )
      .join("");

  const renderStepBlocks = (stepKey) =>
    selectedErrors
      .map((selected) => {
        const groupsHtml = renderGroupsForStep(selected, stepKey);
        return groupsHtml
          ? `<div class="error-card"><b>${indexLabel(selected.index)} ${escapeHtml(selected.meta.ten)}</b>${groupsHtml}</div>`
          : "";
      })
      .join("");

  // Step 1: Greeting
  html +=
    renderStepHeading(1, "Chào", "đáp điều học viên vừa nói") +
    `<div class="option-group">${catalog.dap_hv
      .map((item) =>
        renderCheckOption("data-reply-student", item.ma, form.dapHv.includes(item.ma), item.t, item.n, item.lt),
      )
      .join("")}</div>`;

  // Step 2: Praise
  html +=
    renderStepHeading(2, "Khen") +
    `<div class="option-group">
      <input id="khen" value="${escapeHtml(form.khen)}" placeholder="Điểm tốt thầy thấy trong clip">
      ${catalog.khen
        .map((item) =>
          renderCheckOption("data-praise-item", item.ma, form.khenChon.includes(item.ma), item.t, item.n, item.lt),
        )
        .join("")}
    </div>`;

  // Steps 3–5: Errors, Reasons, Fixes
  if (hasErrors) {
    html +=
      renderStepHeading(
        3,
        isFailed ? "Chê" : "Chê nhẹ",
        isFailed ? "chọn lỗi nặng nhất trước" : "các lưu ý thành a, b, c… theo thứ tự chọn",
      ) +
      `<div class="chip-grid">${catalog.dsLoi
        .map(
          (item) =>
            `<button type="button" data-error-chip="${escapeHtml(item.ma)}" aria-pressed="${form.sLoi.some((e) => e.ma === item.ma)}">${escapeHtml(item.ten)}</button>`,
        )
        .join("")}</div>`;

    html += selectedErrors
      .map(
        (selected) => `<div class="error-card">
          <b>${indexLabel(selected.index)} ${escapeHtml(selected.meta.ten)}</b>
          <input data-error-location="${escapeHtml(selected.meta.ma)}" value="${escapeHtml(selected.entry.viTri || "")}" placeholder="Cụ thể: ô nào, tay nào, bị sao (vd cổ tay trái thấp, ô 9–12)">
          ${renderGroupsForStep(selected, "che")}
        </div>`,
      )
      .join("");

    const emptyHint = `<p class="muted" style="margin:0">Chọn ${isFailed ? "lỗi" : "lưu ý"} ở bước 3 trước. Rê chuột lên một dòng để xem ca nguồn.</p>`;

    html += renderStepHeading(4, "Lý do phải tập", "vì sao phải sửa") + (selectedErrors.length ? renderStepBlocks("ly_do") : emptyHint);
    html +=
      renderStepHeading(
        5,
        "Sửa",
        isFailed ? "cách tập, liều và điều kiện đi tiếp" : "sửa song song, không bắt quay lại",
      ) + (selectedErrors.length ? renderStepBlocks("sua") : emptyHint);

    if (form.kq === "dat_luu_y") {
      html += `<div class="option-group">
        <div class="group-heading">Cho đi tiếp</div>
        ${catalog.dat_luu_y
          .map((item, idx) =>
            item.buoc === "hen"
              ? ""
              : renderCheckOption("data-pass-note", idx, form.datLuuY.includes(String(idx)), item.t, item.n, item.lt),
          )
          .join("")}
      </div>`;
    }
  } else {
    html += `<p class="muted" style="margin:0">Qua bài: không có bước Chê, Lý do phải tập, Sửa.</p>`;
  }

  // Step 6: Follow-up & next assignment
  html += renderStepHeading(
    6,
    "Hẹn",
    isFailed ? "lần sau gửi gì, ngày nào" : "giao phần tiếp, ngày nào",
  );

  if (isFailed) {
    html += `<div class="field-row" style="align-items:start">
      <span class="field-label" style="padding-top:3px">Gửi lại</span>
      <div class="option-group">
        ${catalog.gui_lai
          .map(
            (item) => `<label class="check-option" title="${formatSourceTooltip(item.n, item.lt)}">
              <input type="radio" name="resubmitScope" data-resubmit="${escapeHtml(item.ma)}" ${form.guiLai === item.ma ? "checked" : ""}>
              <span>${escapeHtml(item.t)}</span>
            </label>`,
          )
          .join("")}
        <input id="guiLaiO" value="${escapeHtml(form.guiLaiO)}" placeholder="Ô cần gửi lại, vd ô 9–12">
      </div>
    </div>`;
  } else {
    html += `<div class="field-row">
        <span class="field-label">Giao tiếp</span>
        <div class="segmented" id="assignSegment">
          ${catalog.giao
            .map(
              (item) =>
                `<button type="button" data-assign="${escapeHtml(item.ma)}" aria-pressed="${form.giao === item.ma}">${escapeHtml(item.t.replace(" nhịp tiếp theo", "").replace(" tiếp theo", ""))}</button>`,
            )
            .join("")}
        </div>
      </div>
      <div class="field-row">
        <label class="field-label" for="baiMoi">Bài mới</label>
        <input id="baiMoi" list="pieceCatalogList" value="${escapeHtml(form.baiMoi)}" placeholder="Để trống nếu đi tiếp bài đang tập">
        <datalist id="pieceCatalogList">${catalog.bai.map((b) => `<option value="${escapeHtml(b.ten)}">`).join("")}</datalist>
      </div>`;

    const matchedPiece = findPieceInBook(form.baiMoi);
    if (matchedPiece) {
      const pieceMeta = [
        matchedPiece.vi_tri,
        matchedPiece.kiem === "sach" ? "đã đối chiếu sách" : "chưa đối chiếu sheet",
      ]
        .filter(Boolean)
        .join(" · ");

      html += `<div class="field-row" style="align-items:start">
        <span class="field-label">Chỗ khó</span>
        <div class="option-group">
          <div class="muted">${escapeHtml(pieceMeta)}${matchedPiece.chia_doan ? `<br>Sách chia đoạn: ${escapeHtml(matchedPiece.chia_doan)}` : ""}</div>
          ${matchedPiece.luu_y_ql ? `<div class="muted" style="color:#854F0B">⚠ ${escapeHtml(matchedPiece.luu_y_ql)}</div>` : ""}
          ${matchedPiece.kho
            .map((item, idx) =>
              renderCheckOption("data-hard-spot", idx, form.khoChon.includes(String(idx)), item.t, item.n, item.lt),
            )
            .join("")}
        </div>
      </div>`;
    } else if (String(form.baiMoi || "").trim()) {
      const hint = findPieceInBook(form.baiMoi, true)
        ? "Tên này trùng nhiều bài (vd Passacaglia, Cánh rừng buồn): chọn đúng bài trong danh sách gợi ý."
        : "Bài này chưa có trong bảng chỗ khó nên tool không gợi ý chỗ khó.";
      html += `<p class="muted" style="margin:0">${hint}</p>`;
    }

    html += `<div class="field-row" style="align-items:start">
      <span class="field-label">Cách tập</span>
      <div class="option-group">
        ${catalog.quy_tac_bai_moi
          .map((item, idx) =>
            renderCheckOption("data-practice-rule", idx, form.quyTac.includes(String(idx)), item.t, item.n, item.lt),
          )
          .join("")}
      </div>
    </div>`;

    if (form.kq === "dat_luu_y") {
      const followUpNotesHtml = catalog.dat_luu_y
        .map((item, idx) =>
          item.buoc === "hen"
            ? renderCheckOption("data-pass-note", idx, form.datLuuY.includes(String(idx)), item.t, item.n, item.lt)
            : "",
        )
        .join("");
      if (followUpNotesHtml) {
        html += `<div class="field-row" style="align-items:start"><span class="field-label" style="padding-top:3px">Gửi lại</span><div class="option-group">${followUpNotesHtml}</div></div>`;
      }
    }
  }

  html += followUpRowHtml;
  html += `<div class="field-row" style="align-items:start">
    <label class="field-label" for="ghiChu" style="padding-top:5px">Ghi thêm</label>
    <textarea id="ghiChu" rows="2" placeholder="Điều sổ chưa có mà thầy muốn nói (không bắt buộc)">${escapeHtml(form.ghiChu)}</textarea>
  </div>`;

  return html;
}

export function bindPrescriptionEvents(root, session, syncFormFromDom, onRender) {
  const catalog = getPrescriptionBook();
  const toggleArrayItem = (array, value, isChecked) => {
    const idx = array.indexOf(value);
    if (isChecked && idx < 0) array.push(value);
    if (!isChecked && idx >= 0) array.splice(idx, 1);
  };

  root.querySelectorAll("#outcomeSegment button").forEach((button) => {
    button.onclick = () => {
      syncFormFromDom(session);
      session.form.kq = button.dataset.outcome;
      session.formError = "";
      onRender();
    };
  });

  root.querySelectorAll("[data-error-chip]").forEach((button) => {
    button.onclick = () => {
      syncFormFromDom(session);
      const form = session.form;
      const code = button.dataset.errorChip;
      const existingIndex = form.sLoi.findIndex((item) => item.ma === code);

      if (existingIndex >= 0) {
        form.sLoi.splice(existingIndex, 1);
        if (form.loiChinh === code) form.loiChinh = "";
      } else {
        const meta = catalog?.dsLoi.find((item) => item.ma === code);
        const defaultIds = (
          form.kq === "con_loi" ? ["vi_sao.0", "lieu.0"] : ["song_song.0", "vi_sao.0"]
        ).filter((lineId) => {
          const [groupKey, lineIdx] = lineId.split(".");
          return Boolean(meta?.[groupKey]?.[Number(lineIdx)]);
        });
        form.sLoi.push({ ma: code, viTri: "", chon: defaultIds });
      }
      session.formError = "";
      onRender();
    };
  });

  root.querySelectorAll("[data-error-line]").forEach((checkbox) => {
    checkbox.onchange = () => {
      const [code, lineId] = checkbox.dataset.errorLine.split("|");
      const entry = session.form.sLoi.find((item) => item.ma === code);
      if (entry) toggleArrayItem(entry.chon, lineId, checkbox.checked);
    };
  });

  const checkboxBindings = [
    ["data-hard-spot", "khoChon"],
    ["data-practice-rule", "quyTac"],
    ["data-pass-note", "datLuuY"],
    ["data-praise-item", "khenChon"],
    ["data-reply-student", "dapHv"],
  ];
  for (const [attr, field] of checkboxBindings) {
    root.querySelectorAll(`[${attr}]`).forEach((checkbox) => {
      checkbox.onchange = () =>
        toggleArrayItem(session.form[field], checkbox.getAttribute(attr), checkbox.checked);
    });
  }

  root.querySelectorAll("[data-resubmit]").forEach((radio) => {
    radio.onchange = () => {
      if (radio.checked) session.form.guiLai = radio.dataset.resubmit;
    };
  });

  root.querySelectorAll("#assignSegment button").forEach((button) => {
    button.onclick = () => {
      syncFormFromDom(session);
      const code = button.dataset.assign;
      session.form.giao = session.form.giao === code ? "" : code;
      session.formError = "";
      onRender();
    };
  });

  const newPieceInput = root.querySelector("#baiMoi");
  if (newPieceInput) {
    newPieceInput.onchange = () => {
      syncFormFromDom(session);
      session.form.khoChon = [];
      onRender();
    };
  }
}
