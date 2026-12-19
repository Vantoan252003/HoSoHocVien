// 19/12/2026 thầy + BÍ THƯ: MÁY NHỚ HẠN TRẢ NỐT. Thẻ "Trả nốt" ở tab Chờ của Sales (Page nhỏ, Zalo, Page lớn).
// Máy chủ (server/tra-not.mjs) chọn thẻ: trước hạn 3 ngày (Quản lý cài), đúng hạn, quá hạn; Sales thấy khoản mình chốt, Quản lý thấy tất cả.
// Máy KHÔNG nhắn khách: thẻ chỉ nhắc người. Mọi nút đều ghi sổ ai bấm, lúc nào.
//   Đã trả đủ: Sales xác nhận (máy đã tự xác nhận khi tiền về đúng số còn lại kèm SĐT của phiếu; chỉ khớp số tiền thì gợi ý giao dịch).
//   Đổi hạn: khách hẹn ngày khác.  Bỏ cọc (chỉ diện Cọc): phải ghi lý do.
//   Tạm dừng khoá / Mở lại (chỉ Quản lý, diện Trả một phần quá hạn): thầy "khách ko trả nốt thì khoá bị suspend ngay tại khúc đó".
//   Thầy 19/12: "trả nốt đủ, ko trừ tiền. Và 14 ngày đó coi là gap, ko ai nợ ai cái gì" ⇒ ngày tạm dừng là khoảng trống, mở lại thì
//   hạn kết thúc lùi đúng số ngày đó; không gọi là cộng bù hay bảo lưu. Trả đủ lúc đang tạm dừng ⇒ thẻ chỉ còn nút Mở lại cho Quản lý.
import { callCopilotApi } from "../shared/api.js";
import { appState, isManager, onPanelClick, queryPanel, requestRender } from "../shared/app-state.js";
import { escapeHtml } from "../shared/dom.js";
import { bindDateField, readDateField, renderDateField } from "../shared/date-field.js";
import { formatMoney, getSalesState, readSession, updateHeldSlip } from "./handover-flow.js";

const REFRESH_MS = 60e3;
const SLOW_MS = 1500; // hỏi lâu hơn chừng này mới hiện "đang tải" (web nhanh thì không nhấp nháy)
export const debts = { data: null, at: 0, asking: false, busy: false, msg: "", open: null, user: null, ask: 0 }; // open = { id, kind, lyDo, han, err }

/** Uỷ ban lượt 36 VƯỚNG 1: đổi người (đăng xuất / đăng nhập người khác) ⇒ bỏ ngay danh sách, câu báo, bước đang mở của người trước. */
export function resetDebts() {
  // asking = false: lần hỏi của người trước còn đang đi thì bỏ (ask tăng ⇒ câu trả lời của nó bị bỏ), người mới hỏi ngay
  Object.assign(debts, { data: null, at: 0, asking: false, busy: false, msg: "", open: null, user: appState.user?.id || null, ask: debts.ask + 1 });
}
const sameUser = () => debts.user === (appState.user?.id || null);

export async function loadDebts(force = false) {
  if (!sameUser()) resetDebts();
  if ((debts.asking && !force) || (!force && Date.now() - debts.at < REFRESH_MS)) return;
  debts.asking = true;
  debts.askAt = Date.now();
  setTimeout(() => debts.asking && requestRender(), SLOW_MS + 100); // hỏi lâu ⇒ vẽ lại để hiện "đang tải"
  const ticket = ++debts.ask, user = debts.user;
  try {
    const response = await callCopilotApi("/api/tao-ho-so/tra-not", "POST", { phien: await readSession() });
    // câu trả lời về muộn của người trước (hoặc của lần hỏi cũ hơn) thì bỏ
    if (ticket === debts.ask && user === (appState.user?.id || null) && response && !response.loi) debts.data = response;
  } catch {}
  if (ticket !== debts.ask) return;
  debts.asking = false;
  debts.at = Date.now();
  requestRender();
}

