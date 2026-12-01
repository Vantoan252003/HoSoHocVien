# LỘ TRÌNH AUDIT TỰ ĐỘNG CA SỬA BÀI (đọc thẳng Pancake)

> Bản nháp 21/11/2026, Claude viết theo yêu cầu của Thầy Minh. Người làm chính: anh Dũng. Các mục **[CHỜ CHỐT]** là việc founder phải quyết.
> Mục tiêu: hằng ngày, máy tự đọc Pancake (chỉ đọc), tự lập sổ cái audit giống mẫu hiện tại. Đến khi nghiệm thu xong thì GV không phải chụp hình report nữa.

---

## Vì sao làm được

- Bước đối chiếu hồi cứu (giai đoạn A, 18/11, `scripts/doi-chieu-so-cai.mjs`) đã chứng minh: **đọc Pancake ra được ai làm, làm lúc nào**.
- Số liệu ngày 14/11:
  - 95% tin của phía trang có mã nhân viên.
  - 3,1% tin không rõ người gửi. Trong đó gần một nửa là tin tự động; phần còn lại phần lớn là tin GV gửi qua Messenger, tức điểm mù Meta, DL-027.
  - So với sổ cái: 77,5% việc khớp đúng người (86,1% WU), 61 việc khớp vào người khác, 45 việc không tìm thấy hoặc mơ hồ.
- Đã có sẵn trong code:
  - bảng ghép GV ↔ tài khoản (DL-023);
  - quy ước ca sau 0 giờ (DL-024);
  - vai trò các tài khoản ngoài GV (DL-025);
  - đọc lịch đăng ký ca;
  - tách phiên;
  - phân loại 7 tác vụ + WU (DL-020, DL-021).
- **Phần còn thiếu chính là chấm chất lượng**, và chấm sao cho khớp con mắt founder chứ không chỉ khớp con GPT cũ. Đã đo được: con GPT cũ cho đạt 98,5% ca Sửa bài.

---

## Giai đoạn 0: Chốt "hợp đồng" trước khi viết code (3–5 ngày)

Không chốt bước này thì hai máy làm ra hai thứ không so được với nhau.

**0.1 Mẫu đầu ra chung**
- Sổ cái giữ đúng 8 cột hiện tại (A–H), cộng thêm cột chứng cứ: mã hội thoại, mã tin đầu và cuối của phiên, giờ, phiên bản luật chấm, model.
- Xuất ra JSON (để máy so) và xlsx (cùng mẫu sổ cái để người đọc).
- Đặt mẫu ở `tests/audit/mau-dau-ra.json`. Hai máy dùng chung, ai muốn đổi phải báo.

**0.2 Luật chứng cứ cho nguồn Pancake [CHỜ CHỐT]**

Các cổng RC hiện tại được viết cho ảnh chụp. Đổi nguồn sang Pancake thì phải viết lại:

| Cổng cũ (ảnh) | Đề xuất khi đọc Pancake |
|---|---|
| RC-01 Batch đúng | Ca xác định bằng giờ tin + lịch đăng ký ca |
| RC-02 hover thấy tên GV | Mã nhân viên Pancake → bảng ghép DL-023 |
| RC-03 đủ nội dung | API trả đủ tin; code kiểm không thiếu đoạn |
| (mới) Không rõ người gửi | **Không chấm, không tính WU**, đưa vào danh sách "phiên vô thừa nhận" (DL-027) |

**0.3 Bộ đề vàng (founder làm)**
- Lấy khoảng 60 phiên Sửa bài từ các ngày 6–12/11, là những ngày sổ cái chưa ai mở.
- Cần **ít nhất 15 ca không đạt**, kèm lý do. Không có ca trượt thì không đo được khả năng bắt lỗi.
- Đáp án khoá sha256 trước khi chạy máy.
- Kèm theo: cấp bậc từng GV (Junior/Senior), vì cổng cứng của hai cấp khác nhau.

**0.4 Tiêu chí nghiệm thu (founder đặt 21/11: khớp GPT ≥ 98%, Claude có quan điểm riêng)**

Hai yêu cầu này đi cùng nhau được, nếu tính "khớp" như sau.

- Mỗi dòng có một trong ba trạng thái:
  - **Khớp GPT**.
  - **Lệch có lập luận**: Claude ghi rõ mình kết luận khác, kèm trích nguyên văn, điều luật viện dẫn và độ chắc.
  - **Lệch im lặng**: kết quả khác GPT mà không nêu ra.
