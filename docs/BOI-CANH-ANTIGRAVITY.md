# Bối cảnh bàn giao cho Antigravity (08/12/2026)

Claude (chat "Hồ sơ React" trên máy M3) soạn ngày 08/12/2026. Tài liệu gom từ 9 chat Claude đang làm việc với thầy Minh, kế hoạch công bố 15/12, file phân nhiệm hai máy, các tài liệu trong kho và trí nhớ dự án. Chỗ nào chưa chắc thì có ghi **(chưa chắc)**.

**Không có dữ liệu học viên trong file này.** Đừng thêm vào.

---

## 0. Đọc trước khi làm gì

- **Người dùng là thầy Minh**, founder, không chuyên kỹ thuật. Trả lời bằng **tiếng Việt dễ hiểu**, gọi là "thầy", không dùng thuật ngữ khi không cần. Thầy hay viết tắt và không dấu.
- **Trước khi sửa gì, đọc theo thứ tự:**
  1. File này.
  2. `docs/ban-do-he-thong.md`: bản đồ toàn hệ thống. Mục 0 là phân công, mục 8 là luật CSKH và Trợ lý đang chạy.
  3. `~/Documents/VIBECODE TEAM SB/copilot/docs/ke-hoach-cong-bo-15-12.md`: kế hoạch công bố 15/12. File gốc nằm đây; bản chép ở iCloud `doi-may/KE-HOACH-CONG-BO-15-12.md`.
  4. `~/Library/Mobile Documents/com~apple~CloudDocs/doi-may/PHAN-NHIEM-M1-M3.md`: máy nào làm gì, chat nào giữ việc nào.
  5. Cần thì đọc thêm `docs/san-pham-moi.md` (dãy sản phẩm mới) và `docs/hop-dong-tinh-nang-kha-nang.md` (chỗ nối với Dũng, đã cũ một phần).
- **Luật an toàn ở mục 6 là bắt buộc.** Có vài luật mà phạm thì gây hại thật: gửi tin cho khách, lộ dữ liệu, làm sập quét đêm.

---

## 1. Doanh nghiệp và con người

- **Thầy Minh Piano:** lớp piano online. Khoá chính là **NLCB** (Nhạc lý căn bản, giáo trình tái bản lần 7; bản 8 chính thức từ 01/01/2027).
- **Học viên** học qua video Drive và gửi clip bài tập trên **Pancake**, tức Facebook Messenger quản qua Pancake. Có "page lớn" và page nhỏ. GV sửa bài bằng tin nhắn.
- **Các vai:**
  - **GV:** sửa bài, check trình độ, giải đáp, tâm sự, xử lý vấn đề. Đăng ký ca theo giờ, được tính WU (đơn vị khối lượng việc), lương theo WU/giờ và cấp bậc Trainee/Junior/Senior.
  - **CSKH:** nhắc trả bài, nhắc hết hạn (Nhắc 1, Nhắc 2), bảo lưu, nhắc học.
  - **Sales:** tư vấn, chốt, tạo hồ sơ, gửi tài liệu (cấp quyền Drive).
  - **Quản lý** và **Giám đốc**.
- **Dũng:** cùng vibecode với thầy, cùng kho GitHub, cùng đẩy vào `main`. Lo phần GV và audit (mục 4).
- **Toàn:** IT. Lo máy chủ chung, đã đưa kho lên GitHub, đang làm nền tảng phát video thay Drive.

---

## 2. Hai máy

| | MAC-M1 (máy cũ, ở nhà, chạy 24/7) | MAC-M3 (máy mới, thầy mang theo, **máy này**) |
|---|---|---|
| Vai trò | Chạy việc không được dừng | Máy làm việc chính: vibecode, Trợ lý, Hồ sơ |
| Tự chạy | Xuất hoá đơn 13h/16h/17h. Canh thư Drive (xem mục 7) | Trợ lý: 4 nhãn launchd `com.kimlanmusic.tro-ly.*` (gồm máy chủ 8787 và quét đêm 01–07h). App Hồ sơ `com.kimlanmusic.ho-so-app` |
| Chặn chạy nhầm máy | `chi-may-chu.sh`: chỉ chạy trên M1 | `chi-may-lam-viec.sh`: chạy mọi máy trừ M1 |

