# Trợ lý Sửa Bài: Đặc tả kỹ thuật v0.1 (bản thử nghiệm "Demo 3")

> Ngày: 17/11/2026 · Đơn vị: Thầy Minh Piano / Kim Lân Music · Gửi IT để rà soát chéo (cross-check)
> Tình trạng: **bản thử nội bộ**, chạy trên **một máy Mac của quản lý**, một người dùng. **Chưa** dùng cho GV, chưa production.

---

## 1. Tool làm gì (một đoạn)
Tiện ích Chrome hiển thị khung **"Trợ lý"** ở cột phải trang `pancake.vn` (chỗ khu Đơn hàng). Khi GV mở một hội thoại học viên, Trợ lý:
1. đọc lịch sử chat của học viên đó qua **API công khai của Pancake (chỉ đọc)**;
2. nhờ AI tóm tắt thành **thẻ bối cảnh**: xưng hô, bài đang tập, lần sửa trước, lỗi cũ, chuyện cần lưu ý, phân loại phiên. Mỗi dòng kèm câu gốc làm căn cứ;
3. cho GV **hỏi nhanh** về học viên;
4. GV điền form (kết quả bài, khen, lỗi, cần tập, hẹn) → AI **viết nháp** thành bong bóng chat → code kiểm tra → GV bấm **Chèn** để chữ vào ô soạn tin của Pancake.

**Tool không bao giờ tự gửi tin**, không đổi tag, không đánh dấu đọc/chưa đọc, không ghi gì lên Pancake.

## 2. Phạm vi bản v0.1
| Có | Không / chưa |
|---|---|
| Page lớn (Page sửa bài) | Page nhỏ (Check trình độ) |
| Form soạn cho phiên có **Sửa bài** | Form cho 6 tác vụ còn lại |
| Chạy trên 1 máy, máy chủ nghe `127.0.0.1` | Nhiều GV, đăng nhập, phân quyền |
| Đọc Pancake | Ghi Pancake, gửi tin |
| Quy tắc lấy từ văn kiện đã ban hành (Framework chấm đạt, Sổ tay chấm Sửa bài v0.9, Quy cách phân loại case V1.0, SOP tổng quan) | SOP chi tiết từng tác vụ: **chưa ban hành, tool cố ý không mã hoá** |

## 3. Kiến trúc
```
┌──────────────── Chrome của GV ────────────────┐        ┌──────── Máy chủ Trợ lý (Node.js, 127.0.0.1:8787) ────────┐
│ pancake.vn (trang của Pancake, không sửa)     │        │ server/server.mjs   HTTP API nội bộ                        │
│ + extension/content.js  (khung Trợ lý,        │  msg   │ server/pancake.mjs  đọc tin nhắn Pancake (chỉ đọc)          │
│   Shadow DOM, position:fixed đè khu Đơn hàng) │──────► │ server/prompts.mjs  câu lệnh AI + kiểm tra bằng code        │
│ + extension/background.js (service worker:    │        │ lib/ai.mjs          gọi AI, đếm chi phí, chặn chi theo ngày │
│   cầu nối fetch tới 127.0.0.1)                │ ◄───── │ data-private/       thẻ bối cảnh đã lưu (có dữ liệu cá nhân)│
└───────────────────────────────────────────────┘        └──────────┬───────────────────────────┬────────────────────┘
                                                                    │ HTTPS (token page)        │ HTTPS (API key)
                                                         Pancake Public API (pages.fm)    Nhà cung cấp AI tương thích OpenAI
                                                                                          (hiện qua bên trung gian, AI_BASE_URL)
```
- **Token Pancake và API key chỉ nằm ở máy chủ** (file `bi-mat.local.env`). Tiện ích không giữ bí mật nào.
- Tiện ích không gọi thẳng máy chủ từ trang Pancake. Nó nhắn cho service worker, service worker mới `fetch` tới `127.0.0.1:8787`. Nhờ vậy không vướng CORS, và trang Pancake không chạm được vào máy chủ.

