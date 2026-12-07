// 02/12: bản C trong khung Trợ lý (bối cảnh từ chat, kiểm hình thức, ca mẫu không lấy ca giữ kín). Tin nhắn mẫu là chữ bịa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { kiemTra, ngayHen, boiCanhVietC, promptVietC } from "../server/prompts.mjs";
import { chonCaMau, maKhongLamMau, DA_TRICH_SO_GIONG, GIONG, GIONG_MOI, VIET_TAT_MOI } from "../server/ref-sua-bai.mjs";

const card = { xung_ho: { cap: "em – thầy" } };
const sai = (kq) => kq.filter(([ok]) => !ok).map(([, t]) => t);

test("kiểm hình thức: hẹn kiểu thầy hay nhắn (T5, CN) được tính là có hẹn", () => {
  const h = ngayHen(3);
  const tat = h.thu === "Chủ nhật" ? "CN" : "T" + h.thu.slice(-1);
  const kq = kiemTra(["em ơi thầy xem clip rồi nè", "ô 5 em chạy nhịp nha", `${tat} gửi thầy đc hông nè ^^`], card, 3, { ban: "C" });
  assert.deepEqual(sai(kq), []);
  // viết tắt "e" vẫn là gọi đúng "em"; gọi "chị" thì vẫn báo sai
  assert.deepEqual(sai(kiemTra(["ko sao đâu e nè", "ô 5 e chạy nhịp nha", `${tat} gửi thầy nha`], card, 3, { ban: "C" })), []);
  assert.ok(sai(kiemTra(["chị ơi", "ô 5 chạy nhịp nha", `${tat} gửi thầy nha`], card, 3, { ban: "C" })).includes("Gọi đúng “em”"));
  // dính số liền sau (vd "T50") thì không phải là hẹn
  assert.ok(sai(kiemTra(["em ơi", "tập 2 tay nha", `bài ${tat}0 nè`], card, 3, { ban: "C" })).some((t) => t.startsWith("Có hẹn")));
});

// Gộp vào kho 07/12: bản A theo bên thầy (22/11, sổ giọng bản C viết 4–9 bong bóng) ⇒ 2–9 thay cho 2–5.
test("kiểm hình thức: bản A giữ 2–9 bong bóng, bản C cho 3–10", () => {
  const h = ngayHen(2);
  const bb = (n) => [...Array(n - 1).keys()].map((i) => `em ơi ý số ${i + 1} nè`).concat(`hẹn em ${h.thu} nhen`);
  assert.deepEqual(sai(kiemTra(bb(7), card, 2)), []);
  assert.ok(sai(kiemTra(bb(10), card, 2)).includes("Từ 2 đến 9 bong bóng"));
  assert.deepEqual(sai(kiemTra(bb(7), card, 2, { ban: "C+" })), []);
  assert.ok(sai(kiemTra(bb(11), card, 2, { ban: "C" })).includes("Từ 3 đến 10 bong bóng"));
});

test("kiểm hình thức: số lần tập có trong Ghi chú GV là của GV; tự thêm số hoặc hứa thì báo", () => {
  const h = ngayHen(1);
  const bb = [`em tập chậm 20 lần đúng rồi gửi thầy nha`, "khúc này em ráng thêm chút", `hẹn em ${h.thu} nhen`];
  assert.ok(sai(kiemTra(bb, card, 1, { ban: "C" })).includes("Không bịa số lần tập, tốc độ"));
  assert.deepEqual(sai(kiemTra(bb, card, 1, { ban: "C", ghiChuGV: "ô 3 tay trái, tập chậm 20 lần đúng" })), []);
  assert.ok(sai(kiemTra([...bb.slice(1), "thầy hứa em sẽ hết lỗi"], card, 1, { ban: "C" })).includes("Không hứa vượt thẩm quyền"));
});

