# Bản đồ hệ thống

**Cập nhật: 02/12/2026.** Chat nào mới mở thì đọc file này trước, rồi mới mở tài liệu chi tiết ở mục 7.

Cách giữ file:
- Ghi đè cho đúng hiện tại, không ghi thêm nối đuôi như nhật ký. Lịch sử quyết định nằm ở `DECISION_LOG.md`.
- Ai sửa mục nào thì đổi ngày ở đầu mục đó.
- Mục 8 do chat "Vibecode project context" viết. Các mục còn lại do chat "Hồ sơ React" viết.
- Không ghi tên, Gmail, số điện thoại học viên, khoá hay mã đăng nhập vào file này.
- Mục 0 ghi theo lời thầy Minh. Chỉ sửa khi thầy nói lại.

## 0. Hướng đi và phân công (thầy Minh nói 02/12; phân công sửa theo biên bản họp thầy với Dũng ngày 07/12/2026)

**Ai làm gì.** Thầy Minh và Dũng cùng vibecode trên **một kho GitHub**, cùng đẩy vào nhánh `main`. Toàn (IT) đã đưa kho lên GitHub. Hai người kéo bản của nhau về theo từng giai đoạn để bổ sung cho nhau.
- Trước khi đẩy, luôn kéo bản mới về (`git pull --rebase origin main`).
- Không sửa file bên kia đang làm. Đụng nhau ở file của người kia thì dừng lại và báo, không tự gộp.

**Mốc gần nhất: 15/12/2026 công bố hạ tầng vận hành mới.** Ngày đó công bố những gì đã chạy được, không đợi mọi thứ xong.
- Kế hoạch chi tiết nằm ở thư mục cũ: `VIBECODE TEAM SB/copilot/docs/ke-hoach-cong-bo-15-12.md`. Chat "Vibecode project context" giữ file đó.
- Việc chia 3 lớp: P0 phải có ngày 15/12, P1 kịp thì có, P2 làm sau. Ngày 13/12 chốt bản; sau đó chỉ sửa lỗi.
- Sửa bài là trọng tâm số 1: Trợ lý sửa bài thử thật một tuần với 2–3 GV, nghiệm thu rồi mới mở cho cả đội.
- Chỗ nghẽn lớn nhất là **máy chủ chung**: ngày 15/12 cả đội phải vào được web và Trợ lý từ máy khác. Chỗ đặt máy, và dùng web mới (React) hay vẫn dùng bản gốc cổng 8765, đều chờ thầy chốt.

**Phân công (biên bản 07/12, đã chốt).**

**Dũng phụ trách**
- **Trợ lý (co-pilot) cho 6 tác vụ GV**, gồm cả giao diện, tính năng và chất lượng câu gen: sửa bài, check trình độ, bảo lưu, giải đáp và xử lý vấn đề, râu ria, tâm sự.
- **Mục Feedback** trong Kết quả GV của web Đăng ký ca (nội dung nhận xét; chỗ hiện trên web là của thầy).
- **Tool audit GV** (audit WU, sổ cái, khung phân loại case thường/khó) và kiểm sát GV.
- **Bot nhắc case tồn và gấp.**

**Thầy Minh phụ trách** (cùng các chat làm với thầy)
- **Khung Phiếu đánh giá cuối khoá.** Đổi so với 02/12: phần này trước giao Dũng làm thử, nay chuyển về thầy.
- **Giao diện web và các tính năng liên phòng ban Sales, GV, CSKH**, ở cả web (Hồ sơ học viên, Đăng ký ca) lẫn phần Sales/CSKH của Trợ lý.
- Hành trình làm việc của GV, Sales, CSKH phải tiện, gọn, không còn thủ công. **Thay toàn bộ sheet** và các khâu gửi tài liệu Drive bằng tay.

Ranh giới cũ ngày 02/12 ("tính năng thầy lo, khả năng Dũng lo") vẫn đúng ở phần Sales, CSKH và web. Riêng Trợ lý cho 6 tác vụ GV thì Dũng lo trọn, cả tính năng lẫn khả năng.

**Luật chung (biên bản 07/12)**
- Luật đụng tới tiền, WU hay chế tài chỉ soạn ở dạng **dự thảo**, có hiệu lực khi thầy duyệt. Luật mới chạy 3 ngày đầu chỉ ghi sổ, chưa cộng trừ.
- Máy không tự gửi tin, không tự đổi tag. Không khởi động lại Trợ lý từ 01h đến 07h. Dữ liệu học viên không ra ngoài.

Thứ tự làm phần tính năng của thầy (02/12; trước 15/12 thì theo lớp P0/P1/P2 ở kế hoạch):
1. **CSKH.** Chưa nghiệm thu 100%.
2. **Sales.**
3. **Củng cố GV.**
4. Biến tất cả thành **quy trình gắn vào giao diện web của từng loại tài khoản**.
5. Các tính năng rìa cuối cùng.
6. Xây giao diện, tính năng và **tách quyền giữa Quản lý và Giám đốc**. Giám đốc phải audit được Quản lý; bằng những số đo nào sẽ trả lời ở bước này. **Chưa làm trước.**

**Phiếu đánh giá cuối khoá** (giờ là của thầy):
- Người dùng phiếu là CSKH, nhưng phiếu dính rất nặng với chuyên môn. Bản máy đang viết (từ 30/11) nhìn rõ là AI viết.
- Trong hệ thống sản phẩm mới, **GV cũng phải đọc được báo cáo này**. Khách trả nhiều hơn để được chăm kỹ hơn, nên GV phải nhìn học trò tổng thể: đã làm gì, đang làm gì, lộ trình riêng ra sao.

**Hai dòng sản phẩm**
- Thầy song song làm sản phẩm và mô hình mới (`docs/san-pham-moi.md`).
- **Hai dòng cũ và mới chạy song song là bắt buộc**, ở cả web Hồ sơ lẫn Trợ lý. Khách khoá cũ không được bị ảnh hưởng. Luật gói học và hằng số phải đổi được, không viết cứng (mục 6, điểm 1 và 8).
- Mức tối thiểu cho 15/12: hồ sơ hiện rõ dòng Cũ/Mới và tên gói, có lọc; huy hiệu "được lên Khoá Đồng Hành"; bước Gửi tài liệu chọn được dòng sản phẩm (dòng mới gửi video theo grade).

## 1. Các phần của hệ thống (02/12)

| Phần | Ở đâu | Trạng thái | Ai sửa |
|---|---|---|---|
| Web Hồ sơ học viên **bản gốc** | `~/Documents/VIBECODE TEAM SB/demo/ho-so-hoc-vien-thu.html`, chạy ở cổng 8765 (bản dữ liệu thật) | **Chạy thật trên máy thầy**, thầy và quản lý đang thử. Chưa đưa chính thức cho nhân viên; GV nhận bản gói thành file để thử | chat "Vibecode project context", ở thư mục cũ |
| Web Đăng ký ca **bản gốc** | `demo/dang-ky-ca-mo-phong.html` (thư mục cũ) | Bản gốc để so; lịch thật vẫn ở sheet | như trên |
| Trợ lý trên Pancake | Tiện ích Chrome + máy chủ cổng 8787, mã ở `~/Documents/VIBECODE TEAM SB/copilot/` | **Chạy thật trên máy thầy** (chỉ nghe ở `127.0.0.1`, máy khác chưa dùng được). Tiện ích 0.5.19. Máy chủ chạy launchd tự dậy từ 02/12 | như trên. Kho này giữ bản chép (`copilot/`, đồng bộ bằng `scripts/dong-bo-copilot.sh`) |
| Máy quét Pancake | `copilot/scripts/ho-so/*.mjs`. Hai máy quét chạy suốt bằng launchd; quét đêm nằm trong máy chủ (mục 8.9) | Đang chạy thật | như trên |
| Xuất hoá đơn 17h | `copilot/scripts/xuat-hoa-don/`, chạy ở thư mục cũ | Đang chạy thật, đúng giờ là bắt buộc | phiên xuất hoá đơn |
| Web Hồ sơ + Đăng ký ca **bản mới** | Kho này: FastAPI + MySQL (`backend/`), React (`frontend/`). Cổng 8000 là máy chủ, cổng 3000 là trang | **Chưa cho nhân viên dùng.** Làm y bản gốc, còn chờ thầy duyệt | chat "Hồ sơ React" |
| Sheet Google (HỒ SƠ, Sales LEGATO, Đăng ký ca) | Google Drive | **Đang là nơi giữ dữ liệu chuẩn** cho tới khi chuyển hẳn | team nhập tay |

Bản gốc trong kho: `ban-goc/demo/` là bản chép để so (đồng bộ bằng `scripts/dong-bo-ban-goc.sh`). Chỉ chép lại sau khi thầy chốt.

## 2. Dữ liệu đi từ đâu tới đâu (02/12)

**Hồ sơ (tới giờ vẫn đi từ sheet):**
1. Sheet HỒ SƠ → tiện ích tải về mỗi sáng 7h, hoặc người bấm "Cập nhật từ sheet".
2. Tiếp theo, `demo/nap-ho-so-that.py` (thư mục cũ) dựng:
   - web Hồ sơ cũ có dữ liệu thật;
   - `the-hoc-vien.json` (qua `demo/xuat-the-hv.py`): ai đang học, hạn tới đâu, bảo lưu;
   - `noi-pancake.json` (qua `demo/noi-pancake-ho-so.py`): mã khoá nào ứng với hội thoại Pancake nào.
3. Hai file `the-hoc-vien.json` và `noi-pancake.json` nằm trong `copilot/data-private/ho-so-hoc-vien/`. Trợ lý dựa vào chúng để biết ai đang học.

**Pancake → máy quét → các file JSON** (cũng trong `copilot/data-private/`):
- `bo-dem.json`: tin cuối, tag, ghi chú;
- `xac-nhan-nhac.json`: máy thấy tin nhắc đã gửi;
- `de-xuat-bl.json`: tin xin bảo lưu;
- `gia-han.json`: dấu hiệu gia hạn;
- `tien-do.json`: tiến độ bài;
- `thieu-ma.json`: khoá chưa có mã trong ghi chú.

Máy quét chỉ đọc Pancake. Không phải file nào ở trên cũng do máy quét ghi: một số do máy chủ ghi, hai file chạy tay và đã cũ. Bảng đầy đủ ở mục 8.10.

**Máy chủ Trợ lý (8787)**
- Đọc các file trên, rồi ghi ra:
  - `nhac-tra-bai.json`: danh sách nhắc, ghi lại khoảng 2 phút một lần khi bộ đệm đổi, ít nhất 10 phút một lần;
  - `theo-ngay.json`: số liệu theo ngày;
  - `tag-bao-luu.json`: tag Bảo lưu: việc máy làm hoặc định làm, ca cho người xem, cảnh báo.
- Phục vụ khung Trợ lý trên Pancake.

**"Việc hôm nay" của CSKH:**
- Web Hồ sơ cũ tính ngay trong trang đang mở, rồi đẩy sang tiện ích 20 giây một lần.
- **Đóng trang thì danh sách trên Pancake đứng.**
- Máy chủ có tính lại một phần (`xac-nhan-nhac.mjs`).

**Web mới (kho này):**
- **Hồ sơ:** MySQL, nạp từ bản web cũ có dữ liệu thật bằng `backend/scripts/import_html.py`.
- **Đăng ký ca:** nạp từ file `.xlsx` tải về bằng `backend/scripts/nap_ca.py`.
- **Đọc file của Trợ lý:** đọc ở thư mục `TRO_LY_DIR` (`backend/app/ho_so/tro_ly.py`), chỉ đọc.
- **Ghi sang Trợ lý:** ghi duy nhất một chỗ, là dấu bấm tay của CSKH, gửi qua `/api/nhac-tay` của 8787.
- **Nói chuyện với tiện ích:** qua tin nhắn trong trang (`frontend/src/core/tro-ly/`), giữ đúng tên tin như bản gốc.
- **Đơn: địa chỉ + ghi chú đơn có loại (thầy 19/12, câu 28; BÍ THƯ chốt):** phiếu chốt gửi `diaChi`, `khuVuc`, `ghiChu` cùng lần `POST /api/enrollments` (cả `/check` để soát dạng); đơn mới và gia hạn như nhau. `ghiChu` là mảng `{loai, noiDung}`, loại `van-don` / `thanh-toan` / `don-hoc` / `khac`, mỗi dòng tối đa 300 ký tự, tối đa 20 dòng; Trợ lý bản cũ gửi một chuỗi thì vào loại Khác. Lưu ở bảng `don_dia_chi`, `don_ghi_chu` (`backend/app/ho_so/don.py`). Tab **Đơn** (Sales, Quản lý): tìm, lọc theo loại, sửa địa chỉ, thêm/sửa ghi chú; xoá là xoá mềm (nút đỏ, xác nhận, 10 giây Hoàn tác, mục Đã xoá có Khôi phục), có người và giờ, ghi nhật ký `audit_log` action `don`. Thay phần ghi chú của sheet Sales; sheet Sales vẫn chạy tới khi thầy báo chuyển.

