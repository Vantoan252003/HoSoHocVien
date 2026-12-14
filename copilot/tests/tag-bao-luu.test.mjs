// Kiểm phần GẮN / THÁO TAG BẢO LƯU (02/12/2026). Chạy: npm test
// Mã thật server/tag-bao-luu.mjs chạy trong hộp cát với hồ sơ GIẢ và danh sách tag GIẢ: không gọi Pancake, không đụng data-private thật.
// 14/12 thầy cho bật thật cả gắn lẫn gỡ; BÍ THƯ soát và bật cả hai tối 14/12 (đổi công tắc thì sửa bài kiểm đầu tiên cùng lúc).
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { hopCat, homNay, COPILOT } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/tag-bao-luu.mjs", "server/bao-luu-web.mjs"], { "lib/ai.mjs": 'export const env = { PANCAKE_PAGE_LON_ID: "0", PANCAKE_PAGE_LON_TOKEN: "khong-phai-khoa-that" };\n' });
const M = await H.nap("server/tag-bao-luu.mjs");
after(() => H.don());
const T = homNay();
const conv = (k) => "111_" + k;

// LUẬT 12/12 thầy chốt: hồ sơ có đợt bảo lưu ĐANG diễn ra ⇔ hội thoại có tag; hết hạn thì gỡ.
// A: bảo lưu hết hôm nay (hôm nay học lại), đang mang tag                ⇒ định gỡ
// B: như A, còn một đợt nữa bắt đầu sau 5 ngày                            ⇒ vẫn định gỡ (đợt sau chưa diễn ra; tới ngày thì gắn lại)
// C: đợt bảo lưu bắt đầu ngày mai, chưa có tag                            ⇒ chưa gắn (chưa diễn ra)
// D: đang bảo lưu, đã mang tag sẵn                                         ⇒ không làm gì
// E: đang bảo lưu, chưa có tag                                             ⇒ định gắn
function dung() {
  H.xoa("ho-so-hoc-vien/tag-bao-luu.json"); for (const f of ["mang", "web", "ton", "duyet"]) H.xoa(`tag-bao-luu/${f}.json`);
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the: {
    A90001: { bl: [[T - 10, T]] }, A90002: { bl: [[T - 10, T], [T + 5, T + 12]] }, A90003: { bl: [[T + 1, T + 8]] }, A90004: { bl: [[T - 2, T + 5]] }, A90005: { bl: [[T - 1, T + 20]] } } });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", Object.fromEntries([1, 2, 3, 4, 5].map((k) => ["A9000" + k, { conv: conv(k), page: "LON" }])));
  H.ghi("ho-so-hoc-vien/xac-nhan-nhac.json", { ds: {} });
  H.ghi("ho-so-hoc-vien/nhac-tay.json", { ds: {} });
}
const dangMangTag = async () => new Set([conv(1), conv(2), conv(4)]);
let goiPancake = 0; const fetchThat = globalThis.fetch;
beforeEach(() => { goiPancake = 0; globalThis.fetch = async () => { goiPancake++; throw new Error("bài kiểm không được gọi mạng"); }; dung(); });
after(() => { globalThis.fetch = fetchThat; });

