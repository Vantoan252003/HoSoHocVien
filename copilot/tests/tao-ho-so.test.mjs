// Kiểm TẠO HỒ SƠ một bấm (13/12/2026, thầy chốt). Chạy: npm test
// Mã thật server/tao-ho-so.mjs + ghi-chu-pancake.mjs trong hộp cát: app Hồ sơ GIẢ (__APP_FETCH), Pancake GIẢ (__PANCAKE_FETCH). Không đụng dữ liệu thật.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const PAGE = "999";
const H = hopCat(["server/tao-ho-so.mjs", "server/ghi-chu-don.mjs", "server/ghi-chu-pancake.mjs"], {
  "lib/ai.mjs": `export const env = { PANCAKE_PAGE_LON_ID: "${PAGE}", PANCAKE_PAGE_LON_TOKEN: "tk-gia", HO_SO_APP_URL: "http://app-gia" };\n`,
});
fs.mkdirSync(H.goc + "/data-private/tro-ly", { recursive: true });
fs.writeFileSync(H.goc + "/data-private/tro-ly/khoa-ho-so-app.txt", "k".repeat(64));
const M = await H.nap("server/tao-ho-so.mjs");
after(() => { delete globalThis.__APP_FETCH; delete globalThis.__PANCAKE_FETCH; H.don(); });

const AI = { id: "NS16", ten: "Sales 1", vai: "sales" };
let goiApp, canhBao, loiApp, hsCu, xungCu, ghiPK;
const tl = (status, b) => ({ ok: status < 300, status, json: async () => b });
beforeEach(() => {
  goiApp = []; canhBao = []; loiApp = {}; hsCu = []; xungCu = null; ghiPK = [];
  for (const f of ["nhat-ky.jsonl", "don-sales.jsonl", "nen-tang.json"]) H.xoa("tao-ho-so/" + f);
  globalThis.__APP_FETCH = async (url, init) => {
    const path = url.replace("http://app-gia", ""), body = JSON.parse(init.body || "{}");
    goiApp.push({ path, body, auth: init.headers.authorization || null, khoa: init.headers["x-tro-ly-khoa"] || null });
    if (path === "/api/auth/tro-ly") return tl(200, { token: "phien-app", user: { id: body.staffId } });
    if (path === "/api/pancake/find") return tl(200, { rows: hsCu });
    if (path === "/api/enrollments/check") return tl(200, { errors: loiApp, warnings: canhBao.map((text) => ({ text })), code: "A09999", salutation: xungCu,
      preview: { endText: "02/05/2027", pancakeNote: body.sd ? "A09999 (14/12/2026 - 02/05/2027)" : "A09999 (chưa kích hoạt)" } });
    if (path === "/api/enrollments") return tl(200, { id: 1, code: "A09999", studentId: 77, pancakeNote: body.sd ? "A09999 (14/12/2026 - 02/05/2027)" : "A09999 (chưa kích hoạt)" });
    return tl(404, {});
  };
  globalThis.__PANCAKE_FETCH = async (url, init = {}) => {
    if (/\/messages\?/.test(url)) return { ok: true, status: 200, json: async () => ({ success: true, customers: [{ id: "pc-1" }], notes: [] }) };
    if (init.method === "POST") ghiPK.push(JSON.parse(init.body));
    if (init.method === "POST") return { ok: true, status: 200, json: async () => ({ success: true, note_id: "n-moi" }) };
    return { ok: false, status: 404, json: async () => null };
  };
});
const VAO = (them = {}) => ({ conv: PAGE + "_1", hs: { loai: "moi", gmail: "Hv.Gia@Gmail.com", goi: "20W", sd: "2026-12-14", fb: "Học Viên Giả", sdt: "0900000000" },
  don: { thanhTien: 3100000, nganHang: "ACB KIM LAN MUSIC", ptgd: "Chuyển khoản" }, ...them });

