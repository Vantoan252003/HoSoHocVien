# Hợp đồng nối giữa Tính năng và Khả năng

**BẢN NHÁP, Claude soạn ngày 03/12/2026. Thầy Minh và Dũng đọc, sửa, rồi chốt.** Chưa có điều nào ở đây là luật, trừ những dòng ghi "đang chạy".

> **Đã cũ một phần (07/12):** biên bản họp ngày 07/12 đổi phân công. Khung phiếu đánh giá cuối khoá chuyển về thầy, nên mục 3 không còn là chỗ nối thầy–Dũng. Trợ lý cho 6 tác vụ GV (sửa bài, check trình độ, bảo lưu, giải đáp và xử lý vấn đề, râu ria, tâm sự) Dũng lo trọn, cả tính năng. Xem mục 0 của `docs/ban-do-he-thong.md`. Trang này cần soạn lại theo phân công mới.

## Đây là gì

Đây không phải hợp đồng pháp lý. Đây là trang ghi **chỗ phần việc của thầy và phần việc của Dũng nối vào nhau**, để hai người làm song song mà không sửa đè lên nhau.

Lời thầy (02/12): "Mọi thứ liên quan đến tính năng, tôi lo. Khả năng: Dũng lo (gen câu, gen phiếu)."
- **Tính năng (thầy Minh):** lúc nào chạy, cho ai, nút nào, hiện ở đâu, ai duyệt, ai gửi, tốn tối đa bao nhiêu.
- **Khả năng (Dũng):** bộ máy viết ra câu, phiếu, phân loại ca, và chất lượng của chúng.

Giống ổ cắm điện: thầy làm ổ cắm, Dũng làm cái máy. Hai bên chỉ cần thống nhất **chân cắm**, tức bộ máy nhận vào gì và trả ra gì. Bên trong mỗi bên tự đổi thoải mái, miễn chân cắm giữ nguyên.

Riêng **Trợ lý của GV, mục sửa bài**, thầy đã giao hẳn cho Dũng, kể cả tính năng (xem `docs/san-pham-moi.md`). Phần đó không cần hợp đồng, trừ chỗ nó ghi dữ liệu sang web Hồ sơ (mục 5).

## 1. Luật chung cho mọi bộ máy

1. **Bộ máy chỉ trả chữ.** Không gửi tin, không ghi ghi chú, không đổi tag, không đổi trạng thái đã đọc trên Pancake. Người đọc, sửa rồi tự bấm gửi. (Luật Pancake đang chạy.)
2. **Không lưu chữ tin nhắn của học viên ra file.** Nhật ký chỉ ghi số đếm và tiền. Nháp chỉ lưu câu máy viết. (Đang chạy.)
3. **Bộ máy hỏng thì trả lỗi, không treo.** Bên tính năng hiện ô trống hoặc nút "Soạn lại" để người tự viết.
4. **Tiền do bên tính năng giữ.** Trần chi mỗi ngày và số lần soạn lại nằm ở bên tính năng. Bộ máy báo lại mỗi lần tốn bao nhiêu.
5. **Đổi chân cắm thì báo trước.** Thêm, bớt hay đổi nghĩa một ô đầu vào hoặc đầu ra: báo người kia, sửa trang này, rồi mới đẩy code. Đổi bên trong (câu lệnh cho AI, chọn model, cách lọc tin) thì tự do.
6. **Mỗi bộ máy có bài kiểm tự động.** Ít nhất kiểm được: đầu ra đúng hình dạng, có đủ ô bắt buộc, không lộ chữ tin học viên. Chạy bài kiểm trước khi đẩy.
7. **Đánh dấu bản.** Mỗi đầu ra ghi kèm số bản của bộ máy (`ban`). Sau này soi lại câu hay phiếu nào kém thì biết do bản nào viết.

## 2. Chỗ nối 1: Soạn câu cho CSKH

**Đang chạy:** câu riêng nhắc trả bài, cho người đã được nhắc 5 lần liền mà không đáp và ca "cần xem". File `copilot/server/cau-rieng.mjs`.
**Sẽ mở rộng** sang các việc khác (thầy nói 02/12): bảo lưu, tâm sự, xử lý vấn đề, giải đáp, check trình độ.

Hiện cả hai phần nằm chung một file:

| Phần trong file | Của ai |
|---|---|
| Ai cần soạn (`canSoan`), soạn trước lúc 00:05 và bù 10 phút một lần trong giờ làm, nghỉ 01:00–07:00 | Tính năng (thầy) |
| Nhớ nháp 4 ngày, có tin mới thì soạn lại, tối đa 3 lần soạn lại mỗi người mỗi ngày, trần $3/ngày cho phần soạn trước | Tính năng (thầy) |
| Đọc 40 tin gần nhất, gắn vai HV / CSKH / GV | Tính năng (thầy) lấy dữ liệu; Dũng được góp ý cần thêm gì |
| Sổ giọng (`GIONG`), 5 góc viết xoay vòng (`GOC`), câu lệnh cho AI, cách đọc tin để hỏi đúng người, đúng chuyện | Khả năng (Dũng) |
| Kiểm câu trước khi trả (độ dài, không lặp ý câu trước) | Khả năng (Dũng) |

