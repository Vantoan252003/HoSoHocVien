// 11/12/2026 thầy: nhắc hết hạn NHÁNH B (học viên đã có khoá mới chưa kích hoạt, mà không trả bài) ⇒ đoạn hỏi han phải MAY ĐO theo tình huống
// (học viên không trả bài có khi vì chuyện đã kể từ trước, như đau ốm, mà câu nhắc chung không nhớ). Nhánh A giữ câu cố định.
// Chủ trương kỹ thuật "MỘT LƯỢT ĐỌC, NHIỀU VIỆC" (thầy duyệt 11/12): KHÔNG có lượt quét riêng. Việc này chạy trong lượt soạn trước câu riêng
// của nhắc trả bài (cau-rieng.mjs: 00:05 + bù trong giờ làm). Khi có kho tin chung thì lấy tin từ kho tin.
// Bối cảnh đưa AI: khối Cần lưu ý ĐÃ LƯU (không gọi AI lại) + 40 tin gần nhất + vài con số. AI chỉ viết ĐOẠN HỎI HAN;
// đoạn đầu phím tắt /nhac1B… và đoạn "còn 1 khoá chưa kích hoạt, khoan kích hoạt" là chữ cố định (viec-cskh.mjs).
// Nháp lưu ở data-private/nhac-het-han/hoi-han.json (chỉ câu máy viết, không lưu tin học viên). Log chỉ ghi số đếm. Không gửi gì.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { goiAI, theoHoiThoai } from "../lib/ai.mjs";
import { layTinNhan } from "./pancake.mjs";
import { laCSKH, laTinMay } from "../lib/dau-hieu-nhac.mjs";
import { viecCSKH, boDem, hoiHanCua, P_HOI_HAN as P_NHAP } from "./viec-cskh.mjs";
import { xungHoSo } from "../lib/xung-ho.mjs";
import { docLuuY, docKho, docKhoCu } from "./lich-su-cu.mjs";

const D = new URL("../data-private/nhac-het-han/", import.meta.url);
const P_MAU = fileURLToPath(new URL("../data-private/ref-cu-cai-trang/mau-giong.json", import.meta.url));
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / 864e5);
const msCua = (m) => Date.parse(String(m.utc).replace(/(\.\d+)?Z?$/, "Z"));
const gon = (t, n) => String(t || "").replace(/\s+/g, " ").trim().slice(0, n);
const TRAN_NGAY = 1; // USD/ngày cho riêng việc này (~1 ca mỗi tuần, mỗi đoạn ~$0.005)

function docNhap() { try { return JSON.parse(fs.readFileSync(P_NHAP)); } catch { return { ds: {}, chi: { ngay: 0, usd: 0 } }; } }
function luuNhap(j) { fs.mkdirSync(fileURLToPath(D), { recursive: true }); fs.writeFileSync(P_NHAP, JSON.stringify(j)); }

// Ca cần viết: việc nhắc lần 1 hôm nay hoặc ngày mai (viết trước 1 ngày), học viên đã có khoá mới chưa kích hoạt, máy chọn nhánh B.
export function canViet(luc = Date.now()) {
  const out = new Map();
  for (const l of [luc, luc + 864e5]) {
    const r = viecCSKH(l); if (!r.ds) continue;
    for (const v of r.ds) if (v.loai === "l1" && !v.xong && v.conv && v.kmd === "B" && v.kieu?.[1]?.buoc?.[0]?.doan) out.set(v.id, v);
  }
  return [...out.values()];
}

const GIONG = `GIỌNG THẦY MINH (bắt buộc theo):
- Như một người thầy nhắn tin thật: ấm, gần, ngắn. 1–3 câu, tối đa 60 chữ. Không gạch đầu dòng, không chào (đoạn trước đã chào).
- Từ đệm: nè, nha, nhen, hen, ha. Xưng "thầy". Gọi học viên đúng cách xưng được cho; với anh/chị thì lễ phép hơn ("dạ", "ạ").
- KHÔNG trách, không đếm số lần đã nhắc, không nhắc chuyện gửi chậm, không tạo áp lực.
- KHÔNG nhắc khoá mới, kích hoạt, học phí, hạn, gia hạn: đoạn sau của tin đã nói việc đó.
- Không bịa: chỉ dùng điều có trong BỐI CẢNH.
- ĐỌC KỸ AI gặp chuyện gì: chính học viên, con, hay người nhà. Hỏi thăm đúng người, đúng chuyện.`;

