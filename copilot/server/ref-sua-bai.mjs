// 20/11/2026: nguồn REF SỬA BÀI (ca thật của Thầy Minh và thầy Quốc Dũng, founder duyệt "tất cả đều là ref đáng học").
// Viết nháp lấy (1) SỔ TAY SỬA BÀI đã chưng cất và (2) 2–3 CA MẪU gần nhất với buổi đang sửa (cùng kết quả, cùng loại lỗi, cùng cách gọi).
// Chỉ đọc phiếu ca đã xoá tên trong data-private; bỏ ca còn cảnh báo tên/chữ, ca giữ kín để chấm mù, và các câu chỉ founder được nói.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = join(ROOT, "data-private", "ref-sua-bai");
export const SO_TAY = readFileSync(join(ROOT, "server", "so-tay-sua-bai.txt"), "utf8").trim();

// Câu chỉ founder được nói (bảo lưu, ưu đãi, video riêng, bỏ bài, sách mới, xin lỗi vì quá tải): bỏ khỏi ca mẫu.
const CHI_FOUNDER = /bảo lưu|gia hạn|tặng|miễn phí|ưu đãi|giảm giá|hoàn (tiền|phí)|video riêng|quay riêng|bỏ qua bài|ko cần tập bài|không cần tập bài|sách mới|bản 8|tái bản|xin lỗi|sorry/i;
// Dòng rác do chụp màn hình (link, tên file, nhãn Pancake, ngày).
const RAC = /^\[LINK\]$|\.MOV$|^drive\.google\.com$|^NOT ACTIVE$|^NTB$|^Hôm (qua|nay)$|^\d{1,2} Thg|^• Video$|Xem thêm$/i;

/** Loại lỗi từ chữ GV nhập (cùng bộ nhận diện với phiếu ca). */
export const LOAI_LOI = {
  "Sai nốt / dấu hoá": /sai nốt|nhầm nốt|dấu ho[áa]|thăng|giáng|bình|#|quãng (cao|thấp)|đô \d/i,
  "Nhịp / trường độ": /nhịp|metronome|phách|trường độ|ngân|đếm|dấu lặng|dấu nối/i,
  "Khựng / chưa trôi chảy": /khựng|vấp|ngập ngừng|trôi chảy|ngắt quãng|dừng lại/i,
  "Form tay / ngón": /form|ngón|cổ tay|bàn tay|gồng|thả lỏng|rotation|xoay tay|khớp/i,
  "Tư thế / góc quay": /tư thế|ngồi|góc quay|tripod|camera/i,
  "Đọc sheet": /đọc (nốt|sheet|nhạc)|sheet|khóa (sol|fa)/i,
  "Ghép tay / từng tay": /ghép tay|ráp|từng tay|tay (trái|phải) riêng|2 tay|hai tay/i,
  "Pedal": /pedal|bàn đạp/i,
  "Sắc thái / tốc độ": /sắc thái|to nhỏ|mạnh nhẹ|legato|staccato|tốc độ|nhanh|chậm/i,
};
export const loaiLoiCua = (text) => Object.entries(LOAI_LOI).filter(([, re]) => re.test(text || "")).map(([k]) => k);

// 02/12: ca đã trích câu trong sổ giọng (để AI không thấy cùng một câu hai lần rồi chép) + 2 ca không hợp làm mẫu
// (M013 là ca tâm sự, D026 lượt học viên chỉ còn tên đã xoá). Danh sách lấy từ scripts/ref-sua-bai/vong-2.mjs.
export const DA_TRICH_SO_GIONG = ["M013", "D026", "M001", "M003", "M004", "M005", "M007", "M010", "M011", "M015", "M017", "M019", "M024", "M028", "M033", "M037", "D012"];

/** 02/12: mã ca KHÔNG được làm ca mẫu: 12 ca giữ kín vòng 1 (GIU_KIN.json), 12 ca chấm mù vòng 2 (chỉ đọc mã refId
 *  trong vong-2/ca.json, không mở đáp án), và các ca đã trích trong sổ giọng. */
