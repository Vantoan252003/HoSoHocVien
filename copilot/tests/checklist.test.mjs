// 15/12 thầy: checklist của GV trong ca, "hệ thống phải KHÔNG được phân trùng". Khung thầy nêu lại 15/12 trưa. Tên bịa, không gọi Pancake, AI giả, không đọc dữ liệu thật.
import { afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { hopCat } from "./ho-tro/hop-cat.mjs";
import fs from "node:fs";
import * as K from "../server/khung-phan-cong.mjs";

const CO_DH = fs.existsSync(new URL("../lib/dong-hanh.mjs", import.meta.url)); // nguồn huy hiệu Đồng hành của app Hồ sơ

const P = 60e3, T = () => Math.floor((Date.now() + 7 * 3600e3) / 864e5);
const iso = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 19);
const NS = [{ id: "G1", ten: "Giả Một", vai: "gv" }, { id: "G2", ten: "Giả Hai", vai: "gv" }, { id: "Q", ten: "Quản Lý", vai: "ql" }, { id: "S", ten: "Bán Hàng", vai: "sales" }];
const [G1, G2, QL, SA] = NS;

// BÍ THƯ 18/12 (bài học 7): nhiều bài đặt ca ở giờ hiện tại ± vài giờ, mà ngày vận hành đổi lúc 03:00 ⇒ chạy trong
// khung 01:30–03:00 thì hỏng ("16/12 lần 2", "Đóng ca lập tức"). Ghim đồng hồ ở 10:00 giờ VN cho mọi bài; bài nào cần
// thời gian trôi thì dùng W.qua(ms) như cũ. setTimeout vẫn là thật (W.cho).
const GHIM = Date.UTC(2026, 11, 18, 3, 0); // 10:00 +07
beforeEach(() => mock.timers.enable({ apis: ["Date"], now: GHIM }));
afterEach(() => mock.timers.reset());

async function dung({ che = "that", ca = [["G1", 60], ["G2", 60]], ai = false, vao = 30 } = {}) {
  const H = hopCat(["server/checklist.mjs", "server/khung-phan-cong.mjs", "server/checklist-ai.mjs", "server/che-ten.mjs", ...(CO_DH ? ["lib/dong-hanh.mjs"] : [])]), hoi = {}, noi = {}, the = {};
  const W = { H, tin: {}, ca: ca.map(([id, con, them]) => ({ id, ten: NS.find((p) => p.id === id).ten, con, ...them })), goiTin: 0 };
  // n: số thứ tự học viên; ev: [phút trước, ai, loại]
  W.hv = (n, ev, the1 = {}) => { const conv = "111_" + n, ma = "A99" + String(n).padStart(3, "0"); hoi[conv] = { ten: "Học viên " + n, ev: ev.map(([p, ai, k]) => ({ ms: Date.now() - p * P, ai, k })) }; hoi[conv].hv = Math.max(...hoi[conv].ev.filter((e) => e.ai === "hv").map((e) => e.ms)); noi[ma] = { conv, page: "LON" }; the[ma] = { sd: T() - 10, ed: T() + 60, ...the1 }; return conv; };
  const M = await H.nap("server/checklist.mjs");
  W.goc = Date.now(); // giờ vào ca, ra ca cố định như lịch thật
  W.ai = {}; W.goiAI = 0; // W.ai[conv] = câu AI giả trả lời
  // như web thật (16/12): "ds" = người đang trực, "sap" = quãng còn lại trong ngày, bắt đầu sau lúc hỏi
  const lich = () => W.ca.map((g) => ({ id: g.id, ten: g.ten, tu: iso(W.goc - (g.vao ?? vao) * P), den: iso(W.goc + g.con * P), check: !!g.check, quyenCheck: !!g.quyenCheck }));
  const sau = (x) => Date.parse(x.tu + "+07:00") > Date.now();
  W.ke = []; // như web (16/12 14:27): ca kế tiếp của mỗi GV ngoài hôm nay
  W.d = { truc: async () => ({ nguon: "giả", ds: lich().filter((x) => !sau(x)), sap: lich().filter(sau), ke: W.ke }),
    nhanSu: async () => NS, tinMoi: async (c) => (W.goiTin++, W.tin[c] || []), pageLon: (c) => c.startsWith("111_"),
    doanChat: async (c) => [{ ms: Date.now() - 9 * P, vai: "hv", nguoi: "HV", text: "tin của " + c }],
    goiAI: async (viec, lenh) => { W.goiAI++; const c = Object.keys(W.ai).find((k) => new RegExp("tin của " + k + "\\b").test(lenh)); return { text: c ? W.ai[c] : '{"cac":["khong-can"],"gap":false,"lydo":"không rõ"}', usd: 0.01 }; } };
  H.ghi("checklist/che-do.json", { che, gv: ["G1", "G2"], ai });
  W.chay = async () => { H.ghi("nhac-tra-bai/bo-dem.json", { lanCuoi: Math.floor(Date.now() / 1000) - (W.cu || 0), hoi, ...(W.tagHV ? { tagHV: W.tagHV } : {}) }); H.ghi("ho-so-hoc-vien/noi-pancake.json", noi); H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { the }); await M.capNhat(W.d, true); };
  W.xem = (ai = G1, b = {}) => M.xem(b, ai); W.M = M; W.hoi = hoi; W.the = the; W.noi = noi;
  W.so = () => H.doc("checklist/so.json").viec;
  W.suaSo = async (f) => f; // giữ chỗ
  W.lam = async (viec, b, ai) => (await M.xuLy(viec, b, ai, W.d))[1];
  // AI checklist chỉ 3 lượt mỗi 60 giây: W.qua(ms) đẩy đồng hồ tới; dọn hộp cát thì trả đồng hồ thật.
  const that = Date.now; let lech = 0; W.qua = (ms) => { lech += ms; Date.now = () => that() + lech; };
  const don = H.don.bind(H); H.don = () => { Date.now = that; don(); };
  W.cho = (ms = 60) => new Promise((r) => setTimeout(r, ms));
  return W;
}
const ten = (ds) => ds.map((x) => x.ten);

test("không phân trùng: 30 học viên, 2 GV, chạy nhiều vòng, kể cả phần Kế tiếp", async () => {
  const W = await dung(); for (let i = 1; i <= 30; i++) W.hv(i, [[i * 5, "hv", "clip"]]);
  for (let i = 0; i < 5; i++) await W.chay();
  const a = W.xem(G1), b = W.xem(G2), het = [...a.giu, ...a.ke, ...b.giu, ...b.ke].map((x) => x.conv);
  assert.equal(new Set(het).size, het.length);
  assert.deepEqual([a.giu.length, b.giu.length], [5, 5]); // lưu lượng cao: mỗi người tối đa 5 WU / 30 phút
  W.H.don();
});

test("thứ tự thầy 15/12: Đồng hành → học viên mình phụ trách → gấp → check trình độ → tồn theo thời gian chờ (không mốc giờ)", async () => {
  const W = await dung({ ca: [["G1", 60, { check: true }]] });
  W.hv(1, [[60, "hv", "clip"]]); W.hv(2, [[10, "hv", "clip"]], { gvpt: "G1" }); W.hv(3, [[7 * 60, "hv", "clip"]]); W.hv(4, [[90, "hv", "hoi"]]); W.hv(5, [[5, "hv", "hoi"]]);
  W.H.ghi("dong-hanh/duoc-len.json", { tag: 189, ma: ["A99005"] }); // mã khoá trong hội thoại có tag Đồng hành
  await W.chay(); await W.lam("nho", { conv: "111_77", ten: "Khách mới", viec: "check", ghi: "tập 3 tháng" }, SA);
  await W.lam("nho", { conv: "111_78", ten: "Đang bực", viec: "gap", ghi: "chờ lâu" }, SA);
  const x = W.xem(G1);
  assert.deepEqual(ten(x.giu), ["Học viên 5", "Học viên 2", "Đang bực", "Khách mới", "Học viên 3", "Học viên 4", "Học viên 1"]); // 4 chờ lâu hơn 1
  assert.deepEqual(x.giu.map((v) => v.nhom), ["dong-hanh", "cua", "gap", "check", "", "", ""]);
  assert.match(x.giu[2].ghi, /Bán Hàng yêu cầu lúc \d\d:\d\d: chờ lâu/);
  W.H.don();
});

test("hai ca cùng gấp: vừa đóng tiền 14 ngày → chờ lâu hơn → tác vụ nặng hơn", async () => {
  const W = await dung({ ca: [["G1", 60]] });
  W.hv(1, [[50, "hv", "hoi"]], { rd: T() - 40 }); W.hv(2, [[20, "hv", "hoi"]], { rd: T() - 3 }); W.hv(3, [[90, "hv", "hoi"]], { rd: T() - 60 }); W.hv(4, [[90, "hv", "clip"]], { rd: T() - 60 });
  await W.chay(); for (const c of ["111_1", "111_2", "111_3", "111_4"]) await W.lam("nho", { conv: c, viec: "gap", ghi: "cần gấp" }, SA);
  assert.deepEqual(ten(W.xem(G1).giu), ["Học viên 2", "Học viên 4", "Học viên 3", "Học viên 1"]); // 3 và 4 chờ bằng nhau: sửa bài trước
  W.H.don();
});

test("GV phụ trách đang trực: ca của học viên mình chỉ tới mình; chỉ là tâm sự thì lọt xuống như ca thường", async () => {
  const W = await dung({ ca: [["G1", 60], ["G2", 60]], ai: true }); W.ai["111_2"] = '{"cac":["tam-su"],"gap":false,"lydo":"kể chuyện nhà"}';
  W.hv(1, [[30, "hv", "clip"]], { gvpt: "G2" }); W.hv(2, [[30, "hv", "tin"]], { gvpt: "G2" }); for (let i = 3; i <= 9; i++) W.hv(i, [[100 + i, "hv", "clip"]]);
  await W.chay(); await new Promise((r) => setTimeout(r, 50)); await W.chay();
  const a = W.xem(G1), b = W.xem(G2);
  assert.equal(b.giu[0].conv, "111_1"); assert.equal(b.giu[0].nhom, "cua"); assert.ok(!a.giu.some((v) => v.conv === "111_1"));
  const tam = [...a.giu, ...a.ke, ...b.giu, ...b.ke].find((v) => v.conv === "111_2"); assert.ok(tam && tam.nhom !== "cua", JSON.stringify(tam)); assert.equal(tam.loai, "Tâm sự");
  W.H.don();
});

test("check trình độ chỉ tới người trực check; không ai trực thì tới người được bật quyền", async () => {
  const W = await dung({ ca: [["G1", 60], ["G2", 60, { check: true }]] });
  await W.chay(); await W.lam("nho", { conv: "111_9", ten: "Khách", viec: "check" }, SA);
  assert.deepEqual([W.xem(G1).giu.length, W.xem(G2).giu.length], [0, 1]); W.H.don();
  const V = await dung({ ca: [["G1", 60, { quyenCheck: true }], ["G2", 60]] });
  await V.chay(); await V.lam("nho", { conv: "111_9", ten: "Khách", viec: "check" }, SA);
  assert.deepEqual([V.xem(G1).giu.length, V.xem(G2).giu.length], [1, 0]); V.H.don();
});

test("tick: máy thấy GV trả lời thì vào Đã xong, ca kế vào thay; ai trả lời thì tính cho người đó", async () => {
  const W = await dung({ ca: [["G1", 60], ["G2", 60]] }); for (let i = 1; i <= 8; i++) W.hv(i, [[200 - i, "hv", "clip"]]);
  await W.chay(); const c = W.xem(G1).giu[0].conv, ev = W.hoi[c].ev;
  ev.push({ ms: Date.now() - 1 * P, ai: "gv", k: "tin" }); W.tin[c] = [{ ms: Date.now() - 1 * P, gv: true, nguoi: "Một Giả" }];
  await W.chay(); assert.ok(W.xem(G1).giu.some((v) => v.conv === c), "mới nhắn 1 phút: có thể còn gõ tiếp");
  ev.at(-1).ms -= 2 * P; W.tin[c][0].ms -= 2 * P;
  const that = Date.now; Date.now = () => that() + 50e3; try { await W.chay(); } finally { Date.now = that; }
  const x = W.xem(G1);
  assert.deepEqual([x.giu.some((v) => v.conv === c), x.giu.length, x.xong.length, x.ca.wu], [false, 3, 1, 1]);
  W.H.don();
});

test("CSKH nhắc mẫu hoặc người ngoài đội GV trả lời: không cộng cho ai", async () => {
  const W = await dung({ ca: [["G1", 60]] }); const a = W.hv(1, [[50, "hv", "clip"], [20, "cs", "tin"], [10, "gv", "mau"]]), b = W.hv(2, [[40, "hv", "clip"], [10, "gv", "tin"]]);
  W.hoi[b].ev.pop(); await W.chay(); W.hoi[b].ev.push({ ms: Date.now() - 5 * P, ai: "gv", k: "tin" }); W.tin[b] = [{ ms: Date.now() - 5 * P, gv: true, nguoi: "Người Lạ" }];
  await W.chay(); const x = W.xem(G1); assert.deepEqual([x.giu.map((v) => v.conv), x.xong.length], [[a], 0]); W.H.don();
});

test("ca gấp chen vào khi GV đang kín: trả ca chưa mở, không lấy ca đã mở", async () => {
  const W = await dung({ ca: [["G1", 60]] }); for (let i = 1; i <= 5; i++) W.hv(i, [[100 - i, "hv", "clip"]]);
  await W.chay(); assert.equal(W.xem(G1).giu.length, 5); for (const v of W.xem(G1).giu.slice(1)) await W.lam("mo", { conv: v.conv }, G1);
  const dau = W.xem(G1).giu[0].conv; await W.lam("nho", { conv: "111_50", ten: "Gấp", viec: "gap", ghi: "cần gấp" }, SA);
  const x = W.xem(G1); assert.equal(x.giu[0].ten, "Gấp"); assert.ok(!x.giu.some((v) => v.conv === dau)); assert.equal(x.ke[0].conv, dau); W.H.don();
});

test("lối ra: phải ghi lý do; hỏi ý vẫn giữ; chuyển đi thì có người nhận; quản lý trả lại đúng người cũ", async () => {
  const W = await dung({ ca: [["G1", 60], ["G2", 60]] }); const c = W.hv(1, [[50, "hv", "clip"]]); await W.chay();
  const chu = W.xem(G1).giu.length ? G1 : G2, khac = chu === G1 ? G2 : G1;
  assert.match((await W.lam("thoat", { conv: c, kieu: "hoi", ghi: "" }, chu)).loi, /lý do/);
  assert.match((await W.lam("thoat", { conv: c, kieu: "hoi", ghi: "bài khó quá" }, khac)).loi, /đã chuyển cho Giả (Một|Hai) lúc \d\d:\d\d/, "nói rõ ca đã đi đâu");
  await W.lam("thoat", { conv: c, kieu: "hoi", ghi: "bài khó quá" }, chu);
  assert.equal(W.xem(chu).giu[0].hoi, true); assert.equal(W.xem(QL).chuyen[0].kieu, "hoi");
  await W.lam("thoat", { conv: c, kieu: "sales", ghi: "hỏi trả góp" }, chu);
  assert.equal(W.xem(chu).giu.length, 0); assert.deepEqual(W.xem(SA).chuyen.map((x) => x.conv), [c]);
  await W.lam("nhan", { conv: c, kq: "tra", ghi: "em sửa bài giúp" }, SA);
  const t = W.xem(chu).giu[0].traLoi; // câu trả lời nằm riêng, không đè lên ô yêu cầu (Uỷ ban đợt 4 mục 8)
  assert.deepEqual([t.ai, t.kieu, t.ghi, t.hoi], ["Bán Hàng", "tra", "em sửa bài giúp", "hỏi trả góp"]); assert.equal(W.xem(chu).giu[0].ghi, "");
  await W.lam("thoat", { conv: c, kieu: "khong", ghi: "gửi nhầm" }, chu); await W.chay();
  assert.equal(W.so()[c].tt, "khong"); // không quay lại vì cùng một tin cũ
  W.hoi[c].ev.push({ ms: Date.now() + 1000, ai: "hv", k: "hoi" }); await W.chay(); assert.equal(W.so()[c].loai, "giai-dap"); W.H.don();
});

test("hết ca thì trả lại hàng chờ và người đang trực nhận; gần hết ca không giao thêm", async () => {
  const W = await dung({ ca: [["G1", 60]] }); const c = W.hv(1, [[50, "hv", "clip"]]); await W.chay(); assert.equal(W.xem(G1).giu[0].conv, c);
  W.ca = [{ id: "G1", ten: "Giả Một", con: -1 }, { id: "G2", ten: "Giả Hai", con: 60 }]; await W.chay();
  assert.equal(W.xem(G1).ca, null); assert.equal(W.xem(G2).giu[0].conv, c); W.H.don();
  const V = await dung({ ca: [["G1", 4]] }); V.hv(1, [[50, "hv", "clip"]]); await V.chay(); assert.equal(V.xem(G1).giu.length, 0); V.H.don();
});

test("chế độ thử: GV không thấy, Quản lý thấy; tạm dừng hoặc dữ liệu cũ thì không giao thêm", async () => {
  const W = await dung({ che: "thu" }); W.hv(1, [[50, "hv", "clip"]]); await W.chay();
  assert.deepEqual(W.xem(G1), { an: true }); assert.equal(W.xem(QL).thu, true); assert.equal((await W.lam("thoat", { conv: "111_1", kieu: "khong", ghi: "thử" }, G1)).loi, "Chưa có quyền dùng phần này"); W.H.don();
  for (const f of [(V) => V.lam("dung", { dung: true }, QL), (V) => { V.cu = 3600; }]) { const V = await dung(); await V.chay(); await f(V); V.hv(1, [[50, "hv", "clip"]]); await V.chay(); assert.equal(V.xem(G1).giu.length + V.xem(G2).giu.length, 0); V.H.don(); }
});

test("chờ quá 3 ngày: không tự giao, Quản lý thấy danh sách", async () => {
  const W = await dung(); const c = W.hv(1, [[4 * 1440, "hv", "clip"]]); await W.chay();
  assert.equal(W.xem(G1).giu.length + W.xem(G2).giu.length, 0); assert.deepEqual(W.xem(QL).lau.map((x) => x.conv), [c]); assert.equal(W.xem(G1).lau, undefined); W.H.don();
});

test("hết khoá thì không vào danh sách; đang bảo lưu mà tin chữ thường (không clip, không hỏi), AI tắt thì không giao (20/12, xem bài bảo lưu bên dưới)", async () => {
  const W = await dung(); W.hv(1, [[50, "hv", "tin"]], { bl: [[T() - 2, T() + 10]] }); W.hv(2, [[50, "hv", "clip"]], { ed: T() - 1 }); await W.chay();
  assert.deepEqual(Object.keys(W.so()), []); W.H.don();
});

test("19/12 BÍ THƯ (luật thầy 12/12): học viên đang bảo lưu gửi clip ⇒ việc Bảo lưu 'hỏi huỷ hay cắt ngắn', không Sửa bài, AI không xếp lại; khoá khác còn chạy thì học như thường", async () => {
  const W = await dung({ ai: true }); const c = W.hv(1, [[50, "hv", "clip"]], { bl: [[T() - 2, T() + 10]] });
  W.ai[c] = '{"cac":["sua-bai"],"gap":true,"lydo":"gửi clip"}';
  await W.chay(); await W.cho(); await W.chay();
  const v = W.so()[c];
  assert.deepEqual([v.loai, v.cac, v.baoLuu, v.gap], ["bao-luu", ["bao-luu"], true, undefined]);
  assert.equal(W.goiAI, 0, "AI không đọc việc này");
  const r = [...W.xem(G1).giu, ...W.xem(G2).giu].find((x) => x.conv === c);
  assert.equal(r.loai, "Bảo lưu"); assert.equal(r.ghi, W.M.BAO_LUU_GHI.huy); assert.equal(r.baoLuu, "huy"); // bắt đầu bảo lưu 2 ngày trước: chưa đủ 7 ngày
  W.H.don();
  // hai mã khoá: một đang bảo lưu, một đang chạy ⇒ Sửa bài như thường
  const V = await dung(); const c2 = V.hv(2, [[50, "hv", "clip"]], { bl: [[T() - 2, T() + 10]] });
  V.the.A99902 = { sd: T() - 5, ed: T() + 60 }; V.noi.A99902 = { conv: c2, page: "LON" };
  await V.chay(); assert.equal(V.so()[c2].loai, "sua-bai"); assert.ok(!V.so()[c2].baoLuu); V.H.don();
});

// 20/12 BÍ THƯ chuyển lời thầy (4 câu Dũng hỏi 18/12). Câu 3 "đúng": bài gửi trước ngày bảo lưu vẫn sửa theo tầng thường.
test("20/12: clip gửi TRƯỚC ngày bắt đầu bảo lưu ⇒ Sửa bài tầng thường, sang ngày bảo lưu không bị xoá hay đổi thành việc Bảo lưu", async () => {
  const W = await dung({ ca: [["G1", 60]] });
  const c = W.hv(1, [[20 * 60, "hv", "clip"]], { bl: [[T() + 1, T() + 10]] }); // gửi 14:00 hôm qua, bảo lưu từ mai
  await W.chay(); assert.deepEqual([W.so()[c].loai, !!W.so()[c].baoLuu], ["sua-bai", false]);
  W.the.A99001.bl = [[T(), T() + 10]]; // sang ngày bảo lưu (bảo lưu bắt đầu hôm nay)
  await W.chay();
  const v = W.so()[c]; assert.ok(v, "việc còn trong sổ");
  assert.deepEqual([v.loai, v.baoLuu, v.truocBL, v.cac], ["sua-bai", false, true, undefined]);
  const r = W.xem(G1).giu.find((x) => x.conv === c);
  assert.deepEqual([r.loai, r.nhom, r.ghi, r.baoLuu], ["Sửa bài", "", W.M.BAO_LUU_GHI.truoc, null]);
  W.H.don();
  // chưa có việc nào, học viên gửi bài hôm qua mà hôm nay đã bảo lưu: vẫn Sửa bài thường
  const V = await dung({ ca: [["G1", 60]] }); const c2 = V.hv(2, [[20 * 60, "hv", "clip"]], { bl: [[T(), T() + 10]] });
  await V.chay(); assert.deepEqual([V.so()[c2].loai, V.so()[c2].truocBL, V.xem(G1).giu[0]?.nhom], ["sua-bai", true, ""]); V.H.don();
});

