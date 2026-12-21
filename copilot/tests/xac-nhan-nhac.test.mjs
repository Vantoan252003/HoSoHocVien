// Kiểm phần MÁY TỰ XÁC NHẬN việc nhắc của CSKH (04/12/2026). Chạy: npm test
// Mã thật server/xac-nhan-nhac.mjs chạy trong hộp cát: Pancake GIẢ (tin dựng sẵn), AI giả, hồ sơ giả. Không đụng dữ liệu thật.
// Luật thầy 04/12: đợt bảo lưu đánh số (bl0, bl1…) theo THỨ TỰ SHEET, giống web Hồ sơ và Trợ lý; trước đó máy xếp theo ngày nên lệch ở hồ sơ ghi đợt mới trước.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { hopCat, homNay } from "./ho-tro/hop-cat.mjs";

const T = homNay();
const utc = (n) => new Date(n * 864e5 + 3 * 3600e3).toISOString().replace("Z", ""); // 10:00 giờ Việt Nam ngày n
const H = hopCat(["server/xac-nhan-nhac.mjs", "lib/dau-hieu-nhac.mjs"], {
  "server/pancake.mjs": `export const layTinNhan = async () => ({ list: globalThis.__TIN || [] });\n`,
  "lib/ai.mjs": `export const goiAI = async () => { throw new Error("bài kiểm không gọi AI"); };\n`,
});
const M = await H.nap("server/xac-nhan-nhac.mjs");
after(() => H.don());

// Hồ sơ ghi đợt MỚI trước: sheet = [đợt hết hôm qua, đợt hết 60 ngày trước]; máy xếp theo ngày thì đợt hết hôm qua thành "đợt 2".
const THE = { A90001: { bl: [[T - 70, T - 60], [T - 20, T - 1]], blg: [[T - 20, T - 1], [T - 70, T - 60]] }, A90002: { bl: [[T - 20, T - 1]] } };

test("Đợt bảo lưu đánh số theo thứ tự sheet: đợt hết hôm qua là bl0, như web và Trợ lý", async () => {
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the: THE });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", { A90001: { conv: "111_1", page: "LON" }, A90002: { conv: "111_2", page: "LON" } });
  H.ghi("ho-so-hoc-vien/xac-nhan-nhac.json", { ds: {} });
  globalThis.__TIN = [{ vai: "gv", utc: utc(T - 1), text: "Thầy Minh Piano thông báo thời hạn bảo lưu của mình đã kết thúc", nguoi: "CSKH" }];
  await M.chayMot(() => {}, { chiMa: "A90001" });
  const ds = H.doc("ho-so-hoc-vien/xac-nhan-nhac.json").ds;
  assert.deepEqual(Object.keys(ds), ["A90001|bl0"]);
  assert.equal(ds["A90001|bl0"].D, T - 1);
});

test("Dấu cũ gắn nhầm số đợt ⇒ tự chuyển về đúng đợt theo ngày kết thúc; hồ sơ thứ tự sẵn đúng thì không đụng", () => {
  const ds = { "A90001|bl1": { tt: "xanh", D: T - 1 }, "A90002|bl0": { tt: "xanh", D: T - 1 } };
  assert.equal(M.chuanSoDot(ds, THE), 1);
  assert.deepEqual(Object.keys(ds).sort(), ["A90001|bl0", "A90002|bl0"]);
  assert.equal(ds["A90001|bl0"].tt, "xanh");
});

test("Dấu cũ không khớp đợt nào ⇒ bỏ để máy đọc lại; không đè dấu đúng đã có", () => {
  const ds = { "A90001|bl1": { tt: "do", D: T - 5 } };
  M.chuanSoDot(ds, THE);
  assert.deepEqual(ds, {});
  const ds2 = { "A90001|bl1": { tt: "do", D: T - 1 }, "A90001|bl0": { tt: "xanh", D: T - 1 } };
  M.chuanSoDot(ds2, THE);
  assert.deepEqual(ds2, { "A90001|bl0": { tt: "xanh", D: T - 1 } });
});

