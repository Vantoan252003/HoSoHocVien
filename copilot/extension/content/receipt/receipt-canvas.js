// High-DPI (2x Retina) direct Canvas 2D renderer for Kim Lân Music official receipts.
// Uses the official Kim Lân Music gold logo (data URL from receipt-logo.js) so Canvas never taints on Pancake
// and Clipboard PNG copy / download match the formal A4 PDF layout 1:1.

import { formatVnd } from "./receipt-format.js";
import {
  BRAND_GOLD,
  BRAND_GOLD_DARK,
  KIM_LAN_LOGO_GOLD_DATA_URL,
  KIM_LAN_LOGO_SIZE,
  KIM_LAN_LYRE_GOLD_DATA_URL,
  KIM_LAN_LYRE_SIZE,
} from "./receipt-logo.js";

const SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
const NAVY = "#162234";
const GOLD = BRAND_GOLD; // #C3A169 (màu vàng đồng gốc trong LOGOKIMLAN2-01.png)
const GOLD_DARK = BRAND_GOLD_DARK; // #8F6A2E
const GOLD_SOFT = "#DFC99F";
const GOLD_BG = "#FAF7F0";
const MUTED = "#5A6577";
const BORDER = "#E2E7EE";
const WINE = "#8E2430";

let logoImg = null;
let lyreImg = null;
let logosPromise = null;

