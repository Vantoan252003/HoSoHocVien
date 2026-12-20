// Kiểm ĐỐI CHIẾU SALES (20/12/2026, BÍ THƯ chốt tờ trình). Chạy: npm test
// Hàm thuần tinhDoiChieu + các nguồn đọc file, trong hộp cát. Tên, Gmail, mã khoá đều GIẢ. Không gọi Pancake, không gọi web.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/doi-chieu-sales.mjs"]);
const DC = await H.nap("server/doi-chieu-sales.mjs");
after(() => H.don());

const T = 20807; // 20/12/2026
const S1 = { id: "NS16", ten: "Sales Một" };
const don = (o) => ({ id: "x", ngay: T - 10, nguoi: S1, ten: "Khách Giả", loai: "moi", gmail: "", goi: "20 tuần", kenh: "", nguon: "sheet", cho: "ONLINE quý 42026 · dòng 9", maHoSo: "", choCoc: false, ...o });
const hs = (o) => ({ ma: "A90001", gmail: "", rd: T - 8, loai: "Đăng ký lần đầu", fb: "Học Viên Giả", ...o });
const tinh = (vao) => DC.tinhDoiChieu({ tu: T - 270, hoSo: [], don: [], ...vao }, T);
const luat = (r) => [...r.lech, ...r.canXem].map((x) => x.luat).sort();

test("Gmail viết khác (chấm, chữ hoa, +, googlemail) vẫn khớp", () => {
  const r = tinh({ don: [don({ gmail: "H.v.Gia+sales@googlemail.com" })], hoSo: [hs({ gmail: "hv.gia@gmail.com" })] });
  assert.equal(r.dem.khop, 1);
  assert.deepEqual(luat(r), []);
});

test("hồ sơ đăng ký trước ngày chốt quá 14 ngày là hồ sơ cũ: đã trả, chưa có hồ sơ mới ⇒ bình thường, không hiện", () => {
  const r = tinh({ don: [don({ loai: "quay-lai", gmail: "hv.gia@gmail.com", ngay: T - 20 })], hoSo: [hs({ gmail: "hv.gia@gmail.com", rd: T - 300, loai: "Đăng ký lần đầu" })] });
  assert.equal(r.dem.khop, 0);
  assert.equal(r.dem.binhThuong.chuaHoSoMoi, 1);
  assert.deepEqual(luat(r), []);
  const r2 = tinh({ don: [don({ gmail: "hv.gia@gmail.com", ngay: T - 20 })], hoSo: [hs({ gmail: "hv.gia@gmail.com", rd: T - 34 })] });
  assert.equal(r2.dem.khop, 1, "đăng ký đúng 14 ngày trước ngày chốt vẫn tính là khớp");
});

test("Gmail không khớp hồ sơ nào: dưới 90 ngày không hiện, quá 90 ngày vào Cần xem", () => {
  const r = tinh({ don: [don({ gmail: "ten@gmail.com", ngay: T - 90 }), don({ gmail: "bon@gmail.com", ngay: T - 91 })] });
  assert.equal(r.dem.binhThuong.gmailLaDuoi90, 1);
  assert.equal(r.lech.length, 0);
  assert.equal(r.canXem.length, 1);
  assert.equal(r.canXem[0].luat, "K90");
  assert.match(r.canXem[0].ly, /91 ngày/);
});

test("L1: Gmail đơn sai 1–2 chữ so với hồ sơ đăng ký gần ngày chốt ⇒ lệch, kèm hai Gmail; hồ sơ đó không bị tính L3 nữa", () => {
  const r = tinh({ don: [don({ gmail: "moi@gmail.com" })], hoSo: [hs({ gmail: "mot@gmail.com" })] });
  assert.deepEqual(luat(r), ["L1"]);
  const x = r.lech[0];
  assert.equal(x.hoSo, "A90001");
  assert.equal(x.gmailDon, "moi@gmail.com");
  assert.equal(x.gmailHoSo, "mot@gmail.com");
  assert.equal(x.nguoi.id, "NS16", "dòng mang người chốt để Sales chỉ thấy dòng của mình");
});

