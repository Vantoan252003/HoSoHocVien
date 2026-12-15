# Thợ quét đêm M1 — BẢO LƯU (cất 15/12/2026, BAN CHỈ HUY M3->M1)

> Lệnh thầy 13/12: "tạm thời M1 unreachable, chờ tôi về với M1 rồi tính. Việc này bảo lưu".
> Đây là bản cất giữ. **Mã này CHƯA nối vào cây git và không chạy được ở chỗ này.**

## Có gì
Đây là mã thợ quét đêm, làm xong P0 ngày 06/12. Nó nằm ở bản đang chạy `van-hanh/copilot`, chép nguyên văn sang đây, giữ nguyên cấu trúc thư mục:

| File | Việc |
|---|---|
| `server/lam-the.mjs` | Phần làm thẻ, tách từ `server.mjs` của bản đang chạy ngày 06/12 |
| `server/tho-quet.mjs` | Thợ quét. Chỉ chạy trên M1, chỉ đọc Pancake, không mở cổng. Hết giờ thì ghi báo cáo sáng và tự gói kết quả lên iCloud |
| `scripts/tho-quet/` | Các lệnh `goi-ma`, `goi-du-lieu`, `mo-goi`, `goi-ket-qua`, `nhan-ket-qua` (chung.mjs, luat.mjs, lenh.mjs, chay-dem.sh) |
| `tests/tho-quet.test.mjs` | 9 bài kiểm. Ngày 06/12, chạy trong bản đang chạy thì đạt 118/118 |

Kế hoạch và tiến độ nằm ở iCloud: `doi-may/KE-HOACH-THO-QUET.md` và `doi-may/tho-quet/P0-XONG-cho-M1.md`. P1 (chạy thử trên M1, trần $3) và P2 (chuyển hẳn) vẫn chờ thầy duyệt.

## Vì sao không đặt vào `server/`
- `server.mjs` của git giữ phần làm thẻ ngay bên trong, kèm các luật mới hơn và phần của Dũng. `server.mjs` của git không có `lam-the.mjs`.
- Đặt `lam-the.mjs` bản 06/12 vào `server/` thì sẽ có hai bản luật làm thẻ lệch nhau.

## Khi thầy về M1 và mở lại
1. **Đừng dùng `server/lam-the.mjs` ở đây làm luật.** Tách lại phần làm thẻ từ `server.mjs` của git lúc đó, theo đúng cách đã tách ngày 06/12, để máy chủ và thợ quét dùng chung một bản.
2. Đặt `tho-quet.mjs`, `scripts/tho-quet/`, `tests/tho-quet.test.mjs` về đúng chỗ, rồi chạy bài kiểm.
3. **Sửa trước khi gói dữ liệu:** `chung.mjs` (hàm `dsFile`) bỏ qua lối tắt. Từ 13/12, `data-private` là lối tắt sang kho HoSoHocVien (xem bộ nhớ `data-private-doi-sang-ho-so`).
4. Kho tin chung (`copilot/kho-tin/`) cũng đọc Pancake trên M1. Hướng đã thống nhất:
   - quét đêm thẻ lấy tin từ kho tin, không tự đọc Pancake;
   - thợ quét chỉ còn phần AI;
   - hai bên tính chung trần lượt gọi và giờ chạy.
5. Thứ tự mở lại phía M1 ghi ở `copilot/kho-tin/THIET-KE.md` (đầu file) và bộ nhớ `m1-bao-luu-kho-tin`.