function loadImage(src) {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function ensureReceiptLogosLoaded() {
  if (logoImg && lyreImg) return Promise.resolve(true);
  if (!logosPromise) {
    logosPromise = Promise.all([
      loadImage(KIM_LAN_LOGO_GOLD_DATA_URL),
      loadImage(KIM_LAN_LYRE_GOLD_DATA_URL),
    ]).then(([full, lyre]) => {
      logoImg = full;
      lyreImg = lyre;
      return Boolean(full);
    });
  }
  return logosPromise;
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const lines = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${line} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) line = test;
    else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCornerOrnaments(ctx, x, y, w, h, len = 18) {
  ctx.save();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.2;
  const corners = [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * len);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * len, cy);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawReceiptCanvas(model, canvas = document.createElement("canvas")) {
  const W = 920;
  const PAD = 56;
  const INNER = W - PAD * 2;
  const DPR = 2;

  // Pass 1: measure dynamic height so every policy line and item wraps cleanly
  const measureCtx = canvas.getContext("2d");
  measureCtx.font = `14px ${SANS}`;
  const policyWrapped = model.policies.map((line, i) => wrapText(measureCtx, `${i + 1}. ${line}`, INNER - 44));
  const policyLinesCount = policyWrapped.reduce((s, arr) => s + arr.length, 0);
  measureCtx.font = `700 13.8px ${SANS}`;
  const refundWrapped = model.refundPolicy ? wrapText(measureCtx, `LƯU Ý QUAN TRỌNG: ${model.refundPolicy}`, INNER - 64) : [];
  measureCtx.font = `14.5px ${SANS}`;
  const itemWrapped = model.items.map((it) => wrapText(measureCtx, it.ten, 325));
  const tableBodyH = itemWrapped.reduce((sum, lines) => sum + Math.max(46, lines.length * 21 + 20), 0);
  const infoH = model.lienHe ? 168 : 118;
  // 17/12: no policy turned on by the manager ⇒ no policy box at all (nothing temporary is printed for the customer)
  const titleH = String(model.config?.tieuDeChinhSach || "").trim() ? 24 : 0;
  const policyH = model.hasPolicyBox
    ? 30 + titleH + policyLinesCount * 21 + model.policies.length * 7 + (refundWrapped.length ? refundWrapped.length * 20 + 22 : 0) + 20
    : 0;
  const H = 64 + 116 + 122 + infoH + 22 + 42 + tableBodyH + 18 + 78 + 34 + 26 + policyH + 168 + 46;

  canvas.width = W * DPR;
  canvas.height = H * DPR;
  const ctx = canvas.getContext("2d");
  ctx.scale(DPR, DPR);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Crisp paper background + double classic conservatory border
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#D8C59F";
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, W - 32, H - 32);
  ctx.strokeStyle = "#EFE6D4";
  ctx.lineWidth = 1;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  drawCornerOrnaments(ctx, 24, 24, W - 48, H - 48, 16);

  // Top formal navy + official gold header ribbon
  ctx.fillStyle = NAVY;
  ctx.fillRect(25, 25, W - 50, 7);
  ctx.fillStyle = GOLD;
  ctx.fillRect(25, 32, W - 50, 2.5);

  const cfg = model.config;
  let y = 54;

  // Letterhead: Official Kim Lân Music gold logo (left) + subtle gold hairline + legal company details (right)
  const logoDrawW = 166;
  const logoDrawH = Math.round((logoDrawW * KIM_LAN_LOGO_SIZE.h) / KIM_LAN_LOGO_SIZE.w);
  if (logoImg) {
    ctx.drawImage(logoImg, PAD, y + 2, logoDrawW, logoDrawH);
  } else if (cfg.donVi) {
    ctx.fillStyle = GOLD_DARK;
    ctx.font = `700 18px ${SERIF}`;
    ctx.fillText(cfg.donVi, PAD, y + 48, logoDrawW);
  }

  const divX = PAD + logoDrawW + 22;
  ctx.strokeStyle = GOLD_SOFT;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(divX, y + 6);
  ctx.lineTo(divX, y + 98);
  ctx.stroke();

  const orgX = divX + 20;
  // 17/12: company details come from the manager's settings; an empty one leaves its line out
  const phoneTax = [cfg.dienThoai && `Điện thoại: ${cfg.dienThoai}`, cfg.mst && `Mã số thuế: ${cfg.mst}`].filter(Boolean).join("  ·  ");
  const orgLines = [
    cfg.donVi && { text: cfg.donVi, font: `700 16px ${SANS}`, color: NAVY },
    cfg.diaChi && { text: `Địa chỉ: ${cfg.diaChi}`, font: `13.2px ${SANS}`, color: "#475569" },
    phoneTax && { text: phoneTax, font: `600 13.2px ${SANS}`, color: NAVY },
    cfg.email && { text: `Email: ${cfg.email}`, font: `13.2px ${SANS}`, color: "#475569" },
  ].filter(Boolean);
  orgLines.forEach((ln, i) => {
    ctx.fillStyle = ln.color;
    ctx.font = ln.font;
    ctx.fillText(ln.text, orgX, y + 22 + (i === 0 ? 0 : 2 + i * 21));
  });

  y += 116;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(W - PAD, y);
  ctx.stroke();

  // Formal Title Block
  y += 42;
  ctx.fillStyle = NAVY;
  ctx.font = `700 30px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.fillText("BIÊN LAI THU TIỀN", W / 2, y);

  y += 19;
  ctx.fillStyle = GOLD_DARK;
  ctx.font = `700 11px ${SANS}`;
  ctx.fillText("O F F I C I A L   P A Y M E N T   R E C E I P T", W / 2, y);

  y += 23;
  ctx.fillStyle = MUTED;
  ctx.font = `14px ${SANS}`;
  ctx.fillText(model.ngayChu, W / 2, y);

  y += 12;
  ctx.font = `700 12.5px ${SANS}`;
  const badgeText = `SỐ: ${model.soBienLai}`;
  const bw = ctx.measureText(badgeText).width + 32;
  roundRect(ctx, W / 2 - bw / 2, y, bw, 26, 13);
  ctx.fillStyle = GOLD_BG;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = GOLD_DARK;
  ctx.fillText(badgeText, W / 2, y + 17.5);
  ctx.textAlign = "left";

  // Subtle official gold Lyre watermark centered behind info/table zone
  const wmY = y + 92;
  if (lyreImg) {
    ctx.save();
    ctx.globalAlpha = 0.055;
    const wmW = 210;
    const wmH = Math.round((wmW * KIM_LAN_LYRE_SIZE.h) / KIM_LAN_LYRE_SIZE.w);
    ctx.drawImage(lyreImg, W / 2 - wmW / 2, wmY, wmW, wmH);
    ctx.restore();
  }

  // Student & Course Information Card
  y += 42;
  roundRect(ctx, PAD, y, INNER, infoH, 8);
  ctx.fillStyle = "rgba(250, 251, 253, 0.92)";
  ctx.fill();
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.fillRect(PAD, y + 10, 3.5, infoH - 20);

  const col2 = PAD + INNER / 2 + 12;
  const drawField = (fx, fy, label, value) => {
    ctx.fillStyle = "#64748B";
    ctx.font = `600 11px ${SANS}`;
    ctx.fillText(label.toUpperCase(), fx, fy);
    ctx.fillStyle = NAVY;
    ctx.font = `700 14.8px ${SANS}`;
    ctx.fillText(String(value || "—").slice(0, 56), fx, fy + 21);
  };
  drawField(PAD + 20, y + 26, "Họ và tên học viên", model.tenKhach);
  drawField(col2, y + 26, "Mã học viên / Khoá", model.ma || "Đang cấp mã");
  drawField(PAD + 20, y + 76, "Bộ môn – Khoá học", model.khoaHoc || "—");
  drawField(col2, y + 76, "Thời hạn khoá học", model.thoiHan || "Theo quy định gói");
  if (model.lienHe) {
    drawField(PAD + 20, y + 126, "Thông tin liên hệ / Email nhận tài liệu", model.lienHe);
  }
  y += infoH + 22;

  // Fee Table Header
  const cols = [
    { x: PAD, w: 50, align: "center", title: "STT" },
    { x: PAD + 50, w: 340, align: "left", title: "NỘI DUNG THU" },
    { x: PAD + 390, w: 96, align: "center", title: "ĐVT" },
    { x: PAD + 486, w: 120, align: "right", title: "THÀNH TIỀN" },
    { x: PAD + 606, w: 78, align: "center", title: "CK (%)" },
    { x: PAD + 684, w: 124, align: "right", title: "TỔNG CỘNG" },
  ];
  roundRect(ctx, PAD, y, INNER, 40, 6);
  ctx.fillStyle = NAVY;
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 12px ${SANS}`;
  for (const c of cols) {
    ctx.textAlign = c.align;
    const tx = c.align === "left" ? c.x + 12 : c.align === "right" ? c.x + c.w - 12 : c.x + c.w / 2;
    ctx.fillText(c.title, tx, y + 24.5);
  }
  ctx.textAlign = "left";
  y += 40;

  // Fee Table Rows
  model.items.forEach((item, idx) => {
    const lines = itemWrapped[idx];
    const rowH = Math.max(46, lines.length * 21 + 20);
    if (idx % 2 === 1) {
      ctx.fillStyle = "rgba(250, 247, 240, 0.55)";
      ctx.fillRect(PAD, y, INNER, rowH);
    }
    ctx.fillStyle = NAVY;
    ctx.font = `14.5px ${SANS}`;
    ctx.textAlign = "center";
    ctx.fillText(String(idx + 1), cols[0].x + cols[0].w / 2, y + 28);

    ctx.textAlign = "left";
    lines.forEach((ln, li) => ctx.fillText(ln, cols[1].x + 12, y + 27 + li * 21));

    ctx.textAlign = "center";
    ctx.fillText(item.donVi, cols[2].x + cols[2].w / 2, y + 28);

    ctx.textAlign = "right";
    ctx.fillText(formatVnd(item.thanhTien), cols[3].x + cols[3].w - 12, y + 28);

    ctx.textAlign = "center";
    ctx.fillText(item.chietKhau ? `${item.chietKhau}%` : "—", cols[4].x + cols[4].w / 2, y + 28);

    ctx.textAlign = "right";
    ctx.font = `700 14.5px ${SANS}`;
    ctx.fillText(formatVnd(item.tong), cols[5].x + cols[5].w - 12, y + 28);

    ctx.strokeStyle = BORDER;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD, y + rowH);
    ctx.lineTo(W - PAD, y + rowH);
    ctx.stroke();
    y += rowH;
  });
  ctx.textAlign = "left";

  // Grand Total Summary Box
  y += 18;
  roundRect(ctx, PAD, y, INNER, 76, 8);
  ctx.fillStyle = GOLD_BG;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.fillStyle = MUTED;
  ctx.font = `600 12px ${SANS}`;
  ctx.fillText("SỐ TIỀN BẰNG CHỮ", PAD + 18, y + 26);
  ctx.fillStyle = NAVY;
  ctx.font = `italic 700 14.5px ${SANS}`;
  const wordLines = wrapText(ctx, model.grandTotalWords, INNER - 260);
  wordLines.slice(0, 2).forEach((ln, li) => ctx.fillText(ln, PAD + 18, y + 49 + li * 19));

  ctx.textAlign = "right";
  ctx.fillStyle = GOLD_DARK;
  ctx.font = `700 11.5px ${SANS}`;
  ctx.fillText("TỔNG THANH TOÁN", W - PAD - 18, y + 26);
  ctx.fillStyle = NAVY;
  ctx.font = `800 25px ${SANS}`;
  ctx.fillText(model.grandTotalText, W - PAD - 18, y + 57);
  ctx.textAlign = "left";

  // Payment method confirmation line
  y += 98;
  ctx.fillStyle = "#475569";
  ctx.font = `13.5px ${SANS}`;
  ctx.fillText(`Hình thức thanh toán: ${model.hinhThuc}`, PAD + 4, y);
  ctx.textAlign = "right";
  ctx.fillText(`Tài khoản nhận: ${model.nganHang}`, W - PAD - 4, y);
  ctx.textAlign = "left";

  // Official Policy & Non-Refund Section (only the parts the manager turned on)
  y += 24;
  if (model.hasPolicyBox) {
    roundRect(ctx, PAD, y, INNER, policyH, 8);
    ctx.fillStyle = GOLD_BG;
    ctx.fill();
    ctx.strokeStyle = "#EAE0CC";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fillRect(PAD, y, 4.5, policyH);

    let py = y + 27;
    if (titleH) {
      ctx.fillStyle = GOLD_DARK;
      ctx.font = `700 12.5px ${SANS}`;
      ctx.fillText(cfg.tieuDeChinhSach.toUpperCase(), PAD + 22, py);
      py += 24;
    }

    ctx.fillStyle = "#334155";
    ctx.font = `13.8px ${SANS}`;
    for (const lines of policyWrapped) {
      for (const ln of lines) {
        ctx.fillText(ln, PAD + 22, py);
        py += 21;
      }
      py += 7;
    }

    if (refundWrapped.length) {
      // Prominent crimson non-refundable callout
      const refBoxH = refundWrapped.length * 20 + 20;
      roundRect(ctx, PAD + 18, py - 6, INNER - 36, refBoxH, 6);
      ctx.fillStyle = "#FDF3F4";
      ctx.fill();
      ctx.strokeStyle = "#E8BCC2";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = WINE;
      ctx.font = `700 13.6px ${SANS}`;
      refundWrapped.forEach((ln, li) => ctx.fillText(ln, PAD + 30, py + 14 + li * 20));
    }
  }

  // Formal Signature & Official Double-Ring Stamp Footer
  y += policyH + 40;
  const leftCx = PAD + 150;
  const rightCx = W - PAD - 165;
  ctx.textAlign = "center";
  ctx.fillStyle = NAVY;
  ctx.font = `700 13.5px ${SANS}`;
  ctx.fillText("NGƯỜI NỘP TIỀN", leftCx, y);
  ctx.fillText("ĐẠI DIỆN ĐƠN VỊ THU", rightCx, y);

  ctx.fillStyle = "#64748B";
  ctx.font = `italic 12px ${SANS}`;
  ctx.fillText("(Xác nhận thanh toán qua chuyển khoản / tin nhắn)", leftCx, y + 19);
  ctx.fillText("(Đã xác nhận thu đủ học phí)", rightCx, y + 19);

  // Double-framed crimson official confirmation stamp (its words come from the manager's settings)
  if (cfg.dauXacNhan) {
    ctx.save();
    ctx.translate(rightCx, y + 57);
    ctx.rotate(-0.04);
    roundRect(ctx, -118, -19, 236, 38, 6);
    ctx.fillStyle = "rgba(142, 36, 48, 0.04)";
    ctx.fill();
    ctx.strokeStyle = WINE;
    ctx.lineWidth = 2;
    ctx.stroke();
    roundRect(ctx, -113, -14, 226, 28, 4);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = WINE;
    ctx.font = `800 11.8px ${SANS}`;
    ctx.fillText(cfg.dauXacNhan, 0, 4.5, 220);
    ctx.restore();
  }

  ctx.fillStyle = NAVY;
  ctx.font = `700 14px ${SANS}`;
  ctx.fillText(model.tenKhach, leftCx, y + 105);
  ctx.fillText(model.nguoiThu, rightCx, y + 105);

  // Official authenticity line at bottom
  ctx.fillStyle = "#8A94A6";
  ctx.font = `11.5px ${SANS}`;
  if (cfg.chanTrang) ctx.fillText(cfg.chanTrang, W / 2, H - 38, INNER);
  ctx.textAlign = "left";

  return canvas;
}

export async function receiptToPngBlob(model) {
  await ensureReceiptLogosLoaded();
  const canvas = drawReceiptCanvas(model);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Không xuất được ảnh biên lai"))), "image/png");
  });
}

export function receiptToDataUrl(model) {
  return drawReceiptCanvas(model).toDataURL("image/png");
}
