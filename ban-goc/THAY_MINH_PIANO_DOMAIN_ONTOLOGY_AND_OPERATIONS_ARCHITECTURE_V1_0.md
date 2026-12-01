# THẦY MINH PIANO — DOMAIN ONTOLOGY & OPERATIONS ARCHITECTURE

**Bộ từ điển nghiệp vụ, bản đồ vận hành, mô hình dữ liệu và hợp đồng liên thông cho hệ điều hành Piano Online**  
**Phiên bản:** 1.0 — 17/11/2026  
**Tư cách:** Bản kiến trúc đề xuất để bàn giao coding agents; KHÔNG thay thế văn kiện đã ban hành  
**Đơn vị:** Kim Lân Music — Mảng Piano Online / Thầy Minh Piano  
**Tài liệu chị em:** `THAY_MINH_PIANO_VISION_UNIFIED_OPERATING_SYSTEM_V1_0.md`; `AI_COPILOT_PANCAKE_THAY_MINH_MASTER_SPEC_V1_0.md`; `BOI_CANH_TONG_THE_HE_THONG_SUA_BAI_ONLINE_THAY_MINH_PIANO_V1_0.md`

> **CORE CONTRACT:** Mọi module được phép phát triển độc lập về chức năng nhưng KHÔNG được tự định nghĩa lại các thực thể cốt lõi, trạng thái, đơn vị tính, quyền quyết định hoặc nguồn sự thật. Văn bản này là lớp *dịch thuật giữa văn kiện nghiệp vụ và phần mềm*, không phải một bộ luật mới. Mọi điểm xung đột hoặc thiếu căn cứ phải để `PENDING_DECISION`, lưu nguồn và chuyển người có thẩm quyền.

---

## 00. Cách đọc, tính xác thực và quy tắc dùng nguồn

### 00.1. Bốn mức hiệu lực bắt buộc

| Nhãn | Định nghĩa | Coding agent được làm gì? |
|---|---|---|
| `OFFICIAL` | Điều khoản có trong văn kiện chính thức, còn hiệu lực tại thời điểm xét | Mã hóa đúng trong **phạm vi** điều khoản, có tham chiếu văn kiện, phiên bản, ngày hiệu lực |
| `APPROVED_OPERATIONAL` | Quyết định ngoại lệ/hiệu chuẩn đã được quản lý chốt, có phạm vi và thời điểm | Áp dụng đúng trường hợp, không nhân rộng làm luật mới |
| `DESIGN_PROPOSAL` | Cấu trúc software, API, dashboard, cách tự động hóa đang được đề xuất | Có thể prototype/feature-flag; không tự ghi WU, quyền lợi, lương thực tế |
| `UNVERIFIED_OR_PENDING` | Dữ liệu chưa xác minh, quy tắc tranh chấp hoặc giới hạn kết nối | Giữ trạng thái chờ; không phán định và không biến null thành 0 |

### 00.2. Thứ bậc nguồn khi có xung đột

1. Quyết định quản lý có thẩm quyền **được chứng minh** và thời điểm hiệu lực.
2. Văn kiện chính thức **chuyên biệt** cho lĩnh vực liên quan, phiên bản và thời điểm có hiệu lực. Ví dụ RC-2026 V1.1 chi phối chứng cứ report; chính sách lương chi phối đơn giá.
3. SOP nghiệp vụ và Framework đúng phạm vi.
4. Đặc tả kỹ thuật Audit, sổ tay hiệu chuẩn, tài liệu bối cảnh/hướng dẫn cho coding agent.
5. Thiết kế hoặc đề xuất mới; không tự nâng cấp lên chính sách.

Mới hơn không mặc định thay thế toàn bộ cũ hơn; chỉ thay điều khoản được sửa trong đúng phạm vi. Không hồi tố. Nếu không thể xác định hiệu lực hoặc nội dung xung đột, lập `rule_conflict` và yêu cầu quyết định.

### 00.3. Registry các văn kiện gốc đang được cung cấp

| Mã tài liệu | Nguồn cần lưu nguyên bản | Phạm vi/ghi chú |
|---|---|---|
| `SRC-INTRO` | `giới thiệu - sop team sb.pdf` (8 trang) | Mô hình bộ phận, vai trò Sales/CSKH/Vận đơn/MKT, công cụ, từ điển tâm sự/râu ria/hybrid/chemistry, sơ đồ liên phòng ban |
| `SRC-SOP-GENERAL` | `sop tổng quan - team sb.pdf` (14 trang) | 7 nhóm tác vụ, mức ưu tiên, quy trình 5 bước đầu-ca/cuối-ca, các công cụ/thao tác thực tế |
| `SRC-FW` | `FRAMEWORK CHẤM ĐẠT.pdf` | T1–T8 và ma trận bắt buộc Junior/Senior/Check/Tâm sự–Giải đáp |
| `SRC-SB-CK` | `QUY TRÌNH SỬA BÀI VÀ QUY TRÌNH CHECK TRÌNH ĐỘ.pdf` | Chu trình sửa bài 7 bước và SOP Check, lưu ý bản Check có nhãn dự thảo |
| `SRC-WAGE` | `CHÍNH SÁCH LƯƠNG GV SỬA BÀI 2026 (3).pdf` | WU, ngưỡng đơn giá, giờ, cấp bậc; áp dụng từ 01/11/2026 |
| `SRC-CASE` | `Quy_cach_phan_loai_case_V1_0_03-11-2026.pdf` | Quy cách 7 tác vụ, Hybrid, loại trừ, chống trùng, case khó, Batch |
| `SRC-RC` | `QUY_DINH_CHUP_REPORT_PANCAKE_PHU_LUC_QAQC_V1_1_03-11-2026.pdf` | RC-01/02/03 và 4 trạng thái report, hiệu lực theo thông báo quản lý |
| `SRC-AUDIT-MASTER` | `ĐẶC TẢ KỸ THUẬT - QUY TRÌNH AUDIT QAQC CHO GPT.pdf` | Master technical spec Audit, bản đề xuất phải theo phê duyệt |
| `SRC-AUDIT-SOP` | `SOP_AUDIT_QAQC_CHUNG_V1_0_03-11-2026.pdf` | Các bước Audit Daily và Snapshot |
| `SRC-AUDIT-HUMAN` | `SO_TAY_AUDIT_DAILY_HUMAN_GUIDE_V1_0_03-11-2026.pdf` | Hướng dẫn ngắn cho quản lý, không được tạo luật mới |
| `SRC-CASE-WORKBOOK` | `HỒ SƠ HỌC VIÊN PIANO ONLINE 2026.xlsx` | CSDL vận hành khóa học dạng Sheets/Excel; phân tích schema ở chương 10–11 |
| `SRC-SHIFT-WORKBOOK` | Sheet đăng ký ca + Nhật ký WU/phiếu lương Google Sheets bản live | **Chưa có snapshot live mới nhất trong lần bàn giao này**; cần đính kèm chính workbook khi code Shift/Payroll |
| `SRC-SNAPSHOT` | `TEMPLATE_SNAPSHOT_AUDIT_WU_V1_0.xlsx`, các file AUDIT FINAL | Bằng chứng QAQC/benchmark nghiệm thu từng ngày |
| `SRC-COPILOT-SPEC` | `AI_COPILOT_PANCAKE_THAY_MINH_MASTER_SPEC_V1_0.md` | Đặc tả chức năng AI Copilot, persona, Gold Reference, Behavior QAQC |
| `SRC-CONTEXT` | `BOI_CANH_TONG_THE_HE_THONG_SUA_BAI_ONLINE_THAY_MINH_PIANO_V1_0.md` | Lịch sử phát triển và luận điểm quản trị; không thay chính sách |

**Ghi chú về nguồn:** File `giới thiệu - sop team sb.pdf` có các mục “Mô hình dạy học / Persona / Điểm mạnh sản phẩm” chỉ dưới dạng tiêu đề trên trang 2, chưa có nội dung triển khai ở chính PDF đó. Không giả định nội dung chi tiết đã được văn kiện này cung cấp. Tài liệu Gold Reference hiện do founder tự tuyển chọn, **không tự sinh ví dụ rồi gắn nhãn Gold**.

### 00.4. Cấu trúc `SourceReference`

```yaml
source_id: SRC-RC
version: '1.1'
issue_date: '2026-11-03'
effective_from: PENDING_OFFICIAL_NOTICE
scope: REPORT_EVIDENCE
file_name: QUY_DINH_CHUP_REPORT_PANCAKE_PHU_LUC_QAQC_V1_1_03-11-2026.pdf
source_page: 2
source_clause: RC-02
precedence_scope: evidence_acceptance
verified_by: manager
```

---

## 01. Bức tranh hệ thống và nguyên tắc bất biến

### 01.1. Mô hình dịch vụ

- Học viên học Piano Online 1-1 không đồng bộ thời gian: học video/giáo trình, tập và gửi clip trên kênh nhắn tin; GV xem, chẩn đoán và hướng dẫn cá nhân hóa.
- Học viên có thể học khi rảnh; phản hồi phải vừa có chất lượng sư phạm vừa giữ giọng Thầy Minh Piano. Người trả lời thực tế là thành viên đội ngũ được ủy quyền, không được để chatbot tự ý cam kết/đóng vai vượt thẩm quyền.
- Sales tạo và gia hạn đơn hàng; GV thực hiện bàn giao tài liệu/check/sửa bài và nghiệp vụ hỗ trợ; CSKH nhắc học viên, nhắc hết hạn/bảo lưu/kích hoạt; vận đơn gửi sách; Marketing thu nhận insight tổng hợp; quản lý chịu trách nhiệm QA/QC, training, phân ca và năng lực phục vụ.
- Học viên và prospective leads tồn tại ở những giai đoạn khác nhau: người gửi clip Check chưa nhất thiết là người đã mua khóa học.

### 01.2. Mười lăm bất biến xuyên module

1. `student/person` **khác** `course_enrollment`, `conversation`, `case`, `task`, `report`, `WU`.
2. `case` có thể chứa nhiều tác vụ; mỗi tác vụ có thể trải nhiều bong bóng chat và hình chứng cứ.
3. `report` là bằng chứng, **không phải** đơn vị đếm công việc; số ảnh/tin/clip không tạo WU mới.
4. Sửa một lượt có nhiều clip cùng yêu cầu vẫn chỉ 01 SB khi đủ điều kiện; Hybrid chỉ cộng khi mỗi tác vụ độc lập và không bị loại trừ.
5. WU chỉ là **đơn vị khối lượng được nghiệm thu**, không phải tiền cố định; lương trả dựa trên WU/giờ của từng ca và hệ số chính sách.
6. Không dùng lời GV cũ hoặc report của người khác để tạo thành tích cho GV hiện tại.
7. Chứng cứ không đủ ≠ sư phạm kém. RC-invalid và QAQC-fail là hai kết luận khác nhau.
8. AI chưa xem video không được kết luận chẩn đoán chuyên môn đúng/sai; AI hỗ trợ, GV/QL chịu trách nhiệm xác minh.
9. `0 WU` (đã xác nhận không có) **khác** `null/unentered WU` (chưa nhập/chưa nghiệm thu).
10. `loading...` là nhãn hiển thị chuẩn cho trạng thái chưa đủ điều kiện tính trong hệ thống lương/Sheet; không ép thành 0.
11. Chỉ cập nhật quyền lợi học viên (ngày bảo lưu, thời hạn, gia hạn, cấp quyền khóa học) bằng tác vụ có xác nhận, audit trail và quyền phù hợp.
12. Tên người/học viên, Facebook handle, Email, Pancake ID, COURSE CODE không tự động đồng nghĩa; phải có quy trình định danh/đối soát.
13. Một học viên có thể nhiều lần đăng ký/gia hạn, học nhiều khóa hoặc một người đại diện có nhiều học viên trẻ em; phải hỗ trợ N:1/N:N phù hợp.
14. Một sự kiện đã khóa (WU, lương, khóa học) không được overwrite âm thầm; sửa có lý do, phiên bản và người duyệt.
15. Tài liệu Vision không thể tự làm thay đổi quyết định có hiệu lực trong SOP/Policy.

