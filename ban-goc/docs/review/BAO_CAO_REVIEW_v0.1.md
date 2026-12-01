# Báo cáo phản hồi review source v0.1: Trợ lý Sửa Bài

> 18/11/2026 · Trả lời 6 nghi vấn của bên review độc lập. **Không sửa code.**
> Cách kiểm: đọc lại source có số dòng; chạy thử các hàm thuần trên **dữ liệu giả lập**; gọi AI 2 lần siêu ngắn để xem bên trung gian báo đã chạy model nào.
> Ký hiệu trạng thái: 🔴 **Có vấn đề** · 🟢 **Đã có cơ chế** · 🟡 **Chưa đủ bằng chứng, cần test thực tế**

## Tóm tắt

| # | Nghi vấn | Kết luận | Mức ảnh hưởng khi pilot |
|---|---|---|---|
| 1 | Context cũ, không tự cập nhật | 🔴 Đúng (ở tiện ích và lúc viết nháp). 🟢 Máy chủ có cơ chế làm mới theo tin mới nhất | **Cao** |
| 2 | Nhiều clip liên tiếp bị tách thành nhiều phiên | 🔴 Đúng, đã tái hiện | Trung bình–cao |
| 3 | Dấu ✓ tạo cảm giác "đạt Framework" | 🔴 Đúng, nháp thiếu thuốc vẫn qua cả 5 dấu ✓; sửa nháp không kiểm lại | **Cao** (rủi ro tin nhầm) |
| 4 | Thông tin ngoài phạm vi lịch sử; nguồn không được kiểm | 🔴 Đúng cả hai | Trung bình |
| 5 | Sẵn sàng tích hợp ref; phần code / prompt / GV | 🟡 Chưa có chỗ cắm ref, nhưng thêm vào không phải đổi kiến trúc | Thấp (chưa cấp bách) |
| 6 | Model/provider thực sự được gọi | 🟢 Đã xác định được. 🔴 Phát hiện mới: bên trung gian **chèn thêm ~4.400 token ẩn** vào lệnh gọi `gpt-6.1-sol`, và báo số token không đáng tin với `gpt-6-luna` | **Cao** (chi phí, hành vi model) |

---

## 1. Độ mới của AI Memory: 🔴 có vấn đề (một phần đã có cơ chế)

**Đã có cơ chế ở máy chủ** (`server/server.mjs:35-41`): mỗi lần tiện ích xin thẻ, máy chủ đọc lại tin nhắn từ Pancake và so `latestId` (mã tin mới nhất) với thẻ đã lưu. Có tin mới thì tự tóm tắt lại. Không có thì trả thẻ cũ ngay, không gọi AI.

**Nhưng có 3 lỗ hổng làm GV dùng thẻ cũ mà không biết:**

| Lỗ hổng | Cơ chế | Code |
|---|---|---|
| a. Tiện ích không hỏi lại máy chủ | Một hội thoại đã có thẻ trong phiên làm việc thì mở lại **không gọi máy chủ nữa**, cho tới khi F5 trang hoặc bấm "Đọc lại". Đang mở mà học viên nhắn thêm thì cũng không có gì cập nhật | `extension/content.js:128` |
| b. Viết nháp dùng thẻ đã lưu trên đĩa | Nút "Viết câu trả lời" lấy thẻ và "tin mới nhất của học viên" **từ file đã lưu**, không đọc lại Pancake | `server/server.mjs:68-71` |
| c. Bộ nhớ tạm 2 phút | Trong 2 phút, máy chủ dùng lại danh sách tin cũ trong RAM. Tin mới đến trong 2 phút đó chưa được thấy, trừ khi bấm "Đọc lại" | `server/server.mjs:17-24` |

**Kịch bản cụ thể:** sáng GV mở học viên A (thẻ ghi "Chưa có yêu cầu mới"). Chiều A gửi clip mới. GV bấm lại A mà không F5. Thẻ vẫn là thẻ sáng. Nút Viết dùng "tin mới nhất" của buổi sáng. Dòng trạng thái chỉ ghi "Đã đọc trước đó", **không ghi giờ đọc**, nên GV khó nhận ra.