## 4. Sơ đồ bản đồ file
| File | Vai trò |
|---|---|
| `extension/manifest.json` | MV3; `content_scripts` chỉ cho `https://pancake.vn/*`; `host_permissions` chỉ `http://127.0.0.1:8787/*` |
| `extension/content.js` | Nhận biết hội thoại đang mở, vẽ khung, form, chèn chữ vào ô soạn tin |
| `extension/background.js` | Cầu nối tới máy chủ, gắn header `X-Tro-Ly: 1` |
| `server/server.mjs` | API nội bộ, bộ nhớ đệm thẻ, ghép kết quả AI với kết quả kiểm bằng code |
| `server/pancake.mjs` | Gọi Pancake: lấy ≤240 tin gần nhất, ~2 lượt/giây, thử lại khi 429/5xx, che token khi báo lỗi |
| `server/prompts.mjs` | Câu lệnh tóm tắt / hỏi / viết; xưng hô bằng code; tách buổi sửa bằng code; kiểm tra nháp; đọc JSON |
| `lib/ai.mjs` | Đọc cấu hình, gọi AI (Responses API, tự lùi về Chat Completions), tính tiền, chặn chi theo ngày |
| `scripts/*.mjs` | Công cụ dev: kiểm tra token, key, danh sách model, thử máy chủ, đối chiếu thẻ, đếm founder corpus (chỉ metadata) |
| `bi-mat.example.env` | Mẫu cấu hình, **không có giá trị bí mật** |

## 5. API nội bộ (máy chủ)
Mọi request phải có header `X-Tro-Ly: 1`; thiếu thì trả 403. `OPTIONS` (preflight) luôn trả 403, nên trang web lạ trên trình duyệt không gọi được.

| Method | Đường dẫn | Vào | Ra |
|---|---|---|---|
| GET | `/api/suc-khoe` | | `{ok, model, page}` |
| GET | `/api/hoi-thoai/:convId/the[?doc_lai=1]` | `convId` = `pageId_psid` | `{card, nguon{mN:{t,vai,text}}, soTin, latestId, tinMoiNhat, ai{model,usd,giay}, tuBoNho?}` |
| POST | `/api/hoi-thoai/:convId/hoi` | `{cauHoi}` | `{traLoi, nguon}` |
| POST | `/api/hoi-thoai/:convId/viet` | `{form:{tacVu, flow 0-2, khen, loiCu[{ten,trangThai}], loiMoi, canTap, extra, ghiChu, hen 1-5}}` | `{bubbles[], kiemTra[[bool, mô tả]]}` |

`convId` phải bắt đầu bằng `PANCAKE_PAGE_LON_ID + "_"`, nếu không trả 400.

## 6. Logic chính
**6.1 Đọc tin nhắn** (`pancake.mjs`)
- `GET /public_api/v1/pages/{pageId}/conversations/{convId}/messages?current_count=0,30,60…`, mỗi lần 30 tin (mới → cũ), dừng ở 240 tin.
- Người gửi là **GV** nếu `from.uid` có giá trị hoặc `from.id == pageId`; còn lại là học viên.
- `inserted_at` là **UTC không có múi giờ** (đã xác minh thật) ⇒ cộng 7 giờ để hiển thị.
- Media: `attachments[].type` (video/photo/sticker) → đánh dấu `[clip]`. Tool **không tải, không xem video**.

