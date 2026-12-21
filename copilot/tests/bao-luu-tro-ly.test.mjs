// 14/12 thầy: GV bảo lưu ngay trong khung Trợ lý. App Hồ sơ là app GIẢ trong bộ nhớ; không gọi app thật, không gọi Pancake.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hopCat } from "./ho-tro/hop-cat.mjs";

const NGAY = 864e5, so = (iso) => Date.parse(iso) / NGAY, dmy = (n) => new Date(n * NGAY).toISOString().slice(0, 10).split("-").reverse().join("/");
const GV = { id: "NS01", ten: "Giả", vai: "gv" };

async function dung(batTag = false) {
  globalThis.__BAT_TAG = batTag;
  const H = hopCat(["server/bao-luu-tro-ly.mjs"], {
    "lib/ai.mjs": "export const env = {};",
    "server/tag-bao-luu.mjs": "export const GAN_THAT = globalThis.__BAT_TAG === true, GO_THAT = GAN_THAT; export const baoLuuDoi = async (b) => { (globalThis.__TAG_GOI ||= []).push(b); if (globalThis.__TAG_HONG) throw new Error('hỏng'); return globalThis.__TAG || { dinhGan: 1 }; };",
  });
  H.ghi("tro-ly/x.json", {});
  (await import("node:fs")).writeFileSync(H.goc + "/data-private/tro-ly/khoa-ho-so-app.txt", "k".repeat(64));
  const T = Math.floor((Date.now() + 7 * 3600e3) / NGAY), iso = (n) => new Date(n * NGAY).toISOString().slice(0, 10);
  // app giả: 2 học viên, mỗi người 1 hội thoại
  const A = {
    goi: [], duong: [], cham: 0, mat: null, ma: null,
    khoa: [{ id: 1, conv: "111_1", ma: "A99001", sid: 11, het: T + 60, dot: [] }, { id: 2, conv: "111_2", ma: "A99002", sid: 12, het: T + 60, dot: [] }],
    xin: [], dangGui: [],
  };
  let rid = 100;
  const tra = (status, b) => ({ ok: status < 400, status, json: async () => b });
  const kiem = (k, s, e, bo) => {
    const dung = k.dot.filter((d) => !d.cho && d.id !== bo).reduce((t, d) => t + d.e - d.s, 0), n = so(e) - so(s);
    if (k.dot.some((d) => d.id !== bo && so(s) < d.e && d.s < so(e))) return { error: "Trùng với đợt 1 (giả)." };
    if (!bo && n < 7) return { error: "Bảo lưu tối thiểu 7 ngày (app giả)." };
    return { error: null, days: n, over: dung + n > 90, late: so(s) < T, used: dung, after: dung + n, endOldText: dmy(k.het), endNewText: dmy(k.het + n) };
  };
  globalThis.__APP_FETCH = async (url, o) => {
    const d = new URL(url).pathname.replace("/api/tro-ly/bao-luu/", ""), b = JSON.parse(o.body);
    A.goi.push({ d, b, nguoi: o.headers["x-tro-ly-nguoi"], khoa: o.headers["x-tro-ly-khoa"], phien: o.headers.authorization });
    if (A.cham) await new Promise((r) => setTimeout(r, A.cham));
    if (A.mat === "truoc") throw new Error("mất mạng");
    if (A.mat === "chua-co-duong") return tra(404, { detail: "Not Found" });
    const ket = (status, body) => { if (A.mat === "sau" && /chot|sua|xoa/.test(d)) throw new Error("mất mạng sau khi đã ghi"); return tra(status, body); };
    if (d === "hoi-thoai") {
      const ks = A.khoa.filter((k) => k.conv === b.conv || b.ma.includes(k.ma));
      const cua = (ds) => ds.filter((x) => ks.some((k) => k.id === x.enrollment.id));
      return tra(200, { khoa: ks.map((k) => ({ id: k.id, ma: k.ma, studentId: k.sid, ten: "HV giả", goi: "20W", trangThai: "Đang học", xungHo: "em", batDau: iso(T - 30), ketThuc: iso(k.het), homNay: iso(T), daDung: k.dot.filter((x) => !x.cho).reduce((t, x) => t + x.e - x.s, 0), toiDa: 90, chan: null,
        dot: k.dot.map((x, i) => ({ id: x.id, so: i + 1, s: iso(x.s), e: iso(x.e), ngay: x.e - x.s, choDuyet: x.cho, trangThai: "Đang bảo lưu", nguoi: x.nguoi ?? "", guiNgay: x.guiNgay ?? "", duyetBoi: x.duyetBoi ?? "", duyetNgay: x.duyetNgay ?? "" })), tuChoi: k.tuChoi })), xin: cua(A.xin), xong: [], dangGui: cua(A.dangGui) });
    }
    let m;
    if ((m = /^ho-so\/(\d+)\/(kiem|chot)$/.exec(d))) {
      const k = A.khoa.find((x) => x.id === +m[1]), r0 = b.s && b.e ? kiem(k, b.s, b.e) : { error: null, days: null };
      const r = m[2] === "chot" && k.dot.some((x) => x.s === so(b.s) && x.e === so(b.e)) ? { ...r0, error: null } : r0;
      if (m[2] === "kiem") return tra(200, r);
      A.chenTruocGhi?.(k); A.chenTruocGhi = null;
      const cu = k.dot.find((x) => x.s === so(b.s) && x.e === so(b.e));
      if (cu) return ket(200, { ok: true, id: cu.id, pending: cu.cho, days: cu.e - cu.s, endNew: dmy(k.het), daCo: true, nhacTag: null });
      if (r.error) return ket(422, { detail: r.error });
      if (r.over && !b.reason) return ket(422, { detail: "Cần lý do (app giả)." });
      k.dot.push({ id: ++rid, s: so(b.s), e: so(b.e), cho: r.over }); return ket(200, { ok: true, id: rid, pending: r.over, days: r.days, endNew: r.endNewText, nhacTag: null });
    }
    if ((m = /^dot\/(\d+)\/(kiem-sua|sua|xoa)$/.exec(d))) {
      const k = A.khoa.find((x) => x.dot.some((y) => y.id === +m[1])), dot = k.dot.find((y) => y.id === +m[1]);
      if (m[2] === "xoa") { k.dot = k.dot.filter((x) => x !== dot); return ket(200, { ok: true, endNew: dmy(k.het) }); }
      const r = kiem(k, b.s, b.e, dot.id); if (m[2] === "kiem-sua") return tra(200, r);
      Object.assign(dot, { s: so(b.s), e: so(b.e) }); return ket(200, { ok: true, endNew: r.endNewText });
    }
    return tra(404, { detail: "Not Found" });
  };
  globalThis.__TAG = null; globalThis.__TAG_HONG = false; globalThis.__TAG_GOI = [];
  const M = await H.nap("server/bao-luu-tro-ly.mjs");
  const goi = (viec, b, ai = GV) => M.xuLyBaoLuu(viec, b, ai, { maCua: async () => [], log: () => {} });
  return { H, A, M, goi, T, iso, ghi: () => A.goi.filter((x) => /\/(chot|sua|xoa)$/.test(x.d)), het() { delete globalThis.__APP_FETCH; delete globalThis.__TAG; delete globalThis.__TAG_HONG; delete globalThis.__TAG_GOI; H.don(); } };
}
const thu = (ten, f, batTag) => test(ten, async () => { const x = await dung(batTag); try { await f(x); } finally { x.het(); } });

