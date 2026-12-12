// 02/12 tối (anh Dũng duyệt "Sửa phần khen", DL-048): khen theo ĐIỂM TỐT thầy bấm; thầy không bấm, không gõ thì AI không được khen chung chung.
// Không gọi AI, không gọi Pancake.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { SO_THUOC, noiDungT, DIEM_TOT, soThuocChoTienIch } from "../server/so-thuoc.mjs";
import { promptVietT, kiemTra, kiemLoiCu, ngayHen, KHEN_CHUNG } from "../server/prompts.mjs";
import { bocKieu, GOC_KHEN } from "../server/kho-cau.mjs";
import { chuanBiT } from "../server/sua-bai-t.mjs";
import { nhoRong, luatTranh, capNhatNho } from "../server/nho-cau.mjs";
import { checkUnconfirmedOldErrors, GENERIC_PRAISE_PATTERN } from "../extension/content/drafting/validator.js";
const CO_LOI_THAY = existsSync(new URL("../data-private/ref-sua-bai/so-thuoc/loi-thay.json", import.meta.url)); // kho lời thầy thật, chỉ có trên máy có data-private

const form = { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 9–12" }] }, card = { xung_ho: { cap: "em – thầy" } };

test("danh sách điểm tốt: có điểm kỹ thuật (nhịp, nốt, tay…) và điểm lấy từ sổ thuốc; mã không trùng; gửi được cho tiện ích", () => {
  const ma = DIEM_TOT.map((d) => d.ma); assert.equal(new Set(ma).size, ma.length); assert.ok(ma.length >= 10);
  for (const m of ["nhip_deu", "dung_not", "troi_chay", "tay_dep", "thuoc_bai", "tien_bo"]) assert.ok(ma.includes(m), `thiếu điểm tốt: ${m}`);
  for (const d of DIEM_TOT) { assert.ok(d.nhan && d.nhan.length <= 22, `nhãn nút quá dài: ${d.nhan}`); assert.ok(d.t && d.t.length >= 6); }
  // điểm trùng mã với sổ thuốc thì lấy đúng chữ của sổ thuốc; "sửa được lỗi cũ" không nằm ở đây vì đã có nút Còn / Hết
  assert.equal(DIEM_TOT.find((d) => d.ma === "cho_kho").t, SO_THUOC.khen.find((k) => k.ma === "cho_kho").t); assert.ok(!ma.includes("lan_truoc"));
  assert.deepEqual(soThuocChoTienIch().diemTot.map((d) => Object.keys(d).sort().join()), DIEM_TOT.map(() => "ma,nhan,t"));
});

test("tủ gửi AI: thầy bấm điểm tốt thì chỉ khen các điểm đó (tối đa 4); không bấm, không gõ thì cấm khen kỹ thuật và khen chung chung", { skip: !CO_LOI_THAY && "máy này không có kho lời thầy trong data-private" }, () => {
  const co = noiDungT({ ...form, khenChon: ["nhip_deu", "cho_kho", "mã lạ", "nhip_deu"], khen: "bấm phím dứt khoát hơn" });
  assert.match(co.text, /KHEN · ĐIỂM TỐT GV THẤY TRONG CLIP \(khen ĐÚNG các điểm này bằng câu của riêng lượt này[^\n]*không lặp lại nguyên chữ của mục; không thêm điểm tốt khác\):/);
  assert.ok(co.text.includes("   - [khen.nhip_deu] nhịp đều\n"), "điểm kỹ thuật chỉ đưa TÊN điểm, không đưa câu mô tả (AI chép nguyên câu mô tả cho mọi học viên)"); assert.ok(!co.text.includes("tốc độ ổn định")); assert.match(co.text, /   - \[khen\.cho_kho\] “[^”]+” \(ý: đàn được chỗ nhiều học viên hay vướng\)/, "điểm có trong sổ thuốc thì kèm lời thầy");
  assert.ok(co.text.includes("   - GV ghi thêm: bấm phím dứt khoát hơn")); assert.equal((co.text.match(/\[khen\./g) || []).length, 2, "mã lạ và mã lặp bị bỏ"); assert.equal(co.coKhen, true);
  assert.equal((noiDungT({ ...form, khenChon: DIEM_TOT.map((d) => d.ma) }).text.match(/\[khen\./g) || []).length, 4, "tối đa 4 điểm");
  assert.equal(noiDungT({ ...form, khen: "tay đẹp" }).coKhen, true);
  const ko = noiDungT(form);
  assert.equal(ko.coKhen, false); assert.ok(!ko.text.includes("[khen.")); assert.ok(!ko.text.includes("tự tìm điều đáng ghi nhận"), "bỏ lời dặn cũ khiến AI khen chung chung");
  assert.match(ko.text, /KHEN: \(GV không bấm, không ghi điểm tốt nào\. KHÔNG khen kỹ thuật và KHÔNG khen chung chung kiểu "đi đúng hướng"/); assert.match(ko.text, /Bước Khen chỉ là MỘT câu nêu sự việc nối lần trước/); assert.match(ko.text, /lỗi lần trước GV xác nhận ĐÃ HẾT ở mục dưới thì vẫn khen đích danh/);
  // xoay câu (viết thật) vẫn có mục khen; qua bài cũng vậy
  assert.ok(noiDungT({ ...form, khenChon: ["cho_kho"] }, "", { xoay: true, rnd: () => 0.3 }).cauTheoMa["khen.cho_kho"]); assert.match(noiDungT({ kq: "qua_bai", giao: "8", khenChon: ["troi_chay"] }).text, /\[khen\.troi_chay\]/);
});

test("câu lệnh: khen chỉ theo mục KHEN; không có điểm tốt thì không khen chung chung", () => {
  const p = promptVietT(card, { kq: "con_loi", hen: 3 }, noiDungT(form).text);
  assert.match(p, /KHEN chỉ theo mục KHEN của NỘI DUNG GV CHO \(điểm tốt GV bấm hoặc ghi\) và lỗi lần trước GV xác nhận ĐÃ HẾT/); assert.match(p, /GV không cho điểm tốt nào thì KHÔNG khen kỹ thuật và KHÔNG khen chung chung/);
  assert.ok(!p.includes("tự tìm điều đáng ghi nhận"));
});

test("phần kiểm: bước Khen có câu chung chung khi thầy chưa cho điểm tốt nào thì báo; có điểm tốt, có lỗi cũ đã hết, hoặc câu nằm ở bước khác thì không", () => {
  const h = ngayHen(3), bb = ["thầy vừa xem bài rồi nè", "em vẫn giữ được nhịp học, vậy là mình đang đi đúng hướng đó", "ô 9–12 em còn khựng á", "khoanh ô 9–12 tập chậm nha", `hẹn em ${h.thu} nhen`], buoc = ["chao", "khen", "che", "sua", "hen"];
  const dong = (o, b = bb) => kiemTra(b, card, 3, { ban: "T", buoc, ...o }).filter(([, t]) => /hen chung chung/.test(t));
  assert.deepEqual(dong({}), [[false, "Khen chung chung (“giữ được nhịp học”) khi thầy chưa bấm điểm tốt nào: bấm điểm tốt hoặc bỏ câu này"]]);
  assert.deepEqual(dong({ coKhen: true }), [], "thầy đã bấm / gõ điểm tốt"); assert.deepEqual(dong({ loiCu: [{ ten: "Fa#", tt: "het" }] }), [], "có lỗi cũ thầy xác nhận đã hết");
  const suViec = [bb[0], "lần trước thầy giao tập tiếp tới ô 12, em đã trả đủ phần đó rồi nè", ...bb.slice(2)];
  assert.deepEqual(dong({}, suViec), [[true, "Không khen chung chung khi thầy chưa bấm điểm tốt"]], "câu nêu sự việc thì đạt");
  const oChao = ["nghe em kể vậy thầy thấy sự cố gắng đó đáng quý lắm nè", "lần trước thầy giao tới ô 12, em đã trả đủ rồi nè", ...bb.slice(2)];
  assert.equal(dong({}, oChao)[0][0], true, "câu ở bước Chào (đáp tâm sự) không bị bắt");
  assert.deepEqual(kiemTra(bb, card, 3, { ban: "T" }).filter(([, t]) => /hen chung chung/.test(t)), [], "không có nhãn bước thì không kiểm"); assert.deepEqual(kiemTra(bb, card, 3, { ban: "S", buoc }).filter(([, t]) => /hen chung chung/.test(t)), [], "chỉ bản Sửa bài");
  for (const c of ["đi đúng hướng", "giữ được nhịp học", "đáng ghi nhận", "có cố gắng", "tốt lắm"]) assert.ok(KHEN_CHUNG.test(c)); for (const c of ["8 ô đầu ổn rồi", "em đã trả đủ phần thầy giao", "nhịp đều hơn lần trước"]) assert.ok(!KHEN_CHUNG.test(c), c);
});

test("tiện ích: có nút điểm tốt, giới hạn 4 nút, và bản sao luật kiểm khen chung chung", () => {
  const oneTapSrc = readFileSync(new URL("../extension/content/drafting/one-tap-form.js", import.meta.url), "utf8");
  const validatorSrc = readFileSync(new URL("../extension/content/drafting/validator.js", import.meta.url), "utf8");
  for (const x of ["data-praise-chip", "catalog.diemTot", "MAX_PRAISE_CHIPS = 4", "Điểm tốt thầy thấy trong clip"]) {
    assert.ok(oneTapSrc.includes(x), `tiện ích thiếu: ${x}`);
  }
  assert.ok(validatorSrc.includes("Khen chung chung (“${genericMatch}”) khi thầy chưa bấm điểm tốt nào: bấm điểm tốt hoặc bỏ câu này"));
  assert.equal(GENERIC_PRAISE_PATTERN.source, KHEN_CHUNG.source, "biểu thức khen chung chung ở tiện ích phải giống máy chủ");
});

test("luật “khen lỗi cũ đã sửa” không bắt nhầm câu nêu sự việc nối lần trước; câu nói lỗi cũ đã sửa thì vẫn bắt", () => {
  for (const c of ["thầy nhớ lần trước mình đã ổn 8 ô đầu và tập tiếp tới ô 12 rồi nè", "lần trước thầy dặn tập tới ô 12, nay em đã trả đủ phần đó rồi nè", "lần này chị đã trả tiếp phần ô 9–12 như thầy dặn lần trước rồi ạ"]) assert.equal(kiemLoiCu([c], [])[0], true, c);
  for (const c of ["lỗi lần trước thầy dặn em sửa được rồi nè", "chỗ sai hôm trước giờ hết rồi đó", "lần trước thầy nhắc cổ tay, lần này em đã sửa rồi nè"]) assert.equal(kiemLoiCu([c], [])[0], false, c);
  assert.equal(kiemLoiCu(["mình đã sửa Fa# ở ô 3 rồi nè"], [{ ten: "Fa# ở ô 3", tt: null }])[0], false, "lỗi cũ có tên thì vẫn bắt theo tên");
  assert.equal(checkUnconfirmedOldErrors(["thầy nhớ lần trước mình đã ổn 8 ô đầu và tập tiếp tới ô 12 rồi nè"], [])[0], true);
  assert.equal(checkUnconfirmedOldErrors(["lỗi lần trước thầy dặn em sửa được rồi nè"], [])[0], false);
});

test("góc khen: chỉ có khi thầy cho điểm tốt; mỗi lượt một góc, 5 học viên liền nhau nhận 5 góc khác nhau; góc được ghi vào câu lệnh", () => {
  const KHO = { buoc: {}, dong: {} }, rnd = (h) => () => ((h = (h * 1103515245 + 12345) % 2147483648) / 2147483648);
  assert.equal(bocKieu({ coKhen: false, rnd: rnd(1) }, KHO).gocKhen, null); assert.ok(GOC_KHEN.includes(bocKieu({ coKhen: true, rnd: rnd(1) }, KHO).gocKhen)); assert.equal(GOC_KHEN.length, 5);
  const nho = nhoRong(), da = [];
  for (let i = 0; i < 10; i++) { const l = luatTranh(nho, "hv" + i, { bayGio: 1e12 + i * 36e5 }), g = bocKieu({ coKhen: true, rnd: rnd(9 + i), chan: l.chan, tuoi: l.tuoi }, KHO).gocKhen; da.push(g); capNhatNho(nho, "hv" + i, [g], 1e12 + i * 36e5); }
  assert.equal(new Set(da.slice(0, 5)).size, 5, "5 học viên đầu: 5 góc khác nhau"); assert.deepEqual(da.slice(5), da.slice(0, 5), "hết góc mới thì quay lại góc lâu nhất chưa dùng");
  const r = chuanBiT({ ...form, khenChon: ["nhip_deu"], hen: 3 }, { card, daDung: [], bienThe: false, rnd: rnd(3) });
  assert.ok(r.kieu.gocKhen && r.prompt.includes(`- Góc KHEN của lượt này (GV đã bấm điểm tốt): ${r.kieu.gocKhen}.`)); assert.ok(r.daDua.includes(r.kieu.gocKhen), "góc khen cũng được nhớ để nghỉ 5 học viên");
  const k = chuanBiT({ ...form, hen: 3 }, { card, daDung: [], bienThe: false, rnd: rnd(3) }); assert.equal(k.kieu.gocKhen, null); assert.ok(!k.prompt.includes("Góc KHEN của lượt này"));
});
