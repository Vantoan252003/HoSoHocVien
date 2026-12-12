// 02/12 tối (anh Dũng, DL-047): lượt trả bài KHÁC BÌNH THƯỜNG (học viên không chỉ gửi bài mà còn nhắn kèm tâm sự, kể chuyện, hỏi han…)
// thì câu chào bám sát chính TIN NHẮN GỬI KÈM; bình thường thì chào bình thường, không gán hoàn cảnh. Chuyện cũ trong lịch sử không phải căn cứ.
// Không gọi AI, không gọi Pancake.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { boiCanhVietC, promptVietT, kiemTra, ngayHen, tinKem, loaiChuyenRieng } from "../server/prompts.mjs";
import { canCuChao, TEN_CHAO, chuanBiT } from "../server/sua-bai-t.mjs";
import { validateDraft as extValidateDraft } from "../extension/content/drafting/validator.js";

const m = (t, vai, text, clip = false) => ({ t, vai, text, clip });
const card = { xung_ho: { cap: "em – thầy" } };
const TAM_SU = "thầy ơi dạo này em hơi nản, đi làm về mệt mà tập hoài vẫn vấp chỗ cũ, có lúc em nghĩ chắc mình không có năng khiếu. Nhưng em vẫn ráng quay gửi thầy ạ";
// lịch sử có chuyện cũ (sốt ở buổi trước); lượt này tuỳ ca
const lichSu = (...luotNay) => [m("20/11/2026 20:10", "hv", "", true), m("20/11/2026 20:11", "hv", "mấy hôm nay em bị sốt nên tập được ít lắm thầy ơi"), m("21/11/2026 09:30", "gv", "em nghỉ cho khoẻ hẳn đã nha, khoẻ lại thì mình tập tiếp tới ô 12"), ...luotNay];

test("dò tin nhắn gửi kèm: chỉ clip hoặc lời gửi bài thông thường là bình thường; tâm sự, khoe vui, kể hoàn cảnh, hỏi han, viết dài là khác bình thường", () => {
  for (const t of ["", "[clip]", "[clip] / em gửi bài ạ", "[clip] / Chị gửi thầy xem giúp", "dạ em gửi thầy clip ạ / [clip]"]) { const k = tinKem(t); assert.equal(k.khac, false, t); assert.equal(k.thuong, true, t); }
  const ngan = tinKem("[clip] / em gửi 8 ô đầu ạ"); assert.equal(ngan.khac, false); assert.equal(ngan.thuong, false); assert.equal(ngan.chu, "em gửi 8 ô đầu ạ");
  for (const [t, lyDo] of [["[clip] / " + TAM_SU, /nhắc chuyện/], ["hôm qua em đàn cho mẹ nghe, mẹ khen em tiến bộ nhiều lắm, em vui quá / [clip]", /tâm trạng/], ["[clip] / chị xin lỗi thầy gửi trễ, tuần rồi con chị ốm phải nằm viện", /sức khoẻ/],
    ["[clip] / em gửi bài ạ. Thầy cho em hỏi em có nên mua pedal rời không ạ?", /có hỏi/], ["[clip] / thầy ơi em tập 3 ngày rồi nè, thầy xem giúp em với", /viết dài hơn/]]) { const k = tinKem(t); assert.equal(k.khac, true, t); assert.match(k.lyDo, lyDo, t); assert.ok(!k.chu.includes("[clip]")); }
  assert.equal(tinKem("[clip] / em tập mãi ko qua", ["chung_dan"]).khac, true, "tủ chào đã dò khớp thì cũng là khác bình thường"); assert.equal(tinKem("[clip] / em tập mãi ko qua").khac, false);
  // bộ dò chuyện riêng: không bắt lời thường, “thì”, “cảm ơn”, “buồn ngủ”, “bệnh” khi gọi lỗi đàn
  for (const [t, loai] of [["mấy hôm nay em bị sốt nên tập được ít", "sức khoẻ"], ["tuần sau em đi công tác", "việc lớn"], ["đàn nhà em bị kẹt phím Rê", "đàn, thiết bị"], ["dạo này em hơi nản thầy ơi", "tâm trạng"], ["cả tuần em chưa tập được buổi nào", "nghỉ tập"]]) assert.equal(loaiChuyenRieng(t), loai, t);
  for (const t of ["em cảm ơn thầy ạ, em gửi bài", "thì em tập lại ô 5 nha thầy", "em buồn ngủ quá mà vẫn ráng quay", "em ôm đàn cả tối luôn", "bệnh khựng của em đỡ chưa thầy", "", null]) assert.equal(loaiChuyenRieng(t), null, String(t));
});

