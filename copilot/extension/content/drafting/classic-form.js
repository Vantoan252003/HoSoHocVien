// Classic drafting forms: Variant A (structured fields) and Variants C / C+ (free-form teacher note).

import { escapeHtml } from "../shared/dom.js";

const FLOW_LABELS = ["Chưa đạt", "Đạt, còn lưu ý", "Qua bài"];
const OLD_ERROR_STATUSES = ["Vẫn còn", "Đã hết", "Khác"];

export function renderClassicForm(form, followUpRowHtml) {
  const isVariantC = form.ban !== "A";
  const extraTaskLabel = /Tâm sự/.test(form.tacVu)
    ? "Tâm sự"
    : /Giải đáp/.test(form.tacVu)
      ? "Giải đáp / Xử lý"
      : "";

  const flowRow = `<div class="field-row">
    <span class="field-label">Bài này</span>
    <div class="segmented" id="flowSegment">
      ${FLOW_LABELS.map(
        (label, index) =>
          `<button type="button" aria-pressed="${form.flow === index}" data-flow-index="${index}">${label}</button>`,
      ).join("")}
    </div>
  </div>`;

  const fieldsHtml = isVariantC
    ? `<div class="field-row" style="align-items:start">
        <label class="field-label" for="ghiChuGV" style="padding-top:5px">Ghi chú GV</label>
        <textarea id="ghiChuGV" rows="5" placeholder="Gõ nhanh như ghi nháp: lỗi gì, ở đâu, cách tập, giao gì tiếp. VD: ô 5-8 tay trái chạy nhịp, đếm to ra; tập chậm từng tay rồi ghép; đạt thì qua 8 ô tiếp">${escapeHtml(form.ghiChuGV)}</textarea>
      </div>`
    : `${
        form.loiCu.length
          ? `<div class="field-row" style="align-items:start">
              <span class="field-label" style="padding-top:1px">Lỗi cũ</span>
              <div style="display:grid;gap:7px">
                ${form.loiCu
                  .map(
                    (err, index) => `<div>
                      <div class="old-error-name">${escapeHtml(err.ten)}</div>
                      <div class="segmented">
                        ${OLD_ERROR_STATUSES.map(
                          (status) =>
                            `<button type="button" class="${status === "Vẫn còn" ? "is-danger" : ""}" data-old-error="${index}" data-status="${status}" aria-pressed="${err.trangThai === status}">${status}</button>`,
                        ).join("")}
                      </div>
                    </div>`,
                  )
                  .join("")}
              </div>
            </div>`
          : ""
      }
      <div class="field-row"><label class="field-label" for="khen">Khen</label><input id="khen" value="${escapeHtml(form.khen)}" placeholder="Điểm tốt hôm nay"></div>
      <div class="field-row"><label class="field-label" for="loiMoi">Lỗi mới</label><input id="loiMoi" value="${escapeHtml(form.loiMoi)}" placeholder="Nếu có"></div>
      <div class="field-row"><label class="field-label" for="canTap">Cần tập</label><input id="canTap" value="${escapeHtml(form.canTap)}" placeholder="Học viên cần tập gì tiếp"></div>
      ${
        extraTaskLabel
          ? `<div class="field-row"><label class="field-label" for="extra">${extraTaskLabel}</label><input id="extra" value="${escapeHtml(form.extra)}" placeholder="Ý chính thầy muốn nói"></div>`
          : ""
      }`;

  const footerRow = isVariantC
    ? `<div class="field-row">
        <span class="field-label"></span>
        <label class="muted" style="display:flex;gap:6px;align-items:center;cursor:pointer">
          <input type="checkbox" id="khongDua" ${form.khongDua ? "checked" : ""} style="width:auto;height:auto;margin:0">
          Không đùa lượt này
        </label>
      </div>`
    : `<div class="field-row"><label class="field-label" for="ghiChu">Ghi chú</label><input id="ghiChu" value="${escapeHtml(form.ghiChu)}" placeholder="Muốn dặn AI thêm gì không"></div>`;

  return flowRow + fieldsHtml + followUpRowHtml + footerRow;
}
