# THẦY MINH PIANO — SHIFT MANAGER & WU/PAYROLL BRIDGE
## ĐẶC TẢ KỸ THUẬT CHUYỂN ĐỔI GOOGLE SHEETS → ỨNG DỤNG VIBE-CODE
### AS-IS reverse engineering · TO-BE architecture · Business rule engine · Formula trace · Acceptance tests

> **Loại văn kiện:** Technical implementation specification + business-logic migration contract.  
> **Phiên bản:** 2.0 — 17/11/2026.  
> **Trạng thái:** **BẢN ĐẶC TẢ KỸ THUẬT ĐỂ PHÁT TRIỂN, CHƯA PHẢI CHÍNH SÁCH LƯƠNG SỬA ĐỔI ĐƯỢC BAN HÀNH**.  
> **Workbook nguồn chủ đạo:** `Đăng ký ca - Team GV sửa bài Piano online (2026) (1)(2)(1).xlsx` (bản người dùng tải lên cuối cùng).  
> **Đơn vị quản trị:** Phòng Đào tạo Piano Online — Thầy Minh Piano / Kim Lân Music.  
> **Đối tượng đọc:** AI coding agent, backend/frontend developer, QA engineer, quản lý phòng sửa bài, founder.  
> **Phạm vi migration được soi sâu:** các sheet tháng **11/2026, 12/2026**, `NHẬT KÝ WU`, `PHIẾU LƯƠNG`, `CHÍNH SÁCH` và các nguồn phụ trợ. Lịch sử tháng 1–10/2026 thuộc cấu trúc cũ, không áp dụng hồi tố quy tắc mới.  
> **Tuyệt đối không:** gửi lương thật, tự sửa WU, tự kích hoạt hệ số mới, tự tính lại các kỳ đã chốt hay thay thế nguồn dữ liệu production chỉ vì code đã chạy được.

---

# PHẦN A — ĐỌC TRƯỚC KHI VIẾT DÒNG CODE ĐẦU TIÊN

## 1. Tuyên ngôn nhiệm vụ

Mục tiêu **không phải** biến Excel hiện tại thành một website trông giống Excel. Mục tiêu là **thay thế ma sát của Google Sheets bằng trải nghiệm làm việc tối giản, nhưng bảo tồn các business invariants đã được chứng minh**, đồng thời kết nối dữ liệu chuẩn với AI Copilot, QAQC và Payroll trong một Operating System tương lai.

**Bốn nhóm giá trị sản phẩm:**

1. **Giảm thời gian:** GV đăng ký giờ theo click/tick, quản lý điều phối và nghiệm thu nhanh, kế toán đọc báo cáo có nguồn.
2. **Giảm thao tác:** GV **không nhập** `x1.0`, `x1.5`, `x2.0`...; hệ thống tự tính theo **khung ca + thời điểm + giờ hợp lệ + rule version**. Không copy WU giữa nhiều bảng.
3. **Giảm ma sát và sai sót:** không cần nhớ threshold 30h, không sửa tay mã hệ số, không nhầm hàng/cột, không để thiếu dữ liệu bị coi là số 0.
4. **Giảm công việc bị bỏ sót:** có dấu hiệu thiếu người trực, pending WU, hàng đợi check trình độ chưa nhận, ngoại lệ chưa đối soát. Mở rộng theo dữ liệu thật, không biến mọi cảnh báo thành một pop-up.

**Hai hàng rào nghiệm thu:** (i) chất lượng/sự công bằng và tính đúng của số giờ–WU–lương không xấu đi; (ii) chi phí vận hành thực tế của công cụ có lợi so với quy trình cũ. Không tối ưu số lần click bằng cách xóa bước phê duyệt có ý nghĩa pháp lý/quản trị.

## 2. Quy ước chứng cứ — cực kỳ quan trọng

Mọi mệnh đề trong đặc tả thuộc **một trong bốn nhóm**:

| Nhãn | Ý nghĩa | Được chuyển thẳng thành production code? |
|---|---|---|
| **[OBSERVED-XLSX]** | Đã trực tiếp kiểm tra ô, công thức hoặc cached value trong workbook mới nhất. | Chỉ khi là hành vi nghiệp vụ đúng, không phải lỗi/lối tắt của Sheets. |
| **[OFFICIAL]** | Được ghi trong chính sách lương/SOP/nội quy có hiệu lực. | Có, trong phạm vi hiệu lực; cần nguồn và version. |
| **[DECIDED-NEEDS-PUBLICATION]** | Chủ hệ thống đã chốt/nhắc trong hội thoại nhưng văn kiện PDF hoặc mã nguồn chưa cập nhật đồng bộ. | Xây chế độ thử nghiệm/feature flag; **không tự bật tính tiền chính thức**. |
| **[PROPOSED] / [UNRESOLVED]** | Kiến trúc tối ưu hoặc quyết định chưa có đủ căn cứ. | Được xây dưới dạng cấu hình/prototype; không mặc định thành quy định. |

Các quyết định liên quan tiền lương phải có `policy_version`, `effective_from`, `approved_by`, `approved_at`, `source_document` và chỉ có hiệu lực từ mốc phê duyệt. **Không áp dụng hồi tố chỉ dựa trên ngày một file được upload.**

## 3. Mẫu nguồn / tính nguyên vẹn

- Bản Excel tải lên cuối cùng trùng **bit-for-bit** với bản Excel được gửi ở lượt ngay trước: tên file khác, nội dung nhị phân giống hệt; dùng **một** bản làm baseline, tránh tạo hai nguồn đối chiếu giả.
- Workbook được xuất từ Google Sheets: sheet gốc như `Tháng 11/2026` hiển thị trong XLSX thành `Tháng 112026` vì quy tắc tên tab Excel. Các công thức còn giữ chuỗi tên Google Sheets có dấu `/`; **không được lấy tên đã biến đổi của Excel để hardcode trên Google Sheets live**.
- Một số công thức `FILTER/LET/ARRAYFORMULA/IMPORTRANGE` được đóng gói `__xludf.DUMMYFUNCTION` khi xuất XLSX. **DUMMYFUNCTION không phải business logic và không được sao chép vào backend**. Cần phục nguyên biểu thức Google Sheets bên trong wrapper hoặc chuyển từ ý nghĩa nghiệp vụ.
- Workbook có **cached values**, có chỗ đã lỗi, có chỗ chưa recalc. Cached value là *bằng chứng về trạng thái tại thời điểm export*, không phải bảo đảm phép tính tương lai. Trước khi khóa payroll phải đối chiếu Google Sheets live + Snapshot QAQC đã khóa.
- Source code Google Apps Script chọn ngẫu nhiên giáo viên Check trình độ **không nằm trong XLSX**. Vị trí ô tham chiếu và kết quả phân công nhìn thấy, nhưng **thuật toán script không thể được xác nhận chỉ từ workbook**.

## 4. Sơ đồ vị trí trong hệ điều hành tương lai

```mermaid
flowchart LR
    GV[Giáo viên] --> SM[SHIFT MANAGER\nĐăng ký & giờ hợp lệ]
    SM --> SLOT[(ShiftSlot / Attendance)]
    Pancake[Pancake / hội thoại] --> Copilot[AI Teaching Copilot]
    Copilot --> TASK[(Task / case evidence)]
    TASK --> QA[QAQC Engine]
    QA --> WU[(WU Ledger\nĐã nghiệm thu)]
    SLOT --> Pay[Payroll Engine]
    WU --> Pay
    Policy[(Policy Registry\nPhiên bản & hiệu lực)] --> SM
    Policy --> Pay
    Pay --> Slip[Phiếu lương]
    SLOT --> Dashboard[Manager Dashboard]
    WU --> Dashboard
    Pay --> Dashboard
    CRM[Hồ sơ học viên] --> Copilot
```

**Nguồn sự thật trong giai đoạn chuyển tiếp:** Google Sheets vẫn là nguồn chính thức của đăng ký/giờ, WU và tính lương cho tới khi quản lý **ký nghiệm thu chuyển nguồn**; ứng dụng mới đọc và so sánh trước, không ghi đè nguồn cũ. Sau cutover, `Shift Manager` sở hữu lịch–giờ, `WU Ledger` sở hữu nghiệm thu, `Payroll` sở hữu phép tính và kỳ lương. Copilot không được tự phê duyệt lương/WU.

---

# PHẦN B — TỪ ĐIỂN DOMAIN VÀ BẤT BIẾN NGHIỆP VỤ

## 5. Các thực thể không được đánh đồng

| Thuật ngữ | Định nghĩa canonical | Các nhầm lẫn phải chặn |
|---|---|---|
| **Teacher** | Nhân sự có ID nội bộ bất biến; nhiều tên viết tắt, tên Pancake, tên pháp lý. | Tên viết tắt/hàng trong Sheets ≠ `teacher_id`. |
| **Scheduling week** | Tuần nghiệp vụ Thứ Hai → Chủ Nhật theo ngày sở hữu khối WEEK; có thể vắt qua tháng/năm. | Không chia lại tuần vào ngày cuối tháng. |
| **Operational day** | Ngày đang được trình bày trên một cột ngày của bảng đăng ký. | Ca Khuya `00–03` có thể nằm ở ngày lịch kế tiếp; không đổi chủ sở hữu ca khi import. |
| **Hour slot** | Một vị trí một giờ trong lưới (ví dụ 16–17), chưa phải bằng chứng giờ đã làm. | Tick ≠ giờ thực tế đã xác minh. |
| **Shift bucket** | Sáng/Trưa/Chiều/Tối/Khuya; nhóm để tính hiệu suất riêng. | Một ngày không phải một ca; 2 khung ca không gộp thành một. |
| **Split shift** | Các giờ **không liên tiếp** trong **cùng** khung ca; được cộng gộp. | Không tự buộc liên tiếp. |
| **Registration** | Lời đăng ký dự định của GV, có trạng thái draft/được chốt. | Không tự coi là attendance. |
| **Attendance** | Giờ làm thực tế có chứng cứ và được xác nhận. | Không trả lương theo các tick nếu GV vắng. |
| **Work Unit (WU)** | Đơn vị trọng số cho tác vụ **đủ điều kiện và đạt QAQC**. | Một ảnh, clip, tin nhắn hoặc request chưa hoàn tất không phải một WU. |
| **WU bucket** | Tổng WU đã nghiệm thu của một GV × ngày × khung ca. | Ô trống ≠ WU=0. |
| **Performance** | WU đạt/giờ làm hợp lệ của **từng ca**. | Không phải trung bình cộng tất cả ca trong ngày. |
| **Hourly rate** | Đơn giá theo bậc WU/giờ của ca. | Không phải giá cố định trên một WU. |
| **Hour multiplier** | Hệ số ưu đãi của một giờ theo chính sách hiệu lực. | Không phải đơn giá WU/giờ hoặc hệ số rank. |
| **Rank multiplier** | Trainee 0.85, Junior 1.00, Senior 1.20 theo chính sách hiện hành. | Không phải x1.25 dù đã từng được thảo luận. |
| **Payroll period** | Kỳ lương 01 → cuối tháng; nhận phần ngày nằm trong kỳ theo quy tắc tuần sở hữu. | Một tuần cắt qua tháng không làm mất thưởng hay tính lặp. |
| **Approved adjustment** | Khoản cộng/trừ quản lý/kế toán duyệt có chứng cứ. | Không ghi sửa trực tiếp tổng lương không có audit log. |

## 6. Những bất biến phải test tự động

1. **Mỗi teacher là một ID**, mọi tên hiển thị chỉ là alias theo thời gian; không dùng số thứ tự dòng làm định danh lâu dài.
2. **Một giờ đăng ký không đồng nghĩa một giờ được trả lương**. Tách `planned`, `confirmed`, `rejected`, `cancelled`.
3. **Mỗi ca tối thiểu 2 giờ đăng ký**, các giờ có thể không liên tiếp; vi phạm có thể lưu *draft*, không được công bố thành lịch hợp lệ nếu không có ngoại lệ được duyệt.
4. **Ca sáng, trưa, chiều, tối, khuya tính riêng** dù cùng GV làm liên tục qua ranh giới ca.
5. **Một buổi có 0 WU** có ý nghĩa khác với **chưa nhập WU**. Ngày đã nghiệm thu phải ghi 0 vào mọi bucket rỗng, kể cả ca 0 giờ + 0 WU.
6. **Số giờ WU/giờ không được tính khi dữ liệu chưa nghiệm thu**; hôm nay và tuần chưa kết thúc không được trả số lương cuối cùng giả định.
7. **Quy tắc hệ số giờ không thay đổi đơn giá hiệu suất ca**; hai đại lượng được tính độc lập.
8. **Ngưỡng 30h không hồi tố** (theo phiên bản quy tắc mới đang dự thảo): phần giờ vượt mới được cộng hệ số; cần sắp giờ theo thời gian nghiệp vụ.
9. **Không tính trùng WU** khi một phiên có nhiều media, nhiều ảnh hoặc bị nộp report lặp.
10. **Không trộn WU theo ngày nộp report** khi công việc thuộc ca trước: WU theo ngày/ca thực hiện hợp lệ.
11. **Không gán tình trạng lỗi QAQC vào nhân sự khi chỉ thiếu chứng cứ RC**: lỗi chứng cứ và lỗi sư phạm là hai nhóm khác nhau.
12. **Không sửa ngầm dữ liệu đã khóa**, kể cả để “sửa lại cho đẹp”; mọi correction là bản ghi điều chỉnh có người duyệt.
13. **Phần mềm mới phải có chế độ so sánh số tiền tới cấp đồng** với các kỳ Sheets đã nghiệm thu; sai lệch phải có bảng giải trình.

---

# PHẦN C — REVERSE ENGINEERING WORKBOOK HIỆN TẠI (AS-IS)

## 7. Danh mục sheet thực tế

Workbook có **18 sheet**. Cấu trúc quan sát từ OOXML của file cuối:

| Sheet trong XLSX | Hiển thị | Vai trò |
|---|---|---|
| `Tháng 112026` | Hiện | 4 khối WEEK 02–29/11; bảng đăng ký, 7 bảng tính, số liệu thống kê. |
| `Tháng 122026` | Hiện | 5 khối WEEK 30/11–03/01; cùng mô hình, có W5 xuyên năm. |
| `NHẬT KÝ WU` | Hiện | Giao diện **nhập WU bằng tay duy nhất** sau audit, đối soát giờ/ca. |
| `PHIẾU LƯƠNG` | Hiện | Lựa chọn GV/kỳ/rank, tổng các ngày và tuần, cộng/trừ, xuất phiếu. |
| `CHÍNH SÁCH` | Hiện | Bảng ngưỡng WU, rank, trọng số WU, threshold 30h. |
| `CÔNG CỤ` | Hiện | Danh mục tài nguyên/đường dẫn và quyền công cụ cho GV. |
| `Sổ cái Audit` | Hiện | Dữ liệu audit tham khảo/đối soát, **không đồng nhất với Nhật ký WU đã nhập**. |
| `DS check trình độ thành công` | Ẩn | Theo dõi kết quả check/chốt đăng ký; có `IMPORTRANGE`/`DUMMYFUNCTION`. |
| Tháng 1–10/2026 | Ẩn | Lịch sử và cấu trúc tiền nhiệm; có các tháng WEEK4/WEEK5. |

**Không tự áp chính sách mới cho tháng lịch sử.** Khi import dữ liệu cũ phải gắn `legacy_policy_version` và giữ tính bất biến các phiếu đã phát hành. `Sổ cái Audit`/`DS check trình độ` là nguồn có thể được đồng bộ về sau, không tự suy là đã đúng chuẩn normalization.

## 8. Kiến trúc một tab THÁNG

Một tab tháng gồm **ba phần nghiệp vụ** cộng các bảng trung gian:

1. **Phần 1 — Lịch:** GV tự điền mã hệ số tại từng ô giờ trong lưới tuần; cột phụ tính mật độ và phân công check trình độ.
2. **Phần 2 — Thống kê tuần:** tổng giờ theo mã, giờ quy đổi, WU, WU/giờ, check trình độ, top theo hiệu suất/giờ, các bảng tổng hợp.
3. **Phần 3 — 7 bảng tính backend:** nhận giờ/ca và WU, suy ra WU/giờ, đơn giá, lương cơ bản, hiệu suất tuần, thưởng hệ số và kết quả cấp tuần.

**Chiều cao cơ học:** `38 hàng / WEEK`; khối tuần `w=0,1,2,3,4` có hàng ngày nguồn `4+38w`, tên GV `5+38w`, ô giờ từ `6+38w` đến `25+38w`; dữ liệu GV trong các bảng tổng hợp từ `6+38w` đến `17+38w`. Một ngày có **12 vị trí GV cố định** trong cấu trúc hiện tại. Đừng bê ràng buộc “12 người và 38 hàng” vào database.

| Tháng/khối WEEK | Thứ Hai | Chủ Nhật | Hàng GV đầu ở các bảng |
|---|---|---|---:|
| 11/2026 — W1 | 02/11/2026 | 08/11/2026 | 6 |
| 11/2026 — W2 | 09/11/2026 | 15/11/2026 | 44 |
| 11/2026 — W3 | 16/11/2026 | 22/11/2026 | 82 |
| 11/2026 — W4 | 23/11/2026 | 29/11/2026 | 120 |
| 12/2026 — W1 | 30/11/2026 | 06/12/2026 | 6 |
| 12/2026 — W2 | 07/12/2026 | 13/12/2026 | 44 |
| 12/2026 — W3 | 14/12/2026 | 20/12/2026 | 82 |
| 12/2026 — W4 | 21/12/2026 | 27/12/2026 | 120 |
| 12/2026 — W5 | 28/12/2026 | 03/01/2027 | 158 |

**Lý do của “tuần thuộc tháng nào”:** Hệ thống tính lương và Nhật ký phải tra được toàn bộ 7 ngày liền nhau, kể cả tuần xuyên tháng. `PHIẾU LƯƠNG!K16` định vị tab bằng **ngày thứ Năm của tuần**, không đơn giản dùng tháng của ngày đang tính. Cách mới lưu `week_start_date` (Monday) làm khóa chính nghiệp vụ, `week_end_date` (Sunday), không phụ thuộc tab tháng.

## 9. Giải phẫu lưới 7 ngày × 5 ca

Mỗi ngày chiếm **16 cột**, bao gồm **12 cột GV** và 4 cột phụ. Thứ tự:

| Ngày | 12 cột GV | Cột chỉ định GV Check | Số GV đang trực | Số GV cần | Cảnh báo |
|---|---|---|---|---|---|
| Mon | C:N | O | P | Q | R |
| Tue | S:AD | AE | AF | AG | AH |
| Wed | AI:AT | AU | AV | AW | AX |
| Thu | AY:BJ | BK | BL | BM | BN |
| Fri | BO:BZ | CA | CB | CC | CD |
| Sat | CE:CP | CQ | CR | CS | CT |
| Sun | CU:DF | DG | DH | DI | DJ |

Trong mỗi khối WEEK, 19 slot giờ/ngày được chia:

| Ca | Hàng tương đối từ `6+38w` | Giờ hiển thị trên lưới | Số slot khả dụng |
|---|---|---|---:|
| Sáng | 0–3 | 08:00–12:00 | 4 |
| Nghỉ trưa | 4 | Không đăng ký | — |
| Trưa | 5–8 | 12:00–16:00 | 4 |
| **Chiều** | **9–12** | **16:00–20:00** | **4** |
| Tối | 13–16 | 20:00–00:00 | 4 |
| Khuya | 17–19 | 00:00–03:00 | 3 |

