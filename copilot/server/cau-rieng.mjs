// 01/12 đêm, thầy duyệt: học viên đã được nhắc 5 lần liền mà không đáp ⇒ vẫn nhắc 5 ngày một lần nhưng bằng CÂU RIÊNG.
// Máy soạn NHÁP theo sổ giọng của thầy; CSKH đọc, sửa trong ô soạn của Pancake rồi tự bấm gửi. Máy không gửi gì.
// Soạn NGAY LÚC cần (đọc 40 tin mới nhất, chỉ đọc), nhớ nháp trong ngày để bấm lại không tốn thêm; tối đa 3 lần soạn lại mỗi người mỗi ngày.
// Không ghi nội dung tin của học viên ra file. Log Terminal chỉ ghi số đếm.
// 02/12 trưa, thầy: "gen được câu rất ok, nhưng vấn đề là đợi lâu… prefer máy luôn tự gen trước… đúng 00:00 gen hàng loạt những trường hợp máy khoanh vùng".
// ⇒ batSoanTruoc: 00:05 mỗi ngày (và bù trong giờ làm) máy soạn sẵn cho mọi người tới hạn thuộc nhóm CÂU RIÊNG hoặc CẦN XEM.
//   Nháp (chỉ CÂU MÁY VIẾT, không có tin của học viên) lưu ở data-private/nhac-tra-bai/nhap-rieng.json để qua được lần khởi động lại.
//   Nháp còn dùng tới khi hội thoại có tin mới (máy quét thấy) hoặc quá 4 ngày; khi đó soạn lại. Ngoài 01:00–07:00 (giờ quét đêm).
// 02/12 thầy chê "câu đề xuất gen đang rất ngu": câu gợi ý soạn sẵn theo TỪ KHOÁ hỏi "chị đã khoẻ hơn chưa" trong khi người ốm là CON của học viên.
// ⇒ Ca "cần xem tay" trên web cũng dùng máy soạn ở đây (b.xem): đọc tin thật, đáp đúng người, đúng chuyện. Câu soạn sẵn theo từ khoá không còn hiện cho CSKH.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { goiAI, theoHoiThoai } from "../lib/ai.mjs";
import { layTinNhan } from "./pancake.mjs";
import { laCSKH, laTinMay } from "../lib/dau-hieu-nhac.mjs";
import { danhSach } from "./nhac-tra-bai.mjs";
import { vietTruoc as vietHoiHanB } from "./hoi-han-het-han.mjs";

const P_MAU = fileURLToPath(new URL("../data-private/nhac-tra-bai/mau-cau.json", import.meta.url));
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / 864e5);
const msCua = (m) => Date.parse(String(m.utc).replace(/(\.\d+)?$/, "Z"));
const gon = (t, n) => String(t || "").replace(/\s+/g, " ").trim().slice(0, n);
const P_NHAP = fileURLToPath(new URL("../data-private/nhac-tra-bai/nhap-rieng.json", import.meta.url));
const P_DEM = fileURLToPath(new URL("../data-private/nhac-tra-bai/bo-dem.json", import.meta.url));
const GIU_NGAY = 4; // hạn nhắc là 5 ngày ⇒ nháp của vòng trước không bao giờ dùng lại
const NHO = new Map(); // conv ⇒ { ngay, luc, cau, goc, lan, ngayLan, truoc }
let CHI = { ngay: 0, usd: 0, n: 0, loi: 0 }; // phần máy tự soạn trước trong ngày
try { const j = JSON.parse(fs.readFileSync(P_NHAP)); for (const [c, v] of Object.entries(j.ds || {})) if (v?.cau && v.luc) NHO.set(c, v); if (j.chi) CHI = j.chi; } catch {}
let henLuu = null;
function luuNhap() {
  if (henLuu) return; henLuu = setTimeout(() => {
    henLuu = null; const T = ngayVN(Date.now()), ds = {};
    for (const [c, v] of NHO) { if (T - v.ngay > GIU_NGAY) NHO.delete(c); else ds[c] = v; }
    try { fs.writeFileSync(P_NHAP, JSON.stringify({ v: 1, chi: CHI, ds })); } catch {}
  }, 1500);
}
// Tin mới nhất máy quét đã thấy ở một hội thoại (bất kỳ bên nào). Đọc lại bộ đệm khi file đổi.
let demNho = { mt: 0, hoi: {} };
function tinMoiNhat(conv) {
  try { const mt = fs.statSync(P_DEM).mtimeMs; if (mt !== demNho.mt) demNho = { mt, hoi: JSON.parse(fs.readFileSync(P_DEM)).hoi || {} }; } catch {}
  const o = demNho.hoi[conv]; if (!o) return 0;
  return Math.max(o.hv || 0, o.doc || 0, o.nh?.ms || 0, o.rieng?.ms || 0, ...(o.ev || []).map((e) => e.ms || 0));
}
const XH = { chi: "chị", anh: "anh", con: "con", em: "em" };
const xungCua = (x) => x.xung || "em"; // x = một dòng của danhSach(): chữ trong hồ sơ, trống thì máy đoán
// 13/12: nháp soạn theo xưng hô cũ thì bỏ. Nháp trước 13/12 chưa ghi xưng hô ⇒ đã soạn theo chữ máy đoán.
const conDung = (cu, x, T) => !!cu && !!cu.cau && T - cu.ngay <= GIU_NGAY && tinMoiNhat(x.conv) <= cu.luc && (cu.xung || XH[x.xh] || "em") === xungCua(x);

