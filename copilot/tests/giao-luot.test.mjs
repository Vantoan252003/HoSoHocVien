// Giao việc theo lượt 30 phút (dữ liệu giả, không gửi gì ra ngoài).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../server/van-hanh-luat.mjs";
import { taoBanTin, xuLyLenh, catCoMau, ZALO_MAC_DINH } from "../server/zalo-bao.mjs";
import { loaiViec, hoanTra, laHoiThat, themTinDem } from "../server/giao-luot.mjs";

const NGAY = "2026-12-03", PL = "377733953001639", PN = "101519556017748", H = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const t = (g) => { const [h, m] = g.split(":").map(Number); return L.mocGio(NGAY, h < 3 ? h + 24 : h) + m * 60e3; };
const tin = (g, w, x = "", a = []) => ({ at: new Date(t(g)).toISOString().slice(0, 19), w, x, a });
const SUA = "Thầy xem bài rồi nha, ô 3 tập chậm 5 lần đúng liền, thứ 4 gửi lại";
const kho = (...c) => { const k = L.taoKho(); for (const x of c) { const cv = L.napHoiThoai(k, x); cv.coMa = true; } return k; };
const bai = (cid, hv, g = "08:30", gv = "Đức Hiếu") => ({ pid: PL, cid, hv, msgs: [tin("08:00", gv, SUA), tin(g, "HV", "", ["video"])] });
const hoi = (cid, hv, g, x) => ({ pid: PL, cid, hv, msgs: [tin("08:00", "Đức Hiếu", SUA), tin(g, "HV", x)] });
const CA2 = { "Đức Hiếu": H(8, 20), "Thành Vinh": H(8, 20) };
const ban = (k, g, st, { gio = CA2, moc = g, docLuc = null, ...o } = {}) => {
  const now = t(g) + 90e3, lich = { [NGAY]: { gio, check: {} } };
  return taoBanTin({ ds: L.tinhCanhBao(k, lich, now).filter((c) => !["gv-im", "ca-doi"].includes(c.loai)), kho: k, lich, now, nhanLuc: t(moc), cfg: L.MAC_DINH, z: { theoLuot: true }, st, ghi: true, docLuc, ...o });
};
const viec = (st, hv) => Object.values(st.viec).find((s) => s.hv === hv);
const cua = (b, g) => b.bong.find((x) => x.ai === g)?.text || "";

test("phân loại việc theo tin thật", () => {
  for (const x of ["Thầy ơi em mở file ko được ạ", "Video ko chạy thầy ơi", "Vẫn ko có kết nối nha th ơi", "Hi thầy cho mình hỏi video ko vô coi đc ah", "Thầy gửi lại e link mới với nhé"]) assert.equal(loaiViec(x, false), "xu-ly", x);
  for (const x of ["Bài tập quãng 6 tempo bao nhiêu vậy thầy", "Thầy ơi hiện tại em đang cần học tới bài nào rồi thầy nhỉ"]) assert.equal(loaiViec(x, false), "giai-dap", x);
  assert.equal(loaiViec("Video ko chạy thầy ơi", true), "sua-bai"); assert.equal(loaiViec("Em vào xem bài học mà video không phát được", true, false), "xu-ly");
});

test("mỗi GV tối đa 2 WU, chia đều, mỗi người một bong bóng có hạn; việc dư xếp hàng", () => {
  const st = { viec: {} }, b = ban(kho(...H(1, 7).map((i) => bai("b" + i, "Bài " + i))), "14:00", st);
  assert.match(cua(b, "Đức Hiếu"), /^📋 14:00 - Đức Hiếu - hạn 14:30\n1\. TỒN - Bài \d - 5h3\dp - chưa có mã - Sửa bài\n2\. /);
  for (const g of ["Đức Hiếu", "Thành Vinh"]) assert.equal(cua(b, g).split("\n").length, 3); // đầu tin + 2 bài
  assert.equal(b.soCho, 7); assert.equal(b.soMoi, 4);
  assert.equal(st.stt.ds.length, 4); // số thứ tự nối tiếp qua các bong bóng
  assert.match(xuLyLenh("xong 3", st, L.MAC_DINH, t("14:05"), "Vinh", { ...ZALO_MAC_DINH, theoLuot: true }), /✅ 3 \(Bài \d\)/);
});

test("ca gấp trước ca tồn; trong ca tồn: xử lý vấn đề → sửa bài → giải đáp; cùng loại thì chờ lâu hơn trước", () => {
  const k = kho(hoi("h", "Hỏi Bài", "08:10", "Thầy ơi bài này tempo bao nhiêu vậy thầy?"), bai("b1", "Bài Mới", "10:00"), bai("b2", "Bài Cũ", "08:20"),
    hoi("x", "Lỗi Video", "12:00", "Thầy ơi em không xem được video bài tập ạ"), hoi("g", "Bất Mãn", "13:20", "Thất vọng quá, em nhắn mà không ai trả lời"));
  const st = { viec: {} }, d = cua(ban(k, "14:00", st, { gio: { "Đức Hiếu": H(8, 20) } }), "Đức Hiếu").split("\n").slice(1);
  assert.deepEqual(d.map((x) => x.replace(/^\d+\. (GẤP - )?(TỒN - )?/, "$1").split(" - ").slice(0, x.includes("GẤP") ? 2 : 1).join(" - ")), ["GẤP - Bất Mãn", "Lỗi Video", "Bài Cũ", "Hỏi Bài"]); // 0,3 + 0,3 + 1 + 0,3 ≤ 2; Bài Mới đợi lượt sau
});

