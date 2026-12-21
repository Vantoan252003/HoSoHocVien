# BÀN GIAO BỐI CẢNH: TRỢ LÝ SỬA BÀI (AI TEACHING COPILOT)

> Viết ngày 20/11/2026 để bàn giao cho anh Quốc Dũng (đồng quản lý, Senior). Người viết: Claude, theo yêu cầu của Thầy Minh (founder).
> File này tóm lại: đây là dự án gì, đã làm gì từ 17/11 tới 20/11, đang làm dở gì, sẽ làm gì tiếp, các luật bắt buộc, và file nào nằm ở đâu.
> Mọi quyết định chính thức vẫn nằm trong `DECISION_LOG.md` (các mã DL-xxx). Nếu file này lệch với DECISION_LOG thì **DECISION_LOG đúng**.

---

## 0. Đọc gì trước

1. File này.
2. `DECISION_LOG.md`: các quyết định đã chốt và các mục đang chờ.
3. `copilot/HUONG_DAN_CHAY_THU.md`: cách bật máy chủ và nạp tiện ích Chrome.
4. Bộ tài liệu audit (ở thư mục gốc), nếu làm phần audit: `FRAMEWORK CHẤM ĐẠT.pdf`, `Audit_Cham_Dat_GPT_BAN_MOI.pdf` (Sổ tay GPT Audit Chấm Đạt v0.9), `ĐẶC TẢ KỸ THUẬT - QUY TRÌNH AUDIT QAQC CHO GPT.pdf`, `SOP_AUDIT_QAQC_CHUNG_V1_0…pdf`, `SO_TAY_AUDIT_DAILY_HUMAN_GUIDE…pdf`, `Quy_cach_phan_loai_case_V1_0…pdf`, `QUY_DINH_CHUP_REPORT_PANCAKE…pdf`, `CHÍNH SÁCH LƯƠNG GV SỬA BÀI 2026 (6).pdf`.
5. Các spec gốc (dài, đọc khi cần): `AI_COPILOT_PANCAKE_THAY_MINH_MASTER_SPEC_V1_0.md`, `BOI_CANH_TONG_THE_HE_THONG_SUA_BAI_ONLINE…md`, `THAY_MINH_PIANO_DOMAIN_ONTOLOGY…md`, `THAY_MINH_PIANO_VISION…md`, `IMPLEMENTATION_PLAN.md`, `đặc tả sheet đki ca.md`.

---

## 1. Bối cảnh vận hành

- **Team Sửa bài online** của Thầy Minh Piano: khoảng 8 GV (đa số Junior), đang thiếu Senior. Case khó thì Junior đưa lên GROUP REPORT CASE KHÓ, quản lý chỉ hướng, Junior thực hiện.
- Học viên nhắn và gửi clip qua **Pancake** (2 page: **Page lớn** = sửa bài, **Page nhỏ** = check trình độ). GV xem clip, chẩn đoán, rồi trả lời bằng nhiều bong bóng chat.
- **WU (đơn vị công việc)** tính theo 7 tác vụ của Quy cách phân loại case V1.0: Sửa bài 1,00 · Check trình độ 1,00 · Tâm sự 0,50 · Giải đáp/Xử lý vấn đề 0,30 · Bảo lưu 0,30 · Gửi tài liệu 0,25 · Râu ria 0,10.
- **Audit hiện tại (làm tay + GPT):** GV chụp report trên Pancake → gửi ZIP theo GV × ca × Batch lên Zalo → quản lý đưa vào một GPT đã huấn luyện → GPT xuất **sổ cái** (Snapshot 8 cột A–H: Ngày, Ca, HV, Tác vụ, WU, Lời GV, Đạt/Không đạt, Ghi chú). Sổ cái các ngày 3–15/11 nằm trong `sổ cái audit/`.
- **Chấm chất lượng Sửa bài** theo Framework T1–T8. Cổng cứng: **Junior = T2 (cảm xúc) + T3 (rõ bệnh, rõ thuốc)**; **Senior = T2 + T3 + T4 + T5 + T7**. Ba flow: A sửa rồi trả, B qua bài nhưng mang lỗi nhỏ sang bài mới, C qua bài sạch.
- **SOP chi tiết từng tác vụ và Nội quy CHƯA ban hành chính thức** (đang truyền miệng). Tool KHÔNG được mã hoá hay suy diễn các quy trình đó (DL-019).