test("L1 không bắt: đuôi khác, sai 3 chữ, hồ sơ xa ngày chốt, hay hồ sơ đã khớp đúng Gmail với đơn khác", () => {
  const xa = tinh({ don: [don({ gmail: "moi@gmail.com", ngay: T - 100 })], hoSo: [hs({ gmail: "mot@gmail.com", rd: T - 8 })] });
  assert.ok(!luat(xa).includes("L1"));
  const duoi = tinh({ don: [don({ gmail: "mot@yahoo.com" })], hoSo: [hs({ gmail: "mot@gmail.com" })] });
  assert.ok(!luat(duoi).includes("L1"));
  const ba = tinh({ don: [don({ gmail: "khac@gmail.com" })], hoSo: [hs({ gmail: "mot@gmail.com" })] });
  assert.ok(!luat(ba).includes("L1"));
  const daKhop = tinh({ don: [don({ id: "a", gmail: "mot@gmail.com" }), don({ id: "b", gmail: "moi@gmail.com" })], hoSo: [hs({ gmail: "mot@gmail.com" })] });
  assert.equal(daKhop.dem.khop, 1);
  assert.ok(!luat(daKhop).includes("L1"));
});

test("L2: đơn không có Gmail ⇒ lệch; cọc chưa trả đủ thì chưa tạo hồ sơ là đúng luật, không lệch", () => {
  const r = tinh({ don: [don({ gmail: "" }), don({ gmail: "", nguon: "phieu", choCoc: true })] });
  assert.deepEqual(luat(r), ["L2"]);
  assert.equal(r.dem.binhThuong.cocChuaDu, 1);
});

test("L3 / L3b: hồ sơ không có đơn nào cùng Gmail; Gia hạn vào Cần xem; hồ sơ trước khoảng có đơn thì bỏ qua", () => {
  const r = tinh({ hoSo: [hs({ ma: "A90001", gmail: "hv.gia@gmail.com" }), hs({ ma: "A90002", gmail: "ten@gmail.com", loai: "Gia hạn" }), hs({ ma: "A90003", gmail: "cu@gmail.com", rd: T - 300 }), hs({ ma: "A90004", gmail: "" })] });
  assert.deepEqual(r.lech.map((x) => x.hoSo).sort(), ["A90001", "A90004"]);
  assert.match(r.lech.find((x) => x.hoSo === "A90004").ly, /không có Gmail/);
  assert.deepEqual(r.canXem.map((x) => [x.luat, x.hoSo]), [["L3b", "A90002"]]);
  // có đơn cùng Gmail chốt sau ngày đăng ký (≤30 ngày) hoặc trước đó (≤200 ngày) ⇒ không lệch
  const co = tinh({ hoSo: [hs({ gmail: "hv.gia@gmail.com", rd: T - 50 })], don: [don({ gmail: "hv.gia@gmail.com", ngay: T - 30 })] });
  assert.deepEqual(luat(co), []);
});

test("L4: khoá thiếu mã trong ghi chú Pancake ⇒ lệch, kèm hội thoại", () => {
  const r = tinh({ hoSo: [hs({ gmail: "hv.gia@gmail.com" })], don: [don({ gmail: "hv.gia@gmail.com" })], thieuMa: { A90001: { conv: "999_123" } } });
  assert.deepEqual(luat(r), ["L4"]);
  assert.equal(r.lech[0].conv, "999_123");
  assert.equal(r.lech[0].maPancake, "thieu");
});

test("L6: còn nợ quá hạn ⇒ lệch kèm số còn lại và hạn; chưa tới hạn hay đã trả đủ thì không", () => {
  const r = tinh({ traNot: [
    { id: "p1", ten: "Khách Giả", kenh: "Page nhỏ", ngayChot: "2026-11-10", nguoi: S1, dien: "mot-phan", conLai: 700000, han: "2026-12-10", conNgay: -10, maHoSo: "" },
    { id: "p2", conLai: 700000, han: "2026-12-25", conNgay: 5 },
    { id: "p3", conLai: 0, han: "2026-12-10", conNgay: -10 },
  ] });
  assert.deepEqual(luat(r), ["L6"]);
  assert.deepEqual(r.lech[0].tien, { dien: "mot-phan", conLai: 700000, han: "2026-12-10" });
  assert.match(r.lech[0].ly, /quá hạn 10 ngày/);
});

test("phiếu đã tạo hồ sơ (mã hồ sơ) ⇒ khớp, kể cả khi hồ sơ chưa về sheet; hồ sơ đó không bị tính L3", () => {
  const r = tinh({ don: [don({ nguon: "phieu", gmail: "", maHoSo: "A90001" }), don({ nguon: "phieu", gmail: "", maHoSo: "A99999" })], hoSo: [hs({ gmail: "hv.gia@gmail.com" })] });
  assert.equal(r.dem.khop, 2);
  assert.deepEqual(luat(r), []);
});

