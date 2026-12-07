// Kiểm thử luật Cảnh báo vận hành bằng dữ liệu giả (không đọc dữ liệu thật).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../server/van-hanh-luat.mjs";

const NGAY = "2026-11-28";
const t = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return L.mocGio(NGAY, h < 3 ? h + 24 : h) + m * 60e3; };
const iso = (ms) => new Date(ms).toISOString().slice(0, 19); // dạng Pancake (UTC, không có Z)
const lich = { [NGAY]: { gio: { "Thành Vinh": [8, 9], "Đức Hiếu": [8, 9, 10, 11] }, check: { 8: "Đức Hiếu" } } };
const kho = (...convs) => { const k = L.taoKho(); for (const c of convs) L.napHoiThoai(k, c); return k; };
const tin = (hhmm, w, x = "", a = []) => ({ at: iso(t(hhmm)), w, x, a });
const PL = "377733953001639";

test("giờ vận hành: 01:30 thuộc ngày hôm trước, giờ 25", () => {
  assert.equal(L.ngayVH(t("01:30")), NGAY);
  assert.equal(L.gioVH(t("01:30")), 25);
  assert.equal(L.hhmm(t("08:05")), "08:05");
});

test("GV im lặng 30 phút trong giờ đăng ký thì báo (30/11: 45 → 30), kèm số tin không tên", () => {
  const k = kho(
    { pid: PL, cid: "a", hv: "HV A", msgs: [tin("08:20", "Nguyễn Thành Vinh", "dạ thầy chờ bài của mình nhé")] },
    { pid: PL, cid: "b", hv: "HV B", msgs: [tin("08:10", "Đức Hiếu", "ok"), tin("08:40", "PAGE?", "thầy xem rồi nhé")] },
  );
  const cb = L.tinhCanhBao(k, lich, t("09:10"));
  const im = cb.filter((c) => c.loai === "gv-im");
  assert.deepEqual(im.map((c) => c.gv).sort(), ["Thành Vinh", "Đức Hiếu"]);
  assert.match(im.find((c) => c.gv === "Thành Vinh").chiTiet, /Tin cuối lúc 08:20/);
  assert.match(im.find((c) => c.gv === "Đức Hiếu").chiTiet, /1 tin không hiện tên/);
  assert.equal(L.tinhCanhBao(k, lich, t("08:45")).filter((c) => c.loai === "gv-im" && c.gv === "Thành Vinh").length, 0); // mới 25 phút
});

test("Ghi chú (check trình độ) cũng tính là có hoạt động", () => {
  const k = kho({ pid: PL, cid: "a", hv: "HV A", msgs: [], notes: [{ at: iso(t("08:50")), by: "Nguyễn Thành Vinh", x: "Nhận xét ".repeat(40) }] });
  assert.equal(L.tinhCanhBao(k, lich, t("09:15")).filter((c) => c.gv === "Thành Vinh").length, 0); // ghi chú 08:50, mới 25 phút
});

test("HV gửi clip chờ quá 60 phút trong giờ có người trực thì báo; tin cảm ơn thì không", () => {
  const k = kho(
    { pid: PL, cid: "c", hv: "HV clip", msgs: [tin("07:00", "Đức Hiếu", "bài sau nhé"), tin("08:05", "HV", "", ["video"])] },
    { pid: PL, cid: "d", hv: "HV cảm ơn", msgs: [tin("07:00", "Đức Hiếu", "sửa bài…"), tin("08:05", "HV", "Em cảm ơn thầy, em sẽ tập rồi gửi thầy nhé!")] },
  );
  const cb = L.tinhCanhBao(k, lich, t("09:10"));
  assert.ok(cb.some((c) => c.loai === "hv-cho" && c.hv === "HV clip"));
  assert.ok(!cb.some((c) => c.hv === "HV cảm ơn"));
});