---

## 2. Sản phẩm: Trợ lý Sửa Bài

**Mục tiêu (theo thứ tự ưu tiên):**
1. Bỏ được việc GV lướt ngược lịch sử chat: thẻ bối cảnh cho biết học viên đang tập gì, lần trước sửa gì, có chuyện gì cần lưu ý. Ý nào cũng trỏ về câu gốc.
2. Bớt thời gian viết câu chữ: GV vẫn xem clip và chẩn đoán; AI biến chẩn đoán thành bong bóng chat theo giọng Thầy Minh. GV duyệt rồi **tự bấm gửi**. Tool **không bao giờ tự gửi**.
3. Về sau: case khó, Tâm sự, Hybrid; rồi QA/QC hành vi.

**Tầm nhìn dài hạn của founder (20/11):**
- Claude/tool nắm được framework QAQC và REF để **QA/QC GV sau mỗi ca**.
- Viết lời sửa bài đúng persona và độ khéo của Thầy Minh, dựa trên **Chemistry** với học viên, lỗi và **thuốc** GV đã kê.

**Kiến trúc thực tế (khác bản kế hoạch DL-003: chưa dùng TypeScript hay Postgres):**
- **Máy chủ Node chạy trên máy** (`copilot/server/server.mjs`, cổng `127.0.0.1:8787`). Đọc Pancake **chỉ đọc**, gọi AI, lưu bộ nhớ đệm dạng file JSON trong `copilot/data-private/`.
- **Tiện ích Chrome MV3** (`copilot/extension/`): gắn khung **Trợ lý** mỏng dưới ô Ghi chú ở cột phải Pancake (chỗ khối "Đơn hàng").
- **AI:** gọi qua SDK `openai`. Key mua qua **bên trung gian** (DL-017), cấu hình bằng `AI_BASE_URL`. Hiện **mọi việc dùng `gpt-6.1-sol`** (DL-034 tạm). Lưu ý: bên trung gian từng tráo `gpt-6-luna` thành `gpt-5.6-sol` đắt hơn; trường "model thật đã chạy" có lúc trả về null nên không phải lúc nào cũng xác minh được model.
- **Chặn chi:** `AI_GIOI_HAN_NGAY_USD` (mặc định 2 USD/ngày) và `AI_GIOI_HAN_HOI_THOAI_NGAY_USD` (1 USD/học viên/ngày). Sổ chi ở `data-private/chi-tieu-ai.json`.
- **Khoá** nằm trong `bi-mat.local.env` (KHÔNG có trong gói; Thầy Minh gửi riêng). Tên biến xem `copilot/bi-mat.example.env`: `PANCAKE_PAGE_LON_ID/TOKEN`, `PANCAKE_PAGE_NHO_ID/TOKEN`, `OPENAI_API_KEY`, `AI_NHA_CUNG_CAP`, `AI_BASE_URL`, `AI_API_KIEU`, `AI_MODEL_*`, `AI_EFFORT_*`, `AI_GIOI_HAN_NGAY_USD`.

**Trên khung Trợ lý hiện có:**
- **Gọi là** (xưng hô, do code đếm), **Đang tập** (bài + Grade · Chương · Bài học · Trang, tra từ danh mục giáo trình), **Lần trước** (3 buổi sửa gần nhất).
- **CẦN LƯU Ý**: gộp sự cố dịch vụ, chuyện đời sống (bệnh, tang, tai nạn…), bảo lưu, cột mốc/tin vui lớn. Mặc định ghim 1 mục quan trọng nhất, còn lại "Xem thêm". 4 nhãn [Dịch vụ] [Sức khoẻ] [Đời sống] [Cột mốc].
- **Sự cố đã từng có**: không giới hạn thời gian, nặng trước.
- **Hỏi nhanh**: hỏi về lịch sử học viên; câu trả lời phải ghi phạm vi THẬT đã đọc.
- **Phiên này / Cần làm**: phân loại tin mới thành danh sách việc theo 7 nhóm (DL-021).
- **Form Sửa bài** → **Viết câu trả lời** (bản A: `promptViet`) → **Chèn** vào ô chat → GV tự gửi. 5 ô hẹn = 5 ngày tới.
- **Chế độ hiệu chuẩn Chemistry**: quản lý gán màu tay (mù) để làm đáp án chuẩn. Màu Chemistry **chưa bật cho GV**.

