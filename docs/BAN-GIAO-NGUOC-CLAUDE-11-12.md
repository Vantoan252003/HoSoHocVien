# Bàn giao ngược cho Claude (11/12/2026)

Antigravity soạn lúc `00:27` ngày `11/12/2026` theo yêu cầu của Thầy Minh, tổng hợp toàn bộ bối cảnh, quá trình làm việc, các vòng brainstorm (cả phương án đã chốt lẫn đã bác), các thư đã trao đổi với Quốc Dũng, **nghiệm cuối cùng của Bot Zalo giao ca**, và các việc đang dở từ `08/12` đến `11/12/2026`.

**Bảo mật:** Không có tên học viên thật, Gmail/SĐT học viên, hay thu nhập cá nhân của giáo viên trong file này.

---

## 0. Tóm tắt nhanh & Trạng thái đĩa / Git

- **Trọng tâm đã làm:** Chủ yếu xử lý trọn vòng thiết kế, thử nghiệm, rà soát hành trình GV (Employee Journey) và chốt quy tắc **Bot Zalo phân công ca tồn/gấp** (`Bot Phân công Sửa bài`, nhóm Zalo **`PHÂN CÔNG`**) với Quốc Dũng.
- **Trạng thái Git:** **Chưa `git commit`, chưa `git pull`, chưa `git push` bất cứ gì.** Các thay đổi cũ chưa commit từ `08/12` (`docs/ban-do-he-thong.md`, `docs/hop-dong-tinh-nang-kha-nang.md`, `docs/san-pham-moi.md`, `docs/thu-nghiem/`, `.claude/`) vẫn giữ nguyên y như lúc bàn giao.
- **File duy nhất đã chỉnh sửa trên máy:** `/Users/user/Documents/VIBECODE TEAM SB/thong-bao-GV/Thong-bao-bot-giao-viec_NHAP_09-12.html` (sửa lúc `17:04` ngày `08/12`, hiện **đã cũ** so với các quy tắc mới chốt ngày `09–10/12`, cần cập nhật lên bản V4).
- **File mới tạo trong kho:** `docs/BAN-GIAO-NGUOC-CLAUDE-11-12.md` (chính file này).
- **Chưa gửi thư chính thức nào cho team GV.** Mọi thư gửi cho Quốc Dũng đều đã được Thầy Minh duyệt trước khi gửi.

---

## 1. Phần dự án chung (Hồ sơ học viên / Kế hoạch 15/12 / Phiếu đánh giá)

### 1.1. Các điểm Thầy Minh chốt sáng 08/12
1. **Ngày 15/12 nhân viên dùng WEB CŨ (cổng `8765`) và Trợ lý hiện tại.** Web React (`ho-so-hoc-vien`, cổng `3000`/`8000`) **chưa dùng cho đợt 15/12**; các hạng mục `4E` (CSKH) và `4G` (hai dòng sản phẩm) cho `15/12` làm trên web cũ (`~/Documents/VIBECODE TEAM SB`) và Trợ lý, sau `15/12` mới chép sang React.
2. **Đính chính:** `WU` là đơn vị khối lượng việc của GV (không phải giờ làm). Lịch `kiem-9h-tien-do-dung` trên MAC-M1 đã tắt rồi (chỉ còn 3 lịch Drive cần tắt: `canh-thu-dung`, `canh-thu-dung-dem`, `bao-cao-drive-hang-ngay`).
3. Đã kiểm tra chế độ chỉ xem toàn bộ 2 công cụ trên web React (`http://127.0.0.1:3000`, 6 tab Hồ sơ + 9 tab Đăng ký ca) — không có lỗi console/API; ghi nhận vài lỗi giao diện nhỏ ở khung hẹp (nút nổi `Hỏi nhanh /` đè nút dưới, thanh tab tràn ngang, ngày mặc định tab Vi phạm là `2026-11-27`).

### 1.2. Đề xuất sửa sổ tay dự án (CHƯA LƯU VÀO FILE)
- Thầy giao soạn phần cập nhật mục 1–7 của `docs/ban-do-he-thong.md` (sự cố sheet đã sửa `06/12`; Việc hôm nay máy chủ tính từ `04/12`; phân công `07/12`; `15/12` dùng web cũ `8765`; giữ nguyên mục 0 và mục 8) và cập nhật mục `4G` của `~/Documents/VIBECODE TEAM SB/copilot/docs/ke-hoach-cong-bo-15-12.md` (3 chỗ lệch: tới `31/12` vẫn nhận Drive cũ + PDF cũ; huy hiệu Đồng hành tính cả khoá 24 tuần; chưa có danh sách người được huy hiệu vì phải sửa máy quét bỏ mức cắt 20.000 hội thoại và nối page nhỏ + Zalo).
- Do bản dự thảo dài nên Thầy bảo gom thành báo cáo tóm tắt gửi về Gmail của Thầy để Claude thẩm trước khi lưu: **mã thư `1a251955e3fb5037`** (`08/12 00:37`). **Cả 2 file gốc vẫn chưa sửa.**