**⚠ Sự cố đang mở (phát hiện 02/12):** sheet Hồ sơ không tải về được từ 29/11 15:04.
- `the-hoc-vien.json` vẫn là số liệu ngày 29/11.
- Vì vậy danh sách nhắc, tag Bảo lưu và thẻ học viên trên Pancake thiếu mọi thay đổi hồ sơ từ 29/11.
- Không ai được báo, vì lỗi nằm ở phía tiện ích.
- Chat "Vibecode project context" đã báo thầy, chưa sửa.

## 3. Luật nằm ở đâu (02/12)

| Luật | Nằm ở | Ghi chú |
|---|---|---|
| Gói học: 20W = 140 ngày + 28 ưu đãi, có bảo lưu (tối đa 90 ngày); 12W, 8W không bảo lưu; hạn kết thúc | **3 nơi:** JS trong web Hồ sơ cũ (`ed`, `tla`), `demo/xuat-the-hv.py` (`GOI`), `backend/app/ho_so/rules.py` + `engine.py` | Thêm gói mới phải sửa cả 3. Đã đồng ý gom về một file chung, chờ thầy chốt |
| Nhắc trả bài: 5 ngày, hôm nay / tồn / dồn / câu riêng, khoá, ngưng, Giãn cuối tuần (12/12) | `copilot/server/nhac-tra-bai.mjs` (`danhSach`) | Luật "ca cần xem tay" có 3 bản và đang lệch: tiện ích (`nbCanXem`), web cũ (`ntbCanXem`), web mới (`canXem`). Hướng đã đồng ý: máy chủ trả sẵn quyết định |
| Câu riêng do máy soạn | `copilot/server/cau-rieng.mjs` | Soạn trước lúc 00:05 |
| Việc hôm nay (hết hạn, hết bảo lưu, nhắc học, kích hoạt) | Web Hồ sơ cũ (`viecNgay`), web mới (`backend/app/ho_so/views.py`), `copilot/server/xac-nhan-nhac.mjs` | 2–3 bản |
| Tag Bảo lưu | `copilot/server/tag-bao-luu.mjs` | Hai công tắc `GAN_THAT`, `GO_THAT` đang `false`. **Thầy dừng 14/12, không bật khi thầy chưa nói** (mục 8.6) |
| Gmail khi Facebook báo gửi không tới | Trợ lý (nút trong khung Pancake) + `copilot/server/gui-thu.mjs` | Web chỉ còn bảng trạng thái |
| Lương ca, cấp bậc, vi phạm | `frontend/src/dang-ky-ca/goc/may.js` (chép nguyên bản gốc) | 88/97 hàm giống từng ký tự |
| Hỏi nhanh (không AI) | `backend/app/ho_so/bot.py` | |
| Chỗ bản mới cố ý khác bản gốc | `docs/doi-chieu-ban-goc.md` | |

## 4. Luật an toàn không đổi

- Máy **không tự gửi tin, không tự ghi ghi chú, không tự đổi tag, không đổi trạng thái đã đọc** trên Pancake. Người bấm gửi.
  - Riêng tag Bảo lưu: 14/12 tối thầy dừng, tag do người gắn và gỡ (mục 8.6).
  - Ngoại lệ duy nhất của "không gửi": thư Gmail, sau hai lần người bấm (mục 8.5).
- Dữ liệu học viên ở lại trên máy. Báo cáo chỉ ghi nhóm và số đếm. Không bao giờ đưa lên git:
  - `data-private/`;
  - các file Excel, CSV, PDF;
  - file khoá và file bí mật.
- Thu nhập của GV là riêng tư.
- Không khởi động lại máy chủ Trợ lý 8787 trong khoảng 01:00–07:00 (giờ quét đêm).
- Không dùng hay ghi đè mã đăng nhập thật.
- Mã Trợ lý sửa ở thư mục cũ, rồi chép vào kho bằng `dong-bo-copilot.sh`. Không sửa thẳng `copilot/` trong kho.
- Chat "Vibecode project context" chỉ đưa lên GitHub khi thầy nói "chốt".

## 5. Đang dở / chờ thầy chốt (02/12)

- **Nhắc trả bài trên web:** đang làm lại. Ca cần xem chỉ quyết trong Trợ lý, web chỉ để xem (thầy 19/12, câu 16).
- **Tiện ích 0.5.16–0.5.19:** chưa thử đủ trên Pancake thật. Bản 0.5.19 có nút **Làm** cho từng nhóm Nhắc trả bài (mục 8.3), chờ thầy thử.
- **Quét đêm ưu tiên học viên CSKH tới hạn:** thầy đã duyệt, có hiệu lực từ 01:00 đêm 02/12 (mục 8.8). Cần xem kết quả sáng 03/12.
- **Sửa sự cố sheet không tải** (mục 2).
- **Tag Bảo lưu:** 14/12 tối thầy dừng: chưa cho máy đổi tag khi vận hành chưa chuyển sang máy.
- **Web mới chờ chốt:**
  - chép Trợ lý và bản gốc mới vào kho;
  - làm theo trên web mới: tab Quy trình (Hồ sơ và Ca), tab Hướng dẫn, bỏ khung soạn thư Gmail, Nhắc trả bài.
- **Chuyển hẳn sang web mới:**
  - máy chủ chung cho cả team;
  - tắt đồng bộ sheet;
  - cấp lại mã đăng nhập;
  - web mới xuất `the-hoc-vien.json` và `noi-pancake.json`, xem mục 6 điểm 2.
- **Việc khác còn chờ:** thử Drive với Gmail thử; số tài khoản ngân hàng trong `quet-ck.mjs`; bộ giáo trình bản 8 (`nlcb-8.json`).
- **Dãy sản phẩm mới:** đang hỏi thầy, ghi vào `docs/san-pham-moi.md`.

## 6. Rủi ro cấu trúc (thẩm định 02/12) và hướng đã đồng ý

| # | Rủi ro | Hai chat | Thứ tự đề nghị |
|---|---|---|---|
| 3 | Chưa có bài kiểm tự động cho nhắc trả bài, câu riêng, tag Bảo lưu, gửi thư. Bộ thử đang ở chỗ tạm | **Đã làm 02/12** (thầy duyệt): 92 bài trong `copilot/tests/`, gồm luật nhắc trả bài, tag Bảo lưu, ba trang Trợ lý. Còn thiếu câu riêng, gửi thư, tự xác nhận (mục 8.11) | 1 |
| 1 | Một luật, nhiều bản, đã lệch (mục 3) | Đồng ý: máy chủ trả sẵn `canXem` và `kieu`; luật gói về một file chung | 2 |
| 6 | Dữ liệu truyền đi dùng tên viết tắt, không có mô tả và số phiên bản | Đồng ý, làm cùng điểm 1 | 2 |
| 2 | Chuyển hẳn sang web mới thì không ai ghi hai file thẻ học viên và bảng nối; Việc hôm nay cần trang mở | Đồng ý: web mới xuất đúng hai file đó (giữ nguyên hình dạng), Việc hôm nay chuyển sang máy chủ (`/api/viec-cskh`) | 3 |
| 4 | Luật chỉ nằm trong ghi chú có ngày, chưa có trang "luật hiện hành" | Đồng ý | 4 |
| 5 | Tiện ích có 3 bộ chạy lượt (LUOT, DI, VHL); `content.js` khoảng 190 KB trong một file | Đồng ý một nửa: gộp sau khi thầy quyết bỏ bước quyết trên web | 5 |
| 7 | Số liệu theo ngày | Máy chủ tự ghi theo giờ, chỉ sai khi máy chủ tắt cả ngày. Thêm một lần chụp cuối ngày | 6 |
| 8 | Hằng số viết cứng (5 ngày, 35 câu, mã tag, page, 3 gói) | Đồng ý, chờ tài liệu sản phẩm mới | 7 |

Mọi việc trong bảng này **chờ thầy duyệt**. Không đổi gì trong lúc thầy đang thử tiện ích.

## 7. Tài liệu: đọc gì, còn đúng tới đâu

| File | Nội dung | Còn đúng? |
|---|---|---|
| `docs/ban-do-he-thong.md` (file này) | Toàn cảnh hiện tại | Đọc đầu tiên |
| `docs/san-pham-moi.md` | Dãy sản phẩm mới | Đang viết |
| `docs/hop-dong-tinh-nang-kha-nang.md` | Chỗ nối giữa tính năng (thầy) và bộ máy soạn câu, phiếu (Dũng): đầu vào, đầu ra, file nào của ai, code lên máy chạy thật thế nào | Bản nháp 03/12, chờ thầy và Dũng chốt |
| `docs/doi-chieu-ban-goc.md` | Bản mới so với bản gốc, từng tab, chỗ cố ý khác | Đúng tới 02/12 |
| Thư mục cũ: `BOI_CANH_TONG_THE_HE_THONG_SUA_BAI_ONLINE_…_V1_0.md` | Bối cảnh kinh doanh, nghiệp vụ, vai trò | Phần nghiệp vụ còn dùng làm nền. Viết 17/11, chưa có những gì làm trong 2 tuần qua |
| Thư mục cũ: `THAY_MINH_PIANO_VISION_UNIFIED_OPERATING_SYSTEM_V1_0.md` | Tầm nhìn hệ thống | Viết 17/11 |
| Thư mục cũ: `THAY_MINH_PIANO_DOMAIN_ONTOLOGY_AND_OPERATIONS_ARCHITECTURE_V1_0.md` | Khái niệm nghiệp vụ, vận hành | Viết 17/11 |
| Thư mục cũ: `AI_COPILOT_PANCAKE_THAY_MINH_MASTER_SPEC_V1_0.md` | Thiết kế Trợ lý ban đầu | Viết 17/11. Nhiều phần đã đổi, đọc mục 8 trước |
| Thư mục cũ: `DECISION_LOG.md` | Nhật ký quyết định | Tới 27/11. Quyết định sau đó nằm trong chú thích mã và trong chat |
| Thư mục cũ: `ban-giao/BAN_GIAO_PHIEN_MOI_01-12-2026.md` | Bàn giao 01/12 | Một phần đã cũ |

## 8. Trợ lý và luật CSKH hiện hành (02/12)

*Do chat "Vibecode project context" viết. Viết theo đúng hiện tại; lý do và lịch sử nằm trong chú thích mã. Luật nào dưới đây đổi thì sửa mục này và bài kiểm tương ứng trong `copilot/tests/` cùng lúc.*

### 8.1 Nền chung

- Máy chủ Trợ lý (cổng 8787) và web bản gốc (cổng 8765) chỉ nghe ở `127.0.0.1` **trên máy Mac của thầy**. Tiện ích gọi về chính máy đang mở nó. Nhân viên ngồi máy khác chưa dùng được cho tới khi có máy chủ chung.
- Vào khung bằng mã cá nhân. Có 4 vai: GV, Sales, CSKH, Quản lý. Quản lý có nút "Xem như…" để xem khung của vai khác.
- Mọi khung chỉ **điền sẵn vào ô soạn**; người đọc lại và tự bấm gửi. Ghi chú Pancake cũng vậy: máy điền, người nhấn Enter.
- Rê chuột vào chữ "Trợ lý" thấy số bản của tiện ích.

### 8.2 Các khung theo vai

| Vai | Khung có gì |
|---|---|
| GV | Thẻ bối cảnh của học viên (bài đang tập, lỗi cũ, chuyện cần lưu ý), viết nháp sửa bài theo giọng thầy, hỏi nhanh về hội thoại, thẻ học viên. Nút tạo hồ sơ / gửi tài liệu vẫn giữ làm đường dự phòng. KHÔNG có nút Kích hoạt khoá (19/12, thầy: "GV ko có quyền"; khung ẩn theo vai đăng nhập; máy chủ Trợ lý `kich-hoat-tro-ly.mjs` trả 403 và web Hồ sơ cũng chặn GV) |
| Sales | Thẻ học viên, khối Cần lưu ý, luồng chốt: điền sẵn bộ câu gửi tài liệu và dòng mã khoá vào ghi chú |
| CSKH | Ba tab chia đều: **Việc hôm nay**, **Nhắc trả bài**, **Học viên** (thẻ học viên + Cần lưu ý + khối Bảo lưu). Cần lưu ý và Bảo lưu CHỈ ở tab Học viên (19/12, thầy: hiện cả 3 tab là dư); hồ sơ vẫn tải ở mọi tab để yêu cầu gửi GV có tên học viên. Khối **Gửi yêu cầu cho GV** chỉ có nút **Phản hồi gấp** (15/12: CSKH không gửi Check trình độ, máy chủ chặn). Khối này hiện đủ ở tab Học viên, kèm danh sách "Yêu cầu đã gửi GV" (chỉ yêu cầu của CSKH). Ở hai tab kia không còn khối này, kể cả dòng "Đã gửi GV · N đang chờ" (19/12, thầy: "Cắt cả 3"); chỉ hiện lại khi đang trong 10 giây Hoàn tác, đang mở ô "Dặn GV" hay có câu báo, để không mất nút. Yêu cầu đã xong biến khỏi danh sách lúc 03:00; chưa xong thì giữ qua ngày. Thẻ học viên "Chưa kích hoạt" có nút **Kích hoạt khoá** (17/12; từ 19/12 CSKH, Sales, Quản lý có, GV không; xem 8.7) |
| Quản lý | Như GV, cộng "Xem như Sales / CSKH" |
| Vận đơn, Kế toán | Không có khung (19/12, thầy: "mở đi, để sẵn… vận đơn hoàn toàn ko cần đến web hồ sơ (kế toán cũng thế)"). Hai vai có trong Nhân sự & mã của web, Quản lý thêm người và cấp mã, người đó đăng nhập chỉ thấy trang "Giao diện riêng đang làm". Mọi API Hồ sơ, Đăng ký ca, Giám đốc, khung Trợ lý trả 403. Mã: `VAI_RIENG` trong `backend/app/core/models.py`; máy chủ tự thêm `vd`, `kt` vào cột `staff.role` lúc khởi động (`staff.them_vai`) |

