// 18/12 thầy: rời hội thoại chưa đọc mà chưa xử lý ⇒ đánh dấu lại chưa đọc. Mã thật server/chua-doc.mjs chạy trong hộp cát
// với Pancake GIẢ (globalThis.__PANCAKE_FETCH). Không gọi Pancake thật. Mã page và khoá đều là số giả.
import { after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const LON = "900000000000001", NHO = "900000000000002";
const H = hopCat(["server/chua-doc.mjs", "server/checklist-tin.mjs"], {
  "server/pancake.mjs": "export const layTinNhan = async (conv) => ({ list: globalThis.__TIN_LON?.[conv] || [] });\n",
  "lib/ai.mjs": `export const env = { PANCAKE_PAGE_LON_ID: "${LON}", PANCAKE_PAGE_LON_TOKEN: "tk-lon", PANCAKE_PAGE_NHO_ID: "${NHO}", PANCAKE_PAGE_NHO_TOKEN: "tk-nho", PANCAKE_PAGE_ZALO_ID: "pzl_700000000000001", PANCAKE_PAGE_ZALO_TOKEN: "tk-zalo" };\n`,
});
const M = await H.nap("server/chua-doc.mjs");
const GV = { id: "G1", ten: "Giáo viên Giả", vai: "gv" }, SALES = { id: "S1", ten: "Sales Giả", vai: "sales" };
let goi = [];
beforeEach(() => {
  goi = []; globalThis.__TIN_LON = {}; globalThis.__TIN_NHO = [];
  globalThis.__PANCAKE_FETCH = async (url, init = {}) => {
    if (/\/messages\?/.test(url)) return { ok: true, status: 200, json: async () => ({ success: true, messages: globalThis.__TIN_NHO }) }; // chỉ đọc
    goi.push({ url, method: init.method }); return { ok: true, status: 200, json: async () => ({ success: true }) };
  };
});
after(() => { delete globalThis.__PANCAKE_FETCH; delete globalThis.__TIN_LON; delete globalThis.__TIN_NHO; H.don(); });

test("mặc định TẮT: chưa có che-do.json thì không ai dùng, không gọi Pancake", async () => {
  H.xoa("chua-doc/che-do.json");
  assert.deepEqual(await M.xuLyChuaDoc("che-do", {}, GV), [200, { bat: false }]);
  const [ma] = await M.xuLyChuaDoc("danh-dau", { conv: `${LON}_123` }, GV);
  assert.equal(ma, 403);
  H.ghi("chua-doc/che-do.json", { bat: "true" }); // chữ "true" không tính là bật
  assert.deepEqual(await M.xuLyChuaDoc("che-do", {}, GV), [200, { bat: false }]);
  assert.equal(goi.length, 0);
});

test("chưa đăng nhập thì từ chối", async () => {
  assert.equal((await M.xuLyChuaDoc("che-do", {}, null))[0], 401);
});

test("bật cho mọi vai; chiNguoi thì chỉ những người đó (thử thật trên máy thầy)", async () => {
  H.ghi("chua-doc/che-do.json", { bat: true });
  assert.equal((await M.xuLyChuaDoc("che-do", {}, GV))[1].bat, true);
  assert.equal((await M.xuLyChuaDoc("che-do", {}, SALES))[1].bat, true);
  H.ghi("chua-doc/che-do.json", { bat: true, chiNguoi: ["S1"] });
  assert.equal((await M.xuLyChuaDoc("che-do", {}, GV))[1].bat, false);
  assert.equal((await M.xuLyChuaDoc("che-do", {}, SALES))[1].bat, true);
});

test("đánh dấu: gọi ĐÚNG một cửa unread, đúng page và khoá của page đó, ghi nhật ký không có khoá", async () => {
  H.ghi("chua-doc/che-do.json", { bat: true });
  H.xoa("chua-doc/nhat-ky.jsonl");
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: `${LON}_123`, ly: "doi" }, GV), [200, { ok: true }]);
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: `${NHO}_456` }, SALES), [200, { ok: true }]);
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: "pzl_u_700000000000001_789" }, GV), [200, { ok: true }]);
  assert.deepEqual(goi.map((g) => g.method), ["POST", "POST", "POST"]);
  assert.match(goi[0].url, new RegExp(`^https://pages\\.fm/api/public_api/v1/pages/${LON}/conversations/${LON}_123/unread\\?page_access_token=tk-lon$`));
  assert.match(goi[1].url, new RegExp(`/pages/${NHO}/conversations/${NHO}_456/unread\\?page_access_token=tk-nho$`));
  assert.match(goi[2].url, /\/pages\/pzl_700000000000001\/conversations\/pzl_u_700000000000001_789\/unread\?page_access_token=tk-zalo$/);
  const log = require_log();
  assert.equal(log.length, 3);
  assert.deepEqual([log[0].ai, log[0].conv, log[0].ok, log[0].ly], ["G1", `${LON}_123`, true, "doi"]);
  assert.equal(JSON.stringify(log).includes("tk-"), false, "không log khoá");
});

