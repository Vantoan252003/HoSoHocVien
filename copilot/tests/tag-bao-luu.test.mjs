// Kiểm phần GẮN / THÁO TAG BẢO LƯU (02/12/2026). Chạy: npm test
// Mã thật server/tag-bao-luu.mjs chạy trong hộp cát với hồ sơ GIẢ và danh sách tag GIẢ: không gọi Pancake, không đụng data-private thật.
// Luật thầy: máy KHÔNG được gắn hay tháo tag nào cho tới khi thầy nói rõ "bật thật". Bài đầu tiên giữ đúng điều đó.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { hopCat, homNay, COPILOT } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/tag-bao-luu.mjs"], { "lib/ai.mjs": 'export const env = { PANCAKE_PAGE_LON_ID: "0", PANCAKE_PAGE_LON_TOKEN: "khong-phai-khoa-that" };\n' });
const M = await H.nap("server/tag-bao-luu.mjs");
after(() => H.don());
const T = homNay();
const conv = (k) => "111_" + k;

// LUẬT 12/12 thầy chốt: hồ sơ có đợt bảo lưu ĐANG diễn ra ⇔ hội thoại có tag; hết hạn thì gỡ.
// A: bảo lưu hết hôm nay (hôm nay học lại), đang mang tag                ⇒ định tháo
// B: như A, còn một đợt nữa bắt đầu sau 5 ngày                            ⇒ vẫn định tháo (đợt sau chưa diễn ra; tới ngày thì gắn lại)
// C: đợt bảo lưu bắt đầu ngày mai, chưa có tag                            ⇒ chưa gắn (chưa diễn ra)
// D: đang bảo lưu, đã mang tag sẵn                                         ⇒ không làm gì
// E: đang bảo lưu, chưa có tag                                             ⇒ định gắn
function dung() {
  H.xoa("ho-so-hoc-vien/tag-bao-luu.json"); H.xoa("tag-bao-luu/mang.json");
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the: {
    A90001: { bl: [[T - 10, T]] }, A90002: { bl: [[T - 10, T], [T + 5, T + 12]] }, A90003: { bl: [[T + 1, T + 8]] }, A90004: { bl: [[T - 2, T + 5]] }, A90005: { bl: [[T - 1, T + 20]] } } });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", Object.fromEntries([1, 2, 3, 4, 5].map((k) => ["A9000" + k, { conv: conv(k), page: "LON" }])));
  H.ghi("ho-so-hoc-vien/xac-nhan-nhac.json", { ds: {} });
  H.ghi("ho-so-hoc-vien/nhac-tay.json", { ds: {} });
}
const dangMangTag = async () => new Set([conv(1), conv(2), conv(4)]);
let goiPancake = 0; const fetchThat = globalThis.fetch;
beforeEach(() => { goiPancake = 0; globalThis.fetch = async () => { goiPancake++; throw new Error("bài kiểm không được gọi mạng"); }; dung(); });
after(() => { globalThis.fetch = fetchThat; });

test("Mã đang ở chế độ CHỈ BÁO (đổi sang bật thật phải có lời thầy, và sửa bài kiểm này cùng lúc)", () => {
  const ma = fs.readFileSync(path.join(COPILOT, "server/tag-bao-luu.mjs"), "utf8");
  assert.match(ma, /export const CHE_DO = "bao";/);
  assert.equal(M.CHE_DO, "bao");
});

test("Chỉ báo: có đợt đang chạy ⇔ có tag; máy ghi ý định tháo / gắn và KHÔNG gọi lệnh đổi tag nào", async () => {
  const thao = [], gan = [];
  M._datGoi({ ds: dangMangTag, thao: async (c) => thao.push(c), gan: async (c) => gan.push(c) });
  const r = await M.xetTag();
  assert.deepEqual([r.dinh, r.dinhGan, r.thao, r.gan], [2, 1, 0, 0]);
  assert.deepEqual([thao, gan], [[], []]);
  const o = H.doc("ho-so-hoc-vien/tag-bao-luu.json");
  assert.equal(o.cheDo, "bao");
  assert.equal(o.ds["A90001|bl0"].kq, "dinh");
  assert.equal(o.ds["A90002|bl0"].kq, "dinh");
  assert.match(o.ds["A90002|bl0"].ly, /đợt sau bắt đầu/);
  assert.equal(o.ds[`A90005|gan@${T - 1}`].kq, "dinhgan");
  assert.equal(Object.keys(o.ds).length, 3); // C (chưa tới ngày nghỉ) và D (đã có tag) ⇒ máy không có ý kiến
  assert.deepEqual(o.ls, []);
});

test("Đợt bảo lưu chưa bắt đầu mà hội thoại đã mang tag ⇒ định tháo, ghi rõ ngày sẽ gắn lại", async () => {
  M._datGoi({ ds: async () => new Set([conv(3), conv(4)]) });
  await M.xetTag();
  const o = H.doc("ho-so-hoc-vien/tag-bao-luu.json");
  const x = o.ds[`A90003|cho@${T + 1}`];
  assert.equal(x.kq, "dinh"); assert.match(x.ly, /chưa bắt đầu/);
  M._datGoi(null);
});

test("Tag mà hồ sơ không có đợt nào: chờ 30 giờ cho sheet ghi kịp rồi mới định tháo", async () => {
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the: { A90006: {} } });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", { A90006: { conv: conv(6), page: "LON" } });
  M._datGoi({ ds: async () => new Set([conv(6)]) });
  const r1 = await M.xetTag();
  assert.deepEqual([r1.dinh, r1.choHS], [0, 1]);
  const o = H.doc("ho-so-hoc-vien/tag-bao-luu.json"); o.thay[conv(6)] -= 31 * 3600e3; H.ghi("ho-so-hoc-vien/tag-bao-luu.json", o);
  const r2 = await M.xetTag();
  assert.equal(r2.dinh, 1);
  assert.equal(H.doc("ho-so-hoc-vien/tag-bao-luu.json").ds["A90006|treo"].kq, "dinh");
  M._datGoi(null);
});

