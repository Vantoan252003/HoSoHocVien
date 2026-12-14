// Kiểm GỬI TIN sau Tạo hồ sơ (13/12/2026 thầy chốt: soạn sẵn ⇒ "Xác nhận" ⇒ "Gửi tự động" ⇒ máy gửi). Chạy: npm test
// Mã thật server/gui-tin-pancake.mjs + tao-ho-so.mjs + ho-so-tu-pancake.mjs trong hộp cát, Pancake GIẢ. Không gửi tin thật.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const PAGE = "999", CONV = PAGE + "_1";
const H = hopCat(["server/gui-tin-pancake.mjs", "server/tao-ho-so.mjs", "server/ghi-chu-pancake.mjs", "server/ho-so-tu-pancake.mjs", "data/giao-trinh/nlcb-7.json"], {
  "lib/ai.mjs": `export const env = { PANCAKE_PAGE_LON_ID: "${PAGE}", PANCAKE_PAGE_LON_TOKEN: "tk-gia", HO_SO_APP_URL: "http://app-gia" };\n`,
  "server/pancake.mjs": "export const layTinNhan = async () => ({ list: [], meta: {} });\n",
});
const M = await H.nap("server/gui-tin-pancake.mjs");
const T = await H.nap("server/tao-ho-so.mjs");
const X = await H.nap("server/ho-so-tu-pancake.mjs");
globalThis.__GUI_TIN_NGU = 0;
after(() => { delete globalThis.__PANCAKE_FETCH; delete globalThis.__GUI_TIN_NGU; H.don(); });

const AI = { id: "NS16", ten: "Sales 1", vai: "sales" };
const ANH = H.goc + "/data-private/tao-ho-so/anh/";
let goi, hongLan;
const daTao = (ma = "A09999", conv = CONV) => fs.writeFileSync(H.goc + "/data-private/tao-ho-so/nhat-ky.jsonl", JSON.stringify({ ai: "NS16", khoaTrung: `${conv}|hv@gmail.com|2026-12-13`, ma, ketQua: {} }) + "\n");
beforeEach(() => {
  goi = []; hongLan = 0;
  fs.rmSync(H.goc + "/data-private/tao-ho-so", { recursive: true, force: true });
  fs.mkdirSync(ANH, { recursive: true });
  globalThis.__PANCAKE_FETCH = async (url, init = {}) => {
    const loai = /upload_contents/.test(url) ? "anh" : "tin";
    goi.push({ loai, url, body: loai === "tin" ? JSON.parse(init.body) : null });
    if (hongLan && goi.length === hongLan) return { ok: false, status: 500, json: async () => ({ success: false }) };
    return { ok: true, status: 200, json: async () => (loai === "anh" ? { success: true, id: "anh-" + goi.length } : { success: true, id: "m-" + goi.length }) };
  };
});
const TIN = [{ ma: "gtl1", chu: "Anh kiểm tra gmail…" }, { ma: "gtl2", anh: true }, { ma: "gtl3", chu: "Chúng ta bắt đầu từ video BÀI 1: Trường độ & Cao độ nhé." }];

test("chưa tạo hồ sơ bằng nút Tạo hồ sơ ⇒ không gửi gì", async () => {
  const r = await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: CONV, ma: "A09999", tin: [TIN[0]] }, AI);
  assert.match(r.loi, /Không thấy hồ sơ vừa tạo/);
  assert.equal(goi.length, 0);
});

test("gửi đúng thứ tự chữ, ảnh, chữ; bấm lần 2 không gửi lại", async () => {
  daTao(); fs.writeFileSync(ANH + "gtl2.jpg", "anh-gia");
  const r = await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: CONV, ma: "A09999", tin: TIN }, AI);
  assert.equal(r.ok, true);
  assert.deepEqual(goi.map((g) => g.loai), ["tin", "anh", "tin", "tin"]);
  assert.equal(goi[0].body.action, "reply_inbox");
  assert.equal(goi[0].body.message, TIN[0].chu);
  assert.deepEqual(goi[2].body.content_ids, ["anh-2"]);
  assert.ok(goi.every((g) => g.url.includes(`/pages/${PAGE}/`) && g.url.includes("page_access_token=")));
  const r2 = await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: CONV, ma: "A09999", tin: TIN }, AI);
  assert.equal(r2.daGui, true); assert.equal(goi.length, 4);
  assert.ok(!fs.readFileSync(H.goc + "/data-private/tao-ho-so/gui-tin.jsonl", "utf8").includes("kiểm tra gmail"), "nhật ký không chép chữ tin");
});