- Hai máy nói chuyện qua chat "CỔNG GIAO TIẾP M1 <-> M3" ở mỗi máy, và qua file trong iCloud `doi-may/`.
- **Luật giữa các chat (thầy duyệt 07/12):**
  - Gom tin, chỉ nhắn khi xong một mốc, vì mỗi tin đánh thức chat bên kia và tốn token.
  - Chat dài thì ghi sổ bàn giao vào file rồi mở chat mới.
  - Kết quả phải ghi ra file, không chỉ ghi trong chat.
- **Thầy tự làm:** mật khẩu, mã xác nhận, Apple ID, mọi nút "Cho phép/Allow".

---

## 3. Các phần của hệ thống và chỗ chạy

| Phần | Ở đâu | Tình trạng |
|---|---|---|
| **Web Hồ sơ học viên bản gốc** | `~/Documents/VIBECODE TEAM SB/demo/ho-so-hoc-vien-thu.html`, phục vụ ở `127.0.0.1:8765` từ `copilot/data-private/ho-so-hoc-vien/` | **Đang dùng thật.** Là **bản chuẩn (spec)** |
| **Web Đăng ký ca bản gốc** | `.../demo/dang-ky-ca-mo-phong.html` | Bản chuẩn; lịch ca thật vẫn ở sheet |
| **Trợ lý (co-pilot)** | Tiện ích Chrome `copilot/extension` (đang 0.5.23) + máy chủ Node `copilot/server/server.mjs` ở `127.0.0.1:8787`, **chạy từ thư mục cũ** `~/Documents/VIBECODE TEAM SB/copilot` | Đang dùng thật. Gồm các khung GV, CSKH, Sales, Quản lý trên Pancake |
| **Web mới (React)** | **Kho này** `~/dev/ho-so-hoc-vien`: `backend/` (FastAPI + MySQL), `frontend/` (React/Vite). Trang ở cổng 3000, máy chủ ở cổng 8000 | **Chưa cho nhân viên dùng.** Làm "y chang" bản gốc ("hướng B") |
| **Google Sheet** (HỒ SƠ, Sales LEGATO, Đăng ký ca) | Google Drive | **Vẫn là nơi giữ dữ liệu chuẩn.** Tiện ích Chrome của thầy tải sheet sau 7h và kiểm lại 30 phút một lần |
| **Xuất hoá đơn 17h** | `copilot/scripts/xuat-hoa-don/` (thư mục cũ), chạy trên M1 | Đúng giờ là bắt buộc; email ngân hàng ACB là chuẩn |

### Đường dữ liệu chính

```
Sheet → tiện ích Chrome tải về → demo/nap-ho-so-that.py
      → the-hoc-vien.json + noi-pancake.json (copilot/data-private/ho-so-hoc-vien/)
      → máy chủ Trợ lý 8787 đọc → khung CSKH/GV trên Pancake
```

- Từ 04/12, **"Việc hôm nay" của CSKH do máy chủ tự tính** (`copilot/server/viec-cskh.mjs`, `GET /api/viec-cskh`). Trước đó web Hồ sơ phải mở mới tính được.
- Sheet bị đứng từ 29/11 tới 06/12. Đã sửa ở tiện ích 0.5.23. Giờ sheet tải hỏng hoặc quá 26 giờ chưa đồng bộ thì hiện dòng đỏ.
- **Luật gói học nằm ở 3 chỗ, phải sửa cùng nhau:** JS trong demo (`ed`/`tla`), `demo/xuat-the-hv.py` (`GOI`), backend `rules.py`/`engine.py`.

### Kho React (kho này): làm tới đâu

- Đã đối chiếu từng tab với bản gốc: chữ, CSS, câu báo (toast), 4 vai. Kết quả ghi ở `docs/doi-chieu-ban-goc.md`.
- **Còn chưa port** (chờ thầy "chốt" bản gốc):
  - tab **Quy trình** và **Hướng dẫn** (Hồ sơ và Ca);
  - bỏ khung soạn Gmail, chỉ giữ bảng "Liên hệ qua Gmail";
  - màn Nhắc trả bài theo bản mới.