test("Thiếu ô bắt buộc (Gmail, gói, thành tiền, ngân hàng) ⇒ không gọi app, không tạo", async () => {
  const r = await M.tao({ conv: PAGE + "_1", hs: { gmail: "sai", goi: "" }, don: {} }, AI);
  assert.match(r.loi, /Gmail.*gói.*thành tiền.*ngân hàng/);
  assert.equal(goiApp.length, 0);
});

test("Đủ ô ⇒ app tạo hồ sơ đúng người, ghi chú Pancake, đơn Sales + tài khoản nền tảng (mô phỏng)", async () => {
  const r = await M.tao(VAO(), AI);
  assert.equal(r.ma, "A09999"); assert.equal(r.ghiChu.ok, true); assert.equal(r.donSales.moPhong, true); assert.equal(r.nenTang.moPhong, true);
  const xin = goiApp.find((g) => g.path === "/api/auth/tro-ly");
  assert.equal(xin.body.staffId, "NS16"); assert.equal(xin.khoa.length, 64);
  const tao = goiApp.find((g) => g.path === "/api/enrollments");
  assert.equal(tao.auth, "Bearer phien-app");
  assert.deepEqual([tao.body.regType, tao.body.gmail, tao.body.goi, tao.body.sd], ["first", "hv.gia@gmail.com", "20W", "2026-12-14"]);
  const don = H.goc + "/data-private/tao-ho-so/don-sales.jsonl";
  const d = JSON.parse(fs.readFileSync(don, "utf8").trim());
  assert.deepEqual([d.nguoiChot, d.phanLoai, d.thoiLuong, d.thanhTien, d.maKhoa, d.tinhTrang], ["Sales 1", "mới", "20W", 3100000, "A09999", "Không GH"]);
  const nt = H.doc("tao-ho-so/nen-tang.json");
  assert.equal(nt.tk["hv.gia@gmail.com"].studentId, 77); // tài khoản = đúng Gmail + mã học viên của hồ sơ
});

test("Bấm 2 lần cùng hội thoại + Gmail trong ngày ⇒ không tạo hồ sơ thứ hai", async () => {
  await M.tao(VAO(), AI);
  hsCu = [{ code: "A09999" }]; // hồ sơ vừa tạo còn trong app
  const n = goiApp.filter((g) => g.path === "/api/enrollments").length;
  const r2 = await M.tao(VAO(), AI);
  assert.equal(r2.daCo, true); assert.equal(r2.ma, "A09999");
  assert.equal(goiApp.filter((g) => g.path === "/api/enrollments").length, n);
});

test("14/12: tạo mới rồi GIA HẠN ngay trong 10 phút, cùng hội thoại + Gmail ⇒ vẫn tạo hồ sơ gia hạn; bấm lại gia hạn lần nữa thì chặn", async () => {
  await M.tao(VAO(), AI);
  hsCu = [{ code: "A09999" }];
  const GH = VAO({ hs: { loai: "gh", previousId: 1, gmail: "hv.gia@gmail.com", goi: "20W", fb: "Học Viên Giả" } });
  const r = await M.tao(GH, AI);
  assert.equal(r.daCo, undefined);
  assert.deepEqual(goiApp.filter((g) => g.path === "/api/enrollments").map((g) => g.body.regType), ["first", "renewal"]);
  assert.equal((await M.tao(GH, AI)).daCo, true);
});

test("14/12: hồ sơ vừa tạo đã bị xoá trên web ⇒ tạo lại ngay được; app không trả lời ⇒ vẫn chặn", async () => {
  await M.tao(VAO(), AI);
  const r = await M.tao(VAO(), AI); // hsCu rỗng = app không còn mã này
  assert.equal(r.daCo, undefined); assert.equal(goiApp.filter((g) => g.path === "/api/enrollments").length, 2);
  const that = globalThis.__APP_FETCH;
  globalThis.__APP_FETCH = async (url, init) => (url.endsWith("/api/pancake/find") ? tl(500, {}) : that(url, init));
  assert.equal((await M.tao(VAO(), AI)).daCo, true);
});