**Phương án**
| Phương án | UX | Tốc độ | Chi phí API | Độ phức tạp |
|---|---|---|---|---|
| A. Mỗi lần mở hội thoại, tiện ích luôn hỏi máy chủ (máy chủ tự quyết dùng lại hay đọc lại) | Tốt, tự động | +0,5–1 giây/lần mở (1 lượt gọi Pancake) | AI chỉ tốn khi thật sự có tin mới | Rất thấp (vài dòng) |
| B. Trước khi Viết, máy chủ kiểm lại `latestId`; nếu có tin mới thì báo "có tin mới, cập nhật trước khi viết" | Chặn đúng lúc quan trọng nhất | +0,5–1 giây/lần Viết | Không thêm AI | Thấp |
| C. Hiện **giờ đọc** + "N tin mới chưa đọc" trên thẻ | Minh bạch | Không đổi | Không đổi | Thấp |
| D. Tự làm mới định kỳ khi khung đang mở | Tiện nhất | Tốn lượt gọi Pancake liên tục | Có thể tốn AI nếu chat liên tục | Trung bình |

**Đề xuất:** A + B + C. Không cần D cho pilot.

## 2. Nhận diện phiên sửa bài: 🔴 có vấn đề, đã tái hiện

Hàm `phienGanNhat` (`server/prompts.mjs:38-47`) tạo một "phiên" cho **mỗi tin video** của học viên, rồi gắn với chuỗi trả lời GV ngay sau đó.

**Thử trên dữ liệu giả lập:**
- *3 clip liền nhau, GV trả lời 1 lần* → hàm trả **3 phiên**, cả 3 dùng chung **một** lượt trả lời của GV. Mục "3 buổi gần nhất" gửi cho AI thực chất là **một buổi lặp 3 lần**, hai buổi cũ hơn bị đẩy ra ngoài.
- *GV trả lời, HV chen "dạ", GV nói tiếp phần chỉ định + hẹn* → phiên **bị cắt** ngay sau tin GV đầu. Phần chỉ định và hẹn **không nằm trong phiên**.
- Clip gửi dạng **link Drive/YouTube** hoặc file không mang nhãn video → **không được tính là phiên**.

**Ảnh hưởng:**
- Chỉ định cũ, lời khen cũ có thể lấy sai buổi hoặc thiếu (đúng phần GV cần nhất).
- **Lỗi lặp nhiều lần / cảnh báo case khó (KH-01)** có thể bị đếm sai, hoặc thiếu do mất buổi cũ.
- "Số lần sửa" trên thẻ do **AI tự đếm** (không phải code), nên cũng có thể đếm mỗi clip một lần.

**Phương án**
| Phương án | Tác động |
|---|---|
| A. Gộp các tin HV liên tiếp (nhiều clip + chữ) thành **một lượt yêu cầu**; phiên kết thúc khi có **tin HV mới kèm clip** chứ không phải khi HV nói "dạ" | Sửa đúng gốc. Code thuần, không tốn thêm API. Độ phức tạp thấp |
| B. Thêm luật thời gian (tin GV trong vòng X giờ sau thuộc cùng buổi) | Bắt được trường hợp chen ngang. Nhưng quy cách V1.0 (SB-02) **không cho tự đặt ngưỡng thời gian** ⇒ cần quản lý duyệt |
| C. Nhận link Drive/YouTube như clip | Thấp |
| D. Cho "số lần sửa" do code đếm, AI chỉ diễn giải | Ổn định hơn, không tốn thêm |

**Đề xuất:** A + C + D. B chỉ làm nếu quản lý duyệt ngưỡng.

## 3. Bộ kiểm tra nháp: 🔴 có vấn đề (rủi ro tin nhầm)

Hàm `kiemTra` (`server/prompts.mjs:138-149`) chỉ kiểm **5 yếu tố hình thức**: có gọi đúng đại từ · có ngày hẹn · không có "N lần"/BPM · không có vài từ hứa hẹn · 2–5 bong bóng.

**Đã thử:** nháp *"Chị ơi bài hôm nay ổn đó nha / Còn vài chỗ chưa ổn, chị tập thêm nha / thứ 7 chị gửi thầy nhé"* — không chỉ lỗi cụ thể, không định vị, không có thuốc — **qua cả 5 dấu ✓**.

**Không kiểm:**
- T2 (cảm xúc có thật);
- **T3 (rõ bệnh, định vị, thuốc, liên kết, đường đi tiếp)**;
- hard gate theo cấp bậc;
- mâu thuẫn "cho qua nhưng bắt làm lại";
- khen trái với lỗi;
- Gallery không định danh;
- xưng hô **sai** (code chỉ kiểm có từ đúng, không kiểm có từ sai).