### 01.3. Hiện trạng so với đích đến

| Khía cạnh | AS-IS / quan sát được | TO-BE / đề xuất |
|---|---|---|
| Hội thoại | Pancake, GV tự cuộn lịch sử | Pancake + Context/Reply Copilot; nguồn gốc hội thoại vẫn truy về Pancake |
| Ca trực | Google Sheets đăng ký và tổng hợp giờ | Shift Manager có API; Sheets vẫn làm nguồn đối soát khi chuyển tiếp |
| Hồ sơ học viên | Workbook 6 sheet, hàng nghìn hồ sơ/course code, công thức ngày | Student Lifecycle Service có versioned enrollment, pause episode, entitlement, snapshot |
| Audit | Zalo Report Batch → kiểm chứng ảnh → GPT/QL audit → Excel Snapshot → nhập WU | Event evidence pipeline, QAQC có kiểm duyệt, ledger WU và liên thông |
| Thu nhập | Google Sheets bảng giờ/WU/ngưỡng + phiếu lương | Payroll Engine chạy song song và parity-test trước khi thay thế |
| R&D/MKT | Group data input + kinh nghiệm GV, khảo sát | Insight taxonomy + nghiên cứu nội dung/churn/CEP với dữ liệu tổng hợp có quyền sử dụng |
| Dashboard | Các bảng tính và báo cáo rời rạc | Management Cockpit + Founder Cockpit + Metric Registry |

---

## 02. Thuật ngữ nghiệp vụ chuẩn (Domain Vocabulary)

### 02.1. Con người, tổ chức và danh tính

| Thuật ngữ | Định nghĩa chuẩn | Phân biệt/ghi chú |
|---|---|---|
| `Person` | Một người tự nhiên trong cơ sở dữ liệu nội bộ | Có thể mang nhiều vai trò hoặc quan hệ đại diện |
| `Lead/Prospect` | Người đang tìm hiểu, chưa chắc đã mua | Có thể được Check trình độ |
| `Student (HV)` | Người học thực tế | Trẻ em có thể có phụ huynh là contact |
| `Contact/Guardian` | Người nhận liên lạc/đại diện | Không mặc định là HV đang đàn |
| `Teacher (GV)` | Nhân sự sửa bài và các tác vụ đúng scope | Có rank Trainee/Junior/Senior theo thời gian |
| `Senior` | Rank chuyên môn, có phạm vi nhận case khó | Senior ≠ mọi reply dài hoặc điểm text cao hơn Junior |
| `Manager` | Người vận hành, phân xử SOP/QAQC/WU, điều phối và training | Không ngầm có quyền thay đổi chính sách ngoài thẩm quyền |
| `Founder/Owner` | Người định hướng và phê duyệt chiến lược theo thẩm quyền | Dashboard founder không phải “được xem mọi dữ liệu cá nhân” mặc định |
| `Sales` | Tư vấn/chốt mới/gia hạn, khởi tạo yêu cầu Check/Gửi TL | Đơn hàng/tiền là nguồn riêng |
| `CSKH` | Nhắc trả bài, hết hạn, bảo lưu, kích hoạt | Trigger nhắc ≠ đã thực hiện nhắc |
| `Fulfillment/Vận đơn` | Phụ trách sách và tracking | Khác với Gửi TL digital của GV |
| `Marketing/R&D` | Nghiên cứu thị trường, nội dung, sản phẩm | Chỉ nhận dữ liệu có quyền, tổng hợp/khử định danh khi phù hợp |
| `Pancake actor` | Tài khoản/hành động được Pancake ghi nhận | Phải map sang `teacher_id`; không tin tên hiển thị đơn độc |

### 02.2. Công việc và bằng chứng

| Thuật ngữ | Định nghĩa chuẩn | Ví dụ/phản ví dụ |
|---|---|---|
| `Conversation/Thread` | Dòng hội thoại giữa một contact và page | Một thread có thể chứa nhiều ngày và case |
| `Message` | Một tin nhắn/tệp gửi trong thread | Một câu không mặc nhiên bằng một task |
| `Case` | Tập hợp tương tác cần xử lý trong một bối cảnh/yêu cầu | Có thể chỉ 1 tác vụ hoặc Hybrid |
| `Processing session/Phiên xử lý` | Lượt xử lý có bắt đầu, kết thúc và GV/ca thực hiện | Không chia phiên bằng ngưỡng phút tùy tiện |
| `Task` | Một công việc độc lập thuộc đúng 7 loại | Đối tượng nghiệm thu 1 dòng |
| `Hybrid` | Bối cảnh có ≥2 tác vụ độc lập đủ điều kiện, trừ cặp loại trừ | SB + tâm sự độc lập có thể có 2 tác vụ; Bảo lưu + tâm sự cùng case không Hybrid |
| `Difficult case/Case khó` | Case có độ phức tạp/vượt thẩm quyền theo quy tắc | Không đồng nghĩa `Hybrid` trong mọi hoàn cảnh nếu văn kiện cụ thể có ngoại lệ |
| `Escalation` | Bàn giao case vượt khả năng/thẩm quyền đúng SOP | Không cộng WU tác vụ chính cho Junior chỉ vì đã bàn giao |
| `Gallery` | Kho video hướng dẫn kỹ thuật do Thầy Minh sản xuất | Gửi clip Gallery nằm trong SB không tự tạo WU mới |
| `Bump` | Mark Unread trên Pancake, làm nổi hội thoại | Bump không phải một lượt sửa bài |
| `Report` | Bằng chứng GV nộp để nghiệm thu tác vụ | Không bằng WU, không bằng hình ảnh |
| `Batch` | Nhóm nộp report theo loại tác vụ | Batch 1 SB/Check; Batch 2 năm tác vụ khác |
| `Evidence` | Tin/ảnh/ID/metadata xác minh hành động | Phải xét danh tính, group, độ đủ và nguồn |
| `QAQC verdict` | Kết luận report/ nghiệp vụ sau đúng SOP | RC-invalid, pending, QAQC fail, pass phải phân biệt |
| `WU` | Trọng số công việc đã được công nhận | 1 SB đạt = 1 WU; 1 report nhiều hình không thành nhiều WU |
| `WU ledger` | Sổ cái ghi nhận và điều chỉnh WU theo tác vụ, GV, ca | Khác số tổng hiển thị ở bảng lương |
| `Snapshot` | Hồ sơ audit chốt theo GV/ngày, có nguồn | Đã khóa phải bảo toàn lịch sử |

### 02.3. Sư phạm, quan hệ và sản phẩm

| Thuật ngữ | Định nghĩa / quy tắc |
|---|---|
| `NLCB`, `Grade`, `curriculum milestone` | Giáo trình/lộ trình, đơn vị chỉ định học và mốc tiến độ; không đánh đồng grade với gói thời gian 8W/12W/20W |
| `Current mistake` | Lỗi kỹ thuật GV xác định ở lượt hiện tại; phải ghi nguồn là GV hoặc media verified |
| `Previous mistake` | Lỗi từng được ghi nhận, trạng thái chưa chắc đã thay đổi |
| `Prescription/Chỉ định` | Hướng tập/bài/đoạn và tiêu chí cần trả lại |
| `Praise/Khen` | Điểm tích cực có căn cứ; không tự khen lỗi đã cải thiện nếu chưa xác nhận |
| `Chemistry` | Tình trạng tương giao giữa học viên và thầy (tốt/vừa/xấu theo tài liệu giới thiệu), dùng để điều chỉnh cách giao tiếp |
| `Learner address segment` | Năm nhóm xưng hô trong SOP: nữ trẻ, nữ lớn, nam trẻ, nam lớn, trẻ em/phụ huynh; đây là **quy ước xưng hô**, không suy ra tuổi sinh học từ tên nhãn |
| `Persona Thầy Minh` | Cách nói và cách quyết định sư phạm/chăm sóc, cần ref sạch và kiểm tra; không chỉ là từ viết tắt |
| `Gold Reference` | Bản reply đúng tình huống, đã được founder/người có quyền duyệt; có nhãn, provenance và explanation |
| `CEP` | Category Entry Point: hoàn cảnh/nhu cầu kích hoạt suy nghĩ tìm giải pháp học piano; **không phải** một nhóm nhân khẩu học hoặc một bí mật nhạy cảm của cá nhân |

---

## 03. Bảy tác vụ chính thức và đơn vị WU

| Enum đề xuất | Tên nghiệp vụ | Batch | Trọng số WU nếu **đạt** | Dấu hiệu phân loại |
|---|---|---:|---:|---|
| `LESSON_CORRECTION` | Sửa bài | 1 | 1.00 | Học viên trả video/bài; GV chẩn đoán và giao hướng luyện tiếp |
| `LEVEL_CHECK` | Check trình độ | 1 | 1.00 | Đánh giá đầu vào qua video, chỉ định mốc học, Note/bàn giao Sales theo SOP |
| `EMOTIONAL_SUPPORT` | Tâm sự | 2 | 0.50 | Vấn đề/cảm xúc đáng kể, cần xử lý EQ độc lập |
| `EXPLANATION_OR_RESOLUTION` | Giải đáp/Xử lý vấn đề | 2 | 0.30 | Hỏi học thuật hoặc sự cố độc lập cần giải quyết |
| `COURSE_PAUSE` | Bảo lưu | 2 | 0.30 | Thực hiện, cập nhật quyền lợi và xác nhận bảo lưu |
| `MATERIAL_HANDOFF` | Gửi tài liệu | 2 | 0.25 | Bàn giao khóa/video theo quy trình học viên mới/gia hạn |
| `COURTESY` | Râu ria | 2 | 0.10 | Xã giao, sticker, phản hồi phụ, gửi 6 dòng nhạc trong tình huống đã khóa |

`task_type` phải cấu hình **effective dating** cho tương lai; **không tự tăng WU** khi AI hỗ trợ hoặc case khó hơn. Giá trị trên theo chính sách lương đang có; chỉ cộng vào WU ledger sau đủ điều kiện report + nghiệp vụ + chất lượng.

### 03.1. Ưu tiên liên tác vụ ≠ thứ tự hàng đợi hội thoại

Tài liệu SOP tổng quan trang 2 ghi thứ tự ưu tiên nghiệp vụ: **Gửi tài liệu → Check trình độ → Sửa bài → Giải đáp/Xử lý vấn đề → Tâm sự → Bảo lưu → Râu ria**, nhằm hạn chế rủi ro uy tín/tài chính. Trong nhóm hội thoại học viên, trang 8–9 quy định lọc tag `HỌC VIÊN` và **xử lý từ dưới lên trên** (tin chưa đọc sớm nhất) sau khi giải quyết tác vụ ưu tiên. Hai quy tắc này là **hai trục khác nhau**, tuyệt đối không gộp một queue comparator đơn giản. Trường hợp khẩn cấp và ngoại lệ phải có xác nhận quản lý theo phạm vi nội quy.

### 03.2. Cặp loại trừ và giới hạn ranh giới