---

## 3. Đã làm (17/11 → 20/11/2026)

**17/11: khởi động**
- Đọc toàn bộ spec và PDF nguồn, lập `IMPLEMENTATION_PLAN.md`, `DECISION_LOG.md`, `docs/registry/`.
- Spike khả thi Pancake (`docs/m0/`): không có SDK nhúng ⇒ làm tiện ích Chrome; API không có endpoint nháp ⇒ chèn chữ vào ô soạn.
- Cài Node v26 (tại `~/.local/node`, không nằm trong PATH; trên máy Thầy Minh lệnh chạy phải thêm `export PATH="$HOME/.local/node/bin:$PATH"`).
- Demo giao diện được duyệt (`demo/tro-ly-sua-bai-demo.html`, DL-014). Đổi AI sang OpenAI GPT (DL-016), rồi qua bên trung gian (DL-017), nâng lên `gpt-6.1-sol` (DL-018).
- Đếm metadata tin của tài khoản Thầy Minh (`scripts/dem-founder.mjs`, kết quả `data-private/dem-founder/`): trong 1.600 hội thoại Page lớn, Thầy Minh chỉ có 9 lần trả lời sau clip học viên ⇒ Pancake gần như không có mẫu giọng Thầy Minh.

**18/11: phân loại việc và đối chiếu sổ cái**
- Phân loại theo 7 nhóm, tách luồng Giải đáp / Xử lý vấn đề, code áp các luật đã khoá trong Quy cách (DL-020, DL-021).
- **Đối chiếu hồi cứu giai đoạn A** (không dùng AI): sổ cái một ngày ↔ tin nhắn thật trên Pancake (`scripts/doi-chieu-so-cai.mjs`, `bao-cao-doi-chieu.mjs`). Kết quả ngày 03/11 và 14/11 ở `data-private/doi-chieu/`. Kèm theo: bảng ghép 8 GV ↔ tài khoản Pancake (DL-023), quy ước ca sau 0 giờ (DL-024), vai trò các tài khoản ngoài GV (DL-025), cờ "ngoài giờ đăng ký" (DL-026).
- Phát hiện **điểm mù Meta** (DL-027, BẢO LƯU): GV trả lời từ Messenger thì tin vẫn lên Pancake nhưng mất tên người gửi.
- Đọc lịch đăng ký ca từ file gốc (`scripts/doc-lich-ca.py`), đọc sổ cái (`scripts/doc-so-cai.py`).

**19/11: thẻ bối cảnh đầy đủ hơn, giảm chi phí, Chemistry**
- P1 vị trí bài trong giáo trình: code tra từ `copilot/data/giao-trinh/nlcb-7.json` (từ SÁCH BÀI TẬP NLCB tái bản lần 7), AI không được tự điền (DL-028).
- **Bài học Casey Khuc** (hội thoại thử): vụ phàn nàn lớn ngày 04/08 nằm ở tin thứ 311–390, tool chỉ đọc 240 tin nên báo "không thấy" ⇒ sửa để xem **toàn bộ lịch sử**; phần cũ được tóm một lần và lưu ở `data-private/lich-su-cu/` (DL-029). Luật: không bao giờ được trông như "sạch" khi chưa đọc hết.
- Khối CẦN LƯU Ý bản 2, rồi bản 3 (DL-030, DL-031).
- Giảm chi phí: thẻ từ khoảng 0,025–0,035 xuống khoảng 0,01 USD/lần (DL-033).
- **Framework Chemistry** 🟢🟡🔴 (DL-032): nháp v0.1 → v0.5 trong `docs/copilot/`. **Blind test đợt 1**: code theo v0.4 khớp founder 22/36 = 61%. Lỗi chính: vàng bị đoán thành xanh.

