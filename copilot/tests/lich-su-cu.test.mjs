// Kiểm thử phần đọc toàn bộ lịch sử (19/11, sau vụ thử một học viên). Không gọi AI, không gọi Pancake. Chạy: npm test
import { CO_MAY_CHU, testCanMayChu as test } from "./ho-tro/can-co.mjs"; // không nạp được lib/ai.mjs (thiếu openai hoặc file khoá) ⇒ bỏ qua cả file, có ghi lý do
import assert from "node:assert/strict";
const { khungChiTiet, dauHieu, KHUNG_MIN, maNghiVan } = CO_MAY_CHU ? await import("../server/lich-su-cu.mjs") : {};

test("Chỉ điểm hỏi lại: tin HV về tạm dừng / quay lại / sức khoẻ / tin vui mà AI chưa xếp mục nào cùng ngày", () => {
  const m = (t, text, vai = "hv") => ({ t, vai, text });
  const tin = [
    m("11/10/2026 00:31", "hello thầy do có việc cá nhân nên mình xin off đàn tới 1/11 nha"),
    m("11/10/2026 19:22", "okieee em nè, thầy bảo lưu cho em", "gv"),
    m("01/11/2026 16:29", "hello thầy hnay mình quay lại tập nốt bài reprise đây nhé"),
    m("05/11/2026 09:00", "em đậu rồi thầy ơi"),
    m("06/11/2026 09:00", "dạ em cảm ơn thầy"),
  ];
  assert.deepEqual(maNghiVan(tin, [], "n"), ["n1", "n3", "n4"]);
  // Đã có mục cùng ngày 11/10 ⇒ không chỉ điểm lại tin đó
  assert.deepEqual(maNghiVan(tin, [{ ngay: "11/10/2026" }], "n"), ["n3", "n4"]);
});
import { promptThe, promptHoi, chuanLuuY, canLuuYChoViet, promptQuetLuuY } from "../server/prompts.mjs";

test("Chuẩn hoá mục CẦN LƯU Ý: tin vui không có tình trạng; dữ liệu cũ (trang_thai) vẫn đọc được", () => {
  assert.equal(chuanLuuY({ loai: "Cột mốc/tin vui lớn", tom_tat: "Đậu sau 15 lần trượt", tinh_trang: "Chưa rõ" }).tinh_trang, null);
  assert.equal(chuanLuuY({ loai: "Phàn nàn dịch vụ", tom_tat: "x", trang_thai: "Đã xử lý xong" }).tinh_trang, "Đã xử lý xong");
  assert.equal(chuanLuuY({ loai: "Phàn nàn dịch vụ", tom_tat: "x" }).tinh_trang, "Chưa rõ đã xử lý");
  assert.equal(chuanLuuY({ loai: "Sức khoẻ/tai nạn/nhập viện", tom_tat: "x" }).tinh_trang, "Chưa rõ");
  assert.equal(chuanLuuY({ loai: "Biến cố đời sống", tom_tat: "x" }).loai, "Sức khoẻ/tai nạn/nhập viện");
});

test("Bước Viết nháp: lấy chuyện đời sống/tin vui gần 45 ngày hoặc còn ảnh hưởng; KHÔNG lấy phàn nàn dịch vụ", () => {
  const hn = new Date(Date.UTC(2026, 10, 19));
  const ds = [
    { loai: "Phàn nàn dịch vụ", ngay: "15/11/2026", tom_tat: "phàn nàn" },
    { loai: "Cột mốc/tin vui lớn", ngay: "05/11/2026", tom_tat: "Đậu Grade 1 sau 15 lần trượt", goi_y: "Chúc mừng" },
    { loai: "Sức khoẻ/tai nạn/nhập viện", ngay: "01/06/2026", tom_tat: "mổ não", tinh_trang: "Đã qua" },
  ];
  assert.equal(canLuuYChoViet(ds, hn).noi_dung, "Đậu Grade 1 sau 15 lần trượt");
  assert.equal(canLuuYChoViet([ds[0]], hn), null);
  assert.equal(canLuuYChoViet([{ ...ds[2], tinh_trang: "Còn ảnh hưởng" }], hn).noi_dung, "mổ não");
});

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
  const kho2 = { denUtc: list[179].utc }; // còn 60 tin ⇒ vẫn xem tối thiểu KHUNG_MIN (80)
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