- SB nhiều clip cùng lượt = 1 SB; sau lượt đã kết thúc có yêu cầu mới độc lập có thể phát sinh SB khác.
- Gửi Gallery/sheet để minh họa lỗi thuộc SB; không cộng tác vụ GĐ/Gửi TL riêng.
- Check bao gồm nhận xét kỹ thuật đầu vào; không cộng SB cùng nội dung.
- **Bảo lưu + Tâm sự trong một case: KHÔNG Hybrid**. Nếu học viên chỉ tâm sự, GV xử lý xong, sau đó mới đề xuất và học viên đồng ý bảo lưu: có thể ghi **hai phiên nối tiếp**, không gắn nhãn Hybrid.
- SB + GĐ chỉ khi vấn đề hỏi độc lập với lỗi đang sửa; Tâm sự + GĐ chỉ khi cả hai độc lập.
- Gửi TL + 6 dòng nhạc có thể là 0.25 + 0.10 nếu hai phần thực sự hoàn tất.
- Hai câu hỏi học thuật cùng lượt có thể chỉ là một GĐ; không nhân theo dấu hỏi.
- GV khắc phục lỗi do chính mình gây ra không có WU mới cho tác vụ khắc phục.

### 03.3. Case khó và phân cấp

Quy cách V1.0: lỗi kỹ thuật lặp lại **qua hơn hai phiên** đã được Junior hướng dẫn và dùng Gallery phù hợp mà chưa tiến triển rõ được xếp case khó; Junior bàn giao Senior, không cần chờ học viên nản. Case cảm xúc nghiêm trọng/sư phạm phức tạp hoặc ngoài quy trình cũng theo thẩm quyền. Không tự phân `hard_case = true` chỉ vì văn bản dài/AI thiếu tự tin; tạo reason codes và cho quản lý kiểm định.

---

## 04. Framework QAQC: căn cứ sư phạm không thể bỏ

Từ `FRAMEWORK CHẤM ĐẠT.pdf`:

| Mã | Thành tố chính thức | Ý nghĩa kiểm soát |
|---|---|---|
| T1 | Nhất quán Chemistry và các phiên trước | Không phá mối quan hệ/ngữ cảnh |
| T2 | Cảm xúc, chia sẻ, động viên, khen khéo | Phản hồi có nhân tính |
| T3 | Rõ bệnh – rõ thuốc | Chẩn đoán và nhiệm vụ không mập mờ |
| T4 | Reason of Mistakes | Giải thích nguyên nhân có căn cứ |
| T5 | Chi tiết và sức thuyết phục của lời khen | Khen có nội dung, không rỗng |
| T6 | Reason to Take Action | Lý do học viên nên thực hiện chỉ định |
| T7 | Độ sắc bén phương thuốc | Hướng luyện có ích, chính xác trong phạm vi dữ liệu |
| T8 | Supportive | Hỗ trợ tận tâm thực chất |

**Ma trận bắt buộc đúng nguồn:** SB Junior T2+T3; SB Senior T2+T3+T4+T5+T7; Check T2+T3+T4+T5; Tâm sự/Giải đáp T2+T8. Các ngưỡng 7+/10 và 8+/10 từng dùng trong hiệu chuẩn không được tự coi là một công thức do PDF một trang nêu ra. Với Check/Bảo lưu/Gửi TL vẫn phải kiểm tra SOP chuyên biệt, không bê nguyên ma trận SB vào.

**Quy trình SB 7 bước** (SOP tinh gọn): 1. xem 2–3 phiên trước; 2. chào/ice breaking; 3. khen; 4. chỉ lỗi; 5. giải pháp; 6. dặn dò; 7. hẹn cụ thể dưới 5 ngày. Nội quy giới hạn tập trung tối đa 3 lỗi trọng tâm/phiên. AI nên tự truy xuất lịch sử để giảm scroll nhưng phải cho GV đọc/chỉnh thông tin bối cảnh, không thay việc chẩn đoán video.

**Persona:** Xưng `thầy` và đúng nhân xưng; gần gũi, chat tự nhiên, bong bóng ngắn hợp nhịp, không giọng tổng đài/diễn văn, không lặp lại tâm sự học viên máy móc; viết tắt theo ref được duyệt (`ko`, `đc`, `e/a/C`...) nhưng không lạm dụng. Người dùng có quyền phê duyệt toàn bộ Gold References; hiện **chưa có kho Gold được nạp** cho tất cả bảy nghiệp vụ.

---

## 05. Các đơn vị thời gian và phân ca

| Thuật ngữ | Định nghĩa | Data cần có |
|---|---|---|
| `work_date` | Ngày nghiệp vụ tại timezone `Asia/Ho_Chi_Minh` theo quy tắc ca đã chốt | Quy tắc quy sau 00:00 phải cấu hình, không dựa hoàn toàn ngày UTC |
| `time_slot` | Ô giờ GV đăng ký trong Google Sheets | Bắt đầu/kết thúc, hệ số, người đăng ký |
| `shift_bucket` | Một trong `SÁNG`, `TRƯA`, `CHIỀU`, `TỐI`, `KHUYA` | Nhãn cấu hình, giờ bắt đầu/kết thúc đã khóa |
| `shift_instance` | Một GV × ngày nghiệp vụ × bucket; có thể gồm giờ gãy | Có tối thiểu 2 giờ đăng ký/ca theo SOP |
| `scheduled_hours` | Tổng giờ GV đăng ký | Không mặc định bằng giờ làm đã xác nhận |
| `confirmed_hours` | Giờ đủ điều kiện trả lương, đã được chốt | Có source & người xác nhận |
| `hours_multiplier` | Hệ số theo quy định chính sách, có thể thay theo phân đoạn giờ | Không hardcode theo thứ trong tuần nếu nguồn lương đang áp dụng khác |
| `productivity_rate` | WU nghiệm thu trong shift / confirmed_hours của shift | Không lấy số message/chat làm tử số |
| `pay_cycle` | Kỳ lương 01 đến cuối tháng, thanh toán ngày 05 tháng sau theo chính sách | Versioned và khóa sau đối soát |

Theo SOP tổng quan, GV chủ động đăng ký giờ thứ Bảy tuần trước; quản lý điều chỉnh Chủ nhật; mỗi ca tối thiểu 2 giờ, có thể không liên tiếp trong cùng bucket; giờ thuộc hai bucket khác nhau hạch toán riêng. Sheet hiện tại chứa các trạng thái hợp lệ và hệ số thời gian. **Lưu ý cần phân định**: tài liệu SOP ghi đồng thời `20H CHỦ NHẬT – ĐIỀU CHỈNH` và `00H CHỦ NHẬT – CHỐT SỔ` theo trình tự thời gian gây mơ hồ (00:00 đầu Chủ nhật hay kết thúc Chủ nhật); coding agent **không tự sửa** thành 00:00 thứ Hai. Cần manager ghi chính xác cutoff timestamp trong `rule_registry`.

### 05.1. Phân loại thời gian nhận WU

`task.occurred_at` là mốc hành động GV xử lý, `report.submitted_at` là mốc nộp chứng cứ. WU thuộc ca **thực hiện**, không chuyển sang ca **gửi report muộn**. Khi một hành động sau 00:00 nhưng vẫn thuộc ca tối theo quyết định thực tế, phải lưu `operational_shift_id` được xác nhận thay vì suy ra cứng từ `date(occurred_at)`.

---

## 06. Vai trò, phân quyền, phân xử và nguồn chịu trách nhiệm

| Hành động | GV | Senior | Quản lý | Kế toán | Founder |
|---|---|---|---|---|---|
| Đọc case đang được phân công | Có | Có | Có | Không mặc định | Aggregates, tùy ủy quyền |
| Generate/điều chỉnh reply | Có | Có | Hỗ trợ | Không | Không cần hàng ngày |
| Xác nhận bệnh kỹ thuật | Có trong thẩm quyền | Có với case khó | Có thể yêu cầu kiểm định | Không | Theo chuyên môn riêng |
| Bàn giao case | Đề xuất | Nhận/trả đúng SOP | Phân xử | Không | Chỉ ngoại lệ cấp điều hành |
| Tạo report | Có | Có | Kiểm tra | Không | Không |
| Phê duyệt QAQC & WU | Không | Theo ủy quyền | Có | Chỉ sử dụng kết quả | Quyết định cơ chế, không sửa ngầm ledger |
| Chỉnh quyền lợi khóa học | Theo SOP+phê duyệt | Theo SOP+phê duyệt | Điều phối/duyệt ngoại lệ | Không | Theo thẩm quyền |
| Điều chỉnh lịch ca | Đăng ký | Đăng ký | Phân ca/chốt | Chỉ đọc cần thiết | Chính sách |
| Tính lương | Xem phiếu cá nhân | Xem phiếu cá nhân | Đối chiếu | Tính/chốt | Xem tổng hợp/ủy quyền |
| Xem insight marketing | Không mặc định | Tổng hợp hạn chế | Tổng hợp | Không | Aggregated |

Đây là **ma trận quyền mục tiêu**, không khẳng định mọi phần đã có trong hệ thống hiện tại. Mọi permission phải được triển khai theo tổ chức/đơn vị công việc và least-privilege; không dùng một tài khoản chung để truyền mặc định quyền cao qua các module.

---

## 07. Vận hành hằng ngày AS-IS — sơ đồ toàn cảnh

```mermaid
flowchart TD
  A[GV đăng ký giờ trên Sheet] --> B[Quản lý điều phối/chốt ca]
  B --> C[GV bắt đầu ca, xem thông báo Zalo]
  C --> D[Kiểm tra Sales/CSKH và tác vụ ưu tiên]
  D --> E[Lọc học viên trên Pancake; xử lý queue từ dưới lên]
  E --> F[Nhận diện tác vụ và thẩm quyền]
  F --> G{Case khó/vượt quyền?}
  G -- Có --> H[Bàn giao Senior/QL; theo dõi kết quả]
  G -- Không --> I[Đọc lịch sử; xử lý theo SOP/Framework]
  H --> I
  I --> J[Chụp chứng cứ đúng GV/Batch/chuỗi]
  J --> K[Gom report theo đúng ca]
  K --> L[Kết ca: gửi report Zalo]
  L --> M[Audit Daily: kiểm RC trước]
  M --> N[Phân loại task/Hybrid/chống trùng]
  N --> O[SOP/QAQC; double-check]
  O --> P[Snapshot và WU nghiệm thu]
  P --> Q[Nhật ký WU trên Sheets]
  B --> R[Giờ hợp lệ]
  R --> S[Tính đơn giá/giờ]
  Q --> S
  S --> T[Phiếu lương cuối kỳ]
```

Theo `sop tổng quan - team sb.pdf` trang 4–12, nhịp GV là **B1 khởi động → B2 check nhóm liên phòng ban/ưu tiên → B3 xử lý tác vụ → B4 chụp và lưu report → B5 kết ca/gửi report**, trong đó lặp B2→B3→B4 xuyên ca. SOP yêu cầu có hai cửa sổ Chrome; tab Sheet ca, Pancake page lớn/nhỏ, giáo trình, Facebook, Gallery, hồ sơ HV và Drive công ty. Đây là mô tả hiện trạng có ma sát cao; tool đích nhằm rút thao tác không cần thiết, nhưng **không được tự loại bỏ một bước kiểm soát đang bắt buộc** nếu chưa có cơ chế chứng cứ thay thế được phê duyệt.

### 07.1. Sơ đồ liên phòng ban

```mermaid
flowchart LR
  MKT[Marketing: tạo nhu cầu và thu thập CEP insight] --> SALES[Sales: tư vấn và chốt mới/gia hạn]
  SALES --> ONBOARD[GV: Check trình độ / Gửi tài liệu]
  SALES --> SHIP[Vận đơn: gửi sách]
  ONBOARD --> STUDENT[Học viên học và trả bài]
  STUDENT --> GV[GV: sửa bài, giải đáp, tâm sự, bảo lưu]
  GV --> CS[CSKH: nhắc trả bài, kích hoạt, hạn học]
  CS --> SALES
  GV --> AUDIT[Quản lý: QA/QC, training, phân ca]
  AUDIT --> GV
  GV --> RND[R&D: lỗi tái diễn, Gallery gaps, insight]
  RND --> GV
  RND --> MKT
```

