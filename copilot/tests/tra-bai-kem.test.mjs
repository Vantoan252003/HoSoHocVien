// 14/12 thầy: trả bài kém thì không có phiếu cuối khoá, Nhắc 2 dùng câu không phiếu. 19/12: Nhắc 2 theo câu Nhắc 1 đã gửi. Dữ liệu giả.
import test from "node:test";
import assert from "node:assert/strict";
import { traBaiKem } from "../lib/tra-bai-kem.mjs";
const deu = (n, a, b) => Array.from({ length: n }, (_, i) => Math.round(a + (i * (b - a)) / Math.max(1, n - 1)));
const K = (clip, o = {}) => traBaiKem({ sd: 0, den: 188, clip, ...o }).kem;

test("Không clip, hoặc cả khoá chỉ vài clip ⇒ kém", () => { assert.equal(K([]), true); assert.equal(K([10, 60, 120, 185]), true); });
test("Ít clip nhưng tới cuối khoá vẫn còn gửi ⇒ vẫn có phiếu", () => assert.equal(K(deu(12, 5, 170)), false));
test("Gửi vài clip rồi bỏ từ giữa khoá ⇒ kém", () => assert.equal(K(deu(14, 3, 66)), true));
test("Gửi dày rồi ngừng ⇒ vẫn có phiếu", () => assert.equal(K(deu(75, 1, 76)), false));
test("Ngày bảo lưu không tính là im", () => { assert.equal(K(deu(14, 3, 100), { den: 220, bl: [[110, 200]] }), false); assert.equal(K(deu(14, 3, 60), { den: 220, bl: [[110, 130]] }), true); });
test("Khoá 8 tuần xét theo tỉ lệ, không cần đủ số clip như khoá 20 tuần", () => assert.equal(traBaiKem({ sd: 0, den: 76, clip: deu(6, 5, 70) }).kem, false));
test("Hội thoại trên Page lớn mở muộn ⇒ chỉ xét từ ngày mở", () => assert.equal(traBaiKem({ sd: 0, den: 76, clip: [67, 70, 75], tuDau: 60 }).kem, false));
test("nhipKhoa đọc clip của học viên từ tin Pancake (giờ VN)", async () => {
  const { nhipKhoa } = await import("../lib/tra-bai-kem.mjs");
  const tin = (d, vai = "hv", clip = true) => ({ utc: new Date(d * 864e5).toISOString().slice(0, 19), vai, clip });
  assert.equal(nhipKhoa({ sd: 0 }, [tin(0, "gv", false)], 188).kem, true);
  assert.equal(nhipKhoa({ sd: 0 }, Array.from({ length: 75 }, (_, i) => tin(i + 1)), 188).kem, false);
});

// 19/12 thầy duyệt "theo đề xuất" (BÍ THƯ trình: "Đã có Nhắc 1 thì giữ quyết định của Nhắc 1. Chưa có Nhắc 1 thì gửi bảng đánh giá"):
// Nhắc 2 và phiếu theo câu Nhắc 1 đã gửi thật. Câu B ⇒ không phiếu, Nhắc 2 câu B. Câu A, câu C, chưa có Nhắc 1 ⇒ bảng đánh giá.
test("Nhắc 2 theo câu Nhắc 1 đã gửi (kemNhac2)", async () => {
  const { kemNhac2 } = await import("../lib/tra-bai-kem.mjs");
  const ed = 200;
  assert.equal(kemNhac2({ n1: 193, ed, n1b: 1 }, ed), true); // đã gửi câu B ⇒ không phiếu, câu B
  assert.equal(kemNhac2({ n1: 193, ed, kem1: { ed, kem: 1 } }, ed), false); // gửi câu A/C dù máy tính là kém (CSKH đổi câu) ⇒ bảng
  assert.equal(kemNhac2({ n1: 193, ed, n1b: 1, kem1: { ed, kem: 0 } }, ed), true); // gửi câu B dù máy tính không kém ⇒ câu B
  assert.equal(kemNhac2({ kem1: { ed, kem: 1 } }, ed), false); // chưa có Nhắc 1 ⇒ bảng
  assert.equal(kemNhac2({ n1: 10, ed: 17, n1b: 1 }, ed), false); // Nhắc 1 của khoá trước (ngày hết hạn khác) không tính
  assert.equal(kemNhac2(undefined, ed), false);
});

