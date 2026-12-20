// Kiểm VIỆC HÔM NAY của CSKH do máy chủ tự tính (04/12/2026). Chạy: npm test
// Mã thật server/viec-cskh.mjs chạy trong hộp cát với hồ sơ GIẢ: không đọc data-private thật, không gọi Pancake.
// Luật phải giống web Hồ sơ (demo/ho-so-hoc-vien-thu.html). 04/12 đã so trên dữ liệu thật 5 ngày (37–189 việc mỗi ngày): khớp từng dòng.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/viec-cskh.mjs"]);
const M = await H.nap("server/viec-cskh.mjs");
after(() => H.don());

const dn = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
const T = dn(2027, 1, 1), LUC = T * 864e5 + 5 * 3600e3; // ngày cố định: 01/01/2027 (đầu tháng ⇒ có việc nhắc kích hoạt)
const hs = (o) => ({ goi: "20W", khoa: "NLCB", loai: "Đăng ký lần đầu", rd: T - 200, sd: T - 150, ed: null, bl: [], them: [], gm: "", fb: "Tên FB", tpk: "", n1: null, n2: null, ...o });

H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: {
  A99001: hs({ rd: dn(2026, 7, 15), sd: null }),                                       // nhắc kích hoạt (hạn 15/01/2027, nhắc ngày 01/01)
  A99002: hs({ rd: T - 10, sd: T, ed: T + 168 }),                                       // bắt đầu học hôm nay
  A99003: hs({ ed: T, n1: T - 7, gm: "a3@example.com", tpk: "Tên Pancake" }),                        // nhắc lần 2 hôm nay, có phiếu, đã gia hạn
  A99004: hs({ loai: "Gia hạn", rd: T - 3, sd: null, gm: "A3@example.com " }),             // hồ sơ gia hạn của A99003 (cùng Gmail, khác chữ hoa và dấu cách)
  A99005: hs({ loai: "Gia hạn", ed: T + 4 }),                                           // nhắc lần 1 từ 3 ngày trước, chưa ai nhắc ⇒ còn tồn
  A99006: hs({ ed: T + 4 }),                                                           // như trên nhưng máy đã thấy tin ⇒ không hiện
  A99007: hs({ bl: [[T - 20, T - 2]] }),                                               // hết bảo lưu 2 ngày trước, đã nhắc hôm qua ⇒ không hiện
  A99008: hs({ bl: [[T - 20, T - 1]] }),                                               // hết bảo lưu hôm qua, nhắc hôm nay ⇒ còn hiện, đã xong
  A99009: hs({ bl: [[T - 20, T - 1]] }),                                               // hết bảo lưu hôm qua, CSKH để lại có lý do
  A99010: hs({ ed: T + 5, n1: T - 2 }),                                                // sheet ghi đã nhắc lần 1 ⇒ không hiện
  A99011: hs({ bl: [[T - 60, T - 50], [T - 10, T]], blg: [[T - 10, T], [T - 60, T - 50]] }), // sheet ghi đợt mới trước: web gọi là đợt 1
  // 11/12: nhắc lần 1 khi học viên đã có khoá mới chưa kích hoạt
  A99012: hs({ ed: T + 7, gm: "b@example.com" }),                                        // có trả bài 20 ngày trước ⇒ kiểu A
  A99013: hs({ loai: "Gia hạn", rd: T - 5, sd: null, gm: "b@example.com" }),
  A99014: hs({ loai: "Gia hạn", ed: T + 7, gm: "c@example.com" }),                       // bài cuối 90 ngày trước ⇒ kiểu B (không phải C)
  A99015: hs({ loai: "Gia hạn", rd: T - 5, sd: null, gm: "c@example.com" }),
  A99016: hs({ ed: T + 7, gm: "d@example.com" }),                                        // khoá mới ĐÃ có ngày bắt đầu ⇒ để trống
  A99017: hs({ loai: "Gia hạn", rd: T - 5, sd: T + 8, ed: T + 176, gm: "d@example.com" }),
  A99018: hs({ ed: T + 7, gm: "e@example.com" }),                                        // nhánh B, máy đã viết đoạn hỏi han, xưng "chị"
  A99019: hs({ loai: "Gia hạn", rd: T - 5, sd: null, gm: "e@example.com" }),
  // 12/12 thầy chốt: đăng ký khoá mới TRƯỚC ngày hết hạn khoá cũ ⇒ hạn kích hoạt 6 tháng tính từ ngày hết hạn khoá cũ
  A99020: hs({ rd: dn(2026, 4, 1), sd: dn(2026, 4, 1), ed: dn(2026, 7, 20), gm: "f@example.com", n1: 1, n2: 1 }),
  A99021: hs({ loai: "Gia hạn", rd: dn(2026, 7, 1), sd: null, gm: "f@example.com" }),   // hạn 20/01/2027 (không phải 01/01), vẫn nhắc ngày 01/01
  A99022: hs({ rd: dn(2026, 3, 1), sd: dn(2026, 3, 1), ed: dn(2026, 8, 10), gm: "g@example.com", n1: 1, n2: 1 }),
  A99023: hs({ loai: "Gia hạn", rd: dn(2026, 7, 5), sd: null, gm: "g@example.com" }),   // hạn 10/02/2027 ⇒ hôm nay (01/01) KHÔNG nhắc
} });
H.ghi("nhac-tra-bai/bo-dem.json", { hoi: { "111_18": { xh: "chi", hv: LUC - 30 * 864e5, ev: [] } } });
H.ghi("nhac-het-han/hoi-han.json", { ds: { [`A99018|l1@${T + 7}`]: { ngay: T - 1, luc: LUC - 3600e3, doan: "Vết mổ của chị đã đỡ hơn chưa ạ?", xh: "chị" } } });
H.ghi("ho-so-hoc-vien/tien-do.json", { ma: { A99012: [["2026-11-01", "2026-12-12", 3, "b:5"]], A99014: [["2026-09-01", "2026-10-03", 2, "b:2"]] } });
H.ghi("ho-so-hoc-vien/noi-pancake.json", { A99003: { conv: "111_3", page: "LON" }, A99005: { conv: "111_5", page: "NHO" }, A99018: { conv: "111_18", page: "LON" } });
H.ghi("ho-so-hoc-vien/xac-nhan-nhac.json", { ds: { [`A99006|l1@${T + 4}`]: { tt: "xanh" }, [`A99005|l1@${T + 4}`]: { tt: "do", ly: "Chưa thấy tin nhắc nào" } } });
H.ghi("ho-so-hoc-vien/nhac-tay.json", { ds: { "A99007|bl0": { ngay: T - 1 }, "A99008|bl0": { ngay: T } }, bo: { "A99009|bl0": { ngay: T, lydo: "học viên xin thêm" } } });
H.ghi("ho-so-hoc-vien/phieu/ds.json", { A99003: { xong: 1, trang: 2, anh: "v1" } }); // phiếu khung cũ: không đưa ra
H.ghi("ho-so-hoc-vien/phieu/moi.json", { A99003: { trang: 1, luc: "v2" } });