### 1.3. Phiếu đánh giá cuối khoá (`phieu-danh-gia.mjs`)
- Đã kiểm tra code đang chạy tại `/Users/user/Documents/VIBECODE TEAM SB/copilot/server/phieu-danh-gia.mjs` (đã chuyển về Thầy phụ trách từ `07/12`, hạng mục P1 trước `12/12`). Chưa sửa code hay tạo 10 phiếu mẫu. Lưu ý: đầu vào `tien-do.json` vẫn dừng ở bản chạy tay từ `28/11`.

---

## 2. Lịch sử trao đổi & mốc sự kiện Bot Zalo (`08/12 – 10/12`)

Toàn bộ lịch sử nằm trong Gmail của Thầy (`hoangminhthomas@gmail.com`) với Quốc Dũng (`lbqdung@gmail.com`):

| Thời gian | Chiều | Mã thư Gmail | Nội dung chính |
|---|---|---|---|
| `08/12 15:36` | Dũng → Thầy | `1a254cc96d90acd2` | Bàn giao toàn bộ quy tắc Bot Zalo (`BAN_GIAO_QUY_TAC_BOT_ZALO_08-12.md`, chạy lúc 15:30, commit `4c86274` trên GitHub). |
| `08/12 15:59` | Dũng → Thầy | `1a254e15694fe165` | Xin duyệt mẫu ghi ca chuyển (`nhận chuyển từ [GV A] ([lý do])`, dòng `⏭️` ở phần Soát lại) và hỏi áp luật không gia hạn cho ca hết ca / tự chuyển. |
| `08/12 16:05` | Thầy → Dũng | `1a254e67085cbf09` | Yêu cầu bot bắn dãy tin nhắn giả định (7 nhóm tình huống, dữ liệu giả) vào nhóm Zalo thử để Thầy xem thực tế. |
| `08/12 16:16` | Dũng → Thầy | `1a254f07807e0d7b` | Đã bắn xong 25 tin mẫu (`TIN_MAU_BOT_ZALO_08-12.md`), đổi tên bot thành `"Bot Phân công Sửa bài"`, bỏ mục báo Sales pin quá 60 phút lúc 16:13. |
| `08/12 16:57` | Thầy → Dũng | `1a255163e94a5faf` | Chốt triển khai từ `09/12` (chỉ ghi sổ), thêm chữ `chờ`, bỏ pin tên `👤 Quốc Dũng, Thầy Minh`, duyệt mẫu chuyển ca 15:59 (gom chung mọi ca nhận chuyển 30p không gia hạn), dẹp đọc nhóm Messenger, tự né Check trình độ & Gửi tài liệu, cơ chế bù ca khó, **bắt buộc xuất sổ tạm tính hằng ngày**. |
| `08/12 17:06` | Thầy → Dũng | `1a2551edd5e16582` | Cập nhật: **tạm thời dẹp toàn bộ lệnh GV gõ trả lời bot** (`xong`/`nhận`/`chuyển`/`sai`/thả tim), bot tự soát qua Pancake. |
| `08/12 17:09` | Thầy → Dũng | `1a255215fdd42aa7` | Chốt lộ trình chế tài: 3 ngày đầu chỉ ghi sổ + xuất sổ tạm tính; từ ngày thứ 4 áp dụng chế tài theo khung `03/12` (tối cùng ngày Thầy nới giai đoạn làm quen thành **3–5 ngày đầu** để fix bug). |
| `08/12 17:41` | Dũng → Thầy | `1a2553e6538b1f53` | Đã chạy bản mới từ `17:40`, tên nhóm Zalo là **`PHÂN CÔNG`**, sổ tạm tính (`.xlsx`) tự xuất `03:05` sáng, Bảo lưu là việc GV (`0,3 WU`), bỏ đọc Messenger, tắt lệnh gõ. Chưa làm được đọc group case khó. |
| `08/12 21:23` | Thầy → Dũng | `1a25609d9a433920` | Báo bug thực tế tối `08/12` (1 GV nhận 4 ca, đẩy 3 ca khó nhưng bot chấm `1/4`); đề xuất cơ chế Quản lý duyệt bằng ngôn ngữ tự nhiên (AI suy luận + xác nhận lại 1 dòng). |
| `08/12 22:12` | Tự gửi Thầy | `1a25636dfeebb9ce` | Nháp mail gửi GV (bản chữ dài — Thầy chê rối). |
| `08/12 22:14` | Tự gửi Thầy | `1a2563851cf23812` | Nháp mail gửi GV bản HTML gọn hơn (V1 đẹp). |
| `08/12 22:15` | Thầy → Dũng | `1a25639769dd3251` | Gửi bản V1 đẹp sang Dũng thẩm định. |
| `08/12 22:24` | Tự gửi Thầy | `1a25641b50b42743` | Nháp mail gửi GV bản **V2** (thêm bảng 4 khái niệm, thêm mục chụp ảnh Meta, bảng chế tài sòng phẳng không sugarcoat). |
| `08/12 22:25` | Thầy → Dũng | `1a25642c1e5e0939` | Gửi bản **V2** sang Dũng thẩm định song song. |
| `08/12 22:31` | Tự gửi Thầy | `1a25647d7975514d` | Nháp mail gửi GV bản **V3** (đưa khối **`Bot hoạt động thế nào? — HOW THIS WORKS` 4 bước** lên ngay đầu thư). |
| `09/12 00:37` | Dũng → Thầy | `1a256849464280c6` | Báo cáo thẩm định V2: đã bật hiển thị danh tính người xử lý + `chờ quản lý xác nhận` từ `23:37` 08/12; xác nhận chưa có AI quét ảnh Meta; bot gửi trễ 2–4p; báo câu hỏi phạt kép khi sót hết ca; xác nhận group case khó là nhóm Zalo. |
| `09/12 18:48` | Dũng → Thầy | `1a25aa29c7f29b0f` | Báo cáo điều tra và fix lỗi sót hội thoại (gây 21 lượt-ca chấm chưa xong oan cho 7 GV ngày 09/12) + máy bot ngủ chập chờn (`14:40–17:09`) gây lệch hạn; bật bản sửa từ `19:00` (đọc lại tin mới nhất trước khi soát/giao). |
| `09/12 18:46` | Thầy → Dũng | `1a25aa0c2c31d97b` | Chốt 4 nội dung: (1) rút gọn `chờ Xh/Xp`; (2) đổi `Soát lại` thành `📝 Tiến độ lượt`; (3) Đường 1 quét group case khó qua Pancake; (4) khung khẩu phần mới `2,5 WU / max 6 ca` + cuối ca + quét vào trễ. |
| `09/12 19:21` | Dũng → Thầy | `1a25ac01c644d70b` | Đã chạy bản mới (`chờ`, `📝 Tiến độ lượt`, `2,5 WU / max 6 ca`, trang `VAO_CA`) từ `19:30`. Báo Đường 1 kẹt vì tài khoản Pancake của Dũng không có quyền xem trang Zalo số phụ Thầy Minh; hôm `09/12` có 1 ca Thầy nhận xử trên `REPORT CASE KHÓ (ONL)` nhưng bot không biết nên giao vòng cho 4 GV khác bị quá hạn oan. |
| `09/12 19:35` | Thầy → Dũng | `1a25acd395dd5966` | Gửi kiến nghị rà soát **7 kẽ hở hành trình GV (Employee Journey)** yêu cầu bên Dũng gửi báo cáo đề xuất hướng xử lý. |
| `10/12 13:19` | Dũng → Thầy | `1a25e9b9ff64a859` | Báo cáo đề xuất chi tiết cho cả 7 kẽ hở (dựa trên dữ liệu thật 199 ca hai ngày `08–09/12`). |
| `10/12 23:16` | Thầy → Dũng | `1a260be5e8e916b1` | **Thư chốt cuối cùng** trả lời toàn bộ 7 kẽ hở + chốt biên độ nghiệm thu `+10 phút` + bỏ dòng công khai `"vào ca trễ"` khỏi nhóm chung. |