Một ô đăng ký hiện là chuỗi **`x1.0` / `x1.5` / `x2.0` / `x2.5` / `x3.0`**, nên GV phải nhớ mã đúng, quản lý phải sửa nếu hệ số hoặc trình tự vượt ngưỡng không khớp. Đây là **ma sát số một cần loại bỏ**.

**Chú ý ca Khuya:** cột `MON` chứa các hàng 23:00–00:00, 00:00–01:00, 01:00–02:00, 02:00–03:00. Trên đồng hồ thực, giờ sau 00:00 thường thuộc ngày lịch tiếp theo. Cần lưu hai trường `operational_date` và `actual_start_at` thay vì vứt bỏ cấu trúc nghiệp vụ hiện tại. Quy tắc xác định một đêm Chủ Nhật chuyển sang tuần mới **cần được quản lý chốt cụ thể trước khi xuất lương qua ranh giới tuần**.

### 9.1. Công thức trực tiếp trong lưới

- `Tháng 112026!C26`: `COUNTIF(C6:C25,"x1.0")` → đếm số giờ gắn hệ số 1.0.
- `C27` tương tự `"x1.5"`; `C28/C29/C30` lần lượt x2.0/x2.5/x3.0.
- `C31`: `SUM(C26,C27*1.5,C28*2,C29*2.5,C30*3)` → tổng **giờ quy đổi**, không phải giờ thực tế.
- `C33`: `COUNTA(C6:C9)` → tổng giờ đăng ký Ca Sáng; `C34` Trưa; `C35` Chiều; `C36` Tối; `C37` Khuya.
- `P82`: `COUNTA(C82:N82)` → số GV có ô đăng ký tại giờ cụ thể.
- `R82`: `IF(P82=0,"!","")` → cảnh báo không có người ở một slot; các ô cảnh báo khác phụ thuộc cấu hình cụ thể.

**Nguy cơ [OBSERVED-XLSX]:** `COUNTA` đếm **bất kỳ** nội dung không trống nào, trong khi `COUNTIF(...,"x1.0")` chỉ đếm mã chuẩn. Nếu GV lỡ nhập `x 1.5`, `yes` hoặc dấu `x`, một slot có thể bị tính vào **giờ thực tế/độ phủ** nhưng **không nằm trong bất kỳ hệ số nào**. Ứng dụng phải chỉ lưu `selected:boolean` + `time_slot_id`; không cần parse text tự do để đếm giờ.

### 9.2. Vấn đề khả dụng thực tế

- GV phải **gõ đúng mã hệ số**, khiến việc đăng ký ca phụ thuộc hiểu biết chính sách lương.
- “Hiển thị x1.5” trong một ô chưa chứng minh đó là **giờ làm hợp lệ**, chỉ là lựa chọn của người nhập hoặc người chỉnh.
- Với ca gãy, `COUNTA` giúp gộp giờ không liền nhau, nhưng không ngăn GV đăng ký chỉ 1 giờ/khung ca.
- Trách nhiệm Check trình độ xuất hiện tại các cột O/AE/... nhưng script chọn người là hệ thống bên ngoài không xuất đầy đủ trong file.
- Công thức tham chiếu cố định 12 vị trí; thêm người có thể buộc nhân bản/đổi khoảng hàng/cột rất nhiều.

## 10. Hệ số 5 mức được tính như thế nào — các bảng nguồn

`DP:DT` của một GV mỗi tuần cộng giờ theo từng mã từ **7 cột ngày**. Ví dụ `DP82 = SUM(C102,S102,AI102,AY102,BO102,CE102,CU102)`; `DQ82` đọc hàng 103; `DR82` hàng 104; `DS82` hàng 105; `DT82` hàng 106.

| Cột | Giải thích |
|---|---|
| `DP` | Giờ x1.0 |
| `DQ` | Giờ x1.5 |
| `DR` | Giờ x2.0 |
| `DS` | Giờ x2.5 |
| `DT` | Giờ x3.0 |
| `DU` | Cảnh báo logic ngưỡng giờ, **hiện còn dùng giả định cũ** |
| `DV` | Tên GV |
| `DW` | Tổng giờ thực tế đếm theo mã = SUM(DP:DT) |
| `DX` | Tổng giờ quy đổi có hệ số = DW + 0.5×DQ + 1×DR + 1.5×DS + 2×DT |
| `DY` | **Giờ thưởng quy đổi** = DX − DW |

**Lý do nghiệp vụ:** tách giờ công **thực tế** với giờ công **quy đổi ưu đãi** để tính khoản thưởng. Đây là thiết kế hợp lý nhưng hiện sử dụng hệ số do GV nhập tay; trong app nên tính hệ số theo `slot + confirmed attendance + policy`, sau đó mới nhóm giờ tương ứng.

## 11. Lỗ hổng hiện tại của bộ cảnh báo ngưỡng 30h

Công thức `DU82` trong workbook:

```gs
IF(
  SUM(DP82:DT82)=0, "",
  IF(AND(DP82<'CHÍNH SÁCH'!$D$4,DQ82>0), "!",
     IF(AND(DP82>'CHÍNH SÁCH'!$D$4,SUM(DQ82:DT82)=0), "!", "✅")
  )
)
```

**Giải thích từng nhánh:**

1. `SUM(DP:DT)=0` → chưa có giờ mã hợp lệ, không cần kiểm tra.
2. `DP < 30 AND DQ > 0` → đánh `!` nếu có giờ x1.5 trước khi đủ 30 **giờ x1.0**.
3. `DP > 30 AND SUM(DQ:DT)=0` → đánh `!` nếu nhiều hơn 30 giờ x1.0 mà không có giờ hệ số tăng.
4. Trường hợp còn lại `✅`.

**Tại sao sai với quy tắc Ca Chiều mới?** Vì **x1.5 Ca Chiều là hợp lệ ngay từ giờ đầu**, nên một GV có 20 giờ x1.0 và 4 giờ Ca Chiều x1.5 vẫn bị DU gắn `!`, dù tổng mới 24 giờ. Ngoài ra DP không bao gồm các giờ x1.5 Ca Chiều, nên không thể lấy `DP` làm số giờ tích lũy để xác định đã đi qua 30 giờ thực sự hay chưa.

**Bằng chứng trong file [OBSERVED-XLSX]:** Tuần 16–22/11 có **26 ô Ca Chiều nhập `x1.5`**; `DU84`, `DU86`, `DU88`, `DU89` xuất hiện dấu `!` trong khi `DQ>0` và `DP<30`. Đây là **dấu hiệu cần điều chỉnh checker**, chưa đủ căn cứ chứng minh toàn bộ sự kiện WU/lương đã tính sai.

**Quy tắc cho app:** xóa nhu cầu checker loại này bằng cách **không nhận hệ số do người dùng nhập**. Nếu slot đã đăng ký hợp lệ, ứng dụng tự suy ra tất cả hệ số, không tồn tại trạng thái “GV chọn nhầm x1.5”.

---

# PHẦN D — 7 BẢNG TÍNH TRUNG GIAN VÀ LUỒNG NGHIỆM THU WU

## 12. Tổng sơ đồ Calculation Pipeline hiện tại

```mermaid
flowchart TD
    A[GV gõ x1.0/x1.5...\nvào ô giờ] --> B[Phần 1: COUNTIF / COUNTA\nGiờ theo hệ số và 5 ca]
    B --> C[Phần 2: DP:DT, DW:DY\nGiờ thực tế / quy đổi / thưởng]
    B --> D[Bảng 1 FK:HB\nGiờ/ca]
    E[Quản lý nhập WU đạt QAQC\nNHẬT KÝ WU] --> F[Bảng 2 HC:IT\nWU/ca]
    D --> G[Bảng 3 IU:KJ\nWU/giờ từng ca]
    F --> G
    G --> H[Bảng 4 KM:MB\nĐơn giá theo ngưỡng]
    D --> I[Bảng 5 ME:OG\nTiền gốc ca/ngày]
    H --> I
    G --> J[Bảng 6 OI:OQ\nAVG ngày/tuần]
    C --> K[Bảng 7 OS:PI\nThưởng hệ số]
    J --> K
    I --> K
    K --> L[PHIẾU LƯƠNG\nTổng a + b, rank, cộng/trừ]
```

**Bảng tra đúng theo workbook 11/2026:**

| # | Vùng | Nguồn vào | Output | Vì sao cần |
|---|---|---|---|---|
| 1 | `FK:HB` | `C33:N37`, `S33:AD37`,... | Giờ theo 5 khung ca × 7 ngày × GV | Không tính tiền theo tổng giờ trộn ca. |
| 2 | `HC:IT` | Nhật ký WU | WU theo 5 ca × 7 ngày × GV | Liên kết nguồn audit vào dòng lương. |
| 3 | `IU:KJ` | Bảng 1 + 2 + ngày | WU/giờ và `x/!/rỗng/số` | Chặn lương khi giờ/WU không hợp lệ. |
| 4 | `KM:MB` | Bảng 3 + `CHÍNH SÁCH` | Đơn giá ca | Tra mức lương dựa trên hiệu suất. |
| 5 | `ME:OG` | Bảng 1 × Bảng 4 | Thu nhập gốc theo ca/ngày | Đúng ca nào tính ca đó. |
| 6 | `OI:OQ` | Bảng 1, 2, 3, ngày | Bình quân WU/giờ ngày, tuần | Theo dõi tiến độ và định giá phần giờ thưởng tuần. |
| 7 | `OS:PI` | Bảng 5 + DY + OQ | Thu nhập gốc tuần, thưởng giờ, tổng | Tính hệ số thời lượng tuần. |

Các bảng 1–7 **không phải 7 bảng độc lập để người dùng nhập**. Chúng là các bước trung gian của một phép tính tổng, và ứng dụng mới có thể gom logic bằng services/queries, miễn là vẫn cho phép truy vết từng bước.

## 13. Bảng 1 — Giờ theo ca, và vì sao cần `TRANSPOSE`

- Ví dụ `Tháng 112026!FL82`: `TRANSPOSE(C109:N113)`.
- Vùng nguồn C109:N113 có **5 hàng ca × 12 cột giáo viên**; chuyển vị thành **12 hàng giáo viên × 5 cột ca**, thuận tiện ghép với hàng GV cố định ở các bảng sau.
- `FQ82 = SUM(FL82:FP82)`: tổng giờ thứ Hai của GV đang xét.
- Tương tự, `FR:FV` = thứ Ba, `FX:GB` = thứ Tư, `GD:GH` = thứ Năm, `GJ:GN` = thứ Sáu, `GP:GT` = thứ Bảy, `GV:GZ` = Chủ Nhật. Cứ 5 cột có một cột tổng ngày.
- `HB82 = FQ82+FW82+GC82+GI82+GO82+GU82+HA82`: tổng giờ thực tế tuần.

**Bất biến:** `HB[teacher, week]` phải bằng `DW[teacher, week]` nếu **mọi ô nhập đều là token hợp lệ** và không có lệch lịch/hàng. Nếu `COUNTA` đếm chuỗi lạ còn `COUNTIF` không đếm, hai tổng có thể lệch. Đây là test nhập liệu quan trọng khi migration.

**Trong app:** `SELECT teacher_id, operational_date, shift_type, COUNT(confirmed_slot_id)` từ dữ liệu đã xác nhận; không cần TRANSPOSE hay một danh sách 12 hàng vật lý.

## 14. NHẬT KÝ WU — nguồn nhập thủ công của quản lý

### 14.1. Cấu trúc theo tuần

- Mỗi tuần trong `NHẬT KÝ WU` cách **15 hàng**, với các mốc thứ Hai tại `C4`, `C19`, `C34`, `C49`, `C64`...
- 12 GV trong tuần nằm lần lượt `B5:B16`, `B20:B31`, `B35:B46`...
- Mỗi GV có **35 ô WU/tuần** = 7 ngày × 5 khung ca; có cột ngăn cách giữa các nhóm ngày.
- Cụm nhập WU theo ngày: `C:G` (Mon), `I:M` (Tue), `O:S` (Wed), `U:Y` (Thu), `AA:AE` (Fri), `AG:AK` (Sat), `AM:AQ` (Sun).
- `AS` xác định tab sở hữu tuần, `AT` tìm hàng nguồn, `AW:BM` đọc số giờ, `CO:EC` đọc kết quả WU/giờ đối soát.

### 14.2. Nguồn tên GV / WEEK

`NHẬT KÝ WU!B5` dùng `LET`:

1. Lấy `d = $C4+3` (ngày thứ Năm của tuần).
2. Tạo tên tab từ **tháng/năm của thứ Năm**.
3. Xác định hàng đầu tuần theo nhóm 7 ngày trong tháng.
4. Đọc 12 tên từ hàng tương ứng, `TRANSPOSE` thành danh sách dọc.

**Lý do:** tuần từ 30/11–06/12 nằm ở tab tháng 12, không thể luôn đọc tháng của thứ Hai. Đây là một công thức xử lý tuần xuyên tháng đáng giữ về *ngữ nghĩa*, nhưng nên thay `INDEX/INDIRECT` bằng `week_start_date` và `teacher_id`.

### 14.3. Truy vết từ Nhật ký vào Bảng 2

`Tháng 112026!HD82` có cấu trúc:

```gs
LET(
  ngayMon, INDEX($HD$4:$HD$245,1+38*QUOTIENT(ROW()-6,38)),
  hangTuan, IFERROR(MATCH(ngayMon,'NHẬT KÝ WU'!$C$1:$C$3500,0),0),
  hangGV, hangTuan+1+MOD(ROW()-6,38),
  cotWU, 3+COLUMN()-COLUMN($HD$6),
  diaChi, "'NHẬT KÝ WU'!"&ADDRESS(hangGV,cotWU,4),
  IF(hangTuan=0,"⚠ Lệch tuần",
    IF(ISBLANK(INDIRECT(diaChi)),"",INDIRECT(diaChi))
  )
)
```

**Ý nghĩa từng dòng:**

1. `ngayMon` tìm ngày Monday ở header của tuần hiện hành bằng phép chia theo chu kỳ 38 hàng.
2. `hangTuan` tìm Monday đó ở toàn bộ Nhật ký; trả **0 cảnh báo** nếu không thấy, không đoán ngày khác.
3. `hangGV` dịch xuống đúng GV theo vị trí tương đối trong khối 38 hàng.
4. `cotWU` dịch ngang theo vị trí tác vụ/ca đang được tính; ở dải này, mỗi cột tương ứng một ca.
5. `diaChi` xây địa chỉ của ô WU nguồn.
6. Nếu không tìm tuần: `⚠ Lệch tuần`; nếu ô nguồn **thật sự trống**: trả `""`; nếu là **0**: trả **0**. Phân biệt hai trạng thái này là ràng buộc quan trọng đối với payroll.

**Rủi ro:** thuật toán đang ngầm giả định thứ tự 12 người trong Nhật ký **đúng bằng thứ tự 12 người trong tab tháng**; sai hàng gây gán nhầm WU của người này sang người khác dù các phép SUM vẫn chạy. Trong app, phép ghép phải qua `(teacher_id, operational_date, shift_type)`; nếu thiếu định danh phải gắn `UNRESOLVED_IDENTITY`, tuyệt đối không suy theo thứ tự dòng.

### 14.4. Nguyên tắc đóng ngày/tuần

- **Ngày chưa nghiệm thu:** `wu_value=NULL`, không được tự điền 0.
- **Ngày đã hoàn tất:** quản lý **phải nhập `0` cho tất cả bucket không phát sinh tác vụ**, kể cả `confirmed_hours=0`, trước khi khóa.
- **Có giờ nhưng 0 WU đã xác nhận:** là trạng thái bất thường cần xem lý do (vi phạm, không có việc, không đạt QAQC...), không mặc định bỏ qua.
- **Không có giờ nhưng WU>0:** có khả năng lệch ca, ngoại lệ được duyệt, hoặc sai nhập. Không tự tính lương/ghi WU về 0.
- **Nhật ký WU chưa khóa:** không được gọi tổng WU đang hiện là số WU chính thức.

**Trong app:** một transaction `close_operational_day` sẽ điền **0 explicit** cho mọi `(teacher, day, shift)` không có WU sau khi qua các bước đối soát; giữ riêng `entered_at`, `entered_by`, `reason=NO_TASK`, `period_status=CLOSED`. Thao tác này có hiệu lực trên *ngày đã khóa*, không chạy tự động cho tương lai.

## 15. Bảng 2 — Tổng WU của ca/tuần

| Ngày | 5 ca WU | Tổng WU/ngày |
|---|---|---|
| Mon | `HD:HH` | `HI` |
| Tue | `HJ:HN` | `HO` |
| Wed | `HP:HT` | `HU` |
| Thu | `HV:HZ` | `IA` |
| Fri | `IB:IF` | `IG` |
| Sat | `IH:IL` | `IM` |
| Sun | `IN:IR` | `IS` |
| Tuần | — | `IT = HI+HO+HU+IA+IG+IM+IS` |

**Cảnh báo nghiệp vụ:** công thức SUM trong Sheet có thể cho ra số dù một ô nguồn còn rỗng (vì SUM bỏ trống). Vì vậy **Bảng 3** mới là cổng chặn. Khi app thiết kế, không bao giờ lấy riêng `IT>0` làm bằng chứng cả tuần đã nghiệm thu đầy đủ.

## 16. Bảng 3 — Máy trạng thái `WU/giờ` của từng ca

Ví dụ `IV82` (ca Sáng, thứ Hai):

```gs
IF(
 INDEX($IV$4:$KJ$245,
   1+38*QUOTIENT(ROW()-6,38),
   1+6*QUOTIENT(COLUMN()-COLUMN($IV$6),6)
 ) >= $FG$1,
 "",
 IF(FL82=0,
    IF(HD82>0,"x",""),
    IF(NOT(ISNUMBER(HD82)),"!",
       IF(HD82=0,"x",HD82/FL82)
    )
 )
)
```

**Ý nghĩa từng nhánh, không được đổi thứ tự tùy tiện:**

1. `INDEX(...date...) >= TODAY` → ngày hiện tại hoặc tương lai: **chưa tính**. Nhằm tránh vừa làm được nửa ca đã bị báo chưa đủ WU/lương thấp.
2. Nếu `hours=0`: WU dương → `x` (**bất nhất: có WU mà không có giờ**); không có WU → rỗng.
3. Nếu `hours>0` nhưng WU **không phải số** (bao gồm rỗng) → `!` (**chưa nhập/nguồn sai**).
4. Nếu `hours>0` và WU được nhập đúng **0** → `x` (**có giờ nhưng 0 WU**, cần manager review).
5. Nếu `hours>0, wu>0` → số `wu/hour`.

**Đây là tính chất “khóa tính lương” của backend, không phải hiệu ứng hiển thị.** Trong app cần chuyển thành enum rõ ràng (xem phần State Machine), tuyệt đối không để một số 0 trả thay cho pending/invalid.

### 16.1. Định nghĩa canonical khác với chuỗi hiển thị Sheets