const r = M.viecCSKH(LUC), theo = (ma) => r.ds.filter((x) => x.ma === ma);

test("Máy chủ tự trả danh sách của đúng hôm nay, không cần mở web Hồ sơ", () => {
  assert.equal(r.ngay, T);
  assert.deepEqual(r.ds.map((x) => x.ma), ["A99005", "A99008", "A99009", "A99001", "A99002", "A99003", "A99011", "A99012", "A99014", "A99016", "A99018", "A99021"]); // còn tồn đứng trước việc hôm nay
});

test("Nhắc kích hoạt: ngày đầu tháng chứa hạn 6 tháng, câu như CSKH vẫn gõ", () => {
  const [x] = theo("A99001");
  assert.equal(x.txt, "Nhắc kích hoạt: hạn 15/01/2027 (6 tháng từ ngày đăng ký 15/07/2026)"); // 15/12 thầy: ngày khác năm ghi đủ năm
  assert.match(x.kieu[0].buoc[0].t, /^Hi Bạn, .*kích hoạt khóa học 24 tuần\. Hôm nay là đầu tháng 1 rồi nè, .*trước ngày 15\/01\/2027 kẻo/);
});

test("Nhắc kích hoạt: đăng ký trước khi khoá cũ hết ⇒ hạn tính từ ngày hết hạn khoá cũ (12/12)", () => {
  const [x] = theo("A99021");
  assert.equal(x.id, `A99021|kh@${dn(2027, 1, 20)}`);
  assert.equal(x.txt, "Nhắc kích hoạt: hạn 20/01/2027 (6 tháng từ ngày hết hạn khoá cũ 20/07/2026)");
  assert.match(x.kieu[0].buoc[0].t, /trước ngày 20\/01\/2027 kẻo/);
  assert.deepEqual(theo("A99023"), []); // cách cũ: hạn 05/01 ⇒ nhắc hôm nay; cách mới: hạn 10/02 ⇒ nhắc 01/02
});

test("Bắt đầu học: bộ 4 tin gửi tài liệu, ngày bắt đầu và kết thúc đúng", () => {
  const [x] = theo("A99002");
  assert.equal(x.loai, "hoc");
  assert.deepEqual(x.kieu[0].buoc.map((b) => b.mau || b.sc), ["gtl1", "gtl2", "gtl3", "gtl4"]);
  assert.equal(x.kieu[0].buoc[0].bd, "01/01/2027");
});

test("Nhắc lần 2, đã gia hạn, khoá mới chưa kích hoạt: vẫn có ảnh phiếu, KHÔNG mời giảm 20%, điền ba đoạn CSKH thật (19/12 thầy, câu 13)", () => {
  const [x] = theo("A99003");
  assert.equal(x.ten, "Tên Pancake"); assert.equal(x.conv, "111_3");
  assert.equal(x.txt, "Nhắc lần 2: hết hạn hôm nay · đã gia hạn: có hồ sơ mới A99004");
  assert.deepEqual(x.phieu, ["http://127.0.0.1:8765/phieu/A99003-moi-1.png?v2"]);
  assert.equal("trong" in x, false); assert.equal(x.kmd, "");
  assert.equal(x.kieu.length, 1);
  const [p1, p2, p3] = x.kieu[0].buoc.map((b) => b.t);
  assert.equal(p1, "Hi bạn! Hôm nay là ngày hết hạn khoá học của mình, mình vẫn còn 1 khóa 24 tuần chưa kích hoạt nhen"); // gói 20W = 24 tuần theo data/luat-goi.json
  assert.match(p2, /^À mà mình lưu ý giúp thầy: trong vòng 6 tháng kể từ ngày hết hạn khóa cũ \(01\/01\/2027\) tức là đến 01\/07\/2027 .*\(trước ngày 01\/07\) .*giữ nguyên bạn nè\. Mình đừng lo lắng nhé!!$/);
  assert.equal(p3, "Nào mình học lại mình ới thầy nhe");
  assert.equal(x.kieu[0].buoc.some((b) => b.sc), false); // không dùng /nhac2A, /nhac2B
});

test("Việc mấy ngày trước chưa xong ⇒ Còn tồn; máy đã thấy tin, hoặc sheet ghi đã nhắc ⇒ không hiện", () => {
  const [x] = theo("A99005");
  assert.deepEqual([x.ton, x.xong, x.D, x.conv, x.kmd], [1, 0, T - 3, null, "C"]); // page nhỏ ⇒ không mở được hội thoại; khoá gia hạn ⇒ mẫu C
  assert.equal(theo("A99006").length, 0);
  assert.equal(theo("A99010").length, 0);
});

test("Dấu đã nhắc: nhắc hôm qua thì thôi hiện; nhắc hôm nay thì vẫn hiện, gạch xong; để lại thì giữ lý do", () => {
  assert.equal(theo("A99007").length, 0);
  assert.deepEqual([theo("A99008")[0].ton, theo("A99008")[0].xong], [1, 1]);
  assert.deepEqual([theo("A99009")[0].xong, theo("A99009")[0].bo], [0, "học viên xin thêm"]);
});

test("Hết bảo lưu: đánh số đợt theo thứ tự sheet như web, ngày trong câu mẫu là ngày bắt đầu đợt", () => {
  const [x] = theo("A99011");
  assert.equal(x.id, "A99011|bl0"); assert.equal(x.txt, "Hết bảo lưu đợt 1, mời học lại");
  assert.deepEqual(x.kieu[0].buoc[0].sua, ["từ ngày \n", "từ ngày 22/12/2026.\n"]);
});

