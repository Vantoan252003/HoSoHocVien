# Gửi thư bằng thayminhpiano@gmail.com – Apps Script (01/12)

Dùng cho học viên nhắn Messenger không tới (khoá Facebook, mất tài khoản). CSKH soạn trên web Hồ sơ,
**duyệt 2 lần**, máy chủ Trợ lý mới gọi script này gửi đi. Script chạy bằng tài khoản thayminhpiano:
chạy bằng tài khoản khác thì từ chối. Mỗi lệnh chỉ gửi một lần. "hoiAm" chỉ trả ngày + số thư học viên trả lời.

Đưa lên (một lần, thầy đăng nhập thayminhpiano):
1. `sh lam-bi-mat.sh`
2. `clasp login --user thayminhpiano` (thầy chọn đúng tài khoản thayminhpiano, bấm Allow)
3. `clasp --user thayminhpiano create --type standalone --title "Gửi thư học viên"` rồi `clasp --user thayminhpiano push --force`
4. Thầy mở trình sửa (`clasp --user thayminhpiano open-script`), chạy hàm `thuKetNoi`, bấm **Allow** (quyền Gmail).
5. `clasp --user thayminhpiano create-deployment` → chép đường `/exec` vào `copilot/data-private/gui-thu/dia-chi.txt`.

Lưu ý (01/12): `clasp create-script` GHI ĐÈ appsscript.json bằng bản mặc định (mất dòng webapp ⇒ /exec trả 404). Tạo xong phải ghi lại appsscript.json rồi mới push + deploy. Bản mới triển khai cần vài phút Google mới trả ổn định.

Gỡ: thầy vào myaccount.google.com/permissions (tài khoản thayminhpiano) gỡ "Gửi thư học viên", hoặc xoá `dia-chi.txt`.
