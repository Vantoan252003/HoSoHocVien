// KHUNG GIỜ BOT NGHỈ (03/12/2026, anh Dũng duyệt). Bot chạy trên máy anh Dũng: gập nắp là máy ngủ, bot đứng.
// Máy chủ ghi "nhịp" mỗi 30 giây; hai nhịp cách nhau quá 3 phút nghĩa là máy ngủ (hoặc máy chủ tắt) trong khoảng đó.
// Dùng để: ghi 1 dòng ở bản tin đầu tiên sau khi thức, và đánh dấu ca hết hạn đúng lúc bot nghỉ trong sổ giao việc.
import * as L from "./van-hanh-luat.mjs";

const NGU = 3 * 60e3;         // hai nhịp cách nhau hơn mức này = máy đã ngủ
const GOP = 5 * 60e3;         // macOS hay thức chớp 45 giây rồi ngủ lại: thức dưới 5 phút thì gộp thành một khung nghỉ
const TOI_THIEU = 10 * 60e3;  // nghỉ dưới 10 phút thì không báo, không đánh dấu
const GIU = 14 * 864e5;

/** Ghi nhịp vào sổ { nhip, khung: [{ tu, den }], baoDen }. */
export function ghiNhip(so, now) {
  so.khung ||= [];
  if (so.nhip && now - so.nhip > NGU) {
    const cuoi = so.khung[so.khung.length - 1];
    if (cuoi && so.nhip - cuoi.den < GOP) cuoi.den = now; else so.khung.push({ tu: so.nhip, den: now });
    so.khung = so.khung.filter((k) => now - k.den < GIU);
  }
  so.nhip = now;
  return so;
}

const daiDu = (k) => k.den - k.tu >= TOI_THIEU;
// Có ít nhất một lúc nằm ngoài giờ im lặng (03:00–08:00) thì mới đáng báo.
const trongGioChay = (k, [a, b]) => { for (let t = k.tu; t < k.den; t += 10 * 60e3) { const h = L.vn(t).getUTCHours(); if (h < a || h >= b) return true; } const h = L.vn(k.den - 1).getUTCHours(); return h < a || h >= b; };
const ngay = (t) => { const d = L.vn(t); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };

/** Dòng báo ở bản tin cho các khung nghỉ chưa báo. Không có thì null. */
export function dongNghi(so, now, gioIm = [3, 8]) {
  const ds = (so.khung || []).filter((k) => daiDu(k) && k.den > (so.baoDen || 0) && trongGioChay(k, gioIm));
  if (!ds.length) return null;
  const gio = (t) => L.hhmm(t) + (ngay(t) !== ngay(now) ? ` ${ngay(t)}` : "");
  return "⏸ Bot nghỉ " + ds.map((k) => `${gio(k.tu)}–${gio(k.den)}`).join(", ");
}

/** Mốc `luc` có rơi vào lúc bot nghỉ không. */
export const lucBotNghi = (so, luc) => !!luc && (so?.khung || []).some((k) => daiDu(k) && luc >= k.tu && luc <= k.den);
