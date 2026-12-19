// Lập danh sách hội thoại GỢI Ý để quản lý gán màu Chemistry tay (Framework Chemistry v0.3, mục 11).
// Chỉ đọc file đã thu (data-private/doi-chieu/pancake-*-lui.json), không gọi Pancake, không gọi AI.
// Chia đều theo kiểu phản hồi của học viên để bộ hiệu chuẩn có đủ cả 3 màu. Đây CHỈ là gợi ý chỗ nên xem, KHÔNG phải màu dự đoán.
// Dùng: node scripts/goi-y-hieu-chuan-chemistry.mjs  → ghi data-private/chemistry-nhan/DANH_SACH_GOI_Y.md (có tên HV, không commit)
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from "node:fs";
mkdirSync("data-private/chemistry-nhan", { recursive: true });
import { DAU_HIEU_HV } from "../server/lich-su-cu.mjs";

const NGUON = ["data-private/doi-chieu/pancake-14-11-lui.json", "data-private/doi-chieu/pancake-03-11-lui.json"].filter(existsSync);
const AM = /hehe|haha|hihi|kkk|=\)\)|:\)\)|🤣|😂|😆|🥰|😍|❤|💕|💖|trộm vía|thương thầy|yêu thầy/i;
const LICH_SU = /^(dạ|vâng|ok|oke|okie|em cảm ơn|e cảm ơn|cảm ơn thầy|em cám ơn|dạ em cảm ơn thầy|dạ vâng)[\s.!ạa]*$/i;
const daGan = new Set(existsSync("data-private/chemistry-nhan") ? readdirSync("data-private/chemistry-nhan").filter((f) => f.endsWith(".json")).map((f) => decodeURIComponent(f.replace(/\.json$/, ""))) : []);

const hs = new Map();
for (const f of NGUON) for (const c of JSON.parse(readFileSync(f)).hoiThoai) {
  if (!c.msgs.some((m) => m.vai === "hv" && m.clip)) continue; // chỉ hội thoại có trả bài
  const hv = c.msgs.filter((m) => m.vai === "hv");
  const k = hs.get(c.convId) ?? { convId: c.convId, ten: c.ten, am: 0, dai: 0, sticker: 0, lichSu: 0, phanNan: 0, imSauNhanXet: 0, mau: [] };
  for (const m of hv) {
    if (AM.test(m.text)) { k.am++; k.mau.push(m.text); }
    if (m.text.length > 280 && !m.clip) { k.dai++; k.mau.push(m.text); }
    if (m.att.includes("sticker")) k.sticker++;
    if (LICH_SU.test(m.text.trim())) k.lichSu++;
    if (DAU_HIEU_HV.test(m.text)) { k.phanNan++; k.mau.unshift(m.text); }
  }
  // Im lặng sau nhận xét: thầy trả lời một lượt clip, sau đó học viên không nhắn chữ nào trong khung dữ liệu.
  const iCuoiGV = c.msgs.map((m) => m.vai).lastIndexOf("gv");
  const coClipTruoc = c.msgs.slice(0, iCuoiGV).some((m) => m.vai === "hv" && m.clip);
  if (iCuoiGV >= 0 && coClipTruoc && !c.msgs.slice(iCuoiGV + 1).some((m) => m.vai === "hv" && m.text)) k.imSauNhanXet = 1;
  hs.set(c.convId, k);
}

const ds = [...hs.values()].filter((k) => !daGan.has(k.convId));
const nhom = [
  ["Có dấu hiệu bất mãn / phàn nàn", (k) => k.phanNan > 0, (k) => k.phanNan],
  ["Ấm: đùa, emoji, sticker, tin dài bộc bạch", (k) => !k.phanNan && (k.am + k.dai + k.sticker) >= 2, (k) => k.am + k.dai + k.sticker],
  ["Đúng mực: chủ yếu đáp ngắn, lịch sự", (k) => !k.phanNan && k.lichSu >= 1 && k.am + k.dai === 0, (k) => k.lichSu],
  ["Im lặng sau nhận xét", (k) => !k.phanNan && k.imSauNhanXet && k.am + k.dai + k.lichSu === 0, () => 1],
];
const daChon = new Set();
const out = [`# Gợi ý hội thoại để gán màu Chemistry tay`, ``,
  `Lập ${new Date().toLocaleString("vi-VN")} từ dữ liệu Pancake ngày 03/11 và 14/11/2026 (mỗi ngày + 24 giờ trước đó).`,
  `**Đây chỉ là gợi ý chỗ nên xem, KHÔNG phải màu dự đoán.** Nhóm dựa trên vài tín hiệu thô trong 2 ngày dữ liệu; ông gán theo toàn bộ cảm nhận của ông về học viên.`,
  `Cách làm: tìm tên học viên trong Pancake → mở hội thoại → kéo xuống cuối khung Trợ lý → bấm màu. Bỏ qua người ông không đủ căn cứ, hoặc gán ⚪.`, ``,
  `- [ ] **một học viên** (hội thoại thử, đã biết lịch sử mắc xương 04/08)`, ``];
for (const [ten, loc, diem] of nhom) {
  const chon = ds.filter((k) => !daChon.has(k.convId) && loc(k)).sort((a, b) => diem(b) - diem(a)).slice(0, 10);
  chon.forEach((k) => daChon.add(k.convId));
  out.push(`## ${ten} (${chon.length})`, "");
  for (const k of chon) out.push(`- [ ] **${k.ten || "(không tên)"}**${k.mau[0] ? ` — vd: “${k.mau[0].replace(/\s+/g, " ").slice(0, 90)}…”` : ""}`);
  out.push("");
}
writeFileSync("data-private/chemistry-nhan/DANH_SACH_GOI_Y.md", out.join("\n"));
console.log(`Đã lập gợi ý: ${daChon.size} hội thoại (+ một học viên) trên ${hs.size} hội thoại có trả bài. Bỏ qua ${daGan.size} hội thoại đã gán.`);
console.log(nhom.map(([t]) => t).join(" | "));
