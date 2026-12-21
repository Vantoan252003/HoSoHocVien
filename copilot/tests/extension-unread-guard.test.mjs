// 18/12 thầy: rời hội thoại chưa đọc mà chưa xử lý ⇒ đánh dấu lại chưa đọc, mọi vai. Kiểm tầng chung shared/unread-guard.js
// với máy chủ giả. Mã hội thoại đều là số giả.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

const G = await import("../extension/content/shared/unread-guard.js");
const A = "900000000000001_1", B = "900000000000001_2", C = "900000000000001_3";
let calls, reply, now, opened, changes, timers;

beforeEach(async () => {
  G.resetUnreadGuard();
  calls = []; reply = { ok: true }; now = 1_000_000; opened = []; changes = 0; timers = [];
  G.configureUnreadGuard({
    api: async (path, method, body) => {
      calls.push({ path, body });
      if (path === "/api/chua-doc/che-do") return { bat: true };
      return typeof reply === "function" ? reply(body) : reply;
    },
    getPhien: async () => "phien-gia",
    now: () => now,
    onChange: () => { changes++; },
    schedule: (fn, ms) => { const t = { fn, ms, done: false }; timers.push(t); return t; },
    cancel: (t) => { if (t) t.done = true; },
    open: async (conv) => { opened.push(conv); },
    isManager: () => false,
  });
  await G.refreshUnreadGuardSwitch(true);
});
const marks = () => calls.filter((c) => c.path === "/api/chua-doc/danh-dau").map((c) => c.body);
// Hết thời gian chờ sau khi rời (GRACE_MS) rồi chờ lời máy chủ.
const tick = async () => {
  for (const t of timers.splice(0)) if (!t.done) { assert.equal(t.ms, G.GRACE_MS); t.done = true; t.fn(); }
  await new Promise((r) => setTimeout(r, 0));
};

test("mặc định TẮT: máy chủ không bật (hay máy chủ cũ, lỗi) thì không gửi gì (lần mở chỉ nhớ trong bộ nhớ)", async () => {
  G.resetUnreadGuard();
  G.configureUnreadGuard({ api: async (path) => { calls.push({ path }); return { loi: "Không có đường này" }; } });
  calls = [];
  assert.equal(await G.refreshUnreadGuardSwitch(true), false);
  G.rememberRowState(A, true);
  G.trackActiveConversation(A); G.trackActiveConversation(B); G.leaveOnPageHide();
  await tick();
  assert.deepEqual(calls.map((c) => c.path), ["/api/chua-doc/che-do"]);
});

test("mở hội thoại CHƯA ĐỌC rồi rời mà chưa xử lý ⇒ đánh dấu lại chưa đọc đúng hội thoại, kèm lúc mở", async () => {
  G.rememberRowState(A, true);
  G.trackActiveConversation(A, "Khách A");
  now += 5000;
  G.trackActiveConversation(B, "Khách B");
  await tick();
  assert.deepEqual(marks(), [{ phien: "phien-gia", conv: A, tu: 1_000_000, ly: "doi" }]);
  assert.deepEqual(G.getUnreadFailures(), []);
});

test("mở hội thoại ĐÃ ĐỌC (hoặc chưa thấy dấu) thì rời đi không làm gì", async () => {
  G.rememberRowState(A, false);
  G.trackActiveConversation(A); G.trackActiveConversation(B); G.trackActiveConversation(C);
  await tick();
  assert.deepEqual(marks(), []);
});

test("dấu lấy từ TRƯỚC lúc mở: nhịp quét sau khi Pancake xoá dấu không ghi đè hội thoại đang mở", async () => {
  G.rememberRowState(A, true);
  G.trackActiveConversation(A);
  G.rememberRowState(A, false); // Pancake vừa xoá dấu chưa đọc của dòng đang mở
  G.trackActiveConversation(B);
  await tick();
  assert.equal(marks().length, 1);
});

test("null (không đọc được hội thoại) không tính là rời; mở lại cùng hội thoại không gửi", async () => {
  G.rememberRowState(A, true);
  G.trackActiveConversation(A); G.trackActiveConversation(null); G.trackActiveConversation(A);
  await tick();
  assert.deepEqual(marks(), []);
});

