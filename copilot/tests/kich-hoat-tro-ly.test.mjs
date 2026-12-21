// 17/12 thầy: bài kiểm cầu nối máy chủ cho module KÍCH HOẠT KHOÁ HỌC ngay trong khung Trợ lý.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat } from "./ho-tro/hop-cat.mjs";

// Giả lập câu chặn của web Hồ sơ 18/12 (SỞ XÂY DỰNG): hết hạn kích hoạt, hoặc chọn ngày bắt đầu sau hạn
const dmy = (iso) => iso.split("-").reverse().join("/");
const lyDoDaGui = [];
function chanGia(c, sd) {
  if (c.hetHanKichHoat) return `Khoá ${c.ma} đã hết hạn kích hoạt ngày ${c.hanKichHoatChu} (6 tháng từ ${c.tuChu}). Không kích hoạt, không đổi ngày đăng ký được nữa. Cần Quản lý mở lại trên web Hồ sơ.`;
  if (c.hanKichHoat && sd > c.hanKichHoat) return `Ngày bắt đầu ${dmy(sd)} sau hạn kích hoạt ${c.hanKichHoatChu}. Chọn ngày bắt đầu từ ${c.hanKichHoatChu} trở về trước.`;
  return null;
}

async function dung(initialCourses) {
  const H = hopCat(["server/kich-hoat-tro-ly.mjs"], {
    "lib/ai.mjs": "export const env = {};",
  });
  H.ghi("tro-ly/x.json", {});
  fs.writeFileSync(H.goc + "/data-private/tro-ly/khoa-ho-so-app.txt", "k".repeat(64));
  const courses = structuredClone(initialCourses);
  let failOnceOnChot = false;
  globalThis.__HO_SO_APP = "http://fake-app.local";
  globalThis.__APP_FETCH = async (url, opts) => {
    const p = url.replace("http://fake-app.local/api/tro-ly/kich-hoat/", "");
    const body = JSON.parse(opts.body || "{}");
    const ok = (b, status = 200) => ({ ok: status < 400, status, json: async () => b });
    if (p === "hoi-thoai") {
      const list = courses.filter((c) => c.conv === body.conv);
      return ok({ homNay: "2026-12-17", khoa: list });
    }
    const mKiem = p.match(/^ho-so\/(\d+)\/kiem$/);
    if (mKiem) {
      const c = courses.find((x) => x.id === Number(mKiem[1]));
      if (!c) return ok({ detail: "Không thấy hồ sơ" }, 404);
      const sd = body.sd || c.deXuatNgay || "2026-12-17";
      const chan = chanGia(c, sd);
      return ok({
        id: c.id, ma: c.ma, ten: c.ten, goi: c.goi, choPhepBaoLuu: c.choPhepBaoLuu, xungHo: c.xungHo,
        error: chan, daKichHoat: false, hetHanKichHoat: !!c.hetHanKichHoat, moLai: c.moLai || null,
        warnings: [],
        batDau: sd, batDauChu: sd.split("-").reverse().join("/"),
        ketThuc: "2027-06-03", ketThucChu: "03/06/2027", soNgayHoc: 168,
        hanKichHoat: c.hanKichHoat, hanKichHoatChu: c.hanKichHoatChu, tuChu: c.tuChu,
      });
    }
    const mChot = p.match(/^ho-so\/(\d+)\/chot$/);
    if (mChot) {
      const c = courses.find((x) => x.id === Number(mChot[1]));
      if (!c) return ok({ detail: "Không thấy hồ sơ" }, 404);
      const chan = chanGia(c, body.sd);
      if (chan) return ok({ detail: chan }, 422); // 18/12: có lý do cũng không cho qua
      lyDoDaGui.push(body.reason);
      c.chuaKichHoat = false;
      c.batDau = body.sd;
      c.ketThuc = "2027-06-03";
      if (failOnceOnChot) {
        failOnceOnChot = false;
        throw new Error("mất mạng giữa chừng");
      }
      return ok({
        ok: true, id: c.id, ma: c.ma, goi: c.goi, choPhepBaoLuu: c.choPhepBaoLuu, xungHo: c.xungHo,
        batDau: body.sd, batDauChu: body.sd.split("-").reverse().join("/"),
        ketThuc: "2027-06-03", ketThucChu: "03/06/2027", soNgayHoc: 168,
      });
    }
    const mHuy = p.match(/^ho-so\/(\d+)\/huy$/);
    if (mHuy) {
      const c = courses.find((x) => x.id === Number(mHuy[1]));
      c.chuaKichHoat = true;
      c.batDau = null;
      c.ketThuc = null;
      return ok({ ok: true, id: c.id, ma: c.ma });
    }
    return ok({ detail: "Not Found" }, 404);
  };
  const { xuLyKichHoat, GV_KHONG_QUYEN } = await H.nap("server/kich-hoat-tro-ly.mjs");
  return { H, xuLyKichHoat, GV_KHONG_QUYEN, courses, setFailOnce: () => { failOnceOnChot = true; } };
}

