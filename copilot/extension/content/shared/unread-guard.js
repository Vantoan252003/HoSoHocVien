// 18/12 thầy: "tính năng đánh dấu chưa đọc một hội thoại bất kỳ khi GV bấm vào, miễn là hội thoại đó là hội thoại chưa đọc,
// nếu vào một hội thoại đã đọc thì việc này ko xảy ra. Nhằm tránh rủi ro trôi khi tool giờ đẩy tự động qua một hội thoại khác
// quá dễ." · "tôi nhắc lại là cái này áp dụng với ai xài tool, chứ ko chỉ GV".
// Lớp 2, tầng chung của khung Trợ lý, cho MỌI vai (GV, Sales, CSKH, Quản lý):
//   - mở một hội thoại: nhớ lúc đó nó đang chưa đọc hay đã đọc (dấu chưa đọc của dòng ở cột trái, đọc TRƯỚC khi Pancake xoá);
//   - RỜI hội thoại (đổi hội thoại, công cụ tự đẩy, đóng tab): lúc mở chưa đọc mà chưa xử lý ⇒ nhờ máy chủ đánh dấu lại chưa đọc.
//     Máy chủ tự xem người dùng đã gửi tin cho khách sau lúc mở chưa (đã gửi = đã xử lý, luôn tính).
//     Chờ GRACE_MS sau khi rời mới gửi: việc trong khung còn đang đếm 10 giây Hoàn tác (vd Tạo hồ sơ) báo xong muộn vẫn kịp.
//   - việc trong khung do từng Sở báo đã xử lý qua markConversationHandled(conv, nguồn); Hoàn tác thì unmarkConversationHandled.
//   - đánh dấu hỏng ⇒ dòng đỏ "Chưa đánh dấu lại được hội thoại X", bấm vào là quay về. Không hỏng im lặng.
// 18/12 thầy chốt lối để trôi: "Làm cho tôi nút "Đánh dấu đã đọc", như một dạng lừa nhân viên rằng cái này có thể dìm tin nhắn
// xuống, thực ra ta chỉ KHÔNG làm gì, chứ ko phải thực sự đánh dấu đã đọc hội thoại đó (vì nhân viên đã làm rồi)".
//   ⇒ nút chỉ hiện khi hội thoại đang mở thuộc diện sẽ bị đánh dấu lại; bấm = đã xử lý với lý do "de-troi", không gọi Pancake,
//     máy chủ ghi lịch sử (ai, lúc nào, hội thoại nào) cho Quản lý xem.
// Ngoài trạng thái chưa đọc KHÔNG đổi gì trên Pancake. Công tắc ở máy chủ (data-private/chua-doc/che-do.json), mặc định TẮT:
// chưa bật thì module không đọc cột trái, không gửi gì, không hiện nút.

// Hỏi công tắc mỗi phút (trước là 5 phút: thầy bật công tắc lúc 13:21, tiện ích nạp trước đó còn TẮT tới 5 phút, ca mở ngay lúc tải).
const CHECK_MS = 60e3;
const MAX_FAILURES = 5;
// 20 giây: Tạo hồ sơ đếm 10 giây Hoàn tác rồi còn lượt gọi máy chủ (tạo hồ sơ + ghi chú Pancake) vài giây (SCT 18/12).
export const GRACE_MS = 20e3;
export const LET_DRIFT = "de-troi";

const state = {
  enabled: false,
  checkedAt: 0,
  checking: null,
  current: null, // { conv, wasUnread, at, name, handled: Set, sendFailed }
  pending: new Map(), // conv -> { visit, reason, timer }: đã rời, chờ hết GRACE_MS
  rows: new Map(), // conv -> { unread: boolean, at }: dấu chưa đọc nhìn thấy gần nhất ở cột trái
  loose: new Map(), // conv -> Set(nguồn): báo khi chưa có lần mở nào (công tắc tắt, bài kiểm của Sở); bỏ khi mở lần mới
  failures: [], // [{ conv, name, loi, at }]
  history: [], // Quản lý: lịch sử bấm "Đánh dấu đã đọc" [{ luc, ten, conv, khach }]
  phien: "", // phiên đọc gần nhất: đóng tab phải gửi NGAY, không kịp chờ đọc kho của Chrome (Uỷ ban lượt 15)
  pre: null, // { conv, at }: máy chủ báo chưa đọc ngay TRƯỚC khi Trợ lý tải lại trang để mở (c3); dùng cho lần mở đầu tiên
};

