// 14/12/2026 thầy: "bảng đánh giá tiến độ, ông cho nó đi theo framework hiện tại đi… Cái phần Assessment details tôi muốn giữ lại y format như vậy luôn, có thì đánh dấu tick."
// Khung phiếu cuối khoá lần 10 + phần Assessment details y mẫu 1A/1B/1C của thầy. Máy chủ gọi qua phieu-khung-may.mjs.
// Nguyên tắc: AI chỉ ĐỌC và TRÍCH lời giáo viên; mã máy quyết tick. Không có câu nguyên văn của GV thì ô để trống.
//   1. Mỗi ý AI nêu phải kèm mã tin + câu trích. Câu trích không nằm đúng trong tin đó ⇒ bỏ.
//   2. Câu trích phải có chữ thuộc đúng ô đó (TU). "Cổ tay nhún" không được tính là "cổ tay thấp".
//   3. Phải có lời GV công nhận, và từ ngày đó về sau không còn lời nhắc sửa nào về ô đó ⇒ mới tick.
//      Riêng cao độ, nhịp, tốc độ: lời nhắc nằm trong một bài mà sau đó GV đã cho qua thì coi là đã sửa xong. Vẫn phải có lời công nhận mới tick.
//   4. Bài chỉ được ghi khi tên bài (hay số trang) có thật trong hội thoại, hoặc nằm sát bài có tên. Không đoán bài.
//   5. Căn cứ ghi ra file riêng, không in lên phiếu.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const doc = (t) => fs.readFileSync(fileURLToPath(new URL(t, import.meta.url)), "utf8");
export const MAU = JSON.parse(doc("./mau-danh-gia.json"));
const CSS = doc("./kieu.css");
const GT = JSON.parse(fs.readFileSync(new URL("../data/giao-trinh/nlcb-7.json", import.meta.url)));
const MUC = new Map(GT.muc.map((m, i) => [m.ma, { ...m, tt: i }]));
const TEN = { "n7-04": "Dưới Ánh Trăng", "n7-13": "Passacaglia", "n7-05": "BT luyện dấu lặng", "n7-20": "BT luyện dấu thăng", "n7-22": "Cánh Rừng Buồn" }; // tên GV quen gọi với học viên

// Ba chặng của Grade 1 (thầy 14/12: NT0 + 1A = Foundation). Lý thuyết và kỹ năng chép từ mục tiêu, đầu ra trong mẫu của thầy.
export const CHANG = [
  { so: 1, mau: "1a", tu: 1, den: 6, ten: "Foundation", phu: "Nền tảng",
    lt: [[2, "Đọc nốt ở 2 khoá Sol & Fa"], [3, "Trường độ, nhịp phách, tempo"], [3, "Tư thế ngồi, tư thế tay, cách nhấn phím"], [4, "Dấu nối & dấu luyến"], [5, "Dấu chấm dôi & các loại dấu lặng"], [6, "Cung – quãng & dấu hoá"]] },
  { so: 2, mau: "1b", tu: 7, den: 9, ten: "Play Your Song", phu: "Chơi bản nhạc bạn yêu thích",
    lt: [[7, "Nốt móc đơn & dấu lặng đơn"], [7, "3 bàn đạp & Pedal vang âm"], [8, "Hoá biểu (tới 2 dấu)"], [9, "Ký hiệu staccato"]],
    kn: [["Tự ứng dụng Pedal vang âm", "Sustain Pedal"], ["Ngắt âm & nhấn âm", "Staccato & Accent"], ["Tiết tấu móc đơn", "Eighth-Note Rhythms"], ["Ghi nhớ bản nhạc dài hơn", "Memorising Longer Pieces"]] },
  { so: 3, mau: "1c", tu: 10, den: 12, ten: "Performance", phu: "Biểu diễn tác phẩm của bạn",
    lt: [[10, "Kỹ thuật xoay cổ tay (Rotation)"], [11, "Kỹ thuật di chuyển cặp nốt quãng 8"], [12, "Kỹ thuật chuyển ngón Chromatic"]],
    kn: [["Thả lỏng cổ tay", "Relaxed Wrist"], ["Quãng xa ở cả hai tay", "Wide Intervals in Both Hands"], ["Nhiều mẫu đệm tay trái", "Left-Hand Accompaniments"], ["Tự xử lý bản nhạc dài", "Longer Pieces, Independently"]] },
  { so: 4, mau: null, tu: 13, den: 99, ten: "NLCB Grade 2", phu: "Biến cường", lt: [],
    kn: [["Mạnh – nhẹ rõ nét", "Piano & Forte"], ["Tăng / giảm âm thanh", "Dynamic Shaping"], ["Nhấn âm Marcato", "Marcato"], ["Bản nhạc dài hoàn chỉnh", "Complete Longer Pieces"]] },
];
const changCua = (bh) => CHANG.find((c) => bh >= c.tu && bh <= c.den);

