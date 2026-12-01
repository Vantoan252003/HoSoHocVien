# Sổ hồ sơ học viên – Apps Script (Giai đoạn 1: chỉ xem)

Mã chạy trong file Google Sheet "SỔ HỒ SƠ HỌC VIÊN (web)" trong Drive của Thầy Minh.

| File | Việc |
|---|---|
| `loi.js` | Lõi tính toán (đọc sheet cũ, SĐT Sales, đối chiếu). Thử được trên máy bằng Node. |
| `vo.js` | Chép mỗi đêm 4–5h, ghi các tab của Sổ, đối chiếu, menu "Hồ sơ web", cấp/thu mã 6 số. |
| `web.js` | Trang web: đăng nhập mã 6 số, đọc Sổ, trả về bản web chỉ xem. |
| `dang-nhap.html` | Màn nhập mã. |
| `trang.html` | Bản web, **chép từ `demo/ho-so-hoc-vien-thu.html`** bằng `dong-goi.sh`, không sửa tay. |

Chỉ ĐỌC sheet cũ và Sales LEGATO. Chỉ GHI vào chính file Sổ.

## Cập nhật
```bash
sh copilot/apps-script/ho-so-hoc-vien/dong-goi.sh
```
rồi `clasp push` và triển khai lại (deploy) cùng một bản triển khai để giữ nguyên đường link.

## Đã đưa lên (27/11/2026, tài khoản hoangminhthomas)
- Sổ: https://docs.google.com/spreadsheets/d/17hvurLAu33xVEsLkNHrin_4TNDkAuE-unzBK7VhFByI/edit
- Mã Apps Script: https://script.google.com/d/1GpsrOeKX-XxN0FhI1y6shS3BzuOx3edi_c2BMvdAs7Y_SrFo78NxnM06/edit
- Trang web (bản triển khai cố định): https://script.google.com/macros/s/AKfycbyiJDwhevOxL35EG2pz9E2fhuHvhfWJFQVGo3sEaidRCHDZVWdK4a5D2hkOLDK62xgzOQ/exec

Cập nhật mà giữ nguyên link:
```bash
C="$HOME/.local/clasp/node_modules/.bin/clasp"; PATH="$HOME/.local/node/bin:$PATH" "$C" push --force && PATH="$HOME/.local/node/bin:$PATH" "$C" update-deployment AKfycbyiJDwhevOxL35EG2pz9E2fhuHvhfWJFQVGo3sEaidRCHDZVWdK4a5D2hkOLDK62xgzOQ
```
Lưu ý: `clasp create-script` ghi đè appsscript.json bằng bản mặc định (múi giờ New York); bản trong thư mục này mới đúng.
- File tình trạng (chỉ số đếm + mã khoá ca lệch, để đọc khi hỏi tiến độ): https://docs.google.com/spreadsheets/d/1niMTpkdY8njliJ4BdRXld-euh1QM2ufElTtCQyVkOSs/edit
