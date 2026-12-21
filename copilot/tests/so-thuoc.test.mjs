// 02/12: phương án Sổ thuốc (ban "S") — chữ cho câu lệnh do code soạn từ lựa chọn của GV; AI chỉ diễn đạt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { SO_THUOC, noiDungS, timBai, soThuocChoTienIch, NHOM_THEO_KQ, loiThayCua, soDongCoLoiThay } from "../server/so-thuoc.mjs";
import { promptVietS, kiemTra, ngayHen, tachBuoc, kiemThuTu, docJSON } from "../server/prompts.mjs";

test("sổ thuốc: đủ nhóm, mỗi dòng có chữ và mã nguồn", () => {
  assert.ok(SO_THUOC.loi.length >= 10);
  for (const l of SO_THUOC.loi) for (const g of ["nguyen_nhan", "vi_sao", "cach_tap", "lieu", "song_song", "tran_an"]) {
    assert.ok(Array.isArray(l[g]), `${l.ma} thiếu nhóm ${g}`);
    for (const d of l[g]) { assert.ok(d.t && d.t.length < 160, `${l.ma}.${g}: dòng rỗng hoặc quá dài`); assert.ok(d.n?.length, `${l.ma}.${g}: thiếu nguồn`); }
  }
  // tiện ích coi trường "loi" là báo lỗi ⇒ dữ liệu gửi tiện ích không được có trường đó
  const ti = soThuocChoTienIch(); assert.equal(ti.loi, undefined); assert.equal(ti.dsLoi.length, SO_THUOC.loi.length);
});

test("noiDungS · Còn lỗi: đúng thứ tự, đúng dòng GV chọn, có vị trí và gửi lại; không tự đặt vị trí", () => {
  const r = noiDungS({ kq: "con_loi", sLoi: [
    { ma: "khung", viTri: "ô 9–12 tay trái", chon: ["cach_tap.0", "lieu.0", "song_song.0"] },
    { ma: "co_tay", viTri: "", chon: ["vi_sao.0"] }],
  guiLai: "doan_loi", guiLaiO: "ô 9–12", khenChon: ["lan_truoc"], dapHv: ["tre_ban"], giao: "8" });
  assert.match(r.text, /1\. Khựng, vấp, chưa trôi chảy — vị trí: ô 9–12 tay trái/);
  assert.ok(r.text.includes(SO_THUOC.loi.find((l) => l.ma === "khung").cach_tap[0].t));
  assert.ok(!r.text.includes("Cách nói sửa song song"), "nhóm không hiện ở khung Còn lỗi thì không được lọt vào");
  assert.match(r.text, /2\. Cổ tay thấp.*KHÔNG tự đặt vị trí/);
  assert.match(r.text, /GỬI LẠI: .*\(ô 9–12\)/);
  assert.ok(!r.text.includes("GIAO TIẾP"), "Còn lỗi thì không giao phần mới");
  assert.equal(r.flow, 0); assert.equal(r.trong, false);
});

test("noiDungS · Qua bài: bỏ qua lỗi còn sót từ lần chọn trước; chỗ khó chỉ lấy từ bảng khi khớp đúng một bài", () => {
  const r = noiDungS({ kq: "qua_bai", sLoi: [{ ma: "khung", chon: ["cach_tap.0"] }], giao: "8", baiMoi: "Passacaglia Handel", khoChon: ["1"], quyTac: ["0"] });
  assert.ok(!/LỖI|LƯU Ý/.test(r.text));
  assert.match(r.text, /GIAO TIẾP: 8 ô nhịp tiếp theo · bài\/đoạn: PASSACAGLIA - HANDEL \(TR\.13–14\)/);
  assert.ok(r.text.includes(timBai("Passacaglia Handel").kho[1].t));
  const r2 = noiDungS({ kq: "qua_bai", giao: "4", baiMoi: "Bài lạ không có trong bảng", khoChon: ["0"] });
  assert.ok(!r2.text.includes("CHỖ KHÓ"), "bài không có trong bảng thì không có chỗ khó");
  // tên trùng nhiều bài (2 bản Passacaglia, 3 chương Cánh rừng buồn) ⇒ không đoán
  assert.equal(timBai("passacaglia"), null);
  assert.equal(timBai("cánh rừng buồn"), null);
  assert.ok(!noiDungS({ kq: "qua_bai", giao: "4", baiMoi: "passacaglia", khoChon: ["0"] }).text.includes("CHỖ KHÓ"));
  assert.equal(timBai("Cánh rừng buồn 3")?.ma, "n7-28");
  assert.equal(timBai("Dưới ánh trăng")?.ten, "AU CLAIR DE LA LUNE"); // tên Việt của Au Clair de la Lune
  assert.equal(timBai("me hien yeu dau")?.ten, "MẸ HIỀN YÊU DẤU");
  assert.match(timBai("clementine").vi_tri, /^Bài học 7 .* · Tr\.11$/); // vị trí do code lấy từ danh mục
  assert.equal(timBai("ab"), null);
  assert.equal(noiDungS({ kq: "qua_bai" }).trong, true);
});

