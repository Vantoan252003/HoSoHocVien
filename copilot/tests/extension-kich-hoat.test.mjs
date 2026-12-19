// 17/12 thầy: bài kiểm giao diện tiện ích Chrome cho module KÍCH HOẠT KHOÁ HỌC trong thẻ Hồ sơ học viên.
import test, { mock } from "node:test";
import assert from "node:assert/strict";

globalThis.chrome = {
  storage: { local: { get: async () => ({ phien: "p" }), set: async () => {}, remove: async () => {} }, onChanged: { addListener: () => {} } },
  runtime: { sendMessage: (_m, cb) => cb({ ok: true }) },
};
const { appState } = await import("../extension/content/shared/app-state.js");
const { applyLiveCourse } = await import("../extension/content/profile-bridge/student-status.js");
const act = await import("../extension/content/profile-bridge/course-activate.js");

test("tiện ích Kích hoạt khoá: ẩn 0px với khoá đã kích hoạt; khoá chưa kích hoạt có nút, lịch dd/mm/yyyy, đếm ngược 10s Hoàn tác, điền tin đúng xưng hô & gói", async () => {
  appState.user = { id: "NS16", ten: "Sales 1", vai: "sales" };
  appState.render = () => {};
  const activeCourse = { ma: "A99002", sd: 20400, ed: 20568, bl: [] };
  assert.equal(act.renderCourseActivation(activeCourse, "111_2"), "", "khoá đang học: không chiếm chỗ");

  // Câu báo kích hoạt: đúng xưng hô + chỉ kèm chính sách bảo lưu cho gói cho phép bảo lưu
  const msgWithBl = act.buildActivationMessage({ bdChu: "17/12/2026", hetChu: "03/06/2027", choPhepBaoLuu: true, xung: "chị" });
  assert.match(msgWithBl, /Thầy đã kích hoạt khoá học cho chị rồi nha.*17\/12\/2026 – 03\/06\/2027/);
  assert.match(msgWithBl, /Chính sách BẢO LƯU[\s\S]*Nếu chị có việc bận/);
  const msgTuHoc = act.buildActivationMessage({ bdChu: "17/12/2026", hetChu: "03/06/2027", choPhepBaoLuu: false, xung: "anh" });
  assert.match(msgTuHoc, /Thầy đã kích hoạt khoá học cho anh rồi nha/);
  assert.doesNotMatch(msgTuHoc, /Chính sách BẢO LƯU/, "gói Tự học không kèm chính sách bảo lưu");

  // Khoá chưa kích hoạt: hiện nút Kích hoạt khoá
  const unact = { ma: "A99001", sd: null, ed: null, rd: 20360, bl: [] };
  const collapsed = act.renderCourseActivation(unact, "111_1");
  assert.match(collapsed, /id="actOpenBtn"[^>]*>Kích hoạt khoá<\/button>/);

  // Mở form: dùng date-field (không dùng input type=date), có xem trước thời hạn. 18/12: không còn ô lý do quá hạn
  const s = act.getActivationState("111_1");
  Object.assign(s, {
    open: true,
    courseCode: "A99001",
    live: { id: 101, ma: "A99001", goi: "20W", choPhepBaoLuu: true, xung: "chị", hanKh: "2027-04-01", hanKhChu: "01/04/2027", tuChu: "ngày đăng ký 01/10", deXuatNgay: "2026-12-17" },
    sd: "2027-05-01",
    reason: "",
    preview: { loi: null, canhBao: [], bd: "2027-05-01", bdChu: "01/05/2027", het: "2027-10-16", hetChu: "16/10/2027", soNgay: 168 },
  });
  const formHtml = act.renderCourseActivation(unact, "111_1");
  assert.match(formHtml, /id="actStart"/);
  assert.doesNotMatch(formHtml, /type="date"/, "không dùng input type=date trần");
  assert.match(formHtml, /01\/05\/2027 → 16\/10\/2027/);
  assert.doesNotMatch(formHtml, /id="actReason"/, "18/12: bỏ ô lý do quá hạn");
  assert.doesNotMatch(formHtml, /id="actSubmitBtn"[^>]* disabled/);

  // Bấm Hoàn tác trong 10 giây đếm ngược → huỷ không gửi
  const called = [];
  globalThis.chrome.runtime.sendMessage = (m, cb) => {
    called.push(m);
    cb({ ok: true, id: 101, ma: "A99001", bd: "2027-05-01", bdChu: "01/05/2027", het: "2027-10-16", hetChu: "16/10/2027", choPhepBaoLuu: true, xung: "chị" });
  };
  mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  try {
    act.startActivationCountdown("111_1");
    assert.match(act.renderCourseActivation(unact, "111_1"), /id="actRing"[\s\S]*id="actCancelWaitBtn">Hoàn tác<\/button>/);
    act.cancelActivationCountdown("111_1");
    mock.timers.tick(11_000);
    assert.equal(called.length, 0, "Hoàn tác trong 10 giây: chưa gọi /chot");

    // Chạy hết 10 giây → gọi /chot và gọi callback cập nhật live card
    let updated = null;
    act.startActivationCountdown("111_1", (conv, patch) => { updated = { conv, patch }; });
    mock.timers.tick(10_250);
    mock.timers.reset();
    await new Promise((r) => setTimeout(r, 15));
    // 18/12: thẻ còn tự đọc /xem một lần (hết hạn kích hoạt chưa) — chỉ đếm lệnh ghi
    const ghi = called.filter((m) => !/\/xem$/.test(m.path));
    assert.equal(ghi.length, 1, JSON.stringify(called.map((m) => m.path)));
    assert.match(ghi[0].path, /\/api\/kich-hoat\/chot$/);
    assert.deepEqual(updated, { conv: "111_1", patch: { ma: "A99001", bd: "2027-05-01", het: "2027-10-16" } });
    // Sau khi xong hiện dải xác nhận + nút Điền tin báo học viên + Hoàn tác
    const doneHtml = act.renderCourseActivation({ ...unact, sd: 20574, ed: 20742 }, "111_1");
    assert.match(doneHtml, /✓ Đã kích hoạt A99001: 01\/05\/2027 → 16\/10\/2027[\s\S]*id="actFillMsgBtn"[\s\S]*id="actUndoSavedBtn"/);
  } finally {
    mock.timers.reset();
    act.resetActivationState("111_1");
  }

  // applyLiveCourse: cập nhật ngay sang Đang học, và hoàn tác (bd: null, het: null) trả về Chưa kích hoạt
  const overlaid = applyLiveCourse(unact, [{ ma: "A99001", bd: "2026-12-17", het: "2027-06-03" }]);
  assert.ok(overlaid.sd != null && overlaid.ed != null);
  const reverted = applyLiveCourse(overlaid, [{ ma: "A99001", bd: null, het: null }]);
  assert.equal(reverted.sd, null);
  assert.equal(reverted.ed, null);
});


