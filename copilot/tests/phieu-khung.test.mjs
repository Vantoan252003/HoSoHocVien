// 14/12/2026 thầy: Assessment details "giữ lại y format như vậy luôn, có thì đánh dấu tick". Tick chỉ khi có lời GV nguyên văn.
// Dữ liệu giả, không gọi AI, không đọc Pancake. Chạy: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { MAU, chonTin, docJSON, duyetKetQua, ghepPhieu, khoiDanhGia } from "../nhap-phieu-khung/phieu-khung.mjs";

const gv = (id, d, text) => ({ id, d, vai: "gv", text });
const TIN = [
  gv("m1", 100, "mình tập bài JE COMMENCE gửi thầy nha"), gv("m2", 102, "cổ tay mình còn đặt thấp, nâng lên xíu nha"), gv("m3", 104, "bài này cổ tay đã rất tốt rồi nè"),
  gv("m4", 105, "ô 3 bị sai nhịp rồi em"), gv("m5", 106, "qua bài LES PREMIER PAS luôn nha, bài đúng nhịp hết rồi"), gv("m6", 108, "ngón tay còn hơi bị gãy nè"),
  gv("m7", 109, "ở ô 2 mình đang lệch nhịp nè"), { id: "m8", d: 109, vai: "hv", text: "em đàn đúng tốc độ rồi thầy" }, gv("m9", 110, "cổ tay bị nhún nhiều quá em nha, pedal sạch, ko bị lem"),
];
const JC = { ma: "n7-01a", tt: "xong", dau: "m1", cuoi: "m5", trich: "qua bài LES PREMIER PAS luôn nha" }, LP = { ma: "n7-01b", tt: "dang", dau: "m5", cuoi: "m7", trich: "ở ô 2 mình đang lệch nhịp nè" };
const kq = (o = {}, muc = {}, bai = [JC, LP], sua = null) => duyetKetQua({ bai, o, muc, sua }, TIN);
const khen = (m, trich) => ({ m, loai: "khen", trich }), nhac = (m, trich) => ({ m, loai: "nhac", trich });

test("GV không nhắc lần nào, hoặc chỉ nhắc lỗi rồi thôi ⇒ để trống, không suy ra là đạt", () => {
  const r = kq({ gay: [nhac("m6", "ngón tay còn hơi bị gãy")] });
  for (const k of ["gong", "dinh", "chia", "gay", "bieu_cam"]) assert.equal(r.o[k].dat, false, k);
});

test("Nhắc rồi GV công nhận đã tốt ⇒ tick; cổ tay NHÚN về sau không tính là cổ tay thấp", () => {
  const r = kq({ co_tay_thap: [nhac("m2", "cổ tay mình còn đặt thấp"), khen("m3", "cổ tay đã rất tốt rồi nè"), nhac("m9", "cổ tay bị nhún nhiều quá em nha")] });
  assert.equal(r.o.co_tay_thap.dat, true); assert.equal(r.o.co_tay_thap.ds.length, 2);
});

test("Câu trích bịa, trích từ lời học viên, hoặc không nói đúng ô ⇒ bỏ", () => {
  const r = kq({ gong: [khen("m3", "tay đã hết gồng rồi nè")], toc_do: [khen("m8", "em đàn đúng tốc độ rồi")], bieu_cam: [khen("m3", "bài này cổ tay đã rất tốt")] });
  for (const k of ["gong", "toc_do", "bieu_cam"]) assert.equal(r.o[k].dat, false, k);
  assert.equal(r.bo.length, 3);
});

test("Nhịp: lỗi trong bài đã cho qua thì hết; lỗi ở bài đang tập thì chưa tick", () => {
  const a = nhac("m4", "ô 3 bị sai nhịp rồi em"), b = khen("m5", "bài đúng nhịp hết rồi"), c = nhac("m7", "mình đang lệch nhịp nè");
  assert.equal(kq({ nhip: [a, b] }).o.nhip.dat, true);
  assert.equal(kq({ nhip: [a] }).o.nhip.dat, false, "không có lời công nhận thì vẫn trống");
  assert.equal(kq({ nhip: [a, b, c] }).o.nhip.dat, false);
});

