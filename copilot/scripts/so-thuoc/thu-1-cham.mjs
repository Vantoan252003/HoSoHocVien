// Thử BẢN 1 CHẠM (DL-041) trên 3 ca BỊA (không dùng dữ liệu học viên thật), mỗi kết quả một ca.
// Chạy: node scripts/so-thuoc/thu-1-cham.mjs (từ thư mục copilot). Tốn khoảng $0.025 mỗi nháp.
import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("../../", import.meta.url)).replace(/\/$/, "");
const { goiAI } = await import(R + "/lib/ai.mjs");
const { promptVietT, boiCanhVietC, kiemTra, docJSON, tachBuoc, TEN_BUOC } = await import(R + "/server/prompts.mjs");
const { noiDungT, chonTuMa } = await import(R + "/server/so-thuoc.mjs");
const { chonCaMau, caMauText, GIONG_MOI, VIET_TAT_MOI } = await import(R + "/server/ref-sua-bai.mjs");

const m = (t, vai, text, clip = false) => ({ t, vai, text, clip });
const list = [
  m("24/11/2026 21:10", "hv", "", true), m("24/11/2026 21:11", "hv", "thầy xem giúp em 8 ô đầu ạ"),
  m("25/11/2026 10:02", "gv", "ô 3 tay phải em đánh Fa thường, phải là Fa# nha"), m("25/11/2026 10:04", "gv", "sửa Fa# rồi tập tới ô 12 luôn nhen, T6 gửi thầy"),
  m("30/11/2026 22:40", "hv", "", true), m("30/11/2026 22:41", "hv", "dạ em gửi trễ ạ, tuần này em bận quá chỉ tập được chút xíu"),
];
const cardChung = { xung_ho: { cap: "em – thầy", tep: "Nữ trẻ" }, dang_tap: { bai: "BERCEUSE: ô 1–12", so_ngay: 6, so_phien: 2 }, loi_cu: [{ ten: "Fa# ở ô 3", trang_thai: "đang theo dõi" }] };
const loiCu = [{ ten: "Fa# ở ô 3" }];
// Mỗi ca chỉ gồm những gì GV bấm / gõ ở bản 1 chạm.
const ca = {
  "con_loi · lỗi cũ CHƯA xác nhận": { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 9–12, chỗ chuyển tay trái" }, { ma: "co_tay", viTri: "cổ tay trái thấp" }], loiCu },
  "dat_luu_y · lỗi cũ HẾT": { kq: "dat_luu_y", sLoi: [{ ma: "gay_ngon", viTri: "ngón 2 tay trái" }], giao: "8", loiCu, tLoiCu: { 0: "het" } },
  "qua_bai · lỗi cũ HẾT": { kq: "qua_bai", giao: "dong", baiMoi: "contentement", khen: "cả bài đều nhịp", loiCu, tLoiCu: { 0: "het" } },
  // 02/12 (DL-044): học viên than "tập mãi ko qua" ⇒ tool phải dò ra câu đáp "chững đàn" (★) và AI phải dùng.
  "than · tập mãi ko qua (lỗi cũ CÒN)": { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 5–8, lúc ghép 2 tay" }], loiCu: [{ ten: "khựng ô 5–8 lúc ghép 2 tay" }], tLoiCu: { 0: "con" },
    _card: { xung_ho: { cap: "em – thầy", tep: "Nữ trẻ" }, dang_tap: { bai: "SONATINA: ô 1–8", so_ngay: 12, so_phien: 3 }, loi_cu: [{ ten: "khựng ô 5–8 lúc ghép 2 tay", trang_thai: "lặp nhiều lần" }] },
    _ghiChu: "- 25/11/2026 · Sonatina: ô 5–8 còn khựng lúc ghép 2 tay, giao tập lại",
    _list: [m("20/11/2026 20:10", "hv", "", true), m("20/11/2026 20:11", "hv", "em gửi 8 ô đầu ạ"),
      m("21/11/2026 09:30", "gv", "ô 5–8 lúc ghép 2 tay em còn vấp nè, tập riêng từng tay rồi ghép lại nha"), m("21/11/2026 09:31", "gv", "T3 gửi lại thầy 8 ô đầu nhen"),
      m("24/11/2026 21:00", "hv", "", true), m("24/11/2026 21:01", "hv", "em gửi lại ạ"), m("25/11/2026 10:00", "gv", "ô 5–8 vẫn còn khựng nè em, mình tập thêm rồi T6 gửi lại thầy nha"),
      m("30/11/2026 22:40", "hv", "", true), m("30/11/2026 22:41", "hv", "Thầy ơi thầy xem giúp em với ạ :( em tập mãi mà ko qua được đoạn này")] },
};
const chiChay = process.argv[2];
let tong = 0;
for (const [k, form] of Object.entries(ca)) {
  if (chiChay && !k.startsWith(chiChay)) continue;
  const card = form._card || cardChung;
  const bc = boiCanhVietC(form._list || list, { card }); bc.ghiChu = form._ghiChu || "- 25/11/2026 · Berceuse: sửa Fa# ô 3, giao tới ô 12";
  const nd = noiDungT(form, bc.hvVuaNhan);
  const mau = chonCaMau({ flow: nd.flow, loiText: nd.loiText, cap: card.xung_ho.cap }, { soMinh: 2, soDung: 0 });
  const p = promptVietT(card, { kq: nd.kq, hen: 3 }, nd.text, bc, { giong: GIONG_MOI, vietTat: VIET_TAT_MOI, caMau: caMauText(mau, { banC: true }) });
  const r = await goiAI("vietNhap", p, { maxTokens: 3500 });
  const j = docJSON(r.text); tong += r.usd;
  const { bubbles: bb, buoc } = tachBuoc(j.bubbles);
  const chon = chonTuMa([...(j.ke || []).flatMap((x) => x.dong || []), ...(j.dong_khac || [])], form);
  const kt = kiemTra(bb, card, 3, { ban: "T", ghiChuGV: nd.tatCa, buoc, loiCu: nd.loiCu, coKhen: !!form.khen });
  console.log(`\n=== ${k} · ${bb.length} bong bóng · câu lệnh ${p.length} ký tự · mẫu ${mau.map((c) => c.id).join("+")} · $${r.usd.toFixed(4)}`);
  for (const x of j.ke || []) console.log(`  ĐƠN [${x.ma}] nguyên nhân: ${x.nguyen_nhan}\n       cách tập: ${(x.cach_tap || []).join(" | ")}\n       liều: ${x.lieu}`);
  console.log(`  dòng AI chọn: ${JSON.stringify(chon)}`);
  bb.forEach((b, i) => console.log(`${i + 1}. [${TEN_BUOC[buoc[i]] || "?"}] ${b}`));
  console.log("Kiểm:", kt.filter(([ok]) => !ok).map(([, t]) => "✗ " + t).join(" | ") || "đạt hết");
}
console.log(`\nTổng $${tong.toFixed(4)}`);