test("ca tồn quá hạn: giữ thêm một lượt, rồi mới chuyển; ca gấp quá hạn thì chuyển ngay", () => {
  const k = kho(bai("b", "Bài Tồn"), { pid: PL, cid: "g", hv: "Ca Réo", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("13:00", "HV", "Thầy ơi sao chưa ai trả lời em vậy??")] }), st = { viec: {} };
  ban(k, "14:00", st); const a1 = viec(st, "Bài Tồn").ai, g1 = viec(st, "Ca Réo").ai;
  const b2 = ban(k, "14:30", st);
  assert.equal(viec(st, "Bài Tồn").ai, a1); assert.match(b2.text, /Bài Tồn - .* - TRỄ, làm ngay/);
  assert.notEqual(viec(st, "Ca Réo").ai, g1); assert.match(b2.text, /GẤP - Ca Réo - .* - nhận chuyển/);
  ban(k, "15:00", st); assert.notEqual(viec(st, "Bài Tồn").ai, a1); // hết lượt trễ → người khác
});

test("chỉ có một GV trực: ca quá hạn vẫn giao lại người đó, không bỏ học viên, không gọi là nhận chuyển", () => {
  const k = kho(bai("b", "Bài Tồn")), st = { viec: {} }, o = { gio: { "Đức Hiếu": H(8, 20) } };
  ban(k, "14:00", st, o); ban(k, "14:30", st, o); const b = ban(k, "15:00", st, o);
  assert.equal(viec(st, "Bài Tồn").ai, "Đức Hiếu"); assert.doesNotMatch(b.text, /nhận chuyển/);
});

test("soát: xong đúng hạn chỉ đếm; xong trễ, làm thay, ghim nhầm thì nêu; Sales trả lời không tính làm thay; chỉ ghi sổ, không cộng trừ WU", () => {
  const k = kho(bai("b1", "Đúng Hạn"), bai("b2", "Xong Trễ"), bai("b3", "Làm Thay"), bai("b4", "Sales Đáp")), st = { viec: {} };
  ban(k, "14:00", st); const ten = { "Đức Hiếu": "Đức Hiếu", "Thành Vinh": "Nguyễn Thành Vinh" }, kia = (g) => (g === "Đức Hiếu" ? "Nguyễn Thành Vinh" : "Đức Hiếu");
  const tl = (cid, g, w) => L.napHoiThoai(k, { pid: PL, cid, msgs: [tin(g, w, SUA)] });
  tl("b1", "14:20", ten[viec(st, "Đúng Hạn").ai]); tl("b2", "14:45", ten[viec(st, "Xong Trễ").ai]); tl("b3", "14:50", kia(viec(st, "Làm Thay").ai)); tl("b4", "14:10", "Củ Cải Trắng");
  const b = ban(k, "15:00", st), s = b.bong.find((x) => x.text.startsWith("🔎")).text, kq = Object.fromEntries(b.ketQua.map((x) => [x.hv, x]));
  // 4 ca chia 2–2: mẫu số bỏ ca Sales đáp → 3 ca, xong 2 (đúng hạn 1, trễ 1)
  const tong = [...s.matchAll(/xong (\d)\/(\d)$/gm)].reduce((t, m) => [t[0] + +m[1], t[1] + +m[2]], [0, 0]); assert.deepEqual(tong, [2, 3]);
  assert.match(s, /^🔎 Soát lại lượt 14:00$/m); assert.match(s, /⏰ Xong Trễ - chưa có mã - .* xong trễ 14:45/); assert.match(s, /↪️ Làm Thay - chưa có mã - .* làm thay 14:50 \(giao .*, đã quá hạn\)/); assert.doesNotMatch(s, /Sales Đáp/);
  assert.deepEqual([kq["Đúng Hạn"].luot.quaHan, kq["Xong Trễ"].luot.quaHan, kq["Làm Thay"].luot.lamThay, kq["Sales Đáp"].luot.lamThay], [false, true, true, false]);
  assert.doesNotMatch(b.text, /WU|đền tiền/);
});

test("lượt cuối ca: còn 30 phút nhận 2 WU, bản tin trễ còn 20 phút nhận 1 WU, còn 10 phút không nhận", () => {
  const o = { gio: { "Đức Hiếu": H(8, 14) } }, k = () => kho(...H(1, 5).map((i) => bai("b" + i, "Bài " + i)));
  assert.equal(ban(k(), "14:30", { viec: {} }, o).soMoi, 2);
  assert.equal(ban(k(), "14:38", { viec: {} }, { ...o, moc: "14:30" }).soMoi, 1);
  assert.equal(ban(k(), "14:48", { viec: {} }, { ...o, moc: "14:30" }).soMoi, 0);
});

