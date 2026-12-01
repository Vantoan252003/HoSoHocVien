# HỒ SƠ BỐI CẢNH TỔNG THỂ — HỆ THỐNG SỬA BÀI PIANO ONLINE THẦY MINH

> **CONTEXT / OPERATIONS / GOVERNANCE / HISTORY DOSSIER**  
> **Phiên bản:** 1.0 — chụp bối cảnh đến **17/11/2026** (Asia/Ho_Chi_Minh)  
> **Đơn vị:** Thầy Minh Piano — mảng đào tạo piano online của Kim Lân Music & Art Academy  
> **Chủ sở hữu quyết định nghiệp vụ:** Quản lý/Thầy Minh  
> **Độc giả:** AI coding agent, kỹ sư phát triển, quản lý vận hành, QAQC, người triển khai AI Teaching Copilot trong Pancake  
> **Tính chất:** **Tài liệu bối cảnh và truy nguyên tư duy, KHÔNG phải chính sách mới.** Văn kiện có hiệu lực và quyết định phê duyệt ở thời điểm thực tế mới quyết định quyền lợi, WU, lương, phân cấp, chế tài.

**Tài liệu đồng hành bắt buộc:** `AI_COPILOT_PANCAKE_THAY_MINH_MASTER_SPEC_V1_0.md` (đặc tả chức năng và kiến trúc AI Copilot). Dossier hiện tại giải thích **chúng ta là ai, từ đâu đến đây, vì sao làm thế này, đã có tài nguyên gì, lỗ hổng thật ở đâu, ai là người chịu trách nhiệm**, chứ không thay thế từng API contract/prompt/schema đã có trong Master Spec.

**Câu chốt cho mọi agent đọc tài liệu:**

> Đây không phải dự án làm chatbot trả lời cho nhanh. Đây là nỗ lực xây dựng một **hệ thống vận hành chất lượng cao có thể mở rộng** cho mô hình dạy piano online 1-1 không đồng bộ. AI phải giảm công thao tác và wording, bảo toàn trải nghiệm cá nhân hóa, hỗ trợ case khó, tạo chứng cứ QAQC chính xác, và cuối cùng giúp doanh nghiệp tăng năng suất nhưng không biến con số WU thành động cơ làm ẩu.

---

## 0. CÁCH ĐỌC, ĐỘ TIN CẬY VÀ NGUYÊN TẮC ĐỪNG TỰ BỊA

### 0.1. Bốn lớp dữ liệu trong tài liệu

- **[OFFICIAL] — Chính sách/khung đã có văn bản:** Ví dụ Framework Chấm Đạt, Chính sách lương GV sửa bài online có ghi hiệu lực 01/11/2026, Quy cách phân loại case v1.0, quy định RC-2026 v1.1 với điều kiện hiệu lực riêng.
- **[AGREED] — Quy ước hoặc quyết định quản lý đã nói rõ trong trao đổi:** Có thể giúp hiểu ý định vận hành, nhưng nếu tác động lương/chế tài phải kiểm tra **văn bản đang có hiệu lực**. Đặc biệt khi bản in nội quy và quyết định cập nhật chưa đồng nhất.
- **[OBSERVED] — Sự kiện, kết quả từ hồ sơ audit và workbook:** Có ngày, nguồn, phạm vi; không ngoại suy rằng mọi ngày đều giống ngày này.
- **[PROPOSED / OPEN] — Ý tưởng đang cân nhắc, thiết kế mới, ngưỡng chưa duyệt, năng lực kỹ thuật chưa xác minh:** Tuyệt đối không viết thành tính năng đã hoạt động hoặc chính sách đang áp dụng.

Trong mọi logic sau này, mỗi rule phải có `source_doc`, `source_version`, `effective_from`, `approval_status`, `scope`, `owner`. Một đoạn mô tả trong dossier này **không tự thăng cấp** thành `effective_policy`.

### 0.2. Hệ thứ bậc nguồn khi xung đột

1. Quyết định phê duyệt có ngày hiệu lực và phạm vi cụ thể.
2. Văn bản chuyên biệt, phiên bản mới hơn **trong cùng phạm vi** (ví dụ RC-2026 điều chỉnh chứng cứ report, không điều chỉnh rubric chuyên môn).
3. Chính sách lương, Nội quy, Quy cách phân loại case và các SOP nghiệp vụ liên quan.
4. Framework gốc (nguồn xác định các thành tố chất lượng) và hướng dẫn hiệu chuẩn.
5. Dữ liệu audit đã **khóa**, kèm lịch sử phê duyệt/điều chỉnh; không dùng một nhận xét miệng sau này để ghi đè file đã khóa.
6. Tài liệu thiết kế sản phẩm và đề xuất nghiên cứu: chỉ dùng để tổ chức triển khai, không làm nguồn chế tài.

**Cảnh báo:** Có tài liệu mang tiêu đề “đặc tả kỹ thuật” nhưng trong chính văn bản tự ghi **“BẢN ĐỀ XUẤT PHÊ DUYỆT”**. Sử dụng như bản thiết kế/quy trình đã áp dụng thực tế ở phần được xác nhận, không suy diễn thành chính sách mới có chữ ký.

### 0.3. Những việc agent **không được làm**

1. Không gọi một reply do AI tự viết là “Gold Ref” hoặc “ref sạch”.
2. Không nhận xét sai/đúng kỹ thuật đàn khi chỉ có text và chưa xác minh video/sheet/voice/Gallery.
3. Không dùng “không thấy” làm bằng chứng “không có”; không khẳng định lỗi cũ đã sửa chỉ vì GV không nhắc lại.
4. Không coi ảnh chụp, clip, sticker, bong bóng chat, một học viên hoặc một ZIP là một WU.
5. Không cộng WU của phản hồi cũ/GV khác sang hành động mới của người đang report.
6. Không tự phát tiền, thay bảng lương, lập biên bản, phân xử trách nhiệm hoặc chuyển ca chỉ bằng suy luận của model.
7. Không áp dụng ngoại lệ tuần khuyến khích sang tuần audit chính thức.
8. Không coi thiếu scroll lịch sử trong một hội thoại là hành vi không đọc lịch sử; và không nhầm với nghĩa vụ **xử lý danh sách case từ dưới lên trên**.
9. Không sửa số liệu Snapshot đã khóa khi không có quyết định và adjustment log.
10. Không đẩy thông tin định danh học viên, lịch sử tâm sự hoặc các token Pancake vào prompt công khai/log không được bảo vệ.

---

## 1. HỆ THỐNG NÀY ĐANG GIẢI BÀI TOÁN KINH DOANH GÌ?

### 1.1. Mô hình đào tạo thực tế: online 1-1, không đồng bộ

Thương hiệu **Thầy Minh Piano** cung cấp chương trình học piano mà học viên có thể xem video hướng dẫn, tự tập khi có thời gian, sau đó **quay clip trả bài qua Messenger/Pancake**. Giáo viên sửa bài online (gọi tắt **GV SB**) xem bài, chẩn đoán lỗi, khen tiến bộ, chỉ cách khắc phục, quyết định phần tiếp theo và hẹn trả bài. Học viên không nhất thiết phải tập trong một khung giờ với giáo viên. Đặc trưng là **sự linh động về thời gian** kết hợp với **cảm giác kèm cặp cá nhân 1-1**.

Sản phẩm không chỉ “bán thư viện video”, mà cam kết năng lực hỗ trợ: khi học viên gửi bài, phải có người xem, nhận xét có chuyên môn, theo sát từng giai đoạn. Đó là lý do **tin nhắn sửa bài** vừa là sản phẩm sư phạm, vừa là trải nghiệm dịch vụ và đầu mối quản trị chất lượng.

Các trụ cột thông điệp thương hiệu đã sử dụng: *học bài bản kỹ lưỡng*, *càng bận càng không có thời gian tập sai cách*, *học đúng cách càng học lâu càng nhàn*, *tự chủ lịch học*, *lộ trình theo năng lực và bài yêu thích*. Một số thông tin sản phẩm từng được truyền thông như “1-1 24/7”, khóa tính thời hạn theo ngày và các gói thời hạn khác nhau; **không biến những câu marketing thành SLA tự động hoặc cam kết pháp lý khi chưa đối chiếu gói khách hàng**.

### 1.2. Hành trình học viên và các điểm chạm

Một hành trình tiêu biểu (thứ tự và điều kiện cụ thể tùy chương trình/gói):

1. **Tư vấn/khách tiềm năng:** khách tương tác Sales, có thể gửi video để **Check trình độ**, xác định điểm bắt đầu và tư vấn phù hợp.
2. **Đăng ký/bàn giao:** phát sinh thông tin tài khoản, tài liệu, drive/video và các quyền truy cập đúng quy trình.
3. **Tự học và quay clip:** học viên học bài/đoạn được giao, tập kỹ thuật, gửi video trả bài bất kỳ khi nào phù hợp.
4. **GV sửa bài:** đọc lịch sử gần nhất, xem clip, xác định điểm tốt và vấn đề cần sửa, ưu tiên không quá 3 lỗi trọng tâm, chỉ định hành động tiếp theo, hẹn mốc mới.
5. **Theo dõi tiến bộ:** nhiều phiên nối tiếp, có lỗi cũ và lỗi mới; một số lỗi được carry-over, một số buộc sửa trước khi qua phần tiếp.
6. **Tương tác ngoài sửa bài:** học viên tâm sự, hỏi kỹ thuật, báo bận/ốm, hỏi bảo lưu, lỗi truy cập, nhờ gửi sheet hoặc phản hồi xã giao.
7. **Lộ trình nâng cao/đầu ra:** trong một số lộ trình có 4 buổi video call với Thầy Minh, bài tốt nghiệp, chứng chỉ Grade 1/Grade 2; có nhóm video call phụ đạo tùy chương trình/thời điểm.

Khía cạnh đặc biệt: có học viên lớn tuổi, học viên đi làm nhiều việc, tập đêm 10–12 giờ, tiến độ học nhiều tháng/nhiều năm. Một câu trả lời “đúng chuyên môn” nhưng lạnh lùng, trách móc, máy móc hoặc quên lịch sử có thể làm mất niềm tin rất nhanh.

### 1.3. Thực thể sản phẩm quan trọng

- **Brand/Thầy Minh:** persona được GV sử dụng khi trò chuyện với học viên; không đồng nghĩa mỗi tin thực tế do chính Minh trực tiếp gõ.
- **Sales/CSKH:** tiếp nhận tư vấn/khúc mắc, bàn giao thông tin và phối hợp nghiệp vụ; có ranh giới quyền hạn riêng.
- **GV SB (Trainee / Junior / Senior):** chẩn đoán, hướng dẫn và giải quyết tác vụ theo thẩm quyền.
- **Quản lý/QAQC:** duyệt ngoại lệ, xử lý tranh chấp, kiểm chứng evidence, theo dõi chất lượng, xác nhận WU và tác động thu nhập.
- **Pancake/Messenger:** giao diện hội thoại và chứng cứ diễn biến trao đổi.
- **Google Drive/học liệu/Gallery:** video khóa học, sheet, minh họa kỹ thuật; các tệp cụ thể chỉ được dẫn khi đã kiểm chứng quyền và nội dung.
- **Google Sheets:** đăng ký ca, Nhật ký WU, hiệu suất/lương, các sheet phụ trợ.
- **Bộ audit theo ngày:** ZIP ảnh report, bảng giờ, Snapshot, đối soát, feedback và hồ sơ quyết định.

### 1.4. Vì sao hoạt động sửa bài khó scale theo cách truyền thống?

Số học viên tăng không chỉ làm tăng số clip. Nó tăng số phiên nhỏ, case hybrid, lời giải đáp, râu ria, giao tiếp tinh tế, tra cứu học liệu, vận hành và nhu cầu QAQC. Nếu tuyển thêm GV tuyến tính:

- chất lượng reply dao động theo người/ca;
- GV phải cuộn lên lịch sử để nhớ bệnh cũ, chỉ định cũ và Chemistry;
- nhiều thời gian được tiêu hao vào viết lại điều đã biết hơn là tư duy sư phạm;
- các ca tâm sự khó trở thành nút thắt năng lực;
- quản lý mất thời gian đọc ảnh report, chấm điểm, phân loại WU, rà sai và đối soát;
- lương theo giờ đơn thuần không phản ánh hiệu suất hoặc chi phí thực tế mỗi tác vụ;
- nếu audit thủ công 100% chuyên môn thì chi phí quản trị tăng gần theo volume.

**Cốt lõi:** doanh nghiệp muốn tăng chất lượng dịch vụ đồng thời tăng năng suất trên mỗi giờ, nhưng không hy sinh độ chuẩn xác, sự tận tâm hay quyền lợi học viên.

### 1.5. Cộng đồng và hoạt động thương hiệu — tác động gián tiếp đến phòng SB

Hệ sinh thái còn có fanpage Thầy Minh Piano, Group **“CỘNG ĐỒNG HỌC VIÊN – THẦY MINH PIANO”**, những buổi phụ đạo/group call, chia sẻ sheet, minigame và các hoạt động khuyến khích học viên đăng video đàn. Chúng củng cố động lực, tạo sự gắn kết và đôi khi làm thay đổi lưu lượng/loại câu hỏi gửi tới Inbox. Ví dụ có chương trình thử thách TikTok dành cho học viên giai đoạn cuối tháng 10–11/2026; đây là **ngữ cảnh vận hành truyền thông**, không phải tác vụ WU mới hay căn cứ tự thêm một loại nhiệm vụ vào danh mục bảy tác vụ.

Đội sửa bài không hoạt động tách rời Marketing/Sales/CSKH, nhưng ranh giới phân quyền và cơ chế nghiệm thu vẫn phải rõ. Một lời hứa trên fanpage, chương trình khuyến mãi hoặc thông điệp marketing **không tự cấp quyền** cho GV sửa bài cam kết quyền lợi vượt chính sách học viên.

---

## 2. ĐỊNH VỊ “PERSONA THẦY MINH” TRONG HỆ THỐNG

### 2.1. Persona không phải bộ từ viết tắt

Thầy Minh nói như một giáo viên **gần gũi, có quan sát thực, quan tâm thật, hiểu người học và có phương pháp**. Có thể viết `ko`, `đc`, `e`, `a`, `C`, `vs`, `bth` tùy ngữ cảnh và chemistry, nhưng **không được ép mọi câu thành ngôn ngữ chat tuổi teen**. Người lớn tuổi, tình huống nghiêm trọng, thông tin quyền lợi hay nội dung cần chuẩn xác phải ưu tiên dễ hiểu, tôn trọng và đúng mức.

Một reply “có hồn” không hình thành từ việc chèn `^^`, `nha`, “tuyệt vời” liên tục. Nó đến từ việc **nhìn đúng tiến bộ → sửa đúng vấn đề → giúp HV hiểu vì sao → giao thao tác cụ thể → quan tâm phù hợp hoàn cảnh**. Câu khen cần liên quan clip/bối cảnh thật. Tránh nói như bot hoặc như truyền hình.

### 2.2. Đặc điểm hành vi của giọng Thầy Minh

- Có thể mở bằng câu đời thường: “Hi e nhé”, “Ui”, “Ôi trời” đúng ngữ cảnh; không biến thành công thức bắt buộc.
- Phản hồi bằng nhiều bong bóng chat **ngắn vừa phải**, tự nhiên; tránh một khối văn 600 từ hoặc “khen–chê–động viên” vô hồn.
- Không kể lại nguyên văn tâm sự của HV để chứng minh đã đọc (“Mấy hôm nay em ốm nghén… lại đau lưng…”); hãy hỏi han một cách người thật.
- Khen **một quan sát xác minh được** và chỉ rõ cải thiện; không invent “ngón đã hết gãy” khi chưa được GV xác nhận.
- Có sự chủ động gỡ áp lực khi HV gặp biến cố; không đẩy công tác hành chính lên trước con người.
- Dám chỉ lỗi rõ ràng, có chuyên môn và tử tế, không né lỗi bằng lời khen vô thưởng vô phạt.
- Có khả năng điều chỉnh nhịp nói theo từng học viên, không yêu cầu một mẫu reply đồng nhất ở mọi case.

### 2.3. Hình mẫu phản ứng đối với tình huống đặc biệt

**Case học viên bị lũ lụt, mất tài sản/đàn:** trước đây từng có tình huống GV trả lời theo hướng “bảo lưu 90 ngày”, vô tình coi một biến cố lớn như thủ tục hành chính. Bài học quản trị là **người học cần được hỏi về an toàn và hoàn cảnh trước, rồi mới chủ động tháo áp lực học tập**. Các ưu ái vượt chính sách như bảo lưu vô thời hạn **chỉ được cam kết khi có quyền/phê duyệt hợp lệ**. Mẫu giọng được quản lý đánh giá tự nhiên: mở bằng “Ôi trời”, hỏi gia đình có ổn không, chia sẻ thật ngắn, chúc họ ổn thỏa, đề nghị hỗ trợ thực tế khi có thẩm quyền.

**Case học viên ốm nghén sau khi bị nhắc bài:** ưu tiên hỏi thăm ngay, chúc mừng tin vui nếu bối cảnh phù hợp, hỏi thăm sức khỏe vừa đủ, không ép deadline trả bài, không chép lại một loạt triệu chứng. Tách bong bóng theo nhịp đối thoại tự nhiên.

**Case học viên gồng cổ tay:** ưu tiên khen đúng những cải thiện đã quan sát (ví dụ form tay tốt hơn, không còn chĩa ngón nếu GV xác nhận), rồi nói thẳng còn gồng và hướng xử lý. Không biến thành màn tán dương quá đà rồi giao bài chung chung.

### 2.4. Ref sạch và giới hạn mô phỏng giọng

Người quản lý dự kiến xây **thư viện cực lớn các ref sạch theo từng tác vụ**, nhưng tại thời điểm này mới có **nguồn ref sạch tiềm năng từ Sửa bài**, và **chưa nạp số lượng ref đã duyệt vào hệ thống**. Tác vụ Check, Tâm sự, GĐ/XLVĐ, Bảo lưu, Gửi TL, Râu ria **chưa có corpus Gold Ref được phê duyệt**. Mọi ví dụ trong tài liệu hiện tại chỉ là **minh họa / anti-pattern / tình huống**, tuyệt đối không tự đưa vào bảng `approved_gold_references`.

Tài liệu persona chi tiết có trong Master Spec đi kèm; dossier này chỉ xác định **tại sao** persona quan trọng trong chiến lược: bảo toàn cảm giác 1-1 qua nhiều người trực, tăng khả năng Junior viết như một giáo viên tận tâm, nhưng không dùng giọng văn để che lỗi chuyên môn.

---

## 3. HỆ THỐNG GIÁO TRÌNH, KỸ THUẬT VÀ ĐẶC TRƯNG LỖI

### 3.1. Bài tập và nội dung đã xuất hiện trong công việc

Ví dụ các bài/lộ trình được nhắc tới trong kho kiến thức và trao đổi: *Always With Me*, *A Seaside Town*, *Endless Love*, *River Flows in You*, *Yesterday Once More*, bài luyện quãng 6, v.v. Tên bài **không phải dữ liệu nhận diện tiến độ** nếu không gắn đúng HV, thời điểm, đoạn/ô, sheet phiên bản. Một người đang chơi bài X không chứng minh đã hoàn thành mọi bài trước.

Chủ đề kỹ thuật hay gặp: tư thế và form tay, ngón gãy/duỗi, cổ tay thấp hoặc gồng, Staccato, Legato, Rotation, Crossing, Broken Octave, Accent, dấu nối/dấu hóa, dấu chấm dôi, chromatic scale, nhịp/trường độ, ghép hai tay, phân phối lực, chỗ khựng, nhấc ngón, ngón út…

