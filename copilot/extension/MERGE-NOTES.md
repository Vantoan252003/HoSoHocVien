# Gộp tiện ích 0.5.25 (bản đang chạy) vào `main` → 0.6.0

Ghi chép cho IT review. Người làm: phiên Claude "gộp tiện ích", 12/12/2026.

## 0. Nguồn và mốc

| Mốc | Ở đâu | Ghi chú |
|---|---|---|
| Bản đang chạy **0.5.25** | `/Users/user/Documents/VIBECODE TEAM SB/copilot/extension/` | Chụp lúc **12/12/2026 20:54 (+07)**. `content.js` sửa lần cuối 20:34, `manifest.json` 20:37, `nhan-ho-so.js` 11/12 11:42, `background.js` 06/12 20:28. Kho VIBECODE HEAD = `96eae2c` (01/12, bản 0.5.12); phần 0.5.12 → 0.5.25 chỉ nằm ở cây làm việc, chưa commit. |
| Bản chung cuối cùng | VIBECODE `9790277` (20/11, "Bản A gửi Dũng") | `content.js` 570 dòng. Dũng tách nhánh từ đây. |
| Bản Dũng **0.3.32** | kho này `a58cd18` → tách module ở `3207e43` | Bản trên `main` trước đợt gộp. |
| Bản 0.5.12 trong kho này | `3d0243b` (01/12) | Đã bị `a58cd18` xoá (`nhan-ho-so.js`, phần CSKH/Sales trong `content.js`). |

Cách dò: so `9790277` ↔ `a58cd18` (phần Dũng thêm) và `9790277` ↔ 0.5.25 (phần thầy Minh thêm), rồi đọc trọn 0.5.25.

## 1. Bảng kiểm kê

### (a) Chỉ bản 0.5.25 có → viết lại thành module mới

| Tính năng | Route / khoá storage dùng (giữ nguyên tên) | Nơi đặt trong cấu trúc mới |
|---|---|---|
| Đăng nhập mã 6 số, nhớ phiên, thoát; danh sách mã thử | `/api/dang-nhap`, `/api/toi`, `/api/ma-thu`; storage `phien` | `content/auth/session.js`, `content/auth/login-view.js` |
| Chế độ khung theo vai (GV / Sales / CSKH), quản lý "Xem như" | storage `xemNhu` | `content/auth/session.js` (đổi "Xem như"), `content/shared/app-state.js` (`getPanelMode`) |
| Số bản trên chữ "Trợ lý" (rê chuột), thanh đầu khung dùng chung | — | `content/panel-header.js` |
| Thẻ HỒ SƠ HỌC VIÊN: khoá chính, bảo lưu từng đợt, các khoá đã đăng ký, chép mã / Gmail / ghi chú, điền mã vào ô ghi chú, mở hồ sơ trên web Hồ sơ | `/api/hoi-thoai/:id/the-hv`; storage `the:<mã>`, `thc:<conv>`, `cho-ma`; tin `mo-hv` | `content/profile-bridge/student-card.js` (vẽ + gắn nút), `content/profile-bridge/student-status.js` (hàm thuần: trạng thái khoá, dòng ghi chú Pancake, chọn khoá chính) |
| Quản lý bấm "Cập nhật từ sheet" + dòng đỏ cảnh báo đồng bộ sheet | `/api/ho-so/dong-bo` (GET); tin `dong-bo-ho-so` | `content/profile-bridge/sheet-sync.js` |
| Nút "Bảo lưu bên Hồ sơ học viên →" / "Điền hồ sơ mới / gia hạn →" ở tab Bối cảnh | `/api/hoi-thoai/:id/ho-so`; tin `mo-ho-so` | `content/profile-bridge/open-profile.js` |
| Khối CẦN LƯU Ý cho Sales/CSKH (chỉ khi hội thoại có mã khoá) | `/api/hoi-thoai/:id/the` | `content/context/staff-attention.js` |
| Khung **Sales**: Gửi tài liệu / Gia hạn, nút Chốt (Hồ sơ tự lưu ngầm, ghi chú máy tự ghi lên Pancake từ 13/12 — lỗi thì điền sẵn —, tin tự điền sẵn lần lượt), video, hạn kích hoạt | `/api/hoi-thoai/:id/ho-so`; storage `gc:<conv>`, `hsl:<conv>`; tin `mo-ho-so` (`ngam`) | `content/sales/panel.js` (vẽ + nút), `content/sales/handover-flow.js` (trạng thái, theo dõi gửi), `content/sales/templates.js` (hàm thuần: mẫu tin GTL/TXN, ngày gói, hạn kích hoạt) |
| Khung **CSKH**: 3 ngăn Việc hôm nay / Nhắc trả bài / Học viên | — | `content/cskh/panel.js` |
| Nhắc trả bài: danh sách (Cần xem / Hôm nay / Tồn / Dồn / Giãn / Đã nhắc / Đang nghỉ), thẻ từng người, chọn dãy + câu, điền phím tắt, câu riêng + Máy soạn, ca cần xem (đọc câu gốc, tô sáng) | `/api/nhac-tra-bai`, `/api/nhac-tra-bai/xem`, `/danh-dau`, `/luat`, `/phien`; đọc phím tắt Pancake `GET /api/v1/pages/:id/settings` (chỉ đọc) | `content/cskh/reminder-store.js`, `content/cskh/reminder-rules.js` (thuần), `content/cskh/reminder-list.js`, `content/cskh/reminder-card.js` |
| Khoá nhắc: Ngưng / Tạm ngưng / **Giãn** (12/12) / Bỏ giãn / Mở khoá; lịch sử đổi | `/api/nhac-tra-bai/luat` (`loai`: khong, tam, gian, bogian, van, xoa, day, gmail) | `content/cskh/reminder-lock.js` (dùng chung cho khung GV: khối NHẮC TRẢ BÀI ở cuối tab Bối cảnh) |
| Liên hệ qua Gmail khi Facebook báo không gửi tới: tự nhận câu báo lỗi, 2 bước Xác nhận → Gửi | `/api/gui-thu/soan`, `/api/gui-thu/gui`; `/api/nhac-tra-bai/luat` `gmail` | `content/cskh/send-failure.js` (nhận lỗi), `content/cskh/reminder-lock.js` (khối thư) |
| Lượt nhắc chốt trên web (LƯỢT NHẮC HÔM NAY) và nút **Làm** theo nhóm | storage `luot`, `nb-di` | `content/cskh/reminder-runs.js` |
| Tự điền khi tới đúng người + tự ghi "đã nhắc" khi thấy đã gửi | `/api/nhac-tra-bai/danh-dau` | `content/cskh/reminder-autofill.js` |
| **Việc hôm nay** CSKH (Còn tồn, Hết hạn hôm nay, Sắp hết hạn, Hết bảo lưu, Nhắc học, Nhắc kích hoạt): nút Làm, nhiều bước, điền phím tắt rồi **sửa đoạn / đổi xưng hô**, chép ảnh phiếu, Để lại có lý do, nhắc hết hạn nhánh A/B khi đã có khoá mới (`doan`) | `/api/viec-cskh`, `/api/nhac-tay`, `/api/nhac-tra-bai/xem`; storage `vh-luot`; tin `lay-anh` | `content/cskh/daily-tasks.js` (trạng thái + lượt), `content/cskh/daily-tasks-view.js` (vẽ + nút), `content/cskh/quick-reply-text.js` (thuần: đổi xưng hô, sửa đoạn) |
| Ghi chắc vào ô soạn / ô ghi chú: chỉ khi khung tin đúng hội thoại (ảnh đại diện khách), ô phải trống, tự xoá nếu khung đổi; điền phím tắt `/nt12` rồi bấm đúng mẫu; mở hội thoại qua ô Tìm kiếm | — | `content/shared/pancake-dom.js` (thêm hàm), `content/shared/constants.js` (thêm selector) |
| Thông báo nhẹ kiểu "loa": các dòng `msg` ngắn tự tắt sau 3–4 giây | — | giữ trong từng module (không có module loa riêng trong 0.5.25) |
| Nền: mở/đưa lên trang Hồ sơ, chuyển dữ liệu 1 lần qua storage `chuyen:<id>` | tin `mo-ho-so`, `mo-hv`, `len-truoc` | `background/profile-site.js` |
| Nền: đồng bộ 3 sheet (Hồ sơ, Đăng ký ca, Sales) mỗi ngày sau 7h, thử nhiều tài khoản Google, giữ thức service worker | `/api/ho-so/tai-sheet`, `/api/sales/dong-bo`, `/api/ca/dong-bo`, `/api/ho-so/dong-bo`; alarm `dong-bo-ho-so` | `background/sheet-sync.js`, cấu hình ở `background/config.js` |
| Nền: tải ảnh phiếu đánh giá (chỉ `127.0.0.1:8765/phieu/*.png`) | tin `lay-anh` | `background/image-fetch.js` |
| Content script trên web Hồ sơ (`nhan-ho-so.js`): nhận dữ liệu từ Pancake, trả mã khoá + ghi chú, thẻ mới, cho-ma, quyền video, nhắc trả bài/nhắc tay, gửi thư, phiếu lương, xoá thẻ, tự lưu | postMessage `tu-pancake`, `ve-pancake`, `the-hv`, `cho-ma`, `tro-ly-co`, `hoi-tro-ly`, `quyen-video`, `nhac-tb`, `gui-thu`, `phieu-luong`, `the-hv-xoa`, `ho-so-tu-luu`, `xin-tu-pancake`, `xem-hv` | `profile-site/bridge.js` (script thường, không ES module, chạy trên `127.0.0.1:8765` và `:3000`) |