// Câu 2 + BÍ THƯ 20/12 (luật thầy 12/12): thẻ gợi đúng một hướng theo số ngày từ ngày bắt đầu bảo lưu tới ngày gửi clip.
test("20/12: đang bảo lưu gửi clip ⇒ chưa đủ 7 ngày gợi huỷ, đủ 7 ngày gợi cắt ngắn; có nút Mở Bảo lưu (baoLuu)", async () => {
  const W = await dung({ ca: [["G1", 60]] });
  const a = W.hv(1, [[50, "hv", "clip"]], { bl: [[T() - 6, T() + 10]] }), b = W.hv(2, [[40, "hv", "clip"]], { bl: [[T() - 7, T() + 10]] });
  await W.chay();
  const g = W.xem(G1).giu, ra = (c) => g.find((x) => x.conv === c);
  assert.deepEqual([ra(a).baoLuu, ra(a).ghi], ["huy", "Bảo lưu chưa đủ 7 ngày: hỏi khách có muốn huỷ bảo lưu không"]);
  assert.deepEqual([ra(b).baoLuu, ra(b).ghi], ["cat", "Bảo lưu đủ 7 ngày: đề nghị cắt ngắn, kết thúc hôm nay"]);
  assert.ok(ra(a).ghi.length <= 60 && ra(b).ghi.length <= 60, "câu ngắn, không thêm chữ dài vào khung");
  W.H.don();
});

test("20/12: đang bảo lưu mà nhắn câu hỏi ⇒ vẫn giao, tầng bét sau mọi việc thường; Sales ghim gấp thì giữ tầng ghim", async () => {
  const W = await dung({ ca: [["G1", 60]] });
  const q = W.hv(1, [[300, "hv", "hoi"]], { bl: [[T() - 2, T() + 10]] }); // chờ lâu nhất mà vẫn đứng sau
  W.hv(2, [[30, "hv", "hoi"]]); W.hv(3, [[20, "hv", "clip"]]);
  await W.chay();
  let x = W.xem(G1).giu;
  assert.deepEqual(x.map((v) => v.conv).at(-1), q);
  const r = x.find((v) => v.conv === q);
  assert.deepEqual([r.loai, r.nhom, r.ghi, r.baoLuu], ["Giải đáp", "bao-luu", "Đang bảo lưu", null]);
  await W.lam("nho", { conv: q, viec: "gap", ghi: "khách hỏi gấp" }, SA);
  x = W.xem(G1).giu; assert.deepEqual([x[0].conv, x[0].nhom], [q, "gap"]);
  W.H.don();
});

test("20/12: đang bảo lưu, tin chữ thường có AI ⇒ AI đọc xếp loại; AI thấy gấp vẫn đứng bét", async () => {
  const W = await dung({ ca: [["G1", 60]], ai: true }); const c = W.hv(1, [[50, "hv", "tin"]], { bl: [[T() - 2, T() + 10]] });
  W.ai[c] = '{"cac":["xu-ly"],"gap":true,"lydo":"không xem được video"}';
  W.hv(2, [[10, "hv", "clip"]]);
  await W.chay(); await W.cho(); await W.chay();
  assert.ok(W.goiAI > 0, "AI có đọc");
  const v = W.so()[c]; assert.deepEqual([v.loai, v.gap, v.baoLuu], ["xu-ly", true, true]);
  const x = W.xem(G1).giu; assert.deepEqual([x.at(-1).conv, x.at(-1).nhom], [c, "bao-luu"]);
  W.H.don();
});

test("20/12: hết bảo lưu mà việc Bảo lưu còn treo ⇒ về Sửa bài tầng thường, bỏ cờ bảo lưu", async () => {
  const W = await dung({ ca: [["G1", 60]] }); const c = W.hv(1, [[50, "hv", "clip"]], { bl: [[T() - 8, T() + 3]] });
  await W.chay(); assert.equal(W.so()[c].loai, "bao-luu");
  W.the.A99001.bl = [[T() - 8, T()]]; // cắt ngắn: hôm nay học lại
  await W.chay();
  const v = W.so()[c]; assert.deepEqual([v.loai, v.cac, v.baoLuu], ["sua-bai", undefined, false]);
  assert.deepEqual([W.xem(G1).giu[0].nhom, W.xem(G1).giu[0].ghi], ["", ""]);
  W.H.don();
});

// Câu 1: "khi đã xử lý xong, đúng quy trình. Đợi thầy chút là sai quy trình rồi". BÍ THƯ 20/12: chạy chỉ đếm 2 ngày trước.
test("20/12: mẫu 'nhắn chờ' — câu chờ ngắn thì bắt, câu có ý, câu dài, chữ trống thì không", async () => {
  {
    const V = await dung(); const f = V.M.laNhanCho;
    for (const t of ["Đợi thầy chút nhé", "dạ em đợi chút nha", "Chờ cô xíu nhé em", "Để thầy xem nhé", "Cho thầy nghe đã nha", "Tối thầy sửa cho em nhé", "Mai thầy gửi nhận xét nha", "Thầy xem sau nhé em", "Thầy nhận bài rồi nha", "Đã nhận video ạ", "Ok em đợi thầy 1 xíu"])
      assert.equal(f(t), true, t);
    for (const t of ["", "Ô nhịp 3 em đợi chút rồi mới vào tay trái", "Em quay lại clip rồi gửi cho thầy xem nhé", "Bài này em đàn tốt rồi, tay trái giữ đều hơn nhé", "Em tập chậm lại BPM 60",
      "Đợi thầy chút nhé, " + "tay phải ngón 3 đang đè quá mạnh nên tiếng bị gắt, em thả lỏng cổ tay và tập chậm lại ở BPM 60 rồi gửi lại"])
      assert.equal(f(t), false, t);
    V.H.don();
  }
});

const nhanCho = async (W, c, text, phut = 3, them = {}) => {
  W.hoi[c].ev.push({ ms: Date.now() - phut * P, ai: "gv", k: "tin" });
  (W.tin[c] ??= []).push({ ms: Date.now() - phut * P, gv: true, nguoi: "Một Giả", text, ...them });
  await W.chay();
};

test("20/12 chỉ đếm: GV chỉ nhắn chờ vẫn tick như cũ nhưng sổ ghi một dòng (không chữ tin); Quản lý thấy sau 30 phút; trả lời thật sau đó thì dòng sang 'đã xử lý sau'", async () => {
  const W = await dung({ ca: [["G1", 60]] }); const c = W.hv(1, [[50, "hv", "clip"]]);
  await W.chay(); assert.equal(W.xem(G1).giu[0].conv, c);
  await nhanCho(W, c, "Đợi thầy chút nhé");
  assert.equal(W.so()[c].tt, "xong", "chế độ chỉ đếm: vẫn tick");
  const so = W.H.doc("checklist/so.json");
  assert.equal(so.hen.length, 1); assert.deepEqual([so.hen[0].conv, so.hen[0].id, so.hen[0].sau], [c, "G1", null]);
  assert.doesNotMatch(JSON.stringify(so), /Đợi thầy/, "không lưu chữ tin");
  assert.deepEqual(W.xem(QL).hen, { chan: false, ds: [] }, "dưới 30 phút chưa hiện");
  let h = xemSau(W, 31, QL).hen; assert.equal(h.ds.length, 1); assert.deepEqual([h.ds[0].gv, h.ds[0].sau, h.ds[0].ten], ["Giả Một", null, "Học viên 1"]);
  assert.equal(W.xem(G1).hen, undefined, "GV không thấy danh sách này");
  // trả lời thật lúc sau: máy đọc lại thưa (2 phút/lần) và đóng dòng
  W.tin[c].push({ ms: Date.now() - 1 * P, gv: true, nguoi: "Một Giả", text: "Bài em ổn, tay trái giữ nhịp đều hơn ở ô 5 nhé" });
  await W.chay();
  h = W.xem(QL).hen; assert.equal(h.ds.length, 1); assert.deepEqual([h.ds[0].sau.ten, typeof h.ds[0].sau.luc], ["Giả Một", "number"]);
  W.H.don();
});

test("20/12: tin chờ kèm clip/ảnh hay ghi chú không tính nhắn chờ; câu có ý không ghi sổ", async () => {
  const W = await dung({ ca: [["G1", 60]] }); const a = W.hv(1, [[50, "hv", "clip"]]), b = W.hv(2, [[40, "hv", "clip"]]);
  await W.chay();
  await nhanCho(W, a, "Đợi thầy chút nhé", 3, { kem: true });
  await nhanCho(W, b, "Bài em ổn rồi, giữ nhịp đều hơn nhé");
  assert.deepEqual(W.H.doc("checklist/so.json").hen, []);
  assert.deepEqual([W.so()[a].tt, W.so()[b].tt], ["xong", "xong"]);
  W.H.don();
});

test("20/12 khi bật chặn (che-do chanHen): nhắn chờ không tick, việc vẫn treo ở GV, dòng GV ghi 'chưa tính xong'; trả lời thật thì tick và đóng dòng", async () => {
  const W = await dung({ ca: [["G1", 60]] }); W.H.ghi("checklist/che-do.json", { che: "that", gv: ["G1", "G2"], ai: false, chanHen: true });
  const c = W.hv(1, [[50, "hv", "clip"]]); await W.chay();
  await nhanCho(W, c, "Để thầy xem nha");
  const v = W.so()[c]; assert.equal(v.tt, "giu"); assert.equal(typeof v.hen.luc, "number");
  const r = W.xem(G1).giu.find((x) => x.conv === c); assert.equal(typeof r.hen, "number"); assert.equal(W.xem(G1).xong.length, 0);
  assert.equal(xemSau(W, 31, QL).hen.chan, true);
  const that = Date.now; Date.now = () => that() + 50e3;
  try { await nhanCho(W, c, "Bài em ổn, tay trái giữ nhịp đều hơn nhé", 2.5); } finally { Date.now = that; }
  assert.equal(W.so()[c].tt, "xong"); assert.equal(W.so()[c].hen, undefined);
  assert.ok(W.H.doc("checklist/so.json").hen[0].sau, "dòng nhắn chờ đã đóng");
  W.H.don();
});

const tre = async (W, phut) => { const that = Date.now; Date.now = () => that() + phut * P; try { await W.chay(); return W; } finally { Date.now = that; } };
const xemSau = (W, phut, ai) => { const that = Date.now; Date.now = () => that() + phut * P; try { return W.xem(ai); } finally { Date.now = that; } };

test("quá hạn: chuyển thẳng người khác ngay (không giữ thêm lượt), GV cũ thấy rõ đã chuyển cho ai", async () => {
  const W = await dung({ ca: [["G1", 120], ["G2", 120]] }); const c = W.hv(1, [[50, "hv", "clip"]]); await W.chay();
  const chu = W.xem(G1).giu.length ? G1 : G2, khac = chu === G1 ? G2 : G1;
  await tre(W, 31);
  const cu = xemSau(W, 31, chu), moi = xemSau(W, 31, khac);
  assert.equal(cu.giu.length, 0); assert.equal(moi.giu[0].conv, c);
  assert.deepEqual(cu.chuyenDi.map((x) => [x.conv, x.den]), [[c, khac.ten]]);
  assert.equal(moi.chuyenDi.length, 0); W.H.don();
});

test("co giãn: lưu lượng thấp thì chia đều ít một, lưu lượng cao mới lên trần 5 WU", async () => {
  const W = await dung({ ca: [["G1", 120], ["G2", 120]] }); W.hv(1, [[50, "hv", "clip"]]); W.hv(2, [[40, "hv", "clip"]]); await W.chay();
  assert.deepEqual([W.xem(G1).giu.length, W.xem(G2).giu.length, W.xem(G1).ca.muc], [1, 1, 1]); W.H.don();
  const V = await dung({ ca: [["G1", 120], ["G2", 120]] }); for (let i = 1; i <= 7; i++) V.hv(i, [[50 + i, "hv", "clip"]]); await V.chay();
  assert.deepEqual([V.xem(G1).giu.length, V.xem(G2).giu.length, V.xem(G1).ca.muc], [4, 3, 4]); V.H.don(); // 7 WU / 2 người ⇒ 4
});

test("vào ca trễ như bot: trả lời đầu tiên quá 15 phút và đầu ca có bài ⇒ kéo dài cuối ca đúng số phút trễ", async () => {
  const W = await dung({ ca: [["G1", 60]], vao: 25 }); const c = W.hv(1, [[50, "hv", "clip"]]); W.hv(2, [[45, "hv", "clip"]]); await W.chay();
  const den = W.xem(G1).ca.den; assert.equal(W.xem(G1).giu.length, 2); // lượt đầu có 2 ca, mới xong 1
  W.hoi[c].ev.push({ ms: Date.now() - 3 * P, ai: "gv", k: "tin" }); W.tin[c] = [{ ms: Date.now() - 3 * P, gv: true, nguoi: "Một Giả" }];
  await tre(W, 1); const x = xemSau(W, 1, G1);
  assert.equal(x.ca.tre, 22); assert.equal(x.ca.den, den + 22 * P); W.H.don();
  // Cùng trễ nhưng xong đúng hạn mọi ca lượt đầu ⇒ không tính
  const V = await dung({ ca: [["G1", 60]], vao: 25 }); const d = V.hv(1, [[50, "hv", "clip"]]); await V.chay();
  const so = V.so(); const han = so[d].giu.han; assert.ok(han > Date.now());
  V.hoi[d].ev.push({ ms: Date.now() - 3 * P, ai: "gv", k: "tin" }); V.tin[d] = [{ ms: Date.now() - 3 * P, gv: true, nguoi: "Một Giả" }];
  await tre(V, 1); assert.equal(xemSau(V, 1, G1).ca.tre, 0); V.H.don();
});

test("AI: tin chữ chờ AI đọc mới vào hàng; không cần trả lời thì không giao; AI báo gấp thì lên gấp; râu ria rồi bảo lưu đứng bét", async () => {
  const W = await dung({ ca: [["G1", 120]], ai: true });
  W.ai["111_1"] = '{"cac":["khong-can"],"gap":false,"lydo":"chỉ cảm ơn"}';
  W.ai["111_2"] = '{"cac":["giai-dap","tam-su"],"gap":true,"lydo":"giục trả lời"}';
  W.ai["111_3"] = '{"cac":["bao-luu"],"gap":false,"lydo":"xin bảo lưu"}';
  W.ai["111_4"] = '{"cac":["rau-ria"],"gap":false,"lydo":"chúc mừng"}';
  W.ai["111_5"] = '{"cac":["giai-dap"],"gap":false,"lydo":"hỏi bài"}';
  for (let i = 1; i <= 5; i++) W.hv(i, [[60 - i, "hv", "tin"]]);
  W.hv(6, [[30, "hv", "clip"]]);
  await W.chay(); assert.deepEqual(W.xem(G1).giu.map((v) => v.conv), ["111_6"], "clip vào hàng ngay, tin chữ chờ AI");
  await W.cho(); assert.equal(W.goiAI, 3, "mỗi phút tối đa 3 lượt");
  W.qua(61e3); await W.chay(); await W.cho(); W.qua(61e3); await W.chay(); await W.cho();
  const so = W.so(), x = W.xem(G1);
  assert.equal(so["111_1"].tt, "khong"); assert.match(so["111_1"].khong.ghi, /chỉ cảm ơn/);
  assert.deepEqual(x.giu.map((v) => v.conv), ["111_2", "111_5", "111_6", "111_4", "111_3"]); // 5 chờ lâu hơn 6
  assert.deepEqual([x.giu[0].nhom, x.giu[0].loai, x.giu[0].lydo], ["gap", "Giải đáp + Tâm sự", "giục trả lời"]);
  assert.deepEqual(x.giu.slice(-2).map((v) => v.nhom), ["rau-ria", "bao-luu"]);
  const lan = W.goiAI; W.qua(61e3); await W.chay(); await W.cho(); assert.equal(W.goiAI, lan, "không có tin mới thì không đọc lại");
  W.H.don();
});

test("AI tắt hoặc hết tiền trong ngày: xếp như cũ, clip = Sửa bài, có dấu hỏi = Giải đáp, tin chữ thường không giao", async () => {
  const W = await dung({ ca: [["G1", 120]] }); W.hv(1, [[50, "hv", "tin"]]); W.hv(2, [[40, "hv", "hoi"]]); await W.chay();
  assert.deepEqual(W.xem(G1).giu.map((v) => [v.conv, v.loai]), [["111_2", "Giải đáp"]]); assert.equal(W.goiAI, 0); W.H.don();
  const V = await dung({ ca: [["G1", 120]], ai: true }); V.H.ghi("checklist/so.json", { viec: {}, ai: { ngay: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), usd: 9, luot: 900 } });
  V.hv(1, [[50, "hv", "tin"]]); V.hv(2, [[40, "hv", "hoi"]]); await V.chay(); await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(V.xem(G1).giu.map((v) => v.conv), ["111_2"]); assert.equal(V.goiAI, 0); V.H.don();
});

test("Request Check trình độ: bấm một lần là vào hàng sau ca gấp; bấm lại không tạo thêm", async () => {
  const W = await dung({ ca: [["G1", 120, { check: true }]] }); await W.chay();
  const a = await W.lam("nho", { conv: "111_40", ten: "Khách check", viec: "check" }, SA), b = await W.lam("nho", { conv: "111_40", ten: "Khách check", viec: "check" }, SA);
  assert.deepEqual([a.ok, b.daNho], [true, true]); assert.equal(Object.keys(W.so()).length, 1);
  assert.deepEqual(W.xem(SA, { conv: "111_40" }).moi.nhoCheck, true); W.H.don();
});

test("khách có huy hiệu ★ Đồng Hành của app Hồ sơ (bất kỳ mã khoá nào của người đó) đứng đầu", { skip: CO_DH ? false : "cây này chưa có lib/dong-hanh.mjs" }, async () => {
  const W = await dung({ ca: [["G1", 120]] }); W.H.ghi("ho-so-hoc-vien/huy-hieu-dh.json", { ds: ["A99003"] });
  W.hv(1, [[300, "hv", "clip"]]); W.hv(2, [[90, "hv", "clip"]]); W.hv(3, [[5, "hv", "hoi"]]); await W.chay();
  const x = W.xem(G1); assert.deepEqual([x.giu[0].conv, x.giu[0].nhom], ["111_3", "dong-hanh"]); W.H.don();
});

test("thầy chốt 15/12: tag Đồng hành chưa nối hồ sơ vẫn là Đồng hành; chờ chênh dưới 5 phút thì xét tác vụ", async () => {
  const W = await dung({ ca: [["G1", 120]] });
  W.hv(1, [[40, "hv", "hoi"]]); W.hv(2, [[37, "hv", "clip"]]); W.hv(3, [[20, "hv", "clip"]]);
  W.hoi["111_9"] = { ten: "Khách tag", ev: [{ ms: Date.now() - 5 * P, ai: "hv", k: "hoi" }] };
  W.H.ghi("dong-hanh/tag-chua-noi-ho-so.json", { conv: ["111_9"] });
  await W.chay();
  const x = W.xem(G1);
  assert.deepEqual(x.giu.map((v) => [v.conv, v.nhom]), [["111_9", "dong-hanh"], ["111_2", ""], ["111_1", ""], ["111_3", ""]]); // 1 chờ hơn 2 có 3 phút: Sửa bài trước
  W.H.don();
});

test("thầy chốt 15/12: WU theo chính sách lương; khẩu phần tính theo số đang giữ cùng lúc, xong ca là nhận ca mới", async () => {
  const K = await import("../server/khung-phan-cong.mjs");
  assert.deepEqual([["tam-su"], ["rau-ria"], ["giai-dap", "xu-ly"], ["bao-luu", "tam-su"], ["sua-bai", "tam-su"], ["sua-bai", "xu-ly"]].map((c) => K.wu({ cac: c })), [0.5, 0.1, 0.3, 0.3, 1.5, 1.3]);
  assert.deepEqual([K.mucGiao(3, 2), K.mucGiao(30, 2), K.mucGiao(0, 3)], [2, 5, 1]);
  const W = await dung({ ca: [["G1", 120]] }); for (let i = 1; i <= 8; i++) W.hv(i, [[100 - i, "hv", "clip"]]);
  await W.chay(); const a = W.xem(G1).giu.map((v) => v.conv); assert.equal(a.length, 5);
  W.hoi[a[0]].ev.push({ ms: Date.now() - 3 * P, ai: "gv", k: "tin" }); W.tin[a[0]] = [{ ms: Date.now() - 3 * P, gv: true, nguoi: "Một Giả" }];
  await W.chay(); const b = W.xem(G1); assert.equal(b.giu.length, 5); assert.ok(!b.giu.some((v) => v.conv === a[0]));
  W.H.don();
});

test("AI: qua ngày thì log số lượt đọc và tiền đã chi hôm trước", async () => {
  const W = await dung({ ca: [["G1", 120]], ai: true }), log = []; W.d.log = (s) => log.push(s);
  W.H.ghi("checklist/so.json", { viec: {}, ai: { ngay: "2026-12-14", usd: 3.21, luot: 456 } });
  W.ai["111_1"] = '{"cac":["giai-dap"],"gap":false,"lydo":"hỏi"}'; W.hv(1, [[30, "hv", "tin"]]);
  await W.chay(); await new Promise((r) => setTimeout(r, 50));
  assert.ok(log.some((s) => /2026-12-14: 456 lượt đọc, \$3\.21/.test(s)), log.join(" | ")); W.H.don();
});