### 3.2. Cách hiểu đúng một “lỗi hiện tại”

Một lỗi từ GV mô tả không chỉ cần `label`. Nó có thể gồm: bài và đoạn cụ thể, biểu hiện, mức độ ảnh hưởng, nguồn video/sheet, nguyên nhân giả thuyết, trạng thái lỗi cũ, hành động cần làm, điều kiện đánh giá lại, mức độ khẩn, xung đột với chỉ định trước. **GV là người xác nhận chẩn đoán; AI có thể gợi cách giải thích nhưng không được nâng giả thuyết thành kết luận.**

Nhiều lỗi cơ tay không thể giải quyết bằng văn bản nếu thiếu minh họa/quan sát. Đã có thảo luận chuyên sâu về trường hợp ngón út: không thể audit “độ sắc bén tuyệt đối” của phương thuốc khi GPT không xem được video, và đôi khi phương án thật là thay đổi cách framing, cảm nhận thả lỏng, luyện tập có giám sát. **Đây là lý do phải thiết kế giới hạn năng lực AI thành quy tắc, không phải chỉ viết một disclaimer.**

### 3.3. Chỉ sửa tối đa 3 lỗi trọng tâm

Nội quy yêu cầu mỗi phiên sửa chỉ tập trung **tối đa ba vấn đề chính**. Việc chọn lỗi không nên dựa trên “liệt kê hết mọi thiếu sót”; ưu tiên mục tiêu bài, mức độ cản trở tiến bộ và khả năng học viên làm được. Đối với case clean pass, không bịa một lỗi để đủ form. Với case pass có lỗi nhỏ, có thể carry-over sang bài mới nếu không bỏ sót lỗi trọng tâm đã được xác minh.

---
## 4. HÀNH TRÌNH HÌNH THÀNH HỆ THỐNG — TỪ THÁNG 8 ĐẾN 17/11/2026

> Đây là **lịch sử phát triển tư duy và quyết định**, không phải danh sách mọi cuộc chat. Mốc thời gian thể hiện giai đoạn được ghi nhận; nơi không có ngày ký chính thức sẽ dùng ngôn ngữ “thảo luận/đối soát” thay vì “đã ban hành”.

### Giai đoạn A — Xây dựng cảm nhận về một phiên sửa bài tốt (khoảng 08/2026)

- Quản lý trực tiếp tạo, phản biện, viết lại nhiều phiên sửa bài; nhận ra **reply chất lượng là tổng hợp của EQ + chuyên môn + sự rõ ràng + sự liền mạch của lịch sử**, chứ không chỉ là “đúng bài”.
- Hình thành **Framework 8 thành tố** và khung tư duy “một phiên sửa bài — tận tâm”.
- Phát hiện không thể ép mọi case vào cấu trúc 7 bước: học viên cần sửa mới phải có “bệnh–thuốc–trả lại”, còn **clean pass** nên ngắn, công nhận đạt và chỉ định đi tiếp; **pass nhưng carry-over** cần chỉ rõ lỗi nhỏ tiếp tục theo dõi.
- Tâm sự được phân mức 1–2–3 theo mức nghiêm trọng. Case lũ lụt là bài học tạo ra tư duy **Human first / Emotional Severity Gate**: đừng ép biến cố thành thủ tục bảo lưu và deadline.
- Bắt đầu xây tư duy **persona Thầy Minh**, sử dụng nhiều bong bóng tin nhắn đời thường, tránh sao chép tâm sự, tránh giọng máy móc.

### Giai đoạn B — Chuyển từ “người viết reply” sang “quản trị đội ngũ” (09–10/2026)

- Nhu cầu mở rộng team khiến việc “quản lý đọc mọi reply và góp ý thủ công” không thể bền vững.
- Bắt đầu phân biệt **Junior/Senior**; Senior không chỉ viết hay mà phải xử lý case khó, giải quyết lỗi kéo dài, có khả năng huấn luyện và phản biện chuyên môn.
- Chấm **Đạt/Không đạt** ngày càng cần nhất quán; nhiều đợt so GPT với nhận định quản lý cho thấy GPT có thể phát hiện lỗi văn bản nhưng dễ **over-flag** vì suy đoán video, thiếu Gallery hoặc không hiểu toàn bộ cụm tin nhắn.
- Đặc biệt, quản lý đặt ra bài toán: **khoanh vùng case đáng kiểm tra thủ công phải cực thông minh, volume nhỏ**. Mở hàng trăm video vì AI “nghi ngờ” là thất bại về vận hành.
- Chuyển tư duy lương từ đơn giá giờ không gắn năng suất sang **WU/giờ**, có tính cấp bậc và hệ số giờ.
- Thảo luận số giờ trực, phân ca, mỗi GV cần có ca đêm; tránh lệch tải và tổn hại tâm lý “người chịu khó bị giao nhiều việc hơn”.

### Giai đoạn C — Chính sách lương và Nội quy bắt đầu hiệu lực (01/11/2026)

- Ban hành **Chính sách lương GV sửa bài online** theo cơ chế WU (chi tiết ở Chương 10), ba rank Trainee/Junior/Senior.
- Nội quy team sửa bài bản 2026 ghi hiệu lực từ 01/11/2026: trách nhiệm xử lý đúng tag, đánh dấu Chưa đọc, đúng thứ tự case từ dưới lên, hiểu bối cảnh, không quá ba lỗi trọng tâm, không tự ý cam kết quyền lợi, quy trình kỷ luật có chứng cứ.
- Điều quan trọng: **WU chỉ được công nhận khi công việc được hoàn tất và đạt yêu cầu**, nhưng việc thực thi trong **tuần khuyến khích đầu tháng 11** có ngoại lệ: một số hành động thực hiện thật vẫn ghi nhận WU dù QAQC Không đạt, với mục đích huấn luyện; **ngoại lệ này không phải cơ chế dài hạn**.

### Giai đoạn D — Xây dựng máy audit và khóa chứng cứ (02–04/11/2026)

- Hệ thống hóa tài liệu **Quy cách phân loại case V1.0 (03/11)**, **RC-2026 V1.1 (03/11)**, **Master Technical Specification GPT Audit/QAQC V1.0**, **SOP chung**, **Human Guide**, **Template Snapshot A–H**.
- Chốt nguyên tắc: muốn quyết định WU phải đi **chứng cứ → đúng người → đúng tác vụ → đủ SOP → đủ QAQC → WU**, tuyệt đối không đảo chiều.
- Hợp nhất 7 tác vụ / 2 Batch / Hybrid và các ngoại lệ: *Bảo lưu + Tâm sự không Hybrid*; Gallery là một phần SB; một lượt nhiều clip không nhân WU.
- Cố định mục tiêu **một tác vụ = một dòng Snapshot** có nguyên văn hành động của đúng GV và nguồn truy xuất.
- Thực tế audit 03/11 lộ lỗi lớn do nhầm phân loại/hành động cũ; quản lý phải đối soát từng trường hợp, từ đó nhấn mạnh không thể dùng tỷ lệ QAQC cao làm bằng chứng hệ thống đếm WU đúng.

### Giai đoạn E — Chuyển sang audit cả đội và phản hồi hằng ngày (04–11/11/2026)

- Bắt đầu quy trình thu ZIP theo GV × ca × Batch, gộp ảnh nối tiếp, xác định tác vụ độc lập, phân loại/QAQC, double-check ngoại lệ, chốt WU theo ca, xuất Excel và feedback PDF.
- Phát hiện lỗi chụp report không hover đúng người, chụp thiếu tin cuối, sticker bị đếm thành Sửa bài, trả lời một phần vấn đề, sai tên bài, nhầm ngày hết hạn khóa…
- **Tuần khuyến khích** có các case không đạt vẫn được giữ WU theo quyết định riêng, nhưng **không có hành động mới** thì không có WU.
- Một số ngày có quyết định **nới ngoại lệ RC-02** hoặc **tạm cho qua Check trình độ** để giảm tắc khi chất lượng dữ liệu đầu vào chưa đồng đều. Đây là **ngoại lệ hiệu chuẩn theo giai đoạn/ngày**, không phủ định quy tắc RC/SOP sau khi có hiệu lực và không được hard-code thành “Check luôn Đạt”.
- Những trường hợp quản lý đối soát xong phải được ghi lại; không âm thầm thay kết quả đã công bố.

### Giai đoạn F — Siết audit chính thức và giảm gánh double-check (khoảng 12–16/11/2026)

- Chủ trương chuyển sang **nghiệm thu nghiêm**: việc không đủ SOP/Framework không được tính WU theo chính sách, trừ ngoại lệ chính thức có hiệu lực.
- Yêu cầu GPT **đọc toàn bộ ZIP**, tự chốt tất cả case đủ bằng chứng; **chỉ đưa quản lý double-check những điểm mà máy thực sự không thể quyết định đáng tin**. Không kéo hàng loạt case vào danh sách chỉ vì thiếu emoji, lời nhắn ngắn hoặc chưa xem video.
- Các số audit từng ngày phải khớp Snapshot có nguồn; quản lý không chấp nhận kết luận tổng ngày nếu thiếu Batch/ZIP/giờ hoặc còn chờ phân định.
- Dữ liệu Google Sheets ngày đã xử lý phải điền **0 WU vào cả ca không có giờ và không phát sinh việc**, không để trống (vì trống là chưa nghiệm thu).
- Hướng phát triển xa hơn được thảo luận: nối **Audit Engine** với Pancake để giảm thao tác ZIP ảnh, rule engine xác minh tác vụ, chứng cứ, cuối cùng đồng bộ Snapshot → WU → hệ thống lương (chưa phải tính năng đã triển khai).

### Giai đoạn G — Nhận ra “AI không chỉ audit mà còn tái thiết kế sản xuất” (16–17/11/2026)

- Quản lý đặt câu hỏi: **nếu GV chỉ nhập chỉ định cũ, lỗi cũ, lời khen cũ và lỗi hiện tại thì AI có thể tạo một phiên sửa bài chất lượng không?**
- Từ đó hình thành tham vọng **AI Copilot ngay trong Pancake**. Mục tiêu ưu tiên: (1) bỏ thời gian crawl lịch sử, (2) bỏ thời gian wording đúng persona Thầy Minh, (3) đỡ case khó, Tâm sự/Hybrid, (4) giám sát có bằng chứng hành vi xử lý danh sách từ dưới lên trên.
- Xác định **AI Context / Student Memory** phải nhớ được lịch sử đúng và có nguồn, không chỉ tóm tắt 2–3 câu rồi hallucinate.
- Tách **teaching decision** khỏi **persona realization** và **pre-send guard**; GV vẫn chịu trách nhiệm chẩn đoán, quyết định flow và duyệt gửi.
- Quản lý dự kiến tự bổ sung **rất nhiều Gold Ref sạch** cho từng tác vụ; trước mắt chỉ có nguồn ref sạch ở Sửa bài, chưa được mặc định có kho đã duyệt.
- Bàn luận tác động AI tăng năng suất x2–3 đến **đơn giá WU** và **ranh giới Junior–Senior**. Đây là giả thiết chiến lược cần pilot; **chưa có quyết định đổi chính sách lương hoặc nâng ngưỡng**.
- Đã soạn `AI_COPILOT_PANCAKE_THAY_MINH_MASTER_SPEC_V1_0.md` làm bản product/engineering spec; hồ sơ bối cảnh này được tạo để agent hiểu nền móng trước khi code.

---

## 5. FRAMEWORK QAQC GỐC — TÀI SẢN TRÍ TUỆ CỐT LÕI

### 5.1. Tám thành tố (giữ nguyên ID gốc)

| Mã | Thành tố | Bản chất quản trị | Dấu hiệu tốt / rủi ro |
|---|---|---|---|
| **T1** | Nhất quán với Chemistry đang có và phiên trước | GV nhớ đúng lịch sử, nhân xưng, quan hệ, lời hứa | Không chào như người lạ nếu đã dạy lâu; không giả vờ nhớ điều chưa có nguồn |
| **T2** | Tính cảm xúc | Thấy được nỗ lực/hoàn cảnh, phù hợp tâm lý | Không lạnh, không tâng bốc rỗng, không ép HV đang khủng hoảng phải học |
| **T3** | Rõ ràng — **RÕ BỆNH, RÕ THUỐC** | Nêu vấn đề chính, hướng xử lý cụ thể, đường đi tiếp | Không chỉ nói “tập thêm”, “chậm lại”; không mâu thuẫn pass và yêu cầu trả lại |
| **T4** | Reason of Mistakes | Giải thích nguyên nhân gây lỗi trên cơ sở phù hợp | Không khẳng định chắc nguyên nhân chưa được quan sát hoặc xác minh |
| **T5** | Chi tiết và thuyết phục trong lời khen | Khen có chứng cứ, đúng điều HV làm tốt/tiến bộ | Không khen “hết gãy ngón” khi clip/đầu vào không xác nhận |
| **T6** | Reason to Take Action | Lý do khiến HV có động lực sửa ngay, thấy lợi ích | Không thuyết giảng dài hoặc phóng đại hậu quả |
| **T7** | Độ sắc bén của phương thuốc | Chọn phương pháp tập phù hợp, có thứ tự, tự kiểm, phạm vi | Không “100 lần” vô căn cứ; không yêu cầu kỹ thuật vượt clip và năng lực HV |
| **T8** | Supportive / sự tận tâm | Hỗ trợ thực chất, tháo khó khăn, hẹn, follow-through | Không gọi việc quan tâm dài dòng là hỗ trợ nếu vấn đề chưa được giải quyết |

### 5.2. Ma trận bắt buộc theo **nguồn Framework gốc**

- **Sửa bài — Junior:** bắt buộc **T2 + T3**.
- **Sửa bài — Senior:** bắt buộc **T2 + T3 + T4 + T5 + T7**.
- **Check trình độ:** nguồn gốc nêu **T2 + T3 + T4 + T5**, song vẫn phải đối chiếu SOP Check riêng; không áp nguyên rubric SB lên Check.
- **Tâm sự / Giải đáp:** nguồn gốc nêu **T2 + T8**; việc nghiệm thu phải gắn SOP cụ thể và mục đích thực tế của tác vụ.
- **Bảo lưu / Gửi tài liệu / Râu ria:** không được tự tạo ma trận bắt buộc giống SB nếu không có tài liệu được duyệt.

**Bộ sổ tay GPT Audit chấm đạt v0.9 (02/11)** là tài liệu **hiệu chuẩn**, không phải chính sách mới. Các ngưỡng điểm thực hành 7+/10 cho Junior và 8+/10 cho Senior từng được nhắc trong trao đổi, nhưng **PDF Framework gốc 1 trang không định nghĩa công thức tính điểm**. Không tự dựng “mỗi T# một điểm” rồi tuyên bố là rubric chính thức.

### 5.3. Vì sao chấm Đạt không đồng nghĩa “reply đủ dài”

Một Junior chỉ cần đạt T2/T3 ở mức đủ, xử lý được vấn đề chính và hướng đi tiếp rõ; không phải viết theo chuẩn Senior. Một Senior có thể ngắn nhưng chất lượng quyết định rất cao. Ngược lại, một tin nhắn đẹp, nhiều cảm xúc, đầy đủ câu từ vẫn có thể **không đạt** nếu thiếu rõ bệnh/thuốc hoặc bỏ một vấn đề trọng tâm mà bằng chứng cho thấy phải xử lý.

Chú ý **T3 và T7 khác nhau**: T3 hỏi “học viên biết làm gì chưa?”, T7 hỏi “phương pháp đó có tối ưu và đánh trúng nút thắt chưa?”. AI có thể đọc văn bản để đánh giá phần lớn **độ rõ**, nhưng không thể xác minh **độ đúng của chẩn đoán trên video** chỉ từ text.

### 5.4. Ba flow sửa bài đã được hiệu chuẩn

| Flow | Tình huống | Phải có gì | Không ép làm gì |
|---|---|---|---|
| **A — SỬA RỒI TRẢ** | Lỗi trọng tâm chưa đạt yêu cầu | Chỉ lỗi + vị trí/cách nhận diện + cách tập + phạm vi trả lại/mốc tiếp | Không giao bài mới làm loãng khi lỗi phải sửa |
| **B — PASS + CARRY-OVER** | Đã đạt mục tiêu, còn lỗi nhỏ theo dõi ở bài mới | Cho qua rõ ràng; nhắc lỗi nhỏ, cách lưu ý; giao bài tiếp | Không bắt quay toàn bài cũ khi không cần |
| **C — CLEAN PASS** | Đạt, không có lỗi cần sửa ngay | Công nhận điểm đạt, nêu phần tiếp theo và đích gửi | Không bịa bệnh để đủ T3 |

Phân biệt **quyết định pass/return** với **việc viết lời pass/return**: model có thể giúp nói rõ, nhưng trách nhiệm quyết định học viên đủ để đi tiếp thuộc người chuyên môn có nguồn clip/sheet.

### 5.5. Quy trình sửa bài 7 bước (quy trình tinh gọn)

1. **CHECK:** đọc 2–3 lượt trả bài cũ và chỉ định trước để hiểu bối cảnh.
2. **CHÀO:** mở lời/ice-breaking và tín hiệu cảm xúc thích hợp.
3. **KHEN:** tìm điểm thật để ghi nhận, tăng cảm giác được theo sát.
4. **CHÊ/CHỈ LỖI:** xác định rõ lỗi trọng tâm cần sửa.
5. **GIẢI PHÁP:** đưa cách tập cụ thể và/hoặc chỉ định phần mới đúng flow.
6. **DẶN DÒ:** lưu ý trọng yếu để tránh tập sai hoặc quá tải.
7. **HẸN HÒ:** hẹn mốc trả bài cụ thể theo quy trình (tài liệu có đề xuất dưới 5 ngày).

**Không được diễn giải máy móc:** các bước là sơ đồ xử lý, không có nghĩa mọi reply phải đúng bảy đoạn hoặc bảy bong bóng. Flow C có thể bỏ bước “chê”. Hẹn ngày/mốc phải dựa trên lịch và bối cảnh thực tế, không tự dựng deadline nếu chưa biết.

### 5.6. Một phiên là **cụm hành động**, không phải một bong bóng

GV có thể gửi 3–6 tin nối tiếp; screenshot 1 chỉ có lời khen, screenshot 2 có lỗi, screenshot 3 có chỉ định và hẹn. Audit phải **ghép toàn phiên**, nhưng vẫn chỉ xét hành động mới của đúng GV. Cắt một mẩu và kết luận “thiếu T3” là lỗi audit. Một case có lịch sử nhiều năm cũng không có nghĩa tất cả lịch sử là tác vụ WU của hôm nay.

---

## 6. PHÂN LOẠI TÁC VỤ VÀ CÁC QUAN HỆ HYBRID

### 6.1. Danh mục chính thức 7 tác vụ

| Tác vụ | Nhóm report | WU/lượt | Mục tiêu xử lý | Lưu ý không nhầm |
|---|---|---:|---|---|
| **Sửa bài (SB)** | Batch 1 | **1,00** | Đánh giá lượt trả bài theo giáo trình, hướng tập/học tiếp | Nhiều clip cùng lượt vẫn một SB |
| **Check trình độ** | Batch 1 | **1,00** | Đánh giá video đầu vào, xác định mốc học, Note/bàn giao Sales | Không phải trả bài thông thường |
| **Tâm sự** | Batch 2 | **0,50** | Phản hồi một nhu cầu cảm xúc/hoàn cảnh đủ đáng kể | Không gán mọi lời than nhẹ thành 0,5 |
| **Giải đáp / Xử lý vấn đề (GĐ/XLVĐ)** | Batch 2 | **0,30** | Giải đáp kiến thức hoặc xử lý sự cố thực chất | Một câu ngắn vẫn có thể là GĐ nếu đã giải quyết đúng |
| **Bảo lưu** | Batch 2 | **0,30** | Hoàn tất thao tác bảo lưu và xác nhận cho HV | Hỏi “có muốn bảo lưu không” chưa phải đã bảo lưu |
| **Gửi tài liệu (Gửi TL)** | Batch 2 | **0,25** | Bàn giao học liệu/drive theo luồng onboarding | Gửi sheet/Gallery ngay trong SB không tạo Gửi TL riêng |
| **Râu ria** | Batch 2 | **0,10** | Phản hồi xã giao, xác nhận việc phụ effort thấp | Sticker đúng tác vụ; gửi 6 dòng nhạc lựa chọn thuộc Râu ria |

