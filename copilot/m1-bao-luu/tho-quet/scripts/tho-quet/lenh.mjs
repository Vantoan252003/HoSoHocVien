// 06/12/2026: các lệnh chép mã / dữ liệu thẻ giữa M3 và thợ quét M1 qua iCloud doi-may/tho-quet/ (xem chung.mjs).
//
//   M3:  node scripts/tho-quet/lenh.mjs goi-ma [--ep]          gói mã nếu mã đổi (--ep: gói dù không đổi)
//        node scripts/tho-quet/lenh.mjs goi-du-lieu [--du]     gói dữ liệu thẻ đổi từ lần trước (--du: gói hết, lần đầu tự gói hết)
//        node scripts/tho-quet/lenh.mjs nhan-ket-qua [--thu] [--chi-xem]
//             nhận thẻ thợ quét làm đêm qua; thẻ M3 mới hơn/bằng thì giữ M3. --thu: đọc kết quả chạy thử. --chi-xem: chỉ đếm, không ghi.
//   M1:  node scripts/tho-quet/lenh.mjs mo-goi                 mở gói mã mới nhất + gói dữ liệu chưa mở (chạy trong thư mục thợ quét)
//        node scripts/tho-quet/lenh.mjs goi-ket-qua            gói thẻ đêm nay + báo cáo sáng lên iCloud
//
// Khoá máy: lệnh M3 chỉ chạy ở máy làm việc (chi-may-lam-viec.sh), lệnh M1 chỉ ở M1 (chi-may-chu.sh).
// Thêm --cho-phep-may-nay để chạy tay ở máy khác (thử). --goc <thư mục copilot>, --noi <thư mục iCloud> để đổi chỗ (mặc định: thư mục
// copilot chứa lệnh này, và iCloud doi-may/tho-quet hoặc biến THO_QUET_NOI).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { goiMa, goiDuLieu, moGoi, goiKetQua, nhanKetQua, dungMay, GOC_MAC_DINH, NOI_MAC_DINH } from "./chung.mjs";

const [lenh] = process.argv.slice(2);
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const co = (k) => process.argv.includes(k);
const chung = { goc: arg("--goc") || GOC_MAC_DINH, noi: arg("--noi") || NOI_MAC_DINH };
const MAY = { "goi-ma": "lam-viec", "goi-du-lieu": "lam-viec", "nhan-ket-qua": "lam-viec", "mo-goi": "chu", "goi-ket-qua": "chu" };

if (!MAY[lenh]) { console.log(`Lệnh: ${Object.keys(MAY).join(" | ")}  (xem đầu file scripts/tho-quet/lenh.mjs)`); process.exit(2); }
if (!co("--cho-phep-may-nay") && !dungMay(MAY[lenh])) {
  console.log(`"${lenh}" chỉ chạy trên ${MAY[lenh] === "chu" ? "M1 (chi-may-chu.sh)" : "máy làm việc M3 (chi-may-lam-viec.sh)"} ⇒ không chạy. Chạy tay để thử: thêm --cho-phep-may-nay`);
  process.exit(2);
}
// goi-ket-qua chạy theo lịch (07:00) có thể trước lúc thợ quét viết xong báo cáo ⇒ chờ thợ quét thoát (tối đa 60 phút).
if (lenh === "goi-ket-qua") {
  const khoa = path.join(chung.goc, "data-private", "tho-quet", "dang-chay.pid"), het = Date.now() + 60 * 60e3;
  const conChay = () => { try { const pid = Number(fs.readFileSync(khoa, "utf8")); return pid > 0 && (process.kill(pid, 0), true); } catch { return false; } };
  if (conChay()) console.log("goi-ket-qua: thợ quét còn chạy, chờ xong…");
  while (conChay() && Date.now() < het) execFileSync("sleep", ["30"]);
}
try {
  const r = lenh === "goi-ma" ? goiMa({ ...chung, ep: co("--ep") })
    : lenh === "goi-du-lieu" ? goiDuLieu({ ...chung, du: co("--du") })
    : lenh === "mo-goi" ? moGoi(chung)
    : lenh === "goi-ket-qua" ? goiKetQua(chung)
    : nhanKetQua({ ...chung, thu: co("--thu"), chiXem: co("--chi-xem") });
  // mở gói có lỗi (iCloud chưa đồng bộ…) ⇒ thoát 1 để log thấy, nhưng chay-dem.sh vẫn cho thợ quét chạy với bản đang có
  process.exit(lenh === "mo-goi" && r?.loi?.length ? 1 : 0);
} catch (e) { console.log(`${lenh}: lỗi ${String(e.message || e).slice(0, 300)}`); process.exit(1); }