const iso = (n) => new Date(n * 864e5).toISOString().slice(0, 10), F = "ho-so-hoc-vien/tag-bao-luu.json", GIO = 3600e3;
let dsWeb = {}, webHong = false;
beforeEach(() => {
  dsWeb = {}; webHong = false; H.ghi("tro-ly/khoa-ho-so-app.txt", "khoa-gia"); H.xoa("ho-so-hoc-vien/dong-bo.json"); M._datGoi(null);
  globalThis.__APP_FETCH = async (u) => {
    assert.match(String(u), /\/api\/tro-ly\/bao-luu$/); if (webHong) throw new Error("tắt");
    return { ok: true, json: async () => ({ ok: true, ds: Object.fromEntries(Object.entries(dsWeb).filter(([, d]) => d.length).map(([m, d]) => [m, d.map(([s, e, n]) => [iso(s), iso(e), ...(n == null ? [] : [n])])])) }) };
  };
});
after(() => { delete globalThis.__APP_FETCH; });
// hồ sơ giả: { mã: { sheet: [[s, e]], web: [[s, e]] (không ghi = giống sheet) } }; hội thoại = 111_<3 số cuối>
const cv = (ma) => conv(+ma.slice(-3));
function hoSo(ds, { ngay = T } = {}) {
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay, the: Object.fromEntries(Object.entries(ds).filter(([, x]) => x.sheet).map(([m, x]) => [m, { bl: x.sheet }])) });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", Object.fromEntries(Object.keys(ds).map((m) => [m, { conv: cv(m), page: "LON" }])));
  dsWeb = Object.fromEntries(Object.entries(ds).map(([m, x]) => [m, x.web || x.sheet || []]));
}
// Pancake giả: nhớ tag và mọi lệnh đã gọi
function pancake(dauMa, che = "that", them = {}) {
  const mang = new Set(dauMa.map(cv)), lenh = [];
  M._datGoi({ ds: async () => new Set(mang), gan: async (c) => { lenh.push(["gan", c]); mang.add(c); }, thao: async (c) => { lenh.push(["go", c]); mang.delete(c); }, ...them }, che);
  return { mang, lenh };
}
const daBat = () => H.ghi("tag-bao-luu/ton.json", { da: { gan: 1, go: 1 }, ds: {} }); // đã qua lượt đầu, không có ca tồn
const A = "A90011", B = "A90012", C = "A90013";

test("Cả hai công tắc đang BẬT (thầy cho bật 14/12; tắt thì sửa bài này cùng lúc)", () => {
  const ma = fs.readFileSync(path.join(COPILOT, "server/tag-bao-luu.mjs"), "utf8");
  assert.match(ma, /export const GAN_THAT = true;/); assert.match(ma, /export const GO_THAT = true;/);
  assert.deepEqual([M.GAN_THAT, M.GO_THAT], [true, true]);
  assert.match(ma, /export const TAG_BL = 136;/); assert.equal(ma.match(/method: "POST"/g).length, 1); // một lệnh ghi duy nhất, một tag duy nhất
});

test("Công tắc tắt: có đợt đang chạy ⇔ có tag; máy chỉ ghi ý định, KHÔNG gọi lệnh nào", async () => {
  const lenh = []; M._datGoi({ ds: dangMangTag, thao: async (c) => lenh.push(c), gan: async (c) => lenh.push(c) }, "tat");
  const r = await M.xetTag();
  assert.deepEqual([r.dinh, r.dinhGan, r.thao, r.gan, lenh], [2, 1, 0, 0, []]);
  const o = H.doc(F);
  assert.equal(o.cheDo, "bao"); assert.equal(o.ds["A90001|bl0"].kq, "dinh"); assert.match(o.ds["A90002|bl0"].ly, /đợt sau bắt đầu/);
  assert.equal(o.ds[`A90005|gan@${T - 1}`].kq, "dinhgan"); assert.equal(Object.keys(o.ds).length, 3); assert.deepEqual(o.ls, []);
});

test("Lệnh thật: mỗi người đúng một lệnh, đúng chiều, đúng hội thoại, chỉ tag 136", async () => {
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [[T - 1, T + 9]] } }); daBat();
  const goiDi = [];
  globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); goiDi.push([o.method, /conversations\/([^/]+)\/tags/.exec(String(u))[1], b.action, b.tag_id]); return { ok: true, status: 200, json: async () => ({ success: true, data: b.action === "add" ? [{ id: 136 }, { id: 144 }] : [{ id: 144 }] }) }; };
  M._datGoi({ ds: async () => new Set([cv(A)]) }, "that"); // KHÔNG thay lệnh ⇒ dùng lệnh thật của mã
  const r = await M.xetTag(); assert.deepEqual([r.thao, r.gan, r.loi], [1, 1, 0]);
  assert.deepEqual(goiDi.sort(), [["POST", cv(A), "remove", 136], ["POST", cv(B), "add", 136]].sort());
});

test("Chỉ bật GẮN ⇒ không bao giờ gọi lệnh gỡ, ở mọi đường", async () => {
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [[T - 1, T + 9]] }, [C]: { sheet: [[T - 5, T + 9]], web: [] } }); daBat();
  const p = pancake([A, C], "gan");
  await M.xetTag(); await M.baoLuuDoi({ ma: C, viec: "xoa" }); await M.baoLuuDoi({ ma: A, viec: "sua" }); await M.xetTag();
  assert.deepEqual(p.lenh, [["gan", cv(B)]]);
});

