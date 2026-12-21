# KHO TIN CHUNG — bản thiết kế (ban Kho tin chung, 13/12/2026)

> **TRẠNG THÁI 13/12: DỪNG Ở MỐC C, CHỜ THẦY.** Lệnh thầy: "tạm thời M1 unreachable, chờ tôi về với M1 rồi tính. Việc này bảo lưu".
> - Mã giữ như hiện tại, bài kiểm 9/9 đạt.
> - KHÔNG chạy đọc toàn bộ Pancake. Launchd M3 chưa nạp. Bản cài M1 nằm sẵn ở iCloud `doi-may/kho-tin/`, chưa dán.
> - Mở lại thì làm từ mục 6, bước 4.


Thầy duyệt 11/12 chủ trương **"một lượt đọc, nhiều việc"** (kế hoạch 15/12, mục 4C.8). Kho tin cất nguyên văn lịch sử chat Pancake của học viên. Mỗi hội thoại chỉ đọc trọn **một lần**. Sau đó máy chỉ lấy thêm tin mới, và tin mới cũng vào kho. Mọi việc lấy tin từ kho, không tự đọc Pancake nữa.

## 1. Số đo (13/12, chỉ đọc danh sách, không đọc tin)

| | Hội thoại | Tin | Ghi chú |
|---|---|---|---|
| Page lớn, tất cả | 95.913 (59.370 tin nhắn + 36.501 bình luận) | 5,25 triệu | 1.621 lượt gọi để đếm, 20 phút |
| **Page lớn, học viên** (có hồ sơ hoặc mang tag HỌC VIÊN) | **5.196** | **2,33 triệu** | Đang học 1.623 hội thoại (757.000 tin); bảo lưu / mới hết hạn / tag HV 1.122 (544.000); cũ hơn 2.451 (1,02 triệu) |
| Page nhỏ | hơn 50.000 (dừng đếm) | – | Chỉ 2 học viên có hồ sơ ở page nhỏ |
| **Zalo** | **1.884** | **103.000** | |

- Một hội thoại học viên có trung vị 317 tin, 90% dưới 939 tin, dài nhất 8.421 tin.
- Mỗi ngày chỉ khoảng 700 hội thoại page lớn có thay đổi, trong đó khoảng 600 là học viên.
- Ngày 22/11 có thao tác hàng loạt chạm 37.000 hội thoại.

**Phạm vi cất:**
- Page lớn: hội thoại của học viên (có hồ sơ, hoặc mang tag HỌC VIÊN), 5.196 hội thoại. Khách chưa thành học viên thì không cất. Sales có bộ đọc riêng theo ngoại lệ thầy duyệt 12/12.
- Page nhỏ: chỉ học viên có hồ sơ, vì page này rất đông.
- Zalo: lấy hết, vì ít.
- Học viên mới có hồ sơ thì sáng hôm sau tự vào phạm vi. Phạm vi M3 dựng mỗi sáng từ hồ sơ, rồi chép sang M1.

**Tốc độ Pancake:**
- Mỗi lượt gọi trả 30 tin (đọc tin) hoặc 60 hội thoại (danh sách). Một lượt mất khoảng 0,45 giây (trung vị), 0,6 giây (95%).
- Pancake chặn tạm (lỗi 429) khi gọi dồn. Lúc đo, đi 1,4 lượt/giây cùng lúc với các việc cũ của Trợ lý thì vẫn bị chặn vài lần.
- Vì vậy kho đi chậm: cách nhau ít nhất 0,7 giây, trần **3.000 lượt/giờ** ban đêm. Ban ngày (07–23h), phần đọc lịch sử cũ chỉ được **1.200 lượt/giờ**; phần lấy tin mới vẫn được ưu tiên.

## 2. Dạng kho

Kho nằm ở `copilot/data-private/kho-tin/`. Git bỏ qua thư mục này. Mỗi hội thoại có hai file:

| File | Nội dung |
|---|---|
| `hoi-thoai/<page>/<mã hội thoại>.jsonl` | Mỗi dòng một tin, chỉ **ghi nối thêm**. Một dòng gồm: mã tin, giờ, `kh` (khách) hay `page` (nhân viên, kèm mã và tên nhân viên), chữ nguyên văn không cắt, ảnh/clip (loại + đường dẫn), đã thu hồi hay chưa. Tin bị sửa hay thu hồi thì ghi thêm một dòng cùng mã, dòng sau thắng. |
| `hoi-thoai/<page>/<mã hội thoại>.meta.json` | Mốc **"đã đọc tới đâu"**: tin mới nhất, tin cũ nhất, đã đọc trọn lịch sử chưa (`du`), số tin Pancake báo, lần đọc cuối. Kèm phần đi theo lượt đọc mà không tốn thêm lượt gọi: tên, giới tính, ghi chú nội bộ (mã khoá), tag, lần cuối khách mở đọc tin. |