let deps = {
  api: async () => ({ loi: "chưa nối" }),
  getPhien: async () => "",
  now: () => Date.now(),
  schedule: (fn, ms) => setTimeout(fn, ms),
  cancel: (timer) => clearTimeout(timer),
  onChange: () => {},
  open: async () => {},
  isManager: () => false,
  rowUnreadNow: () => null, // tiện ích: dòng của hội thoại ĐANG có dấu chưa đọc không (người vừa tự đánh dấu bằng Pancake)
  savePre: () => {}, // tiện ích: cất { conv, at } qua lần tải lại trang (c3)
  log: () => {}, // tiện ích: console.debug "[Trợ lý chưa đọc]" (chỉ mã hội thoại, không tên, không nội dung) để soi khi thử thật
};

/** Nối module với tiện ích (index.js) hoặc với bài kiểm. */
export function configureUnreadGuard(next) {
  deps = { ...deps, ...next };
}

/** Chỉ cho bài kiểm. */
export function resetUnreadGuard() {
  for (const p of state.pending.values()) deps.cancel(p.timer);
  Object.assign(state, { enabled: false, checkedAt: 0, checking: null, current: null, failures: [], history: [], phien: "", carried: null, pre: null });
  state.pending.clear();
  state.rows.clear();
  state.loose.clear();
  if (confirmBox) { confirmBox.resolve(false); confirmBox = null; }
}

export const isUnreadGuardOn = () => state.enabled;
export const getUnreadFailures = () => state.failures.slice();
export const getCurrentVisit = () => (state.current ? { ...state.current, handled: [...state.current.handled] } : null);

/** Hỏi máy chủ công tắc (5 phút một lần, hoặc khi đổi người đăng nhập: force). Máy chủ cũ, lỗi mạng ⇒ TẮT. */
export async function refreshUnreadGuardSwitch(force = false) {
  if (!force && deps.now() - state.checkedAt < CHECK_MS) return state.enabled;
  if (state.checking) return state.checking;
  state.checking = (async () => {
    const phien = await deps.getPhien();
    state.phien = phien || "";
    const r = phien ? await deps.api("/api/chua-doc/che-do", "POST", { phien }).catch(() => null) : null;
    const on = r?.bat === true;
    if (!on && state.enabled) { // vừa tắt: bỏ mọi lần rời đang chờ, không gửi gì
      for (const p of state.pending.values()) deps.cancel(p.timer);
      state.pending.clear();
    }
    if (on !== state.enabled) deps.log("cong-tac", on ? "BAT" : "TAT");
    state.enabled = on;
    state.checkedAt = deps.now();
    state.checking = null;
    await loadHistory(phien);
    return on;
  })();
  return state.checking;
}

// ---- Hàm chung cho các Sở --------------------------------------------------------------------------------------------
/** Hội thoại này đã được xử lý. `source`: tên ngắn của việc ("checklist", "tao-ho-so"…, hoặc LET_DRIFT cho nút để trôi).
 *  Rời đi sau đó thì KHÔNG đánh dấu lại chưa đọc. Báo muộn (đã rời nhưng còn trong GRACE_MS) vẫn tính. */
export function markConversationHandled(conv, source = "khung") {
  const visits = visitsOf(conv);
  for (const visit of visits) visit.handled.add(String(source));
  if (!visits.length && conv) {
    const id = String(conv);
    if (!state.loose.has(id)) state.loose.set(id, new Set());
    state.loose.get(id).add(String(source));
  }
}

/** Người bấm nút "Đánh dấu chưa đọc" của chính Pancake (thanh đầu hội thoại đang mở): coi là đã xử lý, không hỏi, rời không
 * đánh dấu lại, ẩn nút "Đánh dấu đã đọc". Uỷ ban lượt 22: Pancake GIỮ lớp "unread" trên dòng đang mở suốt lần mở, nên
 * không thể suy ra cú bấm này từ dấu trên dòng; phải bắt chính cú bấm. */
export function notePancakeMarkedUnread() {
  const visit = state.current;
  if (!visit || visit.handled.has("pancake-chua-doc")) return;
  visit.handled.add("pancake-chua-doc");
  deps.log("pancake-chua-doc", visit.conv);
  deps.onChange();
}

