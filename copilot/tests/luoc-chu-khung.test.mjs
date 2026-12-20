// 15/12/2026 thầy: "nút bảo lưu trên đây khá thừa khi đã có module bảo lưu bên dưới … lược hết đi. Để giao diện minimal".
// Phần dùng chung của khung (đầu khung, thẻ học viên). Dữ liệu GIẢ, Chrome giả; không gọi Pancake hay AI.
import { test } from "node:test";
import assert from "node:assert/strict";

const T = Math.floor(Date.now() / 864e5);
const khoa = (k, sd, loai = "Đăng ký lần đầu") => ({ k, ma: k, goi: "20W", khoa: "NLCB", loai, rd: sd, sd, ed: sd + 140, bl: [], them: [], blTinh: true });
const tra = {
  mot: { ngay: T, the: [khoa("A90001", T - 30)], thieu: [] },
  giaHan: { ngay: T, the: [khoa("A90003", T - 30, "Gia hạn")], thieu: [] },
  hai: { ngay: T, the: [khoa("A90002", T - 10, "Gia hạn"), khoa("A90001", T - 200)], thieu: [] },
};
globalThis.chrome = {
  storage: { local: { get: async () => ({}), remove: () => {} }, onChanged: { addListener: () => {} } },
  runtime: { sendMessage: (m, reply) => setTimeout(() => reply(tra[m.path.split("/")[3]] || { loi: "không có" })) },
};
const { appState } = await import("../extension/content/shared/app-state.js");
const { renderPanelHeader } = await import("../extension/content/panel-header.js");
const { renderStudentCard } = await import("../extension/content/profile-bridge/student-card.js");
const { renderReservationPanel } = await import("../extension/content/reservation/reservation-panel.js");

test("Đầu khung không còn nút Bảo lưu ở mọi khung (khối Bảo lưu bên dưới thẻ đã có)", () => {
  Object.assign(appState, { user: { ten: "Người giả", id: "x", vai: "ql", tenVai: "Quản lý" }, activeConvId: "mot", overlay: { isDocked: true } });
  for (const mode of ["gv", "cskh", "sales"]) {
    const html = renderPanelHeader({ mode });
    assert.doesNotMatch(html, /openReservationBtn|>Bảo lưu</);
  }
});

