# Chạy thử Trợ lý Sửa Bài trên Pancake (Demo 3)

Bản thử chỉ chạy trên máy này, chỉ đọc Page lớn, không tự gửi tin.

## 1. Bật máy chủ (mỗi lần mở máy)
Mở **Terminal** rồi dán lệnh:
```
cd "$HOME/Documents/VIBECODE TEAM SB/copilot" && "$HOME/.local/node/bin/node" server/server.mjs
```
Thấy dòng `Trợ lý đang chạy tại http://127.0.0.1:8787` là được. **Để nguyên cửa sổ Terminal đó**, đóng là Trợ lý tắt.

## 2. Nạp tiện ích vào Chrome (làm 1 lần)
1. Mở Chrome, gõ `chrome://extensions` vào thanh địa chỉ.
2. Bật **Chế độ dành cho nhà phát triển** (góc trên bên phải).
3. Bấm **Tải tiện ích đã giải nén**.
4. Chọn folder `VIBECODE TEAM SB/copilot/extension` → **Chọn**.

Sau khi tôi sửa code: vào lại `chrome://extensions`, bấm nút **↻ tải lại** của "Trợ lý Sửa Bài", rồi tải lại trang Pancake (F5).

## 3. Dùng
- Mở `pancake.vn`, vào Page lớn, bấm một học viên. Khung **Trợ lý** hiện ngay dưới Ghi chú (chỗ Đơn hàng; nút "Hiện đơn hàng" để xem lại).
- Lần đầu mở một học viên: chờ 10–40 giây để đọc và tóm tắt. Mở lại: hiện ngay.
- Bấm một dòng để xem câu gốc. Gõ câu hỏi ở ô Hỏi. Điền form, bấm **Viết câu trả lời**, sửa nếu cần, bấm **Chèn** → chữ vào ô chat → **tự bấm gửi**.
- Cửa sổ hẹp (cột phải bị ẩn): có nút nổi **Trợ lý** ở góc dưới phải.

## 4. Gỡ
`chrome://extensions` → "Trợ lý Sửa Bài" → **Gỡ bỏ**.
