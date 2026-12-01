// Khoanh vùng học viên NGHI ĐỎ để quản lý vào xác nhận (Framework Chemistry v0.4: mọi lời phàn nàn thấy rõ đều bật đỏ).
// CHỈ ĐỌC Pancake, KHÔNG gọi AI. Đây là danh sách để XEM, không phải màu kết luận.
// Nguồn học viên: các hội thoại có trả bài trong dữ liệu đối chiếu đã thu (03/11, 14/11) + mọi học viên đã có kho CẦN LƯU Ý.
// Mỗi học viên đọc 240 tin gần nhất. Bỏ qua người đã được gán màu.
// Dùng: node scripts/goi-y-nghi-do.mjs  → data-private/chemistry-nhan/NGHI_DO.md (ghi dần, có tên HV, không commit)
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from "node:fs";
import { layTinNhan } from "../server/pancake.mjs";
import { DAU_HIEU_HV, docKho, docLuuY } from "../server/lich-su-cu.mjs";
mkdirSync("data-private/chemistry-nhan", { recursive: true });

// Phàn nàn thấy rõ nhắm vào thầy / team / dịch vụ (kể cả nói nhẹ). Lỗi kỹ thuật trung tính tách riêng, điểm thấp.
const PHAN_NAN = /trải nghiệm (tệ|tồi|kém)|\btệ\b|mất (thời gian|công|tính chủ động)|thất vọng|bực|khó chịu|không hài lòng|ko hài lòng|k hài lòng|phàn nàn|chờ (mấy|2|3|hai|ba) lần|chờ (lâu|mãi)|lâu quá|lâu vậy|sao lâu|thất hẹn|bị trôi|chưa (được )?(xem|chấm|sửa|rep|trả lời)|nhắc thầy|lịch chấm|học viên khác|bảng đánh giá|vô trách nhiệm|thiếu chuyên nghiệp|lừa|hoàn (tiền|phí|học phí)|bỏ học|nghỉ học luôn|dùng ai|chatgpt|không hiểu thầy|ko hiểu thầy|khó hiểu quá|sửa (sai|không đúng|ko đúng)|nói khác|lúc thì|hứa|cam kết|tiền|phí|xin lại link|gửi lại link mấy lần|lại phải|cứ phải|mỗi lần đều/i;
const KY_THUAT = /không mở được|ko mở được|k mở được|không vào được|ko vào được|link (lỗi|die|hỏng)|lỗi drive|không xem được video|ko xem được video|(không|ko|k) thấy (video|link|bài tập)/i;
const GV_XIN_LOI = /xin lỗi|thông cảm|bị trôi|sót tin|lỗi phần mềm|chậm trễ|trễ hẹn|thất hẹn/i;

const daGan = new Set(readdirSync("data-private/chemistry-nhan").filter((f) => f.endsWith(".json")).map((f) => decodeURIComponent(f.replace(/\.json$/, ""))));
const ten = new Map();
for (const f of ["data-private/doi-chieu/pancake-14-11-lui.json", "data-private/doi-chieu/pancake-03-11-lui.json"].filter(existsSync))
  for (const c of JSON.parse(readFileSync(f)).hoiThoai) if (c.msgs.some((m) => m.vai === "hv" && m.clip)) ten.set(c.convId, c.ten);
for (const f of existsSync("data-private/lich-su-cu") ? readdirSync("data-private/lich-su-cu") : []) { const id = decodeURIComponent(f.replace(/\.json$/, "")); if (!ten.has(id)) ten.set(id, null); }
const ds = [...ten.keys()].filter((id) => !daGan.has(id));
console.log(`Sẽ đọc ${ds.length} học viên (bỏ qua ${daGan.size} người đã gán). Ước ~${Math.round(ds.length * 8 * 0.45 / 60)} phút.`);

const kq = [];
const ghi = (xong) => {
  const top = kq.filter((k) => k.diem > 0).sort((a, b) => b.diem - a.diem || b.gan - a.gan);
  const L = [`# Học viên NGHI ĐỎ: khoanh vùng để quản lý xác nhận`, ``,
    `Lập ${new Date().toLocaleString("vi-VN")} · ${xong ? "ĐÃ XONG" : "đang chạy…"} · đã đọc ${kq.length}/${ds.length} học viên (240 tin gần nhất mỗi người, không gọi AI).`,
    `**Chỉ là danh sách để XEM, không phải kết luận.** Điểm cao = nhiều lời phàn nàn thấy rõ nhắm vào thầy/team/dịch vụ (kể cả câu nói nhẹ), cộng lời xin lỗi/giải thích chậm trễ của thầy và mục phàn nàn trong khối CẦN LƯU Ý. Báo lỗi kỹ thuật trung tính chỉ tính nhẹ.`,
    `Cách làm: tìm tên trong Pancake → đọc quanh ngày ghi bên dưới → gán màu ở cuối tab Bối cảnh. Không đỏ thì gán màu đúng (vàng/xanh), cũng là dữ liệu tốt.`, ``];
  top.slice(0, 40).forEach((k, i) => {
    L.push(`${i + 1}. [ ] **${k.ten || "(chưa rõ tên, mã …" + k.id.slice(-6) + ")"}**: điểm ${k.diem} · ${k.pn} câu phàn nàn${k.xl ? ` · thầy xin lỗi/giải thích ${k.xl} lần` : ""}${k.kt ? ` · ${k.kt} lần báo lỗi kỹ thuật` : ""}${k.luuY ? ` · ${k.luuY} mục phàn nàn trong CẦN LƯU Ý` : ""}`);
    if (k.mau) L.push(`   - ${k.mau.t}: “${k.mau.text.replace(/\s+/g, " ").slice(0, 140)}${k.mau.text.length > 140 ? "…" : ""}”`);
  });
  writeFileSync("data-private/chemistry-nhan/NGHI_DO.md", L.join("\n"));
};

for (const id of ds) {
  try {
    const { list, meta } = await layTinNhan(id, 240);
    let pn = 0, kt = 0, xl = 0, mau = null, gan = 0;
    for (const m of list) {
      const t = m.text || "";
      if (m.vai === "hv" && PHAN_NAN.test(t)) { pn++; gan = Math.max(gan, Date.parse(m.utc + "Z") || 0); if (!mau || t.length > mau.text.length) mau = m; }
      else if (m.vai === "hv" && KY_THUAT.test(t)) kt++;
      if (m.vai === "gv" && GV_XIN_LOI.test(t)) xl++;
    }
    const luuY = [...(docKho(id)?.suCo ?? []), ...(docLuuY(id)?.ds ?? [])].filter((x) => /Phàn nàn|Chờ phản hồi|Đòi quyền lợi|bực bội|Dọa bỏ/.test(x.loai || "")).length;
    kq.push({ id, ten: ten.get(id) || meta.name, pn, kt, xl, luuY, mau, gan, diem: pn * 3 + luuY * 3 + xl * 2 + kt });
  } catch (e) { kq.push({ id, ten: ten.get(id), diem: 0, loi: String(e.message).slice(0, 80) }); }
  if (kq.length % 25 === 0) { ghi(false); console.log(`… ${kq.length}/${ds.length}`); }
}
ghi(true);
console.log(`XONG: ${kq.filter((k) => k.diem > 0).length} học viên có điểm > 0. Xem data-private/chemistry-nhan/NGHI_DO.md`);
