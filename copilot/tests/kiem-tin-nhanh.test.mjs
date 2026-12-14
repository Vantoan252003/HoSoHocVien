// 14/12/2026: KIỂM TIN MỚI trước khi nhắc (người đang đứng chờ) ⇒ quá 10 giây thì báo lỗi; không kiểm được thì KHÔNG được coi là "không có tin".
// Việc quét nền vẫn chờ như cũ. Mã thật chạy trong hộp cát, Pancake GIẢ (fetch giả), đồng hồ giả: không gọi Pancake thật.
import { test, after, mock } from "node:test";
import assert from "node:assert/strict";
import { hopCat, homNay } from "./ho-tro/hop-cat.mjs";

const THEM = []; // bản gốc kho chưa có server/viec-cskh.mjs ⇒ bỏ qua bài kiểm của riêng phần đó
const H = hopCat(["server/nhac-tra-bai.mjs", "server/pancake.mjs", "lib/dau-hieu-nhac.mjs", ...THEM], {
  "lib/ai.mjs": 'export const env = { PANCAKE_PAGE_LON_ID: "111", PANCAKE_PAGE_LON_TOKEN: "giả" };\n',
});
const P = await H.nap("server/pancake.mjs");
const N = await H.nap("server/nhac-tra-bai.mjs");
if (THEM.length) await H.nap(THEM[0]); // nạp sẵn: đồng hồ giả chạy nhanh hơn việc nạp file
const fetchThat = globalThis.fetch, hanThat = AbortSignal.timeout;
after(() => { globalThis.fetch = fetchThat; AbortSignal.timeout = hanThat; mock.timers.reset(); H.don(); });

const T = homNay();
H.ghi("nhac-tra-bai/bo-dem.json", { hoi: { "111_1": { ten: "A", hv: 1, ev: [] } } });
H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, gop: [], conv: {}, the: { A90002: { goi: "20W", khoa: "NLCB", loai: "Đăng ký lần đầu", rd: T - 3, sd: T, ed: T + 168, bl: [], them: [], gm: "", fb: "B", tpk: "", n1: null, n2: null } } });
H.ghi("ho-so-hoc-vien/noi-pancake.json", { A90002: { conv: "111_2", page: "LON" } });

const gioUTC = (ms) => new Date(ms).toISOString().replace("Z", "");
const tin = (id, ms, hv, them = {}) => ({ id, inserted_at: gioUTC(ms), from: { id: hv ? "9" : "111", ...(hv ? {} : { uid: "u" }) }, message: "x", ...them });
const tra = (messages) => ({ ok: true, status: 200, json: async () => ({ success: true, messages }) });

/** Chạy `viec` với đồng hồ giả, trả { ra | loi, mat: số ms đồng hồ giả đã trôi, goi: số lượt gọi }. */
let gioGia = Date.now(); // đồng hồ giả chạy nối tiếp giữa các bài, không quay lùi
async function chay(giaFetch, viec) {
  let goi = 0, ra, loi, xong = false;
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: (gioGia = Math.max(gioGia, Date.now())) });
  AbortSignal.timeout = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(new Error("hết giờ")), ms); return c.signal; };
  globalThis.fetch = (u, o) => { goi++; return giaFetch(o?.signal, goi); };
  const dau = Date.now();
  viec().then((r) => { ra = r; xong = Date.now(); }, (e) => { loi = e.message; xong = Date.now(); });
  for (let i = 0; i < 4000 && !xong; i++) { for (let k = 0; k < 12; k++) await new Promise((r) => setImmediate(r)); if (!xong) mock.timers.tick(100); }
  const mat = xong - dau; gioGia = Date.now() + 1000;
  mock.timers.reset(); AbortSignal.timeout = hanThat; globalThis.fetch = fetchThat;
  return { ra, loi, mat, goi };
}
const treo = (signal) => new Promise((_, hong) => signal?.addEventListener("abort", () => hong(signal.reason)));
const kiem = (conv, tu = 0) => () => N.xemTin({ conv, kiem: 1, tu });

test("Pancake treo: kiểm tin mới báo lỗi trong khoảng 10 giây", async () => {
  const r = await chay(treo, kiem("111_1"));
  assert.match(r.loi, /quá lâu/);
  assert.ok(r.mat <= 11e3, `chờ ${r.mat} ms`);
  const xem = await chay(treo, () => N.xemTin({ conv: "111_1", n: 6 })); // câu gốc của ca cần xem: người cũng đang chờ
  assert.ok(xem.loi && xem.mat <= 11e3, `chờ ${xem.mat} ms`);
});

test("Pancake lỗi 500 liên tục: vẫn không quá 10 giây", async () => {
  const r = await chay(async () => ({ ok: false, status: 500, json: async () => null }), kiem("111_1"));
  assert.ok(r.loi && r.mat <= 11e3, `chờ ${r.mat} ms`);
});

test("trục trặc ngắn thì tự thử lại và vẫn ra kết quả", async () => {
  const gio = Date.now();
  const r = await chay(async (s, lan) => (lan === 1 ? { ok: false, status: 502, json: async () => null } : tra([tin("a", gio - 60e3, true), tin("b", gio - 9e7, true), tin("c", gio - 50e3, false)])), kiem("111_1", gio - 3600e3));
  assert.deepEqual(r.ra, { ok: true, kiem: { hv: 1, bai: 0, nv: 1 } });
});

test("đứt giữa chừng hoặc trả rỗng KHÔNG được coi là không có tin mới", async () => {
  const dut = await chay(async () => ({ ok: true, status: 200, json: async () => { throw new Error("đứt"); } }), kiem("111_1"));
  assert.ok(dut.loi && !dut.ra);
  const rong = await chay(async () => tra([]), kiem("111_1"));
  assert.match(rong.ra.loi, /không trả tin nào/);
});

test("việc quét nền không truyền hạn ⇒ vẫn thử đủ 4 lần như cũ", async () => {
  const r = await chay(async () => ({ ok: false, status: 500, json: async () => null }), () => P.layTinNhan("111_1", 40));
  assert.deepEqual([r.loi, r.goi], ["Pancake không phản hồi", 4]);
  assert.ok(r.mat >= 15e3, `chờ ${r.mat} ms`);
});

test("người có Việc hôm nay mà ngoài danh sách nhắc trả bài: kiểm được; người lạ thì không", { skip: !THEM.length }, async () => {
  const gio = Date.now(), gia = async () => tra([tin("a", gio - 60e3, true)]);
  assert.deepEqual((await chay(gia, kiem("111_2", gio - 3600e3))).ra, { ok: true, kiem: { hv: 1, bai: 0, nv: 0 } });
  for (const b of [{ conv: "111_3", kiem: 1 }, { conv: "111_2", n: 6 }]) { // chỉ mở cho việc kiểm tin, không mở cho việc xem nội dung
    const r = await chay(gia, () => N.xemTin(b));
    assert.match(r.ra.loi, /không trong danh sách nhắc/);
    assert.equal(r.goi, 0);
  }
});