---

## 3. Quá trình Brainstorm — Các phương án ĐÃ CÂN NHẮC & ĐÃ BÁC

Ghi lại để Claude không đề xuất lặp lại những phương án Thầy đã loại:

1. **Bãi bỏ Bot Zalo → dùng Tag tên GV trực tiếp trên Pancake ngay (`09/12`):**
   - *Đã thảo luận sâu:* Ưu điểm là GV ở yên trên Pancake lọc 1 tag tên mình; nhưng vướng 5 bẫy: (a) nếu giao 1 cục cả ca thì GV ẩm ương ngâm bài tới cuối ca mới nổ; (b) Pancake không báo chuông khi có tag mới; (c) Tag không hiện rõ độ GẤP / thời gian chờ / hạn 30p / nhận chuyển; (d) GV tự bấm gỡ tag được + phải mở khoá luật an toàn cho máy tự ghi tag lên Page lớn thật; (e) rủi ro vỡ tiến độ `15/12` khi Dũng đang gánh thử Trợ lý sửa bài và audit WU.
   - *Quyết định của Thầy:* **BÁC chuyển sang Tag ngay** — giữ kế hoạch gốc là **Bot Zalo** cho giai đoạn chưa công bố Extension; sau `15/12` khi có máy chủ chung cho cả đội sẽ chuyển thẳng lên **nút `Làm` trên Extension** (giống nút `Làm` của CSKH, bấm Pass nhảy ca sang người khác ngay).