test("Chỉ bật GỠ ⇒ không gọi lệnh gắn", async () => {
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [[T - 1, T + 9]] } }); daBat();
  const p = pancake([A], "go"); await M.xetTag(); assert.deepEqual(p.lenh, [["go", cv(A)]]);
});

test("Bật cả hai: lượt đầu ghi mọi ca lệch đang có là cũ, không đụng ai; chốt mới sau đó thì làm", async () => {
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [[T - 1, T + 9]] }, [C]: { sheet: [] } });
  const p = pancake([A]);
  const r = await M.xetTag(); assert.deepEqual([p.lenh, r.ton], [[], 2]);
  await M.xetTag(); assert.deepEqual(p.lenh, []);
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [[T - 1, T + 9]] }, [C]: { sheet: [[T, T + 8]] } }); // C chốt mới, từ sheet
  await M.xetTag(); assert.deepEqual(p.lenh, [["gan", cv(C)]]);
});

test("Ca tồn đã được duyệt trong duyet.json ⇒ làm đúng chiều đã duyệt; duyệt ngược chiều thì không", async () => {
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [[T - 1, T + 9]] } });
  const p = pancake([A]); await M.xetTag();
  H.ghi("tag-bao-luu/duyet.json", { [A]: "go", [B]: "go" }); await M.xetTag();
  assert.deepEqual(p.lenh, [["go", cv(A)]]);
});

test("Chốt trên web: đợt đang chạy gắn ngay; đã có tag thì không gọi lệnh; gọi trùng không gắn hai lần; có nhật ký", async () => {
  hoSo({ [A]: { sheet: [], web: [[T, T + 10]] }, [B]: { sheet: [], web: [[T, T + 10]] } }); daBat();
  const p = pancake([B]);
  assert.deepEqual(await M.baoLuuDoi({ ma: A, viec: "them" }), { gan: 1 });
  assert.deepEqual(await M.baoLuuDoi({ ma: A, viec: "them" }), { san: true });
  assert.deepEqual(await M.baoLuuDoi({ ma: B, viec: "them" }), { san: true });
  assert.deepEqual(p.lenh, [["gan", cv(A)]]); assert.deepEqual(H.doc(F).ls.map((x) => x.ma), [A]);
});

test("Đợt tương lai: lúc chốt chưa gắn, đúng ngày bắt đầu lượt quét gắn", async () => {
  hoSo({ [A]: { sheet: [], web: [[T + 3, T + 13]] } }); daBat(); const p = pancake([]);
  assert.deepEqual(await M.baoLuuDoi({ ma: A, viec: "them" }), { hen: T + 3 }); await M.xetTag(); assert.deepEqual(p.lenh, []);
  hoSo({ [A]: { sheet: [], web: [[T, T + 10]] } }); await M.xetTag(); assert.deepEqual(p.lenh, [["gan", cv(A)]]);
});

test("Đợt chờ duyệt hoặc bị từ chối không có trong danh sách web ⇒ không gắn", async () => {
  hoSo({ [A]: { sheet: [], web: [] } }); daBat(); const p = pancake([]);
  assert.match((await M.baoLuuDoi({ ma: A, viec: "them", dot: [[iso(T), iso(T + 9)]] })).khong, /không có đợt/); await M.xetTag();
  assert.deepEqual(p.lenh, []);
});

test("Đợt bị xoá đúng lúc sắp gắn ⇒ máy đọc lại hồ sơ và thôi", async () => {
  hoSo({ [A]: { sheet: [], web: [[T, T + 9]] } }); daBat();
  const p = pancake([], "that", { ds: async () => { dsWeb[A] = []; return new Set(); } }); // xoá xen giữa lúc đọc tag và lúc gắn
  assert.ok((await M.baoLuuDoi({ ma: A, viec: "them" })).cho); await M.xetTag(); assert.deepEqual(p.lenh, []);
});

