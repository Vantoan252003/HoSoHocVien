// THƯỚC ĐO MỨC LẶP của bản "Sửa bài" (DL-045): cùng MỘT phương án cho 5 học viên BỊA khác nhau, xem các nháp giống nhau tới đâu.
// Chạy từ thư mục copilot (có gọi AI thật, 5 lượt lần lượt, khoảng 2–3 phút, tốn chừng $0.1):
//   node scripts/so-thuoc/do-lap.mjs              → theo cấu hình máy (biến thể của kho bật / tắt theo data-private/cau-hinh.json)
//   node scripts/so-thuoc/do-lap.mjs bien-the     → ép BẬT biến thể (đo trước khi quản lý bật)
//   node scripts/so-thuoc/do-lap.mjs that         → ép TẮT biến thể (chỉ câu thật)
//   thêm than | lich_su | cang                     → ép giọng (mặc định: AI tự xét qua tin nhắn bịa)
//   thêm khen=nhip_deu,tay_dep                    → coi như GV bấm các điểm tốt đó (mặc định: GV không bấm điểm tốt nào)
//   thêm nho-dung                                 → đối chứng: chỉ nhớ câu nằm trong nháp (mặc định như máy chủ: nhớ mọi câu đã đưa cho AI).
//                                                    Đo 02/12, mỗi kiểu 3 lần: nhớ hết 18–23%, chỉ nhớ câu trong nháp 20–30%.
//   thêm xem                                      → in cả 5 nháp, đánh dấu ≈ ở bong bóng bị tính là lặp
// Cách tính: một bong bóng bị coi là "lặp" khi nó có một cụm 5 từ liền (không chứa con số, không chứa chữ GV tự gõ ở ô vị trí) trùng với nháp của học viên KHÁC.
// Mốc so (đo 02/12 trên lời thầy thật, cùng cách tính): Thầy Minh 2%, thầy Tuấn Vinh 8%, thầy Dũng 25%. Mục tiêu của tool: dưới 25%.
// Không đọc, không ghi dữ liệu học viên thật; không đụng sổ nhớ câu đã dùng của máy (lượt đo có sổ nhớ riêng trong bộ nhớ).
import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("../../", import.meta.url)).replace(/\/$/, "");
const { goiAI } = await import(R + "/lib/ai.mjs");
const { docJSON, tachBuoc, kiemTra } = await import(R + "/server/prompts.mjs");
const { chuanBiT, TEN_MUC } = await import(R + "/server/sua-bai-t.mjs");
const { batBienThe, thongKeKho } = await import(R + "/server/kho-cau.mjs");
const { nhoRong, luatTranh, capNhatNho, cauTrongNhap } = await import(R + "/server/nho-cau.mjs");
const thamSo = process.argv.slice(2);
const bienThe = thamSo.includes("bien-the") ? true : thamSo.includes("that") ? false : batBienThe();
const giongEp = thamSo.find((x) => TEN_MUC[x]) || "";
const NHO_HET = !thamSo.includes("nho-dung"); // mặc định như máy chủ: nhớ MỌI câu đã đưa cho AI; "nho-dung" = đối chứng, chỉ nhớ câu nằm trong nháp

const m = (t, vai, text, clip = false) => ({ t, vai, text, clip });
const truoc = (bai) => [m("24/11/2026 21:10", "hv", "", true), m("24/11/2026 21:11", "hv", "em gửi 8 ô đầu ạ"), m("25/11/2026 10:02", "gv", `8 ô đầu ổn rồi nè, mình tập tiếp tới ô 12 bài ${bai} nha`), m("25/11/2026 10:04", "gv", "T6 gửi thầy nhen")];
const HV = [ // 5 học viên bịa: khác bài, khác xưng hô, khác điều vừa nhắn
  { cap: "em – thầy", tep: "Nữ trẻ", bai: "BERCEUSE: ô 1–12", nhan: "dạ em gửi trễ ạ, tuần này em bận quá chỉ tập được chút xíu" },
  { cap: "em – thầy", tep: "Nam trẻ", bai: "AU CLAIR DE LA LUNE: ô 1–12", nhan: "em gửi bài ạ" },
  { cap: "chị – thầy", tep: "Nữ trung niên", bai: "CONTENTEMENT: ô 1–12", nhan: "Chị gửi thầy xem giúp, đoạn sau chị thấy hơi khó" },
  { cap: "em – thầy", tep: "Nữ trẻ", bai: "JE COMMENCE: ô 1–12", nhan: "" },
  { cap: "em – thầy", tep: "Nam trẻ", bai: "PASSACAGLIA - HANDEL: ô 1–12", nhan: "thầy ơi em tập 3 ngày rồi nè, thầy xem giúp em với" },
];
const khenBam = (thamSo.find((x) => x.startsWith("khen=")) || "").slice(5).split(",").filter(Boolean); // vd khen=nhip_deu,tay_dep (DL-048)
const form = { kq: "con_loi", sLoi: [{ ma: "khung", viTri: "ô 9–12, chỗ chuyển tay trái" }], hen: 3, giong: giongEp, khenChon: khenBam };