test("App cảnh báo (Gmail đã có hồ sơ) ⇒ hỏi lại; đồng ý mới tạo", async () => {
  canhBao = ["Gmail này đã có hồ sơ A01111 (20W). Có phải học viên gia hạn?"];
  const r = await M.tao(VAO(), AI);
  assert.equal(r.canDongY, true); assert.equal(goiApp.some((g) => g.path === "/api/enrollments"), false);
  const r2 = await M.tao(VAO({ dongYCanhBao: true }), AI);
  assert.equal(r2.ma, "A09999");
});

test("App báo lỗi (khoá chồng ngày) ⇒ trả lỗi, không tạo, không ghi đơn", async () => {
  loiApp = { sd: "Trùng thời gian với khoá A01111 đang học." };
  const r = await M.tao(VAO(), AI);
  assert.match(r.loi, /Trùng thời gian/);
  assert.equal(goiApp.some((g) => g.path === "/api/enrollments"), false);
  assert.equal(fs.existsSync(H.goc + "/data-private/tao-ho-so/don-sales.jsonl"), false);
});

test("Gia hạn ⇒ gửi hồ sơ cũ, không gửi ngày bắt đầu (chưa kích hoạt)", async () => {
  const r = await M.tao(VAO({ hs: { loai: "gh", previousId: 5, gmail: "hv.gia@gmail.com", goi: "20W", sd: "2026-12-14", fb: "Học Viên Giả" } }), AI);
  const tao = goiApp.find((g) => g.path === "/api/enrollments");
  assert.deepEqual([tao.body.regType, tao.body.previousId, tao.body.sd], ["renewal", 5, null]);
  assert.equal(r.nenTang.chuaKichHoat, true);
});

test("13/12 tối thầy: ghi chú máy ghi CHỈ còn đúng mã khoá (mới, gia hạn, kể cả app cũ trả dòng dài)", async () => {
  const r = await M.tao(VAO(), AI);
  assert.deepEqual(ghiPK, [{ message: "A09999" }]); assert.equal(r.dongGhiChu, "A09999");
  H.xoa("tao-ho-so/nhat-ky.jsonl"); ghiPK = [];
  await M.tao(VAO({ conv: PAGE + "_3", hs: { loai: "gh", previousId: 5, gmail: "hv.gia@gmail.com", goi: "20W", fb: "Học Viên Giả", xung: "Bom" } }), AI);
  assert.deepEqual(ghiPK, [{ message: "A09999" }]);
});

test("Xưng hô Sales chọn / gõ được gửi vào Hồ sơ nguyên chữ; để trống ⇒ null (không đụng chữ đang có)", async () => {
  for (const [xung, mong] of [["Bom", "Bom"], [" sư  cô ", "sư cô"], ["sr", "sr"], ["con", "con"], ["", null], [undefined, null]]) {
    goiApp = []; H.xoa("tao-ho-so/nhat-ky.jsonl");
    await M.tao(VAO({ hs: { ...VAO().hs, xung } }), AI);
    const b = goiApp.find((g) => g.path === "/api/enrollments").body;
    assert.equal(b.salutation, mong);
    assert.ok(!JSON.stringify(b).match(/tep|trẻ em/i)); // "con" không kéo theo tệp
  }
});

test("Kiểm: trả khoá cũ theo thứ tự Hồ sơ kèm ngày hết hạn, và xưng hô đã lưu", async () => {
  hsCu = [{ id: 9, code: "A02222", goi: "20W", end: "2027-03-01" }, { id: 5, code: "A01111", goi: "20W", end: "2026-10-01" }]; xungCu = "Bom";
  const r = await M.kiem(VAO(), AI);
  assert.deepEqual(r.cu.map((x) => [x.ma, x.het]), [["A02222", "2027-03-01"], ["A01111", "2026-10-01"]]);
  assert.equal(r.xungHo, "Bom");
  xungCu = null; assert.equal((await M.kiem(VAO(), AI)).xungHo, "");
});