test("giờ trống: không giao ai (kể cả anh Dũng), ca gấp báo quản lý một lần, ghi sổ giờ trống; ca sau vào thì giao", () => {
  const k = kho(bai("b", "Bài Tồn"), { pid: PL, cid: "g", hv: "Ca Réo", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("13:00", "HV", "Thầy ơi sao chưa ai trả lời em vậy??")] });
  const st = { viec: {} }, o = { gio: { "Đức Hiếu": H(8, 13), "Thành Vinh": H(16, 20) } };
  ban(k, "13:00", st, o); // Đức Hiếu cầm, hết ca 14:00
  const b = ban(k, "14:00", st, o);
  assert.ok(!b.bong.some((x) => x.ai)); assert.match(b.text, /Không ai trực, ca gấp đang chờ:\nGẤP - Ca Réo - .* - chưa có mã/); assert.equal(b.trong.soCa, 2); assert.equal(viec(st, "Bài Tồn").ai, null);
  assert.equal(ban(k, "14:30", st, o).text, null);
  const c = ban(k, "16:00", st, o); assert.match(cua(c, "Thành Vinh"), /Bài Tồn/); assert.doesNotMatch(c.text, /nhận chuyển/); // ca sau không bị tính là nhận chuyển
});

test("bộ lọc: không tag HỌC VIÊN, hỏi sách, page nhỏ không réo thì không giao; lỗi video dù Sales nhắn cuối vẫn giao", () => {
  const k = kho(bai("t", "Khách Check"), hoi("s", "Hỏi Sách", "09:00", "Bên thầy gửi sách cho mình chưa ạ?"), { pid: PN, cid: "n", hv: "Page Nhỏ", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("09:00", "HV", "", ["video"])] },
    { pid: PL, cid: "v", hv: "Lỗi Video", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("08:30", "Củ Cải Trắng", "Dạ"), tin("09:00", "HV", "Em không xem được video bài học ạ")] });
  const b = ban(k, "14:00", { viec: {} }, { laHV: (cid) => cid !== "t" });
  assert.match(b.text, /Lỗi Video/); assert.doesNotMatch(b.text, /Khách Check|Hỏi Sách|Page Nhỏ/);
});

test("04/12: việc Sales không vào bản tin: báo chuyển khoản không còn là ca gấp, kêu thầy nhiều lần về học phí thì bỏ; có bài thì vẫn là Sửa bài", () => {
  const k = kho(
    { pid: PL, cid: "c1", hv: "Bill Trơn", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("13:00", "HV", "Em gửi bill rồi nha thầy", ["photo"])] },
    { pid: PL, cid: "c2", hv: "Bill Kèm Bài", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("13:00", "HV", "Em gửi bill rồi nha thầy, thầy sửa bài giúp em luôn ạ"), tin("13:01", "HV", "", ["video"])] },
    { pid: PL, cid: "c3", hv: "Kêu Học Phí", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("12:00", "HV", "Thầy ơi cho em hỏi học phí gia hạn với ạ"), tin("12:30", "HV", "Thầy ơi")] },
    { pid: PL, cid: "c4", hv: "Kêu Bài", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("12:00", "HV", "Thầy ơi ô 5 em bấm ngón nào vậy thầy?"), tin("12:30", "HV", "Thầy ơi")] },
    hoi("c5", "Bất Mãn", "13:20", "Thất vọng quá, em nhắn mà không ai trả lời"),
    hoi("c6", "Đòi Hoàn Tiền", "13:20", "Em muốn hoàn tiền, nhắn mà không ai trả lời"));
  const st = { viec: {} }, b = ban(k, "14:00", st), gv = cua(b, "Đức Hiếu") + "\n" + cua(b, "Thành Vinh"), ql = b.bong.find((x) => !x.ai && x.text.startsWith("👤"))?.text || "";
  assert.doesNotMatch(gv, /Bill Trơn|Kêu Học Phí|Đòi Hoàn Tiền/);              // việc Sales: không giao GV, kể cả khi bất mãn / gọi nhiều lần
  assert.match(gv, /TỒN - Bill Kèm Bài - [^\n]* - Sửa bài/);                   // có bài: vẫn giao, nhưng là ca tồn Sửa bài, không phải GẤP
  assert.match(gv, /GẤP - Kêu Bài/); assert.match(gv, /GẤP - Bất Mãn/);        // kêu về bài vở và bất mãn về việc của GV: vẫn gấp
  // 04/12 (anh Dũng duyệt): bất mãn / gọi nhiều lần về việc Sales thì báo quản lý một lần, không báo việc Sales bình thường
  assert.match(ql, /Việc Sales, học viên bất mãn hoặc gọi nhiều lần \(không giao GV\):/);
  assert.match(ql, /Đòi Hoàn Tiền - [^\n]* - bất mãn/); assert.match(ql, /Kêu Học Phí - [^\n]* - gọi thầy nhiều lần/); assert.doesNotMatch(ql, /Bill Trơn/);
  assert.doesNotMatch(ban(k, "14:30", st).text || "", /Đòi Hoàn Tiền|Kêu Học Phí/); // lượt sau không báo lại
});