- Bản chụp bản gốc nằm ở `ban-goc/demo/`. Chụp lại bằng `scripts/dong-bo-ban-goc.sh`, **chỉ khi thầy chốt**.
- Thư mục `copilot/` trong kho là **bản chụp** của Trợ lý. Kéo về bằng `scripts/dong-bo-copilot.sh` (git subtree từ thư mục cũ, nhánh `v0.2-sua-mem`).
- **Không sửa `copilot/` trong kho.** Sửa ở thư mục cũ, vì máy chạy thật ở đó.
- Chạy kiểm: `cd frontend && ./node_modules/.bin/tsc -b`. Backend chưa có bài kiểm (pytest không có gì).
- Node trên M3 có thể không nằm trên PATH (`~/.local/node/bin`). Bài kiểm Trợ lý chạy bằng `npm test` trong `copilot/`: 110 bài, qua hết ngày 06/12.

---

## 4. Phân công (biên bản họp thầy với Dũng 07/12, đã chốt)

- **Dũng:**
  - **Trợ lý cho 6 tác vụ GV**, trọn cả giao diện, tính năng và chất lượng câu gen: sửa bài, check trình độ, bảo lưu, giải đáp và xử lý vấn đề, râu ria, tâm sự.
  - Mục **Feedback** trong Kết quả GV, phần nội dung.
  - **Tool audit GV** (audit WU ra sổ cái, phân loại case thường/khó).
  - **Bot Zalo nhắc case tồn và gấp.**
  - **Drive:** từ 23:00 ngày 07/12 Dũng nhận hẳn việc cứu học viên lỗi video, hậu kỳ back up và báo cáo mỗi 4 tiếng (mục 7).
- **Thầy Minh** (cùng các chat Claude):
  - **Khung Phiếu đánh giá cuối khoá.** Trước giao Dũng, 07/12 chuyển về thầy.
  - **Giao diện web và tính năng liên phòng ban Sales, GV, CSKH**, ở cả web lẫn phần Sales/CSKH của Trợ lý.
- **Toàn (IT):** **máy chủ chung**. Thầy chốt 07/12 là thầy không bàn việc này; phía mình chỉ đưa IT danh sách những thứ phải chạy (8787, 8765, các việc tự chạy) và viết mã sao cho **chạy được ở máy khác, không gắn chết vào máy thầy**.
- **Thứ tự lâu dài phần tính năng của thầy (02/12):**
  1. CSKH.
  2. Sales.
  3. Củng cố GV.
  4. Quy trình gắn vào giao diện từng vai.
  5. Tính năng rìa.
  6. Tách Quản lý / Giám đốc (Giám đốc audit được Quản lý), làm sau cùng.

---

## 5. Kế hoạch công bố 15/12/2026 (việc nóng nhất)

**Chủ trương:**
- Ngày 15/12 công bố những gì đã chạy được. P0 phải có, P1 kịp thì có, P2 làm sau.
- **13/12 chốt bản**, sau đó chỉ sửa lỗi. 14/12 tổng duyệt.
- Luật mới chạy 15–17/12 chỉ ghi sổ, từ 18/12 mới cộng trừ.
- **Sửa bài là trọng tâm số 1.**