test("Nhắc lần 1, đã có khoá mới chưa kích hoạt, có trả bài gần đây ⇒ /nhac1A…, giữ đoạn đầu, hỏi kích hoạt từ ngày hết hạn + 1", () => {
  const [x] = theo("A99012");
  assert.equal(x.txt, "Nhắc lần 1: còn 7 ngày, hết hạn 08/01 · đã gia hạn: có hồ sơ mới A99013");
  assert.equal(x.kmd, "A");
  assert.deepEqual(x.kieu.map((k) => k.k), ["A", "B"]);
  const [b] = x.kieu[0].buoc;
  assert.equal(b.sc, "nhac1AT");
  assert.equal(b.doan, "Thầy kích hoạt khoá mới cho bạn từ ngày 09/01/2027 luôn nhen?");
});

test("Nhắc lần 1, đã có khoá mới, không trả bài 1–2 tháng ⇒ /nhac1B…: hỏi han, nhắc còn khoá, khuyên khoan kích hoạt", () => {
  const [x] = theo("A99014");
  assert.equal(x.kmd, "B"); // khoá cũ là gia hạn nhưng không dùng mẫu C nữa
  const [b] = x.kieu[1].buoc;
  assert.equal(b.sc, "nhac1BT");
  assert.match(b.doan, /chưa gửi bài cho thầy/);
  assert.match(b.doan, /còn 1 khoá chưa kích hoạt \(hạn kích hoạt tới 08\/07\/2027\)/);
  assert.match(b.doan, /khoan kích hoạt/);
});

test("Hạn kích hoạt khoá mới: đăng ký trước hết hạn ⇒ 6 tháng từ ngày hết hạn khoá cũ; đăng ký sau ⇒ từ ngày đăng ký", () => {
  const n = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;
  const ngay = (k) => new Date(k * 864e5).toISOString().slice(0, 10);
  assert.equal(ngay(M.hanKichHoatMoi({ e: n(2026, 6, 17) }, { rd: n(2025, 11, 29) })), "2026-12-17"); // đăng ký sớm (Black Friday)
  assert.equal(ngay(M.hanKichHoatMoi({ e: n(2026, 6, 19) }, { rd: n(2026, 6, 20) })), "2026-12-20"); // đăng ký sau khi hết hạn
});

test("Nhắc lần 1, khoá mới ĐÃ có ngày bắt đầu ⇒ không điền câu nào, nói rõ ngày bắt đầu (14/12 thầy)", () => {
  const [x] = theo("A99016");
  assert.deepEqual([x.kieu, x.kmd], [[], ""]);
  assert.match(x.trong, /^Khoá mới A99017 đã có ngày bắt đầu 09\/01\/2027\./);
});

test("Chưa gia hạn ⇒ câu như cũ: nhắc lần 2 vẫn /nhac2A, không có dòng để trống", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), M2 = await H2.nap("server/viec-cskh.mjs");
  H2.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: { A99031: hs({ ed: T }), A99032: hs({ ed: T + 7 }) } });
  const ds = M2.viecCSKH(LUC).ds, a = ds.find((x) => x.loai === "l2"), b = ds.find((x) => x.loai === "l1");
  assert.deepEqual([a.kieu.map((k) => k.buoc[0].sc), a.kmd, "trong" in a], [["nhac2A", "nhac2B"], "A", false]);
  assert.deepEqual([b.kieu.map((k) => k.k), "trong" in b], [["A", "B", "C"], false]);
  H2.don();
});

test("14/12 thầy: Sales đã chốt gia hạn mà chưa có hồ sơ mới ⇒ Nhắc 1 theo câu khoá mới, hạn kích hoạt tính theo ngày chốt; Nhắc 2 ba đoạn thật (19/12)", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), M2 = await H2.nap("server/viec-cskh.mjs");
  H2.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: {
    A99041: hs({ ed: T + 7, gm: "g1@example.com" }),                  // chốt trước khi hết hạn, không trả bài ⇒ B, hạn từ ngày hết hạn cũ
    A99042: hs({ ed: T + 7, gm: "g2@example.com", loai: "Gia hạn" }), // có trả bài ⇒ A (không phải mẫu C)
    A99043: hs({ ed: T, gm: "g3@example.com" }),                      // nhắc lần 2
    A99044: hs({ ed: T + 7, gm: "g4@example.com" }),                  // đơn từ đợt đăng ký cũ ⇒ không phải gia hạn
    A99045: hs({ ed: T + 7, gm: "g5@example.com" }),                  // chỉ có dấu hiệu trên Pancake
  } });
  const don = (d, gm) => [d, "", "", "", "", "", gm, "", ""];
  H2.ghi("ho-so-hoc-vien/don-sales.json", { ds: [don(T - 12, "g1@example.com"), don(T - 12, "G2@example.com"), don(T - 12, "g3@example.com"), don(T - 198, "g4@example.com")] });
  H2.ghi("ho-so-hoc-vien/tien-do.json", { ma: { A99042: [["2026-11-01", "2026-12-12", 3, "b:5"]] } });
  H2.ghi("ho-so-hoc-vien/gia-han.json", { ma: { A99045: [["2026-12-28", "ck"], ["2026-12-27", "gh"]] } });
  const theo2 = Object.fromEntries(M2.viecCSKH(LUC).ds.map((x) => [x.ma, x]));
  const { A99041: a, A99042: b, A99043: c, A99044: d, A99045: e } = theo2;
  assert.match(a.txt, /hết hạn 08\/01 · .*Sales đã chốt 20\/12\/2026, chưa có hồ sơ mới/);
  assert.equal(a.kmd, "B"); assert.match(a.kieu[1].buoc[0].doan, /còn 1 khoá chưa kích hoạt \(hạn kích hoạt tới 08\/07\/2027\)/);
  assert.equal(b.kmd, "A"); assert.equal(b.kieu[0].buoc[0].doan, "Thầy kích hoạt khoá mới cho bạn từ ngày 09/01/2027 luôn nhen?");
  // 19/12 thầy (câu 13): Nhắc 2 khi Sales đã chốt mà chưa có hồ sơ ⇒ ba đoạn thật; chưa biết gói ⇒ không ghi số tuần; hạn tính từ ngày hết hạn khoá cũ
  assert.equal("trong" in c, false); assert.equal(c.kieu[0].buoc[0].t, "Hi bạn! Hôm nay là ngày hết hạn khoá học của mình, mình vẫn còn 1 khóa chưa kích hoạt nhen");
  assert.match(c.kieu[0].buoc[1].t, /kể từ ngày hết hạn khóa cũ \(01\/01\/2027\) tức là đến 01\/07\/2027/);
  assert.deepEqual([d.kieu.length, "trong" in d], [3, false]);
  assert.deepEqual(e.kieu, []); assert.match(e.trong, /^Pancake có dấu hiệu/);
  H2.don();
});

