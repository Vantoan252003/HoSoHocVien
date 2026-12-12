// "Đang tập" (Current Lesson) curriculum position rendering and manual override selector.

import { callCopilotApi } from "../shared/api.js";
import { escapeHtml } from "../shared/dom.js";

let curriculumCatalog = null;

function formatPageRange(pages) {
  if (!pages) return "";
  return ` (Trang ${pages[0] === pages[1] ? pages[0] : `${pages[0]}–${pages[1]}`})`;
}

export function renderCurrentLesson(session, lessonTitle, lessonSubtitle) {
  const position = session.data?.viTri;
  const editButton = `<button type="button" class="icon-btn curriculum-editor" id="curriculumEditBtn" title="Sửa vị trí giáo trình" aria-label="Sửa vị trí giáo trình">✎</button>`;

  const matches = position && !position.ngoai ? position.ketQua : [];
  const exactMatches = matches.filter((m) => m.trangThai === "ro" || m.trangThai === "bai_hoc");
  const ambiguousMatches = matches.filter((m) => m.trangThai === "nhieu");

  let html = "";
  if (exactMatches.length) {
    const groupedByLesson = new Map();
    for (const match of exactMatches) {
      const groupKey = match.baiHoc ?? `_${match.ma || match.ten}`;
      if (!groupedByLesson.has(groupKey)) groupedByLesson.set(groupKey, []);
      groupedByLesson.get(groupKey).push(match);
    }

    html = [...groupedByLesson.values()]
      .map((group) => {
        const title = group
          .map((item) => (item.trangThai === "bai_hoc" ? item.tenBaiHoc : item.ten).toUpperCase() + formatPageRange(item.trang))
          .join(", ");
        const tooltip = group.map((item) => item.chiTiet).join("\n");
        const prefix = group[0].baiHoc ? `BÀI HỌC ${group[0].baiHoc}: ` : "";
        return `<div class="lesson-title" title="${escapeHtml(tooltip)}">${prefix}${escapeHtml(title)}</div>`;
      })
      .join("");
  } else if (lessonTitle) {
    html = `<div class="lesson-title">${escapeHtml(lessonTitle)}</div>`;
  } else {
    html = `<span class="card-sub">Chat không ghi rõ tên bài</span>`;
  }

  if (lessonSubtitle) {
    html += `<div class="card-sub">${escapeHtml(lessonSubtitle)}</div>`;
  }
  if (!position) return html;

  const tags = [
    ...new Set(
      exactMatches
        .flatMap((item) => [
          item.grade ? `Grade ${item.grade}` : null,
          item.chuong
            ? `Chương ${item.chuong}`
            : item.loai === "tong_hop"
              ? "Luyện tập tổng hợp"
              : item.loai === "de_thi"
                ? "Đề thi"
                : null,
        ])
        .filter(Boolean),
    ),
  ];

  const rowParts = tags.map((tag) => `<span class="curriculum-tag">${escapeHtml(tag)}</span>`);

  if (exactMatches.some((item) => item.tuThay) || position.ngoai) {
    rowParts.push(`<span class="curriculum-manual">thầy chọn</span>`);
  }
  if (position.ngoai) {
    rowParts.unshift(`<span>Ngoài giáo trình ${escapeHtml(position.tenBan.replace(/ tái bản.*/, ""))}</span>`);
  }
  for (const item of ambiguousMatches) {
    const tooltip = item.lua.map((opt) => `${opt.viTri} · ${opt.ten}`).join("\n");
    const namePrefix = exactMatches.length || ambiguousMatches.length > 1 ? `${escapeHtml(item.ten)}: ` : "";
    rowParts.push(`<span title="${escapeHtml(tooltip)}">${namePrefix}${item.lua.length} vị trí có thể · bấm ✎ chọn</span>`);
  }
  if (!exactMatches.length && !ambiguousMatches.length && !position.ngoai) {
    rowParts.push(`<span class="curriculum-muted">Vị trí giáo trình: chưa xác định</span>`);
  }

  html += `<div class="curriculum-row">${rowParts.join("")}${editButton}</div>`;

  if (session.curriculumEditorOpen) {
    const suggestedOptions = ambiguousMatches.flatMap((item) => item.lua);
    const catalogGroups = curriculumCatalog?.nhom || [];
    html += `<div class="curriculum-editor" style="margin-top:4px">
      <select id="curriculumSelect" aria-label="Chọn bài trong giáo trình">
        <option value="">${curriculumCatalog ? `Chọn bài trong ${escapeHtml(curriculumCatalog.tenBan)}…` : "Đang tải danh mục…"}</option>
        ${
          suggestedOptions.length
            ? `<optgroup label="Gợi ý từ tên bài">${suggestedOptions
                .map((opt) => `<option value="${escapeHtml(opt.ma)}">${escapeHtml(opt.viTri)} · ${escapeHtml(opt.ten)}</option>`)
                .join("")}</optgroup>`
            : ""
        }
        ${catalogGroups
          .map(
            (group) =>
              `<optgroup label="${escapeHtml(group.nhan)}">${group.muc
                .map((item) => `<option value="${escapeHtml(item.ma)}">${escapeHtml(item.nhan)}</option>`)
                .join("")}</optgroup>`,
          )
          .join("")}
        <optgroup label="Khác">
          <option value="ngoai">Không thuộc giáo trình này</option>
          ${position.tuThay ? `<option value="bo">Bỏ lựa chọn của thầy (để Trợ lý tự nhận)</option>` : ""}
        </optgroup>
      </select>
      ${session.curriculumError ? `<div class="error-text">${escapeHtml(session.curriculumError)}</div>` : ""}
    </div>`;
  }

  return html;
}

export function bindCurriculumEvents(root, session, getActiveId, onRender) {
  const editButton = root.querySelector("#curriculumEditBtn");
  if (editButton) {
    editButton.onclick = async () => {
      session.curriculumEditorOpen = !session.curriculumEditorOpen;
      session.curriculumError = "";
      onRender();

      if (session.curriculumEditorOpen && !curriculumCatalog) {
        const response = await callCopilotApi("/api/giao-trinh");
        if (!response.loi) {
          curriculumCatalog = response;
        } else {
          session.curriculumError = response.loi;
        }
        onRender();
      }
    };
  }

  const selectEl = root.querySelector("#curriculumSelect");
  if (selectEl) {
    selectEl.onchange = async () => {
      if (!selectEl.value) return;
      const conversationId = getActiveId();
      const code = selectEl.value === "bo" ? null : selectEl.value;
      const response = await callCopilotApi(
        `/api/hoi-thoai/${encodeURIComponent(conversationId)}/vi-tri`,
        "POST",
        { ma: code },
      );

      if (response.loi) {
        session.curriculumError = response.loi;
      } else {
        session.data.viTri = response.viTri;
        session.curriculumEditorOpen = false;
        session.curriculumError = "";
      }

      if (conversationId === getActiveId()) {
        onRender();
      }
    };
  }
}
