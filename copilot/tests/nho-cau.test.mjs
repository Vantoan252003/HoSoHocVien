// 02/12 (anh Dũng duyệt, DL-046): "qua 5 phiên sửa mới dùng lại câu cũ" — phiên đếm theo học viên, chỉ nhớ câu thật sự nằm trong nháp,
// hết câu thì lấy câu lâu nhất chưa dùng, học viên không nhận lại câu của chính mình. Không gọi AI, không ghi sổ nhớ thật.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { SO_THUOC, noiDungT, loiThayCua } from "../server/so-thuoc.mjs";
import { bocKieu } from "../server/kho-cau.mjs";
import { chuanBiT } from "../server/sua-bai-t.mjs";
import { NGHI_PHIEN, nhoRong, maHv, phienCua, luatTranh, capNhatNho, cauTrongNhap } from "../server/nho-cau.mjs";
const CO_LOI_THAY = existsSync(new URL("../data-private/ref-sua-bai/so-thuoc/loi-thay.json", import.meta.url)); // kho lời thầy thật, chỉ có trên máy có data-private

const hat = (s) => () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const GIO = 36e5, T0 = Date.UTC(2026, 11, 2, 8);

test("phiên đếm theo học viên: đổi học viên mới thêm phiên; viết lại cho cùng học viên trong 6 giờ không thêm; quá 6 giờ thì là phiên mới", () => {
  const nho = nhoRong();
  assert.equal(phienCua(nho, "A", T0), 1);
  capNhatNho(nho, "A", ["a1"], T0); assert.equal(nho.dem, 1);
  capNhatNho(nho, "A", ["a2"], T0 + 0.5 * GIO); assert.equal(nho.dem, 1, "viết lại ngay: vẫn phiên 1");
  capNhatNho(nho, "B", ["b1"], T0 + 1 * GIO); assert.equal(nho.dem, 2);
  capNhatNho(nho, "A", ["a3"], T0 + 2 * GIO); assert.equal(nho.dem, 2, "quay lại viết cho A trong 6 giờ: không thêm phiên");
  assert.deepEqual(nho.hv.A.cau, ["a1", "a2", "a3"]); assert.equal(nho.cau.a3, 2);
  capNhatNho(nho, "A", [], T0 + 9 * GIO); assert.equal(nho.dem, 3, "A trả bài lần sau (quá 6 giờ): phiên mới, dù nháp không có câu nào của kho");
  assert.equal(NGHI_PHIEN, 5);
});

test("nghỉ 5 học viên: câu dùng ở phiên n thì các phiên n+1 … n+5 không được dùng, phiên n+6 mới được; học viên đã nhận câu nào thì không nhận lại", () => {
  const nho = nhoRong(); capNhatNho(nho, "hv0", ["Q"], T0); // Q dùng ở phiên 1
  for (let i = 1; i <= 6; i++) {
    const l = luatTranh(nho, "hv" + i, { bayGio: T0 + i * GIO });
    assert.equal(l.phien, i + 1); assert.equal(l.chan("Q"), i <= 5, `học viên thứ ${i} sau đó`); assert.equal(l.chan("câu chưa dùng"), false);
    capNhatNho(nho, "hv" + i, ["x" + i], T0 + i * GIO);
  }
  // chính hv0 quay lại sau rất lâu: Q hết nghỉ với người khác nhưng hv0 vẫn không nhận lại
  const lau = T0 + 30 * 24 * GIO;
  assert.equal(luatTranh(nho, "hv0", { bayGio: lau }).chan("Q"), true); assert.equal(luatTranh(nho, "hvMoi", { bayGio: lau }).chan("Q"), false);
  // tuổi: câu chưa dùng < câu dùng lâu < câu dùng gần < câu học viên này đã nhận
  const l = luatTranh(nho, "hv0", { bayGio: lau });
  assert.ok(l.tuoi("chưa dùng") < l.tuoi("x1") && l.tuoi("x1") < l.tuoi("x6") && l.tuoi("x6") < l.tuoi("Q"));
  assert.equal(luatTranh(nho, "hv9", { nghi: 0, bayGio: lau }).chan("x6"), false, "nghỉ 0 phiên thì chỉ còn luật của riêng học viên");
});