test("Kiểu khoá mới: xưng chị/con dùng mẫu …G/…K, không đổi chữ; xưng anh dùng mẫu …T và đổi em → anh", () => {
  const h = { e: T + 7 }, moi = { rd: T - 5 };
  const g = M.kieuCoKhoaMoi(h, moi, "chị", T, T - 3), a = M.kieuCoKhoaMoi(h, moi, "anh", T, null);
  assert.equal(g[0].buoc[0].sc, "nhac1AG"); assert.equal(g[0].buoc[0].xung, undefined); assert.equal(g.kmd, "A");
  assert.equal(a[1].buoc[0].sc, "nhac1BT"); assert.equal(a[1].buoc[0].xung, "anh"); assert.equal(a.kmd, "B");
  assert.match(g[0].buoc[0].doan, /cho chị từ ngày 09\/01\/2027/);
});

test("Nhánh B: dùng đoạn hỏi han máy viết trước, xưng hô theo máy quét (chị ⇒ /nhac1BG), đoạn nhắc khoá vẫn cố định", () => {
  const [x] = theo("A99018");
  assert.equal(x.kmd, "B");
  const [b] = x.kieu[1].buoc;
  assert.equal(b.sc, "nhac1BG"); assert.equal(b.xung, undefined);
  assert.match(b.doan, /^Vết mổ của chị đã đỡ hơn chưa ạ\?\n\nChị vẫn còn 1 khoá chưa kích hoạt/);
  assert.match(x.kieu[1].ten, /máy viết riêng/);
  assert.equal(x.kieu[0].buoc[0].doan, "Thầy kích hoạt khoá mới cho chị từ ngày 09/01/2027 luôn nhen?");
});

test("Nhánh B: hội thoại có tin mới sau lúc máy viết ⇒ bỏ đoạn cũ, dùng câu hỏi cố định", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), M2 = await H2.nap("server/viec-cskh.mjs");
  H2.ghi("nhac-tra-bai/bo-dem.json", { hoi: { "111_9": { xh: "em", hv: LUC - 60e3, ev: [] } } });
  H2.ghi("nhac-het-han/hoi-han.json", { ds: { "B1|l1@5": { ngay: T, luc: LUC - 3600e3, doan: "cũ" } } });
  assert.equal(M2.hoiHanCua("B1|l1@5", "111_9", T), null);
  assert.equal(M2.hoiHanCua("B1|l1@5", "111_0", T).doan, "cũ");
  assert.equal(M2.hoiHanCua("B1|l1@5", "111_0", T + 4), null); // quá 3 ngày
  H2.don();
});

test("Thiếu file hồ sơ ⇒ báo lỗi rõ, không trả danh sách rỗng giả là xong việc", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), M2 = await H2.nap("server/viec-cskh.mjs");
  assert.match(M2.viecCSKH(LUC).loi, /Chưa có dữ liệu hồ sơ/);
  H2.don();
});

test("13/12: xưng hô điền sẵn lấy theo hội thoại (máy quét nhắc trả bài), chưa rõ thì 'bạn'", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), M2 = await H2.nap("server/viec-cskh.mjs");
  H2.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: {
    C00001: hs({ ed: T + 7 }),            // nhắc lần 1, hội thoại xưng "chị" ⇒ mẫu chị (…AG), không đổi chữ
    C00002: hs({ ed: T }),                // nhắc lần 2, hội thoại xưng "con" ⇒ /nhac2A đổi "em" thành "con"
    C00003: hs({ bl: [[T - 20, T - 1]] }), // hết bảo lưu, hội thoại xưng "em" ⇒ giữ nguyên chữ "em" của mẫu
    C00004: hs({ ed: T }),                // chưa có trong máy quét ⇒ "bạn" như cũ
  } });
  H2.ghi("ho-so-hoc-vien/noi-pancake.json", { C00001: { conv: "111_c1", page: "LON" }, C00002: { conv: "111_c2", page: "LON" }, C00003: { conv: "111_c3", page: "LON" }, C00004: { conv: "111_c4", page: "LON" } });
  H2.ghi("nhac-tra-bai/bo-dem.json", { hoi: { "111_c1": { xh: "chi", ev: [] }, "111_c2": { xh: "con", ev: [] }, "111_c3": { xh: "em", ev: [] } } });
  const r2 = M2.viecCSKH(LUC), mot = (ma, L) => r2.ds.find((x) => x.ma === ma && (!L || x.loai === L)), dau = (x) => (x.kieu.find((k) => k.k === x.kmd) || x.kieu[0]).buoc[0];
  assert.equal(dau(mot("C00001", "l1")).sc, "nhac1AG"); assert.equal(dau(mot("C00001", "l1")).xung, undefined); assert.equal(mot("C00001", "l1").xung, "chị");
  assert.equal(dau(mot("C00002", "l2")).sc, "nhac2A"); assert.equal(dau(mot("C00002", "l2")).xung, "con"); assert.equal(mot("C00002", "l2").xung, "con");
  assert.equal(dau(mot("C00003", "bl")).sc, "hhbl"); assert.equal(dau(mot("C00003", "bl")).xung, "em"); assert.equal(mot("C00003", "bl").xung, "em");
  assert.equal(dau(mot("C00004", "l2")).xung, "bạn"); assert.equal(mot("C00004", "l2").xung, "");
  H2.don();
});

