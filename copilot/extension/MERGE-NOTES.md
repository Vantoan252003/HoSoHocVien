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
| Khung **Sales**: Gửi tài liệu / Gia hạn, nút Chốt (Hồ sơ tự lưu ngầm, ghi chú + tin tự điền sẵn lần lượt), video, hạn kích hoạt | `/api/hoi-thoai/:id/ho-so`; storage `gc:<conv>`, `hsl:<conv>`; tin `mo-ho-so` (`ngam`) | `content/sales/panel.js` (vẽ + nút), `content/sales/handover-flow.js` (trạng thái, theo dõi gửi), `content/sales/templates.js` (hàm thuần: mẫu tin GTL/TXN, ngày gói, hạn kích hoạt) |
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

## 5. IT cần quyết

1. **Chạy máy chủ nào với 0.6.0.** Máy chủ trong kho thiếu `/api/viec-cskh` và logic Giãn 12/12; máy chủ VIBECODE thiếu `/api/so-thuoc` và `/api/van-hanh/*`. Khung không vỡ với bên nào, nhưng phải gộp máy chủ thì mới đủ tính năng.
2. **Tài khoản Google chủ sheet.** 0.5.25 ghi cứng Gmail chủ sheet trong `background.js` (sửa 06/12: thử tài khoản chủ trước, rồi `authuser` 0–3). Kho này lên GitHub nên 0.6.0 **không** ghi Gmail đó vào mã: đọc từ `chrome.storage.local` khoá `tk-chu-sheet`. Chưa đặt thì đồng bộ vẫn chạy như trước 06/12 (thử `authuser` 0–3), tức là có thể lại hụt tài khoản chủ. Đặt một lần trên máy chạy tiện ích: `chrome://extensions` → Trợ lý → "service worker" → Console → `chrome.storage.local.set({ "tk-chu-sheet": "<gmail chủ sheet>" })`. IT chọn: giữ cách này, hay làm ô nhập trong khung cho quản lý. 3 mã Google Sheet thì vẫn ghi ở `background/config.js` (đã có sẵn trong kho ở `copilot/apps-script/` và `copilot/server/van-hanh.mjs`).
3. **Đường dẫn web Hồ sơ** vẫn là bản thử trên máy `http://127.0.0.1:8765/Ho-so-hoc-vien-DU-LIEU-THAT.html` (giống 0.5.25). Khi có web thật thì đổi một chỗ ở `background/config.js` và mẫu trong `manifest.json`.
4. Danh sách mã thử khi chưa đăng nhập (`/api/ma-thu`) vẫn hiện như 0.5.25 (bản thử). Bản chính thức nên tắt ở máy chủ.
5. Trên máy đang có cả bản 0.3.32 (cũ) và 0.5.25 nạp song song thì hai khung cùng gắn `#tro-ly-sua-bai` và giẫm nhau; khi thử 0.6.0 nên tắt hai bản kia.
6. **Luật gói:** sau này nên cho tiện ích đọc thẳng `copilot/data/luat-goi.json` (ví dụ máy chủ trả qua một route) thay vì giữ bản chép `PACKAGE_DAYS` trong `content/shared/constants.js`. Khi gộp `data/luat-goi.json` sang kho này, `tests/luat-goi.test.mjs` bên VIBECODE cũng cần đổi chỗ nó đọc `NGAY_GOI` trong `extension/content.js` sang `PACKAGE_DAYS` trong `extension/content/shared/constants.js`.
