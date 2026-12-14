// 12/12/2026 thầy: luật gói ở một file chung copilot/data/luat-goi.json.
// Bài này kiểm mọi bản chép còn lại (chỗ chưa đọc được file chung) vẫn khớp file chung,
// và những chỗ đã chuyển sang đọc file chung không viết cứng lại bảng gói.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// Web Hồ sơ bản cũ và script dựng nằm ở demo/ (gốc kho). Máy không có thư mục đó thì bỏ qua, có ghi lý do.
const boWeb = fs.existsSync(new URL("../../demo/ho-so-hoc-vien-thu.html", import.meta.url)) ? false : "chưa có thư mục demo/ ở gốc kho (trên git nằm ở ban-goc/demo)";
const doc = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");
const LUAT = JSON.parse(doc("../data/luat-goi.json"));
const GOI = LUAT.goi;
const TUAN = Object.fromEntries(Object.entries(GOI).map(([g, x]) => [g, (x.ngay + x.fp) / 7]));
const NGAY = Object.fromEntries(Object.entries(GOI).map(([g, x]) => [g, x.ngay + x.fp]));
// Đọc một hằng số dạng { "20W": 24, ... } hay {'20W':24,...} trong mã nguồn
const docBang = (s, ten) => {
  const m = s.match(new RegExp(`const ${ten}\\s*=\\s*(\\{[^;]*?\\});`));
  assert.ok(m, `không thấy ${ten}`);
  return Function(`return (${m[1]})`)();
};

test("file chung đủ trường cho mỗi gói", () => {
  assert.ok(GOI[LUAT.goi_mac_dinh], "gói mặc định phải có trong danh sách");
  for (const [g, x] of Object.entries(GOI)) {
    for (const k of ["ten", "dong", "ngay", "fp", "bl"]) assert.ok(k in x, `${g} thiếu ${k}`);
    assert.ok(Number.isInteger(TUAN[g]), `${g}: (ngay + fp) phải chia hết cho 7`);
  }
  // Giữ đúng số đang chạy (tài liệu san-pham-moi.md, bảng Gói thời gian)
  assert.deepEqual(NGAY, { "20W": 168, "12W": 98, "8W": 56 });
});

test("web Hồ sơ: bản dự phòng khớp file chung", { skip: boWeb }, () => {
  const s = doc("../../demo/ho-so-hoc-vien-thu.html");
  const m = s.match(/const LUAT_GOI=window\.LUAT_GOI\|\|(\{.*?\}\}\});/);
  assert.ok(m, "không thấy bản dự phòng LUAT_GOI");
  const du = Function(`return (${m[1]})`)();
  assert.equal(du.goi_mac_dinh, LUAT.goi_mac_dinh);
  assert.deepEqual(du.goi, GOI);
  assert.ok(!/const GOI=\{'20W'/.test(s), "web lại viết cứng bảng gói");
});

test("dựng web nhúng luật gói", { skip: boWeb }, () => {
  const s = doc("../../demo/nap-ho-so-that.py");
  assert.match(s, /window\.LUAT_GOI=/);
  assert.match(s, /luat-goi\.json/);
});

test("xuat-the-hv.py và gia-han-pancake.mjs đọc file chung", () => {
  for (const p of [...(boWeb ? [] : ["../../demo/xuat-the-hv.py"]), "../scripts/ho-so/gia-han-pancake.mjs"]) {
    const s = doc(p);
    assert.match(s, /luat-goi\.(json|mjs)/, p);
    assert.ok(!/["']20W["']\s*:\s*\{\s*["']?ngay/.test(s), `${p} lại viết cứng bảng gói`);
  }
});

test("bản chép chưa chuyển vẫn khớp: tiện ích PACKAGE_DAYS", () => {
  assert.deepEqual(docBang(doc("../extension/content/shared/constants.js"), "PACKAGE_DAYS"), NGAY);
});

test("máy chủ đọc số tuần từ file chung", async () => {
  const { TUAN_GOI } = await import("../lib/luat-goi.mjs");
  assert.deepEqual(TUAN_GOI, TUAN);
  for (const p of ["../server/viec-cskh.mjs", "../server/phieu-danh-gia.mjs"]) {
    const s = doc(p);
    assert.match(s, /import \{ TUAN_GOI \} from "\.\.\/lib\/luat-goi\.mjs"/, p);
    assert.ok(!/const TUAN_GOI\s*=/.test(s), `${p} lại viết cứng TUAN_GOI`);
  }
});