test("việc trong khung báo đã xử lý ⇒ rời đi không đánh dấu; Hoàn tác (bỏ nguồn) ⇒ lại đánh dấu", async () => {
  G.rememberRowState(A, true);
  G.trackActiveConversation(A);
  G.markConversationHandled(A, "checklist");
  G.trackActiveConversation(B);
  await tick();
  assert.deepEqual(marks(), []);

  G.rememberRowState(C, true);
  G.trackActiveConversation(C);
  G.markConversationHandled(C, "gui-sales");
  G.markConversationHandled(C, "phieu-chot");
  G.unmarkConversationHandled(C, "gui-sales");
  assert.equal(G.isConversationHandled(C), true, "còn nguồn khác");
  G.unmarkConversationHandled(C, "phieu-chot");
  G.trackActiveConversation(B);
  await tick();
  assert.deepEqual(marks().map((m) => m.conv), [C]);
});

test("đã xử lý chỉ tính cho lần mở đó: mở lại lần sau phải xử lý lại", async () => {
  G.rememberRowState(A, true);
  G.trackActiveConversation(A); G.markConversationHandled(A, "checklist"); G.trackActiveConversation(B);
  G.rememberRowState(A, true); // khách nhắn thêm, dòng A lại chưa đọc
  G.trackActiveConversation(A); G.trackActiveConversation(C);
  await tick();
  assert.deepEqual(marks().map((m) => m.conv), [A]);
});

test("đóng tab / tải lại trang khi đang ở hội thoại chưa đọc chưa xử lý ⇒ đánh dấu", async () => {
  G.rememberRowState(A, true);
  G.trackActiveConversation(A);
  G.leaveOnPageHide();
  await tick();
  assert.deepEqual(marks().map((m) => [m.conv, m.ly]), [[A, "dong-tab"]]);
});

test("đánh dấu hỏng ⇒ dòng đỏ có tên khách, bấm là quay về và bỏ dòng; đánh dấu lại được thì tự bỏ dòng", async () => {
  reply = { loi: "Không gọi được Pancake" };
  G.rememberRowState(A, true);
  G.trackActiveConversation(A, "Khách <A>");
  G.trackActiveConversation(B);
  await tick(); await tick();
  assert.equal(G.getUnreadFailures().length, 1);
  assert.ok(changes > 0, "vẽ lại khung để hiện dòng đỏ");
  const html = G.renderUnreadFailures();
  assert.match(html, /Chưa đánh dấu lại được hội thoại Khách &lt;A&gt;/);
  assert.match(html, new RegExp(`data-unread-return="${A}"`));
  await G.returnToFailed(A);
  assert.deepEqual(opened, [A]);
  assert.equal(G.renderUnreadFailures(), "");

  // lần sau hỏng rồi lại được: dòng đỏ tự mất
  G.rememberRowState(C, true); G.trackActiveConversation(C); G.trackActiveConversation(B);
  await tick(); await tick();
  assert.equal(G.getUnreadFailures().length, 1);
  reply = { ok: true };
  G.rememberRowState(C, true); G.trackActiveConversation(C); G.trackActiveConversation(A);
  await tick(); await tick();
  assert.deepEqual(G.getUnreadFailures(), []);
});

test("máy chủ báo bỏ qua vì người dùng đã gửi tin cho khách: không hiện dòng đỏ", async () => {
  reply = { ok: true, boQua: "da-tra-loi" };
  G.rememberRowState(A, true);
  G.trackActiveConversation(A); G.trackActiveConversation(B);
  await tick(); await tick();
  assert.deepEqual(G.getUnreadFailures(), []);
});

test("công tắc vừa tắt giữa chừng: bỏ lần mở đang nhớ, không gửi", async () => {
  G.rememberRowState(A, true);
  G.trackActiveConversation(A);
  G.configureUnreadGuard({ api: async (path, m, body) => { calls.push({ path, body }); return path === "/api/chua-doc/che-do" ? { bat: false } : { ok: true }; } });
  await G.refreshUnreadGuardSwitch(true);
  G.trackActiveConversation(B); G.leaveOnPageHide();
  await tick();
  assert.deepEqual(marks(), []);
});

