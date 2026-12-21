// 17/12 thầy: tích hợp GEN BIÊN LAI THU TIỀN vào thẳng Phiếu chốt (Page nhỏ/Zalo) và Tạo hồ sơ (Page lớn).
// Mở lên là thấy ngay ảnh biên lai sẵn sàng 1 bấm (không bắt nhập lại); chỉ mở các ô chỉnh sửa khi bấm "Chỉnh chi tiết" hoặc khi thiếu học phí.
// Tab "Sửa chính sách" giữ riêng cho Quản lý (về sau chuyển sang tài khoản Giám đốc).
/* global chrome */

import { callCopilotApi } from "../shared/api.js";
import { appState, getPanelMode, isManager, onPanelClick, queryPanel, requestRender } from "../shared/app-state.js";
import { todayIsoVN } from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import { PACKAGE_RULES } from "../shared/constants.js";
import { getActiveCustomerName } from "../shared/pancake-dom.js";
import { ensureReceiptLogosLoaded, receiptToDataUrl, receiptToPngBlob } from "./receipt-canvas.js";
import { buildReceiptHtml, buildReceiptModel, DEFAULT_RECEIPT_CONFIG, parseVndAmount } from "./receipt-format.js";

const GOLD_BTN =
  "width:auto;min-height:26px;padding:0 10px;font-size:12px;font-weight:600;border:1px solid #d5b878;background:#faf6ee;color:#8c6520;border-radius:7px;cursor:pointer;flex:none";
const COMPACT_BTN = "width:auto;min-height:26px;padding:0 10px;font-size:12px;flex:none";

let sharedConfig = structuredClone(DEFAULT_RECEIPT_CONFIG);
let configLoaded = false;
let policyFrame = []; // [{ id, ten, ap }] from the server: which policy items exist (the words are the manager's)
let policyDraftSource = null; // the server's draft (cau-hinh-mau.json), only sent to whoever may edit: fills empty boxes
let configPromise = null;
const issuedNumbers = new Map(); // convId -> { key, so }: one number per receipt content, reused on "Chép lại"
const states = new Map(); // convId -> { open, tab, showEdit, form, cfgDraft, busy, msg, err, showPreview }

async function postReceipt(action, body = {}) {
  try {
    const { phien } = await chrome.storage.local.get("phien");
    return (await callCopilotApi(`/api/bien-lai/${action}`, "POST", { ...body, phien: phien || "" })) || { loi: "Chưa kết nối được máy chủ." };
  } catch {
    return { loi: "Tiện ích vừa được cập nhật, tải lại trang Pancake (F5)." };
  }
}

// 17/12 BÍ THƯ: a failed read is tried again next time (not stuck on the built-in text for the whole session).
function ensureConfigLoaded() {
  if (configLoaded) return Promise.resolve(sharedConfig);
  if (!configPromise) {
    configPromise = postReceipt("cau-hinh")
      .then((r) => {
        if (r?.ok && r.cauHinh) {
          sharedConfig = r.cauHinh;
          policyFrame = Array.isArray(r.khung) ? r.khung : [];
          policyDraftSource = r.nhap || null;
          configLoaded = true;
          requestRender();
        }
        return sharedConfig;
      })
      .finally(() => {
        configPromise = null;
      });
  }
  return configPromise;
}

const NO_FEE = "Biên lai chưa có học phí, điền học phí rồi xuất lại.";
const NO_PACKAGES = "Chưa tải được bảng gói nên chưa biết gói này có bảo lưu không, thử lại sau giây lát.";
const COPY_FAILED = "Chưa chép được ảnh vào bộ nhớ tạm, bấm Tải PNG rồi gửi ảnh cho khách.";

// 17/12 Uỷ ban: whether the package allows reservation comes only from the package table (/api/luat-goi), read at the
// moment the receipt is made. Table not loaded yet ⇒ unknown (null): never guess (a 20W student once got the words for
// packages without reservation). A box ticked by hand in "Chỉnh chi tiết" is the person's own choice and wins.
export function reservationOf(form = {}) {
  if (typeof form.choPhepBaoLuu === "boolean") return form.choPhepBaoLuu;
  if (!form.goi) return true;
  const rule = PACKAGE_RULES[form.goi];
  return rule ? rule.bl === true : null;
}
const withReservation = (form) => ({ ...form, choPhepBaoLuu: reservationOf(form) !== false });
const receiptKey = (m) =>
  JSON.stringify([m.ngayIso, m.ma, m.tenKhach, m.khoaHoc, m.thoiHan, m.items.map((i) => [i.ten, i.tong]), m.hinhThuc, m.nganHang, m.allowRes]);

