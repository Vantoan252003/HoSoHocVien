// Kiểm đọc GÓI từ hội thoại (14/12/2026, soát nghiệm thu Sales). Chạy: npm test
// Mã thật server/ho-so-tu-pancake.mjs trong hộp cát, Pancake GIẢ, tin GIẢ. Không đọc Pancake thật.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/ho-so-tu-pancake.mjs", "server/doan-goi.mjs"], {
  "server/pancake.mjs": "export const layTinNhan = async () => globalThis.__TIN_GIA;\n",
});
const M = await H.nap("server/ho-so-tu-pancake.mjs");
after(() => { delete globalThis.__TIN_GIA; H.don(); });

const CHAO = "Mình kiểm tra gmail để nhận file tài liệu nhé.\n\n📝 Chính sách BẢO LƯU (chỉ áp dụng với học viên đăng ký khoá 20 tuần) ✨\nNếu mình có việc bận…";
const BAO_GIA = "Khoá 8 tuần 1,700k, khoá 12 tuần 2,400k, khoá 20 tuần 2,800k nhé";
/** tin: [vai, chữ] từ cũ tới mới */
const doc = async (tin, ghiChu = []) => {
  globalThis.__TIN_GIA = {
    list: tin.map(([vai, text], i) => ({ id: "m" + i, vai, text, utc: new Date(Date.now() - (tin.length - i) * 6e4).toISOString().slice(0, 19), t: "" })),
    meta: { name: "Khách Giả", gender: null, ghiChu: ghiChu.map((text) => ({ text })) },
  };
  return (await M.hoSoTuPancake("999_1")).goi;
};

test("câu chính sách bảo lưu trong tin chào của mình không phải là gói khách chọn", async () => {
  assert.equal(await doc([["gv", CHAO]]), null);
  assert.equal(await doc([["hv", "em đăng ký khoá 12 tuần ạ"], ["gv", CHAO]]), "12W");
});

test("báo giá kể nhiều gói thì không đoán; khách chọn gói nào lấy gói đó, kể cả khi báo giá gửi lại sau", async () => {
  assert.equal(await doc([["gv", BAO_GIA]]), null);
  assert.equal(await doc([["gv", BAO_GIA], ["hv", "dạ em lấy 8 tuần"]]), "8W");
  assert.equal(await doc([["hv", "em học 12w nha"], ["gv", BAO_GIA]]), "12W");
});

test("khách đổi ý: lấy tin mới nhất; khoá 20 tuần nói thật vẫn đọc được", async () => {
  assert.equal(await doc([["hv", "em học 20 tuần"], ["hv", "thôi cho em 12 tuần thôi ạ"]]), "12W");
  assert.equal(await doc([["hv", "cho em đăng ký khoá 20 tuần"], ["gv", CHAO]]), "20W");
});

test("tin không nhắc gói thì lấy ở ghi chú; không đâu nhắc thì để trống", async () => {
  assert.equal(await doc([["hv", "dạ"]], ["khách chọn 8W"]), "8W");
  assert.equal(await doc([["hv", "em học 12 tuần"]], ["khách chọn 8W"]), "12W");
  assert.equal(await doc([["hv", "dạ"]]), null);
});

test("15/12: câu chính sách bảo lưu đổi chữ vẫn được gỡ; khoá theo tên trong luật gói chung (DH) đọc được", () => {
  assert.equal(M.docGoi([CHAO.replace("20 tuần", "Đồng hành")]), null);
  assert.equal(M.docGoi([CHAO, "em lấy khoá 8 tuần"]), "8W");
  assert.equal(M.docGoi(["mình học khoá đồng hành nha"]), "DH");
});

test("15/12 thầy chốt câu bảo lưu mới: tin chào khoá Sửa bài / Đồng hành không bị đọc thành gói khách chọn", () => {
  const moi = "Mình kiểm tra gmail nhé.\n\n📝 Chính sách BẢO LƯU (áp dụng với khoá Sửa bài và Đồng hành) ✨\nNếu mình có việc bận…";
  assert.equal(M.docGoi([moi]), null);
  assert.equal(M.docGoi([moi, "em lấy khoá tự học"]), "TH", "câu chính sách bị bỏ, tin khách vẫn đọc");
  assert.equal(M.docGoi([moi.replace("Sửa bài và Đồng hành", "Đồng hành")]), null);
});
