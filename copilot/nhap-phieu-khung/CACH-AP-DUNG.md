# Máy viết phiếu cuối khoá theo khung hiện tại

Chat GIÁO VIÊN (SỞ GIÁO DỤC) soạn tối 14/12/2026. BÍ THƯ nối vào máy chủ lúc 22:46 cùng tối. Từ 15/12, SỞ GIÁO DỤC giữ phần này.

Lời thầy 14/12: "bảng đánh giá tiến độ, ông cho nó đi theo framework hiện tại đi… Cái phần Assessment details tôi muốn giữ lại y format như vậy luôn, có thì đánh dấu tick."

## Các file

| File | Việc |
|---|---|
| `phieu-khung.mjs` | Lọc tin, câu hỏi cho AI, kiểm câu trích, quyết tick, dựng HTML. Không đọc Pancake, không gọi AI. |
| `phieu-khung-may.mjs` | Đọc Pancake (chỉ đọc), gọi AI, in PDF A4 và ảnh từng trang, ghi file căn cứ. |
| `mau-danh-gia.json` | Chữ phần Assessment details của mẫu 1A, 1B, 1C. |
| `kieu.css` | Kiểu trang. |
| `../server/phieu-danh-gia.mjs` | Lịch chạy, gọi `vietKhungMoi`, ghi `ds.json` và `moi.json`. |
| `../lib/tra-bai-kem.mjs` | Mức trả bài kém (`nhipKhoa`), SỞ Y TẾ giữ. |
| `../tests/phieu-khung.test.mjs` | Bài kiểm, chỉ dùng dữ liệu giả. |

## Phiếu ra sao

- Khung lần 10, hai trang A4. Phần Assessment details theo đúng mẫu của thầy: chữ Việt, chữ Anh, thứ tự, hai cột, ô vuông. Mẫu ghi "5 kỹ thuật" mà chỉ có 4 ô thì giữ nguyên.
- Bài đang tập quyết định mẫu: bài học 1–6 dùng 1A, 7–9 dùng 1B, 10–12 dùng 1C. Từ bài học 13 chưa có mẫu nên máy không viết, chỉ ghi lý do.
- AI chỉ trích lời GV. Máy kiểm câu trích có thật trong tin của GV rồi mới tick.
- Tick khi GV đã công nhận và sau đó không nhắc lại lỗi. GV không nhắc lần nào thì để trống.
- Bài chỉ được ghi khi tên bài (hay số trang) có thật trong hội thoại. GV không nêu tên bài trong khoá thì máy lấy bài GV giao gần nhất trước khoá; không có nữa thì máy không viết.
- Căn cứ nằm ở `data-private/phieu-danh-gia/<mã>-can-cu.md`, không in lên phiếu.
- Không có thư, không xưng hô.
- Trả bài kém thì không làm phiếu, không gọi AI (mức ở `lib/tra-bai-kem.mjs`).

## Máy làm gì

- 7–22h, mỗi 30 phút, viết phiếu cho khoá còn 1 ngày hoặc hết hôm nay.
- Ghi phiếu vào `phieu/<mã>-moi.*` và `moi.json`, ghi `khung: 3` vào `ds.json`. Không viết được thì ghi lý do, không gọi AI lại cho mã đó.
- Phiếu khung cũ giữ nguyên file, web không hiện.
- Phiếu mới mang cờ `thu: true`: web hiện để soát, Trợ lý **chưa** đưa cho CSKH gửi. Bỏ cờ này (cuối `phieu-khung-may.mjs`) chỉ khi thầy cho gửi thật.

## Tắt khung này

Trả `server/phieu-danh-gia.mjs` về bản trước 14/12 (gọi `viet` thay `vietMoi`, `phieuCo` không xét `khung`), bỏ `skip` ở bài kiểm lá thư trong `tests/xung-ho-the.test.mjs`, rồi nhờ BÍ THƯ khởi động lại. Phiếu đã viết không bị đụng.

## Chi phí và giới hạn

Thử trên 5 khoá thật tối 14/12: mỗi phiếu $0,026–0,063, trung bình $0,046 (khung cũ khoảng $0,04), 23–273 giây. Khoá học lâu, nhiều clip thì tốn hơn. 31 ngày sau 14/12 có 218 khoá hết hạn, ước khoảng $10.

- Máy chỉ đọc chữ, không xem clip. Phiếu in ra vẫn cần người soát.
- Cùng một khoá chạy hai lần, AI có thể trích thêm hay bớt vài câu, nên ô tick có thể đổi.
- GV ít nhắc lỗi tay, pedal, biểu cảm nên phiếu thường trống nhiều ô ở các phần này.
- Khoá học rất ít thì phiếu mỏng (0 bài hoàn thành, nhiều ngày một clip). Nên có người xem trước khi gửi loại này.