test("Thẻ học viên: một khoá thì không có danh sách khoá, không câu 'Chỉ có khoá này', không dòng 'Chưa bảo lưu'", async () => {
  const ve = async (conv) => { appState.activeConvId = conv; renderStudentCard(); await new Promise((r) => setTimeout(r, 5)); return renderStudentCard(); };
  const mot = await ve("mot");
  assert.match(mot, /A90001/);
  assert.doesNotMatch(mot, /CÁC KHOÁ ĐÃ ĐĂNG KÝ|Chỉ có khoá này|đăng ký lần đầu|Chưa bảo lưu/);
  const giaHan = await ve("giaHan"); // gợi ý "chưa tìm thấy mã trước" chỉ còn khi rê chuột
  assert.doesNotMatch(giaHan, />[^<]*chưa tìm thấy mã trước/); assert.match(giaHan, /title="Sổ ghi là gia hạn nhưng chưa tìm thấy mã trước/);
  const hai = await ve("hai");
  assert.match(hai, /CÁC KHOÁ ĐÃ ĐĂNG KÝ · 2/); assert.match(hai, /data-course-key="A90001"/);
});

test("Khối Bảo lưu: đang đọc hồ sơ thì không chiếm dòng nào", () => {
  appState.activeConvId = "dang-doc";
  assert.equal(renderReservationPanel({ quiet: true }), "");
});

// ---- 15/12 UỶ BAN KIỂM TRA đợt 1, phần TRUNG ƯƠNG. Thầy: "polish hoá, tinh gọn hoá, minimal hoá mà vẫn tối đa đc hiệu quả làm việc".
const fs = await import("node:fs");
const src = (p) => fs.readFileSync(new URL(`../extension/content/${p}`, import.meta.url), "utf8");
const { getReservationState } = await import("../extension/content/reservation/reservation-store.js");
const { describeTag } = await import("../extension/content/reservation/reservation-form.js");

test("Mục 8 (an toàn): khung GV vẽ CẦN LƯU Ý ngay sau thẻ, TRÊN khối Bảo lưu; thanh 'Phiên này' ngay dưới đầu khung", () => {
  const index = src("index.js");
  assert.match(index, /statusHtml \+ renderStudentCard\(\) \+ attention \+ renderReservationPanel\(/);
  assert.match(index, /const attention = session\?\.data \? renderAttentionNotes\(session\) : "";/);
  assert.doesNotMatch(src("context/tab.js"), /renderAttentionNotes\(/, "tab Bối cảnh vẽ lại CẦN LƯU Ý bên dưới");
});

const giaKhoa = (extra = {}) => ({ id: 1, ma: "A90001", ten: "HV giả", goi: "20W", het: "2027-03-01", dung: 0, toiDa: 90, chan: null, dot: [], ...extra });
const dungKhoi = (conv, khoa) => Object.assign(getReservationState(conv), { data: { ngay: "2026-12-15", khoa: [khoa], deXuat: null, guiBai: [] }, loadedAt: Date.now(), open: false });

test("Mục 2, 4, 7: dòng thu gọn Bảo lưu không ghi 0/90; GV không lặp hạn khoá, CSKH có; nút đọc lại là ↻", () => {
  appState.activeConvId = "bl0"; dungKhoi("bl0", giaKhoa());
  const gv = renderReservationPanel({});
  assert.doesNotMatch(gv, /0\/90|hạn <b>|>Tải lại</); assert.match(gv, /id="resvReloadBtn"[^>]*>↻</);
  assert.match(renderReservationPanel({ quiet: true }), /hạn <b>01\/03\/2027<\/b>/);
  appState.activeConvId = "bl20"; dungKhoi("bl20", giaKhoa({ dung: 20 }));
  assert.match(renderReservationPanel({}), /đã dùng <b>20\/90<\/b> ngày/);
});

test("Mục 15: tag đúng rồi thì không nói gì; chỉ báo khi phải làm tay", () => {
  for (const kq of ["gan", "san", "go", "hen", "cho", "khong"]) assert.equal(describeTag(kq), "", kq);
  assert.equal(describeTag("dinhGan"), "Gắn tag Bảo lưu tay.");
});

test("Mục 1, 3: thẻ GV không lặp 'đã dùng x/90' (khối Bảo lưu đã có), Sales vẫn thấy · Sales không thấy 'Chưa nối hồ sơ'", async () => {
  tra.dot = { ngay: T, the: [{ ...khoa("A90004", T - 60), bl: [[T - 40, T - 20]] }], thieu: [] };
  tra.chua = { ngay: T, the: [], thieu: [] };
  const ve = async (conv) => { appState.activeConvId = conv; renderStudentCard(); await new Promise((r) => setTimeout(r, 5)); return renderStudentCard(); };
  appState.user = { ten: "GV giả", id: "g", vai: "gv", tenVai: "GV" };
  const gv = await ve("dot");
  assert.match(gv, /<b>Đợt 1<\/b>/); assert.doesNotMatch(gv, /BL1|học lại .* → |Nghỉ /); assert.doesNotMatch(gv, /đã dùng|reserve-bar/);
  // 20/12 (thầy chốt): ngày cuối bảo lưu là còn nghỉ, ngày sau đó học lại. Thẻ: "01/12 – hết 07/12 · học lại 08/12".
  const { formatDisplayDay: ngay } = await import("../extension/content/shared/dates.js");
  assert.ok(gv.includes(`${ngay(T - 40)} – hết ${ngay(T - 21)} · học lại ${ngay(T - 20)}`), "đợt bảo lưu ghi ngày cuối còn nghỉ và ngày học lại");
  assert.doesNotMatch(gv, /reserve-period-sub">[^<]*→/);
  // 20/12 BÍ THƯ: ngày nghỉ cuối chỉ ghi "Kết thúc hôm nay", không kèm "· còn 1 ngày".
  const { todayDayNumber } = await import("../extension/content/shared/dates.js");
  const H = todayDayNumber();
  tra.cuoi = { ngay: H, the: [{ ...khoa("A90005", H - 60), bl: [[H - 6, H + 1]] }], thieu: [] };
  const cuoi = await ve("cuoi");
  assert.match(cuoi, /Kết thúc hôm nay/);
  assert.ok(cuoi.includes(`${ngay(H - 6)} – hết ${ngay(H)} · học lại ${ngay(H + 1)}</div>`), "ngày cuối không kèm đuôi còn N ngày");
  assert.doesNotMatch(cuoi, /còn 1 ngày/);
  assert.match(await ve("chua"), /Chưa nối hồ sơ/);
  appState.user = { ten: "Sales giả", id: "s", vai: "sales", tenVai: "Sales" };
  assert.match(await ve("dot"), /đã dùng <b class="">20<\/b>\/90 ngày/);
  assert.equal(await ve("chua"), "");
});

test("Mục 18: nhãn vai trên đầu khung chỉ hiện khi quản lý đang xem như vai khác", () => {
  appState.user = { ten: "CSKH giả", id: "c", vai: "cskh", tenVai: "CSKH" };
  assert.doesNotMatch(renderPanelHeader({ mode: "cskh", badge: "CSKH" }), /pill-blue/);
  appState.user = { ten: "QL giả", id: "q", vai: "ql", tenVai: "Quản lý" };
  assert.match(renderPanelHeader({ mode: "cskh", badge: "CSKH" }), /pill-blue">CSKH</);
});

test("Câu thừa đã bỏ không quay lại (mục 6, 9, 13, 14, 16, 17, 19, 20)", () => {
  const all = ["reservation/reservation-panel.js", "profile-bridge/student-card.js", "profile-bridge/sheet-sync.js", "shared/date-field.js", "shared/dom.js", "panel-header.js"].map(src).join("\n");
  for (const cu of ["quản lý duyệt mới có hiệu lực.</div>", 'placeholder="ngày/tháng"', "Nhấn Enter ở ô ghi chú để lưu", "vào ô trả lời", "Ngày bắt đầu đã qua", ">Báo lại<", '"Đơn hàng"', "Đang cập nhật…"]) {
    assert.ok(!all.includes(cu), `còn câu cũ: ${cu}`);
  }
});

// 15/12 thầy chốt 4 cách viết chung: "duyệt hết. số 4 đừng gọi món, môi trường giáo dục".
const D = await import("../extension/content/shared/dates.js");
const { formatMoney } = await import("../extension/content/shared/money.js");

test("Ngày trên màn hình: năm nay dd/mm, năm khác dd/mm/yyyy; ô gõ vẫn dd/mm/yyyy", () => {
  assert.equal(D.formatDisplayIso("2026-12-15", "2026-12-15"), "15/12");
  assert.equal(D.formatDisplayIso("2027-01-05", "2026-12-15"), "05/01/2027");
  assert.equal(D.formatDisplayIso("2025-11-30", "2026-12-15"), "30/11/2025");
  assert.equal(D.formatDisplayDmy("15/02/2027", "2026-12-15"), "15/02/2027"); assert.equal(D.formatDisplayDmy("15/02/2026", "2026-12-15"), "15/02");
  assert.equal(D.formatDisplayDay(null), "—"); assert.equal(D.formatDisplayIso("lạ"), "");
  assert.match(src("shared/date-field.js"), /placeholder="dd\/mm\/yyyy"/);
});

test("Tiền: 1.700.000đ (dấu chấm, liền chữ đ)", () => {
  assert.equal(formatMoney(1700000), "1.700.000đ"); assert.equal(formatMoney("4900000"), "4.900.000đ");
  assert.equal(formatMoney(800), "800đ"); assert.equal(formatMoney(null), ""); assert.equal(formatMoney("abc"), "");
});

test("Bảo lưu gọi là 'đợt'; máy gọi là 'máy'; không xưng 'thầy' với nhân viên (câu gửi khách giữ nguyên)", () => {
  const panel = src("reservation/reservation-panel.js");
  assert.doesNotMatch(panel, /kỳ/); assert.match(panel, /"Huỷ đợt bảo lưu"/); assert.match(panel, />Giữ đợt</);
  assert.doesNotMatch(src("profile-bridge/student-card.js"), /BL\$\{/);
  const chung = ["index.js", "panel-header.js", "shared/dom.js"].map(src).join("\n");
  assert.doesNotMatch(chung, /AI xem|AI: \$|Nơi bán AI|Trợ lý đoán|thầy đổi được|Xem khung Trợ lý|return "Thầy"|return "HV"/);
  // câu gửi khách chỉ đổi theo lời thầy: 20/12 thầy chốt "Đổi câu mới" (dòng ngày), vẫn xưng "thầy" với khách
  assert.match(src("reservation/reservation-form.js"), /`thầy bảo lưu cho mình \$\{restRange\(start, end\)\} nha, ngày \$\{dayText\(end\)\} mình học lại nè\\n`/);
});

// 15/12 Uỷ ban "ĐỐI CHIẾU BẢN 2", sau lời thầy "chắc chắn ko cắt bỏ những phần quan trọng nhé": 4 chỗ trả lại.
test("Bản 2 mục 5 (an toàn): dòng đọc lại 'Nghỉ …, học lại … · N ngày' còn trước khi Chốt bảo lưu", () => {
  // 20/12 thầy chốt (điểm 4): dòng vẫn còn, chữ đổi thành "Nghỉ từ … đến hết …, học lại từ … · N ngày" (formatPeriodBack).
  assert.match(src("reservation/reservation-panel.js"), /<div>Nghỉ \$\{formatPeriodBack\(form\.start, form\.end\)\} · \$\{preview\.ngay\} ngày<\/div>/);
});

test("Bản 2 mục 21: không có câu gốc thì vẫn báo, không để ô trống", async () => {
  const { renderQuoteList } = await import("../extension/content/shared/dom.js");
  assert.match(renderQuoteList([]), /Không có câu gốc kèm theo\./);
});

test("Bản 2 mục 1: khối Bảo lưu tô màu số ngày khi sắp chạm hoặc vượt 90", () => {
  appState.activeConvId = "bl75"; dungKhoi("bl75", giaKhoa({ dung: 75 }));
  assert.match(renderReservationPanel({}), /<b class="is-near">75\/90<\/b>/);
  appState.activeConvId = "bl95"; dungKhoi("bl95", giaKhoa({ dung: 95 }));
  assert.match(renderReservationPanel({}), /<b class="is-over">95\/90<\/b>/);
  appState.activeConvId = "bl20b"; dungKhoi("bl20b", giaKhoa({ dung: 20 }));
  assert.match(renderReservationPanel({}), /<b>20\/90<\/b>/);
});

test("Bản 2 mục 3: Sales thấy 'Chưa nối hồ sơ' với khách gia hạn (đã tìm ra hồ sơ cũ), ẩn với khách mới", async () => {
  const { getSalesState } = await import("../extension/content/sales/handover-flow.js");
  appState.user = { ten: "Sales giả", id: "s", vai: "sales", tenVai: "Sales" };
  tra.chuaMoi = { ngay: T, the: [], thieu: [] }; tra.chuaGH = { ngay: T, the: [], thieu: [] };
  getSalesState("chuaGH").cu = { ma: "A90009", den: "", chuaKH: false, hs: true };
  const ve = async (conv) => { appState.activeConvId = conv; renderStudentCard(); await new Promise((r) => setTimeout(r, 5)); return renderStudentCard(); };
  assert.equal(await ve("chuaMoi"), "");
  assert.match(await ve("chuaGH"), /Chưa nối hồ sơ/);
});

// 15/12 thầy: "chỗ hiện đơn ẩn đơn này ở extension bỏ hết đi, ko có ý nghĩa gì".
test("Không còn nút Hiện đơn / Ẩn đơn ở mọi vai, không còn công tắc đổi khu Đơn hàng", () => {
  appState.overlay = { isDocked: true, closeFloating() {} };
  for (const [vai, mode] of [["gv", "gv"], ["cskh", "cskh"], ["sales", "sales"], ["ql", "gv"]]) {
    appState.user = { ten: "Giả", id: vai, vai, tenVai: vai };
    assert.doesNotMatch(renderPanelHeader({ mode, showOrdersToggle: true }), /toggleOrdersBtn|Hiện đơn|Ẩn đơn|Đơn hàng/, vai);
  }
  const all = ["panel-header.js", "index.js", "shared/pancake-dom.js"].map(src).join("\n");
  assert.doesNotMatch(all, /toggleOrders|shouldHideOrders|showOrdersToggle|Hiện đơn|Ẩn đơn/);
  appState.overlay = undefined;
});