// Mỗi lần một GÓC khác nhau, xoay theo số lần đã nhắc, để không lần nào giống lần nào.
export const GOC = [
  "hỏi thăm thật lòng dạo này thế nào, không nhắc gì tới bài",
  "nhắc lại niềm vui / lý do ban đầu khi học đàn, mời quay lại nhẹ nhàng",
  "rủ tập thật ít (5 phút, 2 ô nhạc) rồi gửi thầy nghe, không cần hoàn chỉnh",
  "hỏi có đang vướng chỗ nào trong bài (kỹ thuật, thời gian, đàn) để thầy gỡ giúp",
  "báo thầy vẫn giữ chỗ và vẫn chờ, khi nào tiện nhắn thầy một tiếng là được",
];

// Giọng: rút gọn từ sổ giọng (server/giong-sua-bai.txt, mục 1–2) cho riêng việc NHẮC, không phải sửa bài.
const GIONG = `GIỌNG THẦY MINH KHI NHẮN HỌC VIÊN (bắt buộc theo):
- Viết như một người thầy đang nhắn tin thật: ấm, gần, ngắn. 1–3 câu, tối đa 55 chữ. Không gạch đầu dòng, không chào hỏi dài dòng.
- Từ đệm hay dùng: nè, nha, nhen, hen, ha. Viết tắt vừa đủ (ko, đc), viết đủ chữ "em". Chữ đầu câu có thể không viết hoa. Tối đa 1 biểu tượng cảm xúc, có thể không dùng.
- Xưng "thầy". Gọi học viên đúng cách xưng được cho; với anh/chị thì lễ phép hơn ("dạ", "ạ").
- KHÔNG BAO GIỜ trách, không nhắc chuyện gửi chậm, không đếm số lần đã nhắc, không tạo áp lực, không doạ hết hạn.
- Không nhắc tiền, học phí, khuyến mãi, gia hạn. Không hứa điều gì thay thầy. Không bịa chi tiết: chỉ dùng điều có trong phần BỐI CẢNH.
- Không nêu chuyện riêng tư nhạy cảm (bệnh, tang, tiền bạc) trừ khi chính học viên vừa nói ở tin gần nhất; khi đó chỉ hỏi thăm, không nhắc bài.
- Không lặp ý và không lặp cách mở đầu của các câu nhắc gần đây (có liệt kê bên dưới).
- ĐỌC KỸ AI là người gặp chuyện và CHUYỆN GÌ: chính học viên, con của học viên, hay người nhà. Hỏi thăm đúng người đó, gọi đúng vai (bé, con, mẹ, ba…). Tuyệt đối không tự suy ra học viên bị ốm khi người ốm là con hoặc người nhà.
- Học viên đã nêu lý do cụ thể (con ốm, đi công tác tới thứ mấy, xin dời tới ngày nào) thì câu phải cho thấy thầy đã đọc và nhớ đúng lý do đó. Không hỏi lại điều học viên đã nói rõ.
- Mốc học viên tự hẹn đã qua thì hỏi nhẹ tình hình, không nhắc lại lời hẹn như bắt lỗi.`;