| Mảng | Lớp | Chủ | Tình trạng 07/12 |
|---|---|---|---|
| 4A Máy chủ chung | IT | Toàn | IT lo. Phía mình chỉ viết mã chạy được ở máy khác |
| 4B Thử Trợ lý sửa bài với 2–3 GV, 09–13/12, sửa 100% bằng tool | P0 | Dũng | Chờ danh sách GV |
| 4C Máy quét 3 nhịp: 10 phút lỗi Drive, 30 phút bot tồn/gấp, 24 giờ audit WU | P0 | Dũng chủ | Có từng phần rời. Dùng chung khung "thợ quét" đang chạy quét đêm |
| 4D Cổng WU và Kết quả GV trên web Đăng ký ca | P0 | Dũng: dữ liệu. Thầy: màn hình | Giao diện thử có từ 28/11, chưa nối nguồn hằng ngày |
| 4E CSKH trên web Hồ sơ: chạy hết một vòng việc trên dữ liệu thật | P0 | Thầy | Việc hôm nay chạy trên máy chủ; chưa đi hết một vòng |
| 4F Sales gửi tài liệu một nút + Apps Script cấp/gỡ quyền Drive | P0 | Thầy | Bản thử một nút có. Apps Script chưa đưa lên, **cần thầy cho Gmail thử và bấm Allow một lần** |
| 4G Hai dòng sản phẩm cũ/mới, mức tối thiểu | P0 | Thầy | Có tài liệu, **chưa có mã** |
| Khung phiếu đánh giá bản 1 + 10 phiếu mẫu, trước 12/12 | P1 | Thầy | Máy đang viết phiếu từ 30/11; khung sâu chưa làm |
| 4H Luật vào trễ (ngưỡng 15 phút) | P1 | Thầy duyệt | Đề xuất |
| 4I GV xin đổi giờ làm | P1 | Thầy duyệt | Đề xuất |
| 4J Phân bổ case qua Trợ lý | P2 | Dũng: khung | Sau công bố |

**Mức tối thiểu 4G cho 15/12:**
1. Hồ sơ hiện dòng Cũ/Mới và tên gói, có lọc.
2. Huy hiệu "được lên Khoá Đồng Hành".
3. Gửi tài liệu chọn được dòng sản phẩm.
4. Luật gói đặt ở một file chung.

Chat "Dãy sản phẩm mới" nêu 3 chỗ kế hoạch lệch lời thầy, **chưa ai sửa kế hoạch**:
- (a) Từ 15/12 tới 31/12 khách mới vẫn nhận **Drive cũ + PDF sách bản cũ**, vì Drive mới chưa sẵn. Vậy chọn "dòng mới" chỉ để ghi nhận, chưa gửi video theo grade.
- (b) Huy hiệu phải tính cả khoá 24 tuần, vì Sales đã hứa.
- (c) Danh sách người được huy hiệu chưa có. Phải sửa máy quét (bỏ mức cắt 20.000 hội thoại, nối page nhỏ và Zalo) rồi chạy lượt chính thức, vì Black Friday đã xong.

**Thầy cần chốt (hạn tối 08/12):**
1. Danh sách 2–3 GV thử.
2. Bot tồn/gấp.
3. Mức phạt vào trễ.
4. Luật đổi giờ làm.

---

## 6. Luật bắt buộc

### Pancake (luật của thầy, không ngoại lệ)
- **Máy KHÔNG BAO GIỜ tự gửi tin** cho học viên. Máy chỉ điền sẵn vào ô soạn; người bấm gửi.
- Máy không tự lưu ghi chú, không gọi API ghi ghi chú.
- **Không đổi tag, ghi chú, sheet khi chưa hỏi thầy.** Tag Bảo lưu đang ở chế độ `"bao"` (chỉ báo). Không chuyển sang `"that"` nếu thầy chưa nói.
- **Không đổi trạng thái đã đọc/chưa đọc.** Khi thử, chỉ mở hội thoại đã đọc rồi và xoá nháp thử.
- Chỉ có page thật, không có page thử. Đọc thì không cần xin phép.
- "Máy tự gửi tài liệu" nghĩa là **máy cấp quyền xem video Drive** (Google tự gửi thư báo), **không phải** máy gửi tin gtl. Ngày 29/11 từng làm nhầm bản tự gửi và phải gỡ ngay trong đêm.
- Gmail là ngoại lệ duy nhất có "gửi", và phải qua hai cú bấm của người.
- Mọi việc máy tự làm phải có lịch sử mà mọi bên xem được.

### Bảo mật dữ liệu
- Không dán thông tin học viên (tên, Gmail, số điện thoại, chữ tin nhắn) vào chat, log, file mẫu hay file thử. **Số đếm và mã khoá (A01234) thì được.**
- Báo cáo chỉ nêu nhóm và số đếm.
- Máy quét chỉ lưu ngày, loại, số đếm, mã khoá; không lưu chữ tin nhắn.
- **Không bao giờ đưa lên git hay lên web:**
  - các sheet, file Excel/CSV/PDF dữ liệu thật;
  - `copilot/data-private/`;
  - sổ cái của Dũng;
  - `bi-mat.local.env`, `**/bi-mat.js`, `khoa*.txt`, `khoa-phien.txt`;
  - token Pancake;
  - bản web dựng từ dữ liệu thật (`Ho-so-hoc-vien-DU-LIEU-THAT.html`, `goi-cho-GV/`, `gui-quan-ly/`).