thu("chốt: đúng khoá, đúng người, dùng khoá chung chứ không dùng phiên; trả hạn mới của app và kết quả tag", async ({ A, goi, T, iso, ghi }) => {
  const [ma, r] = await goi("chot", { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 14) });
  assert.equal(ma, 200);
  assert.deepEqual(r, { ok: true, dot: 101, cho: false, ngay: 14, hetMoi: dmy(T + 74), tag: "dinhGan" });
  assert.equal(A.khoa[0].dot.length, 1);
  assert.ok(A.goi.every((x) => x.nguoi === "NS01" && x.khoa.length === 64 && !x.phien));
  assert.equal(ghi().length, 1);
  assert.deepEqual(globalThis.__TAG_GOI, [{ ma: "A99001", viec: "them" }]);
});

thu("vượt 90 ngày: thiếu lý do thì giữ nguyên câu của app; có lý do thì chờ duyệt, không xét tag", async ({ A, goi, T, iso }) => {
  const b = { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 100) };
  assert.equal((await goi("thu", b))[1].vuot, true);
  assert.deepEqual(await goi("chot", b), [400, { loi: "Cần lý do (app giả)." }]);
  const [, r] = await goi("chot", { ...b, lyDo: "lý do giả" });
  assert.equal(r.cho, true); assert.equal(r.tag, null);
  assert.equal(A.khoa[0].dot.length, 1); assert.equal(globalThis.__TAG_GOI.length, 0);
});

