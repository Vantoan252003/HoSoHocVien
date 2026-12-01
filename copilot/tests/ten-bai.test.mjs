// Kiểm thử dò manh mối tên bài trên DỮ LIỆU GIẢ LẬP. Chạy: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { manhMoiBai } from "../server/prompts.mjs";

const m = (vai, text, ngay = "18/10/2026") => ({ vai, text, clip: false, t: `${ngay} 13:58` });

test("Tên bài in hoa ở buổi trước vẫn được dò ra, mới nhất trước", () => {
  const l = [
    m("gv", "mình tập bài JE COMMENCE, TRANG 1 NHEN"),
    m("gv", "bài mới mình vỡ tốt nè, tập tiếp 10 ô cuối của bài nha", "09/11/2026"),
  ];
  const r = manhMoiBai(l);
  assert.equal(r.length, 1);
  assert.match(r[0], /^m1 \(18\/10\/2026\): JE COMMENCE \| TRANG 1$/);
});

test("Giữ số đi sau tên bài, bỏ tin của học viên", () => {
  const l = [m("hv", "EM GỬI BÀI HỌC 3"), m("gv", "qua BÀI HỌC 11 và BT LUYỆN QUÃNG 8 nhé")];
  assert.deepEqual(manhMoiBai(l), ["m2 (18/10/2026): BÀI HỌC 11 | BT LUYỆN QUÃNG 8"]);
});
