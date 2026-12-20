// 20/12/2026 BÍ THƯ duyệt (checklist 1/1 mục 13, SỞ Y TẾ đề xuất): khoá gói Tự học không có GV sửa bài
// (data/luat-goi.json, sap_mo.TU_HOC: "không có GV") ⇒ CSKH không nhắc trả bài (kể cả thư Gmail), không phiếu cuối khoá,
// không tính trả bài kém. Vẫn nhắc kích hoạt, nhắc học; Nhắc 1, Nhắc 2 vẫn hiện việc nhưng máy không điền câu (câu thường nói về clip, bảng đánh giá).
// Nhận ra bằng MÃ GÓI của khoá: món "Tự học" trên bảng Sản phẩm gắn gói TH (thầy chốt tạm 15/12). Không dựa vào tag hay tên.
// Web (backend/app/ho_so/engine.py) cùng luật: GOI_KHONG_GV.
export const GOI_KHONG_GV = new Set(["TH"]);
/** x: thẻ khoá ({ goi }) hoặc mã gói. */
export const laTuHoc = (x) => GOI_KHONG_GV.has(typeof x === "string" ? x : x?.goi);
