# Đối chiếu bản gốc và kế hoạch làm "y chang"

Cập nhật: 01/12/2026. Thầy đã chốt **hướng B**: giao diện làm bằng React (chia trang, chia thành phần, có điều hướng thật) nhưng **bám y chang bản gốc** về màu, bố cục, thứ tự tab, thứ tự khung và nút.

## 1. Bản gốc là bản mẫu chuẩn

| Bản gốc | File nguồn (trên máy thầy) |
|---|---|
| Hồ sơ học viên | `VIBECODE TEAM SB/demo/ho-so-hoc-vien-thu.html` (số liệu giả). Đây là bản mới nhất, luôn đối chiếu với file này |
| Đăng ký ca | `VIBECODE TEAM SB/demo/dang-ky-ca-mo-phong.html` (số liệu giả) |
| Tiện ích Trợ lý (Pancake) | `VIBECODE TEAM SB/copilot/extension/` |
| Máy chủ Trợ lý (cổng 8787) | `VIBECODE TEAM SB/copilot/server/` |

Bản chép trong kho: `ban-goc/demo/` (bản gốc), `ban-goc/docs/` và `ban-goc/*.md` (tài liệu cũ), `copilot/` (tiện ích và máy chủ Trợ lý). Thư mục cũ vẫn là nơi sửa bản gốc; chép lại vào kho bằng `./scripts/dong-bo-ban-goc.sh` (không chép Excel, CSV, PDF, dữ liệu riêng, file bí mật).

Nguyên tắc:

- Có chỗ nào bản mới khác bản gốc thì **bản gốc đúng**, trừ khi thầy chốt khác.
- **Thầy chốt khác (01/12): điện thoại không trang nào được trượt ngang.** Bản gốc bị ở 4 chỗ, bản mới đã sửa: hàng tab Đăng ký ca cuộn ngang bên trong và tự cuộn tới tab đang chọn (Hồ sơ cũng tự cuộn); dòng tên + "Đăng xuất" được xuống dòng; bóng chữ nút "i" hiện thành dải cuối màn hình; hàng nút trong form và lưới hai cột không phình quá màn hình (Cộng ngày hàng loạt, trang học viên). Đã đo ở khổ 360 và 375: mọi vai, mọi tab, 54 trang học viên thử đều vừa. Máy tính giữ y bản gốc.
- Mỗi màn hình làm xong phải chụp đặt cạnh bản gốc (cùng vai, cùng ngày, cùng cỡ màn hình) và so từng khung. Ảnh so sánh lưu ở `docs/so-sanh/`.
- Chỉ so trên **bản thử, số liệu giả**. Không đưa ảnh hay file có dữ liệu thật lên GitHub.
- Chép **bộ màu và CSS của bản gốc** (biến `--bg`, `--surface`, `--accent`, `--t-hoc`, `--t-bl`… cả sáng lẫn tối, font Be Vietnam Pro). Không dùng màu và kiểu mặc định của Mantine.

Ký hiệu trong các bảng dưới:

- ✅ bản mới đã có tính năng
- 🟡 có nhưng thiếu hoặc khác cách làm
- ❌ chưa có

Cột **Giao diện** cho biết đã giống bản gốc chưa. Từ 01/12/2026 mọi màn hình đã làm lại theo CSS gốc.

## 2. Hồ sơ học viên

**So CSS (02/12/2026):** 468 quy tắc của bản gốc đều có, giống từng dòng. Chỉ khác 4 lưới trên điện thoại (`minmax(0,1fr)` thay `1fr`), để không trang nào cuộn ngang như thầy chốt.

**So câu báo (02/12/2026):** 56 lần bản gốc hiện thông báo (toast), so nguyên câu kể cả phần ghép số. Sửa 2 câu: bỏ ngày cộng nay báo "Đã bỏ. Kết thúc khoá: …" (trước chỉ "Đã bỏ ngày cộng."), xoá đợt bảo lưu báo thêm "Kết thúc khoá: …" khi ngày kết thúc đổi. Còn lại khớp, trừ 3 câu có lý do: "Giai đoạn 1 chỉ để xem" (chế độ chỉ xem của bản thử), "Chưa có tiện ích Trợ lý: dấu hoàn thành… chỉ giữ tới khi tải lại" (bản mới lưu dấu trên máy chủ), và câu đổi Gmail không nhắc "khung Drive thật" (chưa nối Drive). Hai câu báo lỗi mã khoá của bản gốc không bao giờ hiện vì mã luôn do máy cấp.