### (b) Chỉ `main` có (phần của Dũng) → giữ nguyên

| Tính năng | File |
|---|---|
| Soạn bản C / C+ (giọng mới), Sổ thuốc (S, 6 bước), Sửa bài một chạm (T), kho câu khen / đáp học viên, giọng, clip gallery | `content/drafting/*` |
| Kiểm hình thức theo bản (thứ tự bước, từ đệm, từ của đội, link clip…) | `content/drafting/validator.js` |
| Sổ thuốc `/api/so-thuoc` | `content/drafting/prescription-book.js` |
| Cảnh báo vận hành nền: lịch ca Google Sheet, đọc Pancake nền (chỉ GET), đọc 2 nhóm Messenger nội bộ | `background/ops/*` |
| Khung Shadow DOM + CSS tách file, loader ES module | `content/index.js`, `content/loader.js`, `content/styles/panel.css` |

### (c) Cả hai có, chạy khác nhau → theo 0.5.25, đặt trong file sẵn có

| Chỗ | `main` (0.3.32) | 0.5.25 (lấy cái này) | File |
|---|---|---|---|
| Khối CẦN LƯU Ý: chuyện lớn đời sống | tối đa 2 mục; tang cũ nhất trước; thu gọn hiện "số chuyện lớn + 1" | không giới hạn; mới nhất trước theo giờ phút câu gốc; thu gọn chỉ **1 mục** (thầy chốt 21/11) | `content/context/attention-notes.js` |
| Tải thẻ hội thoại | tự hỏi lại có tin mới là xoá form | lần tự kiểm (im lặng) mà thầy đang điền / có nháp thì **giữ chữ**; máy chủ báo `dangCapNhat` thì 8 giây hỏi lại, tối đa 30 lần | `content/index.js` |
| Kiểm hình thức bản A | 2–5 bong bóng | **2–9** bong bóng (khớp máy chủ đang chạy, 22/11) | `content/drafting/validator.js` |
| Khung nổi khi cột phải hẹp | mặc định đóng (nút Trợ lý) | **mở sẵn** (thầy 29/11: mở Pancake là thấy khung) | `content/shared/pancake-dom.js` |
| Thanh đầu khung GV | Bối cảnh / Soạn, ↻, Đơn hàng | thêm nút tên người (thoát), "Xem như Sales/CSKH" cho quản lý, số bản | `content/index.js` |
| Tab Bối cảnh | không có thẻ học viên | thẻ HỒ SƠ HỌC VIÊN ở đầu, nút sang Hồ sơ, khối NHẮC TRẢ BÀI (khoá) ở cuối | `content/context/tab.js` + `content/index.js` |
| Đổi hội thoại khi đang ở khung Sales/CSKH | luôn đọc thẻ AI | không đọc thẻ AI (chỉ CẦN LƯU Ý khi có mã khoá) | `content/index.js` |
| `manifest.json` | `alarms, cookies, declarativeNetRequestWithHostAccess, scripting`; host Pancake, Facebook, Sheets | lấy hợp: thêm `storage`; host thêm `127.0.0.1:8765`, `127.0.0.1:3000`, `docs.google.com/*`, `*.googleusercontent.com/*`; thêm content script web Hồ sơ | `manifest.json` |
| `background` | api proxy + vận hành | thêm hồ sơ / sheet / ảnh; api proxy giống hệt (150 giây, `X-Tro-Ly`) | `background/index.js` |

Không đổi: route, tên trường JSON, khoá `chrome.storage`, kiểu tin `chrome.runtime` và `postMessage` với web Hồ sơ. Tất cả giữ đúng như 0.5.25.

Bỏ có chủ ý: tin `viec-cskh` từ web Hồ sơ. Từ 04/12 bản 0.5.25 đã không đọc nó nữa (Việc hôm nay lấy từ `/api/viec-cskh`), chỉ còn cất vào storage rồi bỏ đó; `profile-site/bridge.js` không cất nữa.

## 2. Tiến độ (12/12/2026, 21:25)

**Xong:** toàn bộ bảng (a) và (c) ở trên đã viết lại theo AGENTS.md; `version` = **0.6.0**; AGENTS.md đã cập nhật sơ đồ thư mục và bảng "Where to Add".

**Đã kiểm:**
- AGENTS §5: cú pháp + import của mọi file JS → `Extension OK`. Thêm một lượt kiểm tên được import có thật sự được export: 0 lỗi.
- Test Node: `chao-boi-canh`, `khen-diem-tot` (có sẵn) + 3 file mới `copilot/tests/extension-student-status.test.mjs`, `extension-sales-templates.test.mjs`, `extension-cskh-rules.test.mjs` → 26 qua, 1 bỏ qua (có sẵn, cần `data-private`), 0 hỏng. Chỉ dữ liệu giả.
- So từng hàm với bản 0.5.25 (lấy thẳng hàm `ttHV`, `ghiChuHV`, `diNhom`, `nhanNB`, `doiXungTL` từ bản chụp, chạy trên 21.309 bộ dữ liệu giả ngẫu nhiên) → **0 chỗ lệch**. Script nằm ở scratchpad, không đưa vào kho vì đọc file ngoài kho.
- Chạy thử khung thật trong trình duyệt bằng trang giả (giả `chrome.*`, giả DOM Pancake, máy chủ giả trả dữ liệu giả): đã chưa đăng nhập → đăng nhập; GV (thẻ học viên, nút sang Hồ sơ gửi `mo-ho-so`, khối NHẮC TRẢ BÀI cuối tab, tab Soạn); Sales (phát hiện → Chốt → Hồ sơ tự lưu → ghi chú tự điền vào ô trống → tin 1/4 điền sẵn); CSKH (3 ngăn; Việc hôm nay: Làm → kiểm tin → điền bước B vào ô trống → giả bấm gửi → ghi `/api/nhac-tay` → hết lượt); quản lý (Xem như GV → Sales → CSKH → GV, dòng đỏ đồng bộ sheet hiện ở mọi chế độ). Không lỗi JS. Lần chạy này bắt được 1 lỗi (thẻ học viên thiếu `them` thì vỡ) → đã chặn.

**Chưa làm / chưa kiểm được:**
- Chưa nạp vào Chrome thật, chưa chạy trên Pancake thật (đề bài cấm nạp tiện ích mới). Các selector Pancake mới (ảnh đại diện khách, ô tìm hội thoại, gợi ý phím tắt, ô ghi chú) lấy y nguyên từ 0.5.25, chưa thử lại trên trang.
- Phần nền (`background/profile-site.js`, `sheet-sync.js`, `image-fetch.js`) và `profile-site/bridge.js` chỉ mới kiểm cú pháp, chưa chạy thật với web Hồ sơ 8765 và Google Sheets.
- Vài kiểu chữ inline nhỏ đã đổi sang lớp CSS tiện ích (`mt-*`, `my-*`…); giao diện có thể lệch 1–2 px so với 0.5.25.
- Thanh đầu khung: tab luôn nằm dòng thứ hai (giống 0.5.25); nút ở dòng đầu dồn sang phải (0.5.25 dồn sang trái ngay sau chữ "Trợ lý").

## 3. Route

Tiện ích 0.6.0 gọi những route sau trên máy chủ `127.0.0.1:8787`. So với mã máy chủ ở hai nơi (không sửa `copilot/server/`):

| Route | Máy chủ trong kho này (`copilot/server/`) | Máy chủ đang chạy (VIBECODE) | Khi thiếu thì khung làm gì |
|---|---|---|---|
| `/api/viec-cskh` | **thiếu** | có | Ngăn "Việc hôm nay" hiện: "Máy chủ Trợ lý đang chạy chưa có phần Việc hôm nay (/api/viec-cskh). Các phần khác vẫn dùng bình thường." + nút Thử lại. Không vỡ khung. |
| `/api/ho-so/tai-sheet` | **thiếu** | có | Chỉ là báo lý do tải sheet hỏng; lỗi bị bỏ qua, đồng bộ vẫn chạy tiếp. |
| `/api/so-thuoc` | có | **thiếu** | (phần của Dũng, giữ như cũ) Soạn bản S/T báo lỗi nhẹ trong tab Soạn. |
| `/api/van-hanh/*` (`luot`, `du-lieu`, `lich-ca`, `messenger`, `danh-gia`, `tinh-trang`) | có | **thiếu** | (phần của Dũng) Vòng cảnh báo vận hành nền nhận lỗi 404 rồi thử lại lượt sau; không liên quan khung. |
| `/api/hoi-thoai/:id/the`, `/hoi`, `/viet`, `/vi-tri`, `/chemistry`, `/ho-so`, `/the-hv`; `/api/dang-nhap`, `/api/toi`, `/api/ma-thu`, `/api/nhac-tra-bai` (+ `/xem`, `/danh-dau`, `/luat`, `/luot`, `/phien`), `/api/nhac-tay`, `/api/gui-thu/*`, `/api/quyen-video`, `/api/phieu-luong`, `/api/giao-trinh`, `/api/ca/dong-bo`, `/api/sales/dong-bo`, `/api/ho-so/dong-bo` | có | có | — |

