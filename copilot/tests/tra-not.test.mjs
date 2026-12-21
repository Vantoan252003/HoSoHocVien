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
// Web Hồ sơ GIẢ (globalThis.__APP_FETCH): ghi lại mọi lần gọi; trạng thái theo mã khoá. Khoá chung giả trong hộp cát.
const WEB = { goi: [], caiDat: { hanNgay: 30, baoTruoc: 3 }, st: {}, sap: false };
const traLoi = (status, b) => ({ ok: status < 300, status, json: async () => b });
globalThis.__HO_SO_APP = "http://web.gia";
globalThis.__APP_FETCH = async (url, o = {}) => {
  const duong = url.replace("http://web.gia/api/tro-ly/", ""), body = o.body ? JSON.parse(o.body) : null;
  WEB.goi.push({ duong, body, nguoi: o.headers?.["x-tro-ly-nguoi"] || null, khoa: o.headers?.["x-tro-ly-khoa"] });
  if (WEB.sap) throw new Error("web sập");
  if (duong === "tra-not-cai-dat") return traLoi(200, WEB.caiDat);
  if (duong.startsWith("tra-not-trang-thai?ma=")) {
    const ma = decodeURIComponent(duong.split("=")[1]).split(",");
    return traLoi(200, Object.fromEntries(ma.map((m) => [m, WEB.st[m] ? { coTraNot: true, conLai: WEB.st[m].traDu ? 0 : WEB.st[m].conLai ?? 1400000, daTra: 1400000, hanTraNot: "2026-01-01", dangTamDung: !!WEB.st[m].tam, traDu: WEB.st[m].traDu || null } : null])));
  }
  const k = WEB.st[body?.ma];
  if (!k) return traLoi(404, { detail: "Không thấy mã khoá này trên web Hồ sơ." });
  if (duong === "tam-dung" && body.viec === "tam") {
    if (k.tuChoi) return traLoi(409, { detail: k.tuChoi });
    if (k.tam) return traLoi(409, { detail: "Khoá đang tạm dừng rồi." });
    k.tam = iso(0); return traLoi(200, { ok: true, id: 7, tu: k.tam });
  }
  if (duong === "tam-dung" && body.viec === "mo") {
    if (!k.tam) return traLoi(409, { detail: "Khoá không đang tạm dừng." });
    const tu = k.tam; k.tam = null; return traLoi(200, { ok: true, id: 7, tu, den: iso(0), soNgay: 3, hetMoi: "2027-04-03" });
  }
  if (duong === "tra-du") {
    if (k.traDu) return traLoi(409, { detail: "Khoá này đã trả đủ lúc 10:00 20/12/2026 (Sales Một)." });
    k.traDu = { luc: "x", ai: body.cach === "ngan-hang" ? "máy đối soát ACB" : o.headers["x-tro-ly-nguoi"] };
    return traLoi(200, { ok: true, conLai: 0, daTra: 2800000, dangTamDung: !!k.tam });
  }
  return traLoi(404, { detail: "Not Found" });
};
const KHOA = H.goc + "/data-private/tro-ly/khoa-ho-so-app.txt";
const phieu = (id, conv, nguoi, chotTruoc, p) => ({ id, luc: new Date(Date.now() - chotTruoc * NGAY).toISOString(), nguoi: { id: nguoi.id, ten: nguoi.ten }, trang: "NHO", nguon: "Page nhỏ", conv,
  ten: "Khách " + id, phieu: { sdt: "", gmail: "", thanhTien: 2800000, ...p } });
const ghiPhieu = (...ds) => fs.writeFileSync(DIR + "phieu-chot.jsonl", ds.map((x) => JSON.stringify(x)).join("\n") + "\n");
const nganHang = (n, ds) => { const d = iso(n); fs.mkdirSync(H.goc + "/data-private/xuat-hoa-don", { recursive: true });
  fs.writeFileSync(H.goc + `/data-private/xuat-hoa-don/ngan-hang-${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}.json`, JSON.stringify(ds)); };

