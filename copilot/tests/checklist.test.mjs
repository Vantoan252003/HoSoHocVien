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
  W.chay = async () => { H.ghi("nhac-tra-bai/bo-dem.json", { lanCuoi: Math.floor(Date.now() / 1000) - (W.cu || 0), hoi }); H.ghi("ho-so-hoc-vien/noi-pancake.json", noi); H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { the }); await M.capNhat(W.d, true); };
  W.xem = (ai = G1, b = {}) => M.xem(b, ai); W.M = M; W.hoi = hoi; W.the = the;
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

test("đang bảo lưu hoặc hết khoá thì không vào danh sách", async () => {
  const W = await dung(); W.hv(1, [[50, "hv", "clip"]], { bl: [[T() - 2, T() + 10]] }); W.hv(2, [[50, "hv", "clip"]], { ed: T() - 1 }); await W.chay();
  assert.deepEqual(Object.keys(W.so()), []); W.H.don();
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

test("BÍ THƯ 17/12: Quản lý tạm dừng phân công thì người gửi chỉ thấy lý do tạm dừng, không có 'dự kiến giao cho X'; bỏ tạm dừng thì có lại", async () => {
  const W = await dung({ ca: [["G1", 120]] }); await W.chay();
  await W.lam("dung", { dung: true }, QL);
  await W.lam("nho", { conv: "111_85", viec: "gap", ghi: "cần gấp", ten: "Khách" }, SA);
  let m = W.xem(SA, { conv: "111_85" }).moi;
  assert.deepEqual([m.tt, m.ly, m.cho], ["cho", "Quản lý đang tạm dừng phân công", null]);
  assert.equal(W.xem(SA).yeuCau.find((r) => r.conv === "111_85").cho, null, "danh sách yêu cầu cũng không ghi dự kiến giao");
  await W.lam("dung", { dung: false }, QL);
  m = W.xem(SA, { conv: "111_85" }).moi;
  assert.ok(m.tt === "giu" || m.cho?.ai, "bỏ tạm dừng: được giao hoặc có dự kiến giao");
  W.H.don();
});

// Thầy 18/12: "cả hai bên cùng chặn dưới 3 ký tự" (máy chủ chặn luôn, không chỉ tiện ích)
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
