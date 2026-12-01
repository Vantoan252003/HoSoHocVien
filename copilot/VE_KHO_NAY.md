# Tiện ích Trợ lý trong kho này

Thư mục `copilot/` là **tiện ích Trợ lý gắn vào Pancake** và **máy chủ Trợ lý** (cổng 8787), gộp vào kho HoSoHocVien ngày 01/12/2026, giữ đủ lịch sử sửa từ 17/11.

| Thư mục | Là gì |
|---|---|
| `extension/` | Tiện ích Chrome gắn vào Pancake (khung Trợ lý, nút Gửi tài liệu, chuyển sang Hồ sơ học viên) |
| `server/` | Máy chủ Trợ lý: đọc Pancake, tóm hội thoại, viết nháp, nhắc trả bài, đề xuất bảo lưu |
| `lib/` | Phần dùng chung của máy chủ (gọi AI, đọc cấu hình) |
| `scripts/` | Việc chạy tay: quét Pancake cho Hồ sơ, REF sửa bài, xuất hoá đơn… |
| `apps-script/` | Mã Google Apps Script (sheet Hồ sơ, quyền video) |
| `data/giao-trinh/` | Giáo trình NLCB (không có dữ liệu học viên) |
| `tests/` | Kiểm thử của máy chủ |

## Nơi sửa và nơi chạy

- **Bản đang chạy thật vẫn ở `VIBECODE TEAM SB/copilot`** trên máy thầy: Chrome nạp tiện ích từ đó, máy chủ Trợ lý chạy từ đó.
  Sửa tiện ích thì vẫn sửa ở đó như cũ.
- **Dữ liệu thật** (`data-private/`) và **khoá bí mật** (`bi-mat.local.env`) chỉ nằm bên đó, **không bao giờ vào kho**.
  Trong kho chỉ có `bi-mat.example.env` (mẫu, để trống giá trị).
- Muốn kho có bản mới nhất: `./scripts/dong-bo-copilot.sh` (Claude chạy). Lệnh này chụp lại bản đang chạy rồi kéo vào `copilot/`.
- Khi có máy chủ chung cho cả team thì chuyển hẳn sang chạy từ kho: nạp lại tiện ích trong Chrome từ `copilot/extension/`,
  chạy máy chủ Trợ lý từ `copilot/server/`, chỉ đường tới thư mục dữ liệu thật bằng cấu hình.

## Nối với Hồ sơ học viên bản mới

- Tiện ích nói chuyện với trang web qua `frontend/src/core/tro-ly/` (giữ đúng tên và nội dung tin nhắn như bản gốc).
- Máy chủ API đọc các file `.json` máy chủ Trợ lý ghi (`backend/app/ho_so/tro_ly.py`, chỉ đọc).