test("15/12 thầy: Request Check ở Page nhỏ và Zalo vào chung một sổ; ghi page, có đường mở; GV trả lời ở đó thì máy tự tick", async () => {
  const W = await dung({ ca: [["G1", 120, { check: true }]] });
  Object.assign(W.d, { trang: (c) => (c.startsWith("111_") ? "LON" : c.startsWith("222_") ? "NHO" : /^pzl_u_/.test(c) ? "ZALO" : null),
    duongMo: (c) => "https://pancake.vn/x?c_id=" + c, maCacTrang: () => ({ NHO: "222", ZALO: "pzl_9" }) });
  await W.chay();
  assert.ok((await W.lam("nho", { conv: "222_5", ten: "Khách nhỏ", viec: "check" }, SA)).ok);
  assert.ok((await W.lam("nho", { conv: "pzl_u_9_1", ten: "Khách Zalo", viec: "check" }, SA)).ok);
  assert.match((await W.lam("nho", { conv: "pzl_g_9_1", viec: "check" }, SA)).loi, /hội thoại riêng/);
  await W.chay();
  const x = W.xem(G1);
  assert.deepEqual(x.giu.map((v) => [v.conv, v.trang]).sort(), [["222_5", "NHO"], ["pzl_u_9_1", "ZALO"]]);
  assert.equal(x.giu[0].link, "https://pancake.vn/x?c_id=" + x.giu[0].conv); assert.deepEqual(x.trangId, { NHO: "222", ZALO: "pzl_9" });
  const that = Date.now; W.tin["222_5"] = [{ ms: that() + 2 * P, gv: true, nguoi: "Một Giả" }]; // GV trả lời ở Page nhỏ sau lời nhờ
  Date.now = () => that() + 10 * P;
  try { await W.chay(); } finally { Date.now = that; }
  const y = W.xem(G1);
  assert.deepEqual(y.giu.map((v) => v.conv), ["pzl_u_9_1"]); assert.deepEqual(y.xong.map((v) => [v.conv, v.trang]), [["222_5", "NHO"]]);
  W.H.don();
});

test("AI bật: ca có dấu hỏi vào hàng ngay theo cách cũ, AI đọc xong thì xếp lại; tin chữ thường chờ AI", async () => {
  const W = await dung({ ca: [["G1", 120]], ai: true }); let mo = false;
  const goc = W.d.goiAI; W.d.goiAI = async (...a) => { while (!mo) await W.cho(5); return goc(...a); }; // AI chậm: giữ lại tới khi mở
  W.ai["111_1"] = '{"cac":["xu-ly"],"gap":true,"lydo":"giục"}'; W.ai["111_2"] = '{"cac":["giai-dap"],"gap":false,"lydo":"hỏi"}';
  W.hv(1, [[40, "hv", "hoi"]]); W.hv(2, [[50, "hv", "tin"]]); W.hv(3, [[30, "hv", "clip"]]);
  await W.chay();
  assert.deepEqual(W.xem(G1).giu.map((v) => [v.conv, v.loai]).sort(), [["111_1", "Giải đáp"], ["111_3", "Sửa bài"]], "chưa đọc xong vẫn giao clip và câu hỏi");
  assert.equal(W.so()["111_2"].tt, "doc");
  mo = true; await W.cho(100);
  const x = W.xem(G1);
  assert.deepEqual([x.giu[0].conv, x.giu[0].nhom, x.giu[0].loai], ["111_1", "gap", "Xử lý vấn đề"]);
  assert.ok(x.giu.some((v) => v.conv === "111_2"));
  W.H.don();
});

test("AI đọc từng ca, tối đa 3 lượt mỗi phút: Đồng hành trước, rồi tin mới nhất trước", async () => {
  const W = await dung({ ca: [["G1", 120]], ai: true }), thuTu = []; let cungLuc = 0, nhieuNhat = 0;
  const goc = W.d.goiAI; W.d.goiAI = async (viec, lenh, o) => { cungLuc++; nhieuNhat = Math.max(nhieuNhat, cungLuc); thuTu.push(lenh.match(/tin của (111_\d+)/)?.[1]); await W.cho(5); cungLuc--; return goc(viec, lenh, o); };
  for (let i = 1; i <= 8; i++) { W.ai["111_" + i] = '{"cac":["giai-dap"],"gap":false,"lydo":"hỏi"}'; W.hv(i, [[100 - i, "hv", "tin"]]); }
  W.H.ghi("dong-hanh/duoc-len.json", { tag: 189, ma: ["A99003"] });
  await W.chay(); await W.cho(100);
  assert.deepEqual(thuTu, ["111_3", "111_8", "111_7"]); assert.equal(nhieuNhat, 1, "không đọc song song");
  await W.chay(); await W.cho(100); assert.equal(thuTu.length, 3, "chưa qua 60 giây thì không đọc thêm");
  W.qua(61e3); await W.chay(); await W.cho(100); assert.deepEqual(thuTu.slice(3), ["111_6", "111_5", "111_4"]);
  W.H.don();
});

test("bên trung gian AI trả 429: dừng hẳn AI checklist tới giờ họ báo, ca xếp theo cách cũ; hết giờ thì đọc lại", async () => {
  const W = await dung({ ca: [["G1", 120]], ai: true }), log = []; W.d.log = (x) => log.push(x);
  const ngay = new Date(Date.now() + 7 * 3600e3 + 864e5), toi = `${String(ngay.getUTCDate()).padStart(2, "0")}/${String(ngay.getUTCMonth() + 1).padStart(2, "0")}/${ngay.getUTCFullYear()}`;
  const goc = W.d.goiAI; let bi = 0;
  W.d.goiAI = async () => { bi++; throw Object.assign(new Error(`429 Vượt rate limit (10 req/phút). Key bị giới hạn 10 req/phút đến 14:40:16 ${toi}. Thử lại sau 3s.`), { status: 429 }); };
  W.ai["111_1"] = '{"cac":["giai-dap"],"gap":false,"lydo":"hỏi"}'; W.hv(1, [[50, "hv", "tin"]]); W.hv(2, [[40, "hv", "hoi"]]);
  await W.chay(); await W.cho(100);
  assert.equal(bi, 1, "gặp 429 là dừng, không thử lại"); assert.ok(log.some((x) => /429.*dừng AI checklist tới .* 07:40|429.*dừng AI checklist tới/.test(x)), log.join(" | "));
  assert.deepEqual(W.xem(G1).giu.map((v) => [v.conv, v.loai]), [["111_2", "Giải đáp"]]); assert.equal(W.so()["111_1"], undefined, "tin chữ thường: cách cũ không giao");
  W.qua(30 * 60e3); await W.chay(); await W.cho(100); assert.equal(bi, 1, "chưa tới giờ: không gọi");
  W.d.goiAI = goc; W.qua(2 * 864e5); W.hv(1, [[50, "hv", "tin"]]); await W.chay(); await W.cho(100);
  assert.equal(W.so()["111_1"]?.tt, "cho", "hết giờ chặn: AI đọc lại"); W.H.don();
});

test("429 không ghi giờ: chờ ít nhất 15 phút; lỗi khác không tính là bị chặn", async () => {
  const A = await import("../server/checklist-ai.mjs"), now = Date.UTC(2026, 11, 15, 7, 40);
  assert.equal(A.chanToi(new Error("429 Vượt rate limit (10 req/phút). Key bị giới hạn 10 req/phút đến 14:40:16 16/12/2026. Thử lại sau 3s."), now), Date.UTC(2026, 11, 16, 7, 40, 16));
  assert.equal(A.chanToi(Object.assign(new Error("Rate limit exceeded"), { status: 429 }), now), now + 15 * 60e3);
  assert.equal(A.chanToi(new Error("AI bên bán phản hồi quá chậm"), now), null);
  assert.deepEqual([A.conLuot([now - 70e3, now - 30e3, now - 10e3], now), A.conLuot([], now)], [1, 3]);
});

test("15/12 thầy: ai nhờ, lúc nào; giao cho ai, hạn; chưa giao thì nói vì sao", async () => {
  const W = await dung({ ca: [["G1", 120]] }); await W.chay();
  await W.lam("nho", { conv: "111_40", ten: "Khách check", viec: "check" }, SA);
  let m = W.xem(SA, { conv: "111_40" }).moi;
  assert.deepEqual([m.nho.ai, m.nho.viec, m.tt, m.ly, m.coRut], ["Bán Hàng", "check", "cho", "Trong ca chưa có GV thẩm quyền check trình độ", true]);
  assert.equal(W.xem({ id: "S2", ten: "Sales Khác", vai: "sales" }, { conv: "111_40" }).moi.coRut, false, "người khác không rút được");
  await W.lam("nho", { conv: "111_41", ten: "Khách gấp", viec: "gap", ghi: "cần gấp" }, SA);
  m = W.xem(SA, { conv: "111_41" }).moi;
  assert.deepEqual([m.tt, m.ten, typeof m.han, m.nho.viec], ["giu", "Giả Một", "number", "gap"]);
  assert.match(W.xem(G1).giu.find((v) => v.conv === "111_41").ghi, /^Bán Hàng yêu cầu lúc \d\d:\d\d: cần gấp$/);
  W.H.don();
});

test("15/12 thầy: rút lời nhờ (hoàn tác): ca do lời nhờ tạo ra thì khỏi danh sách GV, GV thấy ai rút; ca có sẵn từ tin học viên thì còn nguyên", async () => {
  const W = await dung({ ca: [["G1", 120]] }); W.hv(1, [[30, "hv", "clip"]]); await W.chay();
  await W.lam("nho", { conv: "111_41", ten: "Khách gấp", viec: "gap", ghi: "cần gấp" }, SA);
  await W.lam("nho", { conv: "111_1", viec: "gap", ghi: "khách bực" }, SA);
  assert.deepEqual(W.xem(G1).giu.map((v) => [v.conv, v.nhom]).sort(), [["111_1", "gap"], ["111_41", "gap"]]);
  assert.match((await W.lam("rut", { conv: "111_41" }, { id: "S2", ten: "Sales Khác", vai: "sales" })).loi, /Chỉ người yêu cầu/);
  const a = await W.lam("rut", { conv: "111_41" }, SA); assert.deepEqual([a.ok, a.gvGiu], [true, "Giả Một"]);
  await W.lam("rut", { conv: "111_1" }, QL);
  const x = W.xem(G1);
  assert.deepEqual(x.giu.map((v) => [v.conv, v.nhom, v.ghi]), [["111_1", "", ""]], "ca từ tin học viên còn, chỉ bỏ phần nhờ");
  assert.deepEqual(x.rut.map((r) => [r.conv, r.ai]), [["111_41", "Bán Hàng"]]); assert.equal(x.ca.wu, 0, "không tính WU");
  const so = W.so()["111_41"]; assert.equal(so.tt, "khong"); assert.ok(so.ls.some((l) => /rút yêu cầu/.test(l.join?.(" ") ?? JSON.stringify(l))), "lịch sử giữ nguyên");
  assert.match((await W.lam("rut", { conv: "111_41" }, SA)).loi, /không có yêu cầu|đã xong/);
  W.H.don();
});

test("quá hạn mà trong ca không còn ai khác: ca ở lại người cũ, không ghi 'đã chuyển cho' chính người đó; có người vào ca thì chuyển", async () => {
  const W = await dung({ ca: [["G1", 120]] }); W.hv(1, [[30, "hv", "clip"]]); await W.chay();
  W.qua(31 * 60e3); await W.chay();
  let x = W.xem(G1);
  assert.deepEqual([x.giu.map((v) => v.conv), x.giu[0].qua, x.chuyenDi.length], [["111_1"], true, 0]);
  W.ca.push({ id: "G2", ten: "Giả Hai", con: 120 }); W.qua(60e3); await W.chay();
  x = W.xem(G1); assert.equal(x.giu.length, 0); assert.deepEqual(x.chuyenDi.map((r) => r.den), ["Giả Hai"]);
  W.H.don();
});

test("lời nhờ ghi bằng bản cũ (chưa có dấu ca do nhờ tạo ra): người nhờ vẫn rút sạch được", async () => {
  const W = await dung({ ca: [["G1", 120]] });
  W.H.ghi("checklist/so.json", { viec: { "111_50": { conv: "111_50", ten: "Khách cũ", loai: "check", tu: Date.now() - 5 * 60e3, tt: "cho", tay: { ai: "Bán Hàng", luc: Date.now() - 5 * 60e3, ghi: "" }, ls: [] } } });
  await W.chay();
  assert.ok((await W.lam("rut", { conv: "111_50" }, SA)).ok);
  assert.equal(W.so()["111_50"].tt, "khong"); W.H.don();
});

test("đợt 2: dòng yêu cầu ghi kèm hội thoại; CSKH không gửi tên thì lấy tên Pancake; Quản lý ghi ⋯ trên dòng GV thì hiện tên Quản lý, trả lại vẫn đúng GV", async () => {
  const W = await dung({ ca: [["G1", 120]] }); W.hv(1, [[30, "hv", "clip"]]); await W.chay();
  await W.lam("nho", { conv: "111_1", viec: "gap", ghi: "cần gấp" }, { id: "C1", ten: "CSKH Giả", vai: "cskh" });
  assert.equal(W.xem(SA, { conv: "111_1" }).moi.conv, "111_1");
  await W.lam("nho", { conv: "111_60", viec: "gap", ghi: "cần gấp" }, { id: "C1", ten: "CSKH Giả", vai: "cskh" });
  assert.notEqual(W.so()["111_60"].ten, "", "không bao giờ rỗng");
  const r = await W.lam("thoat", { conv: "111_1", kieu: "hoi", ghi: "hỏi thầy giúp" }, QL);
  assert.ok(r.ok); assert.equal(W.xem(QL).chuyen.find((x) => x.conv === "111_1").ai, QL.ten);
  W.H.don();
});

// ---- 15/12 21:55 thầy: CSKH không gửi check; người gửi thấy giao cho ai, hạn, đã xong, chờ ai tới mấy giờ; GV báo gửi sai
const CS = { id: "C1", ten: "CSKH Giả", vai: "cskh" };
test("CSKH gửi check trình độ: máy chủ từ chối; Phản hồi gấp vẫn được", async () => {
  const W = await dung({ ca: [["G1", 120]] }); await W.chay();
  assert.match((await W.lam("nho", { conv: "111_70", viec: "check", ten: "Khách" }, CS)).loi, /CSKH không gửi yêu cầu check trình độ/);
  assert.equal(W.so()["111_70"], undefined);
  assert.ok((await W.lam("nho", { conv: "111_70", viec: "gap", ghi: "cần gấp", ten: "Khách" }, CS)).ok);
  W.H.don();
});

test("người gửi thấy: giao cho GV nào + hạn; GV trả lời xong thì 'đã xong' kèm tên, giờ", async () => {
  const W = await dung({ ca: [["G1", 120]] }); W.hv(1, [[30, "hv", "tin"]]); await W.chay();
  await W.lam("nho", { conv: "111_1", viec: "gap", ghi: "cần gấp", ten: "HV" }, SA);
  let m = W.xem(SA, { conv: "111_1" }).moi;
  assert.deepEqual([m.tt, m.ten, typeof m.han, m.nho.viec, m.xong], ["giu", "Giả Một", "number", "gap", null]);
  // GV trả lời sau lúc gửi yêu cầu; 4 phút sau máy thấy (đợi học viên im như mọi ca)
  W.hoi["111_1"].ev.push({ ms: Date.now() + 10e3, ai: "gv", k: "tin" }); W.tin["111_1"] = [{ ms: Date.now() + 10e3, gv: true, nguoi: "Giả Một" }];
  W.qua(4 * P); await W.chay();
  m = W.xem(SA, { conv: "111_1" }).moi;
  assert.equal(m.tt, "xong"); assert.equal(m.xong.ten, "Giả Một"); assert.equal(m.nho.ai, "Bán Hàng", "dòng yêu cầu còn để thấy đã xong");
  W.H.don();
});

test("chưa có GV trong ca: nói rõ chờ ai, mấy giờ vào ca (check trình độ chờ đúng người được check)", async () => {
  const W = await dung({ ca: [["G1", 120, { vao: -60 }], ["G2", 120, { vao: -90, check: true }]] }); await W.chay();
  await W.lam("nho", { conv: "111_71", viec: "check", ten: "Khách" }, SA);
  const m = W.xem(SA, { conv: "111_71" }).moi;
  assert.equal(m.ly, "Chưa có GV trong ca");
  assert.deepEqual([m.cho.ai, m.cho.kieu, m.cho.luc], ["Giả Hai", "vao", W.goc + 90 * P - (W.goc + 90 * P) % 1000]);
  W.H.don();
});

test("GV báo gửi sai: ca về Quản lý, có lịch sử; chưa tính WU dù có trả lời; Quản lý huỷ hay giữ", async () => {
  const W = await dung({ ca: [["G1", 120]] }); W.hv(1, [[30, "hv", "tin"]]); W.hv(2, [[30, "hv", "clip"]]); await W.chay();
  assert.match((await W.lam("thoat", { conv: "111_2", kieu: "sai", ghi: "không ai gửi" }, G1)).loi, /không do Sales hay CSKH gửi/);
  await W.lam("nho", { conv: "111_1", viec: "gap", ghi: "cần gấp", ten: "HV" }, CS);
  assert.ok((await W.lam("thoat", { conv: "111_1", kieu: "sai", ghi: "việc của CSKH" }, G1)).ok);
  assert.ok(!W.xem(G1).giu.some((v) => v.conv === "111_1"), "rời danh sách GV");
  const q = W.xem(QL), row = q.chuyen.find((x) => x.conv === "111_1");
  assert.deepEqual([row.kieu, row.ai, row.gui.ai, row.gui.viec, row.ghi], ["sai", "Giả Một", "CSKH Giả", "gap", "việc của CSKH"]);
  assert.deepEqual([q.bao.length, q.bao[0].gui, q.bao[0].bao, q.bao[0].quyet], [1, "CSKH Giả", "Giả Một", null]);
  const cho = W.xem(CS, { conv: "111_1" }).moi;
  assert.deepEqual([cho.ly, cho.sai.ai, typeof cho.sai.luc], [null, "Giả Một", "number"], "G2: GV nào báo, lúc nào; không còn 'chờ GV nhận'");
  // có người trả lời trong lúc chờ Quản lý: chưa tính cho ai
  W.hoi["111_1"].ev.push({ ms: Date.now() + 10e3, ai: "gv", k: "tin" }); W.tin["111_1"] = [{ ms: Date.now() + 10e3, gv: true, nguoi: "Giả Một" }];
  W.qua(4 * P); await W.chay();
  assert.equal(W.xem(G1).xong.length, 0); assert.equal(W.so()["111_1"].tt, "ql");
  assert.match((await W.lam("nhan", { conv: "111_1", kq: "tra" }, QL)).loi, /Chọn giữ yêu cầu hay huỷ/);
  assert.ok((await W.lam("nhan", { conv: "111_1", kq: "huy", ghi: "đúng là việc CSKH" }, QL)).ok);
  const sau = W.xem(QL);
  assert.deepEqual([sau.bao[0].quyet.kq, sau.bao[0].quyet.ai], ["huy", "Quản Lý"]);
  const m = W.xem(CS, { conv: "111_1" }).moi;
  assert.equal(m.tt, "khong"); assert.deepEqual([m.xong.kieu, m.xong.ten, m.xong.ghi, typeof m.xong.luc], ["huy", "Quản Lý", "đúng là việc CSKH", "number"], "G3");
  // giữ lại: ca về hàng chờ, giao lại
  await W.lam("nho", { conv: "111_72", viec: "gap", ghi: "cần gấp", ten: "Khách" }, SA);
  await W.lam("thoat", { conv: "111_72", kieu: "sai", ghi: "không rõ việc" }, G1);
  assert.ok((await W.lam("nhan", { conv: "111_72", kq: "giu" }, QL)).ok);
  assert.ok(W.xem(G1).giu.some((v) => v.conv === "111_72"), "Quản lý giữ: ca về lại GV");
  assert.equal(W.xem(SA, { conv: "111_72" }).moi.giuLai.ai, "Quản Lý", "G1: người gửi biết Quản lý đã xem và giữ");
  await W.lam("thoat", { conv: "111_72", kieu: "khong", ghi: "khách tự xử lý rồi" }, G1);
  const k = W.xem(SA, { conv: "111_72" }).moi.xong;
  assert.deepEqual([k.kieu, k.ten, k.ghi], ["khong", "Giả Một", "khách tự xử lý rồi"], "G3: GV chọn không cần trả lời");
  W.H.don();
});