| Sheets | Enum nội bộ đề xuất | Có thể tính tiền? | Hiển thị gợi ý |
|---|---|---|---|
| `""` do ngày chưa qua | `NOT_YET_ELIGIBLE` | Không | Chưa đến kỳ đối soát |
| `""` ca 0 giờ, 0 WU | `NO_ACTIVITY` | Chỉ ghi 0 đã xác minh | 0 giờ / 0 WU |
| `!` | `WU_MISSING` | Không | Thiếu WU / cần nhập |
| `x` | `RECONCILIATION_REQUIRED` | Không | Xem lại dữ liệu |
| `loading...` | `PENDING_FINALIZATION` | Không | `loading...` |
| Số dương | `VALIDATED_PERFORMANCE` | Có sau khi khóa | WU/giờ theo ca |

**Riêng chữ `loading...` phải được giữ đúng chính tả trong các màn hình chuyển tiếp tương đương Sheets**, không đổi thành “Đang chờ” hay biến thể. Trong database nên lưu enum, không lưu nguyên chuỗi làm key máy.

## 17. Bảng 4 — Tra đơn giá hiệu suất

`CHÍNH SÁCH!B10:D15` có các hàng:

| WU/giờ thực | Đơn giá / giờ | Hàng |
|---|---:|---|
| <3 | 0 / xem xét theo ngoại lệ có xác minh | 10 |
| 3–<5 | 28.000đ | 11 |
| 5–<7 | 36.000đ | 12 |
| 7–<10 | 49.000đ | 13 |
| 10–<14 | 55.000đ | 14 |
| ≥14 | 59.000đ | 15 |

**Chi tiết nguồn dễ gây hiểu nhầm:** ô `C15` ghi “Đến 20”, nhưng công thức thực tế dùng `VLOOKUP(...,TRUE)` với ngưỡng bắt đầu và **không áp upper bound**; PDF chính sách ghi “Từ 14 WU/giờ trở lên”. Khi code, giữ ngưỡng `>=14` không đặt trần 20 chỉ vì cột chú thích của Sheet.

Ví dụ `KN82` thực chất tính:

1. Nếu `IV82` rỗng → rỗng.
2. Nếu `IV82` = `x` hoặc `!` → truyền nguyên trạng thái.
3. Nếu là số hợp lệ → `VLOOKUP` gần đúng vào bảng ngưỡng chỉ gồm các hàng có cận dưới là số.
4. Không tìm được ngưỡng → `x`.

Trong XLSX, biểu thức trên có wrapper `__xludf.DUMMYFUNCTION` chứa `FILTER(...)`. Coding agent phải triển khai một **RateLookup** độc lập có kiểm thử giá trị biên, không đưa nguyên wrapper vào ứng dụng.

**Không làm tròn WU/giờ trước khi tra ngưỡng**, vì ví dụ `4.999...` và `5.000...` thuộc hai mức khác nhau. Phép làm tròn chỉ dùng để *hiển thị*, không dùng để chọn đơn giá.

## 18. Bảng 5 — Lương gốc từng ca và tổng ngày

`MF82` (ca Sáng thứ Hai) tính:

```gs
IF(OR(KN82="x",KN82="!"),KN82,
   IF(FL82=0,0,
      IF(KN82="","loading...",KN82*FL82)
   )
)
```

**Ý nghĩa:**

1. Nếu đơn giá/hiệu suất bị từ chối → truyền `x`/`!` thay vì giả vờ trả tiền.
2. Nếu 0 giờ → lương gốc ca = 0.
3. Nếu có giờ nhưng đơn giá chưa sẵn sàng → `loading...`.
4. Nếu hợp lệ → `rate_per_hour × actual_hours`.

`MK82` là SUM cho năm ca thứ Hai; các tổng tiếp theo lần lượt `MS, NA, NI, NQ, NY, OG`.

**Quy tắc SUM:** gặp `x` → `x`; không có `x` nhưng có `!` → `!`; nếu có `loading...` hoặc thiếu ô → `loading...`; chỉ cộng tiền khi toàn bộ các ca đã được phân định. Không dùng `SUM()` thuần túy để bỏ qua thông tin chưa sẵn sàng.

**Lưu ý lớn:** `Bảng 5` là **lương gốc chưa áp thưởng giờ x1.5/x2.0**, vì thưởng giờ nằm tại Bảng 7. Nếu so sánh với chính sách “lương ca = giờ × đơn giá ca × hệ số”, phải phân biệt hai phương pháp tính tiền (mục 23).

## 19. Bảng 6 — WU/giờ trung bình ngày và tuần

### 19.1. Ngày

`OJ82` chọn từ Bảng 3 năm ca của một ngày rồi:

1. Nếu chưa qua ngày → rỗng.
2. Nếu có ca `x` → `x`.
3. Nếu có ca `!` → `!`.
4. Nếu tổng giờ ngày = 0 → rỗng.
5. Nếu hợp lệ → `Tổng WU ngày / Tổng giờ ngày`.

### 19.2. Tuần

`OQ82`:

```gs
IF(COUNTIF(OJ82:OP82,"x")>0,"x",
 IF(COUNTIF(OJ82:OP82,"!")>0,"!",
  IF(INDEX($GV$4:$GV$245,1+38*QUOTIENT(ROW()-6,38))>=$FG$1,
    "loading...",
    IF(HB82=0,0,IT82/HB82)
  )
 )
)
```

- Có lỗi trong bất kỳ ngày đã phân định → không cho qua.
- Chủ Nhật của tuần **chưa qua** → `loading...`, kể cả đang là Chủ Nhật; không đóng lương giữa tuần.
- Hết tuần và không có giờ → 0.
- Hết tuần, giờ/WU đủ → `total_wu / total_hours` (không phải `AVERAGE` bảy tỷ lệ ngày).

**Điểm thiết kế:** App cần có rõ `as_of`, `business_timezone=Asia/Ho_Chi_Minh`, `closed_at`, `reopen_reason`, và khả năng xử lý giờ được điều chỉnh sau khi hết tuần. Không chỉ phụ thuộc `TODAY()` khiến người xem cuối tháng không biết số tiền từng được khóa ở phiên bản nào.

### 19.3. Thống kê tiến độ tạm thời khác với bình quân chốt

`EC82` sử dụng `LET` tạo `xongMon`...`xongSun` tuần tự, chỉ cộng ngày đã qua và đủ 5 ô WU hoặc không có giờ. Nếu một ngày chưa hoàn tất, phép tính tiến độ không tự ý lấy dữ liệu của ngày sau để tạo tỷ lệ sai; với giờ đã trôi qua nhưng WU chưa nhập trả `loading...`. Đó là cơ chế **progressive completeness** phục vụ quản lý, khác với `OQ` chốt tuần.

## 20. Bảng 7 — Thu nhập gốc tuần + khoản thưởng giờ

| Cột | Công thức/ý nghĩa |
|---|---|
| `OT:OZ` | Thu nhập gốc của bảy ngày từ Bảng 5 (`MK`, `MS`, `NA`, `NI`, `NQ`, `NY`, `OG`). |
| `PA` | Tổng lương gốc tuần, chặn `x`, `!`, `loading...`. |
| `PC` | Giờ thưởng quy đổi = `DY`. |
| `PD` | `OQ` — WU/giờ bình quân **tuần**. |
| `PE` | Đơn giá tra từ **bình quân tuần**, không phải đơn giá từng ca. |
| `PF` | **Tiền thưởng giờ** = `PC × PE`. |
| `PI` | Dự kiến tổng tuần = `PA+PF`. |

**Lý do kiến trúc lịch sử:** Base salary (`PA`) dùng đơn giá mỗi ca, còn reward (`PF`) được xây từ tổng “giờ thưởng” của **cả tuần**, nhân đơn giá bình quân WU/giờ tuần. Cách này dễ implement trên Sheets nhưng **không tương đương** tính `giờ × đơn giá đúng ca × hệ số` trong mọi trường hợp.

**Lỗi [OBSERVED-XLSX]:** `PI82 = PA82+PF82` và nhiều ô `PI` khác đang có cached `#VALUE!` vì một trong hai nguồn là chuỗi `x`/`loading...`. Có 26 cached `#VALUE!` ở cột PI tháng 11 và 65 ở PI tháng 12 (bao gồm cả dòng công thức nằm ngoài 12 GV của từng WEEK). Đây là lỗi biểu diễn/kết hợp trạng thái ở ô tổng, **không tự chứng minh phiếu lương cuối của GV đã bị trả sai**. `PI` không nên là nguồn payroll khi hai khoản `PA` và `PF` còn được đọc riêng.

**Cách app phải làm:** tính `payroll_result` là `Result<Money, PayrollHoldReason>`; không cộng chuỗi. Nếu status `PENDING_FINALIZATION`, trả status cùng danh sách blocker, **không có amount final**.

## 21. `PHIẾU LƯƠNG` — hợp đồng xử lý theo kỳ

### 21.1. Chức năng đang có

- Kế toán chọn GV, tháng, năm và cấp bậc tại vùng điều khiển đầu phiếu (`C2:F2` và các ô phụ).
- `B16:B46` sinh danh sách ngày trong kỳ (tối đa 31 ngày).
- `K16` định vị **tab sở hữu WEEK bằng ngày thứ Năm**.
- `I/J/L` xác định hàng GV tương ứng trong bảng tuần, không ghép bằng Student ID hay Teacher ID bền vững.
- `C16`: số giờ ngày lấy từ `FQ:HA`.
- `D16`: WU ngày lấy từ `HI:IS`, có thêm kiểm tra tỷ lệ trung bình ngày.
- `E16`: WU/giờ bình quân ngày = WU / giờ hợp lệ khi đầy đủ dữ liệu.
- `G16`: thu nhập gốc của ngày từ `OT:OZ`; `F16`: đơn giá bình quân ngày = lương gốc/giờ ngày.
- `G47`: tổng (a), tức thu nhập gốc của các ngày trong kỳ.
- `B52:B56` và `G52:G56`: các khoản thưởng tuần liên quan đến kỳ; `G57` tổng (b).
- `G62:G64` các khoản cộng ngoài cơ chế tự động, `G65` tổng (c).
- `G69:G72` các khoản khấu trừ/điều chỉnh, `G73` tổng (d).
- `E77` tra hệ số rank theo `CHÍNH SÁCH!G10:I12`.
- `G76`: **`ROUND((a+b)*k+c-d,0)`**, hiển thị lại ở `G12`.

### 21.2. Công thức final trong source

```gs
LET(
 a,G47,
 b,G57,
 c,G65,
 d,G73,
 k,E77,
 IF(OR(a="x",b="x",c="x",d="x"),"x",
 IF(OR(a="!",b="!",c="!",d="!"),"!",
 IF(AND(ISNUMBER(a),ISNUMBER(b),ISNUMBER(c),ISNUMBER(d),ISNUMBER(k)),
    ROUND((a+b)*k+c-d,0),
    "loading..."
 ))))
```

**Tại sao tính rank sau (a+b)?** Chính sách phân cấp áp dụng lên thu nhập hiệu suất **và thưởng giờ**, nhưng các khoản cộng/trừ (c,d) tính riêng. Không được tự nhân `rank` vào tất cả dòng cộng/trừ nếu không có quyết định mới.

**Tại sao ROUND cuối?** Tránh sai lệch đồng khi nhân x0.85/x1.20; app cần dùng decimal hoặc số nguyên quy đổi nhỏ hơn đồng, áp quy tắc làm tròn **chính xác như Sheets** khi đối chiếu.

**Bẫy tuần xuyên tháng:** một giờ/ca thuộc về **ngày thực hiện trong kỳ** nhưng phần thưởng tuần có thể chốt sau ngày kết thúc tháng. Phải gán thưởng kỳ theo quy tắc nguồn `PHIẾU LƯƠNG` có kiểm tra; không tự cộng tất cả thưởng của “tuần chạm tháng” vào cả hai tháng. Đây là scenario chặn release payroll.

## 22. `CHÍNH SÁCH` — policy table không được hardcode vô thức

Trong sheet `CHÍNH SÁCH`:

- `D4 = 30` giờ/tuần: ngưỡng hiện dùng.
- `B10:D15`: các ngưỡng đơn giá theo WU/giờ (0;28k;36k;49k;55k;59k).
- `G10:I12`: Trainee 0.85, Junior 1.0, Senior 1.2.
- `L10:N16`: 7 tác vụ WU lần lượt 1.0;1.0;0.5;0.3;0.3;0.25;0.1.

Trong app phải quản lý các giá trị này **theo bản chính sách có hiệu lực**, tránh việc quản lý sửa một ô khiến kỳ lương đã khóa đổi kết quả về sau. Tối thiểu cần:

```yaml
policy_version: 'SB-PAY-2026-11-01'
status: active_as_source
weekly_overtime_threshold_hours: 30
rank_multipliers:
  trainee: 0.85
  junior: 1.00
  senior: 1.20
rate_bands:
  - {min_inclusive: 0,  max_exclusive: 3,  hourly_vnd: 0, requires_review: true}
  - {min_inclusive: 3,  max_exclusive: 5,  hourly_vnd: 28000}
  - {min_inclusive: 5,  max_exclusive: 7,  hourly_vnd: 36000}
  - {min_inclusive: 7,  max_exclusive: 10, hourly_vnd: 49000}
  - {min_inclusive: 10, max_exclusive: 14, hourly_vnd: 55000}
  - {min_inclusive: 14, max_exclusive: null, hourly_vnd: 59000}
wu_weights:
  sua_bai: 1.00
  check_trinh_do: 1.00
  tam_su: 0.50
  giai_dap: 0.30
  bao_luu: 0.30
  gui_tai_lieu: 0.25
  rau_ria: 0.10
```

Đây là **dữ liệu cấu hình mô tả**, không có nghĩa chính sách mới x1.5 Ca Chiều đã được tích hợp đầy đủ trong source PDF gốc. Rule version của ưu đãi Ca Chiều nằm riêng ở phần kế tiếp.

---

# PHẦN E — QUY TẮC HỆ SỐ MỚI, PHẢI PHÊ DUYỆT RÕ

## 23. Ba lớp hệ số — không được nhân nhầm

1. `hourly_rate` do **WU/giờ của ca** quyết định, ví dụ 49.000đ/giờ.
2. `hour_multiplier` do **giờ hợp lệ ở khung ca + vị trí trong tuần + ngày đặc biệt** quyết định.
3. `rank_multiplier` do **cấp bậc** quyết định, ví dụ Senior 1.20.

Một hệ thống có thể hiển thị `49.000 × 1.5 × 1.2` cho một giờ, nhưng chỉ khi `x1.5` đã được xác minh thuộc giờ ấy. Không để GV chọn được `x1.5` chỉ nhằm hưởng hệ số cao hơn.

## 24. Luật hệ số Ca Chiều (quy tắc mục tiêu đã thống nhất qua trao đổi)

> **[DECIDED-NEEDS-PUBLICATION]** Ca Chiều **16:00–20:00** được hưởng **x1.5 từ giờ đầu**. Phần giờ hợp lệ sau khi **vượt mốc 30 giờ/tuần** được cộng thêm 0.5: Ca thường x1.0→x1.5, Ca Chiều x1.5→x2.0. **Không hồi tố** lên các giờ đã làm trước mốc 30. Chưa tự áp quy tắc này cho kỳ lương đã chốt; cần chính sách lương sửa đổi có ngày hiệu lực cụ thể.

| Loại giờ | Chưa vượt 30h | Phần giờ nằm sau mốc 30h |
|---|---:|---:|
| Ca Sáng/Trưa/Tối/Khuya thông thường | x1.0 | x1.5 |
| **Ca Chiều** | **x1.5** | **x2.0** |
| Ngày lễ/đặc biệt | Ít nhất theo chính sách hiện hành x2.0 | **Cách cộng chồng với thưởng Ca Chiều/vượt 30h chưa khóa** |

**Không giả định thứ Bảy/Chủ Nhật tự được x1.5/x2.0** chỉ vì một phiên bản lịch sử từng phân ca như vậy. Nếu Trung tâm có chính sách cuối tuần hoặc ngày lễ mới, bổ sung ở `PolicyRegistry` bằng rule có nguồn/hiệu lực. Mã nhập cũ `x2.5`, `x3.0` vẫn tồn tại trong Sheets, nhưng điều kiện hợp lệ để phát sinh các mã này **chưa thể suy ra từ PDF hiện hành**; KHÔNG tự tạo công thức cộng hệ số holiday.

### 24.1. Ví dụ bắt buộc test: tuần có 28 giờ trước Ca Chiều

GV đã có 28 giờ hợp lệ. Tiếp tục Ca Chiều 16:00–20:00 (4 giờ liên tục):

| Giờ | Giờ tích lũy trước slot | Hệ số |
|---|---:|---:|
| 16–17 | 28 | x1.5 |
| 17–18 | 29 | x1.5 |
| 18–19 | 30 | x2.0 |
| 19–20 | 31 | x2.0 |

Tổng **giờ quy đổi** Ca Chiều = `2×1.5 + 2×2.0 = 7.0` giờ quy đổi; **giờ thực tế** vẫn chỉ là 4. **Giờ thưởng** = 3.0. Nếu rate của ca = 49.000đ/giờ và tính hệ số tại đúng ca, lương Ca Chiều = `343.000đ` trước rank. Nếu áp công thức thưởng bình quân tuần của Sheets, số tiền có thể khác (mục 25).

**Quy tắc xác định phút:** workbook ghi slot 1 giờ. Nếu app hỗ trợ ca lẻ 30 phút hoặc check-in thực tế theo phút, thuật toán phải phân tách **đến phút/giây** theo thời gian làm hợp lệ; MVP có thể chỉ cho tick giờ tròn để bám nguồn, nhưng database nên hỗ trợ `start_at/end_at` và thời lượng chính xác.

### 24.2. Đồng thời nghỉ/đổi ca và tự tính lại

Mọi hệ số **preview** được tính từ giờ đã đăng ký. Hệ số **trả lương chính thức** từ giờ hợp lệ đã xác nhận theo thứ tự thời gian. Nếu GV hủy ca đầu tuần và tổng giờ cuối tuần giảm, các hệ số đã preview có thể thay đổi. Hệ thống phải giải thích *giờ nào vượt mốc*, không chỉ hiển thị tổng hệ số mơ hồ. Khi kỳ đã khóa, điều chỉnh phải tạo bản ghi correction, không thay bảng lương lịch sử âm thầm.

## 25. Hai thuật toán lương đang có nguy cơ khác nhau

### Thuật toán A — AS-IS Google Sheets

```text
basic_pay_week = SUM(hours_of_shift * rate_of_that_shift)
bonus_equivalent_hours = SUM(confirmed_hours * (hour_factor - 1))
weekly_avg_wu_per_hour = total_approved_wu / total_confirmed_hours
weekly_rate = rate_lookup(weekly_avg_wu_per_hour)
bonus_week = bonus_equivalent_hours * weekly_rate
ranked_week_pay = (basic_pay_week + bonus_week) * rank_factor
```

**Ưu:** dễ đối chiếu trực tiếp `PA + PF` từ Sheets, đúng công thức đã lập trong workbook.  
**Nhược:** hệ số của một giờ Ca Chiều có thể được nhân **đơn giá tuần**, không phải **đơn giá đúng ca** của giờ đó. Vì vậy một Ca Chiều làm tốt hơn các ca khác chưa chắc được hưởng thưởng theo chính đơn giá Ca Chiều.

### Thuật toán B — TO-BE nếu diễn giải sát câu chữ “lương ca × hệ số ca”

```text
pay_of_each_eligible_hour = hourly_rate_of_its_shift * hour_factor_for_that_hour
basic_and_bonus_pay_week = SUM(pay_of_each_eligible_hour)
ranked_week_pay = basic_and_bonus_pay_week * rank_factor
```