test("cầu nối /api/kich-hoat/*: đủ quyền CSKH/Sales/QL (19/12 bỏ GV), chặn sai hội thoại, tính thử, chốt, khôi phục khi rớt mạng và hoàn tác đúng người", async () => {
  const W = await dung([
    {
      id: 101, conv: "111_1", studentId: 10, ma: "A99001", ten: "HV Giả", goi: "20W", khoa: "NLCB",
      trangThai: "Chưa kích hoạt", chuaKichHoat: true, choPhepBaoLuu: true, xungHo: "chị",
      ngayDangKy: "2026-10-01", batDau: null, ketThuc: null,
      hanKichHoat: "2027-04-01", hanKichHoatChu: "01/04/2027", tuChu: "ngày đăng ký 01/10", deXuatNgay: "2026-12-17",
    },
  ]);
  const SA = { id: "NS16", ten: "Sales 1", vai: "sales" };
  const CS = { id: "NS14", ten: "CSKH 1", vai: "cskh" };

  try {
    assert.equal((await W.xuLyKichHoat("xem", { conv: "111_1" }, null))[0], 401);

    const [cXem, rXem] = await W.xuLyKichHoat("xem", { conv: "111_1" }, SA);
    assert.equal(cXem, 200);
    assert.equal(rXem.khoa[0].ma, "A99001");

    const [cThu, rThu] = await W.xuLyKichHoat("thu", { khoa: 101, sd: "2026-12-17" }, SA);
    assert.equal(cThu, 200);
    assert.equal(rThu.hetChu, "03/06/2027");

    const [cSai, rSai] = await W.xuLyKichHoat("chot", { conv: "111_2", khoa: 101, sd: "2026-12-17" }, SA);
    assert.equal(cSai, 400);
    assert.match(rSai.loi, /không phải của hội thoại/);

    const [cQua, rQua] = await W.xuLyKichHoat("chot", { conv: "111_1", khoa: 101, sd: "2027-05-01", lyDo: "" }, SA);
    assert.equal(cQua, 400);
    assert.equal(rQua.loi, "Ngày bắt đầu 01/05/2027 sau hạn kích hoạt 01/04/2027. Chọn ngày bắt đầu từ 01/04/2027 trở về trước.", "câu chặn của web chuyển nguyên văn");

    W.setFailOnce();
    const [cChot, rChot] = await W.xuLyKichHoat("chot", { conv: "111_1", khoa: 101, sd: "2026-12-17" }, SA);
    assert.equal(cChot, 200);
    assert.equal(rChot.ok, true);
    assert.equal(rChot.daCo, true);
    // SỞ Y TẾ 17/12: kích hoạt xong (kể cả rớt mạng mà đọc lại thấy đã lưu) thì ghi dấu cho Việc hôm nay của CSKH
    const dau = () => W.H.doc("ho-so-hoc-vien/kich-hoat-trong-khung.json")?.ds || {};
    assert.deepEqual([dau().A99001?.sd, dau().A99001?.het, dau().A99001?.ai], ["2026-12-17", "2027-06-03", "NS16"]);

    const [cKhac, rKhac] = await W.xuLyKichHoat("hoanTac", { conv: "111_1", khoa: 101 }, CS);
    assert.equal(cKhac, 400);
    assert.match(rKhac.loi, /Không hoàn tác được/);

    const [cUndo, rUndo] = await W.xuLyKichHoat("hoanTac", { conv: "111_1", khoa: 101 }, SA);
    assert.equal(cUndo, 200);
    assert.equal(rUndo.ok, true);
    assert.equal(W.courses[0].chuaKichHoat, true);
    assert.equal(dau().A99001, undefined, "Hoàn tác thì bỏ dấu, dòng Nhắc kích hoạt hiện lại");

    const [cOk, rOk] = await W.xuLyKichHoat("chot", { conv: "111_1", khoa: 101, sd: "2026-12-17" }, CS);
    assert.equal(cOk, 200);
    assert.equal(rOk.bdChu, "17/12/2026");
    assert.equal(rOk.hetChu, "03/06/2027");
    assert.deepEqual([dau().A99001?.sd, dau().A99001?.het, dau().A99001?.ai], ["2026-12-17", "2027-06-03", "NS14"], "kích hoạt thường cũng ghi dấu");
    // bấm lại khi khoá đã kích hoạt đúng ngày đó (nhánh daCo đầu hàm): vẫn có dấu
    await W.xuLyKichHoat("hoanTac", { conv: "111_1", khoa: 101 }, CS);
    W.courses[0].chuaKichHoat = false; W.courses[0].batDau = "2026-12-17"; W.courses[0].ketThuc = "2027-06-03";
    const [, rLai] = await W.xuLyKichHoat("chot", { conv: "111_1", khoa: 101, sd: "2026-12-17" }, SA);
    assert.equal(rLai.daCo, true);
    assert.equal(dau().A99001?.sd, "2026-12-17");
  } finally {
    delete globalThis.__HO_SO_APP;
    delete globalThis.__APP_FETCH;
    W.H.don();
  }
});