test("bối cảnh bản C: lấy khối học viên cuối, bỏ lời thầy đã trả lời sau khối đó", () => {
  const m = (t, vai, text, clip = false) => ({ t, vai, text, clip });
  const list = [
    m("20/11/2026 20:00", "hv", "", true), m("20/11/2026 20:01", "hv", "thầy xem giúp em ạ"),
    m("21/11/2026 09:00", "gv", "ô 3 em sai nốt Fa# nha"), m("21/11/2026 09:01", "gv", "hẹn em T4 nhen"),
    m("25/11/2026 21:00", "hv", "", true), m("25/11/2026 21:00", "hv", "em tập hơi ít tuần này"),
    m("26/11/2026 10:00", "gv", "LỜI THẦY THẬT KHÔNG ĐƯỢC LỘ"),
  ];
  const homNay = Date.UTC(2026, 11, 2);
  const saved = { card: { can_luu_y: { noi_dung: "em vừa ốm dậy", goi_y: "hỏi thăm trước", da_qua: false } },
    suCoCu: [{ ngay: "28/11/2026", loai: "Lỗi truy cập tài liệu/video", tom_tat: "không mở được video bài 3", tinh_trang: "Chưa rõ đã xử lý" },
      { ngay: "01/09/2026", loai: "Chờ phản hồi lâu", tom_tat: "chuyện cũ", tinh_trang: "Chưa rõ đã xử lý" }] };
  const bc = boiCanhVietC(list, saved, homNay);
  assert.match(bc.lanTruoc, /^\(21\/11\/2026\) ô 3 em sai nốt Fa# nha \/ hẹn em T4 nhen/);
  assert.equal(bc.hvVuaNhan, "[clip] / em tập hơi ít tuần này");
  assert.ok(!JSON.stringify(bc).includes("KHÔNG ĐƯỢC LỘ"));
  assert.ok(!bc.tinGanDay.includes("em tập hơi ít")); // tin gần đây là phần TRƯỚC lượt đang trả lời
  assert.match(bc.luuY, /em vừa ốm dậy · nên: hỏi thăm trước/);
  assert.match(bc.luuY, /không mở được video bài 3/);
  assert.ok(!bc.luuY.includes("chuyện cũ")); // sự cố quá 30 ngày không đưa vào
});

test("câu lệnh bản C+: dùng sổ giọng mới và luật viết tắt mới", () => {
  assert.notEqual(GIONG, GIONG_MOI);
  assert.match(GIONG_MOI, /Viết tắt vừa đủ/);
  const p = promptVietC(card, { flow: 0, hen: 3, ghiChuGV: "ô 5 chạy nhịp" }, {}, { giong: GIONG_MOI, vietTat: VIET_TAT_MOI });
  assert.ok(p.includes(VIET_TAT_MOI) && !p.includes("Viết tắt nhẹ (e, ko, đc)"));
  assert.ok(promptVietC(card, { flow: 0, hen: 3, ghiChuGV: "x" }, {}, { giong: GIONG }).includes("Viết tắt nhẹ (e, ko, đc)"));
});

const coDuLieu = existsSync(new URL("../data-private/ref-sua-bai/ca", import.meta.url));
test("ca mẫu không bao giờ lấy ca giữ kín vòng 1, ca chấm mù vòng 2, ca đã trích trong sổ giọng", { skip: !coDuLieu && "máy này không có data-private" }, () => {
  const cam = maKhongLamMau();
  assert.ok(cam.size >= 24 + DA_TRICH_SO_GIONG.length - 2, `chỉ có ${cam.size} mã bị loại`); // 12 giữ kín + 12 vòng 2 + ca đã trích
  const ghi = ["ô 5 chạy nhịp, đếm to", "ngón 2 gãy, form tay", "sai nốt Fa#", "pedal nhấn trễ", "ghép tay chưa khớp", "khựng ở ô 9", ""];
  for (const flow of [0, 1, 2]) for (const cap of ["em – thầy", "chị – thầy", "cô – thầy", "mẹ – thầy · nói về “bé”"]) for (const loiText of ghi) {
    const ds = chonCaMau({ flow, loiText, cap }, { soMinh: 1, soDung: 1 });
    assert.equal(ds.length, 2);
    for (const c of ds) assert.ok(!cam.has(c.id), `${c.id} là ca không được làm mẫu`);
  }
});
