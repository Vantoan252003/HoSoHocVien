# Hồ sơ học viên · Đăng ký ca

Bản viết lại của file `Ho-so-hoc-vien-DU-LIEU-THAT.html` (một file 6 MB) và `dang-ky-ca-mo-phong.html`. Hai công cụ trong cùng một web, đăng nhập một lần: bấm **Đăng ký ca →** / **Hồ sơ học viên →** trên thanh trên để chuyển qua lại (Đăng ký ca ở địa chỉ `/dang-ky-ca`). Một repo, hai phần chạy riêng: `backend/` (API) và `frontend/` (giao diện).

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
- Bản thử: đặt `HIEN_MA_THU=true` trong `backend/.env` thì màn đăng nhập (Hồ sơ và Đăng ký ca) có ô "Bản thử: mã của từng người" như bản gốc, lấy mã từ `backend/ma-dang-nhap.txt` (chỉ hiện mã còn đúng, chỉ trả lời máy này). Bản thật để tắt.

## Vai và các tab

| Vai | Tab |
|---|---|
| CSKH | Việc hôm nay · Tổng quan · Hồ sơ mới · Học viên · Quy trình |
| Giáo viên | Hồ sơ mới · Bảo lưu · Học viên · Hướng dẫn |
| Sales | Hồ sơ mới · Học viên |
| Quản lý | Chờ duyệt · Cộng ngày · Hồ sơ mới · Học viên · Tổng quan · Sản phẩm & giá · Nhân sự · Quy trình CSKH (và xem thử giao diện của vai khác ở menu tên) |

Đăng ký ca (vai riêng, cột "Đăng ký ca" ở tab Nhân sự):

| Vai | Tab |
|---|---|
| GV | Đăng ký · Lịch làm · Kết quả |
| Quản lý | Độ phủ · Đổi giờ · Lịch làm · Kết quả đội · Vi phạm · Cấp bậc · Thẩm quyền · Mã đăng nhập · Nhật ký |

Đủ mọi tab như bản gốc, kèm chọn ava (DiceBear, hiện cả bên Hồ sơ), Hỏi nhanh (phím `/`) và nốt nhạc trôi. Lịch đăng ký, vi phạm, cấp bậc, ghi chú lịch, ava lưu trong MySQL.

Số giờ, WU và sổ cái (tab Kết quả, Lịch làm) lấy từ file sheet tải về, nạp bằng lệnh (chỉ đọc file trên máy, chỉ in số dòng):

```bash
cd backend && .venv/bin/python -m scripts.nap_ca --so-cai "/thư/mục/có/SO_CAI_FINAL_WU_*.xlsx"
```

Bỏ trống `--ca` thì tự tìm file "Đăng ký ca - Team GV*.xlsx" mới nhất. Thêm `--lich` để điền sẵn lịch của sheet cho những tuần chưa ai đăng ký trên web. Chưa nạp lần nào thì tab Kết quả dùng số giả như bản gốc.

Nút ‹ › cạnh ngày trên cùng để xem thử một ngày khác (chỉ để xem, không đổi ngày thật). Tắt nút này: đặt `ALLOW_DATE_TRAVEL=false` trong `backend/.env`.

## Sao lưu

```bash
./scripts/sao-luu.sh
```

Ra một file trong `sao-luu/`. Khôi phục: `./scripts/khoi-phuc.sh <file> --vao <csdl thử>` (hoặc `--that` để đè lên CSDL đang dùng). Chi tiết, kể cả cho VPS: `docs/sao-luu-khoi-phuc-csdl.md`.

## Nạp lại dữ liệu từ file HTML cũ

Việc này **xoá sạch** dữ liệu đang có (kể cả những gì đã sửa trên web) rồi nạp lại từ file HTML. Mã đăng nhập cũng được tạo lại. Nên sao lưu trước.

```bash
cd backend && uv run python -m scripts.import_html "/đường/dẫn/Ho-so-hoc-vien-DU-LIEU-THAT.html" --reset
```

## Cho người sửa code

- Chạy kiểu đang sửa (tự tải lại cả hai phần): `./scripts/chay.sh dev` rồi mở http://127.0.0.1:5173
- Danh sách API tự sinh: http://127.0.0.1:8000/docs
- `./scripts/chay.sh` tự build lại giao diện khi code giao diện mới hơn bản đã build.

Kho chia theo từng phần, mỗi phần một thư mục. Phần dùng chung không biết gì về từng công cụ; mỗi công cụ chỉ dựa vào phần dùng chung, không dựa vào nhau.

