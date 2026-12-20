// Kiểm các LUẬT NHẮC TRẢ BÀI thầy đã chốt (29/11 → 02/12/2026). Chạy: npm test
// Mã thật server/nhac-tra-bai.mjs chạy trong hộp cát với học viên GIẢ: không đọc / ghi data-private thật, không gọi Pancake.
// Mỗi lần thầy đổi hay chốt thêm một luật thì thêm / sửa một bài ở đây.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { hopCat, homNay, luc, fNg } from "./ho-tro/hop-cat.mjs";

const H = hopCat(["server/nhac-tra-bai.mjs", "lib/dau-hieu-nhac.mjs"], { "server/pancake.mjs": "export const layTinNhan = async () => [];\n" });
const M = await H.nap("server/nhac-tra-bai.mjs");
after(() => H.don());
const T = homNay();

/** Một học viên giả. `im` = số ngày im lặng (tin cuối của bất kỳ bên nào). */
const hv = (k, { im = 5, the = {}, noi = {}, hoi = {}, tag = true } = {}) => ({
  k, conv: "111_" + k, ma: "A9000" + k, tag,
  the: { sd: T - 30, ed: T + 100, rd: T - 30, bl: [], ...the },
  noi: { conv: "111_" + k, page: "LON", gender: "female", ...noi },
  hoi: { ten: "Người " + k, doc: luc(im), hv: luc(im + 4), ev: [{ ms: luc(im), ai: "gv", k: "tin" }, { ms: luc(im + 4), ai: "hv", k: "clip" }], xh: "chi", ...hoi },
});
/** Dựng dữ liệu giả rồi tính danh sách. `tt` = trạng thái do người đặt (luật, đợt nghỉ…); bỏ trống là chưa ai đặt gì. */
function dung(nguoi, tt, { giuNgay = false } = {}) {
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the: Object.fromEntries(nguoi.map((x) => [x.ma, x.the])) });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", Object.fromEntries(nguoi.map((x) => [x.ma, x.noi])));
  H.ghi("nhac-tra-bai/bo-dem.json", { lanCuoi: Math.floor(Date.now() / 1000), hoi: Object.fromEntries(nguoi.map((x) => [x.conv, x.hoi])), tagHV: { ds: nguoi.filter((x) => x.tag).map((x) => x.conv) } });
  if (tt !== undefined) H.ghi("nhac-tra-bai/trang-thai.json", tt);
  if (!giuNgay) H.xoa("nhac-tra-bai/theo-ngay.json");
  return M.danhSach();
}
const cua = (r, k) => r.ds.find((x) => x.conv === "111_" + k);

test("Đúng 5 ngày im lặng ⇒ Hôm nay · 6 ngày ⇒ Tồn · 4 ngày ⇒ chưa tới hạn", () => {
  const r = dung([hv(1, { im: 5 }), hv(2, { im: 6 }), hv(3, { im: 4 })], {});
  assert.equal(cua(r, 1).nhom, "nay");
  assert.equal(cua(r, 2).nhom, "ton"); assert.equal(cua(r, 2).tre, 1);
  assert.equal(cua(r, 3).nhom, "chua");
  assert.deepEqual([r.dem.nay, r.dem.ton, r.dem.chua], [1, 1, 1]);
});

test("Đồng hồ tính theo tin cuối của BẤT KỲ bên nào, không riêng học viên", () => {
  // học viên im 9 ngày nhưng GV vừa nhắn 2 ngày trước ⇒ mới im 2 ngày
  const r = dung([hv(1, { hoi: { doc: luc(2), hv: luc(9) } }), hv(2, { hoi: { doc: luc(9), hv: luc(9), nh: { ms: luc(5), i: 3, ds: ["ng"] } } })], {});
  assert.equal(cua(r, 1).im, 2); assert.equal(cua(r, 1).nhom, "chua");
  // lần nhắc gần nhất cũng là một mốc: nhắc 5 ngày trước ⇒ hôm nay tới hạn lại
  assert.equal(cua(r, 2).im, 5); assert.equal(cua(r, 2).nhom, "nay");
});

test("Tới hạn trong đợt nghỉ nhắc ⇒ Dồn, không tính là Tồn", () => {
  const nghi = [{ tu: T - 3, den: T - 1, ten: "Đợt nghỉ thử", ai: "QL", luc: Date.now() }];
  const r = dung([hv(1, { im: 7 }), hv(2, { im: 9 })], { nghi }); // hạn của người 1 là T-2 (trong đợt nghỉ), của người 2 là T-4 (ngoài)
  assert.equal(cua(r, 1).nhom, "ton"); assert.equal(cua(r, 1).don?.ten, "Đợt nghỉ thử"); assert.equal(cua(r, 1).don.han, fNg(T - 2));
  assert.equal(cua(r, 2).nhom, "ton"); assert.equal(cua(r, 2).don, null);
  assert.deepEqual([r.dem.don, r.dem.ton], [1, 1]);
});

test("Nhắc 5 lần liền chưa đáp ⇒ dùng câu riêng, vẫn 5 ngày một lần · 4 lần ⇒ vẫn câu mẫu", () => {
  const r = dung([hv(1, { hoi: { kd: { n: 5 } } }), hv(2, { hoi: { kd: { n: 4 } } })], {});
  assert.equal(cua(r, 1).cr, true); assert.ok(cua(r, 1).dh.some((d) => d.ma === "nhac_lien"));
  assert.equal(cua(r, 1).han, 5); assert.equal(cua(r, 1).nhom, "nay"); // không ngưng, không giãn
  assert.equal(cua(r, 2).cr, false); assert.ok(!cua(r, 2).dh.some((d) => d.ma === "nhac_lien"));
  assert.equal(r.dem.cr, 1);
});

