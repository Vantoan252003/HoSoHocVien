// 18/12 tối, thầy: "sao tôi vào test tư cách GV thấy đức hiếu ko có tab checklist và trần huy lại có?? bấm vào checklist
// cũng ko thấy đếm ngược thời gian". Luật chung mục 7 (Bộ thử bắt buộc): 2 tài khoản cùng vai đổi qua lại trên cùng trình
// duyệt; Checklist đủ 5 trường hợp (trong ca · ca trong 6 tiếng · ca còn hơn 6 tiếng · không có ca hôm nay · chưa được mở).
//
// Bài này nối THẲNG máy chủ thật (server/checklist.mjs trong hộp cát, dữ liệu giả, tên bịa) với phần Checklist thật của
// tiện ích (checklist-store.js + checklist-view.js) qua một "trình duyệt" giả: phiên đăng nhập lưu chung như chrome.storage,
// câu trả lời về chậm như máy chủ đang bận. Đồng hồ ghim 10:00 giờ Việt Nam, thời gian chỉ trôi khi bài đẩy.
import { after, before, mock, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const GHIM = Date.UTC(2026, 11, 18, 3, 0); // 10:00 +07
const P = 60e3, H = 60 * P;
const iso = (ms) => new Date(ms + 7 * H).toISOString().slice(0, 19);
const NS = [
  { id: "G1", ten: "Giả Trong Ca", vai: "gv" }, // 1. đang trong ca
  { id: "G2", ten: "Giả Sắp Vào", vai: "gv" }, // 2. ca trong 6 tiếng
  { id: "G3", ten: "Giả Ca Chiều", vai: "gv" }, // 3. ca còn hơn 6 tiếng
  { id: "G4", ten: "Giả Mai Mới Có", vai: "gv" }, // 4a. không có ca hôm nay, có ca ngày mai
  { id: "G6", ten: "Giả Chưa Đăng Ký", vai: "gv" }, // 4b. không có ca hôm nay, chưa đăng ký ca nào
  { id: "G5", ten: "Giả Chưa Mở", vai: "gv" }, // 5. chưa được mở Checklist
];
const ai = (id) => NS.find((p) => p.id === id);

let M, Hc, d, appState, store, view;
const kho = {}; // chrome.storage.local: phiên đăng nhập dùng chung cho mọi tab
const may = { tre: 1500, hong: 0, lan: [], gui: [] }; // máy chủ: trả chậm bao lâu, còn mấy lần trả lỗi, riêng từng lần hỏi kế tiếp, các lần hỏi

before(async () => {
  mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: GHIM });
  const CO_DH = fs.existsSync(new URL("../lib/dong-hanh.mjs", import.meta.url));
  Hc = hopCat(["server/checklist.mjs", "server/khung-phan-cong.mjs", "server/checklist-ai.mjs", "server/che-ten.mjs", ...(CO_DH ? ["lib/dong-hanh.mjs"] : [])]);
  Hc.ghi("checklist/che-do.json", { che: "that", gv: ["G1", "G2", "G3", "G4", "G6"], ai: false }); // G5 chưa được mở
  for (const [f, v] of [["nhac-tra-bai/bo-dem.json", { lanCuoi: Math.floor(GHIM / 1000), hoi: {} }], ["ho-so-hoc-vien/noi-pancake.json", {}], ["ho-so-hoc-vien/the-hoc-vien.json", { the: {} }]]) Hc.ghi(f, v);
  M = await Hc.nap("server/checklist.mjs");
  const ca = (id, tu, den) => ({ id, ten: ai(id).ten, tu: iso(tu), den: iso(den), check: false, quyenCheck: false });
  const lich = [ca("G1", GHIM - 30 * P, GHIM + 3 * H), ca("G2", GHIM + 2 * H, GHIM + 4 * H), ca("G3", GHIM + 8 * H, GHIM + 10 * H)];
  const ke = [ca("G4", GHIM + 24 * H, GHIM + 26 * H)]; // như web: ca kế tiếp ngoài hôm nay; G6 không có dòng nào
  const sau = (x) => Date.parse(x.tu + "+07:00") > Date.now();
  d = { truc: async () => ({ nguon: "giả", ds: lich.filter((x) => !sau(x)), sap: lich.filter(sau), ke }), nhanSu: async () => NS,
    tinMoi: async () => [], pageLon: () => true, log: () => {} };

  globalThis.document = { hidden: false, addEventListener() {} };
  globalThis.chrome = {
    storage: { local: { get: async () => ({ phien: kho.phien }), set: async (o) => void Object.assign(kho, o), remove: async (k) => void delete kho[k] } },
    runtime: {
      sendMessage(m, cb) {
        const viec = m.path.split("/").pop(), nguoi = ai(m.body?.phien) || null;
        may.gui.push({ viec, phien: m.body?.phien || null });
        const rieng = viec === "xem" ? may.lan.shift() : null; // { tre, hetGio }: lần hỏi này treo bao lâu, có báo quá giờ không
        setTimeout(async () => {
          // như api-proxy.js khi chờ quá 150 giây
          if (rieng?.hetGio) return cb({ loi: "Chờ quá 2,5 phút chưa có kết quả. Bấm Thử lại.", hetGio: true });
          if (may.hong > 0) { may.hong--; return cb({ loi: "Trợ lý đang khởi động lại hoặc chưa chạy." }); }
          const [ma, r] = await M.xuLy(viec, m.body, nguoi, d);
          cb(ma === 200 ? r : { ...r, loi: r.loi || `Lỗi ${ma}` });
        }, rieng?.tre ?? may.tre);
      },
    },
  };
  ({ appState } = await import("../extension/content/shared/app-state.js"));
  Object.assign(appState, { render: () => {}, activeConvId: null, viewAs: null, user: null });
  store = await import("../extension/content/checklist/checklist-store.js");
  view = await import("../extension/content/checklist/checklist-view.js");
  store.startChecklistPolling();
});
after(() => { mock.timers.reset(); Hc?.don(); });
process.on("exit", () => Hc?.don()); // hộp cát dọn cả khi tiến trình thoát trước after()

