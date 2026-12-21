// 17/12 thầy: module GEN BIÊN LAI THU TIỀN. Quản lý (sau này Giám đốc) quy định chính sách và thông tin đơn vị;
// biên lai đọc theo đó. Thầy 17/12 khuya: "những chính sách này … module cho phép bên phía quản lý đc quy định và nó
// sẽ link với hoá đơn", "Mục chính sách chuyển nhượng nên cho phần quản lý điều khiển thay vì giữ cứng luật trong code".
// Mã chỉ giữ KHUNG (các mục, mục áp cho gói nào). Chữ và thông tin đơn vị nằm ở data-private/bien-lai/ (ngoài git):
//   cau-hinh.json      bản đang dùng (Quản lý lưu từ tab "Sửa chính sách")
//   cau-hinh-mau.json  bản nháp để Quản lý sửa (chữ tạm 17/12, thầy chưa duyệt): chỉ điền sẵn ô, KHÔNG in cho khách
// Mục chưa bật hoặc chưa có chữ thì không in. Chưa mục nào bật thì biên lai không có khối chính sách.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const DIR = fileURLToPath(new URL("../data-private/bien-lai/", import.meta.url));
const F_CAU_HINH = fileURLToPath(new URL("../data-private/bien-lai/cau-hinh.json", import.meta.url));
const F_MAU = fileURLToPath(new URL("../data-private/bien-lai/cau-hinh-mau.json", import.meta.url));
const F_LICH_SU = fileURLToPath(new URL("../data-private/bien-lai/lich-su.jsonl", import.meta.url));

// Quyền sửa chính sách và thông tin đơn vị: đổi sang vai Giám đốc thì chỉ sửa dòng này.
export const VAI_SUA_CHINH_SACH = "ql";
export const coQuyenSua = (ai) => ai?.vai === VAI_SUA_CHINH_SACH;

// Khung các mục chính sách. `ap` mặc định: coBaoLuu = gói được bảo lưu, khongBaoLuu = gói không bảo lưu, tatCa = mọi gói.
// hoanTien in khung đỏ riêng. Chuyển nhượng, như mọi mục, TẮT tới khi Quản lý tự bật.
export const KHOI_CHINH_SACH = [
  { id: "baoLuu", ten: "Bảo lưu", ap: "coBaoLuu" },
  { id: "thoiHan", ten: "Thời hạn và kích hoạt", ap: "coBaoLuu" },
  { id: "chuyenNhuong", ten: "Chuyển nhượng", ap: "coBaoLuu" },
  { id: "tuHoc", ten: "Gói không bảo lưu (Tự học)", ap: "khongBaoLuu" },
  { id: "tuHocThoiHan", ten: "Thời hạn gói không bảo lưu", ap: "khongBaoLuu" },
  { id: "hoanTien", ten: "Không hoàn tiền (khung đỏ)", ap: "tatCa" },
];
const AP = ["coBaoLuu", "khongBaoLuu", "tatCa"];

// Ô thông tin đơn vị và chữ in cố định: [tên, độ dài tối đa]. Trống thì biên lai bỏ dòng đó.
const O_DON_VI = [
  ["donVi", 160],
  ["diaChi", 240],
  ["dienThoai", 60],
  ["email", 160],
  ["mst", 40],
  ["nganHangMacDinh", 120],
  ["nguoiThuMacDinh", 120],
  ["tenKhoaMacDinh", 80],
  ["tieuDeChinhSach", 140],
  ["dauXacNhan", 80],
  ["chanTrang", 240],
];

const chuoi = (v, max = 300) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function docJson(f) {
  try {
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    return null;
  }
}

function chuanHoa(raw) {
  const cs = raw?.chinhSach && typeof raw.chinhSach === "object" ? raw.chinhSach : {};
  const out = {};
  for (const [k, max] of O_DON_VI) out[k] = chuoi(raw?.[k], max);
  out.chinhSach = {};
  for (const khoi of KHOI_CHINH_SACH) {
    const m = cs[khoi.id] || {};
    out.chinhSach[khoi.id] = { bat: m.bat === true, ap: AP.includes(m.ap) ? m.ap : khoi.ap, chu: chuoi(m.chu, 600) };
  }
  return out;
}

// Bản đang dùng. Chưa có tệp thì mọi ô trống, mọi mục tắt: biên lai không in chính sách, không in chữ tạm.
export function docCauHinh() {
  const raw = docJson(F_CAU_HINH);
  const c = chuanHoa(raw);
  if (raw?.capNhatBoi) c.capNhatBoi = chuoi(raw.capNhatBoi, 80);
  if (raw?.capNhatLuc) c.capNhatLuc = Number(raw.capNhatLuc) || 0;
  c.daCo = Boolean(raw);
  return c;
}

