// 23/11/2026 (founder duyệt "bộ nhớ": quét một lần, sau đó chỉ cập nhật). Mỗi đêm, trong khung giờ vắng:
//   A. Viết lại TỪ ĐẦU các thẻ đã "cập nhật dần" (để sai lệch không cộng dồn quá 1 ngày).
//   B. Làm thẻ cho học viên CHƯA có thẻ: hội thoại có cập nhật trong QUET_DEM_SO_NGAY ngày, 30 tin gần nhất có học viên gửi clip.
//      Lần đầu làm thẻ cũng đọc trọn lịch sử cũ một lần và lưu lại (lich-su-cu).
//   C. Thẻ đời cũ chưa lưu mã tin ⇒ làm lại từ đầu một lần để từ đó cập nhật dần được.
//   K. (02/12, thầy chọn "Ưu tiên CSKH") Học viên CSKH TỚI HẠN NHẮC TRẢ BÀI mà chưa có thẻ ⇒ làm trước, xếp NGAY SAU A và TRÊN B.
//      Lý do: khối CẦN LƯU Ý mở cho CSKH/Sales từ 29/11 nhưng B chỉ làm cho người vừa gửi clip ⇒ ca CSKH mở lên phải chờ 1–2 phút.
//      Thứ tự: ca cần xem → tới hạn hôm nay → tồn → dồn từ đợt nghỉ. Vẫn trong mức $/đêm cũ, không tốn thêm.
// Dừng khi hết khung giờ hoặc tiêu đủ QUET_DEM_TOI_DA_USD trong đêm (luôn chừa CHUAN_BI_SAN_CHUA_LAI_USD dưới trần ngày).
// Đêm sau làm tiếp phần còn lại (thẻ đã có thì bỏ qua). CHỈ ĐỌC Pancake. Bật bằng QUET_DEM=1 (mặc định TẮT).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { env, daChiHomNay } from "../lib/ai.mjs";
import { danhSachHoiThoai, liecTinMoi, thuocPageLon } from "./pancake.mjs";