test("Xuất CSV đủ cột như sheet Sales, có dấu tiếng Việt", async () => {
  await M.tao(VAO(), AI);
  const x = M.xuatCsv();
  assert.equal(x.soDon, 1);
  assert.ok(x.csv.startsWith("﻿Ngày,Người chốt,Tình trạng,Tên,Phân loại"));
  assert.match(x.csv, /A09999/);
});

test("13/12 thầy: bỏ ô Trả bằng ⇒ Nhận tiền TIỀN MẶT … là tiền mặt; KHÁC lấy chữ điền tay", async () => {
  const r = await M.tao(VAO({ don: { thanhTien: 3100000, nganHang: "TIỀN MẶT (CS1: Bùi Hữu Nghĩa)" } }), AI);
  assert.equal(r.ma, "A09999");
  const d1 = JSON.parse(fs.readFileSync(H.goc + "/data-private/tao-ho-so/don-sales.jsonl", "utf8").trim().split("\n").pop());
  assert.equal(d1.ptgd, "Tiền mặt"); assert.equal(d1.nganHang, "TIỀN MẶT (CS1: Bùi Hữu Nghĩa)");
  H.xoa("tao-ho-so/nhat-ky.jsonl");
  await M.tao(VAO({ conv: PAGE + "_2", don: { thanhTien: 3100000, nganHang: "KHÁC", nganHangKhac: "MB NGUYEN VAN A" } }), AI);
  const d2 = JSON.parse(fs.readFileSync(H.goc + "/data-private/tao-ho-so/don-sales.jsonl", "utf8").trim().split("\n").pop());
  assert.equal(d2.ptgd, "Chuyển khoản"); assert.equal(d2.nganHang, "MB NGUYEN VAN A");
});

test("13/12 17:20: chặn trùng chỉ trong 10 phút; lần tạo cũ hơn (hồ sơ có thể đã xoá) ⇒ tạo lại thật", async () => {
  const cu = { luc: new Date(Date.now() - 60 * 60e3).toISOString(), ai: "NS16", khoaTrung: `${PAGE}_1|hv.gia@gmail.com|${new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)}|first|`, ma: "A09999", ketQua: { ma: "A09999" } };
  fs.mkdirSync(H.goc + "/data-private/tao-ho-so", { recursive: true });
  fs.writeFileSync(H.goc + "/data-private/tao-ho-so/nhat-ky.jsonl", JSON.stringify(cu) + "\n");
  const r = await M.tao(VAO(), AI);
  assert.equal(r.daCo, undefined); assert.ok(goiApp.some((g) => g.path === "/api/enrollments"));
  hsCu = [{ code: "A09999" }];
  const r2 = await M.tao(VAO(), AI);
  assert.equal(r2.daCo, true);
});

