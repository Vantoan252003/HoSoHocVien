// 15/12 Uỷ ban đợt 4 mục 4 (CHẶN): gửi thư Gmail không được ra thư thứ hai khi lần trước chưa rõ đã đi chưa.
// Mã thật server/gui-thu.mjs trong hộp cát, học viên GIẢ, Apps Script giả: không gửi thư thật.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { hopCat, homNay, luc } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/gui-thu.mjs", "server/nhac-tra-bai.mjs", "lib/dau-hieu-nhac.mjs"], { "server/pancake.mjs": "export const layTinNhan = async () => [];\n" });
const N = await H.nap("server/nhac-tra-bai.mjs");
const G = await H.nap("server/gui-thu.mjs");
after(() => H.don());
const T = homNay(), CONV = "111_1", MA = "A90001";
H.ghi("gui-thu/dia-chi.txt", "https://script.google.com/gia");
H.ghi("gui-thu/khoa.txt", "khoa-gia");

beforeEach(() => {
  G._xoaTrangThaiGui();
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the: { [MA]: { sd: T - 30, ed: T + 100, rd: T - 30, bl: [], gm: "hv-gia@example.com" } } });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", { [MA]: { conv: CONV, page: "LON", gender: "female" } });
  H.ghi("nhac-tra-bai/bo-dem.json", { lanCuoi: Math.floor(Date.now() / 1000), hoi: { [CONV]: { ten: "Người giả", doc: luc(6), hv: luc(9), ev: [], xh: "chi" } }, tagHV: { ds: [CONV] } });
  H.ghi("nhac-tra-bai/trang-thai.json", {});
  N.datLuat({ conv: CONV, loai: "gmail", ai: "CSKH thử", lydo: "Facebook báo: học viên đã chặn tin nhắn của trang" });
});
const xacNhan = async (them = {}) => {
  const r = G.soanThu({ conv: CONV, su: "Tiêu đề", body: "Nội dung thư", ai: "CSKH thử", ...them });
  if (r.id) await new Promise((ok) => setTimeout(ok, 2100)); // máy chủ đòi đọc lại ít nhất 2 giây
  return r;
};

test("đang gửi (Google chậm) ⇒ không xác nhận, không gửi thêm thư cho người này", async () => {
  let xong;
  const lenh = [];
  G._datGoi((l) => (lenh.push(l), new Promise((ok) => (xong = ok))));
  const r1 = await xacNhan();
  const dangGui = G.guiThu({ conv: CONV, id: r1.id, h: r1.h, ai: "CSKH thử" });
  await new Promise((ok) => setImmediate(ok));
  const lan2 = G.soanThu({ conv: CONV, su: "Tiêu đề", body: "Nội dung thư", ai: "CSKH thử" });
  assert.equal(lan2.dangGui, true);
  assert.match(lan2.loi, /còn đang gửi/);
  xong({ thread: "abcdef123", con: 90 });
  assert.equal((await dangGui).ok, true);
  assert.equal(lenh.length, 1, "chỉ một lệnh gửi tới Google");
  G._datGoi(null);
});

test("Google chờ quá lâu ⇒ báo chưa rõ, muốn gửi lại phải xác nhận đã xem hộp Đã gửi", async () => {
  G._datGoi(async () => ({ loi: "Gmail chờ quá lâu. Chưa chắc đã gửi: mở mục Đã gửi của thayminhpiano xem trước khi gửi lại." }));
  const r1 = await xacNhan();
  const kq = await G.guiThu({ conv: CONV, id: r1.id, h: r1.h, ai: "CSKH thử" });
  assert.equal(kq.chuaRo, true);
  assert.match(kq.loi, /chưa rõ thư đã đi chưa\. Xem hộp Đã gửi/);
  const lai = G.soanThu({ conv: CONV, su: "Tiêu đề", body: "Nội dung thư", ai: "CSKH thử" });
  assert.equal(lai.chuaRo, true, "chưa nói đã xem hộp Đã gửi ⇒ không cho gửi lại");
  assert.ok(G.soanThu({ conv: CONV, su: "Tiêu đề", body: "Nội dung thư", ai: "CSKH thử", daXem: 1 }).id, "đã xem, thư chưa đi ⇒ được xác nhận lại");
  G._datGoi(null);
});

test("chưa nối Gmail (chưa gọi Google) ⇒ lỗi thường, không coi là chưa rõ", async () => {
  G._datGoi(async () => ({ loi: "Chưa nối Gmail thayminhpiano (thiếu dia-chi.txt). Tạm dùng nút Mở Gmail." }));
  const r1 = await xacNhan();
  const kq = await G.guiThu({ conv: CONV, id: r1.id, h: r1.h, ai: "CSKH thử" });
  assert.equal(kq.chuaRo, undefined);
  G._datGoi(null);
});