### Đầu vào (đề nghị)

| Ô | Nghĩa | Đang có chưa |
|---|---|---|
| `viec` | Loại việc: `nhac_tra_bai`, `bao_luu`, `tam_su`, `xu_ly`, `giai_dap`, `check_trinh_do` | Chưa, hiện chỉ có nhắc trả bài |
| `xung` | Cách xưng: chị, anh, con, em | Có |
| `ho_so` | Gói, tuần thứ mấy trong khoá, ngày hết hạn, có đang bảo lưu không. Không có tên, Gmail, số điện thoại | Chưa đưa vào |
| `im_ngay` | Học viên im lặng bao nhiêu ngày | Có |
| `tin` | Tối đa 40 tin gần nhất: ai nói (HV, CSKH, GV), cách đây mấy ngày, chữ (cắt 260 ký tự), có clip hay ảnh không | Có |
| `dau_hieu` | Dấu hiệu máy bắt theo từ khoá (ốm, bận, hẹn gửi…), có thể sai | Có |
| `da_gui_chua_dap` | Các câu đã gửi mà học viên chưa đáp, để không lặp | Có |
| `cau_mau` | Vài câu mẫu thường ngày của lớp để bắt giọng | Có |
| `goc_ep` | Bên tính năng muốn ép một góc viết (không bắt buộc) | Chưa |

### Đầu ra (đề nghị)

| Ô | Nghĩa | Đang có chưa |
|---|---|---|
| `cau` | Câu đề xuất, tối đa 600 ký tự | Có |
| `goc` | Góc đã viết | Có |
| `do_tin` | `cao` hoặc `thap`: máy tự thấy câu này chắc tới đâu | **Chưa, đề nghị thêm** |
| `loai_ca` | `thuong` hoặc `kho`. Ca khó thì kèm `ly_do` ngắn (người nhà mất, khách giận, đòi tiền…) | **Chưa, đề nghị thêm.** Đây là phần audit phân loại ca thầy giao Dũng |
| `ban` | Số bản bộ máy | Chưa |
| `usd` | Tiền tốn cho lần này | Có |
| `loi` | Có lỗi thì chỉ trả ô này | Có |

Bên tính năng dùng `do_tin` và `loai_ca` thế nào là việc của thầy. Ví dụ: ca khó thì đưa lên đầu danh sách và tô đỏ, ca khó hoặc `do_tin` thấp thì buộc người đọc kỹ trước khi chép.

## 3. Chỗ nối 2: Phiếu đánh giá cuối khoá

**Đang chạy:** file `copilot/server/phieu-danh-gia.mjs`. Máy tự viết phiếu vào ngày trước ngày hết hạn. Viết xong là khoá, không viết lại. CSKH mở phiếu, lưu PDF rồi tự gửi. Thầy chê bản hiện tại "nhìn rõ là AI", Dũng đang làm thử bản sâu hơn.

| Phần trong file | Của ai |
|---|---|
| Lúc nào viết (ngày trước ngày hết hạn, lỡ thì bù), viết xong là khoá, nhận ra Nhắc 1 trên Pancake | Tính năng (thầy) |
| Trang xem và in phiếu, xuất ảnh, ai được mở phiếu (CSKH; sau này cả GV) | Tính năng (thầy) |
| Lấy dữ liệu: hồ sơ, số ngày bảo lưu, bài đã học theo chương, lời sửa GV trên Pancake | Tính năng (thầy) lấy; Dũng được góp ý cần thêm gì |
| Chọn lời sửa nào đưa vào (bỏ tin mẫu, giữ tối đa 70 tin rải đều), câu lệnh cho AI, giọng, luật "mỗi ý phải có nguồn" | Khả năng (Dũng) |

### Đầu vào (đang có)

- Khoá: mã, gói, ngày bắt đầu, ngày kết thúc, các đợt bảo lưu.
- Số tuần học thật (đã trừ bảo lưu), số lần gửi clip.
- Bài đã học theo thời gian, kèm chương.
- Tối đa 70 lời sửa của GV: mã tin (`m1`, `m2`…), ngày, chương, chữ (cắt 420 ký tự).
- Giáo trình đang học. Hiện cố định bản 7. **Từ 01/01/2027 phải theo từng học viên, bản 7 hay bản 8.**

### Đầu ra (đang có)

| Ô | Nghĩa |
|---|---|
| `xung` | Cách GV gọi học viên |
| `chuong` | Mỗi chương: tối đa 3 ưu điểm, 2 chỗ cần khắc phục, kèm nguồn |
| `tieu_chi` | Đủ 5 mục: Kỹ thuật, Nhịp, Sắc thái, Đọc nốt, Siêng năng. Mỗi mục một trong 6 mức: Rất tốt, Tốt, Khá, Đang tiến bộ, Cần luyện thêm, Chưa đủ dữ liệu |
| `loi_thay` | 3–5 câu thầy nói riêng với học viên |
| `chang_tiep` | 1–2 câu: chặng tiếp theo tập gì, vì sao hợp |