**So chữ cả trang (01/12/2026):** 15 tab của 4 vai và trang 4 học viên, so từng dòng chữ giữa bản gốc và bản thử. Khớp hết; chỗ lệch chỉ do số liệu: hồ sơ thêm / xoá lúc thử, và mấy thứ bản gốc tự bịa khi chạy số liệu giả (số điện thoại 0900…, dòng "CSKH nhắc" trong Dòng thời gian, việc cũ coi như đã nhắc). Với dữ liệu thật bản gốc không bịa những thứ này, bản mới làm giống bản gốc lúc chạy dữ liệu thật.

### 2.1 Khung chung (mọi tab)

| Thành phần trong bản gốc | Tính năng | Giao diện | Ghi chú |
|---|---|---|---|
| Thanh trên: "HỒ SƠ HỌC VIÊN" | ✅ | ✅ | |
| Nút đổi vai CSKH · GV · Quản lý · Sales (chỉ Quản lý thấy) | ✅ | ✅ | Ngay trên thanh như bản gốc |
| Đổi ngày ‹ Thứ… › + "về hôm nay" | ✅ | ✅ | |
| Ảnh đại diện GV (DiceBear, chọn ở Đăng ký ca) | ✅ | ✅ | Dùng chung ava đã chọn ở Đăng ký ca |
| Link "Đăng ký ca →" | ✅ | ✅ | Chỉ hiện với người có vai ở Đăng ký ca; sang bên kia không phải nhập mã lại |
| Đăng xuất | ✅ | ✅ | |
| Dải THÔNG BÁO (đỏ = gấp, vàng = thường, dùng chung với Đăng ký ca) | ✅ | ✅ | Như bản gốc: chưa nối nhóm Zalo quản lý (chờ thầy) |
| Hàng tab dạng viên, có số đếm, tên đúng gốc | ✅ | ✅ | Dưới dải thông báo như bản gốc |
| Ô tìm học viên (mã, tên, Gmail, SĐT từ 6 số) | ✅ | ✅ | Trong trang như bản gốc |
| Nút nổi "Hỏi nhanh" (phím `/`) | ✅ | ✅ | Chép nguyên câu chữ bản gốc. Bản gốc đếm ngay trong trình duyệt; bản mới đếm ở máy chủ của web này (`backend/app/ho_so/bot.py`, vẫn chạy trên máy, không AI). So 01/12: 45 câu × 4 vai, chữ trả lời khớp (chỉ lệch số đếm do hồ sơ thêm lúc thử). Bản gốc lỗi với vai Sales (không có gợi ý riêng nên khung chào và câu không hiểu báo "Có lỗi khi tra"); bản mới dùng gợi ý của CSKH |
| Đăng nhập mã 6 số, sai 5 lần khoá 15 phút | ✅ | ✅ | Một mã, một phiên dùng chung cho cả Hồ sơ và Đăng ký ca. Lần sai thứ 5 khoá ngay: ô nhập và nút Vào mờ, "Thử lại sau m:ss" đếm ngược từng giây, hết giờ tự mở lại (cả hai màn, 01/12) |
| Toast báo nhỏ | ✅ | ✅ | |

Thứ tự tab theo vai (giữ đúng như bản gốc):

| Vai | Tab |
|---|---|
| CSKH | Việc hôm nay · Tổng quan · Hồ sơ mới / Gia hạn · Học viên |
| GV | Hồ sơ mới / Gia hạn · Bảo lưu · Học viên |
| Sales | Hồ sơ mới / Gia hạn · Học viên |
| Quản lý | Chờ duyệt · Cộng ngày hàng loạt · Hồ sơ mới / Gia hạn · Học viên · Tổng quan · Nhân sự & mã |


### 2.2 Việc hôm nay (CSKH)

**Giao diện: đã làm lại y bản gốc** (1/12/2026, so cạnh bản thử cùng số liệu giả: chữ từng mục khớp, tin gửi tiện ích khớp từng ký tự).