test("Lượt quét CẦN LƯU Ý riêng: câu hỏi gốc, đủ loại, cập nhật mục cũ có bằng chứng, chỉ quét tin mới", () => {
  const daCo = [{ ngay: "04/08/2026", loai: "Phàn nàn dịch vụ", tom_tat: "HV nói trải nghiệm tệ", tinh_trang: "Chưa rõ đã xử lý" }];
  const q = promptQuetLuuY(daCo, tao(3), tao(5, 3), []);
  assert.match(q, /"su_co":\[/);
  assert.match(q, /KHÔNG giới hạn thời gian/);
  assert.match(q, /Cột mốc\/tin vui lớn/);
  assert.match(q, /Ý NGẦM/);
  assert.match(q, /NÊN NHẮN HOẶC PHỤC VỤ KHÁC ĐI/);
  assert.match(q, /Quay lại học\/chuyển giai đoạn/);
  assert.match(q, /"cap_nhat_cu":\[/);
  assert.match(q, /k1 \| 04\/08\/2026 · Phàn nàn dịch vụ/);
  assert.match(q, /x3 \|/);           // ngữ cảnh
  assert.match(q, /n5 \|/);           // tin mới
  assert.doesNotMatch(q, /n6 \|/);
  assert.equal(chuanLuuY({ loai: "Quay lại học/chuyển giai đoạn", tom_tat: "Quay lại sau 3 tháng", tinh_trang: "Chưa rõ" }).tinh_trang, null);
});

test("Câu lệnh thẻ: không còn tự dò CẦN LƯU Ý (đã tách), vẫn có ghi chú nội bộ + danh sách làm bối cảnh, phạm vi nói rõ phần cũ", () => {
  const list = tao(240);
  const kho = { tuNgay: "17/07/2026", suCo: [{ ngay: "04/08/2026", loai: "Phàn nàn dịch vụ", tom_tat: "HV nói trải nghiệm tệ vì phải chờ, link Drive lỗi", trang_thai: "Chưa rõ đã xử lý" }] };
  const p = promptThe(list, null, { toiDa: 160, kho, ghiChu: [{ t: "05/08/2026 10:00", nguoi: "Hồng", text: "HV phàn nàn link Drive" }] });
  assert.doesNotMatch(p, /"su_co":\[/);
  assert.doesNotMatch(p, /"cap_nhat_cu"/);
  assert.doesNotMatch(p, /"can_luu_y"/);
  assert.match(p, /g1 \| 05\/08\/2026 10:00 \| Hồng/);
  assert.match(p, /04\/08\/2026 · Phàn nàn dịch vụ/);
  assert.match(p, /chỉ có BẢN TÓM ĐIỀU CẦN LƯU Ý CŨ/);
  const h = promptHoi(list, null, "học viên có từng than phiền không", { toiDa: 160, kho, ghiChu: [] });
  assert.match(h, /ĐIỀU CẦN LƯU Ý CŨ/);
  assert.match(h, /04\/08\/2026/);
});

test("Tóm chọn lọc: giữ tin có dấu hiệu + tin HV dài kèm ±6 tin ngữ cảnh, bỏ phần còn lại", async () => {
  const { chonLoc } = await import("../server/lich-su-cu.mjs");
  const ds = Array.from({ length: 100 }, (_, i) => ({ vai: i % 2 ? "gv" : "hv", text: "dạ thầy", t: "01/08/2026 10:00" }));
  ds[40] = { vai: "hv", text: "do có việc cá nhân nên mình xin off đàn tới 1/11 nha", t: "11/10/2026 00:31" };
  ds[80] = { vai: "hv", text: "x".repeat(250), t: "01/11/2026 10:00" };
  const r = chonLoc(ds);
  assert.equal(r.length, 13 + 13);
  assert.ok(r.includes(ds[40]) && r.includes(ds[34]) && r.includes(ds[46]) && !r.includes(ds[33]));
});

test("Lưới rộng (chỉ để chọn đoạn) bắt cách nói nhẹ + lời xin lỗi của thầy; lưới hẹp (hiện cho thầy) thì không", async () => {
  const { cauDangXem, cauNghiVan } = await import("../server/lich-su-cu.mjs");
  const hv = (text) => ({ vai: "hv", text }), gv = (text) => ({ vai: "gv", text });
  for (const m of [hv("thầy thất hẹn em mấy lần rồi"), hv("bài em gửi hôm trước chưa được xem ạ"), hv("em bị đứt tay nên giãn tay đau"), gv("thầy xin lỗi, tin nhắn của em bị trôi mất")]) {
    assert.equal(cauDangXem(m), true, m.text);
  }
  assert.equal(cauNghiVan(gv("thầy xin lỗi, tin nhắn của em bị trôi mất")), false);
  assert.equal(cauNghiVan(hv("em đi du lịch vui lắm")), false);
});

test("Ngày của mục lấy theo câu gốc mới nhất, không theo ngày AI ghi", async () => {
  const { ngayTheoNguon } = await import("../server/lich-su-cu.mjs");
  const x = { ngay: "11/11/2026", nguon: [{ t: "11/11/2026 09:00" }, { t: "14/11/2026 03:54" }] };
  assert.equal(ngayTheoNguon(x).ngay, "14/11/2026");
  assert.equal(ngayTheoNguon({ ngay: "01/01/2026", nguon: [] }).ngay, "01/01/2026");
});
