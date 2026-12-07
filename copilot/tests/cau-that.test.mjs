// 04/12/2026 (anh Dũng chốt, DL-054): bản Sửa bài chỉ dùng câu thật; cùng một vấn đề thì 3 phiên khác nhau mới quay lại câu đầu. Kho trong test là kho bịa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { docKhoThat, chonCau, ghepCauThat, ghiXoay, phanGiao } from "../server/cau-that.mjs";
import { kiemTra } from "../server/prompts.mjs";

const KHO = docKhoThat(`# chú thích
[mo]
A1 | thầy xem bài của {hv} rồi nha
A2 | dạ thầy chào {hv}
[khen.dung_not]
K1 | {hv} đúng nốt hết rồi nè
[dat]
D1 | bài này thầy không phải sửa gì nè
[che.khung]
C1 | mình còn khựng nhẹ nè ^^
C2 | nhịp chưa liền nha
C3 | mình bị khựng giữa ô nè
[che.chung]
G1 | chỉ có điều {vt}
[vs.khung]
V1 | do chưa quen đoạn này nha
[tap.khung]
T1 | tập riêng chỗ vấp nha
T2 | tập chậm lại nha
T3 | tách từng ô nha
[che.co_tay]
N1 | cổ tay hơi thấp nha | tru:nhún
[giao]
P1 | mình qua {phan} nè
[tap_moi]
M1 | tập từng tay trước nha
[hen.lai]
H1 | hẹn {hv} {ngay} gửi lại thầy nhen
H2 | vui ghê {hv} kkk {ngay} gửi thầy | than
[hen.moi]
H3 | hẹn {hv} {ngay} trả bài nhen`);
const ghep = (form, o = {}) => ghepCauThat({ hen: 3, ...form }, { cap: "em – thầy", kho: KHO, rnd: () => 0.9, ...o });
const la = (r) => r.bubbles.join("\n");

test("mọi bong bóng là câu trong kho (đã điền cách gọi, ngày, phần giao) hoặc chữ thầy gõ; không có câu nào khác", () => {
  const r = ghep({ kq: "con_loi", sLoi: [{ ma: "khung", viTri: "Ô 9–12" }], khenChon: ["dung_not"], ghiChu: "nhớ xem lại bài học 7 nha" });
  const tuKho = Object.values(KHO).flat().map((c) => new RegExp("^" + c.q.replace(/\s*\^\^$/, "").replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\w+\}/g, ".+") + "(: ô 9–12)?$"));
  for (const b of r.bubbles) assert.ok(b === "nhớ xem lại bài học 7 nha" || tuKho.some((x) => x.test(b)), b);
  assert.match(la(r), /: ô 9–12/); assert.doesNotMatch(la(r), /\{|\^\^:/);
  assert.deepEqual([...new Set(r.buoc)], ["chao", "khen", "che", "ly_do", "sua", "hen"]);
});

test("xoay: cùng một vấn đề, 3 phiên khác nhau nhận 3 câu khác nhau, phiên thứ 4 quay lại câu đầu; câu không bắt buộc thì bỏ chứ không lặp", () => {
  const lich = {}, ra = [], vs = [];
  for (let p = 0; p < 4; p++) { const t = 1e12 + p * 1e5, r = ghep({ kq: "con_loi", sLoi: [{ ma: "khung", viTri: "" }] }, { lich, hv: "hv" + p, bayGio: t }); ghiXoay(lich, r.dung, "hv" + p, t); ra.push(r.dung["che.khung"][0]); vs.push(!!r.dung["vs.khung"].length); }
  assert.equal(new Set(ra.slice(0, 3)).size, 3); assert.equal(ra[3], ra[0]); assert.deepEqual(vs, [true, false, false, true]);
});

test("viết lại cho cùng học viên trong 6 giờ: ra câu khác, không tính thêm phiên", () => {
  const lich = {}, f = { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "" }] }, a = ghep(f, { lich, hv: "x", bayGio: 1e12 }); ghiXoay(lich, a.dung, "x", 1e12);
  const b = ghep(f, { lich, hv: "x", bayGio: 1e12 + 6e4 }); ghiXoay(lich, b.dung, "x", 1e12 + 6e4);
  assert.notEqual(a.dung["che.khung"][0], b.dung["che.khung"][0]); assert.equal(lich["che.khung"].length, 1);
});

test("học viên xưng em không nhận “dạ / ạ”; học viên lớn được mở bằng “dạ”; “kkk” chỉ khi thân", () => {
  const f = { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "" }] };
  assert.doesNotMatch(la(ghep(f)), /dạ|kkk/); assert.match(ghep(f, { cap: "chị – thầy" }).bubbles[0], /^dạ thầy chào chị/);
  assert.equal(KHO["hen.lai"].find((c) => c.n === "H2").than, true);
});

test("kho không có câu hợp thì dùng câu khung kèm chữ thầy gõ, không thì báo thiếu; không bịa", () => {
  assert.match(la(ghep({ kq: "con_loi", sLoi: [{ ma: "co_tay", viTri: "cổ tay nhún theo nhịp" }] })), /chỉ có điều cổ tay nhún theo nhịp/);
  const r = ghep({ kq: "con_loi", sLoi: [{ ma: "pedal", viTri: "" }], khenChon: ["tay_dep"] });
  assert.ok(r.thieu.some((t) => /Pedal/.test(t)) && r.thieu.some((t) => /Tay đẹp/.test(t)));
});

test("phần giao nói như thầy; từ đệm không bị kiểm với câu thật", () => {
  assert.equal(phanGiao({ giao: "4", baiMoi: "CONTENTEMENT" }), "4 ô đầu bài CONTENTEMENT"); assert.equal(phanGiao({ giao: "8" }), "8 ô tiếp theo");
  assert.match(la(ghep({ kq: "qua_bai", giao: "4", baiMoi: "CONTENTEMENT" })), /mình qua 4 ô đầu bài CONTENTEMENT nè/);
  const bb = ["em xem", "em tập", "em gửi"], the = { xung_ho: { cap: "em – thầy" } };
  assert.ok(kiemTra(bb, the, 3, { ban: "T" }).some(([, t]) => /Từ đệm/.test(t))); assert.ok(!kiemTra(bb, the, 3, { ban: "T", cauThat: true }).some(([, t]) => /Từ đệm/.test(t)));
});