export function maKhongLamMau() {
  const doc = (f) => { try { return JSON.parse(readFileSync(join(DIR, ...f), "utf8")); } catch { return null; } };
  const giuKin = doc(["thu-nghiem-ab", "GIU_KIN.json"])?.ca ?? [];
  const vong2 = (doc(["vong-2", "ca.json"]) ?? []).map((c) => c.refId).filter(Boolean);
  return new Set([...giuKin, ...vong2, ...DA_TRICH_SO_GIONG]);
}

let kho = null;
/** Ca mẫu đủ sạch để dùng. Ca trong maKhongLamMau() mang cờ giuKin và không bao giờ được chọn. */
function napKho() {
  if (kho) return kho;
  kho = [];
  const giuKin = maKhongLamMau();
  if (!existsSync(join(DIR, "ca"))) return kho;
  for (const f of readdirSync(join(DIR, "ca")).sort()) {
    const j = JSON.parse(readFileSync(join(DIR, "ca", f), "utf8"));
    if (j.canh_bao_ten || j.canh_bao_chu) continue;
    const luot = j.luot.filter((x) => (x.vai === "thay" || x.vai === "hv") && !RAC.test(String(x.text).trim()) && !CHI_FOUNDER.test(x.text));
    if (luot.filter((x) => x.vai === "thay").length < 3) continue;
    const n = j.nhan_so_bo;
    kho.push({ id: j.ca_id, minh: j.ca_id.startsWith("M"), giuKin: giuKin.has(j.ca_id), ketQua: n.ket_qua, loai: n.loai_loi, goi: n.goi_hoc_vien, dua: n.co_dua, luot });
  }
  return kho;
}

// 13/12: tách theo chữ (bản trước dùng \b, không nhận chữ có dấu ở cuối nên "chị", "cô", "chú" luôn thành "chưa rõ") và chỉ xét chữ ĐẦU,
// để "chị Liên" là chị, "sư cô" không thành cô. "con" KHÔNG tự là trẻ em: chỉ vào nhóm phụ huynh / bé khi thẻ đã thấy là nhóm đó (tep).
export const GOI_CUA = (cap, tep = "") => {
  const c = String(cap || "").normalize("NFC").toLowerCase(), chu = c.split(/[^\p{L}\p{M}]+/u).filter((w) => w && w !== "thầy"), x = chu[0];
  if (/phụ huynh/.test(c) || /phụ huynh/i.test(tep || "") || chu.includes("bé") || ["mẹ", "ba", "bố", "má"].includes(x)) return "phụ huynh / bé";
  return x === "cô" || x === "chú" ? "cô/chú" : x === "chị" || x === "anh" ? x : x === "em" || x === "e" ? "em" : "chưa rõ"; };
const KET_QUA_CUA = (flow) => (Number(flow) === 0 ? "Chưa đạt, gửi lại" : "Đạt / qua bài");

/**
 * Chọn ca mẫu cho một lượt viết: 2 ca giọng Thầy Minh + 1 ca sư phạm thầy Dũng, điểm cao nhất theo
 * cùng kết quả (+3), mỗi loại lỗi trùng (+2), cùng cách gọi (+2; "chị" và "cô/chú" coi là gần nhau +1).
 * @param boQua mã ca không dùng (thêm vào ca giữ kín)
 */
export function chonCaMau({ flow, loiText, cap, tep }, { soMinh = 2, soDung = 1, boQua = [] } = {}) {
  const kq = KET_QUA_CUA(flow), loai = loaiLoiCua(loiText), goi = GOI_CUA(cap, tep);
  const bo = new Set(boQua);
  const diem = (c) => (c.ketQua === kq ? 3 : 0) + c.loai.filter((l) => loai.includes(l)).length * 2
    + (c.goi === goi ? 2 : (["chị", "cô/chú", "anh"].includes(c.goi) && ["chị", "cô/chú", "anh"].includes(goi)) ? 1 : 0);
  const ds = napKho().filter((c) => !c.giuKin && !bo.has(c.id)).map((c) => ({ c, d: diem(c) }))
    // Hoà điểm: ca ngắn gọn hơn trước (dễ học khung), rồi theo mã để kết quả ổn định.
    .sort((a, b) => b.d - a.d || a.c.luot.length - b.c.luot.length || a.c.id.localeCompare(b.c.id));
  return [...ds.filter((x) => x.c.minh).slice(0, soMinh), ...ds.filter((x) => !x.c.minh).slice(0, soDung)].map((x) => x.c);
}