test("14/12 thầy: giá, sách, combo đọc từ web Hồ sơ, không viết cứng; app tắt thì báo không có bảng giá, không dùng số cũ", async () => {
  const goiLuat = Object.keys(JSON.parse(fs.readFileSync(new URL("../data/luat-goi.json", import.meta.url), "utf8")).goi);
  let sp = null; const cu = globalThis.__APP_FETCH;
  globalThis.__APP_FETCH = async (url, init) => (url.endsWith("/api/san-pham/dang-ban") ? (assert.equal(init.method, "GET"), sp ? tl(200, sp) : tl(404, {})) : cu(url, init));
  let dm = await M.layDanhMuc(AI);
  assert.deepEqual(dm.gia.goi, Object.fromEntries(goiLuat.map((g) => [g, null])), "chưa hỏi được giá ⇒ không có giá, không tự bịa");
  assert.deepEqual([dm.sach, dm.gia.sach, dm.combo, dm.coBangGia], [[], {}, [], false]);
  sp = { goi: [{ ma: "20W", gia: 2540000 }, { ma: "99W", gia: 1 }], sach: [{ ten: "Sách A", gia: 90000 }, { ten: "Sách B", gia: null }], combo: [{ ten: "Combo giả", goi: "20W", hocPhi: 2500000, tienSach: 50000, sach: ["Sách A"] }, { ten: "Lạ", goi: "99W" }] };
  dm = await M.layDanhMuc(AI);
  assert.deepEqual(dm.gia, { goi: { "20W": 2540000 }, sach: { "Sách A": 90000, "Sách B": null } }, "gói ngừng bán hoặc không có trong luật thì không hiện");
  assert.deepEqual([dm.sach, dm.combo.map((c) => c.ten)], [["Sách A", "Sách B"], ["Combo giả"]]);
  globalThis.__APP_FETCH = async () => { throw new Error("tắt"); };
  dm = await M.layDanhMuc(AI);
  assert.deepEqual([dm.coBangGia, Object.values(dm.gia.goi), dm.sach, dm.combo], [false, goiLuat.map(() => null), [], []]);
  assert.doesNotMatch(fs.readFileSync(new URL("../server/tao-ho-so.mjs", import.meta.url), "utf8"), /[12][._,]?[478]00[._,]?000/, "không còn giá trong mã");
});