test("18/12 thầy: khoá Hết hạn kích hoạt (thẻ có hkHet, hk do app tính lúc dựng thẻ): ô trạng thái 'Hết hạn kích hoạt', nút Kích hoạt xám ngay + dòng hạn; vẫn hỏi /xem một lần vì Quản lý có thể vừa mở lại; khoá thường không hỏi; web chặn thì hiện nguyên câu", async () => {
  const { getCourseStatus, getCourseRank } = await import("../extension/content/profile-bridge/student-status.js");
  appState.user = { id: "NS16", ten: "Sales 1", vai: "sales" };
  appState.render = () => {};
  const CAU = "Khoá A99005 đã hết hạn kích hoạt ngày 01/06/2026 (6 tháng từ ngày đăng ký 01/12/2025). Không kích hoạt, không đổi ngày đăng ký được nữa. Cần Quản lý mở lại trên web Hồ sơ.";
  const khoa = (ma, het) => ({ id: 105, ma, chuaKichHoat: true, hetHanKh: het, hanKhChu: "01/06/2026", moLai: null });
  const hk = Math.round(Date.parse("2026-06-01") / 864e5);
  let traVe = { khoa: [khoa("A99005", true)] };
  const goi = [];
  globalThis.chrome.runtime.sendMessage = (m, cb) => { goi.push(m.path); cb(traVe); };
  const daHoi = () => goi.filter((p) => /kich-hoat/.test(p)).length;
  const today = hk + 200;

  // ô trạng thái: theo hkHet; không có trường (app không trả lời lúc dựng thẻ) thì không đoán
  const het = { ma: "A99005", sd: null, ed: null, rd: hk - 182, bl: [], hkHet: true, hk };
  assert.deepEqual(getCourseStatus(het, today), ["Hết hạn kích hoạt", "tt-mute"]);
  assert.deepEqual(getCourseStatus({ ...het, hkHet: undefined }, today), ["Chưa kích hoạt", "tt-mute"]);
  assert.deepEqual(getCourseStatus({ ...het, hkHet: undefined, hkMoLai: true }, today), ["Chưa kích hoạt", "tt-mute"], "Quản lý đã mở lại: như thường");
  assert.ok(getCourseRank(het, today) > getCourseRank({ ...het, hkHet: undefined }, today), "khoá hết hạn xếp sau");

  // khoá thường: nút thường, không hỏi gì
  act.resetActivationState("555_3");
  assert.match(act.renderCourseActivation({ ...het, ma: "A99007", hkHet: undefined }, "555_3"), /id="actOpenBtn" style="[^"]*">Kích hoạt khoá/);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(daHoi(), 0, "khoá thường: không gọi /xem");

  // thẻ có hkHet: nút xám NGAY lần vẽ đầu, hạn lấy từ hk; rồi hỏi /xem đúng một lần
  act.resetActivationState("555_1");
  const html = act.renderCourseActivation(het, "555_1");
  assert.match(html, /Hết hạn kích hoạt 01\/06\/2026 · cần Quản lý mở lại trên web/);
  assert.match(html, /id="actOpenBtn"[^>]* disabled[^>]*>Kích hoạt khoá/, "nút xám, tắt ngay");
  await new Promise((r) => setTimeout(r, 20));
  act.renderCourseActivation(het, "555_1");
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(goi.filter((p) => /kich-hoat/.test(p)), ["/api/kich-hoat/xem"], "hỏi đúng một lần");
  assert.match(act.renderCourseActivation(het, "555_1"), /id="actOpenBtn"[^>]* disabled/, "web xác nhận vẫn hết hạn: giữ xám");
  // bấm vào (đường nào đó vẫn mở được form): đọc thấy hết hạn thì về dòng gọn, không mở form
  await act.openActivation("555_1", "A99005");
  const s = act.getActivationState("555_1");
  assert.equal(s.open, false);

  // Quản lý mở lại giữa ngày: thẻ sáng còn hkHet, /xem nói hết hạn = false ⇒ nút thường
  act.resetActivationState("555_2");
  traVe = { khoa: [{ ...khoa("A99006", false), moLai: { ngay: "2026-12-18", ai: "QL Giả · NS99", lyDo: "ốm dài", han: "2026-06-01" } }] };
  const moLai = { ...het, ma: "A99006" };
  act.renderCourseActivation(moLai, "555_2");
  await new Promise((r) => setTimeout(r, 20));
  assert.doesNotMatch(act.renderCourseActivation(moLai, "555_2"), /disabled|Hết hạn kích hoạt/);
  // thẻ dựng lại khoá MỚI mỗi lần vẽ (không sửa trên bản sao): đi qua applyActivationProbe như student-card
  const veLai = act.applyActivationProbe({ ...moLai }, "555_2");
  assert.deepEqual(getCourseStatus(veLai, today), ["Chưa kích hoạt", "tt-mute"], "SXD + Uỷ ban lượt 5: ô trạng thái đổi ngay, không chờ sáng mai");
  assert.deepEqual(getCourseStatus(act.applyActivationProbe({ ...het }, "555_1"), today), ["Hết hạn kích hoạt", "tt-mute"], "web vẫn nói hết hạn: giữ");
  assert.deepEqual(getCourseStatus(act.applyActivationProbe({ ...het, hkHet: undefined }, "555_1"), today), ["Hết hạn kích hoạt", "tt-mute"], "web nói hết hạn mà thẻ chưa biết: theo web");
  assert.equal(act.applyActivationProbe({ ...het, ma: "A99999" }, "555_2").hkHet, true, "khoá khác: không đụng");

  // /xem lỗi: giữ xám theo thẻ, không hỏi lại liên tục
  act.resetActivationState("555_4");
  traVe = { loi: "Chưa kết nối được máy chủ Trợ lý." };
  const truoc = daHoi();
  act.renderCourseActivation({ ...het, ma: "A99008" }, "555_4");
  await new Promise((r) => setTimeout(r, 20));
  assert.match(act.renderCourseActivation({ ...het, ma: "A99008" }, "555_4"), /id="actOpenBtn"[^>]* disabled/);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(daHoi() - truoc, 1, "lỗi thì chỉ hỏi một lần");

  // form đang mở mà web chặn (vd vừa qua hạn): câu chặn nguyên văn, nút Kích hoạt tắt, không có ô lý do
  Object.assign(s, { open: true, courseCode: "A99005", live: khoa("A99005", false), sd: "2026-12-18", preview: { loi: CAU } });
  const form = act.renderCourseActivation({ ...het, hkHet: undefined }, "555_1");
  assert.ok(form.includes(CAU), "hiện nguyên câu của web");
  assert.match(form, /id="actSubmitBtn"[^>]* disabled/);
  assert.doesNotMatch(form, /actReason/);
  act.startActivationCountdown("555_1");
  assert.equal(s.wait, null, "web chặn thì không đếm ngược, không gửi");
  for (const c of ["555_1", "555_2", "555_3", "555_4"]) act.resetActivationState(c);
});

