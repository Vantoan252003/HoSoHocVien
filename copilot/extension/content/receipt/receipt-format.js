// Pure helpers for Kim Lân Music official receipt (no DOM, unit-tested in Node):
// Vietnamese currency-to-words, formal date formatting, totals calculation, and print/PDF HTML layout.

import { escapeHtml } from "../shared/dom.js";
import {
  BRAND_GOLD,
  BRAND_GOLD_DARK,
  KIM_LAN_LOGO_GOLD_DATA_URL,
  KIM_LAN_LYRE_GOLD_DATA_URL,
} from "./receipt-logo.js";

// 17/12 thầy: chính sách và thông tin đơn vị do Quản lý (sau này Giám đốc) quy định, máy chủ trả về (/api/bien-lai/cau-hinh).
// Mã KHÔNG giữ chữ nào: chưa đọc được cấu hình thì ô trống, mọi mục chính sách tắt, biên lai không in chữ tạm.
export const DEFAULT_RECEIPT_CONFIG = {
  donVi: "",
  diaChi: "",
  dienThoai: "",
  email: "",
  mst: "",
  nganHangMacDinh: "",
  nguoiThuMacDinh: "",
  tenKhoaMacDinh: "",
  tieuDeChinhSach: "",
  dauXacNhan: "",
  chanTrang: "",
  chinhSach: {},
};

// Mục chính sách đang bật, có chữ, áp đúng loại gói (theo cờ bảo lưu của gói, không theo tên gói). Không gồm hoanTien.
export function activePolicies(cfg, allowRes) {
  return Object.entries(cfg?.chinhSach || {})
    .filter(([id, m]) => id !== "hoanTien" && m?.bat && String(m.chu || "").trim())
    .filter(([, m]) => m.ap === "tatCa" || m.ap === (allowRes ? "coBaoLuu" : "khongBaoLuu"))
    .map(([, m]) => String(m.chu).trim());
}

export function refundPolicyOf(cfg) {
  const m = cfg?.chinhSach?.hoanTien;
  return m?.bat ? String(m.chu || "").trim() : "";
}

const courseName = (cfg, typed) => {
  const base = String(cfg.tenKhoaMacDinh || "").trim();
  const t = String(typed || "").trim();
  if (!t) return base;
  return base && !t.includes(base) ? `${base} · ${t}` : t;
};

const DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
const UNITS = ["", "nghìn", "triệu", "tỷ"];
const WEEKDAYS = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

function readTriple(n, showZeroHundred) {
  const tram = Math.floor(n / 100);
  const chuc = Math.floor((n % 100) / 10);
  const dv = n % 10;
  const out = [];
  if (tram > 0 || showZeroHundred) out.push(`${DIGITS[tram]} trăm`);
  if (chuc > 1) {
    out.push(`${DIGITS[chuc]} mươi`);
    if (dv === 1) out.push("mốt");
    else if (dv === 4) out.push("tư");
    else if (dv === 5) out.push("lăm");
    else if (dv > 0) out.push(DIGITS[dv]);
  } else if (chuc === 1) {
    out.push("mười");
    if (dv === 5) out.push("lăm");
    else if (dv > 0) out.push(DIGITS[dv]);
  } else if (dv > 0) {
    if (tram > 0 || showZeroHundred) out.push("linh");
    out.push(DIGITS[dv]);
  }
  return out.join(" ");
}

export function numberToVietnameseWords(amount) {
  const n = Math.round(Math.max(0, Number(amount) || 0));
  if (n === 0) return "Không đồng";
  const groups = [];
  let rem = n;
  while (rem > 0) {
    groups.push(rem % 1000);
    rem = Math.floor(rem / 1000);
  }
  const parts = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const val = groups[i];
    if (!val) continue;
    const text = readTriple(val, i < groups.length - 1);
    const unit = UNITS[i % 4] + (i >= 4 ? " tỷ".repeat(Math.floor(i / 4)) : "");
    parts.push(unit ? `${text} ${unit}` : text);
  }
  const joined = parts.join(" ").replace(/\s+/g, " ").trim();
  const cap = joined.charAt(0).toUpperCase() + joined.slice(1);
  return `${cap} đồng chẵn`;
}

