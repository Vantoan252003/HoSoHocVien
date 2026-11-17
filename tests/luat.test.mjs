// Kiểm thử các luật ĐÃ KHÓA trong Quy cách phân loại case V1.0 (03/11/2026), áp bằng code lên gợi ý của AI. Chạy: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { apLuat, xuLyPhien, nhanPhien } from "../server/prompts.mjs";

const nhom = (r) => r.viec.map((x) => x.nhom + (x.luong ? ":" + x.luong : ""));

test("BL-02: Bảo lưu kèm chuyện buồn ⇒ chỉ Bảo lưu, có ghi lý do", () => {
  const r = apLuat([{ nhom: "TAM_SU" }, { nhom: "BAO_LUU" }]);
  assert.deepEqual(nhom(r), ["BAO_LUU"]);
  assert.match(r.ghiChu.join(" "), /BL-02/);
});

test("SB-03: hỏi về chính lỗi đang sửa ⇒ nằm trong Sửa bài", () => {
  const r = apLuat([{ nhom: "SUA_BAI" }, { nhom: "GD_XLVD", luong: "GIAI_DAP", dau_hieu: "LOI_DANG_SUA" }]);
  assert.deepEqual(nhom(r), ["SUA_BAI"]);
});

test("SB-04: hỏi chọn đàn điện ngoài bài ⇒ Sửa bài + Giải đáp", () => {
  const r = apLuat([{ nhom: "SUA_BAI" }, { nhom: "GD_XLVD", luong: "GIAI_DAP" }]);
  assert.deepEqual(nhom(r), ["SUA_BAI", "GD_XLVD:GIAI_DAP"]);
});

test("GD-01: hỏi Chủ nhật có trả bài không ⇒ Râu ria", () => {
  assert.deepEqual(nhom(apLuat([{ nhom: "GD_XLVD", luong: "GIAI_DAP", dau_hieu: "VAN_HANH_DON_GIAN" }])), ["RAU_RIA"]);
});

test("GD-03: gửi lại link vì lỗi truy cập ⇒ Xử lý vấn đề, không phải Gửi tài liệu", () => {
  assert.deepEqual(nhom(apLuat([{ nhom: "GUI_TL", dau_hieu: "KHAC_PHUC_TRUY_CAP" }])), ["GD_XLVD:XU_LY_VAN_DE"]);
});

test("RR-03 / TL-02: 6 dòng nhạc ⇒ Râu ria; Gửi TL + 6 dòng ⇒ hai phần", () => {
  assert.deepEqual(nhom(apLuat([{ nhom: "GUI_TL", dau_hieu: "SAU_DONG_NHAC" }])), ["RAU_RIA"]);
  assert.deepEqual(nhom(apLuat([{ nhom: "GUI_TL" }, { nhom: "RAU_RIA", dau_hieu: "SAU_DONG_NHAC" }])), ["GUI_TL", "RAU_RIA"]);
});

test("CK-02: nhận xét kỹ thuật trong video đầu vào ⇒ chỉ Check", () => {
  assert.deepEqual(nhom(apLuat([{ nhom: "CHECK" }, { nhom: "SUA_BAI" }])), ["CHECK"]);
});

test("GD-02: hai câu hỏi cùng lượt ⇒ một Giải đáp; nhưng Giải đáp và Xử lý vấn đề là hai luồng", () => {
  assert.deepEqual(nhom(apLuat([{ nhom: "GD_XLVD", luong: "GIAI_DAP", tom_tat: "a" }, { nhom: "GD_XLVD", luong: "GIAI_DAP", tom_tat: "b" }])), ["GD_XLVD:GIAI_DAP"]);
  assert.deepEqual(nhom(apLuat([{ nhom: "GD_XLVD", luong: "GIAI_DAP" }, { nhom: "GD_XLVD", luong: "XU_LY_VAN_DE" }])), ["GD_XLVD:GIAI_DAP", "GD_XLVD:XU_LY_VAN_DE"]);
});

test("Thẻ lưu trước v0.4 (chỉ có chuỗi tac_vu) vẫn đọc được", () => {
  const c = xuLyPhien({ phien_moi: { tac_vu: "Sửa bài + Giải đáp/Xử lý" } });
  assert.deepEqual(c.phien_moi.viec.map((x) => x.nhom), ["SUA_BAI", "GD_XLVD"]);
  assert.equal(c.phien_moi.tac_vu, "Sửa bài + Giải đáp / Xử lý vấn đề");
});

test("Gọi xuLyPhien hai lần không đổi kết quả, không mất ghi chú luật", () => {
  const c = xuLyPhien({ phien_moi: { viec: [{ nhom: "TAM_SU" }, { nhom: "BAO_LUU" }] } });
  const lan1 = JSON.stringify(c.phien_moi);
  assert.equal(JSON.stringify(xuLyPhien(c).phien_moi), lan1);
  assert.match(c.phien_moi.ghi_chu_luat.join(" "), /BL-02/);
});

test("Chưa có yêu cầu mới ⇒ không có việc nào", () => {
  const c = xuLyPhien({ phien_moi: { tac_vu: "Chưa có yêu cầu mới", ly_do: "x" } });
  assert.deepEqual(c.phien_moi.viec, []);
  assert.equal(c.phien_moi.tac_vu, "Chưa có yêu cầu mới");
});

test("Nhãn ô Phiên này đúng tên văn bản", () => {
  assert.equal(nhanPhien([{ nhom: "GD_XLVD" }]), "Giải đáp / Xử lý vấn đề");
  assert.equal(nhanPhien([{ nhom: "SUA_BAI" }, { nhom: "TAM_SU" }]), "Sửa bài + Tâm sự");
});