- **Tỷ lệ khớp sau phân định** = (khớp GPT + lệch có lập luận mà founder xử Claude đúng) / tổng.
  - Ngưỡng **≥ 98%**.
  - Lệch có lập luận mà founder xử Claude sai thì tính là trật.
  - **Lệch im lặng: 0.** Phát hiện ra là coi như trật, và phải sửa ngay quy trình.

**Cái bẫy của con số 98%.** GPT đang cho đạt khoảng 98,5% ca Sửa bài. Nếu máy cứ chấm "Đạt" hết thì cũng khớp khoảng 98% mà không chấm gì cả. Vì vậy phải đo kèm khả năng bắt ca trượt:

| Chỉ số | Ngưỡng |
|---|---|
| Khớp sau phân định, kết luận Đạt/Không đạt | ≥ 98% |
| Khớp sau phân định, tác vụ và WU | ≥ 98% |
| Trong các ca GPT chấm Không đạt: máy cũng chấm trượt, hoặc lệch có lập luận được founder xử đúng | ≥ 98% |
| Ca trượt trong bộ đề vàng của founder: máy bắt được | ≥ 80% (đề xuất) |
| Trích dẫn bịa (không trùng nguyên văn tin) | **0**: code tự kiểm, sai là loại cả dòng |

**Lưu ý về "đúng người + đúng ca".** GPT đọc ảnh, còn máy đọc Pancake. Ngày 14/11 mới khớp đúng người 77,5%. Phần lớn chỗ lệch là do hai nguồn khác nhau, chưa chắc là do máy sai. Chỉ số này cũng tính theo khớp sau phân định, không so thẳng.

**0.5 Cơ chế tranh luận (Claude có quan điểm riêng)**
- Claude chấm **độc lập trước**, khoá kết luận lại, rồi mới đọc kết luận GPT. Không được nhìn đáp án rồi chấm theo.
- Chỗ nào lệch thì Claude viết **phiếu tranh luận**:
  - kết luận GPT và kết luận Claude;
  - trích nguyên văn tin;
  - điều luật viện dẫn (Sổ tay v0.9, Quy cách, Đặc tả);
  - vì sao nghĩ GPT sai, hoặc vì sao chính mình có thể sai;
  - độ chắc (cao / vừa / thấp).
- Founder (hoặc anh Dũng, khi đã được giao) phân định mỗi phiếu theo một trong ba hướng:
  - **Claude đúng**: ghi lại thành một lỗi của GPT, kèm luật bổ sung.
  - **GPT đúng**: sửa luật của Claude.
  - **Luật chưa rõ**: ghi vào danh sách xin founder ra luật. Không đoán.
- Theo dõi hằng tuần:
  - số phiếu tranh luận;
  - tỷ lệ Claude thắng;
  - các loại lỗi GPT hay mắc.
- Nếu Claude thắng nhiều ở cùng một loại lỗi thì đó là chỗ con GPT audit cũ cần sửa.
- Claude không được nhún theo GPT cho êm, cũng không được cãi cho có. Mỗi lần lệch phải có chứng cứ.

---

## Giai đoạn 1: Chạy dòng lệnh hằng ngày, song song với cách cũ (2–3 tuần)

**1.1 Chạy lùi trước (backtest)**
- Chạy cho ngày 6–12/11 rồi so với bộ đề vàng và sổ cái GPT.
- Chỗ nào lệch thì founder phân định. Lời phân định thành luật chấm.

**1.2 Sau đó chạy mỗi sáng cho ngày hôm trước**

Lệnh dự kiến: `npm run audit -- --ngay 2026-11-22`.

1. **Code**: quét Pancake (chỉ đọc) → tách phiên → gán GV và ca → phân tác vụ + WU theo Quy cách V1.0.
2. **AI**: chấm chất lượng theo Sổ tay v0.9. Junior xét T2+T3, Senior xét T2+T3+T4+T5+T7. Mỗi kết luận phải kèm trích nguyên văn tin.
3. **Code**: kiểm trích dẫn có trùng nguyên văn không; xuất sổ cái nháp và danh sách "cần người xem".

