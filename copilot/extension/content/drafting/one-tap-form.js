// Variant T ("Sửa bài" / One-Tap): quick presets, old-error toggles, error chips with hand-error priority,
// Gallery clip selector (max 2), multi-clip notes (up to 6), praise chips (max 4), and tone selector.

import { OUTCOME_LABELS, TONE_OPTIONS } from "../shared/constants.js";
import { escapeHtml, normalizeVietnamese } from "../shared/dom.js";
import {
  ensurePrescriptionBookLoaded,
  getGalleryClipsByError,
  getGalleryClipsByPiece,
  getPrescriptionBook,
  prioritizeSelectedErrors,
} from "./prescription-book.js";

const ERROR_GUESS_RULES = [
  ["chay_nhip", /chay nhip|nhanh dan|di nhanh|bi voi|vao som/],
  ["toc_do_lech", /toc do khong deu|toc do lech|cham lai|cham hon doan/],
  ["khung", /khung|vap|ngat quang|troi chay|ngap ngung/],
  ["truong_do", /truong do|dau lang|dau noi|thieu phach|du phach|ngan du|ngan chua/],
  ["gay_ngon", /gay ngon|gay khop|dep ngon|bep ngon/],
  ["co_tay", /co tay/],
  ["chia_ngon", /chia ngon|ngon mua|dinh ngon|venh ngon|dinh phim/],
  ["gong_tay", /gong|cung tay/],
  ["nhay_xa", /nhay xa|chuyen tay|chuyen vi tri|nhay quang/],
  ["ghep_tay", /ghep 2 tay|ghep hai tay|rap 2 tay|rap hai tay|ghep tay|rap tay/],
  ["chum_not", /chum not|quang 8|hop am|rai/],
  ["tiet_tau_moi", /moc don|moc ba|6 8|cham doi|tiet tau/],
  ["ky_thuat", /staccato|legato|sac thai|ky hieu|manh nhe/],
  ["pedal", /pedal/],
  ["goc_quay", /goc quay|tu the ngoi|camera/],
  ["sai_not", /sai not|nham not|dau hoa|thang|giang|sai quang|thieu o/],
];

const MAX_PRAISE_CHIPS = 4;
const MAX_GALLERY_CLIPS = 2;