| Bản gốc | Tính năng | Ghi chú |
|---|---|---|
| Ô tìm học viên, kết quả hiện ngay dưới | ✅ | |
| Hàng thẻ mục: Còn tồn · Nhắc kích hoạt · Nhắc học · Sắp hết hạn · Hết hạn hôm nay · Hết bảo lưu · Nhắc trả bài · Video gỡ/cấp; bấm thẻ nào chỉ hiện mục đó | ✅ | Giữ mục đang chọn khi rời tab rồi quay lại |
| Thứ tự việc theo thứ tự hồ sơ trong sheet | ✅ | Máy chủ thôi xếp lại theo tên |
| Dòng việc: tên (bấm xem hồ sơ), nút Pancake, mã · gói, đèn, "Để lại hôm nay" | ✅ | |
| Soạn tin ngay trong dòng: phím tắt, xưng hô (nhớ cho lần sau), kiểu A/B/C, Chép tin, Mở Pancake chép tên / Chép tin & mở hội thoại | ✅ | |
| Đã nhắc · Đánh dấu hoàn thành (không bắt buộc) · Hoàn tác · "tự đánh dấu" viền đứt, chấm vàng khi máy chưa thấy tin | ✅ | Hoàn tác chỉ cho dấu bấm tay; dấu "đã nhắc" lấy từ sheet không có nút (bản gốc có nhưng chỉ xoá tạm trong trình duyệt) |
| Kết quả gia hạn dưới việc nhắc hết hạn đã xong | ✅ | |
| Chú thích đèn "Máy đọc Pancake ngày…" | ✅ | Hiện khi có dữ liệu đèn của Trợ lý |
| Quản lý: "Tự đánh dấu hoàn thành, máy chưa thấy tin" | ✅ | |
| "Ngày bảo lưu sai? Sửa" → mở sẵn form sửa đợt trong hồ sơ | ✅ | |
| Chép danh sách tên của một nhóm | ✅ | |
| Đang chờ kích hoạt (đếm ngược 6 tháng) · Đã quá hạn 6 tháng · Đếm ngược 7 ngày | ✅ | |
| Quyền xem video: Máy gỡ / Máy cấp hôm nay, Chép Gmail, Giữ lại / Không cấp, Hoàn tác, Không gỡ N người | ✅ | Chưa nối Drive thật (như bản gốc) |
| Hôm nay hết việc · "Xem việc ngày mai →" | ✅ | Nút ngày mai chỉ hiện khi được đổi ngày |
| **Nhắc trả bài**: Cần xem tay / An toàn, máy tự đọc câu gốc, 6 tin cuối, Câu riêng, Câu gợi ý, Để mai, Tạm ngưng 14 ngày, Ngưng nhắc, Mở khoá, Chốt lượt | ✅ | Danh sách đọc file nhac-tra-bai.json của Trợ lý qua máy chủ; mọi việc ghi đi qua tiện ích (tin nhac-tb) như bản gốc. Mới thử bằng file giả + tiện ích giả |
| **Liên hệ qua Gmail** (Nhắc trả bài): Chuyển Gmail, máy gợi ý người không mở đọc tin; Soạn thư / Soạn thư nhắc lại, khung "Từ thayminhpiano → Tới …" sửa được tiêu đề và nội dung, Duyệt lần 1 (khoá ô, cảnh báo), Duyệt lần 2 · Gửi thư (bấm được sau 2,5 giây), Sửa lại, Huỷ; học viên trả lời thư lên đầu; Đã liên lạc lại | ✅ | Thầy chốt 01/12. Thư đi qua tiện ích (tin gui-thu) tới máy chủ Trợ lý, máy chủ gửi bằng Apps Script; web không tự gửi. Trợ lý chưa nối Apps Script thì giữ cách cũ: Mở Gmail + Đã gửi. Mới thử bằng file giả + tiện ích giả (không gửi thư thật) |
| Gửi danh sách việc CSKH sang tiện ích (20 giây/lần) | 🟡 | Chưa kèm ảnh phiếu đánh giá: tiện ích hiện chỉ nhận ảnh từ địa chỉ bản gốc `8765`. Làm khi chuyển tiện ích sang bản mới |
| Phiếu đánh giá dưới việc nhắc lần 2 (ảnh xem trước, Chép ảnh, PDF; chưa có thì "tạo ngày …") | ✅ | Đọc `phieu/ds.json` máy chủ Trợ lý viết; ảnh tải qua máy chủ có kiểm mã đăng nhập |
| Đèn xanh Nhắc 1 "Máy thấy tin Nhắc 1 ngày …" (từ phiếu đánh giá) | ✅ | |

### 2.3 Tổng quan

**Giao diện: đã làm lại y bản gốc** (1/12/2026, so cạnh bản thử: bốn bảng, chữ và cách đếm khớp; số chỉ lệch đúng mấy hồ sơ đã thêm / xoá khi thử).

| Bản gốc | Tính năng | Ghi chú |
|---|---|---|
| Hôm nay: Đăng ký mới · Gia hạn · Bắt đầu học · Hết hạn hôm nay, chia theo gói | ✅ | |
| Hết hạn trong 7 ngày tới (chỉ người đang học), dòng "Cả 7 ngày" | ✅ | |
| Tháng này (tới hôm nay): Đăng ký mới · Gia hạn | ✅ | |
| Theo trạng thái (đếm theo hồ sơ, như sheet), dòng "Tất cả hồ sơ" | ✅ | |
| Bấm một dòng → hiện tên ngay dưới, bấm tên mở trang học viên | ✅ | Hiện đủ tên như bản gốc ("Đã hết hạn" không mở) |