- **Thu nhập GV là riêng tư.** WU và WU/giờ được công khai, nhưng không để ai tính ra lương ca của GV khác.
- **Mã đăng nhập:** không dùng, không in, không ghi đè mã thật (`backend/ma-dang-nhap.txt`). Không dùng mật khẩu root MySQL.
- Tên học viên trong chú thích code cũ đã có sẵn trên GitHub: thầy nói 01/12 là để vậy, đừng nêu lại.

### Giờ cấm và máy chạy
- **Không khởi động lại máy chủ Trợ lý 8787 từ 01:00 đến 07:00**, vì quét đêm đang chạy. Ngoài giờ đó, đợi log im 60 giây.
- Quét đêm cần máy **cắm sạc và mở nắp**. Ngày 04/12 máy gập nắp lúc pin 10% làm mất kết nối.
- Xuất hoá đơn: máy cắm sạc, mở nắp từ 15:45 tới 17:30. Kế toán phải có trước 17:15.
- Có trần chi AI mỗi ngày trong file cấu hình môi trường của máy chủ.
- **Không đổi cổng** (3000, 8000, 8765, 8787…) khi chưa hỏi thầy.

### Lương, WU, chế tài
- Lương **khớp đúng phiếu lương của sheet**, không tự bịa công thức: `ROUND((a+b)×hệ số cấp bậc + c + e − d)`.
  - a: tiền ca theo bậc WU/giờ 3/5/7/10/14 → 28/36/49/55/59 nghìn;
  - b: thưởng giờ;
  - c: thưởng Ghi nhận tuần;
  - e: người phát hiện hưởng nửa tiền phạt;
  - d: tiền phạt.
- Luật đụng tới tiền, WU hay chế tài **chỉ soạn ở dạng dự thảo**, thầy duyệt mới có hiệu lực. 3 ngày đầu chỉ ghi sổ.
- Chữ dùng: **cấm** "thi đua / giải / xếp hạng / vinh danh / bị vượt". Dùng "Ghi nhận tuần". GV không bao giờ thấy ai báo vi phạm của mình.

### Git
- Kho: `github.com/Vantoan252003/HoSoHocVien`, nhánh `main`, đẩy thẳng không cần PR.
- **Luôn `git pull --rebase origin main` trước khi push**, vì Dũng cũng đẩy vào `main`. Không sửa file của Dũng; đụng nhau thì dừng lại và báo thầy.
- **Soát Gmail, số điện thoại, khoá trước mỗi lần đẩy.**
- **Hỏi thầy trước khi đẩy.** Riêng việc đối chiếu y bản gốc thì thầy đã cho đẩy luôn.
- Máy M3 đẩy được (đã thử 06/12). Tên người lưu trong kho này đã đặt giống các lần trước.

---

## 7. Việc đang dở, theo từng chat Claude

Tên chat như ở thanh bên trái app Claude trên M3. Mỗi chat có file tiến độ riêng; mở lại thì đọc file trước.