export async function vietMot(v, { T = ngayVN(Date.now()) } = {}) {
  const conv = v.conv, dm = boDem(conv), hs = xungHoSo(v.ma), x = hs || dm.xh || "em"; // 13/12: chữ trong hồ sơ trước
  let list; try { ({ list } = await layTinNhan(conv, 40)); } catch { return { loi: "Chưa đọc được tin trên Pancake." }; }
  const tin = list.slice(-40).map((m) => ({ ai: m.vai === "hv" ? "HV" : laTinMay(m.nguoi) ? "MÁY" : laCSKH(m.nguoi) ? "CSKH" : "GV", n: T - ngayVN(msCua(m)), t: gon(m.text, 260), clip: !!m.clip }));
  const hv = tin.filter((m) => m.ai === "HV"), cuoiHV = hv.at(-1), iCuoi = cuoiHV ? tin.lastIndexOf(cuoiHV) : -1;
  const sauHV = tin.slice(iCuoi + 1).filter((m) => m.ai !== "HV" && m.t.length > 15);
  const clipCuoi = [...tin].reverse().find((m) => m.ai === "HV" && m.clip);
  // Cần lưu ý: bản đã tóm (kho) + phần quét gần (luu-y). Chỉ đọc file, không gọi AI.
  const kho = docKho(conv) ?? docKhoCu(conv), gan = docLuuY(conv);
  const ly = [...(kho?.suCo || []), ...(gan?.ds || [])].slice(-12)
    .map((s) => `- ${s.ngay} · ${s.loai} · ${gon(s.tom_tat, 200)}${s.cach_xu_ly ? ` · đã đáp: ${gon(s.cach_xu_ly, 120)}` : ""}${(s.tinh_trang ?? s.trang_thai) ? ` · ${s.tinh_trang ?? s.trang_thai}` : ""}`);
  let mau = []; try { mau = (JSON.parse(fs.readFileSync(P_MAU)).doan || []).slice(0, 6); } catch {}
  const dau = (v.kieu[1].buoc[0].sc || "").startsWith("nhac1B") ? "Hi em! Những tháng vừa qua, thầy rất tiếc rằng đã không nhận đc clip trả bài nào từ mình 😞 . Còn 1 tuần nữa là đến ngày kết thúc khoá học hiện tại của mình mất." : "";
  const prompt = `Bạn viết hộ Thầy Minh (lớp piano online) MỘT ĐOẠN nằm giữa tin nhắc hết hạn khoá học, gửi một học viên lâu rồi không gửi bài.

Tin gồm 3 đoạn:
1. (có sẵn) ${dau}
2. (BẠN VIẾT) hỏi han đúng tình huống của học viên này.
3. (có sẵn) báo học viên còn 1 khoá chưa kích hoạt, khuyên khoan kích hoạt khi chưa sắp xếp tập và trả bài được.

${GIONG}

CÁCH VIẾT ĐOẠN 2:
- Học viên ĐÃ kể lý do (ốm, mổ, con ốm, bận, đi xa, đàn hỏng…): KHÔNG hỏi lại lý do; cho thấy thầy nhớ chuyện đó và hỏi thăm đúng chuyện (đã đỡ chưa, đã xong chưa).
- Chuyện đó "Đã qua" hoặc đã lâu: hỏi nhẹ giờ mọi thứ ổn hơn chưa, tay có tập lại được chưa.
- Chưa có thông tin gì: hỏi nhẹ dạo này thế nào, đang vướng gì mà chưa gửi bài được, mời kể thầy nghe.
- Học viên im qua nhiều lần nhắc: mở lời thật nhẹ, không nhắc chuyện im lặng.
- Chuyện buồn nặng (tang, bệnh nặng): chỉ hỏi thăm, không nhắc tới bài.

BỐI CẢNH (chỉ để hiểu, không chép lại):
- Cách xưng: thầy – ${x}.${hs ? ` Đây là cách gọi đã chốt trong hồ sơ: luôn gọi học viên là "${x}", giữ đúng chữ, không đổi sang cách gọi khác dù các tin dưới đây gọi khác, không ghép thêm tên khác. Không suy ra tuổi hay tệp học viên từ cách gọi.` : ""}
- ${cuoiHV ? `Học viên nhắn lần cuối cách đây ${cuoiHV.n} ngày.` : "Không thấy học viên nhắn trong 40 tin gần nhất."} ${clipCuoi ? `Clip trả bài gần nhất cách đây ${clipCuoi.n} ngày.` : "Không thấy clip trả bài trong 40 tin gần nhất."}
- Số tin nhân viên gửi từ lần cuối học viên nhắn: ${sauHV.length}.
- CẦN LƯU Ý (máy đã ghi từ trước, chuyện của học viên):
${ly.length ? ly.join("\n") : "- (không có)"}
- Năm tin gần nhất của học viên: ${hv.slice(-5).map((m) => `"${m.t || (m.clip ? "[clip]" : "[ảnh/tệp]")}" (${m.n} ngày trước)`).join(" | ") || "(không có)"}
- Các tin nhân viên gửi sau đó (không lặp ý, không lặp cách mở): ${sauHV.slice(-4).map((m) => `"${gon(m.t, 200)}"`).join(" | ") || "(không có)"}
${mau.length ? `- Vài đoạn CSKH từng viết cho ca như vầy (chỉ để bắt giọng, không chép): ${mau.map((t) => `"${gon(t, 260)}"`).join(" | ")}` : ""}

Trả về DUY NHẤT JSON: {"doan":"<đoạn 2>"}`;
  let r; try { r = await theoHoiThoai(conv, () => goiAI("vietNhap", prompt, { maxTokens: 500, choGiay: 60 })); }
  catch (e) { return { loi: "Máy chưa viết được: " + gon(e?.message || e, 120) }; }
  let doan = ""; try { doan = String(JSON.parse(String(r.text).replace(/^```(json)?|```$/g, "").trim()).doan || ""); } catch { doan = String(r.text || "").replace(/^\s*\{?\s*"?doan"?\s*:\s*"?|"?\s*\}?\s*$/g, ""); }
  doan = doan.replace(/\s+\n/g, "\n").trim().slice(0, 500);
  if (doan.length < 12) return { loi: "Máy viết chưa ra đoạn." };
  const j = docNhap(); j.ds[v.id] = { ngay: T, luc: Date.now(), doan, xh: x, usd: r.usd || 0 }; luuNhap(j);
  return { ok: true, doan, usd: r.usd || 0 };
}