test("chỉ nhớ câu thật sự nằm trong nháp: so theo cụm từ liền, không phân biệt “e / em”, “ko / không”; câu có “…” xét từng mảnh", () => {
  const nhap = ["thầy vừa xem bài mình rồi nhe, em tập tiếp tới ô 12 rồi đó", "chỉ có 1 vấn đề là ô 9–12 em đang bị khựng", "lần tới em chỉ quay lại ô 9–12 đang sửa cho thầy xem nè, chưa cần gửi nguyên bài đâu", "thầy hóng bài của em lắm, T7 gửi lại bài thầy nhen"];
  const dua = ["thầy vừa xem bài mình rồi nhe", "hi em thầy vừa check nè", "chỉ có 1 vấn đề là …", "nhưng mà có 1 điểm này, …", "lần tới em chỉ quay lại ô … đang sửa cho thầy xem nè, chưa cần gửi nguyên bài đâu",
    "thầy chỉ cần nhận đoạn ô … trong video kế tiếp, những phần khác chưa cần gửi", "thầy hóng bài của e lắm", "… gửi lại bài thầy nhen", "mình tập thật chậm tới khi 4 ô trơn tru thì quay gửi luôn"];
  assert.deepEqual(cauTrongNhap(dua, nhap), ["thầy vừa xem bài mình rồi nhe", "chỉ có 1 vấn đề là …", "lần tới em chỉ quay lại ô … đang sửa cho thầy xem nè, chưa cần gửi nguyên bài đâu", "thầy hóng bài của e lắm", "… gửi lại bài thầy nhen"]);
  assert.deepEqual(cauTrongNhap(["câu ko có trong nháp đâu nha em"], nhap), []); assert.deepEqual(cauTrongNhap([], nhap), []); assert.deepEqual(cauTrongNhap(["ok", "…"], ["ok em"]), [], "mảnh dưới 3 từ thì không xét");
  assert.match(maHv("111_222"), /^[0-9a-f]{16}$/); assert.equal(maHv("111_222"), maHv("111_222")); assert.notEqual(maHv("111_222"), maHv("111_223"));
});