test("bảng chỗ khó: mọi bài có mã trong danh mục giáo trình, có vị trí, nguồn sách đúng dạng", () => {
  const dm = JSON.parse(readFileSync(new URL("../data/giao-trinh/nlcb-7.json", import.meta.url), "utf8"));
  const ma = new Set(dm.muc.map((m) => m.ma));
  for (const b of SO_THUOC.bai) {
    assert.ok(ma.has(b.ma), `${b.ten}: mã ${b.ma} không có trong danh mục`);
    assert.ok(b.vi_tri, `${b.ten}: chưa có vị trí`);
    assert.ok(["sach", "danh_muc"].includes(b.kiem));
    for (const d of b.kho) for (const n of d.n) if (n.startsWith("SACH")) assert.match(n, /^SACH-(tr\d+|baihoc)$/);
  }
});

test("noiDungS · Đạt, lưu ý: lưu ý a, b; chỉ nhóm hiện trên khung; có cách cho đi tiếp", () => {
  assert.deepEqual(NHOM_THEO_KQ.dat_luu_y.includes("nguyen_nhan"), false);
  const r = noiDungS({ kq: "dat_luu_y", sLoi: [{ ma: "gay_ngon", viTri: "ngón 2 tay trái", chon: ["song_song.0", "nguyen_nhan.0"] }], giao: "4", datLuuY: ["0"] });
  assert.match(r.text, /a\) Gãy ngón/);
  assert.ok(r.text.includes("Cách nói sửa song song"));
  assert.ok(!r.text.includes("Nguyên nhân:"));
  assert.match(r.text, /CÁCH CHO ĐI TIẾP KÈM LƯU Ý/);
  assert.equal(r.flow, 1);
});