Khối Cần lưu ý chỉ hiện với hội thoại của học viên đã có hồ sơ.

### 8.3 Luật nhắc trả bài đang áp dụng

Mã: `copilot/server/nhac-tra-bai.mjs` (hàm `danhSach`). Bài kiểm: `copilot/tests/nhac-tra-bai.test.mjs`.

**Ai nằm trong danh sách**
- Hồ sơ có khoá đang chạy: đã kích hoạt, chưa hết hạn, hôm nay không nằm trong đợt bảo lưu.
- Nối được hội thoại ở page lớn, và hội thoại mang tag HỌC VIÊN.
- Không giới hạn số người mỗi ngày.

**Đồng hồ và hạn**
- Số ngày im lặng tính từ **tin cuối của bất kỳ bên nào** (học viên, GV, CSKH, kể cả tin hàng loạt) hoặc lần nhắc gần nhất, lấy mốc muộn hơn.
- Hạn là **5 ngày cho mọi lần nhắc**. Đúng 5 ngày: nhóm **Hôm nay**. Quá 5 ngày: nhóm **Tồn**.
- Ngày tới hạn rơi vào một đợt nghỉ nhắc do quản lý khai: nhóm **Dồn**, vẫn nhắc được nhưng không tính là bỏ sót.

**Giãn (thầy chốt 12/12, thay "nhắc giãn N ngày")**
- Dành cho học viên thấy áp lực khi bị nhắc 5 ngày một lần. Máy **không bao giờ tự giãn**, kể cả khi đã nhắc nhiều lần.
- **Một nút "Giãn"** trong khung Nhắc trả bài của Trợ lý, cạnh "Ngưng nhắc" và "Tạm ngưng". GV, CSKH và quản lý đều bấm được, không phải nhập số ngày. Có nút "Bỏ giãn". Mỗi lần bấm đều ghi lịch sử ai bấm, lúc nào.
- **Bỏ tag NTB:** người đang có tag NTB cũ trên Pancake được máy tự coi là Giãn. Máy đọc tag này chung lượt đọc tag HỌC VIÊN và không gỡ tag cũ. "Bỏ giãn" trên tool thắng tag. Ngưng và Tạm ngưng vẫn đứng trước Giãn.
- Người Giãn **chỉ được nhắc thứ 7 và chủ nhật**, và chỉ khi chưa gửi bài từ 5 ngày trở lên, tính từ bài cuối hoặc lần nhắc cuối, lấy mốc muộn hơn. Người vừa gửi bài thì "không cần nhắc tuần này", có ghi ngày bài cuối.
- Thứ 7 chưa nhắc thì chủ nhật vẫn ở "cần nhắc". Sang thứ 2 vẫn chưa nhắc thì thành **Tồn** ngay trong checklist Giãn, tới cuối tuần sau. Các ngày thường còn lại là "chờ cuối tuần", chỉ hiện xám để xem.
- CSKH có **checklist riêng "Giãn · cuối tuần"**, tách hẳn khỏi Hôm nay và Tồn thường. Người Giãn không vào bảng theo ngày.
- Ghi chú Pancake dặn nhắc giãn hay "nhắc cuối tuần" không tự đặt Giãn. Nó biến ca đó thành "cần xem", khung hiện nút "Đặt Giãn" để người bấm.
- Mã: `trangThaiGian` trong `copilot/server/nhac-tra-bai.mjs`. Máy quét `scripts/ho-so/nhac-tra-bai.mjs` ghi `tagNTB` và ngày bài cuối (`bai`).

**Câu nhắc**
- Câu mẫu là phím tắt Pancake kèm ảnh: 35 câu, 5 dãy theo xưng hô, cộng hai câu dùng chung mọi dãy là `/new` và `/group` (viết "mình", không có bản riêng theo xưng hô).
- **Thang câu nhắc (14/12, theo 3 hình note tay của CSKH):** `/new` → câu 1 → `/group` → câu 2 → câu 3 → … Hết câu 34 về câu 2 (thầy duyệt 19/12; CSKH về câu 2 ở 105/120 lần). Câu 35 không còn trong thang; ai đang ở câu 35 thì lần sau cũng về câu 2. Nút ‹ › trên khung đi cùng luật.
  - **Nghỉ hơn 1 năm rồi học lại (thầy 19/12):** khoá đang học bắt đầu sau lần nhắc cuối hơn 365 ngày là khoá mới ⇒ thang bắt đầu lại (`/new`, hoặc `/group` nếu đã gửi bài của khoá mới). Mở lại khoá cũ (khoá bắt đầu trước lần nhắc cuối, như hết bảo lưu) ⇒ đi tiếp. Mã: `batDauLaiSauNghi` trong `lib/thang-nhac.mjs`.
  - Chưa từng gửi bài: bắt đầu từ `/new`, mỗi lần nhắc lên một bậc.
  - Đã gửi bài mà chưa nhận `/group`: câu kế là `/group`, bỏ qua `/new` và câu 1. Chỉ tính clip gửi từ ngày bắt đầu học; clip gửi lúc tư vấn không phải trả bài.
  - Đã nhận `/group`, hoặc đã ở câu 2 trở đi: mỗi lần lên một bậc, có gửi bài hay không cũng vậy. `/group` gửi xen giữa chừng không kéo lùi số câu.
  - Học viên gia hạn đi tiếp thang cũ. Người nghỉ từ nửa năm mà CSKH đã bắt đầu lại bằng `/new` hay `/group` thì đếm từ lần đó.
  - Khung Trợ lý và web ghi một dòng vì sao cạnh câu, ví dụ "Chưa gửi bài · lần 2".
  - Mã: `copilot/lib/thang-nhac.mjs` (nhận câu, chọn câu). Bộ đệm máy quét chỉ giữ phần tin gần đây, không đủ để biết ai từng gửi bài, nên máy quét đọc trọn lịch sử **một lần** cho người chưa rõ bậc (25 người mỗi lượt) và giữ mốc ở `nhac-tra-bai/thang.json` (chỉ ngày và số câu).
- Đã nhắc **5 lần liền mà học viên chưa đáp**: thôi câu mẫu, dùng **câu riêng** do máy soạn theo giọng thầy. Vẫn 5 ngày một lần, không ngưng.
- **Tin máy gửi (13/12):** tin luồng Tạo hồ sơ của Sales gửi qua API Pancake mang tên người gửi "Public API". Tin này vẫn tính là tương tác, nên mốc 5 ngày tính lại từ đó. Nhưng nó không được tính là lần nhắc (không thành "câu riêng", không cộng số lần nhắc). Mã: `laTinMay` trong `copilot/lib/dau-hieu-nhac.mjs`. Máy tự xác nhận việc CSKH (`server/xac-nhan-nhac.mjs`) cũng bỏ tin máy gửi, nên tin Sales gửi tự động không làm xanh Nhắc học, Nhắc 1/2 hay Hết bảo lưu. Khi máy soạn câu riêng, đoạn hỏi han hoặc màn "xem tin", tin này hiện nhãn "MÁY".

**Ba loại ca khi tới lượt**

| Loại | Khi nào | Máy làm gì |
|---|---|---|
| An toàn | Không có dấu hiệu gì | Điền sẵn câu mẫu vào ô soạn |
| Câu riêng | Đã nhắc 5 lần chưa đáp, không có dấu hiệu khác | Điền sẵn câu máy đã soạn |
| Cần xem | Có dấu hiệu, hoặc ghi chú Pancake dặn nhắc giãn (người chưa đặt Giãn) | **Không điền gì.** Khung hiện câu học viên đã nói và câu máy đề xuất; người bấm thì câu mới vào ô soạn |

- Dấu hiệu gồm: tang, ốm, sinh con, mệt hoặc muốn dừng, khó chịu khi bị nhắc, phàn nàn (tính trong 30 ngày, riêng khó chịu khi bị nhắc 60 ngày); bận hoặc đi xa, vướng kỹ thuật, đã hẹn ngày gửi bài (14 ngày); học viên đã gửi bài mà chưa ai sửa; học viên hỏi mà chưa ai trả lời. Học viên gửi clip sau đó thì dấu hiệu cũ hết hiệu lực.
- Với học viên có chuyện riêng, không dùng câu soạn theo từ khoá: máy đọc tin thật rồi soạn, hoặc người tự viết.
- Trước khi điền, máy đọc trực tiếp Pancake xem có tin mới sau lượt quét gần nhất. Có tin mới thì không điền, báo ngay trong thẻ.

**Rời danh sách cần nhắc**
- CSKH gửi câu nhắc: máy thấy tin của trang thì tự ghi "đã nhắc". Facebook hoặc Pancake vừa báo gửi hỏng thì không ghi.
- Học viên nhắn lại hoặc gửi bài: đồng hồ về 0, rời danh sách ngay; bảng theo ngày ghi là "tự nhắn lại", không tính rớt.
- **Ngưng nhắc** (tay), **Tạm ngưng tới ngày** (tay, sau hôm nay, tối đa 6 tháng, hết ngày tự quay lại).
- Ghi chú Pancake dặn không nhắc, hoặc hẹn nhắc sau một ngày. Người có thể mở khoá "vẫn nhắc".
- Chuyển sang Liên hệ qua Gmail (mục 8.5).
- **Bỏ qua** một người thì bắt buộc ghi lý do, và người đó **vẫn ở danh sách**.
- Mọi việc đặt tay đều để lại lịch sử: ai, lúc nào, lý do.

**Cách làm trong Trợ lý (bản 0.5.19)**
- Danh sách chia nhóm: Cần xem, Hôm nay, Tồn, Dồn. Mỗi nhóm có nút **Làm**: máy mở từng người; gửi xong, tạm ngưng, ngưng nhắc hoặc CSKH bấm chuyển Gmail thì tự sang người kế. Máy tự chuyển Gmail thì lượt dừng lại (mục 8.5).
- **Khoá gói Tự học (TH) không nhắc trả bài (BÍ THƯ duyệt 20/12):** không có GV sửa bài nên không vào danh sách, không thư Gmail; máy quét cũng không đọc. Cùng hội thoại còn khoá khác thì vẫn nhắc theo khoá đó. Mã: `lib/goi-tu-hoc.mjs` (`laTuHoc`), `dangHoc` trong `server/nhac-tra-bai.mjs`, `hocVienDangHoc` trong `scripts/ho-so/nhac-tra-bai.mjs`.
- Lượt chốt sẵn trên web vẫn còn chạy được, nhưng **ca cần xem chỉ quyết trên Pancake** (thầy 19/12, câu 16: "có"). Web chỉ hiện dấu hiệu, câu gốc, dòng thời gian; không còn nút chọn câu, Máy soạn, Tạm ngưng, Ngưng hẳn, và ca cần xem không vào lượt chốt từ web. Mã: `frontend/src/ho-so/features/NhacTraBai.tsx`.

**Bảng theo ngày cho quản lý:** tới hạn, đã xử lý (trong đó bao nhiêu tự nhắn lại), rớt sang tồn, nhắc bù. Số "rớt" của các ngày trước 02/12 bị tính dư và không dựng lại được.

### 8.4 Câu riêng do máy soạn

Mã: `copilot/server/cau-rieng.mjs`.
- Máy soạn trước cho mọi người tới hạn thuộc loại câu riêng hoặc cần xem: 00:05–01:00, rồi bù mỗi 10 phút trong 07:00–22:30. Không chạy 01:00–07:00.
- Nháp dùng được cho tới khi hội thoại có tin mới, hoặc quá 4 ngày; khi đó soạn lại.
- Trần chi riêng cho phần soạn trước: 3 USD mỗi ngày. Mỗi người bấm soạn lại tối đa 3 lần một ngày.
- File nháp chỉ chứa câu máy viết, không chứa tin của học viên.

### 8.5 Liên hệ qua Gmail