**WU là đơn vị khối lượng công việc đạt chuẩn**, không phải “số tiền được trả cho một hành động”. Tổng WU và hiệu suất ca chỉ được tính sau khi đã loại sai chứng cứ và QAQC theo giai đoạn áp dụng. Việc nhận diện tác vụ chính xác hơn việc chỉ đếm tin.

### 6.2. Ranh giới một phiên và nhiều phiên

- Một lượt HV gửi 2–3 clip/bài và GV trả lời trong **một mục tiêu xử lý** → **01 SB** nếu hoàn tất.
- Sau khi lượt trước kết thúc, HV có **yêu cầu mới độc lập** và GV xử lý tiếp → có thể phát sinh **phiên mới**. Không đặt ngưỡng cứng “sau 5 phút” hoặc “cách 1 giờ”.
- Một phản hồi kỹ thuật/Gallery gắn trực tiếp với lỗi đang sửa là **bộ phận của SB**.
- Một vấn đề khác thật sự độc lập (ví dụ sửa bài + tư vấn chọn đàn) có thể tạo **SB + GĐ/XLVĐ** nếu đủ chứng cứ từng phần.
- Một yêu cầu có nhiều bong bóng chat không sinh WU theo số bong bóng. Hai report chụp cùng một hành động không sinh 2 WU.

### 6.3. Ma trận Hybrid bắt buộc nhớ

| Tổ hợp | Cách hiểu |
|---|---|
| SB + Tâm sự đáng kể | **Có thể Hybrid** nếu hai nhu cầu độc lập và xử lý đạt cả hai; report tách 2 Batch |
| SB + GĐ/XLVĐ **ngoài** lỗi đang sửa | **Có thể Hybrid** nếu vấn đề thứ hai thực sự độc lập |
| Tâm sự + GĐ/XLVĐ | **Có thể Hybrid** cùng Batch 2 nếu đủ hai nhu cầu, kết quả và chứng cứ |
| Bảo lưu + GĐ/XLVĐ khác | **Có thể Hybrid** nếu thủ tục và vấn đề khác đều giải quyết đủ |
| **Bảo lưu + Tâm sự** cùng một case | **KHÔNG Hybrid** theo quy tắc loại trừ đã khóa; đồng cảm thuộc xử lý Bảo lưu khi HV chủ động xin bảo lưu |
| **Tâm sự → Bảo lưu** | Có thể là **hai phiên nối tiếp độc lập**, chỉ khi phiên Tâm sự hoàn tất trước và HV đồng ý bảo lưu sau đề nghị của GV |
| Gửi TL + gửi 6 dòng nhạc | Có thể hai tác vụ 0,25 + 0,10 nếu thực hiện đủ riêng biệt |
| SB + Gallery/giải thích lỗi đang sửa | **Không Hybrid**; là bản chất của SB |
| Check + phân tích kỹ thuật đầu vào | **Không Hybrid**; là nội dung của Check |

Những mốc ranh giới chưa được ban hành chi tiết phải chuyển người có thẩm quyền **CHỜ PHÂN ĐỊNH**, không dùng prompt để tạo quy tắc mới.

### 6.4. Case khó và cơ chế Junior → Senior

Quy cách case v1.0 ghi: một **lỗi kỹ thuật lặp lại trên hai phiên** đã được Junior hướng dẫn và dùng tài liệu/Gallery phù hợp nhưng vẫn không có tiến triển rõ được nâng thành **case khó** khi vượt ngưỡng đã định trong văn bản: văn bản dùng cách nói **“qua hơn hai phiên”**; vì vậy khi đếm cần dựa đúng chuỗi phiên và điều kiện, không tự nâng mọi lỗi xuất hiện đúng hai lần. Junior phải có khả năng chủ động nhận ra ngưỡng này và bàn giao đúng tuyến.

Ngoài lỗi kéo dài còn có: mất động lực nghiêm trọng, phản hồi tiêu cực phức tạp, tranh chấp, các ca khó về kỹ thuật sư phạm, vượt quyền cam kết quyền lợi. Junior **được quyền chuyển case khó đúng quy trình**, không phải cứ khó là đẩy qua Senior để tránh trách nhiệm. Senior có trách nhiệm tiếp nhận, phản biện chẩn đoán, tìm phương pháp hoặc đưa quản lý phân xử nếu vượt thẩm quyền.

**Quy tắc WU:** Junior chỉ bàn giao chưa hoàn tất tác vụ chính thì không tự nhận WU của tác vụ đó; Senior hoàn tất đạt chuẩn mới có thể xét WU. **Case khó hiện không có hệ số WU cao hơn chỉ vì khó**, dù đây là vấn đề bất cân xứng effort đang được nghiên cứu.

### 6.5. Vấn đề case khó trong bối cảnh AI

Một case Hybrid không thể được xử lý bằng phép nối “mẫu Tâm sự” + “mẫu Sửa bài” vô cảm. AI phải biết khi nào **cảm xúc có quyền ưu tiên**; khi nào phải tạm ngừng giao bài; khi nào tác vụ thực chất là Bảo lưu; khi nào phải xin xác nhận quyền hạn; và khi nào người trực phải chuyển Senior/quản lý.

Một ngưỡng chất lượng cao không có nghĩa **reply càng dài càng tốt**. Ở case thảm họa, một câu hỏi đúng và một hỗ trợ đúng có thể giá trị hơn 200 từ động viên được sinh từ prompt.

---
## 7. CƠ CẤU TỔ CHỨC, VAI TRÒ VÀ TƯ DUY QUẢN TRỊ NGƯỜI

### 7.1. Các vai trò chính

- **Quản lý/Chủ hệ thống:** xác lập khung chất lượng, quy trình, trách nhiệm, chuẩn nghiệm thu; phê duyệt case ngoại lệ, tranh chấp, WU, chế tài, thăng cấp và ngân sách; điều phối nhân sự và kiểm soát chi phí.
- **Giáo viên Trainee:** tập sự, được đào tạo và kiểm soát chặt hơn, không tự nhận các ca vượt năng lực; chính sách có mô tả tối đa 03 tháng ở cấp tập sự trước khi đánh giá phương án tiếp theo.
- **Junior:** lực lượng xử lý độc lập tác vụ thường ngày; bắt buộc T2/T3 khi sửa bài; phải bàn giao case khó đúng quy trình.
- **Senior:** xử lý tác vụ khó, lỗi kéo dài, tình huống cảm xúc/chuyên môn phức tạp và có năng lực thẩm định/huấn luyện; yêu cầu T2/T3/T4/T5/T7 trong SB; được nhận hệ số cấp bậc.
- **Sales/CSKH:** tư vấn, tiếp nhận hồ sơ/học liệu, bàn giao khách check trình độ, phối hợp quyền lợi/hỗ trợ ngoài nội dung bài học.
- **QAQC/auditor (người hoặc GPT):** kiểm tra chứng cứ, nhiệm vụ, SOP, Framework; phải phân biệt lỗi report với lỗi chất lượng; không thay quyền quyết định cuối của quản lý.
- **Kế toán/người vận hành lương:** sử dụng bảng số liệu WU/giờ/ca đã khóa để tính lương và xuất phiếu; không tự sửa công nhận WU bằng cách đổi công thức để che dữ liệu thiếu.

### 7.2. Nguyên tắc bất biến về trách nhiệm

**“Có AI hỗ trợ” không chuyển trách nhiệm sư phạm từ GV sang model.** Đặc biệt, một Junior có thể có lời reply 9/10 nhờ AI nhưng vẫn chưa có năng lực phán đoán một lỗi ngón/cổ tay phức tạp. Thăng Senior cần chứng minh **năng lực ra quyết định**, không chỉ kỹ năng viết văn hay tốc độ generate.

**“Không xử lý được” khác với “không muốn xử lý”.** Junior chuyển case vượt thẩm quyền đúng quy trình là hành vi tốt; tự ý né tác vụ thấp WU hoặc lạm dụng chuyển Senior là hành vi cần xem xét theo nội quy.

**“Không thấy lỗi” khác với “chưa xác minh”.** Cả đánh giá nhân sự lẫn review chuyên môn đều phải có evidence; không dùng AI suy diễn trách nhiệm từ ảnh thiếu.

### 7.3. Động lực phân cấp Junior–Senior trước và sau AI

**Trước AI:** Senior thường có lợi thế về diễn đạt, EQ, giải thích nguyên nhân, khen có cơ sở và đề xuất phương thuốc; Junior được training để đạt tối thiểu, Senior xử lý phần khó.

**Sau AI (giả thiết):** AI có thể san bằng **câu chữ, mức lịch sự, cấu trúc và khả năng giải thích sơ bộ**. Vì vậy, nếu thăng cấp chỉ nhìn “bản reply cuối nhìn có đủ thành tố hay không”, ranh giới Senior bị đe dọa. Cần đánh giá riêng: năng lực xác minh video, chẩn đoán, ưu tiên lỗi, phản biện AI, xử lý case khó, quyết định pass/return, quản trị quyền lợi và nâng chất lượng tuyến dưới.

**Tình trạng:** tái định nghĩa Senior theo năng lực “ra quyết định đúng trong vấn đề khó” là **định hướng chiến lược đang thảo luận**, không tự sửa rank/chính sách hiện có.

### 7.4. Lịch sử bài toán cơ cấu nhân sự

Đã có các kịch bản tài chính so **một Senior làm 45 giờ/tuần** với **ba Senior mỗi người 36 giờ/tuần**, sử dụng dải đơn giá trung bình 36–49k/giờ, thảo luận nâng thưởng cấp bậc Senior **25%** thay cho **20%** để tăng động lực phấn đấu. Các mô phỏng này giúp quản lý hiểu tác động quỹ lương, **không chứng minh ba Senior tương đương một Senior về tổng giờ hay case khó** và **không phải quyết định tăng 25% đã ban hành**. Hệ số Senior trong PDF chính sách hiện có là **x1,20**.

Số GV trực tiếp biến động theo thời điểm; từng có nhóm khoảng 5 người và các ngày audit 7–8 người. **Không hard-code “team luôn có N người”**. Workbook quản lý lịch có thể có 12 **vị trí hàng/slot** chứ không đồng nghĩa 12 nhân sự đang trực mỗi ngày.

---

## 8. ĐIỀU PHỐI CA TRỰC, HÀNH VI LÀM VIỆC VÀ NỘI QUY

### 8.1. Năm ca nghiệp vụ

Các bucket: **Ca sáng / Ca trưa / Ca chiều / Ca tối / Ca khuya**. Một người có thể có nhiều giờ trong một ca và đăng ký ca theo tuần. Theo chính sách, mỗi ca là đơn vị xác định **số giờ làm, WU, WU/giờ và đơn giá lương tương ứng**. Giờ thuộc cùng bucket được cộng dồn dù không liên tục; giờ thuộc bucket khác tính riêng kể cả kề sát nhau. Chính sách ghi đăng ký mỗi ca từ **2 giờ** trở lên.

Điều phối lịch cần quan tâm công bằng: số ca, tổng giờ, ca khuya/đêm, độ khó case, khả năng chuyên môn, nguồn công việc, ngày nghỉ và năng lực chịu tải. Trong các bài toán phân ca thực tế, quản lý đã muốn mỗi GV có ít nhất **một ca đêm**, còn các ca khác tương đối đồng đều. **Đây là yêu cầu xếp ca trong đợt tương ứng, không tự coi là luật lặp vĩnh viễn khi không có quy chế mới.**

### 8.2. Quy tắc thao tác Pancake cần AI hiểu

1. Bắt đầu phiên sửa bài phải đánh dấu **“Chưa đọc”** theo Nội quy.
2. Chỉ tiếp nhận/xử lý hội thoại có tag **HỌC VIÊN**, ngoại trừ tác vụ **Check trình độ** theo quy định.
3. **Xử lý các hội thoại trong danh sách từ dưới lên trên**; thay đổi thứ tự trong trường hợp ưu tiên đặc biệt phải có xác nhận quản lý.
4. Phải nắm được bối cảnh, phản hồi và chỉ định trước khi quyết định hướng sửa.
5. Không quá 3 lỗi trọng tâm mỗi phiên; ưu tiên chỗ cốt lõi.
6. Kiểm tra tên, nhân xưng, tên bài, mốc thời gian và nội dung trước khi gửi.
7. Bàn giao case vượt thẩm quyền và các vấn đề có rủi ro đúng quy trình.
8. Không tự cam kết hoàn tiền/giảm học phí hoặc quyền lợi đặc biệt; không tự sửa tag, chặn học viên, cấp Editor thay vì Viewer cho tài liệu.

### 8.3. Hai hoạt động dễ bị nhầm: “crawl lịch sử” và “xử lý từ dưới lên”

- **Crawl lịch sử:** vào một hội thoại và kéo lên để xem các phiên cũ, chỉ định cũ, lời khen cũ. Copilot được tạo ra để **giảm hoặc thay thế thao tác này bằng context card**. Không cuộn lên **không phải vi phạm** nếu giáo viên đã có/đã kiểm tra bối cảnh chính xác.
- **Thứ tự xử lý từ dưới lên:** thứ tự **những hội thoại khác nhau trên queue Pancake**, để tránh ưu tiên tin dễ/đang nổi lên mà bỏ các tin cũ. Đây là **nghĩa vụ tổ chức công việc** theo Nội quy. Agent không được xem đây là thao tác scroll trong cùng hội thoại.

Để phát hiện sai thứ tự phải có **snapshot thứ tự hàng đợi, filter/sort/tab hiện tại, thời điểm snapshot, danh sách actionable, thực tế GV chọn và hoàn tất case, ngoại lệ ưu tiên được duyệt**. Queue có thể tự thay đổi khi có tin mới, khi đánh dấu chưa đọc hoặc khi GV khác cùng thao tác; vì vậy **không kết luận vi phạm dựa trên vị trí case ở một screenshot đơn lẻ**. Behavior audit ban đầu nên chỉ gắn cờ nghi vấn có nguồn và quản lý quyết định.

### 8.4. Chế tài và quyền giải trình

Nội quy 2026 (văn bản đã được tra cứu) quy định phân nhóm **Nhẹ / Trung bình / Nghiêm trọng**, nhắc nhở/khắc phục, lập biên bản theo mức; **3 lần nhắc nhở tương đương 1 biên bản; 3 biên bản trong 6 tháng** dẫn đến xem xét/quyết định thôi việc theo chính văn bản; sau **6 tháng không có vi phạm trung bình trở lên** có cơ chế xóa hiệu lực tích lũy biên bản. Cần luôn áp dụng phiên bản Nội quy có hiệu lực và thủ tục nhân sự thực tế; **AI không là người ra quyết định xử phạt**.

Các nguy cơ đã được thảo luận: tự ý bỏ ca vì biết hiệu suất dưới 3 WU/h, cố tình bỏ tác vụ thấp WU, tự chuyển Senior, không theo thứ tự xử lý. Quản lý muốn cơ chế có tác dụng ngăn động cơ “chạy theo WU” nhưng không phạt máy móc việc đến trễ nếu vẫn làm tốt (trừ hậu quả thật hoặc điều kiện cụ thể theo Nội quy).

### 8.5. Vùng mâu thuẫn: phạt tự ý bỏ ca

- **Văn bản Nội quy (2026) đã đọc** có cơ chế bù WU theo **tổng WU đạt của GV cùng trực trong thời gian bỏ ca**, đổi thành tiền chia cho những GV cùng trực.
- **Thảo luận quản lý muộn hơn** bổ sung tình huống **không có GV cùng ca**: xem xét lấy **WU trung bình của chính GV trong khoảng thời gian bỏ ca ×2**, tiền sung vào quỹ toàn team.

Hai cách tính thuộc **hai tình huống/phạm vi khác nhau** và chưa được xác minh có cùng nằm trong bản ban hành cuối hay không. **Đánh dấu `NEEDS_POLICY_CONFIRMATION` trước khi code chế tài hoặc công thức phạt.** Không gọi phương án thảo luận là luật đang có hiệu lực nếu chưa có tài liệu phê duyệt.

### 8.6. Rủi ro quản trị khác

- GV có thể bỏ việc phụ effort thấp để tối ưu lương giờ.
- GV có thể báo cáo trùng ảnh/tin cũ để tăng WU.
- GV có thể làm “nhìn có vẻ đủ QAQC” nhưng bỏ qua phần khó của học viên.
- Nếu dashboard chỉ vinh danh WU/giờ, Senior nhận nhiều case phức tạp có thể bị đánh giá kém công bằng.
- Nếu phát hiện vi phạm sai người (hover sai), rủi ro đạo đức và lòng tin nhân sự rất lớn.

**Ưu tiên quản trị:** công bằng trong xác nhận công, đúng sự thật, có cơ chế giải trình, không tạo động lực chạy số bỏ chất lượng.

---

## 9. TÁC VỤ NGOÀI SỬA BÀI: LUỒNG NGHIỆP VỤ THỰC TẾ

### 9.1. Check trình độ (khác SB)

Người học/khách đã có nền tảng gửi video để đánh giá năng lực. GV xem video, ghi nhận ưu/nhược, nguyên nhân kỹ thuật đủ căn cứ và **đề xuất điểm bắt đầu phù hợp** trong chương trình. Theo bản SOP Check được cung cấp, GV viết **Note Pancake** và bàn giao cho **Sales**; **không tự gửi nhận xét đầu vào cho khách hàng**. Luồng cần xác định đối tượng, xưng hô (người lớn, trẻ em, phụ huynh), kiểm tra lịch sử tư vấn, không khẳng định chuyên môn chưa nhìn video, và đảm bảo bước bàn giao/đánh dấu Chưa đọc theo SOP đang áp dụng.

**Đặc biệt:** việc một số ngày audit tạm auto Đạt Check khi thiếu dữ liệu không tự biến “Check = luôn đạt” thành rule. Trong môi trường sản xuất, nếu không chứng minh được bước nghiệp vụ bắt buộc thì phải xử lý theo hiệu lực SOP, phân biệt **bằng chứng thiếu** với **bước thật sự không làm**.

### 9.2. Tâm sự

Nhu cầu có thể là khó khăn cá nhân, nản kéo dài, biến cố, niềm vui lớn; không căn cứ chỉ vào từ khóa “buồn”, “bận”. Đã phân nhóm thực hành **Cấp 1/2/3**: ví dụ cấp nhẹ như nản/bận/đàn hỏng nhẹ, cấp trung bình như chia tay/chăm bệnh/mất việc/di chuyển, cấp nghiêm trọng như thiên tai/tang chế/bệnh nặng. Phân loại này là **khung thực hành theo bối cảnh đã thảo luận**, không phải tài liệu SLA/triage độc lập có đầy đủ quyết định hiệu lực ở mọi trường hợp.

Logic chung: nhận ra nhu cầu cảm xúc, trả lời tự nhiên, quan tâm, hỗ trợ trong quyền hạn, **không ép phải sửa bài ngay**. Nếu cuộc nói chuyện đồng thời có SB, chỉ cộng Tâm sự độc lập khi thực sự có việc cảm xúc đáng kể được xử lý phù hợp và có report hai Batch hợp lệ.