test("Mẫu giữ nguyên chữ của thầy: 1A ghi 5 kỹ thuật nhưng chỉ có 4 ô, thứ tự hai cột đúng ảnh", () => {
  const dem = (g) => g.trai.length + g.phai.length;
  assert.equal(MAU["1a"][1].vi, "HV ứng dụng được 5 kỹ thuật sau đây ở mức độ cơ bản:"); assert.equal(dem(MAU["1a"][1]), 4);
  assert.deepEqual([...MAU["1a"][0].trai, ...MAU["1a"][0].phai].map((o) => o[1]), ["Cổ tay thấp", "Gồng cứng ngón", "Dính ngón", "Chĩa ngón khi chuyển nốt", "Gãy ngón"]);
  assert.deepEqual(Object.fromEntries(Object.entries(MAU).filter(([k]) => k !== "_").map(([k, v]) => [k, v.map(dem)])), { "1a": [5, 4, 4], "1b": [5, 4, 6, 4], "1c": [6, 6, 6, 4] });
  const html = khoiDanhGia({ mau: "1a", tick: ["co_tay_thap"], chon: {} });
  assert.equal((html.match(/class="o co"/g) || []).length, 1); assert.equal((html.match(/<svg/g) || []).length, 1); assert.doesNotMatch(html, /Chưa đánh giá|Chưa đạt/);
});

test("Chọn mẫu theo bài đang tập: bài học 1–6 ⇒ 1A, 7–9 ⇒ 1B, 10–12 ⇒ 1C, từ 13 chưa có mẫu ⇒ không viết", () => {
  const info = { ma: "A90001", ten: "Người giả", khoa: "NLCB GRADE 1", sd: 90, ed: 200, bl: [[95, 105]], tuan: 24 }, them = { den: 110, soClip: 2 };
  const p = (bai) => ghepPhieu(info, { ...kq(), bai: bai.map(([ma, bh, tt]) => ({ ma, ten: ma, bh, tt, dau: 100, cuoi: 105 })) }, them);
  assert.equal(p([["a", 3, "xong"], ["b", 6, "dang"]]).mau, "1a"); assert.equal(p([["a", 6, "xong"], ["b", 7, "dang"]]).mau, "1b"); assert.equal(p([["a", 9, "xong"], ["b", 10, "dang"]]).mau, "1c");
  assert.match(p([["a", 13, "dang"]]).loi, /chưa có mẫu/); assert.match(p([]).loi, /Chưa thấy GV giao/);
  assert.deepEqual(p([["a", 3, "xong"], ["b", 6, "dang"]]).so, [["1", "bài hoàn thành"], ["2", "clip trả bài"], ["5,5", "ngày / clip trả bài"]]); // (110−90+1−10)/2
});

test("Lọc tin và đọc JSON: bỏ tin vận hành, giữ clip; JSON thừa phẩy hay có chữ bao quanh vẫn đọc được", () => {
  const u = (d) => new Date(d * 864e5 + 3600e3).toISOString().replace("Z", "");
  const { tin } = chonTin([{ vai: "gv", utc: u(100), text: "Chính sách BẢO LƯU của khoá" }, { vai: "gv", utc: u(100), text: "tập lại ô 3 nha em" }, { vai: "hv", utc: u(101), text: "", clip: true }, { vai: "gv", utc: u(50), text: "tin của khoá trước" }], 90, 110);
  assert.deepEqual(tin.map((m) => m.text.trim()), ["tập lại ô 3 nha em", "[gửi clip]"]);
  assert.deepEqual(docJSON('Đây:\n```json\n{"bai":[1,],}\n```'), { bai: [1] });
});

test("Tên bài không có thật trong hội thoại ⇒ bỏ bài đó, không đoán (14/12: GV chỉ nói phần Theme, AI ghi Je Commence)", () => {
  const tin = [gv("m1", 100, "nốt của bài mình đúng rồi nè"), gv("m2", 102, "nhịp còn hơi khựng chị nha")];
  const r = duyetKetQua({ bai: [{ ma: "n7-01a", tt: "dang", dau: "m1", cuoi: "m2", trich: "nhịp còn hơi khựng" }], o: {}, muc: {}, sua: [] }, tin);
  assert.equal(r.bai.length, 0); assert.match(r.bo[0].ly, /tên bài không có/);
});

