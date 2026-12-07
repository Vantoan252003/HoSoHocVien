// 02/12 (anh Dũng duyệt, DL-045): bản "Sửa bài" không rập khuôn giữa các học viên.
// Kho câu lai (câu thật + biến thể AI viết, biến thể chỉ dùng khi quản lý đã bật), mỗi lượt một kiểu, giọng theo mức thân.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { noiDungT } from "../server/so-thuoc.mjs";
import { promptVietT, kiemTra, ngayHen, doiTuDoi } from "../server/prompts.mjs";
import { boc, cauDuocDung, bocKieu, bienTheCua, NUOC_DI, CHO } from "../server/kho-cau.mjs";
import { mucThan, chuanBiT, MUC_THEO_MAU } from "../server/sua-bai-t.mjs";
const CO_LOI_THAY = existsSync(new URL("../data-private/ref-sua-bai/so-thuoc/loi-thay.json", import.meta.url)); // kho lời thầy thật, chỉ có trên máy có data-private

/** Ngẫu nhiên có hạt giống, để test lặp lại được. */
const hat = (s) => () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const KHO = {
  buoc: {
    mo: [{ q: "mở thật 1", loai: "that", n: "M1" }, { q: "dạ mở thật kính", loai: "that", n: "M2", kinh: true }, { q: "kkk mở thật thân", loai: "that", n: "M3", than: true },
      { q: "mở biến thể 1", loai: "bien_the" }, { q: "mở biến thể 2", loai: "bien_the" }, { q: "mở biến thể thân", loai: "bien_the", than: true }],
    chuyen: [{ q: "chuyển thật", loai: "that", n: "M1" }, { q: "chỉ có 1 vấn đề là …", loai: "that", n: "M2", sl: "mot" }, { q: "còn mấy chỗ nữa", loai: "bien_the", sl: "nhieu" }, { q: "chuyển biến thể", loai: "bien_the" }],
    ket: [{ q: "kết thật", loai: "that", n: "M1" }, { q: "kết biến thể", loai: "bien_the" }],
    ket_qua: [{ q: "kết qua bài thật", loai: "that", n: "M1" }],
  },
  dong: { "gui_lai::quay lại đoạn lỗi": [{ q: "biến thể dòng", loai: "bien_the" }] },
};

test("kho câu: biến thể chỉ dùng khi đã bật; câu thân chỉ cho học viên thân; câu kính ngữ không dùng với học viên xưng em; câu đếm số chỗ theo số lỗi GV bấm", () => {
  const q = (cho, dk) => cauDuocDung(cho, { bienThe: false, ...dk }, KHO).map((c) => c.q);
  assert.deepEqual(q("mo", {}), ["mở thật 1"]);
  assert.deepEqual(q("mo", { than: true, kinh: true }), ["mở thật 1", "dạ mở thật kính", "kkk mở thật thân"]);
  assert.deepEqual(q("mo", { bienThe: true }), ["mở thật 1", "mở biến thể 1", "mở biến thể 2"]);
  assert.deepEqual(q("mo", { bienThe: true, tranh: ["mở thật 1", "mở biến thể 2"] }), ["mở biến thể 1"]);
  assert.deepEqual(q("chuyen", { bienThe: true }), ["chuyển thật", "chuyển biến thể"], "không biết số lỗi thì không dùng câu có đếm");
  assert.deepEqual(q("chuyen", { bienThe: true, soLoi: 1 }), ["chuyển thật", "chỉ có 1 vấn đề là …", "chuyển biến thể"]);
  assert.deepEqual(q("chuyen", { bienThe: true, soLoi: 3 }), ["chuyển thật", "còn mấy chỗ nữa", "chuyển biến thể"]);
  assert.deepEqual(bienTheCua("gui_lai", "quay lại đoạn lỗi", { bienThe: false }, KHO), []);
  assert.deepEqual(bienTheCua("gui_lai", "quay lại đoạn lỗi", { bienThe: true }, KHO).map((c) => c.q), ["biến thể dòng"]);
  assert.deepEqual(CHO, ["mo", "chuyen", "ket", "ket_qua"]);
});