test("Máy thấy Nhắc 1 câu B và ghi là câu B; phiếu không làm khi đã gửi câu B, không gọi AI", async () => {
  const { hopCat, homNay } = await import("./ho-tro/hop-cat.mjs");
  const fs = await import("node:fs");
  const T = homNay(), utc = (n) => new Date((T - n) * 864e5 + 3 * 3600e3).toISOString().slice(0, 19);
  const A = "Hi em! Mình vừa trải qua một thời gian cùng nhau... và còn 1 tuần nữa là kết thúc khoá học";
  const B = "Hi em! Những tháng vừa qua, thầy rất tiếc rằng đã không nhận dc clip trả bài của em";
  const H = hopCat(["server/phieu-danh-gia.mjs", "nhap-phieu-khung/phieu-khung-may.mjs", "nhap-phieu-khung/phieu-khung.mjs", "nhap-phieu-khung/mau-danh-gia.json", "nhap-phieu-khung/kieu.css", "data/giao-trinh/nlcb-7.json", "server/giong-sua-bai.txt", "lib/tra-bai-kem.mjs"], {
    "server/pancake.mjs": "export const layTinNhan = async () => ({ meta: {}, list: [] });\n",
    "lib/ai.mjs": "export const env = {}; export const goiAI = async () => { globalThis.__AI = (globalThis.__AI || 0) + 1; throw new Error('không được gọi AI'); };\n",
    "server/xung-ho-the.mjs": "export const xungTheoMa = () => null;\n",
  });
  try {
    const M = await H.nap("server/phieu-danh-gia.mjs"), ed = T + 1, gv = (n, text) => ({ vai: "gv", utc: utc(n), text });
    assert.deepEqual(M.thayNhac1([gv(6, B)], ed, true), { d: T - 6, b: true });
    assert.deepEqual(M.thayNhac1([gv(6, A)], ed, true), { d: T - 6, b: false });
    assert.equal(M.thayNhac1([gv(6, A)], ed), T - 6); // cách gọi cũ: chỉ ngày
    assert.deepEqual(M.thayNhac1([gv(8, A), gv(6, B)], ed, true), { d: T - 6, b: true }); // lấy tin Nhắc 1 cuối
    assert.equal(M.thayNhac1([gv(20, B)], ed), null); // ngoài 12 ngày trước hết hạn
    assert.equal(M.thayNhac1([{ vai: "hv", utc: utc(6), text: B }], ed), null); // tin học viên không tính
    // phiếu: khoá đã gửi câu B ⇒ không làm phiếu, không gọi AI; cờ kem trong phieu/ds.json để Nhắc 2 (Trợ lý, web) chọn câu B
    H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { conv: {}, the: { A90001: { sd: T - 170, ed, goi: "20W", khoa: "NLCB", bl: [] } } });
    H.ghi("ho-so-hoc-vien/noi-pancake.json", { A90001: { conv: "c1", page: "LON" } });
    H.ghi("ho-so-hoc-vien/phieu/ds.json", { A90001: { n1: T - 6, ed, n1b: 1 } });
    const r = await M.taoPhieu({ ma: "A90001", cho: true, ten: "Người giả" });
    assert.equal(r.loi, "Nhắc 1 đã gửi câu B, không làm phiếu."); // đã gửi câu B thì không có phiếu, lý do theo câu Nhắc 1
    assert.equal(globalThis.__AI || 0, 0);
    const ds = JSON.parse(fs.readFileSync(H.goc + "/data-private/ho-so-hoc-vien/phieu/ds.json", "utf8"));
    assert.equal(ds.A90001.kem, 1);
    // 20/12 BÍ THƯ duyệt: khoá Tự học (TH, không GV sửa bài) không có phiếu cuối khoá, không gọi AI
    H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { conv: {}, the: { A90002: { sd: T - 170, ed, goi: "TH", khoa: "NLCB", bl: [] } } });
    H.ghi("ho-so-hoc-vien/noi-pancake.json", { A90002: { conv: "c2", page: "LON" } });
    const r2 = await M.taoPhieu({ ma: "A90002", cho: true, ten: "Người giả" });
    assert.equal(r2.loi, "Khoá Tự học không có phiếu cuối khoá.");
    assert.equal(globalThis.__AI || 0, 0);
  } finally { H.don(); delete globalThis.__AI; }
});