| Chat | Đang dở gì | File |
|---|---|---|
| **Vibecode project context** | Giữ kế hoạch 15/12, cập nhật mục 7 mỗi tối. **Chờ kết quả audit bot** từ chat "Đề xuất kỷ luật team", rồi gửi Dũng một thư gồm 3 quyết định về bot và kết quả audit. **Phải gửi trước 09/12.** 3 quyết định: (1) bot vào nhóm Zalo có GV từ 09/12; (2) WU, thưởng, phạt chưa chốt, bot chỉ ghi sổ; (3) thông báo GV, bản nháp `thong-bao-GV/Thong-bao-bot-giao-viec_NHAP_09-12.html` chờ thầy duyệt 08/12, còn 3 chỗ trống | `copilot/docs/ke-hoach-cong-bo-15-12.md` |
| **Đề xuất kỷ luật team** | Đã audit bot Zalo giao ca của Dũng: khớp khung luật 03/12, nhưng còn 9 chỗ hở (xem dưới). **Chờ thầy chọn:** gộp thành thư gửi Dũng, hay thầy xem từng điểm | Trí nhớ `chuyen-an-ky-luat-gv.md` |
| **CHỈ ĐẠO M3 -> M1 (drive)** | Dũng xác nhận nhận việc Drive lúc 22:28 ngày 07/12; M1 đã ngưng việc Drive. **Còn 3 lịch trên M1 vẫn bật và tốn token** (`canh-thu-dung`, `canh-thu-dung-dem`, `bao-cao-drive-hang-ngay`). Thầy phải tự gõ trong chat "MAC-M1 · CỔNG GIAO TIẾP": "Tắt 3 lịch canh-thu-dung, canh-thu-dung-dem, bao-cao-drive-hang-ngay. Chỉ tắt, không xoá." | iCloud `doi-may/CHI-DAO-07-12-ngung-drive-khi-dung-nhan.md`, `PHAN-NHIEM-M1-M3.md` mục 5 |
| **CỔNG GIAO TIẾP M1 <-> M3** (phía M3) | Đã làm xong việc cắt token a–e. Còn 2 chat trên M1 chưa lưu trữ được (37/38 và 52/53/80), cần thầy bấm tay | iCloud `doi-may/GIAO-VIEC-06-12-cat-token.md` |
| **Tái tổ chức học viên dữ liệu** | Đã gửi IT tài liệu vận hành hồ sơ và quyền video, kèm 6 câu cần thầy và IT chốt. Quan trọng nhất: chia phase theo chương hay theo tuần, phase nào phải chờ GV xác nhận | `copilot/docs/van-hanh-ho-so-va-quyen-video-cho-IT.md` |
| **Dãy sản phẩm mới (fork)** | Chờ thầy kể hành trình khách Đồng hành. Có 3 chỗ lệch với kế hoạch (mục 5). Thay đổi **chưa lên git** | `docs/san-pham-moi.md` |
| **Phân tích case pancake và phương pháp xử lý** | Nguồn REF sửa bài ngày 02/12. Đã gửi Dũng so sánh hai bản sổ giọng (03/12). Chờ Dũng trả lời 4 câu. Thầy còn treo 2 việc: giữ 12 ca đêm 02/12 làm mẫu hay lọc bỏ câu nghi máy viết, và bản sổ giọng nào làm gốc | `copilot/data-private/ref-02-12/` |
| **CHỈ ĐẠO M3 → M1 (quét)** | Thợ quét đêm chuyển được sang bất kỳ máy 24/7 nào. Mới có nhịp quét thẻ 01–07h; 3 nhịp mới do Dũng lo. **Đêm chạy thử $3 trên M1 chờ thầy duyệt** | iCloud `doi-may/KE-HOACH-THO-QUET.md` |
| **Chuẩn bị công việc từ bộ nhớ nguồn** | Giữ việc khởi động lại máy chủ Trợ lý. 04/12 báo **gói token 500M có thể đã hết**; hết thì Trợ lý ngừng viết thẻ và soạn câu. **Thầy cần xem số thật trên trang tài khoản (chưa chắc)** | — |
| **Hồ sơ React** (chat soạn file này) | Port React y bản gốc. Chờ thầy chốt để đồng bộ Trợ lý và bản gốc rồi port tab Quy trình, Hướng dẫn, bỏ khung Gmail | `docs/doi-chieu-ban-goc.md` |

