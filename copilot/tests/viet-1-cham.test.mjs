// 02/12 (anh Dũng duyệt, DL-041): bản "1 chạm" — GV chỉ cho bệnh (lỗi + vị trí) và xác nhận lỗi cũ; AI tự kê từ tủ thuốc.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SO_THUOC, noiDungT, chonTuMa } from "../server/so-thuoc.mjs";
import { promptVietT, kiemTra, kiemLoiCu, ngayHen } from "../server/prompts.mjs";

test("tủ thuốc 1 chạm: đủ tủ của đúng các lỗi GV bấm, có mã dòng; lỗi cũ chỉ nhắc khi GV xác nhận", () => {
  const khung = SO_THUOC.loi.find((l) => l.ma === "khung");
  const r = noiDungT({ kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 9–12" }, { ma: "co_tay", viTri: "" }], loiCu: [{ ten: "Fa# ở ô 3" }, { ten: "chạy nhịp ô 5" }], tLoiCu: { 1: "het" } });
  // 03/12 (DL-049): GV bấm khựng trước, cổ tay sau; cổ tay là lỗi về tay (kỹ thuật gốc) nên tool đưa lên làm lỗi chính
  assert.match(r.text, /LỖI 2 \[mã: khung\] .* — GV ghi vị trí: ô 9–12/);
  assert.match(r.text, /LỖI 1 \[mã: co_tay\] .*KHÔNG tự đặt vị trí/);
  assert.deepEqual(r.loiChinh, { ma: "co_tay", ten: "Cổ tay thấp, cao quá hoặc nhún", tuDua: true }); assert.deepEqual(r.thuTuLoi, ["co_tay", "khung"]);
  for (const g of ["nguyen_nhan", "tran_an", "vi_sao", "cach_tap", "lieu"]) khung[g].forEach((d, j) => { assert.ok(r.text.includes(`[khung.${g}.${j}]`), `thiếu mã khung.${g}.${j}`); assert.ok(r.text.includes(d.t)); });
  assert.ok(!r.text.includes("[khung.song_song.0]"), "Còn lỗi thì không đưa nhóm sửa song song");
  assert.ok(!r.text.includes("[chay_nhip."), "không đưa tủ của lỗi GV không bấm");
  assert.match(r.text, /chạy nhịp ô 5: ĐÃ HẾT/); assert.ok(!/Fa# ở ô 3: (ĐÃ HẾT|VẪN CÒN)/.test(r.text), "lỗi cũ chưa xác nhận thì không ghi trạng thái");
  assert.deepEqual(r.loiCu, [{ ten: "Fa# ở ô 3", tt: null }, { ten: "chạy nhịp ô 5", tt: "het" }]);
  assert.match(r.text, /TỦ GỬI LẠI/); assert.ok(!r.text.includes("GIAO TIẾP")); assert.equal(r.flow, 0); assert.equal(r.trong, false);
  assert.match(noiDungT({ kq: "con_loi", sLoi: [{ ma: "khung" }] }).text, /GV chưa xác nhận lỗi cũ nào: KHÔNG nói/);
  // Đạt, lưu ý: có nhóm sửa song song, không có nguyên nhân; Qua bài: không có tủ lỗi, chỗ khó do code tra bảng
  const d = noiDungT({ kq: "dat_luu_y", sLoi: [{ ma: "gay_ngon", viTri: "ngón 2" }], giao: "8" });
  assert.ok(d.text.includes("[gay_ngon.song_song.0]") && !d.text.includes("[gay_ngon.nguyen_nhan.0]")); assert.match(d.text, /LƯU Ý a \[mã: gay_ngon\]/); assert.match(d.text, /TỦ CHO ĐI TIẾP/);
  const q = noiDungT({ kq: "qua_bai", sLoi: [{ ma: "khung" }], giao: "dong", baiMoi: "contentement" });
  assert.ok(!q.text.includes("[khung.")); assert.match(q.text, /GIAO TIẾP \(GV chọn\): dòng tiếp theo · bài\/đoạn: CONTENTEMENT/); assert.match(q.text, /BẢNG CHỖ KHÓ CỦA BÀI MỚI[\s\S]*\[kho\.0\]/);
  assert.ok(!noiDungT({ kq: "qua_bai", giao: "4", baiMoi: "Bài lạ không có trong bảng" }).text.includes("BẢNG CHỖ KHÓ"));
  assert.equal(noiDungT({ kq: "qua_bai" }).trong, true); assert.equal(noiDungT({ kq: "con_loi" }).trong, true);
});

test("mã dòng AI báo đã chọn → lựa chọn kiểu Sổ thuốc; bỏ mã lạ và mã của lỗi GV không bấm", () => {
  const form = { kq: "con_loi", sLoi: [{ ma: "khung" }, { ma: "co_tay" }] };
  const c = chonTuMa(["khung.cach_tap.0", "[khung.lieu.0]", "khung.cach_tap.0", "khung.cach_tap.99", "chay_nhip.cach_tap.0", "khung.song_song.0", "co_tay.vi_sao.1", "dap_hv.tre_ban", "dap_hv.khong_co", "gui_lai.doan_loi", "gui_lai.ca_bai", "quy_tac.0", "rác"], form);
  assert.deepEqual(c.sLoi, { khung: ["cach_tap.0", "lieu.0"], co_tay: ["vi_sao.1"] });
  assert.deepEqual(c.dapHv, ["tre_ban"]); assert.equal(c.guiLai, "doan_loi"); assert.deepEqual(c.quyTac, [], "Còn lỗi thì không có cách tập phần mới");
  const q = chonTuMa(["quy_tac.1", "kho.0", "kho.9", "dat_luu_y.0", "gui_lai.doan_loi"], { kq: "qua_bai", baiMoi: "contentement" });
  assert.deepEqual(q.quyTac, ["1"]); assert.deepEqual(q.khoChon, ["0"]); assert.deepEqual(q.datLuuY, []); assert.equal(q.guiLai, null);
  assert.deepEqual(chonTuMa(null, form).sLoi, {});
});

test("câu lệnh 1 chạm: ranh giới bệnh do GV cho, nối lần trước, cảm xúc, rõ bệnh rõ thuốc, khung theo kết quả, trả đơn kê", () => {
  const card = { xung_ho: { cap: "em – thầy" }, dang_tap: { bai: "BERCEUSE", so_ngay: 6, so_phien: 2 } };
  const p = promptVietT(card, { kq: "con_loi", hen: 3 }, "NỘI DUNG X", { lanTruoc: "LT", ghiChu: "GHIM" }, { giong: "SỔ GIỌNG" });
  for (const x of ["BỆNH chỉ lấy từ GV", "KHÔNG xem clip", "NỐI LẦN TRƯỚC", "CẢM XÚC", "RÕ BỆNH, RÕ THUỐC", "GIỌNG LƯỢT NÀY", "CÁCH DẪN DẮT", "KHUNG 6 BƯỚC · CÒN LỖI", "TỐI ĐA 12 bong bóng", "NỘI DUNG X", "GHIM", "SỔ GIỌNG", '"ke":', '"dong_khac":']) assert.ok(p.includes(x), `thiếu: ${x}`);
  assert.match(p, /Lỗi cũ GV chưa xác nhận: KHÔNG nói đã sửa được hay vẫn còn/); assert.match(p, /KHÔNG mở câu bằng "dạ"/);
  assert.match(p, /không hứa chắc|không được hứa chắc/);
  const q = promptVietT({ xung_ho: { cap: "chị – thầy" } }, { kq: "qua_bai", hen: 3 }, "x");
  assert.match(q, /KHUNG · QUA BÀI/); assert.ok(!q.includes("RÕ BỆNH, RÕ THUỐC") && !q.includes('KHÔNG mở câu bằng "dạ"'));
  assert.match(promptVietT(card, { kq: "dat_luu_y", hen: 3 }, "x"), /KHÔNG bắt quay lại bài này/);
});

test("kiểm 1 chạm: cho tới 12 bong bóng; báo khi AI tự khen lỗi cũ đã sửa mà GV chưa xác nhận", () => {
  const h = ngayHen(3), card = { xung_ho: { cap: "em – thầy" } };
  const bb = (n) => [...Array(n - 1).keys()].map((i) => `em ơi ý số ${i + 1} nè`).concat(`hẹn em ${h.thu} nhen`);
  const sai = (kq) => kq.filter(([ok]) => !ok).map(([, t]) => t);
  assert.deepEqual(sai(kiemTra(bb(12), card, 3, { ban: "T" })), []);
  assert.ok(sai(kiemTra(bb(13), card, 3, { ban: "T" })).includes("Từ 3 đến 12 bong bóng"));
  assert.ok(sai(kiemTra(bb(12), card, 3, { ban: "S" })).includes("Từ 3 đến 10 bong bóng"), "các bản khác vẫn 10");
  const lc = [{ ten: "Fa# ở ô 3", tt: null }];
  assert.deepEqual(kiemLoiCu(["em ơi", "mình đã sửa Fa# ở ô 3 theo lần trước rồi"], lc), [false, "Bong bóng 2 nói lỗi cũ “Fa# ở ô 3” đã sửa, nhưng thầy chưa bấm Hết"]);
  assert.equal(kiemLoiCu(["lỗi lần trước thầy dặn em sửa được rồi nè"], [])[0], false, "khen chung chung lỗi lần trước cũng báo");
  assert.equal(kiemLoiCu(["lỗi lần trước thầy dặn em sửa được rồi nè"], [], true)[0], true, "GV có gõ ô Khen thì không báo");
  assert.equal(kiemLoiCu(["mình đã sửa Fa# ở ô 3 rồi nè"], [{ ten: "Fa# ở ô 3", tt: "het" }])[0], true, "GV bấm Hết thì được khen");
  assert.equal(kiemLoiCu(["ô 9–12 em còn khựng", "tập chậm 10 lần đúng rồi mới tăng tốc"], lc)[0], true);
  assert.match(kiemLoiCu(["mình đã sửa Fa# ở ô 3 rồi nè"], [{ ten: "Fa# ở ô 3", tt: "con" }])[1], /nhưng thầy bấm Còn/, "thầy bấm Còn mà AI nói đã sửa thì báo");
  assert.equal(kiemLoiCu(["x"], null), null);
  assert.ok(sai(kiemTra(["em ơi", "mình đã sửa Fa# ở ô 3 rồi", `hẹn em ${h.thu} nhen`], card, 3, { ban: "T", loiCu: lc })).some((t) => t.includes("thầy chưa bấm Hết")));
  assert.ok(!kiemTra(bb(5), card, 3, { ban: "S", loiCu: lc }).some(([, t]) => /lỗi cũ/.test(t)), "chỉ bản 1 chạm mới kiểm lỗi cũ");
});

// 02/12 (anh Dũng): thêm từ đệm (nè, nha, ạ, luôn…) và từ làm rõ bệnh, rõ thuốc — lấy theo số đếm trên lời thầy thật.
test("từ đệm và từ rõ bệnh rõ thuốc: có trong sổ giọng và câu lệnh; kiểm tỉ lệ từ đệm và “ạ” với học viên xưng em", async () => {
  const { GIONG_MOI } = await import("../server/ref-sua-bai.mjs");
  const { promptVietS } = await import("../server/prompts.mjs");
  assert.match(GIONG_MOI, /10\. TỪ ĐỆM CUỐI CÂU/); assert.match(GIONG_MOI, /11\. TỪ LÀM RÕ BỆNH, RÕ THUỐC/);
  assert.match(GIONG_MOI, /Với học viên xưng EM thì KHÔNG dùng "ạ"/); assert.match(GIONG_MOI, /KHÔNG nói "nguyên nhân là…", "lý do là…"/);
  const card = { xung_ho: { cap: "em – thầy" } }, chi = { xung_ho: { cap: "chị – thầy" } };
  for (const p of [promptVietT(card, { kq: "con_loi", hen: 3 }, "x"), promptVietS(card, { kq: "con_loi", hen: 3 }, "x", {}, { loiThay: true })]) {
    assert.match(p, /Từ đệm cuối câu theo mục 10/); assert.match(p, /Từ làm rõ bệnh, rõ thuốc theo mục 11/);
  }
  const h = ngayHen(3), sai = (kq) => kq.filter(([ok]) => !ok).map(([, t]) => t);
  const kho = ["thầy xem clip rồi", "ô 5 em còn khựng", "khoanh ô 5 tập chậm 10 lần", `hẹn em ${h.thu}`];
  const am = ["thầy xem clip rồi nè", "ô 5 em còn khựng á", "khoanh ô 5 tập chậm 10 lần nha", `hẹn em ${h.thu} nhen`];
  for (const ban of ["C+", "S", "T"]) {
    assert.ok(sai(kiemTra(kho, card, 3, { ban })).some((t) => t.startsWith("Từ đệm (nè, nha, nhen…) ở 0/4")), `${ban}: nháp khô phải bị báo`);
    assert.deepEqual(sai(kiemTra(am, card, 3, { ban })), []);
  }
  assert.ok(!kiemTra(kho, card, 3, { ban: "A" }).some(([, t]) => t.startsWith("Từ đệm")), "bản A và C giữ như cũ");
  assert.ok(!kiemTra(kho, card, 3, { ban: "C" }).some(([, t]) => t.startsWith("Từ đệm")));
  // "ạ": xưng em thì báo, gọi chị thì không; "dạ" không bị tính là "ạ"
  const coA = ["thầy xem clip rồi nè", "ô 5 mình còn khựng ạ", "tập chậm 10 lần nha", `hẹn ${h.thu} nhen`];
  assert.ok(sai(kiemTra(["em ơi thầy xem rồi nè", ...coA.slice(1)], card, 3, { ban: "T" })).includes("Học viên xưng em: không dùng “ạ”"));
  assert.ok(!sai(kiemTra(["chị ơi thầy xem rồi nè", ...coA.slice(1)], chi, 3, { ban: "T" })).some((t) => t.includes("“ạ”")));
  assert.ok(!sai(kiemTra(["dạ em ơi thầy xem rồi nè", "ô 5 em còn khựng á", "tập chậm 10 lần nha", `hẹn em ${h.thu} nhen`], card, 3, { ban: "T" })).some((t) => t.includes("“ạ”")));
});

// 02/12 (anh Dũng duyệt, DL-044): 9 ca đạt chuẩn của Thành Vinh vào ref; câu đáp khớp lời học viên thì bắt AI dùng.
test("ref Thành Vinh: dòng mới có trong sổ; câu đáp khớp lời học viên được đánh dấu ★; sổ giọng có mục mẫu dẫn dắt", async () => {
  const { dapKhop } = await import("../server/so-thuoc.mjs");
  const { GIONG_MOI } = await import("../server/ref-sua-bai.mjs");
  const coTay = SO_THUOC.loi.find((l) => l.ma === "co_tay");
  assert.ok(coTay.cach_tap.some((d) => d.n.includes("THV-11-16-0853") && /sửa cổ tay trước/.test(d.t)), "thiếu dòng ưu tiên có lý do");
  assert.ok(SO_THUOC.dap_hv.some((d) => d.ma === "chung_dan") && SO_THUOC.dap_hv.some((d) => d.ma === "so_ap_luc"));
  // dò lời học viên (không dấu cũng được); "muốn" không bị nhầm thành "muộn"
  assert.deepEqual(dapKhop("Thầy ơi em tập mãi mà ko qua được đoạn này :("), ["chung_dan"]);
  assert.deepEqual(dapKhop("dạ em gửi trễ ạ, tuần này em bận quá"), ["tre_ban"]);
  assert.deepEqual(dapKhop("tôi sợ bị áp lực căng thẳng tuổi già"), ["so_ap_luc"]);
  assert.deepEqual(dapKhop("em muốn hỏi thầy bài này tập mấy ô ạ"), []);
  assert.deepEqual(dapKhop(""), []);
  // 02/12 tối (DL-047): dò thêm trên chữ có dấu; không bắt nhầm "thầy bận", "bạn em", "trẻ", "kho"
  for (const t of ["tuần này em bận quá chỉ tập được chút xíu", "dạo này chị hơi bận", "Em xin lỗi thầy, em gửi bài hơi muộn ạ", "bận con nhỏ nên giờ em mới quay được"]) assert.deepEqual(dapKhop(t), ["tre_ban"], t);
  for (const t of ["Chị gửi thầy xem giúp, đoạn sau chị thấy hơi khó", "bài này khó quá thầy ơi"]) assert.deepEqual(dapKhop(t), ["than_kho"], t);
  // cụm lấy từ ca thật gốc của các câu chào (kiểm 02/12 tối: bộ dò bắt 10/15 ca; 4 ca học viên không nói ra tình huống, 1 ca dò ra hai câu khác cũng hợp)
  assert.deepEqual(dapKhop("buổi tối cứ chuẩn bị đồ nghề để quay bài là hình như nó bị tâm lý"), ["ngai_camera"]);
  assert.deepEqual(dapKhop("Dạ e cảm ơn ạ, e khỏe rồi. E gửi bài tập thầy xem giúp e ạ"), ["quay_lai"]);
  assert.ok(dapKhop("Ghép tay khó quá thầy ơi, tập kỹ lắm mà vẫn k đc").includes("chung_dan"));
  for (const t of ["em gửi bài ạ", "thầy có bận không ạ", "thầy bận quá thì mai xem giúp em cũng được ạ", "bạn em cũng muốn học piano", "bé nhà em còn trẻ con lắm", "em để sách trong kho rồi", "thầy ơi em tập 3 ngày rồi nè, thầy xem giúp em với"]) assert.deepEqual(dapKhop(t), [], t);
  const form = { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 5–8" }] };
  const co = noiDungT(form, "em tập mãi mà ko qua được đoạn này");
  assert.match(co.text, /TỦ CHÀO \(tool đã dò thấy các dòng ★ này KHỚP điều học viên vừa nhắn: PHẢI dùng/); assert.match(co.text, /   ★ \[dap_hv\.chung_dan\]/);
  assert.equal((co.text.match(/   ★ /g) || []).length, 1); assert.deepEqual(co.dapKhop, ["chung_dan"]);
  const ko = noiDungT(form);
  assert.ok(!ko.text.includes("★")); assert.ok(!ko.text.includes("[dap_hv."), "không khớp thì không đưa câu chào nào (DL-047)"); assert.match(ko.text, /TỦ CHÀO: \(không có dòng nào[^\n]*KHÔNG nói học viên bận, gửi trễ/); assert.deepEqual(ko.dapKhop, []);
  assert.ok(!co.text.includes("[dap_hv.tre_ban]"), "khớp một câu thì chỉ đưa đúng câu đó");
  assert.ok(co.text.includes("[khung.lieu.3]"), "dòng liều có điều kiện mới nằm trong tủ của lỗi khựng");
  assert.match(GIONG_MOI, /12\. MẪU DẪN DẮT NÊN HỌC/); assert.match(GIONG_MOI, /KHÔNG nói "đúng cao độ"/); assert.match(GIONG_MOI, /Không viết "heng"/);
  const p = promptVietT({ xung_ho: { cap: "em – thầy" } }, { kq: "con_loi", hen: 3 }, co.text);
  assert.match(p, /có dấu ★ là tool đã dò thấy KHỚP/); assert.match(p, /TỦ CHÀO không có dòng nào thì KHÔNG gán hoàn cảnh cho học viên/); assert.match(p, /Liều phải có ĐIỀU KIỆN đi tiếp/); assert.match(p, /sửa lỗi nào TRƯỚC và VÌ SAO/);
});