test("thiếu ảnh trên máy chủ ⇒ không gửi tin nào", async () => {
  daTao();
  const r = await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: CONV, ma: "A09999", tin: TIN }, AI);
  assert.match(r.loi, /Chưa có ảnh/); assert.equal(goi.length, 0);
  assert.deepEqual(M.coAnh(), { gtl2: false, gtl4: false });
});

test("chặn: CSKH, hội thoại không thuộc Page lớn, hội thoại khác hội thoại đã tạo", async () => {
  daTao();
  assert.match((await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: CONV, ma: "A09999", tin: [TIN[0]] }, { ...AI, vai: "cskh" })).loi, /Chỉ Sales/);
  assert.match((await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: "111_1", ma: "A09999", tin: [TIN[0]] }, AI)).loi, /không thuộc Page lớn/);
  assert.match((await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: PAGE + "_2", ma: "A09999", tin: [TIN[0]] }, AI)).loi, /Không thấy hồ sơ vừa tạo/);
  assert.equal(goi.length, 0);
});

test("lỗi giữa chừng ⇒ dừng, báo tin đã đi, không tự gửi lại", async () => {
  daTao(); fs.writeFileSync(ANH + "gtl2.jpg", "anh-gia"); hongLan = 2;
  const r = await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: CONV, ma: "A09999", tin: TIN }, AI);
  assert.match(r.loi, /Tin 2\/3 chưa gửi được/); assert.deepEqual(r.da.map((x) => x.ma), ["gtl1"]);
  assert.equal(goi.length, 2);
  assert.equal((await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: CONV, ma: "A09999", tin: TIN }, AI)).daGui, true);
});

test("Nhận tiền: TIỀN MẶT ⇒ tiền mặt; KHÁC phải điền tay; danh mục có bài học theo giáo trình", async () => {
  const dm = T.danhMuc();
  assert.equal(dm.baiHoc[0].so, 1); assert.equal(dm.baiHoc[0].ten, "Trường độ & Cao độ"); assert.equal(dm.baiHoc.length, 19);
  assert.deepEqual(dm.sach, ["NLCB GRADE 1 (8th)", "NLCB GRADE 2-3 (8th)", "Flashcards", "NLCB (7th)"], "13/12 21:34 thầy: danh mục sách tạm thời");
  assert.deepEqual(dm.gia.goi, { "20W": 2800000, "12W": 2400000, "8W": 1700000 }, "13/12 21:40: giá gói theo câu báo giá Sales đang dùng");
  assert.deepEqual(dm.gia.sach, {}, "giá sách chờ thầy"); assert.equal(dm.gia.tam, true, "BÍ THƯ: chưa có lời thầy chốt thì là GIÁ TẠM");
  const goiLuat = Object.keys(JSON.parse(fs.readFileSync(new URL("../data/luat-goi.json", import.meta.url), "utf8")).goi);
  assert.deepEqual(Object.keys(dm.gia.goi), goiLuat, "BÍ THƯ: danh sách gói lấy từ luat-goi.json, đúng các gói đang bán");
  fs.writeFileSync(H.goc + "/data-private/tao-ho-so/bang-gia.json", JSON.stringify({ thay_chot: true, goi: { "20W": 2540000, "99W": 1 }, sach: { Flashcards: 60000 } }));
  assert.deepEqual(T.danhMuc().gia, { goi: { "20W": 2540000, "12W": 2400000, "8W": 1700000 }, sach: { Flashcards: 60000 }, tam: false }, "gói không có trong luật thì bỏ"); fs.rmSync(H.goc + "/data-private/tao-ho-so/bang-gia.json");
  fs.writeFileSync(H.goc + "/data-private/tao-ho-so/sach.json", JSON.stringify(["Sách A", "Sách B"])); assert.deepEqual(T.danhMuc().sach, ["Sách A", "Sách B"]); fs.rmSync(H.goc + "/data-private/tao-ho-so/sach.json");
  const r = await T.tao({ conv: CONV, hs: { loai: "moi", gmail: "a@gmail.com", goi: "20W", sd: "2026-12-14" }, don: { thanhTien: 1, nganHang: "KHÁC" } }, AI);
  assert.match(r.loi, /mục KHÁC phải điền tay/);
});