/** Cho thời gian trôi `ms`, từng nhịp 100 ms, để các lời hỏi và câu trả lời kịp chạy. */
async function chay(ms) {
  for (let t = 0; t < ms; t += 100) {
    mock.timers.tick(100);
    for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r));
  }
}
/** Như session.js: đăng xuất xoá phiên; đăng nhập đặt người rồi ghi phiên. */
async function doiSang(id) {
  appState.user = null; delete kho.phien;
  await chay(600);
  appState.user = { ...ai(id) }; kho.phien = id;
}
const coTab = () => view.renderTeacherTabs(false, "ctx").includes('data-tab="list"');
const demNguoc = () => /data-vao="1"/.test(view.renderChecklist());
/** Đếm ngược tới đúng giờ vào ca `tu` (ms): chữ "Vào ca hh:mm" và mốc đếm trên đồng hồ. */
const demToi = (html, gio, tu) => assert.match(html, new RegExp(`Vào ca ${gio}[^<]*· còn <span[^>]*data-han="${tu}" data-vao="1">`));

test("5 trường hợp của Checklist (mục 7b), mỗi người đăng nhập lần lượt trên cùng trình duyệt", async () => {
  may.tre = 300;
  // 1. GV đang trong ca: có tab, danh sách của chính người đó, không đếm ngược vào ca
  await doiSang("G1"); await chay(1500);
  assert.ok(coTab(), "GV trong ca phải có tab Checklist");
  assert.equal(store.checklist.data.ca?.id, "G1");
  assert.ok(!demNguoc() && !/Đang ngoài ca/.test(view.renderChecklist()));

  // 2. GV có ca trong 6 tiếng: có tab, đếm ngược tới giờ vào ca, có nút bắt đầu sớm
  await doiSang("G2"); await chay(1500);
  assert.ok(coTab(), "GV sắp vào ca phải có tab Checklist");
  let html = view.renderChecklist();
  assert.ok(demNguoc(), "phải thấy đếm ngược");
  demToi(html, "12:00", GHIM + 2 * H);
  assert.match(html, /Bắt đầu ca ngay/);

  // 3. GV có ca còn hơn 6 tiếng: có tab, vẫn đếm ngược, chưa có nút bắt đầu sớm
  await doiSang("G3"); await chay(1500);
  assert.ok(coTab());
  html = view.renderChecklist();
  demToi(html, "18:00", GHIM + 8 * H);
  assert.doesNotMatch(html, /Bắt đầu ca ngay/);

  // 4a. GV không có ca hôm nay, có ca ngày mai: có tab, đếm ngược tới ca mai
  await doiSang("G4"); await chay(1500);
  assert.ok(coTab());
  html = view.renderChecklist();
  assert.ok(demNguoc(), "thầy 16/12: luôn đếm ngược tới ca tiếp tới");
  demToi(html, "10:00 19/12", GHIM + 24 * H);
  assert.doesNotMatch(html, /Bắt đầu ca ngay/);

  // 4b. GV không có ca nào đã đăng ký: có tab, nói rõ chưa đăng ký ca tới
  await doiSang("G6"); await chay(1500);
  assert.ok(coTab());
  assert.match(view.renderChecklist(), /Đang ngoài ca · chưa đăng ký ca tới/);

  // 5. GV chưa được mở Checklist: không có tab, khung như trước
  await doiSang("G5"); await chay(1500);
  assert.equal(store.checklist.data?.an, true);
  assert.ok(!coTab(), "GV chưa được mở thì không có tab");
});