thu("dưới 7 ngày: hiện nguyên văn câu báo của app", async ({ goi, T, iso }) => {
  const b = { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 3) };
  assert.deepEqual([(await goi("thu", b))[0], (await goi("thu", b))[1].loi], [200, "Bảo lưu tối thiểu 7 ngày (app giả)."]);
  assert.equal((await goi("chot", b))[1].loi, "Bảo lưu tối thiểu 7 ngày (app giả).");
});

thu("bấm đúp: hai lệnh sát nhau và lệnh gửi lại sau đó đều chỉ ra MỘT đợt", async ({ A, goi, T, iso, ghi }) => {
  A.cham = 15;
  const b = { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 14) };
  const hai = await Promise.all([goi("chot", b), goi("chot", b)]);
  assert.ok(hai.every(([ma, r]) => ma === 200 && r.ok)); assert.equal(ghi().length, 1);
  const [, lai] = await goi("chot", b);
  assert.ok(lai.ok && lai.daCo); assert.equal(A.khoa[0].dot.length, 1);
});

thu("đang lưu một lệnh thì lệnh khác của cùng khoá phải chờ", async ({ A, goi, T, iso }) => {
  A.cham = 15;
  const [a, b] = await Promise.all([goi("chot", { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 14) }), goi("chot", { conv: "111_1", khoa: 1, s: iso(T + 20), e: iso(T + 30) })]);
  assert.ok(a[1].ok); assert.match(b[1].loi, /Đang lưu một thay đổi khác/); assert.equal(A.khoa[0].dot.length, 1);
});

thu("khoá của hội thoại khác: không ghi gì (chốt, sửa, huỷ)", async ({ A, goi, T, iso, ghi }) => {
  await goi("chot", { conv: "111_2", khoa: 2, s: iso(T), e: iso(T + 14) });
  const rid = A.khoa[1].dot[0].id, truoc = ghi().length;
  assert.match((await goi("chot", { conv: "111_1", khoa: 2, s: iso(T + 20), e: iso(T + 30) }))[1].loi, /không phải của hội thoại đang mở/);
  assert.match((await goi("huy", { conv: "111_1", khoa: 2, dot: rid, lyDo: "x" }))[1].loi, /không phải của hội thoại đang mở/);
  assert.match((await goi("sua", { conv: "111_1", khoa: 1, dot: rid, s: iso(T), e: iso(T + 9), lyDo: "x" }))[1].loi, /Không thấy đợt/);
  assert.equal(ghi().length, truoc); assert.equal(A.khoa[1].dot.length, 1);
});

thu("kết thúc sớm và huỷ: cần lý do, xét lại tag", async ({ A, goi, T, iso }) => {
  A.khoa[0].dot.push({ id: 7, s: T - 9, e: T + 5, cho: false });
  const b = { conv: "111_1", khoa: 1, dot: 7 };
  globalThis.__TAG = { khong: "hết đợt" };
  assert.match((await goi("sua", { ...b, s: iso(T - 9), e: iso(T) }))[1].loi, /Cần lý do/);
  const [, r] = await goi("sua", { ...b, s: iso(T - 9), e: iso(T), lyDo: "giả" });
  assert.deepEqual([r.ok, r.tag, A.khoa[0].dot[0].e], [true, "khong", T]);
  assert.match((await goi("huy", b))[1].loi, /Cần lý do/);
  assert.ok((await goi("huy", { ...b, lyDo: "giả" }))[1].ok); assert.equal(A.khoa[0].dot.length, 0);
  assert.deepEqual(globalThis.__TAG_GOI.map((x) => x.viec), ["sua", "xoa"]);
});

thu("web không trả lời: chưa ghi thì nói chưa trả lời; ghi rồi mới mất mạng thì đọc lại và báo đã lưu", async ({ A, goi, T, iso }) => {
  const b = { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 14) };
  A.mat = "truoc";
  assert.match((await goi("xem", b))[1].loi, /chưa trả lời/); assert.match((await goi("chot", b))[1].loi, /chưa trả lời/);
  A.mat = "chua-co-duong";
  assert.match((await goi("xem", b))[1].loi, /chưa mở đường bảo lưu/);
  A.mat = "sau";
  const [, r] = await goi("chot", b);
  assert.ok(r.ok && r.daCo); assert.equal(A.khoa[0].dot.length, 1);
  assert.ok((await goi("huy", { ...b, dot: A.khoa[0].dot[0].id, lyDo: "giả" }))[1].ok);
});