Mã: khung Trợ lý + `copilot/server/gui-thu.mjs`.
- Chỉ bắt đầu khi **Facebook báo tin không gửi tới** (học viên xoá tài khoản hoặc chặn trang, chặn tin nhắn, quá hạn nhắn). Tiện ích đọc câu báo trên trang trong 30 giây sau khi CSKH gửi, rồi tự chuyển ca sang mục này. Lỗi gửi kiểu khác chỉ báo "tin chưa tới", không chuyển.
- Có nút tay "Gửi không tới?" làm đường dự phòng. **Phần tự nhận chưa được thử trên một lần gửi hỏng thật** (20/12: 5 người đang ở mục Gmail đều do CSKH bấm tay; chưa có thư nào tới học viên thật).
- **Máy tự chuyển (BÍ THƯ duyệt 20/12, Uỷ ban đợt 4):**
  - Lịch sử và luật ghi **"Máy"** (`may: 1`), lý do là câu Facebook kèm "<người> đang mở hội thoại". Nút tay vẫn ghi tên CSKH.
  - Lượt **Làm** dừng ở người đó: dòng đỏ "Facebook báo không tới: đã chuyển … sang Liên hệ qua Gmail", nút **Đi tiếp**. Lượt đã sang người kế trước khi Pancake báo thì dừng lượt, nút **Làm tiếp**.
  - **Việc hôm nay dùng chung đường này:** người trong danh sách nhắc trả bài được chuyển sang mục Gmail (gửi thư ở tab Nhắc trả bài); lượt Việc hôm nay dừng, Làm tiếp đi người kế. Người ngoài danh sách (chưa học, đang bảo lưu, đã hết khoá) thì máy chủ không ghi gì, dòng đỏ nói rõ chưa gửi thư từ Trợ lý được.
  - Mã: `send-failure.js`, `reminder-list.js`, `daily-tasks.js`; máy chủ `datLuat` (`loai: "gmail", may: true`).
- Thư là mẫu cố định, đổi tên và xưng hô theo hồ sơ, không dùng AI. Gửi từ hộp thư của thầy qua Apps Script.
- Hai bước do người bấm: **Xác nhận** rồi **Gửi**. Đây là ngoại lệ duy nhất của luật "máy không gửi". Cùng một người cách nhau ít nhất 10 phút.
- **Chưa rõ thư đã đi chưa (15/12):** khung chờ quá 2,5 phút, hoặc Google báo lỗi sau khi đã gọi, thì báo đỏ "Chưa rõ thư đã đi chưa. Xem hộp Đã gửi của thayminhpiano trước khi thử lại.", không có nút Gửi. Khung tự đọc lại sau 30 giây, 2 phút, 5 phút; máy chủ đã ghi thư thì thôi báo. Muốn gửi lại phải bấm "Đã xem, thư chưa đi · Thử lại". Máy chủ khoá người đó khi lệnh gửi còn chạy (`DANG_GUI`), và trong 30 phút sau một lần chưa rõ thì chỉ cho xác nhận lại khi có dấu "đã xem" (`CHUA_RO`). "Chưa nối Gmail" vẫn là lỗi thường.
- Máy xem hộp thư 30 phút một lần, chỉ ghi ngày và số thư trả lời. Học viên nhắn lại trên Pancake thì tự về danh sách nhắc thường.
- Web chỉ còn bảng trạng thái.

### 8.6 Tag Bảo lưu

Mã: `copilot/server/tag-bao-luu.mjs`. Bài kiểm: `copilot/tests/tag-bao-luu.test.mjs`.

**Thiết kế thầy đã quyết: máy gắn và tháo tag Bảo lưu.** Luật thầy chốt 12/12 (thay luật 02/12): *tag tự gắn khi hồ sơ có đợt bảo lưu đang diễn ra, tự gỡ khi đợt bảo lưu đã hết hạn.*
- **Gắn:** hồ sơ có đợt bảo lưu **đang chạy** (ngày nghỉ ≤ hôm nay < ngày học lại) mà hội thoại page lớn chưa mang tag. Đợt chưa tới ngày nghỉ thì tới ngày mới gắn.
- **Gỡ:** hội thoại mang tag mà đợt gần nhất đã hết và không có đợt nối tiếp. Không chờ việc "Hết bảo lưu" xong; việc đó tính theo hồ sơ, không theo tag, nên gỡ tag không làm mất lời nhắc.
- **Không gỡ, đưa vào danh sách cho người xem (`xem`):** hồ sơ không có đợt nào mà hội thoại có tag (sau 30 giờ chờ hồ sơ ghi kịp), hoặc người gắn lại tag tay sau khi đợt đã hết. Tag gắn sớm trước đợt sắp tới thì để yên.
- Máy gắn rồi người gỡ tay thì máy không gắn lại. Hội thoại ở page nhỏ hoặc chưa nối hồ sơ: máy không đụng. Máy chỉ ghi đúng một tag 136.

**Hai công tắc ở đầu file: `GAN_THAT` và `GO_THAT`, đều `false`.** 14/12 tối thầy dừng: "giai đoạn này máy ko nên đụng vô sửa, vì chưa thay đổi hệ thống vận hành bằng máy". Tag do người gắn, gỡ như cũ; không bật khi thầy chưa nói. Công tắc nào tắt thì chiều đó máy chỉ ghi ý định, lệnh đổi tag tự từ chối. Bật thì sửa luôn bài kiểm đầu tiên.
- **Nhịp:** hồ sơ đổi trên web thì làm ngay đúng hội thoại đó (`POST /api/bao-luu-doi`); lượt quét lo ngày bắt đầu và ngày hết. 07:00–22:30, 5 phút một lần khi bật (10 phút khi tắt).
- **Ngay trước khi đổi tag** máy đọc lại hồ sơ mới nhất (web và sheet) và danh sách tag mới từ Pancake.
- **Ca lệch có từ trước khi bật** được ghi vào `ton.json` và để yên. Muốn máy làm thì ghi mã vào `duyet.json` (`{"<mã>": "gan" | "go"}`) sau khi người đã đọc Pancake từng ca; hoặc hồ sơ người đó đổi về sau.
- **Dừng và báo đỏ** (trong ô `canh` của `GET /api/ho-so/dong-bo`): dữ liệu sheet cũ quá 1 ngày ⇒ không gỡ ai; web Hồ sơ không trả lời ⇒ không gắn, không gỡ; một lượt quá 15 người ⇒ không làm ai; làm ngay quá 15 người trong 60 phút ⇒ để lượt quét; một người lỗi 5 lần ⇒ báo mã để làm tay. Pancake trả danh sách tag thiếu thì bỏ lượt đó.
- **Chạy thử chỉ đọc:** trong thư mục `copilot`, `node scripts/thu-tag-bao-luu.mjs` in ra nếu bật ngay thì gắn và gỡ những mã nào. Chạy lại ngay trước khi bật.
- **Đợt bảo lưu lấy từ cả sheet lẫn web:** máy hỏi web `GET /api/tro-ly/bao-luu` (chỉ đọc, khoá chung), chép về `web.json`. Đợt chỉ có ở một bên vẫn tính. Đợt sheet chồng ngày với đợt người nhập hoặc sửa trên web thì theo web; đợt web chỉ chép từ sheet thì giữ cả hai, để sheet vừa kéo dài không bị gỡ tag sớm. Vừa sửa hoặc xoá trên web thì theo web, tới khi sheet của người đó đổi. Mã: `server/bao-luu-web.mjs`.
- **Các danh sách nhắc cũng thấy đợt ghi trên web:** `theCoWeb` trong `lib/bao-luu-the.mjs` ghép đợt và tính lại ngày hết hạn cho Việc hôm nay, nhắc trả bài, tự xác nhận, thẻ học viên và phiếu. Nơi mới đọc `the-hoc-vien.json` để tính nhắc thì đi qua hàm này.
- Chưa thấy được: đợt quá 90 ngày đang chờ duyệt; khoá chỉ tạo trên web mà chưa nối hội thoại.
- Khi đánh giá đường đi của CSKH, coi như máy đã làm việc này. Không thiết kế thêm bước tháo tag bằng tay.

### 8.7 Việc hôm nay của CSKH

- **Kiểm tin mới trước khi điền câu (14/12):** máy đọc Pancake xem học viên có vừa nhắn không. Không kiểm được thì **không tự điền**, hiện "Chưa kiểm được tin mới" với hai nút Kiểm lại và "Đã đọc, vẫn điền". Áp dụng cho cả Việc hôm nay và Nhắc trả bài. Người đang chờ thì hạn 10 giây (`CHO_NGUOI_MS` trong `nhac-tra-bai.mjs`); các lượt quét nền vẫn chờ như cũ. Người có Việc hôm nay mà chưa vào danh sách nhắc trả bài cũng kiểm được. Dòng cuối màn hình ghi ngày của dữ liệu hồ sơ, cũ quá 1 ngày thì báo đỏ. Bài kiểm: `tests/kiem-tin-nhanh.test.mjs`, `tests/extension-cskh-live-check.test.mjs`.
- Các ngăn: Còn tồn, Hết hạn hôm nay, Sắp hết hạn, Hết bảo lưu, Nhắc học, Nhắc kích hoạt. Mỗi ngăn có nút **Làm**; người có việc ở ngăn khác thì hiện "Người này còn việc khác".
- **Còn tồn không còn rơi sau 7 ngày (thầy chốt 19/12, "Gập trong Còn tồn"):** việc chưa xong ở lại Còn tồn tới khi xử lý. Việc quá 7 ngày gom vào nhóm con **"Quá 7 ngày · còn x/y"** ở cuối ngăn, mặc định gập, bấm để mở. Nút Làm của Còn tồn vẫn đi qua cả nhóm này. Mốc: việc từ 12/12/2026 trở đi; việc cũ hơn đã rơi từ trước, không kéo về. Máy chủ gắn `qua: 1` (`MOC_TON` trong `viec-cskh.mjs`); khung: `daily-tasks-view.js`. Web: `MOC_TON`, `task_days` trong `backend/app/ho_so/engine.py` gắn `old`; trang Việc gom vào khối gập "Quá 7 ngày · còn x/y".
- **Từ 04/12 máy chủ tự tính** (`copilot/server/viec-cskh.mjs`, đường `GET /api/viec-cskh`). Trợ lý lấy lúc mở và mỗi phút; CSKH không phải mở web Hồ sơ nữa. Luật chép đúng web Hồ sơ bản gốc (`viecNgay`, `xongV`, `dsViec`, `kieuTL`, phần "đã gia hạn"); đã so trên dữ liệu thật 5 ngày, khớp từng dòng. Đổi luật ở một bên thì đổi cả bên kia. Web vẫn gửi danh sách của nó nhưng Trợ lý bỏ qua.
- Đợt bảo lưu đánh số (bl0, bl1…) theo **thứ tự sheet** ở mọi nơi: web, Trợ lý, tự xác nhận, tag Bảo lưu (sửa 04/12; trước đó tự xác nhận xếp theo ngày nên lệch ở 11 hồ sơ ghi đợt mới trước). Dấu cũ lệch số thì máy tự chuyển về đúng đợt.
- **Nhắc lần 1 khi học viên đã có khoá mới chưa kích hoạt** (thầy chốt 11/12 theo CSKH): vẫn dùng `/nhac1A…` hoặc `/nhac1B…`. Trợ lý giữ đoạn đầu của phím tắt, thay phần dưới bằng câu riêng.
  - **A · có trả bài trong 60 ngày gần nhất** (theo tiến độ bài `tien-do.json`): "Thầy kích hoạt khoá mới cho em từ ngày <hết hạn cũ + 1> luôn nhen?"
  - **B · không trả bài:** đoạn hỏi han **do AI may đo** (thầy chốt 11/12), rồi đoạn cố định: còn 1 khoá chưa kích hoạt (kèm hạn 6 tháng: tính từ ngày hết hạn khoá cũ nếu đăng ký trước đó, còn không thì từ ngày đăng ký, đúng câu quy định CSKH đang gửi), khuyên khoan kích hoạt khi chưa trả bài được.
    - AI đọc khối Cần lưu ý đã lưu + 40 tin gần nhất + vài con số (lần nhắn cuối, clip cuối, số tin nhân viên gửi từ đó). Đã kể lý do (mổ, bận…) thì hỏi thăm đúng chuyện, không hỏi lại.
    - **Không có lượt quét riêng** (chủ trương "một lượt đọc, nhiều việc"): viết trong lượt soạn trước câu riêng của nhắc trả bài (00:05 + bù trong giờ làm), cho việc hôm nay và ngày mai. Trần $1/ngày. Mã: `server/hoi-han-het-han.mjs`.
    - Đoạn dùng được 3 ngày; hội thoại có tin mới sau lúc viết thì lượt sau viết lại. Chưa có đoạn thì dùng câu hỏi cố định.
    - Xưng hô lấy từ hồ sơ, ô trống thì theo máy quét nhắc trả bài (chị ⇒ `/nhac1…G`, em/anh ⇒ `…T`). Con ⇒ `…K` chỉ khi có dấu hiệu chắc là trẻ em (xem dưới); không có ⇒ `…T` rồi đổi chữ thành "con" (19/12).
  - Giọng đoạn hỏi han học theo 6 câu mẫu của CSKH Củ Cải Trắng (quét 11/12, `data-private/ref-cu-cai-trang/mau-giong.json`).
  - Máy chọn sẵn A hoặc B; CSKH đổi được. Không dùng mẫu C cho ca này.
  - **Sales đã chốt mà chưa có hồ sơ mới (14/12)** cũng dùng câu khoá mới; hạn 6 tháng tính theo ngày Sales chốt, đúng luật 12/12.
