// Bài kiểm KHO TIN CHUNG. Chạy: node --test copilot/kho-tin/tests/
// Không gọi Pancake thật: fetch được thay bằng Pancake giả. Không đụng chìa khoá thật, không đụng kho thật (thư mục tạm).
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";

const TAM = fs.mkdtempSync(path.join(os.tmpdir(), "kho-tin-kiem-"));
Object.assign(process.env, {
  KHO_TIN_KHONG_BI_MAT: "1", KHO_TIN_DIR: path.join(TAM, "kho"), KHO_TIN_NOI: path.join(TAM, "icloud"), KHO_TIN_MAY: "M1",
  KHO_TIN_CACH_MS: "0", KHO_TIN_THU_LAI_MS: "1", KHO_TIN_TRAN_GIO: "100000", KHO_TIN_TRAN_GIO_NGAY: "100000",
  PANCAKE_PAGE_LON_ID: "111", PANCAKE_PAGE_LON_TOKEN: "tk-lon", PANCAKE_PAGE_NHO_ID: "222", PANCAKE_PAGE_NHO_TOKEN: "tk-nho",
  PANCAKE_PAGE_ZALO_ID: "333", PANCAKE_PAGE_ZALO_TOKEN: "tk-zalo",
});

// ---------- Pancake giả ----------
const P = { hoi: {}, goi: [], phuongThuc: new Set(), loi: false };
const iso = (ms) => new Date(ms).toISOString().replace("Z", "").replace(/\.(\d{3})$/, ".$1000");
function taoHoi(conv, soTin, { tuMs = Date.now() - 86400e3, tags = [] } = {}) {
  const tin = [];
  for (let i = 0; i < soTin; i++) tin.push({ id: `${conv}-m${i}`, inserted_at: iso(tuMs + i * 60e3), message: `tin <b>${i}</b>`,
    from: i % 3 === 0 ? { id: "111", uid: "u9", admin_name: "Cô Lan" } : { id: "kh1" }, attachments: i === 4 ? [{ type: "video", url: "https://x/v.mp4" }] : [] });
  P.hoi[conv] = { tin, tags, upd: tuMs + soTin * 60e3 };
}
function themTin(conv, k = 1) {
  const h = P.hoi[conv], n = h.tin.length, last = Date.parse(h.tin.at(-1).inserted_at + "Z");
  for (let i = 0; i < k; i++) h.tin.push({ id: `${conv}-m${n + i}`, inserted_at: iso(last + (i + 1) * 60e3), message: `mới ${n + i}`, from: { id: "kh1" } });
  h.upd = Date.now();
}
globalThis.fetch = async (url, opt = {}) => {
  P.phuongThuc.add(opt.method || "GET"); P.goi.push(String(url));
  if (P.loi) return { ok: false, status: 500, json: async () => ({}) };
  const u = new URL(url), mConv = u.pathname.match(/conversations\/([^/]+)\/messages$/);
  if (mConv) {
    const h = P.hoi[decodeURIComponent(mConv[1])]; const c = Number(u.searchParams.get("current_count") || 0);
    const moiTruoc = [...h.tin].reverse(); const arr = moiTruoc.slice(c, c + 30);
    return { ok: true, status: 200, json: async () => ({ messages: arr, conv_from: { name: "Học viên A" }, gender: "female",
      notes: [{ message: "A0123 khoá 6 tháng", created_at: 1765000000, created_by: { fb_name: "CSKH" } }], read_watermarks: [{ watermark: 1765000000000 }] }) };
  }
  if (/\/conversations$/.test(u.pathname)) {
    const since = Number(u.searchParams.get("since")) * 1000, until = Number(u.searchParams.get("until")) * 1000, tag = u.searchParams.get("tags");
    const ds = Object.entries(P.hoi).filter(([, h]) => h.upd <= until + 999 && (!tag || h.tags.includes(+tag))).sort((a, b) => b[1].upd - a[1].upd).slice(0, 60)
      .map(([id, h]) => ({ id, type: "INBOX", updated_at: iso(h.upd), message_count: h.tin.length, tags: h.tags.map((t) => ({ id: t })) }));
    void since; return { ok: true, status: 200, json: async () => ({ success: true, conversations: ds }) };
  }
  return { ok: false, status: 404, json: async () => ({}) };
};

