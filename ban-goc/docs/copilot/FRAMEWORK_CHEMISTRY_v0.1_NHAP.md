# FRAMEWORK PHÂN BIỆT CHEMISTRY — v0.1 (BẢN NHÁP, CHỜ QUẢN LÝ DUYỆT)

> **Trạng thái:** nháp ngày 19/11/2026, soạn từ lời mô tả của quản lý trong phiên làm việc cùng ngày. **Chưa ban hành, chưa đưa vào Copilot.**
> **Vì sao cần văn bản này:** tài liệu Giới thiệu SOP dẫn "xem tiêu chuẩn Chemistry tại Framework QAQC", nhưng Framework QAQC chính thức chưa tồn tại (DECISION_LOG C-13). Tiêu chí Chemistry hiện chỉ là hiểu ngầm, truyền miệng trong team (DL-019). Đây là **điểm mù** của bộ vận hành đang thừa kế: Copilot không được tự đặt tiêu chí thay quản lý.
> Mọi chỗ ghi **[CHỜ CHỐT]** là đề xuất của Claude, quản lý sửa hoặc xoá.

---

## 1. Chemistry là gì

**Chemistry là mức độ gắn kết và tin tưởng giữa học viên và thầy, đọc qua cách học viên ĐÁP LẠI thầy.**

- Đo bằng **hành vi phản hồi của học viên**, chủ yếu ở hai thời điểm:
  1. sau khi thầy gửi nhận xét một phiên sửa bài;
  2. khi thầy nhắc trả bài.
- Không đo bằng giọng văn của thầy. Không đo bằng học lực hay tiến độ của học viên.
- Là thuộc tính của **mối quan hệ** tại một thời điểm, có thể lên hoặc xuống theo thời gian.

**Dùng để làm gì:** để thầy (và bản nháp của Copilot) chọn đúng cách nói với học viên này, ở lần nhắn này. Tương ứng tiêu chí **T1 "Nhất quán với Chemistry / các phiên trước"** trong khung chất lượng.

## 2. Ba mức (và một mức "chưa rõ")

### 🟢 XANH: quan hệ ấm
Sau phiên sửa hoặc khi được nhắc trả bài, học viên thường:
- gửi meme, sticker vui (**không tính** sticker LIKE, xem 🔴);
- đối thơ, đối câu ngược lại với thầy;
- cảm ơn rất nhiệt tình (nhiều chữ, cảm thán, emoji);
- tự chia sẻ thêm chuyện cá nhân dù không cần thiết.

### 🟡 VÀNG: đúng mực **[CHỜ CHỐT: định nghĩa do Claude suy ra, quản lý chưa xác nhận]**
- Có đáp lại, lịch sự nhưng ngắn: "dạ em cảm ơn thầy", "vâng ạ", "em gửi bài ạ".
- Không lạnh, không bức xúc, nhưng cũng không chủ động thân thiết.

### 🔴 ĐỎ: quan hệ sứt mẻ hoặc lạnh
- Giữa mình và học viên đã từng "mắc xương", khiến học viên không còn tin tưởng hoàn toàn. Ví dụ: Casey Khuc, phàn nàn lớn ngày 04/08/2026.
- Ít thái độ cầu thị.
- Sau mỗi phiên sửa chỉ xem rồi im, hoặc chỉ gửi **sticker LIKE**.
- Lạnh nhạt.

### ⚪ CHƯA RÕ
Chưa đủ dữ liệu để kết luận. **[CHỜ CHỐT]** Ví dụ: học viên có dưới 2 phiên sửa có phản hồi. Copilot không được ép ra một màu.

## 3. Tín hiệu đo và cách đo

| # | Tín hiệu | Nghiêng về | Đo bằng | Khả thi trên dữ liệu Pancake (đã kiểm 19/11) |
|---|---|---|---|---|
| S1 | Gửi meme / sticker vui sau phiên sửa | 🟢 | Code | Có. Mỗi sticker có mã riêng |
| S2 | Chỉ gửi sticker LIKE (ngón cái) | 🔴 | Code | Có. Mã sticker LIKE của Messenger: `369239263222822` |
| S3 | Đối thơ / đối câu với thầy | 🟢 | AI (trích tin gốc) | Có |
| S4 | Cảm ơn rất nhiệt tình | 🟢 | AI + code (độ dài, emoji, cảm thán) | Có |
| S5 | Chia sẻ chuyện cá nhân không cần thiết | 🟢 | AI (trích tin gốc) | Có |
| S6 | Đáp ngắn, đúng mực | 🟡 | Code + AI | Có |
| S7 | Xem rồi im sau nhận xét | 🔴 | Code | **Một phần.** Pancake chỉ có mốc "đã đọc tới đâu" của **lượt gần nhất**. Với phiên cũ, đo bằng "không có tin chữ nào của HV từ sau nhận xét đến lần nộp bài kế tiếp" |
| S8 | Nhắc trả bài nhưng không đáp | 🔴 | Code + AI (nhận ra tin nào là "nhắc trả bài") | Có |
| S9 | Từng mắc xương / mất tin tưởng | 🔴 | Lấy từ khối **CẦN LƯU Ý** (phàn nàn dịch vụ, nhất là mức cao) | Có (DL-029–031) |
| S10 | Thả cảm xúc (❤️ 👍 😆…) vào tin của thầy | **[CHỜ CHỐT]** | Code | Có. Biết loại emoji và người thả |
| S11 | Ít thái độ cầu thị (không làm theo chỉ định, cãi, bỏ qua góp ý) | 🔴 | AI (trích tin gốc) | Có, nhưng là nhận định ⇒ bắt buộc có bằng chứng |