test("KHÔNG áp dụng: bình luận bài viết, nhóm Messenger, page lạ ⇒ bỏ qua êm, không gọi Pancake (thầy 18/12: 'Ko áp dụng với cmt')", async () => {
  H.ghi("chua-doc/che-do.json", { bat: true });
  const khong = [
    `${LON}_111_222`, // bình luận: {post}_{comment}, bài của page ⇒ 3 phần
    "111_222", // bình luận dạng {post}_{comment} không mang mã page
    `${NHO}_111_222`,
    "t_700000000000009", // kiểu mã nhóm Messenger
    `${LON}_t_700000000000009`,
    "123456_789", // page lạ
    "pzl_x_700000000000001_1",
  ];
  for (const conv of khong) {
    assert.equal(M.trangChuaDoc(conv), null, conv);
    assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv }, GV), [200, { ok: true, boQua: "khong-ap-dung" }], conv);
  }
  assert.equal((await M.xuLyChuaDoc("danh-dau", { conv: "" }, GV))[0], 400);
  assert.equal(goi.length, 0);
});

test("nhóm Zalo (pzl_g_) CÓ áp dụng (thầy 18/12 'chỉ nhóm Zalo thôi'): đánh dấu bằng khoá Zalo; nhân viên đã gửi trong nhóm sau lúc mở ⇒ bỏ qua", async () => {
  H.ghi("chua-doc/che-do.json", { bat: true });
  const nhom = "pzl_g_700000000000001_55";
  assert.equal(M.trangChuaDoc(nhom), "ZALO");
  const tu = Date.parse("2026-12-18T05:00:00Z");
  const iso = (ms) => new Date(ms).toISOString().slice(0, 19);
  // chỉ thành viên nhóm nhắn, và tin nhân viên TRƯỚC lúc mở ⇒ đánh dấu
  globalThis.__TIN_NHO = [{ id: "a", inserted_at: iso(tu - 600e3), from: { id: "nv", uid: "u1" } }, { id: "b", inserted_at: iso(tu + 5e3), from: { id: "tv1" } }];
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: nhom, tu }, GV), [200, { ok: true }]);
  assert.match(goi.at(-1).url, /\/pages\/pzl_700000000000001\/conversations\/pzl_g_700000000000001_55\/unread\?page_access_token=tk-zalo$/);
  // nhân viên gửi trong nhóm sau lúc mở ⇒ đã xử lý
  globalThis.__TIN_NHO = [...globalThis.__TIN_NHO, { id: "c", inserted_at: iso(tu + 9e3), from: { id: "nv", uid: "u1" } }];
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: nhom, tu }, GV), [200, { ok: true, boQua: "da-tra-loi" }]);
  assert.equal(goi.length, 1);
  // Checklist dùng chung vẫn không đọc nhóm
  const { trangCua } = await H.nap("server/checklist-tin.mjs");
  assert.equal(trangCua(nhom), null);
});