function knownNumber(convId, model) {
  const prev = issuedNumbers.get(convId);
  return prev && prev.key === receiptKey(model) ? prev.so : "";
}

// 17/12 BÍ THƯ: every receipt gets its own number from the server (by day, counting up, kept in lich-su.jsonl).
// The same receipt copied again keeps its number; a changed one gets a new number. Total 0đ ⇒ refused.
export async function issueReceipt(convId, form) {
  const cfg = await ensureConfigLoaded();
  // 17/12: never issue a receipt without the manager's settings (it would go out with no company and no policy)
  if (!configLoaded) throw new Error("Chưa đọc được mẫu biên lai từ máy chủ, thử lại sau.");
  const allow = reservationOf(form);
  if (allow === null) throw new Error(NO_PACKAGES);
  form = { ...form, choPhepBaoLuu: allow };
  const draft = buildReceiptModel(form, cfg);
  if (!(draft.grandTotal > 0)) throw new Error(NO_FEE);
  let so = knownNumber(convId, draft);
  if (!so) {
    const r = await postReceipt("cap-so", { ngay: draft.ngayIso, ma: draft.ma, goi: draft.khoaHoc, tong: draft.grandTotal, hinhThuc: draft.hinhThuc });
    if (!r?.so) throw new Error(r?.loi || "Chưa cấp được số biên lai.");
    so = r.so;
    issuedNumbers.set(convId, { key: receiptKey(draft), so });
  }
  return buildReceiptModel({ ...form, soBienLai: so }, cfg);
}

// The clipboard is written at once (inside the click), with the picture still being made: the number comes first.
async function copyIssuedReceipt(convId, form) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error("Trình duyệt không hỗ trợ chép ảnh, bấm Tải PNG.");
  let model = null;
  let issueError = null;
  const blob = issueReceipt(convId, form).then(
    (m) => {
      model = m;
      return receiptToPngBlob(m);
    },
    (err) => {
      issueError = err;
      throw err;
    },
  );
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  } catch {
    // 17/12 Uỷ ban: Chrome's own English message ("Write permission denied") never reaches Sales.
    await blob.catch(() => {});
    throw issueError || new Error(COPY_FAILED);
  }
  return model;
}

export function getReceiptState(convId) {
  if (!convId) return null;
  let s = states.get(convId);
  if (!s) {
    s = { open: false, tab: "gen", showEdit: false, form: null, cfgDraft: null, busy: false, msg: "", err: "", showPreview: true };
    states.set(convId, s);
  }
  return s;
}

function guessPayMethod(seed = {}) {
  if (seed.hinhThuc) return seed.hinhThuc;
  return /tiền mặt|tien mat/i.test(String(seed.nganHang || "")) ? "Tiền mặt" : "Chuyển khoản";
}

function initialForm(seed = {}) {
  return {
    ngay: todayIsoVN(),
    tenKhach: seed.tenKhach || getActiveCustomerName() || "",
    ma: seed.ma || "",
    khoaHoc: seed.khoaHoc || "", // the course name in front comes from the manager's settings (tenKhoaMacDinh)
    donViTinh: seed.donViTinh || "1 Khoá",
    thoiHan: seed.thoiHan || "",
    lienHe: seed.lienHe || "",
    hocPhi: seed.hocPhi != null ? String(seed.hocPhi) : "",
    chietKhau: seed.chietKhau != null ? String(seed.chietKhau) : "0",
    sach: seed.sach || "",
    tienSach: seed.tienSach != null ? String(seed.tienSach) : "",
    hinhThuc: guessPayMethod(seed),
    nganHang: seed.nganHang || sharedConfig.nganHangMacDinh,
    goi: seed.goi || "", // package code: reservation is looked up in the package table when the receipt is made
    choPhepBaoLuu: typeof seed.choPhepBaoLuu === "boolean" ? seed.choPhepBaoLuu : null,
  };
}

