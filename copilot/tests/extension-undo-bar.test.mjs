// BÍ THƯ 17/12 (bài học 6; Uỷ ban báo HỎNG): mọi đếm ngược 10 giây trước khi gửi lệnh có MỘT thanh Hoàn tác chung,
// hiện ở mọi tab và mọi hội thoại. Dữ liệu giả, không tên học viên. Giờ ghim bằng mock.timers.
import { afterEach, mock, test } from "node:test";
import assert from "node:assert/strict";

const gui = [];
globalThis.chrome = {
  storage: { local: { get: async () => ({ phien: "p" }), set: async () => {}, remove: async () => {} }, onChanged: { addListener: () => {} } },
  runtime: { sendMessage: (m, cb) => { gui.push(JSON.stringify(m)); cb({ ok: true }); } },
};
const { appState } = await import("../extension/content/shared/app-state.js");
const store = await import("../extension/content/checklist/checklist-store.js");
const { checklist } = store;
await import("../extension/content/checklist/checklist-view.js"); // đăng ký nguồn đếm ngược của Checklist
const act = await import("../extension/content/profile-bridge/course-activate.js");
const bar = await import("../extension/content/checklist/undo-bar.js");

const keys = () => bar.undoEntries().map((e) => e.key);
appState.render = () => {};

afterEach(() => {
  mock.timers.reset();
  store.cancelAsk(); store.cancelAskSales(); store.cancelExitCountdown(); store.cancelReplySales(); store.cancelUnfollow(); store.cancelAnswer();
  act.resetActivationState("111_7");
  Object.assign(checklist, { busy: false, msg: "", salesMsg: "" });
  gui.length = 0;
});

test("thanh chung gom đủ: ⋯ của GV, GV gửi Sales, Sales gửi GV, Sales Trả lại GV / Đã lo xong, Kích hoạt khoá ở hội thoại khác", () => {
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.UTC(2026, 11, 17, 8) });
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" }, activeConvId: "111_1", viewAs: null });
  checklist.data = { thu: false, moi: null, giu: [], chuyen: [], guiSales: [] };
  checklist.exitWait = { conv: "111_1", kind: "khong", note: "lý do", ten: "HV Giả", endsAt: Date.now() + 10e3 };
  store.startAskSales("ck", "", false, "HV Hai", "111_2");
  store.startAsk("check", "", "HV Ba", "111_3");
  store.startReplySales("111_4", "tra", "làm tiếp", "HV Bốn");
  const s = act.getActivationState("111_7");
  Object.assign(s, { open: true, courseCode: "A99007", live: { id: 107, ma: "A99007" }, sd: "2027-01-02", preview: { loi: null } });
  act.startActivationCountdown("111_7");
  assert.deepEqual(keys().sort(), ["act|111_7", "ask", "askSales", "exit", "reply"]);
  const html = bar.renderUndoBar();
  for (const chu of ["Đang bỏ qua ca (HV Giả)", "Gửi Sales: Check CK (HV Hai)", "Gửi GV: Check trình độ (HV Ba)", "Trả lại GV (HV Bốn)", "Kích hoạt khoá A99007"])
    assert.ok(html.includes(chu), `thanh có dòng "${chu}"`);
  assert.equal((html.match(/data-undo-bar="/g) || []).length, 5, "mỗi đếm ngược một nút Hoàn tác");
  // hội thoại đang mở có nút ngay trong thẻ ⇒ dòng kích hoạt chỉ ẩn khi đang ở đúng hội thoại đó
  assert.equal(bar.undoEntries().find((e) => e.key === "act|111_7").inline, null);
  appState.activeConvId = "111_7";
  assert.equal(bar.undoEntries().find((e) => e.key === "act|111_7").inline, "#actCancelWaitBtn");
  checklist.exitWait = null;
});

test("Hoàn tác ở thanh chung: lệnh không đi khi hết 10 giây (Kích hoạt khoá, Gửi Sales, Trả lại GV)", async () => {
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.UTC(2026, 11, 17, 8) });
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" }, activeConvId: "111_9" });
  checklist.data = { thu: false, moi: null, giu: [], chuyen: [], guiSales: [] };
  store.startAskSales("sach", "", false, "HV Hai", "111_2");
  store.startReplySales("111_4", "xong", "", "HV Bốn");
  const s = act.getActivationState("111_7");
  Object.assign(s, { open: true, courseCode: "A99007", live: { id: 107, ma: "A99007" }, sd: "2027-01-02", preview: { loi: null } });
  act.startActivationCountdown("111_7");
  mock.timers.tick(4000);
  for (const e of bar.undoEntries()) assert.ok(e.cancel(), `huỷ được ${e.key}`);
  assert.deepEqual(keys(), [], "huỷ xong thì thanh trống");
  assert.equal(bar.renderUndoBar(), "");
  mock.timers.tick(10_000);
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(gui, [], "không gửi gì lên máy chủ");
  assert.deepEqual(checklist.replySales, { conv: "111_4", note: "" }, "Hoàn tác Trả lời: mở lại ô dặn GV");
  checklist.replySales = null;
});