test("bối cảnh: tin nhắn gửi kèm được đưa đủ (tới 2500 ký tự); không còn dò chuyện cũ trong lịch sử cho câu chào", () => {
  const dai = "em kể thầy nghe chuyện này. ".repeat(60), bc = boiCanhVietC(lichSu(m("30/11/2026 21:00", "hv", "", true), m("30/11/2026 21:01", "hv", dai)), {});
  assert.ok(bc.hvVuaNhan.length <= 801); assert.ok(bc.hvKem.length > 1500 && bc.hvKem.length <= 2501); assert.ok(bc.hvKem.startsWith("[clip] / em kể thầy nghe"));
  for (const k of ["phienTruoc", "cachNgay", "dieuLa"]) assert.ok(!(k in bc), `còn trường cũ: ${k}`);
});

test("câu lệnh: lượt khác bình thường thì bước Chào phải đáp chính tin nhắn gửi kèm; lượt bình thường thì chào ngắn, không gán hoàn cảnh; chuyện cũ không phải căn cứ", () => {
  const p = (...luotNay) => { const r = chuanBiT({ kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 9–12" }], hen: 3 }, { card, list: lichSu(...luotNay), saved: { card }, daDung: [], bienThe: false }); return r; };
  const khac = p(m("30/11/2026 21:00", "hv", "", true), m("30/11/2026 21:01", "hv", TAM_SU));
  assert.equal(khac.bc.kem.khac, true);
  for (const x of ["CÂU CHÀO (bám sát TIN NHẮN GỬI KÈM của học viên ở lượt này)", "Tool đã dò lượt này: KHÁC BÌNH THƯỜNG (học viên có nhắc chuyện", "bước CHÀO phải ĐÁP LẠI chính tin nhắn gửi kèm TRƯỚC khi nói chuyện bài vở", "Mỗi ý là LỜI CỦA THẦY đáp lại (ghi nhận, chia sẻ, trả lời)", "KHÔNG chép lại nguyên câu của học viên",
    "ghi nhận trước rồi mới động viên", "thì chỉ ghi nhận và nói thầy sẽ trả lời riêng", "bạn không tự trả lời, không tự quyết thay thầy", "câu hỏi cần THẦY QUYẾT (giảm bớt bài, đổi lộ trình, nghỉ, lịch học)", 'KHÔNG đáp chung chung kiểu "thầy hiểu mà"', "Tin nhắn gửi kèm lượt này đi TRƯỚC. Chuyện cũ trong lịch sử (lần trước học viên ốm, bận…) nếu cần nối thì để sau",
    "TIN NHẮN HỌC VIÊN GỬI KÈM CLIP Ở LƯỢT NÀY (nguyên văn; tool dò: KHÁC BÌNH THƯỜNG, câu chào phải bám sát):\n[clip] / thầy ơi dạo này em hơi nản", '"chao_theo":{"loai":"tin_kem | binh_thuong","can_cu":"…"}']) assert.ok(khac.prompt.includes(x), `thiếu: ${x}`);
  const thuong = p(m("30/11/2026 21:00", "hv", "", true), m("30/11/2026 21:01", "hv", "em gửi bài ạ"));
  assert.equal(thuong.bc.kem.khac, false);
  for (const x of ["Tool đã dò lượt này: bình thường (chỉ là lời gửi bài thông thường)", "chào ngắn theo kiểu MỞ của lượt này rồi nối việc lần trước đã giao. KHÔNG gán hoàn cảnh cho học viên", "(nguyên văn; tool dò: bình thường):\n[clip] / em gửi bài ạ"]) assert.ok(thuong.prompt.includes(x), `thiếu: ${x}`);
  assert.ok(!thuong.prompt.includes("bước CHÀO phải ĐÁP LẠI chính tin nhắn gửi kèm"));
  for (const cu of ["ĐIỀU LẠ", "Từ buổi sửa gần nhất tới giờ", "ngày (LÂU"]) { assert.ok(!khac.prompt.includes(cu), `còn phần dò chuyện cũ: ${cu}`); assert.ok(!thuong.prompt.includes(cu)); }
  // không có bối cảnh (test cũ gọi thẳng promptVietT): vẫn chạy, coi là bình thường
  assert.match(promptVietT(card, { kq: "qua_bai", hen: 3 }, "x"), /Tool đã dò lượt này: bình thường \(học viên chỉ gửi clip, không viết gì\)/);
  assert.match(promptVietT(card, { kq: "con_loi", hen: 3 }, "x", khac.bc, {}), /GIỌNG LƯỢT NÀY: BẠN TỰ XÉT[^\n]*học viên buồn, nản, mệt, tâm sự thì KHÔNG phải căng/);
  assert.match(promptVietT(card, { kq: "con_loi", hen: 3 }, "x", khac.bc, { mucThan: "lich_su" }), /GIỌNG LƯỢT NÀY: LỊCH SỰ[^\n]*Tin nhắn gửi kèm có tâm sự thì vẫn đáp lại tử tế/);
  assert.match(promptVietT(card, { kq: "con_loi", hen: 3 }, "x", khac.bc, { mucThan: "cang" }), /GIỌNG LƯỢT NÀY: NGHIÊM[^\n]*ghi nhận ngắn gọn, tôn trọng, rồi vào việc/);
});

test("căn cứ của câu chào: đoạn AI trích phải nằm trong chính tin nhắn gửi kèm; trích chuyện cũ trong lịch sử hay bịa thì báo", () => {
  const bc = boiCanhVietC(lichSu(m("30/11/2026 21:00", "hv", "", true), m("30/11/2026 21:01", "hv", TAM_SU)), {}); bc.kem = tinKem(bc.hvKem);
  const k = (loai, can_cu) => canCuChao({ loai, can_cu }, bc);
  assert.deepEqual(k("tin_kem", "dạo này em hơi nản, đi làm về mệt"), { loai: "tin_kem", ten: TEN_CHAO.tin_kem, canCu: "dạo này em hơi nản, đi làm về mệt", khop: true, kemKhac: true, lyDo: bc.kem.lyDo });
  assert.equal(k("tin_kem", "Dạo này EM hơi nản…  đi làm về mệt").khop, true, "khác dấu câu, chữ hoa vẫn khớp"); assert.equal(k("tin_vua_nhan", "chắc mình không có năng khiếu").loai, "tin_kem", "tên loại cũ vẫn nhận");
  assert.equal(k("tin_kem", "mấy hôm nay em bị sốt nên tập được ít").khop, false, "chuyện ở buổi trước không nằm trong tin nhắn gửi kèm"); assert.equal(k("tin_kem", "em vừa sinh em bé nên bận lắm").khop, false); assert.equal(k("tin_kem", "").khop, false);
  // AI chào bình thường dù lượt khác bình thường: vẫn trả kemKhac để phần kiểm báo
  assert.deepEqual(k("binh_thuong", ""), { loai: "binh_thuong", ten: TEN_CHAO.binh_thuong, canCu: "", khop: true, kemKhac: true, lyDo: bc.kem.lyDo });
  for (const x of [null, {}, { loai: "dieu_la", can_cu: "x" }]) assert.equal(canCuChao(x, bc).loai, "binh_thuong");
  // học viên chỉ gửi clip hoặc chỉ "em gửi bài ạ": không có gì để bám ⇒ chào bình thường, không báo
  for (const hv of ["[clip]", "[clip] / em gửi bài ạ"]) assert.deepEqual(canCuChao({ loai: "tin_kem", can_cu: "em gửi bài ạ" }, { hvKem: hv }), { loai: "binh_thuong", ten: TEN_CHAO.binh_thuong, canCu: "", khop: true, kemKhac: false, lyDo: tinKem(hv).lyDo });
});

test("phần kiểm: báo khi câu chào trích điều không có trong tin nhắn gửi kèm, và khi lượt khác bình thường mà câu chào chưa đáp; tiện ích có bản sao", () => {
  const h = ngayHen(3), bb = ["em đừng nản nha", "ô 5 em còn khựng á", "khoanh ô 5 tập chậm nha", `hẹn em ${h.thu} nhen`];
  const dong = (chao, ban = "T") => kiemTra(bb, card, 3, { ban, chao }).filter(([, t]) => /Câu chào|nhắn kèm/.test(t));
  assert.deepEqual(dong({ loai: "tin_kem", khop: true, kemKhac: true }), [[true, "Câu chào đáp đúng tin nhắn học viên gửi kèm"]]);
  assert.deepEqual(dong({ loai: "tin_kem", khop: false, kemKhac: true }), [[false, "Câu chào trích điều không có trong tin nhắn học viên gửi kèm: thầy soát lại"]]);
  assert.deepEqual(dong({ loai: "binh_thuong", khop: true, kemKhac: true }), [[false, "Học viên có nhắn kèm điều khác bình thường nhưng câu chào chưa đáp lại: thầy soát lại"]]);
  assert.deepEqual(dong({ loai: "binh_thuong", khop: true, kemKhac: false }), []); assert.deepEqual(dong(null), []); assert.deepEqual(dong({ loai: "binh_thuong", kemKhac: true }, "S"), [], "chỉ bản Sửa bài");
  const extCheck = (greetingCheck, variant = "T") =>
    extValidateDraft(bb, card, 3, { variant, greetingCheck }).filter(([, t]) => /Câu chào|nhắn kèm/.test(t));
  assert.deepEqual(extCheck({ loai: "tin_kem", khop: true, kemKhac: true }), [[true, "Câu chào đáp đúng tin nhắn học viên gửi kèm"]]);
  assert.deepEqual(extCheck({ loai: "tin_kem", khop: false, kemKhac: true }), [[false, "Câu chào trích điều không có trong tin nhắn học viên gửi kèm: thầy soát lại"]]);
  assert.deepEqual(extCheck({ loai: "binh_thuong", khop: true, kemKhac: true }), [[false, "Học viên có nhắn kèm điều khác bình thường nhưng câu chào chưa đáp lại: thầy soát lại"]]);
  const draftTabSrc = readFileSync(new URL("../extension/content/drafting/tab.js", import.meta.url), "utf8");
  for (const x of ["Câu chào bám theo: <b>", "Tool dò lượt này:"]) assert.ok(draftTabSrc.includes(x), `tiện ích thiếu: ${x}`);
  assert.ok(!/điều lạ/i.test(draftTabSrc), "tiện ích còn chữ của bản hiểu nhầm (điều lạ)");
});

test("xưng hô: học viên gọi là chị / anh mà nháp còn “em” thì báo; câu lệnh dặn đổi “em” trong câu của kho; học viên xưng em thì không thêm gì", () => {
  const h = ngayHen(3), chi = { xung_ho: { cap: "chị – thầy" } };
  const sai = (bb, c, ban = "T") => kiemTra(bb, c, 3, { ban }).filter(([ok]) => !ok).map(([, t]) => t);
  const loi = "Học viên gọi là “chị”: nháp không được gọi “em”";
  assert.ok(sai(["dạ thầy chào chị ạ", "gửi trễ cũng ko sao em hen, còn tập được piano là tốt rồi ạ", "khoanh ô 5 tập chậm nha chị", `hẹn chị ${h.thu} nhen`], chi).includes(loi));
  assert.ok(!sai(["dạ thầy chào chị ạ", "em bé nhà chị khoẻ lại là mừng rồi ạ", "khoanh ô 5 tập chậm nha chị", `hẹn chị ${h.thu} nhen`], chi).includes(loi), "“em bé” không tính");
  assert.ok(!sai(["em ơi thầy xem rồi nè", "ô 5 em còn khựng á", "tập chậm nha", `hẹn em ${h.thu} nhen`], card).some((t) => /không được gọi/.test(t)));
  assert.ok(!sai(["dạ thầy chào chị ạ", "ko sao em hen", "x nha", `hẹn chị ${h.thu} nhen`], chi, "S").includes(loi), "chỉ bản Sửa bài");
  assert.match(promptVietT(chi, { kq: "con_loi", hen: 3 }, "x"), /học viên này KHÔNG gọi là em, nên đổi hết "em" sang đúng cách gọi \(chị\)/); assert.ok(!promptVietT(card, { kq: "con_loi", hen: 3 }, "x").includes("KHÔNG gọi là em"));
  const extFails = extValidateDraft(
    ["dạ thầy chào chị ạ", "gửi trễ cũng ko sao em hen, còn tập được piano là tốt rồi ạ", "khoanh ô 5 tập chậm nha chị", `hẹn chị ${h.thu} nhen`],
    chi,
    3,
    { variant: "T" },
  ).filter(([ok]) => !ok).map(([, t]) => t);
  assert.ok(extFails.includes(loi));
});