test("04/12: Giải đáp chỉ nhận câu hỏi thật; hỏi bảo lưu, hoàn tiền là việc Sales; lời báo bận, hẹn lại, cảm ơn, rút lại câu hỏi không giao GV", () => {
  for (const x of ["Bài tập quãng 6 tempo bao nhiêu vậy thầy", "Tuần này e vẫn bận tuần sau bắt đầu đc k ạ", "Giãn quãng 8, tay kg với kịp á Thầy. Chắc fai nhảy chứ kg giãn đc ngón :)",
    "Mình mới nhận đc sách. Hnay tới t7 học bài này phải k thầy", "Cảm ơn thầy, mà ô 5 em bấm ngón nào vậy thầy"]) assert.equal(laHoiThat([{ x }]), true, x);
  for (const x of ["Dạ thầy ơi c có việc ở quê nên chắc phải tuần sau mới về gửi bài thầy được. Xin lỗi thầy c bận quá nên giờ mới báo", "Đợt này c bận cv quá. C phải ở quê suốt nên chưa có time để tập",
    "cho chị thứ 2 gửi lại thầy nhé vì cuối tuần chị lại đi chơi không có nhà :D", "Hì, cảm ơn Thầy. Mấy bài lý thuyết là chăm chỉ đọc lướt rùi Thầy. Giờ quá trình thực hành mắc đâu lại xem lại."]) assert.equal(laHoiThat([{ x }]), false, x);
  assert.equal(laHoiThat([{ x: "Thầy cho e hỏi đoạn này là mình sol thăng và si thăng cùng lúc luôn đúng k ạ?" }, { x: "Thầy bỏ qua tin nhắn giùm e ạ" }, { x: "E hiểu rồi ạ" }]), false);
  assert.equal(laHoiThat([{ x: "", a: ["photo"] }]), true); // chỉ có ảnh: giữ
  const dai = "Dạ thầy ơi chị có việc ở quê nên chắc phải tuần sau mới về gửi bài thầy được, xin lỗi thầy chị bận quá";
  const k = kho(hoi("q1", "Hỏi Thật", "13:00", "Thầy ơi hiện tại em đang cần học tới bài nào rồi thầy nhỉ"), hoi("q2", "Báo Bận", "13:00", dai),
    hoi("q3", "Hỏi Bảo Lưu", "13:00", "Dạ Thầy cho Em hỏi khoản thời gian nghỉ tết thì được tính vào thời gian bảo lưu luôn ạ Thầy"),
    { pid: PL, cid: "q4", hv: "Báo Bận Kèm Bài", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("13:00", "HV", dai), tin("13:01", "HV", "", ["video"])] });
  const b = ban(k, "14:00", { viec: {} });
  assert.match(b.text, /Hỏi Thật - [^\n]* - Giải đáp/); assert.match(b.text, /Báo Bận Kèm Bài - [^\n]* - Sửa bài/); // có clip thì vẫn là Sửa bài
  assert.doesNotMatch(b.text, /Báo Bận -|Hỏi Bảo Lưu/); assert.equal(b.soCho, 2);
});

test("04/12: nhắn chữ về địa chỉ nhận sách rồi gửi ảnh → vẫn là việc Sales; ảnh sau câu hỏi về bài thì vẫn giao GV", () => {
  const k = kho({ pid: PL, cid: "s1", hv: "Gửi Địa Chỉ", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("12:00", "HV", "Thầy ơi em gửi địa chỉ để nhận sách ạ"), tin("12:01", "HV", "", ["photo"]), tin("12:02", "HV", "", ["photo"])] },
    { pid: PL, cid: "s2", hv: "Ảnh Hỏi Bài", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("12:00", "HV", "Em gửi thầy chỗ em khoanh nè"), tin("12:01", "HV", "", ["photo"]), tin("12:02", "HV", "", ["photo"])] });
  const b = ban(k, "14:00", { viec: {} });
  assert.doesNotMatch(b.text, /Gửi Địa Chỉ/); assert.match(b.text, /Ảnh Hỏi Bài/);
});

test("04/12: 'Check xem nhận đc tìn chưa' không phải lỗi video; hỏi Sales đã nhận tiền chưa và 'cho mình đk' là việc Sales (ca A04620)", () => {
  for (const x of ["Check xem nhận đc tìn chưa á", "Khoá cũ thầy check xem giúp em còn học đến bao giờ ạ", "may ngay nay co chut viec ban cho nen khong coi va hoi am lai cho thay"]) assert.equal(L.XU_LY.test(x), false, x);
  for (const x of ["Click vào link này thì ko có access", "Thầy ơi em mở file ko được ạ", "Video ko chạy thầy ơi", "em k xem được video ạ", "Vẫn ko có kết nối nha th ơi"]) assert.equal(L.XU_LY.test(x), true, x);
  const k = kho({ pid: PL, cid: "t1", hv: "Hỏi Nhận Tiền", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("09:00", "Củ Cải Trắng", "thầy gửi mình thông tin chuyển khoản nè"), tin("10:00", "HV", "", ["photo"]), tin("10:00", "HV", "Gui th ạ"),
      tin("12:00", "HV", "Check xem nhận đc tìn chưa á"), tin("12:01", "HV", "Với cả là e nợ bài th chưa xong ý")] },
    hoi("t2", "Xin Đăng Ký", "12:00", "Thầy ơi cho mình đk nhé, mình cần làm gì ạ?"),
    hoi("t3", "Hỏi Nhận Tiền 2", "12:00", "Thầy check giúp em nhận được tiền chưa ạ?"),
    hoi("t4", "Lỗi Thật", "12:00", "Click vào link này thì ko có access thầy ơi"));
  const b = ban(k, "14:00", { viec: {} });
  assert.doesNotMatch(b.text, /Hỏi Nhận Tiền|Xin Đăng Ký/); assert.match(b.text, /Lỗi Thật - [^\n]* - Xử lý vấn đề/); assert.equal(b.soCho, 1);
});