2. **Gộp tất cả GV vào 1 tin nhắn Zalo duy nhất mỗi lượt (`09/12`):**
   - *Quyết định của Thầy:* **BÁC** — giữ **tách riêng từng bong bóng cho từng GV** để mỗi GV dễ nhìn phần mình. Chỉ tối ưu sự rối mắt bằng cách rút gọn chữ `chờ` và đổi mẫu `🔎 Soát lại` sang mẫu `📝 Tiến độ lượt ...`.

3. **Bắt GV gõ lệnh trả lời bot (`xong`, `nhận`, `chuyển`, `sai`, thả tim, hoặc `"vào ca"`) (`08–10/12`):**
   - *Quyết định của Thầy:* **DẸP TOÀN BỘ** — tạm thời GV **không phải gõ bất kỳ lệnh nào** trả lời bot; hoàn thành bot tự soát từ Pancake.

4. **Đặt trần tổng `4 WU / lượt` khi dồn nợ vào trễ (Mục 3b của Dũng) & tách khẩu phần riêng cho Trainee (Mục 3c của Dũng) (`10/12`):**
   - *Quyết định của Thầy:* **BÁC CẢ HAI.**
     - Không tách khẩu phần riêng cho Trainee — dùng 1 chuẩn chung `2,5 WU / lượt` cho mọi GV.
     - Không xử lý vào trễ kiểu nhồi bài vào 1 lượt rồi cắt trần `4 WU`, mà **kéo dài thêm thời gian cuối ca tương ứng** với số thời gian trễ để GV làm bù.

5. **Tách cộng/trừ WU thành dòng tiền riêng trên phiếu lương để tránh nhảy bậc lương (Mục 4B của Dũng) (`10/12`):**
   - *Quyết định của Thầy:* **BÁC.** Yêu cầu Dũng lập **sổ cái khai báo vi phạm cộng/trừ WU** (dù tạm thời); khi audit hằng ngày thì **trừ/cộng thẳng vào tổng WU của ca đó trong bảng WU hằng ngày** (vd 4 tiếng đạt `40 WU`, bị trừ `1 WU` thì ghi thẳng còn `39 WU`).

6. **Bắt GV ghi đầy đủ `Mã khoá – Tên học viên – câu hỏi` khi pin lên `REPORT CASE KHÓ (ONL)` (`10/12`):**
   - *Quyết định của Thầy:* **Rút gọn** — GV chỉ cần **gửi ảnh chụp + copy đúng tên học viên trên Pancake** là đủ.

7. **Ghi dòng công khai `"vào ca trễ 35p, bù 1,5 WU"` ngay đầu bong bóng trong nhóm chung `PHÂN CÔNG` (`10/12`):**
   - *Quyết định của Thầy:* **BỎ khỏi nhóm chung** — chỉ ghi vào sổ và bản tạm nghiệm thu gửi riêng cho từng GV lúc `08:00` sáng.

8. **Hứa trong Thông báo GV rằng `"AI quét ảnh chụp Meta và nhận diện giọng văn"` (`08–10/12`):**
   - *Thực tế Dũng xác nhận (`09/12` & `10/12`):* **Chưa làm được ngay** trong code (chưa test bot Zalo nhận ảnh không tag, và ảnh có tên học viên nên phải đọc chữ trên máy). Chốt trước mắt theo **Bước 1: Quản lý xác nhận tay, sổ ghi miễn không trừ ai** — không ghi lời hứa AI quét ảnh Meta vào thông báo chính thức khi chưa có code.