test("Tới ngày học lại ⇒ lượt quét gỡ; đợt nối tiếp đang chạy thì giữ; kết thúc sớm hôm nay thì gỡ ngay dù sheet còn ghi đợt cũ", async () => {
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [[T - 9, T], [T, T + 7]] }, [C]: { sheet: [[T - 8, T + 20]] } }); daBat();
  const p = pancake([A, B, C]); await M.xetTag(); assert.deepEqual(p.lenh, [["go", cv(A)]]);
  dsWeb[C] = [[T - 8, T]]; assert.deepEqual(await M.baoLuuDoi({ ma: C, viec: "sua" }), { go: 1 });
  await M.xetTag(); assert.deepEqual(p.lenh, [["go", cv(A)], ["go", cv(C)]]); // sheet còn đợt cũ: không gắn lại
});

test("Huỷ bảo lưu trên web ⇒ gỡ ngay; chốt lại đúng đợt đó ⇒ gắn lại", async () => {
  hoSo({ [A]: { sheet: [], web: [[T - 1, T + 9]] } }); daBat(); const p = pancake([]);
  await M.baoLuuDoi({ ma: A, viec: "them" }); dsWeb[A] = []; assert.deepEqual(await M.baoLuuDoi({ ma: A, viec: "xoa" }), { go: 1 });
  dsWeb[A] = [[T - 1, T + 9]]; assert.deepEqual(await M.baoLuuDoi({ ma: A, viec: "them" }), { gan: 1 });
  assert.deepEqual(p.lenh.map((x) => x[0]), ["gan", "go", "gan"]);
});

test("Trợ lý tắt đúng lúc web báo huỷ ⇒ lượt quét sau tự thấy và gỡ", async () => {
  hoSo({ [A]: { sheet: [[T - 1, T + 9]] } }); daBat(); const p = pancake([A]); await M.xetTag();
  dsWeb[A] = []; await M.xetTag(); assert.deepEqual(p.lenh, [["go", cv(A)]]);
});

test("Một bên chưa ghi kịp (chỉ web có, hoặc chỉ sheet có) ⇒ không coi là tag thừa", async () => {
  hoSo({ [A]: { sheet: [], web: [[T - 5, T + 9]] }, [B]: { sheet: [[T - 5, T + 9]], web: [] } }); daBat();
  const p = pancake([A, B]); await M.xetTag(); assert.deepEqual(p.lenh, []);
});

test("Sheet chồng ngày với đợt người nhập trên web ⇒ theo web, gỡ đúng ngày; đợt web chỉ chép từ sheet mà sheet vừa kéo dài ⇒ giữ tag", async () => {
  daBat(); hoSo({
    [A]: { sheet: [[T - 10, T + 1]], web: [[T - 10, T, 1]] },  // web ghi hết hôm nay, sheet lệch một ngày
    [B]: { sheet: [[T - 10, T + 5]], web: [[T - 10, T, 0]] },  // sheet vừa kéo dài, web chưa nạp
    [C]: { sheet: [[T - 10, T + 5]], web: [[T - 10, T]] } });  // app Hồ sơ bản cũ, chưa ghi nguồn
  const p = pancake([A, B, C]); await M.xetTag();
  assert.deepEqual(p.lenh, [["go", cv(A)]]);
  hoSo({ [A]: { sheet: [[T - 10, T], [T, T + 5]], web: [[T - 10, T, 1]] } }); // nối đuôi nhau thì không phải chồng ngày
  const q = pancake([A]); await M.xetTag(); assert.deepEqual(q.lenh, []);
});

test("Hồ sơ KHÔNG có đợt nào mà mang tag ⇒ không gỡ, sau 30 giờ đưa vào danh sách cho người xem", async () => {
  hoSo({ [A]: { sheet: [] } }); daBat(); const p = pancake([A]); await M.xetTag();
  const o = H.doc(F); assert.equal(Object.keys(o.xem).length, 0); o.thay[cv(A)] -= 31 * GIO; H.ghi(F, o);
  await M.xetTag(); assert.deepEqual(p.lenh, []); assert.deepEqual(Object.values(H.doc(F).xem).map((x) => x.ma), [A]);
});