// ---- Uỷ ban đợt 4 (mục 6, 8): GV biết ca đã chuyển tới đâu; thấy câu trả lời / quyết định của Quản lý ngay trên ca
test("đợt 4 · 6+8: chuyển Quản lý nằm ở 'Đã chuyển' tới hết ca, ghi ai nhận ra sao; trả lại thì GV thấy trên ca, yêu cầu của Sales không bị đè", async () => {
  const W = await dung({ ca: [["G1", 120]] }); W.hv(1, [[30, "hv", "clip"]]); await W.chay();
  assert.ok((await W.lam("thoat", { conv: "111_1", kieu: "ql", ghi: "học viên đòi hoàn tiền" }, G1)).ok);
  let x = W.xem(G1).chuyenDi.find((r) => r.conv === "111_1");
  assert.deepEqual([x.kieu, x.ket], ["ql", null], "chưa ai nhận");
  // thầy 18/12: "Trả lại GV" bắt buộc ghi chú
  assert.equal((await W.lam("nhan", { conv: "111_1", kq: "tra" }, QL)).loi, "Ghi ngắn điều GV cần làm tiếp", "trả lại không dặn gì: chặn");
  assert.ok((await W.lam("nhan", { conv: "111_1", kq: "tra", ghi: "gọi lại khách" }, QL)).ok);
  await W.chay();
  const giu = W.xem(G1).giu.find((r) => r.conv === "111_1");
  assert.deepEqual([giu.traLoi.ai, giu.traLoi.vai, giu.traLoi.kieu, giu.traLoi.ghi, giu.traLoi.hoi], ["Quản Lý", "ql", "tra", "gọi lại khách", "học viên đòi hoàn tiền"]);
  assert.deepEqual(W.H.doc("checklist/so.json").chuyenDi.find((r) => r.conv === "111_1").ket.kq, "tra");
  // gửi sai → Quản lý giữ kèm ghi chú: GV thấy quyết định, Sales vẫn rút được yêu cầu của mình
  await W.lam("nho", { conv: "111_80", viec: "gap", ghi: "cần gấp", ten: "Khách" }, SA);
  await W.lam("thoat", { conv: "111_80", kieu: "sai", ghi: "không phải việc GV" }, G1);
  await W.lam("nhan", { conv: "111_80", kq: "giu", ghi: "khách hỏi bài, GV trả lời giúp" }, QL); await W.chay();
  const r = W.xem(G1).giu.find((v) => v.conv === "111_80");
  assert.deepEqual([r.traLoi.kieu, r.traLoi.ghi, r.nho.ai], ["giu", "khách hỏi bài, GV trả lời giúp", "Bán Hàng"]);
  assert.ok(W.xem(SA, { conv: "111_80" }).moi.coRut, "Sales vẫn rút được");
  x = W.xem(G1).chuyenDi.find((v) => v.conv === "111_80");
  assert.equal(x, undefined, "ca đã về lại tay GV: không hiện ở 'Đã chuyển'");
  W.H.don();
});

// ---- 16/12 thầy duyệt: đếm ngược giờ vào ca, "Bắt đầu ca ngay" kèm lý do, việc hiện ngay lúc vào ca
test("vào sớm 15 phút: thấy giờ ca, bấm được; chưa gõ lý do thì không; bấm xong vào ca ngay, có việc, không tính trễ, việc làm sớm tính vào ca", async () => {
  const W = await dung({ ca: [["G1", 120, { vao: -15 }]] }); W.hv(1, [[30, "hv", "clip"]]); await W.chay();
  let x = W.xem(G1);
  assert.equal(x.ca, null); assert.equal(x.giu, undefined);
  assert.ok(Math.abs(x.sap.tu - (W.goc + 15 * P)) < 1000); assert.ok(x.sap.tuSom <= Date.now(), "trong 30 phút: bấm được");
  assert.match((await W.lam("batDau", { ly: "" }, G1)).loi, /Ghi lý do/);
  assert.equal(W.xem(G1).ca, null, "chưa gõ lý do: vẫn ngoài ca");
  assert.ok((await W.lam("batDau", { ly: "rảnh sớm, vào trước" }, G1)).ok);
  x = W.xem(G1);
  assert.ok(x.ca && x.ca.batDau, "vào ca từ lúc bấm"); assert.equal(x.ca.tre, 0);
  assert.deepEqual(x.giu.map((v) => v.conv), ["111_1"], "có việc ngay, không chờ lượt sau");
  assert.ok(Math.abs(x.ca.den - (W.goc + 120 * P)) < 1000, "hết ca giữ như đăng ký");
  // trả lời lúc còn trước giờ ca: tính vào ca đó
  W.hoi["111_1"].ev.push({ ms: Date.now() + 10e3, ai: "gv", k: "tin" }); W.tin["111_1"] = [{ ms: Date.now() + 10e3, gv: true, nguoi: "Giả Một" }];
  W.qua(4 * P); await W.chay();
  assert.equal(W.xem(G1).ca.wu, 1); W.qua(15 * P); await W.chay(); assert.equal(W.xem(G1).ca.wu, 1, "qua giờ ca vẫn tính");
  assert.match((await W.lam("batDau", { ly: "bấm lại" }, G1)).loi, /đang trong ca/i);
  W.H.don();
});

test("16/12 lần 2: sớm 30 phút bấm thẳng; sớm 46 phút phải chọn Bắt đầu luôn (không tính thêm giờ, giờ ca và mục tiêu giữ nguyên); sớm 6 tiếng 1 phút bị chặn; Quản lý thấy dòng ghi", async () => {
  const W = await dung({ ca: [["G1", 90, { vao: -30 }], ["G2", 106, { vao: -46 }]] }); await W.chay(); // cả hai ca dài 60 phút
  assert.ok((await W.lam("batDau", { ly: "kẹt xe nên tới sớm" }, G1)).ok, "30 phút: không hỏi lại");
  const r = W.xem(QL).som[0];
  assert.deepEqual([r.ten, r.ly, r.luon, Math.abs(r.ca - (W.goc + 30 * P)) < 1000], ["Giả Một", "kẹt xe nên tới sớm", false, true]);
  const hoi = await W.lam("batDau", { ly: "rảnh sớm" }, G2);
  assert.match(hoi.loi, /sớm hơn 45 phút/); assert.equal(hoi.hoiLai, true); assert.equal(W.xem(G2).ca, null, "chưa chọn: vẫn ngoài ca");
  assert.ok(Math.abs(W.xem(G2).sap.hoiTu - (W.goc + 1 * P)) < 1000, "hỏi lại khi còn hơn 45 phút");
  assert.ok((await W.lam("batDau", { ly: "rảnh sớm", luon: true }, G2)).ok);
  const x = W.xem(G2);
  assert.ok(Math.abs(x.ca.den - (W.goc + 106 * P)) < 1000, "giờ hết ca không đổi"); assert.equal(x.ca.dich, W.xem(G1).ca.dich, "mục tiêu WU theo giờ đăng ký (cùng ca 60 phút như người vào sớm 30 phút)");
  assert.ok(Math.abs(x.ca.tu - (W.goc + 46 * P)) < 1000, "giờ đăng ký giữ nguyên"); assert.equal(x.ca.tre, 0);
  assert.equal(W.xem(QL).som.find((v) => v.ten === "Giả Hai").luon, true, "Quản lý thấy: không tính thêm giờ");
  W.H.don();
  const V = await dung({ ca: [["G1", 60, { vao: -361 }]] }); await V.chay();
  const ngay = (ms) => new Date(ms + 4 * 3600e3).toISOString().slice(0, 10) /* ngày vận hành: từ 3 giờ sáng */, cungNgay = ngay(V.goc + 361 * P) === ngay(Date.now());
  const chan = cungNgay ? /Chỉ bắt đầu sớm được từ \d\d:\d\d/ : /chưa có ca đăng ký/;
  assert.match((await V.lam("batDau", { ly: "vào sớm", luon: true }, G1)).loi, chan, "6 tiếng 1 phút: chặn cả Bắt đầu luôn");
  assert.match((await V.lam("xinGio", { ly: "vào sớm" }, G1)).loi, chan, "và cả Gửi Quản lý duyệt");
  if (cungNgay) assert.ok(V.xem(G1).sap.tuSom > Date.now(), "chưa tới 6 tiếng: chỉ đếm ngược");
  V.H.don();
});

/** Web Đăng ký ca giả, đúng dạng SỞ XÂY DỰNG làm 16/12: làm tròn `tu` xuống đầu giờ; yc/kq mang nguon "tro-ly" và giờ đã làm tròn. */
function webGia(W) {
  const gui = [], web = { yc: null, kq: null };
  W.d.xinThemGio = async (x) => {
    gui.push(x);
    if (web.yc) return { loi: "Đang có một yêu cầu đổi giờ chờ Quản lý duyệt." };
    web.yc = { nguon: "tro-ly", tu: x.tu.slice(0, 14) + "00:00", den: x.den }; web.kq = null;
    return { ok: true, tu: web.yc.tu, den: web.yc.den };
  };
  W.d.ketQuaGio = async () => ({ yc: web.yc, kq: web.kq });
  const quyet = (tt, ai, ly = "") => { web.kq = { tt, ai, ly, nguon: "tro-ly", tu: web.yc.tu, den: web.yc.den }; web.yc = null; };
  return { gui, web, quyet };
}

test("16/12 lần 2: Gửi Quản lý duyệt → chờ → duyệt thì thành giờ đăng ký thật; Gửi duyệt → từ chối thì thấy tên, lý do, quay về đếm ngược", async () => {
  const W = await dung({ ca: [["G1", 150, { vao: -90 }]] }); // ca 60 phút, còn 90 phút nữa
  const { gui, quyet } = webGia(W);
  await W.chay();
  assert.match((await W.lam("xinGio", { ly: "" }, G1)).loi, /Ghi lý do/);
  assert.ok((await W.lam("xinGio", { ly: "lớp đông, vào phụ" }, G1)).ok);
  assert.deepEqual([gui.length, gui[0].sid, gui[0].ly, gui[0].den], [1, "G1", "lớp đông, vào phụ", new Date(W.goc + 90 * P + 7 * 3600e3).toISOString().slice(0, 19)]);
  let s = W.xem(G1).sap;
  assert.equal(s.xin.tt, "cho"); assert.equal(W.xem(G1).ca, null);
  assert.match((await W.lam("xinGio", { ly: "gửi lại" }, G1)).loi, /đang chờ Quản lý duyệt/, "không gửi trùng");
  // trong lúc chờ vẫn bắt đầu luôn được (không tính thêm giờ) — kiểm ở bài khác; ở đây chờ Quản lý
  await W.chay(); assert.equal(W.xem(G1).sap.xin.tt, "cho", "web còn yc tro-ly: vẫn chờ");
  quyet("ok", "Quản Lý"); await W.chay();
  s = W.xem(G1).sap; assert.deepEqual([s.xin.tt, s.xin.ai], ["ok", "Quản Lý"]);
  assert.ok((await W.lam("batDau", { ly: "lớp đông, vào phụ" }, G1)).ok, "đã duyệt: không hỏi lại");
  assert.equal(W.xem(QL).som[0].luon, false, "giờ thêm đã duyệt: được tính");
  // web Đăng ký ca ghi giờ thêm vào lịch: ca của GV bắt đầu sớm hơn, mục tiêu theo giờ mới
  W.ca[0].vao = 0; await W.chay();
  const ca = W.xem(G1).ca; assert.ok(Math.abs(ca.tu - W.goc) < 1000 && ca.dich > Math.round(60 / 60 * K.WU_MOI_GIO), "ca tính từ giờ thêm, mục tiêu tính cả giờ thêm");
  W.H.don();

  const V = await dung({ ca: [["G1", 150, { vao: -90 }]] }); webGia(V);
  await V.chay();
  await V.lam("xinGio", { ly: "rảnh" }, G1);
  assert.ok((await V.lam("batDau", { ly: "rảnh", luon: true }, G1)).ok, "đang chờ duyệt vẫn Bắt đầu luôn được");
  V.H.don();

  const T = await dung({ ca: [["G1", 150, { vao: -90 }]] }); const tw = webGia(T);
  await T.chay(); await T.lam("xinGio", { ly: "rảnh" }, G1);
  tw.quyet("no", "Quản Lý", "đủ người rồi"); await T.chay();
  const n = T.xem(G1);
  assert.equal(n.ca, null, "quay về đếm ngược");
  assert.deepEqual([n.sap.xin.tt, n.sap.xin.ai, n.sap.xin.ly], ["no", "Quản Lý", "đủ người rồi"]);
  assert.equal((await T.lam("batDau", { ly: "rảnh" }, G1)).hoiLai, true, "bị từ chối: lại phải chọn");
  T.H.don();

  const O = await dung({ ca: [["G1", 150, { vao: -90 }]] }); const ow = webGia(O); await O.chay();
  ow.web.yc = { them: [1], bo: [] }; // GV đang có yêu cầu đổi giờ thường trên web
  assert.match((await O.lam("xinGio", { ly: "rảnh" }, G1)).loi, /Đang có một yêu cầu đổi giờ chờ Quản lý duyệt/, "lỗi web hiện nguyên câu");
  ow.web.yc = null; await O.lam("xinGio", { ly: "rảnh" }, G1);
  ow.web.yc = null; ow.web.kq = { tt: "no", ai: "Quản Lý", ly: "", nguon: undefined }; await O.chay(); // yêu cầu khác ghi đè kết quả
  assert.equal(O.xem(G1).sap.xin, null, "không nói 'không duyệt' cho yêu cầu khác; GV gửi lại được");
  O.H.don();

  const U = await dung({ ca: [["G1", 150, { vao: -90 }]] }); await U.chay(); delete U.d.xinThemGio;
  assert.match((await U.lam("xinGio", { ly: "rảnh" }, G1)).loi, /chưa nhận yêu cầu thêm giờ/, "web chưa có cửa: báo rõ, không giả đã gửi");
  U.H.don();
});

test("việc hiện ngay đúng giờ ca: GV vừa vào ca, chưa giữ việc nào thì lượt xem chờ vòng giao xong rồi mới trả", async () => {
  const W = await dung({ ca: [["G1", 60, { vao: -0.05 }]] }); W.hv(1, [[20, "hv", "clip"]]);
  await W.chay(); // ca bắt đầu 3 giây nữa: vòng này chưa có ai để giao
  assert.equal(W.so()["111_1"].tt, "cho");
  W.qua(5000); // đã tới giờ ca; vòng vừa chạy 5 giây trước nên thường phải chờ thêm 5 giây
  const x = await W.lam("xem", {}, G1);
  assert.deepEqual(x.giu.map((v) => v.conv), ["111_1"]);
  W.H.don();
});

// ---- 16/12 thầy: "Giờ hết ca ko giữ như đăng ký, mà giữ tương quan với mức độ vào ca trễ như luật chạy bot hiện tại. Vào ca sớm thì KHÔNG xảy ra theo chiều ngược lại"
test("cuối ca theo luật bot: trễ 10 phút (chưa quá 15) không lùi; trễ 22 phút lùi đúng 22 phút; bấm sớm 20 phút thì cuối ca đúng giờ đăng ký", async () => {
  for (const [vao, lui] of [[13, 0], [25, 22]]) {
    const W = await dung({ ca: [["G1", 60]], vao }); const c = W.hv(1, [[50, "hv", "clip"]]); W.hv(2, [[45, "hv", "clip"]]); await W.chay();
    const den = W.xem(G1).ca.den;
    W.hoi[c].ev.push({ ms: Date.now() - 3 * P, ai: "gv", k: "tin" }); W.tin[c] = [{ ms: Date.now() - 3 * P, gv: true, nguoi: "Một Giả" }];
    await tre(W, 1); const x = xemSau(W, 1, G1);
    assert.deepEqual([x.ca.tre, x.ca.den], [lui, den + lui * P], `vào trễ ${vao - 3} phút`);
    W.H.don();
  }
  const S = await dung({ ca: [["G1", 60, { vao: -20 }]] }); const c = S.hv(1, [[50, "hv", "clip"]]); S.hv(2, [[45, "hv", "clip"]]); await S.chay();
  assert.ok((await S.lam("batDau", { ly: "rảnh nên vào sớm" }, G1)).ok);
  S.hoi[c].ev.push({ ms: Date.now() + 10e3, ai: "gv", k: "tin" }); S.tin[c] = [{ ms: Date.now() + 10e3, gv: true, nguoi: "Một Giả" }];
  S.qua(40 * P); await S.chay(); // qua giờ ca 20 phút
  const y = S.xem(G1);
  assert.equal(y.ca.tre, 0, "vào sớm không thành vào trễ");
  assert.ok(Math.abs(y.ca.den - (S.goc + 60 * P)) < 1000, "cuối ca không lùi sớm lại, đúng giờ đăng ký");
  S.H.don();
});

test("còn 14 tiếng mới vào ca: khung chỉ đếm ngược (hay không đếm nếu ca sang ngày mai); gọi thẳng máy chủ cũng bị chặn", async () => {
  const W = await dung({ ca: [["G1", 60, { vao: -14 * 60 }]] }); await W.chay();
  const ngay = (ms) => new Date(ms + 4 * 3600e3).toISOString().slice(0, 10) /* ngày vận hành: từ 3 giờ sáng */;
  const cungNgay = ngay(W.goc + 14 * 60 * P) === ngay(Date.now());
  const x = W.xem(G1);
  assert.equal(x.ca, null);
  if (cungNgay) assert.ok(x.sap.tuSom > Date.now(), "chưa tới 30 phút trước ca: khung không có nút");
  else assert.equal(x.sap, null, "ca sang ngày mai: hôm nay không đếm");
  const r = await W.lam("batDau", { ly: "muốn vào sớm" }, G1);
  assert.match(r.loi, cungNgay ? /Chỉ bắt đầu sớm được từ \d\d:\d\d/ : /chưa có ca đăng ký/);
  assert.equal(W.xem(G1).ca, null, "vẫn ngoài ca"); assert.equal(W.xem(QL).som.length, 0, "không ghi gì");
  W.H.don();
});

test("UBKT 16/12: ca Khuya 00:00 tính theo ngày vận hành (0–3h thuộc hôm trước): 23:30 thấy đếm ngược và vào sớm được, không phải 'chưa có ca'", async () => {
  // đẩy đồng hồ tới 23:30 giờ Việt Nam gần nhất, ca bắt đầu 00:00 (30 phút sau), dài 3 tiếng
  const vn = (Date.now() + 7 * 3600e3) % 864e5, toi = 23.5 * 3600e3, d = (toi - vn + 864e5) % 864e5 || 864e5;
  const W = await dung({ ca: [["G1", d / P + 30 + 180, { vao: -(d / P + 30) }]] });
  W.qua(d); await W.chay();
  assert.equal(new Date(Date.now() + 7 * 3600e3).toISOString().slice(11, 16), "23:30");
  const x = W.xem(G1);
  assert.equal(x.ca, null); assert.ok(x.sap, "có đếm ngược ca 00:00");
  assert.equal(new Date(x.sap.tu + 7 * 3600e3).toISOString().slice(11, 16), "00:00"); assert.ok(x.sap.tuSom <= Date.now(), "có nút");
  assert.ok((await W.lam("batDau", { ly: "tới sớm" }, G1)).ok, "30 phút: vào thẳng");
  assert.ok(W.xem(G1).ca, "đang trong ca");
  W.H.don();
  // 02:00 sáng, ca 04:00 là ngày vận hành sau: không vào sớm được
  const vn2 = (Date.now() + 7 * 3600e3) % 864e5, d2 = (2 * 3600e3 - vn2 + 864e5) % 864e5 || 864e5;
  const V = await dung({ ca: [["G1", d2 / P + 120 + 60, { vao: -(d2 / P + 120) }]] });
  V.qua(d2); await V.chay();
  assert.equal(V.xem(G1).sap, null, "02:00 không đếm ca 04:00 (ngày vận hành sau)");
  assert.match((await V.lam("batDau", { ly: "tới sớm", luon: true }, G1)).loi, /chưa có ca đăng ký/);
  V.H.don();
});

// ---- 16/12 14:27 thầy: "ông luon cho đếm ngược tới thời điểm vào ca tiếp tới"
test("hôm nay hết ca: trả ca đăng ký kế tiếp (ke) của chính người hỏi để đếm ngược; vào sớm vẫn chỉ trong ngày có ca", async () => {
  const W = await dung({ ca: [["G2", 60]] });
  const ca = (id, gio, dai) => ({ id, ten: NS.find((p) => p.id === id).ten, tu: iso(W.goc + gio * 60 * P), den: iso(W.goc + (gio + dai) * 60 * P) });
  W.ke = [ca("G1", 20, 3), ca("G2", 30, 3)];
  await W.chay();
  let x = W.xem(G1);
  assert.equal(x.ca, null); assert.equal(x.sap, null, "hôm nay không còn ca");
  assert.deepEqual(x.caToi, { tu: Date.parse(W.ke[0].tu + "+07:00"), den: Date.parse(W.ke[0].den + "+07:00") }, "đếm ngược tới ca kế tiếp");
  assert.match((await W.lam("batDau", { ly: "muốn vào sớm", luon: true }, G1)).loi, /chưa có ca đăng ký/, "luật vào sớm giữ nguyên");
  assert.ok(!("caToi" in W.xem(QL)), "Quản lý không nhận lịch ai qua trường này");
  W.ke = [ca("G2", 30, 3)]; await W.chay();
  assert.equal(W.xem(G1).caToi, null, "không còn ca đăng ký nào: không đếm, không lấy ca người khác");
  W.ke = undefined; await W.chay(); // web chưa gửi ke
  assert.ok(!("caToi" in W.xem(G1)), "web chưa có lịch các ngày tới: không báo 'chưa đăng ký' sai");
  W.H.don();
  // còn ca trong hôm nay thì vẫn đếm theo sap như cũ, không dùng ke
  const V = await dung({ ca: [["G1", 60, { vao: -90 }]] });
  V.ke = [{ id: "G1", ten: "Giả Một", tu: iso(V.goc + 20 * 3600e3), den: iso(V.goc + 23 * 3600e3) }];
  await V.chay();
  x = V.xem(G1);
  const cungNgay = new Date(V.goc + 90 * P + 4 * 3600e3).toISOString().slice(0, 10) === new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
  if (cungNgay) { assert.ok(x.sap); assert.equal(x.caToi, null, "có ca hôm nay: đếm theo ca hôm nay"); }
  V.H.don();
});

test("web thật (SXD 16/12): 'ke' tính từ hôm nay nên trùng ca trong sap: không hiện trùng, không sai; vào sớm rồi thì là ca đang chạy", async () => {
  // ca G1 bắt đầu sau 40 phút (trong sap); web cũng trả đúng quãng đó trong "ke"
  const W = await dung({ ca: [["G1", 120, { vao: -40 }]] });
  const lich = () => ({ id: "G1", ten: "Giả Một", tu: iso(W.goc + 40 * P), den: iso(W.goc + 120 * P) });
  W.ke = [lich()];
  await W.chay();
  const cungNgay = new Date(W.goc + 40 * P + 4 * 3600e3).toISOString().slice(0, 10) === new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
  let x = W.xem(G1);
  if (cungNgay) {
    assert.equal(x.sap.tu, Date.parse(lich().tu + "+07:00"), "đếm theo ca hôm nay");
    assert.equal(x.caToi, null, "không có thêm dòng ca tới trùng ca hôm nay");
    assert.ok((await W.lam("batDau", { ly: "tới sớm" }, G1)).ok, "40 phút: vào thẳng");
    x = W.xem(G1);
    assert.ok(x.ca, "đang trong ca"); assert.ok(!("caToi" in x), "trong ca: không đếm ca tới"); assert.equal(x.sap, undefined);
  }
  W.H.don();
});