test("Sales Trả lại GV / Đã lo xong: chỉ gửi khi hết 10 giây, đúng hội thoại dù đã đổi sang hội thoại khác", async () => {
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.UTC(2026, 11, 17, 8) });
  Object.assign(appState, { user: { id: "S", ten: "Sales 1", vai: "sales" }, activeConvId: "111_4" });
  checklist.data = { thu: false, moi: null, chuyen: [], guiSales: [] };
  store.startReplySales("111_4", "tra", "làm tiếp bài 3", "HV Bốn");
  appState.activeConvId = "111_8";
  mock.timers.tick(9_500);
  assert.deepEqual(gui, [], "chưa hết 10 giây thì chưa gửi");
  mock.timers.tick(750);
  assert.equal(checklist.pendingReply, null);
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  const di = gui.find((p) => p.includes("xongSales"));
  assert.ok(di, "hết 10 giây thì gửi xongSales");
  assert.ok(di.includes("111_4") && di.includes("làm tiếp bài 3") && di.includes('"tra"'), "đúng hội thoại, đúng lời dặn, đúng kiểu Trả lại GV");
});

// SỞ CÔNG THƯƠNG qua Uỷ ban 17/12: bấm "✓ Theo dõi" lần hai (hoặc ×) gỡ luôn cả ghi chú, không hỏi, không Hoàn tác.
test("Gỡ khỏi Đang theo dõi: đếm 10 giây, nút ✓ Theo dõi thành Hoàn tác, thanh chung có dòng; Hoàn tác thì không gỡ, ghi chú còn; hết giờ mới gỡ đúng hội thoại", async () => {
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.UTC(2026, 11, 17, 8) });
  const view = await import("../extension/content/checklist/checklist-view.js");
  Object.assign(appState, { user: { id: "S", ten: "Sales 1", vai: "sales" }, activeConvId: "111_5", viewAs: null });
  checklist.data = { thu: false, moi: null, chuyen: [], guiSales: [], theoDoi: [{ conv: "111_5", ten: "HV Năm", ghi: "hẹn gọi lại thứ 6", luc: Date.now() - 3600e3 }] };
  assert.match(view.renderFollowHeaderBtn(), /data-following="1"[^>]*>✓ Theo dõi/);
  store.startUnfollow("111_5", "HV Năm");
  assert.match(view.renderFollowHeaderBtn(), /data-unfollow-undo="111_5"[\s\S]*Hoàn tác/, "nút thành Hoàn tác");
  const tab = view.renderSalesFollowingTab();
  assert.doesNotMatch(tab, /data-unfollow-undo/, "V7: dòng trong danh sách không có nút Hoàn tác thứ hai");
  assert.match(tab, /Đang gỡ…/);
  assert.deepEqual(keys(), ["unfollow|111_5"]);
  assert.match(bar.renderUndoBar(), /Gỡ khỏi Đang theo dõi \(HV Năm\)/);
  mock.timers.tick(5_000);
  assert.ok(bar.undoEntries()[0].cancel(), "Hoàn tác");
  mock.timers.tick(10_000);
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(gui, [], "Hoàn tác: không gỡ gì");
  assert.match(view.renderFollowHeaderBtn(), /✓ Theo dõi/);
  // lần hai, đổi hội thoại giữa chừng: hết 10 giây gỡ đúng hội thoại đã bấm
  store.startUnfollow("111_5", "HV Năm");
  appState.activeConvId = "111_9";
  mock.timers.tick(9_500);
  assert.deepEqual(gui, [], "chưa hết 10 giây thì chưa gỡ");
  mock.timers.tick(750);
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  const di = gui.find((p) => p.includes("theoDoi"));
  assert.ok(di && di.includes('"bo"') && di.includes("111_5"), `hết 10 giây gỡ đúng hội thoại (${di})`);
  checklist.data.theoDoi = [];
});

