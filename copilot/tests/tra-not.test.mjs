// Kiểm MÁY NHỚ HẠN TRẢ NỐT (19/12/2026, thầy + BÍ THƯ duyệt sơ đồ). Chạy: npm test
// Mã thật server/tra-not.mjs + phieu-chot.mjs trong hộp cát. Sổ phiếu, giao dịch ngân hàng đều GIẢ (tên, số, Gmail giả). Không gọi Pancake.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/tra-not.mjs", "server/phieu-chot.mjs", "server/ghi-chu-don.mjs", "server/tao-ho-so.mjs", "server/ghi-chu-pancake.mjs", "server/ho-so-tu-pancake.mjs", "server/doan-goi.mjs"], {
  "server/pancake.mjs": "export const layTinNhan = async () => ({ list: [], meta: {} });\n",
  "lib/ai.mjs": `export const env = { PANCAKE_PAGE_LON_ID: "999", PANCAKE_PAGE_LON_TOKEN: "tk", PANCAKE_PAGE_NHO_ID: "555", PANCAKE_PAGE_NHO_TOKEN: "tk" };\nexport const goiAI = async () => ({});\n`,
});
const T = await H.nap("server/tra-not.mjs");
const PC = await H.nap("server/phieu-chot.mjs");
after(() => H.don());

const NGAY = 864e5;
const iso = (n = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(Date.now() + n * NGAY));
const dm = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const S1 = { id: "NS16", ten: "Sales Một", vai: "sales" }, S2 = { id: "NS17", ten: "Sales Hai", vai: "sales" }, QL = { id: "NS00", ten: "Quản Lý", vai: "ql" };
const DIR = H.goc + "/data-private/tao-ho-so/";
const phieu = (id, conv, nguoi, chotTruoc, p) => ({ id, luc: new Date(Date.now() - chotTruoc * NGAY).toISOString(), nguoi: { id: nguoi.id, ten: nguoi.ten }, trang: "NHO", nguon: "Page nhỏ", conv,
  ten: "Khách " + id, phieu: { sdt: "", gmail: "", thanhTien: 2800000, ...p } });
const ghiPhieu = (...ds) => fs.writeFileSync(DIR + "phieu-chot.jsonl", ds.map((x) => JSON.stringify(x)).join("\n") + "\n");
const nganHang = (n, ds) => { const d = iso(n); fs.mkdirSync(H.goc + "/data-private/xuat-hoa-don", { recursive: true });
  fs.writeFileSync(H.goc + `/data-private/xuat-hoa-don/ngan-hang-${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}.json`, JSON.stringify(ds)); };

beforeEach(() => {
  fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true });
  fs.rmSync(H.goc + "/data-private/xuat-hoa-don", { recursive: true, force: true });
  ghiPhieu(
    phieu("pA", "555_1", S1, 10, { sdt: "0977777777", thanhToan: "coc", daTra: 500000, conLai: 2300000, hanTraNot: "" }), // hạn theo cài đặt: chốt + 30 ngày
    phieu("pB", "555_2", S1, 5, { sdt: "0988888888", thanhToan: "mot-phan", daTra: 1400000, conLai: 1400000, hanTraNot: iso(0) }),
    phieu("pC", "555_3", S2, 40, { sdt: "0955555555", thanhToan: "mot-phan", daTra: 1400000, conLai: 1400000, hanTraNot: iso(-2) }),
    phieu("pD", "555_4", S2, 3, { sdt: "0933333333", thanhToan: "du", daTra: 0, conLai: 0 }),
    phieu("pE", "555_5", S2, 31, { sdt: "0999999999", thanhToan: "coc", daTra: 1000000, conLai: 1800000, hanTraNot: iso(-1) }),
  );
  fs.appendFileSync(DIR + "phieu-chot.jsonl", JSON.stringify({ noi: true, id: "pC", convLon: "999_3", ma: "A09991", ai: "NS17", luc: new Date().toISOString() }) + "\n");
});