test("04/12: tin học viên nhắn 03:00–08:00 vào ngay lượt 08:00, không đợi đủ phút có GV trực; lượt 08:30 không tự biến mất; trước 08:00 thì chưa thêm", () => {
  const dem = (cid, hv, at, x, a = []) => ({ pid: PL, cid, hv, msgs: [{ at: "2026-12-02T14:00:00", w: "Đức Hiếu", x: SUA, a: [] }, { at, w: "HV", x, a }] });
  const k = kho(dem("d1", "Nộp Đêm", "2026-12-02T21:00:00", "", ["video"]), dem("d2", "Nộp Sát Giờ", "2026-12-03T00:55:00", "", ["video"]), dem("d3", "Hỏi Đêm", "2026-12-02T22:00:00", "Thầy ơi ô 5 em bấm ngón nào vậy thầy?"), dem("d4", "Sales Đêm", "2026-12-02T22:10:00", "Thầy ơi học phí gia hạn bao nhiêu ạ?"));
  const gio8 = Date.parse("2026-12-03T08:00:00+07:00"), lich = { [NGAY]: { gio: CA2, check: {} } }, st = { viec: {} };
  const luot = (moc) => taoBanTin({ ds: L.tinhCanhBao(k, lich, moc + 90e3).filter((c) => !["gv-im", "ca-doi"].includes(c.loai)), kho: k, lich, now: moc + 90e3, nhanLuc: moc, cfg: L.MAC_DINH, z: { theoLuot: true }, st, ghi: true });
  const b = luot(gio8);
  for (const n of ["Nộp Đêm", "Nộp Sát Giờ", "Hỏi Đêm"]) assert.match(b.text, new RegExp(`TỒN - ${n} - `), n);
  assert.doesNotMatch(b.text, /Sales Đêm/); assert.equal(b.soCho, 3);
  const b2 = luot(gio8 + 30 * 60e3); assert.equal(b2.soCho, 3); assert.doesNotMatch(b2.text || "", /chưa xác minh|ghim nhầm/);
  assert.equal(themTinDem([], k, gio8 - 60e3, L.MAC_DINH).length, 0);
});

test("04/12: 'quay trên 50 lần rồi' là kể chuyện tập, không phải bất mãn (ca A05705); 'bảo link lỗi 4 lần rồi' thì vẫn là gấp", () => {
  const k = kho({ pid: PL, cid: "l1", hv: "Tập Nhiều", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("12:00", "HV", "", ["video"]), tin("12:00", "HV", "Tới cái khúc này chắc quay trên 50 lần rồi mà chưa đc cái nào ưng đâu thầy😭")] },
    hoi("l2", "Báo Nhiều", "12:00", "Một tuần mình phải bảo link lỗi 4 lần rồi"));
  const b = ban(k, "14:00", { viec: {} });
  assert.match(b.text, /TỒN - Tập Nhiều - [^\n]* - Sửa bài/); assert.match(b.text, /GẤP - Báo Nhiều/);
});

test("04/12: ca Sales đã pin trong nhóm GV & Sales thì bot không giao; pin cũ trước khi học viên chờ, nhóm khác, hoặc trùng tên thì vẫn giao", () => {
  const N = "Team GV & Sales Online", pin = (g, ten, o = {}) => ({ gio: t(g), ten, noiDung: `${ten} - dạ thầy cô check gấp case này giúp em`, loai: "khac", tim: false, ...o });
  const k = kho(bai("p1", "Hoc Vien MacThu", "12:00"), bai("p2", "Pin Cũ", "12:00"), bai("p3", "Nhóm Khác", "12:00"), bai("p4", "Trùng Tên", "12:00"), bai("p5", "Trùng Tên", "12:10"), bai("p6", "Không Pin", "12:00"));
  const banGiao = { [N]: { tin: [pin("13:30", "Hoc Vien MacThu"), pin("09:00", "Pin Cũ"), pin("13:00", "Trùng Tên")] }, "Nhóm lạ": { tin: [pin("13:00", "Nhóm Khác")] } };
  const b = ban(k, "14:00", { viec: {} }, { banGiao });
  assert.doesNotMatch(b.text, /Hoc Vien MacThu/); assert.equal(b.salesPin, 1); assert.equal(b.soCho, 5);
  assert.equal(ban(k, "14:00", { viec: {} }).soCho, 6); // không có sổ Messenger thì giao như cũ
  const N2 = (tin) => ({ banGiao: { [N]: { tin } } }), k2 = kho(bai("q1", "Thủy Mộc Thử", "12:00"));
  assert.equal(ban(k2, "14:00", { viec: {} }, N2([pin("13:00", "Thuy Moc Thu")])).soCho, 1); // khác dấu là người khác
  assert.equal(ban(k2, "14:00", { viec: {} }, N2([pin("13:00", "Thủy Mộc Thử", { tim: true })])).soCho, 1); // GV đã ❤️ mà học viên vẫn chờ → giao
  const st = { viec: {} }, tre = N2([pin("12:30", "Thủy Mộc Thử")]); // pin quá 60 phút chưa ai làm → báo quản lý một lần
  assert.match(ban(k2, "14:00", st, tre).text, /👤[^]*quá 60 phút chưa ai trả lời:\nThủy Mộc Thử - pin lúc /); assert.doesNotMatch(ban(k2, "14:30", st, tre).text || "", /Thủy Mộc Thử/);
});

