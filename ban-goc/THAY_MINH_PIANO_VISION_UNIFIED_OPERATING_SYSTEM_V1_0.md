# THẦY MINH PIANO — VISION: UNIFIED EDUCATION OPERATING SYSTEM

**Tuyên ngôn tầm nhìn, nguyên lý giá trị và bản đồ năng lực của nền tảng vận hành Piano Online liên thông dữ liệu**  
**Phiên bản:** 1.0 — 17/11/2026  
**Chủ sở hữu tầm nhìn:** Founder/Quản lý hệ thống Thầy Minh Piano — Kim Lân Music  
**Loại văn bản:** Strategic Vision & Product Constitution. **Không phải** chính sách lương mới, SOP mới hay tuyên bố hệ thống đã triển khai.  
**Tài liệu đi kèm:** `THAY_MINH_PIANO_DOMAIN_ONTOLOGY_AND_OPERATIONS_ARCHITECTURE_V1_0.md`, `AI_COPILOT_PANCAKE_THAY_MINH_MASTER_SPEC_V1_0.md`, `BOI_CANH_TONG_THE_HE_THONG_SUA_BAI_ONLINE_THAY_MINH_PIANO_V1_0.md`.

> **TẦM NHÌN:** Xây dựng một hệ điều hành riêng cho mảng đào tạo Piano Online, trong đó quá trình tuyển sinh, kích hoạt, học tập, hỗ trợ, sửa bài, chăm sóc, gia hạn, phân ca, nghiệm thu, tính lương và nghiên cứu sản phẩm tạo thành **một hệ thống dữ liệu liên thông**. Mỗi tác vụ tạo ra trải nghiệm tốt hơn cho học viên, giảm ma sát cho người thực thi, đồng thời đóng góp tín hiệu đã được xác minh cho quản lý, founder, R&D và marketing. Năng lực của tổ chức phải tăng nhanh hơn tốc độ tăng nhân sự và không phụ thuộc hoàn toàn vào trí nhớ hay tài năng diễn đạt của từng cá nhân.

---

## 00. Văn bản này trả lời câu hỏi nào?

Không phải “làm một AI chatbox trên Pancake” hay “code lại một bảng Excel cho đẹp”. Câu hỏi chiến lược là:

**Nếu ngày mai mảng Piano Online tăng gấp nhiều lần số học viên, làm sao vẫn duy trì được chất lượng Thầy Minh, xử lý đúng lúc hàng nghìn yêu cầu, kiểm soát công bằng lương/chi phí, nhìn thấy nguy cơ trước khi nó bùng phát, và học được từ hành vi/khó khăn của học viên để làm ra sản phẩm cùng truyền thông tốt hơn?**

Vision này xác định: điều founder muốn tạo ra, các bước phát triển tuần tự, bức tranh end-to-end, vì sao phải thống nhất dữ liệu, các năng lực dashboard mục tiêu, chất lượng ra quyết định cần đạt và **những điều tuyệt đối không nên hy sinh**.

### 00.1. Những gì đã tồn tại (không phải tầm nhìn tương lai)

- Sản phẩm Piano Online 1-1 không đồng bộ, nội dung/giáo trình/các tác vụ sửa bài thực tế, persona Thầy Minh, kho Gallery video kỹ thuật.
- Hệ thống GV/Senior/Junior/Trainee, SOP, Framework QAQC 8 thành tố, 7 tác vụ và chính sách WU có hiệu lực từ 01/11/2026.
- Pancake là môi trường hội thoại; Zalo/Facebook groups là môi trường bàn giao Sales/CSKH, report và điều hành.
- Google Sheets đăng ký ca, Nhật ký WU, bảng tính hiệu suất/phiếu lương với nhiều quy tắc đã được nghiên cứu và hiệu chỉnh.
- Audit Daily với snapshot, cổng RC, phân loại Hybrid, đối soát WU, phản hồi cho GV.
- **Workbook Hồ sơ Học viên Piano Online 2026** có 6 tab, dữ liệu hàng nghìn mã, trạng thái khóa, gói 20W/12W/8W, ngày đăng ký/kích hoạt/hết hạn, nhắc gia hạn, cộng ngày, bảo lưu nhiều kỳ và các ngoại lệ.
- Người sáng lập và AI đã thiết kế Master Spec Copilot, tài liệu bối cảnh và Domain Architecture. **Việc đã có đặc tả không đồng nghĩa tool đã chạy thật.**

### 00.2. Những gì chưa được khẳng định là có

- Copilot hiện diện ngay trong Pancake và được GV dùng trong sản xuất.
- Tích hợp real-time hai chiều với Pancake, Sheets, Sales, Ads, Payment, CSKH và hồ sơ học viên.
- Founder dashboard có LTV/CAC/conversion/cohort revenue chính xác khi chưa có dữ liệu hóa đơn và marketing spend.
- AI có năng lực xem/nghe mọi video, chẩn đoán mọi lỗi, đo tiến bộ mà không cần người kiểm chứng.
- AI QAQC tự kết luận được mọi lỗi sư phạm hoặc hoàn toàn thay thế quản lý.
- Hệ thống nhận diện tất cả hành vi GV trong Pancake chỉ bằng message API.

Mọi ý trên là **tính năng đích cần xây, kiểm chứng và phê duyệt**, không phải năng lực hiện có.

---

## 01. Lịch sử tư duy: vì sao đến được tầm nhìn này?

### 01.1. Từ kỹ năng cá nhân sang tiêu chuẩn có thể tái tạo

Ban đầu chất lượng sửa bài phụ thuộc người GV: có khen tinh tế không, có chỉ đúng bệnh không, có giao cách tập đủ rõ không, có nhìn lại lỗi cũ không, có hỗ trợ khi học viên nản không. Framework QAQC 8 thành tố được xây để biến “một phiên sửa hay” thành những yếu tố **có thể quan sát và đào tạo**, phân định mức kỳ vọng Junior/Senior, nhưng vẫn tôn trọng giới hạn của việc GPT không trực tiếp xem video/nhạc.

### 01.2. Từ số giờ sang lượng công việc đạt chuẩn

Một GV trực bốn giờ không tự chứng minh đã phục vụ đủ tốt. Cơ chế WU ra đời để khuyến khích *số công việc đạt chất lượng trên giờ làm*, có trọng số khác nhau cho sửa bài, check, tâm sự, giải đáp, bảo lưu, gửi tài liệu và râu ria. Điều này biến năng suất thành dữ liệu, nhưng cũng buộc phải có **cơ chế nghiệm thu đáng tin**; nếu không WU chỉ là báo cáo tự khai.

### 01.3. Từ báo cáo tự khai sang hệ thống QAQC truy xuất được

Audit Daily buộc chụp đúng nhóm, đúng tác vụ, đúng GV, đủ chuỗi; chấm SOP/Framework; tách lỗi chứng cứ với lỗi sư phạm; làm Snapshot và đối soát WU. Hệ thống bắt đầu biết *một giờ lương đã mua được những tác vụ gì và chất lượng ra sao*, nhưng lại sinh effort audit và report đáng kể.

### 01.4. Từ đo lường sau việc làm đến AI hỗ trợ ngay lúc làm

Copilot được hình dung để cắt thời gian GV scroll lịch sử, tự ghi nhớ chỉ định/lỗi/khen cũ, hỗ trợ wording theo persona Thầy Minh, giảm sợ case khó/Hybrid, cảnh báo trước khi gửi và tạo data lineage cho audit. Đích là **tránh tạo lỗi**, không chỉ bắt lỗi sau đó.

### 01.5. Từ một tool AI đến một hệ điều hành phòng đào tạo

Khi Copilot, QAQC, lịch ca và bảng lương cùng phụ thuộc `teacher`, `case`, `task`, `shift`, `WU`, ta cần chung identity và schema. Workbook hồ sơ học viên bổ sung nửa dữ liệu còn thiếu về **vòng đời học viên/quyền lợi khóa học**, tạo khả năng nối kinh doanh–vận hành–kết quả học tập. Đây là cơ sở cho dashboard cấp quản lý/founder và vòng lặp R&D/Marketing.

**Điểm tiến hóa:** từ *“làm sao chấm một GV?”* → *“làm sao tạo môi trường để GV làm tốt?”* → *“làm sao để dữ liệu toàn tổ chức giúp ra quyết định tốt hơn mỗi ngày?”*

---

## 02. Product Constitution: bốn giảm, hai rào chắn

Mọi module/tính năng mới phải chứng minh được hiệu quả trên ít nhất một trụ cột, đồng thời **không gây ma sát bất hợp lý** ở các trụ cột khác:

| Trụ cột | Cần giảm cụ thể | Thước đo thí điểm |
|---|---|---|
| **1. Giảm thời gian** | Scroll lịch sử, soạn wording, chuyển tab, tìm quyền lợi khóa, dò report, nhập liệu WU thủ công | Median/p90 thời gian xử lý/case; thời gian audit/100 tác vụ; giờ admin/ngày |
| **2. Giảm thao tác** | Click, tab switch, copy/paste, nhập dữ liệu đã có, báo cáo lặp, gửi một thông tin nhiều nơi | Số thao tác thủ công/case, số bước sửa hồ sơ, số lần nhập lại cùng dữ liệu |
| **3. Giảm độ khó và ma sát** | Gánh nặng nhớ lịch sử, framing phương thuốc, xử lý cảm xúc, xác minh SOP, debug Sheets | Tỷ lệ phải viết lại reply, tỷ lệ nhân sự xin giúp, task difficulty score, thời gian đến giải pháp |
| **4. Giảm case khó bị bỏ lại** | Né việc phức tạp, bàn giao thiếu owner, case bị chìm, bỏ qua học viên yếu thế | Backlog case khó, tuổi tồn đọng, SLA breach, tỷ lệ escalation có owner và được giải quyết |

**Hai hàng rào bắt buộc:**

- **Không đánh đổi chất lượng:** tỷ lệ đạt QAQC không giảm với cùng cấu trúc case, không tăng lỗi chuyên môn nghiêm trọng hoặc phản hồi gây hại, không tăng khiếu nại học viên.
- **Không đánh đổi hiệu quả chi phí hoặc quyền lợi:** tổng chi phí/wu đạt, tổng cost-to-serve/active enrollment và chi phí AI được đo; lương/quyền lợi phải đúng chính sách, không “tiết kiệm” bằng cắt nguyên tắc.

Mục tiêu ×2–3 WU/giờ là **tham vọng để kiểm chứng**, không phải điều kiện ép GV chạy số lượng. Pilot phải có baseline, nhóm đối chứng, case-mix và chất lượng đủ để diễn giải kết quả.

### 02.1. Quy tắc UX quyết định sản phẩm

- Hệ thống **tự lấy thông tin đã có**; không hỏi GV nhập lỗi cũ/chỉ định cũ/khen cũ mỗi case khi đã truy xuất được.
- Chỉ yêu cầu GV nhập/đánh dấu thứ họ thực sự quan sát từ video và lựa chọn chiến lược xử lý.
- Không bắt GV “điền QAQC T1–T8” như một form lớn; AI sử dụng framework nội bộ.
- Cảnh báo chỉ xuất hiện khi có rủi ro thật, gắn đúng vấn đề và hành động cụ thể; không khiến mọi case thành audit mini.
- Không tự gửi lời tâm sự hoặc cam kết tài chính/quyền lợi. Người có thẩm quyền phê duyệt.
- Một tính năng tạo thêm hơn một thao tác bắt buộc phải chứng minh lợi ích tương xứng.

