// 06/12/2026: kiểm thợ quét đêm (M1) + các lệnh chép mã / dữ liệu thẻ qua iCloud. Chạy trong thư mục tạm, không đụng dữ liệu thật.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { laFileMa, laFileDuLieu, laFileK, soSanh, chonGoiDuLieu, tem, goiMa, goiDuLieu, moGoi, goiKetQua, nhanKetQua, dsGoi } from "../scripts/tho-quet/chung.mjs";
import { tinhKetThuc, suaLuotDo, laDemNay, choViecDoPhut } from "../scripts/tho-quet/luat.mjs";

const im = () => {};
const ghi = (goc, rel, noiDung, mtime) => {
  const p = path.join(goc, rel); fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, typeof noiDung === "string" ? noiDung : JSON.stringify(noiDung));
  if (mtime) fs.utimesSync(p, mtime / 1000, mtime / 1000);
};
const doc = (goc, rel) => JSON.parse(fs.readFileSync(path.join(goc, rel), "utf8"));
const trongTgz = (p) => execFileSync("tar", ["-tzf", p], { encoding: "utf8" }).trim().split("\n").filter((x) => x && !x.endsWith("/"));

test("Gói mã: chỉ mã thợ quét cần; không chìa khoá, không dữ liệu, không hoá đơn / Apps Script", () => {
  for (const ok of ["server/server.mjs", "server/lam-the.mjs", "server/giong-sua-bai.txt", "lib/ai.mjs", "data/giao-trinh/nlcb-7.json",
    "scripts/tho-quet/chung.mjs", "package.json", "tests/tho-quet.test.mjs"]) assert.equal(laFileMa(ok), true, ok);
  for (const ko of ["bi-mat.local.env", "data-private/the-boi-canh/x.json", "node_modules/openai/index.js", "scripts/xuat-hoa-don/bao-dong.mjs",
    "apps-script/gui-thu/bi-mat.js", "apps-script/quyen-video/.clasp.json", "server/.DS_Store", ".git/HEAD", "server/bi-mat.json", "server/x.local.env",
    "tests/luat.test.mjs", "scripts/ho-so/nhac-tra-bai.mjs", "server/.env"]) assert.equal(laFileMa(ko), false, ko);
});

test("Gói dữ liệu: thẻ, bản tóm cũ, CẦN LƯU Ý + danh sách K; không gì khác của data-private", () => {
  for (const ok of ["data-private/the-boi-canh/1_2.json", "data-private/lich-su-cu/1_2.json", "data-private/luu-y/1_2.json",
    "data-private/nhac-tra-bai/bo-dem.json", "data-private/ho-so-hoc-vien/the-hoc-vien.json"]) assert.equal(laFileDuLieu(ok), true, ok);
  for (const ko of ["data-private/chi-tieu-ai.json", "data-private/quet-dem.json", "data-private/ho-so-hoc-vien/sales-legato.xlsx",
    "data-private/xuat-hoa-don/a.json", "data-private/the-boi-canh/.DS_Store", "data-private/the-boi-canh/x.json.tq-tam", "bi-mat.local.env",
    "server/server.mjs"]) assert.equal(laFileDuLieu(ko), false, ko);
  assert.equal(laFileK("data-private/nhac-tra-bai/bo-dem.json"), true);
  assert.equal(laFileK("data-private/the-boi-canh/1_2.json"), false);
});

test("So mới/cũ: bên nhận chưa có ⇒ lấy; bản đến mới hơn ⇒ lấy; bên nhận mới hơn HOẶC BẰNG ⇒ giữ", () => {
  assert.equal(soSanh(null, 5), "moi");
  assert.equal(soSanh(4, 5), "lay");
  assert.equal(soSanh(5, 5), "giu");
  assert.equal(soSanh(6, 5), "giu");
});

test("Chọn gói dữ liệu M1 cần mở: lần đầu từ gói đầy đủ mới nhất; sau đó nối tiếp; đứt chuỗi thì báo", () => {
  const g = (goiLuc, du, mocTruoc = null) => ({ ten: goiLuc, goiLuc, du, mocTruoc });
  const ds = [g("1", true), g("2", false, "1"), g("3", true), g("4", false, "3"), g("5", false, "4")];
  assert.deepEqual(chonGoiDuLieu(ds, null).ds.map((m) => m.goiLuc), ["3", "4", "5"]);
  assert.deepEqual(chonGoiDuLieu(ds, "4").ds.map((m) => m.goiLuc), ["5"]);
  assert.deepEqual(chonGoiDuLieu(ds, "5").ds, []);
  assert.ok(chonGoiDuLieu([g("2", false, "1")], null).loi); // chưa có gói đầy đủ
  const dut = chonGoiDuLieu([g("7", false, "6"), g("8", false, "7")], "5"); // mở lần trước lúc 5, gói 6 đã mất
  assert.ok(dut.loi);
  assert.deepEqual(chonGoiDuLieu([g("7", false, "6"), g("8", true), g("9", false, "8")], "5").ds.map((m) => m.goiLuc), ["8", "9"]); // có gói đầy đủ thì nhảy tới đó
});