beforeEach(() => {
  Object.assign(WEB, { goi: [], caiDat: { hanNgay: 30, baoTruoc: 3 }, st: { A09991: {} }, sap: false });
  fs.mkdirSync(H.goc + "/data-private/tro-ly", { recursive: true }); fs.writeFileSync(KHOA, "khoa-gia-de-thu\n");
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

test("phiếu chốt: ô Thanh toán — Đủ / Trả một phần / Cọc; đã trả phải nhỏ hơn thành tiền; hạn không được ở quá khứ; khung bản cũ = Đủ", async () => {
  assert.deepEqual(PC.thanhToanVao({}, 2800000).phieu, { thanhToan: "du", daTra: 0, conLai: 0, hanTraNot: "" });
  assert.deepEqual(PC.thanhToanVao({ thanhToan: "coc", daTra: 500000 }, 2800000).phieu, { thanhToan: "coc", daTra: 500000, conLai: 2300000, hanTraNot: "" });
  assert.deepEqual(PC.thanhToanVao({ thanhToan: "mot-phan", daTra: "1400000", hanTraNot: iso(20) }, 2800000).phieu.conLai, 1400000);
  assert.match(PC.thanhToanVao({ thanhToan: "coc", daTra: 0 }, 2800000).loi, /chưa ghi số tiền khách đã trả/);
  assert.match(PC.thanhToanVao({ thanhToan: "coc", daTra: 2800000 }, 2800000).loi, /phải nhỏ hơn Thành tiền.*chọn "Đủ"/);
  assert.match(PC.thanhToanVao({ thanhToan: "mot-phan", daTra: 500000 }, 0).loi, /cần Thành tiền/);
  assert.match(PC.thanhToanVao({ thanhToan: "coc", daTra: 500000, hanTraNot: iso(-1) }, 2800000).loi, /Hạn trả nốt đã qua/);
});

test("danh sách: chỉ khoản còn nợ; hạn trống = ngày chốt + số ngày cài đặt; mức sắp tới hạn / tới hạn / quá hạn; đề xuất tạm dừng chỉ cho Trả một phần đã có hồ sơ", async () => {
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

test("cài đặt: Quản lý sửa trên web Hồ sơ, Trợ lý đọc theo web; cộng bù tạm dừng không có", async () => {
  assert.deepEqual(T.caiDat(), { hanNgay: 30, baoTruoc: 3 }, "thầy 19/12: bỏ cài đặt cộng bù, ngày tạm dừng là khoảng trống");
  assert.match(((await T.traNot("tra-not-cai-dat", { hanNgay: 12 }, QL))).loi, /sửa trên web Hồ sơ/);
  WEB.caiDat = { hanNgay: 12, baoTruoc: 3 };
  await T.traNot("tra-not", {}, QL);
  assert.equal(T.caiDat().hanNgay, 12);
  const a = T.danhSach().find((x) => x.id === "pA");
  assert.equal(a.han, iso(2)); assert.equal(a.muc, "sap-toi-han", "chốt 10 ngày trước + 12 ngày = còn 2 ngày ⇒ báo trước");
});

test("trả đủ: tiền về đúng số còn lại VÀ nội dung có SĐT của phiếu ⇒ máy tự xác nhận; chỉ khớp số tiền ⇒ gợi ý cho Sales bấm; một giao dịch không dùng hai lần", async () => {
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
  const r = await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tra-du", gd: c.goiY[0] }, S2);
  assert.equal(r.ok, true); assert.equal(r.dong.cach, "Sales xác nhận giao dịch"); assert.equal(r.dong.nguoi.ten, "Sales Hai");
  assert.ok(!T.danhSach().some((x) => x.id === "pC"));
  // chạy lại không ghi thêm
  const n = fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").length;
  T.danhSach(); assert.equal(fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").length, n);
});

test("thao tác: tạm dừng chỉ Quản lý, chỉ Trả một phần quá hạn có hồ sơ; bỏ cọc phải có lý do; Sales không đụng khoản người khác chốt (trừ báo đã trả); đổi hạn", async () => {
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tam-dung" }, S2)).loi, /Chỉ Quản lý/);
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "tam-dung" }, QL)).loi, /Chỉ tạm dừng khoá .* đã có hồ sơ/);
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pE", hanhDong: "tam-dung" }, QL)).loi, /Chỉ tạm dừng/);
  const td = await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tam-dung" }, QL);
  assert.equal(td.ok, true); assert.equal(td.dong.ma, "A09991");
  assert.deepEqual(WEB.goi.filter((g) => g.duong === "tam-dung").map((g) => [g.body.ma, g.body.viec, g.nguoi]), [["A09991", "tam", "NS00"]], "tạm dừng gọi web bằng mã Quản lý");
  const c = T.danhSach().find((x) => x.id === "pC");
  assert.equal(c.tamDung.nguoi, "Quản Lý"); assert.equal(c.deXuat, "", "đã tạm dừng thì không đề xuất nữa");
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pE", hanhDong: "bo-coc" }, S2)).loi, /Ghi lý do/);
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pE", hanhDong: "bo-coc", lyDo: "khách đổi ý" }, S1)).loi, /do Sales Hai chốt/);
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "bo-coc", lyDo: "x" }, S1)).loi, /Chỉ bỏ cọc với khoản cọc/);
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pE", hanhDong: "bo-coc", lyDo: "khách đổi ý" }, S2)).ok, true);
  assert.ok(!T.danhSach().some((x) => x.id === "pE"));
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "doi-han", han: iso(-1) }, S1)).loi, /từ hôm nay trở đi/);
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "doi-han", han: iso(7) }, S1)).ok, true);
  assert.equal(T.danhSach().find((x) => x.id === "pB").han, iso(7));
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "khong-co", hanhDong: "tra-du" }, S1)).loi, /không còn/);
});

