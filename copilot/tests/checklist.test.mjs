// 15/12 thầy: checklist của GV trong ca, "hệ thống phải KHÔNG được phân trùng". Tên bịa, không gọi Pancake, không đọc dữ liệu thật.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const P = 60e3, T = () => Math.floor((Date.now() + 7 * 3600e3) / 864e5);
const iso = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 19);
const NS = [{ id: "G1", ten: "Giả Một", vai: "gv" }, { id: "G2", ten: "Giả Hai", vai: "gv" }, { id: "Q", ten: "Quản Lý", vai: "ql" }, { id: "S", ten: "Bán Hàng", vai: "sales" }];
const [G1, G2, QL, SA] = NS;

async function dung({ che = "that", ca = [["G1", 60], ["G2", 60]] } = {}) {
  const H = hopCat(["server/checklist.mjs", "server/khung-phan-cong.mjs"]), hoi = {}, noi = {}, the = {};
  const W = { H, tin: {}, ca: ca.map(([id, con, them]) => ({ id, ten: NS.find((p) => p.id === id).ten, con, ...them })), goiTin: 0 };
  // n: số thứ tự học viên; ev: [phút trước, ai, loại]
  W.hv = (n, ev, the1 = {}) => { const conv = "111_" + n, ma = "A99" + String(n).padStart(3, "0"); hoi[conv] = { ten: "Học viên " + n, ev: ev.map(([p, ai, k]) => ({ ms: Date.now() - p * P, ai, k })) }; hoi[conv].hv = Math.max(...hoi[conv].ev.filter((e) => e.ai === "hv").map((e) => e.ms)); noi[ma] = { conv, page: "LON" }; the[ma] = { sd: T() - 10, ed: T() + 60, ...the1 }; return conv; };
  const M = await H.nap("server/checklist.mjs");
  W.d = { truc: async () => ({ nguon: "giả", ds: W.ca.map((g) => ({ id: g.id, ten: g.ten, tu: iso(Date.now() - 30 * P), den: iso(Date.now() + g.con * P), check: !!g.check, quyenCheck: !!g.quyenCheck })) }),
    nhanSu: async () => NS, tinMoi: async (c) => (W.goiTin++, W.tin[c] || []), pageLon: (c) => c.startsWith("111_") };
  H.ghi("checklist/che-do.json", { che, gv: ["G1", "G2"] });
  W.chay = async () => { H.ghi("nhac-tra-bai/bo-dem.json", { lanCuoi: Math.floor(Date.now() / 1000) - (W.cu || 0), hoi }); H.ghi("ho-so-hoc-vien/noi-pancake.json", noi); H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { the }); await M.capNhat(W.d, true); };
  W.xem = (ai = G1, b = {}) => M.xem(b, ai); W.M = M; W.hoi = hoi; W.the = the;
  W.so = () => H.doc("checklist/so.json").viec;
  W.suaSo = async (f) => f; // giữ chỗ
  W.lam = async (viec, b, ai) => (await M.xuLy(viec, b, ai, W.d))[1];
  return W;
}
const ten = (ds) => ds.map((x) => x.ten);

test("không phân trùng: 30 học viên, 2 GV, chạy nhiều vòng, kể cả phần Kế tiếp", async () => {
  const W = await dung(); for (let i = 1; i <= 30; i++) W.hv(i, [[i * 5, "hv", "clip"]]);
  for (let i = 0; i < 5; i++) await W.chay();
  const a = W.xem(G1), b = W.xem(G2), het = [...a.giu, ...a.ke, ...b.giu, ...b.ke].map((x) => x.conv);
  assert.equal(new Set(het).size, het.length);
  assert.deepEqual([a.giu.length, b.giu.length], [3, 3]); // 3 WU mỗi người
  W.H.don();
});

test("thứ tự thầy: ghim → check trình độ → bài của học viên mình phụ trách → sửa bài khác", async () => {
  const W = await dung({ ca: [["G1", 60, { check: true }]] });
  W.hv(1, [[60, "hv", "clip"]]); W.hv(2, [[10, "hv", "clip"]], { gvpt: "G1" }); W.hv(3, [[7 * 60, "hv", "clip"]]); W.hv(4, [[90, "hv", "hoi"]]);
  await W.chay(); await W.lam("nho", { conv: "111_77", ten: "Khách mới", viec: "check", ghi: "tập 3 tháng" }, SA);
  await W.lam("nho", { conv: "111_78", ten: "Đang bực", viec: "gap", ghi: "chờ lâu" }, SA);
  const x = W.xem(G1), tat = [...x.giu, ...x.ke];
  assert.equal(x.giu[0].ten, "Đang bực"); assert.equal(x.giu[0].nhom, "gap"); assert.match(x.giu[0].ghi, /Bán Hàng nhờ: chờ lâu/);
  const thu = (t) => tat.findIndex((v) => v.ten === t);
  assert.ok(thu("Học viên 3") < thu("Học viên 2") && thu("Học viên 2") < thu("Học viên 1"), ten(tat).join());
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
  const W = await dung({ ca: [["G1", 60]] }); for (let i = 1; i <= 3; i++) W.hv(i, [[100 - i, "hv", "clip"]]);
  await W.chay(); for (const v of W.xem(G1).giu.slice(1)) await W.lam("mo", { conv: v.conv }, G1);
  const dau = W.xem(G1).giu[0].conv; await W.lam("nho", { conv: "111_50", ten: "Gấp", viec: "gap" }, SA);
  const x = W.xem(G1); assert.equal(x.giu[0].ten, "Gấp"); assert.ok(!x.giu.some((v) => v.conv === dau)); assert.equal(x.ke[0].conv, dau); W.H.don();
});

test("lối ra: phải ghi lý do; hỏi ý vẫn giữ; chuyển đi thì có người nhận; quản lý trả lại đúng người cũ", async () => {
  const W = await dung({ ca: [["G1", 60], ["G2", 60]] }); const c = W.hv(1, [[50, "hv", "clip"]]); await W.chay();
  const chu = W.xem(G1).giu.length ? G1 : G2, khac = chu === G1 ? G2 : G1;
  assert.match((await W.lam("thoat", { conv: c, kieu: "hoi", ghi: "" }, chu)).loi, /lý do/);
  assert.match((await W.lam("thoat", { conv: c, kieu: "hoi", ghi: "bài khó quá" }, khac)).loi, /không còn/);
  await W.lam("thoat", { conv: c, kieu: "hoi", ghi: "bài khó quá" }, chu);
  assert.equal(W.xem(chu).giu[0].hoi, true); assert.equal(W.xem(QL).chuyen[0].kieu, "hoi");
  await W.lam("thoat", { conv: c, kieu: "sales", ghi: "hỏi trả góp" }, chu);
  assert.equal(W.xem(chu).giu.length, 0); assert.deepEqual(W.xem(SA).chuyen.map((x) => x.conv), [c]);
  await W.lam("nhan", { conv: c, kq: "tra", ghi: "em sửa bài giúp" }, SA);
  assert.match(W.xem(chu).giu[0].ghi, /Bán Hàng nhờ: em sửa bài giúp/);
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
  assert.deepEqual(W.xem(G1), { an: true }); assert.equal(W.xem(QL).thu, true); assert.equal((await W.lam("thoat", { conv: "111_1", kieu: "khong", ghi: "thử" }, G1)).loi, "Bạn chưa dùng được phần này"); W.H.don();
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
