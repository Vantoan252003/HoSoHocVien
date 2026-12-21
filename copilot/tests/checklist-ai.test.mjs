// 15/12 thầy: ca gấp chỉ AI nhận ra. Phần đọc kết quả AI và đoạn chat gửi AI. Tin bịa, không gọi AI thật.
import { test } from "node:test";
import assert from "node:assert/strict";
import { docKQ, doanChat, viecGV, docCa } from "../server/checklist-ai.mjs";

test("đọc kết quả: nhiều loại (hybrid), loại lạ bị bỏ, hỏng thì null", () => {
  assert.deepEqual(docKQ('Đây: {"cac":["sua-bai","tam-su","lung-tung"],"gap":true,"lydo":"giục"}'), { cac: ["sua-bai", "tam-su"], gap: true, lydo: "giục" });
  assert.deepEqual(docKQ('{"loai":"giai-dap","gap":false}'), { cac: ["giai-dap"], gap: false, lydo: "" });
  assert.equal(docKQ('{"cac":["abc"]}'), null); assert.equal(docKQ("không có json"), null);
});

test("việc của GV: bỏ phần Sales và không cần; có clip thì luôn có Sửa bài; chỉ còn Sales thì không giao", () => {
  assert.deepEqual(viecGV({ cac: ["sales", "giai-dap"], gap: false, lydo: "" }, false).cac, ["giai-dap"]);
  assert.deepEqual(viecGV({ cac: ["tam-su"], gap: false, lydo: "" }, true).cac, ["sua-bai", "tam-su"]);
  assert.equal(viecGV({ cac: ["sales"], gap: false, lydo: "" }, false), null);
});

test("đoạn chat gửi AI: che tên, số điện thoại; đánh dấu tin bắt đầu chờ; tách Sales với thầy; tối đa 20 tin", () => {
  const tin = [...Array.from({ length: 25 }, (_, i) => ({ ms: 1000 + i, vai: "gv", nguoi: "Giả Thầy", text: "tin cũ " + i })),
    { ms: 2000, vai: "gv", nguoi: "Giả Bán", text: "khoá đồng hành nha" }, { ms: 3000, vai: "hv", nguoi: "HV", text: "Thầy ơi em là Nguyễn Văn Giả, số 0912345678, sao chưa ai trả lời", clip: true }];
  const s = doanChat(tin, "Nguyễn Văn Giả", 3000, (n) => n === "Giả Bán");
  assert.equal(s.split("\n").length, 20); assert.doesNotMatch(s, /0912345678|Nguyễn Văn Giả/);
  assert.match(s, /SALES: khoá đồng hành/); assert.match(s, /HỌC VIÊN: .*\[video\]\s+\(BẮT ĐẦU CHỜ\)/);
});

test("đọc ca: dừng khi tới trần tiền trong ngày, ghi số lượt và tiền", async () => {
  const so = {}; let goi = 0;
  const r = await docCa({ hang: [1, 2, 3, 4].map((i) => ({ conv: "c" + i, ten: "x", tu: 0, khoa: "k", coClip: false })), layTin: async () => [{ ms: 1, vai: "hv", text: "hỏi" }],
    goiAI: async () => (goi++, { text: '{"cac":["giai-dap"],"gap":false,"lydo":"hỏi"}', usd: 1 }), so, tranUsd: 2, song: 1 });
  assert.equal(goi, 2); assert.equal(so.usd, 2); assert.equal(so.luot, 2); assert.deepEqual(Object.keys(r.kq), ["c1", "c2"]); assert.equal(r.con, 2);
});
