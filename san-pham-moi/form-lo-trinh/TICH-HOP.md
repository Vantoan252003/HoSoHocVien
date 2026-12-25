# Form "Vài câu để soạn lộ trình riêng": hướng dẫn tích hợp vào app học viên

Phiên bản form: `2026-12-25.2` (hằng `PHIEN_BAN_FORM` trong `index.html`).
Thầy Minh đã duyệt nội dung và giao diện. **Chữ, thứ tự câu và giao diện không sửa phía app.** Cần đổi thì báo bên thầy; bên thầy sửa rồi đưa bản mới lên đúng thư mục này.

## 1. Gói gồm gì

```
san-pham-moi/form-lo-trinh/
  index.html        # toàn bộ form: HTML + CSS + JS thuần, một tệp, không build, không thư viện ngoài
  nhac-mau/         # 84 tệp âm thanh AAC (.m4a) dùng cho nút nghe thử và phím đàn
  TICH-HOP.md       # tệp này
```

- Không gọi mạng ra ngoài: không font web, không CDN, không analytics. Chạy offline được.
- Mọi đường dẫn âm thanh là đường dẫn tương đối (`nhac-mau/...`). Giữ nguyên cấu trúc thư mục khi đóng vào app.
- `index.html` khoảng 112 KB, `nhac-mau/` khoảng 15 MB.
- Form không tải hết nhạc một lúc: tới câu dòng nhạc chỉ tải trước 15 đoạn (khoảng 2,7 MB), bấm nghe thì tải trước đoạn kế tiếp.
- Đây là bản dọn để giao app: đã bỏ trang xem nội bộ của thầy, ghi chú soạn thảo và dữ liệu mẫu. Bản làm việc gốc nằm ngoài git.

## 2. Cách nhúng (đề xuất)

Cách nhanh nhất, giữ đúng bản thầy duyệt: **mở `index.html` trong WebView** (Flutter `webview_flutter` hoặc `flutter_inappwebview`).

**Phải phục vụ qua http(s), không mở bằng `file://`.** Form dùng `fetch()` để nạp trước âm thanh và `AudioContext.decodeAudioData()` cho phím đàn bấm được. Trên Android, `fetch` tới `file://` bị chặn. Chọn một trong ba cách:
1. Đưa thư mục lên server/CDN tĩnh và mở bằng URL https. Đơn giản nhất, cập nhật form không cần ra bản app mới.
2. Đóng vào asset của app và phục vụ qua localhost trong app: `InAppLocalhostServer` của `flutter_inappwebview`, hoặc `WebViewAssetLoader` trên Android (`https://appassets.androidplatform.net/...`).
3. Nếu bắt buộc dùng `loadFlutterAsset`: phải bật cho phép truy cập tệp (`allowFileAccessFromFileURLs` trên Android). Không khuyến nghị.

Cấu hình WebView cần có:
- Bật JavaScript.
- iOS: `allowsInlineMediaPlayback: true`. Âm thanh chỉ phát khi người dùng chạm nút, nên không cần tắt `mediaPlaybackRequiresUserGesture`.
- Form tự co theo màn hình (`viewport-fit=cover`) và đã thử ở bề ngang 375–390 px. Safe area: nên để WebView nằm trong `SafeArea`, vì form không tự đệm notch.
- Form không dùng `localStorage` hay cookie. Đóng WebView giữa chừng là mất câu đã điền. Nếu cần giữ lại thì báo bên thầy.

## 3. Lấy kết quả khi học viên bấm "Gửi cho thầy"

Form **không tự gửi mạng**. Ở câu cuối, khi học viên bấm "Gửi cho thầy", form gọi `guiKetQua()` **đúng một lần** và phát kết quả qua cả ba đường dưới đây. App nghe đường nào cũng được:

| Đường | Phía app làm gì |
|---|---|
| `window.FormLoTrinh.postMessage(<chuỗi JSON>)` | `webview_flutter`: `addJavaScriptChannel('FormLoTrinh', onMessageReceived: ...)`, rồi `jsonDecode(message.message)` |
| `window.flutter_inappwebview.callHandler("formLoTrinhXong", <object>)` | `flutter_inappwebview`: `addJavaScriptHandler(handlerName: 'formLoTrinhXong', callback: (args) => args[0])` |
| `window` phát `CustomEvent("form-lo-trinh:xong", {detail: <object>})` | Khi nhúng dạng web (iframe, web app) |

