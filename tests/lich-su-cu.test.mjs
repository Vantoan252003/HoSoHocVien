// Kiểm thử phần đọc toàn bộ lịch sử (19/11, sau vụ thử Casey Khuc). Không gọi AI, không gọi Pancake. Chạy: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { khungChiTiet, dauHieu, KHUNG_MIN } from "../server/lich-su-cu.mjs";
import { promptThe, promptHoi } from "../server/prompts.mjs";

const tao = (n, batDau = 0) => Array.from({ length: n }, (_, i) => ({
  id: "x" + (batDau + i), utc: `2026-08-${String(1 + Math.floor((batDau + i) / 10)).padStart(2, "0")}T${String((batDau + i) % 10).padStart(2, "0")}:00:00`,
  t: `${String(1 + Math.floor((batDau + i) / 10)).padStart(2, "0")}/08/2026 0${(batDau + i) % 10}:00`, vai: i % 2 ? "gv" : "hv", text: "dạ thầy", clip: false,
}));

test("Lịch sử ngắn (Pancake trả đủ) ⇒ AI xem chi tiết TẤT CẢ, không cắt 160", () => {
  const list = tao(200);
  assert.equal(khungChiTiet(list, null, true), 200);
});

test("Còn tin cũ mà chưa tóm được ⇒ chỉ 160 tin, phần trước không coi là đã xem", () => {
  assert.equal(khungChiTiet(tao(240), null, false), KHUNG_MIN);
});

test("Đã có bản tóm phần cũ ⇒ khung chi tiết nối liền ngay sau phần đã tóm (không hở)", () => {
  const list = tao(240);
  const kho = { denUtc: list[39].utc }; // đã tóm tới tin thứ 40 ⇒ còn 200 tin chưa tóm
  assert.equal(khungChiTiet(list, kho, false), 200);
  const kho2 = { denUtc: list[139].utc }; // còn 100 tin ⇒ vẫn xem tối thiểu 160
  assert.equal(khungChiTiet(list, kho2, false), KHUNG_MIN);
});

test("Lưới an toàn: bắt câu phàn nàn kiểu vụ 04/08, bỏ qua lời than về việc tập", () => {
  const m = (text, vai = "hv") => ({ id: text, t: "04/08/2026 15:55", vai, text });
  const r = dauHieu([
    m("như những ngày gần đây là phải chờ 1 lần là thầy xem video và góp ý, mất 1 vài tiếng"),
    m("rất mất thời gian"),
    m("nó mất tính chủ động của cả cái khoá học này rồi"),
    m("Mình cũng nhận lại là trải nghiệm tệ cũng hơn 3 lần rồi á"),
    m("bài này khó quá thầy ơi em tập mãi chưa được"),
    m("rất mất thời gian", "gv"),
  ]);
  assert.equal(r.length, 3);
});

test("Câu lệnh thẻ: có mục su_co không giới hạn 45 ngày, có ghi chú nội bộ, có sự cố cũ, phạm vi nói rõ phần cũ", () => {
  const list = tao(240);
  const kho = { tuNgay: "17/07/2026", suCo: [{ ngay: "04/08/2026", loai: "Phàn nàn dịch vụ", tom_tat: "HV nói trải nghiệm tệ vì phải chờ, link Drive lỗi", trang_thai: "Chưa rõ đã xử lý" }] };
  const p = promptThe(list, null, { toiDa: 160, kho, ghiChu: [{ t: "05/08/2026 10:00", nguoi: "Hồng", text: "HV phàn nàn link Drive" }] });
  assert.match(p, /"su_co":\[/);
  assert.match(p, /KHÔNG giới hạn 45 ngày/);
  assert.match(p, /g1 \| 05\/08\/2026 10:00 \| Hồng/);
  assert.match(p, /04\/08\/2026 · Phàn nàn dịch vụ/);
  assert.match(p, /chỉ có BẢN TÓM SỰ CỐ CŨ/);
  const h = promptHoi(list, null, "học viên có từng than phiền không", { toiDa: 160, kho, ghiChu: [] });
  assert.match(h, /SỰ CỐ CŨ/);
  assert.match(h, /04\/08\/2026/);
});