**20/11: REF sửa bài, chấm mù, đo năng lực chấm**
- **Ca một học viên**: chuyện tang (mất người thân) không có hạn, luôn hiện thu gọn; khi đọc lại bị hỏng thì không được giấu bản cũ.
- **A/B Reference Chemistry**: bản A (AI + luật v0.5) khớp 23/36, bản B (thêm 15 Reference) khớp 21/36 ⇒ bỏ Reference, blind đợt 2 dùng bản A (`docs/copilot/BAO_CAO_AB_REFERENCE_CHEMISTRY_20-11-2026.md`).
- **REF SỬA BÀI (200 ảnh)**: 40 ca Thầy Minh + 160 ca thầy Dũng. Đọc chữ bằng OCR ngay trên máy (`scripts/ref-sua-bai/ocr-anh.js`, chạy JXA), lập phiếu ca (`lap-phieu-ca.mjs`), soát dấu 221 dòng của Thầy Minh. Kết quả ở `data-private/ref-sua-bai/`.
- Chưng cất **sổ tay sửa bài** (`server/so-tay-sua-bai.txt`) + chọn ca mẫu (`server/ref-sua-bai.mjs`). Chỉ chạy khi `REF_SUA_BAI=1`, **đang TẮT** với GV.
- **Chấm mù vòng 1** (12 ca giữ kín, `data-private/ref-sua-bai/thu-nghiem-ab/`): founder kết luận **tất cả bản nháp đều không đạt chuẩn**.
- Founder sửa hướng: **ca của thầy Dũng VẪN là ref giọng văn tốt**. Dùng cả hai giọng: Dũng = nền (ấm, cảm thông, giải thích kỹ thuật), Minh = gia vị (câu mở bám học viên, đùa về bài, giải thích vì sao, IN HOA từ khoá). Không chép câu mở rập "Hi em, thầy nghe qua bài…".
- **Bản C** (founder duyệt "Duyệt cả hai"):
  - Ranh giới AI/GV: `docs/copilot/RANH_GIOI_AI_GV_SUA_BAI.md`. Chẩn đoán và thuốc CHỈ lấy từ ghi chú GV; AI lo câu mở, nối lần trước, thứ tự ưu tiên, giải thích vì sao, giọng.
  - Sổ giọng: `server/giong-sua-bai.txt`. Câu lệnh: `promptVietC` trong `server/prompts.mjs`. **Chưa nối vào máy chủ**; GV vẫn dùng bản A.
- **Chấm mù vòng 2**: 12 ca REF mới (6 Minh, 6 Dũng), mỗi ca 3 bản trộn X/Y/Z (bản C, bản C trên `gpt-6-astra`, lời thầy thật). Phiếu: `data-private/ref-sua-bai/vong-2/CHAM_MU_VONG_2.md`; đáp án đã khoá mã. Script: `scripts/ref-sua-bai/vong-2.mjs` (các lệnh: `chon-ref`, `chuan-chu`, `ghi-chu`, `viet`, `phieu`, `mo`).
- **Đo năng lực chấm audit lần 1**: tách sổ cái thành đề/đáp án có khoá, Claude chấm mù 40 phiên Sửa bài theo Sổ tay v0.9 ⇒ khớp 32/40. Nhưng sổ cái chỉ có 1/40 ca không đạt, và Claude bỏ sót đúng ca đó. Báo cáo: `data-private/audit-gv/BAO_CAO_DO_CHAM.md`. Founder kết luận cách đo này **không ổn** vì phần trích lời GV trong sổ cái chưa ổn định ⇒ chuyển sang chấm thẳng từ **ảnh report gốc**.

---

## 4. Đang làm dở (tới 20/11)

| Việc | Trạng thái | Bước tiếp |
|---|---|---|
| Chấm mù vòng 2 (bản nháp sửa bài) | Chờ founder chấm phiếu (`ngay` / `nhẹ` / `không` + G/S/C) | Chạy `node scripts/ref-sua-bai/vong-2.mjs mo` để mở khoá, lập bảng theo bản (C / C2 / thật) × thầy (Minh / Dũng) × G/S/C. Xem founder có chấm lời thật là đạt không, để biết vạch "đạt" thực tế nằm ở đâu |
| Đo năng lực chấm từ ảnh report | Chờ founder bỏ ZIP report của 1 ngày từ 6–12/11 vào `copilot/data-private/audit-gv/anh/` | Claude chấm đủ quy trình (RC-01/02/03 → tác vụ → T2/T3) theo 8 cột, khoá mã, rồi mới mở sổ cái ngày đó để so. Cần founder xác nhận cấp bậc từng GV (đang giả định cả 8 là Junior) |
| Chemistry blind đợt 2 (bản A) | Chưa chạy | Dùng ca nghi đỏ đang giữ kín. Nghiệm thu theo 8 điều kiện ở mục 11.8 bản v0.5 |
| Thay đổi chưa commit | Code đang chạy là bản mới nhất, nhưng git chưa ghi lại | Các file đã sửa: `extension/content.js`, `lib/ai.mjs`, `server/hieu-chuan.mjs`, `server/lich-su-cu.mjs`, `server/pancake.mjs`, `server/prompts.mjs`, `server/server.mjs`. Các file mới: `scripts/blind-test.mjs`, `chemistry-ab.mjs`, `chemistry-luat-v05.txt`, `goi-y-nghi-do.mjs`, `scripts/ref-sua-bai/`, `server/giong-sua-bai.txt`, `server/ref-sua-bai.mjs`, `server/so-tay-sua-bai.txt`. Chỉ commit khi founder bảo |