test("Tạo hồ sơ: cọc chưa trả đủ thì chặn; trả đủ rồi thì tạo được; Trả một phần không chặn", async () => {
  const theo = (id) => PC.theoId(id);
  assert.match(T.chanTaoHoSo(theo("pA")), /^Khách mới cọc 500\.000đ, còn 2\.300\.000đ \(hạn \d\d\/\d\d\)\. Cọc chưa học, trả đủ rồi mới tạo hồ sơ\.$/);
  assert.equal(T.chanTaoHoSo(theo("pB")), "");
  assert.equal(T.chanTaoHoSo(theo("pD")), "");
  assert.equal(T.chanTaoHoSo(null), "");
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pA", hanhDong: "tra-du" }, S1)).ok, true);
  assert.equal(T.chanTaoHoSo(theo("pA")), "");
});

test("danh sách cho khung: Sales nhận thẻ của mình + câu hiện; Quản lý nhận thêm toàn bộ danh sách", async () => {
  const s = await T.traNot("tra-not", {}, S1), q = await T.traNot("tra-not", {}, QL);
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
  await T.traNot("tra-not-xac-nhan", { id: "pX", hanhDong: "tra-du" }, S1);
  r = await tim();
  assert.deepEqual([r.cho.map((p) => p.id), r.cho[0].choTraDu], [["pX"], ""], "trả đủ hôm nay ⇒ còn chờ, hết chặn");
  ghiPhieu(phieu("pZ", "555_7", S1, 2, { sdt: "0955555555", thanhToan: "coc", daTra: 500000, conLai: 2300000 }));
  await T.traNot("tra-not-xac-nhan", { id: "pZ", hanhDong: "bo-coc", lyDo: "khách đổi ý" }, S1);
  assert.deepEqual((await tim()).cho, []);
});