test("05/12: AI đọc cả đoạn chat quyết loại việc và gấp; có clip luôn là Sửa bài; hoàn tiền luôn báo quản lý; AI chưa đọc thì dò chữ như cũ", () => {
  const k = kho(hoi("r1", "Đàn Đi Sửa", "12:00", "Thầy ơi đàn em mang đi sửa rồi sao giờ ta"), hoi("r2", "Thiếu Video", "12:00", "Thầy ơi học kỳ này sao không thấy video hướng dẫn tập vậy thầy?"),
    { pid: PL, cid: "r3", hv: "Tập Lâu", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("12:00", "HV", "", ["video"]), tin("12:00", "HV", "Em chờ lâu quá mới dám quay, thầy thông cảm")] },
    hoi("r4", "Hoàn Tiền", "12:00", "Thầy ơi nếu dừng khoá học thì em có được hoàn tiền ko ạ"), hoi("r5", "Chưa Đọc", "12:00", "Thầy ơi ô 5 em bấm ngón nào vậy thầy?"), hoi("r6", "Bực Vì Sách", "12:00", "Thầy ơi sách của em đâu ạ, em hỏi từ tuần trước?"));
  const kq = { r1: { loai: "khong-can", gap: false }, r2: { loai: "xu-ly", gap: false }, r3: { loai: "sales", gap: false }, r4: { loai: "sales", gap: false }, r6: { loai: "sales", gap: true } };
  const b = ban(k, "14:00", { viec: {} }, { aiDoc: (cv) => kq[cv.cid] || null }), gv = cua(b, "Đức Hiếu") + cua(b, "Thành Vinh"), ql = b.bong.find((x) => !x.ai && x.text.startsWith("👤")).text;
  assert.doesNotMatch(gv, /Đàn Đi Sửa|Hoàn Tiền|Bực Vì Sách/); assert.match(gv, /TỒN - Thiếu Video - [^\n]* - Xử lý vấn đề/); assert.match(gv, /TỒN - Tập Lâu - [^\n]* - Sửa bài/); assert.match(gv, /TỒN - Chưa Đọc - [^\n]* - Giải đáp/);
  assert.match(ql, /Hoàn Tiền - [^\n]* - hỏi hoàn tiền/); assert.match(ql, /Bực Vì Sách - [^\n]* - đang khó chịu/); assert.equal(b.aiDoc, 2);
});

test("05/12 rà điểm mù: câu hỏi kết thúc bằng chữ có dấu (gì, đâu, hả) là đang chờ; máy thấy than phiền mà AI không xếp gấp thì báo quản lý một lần, vẫn giao GV như AI xếp", () => {
  for (const x of ["Thay có để sách mới ở Google Drive ko ạ", "bật metronome tốc độ 80 hả thầy", "bài này là gì", "sách ở đâu"]) assert.ok(L.phanTichCho(kho(hoi("z", "Z", "12:00", x)).convs.get("z"), L.MAC_DINH), x);
  assert.equal(L.phanTichCho(kho(hoi("z", "Z", "12:00", "Dạ em cảm ơn thầy ạ")).convs.get("z"), L.MAC_DINH), null);
  const k = kho(hoi("t1", "Chê Khoá", "12:00", "Thật sự là thấy phí tiền và ko học được 1 tí gì, phương pháp dạy ko phù hợp"), hoi("t2", "Hỏi Ngón", "12:00", "Thầy ơi ô 5 em bấm ngón nào vậy thầy?"), hoi("t3", "Chê Cách Dạy", "12:00", "Cách dạy này em thấy không ổn chút nào"));
  const st = { viec: {} }, aiDoc = (cv) => ({ t1: { loai: "khong-can", gap: false }, t2: { loai: "giai-dap", gap: false }, t3: { loai: "khong-can", gap: true } })[cv.cid];
  const b = ban(k, "14:00", st, { aiDoc }), ql = b.bong.find((x) => !x.ai && x.text.startsWith("👤")).text;
  assert.match(ql, /Học viên có thể đang than phiền, nhờ xem:\nChê Khoá - /); assert.doesNotMatch(cua(b, "Đức Hiếu") + cua(b, "Thành Vinh"), /Chê Khoá/); assert.match(ql, /Chê Cách Dạy - /); assert.doesNotMatch(ql, /Việc Sales/);
  assert.doesNotMatch(ban(k, "14:30", st, { aiDoc }).text || "", /Chê Khoá/);
});