test("thứ tự: nợ quá hạn trước, rồi Gmail nghi sai, không Gmail, thiếu mã, hồ sơ không có đơn; ghi chú đầu trang có sẵn", () => {
  const r = tinh({
    don: [don({ gmail: "" }), don({ gmail: "moi@gmail.com" })],
    hoSo: [hs({ gmail: "mot@gmail.com" }), hs({ ma: "A90009", gmail: "ten@gmail.com" })],
    thieuMa: { A90001: {} }, traNot: [{ id: "p1", conLai: 1, han: "2026-12-01", conNgay: -19 }],
  });
  assert.deepEqual(r.lech.map((x) => x.luat), ["L6", "L1", "L2", "L4", "L3"]);
  assert.equal(r.ghiChu, "Chưa thấy được hồ sơ chỉ tạo trên web mà không có trong sheet");
});

test("nguồn phiếu: bỏ cọc không còn là đơn; cọc chưa trả là chờ cọc; trả đủ thì hết nợ; hạn lấy theo hanTraNotCua (đổi hạn thắng)", () => {
  const luc = new Date(Date.now() - 40 * 864e5).toISOString();
  const pc = {
    phieuHienHanh: () => [
      { id: "c1", luc, trang: "NHO", ten: "Khách Một", nguoi: S1, phieu: { gmail: "mot@gmail.com", thanhToan: "coc", conLai: 1000000 } },
      { id: "c2", luc, trang: "ZALO", ten: "Khách Hai", nguoi: S1, phieu: { gmail: "hai@gmail.com", thanhToan: "coc", conLai: 1000000 } },
      { id: "m1", luc, trang: "NHO", ten: "Khách Ba", nguoi: S1, phieu: { gmail: "ba@gmail.com", thanhToan: "mot-phan", conLai: 500000 }, daNoi: { ma: "A90003" } },
      { id: "m2", luc, trang: "LON", ten: "Khách Bốn", nguoi: S1, phieu: { gmail: "bon@gmail.com", thanhToan: "mot-phan", conLai: 500000 }, daNoi: { ma: "A90004" } },
    ],
    soTraNot: () => [{ phieu: "c2", viec: "bo-coc" }, { phieu: "m2", viec: "tra-du" }],
    hanTraNotCua: (p) => (p.id === "m1" ? "2026-12-01" : "2026-12-31"),
  };
  const n = DC.nguonPhieu(pc);
  assert.deepEqual(n.don.map((d) => d.cho), ["c1", "m1", "m2"]);
  assert.equal(n.don.find((d) => d.cho === "c1").choCoc, true);
  assert.equal(n.don.find((d) => d.cho === "m1").kenh, "Page nhỏ");
  assert.deepEqual(n.traNot.map((x) => [x.id, x.han, x.maHoSo]), [["c1", "2026-12-31", ""], ["m1", "2026-12-01", "A90003"]]);
  assert.ok(n.traNot.find((x) => x.id === "m1").conNgay < 0);
});

test("gộp hai nguồn: cùng Gmail, ngày chốt cách ≤3 ngày ⇒ một đơn (giữ phiếu); đổi nguồn chỉ còn phiếu thì khoảng xét hồ sơ theo phiếu", () => {
  const sheet = { ten: "sheet", tu: T - 270, don: [don({ id: "s1", gmail: "hv.gia@gmail.com", ngay: T - 5 }), don({ id: "s2", gmail: "ten@gmail.com", ngay: T - 5 })] };
  const phieu = { ten: "phieu", tu: T - 6, don: [don({ id: "p1", nguon: "phieu", gmail: "HV.Gia@gmail.com", ngay: T - 3 })] };
  const g = DC.gopDon(sheet, phieu);
  assert.deepEqual(g.don.map((d) => d.id).sort(), ["p1", "s2"]);
  assert.equal(g.tu, T - 270);
  // chỉ nguồn phiếu: hồ sơ cũ hơn ngày phiếu đầu tiên + 14 ngày không bị tính "không có đơn"
  const chiPhieu = DC.gopDon(phieu);
  const r = DC.tinhDoiChieu({ ...chiPhieu, hoSo: [hs({ ma: "A90007", gmail: "cu@gmail.com", rd: T - 60 })] }, T);
  assert.deepEqual(luat(r), []);
});