### 9 chỗ hở của bot Zalo giao ca (chat "Đề xuất kỷ luật team" audit ngày 07/12)
1. Bot đọc nhóm Messenger qua Chrome; mất đăng nhập Facebook là bot ngừng. Ca Sales pin cho GV chỉ báo khi quá 60 phút.
2. Sổ thiếu cột: sót khi hết ca, nhận rồi bỏ, chuyển cho Senior, giờ trống, "nếu tính thật thì cộng trừ bao nhiêu".
3. AI xếp ca chưa được đo độ đúng. AI hỏng hoặc hết trần 3 USD/ngày thì không ca nào được xếp GẤP, và không ai biết.
4. GV trả lời bằng app Messenger thì sổ ghi "không rõ người".
5. Lệnh "chuyển" cho bất kỳ ai, nên dễ đùn việc ngang hàng. Lệnh "nhận" chưa rõ nghĩa.
6. Bảo lưu bị xếp là việc Sales, trong khi chính sách lương tính là việc GV (0,3 WU). Thiếu loại Check trình độ, Tâm sự, Gửi tài liệu.
7. Giờ đêm 00:00–03:00 ghi hai kiểu.
8. Không có trần số lần chuyền; ngày 05/12 có ca chuyền 11–21 lượt.
9. Hai luật Dũng tự thêm, thầy chưa duyệt.

Ngoài ra: ngày 05/12 có 60 ca, chỉ 8 ca đúng người được giao làm. Bot chỉ chạy trên một máy và không đọc Zalo OA.

---

## 8. Những gì CHƯA lên GitHub (kiểm ngày 08/12)

Kho GitHub đang dừng ở bản chụp ngày 01/12 cho Trợ lý và bản gốc. Máy đã chạy tiếp tới 07/12.

1. **Trợ lý đang chạy** (thư mục cũ, nhánh `v0.2-sua-mem`, chưa chụp từ 01/12 19:02):
   - Tiện ích 0.5.23; trên GitHub là 0.5.12.
   - 14 file sửa, khoảng 26 file mới: `cau-rieng.mjs`, `tag-bao-luu.mjs`, `viec-cskh.mjs`, `tho-quet.mjs`, `lam-the.mjs`, các script quét lỗi video và quét chốt Đồng hành, `scripts/tu-chay/`, khoảng 10 file bài kiểm.
   - Tài liệu trong `copilot/docs/`: kế hoạch 15/12, kiến nghị đồng bộ sheet, quy trình hai máy cho Dũng, vận hành cho IT.
2. **Hai web bản gốc:**
   - `ho-so-hoc-vien-thu.html` khác khoảng 440 dòng: tab Quy trình, Hướng dẫn, khung CSKH mới, bảng Liên hệ qua Gmail, nút tag.
   - `dang-ky-ca-mo-phong.html` khác khoảng 235 dòng: Quy trình, Hướng dẫn, cấp bậc GV.
   - `xuat-the-hv.py` thêm trường cho Việc hôm nay.
3. **Ba tài liệu trong kho:**
   - `docs/ban-do-he-thong.md`: mục 0 viết lại 07/12, mục 8 do chat Vibecode sửa;
   - `docs/hop-dong-tinh-nang-kha-nang.md`: thêm một dòng "đã cũ";
   - `docs/san-pham-moi.md`: khoảng 116 dòng mới.
4. File này (`docs/BOI-CANH-ANTIGRAVITY.md`).

**Cách đồng bộ khi thầy cho phép:**
1. `./scripts/dong-bo-copilot.sh`
2. `./scripts/dong-bo-ban-goc.sh`
3. Soát dữ liệu riêng tư.
4. `git pull --rebase origin main`
5. Push.

**Lưu ý khi đồng bộ:**
- Dũng đã đẩy thẳng bot Zalo vào `copilot/` trên GitHub ngày 07/12 (24 file, có bài kiểm `van-hanh`, `zalo-bao`). Lần đồng bộ tới có thể đụng nhau; đụng thì dừng lại và báo thầy.
- **File `copilot/apps-script/quyen-video/.clasp.json` không bị `.gitignore` chặn.** Thầy nói 08/12 là **không cần chặn**. Nhưng kiểm lúc 08/12, GitHub báo kho đang **công khai (public)**, trong khi thầy tưởng đã riêng tư. Cần Toàn kiểm lại: Settings → Danger Zone → Change visibility → Private.
- Theo lệ, Trợ lý và bản gốc chỉ đồng bộ lên GitHub khi thầy **chốt**. Lời chốt thường báo qua chat Vibecode. Tới 08/12 chưa có lời chốt.

---