test("Khách mới hỏi đăng ký gom vào thẻ Sales; HV réo thì báo gấp", () => {
  const k = kho(
    { pid: PL, cid: "e", hv: "Khách", msgs: [tin("08:00", "HV", "Cho mình hỏi khóa đồng hành là gì ạ?")] },
    { pid: PL, cid: "f", hv: "HV réo", msgs: [tin("07:30", "Đức Hiếu", "sửa bài nhé"), tin("08:30", "HV", "", ["video"]), tin("08:50", "HV", "thầy ơi đâu rồi ạ")] },
  );
  const cb = L.tinhCanhBao(k, lich, t("09:10"));
  assert.ok(cb.find((c) => c.loai === "sales-cho").ds.some((x) => x.hv === "Khách"));
  assert.equal(cb.find((c) => c.hv === "HV réo").muc, "gap");
});

test("04/12: 'thầy ơi còn chương trình…' là câu hỏi của Sales, không phải réo; 'thầy ơi còn đó không' vẫn là réo", () => {
  const k = kho(
    { pid: PL, cid: "g1", hv: "HV hỏi chương trình", msgs: [tin("07:30", "Đức Hiếu", "sửa bài nhé"), tin("08:20", "HV", "Thầy ơi còn chương trình này nữa không thầy", ["replied_message"])] },
    { pid: PL, cid: "g2", hv: "HV réo thật", msgs: [tin("07:30", "Đức Hiếu", "sửa bài nhé"), tin("08:30", "HV", "", ["video"]), tin("08:50", "HV", "thầy ơi còn đó không ạ")] },
    { pid: PL, cid: "g3", hv: "HV hỏi sale", msgs: [tin("07:30", "Đức Hiếu", "sửa bài nhé"), tin("08:20", "HV", "thầy ơi còn sale ko ạ")] },
  );
  const cb = L.tinhCanhBao(k, lich, t("09:10"));
  assert.ok(!cb.some((c) => c.loai === "gap" && /hỏi/.test(c.hv)));                       // không còn bị xếp gấp
  const sales = cb.find((c) => c.loai === "sales-cho").ds.map((x) => x.hv);
  assert.ok(sales.includes("HV hỏi chương trình") && sales.includes("HV hỏi sale"));       // vẫn được nhắc, ở thẻ Sales
  assert.equal(cb.find((c) => c.hv === "HV réo thật").muc, "gap");
  const cho = (x, a = []) => L.phanTichCho([...kho({ pid: PL, cid: "z", hv: "Z", msgs: [tin("07:30", "Đức Hiếu", "sửa bài nhé"), tin("08:20", "HV", x, a)] }).convs.values()][0], L.MAC_DINH);
  assert.equal(cho("thầy ơi đâu rồi").reo, true);
  assert.equal(cho("thầy ơi còn thức ko").reo, true);
  assert.equal(cho("thầy ơi còn khoá đồng hành là như nào thầy nhỉ để em tham khảo").reo, false);
  assert.equal(cho("dạ em còn tập bài cũ thầy ạ"), null);                                    // "còn" không kèm "không": không thành câu hỏi
  assert.equal(cho("Dạ em cảm ơn thầy. Em đánh một lúc là chỉ còn lại phản xạ tay thôi chứ mắt cũng nhìn k kịp nữa luôn thầy"), null); // "k" giữa câu: vẫn là tin cảm ơn
  assert.equal(cho("Hic, còn ưu đãi ko ạ").sales, true);
});