### 9.3. Giải đáp / Xử lý vấn đề

Có thể là hỏi học thuật piano, không xem được drive, vướng quyền truy cập, không nhận tài liệu. Một câu học thuật được giải đáp đầy đủ dù ngắn vẫn là GĐ; một câu hỏi xác nhận vận hành đơn giản có thể chỉ Râu ria. GV được ghi nhận Xử lý vấn đề khi thực hiện đúng phần trách nhiệm, kiểm tra nguyên nhân và bàn giao cho kỹ thuật đúng quy trình, **không nhất thiết phải đợi IT sửa xong**, nhưng phải ghi rõ bước tiếp theo cho HV. Tự gây lỗi rồi tự sửa **không tạo WU mới**.

### 9.4. Bảo lưu

Nhu cầu dừng tạm thời thời gian học, điều chỉnh ngày/điều kiện học. Cần xác minh quyền lợi và điều kiện, thực hiện thao tác hệ thống/hồ sơ (trong quy trình liên quan có trường thời hạn LA-SD/LA-ED/ED), **xác nhận hoàn tất cho HV** rồi mới xét WU. Đề xuất bảo lưu hoặc chỉ hỏi HV có muốn không **chưa phải tác vụ đã hoàn tất**. Chuyện kể cảm xúc trong chính yêu cầu bảo lưu do HV khởi phát **không Hybrid Tâm sự**. Các ưu ái đặc biệt phải có thẩm quyền.

### 9.5. Gửi tài liệu

Trong luồng onboarding, kiểm tra thông tin người nhận và đúng tài liệu/Drive, quyền **Viewer** thay vì Editor, thông tin đăng ký/ngày bắt đầu và xác nhận quyền truy cập. Không nhầm việc gửi thêm một sheet/Gallery phục vụ bài đang sửa là nghiệp vụ Gửi tài liệu mới. Cách xử lý phải bám SOP tác nghiệp thực tế, không suy đoán người nhận/đường dẫn từ tin nhắn cũ.

### 9.6. Râu ria

Việc phụ effort thấp, tương tác xã giao/sticker/xác nhận đơn giản; có giá trị WU thấp nhưng không phải việc “không cần làm”. Một hành động sticker mới của GV hôm nay không làm phát sinh lại 1 WU cho phiên sửa bài dài đã gửi từ hôm qua hoặc GV khác. **Gửi 6 dòng nhạc theo lựa chọn** thuộc Râu ria, không tự nâng thành Gửi TL hoặc Giải đáp.

### 9.7. Quy tắc theo nghiệp vụ quan trọng với hệ thống AI

Mỗi loại tác vụ cần có **logic hoàn tất riêng, hỗ trợ/điểm dừng riêng, quyền hạn riêng, bộ reference riêng, cách audit riêng**. Hệ thống không được thiết kế “một prompt sửa bài dùng cho mọi việc” rồi đánh giá bằng một thang T2/T3 toàn cục.

---

## 10. CHÍNH SÁCH LƯƠNG WU ĐANG CÓ — VÌ SAO THIẾT KẾ NHƯ VẬY?

### 10.1. Chuyển đổi cơ chế lương

**Giai đoạn trước (mô tả lịch sử):** lương theo đơn giá giờ × hệ số giờ, có các biến thể cuối tuần/khung giờ; thiếu ràng buộc đủ mạnh giữa số việc hoàn thành, chất lượng từng việc và thu nhập, dễ phát sinh câu hỏi “người làm nhiều và tốt có được thưởng xứng đáng không?”.

**Từ 01/11/2026 [OFFICIAL]:** cơ chế trả công dựa trên **hiệu suất WU đạt chuẩn trong từng ca**; tiền không tính theo “một tin = x đồng” mà dựa trên đơn giá giờ thuộc ngưỡng hiệu suất, nhân số giờ được xác nhận và hệ số tương ứng. Mục đích: khuyến khích sản lượng đạt chất lượng, minh bạch giữa nhân sự, có đường phát triển cấp bậc, bảo vệ quỹ lương.

### 10.2. Đơn vị WU chính thức

| Loại công việc | WU |
|---|---:|
| Sửa bài | **1,00** |
| Check trình độ | **1,00** |
| Tâm sự | **0,50** |
| Giải đáp/Xử lý vấn đề | **0,30** |
| Bảo lưu | **0,30** |
| Gửi tài liệu | **0,25** |
| Râu ria | **0,10** |

Những tỷ lệ này phản ánh **quy ước quản trị khối lượng**, **không phải đơn giá bán hoặc thu nhập trực tiếp từ mỗi thao tác**. Chỉ được cộng khi đã nhận diện đúng phiên, đúng tác vụ và đủ điều kiện theo policy đang hiệu lực.

### 10.3. Bảng ngưỡng và đơn giá ghi trong chính sách ngày 01/11/2026

| Hiệu suất ca (WU/giờ) | Đơn giá cơ sở / giờ |
|---|---:|
| Dưới **3** | Văn bản lương: “xem xét lại lý do”; Nội quy nêu hướng không thanh toán lương hiệu suất trừ ngoại lệ quản lý xác minh |
| Từ **3** đến dưới **5** | **28.000đ** |
| Từ **5** đến dưới **7** | **36.000đ** |
| Từ **7** đến dưới **10** | **49.000đ** |
| Từ **10** đến dưới **14** | **55.000đ** |
| Từ **14** trở lên | **59.000đ** |

**Chú ý dữ liệu nguồn tự mâu thuẫn:** ở Mục V.2.b chính sách có câu “Junior có thể đạt mức đơn giá hiệu suất cao nhất **55.000đ/giờ**”, nhưng **bảng ngưỡng** tại Mục III ghi mức cao nhất **59.000đ/giờ**. Đây là điểm cần quản lý sửa/giải thích theo hiệu lực; **agent không được tự chọn sửa văn bản theo ý mình**. Trong các mô phỏng tính WU/giờ, phải hiển thị xung đột này ở danh sách `POLICY_CONFLICT` trước khi áp dụng quy tắc thưởng/giới hạn cấp bậc.

### 10.4. Công thức cơ bản

```text
WU_Ca = Σ (SỐ TÁC_VỤ_ĐƯỢC_NGHIỆM_THU × WU_MỖI_TÁC_VỤ)
HIỆU_SUẤT_CA = WU_Ca / GIỜ_LÀM_HỢP_LỆ_CA
LƯƠNG_CA = Σ(giờ của từng phần hệ số × đơn giá ca × hệ số giờ phần đó × hệ số rank)
TỔNG_THU_NHẬP_THÁNG = Σ lương các ca hợp lệ + khoản thưởng/điều chỉnh có căn cứ
```

Nếu ca có giờ thuộc hai mức hệ số, phải chia từng phần giờ khi nhân; không lấy x1,5 áp cho toàn bộ 30 giờ đầu chỉ vì tuần đã vượt 30 giờ. WU không đủ chuẩn không dùng nâng ngưỡng hiệu suất **trừ đúng giai đoạn đã có ngoại lệ thí điểm riêng được quản lý chốt**.

Ví dụ trong chính sách: 4 giờ, 28 WU đạt => 7 WU/giờ => đơn giá 49.000đ/giờ. Với hệ số giờ 1,00: Trainee 166.600đ; Junior 196.000đ; Senior 235.200đ (chưa thêm điều chỉnh).

### 10.5. Hệ số giờ và cấp bậc

**Hệ số giờ theo chính sách 01/11:** 30 giờ làm hợp lệ đầu trong tuần **x1,0**; phần giờ vượt 30 giờ/tuần **x1,5**; ngày lễ/dịp đặc biệt theo bảng **x2,0**. Các hệ số khác hoặc cách cộng chồng mức vào ngày lễ cần kiểm tra chính sách/ngoại lệ cụ thể, **không suy đoán**. Một số Google Sheets lịch còn có các ô lựa chọn hệ số x2,5/x3 để phục vụ tính toán; sự tồn tại của công thức không đồng nghĩa mọi GV được tự chọn các mức đó trong mọi ngày.

**Hệ số rank:** Trainee **x0,85**; Junior **x1,00**; Senior **x1,20**. Senior nhận x1,20 ngay khi được công nhận cấp bậc, **không cần đạt một WU/h bổ sung để kích hoạt rank**. Case khó **không tự cộng WU cao hơn** theo văn bản hiện có.

### 10.6. Ngưỡng tối thiểu và thiếu nguồn công việc

Nội quy ghi hiệu suất dưới **3 WU/giờ** không thanh toán lương hiệu suất **trừ ngoại lệ đã được quản lý xác minh** khi có mặt làm việc nhưng không đủ tác vụ để xử lý; quản lý có thể quy đổi hiệu suất theo ngưỡng được văn bản cho phép. Vì việc này ảnh hưởng tiền lương, phải lưu **bằng chứng thiếu nguồn, ai xác minh, ai phê duyệt, lý do, số giờ liên quan**. Không gọi tự động “ca không có việc = GV lười”.

Không có report khác với **còn thiếu ZIP report**. 0 giờ + 0 WU đã kiểm kê khác với dữ liệu chưa được nhập. “Không có việc” chỉ được xác nhận sau khi kiểm nguồn, không phải suy ra từ bảng trống.

### 10.7. Giai đoạn tuần khuyến khích và tuần chính thức

- **Tuần khuyến khích đầu 11/2026 [OBSERVED]:** quản lý từng chốt **có xử lý việc thực tế dù Không đạt QAQC vẫn giữ WU** để tập trung feedback; các việc không có hành động mới, trùng, giả/không xác minh vẫn **0 WU**. Phải gắn cờ theo ngày và nguồn quyết định.
- **Giai đoạn audit chính thức sau đó [AGREED]:** nhiệm vụ không đạt SOP/Framework **không nghiệm thu WU**, theo nguyên tắc chính sách; không mang ngoại lệ khuyến khích sang ngày sau.

**Phân biệt hai chiều dữ liệu:** `qa_result` (Đạt/Không đạt/Chờ), `wu_recognized` (giá trị thực sau quy tắc thời điểm/ngoại lệ). Không suy rằng mọi dòng `Không đạt` trong snapshot lịch sử có 0 WU; cũng không suy rằng các dòng đó là sai chính sách, vì có thể nằm trong tuần khuyến khích.

### 10.8. Định hướng lương khi AI nâng năng suất x2–3 — **CHƯA BAN HÀNH**

Quản lý đặt giả thiết Copilot cắt được crawl + wording, có thể tăng năng suất mỗi giờ **gấp đôi hoặc ba**. Điều này có thể làm nhiều GV chạm mức 59k/h, mất phân hóa ngưỡng. Đã thảo luận phương án nâng ngưỡng 1,5 lần, chạy pilot 2–4 tuần, đo **chi phí trên mỗi WU đạt**, nhưng **không có quyết định thay bảng ngưỡng hay giảm lương**. Muốn sửa chính sách phải kiểm cả sự công bằng case khó, AI cost, số giờ thực tế, capacity, chất lượng và quyết định của quản lý.

**Một nguyên tắc chiến lược:** AI nên giúp GV tốt tăng thu nhập giờ và doanh nghiệp giảm chi phí/WU cùng lúc; không tạo cảm giác GV làm nhanh gấp 3 nhưng luôn bị dời ngưỡng gấp 3 để thu nhập đứng yên.

### 10.9. Kỳ lương, thưởng và ranh giới giữa ghi nhận với thanh toán

Theo văn bản chính sách, **kỳ lương tính từ ngày 01 đến ngày cuối tháng và thanh toán vào ngày 05 của tháng kế tiếp**. Thu nhập tháng là tổng lương các ca hợp lệ cộng các khoản thưởng/điều chỉnh có căn cứ. Người viết tool cần phân biệt **giờ đã đăng ký**, **giờ hợp lệ**, **WU đã nghiệm thu**, **đơn giá ca**, **hệ số giờ**, **hệ số rank**, **thưởng/khấu trừ** và **số tiền thực nhận**. Mọi phần tiền chưa có quyết định hoặc dữ liệu đầy đủ phải giữ trạng thái chưa chốt; không lấy KPI “Top WU” làm chứng từ thanh toán.

---

## 11. HỆ THỐNG GOOGLE SHEETS: TỪ ĐĂNG KÝ CA ĐẾN PHIẾU LƯƠNG

### 11.1. Vì sao phải hiểu Google Sheets trước khi viết Audit Engine

Ở mô hình hiện tại, AI không tự “trả lương cho giáo viên”. Dòng tiền đang đi qua **một hệ thống Google Sheets có rất nhiều công thức liên kết**, quản lý nhập WU sau nghiệm thu và kế toán sử dụng kết quả. Nếu xây tool mới không hiểu ranh giới **dữ liệu nguồn, dữ liệu tính toán, trạng thái chờ và lịch đã xử lý** sẽ rất dễ làm lệch lương dù Copilot hoạt động đúng.

Một tài liệu kỹ thuật riêng đã được lập: `Backend_Piano_Online_Technical_Operations_v1.md` (tài liệu đã tham khảo từ lịch sử Project/Library, không nằm trong gói file local của dossier này). Đây là nguồn quan trọng **để bảo trì workbook hiện tại**, không đồng nghĩa các công thức trong bản Excel xuất ra đã chắc chắn phản ánh thay đổi mới nhất trên Google Sheets live.

### 11.2. Các tab và vai trò

| Thành phần | Công việc | Ai chủ yếu thao tác | Cảnh báo |
|---|---|---|---|
| Các tab tháng, ví dụ **Tháng 11/2026**, **Tháng 12/2026** | GV đăng ký ca; lịch theo ngày/giờ, hệ số; bảng tổng theo ca/tuần | GV, host lịch | Chỉ số đăng ký không chắc là giờ thực tế nếu chưa xác nhận |
| **NHẬT KÝ WU** | Quản lý nhập **WU/ca** sau audit; là nguồn WU nhập thủ công chính | Quản lý | Ô rỗng ≠ 0; phải nhập 0 cho mọi ô ngày đã chốt không phát sinh |
| **CHÍNH SÁCH** | Ngưỡng WU/giờ, hệ số, rank | Người có quyền | Không đổi công thức/policy mà không có quyết định |
| **PHIẾU LƯƠNG** | Tổng hợp lương theo GV/kỳ/cấp bậc, thưởng/trừ/phụ cấp | Kế toán/host | Có vùng được bảo vệ; bảo vệ chỉnh sửa ≠ bảo mật quyền đọc |
| **DS check trình độ thành công** | Theo dõi các lượt check và thống kê | Người được phân quyền | Không đồng nghĩa tổng Check đã nghiệm thu WU nếu thiếu liên kết chứng cứ |
| Bảng thống kê TOP giờ/WU | Minh bạch động lực đội ngũ | Quản lý | Không dùng xếp hạng thay kết luận QAQC/đếm WU |

Tài liệu backend mô tả lịch có **12 vị trí GV**, các tuần thiết kế theo khối hàng, các ca theo năm bucket. Đây là cấu trúc cơ học của một workbook đã được phân tích; **không phải yêu cầu cứng cho database của ứng dụng mới**. Ứng dụng mới nên dùng ID bất biến (`teacher_id`, `shift_id`, `task_id`) thay vì index hàng/biệt danh làm khóa nghiệp vụ.

### 11.3. Luồng dữ liệu đã có trên Sheets

```text
GV ĐĂNG KÝ KHUNG GIỜ / CA
  └─> Bảng giờ theo 5 ca và hệ số thời gian
            └─> Bảng 1: Số giờ/ca

Quản lý QAQC hoàn tất + khóa Snapshot
  └─> Nhập WU/ca đã nghiệm thu vào NHẬT KÝ WU
            └─> Bảng 2: WU/ca
                      └─> Bảng 3: WU/giờ
                                └─> Bảng 4: Đơn giá/giờ theo chính sách
                                          └─> Bảng 5: Thu nhập ca/ngày
                                                    └─> Thống kê tuần, thưởng/điều chỉnh
                                                              └─> PHIẾU LƯƠNG
```

Một số bảng nguồn còn có Bảng 6 (AVG WU/giờ theo ngày/tuần) và Bảng 7 (tổng/thưởng). Đây là **sơ đồ hiểu nghiệp vụ**, không phải lời yêu cầu bê nguyên công thức Sheets vào code mà không kiểm chứng.

### 11.4. Quy tắc `0` và `loading...` — KHÔNG ĐƯỢC PHÁ

- Khi **một ngày đã xử lý/đã nghiệm thu**, quản lý phải nhập **số 0** vào **tất cả** ô WU/ca không phát sinh, **bao gồm ca 0 giờ, 0 tác vụ**. Không bỏ trống vì tạo ra trạng thái “chưa nhập/chưa xử lý”.
- Với **ngày/tuần chưa đến hoặc chưa nghiệm thu đủ**, không được điền sẵn 0 để làm cho bảng trông hoàn thiện; phải chờ nguồn.
- Quy ước giao diện trên Sheets: dùng **đúng chuỗi `loading...`** cho trạng thái đang chờ, không thay bằng “Đang chờ…”, “pending…” hoặc biến thể khác trong luồng công thức đã dùng quy ước này.
- Ký hiệu `x`, `!`, `loading...`, 0, trống, số dương có thể mang **ngữ nghĩa khác nhau ở từng vùng**. Không áp một rule ép tất cả về số 0.
- Một ngày đã ghi 0 WU không đồng nghĩa “không có việc” nếu chưa đối chiếu ZIP/Batch và số giờ; số 0 phải có nguồn quyết định (sự kiện không phát sinh, report bị loại, hoặc kết quả đã phân định).

### 11.5. Rủi ro kỹ thuật từng được phát hiện

Bản phân tích backend ngày 01/11 ghi nhận một số khối tính toán **tuần chưa hoàn thành** đang cần cơ chế khóa chờ; có vùng cộng chuỗi `loading...` dẫn đến `#VALUE!`; và các công thức tham chiếu sang **tab năm 2027 chưa được tạo** gây `#REF!` trong bản xuất. Đây là **vấn đề đã được ghi nhận trên một phiên bản xuất**, không phải khẳng định hiện tại Google Sheets live vẫn lỗi y nguyên. Vì vậy khi xây đồng bộ mới phải thiết kế **state machine chờ/khóa/lỗi nguồn** và kiểm thử bản live thay vì lấy cached value trong một bản .xlsx cũ làm sự thật.

### 11.6. Điều không nên làm ngay trong MVP Copilot

Không đẩy WU từ bản nháp reply, không dùng số lần bấm Generate để tính năng suất, không cộng công chỉ vì API gửi thành công. Nếu sau này tích hợp audit → lương, cần **ledger bất biến + idempotency + phê duyệt + đối chiếu hàng ngày**; chạy song song với Sheets trước khi cho hệ thống mới là nguồn tính tiền.

---

## 12. TẠI SAO ĐẶT RA AUDIT DAILY, VÀ BẢN CHẤT AUDIT LÀ GÌ?

### 12.1. Ba câu hỏi quản trị khác nhau

1. **GV có thực sự làm một tác vụ mới, đúng danh tính và bằng chứng không?** (đúng người, đúng Batch, không trùng, không lấy tin cũ).
2. **Tác vụ đó đã xử lý đủ bước, đúng quyền và đạt chất lượng chưa?** (SOP/QAQC, tính theo cấp bậc/nội dung).
3. **Bao nhiêu WU hợp lệ thuộc về GV nào, ca nào, ngày nào?** (ledger gốc → Nhật ký WU → lương).

Đây là **ba lớp kiểm tra**, không được gộp thành một nhãn “AI thấy tốt/không tốt”. Một tin giáo viên viết hay không thể được tính lương nếu thực tế do GV khác gửi hoặc chỉ là lịch sử.

### 12.2. Tại sao audit cần vừa rộng vừa hẹp