// Boxes on "Sửa chính sách": company details and fixed words, then one block per policy item (on/off, for which
// packages, words). An empty box is filled from the server's draft; a draft never turns an item on by itself.
const ORG_FIELDS = [
  ["donVi", "Tên đơn vị"],
  ["diaChi", "Địa chỉ"],
  ["dienThoai", "Điện thoại"],
  ["mst", "MST"],
  ["email", "Email"],
  ["nganHangMacDinh", "TK nhận mặc định"],
  ["nguoiThuMacDinh", "Người thu"],
  ["tenKhoaMacDinh", "Tên khoá học in trước Gói"],
  ["tieuDeChinhSach", "Tiêu đề khối chính sách"],
  ["dauXacNhan", "Chữ trong dấu xác nhận"],
  ["chanTrang", "Dòng chân trang"],
];
const APPLY_TO = [
  ["coBaoLuu", "Gói được bảo lưu"],
  ["khongBaoLuu", "Gói không bảo lưu"],
  ["tatCa", "Mọi gói"],
];

function configToDraft(cfg, nhap = policyDraftSource) {
  const draft = { org: {}, policy: {} };
  for (const [key] of ORG_FIELDS) draft.org[key] = cfg?.[key] || nhap?.[key] || "";
  for (const item of policyFrame) {
    const now = cfg?.chinhSach?.[item.id] || {};
    draft.policy[item.id] = { bat: now.bat === true, ap: now.ap || item.ap, chu: now.chu || nhap?.chinhSach?.[item.id]?.chu || "" };
  }
  return draft;
}

// 17/12: a manager in "Xem như Sales" sees what Sales sees (no Biên lai lẻ, no Sửa chính sách); "Xem như CSKH" sees nothing.
const managerView = () => isManager() && !appState.viewAs;
export const canUseReceipt = () => managerView() || getPanelMode() === "sales";
// Who may change the policy and company details. When it moves to the Giám đốc account, change only this line
// (and VAI_SUA_CHINH_SACH in server/bien-lai.mjs).
export const canEditPolicy = () => managerView();

// 1-click open from Phiếu chốt / Tạo hồ sơ / Thẻ học viên.
// Preview-first: only expands editable inputs when explicitly asked or when tuition fee is empty.
export function openReceiptDrawer(convId, seed = {}, { edit = false, tab = "gen" } = {}) {
  if (!canUseReceipt() || !convId) return;
  const s = getReceiptState(convId);
  s.open = true;
  s.tab = tab === "cfg" && canEditPolicy() ? "cfg" : "gen";
  s.msg = "";
  s.err = "";
  s.form = initialForm(seed);
  s.showEdit = Boolean(edit) || !(parseVndAmount(s.form.hocPhi) > 0 || parseVndAmount(s.form.tienSach) > 0);
  s.cfgDraft = null; // made from the server settings once they are read
  ensureConfigLoaded();
  ensureReceiptLogosLoaded().then((ok) => {
    if (ok && s.open) requestRender();
  });
  requestRender();
}

// 1-click copy PNG straight from Tạo hồ sơ task list without even opening the drawer.
export async function copyReceiptFromSeed(convId, seed = {}) {
  if (!canUseReceipt() || !convId) return { ok: false, err: "Chưa có quyền xuất biên lai." };
  try {
    const model = await copyIssuedReceipt(convId, initialForm(seed));
    return { ok: true, soBienLai: model?.soBienLai || "", msg: "Đã chép ảnh biên lai — bấm Cmd + V vào ô chat Pancake để gửi." };
  } catch (err) {
    return { ok: false, err: err?.message || "Chưa chép được ảnh, bấm Xem để tải PNG." };
  }
}

