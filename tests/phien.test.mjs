// Kiểm thử tách buổi sửa bài trên DỮ LIỆU GIẢ LẬP. Chạy: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { tachPhien } from "../server/prompts.mjs";

const m = (vai, text, clip = false, ngay = "05/11/2026") => ({ vai, text, clip, t: `${ngay} 20:00` });

test("1. Ba clip liền nhau, thầy trả lời một lần → 1 buổi", () => {
  const l = [m("gv", "lần trước"), m("hv", "", true), m("hv", "", true), m("hv", "clip 3 đây thầy", true), m("gv", "nhận xét"), m("gv", "hẹn thứ 6")];
  const p = tachPhien(l);
  assert.equal(p.length, 1);
  assert.deepEqual(p[0].hv, [1, 2, 3]);
  assert.deepEqual(p[0].gv, [4, 5]);
});

test("2. HV chen 'dạ' giữa phản hồi → giữ đủ phần dặn + hẹn của thầy", () => {
  const l = [m("hv", "", true), m("gv", "khen + lỗi"), m("hv", "dạ"), m("gv", "cách tập + hẹn")];
  const p = tachPhien(l);
  assert.equal(p.length, 1);
  assert.deepEqual(p[0].gv, [1, 3]);
  assert.deepEqual(p[0].chen, [2]);
});

test("3. Clip gửi dạng link (đã đánh dấu clip ở bước đọc) → vẫn là buổi sửa", () => {
  const l = [m("hv", "thầy xem giúp em https://drive.google.com/file/abc", true), m("gv", "nhận xét")];
  assert.equal(tachPhien(l).length, 1);
});

test("4. Clip chưa được trả lời → chưa tính buổi", () => {
  const l = [m("hv", "", true), m("gv", "nhận xét"), m("hv", "", true, "07/11/2026")];
  assert.equal(tachPhien(l).length, 1);
});

test("5. Hai lần gửi bài cách nhau → 2 buổi", () => {
  const l = [m("hv", "", true), m("gv", "nhận xét 1"), m("hv", "", true, "08/11/2026"), m("gv", "nhận xét 2", false, "08/11/2026")];
  const p = tachPhien(l);
  assert.equal(p.length, 2);
  assert.equal(p[1].ngay, "08/11/2026");
});

test("6. HV nhắn câu dài (chuyện khác) sau buổi sửa → kết thúc buổi, tin thầy sau đó không bị gộp", () => {
  const l = [m("hv", "", true), m("gv", "nhận xét"), m("hv", "thầy ơi tuần sau em đi công tác nên chắc chưa tập được, em bảo lưu được không ạ"), m("gv", "được em nhé")];
  const p = tachPhien(l);
  assert.equal(p.length, 1);
  assert.deepEqual(p[0].gv, [1]);
});

test("7. Tin thầy trước khi có clip nào → không phải buổi sửa", () => {
  const l = [m("gv", "chào em"), m("hv", "dạ"), m("gv", "em gửi bài nhé")];
  assert.equal(tachPhien(l).length, 0);
});

test("8. HV gửi clip kèm lời nhắn trong cùng lượt → 1 buổi", () => {
  const l = [m("hv", "em gửi bài ạ"), m("hv", "", true), m("hv", "đoạn cuối em hay vấp"), m("gv", "nhận xét")];
  const p = tachPhien(l);
  assert.equal(p.length, 1);
  assert.deepEqual(p[0].hv, [0, 1, 2]);
});

test("9. HV 'dạ' ở cuối rồi gửi clip mới → buổi mới bắt đầu đúng", () => {
  const l = [m("hv", "", true), m("gv", "nhận xét"), m("hv", "dạ"), m("hv", "", true, "09/11/2026"), m("gv", "nhận xét 2", false, "09/11/2026")];
  const p = tachPhien(l);
  assert.equal(p.length, 2);
  assert.deepEqual(p[1].hv, [2, 3]);
});