**Phát hiện quan trọng cho phần audit (20/11):**
- Trong 6 ngày sổ cái đọc được (3, 4, 5, 13, 14, 15/11): Sửa bài **đạt 1.088/1.105 phiên (98,5%)**. Chỉ khoảng 8 phiên không đạt vì chất lượng, 9 phiên không đạt vì chứng cứ (RC). Con GPT hiện làm tốt phần chứng cứ và WU, nhưng gần như không đánh trượt ai vì chất lượng.
- Mức "đạt" của framework thấp hơn nhiều so với mức "gửi ngay" founder đòi ở bản nháp AI. Thứ tool cần học là con mắt của founder, không chỉ framework.
- Script `doc-so-cai.py` chỉ đọc được sổ cái ngày 3, 4, 5, 13, 14, 15/11. Các ngày 6–12/11 có cấu trúc khác.
- Muốn đo việc bắt bài hỏng, cần những ca mà **founder** đã chấm không đạt (kèm lý do), không phải chỉ sổ cái.

---

## 5. Sẽ làm (đã bàn, chưa làm)

**Chức năng audit ca sửa bài qua tool** (mục tiêu giao cho anh Dũng): chưa có trong tool. Hướng gợi ý:
1. **Đầu vào**: ảnh report gốc (ZIP theo GV × ca × Batch), không phải đoạn trích trong sổ cái. Về sau có thể đọc thẳng Pancake (chỉ đọc) thay cho ảnh chụp, nhưng phải xử lý điểm mù Meta (DL-027).
2. **Quy trình** đúng Đặc tả GPT Audit: nhận report → kiểm kê → RC-01/02/03 → nhận diện tác vụ → soi SOP → soi Framework → kết luận/WU → Snapshot 8 cột → đối soát.
3. **Đo trước khi dùng**: chấm mù, khoá mã, so với kết luận của founder. Báo cả tỷ lệ khớp lẫn khả năng bắt ca không đạt.
4. **Màn hình "phiên vô thừa nhận"** cho điểm mù Meta (DL-027, BẢO LƯU) thuộc công cụ audit, không đặt trong khung Trợ lý.

**Backlog khác:**
- Bước 3 khai thác Pancake theo 3 tầng để thêm ref (chỉ khi vòng 2 qua; đang vướng DL-027 vì không biết ai là tác giả).
- Ref "không đạt" từ founder (bản Trainee/GV bị chấm trượt + lời chê + bản sửa nếu có), khoảng 20–40 ca: dùng để rút quy tắc và làm thước cho QA/QC. Không đưa nguyên văn bài hỏng cho AI bắt chước.
- P2 Gallery Picker + Gallery History (chỉ được nói "tìm thấy link trong hội thoại", không bao giờ nói "chưa từng gửi").
- Framework Chemistry v0.5; bảng phân model theo việc (DL-034); nơi đặt máy chủ/CSDL (DL-005); chính sách gửi dữ liệu học viên cho AI (DL-006).
- **BẢO LƯU, không làm, không được quên:** DL-022 (giao diện bước 2: nút việc + khối soạn theo từng việc); DL-027 (điểm mù Meta). Sheet Navigator: tạm dừng. Request Gallery / Upvote / R&D Gallery: backlog, chờ có backend chung.

---

## 6. Luật bắt buộc