Luật đang chạy: ý nào không có nguồn thì bỏ. Mã tin không được hiện trong câu chữ.

**Đề nghị thêm:** `ban`. Và nếu GV cần đọc phiếu (gói Đồng hành), thêm một phần **chỉ cho GV, không gửi khách**: điểm yếu thật, hướng sửa bài tiếp.

**Cần hai người chốt:** 5 tiêu chí và 6 mức hiện ra trước mắt khách, nên vừa là nội dung chuyên môn vừa là giao diện. Đề nghị: Dũng đề xuất danh sách tiêu chí và mức, thầy duyệt. Đổi danh sách này là đổi chân cắm.

## 4. Code nằm đâu và lên máy chạy thật bằng cách nào (QUAN TRỌNG)

Đây là chỗ dễ vỡ nhất.

- Trợ lý **chạy thật từ thư mục cũ trên máy Mac của thầy** (`VIBECODE TEAM SB/copilot`). Thư mục `copilot/` trong kho GitHub chỉ là **bản chụp**. Thầy chạy `scripts/dong-bo-copilot.sh` để kéo bản chụp vào kho.
- Vì vậy, nếu Dũng sửa thẳng `copilot/` trong kho rồi đẩy lên:
  1. Máy chạy thật **không thấy** thay đổi đó.
  2. Lần đồng bộ sau, git phải trộn bản của Dũng với bản chụp từ máy thầy, nên **dễ đụng nhau**.

Ba cách, cần thầy và Dũng chọn một:

| Cách | Làm thế nào | Được | Mất |
|---|---|---|---|
| A. Dũng gửi, thầy chép | Dũng làm trên kho, xong báo. Claude bên thầy chép phần bộ máy vào thư mục cũ rồi khởi động lại Trợ lý | Không đổi gì lớn | Chậm, mỗi lần đều phải qua thầy |
| B. Tách bộ máy ra thư mục riêng | Phần khả năng dời ra thư mục `copilot/kha-nang/`, chỉ Dũng sửa. Phần tính năng chỉ gọi 2 hàm `soanCau(dauVao)` và `vietPhieu(dauVao)`. Máy thầy kéo riêng thư mục đó từ GitHub về | Ranh giới rõ ngay trong code, ai sửa file nào là biết | Phải dời code một lần, phải có cách kéo thư mục đó về máy chạy thật |
| C. Chờ máy chủ chung | Khi có máy chủ chung, mọi thứ chạy từ kho GitHub, không còn thư mục cũ | Gọn nhất về lâu dài | Chưa có máy chủ chung |

Claude đề nghị: **làm B ngay, C khi có máy chủ chung**. Trong lúc chưa dời xong thì dùng A.

## 5. File nào của ai (đề nghị)

| File / thư mục | Của ai |
|---|---|
| `frontend/`, `backend/` (web Hồ sơ và Đăng ký ca mới) | Thầy Minh |
| `copilot/extension/` phần khung CSKH, Sales, Quản lý | Thầy Minh |
| `copilot/server/nhac-tra-bai.mjs`, `tag-bao-luu.mjs`, `the-hoc-vien.mjs`, `gui-thu.mjs`, `quyen-video.mjs` | Thầy Minh |
| Phần luồng trong `cau-rieng.mjs`, `phieu-danh-gia.mjs` (giờ chạy, nhớ nháp, trần tiền, trang phiếu) | Thầy Minh |
| Phần bộ máy trong `cau-rieng.mjs`, `phieu-danh-gia.mjs` (giọng, góc, câu lệnh cho AI, luật nguồn); sau này là `copilot/kha-nang/` | Dũng |
| Trợ lý của GV mục sửa bài: `prompts.mjs`, `ref-sua-bai.mjs`, `giong-sua-bai.txt`, `so-tay-sua-bai.txt`, khung GV trong extension | Dũng |
| Kiểm thử, quét, theo dõi vi phạm và kỷ luật GV | Dũng |
| `copilot/lib/ai.mjs` (gọi AI, ghi tiền) | Dùng chung. Đổi gì phải báo người kia |
| `docs/ban-do-he-thong.md`, trang này | Dùng chung. Ai đổi phần nào thì sửa ngày ở đầu mục đó |

Chỗ nối số 3, sẽ có sau 01/01/2027: **bộ máy đọc nhận xét sửa bài ra tiến độ học viên, rồi ghi vào web Hồ sơ.** Dũng làm bộ máy đọc; thầy làm chỗ lưu và chỗ hiện trên web. Khi bắt đầu, thêm một mục như mục 2 và 3 vào trang này.

## 6. Còn phải chốt

1. Chọn cách A, B hay C ở mục 4.
2. Thêm `do_tin`, `loai_ca`, `ban` vào đầu ra soạn câu: đồng ý không?
3. Danh sách 6 loại việc ở ô `viec`: đúng và đủ chưa?
4. 5 tiêu chí và 6 mức của phiếu: Dũng đề xuất, thầy duyệt. Đồng ý không?
5. Phiếu có thêm phần chỉ cho GV không?
6. Ai lo bài kiểm cho từng bộ máy, và chạy bằng lệnh nào trước khi đẩy?