test("Học viên nhắn lại đúng ngày tới hạn ⇒ rời danh sách ngay, bảng ghi 'tự nhắn lại', không tính rớt", () => {
  dung([hv(1), hv(2)], {}); M.ghiChoWeb(); // sáng: 2 người tới hạn hôm nay
  const r = dung([hv(1, { hoi: { doc: luc(0), hv: luc(0) } }), hv(2)], {}, { giuNgay: true }); M.ghiChoWeb(); // trong ngày người 1 gửi bài
  assert.equal(cua(r, 1).nhom, "chua"); assert.equal(cua(r, 2).nhom, "nay");
  assert.equal(H.doc("nhac-tra-bai/theo-ngay.json")[T].xl["111_1"], "hv");
  const d = M.danhSach().theoNgay[0];
  assert.deepEqual([d.toiHan, d.xuLy, d.tuNhan, d.rot], [2, 1, 1, null]);
});

test("Chỉ nhắc người đang học: có tag HỌC VIÊN, khoá đang chạy, không bảo lưu, hội thoại page lớn", () => {
  const r = dung([hv(1), hv(2, { tag: false }), hv(3, { the: { bl: [[T - 2, T + 5]] } }), hv(4, { the: { sd: null } }), hv(5, { the: { ed: T - 1 } }), hv(6, { noi: { page: "NHO" } }), hv(7, { the: { bl: [[T - 9, T]] } })], {});
  assert.deepEqual(r.ds.map((x) => x.conv).sort(), ["111_1", "111_7"]); // người 7: bảo lưu hết đúng hôm nay ⇒ đã học lại
});

test("Ngưng nhắc và Tạm ngưng ⇒ ra khỏi danh sách cần nhắc; hết hạn tạm ngưng ⇒ tự quay lại", () => {
  dung([hv(1), hv(2)], {});
  assert.deepEqual(M.datLuat({ conv: "111_1", loai: "khong", ai: "CSKH thử", lydo: "học viên xin dừng" }), { ok: true });
  assert.deepEqual(M.datLuat({ conv: "111_2", loai: "tam", den: T + 7, ai: "CSKH thử" }), { ok: true });
  let r = M.danhSach();
  assert.equal(cua(r, 1).nhom, "khong"); assert.equal(cua(r, 1).khoa.nguon, "tool");
  assert.equal(cua(r, 2).nhom, "khong"); assert.equal(cua(r, 2).khoa.den, fNg(T + 7));
  assert.equal(cua(r, 1).ls.at(-1).viec, "Ngưng nhắc"); // mọi việc đặt tay đều để lại lịch sử
  // tạm ngưng tới đúng hôm nay ⇒ hết hiệu lực
  r = dung([hv(2)], { luat: { "111_2": { loai: "tam", den: T, ai: "CSKH thử", luc: luc(7) } } });
  assert.equal(cua(r, 2).nhom, "nay");
});

test("Tạm ngưng phải sau hôm nay và không quá 6 tháng", () => {
  dung([hv(1)], {});
  assert.ok(M.datLuat({ conv: "111_1", loai: "tam", den: T }).loi);
  assert.ok(M.datLuat({ conv: "111_1", loai: "tam", den: T + 181 }).loi);
  assert.equal(cua(M.danhSach(), 1).nhom, "nay");
});

test("Giãn chỉ do NGƯỜI bấm (hoặc tag NTB cũ); máy không tự giãn: ghi chú dặn giãn hay nhắc nhiều lần chưa đáp vẫn 5 ngày", () => {
  dung([hv(1, { im: 5 }), hv(2, { im: 5, hoi: { gian: ["GV: ntb vào cuối tuần"] } }), hv(3, { im: 5, hoi: { kd: { n: 9 } } })], {});
  assert.deepEqual(M.datLuat({ conv: "111_1", loai: "gian", ai: "CSKH thử" }), { ok: true });
  const r = M.danhSach();
  assert.ok(cua(r, 1).gian); assert.equal(cua(r, 1).gian.ai, "CSKH thử");
  assert.equal(cua(r, 2).gian, null); assert.equal(cua(r, 2).nhom, "nay"); assert.deepEqual(cua(r, 2).gianGC, ["GV: ntb vào cuối tuần"]); // Trợ lý gợi ý bấm Giãn
  assert.equal(cua(r, 3).han, 5); assert.equal(cua(r, 3).nhom, "nay"); // nhắc 9 lần chưa đáp vẫn đúng 5 ngày
});

test("Đánh dấu đã nhắc ⇒ Đã nhắc hôm nay · Bỏ qua phải có lý do và người đó vẫn tới hạn", () => {
  dung([hv(1), hv(2)], {});
  assert.deepEqual(M.danhDau({ conv: "111_1", kq: "da", s: "ng", i: 16, ai: "CSKH thử" }), { ok: true });
  assert.ok(M.danhDau({ conv: "111_2", kq: "bo", ai: "CSKH thử" }).loi);
  assert.deepEqual(M.danhDau({ conv: "111_2", kq: "bo", lydo: "học viên hẹn tuần sau", ai: "CSKH thử" }), { ok: true });
  const r = M.danhSach();
  assert.equal(cua(r, 1).nhom, "da"); assert.equal(cua(r, 1).kq.ai, "CSKH thử");
  assert.equal(cua(r, 2).nhom, "nay"); assert.equal(cua(r, 2).ls.at(-1).lydo, "học viên hẹn tuần sau");
});