test("Người gắn lại tag sau khi đợt cũ đã hết ⇒ chờ, rồi đưa cho người xem, không gỡ; nhớ cả khi dấu gắn tay đã cũ quá 30 ngày", async () => {
  hoSo({ [A]: { sheet: [[T - 60, T - 40]] }, [B]: { sheet: [[T - 5, T + 9]] } }); daBat(); const p = pancake([B]); await M.xetTag();
  p.mang.add(cv(A)); const r = await M.xetTag(); assert.equal(r.choHS, 1);
  let o = H.doc(F); o.ganTay[0].luc -= 31 * GIO; H.ghi(F, o); await M.xetTag();
  o = H.doc(F); assert.match(o.xem[cv(A)].ly, /gắn lại tag/); o.ganTay = []; H.ghi(F, o); await M.xetTag();
  assert.deepEqual(p.lenh, []); assert.equal(H.doc(F).xem[cv(A)].ma, A);
});

test("Gắn sớm trước ngày nghỉ ⇒ để yên", async () => {
  hoSo({ [A]: { sheet: [[T + 2, T + 12]] } }); daBat(); const p = pancake([A]); await M.xetTag(); assert.deepEqual(p.lenh, []);
});

test("Hồ sơ từ sheet cũ quá 1 ngày ⇒ không gỡ ai, báo đỏ; gắn vẫn chạy theo web", async () => {
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [], web: [[T, T + 9]] } }, { ngay: T - 2 }); daBat();
  const p = pancake([A]); await M.xetTag(); assert.deepEqual(p.lenh, [["gan", cv(B)]]);
  assert.match(M.canhTag()[0].txt, /Máy chưa gỡ tag/);
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [], web: [[T, T + 9]] } }); H.ghi("ho-so-hoc-vien/dong-bo.json", { lanCuoi: new Date(Date.now() - 60 * GIO).toISOString() }); // dựng lại hôm nay nhưng sheet tải từ 60 giờ trước
  await M.xetTag(); assert.equal(p.lenh.length, 1);
});

test("Web Hồ sơ không trả lời ⇒ không gắn, không gỡ ai, báo đỏ; lúc chốt thì để lượt quét kế làm", async () => {
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [], web: [[T, T + 9]] } }); daBat(); const p = pancake([A]);
  webHong = true; assert.ok((await M.baoLuuDoi({ ma: B, viec: "them" })).cho); await M.xetTag();
  assert.deepEqual(p.lenh, []); assert.match(M.canhTag()[0].txt, /Chưa đọc được bảo lưu/);
  webHong = false; await M.xetTag(); assert.deepEqual(p.lenh.map((x) => x[0]).sort(), ["gan", "go"]); assert.deepEqual(M.canhTag(), []);
});

test("Pancake trả danh sách tag thiếu ⇒ không quyết gì; lượt sau vẫn vậy thì mới tin", async () => {
  const ds = {}; for (let k = 1; k <= 30; k++) ds["A93" + String(k).padStart(3, "0")] = { sheet: [[T - 2, T + 9]] };
  hoSo(ds); daBat(); const ma = Object.keys(ds), p = pancake(ma); await M.xetTag();
  ma.slice(0, 10).forEach((m) => p.mang.delete(cv(m)));
  assert.equal((await M.xetTag()).thieu, 20); assert.deepEqual(p.lenh, []);
  ma.slice(0, 10).forEach((m) => p.mang.add(cv(m))); await M.xetTag(); assert.deepEqual(p.lenh, []);
});

test("Web trả thiếu hàng loạt ⇒ giữ bản chép cũ, không coi là huỷ", async () => {
  const ds = {}; for (let k = 1; k <= 60; k++) ds["A94" + String(k).padStart(3, "0")] = { sheet: [], web: [[T - 2, T + 9]] };
  hoSo(ds); daBat(); const ma = Object.keys(ds), p = pancake(ma); await M.xetTag();
  for (const m of ma.slice(0, 20)) dsWeb[m] = []; await M.xetTag(); assert.deepEqual(p.lenh, []); assert.match(M.canhTag()[0].txt, /trả thiếu/);
});

test("Quá 15 người một lượt ⇒ không đổi tag của ai, báo đỏ", async () => {
  const ds = {}; for (let k = 1; k <= 16; k++) ds["A91" + String(k).padStart(3, "0")] = { sheet: [[T - 9, T]] };
  hoSo(ds); daBat(); const p = pancake(Object.keys(ds)); const r = await M.xetTag();
  assert.deepEqual([r.qua, p.lenh], [16, []]); assert.match(M.canhTag()[0].txt, /quá 15/);
});