// Uỷ ban 18/12 lượt 5: vẽ qua đúng đường của thẻ thật (renderStudentCard dựng khoá mới mỗi lần vẽ)
test("Uỷ ban lượt 5: thẻ học viên thật: khoá hkHet ghi 'Hết hạn kích hoạt' ở ô trạng thái VÀ hàng Thời gian; Quản lý mở lại giữa ngày (/xem nói chưa hết hạn) thì cả hai đổi ngay theo nút", async () => {
  const card = await import("../extension/content/profile-bridge/student-card.js");
  const hk = Math.round(Date.parse("2026-06-01") / 864e5);
  const course = { k: "A99011", ma: "A99011", goi: "20W", khoa: "NLCB", sd: null, ed: null, rd: hk - 182, bl: [], them: [], hkHet: true, hk, laCuaHoiThoai: true };
  let moLai = false;
  globalThis.chrome.runtime.sendMessage = (m, cb) => {
    if (/\/the-hv$/.test(m.path)) return cb({ ngay: hk + 200, the: [{ ...course }] });
    if (/\/kich-hoat\/xem$/.test(m.path)) return cb({ khoa: [{ id: 111, ma: "A99011", chuaKichHoat: true, hetHanKh: !moLai, hanKhChu: "01/06/2026" }] });
    cb({});
  };
  // vẽ lần 1 nạp thẻ, lần 2 thấy khoá và hỏi /xem, lần 3 là thứ người dùng thấy
  const nghi = () => new Promise((r) => setTimeout(r, 30));
  const ve = async () => { card.renderStudentCard({ hideReceipt: true }); await nghi(); card.renderStudentCard({ hideReceipt: true }); await nghi(); return card.renderStudentCard({ hideReceipt: true }); };
  Object.assign(appState, { user: { id: "NS16", ten: "Sales 1", vai: "sales" }, activeConvId: "777_1", render: () => {} });
  act.resetActivationState("777_1");
  let html = await ve();
  assert.match(html, /Hết hạn kích hoạt/, "ô trạng thái");
  assert.match(html, /Thời gian[\s\S]*Hết hạn kích hoạt 01\/06(\/2026)? · đăng ký/, "hàng Thời gian không ghi Chưa kích hoạt (ngày năm nay dd\/mm, theo cách viết chung)");
  assert.doesNotMatch(html, /Chưa kích hoạt/);
  assert.match(html, /id="actOpenBtn"[^>]* disabled/);
  // Quản lý mở lại giữa ngày: hội thoại khác, thẻ sáng vẫn hkHet, /xem nói chưa hết hạn
  moLai = true;
  appState.activeConvId = "777_2";
  act.resetActivationState("777_2");
  html = await ve();
  assert.doesNotMatch(html, /Hết hạn kích hoạt/, "ô trạng thái và hàng Thời gian đổi ngay");
  assert.match(html, /Chưa kích hoạt · đăng ký/);
  assert.doesNotMatch(html, /id="actOpenBtn"[^>]* disabled/, "nút bật lại");
  act.resetActivationState("777_1"); act.resetActivationState("777_2");
});

