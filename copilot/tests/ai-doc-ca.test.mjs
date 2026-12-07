// AI đọc cả đoạn chat để phân loại ca (dữ liệu giả, không gọi AI thật).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../server/van-hanh-luat.mjs";
import { docCa, traCa, docKQ, LENH, PHIEN } from "../server/ai-doc-ca.mjs";
import { cheTin } from "../server/che-ten.mjs";

const PL = "377733953001639";
const at = (g) => "2026-12-03T" + g + ":00";
const taoKho = (...cs) => { const k = L.taoKho(); for (const c of cs) L.napHoiThoai(k, { pid: PL, ...c }).coMa = true; return k; };
const hv = (cid, ten, x, a = []) => ({ cid, hv: ten, msgs: [{ at: at("01:00"), w: "Đức Hiếu", x: "thầy xem bài rồi nha", a: [] }, { at: at("02:00"), w: "HV", x, a }] });

test("che tên, SĐT, email, địa chỉ, số tài khoản; giữ nguyên câu chuyện", () => {
  assert.equal(cheTin("Dạ Trần Thị Lan ạ", "Lan Anh"), "Dạ [tên] ạ");
  assert.equal(cheTin("Th ơi xem giúp Hoa với", "Lê Hoa"), "Th ơi xem giúp [tên] với");
  for (const x of ["Trần Văn Bình 12/34 Lê Lợi - Đà Nẵng, 0901234567", "10-12 Hai Bà Trưng, P. Bến Nghé, Tp.HCM", "Mai Lan, 56 Trần Phú, Hà Nội"]) assert.equal(cheTin(x, "X"), "[gửi địa chỉ / số điện thoại]", x);
  assert.equal(cheTin("STK: 1234567 Tên chủ tài khoản: LE VAN A", "X"), "[thông tin chuyển khoản]");
  assert.equal(cheTin("mail e là abc.x@gmail.com", "X"), "mail e là [email]");
  assert.equal(cheTin("Chị tập lâu quá, thầy thông cảm giúp chị nhen", "Trinh Hoàng"), "Chị tập lâu quá, thầy thông cảm giúp chị nhen");
  assert.equal(cheTin("xin chào", "Ya-ku (A)"), "xin chào"); // tên có ký tự lạ không làm hỏng
});

test("chỉ đọc ca cần đọc, không đọc lại khi chưa có tin mới, có tin mới thì kết quả cũ hết hiệu lực", async () => {
  const k = taoKho(hv("a", "An", "Thầy ơi ô 5 bấm ngón nào vậy thầy?"), hv("b", "Bình", "", ["video"]), hv("c", "Khách", "Thầy ơi học phí bao nhiêu?"));
  const so = {};
  const hoi = [];
  const goiAI = async (viec, p) => { hoi.push(p); return { text: 'ok {"loai":"giai-dap","gap":false,"lydo":"Hỏi ngón"}', usd: 0.002 }; };
  const o = { kho: k, cfg: L.MAC_DINH, laHV: (cid) => cid !== "c", goiAI, so, nghi: 1 };
  assert.equal((await docCa(o)).xong, 1); // clip trơn và người không có tag HỌC VIÊN: không hỏi AI
  assert.ok(hoi[0].startsWith(LENH)); assert.match(hoi[0], /HỌC VIÊN: Thầy ơi ô 5[^\n]*\(BẮT ĐẦU CHỜ\)/);
  assert.equal(traCa(so, k.convs.get("a"), L.MAC_DINH).loai, "giai-dap");
  assert.equal((await docCa(o)).tong, 0);
  so.phien = PHIEN - 1; assert.equal(traCa(so, k.convs.get("a"), L.MAC_DINH), null); assert.equal((await docCa(o)).xong, 1); // đổi câu lệnh → đọc lại
  L.napHoiThoai(k, { pid: PL, cid: "a", hv: "An", msgs: [{ at: at("03:00"), w: "HV", x: "Thầy ơi sao chưa ai trả lời em vậy?", a: [] }] });
  assert.equal(traCa(so, k.convs.get("a"), L.MAC_DINH), null);
  assert.equal((await docCa(o)).xong, 1);
});

test("06/12: AI đọc cả ca Page nhỏ đang bị nghi là réo, không đọc ca Page nhỏ thường", async () => {
  const PN = "101519556017748";
  const k = L.taoKho();
  for (const [cid, x] of [["p1", "Em nhắn lâu quá r mà thầy k trả lời th ạ"], ["p2", "Thầy ơi học phí khoá mới bao nhiêu ạ?"]]) L.napHoiThoai(k, { pid: PN, cid, hv: cid, msgs: [{ at: at("01:00"), w: "Đức Hiếu", x: "chào bạn", a: [] }, { at: at("02:00"), w: "HV", x, a: [] }] });
  const so = {};
  const r = await docCa({ kho: k, cfg: L.MAC_DINH, goiAI: async () => ({ text: '{"loai":"giai-dap","gap":true}', usd: 0 }), so, nghi: 1 });
  assert.equal(r.tong, 1); assert.ok(so.ca.p1); assert.equal(so.ca.p2, undefined);
});

test("AI lỗi, hết hạn mức hoặc quá trần tiền trong ngày thì dừng, không làm đứng bản tin", async () => {
  const cs = Array.from({ length: 12 }, (_, i) => hv("x" + i, "HV" + i, "Thầy ơi ô 5 bấm ngón nào vậy thầy?"));
  let n = 0;
  const r = await docCa({ kho: taoKho(...cs), cfg: L.MAC_DINH, goiAI: async () => { n++; throw new Error("429"); }, so: {}, nghi: 1 });
  assert.equal(r.xong, 0); assert.ok(n <= 6, "số lần gọi " + n); assert.match(r.loi, /429/);
  const so = {};
  const r2 = await docCa({ kho: taoKho(...cs), cfg: L.MAC_DINH, goiAI: async () => ({ text: '{"loai":"sales","gap":false}', usd: 1 }), so, tranUsd: 3, nghi: 1 });
  assert.ok(r2.xong >= 3 && r2.xong <= 4); assert.ok(r2.con > 0);
  assert.equal(docKQ("không có json"), null); assert.equal(docKQ('{"loai":"bay-ba"}'), null);
});