- Không dùng cơ sở dữ liệu. Chỉ là file chữ, máy nào cũng đọc được, không cần cài thêm gì.
- Hai máy cùng ghi một hội thoại cũng không hỏng, vì kho gộp theo mã tin.
- Đo thật: khoảng 305 byte một tin. Đọc trọn phạm vi (2,43 triệu tin) thì kho khoảng **750 MB**, nén khi chuyển qua iCloud còn khoảng 150 MB. Mỗi ngày thêm khoảng 1–3 MB.

## 3. Cách đọc (một bộ đọc duy nhất: `kho-tin/pancake-doc.mjs`, chỉ có lệnh GET)

1. **Cập nhật tin mới, 10 phút/lần:**
   - Hỏi Pancake hội thoại nào có thay đổi từ lần trước, lùi lại 5 phút cho chắc. Một lượt gọi cho 60 hội thoại. Danh sách này có sẵn số tin và tag.
   - Số tin không đổi thì không đọc tin, chỉ ghi lại tag mới.
   - Số tin đổi thì đọc từ tin mới nhất lùi về, tới khi gặp tin đã có trong kho. Thường chỉ tốn 1 lượt gọi.
   - Học viên mới, chưa có trong kho: lấy ngay 30 tin gần nhất, phần cũ để bước 2 đọc dần.
2. **Đọc dần lịch sử cũ, phần còn lại của mỗi 10 phút:**
   - Đọc trọn các hội thoại chưa đủ. Thứ tự: học viên đang học trước, rồi bảo lưu / mới hết hạn / mang tag HỌC VIÊN, rồi học viên cũ.
   - Cứ 30 trang (900 tin) thì cất một lần. Máy tắt giữa chừng không mất phần đã đọc.
   - Đọc tới tin đầu tiên thì đánh dấu "đủ lịch sử". Từ đó hội thoại này không bao giờ phải đọc lại.
   - Tính theo trần ở mục 1: đọc trọn hết phạm vi cần khoảng **83.500 lượt gọi**. Mỗi ngày M1 làm được khoảng 18.000 lượt ban đêm và 19.000 lượt ban ngày, nên xong trong **khoảng 2–3 ngày**. Nhóm đang học (26.000 lượt) xong trong khoảng ngày đầu.
3. **Không sót:**
   - Lượt nào lỗi thì mốc thời gian không tiến, lần sau đọc lại từ mốc cũ.
   - Nếu đọc lùi 20 trang mà chưa gặp tin đã có (M1 tắt lâu, học viên nhắn quá nhiều), hội thoại bị đánh "chưa đủ" để đọc trọn lại.
4. **Luật Pancake:** chỉ đọc. Không gửi tin, không đổi tag hay ghi chú. Đọc tin qua API công khai không đổi trạng thái "chưa đọc". Bài kiểm còn soát cả mã nguồn, không cho có lệnh ghi.

## 4. Chuyển M1 → M3 qua iCloud `doi-may/kho-tin/` (BÍ THƯ chốt 13/12)

```
M1 (24/7, vai "nguồn", launchd)                 iCloud doi-may/kho-tin/                         M3 (vai "nhận", launchd)
 10 phút: cập nhật + đọc dần → kho M1 (bản đệm)
          gói phần mới ghi ─────────────────▶ gui-ve/<giờ>-M1.jsonl.gz + .json (mã băm) ──▶ 5 phút: nhập vào copilot/data-private/kho-tin/
                                                                                              rồi XOÁ gói khỏi iCloud (bản chính ở M3)
          nhịp tim ─────────────────────────▶ nhip-M1.json                              ──▶ M1 im > 30 phút ⇒ M3 tự cập nhật tin mới
 đọc phạm vi ◀──────────────────────────────── pham-vi.json (mã hội thoại + mức ưu tiên) ◀── mỗi sáng dựng từ hồ sơ
 bản cài ◀──────────────────────────────────── ma/kho-tin-ma-<giờ>.tgz + .json, cai-dat-m1.sh   (mã đi git khi kho GitHub đã riêng tư)
 tình trạng ───────────────────────────────▶ M1-TINH-TRANG.md (bản cài tự ghi)
```