test("Gửi không tới ⇒ chuyển Liên hệ qua Gmail, rời danh sách; học viên nhắn lại trên Pancake ⇒ tự quay về", () => {
  dung([hv(1)], {});
  assert.deepEqual(M.datLuat({ conv: "111_1", loai: "gmail", ai: "CSKH thử", lydo: "Facebook báo: học viên đã chặn tin nhắn của trang" }), { ok: true });
  let r = M.danhSach();
  assert.equal(cua(r, 1).nhom, "khong"); assert.equal(cua(r, 1).khoa.nguon, "gmail"); assert.deepEqual(cua(r, 1).gmail.thu, []);
  r = dung([hv(1, { hoi: { doc: Date.now() + 5000, hv: Date.now() + 5000 } })]); // giữ nguyên luật Gmail, học viên vừa nhắn
  assert.equal(cua(r, 1).khoa, null); assert.notEqual(cua(r, 1).nhom, "khong");
});

test("Ghi chú Pancake dặn không nhắc ⇒ nghỉ nhắc; người mở khoá 'vẫn nhắc' ⇒ quay lại danh sách", () => {
  dung([hv(1, { hoi: { khong: ["không nhắc trả bài"] } })], {});
  let r = M.danhSach();
  assert.equal(cua(r, 1).nhom, "khong"); assert.equal(cua(r, 1).khoa.nguon, "gc");
  assert.deepEqual(M.datLuat({ conv: "111_1", loai: "van", ai: "CSKH thử" }), { ok: true });
  r = M.danhSach();
  assert.equal(cua(r, 1).nhom, "nay"); assert.deepEqual(cua(r, 1).khongGC, []);
});

test("Dấu hiệu cần xem: còn mới thì cảnh báo; học viên gửi clip sau đó, hoặc quá hạn, thì thôi", () => {
  const om = (n) => [{ ma: "om_benh", ms: luc(n), ai: "hv" }];
  const r = dung([
    hv(1, { hoi: { dh: om(10), ev: [{ ms: luc(5), ai: "gv", k: "tin" }, { ms: luc(12), ai: "hv", k: "clip" }] } }), // ốm 10 ngày trước, từ đó chưa gửi bài
    hv(2, { hoi: { dh: om(10), ev: [{ ms: luc(5), ai: "gv", k: "tin" }, { ms: luc(7), ai: "hv", k: "clip" }] } }), // đã gửi clip sau khi báo ốm
    hv(3, { hoi: { dh: om(31), ev: [{ ms: luc(5), ai: "gv", k: "tin" }, { ms: luc(40), ai: "hv", k: "clip" }] } }), // báo ốm đã quá 30 ngày
    hv(4, { hoi: { gian: ["nhắc thưa thôi"] } }),                                              // ghi chú Pancake dặn nhắc giãn
  ], {});
  assert.deepEqual(cua(r, 1).dh.map((d) => d.ma), ["om_benh"]); assert.match(cua(r, 1).canh[0], /10 ngày trước/);
  assert.deepEqual(cua(r, 2).dh, []);
  assert.deepEqual(cua(r, 3).dh, []);
  assert.deepEqual(cua(r, 4).gianGC, ["nhắc thưa thôi"]);
});

test("Câu kế tiếp: lần trước câu 15 ⇒ lần này 16, giữ dãy cũ · hết câu 34 ⇒ về câu 2 (19/12 thầy duyệt)", () => {
  const r = dung([hv(1, { hoi: { nh: { ms: luc(5), i: 15, ds: ["nag"] } } }), hv(2, { hoi: { nh: { ms: luc(5), i: 35, ds: ["nt"] } } }), hv(3), hv(4, { hoi: { nh: { ms: luc(5), i: 34, ds: ["nt"] } } }), hv(5, { hoi: { nh: { ms: luc(5), i: 33, ds: ["nt"] } } })], {});
  assert.deepEqual(cua(r, 1).cau, { s: "nag", i: 16, k: "", ma: "nag16", vi: "Lần trước /nag15" }); assert.equal(cua(r, 1).truoc.i, 15);
  assert.deepEqual([4, 5, 2].map((k) => cua(r, k).cau.i), [2, 34, 2]); // ai đang ở câu 35 (đời cũ) cũng về câu 2
  assert.equal(cua(r, 3).cau.s, "ng"); // chưa nhắc lần nào: dãy theo xưng hô "chị"
});

test("19/12 thầy (câu 11): nghỉ hơn 1 năm rồi học KHOÁ MỚI ⇒ thang bắt đầu lại; mở lại KHOÁ CŨ ⇒ đi tiếp", () => {
  const nh = { ms: luc(400), i: 12, ds: ["nt"] };
  const r = dung([
    hv(1, { the: { sd: T - 20, rd: T - 25 }, hoi: { xh: "em", ev: [], nh } }),                // khoá mới bắt đầu sau lần nhắc cuối 380 ngày, chưa gửi bài
    hv(2, { the: { sd: T - 20, rd: T - 25 }, hoi: { xh: "em", ev: [], nh, bai: luc(10) } }), // như trên, đã gửi bài của khoá mới
    hv(3, { the: { sd: T - 500, rd: T - 500, ed: T + 60 }, hoi: { xh: "em", ev: [], nh } }), // khoá cũ mở lại (vd hết bảo lưu) ⇒ đi tiếp
    hv(4, { the: { sd: T - 200, rd: T - 200 }, hoi: { xh: "em", ev: [], nh } }),              // bắt đầu sau lần nhắc cuối chưa tới 1 năm ⇒ đi tiếp
  ], {});
  assert.deepEqual([1, 2, 3, 4].map((k) => cua(r, k).cau.ma), ["new", "group", "nt13", "nt13"]);
  assert.match(cua(r, 1).cau.vi, /^Khoá mới sau hơn 1 năm nghỉ · /);
});