test("thầy 19/12: ngày tạm dừng là khoảng trống — mở lại ghi từ ngày… tới ngày…, số ngày lùi hạn; trả đủ lúc đang tạm dừng ⇒ thẻ chờ Quản lý mở lại", async () => {
  const so = () => fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
  // tạm dừng 3 ngày trước (ghi tay vào sổ giả)
  WEB.st.A09991 = { tam: iso(-3) };
  fs.writeFileSync(DIR + "tra-not.jsonl", JSON.stringify({ viec: "tam-dung", phieu: "pC", ma: "A09991", tu: iso(-3), luc: new Date(Date.now() - 3 * NGAY).toISOString(), nguoi: { id: "NS00", ten: "Quản Lý" } }) + "\n");
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tam-dung" }, QL)).loi, /đang tạm dừng rồi/);
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "mo-lai" }, QL)).loi, /không ở trạng thái tạm dừng/);
  // khách trả đủ (không trừ tiền) ⇒ khoản xong, còn thẻ chờ mở lại, chỉ Quản lý thấy
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tra-du" }, S2)).ok, true);
  const c = T.danhSach().find((x) => x.id === "pC");
  assert.deepEqual([c.muc, c.conLai, c.deXuat], ["cho-mo-lai", 0, "mo-lai"]);
  assert.equal(T.cauThe(c), `Đã trả đủ · khoá tạm dừng từ ${dm(iso(-3))}, chờ Quản lý mở lại`);
  assert.ok(!T.viec(S2).some((x) => x.id === "pC"), "Sales không thấy thẻ chờ mở lại");
  assert.ok(T.viec(QL).some((x) => x.id === "pC"));
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "doi-han", han: iso(3) }, QL)).loi, /chỉ còn chờ Quản lý mở lại/);
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "mo-lai" }, S2)).loi, /Chỉ Quản lý/);
  const r = await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "mo-lai" }, QL);
  assert.equal(r.ok, true);
  assert.deepEqual([r.dong.tu, r.dong.den, r.dong.soNgay, r.dong.nguoi.ten], [iso(-3), iso(0), 3, "Quản Lý"]);
  assert.ok(!T.danhSach().some((x) => x.id === "pC"), "mở lại xong thì hết thẻ");
  assert.ok(!so().some((x) => /bao-luu|cong-bu/.test(x.viec)), "không ghi là bảo lưu / cộng bù");
});

