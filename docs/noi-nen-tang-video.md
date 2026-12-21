# Nối web Hồ sơ ↔ nền tảng video (bản đề xuất 21/12/2026)

Viết cho anh Toàn (IT). Phía Hồ sơ là gốc dữ liệu học viên; nền tảng video làm theo lệnh Hồ sơ gửi sang.
Tài liệu này chỉ có tên API và tên khoá, **không có giá trị khoá, không có dữ liệu học viên** (kho đang công khai trên GitHub).

Anh Toàn sẽ đẩy một file markdown riêng ghi những phần đã có trên admin production. Bên Hồ sơ đọc file đó rồi chỉnh lại tài liệu này cho khớp.

## 0. Đã chốt với IT (21/12)

- Đăng nhập bằng Google, phân quyền theo Gmail. Hệ phân quyền admin do IT viết. Bỏ mã 6 số vì dễ bị dò (brute force).
- Biến `VITE_*`: IT đã giữ kín, không lộ ra trình duyệt. Bên Hồ sơ chỉ cần nhớ: client secret, HMAC secret, khoá DB không bao giờ mang tiền tố `VITE_`.
- VPS không mở public. Đường vào duy nhất là **Cloudflare Tunnel**.
- Tiện ích Trợ lý (đang đăng nhập bằng mã 6 số của web Hồ sơ): IT xử lý sau. Tới lúc đó tiện ích giữ nguyên cách cũ.

## 1. Khoá chung giữa hai bên

- **Mã khoá** (dạng `A98001`) là khoá chính. Một học viên gia hạn có nhiều mã khoá.
- **Gmail** là tên đăng nhập. Học viên đăng nhập bằng đúng Gmail đã đưa, không tự tạo tài khoản, không có mật khẩu.
- Cần IT trả lời: một Gmail có nhiều mã khoá thì là một tài khoản hay nhiều? Bên Hồ sơ đề xuất **một tài khoản theo Gmail, gắn danh sách mã khoá**, hạn xem lấy theo mã khoá còn chạy xa nhất.

## 2. API trên nền tảng (Hồ sơ gọi sang)

| API | Việc | Thân lệnh |
|---|---|---|
| `POST /api/v1/tai-khoan` | Tạo hoặc cập nhật tài khoản khi tạo hồ sơ / gia hạn | `ma_khoa, gmail, ten, goi, ngay_bat_dau, ngay_het_han` |
| `POST /api/v1/tai-khoan/{ma_khoa}/trang-thai` | Đổi trạng thái xem | `trang_thai: mo / khoa_xem / het_han`, `ly_do: bao_luu / tam_dung_no / het_han / ql_mo_lai`, `tu_ngay`, `den_het_ngay` |
| `POST /api/v1/tai-khoan/{ma_khoa}/gia-han` | Đổi ngày hết hạn | `ngay_het_han_moi` |
| `POST /api/v1/tai-khoan/{ma_khoa}/doi-gmail` | Đổi Gmail, giữ lịch sử học | `gmail_cu, gmail_moi` |
| `GET /api/v1/tai-khoan/{ma_khoa}` | Trạng thái hiện tại | |
| `GET /api/v1/tai-khoan?doi-tu=<ISO>` | Tài khoản đổi trạng thái từ mốc giờ đó (Hồ sơ soát lệch mỗi đêm) | |
| `GET /api/v1/tien-do?tu=<ISO>` | Học viên xem bài nào, bao nhiêu %, lần cuối vào | |
| `GET /api/v1/noi-dung` | Danh mục bài, mỗi bài một **mã cố định** (để lộ trình riêng trỏ tới) | |
| `GET /health` | Kiểm sống | |

Ngày gửi dạng `YYYY-MM-DD`, giờ Việt Nam. `den_het_ngay` là ngày cuối còn nghỉ; học lại từ ngày hôm sau.

### Luật nghiệp vụ nền tảng phải giữ (thầy Minh đã chốt)

- **Khoá xem** (bảo lưu, tạm dừng vì nợ học phí): không xoá gì; học viên vẫn vào xem hành trình được, chỉ không xem video.
- **Bảo lưu từ A đến hết B:** Hồ sơ gửi một lần cả hai ngày; nền tảng tự khoá ngày A, tự mở ngày B+1, app báo học viên khi mở lại.
- **Tạm dừng vì nợ học phí:** khoá xem như bảo lưu; chỉ Quản lý bấm mở lại (gửi `ly_do: ql_mo_lai`).
- **Hết hạn không gia hạn:** khoá xem (chờ) 365 ngày rồi tự xoá tài khoản. Gia hạn trong 365 ngày đó ⇒ mở lại tài khoản cũ. Quá 365 ngày ⇒ tạo tài khoản mới.
- Gói Tự học và gói Đồng hành xem nội dung khác nhau thế nào: **chờ IT/thầy chốt**.

### Hai yêu cầu chung

- **Chống trùng:** mọi `POST` có header `Idempotency-Key` (mã sự kiện bên Hồ sơ). Gửi lại cùng khoá thì trả đúng kết quả cũ, không làm hai lần. Hồ sơ sẽ gửi lại khi mạng lỗi.
- **Nhật ký:** mỗi lệnh lưu Gmail người bấm bên Hồ sơ (header `X-Nguoi-Bam`), giờ, trạng thái trước và sau.

## 3. Bảo vệ đường nối (qua Cloudflare Tunnel)

Hai lớp, lớp nào hỏng cũng không vào được:

1. **Cloudflare Access service token** cho đường `/api/v1/*`: Hồ sơ gửi `CF-Access-Client-Id` và `CF-Access-Client-Secret`. Người lạ không qua được Cloudflare.
2. **Chữ ký HMAC-SHA256** trên từng lệnh: header `X-Ky` = HMAC(`timestamp + method + path + body`), header `X-Luc` = timestamp. Lệch quá 5 phút thì từ chối.

## 4. Khoá

Giá trị do IT sinh, giao trực tiếp, **không gửi chat/mail thường, không đưa lên git**. Bản thử và bản thật dùng bộ khoá riêng.

Trên VPS:

| Tên | Dùng cho |
|---|---|
| `HO_SO_HMAC_SECRET` | Kiểm chữ ký lệnh từ Hồ sơ |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Đăng nhập Google |
| `SESSION_SECRET` (hoặc `JWT_SECRET`) | Phiên đăng nhập |
| `ADMIN_GMAILS` | Admin đầu tiên, tránh tự khoá mình ngoài cửa |
| `ALLOWED_ORIGINS` | CORS, chỉ đúng địa chỉ web |
| `DB_*` | Cơ sở dữ liệu |
| `FCM_*` (hoặc khoá push khác) | Nếu app gửi thông báo |

Bên Hồ sơ (máy văn phòng, trong `data-private/`, đã git-ignore):

| Tên | Dùng cho |
|---|---|
| `NEN_TANG_URL` | Địa chỉ Cloudflare của nền tảng (bản thử / bản thật) |
| `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET` | Qua cửa Cloudflare Access |
| `HO_SO_HMAC_SECRET` | Ký lệnh (cùng giá trị với VPS) |

## 5. Còn chờ

- File markdown của IT: phần nào đã có trên admin production.
- Bản thử (sandbox) trên VPS để Hồ sơ thử bằng dữ liệu giả trước.
- Mục 1: một Gmail nhiều mã khoá.
- Mục 2: nội dung Tự học khác Đồng hành.
- Tiện ích Trợ lý đổi sang Google: IT làm sau.