## 4. Quy tắc ra màu **[CHỜ CHỐT toàn bộ mục này]**

1. **Cửa sổ:** xét **3–5 phiên sửa gần nhất** và các lần nhắc trả bài trong cùng khoảng thời gian. Không chấm theo một tin lẻ.
2. **Mắc xương (S9):** học viên từng có phàn nàn dịch vụ mức cao ⇒ **mặc định 🔴**. Được lên 🟡 hoặc 🟢 khi nào? Đề xuất: khi các phiên **sau** sự cố có từ N phiên liên tiếp mang tín hiệu 🟢 (N = ? quản lý chốt).
3. **Đa số trong cửa sổ:** phần lớn phiên có tín hiệu 🟢 ⇒ 🟢; phần lớn phiên im hoặc chỉ LIKE ⇒ 🔴; còn lại ⇒ 🟡.
4. **Xu hướng:** hiện kèm mũi tên ↑ ↓ khi màu đổi so với cửa sổ trước, để thầy biết quan hệ đang ấm lên hay nguội đi.
5. **Bằng chứng:** mỗi màu phải trích được **ít nhất 2 tin gốc**. Không trích được ⇒ ⚪.

## 5. Thẩm quyền

- **Copilot chỉ đề xuất màu**, kèm lý do và câu gốc.
- **Thầy được đổi màu** khi thấy AI chấm sai; bản nháp đi theo màu thầy chọn. **[CHỜ CHỐT]** Lựa chọn của thầy giữ bao lâu (đến phiên sau? đến khi quản lý xem?).
- Khi thầy và AI lệch nhau nhiều lần ở cùng học viên ⇒ đưa quản lý xem. **[CHỜ CHỐT]**

## 6. Chemistry định hình bản nháp như thế nào

**[CHỜ QUẢN LÝ VIẾT]** Đây là phần quyết định giá trị của framework; Claude không tự đặt.
Cần quản lý mô tả, với mỗi màu: mở đầu thế nào, mức thân mật, viết tắt / emoji / đùa, mức độ giải thích, có xin lỗi hay ghi nhận gì trước không, có nhắc thầy báo quản lý không (nhất là 🔴).

| Màu | Cách soạn tin (quản lý điền) |
|---|---|
| 🟢 | |
| 🟡 | |
| 🔴 | |
| ⚪ | |

## 7. Ranh giới

- Chemistry là **nhãn nội bộ để phục vụ tốt hơn**, không phải đánh giá con người học viên. Không bao giờ hiển thị hoặc gửi cho học viên.
- **Không dùng** Chemistry để tính WU, chấm Đạt/Không đạt, hay làm căn cứ kỷ luật GV. Màu 🔴 không có nghĩa là GV đang làm sai. **[CHỜ CHỐT]** Có dùng trong QAQC (T1) theo nghĩa "GV có nhắn nhất quán với Chemistry không" hay không?
- Không suy diễn từ tên, giới tính, tuổi.
- Chuyện cá nhân học viên chia sẻ (S5) là **dữ liệu nhạy cảm**: chỉ dùng để đo Chemistry và nhắc thầy, không ghi log, không dùng cho R&D khi chưa ẩn danh.

## 8. Kiểm chứng trước khi bật trong Copilot

1. Quản lý (hoặc Senior) **tự gán màu tay** cho khoảng 30 học viên đang học, có đủ cả 3 màu.
2. Copilot chấm cùng 30 học viên đó ⇒ đo độ khớp, xem các ca lệch và lý do.
3. Chỉ bật trong panel khi độ khớp đạt ngưỡng quản lý chốt **[CHỜ CHỐT]**, và luôn ghi "đề xuất" cho tới khi framework được ban hành chính thức.

## 9. Câu hỏi quản lý cần chốt

1. Định nghĩa 🟡 ở mục 2 đúng chưa?
2. Thả ❤️ vào tin của thầy (S10) tính là ấm (gần 🟢) hay chỉ ngang 🟡?
3. Mắc xương: sau bao nhiêu phiên tốt thì học viên được lên lại 🟡/🟢? Hay giữ 🔴 lâu dài?
4. Cửa sổ 3–5 phiên có hợp lý không?
5. Học viên mới (chưa đủ phiên) ⇒ ⚪, hay mặc định 🟡?
6. Mục 6: mỗi màu soạn tin khác nhau thế nào?
7. Thầy đổi màu thì giữ bao lâu; khi nào cần quản lý xem?
8. Chemistry có được dùng trong QAQC (T1) không?
