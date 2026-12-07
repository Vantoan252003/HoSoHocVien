// 01/12: đọc 2 nhóm Messenger nội bộ để biết ca đã bàn giao Sales. Mẫu chữ lấy đúng dạng Messenger hiển thị (tên HV bịa).
import { test } from "node:test";
import assert from "node:assert/strict";
import { docMoc, phanTichKhoi, gopSo, daGiaoSales, chuanTen } from "../server/messenger-ban-giao.mjs";

const VN = 7 * 3600e3;
const luc = Date.UTC(2026, 11, 1, 17, 30) - VN; // đọc lúc 17:30 thứ Ba 01/12/2026 (giờ VN)
const gioVN = (ms) => new Date(ms + VN).toISOString().slice(5, 16).replace("T", " ");
const SALES = ["Mateo Nguyen", "Nguyễn T. Kim Hồng", "Củ Cải Trắng"];

test("đọc mốc giờ Messenger: hôm nay, thứ trong tuần, ngày tháng", () => {
  assert.equal(gioVN(docMoc("4:39 PM", luc)), "12-01 16:39");
  assert.equal(gioVN(docMoc("12:05 AM", luc)), "12-01 00:05");
  assert.equal(gioVN(docMoc("Mon 9:23 PM", luc)), "11-30 21:23");
  assert.equal(gioVN(docMoc("Nov 28 at 5:24 PM", luc)), "11-28 17:24");
  assert.equal(gioVN(docMoc("November 27, 2026 at 8:00 AM", luc)), "11-27 08:00");
  assert.equal(docMoc("hôm qua", luc), null);
});

test("GV giao Sales (nhóm CSKH & GV): nhận đúng tên HV và loại, kể cả không có chữ (Sales)", () => {
  const a = phanTichKhoi({ moc: "Mon 9:23 PM", dong: ["Thành Vinh", "Chi Nguyen - gia hạn @Củ Cải Trắng (Sales)"] }, luc, SALES);
  assert.equal(a.ten, "Chi Nguyen"); assert.equal(a.loai, "giao-sales");
  const b = phanTichKhoi({ moc: "Mon 9:23 PM", dong: ["Vinh", "Mùa Ðông Không Lạnh - CHECK - @Củ Cải Trắng"] }, luc, SALES);
  assert.equal(b.ten, "Mùa Ðông Không Lạnh"); assert.equal(b.loai, "giao-sales");
  const c = phanTichKhoi({ moc: "4:39 PM", dong: ["Hạ Trắng (GV)", "Trang Tran - sách - @Củ Cải Trắng (Sales)", "Enter, Message sent 4:41 PM by Hạ Trắng (GV): Trang Tran - sách - @Củ Cải Trắng (Sales)"] }, luc, SALES);
  assert.equal(c.ten, "Trang Tran"); assert.equal(gioVN(c.gio), "12-01 16:41"); // lấy giờ chính xác của tin
  assert.equal(phanTichKhoi({ moc: "4:39 PM", dong: ["Hoang Anh Nguyen- đăng kí khóa - @Củ Cải Trắng (Sales)"] }, luc, SALES).ten, "Hoang Anh Nguyen");
  assert.equal(phanTichKhoi({ moc: "4:39 PM", dong: ["Trang Duong - CHECK CK @Củ Cải Trắng"] }, luc, SALES).loai, "giao-sales");
});