// ===== 14/12: THANG CÂU NHẮC theo 3 hình note tay của CSKH: /new → nt1 → /group → nt2 → nt3…
/** Đi từng lần nhắc: `gui` = học viên đã gửi bài trước lần đó chưa. Mỗi lần ghi câu vừa gửi vào bộ đệm giả rồi hỏi câu kế tiếp. */
function diThang(gui, soLan) {
  const hoi = { xh: "em", ev: [], hv: luc(60) }, ra = [], vi = [];
  for (let n = 0; n < soLan; n++) {
    const khi = 5 * (soLan - n);
    if (gui[n]) hoi.bai = luc(khi + 1);
    const c = cua(dung([hv(1, { the: { sd: T - 60 }, hoi: { ...hoi } })], {}), 1).cau; ra.push(c.ma); vi.push(c.vi);
    if (c.k) hoi[c.k === "new" ? "nw" : "gr"] = luc(khi); else hoi.nh = { ms: luc(khi), i: c.i, ds: [c.s] };
  }
  return { ra, vi };
}
for (const [ten, gui, mong] of [
  ["có trả bài", [1, 1, 1, 1, 1], ["group", "nt2", "nt3", "nt4", "nt5"]],
  ["không gửi video", [0, 0, 0, 0, 0, 0, 0], ["new", "nt1", "group", "nt2", "nt3", "nt4", "nt5"]],
  ["lần 1 chưa gửi, lần 2 đã gửi", [0, 1, 0, 0, 0, 0], ["new", "group", "nt2", "nt3", "nt4", "nt5"]],
  ["lần 1 đã gửi, lần 2 chưa gửi", [1, 0, 0, 0, 0, 0], ["group", "nt2", "nt3", "nt4", "nt5", "nt6"]],
  ["lần 1, 2 đã gửi, lần 3 chưa gửi", [1, 1, 0, 0, 0, 0, 0], ["group", "nt2", "nt3", "nt4", "nt5", "nt6", "nt7"]],
  ["lần 1, 2 chưa gửi, lần 3 đã gửi", [0, 0, 1, 0, 0, 0, 0], ["new", "nt1", "group", "nt2", "nt3", "nt4", "nt5"]],
]) test(`Thang câu nhắc: ${ten}`, () => assert.deepEqual(diThang(gui, mong.length).ra, mong));

test("Thang câu nhắc: dòng vì sao · gửi bài giữa /new và /group thì bỏ qua câu 1", () => {
  assert.deepEqual(diThang([0, 0, 0, 0, 0], 5).vi, ["Chưa gửi bài · lần 1", "Chưa gửi bài · lần 2", "Chưa gửi bài · lần 3", "Đã nhận /group", "Lần trước /nt2"]);
  assert.equal(diThang([0, 1], 2).vi[1], "Đã gửi bài · chưa nhận /group");
});

test("Thang câu nhắc: /new, /group dùng chung mọi dãy · dãy số vẫn theo xưng hô", () => {
  const r = dung([hv(1, { hoi: { xh: "chi", ev: [] } }), hv(2, { hoi: { xh: "anh", ev: [], nw: luc(5) } }), hv(3, { hoi: { xh: "con", ev: [], gr: luc(5) } })], {});
  assert.deepEqual([1, 2, 3].map((k) => cua(r, k).cau.ma), ["new", "nag1", "nt2"]); // 19/12: xưng "con" mà không có dấu hiệu trẻ em ⇒ dãy thường
  assert.deepEqual([1, 2, 3].map((k) => cua(r, k).truoc?.ma ?? null), [null, "new", "group"]);
});

test("Thang câu nhắc: bài cũ, câu cũ nằm ngoài phần máy quét đọc thì lấy ở thang.json", () => {
  const ng = [hv(1, { the: { sd: T - 100 }, hoi: { xh: "em", ev: [] } }), hv(2, { hoi: { xh: "em", ev: [] } }), hv(3, { hoi: { xh: "em", ev: [], nh: { ms: luc(5), i: 1, ds: ["nt"] } } })];
  H.ghi("nhac-tra-bai/thang.json", { "111_1": { luc: luc(0), clip: luc(90) }, "111_2": { luc: luc(0), nh: { ms: luc(80), i: 7, ds: ["nt"] } }, "111_3": { luc: luc(0), gr: luc(200) } });
  const r = dung(ng, {}); H.ghi("nhac-tra-bai/thang.json", {});
  assert.deepEqual([1, 2, 3].map((k) => cua(r, k).cau.ma), ["group", "nt8", "nt2"]);
});

test("Thang câu nhắc: clip gửi trước ngày bắt đầu học chưa tính là trả bài", () => {
  const r = dung([hv(1, { the: { sd: T - 10 }, hoi: { xh: "em", ev: [], bai: luc(11) } }), hv(2, { the: { sd: T - 10 }, hoi: { xh: "em", ev: [], bai: luc(10) } })], {});
  assert.deepEqual([1, 2].map((k) => cua(r, k).cau.ma), ["new", "group"]);
});

test("Thang câu nhắc: /group gửi xen giữa chừng không kéo lùi số câu · nghỉ nửa năm rồi CSKH bắt đầu lại thì đi theo lần đó", () => {
  const nh = (n, i) => ({ ms: luc(n), i, ds: ["nt"] });
  const r = dung([hv(1, { hoi: { xh: "em", ev: [], nh: nh(12, 9), gr: luc(6) } }), hv(2, { hoi: { xh: "em", ev: [], nh: nh(400, 20), gr: luc(6) } }), hv(3, { hoi: { xh: "em", ev: [], nh: nh(400, 20), bai: luc(500), nw: luc(6) } })], {});
  assert.deepEqual([1, 2, 3].map((k) => cua(r, k).cau.ma), ["nt10", "nt2", "nt1"]);
});