test("phiếu chốt: ô Thanh toán — Đủ / Trả một phần / Cọc; đã trả phải nhỏ hơn thành tiền; hạn không được ở quá khứ; khung bản cũ = Đủ", () => {
  assert.deepEqual(PC.thanhToanVao({}, 2800000).phieu, { thanhToan: "du", daTra: 0, conLai: 0, hanTraNot: "" });
  assert.deepEqual(PC.thanhToanVao({ thanhToan: "coc", daTra: 500000 }, 2800000).phieu, { thanhToan: "coc", daTra: 500000, conLai: 2300000, hanTraNot: "" });
  assert.deepEqual(PC.thanhToanVao({ thanhToan: "mot-phan", daTra: "1400000", hanTraNot: iso(20) }, 2800000).phieu.conLai, 1400000);
  assert.match(PC.thanhToanVao({ thanhToan: "coc", daTra: 0 }, 2800000).loi, /chưa ghi số tiền khách đã trả/);
  assert.match(PC.thanhToanVao({ thanhToan: "coc", daTra: 2800000 }, 2800000).loi, /phải nhỏ hơn Thành tiền.*chọn "Đủ"/);
  assert.match(PC.thanhToanVao({ thanhToan: "mot-phan", daTra: 500000 }, 0).loi, /cần Thành tiền/);
  assert.match(PC.thanhToanVao({ thanhToan: "coc", daTra: 500000, hanTraNot: iso(-1) }, 2800000).loi, /Hạn trả nốt đã qua/);
});

test("danh sách: chỉ khoản còn nợ; hạn trống = ngày chốt + số ngày cài đặt; mức sắp tới hạn / tới hạn / quá hạn; đề xuất tạm dừng chỉ cho Trả một phần đã có hồ sơ", () => {
  const ds = T.danhSach(), by = Object.fromEntries(ds.map((x) => [x.id, x]));
  assert.deepEqual(ds.map((x) => x.id).sort(), ["pA", "pB", "pC", "pE"], "phiếu Đủ không vào danh sách");
  assert.equal(by.pA.han, iso(20)); assert.equal(by.pA.hanTuCaiDat, true); assert.equal(by.pA.muc, "chua-toi-han");
  assert.equal(by.pB.muc, "toi-han"); assert.equal(by.pC.muc, "qua-han"); assert.equal(by.pC.conNgay, -2);
  assert.equal(by.pC.deXuat, "tam-dung"); assert.equal(by.pC.maHoSo, "A09991");
  assert.equal(by.pE.deXuat, "goi-hoac-bo-coc", "cọc quá hạn: gọi lại hoặc bỏ cọc, không tạm dừng");
  assert.equal(T.cauThe(by.pC), `Trả một phần · còn 1.400.000đ · quá hạn 2 ngày (hạn ${dm(iso(-2))})`);
  assert.equal(T.cauThe(by.pB), `Trả một phần · còn 1.400.000đ · hạn hôm nay (${dm(iso(0))})`);
  // thẻ việc: Sales thấy khoản mình chốt tới gần hạn / quá hạn; Quản lý thấy tất cả; chưa tới gần hạn thì không có thẻ
  assert.deepEqual(T.viec(S1, ds).map((x) => x.id), ["pB"]);
  assert.deepEqual(T.viec(S2, ds).map((x) => x.id).sort(), ["pC", "pE"]);
  assert.deepEqual(T.viec(QL, ds).map((x) => x.id).sort(), ["pB", "pC", "pE"]);
});

test("cài đặt do Quản lý sửa: số ngày hạn mặc định, báo trước; cộng bù tạm dừng mặc định KHÔNG; Sales không sửa được", () => {
  assert.deepEqual(T.caiDat(), { hanNgay: 30, baoTruoc: 3 }, "thầy 19/12: bỏ cài đặt cộng bù, ngày tạm dừng là khoảng trống");
  assert.match(T.traNot("tra-not-cai-dat", { hanNgay: 14 }, S1).loi, /Chỉ Quản lý/);
  assert.match(T.traNot("tra-not-cai-dat", { hanNgay: 0 }, QL).loi, /từ 1 đến 120/);
  assert.equal(T.traNot("tra-not-cai-dat", { hanNgay: 12 }, QL).ok, true);
  const a = T.danhSach().find((x) => x.id === "pA");
  assert.equal(a.han, iso(2)); assert.equal(a.muc, "sap-toi-han", "chốt 10 ngày trước + 12 ngày = còn 2 ngày ⇒ báo trước");
});