// Mỗi dòng thêm 5 biến thể giả ⇒ dòng nào cũng có ít nhất 6 câu để xoay.
const bt5 = (nhom, t) => [1, 2, 3, 4, 5].map((k) => ({ q: `BT${k} ${nhom} ${t}` }));
const form = { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 5–8" }] };
/** Viết lần lượt cho n học viên khác nhau; mỗi lượt coi như MỌI câu trong tủ đều vào nháp (khắt khe hơn thực tế). Trả mảng { mã dòng → câu } theo phiên. */
function chayNhieuHv(n, bienThe) {
  const nho = nhoRong(), out = [];
  for (let i = 0; i < n; i++) {
    const hv = "hv" + i, luc = T0 + i * GIO, l = luatTranh(nho, hv, { bayGio: luc });
    const nd = noiDungT(form, "", { xoay: true, rnd: hat(100 + i), bienThe, tranh: l.chan, tuoi: l.tuoi });
    out.push(nd.cauTheoMa); capNhatNho(nho, hv, nd.cauDua, luc);
  }
  return out;
}
const khoangCachNhoNhat = (phien, ma) => { const lan = new Map(); let min = Infinity; phien.forEach((p, i) => { const q = p[ma]; if (q == null) return; if (lan.has(q)) min = Math.min(min, i - lan.get(q)); lan.set(q, i); }); return min; };

test("tủ thuốc qua 14 học viên cùng lỗi: dòng có từ 6 câu thì một câu chỉ quay lại sau ít nhất 5 học viên khác", { skip: !CO_LOI_THAY && "máy này không có kho lời thầy trong data-private" }, () => {
  const phien = chayNhieuHv(14, bt5);
  const cacMa = [...new Set(phien.flatMap((p) => Object.keys(p)))]; assert.ok(cacMa.length >= 20);
  for (const ma of cacMa) assert.ok(khoangCachNhoNhat(phien, ma) >= 6, `${ma}: câu quay lại sau ${khoangCachNhoNhat(phien, ma) - 1} học viên`);
  // dòng gửi lại có mặt ở mọi lượt, đúng 6 câu (1 thật + 5 biến thể) ⇒ xoay vòng tròn đều: 6 lượt đầu là 6 câu khác nhau
  const gl = `gui_lai.${SO_THUOC.gui_lai[0].ma}`, sau6 = phien.slice(0, 6).map((p) => p[gl]);
  if (loiThayCua("gui_lai", SO_THUOC.gui_lai[0].t).length === 1) { assert.equal(new Set(sau6).size, 6); assert.equal(phien[6][gl], sau6[0], "lượt thứ 7 quay về câu lâu nhất chưa dùng"); }
});

test("dòng không đủ 6 câu: mọi câu đều đang nghỉ thì lấy câu LÂU NHẤT chưa dùng, không lặp câu của học viên ngay trước", () => {
  const bt2 = (nhom, t) => [{ q: `BT1 ${nhom} ${t}` }, { q: `BT2 ${nhom} ${t}` }]; // mỗi dòng 3–4 câu
  const phien = chayNhieuHv(12, bt2);
  for (const d of SO_THUOC.gui_lai) {
    const ma = `gui_lai.${d.ma}`, soCau = new Set([...loiThayCua("gui_lai", d.t).map((x) => x.q), ...bt2("gui_lai", d.t).map((x) => x.q)]).size;
    assert.equal(khoangCachNhoNhat(phien, ma), soCau, `${ma}: ${soCau} câu thì phải xoay vòng tròn đều`);
  }
  // không có luật tránh thì có lặp sát nhau (để chắc bài test trên đang đo đúng thứ cần đo)
  const tuDo = [...Array(12).keys()].map((i) => noiDungT(form, "", { xoay: true, rnd: hat(100 + i), bienThe: bt2 }).cauTheoMa);
  assert.ok(SO_THUOC.gui_lai.some((d) => khoangCachNhoNhat(tuDo, `gui_lai.${d.ma}`) === 1));
});

test("cùng một học viên trả bài nhiều lần: không nhận lại câu mình đã nhận khi dòng còn câu khác", () => {
  const nho = nhoRong(), daNhan = new Set(); const gl = `gui_lai.${SO_THUOC.gui_lai[0].ma}`;
  for (let lan = 0; lan < 5; lan++) {
    const luc = T0 + lan * 7 * 24 * GIO, l = luatTranh(nho, "A", { bayGio: luc });
    const nd = noiDungT(form, "", { xoay: true, rnd: hat(7), bienThe: bt5, tranh: l.chan, tuoi: l.tuoi });
    assert.ok(!daNhan.has(nd.cauTheoMa[gl]), `lần ${lan + 1} nhận lại câu cũ`); daNhan.add(nd.cauTheoMa[gl]);
    capNhatNho(nho, "A", nd.cauDua, luc);
    for (let k = 0; k < 8; k++) capNhatNho(nho, `khac${lan}_${k}`, [], luc + (k + 1) * GIO); // 8 học viên khác chen giữa: câu hết nghỉ với người khác, nhưng A vẫn không nhận lại
  }
  assert.equal(daNhan.size, 5);
});

test("câu mở / chuyển / kết: còn câu được phép thì chỉ bốc trong đó; mọi câu đang nghỉ thì đưa đúng một câu lâu nhất chưa dùng", () => {
  const KHO = { buoc: { mo: ["m1", "m2", "m3", "m4"].map((q) => ({ q, loai: "that", n: "M1" })), chuyen: [], ket: [{ q: "k1", loai: "that", n: "M1" }], ket_qua: [] }, dong: {} };
  const tuoi = (q) => ({ m1: 3, m2: 1, m3: 2, m4: 4 })[q] ?? 0;
  assert.deepEqual(bocKieu({ rnd: hat(1), chan: (q) => q !== "m3", tuoi, bienThe: false }, KHO).mo, ["m3"], "chỉ còn m3 được phép thì chỉ đưa m3, không độn câu đang nghỉ");
  assert.deepEqual(bocKieu({ rnd: hat(1), chan: () => true, tuoi, bienThe: false }, KHO).mo, ["m2"], "tất cả đang nghỉ: lấy câu lâu nhất chưa dùng");
  const tuDo = bocKieu({ rnd: hat(1), chan: () => false, bienThe: false }, KHO); assert.equal(tuDo.mo.length, 3); assert.deepEqual(tuDo.ket, ["k1"]);
  // xoay vòng qua 8 học viên với 4 câu mở: mỗi câu quay lại sau đúng 3 học viên khác khi lượt nào câu được đưa cũng vào nháp
  const nho = nhoRong(), da = [];
  for (let i = 0; i < 8; i++) { const l = luatTranh(nho, "hv" + i, { bayGio: T0 + i * GIO }), mo = bocKieu({ rnd: hat(50 + i), chan: l.chan, tuoi: l.tuoi, bienThe: false, soCau: 1 }, KHO).mo; assert.equal(mo.length, 1); da.push(mo[0]); capNhatNho(nho, "hv" + i, mo, T0 + i * GIO); }
  assert.equal(new Set(da.slice(0, 4)).size, 4); assert.deepEqual(da.slice(4), da.slice(0, 4));
});

test("chuẩn bị lượt viết với sổ nhớ: câu trong nháp của học viên trước không được đưa lại cho học viên sau khi dòng còn câu khác", { skip: !CO_LOI_THAY && "máy này không có kho lời thầy trong data-private" }, () => {
  const f = { ...form, hen: 3 }, card = { xung_ho: { cap: "em – thầy" } }, nho = nhoRong();
  const a = chuanBiT(f, { card, rnd: hat(31), hv: "A", nho: luatTranh(nho, "A", { bayGio: T0 }), bienThe: false });
  capNhatNho(nho, "A", a.daDua, T0);
  const b = chuanBiT(f, { card, rnd: hat(31), hv: "B", nho: luatTranh(nho, "B", { bayGio: T0 + GIO }), bienThe: false });
  const nhieuCau = Object.keys(a.nd.cauTheoMa).filter((ma) => { const m = ma.match(/^(\w+)\.(\w+)\.(\d+)$/); const l = m && SO_THUOC.loi.find((x) => x.ma === m[1]); return l && loiThayCua(`${m[1]}.${m[2]}`, l[m[2]][+m[3]].t).length >= 2; });
  assert.ok(nhieuCau.length >= 1, "ca thử phải có dòng nhiều câu");
  for (const ma of nhieuCau) if (b.nd.cauTheoMa[ma]) assert.notEqual(b.nd.cauTheoMa[ma], a.nd.cauTheoMa[ma], `${ma}: B nhận lại câu của A`);
  assert.ok(b.prompt.includes("GIỌNG LƯỢT NÀY"));
});