test("Gửi /new hay /group hôm nay ⇒ đã nhắc, hiện đúng câu vừa gửi · bấm Đã nhắc và chốt lượt giữ đúng câu", () => {
  const r = dung([hv(1, { hoi: { xh: "em", ev: [], doc: luc(0), gr: luc(0) } }), hv(2, { hoi: { xh: "em", ev: [] } })], {});
  assert.equal(cua(r, 1).nhom, "da"); assert.equal(cua(r, 1).cau.ma, "group");
  assert.deepEqual(M.danhDau({ conv: "111_2", kq: "da", s: "nt", i: 1, k: "new", ai: "CSKH thử" }), { ok: true });
  const x = cua(M.danhSach(), 2); assert.equal(x.nhom, "da"); assert.equal(x.cau.ma, "new");
  M.datLuot({ ai: "CSKH thử", ds: [{ conv: "111_2", kieu: "mau", s: "nt", i: 1, k: "group" }, { conv: "111_1", kieu: "mau", s: "nt", i: 4, k: "bay" }] });
  assert.deepEqual(M.danhSach().luot.ds, [{ conv: "111_2", kieu: "mau", s: "nt", i: 1, k: "group" }, { conv: "111_1", kieu: "mau", s: "nt", i: 4 }]);
});

test("Máy quét đọc lại người có tin mới hơn lần đọc cuối (lượt trước đọc hỏng)", async () => {
  const { canDocLai } = await H.nap("lib/thang-nhac.mjs");
  assert.deepEqual(canDocLai({ a: { luc: 10 }, b: { luc: 10 }, c: {} }, { a: 11, b: 9, c: 99, d: 99 }), ["a"]); // c, d chưa đọc lần nào: lượt quét tự đọc từ đầu
});