test("Tin trôi: đã có người xem sau tin HV, hoặc mất dấu chưa đọc, 20 phút chưa ai trả lời", () => {
  const xem = (hhmm, unread) => ({ seen: unread === 0, unread, luc: iso(t("09:30")), rsu: [{ n: "Nguyễn Thành Vinh", at: iso(t(hhmm)) }] });
  const k = kho(
    { pid: PL, cid: "t1", hv: "Mất dấu", tt: xem("08:30", 0), msgs: [tin("07:00", "Đức Hiếu", "sửa bài"), tin("08:20", "HV", "Thầy cho em hỏi ô 5 đàn ngón mấy ạ?")] },
    { pid: PL, cid: "t2", hv: "Còn dấu", tt: xem("08:30", 2), msgs: [tin("07:00", "Đức Hiếu", "sửa bài"), tin("08:20", "HV", "Thầy cho em hỏi ô 6 đàn ngón mấy ạ?")] },
    { pid: PL, cid: "t3", hv: "Xem trước tin", tt: xem("08:00", 2), msgs: [tin("07:00", "Đức Hiếu", "sửa bài"), tin("08:20", "HV", "Thầy cho em hỏi ô 7 đàn ngón mấy ạ?")] },
  );
  const cb = L.tinhCanhBao(k, lich, t("09:00"));
  const troi = Object.fromEntries(cb.filter((c) => c.loai === "tin-troi").map((c) => [c.hv, c]));
  assert.equal(troi["Mất dấu"].muc, "cao");
  assert.match(troi["Mất dấu"].tieuDe, /Thành Vinh đã xem lúc 08:30/);
  assert.equal(troi["Còn dấu"].muc, "vua");
  assert.ok(!troi["Xem trước tin"]); // xem trước khi HV nhắn → chưa phải trôi, xử lý như HV chờ thường
  assert.equal(L.tinhCanhBao(k, lich, t("08:45")).filter((c) => c.loai === "tin-troi").length, 0); // mới 15 phút sau khi xem
});

test("Giờ không ai đăng ký mà có HV chờ thì báo giờ trống", () => {
  const k = kho({ pid: PL, cid: "g", hv: "HV G", msgs: [tin("11:00", "Đức Hiếu", "ok"), tin("12:10", "HV", "Thầy xem giúp em bài này với ạ?")] });
  assert.ok(L.tinhCanhBao(k, lich, t("12:40")).some((c) => c.loai === "gio-trong"));
});

test("Nghi thiếu hẹn: sửa bài không có ngày; có 'hẹn T7' thì không báo", () => {
  const dai = "Thầy xem bài rồi nhé, ô 5 em đàn sai nốt Mi, em tập riêng tay phải 10 lần rồi ghép hai tay lại cho thầy, nhớ giữ cổ tay ngang, đếm nhịp đều. ";
  const k = kho(
    { pid: PL, cid: "h", hv: "Thiếu hẹn", msgs: [tin("08:00", "HV", "", ["video"]), tin("08:20", "Đức Hiếu", dai + "Gửi lại cho thầy nhé")] },
    { pid: PL, cid: "i", hv: "Có hẹn", msgs: [tin("08:00", "HV", "", ["video"]), tin("08:20", "Đức Hiếu", dai + "Thầy hẹn T7 gửi lại nhé")] },
  );
  const hen = L.tinhCanhBao(k, lich, t("09:30")).filter((c) => c.loai === "thieu-hen").map((c) => c.hv);
  assert.deepEqual(hen, ["Thiếu hẹn"]);
});

test("Đọc lịch ca từ CSV sheet: tên viết tắt, giờ, GV phụ trách check; tab sai thì bỏ", () => {
  const W = 30, row = (cells) => { const r = Array(W).fill(""); for (const [c, v] of Object.entries(cells)) r[c] = v; return r; };
  const R = [row({ 0: "THÁNG 11" }), row({ 0: "28/11", 2: "28/11" }), row({ 2: "Huy", 3: "Th.Vinh" })];
  L.GIO_HANG.forEach((h) => R.push(row(h === 8 ? { 2: "x1.0", 14: "Huy" } : h === 21 ? { 3: "x1.5" } : {})));
  const csv = R.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
  const ds = L.docLichCSV(csv, "Tháng 11/2026", L.MAC_DINH);
  assert.deepEqual(ds[NGAY].gio, { "Huy Trần": [8], "Thành Vinh": [21] });
  assert.equal(ds[NGAY].check[8], "Huy Trần");
  assert.deepEqual(L.docLichCSV(csv.replace("THÁNG 11", "THÁNG 2"), "Tháng 11/2026", L.MAC_DINH), {});
});