test("Người vừa gắn tag tay mà sheet chưa có đợt mới ⇒ máy chờ, chưa định tháo; người tháo khi đợt đã hết ⇒ khớp", async () => {
  M._datGoi({ ds: async () => new Set([conv(2), conv(4)]) });
  await M.xetTag(); // ảnh chụp đầu: tag ở 2, 4
  H.xoa("ho-so-hoc-vien/tag-bao-luu.json");
  H.ghi("tag-bao-luu/mang.json", { luc: Date.now(), ds: [conv(2), conv(4)] });
  M._datGoi({ ds: async () => new Set([conv(1), conv(4)]) }); // người gắn tag cho A90001 (đợt cũ đã hết), tháo tag A90002 (đợt đã hết)
  const r = await M.xetTag();
  const o = H.doc("ho-so-hoc-vien/tag-bao-luu.json");
  assert.equal(o.ds["A90001|bl0"], undefined); assert.equal(r.choHS, 1);
  assert.deepEqual(o.ganTay.map((t) => [t.ma, !!t.khop]), [["A90001", false]]);
  assert.deepEqual(o.tay.map((t) => [t.ma, !!t.khop]), [["A90002", true]]);
  M._datGoi(null);
});

test("Người tháo tag khi hồ sơ còn đợt đang chạy ⇒ ghi lệch để thầy xem", async () => {
  H.ghi("tag-bao-luu/mang.json", { luc: Date.now(), ds: [conv(1), conv(2), conv(4)] });
  M._datGoi({ ds: async () => new Set([conv(1), conv(2), conv(5)]) }); // tháo tag A90004 (đang bảo lưu), gắn tag A90005 (đang bảo lưu)
  const r = await M.xetTag();
  const o = H.doc("ho-so-hoc-vien/tag-bao-luu.json");
  assert.equal(r.tayMoi, 1);
  assert.deepEqual(o.tay.map((t) => [t.ma, !!t.khop]), [["A90004", false]]);
  assert.deepEqual(o.ganTay.map((t) => [t.ma, !!t.khop]), [["A90005", true]]);
  M._datGoi(null);
});

test("Khoá an toàn: dù ai bật nhầm chế độ thật lúc chạy, lệnh ghi lên Pancake vẫn tự từ chối và không gọi mạng", async () => {
  M._datGoi({ ds: dangMangTag }, "that"); // KHÔNG thay lệnh tháo / gắn ⇒ dùng lệnh thật của mã
  const r = await M.xetTag();
  assert.deepEqual([r.thao, r.gan], [0, 0]);
  assert.equal(r.loi, 3);          // hai lần tháo + một lần gắn đều bị từ chối
  assert.equal(goiPancake, 0);     // từ chối TRƯỚC khi gọi Pancake
  M._datGoi(null);
});

test("Khi bật thật (giả lập): tháo người hết bảo lưu, gắn người đang bảo lưu, không đụng người chưa tới ngày nghỉ", async () => {
  const thao = [], gan = [];
  M._datGoi({ ds: dangMangTag, thao: async (c) => thao.push(c), gan: async (c) => gan.push(c) }, "that");
  const r = await M.xetTag();
  assert.deepEqual([thao.sort(), gan], [[conv(1), conv(2)], [conv(5)]]);
  assert.deepEqual([r.thao, r.gan, r.loi], [2, 1, 0]);
  const o = H.doc("ho-so-hoc-vien/tag-bao-luu.json");
  assert.deepEqual(o.ls.map((x) => x.ma).sort(), ["A90001", "A90002", "A90005"]); // mỗi lần máy đổi tag đều có dòng lịch sử
  M._datGoi(null);
});

test("Khi bật thật (giả lập): một lượt quá 15 người ⇒ máy không đổi tag của ai, chờ người kiểm", async () => {
  const the = {}, noi = {}, xn = {}, mang = new Set();
  for (let k = 1; k <= 16; k++) { const ma = "A91" + String(k).padStart(3, "0"); the[ma] = { bl: [[T - 10, T]] }; noi[ma] = { conv: conv(100 + k), page: "LON" }; mang.add(conv(100 + k)); }
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the }); H.ghi("ho-so-hoc-vien/noi-pancake.json", noi);
  const thao = [];
  M._datGoi({ ds: async () => mang, thao: async (c) => thao.push(c), gan: async () => {} }, "that");
  const r = await M.xetTag();
  assert.equal(r.qua, 16); assert.equal(r.thao, 0); assert.deepEqual(thao, []);
  M._datGoi(null);
});

test("Hội thoại ở page nhỏ hoặc chưa nối hồ sơ ⇒ máy không đụng tag", async () => {
  H.ghi("ho-so-hoc-vien/noi-pancake.json", { A90001: { conv: conv(1), page: "NHO" }, A90005: { conv: conv(5), page: "NHO" } });
  const thao = [];
  M._datGoi({ ds: async () => new Set([conv(1), conv(2)]), thao: async (c) => thao.push(c), gan: async (c) => thao.push(c) }, "that");
  const r = await M.xetTag();
  const o = H.doc("ho-so-hoc-vien/tag-bao-luu.json");
  assert.deepEqual([r.thao, r.gan], [0, 0]); assert.deepEqual(o.ds, {});
  assert.deepEqual(thao, []);
  M._datGoi(null);
});