// 17/12 BÍ THƯ: tiền theo chuẩn chung 2.800.000đ (dấu chấm, không dấu cách), không tuỳ ICU của máy.
export function formatVnd(amount) {
  const n = Math.max(0, Math.round(Number(amount) || 0));
  return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}đ`;
}

export function formatReceiptDateVN(isoDate) {
  const m = String(isoDate || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const wd = WEEKDAYS[d.getUTCDay()];
  return `${wd}, ngày ${Number(m[3])} tháng ${Number(m[2])} năm ${m[1]}`;
}

export function buildReceiptNumber(code, isoDate) {
  const cleanCode = String(code || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  const m = String(isoDate || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const stamp = m ? `${m[3]}${m[2]}${m[1].slice(2)}` : "";
  return ["BL", cleanCode || "KL", stamp].filter(Boolean).join("-");
}

export function parseVndAmount(raw) {
  const digits = String(raw ?? "").replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

export function buildReceiptModel(input = {}, config = DEFAULT_RECEIPT_CONFIG) {
  const cfg = { ...DEFAULT_RECEIPT_CONFIG, ...(config || {}) };
  const khoaHoc = courseName(cfg, input.khoaHoc);
  const dateIso = input.ngay || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const fee = parseVndAmount(input.hocPhi);
  const discountPct = Math.min(100, Math.max(0, Number(input.chietKhau) || 0));
  const feeNet = Math.round(fee * (1 - discountPct / 100));
  const bookFee = parseVndAmount(input.tienSach);
  const bookName = String(input.sach || "").trim();

  const items = [];
  if (fee > 0 || !bookFee) {
    items.push({
      ten: khoaHoc || "Học phí khoá học",
      donVi: String(input.donViTinh || "1 Khoá").trim() || "1 Khoá",
      thanhTien: fee,
      chietKhau: discountPct,
      tong: feeNet,
    });
  }
  if (bookFee > 0 || (bookName && bookName !== "Không")) {
    items.push({
      ten: bookName ? `Giáo trình / Sách: ${bookName}` : "Giáo trình / Sách học",
      donVi: "1 Bộ",
      thanhTien: bookFee,
      chietKhau: 0,
      tong: bookFee,
    });
  }
  const grandTotal = items.reduce((sum, item) => sum + item.tong, 0);
  const allowRes = input.choPhepBaoLuu !== false;
  const policies = activePolicies(cfg, allowRes);
  const refundPolicy = refundPolicyOf(cfg);

  return {
    // 17/12: số thật do máy chủ cấp lúc xuất (…-01, -02); chưa cấp thì xem trước ghi "…" ở cuối.
    soBienLai: String(input.soBienLai || "").trim() || `${buildReceiptNumber(input.ma, dateIso)}-…`,
    ngayIso: dateIso,
    ngayChu: formatReceiptDateVN(dateIso),
    tenKhach: String(input.tenKhach || "").trim() || "Học viên",
    ma: String(input.ma || "").trim(),
    khoaHoc,
    thoiHan: String(input.thoiHan || "").trim(),
    lienHe: String(input.lienHe || "").trim(),
    hinhThuc: String(input.hinhThuc || "Chuyển khoản").trim(),
    nganHang: String(input.nganHang || cfg.nganHangMacDinh).trim(),
    nguoiThu: String(input.nguoiThu || cfg.nguoiThuMacDinh).trim(),
    items,
    grandTotal,
    grandTotalText: formatVnd(grandTotal),
    grandTotalWords: numberToVietnameseWords(grandTotal),
    allowRes,
    policies,
    refundPolicy,
    hasPolicyBox: Boolean(policies.length || refundPolicy),
    missingPolicy: !policies.length && !refundPolicy, // Sales sees one short line; nothing temporary is printed
    missingOrg: !String(cfg.donVi || "").trim(),
    config: cfg,
  };
}

// Logo chính thức từ "LOGO KIM LÂN MUSIC/LOGOKIMLAN2-01.png" (giữ export cũ để tương thích ngược).
export const KIM_LAN_LYRE_SVG = `<img src="${KIM_LAN_LOGO_GOLD_DATA_URL}" alt="Kim Lân Music" style="display:block;height:86px;width:auto">`;

export function buildReceiptHtml(model) {
  const cfg = model.config;
  const rowsHtml = model.items
    .map(
      (item, idx) => `<tr>
      <td class="c">${idx + 1}</td>
      <td>${escapeHtml(item.ten)}</td>
      <td class="c">${escapeHtml(item.donVi)}</td>
      <td class="r">${escapeHtml(formatVnd(item.thanhTien))}</td>
      <td class="c">${item.chietKhau ? `${item.chietKhau}%` : "—"}</td>
      <td class="r b">${escapeHtml(formatVnd(item.tong))}</td>
    </tr>`,
    )
    .join("");
  const policyHtml = model.policies
    .map((line, idx) => `<li><b>${idx + 1}.</b> ${escapeHtml(line)}</li>`)
    .join("");
  const line = (value, html) => (String(value || "").trim() ? html : "");
  const phoneTax = [
    line(cfg.dienThoai, `Điện thoại: <b>${escapeHtml(cfg.dienThoai)}</b>`),
    line(cfg.mst, `Mã số thuế: <b>${escapeHtml(cfg.mst)}</b>`),
  ].filter(Boolean).join(" · ");
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<title>Biên lai thu tiền — ${escapeHtml(model.soBienLai)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; background: #eef1f5; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #162234; }
  .sheet { max-width: 800px; margin: 0 auto; background: #fff; border: 1.8px solid #d8c59f; box-shadow: 0 12px 38px rgba(22,34,52,0.12); padding: 36px 42px 34px; position: relative; overflow: hidden; }
  .sheet::before { content: ""; position: absolute; inset: 8px; border: 1px solid #efe6d4; pointer-events: none; }
  .ribbon { position: absolute; left: 9px; right: 9px; top: 9px; height: 7px; background: #162234; border-bottom: 2.5px solid ${BRAND_GOLD}; }
  .wm { position: absolute; left: 50%; top: 315px; transform: translateX(-50%); width: 195px; opacity: 0.055; pointer-events: none; }
  .top { display: flex; align-items: center; gap: 22px; padding: 8px 0 18px; border-bottom: 1.6px solid ${BRAND_GOLD}; position: relative; }
  .logo-wrap { flex: none; padding-right: 20px; border-right: 1.2px solid #dfc99f; }
  .logo-wrap img { display: block; width: 158px; height: auto; }
  .org h1 { margin: 0 0 6px; font-size: 15px; letter-spacing: 0.6px; color: #162234; }
  .org p { margin: 2.5px 0; font-size: 12px; color: #475569; line-height: 1.45; }
  .org p.mst { color: #162234; font-weight: 600; }
  .title { text-align: center; padding: 22px 0 18px; position: relative; }
  .title h2 { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: 27px; letter-spacing: 2px; color: #162234; }
  .title .sub { margin-top: 4px; font-size: 10.5px; font-weight: 700; letter-spacing: 3px; color: ${BRAND_GOLD_DARK}; text-transform: uppercase; }
  .title .meta { margin-top: 8px; font-size: 12.5px; color: #5a6577; }
  .title .no { display: inline-block; margin-top: 8px; padding: 3px 13px; border-radius: 999px; background: #faf7f0; border: 1px solid ${BRAND_GOLD}; color: ${BRAND_GOLD_DARK}; font-size: 11.5px; font-weight: 700; letter-spacing: 0.4px; }
  .info { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; padding: 14px 18px; background: rgba(250,251,253,0.92); border: 1px solid #e2e7ee; border-left: 3.5px solid ${BRAND_GOLD}; border-radius: 8px; margin-bottom: 18px; font-size: 13px; position: relative; }
  .info .k { color: #64748b; font-size: 10.8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.45px; }
  .info .v { font-weight: 700; color: #162234; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; position: relative; }
  th { background: #162234; color: #fff; font-weight: 600; padding: 10px 10px; text-align: left; font-size: 11.5px; letter-spacing: 0.35px; }
  td { padding: 10px 10px; border-bottom: 1px solid #e2e7ee; vertical-align: top; }
  tbody tr:nth-child(even) { background: rgba(250,247,240,0.55); }
  .c { text-align: center; } .r { text-align: right; white-space: nowrap; } .b { font-weight: 700; }
  .total-box { margin-top: 14px; display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 13px 18px; background: #faf7f0; border: 1.2px solid ${BRAND_GOLD}; border-radius: 8px; position: relative; }
  .total-words { font-size: 12px; color: #5a6577; }
  .total-words .lbl { font-size: 10.8px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 3px; }
  .total-words b { color: #162234; font-size: 13.5px; font-style: italic; }
  .total-num { text-align: right; flex: none; }
  .total-num .lbl { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: ${BRAND_GOLD_DARK}; font-weight: 700; }
  .total-num .val { font-size: 22px; font-weight: 800; color: #162234; margin-top: 2px; }
  .pay-line { margin-top: 10px; font-size: 12.5px; color: #475569; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; position: relative; }
  .policy { margin-top: 20px; padding: 14px 18px; background: #faf7f0; border: 1px solid #eae0cc; border-left: 4px solid ${BRAND_GOLD}; border-radius: 0 8px 8px 0; position: relative; }
  .policy h3 { margin: 0 0 8px; font-size: 12px; letter-spacing: 0.6px; color: ${BRAND_GOLD_DARK}; text-transform: uppercase; }
  .policy ul { margin: 0; padding: 0; list-style: none; font-size: 12px; line-height: 1.58; color: #334155; }
  .policy li { margin-bottom: 5px; }
  .refund { margin-top: 10px; padding: 9px 12px; background: #fdf3f4; border: 1.2px solid #e8bcc2; border-radius: 6px; color: #8e2430; font-size: 12px; font-weight: 700; line-height: 1.5; }
  .sign { margin-top: 26px; display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; padding: 0 14px; position: relative; }
  .sign-col { text-align: center; min-width: 210px; }
  .sign-col .h { font-size: 12.5px; font-weight: 700; color: #162234; letter-spacing: 0.4px; }
  .sign-col .sub { font-size: 11px; color: #64748b; margin-top: 2px; font-style: italic; }
  .stamp { display: inline-block; margin: 12px 0 8px; padding: 7px 15px; border: 2px solid #8e2430; outline: 1px solid #8e2430; outline-offset: -5px; border-radius: 6px; background: rgba(142,36,48,0.04); color: #8e2430; font-size: 11px; font-weight: 800; letter-spacing: 0.9px; text-transform: uppercase; transform: rotate(-2.5deg); }
  .sign-name { font-size: 13px; font-weight: 700; color: #162234; margin-top: 8px; }
  .foot-note { margin-top: 22px; text-align: center; font-size: 11px; color: #8a94a6; position: relative; }
  @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; max-width: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="ribbon"></div>
    <img class="wm" src="${KIM_LAN_LYRE_GOLD_DATA_URL}" alt="" aria-hidden="true">
    <div class="top">
      <div class="logo-wrap"><img src="${KIM_LAN_LOGO_GOLD_DATA_URL}" alt="Kim Lân Music"></div>
      <div class="org">
        ${line(cfg.donVi, `<h1>${escapeHtml(cfg.donVi)}</h1>`)}
        ${line(cfg.diaChi, `<p>Địa chỉ: ${escapeHtml(cfg.diaChi)}</p>`)}
        ${phoneTax ? `<p>${phoneTax}</p>` : ""}
        ${line(cfg.email, `<p>Email: ${escapeHtml(cfg.email)}</p>`)}
      </div>
    </div>
    <div class="title">
      <h2>BIÊN LAI THU TIỀN</h2>
      <div class="sub">Official Payment Receipt</div>
      <div class="meta">${escapeHtml(model.ngayChu)}</div>
      <div class="no">SỐ: ${escapeHtml(model.soBienLai)}</div>
    </div>
    <div class="info">
      <div><div class="k">Họ và tên học viên</div><div class="v">${escapeHtml(model.tenKhach)}</div></div>
      <div><div class="k">Mã học viên / Khoá</div><div class="v">${escapeHtml(model.ma || "Đang cấp mã")}</div></div>
      <div><div class="k">Bộ môn – Khoá học</div><div class="v">${escapeHtml(model.khoaHoc || "—")}</div></div>
      <div><div class="k">Thời hạn khoá học</div><div class="v">${escapeHtml(model.thoiHan || "Theo quy định gói")}</div></div>
      ${model.lienHe ? `<div style="grid-column:1 / -1"><div class="k">Thông tin liên hệ / Email nhận tài liệu</div><div class="v">${escapeHtml(model.lienHe)}</div></div>` : ""}
    </div>
    <table>
      <thead>
        <tr>
          <th class="c" style="width:42px">STT</th>
          <th>NỘI DUNG THU</th>
          <th class="c" style="width:86px">ĐVT</th>
          <th class="r" style="width:116px">THÀNH TIỀN</th>
          <th class="c" style="width:74px">CK (%)</th>
          <th class="r" style="width:124px">TỔNG CỘNG</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="total-box">
      <div class="total-words"><div class="lbl">Số tiền bằng chữ</div><b>${escapeHtml(model.grandTotalWords)}</b></div>
      <div class="total-num"><div class="lbl">Tổng thanh toán</div><div class="val">${escapeHtml(model.grandTotalText)}</div></div>
    </div>
    <div class="pay-line">
      <span>Hình thức thanh toán: <b>${escapeHtml(model.hinhThuc)}</b></span>
      <span>Tài khoản nhận: <b>${escapeHtml(model.nganHang)}</b></span>
    </div>
    ${
      model.hasPolicyBox
        ? `<div class="policy">
      ${line(cfg.tieuDeChinhSach, `<h3>${escapeHtml(cfg.tieuDeChinhSach)}</h3>`)}
      ${policyHtml ? `<ul>${policyHtml}</ul>` : ""}
      ${line(model.refundPolicy, `<div class="refund">LƯU Ý QUAN TRỌNG: ${escapeHtml(model.refundPolicy)}</div>`)}
    </div>`
        : ""
    }
    <div class="sign">
      <div class="sign-col">
        <div class="h">NGƯỜI NỘP TIỀN</div>
        <div class="sub">(Xác nhận qua chuyển khoản / tin nhắn)</div>
        <div style="height:44px"></div>
        <div class="sign-name">${escapeHtml(model.tenKhach)}</div>
      </div>
      <div class="sign-col">
        <div class="h">ĐẠI DIỆN ĐƠN VỊ THU</div>
        <div class="sub">(Đã xác nhận thu đủ học phí)</div>
        ${line(cfg.dauXacNhan, `<div><span class="stamp">${escapeHtml(cfg.dauXacNhan)}</span></div>`)}
        <div class="sign-name">${escapeHtml(model.nguoiThu)}</div>
      </div>
    </div>
    ${line(cfg.chanTrang, `<div class="foot-note">${escapeHtml(cfg.chanTrang)}</div>`)}
  </div>
</body>
</html>`;
}