let K, D, B, C, T, V;
before(async () => {
  D = await import("../pancake-doc.mjs"); K = await import("../kho.mjs"); B = await import("../bo-doc.mjs");
  C = await import("../chuyen.mjs"); T = await import("../cho-tro-ly.mjs"); V = await import("../pham-vi.mjs");
});
const xoaKho = () => { fs.rmSync(process.env.KHO_TIN_DIR, { recursive: true, force: true }); fs.rmSync(process.env.KHO_TIN_NOI, { recursive: true, force: true }); };
beforeEach(() => { xoaKho(); P.hoi = {}; P.goi = []; P.loi = false; process.env.KHO_TIN_MAY = "M1"; });
const ghiPhamVi = (pv) => { fs.mkdirSync(process.env.KHO_TIN_DIR, { recursive: true }); fs.writeFileSync(path.join(process.env.KHO_TIN_DIR, "pham-vi.json"), JSON.stringify({ lon: {}, nho: {}, zalo: {}, tatCa: [], ...pv })); };

test("chuẩn hoá tin: giữ nguyên văn, bỏ HTML, phân vai, tệp đính kèm", () => {
  const r = D.chuanTin({ id: 5, inserted_at: "2026-11-22T19:11:03.000000", original_message: "a<br>b &amp; c", from: { id: "111", uid: "u1", admin_name: "GV" },
    attachments: [{ type: "photo", url: "https://img" }] }, "111");
  assert.deepEqual(r, { id: "5", at: "2026-11-22T19:11:03.000000", vai: "page", uid: "u1", ten: "GV", text: "a\nb & c", tep: [{ k: "photo", u: "https://img" }] });
  assert.equal(D.chuanTin({ id: 6, from: { id: "kh" }, message: "x".repeat(5000) }, "111").text.length, 5000, "không cắt chữ");
  assert.equal(D.msCua("2026-11-22T19:11:03.000000"), Date.UTC(2026, 10, 22, 19, 11, 3));
});

test("cất tin: ghi nối thêm, bỏ trùng, bản sửa thắng, mốc mới/cũ", () => {
  const a = { id: "1", at: "2026-01-01T00:00:00", vai: "kh", text: "a" }, b = { id: "2", at: "2026-01-02T00:00:00", vai: "page", text: "b" };
  assert.equal(K.cat("lon", "111_x", [a, b], { them: { ten: "A" } }), 2);
  assert.equal(K.cat("lon", "111_x", [a, b]), 0, "nhận lại không sinh trùng");
  assert.equal(K.cat("lon", "111_x", [{ ...a, xoa: 1 }]), 1);
  const tin = K.docTin("lon", "111_x");
  assert.equal(tin.length, 2); assert.equal(tin[0].xoa, 1);
  const m = K.docMeta("lon", "111_x");
  assert.equal(m.soTin, 2); assert.equal(m.moiId, "2"); assert.equal(m.ten, "A"); assert.equal(m.du, false);
  K.cat("lon", "111_x", [], { het: true }); assert.equal(K.docMeta("lon", "111_x").du, true);
  K.cat("lon", "111_x", [], { hoTrong: true }); assert.equal(K.docMeta("lon", "111_x").du, false, "có khoảng trống ⇒ phải đọc trọn lại");
});

test("đọc hội thoại: dừng ở tin đã có (1 lượt gọi), đọc trọn thì báo hết lịch sử", async () => {
  taoHoi("111_a", 95);
  const r = await D.docHoiThoai("lon", "111_a");
  assert.equal(r.tin.length, 95); assert.equal(r.het, true); assert.equal(r.soTrang, 4);
  assert.equal(r.meta.ten, "Học viên A"); assert.equal(r.meta.ghiChu[0].text, "A0123 khoá 6 tháng");
  K.cat("lon", "111_a", r.tin, { them: r.meta, het: true });
  themTin("111_a", 2); P.goi = [];
  const r2 = await D.docHoiThoai("lon", "111_a", { daCo: K.maDaCo("lon", "111_a") });
  assert.equal(r2.tin.length, 2); assert.equal(r2.cham, true); assert.equal(P.goi.length, 1);
});