1. **Pancake chỉ đọc.** Không gửi tin, không đổi tag, không đổi trạng thái đã đọc/chưa đọc, không ghi Ghi chú. Token page **có quyền gửi**, nên tuyệt đối cẩn thận.
2. **Test trên giao diện Pancake chỉ với hội thoại Casey Khuc.** Lời founder: bấm đại vào người khác mà không đánh dấu chưa đọc thì tin sẽ trôi, thất lạc, ảnh hưởng nghiêm trọng. Gọi API chỉ đọc thì được.
3. **Không tự gửi tin.** Tool chỉ chèn chữ vào ô soạn, GV tự bấm gửi.
4. **Không in, dán hay chụp khoá/token** vào chat, log, ảnh chụp, Drive hay git.
5. **`data-private/` không bao giờ commit, không đưa lên mạng.** Git chỉ ở máy, không push.
6. **Chưa được founder duyệt thì không sửa code.** Không tự xây cơ sở dữ liệu ref, giao diện mới hay pipeline phức tạp.
7. **Không lấy SOP hay Nội quy từ Drive.** Không mã hoá quy trình chưa ban hành (DL-019).
8. **Màu Chemistry: tạm thời KHÔNG ai được đổi.** Chưa bật cho GV khi chưa nghiệm thu. Chemistry không được làm đổi chẩn đoán kỹ thuật hay quyền lợi học viên.
9. **Không bao giờ trông như "sạch" khi chưa đọc hết lịch sử.** Phải ghi rõ phạm vi đã đọc. Sự cố dịch vụ không có hạn; phàn nàn mức cao vẫn đáng lưu tâm dù đã xử lý xong. Chuyện tang: luôn hiện, không gắn "đã xử lý".
10. **Dữ liệu do code tra (giáo trình, Gallery, xưng hô) thì AI không được tự điền.** Không chắc thì hiện "chưa xác định" hoặc cho GV chọn.
11. **Câu chỉ founder được nói** (bảo lưu đặc biệt, ưu đãi, tặng, video riêng, bỏ bài, sách mới, xin lỗi vì quá tải) không được đưa vào nháp cho GV (DL-011).
12. **Ảnh REF chưa xoá tên học viên**: đọc chữ ngay trên máy, xoá tên trước khi đưa chữ cho AI bên ngoài. Bỏ các ca còn cảnh báo tên.
13. **Giải thích cho founder** ngắn gọn, tiếng Việt đời thường, ít thuật ngữ, ít câu hỏi mỗi lần.

**Giữ sạch các bài chấm mù:**
- Founder **không được mở** `data-private/chemistry-nhan/blind/du-tru-dot-2/` (ca dự trữ cho blind đợt 2).
- Không đưa founder xem trước các ca nghi đỏ đang giữ kín.
- 12 ca trong `data-private/ref-sua-bai/thu-nghiem-ab/GIU_KIN.json` và 12 ca vòng 2: không dùng để chưng cất sổ tay hay làm ca mẫu.
- Không dùng các câu "gold" của ca giữ kín trong câu lệnh (ví dụ "10 điểm siêng năng", "tốc độ thần sầu", "ở Hàn").
- Mã hội thoại dùng cho Chemistry bị loại khỏi bộ test REF/Pancake.
- Đáp án vòng 2 (`vong-2/DAP_AN_KHOA.json`) và đáp án đo chấm (`audit-gv/khoa/`) đã khoá mã: **không mở, không cho founder xem** trước khi founder chấm xong.
- Sổ cái ngày 6–12/11: chưa ai mở, để dành cho lần đo chấm từ ảnh report.

---

## 7. Bản đồ file

**Thư mục gốc**
- `DECISION_LOG.md`, `IMPLEMENTATION_PLAN.md`, các spec `*.md`, các PDF chính sách/audit.
- `sổ cái audit/`: sổ cái theo ngày (3–15/11).
- `REF SỬA BÀI/`: 200 ảnh ref + `MANIFEST_200.json`, `NOT_SELECTED.json`, `00_DOC_TRUOC_KHI_NAP_AI.txt`. Thư mục 01–02 là Thầy Minh, 03–04 là thầy Dũng.
- `HỒ SƠ HỌC VIÊN PIANO ONLINE 2026.xlsx`, `Đăng ký ca - Team GV sửa bài…xlsx`, `GALLERY 2026…xlsx`, `GALLERY 2024.xlsx`.
- `SÁCH BÀI TẬP NLCB (Tái bản lần 7).pdf` (bản team đang dạy) và `Giáo trình NLCB/` (bản lần 8 chỉ để tham khảo, cùng file lẻ sheet nhạc cho Sheet Navigator đang tạm dừng). Nằm trong gói zip thứ 2.
- `docs/`: `copilot/` (framework Chemistry v0.1–v0.5, các báo cáo blind/A-B, ranh giới AI/GV, dự thảo bước 2, spec khung), `m0/` (spike Pancake), `registry/`, `review/`, `ui-reference/`.
- `demo/`: demo HTML đã duyệt.
- `ban-giao/`: bản mã nguồn cũ 17/11 (chỉ để đối chiếu).