// ---- 16/12 thầy: "trong khoảng 30p này luôn hiện nút Đóng ca lập tức màu đỏ, để GV có thể cancel và lượng hv sẽ đẩy phân bổ sang kẻ khác liền. Nhưng việc này sẽ lưu lại vết. Còn quản lý đã duyệt thì ko đc đóng nữa"
test("Đóng ca lập tức: việc đang giữ về hàng chờ, chia ngay cho GV trong ca; việc đã xong vẫn tính; lưu vết; vào sớm lại được; tới giờ ca thì hết nút", async () => {
  const W = await dung({ ca: [["G1", 150, { vao: -30 }], ["G2", 150, { vao: -200 }]] });
  W.hv(1, [[30, "hv", "clip"]]); W.hv(2, [[25, "hv", "clip"]]); await W.chay();
  assert.ok((await W.lam("batDau", { ly: "tới sớm" }, G1)).ok);
  let x = W.xem(G1);
  assert.equal(x.ca.dongDuoc, true, "vào sớm, chưa tới giờ ca: có nút");
  const giu = x.giu.map((v) => v.conv); assert.ok(giu.length >= 2, "giữ cả hai việc");
  // GV xong một việc lúc vào sớm
  W.hoi["111_1"].ev.push({ ms: Date.now() + 10e3, ai: "gv", k: "tin" }); W.tin["111_1"] = [{ ms: Date.now() + 10e3, gv: true, nguoi: "Giả Một" }];
  W.qua(4 * P); await W.chay();
  assert.equal(W.xem(G1).ca.wu, 1);
  W.ca[1].vao = 0; // G2 đang trong ca
  const r = await W.lam("dongSom", {}, G1);
  assert.deepEqual([r.ok, r.tra], [true, 1]);
  x = W.xem(G1);
  assert.equal(x.ca, null, "ra khỏi ca sớm"); assert.ok(x.sap && Math.abs(x.sap.tu - (W.goc + 30 * P)) < 1000, "về đếm ngược tới giờ ca");
  assert.deepEqual(W.xem(G2).giu.map((v) => v.conv), ["111_2"], "việc trả chia ngay cho GV trong ca");
  assert.ok(W.so()["111_2"].ls.some((l) => l.viec === "đóng ca sớm, trả lại" && l.them === "Giả Một"), "mỗi việc trả có dòng lịch sử");
  const som = W.xem(QL).som.find((v) => v.ten === "Giả Một");
  assert.deepEqual([som.dong.ai, som.dong.tra, Math.abs(som.dong.luc - Date.now()) < 2000, Math.abs(som.luc - (W.goc)) < 2000], ["Giả Một", 1, true, true], "Quản lý thấy ai đóng, lúc nào, vào sớm từ mấy giờ, trả mấy việc");
  assert.match((await W.lam("dongSom", {}, G1)).loi, /Không còn ca vào sớm/, "đóng rồi thì không đóng lần nữa");
  // vào sớm lại: dòng mới; việc đã xong lúc vào sớm lần trước vẫn tính vào ca
  assert.ok((await W.lam("batDau", { ly: "quay lại làm" }, G1)).ok);
  assert.equal(W.xem(QL).som.filter((v) => v.ten === "Giả Một").length, 2, "mỗi lần một dòng");
  assert.equal(W.xem(G1).ca.wu, 1, "việc đã xong vẫn tính");
  W.qua(27 * P); await W.chay();
  x = W.xem(G1);
  assert.ok(x.ca && !x.ca.dongDuoc, "tới giờ ca: hết nút"); assert.equal(x.ca.wu, 1);
  assert.match((await W.lam("dongSom", {}, G1)).loi, /Không còn ca vào sớm/, "máy chủ cũng không cho");
  W.H.don();
});

test("Đóng ca lập tức: Quản lý đã duyệt thêm giờ thì không có nút, máy chủ không cho đóng", async () => {
  const W = await dung({ ca: [["G1", 150, { vao: -90 }]] }); const { quyet } = webGia(W); await W.chay();
  await W.lam("xinGio", { ly: "lớp đông" }, G1); quyet("ok", "Quản Lý"); await W.chay();
  assert.ok((await W.lam("batDau", { ly: "lớp đông" }, G1)).ok);
  assert.equal(W.xem(G1).ca.dongDuoc, undefined);
  assert.match((await W.lam("dongSom", {}, G1)).loi, /đã duyệt thêm giờ/);
  W.H.don();
});

test("Đóng ca lập tức: Quản lý duyệt SAU khi GV đã Bắt đầu luôn (yêu cầu còn chờ) thì hết nút, máy chủ chặn", async () => {
  const W = await dung({ ca: [["G1", 150, { vao: -90 }]] }); const { quyet } = webGia(W); await W.chay();
  await W.lam("xinGio", { ly: "lớp đông" }, G1);
  assert.ok((await W.lam("batDau", { ly: "lớp đông", luon: true }, G1)).ok);
  assert.equal(W.xem(G1).ca.dongDuoc, true, "còn chờ duyệt: vẫn đóng được");
  quyet("ok", "Quản Lý"); await W.chay();
  assert.equal(W.xem(G1).ca.dongDuoc, undefined);
  assert.match((await W.lam("dongSom", {}, G1)).loi, /đã duyệt thêm giờ/);
  W.H.don();
});

// ---- 16/12 17:51 thầy: yêu cầu từ Sales bắt buộc chen ngang kể cả GV đã mở kín việc; trống ca bắt tới lịch ca kế; tự tick qua Ghi chú Pancake; danh sách Đang chờ cho Sales
test("16/12 thầy: GV trong ca đã mở kín 5 ca sửa bài, Sales gửi Phản hồi gấp hay Check trình độ vẫn bắt buộc chen ngang giao thẳng, không bị treo", async () => {
  const W = await dung({ ca: [["G1", 90, { check: true }]] });
  W.d.trang = (c) => (c.startsWith("222_") ? "NHO" : "LON");
  for (let i = 1; i <= 5; i++) W.hv(i, [[100 - i, "hv", "clip"]]);
  await W.chay();
  for (const v of W.xem(G1).giu) await W.lam("mo", { conv: v.conv }, G1); // cả 5 ca đã bấm mở
  await W.lam("nho", { conv: "222_81", ten: "Khách gấp", viec: "gap", ghi: "khách hối" }, SA);
  await W.lam("nho", { conv: "222_82", ten: "Khách check", viec: "check" }, SA);
  const g = W.xem(G1).giu;
  assert.deepEqual([g[0].conv, g[1].conv], ["222_81", "222_82"], "chen ngang đứng đầu danh sách Đang giữ của GV");
  const m1 = W.xem(SA, { conv: "222_81" }).moi, m2 = W.xem(SA, { conv: "222_82" }).moi;
  assert.deepEqual([m1.tt, m1.ten, m1.nhoGap, m1.nhoCheck], ["giu", "Giả Một", true, false]);
  assert.deepEqual([m2.tt, m2.ten, m2.nhoCheck, m2.nhoGap], ["giu", "Giả Một", true, false]);
  // bấm lại cùng loại không tạo trùng; bấm thêm Phản hồi gấp trên ca Check trình độ thì cả hai cờ đều bật
  assert.equal((await W.lam("nho", { conv: "222_81", viec: "gap", ghi: "cần gấp" }, SA)).daNho, true);
  assert.ok((await W.lam("nho", { conv: "222_82", viec: "gap", ghi: "khách spam" }, SA)).ok);
  const m2b = W.xem(SA, { conv: "222_82" }).moi;
  assert.deepEqual([m2b.nhoCheck, m2b.nhoGap], [true, true]);
  W.H.don();
});

test("16/12 thầy: ngoài ca hoặc trong ca chưa có GV đủ thẩm quyền thì luôn bắt GV phù hợp gần nhất ở cả lịch ngày sau kèm giờ dự kiến xong", async () => {
  const W = await dung({ ca: [["G1", 60]] }); // G1 đang trực nhưng không có quyền check
  W.d.trang = (c) => (c.startsWith("222_") ? "NHO" : "LON");
  const sangMai = W.goc + 12 * 3600e3;
  W.ke = [
    { id: "G1", ten: "Giả Một", tu: iso(sangMai), den: iso(sangMai + 2 * 3600e3), quyenCheck: false },
    { id: "G2", ten: "Giả Hai", tu: iso(sangMai + 3600e3), den: iso(sangMai + 3 * 3600e3), quyenCheck: true },
  ];
  await W.chay();
  await W.lam("nho", { conv: "222_90", ten: "Khách check đêm", viec: "check" }, SA);
  const m = W.xem(SA, { conv: "222_90" }).moi;
  assert.equal(m.ly, "Trong ca chưa có GV thẩm quyền check trình độ");
  const tuG2 = Date.parse(iso(sangMai + 3600e3) + "+07:00");
  assert.deepEqual([m.cho.ai, m.cho.kieu, m.cho.luc, m.cho.xong], ["Giả Hai", "vao", tuG2, tuG2 + 30 * P]);
  W.H.don();
});

test("16/12 thầy: Check trình độ ở Page nhỏ không bị tick nhầm bởi tin của Sales; GV ghi Ghi chú Pancake là tự tick; tab Đang chờ của Sales có đủ 2 loại", async () => {
  const W = await dung({ ca: [["G1", 90, { check: true }]] });
  W.d.trang = (c) => (c.startsWith("222_") ? "NHO" : "LON");
  await W.chay();
  await W.lam("nho", { conv: "222_10", ten: "Khách check", viec: "check" }, SA);
  await W.lam("nho", { conv: "222_11", ten: "Khách gấp", viec: "gap", ghi: "cần gấp" }, SA);
  await W.lam("nho", { conv: "111_99", ten: "Ca CSKH", viec: "gap", ghi: "cần gấp" }, CS);
  // Sales nhắn khách "chờ thầy xem clip" sau lúc bấm: KHÔNG được tính là GV đã xử lý xong
  W.tin["222_10"] = [{ ms: Date.now() + 10e3, gv: true, nguoi: "Bán Hàng" }];
  W.qua(4 * P); await W.chay();
  assert.equal(W.xem(SA, { conv: "222_10" }).moi.tt, "giu", "tin của Sales không tự tick ca GV");
  // GV ghi kết quả check vào Ghi chú Pancake (loai: "ghi-chu"): tự tick xong
  W.tin["222_10"].push({ ms: Date.now() + 10e3, gv: true, nguoi: "Giả Một", loai: "ghi-chu" });
  W.qua(4 * P); await W.chay();
  const s = W.xem(SA);
  assert.deepEqual(s.yeuCau.map((r) => [r.conv, r.viec, Boolean(r.xong)]), [
    ["222_11", "gap", false],
    ["222_10", "check", true],
  ], "chỉ liệt kê yêu cầu của Sales (cả gap + check), ca đang chờ đứng trên, ca đã xong có dấu xong ở dưới");
  assert.equal(s.yeuCau[1].xong.ten, "Giả Một");
  W.H.don();
});

test("16/12 22:41 thầy: mục Đã xong tự biến mất khi qua 03:00 sáng sang ngày vận hành mới, riêng case tồn chưa xử lý thì giữ xuyên ngày", async () => {
  // Đặt đồng hồ ở 23:30 ngày 16/12 giờ VN (16:30 UTC): còn 3 tiếng rưỡi nữa tới mốc 03:00 sáng
  const goc2330 = Date.UTC(2026, 11, 16, 16, 30);
  const that = Date.now;
  Date.now = () => goc2330;
  let W;
  try {
    W = await dung({ ca: [["G1", 90, { check: true }]] });
    W.d.trang = (c) => (c.startsWith("222_") ? "NHO" : "LON");
    await W.chay();
    await W.lam("nho", { conv: "222_31", ten: "Khách xong trong ngày", viec: "check" }, SA);
    await W.lam("nho", { conv: "222_32", ten: "Khách tồn qua đêm", viec: "check" }, SA);
    // 222_31 xong lúc 23:35; 222_32 vẫn chưa ai trả lời
    W.tin["222_31"] = [{ ms: Date.now() + 5 * P, gv: true, nguoi: "Giả Một", loai: "ghi-chu" }];
    W.qua(10 * P); await W.chay(); // 23:40
    assert.deepEqual(W.xem(SA).yeuCau.map((r) => [r.conv, Boolean(r.xong)]), [["222_32", false], ["222_31", true]]);
    // 02:30 sáng hôm sau: vẫn thuộc ngày vận hành 16/12 ⇒ cả hai vẫn còn
    W.qua(170 * P); await W.chay();
    assert.deepEqual(W.xem(SA).yeuCau.map((r) => [r.conv, Boolean(r.xong)]), [["222_32", false], ["222_31", true]]);
    // 03:05 sáng: sang ngày vận hành 17/12, ca mới G1 trực sáng ⇒ ca Đã xong hôm qua biến mất, ca tồn chưa xong vẫn nằm nguyên!
    W.ca = [{ id: "G1", ten: "Giả Một", con: 330, vao: -210, check: true }];
    W.qua(35 * P); await W.chay();
    assert.deepEqual(W.xem(SA).yeuCau.map((r) => [r.conv, Boolean(r.xong)]), [["222_32", false]], "qua 03:00 sáng: Đã xong cũ biến mất, ca tồn giữ nguyên");
    assert.equal(W.xem(G1).xong.length, 0, "bên GV qua 03:00 sáng cũng sạch Đã xong của ngày vận hành trước");
    // 03:15 sáng GV xử lý xong ca tồn 222_32 ⇒ hiện dấu xong trong ngày mới 17/12
    W.tin["222_32"] = [{ ms: Date.now() + 2 * P, gv: true, nguoi: "Giả Một", loai: "ghi-chu" }];
    W.qua(6 * P); await W.chay();
    assert.deepEqual(W.xem(SA).yeuCau.map((r) => [r.conv, Boolean(r.xong)]), [["222_32", true]], "ca tồn xử lý xong ở ngày mới vẫn hiện dấu tick trong ngày mới");
  } finally {
    if (W) W.H.don();
    Date.now = that;
  }
});

test("17/12 thầy: GV gửi yêu cầu cho Sales (mặc định giữ ca Đang giữ; chọn Chuyển hẳn thì rút khỏi Đang giữ, Hoàn tác thì trả lại); Sales nhắn Pancake tự tick và dọn qua 03:00 sáng", async () => {
  const goc2330 = Date.UTC(2026, 11, 16, 16, 30);
  const that = Date.now;
  Date.now = () => goc2330;
  let W;
  try {
    W = await dung({ ca: [["G1", 90]] });
    W.hv(1, [[20, "hv", "clip"]]);
    W.hv(2, [[15, "hv", "clip"]]);
    await W.chay();
    assert.deepEqual(W.xem(G1).giu.map((x) => x.conv), ["111_1", "111_2"]);

    // 1. Gửi Gấp / Khác mà bỏ trống lý do → từ chối
    const rLoi = await W.lam("nhoSales", { conv: "111_1", nhom: "gap", ghi: "" }, G1);
    assert.match(rLoi.loi, /Ghi ngắn/);

    // 2. Gửi Sách / Ship (mặc định chuyenHan: false) → vẫn giữ 111_1 trong Đang giữ của GV để chấm bài, Sales thấy ngay trong guiSales
    const rOk = await W.lam("nhoSales", { conv: "111_1", ten: "HV Giả 1", nhom: "sach", ghi: "hỏi vận đơn" }, G1);
    assert.equal(rOk.ok, true);
    assert.ok(W.xem(G1).giu.some((x) => x.conv === "111_1"), "mặc định vẫn giữ ca để GV chấm bài");
    assert.equal(W.xem(G1, { conv: "111_1" }).guiSalesMoi.nhom, "sach");
    assert.equal(W.xem(SA).guiSales.length, 1);
    assert.equal(W.xem(SA).guiSales[0].nhanNhom, "Sách / Ship");

    // 3. Gửi Check CK kèm chuyenHan: true ở ca đang giữ 111_2 → rút khỏi Đang giữ của GV, KHÔNG trùng ở ra.chuyen, Hoàn tác thì trả lại
    await W.lam("nhoSales", { conv: "111_2", ten: "HV Giả 2", nhom: "ck", ghi: "khách gửi bill", chuyenHan: true }, G1);
    assert.ok(!W.xem(G1).giu.some((x) => x.conv === "111_2"), "Chuyển hẳn: rút khỏi Đang giữ");
    assert.equal(W.xem(SA).chuyen.length, 0, "không hiện trùng 2 dòng bên Sales");
    assert.equal(W.xem(SA).guiSales.filter((x) => !x.xong).length, 2);
    await W.lam("rutSales", { conv: "111_2" }, G1);
    assert.ok(W.xem(G1).giu.some((x) => x.conv === "111_2"), "Hoàn tác Chuyển hẳn: ca quay về GV");
    assert.equal(W.xem(SA).guiSales.filter((x) => !x.xong).length, 1);

    // 4. GV gửi yêu cầu trên hội thoại KHÔNG nằm trong Đang giữ (vd ca 111_77 AI đã lọc) vẫn gửi bình thường
    await W.lam("nhoSales", { conv: "111_77", ten: "HV Ngoài danh sách", nhom: "gap", ghi: "hẹn qua trung tâm 10h" }, G1);
    assert.equal(W.xem(SA).guiSales[0].conv, "111_77", "Gấp / Khác đứng đầu hàng bên Sales");

    // 5. Sales nhắn trả lời khách 111_1 trên Pancake → tự tick xong (kieu: "pancake"); GV thấy tên Sales + giờ xong
    W.tin["111_1"] = [{ ms: Date.now() + 2 * P, gv: true, nguoi: "Bán Hàng" }];
    W.qua(5 * P); await W.chay();
    const gs1 = W.xem(G1, { conv: "111_1" }).guiSalesMoi;
    assert.equal(gs1.xong.ai, "Bán Hàng");
    assert.equal(gs1.xong.kieu, "pancake");

    // 6. Qua 03:00 sáng hôm sau: ca 111_1 Đã xong tự biến mất, ca 111_77 chưa xử lý vẫn giữ nguyên; Sales bấm Trả lại GV kèm lời dặn thì ca nhảy thẳng về Đang giữ của đúng GV đã gửi
    W.ca = [{ id: "G1", ten: "Giả Một", con: 330, vao: -210 }];
    W.qua(215 * P); await W.chay(); // 03:10 sáng 17/12
    assert.deepEqual(W.xem(SA).guiSales.map((r) => [r.conv, Boolean(r.xong)]), [["111_77", false]]);
    assert.equal(W.xem(G1).guiSales.length, 1, "bên GV cũng thấy danh sách Đã gửi Sales của mình trong Checklist");
    await W.lam("xongSales", { conv: "111_77", kq: "tra", ghi: "đã nhận CK, gửi thêm 1 dòng nhạc" }, SA);
    assert.equal(W.xem(G1, { conv: "111_77" }).guiSalesMoi.xong.kieu, "tra");
    const giuLai = W.xem(G1).giu.find((x) => x.conv === "111_77");
    assert.ok(giuLai, "Sales bấm Trả lại GV → ca nhảy thẳng lại vào Đang giữ của đúng GV đã gửi");
    assert.equal(giuLai.traLoi.vai, "sales");
    assert.equal(giuLai.traLoi.ghi, "đã nhận CK, gửi thêm 1 dòng nhạc");
    // GV trả lời khách trên Pancake → tự tick xong (kể cả ca không nằm trong HV)
    W.tin["111_77"] = [{ ms: Date.now() + 2 * P, gv: true, nguoi: "Giả Một" }];
    W.qua(5 * P); await W.chay();
    assert.ok(!W.xem(G1).giu.some((x) => x.conv === "111_77"), "GV trả lời xong thì tự tick rời Đang giữ");
  } finally {
    if (W) W.H.don();
    Date.now = that;
  }
});