Sau khi gọi xong, form hiện trang "Cảm ơn bạn đã chia sẻ". **App lo phần gửi lên API**, theo đúng ý anh đã nói ngày 21/12: dữ liệu đi kèm API confirm. App lo luôn việc gửi lại khi mất mạng và việc gắn mã học viên, mã gói. Form không biết học viên là ai.

### 3.1 Khung JSON

```json
{
  "phien_ban_form": "2026-12-25.2",
  "gui_luc": "2027-01-05T13:02:11.000Z",
  "tra_loi": { "...": "mục 4" },
  "hanh_vi": { "...": "mục 5" }
}
```

## 4. `tra_loi`: từng khoá

Câu nào cũng bắt buộc, trừ chỗ ghi "không bắt buộc". Nút "Tiếp tục" chỉ sáng khi đủ, nên app không cần kiểm lại logic, chỉ cần kiểm kiểu dữ liệu. Chuỗi rỗng `""` hay mảng rỗng `[]` nghĩa là không chọn hoặc câu không hiện.

| Câu | Khoá | Kiểu | Giá trị |
|---|---|---|---|
| 1. Nếu đàn được như ý… | `muon` | string[] 1–3 | `dem` `tudan` `thugian` `doc` `nghe` `baiban` `thanhca` `tang` `con` |
| 2. Vì sao học piano | `lydo` | string[] 1–2 | `lai` `tri` `mo` `nho` `viec` `kynang` `khac` |
| | `lyKhac` | string | chữ tự gõ khi chọn `khac` |
| 3. Bài từng ước đàn được | `bai` | string[3] | tên bài hoặc link, ô trống = `""` |
| | `tgBai` | string | tác giả hoặc ca sĩ của `bai[0]`, không bắt buộc |
| | `baiThem` | string[] (≥2, tối đa 20) | ô "Bài khác", mỗi phần tử một bài |
| | `tgThem` | string[] | tác giả hoặc ca sĩ, cùng chỉ số với `baiThem` (`tgThem[i]` ứng với `baiThem[i]`), không bắt buộc; có thể ngắn hơn `baiThem`, thiếu thì coi là `""` |
| | `tacGia` | string[] | tác giả, nghệ sĩ chọn nhanh |
| | `chuaNghi` | `""` \| `"co"` | "Chưa nghĩ ra, để thầy gợi ý" |
| | `coDip` | `"khong"` \| `"co"` | "Có ngày nào bạn muốn đàn được một bài không?" |
| | `dip` | string | tên dịp, khi `coDip="co"` |
| | `ngayDip` | `"YYYY-MM-DD"` | ngày của dịp |
| 4. Dòng nhạc | `thich` | string[] 1–3 | tên dòng nhạc, nguyên chữ hiển thị (15 dòng, danh sách dưới bảng), hoặc `khac` |
| | `nhacKhac` | string | "Dòng nhạc bạn thích" tự gõ |
| | `ghet` | `"khong"` \| `"co"` | có dòng KHÔNG muốn tập không |
| | `khong` | string | dòng KHÔNG muốn tập (một dòng, nguyên tên hiển thị) |
| 5. Cây đàn | `dan` | `"du"` \| `"thieuPedal"` \| `"it"` | 88 phím có pedal / 88 phím chưa pedal / ít hơn 88 phím |
| 6. Buổi tập | `gio` | string[] | `sang` `trua` `chieu` `toi` `khuya` |
| | `traBai` | string[] | buổi gửi clip: `sang` `trua` `chieu` `toi` `khuya`, hoặc `lien` = ngay sau khi tập xong |
| 7. Bận trong 6 tháng | `ban` | `"khong"` \| `"co"` | |
| | `thang` | string[] | `"1"`…`"6"` = tháng thứ mấy tính từ lúc bắt đầu |
| | `viec` | string | bận việc gì |
| 8. 3 tháng nữa nhìn lại | `ba` | string | `nep` `bai` `tin` `doc` `nen` |
| | `lo` | string | `bo` `nang` `cham` `ban` `tay` `khong` |
| 9. Tay | `tay` | string[] | `khong` `dau` `nho` `chan` `run` `mong` `khac` |
| | `tayKhac` | string | chỗ khác, tự gõ |
| 10. Nhịp tập | `ngayTap` | `"1"`…`"7"` | số ngày tập mỗi tuần. Từ `2026-12-22.2` không điền sẵn: ba khoá nhịp tập bắt đầu là `""`, khách phải tự chọn đủ cả ba và tích lời hứa mới qua được câu này |
| | `lanTap` | `"1"`…`"3"` | số lần ngồi mỗi ngày |
| | `phutTap` | `"15"` `"20"` `"30"` `"45"` `"60"` `"90"` `"120"` | phút mỗi lần |
| | `lich` | string | "Lịch của bạn", **không bắt buộc** |
| | `hen` | boolean | đã tích lời hứa |
| | `henDoi` | boolean | cờ nội bộ của câu lời hứa |
| 11. Ngày sinh | `sinh` | `"YYYY-MM-DD"` | bắt buộc |
| | `cung` | string | cung hoàng đạo, form tự tính từ `sinh` |
| 12. Màu | `mau` | string | `duong` `la` `do` `vang` `tim` `nau` `xam` `den` |
| 13. Cách sửa bài | `loi` | string | `khat` `hoa` `de` |
| 14. Điều mong nhất ở thầy | `can` | string | `bai` `lotrinh` `nhip` |
| 15. Trước khi bắt đầu | `hieu` | string[] | `["xep"]` khi học viên đã "Đồng ý" (bắt buộc, xác nhận 2 bước) |
| | `hieuNgay` | `"YYYY-MM-DD"` | ngày học viên bấm "Đồng ý" (giờ máy học viên). Có từ bản đầu, tài liệu trước ghi sót |