- **Nhắc lần 2 khi còn khoá mới chưa kích hoạt, hoặc Sales đã chốt mà chưa có hồ sơ (thầy duyệt 19/12):** máy điền ba tin, đúng ba đoạn CSKH thật đã gửi (`data-private/nhac-het-han/cau-that-khi-da-co-khoa-moi-14-12.md`, 6/6 ca cùng ý), không dùng `/nhac2A`, `/nhac2B`. Máy chỉ thay xưng hô, số tuần của gói (chưa biết gói thì bỏ số tuần), ngày hết hạn khoá cũ và hạn kích hoạt 6 tháng (mọi gói, kể cả 48 tuần). Ảnh phiếu vẫn đi kèm như cũ. Mã: `kieuNhac2KhoaMoi`. Web: `kich_hoat.khoa_moi_nhac2` (`msg.newCourse2`) + `nhac2KhoaMoi` (`frontend/src/ho-so/khoaMoi.ts`); trang Việc hiện ba ô tin, mỗi ô một nút Chép.
- **Đã gia hạn mà chưa có câu được duyệt (14/12): máy không điền gì.** Gồm nhắc lần 2 khi khoá mới đã có ngày bắt đầu hoặc chỉ có dấu hiệu trên Pancake (không mời ưu đãi nữa), và nhắc lần 1 khi khoá mới đã có ngày bắt đầu hoặc chỉ có dấu hiệu trên Pancake. Trợ lý ghi lý do và để nút "Đánh dấu hoàn thành". Câu cho các trường hợp này chờ thầy duyệt. Mã: `khongDien` trong `viec-cskh.mjs`.
- **Khoá gói Tự học (TH) (BÍ THƯ duyệt 20/12):** vẫn có Nhắc kích hoạt, Bắt đầu học. Nhắc 1, Nhắc 2 vẫn hiện việc nhưng **máy không điền câu** ("Khoá Tự học, chưa có câu nhắc hết hạn"), vì câu thường nói về clip, bảng đánh giá. Không phiếu cuối khoá, không tính trả bài kém. Câu riêng cho Tự học: BÍ THƯ đang hỏi thầy. Mã: `TU_HOC_TRONG` trong `viec-cskh.mjs`; `phieu-danh-gia.mjs` bỏ qua khoá TH. Web (`engine.py`): bản vá soạn sẵn, áp khi cụm luật Đăng ký ca của SXD WEB đóng.
- **Việc đã xong ghi căn cứ (BÍ THƯ duyệt 20/12, Uỷ ban đợt 4):** rê chuột vào ✓ thấy dựa vào đâu, lúc nào: đánh dấu tay (ai, giờ), Trợ lý thấy đã gửi, máy đọc Pancake (câu lý do, người gửi, giờ máy đọc), câu Nhắc 1, hay sheet ghi. Dấu nằm trong `nhac-tay.json` (đánh dấu tay, Trợ lý thấy đã gửi) có nút **Bỏ đánh dấu** (`/api/nhac-tay` kq "hoan"); dấu máy đọc Pancake thì không bỏ được ở đây. Mã: `canCu` trong `viec-cskh.mjs` (trường `cc`, `tay`). Bỏ không được thì dòng việc ghi "Chưa bỏ được: …". Đổi tài khoản thì các dòng đỏ (tin chưa tới, Chưa bỏ được) của người trước tự xoá.
  - **Sửa 20/12 (Uỷ ban):** từ 01/12 `server/nhac-tay.mjs` từ chối mọi dấu Nhắc 1/2 (mã "l1@…", "l2@…" chỉ một chữ cái) nên đánh dấu tay, "Trợ lý thấy đã gửi" và Bỏ đánh dấu của Nhắc 1/2 đều không ghi; nay nhận. Nhắc 1/2 trước đó chỉ xong nhờ máy đọc Pancake, câu Nhắc 1 hay sheet. Bài kiểm khoá `tests/nhac-tay.test.mjs`: mọi loại việc Việc hôm nay sinh ra (kh, hoc, l1, l2, bl) đều đánh dấu, để lại được.
- **Nút "Bảo lưu →" trên khung CSKH (14/12):** mở trang Bảo lưu của web thật (cổng 3000) đúng học viên đang xem. Nút không lưu, không đổi tag. Mã: `extension/content/cskh/reservation-button.js`.
  - Tiến độ bài đọc lại mỗi ngày sau lượt đọc gia hạn (chỉ đọc Pancake). Mã: `kieuCoKhoaMoi` trong `viec-cskh.mjs` và `KIEU_KM` ở web.
- **Xưng hô lấy từ hồ sơ trước (thầy duyệt 13/12):** nguồn duy nhất là ô xưng hô của học viên trong app Hồ sơ (`students.salutation`, theo người, có lịch sử đổi). Máy chỉ đọc, không tự ghi, không tự đổi.
  - Đường đọc: app có `GET /api/tro-ly/xung-ho` (chỉ máy chủ Trợ lý trên cùng máy, có khoá chung, không mượn phiên nhân viên). `server/dong-bo-xung-ho.mjs` chép về `data-private/ho-so-hoc-vien/xung-ho.json` 20 giây một lần; app tắt thì dùng bản gần nhất. Mọi nơi đọc qua `lib/xung-ho.mjs` (`xungHoSo`).
  - Dùng cho: Việc hôm nay, nhắc trả bài, câu riêng, hỏi han hết hạn, thư Gmail. Ô trống thì máy đoán như cũ.
  - Chữ gõ tay ("Bom", "sr", "cha") thay đúng ở mọi mẫu, giữ nguyên chữ hoa thường, viết hoa khi đứng đầu câu. "các em", "trẻ em", "em bé" trong mẫu thì để nguyên. Đã có tên gọi riêng thì không ghép thêm tên Facebook.
  - Người đổi chữ thì nháp soạn theo chữ cũ (câu riêng, đoạn hỏi han) bị bỏ, máy viết lại.
  - Nhắc trả bài: có dãy viết đúng chữ đó (chị, anh, em) thì dùng dãy đó, hơn cả dãy chọn tay; không có thì dùng dãy "em", Trợ lý đổi chữ "em" ngay trong ô soạn. Máy quét nhận lại được câu đã đổi chữ.
  - Không suy tệp học viên từ xưng hô: xưng "con" (hồ sơ hay hội thoại) không tự là trẻ em, vì có người lớn cũng xưng con (thầy 19/12, câu 20; rồi duyệt dãy te "1. ok" 19/12). Dãy nhắc trả bài `te` và mẫu trẻ em `/nhac1AK`, `/nhac1BK` (có chữ "mẹ", kể cả câu khoá mới) chỉ dùng khi xưng "con" VÀ có dấu hiệu chắc:
    - CSKH đã từng gửi câu chỉ dãy `te` mới có. 10 câu mẫu đầu dãy giống nhau ở cả 5 dãy, nên các câu đó không tính.
    - CSKH bấm "Trẻ em" ở hàng chọn dãy trên thẻ nhắc trả bài (máy nhớ ngay).
    - Ghi chú Pancake có chữ "te" hoặc "PH" (viết hoa) đứng riêng. "tê", "thực tế", "phụ", "15 ph" (phút), "note-te" không tính. Máy chỉ thấy khi đọc lại hội thoại đó.
    - Không dò chữ trong tin ("bé", "phụ huynh"…): dễ bắt nhầm.
    - Không có dấu hiệu ⇒ dãy thường (nữ trẻ/nam trẻ) và mẫu `…T`, đổi chữ thành "con".
    - Theo dãy CSKH chọn sau cùng (BÍ THƯ đồng ý 19/12): dãy thẻ nhắc trả bài đang dùng (nút ở thẻ, rồi câu mẫu gần nhất, ghi chú dãy "nt 24"…) là te ⇒ dãy te và mẫu `…K`; là dãy khác ⇒ mẫu `…T`, dù trước đó từng gửi câu te hay ghi chú có "PH". Mẫu `…K` của Việc hôm nay luôn đi cùng dãy trên thẻ nhắc (một hàm chung `dayDaChon`).
    - Đếm 19/12: 13 người đang ở dãy `te`. 9 người đã từng nhận câu te nên giữ. 2 bé chưa có dấu hiệu, CSKH cần bấm "Trẻ em". 2 người sang dãy thường.
    - Mã: `coDauHieuTre`, `dayDaChon`, `mauGanNhat`, `ghiChuTre` (`lib/xung-ho.mjs`); máy quét ghi `teMs`, `teGc` (bộ đệm) và `te`, `teGc` (`thang.json`), người xưng "con" được đọc trọn lịch sử một lần (`canDocThang`); chọn dãy ở `server/nhac-tra-bai.mjs`, mẫu …K ở `treEm` / `mauTreEm` (`server/viec-cskh.mjs`). Web chỉ có xưng hô của hồ sơ nên không dùng mẫu …K. Phím tắt trên Pancake giữ nguyên.
  - Web: trang Việc và trang Bảo lưu dùng chung `frontend/src/ho-so/features/ChonXungHo.tsx`, trình đơn 11 mục (cô, chú, anh, chị, em, bạn, bác, con, sr, cha, khác), luôn hiện đúng chữ đang lưu.
- **Đếm xưng hô trên chữ còn dấu (14/12):** máy quét đếm "chị / anh / em / con" trong tin nhân viên bằng `demXung` (`lib/thang-nhac.mjs`). Trước đó đếm trên chữ bỏ dấu nên "chỉ", "ảnh", "còn" bị tính nhầm. Trong `bo-dem.json`, người có `xhDau: 1` là số mới; thiếu thì "chi", "anh", "con" không chắc. Không đọc lại Pancake để chữa số cũ: số tự thay khi có tin mới.
- **Khi ô xưng hô trống (13/12):** máy chủ lấy cách xưng của nhân viên trong hội thoại page lớn (máy quét nhắc trả bài đã nhận ra: chị / anh / con / em). Có mẫu riêng thì dùng mẫu riêng (…AG, …AK); không có thì đổi chữ "em" trong mẫu. Chưa nhận ra thì "bạn" như cũ. Trước 13/12 máy chủ luôn dùng "bạn", nên mọi tin Nhắc 1, Nhắc 2, Hết bảo lưu điền sẵn đều xưng "bạn". Các mẫu dùng chung /nhac1C, /nhac2A, /nhac2B viết "anh/chị/em", nên máy chủ luôn gửi kèm xưng hô, kể cả "em"; thiếu thì học viên nhận nguyên chữ "anh/chị/em". Mã: `xungCua` trong `viec-cskh.mjs`.
- **Nối hồ sơ với hội thoại (13/12):** `noi-pancake.json` đứng ở bản 30/11, vì `demo/noi-pancake-ho-so.py` không nằm trong lượt đồng bộ. Hậu quả: 273/285 hồ sơ đăng ký từ 30/11 không có hội thoại cho Trợ lý. Từ 13/12, `dong-bo-ho-so.mjs` chạy bước nối ngay trước mỗi lần `nap-ho-so-that.py`. Bước này chỉ đọc file sẵn có, mất ~1 giây; lỗi thì ghi một dòng vào log máy chủ và giữ bản nối cũ.
- **Hạn kích hoạt (thầy chốt 12/12, theo cách CSKH Củ Cải Trắng làm):** khoá chưa kích hoạt có hạn 6 tháng. Đăng ký **trước** ngày hết hạn khoá cũ của cùng người (cùng Gmail hoặc cùng hội thoại) thì tính từ ngày hết hạn khoá cũ; còn không thì từ ngày đăng ký. Một luật cho danh sách "Nhắc kích hoạt", ngày nhắc (đầu tháng chứa hạn), ô "Đang chờ kích hoạt" và câu nhắc lần 1 nhánh B. Web: `hanKH` + `tinhGiaHan` (`h._tuKH`); máy chủ: `viec-cskh.mjs` (`h.tuKH` trong `lamGiaHan`). Đếm 12/12: 61 khoá chưa kích hoạt, 18 đổi hạn, chỉ 1 khoá còn hạn bị dời (12/06 thành 09/09/2027).
- **Máy tự xác nhận việc đã làm** bằng cách đọc Pancake: khớp đúng câu mẫu, rồi từ khoá, cuối cùng mới hỏi AI. Người vẫn có nút "Đánh dấu hoàn thành" (không bắt buộc). "Để lại" phải ghi lý do và người đó ở lại Còn tồn.
  - **Hết bảo lưu, học viên tự quay lại (thầy chốt 12/12):** học viên tự gửi clip **đúng ngày hết bảo lưu** thì máy đánh dấu việc **đã hoàn thành** (vẫn hiện trong danh sách, ghi "học viên tự gửi bài"), CSKH không nhắc. Gửi sớm hơn thì không tính: GV hỏi huỷ kỳ (kỳ 7 ngày, hoặc bắt đầu chưa đủ 7 ngày) hoặc cắt ngắn (đã đủ 7 ngày), hồ sơ đổi thì tag tự gỡ và việc không tới CSKH. Học viên không đồng ý thì kỳ giữ nguyên, tới ngày CSKH nhắc. Mã: `xet` trong `xac-nhan-nhac.mjs` (cách `hv`).
  - **Nhắc bắt đầu học, học viên đã vào học (thầy chốt 13/12):** học viên đã gửi **clip** từ ngày bắt đầu học trở đi thì việc tự tính là xong, ghi "Học viên đã gửi clip ngày …, không cần nhắc". Chỉ nhắn tin, hoặc clip gửi trước ngày bắt đầu, thì vẫn ở Còn tồn. CSKH đã nhắc bằng câu mẫu thì vẫn ghi là đã nhắc. Web và Trợ lý cùng đọc kết quả ở `xac-nhan-nhac.json`, nên luật chỉ nằm một chỗ: `xet` trong `xac-nhan-nhac.mjs`.
