# Hồ sơ học viên

Bản viết lại của file `Ho-so-hoc-vien-DU-LIEU-THAT.html` (một file 6 MB). Một repo, hai phần chạy riêng: `backend/` (API) và `frontend/` (giao diện).

| Phần | Dùng gì | Ở đâu |
|---|---|---|
| Kho dữ liệu | MySQL 8.4 (chạy ngầm, không có giao diện) | `~/.local/var/mysql/` |
| Máy chủ API | Python 3.12 + FastAPI (chỉ API, cổng 8000) | `backend/` |
| Giao diện | React + Mantine + Vite (cổng 3000, dev 5173) | `frontend/` |

Dữ liệu là **dữ liệu thật của học viên**: chỉ nằm trong MySQL trên máy này. Repo chỉ chứa code; `.env`, mã đăng nhập, file sao lưu đã bị chặn trong `.gitignore`.

## Chạy hằng ngày

```bash
./scripts/chay.sh
```

Lệnh này bật MySQL, backend và giao diện. Mở http://127.0.0.1:3000 rồi nhập mã 6 số. Tắt: bấm `Ctrl+C`. Tắt cả MySQL: `./scripts/dung-mysql.sh`.

### Máy mới (sau khi lấy code từ git)

```bash
cp backend/.env.example backend/.env     # điền mật khẩu MySQL, SECRET_KEY
cd backend && uv sync && cd ..
cd frontend && npm install && cd ..
```

### Chạy từng phần riêng

```bash
cd backend && uv run uvicorn app.main:app --reload --port 8000
```

```bash
cd frontend && npm run dev
```

Giao diện gọi `/api`, Vite chuyển tiếp sang `API_PROXY` (mặc định http://127.0.0.1:8000). Đưa giao diện lên chỗ khác: build với `VITE_API_URL=https://địa-chỉ-api npm run build` và thêm địa chỉ giao diện vào `CORS_ORIGINS` của backend. Xem `frontend/.env.example`, `backend/.env.example`.

## Mã đăng nhập

- Mã của từng người nằm trong `backend/ma-dang-nhap.txt` (tạo lúc nạp dữ liệu). Gửi riêng cho từng người rồi **xoá file này**.
- Máy chỉ giữ mã ở dạng mã hoá. Ai quên mã: quản lý vào tab **Nhân sự** → **Cấp mã mới**.
- Sai 5 lần liền thì khoá 15 phút.

## Vai và các tab

| Vai | Tab |
|---|---|
| CSKH | Việc hôm nay · Tổng quan · Hồ sơ mới · Học viên |
| Giáo viên | Hồ sơ mới · Bảo lưu · Học viên |
| Sales | Hồ sơ mới · Học viên |
| Quản lý | Chờ duyệt · Cộng ngày · Hồ sơ mới · Học viên · Tổng quan · Nhân sự (và xem thử giao diện của vai khác ở menu tên) |

Nút ‹ › cạnh ngày trên cùng để xem thử một ngày khác (chỉ để xem, không đổi ngày thật). Tắt nút này: đặt `ALLOW_DATE_TRAVEL=false` trong `backend/.env`.

## Sao lưu

```bash
./scripts/sao-luu.sh
```

Ra một file trong `sao-luu/`.

## Nạp lại dữ liệu từ file HTML cũ

Việc này **xoá sạch** dữ liệu đang có (kể cả những gì đã sửa trên web) rồi nạp lại từ file HTML. Mã đăng nhập cũng được tạo lại. Nên sao lưu trước.

```bash
cd backend && uv run python -m scripts.import_html "/đường/dẫn/Ho-so-hoc-vien-DU-LIEU-THAT.html" --reset
```

## Cho người sửa code

- Chạy kiểu đang sửa (tự tải lại cả hai phần): `./scripts/chay.sh dev` rồi mở http://127.0.0.1:5173
- Danh sách API tự sinh: http://127.0.0.1:8000/docs
- `./scripts/chay.sh` tự build lại giao diện khi code giao diện mới hơn bản đã build.

```
backend/app/
  models.py          các bảng MySQL
  domain/rules.py    luật: gói 20W/12W/8W, 90 ngày bảo lưu, hạn kích hoạt 6 tháng…
  domain/engine.py   tính trạng thái, ngày hết hạn, việc nhắc, gia hạn, quyền video
  domain/checks.py   kiểm tra trước khi lưu (hồ sơ mới, sửa, bảo lưu, cộng ngày…)
  domain/views.py    gom dữ liệu cho từng trang
  domain/tro_ly.py   nối Trợ lý (chỉ đọc file .json của máy chủ Trợ lý)
  routers/           API: auth (đăng nhập), read (xem), write (ghi)
backend/scripts/import_html.py   nạp dữ liệu từ file HTML cũ
frontend/src/
  pages/             mỗi tab một file
  features/          hộp soạn tin, các hộp sửa/bảo lưu/cộng ngày
  lib/messages.ts    soạn tin nhắn mẫu theo phím tắt Pancake
```

Mật khẩu MySQL (root và tài khoản `hoso`) ở `~/.local/var/mysql/mat-khau.txt`.