test("Tên gói theo giờ VN", () => {
  assert.equal(tem(new Date("2026-12-06T12:31:07Z")), "20261206-193107");
  assert.equal(tem(new Date("2026-12-06T18:05:00Z")), "20261207-010500");
});

test("Thợ quét: khi nào xong đêm", () => {
  const H = 3600e3, bay = Date.parse("2026-12-07T00:00:00Z"); // 07:00 VN
  const ttDem = (dung, lan = 1) => ({ ngay: "2026-12-07", batDau: new Date(bay - 5 * H).toISOString(), dung, lan });
  const kt = (o) => tinhKetThuc({ trong: true, daVaoKhung: true, dangChay: false, tt: {}, homNay: "2026-12-07", bayGio: bay, ...o });
  assert.equal(kt({ dangChay: true }).xong, false); // đang quét trong khung
  assert.equal(kt({ tt: ttDem("xong hết") }).xong, true); // xong sớm
  assert.equal(kt({ tt: ttDem("đã tiêu đủ $22 đêm nay hoặc chạm trần ngày") }).xong, true);
  assert.equal(kt({ tt: ttDem("lỗi: mạng") }).xong, false); // lỗi ⇒ chờ quet-dem thử lại
  assert.equal(kt({ tt: ttDem("lỗi: mạng", 13) }).xong, true); // quá số lần thử
  assert.equal(kt({ tt: { ...ttDem("xong hết"), ngay: "2026-12-06" } }).xong, false); // trạng thái đêm trước: không tính
  assert.equal(kt({ trong: false, daVaoKhung: false }).xong, false); // mở sớm, chưa tới giờ
  const het = kt({ trong: false });
  assert.equal(het.xong, true); assert.equal(het.lyDo, "hết khung giờ");
  // hết khung nhưng còn việc dở: chờ, quá choViecDoPhut thì thôi
  assert.equal(kt({ trong: false, dangChay: true }).xong, false);
  assert.equal(kt({ trong: false, dangChay: true, hetKhungLuc: bay - (choViecDoPhut + 1) * 60e3 }).xong, true);
});

test("Thợ quét: lượt trước chết giữa chừng ⇒ cho quét lại; trạng thái đêm nay / đêm khác", () => {
  assert.equal(suaLuotDo({ ngay: "2026-12-07", batDau: "x", dung: null }, "2026-12-07").dung.startsWith("lỗi"), true);
  assert.equal(suaLuotDo({ ngay: "2026-12-07", batDau: "x", dung: "xong hết" }, "2026-12-07"), null);
  assert.equal(suaLuotDo({ ngay: "2026-12-06", batDau: "x", dung: null }, "2026-12-07"), null);
  assert.equal(suaLuotDo(null, "2026-12-07"), null);
  const bay = Date.parse("2026-12-07T00:00:00Z");
  assert.equal(laDemNay({ ngay: "2026-12-07", batDau: "2026-12-06T18:00:00Z" }, "2026-12-07", bay), true);
  assert.equal(laDemNay({ ngay: "2026-12-07", batDau: "2026-12-06T10:00:00Z" }, "2026-12-07", bay), false);
});