### 2.4 Hồ sơ mới / Gia hạn

**Giao diện: đã làm lại y bản gốc** (1/12/2026, so cạnh bản thử cùng số liệu giả: chữ khớp từng chữ, kể cả xem trước và câu báo lỗi).

| Bản gốc | Tính năng | Ghi chú |
|---|---|---|
| Loại: Đăng ký lần đầu / Gia hạn; tìm và chọn hồ sơ cũ, nút Đổi | ✅ | |
| Các ô: tên FB, Gmail, họ tên, SĐT, gói, khoá, lộ trình, mã khoá máy cấp, ngày đăng ký, ngày bắt đầu (ô ngày + nút nhanh) | ✅ | |
| Chữ đỏ chỉ hiện ở ô đã gõ, hoặc sau lần bấm Lưu đầu tiên; "Còn ô chưa đúng, xem chữ đỏ." | ✅ | |
| Xem trước: trạng thái, ngày kết thúc, cách tính, số ngày học, gợi ý nhắc, dòng ghi chú Pancake (Chép) | ✅ | |
| Gmail trùng → "Chuyển sang Gia hạn" (điền sẵn từ hồ sơ cũ) | ✅ | |
| Mở từ nút "Gia hạn" trên trang học viên | ✅ | |
| Hồ sơ mới (15 hồ sơ gần nhất, "vừa nhập" lên đầu) | ✅ | |
| Thiếu mã khoá trên Pancake (Sales, Quản lý) + "Mở Pancake" / "Tìm trên Pancake" (báo tiện ích chờ mã) | ✅ | |
| **Điền từ Pancake** (Sales bấm trên Pancake, form tự điền; Sales đã Chốt thì tự lưu và báo về Pancake) | ✅ | Thử bằng tin giả; chưa thử với tiện ích thật |
| Lưu xong gửi mã khoá và ghi chú về khung Trợ lý | ✅ | Chưa thử với tiện ích thật |
| "Đã nhập trong bản thử" + nút Xoá | 🟡 | Bản mới hiện "Đã nhập lúc này", không có nút Xoá: xoá hồ sơ đi qua "Xoá hồ sơ" trong trang học viên (quản lý duyệt) |

### 2.5 Bảo lưu (GV)

**Giao diện: đã làm lại y bản gốc** (1/12/2026, so cạnh bản thử cùng số liệu giả và cùng tin mẫu: chữ khớp từng chữ ở danh sách đề xuất, form, phần tính ngày, tin báo học viên và câu báo sau khi chốt).

| Bản gốc | Tính năng | Ghi chú |
|---|---|---|
| Ô "Tìm học viên cần bảo lưu", chọn rồi "Đổi học viên" | ✅ | Nút "Thử nhanh" chỉ có trong bản thử, bản thật không có |
| Cột Thông tin: trạng thái, kết thúc khoá, thanh "Đã bảo lưu x/90", bảng các đợt (🔒 đã chốt) | ✅ | |
| Đợt bảo lưu mới: Từ ngày (Hôm nay · Ngày mai · Thứ Hai tới), Số ngày ↔ Đến ngày tự tính | ✅ | |
| Báo lỗi: trùng đợt, sau ngày hết hạn, ngày đã qua, vượt 90 ngày (ghi lý do, "Gửi quản lý duyệt") | ✅ | Máy chủ kiểm tra, câu y bản gốc |
| Gói không bảo lưu / chưa kích hoạt / đã hẹn ngày / hết hạn → khung đỏ, không có form | ✅ | |
| Tin báo học viên "Câu GV hay dùng", đổi xưng hô (nhớ cho lần sau), "Mở Pancake, chép tên" | ✅ | |
| "Chốt & chép tin gửi học viên" | ✅ | |
| Đề xuất từ Pancake: Xin bảo lưu · Chuyện lớn · Có thể cần · GV đã báo · Không bảo lưu được · Đã bỏ qua; "+N tin khác"; Bảo lưu · Mở Pancake · Bỏ qua · Hiện lại | ✅ | Tự đọc lại mỗi phút. Học viên đã có đợt mới thì ẩn |
| Bấm "Bảo lưu" ở đề xuất → hiện "Lý do từ Pancake" trên form | ✅ | |
| Mở từ nút "Bảo lưu" ở trang học viên | ✅ | |
| GV bấm "Bảo lưu" trên khung Trợ lý ở Pancake → mở đúng học viên, có lý do | ✅ | Quản lý tự đổi sang vai GV; vai khác mở trang học viên. Thử bằng tin giả; chưa thử với tiện ích thật |