test("19/12 thầy \"GV ko có quyền\": GV không thấy khối Kích hoạt khoá ở mọi trạng thái; CSKH, Sales, Quản lý (kể cả xem dưới dạng GV) vẫn thấy", () => {
  appState.render = () => {};
  const unact = { ma: "A99101", sd: null, ed: null, rd: 20360, bl: [] };
  const expired = { ma: "A99102", sd: null, ed: null, rd: 20000, bl: [], hkHet: true, hk: 20180 };
  const s = act.getActivationState("111_91");
  const sOpen = act.getActivationState("111_92");
  Object.assign(sOpen, { open: true, courseCode: "A99101", live: { id: 1, ma: "A99101", goi: "20W", hanKhChu: "01/04/2027", deXuatNgay: "2026-12-19" }, sd: "2026-12-20", preview: null });
  const sDone = act.getActivationState("111_93");
  sDone.done = { ma: "A99101", bdChu: "19/12/2026", hetChu: "05/06/2027" };
  const ve = () => [act.renderCourseActivation(unact, "111_91"), act.renderCourseActivation(expired, "111_94"),
    act.renderCourseActivation(unact, "111_92"), act.renderCourseActivation(unact, "111_93")];

  appState.user = { id: "NS01", ten: "GV 1", vai: "gv" }; appState.viewAs = null;
  const goi = [], cu = globalThis.chrome.runtime.sendMessage;
  globalThis.chrome.runtime.sendMessage = (m, cb) => { goi.push(m); cb({ ok: true, khoa: [] }); };
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    assert.equal(act.canActivate(), false);
    assert.deepEqual(ve(), ["", "", "", ""], "GV: chưa kích hoạt, hết hạn, form đang mở, vừa kích hoạt xong — đều 0px");
    assert.doesNotThrow(() => act.bindCourseActivation(unact, "111_91", () => {}), "GV: không gắn nút");
    mock.timers.tick(10);
    assert.deepEqual(goi, [], "GV: khoá hết hạn cũng không hỏi /xem");
    assert.ok(!s.probe);
  } finally { mock.timers.reset(); globalThis.chrome.runtime.sendMessage = cu; }

  for (const [user, viewAs] of [[{ id: "NS14", ten: "CSKH 1", vai: "cskh" }, null], [{ id: "NS16", ten: "Sales 1", vai: "sales" }, null],
    [{ id: "NS12", ten: "QL", vai: "ql" }, null], [{ id: "NS12", ten: "QL", vai: "ql" }, "gv"]]) {
    appState.user = user; appState.viewAs = viewAs;
    assert.equal(act.canActivate(), true, `${user.vai}${viewAs ? " xem dưới dạng " + viewAs : ""}`);
    const [chua, , form, xong] = ve();
    assert.match(chua, /id="actOpenBtn"[^>]*>Kích hoạt khoá<\/button>/, user.vai);
    assert.match(form, /id="actStart"/, user.vai);
    assert.match(xong, /Đã kích hoạt A99101/, user.vai);
  }
  appState.user = null;
  assert.equal(act.canActivate(), false, "chưa đăng nhập: như cũ, không hiện");
  appState.viewAs = null;
});