/** Hoàn tác việc vừa báo: bỏ đúng nguồn đó. Còn nguồn khác thì vẫn tính đã xử lý. */
export function unmarkConversationHandled(conv, source = "khung") {
  for (const visit of visitsOf(conv)) visit.handled.delete(String(source));
  const set = state.loose.get(String(conv || ""));
  if (set) { set.delete(String(source)); if (!set.size) state.loose.delete(String(conv)); }
}

export const isConversationHandled = (conv) =>
  visitsOf(conv).some((visit) => visit.handled.size > 0) || Boolean(state.loose.get(String(conv || ""))?.size);

/** Báo từ chỗ theo dõi gửi lỗi (Facebook báo tin không tới): tin trang ghi nhận nhưng khách không nhận ⇒ chưa xử lý. */
export function noteSendFailure(conv) {
  for (const visit of visitsOf(conv)) visit.sendFailed = true;
}

function visitsOf(conv) {
  const id = String(conv || "");
  if (!id) return [];
  return [state.current?.conv === id ? state.current : null, state.pending.get(id)?.visit].filter(Boolean);
}

// ---- Cột trái --------------------------------------------------------------------------------------------------------
/** Ghi dấu chưa đọc của một dòng ở cột trái (null = không biết, bỏ qua). */
export function rememberRowState(conv, unread) {
  if (!conv || typeof unread !== "boolean") return;
  if (state.current?.conv === String(conv)) { // hội thoại đang mở: giữ giá trị lúc mở
    if (!unread) state.current.sawRead = true; // đã thấy Pancake xoá dấu trong lần mở này
    return;
  }
  state.rows.set(String(conv), { unread, at: deps.now() });
}

// ---- Mở / rời --------------------------------------------------------------------------------------------------------
/** Gọi mỗi nhịp với hội thoại đang mở (null khi không đọc được: bỏ qua, không coi là rời). */
// Ghi lần mở LUÔN (chỉ trong bộ nhớ), kể cả lúc chưa biết công tắc: ca mở ngay lúc tải 18/12, thầy "bấm ngay đầu lúc vào pancake",
// lúc đó tiện ích chưa hỏi xong công tắc nên cú bấm đầu bị bỏ. Công tắc chỉ quyết lúc GỬI (settle hỏi lại nếu đang tắt).
export function trackActiveConversation(conv, name = "") {
  if (!conv) return;
  const id = String(conv);
  if (state.current?.conv === id) { // cùng lần mở (bấm dòng rồi nhịp quét thấy): chỉ bổ sung tên khách nếu chưa có
    if (!state.current.name && name) state.current.name = String(name).slice(0, 60);
    return;
  }
  // 19/12 thầy: cảnh báo đang chờ mà hội thoại đang mở đổi bằng đường khác (bấm dòng trong Pancake, F5, ?c_id=) ⇒ cảnh báo
  // tự đóng, tính như Quay lại (Trợ lý không chuyển nữa). Lần rời hội thoại cũ vẫn theo luật thường.
  if (confirmBox) closeLeaveConfirm("doi-hoi-thoai");
  const left = state.current;
  const back = state.pending.get(id);
  if (back) {
    // Quay lại hội thoại vừa rời (còn trong GRACE_MS): tiếp tục lần mở cũ, không gửi.
    deps.cancel(back.timer);
    state.pending.delete(id);
    state.current = back.visit;
  } else {
    // Lần mở mới: dấu chưa đọc lấy từ lần thấy TRƯỚC (lúc bấm, hoặc nhịp quét trước khi Pancake xoá dấu).
    // phien: của người ĐANG đăng nhập lúc mở. Đổi người giữa chừng thì lần mở này vẫn được đánh dấu lại theo người cũ (19/12).
    // Hội thoại đang mở sẵn lúc đổi người (Uỷ ban lượt 23): người mới không tự mở nó, lần ghé này không tính là "lúc mở chưa đọc".
    const carried = state.carried === id;
    state.carried = null;
    const pre = state.pre?.conv === id; // c3: chỉ lần mở đầu tiên sau khi tải lại, đúng hội thoại đã hỏi
    state.pre = null;
    state.current = { conv: id, wasUnread: !carried && (state.rows.get(id)?.unread === true || pre), at: deps.now(), name: String(name || "").slice(0, 60), handled: new Set(), sendFailed: false, phien: state.phien || "" };
    if (!state.current.phien) {
      const visit = state.current;
      Promise.resolve(deps.getPhien()).then((p) => { if (!visit.phien) visit.phien = p || ""; }).catch(() => {});
    }
    state.loose.delete(id); // đã xử lý chỉ tính cho lần mở đó
    deps.log("mo", id, carried ? "mo san luc doi nguoi" : state.current.wasUnread ? (pre ? "luc mo CHUA DOC (hoi truoc khi tai)" : "luc mo CHUA DOC") : (state.rows.has(id) ? "luc mo da doc" : "chua thay dong nay o cot trai"));
  }
  state.rows.set(id, { unread: false, at: deps.now() }); // đang mở thì Pancake coi là đã đọc
  if (left) leave(left, "doi");
}