**Ưu:** đơn giản để giải thích trên giao diện “mỗi giờ trực, đơn giá ca đó, hệ số giờ đó”, trực quan khi GV tick lịch.  
**Nhược:** không còn tương đương Google Sheets với mọi hỗn hợp WU/giờ; là thay đổi có khả năng ảnh hưởng số tiền **và cần quản lý quyết định, ngày áp dụng, thông báo**.

### 25.1. Phản ví dụ xác định sai khác (test bắt buộc)

Giả định 2 ca cùng tuần, mỗi ca 2 giờ: Ca A có rate 28.000đ/h, Ca B có rate 59.000đ/h. Trong ca B, đúng 1 giờ được x1.5; ba giờ khác x1.0. Tổng WU/giờ tuần là 8.5 (ví dụ A có 3 WU/h, B có 14 WU/h), nên rate trung bình tuần là 49.000đ/h.

- Base = `2×28.000 + 2×59.000 = 174.000đ`.
- **Thuật toán A:** thưởng `0.5×49.000=24.500đ`; tổng `198.500đ`.
- **Thuật toán B:** thưởng `0.5×59.000=29.500đ`; tổng `203.500đ`.
- Chênh **5.000đ** trước rank; cả hai đều có lý nếu được công bố, **nhưng không được âm thầm hoán đổi khi di trú**.

**Quyết định bắt buộc [UNRESOLVED]:** Khi ra mắt ứng dụng, dùng A để đối soát kỳ cũ; doanh nghiệp cần phê duyệt bằng văn bản liệu các kỳ tương lai dùng A hay B. App phải hỗ trợ versioned calculation strategies và hiển thị được phép toán thành phần.

## 26. Ngày lễ, x2.5/x3.0 và các quy tắc chưa đủ nguồn

Workbook chứa 5 mã x1.0/x1.5/x2.0/x2.5/x3.0 trong vùng tính, nhưng PDF chính sách đang mô tả **ngày lễ x2.0** và vượt 30h x1.5; cuộc trao đổi mới thêm Ca Chiều x1.5/x2.0. Có thể tồn tại các lịch sử cộng chồng, nhưng **không có đủ chứng cứ để suy diễn mức x2.5/x3.0 là chính sách mới**.

Đề nghị `special_day_policy` có các trường `{date, title, applicable_shift_types, base_factor, stacking_mode, priority, approved_by, effective_at}`. `stacking_mode` chỉ được chọn sau khi quản lý phê duyệt; trước đó hệ thống hiển thị `NEEDS_POLICY_DECISION` nếu lịch mới gặp ngày trùng hai ưu đãi, không âm thầm cộng hoặc lấy max.

---

# PHẦN F — THIẾT KẾ ỨNG DỤNG TƯƠNG LAI (TO-BE)

## 27. Nguyên lý UI: GV tick giờ, backend làm phần khó

### 27.1. Teacher Scheduling Workspace

1. GV mở **Tuần 16–22/11/2026**; app lấy các slot giờ đã định nghĩa, nhu cầu người/slot, lịch đang đăng ký và những thay đổi chưa công bố.
2. App hiển thị **7 cột ngày** và **19 slot khả dụng/ngày**; mỗi ô **checkbox/toggle**, **không cho nhập chuỗi `x1.0`**.
3. GV tick một giờ; app lưu `{teacher_id, slot_id, selected=true}` vào bản nháp. Khi bỏ tick lưu `false`. Đồng thời preview số giờ/ca và giờ/tuần.
4. Preview hiển thị **hệ số hệ thống dự kiến**, ví dụ `Ca Chiều: x1.5`, `Dự kiến từ giờ thứ 31: x2.0`; không cho GV tự thay hệ số.
5. Nếu một khung ca chỉ có 1h tick, hiển thị cảnh báo **“Ca phải có ít nhất 2 giờ”**; cho lưu draft, **không publish** cho đến khi hợp lệ hoặc có ngoại lệ được quản lý duyệt.
6. GV submit đăng ký; sau thời hạn, quản lý điều phối/khóa. Lịch published có phiên bản, bản ghi ai thay giờ nào.
7. Đến ca, quản lý hoặc cơ chế chứng thực xác nhận giờ thực tế; hệ số payroll được xác định lại từ **giờ hợp lệ**. Không coi một tick là bằng chứng attendance.
8. Không bắt GV điền “WU dự kiến” khi đăng ký; WU là sản lượng tác vụ trong ca sau nghiệm thu QAQC.

**Một ví dụ UI đúng chủ trương:**

```text
TUẦN 16–22/11                         26 giờ dự kiến / 30 giờ thường
              16–17  17–18  18–19  19–20
MON — CHIỀU   [✓]    [✓]    [ ]    [ ]
TUE — CHIỀU   [✓]    [✓]    [✓]    [✓]

Ca Chiều: hệ số tự tính. Không cần nhập x1.5.
Tổng trong tuần: 32 giờ. Các giờ vượt 30 được nhận diện tự động.
[ Xem bảng hệ số dự kiến ] [ Lưu nháp ] [ Gửi đăng ký ]
```

**Không nên:** thêm một hộp xác nhận mỗi lần click; ép GV chọn rank/hệ số; ép nhập lý do cho mỗi tick; bắt GV xem 7 bảng kết quả như giao diện quản lý.

### 27.2. Manager Scheduling Workspace

- Heatmap **độ phủ người/slot**, thiếu người so với `required_staff_count` theo chính sách cấu hình từng slot.
- Phân nhóm thứ tự ưu tiên: slot thiếu coverage, giờ có yêu cầu Check trình độ, ca ít GV, ngoại lệ bỏ ca, lịch chưa nộp.
- Thao tác bulk: gán/đổi ca trong phạm vi quyền, chọn GV, preview hệ quả về giờ/tuần và điểm vượt ngưỡng.
- Giới hạn điều phối: nếu đổi giờ vượt 30 kéo theo hệ số khác, app phải hiện delta và audit log; không im lặng sửa hệ số của các ca khác.
- Khóa lịch theo mốc do quản lý duyệt; từ đó việc sửa lịch cần reason, actor và quyền hợp lệ.
- Không tự phân bổ giờ theo thu nhập tối đa; quy tắc công bằng, mỗi GV có ca đêm (nếu được áp dụng trong kỳ), trách nhiệm Check trình độ, nhu cầu công việc là **đầu vào cấu hình**.

### 27.3. WU Manager Workspace

- Giao diện theo `Ngày × 5 ca × GV đang trực`, tổng WU khởi tạo từ QAQC **đã được duyệt** (trước cutover có thể import từ Snapshot hoặc nhập tay).
- Mỗi dòng click thấy `approved task events` tạo thành tổng WU, không phải chỉ một số vô căn cứ.
- Ngày hoàn tất: nút **“Nghiệm thu & đóng ngày”** tự điền 0 cho bucket không có WU; hiển thị lý do nếu ca có giờ nhưng 0 WU; không tự suy 0 cho ngày tương lai.
- Hệ thống chặn đóng ngày khi có nguồn thiếu, identity conflict, task chờ quản lý, hoặc không khớp audit Snapshot.
- `x`, `!`, `loading...` vẫn có thể hiển thị ở bảng tương thích; máy dùng enum và linked evidence.

### 27.4. Payroll Comparison Workspace

- Chọn kỳ và GV; hai cột `Google Sheets baseline` vs `App calculated`, sai lệch theo cấp `slot → shift → day → week → rank/adjustment → month`.
- Tải ra **diff report** có chính sách tính, nguồn dữ liệu, phiên bản import, trạng thái khóa, reviewer.
- Nếu base và thưởng khác do phương án A/B: **đánh dấu `POLICY_METHOD_DIFFERENCE`**, không gọi là lỗi code trước khi chốt phương án chính thức.

## 28. Sơ đồ hành trình đúng phạm vi

```mermaid
sequenceDiagram
    participant GV as Giáo viên
    participant UI as Shift Manager
    participant DB as Scheduler DB
    participant Q as QAQC/WU Ledger
    participant M as Quản lý
    participant P as Payroll
    GV->>UI: Tick giờ đăng ký
    UI->>DB: Save draft (teacher, slot)
    DB-->>UI: Giờ/ca, weekly preview, factor preview
    GV->>UI: Submit tuần
    UI->>M: Chờ điều phối / chốt lịch
    M->>DB: Publish approved roster
    GV->>DB: Làm việc thực tế trong ca
    M->>DB: Xác nhận giờ hợp lệ
    Q->>DB: WU đã nghiệm thu theo ca
    DB->>P: Confirmed attendance + approved WU
    P->>P: Chốt rate, multiplier, rank, adjustment
    P-->>M: Review / reconciliation report
    M->>P: Approve payroll run
```

**Điểm cần chú ý:** Chứng cứ giờ thực tế có thể đến từ xác nhận quản lý, log làm việc hay nguồn khác được phê duyệt; hiện tại XLSX không cho phép chứng minh đầy đủ giờ bắt đầu/kết thúc thực tế. Không được tự dựng cơ chế chống gian lận từ `timestamp` của checkbox đăng ký.

## 29. Mô hình dữ liệu chuẩn hóa

Cấu trúc đề xuất cho modular monolith, có thể dùng Postgres hoặc hệ quản trị tương đương. Các trường ID nên là UUID hoặc surrogate key; đừng dùng tên viết tắt.

| Entity | Khóa/chính | Trường thiết yếu | Bất biến |
|---|---|---|---|
| `teacher` | `teacher_id` | legal_name, display_name, active_status | Bền vững qua đổi tên. |
| `teacher_alias` | `alias_id` | teacher_id, system, external_name, valid_from/to | Không nhập nhầm khi tên trùng. |
| `teacher_rank_history` | `rank_version_id` | teacher_id, rank, effective_from/to | Không hồi tố thăng cấp. |
| `operational_week` | `week_id` | week_start, week_end, timezone, status | Mỗi Monday là một tuần logic. |
| `time_slot_definition` | `slot_def_id` | shift_type, slot_order, start_local, end_local, day_offset | Ca gãy, giờ qua 00:00. |
| `work_slot` | `slot_id` | operational_day, slot_def_id, actual_start_at/end_at | Tránh gán slot sai ngày vật lý. |
| `shift_registration` | `registration_id` | teacher_id, week_id, status, version | Snapshot lịch nộp. |
| `registration_slot` | unique `(registration_id, slot_id)` | selected, updated_by/at | Một GV không tick trùng một slot. |
| `schedule_change` | `change_id` | from/to, reason, actor, approved_at | Giữ lịch sử thay đổi. |
| `attendance_interval` | `attendance_id` | teacher_id, slot_id, minutes, proof_ref, status | Giờ trả lương phải được confirmed. |
| `staffing_requirement` | `requirement_id` | slot_id, required_count, policy_version | Khả năng thay đổi từng giờ. |
| `check_assignment` | `assignment_id` | slot_id, teacher_id, method, status, seed/log | Có vết trách nhiệm check. |
| `qa_task` | `task_id` | teacher_id, student_id, shift_id, task_type, completion_time | Một tác vụ không bằng một ảnh. |
| `wu_approval` | `approval_id` | task_id, wu_value, qa_status, evidence, approver | Không được tự nhận chỉ do GV gửi report. |
| `wu_bucket_ledger` | `(teacher_id, operational_day, shift_type, version)` | sum_wu, source, closure_status, closed_by | NULL ≠ 0; khóa ngày có 0 explicit. |
| `compensation_policy` | `policy_version` | thresholds, rank multipliers, factor rules, effective_dates | Bất biến sau khi khóa. |
| `payroll_run` | `run_id` | period, policy_version, status, approver, calc_version | Không trộn kết quả nhiều version. |
| `payroll_line` | `line_id` | teacher, shift, hours, WU, rate, factor, money, source | Trace ca đến chứng cứ. |
| `manual_adjustment` | `adjustment_id` | reason, amount, direction, approver | Trừ/cộng có chứng cứ. |
| `import_provenance` | `import_id` | source_filename, sha256, imported_at, parser_version | Có thể tái tạo từ file. |
| `event_log` | `event_id` | actor, action, before/after, correlation_id, occurred_at | Append-only. |

**Một điểm thêm:** trạng thái nghiệp vụ không nên được lưu bằng các “ô chữ” pha tiền và mã lỗi. `payroll_line.status` phải là enum; `payroll_line.amount` nullable theo trạng thái. Dữ liệu `paid amount` không được thay đổi khi chỉ cần cập nhật cảnh báo UI.

### 29.1. ERD dữ liệu tối thiểu

```mermaid
erDiagram
  TEACHER ||--o{ TEACHER_ALIAS : has
  TEACHER ||--o{ TEACHER_RANK_HISTORY : has
  OPERATIONAL_WEEK ||--o{ WORK_SLOT : contains
  TIME_SLOT_DEFINITION ||--o{ WORK_SLOT : defines
  TEACHER ||--o{ SHIFT_REGISTRATION : submits
  OPERATIONAL_WEEK ||--o{ SHIFT_REGISTRATION : scopes
  SHIFT_REGISTRATION ||--o{ REGISTRATION_SLOT : selects
  WORK_SLOT ||--o{ REGISTRATION_SLOT : selected_by
  TEACHER ||--o{ ATTENDANCE_INTERVAL : works
  WORK_SLOT ||--o{ ATTENDANCE_INTERVAL : validates
  TEACHER ||--o{ QA_TASK : handles
  QA_TASK ||--o{ WU_APPROVAL : audited_into
  TEACHER ||--o{ WU_BUCKET_LEDGER : earns
  COMPENSATION_POLICY ||--o{ PAYROLL_RUN : prices
  PAYROLL_RUN ||--o{ PAYROLL_LINE : contains
  TEACHER ||--o{ PAYROLL_LINE : receives
```

## 30. Quản lý trạng thái: draft không thể vô tình thành payroll

### 30.1. Lịch ca

```text
DRAFT → SUBMITTED → MANAGER_REVIEW → PUBLISHED/LOCKED
             ↘ RETURNED_FOR_EDIT → DRAFT
PUBLISHED → CHANGE_REQUESTED → CHANGE_APPROVED → PUBLISHED(v+1)
                               ↘ CHANGE_REJECTED
```

### 30.2. Giờ thực tế

```text
PLANNED → WORK_WINDOW_OPEN → ATTENDANCE_PENDING
         → CONFIRMED / PARTIALLY_CONFIRMED / REJECTED
         → LOCKED_FOR_PAYROLL
```

### 30.3. WU

```text
NOT_ENTERED → EVIDENCE_ATTACHED → QAQC_REVIEW
            → APPROVED / REJECTED / NEEDS_MANAGER_REVIEW
APPROVED → BOOKED_TO_SHIFT → DAY_CLOSED → PAYROLL_LOCKED
```

### 30.4. Payroll

```text
NOT_READY → INPUTS_PENDING → RECONCILIATION_REQUIRED
          → CALCULATED_DRAFT → REVIEWED → APPROVED → ISSUED
ISSUED → CORRECTION_REQUESTED → APPROVED_ADJUSTMENT (không overwrite)
```

Mọi transition phải có `actor`, `timestamp`, `source`, `version`, `reason` cho các bước thuộc quyền quản lý. AI Copilot và Shift UI không thể phát ra lệnh `APPROVED_PAYROLL` nếu không có quyền kế toán/quản lý.

## 31. Business Rule Registry — ưu tiên chính sách hơn code

| Rule ID | Điều kiện | Hành vi | Trạng thái |
|---|---|---|---|
| `REG-001` | Chọn giờ trong 1 khung ca | Tối thiểu 2 giờ, không bắt buộc liền nhau. | OFFICIAL |
| `REG-002` | Giờ 00:00–03:00 | Giữ `operational_day` theo khối nguồn, lưu actual datetime riêng. | OBSERVED + UNRESOLVED tuần ranh giới |
| `REG-003` | Lịch đã publish | Không đổi nếu thiếu quyền và audit log. | PROPOSED implementation |
| `REG-004` | Người đăng ký slot | Không nhập mã hệ số; tick giờ. | TO-BE bắt buộc |
| `COEFF-001` | Giờ thường và chưa vượt 30 | Factor x1.0. | OFFICIAL (trừ ngày ưu đãi) |
| `COEFF-002` | Giờ thường vượt 30 | Factor x1.5 với phần giờ vượt. | OFFICIAL |
| `COEFF-003` | Ca Chiều chưa vượt 30 | Factor x1.5 tự động. | DECIDED-NEEDS-PUBLICATION |
| `COEFF-004` | Ca Chiều vượt 30 | Factor x2.0 cho phần giờ vượt. | DECIDED-NEEDS-PUBLICATION |
| `COEFF-005` | Giờ ngày lễ & trùng nhiều ưu đãi | Cần policy stacking được duyệt. | UNRESOLVED |
| `WU-001` | Tác vụ chưa qua QAQC | Không tạo WU lương. | OFFICIAL |
| `WU-002` | Ngày đã nghiệm thu, ca không WU | Explicit 0, kể cả 0 giờ. | CONFIRMED-OPERATIONS |
| `WU-003` | Ca có giờ nhưng WU chưa nhập | `WU_MISSING`, chặn tính lương. | OBSERVED + CONFIRMED-OPERATIONS |
| `WU-004` | Có giờ, WU=0 | Cần đối soát, không tự cho qua. | OBSERVED + CONFIRMED-OPERATIONS |
| `RATE-001` | Tỷ lệ WU/giờ hợp lệ | Dùng band theo từng ca, không dùng AVG ngày để tra ca. | OFFICIAL |
| `RATE-002` | ≥14 WU/giờ | 59.000đ/giờ, không áp trần 20. | OFFICIAL |
| `PAY-001` | Base salary | Giờ từng ca × đơn giá của chính ca. | OBSERVED |
| `PAY-002A` | Thưởng giờ Sheets | Giờ quy đổi tăng thêm × đơn giá trung bình tuần. | OBSERVED-XLSX |
| `PAY-002B` | Thưởng vào từng giờ | Giờ × rate của ca × hệ số đúng giờ. | PROPOSED; chưa được bật |
| `PAY-003` | Rank | `(a+b)*k + c-d`, sau đó ROUND. | OFFICIAL / OBSERVED |
| `PAY-004` | Ca không việc dưới 3 WU/giờ | Chỉ áp ngoại lệ có quản lý xác minh theo policy. | OFFICIAL, cần cách biểu diễn ledger |
| `AUDIT-001` | Report lỗi chứng cứ RC | Không tự suy thành lỗi chuyên môn; không cấp WU. | OFFICIAL |
| `DATA-001` | Kỳ chưa chốt | `loading...` chứ không phải 0 lương. | CONFIRMED-OPERATIONS |
| `DATA-002` | Kỳ lương đã ban hành | Không hồi tố nếu thiếu quyết định được ghi log. | Governance rule |

## 32. Sample API contracts (có thể triển khai theo REST/tRPC)

### 32.1. Đăng ký giờ

```http
GET /api/shift/weeks/2026-11-16/roster
GET /api/shift/weeks/2026-11-16/me
PUT /api/shift/registrations/{registration_id}/slots
POST /api/shift/registrations/{registration_id}/submit
POST /api/shift/weeks/{week_id}/publish
POST /api/shift/weeks/{week_id}/request-change
POST /api/shift/attendance/{attendance_id}/confirm
```