---

## 03. North Star: không phải chỉ là WU/giờ

**North Star về giá trị** (khái niệm đề xuất): *Khả năng giúp học viên tiến bộ thực chất với trải nghiệm cá nhân hóa ổn định, ở chi phí phục vụ có thể mở rộng.*

Chưa nên đóng gói thành một con số duy nhất vì hệ thống hiện có dữ liệu quyền lợi/hoạt động tốt hơn dữ liệu **tiến bộ kỹ thuật được xác minh**. Thay vào đó, dùng cây đo lường bốn tầng:

```mermaid
flowchart TD
  V[Giá trị học viên: tiến bộ + trải nghiệm + tin tưởng]
  V --> A[Learning Outcomes: đạt mốc kỹ thuật / tiến triển lỗi]
  V --> B[Service Reliability: phản hồi đúng lúc / case không bị bỏ lại]
  V --> C[Operational Efficiency: WU đạt/giờ / chi phí phục vụ]
  V --> D[Business Health: kích hoạt / gia hạn / tài chính bền vững]
  A --> E[Evidence từ media + GV + lộ trình]
  B --> F[Case/task/CSKH timestamps]
  C --> G[Shift + QAQC + Payroll + AI costs]
  D --> H[Student Profile + Sales/payment + MKT]
```

**Nguyên tắc chống Goodhart:** không tối đa hóa một KPI cô lập. WU/h cao mà QAQC giảm hoặc case khó bị bỏ là thất bại. Gia hạn cao mà học viên tiến bộ thấp cũng là tín hiệu cần điều tra, không đơn thuần là thành công.

---

## 04. Hệ điều hành đích — một dữ liệu, nhiều trải nghiệm

```mermaid
flowchart TD
  subgraph CHANNEL[Input / Sources]
   P[Pancake: chat + attachments]
   SH[Sheets: đăng ký ca, Nhật ký WU]
   ST[Workbook Hồ sơ HV 20W/12W/8W + Bảo lưu]
   SL[Sales: order, payment, CRM - cần kết nối]
   CS[CSKH: reminder events - cần kết nối]
   MK[Marketing: source, campaign cost - cần kết nối]
   ED[Giáo trình/Gallery + Learning outcomes]
  end
  subgraph CORE[Shared Operating Platform]
   ID[Identity & Permissions]
   RULE[Versioned Business Rules]
   BUS[Canonical DB + Event Bus + Audit Trail]
   METRIC[Metric Registry + Semantic Layer]
  end
  subgraph EXP[Product experiences]
   COP[AI Teaching Copilot]
   QA[QAQC & WU Ledger]
   SM[Shift Manager]
   HP[Student Lifecycle & CSKH]
   PAY[Payroll]
   MGR[Management Dashboard]
   FDR[Founder Dashboard]
   RND[R&D / Insights / CEP]
  end
  P --> BUS
  SH --> BUS
  ST --> BUS
  SL --> BUS
  CS --> BUS
  MK --> BUS
  ED --> BUS
  ID --> BUS
  RULE --> BUS
  BUS --> COP
  BUS --> QA
  BUS --> SM
  BUS --> HP
  BUS --> PAY
  BUS --> METRIC
  METRIC --> MGR
  METRIC --> FDR
  METRIC --> RND
```

**Kiến trúc khuyến nghị:** modular monolith hoặc module cùng core contracts, không phải bốn app đóng kín rồi nối bằng CSV. Không yêu cầu code hết ngay; cần tạo sơ đồ ID và ownership chung từ đầu. Mỗi module có UI phù hợp nhưng không được tạo nguồn sự thật riêng cạnh tranh.

### 04.1. Sáu lớp nền chung

1. **Identity Graph:** nối Pancake/ Facebook/Google Sheets/ student code/đơn hàng/khóa học/GV qua ID nội bộ ổn định.
2. **Student Lifecycle Graph:** một người, nhiều kỳ đăng ký/gia hạn, nhiều lần bảo lưu, nhiều trạng thái quyền lợi, nhiều giai đoạn học.
3. **Work Graph:** conversation → case → independent tasks → actor/shift → evidence → QAQC → WU.
4. **Policy Graph:** versioning theo ngày, ai ký, điều khoản nào thay thế, scope.
5. **Event/Analytics Graph:** hoạt động có timestamp, lineage, idempotency, metric definitions.
6. **Security/Privacy Graph:** ai được xem/cập nhật thông tin nào; lưu log truy cập và consent status.

### 04.2. Một sự kiện — nhiều giá trị sử dụng

Ví dụ học viên gửi clip sau 9 ngày ngừng tập:

- **GV:** Copilot hiện lỗi cũ, chỉ định cũ, lịch sử phản hồi, trạng thái lớp/hạn học phù hợp; gợi ý cách tiếp cận tự nhiên.
- **QAQC:** Ghi task SB thực sự, evidence và kết luận; không nhân WU theo clip/tin.
- **Shift:** Biết GV nào đang trực, có đang quá tải không; WU thuộc đúng ca.
- **Manager:** Nhìn tỷ lệ quay lại học, tiến triển của học viên, thời gian xử lý và case difficulty.
- **Founder:** Nhìn nhóm học viên không tương tác lâu, hiệu quả chăm sóc, ảnh hưởng đến gia hạn theo cohort sau khi nối dữ liệu.
- **R&D:** Nếu nhiều người cùng gặp nút thắt kỹ thuật, xem liệu cần Gallery video mới/bài học bổ sung.
- **Marketing:** Chỉ dùng insight tổng hợp về hoàn cảnh học, nhu cầu hoặc CEP có cơ sở; không phơi bày hoàn cảnh cá nhân.

Đây là **cách tái sử dụng dữ liệu theo quyền**, không có nghĩa một event tạo ra mọi KPI nếu thiếu nguồn phụ.

---

## 05. Hồ sơ học viên: tài sản dữ liệu chiến lược nhưng cần chuẩn hóa trước

### 05.1. Thực tế đã kiểm tra

Workbook gửi kèm có 6 sheet: `Bảng chú giải`, `Dữ liệu tổng quan`, `Danh sách bảo lưu`, `20W`, `12W`, `8W`. Có RD/SD/ED/rds, FP/HB/MB/CB/PB/TLA, CEN1/CEN2, lịch bảo lưu nhiều đợt, cờ kích hoạt, hạn học, gia hạn, ghi chú, course code và nhiều công thức chi tiết. Đây là nền móng rất mạnh cho **Student Lifecycle Management** và dashboard sức khỏe tệp học viên.

Nhưng `CODE` xuất hiện ở nhiều tab gói; có các dòng được cấp mã trước nhưng chưa phải hợp đồng/kỳ học phát sinh thật. Vì vậy **đếm CODE ≠ đếm học viên**, **đếm dòng 3 sheet ≠ số người duy nhất**, **số lượt gia hạn ≠ doanh thu**. Domain Architecture đã ghi rõ số kiểm kê và phương án migration. Không sử dụng raw names/emails/notes trong báo cáo mẫu hay prompt marketing.

### 05.2. Những giá trị vượt rất xa Excel hiện tại

- Xem timeline của từng học viên: ngày đăng ký, kích hoạt, từng quyền lợi cộng ngày, từng lần bảo lưu, nhắc hẹn, trả bài, phản hồi, tiến bộ, gia hạn.
- Một case trên Pancake có thể hỏi “học viên còn quyền học hay đang bảo lưu?” bằng dữ liệu khóa học xác minh, không cần GV mở bảng lớn.
- CSKH có danh sách đến hạn **từ trước**, có phân nhóm và trạng thái đã liên hệ/đã phản hồi, không chỉ filter ngày hiện tại.
- Sales nhìn lịch sử kỳ học đã xác nhận và kết quả gia hạn để tư vấn có trách nhiệm; không tự chia sẻ lời tâm sự nhạy cảm.
- Quản lý đối chiếu số HV active thực với nhu cầu tác vụ, từ đó dự báo mật độ ca trực.
- Founder nhìn cohort học viên từ kích hoạt → tương tác → học đến hạn → gia hạn, đồng thời quan sát chất lượng trải nghiệm và chi phí phục vụ.

### 05.3. Giá trị cần xác minh riêng

- Số dư quyền lợi = base duration + ưu đãi + điều chỉnh + bảo lưu theo chính sách có hiệu lực, không đơn giản sao công thức một gói cho mọi kỳ.
- Bảo lưu vô thời hạn/ngoại lệ phải có quyết định, không tự chọn ngày kết thúc.
- Gia hạn dùng `enrollment_event` và `order_payment`, tách học viên thực tế khỏi contact và từng lần giao dịch.
- Mọi truy vấn real-time cần `as_of` và freshness. Một file Excel tải lên chỉ là snapshot tại thời điểm nguồn được xuất.

---

## 06. Các nhóm người dùng & công việc mà hệ thống phải cải thiện

| Persona hệ thống | Việc thực tế | “Khoảnh khắc giá trị” phải thấy |
|---|---|---|
| GV Junior | Nhận case, đọc lịch sử, chẩn đoán, reply, báo cáo | Mở case hiểu ngay 2–3 phiên trước; ít nhập, ít wording, không sợ case mới; biết khi nào chuyển Senior |
| GV Senior | Xử lý chuyên môn phức tạp, kiểm AI, hỗ trợ Junior | Có timeline lỗi kéo dài và handoff evidence; tập trung quyết định chuyên môn thay vì viết lại toàn bộ lịch sử |
| QL Team SB | Điều phối ca, nhắc/đào tạo, audit, phân xử WU | Một màn hình nhìn được backlog, case khó, tắc nghẽn, chất lượng, năng suất và thiếu chứng cứ |
| Quản lý CSKH | Nhắc học, kích hoạt, bảo lưu, hết hạn/gia hạn | Danh sách ưu tiên dựa trên quyền lợi/hành vi, biết có ai bị nhắc trùng hoặc bỏ sót |
| Sales lead | Xử lý prospect/check/gửi TL/gia hạn | Không chờ giao tiếp giữa phòng ban; rõ bước ai đang giữ và hạn xử lý |
| Kế toán | Tính phiếu lương | Chỉ đọc nguồn WU/giờ đã khóa, có parity và giải trình điều chỉnh |
| Founder | Quyết định năng lực phục vụ, sản phẩm, đầu tư, phân bổ vốn | Nhìn được bức tranh tổng thể và drill-down tới bằng chứng phù hợp, không phải đọc 20 file mỗi sáng |
| R&D/Product | Phát hiện lỗi khó phổ biến, ảnh hưởng lộ trình, thiếu Gallery | Insight có tần suất, tác động, thử nghiệm và outcome |
| Marketing | Hiểu hoàn cảnh kích hoạt nhu cầu, chất liệu sáng tạo, CEP | Từ dữ liệu thật → insight tổng hợp → creative hypotheses → thử nghiệm đo hiệu quả |

---

## 07. Ưu tiên cao nhất: AI Teaching Copilot trong Pancake

### 07.1. Tính năng tạo giá trị