// ---- Mở bằng cách tải lại trang (?c_id=) -------------------------------------------------------------------------------
// 19/12 thầy (c3): "vá luôn đi. Sao ko tìm cách nào gọn để xác định một hội thoại chưa đọc nhỉ" · duyệt cách tra: "cho thử đi".
// Trợ lý không thấy dòng ở cột trái thì tải lại trang với ?c_id=: không đọc được dấu chưa đọc trước khi Pancake xoá.
// Trước khi tải, hỏi máy chủ (máy chủ chỉ ĐỌC Pancake). Chưa đọc ⇒ cất qua lần tải; trang mới coi lần mở đầu tiên đúng hội thoại
// đó là "lúc mở chưa đọc". Không biết, quá giờ, công tắc tắt ⇒ làm như cũ. Cất tối đa 60 giây, dùng một lần.
const PRE_ASK_MS = 3500;
const PRE_KEEP_MS = 60e3;

/** Gọi ngay trước khi tải lại trang để mở conv. true / false / null (không biết). */
export async function askStateBeforeReload(conv) {
  const id = String(conv || "");
  if (!id || !(await refreshUnreadGuardSwitch())) return null;
  const phien = await deps.getPhien();
  if (!phien) return null;
  let timer = null;
  const r = await Promise.race([
    deps.api("/api/chua-doc/trang-thai", "POST", { phien, conv: id }).catch(() => null),
    new Promise((resolve) => { timer = deps.schedule(() => resolve(null), PRE_ASK_MS); }),
  ]);
  deps.cancel(timer);
  const unread = typeof r?.chuaDoc === "boolean" ? r.chuaDoc : null;
  deps.log("hoi-truoc", id, unread === null ? "khong ro" : unread ? "CHUA DOC" : "da doc");
  if (unread === true) {
    try { await deps.savePre({ conv: id, at: deps.now() }); } catch { /* không cất được: làm như cũ */ }
  }
  return unread;
}

/** Trang vừa tải, TRƯỚC lần mở đầu tiên: nhận điều đã cất trước khi tải (askStateBeforeReload). */
export function applyStateBeforeReload(pre) {
  const at = Number(pre?.at);
  if (!pre?.conv || state.current || !(at <= deps.now() + 5e3) || deps.now() - at > PRE_KEEP_MS) return false;
  state.pre = { conv: String(pre.conv), at };
  return true;
}

/** Đóng tab, tải lại trang: rời hội thoại đang mở, gửi NGAY mọi lần rời đang chờ (trang sắp mất). */
export function leaveOnPageHide() {
  // Không chờ được câu trả lời công tắc lúc trang sắp mất. Biết chắc đang TẮT (vừa hỏi) ⇒ không gửi gì.
  // Chưa biết (chưa hỏi xong lần nào, hoặc đã cũ) ⇒ gửi luôn, máy chủ tự từ chối (403) nếu tắt.
  if (!state.enabled && state.checkedAt && deps.now() - state.checkedAt < CHECK_MS) {
    state.current = null;
    for (const p of state.pending.values()) deps.cancel(p.timer);
    state.pending.clear();
    return;
  }
  if (state.current) { const left = state.current; state.current = null; leave(left, "dong-tab"); }
  for (const [conv, p] of [...state.pending]) {
    deps.cancel(p.timer);
    state.pending.delete(conv);
    settle(p.visit, p.reason === "doi" ? "dong-tab" : p.reason);
  }
}