test("06/12: chữ dễ bị nghi là gấp thì AI phải đọc xong mới được xếp GẤP; AI chưa đọc thì xếp TỒN; Page nhỏ đang réo cũng chờ AI", () => {
  const k = kho({ pid: PL, cid: "g1", hv: "Lâu Mới Gửi", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("12:00", "HV", "", ["video"]), tin("12:00", "HV", "Lâu quá mới gửi bài cho thầy")] },
    hoi("g2", "Réo Thật", "12:00", "Thầy ơi sao chưa ai trả lời em vậy?"),
    { pid: PN, cid: "n1", hv: "PN Réo", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("12:00", "HV", "Em nhắn lâu quá r mà thầy k trả lời th ạ")] },
    { pid: PN, cid: "n2", hv: "PN Kể", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("12:00", "HV", "Lâu quá mới quay lại học thầy ơi, sao giờ ạ")] });
  const ten = (b) => (cua(b, "Đức Hiếu") + "\n" + cua(b, "Thành Vinh")).split("\n").filter((x) => /^\d+\./.test(x)).map((x) => x.replace(/^\d+\. /, "").split(" - ").slice(0, 2).join(" - ")).sort();
  // Chưa có kết quả AI: không ca nào GẤP, Page nhỏ chưa vào
  assert.deepEqual(ten(ban(k, "14:00", { viec: {} }, { aiDoc: () => null })), ["TỒN - Lâu Mới Gửi", "TỒN - Réo Thật"]);
  // AI đọc xong: chỉ ca réo thật là GẤP, Page nhỏ chỉ ca réo thật
  const kq = { g1: { loai: "sua-bai", gap: false }, g2: { loai: "giai-dap", gap: true }, n1: { loai: "giai-dap", gap: true }, n2: { loai: "khong-can", gap: false } };
  assert.deepEqual(ten(ban(k, "14:00", { viec: {} }, { aiDoc: (cv) => kq[cv.cid] || null })), ["GẤP - PN Réo", "GẤP - Réo Thật", "TỒN - Lâu Mới Gửi"]);
  // Tắt AI (zalo.aiDoc = false): dò chữ như cũ
  assert.match(ban(k, "14:00", { viec: {} }).text, /GẤP - Lâu Mới Gửi/);
});

test("04/12: Giải đáp tồn quá 20 thì mỗi lượt chèn phần vượt lên trước Sửa bài, ca chờ lâu nhất trước, mỗi GV tối đa một ca; chưa quá 20 thì giữ thứ tự của Thầy", () => {
  const cauHoi = (n) => H(1, n).map((i) => hoi("q" + i, "Hỏi " + String(i).padStart(2, "0"), `09:${String(i).padStart(2, "0")}`, "Thầy ơi ô 5 em bấm ngón nào vậy thầy?")), baiTon = H(1, 6).map((i) => bai("b" + i, "Bài " + i, "08:30"));
  const dong = (b, g) => cua(b, g).split("\n").slice(1).map((x) => x.replace(/^\d+\. TỒN - /, "").split(" - ")[0]);
  const b20 = ban(kho(...cauHoi(20), ...baiTon), "14:00", { viec: {} });
  assert.equal(b20.giaiDapCho, 20); assert.equal(b20.giaiDapChen, 0);
  for (const g of ["Đức Hiếu", "Thành Vinh"]) assert.ok(dong(b20, g).every((x) => x.startsWith("Bài ")), g); // đủ 2 bài mỗi GV, chưa chèn
  const st = { viec: {} }, b23 = ban(kho(...cauHoi(23), ...baiTon), "14:00", st);
  assert.equal(b23.giaiDapCho, 23); assert.equal(b23.giaiDapChen, 2); // vượt 3 nhưng chỉ 2 GV trực → chèn 2
  const dau = ["Đức Hiếu", "Thành Vinh"].map((g) => dong(b23, g)[0]).sort();
  assert.deepEqual(dau, ["Hỏi 01", "Hỏi 02"]); // hai câu hỏi chờ lâu nhất, mỗi GV một ca, đứng đầu bong bóng
  for (const g of ["Đức Hiếu", "Thành Vinh"]) assert.ok(dong(b23, g).some((x) => x.startsWith("Bài ")), g); // vẫn có bài sửa trong lượt
  const b23b = ban(kho(...cauHoi(23), ...baiTon), "14:00", { viec: {} }, { z: { theoLuot: true, giaiDapTon: 30 } });
  assert.equal(b23b.giaiDapChen, 0); // ngưỡng đổi được trong cấu hình
});

test("04/12: ảnh trơn không chữ, không ngữ cảnh thì không giao Giải đáp; có clip thì vẫn là Sửa bài", () => {
  const k = kho({ pid: PL, cid: "a1", hv: "Ảnh Trơn", msgs: [tin("12:01", "HV", "", ["photo"])] },
    { pid: PL, cid: "a2", hv: "Hai Ảnh Sau Dạ", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("12:00", "HV", "Vâng thầy nhé"), tin("12:01", "HV", "", ["photo"]), tin("12:02", "HV", "", ["photo"])] },
    { pid: PL, cid: "a3", hv: "Clip Trơn", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("12:01", "HV", "", ["video"])] });
  const b = ban(k, "14:00", { viec: {} });
  assert.doesNotMatch(b.text, /Ảnh Trơn|Hai Ảnh Sau Dạ/); assert.match(b.text, /Clip Trơn - [^\n]* - Sửa bài/); assert.equal(b.soCho, 1);
});