test("AI ghi lệch số tin một hai dòng mà câu trích đúng nguyên văn ⇒ nhận, sửa lại đúng tin; câu của học viên thì không", () => {
  const r = kq({ co_tay_thap: [khen("m4", "cổ tay đã rất tốt rồi nè")], toc_do: [khen("m9", "em đàn đúng tốc độ rồi")] });
  assert.equal(r.o.co_tay_thap.dat, true); assert.equal(r.o.co_tay_thap.ds[0].m, "m3"); assert.equal(r.o.toc_do.dat, false);
});

test("Trọng tâm cần sửa: lỗi tay đứng trước lỗi của bài; lỗi của bài đã cho qua thì bỏ", () => {
  const v = (loai, ten, m, trich) => ({ loai, ten, en: "x", bai_tap: "tập chậm", dat_khi: "hết lỗi", nguon: [{ m, trich }] });
  const cu = v("bai", "Nhịp ô 3", "m4", "ô 3 bị sai nhịp rồi em"), moi = v("bai", "Nhịp ô 2", "m7", "ở ô 2 mình đang lệch nhịp nè"), tay = v("tay", "Ngón không gãy", "m6", "ngón tay còn hơi bị gãy nè");
  assert.equal(kq({}, {}, [JC, LP], [moi, tay]).sua.ten, "Ngón không gãy"); assert.equal(kq({}, {}, [JC, LP], [cu, moi]).sua.ten, "Nhịp ô 2"); assert.equal(kq({}, {}, [JC, LP], [cu]).sua, null);
});

test("Khoá gia hạn: lấy thêm tin GV nêu tên bài ngay trước khoá để biết đang tập bài nào, không tính vào clip hay số ngày", () => {
  const u = (d) => new Date(d * 864e5 + 3600e3).toISOString().replace("Z", "");
  const { tin } = chonTin([{ vai: "gv", utc: u(80), text: "qua bài MẸ HIỀN YÊU DẤU luôn nha" }, { vai: "gv", utc: u(82), text: "chúc em ngủ ngon" }, { vai: "gv", utc: u(95), text: "nốt đúng rồi nè" }], 90, 110);
  assert.deepEqual(tin.map((m) => [m.id, !!m.truoc]), [["m1", true], ["m2", false]]);
});

test("Lời khen trước khoá không dùng để tick, bài xong trước khoá không tính vào khoá này", () => {
  const tin = [{ ...gv("m1", 80, "cổ tay đã tốt rồi, xong bài JE COMMENCE, qua bài LES PREMIER PAS nha"), truoc: true }, gv("m2", 95, "nốt đúng rồi nè")];
  const r = duyetKetQua({ bai: [{ ...JC, dau: "m1", cuoi: "m1", trich: "xong bài JE COMMENCE" }, { ...LP, dau: "m1", cuoi: "m2", trich: "nốt đúng rồi nè" }], o: { co_tay_thap: [khen("m1", "cổ tay đã tốt rồi")] }, muc: {}, sua: [] }, tin);
  assert.equal(r.o.co_tay_thap.dat, false); assert.deepEqual(r.bai.map((b) => b.ma), ["n7-01b"]);
});

test("Khoá gia hạn chỉ giữ bài nhắc sau cùng trước khoá; lỗi tay nhắc một lần từ lâu không đứng trước lỗi gần đây", () => {
  const t = (id, d, text) => ({ ...gv(id, d, text), truoc: true });
  const tin = [t("m1", 80, "bài SONATINA cũng là bài khó hen"), t("m2", 80, "đi tiếp bài LES PREMIER PAS nha"), gv("m3", 95, "ngón tay còn bị chĩa nè"), gv("m4", 200, "nhịp còn hơi khựng nè")];
  const v = (loai, ten, m, trich) => ({ loai, ten, bai_tap: "a", dat_khi: "b", nguon: [{ m, trich }] });
  const r = duyetKetQua({ bai: [{ ...JC, tt: "dang", cuoi: "m1", trich: "cũng là bài khó hen" }, { ...LP, dau: "m2", cuoi: "m2", trich: "đi tiếp bài LES PREMIER PAS" }], o: {}, muc: {}, sua: [v("tay", "Ngón không chĩa", "m3", "ngón tay còn bị chĩa"), v("bai", "Giữ nhịp", "m4", "nhịp còn hơi khựng")] }, tin);
  assert.deepEqual(r.bai.map((b) => b.ma), ["n7-01b"]); assert.equal(r.sua.ten, "Giữ nhịp");
});