test("2 GV đổi qua lại trên cùng trình duyệt, máy chủ trả chậm 1,5 giây: tab luôn hiện đúng người, câu cũ không lọt sang người mới", async () => {
  may.tre = 1500;
  for (let vong = 0; vong < 3; vong++) {
    for (const id of ["G1", "G2"]) {
      await doiSang(id);
      // chưa có câu trả lời: không hiện dữ liệu của người trước
      assert.ok(!store.checklist.data || store.checklist.data.ca?.id === undefined || store.checklist.data.ca.id === id);
      await chay(2500);
      assert.ok(coTab(), `vòng ${vong + 1}, ${id}: phải có tab sau khi máy chủ trả lời`);
      if (id === "G1") assert.equal(store.checklist.data.ca?.id, "G1");
      else assert.ok(!store.checklist.data.ca && store.checklist.data.sap, "G2 ngoài ca, có ca sắp tới");
    }
  }
  // đổi người khi câu của người trước chưa về: câu đó bị bỏ, không thành dữ liệu của người mới
  await doiSang("G1"); await chay(300);
  await doiSang("G2"); await chay(2500);
  assert.ok(coTab());
  assert.equal(store.checklist.data.ca, null, "dữ liệu là của G2 (ngoài ca), không phải của G1");
});

test("lần hỏi đầu sau khi đăng nhập bị lỗi (máy chủ đang khởi động lại): hỏi lại sau vài giây, không đợi 2 phút", async () => {
  may.tre = 500;
  may.hong = 2; // hai lần đầu trả lỗi
  await doiSang("G1");
  const truoc = may.gui.length;
  await chay(1000);
  assert.ok(!coTab(), "lần đầu lỗi: chưa có tab");
  await chay(8000);
  assert.ok(coTab(), "sau vài giây phải hỏi lại và có tab");
  assert.equal(store.checklist.data.ca?.id, "G1");
  const hoi = may.gui.slice(truoc).filter((x) => x.viec === "xem").length;
  assert.ok(hoi >= 3 && hoi <= 6, `hỏi lại vừa phải, không dồn dập (đã hỏi ${hoi} lần)`);
});

test("người chưa được mở Checklist: không hỏi lại dồn dập (2 phút một lần như cũ)", async () => {
  may.tre = 300;
  await doiSang("G5"); await chay(1000);
  const dau = may.gui.length;
  await chay(60e3);
  assert.equal(may.gui.length, dau, "đã có câu trả lời 'chưa mở': không hỏi thêm trong 1 phút");
});

test("lần hỏi đầu sau khi đăng nhập TREO (máy chủ không trả lời, 150 giây sau mới báo quá giờ): vài giây sau hỏi thêm, tab hiện", async () => {
  may.tre = 500;
  may.lan = [{ tre: 150e3, hetGio: true }]; // chỉ lần hỏi đầu treo
  await doiSang("G2");
  await chay(5000);
  assert.ok(!coTab(), "câu đầu còn treo: chưa có tab");
  await chay(7000);
  assert.ok(coTab(), "câu đầu treo quá 8 giây thì hỏi thêm một câu, câu này về là có tab");
  assert.ok(store.checklist.data.sap, "dữ liệu của G2");
  await chay(150e3); // câu treo cuối cùng báo quá giờ: không làm mất tab đã có
  assert.ok(coTab());
  assert.equal(store.checklist.error, "", "câu treo về sau câu mới hơn: bỏ, không hiện lỗi cũ");
});

test("máy chủ chậm đều 12 giây mỗi câu: câu hỏi thêm không đè mất câu trả lời về trước", async () => {
  may.tre = 12e3;
  await doiSang("G1");
  await chay(13e3);
  assert.ok(coTab(), "câu đầu về sau 12 giây vẫn được nhận dù đã có câu hỏi thêm");
  assert.equal(store.checklist.data.ca?.id, "G1");
  may.tre = 300;
});
