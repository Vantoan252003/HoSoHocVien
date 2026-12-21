// 17/12 thầy: bài kiểm đọc tiền bằng chữ, mẫu HTML/PDF, tích hợp Biên lai vào Phiếu chốt / Tạo hồ sơ và phân quyền.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.chrome = {
  storage: { local: { get: async () => ({ phien: "p" }) }, onChanged: { addListener: () => {} } },
  runtime: { sendMessage: (_m, cb) => cb({ ok: true }) },
};

const { appState } = await import("../extension/content/shared/app-state.js");
const fmt = await import("../extension/content/receipt/receipt-format.js");
const panel = await import("../extension/content/receipt/receipt-panel.js");
const { setPackageRules } = await import("../extension/content/shared/constants.js");

test("đọc số tiền tiếng Việt bằng chữ, ngày định dạng trang trọng và tính tổng chiết khấu + sách", () => {
  assert.equal(fmt.numberToVietnameseWords(4320000), "Bốn triệu ba trăm hai mươi nghìn đồng chẵn");
  assert.equal(fmt.numberToVietnameseWords(2250000), "Hai triệu hai trăm năm mươi nghìn đồng chẵn");
  assert.equal(fmt.numberToVietnameseWords(1005000), "Một triệu không trăm linh năm nghìn đồng chẵn");
  assert.equal(fmt.numberToVietnameseWords(155000), "Một trăm năm mươi lăm nghìn đồng chẵn");
  assert.equal(fmt.numberToVietnameseWords(121000), "Một trăm hai mươi mốt nghìn đồng chẵn");
  assert.equal(fmt.numberToVietnameseWords(0), "Không đồng");
  assert.equal(fmt.formatReceiptDateVN("2026-12-17"), "Thứ Năm, ngày 17 tháng 12 năm 2026");

  const m = fmt.buildReceiptModel({
    ngay: "2026-12-17",
    tenKhach: "Học Viên Giả",
    ma: "A99001",
    khoaHoc: "Gói Giả 24W",
    thoiHan: "17/12/2026 – 03/06/2027",
    hocPhi: "2500000",
    chietKhau: "10",
    sach: "NLCB",
    tienSach: "250000",
    choPhepBaoLuu: true,
  });
  assert.equal(m.soBienLai, "BL-A99001-171226-…", "chưa xuất: số tạm, máy chủ cấp số thật lúc xuất");
  assert.equal(m.grandTotalText, "2.500.000đ", "17/12: tiền theo chuẩn chung, không dấu cách");
  assert.equal(m.items.length, 2);
  assert.equal(m.grandTotal, 2500000); // 2.250.000 + 250.000
  assert.equal(m.grandTotalWords, "Hai triệu năm trăm nghìn đồng chẵn");

  // chưa có cài đặt của Quản lý: khung biên lai vẫn đủ, không in chữ chính sách tạm nào
  const html = fmt.buildReceiptHtml(m);
  assert.match(html, /BIÊN LAI THU TIỀN/);
  assert.match(html, /Official Payment Receipt/);
  assert.match(html, /data:image\/png;base64,/);
  assert.match(html, /#C3A169/i);
  assert.match(html, /BL-A99001-171226/);
  assert.equal(m.hasPolicyBox, false);
  assert.equal(m.missingPolicy, true);
  assert.equal(m.missingOrg, true);
  assert.doesNotMatch(html, /bảo lưu|hoàn trả|chuyển nhượng|Mã số thuế/i, "không còn chữ chính sách hay thông tin đơn vị viết sẵn");
});

// 17/12 thầy: "Mục chính sách chuyển nhượng nên cho phần quản lý điều khiển thay vì giữ cứng luật trong code".
test("chính sách và thông tin đơn vị lấy từ cài đặt của Quản lý: chỉ in mục được tick, đúng nhóm gói", () => {
  const cfg = {
    ...fmt.DEFAULT_RECEIPT_CONFIG,
    donVi: "CÔNG TY GIẢ",
    mst: "0000000000",
    tenKhoaMacDinh: "Khoá Giả",
    tieuDeChinhSach: "ĐIỀU KHOẢN GIẢ",
    dauXacNhan: "DẤU GIẢ",
    chanTrang: "Chân trang giả",
    chinhSach: {
      baoLuu: { bat: true, ap: "coBaoLuu", chu: "Bảo lưu giả X" },
      chuyenNhuong: { bat: false, ap: "coBaoLuu", chu: "Chuyển nhượng giả Y" },
      tuHoc: { bat: true, ap: "khongBaoLuu", chu: "Tự học giả Z" },
      hoanTien: { bat: true, ap: "tatCa", chu: "Hoàn tiền giả W" },
    },
  };
  const base = { ngay: "2026-12-17", hocPhi: "1000000", khoaHoc: "Gói Giả" };
  const mBl = fmt.buildReceiptModel({ ...base, choPhepBaoLuu: true }, cfg);
  const html = fmt.buildReceiptHtml(mBl);
  assert.equal(mBl.hasPolicyBox, true);
  assert.equal(mBl.missingPolicy, false);
  assert.match(html, /CÔNG TY GIẢ/);
  assert.match(html, /0000000000/);
  assert.match(html, /Khoá Giả · Gói Giả/, "tên khoá đứng trước do Quản lý đặt");
  assert.match(html, /ĐIỀU KHOẢN GIẢ/);
  assert.match(html, /Bảo lưu giả X/);
  assert.match(html, /Hoàn tiền giả W/);
  assert.match(html, /DẤU GIẢ/);
  assert.match(html, /Chân trang giả/);
  assert.doesNotMatch(html, /Chuyển nhượng giả Y/, "mục không tick thì không in");
  assert.doesNotMatch(html, /Tự học giả Z/, "mục của gói không bảo lưu không in cho gói có bảo lưu");

  const htmlTh = fmt.buildReceiptHtml(fmt.buildReceiptModel({ ...base, choPhepBaoLuu: false }, cfg));
  assert.match(htmlTh, /Tự học giả Z/);
  assert.doesNotMatch(htmlTh, /Bảo lưu giả X/);

  // chỉ còn mục hoàn tiền: vẫn có khung, không báo thiếu
  const onlyRefund = { ...cfg, chinhSach: { hoanTien: cfg.chinhSach.hoanTien } };
  assert.equal(fmt.buildReceiptModel(base, onlyRefund).missingPolicy, false);
  // tick nhưng chưa có chữ: coi như chưa cài
  const emptyText = { ...cfg, chinhSach: { baoLuu: { bat: true, ap: "coBaoLuu", chu: "  " } } };
  assert.equal(fmt.buildReceiptModel({ ...base, choPhepBaoLuu: true }, emptyText).missingPolicy, true);
});

test("chế độ preview-first không bắt nhập lại; Sales không có nút rời ở đầu khung; chỉ Quản lý có Sửa chính sách", () => {
  for (const vai of ["gv", "cskh"]) {
    appState.user = { id: "U1", ten: "NV", vai };
    assert.equal(panel.renderReceiptLauncher("111_1"), "", `vai ${vai} ẩn hẳn Biên lai`);
    assert.equal(panel.renderReceiptLauncher("111_1", { mode: "manager" }), "");
  }

  appState.user = { id: "S1", ten: "Sales 1", vai: "sales" };
  // Sales không hiện nút lẻ đứng trên đầu Phiếu chốt / Tạo hồ sơ
  assert.equal(panel.renderReceiptLauncher("111_1", { mode: "manager" }), "");
  // Sales vẫn có link gọn ở thẻ học viên cho khách cũ xin cấp lại
  assert.match(panel.renderReceiptLauncher("111_1", { mode: "card" }), /id="rcptOpenBtn"[^>]*>Xuất biên lai<\/button>/);
  assert.doesNotMatch(panel.renderReceiptLauncher("111_1", { mode: "card" }), /id="rcptOpenCfgBtn"/);

  // Mở từ dữ liệu đã chốt (có sẵn học phí) -> mặc định ẩn form nhập, hiện ngay nút 1 bấm + "Chỉnh chi tiết"
  panel.openReceiptDrawer("111_1", {
    tenKhach: "HV Giả",
    ma: "A99001",
    khoaHoc: "Gói Giả",
    hocPhi: "2250000",
    nganHang: "Ngân hàng Giả",
    choPhepBaoLuu: true,
  });
  const s = panel.getReceiptState("111_1");
  s.showPreview = false;
  assert.equal(s.showEdit, false, "đã có học phí thì không hiện form nhập lặp lại");
  const salesHtml = panel.renderReceiptLauncher("111_1", { mode: "embedded" });
  assert.match(salesHtml, /id="rcptCopyPngBtn"[^>]*>Chép ảnh gửi khách<\/button>/);
  assert.match(salesHtml, /id="rcptToggleEditBtn"[^>]*>Chỉnh chi tiết/);
  assert.doesNotMatch(salesHtml, /id="rcptFee"/, "ẩn ô nhập khi chưa bấm Chỉnh chi tiết");
  assert.doesNotMatch(salesHtml, /data-rcpt-tab="cfg"/, "Sales không thấy tab Sửa chính sách");
  assert.match(salesHtml, /Chưa đọc được mẫu biên lai từ máy chủ\./, "máy chủ chưa trả cài đặt: một dòng ngắn cho Sales");

  // Mở từ thẻ cũ chưa có học phí -> tự mở sẵn form để điền học phí ngay
  panel.openReceiptDrawer("111_2", { tenKhach: "HV Cũ", ma: "A99002", hocPhi: "" });
  const s2 = panel.getReceiptState("111_2");
  s2.showPreview = false;
  assert.equal(s2.showEdit, true);
  assert.match(panel.renderReceiptLauncher("111_2", { mode: "card" }), /id="rcptFee"/);
  s2.open = false;

  // Quản lý thấy tab Sửa chính sách và lối vào Biên lai lẻ
  appState.user = { id: "QL", ten: "Quản lý", vai: "ql" };
  const qlHtml = panel.renderReceiptLauncher("111_1", { mode: "embedded" });
  assert.match(qlHtml, /id="rcptDownloadPngBtn"[^>]*>Tải PNG<\/button>/);
  assert.match(qlHtml, /data-rcpt-tab="cfg"[^>]*>Sửa chính sách<\/button>/);
  assert.doesNotMatch(qlHtml, /type="date"/);
  s.open = false;
  assert.match(panel.renderReceiptLauncher("111_1", { mode: "manager" }), /id="rcptOpenCfgBtn"/);
});

test("Biên lai đã tích hợp vào đúng màn hình Đã chốt phiếu và danh sách việc sau Tạo hồ sơ", () => {
  const slipSrc = fs.readFileSync(new URL("../extension/content/sales/closing-slip.js", import.meta.url), "utf8");
  assert.match(slipSrc, /id="slipReceiptBtn"[^>]*>Xuất biên lai<\/button>/);
  assert.match(slipSrc, /renderReceiptLauncher\(conversationId,\s*\{\s*mode:\s*"embedded"\s*\}\)/);
  assert.doesNotMatch(slipSrc, /standalone:\s*true/);

  const panelSrc = fs.readFileSync(new URL("../extension/content/sales/panel.js", import.meta.url), "utf8");
  assert.match(panelSrc, /t:\s*"Biên lai thu tiền"/);
  assert.match(panelSrc, /copyReceiptFromSeed/);
  assert.match(panelSrc, /totalAmount\s*>\s*bookAmount\s*\?\s*totalAmount\s*-\s*bookAmount/);
  assert.doesNotMatch(panelSrc, /standalone:\s*true/);
});

// 17/12 BÍ THƯ: mỗi biên lai một số riêng do máy chủ cấp; 0đ không xuất; đọc cấu hình lỗi thì lần sau đọc lại;
// Quản lý "Xem như Sales" thấy như Sales.
test("biên lai: số do máy chủ cấp, dùng lại khi chép lại cùng nội dung, 0đ bị chặn, cấu hình đọc lại sau lỗi", async () => {
  const saved = globalThis.chrome.runtime.sendMessage;
  const calls = [];
  let configOk = false;
  let seq = 0;
  globalThis.chrome.runtime.sendMessage = (message, cb) => {
    calls.push(message.path);
    if (message.path === "/api/bien-lai/cau-hinh") {
      return cb(
        configOk
          ? {
              ok: true,
              cauHinh: { ...fmt.DEFAULT_RECEIPT_CONFIG, donVi: "CÔNG TY GIẢ", tieuDeChinhSach: "TIÊU ĐỀ TỪ MÁY CHỦ" },
              khung: [
                { id: "baoLuu", ten: "Bảo lưu", ap: "coBaoLuu" },
                { id: "chuyenNhuong", ten: "Chuyển nhượng", ap: "coBaoLuu" },
              ],
              nhap: { donVi: "NHÁP GIẢ", mst: "0000000000", chinhSach: { chuyenNhuong: { bat: true, chu: "Nháp chuyển nhượng giả" } } },
            }
          : { loi: "máy chủ tắt" },
      );
    }
    if (message.path === "/api/bien-lai/cap-so") {
      seq += 1;
      return cb({ ok: true, so: `BL-${message.body.ma || "KL"}-171226-0${seq}` });
    }
    cb({ ok: true });
  };
  try {
    appState.user = { id: "S1", ten: "Sales 1", vai: "sales" };
    const form = { ngay: "2026-12-17", tenKhach: "HV Giả", ma: "", hocPhi: "2800000", choPhepBaoLuu: true };

    // máy chủ chưa trả cài đặt: không xuất biên lai trống thông tin đơn vị, không xin số
    await assert.rejects(panel.issueReceipt("222_1", form), /Chưa đọc được mẫu biên lai/);
    assert.equal(calls.filter((p) => p.endsWith("/cap-so")).length, 0);

    // lần sau đọc lại cài đặt, không kẹt cả phiên
    configOk = true;
    const m1 = await panel.issueReceipt("222_1", form);
    assert.equal(m1.soBienLai, "BL-KL-171226-01");
    assert.equal(m1.config.tieuDeChinhSach, "TIÊU ĐỀ TỪ MÁY CHỦ");
    assert.equal(m1.config.donVi, "CÔNG TY GIẢ");
    assert.equal(m1.grandTotalText, "2.800.000đ");
    assert.equal(calls.filter((p) => p.endsWith("/cau-hinh")).length >= 2, true);

    // chép lại đúng biên lai đó: không xin số mới
    const again = await panel.issueReceipt("222_1", form);
    assert.equal(again.soBienLai, "BL-KL-171226-01");
    assert.equal(calls.filter((p) => p.endsWith("/cap-so")).length, 1);

    // đổi số tiền: biên lai khác, số khác
    const m2 = await panel.issueReceipt("222_1", { ...form, hocPhi: "4900000" });
    assert.equal(m2.soBienLai, "BL-KL-171226-02");

    // hội thoại khác, cùng nội dung: vẫn là số riêng
    const m3 = await panel.issueReceipt("222_2", { ...form, ma: "A99001" });
    assert.equal(m3.soBienLai, "BL-A99001-171226-03");

    // tổng 0đ: không xin số, báo thiếu học phí
    const before = calls.length;
    await assert.rejects(panel.issueReceipt("222_3", { ...form, hocPhi: "" }), /chưa có học phí/);
    assert.equal(calls.slice(before).filter((p) => p.endsWith("/cap-so")).length, 0);

    // máy chủ từ chối cấp số: báo lỗi, không tự đặt số
    globalThis.chrome.runtime.sendMessage = (message, cb) => cb(message.path.endsWith("/cap-so") ? { loi: "Biên lai chưa có học phí, điền học phí rồi xuất lại." } : { ok: true });
    await assert.rejects(panel.issueReceipt("222_4", { ...form, hocPhi: "1" }), /chưa có học phí/);

    // đã có đơn vị nhưng chưa tick chính sách: Sales thấy một dòng ngắn, biên lai không in chính sách
    panel.openReceiptDrawer("222_5", { tenKhach: "HV Giả", hocPhi: "1000000" });
    const s5 = panel.getReceiptState("222_5");
    s5.showPreview = false;
    const html5 = panel.renderReceiptLauncher("222_5", { mode: "embedded" });
    assert.match(html5, /Quản lý chưa cài chính sách cho biên lai\./);
    assert.doesNotMatch(html5, /thông tin đơn vị/);
    s5.open = false;

    // Quản lý mở Sửa chính sách: mỗi mục một khối bật/tắt; bản nháp chỉ điền chữ, không tự bật mục nào
    appState.user = { id: "QL", ten: "Quản lý", vai: "ql" };
    assert.equal(panel.canEditPolicy(), true);
    panel.openReceiptDrawer("222_6", {}, { tab: "cfg" });
    const s6 = panel.getReceiptState("222_6");
    s6.showPreview = false;
    const cfgHtml = panel.renderReceiptLauncher("222_6", { mode: "embedded" });
    assert.match(cfgHtml, /id="rcptCfg-donVi" value="CÔNG TY GIẢ"/, "ô đã có giá trị giữ giá trị đang dùng");
    assert.match(cfgHtml, /id="rcptCfg-mst" value="0000000000"/, "ô trống lấy chữ từ bản nháp");
    assert.match(cfgHtml, /id="rcptPol-chuyenNhuong-bat"[^>]*>/);
    assert.doesNotMatch(cfgHtml, /id="rcptPol-chuyenNhuong-bat"[^>]*checked/, "chuyển nhượng tắt tới khi Quản lý tự tick");
    assert.match(cfgHtml, /<textarea id="rcptPol-chuyenNhuong-chu"[^>]*>Nháp chuyển nhượng giả<\/textarea>/);
    assert.match(cfgHtml, /id="rcptPol-baoLuu-ap"/);
    s6.open = false;
  } finally {
    globalThis.chrome.runtime.sendMessage = saved;
    appState.user = { id: "S1", ten: "Sales 1", vai: "sales" };
  }
});

// 17/12 Uỷ ban V1: bảng gói chưa tải thì máy không đoán "không bảo lưu" (học viên gói có bảo lưu từng nhận chữ của gói Tự học).
// V5: chép ảnh hỏng thì báo tiếng Việt, chỉ lối Tải PNG.
test("biên lai: bảo lưu lấy từ bảng gói lúc xuất; chưa có bảng gói thì chặn, không đoán; chép ảnh hỏng báo tiếng Việt", async () => {
  const saved = globalThis.chrome.runtime.sendMessage;
  const capSo = [];
  globalThis.chrome.runtime.sendMessage = (message, cb) => {
    if (message.path === "/api/bien-lai/cap-so") {
      capSo.push(message.body);
      return cb({ ok: true, so: `BL-KL-171226-9${capSo.length}` });
    }
    cb({ ok: true });
  };
  const hadClipboard = Object.getOwnPropertyDescriptor(globalThis.navigator, "clipboard");
  const hadItem = globalThis.ClipboardItem;
  try {
    appState.user = { id: "S1", ten: "Sales 1", vai: "sales" };
    const form = { ngay: "2026-12-17", tenKhach: "HV Giả", hocPhi: "2800000", goi: "GIA1" };

    // chưa có bảng gói: không đoán, không xin số
    assert.equal(panel.reservationOf(form), null);
    await assert.rejects(panel.issueReceipt("444_1", form), /Chưa tải được bảng gói/);
    assert.equal(capSo.length, 0);
    panel.openReceiptDrawer("444_1", form);
    const s1 = panel.getReceiptState("444_1");
    s1.showPreview = false;
    assert.match(panel.renderReceiptLauncher("444_1", { mode: "embedded" }), /Chưa tải được bảng gói/);

    // người tự tick ở "Chỉnh chi tiết" là lựa chọn của người, không phải máy đoán
    assert.equal(panel.reservationOf({ ...form, choPhepBaoLuu: false }), false);

    // bảng gói về: lấy đúng cờ của gói
    assert.equal(setPackageRules({ goi: { GIA1: { ngay: 140, fp: 0, bl: true }, GIA2: { ngay: 60, fp: 0, bl: false } } }), true);
    assert.doesNotMatch(panel.renderReceiptLauncher("444_1", { mode: "embedded" }), /Chưa tải được bảng gói/);
    s1.open = false;
    assert.equal((await panel.issueReceipt("444_1", form)).allowRes, true);
    assert.equal((await panel.issueReceipt("444_2", { ...form, goi: "GIA2" })).allowRes, false);
    // gói không có trong bảng: cũng không đoán
    await assert.rejects(panel.issueReceipt("444_3", { ...form, goi: "KHONG_CO" }), /Chưa tải được bảng gói/);

    // chép ảnh: trình duyệt từ chối ghi bộ nhớ tạm -> câu tiếng Việt kèm lối Tải PNG
    globalThis.ClipboardItem = class {
      constructor(items) {
        this.items = items;
      }
    };
    Object.defineProperty(globalThis.navigator, "clipboard", {
      configurable: true,
      value: { write: async () => { throw new Error("Failed to execute 'write' on 'Clipboard': Write permission denied."); } },
    });
    const r = await panel.copyReceiptFromSeed("444_4", { ...form, hocPhi: "1500000" });
    assert.equal(r.ok, false);
    assert.match(r.err, /^Chưa chép được ảnh .*bấm Tải PNG/);
    assert.doesNotMatch(r.err, /Failed|permission/i);
    // lỗi của chính biên lai (chưa có học phí) vẫn báo đúng lỗi đó
    const r2 = await panel.copyReceiptFromSeed("444_5", { ...form, hocPhi: "" });
    assert.match(r2.err, /chưa có học phí/);
  } finally {
    globalThis.chrome.runtime.sendMessage = saved;
    if (hadClipboard) Object.defineProperty(globalThis.navigator, "clipboard", hadClipboard);
    else delete globalThis.navigator.clipboard;
    globalThis.ClipboardItem = hadItem;
    setPackageRules({ goi: { GIA1: { ngay: 140, fp: 0, bl: true } } });
  }
});

test("Quản lý Xem như Sales thấy như Sales; Xem như CSKH không thấy biên lai", () => {
  appState.user = { id: "QL", ten: "Quản lý", vai: "ql" };
  appState.viewAs = "sales";
  try {
    assert.equal(panel.canUseReceipt(), true);
    assert.equal(panel.canEditPolicy(), false, "Xem như Sales: không sửa được chính sách");
    assert.equal(panel.renderReceiptLauncher("333_1", { mode: "manager" }), "", "không có Biên lai lẻ / Chính sách");
    assert.doesNotMatch(panel.renderReceiptLauncher("333_1", { mode: "card" }), /rcptOpenCfgBtn/);
    panel.openReceiptDrawer("333_1", { tenKhach: "HV Giả", hocPhi: "1000000" }, { tab: "cfg" });
    const s = panel.getReceiptState("333_1");
    s.showPreview = false;
    assert.equal(s.tab, "gen");
    assert.doesNotMatch(panel.renderReceiptLauncher("333_1", { mode: "embedded" }), /data-rcpt-tab="cfg"/);
    s.open = false;
    appState.viewAs = "cskh";
    assert.equal(panel.canUseReceipt(), false);
    appState.viewAs = null;
    assert.match(panel.renderReceiptLauncher("333_1", { mode: "manager" }), /rcptOpenCfgBtn/, "Quản lý thật vẫn có lối Chính sách");
  } finally {
    appState.viewAs = null;
  }
});