SOP giới thiệu trang 4–6: CSKH nhắc trả bài theo chu kỳ **5 ngày không trả bài**, nhắc hết hạn học/bảo lưu/kích hoạt; Sales tiếp nhận các yêu cầu Check/Gửi TL; GV có trách nhiệm phát hiện insight về lỗi chưa có video Gallery, nhóm Tâm sự khó; Marketing nhận dữ liệu có thể dùng để cải tiến nội dung. Tần suất CSKH 5 ngày là mô tả nguồn, cần cấu hình và đối chiếu SOP CSKH có hiệu lực trước khi tự động nhắn.

---

## 08. Audit Daily AS-IS — logic nghiệm thu bắt buộc

```mermaid
flowchart TD
 A[ZIP theo GV × ca × Batch + Bảng giờ] --> B[Kiểm kê đủ nguồn]
 B --> C{RC-01 đúng Batch?}
 C -- Không --> X[LOẠI_REPORT / 0 WU; SAI QUY ĐỊNH]
 C -- Có --> D{RC-02 đúng GV tại hành động?}
 D -- Không --> X
 D -- Có --> E{RC-03 đủ chuỗi tin?}
 E -- Không --> X
 E -- Có --> F[HỢP_LỆ – CHỜ_CHẤM]
 F --> G[Phân loại 7 tác vụ + Hybrid + chống trùng]
 G --> H{SOP đúng và đủ?}
 H -- Không --> Y[KHÔNG_ĐẠT_QAQC / 0 WU]
 H -- Có --> I{Framework đúng rank?}
 I -- Không --> Y
 I -- Media chưa xác minh --> Z[CHỜ ĐỐI SOÁT THỦ CÔNG]
 I -- Có --> J[ĐẠT: WU theo loại và ca thực hiện]
 J --> K[Snapshot A–H, manager khóa, nhập Nhật ký WU]
 X --> K
 Y --> K
```

**Cổng chứng cứ:** RC-01 đúng group/Batch; RC-02 tên GV hiện rõ ngay tại hành động trên **từng ảnh cần dùng**; RC-03 đủ yêu cầu học viên, phản hồi/kết quả/hướng tiếp. Report sai RC bị loại, **không đưa vào tỷ lệ lỗi sư phạm**. Có thể dùng nhiều ảnh cho một tác vụ nhưng không sinh thêm WU. Đúng report mới xét phân loại và chất lượng.

**Ba nhóm nguyên nhân tại audit:** `SAI QUY ĐỊNH` (chứng cứ), `SAI QUY TRÌNH` (bước SOP), `THIẾU FRAMEWORK` (thành tố chất lượng). Nếu có nhiều lỗi, nguyên nhân chính theo thứ tự nêu trên; phụ ghi chú, không nhân số lượt trượt.

**Snapshot đúng 8 cột:** A Ngày; B Ca; C Tên HV; D Tác vụ; E WU; F Phản hồi GV nguyên văn / media marker trung thực; G Đạt/Không đạt; H Ghi chú chứa SRC + mã + lý do + quyết định. Một dòng = một tác vụ độc lập; Hybrid hợp lệ 2 tác vụ = 2 dòng, không ghi `1.5 WU` gộp một dòng. Snapshot đã khóa là sự thật truy xuất cho kết quả ngày đó; sửa bằng version và log.

### 08.1. Tách ba lớp kết quả để dashboard không tính sai

- **Tỷ lệ hợp lệ chứng cứ:** số tác vụ qua RC / số tác vụ đã phân định.
- **Tỷ lệ đạt QAQC:** số tác vụ đạt / số tác vụ hợp lệ qua RC đã chấm chất lượng.
- **Tỷ lệ đạt tổng:** số tác vụ đạt / tổng số tác vụ đã phân định (gồm lỗi RC).
- `PENDING` không vào mẫu số đã khóa. Một task 0 WU không luôn có nghĩa GV sửa đàn sai.

### 08.2. Cổng chống quá tải audit thủ công

Ưu tiên mở thủ công case có bằng chứng nguy cơ cụ thể: sai người → sai Batch/thiếu ảnh → Hybrid/trùng → sai bước SOP → thiếu thành tố bắt buộc rõ ràng → nội dung chuyên môn cần media. Không đưa hàng loạt case chỉ vì lời reply ngắn/ít emoji. Tạo `audit_risk_score` có lý do truy xuất được, không dùng điểm AI như kết luận chính thức chưa duyệt.

---

## 09. Google Sheets Shift/WU/Payroll AS-IS — hợp đồng chuyển đổi

Mô hình đã hình thành: lịch GV đăng ký từng ô giờ → quy đổi 5 bucket Sáng/Trưa/Chiều/Tối/Khuya → bảng giờ → `NHẬT KÝ WU` quản lý nhập WU → 7 bảng tính: Giờ/ca, WU/ca, WU/giờ, Đơn giá/ca, Thu nhập/ca, AVG ngày-tuần, Tổng/thưởng → `PHIẾU LƯƠNG`. Workbook cũ có khối WEEK cao 38 hàng, 12 vị trí GV cố định, nhật ký 35 ô input/GV/tuần, nhiều công thức INDEX/MATCH/INDIRECT/OFFSET. **Đây là hiện thực Excel, không phải schema đích.**

### 09.1. Quy tắc bảo toàn khi migrate

1. Một ô WU đã nghiệm thu không phát sinh phải là `0`, bao gồm ca không có giờ; ô chưa xử lý là `null`.
2. Ngày/tuần chưa đủ điều kiện tính hiển thị `loading...` ở lớp UI hiện hành; backend dùng enum `PENDING_DATA`.
3. Trạng thái `x`/`!` từ sheet cũ phải map vào `INCONSISTENT`/`MISSING_INPUT` theo điều kiện **cụ thể**, không tự biến thành 0.
4. Kết quả lương tính trên **ngưỡng hiệu suất từng ca**, không lấy bình quân đơn giá của cả ngày.
5. Khi ca gồm nhiều phân đoạn hệ số giờ thì tiền phải tính riêng theo phân đoạn/logic trả thưởng đã được policy khóa.
6. `shift_instance`, `teacher_id`, `work_date`, `bucket` làm khóa logic; không định danh bằng số hàng cố định.
7. Chạy song song hai hệ thống và so khớp từng tầng giờ → WU → WU/h → rate → coefficient → bonus → net pay.
8. Kỳ đã khóa bất biến; sửa theo adjustment ledger.

### 09.2. Chính sách lương hiện hành (áp dụng 01/11/2026)

| WU đạt/giờ theo ca | Đơn giá giờ |
|---|---:|
| Dưới 3 | Xem xét quy định/ngoại lệ theo Nội quy, không tự trả 28k |
| 3 – dưới 5 | 28.000 VND |
| 5 – dưới 7 | 36.000 VND |
| 7 – dưới 10 | 49.000 VND |
| 10 – dưới 14 | 55.000 VND |
| ≥14 | 59.000 VND |

Hệ số rank: Trainee 0.85, Junior 1.00, Senior **1.20**. Phương án Senior +25% và tăng ngưỡng sau AI chỉ là **đề xuất chưa ban hành**. Công thức chính sách: `lương ca = giờ hợp lệ × đơn giá theo hiệu suất × hệ số giờ × hệ số rank`; khi ca có hai hệ số giờ phải tính phần tương ứng. Phần thưởng vượt ngưỡng tuần và logic Sheets cần đối chiếu **bản live** và văn kiện chính thức, tránh nhân đôi thưởng. Case khó hiện **không tự có WU trọng số cao hơn**.

---
## 10. Hồ sơ học viên 2026 — khảo sát trực tiếp workbook đã gửi

**Nguồn được mở và đọc cấu trúc trực tiếp:** `HỒ SƠ HỌC VIÊN PIANO ONLINE 2026.xlsx` (~7,3 MiB, 6 sheet). Phân tích cấu trúc Excel và shared strings, không xuất danh sách tên, địa chỉ email, ghi chú riêng tư hoặc mã cá nhân ra tài liệu. Các con số dưới đây là **snapshot kỹ thuật của file đã tải lên**; không phải số liệu live đã được đối soát hay KPI chính thức.

### 10.1. Sáu sheet thực có

| Tab | Tính chất quan sát được | Quy mô cấu trúc | Điều phải hiểu đúng |
|---|---|---|---|
| `Bảng chú giải` | Từ điển biến số, định số, công thức quy đổi khóa và bảo lưu | 33 dòng | Là tài liệu giải nghĩa, không phải danh sách học viên |
| `Dữ liệu tổng quan` | Bảng cộng gộp New/Renew, Active/Expired, các mốc hết hạn, thống kê/ngoại lệ bảo lưu | 74 dòng | Giá trị công thức có thể là cached snapshot; không tự xem là real time |
| `Danh sách bảo lưu` | Mã, trạng thái, quyền bảo lưu, tổng thời gian và tới **9 đợt bảo lưu** theo cặp ngày; cờ lọc và ghi chú | 5.361 dòng | Không tạo thêm 1 học viên khi join với tabs khóa học |
| `20W` | Hồ sơ khóa và bảng tính hiện trạng theo gói 20 tuần | 5.361 dòng | Có mã cấp sẵn, dữ liệu New/Renew và nhiều cột công thức |
| `12W` | Hồ sơ/gói 12 tuần, cùng phần lớn cấu trúc với 20W | 2.989 dòng | Nhiều dòng mã cấp sẵn/chưa có giao dịch |
| `8W` | Hồ sơ/gói 8 tuần, cùng phần lớn cấu trúc | 2.953 dòng | Nhiều dòng mã cấp sẵn/chưa có giao dịch |

### 10.2. Cảnh báo cực kỳ quan trọng từ dữ liệu thực

Kiểm tra cấu trúc code `A` + chữ số cho thấy trong file: tab 20W có khoảng **5.358 mã**, tab 12W **2.986 mã**, tab 8W **968 mã**; phần lớn mã trong 12W và một phần mã trong 8W **trùng với mã có ở tab 20W**, kể cả các dòng đã điền `Đăng ký lần đầu`/`Gia hạn`. Riêng ba tab, số dòng điền loại đăng ký là lần lượt **5.151 / 43 / 67** (cộng **5.261 dòng**) nhưng **chỉ 5.151 mã phân biệt** trong tập các dòng đó. Các kết quả là kiểm kê cấu trúc, **chưa đủ căn cứ** để gọi 5.151 là “số người học duy nhất”, 5.261 là “số khách hàng” hoặc 110 là “số lần mua thêm”. Cần định nghĩa mối quan hệ giữa mã và lịch sử đăng ký trước.

**QUY TẮC TRIỂN KHAI:**

- `legacy_course_code` là khóa tham chiếu nguồn **có thể lặp giữa các package sheets**; không dùng đơn độc làm primary key enrollment/transaction.
- Mỗi hàng legacy cần `legacy_record_id = workbook_version + sheet_name + row_index`, đồng thời lưu `legacy_course_code` và cờ `is_materialized_enrollment`.
- `is_materialized_enrollment` chỉ được xác nhận theo quy tắc hợp lệ (ngày đăng ký, loại đăng ký, entitlement...), không vì CODE đã điền sẵn.
- Dedupe **người** khác dedupe **đăng ký/kỳ học**. Tồn tại hai bước duyệt riêng; không ghi đè các kỳ học có cùng code.
- `Danh sách bảo lưu` là projection / một tập dữ liệu theo code, không được cộng vào headcount từ 3 tab gói.
- Tất cả các chỉ số tổng hợp từ bản xuất Excel cần có `data_as_of`, `import_batch_id`, `formula_cache_verified`.

### 10.3. Từ điển biến và các trường được thấy trực tiếp