test("báo đã xử lý MUỘN (Tạo hồ sơ hết 10 giây Hoàn tác sau khi đã rời) vẫn kịp: không đánh dấu", async () => {
  G.rememberRowState(A, true);
  G.trackActiveConversation(A);
  G.trackActiveConversation(B); // rời A trong lúc đếm ngược
  G.markConversationHandled(A, "tao-ho-so"); // vài giây sau máy chủ tạo xong
  await tick();
  assert.deepEqual(marks(), []);
});

test("quay lại hội thoại vừa rời (trong thời gian chờ) thì tiếp tục lần mở cũ, không gửi; rời lần nữa mới gửi", async () => {
  G.rememberRowState(A, true);
  G.trackActiveConversation(A); G.trackActiveConversation(B); G.trackActiveConversation(A);
  assert.equal(G.getCurrentVisit().wasUnread, true, "vẫn nhớ lúc mở đầu tiên chưa đọc");
  G.trackActiveConversation(C);
  await tick();
  assert.deepEqual(marks().map((m) => m.conv), [A]);
});

test("đóng tab gửi NGAY cả những lần rời đang chờ", async () => {
  G.rememberRowState(A, true); G.rememberRowState(B, true);
  G.trackActiveConversation(A); G.trackActiveConversation(B); // A đang chờ
  G.leaveOnPageHide(); // B đang mở
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(marks().map((m) => [m.conv, m.ly]).sort(), [[A, "dong-tab"], [B, "dong-tab"]]);
});

test("Facebook báo tin không tới ⇒ gửi kèm guiLoi để máy chủ không coi là đã trả lời", async () => {
  G.rememberRowState(A, true);
  G.trackActiveConversation(A);
  G.noteSendFailure(A);
  G.trackActiveConversation(B);
  await tick();
  assert.equal(marks()[0].guiLoi, true);
});

test("nút Đánh dấu đã đọc: chỉ hiện khi hội thoại đang mở sẽ bị đánh dấu lại; bấm thì KHÔNG đánh dấu, chỉ ghi lịch sử", async () => {
  G.rememberRowState(B, false);
  G.trackActiveConversation(B);
  assert.equal(G.renderLetDriftButton(), "", "hội thoại đã đọc: không có nút");
  G.rememberRowState(A, true);
  G.trackActiveConversation(A);
  assert.match(G.renderLetDriftButton(), />Đánh dấu đã đọc</);
  await G.letConversationDrift();
  assert.match(G.renderLetDriftButton(), /✓ Đã đánh dấu đã đọc/);
  assert.match(G.renderLetDriftButton(), /disabled/);
  const deTroi = calls.filter((c) => c.path === "/api/chua-doc/de-troi");
  assert.deepEqual(deTroi.map((c) => c.body.conv), [A]);
  G.trackActiveConversation(C);
  await tick();
  assert.deepEqual(marks(), [], "để trôi: rời đi không đánh dấu lại");
  G.markConversationHandled(C, "checklist");
  assert.equal(G.renderLetDriftButton(), "", "hội thoại C (đã đọc lúc mở) không có nút");
});

test("công tắc tắt thì không có nút, không có dòng đỏ", async () => {
  G.resetUnreadGuard();
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  assert.equal(G.renderLetDriftButton(), "");
  assert.equal(G.renderUnreadFailures(), "");
});

test("Quản lý thấy lịch sử Đánh dấu đã đọc (ai, lúc nào, hội thoại nào); người khác không thấy; bấm dòng mở hội thoại", async () => {
  const ds = [
    { luc: "2026-12-18T01:05:00.000Z", ai: "S1", ten: "Sales Giả", conv: A, khach: "Khách <A>", deTroi: true },
    { luc: "2026-12-18T01:00:00.000Z", ai: "G1", ten: "GV Giả", conv: B, ly: "doi", ok: true },
  ];
  reply = (body) => body?.conv ? { ok: true } : { ds };
  assert.equal(G.renderLetDriftHistory(), "", "không phải Quản lý: không có khối");
  G.configureUnreadGuard({ isManager: () => true });
  await G.refreshUnreadGuardSwitch(true);
  const html = G.renderLetDriftHistory();
  assert.match(html, /Đánh dấu đã đọc \(1\)/, "chỉ dòng để trôi, không lẫn dòng đánh dấu lại");
  assert.match(html, /08:05 18\/12 · Sales Giả · Khách &lt;A&gt;/);
  assert.match(html, new RegExp(`data-drift-open="${A}"`));
  assert.ok(calls.some((c) => c.path === "/api/chua-doc/lich-su"));
});

