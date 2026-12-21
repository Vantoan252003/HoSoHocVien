// Kiểm thử phần thuần code của quét đêm (23/11). Chạy: npm test
import { CO_MAY_CHU, testCanMayChu as test } from "./ho-tro/can-co.mjs"; // không nạp được lib/ai.mjs (thiếu openai hoặc file khoá) ⇒ bỏ qua cả file, có ghi lý do
import assert from "node:assert/strict";
const { trongKhung, viecTuThe } = CO_MAY_CHU ? await import("../server/quet-dem.mjs") : {};

const p = (h, m = 0) => h * 60 + m;

test("Khung 02:30–07:00: trong/ngoài giờ", () => {
  assert.equal(trongKhung(p(2, 30), p(2, 30), p(7)), true);
  assert.equal(trongKhung(p(6, 59), p(2, 30), p(7)), true);
  assert.equal(trongKhung(p(7), p(2, 30), p(7)), false);
  assert.equal(trongKhung(p(1, 59), p(2, 30), p(7)), false); // thầy còn làm tới ~2h
});

test("Khung qua nửa đêm (23:00–05:00)", () => {
  assert.equal(trongKhung(p(23, 30), p(23), p(5)), true);
  assert.equal(trongKhung(p(4), p(23), p(5)), true);
  assert.equal(trongKhung(p(12), p(23), p(5)), false);
});

test("Chọn việc từ thẻ đã lưu: đã cập nhật dần ⇒ A, đời cũ chưa có mã tin ⇒ C, thẻ đã chuẩn ⇒ bỏ qua", () => {
  const the = new Map([
    ["x", { ids: ["a"], capNhatDan: { lan: 2 } }],
    ["y", { ids: ["a"], capNhatDan: null }],
    ["z", { card: {} }],
  ]);
  assert.deepEqual(viecTuThe(the), { A: [["A", "x"]], C: [["C", "z"]] });
});

test("01/12: dừng vì lỗi thì thử lại trong đêm; hết giờ / hết tiền / xong hết thì thôi", async () => {
  const { nenChay, THU_LAI_TOI_DA } = await import("../server/quet-dem.mjs");
  const D = "2026-12-01";
  assert.equal(nenChay({}, D), "tới giờ quét đêm"); // chưa có trạng thái
  assert.equal(nenChay({ ngay: "2026-11-30", dung: "xong hết" }, D), "tới giờ quét đêm"); // đêm mới
  assert.equal(nenChay({ ngay: D, dung: "lỗi: Pancake không phản hồi" }, D), "thử lại sau lỗi"); // đúng ca đêm 30/11
  assert.equal(nenChay({ ngay: D, dung: "lỗi: x", lan: THU_LAI_TOI_DA }, D), "thử lại sau lỗi");
  assert.equal(nenChay({ ngay: D, dung: "lỗi: x", lan: THU_LAI_TOI_DA + 1 }, D), null); // quá số lần thì thôi
  assert.equal(nenChay({ ngay: D, dung: "hết khung giờ" }, D), null);
  assert.equal(nenChay({ ngay: D, dung: "đã tiêu đủ $22 đêm nay hoặc chạm trần ngày" }, D), null);
  assert.equal(nenChay({ ngay: D, dung: "xong hết" }, D), null);
  assert.equal(nenChay({ ngay: D, dung: null }, D), null); // đang chạy dở
});

// 02/12 (thầy chọn "Ưu tiên CSKH"): nhóm K của quét đêm
test("Nhóm CSKH: chỉ người tới hạn chưa có thẻ, cần xem → hôm nay → tồn → dồn", async () => {
  const { viecCSKH } = await import("../server/quet-dem.mjs"); // chỉ chạy khi nạp được lib/ai.mjs (xem can-co.mjs)
  const ds = [
    { conv: "p_ton", nhom: "ton" },
    { conv: "p_don", nhom: "ton", don: true },
    { conv: "p_nay", nhom: "nay", dh: [{ ma: "nhac_lien" }] },
    { conv: "p_xem", nhom: "ton", dh: [{ ma: "om" }] },
    { conv: "p_gian", nhom: "nay", gianGC: ["x"] },
    { conv: "p_cothe", nhom: "nay" },
    { conv: "p_chua", nhom: "cho" },
    { conv: "q_khac", nhom: "nay" },
    { conv: "p_ton", nhom: "ton" },
  ];
  const r = viecCSKH(ds, (id) => id === "p_cothe", (id) => id.startsWith("p_"));
  assert.deepEqual(r, [["K", "p_xem"], ["K", "p_gian"], ["K", "p_nay"], ["K", "p_ton"], ["K", "p_don"]]);
  assert.deepEqual(viecCSKH(undefined, () => false), []);
});