test("17/12 thầy: ⋯ 'Yêu cầu hỗ trợ' chỉ hiện GV có giờ ca còn trong thời gian đếm ngược, đẩy qua danh sách GV kia như request Sales trong khi bên này vẫn đếm ngược; 'Báo cáo' trả lý do về danh sách theo dõi của Sales", async () => {
  // G1 trực 90p, G2 trực 90p (đủ giờ cho hạn 30p của ca), G3 chỉ còn 15p (< hạn 30p của ca → không được chọn hỗ trợ)
  const W = await dung({ ca: [["G1", 90, { check: true }], ["G2", 90, { check: true }]] });
  W.ca.push({ id: "G3", ten: "Giả Ba", con: 15, check: true });
  W.hv(1, [[20, "hv", "clip"]]);
  await W.chay();
  const rowG1 = W.xem(G1).giu.find((x) => x.conv === "111_1");
  assert.ok(rowG1);
  assert.deepEqual(rowG1.hoTroDuoc.map((g) => g.id), ["G2"], "chỉ lọc ra G2 (hết ca >= hạn đếm ngược), loại G3 sắp hết ca");

  // Chọn G3 không đủ giờ → từ chối
  const rSaiGio = await W.lam("thoat", { conv: "111_1", kieu: "hotro", gvId: "G3", ghi: "nhờ chấm giúp" }, G1);
  assert.match(rSaiGio.loi, /không còn đủ thời gian/);

  // G1 yêu cầu G2 hỗ trợ → ca hiện ở CẢ G1 (vẫn đếm ngược + ghi Đã yêu cầu G2) LẪN G2 (đầu danh sách như request gấp)
  const rOk = await W.lam("thoat", { conv: "111_1", kieu: "hotro", gvId: "G2", ghi: "nhờ nghe giúp đoạn nhịp" }, G1);
  assert.equal(rOk.ok, true);
  assert.equal(W.xem(G1).giu.find((x) => x.conv === "111_1").hoTro[0].ten, "Giả Hai");
  const benG2 = W.xem(G2).giu.find((x) => x.conv === "111_1");
  assert.equal(benG2.laHoTro, true);
  assert.equal(benG2.nhom, "gap");
  assert.match(benG2.ghi, /Giả Một yêu cầu hỗ trợ.*nhờ nghe giúp đoạn nhịp/);

  // G2 trả lời khách trên Pancake → tính WU cho G2, ca tự biến mất khỏi CẢ G1 lẫn G2
  const lucTra = Date.now() + 10e3;
  W.hoi["111_1"].ev.push({ ms: lucTra, ai: "gv", k: "chu" });
  W.tin["111_1"] = [{ ms: lucTra, gv: true, nguoi: "Giả Hai" }];
  W.qua(4 * P); await W.chay();
  assert.ok(!W.xem(G1).giu.some((x) => x.conv === "111_1"));
  assert.ok(!W.xem(G2).giu.some((x) => x.conv === "111_1"));
  assert.ok(W.xem(G2).ca.wu > 0, "WU cộng cho GV đã trả lời (G2)");

  // Sales gửi Phản hồi gấp → GV bấm Báo cáo → kết quả + lý do trả thẳng về danh sách yeuCau của Sales (cả lúc chờ QL lẫn lúc QL huỷ)
  await W.lam("nho", { conv: "111_88", ten: "Khách hỏi việc ngoài", viec: "gap", ghi: "nhờ thầy xem" }, SA);
  const giu88 = W.xem(G1).giu.some((x) => x.conv === "111_88") ? G1 : G2;
  await W.lam("thoat", { conv: "111_88", kieu: "sai", ghi: "khách chỉ hỏi giá đàn" }, giu88);
  const ycCho = W.xem(SA).yeuCau.find((r) => r.conv === "111_88");
  assert.equal(ycCho.sai.ghi, "khách chỉ hỏi giá đàn", "Sales thấy ngay lý do GV báo cáo trong bảng theo dõi");
  await W.lam("nhan", { conv: "111_88", kq: "huy", ghi: "đúng là việc Sales" }, QL);
  const ycHuy = W.xem(SA).yeuCau.find((r) => r.conv === "111_88");
  assert.equal(ycHuy.xong.kieu, "huy");
  assert.equal(ycHuy.bao.ghi, "khách chỉ hỏi giá đàn", "sau khi QL huỷ, Sales vẫn thấy rõ GV nào báo cáo và lý do");
  W.H.don();
});

test("17/12 kiểm toán: tên Sales thật trên Pancake không tick nhầm ca yêu cầu GV, vẫn tự tick ca GV→Sales khi nhan-su dùng Sales 1; nho() cập nhật tên thay 'Học viên'; CSKH nhận danh sách yeuCau riêng; bỏ chữ 'Bạn'", async () => {
  const W = await dung({ ca: [["G1", 120, { check: true }]] });
  // Giả lập nhan-su.json thực tế: Sales đang để tên đánh số "Sales 1", còn trên Pancake Sales nhắn bằng tên thật "Thu Thảo"
  const nsAo = [
    { id: "G1", ten: "Giả Một", vai: "gv" },
    { id: "Q1", ten: "QL", vai: "ql" },
    { id: "S1", ten: "Sales 1", vai: "sales" },
    { id: "C1", ten: "CSKH 1", vai: "cskh" },
  ];
  W.d.nhanSu = async () => nsAo;

  // 1. Sales gửi Check trình độ (tạm thiếu tên → "Học viên"), rồi gửi thêm Phản hồi gấp kèm tên thật → v.ten được cập nhật
  await W.lam("nho", { conv: "111_91", viec: "check" }, SA);
  assert.equal(W.xem(SA).yeuCau.find((r) => r.conv === "111_91").ten, "Học viên");
  await W.lam("nho", { conv: "111_91", ten: "Khách Tên Thật", viec: "gap", ghi: "cần gấp" }, SA);
  assert.equal(W.xem(SA).yeuCau.find((r) => r.conv === "111_91").ten, "Khách Tên Thật");

  // 2. Nhân viên Sales tên thật (chưa khớp "Sales 1") nhắn cho khách 111_91 trên Pancake → KHÔNG được tick nhầm ca của GV!
  W.tin["111_91"] = [{ ms: Date.now() + 2 * P, gv: true, nguoi: "Thu Thảo" }];
  W.qua(5 * P); await W.chay();
  assert.ok(W.xem(G1).giu.some((r) => r.conv === "111_91"), "tin của Sales tên thật không được tick nhầm yêu cầu GV");

  // 3. GV trả lời khách 111_91 → tự tick xong bình thường
  W.tin["111_91"].push({ ms: Date.now() + 2 * P, gv: true, nguoi: "Giả Một" });
  W.qua(5 * P); await W.chay();
  assert.ok(!W.xem(G1).giu.some((r) => r.conv === "111_91"), "GV trả lời mới tick xong");

  // 4. GV gửi yêu cầu cho Sales → nhân viên Sales tên thật ("Thu Thảo") nhắn trên Pancake → TỰ TICK XONG khi nhan-su còn "Sales 1" (còn GV nhắn thì không)
  await W.lam("nhoSales", { conv: "111_92", ten: "Khách Hỏi Sách", nhom: "sach", ghi: "hỏi ship" }, G1);
  W.tin["111_92"] = [{ ms: Date.now() + 2 * P, gv: true, nguoi: "Giả Một" }];
  W.qua(5 * P); await W.chay();
  assert.equal(W.xem(G1, { conv: "111_92" }).guiSalesMoi.xong, null, "GV nhắn không được tự tick yêu cầu GV → Sales");
  W.tin["111_92"].push({ ms: Date.now() + 2 * P, gv: true, nguoi: "Thu Thảo" });
  W.qua(5 * P); await W.chay();
  assert.equal(W.xem(G1, { conv: "111_92" }).guiSalesMoi.xong.ai, "Thu Thảo");

  // 5. CSKH gửi Phản hồi gấp → CSKH nhận danh sách yeuCau của riêng CSKH (không lẫn yêu cầu Sales)
  await W.lam("nho", { conv: "111_93", ten: "HV CSKH Nhờ", viec: "gap", ghi: "hỏi giáo trình" }, CS);
  const ycCskh = W.xem(CS).yeuCau;
  assert.deepEqual(ycCskh.map((r) => r.conv), ["111_93"]);
  assert.ok(!W.xem(SA).yeuCau.some((r) => r.conv === "111_93"), "Sales không lẫn yêu cầu của CSKH");

  // 5b. Ca guiSales cũ bị lưu "Học viên": khi ai đó mở hội thoại (xem gửi kèm tên từ Pancake) thì tự cập nhật ngay sang tên thật
  await W.lam("nhoSales", { conv: "111_94", nhom: "khoa", ghi: "hỏi gia hạn" }, G1);
  assert.equal(W.xem(SA).guiSales.find((r) => r.conv === "111_94").ten, "Học viên");
  assert.equal(W.xem(SA, { conv: "111_94", ten: "Khách Mới Đăng Ký" }).guiSales.find((r) => r.conv === "111_94").ten, "Khách Mới Đăng Ký");
  assert.equal(W.xem(SA).guiSales.find((r) => r.conv === "111_94").ten, "Khách Mới Đăng Ký", "đã lưu bền tên thật vào sổ");

  // 6. Không còn đại từ "Bạn" trong lỗi batDau
  assert.doesNotMatch((await W.lam("batDau", { ly: "tới sớm", luon: true }, G1)).loi, /\bBạn\b/i);
  W.H.don();
});

test("17/12 thầy: tab Đang theo dõi của Sales — tự thêm, ghi chú ngắn, đánh dấu Đã xong lưu trữ bền (qua 03:00 vẫn còn), Gỡ thì xoá hẳn không vào Đã xong, riêng tư theo từng Sales", async () => {
  const that = Date.now;
  let W;
  try {
    Date.now = () => Date.UTC(2026, 11, 17, 15, 0); // 22:00 VN
    W = await dung({ ca: [["G1", 120]] });
    const SA2 = { id: "S2", ten: "Sales Hai", vai: "sales" };

    // 1. GV không có quyền gọi theoDoi
    assert.match((await W.lam("theoDoi", { hanhDong: "them", conv: "111_1", ten: "Khách A" }, G1)).loi, /Chưa có quyền/);

    // 2. Sales 1 thêm 2 khách (Khách A và Khách B) + ghi chú ngắn cho Khách A
    await W.lam("theoDoi", { hanhDong: "them", conv: "111_1", ten: "Khách Đeo Đuổi" }, SA);
    await W.lam("theoDoi", { hanhDong: "them", conv: "111_2", ten: "Khách Sẽ Gỡ" }, SA);
    await W.lam("theoDoi", { hanhDong: "ghi", conv: "111_1", ghi: "hẹn tối nay chuyển khoản" }, SA);
    assert.equal(W.xem(SA).theoDoi.find((r) => r.conv === "111_1").ghi, "hẹn tối nay chuyển khoản");
    assert.equal(W.xem(SA2).theoDoi.length, 0, "danh sách Đang theo dõi riêng theo từng Sales");

    // 3. Khách A bấm Đã xong → xuống kho lưu trữ Đã xong (có xong.luc); Khách B bấm Gỡ → biến mất hẳn (không vào Đã xong)
    await W.lam("theoDoi", { hanhDong: "xong", conv: "111_1" }, SA);
    await W.lam("theoDoi", { hanhDong: "bo", conv: "111_2" }, SA);
    let td = W.xem(SA).theoDoi;
    assert.equal(td.length, 1);
    assert.equal(td[0].conv, "111_1");
    assert.ok(td[0].xong?.luc, "ca Done có mốc xong");

    // 4. Qua 03:00 sáng hôm sau: ca Đã xong trong Đang theo dõi VẪN lưu trữ (không bị tự dọn như yêu cầu chờ GV)
    W.qua(10 * 3600e3);
    td = W.xem(SA).theoDoi;
    assert.equal(td.length, 1, "ca Đã xong được lưu trữ bền qua ngày");
    assert.equal(td[0].ghi, "hẹn tối nay chuyển khoản");

    // 5. Có thể đưa lại lên Đang theo dõi (moLai)
    await W.lam("theoDoi", { hanhDong: "moLai", conv: "111_1" }, SA);
    assert.equal(W.xem(SA).theoDoi[0].xong, null);
  } finally {
    if (W) W.H.don();
    Date.now = that;
  }
});

test("17/12 soát: tên Pancake khác tên nhân sự khớp đúng GV và chỉ đúng vai (trước đây 'Thu Nguyen' bị coi cả là Sales, 'Hạ Trắng'/'Thieu Oscar Luong' không khớp ai nên không cộng WU)", async () => {
  const H = hopCat(["server/checklist.mjs", "server/khung-phan-cong.mjs", "server/checklist-ai.mjs", "server/che-ten.mjs", ...(CO_DH ? ["lib/dong-hanh.mjs"] : [])]);
  try {
    const { laAi } = await H.nap("server/checklist.mjs");
    const ds = [{ id: "a", ten: "Minh Thư", vai: "gv" }, { id: "b", ten: "Xuân Nhiên", vai: "gv" }, { id: "c", ten: "Vĩnh Thiệu", vai: "gv" }, { id: "s", ten: "Sales 1", vai: "sales" }, { id: "k", ten: "CSKH 1", vai: "cskh" }];
    assert.deepEqual(["Thu Nguyen", "Hạ Trắng", "Thieu Oscar Luong"].map((t) => laAi(t, ds)?.id), ["a", "b", "c"], "khớp đúng GV");
    for (const t of ["Thu Nguyen", "Hạ Trắng", "Thieu Oscar Luong"]) {
      assert.equal(laAi(t, ds, "sales"), null, `${t} không phải Sales`);
      assert.equal(laAi(t, ds, "cskh"), null, `${t} không phải CSKH`);
    }
    assert.equal(laAi("Sales 1", ds, "sales")?.id, "s");
  } finally { H.don(); }
});

test("SỞ Y TẾ 17/12 (bài học 3): Quản lý nhận yêu cầu của cả Sales lẫn CSKH (khung tự lọc), nhân viên thật chỉ nhận của vai mình", async () => {
  const W = await dung({ ca: [["G1", 120]] }); await W.chay();
  assert.ok((await W.lam("nho", { conv: "111_80", viec: "gap", ghi: "cần gấp", ten: "Khách Sales" }, SA)).ok);
  assert.ok((await W.lam("nho", { conv: "111_81", viec: "gap", ghi: "cần gấp", ten: "Khách CSKH" }, CS)).ok);
  const vai = (ds) => ds.map((r) => [r.conv, r.nho.vai]).sort();
  assert.deepEqual(vai(W.xem(QL).yeuCau), [["111_80", "sales"], ["111_81", "cskh"]], "Quản lý nhận đủ hai loại, mỗi dòng có vai người gửi");
  assert.deepEqual(vai(W.xem(SA).yeuCau), [["111_80", "sales"]]);
  assert.deepEqual(vai(W.xem(CS).yeuCau), [["111_81", "cskh"]]);
  W.H.don();
});

test("BÍ THƯ 17/12 (sửa 24/12): Quản lý tạm dừng phân công thì ca học viên chỉ thấy lý do tạm dừng, không có 'dự kiến giao cho X'; ca gửi tay vẫn giao; bỏ tạm dừng thì có lại", async () => {
  const W = await dung({ ca: [["G1", 120]] }); await W.chay();
  await W.lam("dung", { dung: true }, QL);
  const c = W.hv(1, [[20, "hv", "clip"]]); await W.chay();
  let m = W.xem(SA, { conv: c }).moi;
  assert.deepEqual([m.tt, m.ly, m.cho], ["cho", "Quản lý đang tạm dừng phân công", null]);
  // 24/12 BÍ THƯ (GV-BOT-1-1): ca Sales gửi tay vẫn được giao khi tạm dừng
  await W.lam("nho", { conv: "111_85", viec: "gap", ghi: "cần gấp", ten: "Khách" }, SA); await W.chay();
  m = W.xem(SA, { conv: "111_85" }).moi; assert.deepEqual([m.tt, W.so()["111_85"].giu.id], ["giu", "G1"]);
  assert.equal(W.so()[c].tt, "cho", "ca học viên vẫn nằm chờ");
  await W.lam("dung", { dung: false }, QL);
  m = W.xem(SA, { conv: c }).moi;
  assert.ok(m.tt === "giu" || m.cho?.ai, "bỏ tạm dừng: được giao hoặc có dự kiến giao");
  W.H.don();
});

test("18/12 thầy: ghi chú qua lại GV ↔ Sales/CSKH dưới 3 ký tự không gửi được, cả ô bắt buộc lẫn ô không bắt buộc đã gõ", async () => {
  const W = await dung({ ca: [["G1", 120]] }); await W.chay();
  const SALES = SA, CSKH = { id: "C9", ten: "CSKH Giả", vai: "cskh" };
  for (const ai of [SALES, CSKH]) {
    for (const ghi of ["", "ab", "  ab  "]) assert.equal((await W.lam("nho", { conv: "111_90", viec: "gap", ghi }, ai)).loi, "Ghi ngắn nội dung cần GV xử lý", `${ai.vai} Phản hồi gấp "${ghi}"`);
    assert.ok((await W.lam("nho", { conv: "111_9" + (ai === SALES ? 1 : 2), viec: "gap", ghi: " abc " }, ai)).ok, "đủ 3 ký tự sau khi bỏ khoảng trắng");
  }
  assert.ok((await W.lam("nho", { conv: "111_93", viec: "check" }, SALES)).ok, "Check trình độ không có ô ghi chú: vẫn gửi được");
  // GV gửi Sales
  assert.equal((await W.lam("nhoSales", { conv: "111_94", nhom: "gap", ghi: "ab" }, G1)).loi, "Ghi ngắn nội dung cần Sales xử lý");
  assert.equal((await W.lam("nhoSales", { conv: "111_94", nhom: "sach", ghi: "ab" }, G1)).loi, "Ghi ít nhất 3 ký tự, hoặc để trống");
  assert.ok((await W.lam("nhoSales", { conv: "111_94", nhom: "sach", ghi: "" }, G1)).ok, "không bắt buộc: để trống được");
  // Sales trả lại GV / đã lo xong
  assert.equal((await W.lam("xongSales", { conv: "111_94", kq: "xong", ghi: "ok" }, SALES)).loi, "Ghi ít nhất 3 ký tự, hoặc để trống", "Đã lo xong: gõ 2 ký tự thì chặn");
  // thầy 18/12: "Trả lại GV" "bắt buộc ghi chú nhé"
  for (const ghi of ["", "ok", " ok "]) assert.equal((await W.lam("xongSales", { conv: "111_94", kq: "tra", ghi }, SALES)).loi, "Ghi ngắn điều GV cần làm tiếp", `Trả lại GV "${ghi}"`);
  assert.ok((await W.lam("xongSales", { conv: "111_94", kq: "tra", ghi: "gọi lại khách" }, SALES)).ok);
});

// 19/12 Q12 (thầy: "bot sẽ khai tử"): Checklist thay bot báo web Đăng ký ca "Bài đã trả về" khi GV hết ca, kể cả ca ngắn lại vì
// đổi giờ hay nghỉ sớm Quản lý đã duyệt (lịch ca-truc của web đã tính sẵn), và báo người nhận lại. Web chỉ hiện, không giao.
test("19/12 Q12: ca ngắn lại (đổi giờ, nghỉ sớm) thì việc đang giữ đi luật hết ca; báo web bài trả về rồi người nhận lại, cùng mã", async () => {
  const W = await dung({ ca: [["G1", 60], ["G2", 60]] }); const gui = []; W.d.traVe = async (ds) => { gui.push(structuredClone(ds)); return { ok: true, nhan: ds.length }; };
  const c = W.hv(1, [[50, "hv", "clip"]]); await W.chay();
  const chu = W.xem(G1).giu.length ? G1 : G2, khac = chu === G1 ? G2 : G1;
  assert.deepEqual(gui, [], "chưa trả gì thì không gửi");
  // Quản lý duyệt nghỉ sớm: web bỏ các giờ còn lại ⇒ ca-truc báo người giữ hết ca từ đầu giờ đang chạy
  W.ca.find((g) => g.id === chu.id).con = -1; await W.chay();
  assert.equal(W.xem(chu).ca, null); assert.equal(W.xem(khac).giu[0].conv, c, "trả hàng chờ, người đang trực nhận");
  // Uỷ ban lượt 37: trả về và giao lại trong cùng một vòng ⇒ GỘP một dòng (web trả 500 khi một lần gửi có hai dòng cùng mã).
  assert.ok(gui.every((lan) => new Set(lan.map((x) => x.ma)).size === lan.length), "một lần gửi không có hai dòng cùng mã");
  const tat = gui.flat();
  assert.equal(tat.length, 1, "một dòng: trả về kèm người nhận lại");
  const [tra] = tat;
  assert.deepEqual([tra.gv, tra.hv, tra.cid, tra.page, tra.lyDo, tra.giaoLai], [chu.id, "Học viên 1", c, "LON", "ca ngắn lại: nghỉ sớm", khac.ten]);
  assert.match(tra.traLuc, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+07:00$/); assert.match(tra.giaoLuc, /\+07:00$/); assert.match(tra.giaoLaiLuc, /\+07:00$/);
  await W.chay(); assert.equal(gui.flat().length, 1, "không gửi lại dòng đã gửi");
  W.H.don();
});

test("19/12 Q12: hết ca đúng giờ ghi 'hết ca'; câu hỏi chưa đáp thì Quản lý giữ; GV hỗ trợ nhận hẳn", async () => {
  const W = await dung({ ca: [["G1", 60]] }); const gui = []; W.d.traVe = async (ds) => { gui.push(...structuredClone(ds)); return { ok: true }; };
  const a = W.hv(1, [[50, "hv", "clip"]]); await W.chay(); assert.equal(W.xem(G1).giu[0].conv, a);
  await W.lam("thoat", { conv: a, kieu: "hoi", ghi: "bài khó quá" }, G1);
  W.qua(61 * P); await W.chay();
  assert.equal(W.so()[a].tt, "ql");
  assert.deepEqual(gui.map((x) => [x.cid, x.gv, x.lyDo, x.giaoLai]), [[a, "G1", "hết ca", "Quản lý"]]);
  W.H.don();

  const V = await dung({ ca: [["G1", 60], ["G2", 60]] }); const gui2 = []; V.d.traVe = async (ds) => { gui2.push(...structuredClone(ds)); return { ok: true }; };
  const b = V.hv(1, [[50, "hv", "clip"]]); await V.chay();
  const chu = V.xem(G1).giu.length ? G1 : G2, khac = chu === G1 ? G2 : G1;
  assert.equal((await V.lam("thoat", { conv: b, kieu: "hotro", gvId: khac.id, ghi: "nhờ nghe giúp" }, chu)).ok, true);
  V.ca.find((g) => g.id === khac.id).con = 200;
  V.qua(61 * P); await V.chay();
  assert.equal(V.so()[b].giu.id, khac.id);
  assert.deepEqual(gui2.map((x) => [x.cid, x.gv, x.lyDo, x.giaoLai]), [[b, chu.id, "hết ca", khac.ten]]);
  V.H.don();
});

