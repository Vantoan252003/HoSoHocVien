# M0 — Báo cáo Feasibility tích hợp Pancake (bản 1, chỉ dựa trên tài liệu)

> **Ngày:** 17/11/2026 · **Người làm:** Claude (coding agent) · **Trạng thái:** DOC-ONLY. Chưa gọi API thật lần nào.
> **Nguồn:** OpenAPI chính thức `https://developer.pancake.biz/openapi/openapi.yaml` (Pancake API Library 1.0.0, 179 KB) và `webhook.yaml` (39 KB), tải lúc 17/11/2026.
> **Phạm vi môi trường:** Ông chỉ có **page thật** (không có page test) ⇒ toàn bộ spike chạy **read-only**. Không gọi send / read / unread / tags / assign / notes POST / page_customers PUT.

## Quy ước trạng thái

- `VERIFIED_DOC`: tài liệu chính thức có mô tả. **Chưa** đồng nghĩa đã chạy thử trên page thật.
- `VERIFIED_LIVE`: đã gọi thật trên page và kết quả khớp tài liệu. *(Hiện chưa có mục nào.)*
- `NOT_SUPPORTED`: tài liệu không có đường chính thức.
- `UNKNOWN`: phải thử trên page thật hoặc hỏi Pancake mới biết.

## Cập nhật thử thật lần 1 (17/11/2026, ~20:01 giờ VN)
- Page lớn: `GET /public_api/v2/pages/{id}/conversations?fields=id,updated_at` → **thành công**, trả 60 hội thoại. Chỉ xin `id` và `updated_at`, không đọc nội dung. ⇒ Mục 2, 3 chuyển sang `VERIFIED_LIVE`.
- **Mục 7 đã rõ**: `updated_at` có dạng `2026-11-17T13:01:04.000000`, **không có múi giờ**, và đang chậm 7 giờ so với giờ VN lúc gọi ⇒ **là giờ UTC**. Khi hiển thị phải cộng 7 giờ (Asia/Ho_Chi_Minh). Lưu nguyên giá trị gốc để audit.
- Page nhỏ: chưa có token.
- **Lật trang hội thoại**: `last_conversation_id` theo tài liệu **quay về đầu sau ~7 trang (420 hội thoại)**. ⇒ Phải đi lùi bằng `since`/`until` (giây, theo `updated_at`): lọc theo mốc thời gian hoạt động đúng.
- **Lật trang tin nhắn**: `current_count` = 0, 30, 60… mỗi lần trả 30 tin, mới → cũ, không trùng (thử trên hội thoại 3.616 tin). ⇒ Mục 5 `VERIFIED_LIVE`.
- **Người gửi**: trong `from` có `uid` (mã nhân viên) và `admin_name`; **không thấy trường `admin_id`** như tài liệu mô tả. Có `ai_generated`, không thấy `is_automated`. ⇒ Mục 6 `VERIFIED_LIVE` (dùng `uid`).

## Bảng kết luận