function leave(visit, reason) {
  deps.log("roi", visit.conv, reason, !visit.wasUnread ? "khong lam gi (luc mo da doc)" : visit.handled.size ? `da xu ly: ${[...visit.handled].join(",")}` : "cho roi danh dau lai");
  if (!visit.wasUnread || visit.handled.size) return;
  const entry = { visit, reason, timer: null };
  state.pending.set(visit.conv, entry);
  if (reason === "dong-tab") { state.pending.delete(visit.conv); settle(visit, reason); return; }
  entry.timer = deps.schedule(() => {
    if (state.pending.get(visit.conv) !== entry) return;
    state.pending.delete(visit.conv);
    settle(visit, reason);
  }, GRACE_MS);
}

async function settle(visit, reason) {
  if (!visit.wasUnread || visit.handled.size) { deps.log("bo", visit.conv, "da xu ly trong luc cho"); return null; }
  if (reason !== "dong-tab" && !state.enabled && !(await refreshUnreadGuardSwitch(true))) { deps.log("bo", visit.conv, "cong tac tat"); return null; }
  if (visit.handled.size) return null; // báo xử lý trong lúc hỏi công tắc
  return sendMark(visit, reason);
}

async function sendMark(visit, reason, { quiet = false } = {}) {
  // Đóng tab (Uỷ ban lượt 15, Chrome thật): sau một lần await trang đã mất, tin không đi. Dùng phiên đã nhớ để gửi ngay
  // trong cùng nhịp; lệnh đi qua tiện ích nền, nền vẫn chạy tiếp khi tab đã đóng.
  // Phiên của người đã mở hội thoại (19/12: đổi người giữa chừng thì vẫn tính cho người cũ).
  const phien = visit.phien || (reason === "dong-tab" && state.phien ? state.phien : await deps.getPhien());
  const body = { phien, conv: visit.conv, tu: visit.at, ly: reason, ...(visit.sendFailed ? { guiLoi: true } : {}) };
  const r = await deps.api("/api/chua-doc/danh-dau", "POST", body).catch((e) => ({ loi: String(e?.message || e) }));
  deps.log("gui", visit.conv, reason, r?.ok ? (r.boQua || "da danh dau lai") : `LOI: ${r?.loi || "khong ro"}`);
  if (r?.ok) {
    state.rows.set(visit.conv, { unread: true, at: deps.now() });
    state.failures = state.failures.filter((f) => f.conv !== visit.conv);
  } else if (!quiet) {
    state.failures = [{ conv: visit.conv, name: visit.name, loi: String(r?.loi || "không rõ lỗi").slice(0, 120), at: deps.now() },
      ...state.failures.filter((f) => f.conv !== visit.conv)].slice(0, MAX_FAILURES);
  }
  deps.onChange();
  return r;
}

/** Bấm dòng đỏ: quay về hội thoại đó (người dùng tự xử lý hoặc tự đánh dấu chưa đọc), rồi bỏ dòng. */
export async function returnToFailed(conv) {
  const id = String(conv || "");
  state.failures = state.failures.filter((f) => f.conv !== id);
  deps.onChange();
  await deps.open(id);
}

// ---- Cảnh báo trước khi Trợ lý chuyển hội thoại (lớp 1) ------------------------------------------------------------
// 18/12 thầy: "hiện việc lỡ bấm và bị điều hướng qua hội thoại khác quá dễ" ⇒ "hướng 1 như ông nói đi, nhưng chỉ hiện cảnh
// báo: Cảnh báo: hội thoại chưa được [Đánh dấu chưa đọc]. Chuyển qua hội thoại khác bây giờ? (kiểu vậy), rồi nếu vẫn ok thì chuyển".
// Rồi: "câu chữ thường, không có nút. Vì nút đánh dấu chưa đọc ở ngay trên pancake" ⇒ chỉ 2 nút Quay lại / Chuyển,
// cảnh báo KHÔNG gọi /unread.
// Chỉ chặn đường Trợ lý chuyển hội thoại (openConversation). Không hỏi khi: lúc mở đã đọc; đã xử lý; người đã tự đánh dấu
// chưa đọc bằng nút của Pancake (dòng đang có dấu); đã gửi tin cho khách (hỏi máy chủ tối đa ASK_MS, không kịp thì hỏi người).
const ASK_MS = 4e3;
// Người TỰ đánh dấu chưa đọc bằng Pancake = dòng đang mở đã từng hết dấu trong lần mở này rồi CÓ LẠI dấu.
// 19/12 (thầy thử bằng GV: "cảnh báo ko có, mà trôi thì vẫn trôi"): chỉ nhìn "dòng đang có dấu" thì dòng vừa bấm mà Pancake
// chưa kịp xoá dấu cũng bị coi là đã tự đánh dấu ⇒ không hỏi, rời cũng không đánh dấu lại.
const markedUnreadInPancake = (visit) => Boolean(visit?.sawRead) && deps.rowUnreadNow(visit.conv) === true;
let confirmBox = null; // { conv, resolve }