test("Uỷ ban lượt 10: bấm dồn nhiều dòng chưa đọc (cú bấm là lần mở, chưa kịp nhịp quét) ⇒ mỗi dòng đều được đánh dấu lại", async () => {
  const D = "pzl_u_700000000000004_1";
  for (const conv of [A, B, D]) { G.rememberRowState(conv, true); G.trackActiveConversation(conv); }
  G.rememberRowState(C, false); G.trackActiveConversation(C);
  G.trackActiveConversation(C, "Khách C"); // nhịp quét tới sau, cùng hội thoại: chỉ bổ sung tên
  assert.equal(G.getCurrentVisit().name, "Khách C");
  await tick();
  assert.deepEqual(marks().map((m) => m.conv).sort(), [A, B, D].sort());
});

test("ca mở ngay lúc tải: bấm dòng chưa đọc NGAY lúc Pancake vừa tải (công tắc chưa hỏi xong), rời bằng cách bấm sang hội thoại khác ⇒ vẫn đánh dấu lại", async () => {
  G.resetUnreadGuard(); // tiện ích vừa nạp: chưa biết công tắc
  assert.equal(G.isUnreadGuardOn(), false);
  G.rememberRowState(A, true); G.trackActiveConversation(A); // cú bấm đầu tiên
  G.rememberRowState(B, false); G.trackActiveConversation(B); // bấm sang hội thoại khác
  await tick(); // hết thời gian chờ: hỏi công tắc (bật) rồi gửi
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(marks().map((m) => [m.conv, m.ly]), [[A, "doi"]]);
});

test("ca mở ngay lúc tải, công tắc thật sự TẮT: rời đi thì chỉ hỏi công tắc, không gửi đánh dấu, không dòng đỏ", async () => {
  G.resetUnreadGuard();
  G.configureUnreadGuard({ api: async (path, m, body) => { calls.push({ path, body }); return path === "/api/chua-doc/che-do" ? { bat: false } : { ok: true }; } });
  G.rememberRowState(A, true); G.trackActiveConversation(A); G.trackActiveConversation(B);
  await tick(); await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(marks(), []);
  assert.equal(G.renderUnreadFailures(), "");
});

test("thầy 18/12, ca A → B → C: dìm chỉ có hiệu lực cho đúng LẦN MỞ đó", async () => {
  // A mở (chưa đọc), bấm Đánh dấu đã đọc, rời ⇒ không đánh dấu lại
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  await G.letConversationDrift();
  G.trackActiveConversation(B); await tick();
  assert.deepEqual(marks(), []);
  // B mở hội thoại đã đọc (không có dấu) ⇒ không có gì xảy ra
  G.rememberRowState(A, false); G.trackActiveConversation(A);
  assert.equal(G.shouldOfferLetDrift(), false);
  G.trackActiveConversation(C); await tick();
  assert.deepEqual(marks(), []);
  // B đánh dấu chưa đọc bằng menu Pancake (dòng có lại dấu); C mở, rời chưa xử lý ⇒ đánh dấu lại như bình thường
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  assert.equal(G.shouldOfferLetDrift(), true, "lần dìm của A không chặn");
  G.trackActiveConversation(B); await tick();
  assert.deepEqual(marks().map((m) => m.conv), [A]);
  // C dìm thì mới trôi tiếp
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  await G.letConversationDrift();
  G.trackActiveConversation(C); await tick();
  assert.deepEqual(marks().map((m) => m.conv), [A], "không thêm lần nào");
});