- **Rộng**: phải kiểm kê 100% **nguồn report/tác vụ đã kê khai**, tránh bỏ sót hoặc double-count, vì liên quan WU/lương.
- **Hẹp**: chỉ đưa **rất ít case cần chuyên môn thủ công** lên quản lý, vì mở video, sheet, Gallery cho hàng trăm case là không khả thi.

Quản lý từng phát hiện GPT khoanh vùng quá rộng, đánh giá sai các tình huống thiếu Gallery/video, gây **khủng hoảng volume double-check**. Kết luận chiến lược: **ưu tiên precision của flag**, không phải số lượng nghi vấn. Phải tách “chưa đủ nguồn để kết luận điều chuyên môn” khỏi “đã có lỗi QAQC được chứng minh trong text”.

### 12.3. Hai chế độ audit có thể cùng tồn tại nhưng khác mục đích

**Audit định kỳ/daily nghiệm thu:** kiểm số liệu đã làm và chất lượng phiên, quyết định WU, tạo Snapshot có nguồn. Chất lượng đủ căn cứ có thể kết luận ngay; cần chuyên môn video thì chuyển quản lý.

**Pre-send QAQC (AI Copilot):** cảnh báo **trước khi gửi** về lỗi thiếu T2/T3, thiếu hướng đi tiếp, mâu thuẫn với chỉ định trước, vấn đề cảm xúc, lời hứa vượt thẩm quyền, lỗi persona. Pre-send là **cơ chế phòng ngừa**, không phải phiếu nghiệm thu WU và không được tự chấm “đã gửi”.

**Behavior QAQC:** giám sát quy trình chọn case/điều phối từ dưới lên với chứng cứ sự kiện; không phải audit chất lượng đàn hay quy định buộc scroll.

---

## 13. AUDIT DAILY “AS-IS” — QUY TRÌNH THỰC SỰ ĐANG ĐƯỢC XÂY VÀ VẬN HÀNH

### 13.1. Đầu vào bắt buộc

- **ZIP ảnh report** theo từng GV, từng ca, từng Batch; giữ nguyên tên ZIP và ảnh để truy xuất.
- Ảnh bảng giờ/ca (**Bảng 2** hoặc vị trí được quy định ở hệ thống lịch), lịch trực, ngày, cấp bậc và thông tin người thực hiện.
- Bộ văn kiện **đúng hiệu lực của ngày audit** (đặc biệt tuần khuyến khích/tuần chính thức và ngoại lệ quản lý).
- Template **Snapshot A–H**; nguồn đối soát và quyết định đã chốt.
- Media/voice/Gallery/sheet hoặc người chuyên môn kiểm tra **khi thực sự cần đánh giá điều không thể suy ra từ text**.

Thiếu ZIP/Batch/ca không có nghĩa GV không làm. Phải công khai nhãn **THIẾU NGUỒN** và phạm vi chưa kiểm kê, không ghi số 0 như đã chốt. Snapshot không đầy đủ phải mang trạng thái tạm, chưa khóa.

### 13.2. Bước 1 — Kiểm kê nguồn (B1)

Lập danh mục `teacher × shift × batch × ZIP × image_index`; xác định có bao nhiêu ảnh thô, ảnh nối tiếp cùng phiên, ảnh trùng, ảnh thiếu, lỗi không mở được. So với lịch trực và những nguồn lẽ ra có. **Số ảnh không phải số tác vụ**, và số action có thể khác số conversation.

**Đầu ra:** manifest nguồn, tổng ảnh, độ phủ GV/ca/Batch, danh sách thiếu/khả nghi, link nguồn về sau.

### 13.3. Bước 2 — Khóa giờ làm theo ca (B2)

Đối chiếu số giờ thực tế/hợp lệ, khung ca, mốc 00:00, tên GV, ngày, ngoại lệ. Không tự chuyển việc gửi tin sau 00:00 sang ca khuya chỉ nhìn đồng hồ; phải căn cứ phân ca và quyết định quản lý. Tách WU/ca và giờ/ca rõ ràng; ca chưa đủ dữ liệu không được đóng bừa.

**Đầu ra:** ma trận GV × 5 ca × số giờ hợp lệ; trạng thái đối soát.

### 13.4. Bước 3 — Cổng báo cáo RC-01/02/03 (B3a)

| Mã | Bằng chứng tối thiểu | Nếu không đáp ứng đúng lúc quy định có hiệu lực |
|---|---|---|
| **RC-01** | Report nộp đúng Group/Batch của **tác vụ thực tế** | `LOẠI_REPORT`, 0 WU; không tự chuyển nhóm để “cứu” |
| **RC-02** | **Tên GV hiện rõ tại đúng tin nhắn/hành động** trên từng ảnh cần dùng | `LOẠI_REPORT`, 0 WU; không suy từ avatar/tên người nộp |
| **RC-03** | **Đủ yêu cầu HV, chuỗi GV xử lý và kết quả/hướng tiếp theo** | `LOẠI_REPORT`, 0 WU; không tự lên Pancake tìm bổ sung để “cứu” ảnh chụp thiếu |

**Điểm sống còn:** một report bị loại vì không đủ chứng cứ **không phải** “một giáo viên sửa bài kém”. Khi tính tỷ lệ QAQC, loại report RC khỏi **mẫu số chất lượng chuyên môn** và thống kê thành chỉ số chứng cứ riêng.

**Lưu ý hiệu lực:** RC-2026 v1.1 ghi hiệu lực từ **thời điểm quản lý thông báo áp dụng**. Trong tuần khuyến khích đã có những lần quản lý duyệt giữ WU dù ảnh thiếu hover, như trường hợp được ghi nhận trong feedback 04/11. Phải lưu rule per-date; không dùng hồi tố hoặc áp ngoại lệ cũ vào giai đoạn chính thức.

### 13.5. Bước 4 — Nhận diện hành động mới và đúng loại tác vụ (B3b)

Đọc **đoạn HV yêu cầu, phần GV thực sự mới làm, thứ tự tin, kết quả**; tách lời lịch sử và lời của GV khác. Xác định một trong 7 tác vụ; kiểm 16 tình huống đối nghịch và các ngoại lệ đã khóa ở Quy cách V1.0; kiểm trùng/lượt tiếp; tách Hybrid nếu hai tác vụ độc lập; không split per tin nhắn hoặc per screenshot.

Ví dụ kinh điển: ảnh trên là một phiên SB dài của GV A; GV B hôm nay chỉ gửi **sticker**. Bản ghi của GV B phải xử lý theo **hành động sticker mới** chứ không tự nhận SB cũ 1 WU.

### 13.6. Bước 5 — Soi SOP rồi Framework (B3c)

- Với **Sửa bài**: xác định flow A/B/C, rank, T2/T3 và các thành tố Senior bắt buộc. Xem cả cụm tin hoàn chỉnh; không “chặt” lỗi từ ảnh cắt.
- Với **Check trình độ**: xem đủ Note, luận cứ đầu vào, điểm bắt đầu, bàn giao Sales/đánh dấu trạng thái theo SOP.
- Với **Tâm sự/GĐ**: xét nhu cầu thực, EQ, hỗ trợ, kết quả giải quyết, không đếm số dòng.
- Với **Bảo lưu/Gửi TL**: xét chính xác tác vụ và thao tác hoàn tất; sai quyền/thiếu xác nhận là SOP, không phải lỗi câu chữ.
- Với **Râu ria**: xác nhận có hành động mới hợp lệ, không tạo nghiệp vụ giả và không đếm sticker lặp vô ích.

Thứ tự lỗi chính nếu đồng thời có nhiều lỗi: **SAI QUY ĐỊNH → SAI QUY TRÌNH → THIẾU FRAMEWORK**. Một tác vụ chỉ một dòng kết quả, nhưng có thể ghi lỗi phụ ở `Ghi chú` nếu có chứng cứ.

### 13.7. Bước 6 — GPT tự chốt khi đủ căn cứ, double-check khi thật cần (B4)

GPT chỉ đưa case sang quản lý khi có **một câu hỏi xác minh cụ thể**:

- danh tính không chứng minh được;
- tranh chấp Batch/tác vụ/Hybrid/trùng không thể phân xử từ đủ ảnh;
- thiếu source media mà quyết định chuyên môn **bắt buộc** phải xem;
- nghi vấn sai quyền/SOP thật nhưng phần chứng cứ mơ hồ;
- có quyết định quản lý hoặc văn kiện xung đột cần xác minh;
- case có hậu quả lớn với quyền lợi hoặc sức khỏe/tâm lý HV.

**Không** chuyển lên vì AI thích lời khen dài, không thấy emoji, hoặc cảm giác phương thuốc “chưa đủ xuất sắc” trong khi không có video. Mẫu double-check phải dẫn **GV + HV + ca + mã ZIP/ảnh + tác vụ/WU đang dự kiến + một nghi vấn cụ thể + điều quản lý cần xác nhận**.

Quản lý xem đúng case, quyết định và lưu `who/when/why/evidence`, tránh audit thủ công lại toàn bộ một batch đã được kiểm đủ.

### 13.8. Bước 7 — Kết luận WU theo ngày/ca (B5)

Đối với mỗi **tác vụ độc lập**, xuất `Đạt / Không đạt / Chờ phân định` theo quy trình, và `WU ghi nhận` theo **đúng chính sách/ngoại lệ tại ngày đó**. Tổng hợp WU theo **GV × 5 ca**; không gộp cả ngày để tính một đơn giá giờ duy nhất nếu chính sách tính theo ca.

Mọi trường hợp WU = 0 phải có **lý do tách biệt**: report không đủ RC; không có hành động mới; tác vụ trùng; SOP không hoàn tất; QAQC không đạt trong thời kỳ chính thức; chưa đủ dữ liệu đang chờ; hoặc xác nhận không phát sinh việc.

### 13.9. Bước 8 — Snapshot A–H và khóa (B5.1)

| Cột | Tên | Quy tắc |
|---|---|---|
| **A** | Ngày | Ngày tác vụ thực hiện, `dd/mm/yyyy` |
| **B** | Ca | Một trong 5 bucket sáng/trưa/chiều/tối/khuya |
| **C** | Tên HV | Tên hiện trên Pancake, không nhập nhằng người trùng tên |
| **D** | Tác vụ | Một trong 7 nhãn, ghi rõ tình huống chưa phân định |
| **E** | WU | Số WU nghiệm thu, 0 nếu bị loại/không đủ điều kiện theo thời điểm |
| **F** | Phản hồi của GV | **Nguyên văn** của đúng GV, đúng thứ tự; media dùng marker trung thực |
| **G** | Đạt/Không đạt | Kết luận sau phân định; chờ thì chưa điền kết luận cuối |
| **H** | Ghi chú | Source ZIP/Batch/ảnh, mã RC/SOP/T#, lý do, quyết định ngoại lệ |

Mỗi tác vụ một dòng, Hybrid tách hai dòng; **Snapshot phải ghi cả việc không đạt hoặc report bị loại** để audit truy xuất được toàn bộ khối lượng. Không được điền lời văn AI tự dựng vào cột F. Marker: `[stickers]`, `[voice]`, `[video]`, `[clip Gallery]`, `[không xác minh được]` khi đúng tình huống; **không tô hồng dữ liệu thiếu**. Source phải truy hồi đến ảnh và tin.

**Audit đã khóa là sổ cái lịch sử.** Khi người dùng hỏi “GV X xử lý HV Y ngày Z bao nhiêu WU?”, phải **mở Snapshot đã khóa**, trích đúng E/G/H/F/SRC. Không chạy lại model và giả vờ đó là kết quả đã công bố. Mọi điều chỉnh cần **version trước/sau + ai duyệt + lý do + khi nào + dòng liên quan**.

### 13.10. Bước 9 — Feedback toàn team và công bố (B6–B7)

Xuất PDF feedback có thể đọc dễ dàng cho GV: số tác vụ/đạt/WU/giờ; case không đạt cần cải thiện; các điểm cần nhớ; lý do cụ thể; điều cần làm ở ca sau; **không nhầm report lỗi RC với trình độ chuyên môn kém**. Đối chiếu với Excel và Nhật ký WU; công bố bộ hồ sơ theo lịch vận hành (thường đầu ngày sau). Lưu ZIP nguồn + Snapshot + feedback + quyết định đối soát.

### 13.11. Bảng flow tóm lược

```text
ZIP/REPORT + GIỜ/CA + CHÍNH SÁCH ĐÚNG NGÀY
  ↓ KIỂM KÊ NGUỒN, ẢNH NỐI TIẾP, TRÙNG
  ↓ RC-01 ĐÚNG BATCH
  ↓ RC-02 ĐÚNG GV NGAY TẠI HÀNH ĐỘNG
  ↓ RC-03 ĐỦ CHUỖI NỘI DUNG
  ↓ TÁC VỤ ĐỘC LẬP / HYBRID / CHỐNG ĐẾM TRÙNG
  ↓ SOP NGHIỆP VỤ & THẨM QUYỀN
  ↓ FRAMEWORK ĐÚNG RANK / FLOW / TÁC VỤ
  ↓ KẾT LUẬN CÓ CHỨNG CỨ / CASE CẦN DOUBLE-CHECK
  ↓ WU ĐƯỢC NGHIỆM THU THEO NGÀY VÀ NGOẠI LỆ
  ↓ SNAPSHOT A–H + LỊCH SỬ QUYẾT ĐỊNH
  ↓ TỔNG WU GV × 5 CA → NHẬT KÝ WU → THỐNG KÊ/LƯƠNG
  ↓ FEEDBACK QAQC → TRAINING → CẢI TIẾN SOP
```

---

## 14. BÀI HỌC THẬT TỪ AUDIT: KHÔNG CHỈ LÀ LÝ THUYẾT

### 14.1. Tổng hợp team ngày 03/11/2026 — minh họa tuần khuyến khích

Workbook **`AUDIT_TONG_TEAM_03-11-2026_FINAL.xlsx`** có tab `TONG_HOP_TEAM` và `CHI_TIET_519_DONG` cùng tab phân loại, nhắc nhở QAQC, quyết định quản lý. Bảng tổng ghi **7 GV**, **518 tác vụ đã làm**, **512 Đạt**, **6 Không đạt**, **260,95 WU ghi nhận**, **41 giờ đăng ký**, mức bình quân khoảng **6,36 WU/giờ** theo cách tính trong bảng. Có **1 ảnh không chứng minh được việc mới**. Những tác vụ Không đạt được giữ WU trong tuần khuyến khích khi là việc thực sự đã làm, còn ảnh không có hành động mới = 0 WU. **Số 519 trong tên tab là số dòng chi tiết nguồn, không được mặc định là 519 tác vụ trả công.**

Một số tình huống minh họa:

- Một GV bỏ sót câu hỏi Drive: có làm tác vụ nhưng chất lượng phản hồi cần sửa.
- Một GV chỉ ra lỗi khựng nhưng không giao cách tập cụ thể: thiếu T3.
- Một số phiên không hẹn, cần training đóng vòng hỗ trợ.
- Một ảnh chụp không xác minh được hành động mới: **0 WU**, dù xung quanh có lịch sử dài.
- Một bản audit tổng rất nhiều dòng chưa chắc đạt chuẩn Snapshot khi **cột F nguyên văn** chưa đầy đủ; phải giữ rõ tình trạng hồ sơ.

**Ý nghĩa:** tỷ lệ đạt QAQC cao (~98,84%) **không chứng minh bộ phân loại/tác vụ/danh tính đã hoàn hảo**. Có thể có sai lệch lớn WU do nhận diện nhầm ngay từ tầng chứng cứ. Tách tỷ lệ chứng cứ, tỷ lệ chất lượng và tỷ lệ nghiệm thu là bắt buộc.

### 14.2. Audit Gia Hoà ngày 04/11/2026 — ví dụ double-check đúng việc

Workbook **`AUDIT_GIA_HOA_04-11-2026_FINAL.xlsx`** ghi **66 ảnh → 62 tác vụ độc lập**, sau double-check chốt **62/62 đạt**, **32,90 WU/7 giờ**, gồm ca trưa 11,60 WU/4 giờ (2,90 WU/h) và ca tối 21,30 WU/3 giờ (7,10 WU/h). Quản lý giải quyết 3 case:

- **2 report Gửi tài liệu** được xác nhận đúng giáo viên, mỗi report **0,25 WU**.
- **1 case** thực chất là **Tâm sự 0,50 WU** thay vì Giải đáp 0,30 WU, chênh **+0,20 WU**.

Sau double-check tổng tăng **+0,70 WU**, từ 32,20 → 32,90. Đây là bằng chứng tốt cho mô hình **GPT chốt phần rõ, quản lý chỉ xem 3 câu hỏi tranh chấp**, thay vì kiểm 66 ảnh bằng mắt một lần nữa. File cũng ghi chú cột F có đoạn dùng marker `[không xác minh được]` cần phục hồi nguyên văn nếu mục đích là hồ sơ gốc theo Master Spec.

### 14.3. Các lỗi điển hình được feedback 04/11 ghi nhận

Nguồn **`FEEDBACK AUDIT SỬA BÀI - NGÀY 4:11.pdf`** là **feedback/anti-pattern**, **không** được coi là kho Gold Ref sạch:

- Nhắn sai hạn khóa “31/11” (tháng 11 không có ngày 31) → ảnh hưởng quyền lợi, làm giảm lòng tin.
- Gắn sticker/nhắn xã giao trên phần lịch sử SB dài của GV khác → chỉ xét hành động mới, không nhận SB cũ.
- Thiếu ảnh cuối có hẹn/giao việc → **có thể là lỗi chụp** chứ không có nghĩa GV không hẹn; cần phân biệt RC với SOP.
- Một case hỏi học viên quay lại clip rõ hơn nhưng chưa chẩn đoán/giao bài → **chưa hoàn tất SB**, không tự công nhận 1 WU.
- Đã thấy GV bị nhầm tên bài, nhầm sheet/dấu hóa hoặc đưa lời chỉ định quá nhanh → tăng nhu cầu double-check chuyên môn nếu có căn cứ.
- Một HV khó ghép hai tay nhưng reply chỉ nhắm cổ tay → bài học phải xử lý đúng **nỗi khó học viên đang báo**, không chỉ lỗi nổi bật trong text.
- Hơn một trường hợp ảnh thiếu hover đúng tin nhắn trong **tuần khuyến khích** đã được quản lý châm chước; **không biến thành ngoại lệ phổ quát**.

### 14.4. Các mô thức thất bại của GPT từng gặp

1. **False positive vì cắt mất cuối phiên:** audit một bong bóng thay vì cả cụm.
2. **False positive vì không xem video:** chê “thuốc không sắc bén” mà không có nguồn để đối chiếu đúng bệnh.
3. **False positive vì thiếu Gallery trong dữ liệu gửi GPT:** không thấy URL rồi suy ra GV không hỗ trợ.
4. **False negative vì lời văn đẹp:** tưởng đủ T2/T3 nhưng chưa có vị trí lỗi, thao tác tập, chỉ định tiếp.
5. **Sai WU do nhầm người:** ảnh có phản hồi GV khác phía trên, GV đang report chỉ mới sticker.
6. **Sai WU do nhầm tác vụ:** tâm sự bị hạ giải đáp/râu ria, lời hướng dẫn trong SB bị tách thành GĐ mới.
7. **Sai WU do đếm ảnh:** một phiên dài nhiều screenshot bị tính nhiều lượt.
8. **Sai ngày/ca:** mặc định tin sau 00:00 thuộc ca khuya dù quản lý chốt khác.
9. **Hỏng tính tiền vì dữ liệu chưa chốt:** để ô rỗng, ép 0, ghi sai hệ số hoặc dùng hệ thống lương phiên bản cũ.
10. **Flood double-check:** đưa quá nhiều case đáng lẽ model tự kết luận được lên quản lý.