test("Uỷ ban lượt 36 VƯỚNG 2: một nguồn hạn — Đổi hạn sau phiếu ⇒ thẻ, Page lớn, phiếu đều theo ngày đổi; phiếu chốt lại sau Đổi hạn ⇒ theo phiếu", async () => {
  const dmh = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
  ghiPhieu(phieu("pA", "555_1", S1, 2, { sdt: "0977777777", thanhToan: "coc", daTra: 500000, conLai: 2300000, hanTraNot: iso(5),
    ghiChuDong: [{ loai: "thanh-toan", noiDung: `Cọc 500.000đ, còn 2.300.000đ, hạn ${dmh(iso(5))}` }] }));
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pA", hanhDong: "doi-han", han: iso(12) }, S1)).ok, true);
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

test("Uỷ ban lượt 36 ĐẸP: bấm giao dịch gợi ý mà giao dịch đã ghi cho khoản khác ⇒ báo rõ, không ghi 'Sales bấm'", async () => {
  nganHang(0, [{ luc: `${dm(iso(0))}/2026 10:20:00`, tien: 1400000, noiDung: "IBFT Chuyen tien" }]);
  const g = T.danhSach().find((x) => x.id === "pB").goiY[0];
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tra-du", gd: g }, S2)).ok, true);
  const r = await T.traNot("tra-not-xac-nhan", { id: "pB", hanhDong: "tra-du", gd: g }, S1);
  assert.match(r.loi, /đã được ghi cho khoản khác/);
  assert.ok(T.danhSach().some((x) => x.id === "pB"), "pB chưa bị ghi trả đủ");
});

test("nối web: tạm dừng / mở lại gọi web trước — web từ chối thì không ghi sổ, đưa nguyên câu của web; ngày lấy theo web; thiếu khoá chung thì báo", async () => {
  const so = () => (fs.existsSync(DIR + "tra-not.jsonl") ? fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").filter(Boolean) : []);
  WEB.st.A09991 = { tuChoi: "Khoá đang bảo lưu. Hết bảo lưu mới tạm dừng được." };
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tam-dung" }, QL)).loi, "Khoá đang bảo lưu. Hết bảo lưu mới tạm dừng được.");
  assert.equal(so().length, 0, "web từ chối ⇒ sổ Trợ lý không ghi");
  WEB.st.A09991 = {};
  fs.rmSync(KHOA);
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tam-dung" }, QL)).loi, /chưa có khoá nối web/);
  fs.writeFileSync(KHOA, "khoa-gia-de-thu\n");
  WEB.sap = true;
  assert.match((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tam-dung" }, QL)).loi, /chưa trả lời/);
  WEB.sap = false;
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tam-dung" }, QL)).dong.tu, iso(0));
  WEB.st.A09991.tam = iso(-3); // web tính từ ngày của web
  const r = await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "mo-lai" }, QL);
  assert.deepEqual([r.dong.tu, r.dong.den, r.dong.soNgay, r.dong.hetMoi], [iso(-3), iso(0), 3, "2027-04-03"]);
  assert.ok(WEB.goi.every((g) => g.khoa === "khoa-gia-de-thu"));
});

test("nối web: trả đủ — Sales / Quản lý bấm ⇒ gửi web cach 'bam' kèm người; máy đối soát ACB ⇒ cach 'ngan-hang' không kèm người; web sập thì đẩy lại lần sau; web báo đã trả rồi cũng xong", async () => {
  const so = () => fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
  WEB.sap = true;
  const r = await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tra-du" }, QL);
  assert.equal(r.ok, true, "sổ Trợ lý ghi trước, web sập không chặn"); assert.equal(r.dong.cach, "Quản lý bấm");
  assert.ok(!so().some((x) => x.viec === "web-tra-du"));
  WEB.sap = false;
  await T.traNot("tra-not", {}, S1);
  const g = WEB.goi.filter((x) => x.duong === "tra-du");
  assert.deepEqual(g.at(-1).body, { ma: "A09991", cach: "bam" }); assert.equal(g.at(-1).nguoi, "NS00");
  assert.equal(so().filter((x) => x.viec === "web-tra-du" && x.ok).length, 1);
  await T.traNot("tra-not", {}, S1);
  assert.equal(WEB.goi.filter((x) => x.duong === "tra-du").length, g.length, "đã đẩy xong thì không đẩy nữa");
});

test("nối web: máy thấy tiền về khớp ⇒ ghi trả đủ, gửi web cach 'ngan-hang' không kèm người", async () => {
  ghiPhieu(phieu("pC", "555_3", S2, 40, { sdt: "0955555555", thanhToan: "mot-phan", daTra: 1400000, conLai: 1400000, hanTraNot: iso(-2) }));
  fs.appendFileSync(DIR + "phieu-chot.jsonl", JSON.stringify({ noi: true, id: "pC", convLon: "999_3", ma: "A09991", ai: "NS17", luc: new Date().toISOString() }) + "\n");
  nganHang(0, [{ luc: `${dm(iso(0))}/2026 09:00:00`, tien: 1400000, noiDung: "IBFT 0955555555 chuyen tien hoc" }]);
  await T.traNot("tra-not", {}, S2);
  const g = WEB.goi.find((x) => x.duong === "tra-du");
  assert.deepEqual([g.body, g.nguoi], [{ ma: "A09991", cach: "ngan-hang" }, null]);
});

test("nối web: Sales / Quản lý bấm trên web ⇒ Trợ lý theo web (trả đủ, tạm dừng, mở lại); hạn không theo web vì web không đổi hạn", async () => {
  const so = () => fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "doi-han", han: iso(9) }, S2)).ok, true);
  WEB.st.A09991 = { tam: iso(0) };
  await T.traNot("tra-not", {}, QL);
  let c = T.danhSach().find((x) => x.id === "pC");
  assert.ok(c.tamDung, "Quản lý tạm dừng trên web ⇒ Trợ lý thấy đang tạm dừng"); assert.equal(c.han, iso(9), "hạn Trợ lý đã đổi vẫn giữ");
  WEB.st.A09991 = { traDu: { luc: "2026-12-20T09:00:00", ai: "Sales Hai" }, tam: iso(0) };
  await T.traNot("tra-not", {}, QL);
  c = T.danhSach().find((x) => x.id === "pC");
  assert.equal(c.muc, "cho-mo-lai");
  const d = so().find((x) => x.viec === "tra-du");
  assert.deepEqual([d.cach, d.ai], ["theo web", "Sales Hai"]);
  WEB.st.A09991.tam = null;
  await T.traNot("tra-not", {}, QL);
  assert.ok(!T.danhSach().some((x) => x.id === "pC"), "Quản lý mở lại trên web ⇒ hết thẻ");
  assert.equal(WEB.goi.filter((x) => x.duong === "tra-du").length, 0, "web đã có trả đủ ⇒ không gửi lại");
});