test("Uỷ ban lượt 15: đóng tab thật ⇒ lệnh đánh dấu phải đi NGAY trong cùng nhịp (không chờ gì), cả hội thoại đang mở lẫn đang chờ", () => {
  G.rememberRowState(A, true); G.rememberRowState(B, true);
  G.trackActiveConversation(A); G.trackActiveConversation(B); // A đang chờ, B đang mở
  G.leaveOnPageHide(); // KHÔNG await: trang đã mất sau nhịp này
  assert.deepEqual(marks().map((m) => [m.conv, m.ly, m.phien]).sort(), [[A, "dong-tab", "phien-gia"], [B, "dong-tab", "phien-gia"]]);
});

// ---- Cảnh báo trước khi Trợ lý chuyển hội thoại (thầy 18/12) ----
const flush = () => new Promise((r) => setTimeout(r, 0));

test("cảnh báo: hội thoại đang mở lúc vào chưa đọc, chưa xử lý ⇒ KHÔNG chuyển ngay; câu chữ thường, chỉ 2 nút; Quay lại ⇒ ở lại", async () => {
  reply = (body) => (body && "tu" in body && !("ly" in body) ? { daTraLoi: false } : { ok: true });
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  let ok = null;
  G.confirmLeaveBefore(B).then((v) => { ok = v; });
  await flush(); await flush();
  assert.equal(ok, null, "chưa chuyển");
  const html = G.renderLeaveConfirm();
  assert.match(html, /Cảnh báo: hội thoại chưa được <b>Đánh dấu chưa đọc<\/b>\. Chuyển qua hội thoại khác bây giờ\?/);
  assert.deepEqual([...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]), ["Quay lại", "Chuyển"], "chỉ 2 nút (thầy: 'câu chữ thường, không có nút')");
  G.answerLeaveConfirm("quay-lai");
  await flush();
  assert.equal(ok, false);
  assert.equal(G.renderLeaveConfirm(), "");
  assert.deepEqual(marks(), [], "cảnh báo không gọi /unread");
});

test("cảnh báo: Chuyển ⇒ chuyển, lưới 20 giây vẫn đánh dấu lại", async () => {
  reply = (body) => (body && "tu" in body && !("ly" in body) ? { daTraLoi: false } : { ok: true });
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  let ok = null;
  G.confirmLeaveBefore(B).then((v) => { ok = v; }); await flush(); await flush();
  G.answerLeaveConfirm("chuyen"); await flush();
  assert.equal(ok, true);
  G.trackActiveConversation(B); await tick();
  assert.deepEqual(marks().map((m) => [m.conv, m.ly]), [[A, "doi"]]);
});

test("không hỏi khi người đã tự bấm Đánh dấu chưa đọc của Pancake (dòng đang có dấu); rời cũng không gửi lần nữa", async () => {
  let dau = false;
  G.configureUnreadGuard({ rowUnreadNow: () => dau });
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  G.rememberRowState(A, false); // Pancake xoá dấu khi mở
  dau = true; // bấm nút của Pancake
  assert.equal(await G.confirmLeaveBefore(B), true);
  G.trackActiveConversation(B); await tick();
  assert.deepEqual(marks(), []);
  G.configureUnreadGuard({ rowUnreadNow: () => null });
});

test("không hỏi: lúc mở đã đọc; đã xử lý (việc trong khung, dìm); đã gửi tin (máy chủ báo); cùng hội thoại; công tắc tắt", async () => {
  G.rememberRowState(A, false); G.trackActiveConversation(A);
  assert.equal(await G.confirmLeaveBefore(B), true, "lúc mở đã đọc");
  G.rememberRowState(B, true); G.trackActiveConversation(B);
  G.markConversationHandled(B, "checklist");
  assert.equal(await G.confirmLeaveBefore(C), true, "việc trong khung");
  G.rememberRowState(C, true); G.trackActiveConversation(C);
  await G.letConversationDrift();
  assert.equal(await G.confirmLeaveBefore(A), true, "dìm");
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  assert.equal(await G.confirmLeaveBefore(A), true, "cùng hội thoại");
  reply = (body) => (body && "tu" in body && !("ly" in body) ? { daTraLoi: true } : { ok: true });
  assert.equal(await G.confirmLeaveBefore(B), true, "đã gửi tin cho khách (CSKH gửi nhắc rồi đi tiếp)");
  G.trackActiveConversation(B); await tick();
  assert.deepEqual(marks(), [], "đã gửi tin thì rời cũng không đánh dấu");
  G.resetUnreadGuard();
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  assert.equal(await G.confirmLeaveBefore(B), true, "công tắc tắt");
  assert.equal(G.renderLeaveConfirm(), "");
});

