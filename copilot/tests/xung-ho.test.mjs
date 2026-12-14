// 13/12/2026 thầy "Nối luôn": tin CSKH lấy xưng hô từ hồ sơ trước, ô trống mới đoán. Dữ liệu GIẢ, app Hồ sơ giả, không gọi Pancake hay AI.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { hopCat, homNay, luc } from "./ho-tro/hop-cat.mjs";

const P_XH = "ho-so-hoc-vien/xung-ho.json", T = homNay();

test("Chép từ app Hồ sơ: chỉ GET, gửi khoá chung, không mượn phiên nhân viên · app tắt / lỗi ⇒ giữ bản cũ", async () => {
  const H = hopCat(["server/dong-bo-xung-ho.mjs"], { "lib/ai.mjs": "export const env = {};\n" }), M = await H.nap("server/dong-bo-xung-ho.mjs");
  after(() => { H.don(); delete globalThis.__APP_FETCH; });
  const goi = []; let tra = async () => ({ ok: true, json: async () => ({ ok: true, ds: { A1: "Bom", A2: " ", A3: 5 } }) });
  globalThis.__APP_FETCH = async (u, o) => { goi.push([u, o]); return tra(); };
  assert.match((await M.chepXungHo()).loi, /khoá/); assert.equal(goi.length, 0); // chưa có khoá ⇒ không gọi
  (await import("node:fs")).mkdirSync(H.goc + "/data-private/tro-ly", { recursive: true }); (await import("node:fs")).writeFileSync(H.goc + "/data-private/tro-ly/khoa-ho-so-app.txt", "khoa-gia\n");
  assert.deepEqual(await M.chepXungHo(), { n: 1, doi: true });
  assert.deepEqual(H.doc(P_XH).ds, { A1: "Bom" });
  assert.match(goi[0][0], /^http:\/\/127\.0\.0\.1:8000\/api\/tro-ly\/xung-ho$/);
  assert.equal(goi[0][1].method, undefined); assert.equal(goi[0][1].headers["x-tro-ly-khoa"], "khoa-gia"); assert.equal(goi[0][1].headers.authorization, undefined);
  assert.equal((await M.chepXungHo()).doi, false); // không đổi ⇒ không ghi lại
  for (const t of [async () => { throw new Error("tắt"); }, async () => ({ ok: false, status: 500 }), async () => ({ ok: true, json: async () => ({ detail: "x" }) })]) { tra = t; assert.ok((await M.chepXungHo()).loi); assert.deepEqual(H.doc(P_XH).ds, { A1: "Bom" }); }
});

test("Đọc theo mã khoá, giữ đúng chữ người gõ · hai người khác chữ chung hội thoại ⇒ để máy đoán", async () => {
  const H = hopCat([]), M = await H.nap("lib/xung-ho.mjs"); after(() => H.don());
  assert.equal(M.xungHoSo("A1"), null);
  H.ghi(P_XH, { ds: { A1: "Bom", A2: "Bom", A3: "sr" } });
  assert.equal(M.xungHoSo("A1"), "Bom"); assert.equal(M.xungHoSo(["A1", "A2", "A9"]), "Bom"); assert.equal(M.xungHoSo(["A1", "A3"]), null); assert.equal(M.xungHoSo(undefined), null);
  assert.equal(M.hoaDau("sr"), "Sr"); assert.equal(M.hoaDau("cô"), "Cô");
});

test("Chọn dãy câu nhắc: đúng chữ thì giữ, không có dãy thì dùng dãy em · 'con' không tự thành dãy trẻ em", async () => {
  const H = hopCat([]), { dayTheoXung: d } = await H.nap("lib/xung-ho.mjs"); after(() => H.don());
  assert.equal(d("te", null, false), "te");
  assert.equal(d("nt", "chị", false), "ng"); assert.equal(d("ng", "anh", true), "nag"); assert.equal(d("ng", "chị", false), "ng");
  assert.equal(d("ng", "Bom", false), "nt"); assert.equal(d("ng", "cha", true), "nat"); assert.equal(d("nat", "em", false), "nat");
  assert.equal(d("ng", "con", false), "nt"); assert.equal(d("te", "con", false), "te");
});

const dungNTB = async () => {
  const H = hopCat(["server/nhac-tra-bai.mjs", "lib/dau-hieu-nhac.mjs"], { "server/pancake.mjs": "export const layTinNhan = async () => [];\n" });
  const hoi = (xh) => ({ ten: "Người giả", doc: luc(5), hv: luc(9), ev: [{ ms: luc(5), ai: "gv", k: "tin" }, { ms: luc(9), ai: "hv", k: "clip" }], xh });
  const ma = ["A90001", "A90002", "A90003"];
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the: Object.fromEntries(ma.map((m) => [m, { sd: T - 30, ed: T + 100, rd: T - 30, bl: [] }])) });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", Object.fromEntries(ma.map((m) => [m, { conv: "c" + m, page: "LON", gender: "female" }])));
  H.ghi("nhac-tra-bai/bo-dem.json", { lanCuoi: Math.floor(Date.now() / 1000), hoi: Object.fromEntries(ma.map((m) => ["c" + m, hoi("chi")])), tagHV: { ds: ma.map((m) => "c" + m) } });
  H.ghi("nhac-tra-bai/trang-thai.json", { day: { cA90003: "ng" } });
  return { H, M: await H.nap("server/nhac-tra-bai.mjs") };
};