test("Đếm xưng hô trên chữ CÒN DẤU: chỉ / ảnh / còn không thành chị / anh / con", async () => {
  const { demXung } = await H.nap("lib/thang-nhac.mjs");
  assert.deepEqual(demXung("Mình chỉ còn 2 ô nhịp, xem ảnh này nhé. Chí ít thì em cũng đã tập, chi phí không đổi"), { chi: 0, anh: 0, em: 1, con: 0 });
  assert.deepEqual(demXung("Chào CHỊ, chị ơi! Anh/chị nhé. Con-con"), { chi: 3, anh: 1, em: 0, con: 2 });
  assert.deepEqual(demXung("chi\u0323 gửi bài nha <b>em</b>".normalize("NFD")), { chi: 1, anh: 0, em: 1, con: 0 }); // dấu gõ rời
  assert.deepEqual(demXung("xem thêm kem, cong, anhh"), { chi: 0, anh: 0, em: 0, con: 0 }); // chỉ đếm chữ đứng riêng
  const d = demXung("em ơi"); demXung("em gửi chị", d); assert.deepEqual(d, { chi: 1, anh: 0, em: 2, con: 0 }); // cộng dồn nhiều tin
  assert.deepEqual(demXung(null), { chi: 0, anh: 0, em: 0, con: 0 });
  // máy quét thật dùng đúng hàm này, không còn đếm trên chữ đã bỏ dấu
  const ma = (await import("node:fs")).readFileSync(new URL("../scripts/ho-so/nhac-tra-bai.mjs", import.meta.url), "utf8");
  assert.match(ma, /demXung\(txt, xh\)/); assert.doesNotMatch(ma, /phang\(/);
});

test("Máy quét nhận ra /new, /group (kể cả đổi 'Mình' thành 'Con', gõ sót phím tắt, đổi link) và gom mốc từ lịch sử", async () => {
  const { nhanMau, gomThang, canDocThang } = await H.nap("lib/thang-nhac.mjs");
  H.ghi("nhac-tra-bai/mau.json", { ds: [["nt", 2, "hom nay em dang tap den dau roi ha"]] });
  const NEW = "Mình đã xem được bài chưa, có gì khó khăn nói thầy hỗ trợ cho mình nhé...", GR = "Hiện thầy có một group học tập, chỉ dành riêng cho một số học viên. 📌https://vi-du.test/a";
  assert.deepEqual([NEW, NEW.replace("Mình", "Con"), "NEW " + NEW].map((t) => nhanMau(t)?.k), ["new", "new", "new"]);
  assert.deepEqual([GR, "/grou[ " + GR].map((t) => nhanMau(t)?.k), ["group", "group"]);
  assert.equal(nhanMau("Em đã xem được bài thầy gửi hôm qua chưa, tập tới đâu rồi"), null);
  assert.deepEqual(nhanMau("Hôm nay em đang tập đến đâu rồi ha?"), { i: 2, ds: ["nt"] });
  const t = (n) => new Date(luc(n)).toISOString().replace("Z", "");
  assert.deepEqual(gomThang([{ utc: t(30), vai: "gv", text: NEW }, { utc: t(28), vai: "hv", clip: true, text: "" }, { utc: t(20), vai: "gv", text: GR }, { utc: t(19), vai: "hv", text: GR }], 1), { luc: 1, te: 0, nw: luc(30), clip: luc(28), gr: luc(20) });
  // đọc trọn lịch sử một lần cho người chưa rõ bậc; đọc rồi, đã tới tin đầu tiên, hay đã ở câu 2 trở đi thì thôi
  assert.equal(canDocThang({ doc: 5 }, null), true); assert.equal(canDocThang({ doc: 5, nh: { i: 1 } }, null), true);
  assert.equal(canDocThang({ doc: 5, nh: { i: 2 } }, null), false); assert.equal(canDocThang({ doc: 5, tron: 1 }, null), false);
  assert.equal(canDocThang({ doc: 9, t: 5 }, { luc: 6 }), false); assert.equal(canDocThang({ doc: 9, t: 7 }, { luc: 6 }), true); // có tin máy quét cũ đọc mà chưa nhận ra /new, /group
});

// ===== 12/12 thầy: GIÃN = một nút (như Ngưng / Tạm ngưng). Chỉ nhắc thứ 7, chủ nhật, khi chưa gửi bài từ 5 ngày; checklist riêng; tag NTB cũ ⇒ Giãn.
const ngay = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
const msNgay = (n) => n * 864e5 + 3 * 3600e3; // 10:00 giờ Việt Nam ngày n
const T7 = ngay(2026, 12, 12), CN = T7 + 1, T2 = T7 + 2, T4 = T7 + 4; // 12/12/2026 là thứ 7

test("Giãn: thứ 7 chưa gửi bài từ 5 ngày ⇒ cần nhắc; vừa gửi bài ⇒ không cần; đã nhắc thứ 7 ⇒ chủ nhật là đã nhắc", () => {
  assert.equal(M.trangThaiGian({ bai: msNgay(T7 - 6) }, 0, T7).gn, "nay");
  assert.equal(M.trangThaiGian({ bai: msNgay(T7 - 2) }, 0, T7).gn, "bo");
  assert.equal(M.trangThaiGian({ bai: msNgay(T7 - 2) }, 0, T7).nBai, T7 - 2);
  assert.equal(M.trangThaiGian({ ev: [{ ms: msNgay(T7 - 1), ai: "hv", k: "clip" }] }, 0, T7).gn, "bo"); // bài thấy trong sự kiện gần nhất
  assert.equal(M.trangThaiGian({ bai: msNgay(T7 - 9) }, msNgay(T7), CN).gn, "da");
  assert.equal(M.trangThaiGian({ bai: msNgay(T7 - 9) }, 0, CN).gn, "nay"); // thứ 7 chưa nhắc ⇒ chủ nhật vẫn cần nhắc
  assert.equal(M.trangThaiGian({}, 0, T7).gn, "nay"); // chưa thấy bài nào
});

test("Giãn: thứ 2–6 không vào danh sách; cuối tuần trước bỏ sót ⇒ tồn; đã nhắc / có bài sau đó ⇒ chờ cuối tuần", () => {
  assert.equal(M.trangThaiGian({ bai: msNgay(T7 - 9) }, 0, T2).gn, "ton");
  assert.equal(M.trangThaiGian({ bai: msNgay(T7 - 9) }, 0, T4).tre, 3);
  assert.equal(M.trangThaiGian({ bai: msNgay(T7 - 9) }, msNgay(CN), T2).gn, "cho");
  assert.equal(M.trangThaiGian({ bai: msNgay(T2) }, 0, T4).gn, "cho");
  assert.equal(M.trangThaiGian({ bai: msNgay(T7 - 2) }, 0, T2).gn, "cho"); // cuối tuần vừa rồi không cần nhắc ⇒ không thành tồn
  assert.equal(M.trangThaiGian({ bai: msNgay(T7 - 9) }, 0, T2, msNgay(T2)).gn, "cho"); // vừa bấm Giãn hôm nay ⇒ không tính tuần trước
});

test("Giãn: tách khỏi Hôm nay / Tồn thường; tag NTB cũ ⇒ Giãn; Bỏ giãn trên tool thắng tag; Ngưng vẫn đứng trước", () => {
  const ds = [hv(1, { im: 6 }), hv(2, { im: 6 }), hv(3, { im: 6 }), hv(4, { im: 6 }), hv(5, { im: 6 })];
  H.ghi("ho-so-hoc-vien/the-hoc-vien.json", { ngay: T, the: Object.fromEntries(ds.map((x) => [x.ma, x.the])) });
  H.ghi("ho-so-hoc-vien/noi-pancake.json", Object.fromEntries(ds.map((x) => [x.ma, x.noi])));
  H.ghi("nhac-tra-bai/bo-dem.json", { lanCuoi: Math.floor(Date.now() / 1000), hoi: Object.fromEntries(ds.map((x) => [x.conv, x.hoi])), tagHV: { ds: ds.map((x) => x.conv) }, tagNTB: { ds: ["111_2", "111_3", "111_4"] } });
  const tt = { luat: { "111_1": { loai: "gian", ai: "GV A", luc: Date.now() }, "111_3": { loai: "thuong", ai: "CSKH", luc: Date.now() }, "111_4": { loai: "khong", ai: "CSKH", luc: Date.now() } } };
  H.ghi("nhac-tra-bai/trang-thai.json", tt); H.xoa("nhac-tra-bai/theo-ngay.json");
  const r = M.danhSach();
  assert.equal(cua(r, 1).gian.nguon, "nut"); assert.equal(cua(r, 2).gian.nguon, "tag");
  assert.equal(cua(r, 3).gian, null); assert.equal(cua(r, 3).nhom, "ton");   // Bỏ giãn ⇒ về nhắc thường
  assert.equal(cua(r, 4).gian, null); assert.equal(cua(r, 4).nhom, "khong"); // Ngưng nhắc đứng trước Giãn
  const gCan = r.dem.gian.can, gTong = Object.entries(r.dem.gian).filter(([k]) => k !== "can").reduce((a, [, v]) => a + v, 0);
  assert.equal(gTong, 2);
  assert.equal(r.dem.ton + r.dem.nay, 2); // người 3 và 5: Giãn không tính vào Hôm nay / Tồn thường
  assert.ok(gCan <= 2);
});

test("Nút Giãn: một bấm, không số ngày; Bỏ giãn với người còn tag NTB ⇒ ghi 'thuong'; mọi lần đều có lịch sử", () => {
  dung([hv(1), hv(2)], {});
  const dem = H.doc("nhac-tra-bai/bo-dem.json"); dem.tagNTB = { ds: ["111_2"] }; H.ghi("nhac-tra-bai/bo-dem.json", dem);
  assert.deepEqual(M.datLuat({ conv: "111_1", loai: "gian", ai: "GV A" }), { ok: true });
  let tt = H.doc("nhac-tra-bai/trang-thai.json");
  assert.equal(tt.luat["111_1"].loai, "gian"); assert.equal(tt.luat["111_1"].ngay, undefined);
  assert.equal(tt.ls["111_1"].at(-1).viec, "Giãn: chỉ nhắc cuối tuần");
  assert.deepEqual(M.datLuat({ conv: "111_1", loai: "bogian", ai: "CSKH" }), { ok: true });
  assert.deepEqual(M.datLuat({ conv: "111_2", loai: "bogian", ai: "CSKH" }), { ok: true });
  tt = H.doc("nhac-tra-bai/trang-thai.json");
  assert.equal(tt.luat["111_1"], undefined); assert.equal(tt.luat["111_2"].loai, "thuong");
  assert.equal(tt.ls["111_2"].at(-1).viec, "Bỏ giãn");
  assert.ok(M.datLuat({ conv: "111_1", loai: "bogian" }).loi); // đang không giãn
});

test("13/12: tin máy gửi qua API Pancake (\"Public API\", luồng Tạo hồ sơ Sales) không phải người nhắc, không phải CSKH", async () => {
  const { laTinMay, laCSKH, TK_CSKH } = await import("../lib/dau-hieu-nhac.mjs");
  assert.equal(laTinMay("Public API"), true);
  assert.equal(laCSKH("Public API"), false);
  for (const ten of TK_CSKH) assert.equal(laTinMay(ten), false);
  assert.equal(laTinMay(undefined), false);
  // máy quét dùng đúng hàm này khi xét "câu riêng" (nguoi)
  const src = (await import("node:fs")).readFileSync(new URL("../scripts/ho-so/nhac-tra-bai.mjs", import.meta.url), "utf8");
  assert.match(src, /nguoi: !!f\.uid && !laTinMay\(f\.admin_name\)/);
  // máy xác nhận việc CSKH (Nhắc học, Nhắc 1/2, Hết bảo lưu…) không lấy tin máy gửi làm bằng chứng CSKH đã làm
  const xn = (await import("node:fs")).readFileSync(new URL("../server/xac-nhan-nhac.mjs", import.meta.url), "utf8");
  assert.match(xn, /m\.vai === "gv" && !laTinMay\(m\.nguoi\)/);
});

// 19/12 thầy duyệt dãy te ("1. ok"): xưng "con" KHÔNG suy ra là trẻ em. Dãy te chỉ khi có dấu hiệu chắc:
// CSKH đã gửi câu chỉ dãy te mới có, CSKH bấm "Trẻ em" ở thẻ, ghi chú Pancake có "te"/"PH". Không thì dãy thường, xưng "con".
test("Dãy te chỉ khi có dấu hiệu trẻ em; xưng con không có dấu hiệu thì dãy thường đổi chữ con", () => {
  const CHUNG = ["nt", "nat", "ng", "nag", "te"];
  const r = dung([
    hv(1, { hoi: { xh: "con", ev: [] } }),                                             // không dấu hiệu
    hv(2, { hoi: { xh: "con", ev: [] }, noi: { gender: "male" } }),                    // không dấu hiệu, nam
    hv(3, { hoi: { xh: "con", ev: [], teGc: 1 } }),                                    // ghi chú te/PH
    hv(4, { hoi: { xh: "con", ev: [], teMs: luc(40) } }),                              // từng gửi câu chỉ dãy te
    hv(5, { hoi: { xh: "con", ev: [], nh: { ms: luc(8), i: 3, ds: CHUNG } } }),        // câu chung 5 dãy: chưa chắc
    hv(6, { hoi: { xh: "con", ev: [] } }),                                             // CSKH bấm "Trẻ em"
    hv(7, { hoi: { xh: "con", ev: [], nh: { ms: luc(8), i: 3, ds: CHUNG }, teGc: 1 } }),
    hv(8, { hoi: { xh: "con", ev: [], gc: { s: "nt", i: 24, ms: luc(6) }, teMs: luc(60) } }), // từng nhận câu te, CSKH đã chuyển dãy nữ trẻ
  ], { nhac: {}, luat: {}, day: { "111_6": "te" } });
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((k) => cua(r, k).cau.s), ["nt", "nat", "te", "te", "nt", "te", "te", "nt"]);
  assert.equal(cua(r, 1).xung, "con"); // dãy thường nhưng chữ gọi vẫn là "con"
});