const so = (k, d) => (Number.isFinite(Number(env[k])) && env[k] !== "" ? Number(env[k]) : d);
const gioPhut = (s, d) => { const m = String(s || d).match(/^(\d{1,2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : null; };
const bayGioVN = () => new Date(Date.now() + 7 * 3600e3);
const ngayVN = () => bayGioVN().toISOString().slice(0, 10);
const an = (id) => String(id).replace(/\d(?=\d{4})/g, "•");
/** Phút trong ngày `p` có nằm trong khung [tu, den) không; khung qua nửa đêm (vd 23:00–05:00) cũng được. */
export const trongKhung = (p, tu, den) => (tu <= den ? p >= tu && p < den : p >= tu || p < den);
/** Thứ tự việc từ các thẻ đã lưu: A (đã cập nhật dần ⇒ viết lại từ đầu) trước, C (thẻ đời cũ chưa lưu mã tin) sau. */
export function viecTuThe(the) {
  const ds = [...the];
  return { A: ds.filter(([, j]) => j?.capNhatDan?.lan > 0).map(([id]) => ["A", id]),
    C: ds.filter(([, j]) => j && !Array.isArray(j.ids)).map(([id]) => ["C", id]) };
}

/** Nhóm K: từ danh sách nhắc trả bài (`ds` của danhSach()) lấy người tới hạn chưa có thẻ, theo thứ tự ưu tiên. */
export function viecCSKH(ds, coThe, laPageLon = () => true) {
  const bac = (x) => ((x.dh || []).some((d) => d.ma !== "nhac_lien") || (x.gianGC || []).length ? 0 : x.nhom === "nay" ? 1 : x.don ? 3 : 2);
  const han = (ds || []).filter((x) => (x.nhom === "nay" || x.nhom === "ton") && x.conv && laPageLon(x.conv) && !coThe(x.conv));
  const xep = han.map((x, i) => [bac(x), i, x.conv]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return [...new Set(xep.map((a) => a[2]))].map((id) => ["K", id]);
}

/** 01/12: đêm 30/11 máy ngủ giữa lượt (gập nắp, hết pin) ⇒ lệnh hỏi Pancake gãy, lượt quét dừng "lỗi: …" và bỏ luôn cả đêm.
 *  Giờ: đêm nay chưa chạy ⇒ chạy; đã chạy nhưng dừng vì LỖI ⇒ thử lại (tối đa THU_LAI_TOI_DA lần mỗi đêm). Hết giờ / hết tiền / xong hết thì thôi. */
export const THU_LAI_TOI_DA = 12;
export const nenChay = (tt, homNay) => tt?.ngay !== homNay ? "tới giờ quét đêm"
  : String(tt?.dung || "").startsWith("lỗi") && (tt.lan || 1) <= THU_LAI_TOI_DA ? "thử lại sau lỗi" : null;

/**
 * @param lamTuDau (convId) => Promise — làm thẻ từ đầu (như bấm Đọc lại)
 * @param lamTheMoi (convId) => Promise — làm thẻ lần đầu (kèm đọc trọn lịch sử cũ)
 * @param cache thư mục thẻ bối cảnh
 */
export function batQuetDem({ lamTuDau, lamTheMoi, cache, trangThaiFile, log }) {
  if (env.QUET_DEM !== "1") { log("quét đêm: TẮT (bật bằng QUET_DEM=1)"); return; }
  const tu = gioPhut(env.QUET_DEM_TU, "02:30"), den = gioPhut(env.QUET_DEM_DEN, "07:00");
  const toiDaDem = so("QUET_DEM_TOI_DA_USD", 6), soNgay = so("QUET_DEM_SO_NGAY", 45), songSong = Math.max(1, so("QUET_DEM_SONG_SONG", 2));
  const tran = so("AI_GIOI_HAN_NGAY_USD", 2) - so("CHUAN_BI_SAN_CHUA_LAI_USD", 5);
  const trongGio = () => { const d = bayGioVN(); return trongKhung(d.getUTCHours() * 60 + d.getUTCMinutes(), tu, den); };
  const docTT = () => { try { return JSON.parse(readFileSync(trangThaiFile, "utf8")); } catch { return {}; } };
  let dangChay = false;

  async function chay(lyDo) {
    if (dangChay) return; dangChay = true;
    const batDauChi = daChiHomNay(); const t0 = Date.now();
    // thử lại trong cùng đêm: cộng dồn số lần và tiền đã tiêu của các lượt trước, để trần $/đêm vẫn là của CẢ đêm
    const cu = docTT(), cungDem = lyDo === "thử lại sau lỗi" && cu.ngay === ngayVN(), chiTruoc = cungDem ? Number(cu.chi) || 0 : 0;
    const chiDem = () => chiTruoc + daChiHomNay() - batDauChi;
    const conTien = () => chiDem() < toiDaDem && daChiHomNay() < tran;
    const tt = { ngay: ngayVN(), batDau: new Date().toISOString(), lyDo, lan: cungDem ? (cu.lan || 1) + 1 : 1, A: 0, K: 0, B: 0, C: 0, loi: 0, bo: 0, dung: null };
    const luu = () => writeFileSync(trangThaiFile, JSON.stringify({ ...tt, chi: +chiDem().toFixed(4), giay: Math.round((Date.now() - t0) / 1000) }, null, 1));
    try {
      log(`quét đêm: bắt đầu (${lyDo}${tt.lan > 1 ? `, lần ${tt.lan}` : ""}) · tối đa $${toiDaDem} · ${songSong} việc cùng lúc`);
      const the = new Map();
      for (const f of readdirSync(cache)) {
        if (!f.endsWith(".json")) continue;
        try { const j = JSON.parse(readFileSync(join(cache, f), "utf8")); the.set(decodeURIComponent(f.slice(0, -5)), j); } catch { /* bỏ file hỏng */ }
      }
      const { A: hangA, C: hangC } = viecTuThe(the);
      // K: học viên CSKH tới hạn nhắc chưa có thẻ (đọc danh sách máy quét đã có, không hỏi Pancake). Hỏng thì bỏ qua nhóm này, đêm vẫn chạy.
      let hangK = [];
      try { const { danhSach } = await import("./nhac-tra-bai.mjs"); hangK = viecCSKH(danhSach().ds, (id) => the.has(id), thuocPageLon); }
      catch (e) { log(`quét đêm: chưa lấy được danh sách CSKH (${String(e.message || e).slice(0, 80)}), bỏ qua nhóm này`); }
      const coK = new Set(hangK.map(([, id]) => id));
      // B: hội thoại hoạt động chưa có thẻ ⇒ liếc 30 tin (miễn phí) xem có phải học viên gửi bài không.
      const ds = (await danhSachHoiThoai(Math.floor(Date.now() / 1000) - soNgay * 86400))
        .filter((c) => thuocPageLon(c.id) && (!c.type || c.type === "INBOX") && !the.has(c.id) && !coK.has(c.id));
      const hangB = [];
      for (const c of ds) {
        if (!trongGio() || !conTien()) break;
        try { const l = await liecTinMoi(c.id); if (l.tinMoi.some((m) => m.vai === "hv" && m.clip)) hangB.push(["B", c.id]); else tt.bo++; }
        catch { tt.loi++; }
      }
      log(`quét đêm: ${hangA.length} thẻ cần viết lại, ${hangK.length} học viên CSKH tới hạn chưa có thẻ, ${hangB.length}/${ds.length} học viên chưa có thẻ (có gửi clip), ${hangC.length} thẻ đời cũ`);
      const hang = [...hangA, ...hangK, ...hangB, ...hangC];
      const lam = async () => {
        while (hang.length) {
          if (!trongGio()) { tt.dung = "hết khung giờ"; return; }
          if (!conTien()) { tt.dung = `đã tiêu đủ $${toiDaDem} đêm nay hoặc chạm trần ngày`; return; }
          const [loai, id] = hang.shift();
          try { await (loai === "B" || loai === "K" ? lamTheMoi(id) : lamTuDau(id)); tt[loai]++; }
          catch (e) { tt.loi++; log(`quét đêm ${an(id)}: chưa được (${String(e.message || e).slice(0, 100)})`); }
          luu();
        }
      };
      await Promise.all(Array.from({ length: songSong }, lam));
      if (!tt.dung) tt.dung = "xong hết";
    } catch (e) { tt.dung = `lỗi: ${String(e.message || e).slice(0, 120)}`; }
    finally {
      luu(); dangChay = false;
      log(`quét đêm: dừng (${tt.dung}) · viết lại ${tt.A} · thẻ CSKH ${tt.K} · thẻ mới ${tt.B} · thẻ đời cũ ${tt.C} · lỗi ${tt.loi} · chi $${(daChiHomNay() - batDauChi).toFixed(2)}`);
    }
  }

  // Mỗi 10 phút xem đã tới giờ chưa; mỗi đêm chạy một lần (đêm nào dừng vì hết giờ/hết tiền thì đêm sau làm tiếp).
  // 01/12: dừng vì lỗi (mất mạng, máy ngủ…) thì lượt kiểm sau thử lại, miễn còn trong khung giờ.
  const kiem = () => { if (!trongGio()) return; const lyDo = nenChay(docTT(), ngayVN()); if (lyDo) chay(lyDo); };
  log(`quét đêm: BẬT · ${env.QUET_DEM_TU || "02:30"}–${env.QUET_DEM_DEN || "07:00"} giờ VN · tối đa $${toiDaDem}/đêm · học viên có tin trong ${soNgay} ngày`);
  setTimeout(kiem, 15000);
  setInterval(kiem, 10 * 60e3);
  // 06/12: thợ quét (tho-quet.mjs, chạy trên M1) cần biết lượt quét còn chạy không để chờ xong rồi mới viết báo cáo sáng.
  return { chayNgay: () => chay("chạy tay"), dangChay: () => dangChay };
}
