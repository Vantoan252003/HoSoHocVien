// 19/12 BÍ THƯ: phần chạy thư nghiệm thu GV (scripts/nghiem-thu-gv.mjs). Sổ cái giả, tên giả; không dữ liệu thật.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import { join } from "node:path";
import zlib from "node:zlib";
import * as NT from "../scripts/nghiem-thu-gv.mjs";

const GOC = fs.mkdtempSync(join(os.tmpdir(), "nghiem-thu-gv-"));
after(() => fs.rmSync(GOC, { recursive: true, force: true }));
process.on("exit", () => fs.rmSync(GOC, { recursive: true, force: true }));

// ---- dựng .xlsx giả (zip tự viết: deflate, có cả sharedStrings lẫn inlineStr, ô công thức không lưu kết quả) ----
function zip(tep) {
  const dau = [], giua = []; let p = 0;
  for (const [ten, chu] of Object.entries(tep)) {
    const raw = Buffer.from(chu, "utf8"), nen = zlib.deflateRawSync(raw), t = Buffer.from(ten);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(nen.length, 18);
    h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(t.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(nen.length, 20);
    c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(t.length, 28); c.writeUInt32LE(p, 42);
    dau.push(h, t, nen); giua.push(c, t); p += 30 + t.length + nen.length;
  }
  const g = Buffer.concat(giua), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(giua.length / 2, 8); e.writeUInt16LE(giua.length / 2, 10);
  e.writeUInt32LE(g.length, 12); e.writeUInt32LE(p, 16);
  return Buffer.concat([...dau, g, e]);
}
const xmlEsc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const COT = "ABCDEFGHIJKLMNOPQRSTU";
function sheet(rows) {
  return `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((r, i) =>
    `<row r="${i + 1}">${r.map((v, j) => {
      const ref = COT[j] + (i + 1);
      if (v === null) return "";
      if (typeof v === "object") return `<c r="${ref}"><f>${xmlEsc(v.f)}</f></c>`; // công thức, không lưu kết quả
      if (typeof v === "number") return `<c r="${ref}"><v>${v}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
    }).join("")}</row>`).join("")}</sheetData></worksheet>`;
}
const H5 = ["Ngày", "Giáo viên", "WU sáng", "WU trưa", "WU chiều", "WU tối", "WU khuya", "WU chưa phân ca", "TỔNG WU",
  "Giờ sáng", "Giờ trưa", "Giờ chiều", "Giờ tối", "Giờ khuya", "TỔNG GIỜ"];
const HC = ["STT", "Ngày", "Giáo viên", "Ca", "Học viên", "Nhóm tác vụ", "WU", "QAQC", "Lời GV", "Ghi chú / chứng cứ", "File nguồn"];
function soCai(ngay, { them = "" } = {}) {
  const wu = [["BẢNG WU 5 CA"], ["ghi chú"], H5,
    [ngay, "GV Một", 3, 0, 0, 1.1, 0, 0, { f: "SUM(C4:H4)" }, 2, 0, 0, 2, 0, { f: "SUM(J4:N4)" }],
    [ngay, "GV Hai", 2, 0, 0, 0, 0, 0, { f: "SUM(C5:H5)" }, 2, 0, 0, 0, 0, { f: "SUM(J5:N5)" }],
    [ngay, "GV Không Ca", 0.1, 0, 0, 0, 0, 0, { f: "SUM(C6:H6)" }, 0, 0, 0, 0, 0, { f: "SUM(J6:N6)" }]];
  const ct = [["SỔ CÁI CHI TIẾT"], ["ghi chú"], HC,
    [1, ngay, "GV Một", "Sáng", "HV A", "Sửa bài", 1, "Đạt", "dòng một\r\ndòng hai <b>" + them, "MÃ=S1; [NHAC]", "AUDIT.xlsx"],
    [2, ngay, "GV Một", "Sáng", "HV B", "Sửa bài", 0, "Không đạt", "tập thêm", "MÃ=S2; [K3, THIEU_FRAMEWORK]", "AUDIT.xlsx"],
    [3, ngay, "GV Một", "Tối", "HV C", "Râu ria", 0.1, "Đạt", "ok", "MÃ=S3", "AUDIT.xlsx"],
    [4, ngay, "GV Hai", "Sáng", "HV D", "Sửa bài", 1, "Đạt", "tốt", "MÃ=S4", "AUDIT.xlsx"]];
  return zip({
    "[Content_Types].xml": "<Types/>",
    "xl/workbook.xml": `<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="WU_5_CA" sheetId="1" r:id="rId1"/><sheet name="SO_CAI_CHI_TIET" sheetId="2" r:id="rId2"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>`,
    "xl/sharedStrings.xml": `<sst><si><t>không dùng</t></si></sst>`,
    "xl/worksheets/sheet1.xml": sheet(wu),
    "xl/worksheets/sheet2.xml": sheet(ct),
  });
}
let lan = 0;
function hop() {
  const d = join(GOC, "lan-" + ++lan), thuMuc = join(d, "so-cai"), ra = join(d, "ra");
  fs.mkdirSync(thuMuc, { recursive: true }); fs.mkdirSync(ra, { recursive: true });
  fs.writeFileSync(join(ra, "bang-ten-gv.json"), JSON.stringify({ "GV Một": { id: "NS91", ten: "GV Một" } }));
  return { thuMuc, ra };
}
const now = new Date("2026-12-19T03:00:00Z");

test("dựng một thư cho mỗi GV có ca; GV không có giờ ca thì không có thư; tên tệp theo bảng nối tên", () => {
  const { thuMuc, ra } = hop();
  fs.writeFileSync(join(thuMuc, "SO_CAI_FINAL_WU_18-12-2026.xlsx"), soCai("18/12/2026"));
  const k = NT.chay({ thuMuc, ra, now });
  assert.deepEqual(k, { ket: "đã dựng", ngay: "2026-12-18", soThu: 2, chuaNoiTen: 1, daGui: 0, guiBat: false });
  assert.deepEqual(fs.readdirSync(join(ra, "2026-12-18")).sort(), ["NS91.html", "chua-noi-gv-hai.html"]);
  const html = fs.readFileSync(join(ra, "2026-12-18", "NS91.html"), "utf8");
  assert.match(html, /Nghiệm thu ngày 18\/12\/2026/);
  assert.match(html, /GV Một · 3 phiên · 1 chưa đạt/);
  assert.match(html, /Ca Sáng: 2 giờ · WU 3 · 2 phiên · 1 chưa đạt/);
  assert.match(html, /Ca Tối: 2 giờ · WU 1\.1 · 1 phiên</, "WU chép nguyên chữ sổ cái");
  assert.match(html, /dòng một\ndòng hai &lt;b&gt;/, "phụ lục nguyên văn, CR LF thành xuống dòng, có thoát ký tự");
  assert.match(html, /\[K3, THIEU_FRAMEWORK\]/);
  assert.match(html, /TỔNG WU<\/dt><dd[^>]*><i>\(ô công thức, tệp không lưu sẵn số\)<\/i>/, "không tự tính tổng");
  assert.doesNotMatch(html, /HV D/, "không lẫn dòng của GV khác");
  assert.match(html, /chờ tài liệu khâu chấm của Dũng/);
});

test("chạy lại khi tệp không đổi thì bỏ qua; bản đính chính (nội dung đổi) thì dựng lại; --ep dựng lại", () => {
  const { thuMuc, ra } = hop(), f = join(thuMuc, "SO_CAI_FINAL_WU_18-12-2026.xlsx");
  fs.writeFileSync(f, soCai("18/12/2026"));
  assert.equal(NT.chay({ thuMuc, ra, now }).ket, "đã dựng");
  assert.deepEqual(NT.chay({ thuMuc, ra, now }), { ket: "không có tệp mới", ngay: "2026-12-18" });
  fs.writeFileSync(f, soCai("18/12/2026", { them: " ĐÍNH CHÍNH" }));
  assert.equal(NT.chay({ thuMuc, ra, now }).ket, "đã dựng");
  assert.match(fs.readFileSync(join(ra, "2026-12-18", "NS91.html"), "utf8"), /ĐÍNH CHÍNH/);
  assert.equal(NT.chay({ thuMuc, ra, now, ep: true }).ket, "đã dựng");
  const nk = fs.readFileSync(join(ra, "nhat-ky.jsonl"), "utf8").trim().split("\n").map((x) => JSON.parse(x));
  assert.equal(nk.length, 3, "lần bỏ qua không ghi nhật ký");
  assert.ok(nk.every((x) => !JSON.stringify(x).includes("GV ")), "nhật ký không có tên");
});

test("lấy sổ cái mới nhất theo ngày trong tên tệp, bỏ tệp khác mẫu tên", () => {
  const { thuMuc, ra } = hop();
  fs.writeFileSync(join(thuMuc, "SO_CAI_FINAL_WU_09-12-2026.xlsx"), soCai("09/12/2026"));
  fs.writeFileSync(join(thuMuc, "SO_CAI_FINAL_WU_30-11-2026.xlsx"), soCai("30/11/2026"));
  fs.writeFileSync(join(thuMuc, "SO_CAI_FINAL_WU_31-12-2026 (1).xlsx"), soCai("31/12/2026"));
  assert.equal(NT.soCaiMoiNhat(thuMuc).ngay, "2026-12-09");
  assert.equal(NT.chay({ thuMuc, ra, now }).ngay, "2026-12-09");
});

test("chưa có sổ cái thì chỉ ghi nhật ký, không dựng", () => {
  const { thuMuc, ra } = hop();
  assert.deepEqual(NT.chay({ thuMuc, ra, now }), { ket: "chưa có sổ cái" });
  assert.deepEqual(fs.readdirSync(ra).sort(), ["bang-ten-gv.json", "nhat-ky.jsonl"]);
});

test("công tắc gửi: thiếu cấu hình là tắt; bật lên cũng chưa gửi vì chưa nối đường gửi", () => {
  const { thuMuc, ra } = hop();
  assert.deepEqual(NT.docCauHinh(ra), { gui: false });
  assert.deepEqual(NT.gui("<html>", NT.docCauHinh(ra)), { gui: false, ly: "công tắc gửi tắt" });
  fs.writeFileSync(join(ra, "cau-hinh.json"), JSON.stringify({ gui: true }));
  assert.deepEqual(NT.gui("<html>", NT.docCauHinh(ra)), { gui: false, ly: "chưa nối đường gửi" });
  fs.writeFileSync(join(thuMuc, "SO_CAI_FINAL_WU_18-12-2026.xlsx"), soCai("18/12/2026"));
  const k = NT.chay({ thuMuc, ra, now });
  assert.equal(k.daGui, 0); assert.equal(k.guiBat, true);
});

test("tệp không phải .xlsx thì báo lỗi, không dựng thư dở", () => {
  const { thuMuc, ra } = hop();
  fs.writeFileSync(join(thuMuc, "SO_CAI_FINAL_WU_18-12-2026.xlsx"), "không phải zip");
  assert.throws(() => NT.chay({ thuMuc, ra, now }), /Không phải tệp \.xlsx/);
  assert.ok(!fs.existsSync(join(ra, "2026-12-18")));
});
