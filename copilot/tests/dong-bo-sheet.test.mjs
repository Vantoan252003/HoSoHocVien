// Kiểm phần BÁO LỖI ĐỒNG BỘ 3 SHEET (Hồ sơ, Đăng ký ca, Sales LEGATO) — 06/12/2026. Chạy: npm test
// Lý do: Hồ sơ đứng từ 02/12, ca từ 28/11 mà không ai biết, vì lý do tải hỏng chỉ nằm trong bộ nhớ tiện ích.
// Mã thật server/dong-bo-ho-so.mjs chạy trong hộp cát (không đụng data-private thật); phần tiện ích và web kiểm trên mã nguồn.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { hopCat, COPILOT } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/dong-bo-ho-so.mjs"]);
const M = await H.nap("server/dong-bo-ho-so.mjs");
after(() => H.don());

const GIO = 3600e3, BAY = Date.parse("2026-12-06T12:00:00Z"); // 19:00 giờ Việt Nam
const iso = (gioTruoc) => new Date(BAY - gioTruoc * GIO).toISOString();
const tot = { lanCuoi: iso(2), ca: { lanCuoi: iso(2) }, sales: { lanCuoi: iso(1) } };

test("Cả 3 sheet mới đồng bộ ⇒ không cảnh báo gì", () => {
  assert.deepEqual(M.canhDongBo(tot, BAY), []);
});

test("Quá 26 giờ chưa đồng bộ mà tiện ích không báo gì ⇒ vẫn cảnh báo, nói rõ từ lúc nào và nghi Chrome không mở", () => {
  const c = M.canhDongBo({ ...tot, lanCuoi: "2026-12-02T13:28:00Z" }, BAY);
  assert.deepEqual(c.map((x) => x.k), ["hoSo"]);
  assert.equal(c[0].txt, "Sheet Hồ sơ chưa đồng bộ được từ 20:28 02/12: tiện ích Trợ lý chưa thử tải (Chrome trên máy chủ có đang mở không?).");
});

test("Tiện ích báo tải hỏng SAU lần tốt cuối ⇒ cảnh báo kèm lý do; lỗi cũ hơn lần tốt cuối thì bỏ qua", () => {
  const c = M.canhDongBo({ ...tot, tai: { luc: iso(0.5), hoSo: "Google đòi đăng nhập", ca: null, sales: null } }, BAY);
  assert.deepEqual(c.map((x) => x.txt), ["Sheet Hồ sơ chưa đồng bộ được từ 17:00 06/12: Google đòi đăng nhập."]);
  assert.deepEqual(M.canhDongBo({ ...tot, tai: { luc: iso(3), hoSo: "mất mạng khi tải" } }, BAY), []);
  // máy chủ nhận file nhưng dựng lại lỗi (vd Sales) ⇒ cũng hiện
  const s = M.canhDongBo({ ...tot, sales: { lanCuoi: iso(5), loi: "nap-don-sales.py lỗi: x", loiTu: iso(0.2) } }, BAY);
  assert.deepEqual(s.map((x) => x.k), ["sales"]);
});

test("Tiện ích báo về ⇒ máy chủ ghi log, giữ lý do (không giữ dữ liệu sheet), ghi cảnh báo vào dong-bo.json cho web Hồ sơ", () => {
  const log = [];
  const r = M.ghiTaiSheet({ hoSo: "Google trả mã 403 (không có quyền tải)", ca: "mất mạng khi tải", sales: null, rac: "x".repeat(50) }, "tự động", (s) => log.push(s));
  assert.equal(r.ok, true);
  assert.deepEqual(log, ["tải sheet (tự động) hỏng: Hồ sơ — Google trả mã 403 (không có quyền tải); Đăng ký ca — mất mạng khi tải"]);
  const f = H.doc("ho-so-hoc-vien/dong-bo.json");
  assert.deepEqual(Object.keys(f.tai).sort(), ["ai", "ca", "hoSo", "luc", "sales"]);
  assert.ok(f.canh.some((x) => x.k === "hoSo" && /403/.test(x.txt)));
  assert.ok(M.trangThaiDongBo().canh.some((x) => x.k === "ca" && /mất mạng/.test(x.txt)));
  const log2 = []; M.ghiTaiSheet({ hoSo: null, ca: null, sales: null }, "tự động", (s) => log2.push(s));
  assert.deepEqual(log2, []); // tải được cả 3 thì không thêm dòng log (dòng "đồng bộ …" của từng sheet đã có)
});