test("trả đủ: tiền về đúng số còn lại VÀ nội dung có SĐT của phiếu ⇒ máy tự xác nhận; chỉ khớp số tiền ⇒ gợi ý cho Sales bấm; một giao dịch không dùng hai lần", () => {
  nganHang(0, [
    { luc: `${dm(iso(0))}/2026 09:15:00`, tien: 1400000, noiDung: "MBVCB.123 0988888888 chuyen not hoc phi" }, // của pB (đúng SĐT)
    { luc: `${dm(iso(0))}/2026 10:20:00`, tien: 1400000, noiDung: "IBFT Chuyen tien" }, // chỉ khớp số tiền (pC)
  ]);
  const ds = T.danhSach();
  assert.ok(!ds.some((x) => x.id === "pB"), "pB đã tự xác nhận trả đủ");
  const so = fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.deepEqual([so[0].viec, so[0].phieu, so[0].cach, so[0].gd.tien, so[0].nguoi.ten], ["tra-du", "pB", "ngân hàng", 1400000, "Máy"]);
  const c = ds.find((x) => x.id === "pC");
  assert.deepEqual(c.goiY.map((g) => g.gio), ["10:20"], "giao dịch đã dùng cho pB không gợi ý lại cho pC");
  // Sales bấm "Đã trả đủ" kèm giao dịch gợi ý
  const r = T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tra-du", gd: c.goiY[0] }, S2);
  assert.equal(r.ok, true); assert.equal(r.dong.cach, "Sales xác nhận giao dịch"); assert.equal(r.dong.nguoi.ten, "Sales Hai");
  assert.ok(!T.danhSach().some((x) => x.id === "pC"));
  // chạy lại không ghi thêm
  const n = fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").length;
  T.danhSach(); assert.equal(fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").length, n);
});

test("thao tác: tạm dừng chỉ Quản lý, chỉ Trả một phần quá hạn có hồ sơ; bỏ cọc phải có lý do; Sales không đụng khoản người khác chốt (trừ báo đã trả); đổi hạn", () => {
  assert.match(T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tam-dung" }, S2).loi, /Chỉ Quản lý/);
  assert.match(T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "tam-dung" }, QL).loi, /Chỉ tạm dừng khoá .* đã có hồ sơ/);
  assert.match(T.traNot("tra-not-xac-nhan", { id: "pE", hanhDong: "tam-dung" }, QL).loi, /Chỉ tạm dừng/);
  const td = T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tam-dung" }, QL);
  assert.equal(td.ok, true); assert.equal(td.choWeb, true); assert.equal(td.dong.ma, "A09991");
  const c = T.danhSach().find((x) => x.id === "pC");
  assert.equal(c.tamDung.nguoi, "Quản Lý"); assert.equal(c.deXuat, "", "đã tạm dừng thì không đề xuất nữa");
  assert.match(T.traNot("tra-not-xac-nhan", { id: "pE", hanhDong: "bo-coc" }, S2).loi, /Ghi lý do/);
  assert.match(T.traNot("tra-not-xac-nhan", { id: "pE", hanhDong: "bo-coc", lyDo: "khách đổi ý" }, S1).loi, /do Sales Hai chốt/);
  assert.match(T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "bo-coc", lyDo: "x" }, S1).loi, /Chỉ bỏ cọc với khoản cọc/);
  assert.equal(T.traNot("tra-not-xac-nhan", { id: "pE", hanhDong: "bo-coc", lyDo: "khách đổi ý" }, S2).ok, true);
  assert.ok(!T.danhSach().some((x) => x.id === "pE"));
  assert.match(T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "doi-han", han: iso(-1) }, S1).loi, /từ hôm nay trở đi/);
  assert.equal(T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "doi-han", han: iso(7) }, S1).ok, true);
  assert.equal(T.danhSach().find((x) => x.id === "pB").han, iso(7));
  assert.match(T.traNot("tra-not-xac-nhan", { id: "khong-co", hanhDong: "tra-du" }, S1).loi, /không còn/);
});