// Chữ phải có trong câu trích thì mới tính cho ô đó (so không dấu, chữ thường).
export const boDau = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[“”"'`‘’]/g, "").replace(/\s+/g, " ").trim();
const TU = { // so CÓ dấu: bỏ dấu thì "này" thành "nảy", "luôn" thành "luồn"
  co_tay_thap: /cổ tay(?!.{0,25}(nhún|nhấc|xoay))/, gong: /gồng|cứng|thả lỏng|căng cơ/, dinh: /dính ngón|ngón.{0,20}dính|độc lập/, chia: /chĩa|vểnh|ngón.{0,15}(giơ|đưa) lên|giơ ngón/,
  gay: /gãy|gập|khum|cong/, chuyen_ngon: /chuyển ngón|luồn|bắt chéo|vắt ngón|đổi ngón/, thu_gian: /thu ngón|thu tay|giãn|dãn|duỗi/,
  chum: /chùm|hợp âm|cặp nốt/, nhay: /nhảy.{0,20}(quãng|nốt|xa)|quãng xa|chuyển quãng/, staccato: /stac+ato|nảy|nẩy|ngắt âm/, accent: /accent|nhấn âm|nhấn mạnh/,
  cao_do: /nốt|cao độ|giai điệu/, nhip: /nhịp|tiết tấu|trường độ|phách/, toc_do: /tốc độ|tempo|bpm/, bieu_cam: /cảm xúc|biểu cảm|sắc thái|truyền cảm|mạnh nhẹ/,
  pedal: /pedal|lem/, rotation: /xoay|rotation/, quang8: /quãng (8|tám)|q\.?8/,
};
const cau = (s) => { const t = String(s).trim().replace(/[.\s]+$/, ""); return t.charAt(0).toUpperCase() + t.slice(1) + "."; };
const thuong = (s) => String(s ?? "").normalize("NFC").toLowerCase();
const O_NHIEU = { co_tay_thap: "đặt cổ tay thấp hơn mặt phím (KHÔNG phải nhún hay nhấc cổ tay)", gong: "gồng, cứng ngón hoặc cứng tay", dinh: "các ngón dính nhau, không độc lập", chia: "chĩa, vểnh ngón khi chuyển nốt", gay: "gãy, gập khớp ngón tay",
  chuyen_ngon: "luồn ngón, bắt chéo ngón, chuyển ngón", thu_gian: "thu ngón, giãn ngón", chum: "đàn chùm 2–3 nốt cùng lúc", nhay: "nhảy quãng, di chuyển tay qua quãng xa", staccato: "đàn ngắt âm, nảy", accent: "đàn nhấn âm",
  cao_do: "đúng nốt, đúng giai điệu", nhip: "đúng nhịp, phách, tiết tấu", toc_do: "tốc độ đàn phù hợp", bieu_cam: "biểu cảm, cảm xúc, sắc thái" };
const DIEN_TAU = new Set(["cao_do", "nhip", "toc_do"]); // lỗi gắn với từng bài
const O_MOT = {
  pedal: { ta: "dùng pedal vang âm", muc: { tinh_te: "GV khen tinh tế, khéo", sach: "GV nói sạch, không lem, rõ ràng", nhieu_am: "tạm ổn nhưng còn lem", chua_tot: "lem nhiều, chưa kiểm soát" } },
  rotation: { ta: "xoay cổ tay (rotation)", muc: { hai_tay: "mượt cả hai tay", tay_phai: "chỉ mượt tay phải", tay_trai: "chỉ mượt tay trái", chuan: "tương đối ổn", chua_troi: "chưa trôi chảy", thua: "còn động tác thừa" } },
  quang8: { ta: "di chuyển cặp nốt quãng 8", muc: { hai_tay: "mượt cả hai tay", tay_phai: "chỉ mượt tay phải", tay_trai: "chỉ mượt tay trái", chuan: "tương đối ổn", chua_troi: "chưa trôi chảy", thua: "còn động tác thừa" } },
};

const d2 = (n) => String(n).padStart(2, "0");
const dmy = (n) => { const d = new Date(n * 864e5); return `${d2(d.getUTCDate())}/${d2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };
const dm = (n) => dmy(n).slice(0, 5);
// 20/12 thầy chốt "số 2" (điểm 4): e là ngày học lại ⇒ ngày nghỉ cuối là e − 1. Uỷ ban lượt 41, BÍ THƯ duyệt: khác năm với ngày lập
// phiếu (den) thì ghi đủ năm (cách viết chung); đợt 1 ngày ghi "ngày dd/mm". Dùng chung cho phiếu khung mới và trang phiếu cũ (phieu-danh-gia.mjs).
// sp = dấu cách giữa chữ và ngày: phiếu khung mới dùng dấu cách không ngắt (Uỷ ban lượt 42, BÍ THƯ gật) để ngày không rơi xuống dòng một mình.
export function khoangBL(s, e, den, sp = " ") {
  const nam = new Date(den * 864e5).getUTCFullYear(), ng = (n) => (new Date(n * 864e5).getUTCFullYear() === nam ? dm(n) : dmy(n));
  return `${e - s} ngày, ${e - s === 1 ? `ngày${sp}${ng(s)}` : `từ${sp}${ng(s)} đến hết${sp}${ng(e - 1)}`}, học lại từ${sp}${ng(e)}`;
}
export const ngayTin = (utc) => Math.floor((Date.parse(String(utc).endsWith("Z") ? utc : utc + "Z") + 7 * 3600e3) / 864e5);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Tên bài có trong một đoạn chữ không: tên đủ, tên khác, "trang N", hoặc "bài luyện dấu nối" cho "BT luyện dấu nối".
export function coTen(b, chu) {
  const t = " " + boDau(chu).replace(/[^a-z0-9]+/g, " ") + " ", sach = (x) => boDau(x).replace(/\(.*?\)|-.*$/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  for (const x of [b.ten, TEN[b.ma], ...(b.ten_khac || []), ...(b.ma === "n7-02c" ? ["Contentment"] : [])].filter(Boolean).map(sach)) {
    if (/^bai tap \d$/.test(x)) continue;
    if (t.includes(" " + x + " ")) return true;
    const loi = x.replace(/^bt (luyen )?/, ""); if (loi !== x && new RegExp(" (bt|lt|luyen|bai)( [a-z]+){0,2} " + loi + " ").test(t)) return true;
  }
  return !!b.trang?.[0] && new RegExp(` (trang|tr) ${b.trang[0]} `).test(t);
}

// ---------- 1. Chọn tin đưa AI đọc ----------
const VAN_HANH = /nhận file tài liệu|Chính sách BẢO LƯU|THÔNG BÁO|chuyển khoản|số tài khoản|STK|học phí|rep sửa bài mình khá chậm|con (1|một) tuần nữa/i;
export function chonTin(list, tu, den, tran = 110000) {
  const thay = new Set(); let ra = [];
  // Khoá gia hạn: bài đang tập thường được giao TRƯỚC ngày bắt đầu. Lấy 4 tin GV gần nhất có nêu tên bài (trong 90 ngày) để biết đang ở đâu.
  const truoc = list.filter((m) => m.vai === "gv" && ngayTin(m.utc) < tu && ngayTin(m.utc) >= tu - 90 && GT.muc.some((b) => coTen(b, m.text))).slice(-4).map((m) => ({ d: ngayTin(m.utc), vai: "gv", truoc: true, text: String(m.text).replace(/\s+/g, " ").trim() }));
  for (const m of list) {
    const d = ngayTin(m.utc); if (d < tu || d > den + 1) continue;
    const t = String(m.text || "").replace(/\s+/g, " ").trim();
    if (m.vai === "gv") { if (t.length < 8 || VAN_HANH.test(t)) continue; const k = d + t.slice(0, 120); if (thay.has(k)) continue; thay.add(k); ra.push({ d, vai: "gv", text: t }); }
    else if (m.clip) ra.push({ d, vai: "hv", text: ("[gửi clip] " + t).slice(0, 160) });
    else if (t.length >= 12) ra.push({ d, vai: "hv", text: t.slice(0, 160) });
  }
  // Quá dài: bỏ lời học viên trước. Vẫn dài thì bỏ bớt tin GV ngắn nhất; không cắt ngang tin nào.
  const dai = (a) => a.reduce((s, m) => s + m.text.length + 14, 0);
  if (dai(ra) > tran) ra = ra.filter((m) => m.vai === "gv" || m.text.startsWith("[gửi clip]"));
  let bo = 0; if (dai(ra) > tran) { const ngan = ra.filter((m) => m.vai === "gv").sort((a, b) => a.text.length - b.text.length); for (const m of ngan) { if (dai(ra) <= tran) break; ra.splice(ra.indexOf(m), 1); bo++; } }
  return { tin: [...truoc, ...ra].map((m, i) => ({ id: "m" + (i + 1), ...m })), bo };
}

// ---------- 2. Câu hỏi cho AI ----------
export function promptKhung(info, tin) {
  return `Bạn đọc hội thoại của một học viên piano online với giáo viên (GV) và TRÍCH bằng chứng. Bạn không nhận xét, không chấm, không viết lời khen.

KHOÁ: ${info.khoa}, ${dmy(info.sd)} → ${dmy(info.ed)}.

DANH MỤC BÀI (mã | tên | bài học), đúng thứ tự dạy:
${GT.muc.map((m) => `${m.ma} | ${[m.ten, ...(m.ten_khac || [])].join(" / ")} | ${m.bai_hoc ?? "?"}`).join("\n")}

HỘI THOẠI (mã tin · ngày · ai):
${tin.map((m) => `[${m.id}] ${dm(m.d)}${m.truoc ? " (TRƯỚC KHOÁ)" : ""} ${m.vai === "gv" ? "GV" : "HV"}: ${m.text}`).join("\n")}

Trả về DUY NHẤT một JSON:
{"bai":[{"ma":"n7-01a","tt":"xong|dang","dau":"m3","cuoi":"m20","trich":"câu nguyên văn của GV cho qua bài"}],
"o":{"co_tay_thap":[{"m":"m12","loai":"nhac|khen","trich":"câu nguyên văn của GV"}], …},
"muc":{"pedal":[{"m":"m30","muc":"sach","trich":"…"}], …},
"sua":[{"loai":"tay|bai","ten":"…","en":"…","bai_tap":"…","dat_khi":"…","nguon":[{"m":"m40","trich":"…"}]}]}

"bai": mọi bài trong danh mục mà học viên tập trong khoá này.
- "xong" khi GV nói bài đã đạt, đã ổn để qua bài, hoặc GV giao bài kế tiếp. "cuoi" là mã tin GV đó, "trich" là câu đó. "dang" là bài còn đang tập lúc hết khoá: "cuoi" là tin GV gần nhất về bài, "trich" là câu GV giao hoặc sửa bài đó.
- Chỉ ghi bài mà tên hay số trang của nó có trong hội thoại. GV không nêu tên bài thì KHÔNG đoán. Tin ghi TRƯỚC KHOÁ chỉ để biết lúc vào khoá học viên đang tập bài nào; bài đó thường tiếp tục trong khoá.
- "dau" là tin đầu tiên bài này được giao hoặc được trả.
- GV chỉ nói "bài tập luyện ngón" mà không nói rõ là bài nào trong sách thì KHÔNG ghi n7-10. Bài trùng tên (dấu thăng no.1/no.2, Cánh Rừng Buồn chương I/II/III, Passacaglia) phải chọn theo thứ tự dạy và số trang GV nêu.
- Học viên tập lại bài cũ sau thời gian nghỉ mà GV chưa cho qua lại thì ghi "dang".

"o": với từng mục dưới đây, liệt kê MỌI lần GV nói thẳng về nó, theo thứ tự thời gian. Không có lần nào thì để [].
${Object.entries(O_NHIEU).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
- loai "nhac" = GV chỉ ra lỗi hoặc dặn sửa. loai "khen" = GV công nhận đã làm được hoặc đã hết lỗi. Một tin vừa khen vừa nhắc cùng mục thì ghi hai dòng.
- GV chỉ giao bài, giảng lý thuyết, dặn trước khi tập, chúc, động viên chung ("bài tốt lắm", "tiến bộ lắm"): KHÔNG ghi.
- Một câu nói về nhiều mục thì ghi ở từng mục. GV khen chung "cổ tay" sau khi từng nhắc cổ tay đặt thấp thì ghi "khen" ở co_tay_thap.
- Lời khen có điều kiện hoặc "đã đỡ hơn", "cải thiện chút": ghi "nhac" vì lỗi chưa hết.

"muc": mỗi lần GV nhận xét cách làm, ghi mức khớp lời GV nhất. Không có thì [].
${Object.entries(O_MOT).map(([k, v]) => `- ${k} (${v.ta}): ${Object.entries(v.muc).map(([a, b]) => `${a} = ${b}`).join("; ")}`).join("\n")}

"sua": tối đa 3 việc cần sửa ở thời điểm hết khoá, việc quan trọng nhất trước, lấy từ lời nhắc GẦN NHẤT của GV mà chưa thấy GV nói đã hết. Không có thì [].
- loai "tay" = lỗi cổ tay, ngón, tư thế, lực tay. loai "bai" = lỗi nốt, nhịp, tốc độ, dấu hoá của một bài.
- Phải xét cả hai loại: nếu GV từng nhắc cổ tay hay ngón mà về sau chưa nói đã hết thì luôn có một việc loai "tay".
- "ten": tên việc, tối đa 9 chữ, là việc cần làm (ví dụ "Nảy bằng ngón, cổ tay giữ vững"). "en": tiếng Anh của tên đó.
- "bai_tap": cách tập GV đã dặn, gói trong một câu dưới 22 chữ, không thêm số lần hay tốc độ mà GV không nói.
- "dat_khi": dấu hiệu nghe hoặc nhìn thấy được là đã hết đúng lỗi đó, dưới 12 chữ, chỉ nói ngược lại đúng lỗi GV nêu (GV nói "cổ tay bị nhấc" thì ghi "Cổ tay không nhấc khi nảy"), không thêm tiêu chuẩn hay con số GV không nói.
- "nguon": các tin GV nhắc lỗi và dặn cách tập.
- Viết gọn, trang trọng, đúng chữ chuyên môn, không dùng tiếng lóng ("một lèo", "xíu", "nè"), không xưng thầy, không gọi em/anh/chị, không lời động viên. Không nhắc sức khoẻ, gia đình, công việc, chuyện gửi bài chậm.

"trich" phải chép ĐÚNG từng chữ từ tin của GV (một đoạn liền, 4–30 chữ), không sửa chính tả, không ghép hai đoạn. Câu chép sai sẽ bị máy bỏ.`;
}

// AI hay thêm chữ quanh JSON hoặc để thừa dấu phẩy: lấy từ { đầu tới } cuối, bỏ phẩy thừa.
export function docJSON(t) {
  const s = String(t), a = s.indexOf("{"), b = s.lastIndexOf("}");
  return JSON.parse(s.slice(a, b + 1).replace(/,\s*([}\]])/g, "$1"));
}

// ---------- 3. Kiểm câu trích, quyết tick ----------
export function duyetKetQua(ai, tin) {
  const T = new Map(tin.map((m) => [m.id, m])), STT = new Map(tin.map((m, i) => [m.id, i])), bo = [];
  const that = (x, o) => { // câu trích có thật trong tin GV đó không
    const t = boDau(x?.trich), goc = STT.get(x?.m) ?? 0;
    const co = t.length < 8 ? [] : tin.map((m, i) => i).filter((i) => tin[i].vai === "gv" && boDau(tin[i].text).includes(t)).sort((a, b) => Math.abs(a - goc) - Math.abs(b - goc));
    if (!co.length || (Math.abs(co[0] - goc) > 5 && co.length > 1)) { bo.push({ o, ly: "không tìm thấy câu này trong tin của GV", ...x }); return null; }
    const m = tin[co[0]]; x = { ...x, m: m.id };
    if (TU[o] && (x.loai !== "nhac" || o === "co_tay_thap") && !TU[o].test(thuong(x.trich))) { bo.push({ o, ly: "câu trích không nói đúng ô này", ...x }); return null; }
    return { ...x, d: m.d, i: STT.get(x.m) };
  };
  const trongKhoa = (x) => x && !T.get(x.m).truoc; // lời trước khoá chỉ dùng để biết đang tập bài nào, không dùng để tick
  const bai = [];
  for (const b of ai.bai || []) {
    const m = MUC.get(b.ma); if (!m || /^n7-(hanon|00)/.test(m.ma) || bai.some((x) => x.ma === b.ma)) continue;
    const x = that({ m: b.cuoi, trich: b.trich }, "bài " + b.ma); if (!x || (b.tt === "xong" && !trongKhoa(x))) continue;
    const dau = T.get(b.dau)?.d ?? x.d;
    bai.push({ ma: b.ma, ten: TEN[b.ma] || m.ten, bh: m.bai_hoc, tt: b.tt === "xong" ? "xong" : "dang", dau: Math.min(dau, x.d), cuoi: x.d, m: x.m, trich: b.trich, thu: m.tt, coTen: tin.some((y) => coTen(m, y.text)), iDau: STT.get(b.dau) ?? x.i, iCuoi: x.i });
  }
  bai.sort((a, b) => a.thu - b.thu);
  for (const b of [...bai]) if (!b.coTen && !bai.some((x) => x.coTen && Math.abs(x.thu - b.thu) <= 2)) { bai.splice(bai.indexOf(b), 1); bo.push({ o: "bài " + b.ten, ly: "tên bài không có trong hội thoại", trich: b.trich }); }
  // Bài chỉ thấy trước khoá: giữ đúng bài được nhắc sau cùng, và chỉ khi trong khoá GV không nêu bài nào.
  const truoc = bai.filter((b) => T.get(b.m).truoc), giu = bai.length === truoc.length ? truoc.sort((a, b) => a.iCuoi - b.iCuoi || a.thu - b.thu).at(-1) : null;
  for (const b of truoc) if (b !== giu) { bai.splice(bai.indexOf(b), 1); bo.push({ o: "bài " + b.ten, ly: "chỉ được nhắc trước khoá", trich: b.trich }); }
  const o = {}, daQua = (i) => bai.some((b) => b.tt === "xong" && b.iDau <= i && i <= b.iCuoi);
  for (const k of Object.keys(O_NHIEU)) {
    const ds = (ai.o?.[k] || []).map((x) => that(x, k)).filter(trongKhoa).sort((a, b) => a.i - b.i);
    const khen = ds.filter((x) => x.loai === "khen").at(-1);
    const conNhac = ds.filter((x) => x.loai !== "khen" && !(DIEN_TAU.has(k) && daQua(x.i)));
    o[k] = { dat: !!khen && !conNhac.some((x) => x.d >= khen.d), ds };
  }
  const muc = {};
  for (const k of Object.keys(O_MOT)) {
    const ds = (ai.muc?.[k] || []).filter((x) => O_MOT[k].muc[x.muc]).map((x) => that(x, k)).filter(trongKhoa).sort((a, b) => a.d - b.d);
    muc[k] = { chon: ds.at(-1)?.muc || null, ds };
  }
  // Trọng tâm: lỗi tay trước, rồi lỗi của bài. Lỗi bài mà mọi lời nhắc đều nằm trong bài đã cho qua ⇒ bỏ.
  const viec = [];
  for (const y of [ai.sua || []].flat()) {
    if (!y?.ten || !y.bai_tap || !y.dat_khi) continue;
    const ng = (y.nguon || []).map((x) => that(x, "sua")).filter((x) => x && !T.get(x.m)?.truoc);
    if (!ng.length) { bo.push({ o: "sua", ly: "không còn nguồn nào", trich: y.ten }); continue; }
    if (y.loai !== "tay" && ng.every((x) => daQua(x.i))) { bo.push({ o: "sua", ly: "lỗi của bài đã cho qua", trich: y.ten }); continue; }
    viec.push({ loai: y.loai === "tay" ? "tay" : "bai", ten: cau(y.ten).slice(0, -1), en: y.en || "", bai_tap: cau(y.bai_tap), dat_khi: cau(y.dat_khi), ds: ng });
  }
  // Lỗi tay đứng trước khi GV nhắc từ 2 ngày khác nhau, hoặc mới nhắc trong 45 ngày cuối có lời GV. Nhắc một lần từ lâu thì xếp sau.
  const gvCuoi = Math.max(...tin.filter((m) => m.vai === "gv").map((m) => m.d));
  const con = (v) => new Set(v.ds.map((x) => x.d)).size > 1 || gvCuoi - Math.max(...v.ds.map((x) => x.d)) <= 45;
  const sua = viec.find((v) => v.loai === "tay" && con(v)) || viec.find((v) => v.loai !== "tay") || viec[0] || null;
  return { bai, o, muc, sua, bo };
}

// ---------- 4. Ghép thành phiếu ----------
/** info {ma, ten, khoa, sd, ed, bl, tuan}; den = ngày lập phiếu; soClip đếm từ hội thoại. Trả null nếu chưa có mẫu cho trình độ này. */
export function ghepPhieu(info, kq, { den, soClip }) {
  if (!kq.bai.length) return { loi: "Chưa thấy GV giao hay sửa bài nào trong khoá này." };
  // Chặng đang ở: bài đang tập; không có thì bài xa nhất đã xong.
  const dang = kq.bai.filter((b) => b.tt === "dang"), moc = (dang.length ? dang : kq.bai).at(-1);
  const nay = changCua(moc.bh); if (!nay?.mau) return { loi: "Trình độ này chưa có mẫu đánh giá của thầy (từ bài học 13)." };
  const blNgay = (info.bl || []).reduce((t, [s, e]) => t + Math.max(0, Math.min(e, den) - Math.max(s, info.sd)), 0);
  const hoc = Math.max(1, Math.min(den, info.ed) - info.sd + 1 - blNgay), xong = kq.bai.filter((b) => b.tt === "xong");
  const xa = Math.max(0, ...xong.map((b) => b.bh));
  const chuong = CHANG.filter((c) => c.mau).map((c) => {
    const b = kq.bai.filter((x) => changCua(x.bh) === c); if (!b.length) return null;
    const het = nay.so > c.so; // đã sang chặng sau ⇒ hoàn thành chặng này
    return { so: GT.bai_hoc[b[0].bh].chuong, ten: c.ten, phu: c.phu, tt: het ? "Hoàn thành" : "Đang học", ngay: `${dm(Math.max(info.sd, Math.min(...b.map((x) => x.dau))))} – ${dm(het ? Math.max(...b.map((x) => x.cuoi)) : den)}`,
      bai: b.map((x) => [x.ten, x.tt]), ly_thuyet: c.lt.filter(([bh]) => bh <= xa).map(([, t]) => t) };
  }).filter(Boolean);
  const tiep = CHANG[nay.so]; // chặng ngay sau
  return {
    khung: 3, ma: info.ma, ten: info.ten, khoa: info.khoa, ngay: dmy(den), bd: dmy(info.sd), kt: dmy(info.ed), thoi_luong: `${info.tuan} tuần`,
    bl: (info.bl || []).map(([s, e], i, ds) => `${ds.length > 1 ? `Đợt ${i + 1}: ` : ""}${khoangBL(s, e, den, "\u00a0")}`), // từ 2 đợt: "Đợt N:" cho dễ tách (Uỷ ban lượt 42)
    so: [[String(xong.length), "bài hoàn thành"], [String(soClip), "clip trả bài"], ...(soClip ? [[(hoc / soClip).toFixed(1).replace(/\.0$/, "").replace(".", ","), "ngày / clip trả bài"]] : [])],
    chuong, mau: nay.mau, tick: Object.entries(kq.o).filter(([, v]) => v.dat).map(([k]) => k), chon: Object.fromEntries(Object.entries(kq.muc).map(([k, v]) => [k, v.chon])),
    sua: kq.sua && { ten: kq.sua.ten, en: kq.sua.en, dong: [["Bài tập", kq.sua.bai_tap], ["Đạt khi", kq.sua.dat_khi]] },
    tiep: { ten: tiep.ten, phu: tiep.phu, ky_nang: tiep.kn },
  };
}

// ---------- 5. Dựng trang (khung lần 10) ----------
const O = ["M5 8.2C10 7.1 17 7.4 22.3 7.9C22.9 13 22.6 19 22.1 24.2C16.6 24.9 10 24.8 4.8 24.1C4.3 18.6 4.4 12.8 5.4 7.2", "M4.6 7.6C10.8 8.3 16.4 7.2 22.6 7.4C22.1 12.8 23 18.4 22.5 24.6C17 24 11 25.1 4.4 24.5C4.9 19 4 13.4 4.9 6.8", "M5.3 7.3C11 6.9 17.2 8.1 22 7.5C22.8 13.2 22 18.8 22.7 23.9C16.4 24.6 10.6 23.9 5 24.7C4.2 19.4 5.1 13 4.6 7.9"];
const V = ["M7.2 14.9C8.5 13.9 9.9 14.6 10.8 16.1C11.7 17.6 12.4 19 13 20.4C16 13.6 20.9 7.2 28.4 2.2C29.4 1.6 30.2 2.5 29.4 3.4C23.4 9.4 18.5 15.9 15.1 23.4C14.4 24.9 12.5 25 11.8 23.4C10.5 20.5 9.2 18.2 7.3 16.5C6.7 15.9 6.6 15.4 7.2 14.9Z", "M6.4 16.3C7.4 14.9 9.1 15.2 10.2 16.6C11.3 18 12.1 19.2 12.9 20.6C15.2 14.8 19.6 8.9 26.6 3.6C27.6 2.9 28.6 3.7 27.8 4.7C22.4 10.6 17.9 16.4 15.2 23.6C14.6 25.2 12.8 25.4 11.9 23.9C10.4 21.4 8.8 19.4 6.7 17.9C6 17.4 5.9 16.9 6.4 16.3Z", "M8 13.6C9.4 12.9 10.6 13.8 11.3 15.4C12 17 12.5 18.5 12.9 20C16.6 13.2 22 7.6 29.9 4C31 3.5 31.6 4.5 30.7 5.3C24.4 10.1 19.2 15.6 15.3 22.9C14.5 24.3 12.6 24.2 12 22.6C11 19.8 9.8 17.2 8 15.3C7.4 14.6 7.4 14 8 13.6Z"];
const net = (j) => `<path d="${V[(j * 2 + Math.floor(j / 3)) % 3]}" fill="#2c6e49"/>`;
const tick = (t, j) => `<svg viewBox="0 0 32 28"><path d="${O[j % 3]}" fill="none" stroke="#b8ab97" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>${t === "xong" ? net(j) : '<path d="M8.2 20.6C10 17.6 11.6 14.6 13 11.4C12.6 14.8 12 18 11.6 21.2C13.6 18.2 15.4 15 17 11.8C16.6 15 16.2 18.2 16 21.2C17.2 19.2 18.4 17.2 19.4 15" fill="none" stroke="#94681f" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'}</svg>`;

export function khoiDanhGia(x) {
  let j = 0;
  const muc = MAU[x.mau].map((g, i) => {
    const o = ([k, vi, en]) => { const co = g.kieu === "mot" ? x.chon[g.ma] === k : x.tick.includes(k); return `<div class="o${co ? " co" : ""}">${co ? `<svg viewBox="0 0 32 28">${net(j++)}</svg>` : ""}<b>${esc(vi)}</b> <i>${esc(en)}</i></div>`; };
    return `<section><h4>${i + 1}. ${esc(g.vi)}</h4><div class="en">${esc(g.en)}</div><div class="hai${g.xuong_dong ? " xd" : ""}"><div>${g.trai.map(o).join("")}</div><div>${g.phai.map(o).join("")}</div></div></section>`;
  }).join("");
  return `<div class="ad"><h3>Đánh giá cụ thể<i>Assessment Details:</i></h3>${muc}</div>`;
}
function khoi(x) {
  const K = {}, h2 = (a, b) => `<h2>${a}<i>${b}</i></h2>`;
  K.dau = `<div class="dau"><div><div class="nhan">Thầy Minh Piano · Online</div><h1>Bảng đánh giá kết quả</h1><div class="phu">Individual Assessment Report</div></div><div class="ky">${esc(x.ma)}<br>${x.ngay}</div></div>`;
  K.tt = h2("Thông tin học viên", "General Information") + `<div class="tt">${[["Học viên", x.ten], ["Trình độ", x.khoa], ["Thời lượng", x.thoi_luong], ["Bắt đầu", x.bd], ["Kết thúc", x.kt]].map(([a, b]) => `<div><span>${a}</span><b>${esc(b)}</b></div>`).join("")}<div><span>Bảo lưu</span><b class="nho">${x.bl.map(esc).join("<br>") || "Không"}</b></div></div>`;
  K.so = h2("Hành trình khoá học", "Course Progress") + `<div class="so">${x.so.map(([a, b]) => `<div><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join("")}</div>`;
  x.chuong.forEach((c, i) => { K["ch" + i] = (i ? "" : h2("Kết quả theo chặng", "Learning Stages")) + `<section class="ch"><div class="ch-h"><div><b>${esc(c.ten)}</b><em>${esc(c.phu)}</em></div><span>Chương ${c.so} · ${c.ngay}<u class="${c.tt === "Hoàn thành" ? "xong" : "dang"}">${c.tt}</u></span></div><ul class="bai${c.ly_thuyet.length ? "" : " cuoi"}" style="grid-template-rows:repeat(${Math.ceil(c.bai.length / 3)},auto)">${c.bai.map(([b, t], j) => `<li class="${t}">${tick(t, j)}${esc(b)}${t === "dang" ? "<i>đang học</i>" : ""}</li>`).join("")}</ul>${c.ly_thuyet.length ? `<div class="lt"><b>Lý thuyết đã nghiệm thu<i>Theory Completed</i></b><ul>${c.ly_thuyet.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>` : ""}</section>`; });
  K.dg = khoiDanhGia(x);
  if (x.sua) K.sua = h2("Trọng tâm cần sửa", "Focus for Improvement") + `<section class="sua"><h4>${esc(x.sua.ten)}<i>${esc(x.sua.en)}</i></h4>${x.sua.dong.map(([a, b]) => `<div><b>${a}</b><span>${esc(b)}</span></div>`).join("")}</section>`;
  K.tiep = h2("Chặng tiếp theo", "Next Stage") + `<div class="tiep"><div class="tiep-h"><b>${esc(x.tiep.ten)}</b><em>${esc(x.tiep.phu)}</em></div>${x.tiep.ky_nang.map(([a, b]) => `<div class="tk-o"><b>${esc(a)}</b><i>${esc(b)}</i></div>`).join("")}</div><div class="chan"><span></span><span class="tk">Thầy Minh Piano</span></div>`;
  return K;
}
export const CAO = 1202, RONG = 850; // trang 850×1202 phóng đúng bằng A4
const vo = (than, them = "") => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=850"><title>Phiếu đánh giá</title><link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Spectral:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet"><style>${CSS}@page{size:210mm 297mm;margin:0}@media print{.trang{zoom:${(793.7 / RONG).toFixed(5)}}}</style></head><body>${than}${them}</body></html>`;
/** Các cách chia trang, thử lần lượt tới khi mọi trang vừa A4. */
export function cachChia(x) {
  const ch = x.chuong.map((_, i) => "ch" + i), cuoi = ["dg", ...(x.sua ? ["sua"] : []), "tiep"], dau = ["dau", "tt", "so"];
  return [[[...dau, ...ch], cuoi], [[...dau, ...ch], cuoi.slice(0, -1), cuoi.slice(-1)], ...(ch.length > 1 ? [[[...dau, ...ch.slice(0, -1)], [ch.at(-1), "dg"], cuoi.slice(1)], [[...dau, ch[0]], ch.slice(1), cuoi]] : [])];
}
export function dungTrang(x, chia, { do: doCao = false } = {}) {
  const K = khoi(x), n = chia.length;
  const T = chia.map((ks, i) => `<main class="trang">${ks.map((k) => K[k]).join("")}<div class="stt"><span>${esc(x.ten)} · ${esc(x.ma)}</span><span>${i + 1}/${n}</span></div></main>`).join("");
  return doCao ? vo(T, '<style>.trang{height:auto!important}</style><script>document.fonts.ready.then(()=>document.title="H"+[...document.querySelectorAll("main")].map(z=>Math.ceil(z.getBoundingClientRect().height)).join("-"))</script>') : vo(T);
}

// ---------- 6. Bản căn cứ cho người soát ----------
export function canCu(x, kq, them = {}) {
  const T = [`# ${x.ma}: căn cứ của phiếu máy viết ${x.ngay}`, "", `Mẫu dùng: ${x.mau.toUpperCase()}. File này chỉ để soát, không gửi học viên.${them.usd != null ? ` Chi phí $${them.usd.toFixed(4)}.` : ""}${them.boTin ? ` Hội thoại quá dài, đã bỏ ${them.boTin} tin ngắn của GV.` : ""}`, "", "## Đánh giá cụ thể", "", "| Ô | Tick | Lời GV (ngày, nguyên văn) |", "|---|---|---|"];
  const l = (ds, f) => ds.map((y) => `${dm(y.d)} ${f(y)}: “${y.trich.replace(/\|/g, "/")}”`).join("<br>") || "GV không nhắc lần nào";
  for (const g of MAU[x.mau]) {
    if (g.kieu === "mot") { const r = kq.muc[g.ma], ten = Object.fromEntries([...g.trai, ...g.phai].map(([k, vi]) => [k, vi])); T.push(`| ${g.vi.replace(/:$/, "")} | ${ten[r.chon] || "trống"} | ${l(r.ds, (y) => ten[y.muc])} |`); }
    else for (const [k, vi] of [...g.trai, ...g.phai]) T.push(`| ${vi} | ${kq.o[k].dat ? "✓" : "trống"} | ${l(kq.o[k].ds, (y) => (y.loai === "khen" ? "công nhận" : "nhắc"))} |`);
  }
  T.push("", "## Bài", "", "| Bài | Trạng thái | Từ | Tới | Câu GV |", "|---|---|---|---|---|", ...kq.bai.map((b) => `| ${b.ten} | ${b.tt === "xong" ? "xong" : "đang học"} | ${dm(b.dau)} | ${dm(b.cuoi)} | “${b.trich}” |`));
  if (kq.sua) T.push("", "## Trọng tâm cần sửa", "", `${kq.sua.ten}. Bài tập: ${kq.sua.bai_tap} Đạt khi: ${kq.sua.dat_khi}`, "", ...kq.sua.ds.map((y) => `- ${dm(y.d)}: “${y.trich}”`));
  if (kq.bo.length) T.push("", "## Máy đã bỏ (không đủ căn cứ)", "", ...kq.bo.map((b) => `- ${b.o}: ${b.ly}${b.trich ? ` (“${b.trich}”)` : ""}`));
  return T.join("\n") + "\n";
}
