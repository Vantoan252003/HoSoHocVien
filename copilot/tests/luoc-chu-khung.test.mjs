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