// Uỷ ban lượt 4d: đang gỡ người này mà bấm × người khác thì không có gì xảy ra, không câu báo ⇒ cho gỡ song song
test("Gỡ theo dõi song song: hai người cùng đếm, mỗi người một dòng Hoàn tác; Hoàn tác người này không động người kia; hết giờ gỡ đủ cả hai, lần lượt", async () => {
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.UTC(2026, 11, 17, 8) });
  const view = await import("../extension/content/checklist/checklist-view.js");
  Object.assign(appState, { user: { id: "S", ten: "Sales 1", vai: "sales" }, activeConvId: "111_9", viewAs: null });
  checklist.data = { thu: false, moi: null, chuyen: [], guiSales: [], theoDoi: ["111_5", "111_6", "111_7"].map((conv, i) => ({ conv, ten: `HV ${i}`, ghi: "ghi", luc: Date.now() - 3600e3 })) };
  store.startUnfollow("111_5", "HV 0");
  mock.timers.tick(2000);
  store.startUnfollow("111_6", "HV 1");
  store.startUnfollow("111_7", "HV 2");
  assert.deepEqual(keys(), ["unfollow|111_5", "unfollow|111_6", "unfollow|111_7"]);
  assert.equal((view.renderSalesFollowingTab().match(/Đang gỡ…/g) || []).length, 3);
  assert.ok(bar.undoEntries().find((e) => e.key === "unfollow|111_6").cancel(), "Hoàn tác riêng người thứ hai");
  assert.deepEqual(keys(), ["unfollow|111_5", "unfollow|111_7"]);
  for (let i = 0; i < 50; i++) { mock.timers.tick(250); await new Promise((r) => setImmediate(r)); }
  const go = gui.filter((p) => p.includes("theoDoi") && p.includes('"bo"'));
  assert.equal(go.length, 2, `gỡ đủ hai người còn lại (${go.length})`);
  assert.ok(go[0].includes("111_5") && go[1].includes("111_7"), "đúng người, theo thứ tự hết giờ");
  assert.ok(!gui.some((p) => p.includes("111_6") && p.includes("theoDoi")), "người đã Hoàn tác không bị gỡ");
  assert.deepEqual(checklist.unfollows, {});
  checklist.data.theoDoi = [];
});

// BÍ THƯ 18/12 (Uỷ ban lượt 8): câu trả lời của Quản lý cho ca GV chuyển trước đây gửi ngay, không có Hoàn tác
test("Quản lý trả lời ca GV chuyển: đếm 10 giây trên thanh chung; Hoàn tác không gửi, ô mở lại còn chữ; hết giờ gửi đúng một lần, đúng câu", async () => {
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.UTC(2026, 11, 18, 8) });
  Object.assign(appState, { user: { id: "Q", ten: "QL giả", vai: "ql" }, activeConvId: "111_9", viewAs: null });
  checklist.redraw = () => {};
  checklist.data = { thu: false, moi: null, giu: [], guiSales: [], chuyen: [{ conv: "111_2", ten: "HV Hai", ai: "GV giả", kieu: "hoi", ghi: "hỏi ý", luc: Date.now() - 60e3 }] };
  checklist.answer = { conv: "111_2", note: " gọi lại khách " };
  store.submitAnswer("tra", "HV Hai");
  assert.equal(checklist.answer, null, "ô đóng, thay bằng vòng đếm");
  assert.deepEqual(keys(), ["answer"]);
  assert.ok(bar.renderUndoBar().includes("Trả lại GV (HV Hai)"));
  mock.timers.tick(9000);
  assert.ok(bar.undoEntries()[0].cancel(), "Hoàn tác ở giây thứ 9");
  assert.deepEqual(checklist.answer, { conv: "111_2", note: " gọi lại khách " }, "ô mở lại còn nguyên chữ");
  for (let i = 0; i < 20; i++) mock.timers.tick(250);
  assert.equal(gui.filter((m) => m.includes("/nhan")).length, 0, "Hoàn tác: không gửi gì");
  // lần hai: để hết giờ
  store.submitAnswer("giu", "HV Hai");
  mock.timers.tick(9750);
  assert.equal(gui.filter((m) => m.includes("/nhan")).length, 0, "chưa đủ 10 giây: chưa gửi");
  for (let i = 0; i < 4; i++) { mock.timers.tick(250); await new Promise((r) => setImmediate(r)); }
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  const di = gui.filter((m) => m.includes("/nhan"));
  assert.equal(di.length, 1, "gửi đúng một lần");
  assert.match(di[0], /"kq":"giu"/);
  assert.match(di[0], /"ghi":"gọi lại khách"/);
  assert.deepEqual(keys(), []);
});