export function guessErrorCodeFromName(errorName) {
  if (/#/.test(String(errorName))) return "sai_not";
  const normalized = normalizeVietnamese(errorName);
  const match = ERROR_GUESS_RULES.find(([, pattern]) => pattern.test(normalized));
  return match ? match[0] : null;
}

function suggestLocationsFromCard(card) {
  const combined = [
    card?.dang_tap?.bai,
    card?.lan_truoc?.giao,
    ...(card?.loi_cu || []).map((err) => err.ten),
  ].join(" ");
  const matches = combined.match(/ô\s?\d+(?:\s?[-–]\s?\d+)?|dòng\s?\d+/gi) || [];
  return [...new Set(matches.map((token) => token.replace(/\s+/g, " ").toLowerCase()))].slice(0, 6);
}

export function getQuickPresets(form) {
  if ((form.loiCu || []).length) {
    return [
      { key: "het_qua", label: "Lỗi cũ hết, đạt phần đã giao", outcome: "qua_bai", oldStatus: "het" },
      { key: "het_luu_y", label: "Lỗi cũ hết, còn lưu ý nhỏ", outcome: "dat_luu_y", oldStatus: "het" },
      { key: "con", label: "Lỗi cũ vẫn còn, tập lại", outcome: "con_loi", oldStatus: "con", prefillErrors: true },
      { key: "het_moi", label: "Lỗi cũ hết, có lỗi mới", outcome: "con_loi", oldStatus: "het" },
    ];
  }
  return [
    { key: "dat", label: "Đạt phần đã giao, đi tiếp", outcome: "qua_bai" },
    { key: "luu_y", label: "Đạt, còn vài lưu ý", outcome: "dat_luu_y" },
    { key: "chua", label: "Chưa đạt, có lỗi", outcome: "con_loi" },
  ];
}

function renderGalleryClipButton(clip, selectedIds) {
  const tooltip = [clip.van_de, clip.khi].filter(Boolean).join(" · ");
  const pressed = (selectedIds || []).includes(clip.id);
  return `<button type="button" data-gallery-clip="${escapeHtml(clip.id)}" title="${escapeHtml(tooltip)}" aria-pressed="${pressed}">Clip: ${escapeHtml(clip.nhan)}</button>`;
}

export function renderOneTapForm(session, followUpRowHtml, onReloadBook) {
  const form = session.form;
  const catalog = getPrescriptionBook();
  const card = session.data.card || {};

  if (!catalog) {
    ensurePrescriptionBookLoaded(onReloadBook, (err) => {
      session.formError = err;
    });
    return `<p class="muted" style="margin:0">Đang tải sổ thuốc…</p>`;
  }

  const previousTurn = card.lan_truoc;
  const oldErrors = form.loiCu || [];
  const presets = getQuickPresets(form);

  let html = `<div class="previous-box">
      <div class="card-label">TỪ LẦN TRƯỚC${previousTurn?.ngay ? ` · ${escapeHtml(previousTurn.ngay)}` : ""}</div>
      ${
        previousTurn
          ? `<div>Giao: ${escapeHtml(previousTurn.giao || "(không rõ)")}${previousTurn.khen ? ` · Khen: ${escapeHtml(previousTurn.khen)}` : ""}</div>`
          : `<div class="muted">Chưa thấy phiên sửa nào trước đó.</div>`
      }
      ${oldErrors
        .map(
          (err, idx) => `<div class="old-error-row">
            <span class="old-error-name" style="margin:0">Lỗi cũ: ${escapeHtml(err.ten)}</span>
            <span class="segmented">
              ${[
                ["con", "Còn"],
                ["het", "Hết"],
              ]
                .map(
                  ([val, label]) =>
                    `<button type="button" class="${val === "con" ? "is-danger" : ""}" data-old-toggle="${idx}" data-val="${val}" aria-pressed="${form.tLoiCu?.[idx] === val}">${label}</button>`,
                )
                .join("")}
            </span>
          </div>`,
        )
        .join("")}
      ${oldErrors.length ? `<div class="muted">Lỗi cũ còn hay hết phải do thầy bấm, không bấm thì tool không nhắc.</div>` : ""}
    </div>
    <div class="group-heading">Phương án nhanh (bấm một cái, tool điền sẵn)</div>
    <div class="preset-grid">
      ${presets
        .map(
          (preset) =>
            `<button type="button" data-preset="${preset.key}" aria-pressed="${form.pa === preset.key && form.kq === preset.outcome}">${escapeHtml(preset.label)}</button>`,
        )
        .join("")}
    </div>
    <div class="field-row">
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
      `<p class="muted" style="margin:0">Chọn phương án hoặc kết quả, bấm lỗi và ghi vị trí. Tool chọn câu thật của các thầy theo đúng điều thầy bấm.</p>`
    );
  }

  if (form.kq !== "qua_bai") {
    const isFailed = form.kq === "con_loi";
    const locationSuggestions = suggestLocationsFromCard(card);

    html += `<div class="group-heading">${isFailed ? "Lỗi thầy thấy trong clip (lỗi nặng nhất bấm trước)" : "Lưu ý thầy thấy trong clip"}</div>
      <div class="chip-grid">${catalog.dsLoi
        .map(
          (item) =>
            `<button type="button" data-error-chip="${escapeHtml(item.ma)}" aria-pressed="${form.sLoi.some((e) => e.ma === item.ma)}">${escapeHtml(item.ten)}</button>`,
        )
        .join("")}</div>`;

    if (form.loiChinh && !form.sLoi.some((item) => item.ma === form.loiChinh)) {
      form.loiChinh = "";
    }

    const { items: orderedErrors, autoPromotedHandError } = isFailed
      ? prioritizeSelectedErrors(form.sLoi, form.loiChinh)
      : { items: form.sLoi, autoPromotedHandError: false };
    const hasMultipleErrors = isFailed && orderedErrors.length >= 2;

    if (autoPromotedHandError) {
      html += `<div class="muted">Tool đưa lỗi về tay lên làm lỗi chính (kỹ thuật gốc sửa trước). Muốn lỗi khác làm lỗi chính thì bấm “Đặt làm lỗi chính” ở lỗi đó.</div>`;
    }

    html += orderedErrors
      .map((entry, idx) => {
        const meta = catalog.dsLoi.find((item) => item.ma === entry.ma);
        if (!meta) return "";
        const errorClips = getGalleryClipsByError(entry.ma);
        const primaryBadgeOrBtn = hasMultipleErrors
          ? idx === 0
            ? `<span class="pill pill-green" style="margin:0">Lỗi chính</span>`
            : `<button type="button" data-primary-error="${escapeHtml(meta.ma)}" style="font-size:11px;min-height:22px;padding:0 6px">Đặt làm lỗi chính</button>`
          : "";

        return `<div class="error-card">
          <div style="display:flex;gap:6px;align-items:center;justify-content:space-between">
            <b>${isFailed ? `${idx + 1}.` : `${String.fromCharCode(97 + idx)})`} ${escapeHtml(meta.ten)}</b>
            ${primaryBadgeOrBtn}
          </div>
          <input data-error-location="${escapeHtml(meta.ma)}" value="${escapeHtml(entry.viTri || "")}" placeholder="Ở đâu, bị sao (vd ô 9–12, chỗ chuyển tay trái)">
          ${
            locationSuggestions.length
              ? `<div class="chip-grid">${locationSuggestions
                  .map(
                    (loc) =>
                      `<button type="button" data-suggest-loc="${escapeHtml(loc)}" data-error-code="${escapeHtml(meta.ma)}">${escapeHtml(loc)}</button>`,
                  )
                  .join("")}</div>`
              : ""
          }
          ${
            errorClips.length
              ? `<div class="muted">Clip Gallery cho lỗi này (bấm để gửi kèm, cả lượt tối đa 2 clip):</div>
                 <div class="chip-grid">${errorClips.map((c) => renderGalleryClipButton(c, form.clipGallery)).join("")}</div>`
              : ""
          }
        </div>`;
      })
      .join("");
  } else {
    html += `<p class="muted" style="margin:0">Qua bài: khen theo điểm tốt thầy bấm, giao phần mới, kèm một câu về bài đó nếu kho có.</p>`;
  }

  // Piece-level gallery clips
  const pieceClips = getGalleryClipsByPiece([card.dang_tap?.bai, form.baiMoi]);
  if (pieceClips.length) {
    html += `<div class="group-heading">Clip Gallery theo bài (bấm để gửi kèm, cả lượt tối đa 2 clip)</div>
      <div class="chip-grid">${pieceClips.map((c) => renderGalleryClipButton(c, form.clipGallery)).join("")}</div>`;
  }

  const validClipIds = new Set(
    [
      ...pieceClips,
      ...(form.kq !== "qua_bai" ? form.sLoi.flatMap((entry) => getGalleryClipsByError(entry.ma)) : []),
    ].map((clip) => clip.id),
  );
  form.clipGallery = (form.clipGallery || []).filter((id) => validClipIds.has(id));

  // Per-clip notes when student sent 2+ clips in this turn
  const clipCount = Math.min(6, Number(session.data.luotClip) || 0);
  if (clipCount >= 2) {
    form.clipGhi = Array.from({ length: clipCount }, (_, i) => (form.clipGhi || [])[i] || "");
    html += `<div class="group-heading">Học viên gửi ${clipCount} clip lượt này · ghi nhận từng clip (ô bỏ trống thì không nói riêng clip đó)</div>
      ${form.clipGhi
        .map(
          (note, idx) => `<div class="field-row">
            <label class="field-label" for="clipNote${idx}">Clip ${idx + 1}</label>
            <input id="clipNote${idx}" data-clip-note="${idx}" value="${escapeHtml(note)}" placeholder="vd ổn, đều nhịp / còn khựng ô 5">
          </div>`,
        )
        .join("")}`;
  } else {
    form.clipGhi = [];
  }

  // Praise chips (max 4)
  html += `<div class="group-heading">Điểm tốt thầy thấy trong clip (bấm tối đa 4; không bấm thì không khen)</div>
    <div class="chip-grid">${(catalog.diemTot || [])
      .map(
        (item) =>
          `<button type="button" data-praise-chip="${escapeHtml(item.ma)}" title="${escapeHtml(item.t)}" aria-pressed="${(form.khenChon || []).includes(item.ma)}">${escapeHtml(item.nhan)}</button>`,
      )
      .join("")}</div>
    <div class="field-row">
      <label class="field-label" for="khen">Khen thêm</label>
      <input id="khen" value="${escapeHtml(form.khen)}" placeholder="Điểm tốt khác, ghi cụ thể (không bắt buộc)">
    </div>`;

  if (form.kq !== "con_loi") {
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
  }

  html += followUpRowHtml;

  html += `<div class="field-row">
      <span class="field-label">Giọng</span>
      <div class="segmented" id="toneSegment">
        ${TONE_OPTIONS.map(
          ([value, label]) =>
            `<button type="button" data-tone="${value}" aria-pressed="${(form.giong || "") === value}"${
              value ? "" : ' title="Tool tự chọn theo mức thân của học viên; thầy bấm mức khác nếu thấy chưa hợp"'
            }>${label}</button>`,
        ).join("")}
      </div>
    </div>
    <div class="field-row" style="align-items:start">
      <label class="field-label" for="ghiChu" style="padding-top:5px">Ghi thêm</label>
      <textarea id="ghiChu" rows="2" placeholder="Gõ đúng câu muốn gửi học viên, tool đưa nguyên văn vào nháp">${escapeHtml(form.ghiChu)}</textarea>
    </div>`;

  return html;
}

export function bindOneTapEvents(root, session, syncFormFromDom, onRender) {
  root.querySelectorAll("[data-tone]").forEach((button) => {
    button.onclick = () => {
      syncFormFromDom(session);
      session.form.giong = button.dataset.tone;
      onRender();
    };
  });

  root.querySelectorAll("[data-primary-error]").forEach((button) => {
    button.onclick = () => {
      syncFormFromDom(session);
      session.form.loiChinh = button.dataset.primaryError;
      onRender();
    };
  });

  root.querySelectorAll("[data-gallery-clip]").forEach((button) => {
    button.onclick = () => {
      syncFormFromDom(session);
      const list = (session.form.clipGallery ??= []);
      const clipId = button.dataset.galleryClip;
      const idx = list.indexOf(clipId);
      if (idx >= 0) {
        list.splice(idx, 1);
      } else if (list.length < MAX_GALLERY_CLIPS) {
        list.push(clipId);
      }
      onRender();
    };
  });

  root.querySelectorAll("[data-praise-chip]").forEach((button) => {
    button.onclick = () => {
      syncFormFromDom(session);
      const list = (session.form.khenChon ??= []);
      const code = button.dataset.praiseChip;
      const idx = list.indexOf(code);
      if (idx >= 0) {
        list.splice(idx, 1);
      } else if (list.length < MAX_PRAISE_CHIPS) {
        list.push(code);
      }
      onRender();
    };
  });

  root.querySelectorAll("[data-old-toggle]").forEach((button) => {
    button.onclick = () => {
      syncFormFromDom(session);
      const form = session.form;
      const idx = button.dataset.oldToggle;
      form.tLoiCu ??= {};
      if (form.tLoiCu[idx] === button.dataset.val) {
        delete form.tLoiCu[idx];
      } else {
        form.tLoiCu[idx] = button.dataset.val;
      }
      form.pa = null;
      onRender();
    };
  });

  root.querySelectorAll("[data-preset]").forEach((button) => {
    button.onclick = () => {
      syncFormFromDom(session);
      const form = session.form;
      const preset = getQuickPresets(form).find((p) => p.key === button.dataset.preset);
      if (!preset) return;

      form.kq = preset.outcome;
      form.pa = preset.key;
      form.tLoiCu = {};

      if (preset.oldStatus) {
        (form.loiCu || []).forEach((_, idx) => {
          form.tLoiCu[idx] = preset.oldStatus;
        });
      }

      if (preset.prefillErrors) {
        for (const err of form.loiCu || []) {
          const guessedCode = guessErrorCodeFromName(err.ten);
          if (guessedCode && !form.sLoi.some((item) => item.ma === guessedCode)) {
            form.sLoi.push({ ma: guessedCode, viTri: err.ten, chon: [] });
          }
        }
      }

      if (!form.hen) form.hen = 3;
      session.formError = "";
      onRender();
    };
  });

  root.querySelectorAll("[data-suggest-loc]").forEach((button) => {
    button.onclick = () => {
      syncFormFromDom(session);
      const entry = session.form.sLoi.find((item) => item.ma === button.dataset.errorCode);
      const suggestion = button.dataset.suggestLoc;
      if (!entry) return;
      const current = String(entry.viTri || "").trim();
      if (!current.toLowerCase().includes(suggestion)) {
        entry.viTri = current ? `${current}, ${suggestion}` : suggestion;
      }
      onRender();
    };
  });

  const openPrescriptionBtn = root.querySelector("#openPrescriptionBtn");
  if (openPrescriptionBtn) {
    openPrescriptionBtn.onclick = () => {
      syncFormFromDom(session);
      const form = session.form;
      const selected = session.out?.chon || {};

      for (const entry of form.sLoi) {
        if (selected.sLoi?.[entry.ma]) {
          entry.chon = selected.sLoi[entry.ma].slice();
        }
      }
      if (selected.dapHv?.length) form.dapHv = selected.dapHv.slice();
      if (selected.guiLai) form.guiLai = selected.guiLai;
      if (selected.quyTac?.length) form.quyTac = selected.quyTac.slice();
      if (selected.datLuuY?.length) form.datLuuY = selected.datLuuY.slice();
      if (selected.khoChon?.length) form.khoChon = selected.khoChon.slice();

      form.ban = "S";
      session.out = (session.outs ??= {}).S || null;
      session.formError = "";
      session.confirmOverride = false;
      onRender();
    };
  }
}