test("15/12 thầy: chọn món mang cờ Đồng hành ⇒ nhật ký tạo ghi dấu cho bước gắn tag; món thường không; không đọc được bảng ⇒ chưa rõ", async () => {
  const nk = () => fs.readFileSync(H.goc + "/data-private/tao-ho-so/nhat-ky.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l)).pop();
  const bang = { goi: [], sach: [], combo: [], mon: [{ id: 5, ten: "Món A", gia: null, goi: "20W", tagDH: true }, { id: 6, ten: "Món B", gia: null, goi: "20W", tagDH: false }], goiMoi: ["20W"] };
  const goc = globalThis.__APP_FETCH;
  globalThis.__APP_FETCH = async (url, init) => (url.endsWith("/api/san-pham/dang-ban") ? tl(200, bang) : goc(url, init));
  await M.tao(VAO({ hs: { ...VAO().hs, mon: 5, dongHanh: false } }), AI);
  assert.equal(goiApp.find((g) => g.path === "/api/enrollments").body.mon, 5, "gửi món cho web Hồ sơ");
  assert.deepEqual([nk().dongHanh, nk().mon], [true, 5], "cờ lấy từ bảng, không theo khung");
  H.xoa("tao-ho-so/nhat-ky.jsonl");
  await M.tao(VAO({ hs: { ...VAO().hs, mon: 6, dongHanh: true } }), AI);
  assert.equal(nk().dongHanh, undefined, "khung tự xưng Đồng hành không được tính");
  H.xoa("tao-ho-so/nhat-ky.jsonl");
  await M.tao(VAO({ hs: { ...VAO().hs, mon: 7 } }), AI);
  assert.equal(nk().dongHanh, undefined, "món không có trong bảng ⇒ không phải Đồng hành");
  H.xoa("tao-ho-so/nhat-ky.jsonl");
  globalThis.__APP_FETCH = goc;
  await M.tao(VAO({ hs: { ...VAO().hs, mon: 5 } }), AI);
  assert.equal(nk().dongHanh, null, "không đọc được bảng ⇒ chưa rõ, bước gắn tag báo Sales");
  H.xoa("tao-ho-so/nhat-ky.jsonl");
  await M.tao(VAO(), AI);
  assert.equal(nk().dongHanh, undefined); assert.equal(goiApp.filter((g) => g.path === "/api/enrollments").pop().body.mon, null);
});

test("15/12: không có món mà gói thuộc dòng mới (khung chưa đọc được bảng giá) ⇒ xét các món bán gói đó", async () => {
  const nk = () => fs.readFileSync(H.goc + "/data-private/tao-ho-so/nhat-ky.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l)).pop();
  const goc = globalThis.__APP_FETCH;
  const voiBang = (mon) => { globalThis.__APP_FETCH = async (url, init) => (url.endsWith("/api/san-pham/dang-ban") ? tl(200, { mon }) : goc(url, init)); };
  voiBang([{ id: 1, goi: "DH", tagDH: true }]);
  await M.tao(VAO({ hs: { ...VAO().hs, goi: "DH" } }), AI); assert.equal(nk().dongHanh, true); H.xoa("tao-ho-so/nhat-ky.jsonl");
  voiBang([{ id: 1, goi: "DH", tagDH: true }, { id: 2, goi: "DH", tagDH: false }]);
  await M.tao(VAO({ hs: { ...VAO().hs, goi: "DH" } }), AI); assert.equal(nk().dongHanh, null, "lẫn ⇒ chưa rõ"); H.xoa("tao-ho-so/nhat-ky.jsonl");
  voiBang([{ id: 3, goi: "TH", tagDH: false }]);
  await M.tao(VAO({ hs: { ...VAO().hs, goi: "TH" } }), AI); assert.equal(nk().dongHanh, undefined); H.xoa("tao-ho-so/nhat-ky.jsonl");
  globalThis.__APP_FETCH = goc;
});

test("15/12: danh mục cho khung có món (goi lạ ⇒ chưa chọn được) và mã gói được ghi", () => {
  const d = M.danhMuc({ goi: [{ ma: "12W", gia: 1 }], sach: [], combo: [], mon: [{ id: 1, ten: "A", gia: 9, goi: "20W", tagDH: true }, { id: 2, ten: "B", goi: "XX" }], goiMoi: ["20W", "12W"] });
  assert.deepEqual(d.mon, [{ id: 1, ten: "A", gia: 9, goi: "20W", tagDH: true }, { id: 2, ten: "B", gia: null, goi: null, tagDH: false }]);
  assert.deepEqual(d.goiMoi, ["20W", "12W"]); assert.deepEqual(Object.keys(d.gia.goi), ["12W"], "gói nghỉ hưu không còn trong giá");
  assert.deepEqual([M.danhMuc(null).mon, M.danhMuc(null).goiMoi], [[], null]);
});

test("19/12 câu 28: địa chỉ, khu vực, ghi chú đơn nhiều dòng có loại đi kèm hồ sơ (cả lúc kiểm), đơn mới lẫn gia hạn; trống thì không gửi; khung cũ gửi chuỗi", async () => {
  const dong = [{ loai: "van-don", noiDung: "giao sau 17h" }, { loai: "thanh-toan", noiDung: "Cọc 500k, trả nốt 15/01" }, { loai: "?", noiDung: "gia hạn cho bé nhỏ" }, { noiDung: " " }];
  await M.tao(VAO({ don: { thanhTien: 3100000, nganHang: "ACB KIM LAN MUSIC", diaChi: " 12  Lê Giả, Bến Thử ", khuVuc: "Miền Nam", ghiChuDong: dong } }), AI);
  const MONG = [{ loai: "van-don", noiDung: "giao sau 17h" }, { loai: "thanh-toan", noiDung: "Cọc 500k, trả nốt 15/01" }, { loai: "don-hoc", noiDung: "gia hạn cho bé nhỏ" }];
  for (const path of ["/api/enrollments/check", "/api/enrollments"]) {
    const b = goiApp.find((g) => g.path === path).body;
    assert.deepEqual([b.diaChi, b.khuVuc, b.ghiChu], ["12 Lê Giả, Bến Thử", "Miền Nam", MONG], path);
  }
  const d = JSON.parse(fs.readFileSync(H.goc + "/data-private/tao-ho-so/don-sales.jsonl", "utf8").trim());
  assert.equal(d.ghiChu, "giao sau 17h; Cọc 500k, trả nốt 15/01; gia hạn cho bé nhỏ", "cột Ghi Chú như sheet Sales");
  assert.deepEqual(d.ghiChuDong, MONG);
  // trống ⇒ không có trường (web bản cũ và mới đều nhận)
  goiApp = []; H.xoa("tao-ho-so/don-sales.jsonl"); H.xoa("tao-ho-so/nhat-ky.jsonl");
  await M.tao(VAO({ conv: PAGE + "_2" }), AI);
  const b = goiApp.find((g) => g.path === "/api/enrollments").body;
  assert.deepEqual(["diaChi", "khuVuc", "ghiChu"].filter((k) => k in b), []);
  // khung bản cũ gửi một chuỗi ⇒ một dòng, máy gán loại
  goiApp = [];
  await M.tao(VAO({ conv: PAGE + "_3", don: { thanhTien: 3100000, nganHang: "ACB KIM LAN MUSIC", ghiChu: "người nhận là Dung" } }), AI);
  assert.deepEqual(goiApp.find((g) => g.path === "/api/enrollments").body.ghiChu, [{ loai: "van-don", noiDung: "người nhận là Dung" }]);
});

test("19/12 trả nốt: Trả một phần ⇒ khoá mang đã trả / còn lại / hạn trả nốt sang web (hạn trống = ngày chốt + số ngày cài đặt); Đủ / Cọc không gửi", async () => {
  await M.tao(VAO({ don: { thanhTien: 2800000, nganHang: "ACB KIM LAN MUSIC", thanhToan: "mot-phan", daTra: 1400000, conLai: 1400000, hanTraNot: "2027-01-18" } }), AI);
  for (const path of ["/api/enrollments/check", "/api/enrollments"]) {
    const b = goiApp.find((g) => g.path === path).body;
    assert.deepEqual([b.daTra, b.conLai, b.hanTraNot], [1400000, 1400000, "2027-01-18"], path);
  }
  goiApp = []; H.xoa("tao-ho-so/don-sales.jsonl"); H.xoa("tao-ho-so/nhat-ky.jsonl");
  await M.tao(VAO({ conv: PAGE + "_2", don: { thanhTien: 2800000, nganHang: "ACB KIM LAN MUSIC", thanhToan: "mot-phan", daTra: 800000, conLai: 2000000, hanTraNot: "", luc: "2026-12-10T05:00:00.000Z" } }), AI);
  assert.equal(goiApp.find((g) => g.path === "/api/enrollments").body.hanTraNot, "2027-01-09", "10/12 + 30 ngày");
  goiApp = [];
  await M.tao(VAO({ conv: PAGE + "_3", don: { thanhTien: 2800000, nganHang: "ACB KIM LAN MUSIC", thanhToan: "du", daTra: 0, conLai: 0 } }), AI);
  assert.deepEqual(["daTra", "conLai", "hanTraNot"].filter((k) => k in goiApp.find((g) => g.path === "/api/enrollments").body), []);
});

test("Uỷ ban lượt 36 VƯỚNG 2: dòng ghi chú Thanh toán máy viết đi theo hạn đang có hiệu lực gửi sang web", async () => {
  await M.tao(VAO({ don: { thanhTien: 2800000, nganHang: "ACB KIM LAN MUSIC", thanhToan: "mot-phan", daTra: 1400000, conLai: 1400000, hanTraNot: "2027-01-25",
    ghiChuDong: [{ loai: "thanh-toan", noiDung: "Trả trước 1.400.000đ, còn 1.400.000đ, hạn 18/01" }, { loai: "van-don", noiDung: "giao sau 17h" }] } }), AI);
  const b = goiApp.find((g) => g.path === "/api/enrollments").body;
  assert.deepEqual(b.ghiChu.map((g) => g.noiDung), ["Trả trước 1.400.000đ, còn 1.400.000đ, hạn 25/01", "giao sau 17h"]);
  assert.equal(b.hanTraNot, "2027-01-25");
});