test("13/12 tối: mọi mẫu dùng chung (anh/chị/em) đều gửi kèm xưng hô, kể cả 'em' ⇒ học viên không nhận nguyên chữ anh/chị/em", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), M2 = await H2.nap("server/viec-cskh.mjs");
  const xh = ["em", "chi", "anh", "con", null], the = {}, noi = {}, hoi = {};
  xh.forEach((x, i) => { the["D" + i] = hs({ ed: T }); the["E" + i] = hs({ ed: T + 7, loai: "Gia hạn" });
    for (const m of ["D" + i, "E" + i]) { noi[m] = { conv: "111_" + m, page: "LON" }; if (x) hoi["111_" + m] = { xh: x, ev: [] }; } });
  H2.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the });
  H2.ghi("ho-so-hoc-vien/noi-pancake.json", noi); H2.ghi("nhac-tra-bai/bo-dem.json", { hoi });
  const mong = ["em", "chị", "anh", "con", "bạn"]; let dem = 0;
  for (const v of M2.viecCSKH(LUC).ds) for (const k of v.kieu) for (const b of k.buoc)
    if (["nhac1C", "nhac2A", "nhac2B"].includes(b.sc)) { dem++; assert.equal(b.xung, mong[+v.ma.slice(1)], v.ma + " /" + b.sc); }
  assert.ok(dem >= 15, "chỉ thấy " + dem);
  H2.don();
});

// ---- 14/12: CSKH / GV nhập bảo lưu trên web ⇒ danh sách nhắc thấy ngay, không chờ sheet
test("Bảo lưu chỉ có trên web: hạn khoá lùi đúng số ngày, có việc Hết bảo lưu; sửa trên web thì theo web, không cộng hai lần; web chưa chép về thì như cũ", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), { theCoWeb } = await H2.nap("lib/bao-luu-the.mjs"), M2 = await H2.nap("server/viec-cskh.mjs"); after(() => H2.don());
  const the = { A99091: { goc: T, ed: T, blTinh: true, bl: [], sd: T - 80, rd: T - 80 }, A99092: { goc: T, ed: T + 20, blTinh: true, bl: [[T - 10, T + 10]] }, A99093: { goc: T, ed: T + 7, blTinh: true, bl: [[T - 30, T - 23]] } };
  assert.equal(theCoWeb(the), the);
  H2.ghi("tag-bao-luu/web.json", { luc: 1, doi: {}, ds: { A99091: [[T - 8, T]], A99092: [[T - 10, T - 2]], A99093: [[T - 30, T - 23]] } });
  const r = theCoWeb(the);
  assert.deepEqual([r.A99091.ed, r.A99091.bl], [T + 8, [[T - 8, T]]]);
  assert.deepEqual([r.A99092.ed, r.A99092.bl], [T + 8, [[T - 10, T - 2]]]); // cắt ngắn trên web
  assert.equal(r.A99093, the.A99093); assert.equal(the.A99091.ed, T); // không đổi bản gốc
  H2.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the, conv: {}, gop: [] }); H2.ghi("ho-so-hoc-vien/noi-pancake.json", { A99091: { conv: "111_91", page: "LON" } });
  const ds = M2.viecCSKH(T * 864e5 + 5 * 3600e3).ds.filter((x) => x.ma === "A99091").map((x) => x.loai);
  assert.deepEqual(ds, ["bl"]); // hết bảo lưu hôm nay; không còn "hết hạn hôm nay"
});

test("Huỷ bảo lưu trên web mà sheet còn ghi ⇒ không tính đợt đó nữa; đợt mới chỉ có trong sheet vẫn tính", async () => {
  const H2 = hopCat([]), { theCoWeb } = await H2.nap("lib/bao-luu-the.mjs"); after(() => H2.don());
  H2.ghi("tag-bao-luu/web.json", { luc: 1, ds: {}, doi: { A99091: { luc: 1, bo: [[T, T + 9]], huy: 1 } } });
  const r = theCoWeb({ A99091: { goc: T, ed: T + 16, blTinh: true, bl: [[T, T + 9], [T + 20, T + 27]] } });
  assert.deepEqual([r.A99091.bl, r.A99091.ed], [[[T + 20, T + 27]], T + 7]);
});

test("Hai bên ghi lệch ngày một đợt: người nhập trên web thì theo web; web chỉ chép từ sheet thì theo sheet mới hơn; không cộng hai lần", async () => {
  const H2 = hopCat([]), { theCoWeb } = await H2.nap("lib/bao-luu-the.mjs"); after(() => H2.don());
  H2.ghi("tag-bao-luu/web.json", { luc: 1, doi: {}, ds: { A99092: [[T, T + 8, 1]], A99093: [[T, T + 8, 0]], A99094: [[T, T + 8]] } });
  const h = () => ({ goc: T, ed: T + 10, blTinh: true, bl: [[T, T + 10]] }), r = theCoWeb({ A99092: h(), A99093: h(), A99094: h() });
  assert.deepEqual(["A99092", "A99093", "A99094"].map((m) => [r[m].bl, r[m].ed]), [[[[T, T + 8]], T + 8], [[[T, T + 10]], T + 10], [[[T, T + 8]], T + 8]]);
});

