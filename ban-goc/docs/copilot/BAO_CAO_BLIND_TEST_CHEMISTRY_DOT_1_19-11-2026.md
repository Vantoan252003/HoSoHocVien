# BÁO CÁO BLIND TEST CHEMISTRY · ĐỢT 1

> **Ngày:** 19/11/2026 · **Bản được thử:** code-v0.4 (không AI), theo Framework Chemistry v0.4
> **Khoá dự đoán:** 28 người lúc 07:20Z (sha256 `8dc7b15a…`) + 10 người bổ sung lúc 09:43Z (sha256 `ba3c0503…`). Trước khi chấm đã kiểm tra lại: **cả hai khoá còn nguyên**.
> Báo cáo không ghi tên học viên. Bảng từng ca (có tên) nằm ở `data-private/chemistry-nhan/BLIND_DOT_1.md`.

---

## 1. Tóm tắt

| Chỉ số | Kết quả | Ngưỡng đề xuất | Đạt? |
|---|---|---|---|
| Khớp chung | **22/36 = 61%** | ≥ 80% | ❌ |
| Đỏ bắt được | 3/3 | ≥ 90% | ⚠️ chưa đo được thật (cả 3 ca đỏ đều là ca gán lại, đã biết từ trước) |
| Gán nhầm thành đỏ | 2/33 = 6% | ≤ 10% | ✅ |
| Founder tự nhất quán (gán lại 5 ca) | 4/5 = 80% | — | Cả 3 ca đỏ giữ nguyên; 1 ca đổi xanh → vàng |

**Kết luận:**
1. **Bản code v0.4 không đạt.** Lỗi gần như dồn hết vào một chỗ: **học viên vàng bị đoán thành xanh** (9/19 ca vàng).
2. Điều tôi kết luận ở báo cáo tạm, rằng xanh tách khỏi vàng rõ, **là sai**. Trên bộ hiệu chuẩn nó đúng vì ngưỡng dò trên chính bộ đó. Trên ca mới, đếm tin "vui, cảm ơn" không phân biệt được **lịch sự theo công thức** với **thân thiết thật**.
3. **Phần đỏ chưa được kiểm tra thật.** Trong 31 ca mới ông không gán ca nào đỏ, kể cả 8 ca từ danh sách nghi đỏ. Việc code ít khi gán nhầm đỏ là tín hiệu tốt; còn khả năng bắt đỏ thì cần một đợt có nhiều ca đỏ thật.

---

## 2. Phạm vi chấm

- 38 học viên: 25 ngẫu nhiên · 8 nghi đỏ · 5 gán lại (founder gán mù lần hai).
- Founder đã gán **38/38** (#7 và #36 gán bổ sung sau khi đã báo kết quả 36 ca, nhưng vẫn gán mù với dự đoán đã khoá).
- **Loại khỏi tỷ lệ chính:**
  - #32: dự đoán khoá khi chưa đọc hết lịch sử (AI quá thời gian, đã báo trước khi gán).
  - #11: founder ghi rằng đây là người chưa chốt đơn, không phải học viên. Lỗi nằm ở khâu bốc mẫu.
- Còn lại 36 ca để tính.

## 3. Ma trận (hàng: founder, cột: code), 36 ca

| Founder \ Code | 🟢 | 🟡 | 🔴 | ⚪ |
|---|---|---|---|---|
| 🟢 (14) | **13** | 1 | 0 | 0 |
| 🟡 (19) | 9 | **6** | 2 | 2 |
| 🔴 (3) | 0 | 0 | **3** | 0 |

- **Xanh:** code bắt được 13/14. Nhưng trong 22 ca code đoán xanh, chỉ 13 ca đúng (59%).
- **Vàng:** code chỉ nhận ra 6/19.
- **Đỏ:** code đoán đỏ 5 lần: 3 đúng, 2 nhầm (founder gán vàng cả 2, gồm #7, ca mới duy nhất code đoán đỏ).

## 4. Vì sao vàng bị đoán thành xanh (đọc tin thật của các ca lệch)

| Mẫu lỗi | Ví dụ (ẩn danh) | Founder | Code |
|---|---|---|---|
| **Cảm ơn theo công thức.** "E cảm ơn thầy nhiều ạ" ở cuối gần như mọi tin xin gửi bài | Ca có điểm xanh cao nhất của cả đợt (71), 35/52 tin bị tính là xanh | 🟡 | 🟢 |
| **Sticker nào cũng tính.** Founder chỉ coi sticker "bựa"/meme là xanh, còn code tính mọi sticker không phải LIKE | 6 sticker thường, không có tin chữ vui nào | 🟡 | 🟢 |
| **Ít tin nên điểm bị phóng đại** | 17 tin, chỉ một câu "kkk" tự trào. Founder ghi: "Tolerance có dấu hiệu đang bị đe doạ" | 🟡 (theo dõi) | 🟢 |
| **Cảm ơn lịch sự** kèm xin phép lùi hạn nộp bài | "Em cảm ơn thầy nhiều nè!" lặp lại sau mỗi lần trả bài | 🟡 | 🟢 |
| **Ngược lại: bộc bạch chân tình nhưng không có từ khoá** | Học viên xin lỗi vì chậm trả bài và kể chuyện tăng ca. Founder ghi: "yếu tố khiến tôi quyết định ngay" | 🟢 | 🟡 |

**Đọc ra:** với founder, xanh là **chất** của lời nói: vượt rào, chủ động đùa, bộc bạch. Code chỉ đếm **lượng** từ khoá. Người Việt lịch sự thì cảm ơn rất nhiều, nên đếm "cảm ơn nhiều" sẽ đẩy đúng nhóm 🟡 chuẩn mực sang 🟢.

## 5. Vấn đề dữ liệu phát hiện thêm

- Bốc mẫu ngẫu nhiên lọt người **chưa phải học viên** (#11). Cần lọc theo tag "HỌC VIÊN" trên Pancake. #36 cũng không có mã khoá học, có thể cùng tình trạng.
- #4: code ghi "0 phiên sửa" nhưng founder đã gán màu hai lần, tức là có tương tác. Cần kiểm tra lại khâu tách phiên.
- Danh sách nghi đỏ (code xếp hạng trên 499 học viên) cho **0/8 ca đỏ** trong đợt này. Muốn tìm ca đỏ để kiểm tra thì cách xếp hạng này chưa dùng được.

## 6. Hướng v0.5 (đề xuất, chưa làm)

1. **Không chỉnh ngưỡng trên đợt 1 rồi tự công bố là đạt.** Mọi thay đổi phải được thử trên **đợt 2**, gồm ca mới và khoá trước như đợt này.
2. **Code:**
   - Không tính cảm ơn theo công thức (câu lặp lại, hoặc gắn liền với tin xin gửi bài);
   - Sticker thường không tính là xanh;
   - Ít hơn khoảng 20 tin chữ thì không kết luận xanh.
3. **AI đọc nghĩa cho ranh giới xanh/vàng.** Code chỉ còn làm việc khoanh vùng. AI phân biệt "lịch sự" với "thân thiết" bằng các mẫu thật ở mục 4, kèm cờ "có thái độ" cho đỏ.
4. **Đợt 2 cần có đỏ thật:** lấy từ các mục phàn nàn mức cao trong CẦN LƯU Ý cộng với trí nhớ của founder, thay cho bảng xếp hạng nghi đỏ.
5. **Ghi lý do** cho ca vàng và các ca sát ranh giới. Hai lý do founder ghi trong đợt này (mục 4) là dữ liệu quý nhất của cả đợt.
