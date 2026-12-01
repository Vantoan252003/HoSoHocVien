# DỰ THẢO — Bước 2: Giao diện Soạn trả lời ghép khối theo từng việc

> **TRẠNG THÁI: BẢO LƯU — CHỜ QUẢN LÝ QUYẾT. KHÔNG TRIỂN KHAI KHI CHƯA CÓ QUYẾT ĐỊNH.**
> Lập ngày 18/11/2026. Quản lý yêu cầu giữ nguyên dự thảo này để cân nhắc, không được quên.
> Bản phác trực quan: [du-thao-buoc2-phac.html](du-thao-buoc2-phac.html) (mở bằng trình duyệt).

## Ý kiến quản lý ngày 18/11/2026

| Mục | Nội dung | Ý kiến quản lý |
|---|---|---|
| 1 | Bố cục chung: hàng nút "Việc phiên này" + các khối xếp chồng theo việc | **Đang cân nhắc** |
| 2 | Khối Tâm sự có 3 nút ý định "Động viên / Giảm tải / Hỏi thêm" | **Chưa ổn** |
| 3 | Khối Xử lý vấn đề có 3 trạng thái "Đã xong / Đã bàn giao / Đang kiểm tra" | **Chưa ổn** |

Chưa rõ lý do "chưa ổn" ở mục 2 và 3 — chờ quản lý nêu khi quyết.

## Bối cảnh

- Bước 1 (đã làm, DL-021, commit `b9b3f60`): bộ phân loại trả **danh sách việc** theo 7 nhóm Quy cách V1.0, tách luồng Giải đáp / Xử lý vấn đề, code áp luật đã khóa (BL-02, SB-03, GD-01, GD-03, RR-03, CK-02). Khung hiện dòng "Cần làm".
- Bước 2 (dự thảo này): đổi giao diện tab Soạn trả lời cho khớp với danh sách việc.
- Bước 3 (chưa làm): ghi nhận mỗi phiên vào máy (nhóm, luồng, trạng thái, tóm tắt) — làm cùng hoặc sau bước 2.

## Nội dung dự thảo

1. **Ô "Phiên này" (thả xuống, chuỗi ghép sẵn) thay bằng hàng nút "Việc phiên này"**, chọn được nhiều việc theo 7 nhóm; Giải đáp và Xử lý vấn đề là hai nút riêng. Trợ lý chọn sẵn theo dòng "Cần làm"; thầy bấm ✕ để bỏ, "+ Thêm việc" để thêm. Chọn Bảo lưu khi đang có Tâm sự thì nhắc BL-02.
2. **Mỗi việc một khối, nhãn màu riêng**: Sửa bài xanh dương, Xử lý vấn đề cam, Tâm sự hồng, Giải đáp tím. Thứ tự: Tâm sự → Sửa bài → Giải đáp / Xử lý → việc phụ. Một nút "Viết câu trả lời" chung.
3. **Dòng nền xám trong khối = AI kể lại đúng điều học viên nói** kèm ngày giờ; không gợi ý bước xử lý (DL-019).
4. **Khối Sửa bài**: giữ nguyên như hiện nay.
5. **Khối Xử lý vấn đề**: trạng thái (Đã xong / Đã bàn giao → ô "Bàn giao cho ai" / Đang kiểm tra → ô "Hẹn báo lại khi nào"), ô "Thầy đã làm gì". Luật kiểm mới: trạng thái chưa xong mà nháp viết "đã xong" ⇒ ✗. Căn cứ GD-04. *(Quản lý: chưa ổn.)*
6. **Khối Giải đáp**: AI tóm câu hỏi; ô "Thầy trả lời" bắt buộc, AI chỉ diễn đạt lại.
7. **Khối Tâm sự**: AI kể lại điều HV chia sẻ (thái độ dùng "có vẻ"); nút ý định "Động viên / Giảm tải / Hỏi thêm"; ô "Ý chính". *(Quản lý: chưa ổn.)*
8. **Bảo lưu, Gửi tài liệu, Râu ria**: một ô "Ý chính" (SOP chưa ban hành). **Check trình độ**: chờ quản lý mô tả quy trình (học viên gửi gì, tiêu chí chấm, kết quả trả ra).

## Phương án thay thế đã nêu cho mục 2

- Bỏ nút ý định, chỉ để một ô gõ tự do "Ý chính thầy muốn nói".

## Việc cần khi quản lý quyết

- Ghi quyết định thành DL mới trong DECISION_LOG.
- Làm bản phác mới nếu quản lý sửa, duyệt lại trước khi code.
- Kiểm thử trên trang giả (dữ liệu giả) và trên Pancake với ca Casey Khuc.