test("Nhắc trả bài: hồ sơ có chữ thì theo hồ sơ (hơn cả dãy đã chọn tay) · trống thì như cũ · đổi chữ ⇒ Trợ lý biết phải tải lại", async () => {
  const { H, M } = await dungNTB(); after(() => H.don());
  const cua = (m) => M.danhSach().ds.find((x) => x.conv === "c" + m);
  assert.deepEqual([cua("A90001").cau.s, cua("A90001").xungHS, cua("A90001").xung], ["ng", null, "chị"]);
  const v = M.phienNTB().v;
  H.ghi(P_XH, { ds: { A90001: "Bom", A90003: "em" } });
  assert.notEqual(M.phienNTB().v, v);
  assert.deepEqual([cua("A90001").cau.s, cua("A90001").xungHS, cua("A90001").xung], ["nt", "Bom", "Bom"]);
  assert.equal(cua("A90002").cau.s, "ng"); assert.equal(cua("A90003").cau.s, "nt");
});

test("Câu riêng: hồ sơ đổi chữ ⇒ nháp soạn theo chữ cũ không dùng nữa · nháp trước 13/12 chỉ dùng khi chữ không khác chữ máy đoán", async () => {
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("../server/cau-rieng.mjs", import.meta.url), "utf8");
  const ham = s.match(/const XH = \{[^]*?const conDung = [^\n]*\n/)[0];
  const conDung = new Function("GIU_NGAY", "tinMoiNhat", ham + "return conDung;")(3, () => 0);
  const n = (xung) => ({ cau: "x", ngay: T, luc: 5, ...(xung ? { xung } : {}) });
  assert.equal(conDung(n("chị"), { conv: "c", xh: "chi", xung: "chị" }, T), true);
  assert.equal(conDung(n("chị"), { conv: "c", xh: "chi", xung: "Bom" }, T), false);
  assert.equal(conDung(n("Bom"), { conv: "c", xh: "chi", xung: "Bom" }, T), true);
  assert.equal(conDung(n(), { conv: "c", xh: "chi", xung: "chị" }, T), true);
  assert.equal(conDung(n(), { conv: "c", xh: "chi", xung: "cô" }, T), false);
  assert.equal(conDung(n(), { conv: "c", xh: null, xung: "" }, T), true);
});

const dungViec = async (xung) => {
  const H = hopCat(["server/viec-cskh.mjs"]), LUC = T * 864e5 + 5 * 3600e3;
  const hs = (o) => ({ goi: "20W", khoa: "NLCB", loai: "Đăng ký lần đầu", rd: T - 200, sd: T - 150, ed: null, bl: [], them: [], gm: "", fb: "Tên FB", tpk: "", n1: null, n2: null, ...o });
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T - 1, gop: [], conv: {}, the: {
    B1: hs({ ed: T }), B2: hs({ ed: T + 7 }), B3: hs({ bl: [[T - 20, T - 1]] }), B4: hs({ ed: T }),
    B5: hs({ ed: T + 7, gm: "b5@example.com" }), B6: hs({ loai: "Gia hạn", rd: T - 5, sd: null, gm: "b5@example.com" }) } });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", Object.fromEntries(["B1", "B2", "B3", "B4", "B5"].map((m) => [m, { conv: "c" + m, page: "LON" }])));
  H.ghi("nhac-tra-bai/bo-dem.json", { hoi: Object.fromEntries(["B1", "B2", "B3", "B4", "B5"].map((m) => ["c" + m, { xh: "chi", hv: LUC - 30 * 864e5, ev: [] }])) });
  H.ghi("nhac-het-han/hoi-han.json", { ds: { [`B5|l1@${T + 7}`]: { ngay: T - 1, luc: LUC - 3600e3, doan: "Vết mổ của chị đã đỡ hơn chưa ạ?", xh: "chị" } } });
  if (xung) H.ghi(P_XH, { ds: xung });
  const M = await H.nap("server/viec-cskh.mjs");
  return { H, M, LUC, r: () => M.viecCSKH(LUC).ds, mot: (m) => M.viecCSKH(LUC).ds.find((x) => x.ma === m) };
};

test("Việc hôm nay: 'Bom', 'sr', 'con' trong hồ sơ thay chữ máy đoán ở mọi mẫu · ô trống giữ như cũ", async () => {
  const a = await dungViec({ B1: "Bom", B2: "sr", B3: "con" }); after(() => a.H.don());
  for (const [m, x] of [["B1", "Bom"], ["B2", "sr"], ["B3", "con"]]) {
    assert.equal(a.mot(m).xung, x);
    for (const k of a.mot(m).kieu) for (const b of k.buoc) if (b.sc) assert.equal(b.xung, x, m + " /" + b.sc);
  }
  assert.equal(a.mot("B4").xung, "chị");
  // "con" chọn trong hồ sơ không phải trẻ em ⇒ nhắc lần 1 không dùng /nhac1AK (viết cho trẻ em, có chữ "mẹ")
  const b = await dungViec({ B2: "con" }); after(() => b.H.don());
  assert.deepEqual(b.mot("B2").kieu[0].buoc[0], { sc: "nhac1AT", xung: "con" });
});

test("Hỏi han hết hạn: đoạn viết theo chữ cũ bị bỏ khi hồ sơ đổi, tin dùng đúng chữ mới", async () => {
  const cu = await dungViec(null); after(() => cu.H.don());
  assert.match(JSON.stringify(cu.mot("B5").kieu), /Vết mổ của chị/);
  const doi = await dungViec({ B5: "Bom" }); after(() => doi.H.don());
  const t = JSON.stringify(doi.mot("B5").kieu);
  assert.doesNotMatch(t, /Vết mổ/); assert.match(t, /Bom/); assert.doesNotMatch(t, /(^|[^\p{L}])[Cc]hị(?!\p{L})/u);
  const v = doi.M.hoiHanCua(`B5|l1@${T + 7}`, "cB5", T, "chị"); assert.ok(v?.doan); assert.equal(doi.M.hoiHanCua(`B5|l1@${T + 7}`, "cB5", T, "Bom"), null);
});