test("bộ đọc cập nhật: ngoài phạm vi thì bỏ, trong phạm vi thì cất; số tin không đổi thì không đọc lại", async () => {
  taoHoi("111_hv", 10); taoHoi("111_khach", 10); ghiPhamVi({ lon: { "111_hv": 1 } });
  const kq = await B.capNhat({ pages: ["lon"] });
  assert.equal(kq.doc, 1); assert.equal(kq.boQua, 1);
  assert.equal(K.docTin("lon", "111_hv").length, 10); assert.equal(K.docMeta("lon", "111_hv").du, true);
  assert.equal(K.docMeta("lon", "111_khach"), null);
  P.hoi["111_hv"].tags = [144]; P.hoi["111_hv"].upd = Date.now(); P.goi = [];
  const kq2 = await B.capNhat({ pages: ["lon"] });
  assert.equal(kq2.doc, 0, "chỉ đổi tag ⇒ không đọc tin"); assert.deepEqual(K.docMeta("lon", "111_hv").tags, [144]);
  themTin("111_hv", 3);
  const kq3 = await B.capNhat({ pages: ["lon"] });
  assert.equal(kq3.doc, 1); assert.equal(kq3.tinMoi, 3); assert.equal(K.docTin("lon", "111_hv").length, 13);
});

test("đọc dần: hội thoại mới chỉ lấy 1 trang lúc cập nhật, đọc dần lấy trọn; ưu tiên đang học", async () => {
  taoHoi("111_dai", 200); taoHoi("111_cu", 40); ghiPhamVi({ lon: { "111_dai": 1, "111_cu": 3 } });
  await B.capNhat({ pages: ["lon"] });
  assert.equal(K.docTin("lon", "111_dai").length, 30); assert.equal(K.docMeta("lon", "111_dai").du, false);
  assert.deepEqual(B.hangDoi().map((h) => h.conv), ["111_dai", "111_cu"]);
  const kq = await B.docDan({ toiDa: 1 });
  assert.equal(kq.xong, 1); assert.equal(K.docTin("lon", "111_dai").length, 200); assert.equal(K.docMeta("lon", "111_dai").du, true);
  await B.docDan({}); assert.equal(B.hangDoi().length, 0);
});