- **Bản chính ở M3** (`copilot/data-private/kho-tin/`). M1 chỉ giữ bản đệm. Gói nhập xong thì xoá khỏi iCloud.
- **Gói chỉ có tin và mốc đọc.** Không có chìa khoá. Chìa Pancake mỗi máy tự đọc từ `bi-mat.local.env` của máy đó.
- **Gói đủ mới nhập.** File `.json` đi kèm chỉ được ghi sau khi gói xong, và có mã băm. Nếu iCloud chưa tải xong thì mã băm lệch, M3 để lần sau. Nhập lại một gói cũng không sinh trùng.
- **Khi M1 tắt máy:**
  - M3 vẫn có nguyên kho của mình, mọi việc vẫn đọc được.
  - Quá 30 phút không thấy nhịp tim M1 thì M3 tự cập nhật tin mới, dùng đúng mã của bộ đọc chung. M3 không đọc lịch sử cũ, vì M3 hay ngủ: lần thử 13/12, M3 gập máy giữa chừng làm lượt đọc dần đứng 2 giờ.
  - M1 mở lại thì đọc bù từ mốc của nó. Hai kho gộp theo mã tin nên không trùng, không mất.
- **Khi GV bấm một ca:** Trợ lý lấy tin từ kho M3. Nếu lần đọc cuối cũ hơn 60 giây thì hỏi Pancake **một lượt** để có tin mới nhất, rồi cất luôn vào kho. GV không phải chờ quét.
- **Cài trên M1:** thầy dán MỘT lệnh: `zsh "$HOME/Library/Mobile Documents/com~apple~CloudDocs/doi-may/kho-tin/cai-dat-m1.sh"`. Lệnh này tự làm hết, không cần chat bên M1 thức:
  - kiểm đúng máy M1;
  - mở gói mã (kiểm mã băm) vào `~/kho-tin/copilot`, thư mục riêng, không đụng hoá đơn, canh thư hay Drive;
  - kiểm `bi-mat.local.env` có chìa page lớn hay không, chỉ in CÓ/KHÔNG;
  - chạy bài kiểm, nạp launchd `com.kimlanmusic.kho-tin` bọc trong `chi-may-chu.sh`;
  - ghi từng bước vào `M1-TINH-TRANG.md`.
  Chạy lại lệnh này là cập nhật lên bản mã mới nhất.
- **Thợ quét đêm (P0, 06/12):** chưa từng chạy trên M1. Kho tin dùng lại cách gói và kiểm mã băm của thợ quét, nhưng không làm trùng. Về sau quét đêm thẻ bối cảnh lấy tin từ kho (đợt 2), và thợ quét chỉ còn phần AI.
- **Kết quả việc khác của M1** (ví dụ tag Đồng hành) cũng đi đường `gui-ve/` này. Gói có thêm loại dòng riêng, M3 nhập vào đúng chỗ. Dạng gói bàn tiếp trong phần chỉ đạo M1.

### Đề xuất kênh lệnh tới M1 (chưa làm, chờ BÍ THƯ / thầy duyệt)
Từ 10/12 không nhắn được chat nào bên M1. Đề xuất thêm một nhãn launchd trên M1, `com.kimlanmusic.m1-nhan-lenh`, 5 phút/lần:
- Nhãn này đọc `doi-may/lenh-M1/<giờ>-<tên>.json`.
- Nó **chỉ chạy lệnh có tên trong danh sách cố định** đã cài sẵn trên M1, ví dụ "cập nhật mã kho tin", "khởi động lại kho tin", "báo tình trạng", "chạy tag Đồng hành". Nó KHÔNG chạy lệnh tuỳ ý từ iCloud: nếu ai ghi được vào iCloud thì cũng không chạy được gì ngoài danh sách đó.
- Nó ghi kết quả vào `doi-may/lenh-M1/ket-qua/`.
- Lần cài đầu thầy dán tay. Thêm việc mới vào danh sách thì cũng phải thầy dán tay một lần.

## 5. Các việc lấy tin từ kho

Cổng `kho-tin/cho-tro-ly.mjs` thay thẳng cho `layTinNhan` / `liecTinMoi` của `server/pancake.mjs`, trả cùng dạng dữ liệu. Muốn chuyển một việc sang kho thì **chỉ đổi một dòng import**.
- Nếu kho chưa đọc đủ lịch sử mà việc cần nhiều tin hơn, cổng tự đọc thêm từ Pancake rồi cất vào kho.
- Nếu Pancake lỗi, cổng trả phần đang có trong kho.
- Việc chạy nền (audit, bot) đọc thẳng `tinTrongKho()`, không gọi Pancake.