Khác biệt bên trong route (cùng tên, khác cách làm), cần IT xem khi chọn máy chủ:
- `/api/hoi-thoai/:id/viet` và `/the` của máy chủ VIBECODE chưa trả các trường bản S/T (`banViet`…) ⇒ tab Soạn tự lùi về bản A.
- Logic Giãn / Bỏ giãn / tag NTB của `/api/nhac-tra-bai` (12/12) chỉ có ở máy chủ VIBECODE; `copilot/server/nhac-tra-bai.mjs` trong kho dừng ở 01/12. Trên máy chủ trong kho: nút "Giãn" (gửi `loai: "gian"` không kèm số ngày) nhận câu "Số ngày giãn từ 6 tới 60.", nút "Bỏ giãn" (`bogian`) nhận "Thiếu loại." — hiện thành dòng chữ nhỏ dưới thẻ, khung không vỡ, không ghi gì.
- Luật kiểm bản A 2–9 bong bóng: cả `copilot/server/prompts.mjs` trong kho (dòng 799) và máy chủ VIBECODE đều 2–9; tiện ích `main` cũ ghi 2–5 nên trước đây lệch máy chủ. Nay `validator.js` đã về 2–9, khớp lại.

## 4. Theo kịp bản đang chạy

So thư mục nguồn lúc 21:22 với bản chụp 20:54: `content.js`, `background.js`, `nhan-ho-so.js`, `manifest.json` **không đổi byte nào** ⇒ không có gì phải gộp thêm.

Kiểm lại lúc ~21:40 theo nhắc của chat Điều phối: kho VIBECODE có commit cuối 01/12 và nhiều file sau đó chưa được theo dõi, nên không dựa vào `git diff`. `git status --porcelain -- extension/` chỉ báo 4 file trên đang sửa (không có file mới trong `extension/`), và so thẳng từng file với bản chụp: vẫn giống hệt.

Luật gói (12/12): số ngày mỗi gói nay nằm ở `copilot/data/luat-goi.json` của kho VIBECODE (máy chủ đọc qua `lib/luat-goi.mjs`; kho này chưa có hai file đó). Tiện ích 0.5.25 viết cứng `NGAY_GOI`. Bản 0.6.0 đặt bản chép ở `content/shared/constants.js` (`PACKAGE_DAYS`, ghi chú "phải khớp `copilot/data/luat-goi.json`"); `sales/templates.js` dùng lại hằng đó. Đã so với file chung: khớp (20W = 168, 12W = 98, 8W = 56 ngày). `tests/extension-sales-templates.test.mjs` canh bản chép này, và so thẳng với `copilot/data/luat-goi.json` khi file đó có trong kho.

**13/12 15:05: máy tự ghi ghi chú Pancake khi Sales bấm Chốt.** Thầy duyệt ("Có, gắn vào"). Chat SALES làm trên 0.5.25, phiên gộp chép sang đây. So `content.js` đang chạy với bản chụp 20:54 12/12: chỉ khác đúng phần này, không có thay đổi nào khác cần gộp.

| 0.5.25 | 0.6.0 |
|---|---|
| `server/ghi-chu-pancake.mjs` (mới) | chép nguyên, `copilot/server/ghi-chu-pancake.mjs` |
| `server/server.mjs`: import + `POST /api/pancake/ghi-chu` (kiểm `phienCua`, chỉ vai sales/ql) | cùng dòng, đặt ngay sau `/api/quyen-video` |
| `content.js`: `mayGhiGC` (sau `dienGCNgay`); `nhanGC` gọi `mayGhiGC` | `content/sales/handover-flow.js`: `autoWriteNoteLine` (sau `fillNoteLine`); `receiveNoteLine` gọi nó |
| `content.js`: chữ bước "Ghi chú Pancake" có trạng thái `may`, `gcMay`, `gcLy` | `content/sales/panel.js` (`noteTask`) |
| `tests/ghi-chu-pancake.test.mjs` (mới, 7 bài) | chép nguyên; thêm `tests/ho-tro/hop-cat.mjs` (hộp cát của 0.5.25); file đi kèm `lib/luat-goi.mjs` không có ở cây này thì bỏ qua |

Phạm vi: chỉ Page lớn, chỉ THÊM một ghi chú, không sửa hay xoá ghi chú nào. Mã khoá đã có trong ghi chú thì thôi. Máy chủ lỗi thì quay về điền sẵn như cũ, người nhấn Enter.

Kiểm: `node --test tests/ghi-chu-pancake.test.mjs` qua 7/7.

**13/12: sửa `npm test`** (BÍ THƯ giao).
- Lệnh cũ `node --test tests/` không chạy trên Node 24 vì Node không nhận tên thư mục. Đổi thành `node --test "tests/**/*.test.mjs"`.
- `chuan-bi-san`, `lich-su-cu`, `quet-dem` cần nạp `lib/ai.mjs`, tức cần gói `openai` và file khoá `bi-mat.local.env`. Thiếu một trong hai thì cả file thành "bỏ qua", có ghi lý do (`tests/ho-tro/can-co.mjs`). Không cài gói nào.
- `so-thuoc`: bài "mọi mã nguồn…" giờ đòi có cả `data-private/ref-sua-bai/so-thuoc/ca-gv.json`, vì file này hiện không có.
- Kết quả trên máy này: 247 bài, 216 qua, 0 hỏng, 31 bỏ qua. Mượn tạm `node_modules` của bản đang chạy thì vẫn 0 hỏng, lý do bỏ qua đổi thành thiếu file khoá.

**13/12 ~16:00: "TẠO HỒ SƠ một bấm" thay "Gửi tài liệu"** (thầy chốt, chat SALES làm trên 0.5.25, phiên gộp chép sang đây).

| 0.5.25 | 0.6.0 |
|---|---|
| `server/tao-ho-so.mjs` (mới) | chép nguyên |
| `server/server.mjs`: import + nhánh `POST /api/tao-ho-so/{danh-muc,kiem,tao,xuat}`, chỉ sales/ql có phiên | cùng khối, đặt sau `/api/pancake/ghi-chu` |
| `server/ho-so-tu-pancake.mjs`: thêm `gioiTinh` | cùng dòng |
| `tests/tao-ho-so.test.mjs` (mới, 7 bài) | chép nguyên |
| `content.js` `docPhien`, `DM_TAO`/`napDM`, `vaoTao`, `kiemTao`, `taoHS`, `taiCsv` | `content/sales/handover-flow.js`: `readSession`, `createCatalog`/`loadCreateCatalog`, `buildCreateRequest`, `checkProfileWithApp`, `createProfile`, `exportSimulatedOrders` |
| `content.js` `renderSales`: form (thành tiền, ngân hàng, cách trả, mục gập sách/SĐT/địa chỉ), kiểm trực tiếp với app, nút "Vẫn tạo hồ sơ"; 5 việc (Hồ sơ, ghi chú, web Sales, nền tảng, tin); bỏ bước Drive | `content/sales/panel.js` (`renderReviewForm`, `buildTaskList`, `bindHandover`); lớp mới `.handover-more-fields` trong `styles/panel.css` |
| `tinTL`: ngày hết hạn lấy từ app (`f.het`) | `sales/templates.js` `listHandoverMessages` (`flow.het`), thêm 1 bài kiểm |

Phần backend app Hồ sơ (`/api/auth/tro-ly`, `tro_ly_khoa_file`) SALES sửa thẳng trong `backend/` của kho này, không cần chép.

Kiểm: `npm test` có 255 bài, 224 qua, 0 hỏng, 31 bỏ qua. Thử thêm trên trang giả lập (chrome giả, nạp thẳng `copilot/extension`, phản hồi máy chủ giả):
- thiếu ô thì báo "Còn thiếu: thành tiền, ngân hàng nhận.";
- đủ ô thì gửi đúng dữ liệu, ra 5 việc và tin 1 được điền sẵn, ngày hết hạn lấy từ app;
- app cảnh báo thì hiện nút "Vẫn tạo hồ sơ", bấm vào thì gửi lại kèm `dongYCanhBao`;
- không có lỗi JS.

**13/12 ~16:20: xác nhận 2 bước + hoàn tác 10 giây** (thầy yêu cầu; SALES sửa content.js 0.5.25 lúc 15:56:52, máy chủ không đổi).
- `sales/handover-flow.js`:
  - `createProfile(…, conversationId)`;
  - thêm `startCreateCountdown`, `cancelCreateCountdown`, `CREATE_COUNTDOWN_SECONDS = 10`.
- `sales/panel.js`:
  - `renderConfirmStep` (bước 2: tóm tắt 8 dòng, nút "Xác nhận tạo"/"Vẫn xác nhận tạo"/"Sửa lại"; khi đếm thì có nút "Hoàn tác");
  - "Tạo hồ sơ" chỉ sang bước 2 khi app đã kiểm xong;
  - ↻ và "Làm lại từ đầu" huỷ lượt đếm.
- CSS: `.handover-countdown`, `.primary-btn.danger-btn`. Không để CSS trong JS (0.5.25 để màu đỏ ngay trong nút).
- Khác 0.5.25 một chỗ: cảnh báo do bước "tạo" trả về (sau "Vẫn tạo hồ sơ") được nhớ ở `flow.canhBaoDaDongY`, hiện lại ở bước 2 và gửi kèm `dongYCanhBao`. Bản 0.5.25 chỉ xét cảnh báo của lượt "kiểm", nên nếu cảnh báo chỉ đến từ lượt "tạo" thì sẽ bị hỏi lại mãi. Đã báo SALES.
- Thử trên trang giả lập:
  - hoàn tác ở giây 3: sau 11 giây vẫn 0 lần gọi /tao;
  - bấm ↻ lúc đang đếm: 0 lần gọi;
  - xác nhận: gọi /tao đúng 10,0 giây sau, 1 lần, ra 5 việc;
  - có cảnh báo: nút "Vẫn xác nhận tạo" và gửi kèm dongYCanhBao, đúng hội thoại cũ;
  - không lỗi JS.