test("ca ghim từ bản cũ được giao lại; lệnh chuyển cho người mới đủ 30 phút; gửi hỏng thì trả ca về hàng chờ", () => {
  const k = kho(bai("b", "Bài Tồn")), st = { viec: {} };
  taoBanTin({ ds: L.tinhCanhBao(k, { [NGAY]: { gio: CA2, check: {} } }, t("15:00")), kho: k, lich: { [NGAY]: { gio: CA2, check: {} } }, now: t("15:00"), cfg: L.MAC_DINH, st, ghi: true }); // bản cuốn chiếu
  assert.ok(viec(st, "Bài Tồn").ai); const b = ban(k, "15:30", st); assert.match(b.text, /Bài Tồn/); assert.ok(viec(st, "Bài Tồn").han);
  const moi = viec(st, "Bài Tồn").ai === "Đức Hiếu" ? "vinh thành" : "hiếu";
  xuLyLenh("chuyển dũng 1", st, L.MAC_DINH, t("15:50"), "Hiếu", ZALO_MAC_DINH); ban(k, "16:00", st); assert.equal(viec(st, "Bài Tồn").ai, "Quốc Dũng"); assert.ok(moi);
  const st2 = { viec: {} }, b2 = ban(k, "16:00", st2), g = b2.bong[0]; hoanTra(st2, g, t("16:00") + 90e3);
  assert.equal(viec(st2, "Bài Tồn").ai, null); assert.match(ban(k, "16:30", st2).text, /Bài Tồn/);
});

test("nhận diện học viên đang chờ: báo lỗi không dấu hỏi, lỗi tự hết, bất mãn, kêu thầy nhiều lần, '????' không phải réo", () => {
  const ph = (...m) => L.phanTichCho(kho({ pid: PL, cid: "p", hv: "HV", msgs: [tin("08:00", "Đức Hiếu", SUA), ...m] }).convs.get("p"), L.MAC_DINH);
  assert.ok(ph(tin("09:00", "HV", "em ko coi video dc ạ"))); assert.ok(ph(tin("09:00", "HV", "Video lại ko xem được rồi thầy ơi")));
  assert.equal(ph(tin("09:00", "HV", "Cảm ơn thầy Minh gửi link dự phòng")), null);
  assert.equal(ph(tin("09:00", "HV", "Sáng e không xem được video ạ"), tin("10:00", "HV", "Mình xem lại được bình thường rồi thầy")), null);
  assert.equal(ph(tin("09:00", "HV", "Thầy ơi em không xem được video"), tin("10:00", "HV", "Mình xem lại được rồi thầy"), tin("11:00", "HV", "", ["video"])).tCho, t("11:00"));
  assert.equal(ph(tin("09:00", "HV", "Như thế này có đúng không thầy????")).reo, false);
  assert.ok(ph(tin("09:00", "HV", "Em muốn hoàn tiền")).batMan); assert.ok(ph(tin("09:00", "HV", "Một tuần mình phải báo link lỗi 4 lần rồi")).batMan);
  assert.ok(ph(tin("09:00", "HV", "Thầy ơi cho em hỏi bài này"), tin("09:30", "HV", "Thầy ơi")).keu);
  assert.ok(!ph(tin("09:00", "HV", "Thầy ơi cho em hỏi bài này"), tin("09:01", "HV", "thầy ơi bài kia nữa ạ")).keu);
});

test("trình bày: tên GV, tên học viên, mã khoá in đậm; GẤP in đậm màu đỏ; vị trí định dạng khớp từng chữ", () => {
  const k = kho(bai("b", "Bài 💕 Tồn"), { pid: PL, cid: "g", hv: "Ca Réo", msgs: [tin("08:00", "Đức Hiếu", SUA), tin("13:00", "HV", "Thầy ơi sao chưa ai trả lời em vậy??")], notes: [{ at: new Date(t("08:00")).toISOString().slice(0, 19), by: "Sales", x: "A05212 (01/09/2026)" }] });
  const g = ban(k, "14:00", { viec: {} }, { gio: { "Đức Hiếu": H(8, 20) } }).bong[0], mau = g.styles.map((s) => [g.text.slice(s.start, s.start + s.len), s.st.join("+")]);
  assert.deepEqual(mau, [["Đức Hiếu", "b"], ["GẤP", "b+c_db342e"], ["Ca Réo", "b"], ["A05212", "b"], ["TỒN", "b+c_f7b503"], ["Bài 💕 Tồn", "b"], ["chưa có mã", "b"]]);
  const dai = { text: "x".repeat(1000) + "\n" + "y".repeat(1000) + "\nĐẬM", styles: [{ start: 2002, len: 3, st: ["b"] }] }, p = catCoMau(dai.text, dai.styles);
  assert.equal(p.length, 2); assert.equal(p[1].text.slice(p[1].styles[0].start, p[1].styles[0].start + 3), "ĐẬM"); assert.equal(p.map((x) => x.text).join("\n"), dai.text);
});