test("Dãy te: hồ sơ ghi \"con\" cũng theo dấu hiệu, không tự sang dãy te", () => {
  H.ghi("ho-so-hoc-vien/xung-ho.json", { ds: { A90001: "con", A90002: "con" } });
  try {
    const r = dung([hv(1, { hoi: { xh: "em", ev: [] } }), hv(2, { hoi: { xh: "em", ev: [], teGc: 1 } })], { nhac: {}, luat: {}, day: {} });
    assert.deepEqual([1, 2].map((k) => [cua(r, k).cau.s, cua(r, k).xung]), [["nt", "con"], ["te", "con"]]);
  } finally { H.ghi("ho-so-hoc-vien/xung-ho.json", { ds: {} }); }
});

test("Dấu hiệu trẻ em: ghi chú Pancake 'te' / 'PH' (viết hoa) đứng riêng; 'tê', 'thực tế', 'phụ', '15 ph', 'note-te' không tính", async () => {
  const { ghiChuTre, coDauHieuTre } = await H.nap("lib/xung-ho.mjs");
  assert.deepEqual(["te", "TE", "PH", "Ph", "bé này PH nhắn thay", "(te)", "te' 5", "TE - mẹ nhắn"].map(ghiChuTre), [true, true, true, true, true, true, true, true]);
  assert.deepEqual(["học viên bị tê tay", "thực tế", "phải tập", "Tết", "nt 24", "", "ph", "gọi lại sau 15 ph", "note-te", "FB phụ: …", "XƯNG CON - NỮ TRẺ ' 4"].map(ghiChuTre),
    [false, false, false, false, false, false, false, false, false, false, false]);
  // 19/12 Uỷ ban VƯỚNG: theo dãy CSKH chọn sau cùng
  assert.equal(coDauHieuTre({ tay: "nt", o: { teMs: 1 } }), false);                       // bấm Nữ trẻ sau khi từng gửi câu te
  assert.equal(coDauHieuTre({ tay: "te" }), true);
  assert.equal(coDauHieuTre({ o: { teMs: 5, gc: { s: "nt", i: 24, ms: 9 } } }), false);    // ghi chú dãy nữ trẻ sau câu te
  assert.equal(coDauHieuTre({ o: { teMs: 9, gc: { s: "nt", i: 24, ms: 5 } } }), false);    // thẻ nhắc lấy ghi chú dãy trước câu không ghi dãy ⇒ …K theo đúng thẻ (A04803)
  assert.equal(coDauHieuTre({ o: { nh: { ms: 9, i: 11, ds: ["te"] } } }), true);              // câu chỉ dãy te gần nhất
  assert.equal(coDauHieuTre({ o: { teGc: 1, nh: { ms: 5, i: 3, ds: ["nt"] } } }), false);  // ghi chú PH nhưng CSKH đang dùng dãy nữ trẻ
  assert.equal(coDauHieuTre({ o: { teGc: 1, nh: { ms: 5, i: 3, ds: ["nt", "nat", "ng", "nag", "te"] } } }), true); // câu chung 5 dãy không tính
  assert.equal(coDauHieuTre({}), false);
  assert.equal(coDauHieuTre({ th: { te: 0 } }), false);
  assert.equal(coDauHieuTre({ th: { te: 5 } }), true);
  assert.equal(coDauHieuTre({ th: { teGc: 1 } }), true);
  assert.equal(coDauHieuTre({ mau: { ds: ["nt", "te"] } }), false);
  assert.equal(coDauHieuTre({ mau: { s: "te" } }), true);
});