const nho = nhoRong(); // sổ nhớ riêng của lượt đo (không đụng sổ thật): câu vào nháp của một học viên thì nghỉ 5 học viên, như máy chủ (DL-046)
async function viet(hv, i) {
  const card = { xung_ho: { cap: hv.cap, tep: hv.tep }, dang_tap: { bai: hv.bai, so_ngay: 6, so_phien: 2 }, loi_cu: [] };
  const list = [...truoc(hv.bai.split(":")[0]), m("30/11/2026 22:40", "hv", "", true), ...(hv.nhan ? [m("30/11/2026 22:41", "hv", hv.nhan)] : [])];
  const { prompt, nd, mau, giong, daDua } = chuanBiT(form, { card, list, bienThe, hv: "hv" + i, nho: luatTranh(nho, "hv" + i) });
  let r; for (let lan = 0; ; lan++) { try { r = await goiAI("vietNhap", prompt, { maxTokens: 3500, choGiay: 90 }); break; } catch (e) { if (lan >= 1) throw e; } } // gọi lần lượt: gọi 5 lượt cùng lúc thì bên bán AI trả lời quá chậm
  const j = docJSON(r.text), { bubbles, buoc } = tachBuoc(j.bubbles);
  const trongNhap = cauTrongNhap(daDua, bubbles); capNhatNho(nho, "hv" + i, NHO_HET ? daDua : trongNhap); soNho.push(trongNhap.length);
  const muc = giong.muc === "tu_xet" ? (TEN_MUC[j.muc_than] ? j.muc_than : "lich_su") : giong.muc;
  const kt = kiemTra(bubbles, card, 3, { ban: "T", ghiChuGV: nd.tatCa, buoc, loiCu: [], coKhen: nd.coKhen, giong: muc }).filter(([ok]) => !ok).map(([, t]) => t);
  khenCua.push(bubbles.filter((_, k) => buoc[k] === "khen"));
  return { i, bubbles, usd: r.usd, mau: mau.map((c) => c.id), kt, muc };
}
const soNho = [], khenCua = [], kq = []; for (const [i, hv] of HV.entries()) kq.push(await viet(hv, i));