test("Pancake trả lỗi hay không trả success thì báo lỗi rõ, để tiện ích hiện dòng đỏ", async () => {
  H.ghi("chua-doc/che-do.json", { bat: true });
  globalThis.__PANCAKE_FETCH = async () => ({ ok: false, status: 500, json: async () => ({}) });
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: `${LON}_1` }, GV), [502, { loi: "Pancake báo lỗi (500)" }]);
  globalThis.__PANCAKE_FETCH = async () => ({ ok: true, status: 200, json: async () => ({ success: false }) });
  assert.equal((await M.xuLyChuaDoc("danh-dau", { conv: `${LON}_1` }, GV))[0], 502);
  globalThis.__PANCAKE_FETCH = async () => { throw new Error("mất mạng"); };
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: `${LON}_1` }, GV), [502, { loi: "Không gọi được Pancake" }]);
});

test("người dùng đã gửi tin cho khách SAU lúc mở thì đã xử lý: không đánh dấu; tin trước lúc mở, ghi chú nội bộ không tính", async () => {
  H.ghi("chua-doc/che-do.json", { bat: true });
  const tu = Date.parse("2026-12-18T03:00:00Z"), iso = (ms) => new Date(ms).toISOString().slice(0, 19);
  // Page lớn: tin trang sau lúc mở ⇒ bỏ qua
  globalThis.__TIN_LON = { [`${LON}_1`]: [{ vai: "hv", utc: iso(tu - 60e3) }, { vai: "gv", utc: iso(tu + 30e3) }] };
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: `${LON}_1`, tu }, GV), [200, { ok: true, boQua: "da-tra-loi" }]);
  // Page lớn: tin trang TRƯỚC lúc mở ⇒ vẫn đánh dấu
  globalThis.__TIN_LON = { [`${LON}_2`]: [{ vai: "gv", utc: iso(tu - 600e3) }, { vai: "hv", utc: iso(tu - 60e3) }] };
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: `${LON}_2`, tu }, GV), [200, { ok: true }]);
  // Page nhỏ: chỉ có ghi chú nội bộ sau lúc mở ⇒ vẫn đánh dấu; có tin nhân viên gửi ⇒ bỏ qua
  globalThis.__TIN_NHO = [{ id: "m1", inserted_at: iso(tu - 60e3), from: { id: "kh" } }];
  const notes = [{ message: "ghi chú", created_at: tu + 10e3 }];
  globalThis.__PANCAKE_FETCH = async (url, init = {}) => {
    if (/\/messages\?/.test(url)) return { ok: true, status: 200, json: async () => ({ success: true, messages: globalThis.__TIN_NHO, notes }) };
    goi.push({ url, method: init.method }); return { ok: true, status: 200, json: async () => ({ success: true }) };
  };
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: `${NHO}_3`, tu }, SALES), [200, { ok: true }]);
  globalThis.__TIN_NHO = [...globalThis.__TIN_NHO, { id: "m2", inserted_at: iso(tu + 5e3), from: { id: "nv", uid: "u1", admin_name: "Sales Giả" } }];
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: `${NHO}_3`, tu }, SALES), [200, { ok: true, boQua: "da-tra-loi" }]);
  assert.equal(goi.length, 2, "chỉ 2 lần gọi unread: LON_2 và lần đầu NHO_3");
  assert.ok(goi.every((g) => /\/unread\?/.test(g.url)));
});

test("đọc tin hỏng thì vẫn đánh dấu (thà dư dấu chưa đọc còn hơn trôi)", async () => {
  H.ghi("chua-doc/che-do.json", { bat: true });
  globalThis.__PANCAKE_FETCH = async (url, init = {}) => {
    if (/\/messages\?/.test(url)) throw new Error("mất mạng lúc đọc");
    goi.push({ url, method: init.method }); return { ok: true, status: 200, json: async () => ({ success: true }) };
  };
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: `${NHO}_9`, tu: Date.now() }, GV), [200, { ok: true }]);
  assert.equal(goi.length, 1);
});