- `npm test`: 224 qua, 0 hỏng.

**13/12 ~17:40: đợt góp ý 1 của thầy cho Tạo hồ sơ** (SALES sửa 0.5.25: content.js lúc 17:04:15; máy chủ tao-ho-so.mjs 16:51, ho-so-tu-pancake.mjs 16:52, server.mjs 16:53, gui-tin-pancake.mjs mới 17:04).
- Máy chủ chép nguyên:
  - `tao-ho-so.mjs`: danh mục có `baiHoc` (nlcb-7) và `coAnh`; KHÁC phải điền tay; cách trả suy từ nơi nhận tiền.
  - `ho-so-tu-pancake.mjs`: `xungHo` / `doanXungHo`.
  - `gui-tin-pancake.mjs`: mới.
  - Hai bài kiểm.
  - Khối `/api/tao-ho-so/*` trong `server.mjs` giống hệt, thêm `gui-tin`.
  - 18/18 bài qua.
- `sales/templates.js`:
  - bộ 8 tin gtl theo phím tắt thật (`GTL2_HOW_TO_STUDY`, `GTL2_TRIPOD`, `GTL2_DAILY`, `GTL4_MUSIC_STYLE`);
  - `applyPronoun` (mỗi đoạn, chữ "mình" đầu tiên đổi thành nhân xưng đã chọn), `lessonLabel`, `PRONOUNS`;
  - `listHandoverMessages(flow, today, lessons)` dùng `flow.sua` (tin Sales đã sửa tay).
  - `buildStartLessonMessage` nhận được cả số (CSKH gọi bằng số), lúc đó ra "BÀI HỌC n". Bản 0.5.25 dòng 1640 ra "video 2", thiếu chữ "BÀI HỌC"; đã báo SALES.
- `sales/handover-flow.js`:
  - `createCatalog.lessons/hasImages`, `flowMessages`, `formatMoney`, `isOtherBank`;
  - `unsureFields`: xưng hô do máy đoán, hoặc thiếu bài, thì không cho tạo và không gửi tự động;
  - `sendMessagesAutomatically` (guiBuoc xem → xn → dang → xong | loi);
  - tạo xong không còn tự điền tin.
- `sales/panel.js`:
  - chọn bài theo giáo trình, ô Xưng hô, Thành tiền "3,100,000 đ", ô điền tay khi chọn KHÁC, bỏ "Trả bằng";
  - bước 2 có thêm Từ bài và Xưng hô;
  - màn xem tin `renderMessageReview`: bước 1 sửa được, nút "Xác nhận"; bước 2 nút "Gửi tự động" (đỏ) và "Quay lại";
  - gửi lỗi thì chuyển sang điền tay phần còn lại.
- CSS: `.handover-message-title/-edit/-text`. Không để CSS trong JS (0.5.25 viết thẳng trong textarea và nút).
- Thử trên trang giả lập (máy chủ giả):
  - thiếu ô thì báo "nơi nhận tiền (mục KHÁC), xưng hô, bài bắt đầu";
  - tiền hiện "3,100,000 đ";
  - tạo xong thì ô soạn tin vẫn trống, không tự điền;
  - 8 tin: 6 ô sửa được và 2 dòng ảnh, gtl1 "Chị kiểm tra…", gtl3 "BÀI 2: Khoá Fa";
  - chỉ gọi gửi sau khi bấm "Gửi tự động", kèm xacNhan:true, nut:"gui-tu-dong", tin đã sửa đi đúng chữ;
  - gửi lỗi ở tin 3 thì báo lỗi, chuyển sang điền tay từ /gtl2;
  - không lỗi JS.
- `npm test`: 267 bài, 236 qua, 0 hỏng.

**13/12 ~17:30: vòng tròn đếm ngược 5 giây** (thầy 17:14; SALES sửa content.js 0.5.25 lúc 17:14:24, chỉ đụng tiện ích).
- `CREATE_COUNTDOWN_SECONDS = 5`; nhãn đổi thành "ĐANG TẠO HỒ SƠ".
- `renderCountdownRing` trong `sales/panel.js` (bản 0.5.25 tên là `vongDem`): vòng SVG 44px cạn dần, số giây ở giữa.
- Màu và nét vẽ để trong CSS: `.countdown-ring-*` trong `styles/panel.css`, không viết thẳng trong JS.
- Thử trên trang giả lập: gọi tạo đúng 5,0 giây sau khi xác nhận, vòng đỏ, chữ "Đang tạo hồ sơ… bấm Hoàn tác trong 4 giây…".

**13/12 ~17:35: lại 10 giây + 2 sửa máy chủ** (SALES 17:19).
- `CREATE_COUNTDOWN_SECONDS = 10` (thầy 17:22), vẫn giữ vòng tròn và nhãn "ĐANG TẠO HỒ SƠ".
- `tao-ho-so.mjs`: chống bấm trùng chỉ trong 10 phút. Trước đây chặn cả ngày, nên hồ sơ đã xoá trên web mà bấm lại vẫn báo "đã tạo".
- `gui-tin-pancake.mjs`: chỉ tính các lần gửi sau lần tạo mới nhất của mã (`taoLan`), vì mã đã xoá có thể được cấp lại.
- Chép nguyên 2 tệp máy chủ và 2 tệp bài kiểm.
- `npm test`: 269 bài, 238 qua, 0 hỏng.

**13/12 ~20:15: phiếu chốt ở page nhỏ và Zalo** (thầy duyệt 17:58; SALES sửa content.js lúc 17:47:14, máy chủ 17:41–20:05).
- Máy chủ chép nguyên:
  - `server/phieu-chot.mjs` (mới);
  - `tao-ho-so.mjs` (`nguoiChot` lấy từ phiếu);
  - khối `/api/tao-ho-so/*` trong `server.mjs`: thêm `phieu-de-xuat`, `phieu-chot`, `phieu-tim`; `tao` có `phieuId`; danh mục có `trang`;
  - `tests/phieu-chot.test.mjs`.
  - Ba bộ kiểm tao-ho-so, gửi tin, phiếu chốt: 28/28 qua.
- Tiện ích:
  - `shared/constants.js`: thêm `zaloConversationIdPattern`.
  - `shared/pancake-dom.js`: thêm `getActiveZaloConversationId`.
  - `shared/app-state.js`: thêm `zaloConvId`.
  - `index.js`: chỉ ở vai Sales mới theo dõi hội thoại Zalo; mã Zalo không bao giờ thành `activeConvId`.
  - `sales/closing-slip.js` (mới, bản 0.5.25 là `renderPhieu`/`loadPhieu`): chỉ lập phiếu, không có Tạo hồ sơ hay gửi tin.
  - `sales/handover-flow.js`:
    - danh mục có `pages`; lỗi thì 30 giây sau mới hỏi lại;
    - `phieuId` và nguồn đơn lấy theo phiếu;
    - thêm `formatVnTime`, `applySlip`, `dropSlip`, `findSlip`.
  - `sales/panel.js`:
    - hội thoại không thuộc page lớn, hoặc là Zalo, thì chuyển sang khung phiếu;
    - form Tạo hồ sơ có dòng "Đã nhận phiếu chốt…" với nút "không phải khách này", hoặc danh sách phiếu chờ để chọn;
    - bước 2 có dòng "Phiếu chốt".
  - CSS: thêm `.slip-address`.
- Thử trên trang giả lập `harness/sales-phieu.html` (máy chủ giả):
  - page nhỏ: chỉ có phiếu, không có nút Tạo hồ sơ; bấm chọn SĐT được; Gmail sai dạng thì báo; Chốt gửi đúng dữ liệu; sau đó hiện "✓ Đã chốt phiếu" và nút "Sửa phiếu";
  - Zalo: khung phiếu, nguồn Zalo;
  - page lớn: thấy phiếu chờ, chọn thì điền SĐT, địa chỉ, tiền, nơi nhận, ghi chú; "không phải khách này" thì xoá; tạo thì gửi `phieuId` và nguồn "Page nhỏ";
  - không lỗi JS.
- `npm test`: 277 bài, 246 qua, 0 hỏng.

**13/12 ~20:20: phiếu chốt hiện ngay màn đầu ở page lớn** (thầy thử 20:09; SALES sửa content.js lúc 20:12:56, máy chủ không đổi).
- `sales/panel.js`:
  - tìm phiếu (`findSlip`) ngay khi có flow, không đợi tới form;
  - phiếu khớp chắc cũng tính là có việc tạo hồ sơ: hiện khối xanh, nút Tạo hồ sơ, lý do "phiếu chốt từ <nguồn> · <người> · <giờ>";
  - màn "CHƯA CÓ VIỆC TẠO HỒ SƠ" thêm một trong ba dòng: "Đang tìm phiếu chốt…", khối "CÓ PHIẾU CHỐT ĐANG CHỜ" có nút chọn, hoặc "Không có phiếu chốt nào đang chờ…";
  - thêm hàm dùng chung `renderSlipChoices` và `pickSlip`.