function docMau() { try { return JSON.parse(fs.readFileSync(P_MAU)); } catch { return {}; } }
function luuMau(s, ds) {
  if (!/^(nt|nat|ng|nag|te)$/.test(String(s)) || !Array.isArray(ds)) return;
  const m = docMau(); m[s] = ds.map((t) => gon(t, 400)).filter(Boolean).slice(0, 4);
  try { fs.writeFileSync(P_MAU, JSON.stringify(m)); } catch {}
}

export async function soanRieng(b, log) {
  const conv = String(b?.conv || ""); if (!/^\d+_\d+$/.test(conv)) return { loi: "Thiếu hội thoại." };
  const r0 = danhSach(), x = r0.ds.find((y) => y.conv === conv); if (!x) return { loi: "Hội thoại này không trong danh sách nhắc." };
  if (b.mau && x.cau?.s) luuMau(x.cau.s, b.mau); // Trợ lý gửi kèm vài câu mẫu của dãy (đọc từ Pancake) làm ví dụ giọng
  const T = r0.ngay, cu = NHO.get(conv), dung = conDung(cu, x, T), xung = xungCua(x), lanNay = cu && cu.ngayLan === T ? cu.lan : 0;
  if (dung && !b.lai) return { ok: true, cau: cu.cau, goc: cu.goc, nho: true };
  if (b.san) return { ok: true, cau: "", chua: true }; // chỉ hỏi nháp có sẵn, không soạn mới
  if (dung && lanNay >= 3) return { ok: true, cau: cu.cau, goc: cu.goc, nho: true, canh: "Hôm nay đã soạn lại 3 lần cho người này." };
  let list; try { ({ list } = await layTinNhan(conv, 40)); } catch { return { loi: "Chưa đọc được tin trên Pancake, thử lại." }; }
  const tin = list.slice(-40).map((m) => ({ ai: m.vai === "hv" ? "HV" : laTinMay(m.nguoi) ? "MÁY" : laCSKH(m.nguoi) ? "CSKH" : "GV", n: T - ngayVN(msCua(m)), t: gon(m.text, 260), clip: !!m.clip, anh: !!m.anh }));
  const hv = tin.filter((m) => m.ai === "HV"), cuoiHV = hv.at(-1), iCuoi = cuoiHV ? tin.lastIndexOf(cuoiHV) : -1;
  const sauHV = tin.slice(iCuoi + 1).filter((m) => m.t.length > 15); // các tin nhân viên gửi từ lần cuối học viên nhắn (đa số là câu nhắc)
  const gvSua = tin.slice(0, iCuoi + 1).filter((m) => m.ai === "GV" && m.t.length > 30).at(-1) || tin.slice(iCuoi + 1).find((m) => m.ai === "GV" && m.t.length > 60 && m.n >= (cuoiHV?.n ?? 0) - 2);
  // Ca cần xem tay (web gửi b.xem): máy đã thấy dấu hiệu theo từ khoá ⇒ góc viết là ĐÁP ĐÚNG chuyện học viên vừa nói, không xoay góc chung chung.
  const dauHieu = (x.dh || []).filter((d) => d.ma !== "nhac_lien").map((d) => `${d.nhan}${d.n ? ` (${d.n} ngày trước)` : ""}`);
  const lan = lanNay + 1;
  const goc = dauHieu.length // có dấu hiệu thì LUÔN viết theo chuyện học viên đã nói, dù ai gọi (web, Trợ lý, máy soạn trước)
    ? "đáp đúng điều học viên đã nói trong các tin gần nhất: hỏi thăm đúng người, đúng chuyện; chuyện buồn hoặc nặng thì chỉ hỏi thăm, không nhắc bài; chuyện bận hay hẹn gửi bài thì hỏi nhẹ tình hình rồi mời gửi khi tiện"
    : GOC[((x.lien || 0) + lan - 1) % GOC.length];
  const mau = (docMau()[x.cau?.s] || []).slice(0, 3);
  const prompt = `Bạn viết hộ Thầy Minh (lớp piano online) MỘT tin nhắn riêng gửi một học viên đã lâu không gửi bài.

${GIONG}

BỐI CẢNH (chỉ để hiểu, không chép lại):
- Cách xưng: thầy – ${xung}.${x.xungHS ? ` Đây là cách gọi đã chốt trong hồ sơ: luôn gọi học viên là "${xung}", giữ đúng chữ, không đổi sang cách gọi khác dù các tin dưới đây gọi khác, không ghép thêm tên khác. Không suy ra tuổi hay tệp học viên từ cách gọi.` : ""}
- Học viên im lặng ${x.im} ngày. ${cuoiHV ? `Lần cuối học viên nhắn cách đây ${cuoiHV.n} ngày.` : "Chưa thấy học viên nhắn trong 40 tin gần nhất."}
${dauHieu.length ? `- Dấu hiệu máy bắt theo từ khoá (CÓ THỂ SAI người, sai chuyện; phải đọc tin gốc bên dưới để hiểu đúng): ${dauHieu.join("; ")}\n` : ""}- ${dauHieu.length ? "Năm" : "Ba"} tin gần nhất của học viên: ${hv.slice(dauHieu.length ? -5 : -3).map((m) => `"${m.t || (m.clip ? "(gửi clip bài tập)" : m.anh ? "(gửi ảnh)" : "(biểu tượng)")}"`).join(" | ") || "(không có)"}
- Lời thầy sửa bài gần nhất (để biết đang học tới đâu): ${gvSua ? `"${gon(gvSua.t, 320)}"` : "(không thấy)"}
- Các câu đã gửi từ đó tới nay mà học viên chưa đáp (KHÔNG được lặp ý, lặp cách mở): ${sauHV.slice(-4).map((m) => `"${gon(m.t, 200)}"`).join(" | ") || "(không có)"}
${mau.length ? `- Vài câu mẫu thường ngày của lớp (chỉ để bắt giọng, không chép): ${mau.map((t) => `"${gon(t, 220)}"`).join(" | ")}` : ""}

GÓC LẦN NÀY: ${goc}.

Trả về DUY NHẤT JSON: {"cau":"<tin nhắn>"}`;
  let r; try { r = await theoHoiThoai(conv, () => goiAI("vietNhap", prompt, { maxTokens: 500, choGiay: 60 })); }
  catch (e) { return { loi: "Máy chưa soạn được: " + gon(e?.message || e, 120) }; }
  let cau = ""; try { cau = String(JSON.parse(String(r.text).replace(/^```(json)?|```$/g, "").trim()).cau || ""); } catch { cau = String(r.text || "").replace(/^\s*\{?\s*"?cau"?\s*:\s*"?|"?\s*\}?\s*$/g, ""); }
  cau = cau.replace(/\s+\n/g, "\n").trim().slice(0, 600);
  if (cau.length < 12) return { loi: "Máy soạn chưa ra câu, bấm Soạn lại." };
  NHO.set(conv, { ngay: T, luc: Date.now(), cau, goc, lan, ngayLan: T, xung, ...(b.truoc ? { truoc: true } : {}) }); luuNhap();
  log?.(`nhắc trả bài: máy soạn 1 câu riêng${dauHieu.length ? " cho ca cần xem" : ""} (lần ${lan}) · $${(r.usd || 0).toFixed(4)}`);
  return { ok: true, cau, goc, usd: r.usd || 0 };
}