Ví dụ payload **không chứa hệ số**:

```json
{
  "registration_version": 3,
  "selected_slot_ids": ["slot-mon-16", "slot-mon-17"],
  "idempotency_key": "client-generated-unique-id"
}
```

**Server** tính `shift_type=AFTERNOON`, expected hour preview, `planned_factor`, rồi kiểm tra min 2h. Client **không có quyền gửi** `{hour_multiplier:2.0}`. Muốn sửa hệ số do chính sách đặc biệt, quản lý sửa policy/override có log, không sửa trực tiếp từng ô đăng ký của GV.

### 32.2. QAQC/WU

```http
GET /api/wu/teachers/{id}/days/2026-11-16
POST /api/wu/task-approvals
POST /api/wu/days/2026-11-16/close
GET /api/wu/days/2026-11-16/reconciliation
```

Response ca:

```json
{
  "teacher_id": "teacher-uuid",
  "operational_date": "2026-11-16",
  "shift_type": "AFTERNOON",
  "confirmed_hours": 2,
  "wu_value": null,
  "wu_status": "NOT_ENTERED",
  "approved_task_ids": [],
  "can_finalize_payroll": false
}
```

**Không được** đổi `wu_value:null` thành 0 trong serializer/ORM/BI. Người dùng phải thực hiện thao tác đóng ngày/ghi nhận 0 explicit.

### 32.3. Payroll comparison

```http
POST /api/payroll/simulations
POST /api/payroll/compare-with-legacy
GET /api/payroll/runs/{run_id}/lineage
POST /api/payroll/runs/{run_id}/approve
```

Payload simulation chứa `{week_start, teacher_id, policy_version, calculation_method: 'LEGACY_WEEKLY_BONUS'|'PER_SLOT_FACTOR'}`. Chỉ **mô phỏng** khi method chưa được duyệt; endpoint approve phải chặn strategy chưa đủ pháp lý/quản trị.

## 33. Event contracts để gắn các module sau này

```text
shift.registration.submitted
shift.week.published
shift.registration.changed
shift.attendance.confirmed
shift.attendance.corrected
shift.check_assignment.created
qa.task.approved
qa.task.rejected
wu.day.closed
wu.day.reopened
payroll.inputs_ready
payroll.run.calculated
payroll.run.approved
payroll.adjustment.approved
```

**Event envelope chung**:

```json
{
  "event_id": "uuid",
  "event_type": "wu.day.closed",
  "aggregate_id": "day-ledger-id",
  "aggregate_version": 4,
  "occurred_at": "2026-11-18T03:00:00+07:00",
  "actor_id": "manager-id",
  "correlation_id": "uuid",
  "policy_version": "SB-PAY-2026-11-01",
  "payload": {"teacher_id":"uuid","operational_date":"2026-11-17"}
}
```

Các consumer phải **idempotent** (nhận lại event không sinh WU/lương hai lần). Dùng event/outbox transaction để tránh “đã chốt WU ở app này nhưng Payroll không nhận”.

## 34. Quyền và bảo mật

| Actor | Đăng ký | Điều phối | Xác nhận giờ | Nghiệm thu WU | Chốt lương | Xem dữ liệu |
|---|---|---|---|---|---|---|
| GV | Lịch của mình | Không | Đề nghị xác nhận | Không tự duyệt | Không | Lịch/WU/phiếu của mình theo chính sách |
| Senior | Lịch của mình | Hạn chế theo phân quyền | Có thể hỗ trợ evidence | Có thể review nếu được ủy quyền, không mặc định duyệt | Không | Dữ liệu cần cho hỗ trợ chuyên môn |
| Quản lý | Có quyền hỗ trợ | Có | Có | Có theo workflow | Rà soát/đề xuất | Toàn đội theo thẩm quyền |
| Kế toán | Không | Không | Không | Không | Có theo phê duyệt | Lương/điều chỉnh theo quyền |
| Founder/Admin | Quản trị cấu hình | Có theo chính sách | Có theo thẩm quyền | Phê duyệt ngoại lệ | Duyệt các quyết định lớn | Dashboard tổng hợp và các hồ sơ được phép |

- **PII/tiền lương:** phân quyền ở DB/API, không dựa vào ẩn sheet hoặc khóa sửa trên frontend.
- **Sửa dữ liệu quan trọng:** audit log append-only; không cho xóa bản ghi nguồn và viết lại số tiền đã trả không có correction.
- **Không lưu token tài khoản trong Excel/JS frontend**; dùng secrets server-side và quyền tối thiểu.
- **Log không ghi nội dung tâm sự học viên khi không cần thiết**; liên kết bằng ID/evidence ref đã kiểm soát.
- **So sánh với Sheets:** chuyển data qua kênh được cho phép, không gửi hàng nghìn dòng dữ liệu cá nhân sang model bên ngoài vô mục đích.

---

# PHẦN G — TÀI LIỆU THAM CHIẾU CHO CODING AGENT: THUẬT TOÁN CÓ GIẢI THÍCH TỪNG NHÁNH

## 35. Các kiểu dữ liệu tham chiếu (TypeScript-style, không phải code production hoàn chỉnh)

```ts
// Vì sao: mỗi khung ca có đơn giá/WU riêng, nên dùng enum, không dùng chuỗi UI tự do.
type ShiftType = 'MORNING' | 'NOON' | 'AFTERNOON' | 'EVENING' | 'LATE_NIGHT';

// Vì sao: NULL, ERROR và VALID là các trạng thái khác nhau; không trộn vào number.
type ValidationState =
  | 'NOT_YET_ELIGIBLE'
  | 'NOT_ENTERED'
  | 'NO_ACTIVITY'
  | 'WU_MISSING'
  | 'RECONCILIATION_REQUIRED'
  | 'PENDING_FINALIZATION'
  | 'VALIDATED_PERFORMANCE';

// Vì sao: giấy tờ còn x2.5/x3.0 nhưng policy cộng chồng chưa chốt; gắn version.
type PolicyVersion = {
  id: string; // immutable version ID; không sửa một bản đã khóa
  effectiveFrom: string; // local business date ISO YYYY-MM-DD
  overtimeThresholdMinutes: number; // 30 * 60, không hardcode rải rác
  standardBaseFactor: number; // 1.0
  afternoonBaseFactor: number; // 1.5 khi được phê duyệt
  overThresholdIncrement: number; // +0.5, chỉ phần vượt
  holidayStackingMode?: 'PENDING_DECISION' | 'APPROVED_RULE';
  calculationMethod: 'LEGACY_WEEKLY_BONUS' | 'PER_SLOT_FACTOR';
};

// Vì sao: tick chỉ ghi ý định; attendance là dữ liệu xác nhận riêng.
type ConfirmedHourSegment = {
  teacherId: string;
  operationalDate: string;
  slotOrder: number; // 0..18 trong operational day
  shiftType: ShiftType;
  confirmedMinutes: number; // 0..60 ở MVP hourly, có thể mở rộng
  workSlotId: string; // định danh bất biến
};

// Vì sao: một slot có thể cắt đúng ngưỡng 30h; lưu hai mảnh để kiểm toán.
type CompensatedSlice = {
  workSlotId: string;
  minutes: number;
  factor: number;
  thresholdSide: 'BEFORE_OR_AT_30H' | 'AFTER_30H';
};
```

## 36. Thuật toán phân chia 30 giờ (pseudocode có chú giải từng dòng)

```ts
function allocateWeeklyHourFactors(
  segments: ConfirmedHourSegment[],
  policy: PolicyVersion
): CompensatedSlice[] {
  // Chỉ dùng các giờ hợp lệ do manager/system evidence đã CONFIRMED.
  const valid = segments.filter(s => s.confirmedMinutes > 0);

  // Gắn theo operational_date + slotOrder để giờ 00–03 không nhảy sang tuần sai.
  const sorted = valid.sort((a, b) =>
    (a.operationalDate + ':' + String(a.slotOrder).padStart(2, '0'))
      .localeCompare(b.operationalDate + ':' + String(b.slotOrder).padStart(2, '0'))
  );

  // Tổng thời gian đã tiêu dùng trong tuần, tính theo phút để tránh sai số float.
  let accumulatedMinutes = 0;
  const result: CompensatedSlice[] = [];

  for (const s of sorted) {
    // Còn bao nhiêu phút trong quota 30h trước slot này?
    const ordinaryMinutesLeft = Math.max(
      0, policy.overtimeThresholdMinutes - accumulatedMinutes
    );

    // Phần trước hoặc đúng ngưỡng hưởng hệ số cơ bản của loại ca.
    const before = Math.min(s.confirmedMinutes, ordinaryMinutesLeft);

    // Phần còn lại mới là “giờ vượt ngưỡng”; không hồi tố phần trước.
    const after = s.confirmedMinutes - before;

    // Ca Chiều có hệ số nền cao hơn, KHÔNG phải do người dùng nhập.
    const base = s.shiftType === 'AFTERNOON'
      ? policy.afternoonBaseFactor
      : policy.standardBaseFactor;

    if (before > 0) {
      result.push({
        workSlotId: s.workSlotId,
        minutes: before,
        factor: base,
        thresholdSide: 'BEFORE_OR_AT_30H'
      });
    }

    if (after > 0) {
      result.push({
        workSlotId: s.workSlotId,
        minutes: after,
        factor: base + policy.overThresholdIncrement,
        thresholdSide: 'AFTER_30H'
      });
    }

    // Cộng toàn bộ giờ confirmed, kể cả ca đã x1.5 trước ngưỡng 30h.
    accumulatedMinutes += s.confirmedMinutes;
  }

  // Kết quả đủ để truy ngược từng slot, không chỉ trả con số x2.0 mơ hồ.
  return result;
}
```

**Không coi đây là toàn bộ policy engine đã hoàn thành**: hàm trên cố ý **chưa giải ngày lễ, giờ trùng, nghỉ bù, quy tắc ngoài khung, hiệu lực policy giữa tuần**. Phải thêm validation trước hàm: cùng GV không được có `confirmed` intervals trùng nhau; các `segments` nằm cùng `operational_week`; holiday stacking đã có quyết định; rank/policy còn hiệu lực.

## 37. Thuật toán kiểm tra đăng ký ca

```ts
function validateRegistration(
  slotIds: string[],
  slotCatalog: Array<{ id: string; operationalDate: string; shiftType: ShiftType }>
) {
  // Chặn một checkbox trùng trong request do client gửi lại nhiều lần.
  const unique = [...new Set(slotIds)];
  if (unique.length !== slotIds.length) return { ok: false, code: 'DUPLICATE_SLOT' };

  // Chỉ được chọn giờ có trong lịch định nghĩa chính thức.
  const catalog = new Map(slotCatalog.map(s => [s.id, s]));
  if (unique.some(id => !catalog.has(id))) return { ok: false, code: 'INVALID_SLOT' };

  // Ca được nhận diện từ ngày nghiệp vụ + shiftType, KHÔNG dựa trên vị trí cột Excel.
  const countByShift = new Map<string, number>();
  for (const id of unique) {
    const slot = catalog.get(id)!;
    const key = slot.operationalDate + '|' + slot.shiftType;
    countByShift.set(key, (countByShift.get(key) ?? 0) + 1);
  }

  // Một ca có giờ thì ít nhất hai giờ; không đòi liên tiếp.
  const tooShort = [...countByShift.entries()].filter(([, n]) => n < 2);
  return tooShort.length ? { ok: false, code: 'SHIFT_UNDER_TWO_HOURS', tooShort } : { ok: true };
}
```

**Điểm cải tiến UX:** khi `SHIFT_UNDER_TWO_HOURS` có thể lưu draft nhưng nút **Submit** bị chặn, hiện đúng một dòng gợi ý tại khung ca liên quan. Không spam cảnh báo cho các ca chưa đụng tới.

## 38. Thuật toán xét tình trạng WU/ca (độc lập giao diện)

```ts
function classifyShiftWu(
  confirmedHours: number,
  wuValue: number | null,
  operationalDayClosed: boolean,
  isEligibleDate: boolean
): { state: ValidationState; wuPerHour?: number } {
  // Không kết luận lương của ngày đang diễn ra hoặc ngày tương lai.
  if (!isEligibleDate) return { state: 'NOT_YET_ELIGIBLE' };

  // Dữ liệu chưa nhập KHÁC 0 và không thể dùng để tính tiền.
  if (wuValue === null) return { state: 'WU_MISSING' };

  // Có WU nhưng không có giờ: phải đối soát đúng người, ca, ngoại lệ.
  if (confirmedHours === 0 && wuValue > 0) return { state: 'RECONCILIATION_REQUIRED' };

  // Không có giờ, không có việc; chỉ ghi nhận đã hoàn tất khi đóng ngày.
  if (confirmedHours === 0 && wuValue === 0) return {
    state: operationalDayClosed ? 'NO_ACTIVITY' : 'PENDING_FINALIZATION'
  };

  // Có giờ nhưng 0 WU không được tự xem là WU/giờ = 0 hợp lệ.
  if (confirmedHours > 0 && wuValue === 0) return { state: 'RECONCILIATION_REQUIRED' };

  // Negative giờ/WU là dữ liệu không hợp lệ, không cho tính âm vào lương.
  if (confirmedHours < 0 || wuValue < 0) return { state: 'RECONCILIATION_REQUIRED' };

  // Số chính thức chỉ khi ngày và bằng chứng đã được khóa.
  if (!operationalDayClosed) return { state: 'PENDING_FINALIZATION' };

  return { state: 'VALIDATED_PERFORMANCE', wuPerHour: wuValue / confirmedHours };
}
```

**Sai khác có chủ ý với công thức Sheets:** đặt `wuValue===null` trước `hours===0` làm ca 0 giờ nhưng chưa chốt vẫn pending, phù hợp quy định manager phải ghi 0 explicit sau nghiệm thu. Với dự liệu legacy `0 giờ, WU rỗng` trước khi ngày chốt, không tự nâng thành `NO_ACTIVITY`. Trong lần so sánh với Sheets, cần map rõ hai tầng `sheet_visual_status` và `canonical_business_status`.

## 39. Thuật toán tra đơn giá theo WU/giờ

```ts
function rateForShift(wu: number, hours: number): number | 'REVIEW_REQUIRED' {
  // Giờ đã hợp lệ nhưng bằng 0 không phải một ca có hiệu suất.
  if (!(hours > 0) || wu < 0) return 'REVIEW_REQUIRED';

  // Tỷ lệ dùng số thực chính xác, không round(2) trước khi so threshold.
  const wuPerHour = wu / hours;

  // Không tự trả lương ngưỡng dưới 3 nếu chưa có ngoại lệ quản lý.
  if (wuPerHour < 3) return 'REVIEW_REQUIRED';
  if (wuPerHour < 5) return 28000;
  if (wuPerHour < 7) return 36000;
  if (wuPerHour < 10) return 49000;
  if (wuPerHour < 14) return 55000;
  return 59000; // ≥14, không cap ở 20
}
```

**Lưu ý:** Đây chỉ là illustration cho chính sách 01/11. Production phải gọi `rate_table[policy_version]`; không hardcode các con số trong mã code để người quản lý khó sửa chính sách sau này. Phải xử lý chính xác dạng decimal (WU có 0.10, 0.25, 0.30, 0.50).

## 40. Tính lương A/B: chuỗi quyết định phải minh bạch

```ts
// MONEY là decimal fixed precision, không dùng binary float cho bút toán tiền thật.
function computeLegacyWeek(baseByShift: Money[], rewardedMinutes: number, weeklyRate: Money) {
  const base = sumMoney(baseByShift); // lương gốc từng ca, không cộng ngày chưa chốt
  const bonusHours = rewardedMinutes / 60; // 30 phút hệ số +0.5 = 0.5h bonus
  const bonus = multiplyMoney(weeklyRate, bonusHours); // phương pháp A theo PF của Sheets
  return { base, bonus, total: addMoney(base, bonus) }; // chưa nhân rank
}

function computePerSlotWeek(compensatedSlices: Array<{ minutes: number; factor: number; shiftRate: Money }>) {
  // Mỗi mảnh giữ đúng đơn giá ca đã tạo ra nó.
  return compensatedSlices.reduce((money, s) =>
    addMoney(money, multiplyMoney(s.shiftRate, (s.minutes / 60) * s.factor)), zeroMoney()
  );
}

function finalizePayroll(a: Money, b: Money, rank: Decimal, c: Money, d: Money) {
  // Hệ số rank chỉ áp cho lương hiệu suất và thưởng theo policy gốc.
  return roundToDong(addMoney(subtractMoney(multiplyMoney(addMoney(a, b), rank), d), c));
}
```

`Money`, `Decimal`, `sumMoney`, `multiplyMoney`... là **interfaces/placeholder** để coding agent dùng decimal library phù hợp; **không thể chạy đoạn này nguyên xi**. Khi production: logic đầy đủ phải chặn số liệu thiếu, ngoại lệ chưa duyệt, ca 0WU, ngày chưa đóng, overtime chưa có policy, và chịu kiểm thử đối chiếu.

---

# PHẦN H — DATA QUALITY, MIGRATION, KIỂM THỬ VÀ GO-LIVE

## 41. Danh mục phát hiện từ workbook mới nhất

| Mã | Phát hiện | Bằng chứng | Mức ưu tiên khi code |
|---|---|---|---|
| `ISS-001` | Checker 30h mang giả định cũ, không hiểu Ca Chiều x1.5 mặc định. | `DU82` và nhiều dòng W3 Nov, điều kiện `DP<30 AND DQ>0`. | **P0** |
| `ISS-002` | GV phải nhập đúng token hệ số; `COUNTA` có thể đếm input sai cú pháp. | Ô giờ `x1.0/x1.5` và cặp `C26:C30` vs `C33:C37`. | **P0** |
| `ISS-003` | Cách tính thưởng PF theo đơn giá tuần có thể khác lương hệ số theo đơn giá ca. | `PA + PF`, `PE` tra `PD=OQ`, chính sách mô tả lương ca. | **P0 — management decision** |
| `ISS-004` | Tổng tuần PI có cached `#VALUE!` khi cộng tiền với mã trạng thái. | `PI82 = PA82+PF82`, November/December. | P1, không được làm nguồn lương trực tiếp |
| `ISS-005` | Tên tab khi xuất XLSX bị thay đổi, công thức nguồn chứa tên Google Sheets gốc. | `Tháng 112026` vs `Tháng 11/2026`. | P0 migration parser |
| `ISS-006` | Một số công thức được bọc `__xludf.DUMMYFUNCTION`. | `KN82`, `PE82`, các bảng FILTER/IMPORTRANGE. | P0 migration parser |
| `ISS-007` | Nhật ký ghép WU dựa vào vị trí GV theo hàng. | `HD82`, `hangGV=hangTuan+1+MOD(...)`. | P0 identity mapping |
| `ISS-008` | Công thức tra giá dùng ngưỡng dưới nhưng bảng có cột `Đến=20` ở 14+; có thể hiểu nhầm là cap. | `CHÍNH SÁCH!B15:C15`, VLOOKUP approx. | P0 policy semantics |
| `ISS-009` | 0 và ô chưa nhập có nghĩa khác nhau nhưng SUM bảng tổng bỏ qua ô trống. | `HD82` ISBLANK, `HI82` SUM, `IV82` gating. | P0 status model |
| `ISS-010` | Mã x2.5/x3.0 có trong thống kê nhưng chưa có quy tắc ngày đặc biệt đủ rõ. | `C29`, `C30`, `DX82`. | P0 decision before holiday automation |
| `ISS-011` | Giờ 00:00–03:00 nằm trong khối ngày nghiệp vụ trước đó. | Dòng 99–101 tuần W3 Nov. | P0 midnight & week boundary |
| `ISS-012` | Ngày/Tuần được đánh giá dựa trên TODAY(), khiến cached data chỉ có nghĩa as-of export. | `IV82`, `OQ82`, `EC82`, `PHIẾU LƯƠNG!C16`. | P1 historical reproducibility |
| `ISS-013` | Theo dõi Check trình độ dựa trên công thức/Apps Script ngoài file. | Chú thích `TODAY` script và các cột O/AE/...; sheet check ẩn. | P1 dependency |
| `ISS-014` | Một số ô phụ của vùng formula có cached `#DIV/0!`, kể cả vùng không phải 12 GV active. | `OQ95`, `OQ133`, `OQ19` các tháng. | P2, không suy thành sai phiếu lương |
| `ISS-015` | Phiếu lương dùng các tổng `a+b`, cộng/trừ sau rank; cần phân kỳ thưởng WEEK vắt tháng. | `G47`, `G57`, `G76`, `K16`. | P0 payroll period |
| `ISS-016` | Quy định chốt lịch trong SOP cần chuẩn hóa mốc thời gian để hệ thống khóa tự động. | Hướng dẫn thứ Bảy đăng ký, Chủ Nhật 20h điều chỉnh và diễn đạt mốc “00h Chủ Nhật”. | P0 policy clarification |
| `ISS-017` | Mức lương Junior nêu “cao nhất 55.000” tại một đoạn văn kiện nhưng bảng giá có 59.000 cho ≥14 WU/h. | `CHÍNH SÁCH!D15=59.000`, chính sách PDF trang 6 ghi 55.000. | P1 text harmonization |

