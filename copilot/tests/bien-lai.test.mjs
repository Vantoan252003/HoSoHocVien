// 17/12 thầy: bài kiểm máy chủ Biên lai thu tiền (tạm gắn Quản lý; sau này giao Giám đốc chỉnh cấu hình).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat } from "./ho-tro/hop-cat.mjs";

test("máy chủ /api/bien-lai/*: chỉ Sales/Quản lý dùng, chỉ vai được quyền sửa chính sách, ghi nhật ký", async () => {
  const H = hopCat(["server/bien-lai.mjs"]);
  try {
    const { xuLyBienLai } = await H.nap("server/bien-lai.mjs");
    const QL = { id: "NS00", ten: "Quản lý", vai: "ql" };
    const SA = { id: "NS16", ten: "Sales 1", vai: "sales" };
    const GV = { id: "NS01", ten: "GV 1", vai: "gv" };

    assert.equal(xuLyBienLai("cau-hinh", {}, null)[0], 403);
    assert.equal(xuLyBienLai("cau-hinh", {}, GV)[0], 403);
    assert.equal(xuLyBienLai("cau-hinh", {}, SA)[0], 200);
    assert.equal(xuLyBienLai("luu-cau-hinh", { donVi: "Thử" }, SA)[0], 403);
    assert.equal(xuLyBienLai("ghi-nhat-ky", { so: "BL-S1", ma: "A99002", tong: 1000 }, SA)[0], 200);
    const logRaw = fs.readFileSync(H.goc + "/data-private/bien-lai/lich-su.jsonl", "utf8");
    assert.match(logRaw, /BL-S1.*1000/);
  } finally {
    H.don();
  }
});

// 17/12 thầy: "những chính sách này … module cho phép bên phía quản lý đc quy định và nó sẽ link với hoá đơn",
// "Mục chính sách chuyển nhượng nên cho phần quản lý điều khiển thay vì giữ cứng luật trong code".
test("chính sách và thông tin đơn vị không nằm trong mã: chưa cài thì trống; bản nháp chỉ điền sẵn cho Quản lý; mỗi mục bật/tắt", async () => {
  const H = hopCat(["server/bien-lai.mjs"]);
  try {
    const M = await H.nap("server/bien-lai.mjs");
    const { xuLyBienLai } = M;
    const QL = { id: "NS00", ten: "Quản lý", vai: "ql" };
    const SA = { id: "NS16", ten: "Sales 1", vai: "sales" };

    // mã không còn chữ chính sách hay thông tin công ty
    const src = fs.readFileSync(new URL("../server/bien-lai.mjs", import.meta.url), "utf8");
    assert.doesNotMatch(src, /Mã số thuế:|\d{10}|@gmail|hoàn trả|bảo lưu tối đa|chuyển nhượng cho/i);
    assert.equal(M.VAI_SUA_CHINH_SACH, "ql", "quyền sửa ở một chỗ");

    // chưa có cấu hình: mọi ô trống, mọi mục tắt, có khung các mục
    const [, r0] = xuLyBienLai("cau-hinh", {}, SA);
    assert.equal(r0.cauHinh.donVi, "");
    assert.equal(r0.cauHinh.mst, "");
    assert.equal(Object.values(r0.cauHinh.chinhSach).some((m) => m.bat || m.chu), false);
    assert.deepEqual(r0.khung.map((k) => k.id), ["baoLuu", "thoiHan", "chuyenNhuong", "tuHoc", "tuHocThoiHan", "hoanTien"]);
    assert.equal(r0.nhap, undefined, "Sales không nhận bản nháp");

    // có bản nháp trong data-private: chỉ Quản lý nhận, và bản nháp không tự in (bản đang dùng vẫn trống)
    fs.mkdirSync(H.goc + "/data-private/bien-lai", { recursive: true });
    fs.writeFileSync(
      H.goc + "/data-private/bien-lai/cau-hinh-mau.json",
      JSON.stringify({ donVi: "CÔNG TY GIẢ", mst: "0000000000", chinhSach: { chuyenNhuong: { bat: true, chu: "Chữ nháp chuyển nhượng" } } }),
    );
    const [, rQ] = xuLyBienLai("cau-hinh", {}, QL);
    assert.equal(rQ.nhap.donVi, "CÔNG TY GIẢ");
    assert.equal(rQ.nhap.chinhSach.chuyenNhuong.chu, "Chữ nháp chuyển nhượng");
    assert.equal(rQ.cauHinh.donVi, "", "bản nháp không phải bản đang dùng");
    assert.equal(rQ.cauHinh.chinhSach.chuyenNhuong.bat, false, "chuyển nhượng tắt tới khi Quản lý tự bật");

    // Quản lý lưu: bật từng mục, đổi nhóm gói; mục lạ bị bỏ, ap lạ về mặc định
    const [c1, r1] = xuLyBienLai(
      "luu-cau-hinh",
      {
        donVi: "CÔNG TY GIẢ",
        mst: "0000000000",
        dauXacNhan: "ĐÃ THU",
        chinhSach: {
          baoLuu: { bat: true, chu: "Bảo lưu giả" },
          chuyenNhuong: { bat: false, chu: "Chuyển nhượng giả" },
          hoanTien: { bat: true, ap: "tatCa", chu: "Hoàn tiền giả" },
          tuHoc: { bat: true, ap: "khong-co", chu: "Tự học giả" },
          laLa: { bat: true, chu: "không có trong khung" },
        },
      },
      QL,
    );
    assert.equal(c1, 200);
    const cs = r1.cauHinh.chinhSach;
    assert.deepEqual(cs.baoLuu, { bat: true, ap: "coBaoLuu", chu: "Bảo lưu giả" });
    assert.equal(cs.chuyenNhuong.bat, false);
    assert.equal(cs.tuHoc.ap, "khongBaoLuu");
    assert.equal(cs.laLa, undefined);
    assert.equal(r1.cauHinh.dauXacNhan, "ĐÃ THU");
    assert.equal(r1.cauHinh.capNhatBoi, "Quản lý");

    // đọc lại đúng bản vừa lưu
    assert.equal(xuLyBienLai("cau-hinh", {}, SA)[1].cauHinh.chinhSach.hoanTien.chu, "Hoàn tiền giả");
  } finally {
    H.don();
  }
});