- Thử trên trang giả lập (đều đúng, không lỗi JS):
  - chưa có phiếu nào;
  - có phiếu chờ: chọn xong thì khối xanh hiện "phiếu chốt từ Page nhỏ · Sales 1 · …";
  - khớp chắc: xanh ngay.
- Thêm lúc 20:14 (content.js 20:13:59): lỡ bấm "không phải khách này" thì phiếu quay lại đầu danh sách chờ (`flow.phieu.goc`, `dropSlip`); dòng nhắc đổi thành "Phiếu chốt đang chờ (bấm để lấy lại / chọn đúng khách)".
- Thêm lúc 20:16 (content.js 20:15:59): chưa thấy phiếu nào thì máy tìm lại sau 30 giây (`shouldSearchSlip`, `phLuc`). Không tìm lại khi đã chọn phiếu, có phiếu chờ, đang đếm ngược hay đã tạo. Lần tìm lại không hiện dòng "Đang tìm…" (`phLai`).
- `npm test`: 277 bài, 246 qua, 0 hỏng.

**13/12 ~20:35: tạo hồ sơ xong máy gắn tag HỌC VIÊN** (thầy 20:20 "Có, gắn giùm", 20:27 "chỉ cần gắn tag HỌC VIÊN thôi"; SALES content.js 20:19:24, máy chủ 20:19).
- Máy chủ chép nguyên:
  - `server/gan-tag-ho-so.mjs` (mới): chỉ THÊM tag HỌC VIÊN (id viết cứng ở máy chủ), không gỡ tag nào; chỉ Sales/QL, chỉ page lớn, chỉ hội thoại vừa tạo hồ sơ;
  - import và nhánh `gan-tag` trong `server.mjs`;
  - `tests/gan-tag-ho-so.test.mjs`, 4/4 qua.
- Tiện ích:
  - `handover-flow.js`: `tagNewProfile`, gọi ngay sau khi tạo xong;
  - `panel.js`: dòng việc "Tag Pancake" sau dòng ghi chú; lỗi thì có nút "Gắn lại".
- **Bản cuối 20:23** (BÍ THƯ thêm điều kiện; content.js 20:23:37, gan-tag-ho-so.mjs 20:22:04):
  - trước khi gắn, máy chủ kiểm mã tag 144 trên Pancake có đúng tên "HỌC VIÊN" không (`kiemMaTag`);
  - hội thoại đã có tag thì không gửi lệnh (`daCoTag`, trả `coSan`); `chiDoc` để kiểm tay chỉ đọc;
  - lỗi thì máy không thử lại: bỏ nút "Gắn lại", dòng việc hiện nguyên lỗi "… Sales gắn tay.";
  - dòng lỗi không có ✓ nhưng không chặn "✓ Xong" (`isSettled`);
  - thêm trạng thái "Hội thoại đã có tag HỌC VIÊN, máy không gắn thêm." (`flow.tagCoSan`).
- Thử trên trang giả lập: gắn được; lỗi thì không có nút, vẫn "✓ Xong"; đã có tag thì hiện ✓ kèm câu "đã có". Không lỗi JS.
- `npm test`: 283 bài, 252 qua, 0 hỏng.

**13/12 ~21:00: phiếu chốt nhận địa chỉ khách gõ gọn** (thầy thử Zalo 20:57: "số nhà, đường, tphcm" mà ô địa chỉ trống; SALES 20:57:46).
- Chép nguyên `server/phieu-chot.mjs` (thêm `bo2`, `SO_NHA`, `diemDc`; bỏ qua tin chỉ có Gmail hoặc chỉ có số) và `tests/phieu-chot.test.mjs` (9 bài, 9/9 qua). Tiện ích không đổi.
- `npm test`: 284 bài, 253 qua, 0 hỏng.
- SALES báo khung phiếu ở Zalo đã hiện đúng trên Pancake thật (mã `pzl_u_…` nhận được).
- ~21:10 chép lại 2 tệp bản 20:59 (SALES đổi địa chỉ thật của khách trong chú thích + bài kiểm sang địa chỉ giả). Đã soát cả 265 tệp git thấy trong `copilot/` (SĐT, Gmail, địa chỉ): không còn dữ liệu thật của khách.

**13/12 ~21:35: phiếu chốt bớt điền dư** (thầy thử Zalo 21:21: ô địa chỉ chép cả SĐT và Gmail, ô SĐT lấy số cũ; SALES content.js 21:22:50, máy chủ 21:23:32).
- Máy chủ chép nguyên: `server/phieu-chot.mjs` (địa chỉ bỏ SĐT/Gmail; `deXuat.sdtTuTin`; SĐT, Gmail khách vừa gửi xếp lên đầu) và `tests/phieu-chot.test.mjs` (12/12 qua).
- `sales/closing-slip.js`:
  - SĐT mặc định để trống khi `sdtTuTin === false`;
  - dòng nhỏ dưới ô SĐT có 3 trường hợp (`phoneSource`);
  - dưới ô địa chỉ ghi "lấy từ tin khách gửi (đã bỏ SĐT, Gmail)".
- Thử trên trang giả lập: số cũ thì ô trống kèm dòng "khách chưa gửi số…"; khách vừa gửi thì điền số đầu kèm "lấy từ tin khách gửi". Không lỗi JS.
- `npm test`: 287 bài, 256 qua, 0 hỏng.

**13/12 ~22:00: phiếu chốt có Gói, máy tự tính tiền; Sách chọn nhiều mục** (thầy 21:34 và 21:40; SALES content.js 21:40:22, sau đó BÍ THƯ thêm điều kiện ở bản 21:43:08).
- Máy chủ chép nguyên:
  - `server/tao-ho-so.mjs` (danh mục trả `sach`, `gia {goi, sach, tam}`; gói lấy từ `data/luat-goi.json`);
  - `server/phieu-chot.mjs` (gói, học phí; thành tiền khác học phí + tiền sách thì CHẶN, không tự sửa);
  - `tests/phieu-chot.test.mjs`, `tests/gui-tin-pancake.test.mjs`.
- **Mới ở 0.6.0:** `lib/luat-goi.mjs` (chép nguyên từ van-hanh; `tao-ho-so.mjs` cần nó). `data/luat-goi.json` vốn đã giống.
- Tiện ích:
  - `templates.js`: `BOOK_JOINER`, `bookList`, `toggleBook`, `bookPriceTotal` (hàm thuần, có bài kiểm);
  - `handover-flow.js`:
    - `createCatalog.books` và `.prices`;
    - `applySlip` nhận gói từ phiếu;
    - tìm lại phiếu sau 10 giây (trước là 30);
  - `closing-slip.js`:
    - hàng Gói (danh sách gói lấy từ bảng giá máy chủ);
    - ô Học phí; dòng "GIÁ TẠM, chờ thầy chốt bảng giá" khi `gia.tam`;
    - Sách là nút chọn, đủ giá thì tự cộng tiền sách;
    - Thành tiền là chữ đậm, máy tự cộng;
    - Còn thiếu thêm gói, học phí;
    - cảnh báo lớp videocall / trực tiếp (`khacNlcb`);
    - nút Nước ngoài không còn đổi Sách thành "PDF".
  - `renderBookChoices` và `toggleBookIn` dùng chung cho form Tạo hồ sơ (`#handoverBookChips`).
  - `panel.css`: `.book-chips button[aria-pressed="true"]`.
- Thử trên trang giả lập (không lỗi JS):
  - gói 12W thì học phí 2,400,000 đ; sách có giá thì tự cộng; sách thiếu giá thì giữ số đang có;
  - gõ học phí thì tổng đổi ngay;
  - Chốt gửi `goi`, `hocPhi`, `thanhTien` = tổng;
  - page lớn nhận phiếu thì gói 12W được chọn sẵn, Sách là nút chọn.
- `npm test`: 289 bài, 258 qua, 0 hỏng.

**13/12 ~23:40: xưng hô 11 mục + ghi chú chỉ còn mã khoá** (SALES content.js 23:16:36, máy chủ 23:14:59–23:15:36).
- Máy chủ chép nguyên: `ho-so-tu-pancake.mjs`, `tao-ho-so.mjs`, `ghi-chu-pancake.mjs` và 3 bài kiểm tao-ho-so, gui-tin-pancake, ghi-chu-pancake.
- `templates.js`: `PRONOUNS` 10 mục (mục 11 "khác" = gõ tay), `isPronounInvalid`, `normalizePronoun`.
- `handover-flow.js`:
  - `createHandoverFlow` không so ngày trong ghi chú, tạm lấy mã lớn nhất;
  - `findPreviousCourse` (timCu), `setPreviousCourse` (datCu): khoá cũ thật theo Hồ sơ;
  - `applySavedPronoun` (xungTuHoSo): chữ trong Hồ sơ hơn máy đoán, không đè chữ Sales tự chọn;
  - gửi `hs.xung`, để trống khi chưa chắc.