thu("tag hỏng, chậm hoặc trả tên lạ: bảo lưu vẫn lưu, báo chưa xét được tag", async ({ A, goi, T, iso }) => {
  globalThis.__TAG_HONG = true;
  assert.equal((await goi("chot", { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 14) }))[1].tag, "chua");
  globalThis.__TAG_HONG = false; globalThis.__TAG = { tenLa: 1 };
  assert.equal((await goi("chot", { conv: "111_2", khoa: 2, s: iso(T), e: iso(T + 14) }))[1].tag, "chua");
  assert.equal(A.khoa[0].dot.length + A.khoa[1].dot.length, 2);
});

for (const bat of [false, true]) thu(`tag chưa xong (chờ, lỗi, quá trần, xét lâu), công tắc ${bat ? "BẬT: máy tự làm tiếp" : "TẮT: người làm phải kiểm tay"}`, async ({ A, goi, T, iso }) => {
  const mong = bat ? "cho" : "chua"; let s = T;
  for (const tag of [{ cho: "lượt quét đang chạy" }, { loi: 1 }, { qua: 15 }, new Promise(() => {})]) {
    globalThis.__TAG = tag; globalThis.__CHO_TAG = 20;
    assert.equal((await goi("chot", { conv: "111_1", khoa: 1, s: iso(s), e: iso(s + 7) }))[1].tag, mong); s += 10;
  }
  delete globalThis.__CHO_TAG; assert.equal(A.khoa[0].dot.length, 4);
}, bat);

thu("chỉ GV, CSKH, Quản lý; chưa đăng nhập hoặc Sales thì không gọi tới app", async ({ A, goi }) => {
  for (const ai of [null, { id: "x", vai: "sales" }]) assert.equal((await goi("xem", { conv: "111_1" }, ai))[0], 401);
  assert.equal(A.goi.length, 0);
  assert.equal((await goi("constructor", { conv: "111_1" }))[0], 404);
  assert.equal((await goi("xem", { conv: "111_1" }, { id: "NS02", ten: "x", vai: "cskh" }))[0], 200);
});

thu("xem: chỉ đề nghị của đúng hội thoại; 'giữ kỳ' ghi nhớ và bỏ được", async ({ A, goi, T, iso }) => {
  const de = (conv, id) => ({ conv, enrollment: { id }, messages: [{ t: "14/12 09:00", loai: "xin", cau: "cho em bảo lưu 2 tuần ạ" }] });
  A.xin = [de("111_9", 1)];
  assert.equal((await goi("xem", { conv: "111_1" }))[1].deXuat, null);
  A.xin.push(de("111_1", 1));
  assert.equal((await goi("xem", { conv: "111_1" }))[1].deXuat.soNgay, 14);
  A.dangGui = [{ key: `111_1|${T - 3}`, resId: 7, s: iso(T - 3), e: iso(T + 9), days: 12, sent: iso(T), after: 3, cancel: true, enrollment: { id: 1 } }];
  const g = async () => (await goi("xem", { conv: "111_1" }))[1].guiBai[0];
  assert.deepEqual([(await g()).huy, (await g()).giu], [true, false]);
  await goi("giu", { conv: "111_1", k: `111_1|${T - 3}` }); assert.equal((await g()).giu, true);
  await goi("giu", { conv: "111_1", k: `111_1|${T - 3}`, bo: true }); assert.equal((await g()).giu, false);
});

thu("số ngày trong câu xin: chỉ lấy khi rõ", async ({ M }) => {
  for (const [cau, n] of [["em xin bảo lưu 10 ngày ạ", 10], ["cho mình nghỉ một tháng nha", 30], ["bảo lưu từ 20/12 giúp em", null], ["bảo lưu 1 tuần hay nghỉ 2 tuần đều được", null], ["Trước em bảo lưu 1 tháng rồi", null], ["em muốn bảo lưu", null]]) assert.equal(M.soNgayTrongCau(cau), n, cau);
});

// ---- 15/12 Uỷ ban đợt 2 mục 1: Hoàn tác chỉ đảo đúng việc của chính lần bấm, không huỷ đợt người khác đã lưu.
const CSKH = { id: "NS02", ten: "CSKH giả", vai: "cskh" };