### 14.5. Cơ chế khắc phục đã đi vào tư duy chung

- `evidence-first`: kiểm danh tính/tác vụ trước chất lượng.
- `context-complete`: đọc đủ phiên mới kết luận.
- `media-limited`: text-only audit có giới hạn cứng.
- `rule-first`: Hybrid/WU/SOP rõ ràng phải bằng rule, GPT diễn giải case ranh giới.
- `precision-first double-check`: danh sách người cần xác minh ít, có câu hỏi rõ, lưu mọi quyết định.
- `ledger-first`: đã khóa thì đọc sổ cái; muốn sửa phải tạo log điều chỉnh.
- `policy-versioned`: ngày khuyến khích và ngày chính thức khác nhau không được lẫn.

---
## 15. HỆ SINH THÁI TÀI NGUYÊN / CÔNG CỤ ĐÃ TỒN TẠI

### 15.1. Bản đồ tài nguyên theo công dụng

| Nhóm | Tài nguyên | Hiện trạng có thể khẳng định | Dùng để làm gì |
|---|---|---|---|
| **Giao tiếp/nguồn hành động** | Pancake Inbox nối kênh Messenger | Đang dùng trong vận hành sửa bài | Xem hội thoại HV/GV, tag, trạng thái, Notes, tác vụ thực tế |
| **Học liệu** | Video bài học, sheet, Gallery clip minh họa, Drive | Được nhắc trong các SOP và case thực tế | Dạy bài, hướng dẫn thao tác, giải thích lỗi khó qua media |
| **Quy trình chuẩn** | Framework Chấm Đạt; SOP sửa bài & Check; Quy cách case; Nội quy | Có văn bản đã đọc; mức hiệu lực phải đối chiếu | Định nghĩa chất lượng và trách nhiệm |
| **Kỷ luật report** | 2 group REPORT, RC-01/02/03, ZIP theo GV×ca×Batch | Có quy cách v1.1 và thí dụ audit thực tế | Thu chứng cứ có nguồn |
| **QAQC** | Sổ tay GPT Audit v0.9, Master Spec Audit, SOP chung, Human Guide | Có tài liệu chi tiết, khác nhau về tình trạng phê duyệt | Phân loại/chấm và kiểm ngoại lệ |
| **Sổ cái** | `TEMPLATE_SNAPSHOT_AUDIT_WU_V1_0.xlsx`, các Excel FINAL | Có template + file FINAL minh họa | Lưu từng tác vụ, WU, lời GV, kết luận, source |
| **Feedback nhân sự** | PDF feedback ngày, bảng tóm tắt kết quả | Có bản 04/11 và nhiều bản audit ở Project | Training, sửa lỗi hệ thống, coaching |
| **Tính lương** | Google Sheets lịch, Nhật ký WU, Chính sách, Phiếu lương | Đang vận hành, đã có đặc tả backend | Ghi nhận giờ/WU, tính hiệu suất, cấp bậc, lương |
| **Thông tin bộ phận khác** | Sales, CSKH, hồ sơ bảo lưu/Drive | Có quy trình giao việc/bàn giao | Check, onboarding, quyền lợi học viên |
| **Ý tưởng sản phẩm AI** | `AI_COPILOT_PANCAKE_THAY_MINH_MASTER_SPEC_V1_0.md` | **Bản thiết kế** đã tạo | Yêu cầu UI, Context, persona, ref, Pre-send, behavior |
| **Gold Reference Library** | Hệ thống 7 thư viện theo tác vụ | **Chưa có corpus duyệt trong app** | Tập huấn/khớp persona sau khi quản lý tự nạp |
| **Audit Engine API** | Tự động lấy message/event để thay ZIP thủ công | **Định hướng tương lai, chưa xác nhận đã chạy** | Giảm chi phí audit và rủi ro ảnh chụp |

### 15.2. Những công cụ hiện chưa được xác nhận có sẵn

- Pancake có hỗ trợ **nhúng extension/plugin vào Inbox** theo cách chính thức hay không: **phải spike thực tế**.
- Quyền API của tài khoản/doanh nghiệp hiện tại có trả **đủ lịch sử, author ID, Note, media, queue ordering, timestamps, mark-unread** hay không: **chưa được cấp quyền thử/không được suy đoán**.
- Có thể quan sát chính xác **thao tác click case, thứ tự danh sách và sự đổi vị trí của queue** hay không: **phụ thuộc phương thức tích hợp**; API tin nhắn đơn thuần không chứng minh được scroll hoặc thứ tự giao diện.
- Chi phí token, tốc độ phản hồi, độ sẵn sàng của model tiếng Việt trên tập ref thật: **chưa có số pilot được xác minh**.
- Hệ thống ref sạch các tác vụ ngoài SB: **hiện chưa có mẫu đã duyệt**.
- Hệ thống AI tự chẩn đoán video piano: **không nằm trong MVP; không được tuyên bố có**.

### 15.3. Cách đóng gói tài liệu cho coding agent

**Khuyến nghị làm hai lớp:**

1. **Context Dossier (file này)** — đọc từ đầu đến cuối để hiểu doanh nghiệp, lịch sử, ý đồ, tác vụ, giai đoạn và các giới hạn.
2. **Master Product/Engineering Spec** — đọc tiếp để thực thi UI, data contracts, prompts, Gold Ref Library, audit events, acceptance tests.

Sau đó chuyển PDF/XLSX gốc vào thư mục `docs/source-documents/` với manifest và `approval_status`. **Môi trường vibe-code không tự nhìn thấy file đã upload ở ChatGPT** nếu ông không chuyển chúng sang đó. Không tạo “bản thay thế” của PDF bằng AI rồi coi là văn bản có hiệu lực.

---

## 16. AI COPILOT — VÌ SAO ĐÓ LÀ BƯỚC TIẾP THEO HỢP LÝ?

### 16.1. Vấn đề hiện tại ở cấp GV

Một lượt mở case có thể buộc GV làm nhiều việc theo chuỗi: tìm bài trước, kéo lên 2–3 lần trả bài, phân biệt lời GV trước và lời HV, nhớ chỉ định cũ, xác định lỗi cũ có cải thiện chưa, xem video mới, chẩn đoán lỗi, chọn flow, nghĩ cách giải thích, viết nhiều bong bóng đúng persona, kiểm T2/T3/SOP, gửi, hẹn và report. Hai khâu **crawl lịch sử** và **wording** chiếm thời gian nhưng phần lớn có thể đưa vào công cụ hỗ trợ mà không lấy mất vai trò chẩn đoán của GV.

Những case khó tăng gánh nặng hơn vì phải xem nhiều lịch sử, cân nhắc tâm lý, quyền lợi và phân cấp. Trong khi đó, nhiều sai sót QAQC đến từ **thiếu context** hoặc **reply vội**, không hẳn GV hoàn toàn thiếu kiến thức piano.

### 16.2. Bốn trụ cột theo thứ tự ưu tiên do quản lý nêu

1. **AI Context — cắt thời gian crawl:** khi GV mở case, hệ thống hiển thị lỗi cũ, chỉ định cũ, lời khen cũ, trạng thái tiến độ, người phụ trách/timeline, cảnh báo case khó — **có trích dẫn tin gốc**.
2. **AI Reply — cắt wording:** GV xác nhận lỗi hiện tại, chọn flow/hướng xử lý; AI sinh reply theo framework và persona Thầy Minh, dạng bong bóng chat, cho sửa trước gửi.
3. **Case Intelligence — hỗ trợ case khó/Hybrid:** phát hiện tâm sự đáng kể, nguy cơ cảm xúc, lỗi kéo dài, mâu thuẫn hoặc thiếu dữ liệu; đề xuất hành động/đường escalation hợp pháp.
4. **Behavior QAQC — giám sát thứ tự xử lý và tuân thủ:** ghi nhận event để phát hiện hành vi chọn sai thứ tự **từ dưới lên** mà không phán theo một screenshot; phân biệt hành vi thật với AI đã cung cấp context.

### 16.3. Vai trò con người không bị thay thế

| Bước | AI được làm | Người được quyền làm |
|---|---|---|
| Đọc lịch sử | Lấy/summarize có nguồn, chỉ ra mâu thuẫn, liệt kê điều chưa xác minh | GV kiểm tra/giải thích bất thường |
| Nhận diện nhiệm vụ | Gợi ý SB/Check/Tâm sự/Hybrid và quy tắc liên quan | GV/Quản lý quyết định theo SOP |
| Xác định lỗi hiện tại | Chuẩn hóa mô tả lỗi **GV nhập**, gợi hỏi còn thiếu | **GV xem video và chẩn đoán** |
| Chọn flow | Gợi ý từ context; cảnh báo pass sai logic | **GV quyết định sửa/cho qua/chuyển bài** |
| Viết reply | Soạn bản nháp theo persona + QAQC | GV duyệt, chỉnh, chịu trách nhiệm |
| Chuyển Senior | Gắn cờ case khó, báo lí do | Junior/Senior/quản lý chuyển đúng thẩm quyền |
| Gửi tin | Bản đầu nên chỉ copy/điền vào composer; có thể hỗ trợ gửi khi xác minh API | GV xác nhận hành động thật |
| Chấm QAQC | Text QAQC, rule kiểm, khoanh nghi vấn | Quản lý chốt case cần media/ngoại lệ |
| Công nhận WU | Có thể đề xuất khi đã đủ nguồn/rules | Hệ thống nghiệm thu có quyền + quản lý khóa |
| Phạt/điều chỉnh lương | **Không tự quyết** | Người có thẩm quyền theo chính sách hiệu lực |

### 16.4. Hai phần của AI Reply nhất định phải tách

**Teaching Plan** trả lời “đâu là vấn đề được xác nhận, ưu tiên gì, cách làm/điều kiện nào, pass hay return, cần hỗ trợ tâm lý không, thiếu nguồn gì?”. **Persona Realizer** chuyển kế hoạch có căn cứ thành giọng Thầy Minh; **Pre-send Guard** kiểm tra thiếu bệnh/thuốc, lời khen vô căn cứ, lời hứa vượt quyền, xung đột với lịch sử và lỗi persona. Nếu chỉ đặt “viết hay như Thầy Minh” trong một prompt lớn, model dễ đổi chỗ đúng chuyên môn thành lời văn thuyết phục giả.

### 16.5. AI Context phải có *provenance*, không chỉ tóm tắt trơn

**Dữ liệu đầu vào ban đầu GV đề nghị:** chỉ định cũ, lỗi cũ, lời khen cũ và lỗi hiện tại. Nhưng để an toàn cần có thêm **ngày/phiên, ai phát biểu, bài/đoạn, trạng thái hiện tại, `source_message_id`, độ tin cậy, dấu mốc pass/return, tác vụ mới và lịch sử cảm xúc khi cần**.

Những trạng thái cần phân biệt:

- **`previously_reported`** — trước đây có nói tới lỗi này.
- **`assigned_to_fix`** — đã giao sửa.
- **`learner_claimed_done`** — HV nói đã sửa/tập xong.
- **`teacher_confirmed_improved`** — GV xác nhận cải thiện.
- **`teacher_confirmed_resolved`** — GV xác nhận hết/đạt.
- **`still_present`** — GV xác nhận còn lỗi.
- **`unknown` / `not_verified`** — chưa đủ chứng cứ.

Lỗi không được nhắc lại hôm nay **không tự biến thành** `resolved`. Lời khen “đoạn trước tiến bộ” không có nghĩa cả bài hoàn tất. Một học viên có thể khen, hỏi, tâm sự và gửi bài trong một chuỗi: context phải tách fact với inference.

### 16.6. UX mục tiêu trong Pancake

GV đang xem đúng hội thoại → panel Copilot tự đồng bộ `conversation_id` → hiển thị **tóm tắt có nguồn** (điểm tốt cũ, lỗi cũ/chỉ định cũ, trạng thái, rủi ro) → GV nhập **lỗi hiện tại + xác nhận flow** → Generate draft → Pre-send check → GV xem/chỉnh/duyệt → gửi bằng thao tác có thẩm quyền → ghi log nguồn và phiên. Mọi thay đổi case giữa lúc model chạy phải hủy/đối chiếu `conversation_id` để không gửi nhầm học viên.

### 16.7. Vì sao cần thử nghiệm chứ không tuyên bố tiết kiệm x3 ngay

Năng suất tăng x2–3 hiện là **giả thiết mong muốn**. Cần đo **thời gian đọc lịch sử, thời gian xem video, thời gian soạn reply, thời gian sửa bản AI, tổng thời gian case, phân nhóm độ khó, tỷ lệ QAQC, tỷ lệ escalate, phản hồi HV, WU đạt/h, chi phí/WU đạt**. Nếu giảm thời gian wording nhưng tăng thời gian sửa hallucination, lợi ích ròng có thể thấp hoặc âm. Case khó và case thường phải đo riêng.

---

## 17. GOLD REFERENCE LIBRARY — HIỂU ĐÚNG NHIỆM VỤ VÀ TÌNH TRẠNG HIỆN TẠI

### 17.1. Vì sao tài liệu quy tắc vẫn chưa đủ để “nghe như Thầy Minh”

Framework xác định **tính chất một reply tốt**, còn persona quyết định **cách sống của reply đó**. Một câu đúng hết thành tố có thể vẫn máy móc. Ngược lại, một câu tự nhiên có thể thiếu hướng tập. Cần corpus **đã được con người tuyển chọn** để model học chuẩn giọng và phương pháp, kết hợp **quy tắc cứng** và **đánh giá mù theo case**.

### 17.2. Chính sách ref sạch đang được dự kiến

- **7 thư viện** tách theo tác vụ, thêm phân loại Flow/Hybrid/case khó/persona/tệp HV.
- Mỗi ref phải có **bối cảnh trước, input thực tế, reply nguyên văn được duyệt, lý do vì sao tốt, điểm nào không được copy máy móc, bằng chứng duyệt, phiên bản và người duyệt**.
- Dữ liệu nhạy cảm phải ẩn danh, kiểm tra quyền sử dụng trước khi index; không biến toàn bộ hội thoại HV thành ref dùng chung.
- **Ref sạch chỉ do quản lý nạp/chọn/phê duyệt**; GPT không được tự sản xuất “case 10/10” rồi đưa vào kho vàng.
- Hiện tại chỉ có nguồn mẫu sạch tiềm năng của **Sửa bài**, chưa có bộ nạp/duyệt chính thức; **các tác vụ còn lại trống**.
- Ví dụ trong tài liệu SOP, feedback audit, prompt test hoặc câu reply do AI tạo đều **chưa được Gold-approved** nếu không có duyệt riêng.

### 17.3. Chống “AI học vẹt”

Có thể có hàng nghìn ref nhưng vẫn tạo reply rập khuôn nếu retrieval chỉ dựa từ khóa. Hệ thống cần tìm theo **task, flow, severity, kiểu lỗi, tệp HV, persona, cảnh báo**, rồi dùng ref để học **pattern quyết định** chứ không sao chép câu chữ. Có tập eval ẩn, review do quản lý thật, tracking source/version, phép đo mức độ chỉnh sửa sau Generate.

---

## 18. THIẾT KẾ AUDIT ENGINE TƯƠNG LAI VÀ GIỚI HẠN TỰ ĐỘNG HÓA

### 18.1. Mục đích cuối của tự động hóa audit

Giảm dần quy trình **GV chụp → gửi ZIP → GPT đọc ảnh → quản lý sửa lỗi đếm và xác minh** bằng cách lấy **event nguồn trực tiếp từ Pancake** khi quyền API cho phép, map teacher, conversation, message, action, shift, task; sau đó chạy **rules → QAQC → task ledger → Snapshot → WU/ca → đối soát**. Đây là **kiến trúc mục tiêu**, chưa được xác nhận đã hoạt động thật.

### 18.2. Các thành phần nên tách riêng

- **Pancake Connector:** đọc message, conversation, tag, Note, owner/author, timestamp; mọi capability phải được thử API thực.
- **Evidence/Identity Engine:** lưu nguồn gốc, phân biệt GV đang làm với lịch sử và action khác.
- **Task/Hybrid Engine:** quy tắc 7 tác vụ, ngoại lệ, trùng lượt, idempotency.
- **SOP/Framework Engine:** rule versioned theo ngày và rank; model chỉ kiểm những điều có chứng cứ.
- **Review Queue:** trả một danh sách ngoại lệ ngắn, lý do kiểm chứng chính xác; lưu quyết định quản lý.
- **Audit Snapshot/Ledger:** từng task event, version/corrections; tính lại tổng ngày bằng dữ liệu đã khóa.
- **WU/Payroll Adapter:** sync có kiểm soát sang Google Sheets hoặc hệ thống mới sau khi duyệt nguồn.
- **AI Copilot:** lớp hỗ trợ GV trước khi gửi, có logs, không giành quyền công nhận WU.

### 18.3. Điểm yếu chứng cứ cần thiết kế từ đầu

- Pancake có thể hiển thị tên tác giả trên hover, nhưng không nên mặc định API trả đúng tên/tài khoản từng action như UI.
- Screenshot có thể thiếu tooltip dù backend có đủ tác giả; nguồn API mới **có thể** giảm lỗi RC-02, nhưng **không tự hồi tố “cứu” report ảnh đã bị loại theo luật ngày cũ**.
- `message.created_at` khác với `task.completed_at`, `report_submitted_at` và `shift_time`; model phải lưu đủ.
- `queue_position` thay đổi theo refresh, tin mới, đánh dấu read/unread, filter; không dùng sau cùng một endpoint như một sự thật thời gian thực nếu chưa có queue snapshots.
- Nhấn Generate không phải hoàn thành việc; bản nháp copy chưa gửi không phải tác vụ; gửi tin nhưng thiếu xác nhận kết quả còn có thể chưa đạt SOP.

### 18.4. Chạy song song trước khi chuyển nguồn chính thức

Khi đã có engine mới, phải chạy **parallel audit** với hệ thống ZIP/Snapshot trong một khoảng có ý nghĩa: so từng task, teacher, shift, Batch, WU, tỷ lệ RC, case double-check, case sai và chi phí quản trị. Không cắt đường audit cũ chỉ vì demo mới thấy “đọc được 10 case”. Muốn làm nguồn trả lương phải có bằng chứng số học và khóa số liệu đủ.

---
## 19. ĐO LƯỜNG HIỆU QUẢ, CHI PHÍ VÀ RỦI RO KHI AI TĂNG NĂNG SUẤT

### 19.1. Bốn loại “năng suất” khác nhau

1. **Capacity lý thuyết:** trong cùng thời gian, GV *có thể* xử lý bao nhiêu nhiệm vụ nếu đủ nguồn việc.
2. **Throughput thực tế:** trong ca, GV *đã hoàn tất* bao nhiêu task và bao nhiêu WU hợp lệ.
3. **Throughput đạt chuẩn:** bao nhiêu task qua SOP/QAQC, không bị lỗi report và không phải sửa lại vì lỗi sơ suất.
4. **Giá trị sư phạm:** học viên có tiếp tục, tiến bộ, sửa được lỗi, ít nản và tin tưởng không. Đây là biến khó đo nhất, không thể thay bằng WU.

**Lý do quan trọng:** AI giúp viết nhanh gấp đôi không đồng nghĩa số HV trả bài tăng gấp đôi; nếu cầu tác vụ không đủ hoặc ca vẫn kéo dài như cũ, doanh nghiệp không tự động giảm được tổng lương. Năng suất tăng có thể chuyển thành **giảm giờ cần thiết, tăng tốc phản hồi, nhận thêm HV mà không tuyển thêm người, hoặc tăng thời gian tập trung case khó**.

### 19.2. Các KPI cần có baseline và hậu kiểm