**15 dòng nhạc** (giá trị của `thich` và `khong`): `Tiền cổ điển & Cổ điển`, `Lãng mạn & Ấn tượng`, `Bán cổ điển`, `Nhạc nhẹ hiện đại không lời`, `Nhạc phim (OST)`, `Nhạc Ghibli`, `Nhạc Anime`, `Nhạc review phim`, `Nhạc thánh ca`, `Nhạc Indie & Ballad Việt (V-Pop)`, `Nhạc Ballad & OST Trung (C-Pop)`, `Nhạc thập niên 60–80 (Thế Giới)`, `Nhạc Trịnh Công Sơn`, `Nhạc trữ tình / nhạc vàng Việt Nam`, `Nhạc Âu Mỹ đương đại`.

**Khoá luôn rỗng** (có trong object vì giữ khung cũ, không câu nào ghi): `phut` `ngay` `ngayDan` `tam` `tenBai` `tcHoc` `tcVap` `tcXong` `mEI` `mSN` `mTF` `mJP` `tu` `kho2` `kt` `ket`. Lưu thì cứ lưu, đừng dựa vào. Bản sau có thể bỏ.

Mã giá trị (`dem`, `thu`…) là khoá ổn định. Chữ hiển thị có thể đổi. **Lưu mã, không lưu chữ.** Ngoại lệ là `thich`: lưu nguyên tên dòng nhạc.

## 5. `hanh_vi`: số liệu thô lúc điền

Thầy chốt 21/12: chỉ thu số liệu thô, **không gắn nhãn tính cách, không suy luận** từ phần này. Cách đọc số liệu thầy sẽ chốt sau.

| Khoá | Kiểu | Nghĩa |
|---|---|---|
| `batDau` | number (ms epoch) | lúc vào câu 1 |
| `gui` | number (ms epoch) | lúc tới trang cảm ơn |
| `giay` | `{ [bước]: ms }` | thời gian ở mỗi bước (bước 1 = câu 1, có tính trang giữa) |
| `vao` | `{ [bước]: số lần }` | số lần mở mỗi bước, lớn hơn 1 là quay lại |
| `doi` | `{ [bước]: số lần }` | số lần đổi lựa chọn đã chọn |
| `lui` | number | số lần bấm "Quay lại" |
| `nghe` | `{ [tên dòng nhạc]: số lần }` | bấm nghe thử nhạc, đếm theo dòng nhạc (cùng tên với `thich`), không đếm theo từng bài |
| `nhipDau` | `[ngày, lần, phút]` \| null | nhịp tập lúc mở câu nhịp tập lần đầu. Từ `2026-12-22.2` không còn điền sẵn nên thường là `["","",""]`, trừ khi khách quay lại câu này |
| `nhipDoi` | number | số lần bấm đổi một trong ba lựa chọn nhịp tập (lần chọn đầu cũng tính) |
| `nhipVao` | number (ms epoch) | lúc mở câu nhịp tập lần đầu, 0 nếu chưa tới |
| `henSau` | ms \| null | thời gian từ lúc mở câu nhịp tới lúc tích lời hứa |
| `boHen` | number | số lần bỏ tích lời hứa |
| `buocTruoc`, `luc` | number | biến chạy nội bộ, bỏ qua |