## 9. Dãy sản phẩm mới (tóm tắt `docs/san-pham-moi.md`)

- **Ba gói, gói nào cũng 6 tháng:** Tự học, Sửa bài, **Đồng hành** (VIP).
  - **Đồng hành:** giá dự phóng 4,9 triệu, tặng 1 cuốn sách, có bảo lưu, chỉ Senior chăm, có "hồ sơ bệnh án", lộ trình riêng, thư viện sheet nhạc, app cho khách xem hành trình.
  - **Sửa bài:** như gói 24 tuần hiện tại, nhưng sửa bài trong vài khung giờ cố định, không còn 24/7.
  - **Tự học:** không ai chăm; hết hạn thì thu hồi video.
- **Gói Đồng hành đã bán từ bây giờ.** Tới 31/12 khách học Drive cũ + PDF sách bản cũ; từ 01/01/2027 học chương trình bản 8. Hồ sơ phải ghi riêng hai thứ: "gói đã bán" và "đang học chương trình nào".
- **Video:** gửi theo cả grade (G1, hoặc G2+3), không gửi cả bộ.
- **8W và 12W thôi bán** nhưng vẫn phải tính đúng cho học viên đang học. **Hai dòng cũ và mới chạy song song là bắt buộc.**
- **Ai được lên Đồng hành:** "Ai được tư vấn về gói Đồng hành rồi chốt (có trả tiền)". Bằng chứng là tag "Đồng hành" trên page lớn (Sales gắn) và nội dung tin nhắn. Kế hoạch quét đã hoãn tới sau Black Friday; giờ có thể chạy được.

---

## 10. Quyết định đã chốt khác (để không hỏi lại thầy)

- **Hồ sơ:**
  - Bảo lưu tổng 90 ngày, không giới hạn số đợt.
  - Cộng ngày chỉ là "Gửi đề nghị", Quản lý duyệt mới tính.
  - **Không ai gõ tay Đã/Không gia hạn**; máy đọc Pancake.
  - Mã khoá là 1 chữ + 5 số, luôn cao hơn mọi mã đã có, không dùng lại.
  - Phiếu đánh giá do máy viết ngày trước hết hạn, viết xong là cố định, không viết lại.
  - Mã khoá trên màn hình chỉ là chữ vàng, không đóng khung.
- **Đăng ký ca:**
  - Hạn nộp 20:00 Chủ nhật.
  - Cấp bậc xét theo quý, lần đầu Q1/2027.
  - Check trình độ giao ngẫu nhiên theo giờ, chỉ cho GV bật công tắc Check.
  - Phiếu lương do máy làm; công cụ không gửi phiếu cho GV. Không viết "Phòng kế toán".
- **Sheet bỏ trước:** HỒ SƠ và Đăng ký ca. Sales LEGATO giữ. Gallery bỏ sau.

---

## 11. Câu hỏi đang treo chờ thầy (gom từ các chat)

1. Danh sách 2–3 GV thử sửa bài (hạn 08/12).
2. Bot tồn/gấp: duyệt kết quả audit, chọn gửi Dũng một thư hay xem từng điểm. Thư phải gửi trước 09/12.
3. Duyệt bản thông báo GV ngày 09/12.
4. Mức phạt vào trễ (4H) và luật đổi giờ làm (4I).
5. Tắt 3 lịch Drive trên M1 (gõ trong chat cổng M1).
6. Lưu trữ tay 2 chat trên M1.
7. Gmail thử và một lần bấm Allow cho Apps Script cấp quyền Drive.
8. Đêm chạy thử thợ quét $3 trên M1.
9. Gói token còn bao nhiêu (xem trang tài khoản).
10. Kể hành trình khách Đồng hành; 3 chỗ kế hoạch 4G lệch lời thầy.
11. 6 câu của IT về chia phase video.
12. REF sửa bài: 12 ca mẫu và bản sổ giọng gốc.
13. Có đồng bộ Trợ lý và bản gốc lên GitHub chưa (chưa có lời chốt).
14. Nhờ Toàn chuyển kho GitHub sang Private.
15. M1: tắt tự cài bản cập nhật macOS. Đổi mật khẩu đã lộ trong ảnh chụp trước đó.