thu("đợt trùng ngày đã có từ trước (GV vừa chốt, CSKH chốt lại): không ghi, báo 'đã có sẵn', không cho đảo", async ({ A, goi, T, iso, ghi }) => {
  const b = { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 14) };
  const [, gv] = await goi("chot", b);
  A.khoa[0].dot[0].nguoi = "GV giả · NS01"; // app (SỞ XÂY DỰNG 15/12): requested_by "Tên · NSxx"
  const [ma, r] = await goi("chot", b, CSKH);
  assert.equal(r.nguoi, "GV giả", "khung chỉ nhận tên, không nhận mã nhân sự");
  assert.equal(ma, 200);
  assert.equal(r.coTruoc, true); assert.equal(r.daCo, true); assert.equal(r.dot, gv.dot);
  assert.equal(ghi().length, 1, "CSKH không ghi thêm lần nào");
  // CSKH cố Hoàn tác (lệnh huỷ kèm hoanTac): máy chủ từ chối, đợt GV còn nguyên
  const [, u] = await goi("huy", { conv: "111_1", khoa: 1, dot: gv.dot, lyDo: "Hoàn tác", hoanTac: true }, CSKH);
  assert.match(u.loi, /Không hoàn tác được/);
  assert.equal(A.khoa[0].dot.length, 1);
});

thu("người khác lưu đúng đợt đó ngay giữa lúc đọc và ghi: app trả daCo ⇒ máy chủ báo 'đã có sẵn', không cho đảo", async ({ A, goi, T, iso }) => {
  A.chenTruocGhi = (k) => k.dot.push({ id: 555, s: T, e: T + 14, cho: false });
  const [, r] = await goi("chot", { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 14) }, CSKH);
  assert.equal(r.coTruoc, true); assert.equal(r.dot, 555);
  const [, u] = await goi("huy", { conv: "111_1", khoa: 1, dot: 555, lyDo: "Hoàn tác", hoanTac: true }, CSKH);
  assert.match(u.loi, /Không hoàn tác được/);
  assert.equal(A.khoa[0].dot.length, 1);
});

thu("Hoàn tác đúng việc của mình thì được; người khác (hay quá lượt) thì không", async ({ A, goi, T, iso }) => {
  const [, r] = await goi("chot", { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 14) });
  const huy = { conv: "111_1", khoa: 1, dot: r.dot, lyDo: "Hoàn tác", hoanTac: true };
  assert.match((await goi("huy", huy, CSKH))[1].loi, /Không hoàn tác được/, "người khác không đảo được");
  assert.equal((await goi("huy", huy))[1].ok, true);
  assert.equal(A.khoa[0].dot.length, 0);
  assert.match((await goi("chot", { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 14), lyDo: "Hoàn tác", hoanTac: true }))[1].loi, /Không hoàn tác được/, "đảo của việc đảo: không có");
});

thu("Hoàn tác sửa ngày: người khác đã đổi ngày sau đó thì không đè; huỷ đợt rồi người khác tạo lại thì không tạo thêm", async ({ A, goi, T, iso }) => {
  const [, c] = await goi("chot", { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 14) });
  await goi("sua", { conv: "111_1", khoa: 1, dot: c.dot, s: iso(T), e: iso(T + 20), lyDo: "sửa" });
  A.khoa[0].dot[0].e = T + 25; // CSKH đổi tiếp trên web
  const [, u] = await goi("sua", { conv: "111_1", khoa: 1, dot: c.dot, s: iso(T), e: iso(T + 14), lyDo: "Hoàn tác", hoanTac: true });
  assert.match(u.loi, /Không hoàn tác được/); assert.equal(A.khoa[0].dot[0].e, T + 25);
  // huỷ rồi Hoàn tác, nhưng người khác đã tạo lại đúng đợt đó: không tạo thêm
  await goi("huy", { conv: "111_1", khoa: 1, dot: c.dot, lyDo: "huỷ" });
  A.khoa[0].dot.push({ id: 777, s: T, e: T + 25, cho: false });
  const [, v] = await goi("chot", { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 25), lyDo: "Hoàn tác", hoanTac: true });
  assert.equal(v.coTruoc, true); assert.equal(A.khoa[0].dot.length, 1);
});

thu("mất mạng sau khi app đã ghi: đọc lại thấy đợt (trước lần bấm chưa có) ⇒ là của lần bấm này, Hoàn tác được", async ({ A, goi, T, iso }) => {
  A.mat = "sau";
  const [, r] = await goi("chot", { conv: "111_1", khoa: 1, s: iso(T), e: iso(T + 14) });
  A.mat = null;
  assert.equal(r.ok, true); assert.ok(!r.coTruoc); assert.equal(r.dot, A.khoa[0].dot[0].id);
  assert.equal((await goi("huy", { conv: "111_1", khoa: 1, dot: r.dot, lyDo: "Hoàn tác", hoanTac: true }))[1].ok, true);
});

