# Quyền xem video – Apps Script (pilot 28/11)

Cấp / gỡ quyền **người xem** trên các bản khoá học NLCB (7th: NLCB-33…40; 8th "NLCB 2026": theo Grade).
Chạy bằng tài khoản Thầy Minh. Máy chủ Trợ lý gọi vào, có chữ ký HMAC.

Khoá an toàn đợt thử: chỉ nhận Gmail trong `CHI_GMAIL_`; chỉ đụng quyền `reader`; mọi lệnh có "xem trước".

Đưa lên (một lần):
1. `sh lam-bi-mat.sh "gmail-thu-1,gmail-thu-2"`
2. `clasp create --type standalone --title "Quyền video khoá học"` rồi `clasp push --force`
3. Thầy mở trình sửa, chạy hàm `thuKetNoi`, bấm **Allow** (cấp quyền Drive) — chỉ thầy làm được.
4. `clasp deploy` → chép đường `/exec` vào `copilot/data-private/quyen-video/dia-chi.txt`.

Đổi danh sách Gmail thử: chạy lại bước 1, `clasp push --force`, `clasp update-deployment <id>`.