---

## 4. NGHIỆM CUỐI CÙNG — Quy tắc Bot Zalo đã chốt tới `11/12/2026`

Đây là bộ quy tắc chốt cuối cùng (đã gửi Dũng ở thư `1a260be5e8e916b1` tối `10/12`):

### 4.1. Kênh, Giao diện & Hiển thị
- **Nhóm Zalo:** **`PHÂN CÔNG`** · **Tên bot:** **`Bot Phân công Sửa bài`** (chờ Dũng đổi ảnh đại diện cho thân thiện hơn).
- **Tách riêng 1 bong bóng cho từng GV** mỗi lượt (không gom chung).
- **Thời gian chờ chỉ 1 đơn vị, làm tròn:** dưới 60 phút ghi phút (`chờ 36p`), từ 60 phút làm tròn giờ (`chờ 2h`, `chờ 6h`).
- **Hạn trên bong bóng:** tính theo **giờ bot thực sự gửi + 30 phút** (vd gửi `09:03` → `hạn 09:33`).
- **Ca chuyển sang GV B:** ghi rõ `nhận chuyển từ [GV A] (quá hạn / hết ca)` (từ lần 2 ghi `chuyển lần N`).
- **Bỏ dòng pin tên `👤 Quốc Dũng, Thầy Minh`** ở đầu bong bóng quản lý (vẫn giữ nội dung báo hoàn tiền/nghỉ học/chê khoá học/ca gấp giờ trống).
- **Bỏ dòng công khai `"vào ca trễ ..."`** ở đầu bong bóng nhóm chung `PHÂN CÔNG`.
- **Mẫu tin tiến độ thay cho `🔎 Soát lại`:**
  ```text
  📝 Tiến độ lượt 14:30
  GV A (2/3)
  GV B (4/4)
  GV C (1/3)

  Ghi chú:
  - Học viên 1 (GV A) - chưa xử lý - đã chuyển GV B
  - Học viên 2 (GV C) - đã đẩy group case khó (Thầy Minh đã xử lý)
  - Học viên 3 (GV C) - chưa xử lý - chuyển lượt sau
  ```
  *(Chỉ liệt kê ca phát sinh trong `Ghi chú:`; nếu tất cả xong đủ thì ẩn mục `Ghi chú:`. Không hiện `chờ QL xác nhận` sau khi Đường 1 đọc được group case khó.)*
- **GV không cần gõ lệnh trả lời bot** (`xong`/`nhận`/`chuyển`/`sai`/thả tim đều tắt).

### 4.2. Lọc ca & Né việc Sales
- **Bỏ hẳn bước đọc nhóm Messenger (`Team GV & Sales Online`).**
- **Tự nhận diện và né việc Sales trên Pancake:** Check trình độ (không có tag `HỌC VIÊN`), Gửi tài liệu nhập học, hỏi học phí/gia hạn/sách/địa chỉ.
- **Bảo lưu là việc của GV (`0,3 WU`)**, không gạt sang Sales.
- **Không giao GV:** ca hỏi hoàn tiền, xin nghỉ học, chê khoá học/phương pháp (chuyển báo Quản lý); khung giờ `03:00–08:00` sáng. *(Học viên than chờ lâu về bài vở vẫn giao GV và xếp `GẤP`.)*

### 4.3. Khung Khẩu phần GV & Biên độ nghiệm thu
- **Khẩu phần tiêu chuẩn (`≥ 30 phút` còn lại trong ca):** tối đa **`2,5 WU / lượt`** (= `5 WU/giờ`) và tối đa **`6 cases / lượt`**. Áp chung 1 chuẩn cho mọi cấp bậc (không tách Trainee).
- **Ca trễ giữ lại cho chính mình (`TRỄ, làm ngay`):** tính **bổ sung thêm**, **KHÔNG thay thế** khẩu phần lượt mới.
- **Ca nhận chuyển cho GV khác (GV B nhận từ GV A):** tính **thay thế vào trong khẩu phần** của GV B. Mọi ca nhận chuyển đều có hạn **30 phút, không gia hạn** (dù chuyển do quá hạn hay hết ca).
- **Khẩu phần cuối ca:**
  - Còn **15–29 phút**: tối đa **`2 WU`**.
  - Còn **dưới 15 phút**: **không giao Sửa bài (`1 WU`)**, chỉ giao ca nhẹ `0,3 WU` (Giải đáp / Xử lý vấn đề / Bảo lưu), tổng tối đa **`1 WU`** (nếu vào ca đúng giờ).
  - **Ân hạn lượt cuối:** ca **mới giao ở lượt cuối** được **đủ 30 phút từ lúc bot gửi** (dù lấn qua giờ hết ca), xong trong khoảng đó tính đúng hạn, không tạm giữ WU; **không tính thêm tiền giờ ca**. Ca tồn từ lượt trước hết ca chưa xong vẫn giữ luật tạm giữ WU ca.
