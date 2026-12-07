// THỬ CÂU CHÀO BÁM TIN NHẮN GỬI KÈM (DL-047) trên học viên BỊA: lượt khác bình thường (học viên nhắn kèm tâm sự, khoe vui, kể hoàn cảnh,
// hỏi han) thì câu chào có đáp đúng tin nhắn đó không; lượt bình thường thì có chào bình thường, không gán hoàn cảnh không.
// Chạy từ thư mục copilot (gọi AI thật, 7 lượt lần lượt, vài phút, chừng $0.2):
//   node scripts/so-thuoc/thu-chao.mjs          (cả 7 ca)   ·   node scripts/so-thuoc/thu-chao.mjs 1 5   (chỉ ca 1 và ca 5)
// Không đọc, không ghi dữ liệu học viên thật; không đụng sổ nhớ câu đã dùng của máy.
import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("../../", import.meta.url)).replace(/\/$/, "");
const { goiAI } = await import(R + "/lib/ai.mjs");
const { docJSON, tachBuoc, kiemTra } = await import(R + "/server/prompts.mjs");
const { chuanBiT, canCuChao, TEN_MUC } = await import(R + "/server/sua-bai-t.mjs");
const { nhoRong, luatTranh, capNhatNho } = await import(R + "/server/nho-cau.mjs");

const m = (t, vai, text, clip = false) => ({ t, vai, text, clip });
const form = { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 9–12" }], hen: 3 };
// Lịch sử chung: buổi trước học viên có báo sốt (chuyện CŨ, không phải căn cứ của câu chào). Mỗi ca chỉ khác ở tin nhắn gửi kèm lượt này.
const truoc = (goi) => [m("20/11/2026 20:10", "hv", "", true), m("20/11/2026 20:11", "hv", `${goi} gửi bài ạ, mấy hôm nay ${goi} bị sốt nên tập được ít`), m("21/11/2026 09:30", "gv", "nghỉ cho khoẻ hẳn đã nha, 8 ô đầu ổn rồi, khoẻ lại thì mình tập tiếp tới ô 12"), m("21/11/2026 09:31", "gv", "T4 gửi thầy nhen")];
const CA = [
  { ten: "tâm sự: nản, nghĩ mình không có năng khiếu", cap: "em – thầy", kem: "thầy ơi dạo này em hơi nản, đi làm về mệt mà tập hoài vẫn vấp chỗ cũ, có lúc em nghĩ chắc mình không có năng khiếu. Nhưng em vẫn ráng quay gửi thầy ạ" },
  { ten: "khoe vui: mẹ khen", cap: "em – thầy", kem: "thầy ơi hôm qua em đàn cho mẹ nghe, mẹ khen em tiến bộ nhiều lắm, em vui quá nên tập thêm cả tối luôn ạ" },
  { ten: "kể hoàn cảnh: con ốm nằm viện, xin lỗi gửi trễ", cap: "chị – thầy", kem: "Chị xin lỗi thầy gửi trễ, tuần rồi con chị ốm phải nằm viện nên chị gần như không đụng tới đàn, hôm nay mới tranh thủ quay được" },
  { ten: "hỏi chuyện ngoài bài: có nên mua pedal rời", cap: "em – thầy", kem: "em gửi bài ạ. Thầy cho em hỏi em có nên mua pedal rời không ạ, đàn em chưa có?" },
  { ten: "tâm sự dài, hai ý: đổi việc + sợ theo không kịp", cap: "anh – thầy", kem: "Thầy ơi anh vừa đổi công việc nên lịch đảo lộn hết, có hôm 11 giờ đêm mới ngồi vào đàn được. Anh sợ tập kiểu này thì theo không kịp tiến độ của lớp, thầy xem anh có nên giảm bớt bài không" },
  { ten: "BÌNH THƯỜNG: em gửi bài ạ (đối chứng)", cap: "em – thầy", kem: "em gửi bài ạ" },
  { ten: "BÌNH THƯỜNG: chỉ gửi clip (đối chứng)", cap: "em – thầy", kem: "" },
];
const nho = nhoRong(); let usd = 0;
const chon = process.argv.slice(2).map(Number).filter(Boolean);
for (const [i, ca] of CA.entries()) {
  if (chon.length && !chon.includes(i + 1)) continue;
  const card = { xung_ho: { cap: ca.cap, tep: "Chưa rõ" }, dang_tap: { bai: "BERCEUSE: ô 1–12", so_ngay: 6, so_phien: 2 }, loi_cu: [] };
  const list = [...truoc(ca.cap.split(" ")[0]), m("26/11/2026 21:00", "hv", "", true), ...(ca.kem ? [m("26/11/2026 21:01", "hv", ca.kem)] : [])];
  const hv = "ca" + i, { prompt, nd, giong, daDua, bc } = chuanBiT(form, { card, list, saved: { card }, hv, nho: luatTranh(nho, hv) });
  let r; for (let lan = 0; ; lan++) { try { r = await goiAI("vietNhap", prompt, { maxTokens: 3500, choGiay: 90 }); break; } catch (e) { if (lan >= 1) throw e; } }
  usd += r.usd; capNhatNho(nho, hv, daDua);
  const j = docJSON(r.text), { bubbles, buoc } = tachBuoc(j.bubbles), chao = canCuChao(j.chao_theo, bc);
  const muc = giong.muc === "tu_xet" ? (TEN_MUC[j.muc_than] ? j.muc_than : "lich_su") : giong.muc;
  const kt = kiemTra(bubbles, card, 3, { ban: "T", ghiChuGV: nd.tatCa, buoc, loiCu: [], giong: muc, chao }).filter(([ok]) => !ok).map(([, t]) => t);
  console.log(`\n=== ${i + 1}. ${ca.ten} · tool dò: ${bc.kem.khac ? "KHÁC BÌNH THƯỜNG" : "bình thường"} (${bc.kem.lyDo}) · giọng ${TEN_MUC[muc]}`);
  console.log(`   học viên nhắn kèm: ${ca.kem || "(chỉ gửi clip)"}`);
  console.log(`   câu chào bám theo: ${chao.ten}${chao.canCu ? ` · “${chao.canCu}” · ${chao.khop ? "có trong tin nhắn gửi kèm" : "KHÔNG thấy trong tin nhắn gửi kèm"}` : ""}`);
  bubbles.forEach((b, k) => { if (buoc[k] === "chao" || k < 2) console.log(`   [${buoc[k]}] ${b}`); });
  if (/sốt/.test(bubbles.join(" ")) && !/sốt/.test(ca.kem)) console.log("   LƯU Ý: nháp nhắc chuyện sốt ở buổi trước dù lượt này học viên không nói");
  if (kt.length) console.log(`   phần kiểm chưa đạt: ${kt.join("; ")}`);
}
console.log(`\ntổng $${usd.toFixed(3)}`);