test("Tạo hồ sơ: cọc chưa trả đủ thì chặn; trả đủ rồi thì tạo được; Trả một phần không chặn", () => {
  const theo = (id) => PC.theoId(id);
  assert.match(T.chanTaoHoSo(theo("pA")), /^Khách mới cọc 500\.000đ, còn 2\.300\.000đ \(hạn \d\d\/\d\d\)\. Cọc chưa học, trả đủ rồi mới tạo hồ sơ\.$/);
  assert.equal(T.chanTaoHoSo(theo("pB")), "");
  assert.equal(T.chanTaoHoSo(theo("pD")), "");
  assert.equal(T.chanTaoHoSo(null), "");
  assert.equal(T.traNot("tra-not-xac-nhan", { id: "pA", hanhDong: "tra-du" }, S1).ok, true);
  assert.equal(T.chanTaoHoSo(theo("pA")), "");
});

test("danh sách cho khung: Sales nhận thẻ của mình + câu hiện; Quản lý nhận thêm toàn bộ danh sách", () => {
  const s = T.traNot("tra-not", {}, S1), q = T.traNot("tra-not", {}, QL);
  assert.deepEqual(s.viec.map((x) => x.id), ["pB"]); assert.equal(s.tatCa, undefined);
  assert.equal(q.tatCa.length, 4); assert.match(q.the.pA, /^Cọc · còn 2\.300\.000đ · hạn/);
  assert.equal(s.caiDat.hanNgay, 30);
});

test("Page lớn tìm phiếu: cọc chưa trả đủ vẫn hiện (dù quá 30 ngày) kèm câu chưa trả đủ; trả đủ ⇒ hết câu báo; bỏ cọc ⇒ không hiện nữa", async () => {
  ghiPhieu(phieu("pX", "555_8", S1, 40, { sdt: "0977777777", thanhToan: "coc", daTra: 500000, conLai: 2300000, hanTraNot: "" }),
    phieu("pY", "555_9", S1, 40, { sdt: "0988888888", thanhToan: "du" }));
  const tim = async () => PC.tim({ conv: "999_1", ten: "Khách pX", sdt: [] }, S1);
  let r = await tim();
  assert.deepEqual(r.cho.map((p) => p.id), ["pX"], "phiếu Đủ quá 30 ngày thôi chờ; cọc chưa trả vẫn chờ");
  assert.match(r.cho[0].choTraDu, /^Khách mới cọc 500\.000đ, còn 2\.300\.000đ/);
  T.traNot("tra-not-xac-nhan", { id: "pX", hanhDong: "tra-du" }, S1);
  r = await tim();
  assert.deepEqual([r.cho.map((p) => p.id), r.cho[0].choTraDu], [["pX"], ""], "trả đủ hôm nay ⇒ còn chờ, hết chặn");
  ghiPhieu(phieu("pZ", "555_7", S1, 2, { sdt: "0955555555", thanhToan: "coc", daTra: 500000, conLai: 2300000 }));
  T.traNot("tra-not-xac-nhan", { id: "pZ", hanhDong: "bo-coc", lyDo: "khách đổi ý" }, S1);
  assert.deepEqual((await tim()).cho, []);
});

test("thầy 19/12: ngày tạm dừng là khoảng trống — mở lại ghi từ ngày… tới ngày…, số ngày lùi hạn; trả đủ lúc đang tạm dừng ⇒ thẻ chờ Quản lý mở lại", () => {
  const so = () => fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
  // tạm dừng 3 ngày trước (ghi tay vào sổ giả)
  fs.writeFileSync(DIR + "tra-not.jsonl", JSON.stringify({ viec: "tam-dung", phieu: "pC", ma: "A09991", tu: iso(-3), luc: new Date(Date.now() - 3 * NGAY).toISOString(), nguoi: { id: "NS00", ten: "Quản Lý" } }) + "\n");
  assert.match(T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tam-dung" }, QL).loi, /đang tạm dừng rồi/);
  assert.match(T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "mo-lai" }, QL).loi, /không ở trạng thái tạm dừng/);
  // khách trả đủ (không trừ tiền) ⇒ khoản xong, còn thẻ chờ mở lại, chỉ Quản lý thấy
  assert.equal(T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tra-du" }, S2).ok, true);
  const c = T.danhSach().find((x) => x.id === "pC");
  assert.deepEqual([c.muc, c.conLai, c.deXuat], ["cho-mo-lai", 0, "mo-lai"]);
  assert.equal(T.cauThe(c), `Đã trả đủ · khoá tạm dừng từ ${dm(iso(-3))}, chờ Quản lý mở lại`);
  assert.ok(!T.viec(S2).some((x) => x.id === "pC"), "Sales không thấy thẻ chờ mở lại");
  assert.ok(T.viec(QL).some((x) => x.id === "pC"));
  assert.match(T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "doi-han", han: iso(3) }, QL).loi, /chỉ còn chờ Quản lý mở lại/);
  assert.match(T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "mo-lai" }, S2).loi, /Chỉ Quản lý/);
  const r = T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "mo-lai" }, QL);
  assert.equal(r.ok, true);
  assert.deepEqual([r.dong.tu, r.dong.den, r.dong.soNgay, r.dong.nguoi.ten], [iso(-3), iso(0), 3, "Quản Lý"]);
  assert.ok(!T.danhSach().some((x) => x.id === "pC"), "mở lại xong thì hết thẻ");
  assert.ok(!so().some((x) => /bao-luu|cong-bu/.test(x.viec)), "không ghi là bảo lưu / cộng bù");
});