- **Biên độ nghiệm thu nội bộ `+10 phút` (áp dụng chung trên sổ):**
  - Trên bong bóng vẫn ghi hạn 30 phút để giữ nhịp, nhưng khi nghiệm thu trên sổ mở rộng **biên độ `+10 phút`** (tức ca 30p xong trong **40 phút** kể từ giờ bot gửi thật vẫn tính **đúng hạn, đủ WU**; ca lượt cuối cũng hưởng `+10p` tương tự).
  - Nếu ca `GẤP` / `nhận chuyển` đã chuyển sang GV B ở lượt kế nhưng GV A kịp gửi trong 10 phút biên độ trước khi GV B trả lời → tính GV A đúng hạn và miễn mẫu số cho GV B.
  - Giữ làm vùng đệm nội bộ, không ghi "40 phút" trên bong bóng.

### 4.4. Đo "vào ca trễ" & Bù thời gian
- Đo bằng **thời điểm tin nhắn trả lời đầu tiên của GV trên Pancake** kể từ **giờ bắt đầu ca đăng ký** trên sheet.
- Có tin trả lời đầu tiên trong **`≤ 15 phút`** từ đầu ca → **vào đúng giờ**.
- Quá 15 phút (khi đầu ca có bài để làm) → **vào trễ**: tính **số WU phải làm bù** theo tỷ lệ **`1 WU / 15 phút trễ`** *(đây là phần việc phải làm bù, **không phải số WU bị trừ phạt**)*, và **kéo dài thêm thời gian cuối ca tương ứng** để GV xử lý bù số WU đó (không ép nhồi vào 1 lượt 30 phút).
- **Tiền giờ phần kéo dài:** **KHÔNG tính thêm tiền giờ ca** cho phần thời gian kéo dài cuối ca, vì đây là làm bù cho số phút đã vào trễ ở đầu ca (tổng giờ hưởng lương vẫn đúng số giờ ca đã đăng ký).

### 4.5. Trùng ca giao thời (`:25–:32`)
- Trước khi chia bài, nếu GV đang trực có dấu **`"đã xem"` trong 10 phút gần nhất** → giao thẳng cho GV đó.
- Nếu vẫn lỡ trùng: sổ ghi **`"trùng giao thời, miễn"`** và **không tính vào mẫu số `a/b`** trên `📝 Tiến độ lượt`.

### 4.6. Group `REPORT CASE KHÓ (ONL)` (Đường 1 qua Pancake) & Lỗi Meta
- **Đường 1:** Bot đọc tin nhóm `REPORT CASE KHÓ (ONL)` qua đường **Pancake** của tài khoản **Zalo số phụ Thầy Minh** (chỉ đọc thụ động, không dùng tool cào app Zalo).
- **Quy chuẩn pin cho GV:** chỉ cần **gửi ảnh chụp + copy đúng tên học viên trên Pancake**. Người nhận xử lý trả lời vào đó, xong ghi **`done`**.
- Khi thấy GV pin đúng quy chuẩn → bot tự dừng đồng hồ, tự xác nhận hoàn thành đủ lượt (bỏ `chờ QL xác nhận`), rút khỏi hàng chờ Junior, giao bù ca mới và ghi riêng 1 cột trong sổ tạm tính.
- **Cảnh báo mất kết nối:** lỗi đọc trang Zalo 2 lượt liền → báo quản lý, tạm không tự trừ oan.
- **Khi Pancake lỗi dùng Meta:** trước mắt theo **Bước 1** (Quản lý xác nhận tay, sổ miễn không trừ ai).

