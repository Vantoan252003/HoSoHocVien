// 06/12/2026 (thầy chốt "dựng thợ quét", kế hoạch iCloud doi-may/KE-HOACH-THO-QUET.md): QUÉT ĐÊM CHẠY RIÊNG, trên máy M1 ở nhà,
// để máy làm việc M3 được tắt ban đêm. Dùng ĐÚNG đường làm thẻ của máy chủ (lam-the.mjs) và đúng luật quét đêm (quet-dem.mjs).
//   - KHÔNG mở cổng 8787/8765, không nghe tiện ích, CHỈ ĐỌC Pancake, không gửi tin, không đổi tag.
//   - Chạy trong khung QUET_DEM_TU–QUET_DEM_DEN (mặc định của bi-mat.local.env, vd 01:00–07:00), hết khung (hoặc xong việc / hết tiền)
//     thì chờ việc đang dở xong, ghi data-private/tho-quet/bao-cao-<ngày>.json rồi thoát.
//   - Chỉ chạy trên M1 (khoá ~/.local/bin/chi-may-chu.sh). Máy khác phải thêm --cho-phep-may-nay VÀ bi-mat.local.env máy đó phải
//     đang TẮT quét đêm (QUET_DEM≠1) ⇒ không bao giờ hai bên cùng quét đêm.
//
// Dùng:  node server/tho-quet.mjs [--thu] [--toi-da <usd>] [--tu HH:MM] [--den HH:MM] [--song-song <n>] [--cho-phep-may-nay]
//   --thu        chạy thử (P1): báo cáo ghi thu=true ⇒ gói kết quả để riêng ở ket-qua-thu/, M3 không nhận
//   --toi-da     trần $ đêm nay (P1 thầy duyệt $3); không ghi thì theo biến môi trường / bi-mat QUET_DEM_TOI_DA_USD
//   --khong-goi  xong đêm KHÔNG tự gói kết quả lên iCloud (mặc định: tự gói, lệnh goi-ket-qua 07:00 chỉ là lưới đỡ)
import fs from "node:fs";
import os from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";
import { batQuetDem, trongKhung } from "./quet-dem.mjs";
import { CACHE, theBoiCanhMotLan, lamTheSan } from "./lam-the.mjs";
import { dungMay, ghiJSON, docJSON, ngayVN, goiKetQua } from "../scripts/tho-quet/chung.mjs";
import { tinhKetThuc, choToiDaPhut, laDemNay, suaLuotDo } from "../scripts/tho-quet/luat.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TT = join(ROOT, "data-private", "tho-quet"); fs.mkdirSync(TT, { recursive: true });
const FILE_QD = join(ROOT, "data-private", "quet-dem.json");
const log = (s) => console.log(`[${new Date().toLocaleTimeString("vi-VN")}] thợ quét: ${s}`);
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const co = (k) => process.argv.includes(k);
const gioPhut = (s) => { const m = String(s || "").match(/^(\d{1,2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : null; };
const phutVN = () => { const d = new Date(Date.now() + 7 * 3600e3); return d.getUTCHours() * 60 + d.getUTCMinutes(); };

// ---- 1. khoá máy ----
const laM1 = dungMay("chu");
if (!laM1) {
  if (!co("--cho-phep-may-nay")) { log("máy này không phải M1 (chi-may-chu.sh) ⇒ không chạy. Thử trên máy khác: thêm --cho-phep-may-nay"); process.exit(2); }
  if (env.QUET_DEM === "1") { log("máy này đang BẬT quét đêm trong máy chủ (QUET_DEM=1) ⇒ không chạy, tránh hai bên cùng quét"); process.exit(2); }
}
// ---- 2. một thợ quét mỗi lúc ----
const KHOA = join(TT, "dang-chay.pid");
try { const pid = Number(fs.readFileSync(KHOA, "utf8")); if (pid && pid !== process.pid) { process.kill(pid, 0); log(`đã có thợ quét đang chạy (pid ${pid}) ⇒ thôi`); process.exit(0); } } catch { /* không có / đã chết */ }
fs.writeFileSync(KHOA, String(process.pid));
const boKhoa = () => { try { if (fs.readFileSync(KHOA, "utf8") === String(process.pid)) fs.rmSync(KHOA); } catch {} };
process.on("exit", boKhoa);
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { log(`bị dừng (${s})`); vietBaoCao(`bị dừng (${s})`); process.exit(1); });

// ---- 3. cấu hình đêm nay (ghi đè trong bộ nhớ, KHÔNG sửa bi-mat.local.env) ----
// Thứ tự ưu tiên: tham số dòng lệnh > biến môi trường (vd EnvironmentVariables của launchd) > bi-mat.local.env.
env.QUET_DEM = "1";
for (const k of ["QUET_DEM_TU", "QUET_DEM_DEN", "QUET_DEM_TOI_DA_USD", "QUET_DEM_SONG_SONG", "QUET_DEM_SO_NGAY"]) if (process.env[k]) env[k] = process.env[k];
if (arg("--toi-da")) env.QUET_DEM_TOI_DA_USD = String(Number(arg("--toi-da")));
if (arg("--tu")) env.QUET_DEM_TU = arg("--tu");
if (arg("--den")) env.QUET_DEM_DEN = arg("--den");
if (arg("--song-song")) env.QUET_DEM_SONG_SONG = String(Number(arg("--song-song")));
const tu = gioPhut(env.QUET_DEM_TU || "02:30"), den = gioPhut(env.QUET_DEM_DEN || "07:00");
if (tu == null || den == null) { log("giờ quét sai dạng HH:MM"); process.exit(2); }
const thu = co("--thu");
// Lúc mở thợ quét LẦN ĐẦU đêm nay (mở lại giữa đêm vẫn giữ mốc cũ) ⇒ gói kết quả lấy mọi thẻ sửa từ mốc này.
const fKD = join(TT, "khoi-dong.json"), kd = docJSON(fKD, {});
const khoiDong = kd.ngay === ngayVN() && kd.luc ? kd.luc : new Date().toISOString();
const banMa = docJSON(join(ROOT, "BAN-MA.json"));
const moGoi = docJSON(join(TT, "mo-goi-cuoi.json"));

// Mở quá sớm (hơn choToiDaPhut trước giờ bắt đầu) hoặc ngoài khung ⇒ không làm gì, không ghi báo cáo (tránh báo cáo giả khi ai đó chạy tay ban ngày).
const truoc = (tu - phutVN() + 1440) % 1440;
if (!trongKhung(phutVN(), tu, den) && truoc > choToiDaPhut) {
  log(`ngoài khung ${env.QUET_DEM_TU}–${env.QUET_DEM_DEN} (còn ${truoc} phút mới tới giờ) ⇒ không quét`); process.exit(0);
}

function vietBaoCao(lyDoKetThuc) {
  const qd = docJSON(FILE_QD, {}), coQuet = laDemNay(qd, ngayVN(), Date.now());
  const bc = { ngay: ngayVN(), thu, may: os.hostname(), laM1, khoiDong, ketThuc: new Date().toISOString(), lyDoKetThuc,
    banMa: banMa ? { tem: banMa.tem, goiLuc: banMa.goiLuc } : null, moGoi: moGoi ? { luc: moGoi.luc, loi: moGoi.loi ?? [] } : null,
    cauHinh: { tu: env.QUET_DEM_TU, den: env.QUET_DEM_DEN, toiDaUsd: Number(env.QUET_DEM_TOI_DA_USD || 6), songSong: Number(env.QUET_DEM_SONG_SONG || 2) },
    coQuet, A: coQuet ? qd.A : 0, K: coQuet ? qd.K : 0, B: coQuet ? qd.B : 0, C: coQuet ? qd.C : 0, loi: coQuet ? qd.loi : 0, bo: coQuet ? qd.bo : 0,
    chi: coQuet ? qd.chi : 0, giay: coQuet ? qd.giay : 0, lan: coQuet ? qd.lan : 0, dung: coQuet ? qd.dung : null };
  ghiJSON(join(TT, `bao-cao-${bc.ngay}.json`), bc);
  log(`báo cáo ${bc.ngay}: ${coQuet ? `viết lại ${bc.A} · CSKH ${bc.K} · mới ${bc.B} · đời cũ ${bc.C} · lỗi ${bc.loi} · $${bc.chi} · ${bc.dung}` : "KHÔNG quét được"} (${lyDoKetThuc})`);
  return bc;
}

// ---- 4. chạy quét đêm bằng đúng mã của máy chủ ----
ghiJSON(fKD, { ngay: ngayVN(), luc: khoiDong });
const sua = suaLuotDo(docJSON(FILE_QD), ngayVN());
if (sua) { ghiJSON(FILE_QD, sua); log("lượt trước dừng giữa chừng ⇒ cho quét lại"); }
log(`khởi động${thu ? " (CHẠY THỬ)" : ""} · máy ${os.hostname()}${laM1 ? " (M1)" : " (KHÔNG phải M1, cho phép tay)"} · mã ${banMa?.tem ?? "chưa rõ (chưa mở gói nào)"}`);
const qd = batQuetDem({ lamTuDau: (id) => theBoiCanhMotLan(id, true), lamTheMoi: lamTheSan, cache: CACHE, trangThaiFile: FILE_QD, log });
let daVaoKhung = trongKhung(phutVN(), tu, den), hetKhungLuc = null; // mở giữa khung thì tính là đã vào khung ngay
const kiem = setInterval(() => {
  const trong = trongKhung(phutVN(), tu, den); daVaoKhung ||= trong;
  const kt = tinhKetThuc({ trong, daVaoKhung, dangChay: qd.dangChay(), tt: docJSON(FILE_QD, {}), homNay: ngayVN(), bayGio: Date.now(), hetKhungLuc });
  hetKhungLuc = kt.hetKhungLuc;
  if (kt.xong) {
    clearInterval(kiem); vietBaoCao(kt.lyDo);
    if (!co("--khong-goi")) { try { goiKetQua({ goc: ROOT, log }); } catch (e) { log(`gói kết quả chưa được (${String(e.message || e).slice(0, 160)}), lệnh goi-ket-qua sẽ thử lại`); } }
    process.exit(0);
  }
}, 30e3);