### 2.6 Học viên (danh sách)

**Giao diện: đã làm lại y bản gốc** (1/12/2026, so ảnh cạnh bản thử cùng số liệu giả: khớp từng con số).

| Bản gốc | Tính năng | Ghi chú |
|---|---|---|
| Hàng nút lọc theo trạng thái, có số đếm (Tất cả, Đang học, Sắp hết hạn…) | ✅ | |
| Tìm · lọc gói (Mọi gói/20W/12W/8W) · lọc khoá · sắp xếp | ✅ | Khoá chuẩn đứng trước như bản gốc. Tên A–Z xếp theo tiếng Việt như bản gốc: Đ sau D, Ă/Â sau A, rồi tới dấu thanh (sửa 01/12) |
| Tỉ lệ gia hạn (rê chuột xem cách tính) | ✅ | |
| Bảng: học viên, gói, trạng thái, kết thúc, còn lại, bảo lưu; trên điện thoại gộp thành một dòng | ✅ | |
| Xem thêm (40 dòng một lần) · Bỏ lọc, xem tất cả | ✅ | |
| Giữ bộ lọc khi mở học viên rồi quay lại | ✅ | |

### 2.7 Trang một học viên

**Đã làm lại y bản gốc**, cả bố cục lẫn 4 form sửa nằm ngay trong trang (1/12/2026, đã thử lưu từng form trên bản số liệu giả).
Ô ngày (`components/OngNgay.tsx`: gõ 28/11 hay 2811, nút 📅, nút nhanh, dòng "Thứ Ba · ngày mai") và ô số ngày (7, 10, 14…) làm một lần, dùng lại cho Hồ sơ mới và Bảo lưu.

| Bản gốc | Tính năng | Ghi chú |
|---|---|---|
| Đầu trang: tên, nút Pancake, trạng thái, Gmail, xưng hô, quyền xem video, SĐT (Chép số), Quay lại | ✅ | |
| Hàng nút: Đổi Gmail · Bảo lưu (GV) · Gia hạn · + Cộng ngày (QL) · Sửa hồ sơ / Điền ngày bắt đầu · Ghi chú | ✅ | Nút Bảo lưu đưa sang tab Bảo lưu, chọn sẵn học viên khi làm lại tab đó |
| 3 thẻ: Gói hiện tại · Kết thúc · Đã đăng ký | ✅ | |
| Các lần đăng ký, bảng Ngày cộng thêm, đề nghị chờ duyệt (Sửa / Thu hồi) | ✅ | |
| Dòng thời gian (đợt bảo lưu vẽ thành khoảng) | ✅ | |
| Tiến độ học | ✅ | |
| Ghi chú + Thêm | ✅ | |
| Bảng đợt bảo lưu, thanh hạn mức 45/90, Xoá đợt (form trong bảng) | ✅ | |
| Sửa hồ sơ · Điền ngày bắt đầu học (form trong trang), dòng gợi ý "Sheet Sales: … / Pancake tự nhận ra: …" dưới ô SĐT | ✅ | |
| Sửa đợt bảo lưu (form trong bảng, số ngày ăn khớp với ngày) | ✅ | |
| + Cộng ngày học (QL cộng thẳng, vai khác gửi đề nghị), cảnh báo đề nghị đang chờ, form trong trang | ✅ | |
| Đổi Gmail (form trong trang, lịch sử các lần đổi) | ✅ | |
| Đổi Gmail **chạy thật trên Drive** (Quản lý: Xem trước, Chạy thật trên Drive) | ✅ | Như bản gốc: đợt thử, chỉ Gmail trong danh sách thử; đi qua tiện ích và máy chủ Trợ lý. Mới thử bằng tiện ích giả |
| Xoá hồ sơ thành đề nghị xoá (nằm trong form Sửa hồ sơ) | ✅ | |
| Phiếu đánh giá trong hộp Tiến độ | ✅ | |
| Thẻ học viên gửi sang Pancake (lưu xong gửi thẻ mới của đúng người đó; xoá hồ sơ thì bỏ thẻ) | ✅ | Mới thử bằng tiện ích giả |

### 2.8 Chờ duyệt (Quản lý)

**Giao diện: đã làm lại y bản gốc** (1/12/2026, so cạnh bản thử với cùng các đề nghị giả: chữ khớp từng chữ, kể cả câu báo sau khi duyệt và tin báo học viên).

