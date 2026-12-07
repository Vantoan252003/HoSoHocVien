// 03/12/2026 (anh Dũng duyệt, DL-049): kéo dài chữ chỉ với học viên trẻ · lỗi về tay làm lỗi chính · nhiều clip một lượt · gợi ý clip Gallery (link do code chèn).
// Test dùng dữ liệu bịa, không đọc data-private/gallery.
import { test } from "node:test";
import assert from "node:assert/strict";
import { noiDungT, xepLoi, LOI_TAY } from "../server/so-thuoc.mjs";
import { promptVietT, kiemTra, keoDaiChu, soClipLuot, nhacClip, boiCanhVietC, ngayHen, GOI_TRE, GOI_LON } from "../server/prompts.mjs";
import { chuanBiT } from "../server/sua-bai-t.mjs";
import { docCSV, dongGallery, maDrive, ghepGallery, clipGoiY, clipDaChon, chenClip, linkLa, galleryChoTienIch } from "../server/gallery.mjs";

const HEN = 3, thu = () => { const h = ngayHen(HEN); return h.thu === "Chủ nhật" ? "CN" : "T" + h.thu.slice(-1); };
const the = (cap) => ({ xung_ho: { cap, tep: "" }, dang_tap: { bai: "PASSACAGLIA - HANDEL: ô 1–12" }, loi_cu: [] });
const dong = (kt, re) => kt.find(([, t]) => re.test(t));

test("kéo dài chữ: dò đúng chữ kéo dài, không bắt nhầm kkk, số La Mã, link", () => {
  assert.equal(keoDaiChu("em ngủ ngon nhennnn"), "nhennnn"); assert.equal(keoDaiChu("ráng lên nhaaa"), "nhaaa"); assert.equal(keoDaiChu("thầy ơiii"), "ơiii"); assert.equal(keoDaiChu("vậy nhéee"), "nhéee");
  for (const s of ["kkk vui ghê", "quãng VIII", "https://drive.google.com/file/d/1aaaBBBccc/view", "tập thật chậm nha em", "rất rất rất tốt"]) assert.equal(keoDaiChu(s), null, s);
  assert.ok(GOI_TRE.includes("em") && GOI_LON.includes("chị") && !GOI_LON.includes("em"));
});

