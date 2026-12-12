# Gộp bản gốc 12/12 vào Hồ sơ học viên

Nguồn: web HỒ SƠ HỌC VIÊN bản gốc (VIBECODE, sửa tới 12/12/2026), các file diff `ho-so-hoc-vien-thu.html`, `nap-ho-so-that.py`, `xuat-the-hv.py`.
Trước lần gộp này bản React chưa có đoạn nào trong 36 đoạn diff.

## Đã làm

| Đoạn bản gốc | Làm ở đâu | Trạng thái |
|---|---|---|
| Luật gói LUAT_GOI / GOI_DS / GOI_MD | `backend/app/ho_so/luat_goi.py` đọc `copilot/data/luat-goi.json` (chép từ VIBECODE); `rules.py` bỏ bảng cứng; `/api/meta` trả gói + gói mặc định; trang Học viên, Tổng quan, Sửa hàng loạt, Hồ sơ mới lấy gói từ API | xong |
| Đồng Hành (DH, khoaDH, dhTai, huy hiệu) | `dong_hanh.py`, `views.py` (lọc "★ Đồng Hành", dòng `dh`, `dongHanh` ở trang học viên), `features/DongHanh.tsx` | xong |
| Hạn kích hoạt tính từ hết hạn khoá cũ (_tuKH, hanKH, tuKHchu) | `kich_hoat.py`, `engine.py` (activation, việc kh, đếm ngược `fromOld`) | xong |
| Khoá mới chưa kích hoạt khi nhắc lần 1 (h._moi, KIEU_KM, doanDau) | `kich_hoat.py`, `engine.py` (`msg.newCourse`), `khoaMoi.ts`, `messages.ts`, `tro-ly/GuiViecCSKH.tsx` | xong |
| Cách xác nhận "học viên tự gửi bài" | `tro_ly.py` CACH | xong |
| Tag Bảo lưu (tagTai, tagDong, hopTag, tháo tag ở đợt) | `tag_bao_luu.py`, `/api/tag-bao-luu`, `features/HopTag.tsx`, Việc hôm nay (nhóm bl), tab Bảo lưu | xong |
| Neo dòng khi danh sách vẽ lại (neoDong) | `features/NeoDong.ts`, dùng ở Việc hôm nay | xong |
| Nhắc trả bài viết lại (Hôm nay/Tồn tách, Tạm ngưng 7/14/30/Ngưng hẳn + Hoàn tác 10 giây, Máy soạn, Câu riêng, Dồn từ đợt nghỉ, Giãn cuối tuần, bỏ khung soạn Gmail) | `features/NhacTraBai.tsx` | xong |
| Quản lý đợt nghỉ nhắc + bảng theo ngày | `features/NtbQuanLy.tsx` | xong |
| Tab Quy trình (CSKH, QL) và Hướng dẫn (GV) | `tabs.ts`, `routes.tsx`, `pages/QuyTrinhPage.tsx`, `pages/HuongDanPage.tsx`, `mucViec.ts` | xong |
| Cảnh báo đồng bộ sheet (dong-bo.json) | `canh_dong_bo.py`, `/api/dong-bo`, `AppLayout.tsx` (chỉ quản lý) | xong |
| CSS dh-huy, qt-*, ntb-tach, ntb-tn | `frontend/src/core/styles/goc.css` (chỉ thêm) | xong |
| xuat-the-hv.py: thẻ có fb, tpk, n1, n2, blg | `read.py` `/api/the-hv` | xong |
| nap-ho-so-that.py: them_dh | đọc danh sách lúc chạy (`dong_hanh.py`) | xong |

## Cấu hình mới (`backend/.env`)

- `LUAT_GOI_FILE`: bỏ trống = `copilot/data/luat-goi.json` trong kho.
- `DONG_HANH_FILE`: không ghi = suy từ `TRO_LY_DIR` (`…/dong-hanh/duoc-len.json`); ghi rỗng = tắt.
- Trợ lý thêm file sống `tag-bao-luu.json`, `dong-bo.json` (đọc trong `TRO_LY_DIR`, không có thì tính năng tự tắt).

## Chưa làm / chưa kiểm

- Không bỏ dòng CSS `.gm-soan` trong `goc.css` (core chỉ được thêm). Không còn chỗ nào dùng.
- Trường `gop` của xuat-the-hv không chép (không thấy chỗ dùng).
- Đồng Hành: bản gốc có danh sách mã giả khi không có dữ liệu; ở đây không có (chỉ dùng dữ liệu thật).
- Chưa thử với tiện ích Trợ lý thật trên Pancake: Máy soạn, Tạm ngưng/Hoàn tác, Chốt lượt, Khai đợt nghỉ. Chỉ kiểm kiểu và build.
- Chưa mở giao diện trên trình duyệt (không được chạy lại cổng 3000/8000).

## Kiểm

- `pytest`: 9 bài thử mới (`tests/test_luat_12_12.py`) đều qua: 20W = 168 ngày, 12W = 98, 8W = 56 (tính cả ngày tặng).
- `tsc --noEmit`, `eslint` các file mới/sửa: không lỗi. `vite build` ra thư mục nháp: được.
- Gọi API bằng TestClient (người dùng giả, chỉ in số đếm): meta, tasks, students (lọc Đồng Hành), trang học viên, overview, the-hv, tag-bao-luu, dong-bo, nhac-tra-bai đều trả 200.