test("18/12 thầy: khoá Hết hạn kích hoạt: cầu nối đưa cờ + câu chặn nguyên văn của web; có lý do cũng không kích hoạt; khoá Quản lý đã mở lại thì kích hoạt như thường", async () => {
  const han = { hanKichHoat: "2026-06-01", hanKichHoatChu: "01/06/2026", tuChu: "ngày đăng ký 01/12/2025" };
  const W = await dung([
    { id: 201, conv: "222_1", studentId: 20, ma: "A99002", ten: "HV Giả", goi: "20W", khoa: "NLCB", trangThai: "Hết hạn kích hoạt", chuaKichHoat: true, hetHanKichHoat: true, moLai: null, ngayDangKy: "2025-12-01", deXuatNgay: "2026-12-17", ...han },
    { id: 202, conv: "222_2", studentId: 21, ma: "A99003", ten: "HV Giả", goi: "20W", khoa: "NLCB", trangThai: "Chưa kích hoạt", chuaKichHoat: true, hetHanKichHoat: false, ngayDangKy: "2025-12-01", deXuatNgay: "2026-12-17", tuChu: "ngày đăng ký 01/12/2025",
      moLai: { ngay: "2026-12-18", ai: "QL Giả · NS99", lyDo: "khách ốm dài", han: "2026-06-01" } },
  ]);
  const SA = { id: "NS16", ten: "Sales 1", vai: "sales" };
  const CAU = "Khoá A99002 đã hết hạn kích hoạt ngày 01/06/2026 (6 tháng từ ngày đăng ký 01/12/2025). Không kích hoạt, không đổi ngày đăng ký được nữa. Cần Quản lý mở lại trên web Hồ sơ.";
  try {
    const [, x] = await W.xuLyKichHoat("xem", { conv: "222_1" }, SA);
    assert.deepEqual([x.khoa[0].hetHanKh, x.khoa[0].trangThai, x.khoa[0].hanKhChu, x.khoa[0].moLai], [true, "Hết hạn kích hoạt", "01/06/2026", null]);
    const [, t] = await W.xuLyKichHoat("thu", { khoa: 201, sd: "2026-12-17" }, SA);
    assert.equal(t.loi, CAU);
    assert.equal(t.hetHanKh, true);
    assert.ok(!("quaHan" in t), "bỏ cờ quaHan cũ");
    const [c, r] = await W.xuLyKichHoat("chot", { conv: "222_1", khoa: 201, sd: "2026-12-17", lyDo: "khách xin, có lý do dài" }, SA);
    assert.deepEqual([c, r.loi], [400, CAU], "có lý do cũng không qua");
    assert.equal(W.courses[0].chuaKichHoat, true);
    assert.equal(W.H.doc("ho-so-hoc-vien/kich-hoat-trong-khung.json")?.ds?.A99002, undefined, "không ghi dấu kích hoạt");
    // Quản lý đã mở lại: hết cờ, kích hoạt như thường, không cần lý do
    const [, x2] = await W.xuLyKichHoat("xem", { conv: "222_2" }, SA);
    assert.deepEqual([x2.khoa[0].hetHanKh, x2.khoa[0].moLai?.ai], [false, "QL Giả · NS99"]);
    lyDoDaGui.length = 0;
    const [c2, r2] = await W.xuLyKichHoat("chot", { conv: "222_2", khoa: 202, sd: "2026-12-18" }, SA);
    assert.deepEqual([c2, r2.ok], [200, true]);
    assert.deepEqual(lyDoDaGui, [""], "lý do không còn bắt buộc");
  } finally {
    delete globalThis.__HO_SO_APP;
    delete globalThis.__APP_FETCH;
    W.H.don();
  }
});

