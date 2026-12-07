// 02/12/2026 (anh Dũng duyệt, DL-045): KHO CÂU LAI để nháp bản "Sửa bài" không rập khuôn giữa các học viên.
// - Câu THẬT của các thầy làm gốc (loai "that") + câu BIẾN THỂ do AI viết quanh câu gốc (loai "bien_the", đã lọc bằng code).
//   Biến thể chỉ được bốc khi data-private/cau-hinh.json có "khoBienThe": true (anh Dũng soát mẫu xong, đã bật 02/12 tối: DL-046).
// - Mỗi lượt viết, code BỐC NGẪU NHIÊN vài câu cho từng chỗ (mở, chuyển ý, kết) làm "kiểu của lượt này" và 2 "nước đi" dẫn dắt;
//   câu đã vào nháp của một học viên thì nghỉ 5 học viên rồi mới được bốc lại (DL-046, server/nho-cau.mjs).
// - Câu có tiếng lóng, "kkk" (than: true) chỉ bốc khi mức thân của học viên là "than".
// Kho nằm trong data-private (có câu thật): không commit. Máy không có kho thì bản Sửa bài vẫn chạy, chỉ thiếu phần "kiểu của lượt này".
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const THU_MUC = join(ROOT, "data-private", "ref-sua-bai", "so-thuoc");
const F_KHO = join(THU_MUC, "kho-cau.json");
const F_CAU_HINH = join(ROOT, "data-private", "cau-hinh.json");
export const CHO = ["mo", "chuyen", "ket", "ket_qua"]; // các chỗ có kho câu (ket = còn lỗi, hẹn gửi lại; ket_qua = qua bài, hẹn gửi phần mới)
const docJ = (f, macDinh) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return macDinh; } };
const mocKho = () => { try { return statSync(F_KHO).mtimeMs; } catch { return 0; } };
let KHO = docJ(F_KHO, { buoc: {}, dong: {} }), MOC = mocKho();
/** Kho đang dùng. File kho đổi trên đĩa (dựng lại kho, thêm biến thể) thì tự đọc lại, không cần khởi động lại máy chủ. */
export const khoHienTai = () => { const m = mocKho(); if (m !== MOC) { MOC = m; KHO = docJ(F_KHO, { buoc: {}, dong: {} }); } return KHO; };
/** Quản lý đã soát mẫu và bật biến thể chưa. */
export const batBienThe = () => docJ(F_CAU_HINH, {}).khoBienThe === true;

/** Bốc k phần tử ngẫu nhiên, không lặp (rnd tiêm được để test). */
export function boc(ds, k, rnd = Math.random) {
  const a = [...ds], out = [];
  while (a.length && out.length < k) out.push(a.splice(Math.floor(rnd() * a.length), 1)[0]);
  return out;
}

/** Các câu của một chỗ được phép dùng ở lượt này.
 *  Nhãn của câu: than (chỉ khi học viên thân) · kinh (có "dạ / ạ / chị / anh": chỉ khi học viên không xưng em) ·
 *  sl "mot" (câu nói "một chỗ": chỉ khi GV bấm đúng 1 lỗi) · sl "nhieu" (chỉ khi từ 2 lỗi). */
export function cauDuocDung(cho, { than = false, bienThe = batBienThe(), tranh = [], soLoi = null, kinh = false } = {}, kho = khoHienTai()) {
  const bo = new Set(tranh);
  return (kho.buoc?.[cho] || []).filter((c) => c?.q && (bienThe || c.loai !== "bien_the") && (than || !c.than) && (kinh || !c.kinh)
    && (!c.sl || (c.sl === "mot" ? soLoi === 1 : soLoi >= 2)) && !bo.has(c.q));
}

// "Nước đi" dẫn dắt: tả bằng lời, KHÔNG cho câu mẫu cố định (câu mẫu cố định trong câu lệnh bị AI chép lại ở mọi nháp: đo 02/12).
export const NUOC_DI = {
  co_loi: ["một câu hỏi lại để kéo học viên vào cuộc, hỏi về đúng chỗ GV ghi", "một đoạn kể từng bước như đang ngồi cạnh học viên, áp cách tập vào đúng vị trí GV ghi",
    "một hình ảnh ví von đời thường do bạn tự nghĩ, hợp với lỗi này", "một câu nói trước điều học viên sẽ thấy sau vài hôm tập đúng cách (không hứa chắc)",
    "một câu đứng về phía học viên ngay lúc chê, cho thấy thầy hiểu vì sao bị vậy"],
  qua_bai: ["một câu mừng thật lòng, nói rõ mừng vì điều gì", "một đoạn kể từng bước cách bắt đầu phần mới như đang ngồi cạnh học viên",
    "một hình ảnh ví von đời thường do bạn tự nghĩ cho phần mới", "một câu nói trước điều học viên sẽ thấy khi qua được chỗ khó của phần mới (không hứa chắc)"],
};