test("bốc kiểu của lượt: không lặp trong lượt, tránh câu vừa dùng, hết câu thì bốc lại; qua bài thì không có câu chuyển và dùng câu kết riêng", () => {
  assert.deepEqual(boc([1, 2, 3], 5, hat(1)).sort(), [1, 2, 3]); assert.equal(new Set(boc([1, 2, 3, 4, 5, 6], 4, hat(2))).size, 4);
  const k = bocKieu({ bienThe: true, soLoi: 2, rnd: hat(3), daDung: ["mở thật 1"], soCau: 2 }, KHO);
  assert.equal(k.mo.length, 2); assert.ok(!k.mo.includes("mở thật 1"), "tránh câu vừa dùng"); assert.ok(k.mo.every((x) => !/thân|kính/.test(x)));
  assert.equal(k.nuoc.length, 2); assert.ok(k.nuoc.every((n) => NUOC_DI.co_loi.includes(n))); assert.notEqual(k.nuoc[0], k.nuoc[1]);
  // đã dùng gần hết: bốc lại trong cả kho, không trả rỗng
  assert.equal(bocKieu({ bienThe: false, rnd: hat(4), daDung: ["mở thật 1"], soCau: 1 }, KHO).mo[0], "mở thật 1");
  const q = bocKieu({ coLoi: false, bienThe: true, rnd: hat(5), daDung: [] }, KHO);
  assert.deepEqual(q.chuyen, []); assert.deepEqual(q.ket, ["kết qua bài thật"]); assert.ok(q.nuoc.every((n) => NUOC_DI.qua_bai.includes(n)));
  // Đạt, còn lưu ý: vẫn có câu chuyển, nhưng câu kết là câu giao phần mới
  const d = bocKieu({ coLoi: true, giaoMoi: true, soLoi: 1, bienThe: true, rnd: hat(7), daDung: [] }, KHO);
  assert.ok(d.chuyen.length > 0); assert.deepEqual(d.ket, ["kết qua bài thật"]);
  // học viên thân: ít nhất nửa số câu là câu thân (khi kho có)
  for (let s = 1; s <= 20; s++) assert.ok(bocKieu({ than: true, bienThe: true, rnd: hat(s), daDung: [], soCau: 2 }, KHO).mo.some((x) => /thân/.test(x)), `hạt ${s}`);
  // kho rỗng (máy không có data-private): vẫn chạy, chỉ còn nước đi
  const r = bocKieu({ rnd: hat(6), daDung: [] }, { buoc: {}, dong: {} });
  assert.deepEqual([r.mo, r.chuyen, r.ket], [[], [], []]); assert.equal(r.nuoc.length, 2);
});

test("mức thân: thầy chọn tay > nhãn quản lý (chỉ đọc) > AI tự xét; không có nhãn hoặc nhãn chưa rõ thì AI tự xét", () => {
  assert.deepEqual(MUC_THEO_MAU, { xanh: "than", vang: "lich_su", do: "cang" });
  assert.equal(mucThan("", "xanh").muc, "than"); assert.equal(mucThan(undefined, "vang").muc, "lich_su"); assert.equal(mucThan(null, "do").muc, "cang");
  assert.deepEqual(mucThan("lich_su", "xanh"), { muc: "lich_su", nguon: "thầy chọn" });
  for (const m of [null, undefined, "chua_ro", "tím"]) assert.equal(mucThan("", m).muc, "tu_xet");
  // hội thoại trong đợt chấm mù: không dùng nhãn, AI không tự xét (giữ sạch bài chấm mù); thầy bấm tay thì vẫn theo thầy
  assert.deepEqual(mucThan("", "xanh", { khongTuXet: true }), { muc: "lich_su", nguon: "mặc định" });
  assert.equal(mucThan("", null, { khongTuXet: true }).muc, "lich_su"); assert.equal(mucThan("than", null, { khongTuXet: true }).muc, "than");
  assert.equal(mucThan("bậy", "do").muc, "cang", "giá trị lạ từ khung thì bỏ qua");
});