test("chạy một lượt: đọc file giả trong hộp cát, ghi doi-chieu-sales.json cho web (có giờ chạy, nguồn, ghi chú)", async () => {
  H.ghi("ho-so-hoc-vien/don-sales.json", { tu: DC.ngayVN() - 270, ds: [[DC.ngayVN() - 5, "Sales Một", "Đã giao", "Khách Giả", "Khách mới", "0911111111", "", "20 tuần", "ONLINE quý 42026!12"]] });
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: DC.ngayVN(), the: { A90001: { ma: "A90001", gm: "hv.gia@gmail.com", rd: DC.ngayVN() - 8, loai: "Đăng ký lần đầu", fb: "Học Viên Giả" } } });
  H.ghi("ho-so-hoc-vien/thieu-ma.json", { ds: { A90001: { tt: "thieu", conv: "999_1" }, A90002: { tt: "chua_noi" } } });
  const ra = await DC.chayDoiChieu({ nguon: ["sheet"] });
  const f = H.doc("ho-so-hoc-vien/doi-chieu-sales.json");
  assert.equal(f.v, 1, "số phiên bản dạng tệp cho web");
  assert.deepEqual(f.nguon, ["sheet"]);
  assert.ok(f.luc);
  assert.equal(f.ghiChu, DC.GHI_CHU);
  assert.deepEqual(f.lech.map((x) => x.luat).sort(), ["L2", "L3", "L4"]);
  assert.equal(f.lech.find((x) => x.luat === "L2").cho, "ONLINE quý 42026 · dòng 12");
  assert.deepEqual(ra.dem, f.dem);
});

test("nguồn phiếu với mã phiếu chốt thật (hộp cát): phiếu nối hồ sơ, phiếu trả một phần còn nợ, đổi hạn trên sổ trả nốt", async () => {
  const H2 = hopCat(["server/doi-chieu-sales.mjs", "server/phieu-chot.mjs", "server/ghi-chu-don.mjs", "server/tao-ho-so.mjs", "server/ghi-chu-pancake.mjs", "server/ho-so-tu-pancake.mjs", "server/doan-goi.mjs"], {
    "server/pancake.mjs": "export const layTinNhan = async () => ({ list: [], meta: {} });\n",
    "lib/ai.mjs": "export const env = {};\nexport const goiAI = async () => ({});\n",
  });
  try {
    const luc = new Date(Date.now() - 45 * 864e5).toISOString(), sau = new Date(Date.now() - 40 * 864e5).toISOString();
    const dong = [
      { id: "p1", luc, nguoi: S1, trang: "NHO", nguon: "page", conv: "555_1", ten: "Khách Một", phieu: { gmail: "mot@gmail.com", thanhToan: "mot-phan", thanhTien: 2000000, daTra: 1000000, conLai: 1000000 } },
      { id: "p2", luc, nguoi: S1, trang: "ZALO", nguon: "zalo", conv: "pzl_u_1_2", ten: "Khách Hai", phieu: { gmail: "hai@gmail.com", thanhToan: "du", thanhTien: 2000000 } },
      { noi: true, id: "p2", convLon: "999_2", ma: "A90002", ai: "NS16", luc: sau },
    ];
    const fs = await import("node:fs");
    fs.mkdirSync(H2.goc + "/data-private/tao-ho-so", { recursive: true });
    fs.writeFileSync(H2.goc + "/data-private/tao-ho-so/phieu-chot.jsonl", dong.map((x) => JSON.stringify(x)).join("\n") + "\n");
    fs.writeFileSync(H2.goc + "/data-private/tao-ho-so/tra-not.jsonl", JSON.stringify({ viec: "doi-han", phieu: "p1", han: "2026-12-05", luc: sau }) + "\n");
    const DC2 = await H2.nap("server/doi-chieu-sales.mjs"), PC = await H2.nap("server/phieu-chot.mjs");
    const n = DC2.nguonPhieu(PC);
    assert.deepEqual(n.don.map((d) => [d.cho, d.kenh, d.maHoSo, d.nguoi.id]).sort(), [["p1", "Page nhỏ", "", "NS16"], ["p2", "Zalo", "A90002", "NS16"]]);
    assert.deepEqual(n.traNot.map((x) => [x.id, x.han, x.conLai]), [["p1", "2026-12-05", 1000000]]);
    const r = DC2.tinhDoiChieu({ don: n.don, tu: n.tu, hoSo: [], traNot: n.traNot }, DC2.ngayVN());
    assert.deepEqual(r.lech.map((x) => x.luat), ["L6"]);
    assert.equal(r.dem.khop, 1);
  } finally { H2.don(); }
});