- Auto-context: tự truy xuất chính xác chỉ định cũ, lỗi cũ, lời khen cũ, phản hồi mới, grade, trạng thái khóa nếu được phép, và case khó đang mở.
- GV chỉ cần **nhận định thực tế từ video** (lỗi hiện tại, tiến triển xác minh, hướng cho qua/giữ lại, lưu ý ngoài khung).
- AI draft theo T1–T8 đúng rank, persona Thầy Minh, tự nhiên, ngắn hợp lý; không bịa tiến triển cũ hoặc Gallery chưa có.
- Pre-send QAQC cảnh báo lời khen sai, bỏ sót lỗi kéo dài, hẹn ngày mơ hồ, chưa xử lý cảm xúc, sai nhân xưng, cam kết vượt quyền.
- Hybrid helper: nhận diện nhu cầu độc lập, trình tự phản hồi và điều kiện case khó; **không mặc định mọi lời than là Tâm sự 0.50**.
- Senior handoff: bối cảnh và vấn đề chưa giải được, tránh phải đọc lại từ đầu.
- Telemetry đo draft/edit/adoption và friction; không lấy không-scroll làm chứng cứ vi phạm.

### 07.2. Những gì không nên tự động hóa ở MVP

- Không tự gửi tin cho học viên mà GV chưa phê duyệt.
- Không tự phán đúng/sai cách chơi từ video không được xử lý/kiểm định.
- Không tự quyết định hoàn tiền, bảo lưu vượt hạn, lịch học ngoài thẩm quyền hoặc công nhận WU.
- Không yêu cầu GV lặp lại toàn bộ dữ liệu có trên hệ thống.
- Không nhét đủ tám thành tố vào mọi reply một cách máy móc khiến học viên nhận một bài diễn văn.

### 07.3. Chỉ số hiệu quả Copilot

`context_load_latency`, `manual_history_scroll_seconds`, `time_to_first_draft`, `draft_edit_distance`, `time_to_send`, `acceptance_with_minor_edits`, `post_send_correction_rate`, `case_resolution_time`, `hard_case_escalation_completeness`, `unresolved_hard_case_rate`, `qaqc_pass_rate_by_mix`, `cost_per_approved_task`, `teacher_perceived_friction`. Tất cả phải có định nghĩa measurement và quyền riêng tư; test trước/sau cần tránh selection bias.

---

## 08. Hệ thống QAQC/WU/Shift/Payroll: đóng vòng quản trị

### 08.1. QAQC Engine đích

- Từ danh sách tác vụ gốc + action evidence, lập report kiểm tra RC-01/02/03, Hybrid, trùng, SOP, Framework đúng cấp bậc.
- Tự khoanh vùng **những case đáng nghi thật** thay vì hàng loạt cảnh báo text; QL phê duyệt các quyết định cần người.
- Sinh Snapshot tương đương 8 cột đã khóa và WU Ledger có sửa đổi có log.
- Tách lỗi quy định, SOP, Framework và chất lượng media không thể kết luận tự động.
- Feedback GV được tạo dựa trên các case thực và số liệu truy xuất, tránh nhận xét chung chung.

### 08.2. Shift Manager đích

- GV đăng ký giờ/ca linh hoạt; manager cân bằng nguồn lực theo dự báo nhu cầu/skill set, kiểm minh bạch fairness các ca đêm.
- Những giờ trong cùng khung ca nhưng không liền nhau vẫn được cộng theo policy; giờ thuộc hai bucket riêng không gộp tùy tiện.
- Từ lịch dự kiến qua giờ hợp lệ đã xác nhận, phân biệt vắng/thiếu việc/case bàn giao.
- Chênh lệch năng lực → staffing decision: nhu cầu cần người theo từng giờ/daypart, không chỉ tổng giờ tuần.

### 08.3. Payroll Engine đích

- Tính theo WU chuẩn/giờ từng ca và bảng đơn giá theo **policy version**, hệ số giờ và rank có hiệu lực.
- Có trạng thái `0`, `unentered`, `loading...`, `inconsistent` đúng nguồn; không im lặng tính lương bằng 0 khi thiếu nghiệm thu.
- Chạy parallel với Sheets và có bảng reconciliation từng ca–ngày–tuần–tháng trước khi thay thế.
- **AI nâng hiệu suất không tự động cho phép nâng ngưỡng WU** hoặc giảm đơn giá Senior; mọi sửa đổi chính sách cần chốt riêng.

### 08.4. Hiệu quả kinh tế cần đo

- Cùng số lượng WU đạt, nếu thời gian xử lý giảm và không phát sinh việc nhập liệu bổ sung, chi phí lao động/WU có thể giảm dù đơn giá/giờ tăng. Nhưng phải cộng chi phí AI, vận hành phần mềm, audit và support.
- Nếu GV làm cùng số giờ, tổng quỹ lương có thể tăng cùng WU; lợi ích còn ở SLA/chất lượng/capacity, không nhất thiết là tiết kiệm tiền mặt ngay.
- Nếu AI làm tăng năng suất x2–3, ngưỡng lương cần **nghiên cứu** dựa trên dữ liệu thật và fairness case khó, không sửa chỉ vì forecast.

---
## 09. Founder Dashboard — từ “báo cáo kết quả” sang “buồng lái quyết định”

### 09.1. Vấn đề của founder hôm nay

Khi dữ liệu nằm trong nhiều hệ thống, founder có thể biết tổng học viên active, số WU hoặc doanh thu riêng lẻ nhưng khó trả lời những câu hỏi liên thông:

- **Khóa nào không chỉ bán tốt mà còn khiến học viên tiến bộ, hoàn thành và gia hạn tốt?**
- **Kênh nào đưa tới học viên có tỷ lệ kích hoạt và duy trì tốt nhất, không chỉ nhiều leads?**
- **Chúng ta có đang tăng số học viên nhanh hơn năng lực sửa bài, tạo backlog và làm mất trải nghiệm không?**
- **Học viên bỏ tập vì quá bận, vì chưa biết cách tập, vì học không thấy tiến bộ, hay vì thời hạn/quyền lợi không rõ?**
- **Case khó tập trung vào kỹ thuật/đoạn giáo trình nào và cần giải pháp R&D gì?**
- **Một đồng chi cho GV, AI, CSKH và marketing đang tạo ra giá trị/duy trì học viên như thế nào?**
- **Ở cohort 8W/12W/20W, điều gì làm thay đổi kết quả gia hạn, xét theo kịch bản đã kích hoạt và có thời gian học đủ?**

Dashboard Founder không nên là bản sao màn hình trưởng nhóm có thêm vài biểu đồ. Nó phải cho phép founder nhìn **mối liên hệ nhân quả để đặt giả thuyết, theo dõi leading indicators, ra quyết định và biết vì sao một KPI đổi chiều**. Tương quan không mặc định là nhân quả; cần kiểm thử và kiểm soát confounders.

### 09.2. Kiến trúc giao diện Founder Cockpit (tầm nhìn)

<details>
<summary>Đề xuất 9 trang chính</summary>

1. **Executive Pulse:** chất lượng, học viên, doanh thu (khi có), capacity, risk, data freshness.
2. **Student Portfolio:** tổng hồ sơ thật, active, chưa kích hoạt, sắp hết hạn, các kỳ gia hạn, bảo lưu, cohort.
3. **Lifecycle & Retention:** funnel từ prospect → check → mua → nhận tài liệu → kích hoạt → trả bài đầu → duy trì → renewal.
4. **Teaching Quality & Outcomes:** tiến triển kỹ thuật, lỗi kéo dài, QAQC, phản hồi học viên, CSAT/complaint.
5. **Workforce & Unit Economics:** số GV, giờ trực, WU/giờ, cost-to-serve, năng lực dự báo, hiệu quả AI.
6. **CX & Risk Radar:** backlog, ưu tiên trễ, học viên có nguy cơ rời bỏ, quyền lợi thiếu xác minh, bất thường hệ thống.
7. **R&D Opportunity Map:** pain points, Gallery gaps, module/grade cần cải tiến, experiment outcomes.
8. **Growth & CEP Intelligence:** hành trình acquisition và CEP phổ biến, creatives, leads, conversion, revenue (khi nối đủ nguồn).
9. **Strategic Scenario Planner:** tăng học viên 20/50/100%, số giờ cần, quỹ lương, AI budget, case backlog, độ nhạy giả định.

</details>

**Ghi chú:** Danh sách là thiết kế đề xuất, không khẳng định dữ liệu đã đủ cho mọi trang. Mỗi KPI phải có trạng thái `AVAILABLE_NOW`, `AVAILABLE_AFTER_MAPPING`, `REQUIRES_NEW_CAPTURE`, `REQUIRES_EXTERNAL_SOURCE` hoặc `EXPERIMENTAL_MODEL`.

---

## 10. Manager Dashboard — điều hành ca theo dữ liệu thời gian gần thực

Đây là màn hình **hành động ngay trong ngày**, không phải chỉ thống kê hôm qua. Nên tối ưu cho manager nhìn 30 giây là hiểu phải làm gì.

### 10.1. Hàng đợi và SLA

| KPI / tín hiệu | Công dụng điều hành | Nguồn cần | Readiness |
|---|---|---|---|
| Case chưa ai nhận | Chặn case trôi | Pancake conversation + work state | Cần mapping/telemetry |
| Case ưu tiên đang chờ | Ưu tiên gửi TL, Check, khẩn cấp được duyệt | SOP priority + task state | Cần task classification |
| Backlog theo tuổi: 0–2h, 2–6h, >6h... | Phát hiện tắc nghẽn | Received/claimed/resolved timestamps | Cần ngưỡng SLA phê duyệt; khoảng chỉ minh họa |
| Case khó chưa có owner | Chống “đá Senior rồi bỏ” | Escalation workflow | Cần module |
| Tuổi tồn đọng p50/p90/p95 | Nhìn cả đuôi dài, không che bằng average | Case event timeline | Cần event |
| Tỷ lệ xử lý đúng ưu tiên | Kiểm fairness/SOP | Queue snapshot + exception ref | Cần telemetry đủ chứng cứ |
| Case chờ học viên / chờ kỹ thuật | Không đổ nhầm trách nhiệm cho GV | Waiting reason | Cần trạng thái chuẩn |
| Thời gian từ nhận đến phản hồi đầu tiên | Phát hiện nghẽn onboarding/case | Pancake timestamps | Cần API nguồn |
| Request Sales/CSKH chưa nhận/đã bàn giao | Chặn đứt gãy liên phòng ban | Requests + handoff event | Cần connector |

### 10.2. Năng lực ca và workload

| KPI | Tại sao quan trọng | Nguồn |
|---|---|---|
| GV đang trực / theo ca | Biết available capacity | Shift Manager/Sheets |
| Giờ dự kiến vs giờ xác nhận | Biết mức thiếu nguồn lực | Shift + manager confirm |
| Khối lượng task theo loại trong 1h gần nhất | Thấy mix khó/dễ | Work event + classification |
| Workload per active teacher | Tránh một người quá tải | Task assignment + shift |
| Số case khó/giờ và tỷ lệ chiếm tải | Cân Senior staffing | Escalation / task labels |
| WU đã được nghiệm thu vs pending | Không đánh đồng làm nhiều với đạt nhiều | QAQC/WU ledger |
| WU đạt/giờ theo bucket & rank | Theo dõi hiệu suất có ngữ cảnh | Shift + WU + rank |
| Senior case load / thời gian hỗ trợ Junior | Tránh bottleneck chuyên môn | Escalation + time tracking |
| Bàn giao chưa được nhận trước khi kết ca | Chặn vụ việc mất owner | Shift + handoff |
| Availability dự kiến 24–72h tới | Chủ động điều phối | Lịch ca + demand forecast |

### 10.3. Chất lượng và rủi ro vận hành