| Bản gốc | Tính năng | Ghi chú |
|---|---|---|
| Đề nghị xoá hồ sơ: Duyệt xoá / Không duyệt, các dòng cảnh báo đỏ | ✅ | |
| Vừa duyệt: tin báo học viên sửa được, Chép tin, Mở Pancake chép tên, Ẩn | ✅ | Giữ lại khi đổi tab, mất khi tải lại trang (như bản gốc) |
| Đề nghị cộng ngày: Duyệt / Không duyệt kèm lý do | ✅ | |
| Xin bảo lưu quá 90 ngày: Duyệt / Không duyệt kèm lý do | ✅ | |
| Đã bảo lưu quá 90 ngày | ✅ | |

### 2.9 Cộng ngày hàng loạt (Quản lý)

**Giao diện: đã làm lại y bản gốc** (1/12/2026, so cạnh bản thử: chữ khớp từng chữ ở xem trước, nút, câu báo sau khi cộng và hoàn tác).

| Bản gốc | Tính năng | Ghi chú |
|---|---|---|
| Loại (Nghỉ lễ · Bảo trì · Đền bù · Tặng thêm), số ngày, lý do (câu ví dụ theo loại) | ✅ | |
| Cộng cho ai: đang học trong khoảng ngày (chọn gói, bỏ qua người bảo lưu suốt khoảng) hoặc dán mã khoá | ✅ | |
| Xem trước: số học viên, ngày kết thúc cũ → mới, "Xem thêm"; báo trùng lý do, mã không thấy, chưa kích hoạt | ✅ | Thứ tự theo sheet như bản gốc |
| "Cộng 3 ngày cho N học viên" (không hỏi lại) | ✅ | |
| Đã cộng hàng loạt: Hoàn tác | ✅ | Bản gốc chỉ nhớ trong lần mở trang; bản mới nhớ luôn, hoàn tác lúc nào cũng được |

### 2.10 Nhân sự & mã (Quản lý)

**Giao diện: đã làm lại y bản gốc** (1/12/2026, so cạnh bản thử: bảng, chữ, hỏi lại trên dòng, câu báo khớp).

| Bản gốc | Tính năng | Ghi chú |
|---|---|---|
| Bảng: Mã NS · Tên (ava) · Hồ sơ học viên · Đăng ký ca · Mã đăng nhập | ✅ | |
| Cấp mã mới: hỏi lại ngay trên dòng, xong hiện mã mới + Chép | ✅ | Đăng ký ca dùng chung bảng nhân sự và mã này (tab Mã đăng nhập của Đăng ký ca cũng cấp mã ở đây) |
| Nút "Hiện mã" (xem mã của mọi người) | 🟡 cố ý | Máy chỉ giữ mã đã mã hoá cho an toàn, nên không xem lại được mã cũ. Ai quên mã thì cấp mã mới; mã mới hiện một lần ở dòng vừa cấp |

## 3. Cầu nối với tiện ích Trợ lý

Bản gốc nói chuyện với tiện ích bằng tin nhắn trong trang (`window.postMessage`). Tiện ích 0.5.9 chạy trên cả `127.0.0.1:3000` (bản mới) lẫn `8765` (bản gốc).

| Tin nhắn | Việc | Bản mới |
|---|---|---|
| `hoi-tro-ly` / `tro-ly-co` | Hỏi xem có tiện ích không | ✅ |
| `xin-tu-pancake`, `tu-pancake` | Nhận thông tin học viên từ Pancake để điền form | ✅ (`tu-pancake-moi` là tin riêng bên trong tiện ích) |
| `ve-pancake`, `ho-so-tu-luu` | Lưu xong, gửi mã và ghi chú về Pancake | ✅ |
| `the-hv`, `the-hv-xoa`, `xem-hv` | Thẻ học viên trên Pancake, mở một học viên | ✅ |
| `cho-ma` | Khoá chưa có mã, nhắc điền trên Pancake | ✅ |
| `nhac-tb` / `nhac-tb-kq` | Nhắc trả bài và đánh dấu nhắc tay | ✅ |
| `viec-cskh` | Gửi danh sách việc CSKH | ✅ (chưa kèm ảnh phiếu, xem 2.2) |
| `quyen-video` / `quyen-video-kq` | Cấp hoặc gỡ quyền xem video trên Drive | ✅ |
| `phieu-luong` / `phieu-luong-kq` | Phiếu lương (Đăng ký ca) | ✅ |

Cách làm: khối riêng `frontend/src/core/tro-ly/` (kênh nói chuyện) và `frontend/src/ho-so/tro-ly/` (việc của Hồ sơ) giữ **đúng tên và nội dung tin nhắn** như bản gốc, để tiện ích không phải sửa.