**Phân định mức độ chắc chắn:** `ISS-001` là mâu thuẫn logic checker với quy tắc mới; `ISS-004` là lỗi cached ở cột tổng, không đồng nghĩa chi trả sai; `ISS-003` là **khác biệt phương pháp tính**, không được gọi là bug cho tới khi quản lý quyết định; `ISS-016` chưa đủ căn cứ tự chọn giờ khóa.

## 42. Đặc tả migration 5 bước không làm gián đoạn vận hành

### M0 — Snapshot và bảo quản nguồn

1. Sao lưu bản Google Sheets live bằng export + version/timestamp, lưu **nguyên vẹn** file nguồn.
2. Ghi SHA-256, sheet/tab mapping, workbook export date, policy version, người xác nhận.
3. Phân chia tháng lịch sử, tháng đang mở, tháng tương lai; không re-compute đồng loạt mọi kỳ theo chính sách mới.
4. Chọn một tập dữ liệu **đã nghiệm thu** đại diện: tuần hiệu suất cao/thấp, tuần vắt tháng, ca lẻ, ca chiều, người làm >30h, người làm ít giờ, các ca 0 WU.

### M1 — Data dictionary và import chỉ đọc

1. `Workbook Parser` đọc từ các sheet và xuất staging tables: `legacy_week`, `legacy_teacher_slot`, `legacy_wu_bucket`, `legacy_rate`, `legacy_payroll_cache`.
2. **Giữ nguyên source cell reference** (ví dụ `Tháng 112026!C91`), raw literal, parse status và provenance.
3. Ánh xạ tên GV sang `teacher_id`; khi không phân biệt được tên, đưa vào **identity_review_queue**; không ghép bằng vị trí dòng nếu không có biên bản xác nhận mapping.
4. Chuyển ngày Excel serial về ngày local, nhưng **không nhầm serial date với timestamp của ca Khuya**.
5. Phát hiện data tokens sai chuẩn và mismatch giữa giờ theo ca vs giờ theo hệ số; lập danh sách giải trình.

### M2 — Implement Shift Manager như UI + state, chưa ghi lương

- GV tick lịch cho tuần thử nghiệm; app tính **preview** hệ số từ rule version.
- Kết quả chỉ so với Sheet, không thay nguồn lương.
- Manager được phép so sánh một tuần cả bên web và bên Google Sheets; theo dõi chênh lệch về total hours, ca, staffing coverage.
- Không yêu cầu GV học thêm cách nhập x1.0; đó là mục tiêu tiết kiệm thao tác cần đo.

### M3 — WU/QAQC read bridge

- Import `NHẬT KÝ WU` và Snapshot đã khóa, hoặc đọc event WU qua interface QAQC nếu đã sẵn sàng.
- Đối soát unique `(teacher_id, operational_date, shift_type)` và `wu_approval_id` tránh cộng trùng.
- Khi chưa có WU đã duyệt, app có quyền preview lịch, **không có quyền hiển thị tiền lương “đã chốt”**.
- Tạo `diff` giữa WU từ QAQC và ô Nhật ký; sai khác phải được quản lý xử lý.

### M4 — Parallel Payroll (nhiều kỳ)

- Tính theo **Thuật toán A** để đối chiếu đúng Sheets gốc, kèm bản simulation B **chỉ khi người quản lý muốn đánh giá**.
- Mỗi chênh lệch được phân loại: import/identity, giờ thực tế, WU QAQC, rate band, threshold factor, method A/B, rank, thưởng xuyên tháng, adjustment, cached export error.
- Chỉ cho phép cutover khi đã có **biên bản đối soát** và người có thẩm quyền chấp thuận chuyển quyền sở hữu dữ liệu.

### M5 — Cutover có đường rollback

- Khóa quyền ghi vào nguồn cũ hoặc chuyển thành read-only archive theo lịch công bố.
- App trở thành nguồn điều hành chính thức của ca; WU vẫn tiếp tục theo QAQC chính thức; Payroll độc lập có thể được cutover sau.
- Nếu lỗi, rollback phải **bảo toàn mọi thao tác từ sau cutover** trong changelog, không xóa làm mất quyền lợi hoặc audit.

## 43. Golden Test Matrix — phải tự động hóa trước khi release

Các scenario dưới đây là **test cases cho coding agent**. Kết quả có `LEGACY` (đọc trực tiếp hoặc suy từ công thức), `TARGET` (theo quy tắc đã bàn) hoặc `MANAGEMENT_DECISION_REQUIRED`. Một số ví dụ dùng dữ liệu giả lập để kiểm thử, không phải giờ/lương nhân sự thực tế.

| ID | Scenario & input | Kết quả kỳ vọng | Loại |
|---|---|---|---|
| T01 | GV tick 2 slot 16–17 và 17–18 thứ Hai | 1 Ca Chiều 2h hợp lệ, không cần nhập mã hệ số | TARGET |
| T02 | GV tick 1 slot Ca Chiều | Lưu draft được; không publish nếu thiếu ngoại lệ | OFFICIAL/TARGET |
| T03 | GV tick 16–17 và 19–20 cùng ngày | Ca gãy 2h hợp lệ | OFFICIAL |
| T04 | GV tick 15–16 và 16–17 liên tiếp | 2 ca khác nhau, mỗi ca 1h nên chưa hợp lệ riêng | OFFICIAL |
| T05 | Client gửi một `slot_id` không có trong catalog, kể cả hàng trang trí “Giờ nghỉ trưa” | Reject `INVALID_SLOT` | TARGET |
| T06 | Client gửi cùng slot 2 lần | Idempotent/no duplicated hours | TARGET |
| T07 | Ca Chiều 4h và tổng tuần trước đó 0h | 4h x1.5 (nếu rule mới có hiệu lực) | TARGET |
| T08 | Trước Ca Chiều là 28h; Ca Chiều thêm 4h | 2h x1.5, 2h x2.0; weighted 7.0h | TARGET |
| T09 | Trước Ca Chiều là 29h; Ca Chiều thêm 4h | 1h x1.5, 3h x2.0; weighted 7.5h | TARGET |
| T10 | Trước ca thường là 29h, thêm 4h | 1h x1.0, 3h x1.5; weighted 5.5h | TARGET |
| T11 | Trước ca 30h đúng, giờ tiếp theo Ca Chiều | Giờ mới x2.0; không hồi tố 30h trước | TARGET |
| T12 | Toàn tuần 29h, trong đó Ca Chiều x1.5 | Không có giờ vượt 30 nhưng vẫn có bonus Ca Chiều | TARGET |
| T13 | GV 20h x1.0 + 4h x1.5 Ca Chiều | Checker **không** báo sai x1.5 trước 30h | TARGET/ISS-001 |
| T14 | GV tự gửi API `hour_multiplier=3.0` | Server bỏ qua/reject; không lưu factor client | TARGET |
| T15 | Ca Chiều rơi vào ngày lễ x2.0 | Yêu cầu stacking decision; không tự nhân chồng | UNRESOLVED |
| T16 | X2.5/x3.0 có trong dữ liệu lịch sử | Import giữ nguyên; không cho chọn từ UI mới nếu chưa có rule | TARGET |
| T17 | 23–00 + 00–01 trong Ca Khuya | Hai slot thuộc một ca/operational day, actual datetime chính xác | TARGET |
| T18 | Ca Khuya Chủ Nhật qua ranh giới tuần | Bảo toàn owner operational week, flag quyết định chưa chốt | UNRESOLVED |
| T19 | Tuần 30/11–06/12 | Một `week_start_date=2026-11-30`, không tách thành hai tuần | LEGACY/TARGET |
| T20 | Tuần 28/12–03/01 | W5 liên tục, không mất 2027-01-01 | LEGACY/TARGET |
| T21 | Đăng ký nhưng vắng mặt | planned>0; confirmed=0; không trả tiền vì tick | OFFICIAL/TARGET |
| T22 | Giờ confirmed 3h, WU null sau ngày đã qua | `WU_MISSING` / `!`, chặn lương | OFFICIAL/LEGACY |
| T23 | Giờ confirmed 3h, WU=0 | `RECONCILIATION_REQUIRED` / `x`, chưa tự trả 0 | OFFICIAL/LEGACY |
| T24 | Giờ confirmed=0, WU=1 | `RECONCILIATION_REQUIRED` / `x` | LEGACY |
| T25 | Giờ confirmed=0, WU null, ngày chưa chốt | `NOT_ENTERED`/pending, không tự đổi 0 | TARGET |
| T26 | Giờ confirmed=0, WU=0 sau close day | `NO_ACTIVITY`, không lỗi | TARGET |
| T27 | Ngày mới, chưa qua 24h | Không tính WU/giờ chính thức ngay | LEGACY |
| T28 | Tuần chưa qua Chủ Nhật | `loading...`, không sinh lương cuối tuần | LEGACY |
| T29 | Toàn tuần không giờ, mọi ca 0 WU đã nghiệm thu | Tuần hợp lệ, 0 giờ/0 WU, không có lương gốc | LEGACY/TARGET |
| T30 | Một ô ca WU chưa nhập dù cả tuần có tổng dương | Chặn finalized, không chỉ nhìn total WU | TARGET |
| T31 | WU/giờ 2.99 | Không tự trả đơn giá 28k, cần xem quy định ngoại lệ | OFFICIAL |
| T32 | WU/giờ đúng 3 | 28.000đ/h | OFFICIAL |
| T33 | WU/giờ 4.999... | 28.000đ/h, không round lên 5 | OFFICIAL |
| T34 | WU/giờ đúng 5 | 36.000đ/h | OFFICIAL |
| T35 | WU/giờ đúng 7 | 49.000đ/h | OFFICIAL |
| T36 | WU/giờ đúng 10 | 55.000đ/h | OFFICIAL |
| T37 | WU/giờ đúng 14 | 59.000đ/h | OFFICIAL |
| T38 | WU/giờ 25 | 59.000đ/h, không cap ở 20 | OFFICIAL |
| T39 | Ca A 2h 3WU/h; ca B 2h 14WU/h | Base 174k, weekly avg 8.5WU/h | GIẢ LẬP |
| T40 | T39 với bonus +0.5h ở B | A=198.500đ; B=203.500đ trước rank | POLICY DIFFERENCE |
| T41 | Rank Trainee/Junior/Senior với cùng a+b | Nhân 0.85/1.00/1.20, trước c-d | OFFICIAL |
| T42 | Thưởng (b) = `loading...`, gốc (a) có số | Phiếu chưa chốt, không `a+0` | LEGACY |
| T43 | Thu nhập gốc ngày có 1 ca `x` | Tổng ngày `x`/hold, không SUM bỏ qua | LEGACY |
| T44 | Phiếu có `c` bổ sung và `d` khấu trừ | `(a+b)*k+c-d` | OFFICIAL/LEGACY |
| T45 | Kỳ tháng có tuần xuyên tháng | Không tính thưởng trùng; ngày/ca đúng kỳ | LEGACY/TARGET |
| T46 | Một report có 3 ảnh cùng tác vụ SB | Chỉ một lần WU nếu đạt QAQC | OFFICIAL |
| T47 | Hybrid hai tác vụ hợp lệ khác Batch | Tính WU từng tác vụ đúng chứng cứ, không cộng theo ảnh | OFFICIAL |
| T48 | Report thiếu hover đúng GV | Không tự suy tác vụ của người khác thành WU | OFFICIAL RC |
| T49 | Cùng file Excel import hai lần | Duy nhất một import có hiệu lực; không double WU/h | TARGET |
| T50 | Nhân sự đổi tên hiển thị | Không thay `teacher_id` hoặc làm mất lịch sử | TARGET |
| T51 | Hai GV cùng tên ngắn | Không gán nhầm WU; chuyển queue xác minh identity | TARGET |
| T52 | Manager sửa giờ sau khi đã khóa | Tạo correction log, không overwrite lặng lẽ | TARGET |
| T53 | Mất kết nối khi tick, client retry | Idempotency key đảm bảo không trùng slots | TARGET |
| T54 | Nhiều manager chỉnh một WEEK cùng lúc | Optimistic concurrency/version check, báo conflict | TARGET |
| T55 | Không đủ 2 GV trong slot yêu cầu 2 | Cảnh báo coverage thiếu người, không phạt tự động | TARGET |
| T56 | Không có source Apps Script Random Check | Không tự tuyên bố giữ nguyên logic random; triển khai khi có source script hoặc yêu cầu đã chốt | UNRESOLVED |
| T57 | Phát hành lương, rồi rank thay đổi sau ngày chốt | Kỳ cũ giữ nguyên hệ số phiên bản cũ | TARGET |
| T58 | Date 17/11/2026 `TODAY()` thay đổi sang ngày 18 | Bản Snapshot của 17 vẫn truy được bằng `as_of`/version, không tái tạo kết luận cũ sai | TARGET |
| T59 | Data tới giờ 00:00, timezone UTC server | Trình bày/định kỳ theo Asia/Ho_Chi_Minh, không lệch ngày | TARGET |
| T60 | Có exemption quản lý khi thiếu nguồn việc | Evidence + approval + rule version; không fake thao tác thật | OFFICIAL/TARGET |

**Chú ý T05:** lưới nguồn có dòng trang trí `Giờ nghỉ trưa` giữa khối Ca Sáng và Ca Trưa. **11–12 thuộc Ca Sáng, 12–13 thuộc Ca Trưa** theo dữ liệu thực; không được suy rằng 12–13 bị cấm. Test `INVALID_SLOT` phải dựa trên catalog, không dựa vào chữ “nghỉ trưa” hoặc vị trí hàng Excel.

## 44. Bộ đối chiếu golden dataset với Sheets

Nên tạo bộ fixture từ **Snapshot đã khóa**, không chỉ từ cached formula. Mỗi fixture gồm:

```yaml
fixture_id: WEEK_2026_11_02_TEACHER_ANON_01
source_workbook_sha256: <sha256>
source_sheet: 'Tháng 11/2026'
week_start: '2026-11-02'
teacher_legacy_position: 2
teacher_id: <mapped UUID>
input:
  slots_selected: []  # trích từ nguồn theo đúng vị trí
  attendance_confirmed: [] # nguồn ngoài workbook hoặc xác nhận
  wu_buckets: []
  rank: junior
  approved_adjustments: []
expected:
  hours_by_shift: []
  hours_by_factor: []
  week_total_hours: null
  approved_wu: null
  rate_per_shift: []
  base_pay: null
  bonus_pay: null
  status: PENDING_FINALIZATION
review:
  approved_by: <manager>
  approved_at: <time>
```

**Các số `null` trong YAML này là placeholder**, không phải dữ liệu của GV thực tế. Tool viết fixture phải lấy source đã đối soát. Với các phiên chưa khóa, kỳ vọng duy nhất có thể là `loading...`/hold, không được đưa số chưa đủ chứng cứ làm golden truth.

Cần lưu hai bộ fixture riêng: `LEGACY_METHOD_A` cho baseline kỳ cũ, và `NEW_POLICY_B` chỉ sau quyết định chính thức. Bộ dữ liệu mô phỏng sử dụng tên ẩn danh để coding agent kiểm thử không cần gửi hồ sơ nhân sự thật vào prompt.

## 45. Các cổng nghiệm thu theo từng phase

### Phase 1 — Import & model

- [ ] Đọc đủ 18 sheet và trạng thái hidden/visible, không bỏ sót `NHẬT KÝ WU`.
- [ ] Phân biệt tên tab Excel export với tên Google Sheets.
- [ ] Không đánh đồng tên GV, hàng/slot, Rank hoặc WU.
- [ ] 100% cell nhập giờ không hợp lệ trong tháng cần migrate được đưa vào danh sách exceptions.
- [ ] Mọi giá trị 0/rỗng/pending giữ nguyên ý nghĩa.

### Phase 2 — Scheduling MVP

- [ ] GV click/tick; **không nhập hệ số**.
- [ ] Save draft/submit/edit/publish theo phân quyền.
- [ ] Không yêu cầu ca liên tiếp; chặn ca dưới 2h khi publish.
- [ ] Tự phân loại 5 ca, tính đủ 19 slot/ngày và hiển thị coverage.
- [ ] Preview ngưỡng 30h không hồi tố; trả bảng giờ nào hưởng hệ số nào.
- [ ] Không tính một tick thành giờ làm đã confirmed.

### Phase 3 — Calculation engine

- [ ] Tất cả rate bands chính xác tại biên 3/5/7/10/14.
- [ ] Mọi phép nhân tiền dùng decimal/fixed precision; round cuối đúng hợp đồng.
- [ ] WU có số thập phân 0.10/0.25/0.30/0.50 không có binary float drift.
- [ ] `loading...`, `!`, `x`, zero, blank được phân biệt.
- [ ] Week xuyên tháng/năm trả đúng staff/hours/WU và không duplicate.
- [ ] Tính được method A để đối chiếu; method B chưa thể bật chính thức khi chưa có quyết định.

### Phase 4 — Parallel payroll & cutover

- [ ] Chạy song song đủ tập scenario chất lượng; chênh lệch theo line được giải trình.
- [ ] Mọi khoản trừ/cộng/rank được khớp với policy có hiệu lực.
- [ ] Không đọc báo cáo ngày đang diễn ra thành kết quả đã chốt.
- [ ] Có biên bản quản lý ký nghiệm thu; có rollback; không xóa dữ liệu cũ.
- [ ] Founder/Manager dashboard không lấy số có trạng thái pending để báo thành hiệu suất chính thức.

## 46. Chỉ số đánh giá thành công của module Shift Manager