test("19/12 thầy \"GV ko có quyền\": GV gọi thẳng mọi đường /api/kich-hoat/* đều bị 403, câu tiếng Việt, web Hồ sơ không bị gọi", async () => {
  const W = await dung([
    { id: 301, conv: "333_1", studentId: 30, ma: "A99301", ten: "HV Giả", goi: "20W", khoa: "NLCB", trangThai: "Chưa kích hoạt",
      chuaKichHoat: true, choPhepBaoLuu: true, xungHo: "chị", ngayDangKy: "2026-10-01", batDau: null, ketThuc: null,
      hanKichHoat: "2027-04-01", hanKichHoatChu: "01/04/2027", tuChu: "ngày đăng ký 01/10", deXuatNgay: "2026-12-19" },
  ]);
  const goiWeb = [], fetchCu = globalThis.__APP_FETCH;
  globalThis.__APP_FETCH = async (url, opts) => { goiWeb.push(url); return fetchCu(url, opts); };
  try {
    const GV = { id: "NS01", ten: "GV 1", vai: "gv" };
    for (const [viec, b] of [["xem", { conv: "333_1" }], ["thu", { khoa: 301, sd: "2026-12-19" }],
      ["chot", { conv: "333_1", khoa: 301, sd: "2026-12-19" }], ["hoanTac", { conv: "333_1", khoa: 301 }], ["khong-co", {}]]) {
      assert.deepEqual(await W.xuLyKichHoat(viec, b, GV), [403, { loi: W.GV_KHONG_QUYEN }], viec);
    }
    assert.match(W.GV_KHONG_QUYEN, /^GV không có quyền kích hoạt khoá/);
    assert.deepEqual(goiWeb, [], "GV bị chặn trước khi gọi web Hồ sơ");
    assert.equal(W.courses[0].chuaKichHoat, true);
    assert.equal((await W.xuLyKichHoat("chot", { conv: "333_1", khoa: 301, sd: "2026-12-19" }, { id: "X", ten: "X", vai: "khach" }))[0], 403);
    assert.equal((await W.xuLyKichHoat("chot", { conv: "333_1", khoa: 301, sd: "2026-12-19" }, { id: "X", ten: "X" }))[0], 401);
    for (const ai of [{ id: "NS14", ten: "CSKH 1", vai: "cskh" }, { id: "NS16", ten: "Sales 1", vai: "sales" }, { id: "NS12", ten: "QL", vai: "ql" }]) {
      assert.equal((await W.xuLyKichHoat("xem", { conv: "333_1" }, ai))[0], 200, ai.vai + " vẫn xem được");
    }
    const [c, r] = await W.xuLyKichHoat("chot", { conv: "333_1", khoa: 301, sd: "2026-12-19" }, { id: "NS12", ten: "QL", vai: "ql" });
    assert.equal(c, 200); assert.equal(r.ok, true, "Quản lý vẫn kích hoạt được");
  } finally {
    delete globalThis.__HO_SO_APP;
    delete globalThis.__APP_FETCH;
    W.H.don();
  }
});