- **Phiếu đánh giá cuối khoá:** máy viết một lần vào ngày trước hết hạn, cho mọi khoá trừ khoá đã gửi Nhắc 1 câu B (xem dưới). Phiếu là cố định, không có nút viết lại. CSKH chép ảnh phiếu rồi dán vào ô soạn.
- **Trả bài kém thì không có phiếu (14/12 thầy):** kém = hơn 30 ngày mới có một clip, hoặc hơn 9 ngày một clip mà im từ nửa khoá trở lên (trừ bảo lưu). Mức nằm ở `lib/tra-bai-kem.mjs`.
  - **Nhắc 1 (15/12):** người kém thì máy chọn sẵn câu B `/nhac1B…` (cờ `kem1`, tính từ hôm trước mốc nhắc). Khớp việc CSKH làm 516/537 khoá (96,1%, đo 19/12).
  - **Nhắc 2 và phiếu theo câu Nhắc 1 đã gửi thật (19/12 thầy duyệt "theo đề xuất":** "Đã có Nhắc 1 thì giữ quyết định của Nhắc 1. Chưa có Nhắc 1 thì gửi bảng đánh giá"**):** máy không tính lại lúc hết hạn. Đã gửi Nhắc 1 câu B thì không viết phiếu, Nhắc 2 chọn sẵn câu B `/nhac2B`, web ghi "Không có phiếu: trả bài quá thưa". Gửi câu A, câu C, hoặc chưa có Nhắc 1 thì có phiếu, Nhắc 2 gửi bảng đánh giá. Khớp việc CSKH làm **375/389** khoá hết hạn 01/08–14/12 (96,4%); tính lại lúc hết hạn như trước chỉ khớp 90%.
  - **Máy thấy Nhắc 1:** đọc Pancake, tìm câu A ("còn 1 tuần nữa … kết thúc khoá học") hoặc câu B ("không nhận dc clip"); trước 19/12 máy không thấy câu B. Ghi `n1` (ngày), `ed`, `n1b` (câu B) vào `phieu/ds.json`. Mã: `thayNhac1` trong `server/phieu-danh-gia.mjs`, `kemNhac2` trong `lib/tra-bai-kem.mjs`; cờ `kem` trong `phieu/ds.json` là kết quả, Trợ lý (`viec-cskh.mjs`) và web (`engine.py` `tra_bai_kem`) chỉ đọc cờ này.
- Quyền xem video Drive: thiết kế là máy cấp quyền ("gửi tài liệu" nghĩa là cấp quyền, không phải máy gửi tin). Hiện chưa nối Drive; web chỉ hiện trạng thái tính theo luật.
- **Gửi rồi mà máy chủ chưa ghi được (15/12):** Nhắc trả bài và Việc hôm nay chỉ đổi sang "Đã nhắc" / ✓ khi máy chủ đã trả lời. Máy chủ lỗi thì thẻ báo đỏ "Tin ĐÃ gửi, chỉ chưa ghi được. Đừng gửi lại." kèm nút **Ghi lại**, không có nút Điền; lượt Làm đứng lại ở người đó. Mã: `recordSentReminder` (`cskh/reminder-autofill.js`), `completeTask` (`cskh/daily-tasks.js`).
- **Pancake báo gửi lỗi sau khi khung đã sang người kế (15/12):** `cskh/send-failure.js` vẫn tính cho người vừa gửi trong 30 giây. Nếu người đó vừa được đánh dấu trong 120 giây thì máy bỏ dấu, và đầu tab hiện dòng đỏ "Tin cho X chưa tới học viên" với nút Mở và Đã xem.
- **Ngày trên màn hình (15/12):** ngày trong năm nay viết dd/mm, khác năm viết dd/mm/yyyy (`cskh/day-text.js`; máy chủ `fNg`, `fmtS`).
- **Kích hoạt khoá ngay trên thẻ học viên (17/12, Antigravity làm cùng thầy):** hồ sơ "Chưa kích hoạt" có nút Kích hoạt khoá (chọn ngày dd/mm/yyyy, 10 giây Hoàn tác, người vừa kích hoạt được hoàn tác trong 2 phút). Ghi thẳng vào web Hồ sơ và xoá các dấu nhắc kích hoạt / nhắc học của khoá đó. Việc hôm nay của CSKH tính từ `the-hoc-vien.json`, file này chỉ dựng lại khi nạp sheet buổi sáng. Để khỏi nhắc nhầm người vừa kích hoạt, kích hoạt trong khung ghi một dấu (`lib/dau-kich-hoat.mjs`, file `data-private/ho-so-hoc-vien/kich-hoat-trong-khung.json`: mã khoá, ngày bắt đầu, ngày kết thúc, mã người bấm). Có dấu thì Việc hôm nay coi khoá đó đã có ngày bắt đầu, giống web: bỏ ngay dòng "Nhắc kích hoạt". Hoàn tác thì xoá dấu, dòng hiện lại. Dấu cũ hơn lần dựng thẻ thì bỏ, theo thẻ. Kích hoạt hay huỷ ngay trên web Hồ sơ thì vẫn chờ lần nạp sau (17/12). Bài kiểm: `tests/viec-cskh.test.mjs`.
- **Qua hạn kích hoạt thì thôi nhắc (18/12, BÍ THƯ duyệt):** hôm nay đã qua hạn kích hoạt (web gọi "Hết hạn kích hoạt") thì bỏ dòng "Nhắc kích hoạt", kể cả dòng đang nằm ở Còn tồn. Đúng ngày hạn vẫn hiện. Không xét Quản lý đã mở lại hay chưa. Web (`engine.tasks_on`) cùng luật. Nút "Điền tin báo học viên" chỉ điền vào ô soạn, người tự gửi. Mã: `profile-bridge/course-activate.js`, `server/kich-hoat-tro-ly.mjs`, `backend/app/ho_so/kich_hoat_tro_ly.py`.
- **Cảnh báo trước khi rời hội thoại chưa đọc (18/12, thầy; tầng chung của TƯ):** lượt Làm, Lượt nhắc và Việc hôm nay mở người kế qua `goToConversation`, cửa này chờ người trả lời cảnh báo. Bấm "Quay lại" thì không mở, không có gì chờ điền; lượt đứng ở người kế, khối ĐANG LÀM chỉ còn nút "Mở lại", không tự đi tiếp. Bấm "Mở lại" thì cảnh báo hỏi lại. Gửi tin cho khách là đã xử lý (máy chủ tự thấy). Bỏ qua, Tạm dừng, Giãn, Gmail, Đánh dấu hoàn thành bấm tay KHÔNG tính là đã xử lý.
- **Khung CSKH bớt khó dùng (19/12, bảng vướng 14/12 nhóm C, BÍ THƯ giao, không đổi luật):** thẻ nhắc chỉ còn một nút "Không nhắc người này", bấm mới hiện Ngưng nhắc, Tạm ngưng, Giãn, Gửi không tới, Quay lại (khối Nhắc trả bài của GV giữ hàng nút cũ). Dãy câu và ‹ › nằm sau nút "Đổi câu" khi đang dùng câu máy chọn. HÔM NAY hiện 30 người một lần, có "Xem thêm". Máy mở người bằng ô tìm Pancake xong thì trả lại chữ NGƯỜI đã gõ; mã khoá Trợ lý gõ sót từ lần trước thì không điền lại (`shared/pancake-dom.js`). Giới hạn: đường cuối `?c_id=` tải lại trang nên chữ đã gõ vẫn mất. Bài kiểm: `extension-cskh-bang-vuong`.

- **Nhắc học bỏ tin Sales đã gửi (thầy 19/12):** ngày bắt đầu học, máy chỉ điền những tin trong bộ 4 tin tài liệu (`/gtl1`–`/gtl4`) mà Sales chưa gửi qua nút Tạo hồ sơ (nhật ký `data-private/tao-ho-so/gui-tin.jsonl`). Gửi đủ cả 4 ⇒ không điền, ghi "Sales đã gửi đủ bộ tài liệu lúc tạo hồ sơ, không cần gửi lại." kèm nút Đánh dấu hoàn thành. Lượt gửi dừng giữa chừng ⇒ tin cuối có thể thiếu mảnh nên vẫn điền lại. Sales gửi tay bằng phím tắt thì máy không biết, vẫn điền. Web: `tro_ly.tin_sales_da_gui` (`msg.salesSent`, cùng luật); trang Việc ghi các phím tắt còn phải gửi và các tin Sales đã gửi, không còn câu soạn tạm.
### 8.8 Thẻ bối cảnh và Cần lưu ý

- Thẻ được làm sẵn để người mở lên không phải chờ. Chưa có thẻ thì lần mở đầu mất 1–2 phút.
- Ban ngày: học viên vừa gửi clip thì máy làm thẻ ngay.
- Ban đêm (01:00–07:00), theo thứ tự: viết lại thẻ đã cập nhật dần trong ngày → **học viên CSKH tới hạn nhắc chưa có thẻ** (cần xem, hôm nay, tồn, dồn) → học viên vừa gửi clip chưa có thẻ → thẻ đời cũ.
- Chuyện lớn (tang, bệnh nặng) không có hạn, luôn hiện.

### 8.9 Giờ chạy

Bốn chương trình chạy bằng launchd của macOS, tự dậy khi sập. Xem trạng thái và khởi động lại bằng `copilot/scripts/tu-chay/tu-chay.sh xem | lai <tên>`. Không bật tay bằng `node` hay `python` nữa.

| Tên | Làm gì | Nhịp |
|---|---|---|
| `may-chu` | Máy chủ Trợ lý, cổng 8787 | Chạy suốt |
| `quet-nhac` | Máy quét nhắc trả bài, ghi `bo-dem.json` và `thang.json` | 2 phút một lượt. Mỗi 30 phút so giờ cập nhật của cả nhóm HỌC VIÊN để đọc lại người bị sót (14/12) |
| `quet-bao-luu` | Máy quét tin xin bảo lưu, ghi `de-xuat-bl.json` | 3 phút một lượt |
| `web` | Web bản gốc có dữ liệu thật, cổng 8765 | Chạy suốt |

Việc chạy theo giờ bên trong máy chủ:

| Việc | Giờ | Nhịp |
|---|---|---|
| Quét đêm làm thẻ | 01:00–07:00 | Một lượt mỗi đêm, tối đa 22 USD |
| Làm thẻ cho người vừa gửi clip | Cả ngày | 2 phút |
| Soạn trước câu riêng | 00:05–01:00 và 07:00–22:30 | 10 phút |
| Tự xác nhận việc nhắc | 07:00–22:30 | 30 phút |
| Soát thiếu mã khoá trong ghi chú | 07:00–22:30 | 30 phút |
| Tag Bảo lưu | 07:00–22:30 | 5 phút khi bật, 10 phút khi tắt |
| Viết phiếu đánh giá | 07:00–22:00 | 30 phút |
| Xem hồi âm thư | Cả ngày | 30 phút |
| Ghi danh sách nhắc cho web | Cả ngày | Khi bộ đệm đổi, ít nhất 10 phút |

- Đồng bộ sheet không nằm trong máy chủ: tiện ích trong Chrome của thầy tải sheet sau 7h và kiểm lại 30 phút một lần.
- 06/12, lý do Hồ sơ và Đăng ký ca đứng từ 29/11: tiện ích gửi Sales rồi chờ máy chủ đọc khoảng 1 phút; Chrome tắt tiện ích sau 30 giây im nên Hồ sơ và ca không được gửi. Ngoài ra, khi Hồ sơ hỏng thì việc gửi Sales làm máy chủ bận, nên máy chủ từ chối file ca. Tiện ích 0.5.23 giữ thức suốt lượt tải và không cho Sales kích dựng lại khi ca còn gửi sau. Máy chủ ghi nhật ký mỗi lần không nhận file.
- Từ 06/12 (tiện ích 0.5.23): sau mỗi lần thử tải, tiện ích báo máy chủ sheet nào hỏng và vì sao (chỉ lý do, không gửi dữ liệu). Máy chủ ghi nhật ký. Sheet nào tải hỏng, hoặc quá 26 giờ chưa đồng bộ, thì quản lý thấy một dòng đỏ ở đầu web Hồ sơ và đầu khung Trợ lý. Hẹn giờ 30 phút chỉ tạo khi chưa có; vừa tải lại tiện ích thì thử tải ngay.
- **Không khởi động lại `may-chu` trong 01:00–07:00.** Ngoài giờ đó thì đợi nhật ký im 60 giây. Việc khởi động lại do chat "Chuẩn bị công việc từ bộ nhớ nguồn" làm.
- Trần chi AI cả ngày đặt trong file cấu hình môi trường của máy chủ; quét đêm luôn chừa lại một phần cho ban ngày.
- Nhật ký: `copilot/data-private/tu-chay/<tên>.log`, chưa có xoay vòng.