test("Uỷ ban VƯỚNG 2 (20/12): đang Sửa phiếu (mở trước khi đổi hạn), Đổi hạn trên thẻ, rồi Lưu phiếu không đụng ô hạn ⇒ giữ hạn vừa đổi; gõ hạn khác ⇒ phiếu thắng", async () => {
  globalThis.__PANCAKE_FETCH = async () => ({ ok: true, status: 200, json: async () => ({ success: true, messages: [], customers: [] }) }); // hội thoại giả rỗng
  after(() => { delete globalThis.__PANCAKE_FETCH; });
  const pA = PC.theoId("pA");
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pA", hanhDong: "doi-han", han: iso(12) }, S1)).ok, true);
  const luu = async (han) => PC.chot({ conv: "555_1", nen: { id: pA.id, luc: pA.luc }, phieu: { sdt: "0977777777", hocPhi: 2800000, thanhTien: 2800000, thanhToan: "coc", daTra: 500000, hanTraNot: han, diaChi: "12 Đường Thử, Phường Giả" } }, S1);
  const r = await luu("");
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.bao, `Hạn đã đổi thành ${iso(12).slice(8, 10)}/${iso(12).slice(5, 7)}/${iso(12).slice(0, 4)}`, "báo một dòng");
  assert.equal(T.hanTraNotCua(PC.theoId("pA")), iso(12), "hạn vừa đổi không mất");
  assert.equal(T.danhSach().find((x) => x.id === "pA").han, iso(12));
  const moi = PC.theoId("pA");
  assert.equal((await PC.chot({ conv: "555_1", nen: { id: moi.id, luc: moi.luc }, phieu: { sdt: "0977777777", hocPhi: 2800000, thanhTien: 2800000, thanhToan: "coc", daTra: 500000, hanTraNot: iso(25), diaChi: "12 Đường Thử, Phường Giả" } }, S1)).ok, true);
  assert.equal(T.hanTraNotCua(PC.theoId("pA")), iso(25), "Sales gõ hạn mới ở phiếu ⇒ phiếu thắng");
  const m2 = PC.theoId("pA");
  assert.equal((await PC.chot({ conv: "555_1", nen: { id: m2.id, luc: m2.luc }, phieu: { sdt: "0977777777", hocPhi: 2800000, thanhTien: 2800000, thanhToan: "coc", daTra: 500000, hanTraNot: iso(25), diaChi: "12 Đường Thử, Phường Giả" } }, S1)).bao, undefined, "không đổi gì ⇒ không báo");
});

test("Uỷ ban VƯỚNG 1 (20/12): bấm trên web ⇒ sổ ghi ngày và người của web; web chưa gửi ngày, người ⇒ 'Tạm dừng trên web', không ngày, không người, không 'Máy'; web chặn tạm dừng ⇒ ẩn nút", async () => {
  const so = () => fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const fetchCu = globalThis.__APP_FETCH;
  let them = {};
  globalThis.__APP_FETCH = async (url, o) => {
    const r = await fetchCu(url, o);
    if (!url.includes("tra-not-trang-thai")) return r;
    const b = await r.json();
    for (const m of Object.keys(b)) if (b[m]) Object.assign(b[m], them);
    return { ok: true, status: 200, json: async () => b };
  };
  try {
    // web chưa có trường mới
    WEB.st.A09991 = { tam: iso(-5) };
    await T.traNot("tra-not", {}, QL);
    let c = T.danhSach().find((x) => x.id === "pC");
    assert.deepEqual([c.tamDung.tu, c.tamDung.nguoi], ["", ""], "BÍ THƯ 20/12: không ngày, không người");
    assert.equal(T.cauThe({ ...c, muc: "cho-mo-lai" }), "Đã trả đủ · Tạm dừng trên web, chờ Quản lý mở lại");
    // web gửi ngày, người (dạng SXD 20/12: "Tên · NSxx") ⇒ đợt "Tạm dừng trên web" được bổ sung, không ghi trùng lần sau
    them = { tamDung: { id: 3, tu: iso(-5), ai: "Quản Lý Hai · NS104", luc: "2026-12-15T09:00:00" } };
    await T.traNot("tra-not", {}, QL); await T.traNot("tra-not", {}, QL);
    c = T.danhSach().find((x) => x.id === "pC");
    assert.deepEqual([c.tamDung.tu, c.tamDung.nguoi], [iso(-5), "Quản Lý Hai · NS104"]);
    assert.equal(so().filter((x) => x.viec === "tam-dung").length, 2, "một dòng ban đầu + một dòng bổ sung");
    fs.rmSync(DIR + "tra-not.jsonl");
    them = { tamDung: { id: 3, tu: iso(-5), ai: "Quản Lý Hai", luc: "x" } };
    await T.traNot("tra-not", {}, QL);
    c = T.danhSach().find((x) => x.id === "pC");
    assert.deepEqual([c.tamDung.tu, c.tamDung.nguoi], [iso(-5), "Quản Lý Hai"]);
    WEB.st.A09991.tam = null;
    them = { moLaiCuoi: { id: 3, tu: iso(-5), den: iso(0), soNgay: 5, hetMoi: "2027-04-26", ai: "Quản Lý Hai", luc: "x" } };
    await T.traNot("tra-not", {}, QL);
    const m = so().find((x) => x.viec === "mo-lai");
    assert.deepEqual([m.tu, m.den, m.soNgay, m.hetMoi, m.nguoi.ten, m.cach], [iso(-5), iso(0), 5, "2027-04-26", "Quản Lý Hai", "theo web"]);
    assert.ok(!so().some((x) => x.nguoi?.ten === "Máy"));
    // web chặn tạm dừng (hết hạn) ⇒ không đề xuất, bấm vẫn bị chặn với câu của web
    them = { chanTamDung: "Khoá đã hết hạn ngày 01/12/2026." };
    await T.traNot("tra-not", {}, QL);
    c = T.danhSach().find((x) => x.id === "pC");
    assert.equal(c.deXuat, ""); assert.equal(c.chanTamDung, "Khoá đã hết hạn ngày 01/12/2026.");
    assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tam-dung" }, QL)).loi, "Khoá đã hết hạn ngày 01/12/2026.");
  } finally { globalThis.__APP_FETCH = fetchCu; }
});