- `panel.js`: `renderPronounField` (trình đơn, ô gõ tay, nút "đúng"); `panel.css`: `.pronoun-custom`.
- `student-card.js`: hai nút điền ghi chú chỉ điền mã; "Chép ghi chú" giữ nguyên.
- Thêm từ content.js 23:20:09: gõ "Chị" thành "chị" (`normalizePronoun`); Hồ sơ không có mã thì mới dùng ngày ghi kèm đúng mã đó trong ghi chú cũ (`setPreviousCourse`).
- Cần BÍ THƯ nới cột `students.salutation` trước khi bật lại app Hồ sơ.
- BÍ THƯ báo 23:19 đã nới cột `students.salutation` và bật lại app, máy chủ Trợ lý.
- `tests/khoa-cu-theo-ho-so.test.mjs`: bài của SALES, trỏ sang `createHandoverFlow` và `setPreviousCourse`. Bỏ bài thứ 5 (web Hồ sơ bản cũ), vì `ban-goc/demo/ho-so-hoc-vien-thu.html` vẫn soạn dòng ghi chú dài.
- Thử trên trang giả lập, không lỗi JS: trình đơn, ô gõ tay, xưng hô từ Hồ sơ, khoá cũ theo Hồ sơ, ngày từ ghi chú cũ khi Hồ sơ không có mã, hai nút điền mã ở thẻ học viên chỉ điền mã.
- Số bản tiện ích: **0.6.1** (BÍ THƯ cho phép). `npm test`: 298 bài, 267 qua, 0 hỏng.

**13/12 khuya: xưng hô phía GV đọc từ hồ sơ** (thầy yêu cầu một nguồn; viết thẳng ở đây, 0.5.25 không có).
- `shared/student-pronoun.js` (mới): `getStudentPronoun`, `isPronounFromProfile`, `isCalledByPronoun`. Đọc `card.xung_ho.goi` và `tuHoSo`; không có thì dùng chữ máy đoán như cũ.
- `context/tab.js`: dòng "Gọi" ghi "theo hồ sơ" hoặc "máy đoán", nút "sửa" mở trang học viên. `drafting/validator.js`: kiểm đúng nguyên chữ đã lưu, không cắt ở dấu cách.
- `profile-bridge/open-profile.js`: bỏ trường `xungHo`, web không đọc.
- Cần máy chủ trả `goi` và `tuHoSo`: chat GIÁO VIÊN đã làm ở `van-hanh/copilot`.
- **Máy chủ ở `copilot/server` (mã của Dũng), nối 14/12 ~01:05:** chép mới `lib/xung-ho.mjs`, `server/dong-bo-xung-ho.mjs`, `server/xung-ho-the.mjs`. Sửa `server.mjs` (`ganViTri`, `viet`, 3 chỗ `chonCaMau`, bật `batXungHo`), `prompts.mjs` (`goiCua`, `nhomGoi`, `goiPhuHuynh`, 4 câu lệnh viết, `kiemTra`), `cau-that.mjs` (`goiHS`), `sua-bai-t.mjs`, `ref-sua-bai.mjs`, `phieu-danh-gia.mjs`. Bản trước khi sửa: `van-hanh/ban-giao-chat-13-12/xung-ho-mot-nguon-truoc-sua/goc-kho-copilot/`.
- `npm test`: 312 bài, 281 qua, 0 hỏng. Chưa chạy `copilot/server` thật (cây này chưa cài gói) và chưa gọi AI thật.

**13/12 ~23:40: câu nhắc trả bài dùng xưng hô trong hồ sơ** (chat CSKH viết thẳng ở 0.6.x, 0.5.25 không có).
- `content/cskh/`: `reminder-fill.js` (mới), `reminder-rules.js` (`pronounToApply`, `seriesForRow`), `reminder-store.js`, `reminder-actions.js`, `reminder-autofill.js`, `reminder-card.js`, `quick-reply-text.js` (không đổi "các em", "trẻ em", "em bé"…). Bài kiểm: `tests/extension-cskh-rules.test.mjs`.
- Cần máy chủ trả `xungHS` ở mỗi dòng `/api/nhac-tra-bai`; thiếu thì chạy như cũ.
- Đã thử trên trang giả lập: hồ sơ "Bom" thì câu mẫu đổi đúng; hồ sơ trống thì giữ nguyên; Pancake không hiện gợi ý thì khung nhắc tự đổi chữ. Chưa thử trên Pancake thật.
- **CHƯA chép sang `copilot/server`, phải làm trước khi bỏ máy chủ `van-hanh`:** `lib/dau-hieu-nhac.mjs`, `server/{viec-cskh,nhac-tra-bai,cau-rieng,hoi-han-het-han,gui-thu}.mjs` và phần CSKH trong `server.mjs`, `scripts/ho-so/nhac-tra-bai.mjs`, các bài kiểm `xung-ho`, `viec-cskh`. Hai cây đã khác nhau từ trước ở các file này nên phải ghép lúc gộp cả phần CSKH, không chép đè. (`lib/xung-ho.mjs` và `dong-bo-xung-ho.mjs` đã chép.)

**14/12 ~01:05: bỏ nút "Chép ghi chú" ở thẻ học viên** (thầy duyệt, SALES content.js 01:02:09).
- `student-card.js`: gỡ nút; hàng nút chỉ hiện khi có lời báo hoặc khi là quản lý ("Cập nhật từ sheet"). `student-status.js`: gỡ `buildPancakeNoteLines` cùng bài kiểm của nó.
- Cùng lượt, CSKH sửa `cskh/reminder-fill.js`: chờ Pancake bung câu tới 10 giây; chưa đổi được xưng hô thì báo lỗi, không ghi là câu đã sẵn.
- `npm test`: 312 bài, 281 qua, 0 hỏng. Đã thử trên trang giả lập với 3 vai GV, quản lý, CSKH; CSKH thử thêm mạng chậm 6 giây (đổi đúng) và 15 giây (báo đỏ).

**14/12 ~01:10: Việc hôm nay cũng báo khi chưa đổi được chữ** (CSKH, BÍ THƯ cho vào 0.6.2).
- `cskh/quick-reply-fill.js` (mới): phần chờ Pancake bung câu rồi đổi chữ, dùng chung cho nhắc trả bài và Việc hôm nay. Sửa theo: `daily-tasks.js`, `daily-tasks-view.js`, `quick-reply-text.js` (`describeManualEdits`), `reminder-fill.js`.
- `npm test`: 313 bài, 282 qua, 0 hỏng. Thử trên trang giả lập: bung nhanh thì đổi đúng, chậm 14 giây thì báo đỏ, không ghi là câu đã sẵn.

**14/12: "BT luyện ngón" không còn là tên của bài 8 quãng (n7-10)** (thầy duyệt, BÍ THƯ sửa ở cả hai cây).
- Đã có ở cả hai cây: `data/giao-trinh/nlcb-7.json`, `tests/giao-trinh.test.mjs`.
- CÒN PHẢI GỘP, mới chỉ có ở `van-hanh`: `scripts/ho-so/tien-do-bai.mjs` thêm cách chạy `--co-bai` và `--den`.

**14/12 ~03:00: hai sửa của SALES sau nghiệm thu, và dấu ✓ ở dòng Ghi chú**
- Chép từ `van-hanh`: `server/tao-ho-so.mjs` (gia hạn ngay sau tạo mới, hoặc xoá rồi tạo lại trong 10 phút, không còn bị trả mã cũ), `server/phieu-chot.mjs` (khách chốt lần hai lập được phiếu mới), cùng 2 file kiểm.
- `content/sales/panel.js`: ghi chú mới điền sẵn thì chưa hiện ✓, người dùng nhấn Enter lưu xong mới hiện. Dòng "✓ Xong · nhớ nhấn Enter" giữ như cũ. `van-hanh` chưa có chỗ này.
- Đọc nhầm "gói 20W" từ câu chính sách của mình: SALES đã sửa ở `server/ho-so-tu-pancake.mjs` (`docGoi`: lấy tin mới nhất nhắc đúng một gói, không rõ thì để trống), đã chép sang kèm `tests/ho-so-tu-pancake.test.mjs`. Tiện ích không đổi; không đọc được thì ô Gói vẫn để sẵn 20W.
- `npm test`: 320 bài, 289 qua, 0 hỏng, 31 bỏ qua.

**14/12 06:33: 5 lỗi CSKH (A4, A7, B1, B2, B4) và đối chiếu hai bản**
- CSKH sửa thẳng ở gốc kho: `content/cskh/{daily-tasks,daily-tasks-view,reminder-autofill,reminder-card,reminder-list,reminder-runs}.js`, `background/api-proxy.js`, `background/ops/client.js`; `server/{pancake,nhac-tra-bai}.mjs` sửa ở cả hai cây. Giữ chữ "chưa chạy" trong `SERVER_DOWN_MESSAGE` (`content/auth/session.js` dựa vào).
- `npm test`: gốc kho 333 bài, 301 qua, 0 hỏng, 32 bỏ qua; `van-hanh/copilot` 233/233.
- `van-hanh/copilot/extension/content.js` không đổi từ 14/12 01:02:09, đã chép hết sang tiện ích mới.

Có ở `van-hanh`, CHƯA ghép vào `copilot/` (phải ghép trước khi bỏ máy chủ `van-hanh`):
| Nhóm | File |
|---|---|
| CSKH | `server/{viec-cskh,cau-rieng,hoi-han-het-han}.mjs` (chưa có); `server/{nhac-tra-bai,gui-thu,xac-nhan-nhac}.mjs`, `lib/dau-hieu-nhac.mjs`, `scripts/ho-so/nhac-tra-bai.mjs` (bản cũ hơn) |
| Đồng bộ sheet | `server/dong-bo-ho-so.mjs` (cảnh báo quá 26 giờ, `ghiTaiSheet`) |
| Tag Bảo lưu | `server/tag-bao-luu.mjs`; `scripts/ho-so/quet-de-xuat-bao-luu.mjs` (dấu ngày gửi bài cuối) |
| Quét đêm, thẻ | `server/{lam-the,tho-quet}.mjs`, `scripts/tho-quet`; nhóm K trong `server/quet-dem.mjs` |
| Đọc Pancake | `server/pancake.mjs`: quá 30 giây thì bỏ và thử lại, cho các lượt quét nền |
| Luật gói | `server/phieu-danh-gia.mjs`, `scripts/ho-so/gia-han-pancake.mjs` còn ghi cứng số, chưa đọc `lib/luat-goi.mjs` |
| `server.mjs` | `/api/viec-cskh`, `/api/ho-so/tai-sheet`, `batTagBaoLuu`, `batSoanTruoc` |
| Công cụ | `scripts/ho-so/{tien-do-bai,tag-dong-hanh,quet-chot-dong-hanh,quyen-video-goi,quet-loi-video-rong}.mjs`, `loc-loi-video-moi.py`, `scripts/{tu-chay,ref-02-12,bo-cuoc-theo-bai}`, `scripts/xuat-hoa-don` (khác `doi-chieu.mjs`, thêm thư mục `py`) |