test("Sales giao GV (nhóm GV & Sales): CTĐ có tiêu đề, thả ❤️ = xong; gửi tài liệu chỉ có tên", () => {
  const a = phanTichKhoi({ moc: "2:20 PM", tim: true, dong: ["Đan Phương Nguyễn (Sales) replied to themself", "Original message:", "CHECK TRÌNH ĐỘ NGÀY 1/12/2026", "Đỗ Thủy Tiên - @Thư Nguyễn"] }, luc, SALES);
  assert.equal(a.loai, "ctd"); assert.equal(a.ten, "Đỗ Thủy Tiên"); assert.equal(a.tim, true);
  const b = phanTichKhoi({ moc: "12:08 PM", dong: ["Nguyễn T. Kim Hồng (Sales) replied to themself", "Original message:", "GỬI TÀI LIỆU NGÀY 1/12/2026", "Tuong Vy"] }, luc, SALES);
  assert.equal(b.loai, "tl"); assert.equal(b.ten, "Tuong Vy");
  const c = phanTichKhoi({ moc: "3:22 PM", dong: ["Củ Cải Trắng (Sales)", "Nguyễn Thị Thanh Phương - GV sửa bài xong nhắn C nha"] }, luc, SALES);
  assert.equal(c.loai, "khac"); // Sales nhờ GV sửa bài: vẫn là việc GV
  assert.equal(phanTichKhoi({ moc: "1:23 AM", dong: ["Mon 9:23 PM"] }, luc, SALES), null); // khối chỉ có mốc giờ
});

test("ca đã bàn giao Sales sau lúc HV chờ → coi là việc Sales; bàn giao từ trước lúc HV gửi bài mới thì không", () => {
  const so = gopSo({}, "Team CSKH & GV (Online)", [
    { moc: "Mon 9:23 PM", dong: ["Vinh", "Mùa Ðông Không Lạnh - CHECK - @Củ Cải Trắng"] },
    { moc: "Mon 9:23 PM", dong: ["Vinh", "Chi Nguyen - gia hạn @Củ Cải Trắng (Sales)"] },
  ], luc, SALES);
  gopSo(so, "Team GV & Sales Online", [
    { moc: "Mon 3:00 PM", tim: true, dong: ["Đan Phương Nguyễn (Sales)", "CHECK TRÌNH ĐỘ NGÀY 30/11/2026", "Cẩm Tú - @Đỗ Nguyễn Gia Hoà"] },
    { moc: "Mon 3:00 PM", tim: false, dong: ["Đan Phương Nguyễn (Sales)", "CHECK TRÌNH ĐỘ NGÀY 30/11/2026", "Khách Chưa Check - @Phú Trung"] },
  ], luc, SALES);
  const mon = (h, m) => Date.UTC(2026, 10, 30, h, m) - VN;
  assert.ok(daGiaoSales(so, "Mùa Đông Không Lạnh", mon(20, 50)));        // Ð và Đ khớp nhau
  assert.equal(daGiaoSales(so, "Mùa Đông Không Lạnh", mon(23, 0)), null); // HV gửi bài mới sau lúc bàn giao
  assert.ok(daGiaoSales(so, "Mùa Đông Không Lạnh", mon(23, 0), { salesDangLam: true })); // Sales đang nhắn tiếp, HV không gửi clip
  assert.ok(daGiaoSales(so, "Cẩm Tú", mon(15, 45)));                     // CTĐ đã xong ❤️ → còn lại là việc Sales
  assert.equal(daGiaoSales(so, "Khách Chưa Check", mon(15, 0)), null);  // CTĐ chưa xong → GV còn nợ
  assert.equal(daGiaoSales(so, "Người Khác", mon(15, 0)), null);
  assert.equal(chuanTen("  Mục  Nhược Thủy "), "muc nhuoc thuy");
  // đọc lại cùng khối không nhân đôi; lượt sau thấy ❤️ thì cập nhật
  gopSo(so, "Team GV & Sales Online", [{ moc: "Mon 3:00 PM", tim: true, dong: ["Đan Phương Nguyễn (Sales)", "CHECK TRÌNH ĐỘ NGÀY 30/11/2026", "Khách Chưa Check - @Phú Trung"] }], luc, SALES);
  assert.equal(so["Team GV & Sales Online"].tin.length, 2);
  assert.ok(daGiaoSales(so, "Khách Chưa Check", mon(15, 0)));
});
