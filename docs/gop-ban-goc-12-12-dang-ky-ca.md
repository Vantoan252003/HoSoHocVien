# Gộp bản gốc 12/12 — Đăng ký ca

Nguồn: `VIBECODE TEAM SB/demo/dang-ky-ca-mo-phong.html` (sửa tới 12/12/2026), so với bản kho đang bám (`ban-goc/demo/`, 01/12).
Phần khác nhau có 19 đoạn, gồm hai việc: **tab Quy trình** (thầy thêm 02/12) và **cấp bậc tính theo kỳ lương + làm tròn như sheet** (03/12).
Không đoạn nào có sẵn trong bản React. Máy chủ không tính lương hay cấp bậc (chỉ lưu cấp bậc), nên không phải sửa backend.

## Từng đoạn

| # | Đoạn trong bản gốc | Làm ở đâu |
|---|---|---|
| 1 | CSS `.qt`, `.qt-*` của tab Quy trình | `frontend/src/dang-ky-ca/ca.css`: chép nguyên, đặt ngay sau `.toast` như bản gốc |
| 2 | `renderQT()` + bấm tab con (`data-qtt`) + nút Mở (`data-qtmo`) | Trang React mới `pages/QuyTrinh.tsx`. Nút Mở gọi `moTuQuyTrinh()` (thêm cuối `goc/may.js`): Lịch làm mở ở "Của tôi", Kết quả như vừa mở tab |
| 3 | `VAI` / `VAI_GV` thêm `["qt","Quy trình"]` | `CaApp.tsx`: thêm tab, đường dẫn `/dang-ky-ca/quy-trinh` |
| 4 | `kyThang`, `kyCua`, `capKy`, `hsKy`, `hsCap` theo kỳ, `abNhan` | Module mới `goc/ky-luong.js` (giữ tên hàm, cách tính y bản gốc). `may.js` chỉ gọi `taoKyLuong(...)` một dòng |
| 5 | `wgEC`, `wgXong` làm tròn trên số nguyên (WU × 100) | Hàm `wgTron` trong `ky-luong.js`, `may.js` sửa dòng return |
| 6 | `so2` cộng `1e-6` | Hàm `tron2` trong `ky-luong.js`, `may.js` gọi |
| 7 | `cachTinh`: cấp bậc theo `capKy(n,kqDen)` | `may.js` |
| 8 | `cachTinh`: (a), (a + b), Tổng dùng `abNhan` | `may.js` |
| 9 | Kết quả đội: cột chi phí `cp` dùng `abNhan` | `may.js` |
| 10 | Kết quả của tôi: `tong` dùng `abNhan`, nhãn cấp bậc theo kỳ của ngày cuối khoảng | `may.js` |
| 11 | Phiếu lương: cấp bậc, năm theo kỳ (`kyK`) | `may.js` |
| 12 | Phiếu lương: dòng Kỳ lương ghi năm của ngày cuối kỳ | `may.js` |
| 13 | Phiếu lương: "Người lập phiếu (ký, ghi rõ họ tên) · Thầy Minh" | `may.js` |
| 14 | Xuất phiếu cả đội: tháng = `kyThang` | `may.js` |
| 15 | Mở phiếu: năm theo kỳ | `may.js` |
| 16 | `render()` gọi `renderQT` | Không cần: React vẽ tab này (`CaApp.tsx`, bảng `TRANG`) |
| 17 | `tongTN(n,k,a,b)` dùng `abNhan` | `may.js` (Hỏi nhanh) |
| 18 | Hỏi nhanh "so với tuần trước" truyền khoảng ngày | `may.js` |
| 19 | Hỏi nhanh "cấp bậc của tôi" theo kỳ của ngày gần nhất | `may.js` |

Link "Mở Hồ sơ học viên →" trong Quy trình đi tới `/` (Hồ sơ cùng web), chỉ hiện cho người có vai ở Hồ sơ, giống nút trên thanh trên.

## Đã kiểm

- `npx tsc -p tsconfig.app.json --noEmit`: qua. `npx eslint` các file mới/sửa: qua. `vite build` ra thư mục tạm: qua.
- So cách tính với bản gốc bằng dữ liệu giả (11 GV giả, 9 tuần 02/11 → 03/01, hai kỳ tháng 11 và 12, có người đổi cấp bậc từ tháng 12, có ca thiếu WU, có số kiểu 7,035): chạy hàm bản gốc trích từ file HTML và hàm bản React trong node, cùng số liệu.
  1.281 phép so (kỳ, cấp bậc, WU/giờ, abNhan, tổng thu nhập, Xem cách tính, phiếu lương, Hỏi nhanh, so2): **giống hết, 0 khác**.
  Cùng bộ so với `may.js` trước khi sửa thì khác 127 chỗ (chưa kể các hàm mới chưa có), tức bộ so có bắt được thay đổi.
- Tab Quy trình: vẽ trang React ra HTML, so với `renderQT` của bản gốc ở cả 9 trường hợp (GV 4 tab con, quản lý 5 tab con): giống hết (chỉ bỏ qua địa chỉ link Hồ sơ và đồng hồ đếm ngược).
- `pytest`: kho chưa có test backend nào. Lần này không đổi backend nên không thêm.

## Chưa kiểm

- Chưa mở web thật để bấm thử (cần đăng nhập bằng mã thật). Thầy thử giúp: tab Quy trình (GV và quản lý), nút Mở, Kết quả với khoảng Tự chọn vắt qua 30/11, phiếu lương tháng 12.

## Cần thầy quyết

- Phiếu lương giờ ghi người lập là "Thầy Minh" (theo bản gốc). Đúng ý thầy chưa?
- GV không có vai ở Hồ sơ thì Quy trình không hiện link sang Hồ sơ (bản gốc luôn hiện). Giữ vậy hay luôn hiện?