test("Nhắc Hết bảo lưu tính từ hồ sơ, không đọc tag: gỡ tag không làm mất việc nhắc", () => {
  for (const f of ["server/viec-cskh.mjs", "server/nhac-tra-bai.mjs", "server/xac-nhan-nhac.mjs"]) assert.doesNotMatch(fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"), /mang\.json|tag-bao-luu\.mjs/);
});

// ---- 14–15/12 thầy: trả bài kém thì không có phiếu, Nhắc 2 chọn sẵn câu B; Nhắc 1 tới mốc mà trả bài kém cũng chọn sẵn câu B.
// Cờ do máy viết phiếu ghi vào phieu/ds.json (kem; kem1 theo đúng ngày hết hạn). Ở đây chỉ kiểm cờ đi tới câu chọn sẵn.
test("Trả bài kém: Nhắc 2 không có phiếu, chọn sẵn B; Nhắc 1 chọn sẵn B khi cờ đúng ngày hết hạn, kể cả khoá gia hạn", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), M2 = await H2.nap("server/viec-cskh.mjs"); after(() => H2.don());
  H2.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: {
    K1: hs({ ed: T + 7 }), K2: hs({ ed: T + 7 }), K3: hs({ loai: "Gia hạn", ed: T + 7 }), K4: hs({ ed: T }), K5: hs({ ed: T }) } });
  H2.ghi("ho-so-hoc-vien/phieu/ds.json", { K1: { kem1: { ed: T + 7, kem: 1 } }, K2: { kem1: { ed: T, kem: 1 } }, K3: { kem1: { ed: T + 7, kem: 1 } }, K4: { kem: 1 } });
  H2.ghi("ho-so-hoc-vien/phieu/moi.json", { K4: { trang: 1, luc: "v1" }, K5: { trang: 1, luc: "v1" } });
  const v = Object.fromEntries(M2.viecCSKH(LUC).ds.map((x) => [x.ma, x]));
  assert.deepEqual(["K1", "K2", "K3", "K4", "K5"].map((m) => v[m]?.loai), ["l1", "l1", "l1", "l2", "l2"]);
  assert.equal(v.K1.kmd, "B");
  assert.notEqual(v.K2.kmd, "B"); // cờ của kỳ hết hạn khác ⇒ không tính
  assert.equal(v.K3.kmd, "B"); // khoá gia hạn bình thường chọn C, trả bài kém thì B
  assert.deepEqual([v.K4.kmd, v.K4.phieu], ["B", null]);
  assert.notEqual(v.K5.kmd, "B"); assert.equal(v.K5.phieu.length, 1);
});

test("17/12 BÍ THƯ: kích hoạt khoá trong khung ⇒ bỏ ngay dòng Nhắc kích hoạt; Hoàn tác ⇒ hiện lại; thẻ đã dựng lại sau đó ⇒ theo thẻ", async () => {
  const H3 = hopCat(["server/viec-cskh.mjs"]); after(() => H3.don());
  const D = await H3.nap("lib/dau-kich-hoat.mjs"), M3 = await H3.nap("server/viec-cskh.mjs");
  H3.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: {
    A99101: hs({ rd: dn(2026, 7, 15), sd: null }), // nhắc kích hoạt hôm nay
    A99102: hs({ rd: dn(2026, 7, 20), sd: null }), // như trên, kích hoạt TRƯỚC lần dựng thẻ (dấu cũ) ⇒ theo thẻ
  } });
  const loai = (ma) => M3.viecCSKH(LUC).ds.filter((x) => x.ma === ma).map((x) => x.loai);
  assert.deepEqual([loai("A99101"), loai("A99102")], [["kh"], ["kh"]]);

  D.ghiDauKichHoat("A99101", "2027-01-01", "2027-06-18", "cskh1");
  D.ghiDauKichHoat("A99102", "2027-01-01", "2027-06-18", "cskh1", Date.now() - 3 * 3600e3); // trước giờ dựng thẻ (giờ sửa file thẻ ~1 tiếng trước)
  const [hoc] = M3.viecCSKH(LUC).ds.filter((x) => x.ma === "A99101");
  assert.equal(hoc.loai, "hoc", "không còn Nhắc kích hoạt; bắt đầu học hôm nay thì như web: việc Bắt đầu học");
  assert.deepEqual([hoc.kieu[0].buoc[0].bd, hoc.kieu[0].buoc[0].kt], ["01/01/2027", "18/06/2027"], "ngày kết thúc lấy từ web, không để trống");
  assert.deepEqual(loai("A99102"), ["kh"], "dấu cũ hơn thẻ thì theo thẻ");
  assert.deepEqual(Object.keys(H3.doc("ho-so-hoc-vien/kich-hoat-trong-khung.json").ds).sort(), ["A99101", "A99102"]);
  assert.equal(JSON.stringify(H3.doc("ho-so-hoc-vien/kich-hoat-trong-khung.json")).includes("@"), false); // chỉ mã khoá, ngày, mã người bấm

  D.boDauKichHoat("A99101");
  assert.deepEqual(loai("A99101"), ["kh"], "Hoàn tác ⇒ dòng Nhắc kích hoạt hiện lại");

  D.ghiDauKichHoat("A99101", "2027-01-05", null, "cskh1"); // hẹn ngày sau, web chưa trả ngày kết thúc
  assert.deepEqual(loai("A99101"), [], "đã hẹn ngày học ⇒ hôm nay không còn việc gì");
  D.ghiDauKichHoat("A99101", "01/05/2027", null, "cskh1"); // ngày sai dạng ⇒ không ghi, giữ dấu cũ
  assert.equal(H3.doc("ho-so-hoc-vien/kich-hoat-trong-khung.json").ds.A99101.sd, "2027-01-05");
});

test("18/12 BÍ THƯ duyệt: qua hạn kích hoạt thì bỏ dòng Nhắc kích hoạt, kể cả dòng Còn tồn; đúng ngày hạn vẫn hiện (khớp web)", async () => {
  const H4 = hopCat(["server/viec-cskh.mjs"]); after(() => H4.don());
  const M4 = await H4.nap("server/viec-cskh.mjs");
  H4.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: dn(2027, 1, 31), gop: [], conv: {}, the: {
    A99201: hs({ rd: dn(2026, 8, 3), sd: null }), // hạn 03/02/2027 ⇒ nhắc 01/02/2027
  } });
  const ngay = (d) => M4.viecCSKH(dn(2027, 2, d) * 864e5 + 5 * 3600e3).ds.filter((x) => x.ma === "A99201").map((x) => [x.loai, x.ton]);
  assert.deepEqual(ngay(1), [["kh", 0]]);
  assert.deepEqual(ngay(3), [["kh", 1]], "đúng ngày hạn: vẫn còn tồn, còn kích hoạt được");
  assert.deepEqual(ngay(4), [], "qua hạn: thôi nhắc dù chưa đủ 7 ngày tồn");
  assert.deepEqual(ngay(8), []);
});