**6.2 Thẻ bối cảnh** (`server.mjs` + `prompts.mjs`)
- AI nhận 160 tin cuối (mã ngắn m1…mN) + **3 buổi sửa gần nhất do code tách** (tin HV có clip → chuỗi trả lời GV ngay sau). Model trả JSON theo mẫu cố định.
- **Code ghi đè AI** ở 3 chỗ dễ sai:
  1. **Xưng hô**: đếm cách *thầy gọi* học viên trong 40 tin GV gần nhất (em/chị/anh/cô/chú/mẹ/ba…). Nam/nữ khi thầy gọi "em" lấy từ hồ sơ Pancake. Không đủ căn cứ thì ghi "AI đoán, thầy kiểm tra lại".
  2. **"Chưa có yêu cầu mới"** khi tin cuối là của GV.
  3. Mỗi mục trên thẻ gắn mã tin nguồn; giao diện hiện câu gốc khi bấm.
- Lưu đệm: thẻ ghi vào `data-private/the-boi-canh/<convId>.json` theo `latestId`. Nếu chưa có tin mới thì trả ngay, không gọi AI. Tin nhắn thô giữ trong RAM 2 phút, **không ghi đĩa**.

**6.3 Viết nháp**
- Câu lệnh gồm: giọng Thầy Minh (mô tả), quy tắc cứng (xưng hô, viết tắt theo tệp, 2–5 bong bóng, chỉ khen điều GV nhập, không khẳng định nguyên nhân như đã xem video, không bịa số lần tập/BPM/Gallery, không hứa quyền lợi, tối đa 3 lỗi, hẹn đúng ngày), chuyện cần lưu ý, và form của GV.
- **Kiểm tra bằng code** (`kiemTra`): gọi đúng xưng hô · có ngày hẹn · không có "N lần"/BPM bất thường · không có từ hứa vượt quyền · 2–5 bong bóng.
- **Chưa có ref mẫu giọng thật.** Giọng hiện chỉ dựa trên mô tả.

**6.4 Chèn vào ô soạn tin** (`content.js`)
`textarea#replyBoxComposer` là ô do React điều khiển ⇒ dùng setter gốc `HTMLTextAreaElement.prototype.value` + phát sự kiện `input`. Không phát phím Enter, không bấm nút gửi.

**6.5 Gắn vào trang Pancake** (`content.js`)
- Hội thoại đang mở: `.conversation-list-item.selected` → `closest('div[id]')`, `id` khớp `/^\d+_\d+$/`.
- Khung **không chèn vào cây DOM của Pancake**. Nó là phần tử con của `<body>`, `position:fixed` đặt theo toạ độ `.info-view__wrapper > .order-list`, `z-index:20`. Khu Đơn hàng được ẩn bằng một thẻ `<style>` riêng (có nút hiện lại).
- Kiểm tra định kỳ 700 ms, không dùng MutationObserver. Cột phải bị ẩn (cửa sổ hẹp) thì chuyển sang nút nổi.

## 7. AI và chi phí
| Việc | Model hiện dùng | Effort | Chi phí đo thật (theo giá OpenAI) |
|---|---|---|---|
| Thẻ bối cảnh | `gpt-6.1-sol` | medium | ~$0,025 / học viên (lần đầu); mở lại $0 |
| Viết nháp | `gpt-6.1-sol` | medium | ~$0,01–0,02 / lần |
| Hỏi nhanh | `gpt-6-luna` | low | < $0,001 / câu |

- Đổi model hoặc effort trong `bi-mat.local.env`, không cần sửa code.
- **Chặn chi theo ngày** phía máy (`AI_GIOI_HAN_NGAY_USD`, mặc định $2), sổ chi ở `data-private/chi-tieu-ai.json`. Model không có trong bảng giá được tính theo giá cao nhất.
- Gọi AI với `store:false`. Giá thật phụ thuộc bảng giá của bên trung gian.

## 8. Bảo mật và dữ liệu cá nhân

