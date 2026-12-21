// 19/12 thầy (c3): "vá luôn đi. Sao ko tìm cách nào gọn để xác định một hội thoại chưa đọc nhỉ". Máy chủ hỏi Pancake hội thoại
// có đang chưa đọc không, CHỈ ĐỌC (GET), thường 2 lượt. Pancake GIẢ, mã page và khoá giả.
import { after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const LON = "900000000000001", NHO = "900000000000002";
const H = hopCat(["server/chua-doc.mjs", "server/checklist-tin.mjs"], {
  "server/pancake.mjs": "export const layTinNhan = async () => ({ list: [] });\n",
  "lib/ai.mjs": `export const env = { PANCAKE_PAGE_LON_ID: "${LON}", PANCAKE_PAGE_LON_TOKEN: "tk-lon", PANCAKE_PAGE_NHO_ID: "${NHO}", PANCAKE_PAGE_NHO_TOKEN: "tk-nho", PANCAKE_PAGE_ZALO_ID: "pzl_700000000000001", PANCAKE_PAGE_ZALO_TOKEN: "tk-zalo" };\n`,
});
const M = await H.nap("server/chua-doc.mjs");
const GV = { id: "G1", ten: "Giáo viên Giả", vai: "gv" };
const X = `${LON}_123`;
let goi, ds, tin;
beforeEach(() => {
  M._xoaNhoTra();
  H.ghi("chua-doc/che-do.json", { bat: true });
  goi = [];
  tin = [{ id: "m1", inserted_at: "2026-12-14T04:07:19.000000" }, { id: "m0", inserted_at: "2026-12-14T03:00:00.000000" }];
  ds = (until) => (until >= Date.parse("2026-12-14T04:07:19Z") / 1000 && until < Date.parse("2026-12-14T05:00:00Z") / 1000
    ? [{ id: `${LON}_9`, seen: true }, { id: X, seen: false, updated_at: "2026-12-14T04:07:19.000000" }] : [{ id: `${LON}_8`, seen: true }]);
  globalThis.__PANCAKE_FETCH = async (url, init = {}) => {
    goi.push({ url, method: init.method || "GET" });
    if (/\/messages\?/.test(url)) return { ok: true, status: 200, json: async () => ({ success: true, messages: tin }) };
    if (/\/v2\/pages\/.*\/conversations\?/.test(url)) {
      const until = Number(new URL(url).searchParams.get("until"));
      return { ok: true, status: 200, json: async () => ({ success: true, conversations: ds(until) }) };
    }
    return { ok: true, status: 200, json: async () => ({ success: true }) };
  };
});
after(() => { delete globalThis.__PANCAKE_FETCH; H.don(); });

test("chưa đọc ⇒ chuaDoc true, đúng 2 lượt, CHỈ GET (không unread, không read, không POST), đúng page và khoá", async () => {
  assert.deepEqual(await M.xuLyChuaDoc("trang-thai", { conv: X }, GV), [200, { chuaDoc: true }]);
  assert.equal(goi.length, 2);
  assert.deepEqual(goi.map((g) => g.method), ["GET", "GET"]);
  assert.ok(goi.every((g) => !/\/(unread|read)\b/.test(g.url.split("?")[0])));
  assert.match(goi[0].url, new RegExp(`/v1/pages/${LON}/conversations/${X}/messages\\?page_access_token=tk-lon$`));
  assert.match(goi[1].url, new RegExp(`/v2/pages/${LON}/conversations\\?fields=id,seen,updated_at&since=\\d+&until=${Date.parse("2026-12-14T04:07:19Z") / 1000 + 120}&page_access_token=tk-lon$`));
});

test("đã đọc ⇒ false; nhớ 15 giây: hỏi lại ngay không gọi Pancake lần nữa", async () => {
  ds = () => [{ id: X, seen: true }];
  assert.equal((await M.xuLyChuaDoc("trang-thai", { conv: X }, GV))[1].chuaDoc, false);
  const n = goi.length;
  assert.equal((await M.xuLyChuaDoc("trang-thai", { conv: X }, GV))[1].chuaDoc, false);
  assert.equal(goi.length, n);
});

test("không thấy quanh giờ tin cuối ⇒ thêm đúng 1 lượt tính từ bây giờ; vẫn không thấy ⇒ null (tối đa 3 lượt)", async () => {
  ds = () => [{ id: `${LON}_8`, seen: true }];
  assert.equal((await M.xuLyChuaDoc("trang-thai", { conv: X }, GV))[1].chuaDoc, null);
  assert.equal(goi.length, 3);
  M._xoaNhoTra(); goi = [];
  ds = (until) => (until > Date.now() / 1000 ? [{ id: X, seen: false }] : []);
  assert.equal((await M.xuLyChuaDoc("trang-thai", { conv: X }, GV))[1].chuaDoc, true);
  assert.equal(goi.length, 3);
});

test("công tắc tắt, loại không áp dụng (bình luận, nhóm Messenger), chưa đăng nhập ⇒ không gọi Pancake", async () => {
  H.ghi("chua-doc/che-do.json", { bat: false });
  assert.deepEqual(await M.xuLyChuaDoc("trang-thai", { conv: X }, GV), [200, { chuaDoc: null }]);
  H.ghi("chua-doc/che-do.json", { bat: true });
  assert.deepEqual(await M.xuLyChuaDoc("trang-thai", { conv: `${LON}_1_2` }, GV), [200, { chuaDoc: null }]);
  assert.deepEqual(await M.xuLyChuaDoc("trang-thai", { conv: "t_123" }, GV), [200, { chuaDoc: null }]);
  assert.equal((await M.xuLyChuaDoc("trang-thai", { conv: X }, null))[0], 401);
  assert.equal(goi.length, 0);
});

test("Pancake lỗi ⇒ null, không ném lỗi", async () => {
  globalThis.__PANCAKE_FETCH = async () => ({ ok: false, status: 500, json: async () => null });
  assert.deepEqual(await M.xuLyChuaDoc("trang-thai", { conv: X }, GV), [200, { chuaDoc: null }]);
});

test("trần lượt: mỗi người tối đa 20 lần tra mỗi phút, quá trần ⇒ null, không gọi Pancake", async () => {
  for (let i = 0; i < 20; i++) await M.xuLyChuaDoc("trang-thai", { conv: `${LON}_${1000 + i}` }, GV);
  const n = goi.length;
  assert.deepEqual(await M.xuLyChuaDoc("trang-thai", { conv: `${LON}_2000` }, GV), [200, { chuaDoc: null }]);
  assert.equal(goi.length, n);
  assert.notEqual((await M.xuLyChuaDoc("trang-thai", { conv: `${LON}_2001` }, { ...GV, id: "G2" }))[1].chuaDoc, undefined);
  assert.ok(goi.length > n, "người khác vẫn tra được");
});

test("Page nhỏ, Zalo cá nhân, nhóm Zalo: đúng page và khoá của page đó", async () => {
  for (const [conv, pid, tk] of [[`${NHO}_5`, NHO, "tk-nho"], ["pzl_u_700000000000001_7", "pzl_700000000000001", "tk-zalo"], ["pzl_g_700000000000001_9", "pzl_700000000000001", "tk-zalo"]]) {
    goi = []; ds = () => [{ id: conv, seen: false }];
    assert.equal((await M.xuLyChuaDoc("trang-thai", { conv }, GV))[1].chuaDoc, true, conv);
    assert.ok(goi.every((g) => g.url.includes(`/pages/${pid}/`) && g.url.endsWith(`page_access_token=${tk}`)), conv);
  }
});
