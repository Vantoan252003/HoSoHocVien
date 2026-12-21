// 12/12/2026: kiểm cú pháp các khối <script> của web Hồ sơ cũ (ho-so-hoc-vien-thu.html) trước khi máy dựng lại web mỗi sáng.
// Lỗi như khai báo trùng tên làm trắng cả trang, nên chặn ở đây.
// 15/12: đưa lên git. Máy đang chạy để web cũ ở demo/ (gốc van-hanh); trên git nó nằm ở ban-goc/demo.
// Không thấy ở chỗ nào thì bỏ qua, có ghi lý do. Phần Đồng hành chỉ kiểm khi máy có script tag Đồng hành.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const co = (p) => fs.existsSync(new URL(p, import.meta.url));
const DEMO = ["../../demo/", "../../ban-goc/demo/"].find((d) => co(d + "ho-so-hoc-vien-thu.html"));
const boWeb = DEMO ? false : "không thấy web Hồ sơ cũ ở demo/ hay ban-goc/demo/";
const boDH = boWeb || (co("../scripts/ho-so/tag-dong-hanh.mjs") ? false : "máy này chưa có script tag Đồng hành");
const doc = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");
const web = () => doc(DEMO + "ho-so-hoc-vien-thu.html");

test("web Hồ sơ: mọi khối script đọc được, không trùng tên khai báo", { skip: boWeb }, () => {
  const khoi = [...web().matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(khoi.length > 0);
  khoi.forEach((k, i) => assert.doesNotThrow(() => new vm.Script(k, { filename: `script-${i + 1}` }), `khối script ${i + 1}`));
});

test("web Hồ sơ: có huy hiệu Đồng Hành và đọc danh sách đã duyệt", { skip: boDH }, () => {
  const s = web();
  for (const k of ["const NGAY_DH=dn(2027,1,1)", "NAP.dh", "huyHieuDH(p)", 'data-v="dh"', ".dh-huy{"]) assert.ok(s.includes(k), k);
  assert.match(doc(DEMO + "nap-ho-so-that.py"), /dong-hanh', 'duoc-len\.json'/);
});

test("lượt đồng bộ sáng chạy máy lấy tag Đồng hành sau tiến độ bài, web đọc lại dong-hanh.json", { skip: boDH }, () => {
  const db = doc("../server/dong-bo-ho-so.mjs");
  assert.match(db, /docTagDHNen\(log\); \}\);\n\}/, "gọi sau tiến độ bài");
  assert.match(db, /"copilot\/scripts\/ho-so\/tag-dong-hanh\.mjs", "--tu-icloud"/);
  const s = web();
  assert.ok(s.includes("fetch('dong-hanh.json?'") && s.includes("ghTai();dhTai();"));
});