| Hạng mục | Hiện trạng | Rủi ro / đề nghị IT xem |
|---|---|---|
| Token Pancake | Chỉ trong `bi-mat.local.env` (quyền 600), không vào code, log che token | Token **không hết hạn**, lộ là đọc được toàn bộ tin nhắn page ⇒ cần quy trình tạo lại token |
| API key AI | Như trên | Key mua qua **bên trung gian** ⇒ hội thoại học viên đi qua máy chủ bên thứ ba trước khi tới OpenAI |
| Máy chủ nội bộ | Chỉ nghe `127.0.0.1`; header `X-Tro-Ly`; chặn preflight | Chưa có xác thực theo người dùng; tiến trình khác trên cùng máy vẫn gọi được |
| Dữ liệu lưu đĩa | `data-private/` chứa thẻ bối cảnh (tên bài, chuyện sức khoẻ…), danh sách hội thoại, sổ chi | Không mã hoá, không thời hạn xoá ⇒ cần chính sách lưu/xoá |
| Gửi sang AI | Tối đa 160 tin gần nhất của học viên đang mở | Chưa ẩn danh trước khi gửi |
| Ghi Pancake | Không có đường nào ghi | |

## 9. Hạn chế và rủi ro đã biết
1. Phụ thuộc **selector giao diện Pancake** (mục 6.5). Pancake đổi giao diện thì phần nhận hội thoại và chèn chữ có thể hỏng, nhưng không ảnh hưởng Pancake.
2. **Phân loại phiên, lỗi cũ, chuyện cần lưu ý** là phán đoán của AI, có thể sai. Đã thấy và sửa 2 lỗi bằng code (xưng hô, lỗi của bài đã xong). Cần đo trên nhiều hội thoại hơn.
3. Chỉ đọc 240 tin gần nhất. Với học viên lâu năm, chuyện cũ hơn không được xét.
4. **Không có bộ test tự động.** Hiện mới có script thử tay (`scripts/thu-may-chu.mjs`, `doi-chieu-the.mjs`).
5. Chưa biết **cấp bậc GV** ⇒ chưa áp hard gate theo Junior/Senior của Framework.
6. Giọng văn **chưa có ref mẫu**.
7. Máy chủ chạy tay trên một Mac; tắt máy là tắt Trợ lý.
8. Ghi chú vận hành: sự cố "không phát được video" ngày 17/11 đã xác minh **không do tool**. Nguyên nhân là máy chủ video Facebook trả 503 cho một mạng internet; đổi mạng thì xem được.

## 10. Chạy thử
```
# Node.js ≥ 20
cd copilot
npm install
cp bi-mat.example.env bi-mat.local.env   # rồi điền token/key
npm run kiem-tra-token
npm run kiem-tra-ai
npm run chay                             # máy chủ ở 127.0.0.1:8787
# Chrome → chrome://extensions → Developer mode → Load unpacked → chọn folder extension/
```

## 11. Đề nghị IT rà soát
- [ ] Cách lưu và xoay vòng token Pancake, API key; có nên dùng keychain hay secret manager thay file.
- [ ] Việc dùng **bên trung gian** cho AI: điều khoản dữ liệu, có nên chuyển sang key OpenAI trực tiếp.
- [ ] Bảo vệ API nội bộ khi lên máy chủ thật: xác thực theo GV, HTTPS, rate limit.
- [ ] Chính sách lưu và xoá `data-private/`, có cần mã hoá không.
- [ ] Rủi ro tiện ích đọc DOM / chèn chữ vào Pancake: điều khoản sử dụng Pancake, độ bền selector.
- [ ] Kế hoạch đưa máy chủ lên cloud, đóng gói tiện ích qua Chrome Web Store (không công khai).
- [ ] Bổ sung test tự động trên dữ liệu giả lập.

## 12. Tài liệu đi kèm trong gói
`docs/PANCAKE_DOM_NOTES.md` (khảo sát cấu trúc trang) · `docs/PANCAKE_FEASIBILITY_SPIKE.md` (kết quả thử API) · `docs/COPILOT_PANEL_SPEC_v0.1.md` (đặc tả giao diện) · `HUONG_DAN_CHAY_THU.md`.