test("Uỷ ban 20/12: web hoàn tác 'đã trả đủ' ⇒ Trợ lý mở lại khoản (lại có thẻ nhắc); trả đủ lần nữa thì gửi web lần mới; web chưa nhận lần trả đủ thì không mở lại", async () => {
  const so = () => fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
  // web sập: Trợ lý ghi trả đủ, web chưa nhận ⇒ web còn nợ nhưng KHÔNG mở lại (chỉ là chưa gửi tới)
  WEB.sap = true;
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tra-du" }, S2)).ok, true);
  WEB.sap = false;
  WEB.st.A09991 = {};
  // lần đọc này gửi web ⇒ web nhận
  await T.traNot("tra-not", {}, S2);
  assert.ok(WEB.st.A09991.traDu, "web đã nhận");
  assert.ok(!T.danhSach().some((x) => x.id === "pC"));
  // Sales hoàn tác trên web
  WEB.st.A09991.traDu = null;
  await T.traNot("tra-not", {}, S2);
  const c = T.danhSach().find((x) => x.id === "pC");
  assert.ok(c, "khoản mở lại"); assert.equal(c.muc, "qua-han");
  assert.ok(T.viec(S2).some((x) => x.id === "pC"), "Sales lại được nhắc");
  const m = so().find((x) => x.viec === "mo-khoan");
  assert.deepEqual([m.cach, m.lyDo], ["theo web", "Web Hồ sơ hoàn tác đã trả đủ"]);
  // đọc lại không ghi thêm
  await T.traNot("tra-not", {}, S2);
  assert.equal(so().filter((x) => x.viec === "mo-khoan").length, 1);
  // trả đủ lần nữa ⇒ gửi web lần mới
  const n = WEB.goi.filter((x) => x.duong === "tra-du").length;
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tra-du" }, S2)).ok, true);
  assert.equal(WEB.goi.filter((x) => x.duong === "tra-du").length, n + 1);
  assert.ok(WEB.st.A09991.traDu);
});