/** Trả true = được chuyển. false = người chọn Quay lại (hoặc một lần chuyển khác thay chỗ). */
export async function confirmLeaveBefore(target) {
  const visit = state.current;
  if (!state.enabled || !visit?.wasUnread || visit.handled.size || String(target || "") === visit.conv) return true;
  if (markedUnreadInPancake(visit)) { visit.handled.add("pancake-chua-doc"); deps.log("khong-hoi", visit.conv, "pancake-chua-doc"); return true; }
  const phien = await deps.getPhien();
  let timer = null;
  const r = await Promise.race([
    deps.api("/api/chua-doc/da-tra-loi", "POST", { phien, conv: visit.conv, tu: visit.at }).catch(() => null),
    new Promise((resolve) => { timer = setTimeout(() => resolve(null), ASK_MS); }),
  ]);
  clearTimeout(timer);
  if (r?.daTraLoi === true) visit.handled.add("gui-tin");
  if (state.current !== visit || visit.handled.size) return true;
  if (confirmBox) confirmBox.resolve(false);
  deps.log("hoi", visit.conv);
  return new Promise((resolve) => {
    confirmBox = { conv: visit.conv, resolve };
    deps.onChange();
  });
}

function closeLeaveConfirm(why) {
  const box = confirmBox;
  confirmBox = null;
  deps.log("dong-hoi", box.conv, why);
  box.resolve(false);
  deps.onChange();
}

/** Đổi người đăng nhập trong tab này (đăng nhập, đăng xuất, tab khác đổi). 19/12 thầy: "test ở đức hiếu, ô cảnh báo bật, qua
 *  tuấn vinh ô cảnh báo vẫn đang ở đó". Cảnh báo của người cũ đóng (như Quay lại); mọi lần mở của người cũ kết thúc NGAY:
 *  chưa xử lý thì đánh dấu lại theo phiên người cũ. Người mới không thừa hưởng câu hỏi, dòng đỏ hay việc đã xử lý của người cũ. */
export function endVisitsForUserChange() {
  if (confirmBox) closeLeaveConfirm("doi-nguoi");
  const visits = [];
  if (state.current) visits.push(state.current);
  state.carried = state.current?.conv || null;
  state.phien = ""; // phiên đã nhớ là của người cũ: lần mở mới tự lấy phiên của người mới
  for (const p of state.pending.values()) { deps.cancel(p.timer); visits.push(p.visit); }
  state.current = null;
  state.pending.clear();
  state.loose.clear();
  state.failures = [];
  state.history = [];
  for (const visit of visits) {
    const send = visit.wasUnread && !visit.handled.size && visit.phien;
    deps.log("roi", visit.conv, "doi-nguoi", send ? "danh dau lai theo nguoi cu" : "khong gui");
    if (send) sendMark(visit, "doi-nguoi", { quiet: true }); // người mới không thấy dòng đỏ của người cũ
  }
  deps.onChange();
}

/** Trả lời cảnh báo: "chuyen" hoặc "quay-lai". */
export function answerLeaveConfirm(choice) {
  const box = confirmBox;
  if (!box) return;
  confirmBox = null;
  deps.onChange();
  box.resolve(choice === "chuyen");
}

export function renderLeaveConfirm() {
  if (!confirmBox) return "";
  return `<div class="leave-confirm"><div>Cảnh báo: hội thoại chưa được <b>Đánh dấu chưa đọc</b>. Chuyển qua hội thoại khác bây giờ?</div>`
    + `<div class="leave-actions"><button type="button" data-leave="quay-lai">Quay lại</button><button type="button" data-leave="chuyen">Chuyển</button></div></div>`;
}

// ---- Nút "Đánh dấu đã đọc" (lối để trôi) ----------------------------------------------------------------------------
/** Hội thoại đang mở có thuộc diện sẽ bị đánh dấu lại không (lúc mở chưa đọc, chưa xử lý) — khi đó mới hiện nút. */
// Người đã tự đánh dấu chưa đọc bằng Pancake (dòng đang có dấu) thì không còn gì để dìm: ẩn nút (Uỷ ban lượt 16b, ĐẸP).
export const shouldOfferLetDrift = () =>
  Boolean(state.enabled && state.current?.wasUnread && !state.current.handled.size && !markedUnreadInPancake(state.current));