test("Chép qua iCloud trọn vòng: M3 gói mã + dữ liệu → M1 mở → M1 làm thẻ đêm → gói kết quả → M3 nhận (thẻ M3 mới hơn thì giữ)", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tho-quet-")), M3 = path.join(tmp, "m3"), M1 = path.join(tmp, "m1"), NOI = path.join(tmp, "icloud");
  const cu = Date.now() - 3600e3, the = (luc, x = "") => ({ luc: new Date(luc).toISOString(), card: { x } });
  const T = (phut) => Date.parse("2026-12-06T10:00:00Z") + phut * 60e3;
  try {
    // --- M3 ---
    ghi(M3, "server/server.mjs", "// máy chủ", cu); ghi(M3, "lib/ai.mjs", "// ai", cu); ghi(M3, "package.json", "{}", cu);
    ghi(M3, "bi-mat.local.env", "OPENAI_API_KEY=bi-mat", cu); ghi(M3, "scripts/xuat-hoa-don/a.mjs", "// hoá đơn", cu);
    ghi(M3, "data-private/the-boi-canh/a.json", the(T(0), "a-m3"), cu);
    ghi(M3, "data-private/the-boi-canh/b.json", the(T(0), "b-m3"), cu);
    ghi(M3, "data-private/the-boi-canh/e.json", the(T(50), "e-m3-moi-hon"), cu);
    ghi(M3, "data-private/lich-su-cu/a.json", { ver: 2 }, cu);
    ghi(M3, "data-private/nhac-tra-bai/bo-dem.json", { hoi: { m3: 1 } }, cu);
    ghi(M3, "data-private/chi-tieu-ai.json", { tien: 1 }, cu);
    const ma = goiMa({ goc: M3, noi: NOI, log: im });
    const dsMa = trongTgz(path.join(NOI, "ma", ma.ten)).sort();
    assert.deepEqual(dsMa, ["lib/ai.mjs", "package.json", "server/server.mjs"]);
    assert.equal(goiMa({ goc: M3, noi: NOI, log: im }).khongDoi, true); // mã không đổi ⇒ không gói lại
    const dl = goiDuLieu({ goc: M3, noi: NOI, log: im });
    assert.equal(dl.du, true); assert.equal(dl.soThe, 3);
    assert.ok(!trongTgz(path.join(NOI, "du-lieu", dl.ten)).includes("data-private/chi-tieu-ai.json"));

    // --- M1 (đã có b mới hơn từ đêm trước, và danh sách K cũ nhưng giờ sửa mới hơn) ---
    ghi(M1, "data-private/the-boi-canh/b.json", the(T(10), "b-m1-moi-hon"), Date.now() - 600e3);
    ghi(M1, "data-private/nhac-tra-bai/bo-dem.json", { hoi: { m1cu: 1 } }, Date.now());
    ghi(M1, "bi-mat.local.env", "OPENAI_API_KEY=cua-m1");
    const mo = moGoi({ goc: M1, noi: NOI, log: im });
    assert.deepEqual(mo.loi, []);
    assert.equal(fs.readFileSync(path.join(M1, "server/server.mjs"), "utf8"), "// máy chủ");
    assert.equal(fs.existsSync(path.join(M1, "scripts/xuat-hoa-don/a.mjs")), false);
    assert.equal(fs.readFileSync(path.join(M1, "bi-mat.local.env"), "utf8"), "OPENAI_API_KEY=cua-m1"); // chìa khoá M1 không bị đè
    assert.equal(doc(M1, "BAN-MA.json").tem, ma.tem);
    assert.equal(doc(M1, "data-private/the-boi-canh/a.json").card.x, "a-m3");
    assert.equal(doc(M1, "data-private/the-boi-canh/b.json").card.x, "b-m1-moi-hon"); // M1 mới hơn ⇒ giữ
    assert.deepEqual(doc(M1, "data-private/nhac-tra-bai/bo-dem.json").hoi, { m3: 1 }); // K: M3 luôn thắng
    assert.equal(moGoi({ goc: M1, noi: NOI, log: im }).duLieu.length, 0); // mở rồi thì thôi

    // --- đêm trên M1 ---
    const khoiDong = new Date(Date.now() - 1000).toISOString();
    fs.mkdirSync(path.join(M1, "data-private/tho-quet"), { recursive: true });
    ghi(M1, "data-private/tho-quet/bao-cao-2026-12-07.json", { ngay: "2026-12-07", thu: false, khoiDong, coQuet: true, A: 1, B: 1, chi: 0.5 });
    ghi(M1, "data-private/the-boi-canh/a.json", the(T(30), "a-m1-dem"));
    ghi(M1, "data-private/the-boi-canh/c.json", the(T(30), "c-m1-moi"));
    ghi(M1, "data-private/the-boi-canh/e.json", the(T(30), "e-m1-cu-hon"));
    ghi(M1, "data-private/luu-y/c.json", { ver: 1 });
    const kq = goiKetQua({ goc: M1, noi: NOI, log: im });
    assert.equal(kq.goi.soThe, 3);
    assert.deepEqual(trongTgz(path.join(NOI, "ket-qua", kq.goi.ten)).sort(),
      ["data-private/luu-y/c.json", "data-private/the-boi-canh/a.json", "data-private/the-boi-canh/c.json", "data-private/the-boi-canh/e.json"]);
    assert.equal(goiKetQua({ goc: M1, noi: NOI, log: im }).goi.ten, kq.goi.ten); // gói rồi thì thôi

    // --- M3 nhận ---
    const xem = nhanKetQua({ goc: M3, noi: NOI, chiXem: true, log: im });
    assert.equal(xem[0].theLay, 2); assert.equal(xem[0].theGiu, 1);
    assert.equal(doc(M3, "data-private/the-boi-canh/a.json").card.x, "a-m3"); // chỉ xem: chưa ghi
    assert.equal(nhanKetQua({ goc: M3, noi: NOI, thu: true, log: im }).length, 0); // không có chạy thử
    const nh = nhanKetQua({ goc: M3, noi: NOI, log: im });
    assert.equal(nh.length, 1);
    assert.equal(doc(M3, "data-private/the-boi-canh/a.json").card.x, "a-m1-dem"); // M1 mới hơn ⇒ lấy
    assert.equal(doc(M3, "data-private/the-boi-canh/c.json").card.x, "c-m1-moi"); // M3 chưa có ⇒ lấy
    assert.equal(doc(M3, "data-private/the-boi-canh/e.json").card.x, "e-m3-moi-hon"); // M3 mới hơn ⇒ GIỮ M3
    assert.ok(fs.existsSync(path.join(M3, "data-private/luu-y/c.json")));
    assert.equal(nhanKetQua({ goc: M3, noi: NOI, log: im }).length, 0); // nhận rồi thì thôi

    // --- chạy thử (P1): để riêng, M3 không tự nhận ---
    ghi(M1, "data-private/tho-quet/bao-cao-2026-12-08.json", { ngay: "2026-12-08", thu: true, khoiDong: new Date(Date.now() - 1000).toISOString() });
    ghi(M1, "data-private/the-boi-canh/f.json", the(T(60), "f-thu"));
    assert.ok(fs.existsSync(path.join(NOI, "ket-qua-thu", goiKetQua({ goc: M1, noi: NOI, log: im }).goi.ten)));
    assert.equal(nhanKetQua({ goc: M3, noi: NOI, log: im }).length, 0);
    assert.equal(nhanKetQua({ goc: M3, noi: NOI, thu: true, chiXem: true, log: im })[0].theLay, 1);
    assert.equal(fs.existsSync(path.join(M3, "data-private/the-boi-canh/f.json")), false);

    // --- M3 gói phần đổi: chỉ thẻ sửa sau lần gói trước ---
    ghi(M3, "data-private/the-boi-canh/a.json", the(T(90), "a-m3-sau"), Date.now() + 5 * 60e3);
    while (tem() === dl.tem) execFileSync("sleep", ["0.2"]); // tên gói theo giây
    const dl2 = goiDuLieu({ goc: M3, noi: NOI, log: im });
    assert.equal(dl2.du, false);
    const ds2 = trongTgz(path.join(NOI, "du-lieu", dl2.ten));
    assert.ok(ds2.includes("data-private/the-boi-canh/a.json") && ds2.includes("data-private/nhac-tra-bai/bo-dem.json"));
    assert.ok(!ds2.includes("data-private/the-boi-canh/b.json"));
    assert.equal(dsGoi(path.join(NOI, "du-lieu"), "du-lieu").length, 2);
    assert.equal(moGoi({ goc: M1, noi: NOI, log: im }).duLieu.length, 1);
    assert.equal(doc(M1, "data-private/the-boi-canh/a.json").card.x, "a-m3-sau");
    // gói đầy đủ mới ⇒ dọn các gói trước nó
    goiDuLieu({ goc: M3, noi: NOI, du: true, log: im });
    assert.equal(dsGoi(path.join(NOI, "du-lieu"), "du-lieu").length, 1);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("Gói bị iCloud chép dở (mã băm không khớp) ⇒ bỏ qua lần này, không mở nửa chừng", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tho-quet-")), M3 = path.join(tmp, "m3"), M1 = path.join(tmp, "m1"), NOI = path.join(tmp, "icloud");
  try {
    ghi(M3, "server/server.mjs", "// v1"); ghi(M3, "data-private/the-boi-canh/a.json", { luc: "2026-12-06T00:00:00Z" });
    const ma = goiMa({ goc: M3, noi: NOI, log: im }); goiDuLieu({ goc: M3, noi: NOI, log: im });
    fs.appendFileSync(path.join(NOI, "ma", ma.ten), "dở");
    const mo = moGoi({ goc: M1, noi: NOI, log: im });
    assert.equal(mo.loi.length, 1); assert.equal(fs.existsSync(path.join(M1, "server/server.mjs")), false);
    assert.equal(mo.duLieu.length, 1); // gói dữ liệu vẫn mở được
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