test("Máy quét: người xưng con mà thang chưa có ô te thì đọc trọn lịch sử một lần; gomThang nhớ câu chỉ dãy te", async () => {
  const { gomThang, canDocThang } = await H.nap("lib/thang-nhac.mjs");
  assert.equal(canDocThang({ xh: "con", tron: true, nh: { i: 5 } }, { luc: 1 }), true);
  assert.equal(canDocThang({ xh: "con", tron: true, nh: { i: 5 } }, { luc: 1, te: 0 }), false);
  assert.equal(canDocThang({ xh: "chi", tron: true, nh: { i: 5 } }, { luc: 1 }), false);
  assert.equal(gomThang([], 1).te, 0);
});

test("20/12 BÍ THƯ duyệt: khoá gói Tự học (TH, không GV sửa bài) không vào danh sách nhắc trả bài; cùng hội thoại còn khoá khác thì vẫn nhắc", () => {
  const ba = hv(3); const khac = { ...hv(3), ma: "A90013", the: { sd: T - 30, ed: T + 100, rd: T - 30, bl: [], goi: "20W" } };
  const r = dung([hv(1, { the: { goi: "TH" } }), hv(2, { the: { goi: "20W" } }), { ...ba, the: { ...ba.the, goi: "TH" } }, khac], {});
  assert.deepEqual(r.ds.map((x) => x.conv).sort(), ["111_2", "111_3"]);
  assert.deepEqual(cua(r, 3).ma, ["A90013"], "chỉ khoá 20W của hội thoại 3");
});

test("20/12 BÍ THƯ duyệt (Uỷ ban đợt 4): máy tự chuyển Gmail ⇒ lịch sử ghi 'Máy' kèm người đang mở; ngoài danh sách thì không ghi; đã ở Gmail thì thôi", () => {
  dung([hv(1), hv(2, { the: { ed: T - 1 } })], {});
  assert.deepEqual(M.datLuat({ conv: "111_1", loai: "gmail", may: true, ai: "CSKH Một", lydo: "Facebook báo: học viên đã chặn tin nhắn của trang" }), { ok: true });
  const tt = H.doc("nhac-tra-bai/trang-thai.json");
  assert.equal(tt.luat["111_1"].ai, "Máy"); assert.equal(tt.luat["111_1"].may, 1);
  assert.match(tt.luat["111_1"].lydo, /chặn tin nhắn của trang · CSKH Một đang mở hội thoại$/);
  assert.equal(tt.ls["111_1"].at(-1).ai, "Máy"); assert.match(tt.ls["111_1"].at(-1).viec, /^Máy chuyển sang liên hệ qua Gmail/);
  assert.deepEqual(M.datLuat({ conv: "111_1", loai: "gmail", may: true, ai: "CSKH Hai", lydo: "x" }), { ok: true, san: true });
  const ngoai = M.datLuat({ conv: "111_2", loai: "gmail", may: true, ai: "CSKH Một", lydo: "x" });
  assert.equal(ngoai.ngoai, true); assert.match(ngoai.loi, /không ở danh sách nhắc trả bài/);
  assert.equal(H.doc("nhac-tra-bai/trang-thai.json").luat["111_2"], undefined, "không ghi gì");
  // nút tay "Gửi không tới?" vẫn ghi tên CSKH
  M.datLuat({ conv: "111_1", loai: "xoa", ai: "CSKH Một" });
  M.datLuat({ conv: "111_1", loai: "gmail", ai: "CSKH Một", lydo: "CSKH báo: tin không gửi tới" });
  assert.equal(H.doc("nhac-tra-bai/trang-thai.json").luat["111_1"].ai, "CSKH Một");
});