test("Uỷ ban lượt 17: người tự đánh dấu chưa đọc bằng Pancake ⇒ nút Đánh dấu đã đọc ẩn NGAY ở nhịp kế (vẽ lại), không chờ", () => {
  let dau = false;
  G.configureUnreadGuard({ rowUnreadNow: () => dau });
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  G.refreshLetDriftOffer();
  const before = changes;
  assert.match(G.renderLetDriftButton(), />Đánh dấu đã đọc</);
  G.rememberRowState(A, false);
  dau = true;
  G.refreshLetDriftOffer();
  assert.equal(changes, before + 1, "gọi vẽ lại");
  assert.equal(G.renderLetDriftButton(), "");
  G.refreshLetDriftOffer();
  assert.equal(changes, before + 1, "không vẽ lại khi không đổi");
  G.configureUnreadGuard({ rowUnreadNow: () => null });
});

test("19/12 thầy thử bằng GV ('cảnh báo ko có, mà trôi thì vẫn trôi'): dòng vừa bấm Pancake CHƯA kịp xoá dấu ⇒ vẫn hỏi, rời vẫn đánh dấu lại", async () => {
  G.configureUnreadGuard({ rowUnreadNow: () => true }); // dòng đang mở vẫn mang dấu chưa đọc suốt lần mở
  reply = (body) => (body && "tu" in body && !("ly" in body) ? { daTraLoi: false } : { ok: true });
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  G.rememberRowState(A, true); // nhịp quét: vẫn chưa đọc
  assert.match(G.renderLetDriftButton(), />Đánh dấu đã đọc</, "nút để trôi vẫn hiện");
  let ok = null;
  G.confirmLeaveBefore(B).then((v) => { ok = v; }); await flush(); await flush();
  assert.equal(ok, null, "có cảnh báo");
  assert.match(G.renderLeaveConfirm(), /Cảnh báo/);
  G.answerLeaveConfirm("chuyen"); await flush();
  G.trackActiveConversation(B); await tick();
  assert.deepEqual(marks().map((m) => [m.conv, m.ly]), [[A, "doi"]], "rời vẫn đánh dấu lại");
  G.configureUnreadGuard({ rowUnreadNow: () => null });
});

test("Uỷ ban lượt 22: bấm nút 'Đánh dấu chưa đọc' của Pancake (dòng vẫn giữ lớp unread suốt lần mở) ⇒ không hỏi, nút Đánh dấu đã đọc ẩn, rời không gửi", async () => {
  G.configureUnreadGuard({ rowUnreadNow: () => true });
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  assert.match(G.renderLetDriftButton(), />Đánh dấu đã đọc</);
  const before = changes;
  G.notePancakeMarkedUnread();
  assert.equal(changes, before + 1, "vẽ lại ngay");
  assert.equal(G.renderLetDriftButton(), "");
  assert.equal(await G.confirmLeaveBefore(B), true, "không hỏi");
  G.trackActiveConversation(B); await tick();
  assert.deepEqual(marks(), []);
  G.configureUnreadGuard({ rowUnreadNow: () => null });
});

// ---- 19/12 thầy: "test ở đức hiếu, ô cảnh báo bật, qua tuấn vinh ô cảnh báo vẫn đang ở đó" ----
const askNow = async (target) => {
  reply = (body) => (body && "tu" in body && !("ly" in body) ? { daTraLoi: false } : { ok: true });
  let ok = null;
  G.confirmLeaveBefore(target).then((v) => { ok = v; });
  await flush(); await flush();
  assert.match(G.renderLeaveConfirm(), /Cảnh báo/, "cảnh báo đang chờ");
  return () => ok;
};