// Bản 0.6: phần đồng bộ nằm ở extension/background/sheet-sync.js (syncSheets, keepAwake) và extension/content/profile-bridge/sheet-sync.js.
const BG = fs.readFileSync(path.join(COPILOT, "extension/background/sheet-sync.js"), "utf8");
test("Tiện ích: báo lý do về máy chủ sau mỗi lần tải, chỉ gửi lý do; không đặt lại hẹn giờ 30 phút mỗi lần thức dậy; tải treo tự ngắt", () => {
  const i = BG.indexOf("/api/ho-so/tai-sheet"), bao = BG.slice(i, BG.indexOf("});", i));
  assert.ok(i > 0); assert.match(bao, /hoSo: profiles \? null : failureReasons/);
  assert.doesNotMatch(bao, /body:\s*(profiles|shifts|sales)\b|arrayBuffer|:\s*(profiles|shifts|sales)\s*,/);
  assert.doesNotMatch(BG, /^chrome\.alarms\.create\(/m); // tạo thẳng ở đầu tệp = đặt lại đồng hồ mỗi lần Chrome bật lại tiện ích
  assert.match(BG, /chrome\.alarms\.get\(ALARM_NAME\)\.then\(\(alarm\) => \{\s*if \(!alarm\) chrome\.alarms\.create/);
  assert.match(BG, /onInstalled\.addListener/);
  assert.match(BG, /new AbortController\(\);\s*const timeoutId = setTimeout\(\(\) => controller\.abort\(\), DOWNLOAD_TIMEOUT_MS\)/);
});

test("Lý do thật (06/12): Chrome tắt tiện ích sau 30 giây im lúc chờ máy chủ đọc Sales ⇒ Hồ sơ, ca không được gửi. Giữ thức suốt lượt tải", () => {
  const ham = BG.slice(BG.indexOf("async function syncSheets"), BG.indexOf("async function syncIfDue"));
  assert.match(ham, /const release = keepAwake\(\)/);
  assert.match(ham, /finally \{[^}]*release\(\)/);
  assert.match(BG, /setInterval\(\(\) => chrome\.runtime\.getPlatformInfo/);
  // còn ca gửi sau thì Sales không được kích dựng lại (dựng lại làm máy chủ bận ⇒ từ chối file ca)
  assert.match(ham, /"\/api\/sales\/dong-bo", sales, who, \{ "X-Con-Ho-So": profiles \|\| shifts \? "1" : "0" \}/);
});

test("Dòng đỏ chỉ cho quản lý: khung Trợ lý", () => {
  const CT = fs.readFileSync(path.join(COPILOT, "extension/content/profile-bridge/sheet-sync.js"), "utf8");
  assert.match(CT, /if \(!isManager\(\) \|\| !syncWarnings\.length\) return "";/);
});

// Web Hồ sơ bản cũ và script dựng nằm ở demo/ (gốc kho). Máy không có thư mục đó thì bỏ qua, có ghi lý do.
const boWeb = fs.existsSync(path.join(COPILOT, "..", "demo/ho-so-hoc-vien-thu.html")) ? false : "chưa có thư mục demo/ ở gốc kho (trên git nằm ở ban-goc/demo)";
test("Dòng đỏ chỉ cho quản lý: web Hồ sơ", { skip: boWeb }, () => {
  const WEB = fs.readFileSync(path.join(COPILOT, "..", "demo/ho-so-hoc-vien-thu.html"), "utf8");
  assert.match(WEB, /fetch\('dong-bo\.json'[\s\S]{0,120}S\.vai==='ql'\?\(j\.canh/);
});

test("13/12: mỗi lần dựng hồ sơ đều nối lại mã khoá ↔ hội thoại Pancake trước, lỗi thì ghi log (không im lặng)", async () => {
  const src = fs.readFileSync(new URL("../server/dong-bo-ho-so.mjs", import.meta.url), "utf8");
  const nap = [...src.matchAll(/demo\/nap-ho-so-that\.py/g)].map((m) => m.index);
  assert.ok(nap.length >= 2);
  for (const i of nap) assert.ok(src.slice(Math.max(0, i - 120), i).includes("await noiPancake(log);"), "thiếu bước nối trước nap-ho-so-that.py");
  assert.match(src, /catch \(e\) \{ \(log \|\| console\.error\)\(`nối hồ sơ ↔ hội thoại Pancake: LỖI/);
  if (!boWeb) assert.ok(fs.existsSync(new URL("../../demo/noi-pancake-ho-so.py", import.meta.url)), "thiếu demo/noi-pancake-ho-so.py");
});