**Sửa nháp không kiểm lại:** GV gõ sửa bong bóng thì nội dung được cập nhật (`extension/content.js:250`), nhưng **các dấu ✓ giữ nguyên kết quả cũ**. Nút Chèn cũng không kiểm lại (`content.js:251-252`).

**Ảnh hưởng:** một hàng dấu ✓ xanh dễ khiến GV, nhất là Junior hoặc Trainee, nghĩ nháp đã "đạt". Trong khi đó, điều kiện cứng T3 chưa hề được xét.

**Phương án**
| Phương án | UX | Chi phí / tốc độ | Độ phức tạp |
|---|---|---|---|
| A. **Đổi nhãn** thành "Kiểm hình thức", thêm câu "Chưa kiểm chất lượng sư phạm (T2/T3): thầy tự rà" | Trung thực, không gây ảo giác | 0 | Rất thấp |
| B. Kiểm lại ngay khi GV sửa nháp (chạy lại 5 luật trên trình duyệt) | Đúng trạng thái | 0 | Thấp |
| C. Kiểm **đầu vào** thay vì đầu ra: Sửa rồi trả hoặc Qua + theo dõi thì bắt buộc có lỗi cụ thể + chỗ (ô/đoạn) + cách tập | Ép đúng T3 từ gốc, vì AI chỉ diễn đạt những gì GV nhập | 0 | Thấp |
| D. Thêm một lượt AI "giám khảo" chấm T2/T3 theo Sổ tay v0.9 | Có điểm chất lượng | +1 lượt gọi (~$0,01–0,02, +5–10 giây) | Trung bình. AI chấm vẫn có thể sai, cần hiệu chỉnh |

**Đề xuất:** A + B + C trước pilot. D để sau, khi có dữ liệu để hiệu chỉnh.

## 4. Phạm vi lịch sử và độ tin cậy nguồn: 🔴 có vấn đề

**Phạm vi:**
- Máy chủ lấy **240 tin gần nhất** (`server/pancake.mjs:37`). AI đọc **160 tin cuối** (`server/prompts.mjs:5-6`). Xưng hô xét 40 tin GV cuối.
- Không có cơ chế nào biết "còn lịch sử cũ hơn chưa đọc". Câu lệnh dặn AI "không có thì ghi null", nên thông tin ngoài cửa sổ **biến mất trong im lặng**.
- Riêng **Hỏi nhanh** trả lời *"Đã bảo lưu mấy lần?"* chỉ dựa trên 160 tin, nên **có thể đếm thiếu** mà vẫn trả lời như một sự thật.
- Học viên kẹt lâu một bài: "đã ở bài này N ngày" có thể bị tính từ tin cũ nhất **nhìn thấy được**, không phải ngày bắt đầu thật.
- Dòng trạng thái có ghi "Đã đọc 240 tin gần nhất" (`content.js:156`) nhưng không nói rõ đó là **giới hạn**.

**Nguồn trích dẫn:** code chỉ đổi mã `mN` thành câu gốc (`server/server.mjs:25-33`), **không kiểm câu gốc có chứng minh đúng kết luận không**. Mã sai thì im lặng bỏ qua. GV phải tự bấm xem câu gốc để kiểm.

**Phương án**
| Phương án | Tác động |
|---|---|
| A. Ghi rõ trên thẻ: "Đọc 240 tin từ dd/mm. Chuyện trước mốc này không được xét" | Trung thực. 0 chi phí |
| B. Câu hỏi về đếm hoặc lịch sử dài (bảo lưu, lần đầu gặp lỗi) trả lời kèm "trong phạm vi từ dd/mm" | 0 chi phí |
| C. **Trí nhớ tích luỹ:** lưu tóm tắt theo từng giai đoạn (bài đã học, lỗi đã gặp, bảo lưu) để lần sau chỉ đọc tin mới rồi cộng dồn | Đúng hướng lâu dài. Đọc nhanh hơn, rẻ hơn về sau. Độ phức tạp trung bình (lần đầu vẫn phải đọc sâu) |
| D. Đọc sâu hơn (500–1.000 tin) | Chậm hơn, tốn gấp 2–4 lần mỗi thẻ |
| E. Kiểm nguồn bằng code: mã có tồn tại không, câu gốc có chứa từ khoá của kết luận (tên bài, tên lỗi) không. Không khớp thì đánh dấu "nguồn yếu" | Bắt được lỗi trích sai thô. 0 chi phí API. Không chứng minh được ngữ nghĩa |
| F. AI thứ hai kiểm nguồn | Chính xác hơn E, tốn thêm 1 lượt gọi |