// 17/12 BÍ THƯ: mỗi biên lai một số riêng, theo ngày, tăng dần, đọc từ lich-su.jsonl; giữ mã khoá; 0đ không cấp.
test("máy chủ /api/bien-lai/cap-so: số riêng theo ngày, tăng dần, giữ mã khoá, 0đ bị chặn", async () => {
  const H = hopCat(["server/bien-lai.mjs"]);
  try {
    const { xuLyBienLai } = await H.nap("server/bien-lai.mjs");
    const SA = { id: "NS16", ten: "Sales 1", vai: "sales" };
    const cap = (b) => xuLyBienLai("cap-so", b, SA);

    assert.deepEqual(cap({ ngay: "2026-12-17", tong: 2800000 }), [200, { ok: true, so: "BL-KL-171226-01" }]);
    assert.equal(cap({ ngay: "2026-12-17", tong: 2800000 })[1].so, "BL-KL-171226-02", "cùng ngày, không mã: không trùng");
    assert.equal(cap({ ngay: "2026-12-17", ma: "a99001", tong: 4900000 })[1].so, "BL-A99001-171226-03", "giữ mã khoá, đếm chung cả ngày");
    assert.equal(cap({ ngay: "2026-12-18", tong: 800000 })[1].so, "BL-KL-181226-01", "sang ngày mới đếm lại");

    const [c0, r0] = cap({ ngay: "2026-12-17", tong: 0 });
    assert.equal(c0, 400);
    assert.match(r0.loi, /chưa có học phí/);
    assert.equal(cap({ ngay: "2026-12-17" })[0], 400);

    // dòng nhật ký cũ (số không có thứ tự) hay dòng hỏng không làm sai số
    fs.appendFileSync(H.goc + "/data-private/bien-lai/lich-su.jsonl", '{"so":"BL-KL-171226"}\nkhông phải json\n');
    assert.equal(cap({ ngay: "2026-12-17", tong: 1 })[1].so, "BL-KL-171226-04");

    const dong = fs.readFileSync(H.goc + "/data-private/bien-lai/lich-su.jsonl", "utf8").trim().split("\n").filter((l) => l.startsWith("{"));
    assert.equal(dong.filter((l) => /"so":"BL-[A-Z0-9]+-\d{6}-\d+"/.test(l)).length, 5, "mỗi số cấp ra có một dòng nhật ký");
    assert.equal(xuLyBienLai("cap-so", { tong: 1 }, { id: "G", ten: "GV", vai: "gv" })[0], 403);
  } finally {
    H.don();
  }
});