### 8.10 File trong `copilot/data-private/` và ai ghi

Tất cả ở lại trên máy, không bao giờ lên git.

| File | Ai ghi | Ghi chú |
|---|---|---|
| `ho-so-hoc-vien/the-hoc-vien.json`, `noi-pancake.json` | Đường đồng bộ sheet (`demo/nap-ho-so-that.py` và hai tệp kèm) | Nguồn "ai đang học". Từ 04/12 thẻ có thêm tên, ngày sheet ghi đã nhắc 1/2, thứ tự đợt bảo lưu như sheet và cặp gộp, để máy chủ tính Việc hôm nay |
| `ho-so-hoc-vien/dong-bo.json`, `sheet-tai-ve/` | Máy chủ, khi tiện ích gửi sheet về | Giữ 7 bản sheet gần nhất |
| `ho-so-hoc-vien/gia-han.json` | `scripts/ho-so/gia-han-pancake.mjs`, máy chủ gọi sau mỗi lần đồng bộ | Đứng theo đồng bộ sheet |
| `ho-so-hoc-vien/pancake-hoi-thoai.json` | `scripts/ho-so/quet-pancake-ho-so.mjs`, **chạy tay** | Lần cuối 27/11 |
| `ho-so-hoc-vien/tien-do.json` | `scripts/ho-so/tien-do-bai.mjs`, **chạy tay** | Lần cuối 28/11 |
| `nhac-tra-bai/bo-dem.json` | Máy quét `quet-nhac` | Tin cuối, dấu hiệu, tag, ghi chú. Không chứa chữ của tin |
| `ho-so-hoc-vien/de-xuat-bl.json` | Máy quét `quet-bao-luu` | |
| `nhac-tra-bai/thang.json` | Máy quét `quet-nhac` (14/12) | Mốc `/new`, `/group`, câu số và bài cuối của người đã đọc trọn lịch sử một lần |
| `nhac-tra-bai/trang-thai.json` | Máy chủ, khi người bấm trong Trợ lý hoặc web | Đã nhắc, ngưng, tạm ngưng, Giãn (và "thuong" = bỏ giãn người có tag NTB), Gmail, đợt nghỉ, lịch sử |
| `nhac-tra-bai/theo-ngay.json` | Máy chủ | Bảng theo ngày, chỉ mã hội thoại |
| `nhac-tra-bai/nhap-rieng.json` | Máy chủ (`cau-rieng.mjs`) | Câu máy soạn trước |
| `ho-so-hoc-vien/nhac-tra-bai.json` | Máy chủ | Bản danh sách cho web đọc |
| `ho-so-hoc-vien/xac-nhan-nhac.json` | Máy chủ (`xac-nhan-nhac.mjs`) | Việc nào máy đã thấy tin |
| `ho-so-hoc-vien/nhac-tay.json` | Máy chủ, khi người đánh dấu tay hoặc gửi qua Trợ lý | Có lịch sử |
| `ho-so-hoc-vien/thieu-ma.json`, `thieu-ma-quet.json` | Máy chủ (`thieu-ma.mjs`) | |
| `ho-so-hoc-vien/tag-bao-luu.json`, `tag-bao-luu/mang.json` | Máy chủ (`tag-bao-luu.mjs`) | Ý định của máy và ảnh chụp ai đang mang tag |
| `ho-so-hoc-vien/phieu/`, `phieu-danh-gia/` | Máy chủ (`phieu-danh-gia.mjs`) | Phiếu đã viết thì không viết lại |
| `gui-thu/nhat-ky.jsonl` | Máy chủ (`gui-thu.mjs`) | Nhật ký thư đã gửi |
| `the-boi-canh/`, `lich-su-cu/`, `luu-y/` | Máy chủ | Thẻ bối cảnh, bản tóm lịch sử cũ, danh sách Cần lưu ý |
| `quet-dem.json`, `chi-tieu-ai.json` | Máy chủ | Kết quả quét đêm, tiền AI theo ngày |
| `tu-chay/*.log` | launchd | Nhật ký bốn chương trình |

Các thư mục `gui-thu/`, `quyen-video/`, `tro-ly/` có file khoá. Không in ra, không chép đi đâu.

### 8.11 Bài kiểm

- Chạy `npm test` (tức `node --test`) trong `copilot/`. Node 24 trên M3 không nhận `node --test tests/` nữa. Ngày 06/12: 110 bài, qua hết.
- Có bài cho: luật nhắc trả bài, tag Bảo lưu, quét đêm, Việc hôm nay do máy chủ tính, số đợt bảo lưu trong phần tự xác nhận, báo lỗi đồng bộ 3 sheet, và ba trang Pancake giả nạp `extension/content.js` thật (nhắc trả bài, nút Làm, Việc hôm nay).
- Chưa có bài cho: soạn trước câu riêng, phần nhận ra tin nhắc của tự xác nhận (mẫu, từ khoá, AI), web Hồ sơ.
- Bài CSKH thêm 13–17/12: `gui-thu` (khoá khi đang gửi, "chưa rõ"), `extension-cskh-gui-loi` (Gmail quá giờ, gửi lỗi sau khi sang người kế), `extension-cskh-live-check`, `kiem-tin-nhanh`, `tra-bai-kem`, `lich-su-cu`; khối Gửi yêu cầu cho GV của CSKH (thu gọn, danh sách đã gửi) nằm trong `extension-checklist` và `checklist`. Ngày 17/12 bộ CSKH: 145 đạt, 0 hỏng.
- Bài CSKH thêm 18/12: `extension-cskh-canh-bao-roi` (Quay lại ở cảnh báo rời hội thoại chưa đọc ⇒ lượt đứng, chỉ có "Mở lại", không tự đi tiếp; lần mở bị thay không dọn của lần mới).
- Ô gõ mới phải có bài phát phím thật (`extension-phim-that`), không gán thẳng `.value` (luật chung 16/12).
- Bài kiểm chạy bằng học viên giả trong thư mục tạm (`tests/ho-tro/hop-cat.mjs`): không đọc hay ghi dữ liệu thật, không gọi Pancake hay AI.

### 8.12 Lịch ca và bài trả về cho Checklist ca GV (Q12, 19/12)

- Thầy 19/12: "đâu cần nối bot nữa, bot sẽ khai tử, chúng ta tự xây dc framework phân công toàn diện rồi mà". Không nối bot giao lượt (`giao-luot.mjs`) với web.
- Web Đăng ký ca giữ hai đường cho Checklist ca GV trong Trợ lý (`checklist.mjs`, SGD giữ). Cả hai dùng khoá chung Trợ lý. Mã: `backend/app/dang_ky_ca/ca_truc.py`.
  - `GET /api/tro-ly/lich-tuan`: lịch ca từng ngày vận hành (tên tắt như sheet, giờ 0–2h sáng ghi 24–26). Lịch đã gồm đổi giờ, nghỉ sớm, tăng ca. Tuần chưa đủ 3 GV gửi lịch trên web thì đọc file sheet tải buổi sáng.
  - `POST /api/tro-ly/tra-ve`: báo bài đã trả về (GV hết ca, đổi giờ, nghỉ sớm) và ai nhận lại (bảng `ca_tra_ve`). Web hiện ở Độ phủ, tab Đổi giờ (cả đội) và trang GV (bài của mình). Web không có nút giao.
- Checklist (SGD, 19/12):
  - Đọc lịch qua `GET /api/tro-ly/ca-truc` như cũ, không đổi sang `lich-tuan`. Hai đường cùng đọc một lịch (`gio_lam`, tuần đã chốt đọc lịch chính thức), nên đã gồm đổi giờ và nghỉ sớm Quản lý duyệt. `lich-tuan` là dạng của bot (tên tắt, giờ 24–26), Checklist không cần.
  - Ca ngắn lại thì vòng sau (≤ 1 phút) việc đang giữ đi luật hết ca sẵn có: trả hàng chờ, chuyển hẳn sang GV hỗ trợ, câu hỏi chưa đáp thì Quản lý giữ.
  - Giữ đủ 30 phút (BÍ THƯ 19/12): hạn mỗi việc luôn là 30 phút từ lúc giao, kể cả khi lấn qua giờ hết ca. Hết ca đúng giờ (cả đổi giờ) mà việc còn trong hạn thì GV giữ tới hạn rồi mới trả; khung GV vẫn hiện "Đang giữ" kèm dòng "Hết ca…" để làm cho xong. Nghỉ sớm thì trả ngay. Đang hỏi ý thì Quản lý giữ ngay. Luật "dưới 30 phút cuối ca chỉ nhận tối đa 2 WU" giữ nguyên.
  - Vào ca trễ (BÍ THƯ chốt 19/12): ca bị cắt vì "Xin nghỉ sớm" thì KHÔNG kéo dài cuối ca theo phút trễ; đổi giờ thường vẫn kéo dài như cũ. Cách phân biệt: web không cho GV đổi giờ đã bắt đầu, nên ca bị cắt về một giờ đã qua lúc máy thấy = nghỉ sớm (Quản lý sửa giờ đang chạy cũng tính như vậy); cắt về giờ chưa tới = đổi giờ.
  - Mỗi lần trả như vậy, Checklist gọi `POST /api/tro-ly/tra-ve`: mã `cl|hội thoại|GV|mốc`; lý do "hết ca", "ca ngắn lại: nghỉ sớm" hoặc "ca ngắn lại: đổi giờ"; giờ có múi +07:00.
  - Có người nhận lại thì gửi lại cùng mã kèm `giaoLai`. Có người trả lời học viên trước khi giao lại thì `giaoLai` = tên nhân sự máy nhận ra từ tên Pancake (không nhận ra thì "không rõ", không đoán, không ghi "Quản lý"), `giaoLaiLuc` = lúc trả lời (BÍ THƯ 19/12). Mã giữ dưới 80 ký tự (hội thoại dài thì băm).
  - Web chưa có cửa hoặc tắt thì giữ hàng chờ, 5 phút thử lại, quá 2 ngày bỏ.
  - Một lần gửi không bao giờ có hai dòng cùng mã (Uỷ ban lượt 37: web trả 500 và cả hàng chờ kẹt). Trả về và giao lại trong cùng một vòng, hoặc nằm chờ chung khi web tắt, thì gộp một dòng mang `giaoLai` (`gopTraVe`).
  - Một dòng hỏng không kẹt cả hàng (BÍ THƯ sau lượt 37): web trả lỗi theo dòng (422, 500…) thì Checklist chia đôi lô tìm dòng hỏng; các dòng khác vẫn đi. Chỉ bỏ dòng hỏng (kèm nhật ký) khi cùng lượt có dòng khác qua được. Lượt nào không dòng nào qua (web hỏng mọi dòng, cơ sở dữ liệu tắt…) thì coi là lỗi cả cửa: giữ cả hàng, 5 phút thử lại; mỗi lượt gọi tối đa khoảng (số tầng chia + 3) lần, 200 dòng chừng 11 lần (Uỷ ban lượt 37 lần 2). Lỗi cả cửa khác (web tắt, 404, sai khoá) giữ nguyên cả hàng như cũ.