Lệch có chủ ý (phần của Dũng, chỉ có ở `copilot/`): `so-thuoc`, `van-hanh*`, `nho-cau`, `kho-cau`, `cau-that`, `ai-doc-ca`, `bot-nghi`, `giao-luot`, `gallery`, `messenger-ban-giao`, `zalo-bao`, `sua-bai-t`, `che-ten`, `ma-ho-so`; phần lớn chỗ khác trong `prompts`, `ref-sua-bai`, `server.mjs`; `docTag` + `soClip` trong `pancake.mjs`; hai ghi chú giảm tải trong `nlcb-7.json`.

### 14/12 ~11:35 · SALES: ô Sách, nhắc ô thiếu, lời dặn giao hàng
- SALES sửa thẳng trong tiện ích (thầy yêu cầu 11:19): `sales/closing-slip.js`, `panel.js`, `handover-flow.js` (`missingFields`), `styles/panel.css`, bài kiểm `extension-sales-form`. Sách là trình đơn chọn nhiều; bấm Tạo hồ sơ khi thiếu ô bắt buộc thì viền đỏ + câu nhắc + cuộn tới ô đầu tiên; Ghi chú 2 dòng.
- Chép từ `van-hanh`: `server/phieu-chot.mjs` (11:23:23, `danGiao` ⇒ `deXuat.ghiChu`) và `tests/phieu-chot.test.mjs`. Hai cây khớp nhau.
- Bài kiểm: `copilot` 339 bài, 307 qua, 0 hỏng, 32 bỏ qua; `van-hanh` 235/235.
- Trang giả: chọn/bỏ/chọn lại sách giữ đúng tiền, bấm ra ngoài thì trình đơn đóng, lời dặn đi từ phiếu sang Tạo hồ sơ, viền đỏ mất khi điền xong; không lỗi JS. Chưa thử Pancake thật.
- Số bản vẫn 0.6.2 (BÍ THƯ quyết).

### 14/12 11:28 · SALES: Gmail trên phiếu chốt thắng Gmail đoán từ tin cũ
- `sales/handover-flow.js` (`applySlip`, `dropSlip`, cờ `gmailNguoi`), `sales/panel.js`. Gmail người dùng tự gõ hoặc chọn thì giữ. `copilot` 340 bài, 308 qua, 0 hỏng. GỘP đọc mã, chưa bấm thử trang giả.
- Đã sửa nốt chỗ GỘP nêu (SALES, cùng sáng 14/12): bấm "không phải khách này" thì gói cũng về như trước khi nhận phiếu (người dùng tự bấm gói khác thì giữ), và form được kiểm lại với Hồ sơ. Hàm chung `resetProfileCheck(flow)` còn bỏ luôn câu trả lời về muộn của lượt kiểm cũ.
- `prevId` không cần tìm lại khi Gmail đổi: `server/tao-ho-so.mjs` tìm khoá cũ theo hội thoại, mã ghi chú và `gmailTin` (GỘP đã đối chiếu mã máy chủ).
- `copilot` 341 bài, 309 qua, 0 hỏng. SALES đã bấm thử trang giả; GỘP đọc mã + chạy bài kiểm. Chưa thử Pancake thật.

### 14/12 trưa · Ghép phần máy chủ CSKH, đồng bộ sheet, tag Bảo lưu vào bản git (BÍ THƯ giao, thầy duyệt)

Đích: lấy bản git về, có khoá và dữ liệu, chạy `copilot/server` là CSKH đủ tính năng như máy chủ 8787. Chưa commit.

**File mới:** `server/viec-cskh.mjs`, `server/cau-rieng.mjs`, `server/hoi-han-het-han.mjs`, `server/tag-bao-luu.mjs` (giữ chế độ chỉ báo), `scripts/tu-chay/` (4 file), 7 bài kiểm: `viec-cskh`, `nhac-tra-bai`, `xac-nhan-nhac`, `tag-bao-luu`, `dong-bo-sheet`, `luat-goi`, `xung-ho`.

**Lấy trọn bản đang chạy** (đã so: phía git chưa ai sửa riêng các file này): `server/{nhac-tra-bai,gui-thu,xac-nhan-nhac}.mjs`, `lib/dau-hieu-nhac.mjs`, `scripts/ho-so/{nhac-tra-bai,quet-de-xuat-bao-luu,gia-han-pancake,tien-do-bai}.mjs`.

**Ghép từng chỗ:**
- `server/dong-bo-ho-so.mjs`: bản đang chạy, BỎ bước `docTagDHNen` (gọi `tag-dong-hanh.mjs`, sản phẩm mới chưa đưa lên git).
- `server/pancake.mjs`: mọi lượt đọc quá 30 giây thì bỏ và thử lại. Giữ nguyên `docTag`, `soClip` của Dũng.
- `server/phieu-danh-gia.mjs`: số tuần mỗi gói đọc từ `lib/luat-goi.mjs`.
- `server/server.mjs`: thêm `GET /api/viec-cskh`, `POST /api/ho-so/tai-sheet`, `batTagBaoLuu`, `batSoanTruoc`; 3 đường đồng bộ sheet ghi nhật ký khi không nhận file. Không đụng phần của Dũng.

**Đường gọi:** trước lượt này `copilot/server` chỉ thiếu 2 đường trên so với 8787. App Hồ sơ gọi `/api/suc-khoe`, `/api/nhac-tay`: có sẵn.

**Đã thay để không lộ dữ liệu thật:** mã khoá giả dạng A000xx (trùng mã thật) ⇒ A990xx; Gmail giả ⇒ `@example.com` (bài `viec-cskh`, `xung-ho`); lời kể chuyện riêng của một học viên ở đầu `hoi-han-het-han.mjs` ⇒ câu chung; tên nhân viên trong 2 chú thích `viec-cskh.mjs` và bài `nhac-tra-bai`; số phần cứng máy M1 trong `chi-may-*.sh` ⇒ đọc từ `~/.config/kimlanmusic/uuid-may-m1.txt` (chưa khai thì script không chạy gì). Bản `~/.local/bin` và `van-hanh/` đang chạy không đổi.

**Kiểm:** `npm test` trên máy này 416 bài: 382 đạt, 0 hỏng, 34 bỏ qua (chưa cài `openai`, không có `demo/`, thiếu kho lời thầy). Bản sao tạm có `openai`, khoá giả, `demo/`: 406 đạt, 0 hỏng, 10 bỏ qua. `viecCSKH()` hai cây trên cùng dữ liệu thật, 4 mốc ngày (61 / 40 / 58 / 26 việc): giống hệt. Máy chủ bật ở cổng 8931 trong bản sao, dữ liệu giả, chặn mạng: các đường mới trả đúng.

**Còn lệch với `van-hanh/copilot`, cố ý chưa ghép:** `server/lam-the.mjs`, `server/tho-quet.mjs`; `server/quet-dem.mjs` (nhóm K ưu tiên CSKH lúc quét đêm, CSKH vẫn đủ tính năng khi thiếu, chỉ là thẻ của người tới hạn không được làm trước); `prompts`, `ref-sua-bai`; `tag-dong-hanh`, `bo-cuoc-theo-bai`, `quet-chot-dong-hanh`; `xuat-hoa-don`, `ref-02-12`. Bài kiểm chưa mang sang: `tro-ly` (trang thử viết cho `content.js` cũ), `web-ho-so-cu-phap` (kiểm web cũ và Đồng hành), `tho-quet`.

**Cần làm ngoài `copilot/` thì bản git mới chạy đủ:**
- Máy chủ tìm `demo/` ở gốc kho (đăng nhập, đồng bộ sheet), trên git thư mục đó là `ban-goc/demo`. Thử trong bản sao: lối tắt `demo -> ban-goc/demo` ở gốc kho là bài kiểm và máy chủ tìm thấy. Chưa chạy thử một lượt đồng bộ sheet thật.
- `ban-goc/demo/ho-so-hoc-vien-thu.html` và `nap-ho-so-that.py` phải lên cùng lượt: bản trên git chưa có luật gói và dòng cảnh báo đồng bộ, có lối tắt mà thiếu 2 file này thì 3 bài kiểm hỏng.
- Đừng chạy `copilot/scripts/tu-chay/tu-chay.sh cai …` trên máy thầy: cùng nhãn với 4 chương trình đang chạy, nó sẽ đổi chúng sang cây git. Cũng đừng chạy hai máy chủ trên cùng dữ liệu: cả hai sẽ tự soạn câu riêng, tốn tiền AI gấp đôi.