/** 23/11: sổ giọng các tác vụ ngoài Sửa bài (nguồn ref 22/11). Chỉ lấy phần CHUNG + các mục khớp tác vụ của phiên. */
const GIONG_KHAC = readFileSync(join(ROOT, "server", "giong-tac-vu-khac.txt"), "utf8").trim();
const MUC_KHAC = Object.fromEntries(GIONG_KHAC.split(/\n(?=## )/).slice(1).map((s) => [s.slice(3, s.indexOf("\n")).trim(), s.trim()]));
export function giongChoTacVu(tacVu) {
  const t = String(tacVu || "");
  const muc = [["TÂM SỰ", /Tâm sự/], ["BẢO LƯU", /Bảo lưu/], ["GIẢI ĐÁP / XỬ LÝ VẤN ĐỀ", /Giải đáp|Xử lý/], ["RÂU RIA (nhắc bài, đáp lời chúc, chuyện phiếm)", /Râu ria/]]
    .filter(([, re]) => re.test(t)).map(([k]) => MUC_KHAC[k]).filter(Boolean);
  if (!muc.length) return "";
  return ["SỔ GIỌNG CÁC TÁC VỤ NGOÀI SỬA BÀI (chỉ giọng văn; nội dung xử lý chỉ lấy từ ý GV):", MUC_KHAC["CHUNG"], ...muc, MUC_KHAC["KHÔNG ĐƯỢC VIẾT (chỉ founder được nói)"]].filter(Boolean).join("\n\n");
}

/** Bản C (20/11): founder chốt ca của thầy Dũng VẪN là ref giọng văn ⇒ mỗi ca ghi rõ học gì từ ca đó. */
export const GIONG = readFileSync(join(ROOT, "server", "giong-sua-bai.txt"), "utf8").trim();
/** 02/12 (anh Dũng duyệt): sổ giọng 20/11 + đề xuất giọng Founder 30/11. Sổ cũ giữ nguyên để so. */
export const GIONG_MOI = readFileSync(join(ROOT, "server", "giong-sua-bai-v2.txt"), "utf8").trim();
export const VIET_TAT_MOI = 'Viết tắt vừa đủ, chỉ "ko", "đc", và chỉ khi học viên xưng em; viết "em" đầy đủ, không viết "e".';
const HOC_GI = (c) => (c.minh ? "Thầy Minh · học: câu mở bám học viên, đùa về bài, vì sao, ưu tiên" : "thầy Dũng · học: nền ấm, cảm thông, giải thích kỹ thuật, giao bài mới");

/** Ca mẫu thành chữ cho câu lệnh, tối đa ~1.300 ký tự mỗi ca. `banC` ⇒ nhãn "học gì". */
export function caMauText(ds, { banC = false } = {}) {
  return ds.map((c, i) => {
    let s = `--- Ca mẫu ${i + 1} (${banC ? HOC_GI(c) : c.minh ? "giọng Thầy Minh" : "sư phạm thầy Dũng"} · ${c.ketQua} · ${c.loai.slice(0, 3).join(", ") || "khác"} · gọi ${c.goi}) ---\n`;
    for (const x of c.luot) {
      const dong = `${x.vai === "thay" ? "THẦY" : "HV"}: ${String(x.text).slice(0, x.vai === "thay" ? 420 : 160)}\n`;
      if (s.length + dong.length > 1300) { s += "…\n"; break; }
      s += dong;
    }
    return s;
  }).join("\n");
}