## 6. Dữ liệu không hỏi trong form

Form cố ý không hỏi **giới tính, tuổi, trình độ đầu vào, gói** (xem thư ngày 21/12 "4 dữ liệu tiền tố"). App ghép mấy dữ liệu này từ hồ sơ học viên khi gửi lên API. Tuổi có thể tính từ `tra_loi.sinh`.

## 7. Thử nhanh

1. Phục vụ thư mục: `cd san-pham-moi/form-lo-trinh && python3 -m http.server 8080`, rồi mở `http://<ip-máy>:8080/` trong WebView hoặc trình duyệt điện thoại.
2. Điền hết, bấm "Gửi cho thầy". Trong console trình duyệt thử nghe trước:
   `addEventListener("form-lo-trinh:xong", e => console.log(e.detail))`
3. Phải ra một object có `phien_ban_form`, `gui_luc`, `tra_loi` (55 khoá), `hanh_vi`.

## 8. Cập nhật về sau

- Bên thầy sửa form thì thay nguyên thư mục này trên git và tăng `PHIEN_BAN_FORM`.
- Lưu `phien_ban_form` cùng mỗi bản ghi để biết câu trả lời ứng với bản form nào.
- Cần thêm điểm móc (truyền sẵn tên học viên vào, lưu nháp giữa chừng, đổi chữ nút cuối…) thì báo bên thầy, đừng sửa thẳng `index.html`.

## 9. Nhật ký thay đổi

- `2026-12-22`: bản đầu (commit 579bf85, 902a102).
- `2026-12-22.2`: sửa sau khi cho người thật điền thử.
  - `muon`: bỏ giá trị `yeu`.
  - `lydo`: bỏ `thu` và `kem` vì trùng ý câu 1; `nho`, `viec` đổi chữ hiển thị, mã giữ nguyên.
  - Câu 3: thêm `tgBai`, `tgThem` (tác giả hoặc ca sĩ của từng bài), đổi chữ câu hỏi dịp. Khoá `coDip`, `dip`, `ngayDip` giữ nguyên.
  - Câu 10: bỏ điền sẵn `ngayTap`, `lanTap`, `phutTap` (giá trị đầu là `""`).
  - Câu 14: đổi chữ câu hỏi và chữ ba lựa chọn, mã `bai` `lotrinh` `nhip` giữ nguyên.
  - `tra_loi` từ 52 lên 54 khoá. Bản ghi cũ không có `tgBai`, `tgThem` thì coi là rỗng.
- `2026-12-25`: nhạc nghe thử cho mọi dòng nhạc.
  - Câu 4: 15 dòng đều có đoạn nghe thử (83 đoạn, mỗi đoạn khoảng 15 giây). `nhac-mau/` từ 29 lên 107 tệp.
  - `thich`, `khong`: thêm giá trị mới `"Nhạc phim (OST)"`. 14 tên cũ giữ nguyên.
  - Câu 3: ô nhập bài đổi giao diện dạng thẻ. Khoá và kiểu dữ liệu giữ nguyên.
  - Tải trước nhạc: chỉ đoạn sắp phát của mỗi dòng, không tải hết.
  - `tra_loi` không đổi khoá. Sửa tài liệu: đúng ra là 55 khoá, bản trước ghi 54 vì sót `hieuNgay`; `hanh_vi.nghe` đếm theo tên dòng nhạc.
- `2026-12-25.2`: bỏ khối phát nhạc "Sau 24 tuần (6 tháng), bạn có thể đàn được như thế này" ở câu 10.
  - Câu 10: chọn đủ ba mục thì hiện tổng giờ mỗi tuần và Lời hứa. Điều kiện qua câu giữ nguyên.
  - Câu 4: giữ nguyên nút nghe thử. Dòng "Nhạc review phim" thêm chú thích.
  - Xoá thư mục `nhac-mau/bai-mau/` (23 tệp). `nhac-mau/` còn 84 tệp.
  - `tra_loi`, `hanh_vi` và ba kênh nhận kết quả không đổi.