**1.3 AI chạy ở đâu**
- **Tuần đầu**: Claude trên máy Dũng đọc dữ liệu do code xuất ra rồi chấm. Không tốn tiền API, sửa luật nhanh, nhưng phải có người ngồi chạy.
- **Khi luật đã ổn định**: chuyển sang script gọi API để chạy tự động.
  - Ước tính rất thô: khoảng 450–500 việc/ngày, chi phí 3–5 USD/ngày, vượt mức chặn 2 USD hiện tại. Phải đo thật trước khi chốt.
  - **[CHỜ CHỐT]** model và ngân sách (DL-034).

**1.4 Trong suốt giai đoạn 1**
- **GV vẫn chụp hình report. Sổ cái GPT vẫn là sổ chính thức.**
- Mỗi ngày có bảng so: máy với GPT, và với founder trên một mẫu nhỏ.
- Mỗi tuần: cập nhật luật chấm, gửi bundle về máy Thầy Minh để gộp.

**An toàn (bắt buộc)**
- Script chỉ được gọi lệnh đọc (GET). Đặt một chốt chặn trong code: từ chối mọi lệnh không phải GET, kể cả khi bị viết nhầm.
- Không mở giao diện Pancake để audit. Mở hội thoại sẽ đánh dấu đã đọc làm tin trôi.
- **[CHỜ CHỐT]** DL-006: mỗi ngày gửi toàn bộ chat học viên cho AI. Founder phải đồng ý chính sách này trước khi chạy hằng ngày.

---

## Giai đoạn 2: Giao diện nghiệm thu (khi giai đoạn 1 đạt ngưỡng 2 tuần liền)

Là một trang web chạy ngay trên máy chủ sẵn có (Node, `127.0.0.1:8787`), không thêm công nghệ mới. Nằm riêng, không đặt trong khung Trợ lý.

- Danh sách phiên theo GV × ca. Lọc được: "cần xem", "không đạt", "vô thừa nhận".
- Mỗi phiên hiện:
  - kết luận của AI và lý do;
  - các câu trích nguyên văn;
  - **toàn bộ hội thoại hiển thị ngay trong trang** (lấy từ API), không mở Pancake, nên không làm tin bị đánh dấu đã đọc.
- Nút **Đồng ý** / **Sửa**. Khi sửa (kết luận, WU) thì bắt buộc ghi lý do. Mỗi lần sửa thành một dòng dữ liệu để rút luật.
- Màn **"phiên vô thừa nhận"** (DL-027): GV nhận phiên của mình, quản lý duyệt.
- Xuất sổ cái xlsx đúng mẫu.

---

## Giai đoạn 3: Chuyển giao

- Sổ cái của máy thành sổ chính thức. Người xem 100% ca không đạt và ca "cần xem", cộng ngẫu nhiên 10% ca đạt.
- **Ngừng chụp hình report** chỉ khi founder quyết, và chỉ khi điểm mù Meta đã có cách xử lý.
- **[CHỜ CHỐT] WU và lương**: quét Pancake sẽ thấy cả những việc GV không báo, và cả việc báo mà không có tin. Cách tính lương phải chốt trước khi dùng sổ của máy để trả lương.

---

## Để hai máy luôn khớp nhau

1. Không chép riêng các phần dùng chung (`server/pancake.mjs`, tách phiên, phân loại). Cần đổi thì báo để sửa ở bản chính.
2. Code audit nằm trong `server/audit/`, `scripts/audit/`, `tests/audit/`.
3. Luật chấm có **một bản duy nhất**: thước "con mắt founder", lấy từ cả việc train viết lẫn các lần phân định audit. Mỗi dòng sổ cái ghi rõ phiên bản luật.
4. Bộ đề vàng và bài kiểm thử nằm trong `tests/audit/`. Trước khi gửi bundle phải chạy `npm test` và đạt.
5. Mỗi tuần trao đổi bundle một lần (xem `4_HUONG_DAN_GIT_CHO_DUNG.md`).

## Ai làm gì

| Người | Việc |
|---|---|
| Thầy Minh | Chốt các mục [CHỜ CHỐT], làm bộ đề vàng, phân định các ca lệch |
| Anh Dũng | Xây và chạy pipeline audit, chạy song song hằng ngày, báo cáo số khớp |
| Claude (máy Thầy Minh) | Gộp bundle, soát code, giữ luật chấm chung, đo nghiệm thu |