test("Gắn ngay tối đa 15 người trong 60 phút, người thứ 16 để lượt quét", async () => {
  const ds = {}; for (let k = 1; k <= 16; k++) ds["A92" + String(k).padStart(3, "0")] = { sheet: [], web: [[T, T + 9]] };
  hoSo(ds); daBat(); const p = pancake([]); let cuoi; for (const ma of Object.keys(ds)) cuoi = await M.baoLuuDoi({ ma, viec: "them" });
  assert.deepEqual([p.lenh.length, cuoi], [15, { qua: 15 }]); await M.xetTag(); assert.equal(p.lenh.length, 16);
});

test("Lệnh hỏng ⇒ thử lại; hỏng 5 lần thì dừng và báo tên mã để làm tay", async () => {
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [[T - 1, T + 9]] } }); daBat(); let n = 0; const hong = async () => { n++; throw new Error("x"); };
  pancake([A], "that", { gan: hong, thao: hong }); for (let i = 0; i < 7; i++) await M.xetTag();
  assert.equal(n, 10); const c = M.canhTag().map((x) => x.txt).join(" "); assert.ok(c.includes(A) && c.includes(B) && /làm tay/.test(c));
});

test("Máy gắn rồi người tháo khi còn bảo lưu ⇒ theo người, không gắn lại; máy gỡ rồi người gắn lại ⇒ cho người xem", async () => {
  hoSo({ [A]: { sheet: [[T - 1, T + 9]] }, [B]: { sheet: [[T - 9, T]] } }); daBat(); const p = pancake([B]); await M.xetTag(); assert.equal(p.lenh.length, 2);
  p.mang.delete(cv(A)); p.mang.add(cv(B)); await M.xetTag();
  const o = H.doc(F); o.ganTay.forEach((t) => (t.luc -= 31 * GIO)); H.ghi(F, o); await M.xetTag();
  assert.equal(p.lenh.length, 2); assert.equal(H.doc(F).xem[cv(B)].ma, B);
});

test("Người tháo tag khi hồ sơ còn đợt đang chạy ⇒ ghi lệch; người gắn đúng đợt đang chạy ⇒ khớp", async () => {
  hoSo({ [A]: { sheet: [[T - 1, T + 9]] }, [B]: { sheet: [[T - 1, T + 9]] } }); const p = pancake([A], "");
  await M.xetTag(); p.mang.delete(cv(A)); p.mang.add(cv(B)); const r = await M.xetTag(), o = H.doc(F);
  assert.equal(r.tayMoi, 1); assert.deepEqual([o.tay.map((t) => [t.ma, !!t.khop]), o.ganTay.map((t) => [t.ma, !!t.khop])], [[[A, false]], [[B, true]]]);
});

test("Page nhỏ hoặc chưa nối hồ sơ ⇒ không đụng; mã lạ, việc lạ bị từ chối", async () => {
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [[T, T + 9]] } }); daBat();
  H.ghi("ho-so-hoc-vien/noi-pancake.json", { [A]: { conv: cv(A), page: "NHO" } }); const p = pancake([A, C]); await M.xetTag();
  assert.deepEqual(await M.baoLuuDoi({ ma: B, viec: "them" }), { bo: "chưa nối hội thoại page lớn" });
  assert.match((await M.baoLuuDoi({ ma: "../x", viec: "them" })).loi, /Mã khoá/); assert.match((await M.baoLuuDoi({ ma: A, viec: "la" })).loi, /Việc/);
  assert.deepEqual(p.lenh, []);
});

test("Chạy thử chỉ đọc: nếu bật ngay thì không làm ai, mọi ca lệch nằm trong danh sách tồn; không ghi gì", async () => {
  hoSo({ [A]: { sheet: [[T - 9, T]] }, [B]: { sheet: [[T - 1, T + 9]] } }); const p = pancake([A], ""); const r = await M.xetTag(() => {}, { thu: true });
  assert.deepEqual([r.gan, r.go, r.ton.map((x) => [x.ma, x.viec]).sort()], [[], [], [[A, "go"], [B, "gan"]]]);
  assert.deepEqual(p.lenh, []); assert.equal(H.doc(F), null); assert.equal(H.doc("tag-bao-luu/ton.json"), null);
});