test("chỉ có lệnh GET tới Pancake (không gửi, không đổi tag, không đánh dấu đã đọc)", async () => {
  taoHoi("111_g", 5); ghiPhamVi({ lon: { "111_g": 1 } });
  await B.capNhat({ pages: ["lon"] }); await B.docDan({});
  assert.deepEqual([...P.phuongThuc], ["GET"]);
  for (const f of fs.readdirSync(path.join(import.meta.dirname, ".."))) if (f.endsWith(".mjs")) {
    const s = fs.readFileSync(path.join(import.meta.dirname, "..", f), "utf8");
    assert.ok(!/method:\s*["'](POST|PUT|DELETE|PATCH)/i.test(s), `${f} có lệnh ghi`);
  }
});

test("chuyển M1 → M3: gói, nhận, nhận lại không trùng, băm lệch thì chờ", async () => {
  taoHoi("111_c", 50); ghiPhamVi({ lon: { "111_c": 1 } });
  await B.capNhat({ pages: ["lon"] }); await B.docDan({});
  const g = await C.goi(); assert.ok(g.soDong > 50);
  const kho1 = process.env.KHO_TIN_DIR;
  process.env.KHO_TIN_MAY = "M3"; process.env.KHO_TIN_DIR = path.join(TAM, "kho-m3");
  try {
    const r = await C.nhan(); assert.equal(r.goi, 1);
    assert.equal(K.docTin("lon", "111_c").length, 50); assert.equal(K.docMeta("lon", "111_c").du, true); assert.equal(K.docMeta("lon", "111_c").nguon, "M1");
    assert.deepEqual(fs.readdirSync(path.join(process.env.KHO_TIN_NOI, "gui-ve")), [], "nhập xong thì xoá gói khỏi iCloud");
    const r2 = await C.nhan(); assert.equal(r2.goi, 0);
    assert.ok(!fs.existsSync(path.join(process.env.KHO_TIN_DIR, "ra")), "M3 không gói ngược");
    // gói hỏng (iCloud chưa tải xong)
    process.env.KHO_TIN_MAY = "M1"; process.env.KHO_TIN_DIR = kho1; themTin("111_c", 2); await B.capNhat({ pages: ["lon"] }); const g2 = await C.goi();
    fs.writeFileSync(path.join(process.env.KHO_TIN_NOI, "gui-ve", g2.ten + ".jsonl.gz"), zlib.gzipSync("dở"));
    process.env.KHO_TIN_MAY = "M3"; process.env.KHO_TIN_DIR = path.join(TAM, "kho-m3");
    const r3 = await C.nhan(); assert.equal(r3.goi, 0); assert.equal(r3.cho, 1); assert.equal(K.docTin("lon", "111_c").length, 50);
  } finally { process.env.KHO_TIN_DIR = kho1; fs.rmSync(path.join(TAM, "kho-m3"), { recursive: true, force: true }); }
});

test("cổng cho Trợ lý: cùng dạng với server/pancake.mjs, làm mới khi cũ, Pancake lỗi thì trả bản kho", async () => {
  taoHoi("111_t", 70); P.goi = [];
  const a = await T.layTinNhan("111_t", 40);
  assert.equal(a.list.length, 40); assert.deepEqual(Object.keys(a.list[0]).sort(), ["anh", "clip", "id", "like", "nguoi", "sticker", "t", "text", "utc", "vai"]);
  assert.equal(a.list.at(-1).id, "111_t-m69"); assert.equal(a.meta.name, "Học viên A"); assert.equal(a.meta.ghiChu[0].nguoi, "CSKH");
  assert.equal(a.list.find((x) => x.id === "111_t-m68").vai, "hv"); assert.equal(a.list.find((x) => x.id === "111_t-m66").nguoi, "Cô Lan");
  const soGoi = P.goi.length; await T.layTinNhan("111_t", 40); assert.equal(P.goi.length, soGoi, "vừa đọc (<60 giây) ⇒ không gọi lại");
  themTin("111_t", 1); const b = await T.layTinNhan("111_t", 40, { tuoiMs: 0 }); assert.equal(b.latestId, "111_t-m70");
  P.loi = true; const c = await T.layTinNhan("111_t", 40, { tuoiMs: 0 }); assert.equal(c.cu, true); assert.equal(c.list.length, 40);
  const l = await T.liecTinMoi("111_t"); assert.equal(l.newestId, "111_t-m70"); assert.equal(l.tinMoi.length, 30);
  await assert.rejects(T.layTinNhan("111_chua_co", 10, { tuoiMs: 0 }));
});

test("phạm vi từ hồ sơ: đang học = 1, bảo lưu / mới hết hạn = 2, cũ = 3", () => {
  const hom = 20800;
  const pv = V.tuHoSo({ A: { sd: 20700, ed: 20900 }, B: { sd: 20700, ed: 20900, bl: [[20790, 20810]] }, C: { sd: 20000, ed: 20700 }, D: { sd: 19000, ed: 19100 }, E: { sd: 20700, ed: 20900 } },
    { A: { conv: "111_a", page: "LON" }, B: { conv: "111_b", page: "LON" }, C: { conv: "111_c", page: "LON" }, D: { conv: "111_d", page: "LON" }, E: { conv: "111_d", page: "LON" } }, hom);
  assert.deepEqual(pv.lon, { "111_a": 1, "111_b": 2, "111_c": 2, "111_d": 1 });
});
