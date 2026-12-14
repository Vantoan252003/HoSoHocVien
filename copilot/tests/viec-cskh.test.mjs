// Kiểm VIỆC HÔM NAY của CSKH do máy chủ tự tính (04/12/2026). Chạy: npm test
// Mã thật server/viec-cskh.mjs chạy trong hộp cát với hồ sơ GIẢ: không đọc data-private thật, không gọi Pancake.
// Luật phải giống web Hồ sơ (demo/ho-so-hoc-vien-thu.html). 04/12 đã so trên dữ liệu thật 5 ngày (37–189 việc mỗi ngày): khớp từng dòng.
import { test, after } from "node:test";
import assert from "node:assert/strict";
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
  A99016: hs({ ed: T + 7, gm: "d@example.com" }),                                        // khoá mới ĐÃ kích hoạt ⇒ như cũ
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
  assert.equal(x.txt, "Nhắc kích hoạt: hạn 15/01/2027 (6 tháng từ ngày đăng ký 15/07)");
  assert.match(x.kieu[0].buoc[0].t, /^Hi Bạn, .*kích hoạt khóa học 24 tuần\. Hôm nay là đầu tháng 1 rồi nè, .*trước ngày 15\/01\/2027 kẻo/);
});

test("Nhắc kích hoạt: đăng ký trước khi khoá cũ hết ⇒ hạn tính từ ngày hết hạn khoá cũ (12/12)", () => {
  const [x] = theo("A99021");
  assert.equal(x.id, `A99021|kh@${dn(2027, 1, 20)}`);
  assert.equal(x.txt, "Nhắc kích hoạt: hạn 20/01/2027 (6 tháng từ ngày hết hạn khoá cũ 20/07)");
  assert.match(x.kieu[0].buoc[0].t, /trước ngày 20\/01\/2027 kẻo/);
  assert.deepEqual(theo("A99023"), []); // cách cũ: hạn 05/01 ⇒ nhắc hôm nay; cách mới: hạn 10/02 ⇒ nhắc 01/02
});

test("Bắt đầu học: bộ 4 tin gửi tài liệu, ngày bắt đầu và kết thúc đúng", () => {
  const [x] = theo("A99002");
  assert.equal(x.loai, "hoc");
  assert.deepEqual(x.kieu[0].buoc.map((b) => b.mau || b.sc), ["gtl1", "gtl2", "gtl3", "gtl4"]);
  assert.equal(x.kieu[0].buoc[0].bd, "01/01/2027");
});

test("Nhắc lần 2: kèm ảnh phiếu, ghi rõ học viên đã gia hạn (cùng Gmail)", () => {
  const [x] = theo("A99003");
  assert.equal(x.ten, "Tên Pancake"); assert.equal(x.conv, "111_3");
  assert.equal(x.txt, "Nhắc lần 2: hết hạn hôm nay · đã gia hạn: có hồ sơ mới A99004");
  assert.deepEqual(x.phieu, ["http://127.0.0.1:8765/phieu/A99003-moi-1.png?v2"]);
  assert.equal(x.kmd, "A");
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

test("Khoá mới đã kích hoạt ⇒ nhắc lần 1 như cũ (A/B/C, không thay đoạn)", () => {
  const [x] = theo("A99016");
  assert.deepEqual(x.kieu.map((k) => k.k), ["A", "B", "C"]);
  assert.equal(x.kieu[0].buoc[0].doan, undefined);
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