test("Uỷ ban lượt 36 VƯỚNG 2: một nguồn hạn — Đổi hạn sau phiếu ⇒ thẻ, Page lớn, phiếu đều theo ngày đổi; phiếu chốt lại sau Đổi hạn ⇒ theo phiếu", async () => {
  const dmh = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
  ghiPhieu(phieu("pA", "555_1", S1, 2, { sdt: "0977777777", thanhToan: "coc", daTra: 500000, conLai: 2300000, hanTraNot: iso(5),
    ghiChuDong: [{ loai: "thanh-toan", noiDung: `Cọc 500.000đ, còn 2.300.000đ, hạn ${dmh(iso(5))}` }] }));
  assert.equal(T.traNot("tra-not-xac-nhan", { id: "pA", hanhDong: "doi-han", han: iso(12) }, S1).ok, true);
  assert.equal(T.danhSach().find((x) => x.id === "pA").han, iso(12));
  assert.equal(T.hanTraNotCua(PC.theoId("pA")), iso(12));
  assert.match(T.chanTaoHoSo(PC.theoId("pA")), new RegExp(`hạn ${dmh(iso(12)).replace("/", "\\/")}`));
  const r = await PC.tim({ conv: "999_1", ten: "Khách pA" }, S1);
  assert.equal(r.cho[0].phieu.hanTraNot, iso(12), "ô tìm phiếu Page lớn theo ngày đổi");
  assert.equal(r.cho[0].phieu.ghiChuDong[0].noiDung, `Cọc 500.000đ, còn 2.300.000đ, hạn ${dmh(iso(12))}`, "dòng ghi chú Thanh toán theo ngày đổi");
  // Sales chốt lại phiếu (ghi sau lần Đổi hạn) với hạn khác ⇒ phiếu thắng
  const lines = fs.readFileSync(DIR + "phieu-chot.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const moi = { ...lines[0], luc: new Date(Date.now() + 1000).toISOString(), phieu: { ...lines[0].phieu, hanTraNot: iso(20) } };
  fs.appendFileSync(DIR + "phieu-chot.jsonl", JSON.stringify(moi) + "\n");
  assert.equal(T.danhSach().find((x) => x.id === "pA").han, iso(20));
  assert.equal(T.hanTraNotCua(PC.theoId("pA")), iso(20));
});

test("Uỷ ban lượt 36 ĐẸP: bấm giao dịch gợi ý mà giao dịch đã ghi cho khoản khác ⇒ báo rõ, không ghi 'Sales bấm'", () => {
  nganHang(0, [{ luc: `${dm(iso(0))}/2026 10:20:00`, tien: 1400000, noiDung: "IBFT Chuyen tien" }]);
  const g = T.danhSach().find((x) => x.id === "pB").goiY[0];
  assert.equal(T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tra-du", gd: g }, S2).ok, true);
  const r = T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "tra-du", gd: g }, S1);
  assert.match(r.loi, /đã được ghi cho khoản khác/);
  assert.ok(T.danhSach().some((x) => x.id === "pB"), "pB chưa bị ghi trả đủ");
});