// Thầy 18/12 (đánh dấu lại chưa đọc khi rời hội thoại, TƯ chủ trì): việc trong khung đã xử lý mà không nhắn khách thì báo
// tầng chung đúng lúc việc thật sự đi (hết 10 giây, máy chủ nhận); Hoàn tác trong 10 giây thì không báo; rút thì bỏ báo.
test("báo 'đã xử lý' cho tầng chưa đọc: chỉ khi việc thật sự đi; Hoàn tác thì không; rút yêu cầu, gỡ theo dõi thì bỏ đúng nguồn", async () => {
  const ug = await import("../extension/content/shared/unread-guard.js");
  ug.resetUnreadGuard();
  const xong = (c) => ug.isConversationHandled(c);
  const chay = async (ms) => { for (let i = 0; i < ms / 250; i++) { mock.timers.tick(250); await new Promise((r) => setImmediate(r)); } for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.UTC(2026, 11, 18, 8) });
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" }, activeConvId: "111_1", viewAs: null });
  checklist.redraw = checklist.redrawSales = () => {};
  checklist.data = { thu: false, moi: null, giu: [], chuyen: [], guiSales: [], theoDoi: [] };
  // GV gửi Sales: Hoàn tác trong 10 giây ⇒ không báo
  store.startAskSales("sach", "", false, "HV", "111_1");
  await chay(5000);
  store.cancelAskSales();
  await chay(6000);
  assert.equal(xong("111_1"), false, "Hoàn tác: chưa xử lý gì");
  store.startAskSales("sach", "", false, "HV", "111_1");
  await chay(9500);
  assert.equal(xong("111_1"), false, "còn trong 10 giây: chưa báo");
  await chay(1000);
  assert.equal(xong("111_1"), true, "hết 10 giây, máy chủ nhận: đã xử lý (gui-sales)");
  await store.submitUndoSales("111_1");
  assert.equal(xong("111_1"), false, "rút yêu cầu: bỏ báo");
  // ⋯ của GV
  checklist.exit = { conv: "111_2", kind: "khong", note: "không cần trả lời", step: "confirm" };
  await store.submitExit();
  assert.equal(xong("111_2"), true, "⋯ (ba-cham)");
  // Sales/CSKH gửi GV, rồi rút
  appState.user = { id: "S", ten: "Sales", vai: "sales" };
  store.startAsk("gap", "khách hỏi lịch", "HV", "111_3");
  await chay(10_500);
  assert.equal(xong("111_3"), true, "gửi GV (gui-gv)");
  await store.submitUndo("111_3");
  assert.equal(xong("111_3"), false, "rút lời nhờ: bỏ báo");
  // Sales Trả lại GV / Đã lo xong
  store.startReplySales("111_4", "xong", "", "HV");
  await chay(10_500);
  assert.equal(xong("111_4"), true, "Đã lo xong (tra-gv)");
  // Sales Đang theo dõi: thêm thì tính, gỡ thì bỏ
  await store.submitFollow("them", "111_5", { ten: "HV" });
  assert.equal(xong("111_5"), true, "đưa vào Đang theo dõi");
  await store.submitFollow("bo", "111_5");
  assert.equal(xong("111_5"), false, "gỡ khỏi Đang theo dõi");
  // Quản lý trả lời ca GV chuyển
  appState.user = { id: "Q", ten: "QL", vai: "ql" };
  checklist.answer = { conv: "111_6", note: "" };
  store.submitAnswer("xong", "HV");
  await chay(10_500);
  assert.equal(xong("111_6"), true, "Quản lý trả lời (tra-gv)");
  // gửi hỏng ⇒ không báo
  ug.resetUnreadGuard();
  globalThis.chrome.runtime.sendMessage = (m, cb) => { gui.push(JSON.stringify(m)); cb({ loi: "Ca này đã được xử lý" }); };
  checklist.answer = { conv: "111_7", note: "" };
  store.submitAnswer("xong", "HV");
  await chay(10_500);
  assert.equal(xong("111_7"), false, "máy chủ từ chối: không báo");
  globalThis.chrome.runtime.sendMessage = (m, cb) => { gui.push(JSON.stringify(m)); cb({ ok: true }); };
  ug.resetUnreadGuard();
  checklist.answer = null;
});