| KPI | Định nghĩa mục tiêu |
|---|---|
| RC-01/02/03 fail counts | Tách lỗi chụp/sai group/sai danh tính/thiếu chuỗi |
| Tỷ lệ đạt QAQC hợp lệ | Mẫu số chỉ gồm task qua RC và đã chấm |
| SOP violation by type | Check thiếu bước, SB thiếu chỉ định, bảo lưu chưa xác nhận... |
| T3 fail / thiếu rõ bệnh thuốc | Dẫn về nguồn reply, không suy chẩn đoán media |
| Số case cần manager double-check | Capacity quản lý; cảnh báo model quá rộng |
| Post-send correction rate | Chỉ số lỗi thoát khỏi pre-send QAQC |
| Tỷ lệ phản hồi chậm khi có GV trực | Cảnh báo phân ca/queue issue (có ngoại lệ) |
| Lỗi quyền lợi học viên do nhập liệu | Hạn khóa sai, nhập bảo lưu sai, ghi sai ngày |
| SLA escalated case resolved | Khả năng Senior/manager xử lý case khó |
| Tình trạng nguồn audit | ZIP/Batch thiếu, Snapshot chưa khóa, WU chưa nhập |

### 10.4. Hành động gắn dashboard

Không chỉ hiển thị “7 case đỏ”; mỗi card cần `action owner`, `recommended next step`, `evidence`, `deadline policy`, `last touched` và link mở đúng task. Có chế độ `Manager review queue` chỉ chứa case đáng kiểm thủ công (quality vs volume). Khi đủ quyền có thể gán Senior, ghi exception, yêu cầu bằng chứng, điều phối giờ trực; mọi hành động đều có log.

---

## 11. Student Lifecycle Dashboard — khả năng hiện thực hóa sớm nhờ workbook

### 11.1. Năng lực có thể tính từ file nguồn sau khi mapping và kiểm định

| Metric | Định nghĩa cần khóa | Readiness |
|---|---|---|
| Số hồ sơ khóa thực phát sinh | Đếm enrollment events hợp lệ, không đếm CODE cấp sẵn | Workbook, cần mapping/dedupe |
| Số học viên distinct | Đếm `student_id` đã resolve, khác enrollment count | Cần identity resolution |
| Active entitlement | Số kỳ học có quyền đang hiệu lực tại `as_of` và không bị khóa/bảo lưu nếu policy yêu cầu | Workbook + policy parity |
| Chưa kích hoạt | Đã mua/chốt nhưng chưa SD; phân biệt đã hẹn và chưa hẹn | Workbook, cần loại bỏ placeholder |
| Sắp hết hạn 1/3/7/14 ngày | ED hợp lệ và as-of window; loại trừ pause theo policy | Workbook, cần date tests |
| Hết hạn hôm nay | Ending date trùng as-of, timezone/inclusive policy | Workbook |
| Đã hết hạn nhưng chưa gia hạn | ED qua, không có kỳ tiếp nối xác minh | Cần reconcile cycles |
| Tỷ lệ bảo lưu | Khóa có pause hợp lệ trong kỳ / enrollment đủ điều kiện | Workbook pause tab |
| Số ngày bảo lưu trung vị/p90 | Tổng số ngày pause trên enrollment, tính overlap đúng policy | Workbook, cần audit ngoại lệ |
| Bảo lưu vượt quyền | Theo flags và quyết định đã duyệt | Workbook, quyền restricted |
| Cohort theo RD/SD/gói | Phân theo ngày đăng ký, kích hoạt và 8W/12W/20W | Workbook, cần policy version |
| Dư quyền lợi trước/sau điều chỉnh | ED/rds tính với FP/TLA/HB/MB/CB/PB | Workbook, cần parity |
| Đã nhắc hết hạn bước 1/2 | Event *đã gửi*, không chỉ cột scheduled | Workbook một phần, cần CSKH thực tế |
| Tỷ lệ gia hạn đúng kỳ | Định nghĩa renewal event và base đủ điều kiện | Workbook có phân loại, cần link cycles |
| Tỷ lệ kích hoạt trong X ngày | Khoảng từ order confirmed đến SD | Cần nguồn order và activation |

### 11.2. Học viên đang mua không đồng nghĩa học viên đang học

Một người có quyền truy cập còn hiệu lực nhưng đã lâu không trả bài. Một người vừa gia hạn nhưng chưa kích hoạt. Một người đang bảo lưu 180 ngày. Một người đã hết hạn nhưng là prospect mua lại sau thời gian dài. Nếu dashboard chỉ đếm `active entitlement`, founder có thể đánh giá sai **active learning** và capacity demand.

Do đó cần tách ít nhất:

- `Active commercial entitlement`: quyền dùng khóa hợp lệ.
- `Active learning behavior`: có hành vi học/clip/interactions trong cửa sổ được định nghĩa.
- `Engaged but not submitting`: hỏi/đọc nhưng không trả clip (nếu nguồn cung cấp được).
- `Paused`: có pause hợp lệ, có/không có thời hạn.
- `Dormant`: không có hành vi học đủ lâu theo threshold đã phê duyệt.
- `Expiring`: sát ED được kiểm chứng.

**Không tự bật cảnh báo “nguy cơ churn” chỉ vì học viên không trả bài 5 ngày.** Đây có thể là nhịp học cá nhân bình thường; cần benchmark và tránh gây áp lực với người học linh động thời gian.

### 11.3. Lifecycle timeline đáng mơ ước

```mermaid
flowchart LR
  L[Lead] --> C[Level Check nếu cần]
  C --> O[Order confirmed]
  L --> O
  O --> H[Handoff tài liệu]
  O --> S[Course activated]
  S --> F[First clip submitted]
  F --> P[Progress checkpoints]
  P --> E[Near expiration]
  E --> R[Renewal / Exit]
  S --> B[Pause]
  B --> S
  R --> O
```

Timeline cho phép phân tích **đứt gãy ở đâu**: chốt mà chưa gửi TL, gửi TL mà chưa kích hoạt, kích hoạt mà không trả bài, sửa bài nhiều nhưng không cải thiện, đến hạn nhưng CSKH chưa nhắc, nhắc rồi nhưng không phản hồi. Đây là nền tảng để tăng trải nghiệm và giữ chân học viên bằng cải tiến sản phẩm, không chỉ tăng nhắc nhở.

---

## 12. Founder Intelligence: Growth, Revenue, Unit Economics

### 12.1. Cảnh báo nguồn rất rõ

Workbook hồ sơ học viên hiện hỗ trợ phân tích **kỳ học/trạng thái/quyền lợi**, nhưng không đủ chứng cứ cho **doanh thu đã thu, giá bán thực, chiết khấu thực, refund, công nợ, ads spend hoặc nguồn lead đã được xác minh**. Các chỉ số tiền và CAC/LTV dưới đây chỉ được bật khi đã nối Sales/Payment/Finance/Marketing và xác nhận chất lượng liên kết identity.

### 12.2. Metric catalog kinh doanh — các câu hỏi founder có thể trả lời

| Chỉ số | Ý nghĩa/ứng dụng | Dữ liệu cần |
|---|---|---|
| New bookings / renewals theo tuần/tháng | Nhìn tăng trưởng thực | Verified order/enrollment event |
| Net collected revenue | Tiền thu thực sau refund theo kỳ | Payments + refunds |
| Recognized revenue | Doanh thu theo kỳ cung ứng (nếu chính sách kế toán áp dụng) | Finance ledger + entitlement |
| AOV / ARPU / ARPA | Giá trị đơn/khách/active learner | Order revenue + identity + cohort |
| LTV realized | Tổng gross contribution thực từ một khách qua nhiều kỳ | Orders, costs, identity, refunds |
| LTV forecast | Dự báo, tách khỏi realized | Cohort + model + confidence interval |
| CAC blended / by channel | Chi phí có thể quy về khách hàng mới | MKT spend + lead attribution + sales |
| LTV:CAC | Đánh giá hiệu quả mở rộng | LTV và CAC đáng tin |
| Payback period | Thời gian bù chi phí acquisition | Monthly cohort contribution |
| Lead → level check rate | Hiệu quả khai thác khách đã có nền | Lead + Check |
| Check → purchase rate | Định vị chất lượng Check, không nhầm với hiệu quả Sales | Check + orders |
| Purchase → activation rate | Đo ma sát onboarding | Order + SD + TL handoff |
| Activation → first-clip latency | Chỉ báo “đã mua nhưng chưa học” | SD + clip submitted |
| First 7/14/30-day engagement | Tín hiệu duy trì theo cohort | Conversation + clip events |
| End-of-term renewal conversion | Cohort renewal hợp lệ | Enrollment cycles + paid renewal |
| Renewal by package and segment | Biết gói nào phù hợp hành trình | Package + cohort + renewal |
| Upgrade/downgrade mix | Đo thay đổi nhu cầu gói | Verified package transitions |
| Non-renewal reason distribution | Prioritize product fixes | Survey/feedback có taxonomy |
| Cost-to-serve / active learner | Nguồn lực đào tạo trên một HV | Payroll + WU + active entitlement |
| Cost-to-serve / paid day | So gói có thời lượng khác nhau | Entitlement days + cost allocation |
| Contribution margin by cohort | Kinh tế gói/cohort | Revenue – attributed variable costs |
| AI savings net of AI cost | ROI công cụ | Labor baseline, actual hours, API/infra cost |
| Incremental capacity before hiring | Có thể tiếp nhận thêm bao nhiêu HV | Forecast demand + verified throughput |

**Chú ý:** `Renewal count` từ phân loại trong workbook **khác** `renewal paid revenue`. Phải có payment/order match. `LTV` không được ước bằng 1 lần đăng ký hoặc ngày học còn lại.

### 12.3. Sơ đồ cây chỉ số tài chính

```mermaid
flowchart TD
 GM[Biên đóng góp của mảng Piano Online]
 GM --> R[Revenue đã xác minh]
 GM --> C[Cost-to-serve đã xác minh]
 R --> O[Đơn hàng mới]
 R --> RN[Đơn hàng gia hạn]
 R --> RR[Refund/Discount]
 C --> P[Payroll GV]
 C --> A[AI + Cloud + Audit]
 C --> F[Onboarding/CSKH/fulfillment]
 O --> M[Marketing acquisition costs]
```

Không cho dashboard tự khẳng định “lợi nhuận” nếu chưa đầy đủ chi phí phân bổ, thuế/chi phí vận hành và quy tắc kế toán. Dùng nhãn `estimated_contribution` khi chỉ mới đủ subset chi phí.

---
## 13. Teaching Quality & Learning Outcomes Dashboard — đo cái trước đây khó thấy

### 13.1. Tầm nhìn R&D về hiệu quả sư phạm

Từ trước đến nay, nhiều dữ liệu ở cấp học viên có thể chỉ tồn tại rời rạc trong chat: lỗi nào lặp lại, GV nào khuyên bài tập gì, lỗi đã thật sự cải thiện hay chỉ không được nhắc lại, học viên mất bao lâu để xử lý một nút thắt, video Gallery nào hiệu quả. AI có thể giúp **cấu trúc hóa** những dữ liệu này — nhưng chỉ làm được đáng tin khi có `evidence provenance`, trạng thái `not verified` và người kiểm tra những kết luận quan trọng.

### 13.2. Learning Progress Metric Catalog