- Checklist, các luật BÍ THƯ giao 19–20/12 (khung phân công):
  - Học viên đang bảo lưu (sửa 20/12 theo lời thầy "có chia, nhưng phải nằm ở tầng ưu tiên kém hơn", BÍ THƯ duyệt): nhắn gì cũng giao, đứng **tầng bét** (`khung-phan-cong.mjs`, hàm `nhom`), kể cả khi AI thấy gấp. Ca do Sales, CSKH hay Quản lý ghim tay giữ tầng ghim. Học viên còn khoá khác đang chạy thì học như thường.
    - Gửi clip từ ngày bắt đầu bảo lưu: việc loại Bảo lưu, AI không xếp lại. Thẻ gợi đúng một hướng theo số ngày từ ngày bắt đầu bảo lưu tới ngày gửi clip (luật thầy 12/12): chưa đủ 7 ngày "Bảo lưu chưa đủ 7 ngày: hỏi khách có muốn huỷ bảo lưu không"; đủ 7 ngày "Bảo lưu đủ 7 ngày: đề nghị cắt ngắn, kết thúc hôm nay". Dòng có nút "Mở Bảo lưu": mở hội thoại và phần Bảo lưu của khung.
    - Câu hỏi, báo lỗi video (không clip): xếp loại như thường (dấu hỏi là Giải đáp; có AI thì AI đọc), ghi "Đang bảo lưu". Tin chữ thường mà AI tắt thì không giao.
    - Clip gửi **trước** ngày bắt đầu bảo lưu (thầy 20/12 "đúng"): Sửa bài, tầng thường, ghi "Bài gửi trước ngày bảo lưu". Sang ngày bảo lưu, việc không bị xoá hay đổi loại.
    - Hết bảo lưu mà việc còn treo: bỏ cờ bảo lưu, việc về tầng thường.
    - Ngày cuối bảo lưu (thầy "ngày cuối bảo lưu tính là còn nghỉ"): Checklist vẫn tính đang bảo lưu khi `bắt đầu ≤ hôm nay < ngày học lại` (`end_on` của web là ngày học lại). Thầy chốt "số 2" (20/12): giữ `end_on` là ngày học lại, chữ hiện ra ghi "từ 01/12 đến hết 07/12, học lại từ 08/12". Khung Bảo lưu của Trợ lý đã đổi phần GV đọc (danh sách đợt, dòng đọc lại, bước xác nhận, lời báo gửi bài, form sửa; `reservation-panel.js` hàm `formatPeriod`). Câu gửi khách (Trợ lý `reservation-form.js`, web `tinBL`) chờ thầy chốt câu, chưa đổi. Web, phiếu cuối khoá: danh sách ở sổ chung `sgd-diem4-cho-in-khoang-bao-luu-20-12.md`.
  - GV chỉ nhắn chờ (thầy 20/12: "khi đã xử lý xong, đúng quy trình. Đợi thầy chút là sai quy trình rồi"). Máy đọc chữ tin GV lúc xét tick (`tinMoi` trả thêm chữ và cờ đính kèm; chữ không lưu vào sổ). Mọi tin GV sau tin học viên đều ngắn (≤ 100 ký tự), không đính kèm, khớp mẫu chờ (`laNhanCho`: "đợi thầy chút", "để thầy xem", "tối thầy sửa", "thầy xem sau", "đã nhận bài"…) thì là nhắn chờ. Câu dài, câu có ý, ghi âm hay ảnh (chữ trống) đều tính là trả lời.
    - Hiện **chỉ đếm** (BÍ THƯ 20/12, 2 ngày): vẫn tick như cũ, sổ ghi một dòng (`so.json` ô `hen`: hội thoại, GV, giờ; không chữ tin; giữ 30 ngày cho Dũng audit). Máy đọc lại thưa (2 phút/lần, tối đa 5 hội thoại mỗi vòng, trong 1 ngày) để biết GV có quay lại trả lời thật không. Sau 2 ngày SGD trình BÍ THƯ số ca bị bắt và 10 mẫu để soát bắt oan.
    - Bật chặn: `che-do.json` `"chanHen": true`. Nhắn chờ không tick, việc treo ở GV đang giữ, quá hạn 30 phút thì chuyển người khác như luật cũ; dòng GV ghi "Tin vừa rồi chỉ là nhắn chờ, chưa tính xong".
    - Khung Quản lý có "N ca nhắn chờ rồi bỏ đó" (gập sẵn; ghi "(đang chỉ đếm)" khi chưa chặn): ca treo quá 30 phút chưa có trả lời thật (GV, giờ nhắn chờ, đã treo bao lâu, ai đang giữ); ca đã có người trả lời thật sau đó ghi ai và lúc nào, giữ trong ngày vận hành. Máy không tính WU.
  - Hoàn tiền, xin nghỉ hẳn, bỏ học: AI gắn nhãn "ql" (`checklist-ai.mjs`), việc không giao GV mà Quản lý giữ ngay (như câu hỏi chưa đáp), dòng ghi "Nhãn QL: …", người chuyển "Máy (AI)". Nghỉ một thời gian rồi học lại vẫn là Bảo lưu. Hoàn tiền không còn nằm trong nhãn Sales.
    - Lưới đỡ (BÍ THƯ 20/12, trước khi tắt bot): ca AI chưa đọc lượt tin hiện tại (AI tắt, chạm trần tiền, hay chưa tới lượt) thì trước khi giao máy đọc chữ tin học viên (`luoiDo`, mẫu `mauQL`). Có chữ hoàn tiền, trả lại học phí, nghỉ học, bỏ học, nghỉ hẳn, không học nữa, huỷ khoá, dừng khoá thì Quản lý giữ, dòng ghi `Tin có chữ "…": Quản lý giữ`, người chuyển "Máy". Có dấu thì khớp đúng dấu ("nghĩ học" không khớp), không dấu cũng khớp; "thôi", "dừng" phải có dấu. Ca chưa soát thì chưa giao; mỗi vòng soát tối đa 30 ca, 3 ca cùng lúc; đọc Pancake hỏng 2 lần liền thì cho qua, giao như cũ. Chỉ đẩy về phía an toàn: không bao giờ tự gỡ ca khỏi Quản lý. Ca Sales, CSKH, Quản lý gửi tay không qua lưới. Không ghi chữ tin vào sổ hay nhật ký.
  - Page lớn lấy hồ sơ làm chuẩn, cách giao không đổi. Khung Quản lý có "N ca lệch tag HỌC VIÊN và hồ sơ" (gập sẵn): ca đang chờ trả lời có tag mà không có khoá đang chạy (không giao), hoặc có khoá đang chạy mà chưa có tag (vẫn giao). Tag đọc ở `bo-dem.json` ô `tagHV` (bộ quét nhắc trả bài ghi); quá 2 ngày chưa quét lại thì không so. Học viên đang bảo lưu không tính lệch.
  - Người vừa mở hội thoại (BÍ THƯ 20/12, thay bot): GV mở hội thoại nào (bấm trong Checklist hay mở thẳng trên Pancake) tiện ích cũng báo `POST /api/checklist/mo` (`reportOpen` trong `checklist-store.js`, một lần mỗi lần đổi hội thoại; chỉ giao diện GV). Máy chủ ghi người mở vào `so.json` ô `moGan` (chỉ vai GV, giữ 10 phút). Ca chưa ai giữ mà GV đang trực mở trong 10 phút thì giao thẳng người mở GẦN NHẤT, kể cả khi người đó đã kín khẩu phần, nhưng chỉ được vượt trần 5 WU tối đa 1 việc (BÍ THƯ 20/12): đang giữ quá trần rồi thì không ưu tiên nữa, giao bình thường cho người khác. Dòng ghi "giao (vừa mở hội thoại)". Không giao khi người đó còn dưới 5 phút cuối ca, hay chính người đó vừa để ca này quá hạn. Ca đang có người giữ không đổi người.
  - Sổ vi phạm thô (BÍ THƯ 20/12, thay sổ vi phạm của bot): hết mỗi quãng ca (cuối ca đã cộng phút kéo dài), nhật ký ngày `checklist/nhat-ky-<ngày>.jsonl` có MỘT dòng `viec: "hết quãng ca"`: GV, giờ ca, giờ vào (trống nếu không vào), phút vào trễ thô, phút kéo dài cuối ca, có áp luật lượt đầu xong đúng hạn hay không, vào sớm, nghỉ sớm. Chỉ số phút, máy không tính WU (audit là việc của Dũng).
  - Bot của Dũng giao tới 31/12 (GV-BOT-1-1, thầy 24/12; BÍ THƯ chốt): Quản lý bấm "Tạm dừng giao" trên khung Quản lý của Checklist để hai bên không giao trùng. Đang tạm dừng thì Checklist không tự giao ca học viên: không giao thường, không giao cho người vừa mở, ca quá hạn hay hết ca trả về hàng chờ và không chuyển ai. Riêng ca Sales, CSKH, Quản lý gửi tay (phản hồi gấp, check trình độ) vẫn giao như thường, kể cả chen ngang khi GV đã kín; khi tạm dừng không bắt ca khác nhường chỗ. Ca gửi tay chưa giao được ghi lý do thật (ví dụ "Chưa có GV trong ca"), không ghi "tạm dừng". 01/01: Dũng tắt bot xong, Quản lý bấm "Giao lại" đầu ca sáng. Khẩu phần 150% chỉ áp cho bot; Checklist giữ 5 WU.
  - Ca mất quyền video Drive còn bài chờ: KHÔNG làm trong khung (thầy: đừng đầu tư thêm Drive). Học viên báo lỗi video đi đường việc thường tới 01/01.
- Checklist cần dạng khác thì SGD trao đổi với SXD WEB. Dạng dữ liệu: sổ chung BÍ THƯ `q12-noi-bot-lich-web.md` (đã ghi "Bỏ" phần gửi Dũng).

### 8.13 Quyền xem video và tài khoản xem video (19/12)

- Thầy 19/12, nguyên văn: "Còn việc lịch sử cấp đóng quyền xem video hiện tại tôi đã nói dự phóng về cách hoạt động bên platform rồi ông, chỉ còn thiếu ý 1 account hết hạn ko gia hạn, thì sẽ để ở trạng thái khoá mõm standby như vậy trong vòng 1 năm. Hết 1 năm tài khoản đó tự bị delete, muốn thì phải tạo acc mới"
- Luật (theo nền tảng video riêng, đã bỏ Drive):
  - Bảo lưu: khoá xem, không xoá. Hết bảo lưu thì tự mở.
  - Tạm dừng – nợ học phí: khoá xem như bảo lưu; Quản lý mở lại thì mở.
  - Hết hạn mà không gia hạn: khoá xem (standby) trong 1 năm.
  - Đủ 1 năm (cùng ngày năm sau, tính từ ngày khoá) thì tài khoản tự xoá. Muốn học lại phải tạo tài khoản mới.
  - Gia hạn trong vòng 1 năm thì mở lại tài khoản cũ. Gia hạn đã đăng ký mà chưa kích hoạt cũng tính là gia hạn (không xoá).
- Trang hồ sơ học viên, khối "Lịch sử quyền xem video" (`views.lich_su_video`, mốc lấy từ `World.video_events`): lịch theo hồ sơ, chưa phải nhật ký cấp, gỡ thật.
  - Thầy 19/12: "lịch sử quyền xem video nên để bảng riêng, để bên phải khung đi (bên trái đang là khung lịch sử khác đúng ko). Và nên giấu đi, bấm vào mới xổ ra lịch sử. vậy là chiếm diện tích đúng 1 hàng ngang nhỏ (1 item) thôi" ⇒ đầu cột phải, mặc định gập một hàng "Lịch sử quyền xem video · Đang có quyền / Đã khoá / Chưa có quyền ›"; bấm mới xổ. Màn hẹp: xuống cuối trang, vẫn gập.
  - Mỗi dòng: ngày · Bật/Tắt · lý do · ai (hoặc "Tự động"). Mới nhất trước, chỉ tới hôm nay. CSKH bấm "Giữ lại" / "Không cấp" (bảng `video_holds`) hiện thành dòng riêng kèm tên người bấm.
  - Dòng hết hạn ghi "khoá, giữ tài khoản tới dd/mm/yyyy".
  - Chưa gia hạn: thêm dòng dự kiến (chữ mờ, trên cùng) "Tự xoá tài khoản xem video (1 năm sau hết hạn, nếu không gia hạn)". Quá 1 năm thì dòng này thành mốc đã qua.
  - Nền tảng video sau này ghi nhật ký thật vào cùng khối.

### 8.14 Luật Đăng ký ca do Quản lý sửa (BÍ THƯ duyệt 20/12)

- Năm luật không còn viết cứng: số lần tự duyệt, tổng số lần xin đổi giờ mỗi tuần, số giờ tối đa mỗi lần, giờ hạn gửi lịch (Chủ Nhật), số người cần từng ca. Mặc định 3, 6, 8, 20:00, Sáng/Trưa/Khuya 2, Chiều/Tối 3.
- Quản lý (và Giám đốc) sửa ở Quy trình → Đăng ký ca → khối "Luật đang áp" → **Sửa**: xem trước, Xác nhận, áp ngay; không áp ngược cho yêu cầu đã gửi. Hoàn tác 10 giây, chỉ người vừa sửa. Mọi lần sửa và hoàn tác ghi nhật ký (`ca-luat`).
- Lưu ở bảng `ho_so_cai_dat` khoá `ca-luat`; dòng hỏng thì dùng mặc định. Mã: `backend/app/dang_ky_ca/luat_sua.py`, đường `GET /api/ca/luat`, `POST /api/ca/luat/xem-truoc|sua|hoan-tac`; giao diện `frontend/src/dang-ky-ca/pages/LuatDangAp.tsx`.
- Dấu "?" cạnh hạn gửi, Tuần này, Đổi giờ, Độ phủ hiện câu luật theo số đang áp. Câu Quy trình cũng theo số đang áp; tổng = 0 thì ghi "Hiện không xin đổi giờ trên web được".
- Hệ số (x1.5, mốc 30 giờ), xin nghỉ sớm, vào ca sớm (6 tiếng / 45 phút) chỉ hiện, chưa sửa trên web.