| Ký hiệu/cột nguồn | Nghĩa theo `Bảng chú giải` / header | Field canonical đề xuất |
|---|---|---|
| `RD` | Registration/Renewal Date — ngày đăng ký/gia hạn | `enrollment_event.registered_at` |
| `SD` | Starting Date — ngày bắt đầu kích hoạt khóa | `entitlement.started_on` |
| `FP` | Fixed Preferential — ngày ưu đãi cố định | `entitlement_adjustment(kind=FIXED_PREFERENTIAL, days)` |
| `TLA` | Total Leave of Absence — tổng ngày bảo lưu | `pause_entitlement.total_paused_days` (derived) |
| `HB` | Holiday Bonus — ngày nghỉ lễ/tết | `entitlement_adjustment(kind=HOLIDAY, days)` |
| `MB` | Maintenance Bonus — ngày bù bảo trì | `entitlement_adjustment(kind=MAINTENANCE, days)` |
| `CB` | Compensatory Bonus — ngày đền bù | `entitlement_adjustment(kind=COMPENSATORY, days)` |
| `PB` | Preferential Bonus — ngày tặng thêm | `entitlement_adjustment(kind=PROMOTION, days)` |
| `ED` | Ending Date — ngày kết thúc | `entitlement.ending_on` (derived/approved) |
| `rds` | Remaining Days — ngày học còn lại | `entitlement.remaining_days_as_of(date)` |
| `LA-SD` / `LA-ED` | Ngày bắt đầu/kết thúc một đợt bảo lưu | `pause_episode.started_on` / `ended_on` |
| `LA` | Thời hạn bảo lưu từng đợt | `pause_episode.duration_days` |
| `CEN1`, `CEN2` | Ngày nhắc hết hạn lần 1/2 | `notification_schedule(course_expiration, step=1/2)` |
| `CAN` | Ngày nhắc kích hoạt | `notification_schedule(course_activation)` |
| Facebook / Họ tên / Gmail | Thông tin định danh/liên lạc | `contact_identity` và `student_profile` (PII, hạn quyền đọc) |
| Mã khóa học / `CODE` | Mã legacy | `legacy_course_code` hoặc `enrollment_legacy_ref`, tùy kết quả kiểm kê |
| Khoá học / Lộ trình cá nhân | Tên cấp độ và chỉ định | `course_product`, `curriculum_plan` |
| Phân loại | `Đăng ký lần đầu`/`Gia hạn` | `enrollment_event.kind` |
| Trạng thái khóa học | Đang học, sắp hết hạn, đã hết hạn, chưa kích hoạt... | `entitlement.status` có version |
| Trạng thái nhắc / Gia hạn | Quy trình CSKH/chuyển đổi | `notification_event`, `renewal_outcome` nếu có xác minh |
| Ghi chú | Ghi chú vận hành tự do, có thể chứa dữ liệu nhạy cảm | `restricted_note` không tự đưa vào dashboard marketing hoặc prompt rộng |

### 10.4. Công thức thời hạn và các điểm chưa được khóa

`Bảng chú giải` thể hiện thành phần thời lượng gói và ngày cộng thêm (`FP`, `TLA`, `HB`, `MB`, `CB`, `PB`) nhưng trình bày công thức ở các dòng khác nhau cần đối chiếu với **công thức đang chạy**. Ví dụ bảng định số ghi 12W = 84 ngày và FP = 14 ngày, trong khi cột tổng hiển thị 105 ngày; tại tab 12W một số dòng thể hiện FP = 21 ngày. **Không đủ căn cứ để tự mặc định 12W là 98 hay 105 ngày cho mọi hồ sơ.** Cần xác minh thêm phiên bản ưu đãi, chính sách theo thời điểm đăng ký và công thức từng ô. Tương tự, bảo lưu có thể có ngoại lệ vượt quyền hạn/vô thời hạn do founder duyệt; không ép các ngoại lệ thành một `end_date` giả.

**Kiến trúc đích:** `CourseProduct.base_duration_days` và `BenefitPolicyVersion.fixed_days` được tách; entitlement có các adjustments cộng/trừ có loại, `effective_at`, căn cứ và người duyệt. Tính ED qua engine có policy version, sau đó parity-test với các hồ sơ đã kiểm chứng. Không chuyển cached Excel errors (`#VALUE!`, `#NUM!`, `#N/A`) thành trạng thái học viên hợp lệ.

### 10.5. Chu kỳ sống khóa học theo thông tin thực có

- Người liên hệ có thể là prospect; sau Sales chốt mới/gia hạn thì sinh đăng ký/kỳ học đã xác nhận.
- Bàn giao Drive/video (GV) + giao sách (vận đơn) là hai nguồn sự kiện khác nhau.
- Học viên có thể **chưa kích hoạt**, **đã hẹn kích hoạt**, **đang học**, **sắp hết hạn**, **hết hạn hôm nay**, **đã hết hạn**; trạng thái tính được theo thời gian chỉ là projection phụ thuộc chính sách.
- Học viên có thể xin bảo lưu một/nhiều đợt, được gia hạn/tặng ngày đền bù; các thay đổi phải có lịch sử.
- CSKH nhắc kích hoạt/hết hạn/bảo lưu, theo dõi outcome; **nhắc theo kế hoạch** khác **đã thực sự nhắc**.
- Gia hạn có thể sinh một chu kỳ/kỳ dịch vụ mới; không overwrite kỳ cũ chỉ vì contact ID giống.

---

## 11. Mô hình dữ liệu canonical (đề xuất)

### 11.1. ERD lõi

```mermaid
 erDiagram
   PERSON ||--o{ CONTACT_IDENTITY : has
   PERSON ||--o{ STUDENT_PROFILE : may_have
   PERSON ||--o{ ENROLLMENT : enrolls
   COURSE_PRODUCT ||--o{ ENROLLMENT : defines
   ENROLLMENT ||--o{ ENTITLEMENT_ADJUSTMENT : extends
   ENROLLMENT ||--o{ PAUSE_EPISODE : contains
   ENROLLMENT ||--o{ REMINDER_EVENT : triggers
   PERSON ||--o{ CONVERSATION : participates
   CONVERSATION ||--o{ MESSAGE : contains
   CONVERSATION ||--o{ CASE : contains
   CASE ||--o{ TASK : contains
   CASE ||--o{ ESCALATION : may_need
   TEACHER ||--o{ SHIFT_INSTANCE : works
   TASK }o--|| TEACHER : performed_by
   TASK }o--o| SHIFT_INSTANCE : attributable_to
   TASK ||--o{ EVIDENCE_ITEM : justified_by
   TASK ||--o{ QAQC_DECISION : evaluated_by
   QAQC_DECISION ||--o{ WU_LEDGER_ENTRY : may_credit
   SHIFT_INSTANCE ||--o{ PAYROLL_LINE : aggregates
   ENROLLMENT ||--o{ STUDENT_PROGRESS_EVENT : progresses
   TASK ||--o{ AI_DRAFT : may_have
   TASK ||--o{ EVENT_LOG : records
```

Quan hệ `PERSON → ENROLLMENT` ở sơ đồ là khái quát; khi có phụ huynh/đại diện phải tách `buyer/contact`, `actual_learner` và `beneficiary` theo logic dữ liệu thật. `ENROLLMENT` không đồng nghĩa `ORDER_PAYMENT`, phải nối từ Sales khi nguồn tài chính sẵn sàng.

### 11.2. Nhóm bảng và khóa đề xuất

| Nhóm | Bảng / Aggregate | Khóa bất biến | Sở hữu dữ liệu |
|---|---|---|---|
| Identity | `person`, `contact_identity`, `student_profile`, `teacher`, `role_membership` | UUID nội bộ | Identity Service |
| Sales | `lead`, `order`, `payment`, `promotion`, `acquisition_touchpoint` | Source ID + UUID | Sales/Billing connectors; chưa chắc đã kết nối |
| Student | `course_product`, `enrollment`, `entitlement`, `entitlement_adjustment`, `pause_episode` | UUID + version | Student Lifecycle Service |
| Messaging | `conversation`, `message`, `attachment`, `source_channel_event` | Pancake/source IDs có namespace | Pancake Adapter; gốc ở bên cung cấp |
| Work | `case`, `processing_session`, `task`, `task_relationship`, `escalation`, `handoff` | UUID | Work Orchestration |
| Shift | `shift_instance`, `shift_interval`, `shift_assignment`, `attendance_confirmation` | UUID | Shift Manager |
| QAQC | `report`, `evidence_item`, `qa_qc_decision`, `decision_source` | UUID + source hashes | QAQC Service |
| WU | `wu_ledger_entry`, `wu_adjustment`, `snapshot_lock` | UUID, immutable event ID | WU Ledger |
| Payroll | `pay_policy_version`, `payroll_line`, `payroll_run`, `payslip`, `payroll_adjustment` | UUID + effective dates | Payroll Service |
| AI | `context_snapshot`, `ai_draft`, `ai_validation`, `gold_reference`, `prompt_version` | UUID | AI Copilot / Knowledge |
| Analytics | `event_fact`, `metric_definition`, `data_quality_issue`, `dashboard_snapshot` | Event ID + metric version | Analytics Platform |
| Governance | `rule_registry`, `decision_registry`, `audit_log`, `consent_record`, `access_log` | UUID | Control Plane |

### 11.3. Các ID tuyệt đối không đồng nhất

- `person_id` ≠ `pancake_user_id` ≠ `facebook_page_user_id` ≠ `student_code` ≠ `enrollment_id`.
- `teacher_id` ≠ tên hover trong Pancake ≠ tên viết tắt Google Sheets.
- `conversation_id` ≠ `case_id` ≠ `processing_session_id` ≠ `task_id`.
- `task_id` ≠ `report_id` ≠ `qa_qc_decision_id` ≠ `wu_ledger_entry_id`.
- `package_code` (8W/12W/20W) ≠ Grade 1/Grade 2 hoặc lộ trình năng lực.
- `metric_snapshot_date` ≠ event occurred_at hoặc nhập liệu at.

### 11.4. Yêu cầu field provenance

Mọi fact quan trọng có `source_system`, `source_record_id`, `occurred_at`, `observed_at`, `ingested_at`, `record_version`, `confidence_level`, `verified_by`, `verification_status`, `rule_version`, `reason_code`, `raw_evidence_ref` nếu phù hợp. Dữ liệu trích xuất AI phải gắn rõ `reported_by_student` / `observed_by_teacher` / `verified_from_media` / `derived_from_system` và không nâng mức xác minh âm thầm.

---

## 12. State machines đề xuất và ranh giới quyết định

### 12.1. Hội thoại/case

`NEW → TRIAGED → ASSIGNED → IN_PROGRESS → [WAITING_STUDENT | ESCALATED | WAITING_EXTERNAL] → RESOLVED → CLOSED`; có thể `REOPENED` nếu yêu cầu mới. Đóng case **không** có nghĩa WU đã được công nhận. Case trạng thái `ESCALATED` phải có assignee/SLA/escalation reason, tránh `ESCALATED` trở thành “đá việc đi rồi bỏ quên”.

### 12.2. Một task

`DETECTED → CLAIMED → IN_PROGRESS → RESPONSE_SENT/OPERATION_COMPLETED → EVIDENCE_PENDING → EVIDENCE_SUBMITTED → QAQC_PENDING → [ACCEPTED | REJECTED | REQUIRES_REVIEW]`; trạng thái accepted dẫn đến WU ledger, không tự accept khi chỉ có AI draft. Nên cho phép task `CANCELLED_OR_DUPLICATE` có lý do.

### 12.3. Report

`DRAFT → SUBMITTED → RC_VALID/RC_INVALID → QAQC_PENDING → QAQC_ACCEPTED/QAQC_REJECTED → LOCKED`; nhãn vận hành nguồn `LOẠI_REPORT`, `HỢP_LỆ – CHỜ_CHẤM`, `KHÔNG_ĐẠT_QAQC`, `ĐẠT` cần được giữ ở UI/báo cáo.