// Gọi mỗi nhịp: nút "Đánh dấu đã đọc" đổi trạng thái (vd người vừa tự đánh dấu chưa đọc bằng Pancake) thì vẽ lại ngay
// (Uỷ ban lượt 17, VƯỚNG: trước phải chờ khung tự vẽ lại).
let lastOffer = false;
export function refreshLetDriftOffer() {
  const now = shouldOfferLetDrift();
  if (now !== lastOffer) { lastOffer = now; deps.onChange(); }
}
const letDriftDone = () => Boolean(state.enabled && state.current?.handled.has(LET_DRIFT));

/** Bấm "Đánh dấu đã đọc": KHÔNG gọi Pancake. Chỉ bỏ khỏi diện đánh dấu lại, và nhờ máy chủ ghi lịch sử. */
export async function letConversationDrift() {
  const visit = state.current;
  if (!state.enabled || !visit?.wasUnread) return null;
  visit.handled.add(LET_DRIFT);
  deps.onChange();
  const phien = await deps.getPhien();
  const r = await deps.api("/api/chua-doc/de-troi", "POST", { phien, conv: visit.conv, tu: visit.at, khach: visit.name }).catch(() => null);
  if (deps.isManager()) { await loadHistory(phien); deps.onChange(); }
  return r;
}

// ---- Quản lý: lịch sử "Đánh dấu đã đọc" (luật cũ: mọi việc tự động phải có lịch sử) -----------------------------------
async function loadHistory(phien) {
  if (!state.enabled || !deps.isManager() || !phien) { state.history = []; return; }
  const r = await deps.api("/api/chua-doc/lich-su", "POST", { phien }).catch(() => null);
  if (!Array.isArray(r?.ds)) return;
  state.history = r.ds.filter((d) => d.deTroi).slice(0, 30)
    .map((d) => ({ luc: String(d.luc || ""), ten: String(d.ten || d.ai || ""), conv: String(d.conv || ""), khach: String(d.khach || "") }));
}

export const getLetDriftHistory = () => state.history.slice();
let historyOpen = false; // khối lịch sử giữ trạng thái mở khi khung vẽ lại (Uỷ ban lượt 16, ĐẸP)
export const setLetDriftHistoryOpen = (open) => { historyOpen = Boolean(open); };

// ---- Giao diện -------------------------------------------------------------------------------------------------------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function renderUnreadFailures() {
  if (!state.failures.length) return "";
  return state.failures
    .map((f) => `<button type="button" class="unread-fail" data-unread-return="${esc(f.conv)}" title="${esc(f.loi)}">Chưa đánh dấu lại được hội thoại ${esc(f.name || f.conv)}</button>`)
    .join("");
}

const whenVN = (iso) => {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return "";
  const v = new Date(t.getTime() + 7 * 3600e3); // giờ Việt Nam
  const two = (n) => String(n).padStart(2, "0");
  return `${two(v.getUTCHours())}:${two(v.getUTCMinutes())} ${two(v.getUTCDate())}/${two(v.getUTCMonth() + 1)}`;
};

/** Quản lý: ai bấm "Đánh dấu đã đọc", lúc nào, hội thoại nào. Bấm dòng là mở hội thoại đó. */
export function renderLetDriftHistory() {
  if (!state.enabled || !deps.isManager() || !state.history.length) return "";
  const rows = state.history
    .map((h) => `<button type="button" class="let-drift-row" data-drift-open="${esc(h.conv)}">${esc(whenVN(h.luc))} · ${esc(h.ten)} · ${esc(h.khach || h.conv)}</button>`)
    .join("");
  return `<details class="let-drift-history"${historyOpen ? " open" : ""}><summary>Đánh dấu đã đọc (${state.history.length})</summary>${rows}</details>`;
}

export function renderLetDriftButton() {
  if (letDriftDone()) return `<div class="let-drift"><button type="button" class="link-btn" disabled>✓ Đã đánh dấu đã đọc</button></div>`;
  if (!shouldOfferLetDrift()) return "";
  return `<div class="let-drift"><button type="button" class="link-btn" id="letDriftBtn">Đánh dấu đã đọc</button></div>`;
}