### 14/12 tối · Bảo lưu ngay trong khung Trợ lý (thầy: "Để hành trình GV khỏi qua web bảo lưu")
- **Máy chủ** (hai cây giống nhau): `server/bao-luu-tro-ly.mjs` + `POST /api/bao-luu/{xem,thu,chot,sua,huy,giu}` (GV, CSKH, Quản lý đã đăng nhập khung). Gọi cửa riêng của app `/api/tro-ly/bao-luu/*` (Sở Xây dựng làm) bằng khoá chung + mã nhân sự của đúng người; không xin phiên app. Luật, ngày, câu báo lỗi đều của app.
- **Tiện ích**: thư mục `content/reservation/`, dùng chung GV và CSKH (CSKH thu gọn một dòng). Nút "Bảo lưu bên Hồ sơ học viên" của GV và "Bảo lưu →" của CSKH (`reservation-button.js`, `webThat`) đã bỏ. Thẻ học viên lấy ngày và đợt mới nhất từ app.
- **Câu chữ**: câu báo học viên lấy nguyên ở web (`ReservationsPage.tsx`). Câu hỏi khi học viên gửi bài lúc đang bảo lưu là NHÁP, chờ thầy duyệt (`buildHomeworkQuestion`).
- **Cần có trước khi dùng**: app 8000 chạy lại để có `/api/tro-ly/bao-luu/*`, máy chủ 8787 chạy lại, tải lại tiện ích. Số bản chưa tăng.
- **Kiểm**: `bao-luu-tro-ly` 12 bài, `extension-reservation` 15 bài; `copilot` 495 bài 461 qua 0 hỏng; `van-hanh` 294/294. Bấm thử trang giả nối mã app thật trên SQLite trong bộ nhớ, dữ liệu giả. Chưa thử Pancake thật.

### 15/12 rạng sáng · 0.6.5: Bảo lưu mở bất cứ lúc nào, hoàn tác 10 giây, ngày theo ngày/tháng/năm
- **Mở lúc nào cũng được** (thầy: học viên có khi chỉ báo nhà có tang, GV phải chủ động đề xuất hoặc bảo lưu ngay): nút "Bảo lưu" trên đầu khung GV và CSKH; đổi "Phiên này" sang Bảo lưu là phần Bảo lưu mở và cuộn tới. Hội thoại chưa nối được hồ sơ thì nói rõ, không im lặng.
- **Nhắc có tang, đang bệnh**: `readSeriousText`, `findSeriousEvent` (lời học viên, mục CẦN LƯU Ý mức cao, tang trong 60 ngày, bệnh trong 21 ngày). Chỉ nhắc, không tự mở, không tự lưu. Câu báo khi đó không có "^^", không hẹn vui.
- **"Hỏi học viên trước"**: điền câu đề xuất vào ô trả lời, chưa lưu gì (`buildProposal`, lấy ý từ câu GV đã nhắn thật).
- **Hoàn tác 10 giây**: bảo lưu lưu ngay, hiện "Đã cập nhật bảo lưu", vòng đếm chỉ là ân hạn. Hoàn tác = ghi thay đổi ngược lại.
- **Ô ngày**: mọi ô dùng `shared/date-field.js` (gõ 23/12 hoặc 23/12/2026, hoặc bấm lịch). Không dùng `<input type="date">` trần vì Chrome tiếng Anh hiện tháng trước ngày.

### 15/12 rạng sáng · 0.6.6: học từ ca thầy tự làm
- **Đáp lý do trước, báo ngày sau**: học viên xin nghỉ vì ôn thi, thầy nhắn hai câu về chuyện thi rồi mới gửi câu báo ngày. Câu máy điền nay có phần mở theo lý do (`readReason`, `buildOpening`): thi (nguyên chữ của thầy), công tác, đi chơi, bận việc. Không rõ lý do thì không thêm. Thầy đã duyệt chữ cả bốn câu (15/12).
- **Điền sẵn ngày học lại** khi học viên nói "tới ngày 23/12" (`readReturnDate`, 1 ngày duy nhất, trong 90 ngày). Người kiểm rồi mới Chốt.
- **Người nhà bệnh** tách khỏi học viên bệnh: "yên tâm lo việc gia đình" thay cho "yên tâm nghỉ ngơi".

### 15/12 rạng sáng · 0.6.8: nút 📅 dùng lịch tự vẽ
- Thầy bấm 📅 trên Pancake mà lịch không hiện: `showPicker()` chạy không báo lỗi nhưng lịch của Chrome không mở. Nay lịch vẽ trong `shared/date-field.js` (tiện ích) và `frontend/src/core/lib/lich.ts` (web: `OngNgay`, Đăng ký ca). Tuần từ thứ Hai, chữ Việt. Không dùng lại `showPicker` hay `<input type="date">`.

### 15/12 rạng sáng · 0.6.9: đang bảo lưu thì giấu ô tạo đợt mới
- Thầy: "giấu đi, nhưng để lại khả năng GV có thể bảo lưu nếu cần". Có đợt đang chạy, sắp tới hoặc chờ duyệt ⇒ chỉ hiện đợt đó + nút "Bảo lưu thêm đợt" (`isFormHidden`, `startAnotherPeriod`: đợt thêm bắt đầu từ ngày đợt cũ kết thúc). Học viên vừa xin thêm thì ô tự hiện.

### 15/12 · 0.7.0: checklist phân công trong ca
- Thầy: phân công GV ngay trong tiện ích, dạng checklist mỗi ca, thay tag và bot; tab "checklist - bối cảnh - soạn trả lời"; không được phân trùng. **Khung phân công giao Dũng**, đổi gì phải trình thầy; phần này chỉ là giao diện và tính năng.
- Máy chủ: `server/checklist.mjs` (sổ giao việc, một hội thoại một người giữ; tick khi thấy GV trả lời), `server/khung-phan-cong.mjs` (toàn bộ luật, thay file này là đổi khung), đường `/api/checklist/{xem,mo,thoat,nhan,nho,dung}`. Lịch trực lấy ở app Hồ sơ `GET /api/tro-ly/ca-truc` (web Đăng ký ca, chưa đủ người gửi thì đọc sheet tải mỗi sáng).
- Tiện ích: `content/checklist/*`; GV có tab Checklist, Sales và CSKH có nút Nhờ GV, Quản lý xem checklist từng người, trả lời ca GV hỏi, tạm dừng giao.
- **Mặc định là chế độ thử**: chỉ Quản lý thấy, không giao ai. Bật thật ở `data-private/checklist/che-do.json` (`{"che":"that","gv":["NS.."]}`). Bot Zalo còn giao cho ai thì không đưa người đó vào danh sách.
- Cần cả máy quét `scripts/ho-so/nhac-tra-bai.mjs --lap` đang chạy; dữ liệu cũ quá 15 phút thì máy ngừng giao thêm.

## 5. IT cần quyết

1. **Chạy máy chủ nào với 0.6.0.** Máy chủ trong kho thiếu `/api/viec-cskh` và logic Giãn 12/12; máy chủ VIBECODE thiếu `/api/so-thuoc` và `/api/van-hanh/*`. Khung không vỡ với bên nào, nhưng phải gộp máy chủ thì mới đủ tính năng.
2. **Tài khoản Google chủ sheet.** 0.5.25 ghi cứng Gmail chủ sheet trong `background.js` (sửa 06/12: thử tài khoản chủ trước, rồi `authuser` 0–3). Kho này lên GitHub nên 0.6.0 **không** ghi Gmail đó vào mã: đọc từ `chrome.storage.local` khoá `tk-chu-sheet`. Chưa đặt thì đồng bộ vẫn chạy như trước 06/12 (thử `authuser` 0–3), tức là có thể lại hụt tài khoản chủ. Đặt một lần trên máy chạy tiện ích: `chrome://extensions` → Trợ lý → "service worker" → Console → `chrome.storage.local.set({ "tk-chu-sheet": "<gmail chủ sheet>" })`. IT chọn: giữ cách này, hay làm ô nhập trong khung cho quản lý. 3 mã Google Sheet thì vẫn ghi ở `background/config.js` (đã có sẵn trong kho ở `copilot/apps-script/` và `copilot/server/van-hanh.mjs`).
3. **Đường dẫn web Hồ sơ** vẫn là bản thử trên máy `http://127.0.0.1:8765/Ho-so-hoc-vien-DU-LIEU-THAT.html` (giống 0.5.25). Khi có web thật thì đổi một chỗ ở `background/config.js` và mẫu trong `manifest.json`.
4. Danh sách mã thử khi chưa đăng nhập (`/api/ma-thu`) vẫn hiện như 0.5.25 (bản thử). Bản chính thức nên tắt ở máy chủ.
5. Trên máy đang có cả bản 0.3.32 (cũ) và 0.5.25 nạp song song thì hai khung cùng gắn `#tro-ly-sua-bai` và giẫm nhau; khi thử 0.6.0 nên tắt hai bản kia.
6. **Luật gói:** sau này nên cho tiện ích đọc thẳng `copilot/data/luat-goi.json` (ví dụ máy chủ trả qua một route) thay vì giữ bản chép `PACKAGE_DAYS` trong `content/shared/constants.js`. Khi gộp `data/luat-goi.json` sang kho này, `tests/luat-goi.test.mjs` bên VIBECODE cũng cần đổi chỗ nó đọc `NGAY_GOI` trong `extension/content.js` sang `PACKAGE_DAYS` trong `extension/content/shared/constants.js`.