| Đợt | Việc | Hiện đọc Pancake | Ghi chú |
|---|---|---|---|
| **1 (trước 15/12)** | Nhánh B nhắc hết hạn (`hoi-han-het-han.mjs`) | 40 tin/ca | Việc mới, đúng chủ trương đợt 1 |
| **1** | Cần lưu ý / tóm chat cũ (`lich-su-cu.mjs`) | **trọn lịch sử** (tới 5.000 tin) | Lợi nhất: lượt đọc nặng nhất thành đọc kho |
| 1 nếu kịp | GV bấm ca, làm thẻ (`lam-the.mjs`) | 240 tin/ca | Có làm mới 1 lượt, đúng ý "không chờ quét" |
| 2 | Nhắc trả bài (`scripts/ho-so/nhac-tra-bai.mjs`, 2 phút) | danh sách + tin | Lấy danh sách và tag từ kho |
| 2 | Tag Bảo lưu (10 phút), soát thiếu mã (30 phút) | danh sách tag, ghi chú | Tag và ghi chú đã có trong meta |
| 2 | Xác nhận đã nhắc (30 phút), gia hạn, tiến độ bài (mỗi sáng) | 90 / 400 / 6.000 tin | |
| 2 | Quét đêm thẻ bối cảnh, chuẩn bị sẵn | liếc 30 tin + 240 tin | |
| 2 | Tag Đồng hành (M1 07:15), đề xuất bảo lưu | danh sách tag + tin | |
| sau | Bot và audit của Dũng | máy Dũng | Đọc `tinTrongKho()` hoặc gói iCloud, cần thống nhất dạng với Dũng |

- Mỗi việc chuyển sang kho thì kèm bài kiểm: kết quả từ kho phải giống kết quả từ Pancake trên cùng một nhóm ca.
- Đổi file dùng chung (`server/*`) thì báo BÍ THƯ. Chỉ BÍ THƯ khởi động lại 8787, và không khởi động lại trong 01–07h.

## 6. Đợt 1, trước 15/12

1. ✅ Mã kho tin + bài kiểm 9/9 (Pancake giả, không gọi thật).
2. ✅ Thử thật trên M3, chỉ đọc:
   - phạm vi dựng xong: 5.199 hội thoại page lớn + 1.884 Zalo;
   - 2 lượt lấy tin mới (66 + 126 hội thoại, 5.100 tin);
   - đọc trọn 14 hội thoại, M3 ngủ giữa chừng nên mới được chừng ấy;
   - **so với cách đọc cũ trên 5 hội thoại: giống hệt** (cùng tin, giờ, người gửi, chữ, clip/ảnh, tên, ghi chú, giới tính);
   - số tin trong kho nhiều hơn số Pancake báo 1–2 tin ở 8/19 hội thoại, vì Pancake đếm thiếu. Cách đọc cũ cũng ra đúng số của kho.
3. ✅ Bản cài M1 đã đặt sẵn ở iCloud `doi-may/kho-tin/` (gói mã + `cai-dat-m1.sh`). Đã thử trên thư mục tạm: mã băm khớp, bài kiểm 9/9, plist hợp lệ.
4. **Chờ:** thầy dán lệnh cài trên M1 (mục 4).
5. **Chờ duyệt:** nạp launchd `com.kimlanmusic.kho-tin` trên M3 (vai nhận), bọc trong `chi-may-lam-viec.sh`.
   - Lệnh nạp bị chặn quyền ở chat này, cần BÍ THƯ hoặc thầy cho phép.
   - Nhãn này tách khỏi máy chủ 8787, nên không cần khởi động lại Trợ lý.
   - Lệnh nạp: `sed "s#__HOME__#$HOME#g" copilot/kho-tin/launchd/com.kimlanmusic.kho-tin.M3.plist > ~/Library/LaunchAgents/com.kimlanmusic.kho-tin.plist && launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.kimlanmusic.kho-tin.plist`
6. Nối nhánh B và Cần lưu ý vào cổng kho. Việc này sửa `server/*`, nên BÍ THƯ duyệt rồi khởi động lại ngoài giờ 01–07.

Các lượt đọc cũ vẫn chạy như cũ cho tới đợt 2.

## 7. Cần BÍ THƯ / thầy quyết

1. **Phạm vi page lớn:** chỉ học viên (đề xuất). Hay cất cả khách tiềm năng để sau này Sales dùng chung? Cất cả khách thì kho to gấp nhiều lần.
2. **Trần lượt gọi:** 3.000/giờ ban đêm, 1.200/giờ ban ngày cho phần đọc cũ. Có cần nhường thêm cho máy Sales không, nếu máy Sales dùng chung chìa page lớn?
3. **Kênh lệnh tới M1** (mục 4): có làm không.
4. **Đổi file dùng chung ở đợt 1:** sửa dòng import của `hoi-han-het-han.mjs` và `lich-su-cu.mjs` (bản đang chạy ở `van-hanh/copilot`), rồi khởi động lại 8787. Mã kho đặt ở `copilot/kho-tin/`. Bản `van-hanh/copilot` thấy mã này qua một lối tắt `van-hanh/copilot/kho-tin`, giống cách `data-private` đang làm.