| KPI | Baseline từ Sheets | Cách đo app |
|---|---|---|
| Thời gian đăng ký 1 tuần/GV | Chưa có đo chuẩn | User interaction timer từ mở trang đến submit, ẩn danh/thống kê. |
| Số thao tác phải chỉnh hệ số sai | Chưa có log chính xác | Số correction `wrong_hour_factor` trước/sau migration; app mục tiêu = 0 vì không cho nhập. |
| Số lỗi nhập ca dưới 2h | Có thể phát hiện từ ô giờ | Số submit bị chặn / số draft sửa và lỗi cuối cùng còn tồn. |
| Thời gian quản lý điều phối lịch | Chưa có baseline chính thức | Từ mở review đến publish tuần. |
| Giờ thiếu GV theo slot | Nhiều ô Q/R và coverage | Tổng slot thiếu (và thời gian thiếu), theo rule staffing cụ thể. |
| Tỷ lệ WU theo ca đã đóng đủ | Có Nhật ký WU, chưa auto truth | `closed_buckets / eligible_buckets`, theo thời điểm. |
| Tỷ lệ phiếu lương phải đối soát | Có các mã x/!/loading và cached error | Số kỳ có unresolved exceptions / kỳ phải chốt. |
| Chi phí quản trị một ca | Chưa có baseline được đo | Công làm manager + số thao tác đối soát + chi phí hạ tầng. |

**Không biến tăng WU/giờ thành KPI thành công của công cụ đăng ký ca riêng lẻ** nếu chưa có đối chứng, thay đổi lưu lượng công việc, QAQC, holiday và AI Copilot khác. Đây là chỉ số chịu nhiều biến ngoài Shift Manager.

---

# PHẦN I — QUẢN TRỊ THAY ĐỔI VÀ SỔ CÂU HỎI CHƯA CHỐT

## 47. Decision Register (bắt buộc đóng trước payroll cutover)

| ID | Câu hỏi cần quyết định | Vì sao quan trọng | Quyết định hiện tại |
|---|---|---|---|
| DEC-01 | Ngày hiệu lực chính thức của Ca Chiều x1.5 / vượt 30h x2.0 là ngày nào? | Tránh hồi tố và sai kỳ 11/2026. | **Chưa xác minh trong PDF đã ban hành** |
| DEC-02 | Tiền thưởng dùng phương pháp A (weekly avg) hay B (per-slot factor)? | Có thể chênh tiền trên cùng dữ liệu. | **Chưa chốt** |
| DEC-03 | Khi một giờ vừa là lễ x2.0, vừa Ca Chiều, vừa vượt 30h, factor cuối là bao nhiêu? | Workbook có x2.5/x3.0, quy tắc chưa đủ. | **Chưa chốt** |
| DEC-04 | Chính sách có giờ hệ số riêng thứ Bảy/Chủ Nhật hoặc tối sau 20h ở phiên bản mới không? | Cần source theo hiệu lực, tránh lấy rules lịch sử. | **Chưa chốt** |
| DEC-05 | Ca Khuya 00–03 thuộc thứ nghiệp vụ hôm trước hay ngày lịch tiếp theo khi cắt WEEK? | Quyền lợi giờ ở ranh giới tuần. | **Giữ grouping nguồn, cần phê duyệt timezone calendar** |
| DEC-06 | Mốc chốt lịch chính thức là Chủ Nhật 00h, sau 20h hay thứ Hai 00h? | SOP diễn đạt mốc gây nhầm trình tự thời gian. | **Chưa chốt** |
| DEC-07 | Manager có được xác nhận ngoại lệ ca dưới 2h không? | Ảnh hưởng workflow, coverage. | **Chưa chốt** |
| DEC-08 | Phân công Check trình độ random hay fairness weighted? | Script không nằm trong XLSX. | **Chưa có mã Apps Script để đối chiếu** |
| DEC-09 | Xác minh giờ thực tế bằng nguồn nào ngoài tick lịch? | Payroll không thể dựa vào tự khai giờ đăng ký. | **Cần thiết kế/ký duyệt** |
| DEC-10 | Tình huống có giờ nhưng 0 WU do thiếu nguồn công việc sẽ hiển thị và được trả theo ngoại lệ thế nào? | Quy định tối thiểu 3 WU/h cần bằng chứng. | **Quản lý phê duyệt từng trường hợp** |
| DEC-11 | WU/giờ theo ca ở phương thức mới có cần chặn tất cả ca dưới ngưỡng khi gộp ca gãy không? | Không tự đổi bậc tiền. | **Theo chính sách hiện hành, mỗi ca độc lập** |
| DEC-12 | Quy tắc phân bổ thưởng tuần xuyên tháng để khớp G57 cần chuyển sang event day nào? | Tránh ghi trùng hoặc mất tiền. | **Bám phương pháp phiếu hiện tại, kiểm thử thực tế** |
| DEC-13 | Thay đổi rank giữa tuần/tháng có tách theo ngày hiệu lực không? | Không hồi tố rank. | **Cần rule rõ trước khi dựng Payroll final** |
| DEC-14 | Cho phép tự điều chỉnh lịch sau publish tới mức nào, yêu cầu xác nhận của ai? | Audit/chi phí/coverage. | **SOP và phân quyền cần rà lại** |
| DEC-15 | File Sheet sẽ tiếp tục làm fallback bao lâu sau cutover? | An toàn vận hành. | **Phải có kế hoạch chuyển nguồn** |

**Không cần chờ đóng toàn bộ DEC mới xây giao diện tick và database.** Nhưng tất cả DEC ảnh hưởng trực tiếp **chi trả lương, quyền con người hoặc hiệu lực chính sách** phải được đóng trước khi Payroll Engine trở thành nguồn chính thức.

## 48. Đề xuất cấu trúc repository để coding agent không phá domain

```text
/apps
  /shift-manager-web/                # Teacher + Manager scheduling UI
  /management-dashboard/            # Khi đủ dữ liệu và phân quyền
/packages
  /domain-contracts/                # Types: teacher, week, shift, wu, policy, money
  /shift-engine/                    # Auto factor, min-2h, coverage, midnight
  /wu-integration/                  # Read-only WU import & approved task bridge
  /payroll-engine/                  # Method A/B, rank, periods, traceability
  /source-importers/                # Legacy Google Sheets/XLSX parsing
  /policy-registry/                 # Immutable rate/multiplier schedules
  /shared-audit-log/                # Events, RBAC and lineage
/tests
  /golden-sheet-fixtures/
  /test-week-boundaries/
  /test-policy-multipliers/
  /test-wu-statuses/
  /test-payroll-method-differences/
/docs
  /domain-architecture.md
  /shift-manager-spec.md
  /official-policy-register.md
  /decisions.md
```

**Ưu tiên Modular Monolith:** các module có boundaries rõ, interfaces/event hợp đồng và một định danh dữ liệu chung; tránh tách thành 4 app độc lập rồi ghép tên GV bằng text về sau. Mỗi package được test độc lập nhưng release theo phiên bản có tính tương thích.

## 49. Gợi ý thứ tự bắt đầu vibe-code (rất cụ thể)

**Task 0 —** Dựng parser chỉ đọc workbook, in được manifest và diff của 7 bảng tính, xác định các ràng buộc chưa rõ. Không kết nối thanh toán.  
**Task 1 —** Xây `domain-contracts`, tạo tuần/slot/ca/GV và UI checkbox. Kiểm tra test T01–T06, T17–T20.  
**Task 2 —** Xây rule engine giờ x1.0/x1.5/x2.0 có effective date và policy preview, test T07–T16; xử lý ngày lễ bằng HOLD nếu chưa quyết định.  
**Task 3 —** Xây Manager Heatmap + publish/revise + attendance-confirm, test concurrency và quyền.  
**Task 4 —** Xây WU read bridge, bộ trạng thái có cấu trúc, test T22–T30.  
**Task 5 —** Xây Payroll comparison A theo legacy, đọc `PHIẾU LƯƠNG`/Snapshot, test T31–T45.  
**Task 6 —** Chạy thực nghiệm với tập tuần/nhân sự đủ rộng; khóa quyết định quản lý về phương pháp thưởng rồi mới triển khai khả năng phát hành phiếu.  
**Task 7 —** Sau khi đạt acceptance, tích hợp dữ liệu với QAQC, Copilot, Founder Dashboard theo Source-of-Truth chung.

## 50. Mệnh lệnh bàn giao bắt buộc cho AI coding agent

> Hãy đọc file đặc tả này **và** workbook nguồn thực tế trước khi code. Những điều được đánh dấu `[OBSERVED-XLSX]` mô tả **hành vi đang có**, không tự động là thiết kế lý tưởng. Những điều `[UNRESOLVED]` không được AI tự “chọn phương án hợp lý nhất” và ghi vào policy production.  
>
> Ưu tiên đầu tiên là **UI đăng ký ca bằng tick**, nguồn giờ hợp lệ có xác nhận, hệ số tự động có phiên bản, và khả năng đối chiếu chính xác với Google Sheets. Không cần code AI Copilot, QAQC hay Payroll production trong cùng một bước. Nhưng ngay từ đầu phải dùng định danh, schema và hợp đồng dữ liệu cho hệ điều hành thống nhất.  
>
> Mọi tính toán tiền phải đủ trace `teacher → operational_week → shift → slot → attendance → WU approval → rate band → hour multiplier → rank → adjustment → payroll`. Không được “chữa” error bằng cách thay số 0, che `loading...`, hoặc suy đoán thay quản lý.

---

# PHẦN J — NGUỒN DỮ LIỆU VÀ GIỚI HẠN DIỄN GIẢI

## 51. Source Registry

1. **Nguồn chính:** `Đăng ký ca - Team GV sửa bài Piano online (2026) (1)(2)(1).xlsx` — trực tiếp đọc cấu trúc cell/formula/cache; check 18 sheet, tập trung Nov/Dec và các sheet dữ liệu lương/WU. Bản này **đồng nhất bytes** với file `(1)(2).xlsx` gửi trước đó.
2. **Chính sách lương:** `CHÍNH SÁCH LƯƠNG GV SỬA BÀI 2026 (5).pdf`, 8 trang; chính sách hiệu lực 01/11/2026, bảng WU, rank, hệ số giờ cũ. **PDF này chưa tự chứng minh văn kiện Ca Chiều x1.5 mới đã được ban hành**.
3. **Quy trình tổng quan:** `sop tổng quan - team sb.pdf`, 14 trang; quy định 5 ca, tối thiểu 2 tiếng một ca, ca gãy, tác vụ và chu trình làm việc.
4. **Nội quy team:** `NỘI QUY TEAM SỬA BÀI (2026).pdf` nếu có trong môi trường code; kiểm soát tuân thủ, chứng cứ và chế tài.
5. **Quy cách phân loại case:** `Quy_cach_phan_loai_case_V1_0_03-11-2026.pdf`; giữ chuẩn WU 7 tác vụ, Hybrid và không tính trùng.
6. **SOP Audit/QAQC:** `SOP_AUDIT_QAQC_CHUNG_V1_0_03-11-2026.pdf`, `QUY_DINH_CHUP_REPORT_PANCAKE_PHU_LUC_QAQC_V1_1_03-11-2026.pdf`; nghiệm thu và đối soát.
7. **Context & Domain:** `BOI_CANH_TONG_THE_HE_THONG_SUA_BAI_ONLINE_THAY_MINH_PIANO_V1_0.md`; `THAY_MINH_PIANO_DOMAIN_ONTOLOGY_AND_OPERATIONS_ARCHITECTURE_V1_0.md`; `THAY_MINH_PIANO_VISION_UNIFIED_OPERATING_SYSTEM_V1_0.md`. Là tài liệu bối cảnh/kiến trúc, **không được tự thay thế văn kiện gốc có hiệu lực**.

## 52. Các điều chưa thể xác nhận từ XLSX độc lập

- Google Apps Script random phân công Check trình độ không được nhúng toàn bộ trong file `.xlsx`.
- Đầy đủ cấu hình quyền bảo vệ/range access thực tế trên Google Sheets live, lịch sử edit và người sửa ô không thể khẳng định chỉ từ export.
- Các sửa đổi công thức được thực hiện **sau** thời điểm export không được phản ánh trong cached data.
- Các con số lương **đã trả** thực tế cần đối chiếu phiếu phát hành/biên bản quản lý, không suy từ công thức đang hiển thị ở kỳ chưa chốt.
- “Ca Chiều x1.5 / sau 30h x2.0” đã được chủ hệ thống xác nhận trong trao đổi, nhưng PDF chính sách tải lên vẫn có mô tả cũ; cần văn kiện sửa đổi và ngày hiệu lực để đóng `PolicyRegistry`.
- Không có dữ liệu real-time của Pancake trong XLSX để tự xác minh giờ làm có thực hay khối lượng tác vụ từng ca.

---

# PHẦN K — APPENDIX A: TRACEABILITY TO ORIGINAL XLSX FORMULAS

Phụ lục sau trích **đúng các công thức đại diện** từ workbook tải lên cuối cùng. Những công thức xuất hiện hàng trăm lần theo từng GV × tuần × ca được ghi ở **tọa độ mẫu**, thay vì sao chép máy móc hàng chục nghìn ô clone. Những wrapper lỗi chuyển định dạng Excel được giữ nguyên để coding agent nhận diện là **không được copy/paste làm code**.


**SHA-256 workbook gốc:** `0733999f54bba10cd5b3460ac4d770f13d1f4a0cd533722ec29aab352783d5e7`  
**Ghi chú:** Mọi công thức dưới đây lấy trực tiếp từ XML `xl/worksheets/*.xml` của file được upload cuối cùng, không được tái tạo bằng suy đoán. Chữ `Tháng 112026` là tên tab trong **XLSX export**; tên Google Sheets thực tế có dấu `/`.


## A1. Lưới giờ và hệ số

### `Tháng 112026!C26`

**Vì sao có công thức:** Đếm giờ x1.0 theo GV/ngày; mã người dùng nhập thủ công.

```gs
=countif(C6:C25,"x1.0")
```

### `Tháng 112026!C27`

**Vì sao có công thức:** Đếm giờ x1.5 theo GV/ngày.

```gs
=countif(C6:C25,"x1.5")
```

### `Tháng 112026!C28`

**Vì sao có công thức:** Đếm giờ x2.0 theo GV/ngày.

```gs
=countif(C6:C25,"x2.0")
```

### `Tháng 112026!C29`

**Vì sao có công thức:** Đếm giờ x2.5 theo GV/ngày; policy tương ứng cần kiểm tra.

```gs
=countif(C6:C25,"x2.5")
```

### `Tháng 112026!C30`

**Vì sao có công thức:** Đếm giờ x3.0 theo GV/ngày; policy tương ứng cần kiểm tra.

```gs
=countif(C6:C25,"x3.0")
```

### `Tháng 112026!C31`

**Vì sao có công thức:** Quy giờ với trọng số hệ số; không phải tổng giờ thật.

```gs
=sum(C26,C27*1.5,C28*2,C29*2.5,C30*3)
```

### `Tháng 112026!C33`

**Vì sao có công thức:** Đếm 4 giờ Ca Sáng bằng COUNTA; rủi ro text không hợp lệ.

```gs
=counta(C6:C9)
```

### `Tháng 112026!C34`

**Vì sao có công thức:** Đếm 4 giờ Ca Trưa bằng COUNTA.

```gs
=counta(C11:C14)
```

### `Tháng 112026!C35`

**Vì sao có công thức:** Đếm 4 giờ Ca Chiều bằng COUNTA.

```gs
=counta(C15:C18)
```

### `Tháng 112026!C36`

**Vì sao có công thức:** Đếm 4 giờ Ca Tối bằng COUNTA.

```gs
=counta(C19:C22)
```

### `Tháng 112026!C37`

**Vì sao có công thức:** Đếm 3 giờ Ca Khuya bằng COUNTA.

```gs
=counta(C23:C25)
```

### `Tháng 112026!P82`

**Vì sao có công thức:** Đếm số GV đăng ký ở slot đầu tiên của W3 Mon.

```gs
=counta(C82:N82)
```

### `Tháng 112026!R82`

**Vì sao có công thức:** Cảnh báo khi cả slot không có GV đăng ký.

```gs
=if(P82=0,"!","")
```


## A2. Tuần và giờ quy đổi

### `Tháng 112026!DP82`

**Vì sao có công thức:** Tổng 7 ngày có mã x1.0 cho 1 GV.

```gs
=SUM(C102,S102,AI102,AY102,BO102,CE102,CU102)
```

### `Tháng 112026!DQ82`

**Vì sao có công thức:** Tổng 7 ngày có mã x1.5 cho 1 GV.

```gs
=SUM(C103,S103,AI103,AY103,BO103,CE103,CU103)
```

### `Tháng 112026!DR82`

**Vì sao có công thức:** Tổng 7 ngày có mã x2.0 cho 1 GV.

```gs
=SUM(C104,S104,AI104,AY104,BO104,CE104,CU104)
```

### `Tháng 112026!DS82`

**Vì sao có công thức:** Tổng 7 ngày có mã x2.5 cho 1 GV.

```gs
=sum(C105,S105,AI105,AY105,BO105,CE105,CU105)
```

### `Tháng 112026!DT82`

**Vì sao có công thức:** Tổng 7 ngày có mã x3.0 cho 1 GV.

```gs
=SUM(C106,S106,AI106,AY106,BO106,CE106,CU106)
```

### `Tháng 112026!DU82`

**Vì sao có công thức:** Checker 30 giờ cũ; KHÔNG PORT NGUYÊN.

```gs
=if(sum(DP82:DT82)=0,"",if(AND(DP82<'CHÍNH SÁCH'!$D$4,DQ82>0),"!",if(AND(DP82>'CHÍNH SÁCH'!$D$4,sum(DQ82:DT82)=0),"!", "✅")))
```

### `Tháng 112026!DW82`

**Vì sao có công thức:** Tổng giờ thực = tổng 5 nhóm mã hệ số.

```gs
=sum(DP82:DT82)
```

### `Tháng 112026!DX82`

**Vì sao có công thức:** Giờ quy đổi hưởng hệ số.

```gs
=DW82+DQ82/2+DR82+DS82*3/2+DT82*2
```

### `Tháng 112026!DY82`

**Vì sao có công thức:** Giờ thưởng quy đổi = giờ quy đổi trừ giờ thực.

```gs
=DX82-DW82
```

### `Tháng 112026!EC82`

**Vì sao có công thức:** Tiến độ WU/giờ qua các ngày đã đủ dữ liệu (progressive completeness).