**Đề xuất:** A + B + E trước pilot. C là hướng đúng cho bản sau. D và F chưa cần.

## 5. Persona, ref, và ranh giới code / prompt / GV: 🟡

**Ref:** hiện **chưa có chỗ cắm** thư viện ref. `promptViet` chỉ nhận thẻ + form (`server/prompts.mjs:104`). Tuy vậy kiến trúc **không cản**: thêm một bước "chọn 3–5 ref giống tình huống, đưa vào câu lệnh" là việc nằm gọn trong máy chủ, không đổi tiện ích hay luồng dữ liệu. Chi phí: mỗi lần Viết đọc thêm khoảng 1–3 nghìn token.

**Ai kiểm cái gì hiện nay:**
| Nằm trong **code** (chắc chắn) | Nằm trong **câu lệnh AI** (AI có thể không theo) | **Hoàn toàn phụ thuộc GV** |
|---|---|---|
| Chỉ đọc Pancake, không gửi, không ghi | Giọng Thầy Minh (chỉ mô tả, chưa có ref) | Xem video, chẩn đoán lỗi, chọn lời khen |
| Chỉ Page lớn | Ý nghĩa 3 lựa chọn "Bài này" | Chọn "Bài này" (cho qua hay trả lại) |
| Xưng hô (đếm cách thầy gọi) | Tối đa 3 lỗi, không bịa lỗi khi cho qua | Xác nhận phân loại phiên |
| "Chưa có yêu cầu mới" | Không bịa số lần tập / Gallery / chẩn đoán từ video | Chất lượng T2/T3 và hard gate theo cấp bậc |
| Tách 3 buổi gần nhất (đang lỗi, mục 2) | Xử lý chuyện đời sống, Tâm sự, Giải đáp | Kiểm thẻ bối cảnh có đúng không |
| Ngày hẹn | Phân loại phiên, quy tắc Hybrid | Mọi bước ngoài tin nhắn: đánh dấu chưa đọc, chụp report, Note, bàn giao Sales, hồ sơ |
| 5 kiểm tra hình thức (mục 3) | Chọn lỗi cũ, trạng thái lỗi, "đã qua" | Giới hạn thẩm quyền (ngoài vài từ khoá) |
| Bắt buộc chọn Bài này, Cần tập, Hẹn trước khi Viết | | Quyết định gửi |
| Chặn chi theo ngày | | |

SOP chi tiết từng tác vụ **cố ý chưa mã hoá** (DL-019).

## 6. Model / provider thực tế: 🟢 xác định được · 🔴 phát hiện mới

**Đang thực sự chạy** (đọc từ cấu hình máy chủ, đã xác minh bằng lệnh gọi thật ngày 18/11):

| Việc | Model | Effort | Đường đi |
|---|---|---|---|
| Thẻ bối cảnh | `gpt-6.1-sol` | medium | Bên trung gian (`AI_BASE_URL`), Responses API |
| Viết nháp | `gpt-6.1-sol` | medium | như trên |
| Hỏi nhanh | `gpt-6-luna` | low | như trên |

Bên trung gian **báo đúng tên model** đã chạy cho cả hai.

**Vì sao tài liệu bị lệch:** cấu hình đổi 3 lần trong ngày 17/11 (Claude Haiku → GPT luna → GPT sol, theo DL-015/016/018). Cụ thể:
- Dòng ghi chú trong file cấu hình vẫn ghi "Mặc định: gpt-6-luna" (`bi-mat.example.env:23`) trong khi giá trị là sol.
- Code có giá trị dự phòng là luna khi thiếu cấu hình (`lib/ai.mjs:60`).
- Máy chủ chỉ đọc cấu hình **lúc khởi động**: sửa file mà chưa khởi động lại thì vẫn chạy model cũ.
- `/api/suc-khoe` chỉ báo model tóm tắt.
- Code ghi lại **tên model đã yêu cầu**, không phải tên model máy chủ AI báo đã chạy (`lib/ai.mjs:79`).