// mode:
// - "embedded": renders only when already opened (trigger button lives inside Phiếu chốt / Tạo hồ sơ).
// - "card": subtle 1-line link on student-card.js for reprinting old receipts.
// - "manager": subtle standalone link for Quản lý only (Sửa chính sách / biên lai lẻ Offline & Videocall).
export function renderReceiptLauncher(convId, { mode = "card", standalone = false } = {}) {
  if (!canUseReceipt() || !convId) return "";
  const effectiveMode = standalone ? "manager" : mode;
  const s = getReceiptState(convId);
  if (s.open) return renderReceiptBox(convId, s, effectiveMode === "manager");
  if (effectiveMode === "embedded") return "";
  if (effectiveMode === "manager") {
    if (!managerView()) return "";
    return `<div style="margin:4px 12px 2px;display:flex;justify-content:flex-end;gap:10px"><button type="button" class="link-btn" id="rcptOpenBtn" style="font-size:11.5px;color:#8c6520">Biên lai lẻ</button><button type="button" class="link-btn" id="rcptOpenCfgBtn" style="font-size:11.5px">Chính sách biên lai</button></div>`;
  }
  return `<div style="margin-top:6px;padding-top:6px;border-top:1px solid #eef0f2;display:flex;align-items:center;justify-content:flex-end;gap:10px">${
    canEditPolicy() ? `<button type="button" class="link-btn" id="rcptOpenCfgBtn" style="font-size:11px;color:#64748b">Sửa chính sách</button>` : ""
  }<button type="button" class="link-btn" id="rcptOpenBtn" style="font-size:11.5px;font-weight:600;color:#8c6520">Xuất biên lai</button></div>`;
}

function field(label, html) {
  return `<div style="display:flex;flex-direction:column;gap:2px"><span style="font-size:11px;color:#5f6b7a;font-weight:600">${label}</span>${html}</div>`;
}

function renderEditFields(f) {
  return `<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px;padding-top:8px;border-top:1px dashed #dfd0b0">
    <div style="display:grid;grid-template-columns:1.3fr 0.7fr;gap:6px">
      ${field("Họ và tên học viên", `<input id="rcptName" value="${escapeHtml(f.tenKhach)}">`)}
      ${field("Mã khoá", `<input id="rcptCode" placeholder="chưa có mã" value="${escapeHtml(f.ma)}">`)}
    </div>
    ${field("Bộ môn – Khoá học", `<input id="rcptCourse" value="${escapeHtml(f.khoaHoc)}">`)}
    ${field("Thời hạn khoá học", `<input id="rcptPeriod" placeholder="vd 17/12/2026 – 03/06/2027" value="${escapeHtml(f.thoiHan)}">`)}
    <div style="display:grid;grid-template-columns:1.2fr 0.6fr;gap:6px">
      ${field("Học phí (VNĐ)", `<input id="rcptFee" inputmode="numeric" placeholder="vd 2250000" value="${escapeHtml(f.hocPhi)}">`)}
      ${field("CK (%)", `<input id="rcptDiscount" inputmode="numeric" value="${escapeHtml(f.chietKhau)}">`)}
    </div>
    <div style="display:grid;grid-template-columns:1.2fr 0.8fr;gap:6px">
      ${field("Sách kèm (nếu có)", `<input id="rcptBook" placeholder="Để trống nếu không" value="${escapeHtml(f.sach)}">`)}
      ${field("Tiền sách (VNĐ)", `<input id="rcptBookFee" inputmode="numeric" placeholder="0" value="${escapeHtml(f.tienSach)}">`)}
    </div>
    <div style="display:grid;grid-template-columns:0.85fr 1.15fr;gap:6px">
      ${field("Hình thức", `<select id="rcptPayMethod"><option${f.hinhThuc === "Chuyển khoản" ? " selected" : ""}>Chuyển khoản</option><option${f.hinhThuc === "Tiền mặt" ? " selected" : ""}>Tiền mặt</option></select>`)}
      ${field("Tài khoản nhận", `<input id="rcptBank" value="${escapeHtml(f.nganHang)}">`)}
    </div>
    <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;color:#334155;cursor:pointer">
      <input type="checkbox" id="rcptAllowRes" style="width:auto;height:auto;margin:0"${reservationOf(f) ? " checked" : ""}>
      Kèm chính sách bảo lưu (Sửa bài / Đồng hành)
    </label>
  </div>`;
}

// 17/12: one short line when the manager has not set things up yet (nothing temporary is printed instead).
function renderSetupNotice(model) {
  if (!configLoaded) return `<div class="muted" style="font-size:11.5px">Chưa đọc được mẫu biên lai từ máy chủ.</div>`;
  const missing = [model.missingOrg && "thông tin đơn vị", model.missingPolicy && "chính sách"].filter(Boolean);
  return missing.length ? `<div class="muted" style="font-size:11.5px">Quản lý chưa cài ${missing.join(" và ")} cho biên lai.</div>` : "";
}