### 4.7. Lộ trình chế tài, Sổ sách & Tạm nghiệm thu hằng ngày
- **3–5 ngày đầu (từ `09/12`) chỉ ghi sổ làm quen & fix bug, CHƯA cộng/trừ WU hay phạt thật.** Sau giai đoạn làm quen (khi hệ thống ổn định) mới bật áp dụng chính thức (thông báo rõ ngày bắt đầu tính thật cho GV).
- **Khung chế tài đầy đủ vẫn giữ nguyên bản `03/12`** (áp dụng sau giai đoạn làm quen):
  - Xong trong 30 phút (+ biên độ nghiệm thu nội bộ `10 phút`): đủ WU.
  - Ca `TỒN` xong ở lượt trễ (30–60p): **nửa WU** (bài không đạt chất lượng = `0 WU` theo chính sách lương).
  - Quá hạn **trong ca** bị người khác làm thay (sau hạn): người bỏ **`−1 WU`**, người làm thay **`+1 WU`** *(người bỏ chỉ bị trừ khi đã có người khác làm xong)*.
  - **Ca nhận chuyển mà bỏ (không làm trong ca):** **giữ nguyên luật `−2 WU + tạm giữ WU ca`** (áp dụng chung hạn 30 phút không gia hạn cho mọi ca nhận chuyển).
  - **Sót hết ca (dù chỉ 1 ca) — ĐÃ BỎ PHẠT KÉP:** **chỉ tạm giữ WU riêng ca đó** (Quản lý xét trong 24 giờ), **BỎ khoản `−1 WU`** (`−1 WU` chỉ áp cho quá hạn trong ca; ca sót hết giờ sang người ca sau tính như ca bình thường).
  - **Thưởng tuần:** tự làm xong `100%` ca bot giao cả tuần (tính cả ca trễ 1 lượt) → `Tổng WU tuần × WU/giờ TB tuần × 175đ`.
  - **Gây hậu quả nghiêm trọng:** GV **bồi hoàn 100% học phí kỳ đó** (Thầy Minh kết luận từng vụ, nằm ở Nội quy & hợp đồng).
- **Sổ cái khai báo vi phạm cộng/trừ WU:** Dũng lập sổ cái riêng (dù tạm thời); khi audit hằng ngày **điền cộng/trừ thẳng vào tổng WU của ca đó** trong bảng WU hằng ngày (vd `40 WU → 39 WU`).
- **Tạm nghiệm thu riêng hằng ngày lúc `08:00` sáng cho từng GV** (5–8 dòng kết quả ngày hôm trước + tên ca ghi lỗi) để đảm bảo quyền giải trình trong 24 giờ (không gửi nhóm chung). **Kênh gửi:** ưu tiên bot nhắn riêng trên Zalo; nếu Zalo không nhắn riêng được thì **tự động gửi thẳng qua Gmail của từng GV**. *(Ghi chú ngoại lệ luật an toàn: Thầy đã duyệt ngoại lệ cho bot tự gửi bản tạm nghiệm thu `08:00` sáng này cho **nội bộ GV**; luật cấm máy tự gửi tin/thư cho **học viên** vẫn giữ nguyên tuyệt đối.)*
- **3 nguyên tắc cứng Thầy giữ không bàn lại:**
  1. Giữ luật bồi hoàn **100% học phí kỳ đó** khi gây hậu quả nghiêm trọng (Thầy Minh kết luận từng vụ, nằm ở Nội quy & hợp đồng).
  2. Luôn **tạm giữ WU riêng ca đó** khi sót dù chỉ 1 ca.
  3. Người bỏ ca **chỉ bị trừ `−1 WU` khi đã có người khác làm xong** ca đó (sau hạn).

---

## 5. Các việc đang dở / Cần Claude làm tiếp