test("kéo dài chữ: học viên gọi là chị / anh / cô / chú thì dòng kiểm báo; học viên xưng em thì không có dòng này", () => {
  const bb = (x) => ["chị ơi thầy xem bài rồi nè", `phần này chị tập ổn ${x}`, `${thu()} chị gửi lại thầy nha`];
  const sai = dong(kiemTra(bb("lắm nhaaa"), the("chị – thầy"), HEN, { ban: "T" }), /kéo dài chữ/);
  assert.equal(sai[0], false); assert.match(sai[1], /Học viên gọi là “chị”: không kéo dài chữ \(“nhaaa”\)/);
  assert.equal(dong(kiemTra(bb("lắm nha"), the("chị – thầy"), HEN, { ban: "T" }), /kéo dài chữ/)[0], true);
  assert.equal(dong(kiemTra(["em ơi thầy xem rồi nè", "ổn lắm nhaaa", `${thu()} em gửi lại nha`], the("em – thầy"), HEN, { ban: "T" }), /kéo dài chữ/), undefined, "học viên trẻ: không kiểm");
  assert.equal(dong(kiemTra(bb("lắm nhaaa"), the("chị – thầy"), HEN, { ban: "C+" }), /kéo dài chữ/), undefined, "chỉ áp cho bản Sửa bài");
  // câu lệnh: học viên trẻ thì cho phép có điều kiện; chị thì cấm; chưa rõ thì cấm
  const p = (cap) => promptVietT(the(cap), { kq: "con_loi", hen: HEN }, "…", {}, {});
  assert.match(p("em – thầy"), /Kéo dài chữ \("nhennnn", "nhaaa"\): chỉ hợp với học viên trẻ như học viên này, và chỉ khi giọng lượt này là THÂN/);
  assert.match(p("chị – thầy"), /Kéo dài chữ \("nhennnn", "nhaaa"\): KHÔNG dùng ở lượt này \(học viên gọi là "chị"/);
  assert.match(promptVietT({ xung_ho: {} }, { kq: "con_loi", hen: HEN }, "…", {}, {}), /KHÔNG dùng ở lượt này \(chưa chắc tuổi học viên\)/);
});

test("lỗi về tay làm lỗi chính: chỉ khi Còn lỗi, từ 2 lỗi, lỗi bấm đầu không phải lỗi về tay; GV tự đặt lỗi chính thì theo GV", () => {
  assert.deepEqual(LOI_TAY, ["gay_ngon", "co_tay", "chia_ngon", "gong_tay"]);
  const ds = (...ma) => ma.map((m) => ({ ma: m }));
  assert.deepEqual(xepLoi(ds("khung", "sai_not", "gay_ngon")), { ds: ds("gay_ngon", "khung", "sai_not"), chinh: "gay_ngon", tuDua: true });
  assert.deepEqual(xepLoi(ds("co_tay", "khung")), { ds: ds("co_tay", "khung"), chinh: "co_tay", tuDua: false }, "lỗi về tay đã đứng đầu: giữ nguyên");
  assert.deepEqual(xepLoi(ds("gong_tay", "gay_ngon")).ds, ds("gong_tay", "gay_ngon"), "hai lỗi về tay: giữ thứ tự GV bấm");
  assert.deepEqual(xepLoi(ds("khung", "sai_not")), { ds: ds("khung", "sai_not"), chinh: "khung", tuDua: false }, "không có lỗi về tay: giữ nguyên");
  assert.deepEqual(xepLoi(ds("khung", "gay_ngon"), "khung"), { ds: ds("khung", "gay_ngon"), chinh: "khung", tuDua: false }, "GV đặt khựng làm lỗi chính");
  assert.deepEqual(xepLoi(ds("khung", "gay_ngon", "sai_not"), "sai_not").ds, ds("sai_not", "khung", "gay_ngon"));
  assert.equal(xepLoi(ds("khung")).tuDua, false); assert.equal(xepLoi([]).chinh, null);
  assert.equal(xepLoi(ds("khung", "gay_ngon"), "ma_la").tuDua, true, "mã lỗi chính lạ thì bỏ qua");
  const f = { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 9–12" }, { ma: "gay_ngon", viTri: "ngón 4 tay phải" }] };
  const a = noiDungT(f);
  assert.match(a.text, /LỖI 1 là lỗi chính, nặng nhất: đây là lỗi về TAY, tức kỹ thuật gốc, nên tool xếp lên trước/);
  assert.match(a.text, /LỖI 1 \[mã: gay_ngon\] .* — GV ghi vị trí: ngón 4 tay phải/); assert.match(a.text, /LỖI 2 \[mã: khung\] .* — GV ghi vị trí: ô 9–12/);
  assert.equal(a.loiChinh.ma, "gay_ngon"); assert.equal(a.loiChinh.tuDua, true);
  const b = noiDungT({ ...f, loiChinh: "khung" });
  assert.match(b.text, /LỖI 1 \[mã: khung\]/); assert.ok(!/lỗi về TAY/.test(b.text)); assert.deepEqual(b.loiChinh, { ma: "khung", ten: b.loiChinh.ten, tuDua: false });
  assert.equal(noiDungT({ kq: "con_loi", sLoi: [{ ma: "khung" }] }).loiChinh, null, "một lỗi: không có gì để xếp");
  // Đạt, còn lưu ý: giữ thứ tự GV bấm
  const d = noiDungT({ kq: "dat_luu_y", sLoi: [{ ma: "khung" }, { ma: "gay_ngon" }], giao: "8" });
  assert.match(d.text, /LƯU Ý a \[mã: khung\]/); assert.match(d.text, /LƯU Ý b \[mã: gay_ngon\]/); assert.equal(d.loiChinh, null);
});

test("nhiều clip một lượt: đếm clip của lượt đang chờ, đưa ghi nhận từng clip cho AI, kiểm nháp có câu riêng cho từng clip", () => {
  const m = (vai, text, extra = {}) => ({ t: "01/12/2026 10:00", vai, text, ...extra });
  const list = [m("hv", "", { clip: true }), m("gv", "thầy xem rồi nè"), m("hv", "em gửi 2 đoạn ạ"), m("hv", "", { clip: true, soClip: 2 }), m("hv", "", { clip: true })];
  assert.equal(soClipLuot(list), 3); assert.equal(soClipLuot([...list, m("gv", "ok em")]), 3, "thầy đã trả lời vẫn tính lượt học viên cuối");
  assert.equal(soClipLuot([m("gv", "chào em")]), 0); assert.equal(soClipLuot([]), 0);
  assert.equal(boiCanhVietC(list, {}).soClip, 3);
  const f = { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 5" }], clipGhi: ["đoạn 1 ổn, đều nhịp", "", "còn khựng ô 5"] };
  const a = noiDungT(f, "", { soClip: 3 });
  assert.match(a.text, /HỌC VIÊN GỬI 3 CLIP Ở LƯỢT NÀY · GV GHI NHẬN TỪNG CLIP/); assert.match(a.text, /- Clip 1: đoạn 1 ổn, đều nhịp/);
  assert.match(a.text, /- Clip 2: \(GV không ghi: KHÔNG tự nhận xét riêng clip này\)/); assert.match(a.text, /- Clip 3: còn khựng ô 5/);
  assert.deepEqual(a.clipGhi, ["đoạn 1 ổn, đều nhịp", "", "còn khựng ô 5"]); assert.equal(a.soClip, 3);
  const b = noiDungT({ kq: "con_loi", sLoi: [{ ma: "khung" }] }, "", { soClip: 2 });
  assert.match(b.text, /HỌC VIÊN GỬI 2 CLIP Ở LƯỢT NÀY: GV không ghi nhận riêng từng clip, nên KHÔNG tự chia nhận xét theo clip/); assert.deepEqual(b.clipGhi, ["", ""]);
  const c = noiDungT({ kq: "con_loi", sLoi: [{ ma: "khung" }], clipGhi: ["ổn"] }, "", { soClip: 1 });
  assert.ok(!/CLIP Ở LƯỢT NÀY/.test(c.text), "một clip thì không có mục này"); assert.equal(c.clipGhi, null);
  // dòng kiểm
  assert.ok(nhacClip("ở clip đầu em đàn ổn nè", 1, 3) && nhacClip("video thứ hai thì còn vội", 2, 3) && nhacClip("clip cuối còn khựng ô 5", 3, 3) && !nhacClip("clip này ổn", 1, 3) && !nhacClip("clip cuối ổn", 2, 3));
  const nhap = (x) => ["thầy xem bài rồi nè em", "clip 1 em đàn đều nhịp nè", x, `${thu()} em gửi lại thầy nha`];
  const ok = dong(kiemTra(nhap("còn clip 3 thì thầy thấy đang bị khựng ở ô 5 nha"), the("em – thầy"), HEN, { ban: "T", clipGhi: a.clipGhi }), /clip/i);
  assert.equal(ok[0], true); assert.match(ok[1], /Có ghi nhận riêng cho từng clip thầy ghi \(2\/3 clip\)/);
  const sai = dong(kiemTra(nhap("còn chỗ ô 5 thì thầy thấy đang bị khựng nha"), the("em – thầy"), HEN, { ban: "T", clipGhi: a.clipGhi }), /Học viên gửi 3 clip/);
  assert.equal(sai[0], false); assert.match(sai[1], /chưa có câu ghi nhận riêng cho clip 3/);
  assert.equal(dong(kiemTra(nhap("ổn nha"), the("em – thầy"), HEN, { ban: "T", clipGhi: ["", ""] }), /Học viên gửi|ghi nhận riêng/), undefined, "GV không ghi clip nào thì không kiểm");
});

const SHEET = `Tình trạng,Phân loại,Vấn đề,Link,Giải pháp
Done,Hai tay,Gãy ngón,https://drive.google.com/file/d/1AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/view?usp=drive_link,
,,,,
Done,Bài cụ thể,"PASSACAGLIA (2 ô cuối đoạn luôn sai nhịp, ""khó"")",https://drive.google.com/file/d/1BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB/view?usp=drive_link,
Pending,Hướng dẫn,Đạp PEDAL bị dơ,,
Done,Hai tay,Cổ tay thấp,https://drive.google.com/file/d/1CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC/view,
`;
const A = "1AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", B = "1BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB", C = "1CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC";
const GAL = ghepGallery({ clip: dongGallery(docCSV(SHEET)) }, { clip: { [A]: { nhan: "Gãy ngón", loi: ["gay_ngon"] }, [B]: { nhan: "Passacaglia: 2 ô cuối đoạn", loi: ["truong_do"], bai: ["passacaglia"] }, [C]: { nhan: "Cổ tay thấp", loi: ["co_tay"], tat: true } } });

test("Gallery: đọc sheet, ghép với bảng ghép, gợi ý theo lỗi GV bấm và theo bài; clip chưa ghép hoặc bị tắt thì không gợi ý", () => {
  const ds = dongGallery(docCSV(SHEET));
  assert.equal(ds.length, 4); assert.deepEqual(ds.map((c) => c.dong), [2, 4, 5, 6]); assert.equal(ds[1].van_de, 'PASSACAGLIA (2 ô cuối đoạn luôn sai nhịp, "khó")');
  assert.equal(ds[0].id, A); assert.equal(ds[0].link, `https://drive.google.com/file/d/${A}/view`); assert.equal(ds[2].id, ""); assert.equal(ds[2].link, "");
  assert.equal(maDrive("https://drive.google.com/open?id=" + A), A); assert.equal(maDrive("không phải link"), "");
  assert.deepEqual(GAL.clip.map((c) => c.id), [A, B], "clip bị tắt và dòng chưa có link thì bỏ");
  assert.deepEqual(clipGoiY({ maLoi: ["gay_ngon", "khung"], tenBai: ["BERCEUSE: ô 1–12"] }, GAL).map((c) => [c.id, c.vi]), [[A, "loi"]]);
  assert.deepEqual(clipGoiY({ maLoi: ["khung"], tenBai: ["Passacaglia - Handel: ô 1–12"] }, GAL).map((c) => [c.id, c.vi]), [[B, "bai"]], "clip theo bài chỉ gợi ý khi đúng bài");
  assert.deepEqual(clipGoiY({ maLoi: ["truong_do"], tenBai: ["BERCEUSE"] }, GAL), [], "clip của bài khác không gợi ý dù trùng loại lỗi");
  assert.deepEqual(clipGoiY({ maLoi: ["gay_ngon"] }, null), [], "máy chưa có Gallery: không gợi ý");
  assert.deepEqual(clipDaChon({ clipGallery: [B, "ma-la", A, A, C] }, GAL).map((c) => c.id), [B, A], "mã lạ bỏ, tối đa 2");
  assert.deepEqual(clipDaChon({}, GAL), []); assert.deepEqual(clipDaChon({ clipGallery: [A] }, null), []);
  assert.deepEqual(Object.keys(galleryChoTienIch(GAL)[0]).sort(), ["bai", "id", "khi", "link", "loi", "nhan", "van_de"]);
});

test("Gallery: link do code chèn vào dấu [[CLIP n]]; AI quên dấu thì code thêm sau bước Sửa; link lạ thì dòng kiểm báo", () => {
  const clips = clipDaChon({ clipGallery: [A, B] }, GAL), L = (id) => `https://drive.google.com/file/d/${id}/view`;
  const bb = ["thầy xem rồi nè", "tay em đang bị gãy ngón 4", "em tập chậm từng ngón nha", "thầy gửi em clip này, em xem rồi tập theo nha [[CLIP 1]]", "T6 em gửi lại nha"], bu = ["chao", "che", "sua", "sua", "hen"];
  const r = chenClip(bb, bu, clips);
  assert.equal(r.bubbles[3], `thầy gửi em clip này, em xem rồi tập theo nha ${L(A)}`); assert.equal(r.bubbles[4], `clip hướng dẫn (Passacaglia: 2 ô cuối đoạn): ${L(B)}`, "clip 2 AI quên dấu: code thêm một bong bóng có tên clip + link sau bước Sửa");
  assert.deepEqual(r.buoc, ["chao", "che", "sua", "sua", "sua", "hen"]); assert.equal(r.bubbles.length, 6); assert.equal(r.aiTuGo, false);
  assert.deepEqual(r.chen.map((x) => [x.id, x.o, x.tuThem]), [[A, 3, false], [B, 4, true]]);
  // không tick clip nào: dấu thừa bị gỡ, không có link
  const k = chenClip(["chào em", "xem clip này nha [[CLIP 1]]", "[[CLIP 2]]", "hẹn T6"], ["chao", "sua", "sua", "hen"], []);
  assert.deepEqual(k.bubbles, ["chào em", "xem clip này nha", "hẹn T6"]); assert.deepEqual(k.buoc, ["chao", "sua", "hen"]); assert.deepEqual(k.chen, []);
  // dấu lặp hai lần: chỉ lần đầu thành link; không có bước Sửa (qua bài) thì thêm trước bước Hẹn
  const l = chenClip(["mừng em [[CLIP 1]] nha [[CLIP 1]]", "hẹn T6"], ["khen", "hen"], clips.slice(0, 1));
  assert.equal(l.bubbles[0], `mừng em ${L(A)} nha`);
  const q = chenClip(["chào", "mừng em qua bài", "hẹn T6"], ["chao", "khen", "hen"], clips.slice(0, 1));
  assert.deepEqual(q.bubbles, ["chào", "mừng em qua bài", `clip hướng dẫn (Gãy ngón): ${L(A)}`, "hẹn T6"]); assert.equal(q.chen[0].o, 2); assert.deepEqual(q.buoc, ["chao", "khen", "hen", "hen"]);
  const q2 = chenClip(["chào", "mừng em", "giờ mình vỡ bài mới nha", "tập chậm từng tay nha", "hẹn T6"], ["chao", "khen", "hen", "hen", "hen"], clips.slice(0, 1));
  assert.equal(q2.chen[0].o, 4, "qua bài: link nằm ngay trước câu hẹn cuối"); assert.equal(q2.bubbles[5], "hẹn T6"); assert.equal(q2.bubbles[3], "tập chậm từng tay nha"); assert.deepEqual(q2.buoc, ["chao", "khen", "hen", "hen", "hen", "hen"]);
  assert.equal(chenClip(["xem ở https://youtu.be/abc nha"], ["sua"], []).aiTuGo, true);
  assert.deepEqual(linkLa(r.bubbles, clips), []); assert.deepEqual(linkLa(["xem https://youtu.be/abc nha", L(A)], clips), ["https://youtu.be/abc"]);
  // dòng kiểm
  const nhap = (x) => ["thầy xem bài rồi nè em", "em tập chậm từng ngón nha", x, `${thu()} em gửi lại thầy nha`];
  const ok = dong(kiemTra(nhap(`em xem clip này nha ${L(A)}`), the("em – thầy"), HEN, { ban: "T", linkDuoc: [L(A)] }), /[Ll]ink/);
  assert.equal(ok[0], true); assert.match(ok[1], /Link clip đúng là clip thầy chọn trong Gallery \(1\)/);
  const sai = dong(kiemTra(nhap("em xem https://youtu.be/abc nha"), the("em – thầy"), HEN, { ban: "T", linkDuoc: [L(A)] }), /[Ll]ink/);
  assert.equal(sai[0], false); assert.match(sai[1], /Nháp có link không phải clip thầy chọn trong Gallery/);
  assert.equal(dong(kiemTra(nhap("em tập nha"), the("em – thầy"), HEN, { ban: "T" }), /[Ll]ink/), undefined, "không có link, không tick clip: không có dòng này");
  // mã trong link không bị các luật dò chữ đọc nhầm (vd "q8", chữ lặp)
  const kt = kiemTra(nhap("chị xem clip này ạ https://drive.google.com/file/d/1-q8_aaaaNOPbai-lam-lai/view").map((t) => t.replace(/\bem\b/g, "chị")), the("chị – thầy"), HEN, { ban: "T", linkDuoc: ["https://drive.google.com/file/d/1-q8_aaaaNOPbai-lam-lai/view"] });
  assert.equal(dong(kt, /Đổi từ|Dùng từ của đội/)[0], true); assert.equal(dong(kt, /kéo dài chữ/)[0], true);
  // trần bong bóng: 12 + số link clip
  const nhieu = Array.from({ length: 13 }, (_, i) => (i === 12 ? `${thu()} em gửi lại nha` : i === 5 ? L(A) : "em tập chậm nha"));
  assert.equal(dong(kiemTra(nhieu, the("em – thầy"), HEN, { ban: "T", linkDuoc: [L(A)] }), /bong bóng$/)[0], true); assert.equal(dong(kiemTra(nhieu, the("em – thầy"), HEN, { ban: "T" }), /bong bóng$/)[0], false);
});

test("câu lệnh bản Sửa bài (03/12, anh Dũng \"Gỡ cả hai\"): không còn cấm \"thầy ví dụ nhé\", không còn cấm nối ý bằng dấu chấm phẩy", () => {
  const r = chuanBiT({ kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 5" }], hen: HEN }, { card: the("em – thầy"), list: [], daDung: [], bienThe: false, gallery: GAL, rnd: () => 0.3 });
  assert.match(r.prompt, /Không dùng các câu quen tay của máy: "tập kiểu này vài hôm", "thầy hóng", "em có để ý"/);
  assert.ok(!/câu quen tay của máy: [^\n]*thầy ví dụ nhé/.test(r.prompt), "thầy ví dụ nhé không còn nằm trong danh sách cấm");
  assert.match(r.prompt, /"thầy ví dụ nhé" là câu của thầy, ĐƯỢC dùng, nhưng chỉ đặt NGAY TRƯỚC một ví dụ làm mẫu cụ thể .* tối đa 1 lần trong cả tin/);
  assert.ok(!/nối nhiều ý bằng dấu chấm phẩy/.test(r.prompt), "bản Sửa bài không còn cấm dấu chấm phẩy");
});

test("Gallery + nhiều clip trong câu lệnh: clip GV tick có dấu [[CLIP n]] và tên; không tick thì cấm nhắc clip, cấm gõ link", () => {
  const list = [{ t: "01/12/2026 10:00", vai: "hv", text: "em gửi bài ạ", clip: true, soClip: 2 }];
  const f = { kq: "con_loi", sLoi: [{ ma: "gay_ngon", viTri: "ngón 4" }], hen: HEN, clipGallery: [A], clipGhi: ["ổn", "còn gãy ngón 4"] };
  const r = chuanBiT(f, { card: the("em – thầy"), list, daDung: [], bienThe: false, gallery: GAL, rnd: () => 0.3 });
  assert.deepEqual(r.clips.map((c) => c.id), [A]);
  assert.match(r.prompt, /CLIP HƯỚNG DẪN GV GỬI KÈM \(GV đã chọn trong Gallery của thầy Minh; tool tự chèn link\)\. Ở bước SỬA, ngay sau cách tập của lỗi liên quan/);
  const qb = chuanBiT({ kq: "qua_bai", sLoi: [], hen: HEN, giao: "bai_moi", baiMoi: "Passacaglia - Handel", clipGallery: [B] }, { card: the("em – thầy"), list, daDung: [], bienThe: false, gallery: GAL, rnd: () => 0.3 });
  assert.match(qb.prompt, /tool tự chèn link\)\. Ở bước HẸN, sau khi giao phần mới và nói cách tập \(trước câu hẹn ngày\)/); assert.match(r.prompt, /- Dấu \[\[CLIP 1\]\] · clip hướng dẫn về: Gãy ngón/);
  assert.ok(!r.prompt.includes("drive.google.com"), "link không đưa cho AI"); assert.match(r.prompt, /HỌC VIÊN GỬI 2 CLIP Ở LƯỢT NÀY · GV GHI NHẬN TỪNG CLIP/);
  const k = chuanBiT({ ...f, clipGallery: [] }, { card: the("em – thầy"), list, daDung: [], bienThe: false, gallery: GAL, rnd: () => 0.3 });
  assert.match(k.prompt, /CLIP HƯỚNG DẪN: \(GV không chọn clip nào\. KHÔNG nhắc tới clip hướng dẫn, KHÔNG gõ link nào\.\)/); assert.deepEqual(k.clips, []);
});