test("BÍ THƯ 20/12: web là nguồn gốc — trả đủ → hoàn tác trên web (kể cả nhiều ngày sau) → thẻ hiện lại đúng số còn nợ của web", async () => {
  assert.equal((await T.traNot("tra-not-xac-nhan", { id: "pC", hanhDong: "tra-du" }, S2)).ok, true);
  assert.ok(WEB.st.A09991.traDu, "web đã nhận");
  // lùi giờ dòng trả đủ về 5 ngày trước: vẫn soát lại với web
  const dong = fs.readFileSync(DIR + "tra-not.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const cu = new Date(Date.now() - 5 * NGAY).toISOString();
  fs.writeFileSync(DIR + "tra-not.jsonl", dong.map((x) => JSON.stringify(x.viec === "tra-du" ? { ...x, luc: cu } : x)).join("\n") + "\n");
  await T.traNot("tra-not", {}, S2);
  assert.ok(!T.danhSach().some((x) => x.id === "pC"), "web còn ghi trả đủ ⇒ vẫn đóng");
  WEB.st.A09991 = { conLai: 1200000 }; // web hoàn tác; số còn nợ web giữ
  const r = await T.traNot("tra-not", {}, S2);
  const c = r.viec.find((x) => x.id === "pC");
  assert.ok(c, "thẻ của Sales chốt hiện lại");
  assert.equal(c.conLai, 1200000, "số còn nợ theo web");
  assert.match(r.the.pC, /còn 1\.200\.000đ/);
  assert.ok(T.viec(QL).some((x) => x.id === "pC"), "Quản lý cũng thấy");
});

test("BÍ THƯ 20/12: hỏi web GỘP một lượt cho mọi mã (cả khoản đã đóng); web tắt ⇒ danh sách vẫn mở theo trạng thái cũ, kèm dòng 'Chưa so được với web', không hỏi tiếp web trong lượt đó", async () => {
  // thêm 2 khoản đã có mã (một đã trả đủ) ⇒ vẫn chỉ 1 lần hỏi trạng thái
  const them = [phieu("pF", "555_6", S1, 20, { sdt: "0911111111", thanhToan: "mot-phan", daTra: 1400000, conLai: 1400000, hanTraNot: iso(5) }),
    phieu("pG", "555_7", S2, 20, { sdt: "0922222222", thanhToan: "mot-phan", daTra: 1400000, conLai: 1400000, hanTraNot: iso(5) })];
  for (const p of them) fs.appendFileSync(DIR + "phieu-chot.jsonl", JSON.stringify(p) + "\n");
  for (const [id, ma] of [["pF", "A09993"], ["pG", "A09994"]]) fs.appendFileSync(DIR + "phieu-chot.jsonl", JSON.stringify({ noi: true, id, convLon: "999_" + id, ma, ai: "NS16", luc: new Date().toISOString() }) + "\n");
  WEB.st.A09993 = {}; WEB.st.A09994 = {};
  fs.writeFileSync(DIR + "tra-not.jsonl", JSON.stringify({ viec: "tra-du", phieu: "pG", ma: "A09994", luc: new Date().toISOString(), nguoi: { id: "NS17", ten: "Sales Hai" } }) + "\n"
    + JSON.stringify({ viec: "web-tra-du", phieu: "pG", ma: "A09994", ok: true, luc: new Date(Date.now() + 1).toISOString(), nguoi: { id: "may", ten: "Máy" } }) + "\n");
  WEB.st.A09994.traDu = { luc: "x", ai: "Sales Hai" };
  WEB.goi = [];
  const r = await T.traNot("tra-not", {}, QL);
  const hoi = WEB.goi.filter((g) => g.duong.startsWith("tra-not-trang-thai"));
  assert.equal(hoi.length, 1, "một lần hỏi cho cả 3 mã");
  assert.deepEqual(decodeURIComponent(hoi[0].duong.split("=")[1]).split(",").sort(), ["A09991", "A09993", "A09994"]);
  assert.equal(r.webLoi, "");
  // web tắt
  WEB.sap = true; WEB.goi = [];
  const r2 = await T.traNot("tra-not", {}, QL);
  assert.equal(r2.webLoi, "Chưa so được với web Hồ sơ, đang hiện theo lần so trước.");
  assert.deepEqual(r2.tatCa.map((x) => x.id).sort(), r.tatCa.map((x) => x.id).sort(), "giữ trạng thái cũ");
  assert.equal(WEB.goi.length, 1, "web không trả lời ⇒ không hỏi tiếp (cài đặt, gửi trả đủ) trong lượt này");
});
