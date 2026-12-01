# Pancake: cấu trúc trang cho extension (khảo sát 17/11/2026)

> Cách khảo sát: quản lý đăng nhập `pancake.vn/hocvienlegato` (Page lớn) trong trình duyệt của app. Claude chỉ đọc tên thẻ và thuộc tính bằng JS. **Không đọc nội dung chat, không thao tác.**
> Pancake có thể đổi giao diện bất cứ lúc nào ⇒ mọi selector gom vào **một file cấu hình** của extension để sửa nhanh.

| Cần biết | Kết quả | Selector đề xuất |
|---|---|---|
| Đường dẫn | `https://pancake.vn/<page-slug>`. **Không có mã hội thoại** trong URL hay hash | — |
| Danh sách hội thoại | Danh sách ảo (`rc-virtual-list-holder-inner`), chỉ render các dòng đang thấy. Mỗi dòng là `div` có **`id` = mã hội thoại API** (dạng `pageId_psid`) | `div[id]` khớp `/^\d+_\d+$/` |
| **Hội thoại đang mở** | Dòng có `.conversation-list-item.selected` bên trong | `.conversation-list-item.selected` → `closest('div[id]')` |
| Rủi ro | Danh sách ảo: cuộn xa thì dòng đang chọn có thể bị gỡ khỏi DOM ⇒ extension **giữ mã cuối cùng đã thấy**, chỉ đổi khi một dòng `.selected` khác xuất hiện | MutationObserver |
| **Ô soạn tin** | `textarea#replyBoxComposer` (placeholder "Trả lời từ Thầy Minh Piano"), do React điều khiển | Chèn chữ: dùng setter gốc của `HTMLTextAreaElement.value` + phát sự kiện `input` (bubbles) để React nhận. **Không** bấm gửi |
| Ô ghi chú | `textarea#note-content` trong `#infoview-customer-note` | Không đụng tới |
| **Cột phải** | `.info-view__wrapper` gồm theo thứ tự: `#infoview-customer-note` (Ghi chú) → `.resize-handler` (thanh "Đơn hàng") → `.order-list` → `.info-bottom` | Chèn khung Trợ lý **ngay trước `.order-list`**, kèm nút ẩn/hiện danh sách đơn hàng |
| **Ghi chú 17/11/2026** | Quản lý báo không phát được video học viên. **Đính chính:** đã tắt tiện ích mà video vẫn hỏng ⇒ **không do tiện ích**. Kết luận cuối: máy chủ video Facebook (cụm `fdad5-1.fbcdn.net`) trả **HTTP 503** cho mạng internet nhà quản lý; chuyển sang 4G điện thoại thì xem được. Lỗi đường mạng / nhà mạng, không liên quan Pancake hay Trợ lý. Dù vậy vẫn giữ cách gắn an toàn dưới đây, vì chèn vào cây React là rủi ro thật | **Không chèn phần tử vào cây trang của Pancake.** Khung gắn vào `<body>`, `position:fixed` đè đúng toạ độ khu Đơn hàng, `z-index:20` (thấp hơn cửa sổ video). Ẩn Đơn hàng bằng một thẻ `<style>` riêng. Kiểm tra định kỳ 700ms thay cho MutationObserver |
| Màn hình hẹp | Khi cửa sổ rộng ~540px, cột phải bị ẩn (rộng 0) | Extension cần chế độ dự phòng: nút nổi mở khung Trợ lý dạng ngăn kéo |