| KPI/Insight | Grain chuẩn | Nguồn cần / cảnh báo |
|---|---|---|
| Clip submission frequency | student × week | Pancake attachment + mapping student, loại trùng |
| Days from activation to first submission | enrollment | SD và first verified clip |
| Days between submissions | student × interval | Clip events, trường hợp nghỉ/bảo lưu cần tách |
| Current curriculum milestone | enrollment | Chỉ định GV, Grade/đoạn học |
| Milestone completion velocity | enrollment × milestone | Chứng cứ đạt có timestamp, không suy từ số clip |
| Grade completion rate | cohort × grade | Cần mốc hoàn thành thực, không dùng hạn gói |
| Mistake prevalence by category | mistake taxonomy × cohort | Nhận định từ GV/video; coverage phải công bố |
| Repeated-error rate | mistake category × student | Đúng cùng lỗi và đúng span lịch sử, tránh đếm lỗi mới |
| Time-to-verified-improvement | mistake instance | Chỉ tính khi có trạng thái cải thiện **được xác nhận** |
| Prescription adoption rate | prescription × student | Học viên thực hiện theo evidence; không giả định đã tập |
| Prescription effectiveness | mistake × treatment | Cần so tiến triển sau, kiểm case-mix, chưa gọi causal proof |
| Gallery send rate | gallery item × task | Logs gửi Gallery; không mặc định file mở/đã xem |
| Gallery coverage gap | mistake category | Nhu cầu có nhưng thư viện chưa có clip phù hợp |
| Case requiring new pedagogy | task | Senior/manager gắn tag; ưu tiên R&D |
| Repeat clarification after feedback | case | Liệu chỉ định thiếu rõ/khó hiểu? Phải kiểm bối cảnh |
| Teacher disagreement / diagnosis rework | task × teacher | Có audit chuyên môn và bằng chứng |
| Supportive experience sentiment | student × period | Survey/feedback hợp lệ; mô hình NLP chỉ là ước lượng |
| Student reported confidence | student × milestone | Survey tự nguyện, không suy “tự tin” từ emoji |
| Learning outcome for AI vs non-AI | cohort/control | Thử nghiệm case mix, GV/rank, thời điểm, baseline |

### 13.3. Một ví dụ R&D thực tế trong tương lai

Nếu dashboard cho thấy trong NLCB Grade 1 có nhiều học viên lặp lại lỗi gồng cổ tay ở cùng bài, team R&D không chỉ cần “top lỗi”. Cần nhìn:

1. Tỷ lệ học viên **thực sự gặp lỗi** trong mẫu được xem video, không phải trong toàn bộ cohort nếu clip không được audit.
2. Lỗi được nhắc mấy lần và bắt đầu ở mốc nào.
3. Những chỉ định/Gallery hiện đang được dùng.
4. Có tiến triển được GV/Senior xác nhận hay chưa.
5. Học viên có bỏ tập hoặc xin bảo lưu sau nút thắt này không (correlation, không kết luận nguyên nhân).
6. R&D nên thử video mới/bài tập mới/điều chỉnh thứ tự giáo trình, rồi đo outcome ở nhóm thử nghiệm.

Khi đó **mỗi case khó không chỉ là việc cần giải quyết**, mà còn là tín hiệu phát triển sản phẩm. Người xử lý vẫn ưu tiên lợi ích học viên; ghi nhận insight phải gọn và nếu có thể tự trích từ các trường đã nạp, không thêm gánh nặng form cho GV.

---

## 14. Category Entry Points (CEP) & Marketing Intelligence — đưa nghiên cứu về đúng chỗ

### 14.1. Định nghĩa chiến lược

**CEP — Category Entry Point** là hoàn cảnh/tình huống/ngữ cảnh khiến một người bắt đầu nghĩ tới việc tìm giải pháp trong ngành hàng học piano. CEP không đồng nhất với nhân khẩu học (nữ/nam, độ tuổi) hay keyword từ hội thoại; nó trả lời câu hỏi: **“Khi nào và vì sao họ nghĩ tới việc học piano hoặc đổi phương pháp học?”**

Founder muốn tận dụng dữ liệu mà bộ phận Sales, CSKH, GV và hồ sơ khóa đang có để:

- Hiểu các tình huống kích hoạt nhu cầu thực, nhất là nhóm người đi làm, tự học bị mắc lỗi, muốn chơi bản nhạc yêu thích, người bắt đầu muộn hoặc quá bận học cố định.
- Xem CEP nào đi với phân khúc sản phẩm/gói học, câu hỏi cần giải đáp, nỗi lo khi mua, rào cản khi học, quyết định gia hạn.
- Xây nội dung giáo dục và creative gần ngôn ngữ thật của khách, nhưng có nghiên cứu/duyệt và không làm lộ đời tư.
- Đo **khả năng chuyển đổi và giữ chân sau mua** theo CEP được thu thập từ nguồn hợp lệ, tránh tối ưu click mà bỏ qua giá trị học viên.

### 14.2. CEP taxonomy đề xuất ban đầu (giả thuyết, chưa phải dữ liệu đo được)

| CEP ID | Tình huống kích hoạt nhu cầu | Ví dụ hướng insight/creative (không phải quote người thật) |
|---|---|---|
| `CEP-BUSY` | Lịch đi làm không cố định; khó học theo giờ cứng | Học linh hoạt, gửi clip khi rảnh |
| `CEP-SELF-LEARN-STUCK` | Tự học lâu nhưng mắc lỗi không ai sửa | Cần người chỉ đúng bệnh, đúng thuốc |
| `CEP-PLAY-FAVORITE` | Có bản nhạc yêu thích muốn tự đàn | Tạo động lực từ đích diễn tấu thực tế |
| `CEP-START-LATE` | Muốn bắt đầu khi trưởng thành/tuổi lớn | Xây nền tảng bài bản, đi đúng tốc độ riêng |
| `CEP-CONSISTENCY` | Từng bỏ học nhiều lần, muốn tạo thói quen | Lộ trình nhỏ, phản hồi và kỳ vọng phù hợp |
| `CEP-FOUNDATION` | Muốn học kiến thức piano hàn lâm nhưng không theo nghề | Học nền tảng có hệ thống cho người không chuyên |
| `CEP-REMOTE` | Ở xa trung tâm hoặc di chuyển nhiều | Không phụ thuộc địa điểm học |
| `CEP-STAGE-GOAL` | Muốn hoàn thành tác phẩm/chứng chỉ/biểu diễn | Hành trình mục tiêu rõ ràng và đánh giá tiến độ |
| `CEP-PARENT` | Phụ huynh tìm phương án học phù hợp cho con | Cần kết hợp lộ trình và liên lạc đúng người |
| `CEP-RETRY-AFTER-FAILED` | Đã từng học piano nhưng bỏ vì không thấy tiến bộ | Hướng dẫn cá nhân hóa, sửa lỗi tồn đọng |

Đây là **các giả thuyết phân loại để bắt đầu nghiên cứu**, tuyệt đối không ghi là “các CEP phổ biến nhất hiện nay” khi chưa có sample, cách gắn nhãn và kiểm định.

### 14.3. Các nguồn dữ liệu có thể bổ sung cho CEP

| Nguồn | Tín hiệu | Mức độ sử dụng nên có |
|---|---|---|
| Lead intake/sales call form | Vì sao tìm khóa, kỳ vọng, ngại điều gì | Thu thập công khai, tự nguyện, mục đích rõ |
| Check trình độ | Tự học trước hay đã có nền, khó khăn kỹ thuật | Phần chuyên môn đủ dùng cho R&D, không để mọi cá nhân marketing đọc |
| Student onboarding survey | Mục tiêu học, lịch rảnh, bài muốn đàn | Có consent và dùng ở cấp tổng hợp |
| Câu hỏi phổ biến trước mua | Giá, hình thức, giờ, đầu ra, gói | Chuẩn hóa chủ đề, không lộ tên |
| Clip/reply học viên | Vấn đề thực tế khi tập | Làm taxonomy/trend tổng hợp, không trích riêng nếu chưa được phép |
| Exit/renewal survey | Lý do gia hạn/không gia hạn | Không suy đoán lý do từ hành động không mua |
| Phản hồi GV/Senior | Khó khăn, Gallery gap, friction học | Duyệt insight trước khi chuyển tiếp |
| MKT campaign/content logs | Creative/CEP angle + spend + conversion | Chỉ khi gắn trackable IDs và quyền phù hợp |

### 14.4. CEP Intelligence Dashboard — các chỉ số mong muốn

| Chỉ số | Câu hỏi | Nguồn bổ sung |
|---|---|---|
| CEP mention prevalence | CEP nào được tự báo trong cuộc khảo sát? | Lead/onboarding survey có mẫu số rõ |
| CEP by acquisition source | Kênh nào thường mang đến nhu cầu gì? | CRM + attribution |
| CEP by package selection | Tình huống nào tương quan với 8W/12W/20W? | CEP + enrollment |
| CEP → Level Check conversion | Nội dung/nhu cầu nào dẫn đến Check? | CRM + Check |
| CEP → Purchase conversion | CEP nào tương quan chuyển đổi? | CRM + payment |
| CEP → Activation latency | Có CEP nào mua rồi chậm kích hoạt? | CEP + SD |
| CEP → First submission | Nhóm nào cần hỗ trợ onboarding? | CEP + clip event |
| CEP → Renewal / retention | Nhu cầu ban đầu nào đi với tiếp tục học? | CEP + longitudinal enrollment |
| CEP → Learning friction | Vướng mắc nào lặp với hoàn cảnh học? | Validated learning taxonomy |
| CEP creative test lift | Creative gắn CEP có tăng qualified leads? | A/B tests + ad platform analytics |
| Share of insight evidence | Có đủ data/coverage chưa? | Source + validation logs |

### 14.5. Quy trình biến insight thành marketing, không biến học viên thành “nguyên liệu bị khai thác”

```mermaid
flowchart LR
 A[Thu nguồn có quyền sử dụng] --> B[Chuẩn hóa chủ đề CEP và evidence]
 B --> C[Loại dữ liệu định danh/nhạy cảm]
 C --> D[Review định tính + phân tích định lượng]
 D --> E[Giả thuyết creative / nội dung]
 E --> F[Thử nghiệm có attribution]
 F --> G[So qualified lead + conversion + experience]
 G --> H[Cập nhật learning, không tự coi causal]
 H --> D
```

**Giới hạn cứng:** không dùng chuyện tang gia, bệnh nặng, mang thai, khủng hoảng cảm xúc hoặc thông tin riêng tư định danh của học viên để lập phân khúc nhắm quảng cáo cá nhân. Dữ liệu nhạy cảm chỉ dùng phục vụ đúng nhu cầu hỗ trợ/quality trong phạm vi quyền, hoặc nghiên cứu tổng hợp được xử lý phù hợp. Những case tâm sự Hybrid có thể giúp R&D nhận ra cần một quy trình nhân văn hơn, nhưng không tạo “targeting list nỗi đau” từ các cuộc trò chuyện cá nhân.

---

## 15. Student × Teaching × Business × Marketing: những phép nối tạo giá trị cao

### 15.1. Ví dụ 1 — Gia hạn giảm nhưng headline WU/giờ vẫn tăng

Hệ thống liên thông cho phép hỏi: WU/h tăng do AI hay do GV ưu tiên case dễ? SLA case khó, chất lượng giảng dạy, số lần trả bài, trải nghiệm HV và renewal cohort đang đi thế nào? Nếu chỉ nhìn WU/h, có thể tưởng team đang tốt hơn trong khi người học khó đang bị bỏ lại. Founder cần **đối chiếu theo case-mix, active learners và cohort**.