**🔴 Phát hiện mới khi kiểm:**
- Gửi `gpt-6.1-sol` một câu 7 chữ, máy chủ báo **đọc 4.395 token**. Bình thường chỉ khoảng 10 token. ⇒ Bên trung gian nhiều khả năng **chèn thêm khoảng 4.400 token nội dung ẩn** (có thể là chỉ dẫn hệ thống của họ) vào mỗi lệnh gọi sol. Hệ quả:
  - (a) mỗi lần gọi tốn thêm khoảng $0,009 mà mình không kiểm soát;
  - (b) **nội dung ẩn đó có thể ảnh hưởng cách model viết**, kể cả giọng văn;
  - (c) bên thứ ba đang can thiệp vào lệnh gọi chứa dữ liệu học viên.
- Gửi `gpt-6-luna`, máy chủ báo **đọc 1 token**. Con số này phi lý ⇒ **số token bên trung gian báo về không đáng tin**, nên bộ đếm chi tiêu và mức chặn $2/ngày có thể sai.
- Mức tin cậy: 🟡 về nguyên nhân (mới đo 1 lần mỗi model). Cần đo lặp lại, và so với key OpenAI trực tiếp.

**Kết quả đo lặp lại 18/11/2026 (bản v0.2; câu hỏi 24 ký tự, 5 lượt mỗi model):**
- `gpt-6.1-sol`: cả 5 lượt đều báo **4.394 token đầu vào**, tức đúng một khối cố định khoảng 4.390 token bị chèn vào mỗi lượt gọi ⇒ 🟢 xác nhận có nội dung ẩn. Phần lớn khối này được tính giá "đã lưu sẵn", nên tốn thêm chưa tới $0,001 mỗi lượt.
- Hỏi nhanh yêu cầu `gpt-6-luna`: 2/5 lượt báo chạy luna (1 token, phi lý), **3/5 lượt báo chạy `gpt-5.6-terra`** (274 token) ⇒ 🔴 **bên trung gian tự đổi model**, không theo model mình yêu cầu.
- Đã làm trong v0.2 (phương án A + D):
  - mỗi lượt gọi ghi lại tên model bên bán báo đã chạy (vào log và vào thẻ);
  - khung Trợ lý hiện "nơi bán báo chạy: …" khi model chạy khác model yêu cầu;
  - tiền tính theo số token lớn hơn giữa số bên bán báo và số tự ước, và theo giá model đắt hơn giữa model yêu cầu và model chạy.
- Chưa làm: phương án C (key OpenAI trực tiếp). Kết quả đo trên làm phương án C cấp thiết hơn; quyết định thuộc về quản lý.

**Phương án**
| Phương án | Tác động |
|---|---|
| A. Đồng bộ tài liệu, ghi chú cấu hình; `/api/suc-khoe` báo đủ 3 model; lưu tên model máy chủ AI báo về | 0 chi phí, độ phức tạp rất thấp |
| B. Đo lặp lại vài lần + so với key OpenAI trực tiếp để chốt chuyện token ẩn | Vài xu |
| C. Chuyển sang key **OpenAI trực tiếp** trước pilot (đổi 2 dòng cấu hình) | Loại bỏ bên thứ ba, số liệu đáng tin. Giá theo bảng OpenAI |
| D. Ngoài số token bên trung gian báo, tự ước lượng số token từ độ dài văn bản để làm mức chặn chi dự phòng | Thấp |

**Đề xuất:** A + B ngay. C trước khi có GV thứ hai dùng.

---

## Đề xuất thứ tự làm trước pilot (chưa triển khai, chờ quản lý duyệt)
1. **Mục 1 (A+B+C) và Mục 3 (A+B+C):** hai chỗ có thể khiến GV **tin nhầm**. Toàn bộ là code nhỏ, không tăng chi phí AI.
2. **Mục 2 (A+C+D):** sửa gốc cách tách phiên, code thuần.
3. **Mục 6 (A+B), cân nhắc C.**
4. **Mục 4 (A+B+E).**
5. Để sau pilot: trí nhớ tích luỹ (4C), AI giám khảo T2/T3 (3D), thư viện ref (5), SOP theo tác vụ (chờ văn kiện).

Không có mục nào trong danh sách trước pilot đòi đổi kiến trúc hay thêm hạ tầng mới.