Còn lại, làm lúc chuyển hẳn sang bản mới (sửa ở thư mục cũ `VIBECODE TEAM SB/copilot`, thầy tải lại tiện ích):

- `background.js` vẫn mở bản gốc `8765` khi bấm từ Pancake. Đổi sang `3000` khi team bắt đầu dùng bản mới.
- Ảnh phiếu đánh giá trong khung CSKH (`lay-anh`, lọc ảnh trong `nhan-ho-so.js`) chỉ nhận địa chỉ `8765`.
- Mới thử với tiện ích giả trong trình duyệt; chưa thử với tiện ích thật trên Pancake.

## 4. Đăng ký ca

Đây là một công cụ lớn ngang Hồ sơ học viên: khoảng 2.200 dòng code, có cả tính lương. Đã nằm trong cùng web với Hồ sơ (địa chỉ `/dang-ky-ca`), dùng chung bảng nhân sự, mã, phiên đăng nhập và dải thông báo. CSS gốc chép nguyên (`frontend/src/dang-ky-ca/ca.css`), chỉ gắn khi đang mở Đăng ký ca.

| Vai | Tab (theo đúng thứ tự gốc) |
|---|---|
| GV | Đăng ký · Lịch làm · Kết quả |
| Quản lý | Độ phủ · Đổi giờ · Lịch làm · Kết quả đội · Vi phạm · Cấp bậc · Thẩm quyền · Mã đăng nhập · Nhật ký |

**So mã (02/12/2026):** CSS khớp bản gốc từng quy tắc. Trong `goc/may.js`, 97 hàm trùng tên bản gốc thì 88 hàm giống y từng ký tự. 9 hàm khác đều là chỗ nối: ghi lên máy chủ thay vì lưu trong trình duyệt (tăng ca, ghi chú), đổi được tuần, React vẽ thanh trên và tab, GV chỉ nhận khoản thưởng phát hiện của mình, "Kỳ xếp sau" thầy chốt.

**So chữ (01/12/2026):** 9 tab của Quản lý, từng dòng chữ cố định (bỏ tên, số). Khớp; chỉ lệch do tuần thử đã chốt, sổ cái đã nạp, và hai chỗ đã ghi dưới đây (không có "Hiện mã", Check trình độ tắt sẵn).

| Phần trong bản gốc | Bản mới | Ghi chú |
|---|---|---|
| Thanh trên: tên, tab, tuần ‹ ›, ava + tên, "Hồ sơ học viên →", Đăng xuất | ✅ | Nút tuần đi được qua các tuần (bản gốc chỉ có tuần 30/11) |
| Đăng nhập mã 6 số, gõ đủ là vào | ✅ | Bỏ ô "Bản thử: mã của từng người" |
| Đăng ký: lưới kéo chọn như bảng tính, chọn cả ca, phím mũi tên, Ctrl+Z, chép lịch tuần trước, xoá hết | ✅ | Đang chọn thì tự lưu nháp lên máy chủ |
| Gửi / khoá bảng / Điều chỉnh / Huỷ điều chỉnh, đếm ngược hạn 20:00 Chủ Nhật, gửi trễ | ✅ | Tuần nhận đăng ký = tuần bắt đầu Thứ Hai sắp tới |
| Bảng tóm tắt giờ, hệ số x1.0 / x1.5 / x2.0, mốc 30h | ✅ | |
| Sau khi chốt: xin đổi giờ, sửa / rút yêu cầu, xem kết quả duyệt | ✅ | |
| Độ phủ: bảng nhiệt, bấm ô xem ai trực + ai phụ trách check, thêm GV tăng ca, chốt lịch tuần | ✅ | |
| Đổi giờ: duyệt / từ chối, hệ số cho giờ thêm, đã xử lý | ✅ | |
| Thẩm quyền tác vụ + lượt check trình độ | ✅ | Lúc đầu Check trình độ tắt cho mọi người (bản gốc bật sẵn 5 người theo sheet tháng 11) |
| Mã đăng nhập | ✅ | Không có "Hiện mã": máy chủ chỉ giữ mã đã mã hoá, mã chỉ hiện lúc vừa cấp |
| Nhật ký | ✅ | Đọc nhật ký chung (đăng nhập, cấp mã, mọi việc Đăng ký ca) |
| Lịch làm: Của tôi (Hôm nay / Ngày mai), Cả đội, ghi chú từng giờ, ghi chú đã xoá | ✅ | Ghi chú lưu trên máy chủ |
| Kết quả / Kết quả đội: thu nhập ngày, thưởng giờ tuần, thu nhập khác, khấu trừ, ghi nhận tuần, nhận xét, sổ cái, phiếu lương, xuất Excel / PDF | ✅ | Số giờ, WU, sổ cái nạp bằng `backend/scripts/nap_ca.py` (thay `nap-ca-that.py`, `nap-so-cai.py`). Chưa nạp thì dùng số giả như bản gốc. "Mỗi GV 1 file" vẫn cần tiện ích Trợ lý như bản gốc |
| Vi phạm: ghi, gỡ, GV thấy khoản trừ, người phát hiện được cộng | ✅ | GV không thấy ai phát hiện (máy chủ không gửi) |
| Cấp bậc theo quý + dải nhắc bắt buộc + số đếm trên tab | ✅ | Đã thử Xếp lần đầu và Chốt quý (01/12). Sửa lỗi ngày trong Lịch sử hiện lùi một ngày (máy chủ trả ngày theo giờ Việt Nam, trang đọc theo UTC). **Thầy chốt khác (01/12):** "Kỳ xếp sau mở ngày …" lấy quý kế tiếp chưa chốt (bản gốc chốt sớm Quý 1 trong tháng 12 vẫn ghi 01/12; bản mới ghi 01/03) |
| Chọn ava (DiceBear) | ✅ | Lưu trên máy chủ, hiện cả bên Hồ sơ |
| Hỏi nhanh riêng (phím `/`, tăng ca bằng câu lệnh) | ✅ | |
| Nốt nhạc trôi | ✅ | |
| Đọc sheet Đăng ký ca thật | ✅ | Nạp từ file .xlsx tải về (`nap_ca.py --lich` điền lịch cho tuần chưa ai đăng ký trên web). Chưa ghi ngược lên sheet |

