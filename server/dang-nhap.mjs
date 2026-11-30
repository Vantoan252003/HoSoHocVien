// 28/11: đăng nhập khung Trợ lý bằng mã 6 số, dùng chung mã với Đăng ký ca và Hồ sơ học viên (thầy: "làm luôn").
// Bản thử: người và mã đọc từ demo/nhan-su-chung.js, cùng nguồn với 2 web. Bản thật: mã đã băm, lưu ở máy chủ chung.
// Không ghi mã ra log. Phiên = mã nhân sự + chữ ký HMAC (khoá bí mật nằm ở data-private, không in ra). Đổi mã thì phiên cũ tự hết.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import vm from "node:vm";
import crypto from "node:crypto";

const F_NS = new URL("../../demo/nhan-su-chung.js", import.meta.url);
const F_KHOA = new URL("../data-private/tro-ly/khoa-phien.txt", import.meta.url);
const VAI = { gv: "GV", ql: "Quản lý", cskh: "CSKH", sales: "Sales" };

function napNS() {
  const kho = { getItem: () => null, setItem() {}, removeItem() {} };
  const ctx = vm.createContext({ sessionStorage: kho, localStorage: kho });
  vm.runInContext(readFileSync(F_NS, "utf8") + "\n;globalThis.__ns = { NHAN_SU, MA_DN, SAI_TOI_DA, KHOA_PHUT, vaiTroLy, NHOM_VAI };", ctx, { timeout: 2000 });
  return ctx.__ns;
}
const khoa = (() => {
  if (!existsSync(F_KHOA)) writeFileSync(F_KHOA, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
  return readFileSync(F_KHOA, "utf8").trim();
})();
const ky = (id, ma) => crypto.createHmac("sha256", khoa).update(id + ":" + ma).digest("hex").slice(0, 32);
const nguoi = (p, vai) => ({ ten: p.ten, id: p.id, vai, tenVai: VAI[vai] || vai });

// Sai quá SAI_TOI_DA lần liên tiếp thì khoá KHOA_PHUT phút (giống 2 web).
let sai = 0, khoaDen = 0;
export function dangNhap(ma) {
  const ns = napNS();
  if (Date.now() < khoaDen) return { loi: `Sai mã quá ${ns.SAI_TOI_DA} lần. Thử lại sau ${Math.ceil((khoaDen - Date.now()) / 60e3)} phút.` };
  ma = String(ma || "").replace(/\D/g, "");
  if (ma.length !== 6) return { loi: "Mã gồm 6 số." };
  const p = ns.NHAN_SU.find((x) => ns.MA_DN[x.ten] === ma);
  if (!p) {
    if (++sai >= ns.SAI_TOI_DA) { sai = 0; khoaDen = Date.now() + ns.KHOA_PHUT * 60e3; return { loi: `Sai mã ${ns.SAI_TOI_DA} lần. Khoá ${ns.KHOA_PHUT} phút.` }; }
    return { loi: `Mã chưa đúng. Còn ${ns.SAI_TOI_DA - sai} lần thử.` };
  }
  const vai = ns.vaiTroLy(p);
  if (!vai) return { loi: `Chào ${p.ten}. Bạn chưa được mở khung Trợ lý.` };
  sai = 0;
  return { ...nguoi(p, vai), phien: p.id + "." + ky(p.id, ma) };
}
export function phienCua(phien) {
  const [id, chu] = String(phien || "").split(".");
  if (!id || !chu) return null;
  const ns = napNS(), p = ns.NHAN_SU.find((x) => x.id === id), vai = p && ns.vaiTroLy(p);
  if (!p || !vai) return null;
  const dung = ky(id, ns.MA_DN[p.ten]);
  return chu.length === dung.length && crypto.timingSafeEqual(Buffer.from(chu), Buffer.from(dung)) ? nguoi(p, vai) : null;
}

// Bản thử: danh sách mã theo nhóm (GV, CSKH, Sales, Quản lý) để bấm điền nhanh ở màn đăng nhập, giống 2 web. Bản thật không có.
export function maThu() {
  const ns = napNS();
  return ns.NHOM_VAI.map(([v, ten]) => ({ ten, ds: ns.NHAN_SU.filter((p) => ns.vaiTroLy(p) === v).map((p) => ({ ten: p.ten, id: p.id, ma: ns.MA_DN[p.ten] })) })).filter((n) => n.ds.length);
}