function renderReceiptBox(convId, s, standalone) {
  const wrapStyle = standalone
    ? "margin:8px 12px 6px;padding:10px;background:#faf8f4;border:1px solid #dfd0b0;border-radius:10px"
    : "margin-top:8px;padding:10px;background:#faf8f4;border:1px solid #dfd0b0;border-radius:8px";
  const tabBtn = (key, label) => {
    const on = s.tab === key;
    return `<button type="button" data-rcpt-tab="${key}" style="min-height:24px;padding:0 8px;border-radius:6px;font-size:11.5px;font-weight:${on ? "700" : "500"};border:1px solid ${on ? "#b88c3e" : "#ddd4c1"};background:${on ? "#fff" : "transparent"};color:${on ? "#182436" : "#64748b"};cursor:pointer">${label}</button>`;
  };
  let body = "";
  if (s.tab === "cfg" && canEditPolicy()) {
    if (!configLoaded) {
      body = `<p class="note-text" style="margin:8px 0 0">Đang đọc mẫu biên lai…</p>`;
    } else {
      const d = (s.cfgDraft ??= configToDraft(sharedConfig));
      const orgBoxes = ORG_FIELDS.map(([key, label]) => field(label, `<input id="rcptCfg-${key}" value="${escapeHtml(d.org[key])}">`)).join("");
      const policyBoxes = policyFrame
        .map((item) => {
          const p = d.policy[item.id] || { bat: false, ap: item.ap, chu: "" };
          const options = APPLY_TO.map(([v, t]) => `<option value="${v}"${p.ap === v ? " selected" : ""}>${t}</option>`).join("");
          return `<div style="padding:6px 8px;border:1px solid ${p.bat ? "#b88c3e" : "#e3dccd"};border-radius:7px;background:${p.bat ? "#fff" : "#f6f4ef"}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
              <label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;cursor:pointer">
                <input type="checkbox" id="rcptPol-${item.id}-bat" style="width:auto;height:auto;margin:0"${p.bat ? " checked" : ""}>${escapeHtml(item.ten)}
              </label>
              <select id="rcptPol-${item.id}-ap" style="width:auto;font-size:11.5px">${options}</select>
            </div>
            <textarea id="rcptPol-${item.id}-chu" rows="3" style="font-size:11.5px;margin-top:4px">${escapeHtml(p.chu)}</textarea>
          </div>`;
        })
        .join("");
      body = `<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
      ${orgBoxes}
      <div class="card-label" style="margin-top:4px">CHÍNH SÁCH IN TRÊN BIÊN LAI · chỉ mục được tick</div>
      ${policyBoxes}
      <div style="display:flex;align-items:center;gap:8px;padding-top:2px">
        <button type="button" class="primary-btn" id="rcptCfgSaveBtn" style="${COMPACT_BTN}"${s.busy ? " disabled" : ""}>Lưu mẫu chính sách</button>
        <button type="button" class="link-btn" id="rcptCfgBackBtn" style="font-size:12px">Quay lại</button>
      </div>
    </div>`;
    }
  } else {
    const f = s.form || initialForm();
    const draft = buildReceiptModel(withReservation(f), sharedConfig);
    const model = knownNumber(convId, draft) ? buildReceiptModel({ ...withReservation(f), soBienLai: knownNumber(convId, draft) }, sharedConfig) : draft;
    let previewImg = "";
    if (s.showPreview && typeof document !== "undefined") {
      try {
        const src = receiptToDataUrl(model);
        previewImg = `<div style="margin-top:6px;border:1px solid #d9c7a3;border-radius:6px;overflow:hidden;background:#fff"><img id="rcptPreviewImg" src="${src}" alt="Xem trước biên lai" style="display:block;width:100%;height:auto;cursor:pointer" title="Bấm để mở bản lớn / In PDF"></div>`;
      } catch {}
    }
    body = `<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
      <div style="padding:7px 9px;background:#fff;border:1px solid #e2cfa9;border-radius:7px;font-size:12px">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
          <span class="muted" id="rcptSummaryMeta">${escapeHtml(model.tenKhach)} · ${escapeHtml(model.soBienLai)}</span>
          <b id="rcptSummaryTotal" style="font-size:14px;color:#182436;white-space:nowrap">${escapeHtml(model.grandTotalText)}</b>
        </div>
        <div class="muted" id="rcptSummaryWords" style="font-size:11px;margin-top:2px">${escapeHtml(model.grandTotalWords)}</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">
        <button type="button" class="primary-btn" id="rcptCopyPngBtn" style="${COMPACT_BTN}"${s.busy ? " disabled" : ""}>Chép ảnh gửi khách</button>
        <button type="button" id="rcptDownloadPngBtn" style="${GOLD_BTN}"${s.busy ? " disabled" : ""}>Tải PNG</button>
        <button type="button" class="link-btn" id="rcptPrintPdfBtn" style="font-size:12px">In / PDF</button>
        <button type="button" class="link-btn" id="rcptToggleEditBtn" style="font-size:11.5px;margin-left:auto">${s.showEdit ? "Thu gọn sửa ▴" : "Chỉnh chi tiết ▾"}</button>
      </div>
      ${renderSetupNotice(model)}
      ${reservationOf(f) === null ? `<div class="muted" style="font-size:11.5px">${NO_PACKAGES}</div>` : ""}
      ${s.showEdit ? renderEditFields(f) : ""}
      ${previewImg}
    </div>`;
  }

  return `<div id="receiptBox" style="${wrapStyle}">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
      <div style="display:flex;align-items:center;gap:5px">${tabBtn("gen", "Biên lai")}${canEditPolicy() ? tabBtn("cfg", "Sửa chính sách") : ""}</div>
      <button type="button" class="link-btn" id="rcptCloseBtn" style="font-size:11.5px">Đóng</button>
    </div>
    ${s.msg ? `<p style="margin:6px 0 0;font-size:11.5px;color:#0f6e56;font-weight:600">${escapeHtml(s.msg)}</p>` : ""}
    ${s.err ? `<p class="error-text" style="margin:6px 0 0;font-size:11.5px">${escapeHtml(s.err)}</p>` : ""}
    ${body}
  </div>`;
}