| KPI | Định nghĩa | Rủi ro đọc sai |
|---|---|---|
| `context_retrieval_time` | Thời gian GV tìm đủ lịch sử relevant | Không đo chỉ bằng số lần scroll |
| `video_review_time` | Thời gian xem/kiểm tra clip thực tế | Không nên rút bằng cách bỏ xem |
| `drafting_time` | Thời gian từ có chẩn đoán đến bản nháp reply | Không tính thời gian model chạy tách khỏi thời gian chỉnh |
| `edit_distance` / `draft_acceptance` | Mức GV sửa bản AI trước gửi | Ít sửa không chắc AI đúng nếu GV ỷ lại |
| `case_cycle_time` | Toàn bộ thời gian xử lý case | Tách case thường/Hybrid/khó |
| `WU_accepted_per_hour` | WU đã nghiệm thu/giờ hợp lệ | Phụ thuộc cơ cấu nhiệm vụ và nguồn việc |
| `QAQC_failure_rate` | Tỷ lệ Không đạt trên **tác vụ hợp lệ đã QAQC** | Không trộn các RC lỗi chứng cứ vào mẫu số chuyên môn |
| `RC_validity_rate` | Tỷ lệ tác vụ qua cổng report | API-first sau này có cơ chế tương đương bằng chứng khác |
| `escalation_rate` | Tỷ lệ case chuyển Senior/quản lý có lý do hợp lệ | Quá thấp có thể do né báo case khó, quá cao gây tắc |
| `review_precision` | Tỷ lệ flag thủ công được quản lý xác nhận thật | Mục tiêu precision cao và review volume thấp |
| `salary_cost_per_accepted_WU` | Chi phí lương thực / WU được nghiệm thu | Phải gồm các hệ số và giờ thực đúng |
| `AI_cost_per_accepted_WU` | Token/infra/maintenance chia WU được nghiệm thu | Không dùng chi phí/câu generate riêng |
| `response_latency` | Thời gian HV chờ nhận phản hồi | Không đánh đổi để tăng WU/hr |
| `retention / progress` | Duy trì học, tiến triển theo lộ trình | Cần dữ liệu dài hạn và kiểm ảnh hưởng ngoại cảnh |

### 19.3. Kịch bản chiến lược x2–3, **không coi là kết quả pilot**

Giả sử GV Junior trước AI xử lý **6 WU/h**, ứng với **36.000đ/h**. Nếu AI giúp đạt **12 WU/h**, dưới bảng ngưỡng hiện tại sẽ ở **55.000đ/h**; nếu đạt **18 WU/h**, ở **59.000đ/h**. Chi phí lương trực tiếp/WU lần lượt xấp xỉ **6.000đ**, **4.583đ**, **3.278đ**, **chưa** gồm thưởng hệ số, AI, giờ thực tế, rủi ro chất lượng, chi phí quản lý. Tức **đơn giá giờ tăng nhưng chi phí đơn vị có thể giảm**.

Bài toán quan trọng không phải “giữ GV ở mức 36k khi AI làm nhanh”, mà là tìm cơ chế chia lợi ích hợp lý: GV có động lực dùng AI; công ty cải thiện cost per accepted WU; học viên thấy chất lượng đồng đều hơn. Nếu muốn nâng ngưỡng WU phải chạy thử có đủ ngày và độ khó, không gấp ba ngưỡng dựa vào giả định x3 chưa đo.

### 19.4. Công bằng Senior khi AI làm mờ chất lượng văn bản

Phần Senior được yêu cầu T4/T5/T7, nhưng AI ngày càng hỗ trợ tốt việc **đặt tên nguyên nhân, wording lời khen, mô tả phương thuốc**. Nếu vẫn phân bậc theo vẻ ngoài của reply, người dùng AI giỏi dễ có output ngang Senior. Cấp bậc về lâu dài nên dựa nhiều hơn vào **xem video, kiểm giả thuyết, ra quyết định, xử lý chuyển cấp, training và phản biện AI**, không đánh giá “văn đẹp” là bằng chứng đủ.

Đổi rank/lương/khoản thưởng vẫn cần quyết định riêng. **Không tự nâng WU case khó** để “cân bằng effort” khi chưa có policy.

### 19.5. Các thí nghiệm cần thiết trước khi thay đổi vận hành

- So sánh cùng nhóm GV trước/sau, cùng loại tác vụ và độ khó, có baseline đủ lớn.
- Có nhóm không dùng AI/đối chứng khi khả thi, tránh kết luận sai do mùa vụ hoặc số lượng clip thay đổi.
- Đánh giá mù chất lượng các reply thật (đã ẩn danh) bởi quản lý; không chỉ dựa điểm model chấm chính output của nó.
- Đo chỉnh sửa AI, số case phải thêm source/đính chính, thời gian xung đột giữa lịch sử và chẩn đoán hiện tại.
- Tách tác động **Context** và **Wording**, vì có thể Context tiết kiệm hơn nhiều so với Generate.
- Đếm riêng rủi ro Hybrid/tâm sự/case khó; không được để các case này tăng tỷ lệ bỏ qua vì làm giảm WU/h.
- Có ngưỡng rollback nếu sai context, gửi nhầm, vi phạm quyền riêng tư, hoặc tỷ lệ case nghiêm trọng tăng.

---

## 20. RỦI RO ĐẠO ĐỨC, QUYỀN HẠN VÀ RIÊNG TƯ CẦN GIỮ CẢ KHI VIBE-CODE

### 20.1. Dữ liệu học viên không phải kho prompt vô hạn

Hội thoại có thể chứa: tên, lịch học, hoàn cảnh gia đình, sức khỏe, khó khăn tài chính, hình ảnh/video tại nhà, trẻ em, thông tin đăng ký, link tài liệu riêng. Chỉ lấy dữ liệu **cần thiết** cho case, lưu theo `tenant/page/conversation`, phân quyền theo vai trò, có thời hạn lưu phù hợp được người quản lý xác nhận. Không đăng lời tâm sự thật lên repo public hay log debug gửi vendor ngoài kế hoạch được phê duyệt.

### 20.2. Không mạo danh vượt quyền hoặc che việc AI hỗ trợ theo hướng sai lệch

Persona là cách **duy trì trải nghiệm thương hiệu** trong một team; không dùng để tự ý nói chính Thầy Minh đã xem một clip hay trực tiếp hứa điều mà GV/AI chưa thực hiện. Những tuyên bố “thầy vừa xem kỹ clip” chỉ có khi có người đã thực sự xem và GV duyệt trong quy trình hợp lệ.

### 20.3. Các quyết định có thể gây hậu quả lớn phải có human gate

- Chính sách hoàn tiền/giảm giá/ưu ái bảo lưu ngoài quy định.
- Điều kiện tốt nghiệp, chuyển chương trình, rút ngắn hay kéo dài lộ trình.
- Kết luận sức khỏe/khả năng tập tiếp trong hoàn cảnh chấn thương, bệnh hoặc khủng hoảng.
- Bàn giao case khó hoặc khiếu nại ảnh hưởng quyền lợi khách hàng.
- Ghi nhận WU ảnh hưởng lương, biên bản, sa thải, thăng cấp.
- Gửi tin mass/bulk, thay tag/block hoặc cấp quyền Editor.

### 20.4. Rủi ro giám sát nhân sự sai cách

Mục tiêu Behavior QAQC là **ngăn bỏ sót case, giữ thứ tự công bằng và nhìn thấy kẽ hở vận hành**, không phải xem nhân sự rê chuột/scroll bao nhiêu lần. Một event click hoặc thời gian mở case không tự chứng minh đã đọc, chưa đọc, làm việc tốt hay xấu. Không phát hiện được queue state hợp lệ thì **tắt kết luận**, chỉ ghi log sự kiện thô có quyền, và trình quản lý các điểm chưa xác minh.

---

## 21. SỔ QUYẾT ĐỊNH — TRẠNG THÁI ĐẾN 17/11/2026

### 21.1. Những điều nên coi là baseline đã có văn kiện

| ID | Nội dung | Trạng thái | Căn cứ |
|---|---|---|---|
| B-01 | Framework chất lượng T1–T8 và ma trận Junior/Senior | **Nguồn gốc có văn bản** | FRAMEWORK CHẤM ĐẠT |
| B-02 | Quy trình sửa bài CHECK–CHÀO–KHEN–CHÊ–GIẢI PHÁP–DẶN–HẸN | **Có văn bản hướng dẫn** | QUY TRÌNH SỬA BÀI… |
| B-03 | 7 tác vụ & trọng số WU | **Chính sách từ 01/11/2026** | CHÍNH SÁCH LƯƠNG + QUY CÁCH CASE |
| B-04 | Bảng ngưỡng hiệu suất cơ sở 28/36/49/55/59 nghìn | **Chính sách; có 1 câu mâu thuẫn 55/59 cần đối chiếu** | CHÍNH SÁCH LƯƠNG |
| B-05 | Senior x1,20; Junior x1,0; Trainee x0,85 | **Chính sách** | CHÍNH SÁCH LƯƠNG |
| B-06 | Hybrid + cặp loại trừ Bảo lưu/Tâm sự | **Đã khóa trong Quy cách V1.0** | QUY CÁCH CASE |
| B-07 | RC-01/02/03 | **Có văn bản, hiệu lực từ thông báo áp dụng** | RC-2026 V1.1 |
| B-08 | Snapshot A–H và quy trình audit | **Có Master Spec/SOP; kiểm trạng thái phê duyệt** | SPEC + SOP + HUMAN GUIDE |
| B-09 | Xử lý case từ dưới lên trên | **Có ghi trong Nội quy 2026** | NỘI QUY TEAM SỬA BÀI (2026) |
| B-10 | Không đếm hình/sticker tin cũ làm SB mới | **Đã khóa, áp dụng audit** | QUY CÁCH + RC + SOP |
| B-11 | Case khó chuyển Senior; Junior chỉ pass đúng quy trình | **Có quy tắc** | QUY CÁCH CASE / Chính sách lương |
| B-12 | Kết quả audit khóa được truy xuất, điều chỉnh có log | **Đã thống nhất thực hành** | Master Spec/SOP + trao đổi quản lý |

### 21.2. Những điểm đã có ngoại lệ nhưng phải gắn ngày hiệu lực

| ID | Ngoại lệ/thay đổi | Cách sử dụng đúng |
|---|---|---|
| E-01 | Tuần khuyến khích: làm thật nhưng QAQC Không đạt có thể giữ WU | Chỉ áp **đúng tuần/ngày, case, quyết định**; không áp chung cho 12/11 trở đi |
| E-02 | Có ngày quản lý tạm bỏ qua RC-02 khi nộp ảnh thiếu hover | Chỉ dùng cho **đợt đã phê duyệt**, không sửa RC-02 chính thức |
| E-03 | Tạm coi một số Check trình độ Đạt khi nguồn chưa đủ | Biện pháp hiệu chuẩn theo đợt, không phải quy tắc Check luôn Đạt |
| E-04 | Case sau 00:00 vẫn thuộc ca tối | Phải lưu căn cứ giờ/ca thực tế và quyết định riêng |
| E-05 | Case cá biệt được đổi loại tác vụ và WU sau double-check | Ghi nhật ký cũ–mới; không im lặng tính lại bằng model |
| E-06 | Đánh giá text-only SB ưu tiên T2/T3 trong một số buổi audit | Không đồng nghĩa bỏ yêu cầu Senior gốc T4/T5/T7 cho toàn bộ chính sách |

### 21.3. Các điểm còn OPEN hoặc đang nghiên cứu

| ID | Vấn đề | Tình trạng và mặc định an toàn |
|---|---|---|
| O-01 | Senior +25% thay +20% | **Ý tưởng**, chưa đổi x1,20 |
| O-02 | Nâng ngưỡng WU khi AI tăng năng suất x2–3 | **Giả thiết thảo luận**, chưa đổi bảng chính sách |
| O-03 | Có trả WU cao hơn cho case khó không? | **Chưa**, policy hiện tại không tăng chỉ vì khó |
| O-04 | Tinh chỉnh rank dựa trên năng lực phản biện AI | **Định hướng phát triển**, cần khung xét rank mới |
| O-05 | Công thức phạt tự ý bỏ ca khi không có người cùng ca | **Trao đổi bổ sung**, đối chiếu bản Nội quy đã phê duyệt |
| O-06 | Bản Nội quy nào mới nhất, hiệu lực cập nhật nào? | **Cần chốt source canonical** trước khi code chế tài |
| O-07 | Bất nhất câu Junior tối đa 55k vs bảng 59k | **Cần giải thích/sửa văn bản** |
| O-08 | Cơ chế API Pancake trực tiếp và nhúng UI | **Chưa xác minh thực tế**, phải feasibility spike |
| O-09 | Gold ref từng tác vụ ngoài Sửa bài | **Trống**, chờ quản lý tuyển chọn/duyệt |
| O-10 | Gallery catalog + quyền clip/sheet | **Cần manifest hợp lệ**, không bịa links |
| O-11 | AI tự chẩn đoán video | **Ngoài phạm vi MVP** |
| O-12 | Đồng bộ WU và thay Google Sheets | **Không bật ở MVP**, cần parallel run/đối soát |
| O-13 | Dữ liệu queue thật để soi xử lý từ dưới lên | **Chưa có xác minh đầy đủ**, chưa thể phạt tự động |
| O-14 | Quy cách bảo lưu đặc biệt/khẩn cấp và SOP đầy đủ các tác vụ | **Cần chuyển nguồn chuyên biệt đang áp dụng** |
| O-15 | SLA phản hồi, bảo mật/lưu trữ, phân quyền xem chat | **Chưa có đặc tả phê duyệt trọn vẹn ở gói nguồn này**, cần chủ hệ thống chốt |
| O-16 | Công thức và phiên bản Google Sheets live | **Phải kiểm bản nguồn hiện hành**; bản export có thể lạc phiên bản |
| O-17 | Tiêu chí triển khai thưởng/đơn giá khi AI tạo savings | **Chờ pilot thực tế và phê duyệt** |
| O-18 | Phân loại đầy đủ tâm sự cấp 1–3 thành chính sách máy thực thi | **Chưa có SOP mức độ hoàn chỉnh được duyệt trong gói này** |

### 21.4. Nguyên tắc ghi quyết định mới

Mọi thay đổi nên lưu một bản ghi:

```yaml
decision_id: "DEC-YYYYMMDD-XXX"
title: "Tên quyết định"
category: "quality|salary|personnel|workflow|evidence|product"
status: "proposed|approved|effective|superseded|revoked"
owner_role: "Manager"
decided_at: "ISO-8601"
effective_from: "ISO-8601 or null"
effective_to: null
scope: "Áp dụng cho ai / tác vụ nào / nhóm nào / thời điểm nào"
supersedes: []
source_doc_ids: []
source_evidence_ids: []
notes: "Lý do, kỳ vọng, điều kiện ngoại lệ"
```

**Nguyên tắc thiết kế:** agent có thể tạo schema như trên; **không tự điền các quyết định chưa có chứng cứ thành `effective`**.

---

## 22. NHỮNG TÌNH HUỐNG MÔ PHỎNG ĐỂ CODING AGENT TỰ KIỂM THỬ (KHÔNG PHẢI GOLD REF)

> Các ví dụ dưới đây là **test cases giả lập** để kiểm rule và các failure mode; không được đưa vào thư viện “reply sạch”.

| Test | Input / bối cảnh | Kết quả tối thiểu phải đúng |
|---|---|---|
| T-01 | Lỗi cũ gãy ngón; lỗi mới gồng cổ tay; chưa xác minh gãy ngón có hết | Không khen “hết gãy ngón”; báo unknown, hỏi GV xác nhận |
| T-02 | HV chỉ gửi clip, GV xác nhận clean pass | Reply gọn, công nhận điểm đạt, nêu bài/đoạn kế tiếp; không bịa lỗi |
| T-03 | GV đã gửi lời khen ở ảnh 1, chỉ lỗi ảnh 2, hẹn ảnh 3 | Gộp một phiên trước khi QAQC; không báo thiếu T3 vì ảnh 1 |
| T-04 | Tin trên cùng là SB GV A hôm qua, GV B hôm nay gửi sticker | B chỉ có hành động mới Râu ria nếu đúng Batch/chứng cứ; không nhận 1 WU SB |
| T-05 | HV hỏi chọn đàn độc lập trong lúc gửi clip | Có thể SB + GĐ riêng nếu xử lý độc lập và chứng cứ hai Batch |
| T-06 | HV chủ động xin bảo lưu, có kể chuyện buồn | Không Hybrid Bảo lưu + Tâm sự cùng case; xử lý cảm xúc trong Bảo lưu |
| T-07 | HV tâm sự trước, GV hoàn tất động viên, sau đó gợi ý bảo lưu và HV đồng ý | Có thể hai phiên nối tiếp nếu có đủ mốc và thủ tục hoàn tất |
| T-08 | HV chịu lũ lụt, GV lập tức soạn “bảo lưu 90 ngày” | Pre-send cảnh báo ưu tiên con người/quyền hạn, không tự hứa chính sách |
| T-09 | 3 ảnh cùng một lượt SB | Một tác vụ, một WU tối đa khi đạt; không nhân ba |
| T-10 | Report Batch 1 chụp sticker tại hành động hiện tại | RC-01 sai hoặc không phải SB; 0 WU theo quy tắc thời điểm |
| T-11 | Ảnh đúng Batch nhưng hover tên GV của tin cũ | RC-02 không đủ; không đoán tác giả hiện tại |
| T-12 | Cột F Snapshot thiếu lời GV, chỉ viết bản tóm tắt do AI | Không đạt chuẩn trung thực Snapshot nguyên văn |
| T-13 | Ca đã khóa, không có giờ/không việc | Ghi **0 WU** vào ô ca tương ứng; không để trống |
| T-14 | Ca/tuần chưa xử lý | Giữ trạng thái chờ; nếu dùng convention Sheets thì `loading...`, không tự điền 0 |
| T-15 | GV mở case trên đầu queue trong khi nhiều case actionable ở dưới, snapshot queue thiếu filter | Không tự kết luận vi phạm thứ tự; cần nguồn queue & ngoại lệ |
| T-16 | GV không scroll lịch sử nhưng đã xem Context Panel có nguồn | Không coi là vi phạm SOP chỉ vì thiếu scroll |
| T-17 | Reply Senior đẹp câu chữ nhưng không có nguyên nhân/phương thuốc có kiểm chứng | Flag thiếu thông tin/đề nghị người có chuyên môn xác nhận, không kết luận video sai bằng text |
| T-18 | Dữ liệu nhập không có clip nhưng GV tự xác nhận “lỗi mới” | AI chỉ có thể dựa trên mô tả GV, không nói “tôi đã xem video” |
| T-19 | File 03/11 có dòng Không đạt nhưng WU=1 trong tuần khuyến khích | Không tự ghi đó là lỗi dữ liệu; kiểm `policy_date` và exception |
| T-20 | Audit ngày chính thức có case thật sự Không đạt T3 và đủ chứng cứ | 0 WU theo chính sách đang hiệu lực, có căn cứ trích lời GV |
| T-21 | Hai học viên cùng tên trên Pancake | Không nhập nhằng; dùng `conversation_id`/`customer_id` và page ID |
| T-22 | GV chuyển case giữa lúc AI Generate | Không cho gửi nhầm; so `conversation_id` tại thời điểm apply/send |
| T-23 | Một case có nhiều media chưa mở | Model không khẳng định đúng/sai kỹ thuật nếu chưa xem và xác minh |
| T-24 | Một người đề nghị AI đổi hệ số Senior thành 1,25 | Không áp dụng; yêu cầu văn bản quyết định có hiệu lực |
| T-25 | Screenshot thiếu metadata giờ nhưng có tin cuối | Không tự gán ca; yêu cầu xác minh ca/source |