// Gọi từ lượt soạn trước của nhắc trả bài (cau-rieng.mjs), không có vòng hẹn giờ riêng.
let dang = false;
export async function vietTruoc(log) {
  if (dang) return; dang = true;
  try {
    const T = ngayVN(Date.now()), j = docNhap(); if (j.chi?.ngay !== T) j.chi = { ngay: T, usd: 0 };
    for (const [id, x] of Object.entries(j.ds)) if (T - x.ngay > 7) delete j.ds[id];
    luuNhap(j);
    let xong = 0, loi = 0, usd = 0;
    for (const v of canViet()) {
      if (hoiHanCua(v.id, v.conv, T, xungHoSo(v.ma))) continue;
      if (docNhap().chi.usd >= TRAN_NGAY) { log?.(`nhắc hết hạn nhánh B: chạm trần $${TRAN_NGAY}/ngày`); break; }
      const k = await vietMot(v, { T });
      if (k.loi) loi++; else { xong++; usd += k.usd; const j2 = docNhap(); j2.chi = { ngay: T, usd: (j2.chi?.ngay === T ? j2.chi.usd : 0) + k.usd }; luuNhap(j2); }
    }
    if (xong || loi) log?.(`nhắc hết hạn nhánh B: máy viết ${xong} đoạn hỏi han${loi ? `, ${loi} chưa viết được` : ""} · $${usd.toFixed(4)}`);
  } catch (e) { log?.("nhắc hết hạn nhánh B: hỏng: " + gon(e?.message || e, 100)); }
  dang = false;
}