test("19/12 thầy (câu 17): Nhắc học bỏ các tin Sales đã gửi lúc tạo hồ sơ; gửi đủ thì để trống, nói rõ; dừng giữa chừng thì điền lại tin cuối", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), M2 = await H2.nap("server/viec-cskh.mjs");
  H2.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: {
    A99051: hs({ rd: T - 10, sd: T, ed: T + 168 }), A99052: hs({ rd: T - 10, sd: T, ed: T + 168 }), A99053: hs({ rd: T - 10, sd: T, ed: T + 168 }), A99054: hs({ rd: T - 10, sd: T, ed: T + 168 }) } });
  const dong = (o) => JSON.stringify({ luc: "2026-12-22T01:00:00Z", ai: "s1", conv: "111_9", ...o });
  const du = ["gtl1", "gtl2", "gtl2a", "gtl2c", "gtl3", "gtl4", "gtl4b"].map((ma) => ({ ma }));
  fs.mkdirSync(H2.goc + "/data-private/tao-ho-so", { recursive: true });
  fs.writeFileSync(H2.goc + "/data-private/tao-ho-so/gui-tin.jsonl", [
    dong({ batDau: true, ma: "A99051", soTin: 8 }), dong({ xong: true, ma: "A99051", da: du }),                        // gửi đủ
    dong({ loi: "Tin 4/8 chưa gửi được", ma: "A99052", da: [{ ma: "gtl1" }, { ma: "gtl2" }, { ma: "gtl2a" }] }),        // dừng ở mảnh gtl2
    dong({ batDau: true, ma: "A99053", soTin: 8 }),                                                                    // mới bắt đầu, chưa biết kết quả
    "không phải JSON",
  ].join("\n") + "\n");
  const t = Object.fromEntries(M2.viecCSKH(LUC).ds.map((x) => [x.ma, x]));
  assert.deepEqual([t.A99051.kieu, t.A99051.trong], [[], "Sales đã gửi đủ bộ tài liệu lúc tạo hồ sơ, không cần gửi lại."]);
  assert.deepEqual(t.A99052.kieu[0].buoc.map((b) => b.mau || b.sc), ["gtl2", "gtl3", "gtl4"]);
  assert.deepEqual(t.A99053.kieu[0].buoc.map((b) => b.mau || b.sc), ["gtl1", "gtl2", "gtl3", "gtl4"]);
  assert.deepEqual(t.A99054.kieu[0].buoc.map((b) => b.mau || b.sc), ["gtl1", "gtl2", "gtl3", "gtl4"]);
  H2.don();
});

test("BÍ THƯ 19/12 (Uỷ ban lượt 30, câu 17): mảnh tin phải đủ mới tính là đã gửi tin gốc", async () => {
  const M2 = await hopCat(["server/viec-cskh.mjs"]).nap("server/viec-cskh.mjs");
  const that = ["gtl1", "gtl2a", "gtl2", "gtl2c", "gtl2d", "gtl3", "gtl4", "gtl4b"];          // đúng một lượt gửi thật 14/12
  assert.deepEqual(M2.duManh(that), ["gtl1", "gtl2", "gtl3", "gtl4"]);
  assert.deepEqual(M2.duManh(["gtl1", "gtl4b"]), ["gtl1"]);                                     // chỉ gtl4b: thiếu ảnh ở chỗ a
  assert.deepEqual(M2.duManh(["gtl2a", "gtl2c", "gtl2d"]), []);                                 // tiện ích bỏ ảnh vì máy chủ thiếu ảnh
  assert.deepEqual(M2.duManh(["gtl2a", "gtl2", "gtl2d"]), []);                                  // trống 2 chỗ (b, c): ảnh chỉ lấp một
  assert.deepEqual(M2.duManh(["gtl4"]), ["gtl4"]);                                              // phím tắt chỉ có ảnh
  assert.deepEqual(M2.duManh(["gtl3", "txn", "x"]), ["gtl3"]);
});

test("19/12 thầy (câu 20, rồi duyệt dãy te \"1. ok\"): mẫu trẻ em (…AK, …BK, có chữ mẹ) chỉ khi xưng con VÀ có dấu hiệu chắc; không thì mẫu thường đổi nhân xưng", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), M2 = await H2.nap("server/viec-cskh.mjs");
  const MA = ["A99061", "A99062", "A99063", "A99064", "A99065", "A99066", "A99067", "A99068", "A99069", "A99070"], cv = (m) => "111_" + m.slice(-2);
  H2.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: Object.fromEntries(MA.map((m) => [m, hs({ ed: T + 7 })])) });
  H2.ghi("ho-so-hoc-vien/noi-pancake.json", Object.fromEntries(MA.map((m) => [m, { conv: cv(m), page: "LON" }])));
  H2.ghi("nhac-tra-bai/bo-dem.json", { hoi: {
    ...Object.fromEntries(MA.map((m) => [cv(m), { xh: "con", ev: [] }])),
    "111_64": { xh: "con", ev: [], teGc: 1 },                                           // ghi chú Pancake "te"/"PH"
    "111_65": { xh: "con", ev: [], nh: { ms: 1, i: 4, ds: ["te"] } },                   // câu cuối là câu chỉ dãy te
    "111_68": { xh: "con", ev: [], nh: { ms: 1, i: 4, ds: ["nt", "nat", "ng", "nag", "te"] } }, // câu chung 5 dãy: KHÔNG là dấu hiệu
    "111_69": { xh: "con", ev: [], teMs: 5 },                                           // từng gửi câu te, rồi CSKH bấm Nữ trẻ
    "111_70": { xh: "con", ev: [], teMs: 5, gc: { s: "nt", i: 24, ms: 9 } },            // từng gửi câu te, ghi chú dãy nữ trẻ sau đó
  } });
  H2.ghi("nhac-tra-bai/thang.json", { "111_66": { luc: 1, te: 5 } });                    // lịch sử có câu chỉ dãy te
  H2.ghi("nhac-tra-bai/trang-thai.json", { nhac: {}, luat: {}, day: { "111_67": "te", "111_69": "nt" } }); // CSKH bấm "Trẻ em" / "Nữ trẻ" ở thẻ
  H2.ghi("ho-so-hoc-vien/xung-ho.json", { ds: { A99061: "con", A99062: "cô", A99064: "con" } });
  const t = Object.fromEntries(M2.viecCSKH(LUC).ds.map((x) => [x.ma, x])), sc = (x) => x.kieu.slice(0, 2).map((k) => [k.buoc[0].sc, k.buoc[0].xung ?? null]);
  const thuong = [["nhac1AT", "con"], ["nhac1BT", "con"]], tre = [["nhac1AK", null], ["nhac1BK", null]];
  assert.deepEqual(sc(t.A99061), thuong);                                  // hồ sơ "con", không dấu hiệu
  assert.deepEqual(sc(t.A99062), [["nhac1AT", "cô"], ["nhac1BT", "cô"]]);
  assert.deepEqual(sc(t.A99063), thuong);                                  // hồ sơ trống, hội thoại xưng con, không dấu hiệu: TRƯỚC 19/12 là …K
  assert.deepEqual(sc(t.A99064), tre);                                     // ghi chú te/PH, kể cả khi hồ sơ ghi "con"
  assert.deepEqual(sc(t.A99065), tre);
  assert.deepEqual(sc(t.A99066), tre);
  assert.deepEqual(sc(t.A99067), tre);
  assert.deepEqual(sc(t.A99068), thuong);                                  // câu đầu dãy giống nhau ở 5 dãy: chưa chắc là dãy te
  assert.deepEqual(sc(t.A99069), thuong);                                  // Uỷ ban VƯỚNG 19/12: theo dãy CSKH chọn sau cùng
  assert.deepEqual(sc(t.A99070), thuong);
  // khoá mới chưa kích hoạt: có dấu hiệu ⇒ …K; không ⇒ …T + đổi chữ
  const h = { e: T + 7 }, moi = { rd: T - 5 }, b = (tr) => M2.kieuCoKhoaMoi(h, moi, "con", T, null, null, tr)[1].buoc[0];
  assert.deepEqual([b(false).sc, b(false).xung], ["nhac1BT", "con"]);
  assert.deepEqual([b(true).sc, b(true).xung], ["nhac1BK", undefined]);
  H2.don();
});