// ---- 15/12 Uỷ ban đợt 4 mục 7: GV gửi đợt vượt 90 ngày phải biết Quản lý duyệt hay từ chối, vì sao.
thu("vượt 90 ngày: khung thấy ai duyệt, ngày gửi; đợt bị từ chối có lý do, ai bấm 'Đã báo học viên' được lưu cho mọi người", async ({ A, goi, T, iso, H }) => {
  A.khoa[0].dot.push({ id: 7, s: T + 1, e: T + 121, cho: true, guiNgay: iso(T) });
  A.khoa[0].dot.push({ id: 8, s: T - 200, e: T - 100, cho: false, duyetBoi: "QL giả · NS09", duyetNgay: iso(T - 201) });
  A.khoa[0].tuChoi = [{ s: iso(T + 130), e: iso(T + 250), ngay: 120, boi: "QL giả · NS09", ngayTuChoi: iso(T), lyDo: "Quá dài, hẹn học viên gọi lại", gui: "GV giả · NS01" }];
  const xemLai = async (ai = GV) => (await goi("xem", { conv: "111_1" }, ai))[1].khoa[0];
  const k = await xemLai();
  const [cho, duyet] = [k.dot.find((x) => x.id === 7), k.dot.find((x) => x.id === 8)];
  assert.deepEqual([cho.cho, cho.gui], [true, iso(T)]);
  assert.deepEqual([duyet.duyetBoi, duyet.duyetNgay], ["QL giả", iso(T - 201)], "chỉ tên, không mã nhân sự");
  const tc = k.tuChoi[0];
  assert.deepEqual([tc.boi, tc.gui, tc.lyDo, tc.ngay, tc.da], ["QL giả", "GV giả", "Quá dài, hẹn học viên gọi lại", 120, null]);
  // khoá không thuộc hội thoại đang mở, hay mã lạ: không ghi
  assert.match((await goi("daBaoHocVien", { conv: "111_2", khoa: 1, k: tc.k }))[1].loi, /không phải của hội thoại|không đúng/);
  assert.match((await goi("daBaoHocVien", { conv: "111_1", khoa: 1, k: "1|x" }))[1].loi, /không đúng/);
  assert.equal((await goi("daBaoHocVien", { conv: "111_1", khoa: 1, k: tc.k }))[1].ok, true);
  const sau = (await xemLai({ id: "NS02", ten: "CSKH giả", vai: "cskh" })).tuChoi[0];
  assert.equal(sau.da.ten, "Giả", "người khác thấy ai đã báo học viên");
  assert.ok(H.doc("bao-luu/da-bao-hoc-vien.json")[tc.k].luc > 0, "lưu lúc bấm");
});

thu("app chưa có trường duyệt/từ chối: khung không hiện gì thêm, không lỗi", async ({ A, goi, T }) => {
  A.khoa[0].dot.push({ id: 7, s: T + 1, e: T + 121, cho: true });
  const k = (await goi("xem", { conv: "111_1" }))[1].khoa[0];
  assert.deepEqual([k.dot[0].gui, k.dot[0].duyetBoi, k.tuChoi], ["", "", []]);
});

thu("đợt được duyệt: khung có mã báo học viên; bấm 'Đã báo học viên' thì mọi người thấy ai báo (thầy: GV nhắn)", async ({ A, goi, T, iso }) => {
  A.khoa[0].dot.push({ id: 8, s: T + 1, e: T + 121, cho: false, duyetBoi: "QL giả · NS09", duyetNgay: iso(T) });
  const dot = async () => (await goi("xem", { conv: "111_1" }))[1].khoa[0].dot.find((x) => x.id === 8);
  const truoc = await dot();
  assert.equal(truoc.bao.k, `1|${iso(T + 1)}|${iso(T + 121)}|${iso(T)}|duyet`);
  assert.equal(truoc.bao.da, null);
  assert.equal((await goi("daBaoHocVien", { conv: "111_1", khoa: 1, k: truoc.bao.k }))[1].ok, true);
  assert.equal((await dot()).bao.da.ten, "Giả");
  assert.match((await goi("daBaoHocVien", { conv: "111_1", khoa: 1, k: `${truoc.bao.k}x` }))[1].loi, /không đúng/);
});