| # | Khả năng cần cho Copilot | Trạng thái | Căn cứ / ghi chú |
|---|---|---|---|
| 1 | Domain team đang dùng | `VERIFIED_LIVE (ảnh)` | Ảnh ref cho thấy GV dùng `pancake.vn/<page-slug>`. API công khai nằm ở `pages.fm/api/...` (domain khác UI). |
| 2 | Xác thực | `VERIFIED_DOC` | Có hai token, cả hai đi **trong query string** (không qua header). `access_token` (user) sống tối đa 90 ngày. `page_access_token` **không hết hạn**, chỉ mất hiệu lực khi bị xoá hoặc tạo lại. ⇒ Token chỉ nằm ở backend, cấm đưa vào extension. Log phải che query string. |
| 3 | Liệt kê hội thoại | `VERIFIED_DOC` | `GET /public_api/v2/pages/{page_id}/conversations`. Mỗi lần 60 hội thoại, phân trang bằng `last_conversation_id`. Lọc được theo `tags`, `type`, `since/until`. Có `unread_first`, `order_by=inserted_at\|updated_at` và `fields=` để giới hạn trường. |
| 4 | Lọc theo tag HỌC VIÊN | `VERIFIED_DOC` | Có tham số `tags` (danh sách tag ID, phân tách bằng dấu phẩy). Tag ID lấy qua `GET /pages/{page_id}/tags`. |
| 5 | Đọc tin nhắn | `VERIFIED_DOC` | `GET /public_api/v1/pages/{page_id}/conversations/{id}/messages`. Mỗi lần 30 tin, xếp **mới → cũ**, lùi tiếp bằng `current_count`. Muốn có lịch sử dài thì phải gọi lặp nhiều trang. |
| 6 | Biết GV nào viết tin | `VERIFIED_DOC` | `message.from` có `admin_id`, `admin_name`, `uid` (khi staff gửi), cùng cờ `ai_generated` và `is_automated`. ⇒ OPEN-02 nghiêng về khả thi. Vẫn cần thử thật xem có điền đủ cho mọi tin không. |
| 7 | Timestamp | `VERIFIED_DOC` | `inserted_at` dạng date-time, ví dụ trong tài liệu không có offset (`2024-12-25T11:06:07.000000`). ⇒ **Phải thử thật** để biết là UTC hay giờ VN trước khi chuẩn hoá. |
| 8 | Media / clip | `VERIFIED_DOC` (chỉ metadata) | `attachments[]` có `type` (photo/video/sticker/template/system_message), `url`, `id`. Có URL **không** có nghĩa là đã xem: giữ nguyên `media_verified=false`. |
| 9 | Đọc Note khách hàng | `VERIFIED_DOC` | `page_customer.notes` trả về trong conversations, lấy qua `fields=page_customer{notes{message,...}}`. Thêm/sửa/xoá Note có API riêng, nhưng **M0–M2 không dùng**. |
| 10 | Danh sách nhân sự | `VERIFIED_DOC` | `GET /pages/{page_id}/users`. Dùng để map `admin_id` sang GV. |
| 11 | Webhook tin nhắn Inbox | `VERIFIED_DOC` | Có webhook `messaging` và `conversation` (khi assign, đổi tag, đọc...). Admin page phải đăng ký URL trong mục Cài đặt → Công cụ. Pancake tự **suspend** webhook nếu lỗi nhiều. ⇒ OPEN-03: dùng webhook kèm polling dự phòng. **Đăng ký webhook là thay đổi cấu hình page**, cần ông duyệt riêng. |
| 12 | Rate limit | `VERIFIED_DOC` | 5 request/giây/page, vượt thì trả `429`. Cần bộ điều tốc theo page và backoff. |
| 13 | Gửi tin | `VERIFIED_DOC`, **TẮT** | Có `POST .../messages`. Tài liệu **không** nói về idempotency key ⇒ nguy cơ gửi trùng khi timeout. Theo spec: `auto_send=false`, chỉ copy vào ô soạn. Không thử trên page thật. |
| 14 | SDK nhúng chính thức vào Inbox | `NOT_SUPPORTED` | OpenAPI không có embed hay SDK cho UI Inbox ⇒ OPEN-01: dùng **Chrome extension** (đúng như hướng ông chọn). |
| 15 | Ghi vào ô soạn tin bằng API | `NOT_SUPPORTED` | Không có endpoint cho bản nháp. Extension sẽ chèn text vào ô soạn trên giao diện (GV tự bấm gửi), hoặc copy vào clipboard làm fallback. |
| 16 | Biết case nào đang mở | `UNKNOWN` | Phải xem URL/DOM của `pancake.vn` khi mở case. Cần ông cho tôi xem trên trình duyệt. |
| 17 | Snapshot thứ tự danh sách như trên UI | `UNKNOWN` → nhiều khả năng **NOT_SUPPORTED qua API** | API có sort/filter, nhưng **không** bảo đảm trùng với bộ lọc và thứ tự GV đang thấy. ⇒ OPEN-09: Behavior QAQC (M5) phải lấy snapshot từ DOM của extension. Đến lúc đó **chưa bật kết luận**. |
| 18 | Phân quyền nhiều GV | `UNKNOWN` | Token gắn với page, không gắn với từng GV ⇒ backend phải tự làm RBAC. Định danh GV trên extension cần cơ chế đăng nhập riêng. |

## Kết luận cho MVP

1. **Kiến trúc khả thi:** Chrome extension (panel mỏng nằm dưới ô Note) ↔ backend của mình ↔ Pancake Public API (chỉ đọc). Token chỉ nằm ở backend.
2. **M1 (AI Context) làm được bằng API công khai:** đủ dữ liệu để lấy tin nhắn, người gửi là staff, media metadata và Note.
3. **Chưa làm được bằng API:** ghi vào ô soạn, biết case đang mở, thứ tự danh sách trên UI. Ba việc này phụ thuộc DOM nên cần khảo sát trực tiếp trên `pancake.vn`.
4. **Bước tiếp theo cần ông:**
   - Tạo `page_access_token` (Cài đặt → Công cụ) và tự dán vào file `.env` ở máy. **Không** dán vào chat.
   - Cho phép chạy **một** lệnh đọc thử `GET conversations?fields=id,updated_at&...` (không lấy nội dung tin) để chuyển các mục từ `VERIFIED_DOC` sang `VERIFIED_LIVE`.

## Rủi ro đã ghi nhận

- `page_access_token` không hết hạn mà lại đi qua query string ⇒ nếu log URL là lộ token vĩnh viễn. Bắt buộc che token trong logger và phải có quy trình tạo lại token khi nghi bị lộ.
- Page thật: mọi fixture và log **phải** được ẩn danh. Cấm commit dữ liệu thật.
- Spec Pancake có đoạn văn bản hướng dẫn riêng cho AI assistant. Tôi chỉ coi đó là mô tả tài liệu, **không** làm theo.