// dd/mm; another year ⇒ dd/mm/yyyy (writing rule 15/12)
const ddmm = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}${iso.slice(0, 4) !== todayIso().slice(0, 4) ? "/" + iso.slice(0, 4) : ""}` : "");
const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const btn = (attrs, label, extra = "") => `<button type="button" ${attrs} style="width:auto;min-height:26px;padding:0 10px;font-size:12px${extra}">${label}</button>`;

function renderOpenStep(row) {
  const open = debts.open;
  if (open?.id !== row.id) return "";
  // Uỷ ban 20/12 ĐẸP 2: web Hồ sơ có thể chậm tới 20 giây ⇒ nói đang gửi, không còn nút để bấm lần nữa
  if (debts.busy) return `<div class="muted" style="margin:4px 0 6px">Đang gửi…</div>`;
  const back = btn('data-debt-back="1"', "Quay lại");
  const err = open.err ? `<div class="error-text">${escapeHtml(open.err)}</div>` : "";
  if (open.kind === "tra-du") {
    const hint = open.gd ? ` (giao dịch ${ddmm(open.gd.ngay)} ${escapeHtml(open.gd.gio)})` : "";
    return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 6px">${btn('data-debt-go="1"', `Xác nhận đã trả đủ${hint}`, ";font-weight:600")}${back}</div>${err}`;
  }
  if (open.kind === "doi-han") {
    return `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0 6px">${renderDateField({ id: "debtDueInput", value: open.han || "", min: todayIso() })}${btn('data-debt-go="1"', "Lưu hạn")}${back}</div>${err}`;
  }
  if (open.kind === "bo-coc") {
    return `<div style="margin:4px 0 6px"><input id="debtReasonInput" placeholder="lý do bỏ cọc" value="${escapeHtml(open.lyDo || "")}"${open.err ? ' class="is-missing"' : ""}>
      <div style="display:flex;gap:6px;margin-top:4px">${btn('data-debt-go="1"', "Xác nhận bỏ cọc")}${back}</div></div>${err}`;
  }
  const label = open.kind === "tam-dung" ? "Xác nhận tạm dừng khoá" : "Xác nhận mở lại";
  return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 6px">${btn('data-debt-go="1"', label, ";font-weight:600")}${back}</div>${err}`;
}

