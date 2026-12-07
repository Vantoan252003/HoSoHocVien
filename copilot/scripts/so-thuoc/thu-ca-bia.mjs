// Thử phương án Sổ thuốc trên 3 ca BỊA (không dùng dữ liệu học viên thật), mỗi kết quả một ca.
// Chạy: node scripts/so-thuoc/thu-ca-bia.mjs (từ thư mục copilot). Tốn khoảng $0.01 mỗi nháp.
import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("../../", import.meta.url)).replace(/\/$/, "");
const { goiAI } = await import(R + "/lib/ai.mjs");
const { promptVietS, boiCanhVietC, kiemTra, docJSON, tachBuoc, TEN_BUOC } = await import(R + "/server/prompts.mjs");
const { noiDungS } = await import(R + "/server/so-thuoc.mjs");
const { chonCaMau, caMauText, GIONG_MOI, VIET_TAT_MOI } = await import(R + "/server/ref-sua-bai.mjs");

const m = (t, vai, text, clip = false) => ({ t, vai, text, clip });
const list = [
  m("24/11/2026 21:10", "hv", "", true), m("24/11/2026 21:11", "hv", "thầy xem giúp em 8 ô đầu ạ"),
  m("25/11/2026 10:02", "gv", "ô 3 tay phải em đánh Fa thường, phải là Fa# nha"), m("25/11/2026 10:04", "gv", "sửa Fa# rồi tập tới ô 12 luôn nhen, T6 gửi thầy"),
  m("30/11/2026 22:40", "hv", "", true), m("30/11/2026 22:41", "hv", "dạ em gửi trễ ạ, tuần này em bận quá chỉ tập được chút xíu"),
];
const card = { xung_ho: { cap: "em – thầy", tep: "Nữ trẻ" }, dang_tap: { bai: "BERCEUSE: ô 1–12", so_ngay: 6, so_phien: 2 }, loi_cu: [{ ten: "Fa# ở ô 3", trang_thai: "đang theo dõi" }] };
const ca = {
  con_loi: { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 9–12, chỗ chuyển tay trái", chon: ["nguyen_nhan.2", "tran_an.0", "vi_sao.1", "cach_tap.0", "cach_tap.5", "lieu.0"] },
    { ma: "co_tay", viTri: "cổ tay trái thấp", chon: ["nguyen_nhan.1", "vi_sao.0", "cach_tap.0", "lieu.0"] }], guiLai: "doan_loi", guiLaiO: "ô 9–12", khenChon: ["lan_truoc"], dapHv: ["tre_ban"] },
  dat_luu_y: { kq: "dat_luu_y", sLoi: [{ ma: "gay_ngon", viTri: "ngón 2 tay trái", chon: ["song_song.0", "vi_sao.0", "cach_tap.2", "lieu.0"] }],
    giao: "8", datLuuY: ["0"], quyTac: ["1"], khen: "tay trái nhiều nốt mà em vẫn đúng hết", dapHv: ["tre_ban"] },
  qua_bai: { kq: "qua_bai", giao: "dong", baiMoi: "contentement", khoChon: ["0"], quyTac: ["0", "1"], khenChon: ["lan_truoc"], khen: "Fa# ô 3 đã đúng, cả bài đều nhịp", dapHv: ["tre_ban"] },
};
let tong = 0;
for (const [k, form] of Object.entries(ca)) {
  const nd = noiDungS(form);
  const mau = chonCaMau({ flow: nd.flow, loiText: nd.loiText, cap: card.xung_ho.cap }, { soMinh: 1, soDung: 1 });
  const p = promptVietS(card, { kq: nd.kq, hen: 3 }, nd.text, boiCanhVietC(list, { card }), { giong: GIONG_MOI, vietTat: VIET_TAT_MOI, caMau: caMauText(mau, { banC: true }), loiThay: nd.soLoiThay > 0 });
  const r = await goiAI("vietNhap", p, { maxTokens: 3000 });
  const { bubbles: bb, buoc } = tachBuoc(docJSON(r.text).bubbles); tong += r.usd;
  const kt = kiemTra(bb, card, 3, { ban: "S", ghiChuGV: nd.tatCa, buoc });
  console.log(`\n=== ${k} · ${bb.length} bong bóng · ${nd.soLoiThay} ý có lời thầy · mẫu ${mau.map((c) => c.id).join("+")} · $${r.usd.toFixed(4)}`);
  bb.forEach((b, i) => console.log(`${i + 1}. [${TEN_BUOC[buoc[i]] || "?"}] ${b}`));
  console.log("Kiểm:", kt.filter(([ok]) => !ok).map(([, t]) => "✗ " + t).join(" | ") || "đạt hết");
}
console.log(`\nTổng $${tong.toFixed(4)}`);