### 12.4. WU và payroll

WU: `NOT_RECORDED` → `PENDING_VERIFICATION` → `APPROVED` → `LOCKED`; `ADJUSTED` là sự kiện bù/trừ độc lập kèm lịch sử, không sửa con số gốc. Payroll: `OPEN → COLLECTING → READY_FOR_RECONCILIATION → RECONCILED → APPROVED → PAID → LOCKED`; `REOPENED_BY_APPROVAL` phải có authorization. **Không cho chức năng AI tự phê duyệt lương**.

### 12.5. Enrollment/entitlement/leave

```mermaid
stateDiagram-v2
 [*] --> PROSPECT
 PROSPECT --> PURCHASE_CONFIRMED
 PURCHASE_CONFIRMED --> NOT_ACTIVATED
 NOT_ACTIVATED --> SCHEDULED_TO_ACTIVATE
 NOT_ACTIVATED --> ACTIVE
 SCHEDULED_TO_ACTIVATE --> ACTIVE
 ACTIVE --> PAUSED: pause approved
 PAUSED --> ACTIVE: resume verified
 ACTIVE --> NEAR_EXPIRY
 NEAR_EXPIRY --> EXPIRES_TODAY
 EXPIRES_TODAY --> EXPIRED
 NEAR_EXPIRY --> RENEWAL_PENDING
 EXPIRED --> RENEWAL_PENDING
 RENEWAL_PENDING --> PURCHASE_CONFIRMED: new cycle
```

Đây là **state machine mục tiêu**, cần so với enum thực và chính sách. Các trạng thái `Đã hẹn ngày học`, `Vượt quyền hạn`, `bảo lưu vô thời hạn` có thể là **trạng thái nghiệp vụ song song** hoặc ngoại lệ, không ép mọi trường hợp vào một enum loại trừ nhau. `remaining_days` là *derived metric*, không phải trạng thái.

### 12.6. Trạng thái xử lý đồng bộ

`SYNC_HEALTHY`, `PENDING_SYNC`, `STALE`, `FAILED`, `CONFLICT`, `MANUAL_OVERRIDE`. Không được hiển thị dữ liệu cache 30 ngày như “real time” chỉ vì dashboard tải được.

---

## 13. Module boundaries / Single source of truth

| Aggregate / Fact | Source of truth **hiện tại** | Chủ sở hữu **đích** | Cơ chế chuyển đổi |
|---|---|---|---|
| Message, author, thread | Pancake (gốc) | Pancake adapter là read-only mirror; gốc vẫn Pancake | Phải xác minh API/extension permissions |
| Giờ GV đăng ký/chốt | Sheets lịch ca | Shift Manager | Đọc Sheets, so parity; chuyển ownership bằng quyết định |
| WU đã nghiệm thu theo ngày/ca | Snapshot FINAL + Nhật ký WU (với giải trình nếu khác) | WU Ledger / QAQC | Chạy shadow, quản lý duyệt khóa dữ liệu |
| Kết quả QAQC | File Snapshot FINAL + nguồn evidence | QAQC Engine | Không tự thay quyết định lịch sử |
| Lương | Sheets/phiếu lương đã chốt | Payroll Engine | Ít nhất nhiều kỳ parity kiểm tra; chưa cutover khi có lệch |
| Quyền lợi/hạn học/bảo lưu | Workbook hồ sơ học viên và quyết định đã lưu | Student Lifecycle Service | Lập mapping + data reconciliation + dual-run |
| Doanh thu/giá trị đơn | Chưa có nguồn Sales/Billing trong bộ file này | Finance/Sales connector | Chỉ bật metric sau khi có giao dịch nguồn xác minh |
| Chi phí marketing, lead source | Chưa có nguồn trong bộ file này | Marketing connector | Có attribution/consent/campaign ID |
| Kỹ thuật/tiến triển học viên | Pancake/media/notes rời rạc, chưa chuẩn hóa toàn bộ | Learning Progress Service | Chỉ dùng dữ liệu được xác minh |

**Nguyên tắc đồng bộ:** trong giai đoạn chuyển tiếp có hai nguồn, chỉ **một nguồn được phép ghi chính thức** cho từng aggregate. Nguồn còn lại chỉ mirror/read/shadow. Cấm vòng lặp write-back hai chiều không có reconciliation contract.

---

## 14. Event Taxonomy và hợp đồng dữ liệu liên thông

### 14.1. Mẫu event envelope

```json
{
  "event_id": "uuid",
  "event_type": "task.qa_approved",
  "schema_version": "1.0",
  "occurred_at": "2026-11-17T19:30:00+07:00",
  "ingested_at": "2026-11-17T19:30:02+07:00",
  "actor_id": "teacher-or-manager-uuid",
  "actor_role": "manager",
  "subject_type": "task",
  "subject_id": "task-uuid",
  "source_system": "qaqc",
  "source_ref": "report/source-ref",
  "correlation_id": "case-uuid",
  "idempotency_key": "task-uuid:decision-version",
  "policy_version": "qaqc-2026-11",
  "payload": {"verdict": "APPROVED", "wu": 1.0},
  "privacy_class": "INTERNAL_RESTRICTED"
}
```

*Ví dụ schema giả lập; IDs/timestamps ở đây không đại diện một tác vụ thực.*

### 14.2. Event types tối thiểu

| Hệ | Event name | Điều kiện sinh |
|---|---|---|
| Sales | `lead.created`, `lead.qualified`, `order.confirmed`, `payment.settled`, `renewal.confirmed` | Có source thực/căn cứ, không sinh từ lời hứa |
| Student | `enrollment.created`, `entitlement.activated`, `entitlement.adjusted`, `entitlement.expired` | Có thay đổi lifecycle có hiệu lực |
| Pause | `pause.requested`, `pause.approved`, `pause.started`, `pause.ended`, `pause.rejected` | Giữ tách yêu cầu/duyệt/thực thi |
| CSKH | `reminder.scheduled`, `reminder.sent`, `reminder.acknowledged`, `reminder.cancelled` | Kế hoạch gửi khác thực tế gửi |
| Shift | `shift.submitted`, `shift.approved`, `shift.started`, `shift.ended`, `shift.hours_confirmed` | Có actor và nguồn timestamp |
| Messaging | `message.received`, `message.sent`, `conversation.priority_changed` | Có source event; không suy đoán scroll từ message API |
| Work | `case.triaged`, `task.claimed`, `task.completed`, `case.escalated`, `case.resolved` | Phân biệt case và task |
| AI | `copilot.context_opened`, `copilot.draft_generated`, `copilot.draft_edited`, `copilot.draft_used` | Telemetry được thông báo minh bạch; không dùng mở panel = đã đọc hiểu |
| QAQC | `report.submitted`, `report.rc_rejected`, `task.qa_approved`, `task.qa_rejected`, `qaqc.review_requested` | Có quyết định và nguyên nhân |
| WU/Payroll | `wu.credited`, `wu.adjusted`, `payroll.calculated`, `payroll.approved`, `payroll.paid` | Không công nhận WU chỉ vì event draft |
| Learning | `student.clip_submitted`, `student.mistake_recorded`, `student.progress_verified`, `student.milestone_achieved` | Outcome được xác minh; tách lỗi mô tả và tiến triển |
| Research | `insight.proposed`, `insight.validated`, `gallery_gap.confirmed`, `gold_ref.approved` | Chỉ đưa vào kho chính thức sau duyệt |

### 14.3. Tính chất kỹ thuật bắt buộc

- Idempotent ingest: nhận cùng event nhiều lần vẫn không cộng hai WU/gia hạn/bảo lưu.
- Transactional outbox hoặc cơ chế tương đương để event không “mất giữa đường”.
- Retry/backoff/dead-letter, reprocessing an toàn; không cho silent loss.
- Có `schema_version`, backwards-compatible changes, validation và event-level audit.
- `occurred_at` khác `ingested_at`; WU gắn ca xảy ra, không gắn thời điểm import.
- Reconciliation job theo ngày và theo kỳ; discrepancy không âm thầm chữa bằng giá trị được AI đoán.
- Partitioning theo tenant/page, timezone, giai đoạn vận hành; có source hashing và role-scoped read.

---

## 15. API/data contracts giữa bốn module và hồ sơ học viên

Các endpoint dưới đây **đề xuất**, không phải URL API Pancake có thật.

```text
GET    /v1/identities/resolve?source=pancake&external_id=...
GET    /v1/students/{student_id}/summary
GET    /v1/students/{student_id}/enrollments
GET    /v1/enrollments/{enrollment_id}/entitlement?as_of=YYYY-MM-DD
POST   /v1/enrollments/{enrollment_id}/pause-requests
POST   /v1/pause-requests/{id}/approve          [role+evidence required]
GET    /v1/conversations/{id}/context
POST   /v1/cases/{id}/ai-drafts
POST   /v1/tasks/{id}/reports
POST   /v1/qaqc/decisions                        [manager approval]
GET    /v1/shifts?teacher_id=&from=&to=
POST   /v1/shifts/{id}/confirm-hours             [role required]
GET    /v1/wu-ledger?teacher_id=&period=
POST   /v1/wu-ledger/adjustments                 [manager decision required]
POST   /v1/payroll/runs?period=
GET    /v1/metrics/{metric_id}?as_of=&cohort=&dimension=
GET    /v1/events?aggregate_type=&aggregate_id=
```

Hợp đồng API phải chuẩn hóa: `actor permissions`, version, idempotency, error code, pagination, `as_of`, `data_freshness`, `source_reference`, PII class, audit log, không trả dữ liệu khác HV/GV khi không đủ quyền. Dashboard không nên query thẳng dữ liệu Pancake từ browser client bằng credentials quản lý.

---

## 16. Security, PII và giới hạn sử dụng insight

1. Workbook chứa Facebook handle, họ tên, Gmail, mã, thời hạn học và **ghi chú riêng tư**; được xếp loại `RESTRICTED_STUDENT_DATA`. Không đưa trực tiếp toàn bộ workbook vào public repo, commit history, logging AI không kiểm soát hoặc môi trường test công khai.
2. Sinh dữ liệu giả/khử định danh cho unit tests, screenshot, demos; không dùng bản sao thật trong repo mẫu.
3. Nếu sử dụng dịch vụ AI bên ngoài, phải xác định rõ quyền truy cập, bảo mật hợp đồng, retention và vùng xử lý; minimization: chỉ gửi context cần cho đúng case.
4. Granular RBAC: GV chỉ thấy học viên/case được phân công và quyền lợi cần thiết; Marketing nhận dữ liệu tổng hợp theo quyền, **không được xem lời tâm sự nhạy cảm định danh** chỉ vì muốn tìm CEP.
5. Insight nghiên cứu: chuẩn hóa chủ đề ở cấp nhóm, loại bỏ trích dẫn định danh, thiết lập ngưỡng quy mô nhóm và quy trình duyệt trước khi dùng truyền thông; không biến nỗi đau cá nhân nhạy cảm thành quảng cáo nhắm trực tiếp.
6. Nếu có dữ liệu trẻ em/phụ huynh, định danh người đại diện và học viên phải tách, phân quyền kỹ hơn.
7. Mọi thay đổi ED/TLA/ưu đãi phải có `why`, `who`, `when`, `before`, `after`, `approval_ref` và khả năng rollback có kiểm soát.
8. Lưu trữ backup, DR, mã hóa, kiểm toán truy cập, nguyên tắc tối thiểu hóa; xác lập thời hạn lưu/xóa theo yêu cầu pháp lý và chính sách đã duyệt (không tự bịa số tháng/năm).

---

## 17. Data contracts cho analytics (không thể để mỗi dashboard tự định nghĩa)

Mỗi `MetricDefinition` bắt buộc chứa:

```yaml
metric_id: qaqc_pass_rate
version: '1.0'
name: Tỷ lệ đạt QAQC
numerator: number_of_tasks_qa_approved
numerator_filter: rc_valid AND qaqc_finalized
denominator: number_of_rc_valid_tasks_with_final_qaqc_verdict
unit: percent
grain: task
source: qaqc_task_decision
owner: QAQC_Manager
as_of_policy: decision_finalized_at
exclude: pending, rc_invalid
privacy: internal_aggregated
threshold_status: PENDING_APPROVAL
```

Đoạn YAML cố tình thể hiện cổng schema **reject trường sai chính tả** (`ominator`) để agent không silently chấp nhận định nghĩa metric sai. Trong bộ schema sản xuất chỉ giữ các key hợp lệ và unit test. Mỗi metric cần grain đúng (contact, enrollment, case, task, teacher-shift, cohort, marketing campaign) — không cộng dữ liệu khác grain mà không có bridge model.

---
## 18. Behavior QAQC: kiểm hành vi nhưng không kết luận oan

Có **hai vấn đề hoàn toàn khác**:

- **A. Within-case historical review:** GV phải hiểu 2–3 phiên trước. AI Copilot có thể giảm/loại bỏ scroll thủ công nếu cung cấp context chính xác và GV có cơ chế đọc/xác nhận/sửa. Không scroll **không** chứng minh GV làm sai.
- **B. Queue-order discipline:** GV phải xử lý **danh sách hội thoại chưa đọc từ dưới lên trên** sau xử lý ưu tiên. Đây là một quy tắc phân bổ công bằng và tránh trôi case; không thể suy ra chỉ từ thứ tự timestamp GV gửi tin.

### 18.1. Dữ liệu cần cho kiểm queue-order

`queue_snapshot_id`, thời điểm snapshot, bộ filter/tag, thứ tự hiển thị tại thời điểm đó, mốc `earliest_unread_at`, task priority, case owner, `claimed_at`, `first_action_at`, status, phép ưu tiên được duyệt, manager exception ref. **Không đủ event thì `INSUFFICIENT_EVIDENCE`**, không kết luận vi phạm. Danh sách Pancake thay đổi động sau bump, tin mới, mark unread, sort/filter; bất kỳ audit tự động nào cũng cần nguồn snapshot trạng thái *ngay lúc ra quyết định*.

### 18.2. Quy trình phát hiện

1. Thu queue snapshot có điều kiện filter chính xác, nguồn và timestamp.
2. Tách hàng đợi task ưu tiên (Sales/Check/Gửi TL/emergency được duyệt) khỏi queue học viên bình thường.
3. Tạo cặp `case_older`, `case_newer` đều đang eligible, cùng phạm vi người xử lý và không có status loại trừ tại `t`.
4. Nếu xử lý newer trước older, sinh `ORDER_EXCEPTION_CANDIDATE`, **không** tự kết luận vi phạm.
5. Kiểm manager override, ca bàn giao, case block do chờ học viên, re-sort và mức độ thực sự tồn đọng.
6. Chỉ đưa case có đủ chứng cứ vào danh sách manager double-check; mọi chế tài theo nội quy/ quyết định hợp lệ, không do model tự đặt.

### 18.3. Chống biến AI thành công cụ giám sát phản tác dụng

Không đánh đồng hoạt động nhiều mouse clicks = tận tâm, ít scroll = lười, dùng copy AI = kém năng lực. Cần tập trung outcome, công bằng queue, chất lượng thật, tỷ lệ tồn đọng và khả năng xử lý case khó. Bảng xếp hạng không được khuyến khích nhân viên “chạy WU” bằng cách chọn tác vụ dễ và tránh việc phụ.

---

## 19. Cơ chế chuyển từ AS-IS sang TO-BE

```mermaid
flowchart TD
 subgraph LEGACY[Hệ thống hiện hành]
  L1[Pancake]
  L2[Google Sheets lịch ca & lương]
  L3[Hồ sơ học viên workbook]
  L4[Zalo Report & Excel Audit]
 end
 subgraph CORE[Shared Platform / Modular Monolith]
  C1[Identity + Rules Registry]
  C2[Canonical Data + Event Log]
  C3[Permissions + Analytics Metrics]
 end
 subgraph MOD[Modules triển khai lần lượt]
  M1[AI Teaching Copilot]
  M2[QAQC + WU Ledger]
  M3[Student Lifecycle]
  M4[Shift Manager]
  M5[Payroll]
  M6[Dashboards / R&D]
 end
 L1 --> C2
 L2 --> C2
 L3 --> C2
 L4 --> C2
 C1 --> C2
 C2 --> M1
 C2 --> M2
 C2 --> M3
 C2 --> M4
 C2 --> M5
 C2 --> M6
 C2 --> C3
 C3 --> M6
```

Phát triển **module độc lập về giao diện và use case, chia sẻ identity/schema/contracts**, không tách thành những database biệt lập không nối được. MVP Copilot có thể triển khai trước khi hoàn thành tất cả module khác, nhưng phải dùng canonical IDs từ phiên đầu. Giá trị trước tiên: giảm thời gian, thao tác, ma sát và case khó bị bỏ lại, với chốt QAQC/chi phí.

### 19.1. Thứ tự cutover an toàn

1. `READ_ONLY_INTEGRATION`: nhập nguồn lịch/hồ sơ/wu, phát hiện thiếu/sai nguồn, không ghi trả lại.
2. `SHADOW_COMPUTATION`: tính song song, xem dashboard thử nghiệm; con số tiền/quyền lợi không chính thức.
3. `APPROVAL_WORKFLOW`: manager soát, chọn quyết định, ghi audit log.
4. `PARALLEL_RUN`: so parity theo ngày/tuần/kỳ với file đã khóa.
5. `CONTROLLED_CUTOVER`: quyết định chính thức chuyển ownership từng aggregate, có rollback/canary.
6. `DEPRECATE_LEGACY`: chỉ ngừng nhập Sheets khi kiểm thử và vận hành đã đạt; vẫn lưu snapshot đối soát.

---

## 20. Decision & Conflict Registry — những điểm CHƯA được phép hardcode

| ID | Chủ đề | Quan sát/điểm chưa rõ | Trạng thái cần để code chính thức |
|---|---|---|---|
| `D-001` | Cutoff khóa lịch | SOP tổng quan viết 20h Chủ nhật điều chỉnh và 00h Chủ nhật chốt | **PENDING**: xác nhận ngày/giờ thực tế, timezone, thay đổi lịch muộn |
| `D-002` | Quyền ưu tiên queue | Trục ưu tiên tác vụ và xử lý từ dưới lên là hai rule; ngoại lệ cần duyệt | **PENDING**: thông số SLA/priority riêng và nghĩa vụ log |
| `D-003` | Tính ED gói 12W | Bảng chú giải ghi 84 +14 nhưng tổng 105; tab 12W có FP 21 | **PENDING**: policy theo từng thời kỳ, quy tắc gia hạn/ưu đãi |
| `D-004` | `CODE` qua nhiều package | Một legacy course code có thể hiện ở 20W, 12W hoặc 8W | **PENDING**: khóa identity/hồ sơ/kỳ đăng ký, chiến lược dedupe |
| `D-005` | Mã được cấp sẵn | Dòng có CODE không đồng nghĩa enrollment thực tế | **PENDING**: định nghĩa `is_materialized_enrollment` |
| `D-006` | Bảo lưu vượt quyền/vô thời hạn | Workbook có note/flag và đợt bảo lưu nhiều lần | **PENDING**: ai phê duyệt, biểu diễn chưa rõ ngày kết thúc, quyền theo gói |
| `D-007` | Số ngày còn lại | Có hai cột rds và cached giá trị bất thường; công thức có time gate | **PENDING**: ngày tính/ inclusive-exclusive / pause overlap / nguồn tính ED |
| `D-008` | SOP Check là bản nào | File `QUY TRÌNH SỬA BÀI...` ghi SOP Check dự thảo V0.1 | **PENDING**: nguồn chính thức và hiệu lực, không coi draft là luật tự động |
| `D-009` | Phạm vi Hybrid/case khó | SOP tổng quan có cách diễn giải rộng, Quy cách V1.0 có các cặp loại trừ/định nghĩa cụ thể | **PENDING nếu xung đột**; áp quy cách chuyên biệt trong phạm vi đã chốt |
| `D-010` | RC chính thức có hiệu lực từ khi nào | V1.1 ngày 03/11 ghi cần thông báo quản lý | **PENDING** nếu phân tích dữ liệu ngày giáp ranh; tránh hồi tố |
| `D-011` | Senior multiplier | Chính sách chính thức x1.20, ý tưởng x1.25 là thảo luận | **OFFICIAL x1.20**; không cho deploy x1.25 nếu chưa có quyết định |
| `D-012` | Ngưỡng WU thời AI | Đề xuất điều chỉnh ngưỡng sau khi năng suất ×2–3 | **DESIGN_PROPOSAL**, chưa policy |
| `D-013` | Lịch phân ca/giờ hệ số | Workbook live chưa kèm bản snapshot hiện hành | **PENDING**: parity với dữ liệu và công thức live sau chỉnh sửa |
| `D-014` | Nguồn doanh thu/mkt | Workbook course không có bằng chứng cash receipt/ads spend | **PENDING INTEGRATION** trước khi bật Revenue/LTV/CAC |
| `D-015` | Quyền sử dụng chat cho R&D/MKT | Tâm sự có dữ liệu cá nhân nhạy cảm | **PENDING**: approval, consent, de-identification và retention |
| `D-016` | SLA case khó và escalation | Quy tắc bàn giao có, nhưng SLA định lượng chưa được cung cấp đầy đủ | **PENDING**: không tự tuyên bố trễ hạn theo ngưỡng tự đặt |
| `D-017` | Chốt sau 00:00 | Có quyết định từng ngày, không mặc định mọi ca sau 00:00 thuộc tối | **PENDING**: rule cùng policy version |
| `D-018` | Check trình độ phân công random | SOP tổng quan trang 3 mô tả chọn ngẫu nhiên 1 GV cùng giờ | **PENDING**: algorithm/fairness, timestamp, quyền override cần xác minh |
| `D-019` | Dashboard founder real time | Phụ thuộc năng lực đồng bộ Pancake, Sheets, Sales, Workbook | **DESIGN_PROPOSAL**, phải hiển thị freshness |
| `D-020` | Gold References cho các tác vụ | Chỉ SB có khả năng cung cấp ref sạch; người dùng sẽ tự nạp/duyệt | **EMPTY BY DESIGN**; AI không tự thêm Gold |

**Không chấp nhận “coding agent tự ra quyết định cho nhanh”.** Các điểm PENDING phải có owner, tradeoff, phương án, bằng chứng, trạng thái cuối và ngày có hiệu lực trước khi viết vào production rules.

---

## 21. Bộ kiểm thử chéo (golden operational cases — *không phải* reply Gold References)

