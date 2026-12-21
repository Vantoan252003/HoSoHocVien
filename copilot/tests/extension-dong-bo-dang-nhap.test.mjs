// 18/12 tối (thầy đổi qua lại hai GV; ảnh của thầy có hai tab Pancake): phiên đăng nhập Trợ lý lưu chung cho mọi tab
// (chrome.storage "phien") nhưng mỗi tab giữ người riêng ⇒ tab kia gửi phiên mới dưới tên cũ. S3 (BÍ THƯ duyệt, TƯ soát):
// tab nào cũng theo phiên chung. Uỷ ban lượt 19 (VƯỚNG): vừa đổi người, 0,1–0,5 giây khung ghi tên người mới với Checklist
// người cũ ⇒ Checklist dọn NGAY lúc đổi người.
// Bài này: một "tab" (session.js + checklist-store.js thật), kho phiên giả dùng chung báo đổi như chrome.storage.onChanged,
// "tab khác" = ghi thẳng vào kho. Vòng 0,5 giây của Checklist bị đồng hồ giả giữ đứng yên: việc dọn phải đến từ báo đổi người.
import { before, mock, test } from "node:test";
import assert from "node:assert/strict";

const NGUOI = { "p-G1": { id: "G1", ten: "GV Một", vai: "gv" }, "p-G2": { id: "G2", ten: "GV Hai", vai: "gv" }, "p-G3": { id: "G3", ten: "GV Ba", vai: "gv" } };
const MA = { 111111: "p-G1", 222222: "p-G2", 333333: "p-G3" };
const kho = {}, nghe = [], gui = [];
const may = { tre: {}, loiToi: null }; // tre[phien] = trả /api/toi chậm hơn (lượt); loiToi = câu lỗi /api/toi

let session, store, appState, ve = 0;
const xong = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
/** "Tab khác" ghi kho chung: mọi tab (kể cả tab này) nhận báo đổi, như chrome.storage.onChanged. */
function baoDoi(cu, moi) { for (const fn of nghe) fn({ phien: { oldValue: cu, newValue: moi } }, "local"); }
const tabKhacDangNhap = (phien) => { const cu = kho.phien; kho.phien = phien; baoDoi(cu, phien); };
const tabKhacDangXuat = () => { const cu = kho.phien; delete kho.phien; baoDoi(cu, undefined); };

before(async () => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] }); // vòng 0,5 giây và 15 giây của Checklist không tự chạy
  globalThis.document = { hidden: false, addEventListener() {} };
  globalThis.chrome = {
    storage: {
      local: {
        get: async () => ({ phien: kho.phien }),
        set: async (o) => { const cu = kho.phien; Object.assign(kho, o); if ("phien" in o) setImmediate(() => baoDoi(cu, o.phien)); },
        remove: async (k) => { const cu = kho[k]; delete kho[k]; if (k === "phien") setImmediate(() => baoDoi(cu, undefined)); },
      },
      onChanged: { addListener: (fn) => nghe.push(fn) },
    },
    runtime: {
      sendMessage(m, cb) {
        const b = m.body || {};
        gui.push({ path: m.path, phien: b.phien ?? null });
        const tra = () => {
          if (m.path === "/api/dang-nhap") return MA[b.ma] ? { ...NGUOI[MA[b.ma]], phien: MA[b.ma] } : { loi: "Sai mã" };
          if (m.path === "/api/toi") return may.loiToi ? { loi: may.loiToi } : NGUOI[b.phien] || { loi: "Phiên đăng nhập đã hết, nhập lại mã." };
          if (m.path === "/api/checklist/xem") { const p = NGUOI[b.phien]; return p ? { thu: false, giu: [], ke: [], xong: [], ca: { id: p.id, ten: p.ten, tu: 0, den: 1, wu: 0, dich: 1 } } : { loi: "Đăng nhập Trợ lý trước" }; }
          return { ok: true };
        };
        let lan = (m.path === "/api/toi" && may.tre[b.phien]) || 0;
        const chay = () => (lan-- > 0 ? setImmediate(chay) : cb(tra()));
        setImmediate(chay);
      },
    },
  };
  ({ appState } = await import("../extension/content/shared/app-state.js"));
  Object.assign(appState, { render: () => ve++, user: null, activeConvId: null, viewAs: null });
  session = await import("../extension/content/auth/session.js");
  store = await import("../extension/content/checklist/checklist-store.js");
  store.startChecklistPolling();
  session.startSessionSync();
  session.startSessionSync(); // gọi hai lần: chỉ nghe một lần
});