```
backend/app/
  core/              DÙNG CHUNG: cấu hình, MySQL, đăng nhập (một mã cho mọi công cụ), nhân sự & mã, nhật ký, dải thông báo, ngày
  ho_so/             HỒ SƠ HỌC VIÊN
    models.py          các bảng của Hồ sơ
    rules.py           luật: 90 ngày bảo lưu, hạn kích hoạt 6 tháng…
    luat_goi.py        luật gói 20W/12W/8W đọc từ file chung copilot/data/luat-goi.json (LUAT_GOI_FILE)
    kich_hoat.py       hạn kích hoạt tính từ hết hạn khoá cũ; nhắc lần 1 khi đã có khoá mới (kiểu A/B)
    dong_hanh.py       huy hiệu "★ Đồng Hành" từ 01/01/2027 (danh sách mã thầy duyệt, DONG_HANH_FILE)
    tag_bao_luu.py     ô "Máy tập gắn, tháo tag Bảo lưu" (chỉ báo, đọc tag-bao-luu.json của Trợ lý)
    canh_dong_bo.py    cảnh báo đồng bộ sheet cho quản lý (dong-bo.json của Trợ lý)
    engine.py          tính trạng thái, ngày hết hạn, việc nhắc, gia hạn, quyền video
    checks.py          kiểm tra trước khi lưu (hồ sơ mới, sửa, bảo lưu, cộng ngày…)
    views.py           gom dữ liệu cho từng trang
    tro_ly.py          nối Trợ lý (chỉ đọc file .json và phiếu đánh giá của máy chủ Trợ lý)
    bot.py             Hỏi nhanh (tra học viên, đếm, chỉ cách làm; không AI)
    read.py / write.py API xem / ghi
  dang_ky_ca/        ĐĂNG KÝ CA
    luat.py            ca, khung giờ, hạn gửi 20:00 Chủ Nhật, xếp người check trình độ
    models.py          các bảng ca_* (tuần đã chốt, lịch từng GV, đổi giờ, thẩm quyền, lượt check)
    api.py             API /api/ca/… (GV: lịch của mình; Quản lý: cả đội, chốt, duyệt, tăng ca)
    them.py            API /api/ca/du-lieu, vi phạm, cấp bậc, ghi chú lịch (tab do bộ máy bản gốc vẽ)
  models_all.py      nạp bảng của mọi phần (thêm một dòng khi có phần mới)
  main.py            gom API của mọi phần
backend/scripts/import_html.py   nạp dữ liệu từ file HTML cũ
backend/scripts/nap_ca.py        nạp số giờ / WU của sheet Đăng ký ca và sổ cái WU
frontend/src/
  core/              DÙNG CHUNG: gọi máy chủ, phiên đăng nhập, khung thanh trên, dải thông báo, ava,
                     ô ngày, CSS gốc, trang đăng nhập, trang Nhân sự & mã, kênh nói chuyện với tiện ích Trợ lý
  ho-so/             HỒ SƠ HỌC VIÊN: tab, thanh trên, trang (pages/: cả Quy trình, Hướng dẫn), hộp sửa, nhắc trả bài
                     (NhacTraBai, NtbQuanLy), Hỏi nhanh, phiếu đánh giá, Drive thật, Đồng Hành, ô tag Bảo lưu, neo dòng (features/),
                     việc gửi tiện ích Trợ lý (tro-ly/), tin nhắn mẫu (messages.ts, khoaMoi.ts)
  dang-ky-ca/        ĐĂNG KÝ CA: CSS gốc riêng (ca.css), luật, khung + thanh trên (CaApp), trang từng tab (pages/)
    goc/may.js         mã bản gốc chép nguyên: Lịch làm, Kết quả, Vi phạm, Cấp bậc, chọn ava, Hỏi nhanh
    goc/ky-luong.js    cấp bậc theo kỳ lương, (a + b) × hệ số từng kỳ, làm tròn WU/giờ như sheet (bản gốc 03/12)
    pages/QuyTrinh.tsx tab Quy trình: hướng dẫn GV / quản lý dùng web (bản gốc 02/12)
  App.tsx            /dang-ky-ca/… → Đăng ký ca, còn lại → Hồ sơ; mỗi bên chỉ gắn CSS gốc của mình
copilot/             TIỆN ÍCH TRỢ LÝ gắn vào Pancake + máy chủ Trợ lý (xem copilot/VE_KHO_NAY.md)
ban-goc/             BẢN GỐC để so (demo/*.html, số liệu giả) + tài liệu cũ; chép lại bằng ./scripts/dong-bo-ban-goc.sh
docs/                đối chiếu với bản gốc, việc cần chốt
```

Mật khẩu MySQL (root và tài khoản `hoso`) ở `~/.local/var/mysql/mat-khau.txt`.
