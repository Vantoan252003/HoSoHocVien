# Copilot Panel: Giao diện và cơ chế (v0.1, bản nháp chờ duyệt)

> 17/11/2026 · Căn cứ: yêu cầu của quản lý (6 mục), Master Spec §06–§09, Policy Registry v0.2, Sổ tay v0.9.
> Phạm vi pilot: **chỉ Sửa bài** có form soạn reply. Các tác vụ khác mới hiển thị phần Bối cảnh.

## 00. Nguyên tắc giao diện (quản lý yêu cầu 17/11/2026, ưu tiên cao nhất)
- **Tuyệt đối dễ dùng, đơn giản, gọn, dễ nhìn, ngôn ngữ đời thường.**
- Không để GV thấy thuật ngữ kỹ thuật: không ghi "flow", "Guard", "T2/T3", "KH-01", "provenance", "AI đề xuất %". Viết như người nói chuyện: "Bài này: Chưa đạt, sửa lại", "Lỗi này đã lặp 3 lần, nên báo group case khó".
- Phần Bối cảnh rút còn 3 dòng: **Gọi là / Đang tập / Lần trước**. Thêm khung vàng **Cần lưu ý** khi có chuyện đời sống, khung đỏ khi lỗi lặp nhiều lần. Không có gì cần lưu ý thì không hiện khung.
- Nguồn trích dẫn không hiện thành icon trên mọi dòng. GV **bấm vào dòng** thì mới mở câu gốc.
- Mỗi thao tác chọn được bằng một cú bấm thì không bắt gõ.

## 0. Nguyên tắc
- Bấm vào case là hiện ngay. Bối cảnh được **tính sẵn ngầm** khi có tin mới, không gọi AI lúc GV bấm.
- **Mỗi dòng phải có nguồn**: bấm 🗨 để xem câu trích, kèm thời gian và người viết. Không có nguồn thì không hiện, hoặc ghi "chưa xác minh".
- Tách rõ **sự kiện có nguồn** với **AI nhận định**. Nhận định viết nghiêng, kèm chữ "GV xác nhận".
- GV sửa được mọi trường. Mỗi lần sửa được ghi event để audit và để cải thiện AI về sau.

## 1. Xưng hô và tệp
| Trường | Cách lấy | Ghi chú |
|---|---|---|
| Cặp xưng hô thường trực | **Code đếm** cách HV tự xưng (em / chị / anh / cô / chú / con…) và cách GV gọi HV, ưu tiên các tin gần đây | Hiện tỷ lệ (vd 46/48 tin) để GV thấy độ chắc chắn |
| Tệp (5 tệp, SRC-12) | Suy ra từ cặp xưng hô: em/bạn → Nữ trẻ / Nam trẻ; chị/cô → Nữ già; anh/chú → Nam già; phụ huynh nhắn thay con → Trẻ em/PH | Giới tính khi HV xưng "em" thì không suy được từ xưng hô. Lấy từ hồ sơ hoặc để GV chọn, **không đoán theo tên** |
| Đổi xưng hô | Phát hiện khi cặp xưng hô thay đổi theo thời gian | Hiện mốc đổi |

## 2. Vấn đề đáng chú ý, diễn tiến, Chemistry
- **AI trích** các sự kiện đời sống có ý nghĩa: bệnh, mổ, tang, thai sản, thiên tai, mất việc, biến cố gia đình, tin vui lớn. Mỗi sự kiện có **ngày** và **trạng thái liên quan**. Ví dụ bảo lưu: đã xác nhận thì ghi ngày hết (đối chiếu Hồ sơ HV khi có CRM).
- **Diễn tiến**: các mốc sau sự kiện (quay lại học, có nhắc lại hay không).
- **Thái độ / Chemistry**:
  - Thái độ là **AI nhận định**, phải trích được ít nhất 2 tin làm căn cứ.
  - Màu 🟢🟡🔴 chỉ là **đề xuất**, vì tiêu chí Chemistry chưa ban hành (C-13). Khi quản lý ban hành tiêu chí thì đổi sang chấm theo luật.
- **Gợi ý ứng xử**: 1 câu, theo bảng "độ ấm / độ nghiêm" (Master Spec §4.6).
- Dữ liệu nhạy cảm, gắn nhãn `sensitive`:
  - không đưa vào log;
  - không dùng cho R&D khi chưa ẩn danh (D-015);
  - chỉ GV đang mở case thấy.

## 3. Bài đang tập, chỉ định cũ, lỗi cũ, lời khen cũ
- **Đơn vị là "phiên sửa bài"**, không phải từng tin. Ranh giới phiên: lượt HV gửi bài + chuỗi phản hồi của GV (theo SB-01/SB-02; ca mơ hồ là vùng xám M01).
- Lấy từ **3 phiên Sửa bài gần nhất**, có thể mở rộng xem thêm.
- **Lỗi cũ** là danh sách có trạng thái: `đang theo dõi` / `lặp N phiên` / `GV đã xác nhận khắc phục` / `chưa xác minh đã sửa`.
  - **Không bao giờ** tự chuyển sang "đã sửa" chỉ vì lần này không thấy nhắc lại (Master Spec §3.6).
- **Bài đang tập**: lấy tên bài từ tin của GV hoặc HV. **Số trang NLCB** chỉ hiện khi có danh mục giáo trình (bài → trang) được cấp. Chưa có thì hiện tên bài + "trang: chưa có danh mục".