// ===== SOẠN TRƯỚC HÀNG LOẠT =====
const TRAN_NGAY = 3; // USD/ngày cho riêng phần soạn trước (mỗi câu ~$0.003)
const canSoan = (x) => (x.nhom === "ton" || x.nhom === "nay") && (x.cr || (x.dh || []).some((d) => d.ma !== "nhac_lien") || (x.gianGC || []).length > 0);
let dangChay = false;
const HONG = new Map(); // conv ⇒ { ngay, n }: soạn hỏng 2 lần trong ngày thì thôi, để người bấm Máy soạn
export function demSoanTruoc() {
  const r = danhSach(), can = r.ds.filter(canSoan);
  return { can: can.length, san: can.filter((x) => conDung(NHO.get(x.conv), x, r.ngay)).length, chi: CHI };
}
export async function soanTruoc(log, { toiDa = 600 } = {}) {
  if (dangChay) return { ban: true }; dangChay = true;
  let xong = 0, loi = 0, usd = 0, dung = "";
  try {
    const r = danhSach(), T = r.ngay; if (CHI.ngay !== T) CHI = { ngay: T, usd: 0, n: 0, loi: 0 };
    const thu = { nay: 0, ton: 1 };
    // hôm nay trước, rồi tồn, rồi phần dồn từ đợt nghỉ (làm dần nên để sau)
    const hang = r.ds.filter((x) => canSoan(x) && !conDung(NHO.get(x.conv), x, T) && !(HONG.get(x.conv)?.ngay === T && HONG.get(x.conv).n >= 2)).sort((a, b) => (a.don ? 2 : thu[a.nhom]) - (b.don ? 2 : thu[b.nhom])).slice(0, toiDa);
    const tho = async () => {
      while (hang.length && !dung) {
        const gio = new Date(Date.now() + 7 * 3600e3).getUTCHours(); if (gio >= 1 && gio < 7) { dung = "tới giờ quét đêm"; break; }
        if (CHI.usd >= TRAN_NGAY) { dung = `chạm trần $${TRAN_NGAY}/ngày của phần soạn trước`; break; }
        const x = hang.shift(), k = await soanRieng({ conv: x.conv, soan: 1, truoc: 1 });
        if (k.loi) { loi++; CHI.loi++; HONG.set(x.conv, { ngay: T, n: (HONG.get(x.conv)?.ngay === T ? HONG.get(x.conv).n : 0) + 1 }); if (/giới hạn chi hôm nay/.test(k.loi)) dung = "chạm trần chi AI trong ngày"; }
        else if (!k.nho) { xong++; usd += k.usd || 0; CHI.n++; CHI.usd += k.usd || 0; luuNhap(); }
        await new Promise((ok) => setTimeout(ok, 800));
      }
    };
    await Promise.all([tho(), tho(), tho()]);
    // 11/12 "một lượt đọc, nhiều việc": cùng lượt này viết luôn đoạn hỏi han cho nhắc hết hạn nhánh B (không có vòng quét riêng).
    if (!dung) await vietHoiHanB(log);
    if (xong || loi || dung) log?.(`nhắc trả bài: soạn trước ${xong} câu${loi ? `, ${loi} chưa soạn được` : ""}${hang.length ? `, còn ${hang.length}` : ""} · $${usd.toFixed(3)}${dung ? ` · dừng: ${dung}` : ""}`);
  } catch (e) { log?.("nhắc trả bài: soạn trước hỏng: " + gon(e?.message || e, 100)); }
  dangChay = false; return { xong, loi, usd, dung };
}
// 00:05 mỗi ngày soạn cho danh sách của ngày mới; trong giờ làm (07:00–22:30) 10 phút một lần soạn bù người mới tới hạn / nháp vừa hết dùng.
export function batSoanTruoc(log) {
  const luot = () => { const d = new Date(Date.now() + 7 * 3600e3), p = d.getUTCHours() * 60 + d.getUTCMinutes(); if ((p >= 5 && p < 60) || (p >= 420 && p < 1350)) soanTruoc(log); };
  setTimeout(luot, 120e3); setInterval(luot, 600e3);
  log?.("nhắc trả bài: máy soạn trước câu riêng (00:05 mỗi ngày + bù trong giờ làm; chỉ đọc Pancake, không gửi gì)");
}