function renderRow(row, line) {
  const manager = isManager();
  const late = row.conNgay < 0 && row.muc !== "cho-mo-lai";
  const who = manager && row.nguoi?.ten ? ` · ${escapeHtml(row.nguoi.ten)}` : "";
  const code = row.maHoSo ? ` · ${escapeHtml(row.maHoSo)}` : "";
  const money = (row.goiY || [])
    .map((g) => `<div class="muted">Có tiền về ${ddmm(g.ngay)} ${escapeHtml(g.gio)} đúng ${formatMoney(g.tien)} · ${btn(`data-debt-act="tra-du" data-debt-id="${escapeHtml(row.id)}" data-debt-gd="${escapeHtml(JSON.stringify(g))}"`, "Của khách này")}</div>`)
    .join("");
  const actions = row.muc === "cho-mo-lai" ? (manager ? btn(`data-debt-act="mo-lai" data-debt-id="${escapeHtml(row.id)}"`, "Mở lại", ";font-weight:600") : "") : [
    btn(`data-debt-act="tra-du" data-debt-id="${escapeHtml(row.id)}"`, "Đã trả đủ"),
    btn(`data-debt-act="doi-han" data-debt-id="${escapeHtml(row.id)}"`, "Đổi hạn"),
    row.dien === "coc" ? btn(`data-debt-act="bo-coc" data-debt-id="${escapeHtml(row.id)}"`, "Bỏ cọc") : "",
    manager && row.deXuat === "tam-dung" ? btn(`data-debt-act="tam-dung" data-debt-id="${escapeHtml(row.id)}"`, "Tạm dừng khoá", ";color:#a32d2d") : "",
    manager && row.tamDung ? btn(`data-debt-act="mo-lai" data-debt-id="${escapeHtml(row.id)}"`, "Mở lại") : "",
  ].filter(Boolean).join("");
  const paused = row.tamDung && row.muc !== "cho-mo-lai"
    ? `<div class="error-text">${row.tamDung.tu ? `Đã tạm dừng khoá từ ${ddmm(row.tamDung.tu)}` : "Tạm dừng trên web"}${row.tamDung.nguoi ? ` · ${escapeHtml(row.tamDung.nguoi)}` : ""}</div>` : "";
  return `<div class="cl-row" style="display:block">
    <div><b>${escapeHtml(row.ten || "")}</b> <span class="muted">${escapeHtml(row.nguon || "")}${code}${who}</span></div>
    <div class="${late ? "error-text" : "muted"}">${escapeHtml(line || "")}</div>${paused}${money}
    ${debts.open?.id === row.id ? renderOpenStep(row) : `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 6px">${debts.busy ? "" : actions}</div>`}
  </div>`;
}

/** Khối "Trả nốt" đặt trên đầu tab Chờ. Không có khoản tới hạn ⇒ không vẽ gì. */
export function renderDebtCards() {
  if (!sameUser()) resetDebts(); // vẽ lần đầu sau khi đổi người: không còn gì của người trước
  loadDebts();
  const rows = debts.data?.viec || [];
  const slow = debts.asking && Date.now() - (debts.askAt || 0) > SLOW_MS;
  // BÍ THƯ 20/12: web lỗi / tắt ⇒ danh sách theo lần so trước, kèm một dòng báo
  const webLoi = debts.data?.webLoi ? `<p class="muted">${escapeHtml(debts.data.webLoi)}</p>` : "";
  if (!rows.length && !debts.msg) return slow ? `<div class="cl" style="padding:0 12px"><p class="muted">Đang tải Trả nốt…</p></div>` : "";
  const note = (debts.msg ? `<p class="cl-note">${escapeHtml(debts.msg)}</p>` : "") + webLoi;
  return `<div class="cl" style="padding:0 12px">${note}${rows.length ? `<div class="cl-head" style="display:flex;justify-content:space-between;align-items:center">Trả nốt · ${rows.length}${slow ? ` <span class="muted" style="font-weight:400">· đang tải…</span>` : ""}<button type="button" class="icon-btn" data-debt-reload="1" title="Tải lại" aria-label="Tải lại">↻</button></div>` : ""}${rows.map((row) => renderRow(row, debts.data.the?.[row.id])).join("")}</div>`;
}

async function send(row, open) {
  debts.busy = true;
  requestRender();
  const response = await callCopilotApi("/api/tao-ho-so/tra-not-xac-nhan", "POST", {
    id: row.id, hanhDong: open.kind, lyDo: open.lyDo || "", han: open.han || "", gd: open.gd || null, phien: await readSession(),
  }).catch(() => null);
  debts.busy = false;
  if (!response || response.loi) {
    const loi = response?.loi || "Chưa lưu được, thử lại.";
    // Uỷ ban 20/12: bước xác nhận đã đóng trong lúc chờ (bấm ↻) ⇒ câu lỗi lên đầu khối, không mất
    if (debts.open === open) open.err = loi;
    else debts.msg = `${row.ten || "Khoản này"}: ${loi}`;
    return requestRender();
  }
  debts.open = null;
  // Uỷ ban lượt 36 ĐẸP: the slip of that conversation shows the new due date / payment without pressing ↻ —
  // read it again, unless Sales is editing it right now (typing is never lost)
  const slipState = row.conv ? getSalesState(row.conv) : null;
  if (slipState?.slip && slipState.slipForm?.buoc !== "sua") Object.assign(slipState, { slip: null, slipForm: null });
  updateHeldSlip(row.id, (goc) => {
    if (open.kind === "tra-du" || open.kind === "bo-coc") goc.choTraDu = ""; // paid / dropped ⇒ Tạo hồ sơ no longer held back
    if (open.kind === "doi-han" && open.han) {
      goc.phieu = { ...(goc.phieu || {}), hanTraNot: open.han };
      if (goc.choTraDu) goc.choTraDu = goc.choTraDu.replace(/\(hạn [\d/]+\)/, `(hạn ${ddmm(open.han)})`);
    }
  });
  const name = row.ten || "khách";
  const gap = response.dong?.soNgay != null ? response.dong : null;
  debts.msg = {
    "tra-du": `Đã ghi ${name} trả đủ.`,
    "doi-han": `Đã đổi hạn trả nốt của ${name} sang ${ddmm(open.han)}.`,
    "bo-coc": `Đã ghi ${name} bỏ cọc.`,
    "tam-dung": `Đã tạm dừng khoá ${row.maHoSo || ""} từ ${ddmm(response.dong?.tu || "")}. Học viên tạm không xem được video.`,
    "mo-lai": `Đã ghi mở lại khoá ${row.maHoSo || ""}.${gap?.soNgay === 0 ? " Mở lại trong ngày tạm dừng: hạn kết thúc không đổi." : gap ? ` Tạm dừng ${ddmm(gap.tu)}–${ddmm(gap.den)} (${gap.soNgay} ngày): hạn kết thúc lùi ${gap.soNgay} ngày${gap.hetMoi ? `, hết hạn mới ${ddmm(gap.hetMoi)}` : ""}, không tính bảo lưu.` : ""}`,
  }[open.kind];
  await loadDebts(true);
}

export function bindDebtCards() {
  const rowOf = (id) => (debts.data?.viec || []).find((row) => row.id === id);
  onPanelClick("[data-debt-act]", (button) => {
    const row = rowOf(button.dataset.debtId);
    if (!row) return;
    let gd = null;
    try { gd = button.dataset.debtGd ? JSON.parse(button.dataset.debtGd) : null; } catch {}
    debts.msg = "";
    debts.open = { id: row.id, kind: button.dataset.debtAct, lyDo: "", han: button.dataset.debtAct === "doi-han" ? row.han : "", gd, err: "" };
    requestRender();
    queryPanel(debts.open.kind === "bo-coc" ? "#debtReasonInput" : "#debtDueInput")?.focus();
  });
  onPanelClick("[data-debt-reload]", () => {
    debts.msg = "";
    debts.open = null;
    loadDebts(true);
  });
  onPanelClick("[data-debt-back]", () => {
    debts.open = null;
    requestRender();
  });
  const reason = queryPanel("#debtReasonInput");
  if (reason) reason.oninput = () => debts.open && (debts.open.lyDo = reason.value);
  const due = queryPanel("#debtDueInput");
  if (due) bindDateField("debtDueInput", (iso) => debts.open && (debts.open.han = iso));
  onPanelClick("[data-debt-go]", () => {
    const open = debts.open, row = open && rowOf(open.id);
    if (!row || debts.busy) return;
    if (reason) open.lyDo = reason.value;
    if (due) open.han = readDateField("debtDueInput");
    if (open.kind === "bo-coc" && !open.lyDo.trim()) {
      open.err = "Ghi lý do bỏ cọc.";
      return requestRender();
    }
    send(row, open);
  });
}