1. **Một lượt 3 clip SB:** 1 task SB, 1 report hợp lệ dù 3 clip, 1.00 WU nếu đạt.
2. **SB + câu hỏi chọn đàn độc lập:** 2 task; report Batch 1 và 2; 1.00 + 0.30 WU nếu cả hai qua RC/QAQC.
3. **Bảo lưu kèm tâm sự:** 1 task bảo lưu trong cùng case; không cộng +0.50 Tâm sự.
4. **Tâm sự rồi đề xuất bảo lưu được đồng ý:** 2 phiên nối tiếp có chứng cứ ranh giới; không nhãn Hybrid.
5. **Junior chỉ bàn giao:** task chính chưa tạo WU cho Junior; Senior xử lý và được nghiệm thu theo kết quả thực.
6. **Report sai Batch:** 0 WU; `LOẠI_REPORT` và RC-01, không đưa vào mẫu số lỗi sư phạm.
7. **Report hover tên ở tin GV khác:** RC-02; không suy danh tính từ avatar.
8. **Ảnh chỉ có sticker mới, đoạn SB cũ phía trên:** không công nhận 1 WU cho người gửi sticker; xét đúng tác vụ mới và Batch.
9. **3 hình cùng 1 task:** 1 dòng Snapshot, không x3 WU.
10. **Nộp report ca trưa sau khi ca tối bắt đầu:** công nhận về ca trưa đã thực hiện; không dịch WU sang tối.
11. **Ca hợp lệ 0 giờ, 0 report đã nghiệm thu:** ghi `0 WU`; đừng để null.
12. **Giờ 2h nhưng WU chưa nhập:** trạng thái `MISSING_INPUT`/`loading...`, không công nhận 0 WU và không phát lương.
13. **Một GV có 2 giờ tại hai bucket nối tiếp:** 2 shift instances, rate tính riêng theo bucket.
14. **Một case mở không scroll nhưng AI Context có dữ liệu đúng:** không kết luận thiếu đọc lịch sử chỉ vì 0 scroll.
15. **GV bỏ qua case cũ khi danh sách dynamic đã reorder:** cần queue snapshot/time/order/exemption, thiếu nguồn thì `INSUFFICIENT_EVIDENCE`.
16. **Một `legacy_course_code` xuất hiện 20W và 12W:** không unique-constraint global theo package row; không overwrite kỳ học.
17. **Đã cấp CODE nhưng chưa có RD/type và enrollment evidence:** không đếm là mua mới hoặc active học viên.
18. **Bảo lưu nhiều đợt:** lưu nhiều `pause_episode`; tổng ngày từ các đợt hợp lệ; phát hiện chồng lấn theo policy.
19. **Bảo lưu ngoại lệ không ngày kết thúc:** không tự gán ngày tương lai để lọt validation; đưa vào review.
20. **CSKH có lịch nhắc nhưng chưa gửi:** không tăng reminder-completed KPI.
21. **Đăng ký đã được chốt nhưng thanh toán chưa xác minh:** không tự cộng doanh thu chỉ vì enrollment mới.
22. **Case đã giải quyết nhưng student báo lại lỗi cũ:** mở progress issue có timeline, không khẳng định phương thuốc trước đã thất bại nếu chưa có điều kiện đối chứng.
23. **Cùng event được retry 3 lần:** chỉ 1 WU, 1 pause episode/1 order tùy khóa idempotency.
24. **Đã khóa payroll kỳ trước:** cập nhật policy kỳ mới không hồi tố.
25. **Nhập sai email/trùng Facebook:** identity review không merge tự động hai người vì trùng tên, và không mất lịch sử.
26. **KPI Founder yêu cầu LTV khi thiếu thanh toán:** hiển thị `NOT_AVAILABLE: payment_source_missing`, không proxy bằng “số WU”.

**Tính đúng phải được chứng minh bằng parity tests trên mẫu lịch/hồ sơ/audit đã xác minh**; các ví dụ ở đây là *acceptance cases*, KHÔNG là Gold Ref sư phạm.

---

## 22. Quy tắc triển khai Dashboard và Metric Registry

- Mỗi dashboard card phải nêu `metric_id`, định nghĩa tử/mẫu, grain, nguồn, timestamp cập nhật, phạm vi quyền, mức độ hoàn thiện `VERIFIED/LIMITED/NOT_AVAILABLE`.
- Tách bốn loại chỉ số: **Fact** (event được xác minh), **Derived** (được tính từ facts), **Estimate/Model** (dự báo/score kèm sai số), **Qualitative Insight** (cần kiểm duyệt).
- Không cộng headcount từ ba tabs 20W/12W/8W; cần identity resolution và mapping enrollment cycles.
- Không so “tỷ lệ đạt QAQC” các giai đoạn nếu một bên tính cả RC lỗi, bên kia bỏ RC lỗi.
- Không so “WU/giờ” theo GV nếu một người làm case thường, người kia được phân toàn case khó mà không phân tầng mức độ khó.
- Case “tồn đọng” cần xác định start event, clock start, trạng thái đang chờ ngoài team, mức ưu tiên và business hours.
- Khi một chỉ số chưa có nguồn, hiển thị rõ thiếu gì thay vì một số 0 hoặc đồ thị giả.
- Founder dashboard được xem aggregate theo tối thiểu quyền và có thể drill-down bằng quyền duyệt; tránh lộ chat nhạy cảm/cá nhân.

Danh mục KPI/định nghĩa chi tiết và luận điểm R&D/CEP nằm trong **Vision**, không tạo duplicate metric formula giữa hai tài liệu. Quy tắc cuối cùng được compile thành `metric_registry` có version.

---

## 23. Kiến trúc repo và deliverables tối thiểu (đề xuất)

```text
/apps
  /teacher-copilot
  /manager-dashboard
  /founder-dashboard
/services
  /identity
  /messaging-adapter
  /student-lifecycle
  /work-orchestrator
  /qaqc
  /wu-ledger
  /shift
  /payroll
  /analytics
/packages
  /domain-contracts
  /business-rules
  /events-schema
  /permissions
  /shared-ui
/docs
  /official-sources
  /context
  /domain-architecture
  /vision
  /module-specs
  /decision-registry
/tests
  /synthetic-fixtures
  /contract-tests
  /parity-tests
  /regression-tests
```

Ưu tiên **modular monolith hoặc kiến trúc module chung data contracts** ở giai đoạn đầu, không cần microservices phân tán. Repo là gợi ý, không phụ thuộc stack/IDE. Những thư mục chưa cần triển khai nên chỉ có interface/contracts, không lấp đầy bằng placeholder giả như chức năng đã hoàn thiện.

---

## 24. Data migration của hồ sơ học viên — bắt buộc chạy như một dự án riêng

### 24.1. Quy trình

1. Đóng dấu file gốc + hash, thời điểm xuất, source owner; backup và hạn chế quyền.
2. Đọc 6 sheet; phân loại input trực tiếp vs formula cached vs tính toán volatile (TODAY). Ghi schema thật theo package sheet.
3. Xây staging `legacy_course_record`; không sửa/chỉnh nguồn gốc trên đường ingest.
4. Định nghĩa quy tắc phân biệt CODE đã cấp sẵn và hồ sơ thực; tách first registration vs renewal.
5. Match identity trên nhiều khóa có trọng số, xuất `merge_candidates`; **không auto merge** một cách không thể hoàn tác.
6. Tạo student, contact, enrollment cycles, course entitlement, 0–9+ pause episodes (schema không giới hạn 9), adjustments, reminder history.
7. Đối chiếu ngẫu nhiên và các ca bất thường: active, expired, pending, overlapping pause, vô thời hạn, CODE trùng package, note ngoại lệ.
8. Snapshot toàn bộ số trạng thái và các danh sách ED sắp đến; cân bằng theo ngày as-of, theo package và registration kind.
9. Chạy chế độ read-only; manager ký nghiệm thu parity trước khi cho ghi chính thức.
10. Chỉ khi cutover mới cho phép sửa quyền lợi trong Student Lifecycle Service; tạo feed ngược Sheet nếu cần mà có quy tắc một chiều.

### 24.2. Tiêu chí nghiệm thu

- 100% dòng source có ingestion status hoặc lỗi rõ, không silently drop.
- 100% entitlement quan trọng có source ref và chính sách applied.
- Unique key không làm mất lịch sử 20W/12W/8W có trùng code.
- Không gửi nhắc hết hạn/bảo lưu tự động trong quá trình shadow.
- Không có dữ liệu PII được ghi vào sample logs hoặc prompt gửi qua người không đủ quyền.
- Snapshot end-date/remaining-days không lệch ở các case đã được manager xác nhận; mọi lệch còn lại được nêu riêng để quyết định, không yêu cầu 0 discrepancy ở những hàng nguồn đã lỗi hoặc chưa thể giải thích.

---

## 25. Đầu ra mà coding agent phải giao trước khi code tính năng lớn

- `DOMAIN_GLOSSARY.md`: thuật ngữ chuẩn, định nghĩa, ranh giới, enum.
- `SOURCE_REGISTRY.yaml`: văn kiện, hiệu lực, phạm vi, hash, conflict.
- `ERD.md` + migration SQL: ID bền vững; lưu relationship và ownership.
- `EVENT_CONTRACTS.json`: event schema, idempotency và các version.
- `DATA_LINEAGE.md`: nguồn → transform → fact → metric → dashboard.
- `PERMISSIONS_MATRIX.md`: quyền xem, sửa, phê duyệt, audit PII.
- `STATE_MACHINES.md`: case/task/report/WU/shift/entitlement/payroll.
- `LEGACY_MAPPING_STUDENT_PROFILE.md`: mapping sáu sheet và chiến lược xử lý CODE trùng package.
- `LEGACY_MAPPING_SHIFT_PAYROLL.md`: ánh xạ Sheets → code và danh sách formula parity.
- `DECISION_LOG.md`: mọi quy tắc chưa chốt, ai duyệt, ngày hiệu lực.
- `CONTRACT_TESTS.md`: ≥26 acceptance cases ở chương 21 với input/output đã phê duyệt.
- `MIGRATION_RECONCILIATION_REPORT.md`: chênh lệch, lỗi nguồn, tỷ lệ coverage.
- `DASHBOARD_METRIC_CATALOG.md`: định nghĩa KPI và readiness theo Vision.

**Definition of Done:** Một module không được gọi là sẵn sàng production chỉ vì UI chạy. Nó phải thỏa quyền, dữ liệu đúng grain, idempotency, phiên bản chính sách, audit trail, coverage và được người vận hành ký nghiệm thu theo phạm vi.

---

## 26. Nguyên tắc cuối cùng dành cho tất cả AI coding agents

1. Đọc **Vision** để hiểu tại sao phát triển, **Domain Architecture** để biết những điều không được làm sai, **Official Sources** để biết chính sách có hiệu lực, rồi mới đọc **Module Spec** để xây chức năng cụ thể.
2. Không làm “tool” khiến GV phải nhập lại những dữ liệu hệ thống đã có; cắt giảm thời gian, thao tác, ma sát và case khó bị tồn đọng.
3. Không tự biến một bản dịch thuật từ PDF thành luật mới, không giả vờ có nguồn dữ liệu đang thiếu.
4. Không chạy lương/quyền lợi thật bằng code vừa prototype; cần parity và approval.
5. Không bóp méo grain để tạo chart đẹp: mỗi số phải có định nghĩa, nguồn và khả năng truy xuất.
6. Không dùng dữ liệu học viên nhạy cảm cho demo, R&D/marketing định danh hoặc gửi sang AI mà không có kiểm soát.
7. Không chấm lỗi chuyên môn từ video chưa xem hoặc kết luận GV sai hành vi từ telemetry không đủ.
8. Khi có mâu thuẫn, báo rõ `rule_conflict`; khi thiếu dữ liệu, ghi thiếu; khi cần quyết định, chuyển đúng người.
9. Cấu trúc chung phải có thể phát triển dần: Copilot trước, QAQC/Student Lifecycle/Shift/Payroll sau, nhưng **không dựng bốn nguồn sự thật cạnh tranh**.
10. Hệ thống thành công khi nâng chất lượng học viên và năng lực vận hành, **không phải khi tăng số dashboard, số AI prompts hoặc số lines of code**.

---

**Kết thúc tài liệu DOMAIN.** Toàn bộ KPI đích, quyết định ưu tiên và logic tạo giá trị xuyên bộ phận được diễn giải trong `THAY_MINH_PIANO_VISION_UNIFIED_OPERATING_SYSTEM_V1_0.md`. Khi bản Vision thay đổi, phải cập nhật Decision Registry; không tự ghi đè rules tại tài liệu này.
