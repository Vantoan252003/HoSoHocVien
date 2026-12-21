// 30/11 thầy: dấu "Đã nhắc" / "Đánh dấu tay" CSKH bấm trên web Hồ sơ trước đây chỉ nằm trong trang (F5 là mất).
// Giờ lưu ở máy chủ: data-private/ho-so-hoc-vien/nhac-tay.json (web 127.0.0.1:8765 tự đọc lại), kèm LỊCH SỬ ai bấm, lúc nào.
// Không ghi sheet, không ghi Pancake, không gửi gì cho ai.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { kiemNgay } from "./xac-nhan-nhac.mjs";

const P = fileURLToPath(new URL("../data-private/ho-so-hoc-vien/nhac-tay.json", import.meta.url));
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / 864e5);
const doc = () => { try { return JSON.parse(fs.readFileSync(P)); } catch { return { ds: {}, ls: [] }; } };
const ghi = (o) => { o.luc = Date.now(); fs.writeFileSync(P + ".tam", JSON.stringify(o)); fs.renameSync(P + ".tam", P); };

// b = { ma: "A04258", k: "l1@20787" | "hoc" | "bl0" | "kh…", kq: "da" | "hoan", ai } — thầy bỏ chọn kênh (30/11)
export function nhacTay(b) {
  const ma = String(b?.ma || "").trim(), k = String(b?.k || "").trim(), ai = String(b?.ai || "").slice(0, 40) || "CSKH";
  if (!/^[A-Z]\d{5}( \(\w+\))?$/.test(ma)) return { loi: "Mã khoá không đúng." };
  // 20/12 Uỷ ban: mã Nhắc 1/2 là "l1@…", "l2@…" (một chữ cái) — luật cũ đòi ≥2 chữ nên từ chối mọi dấu Nhắc 1/2 từ 01/12.
  if (!/^([a-z]{2,4}\d*|l[12])(@\d{5})?$/.test(k)) return { loi: "Việc không đúng." };
  const o = doc(), id = ma + "|" + k, luc = Date.now();
  // 30/11: "gui" = khung Trợ lý CSKH trên Pancake thấy tin đã gửi (người bấm gửi) ⇒ coi là xong, máy đọc lại hội thoại ngay để lấy bằng chứng.
  //        "bo"  = CSKH để lại người này hôm nay, bắt buộc có lý do; KHÔNG tính là xong, người đó vẫn nằm trong Còn tồn.
  const lydo = String(b?.lydo || "").trim().slice(0, 200);
  if (b.kq === "da" || b.kq === "gui") { o.ds[id] = { ngay: ngayVN(luc), ai, luc, ...(b.kq === "gui" ? { tl: 1 } : {}) }; if (o.bo) delete o.bo[id]; }
  else if (b.kq === "hoan") { if (!o.ds[id]) return { ok: true }; delete o.ds[id]; }
  else if (b.kq === "bo") { if (!lydo) return { loi: "Ghi lý do để lại." }; (o.bo ||= {})[id] = { ngay: ngayVN(luc), ai, luc, lydo }; }
  else return { loi: "Thiếu kết quả." };
  const VIEC = { da: "Xác nhận tay đã nhắc", gui: "Trợ lý thấy đã gửi tin", hoan: "Bỏ xác nhận tay", bo: "Để lại hôm nay: " + lydo };
  o.ls = [...(o.ls || []), { luc, ai, ma, k, viec: VIEC[b.kq] }].slice(-3000);
  if (o.bo) for (const [x, v] of Object.entries(o.bo)) if (v.ngay < ngayVN(luc) - 45) delete o.bo[x];
  ghi(o);
  if (b.kq === "gui") kiemNgay(ma);
  return { ok: true };
}
