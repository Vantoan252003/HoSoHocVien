// 18/12 tối (thầy thử Đức Hiếu không thấy tab Checklist): máy chủ trả lời GV đang trong ca mất ~1 giây, vòng giao tới vài
// giây, vì hỏi "ai đang giữ gì" lục cả sổ mỗi lần. Bản sửa (docMotLan trong server/checklist.mjs) dựng bảng đó MỘT lần
// trong đoạn chỉ đọc. BÍ THƯ: phải chứng minh kết quả giao việc GIỐNG HỆT trước khi sửa, trên bản sao sổ thật, cùng thời
// điểm, cùng danh sách ca; đo thời gian trước và sau.
//
// Bài này nạp HAI bản máy chủ cạnh nhau trong hai hộp cát: bản đang có, và cùng bản đó nhưng tắt bảng dựng sẵn (đúng cách
// chạy trước khi sửa). Cả hai đọc cùng một bản CHÉP của sổ thật (copilot/data-private, chỉ đọc; hộp cát xoá khi xong),
// đồng hồ ghim cùng một mốc, mọi GV được mở Checklist cùng trong ca. So: việc nào ai giữ sau vòng giao, và câu trả lời
// "xem" của từng GV và Quản lý. Hai cảnh: sổ như hiện tại, và trả hết việc về hàng chờ rồi giao lại (như lúc 22:00 vào ca).
// Máy không có sổ thật (máy khác, kho git) thì bài bỏ qua. Bài không in tên hay dữ liệu học viên nào.
import { after, before, mock, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { hopCat, COPILOT } from "./ho-tro/hop-cat.mjs";

const THAT = path.join(COPILOT, "data-private");
const coSo = fs.existsSync(path.join(THAT, "checklist/so.json")) && fs.existsSync(path.join(THAT, "checklist/che-do.json"));
const MA = ["server/checklist.mjs", "server/khung-phan-cong.mjs", "server/checklist-ai.mjs", "server/che-ten.mjs"];
const CO_DH = fs.existsSync(path.join(COPILOT, "lib/dong-hanh.mjs"));
const DU_LIEU = ["checklist/so.json", "checklist/che-do.json", "nhac-tra-bai/bo-dem.json", "ho-so-hoc-vien/noi-pancake.json",
  "ho-so-hoc-vien/the-hoc-vien.json", "dong-hanh/duoc-len.json", "dong-hanh/tag-chua-noi-ho-so.json"];
const H = 3600e3;
const iso = (ms) => new Date(ms + 7 * H).toISOString().slice(0, 19);

const hop = [];
let CHUP = null; // một lần chép sổ thật, cả hai bản đọc từ đây (máy chủ thật có thể ghi sổ giữa hai lần chép)
// Bản chép sổ thật không được nằm lại trong thư mục tạm: dọn cả khi tiến trình thoát (kể cả bài hỏng giữa chừng).
const don = () => { for (const h of hop.splice(0)) h.don(); if (CHUP) fs.rmSync(CHUP, { recursive: true, force: true }); CHUP = null; };
process.on("exit", don);
after(() => { mock.timers.reset(); don(); });

/** Một hộp cát máy chủ trên bản chép sổ thật. `cu` = tắt bảng dựng sẵn (cách chạy trước khi sửa). `giaoLai` = trả hết việc về hàng chờ. */
async function dung(cu, giaoLai) {
  const goc = fs.readFileSync(path.join(COPILOT, "server/checklist.mjs"), "utf8");
  const tat = goc.replace(/function docMotLan\(S, fn\) \{/, "function docMotLan(S, fn) {\n  return fn();");
  assert.notEqual(tat, goc, "không tìm thấy docMotLan để tắt");
  const Hc = hopCat([...MA, ...(CO_DH ? ["lib/dong-hanh.mjs"] : [])], cu ? { "server/checklist.mjs": tat } : {});
  hop.push(Hc);
  for (const f of DU_LIEU) {
    const tu = path.join(CHUP, f), den = path.join(Hc.goc, "data-private", f);
    if (!fs.existsSync(tu)) continue;
    fs.mkdirSync(path.dirname(den), { recursive: true });
    fs.copyFileSync(tu, den);
  }
  const che = Hc.doc("checklist/che-do.json");
  Hc.ghi("checklist/che-do.json", { ...che, che: "that", ai: false, dung: null }); // không gọi AI, không tạm dừng
  if (giaoLai) {
    const so = Hc.doc("checklist/so.json");
    for (const v of Object.values(so.viec || {})) if (v.tt === "giu") { v.tt = "cho"; delete v.giu; delete v.hoTro; }
    Hc.ghi("checklist/so.json", so);
  }
  return { Hc, M: await Hc.nap("server/checklist.mjs"), gv: che.gv || [] };
}

let NOW = 0;
before(() => {
  NOW = Math.floor(Date.now() / 60e3) * 60e3;
  mock.timers.enable({ apis: ["Date"], now: NOW }); // cùng một mốc cho cả hai bản; đồng hồ đứng yên suốt bài
  if (!coSo) return;
  CHUP = fs.mkdtempSync(path.join(os.tmpdir(), "so-chup-"));
  for (const f of DU_LIEU) {
    if (!fs.existsSync(path.join(THAT, f))) continue;
    fs.mkdirSync(path.dirname(path.join(CHUP, f)), { recursive: true });
    fs.copyFileSync(path.join(THAT, f), path.join(CHUP, f));
  }
});

async function chay(cu, giaoLai) {
  const { Hc, M, gv } = await dung(cu, giaoLai);
  const NS = [...gv.map((id, i) => ({ id, ten: `GV ${i + 1}`, vai: "gv" })), { id: "QL", ten: "Quản lý", vai: "ql" }];
  // cùng danh sách ca cho cả hai bản: GV được mở thì nửa đầu đang trong ca, nửa sau có ca chiều nay
  const lich = gv.map((id, i) => ({ id, ten: `GV ${i + 1}`, ...(i % 2 === 0 ? { tu: iso(NOW - H), den: iso(NOW + 3 * H) } : { tu: iso(NOW + 2 * H), den: iso(NOW + 5 * H) }), check: i === 0, quyenCheck: i < 2 }));
  const sau = (x) => Date.parse(x.tu + "+07:00") > NOW;
  const d = { truc: async () => ({ nguon: "giả", ds: lich.filter((x) => !sau(x)), sap: lich.filter(sau), ke: [] }), nhanSu: async () => NS,
    tinMoi: async () => [], pageLon: () => true, log: () => {} };
  let t = performance.now();
  await M.capNhat(d, true);
  const vong = performance.now() - t;
  const xem = {};
  let lauNhat = 0;
  for (const p of NS) {
    t = performance.now();
    const r = M.xem({}, p);
    lauNhat = Math.max(lauNhat, performance.now() - t);
    delete r.trangId;
    xem[p.id] = r;
  }
  const giu = Object.values(Hc.doc("checklist/so.json").viec)
    .map((v) => [v.conv, v.tt, v.giu?.id || null]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return { xem, giu, vong, lauNhat };
}

for (const [ten, giaoLai] of [["sổ như hiện tại", false], ["trả hết việc về hàng chờ rồi giao lại (như lúc vào ca)", true]]) {
  test(`bảng dựng sẵn cho kết quả giống hệt cách cũ, trên bản chép sổ thật: ${ten}`, { skip: !coSo && "máy này không có sổ Checklist thật" }, async (t) => {
    const cu = await chay(true, giaoLai);
    const moi = await chay(false, giaoLai);
    t.diagnostic(`vòng giao: trước ${Math.round(cu.vong)} ms, sau ${Math.round(moi.vong)} ms · một lượt xem lâu nhất: trước ${Math.round(cu.lauNhat)} ms, sau ${Math.round(moi.lauNhat)} ms · ${cu.giu.length} việc trong sổ`);
    assert.ok(cu.giu.length > 0, "sổ chép phải có việc");
    assert.deepEqual(moi.giu, cu.giu, "ai giữ việc nào sau vòng giao: giống hệt");
    assert.deepEqual(moi.xem, cu.xem, "câu trả lời xem của từng GV và Quản lý: giống hệt");
  });
}