test("hai tài khoản: đang có cảnh báo của người A thì đổi sang người B ⇒ cảnh báo đóng (như Quay lại); lần mở của A đánh dấu lại NGAY theo phiên A; B không thừa hưởng", async () => {
  G.configureUnreadGuard({ getPhien: async () => "phien-nguoi-A" });
  await G.refreshUnreadGuardSwitch(true);
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  const ok = await askNow(B);
  G.configureUnreadGuard({ getPhien: async () => "phien-nguoi-B" }); // tab khác đăng nhập người B (kho phiên chung đổi)
  G.endVisitsForUserChange();
  await flush();
  assert.equal(ok(), false, "Trợ lý không chuyển");
  assert.equal(G.renderLeaveConfirm(), "", "người B không thấy cảnh báo của A");
  assert.deepEqual(marks().map((m) => [m.conv, m.ly, m.phien]), [[A, "doi-nguoi", "phien-nguoi-A"]]);
  assert.equal(G.getCurrentVisit(), null);
  assert.equal(G.renderLetDriftButton(), "", "nút để trôi của A cũng mất");
  // B mở lại chính hội thoại đó: lần mở mới của B, không phải lần của A
  G.rememberRowState(A, false); G.trackActiveConversation(A);
  assert.equal(G.getCurrentVisit().wasUnread, false);
  G.configureUnreadGuard({ getPhien: async () => "phien-gia" });
});

test("đăng xuất khi đang có cảnh báo ⇒ cảnh báo đóng; lần rời đang chờ 20 giây của người cũ gửi ngay theo phiên cũ, không hiện dòng đỏ cho người sau", async () => {
  G.configureUnreadGuard({ getPhien: async () => "phien-cu" });
  await G.refreshUnreadGuardSwitch(true);
  G.rememberRowState(C, true); G.trackActiveConversation(C);
  G.rememberRowState(A, true); G.trackActiveConversation(A); // rời C: đang chờ 20 giây
  const ok = await askNow(B);
  reply = { loi: "Pancake báo lỗi (500)" };
  G.configureUnreadGuard({ getPhien: async () => "" });
  G.endVisitsForUserChange();
  await flush(); await flush();
  assert.equal(ok(), false);
  assert.deepEqual(marks().map((m) => [m.conv, m.phien]).sort(), [[A, "phien-cu"], [C, "phien-cu"]]);
  assert.deepEqual(G.getUnreadFailures(), [], "không có dòng đỏ của người cũ");
  await tick();
  assert.equal(marks().length, 2, "hẹn 20 giây cũ đã huỷ, không gửi lần hai");
  G.configureUnreadGuard({ getPhien: async () => "phien-gia" });
});

test("đang có cảnh báo thì người tự bấm dòng khác trong Pancake ⇒ cảnh báo đóng (Trợ lý không chuyển), lần rời theo luật thường", async () => {
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  const ok = await askNow(B);
  G.rememberRowState(C, false); G.trackActiveConversation(C); // bấm dòng C ở cột trái
  await flush();
  assert.equal(ok(), false);
  assert.equal(G.renderLeaveConfirm(), "");
  await tick();
  assert.deepEqual(marks().map((m) => [m.conv, m.ly]), [[A, "doi"]]);
});

test("Uỷ ban lượt 23: hội thoại đang mở sẵn lúc đổi người không tính là người mới mở lúc chưa đọc (không nút, không hỏi); mở hội thoại khác thì như thường", async () => {
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  G.endVisitsForUserChange();
  await flush();
  G.rememberRowState(A, true); // máy vừa đánh dấu lại A, Pancake vẫn để A mở
  G.trackActiveConversation(A);
  assert.equal(G.getCurrentVisit().wasUnread, false);
  assert.equal(G.renderLetDriftButton(), "");
  assert.equal(await G.confirmLeaveBefore(B), true, "không hỏi người mới về hội thoại họ không mở");
  G.rememberRowState(B, true); G.trackActiveConversation(B);
  assert.equal(G.getCurrentVisit().wasUnread, true, "lần mở sau của người mới tính như thường");
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  assert.equal(G.getCurrentVisit().wasUnread, true, "tự mở lại A sau đó thì tính như thường");
});