### 15.2. Ví dụ 2 — Học viên mua nhưng không kích hoạt

Hồ sơ khóa cho biết RD/SD; Sales cho biết order, GV cho biết TL handoff, CSKH cho biết reminder. Funnel giúp xác định ma sát ở bước nào: gửi tài liệu, thông tin kích hoạt, quyền truy cập, chất liệu onboarding, kỳ vọng cá nhân. Việc khắc phục sẽ khác nhau tùy nguyên nhân, không phải cứ tăng số tin nhắn thúc giục.

### 15.3. Ví dụ 3 — Nhu cầu tăng vào tối/khuya

Pancake clip timestamps + shift backlog + WU/giờ + số học viên active cho thấy giờ cao điểm thật. Có thể điều chỉnh lịch ca, đảm bảo Senior có mặt lúc case khó xuất hiện, hoặc cải thiện đề xuất thời gian gửi bài. **Số lần gửi clip không đồng nghĩa số case độc lập**; phải xử lý theo task grain.

### 15.4. Ví dụ 4 — Một bài trong giáo trình khiến nhiều học viên bị kẹt

Nếu R&D phát hiện lỗi lặp và tốc độ hoàn thành milestone chậm, có thể làm video Gallery mới, sắp xếp lại bài tập hỗ trợ, gắn chỉ dẫn sớm. Đo cả tỉ lệ tiến bộ có xác minh và mức tải GV sau thay đổi. Nếu marketing nói “học 1 được 10”, hệ thống nên có bằng chứng về giá trị thực chứ không chỉ copywriting.

### 15.5. Ví dụ 5 — Chi phí một người học giảm nhưng hài lòng cũng giảm

Manager/Funder có thể thấy lương/WU và CSAT cùng lúc: cắt ma sát tốt là hiệu quả; cắt bớt chăm sóc cần thiết là suy giảm chất lượng. Cần nhìn outcome và complaint lag.

### 15.6. Ví dụ 6 — AI nâng Junior gần Senior về wording

Màn hình capability chứng minh chất lượng text tăng sau AI, nhưng Senior vẫn cần khả năng chẩn đoán, xử lý case kéo dài, phê duyệt/refine phương thuốc và kiểm AI. Framework thăng cấp nên bổ sung đánh giá **decision quality** thay vì chỉ QAQC reply text, khi được founder phê duyệt. Không tự sửa rank/pay dựa trên hiệu quả Copilot.

---

## 16. Hệ thống phản hồi tổ chức — closed learning loop

```mermaid
flowchart TD
  TASK[Case thực tế có evidence] --> QA[QAQC và outcome]
  QA --> ISSUES[Danh sách điểm nghẽn có nguyên nhân]
  ISSUES --> PICK[QL/R&D ưu tiên: impact × frequency × effort]
  PICK --> CHANGE[Thay SOP / Gallery / AI prompt / CSKH / sản phẩm]
  CHANGE --> TEST[Test A/B hoặc pilot có control]
  TEST --> MONITOR[Đo QAQC, tiến bộ, backlog, renewals, cost]
  MONITOR --> REVIEW[Founder/QL review]
  REVIEW --> PICK
```

Tách ba vòng khác nhau:

1. **Vòng chất lượng hằng ngày:** GV → QAQC → feedback → sửa hành vi.
2. **Vòng thiết kế sản phẩm hằng tuần/tháng:** lỗi học viên → test Gallery/giáo trình/flow AI → outcome.
3. **Vòng chiến lược quý:** economics → cohort → staffing → gói học → CEP → marketing → đầu tư.

**Một vòng lặp tốt có quyền loại bỏ hoặc đơn giản hóa tính năng**, không phải chỉ thêm checkboxes và dashboard vô hạn.

---

## 17. KPI Catalog theo mức độ dữ liệu sẵn có

### 17.1. Quy ước readiness

| Nhãn | Điều kiện |
|---|---|
| `S0_SOURCE_PRESENT` | Có file/schema để kiểm kê, chưa chắc đã mapping và xác minh công thức/identity |
| `S1_MAPPABLE` | Có thể tính khi làm sạch/mapping và ký nghiệm thu |
| `S2_EVENT_INSTRUMENTATION` | Cần phát sinh event log/các hành động chưa được ghi có cấu trúc |
| `S3_EXTERNAL_INTEGRATION` | Cần nguồn Sales/Payments/Ads hoặc hệ thống khác chưa kèm |
| `S4_RESEARCH_OR_MODEL` | Cần đo outcome, survey, thử nghiệm hoặc model có sai số |

### 17.2. Bảng readiness cho các trục lớn

| Trục KPI | Nguồn hiện có | Độ sẵn sàng thực tế |
|---|---|---|
| Trạng thái khóa học, RD/SD/ED, hạn còn lại | Workbook 6 tabs | `S0 → S1` sau migration/parity |
| Gia hạn loại New/Renew | Workbook | `S0 → S1`; chưa chứng minh paid renewal |
| Bảo lưu nhiều kỳ, cộng quyền lợi | Workbook | `S0 → S1` sau kiểm ngoại lệ/quyền |
| Giờ trực, WU/giờ, lương | Google Sheets + chính sách + audit | `S0 → S1` cần workbook live và reconciliation |
| Tỷ lệ RC/QAQC | Audit FINAL, Snapshot, source report | `S0 → S1` sau chuẩn hóa grain và coverage |
| Thời gian xử lý từng case | Pancake + Copilot telemetry | `S2` (tùy API và events) |
| Backlog / hành vi xử lý sai thứ tự | Pancake queue snapshots & manager decisions | `S2`, cần chứng cứ để không false positive |
| Phân tích lỗi piano/tiến bộ | GV input + clip + Gallery, chưa có full taxonomy | `S2/S4` |
| Churn/renewal nguyên nhân | Workbook + survey + Sales | `S2/S3/S4` |
| Revenue, CAC, LTV, margin | Sales/payment/MKT spend/payroll | `S3` + finance rules |
| CEP funnel/conversion theo nguồn | Lead survey/CRM + MKT attribution + student | `S3/S4` |
| Forecast & causal impact của AI | Baseline, control, cost, outcomes | `S4` |

**Không được đánh dấu một chỉ số `READY` chỉ vì đã code query.** Phải có nguồn, định nghĩa, phép kiểm và freshness.

---
## 18. Metric Registry: KPI nào cũng cần định nghĩa chặt

**Một số KPI cần khóa ngay từ đầu để không sinh những chart tưởng đúng nhưng sai bản chất.** Những công thức dưới đây là **đề xuất semantic contract**; cần quản lý ký chuẩn trước khi xuất bản dashboard chính thức.

| Metric ID | Định nghĩa công thức / grain | Lưu ý chống sai lệch |
|---|---|---|
| `wu_per_confirmed_hour` | SUM(WU_approved theo shift) / SUM(confirmed_hours same shift scope) | Không đếm WU pending/rejected, không chia theo scheduled hours nếu đang đo công thực |
| `labor_cost_per_approved_wu` | Payroll labor cost attributable / Approved WU attributable | Chú thích hệ số rank/giờ, phân bổ chi phí đúng kỳ |
| `fully_loaded_cost_per_wu` | (Labor + AI + QAQC + proportional infra/support) / Approved WU | Cần rule phân bổ và cost owner, đừng gọi wage-only là fully loaded |
| `rc_valid_rate` | Tasks with final RC pass / Tasks with final RC decision | Report/case count không bằng task count |
| `qaqc_pass_rate` | QA approved / RC valid tasks with final QAQC decision | Không đưa RC-invalid/pending vào mẫu số |
| `all_report_pass_rate` | QA approved / all finalized declared tasks | Cho phép so toàn quá trình nhưng phải ghi tên rõ |
| `hard_case_backlog_rate` | Escalated eligible unresolved beyond approved SLA / Escalated eligible cohort | SLA chưa chốt thì hiển thị waiting aging, không dùng rate breach |
| `hard_case_escalation_resolution` | Handoffs resolved by owner within SLA / Handoffs due within window | Dedupe handoff; không tính nhờ chuyển cấp là đã giải quyết |
| `median_handle_time` | Median(case completion – accepted/claim start), chỉ với case có valid instrumentation | Tách time waiting external/student; cần p90 và phân loại task |
| `first_response_time` | First valid teacher response – student request occurred_at | Exclude bot auto replies nếu đo GV; timezones |
| `manual_actions_per_task` | Logged human UI actions directly needed to finalize task / eligible finalized task | Không đo click máy móc thành năng suất sư phạm |
| `copilot_adoption_rate` | Tasks with AI draft used / Tasks eligible for Copilot | `draft_generated` khác `draft_used` |
| `copilot_net_time_saved` | Adjusted baseline median handle time – AI group handle time – extra approval overhead | Cần controlled experiment hoặc matched cases |
| `active_entitlements` | Count(valid enrollment entitlement as of date) | Không đồng nghĩa unique students hoặc active learning |
| `active_learners_30d` | Distinct student IDs with verified learning activity within last 30 days | Không thay bằng messages read hoặc quyền còn hạn |
| `activation_rate` | Eligible confirmed enrollments activated in window / Eligible confirmed enrollments | Loại kỳ chưa đến ngày kích hoạt, ghi cohort |
| `renewal_conversion` | Eligible completed cycles with verified paid renewal / Eligible cycles due for renewal | Nguồn paid event; gói khác/cohort khác cần phân tầng |
| `expiry_notification_coverage` | Expiring cases with verified reminder sent in policy window / Expiring eligible cases | Scheduled ≠ sent, outlier policy ngoại lệ |
| `student_progress_rate` | Verified milestones achieved / Eligible milestones scheduled in cohort | Cần giáo trình, completion definitions và media verification |
| `repeat_mistake_rate` | Recurrent verified same-error incidents / Eligible observed mistake incidents | Nếu clip thiếu thì coverage thấp, không suy absence=corrected |
| `cohort_retention` | Learners from entry cohort still valid/engaged/renewed at defined checkpoint / Eligible cohort | Phải chọn “giữ lại” theo thương mại hay hành vi học |
| `revenue_net_collected` | Paid transactions – refunds/chargebacks in period | Không suy từ số hồ sơ học |
| `cac_paid_customer` | Attributed marketing + agreed sales costs / New paying customers in same attribution basis | Thiếu ads/source thì `NOT_AVAILABLE` |
| `realized_customer_ltv` | SUM verified contribution over observed lifespan / distinct customers of cohort | Mới quan sát một phần vòng đời là LTV chưa trưởng thành |
| `cep_to_purchase_conversion` | Leads with CEP and verified purchase / Eligible leads with collected CEP | Thu thập CEP lệch mẫu; attribution multi-touch nếu có |

`MetricDefinition` phải có version, owner, denominator unit, `as_of`, nguồn gốc, aggregation grain, time filter, exclusions, quality/coverage và privacy. Không cho mỗi widget tự viết SQL khác nhau với tên KPI giống nhau. Các chỉ số chưa đủ nguồn phải hiển thị `NOT_AVAILABLE`, không 0.

---

## 19. Founder Dashboard — bố cục ra quyết định (mô tả sản phẩm)

### 19.1. Executive Pulse / màn hình đầu tiên