test("19/12 Q12: web chưa có cửa (404) hay tắt thì giữ hàng chờ, 5 phút sau thử lại; quá 2 ngày thì bỏ", async () => {
  const W = await dung({ ca: [["G1", 60], ["G2", 60]] }); let lan = 0, mo = false; const gui = [];
  W.d.traVe = async (ds) => { lan++; if (!mo) return { loi: "web chưa có cửa nhận bài trả về" }; gui.push(...ds); return { ok: true }; };
  const c = W.hv(1, [[50, "hv", "clip"]]); await W.chay();
  const chu = W.xem(G1).giu.length ? G1 : G2;
  W.ca.find((g) => g.id === chu.id).con = -1; await W.chay();
  assert.equal(lan, 1); assert.equal(W.H.doc("checklist/so.json").guiTraVe.length, 1, "trả về và giao lại cùng mã: gộp một dòng");
  await W.chay(); assert.equal(lan, 1, "chưa tới 5 phút: không gõ cửa lại");
  mo = true; W.qua(5 * P + 1000); await W.chay();
  assert.equal(lan, 2); assert.equal(gui.length, 1); assert.ok(gui[0].giaoLai); assert.equal(W.H.doc("checklist/so.json").guiTraVe.length, 0);
  assert.equal(gui[0].cid, c);
  W.H.don();
  const V = await dung({ ca: [["G1", 60], ["G2", 60]] }); let n = 0; V.d.traVe = async () => (n++, { loi: "tắt" });
  V.hv(1, [[50, "hv", "clip"]]); await V.chay(); const ai = V.xem(G1).giu.length ? G1 : G2;
  V.ca.find((g) => g.id === ai.id).con = -1; await V.chay(); assert.equal(V.H.doc("checklist/so.json").guiTraVe.length, 1);
  const cu = V.H.doc("checklist/so.json").guiTraVe[0].ma;
  V.qua(2 * 864e5 + 1000); await V.chay();
  assert.ok(!V.H.doc("checklist/so.json").guiTraVe.some((x) => x.ma === cu), "quá 2 ngày thì bỏ");
  V.H.don();
});

test("19/12 BÍ THƯ: ca bị cắt vì nghỉ sớm thì không kéo dài theo phút vào trễ; đổi giờ thường vẫn kéo dài như cũ", async () => {
  const dungTre = async () => {
    const W = await dung({ ca: [["G1", 60]], vao: 25 }); const c = W.hv(1, [[50, "hv", "clip"]]); W.hv(2, [[45, "hv", "clip"]]); await W.chay();
    W.hoi[c].ev.push({ ms: Date.now() - 3 * P, ai: "gv", k: "tin" }); W.tin[c] = [{ ms: Date.now() - 3 * P, gv: true, nguoi: "Một Giả" }];
    await tre(W, 1); assert.equal(xemSau(W, 1, G1).ca.tre, 22); return W;
  };
  const gui = [];
  // Nghỉ sớm: Quản lý duyệt bỏ từ giờ đang chạy ⇒ cuối ca mới đã qua ⇒ rời ca ngay, không cộng 22 phút trễ
  const W = await dungTre(); W.d.traVe = async (ds) => { gui.push(...ds); return { ok: true }; };
  W.ca[0].con = -1; await W.chay();
  assert.equal(W.xem(G1).ca, null, "GV đã xin về: việc rời đúng giờ mới");
  assert.ok(gui.length && gui.every((x) => x.lyDo === "ca ngắn lại: nghỉ sớm"));
  W.H.don();
  // Đổi giờ thường: bỏ giờ chưa tới ⇒ cuối ca mới vẫn cộng phút trễ
  const V = await dungTre(); const gui2 = []; V.d.traVe = async (ds) => { gui2.push(...ds); return { ok: true }; };
  V.ca[0].con = 10; await V.chay();
  const ca = V.xem(G1).ca; assert.equal(ca.tre, 22); assert.equal(ca.den, V.goc + (10 + 22) * P);
  V.qua(33 * P); await V.chay();
  assert.equal(V.xem(G1).ca, null);
  assert.ok(gui2.length && gui2.every((x) => x.lyDo === "ca ngắn lại: đổi giờ"), "đổi giờ thường ghi đúng lý do, không lẫn nghỉ sớm");
  V.H.don();
});

test("19/12 BÍ THƯ: việc đã trả mà có người trả lời học viên trước khi giao lại ⇒ gửi lại cùng mã, giao lại = người trả lời (không nhận ra thì \"không rõ\"), lúc trả lời; mã dưới 80 ký tự", async () => {
  const W = await dung({ ca: [["G1", 60]] }); const gui = []; W.d.traVe = async (ds) => { gui.push(...ds); return { ok: true }; };
  const c = W.hv(1, [[50, "hv", "clip"]]); await W.chay(); assert.equal(W.xem(G1).giu[0].conv, c);
  W.ca[0].con = -1; await W.chay(); // không còn ai trong ca: việc nằm hàng chờ
  assert.equal(W.so()[c].tt, "cho"); assert.equal(gui.length, 1);
  const luc = Date.now() - 3 * P; W.hoi[c].ev.push({ ms: luc, ai: "gv", k: "tin" }); W.tin[c] = [{ ms: luc, gv: true, nguoi: "Hai Giả" }]; // tên Pancake của G2 (như "Một Giả" của G1)
  await W.chay();
  assert.equal(W.so()[c].tt, "xong");
  assert.equal(gui.length, 2); assert.equal(gui[1].ma, gui[0].ma);
  assert.deepEqual([gui[1].giaoLai, Date.parse(gui[1].giaoLaiLuc)], ["Giả Hai", Math.floor(luc / 1000) * 1000], "nhận ra qua danh sách nhân sự: ghi tên nhân sự");
  await W.chay(); assert.equal(gui.length, 2);
  W.H.don();
  // BÍ THƯ 19/12: không nhận ra người trả lời (tên Pancake ngoài danh sách nhân sự) ⇒ "không rõ", không ghi "Quản lý", không ghi tên Pancake
  const X = await dung({ ca: [["G1", 60]] }); const gx = []; X.d.traVe = async (ds) => { gx.push(...ds); return { ok: true }; };
  const cx = X.hv(1, [[50, "hv", "clip"]]); await X.chay(); X.ca[0].con = -1; await X.chay();
  const lx = Date.now() - 3 * P; X.hoi[cx].ev.push({ ms: lx, ai: "gv", k: "tin" }); X.tin[cx] = [{ ms: lx, gv: true, nguoi: "Người Lạ Trên Trang" }];
  await X.chay();
  assert.equal(X.so()[cx].tt, "xong");
  assert.equal(gx.length, 2); assert.equal(gx[1].ma, gx[0].ma);
  assert.deepEqual([gx[1].giaoLai, Date.parse(gx[1].giaoLaiLuc)], ["không rõ", Math.floor(lx / 1000) * 1000]);
  X.H.don();
  const M = await dung(), dai = "pzl_u_" + "9".repeat(60) + "_" + "8".repeat(20), now = Date.now();
  const m1 = M.M.maTraVe(dai, "NS01", now), m2 = M.M.maTraVe(dai.slice(0, -1) + "7", "NS01", now);
  assert.ok(m1.length <= 80 && m2.length <= 80); assert.notEqual(m1, m2, "hai hội thoại dài khác nhau không trùng mã");
  assert.equal(M.M.maTraVe("111_1", "NS01", now), `cl|111_1|NS01|${now}`);
  M.H.don();
});

test("19/12 BÍ THƯ: AI nhận ra hoàn tiền, nghỉ học hẳn ⇒ nhãn QL, không giao GV, Quản lý giữ; GV đang giữ cũng bị lấy về Quản lý", async () => {
  const W = await dung({ ai: true });
  const a = W.hv(1, [[50, "hv", "tin"]]), b = W.hv(2, [[40, "hv", "clip"]]);
  W.ai[a] = '{"cac":["ql"],"gap":true,"lydo":"đòi hoàn tiền"}';
  W.ai[b] = '{"cac":["sua-bai","ql"],"gap":false,"lydo":"gửi clip, xin nghỉ hẳn"}';
  await W.chay(); await W.cho(); await W.chay(); await W.cho(); await W.chay();
  for (const c of [a, b]) {
    const v = W.so()[c];
    assert.equal(v.tt, "ql", c); assert.equal(v.nhanQL, true); assert.equal(v.giu, undefined);
    assert.ok(![...W.xem(G1).giu, ...W.xem(G2).giu].some((x) => x.conv === c), "không nằm ở GV nào");
  }
  const ql = W.xem(QL).chuyen.filter((x) => [a, b].includes(x.conv));
  assert.equal(ql.length, 2);
  assert.ok(ql.every((x) => x.kieu === "ql" && x.ai === "Máy (AI)" && /^Nhãn QL: /.test(x.ghi)));
  assert.equal(W.so()[b].loai, "sua-bai", "Quản lý trả lại GV thì vẫn là Sửa bài");
  W.H.don();
});

test("19/12 BÍ THƯ: việc giao trong 30 phút cuối ca giữ đủ 30 phút từ lúc giao, GV vẫn thấy sau giờ hết ca, hết hạn mới trả; nghỉ sớm thì trả ngay", async () => {
  const W = await dung({ ca: [["G1", 20]] }); const gui = []; W.d.traVe = async (ds) => { gui.push(...ds); return { ok: true }; };
  const c = W.hv(1, [[50, "hv", "clip"]]); await W.chay();
  const giao = Date.now(); assert.equal(W.so()[c].giu.id, "G1");
  assert.equal(W.so()[c].giu.han, giao + 30 * P, "hạn đủ 30 phút, lấn qua giờ hết ca");
  W.ca.push({ id: "G2", ten: G2.ten, con: 120 });
  W.qua(22 * P); await W.chay();
  assert.equal(W.so()[c].giu.id, "G1", "hết ca đúng giờ: không giật ca vừa nhận");
  const x = W.xem(G1); assert.equal(x.ca, null); assert.deepEqual(x.giu.map((r) => r.conv), [c], "GV vẫn thấy việc để làm cho xong");
  assert.equal(gui.length, 0);
  W.qua(9 * P); await W.chay(); // quá hạn 30 phút
  assert.equal(W.so()[c].giu.id, "G2"); assert.equal(W.xem(G1).giu, undefined);
  assert.deepEqual(gui.map((r) => [r.gv, r.lyDo, r.giaoLai]), [["G1", "hết ca", G2.ten]], "trả về và giao lại cùng vòng: một dòng");
  W.H.don();
  // nghỉ sớm: trả ngay dù còn trong hạn
  const V = await dung({ ca: [["G1", 20], ["G2", 120]] }); const c2 = V.hv(1, [[50, "hv", "clip"]]); await V.chay();
  const chu = V.so()[c2].giu.id; V.ca.find((g) => g.id === chu).con = -1; await V.chay();
  assert.notEqual(V.so()[c2].giu?.id, chu, "nghỉ sớm: rời GV ngay");
  V.H.don();
});

test("19/12 BÍ THƯ: Page lớn lấy hồ sơ làm chuẩn; ca đang chờ lệch tag HỌC VIÊN và hồ sơ chỉ liệt kê cho Quản lý, cách giao không đổi", async () => {
  const W = await dung();
  const a = W.hv(1, [[50, "hv", "clip"]]); // có hồ sơ, chưa có tag ⇒ lệch "hoso", vẫn giao
  const b = W.hv(2, [[50, "hv", "clip"]]); // có hồ sơ, có tag ⇒ không lệch
  W.hv(3, [[50, "hv", "clip"]], { bl: [[T() - 2, T() + 10]] }); // đang bảo lưu ⇒ không tính lệch
  W.hoi["111_9"] = { ten: "Khách tag", ev: [{ ms: Date.now() - 5 * P, ai: "hv", k: "hoi" }] }; // có tag, không hồ sơ ⇒ lệch "tag", không giao
  W.hoi["222_8"] = { ten: "Page nhỏ", ev: [{ ms: Date.now() - 5 * P, ai: "hv", k: "hoi" }] }; // không phải Page lớn
  W.hoi["111_7"] = { ten: "Đã trả lời", ev: [{ ms: Date.now() - 9 * P, ai: "hv", k: "hoi" }, { ms: Date.now() - 5 * P, ai: "gv", k: "tin" }] }; // không còn chờ
  W.tagHV = { luc: Date.now() - 60e3, ds: [b, "111_9", "222_8", "111_7", "111_3"] };
  await W.chay();
  assert.ok(W.so()[a] && W.so()[b], "cách giao không đổi"); assert.equal(W.so()["111_9"], undefined);
  const l = W.xem(QL).lech;
  assert.deepEqual(l.map((x) => [x.conv, x.kieu]).sort(), [["111_1", "hoso"], ["111_9", "tag"]]);
  assert.ok(l.every((x) => x.tu && x.ten && x.trang === "LON"));
  assert.equal(W.xem(G1).lech, undefined, "GV không thấy");
  W.tagHV = { luc: Date.now() - 3 * 24 * 3600e3, ds: [] }; await W.chay();
  assert.deepEqual(W.xem(QL).lech, [], "danh sách tag cũ quá 2 ngày thì không so"); assert.equal(W.xem(QL).lechCu, true);
  W.H.don();
});

test("Uỷ ban lượt 37: hàng chờ trả về có hai dòng cùng mã (sổ cũ trên đĩa, hay web tắt rồi mở) ⇒ gộp còn một dòng mang giaoLai, giữ thứ tự, web không bị kẹt", async () => {
  const W = await dung({ ca: [["G1", 60], ["G2", 60]] });
  const a = { ma: "cl|111_1|NS01|1", gv: "NS01", traLuc: "x" }, b = { ma: "cl|111_2|NS01|2", gv: "NS01", traLuc: "y" };
  assert.deepEqual(W.M.gopTraVe([a, b, { ...a, giaoLai: "Giả Hai", giaoLaiLuc: "z" }]), [{ ...a, giaoLai: "Giả Hai", giaoLaiLuc: "z" }, b]);
  // web tắt lúc trả, mở lại sau khi đã giao lại ⇒ lần gửi đầu chỉ có MỘT dòng mang giaoLai
  let mo = false; const gui = []; W.d.traVe = async (ds) => { if (!mo) return { loi: "tắt" }; gui.push(structuredClone(ds)); return new Set(ds.map((x) => x.ma)).size === ds.length ? { ok: true } : { loi: "500" }; };
  const c = W.hv(1, [[50, "hv", "clip"]]); await W.chay();
  const chu = W.xem(G1).giu.length ? G1 : G2; W.ca.find((g) => g.id === chu.id).con = -1; await W.chay();
  assert.equal(gui.length, 0); mo = true; W.qua(6 * P); await W.chay();
  assert.equal(gui.length, 1); assert.equal(gui[0].length, 1); assert.ok(gui[0][0].giaoLai); assert.equal(gui[0][0].cid, c);
  W.H.don();
});

test("BÍ THƯ sau lượt 37: một dòng web không nhận (lỗi theo dòng) thì bỏ dòng đó, ghi nhật ký, các dòng khác đi tiếp; không dòng nào qua hay lỗi cả cửa thì giữ nguyên", async () => {
  const W = await dung({ ca: [["G1", 60]] }); const nk = []; W.d.log = (x) => nk.push(x);
  const da = [], tung = [];
  W.d.traVe = async (ds) => { tung.push(ds.length); if (ds.some((x) => x.cid === "111_2")) return { loi: "web trả lỗi 500", dong: true }; da.push(...ds.map((x) => x.cid)); return { ok: true }; };
  for (const n of [1, 2, 3]) W.hv(n, [[50 - n, "hv", "clip"]]);
  await W.chay(); assert.equal(W.xem(G1).giu.length, 3);
  W.ca.find((g) => g.id === "G1").con = -1; await W.chay();
  assert.deepEqual(da.sort(), ["111_1", "111_3"], "hai dòng tốt vẫn tới web");
  assert.equal(W.H.doc("checklist/so.json").guiTraVe.length, 0, "dòng hỏng không nằm lại kẹt hàng");
  assert.ok(nk.some((x) => /web không nhận dòng cl\|111_2\|/.test(x) && /bỏ dòng này/.test(x)));
  assert.ok(tung.every((n) => n >= 1) && !("hong" in (W.H.doc("checklist/so.json").guiTraVe[0] || {})));
  W.H.don();
  // Uỷ ban lượt 37 lần 2: chỉ còn dòng hỏng thì KHÔNG bỏ (không dòng nào qua = lỗi cả cửa); có dòng khác qua được mới bỏ nó
  const V = await dung({ ca: [["G1", 60]] }); let n = 0; V.d.log = () => {};
  const guiV = []; V.d.traVe = async (ds) => { n++; guiV.push(...structuredClone(ds)); if (ds.some((x) => x.cid === "111_2")) return { loi: "web trả lỗi 500", dong: true }; return { ok: true }; };
  V.hv(2, [[50, "hv", "clip"]]); await V.chay(); V.ca.find((g) => g.id === "G1").con = -1; await V.chay();
  assert.equal(n, 1); assert.equal(V.H.doc("checklist/so.json").guiTraVe.length, 1);
  await V.chay(); assert.equal(n, 1, "chưa tới 5 phút");
  for (let i = 0; i < 4; i++) { V.qua(5 * P + 1000); await V.chay(); }
  assert.equal(n, 5); assert.equal(V.H.doc("checklist/so.json").guiTraVe.length, 1, "một mình hỏng mãi vẫn giữ");
  assert.ok(guiV.every((x) => !("hong" in x)), "không gửi ô lạ lên web");
  V.ca.find((g) => g.id === "G1").con = 60; V.hv(5, [[3, "hv", "clip"]]); await V.chay(); V.ca.find((g) => g.id === "G1").con = -1; V.qua(5 * P + 1000); await V.chay();
  assert.deepEqual(V.H.doc("checklist/so.json").guiTraVe, [], "có dòng khác qua được thì bỏ dòng hỏng");
  V.H.don();
  // Uỷ ban lượt 37 lần 2: web trả 500 cho MỌI lần gửi suốt 20 phút ⇒ giữ cả hàng, mỗi lượt gọi ít lần; web lên lại thì gửi đủ
  const Y = await dung({ ca: [["G1", 60]] }); let h = 0, len = false; const nkY = [], toi = []; Y.d.log = (x) => nkY.push(x);
  Y.d.traVe = async (ds) => { h++; if (!len) return { loi: "web trả lỗi 500", dong: true }; toi.push(...ds.map((x) => x.cid)); return { ok: true }; };
  for (const k of [1, 2, 3, 4]) Y.hv(k, [[50 - k, "hv", "clip"]]);
  await Y.chay(); Y.ca.find((g) => g.id === "G1").con = -1; await Y.chay();
  assert.ok(h <= 6, `một lượt gọi tối đa 6 lần với 4 dòng, thấy ${h}`);
  for (let i = 0; i < 4; i++) { Y.qua(5 * P + 1000); await Y.chay(); }
  assert.equal(Y.H.doc("checklist/so.json").guiTraVe.length, 4, "20 phút web hỏng: vẫn giữ cả 4 dòng");
  assert.ok(!nkY.some((x) => /bỏ dòng này/.test(x)), "không ghi bỏ dòng khi không dòng nào đi");
  len = true; Y.qua(5 * P + 1000); await Y.chay();
  assert.deepEqual(toi.sort(), ["111_1", "111_2", "111_3", "111_4"]); assert.equal(Y.H.doc("checklist/so.json").guiTraVe.length, 0);
  Y.H.don();
  // lỗi cả cửa (không có cờ dong): không chia lô, giữ nguyên cả hàng
  const X = await dung({ ca: [["G1", 60]] }); let m = 0; X.d.traVe = async () => (m++, { loi: "web Hồ sơ chưa chạy" });
  for (const k of [1, 2, 3]) X.hv(k, [[50 - k, "hv", "clip"]]);
  await X.chay(); X.ca.find((g) => g.id === "G1").con = -1; await X.chay();
  assert.equal(m, 1); assert.equal(X.H.doc("checklist/so.json").guiTraVe.length, 3);
  X.qua(3 * 864e5); await X.chay(); assert.equal(X.H.doc("checklist/so.json").guiTraVe.length, 0, "quá 2 ngày vẫn bỏ như cũ");
  X.H.don();
});

test("20/12: đọc tin Page nhỏ / Zalo trả thêm chữ (bỏ thẻ HTML) và cờ đính kèm, để xét nhắn chờ; không gọi Pancake thật", async () => {
  const H = hopCat(["server/checklist-tin.mjs"], { "lib/ai.mjs": 'export const env = { PANCAKE_PAGE_NHO_ID: "999", PANCAKE_PAGE_NHO_TOKEN: "khoa-gia" };\n' });
  const CLT = await H.nap("server/checklist-tin.mjs");
  globalThis.__PANCAKE_FETCH = async () => ({ ok: true, status: 200, json: async () => ({ messages: [
    { id: "1", inserted_at: "2026-12-18T02:50:00", from: { uid: "x", admin_name: "Một Giả" }, message: "<p>Đợi thầy  chút nhé</p>", attachments: [] },
    { id: "2", inserted_at: "2026-12-18T02:40:00", from: { id: "khach" }, message: "", attachments: [{ type: "video" }] }] }) });
  try {
    const tin = await CLT.tinTrang("999_5");
    assert.deepEqual(tin.map((m) => [m.gv, m.text, m.kem]), [[false, "", true], [true, "Đợi thầy chút nhé", false]]);
  } finally { delete globalThis.__PANCAKE_FETCH; H.don(); }
});

// BÍ THƯ 20/12 (Uỷ ban lượt 40 hỏi; lời thầy "nếu ngày 1 đã nghỉ"): ngày bắt đầu bảo lưu là ngày nghỉ đầu tiên ⇒ clip gửi trong ngày đó là TRONG bảo lưu.
test("20/12: clip gửi sáng ngày bắt đầu bảo lưu (nhập đợt sau đó) ⇒ trong bảo lưu: tầng bét, gợi hỏi huỷ; clip 23:30 đêm trước ⇒ trước bảo lưu, Sửa bài thường", async () => {
  const W = await dung({ ca: [["G1", 60]] });
  const sang = W.hv(1, [[50, "hv", "clip"]]); // 09:10 hôm nay, lúc đó chưa có đợt bảo lưu
  const dem = W.hv(2, [[10 * 60 + 30, "hv", "clip"]], { bl: [[T(), T() + 10]] }); // 23:30 hôm qua
  await W.chay(); assert.equal(W.so()[sang].loai, "sua-bai");
  W.the.A99001.bl = [[T(), T() + 10]]; // GV nhập đợt bảo lưu bắt đầu từ hôm nay
  await W.chay();
  const g = W.xem(G1).giu, ra = (c) => g.find((x) => x.conv === c);
  assert.deepEqual([W.so()[sang].loai, W.so()[sang].baoLuu, ra(sang).nhom, ra(sang).baoLuu], ["bao-luu", true, "bao-luu", "huy"]);
  assert.deepEqual([W.so()[dem].loai, W.so()[dem].truocBL, ra(dem).nhom], ["sua-bai", true, ""]);
  W.H.don();
});