// 02/12 khuya (DL-048): GV bấm cùng một nút điểm tốt cho nhiều học viên thì lời khen dễ giống nhau ⇒ mỗi lượt khen theo một GÓC khác (tả bằng lời).
export const GOC_KHEN = ["nói điểm tốt đó đang giúp gì cho chính đoạn học viên vừa trả", "nói điểm tốt đó là nền để sửa chỗ thầy sắp chỉ ra",
  "khen gọn trong một câu, rồi nói điều đó cho thấy cách tập của học viên đang đúng ở điểm nào", "nói điểm tốt đó sẽ có ích thế nào ở phần bài kế tiếp",
  "đặt điểm tốt cạnh việc lần trước đã giao (chỉ khi bối cảnh có), cho thấy học viên giữ được điều đó khi sang phần mới"];

/** Kiểu của lượt này: vài câu mẫu cho từng chỗ + 2 nước đi.
 *  coLoi: có phần chê / lưu ý (cần câu chuyển) · giaoMoi: học viên được giao phần mới (Qua bài, Đạt còn lưu ý) ⇒ câu kết lấy ở "ket_qua".
 *  DL-046 · câu đang nghỉ: chan(q) = câu chưa được dùng lại, tuoi(q) = càng nhỏ càng lâu chưa dùng (server/nho-cau.mjs → luatTranh);
 *  không đưa chan thì coi các câu trong daDung là đang nghỉ. Còn câu được phép thì CHỈ bốc trong các câu đó (dù ít hơn soCau);
 *  mọi câu đều đang nghỉ thì lấy đúng MỘT câu lâu nhất chưa dùng. */
export function bocKieu({ than = false, coLoi = true, giaoMoi = !coLoi, soLoi = null, kinh = false, coKhen = false, rnd = Math.random, daDung = [], chan = null, tuoi = null, bienThe = batBienThe(), soCau = 3 } = {}, kho = khoHienTai()) {
  const dk = { than, bienThe, soLoi, kinh }, bi = chan || ((s) => (q) => s.has(q))(new Set(daDung)), t = tuoi || (() => 0);
  const lay = (cho) => {
    const tatCa = cauDuocDung(cho, dk, kho), ds = tatCa.filter((c) => !bi(c.q));
    if (!ds.length) { if (!tatCa.length) return []; const cuNhat = Math.min(...tatCa.map((c) => t(c.q))); return boc(tatCa.filter((c) => t(c.q) === cuNhat), 1, rnd).map((c) => c.q); }
    const rieng = than ? boc(ds.filter((c) => c.than), Math.ceil(soCau / 2), rnd) : []; // học viên thân: ít nhất nửa số câu là câu "thân"
    return [...rieng, ...boc(ds.filter((c) => !rieng.includes(c)), soCau - rieng.length, rnd)].map((c) => c.q);
  };
  // góc khen: góc chưa dùng gần đây thì bốc ngẫu nhiên; mọi góc đều đang nghỉ thì lấy góc lâu nhất chưa dùng
  const gocMoi = GOC_KHEN.filter((g) => !bi(g)), cuNhat = Math.min(...GOC_KHEN.map(t));
  const gocKhen = coKhen ? boc(gocMoi.length ? gocMoi : GOC_KHEN.filter((g) => t(g) === cuNhat), 1, rnd)[0] : null;
  return { mo: lay("mo"), chuyen: coLoi ? lay("chuyen") : [], ket: lay(giaoMoi ? "ket_qua" : "ket"), nuoc: boc(NUOC_DI[coLoi ? "co_loi" : "qua_bai"], 2, rnd), gocKhen };
}

/** Biến thể của một dòng sổ thuốc ("<nhóm>::<chữ dòng>"), chỉ khi biến thể đã bật. */
export const bienTheCua = (nhom, t, { bienThe = batBienThe() } = {}, kho = khoHienTai()) => (bienThe ? (kho.dong?.[`${nhom}::${t}`] || []).filter((c) => c?.q) : []);

// Việc nhớ câu đã dùng (nghỉ 5 học viên, DL-046) nằm ở server/nho-cau.mjs.

/** Số câu trong kho, để script đo mức lặp (scripts/so-thuoc/do-lap.mjs) in ra. */
export const thongKeKho = (kho = khoHienTai()) => Object.fromEntries([...CHO.map((c) => [c, { that: (kho.buoc?.[c] || []).filter((x) => x.loai !== "bien_the").length, bien_the: (kho.buoc?.[c] || []).filter((x) => x.loai === "bien_the").length }]),
  ["dong", { dong: Object.keys(kho.dong || {}).length, bien_the: Object.values(kho.dong || {}).reduce((s, v) => s + v.length, 0) }]]);