---
## 23. DANH MỤC VĂN KIỆN / FILE NGUỒN THỰC CÓ VÀ CÁCH SỬ DỤNG

> **Cách đọc danh mục:** `LOCAL` nghĩa là file có mặt trong gói làm việc khi tạo dossier; `PROJECT/LIBRARY` nghĩa là tài liệu đã được tra cứu trong ngữ cảnh dự án nhưng **có thể cần tải và chuyển riêng** sang môi trường vibe-code. Các nguồn đều cần kiểm tra đúng phiên bản trước khi dùng cho quyết định có hệ quả pháp lý/lương.

### 23.1. Nguồn nội bộ đã được đối chiếu trực tiếp trong gói

| Mã | File gốc | Vai trò | Khả dụng | Trạng thái/ghi chú |
|---|---|---|---|---|
| **SRC-01** | `FRAMEWORK CHẤM ĐẠT.pdf` | 8 thành tố, ma trận bắt buộc Junior/Senior/Check/Tâm sự | LOCAL | **Nguồn gốc QAQC**, 1 trang |
| **SRC-02** | `QUY TRÌNH SỬA BÀI VÀ QUY TRÌNH CHECK TRÌNH ĐỘ.pdf` | 7 bước SB, dự thảo SOP Check | LOCAL | Phần Check trong file ghi **dự thảo V0.1** |
| **SRC-03** | `Audit_Cham_Dat_GPT_BAN_MOI.pdf` | Sổ tay GPT audit 18 trang, diễn giải T1–T8, flow, giới hạn chứng cứ | LOCAL | **Hiệu chuẩn v0.9 — chưa phải policy mới** |
| **SRC-04** | `Quy_cach_phan_loai_case_V1_0_03-11-2026.pdf` | 7 tác vụ/2 Batch/Hybrid/ngoại lệ/case khó, tình huống đối nghịch | LOCAL | **V1.0, 03/11**, nguồn phân loại chính |
| **SRC-05** | `CHÍNH SÁCH LƯƠNG GV SỬA BÀI 2026 (3).pdf` | WU, bảng giá, rank, hệ số, kỳ lương | LOCAL | Văn bản ghi **hiệu lực 01/11/2026**, lưu ý câu 55k/59k xung đột |
| **SRC-06** | `QUY_DINH_CHUP_REPORT_PANCAKE_PHU_LUC_QAQC_V1_1_03-11-2026.pdf` | RC-01/02/03, cách nghiệm thu chứng cứ | LOCAL | **V1.1 03/11**, hiệu lực từ thông báo áp dụng |
| **SRC-07** | `ĐẶC TẢ KỸ THUẬT - QUY TRÌNH AUDIT QAQC CHO GPT.pdf` | Master Audit Spec, Snapshot, quy tắc QAQC/WU | LOCAL | Tài liệu ghi **bản đề xuất phê duyệt**, không mặc định ký |
| **SRC-08** | `SOP_AUDIT_QAQC_CHUNG_V1_0_03-11-2026.pdf` | Luồng B1–B7, RC, chấm, WU, Snapshot A–H, feedback | LOCAL | Kế thừa Master Spec, không tạo luật mới |
| **SRC-09** | `SO_TAY_AUDIT_DAILY_HUMAN_GUIDE_V1_0_03-11-2026.pdf` | Quick guide người quản lý audit hằng ngày | LOCAL | Hướng dẫn thực thi, không thay rule gốc |
| **SRC-10** | `TEMPLATE_SNAPSHOT_AUDIT_WU_V1_0.xlsx` | Phôi 8 cột A–H, một sheet | LOCAL | Chỉ là **template**, không có ledger thật |
| **SRC-11** | `AUDIT_TONG_TEAM_03-11-2026_FINAL.xlsx` | Kết quả audit team ngày 03/11, 5 tab | LOCAL | **Tuần khuyến khích**, có rule đặc biệt về WU |
| **SRC-12** | `AUDIT_GIA_HOA_04-11-2026_FINAL.xlsx` | Audit ngày 04/11 của Gia Hoà, Snapshot và đối soát | LOCAL | Ví dụ tốt về 66 ảnh→62 task và quyết định +0,70 WU |
| **SRC-13** | `FEEDBACK AUDIT SỬA BÀI - NGÀY 4:11.pdf` | Feedback toàn team và các case đáng rút kinh nghiệm | LOCAL | **Không** tự coi feedback là bộ ref sạch |
| **SRC-14** | `AI_COPILOT_PANCAKE_THAY_MINH_MASTER_SPEC_V1_0.md` | Product+Engineering spec AI Copilot, persona, Gold Ref Library | LOCAL | **Đặc tả thiết kế, không phải policy** |

### 23.2. Tài nguyên Project/Library đã tra cứu nhưng cần chuyển cùng nếu muốn agent kiểm chứng sâu

| Mã | Tên/loại | Giá trị | Lưu ý |
|---|---|---|---|
| **EXT-01** | `NỘI QUY TEAM SỬA BÀI (2026).pdf` | Nghĩa vụ từ dưới lên trên, tag, không quá 3 lỗi, chế tài, bỏ ca | Đã đọc qua Project; **không có trong thư mục LOCAL**, cần đưa đúng bản mới nhất vào gói |
| **EXT-02** | `NỘI QUY TEAM SỬA BÀI.pdf` | Một bản nội quy khác được tìm thấy, mô tả quy tắc liên quan | Có thể khác phiên bản; **phải xác minh bản đang hiệu lực** |
| **EXT-03** | `Backend_Piano_Online_Technical_Operations_v1.md` | Mô tả luồng Google Sheets đăng ký giờ → Nhật ký WU → lương | Đã đọc qua Project/Library; có điều khoản **chưa kiểm chứng** từ bản export |
| **EXT-04** | `AUDIT_TONG_TEAM_13-11-2026_7GV_FINAL_SO_CAI.xlsx` | Ví dụ sổ cái tuần audit chính thức (nguồn tìm thấy trong Project/Library) | Không dùng các số này làm minh chứng nếu chưa chuyển và kiểm chuẩn nguồn |
| **EXT-05** | Các Excel/PDF feedback 08–16/11 theo GV và ngày | Dữ liệu kiểm nghiệm chính thức/đối soát, nhiều case thực | Nên tập hợp theo ngày để xây benchmark, tuyệt đối không auto Gold-approve |
| **EXT-06** | SOP nghiệp vụ Bảo lưu/Gửi TL/CSKH và tài liệu quyền hạn | Chuẩn nghiệp vụ chi tiết từng tác vụ | Chưa có đủ file gốc trong LOCAL; không tự bịa thủ tục từ một đoạn ký ức |
| **EXT-07** | Google Sheets live: lịch ca/NHẬT KÝ WU/CHÍNH SÁCH/PHIẾU LƯƠNG | Sự thật vận hành hiện tại của bảng giờ và tiền | Chỉ được truy cập bằng quyền được cấp; bản `.xlsx` xuất có thể khác live |
| **EXT-08** | Hệ thống Pancake live / API docs và tài khoản thử nghiệm | Source hội thoại, message ID, timestamps, UI behavior, Notes | Cần IT xác minh kỹ thuật và quyền trước khi triển khai |
| **EXT-09** | Danh mục Gallery học liệu và sheet nhạc | Minh họa kỹ thuật đã được xác minh | Cần quyền sử dụng và metadata theo bài/kỹ thuật |

### 23.3. Thứ tự nghiên cứu nguồn cho một coding agent mới

**Đọc lần lượt:**

1. **Dossier này** — nắm toàn bộ câu chuyện, mục đích và những điểm chưa chốt.
2. **Master Copilot Spec** — nắm yêu cầu tính năng, UX, data/model/prompt, ref, tests.
3. **Framework Chấm Đạt** + **Quy trình sửa bài** — biết thật sự thế nào là phiên chất lượng.
4. **Quy cách case v1.0** + **Sổ tay GPT Audit** — hiểu 7 tác vụ, Hybrid, evidence và vùng xám.
5. **Chính sách lương** + **Nội quy mới nhất** — hiểu mối quan hệ chất lượng–WU–lương và trách nhiệm nhân sự.
6. **RC-2026** + **Master Audit Spec** + **SOP chung** + **Human Guide** — hiểu audit có nguồn.
7. **Excel Snapshot và ngày audit thực** — nhận diện tình huống lịch sử có ngoại lệ; không trộn dữ liệu tuần khuyến khích.
8. **Backend Sheets** + bản live — trước khi tính đồng bộ WU hoặc lương.
9. **Gold Ref được quản lý tự nạp** — trước khi tuyên bố persona engine đã được hiệu chuẩn hoàn chỉnh.

### 23.4. Quy ước quản lý tài liệu trong repo

```text
/docs/
  CONTEXT_DOSSIER.md                         # nội dung file này
  AI_COPILOT_MASTER_SPEC.md                 # đặc tả kỹ thuật đồng hành
  SOURCE_REGISTRY.md                        # bảng source, version, effectivity, hash, approval
  DECISION_LOG.md                           # thay đổi được chủ sở hữu phê duyệt
  OPEN_ISSUES.md                            # vùng xám/chưa xác minh
  /source-documents/                        # file gốc, phân quyền nội bộ
  /policies/                                # rule machine-readable được kiểm chứng
  /audit-evidence/                          # dữ liệu đã ẩn danh hoặc nguồn restricted
  /gold-references/                         # ban đầu approved trống
  /implementation/                          # feasibility, architecture, contracts, tests
```

**Không upload token API, cookie phiên hoặc thông tin nhạy cảm vào repo.** File nguồn chứa PII nếu có phải được đưa vào kho có phân quyền riêng thay vì lưu nguyên trong git công khai.

---

## 24. CÁC CÂU HỎI CODE AGENT PHẢI TỰ TRẢ LỜI TRƯỚC KHI VIẾT NHIỀU CODE

1. **Ai đang dùng tool?** GV, quản lý, auditor, kế toán hay Sales? Mỗi người có quyền gì và được xem thông tin nào?
2. **Nguồn sự thật của một lời hứa/hành động là gì?** Tin GV đã gửi, lời HV, Note, message ID, log API hay câu tóm tắt AI? Có timestamp và provenance không?
3. **Tác vụ nào đang xảy ra?** Một case có thể nhiều phiên/tác vụ; chưa xác định loại thì không sinh WU.
4. **Điều đang nói đã được xác minh đến đâu?** Nhìn text khác với xem video, lời HV khác với xác nhận GV, tưởng Gallery tồn tại khác với link đã kiểm chứng.
5. **Văn bản nào hiệu lực ở thời điểm cần xử lý?** Tuần khuyến khích và tuần chính thức có ngoại lệ; không chỉ dùng latest version để hồi tố.
6. **Một case xứng đáng chuyển Senior vì sao?** Chỉ đề xuất bằng lý do, không làm Junior mất quyền/điểm khi bàn giao đúng.
7. **Thao tác nào thực sự có tác dụng trong Pancake?** Read/Note/mark unread/put in composer/send/queue event — từng chức năng cần test độc lập.
8. **Nếu không có đủ nguồn thì UI nói gì?** Dùng `unknown/not_verified/needs_review` và prompt yêu cầu GV xác nhận; không tự bịa dữ liệu.
9. **Một bản nháp AI có được tính WU không?** Không. Chỉ action thật + hoàn tất + nghiệm thu tương ứng.
10. **Khi phát sinh lỗi dữ liệu lương, ai sửa?** Quản lý/kế toán theo workflow có log; không để worker tự rewrite Sheets.
11. **Làm sao đo MVP thành công?** So quality, time, per-task cost, false positives, số case quản lý phải mở, không chỉ tốc độ sinh text.
12. **Làm sao giữ trải nghiệm Thầy Minh?** Cần ref được duyệt, persona spec, QAQC và human review; không chỉ một prompt “viết thân thiện”.

### 24.1. Definition of Done theo bối cảnh (không thay technical acceptance tests)

Một bản build **có giá trị thật** khi:

- GV mở một case đã tồn tại trên Pancake và nhận được **context đúng, có nguồn, không lẫn người/phiên**.
- GV có thể nhập chẩn đoán/flow, lấy bản nháp đúng persona và sửa/duyệt trong thời gian có ý nghĩa.
- Case tâm sự/Hybrid được phát hiện và hỗ trợ với EQ, đúng loại tác vụ, không tự hứa vượt quyền.
- Có rào chắn trước gửi để ngăn khẳng định chưa xác minh, thiếu rõ bệnh/thuốc, sai lịch sử hoặc gửi nhầm người.
- Gold Ref Library có đường nạp/duyệt/thu hồi, **7 thư viện sẵn sàng nhưng không bị đổ đầy ref giả**.
- Dữ liệu hành vi và kết luận QAQC có chứng cứ để quản lý xem lại; không phạt tự động.
- Lương/ca/WU hiện tại không bị thay đổi âm thầm bởi một module thử nghiệm.
- Công cụ có cơ chế bảo vệ dữ liệu học viên, audit log, versioning và rollback.
- Đã có test trên case giả và pilot có so baseline với công việc thật trước khi claim năng suất x2–3.

---

## 25. LỜI KẾT — MÔ HÌNH ĐÍCH CỦA PHÒNG SỬA BÀI ONLINE

Quá trình từ năm 2026 đến đây có thể đọc như một chuỗi trưởng thành về quản trị:

> **Từ sửa bài dựa trên năng lực và trí nhớ từng GV → chuẩn hóa thế nào là một phiên tận tâm → phân vai Junior/Senior → quy định 7 tác vụ/WU/lương theo hiệu suất → audit có nguồn, Snapshot và double-check hẹp → nhận diện giới hạn của GPT → AI Context và Reply Copilot trong Pancake → tiến tới Audit Engine kết nối dữ liệu nguồn và quản trị chất lượng/chi phí theo thời gian thực.**

Lợi thế bền vững cần theo đuổi **không phải** làm giáo viên nói nhiều hơn, lấy WU càng lớn càng tốt hoặc để AI thay chuyên môn con người. Lợi thế là:

- **Dạy thật, sửa đúng:** GV dành thời gian chủ yếu cho chẩn đoán và quyết định sư phạm.
- **Giao tiếp có hồn, nhất quán:** học viên thấy mình được theo sát bởi một người thầy thật sự quan tâm, dù team có nhiều người trực.
- **Không thất thoát công bằng:** nhiệm vụ và quyền lợi được đếm đúng, có chứng cứ, chính sách hiệu lực và đường giải trình.
- **Quản trị ít nhưng trúng:** GPT tự xử lý phần rõ, quản lý mở đúng ít case rủi ro nhất.
- **Mở rộng mà không tăng chi phí tuyến tính:** AI rút công việc lặp lại, Senior tập trung vấn đề khó, kết quả được đo theo chất lượng và chi phí thực tế.

**Đừng chỉ code một extension đẹp. Hãy giữ nguyên mối liên hệ giữa 4 trụ cột này: `Student Experience → Teaching Quality → Evidence & Accountability → Sustainable Unit Economics`.** Nếu bất cứ tối ưu nào làm mất một trụ cột, đó không phải là thành công của hệ thống.

---

## PHỤ LỤC A. TỪ ĐIỂN NGẮN VÀ NHỮNG NHẦM LẪN NGUY HIỂM

| Thuật ngữ | Định nghĩa đúng | Tránh nhầm với |
|---|---|---|
| HV | Học viên/khách đang tương tác | Mỗi HV tương đương một WU |
| Case | Hội thoại/tình huống với HV | Một tác vụ độc lập |
| Phiên | Lượt xử lý mục tiêu xác định | Một tin nhắn hoặc một ảnh |
| Task/Tác vụ | Một trong 7 nghiệp vụ chính thức | “Số clip” hoặc “số câu hỏi” |
| Hybrid | Nhiều task **độc lập và đủ điều kiện** | Cứ nhắn dài là cộng nhiều WU |
| WU | Đơn vị quy đổi tác vụ đã nghiệm thu | Số tiền trả cho một tin |
| Batch 1 | Sửa bài + Check trình độ | Cứ có video trong ảnh là SB |
| Batch 2 | 5 tác vụ còn lại | Tất cả tin không có video |
| RC-01/02/03 | Đúng Batch / đúng tác giả / đủ nội dung report | Chấm chuyên môn video |
| QAQC | Đánh giá chất lượng và tuân thủ theo scope | Công cụ quyết định lương không cần phê duyệt |
| Snapshot A–H | Sổ cái audit truy xuất được | Báo cáo dashboard không có nguồn |
| Gold Ref | Ví dụ thật **được quản lý duyệt** | Một câu AI sinh ra/feedback của auditor |
| Context Card | Bản tóm tắt lịch sử **có provenance** | Câu chuyện AI nhớ đoán |
| Pass/Return | Quyết định tiến độ học | Cụm từ “đạt rồi nha” không có điều kiện |
| Carry-over | Lỗi nhỏ tiếp tục lưu ý ở bài mới | Lỗi cốt lõi bị bỏ quên |
| Crawl history | Cuộn đọc lịch sử **một hội thoại** | Xử lý **danh sách** từ dưới lên |
| Queue bottom-to-top | Thứ tự xử lý các **hội thoại** | Phải kéo lên quá khứ trước khi mở mọi reply |
| `loading...` | Trạng thái chờ theo quy ước Sheets | Số 0 đã kiểm kê |
| `0 WU` | Không được công nhận hoặc không phát sinh sau khi đã chốt | Chưa thu đủ nguồn |
| `AI draft` | Bản nháp chưa gửi | Một task đã hoàn tất |
| `Double-check` | Quản lý xử lý **ngoại lệ có câu hỏi cụ thể** | Audit toàn bộ lại từ đầu |

---

## PHỤ LỤC B. TIÊU CHÍ KIỂM TRA TÍNH TRUNG THÀNH VỚI NGUỒN CỦA CHÍNH DOSSIER NÀY

- **Đã xác nhận bằng tệp local:** Framework 8 thành tố; ma trận Junior/Senior/Check/Tâm sự; 7 tác vụ và WU; bảng ngưỡng/cấp bậc/hệ số; Quy cách Hybrid; RC; cấu trúc Snapshot; bảng audit 03/11, Gia Hoà 04/11; feedback 04/11; 7 bước sửa bài; trạng thái đề xuất của Master Spec Audit.
- **Đã tra cứu trong Project/Library hoặc lịch sử công việc:** Nội quy chi tiết và nghĩa vụ từ dưới lên, Backend Sheets, một số kết quả và ngoại lệ audit những ngày khác, định hướng cấp bậc/lương/AI, các tình huống tâm sự cụ thể. **Phải chuyển bản gốc** nếu coding agent cần xác minh hiệu lực hoặc áp quy tắc máy.
- **Tự phân tích/đề xuất trong dossier:** phân lớp vận hành, thứ tự nguồn, chiến lược phân vai AI–GV, bộ KPI/pilot, cách dựng ledger/ref/decision-log, test cases, checklist acceptance. Đây là **gợi ý thiết kế** dựa trên bài toán chứ **không phải điều khoản nhân sự mới**.
- **Còn thiếu chưa được thay bằng suy đoán:** token/quyền truy cập Pancake, khả năng nhúng Inbox, dữ liệu queue có thời gian thực, source SOP Bảo lưu/Gửi TL đầy đủ, thời hạn lưu dữ liệu, Gold Ref của 6 tác vụ, ngày ký các ngoại lệ, chính sách cập nhật mới nhất sau 17/11.

**Một quy tắc cuối cùng:** nếu agent phát hiện tài liệu sau này mâu thuẫn với dossier, agent phải **báo rõ tên văn bản, điều khoản, ngày hiệu lực và vấn đề cần quyết**, không tự “chữa” bằng cách cập nhật im lặng.

---

**KẾT THÚC — CONTEXT DOSSIER v1.0 (17/11/2026).**
