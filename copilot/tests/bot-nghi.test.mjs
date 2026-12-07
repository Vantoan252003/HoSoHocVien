// Khung giờ bot nghỉ (dữ liệu giả).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../server/van-hanh-luat.mjs";
import { ghiNhip, dongNghi, lucBotNghi } from "../server/bot-nghi.mjs";
import { taoBanTin } from "../server/zalo-bao.mjs";

const NGAY = "2026-12-03", P = 60e3;
const t = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return L.mocGio(NGAY, h < 3 ? h + 24 : h) + m * P; };
const nhip = (so, tu, den) => { for (let x = t(tu); x <= t(den); x += 30e3) ghiNhip(so, x); return so; };

test("máy ngủ thì ra khung nghỉ; macOS thức chớp dưới 5 phút được gộp; nghỉ dưới 10 phút không báo", () => {
  const so = nhip({}, "08:00", "08:30"); // thức
  ghiNhip(so, t("09:15")); ghiNhip(so, t("09:15") + 30e3); // thức chớp 30 giây
  nhip(so, "10:20", "10:40"); // thức hẳn
  assert.deepEqual(so.khung, [{ tu: t("08:30"), den: t("10:20") }]);
  assert.equal(dongNghi(so, t("10:40")), "⏸ Bot nghỉ 08:30–10:20");
  assert.ok(lucBotNghi(so, t("10:00"))); assert.ok(!lucBotNghi(so, t("10:30")));
  nhip(so, "10:47", "11:00"); // nghỉ 7 phút
  assert.equal(dongNghi({ ...so, baoDen: t("10:41") }, t("11:00")), null);
  assert.ok(!lucBotNghi(so, t("10:44")));
});

test("khung nghỉ nằm trọn trong giờ im lặng 03–08h thì không báo; báo rồi thì thôi", () => {
  const so = ghiNhip(ghiNhip({}, t("03:30")), t("07:40"));
  assert.equal(dongNghi(so, t("08:10")), null);
  const so2 = ghiNhip(ghiNhip({}, t("05:19")), t("11:34"));
  assert.equal(dongNghi(so2, t("11:40")), "⏸ Bot nghỉ 05:19–11:34");
  so2.baoDen = t("11:40"); assert.equal(dongNghi(so2, t("12:10")), null);
});

test("bản tin có dòng bot nghỉ; ca quá hạn đúng lúc bot nghỉ được đánh dấu, quá hạn lúc khác thì không", () => {
  const PL = "377733953001639", H = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const lich = { [NGAY]: { gio: { "Đức Hiếu": H(8, 14), "Thành Vinh": H(8, 20) }, check: {} } };
  const iso = (ms) => new Date(ms).toISOString().slice(0, 19), tin = (g, w, x = "", a = []) => ({ at: iso(t(g)), w, x, a });
  const chay = (nghi) => {
    const k = L.taoKho(); L.napHoiThoai(k, { pid: PL, cid: "x", hv: "HV Lâu", msgs: [tin("07:00", "Đức Hiếu", "sửa bài nhé"), tin("08:00", "HV", "", ["video"])] });
    const st = { viec: {} }, ban = (g, n) => { const now = t(g); return taoBanTin({ ds: L.tinhCanhBao(k, lich, now).filter((c) => !["gv-im", "ca-doi"].includes(c.loai)), kho: k, lich, now, cfg: L.MAC_DINH, st, ghi: true, nghi: n }); };
    ban("14:10", null); // ghim Đức Hiếu, hết ca 15:00
    L.napHoiThoai(k, { pid: PL, cid: "x", msgs: [tin("16:00", "Nguyễn Thành Vinh", "Thầy xem bài rồi nha, ô 3 tập chậm 5 lần đúng liền, thứ 4 gửi lại")] });
    return ban("16:40", nghi);
  };
  const ngu = { khung: [{ tu: t("14:30"), den: t("16:30") }] };
  const b = chay(ngu);
  assert.match(b.text, /^📋 Tồn ca 16:40\n⏸ Bot nghỉ 14:30–16:30\n/);
  assert.match(b.text, /quá ca lúc bot nghỉ\)/); assert.equal(b.ketQua[0].quaCa.botNghi, true);
  const b2 = chay({ khung: [{ tu: t("15:20"), den: t("15:50") }] });
  assert.match(b2.text, /quá ca\)/); assert.equal(b2.ketQua[0].quaCa.botNghi, false);
});