// Chữ GV tự gõ ở ô vị trí ("chỗ chuyển tay trái") giống nhau ở cả 5 nháp vì lượt đo dùng chung một phương án: đó là lời GV, không phải câu của tool,
// nên che đi trước khi so (thay bằng dấu có số, cụm nào chạm vào thì không tính, như các cụm chứa con số).
const GV_GO = form.sLoi.flatMap((x) => String(x.viTri || "").toLowerCase().split(/[,;]/).map((y) => y.trim()).filter((y) => y.split(" ").length >= 3));
const che = (s) => GV_GO.reduce((a, g) => a.split(g).join(" gv0 "), s.toLowerCase());
const tu = (s) => che(s).replace(/[^\p{L}\p{N}#]+/gu, " ").trim().split(" ");
const gram = (s, n = 5) => { const w = tu(s), o = new Set(); for (let i = 0; i + n <= w.length; i++) { const g = w.slice(i, i + n).join(" "); if (!/\d/.test(g)) o.add(g); } return o; };
const G = kq.map((d) => d.bubbles.map((b) => gram(b)));
let trung = 0, tong = 0; const lapO = [];
for (let a = 0; a < kq.length; a++) for (const [bi, ga] of G[a].entries()) { tong++; const khac = G.filter((_, j2) => j2 !== a).flat(); if ([...ga].some((g) => khac.some((gb) => gb.has(g)))) { trung++; lapO.push(`${a + 1}.${bi + 1}`); } }
const dem = new Map();
for (const d of G) for (const g of new Set(d.flatMap((x) => [...x]))) dem.set(g, (dem.get(g) || 0) + 1);
const lap4 = [...dem.entries()].filter(([, c]) => c >= 4).map(([g]) => g), tk = thongKeKho();
const pt = Math.round((100 * trung) / tong);
// Câu mở và câu kết giờ chỉ theo câu thật của thầy (không biến thể), nên tách riêng: phần "thân bài" là mọi bong bóng trừ bong bóng đầu và cuối.
const laDauCuoi = (o) => { const [a, k] = o.split(".").map(Number); return k === 1 || k === kq[a - 1].bubbles.length; };
const trungThan = lapO.filter((o) => !laDauCuoi(o)).length, tongThan = tong - 2 * kq.length, ptThan = Math.round((100 * trungThan) / tongThan);
console.log(`=== ĐO MỨC LẶP · 5 học viên bịa, cùng phương án "còn lỗi · khựng ô 9–12 chỗ chuyển tay trái" · biến thể của kho: ${bienThe ? "BẬT" : "tắt"}${NHO_HET ? "" : " · đối chứng: chỉ nhớ câu nằm trong nháp"}${giongEp ? ` · ép giọng ${TEN_MUC[giongEp]}` : ""}`);
console.log(`Kho câu: ${Object.entries(tk).map(([k, v]) => `${k} ${k === "dong" ? `${v.dong} dòng/${v.bien_the} biến thể` : `${v.that} thật + ${v.bien_the} biến thể`}`).join(" · ")}`);
console.log(`Bong bóng có cụm 5 từ trùng với nháp của học viên khác: ${trung}/${tong} (${pt}%) · mục tiêu dưới 25% → ${pt < 25 ? "ĐẠT" : "CHƯA ĐẠT"}`);
console.log(`  · riêng thân bài (bỏ câu mở và câu kết): ${trungThan}/${tongThan} (${ptThan}%) · câu mở + câu kết: ${trung - trungThan}/${2 * kq.length}`);
console.log(`Cụm 5 từ xuất hiện ở từ 4/5 nháp: ${lap4.length}${lap4.length ? " · " + lap4.slice(0, 6).map((g) => `“${g}”`).join(", ") : ""}`);
console.log(`Câu mở của 5 nháp:`); kq.forEach((d) => console.log(`  ${d.i + 1}. ${d.bubbles[0]}`));
console.log(`Câu kết của 5 nháp:`); kq.forEach((d) => console.log(`  ${d.i + 1}. ${d.bubbles.at(-1)}`));
console.log(`Số bong bóng: ${kq.map((d) => d.bubbles.length).join(", ")} · giọng: ${kq.map((d) => TEN_MUC[d.muc]).join(", ")} · ca mẫu: ${kq.map((d) => d.mau.join("+")).join(" | ")} · tổng $${kq.reduce((s, d) => s + d.usd, 0).toFixed(3)}`);
console.log(`Số câu của kho thật sự nằm trong từng nháp: ${soNho.join(", ")}`);
// DL-047: nháp nào nói học viên "bận / gửi trễ" trong khi học viên bịa đó không hề nhắn vậy (AI tự gán hoàn cảnh)
const HC = /(^|[^\p{L}])(bận|trễ|muộn)(?![\p{L}])/iu, ganNham = kq.filter((d) => !HC.test(HV[d.i].nhan) && d.bubbles.some((b) => HC.test(b))).map((d) => d.i + 1);
console.log(`Nháp tự gán hoàn cảnh "bận / gửi trễ" cho học viên không nói vậy: ${ganNham.length ? "nháp " + ganNham.join(", ") : "không có"}`);
console.log(`Bước Khen của 5 nháp${khenBam.length ? ` (GV bấm: ${khenBam.join(", ")})` : " (GV không bấm điểm tốt nào)"}:`); khenCua.forEach((b, i) => console.log(`  ${i + 1}. ${b.length ? b.join(" / ") : "(không có bước Khen)"}`));
console.log(`Phần kiểm chưa đạt: ${kq.map((d) => (d.kt.length ? d.kt.join("; ") : "đạt")).join(" | ")}`);
if (thamSo.includes("xem")) kq.forEach((d) => console.log(`\n--- Nháp ${d.i + 1} (${HV[d.i].cap}, ${HV[d.i].bai})\n` + d.bubbles.map((b, k) => `${lapO.includes(`${d.i + 1}.${k + 1}`) ? "≈" : " "} ${b}`).join("\n")));