## 4. Thời gian ở bài hiện tại
- `ngày bắt đầu` = phiên đầu tiên GV giao bài này. `số phiên` = số phiên Sửa bài từ mốc đó.
- Hiện: `N ngày · M phiên`.
- **Cảnh báo KH-01**: một lỗi kỹ thuật lặp **hơn 2 phiên** mà đã có chỉ định hoặc Gallery thì gợi ý "cân nhắc trình case khó". Chỉ là **gợi ý**, GV hoặc quản lý quyết (hiện nay: Junior trình group, quản lý chỉ hướng).

## 5. Phân loại phiên
- AI đề xuất tác vụ cho **lượt yêu cầu mới nhất** (một trong 7, hoặc tổ hợp Hybrid theo ma trận SRC-04). Có hiện nhãn "AI đề xuất".
- Áp **ngoại lệ đã khóa trước**: BL+TS không Hybrid; Gallery nằm trong SB; gửi 6 dòng nhạc là Râu ria…
- GV đổi bằng dropdown ở header thì form bên dưới đổi theo. Lần đổi được ghi event.
- **Pilot**: chỉ "Sửa bài" và "Sửa bài + Tâm sự" có form. Tác vụ khác hiện "chưa hỗ trợ soạn ở pilot".
- Lưu ý: phân loại ở đây **chỉ để hỗ trợ soạn**, không phải kết luận WU (Master Spec §5.3).

## 6. Form Sửa bài
| Trường | Bắt buộc | Ghi chú |
|---|---|---|
| **Kết quả bài** (flow) | Có | Sửa rồi trả / Qua + theo dõi lỗi / Qua sạch. *Bổ sung so với yêu cầu gốc*: framework bắt phải chốt pass hay trả lại, AI không tự quyết |
| KHEN | Không | Trống thì AI không tự bịa lời khen kỹ thuật. Chỉ ghi nhận nỗ lực nếu có căn cứ |
| **Lỗi cũ: trạng thái từng lỗi** | Có, với mỗi lỗi cũ | Dropdown cho **từng** lỗi cũ: vẫn lặp / đã khắc phục / tiếp tục phong độ / khác. *Điều chỉnh*: dropdown gắn theo từng lỗi thay vì một dropdown chung |
| Lỗi mới | Không | Tối đa 3 lỗi trọng tâm, tính cả lỗi cũ đang lặp |
| CHỈ ĐỊNH | Có, với flow A/B | Gợi ý điền sẵn từ chỉ định cũ, GV sửa |
| HẸN | Có | **5 ô chọn = 5 ngày tới** (Mai, 2, 3, 4, 5 ngày), mỗi ô ghi thứ + ngày. Bấm một cú. Theo SOP: hẹn dưới 5 ngày (quản lý chốt 17/11/2026) |
| Ghi chú | Không | Đưa thẳng cho AI, ví dụ "HV đang nản, nói nhẹ" |

**Đầu ra**: 2–5 bong bóng, mỗi bong bóng viết lại riêng được → Guard (luật v0.9 §11.1 + hard gate theo rank GV) → **Đổ vào ô soạn**. Không tự gửi.
- Nếu mục 2 có vấn đề đáng chú ý chưa được hỏi thăm, bong bóng đầu sẽ xử lý phần con người trước (T2).

## 6b. Hỏi nhanh về học viên này (quản lý duyệt 17/11/2026)
- Một dòng nhập "Hỏi về chị này…" ở cuối phần Bối cảnh, kèm 3–4 câu hỏi mẫu bấm được.
- Trả lời 1–3 câu, **luôn kèm câu gốc + ngày**. Không tìm thấy thì ghi "Không thấy trong lịch sử chat", **không** ghi "chưa từng có".
- Phạm vi: chỉ học viên đang mở (lịch sử chat, hồ sơ, quy định). Không trả lời về học viên khác.
- **Không viết tin gửi học viên**: hướng GV về nút "Viết câu trả lời". **Không chẩn đoán video**.
- Ghi lại mọi câu hỏi. Câu hỏi lặp nhiều là thông tin nên đưa lên thẻ Bối cảnh.

## 7. Luồng kỹ thuật
```
Tin mới (webhook/poll) → chuẩn hoá → tách phiên → [AI rẻ] trích sự kiện + lỗi/chỉ định/khen có nguồn
                       → lưu facts (provenance) → cập nhật Context Card trong DB
GV bấm case → đọc Context Card (0 token) → hiện panel
GV bấm "Tạo nháp" → [AI viết] persona + luật (cache) + Context Card + form → Guard → bong bóng
```
Lần đầu gặp hội thoại chưa có card: hiện "Đang đọc N tin…" và xử lý toàn bộ lịch sử một lần.

## 8. Câu hỏi mở cho quản lý
1. Có **danh mục giáo trình** (bài → trang NLCB, thứ tự bài) không? Nếu không có thì mục 4 không hiện được số trang.
2. Mục 2 có thông tin sức khoẻ, tang sự… Mọi GV mở case đều được thấy, hay chỉ GV đang trực?
3. ~~HẸN mặc định~~: đã chốt 5 ô = 5 ngày. Còn hỏi: ô nào được chọn sẵn, hay để GV tự chọn?
4. Panel cao hơn khoảng trống ~380px dưới Note. Chọn phương án nào: (a) cuộn bên trong panel; (b) khi bấm "Tạo nháp", panel giãn lên che tạm danh sách Note; (c) thu gọn phần Bối cảnh khi đang soạn.