**`copilot/` (mã nguồn)**
- `server/server.mjs`: máy chủ, các đường API cho tiện ích.
- `server/pancake.mjs`: đọc Pancake (chỉ đọc), tách phiên.
- `server/prompts.mjs`: mọi câu lệnh AI (thẻ, Hỏi, phân loại, `promptViet` bản A, `promptVietC` bản C, `kiemTra`, `tachPhien`).
- `server/lich-su-cu.mjs`: tóm phần chat cũ, sự cố, CẦN LƯU Ý.
- `server/giao-trinh.mjs` + `data/giao-trinh/nlcb-7.json`: tra vị trí bài.
- `server/hieu-chuan.mjs`: chế độ hiệu chuẩn Chemistry.
- `server/ref-sua-bai.mjs`, `so-tay-sua-bai.txt`, `giong-sua-bai.txt`: REF sửa bài và sổ giọng.
- `lib/ai.mjs`: gọi AI, bảng giá, chặn chi.
- `extension/`: `manifest.json`, `content.js` (toàn bộ khung Trợ lý), `background.js`.
- `scripts/`: kiểm tra token/AI, danh sách model, đối chiếu sổ cái, đọc sổ cái/lịch ca, blind test và A/B Chemistry, REF sửa bài (`ref-sua-bai/`), đếm founder…
- `tests/`: `npm test` (không gọi AI, không gọi Pancake).

**`copilot/data-private/` (dữ liệu thật, KHÔNG commit)**
- `the-boi-canh/`, `lich-su-cu/`, `luu-y/`, `vi-tri-chon/`: bộ nhớ đệm theo hội thoại (tên file = mã page_mã hội thoại).
- `chemistry-nhan/`: nhãn Chemistry, `blind/` (có `du-tru-dot-2` founder không được mở), `thu-nghiem-ab/`, NGHI_DO…
- `ref-sua-bai/`: OCR, phiếu ca `ca/`, `soat-chu.json`, chấm mù vòng 1 (`thu-nghiem-ab/`), vòng 2 (`vong-2/`).
- `doi-chieu/`: đối chiếu sổ cái ↔ Pancake ngày 03/11 và 14/11, bảng ghép GV, vai trò tài khoản, lịch ca.
- `audit-gv/`: đo năng lực chấm (`DE_CHAM.json`, `khoa/`, `tam/` = sổ cái đã chuyển JSON, `anh/` = chỗ bỏ ảnh report).
- `dem-founder/`: đếm metadata tin của Thầy Minh.
- `cau-hinh.json`, `chi-tieu-ai.json`, `thu-khung/` (trang thử khung với dữ liệu giả), `video-test.txt`.

---

## 8. Chạy trên máy mới

1. Cài Node.js (bản LTS). Trong `copilot/` chạy `npm install` (gói không kèm `node_modules`).
2. Đặt file `bi-mat.local.env` (Thầy Minh gửi riêng) vào **thư mục gốc dự án** và/hoặc `copilot/` (xem đường dẫn máy chủ đọc trong `server/server.mjs` / `lib/ai.mjs`). Chạy `npm run kiem-tra-token` và `npm run kiem-tra-ai`.
3. `npm test`, rồi `npm run chay`. Thấy dòng "Trợ lý đang chạy tại http://127.0.0.1:8787" là được.
4. Chrome → `chrome://extensions` → bật chế độ nhà phát triển → **Tải tiện ích đã giải nén** → chọn `copilot/extension`.
5. Đường dẫn trong `HUONG_DAN_CHAY_THU.md` là của máy Thầy Minh (`$HOME/Documents/VIBECODE TEAM SB`); máy khác thì đổi cho đúng.
6. Mọi chi phí AI tính vào tài khoản của chủ key.
