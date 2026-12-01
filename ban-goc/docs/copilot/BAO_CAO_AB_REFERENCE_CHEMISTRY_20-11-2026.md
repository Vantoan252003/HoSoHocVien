# Thử nghiệm A/B Contrastive Reference cho Chemistry (20/11/2026)

## Thiết kế (khoá trước khi chạy)
- **Bản A:** AI cộng luật v0.5 (`scripts/chemistry-luat-v05.txt`). Khoá 19/11 17:47 UTC, sha256 bfbe58cd…
- **Bản B:** bản A cộng 15 Reference đối chiếu từ bộ hiệu chuẩn. Cả 15 Reference đều được founder duyệt hoặc viết lại trước khi khoá. Khoá 19/11 18:38 UTC, sha256 3c5bdf4b…
- **Bộ chấm:** 36 ca chính của blind đợt 1, bỏ #11 (không phải học viên) và #32 (dữ liệu thiếu).
  - Bộ này **đã nhiễm**, vì tôi đã thấy nhãn. Vì vậy kết quả chỉ dùng để **so A với B**, không dùng để nghiệm thu.
- **Model:** nghi/gpt-6.1-sol. Chi phí: A khoảng $1.18, B khoảng $1.45.

## Luật quyết định (khoá trước)
- B khớp hơn A từ 3 ca trở lên ⇒ làm Reference.
- Chênh 2 ca ⇒ chỉ thêm 2–3 cặp đối chiếu vào framework.
- Chênh ≤ 1 ca hoặc B kém hơn ⇒ **bỏ Reference, đi blind đợt 2 bằng bản A.**

## Kết quả

| | Khớp | ⚪ | Lỗi định dạng | 🔴→🟢 | 🔴→🟡 | 🟡→🟢 | 🟢→🟡 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Code v0.4 (blind đợt 1) | 22/36 (61%) | – | – | 0 | 0 | 9 | 1 |
| **Bản A** | **23/36 (64%)** | 0 | 0 | 0 | 0 | 9 | 4 |
| Bản B | 21/36 (58%) | 2 | 2 | 0 | 0 | 10 | 1 |

Hàng là nhãn founder, cột là màu AI chấm.

**Ma trận bản A**

| Founder \ AI | xanh | vàng | đỏ |
|---|---:|---:|---:|
| xanh | 10 | 4 | 0 |
| vàng | 9 | 10 | 0 |
| đỏ | 0 | 0 | 3 |

**Ma trận bản B**

| Founder \ AI | xanh | vàng | đỏ | ⚪ |
|---|---:|---:|---:|---:|
| xanh | 12 | 1 | 0 | 0 |
| vàng | 10 | 6 | 0 | 2 |
| đỏ | 0 | 0 | 3 | 0 |

Bản B còn 2 ca lỗi định dạng JSON. Giả sử cả 2 ca này đều khớp thì B cũng chỉ bằng A, chênh 0 ca. **Kết luận theo luật đã khoá: bỏ Reference, đi blind đợt 2 bằng bản A.**

## Đọc kết quả
- Đỏ ổn định ở cả hai bản: bắt đủ 3/3 đỏ, 0 đỏ giả. Đây vẫn là các ca đã gán lại, không phải đỏ mới.
- **Lỗi lớn nhất vẫn là vàng bị chấm thành xanh:** 9/19 ca ở bản A và 10/19 ở bản B. AI vẫn đọc lịch sự và emoji thành thân mật, dù luật đã ghi rõ "đọc chất, không đếm lượng".
- Reference làm AI **nghiêng về xanh hơn**: B bắt xanh tốt hơn (12/13), nhưng đẩy thêm vàng sang xanh. Có thể là do 5/15 Reference là ca xanh có nhiều phàn nàn ("phàn nàn mà còn thiện chí thì vẫn xanh"), khiến AI nới tay.
- So với code v0.4, bản A chỉ hơn 1 ca. AI đọc chữ chưa giải được bài toán vàng/xanh.

## Việc tiếp theo (đề xuất)
1. Trước blind đợt 2, phân loại 13 lỗi của bản A theo 5 nguyên nhân mà cố vấn đã nêu.
2. Riêng vàng → xanh: cân nhắc cho phép thử gốc ("chỉ ra câu personal thầy có thể nói") trở thành **điều kiện bắt buộc có trích dẫn**. Ca nào AI không trích được tin gốc chứa chất liệu riêng thì hạ về vàng bằng code.
3. Khi founder phân xử lại các ca lệch, trộn thêm số ca khớp bằng số ca lệch, theo đúng §11.