test("19/12 thầy chốt (câu 15) \"Gập trong Còn tồn\": việc quá 7 ngày chưa xong vẫn ở Còn tồn, gắn qua: 1; việc trước mốc 12/12/2026 không kéo về", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), M2 = await H2.nap("server/viec-cskh.mjs");
  H2.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: {
    A99071: hs({ ed: T - 10, n1: 1 }),          // Nhắc 2 ngày 22/12/2026, chưa ai nhắc ⇒ còn tồn, quá 7 ngày
    A99072: hs({ ed: T - 5, n1: 1 }),          // Nhắc 2 ngày 27/12 ⇒ còn tồn, chưa quá 7 ngày
    A99073: hs({ ed: dn(2026, 12, 5) }),   // trước mốc ⇒ không hiện
    A99074: hs({ ed: T - 12, n1: 1, n2: T - 12 }), // sheet ghi đã nhắc ⇒ không hiện
    A99075: hs({ ed: T - 9, n1: 1 }),          // đã đánh dấu tay ⇒ không hiện
  } });
  H2.ghi("ho-so-hoc-vien/nhac-tay.json", { ds: { [`A99075|l2@${T - 9}`]: { ngay: T - 8 } } });
  const ds = M2.viecCSKH(LUC).ds, t = Object.fromEntries(ds.map((x) => [x.ma, x])); // n1: sheet ghi đã nhắc lần 1 ⇒ chỉ xét Nhắc 2
  assert.deepEqual(ds.map((x) => x.ma).sort(), ["A99071", "A99072"]);
  assert.deepEqual([t.A99071.ton, t.A99071.qua, t.A99071.D], [1, 1, T - 10]);
  assert.deepEqual([t.A99072.ton, "qua" in t.A99072], [1, false]);
  H2.don();
});

test("20/12 BÍ THƯ duyệt: khoá Tự học (TH) vẫn có Nhắc kích hoạt, Bắt đầu học; Nhắc 1, Nhắc 2 hiện việc nhưng không điền câu, không phiếu", async () => {
  const H2 = hopCat(["server/viec-cskh.mjs"]), M2 = await H2.nap("server/viec-cskh.mjs");
  try {
    H2.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: {
      A99071: hs({ goi: "TH", rd: dn(2026, 7, 15), sd: null }),   // nhắc kích hoạt
      A99072: hs({ goi: "TH", rd: T - 10, sd: T, ed: T + 168 }),  // bắt đầu học
      A99073: hs({ goi: "TH", ed: T + 7 }),                       // Nhắc 1
      A99074: hs({ goi: "TH", ed: T, n1: T - 7 }),                // Nhắc 2, có ảnh phiếu (không đưa ra)
      A99075: hs({ goi: "20W", ed: T, n1: T - 7 }),               // đối chứng 20W
    } });
    H2.ghi("ho-so-hoc-vien/phieu/moi.json", { A99074: { trang: 1, luc: "v" }, A99075: { trang: 1, luc: "v" } });
    const r2 = M2.viecCSKH(LUC), mot = (ma) => r2.ds.find((x) => x.ma === ma);
    assert.equal(mot("A99071").loai, "kh"); assert.ok(mot("A99071").kieu.length && !mot("A99071").trong);
    assert.equal(mot("A99072").loai, "hoc"); assert.ok(mot("A99072").kieu.length && !mot("A99072").trong);
    for (const ma of ["A99073", "A99074"]) {
      const v = mot(ma);
      assert.equal(v.trong, M2.TU_HOC_TRONG, ma); assert.deepEqual(v.kieu, [], ma); assert.equal(v.kmd, "", ma); assert.equal(v.phieu, null, ma);
    }
    assert.ok(mot("A99075").phieu?.length && mot("A99075").kieu.length, "20W vẫn như cũ");
  } finally { H2.don(); }
});

test("20/12 (Uỷ ban đợt 4 ĐẸP): việc đã xong ghi căn cứ (cc); dấu trong nhac-tay có cờ tay để Bỏ đánh dấu", () => {
  const xong8 = theo("A99008")[0];       // nhac-tay.json, ngày hôm nay
  assert.equal(xong8.xong, 1); assert.equal(xong8.tay, 1); assert.match(xong8.cc, /^Đánh dấu tay/);
  const H3 = r.ds.filter((x) => x.xong && !x.tay);
  for (const v of H3) assert.ok(v.cc, v.id + " thiếu căn cứ");
  assert.equal(theo("A99005")[0].cc, undefined, "chưa xong thì không có căn cứ");
});