**Hàng 1: Sức khỏe tổng thể** (mỗi ô có data freshness và trend): verified active entitlements; active learners 30d; pipeline enrollment/renewal; service backlog; QAQC rate; cost-to-serve; critical customer-rights exceptions. Revenue/margin chỉ hiện khi data source ready.

**Hàng 2: Funnel cross-functional:** lead → paid → material sent → activated → first clip → milestone → renewed. Tất cả step có label population/cohort; 1 contact ≠ 1 order ≠ 1 enrollment.

**Hàng 3: Service heatmap:** số case vào theo giờ/ngày so với GV trực theo giờ; QAQC throughput; case khó chưa giải quyết; với p90 wait time.

**Hàng 4: Insight of the Week (reviewed):** 3 biến động có dấu hiệu nguyên nhân và bằng chứng; 3 quyết định cần founder; 3 experiments đang chạy. AI có thể đề xuất nhưng phải ghi `HYPOTHESIS` và người duyệt.

**Hàng 5: Data Health:** nguồn Pancake/Sheets/Student Profile/Sales/Payments/MKT cuối đồng bộ; unresolved matching; snapshot expired; tỷ lệ dữ liệu thiếu; trạng thái nghiệp vụ chưa khóa.

### 19.2. Drill-down có kiểm soát

Founder bấm “QAQC giảm 4 điểm %” → thấy phân rã theo task, rank, giờ, nguồn RC; nếu có quyền mới xem case evidence cụ thể. Bấm “renewal giảm” → thấy cohort, gói, activation, engagement, CSKH reminder coverage, kênh Sales; không tự kết luận nguyên nhân. Bấm “cost/WU tăng” → thấy case mix, giờ, rank, AI cost, yếu tố policy, lượng case ít.

### 19.3. Nguyên tắc cảnh báo thông minh

- Ưu tiên change-point có context/số mẫu và kết quả đáng tin, không spam khi số mẫu ít.
- Không cảnh báo `-50%` nếu kỳ trước có 2 cases, kỳ này có 1 case mà không ghi n.
- Không dùng “top GV kém nhất” từ text scoring không điều chỉnh độ khó.
- Mỗi alert phải có `impact`, `evidence`, `confidence`, `owner`, `next_action`, `due`, `last_reviewed`.

---

## 20. AI Analytics: từ trợ lý tra cứu đến phân tích có căn cứ

### 20.1. Các câu hỏi founder có thể đặt bằng ngôn ngữ tự nhiên (tương lai)

- “Trong 30 ngày gần nhất, nhóm học viên đã kích hoạt nhưng chưa trả clip đầu tiên chiếm bao nhiêu? Phân theo gói, có CSKH follow-up chưa?”
- “Sau khi triển khai AI Copilot, median thời gian xử lý SB thông thường có giảm không, chất lượng QAQC có thay đổi không, chi phí toàn phần/WU ra sao?”
- “Trong Grade 1, lỗi nào tốn nhiều phiên nhất? Có Gallery tương ứng chưa, có bằng chứng tiến triển sau khi gửi không?”
- “Đêm thứ Bảy những giờ nào có backlog cao và GV thiếu? Giả sử thêm một Senior 4 giờ, sensitivity cost là bao nhiêu?”
- “Top 5 CEP trong khảo sát *đủ đồng ý sử dụng dữ liệu* là gì? Bao nhiêu lead và conversion theo từng CEP? Có sample bias rõ không?”
- “Bao nhiêu học viên đã được thêm ngày bảo lưu/đền bù do ngoại lệ, người phê duyệt và ảnh hưởng tới số ngày phục vụ còn lại?”

### 20.2. Contract cho AI trả lời dữ liệu

Mỗi câu trả lời phải có: metric IDs, kỳ, nguồn, `as_of`, sample size, coverage, phân biệt quan sát/suy luận, những đoạn không có dữ liệu. Có tính năng **drill-through** đến aggregate trace hoặc evidence trong phạm vi phân quyền. Không cho AI tự động sửa dữ liệu nguồn, cập nhật lương, nhắc học viên hoặc công khai insight chỉ vì một câu hỏi phân tích.

### 20.3. Phân tích dự báo & anomaly detection

- **Volume forecast:** đầu vào học viên active, lịch sử submission, thứ trong tuần/giờ, biến động promo; không dựa vào một tháng duy nhất.
- **Capacity forecast:** case mix × median handle time theo rank và AI adoption × availability; có biên độ tin cậy.
- **Risk of non-activation:** chỉ là signal hỗ trợ CSKH; có fairness/privacy review, không tự phạt/đánh dấu khách hàng tiêu cực.
- **Renewal forecast:** dùng subscription lifecycle, tương tác và product signals đã cho phép, nêu rõ model accuracy theo cohort.
- **Data anomalies:** ED đột biến, WU/h bất thường, cùng CODE ở nhiều package, duplicate events, số ngày pause âm, sai người trong report.

Thứ tự đúng: data completeness → canonical metrics → descriptive analytics → diagnostic → predictive → prescriptive; **không triển khai AI prediction trước khi xác nhận định nghĩa fact**.

---

## 21. Năng lực R&D và experimentation platform

### 21.1. Research Questions backlog gợi ý

- Những lỗi nào gây khựng học kéo dài và nếu có video Gallery mới sẽ giảm bao nhiêu lượt cần sửa?
- Khi giáo viên có AI auto-context, khả năng tiếp nối chỉ định cũ có cải thiện không?
- Học viên được trả lời trong ngày gửi clip có học đều hơn không (cần kiểm soát self-selection)?
- Case tâm sự kết hợp sửa bài có tỷ lệ bị bỏ lại cao hơn không? Copilot có giúp tăng tỉ lệ hoàn tất mà không làm mất tự nhiên?
- Có nhóm học viên chỉ cần cách nhắc mềm hơn, ít gây áp lực hơn trong giai đoạn ốm/bận/đi công tác không?
- Khoảng cách giữa lần đăng ký và lần kích hoạt ảnh hưởng thế nào đến duy trì/gia hạn?
- Gói 8W/12W/20W có các hành trình tiến bộ khác nhau do thời lượng hay do người chọn gói vốn khác nhau?

### 21.2. Experiment Register cần có

```yaml
experiment_id: EXP-GALLERY-001
hypothesis: Gallery_video_bo_sung_giup_giam_so_phien_sua_loi_co_tay
status: PROPOSED
owner: Head_of_Teaching_RnD
population: Student_mistake_incidents_eligible
assignment: controlled_or_matched
primary_metric: time_to_verified_improvement
secondary_metrics:
  - correction_sessions_per_incident
  - student_perceived_clarity
  - qa_qc_pass_rate
risk_and_approvals:
  - human_clinical_or_emotional_sensitivity_review_not_applicable_here
  - learner_privacy_review
result: NOT_YET_RUN
```

Trong thí nghiệm thật cần pre-register: điều kiện vào mẫu, randomization/matching, primary metric, dừng sớm, kiểm tra chất lượng và hướng triển khai/rollback. Không trộn case tự nhiên với case được nhân sự chủ động chọn vì dễ học để rồi gán kết quả cho Gallery/AI.

### 21.3. Product Research Dashboard

`validated_insights`, `proposed_gallery_assets`, `gallery_gap_age`, `mistake_frequency`, `repeat_mistake_rate`, `median_improvement_sessions`, `experiment_pipeline`, `verified_effect_sizes`, `qualitative_student_needs`, `curriculum_regression_flags`. Chỉ số R&D cần cả *frequency* lẫn *severity* để không bỏ qua lỗi ít gặp nhưng gây ảnh hưởng lớn.

---

## 22. Roadmap triển khai theo giá trị, không theo số lượng tính năng

| Giai đoạn | Mục tiêu | Những gì phát hành | Điều kiện sang bước |
|---|---|---|---|
| **0. Domain Foundation** | Một ngôn ngữ chung, tránh phá dữ liệu | Identity contract, domain glossary, source registry, schema, event envelope, privacy model | Các ID/ownership và conflict P0 được xử lý đủ cho module 1 |
| **1. Copilot MVP** | Chứng minh “4 giảm” cho GV | Read-only context, nhập lỗi hiện tại, reply draft, case khó routing, guardrails persona | Pilot có baseline, được GV/QL xác nhận thực sự giảm ma sát mà không giảm QAQC |
| **2. Pre-send QAQC + Telemetry** | Giảm lỗi trước khi xảy ra | Cảnh báo chọn lọc, edit/draft logs, hành vi queue với evidence | Tỷ lệ false alarms chấp nhận được; quyền giám sát minh bạch |
| **3. QAQC & WU Ledger** | Giảm audit/report thủ công | Evidence ingestion, classification, manager review, Snapshot/WU shadow | Parity với Snapshot FINAL đã khóa, report provenance đầy đủ |
| **4. Student Lifecycle** | Khai thác hồ sơ học viên đúng cách | Import 6 sheets, identity matching, enrollment cycles, pause episodes, ED/rds parity, quyền hạn | Ký nghiệm thu đối soát cohort và các ngoại lệ quyền lợi |
| **5. Shift Manager** | Thay UX Sheets đăng ký ca, giữ logic | Booking/confirmation, workload/staffing, API cho QAQC/Payroll | Parallel run giờ/ca/hệ số, sign-off |
| **6. Payroll Engine** | Tính lương minh bạch, chuẩn | Rate lookup, rank/time coefficients, payroll reconciliation | Đối soát nhiều kỳ không có sai lệch không giải thích, được kế toán/QL duyệt |
| **7. Manager/Founder Cockpits** | Điều hành theo quyết định có dữ liệu | Verified metrics tier 1/2; source freshness; alert/review | Metric registry, data owner, permission, coverage |
| **8. Sales/MKT/R&D Intelligence** | Kết nối tăng trưởng và học tập | Orders/payments/lead sources, CEP survey, experiments, unit economics | Có data contracts, consent, attribution và mẫu số đáng tin |

Đây là **thứ tự năng lực logic**, có thể song song nghiên cứu schema, privacy và dashboard prototypes; không phải mốc thời gian cam kết. Cấm “bật all features” bằng synthetic data nhìn như thật.

### 22.1. Bước triển khai rất nên làm sớm dù chưa code Student Lifecycle

Tạo **read-only Student Profile Adapter** để Copilot/QL có thể truy vấn “quyền học còn hạn không, có đang bảo lưu không, kết thúc khi nào?” qua các mốc đã xác minh, có cache freshness và nguồn cụ thể. Điều này tạo giá trị ngay mà chưa cần cho phép phần mềm sửa ED hay bảo lưu. Phân quyền không cho GV xem thông tin tài chính/ghi chú riêng ngoài công việc.

---

## 23. Các gates nghiệm thu và kinh tế thí điểm

### 23.1. Gate chất lượng Copilot

Pilot đề xuất so sánh cùng nhóm case/rank/cấu trúc độ khó trước/sau AI, đo median/p90 handle time, clicks, revision, chất lượng QAQC và backlog case khó. Các mốc như **giảm 30% thời gian, giảm 40% thao tác, giảm 30% viết lại, giảm 50% tồn đọng case khó** có thể là **mục tiêu khởi tạo để thử nghiệm**, không phải cam kết hiện tại hoặc chính sách đã được ban hành. Tỷ lệ QAQC phải có same denominator và xem mix thường/khó/Hybrid.

### 23.2. Gate cho Dashboard