// 02/12: CSV gviz xoá trắng tên ở cột phần lớn là số (mất Th.Vinh, T.Vinh, Nhiên, Mỹ) → đọc bảng HTML htmlview.
test("Đọc lịch ca từ bảng HTML: có ô gộp, ô freezebar, khối ngày không theo bước 16 cột, bảng tổng hợp không lẫn vào", () => {
  const W = 20;
  const td = (v = "", a = "") => `<td class="s1"${a}>${v}</td>`;
  const tr = (cells) => `<tr><th class="row-headers-background"><div class="row-header-wrapper">1</div></th>${cells}</tr>`;
  // cột 0–1: "THÁNG 12" gộp 2×2; cột 2: freezebar; khối ngày 2/12 bắt đầu ở cột 3 (không phải 2 + 16k)
  const hang = (m, coDau = true) => tr((coDau ? "" : "") + Array.from({ length: W }, (_, c) => (c === 2 ? `<td class="freezebar-cell"></td>` : c < 2 ? "" : td(m[c] ?? ""))).join(""));
  const R = [
    `<tr><th class="row-header freezebar-origin-ltr"></th>${Array.from({ length: W }, () => `<th class="header-shim"></th>`).join("")}</tr>`,
    tr(`<td class="s0" rowspan="2" colspan="2">THÁNG&nbsp;12</td><td class="freezebar-cell"></td>${td("WED", ' colspan="12"')}${Array.from({ length: W - 15 }, () => td()).join("")}`),
    tr(`<td class="freezebar-cell"></td>${Array.from({ length: W - 3 }, () => td()).join("")}`),
    tr(td("x") + td() + `<td class="freezebar-cell"></td>` + Array.from({ length: W - 3 }, (_, k) => td(k === 0 ? "2/12" : "")).join("")),
    tr(td() + td() + `<td class="freezebar-cell"></td>` + ["Huy", "Th.Vinh", "Hiếu", "", "Mỹ", "Nhiên", "", "", "", "", "", "", "GV phụ trách", "", "", "", ""].map((v) => td(v)).join("")),
  ];
  L.GIO_HANG.forEach((h, i) => {
    const m = h === 8 ? { 3: "x1.0", 15: "Huy" } : h === 21 ? { 4: "x1.5", 7: "x1.0", 8: "<div class=\"softmerge-inner\">x1.0</div>" } : h == null ? { 5: "x" } : {};
    R.push(tr(td() + td() + `<td class="freezebar-cell"></td>` + Array.from({ length: W - 3 }, (_, k) => td(m[k + 3] ?? "")).join("")));
  });
  // bảng tổng hợp kiểu "Sáng/Trưa…" có ô 2/12 nhưng tên xếp dọc → không được coi là khối lịch
  R.push(tr(td() + td() + `<td class="freezebar-cell"></td>` + td("2/12") + Array.from({ length: W - 4 }, () => td()).join("")));
  R.push(tr(td() + td() + `<td class="freezebar-cell"></td>` + td("Huy") + td("9") + Array.from({ length: W - 5 }, () => td()).join("")));
  const html = `<table class="waffle">${R.join("")}</table>`;
  const ds = L.docLichHTML(html, "Tháng 12/2026", L.MAC_DINH);
  assert.deepEqual(Object.keys(ds), ["2026-12-02"]);
  assert.deepEqual(ds["2026-12-02"].gio, { "Huy Trần": [8], "Thành Vinh": [21], "Ngọc Mỹ": [21], "Xuân Nhiên": [21] });
  assert.equal(ds["2026-12-02"].check[8], "Huy Trần");
  assert.deepEqual(ds["2026-12-02"].tenLa, []);
  assert.deepEqual(L.docLichHTML(html, "Tháng 11/2026", L.MAC_DINH), {}); // trang của tab khác
});