const xemGanNhat = () => gui.filter((x) => x.path === "/api/checklist/xem").at(-1);

test("startSessionSync gọi nhiều lần chỉ gắn một lần", () => {
  assert.equal(nghe.length, 1);
});

test("đăng nhập trong tab này: phiên ghi trước khi đổi người, Checklist hỏi ngay bằng phiên MỚI", async () => {
  await session.submitLoginCode("111111");
  assert.equal(appState.user.id, "G1");
  assert.equal(xemGanNhat()?.phien, "p-G1", "lời hỏi Checklist đầu tiên mang phiên của người vừa đăng nhập");
  await xong();
  assert.equal(store.checklist.data?.ca?.id, "G1");
  assert.equal(appState.user.id, "G1", "báo đổi của chính tab này không làm đổi gì thêm");
});

test("Uỷ ban lượt 19: đăng xuất thì Checklist người cũ mất NGAY, không đợi vòng 0,5 giây", async () => {
  store.checklist.open = true;
  session.logout();
  assert.equal(appState.user, null);
  assert.equal(store.checklist.data, null, "không còn dữ liệu người cũ ở lần vẽ ngay sau đó");
  assert.equal(store.checklist.open, false);
  await xong();
});

test("đổi thẳng sang người khác: Checklist người cũ mất trước khi khung vẽ tên người mới", async () => {
  await session.submitLoginCode("111111"); await xong();
  assert.equal(store.checklist.data?.ca?.id, "G1");
  store.checklist.open = true;
  let thay = null;
  appState.render = () => { ve++; if (appState.user?.id === "G2") thay ??= { ten: "G2", ca: store.checklist.data?.ca?.id ?? null }; };
  await session.submitLoginCode("222222");
  assert.deepEqual(thay, { ten: "G2", ca: null }, "lần vẽ đầu với tên G2 không có Checklist của G1");
  appState.render = () => ve++;
  await xong();
  assert.equal(store.checklist.data?.ca?.id, "G2");
});

test("tab khác đăng nhập người khác: tab này đổi theo, Checklist hỏi bằng phiên người đó", async () => {
  assert.equal(appState.user.id, "G2");
  appState.activeConvId = "111_1";
  tabKhacDangNhap("p-G3");
  await xong();
  assert.equal(appState.user.id, "G3", "tên trên khung theo phiên chung");
  assert.equal(appState.activeConvId, null, "như đăng nhập: bắt đầu từ chưa mở hội thoại nào");
  assert.equal(xemGanNhat().phien, "p-G3");
  assert.equal(store.checklist.data?.ca?.id, "G3");
});

test("tab khác đăng xuất: tab này đăng xuất theo, Checklist dọn ngay", async () => {
  tabKhacDangXuat();
  await xong();
  assert.equal(appState.user, null);
  assert.equal(store.checklist.data, null);
});

test("tab khác đổi hai lần liền, câu trả lời về ngược thứ tự: tab này theo lần sau cùng", async () => {
  may.tre = { "p-G1": 8 }; // câu hỏi về G1 về chậm hơn câu về G2
  tabKhacDangNhap("p-G1");
  tabKhacDangNhap("p-G2");
  await xong(20);
  assert.equal(appState.user.id, "G2");
  may.tre = {};
});

test("phiên chung không còn hợp lệ: tab này đăng xuất, không tự xoá kho chung", async () => {
  tabKhacDangNhap("p-hong");
  await xong();
  assert.equal(appState.user, null);
  assert.equal(kho.phien, "p-hong", "kho chung để nguyên (restoreSession lúc mở trang lo việc xoá)");
});

test("máy chủ đang khởi động lại: giữ như cũ, thử lại sau 5 giây rồi đổi", async () => {
  await session.submitLoginCode("111111"); await xong();
  may.loiToi = "Trợ lý đang khởi động lại hoặc chưa chạy. Đợi khoảng 1 phút rồi thử lại.";
  tabKhacDangNhap("p-G3");
  await xong();
  assert.equal(appState.user.id, "G1", "chưa biết người mới là ai: giữ nguyên");
  may.loiToi = null;
  mock.timers.tick(5000);
  await xong();
  assert.equal(appState.user.id, "G3");
  assert.equal(store.checklist.data?.ca?.id, "G3");
});