- `metric owner` và công thức có mẫu số đã duyệt.
- Nguồn được cấp phép và có freshness; data quality pass.
- Role-based view, PII handled, audit logs.
- Có tooltip/chi tiết giải thích số và “không đủ dữ liệu”.
- Sai số/coverage công bố cho các estimate. Không ép tổng các giao dịch chưa reconcile để tạo một số revenue đẹp.

### 23.3. Gate cho Student Lifecycle

Không coi file 6 sheet là migration hoàn tất chỉ vì upload thành công. Phải tách mã cấp sẵn vs đăng ký thật, cross-package codes, renewals, các đợt bảo lưu, ngoại lệ cấp quyền, bảo toàn ghi chú, xác minh ED/rds và quyền phê duyệt. Bất kỳ tính năng tự nhắc/điều chỉnh quyền lợi nào phải vượt gate riêng.

### 23.4. Gate lương

Tính lương không phải nơi để AI “ước lượng”. Cùng input đã khóa, hệ thống mới phải cho cùng kết quả với chính sách tại kỳ áp dụng; trường hợp source Sheets lỗi phải phân định bằng chính sách, không lấy workbook cached result làm luật. Tính thưởng, ca gãy, xuyên tuần/tháng, 0 WU khác null, loading, hệ số rank/giờ phải có regression cases. Chưa parity thì chỉ read-only/shadow.

---

## 24. Những điều founder chủ động KHÔNG muốn xây

1. Một AI bắt GV điền thêm nhiều form, checkbox hoặc copy/paste lịch sử giữa 5 tab.
2. Một dashboard đầy đồ thị nhưng mỗi biểu đồ dùng định nghĩa `active student` khác nhau.
3. Một tool tự tạo WU từ số tin nhắn, sticker, hình ảnh hoặc report không hợp lệ.
4. Một tool tính lương dựa trên 0 giả để làm mất quyền lợi GV khi dữ liệu chưa nghiệm thu.
5. Một công cụ giám sát dày đặc khiến GV chọn case dễ, né case khó hoặc phải biểu diễn “đã scroll” cho đủ điểm.
6. Một trợ lý viết “hay” nhưng không xác minh bệnh, không xử lý nhu cầu tâm sự của học viên một cách phù hợp.
7. Một hệ thống marketing khai thác chuyện nhạy cảm cá nhân thành quảng cáo, làm mất niềm tin người học.
8. Một phần mềm đăng ký ca đẹp hơn nhưng phá quy tắc 5 bucket, giờ gãy, thưởng và kỳ lương.
9. Bốn ứng dụng riêng biệt mỗi nơi tự lưu một ID khác nhau cho cùng GV/HV.
10. Một AI coding agent có thể tự quyết định thay đổi văn kiện và lặng lẽ triển khai lên production.
11. Các chỉ số “LTV”, “CAC”, “ROI”, “churn prediction” được phát minh khi thiếu nguồn tài chính/đối chứng.
12. Vô số feature AI mà không đo được một trong bốn lợi ích cốt lõi.

---

## 25. Vision Governance & Operating Cadence

| Nhịp | Ai tham gia | Việc làm với dashboard và quyết định |
|---|---|---|
| Trong ca | GV, Senior, QL trực | Xử lý task, ưu tiên, handoff case khó, bảo toàn quyền lợi học viên |
| Hằng ngày | QL, QAQC | Kết luận report, Snapshot, WU, backlog, case đáng kiểm; dữ liệu ngày được khóa |
| Hằng tuần | QL, Trainer, founder khi cần | Review staffing, QACQ drift, case khó, Gallery gaps, hiệu quả Copilot |
| Hằng tháng | Founder, QL, kế toán, Sales/CSKH | Cohort lifecycle, lương, chi phí phục vụ, gia hạn, chất lượng và ưu tiên nghiên cứu |
| Hằng quý | Founder, MKT, R&D, Sales, QL | CEP, unit economics, thay đổi sản phẩm/gói, R&D experiments, chính sách nhân sự nếu đủ bằng chứng |

**Founder dashboard không nên là nơi founder phải tự xử lý từng case.** Manager dashboard phải giảm thời gian founder micromanage. Founder chỉ nhận các chỉ số/ngoại lệ chiến lược và có quyền drill-down có kiểm soát khi thực sự cần.

### 25.1. Người chịu trách nhiệm chất lượng dữ liệu

- Pancake messages/author: nguồn kết nối + manager xác minh.
- Student entitlement/leave: người nhập có quyền + manager duyệt ngoại lệ.
- QAQC/WU: người nghiệm thu được phân quyền.
- Shift hours: host/QL và người xác nhận giờ.
- Payroll: kế toán/QL theo chính sách đã chốt.
- Sales transactions: Sales/Billing/Finance data owner.
- Marketing spend/CEP: MKT data owner và privacy reviewer.
- Learning outcome: GV/Senior/QA chuyên môn, không chỉ model NLP.

Một metric không có data owner thì không được dùng làm căn cứ thưởng/phạt hay thay đổi giá gói.

---

## 26. “Bộ câu hỏi không còn chỉ biết mơ” — danh sách đích của founder

| Câu hỏi quyết định | Nếu có đáp án thì founder làm được gì? | Nguồn cần |
|---|---|---|
| Tỷ lệ học viên thật sự trả bài trong 7/30 ngày? | Nhìn sức sống chương trình, phân biệt active quyền học và active hành vi | Student profile + clip events |
| Mất bao lâu từ thanh toán đến phản hồi sửa đầu tiên? | Tối ưu onboarding và first value | Payment + TL handoff + first reply |
| Học viên nào sắp hết hạn mà CSKH chưa nhắc đủ? | Giảm bỏ sót quyền lợi và cơ hội gia hạn | ED + reminder sent log |
| Bao nhiêu trường hợp bảo lưu qua nhiều kỳ, vì sao? | Thiết kế chính sách linh hoạt, không lạm dụng | Pause episodes + reviewed reason taxonomy |
| Số bài sửa đạt/người/giờ đang tăng, còn case khó thì sao? | Ngăn tối ưu năng suất làm hại chất lượng | WU + escalation + task mix |
| 5 lỗi kỹ thuật kéo dài tốn nhiều effort nhất? | Ưu tiên sản xuất Gallery / cải tiến giáo trình | Mistake taxonomy + verified progress |
| Senior có thực sự giải case Junior không giải được? | Thiết kế rank, mentoring và thưởng theo giá trị | Escalation + diagnosis review + outcomes |
| Giai đoạn nào của NLCB Grade 1 có nguy cơ bỏ học cao nhất? | Cải tiến lộ trình hỗ trợ | Curriculum events + engagement + non-renewal |
| Gói 8W/12W/20W có chi phí phục vụ và gia hạn khác nhau thế nào? | Quyết định chiến lược gói | Entitlement + cost + paid renewal |
| Khi AI tăng throughput x2, có cần giảm số giờ trực hay mở thêm capacity? | Chủ động staffing và unit economics | Arrival demand + hours + WU + costs |
| Những CEP nào dẫn tới học viên phù hợp và có hành trình tốt? | Tối ưu định vị/creative thay vì chỉ tối ưu leads | Survey CEP + CRM + payment + lifecycle |
| Creative nào thu hút nhưng khiến kỳ vọng sai lệch? | Giữ uy tín thương hiệu và giảm hoàn/hủy | Ad/campaign + complaint/feedback + purchase |
| Chi phí phục vụ hàng tháng tăng vì lượng học viên, rank, case khó hay công nghệ? | Biết đòn bẩy tối ưu đúng | Cohort + WU/Payroll + AI bills |
| Hàng đợi có đủ GV đúng thời điểm chưa? | Giảm trễ và công bằng phân ca | Queue timestamps + shift schedule |
| Tình trạng chất lượng học viên thay đổi như thế nào sau thay đổi Gallery? | R&D có bằng chứng | Experiment register + progress verification |
| Doanh nghiệp mất bao nhiêu công quản lý vì audit thủ công? | Xác định ROI QAQC Engine | Manager time log + audit volume |
| Một quyền lợi học viên bị sửa sai do người nào, sửa khi nào, vì sao? | Tăng minh bạch, giảm tranh chấp | Entitlement adjustment audit |
| Cơ chế thưởng có đang vô tình làm GV né râu ria/tâm sự/case khó? | Cải thiện fairness WU và chất lượng dịch vụ | Task mix + queue + pay + QAQC |
| Bao nhiêu case sắp thành khiếu nại vì bế tắc liên phòng ban? | Can thiệp sớm bằng workflow/handoff | Case state + cross-team requests + complaints |
| Mức độ phụ thuộc founder vào phê duyệt cá biệt còn bao nhiêu? | Thiết kế ủy quyền/rule maturity | Decision logs + case exception rates |

**Ý nghĩa:** Đây là câu hỏi lãnh đạo, không phải yêu cầu dashboard phải trả lời được ngay. Tính thành công của hệ thống thể hiện ở chỗ mỗi quý có thêm những câu hỏi chiến lược được trả lời bằng evidence đủ tin cậy, đúng quyền và có hành động đi kèm.

---

## 27. Định hướng cuối cùng dành cho AI coding environment

> Xây theo tinh thần **“One operating system, many modules, one trustworthy source of truth for each fact”**. Không ép xây hết cùng lúc. Bắt đầu bằng Copilot để giải phóng năng lực GV; dùng QAQC/WU/Shift làm hệ đo chất lượng và chi phí; tích hợp Student Lifecycle để hiểu sản phẩm từ đầu đến cuối; nối Sales/CSKH/Finance/Marketing khi nguồn đủ; từ đó dựng Management Cockpit và Founder Cockpit. Tầm nhìn là một tổ chức học hỏi từ chính trải nghiệm học viên, phát triển đúng hướng, mở rộng được và vẫn giữ được sự tận tâm của Thầy Minh Piano.

**Thứ tự đọc trong coding agent:**

1. `THAY_MINH_PIANO_VISION_UNIFIED_OPERATING_SYSTEM_V1_0.md` — *vì sao và đích đến*.
2. `THAY_MINH_PIANO_DOMAIN_ONTOLOGY_AND_OPERATIONS_ARCHITECTURE_V1_0.md` — *ngôn ngữ chung, dữ liệu, luật và ranh giới*.
3. `BOI_CANH_TONG_THE_HE_THONG_SUA_BAI_ONLINE_THAY_MINH_PIANO_V1_0.md` — *lịch sử, tài nguyên, triết lý quản trị*.
4. **Official PDFs/XLSX** — *quy tắc có hiệu lực và implementation nguồn*, phân biệt state/source version.
5. `AI_COPILOT_PANCAKE_THAY_MINH_MASTER_SPEC_V1_0.md` — *hành vi sản phẩm và kỹ thuật riêng của Copilot*.
6. Module specs tiếp theo: `QAQC`, `STUDENT_LIFECYCLE`, `SHIFT`, `PAYROLL`, `ANALYTICS`, mỗi module có acceptance tests.

**Một thiết kế mới chỉ được chấp nhận khi**: (a) góp phần vào bốn giảm; (b) không làm yếu QAQC, quyền lợi và hiệu quả chi phí; (c) có data owner, source và quyền thích hợp; (d) không phá contracts của module khác; (e) cho phép audit và đảo ngược thay đổi sai; (f) có cách đo outcome thật.

---

**KẾT THÚC TÀI LIỆU VISION v1.0.** Đây là đích đến được thiết kế cho phép phát triển dần; không tự áp dụng các ý tưởng ở đây như quyết định pháp lý, SOP hay chính sách lương đang có hiệu lực.