// 12/12 thầy: học viên tự gửi bài ĐÚNG NGÀY hết bảo lưu ⇒ việc Hết bảo lưu "đã hoàn thành" (vẫn trong danh sách); gửi sớm hơn ⇒ không tính (GV lo huỷ / cắt kỳ).
test("Học viên tự gửi clip đúng ngày hết bảo lưu ⇒ máy đánh dấu đã hoàn thành; gửi sớm hơn ⇒ vẫn chờ CSKH nhắc", async () => {
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the: { A90011: { bl: [[T - 20, T]] }, A90012: { bl: [[T - 20, T]] } } });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", { A90011: { conv: "111_11", page: "LON" }, A90012: { conv: "111_12", page: "LON" } });
  H.ghi("ho-so-hoc-vien/xac-nhan-nhac.json", { ds: {} });
  globalThis.__TIN = [{ vai: "hv", clip: true, utc: utc(T), text: "" }, { vai: "gv", utc: utc(T), text: "ok em", nguoi: "GV" }];
  await M.chayMot(() => {}, { chiMa: "A90011" });
  globalThis.__TIN = [{ vai: "hv", clip: true, utc: utc(T - 3), text: "" }];
  await M.chayMot(() => {}, { chiMa: "A90012" });
  const ds = H.doc("ho-so-hoc-vien/xac-nhan-nhac.json").ds;
  assert.equal(ds["A90011|bl0"].tt, "xanh"); assert.equal(ds["A90011|bl0"].cach, "hv");
  assert.match(ds["A90011|bl0"].ly, /tự gửi bài đúng ngày hết bảo lưu/);
  assert.equal(ds["A90012|bl0"].tt, "cho"); // hôm nay chưa thấy tin nhắc, máy đọc lại
});

// 13/12 thầy chốt: đã gửi CLIP từ ngày bắt đầu học trở đi ⇒ việc Nhắc bắt đầu học tự xong, lý do là clip. Chỉ nhắn tin ⇒ vẫn tồn.
test("Nhắc bắt đầu học: có clip từ ngày bắt đầu ⇒ xong, ghi lý do clip; chỉ nhắn tin hoặc clip gửi trước đó ⇒ vẫn tồn", async () => {
  const d2 = (n) => String(n).padStart(2, "0"), dm = (n) => { const d = new Date(n * 864e5); return `${d2(d.getUTCDate())}/${d2(d.getUTCMonth() + 1)}`; };
  const x = { rd: T - 20, sd: T - 5, ed: T + 60 }, ca = {
    A90021: [{ vai: "hv", clip: true, utc: utc(T - 2), text: "" }, { vai: "hv", clip: true, utc: utc(T - 4), text: "" }, { vai: "gv", utc: utc(T - 4), text: "Em bắt đầu lại từ ô nhịp 3 nha, tay trái nhẹ hơn", nguoi: "GV" }],
    A90022: [{ vai: "hv", utc: utc(T - 3), text: "dạ em cảm ơn thầy" }],
    A90023: [{ vai: "hv", clip: true, utc: utc(T - 6), text: "" }],
    A90024: [{ vai: "hv", clip: true, utc: utc(T - 5), text: "" }],
    A90025: [{ vai: "hv", clip: true, utc: utc(T - 4), text: "" }, { vai: "gv", utc: utc(T - 5), text: "Chúng ta bắt đầu từ video BÀI HỌC 1 nhé", nguoi: "CSKH" }],
    A90026: [{ vai: "gv", clip: true, utc: utc(T - 4), text: "" }],
  };
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the: Object.fromEntries(Object.keys(ca).map((m) => [m, x])) });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", Object.fromEntries(Object.keys(ca).map((m) => [m, { conv: "111_" + m, page: "LON" }])));
  H.ghi("ho-so-hoc-vien/xac-nhan-nhac.json", { ds: {} });
  for (const [m, tin] of Object.entries(ca)) { globalThis.__TIN = tin; await M.chayMot(() => {}, { chiMa: m }); }
  const ds = H.doc("ho-so-hoc-vien/xac-nhan-nhac.json").ds, v = (m) => ds[m + "|hoc"];
  assert.equal(v("A90021").tt, "xanh"); assert.equal(v("A90021").cach, "hv"); assert.equal(v("A90021").nguoi, undefined);
  assert.equal(v("A90021").ly, `Học viên đã gửi clip ngày ${dm(T - 4)}, không cần nhắc`); // clip sớm nhất, dù tin sửa bài có chữ "bắt đầu"
  assert.notEqual(v("A90022").tt, "xanh"); // chỉ nhắn tin
  assert.notEqual(v("A90023").tt, "xanh"); // clip trước ngày bắt đầu
  assert.equal(v("A90024").tt, "xanh"); // đúng ngày bắt đầu
  assert.equal(v("A90025").cach, "mau"); // CSKH đã nhắc bằng câu mẫu thì vẫn ghi là đã nhắc
  assert.notEqual(v("A90026").tt, "xanh"); // clip của nhân viên
});