test("tủ thuốc xoay: mỗi lượt một phần tủ (ít nhất 2 dòng mỗi nhóm), hai hạt khác nhau cho hai tủ khác nhau; không xoay thì như cũ", { skip: !CO_LOI_THAY && "máy này không có kho lời thầy trong data-private" }, () => {
  const form = { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 5–8" }, { ma: "co_tay", viTri: "" }] };
  const day = noiDungT(form).text, a = noiDungT(form, "", { xoay: true, rnd: hat(11) }), b = noiDungT(form, "", { xoay: true, rnd: hat(12) });
  assert.equal(noiDungT(form).text, day, "không xoay thì ổn định"); assert.notEqual(a.text, b.text); assert.equal(a.soLoi, 2);
  const ma = (t, g) => (t.match(new RegExp(`\\[khung\\.${g}\\.\\d+\\]`, "g")) || []);
  for (const g of ["nguyen_nhan", "vi_sao", "cach_tap", "lieu"]) {
    const du = ma(day, g).length, con = ma(a.text, g).length;
    assert.ok(con >= Math.min(2, du) && con <= du, `${g}: ${con}/${du}`);
    if (du > 2) assert.ok(con < du, `${g}: nhóm dài phải bớt dòng`);
    for (const m of ma(a.text, g)) assert.ok(day.includes(m));
  }
  // 03/12 (DL-049): cổ tay là lỗi về tay nên tool đưa lên LỖI 1, khựng xuống LỖI 2
  assert.match(a.text, /LỖI 2 \[mã: khung\] .* — GV ghi vị trí: ô 5–8/); assert.match(a.text, /LỖI 1 \[mã: co_tay\]/); assert.match(a.text, /TỦ GỬI LẠI/);
  // biến thể của dòng chỉ được bốc khi hàm bienThe trả câu
  const c = noiDungT(form, "", { xoay: true, rnd: () => 0.999, bienThe: (nhom) => (nhom === "gui_lai" ? [{ q: "CÂU BIẾN THỂ GỬI LẠI" }] : []) });
  assert.ok(c.text.includes("“CÂU BIẾN THỂ GỬI LẠI”")); assert.ok(!a.text.includes("CÂU BIẾN THỂ"));
  // nhớ câu vừa đưa cho AI: lượt sau (học viên sau) không nhận lại đúng câu đó khi dòng còn câu khác; hết câu khác thì vẫn có câu
  const bt = (nhom, t) => [{ q: `BT1 ${nhom} ${t}` }, { q: `BT2 ${nhom} ${t}` }];
  const l1 = noiDungT(form, "", { xoay: true, rnd: hat(13), bienThe: bt }), l2 = noiDungT(form, "", { xoay: true, rnd: hat(13), bienThe: bt, tranh: l1.cauDua });
  assert.ok(l1.cauDua.length >= 10); assert.ok(l1.cauDua.every((q) => l1.text.includes(`“${q}”`)));
  assert.ok(l2.cauDua.every((q) => !l1.cauDua.includes(q)), "lượt sau còn lặp câu của lượt trước");
  const het = noiDungT(form, "", { xoay: true, rnd: hat(13), tranh: noiDungT(form, "", { xoay: true, rnd: hat(13) }).cauDua });
  assert.ok(het.cauDua.length >= 10, "dòng chỉ có một câu thì vẫn phải có câu");
  assert.deepEqual(noiDungT(form).cauDua, [], "không xoay thì không tính là đã đưa");
});

test("câu lệnh: mỗi lượt một kiểu (nước đi tả bằng lời, câu của kho, không còn câu mẫu cố định); giọng theo mức thân; chỉ khi AI tự xét mới đòi trả mức", () => {
  const card = { xung_ho: { cap: "em – thầy" } }, kieu = { nuoc: ["NƯỚC A", "NƯỚC B"], mo: ["MỞ KHO"], chuyen: ["CHUYỂN KHO"], ket: ["KẾT KHO"] };
  const p = (mucThan, k = kieu) => promptVietT(card, { kq: "con_loi", hen: 3 }, "x", {}, { kieu: k, mucThan });
  const than = p("than");
  for (const x of ["MỖI LƯỢT MỘT KIỂU", "(a) NƯỚC A; (b) NƯỚC B", "“MỞ KHO”", "“CHUYỂN KHO”", "“KẾT KHO”", "GIỌNG LƯỢT NÀY: THÂN", "đổi xưng hô cho khớp học viên này"]) assert.ok(than.includes(x), `thiếu: ${x}`);
  assert.ok(!than.includes('"muc_than"')); assert.ok(!than.includes("CÁCH DẪN DẮT"));
  assert.match(than, /GIỌNG LƯỢT NÀY: THÂN[^\n]*KHÔNG tiếng lóng \("ngó", "tám"/, "thân nhưng vẫn chuyên nghiệp (anh Dũng 02/12)");
  assert.match(p("lich_su"), /GIỌNG LƯỢT NÀY: LỊCH SỰ[^\n]*KHÔNG "kkk"/); assert.match(p("cang"), /GIỌNG LƯỢT NÀY: NGHIÊM[^\n]*KHÔNG đùa/);
  for (const tx of [p("tu_xet"), p(undefined)]) { assert.match(tx, /GIỌNG LƯỢT NÀY: BẠN TỰ XÉT/); assert.match(tx, /Không chắc thì giữ mức lịch sự/); assert.ok(tx.includes('"muc_than":"than | lich_su | cang","vi_sao"')); }
  // câu mẫu cố định (đo 02/12: bị AI chép lại ở mọi nháp) không còn nằm trong câu lệnh như câu để dùng
  const khong = promptVietT(card, { kq: "con_loi", hen: 3 }, "x");
  for (const cu of ["tập kiểu này vài hôm là em sẽ thấy", "thầy hóng clip"]) assert.ok(!khong.includes(cu), `còn câu mẫu cố định: ${cu}`);
  assert.match(promptVietT(card, { kq: "qua_bai", hen: 3 }, "x", {}, { kieu: { nuoc: ["N1", "N2"], mo: [], chuyen: [], ket: ["K"] }, mucThan: "than" }), /Kiểu KẾT của lượt này/);
});

test("kiểm giọng: lịch sự / nghiêm mà có “kkk”, “haha” thì báo; thân hoặc AI tự chọn thân thì không", () => {
  const h = ngayHen(3), card = { xung_ho: { cap: "em – thầy" } };
  const bb = ["thầy xem clip rồi nè kkk", "ô 5 em còn khựng á", "khoanh ô 5 tập chậm nha", `hẹn em ${h.thu} nhen`];
  const sai = (giong, ban = "T") => kiemTra(bb, card, 3, { ban, giong }).filter(([ok]) => !ok).map(([, t]) => t);
  assert.ok(sai("lich_su").includes("Giọng lịch sự: không “kkk”, không đùa")); assert.ok(sai("cang").includes("Giọng nghiêm: không “kkk”, không đùa"));
  assert.deepEqual(sai("than"), []); assert.deepEqual(sai(null), []); assert.deepEqual(sai("lich_su", "S"), [], "chỉ bản Sửa bài mới kiểm giọng");
  assert.ok(!kiemTra(["thầy xem clip rồi nè", ...bb.slice(1)], card, 3, { ban: "T", giong: "cang" }).some(([ok, t]) => !ok && /Giọng/.test(t)));
});

test("chuẩn bị lượt viết: nhãn quản lý → giọng (không lộ màu vào câu lệnh), thầy chọn tay thì theo thầy; hai lượt cùng form cho hai câu lệnh khác nhau", { skip: !CO_LOI_THAY && "máy này không có kho lời thầy trong data-private" }, () => {
  const form = { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 5–8" }], hen: 3 }, card = { xung_ho: { cap: "em – thầy" } };
  const a = chuanBiT(form, { card, nhanMau: "do", rnd: hat(21), daDung: [], bienThe: false }), b = chuanBiT(form, { card, nhanMau: "do", rnd: hat(22), daDung: [], bienThe: false });
  assert.equal(a.giong.muc, "cang"); assert.equal(a.giong.nguon, "theo nhãn quản lý đã gán"); assert.match(a.prompt, /GIỌNG LƯỢT NÀY: NGHIÊM/);
  assert.ok(!/chemistry|nhãn quản lý|màu (xanh|vàng|đỏ)/i.test(a.prompt), "không đưa màu / nhãn vào câu lệnh");
  assert.notEqual(a.prompt, b.prompt); assert.equal(a.kieu.nuoc.length, 2); assert.equal(a.nd.soLoi, 1); assert.ok(a.mau.length <= 2);
  assert.deepEqual(a.daDua, [...a.kieu.mo, ...a.kieu.chuyen, ...a.kieu.ket, ...a.nd.cauDua], "câu cần nhớ = câu của kho + câu của tủ thuốc đã đưa");
  const sau = chuanBiT(form, { card, nhanMau: "do", rnd: hat(21), daDung: a.daDua, bienThe: false });
  assert.ok(sau.nd.cauDua.some((q) => !a.nd.cauDua.includes(q)), "cùng hạt giống nhưng đã nhớ câu lượt trước thì tủ phải đổi câu ở dòng có nhiều câu");
  assert.equal(chuanBiT({ ...form, giong: "than" }, { card, nhanMau: "do", rnd: hat(23), daDung: [], bienThe: false }).giong.muc, "than");
  const t = chuanBiT(form, { card, rnd: hat(24), daDung: [], bienThe: false });
  assert.equal(t.giong.muc, "tu_xet"); assert.ok(t.prompt.includes('"muc_than"'));
  const mu = chuanBiT(form, { card, nhanMau: null, khongTuXet: true, rnd: hat(26), daDung: [], bienThe: false });
  assert.equal(mu.giong.muc, "lich_su"); assert.ok(!mu.prompt.includes('"muc_than"'), "đợt chấm mù: không hỏi AI mức thân");
  assert.equal(chuanBiT({ kq: "qua_bai", giao: "dong", hen: 3 }, { card, rnd: hat(25), daDung: [], bienThe: false }).kieu.chuyen.length, 0);
});

// Kho thật nằm trong data-private (không commit): máy có thì soát, máy không có thì bỏ qua.
const F_KHO = new URL("../data-private/ref-sua-bai/so-thuoc/kho-cau.json", import.meta.url);
test("kho câu thật (nếu có): mở / chuyển / kết CHỈ câu thật của Thầy Minh, có mã ca, không thuộc ca giữ kín; biến thể thân bài nghiêm, chuyên nghiệp (không “ạ/dạ”, không “kkk”, không “ngó / tám”, nhiều nhất một từ đệm)", { skip: !existsSync(F_KHO) }, () => {
  const kho = JSON.parse(readFileSync(F_KHO, "utf8")), D = new URL("../data-private/ref-sua-bai/", import.meta.url);
  const doc = (f, md) => { try { return JSON.parse(readFileSync(new URL(f, D), "utf8")); } catch { return md; } };
  const cam = new Set([...doc("thu-nghiem-ab/GIU_KIN.json", { ca: [] }).ca, ...doc("vong-2/ca.json", []).map((c) => c.refId)]);
  for (const cho of CHO) {
    const ds = kho.buoc?.[cho] || []; assert.ok(ds.length >= 3, `${cho}: thiếu câu thật`);
    const q = ds.map((c) => c.q); assert.equal(new Set(q).size, q.length, `${cho}: câu trùng`);
    for (const c of ds) {
      // 02/12 tối (anh Dũng): "mở và kết chỉ cần các câu mẫu giọng thầy thôi, không cần thêm biến thể"
      assert.equal(c.loai, "that", `${cho}: còn câu không phải câu thật: ${c.q}`);
      assert.ok(typeof c.q === "string" && c.q.length >= 8 && !/\[HV\]|\[LINK\]/.test(c.q), `${cho}: ${c.q}`);
      assert.match(String(c.n), /^M/); assert.ok(!cam.has(c.n), `câu thật lấy từ ca giữ kín: ${c.n}`);
    }
  }
  const DEM = /(^|[^\p{L}])(nè|nha|nhé|nhen|nhe|hen|đó|á|luôn|nghen|ha)([^\p{L}]|$)/giu;
  for (const [k, ds] of Object.entries(kho.dong || {})) {
    assert.match(k, /^[a-z_.]+::.+/);
    for (const c of ds) {
      assert.equal(c.loai, "bien_the");
      assert.ok(c.q && !/(^|[^\p{L}])(ạ|dạ|kk+|haha+|hihi+)([^\p{L}]|$)|:\)\)|\^\^|!!/iu.test(c.q), `${k}: ${c.q}`);
      assert.deepEqual(doiTuDoi(c.q.toLowerCase()), [], `biến thể dùng từ không phải của đội hoặc tiếng lóng: ${c.q}`);
      assert.ok((c.q.match(DEM) || []).length <= 1, `biến thể có hơn một từ đệm: ${c.q}`);
    }
  }
});