### Gấp (ưu tiên ngay `11/12`)
1. **Nhắc Thầy cấp quyền trang Zalo số phụ Thầy Minh trên Pancake cho tài khoản của Dũng** — đây là nút thắt duy nhất đang chặn Đường 1 đọc `REPORT CASE KHÓ (ONL)` (hôm `09/12` đã gây phạt oan 4 GV ở 1 ca Thầy giữ xử).
2. **Theo dõi phản hồi của Dũng cho thư chốt `23:16` ngày `10/12` (`1a260be5e8e916b1`):** xác nhận Dũng đã code xong biên độ `+10p`, đo vào ca bằng tin nhắn đầu tiên + kéo dài cuối ca, bỏ phạt kép, giao theo dấu `"đã xem"`, kênh gửi riêng 8h sáng (Zalo/Gmail), và mẫu sổ cái khai báo vi phạm cộng/trừ WU.
3. **Soạn bản Thông báo GV cuối cùng (V4) & gửi chính thức cho team GV:**
   - Dựa trên khung **`HOW THIS WORKS` 4 bước** của bản V3 (xem trong Gmail Thầy mã `1a25647d7975514d`), nhưng **bắt buộc cập nhật cho khớp 100% Mục 4 ở trên**:
     - Đổi `2 WU` → **`2,5 WU / lượt` (tối đa `6 ca`)**;
     - Thêm quy định cuối ca (`15–29p`: `2 WU`; `<15p`: chỉ giao ca nhẹ `0,3 WU` tối đa `1 WU`; ca mới giao lượt cuối có đủ `30p` ân hạn, không tính thêm tiền giờ);
     - Đổi giờ gửi thực tế (*khoảng 2–4 phút sau mốc `:00`/`:30`, hạn 30 phút tính từ lúc bot gửi thật*);
     - Cập nhật mẫu tin nhắn dùng `chờ 2h / chờ 36p` (1 đơn vị) và mẫu `📝 Tiến độ lượt`;
     - Cập nhật quy định **pin `REPORT CASE KHÓ (ONL)`**: gửi ảnh chụp + copy đúng tên học viên trên Pancake;
     - **Sửa mục Meta:** bỏ câu *"AI quét ảnh và nhận diện giọng văn"*, đổi thành *"chụp màn hình gửi Quản lý xác nhận tay (không bị tính lỗi)"*;
     - Cập nhật mục "Bot KHÔNG giao": sửa *"phàn nàn"* thành *"hỏi hoàn tiền / nghỉ học / chê khoá học"*, thêm *"khách check trình độ, gửi tài liệu nhập học"*;
     - Cập nhật bảng chế tài: ghi rõ **bỏ phạt kép** ở dòng sót hết ca, bổ sung **vào ca trễ sau 15 phút → kéo dài thời gian làm bù**, và thông báo **08:00 sáng hôm sau nhận bản tạm nghiệm thu riêng (Zalo/Gmail) để giải trình trong 24 giờ**;
     - **KHÔNG** công khai vùng đệm nội bộ `+10 phút` trong thông báo (để giữ nhịp 30 phút).
   - Lưu đồng bộ bản V4 vào `/Users/user/Documents/VIBECODE TEAM SB/thong-bao-GV/Thong-bao-bot-giao-viec_NHAP_09-12.html`, trình Thầy duyệt rồi mới gửi GV.

### Quan trọng kế tiếp (trước mốc chốt `13/12` và công bố `15/12`)
4. **Thẩm định & lưu 2 file tài liệu đã đề xuất ngày `08/12`:** đọc thư `1a251955e3fb5037`, nếu ổn thì lưu cập nhật mục 1–7 của `docs/ban-do-he-thong.md` và mục `4G` của `ke-hoach-cong-bo-15-12.md`.
5. **Làm khung Phiếu đánh giá cuối khoá (`phieu-danh-gia.mjs`, P1 hạn trước `12/12`):** xây khung chuyên môn bản 1 + tạo 10 phiếu mẫu trình Thầy duyệt.
6. **Xử lý nốt 5 vấn đề dài hơi của Bot Zalo trước khi bật chế tài thật:**
   - **Đo độ đúng của AI phân loại ca** (chỗ hở cuối cùng còn sót từ bản audit `07/12`): yêu cầu Dũng chấm tay mẫu 30–50 ca/ngày trong tuần làm quen (mục tiêu đúng ~90%) và thêm cảnh báo quản lý khi AI lỗi quá 1 lượt hoặc chạm trần `3 USD/ngày`.
   - Chặn lách luật bằng **câu trả lời đối phó/câu giờ** (kiến nghị 8.1 của Dũng) và nối kết quả audit chất lượng (`0 WU`) vào điều kiện thưởng tuần `100%`.
   - Cân nhắc **hiệu ứng "mất hết động lực từ thứ Hai"** ở thưởng tuần đòi tròn `100%` (và xác nhận lại thưởng tuần cộng thẳng hay nhân hệ số cấp bậc).
   - Nhắc Dũng dời bot sang **máy chạy 24/7** (tránh lặp lại lỗi máy ngủ chập chờn chiều `09/12`).
   - Đọc/đối chiếu **sổ tạm tính hằng ngày** (`09–11/12`) cùng Thầy để chốt ngày chính thức bật chế tài.
7. **Các việc hệ thống khác còn treo từ `docs/BOI-CANH-ANTIGRAVITY.md` (chưa đụng tới trong phiên này):** tắt 3 lịch Drive cũ trên M1, kiểm tra gói token 500M, nhờ Toàn (IT) chuyển kho GitHub `HoSoHocVien` sang Private, cấp Gmail thử + bấm Allow cho Apps Script Drive (4F), rà vòng CSKH trên web cũ `8765` (4E), làm mã `4G` trên web cũ `8765`.
