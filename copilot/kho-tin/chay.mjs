// KHO TIN CHUNG — LỆNH CHẠY THƯỜNG TRỰC (launchd gọi lệnh này, mỗi máy một nhãn).
//   Vai "nguon" (M1, mặc định trên M1): mỗi 10 phút  cập nhật tin mới → đọc dần lịch sử cũ tới hết lượt → gói gửi M3 → nhịp tim.
//   Vai "nhan"  (M3, mặc định trên M3): mỗi 5 phút   nhận gói M1 → nếu M1 im quá 30 phút thì TỰ cập nhật tin mới (dự phòng,
//                                                    không đọc lịch sử cũ) → mỗi sáng dựng lại phạm vi từ hồ sơ học viên.
//   Đè vai bằng KHO_TIN_VAI=nguon|nhan (vd. thử trên M3 trước khi M1 nhận việc).
// Chỉ một tiến trình chạy mỗi máy (khoá chay.khoa). CHỈ ĐỌC Pancake.
import fs from "node:fs";
import path from "node:path";
import { khoDir, mayNay, sleep, gioVN, docJSON, ghiJSON } from "./cau-hinh.mjs";
import { capNhat, docDan } from "./bo-doc.mjs";
import { goi, nhan, ghiNhip, docNhip } from "./chuyen.mjs";
import { thongKe, soLuotGioNay } from "./pancake-doc.mjs";

const vai = () => process.env.KHO_TIN_VAI || (mayNay() === "M1" ? "nguon" : "nhan");
const PHUT = Number(process.env.KHO_TIN_PHUT || (vai() === "nguon" ? 10 : 5));
const M1_IM_PHUT = 30;
const log = (s) => console.log(`${new Date().toLocaleString("vi-VN", { hour12: false })} [${mayNay()}·${vai()}] ${s}`);

function giuKhoa() {
  const f = path.join(khoDir(), "chay.khoa"); fs.mkdirSync(khoDir(), { recursive: true });
  try { const pid = Number(fs.readFileSync(f, "utf8")); if (pid && pid !== process.pid) { process.kill(pid, 0); return false; } } catch { /* không có khoá / tiến trình cũ đã chết */ }
  fs.writeFileSync(f, String(process.pid)); process.on("exit", () => { try { if (Number(fs.readFileSync(f, "utf8")) === process.pid) fs.unlinkSync(f); } catch { /* */ } });
  return true;
}

async function luotNguon(batDau) {
  const cn = await capNhat({ log }); log(`cập nhật: danh sách ${cn.ds}, đọc ${cn.doc}, tin mới ${cn.tinMoi}${cn.loi ? `, lỗi ${cn.loi}` : ""}`);
  const dd = await docDan({ hetLuc: batDau + (PHUT - 1) * 60e3, log });
  if (dd.doc) log(`đọc dần: ${dd.doc} hội thoại (xong ${dd.xong}), ${dd.tin} tin · dừng vì ${dd.dung}`);
  let g = null; try { g = await goi({ log }); } catch (e) { log(`chưa gói được: ${e.message}`); }
  try { ghiNhip({ capNhat: cn, docDan: { doc: dd.doc, xong: dd.xong, tin: dd.tin }, goi: g?.ten ?? null, goiGio: soLuotGioNay() }); } catch { /* iCloud chưa sẵn */ }
}

async function luotNhan() {
  try { const r = await nhan({ log }); if (r.goi || r.cho) log(`nhận gói M1: ${r.goi} gói, ${r.tin} tin${r.cho ? `, chờ iCloud ${r.cho}` : ""}`); } catch (e) { log(`nhận gói lỗi: ${e.message}`); }
  const nhip = docNhip("M1");
  if (!nhip || Date.now() - nhip.luc > M1_IM_PHUT * 60e3) {
    const cn = await capNhat({ log }); log(`dự phòng (M1 im${nhip ? ` từ ${new Date(nhip.luc).toLocaleTimeString("vi-VN")}` : ""}): đọc ${cn.doc}, tin mới ${cn.tinMoi}`);
  }
  // mỗi ngày một lần (sau 06:30) dựng lại phạm vi từ hồ sơ học viên, chép sang M1
  const tt = docJSON(path.join(khoDir(), "pham-vi.json"), {});
  if (gioVN() >= 6 && Date.now() - (tt.luc || 0) > 20 * 3600e3) {
    try { const { dungPhamVi } = await import("./pham-vi.mjs");
      const dHoSo = process.env.KHO_TIN_HO_SO || path.join(khoDir(), "..", "ho-so-hoc-vien");
      if (fs.existsSync(path.join(dHoSo, "the-hoc-vien.json"))) { const pv = await dungPhamVi({ dHoSo, log }); log(`phạm vi mới: page lớn ${Object.keys(pv.lon).length} hội thoại`); }
    } catch (e) { log(`dựng phạm vi lỗi: ${e.message}`); }
  }
}

const lap = process.argv.includes("--lap");
if (!giuKhoa()) { log("đã có một tiến trình kho tin đang chạy ⇒ thoát"); process.exit(0); }
log(`bắt đầu, ${lap ? `lặp ${PHUT} phút/lượt` : "một lượt"}, kho ở ${khoDir()}`);
do {
  const batDau = Date.now();
  try { if (vai() === "nguon") await luotNguon(batDau); else await luotNhan(); }
  catch (e) { log(`lỗi lượt: ${e.message}`); }
  const tt = docJSON(path.join(khoDir(), `chay-${mayNay()}.json`), {}); ghiJSON(path.join(khoDir(), `chay-${mayNay()}.json`), { ...tt, luc: Date.now(), goi: thongKe.goi });
  if (lap) await sleep(Math.max(30e3, batDau + PHUT * 60e3 - Date.now()));
} while (lap);