export function bindReceiptLauncher(convId, getSeed = () => ({}), { onIssued } = {}) {
  if (!canUseReceipt() || !convId) return;
  const s = getReceiptState(convId);

  onPanelClick("#rcptOpenBtn", () => openReceiptDrawer(convId, getSeed()));
  onPanelClick("#rcptOpenCfgBtn", () => openReceiptDrawer(convId, getSeed(), { tab: "cfg" }));
  onPanelClick("#rcptCloseBtn", () => {
    s.open = false;
    s.msg = "";
    s.err = "";
    requestRender();
  });
  onPanelClick("#rcptToggleEditBtn", () => {
    s.showEdit = !s.showEdit;
    requestRender();
  });
  onPanelClick("[data-rcpt-tab]", (btn) => {
    s.tab = btn.dataset.rcptTab;
    s.msg = "";
    s.err = "";
    s.cfgDraft = null; // made from the server settings once they are read
    requestRender();
  });
  onPanelClick("#rcptCfgBackBtn", () => {
    s.tab = "gen";
    s.msg = "";
    s.err = "";
    requestRender();
  });

  // Sync form fields on input without redrawing under the cursor
  const refreshLivePreview = () => {
    if (!s.form) return;
    const draft = buildReceiptModel(withReservation(s.form), sharedConfig);
    const so = knownNumber(convId, draft);
    const model = so ? buildReceiptModel({ ...withReservation(s.form), soBienLai: so }, sharedConfig) : draft;
    const metaEl = queryPanel("#rcptSummaryMeta");
    const totalEl = queryPanel("#rcptSummaryTotal");
    const wordsEl = queryPanel("#rcptSummaryWords");
    if (metaEl) metaEl.textContent = `${model.tenKhach} · ${model.soBienLai}`;
    if (totalEl) totalEl.textContent = model.grandTotalText;
    if (wordsEl) wordsEl.textContent = model.grandTotalWords;
    const img = queryPanel("#rcptPreviewImg");
    if (img) {
      try { img.src = receiptToDataUrl(model); } catch {}
    }
  };
  const bindField = (selector, key, targetObj = s.form) => {
    const el = queryPanel(selector);
    if (!el || !targetObj) return;
    el.oninput = () => {
      targetObj[key] = el.value;
      if (targetObj === s.form) refreshLivePreview();
    };
  };
  if (s.open && s.tab === "gen" && s.showEdit && s.form) {
    bindField("#rcptName", "tenKhach");
    bindField("#rcptCode", "ma");
    bindField("#rcptCourse", "khoaHoc");
    bindField("#rcptPeriod", "thoiHan");
    bindField("#rcptFee", "hocPhi");
    bindField("#rcptDiscount", "chietKhau");
    bindField("#rcptBook", "sach");
    bindField("#rcptBookFee", "tienSach");
    bindField("#rcptBank", "nganHang");
    const payEl = queryPanel("#rcptPayMethod");
    if (payEl) payEl.onchange = () => { s.form.hinhThuc = payEl.value; refreshLivePreview(); };
    const resEl = queryPanel("#rcptAllowRes");
    if (resEl) resEl.onchange = () => { s.form.choPhepBaoLuu = Boolean(resEl.checked); requestRender(); };
  }
  if (s.open && s.tab === "cfg" && s.cfgDraft) {
    for (const [key] of ORG_FIELDS) bindField(`#rcptCfg-${key}`, key, s.cfgDraft.org);
    for (const item of policyFrame) {
      const p = (s.cfgDraft.policy[item.id] ??= { bat: false, ap: item.ap, chu: "" });
      bindField(`#rcptPol-${item.id}-chu`, "chu", p);
      const on = queryPanel(`#rcptPol-${item.id}-bat`);
      if (on) on.onchange = () => { p.bat = Boolean(on.checked); requestRender(); };
      const ap = queryPanel(`#rcptPol-${item.id}-ap`);
      if (ap) ap.onchange = () => { p.ap = ap.value; };
    }
  }

  onPanelClick("#rcptCopyPngBtn", async () => {
    if (!s.form || s.busy) return;
    s.busy = true;
    s.msg = "";
    s.err = "";
    requestRender();
    try {
      const model = await copyIssuedReceipt(convId, s.form);
      s.msg = `Đã chép ảnh biên lai ${model?.soBienLai || ""} — bấm Cmd + V vào ô chat Pancake để gửi.`;
      onIssued?.(model);
    } catch (err) {
      s.err = err?.message || "Chưa chép được ảnh (hãy bấm Tải PNG).";
      if (s.err === NO_FEE) s.showEdit = true; // the fee box opens right away
    } finally {
      s.busy = false;
      requestRender();
    }
  });

  onPanelClick("#rcptDownloadPngBtn", async () => {
    if (!s.form || s.busy) return;
    try {
      await ensureReceiptLogosLoaded();
      const model = await issueReceipt(convId, s.form);
      const url = receiptToDataUrl(model);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${model.soBienLai}.png`;
      a.click();
      s.msg = `Đã tải ${model.soBienLai}.png`;
      s.err = "";
      onIssued?.(model);
    } catch (err) {
      s.err = err?.message || "Chưa tải được ảnh PNG.";
      if (s.err === NO_FEE) s.showEdit = true;
    }
    requestRender();
  });

  // The tab opens inside the click (no popup block), then gets the receipt once the number is issued.
  const openPrintView = async () => {
    if (!s.form) return;
    const win = window.open("", "_blank");
    if (!win) {
      s.err = "Trình duyệt chặn mở tab mới — hãy bấm Tải PNG hoặc Chép ảnh.";
      return requestRender();
    }
    try {
      const model = await issueReceipt(convId, s.form);
      win.document.open();
      win.document.write(buildReceiptHtml(model));
      win.document.close();
      onIssued?.(model);
    } catch (err) {
      win.close();
      s.err = err?.message || "Chưa mở được bản in.";
      if (s.err === NO_FEE) s.showEdit = true;
      requestRender();
    }
  };
  onPanelClick("#rcptPrintPdfBtn", openPrintView);
  onPanelClick("#rcptPreviewImg", openPrintView);

  onPanelClick("#rcptCfgSaveBtn", async () => {
    if (!s.cfgDraft || s.busy) return;
    s.busy = true;
    s.msg = "";
    s.err = "";
    requestRender();
    const res = await postReceipt("luu-cau-hinh", { ...s.cfgDraft.org, chinhSach: s.cfgDraft.policy });
    s.busy = false;
    if (res.loi) s.err = res.loi;
    else {
      sharedConfig = res.cauHinh || sharedConfig;
      s.cfgDraft = null;
      s.msg = "Đã lưu mẫu chính sách mới.";
      s.tab = "gen";
    }
    requestRender();
  });
}