```gs
=IF(EA82="","",LET(
thuHai,INDEX($A:$A,4+38*QUOTIENT(ROW()-6,38)),

xongMon,AND(thuHai<TODAY(),OR(FQ82=0,COUNT(HD82:HH82)=5)),
xongTue,AND(xongMon,thuHai+1<TODAY(),OR(FW82=0,COUNT(HJ82:HN82)=5)),
xongWed,AND(xongTue,thuHai+2<TODAY(),OR(GC82=0,COUNT(HP82:HT82)=5)),
xongThu,AND(xongWed,thuHai+3<TODAY(),OR(GI82=0,COUNT(HV82:HZ82)=5)),
xongFri,AND(xongThu,thuHai+4<TODAY(),OR(GO82=0,COUNT(IB82:IF82)=5)),
xongSat,AND(xongFri,thuHai+5<TODAY(),OR(GU82=0,COUNT(IH82:IL82)=5)),
xongSun,AND(xongSat,thuHai+6<TODAY(),OR(HA82=0,COUNT(IN82:IR82)=5)),

tongGio,SUM(
IF(xongMon,FQ82,0),
IF(xongTue,FW82,0),
IF(xongWed,GC82,0),
IF(xongThu,GI82,0),
IF(xongFri,GO82,0),
IF(xongSat,GU82,0),
IF(xongSun,HA82,0)
),

tongWU,SUM(
IF(xongMon,HI82,0),
IF(xongTue,HO82,0),
IF(xongWed,HU82,0),
IF(xongThu,IA82,0),
IF(xongFri,IG82,0),
IF(xongSat,IM82,0),
IF(xongSun,IS82,0)
),

gioDaQua,SUM(
IF(thuHai<TODAY(),FQ82,0),
IF(thuHai+1<TODAY(),FW82,0),
IF(thuHai+2<TODAY(),GC82,0),
IF(thuHai+3<TODAY(),GI82,0),
IF(thuHai+4<TODAY(),GO82,0),
IF(thuHai+5<TODAY(),GU82,0),
IF(thuHai+6<TODAY(),HA82,0)
),

IF(SUM(FQ82,FW82,GC82,GI82,GO82,GU82,HA82)=0,0,
IF(tongGio>0,ROUND(tongWU/tongGio,2),
IF(gioDaQua>0,"loading...",0)
))
))
```

### `Tháng 112026!EF82`

**Vì sao có công thức:** Đếm lượt phân công Check trình độ theo tên ngắn ở 7 ngày.

```gs
=COUNTIF($O82:$O98,C81)+COUNTIF($AE82:$AE98,C81)+COUNTIF($AU82:$AU98,C81)+COUNTIF($BK82:$BK98,C81)+COUNTIF($CA82:$CA98,C81)+COUNTIF($CQ82:$CQ98,C81)+COUNTIF($DG82:$DG98,C81)
```


## A3. Bảy bảng tính lương nguồn

### `Tháng 112026!FL82`

**Vì sao có công thức:** TRANSPOSE khối 5 ca × 12 GV thành 12 GV × 5 ca.

```gs
=TRANSPOSE(C109:N113)
```

### `Tháng 112026!FQ82`

**Vì sao có công thức:** Giờ ca trong một ngày được cộng lại.

```gs
=sum(FL82:FP82)
```

### `Tháng 112026!HB82`

**Vì sao có công thức:** Tổng giờ thực tuần.

```gs
=FQ82+FW82+GC82+GI82+GO82+GU82+HA82
```

### `Tháng 112026!HD82`

**Vì sao có công thức:** Ghép nguồn WU từ Nhật ký theo ngày Monday + vị trí GV.

```gs
=LET(
ngayMon,INDEX($HD$4:$HD$245,1+38*QUOTIENT(ROW()-6,38)),
hangTuan,IFERROR(MATCH(ngayMon,'NHẬT KÝ WU'!$C$1:$C$3500,0),0),
hangGV,hangTuan+1+MOD(ROW()-6,38),
cotWU,3+COLUMN()-COLUMN($HD$6),
diaChi,"'NHẬT KÝ WU'!"&ADDRESS(hangGV,cotWU,4),
IF(hangTuan=0,"⚠ Lệch tuần",IF(ISBLANK(INDIRECT(diaChi)),"",INDIRECT(diaChi)))
)
```

### `Tháng 112026!HI82`

**Vì sao có công thức:** Tổng WU 5 ca thứ Hai, chưa đủ để khẳng định chốt.

```gs
=sum(HD82:HH82)
```

### `Tháng 112026!IT82`

**Vì sao có công thức:** Tổng WU tuần đã ghép.

```gs
=HI82+HO82+HU82+IA82+IG82+IM82+IS82
```

### `Tháng 112026!IV82`

**Vì sao có công thức:** Gate trạng thái WU/giờ: today, WU thiếu, bất nhất, hợp lệ.

```gs
=IF(
INDEX($IV$4:$KJ$245,1+38*QUOTIENT(ROW()-6,38),1+6*QUOTIENT(COLUMN()-COLUMN($IV$6),6))>=$FG$1,
"",
IF(FL82=0,
IF(HD82>0,"x",""),
IF(NOT(ISNUMBER(HD82)),"!",IF(HD82=0,"x",HD82/FL82))
))
```

### `Tháng 112026!KN82`

**Vì sao có công thức:** Tra đơn giá theo chính sách (wrapper DUMMYFUNCTION trong XLSX).

```gs
=IFERROR(__xludf.DUMMYFUNCTION("IF(IV82="""","""",IF(OR(IV82=""x"",IV82=""!""),IV82,IFERROR(VLOOKUP(IV82,FILTER('CHÍNH SÁCH'!$B$10:$D$20,ISNUMBER('CHÍNH SÁCH'!$B$10:$B$20)),3,TRUE),""x"")))"),"x")
```

> **Chú ý:** biểu thức Google Sheets được đóng gói trong `__xludf.DUMMYFUNCTION` do export sang Excel; app mới phải triển khai ý nghĩa bên trong, không sao chép wrapper.

### `Tháng 112026!MF82`

**Vì sao có công thức:** Lương gốc một ca, propagate x/!/loading.

```gs
=IF(OR(KN82="x",KN82="!"),KN82,IF(FL82=0,0,IF(KN82="","loading...",KN82*FL82)))
```

### `Tháng 112026!MK82`

**Vì sao có công thức:** Tổng gốc một ngày, yêu cầu đủ 5 ca.

```gs
=IF(COUNTIF(MF82:MJ82,"x")>0,"x",IF(COUNTIF(MF82:MJ82,"!")>0,"!",IF(OR(COUNTIF(MF82:MJ82,"loading...")>0,COUNTBLANK(MF82:MJ82)>0),"loading...",SUM(MF82:MJ82))))
```

### `Tháng 112026!OJ82`

**Vì sao có công thức:** WU/giờ bình quân của một ngày và tình trạng dữ liệu.

```gs
=IF(
INDEX(OJ$4:OJ$245,1+38*QUOTIENT(ROW()-6,38))>=$FG$1,
"",
LET(
n,(COLUMN()-COLUMN($OJ$6))*6,
v,OFFSET($IV82,0,n,1,5),
h,OFFSET($FQ82,0,n),
w,OFFSET($HI82,0,n),
IF(COUNTIF(v,"x")>0,"x",
IF(COUNTIF(v,"!")>0,"!",
IF(h=0,"",w/h)))
))
```

### `Tháng 112026!OQ82`

**Vì sao có công thức:** WU/giờ trung bình cả tuần và time-gate.

```gs
=IF(COUNTIF(OJ82:OP82,"x")>0,"x",
IF(COUNTIF(OJ82:OP82,"!")>0,"!",
IF(INDEX($GV$4:$GV$245,1+38*QUOTIENT(ROW()-6,38))>=$FG$1,"loading...",
IF(HB82=0,0,IT82/HB82))))
```

### `Tháng 112026!OT82`

**Vì sao có công thức:** Lương gốc ngày thứ Hai được đưa vào tổng tuần.

```gs
=MK82
```

### `Tháng 112026!PA82`

**Vì sao có công thức:** Tổng lương gốc cả tuần với chặn missing/invalid.

```gs
=IF(COUNTIF(OT82:OZ82,"x")>0,"x",IF(COUNTIF(OT82:OZ82,"!")>0,"!",IF(COUNT(OT82:OZ82)<7,"loading...",SUM(OT82:OZ82))))
```

### `Tháng 112026!PC82`

**Vì sao có công thức:** Giờ thưởng quy đổi tham chiếu từ DY.

```gs
=DY82
```

### `Tháng 112026!PD82`

**Vì sao có công thức:** WU/giờ tuần tham chiếu từ OQ.

```gs
=OQ82
```

### `Tháng 112026!PE82`

**Vì sao có công thức:** Tra rate thưởng theo WU/giờ tuần (DUMMYFUNCTION).

```gs
=IFERROR(__xludf.DUMMYFUNCTION("IF(OR(PD82=""x"",PD82=""!"",PD82=""loading...""),PD82,IF(PD82="""",""loading..."",IFERROR(VLOOKUP(PD82,FILTER('CHÍNH SÁCH'!$B$10:$D$20,ISNUMBER('CHÍNH SÁCH'!$B$10:$B$20)),3,TRUE),""x"")))"),"x")
```

> **Chú ý:** biểu thức Google Sheets được đóng gói trong `__xludf.DUMMYFUNCTION` do export sang Excel; app mới phải triển khai ý nghĩa bên trong, không sao chép wrapper.

### `Tháng 112026!PF82`

**Vì sao có công thức:** Tiền thưởng tuần = giờ thưởng × rate bình quân tuần.

```gs
=IF(OR(PC82="x",PE82="x"),"x",IF(OR(PC82="!",PE82="!"),"!",IF(OR(PC82="loading...",PE82="loading...",PC82="",PE82=""),"loading...",PC82*PE82)))
```

### `Tháng 112026!PI82`

**Vì sao có công thức:** Cộng tổng tuần nguyên thủy; dễ #VALUE! khi source là chuỗi.

```gs
=PA82+PF82
```


## A4. NHẬT KÝ WU

### `NHẬT KÝ WU!A5`

**Vì sao có công thức:** Đèn phân định tình trạng GV/tuần dựa vào x/! và tuần đã qua.

```gs
=IF($B5="","",IF(
COUNTIF($CO5:$EC5,"x")>0,"Xem lại!",
IF(OR(
COUNTIF($CO5:$EC5,"!")>0,
INDEX($AM:$AM,4+15*QUOTIENT(ROW()-5,15))>=TODAY()
),"Chờ nhập...","✅")))
```

### `NHẬT KÝ WU!B5`

**Vì sao có công thức:** Tên GV từ hàng của WEEK/tab sở hữu được chọn bằng thứ Năm.

```gs
=LET(
d,$C4+3,
tab,"Tháng "&MONTH(d)&"/"&YEAR(d),
r,5+38*INT((DAY(d)-1)/7),
src,INDIRECT("'"&tab&"'!C"&r&":N"&r),
TRANSPOSE(IF(src="","",src))
)
```

### `NHẬT KÝ WU!C4`

**Vì sao có công thức:** Monday đầu tuần đầu tiên; nguồn từ tab tháng.

```gs
='Tháng 112026'!HD4
```

### `NHẬT KÝ WU!C19`

**Vì sao có công thức:** Monday tuần kế tiếp = +7.

```gs
=C4+7
```

### `NHẬT KÝ WU!AS4`

**Vì sao có công thức:** Tìm tab tháng sở hữu tuần, cảnh báo trùng/thiếu.

```gs
=LET(
ngay,$C4,
tabA,"Tháng "&MONTH(ngay)&"/"&YEAR(ngay),
tabB,"Tháng "&MONTH(ngay+6)&"/"&YEAR(ngay+6),
hitA,IFERROR(COUNTIF(INDIRECT("'"&tabA&"'!FL4:FL250"),ngay),0),
hitB,IF(tabA=tabB,0,IFERROR(COUNTIF(INDIRECT("'"&tabB&"'!FL4:FL250"),ngay),0)),
IF(hitA+hitB=1,IF(hitA=1,tabA,tabB),IF(hitA+hitB=0,"⚠ Thiếu tuần","⚠ Trùng tuần"))
)
```

### `NHẬT KÝ WU!AT4`

**Vì sao có công thức:** Tìm hàng dữ liệu GV đầu của tuần được chọn.

```gs
=IF(LEFT(AS4,1)="⚠",AS4,IFERROR(MATCH($C4,INDIRECT("'"&AS4&"'!FL4:FL250"),0)+5,"⚠ Sai mốc tuần"))
```

### `NHẬT KÝ WU!AW5`

**Vì sao có công thức:** Đọc 12 GV × 5 ca giờ ngày Mon từ bảng giờ.

```gs
=IF(NOT(ISNUMBER($AT4)),"⚠ Kiểm tra tuần",
IFERROR(
OFFSET(
INDIRECT("'"&$AS4&"'!FL"&$AT4),
0,
6*QUOTIENT(COLUMN()-COLUMN($AW$5),6),
12,
5
),
"⚠ Lỗi nguồn"
))
```

### `NHẬT KÝ WU!CO5`

**Vì sao có công thức:** Đọc kết quả WU/giờ của 12 GV × 5 ca Mon.

```gs
=IF(NOT(ISNUMBER($AT4)),"⚠ Kiểm tra tuần",
IFERROR(
OFFSET(
INDIRECT("'"&$AS4&"'!IV"&$AT4),
0,
6*QUOTIENT(COLUMN()-COLUMN($CO$5),6),
12,
5
),
"⚠ Lỗi nguồn"
))
```


## A5. PHIẾU LƯƠNG

### `PHIẾU LƯƠNG!B16`

**Vì sao có công thức:** Sinh ngày trong kỳ lương.

```gs
=IF(OR($C$3="",$E$3=""),"",IF($C$3+ROWS($B$16:B16)-1>$E$3,"",$C$3+ROWS($B$16:B16)-1))
```

### `PHIẾU LƯƠNG!C16`

**Vì sao có công thức:** Tra giờ trong đúng ngày/đúng tuần sở hữu.

```gs
=IF(B16="","",IF(B16<DATE(2026,11,2),"loading...",
IF(NOT(ISNUMBER($L16)),"loading...",
IFERROR(
INDEX(INDIRECT("'"&$K16&"'!FQ"&$L16&":HA"&$L16),1,1+6*(WEEKDAY(B16,2)-1))
,"x"))))
```

### `PHIẾU LƯƠNG!D16`

**Vì sao có công thức:** Tra WU ngày kèm đối soát.

```gs
=IF(B16="","",IF(OR(C16="x",C16="!",C16="loading..."),C16,
IF(NOT(ISNUMBER($L16)),"loading...",
IFERROR(LET(
d,WEEKDAY(B16,2),
s,INDEX(INDIRECT("'"&$K16&"'!OJ"&$L16&":OP"&$L16),1,d),
w,INDEX(INDIRECT("'"&$K16&"'!HI"&$L16&":IS"&$L16),1,1+6*(d-1)),
IF(OR(s="x",s="!"),s,
IF(C16=0,IF(w=0,0,"x"),
IF(s="","loading...",
IF(AND(ISNUMBER(s),ISNUMBER(w),w>0),w,"x"))))
),"x"))))
```

### `PHIẾU LƯƠNG!E16`

**Vì sao có công thức:** WU/giờ trung bình ngày, phân biệt x/!/loading.

```gs
=IF(B16="","",LET(
h,C16,
w,D16,
IF(OR(h="x",w="x"),"x",
IF(OR(h="!",w="!"),"!",
IF(OR(h="loading...",w="loading...",h=""),"loading...",
IF(h=0,
IF(OR(w="",w=0),0,"x"),
IF(w="","loading...",
IFERROR(IF(AND(ISNUMBER(h),ISNUMBER(w),h>0,w>0),w/h,"x"),"x")
)
)
)
)
)
))
```

### `PHIẾU LƯƠNG!F16`

**Vì sao có công thức:** Đơn giá bình quân ngày = tiền gốc/giờ.

```gs
=IF(B16="","",IF(OR(C16="x",G16="x"),"x",
IF(OR(C16="!",G16="!"),"!",
IF(OR(NOT(ISNUMBER(C16)),NOT(ISNUMBER(G16))),"loading...",
IF(C16=0,IF(G16=0,0,"x"),
IFERROR(G16/C16,"x"))))))
```

### `PHIẾU LƯƠNG!G16`

**Vì sao có công thức:** Thu nhập gốc ngày.

```gs
=IF(B16="","",IF(OR(D16="x",D16="!",D16="loading..."),D16,
IF(NOT(ISNUMBER($L16)),"loading...",
IFERROR(LET(
t,INDEX(INDIRECT("'"&$K16&"'!OT"&$L16&":OZ"&$L16),1,WEEKDAY(B16,2)),
IF(t="",IF(C16=0,0,"loading..."),t)
),"x"))))
```

### `PHIẾU LƯƠNG!G47`

**Vì sao có công thức:** Tổng tiền gốc (a) chỉ khi mọi ngày có số.

```gs
=IF(OR($C$2="",COUNT($B$16:$B$46)=0),"loading...",LET(
n,COUNT($B$16:$B$46),
r,G$16:G$46,
IF(COUNTIF(r,"x")>0,"x",
IF(COUNTIF(r,"!")>0,"!",
IF(COUNT(r)<n,"loading...",
SUM(r))))))
```

### `PHIẾU LƯƠNG!G57`

**Vì sao có công thức:** Tổng thưởng tuần (b) chỉ khi mọi tuần được xác minh.

```gs
=IF(COUNT($B$52:$B$56)=0,"loading...",LET(
r,G52:G56,
n,COUNT($B$52:$B$56),
IF(COUNTIF(r,"x")>0,"x",
IF(COUNTIF(r,"!")>0,"!",
IF(COUNT(r)<n,"loading...",
SUM(r))))))
```

### `PHIẾU LƯƠNG!G65`

**Vì sao có công thức:** Tổng các khoản cộng thủ công (c).

```gs
=sum(G62:G64)
```

### `PHIẾU LƯƠNG!G73`

**Vì sao có công thức:** Tổng các khoản trừ (d).

```gs
=sum(G69:G72)
```

### `PHIẾU LƯƠNG!G76`

**Vì sao có công thức:** Tổng thực nhận (a+b)*rank+c-d.

```gs
=LET(
a,G47,
b,G57,
c,G65,
d,G73,
k,E77,
IF(OR(a="x",b="x",c="x",d="x"),"x",
IF(OR(a="!",b="!",c="!",d="!"),"!",
IF(AND(ISNUMBER(a),ISNUMBER(b),ISNUMBER(c),ISNUMBER(d),ISNUMBER(k)),
ROUND((a+b)*k+c-d,0),
"loading..."
))))
```

### `PHIẾU LƯƠNG!E77`

**Vì sao có công thức:** Tra hệ số rank không suy từ hiệu suất.

```gs
=IF($F$2="","loading...",IFERROR(VLOOKUP($F$2,'CHÍNH SÁCH'!$G$10:$I$12,3,FALSE),"loading..."))
```

### `PHIẾU LƯƠNG!I16`

**Vì sao có công thức:** Tìm hàng nguồn của Monday thuộc ngày phiếu.

```gs
=IF(B16="","",IFERROR(MATCH(B16-WEEKDAY(B16,2)+1,INDIRECT("'"&K16&"'!$C$1:$C$250"),0),"⚠ Thiếu tuần/tab"))
```

### `PHIẾU LƯƠNG!K16`

**Vì sao có công thức:** Tìm tab chứa WEEK qua ngày thứ Năm.

```gs
=IF(B16="","","Tháng "&MONTH(B16-WEEKDAY(B16,2)+4)&"/"&YEAR(B16-WEEKDAY(B16,2)+4))
```

### `PHIẾU LƯƠNG!L16`

**Vì sao có công thức:** Tìm hàng GV dữ liệu có cộng vị trí GV.

```gs
=IF(B16="","",IF(NOT(ISNUMBER(I16)),I16,IF(NOT(ISNUMBER(J16)),J16,I16+1+J16)))
```

---

**Tổng số công thức đại diện trích nguyên trong appendix:** 66. Đây là **formula patterns**, không phải tổng số ô có công thức đã nhân bản trong workbook. Mọi thuật toán cần bám số liệu đã chốt và business rule registry ở thân tài liệu.