// Câu 4, thầy chốt "số 2, chốt nhé" (20/12): end_on là NGÀY HỌC LẠI. Bảo lưu 7 ngày từ 01/12 thì nghỉ tới hết 07/12, 08/12 học lại.
test("20/12 điểm 4: ngày trước end_on còn bảo lưu (gửi bài là việc Bảo lưu); đúng ngày end_on là học lại (Sửa bài thường)", async () => {
  const W = await dung({ ca: [["G1", 60]] });
  const nghi = W.hv(1, [[50, "hv", "clip"]], { bl: [[T() - 6, T() + 1]] }); // hôm nay là ngày nghỉ cuối
  const hoc = W.hv(2, [[40, "hv", "clip"]], { bl: [[T() - 7, T()]] }); // hôm nay là ngày học lại
  await W.chay();
  assert.deepEqual([W.so()[nghi].loai, W.so()[nghi].baoLuu], ["bao-luu", true]);
  assert.deepEqual([W.so()[hoc].loai, !!W.so()[hoc].baoLuu], ["sua-bai", false]);
  const r = W.xem(G1).giu.find((x) => x.conv === hoc); assert.deepEqual([r.nhom, r.ghi], ["", ""]);
  W.H.don();
});

// ---- 20/12 BÍ THƯ: cụm "trước khi tắt bot" (thư Dũng 19/12 mục 4) ----
const nhatKy = (W) => { const d = `${W.H.goc}/data-private/checklist`; return fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.startsWith("nhat-ky-")).flatMap((f) => fs.readFileSync(`${d}/${f}`, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))) : []; };
/** Chữ tin học viên giả cho lưới đỡ: W.chat[conv] = "…"; còn lại như cũ. */
const chuTin = (W) => { const goc = W.d.doanChat; W.chat = {}; W.d.doanChat = async (c) => (c in W.chat ? [{ ms: Date.now() - 9 * P, vai: "hv", nguoi: "HV", text: W.chat[c] }] : goc(c)); };

test("20/12 mục 2: mẫu chữ hoàn tiền / nghỉ học / huỷ khoá: có dấu, không dấu; 'nghĩ học', 'đúng hạn', 'thời hạn', 'hoàn thành' không khớp", async () => {
  const W = await dung(); const M = W.M;
  for (const [t, ten] of [["dạ em muốn hoàn tiền ạ", "hoàn tiền"], ["cho em xin hoan tien", "hoàn tiền"], ["em xin hòan tiền", "hoàn tiền"], ["thầy trả lại học phí cho em", "trả lại tiền"],
    ["em xin nghỉ học luôn", "nghỉ học"], ["em bo hoc", "nghỉ học"], ["thôi học thầy ơi", "nghỉ học"], ["em nghỉ hẳn", "nghỉ hẳn"], ["em không học nữa", "không học nữa"],
    ["em huỷ khoá được không", "huỷ khoá"], ["hủy khóa học", "huỷ khoá"], ["huy dang ky", "huỷ khoá"], ["dừng khoá giúp em", "huỷ khoá"], ["HOÀN TIỀN", "hoàn tiền"]])
    assert.equal(M.mauQL(t), ten, t);
  for (const t of ["Em nghĩ học piano khó quá", "em gửi bài dung han", "thoi han khoa hoc", "em hoàn thành bài rồi", "khóa học vui quá", "em xin bảo lưu 1 tuần", "em nghỉ 1 tuần", "", null])
    assert.equal(M.mauQL(t), null, String(t));
  W.H.don();
});

test("20/12 mục 2: AI tắt, ca có clip hay dấu hỏi mà tin có chữ hoàn tiền / huỷ khoá ⇒ Quản lý giữ, không giao GV; không ghi chữ tin vào sổ, nhật ký", async () => {
  const W = await dung({ ca: [["G1", 60]] }); chuTin(W);
  const a = W.hv(1, [[20, "hv", "clip"]]), b = W.hv(2, [[20, "hv", "clip"]]), c = W.hv(3, [[20, "hv", "hoi"]]);
  W.chat[a] = "dạ em muốn hoàn tiền ạ"; W.chat[b] = "Em nghĩ học piano khó quá"; W.chat[c] = "em xin hủy khóa học được không";
  for (let i = 0; i < 3; i++) await W.chay();
  const so = W.so();
  assert.deepEqual([so[a].tt, so[b].tt, so[c].tt], ["ql", "giu", "ql"]);
  assert.equal(so[a].chuyen.ai, "Máy"); assert.match(so[a].chuyen.ghi, /"hoàn tiền": Quản lý giữ/); assert.match(so[c].chuyen.ghi, /huỷ khoá/);
  assert.deepEqual(ten(W.xem(G1).giu), ["Học viên 2"]);
  const nk = JSON.stringify(nhatKy(W)) + fs.readFileSync(`${W.H.goc}/data-private/checklist/so.json`, "utf8");
  assert.ok(nk.includes("lưới đỡ: chuyển Quản lý")); assert.ok(!/muốn hoàn tiền|xin hủy khóa/.test(nk), "không ghi chữ tin");
  W.H.don();
});

test("20/12 mục 2: AI bật nhưng chạm trần tiền ⇒ lưới đỡ vẫn chặn; AI đọc được sau đó (nhãn khác) cũng không gỡ ca khỏi Quản lý", async () => {
  const W = await dung({ ca: [["G1", 60]], ai: true }); chuTin(W);
  W.H.ghi("checklist/che-do.json", { che: "that", gv: ["G1", "G2"], ai: true, aiTran: 0 });
  const a = W.hv(1, [[20, "hv", "clip"]]); W.chat[a] = "em xin nghỉ học luôn";
  await W.chay(); await W.cho(); await W.chay();
  assert.equal(W.goiAI, 0, "chạm trần: AI không đọc"); assert.equal(W.so()[a].tt, "ql");
  W.H.don();
  // AI còn tiền: lưới chặn trước khi AI tới lượt; AI đọc ra "sửa bài" thì ca vẫn ở Quản lý
  const V = await dung({ ca: [["G1", 60]], ai: true }); chuTin(V);
  const b = V.hv(1, [[20, "hv", "clip"]]); V.chat[b] = "thầy hoàn tiền cho em nhé"; V.ai[b] = '{"cac":["sua-bai"],"gap":false,"lydo":"gửi bài"}';
  for (let i = 0; i < 4; i++) { await V.chay(); await V.cho(); V.qua(61e3); }
  assert.equal(V.so()[b].tt, "ql"); assert.equal(V.xem(G1).giu.length, 0);
  V.H.don();
});

test("20/12 mục 2: ca chưa soát thì chưa giao; đọc tin hỏng 2 lần thì cho qua, giao như cũ; ca Sales gửi tay không qua lưới; ca GV đang giữ có tin mới chữ hoàn tiền ⇒ Quản lý giữ", async () => {
  const W = await dung({ ca: [["G1", 60]] }); let hong = true; const goc = W.d.doanChat;
  W.d.doanChat = async (c) => { if (hong) throw new Error("Pancake chậm"); return goc(c); };
  const a = W.hv(1, [[20, "hv", "clip"]]);
  await W.chay(); assert.equal(W.so()[a].tt, "cho", "lần hỏng 1: chưa giao");
  await W.chay(); assert.equal(W.so()[a].tt, "giu", "lần hỏng 2: cho qua");
  assert.ok(W.so()[a].ls.some((x) => x.viec === "lưới đỡ: đọc tin hỏng, cho qua"));
  await W.lam("nho", { conv: "111_77", ten: "Khách mới", viec: "gap", ghi: "hoàn tiền giúp" }, SA); // ca gửi tay: giao thẳng, lưới không đọc
  assert.ok(ten(W.xem(G1).giu).includes("Khách mới"));
  W.H.don();
  const V = await dung({ ca: [["G1", 60]] }); chuTin(V);
  const b = V.hv(1, [[20, "hv", "clip"]]); await V.chay(); assert.equal(V.so()[b].tt, "giu");
  V.hoi[b].ev.push({ ms: Date.now() - 3 * P, ai: "hv", k: "hoi" }); V.chat[b] = "à mà thầy ơi em muốn hoàn tiền được không?";
  await V.chay(); const v = V.so()[b];
  assert.equal(v.tt, "ql"); assert.equal(v.giu, undefined); assert.equal(v.chuyen.id, "G1");
  V.H.don();
});

test("20/12 mục 4: GV mở hội thoại ca chưa ai giữ ⇒ giao thẳng người đó; hai GV cùng mở thì người mở gần nhất; quá 10 phút thì giao như thường", async () => {
  const W = await dung(); const a = W.hv(1, [[20, "hv", "clip"]]);
  assert.ok((await W.lam("mo", { conv: a }, G2)).ok); await W.chay();
  assert.equal(W.so()[a].giu.id, "G2", "không mở thì G1 nhận (ít việc, mã nhỏ); G2 vừa mở nên G2 nhận");
  assert.equal(W.so()[a].ls.at(-1).viec, "giao (vừa mở hội thoại)");
  W.H.don();
  const V = await dung(); const b = V.hv(1, [[20, "hv", "clip"]]);
  await V.lam("mo", { conv: b }, G2); V.qua(60e3); await V.lam("mo", { conv: b }, G1); await V.chay();
  assert.equal(V.so()[b].giu.id, "G1", "hai người cùng mở: người mở gần nhất");
  V.H.don();
  const X = await dung(); const c = X.hv(1, [[20, "hv", "clip"]]);
  await X.lam("mo", { conv: c }, G2); X.qua(11 * P); await X.chay();
  assert.equal(X.so()[c].giu.id, "G1", "mở quá 10 phút: giao như thường");
  X.H.don();
});

test("20/12 mục 4: người mở đã kín khẩu phần vẫn nhận; còn dưới 5 phút cuối ca, hay vừa để ca đó quá hạn, thì không; Quản lý mở không tính; ca đang có người giữ không đổi người", async () => {
  const W = await dung({ ca: [["G2", 60]] }); for (let i = 1; i <= 7; i++) W.hv(i, [[60 - i, "hv", "clip"]]);
  await W.chay(); const giu = W.xem(G2).giu.map((x) => x.conv); assert.equal(giu.length, 5);
  const le = ["111_1", "111_2", "111_3", "111_4", "111_5", "111_6", "111_7"].find((x) => !giu.includes(x));
  await W.lam("mo", { conv: le }, G2); await W.chay();
  assert.equal(W.xem(G2).giu.length, 6); assert.equal(W.so()[le].giu.id, "G2");
  W.H.don();
  const V = await dung({ ca: [["G1", 60], ["G2", 4]] }); const b = V.hv(1, [[20, "hv", "clip"]]);
  await V.lam("mo", { conv: b }, G2); await V.chay(); assert.equal(V.so()[b].giu.id, "G1", "G2 còn 4 phút: không giao");
  V.H.don();
  const X = await dung(); const c = X.hv(1, [[20, "hv", "clip"]]); await X.chay(); assert.equal(X.so()[c].giu.id, "G1");
  await X.lam("mo", { conv: c }, G2); await X.chay(); assert.equal(X.so()[c].giu.id, "G1", "đang có người giữ: không đổi");
  X.qua(31 * P); await X.lam("mo", { conv: c }, G1); await X.chay();
  assert.equal(X.so()[c].giu.id, "G2", "G1 vừa để quá hạn: mở lại cũng không giao về G1");
  X.H.don();
  const Y = await dung(); const e = Y.hv(1, [[20, "hv", "clip"]]);
  await Y.lam("mo", { conv: e }, QL); assert.deepEqual(Y.H.doc("checklist/so.json").moGan || {}, {});
  Y.H.don();
});

test("20/12 mục 7: hết quãng ca ghi MỘT dòng nhật ký: phút vào trễ thô, phút kéo dài, luật lượt đầu; không vào ca vẫn có dòng; không tính WU", async () => {
  // Trễ 22 phút, lượt đầu chưa xong hết ⇒ kéo dài 22 phút
  const W = await dung({ ca: [["G1", 60]], vao: 25 }); const c = W.hv(1, [[50, "hv", "clip"]]); W.hv(2, [[45, "hv", "clip"]]); await W.chay();
  W.hoi[c].ev.push({ ms: Date.now() - 3 * P, ai: "gv", k: "tin" }); W.tin[c] = [{ ms: Date.now() - 3 * P, gv: true, nguoi: "Một Giả" }];
  await tre(W, 1); await tre(W, 70); assert.equal(nhatKy(W).filter((x) => x.viec === "hết quãng ca").length, 0, "chưa hết 60 + 22 phút");
  await tre(W, 83); await tre(W, 90);
  const d = nhatKy(W).filter((x) => x.viec === "hết quãng ca");
  assert.equal(d.length, 1, "một dòng, không lặp");
  assert.deepEqual([d[0].gv, d[0].ten, d[0].phutVaoTre, d[0].phutKeoDai, d[0].luatLuotDau, d[0].vaoSom, d[0].nghiSom], ["G1", "Giả Một", 22, 22, false, false, false]);
  assert.match(d[0].ca, /^\d\d:\d\d–\d\d:\d\d$/); assert.ok(!JSON.stringify(d[0]).includes("WU") && !("wu" in d[0]));
  W.H.don();
  // Cùng trễ nhưng xong đúng hạn mọi ca lượt đầu ⇒ luật lượt đầu, không kéo dài
  const V = await dung({ ca: [["G1", 60]], vao: 25 }); const e = V.hv(1, [[50, "hv", "clip"]]); await V.chay();
  V.hoi[e].ev.push({ ms: Date.now() - 3 * P, ai: "gv", k: "tin" }); V.tin[e] = [{ ms: Date.now() - 3 * P, gv: true, nguoi: "Một Giả" }];
  await tre(V, 1); await tre(V, 61);
  const f = nhatKy(V).filter((x) => x.viec === "hết quãng ca");
  assert.deepEqual([f.length, f[0].phutVaoTre, f[0].phutKeoDai, f[0].luatLuotDau], [1, 22, 0, true]);
  V.H.don();
  // G2 không vào ca (không trả lời ai) ⇒ vẫn có dòng, giờ vào trống
  const X = await dung({ ca: [["G1", 30], ["G2", 30]], vao: 10 }); await X.chay(); await tre(X, 31);
  const g = nhatKy(X).filter((x) => x.viec === "hết quãng ca" && x.gv === "G2");
  assert.deepEqual([g.length, g[0].vao, g[0].phutVaoTre, g[0].phutKeoDai], [1, null, null, 0]);
  X.H.don();
});

test("20/12 mục 2: Pancake chậm ⇒ một vòng soát dừng sau 40 giây, ca chưa soát để vòng sau (chưa giao), vòng không kéo dài mãi", async () => {
  const W = await dung({ ca: [["G1", 120]] }); for (let i = 1; i <= 9; i++) W.hv(i, [[60 - i, "hv", "clip"]]);
  const goc = W.d.doanChat; let doc = 0;
  W.d.doanChat = async (c) => { doc++; Date.now = ((t) => () => t + 15e3)(Date.now()); return goc(c); }; // mỗi lượt 3 ca tốn 15 giây
  const that = Date.now; try { await W.chay(); } finally { Date.now = that; }
  assert.ok(doc < 9 && doc % 3 === 0, `đọc ${doc} ca rồi dừng`);
  assert.ok(Object.values(W.so()).some((v) => v.tt === "cho"), "ca chưa soát chưa giao");
  W.H.don();
});

test("20/12 mục 4 (BÍ THƯ sửa): người vừa mở chỉ được vượt trần 5 WU tối đa 1 việc; đang giữ quá trần rồi thì mở thêm cũng giao bình thường cho người khác", async () => {
  const W = await dung({ ca: [["G1", 120], ["G2", 120]] }); for (let i = 1; i <= 12; i++) W.hv(i, [[60 - i, "hv", "clip"]]);
  await W.chay(); const giu = (ai) => W.xem(ai).giu.map((x) => x.conv);
  assert.deepEqual([giu(G1).length, giu(G2).length], [5, 5], "cả hai kín 5 WU");
  const le = ["111_11", "111_12"].filter((c) => W.so()[c].tt === "cho"); assert.equal(le.length, 2);
  await W.lam("mo", { conv: le[0] }, G2); await W.chay();
  assert.equal(W.so()[le[0]].giu.id, "G2", "kín 5 WU: được vượt 1 việc"); assert.equal(giu(G2).length, 6);
  await W.lam("mo", { conv: le[1] }, G2); await W.chay();
  assert.equal(W.so()[le[1]].tt, "cho", "đang quá trần: không ưu tiên nữa; G1 cũng kín nên ca nằm chờ");
  assert.ok(!giu(G2).includes(le[1]));
  W.H.don();
  // Người khác còn chỗ thì ca đi người đó như thường
  const V = await dung({ ca: [["G1", 120], ["G2", 120]] }); for (let i = 1; i <= 11; i++) V.hv(i, [[60 - i, "hv", "clip"]]);
  await V.chay(); const a = Object.values(V.so()).find((v) => v.tt === "cho").conv;
  await V.lam("mo", { conv: a }, G2); await V.chay(); assert.equal(V.so()[a].giu.id, "G2");
  const b = V.hv(20, [[5, "hv", "clip"]]); const xong = V.xem(G1).giu[0].conv; // G1 xong một ca nên còn chỗ
  const that = Date.now; Date.now = () => that() + 50e3;
  try { await nhanCho(V, xong, "Bài em ổn, tay trái giữ nhịp đều hơn nhé", 0.5); for (let i = 0; i < 3 && V.so()[xong].tt !== "xong"; i++) { V.qua(61e3); await V.chay(); } assert.equal(V.so()[xong].tt, "xong", "G1 xong một ca");
    await V.lam("mo", { conv: b }, G2); await V.chay(); } finally { Date.now = that; }
  assert.equal(V.so()[b].giu?.id, "G1", "G2 đang quá trần: ca mới G2 mở đi G1 (còn chỗ)");
  V.H.don();
});

// ---- 24/12 BÍ THƯ (GV-BOT-1-1): bot của Dũng giao tới 31/12, Quản lý bấm "Tạm dừng giao"; riêng ca gửi tay vẫn giao ----
test("24/12 GV-BOT-1-1: đang tạm dừng, ca gấp và check trình độ gửi tay (Sales, CSKH, Quản lý) vẫn giao, kể cả GV đã kín (chen ngang, không đuổi ca khác); ca học viên, người vừa mở, ca quá hạn thường thì không", async () => {
  const CS = { id: "C", ten: "Chăm Sóc", vai: "cskh" };
  const W = await dung({ ca: [["G1", 120, { quyenCheck: true }], ["G2", 120]] }); for (let i = 1; i <= 10; i++) W.hv(i, [[60 - i, "hv", "clip"]]);
  await W.chay(); assert.deepEqual([W.xem(G1).giu.length, W.xem(G2).giu.length], [5, 5]);
  await W.lam("dung", { dung: true }, QL);
  const truoc = W.xem(G1).giu.map((x) => x.conv).concat(W.xem(G2).giu.map((x) => x.conv));
  const a = W.hv(11, [[5, "hv", "clip"]]); await W.lam("mo", { conv: a }, G2); await W.chay();
  assert.equal(W.so()[a].tt, "cho", "ca học viên, cả khi GV vừa mở: không giao");
  await W.lam("nho", { conv: "111_90", viec: "gap", ghi: "khách hỏi gấp", ten: "Khách gấp" }, SA);
  await W.lam("nho", { conv: "111_91", viec: "check", ghi: "", ten: "Khách check" }, QL);
  await W.lam("nho", { conv: "111_92", viec: "gap", ghi: "nhờ GV gọi lại", ten: "Khách CSKH" }, CS);
  await W.chay();
  for (const c of ["111_90", "111_91", "111_92"]) assert.equal(W.so()[c].tt, "giu", c);
  assert.equal(W.so()["111_91"].giu.id, "G1", "check trình độ: GV có quyền check");
  const sau = W.xem(G1).giu.map((x) => x.conv).concat(W.xem(G2).giu.map((x) => x.conv));
  for (const c of truoc) assert.ok(sau.includes(c), "không ca nào bị đuổi ra nhường chỗ khi tạm dừng");
  // Quá hạn: ca thường trả về hàng chờ, không ai nhận; ca gửi tay chuyển thẳng người khác
  W.qua(31 * P); await W.chay();
  const so = W.so();
  assert.ok(truoc.every((c) => so[c].tt === "cho"), "ca thường quá hạn: nằm chờ");
  assert.equal(so["111_90"].tt, "giu"); assert.equal(so["111_90"].ls.filter((x) => x.viec === "quá hạn, chuyển người khác").length, 1);
  W.H.don();
});

test("24/12 GV-BOT-1-1: đang tạm dừng mà chưa có GV trong ca ⇒ ca gửi tay ghi lý do thật (không phải 'tạm dừng'); ca học viên vẫn ghi 'tạm dừng'", async () => {
  const W = await dung({ ca: [] }); await W.chay(); await W.lam("dung", { dung: true }, QL);
  const c = W.hv(1, [[20, "hv", "clip"]]);
  await W.lam("nho", { conv: "111_85", viec: "gap", ghi: "cần gấp", ten: "Khách" }, SA); await W.chay();
  const tay = W.xem(SA, { conv: "111_85" }).moi, hv = W.xem(SA, { conv: c }).moi;
  assert.equal(tay.tt, "cho"); assert.notEqual(tay.ly, "Quản lý đang tạm dừng phân công"); assert.match(tay.ly, /Chưa có GV trong ca|lịch trực/);
  assert.equal(hv.ly, "Quản lý đang tạm dừng phân công");
  W.H.don();
});