test("Facebook báo tin không tới (guiLoi): tin trang sau lúc mở KHÔNG tính là đã trả lời, vẫn đánh dấu", async () => {
  H.ghi("chua-doc/che-do.json", { bat: true });
  const tu = Date.parse("2026-12-18T03:00:00Z");
  globalThis.__TIN_LON = { [`${LON}_7`]: [{ vai: "gv", utc: new Date(tu + 30e3).toISOString().slice(0, 19) }] };
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: `${LON}_7`, tu, guiLoi: true }, GV), [200, { ok: true }]);
  assert.equal(goi.length, 1);
});

test("nút Đánh dấu đã đọc (de-troi): KHÔNG gọi Pancake, chỉ ghi ai, lúc nào, hội thoại nào; Quản lý xem lịch sử, người khác không", async () => {
  H.xoa("chua-doc/nhat-ky.jsonl");
  assert.deepEqual(await M.xuLyChuaDoc("de-troi", { conv: `${LON}_8` }, SALES), [200, { ok: true }]);
  assert.equal(goi.length, 0, "không gọi Pancake");
  assert.equal((await M.xuLyChuaDoc("de-troi", {}, SALES))[0], 400);
  const QL = { id: "Q1", ten: "Quản Lý Giả", vai: "ql" };
  const [ma, r] = await M.xuLyChuaDoc("lich-su", {}, QL);
  assert.equal(ma, 200);
  assert.deepEqual([r.ds[0].ai, r.ds[0].ten, r.ds[0].conv, r.ds[0].deTroi], ["S1", "Sales Giả", `${LON}_8`, true]);
  assert.equal((await M.xuLyChuaDoc("lich-su", {}, GV))[0], 403);
});

test("thầy 18/12 ca A → B → C: máy chủ KHÔNG nhớ lần dìm theo hội thoại; danh-dau sau đó vẫn gọi Pancake", async () => {
  H.ghi("chua-doc/che-do.json", { bat: true });
  assert.deepEqual(await M.xuLyChuaDoc("de-troi", { conv: `${LON}_9` }, SALES), [200, { ok: true }]);
  assert.deepEqual(await M.xuLyChuaDoc("danh-dau", { conv: `${LON}_9` }, GV), [200, { ok: true }]);
  assert.equal(goi.length, 1);
});

test("da-tra-loi (cảnh báo trước khi chuyển): đã gửi tin sau lúc mở ⇒ true; chưa ⇒ false; công tắc tắt hay loại không áp dụng ⇒ null; không gọi /unread", async () => {
  H.ghi("chua-doc/che-do.json", { bat: true });
  const tu = Date.parse("2026-12-18T05:00:00Z"), iso = (ms) => new Date(ms).toISOString().slice(0, 19);
  globalThis.__TIN_LON = { [`${LON}_11`]: [{ vai: "gv", utc: iso(tu + 5e3) }], [`${LON}_12`]: [{ vai: "hv", utc: iso(tu + 5e3) }] };
  assert.deepEqual(await M.xuLyChuaDoc("da-tra-loi", { conv: `${LON}_11`, tu }, GV), [200, { daTraLoi: true }]);
  assert.deepEqual(await M.xuLyChuaDoc("da-tra-loi", { conv: `${LON}_12`, tu }, GV), [200, { daTraLoi: false }]);
  assert.deepEqual(await M.xuLyChuaDoc("da-tra-loi", { conv: `${LON}_111_222`, tu }, GV), [200, { daTraLoi: null }]);
  H.xoa("chua-doc/che-do.json");
  assert.deepEqual(await M.xuLyChuaDoc("da-tra-loi", { conv: `${LON}_11`, tu }, GV), [200, { daTraLoi: null }]);
  assert.equal(goi.length, 0);
});

function require_log() {
  const fs = globalThis.process.getBuiltinModule("node:fs");
  return fs.readFileSync(`${H.goc}/data-private/chua-doc/nhat-ky.jsonl`, "utf8").trim().split("\n").map((l) => JSON.parse(l));
}