test("câu lệnh Sổ thuốc: đúng khung theo kết quả, có nội dung GV chọn, cấm tự thêm", () => {
  const card = { xung_ho: { cap: "em – thầy" }, dang_tap: { bai: "BERCEUSE", so_ngay: 9, so_phien: 3 } };
  const nd = noiDungS({ kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 5", chon: ["cach_tap.0"] }] }).text;
  const p = promptVietS(card, { kq: "con_loi", hen: 3 }, nd, {}, { giong: "SỔ GIỌNG" });
  assert.match(p, /KHUNG "CÒN LỖI"/); assert.ok(p.includes(nd)); assert.match(p, /KHÔNG nói là qua bài/);
  assert.match(p, /đã 9 ngày, 3 lần sửa/);
  assert.match(promptVietS(card, { kq: "qua_bai", hen: 3 }, "x"), /KHUNG "QUA BÀI"/);
  assert.match(promptVietS(card, { kq: "dat_luu_y", hen: 3 }, "x"), /KHÔNG bắt quay lại bài này/);
  // con số có trong dòng GV chọn thì không bị báo bịa
  const h = ngayHen(3), bb = ["ko sao đâu em nè", "em tập 20 lần đúng nha", `hẹn em ${h.thu} nhen`];
  assert.ok(kiemTra(bb, card, 3, { ban: "S", ghiChuGV: "lặp 20 lần đúng" }).every(([ok]) => ok));
});

const R = new URL("../data-private/ref-sua-bai/", import.meta.url);
test("mọi mã nguồn trong sổ thuốc đều có thật và không phải ca giữ kín", { skip: !(existsSync(new URL("ca", R)) && existsSync(new URL("so-thuoc/ca-gv.json", R))) && "máy này không có data-private/ref-sua-bai (ca/ và so-thuoc/ca-gv.json)" }, () => {
  const giuKin = new Set(JSON.parse(readFileSync(new URL("thu-nghiem-ab/GIU_KIN.json", R), "utf8")).ca);
  const vong2 = new Set(JSON.parse(readFileSync(new URL("vong-2/ca.json", R), "utf8")).map((c) => c.refId));
  const ma = JSON.stringify(SO_THUOC).match(/"n":\[[^\]]*\]/g).flatMap((s) => JSON.parse(s.slice(4)));
  // 02/12 (DL-044): ca đạt chuẩn của GV khác (THV-mm-dd-hhmm = Thành Vinh) có trong sổ mã ca-gv.json, kèm sid để đối chiếu với 10_phien.json.
  const caGV = JSON.parse(readFileSync(new URL("so-thuoc/ca-gv.json", R), "utf8")).ca;
  for (const m of ma) {
    if (m.startsWith("THV-")) { assert.match(m, /^THV-(11|12)-\d\d-\d{4}$/); assert.ok(caGV[m]?.sid && caGV[m]?.w, `${m} chưa có trong ca-gv.json`); continue; }
    if (m.startsWith("TV-")) { assert.match(m, /^TV-11-\d\d-\d\d$/); continue; }
    if (m.startsWith("SACH")) continue; // kiểm ở test bảng chỗ khó
    assert.ok(existsSync(new URL(`ca/${m}.json`, R)), `${m} không có phiếu ca`);
    assert.ok(!giuKin.has(m) && !vong2.has(m), `${m} là ca chấm mù`);
  }
});

test("từ của đội: báo “làm lại/làm tiếp/nộp bài…”, không báo “làm quen/làm vậy”; sổ thuốc và sổ giọng không dùng “làm” cho việc tập", async () => {
  const { doiTuDoi } = await import("../server/prompts.mjs");
  const { GIONG_MOI } = await import("../server/ref-sua-bai.mjs");
  assert.deepEqual(doiTuDoi("em làm lại ô 5 rồi làm tiếp 4 ô, làm 4 ô nữa nha"), ["“làm lại” → “tập lại”", "“làm tiếp” → “tập tiếp”", "“làm 4” → “tập 4”"]);
  assert.deepEqual(doiTuDoi("nhớ nộp bài cho thầy, bật máy đếm nhịp nha"), ["“nộp bài” → “trả bài”", "“máy đếm nhịp” → “metronome”"]);
  assert.deepEqual(doiTuDoi("làm quen với bài mới, làm vậy não dễ nhớ; cổ tay thấp làm tay gồng; ô 5 em tập lại"), []);
  const h = ngayHen(3), card = { xung_ho: { cap: "em – thầy" } };
  assert.ok(kiemTra(["ko sao đâu em", "em làm lại ô 5 nha", `hẹn em ${h.thu} nhen`], card, 3, { ban: "S" }).some(([ok, t]) => !ok && t.startsWith("Đổi từ: “làm lại”")));
  assert.match(GIONG_MOI, /TỪ NGỮ CỦA ĐỘI/);
  // "ten_khac" là tên để dò khi GV gõ (vd "passacaglia q8"), không phải chữ gửi học viên ⇒ không kiểm.
  assert.deepEqual(doiTuDoi(JSON.stringify(SO_THUOC, (k, v) => (k === "ten_khac" ? undefined : v)).toLowerCase()), [], "sổ thuốc còn dòng dùng từ không phải của đội");
  // 02/12 (DL-044): "đúng cao độ", "Q8", "heng" (chỉ một GV dùng) cũng bị báo; "sai cao độ", "quãng 8", "hen / nhen" thì không.
  assert.deepEqual(doiTuDoi("nốt đúng hết cao độ rồi heng, đoạn q8 cũng ổn nheng"), ["“đúng cao độ” → “đúng nốt”", "“Q8” → “quãng 8”", "“heng” → “hen”"]);
  assert.deepEqual(doiTuDoi("nốt đúng nhưng sai cao độ; quãng 8 ổn rồi hen, tập tiếp nhen"), []);
  // 02/12 tối (anh Dũng soát mẫu DL-045): "đừng dùng ngó, tám, trông rất không chuyên nghiệp"; không bắt nhầm "ngón", số tám
  assert.deepEqual(doiTuDoi("thầy ngó qua bài rồi nè, mình ngồi tám chút hen"), ["“ngó / nghía” → “xem”", "“tám / buôn chuyện / chém gió” → “trao đổi”"]);
  assert.deepEqual(doiTuDoi("thầy nghía bài xong rồi, giờ chém gió về bài nha"), ["“ngó / nghía” → “xem”", "“tám / buôn chuyện / chém gió” → “trao đổi”"]);
  assert.deepEqual(doiTuDoi("ngón 2 bị gãy, em tập tám ô đầu trước, quãng tám ổn rồi, mình tám ô sau để lần tới"), []);
});

// 02/12 (anh Dũng duyệt kiểu A, DL-039): Chào → Khen → Chê → Lý do phải tập → Sửa → Hẹn; nhiều lỗi thì chê hết → lý do → sửa.
test("noiDungS · 6 bước đúng thứ tự: nhiều lỗi thì chê hết rồi mới tới lý do, rồi mới tới cách sửa", () => {
  const khung = SO_THUOC.loi.find((l) => l.ma === "khung"), coTay = SO_THUOC.loi.find((l) => l.ma === "co_tay");
  const t = noiDungS({ kq: "con_loi", sLoi: [
    { ma: "khung", viTri: "ô 9–12", chon: ["cach_tap.0", "lieu.0", "vi_sao.1", "nguyen_nhan.2", "tran_an.0"] },
    { ma: "co_tay", viTri: "cổ tay trái", chon: ["cach_tap.0", "vi_sao.0", "nguyen_nhan.1"] }],
  guiLai: "doan_loi", khenChon: ["lan_truoc"], dapHv: ["tre_ban"], ghiChu: "nhắc cắt móng" }).text;
  const vt = (x) => { const i = t.indexOf(x); assert.ok(i >= 0, `thiếu: ${x}`); return i; };
  const moc = ["BƯỚC 1 · CHÀO", SO_THUOC.dap_hv.find((d) => d.ma === "tre_ban").t, "BƯỚC 2 · KHEN", SO_THUOC.khen.find((d) => d.ma === "lan_truoc").t,
    "BƯỚC 3 · CHÊ", "1. Khựng", khung.nguyen_nhan[2].t, khung.tran_an[0].t, "2. Cổ tay", coTay.nguyen_nhan[1].t,
    "BƯỚC 4 · LÝ DO PHẢI TẬP", khung.vi_sao[1].t, coTay.vi_sao[0].t,
    "BƯỚC 5 · SỬA", khung.cach_tap[0].t, khung.lieu[0].t, coTay.cach_tap[0].t,
    "BƯỚC 6 · HẸN", "GỬI LẠI:", "GHI CHÚ THÊM CỦA GV"].map(vt);
  assert.deepEqual(moc, [...moc].sort((a, b) => a - b), "các mốc phải nằm đúng thứ tự 6 bước");
  // Đạt, lưu ý: dòng "lần sau gửi kèm…" thuộc bước Hẹn, các dòng cho đi tiếp khác thuộc bước Sửa
  const iHen = SO_THUOC.dat_luu_y.findIndex((d) => d.buoc === "hen"); assert.ok(iHen >= 0);
  const d = noiDungS({ kq: "dat_luu_y", sLoi: [{ ma: "gay_ngon", viTri: "ngón 2", chon: ["song_song.0", "vi_sao.0"] }], giao: "4", datLuuY: ["0", String(iHen)] }).text;
  assert.ok(d.indexOf("BƯỚC 5 · SỬA") < d.indexOf(SO_THUOC.dat_luu_y[0].t) && d.indexOf(SO_THUOC.dat_luu_y[0].t) < d.indexOf("BƯỚC 6 · HẸN"));
  const iGui = d.indexOf("LẦN SAU GỬI: ");
  assert.ok(d.indexOf("BƯỚC 6 · HẸN") < d.indexOf("GIAO TIẾP: 4 ô") && d.indexOf("GIAO TIẾP: 4 ô") < iGui && iGui < d.indexOf(SO_THUOC.dat_luu_y[iHen].t, iGui));
  // Qua bài: không có bước chê
  const q = noiDungS({ kq: "qua_bai", giao: "8", khen: "đều nhịp" }).text;
  assert.match(q, /BƯỚC 3–5 · CHÊ, LÝ DO PHẢI TẬP, SỬA: không có/); assert.ok(q.indexOf("BƯỚC 2 · KHEN") < q.indexOf("BƯỚC 6 · HẸN"));
});

test("câu lệnh Sổ thuốc: ép 6 bước, không cho đổi thứ tự, AI ghi bước của từng bong bóng", () => {
  const card = { xung_ho: { cap: "em – thầy" } };
  for (const kq of ["con_loi", "dat_luu_y"]) {
    const p = promptVietS(card, { kq, hen: 3 }, "x");
    const vt = ["1. CHÀO", "2. KHEN", "3. CHÊ", "4. LÝ DO PHẢI TẬP", "5. SỬA", "6. HẸN"].map((x) => p.indexOf(x));
    assert.ok(vt.every((i) => i >= 0), `${kq}: thiếu bước`); assert.deepEqual(vt, [...vt].sort((a, b) => a - b));
    assert.match(p, /nêu HẾT các (lỗi|lưu ý)/); assert.match(p, /CHƯA nói cách sửa/);
  }
  const q = promptVietS(card, { kq: "qua_bai", hen: 3 }, "x");
  assert.ok(!/3\. CHÊ/.test(q)); assert.match(q, /1\. CHÀO[\s\S]*2\. KHEN[\s\S]*6\. HẸN/);
  assert.ok(!q.includes("được đổi thứ tự")); assert.match(q, /KHÔNG đổi thứ tự các bước/);
  assert.match(q, /chao \| khen \| che \| ly_do \| sua \| hen/);
});

test("nhãn bước: tách chữ và nhãn, kiểm thứ tự, vớt được khi AI quên đóng ngoặc", async () => {
  const r = tachBuoc([{ p: "chao", t: " ko sao đâu em nè " }, { p: "Khen", t: "Fa# đúng rồi" }, { p: "ly do", t: "để lâu thành quen" }, { p: "la", t: "bước lạ" }, "chuỗi trơn", { p: "hen", t: "  " }, null]);
  assert.deepEqual(r.bubbles, ["ko sao đâu em nè", "Fa# đúng rồi", "để lâu thành quen", "bước lạ", "chuỗi trơn"]);
  assert.deepEqual(r.buoc, ["chao", "khen", "ly_do", null, null]);
  assert.deepEqual(kiemThuTu(["chao", "khen", "che", "che", "ly_do", "sua", "sua", "hen"]), [true, "Đúng thứ tự Chào → Khen → Chê → Lý do → Sửa → Hẹn"]);
  assert.deepEqual(kiemThuTu(["chao", "khen", "hen"])[0], true); // qua bài: không có chê, lý do, sửa
  assert.deepEqual(kiemThuTu(["chao", "che", "khen"]), [false, "Sai thứ tự: bong bóng 3 (Khen) nằm sau bong bóng 2 (Chê)"]);
  // kiểu từng lỗi trọn gói (chê → sửa → chê) không đúng kiểu A đã duyệt
  assert.match(kiemThuTu(["chao", "khen", "che", "ly_do", "sua", "che", "sua", "hen"])[1], /bong bóng 6 \(Chê\) nằm sau bong bóng 5 \(Sửa\)/);
  assert.equal(kiemThuTu([null, null]), null); assert.equal(kiemThuTu(null), null);
  const h = ngayHen(3), card = { xung_ho: { cap: "em – thầy" } };
  const bb = ["ko sao đâu em nè", "ô 5 em còn khựng", "khoanh ô 5 tập chậm nha", `hẹn em ${h.thu} nhen`];
  assert.ok(kiemTra(bb, card, 3, { ban: "S", buoc: ["chao", "che", "sua", "hen"] }).every(([ok]) => ok));
  assert.ok(kiemTra(bb, card, 3, { ban: "S", buoc: ["chao", "sua", "che", "hen"] }).some(([ok, t]) => !ok && t.startsWith("Sai thứ tự")));
  assert.ok(!kiemTra(bb, card, 3, { ban: "S" }).some(([, t]) => /thứ tự/.test(t)), "không có nhãn thì không kiểm thứ tự");
  assert.deepEqual(docJSON('{"bubbles":[{"p":"chao","t":"ko sao \\"em\\" nè"},{"p":"hen","t":"T5 gửi thầy nha"}').bubbles, [{ p: "chao", t: 'ko sao "em" nè' }, { p: "hen", t: "T5 gửi thầy nha" }]);
  const { GIONG_MOI } = await import("../server/ref-sua-bai.mjs");
  assert.ok(!GIONG_MOI.includes("chê xong thầy tới khen"), "câu mẫu ngược khung (chê trước khen) phải bỏ khỏi sổ giọng mới");
});

// 02/12 (anh Dũng duyệt, DL-040): nháp phải mang cách nói của Thầy Minh / Tuấn Vinh ⇒ mỗi dòng sổ kèm LỜI THẦY (câu nguyên văn từ ca nguồn).
const F_LT = new URL("so-thuoc/loi-thay.json", R);
test("lời thầy: câu lệnh có mục CÁCH NÓI khi có lời thầy; không có thì như cũ", () => {
  const card = { xung_ho: { cap: "em – thầy" } };
  assert.match(promptVietS(card, { kq: "con_loi", hen: 3 }, "x", {}, { loiThay: true }), /CÁCH NÓI \(quan trọng ngang RANH GIỚI\)[\s\S]*LỜI THẦY[\s\S]*KHUNG "CÒN LỖI"/);
  assert.ok(!promptVietS(card, { kq: "con_loi", hen: 3 }, "x").includes("CÁCH NÓI ("));
  assert.deepEqual(loiThayCua("nhom-khong-co", "dòng không có"), []);
});

test("lời thầy: nội dung gửi AI đưa lời thầy trước, ý trong ngoặc; tiện ích nhận lời thầy để rê chuột xem", { skip: !existsSync(F_LT) && "máy này không có data-private" }, () => {
  assert.ok(soDongCoLoiThay() >= 200, "phải phủ gần hết sổ");
  const khung = SO_THUOC.loi.find((l) => l.ma === "khung"), t = khung.cach_tap[0].t;
  const lt = loiThayCua("khung.cach_tap", t); assert.ok(lt.length >= 1 && lt.every((x) => x.q && x.n));
  // ưu tiên Thầy Minh → Tuấn Vinh → thầy Dũng
  const uu = (n) => (n.startsWith("M") ? 0 : n.startsWith("TV") ? 1 : 2);
  assert.deepEqual(lt.map((x) => uu(x.n)), lt.map((x) => uu(x.n)).sort());
  const r = noiDungS({ kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 5", chon: ["cach_tap.0", "cach_tap.0"] }] });
  assert.ok(r.text.includes(`“${lt[0].q}”`) && r.text.includes(`(ý: ${t})`));
  assert.ok(r.text.indexOf(`“${lt[0].q}”`) < r.text.indexOf(`(ý: ${t})`), "lời thầy đứng trước, ý đứng sau");
  assert.equal(r.soLoiThay, 1, "đếm theo dòng, không đếm trùng");
  assert.deepEqual(soThuocChoTienIch().dsLoi.find((l) => l.ma === "khung").cach_tap[0].lt, lt);
  assert.equal(SO_THUOC.loi.find((l) => l.ma === "khung").cach_tap[0].lt, undefined, "không ghi lời thầy vào sổ gốc");
});

test("lời thầy: mỗi câu là NGUYÊN VĂN trong ca nguồn, khớp một dòng của sổ, không ca giữ kín, không tên, không câu chỉ founder nói", { skip: !existsSync(F_LT) && "máy này không có data-private" }, () => {
  const gon = (x) => String(x).replace(/\s+/g, " ").trim();
  const dong = JSON.parse(readFileSync(F_LT, "utf8")).dong;
  const giuKin = new Set(JSON.parse(readFileSync(new URL("thu-nghiem-ab/GIU_KIN.json", R), "utf8")).ca);
  const vong2 = new Set(JSON.parse(readFileSync(new URL("vong-2/ca.json", R), "utf8")).map((c) => c.refId));
  const khoa = new Set();
  for (const l of SO_THUOC.loi) for (const g of ["nguyen_nhan", "vi_sao", "cach_tap", "lieu", "song_song", "tran_an"]) for (const d of l[g]) khoa.add(`${l.ma}.${g}::${d.t}`);
  for (const k of ["gui_lai", "quy_tac_bai_moi", "dat_luu_y", "khen", "dap_hv"]) for (const d of SO_THUOC[k]) khoa.add(`${k}::${d.t}`);
  const W = new URL("../data-private/audit-pancake/tool/work/", import.meta.url), tv = {};
  const caGV = JSON.parse(readFileSync(new URL("so-thuoc/ca-gv.json", R), "utf8")).ca, phienNgay = {};
  const nguon = (n) => {
    if (n.startsWith("THV-")) { // ca đạt chuẩn của GV khác (Thành Vinh): tra đúng phiên theo sid, chỉ lấy tin của chính GV đó
      const c = caGV[n]; assert.ok(c, `${n} chưa có trong ca-gv.json`);
      assert.match(c.ngay, /^2026-11-(1[3-9]|2\d|30)$|^2026-12-01$/, `${n}: ngoài khung 13/11–01/12 (6–12/11 để dành bộ đo chấm)`);
      phienNgay[c.ngay] ??= JSON.parse(readFileSync(new URL(`${c.ngay}/10_phien.json`, W), "utf8"));
      const p = phienNgay[c.ngay].find((x) => x.id === c.sid); assert.ok(p, `${n}: không thấy phiên theo sid`);
      return { text: gon(p.body.filter((b) => b.w === c.w).map((b) => b.x).join(" ")), ten: String(p.hv || "") };
    }
    if (n.startsWith("TV-")) { // TV-mm-dd-nn: phiên Sửa bài thứ nn (đếm từ 1, theo thứ tự trong 10_phien.json) của Tuấn Vinh ngày dd/mm
      const [, mm, dd, nn] = n.split("-"), d = `2026-${mm}-${dd}`;
      assert.match(d, /^2026-11-(1[6-9]|2\d|30)$/, `${n}: ngoài khung 16–30/11`);
      tv[d] ??= (() => { const kl = JSON.parse(readFileSync(new URL(`${d}/30_ket_luan.json`, W), "utf8"));
        return JSON.parse(readFileSync(new URL(`${d}/10_phien.json`, W), "utf8")).filter((x) => x.gv === "Tuấn Vinh" && (kl[x.id] || []).some((k) => k.tac_vu === "Sửa bài")); })();
      const p = tv[d][+nn - 1]; assert.ok(p, `${n}: không có phiên`);
      return { text: gon(p.body.filter((b) => b.w === "Tuấn Vinh").map((b) => b.x).join(" ")), ten: String(p.hv || "") };
    }
    assert.ok(!giuKin.has(n) && !vong2.has(n), `${n} là ca chấm mù`);
    const j = JSON.parse(readFileSync(new URL(`ca/${n}.json`, R), "utf8")); assert.ok(!j.canh_bao_ten, `${n} còn cảnh báo tên`);
    return { text: gon(j.luot.filter((x) => x.vai === "thay").map((x) => x.text).join(" ")), ten: "" };
  };
  let so = 0;
  for (const [k, ds] of Object.entries(dong)) {
    assert.ok(khoa.has(k), `lời thầy không khớp dòng nào của sổ: ${k}`); assert.ok(ds.length >= 1 && ds.length <= 3);
    for (const { q, n } of ds) {
      const { text, ten } = nguon(n); so++;
      // không lọt tên học viên của phiên nguồn: câu trích không được có từ nào trùng một chữ trong tên (so cả chữ hoa)
      const tuTrongCau = new Set(q.split(/[^\p{L}]+/u));
      for (const chu of ten.split(/\s+/).filter((x) => x.length >= 2)) assert.ok(!tuTrongCau.has(chu), `${k} (${n}): câu trích có chữ trùng tên học viên`);
      for (const manh of gon(q).split(" … ")) assert.ok(manh.length >= 8 && text.includes(manh), `${n}: không nguyên văn «${manh.slice(0, 50)}»`);
      assert.ok(!/\[HV\]|bảo lưu|gia hạn|tặng|miễn phí|ưu đãi|hoàn (tiền|phí)|video riêng|quay riêng|xin lỗi|sorry|thầy hứa/i.test(q), `${k}: có tên hoặc câu chỉ founder nói`);
      assert.ok(q.length <= 260, `${k}: câu quá dài`);
    }
  }
  assert.ok(so >= 250);
});