## 5. Thứ tự làm

Mỗi bước xong khi: đủ tính năng như các bảng trên, ảnh so sánh khớp bản gốc, và thầy xem duyệt. Trong suốt quá trình, team vẫn dùng bản gốc.

1. **Bộ màu và khung chung.** Chép biến màu và CSS gốc, làm lại thanh trên, dải thông báo, hàng tab, đăng nhập, tên tab đúng gốc. Phần này mọi màn hình đều dùng nên làm trước.
2. **Từng tab của Hồ sơ học viên**, theo thứ tự: Học viên + trang một học viên → Việc hôm nay → Hồ sơ mới / Gia hạn → Bảo lưu → Chờ duyệt → Cộng ngày → Tổng quan → Nhân sự. Mỗi tab làm giống giao diện gốc, rồi bù các dòng ❌/🟡. **Xong cả 9 tab ngày 1/12/2026** (so cạnh bản thử cùng số liệu giả). Còn chờ thầy xem duyệt.
3. **Cầu nối tiện ích Trợ lý** (mục 3). **Đủ các tin nhắn** (1/12/2026); còn đổi địa chỉ trong tiện ích lúc chuyển hẳn.
4. **Hỏi nhanh.** Xong 1/12/2026.
5. **Đăng ký ca** (mục 4), dùng chung nhân sự, đăng nhập, ảnh đại diện. **Đủ mọi tab** (1/12/2026): Lịch làm, Kết quả, Vi phạm, Cấp bậc chép nguyên mã bản gốc (`frontend/src/dang-ky-ca/goc/may.js`), dữ liệu lấy từ máy chủ.
6. **Chuyển hẳn:** nạp sheet lần cuối, từ đó chỉ sửa trên web.

## 6. Việc cần chốt

- **Cả team vào bằng cách nào?** Bản mới hiện chỉ chạy trên máy này (`127.0.0.1`). Cần một máy chủ chung, hoặc mở trong mạng nội bộ. Tiện ích cũng phải trỏ tới địa chỉ đó.
- **Đồng bộ sheet lúc 7 giờ sáng.** Hiện tiện ích tải sheet Google mỗi sáng rồi dựng lại bản gốc, nghĩa là sheet đang là nơi giữ dữ liệu chuẩn. Khi chuyển hẳn thì tắt đồng bộ này, nếu không sheet sẽ ghi đè những gì sửa trên web. Lúc đó dùng WebSocket để ai lưu thì màn hình của người khác cập nhật ngay.
- **Mã đăng nhập chung.** Đăng ký ca đã dùng chung mã với Hồ sơ. Lúc cho team dùng thì cấp lại mã một lần cho cả hai (mã ở bản gốc Đăng ký ca khác mã ở đây).
- **Bản gốc vẫn đang được sửa.** Thầy thêm gì vào bản gốc thì ghi lại để bổ sung vào bảng này, hoặc từ nay sửa thẳng trên bản mới.