test("đoán xưng hô: ghi chú > tin page > giới tính", () => {
  assert.deepEqual(X.doanXungHo("NAM GIÀ - xưng anh", ["chị ơi"], "female"), { x: "anh", tu: "ghi chú" });
  assert.deepEqual(X.doanXungHo("", ["Dạ chị ơi thầy gửi nha", "chị kiểm tra giúp thầy nhé"], "male"), { x: "chị", tu: "tin nhắn" });
  assert.deepEqual(X.doanXungHo("", [], "male"), { x: "anh", tu: "giới tính" });
  assert.equal(X.doanXungHo("", [], null), null);
  // 13/12 tối: chữ có dấu ở cuối (ị, ô, ú) trước đây bị trượt rồi rơi xuống giới tính
  for (const [g, x] of [["XƯNG CÔ", "cô"], ["NAM GIÀ - XƯNG CHÚ", "chú"], ["nữ già, xưng chị", "chị"], ["xưng hô: bác", "bác"], ["xưng là bạn (nt)", "bạn"], ["Xưng con\nA01234", "con"], ["xưng Sr", "sr"], ["XƯNG CHA", "cha"], ["XƯNG SƯ CÔ", "sư cô"], ["xưng mẹ", "mẹ"], ["xưng anh nhé", "anh"]])
    assert.deepEqual(X.doanXungHo(g, ["anh ơi"], "male"), { x, tu: "ghi chú" }, g);
  assert.deepEqual(X.DS_XUNG, ["cô", "chú", "anh", "chị", "em", "bạn", "bác", "con", "sr", "cha"]);
  // chữ lạ: giữ nguyên chữ, nhưng Sales phải xác nhận (tu khác "ghi chú")
  for (const [g, x] of [["xưng Bom", "Bom"], ["xưng chị Liên", "chị Liên"], ["xưng anh/chị", "anh"], ["xưng em gọi chị", "em"]]) {
    const r = X.doanXungHo(g, [], "male"); assert.equal(r.x, x, g); assert.notEqual(r.tu, "ghi chú", g);
  }
  assert.equal(X.doanXungHo("không xưng hô bừa bãi với khách này", [], "female").tu, "giới tính");
});

test("chưa bấm đủ 2 nút ⇒ không gửi", async () => {
  daTao();
  assert.match((await M.guiTin({ conv: CONV, ma: "A09999", tin: [TIN[0]] }, AI)).loi, /Chưa bấm đủ 2 nút/);
  assert.match((await M.guiTin({ xacNhan: true, conv: CONV, ma: "A09999", tin: [TIN[0]] }, AI)).loi, /Chưa bấm đủ 2 nút/);
  assert.equal(goi.length, 0);
});

test("nhật ký ghi ai bấm, hội thoại, mã khoá, message_id", async () => {
  daTao();
  await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: CONV, ma: "A09999", tin: [TIN[0]] }, AI);
  const d = fs.readFileSync(H.goc + "/data-private/tao-ho-so/gui-tin.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l)).pop();
  assert.equal(d.ai, "NS16"); assert.equal(d.conv, CONV); assert.equal(d.ma, "A09999"); assert.equal(d.da[0].id, "m-1"); assert.ok(d.luc);
});

test("bộ nhiều ảnh (thư mục anh/gtl4/) ⇒ tải từng ảnh rồi gửi chung một tin", async () => {
  daTao(); fs.mkdirSync(ANH + "gtl4", { recursive: true });
  for (const f of ["02.png", "01.png", "ghi-chu.txt"]) fs.writeFileSync(ANH + "gtl4/" + f, "x");
  const r = await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: CONV, ma: "A09999", tin: [{ ma: "gtl4", anh: true }] }, AI);
  assert.equal(r.ok, true);
  assert.deepEqual(goi.map((g) => g.loai), ["anh", "anh", "tin"]);
  assert.deepEqual(goi[2].body.content_ids, ["anh-1", "anh-2"]);
  assert.deepEqual(M.coAnh(), { gtl2: false, gtl4: true });
});

test("mã khoá cấp lại sau khi xoá ⇒ lần tạo mới được gửi lại", async () => {
  daTao();
  const D = H.goc + "/data-private/tao-ho-so/";
  fs.writeFileSync(D + "gui-tin.jsonl", JSON.stringify({ luc: "2026-01-01T00:00:00.000Z", batDau: true, ai: "NS16", conv: CONV, ma: "A09999" }) + "\n");
  fs.writeFileSync(D + "nhat-ky.jsonl", JSON.stringify({ luc: new Date().toISOString(), khoaTrung: `${CONV}|hv@gmail.com|x`, ma: "A09999" }) + "\n");
  const r = await M.guiTin({ xacNhan: true, nut: "gui-tu-dong", conv: CONV, ma: "A09999", tin: [TIN[0]] }, AI);
  assert.equal(r.ok, true);
});
