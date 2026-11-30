// 21/11/2026 (founder chọn "Chuẩn bị sẵn thẻ"): máy chủ tự canh Pancake, thấy học viên vừa gửi clip mà thầy chưa trả lời
// ⇒ làm thẻ bối cảnh NGAY, để lúc GV mở hội thoại thẻ đã có sẵn (chỉ còn bước "liếc" ~0,4 giây).
// CHỈ ĐỌC Pancake (danh sách hội thoại + 30 tin mới nhất). Không mở giao diện, không đổi trạng thái đã đọc.
// Bật bằng CHUAN_BI_SAN=1 trong bi-mat.local.env (mặc định TẮT, để máy thứ hai không canh trùng).
import { env, daChiHomNay } from "../lib/ai.mjs";
import { hoiThoaiVuaCapNhat, liecTinMoi, thuocPageLon } from "./pancake.mjs";

const so = (k, d) => (Number.isFinite(Number(env[k])) && env[k] !== "" ? Number(env[k]) : d);

/** Từ 30 tin mới nhất (mới → cũ): có cần chuẩn bị thẻ không? Cần khi tin cuối là của học viên và
 *  lượt nhắn cuối của học viên (từ tin thầy gần nhất trở về sau) có clip, gửi trong `trongGio` giờ qua. */
export function canChuanBi(tinMoi, bayGio = Date.now(), trongGio = 6) {
  if (!tinMoi?.length || tinMoi[0].vai !== "hv") return false;
  const luotHV = [];
  for (const m of tinMoi) { if (m.vai !== "hv") break; luotHV.push(m); }
  const clip = luotHV.find((m) => m.clip);
  if (!clip) return false;
  // m.t dạng "dd/mm/yyyy hh:mm" giờ VN
  const [d, h] = String(clip.t).split(" "); const [dd, mm, yy] = (d || "").split("/").map(Number); const [hh, mi] = (h || "").split(":").map(Number);
  const utc = Date.UTC(yy, mm - 1, dd, hh - 7, mi);
  return Number.isFinite(utc) && bayGio - utc <= trongGio * 3600e3;
}

/**
 * @param lamThe (convId) => Promise  — làm thẻ (dùng đúng đường của khung Trợ lý, có bộ nhớ và chống làm trùng)
 * @param daCoThe (convId, newestId) => boolean — thẻ đã lưu ứng với đúng tin mới nhất chưa
 */
export function batChuanBiSan({ lamThe, daCoThe, log }) {
  if (env.CHUAN_BI_SAN !== "1") { log("chuẩn bị sẵn thẻ: TẮT (bật bằng CHUAN_BI_SAN=1)"); return; }
  const chuKy = so("CHUAN_BI_SAN_CHU_KY_GIAY", 120) * 1000;
  const songSong = Math.max(1, so("CHUAN_BI_SAN_SONG_SONG", 2));
  const chuaLai = so("CHUAN_BI_SAN_CHUA_LAI_USD", 5); // để dành cho GV dùng trực tiếp
  const gioiHan = so("AI_GIOI_HAN_NGAY_USD", 2);
  let moc = Math.floor(Date.now() / 1000) - 20 * 60; // lần đầu: nhìn lại 20 phút
  let dangChay = false, baoHetTien = "";
  const hang = []; const trongHang = new Set(); let dangLamSo = 0;
  const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const conTien = () => daChiHomNay() < gioiHan - chuaLai;

  async function chayHang() {
    while (dangLamSo < songSong && hang.length) {
      if (!conTien()) {
        if (baoHetTien !== homNay()) { baoHetTien = homNay(); log(`chuẩn bị sẵn thẻ: tạm dừng hôm nay, đã chi $${daChiHomNay().toFixed(2)} (chừa $${chuaLai} cho GV dùng trực tiếp)`); }
        hang.length = 0; trongHang.clear(); return;
      }
      const id = hang.shift(); dangLamSo++;
      const t0 = Date.now();
      lamThe(id)
        .then(() => log(`chuẩn bị sẵn thẻ ${String(id).replace(/\d(?=\d{4})/g, "•")}: xong ${((Date.now() - t0) / 1000).toFixed(0)}s`))
        .catch((e) => log(`chuẩn bị sẵn thẻ ${String(id).replace(/\d(?=\d{4})/g, "•")}: chưa được (${String(e.message || e).slice(0, 100)})`))
        .finally(() => { dangLamSo--; trongHang.delete(id); chayHang(); });
    }
  }

  async function quet() {
    if (dangChay || !conTien()) return;
    dangChay = true;
    const batDau = Math.floor(Date.now() / 1000);
    try {
      const ids = (await hoiThoaiVuaCapNhat(moc - 60)).filter(thuocPageLon);
      let them = 0;
      for (const id of ids) {
        if (trongHang.has(id)) continue;
        const l = await liecTinMoi(id);
        if (!canChuanBi(l.tinMoi) || daCoThe(id, l.newestId)) continue;
        hang.push(id); trongHang.add(id); them++;
      }
      moc = batDau;
      if (them) log(`chuẩn bị sẵn thẻ: ${ids.length} hội thoại có cập nhật, ${them} ca mới gửi clip ⇒ làm thẻ trước`);
      chayHang();
    } catch (e) {
      log(`chuẩn bị sẵn thẻ: lượt canh lỗi (${String(e.message || e).slice(0, 100)}), thử lại lượt sau`);
    } finally { dangChay = false; }
  }

  log(`chuẩn bị sẵn thẻ: BẬT · canh mỗi ${chuKy / 1000}s · làm ${songSong} thẻ cùng lúc · dừng khi chi tới $${gioiHan - chuaLai}`);
  setTimeout(quet, 5000);
  setInterval(quet, chuKy);
}