export const docNhap = () => (fs.existsSync(F_MAU) ? chuanHoa(docJson(F_MAU)) : null);

export function luuCauHinh(b, ai) {
  const moi = { ...chuanHoa(b), capNhatBoi: ai.ten, capNhatLuc: Date.now() };
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(F_CAU_HINH + ".tam", JSON.stringify(moi, null, 2));
  fs.renameSync(F_CAU_HINH + ".tam", F_CAU_HINH);
  return { ok: true, cauHinh: docCauHinh() };
}

export function ghiNhatKy(b, ai) {
  fs.mkdirSync(DIR, { recursive: true });
  const dong = {
    luc: Date.now(),
    ai: ai.ten,
    id: ai.id,
    so: chuoi(b?.so, 60),
    ma: chuoi(b?.ma, 30),
    goi: chuoi(b?.goi, 40),
    tong: Number(b?.tong) || 0,
    hinhThuc: chuoi(b?.hinhThuc, 40),
  };
  fs.appendFileSync(F_LICH_SU, JSON.stringify(dong) + "\n");
  return { ok: true };
}

// 17/12 BÍ THƯ: mỗi biên lai một số riêng. Máy chủ cấp số theo ngày, tăng dần, đọc từ lich-su.jsonl:
// BL-<mã khoá hoặc KL>-<ddmmyy>-<01, 02…>. Số thứ tự đếm chung cả ngày, không theo mã. Tổng 0đ thì không cấp.
const ngayVN = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const dauNgay = (iso) => `${iso.slice(8, 10)}${iso.slice(5, 7)}${iso.slice(2, 4)}`;

function soDaCapTrongNgay(dau) {
  let lon = 0;
  let raw = "";
  try {
    raw = fs.readFileSync(F_LICH_SU, "utf8");
  } catch {
    return 0;
  }
  const mau = new RegExp(`^BL-[A-Z0-9]+-${dau}-(\\d+)$`);
  for (const dong of raw.split("\n")) {
    if (!dong.trim()) continue;
    try {
      const m = mau.exec(JSON.parse(dong).so || "");
      if (m) lon = Math.max(lon, Number(m[1]));
    } catch {
      // dòng hỏng: bỏ qua, không làm hỏng việc cấp số
    }
  }
  return lon;
}

export function capSo(b, ai) {
  const tong = Number(b?.tong) || 0;
  if (!(tong > 0)) return [400, { loi: "Biên lai chưa có học phí, điền học phí rồi xuất lại." }];
  const ngay = /^\d{4}-\d{2}-\d{2}$/.test(String(b?.ngay || "")) ? b.ngay : ngayVN();
  const ma = String(b?.ma || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 20) || "KL";
  const dau = dauNgay(ngay);
  const thu = soDaCapTrongNgay(dau) + 1;
  const so = `BL-${ma}-${dau}-${String(thu).padStart(2, "0")}`;
  ghiNhatKy({ ...b, so, tong }, ai);
  return [200, { ok: true, so }];
}

export function xuLyBienLai(viec, b, ai, { log } = {}) {
  // Sales và Quản lý đều đọc mẫu & xuất biên lai được; chỉ Quản lý (sau này là Giám đốc) được sửa mẫu chính sách.
  if (!ai || !["sales", "ql"].includes(ai.vai)) {
    return [403, { loi: "Chỉ Sales hoặc Quản lý dùng được mục Biên lai thu tiền" }];
  }
  if (viec === "cau-hinh") {
    const r = { ok: true, cauHinh: docCauHinh(), khung: KHOI_CHINH_SACH };
    if (coQuyenSua(ai)) r.nhap = docNhap(); // bản nháp chỉ để điền sẵn ô cho người có quyền sửa
    return [200, r];
  }
  if (viec === "luu-cau-hinh") {
    if (!coQuyenSua(ai)) return [403, { loi: "Chỉ Quản lý mới sửa được mẫu chính sách biên lai" }];
    const r = luuCauHinh(b, ai);
    log?.(`biên lai: ${ai.ten} cập nhật mẫu chính sách / thông tin đơn vị`);
    return [200, r];
  }
  if (viec === "cap-so") {
    const [ma, r] = capSo(b, ai);
    if (r.so) log?.(`biên lai: ${ai.ten} xuất ${r.so}`);
    return [ma, r];
  }
  if (viec === "ghi-nhat-ky") {
    const r = ghiNhatKy(b, ai);
    log?.(`biên lai: ${ai.ten} xuất ${chuoi(b?.so || b?.ma, 40)}`);
    return [200, r];
  }
  return [404, { loi: "Không có đường này" }];
}
