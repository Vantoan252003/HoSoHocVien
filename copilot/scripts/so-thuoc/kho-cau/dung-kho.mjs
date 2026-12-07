// DỰNG KHO CÂU (DL-045) cho bản "Sửa bài". Chạy từ thư mục copilot:
//   node scripts/so-thuoc/kho-cau/dung-kho.mjs buoc   → câu MỞ / CHUYỂN Ý / KẾT khi còn lỗi / KẾT khi qua bài: CHỈ câu thật của Thầy Minh.
//      02/12 tối, anh Dũng soát mẫu: "mở và kết chỉ cần các câu mẫu giọng thầy thôi, không cần thêm biến thể" ⇒ không còn AI viết biến thể ở các chỗ này.
//      Câu chuyển ý thật là câu chọn tay ở data-private/ref-sua-bai/so-thuoc/kho-cau-chon.txt (đã lược chi tiết riêng của ca cũ); file đó cũng ghi câu thật cần bỏ.
//   node scripts/so-thuoc/kho-cau/dung-kho.mjs dong   → biến thể cho dòng sổ thuốc (thân bài), giọng nghiêm, chuyên nghiệp. Chạy lại được:
//      lọc lại biến thể đang có theo luật hiện hành, rồi chỉ viết thêm cho dòng chưa đủ 6 câu để xoay (thật + biến thể); ghi kho sau mỗi lượt gọi AI.
//   node scripts/so-thuoc/kho-cau/dung-kho.mjs mau    → xuất file cho quản lý soát (câu thật đang dùng + 36 biến thể thân bài)
// Kho ghi ở data-private/ref-sua-bai/so-thuoc/kho-cau.json (có câu thật: không commit). Biến thể chỉ được dùng khi cau-hinh.json có "khoBienThe": true.
// Bộ từ vựng "lời thầy thật" chỉ dựng trong bộ nhớ lúc chạy (đọc phiếu ca REF đã xoá tên + phiên Sửa bài 13/11–01/12), không ghi ra file.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("../../../", import.meta.url)).replace(/\/$/, "");
const { goiAI } = await import(R + "/lib/ai.mjs");
const { docJSON, doiTuDoi } = await import(R + "/server/prompts.mjs");
const { GIONG_MOI } = await import(R + "/server/ref-sua-bai.mjs");
const { SO_THUOC, loiThayCua } = await import(R + "/server/so-thuoc.mjs");
const D = R + "/data-private/ref-sua-bai/", W = R + "/data-private/audit-pancake/tool/work/", F_KHO = D + "so-thuoc/kho-cau.json", F_CHON = D + "so-thuoc/kho-cau-chon.txt";
const viec = process.argv[2] || "";
const gon = (x) => String(x ?? "").replace(/\s+/g, " ").trim();
const boc = (ds, k) => { const a = [...ds], o = []; while (a.length && o.length < k) o.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return o; };
const docJ = (f, md) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return md; } };

// ---------- nguồn câu thật ----------
const cam = new Set([...docJ(D + "thu-nghiem-ab/GIU_KIN.json", { ca: [] }).ca, ...docJ(D + "vong-2/ca.json", []).map((c) => c.refId)]);
function caREF(tienTo) { // phiếu ca đã xoá tên; bỏ ca giữ kín, ca chấm mù vòng 2, ca còn cảnh báo tên
  const out = [];
  for (const f of readdirSync(D + "ca").filter((x) => x.endsWith(".json") && x.startsWith(tienTo))) {
    const j = JSON.parse(readFileSync(D + "ca/" + f, "utf8")); if (cam.has(j.ca_id) || j.canh_bao_ten) continue;
    out.push({ id: j.ca_id, bb: j.luot.filter((x) => x.vai === "thay").map((x) => gon(x.text)).filter((t) => t.length >= 8 && !/\[LINK\]|\.MOV|drive\.google/.test(t)) });
  }
  return out;
}
function tuVung() { // mọi chữ các thầy đã dùng (viết thường). Chỉ để lọc "từ lạ"; không ghi ra file.
  const V = new Set(); const nap = (t) => { for (const w of t.toLowerCase().match(/\p{L}+/gu) || []) V.add(w); };
  for (const c of [...caREF("M"), ...caREF("D")]) c.bb.forEach(nap);
  for (const d of readdirSync(W).filter((x) => /^2026-11-(1[3-9]|2\d|30)$|^2026-12-01$/.test(x))) {
    if (!existsSync(W + d + "/10_phien.json") || !existsSync(W + d + "/30_ket_luan.json")) continue;
    const kl = JSON.parse(readFileSync(W + d + "/30_ket_luan.json", "utf8"));
    for (const p of JSON.parse(readFileSync(W + d + "/10_phien.json", "utf8"))) {
      if (!["Tuấn Vinh", "Thành Vinh"].includes(p.gv) || !(kl[p.id] || []).some((k) => k.tac_vu === "Sửa bài")) continue;
      const ten = new Set(String(p.hv || "").toLowerCase().match(/\p{L}+/gu) || []);
      for (const b of p.body) if (b.w !== "HV" && b.x) for (const w of String(b.x).toLowerCase().match(/\p{L}+/gu) || []) if (!ten.has(w)) V.add(w); // bỏ chữ trùng tên học viên của phiên
    }
  }
  return V;
}

// ---------- bộ lọc biến thể ----------
const B = "(^|[^\\p{L}])", E = "([^\\p{L}]|$)";
const DEM = new RegExp(B + "(nè|nha|nhé|nhen|nhe|hen|đó|á|luôn|nghen|ha)" + E, "giu"); // từ đệm
const CAM = /bảo lưu|gia hạn|tặng|miễn phí|ưu đãi|hoàn (tiền|phí)|video riêng|quay riêng|sách mới|xin lỗi|sorry|thầy hứa|tuy nhiên|ghi nhận|chứng tỏ|hiệu quả|đảm bảo|nâng cao|cần sửa ngay/i;
const LONG = /(^|[^a-zà-ỹđ])(kk+|haha+|hihi+)([^a-zà-ỹđ]|$)|:\)\)/i;
// 02/12 tối (anh Dũng: "cute quá… cần sự nghiêm nghị", "đừng dùng ngó, tám, trông rất không chuyên nghiệp"):
// tiếng lóng, từ suồng sã, cảm thán, nhân hoá bài nhạc, chữ kéo dài, ký hiệu cười. "ngó", "tám", "nghía"… đã có trong doiTuDoi (kiểm cả nháp).
const KCN = new RegExp(B + "(soi|ui|chà|ôi|hello|hi|ghê|dữ|xịn|đỉnh|bướng|ngoan|lì|rén|quăng|chiến|hông|hổng)" + E + "|ổn áp|ngon lành|ngon ơ|êm ru|quá trời|xử đẹp|bay cao|cập bến|giở (trò|chứng)|nhõng nhẽo|\\^\\^|!!|(?<keo>\\p{L})\\k<keo>\\k<keo>", "iu");
const tu = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}#]+/gu, " ").trim().split(" ");
const gram = (s, n = 5) => { const w = tu(s), o = new Set(); for (let i = 0; i + n <= w.length; i++) { const g = w.slice(i, i + n).join(" "); if (!/\d/.test(g)) o.add(g); } return o; };
const trung = (a, ds) => { const g = gram(a); return ds.some((x) => [...gram(x)].some((y) => g.has(y))); };
/** Trả lý do loại (chuỗi) hoặc null nếu giữ. so: các con số có trong Ý (phải giữ); daCo: câu thật và biến thể đã giữ của cùng dòng. */
function loc(q, { V, so = [], daCo = [], dai = 175 }) {
  if (q.length < 25 || q.length > dai) return "độ dài";
  if (CAM.test(q)) return "từ cấm";
  if (/(^|[^a-zà-ỹđ])(ạ|dạ)([^a-zà-ỹđ]|$)/i.test(q)) return "có ạ/dạ";
  if (doiTuDoi(q.toLowerCase()).length) return "sai từ của đội";
  if (LONG.test(q) || KCN.test(q)) return "thiếu chuyên nghiệp";
  if ((q.match(DEM) || []).length > 1) return "hơn một từ đệm";
  if (so.some((s) => !q.includes(s))) return "mất con số";
  if (/\d/.test(q) && !so.length) return "tự đặt con số";
  const la = [...new Set((q.toLowerCase().match(/\p{L}+/gu) || []).filter((w) => !V.has(w)))];
  if (la.length) return "từ lạ: " + la.join(", ");
  if (trung(q, daCo)) return "trùng 5 từ";
  return null;
}
async function goi(p) { for (let lan = 0; ; lan++) { try { return await goiAI("vietNhap", p, { maxTokens: 3000, choGiay: 90 }); } catch (e) { if (lan >= 2) throw e; } } }
const LUAT = `- Giọng NGHIÊM, CHUYÊN NGHIỆP của một người thầy có nghề: điềm tĩnh, chắc chắn, nói rõ việc cần làm và vì sao; ấm nhưng không nũng nịu, không dỗ dành, không pha trò. Xưng "thầy", gọi "em" hoặc "mình".
- Câu phải dùng được cho MỌI học viên gặp đúng tình huống của Ý: không giả định hoàn cảnh riêng (tuổi, bận, mới học tới đâu, đã tập bao lâu), không nhắc chuyện ngoài Ý.
- Từ đệm: nhiều nhất MỘT từ đệm mỗi câu, đặt cuối câu hoặc cuối vế (nha, nhé, nhen, nè, đó); khoảng một nửa số câu KHÔNG có từ đệm. Không "ạ", không "dạ".
- KHÔNG tiếng lóng, không từ suồng sã ("ngó", "nghía", "tám", "soi", "chém gió", "xịn", "đỉnh", "ghê"…), không cảm thán ("ui", "chà"), không "kkk", không "^^", không "!!", không kéo dài chữ, không nhân hoá bài nhạc hay ngón tay cho dễ thương.
- Chỉ dùng những chữ một người thầy Việt bình thường hay nhắn; không chế từ mới, không tiếng Anh ngoài "clip", "video", "ok" và thuật ngữ piano.
- Các câu phải khác nhau thật sự về cách vào câu và nhịp câu; không câu nào trùng 5 từ liền với câu khác hoặc với câu thật.
- Mỗi câu 30–160 ký tự, chữ đầu không viết hoa, không chấm cuối câu.
- Nói "tập", không nói "làm lại / làm tiếp"; "trả bài" hoặc "gửi", không "nộp bài". Không dùng "tuy nhiên", "ghi nhận", "hiệu quả", "đảm bảo", "chứng tỏ".
- Không hứa, không xin lỗi thay thầy. Không tự đặt con số (ngoài con số có sẵn trong Ý), tên bài, số ô, ngày: chỗ nào cần thì viết "…".`;

const kho = docJ(F_KHO, { buoc: {}, dong: {} });
const luu = () => { kho.phien_ban = "02/12/2026 · kho câu cho bản Sửa bài (DL-045, bản 2: mở / chuyển / kết chỉ câu thật)";
  kho.ghi_chu = 'buoc.<chỗ>: CHỈ câu thật của Thầy Minh [{ q, loai: "that", n: mã ca gốc, than: true nếu chỉ dùng cho học viên thân, kinh: true nếu có dạ/ạ/chị/anh (chỉ dùng khi học viên không xưng em), sl: "mot" | "nhieu" nếu câu có đếm số chỗ cần sửa }]. dong["<nhóm>::<chữ dòng sổ thuốc>"]: [{ q, loai: "bien_the" }] là biến thể do AI viết quanh lời thầy của dòng đó, đã lọc bằng code; chỉ dùng khi cau-hinh.json có "khoBienThe": true. Có câu thật: không commit.';
  writeFileSync(F_KHO, JSON.stringify(kho, null, 1)); };

if (viec === "buoc") {
  // Nhãn: than (có "kkk": chỉ dùng khi thân) · kinh (có dạ/ạ/chị/anh: chỉ dùng khi học viên không xưng em) · sl (ghi tay trong file chọn).
  const KINH = /(^|[^\p{L}])(dạ|ạ|chị|anh|cô|chú|bác)([^\p{L}]|$)/iu;
  const NGAY = /(^|[^\p{L}\d])(T[2-7]|CN)( này)?(?![\p{L}\d])|ngày mai|thứ (hai|ba|tư|năm|sáu|bảy)|chủ nhật/giu;
  const nhan = (q) => ({ ...(LONG.test(q) ? { than: true } : {}), ...(KINH.test(q) ? { kinh: true } : {}) });
  const M = caREF("M"), theoMa = new Map(M.map((c) => [c.id, c]));
  const that = { mo: [], chuyen: [], ket: [], ket_qua: [] };
  for (const c of M) {
    const bb = c.bb.filter((t) => !/\[HV\]/.test(t));
    // MỞ: bong bóng đầu, chỉ lấy câu báo "thầy xem rồi" hoặc câu chào; bỏ câu có chi tiết riêng của ca.
    if (bb[0] && bb[0].length <= 70 && /(xem|check|coi)[^.]*(rồi|nè|đây)|thầy đây|thầy chào/i.test(bb[0]) && !/sorry|trở lại|cảm ơn|\d/i.test(bb[0])) that.mo.push({ q: bb[0], n: c.id, ...nhan(bb[0]) });
    // KẾT: 2 bong bóng cuối có hẹn / gửi; ngày hẹn của ca cũ đổi thành "…"; bỏ câu còn con số hoặc quá dài (hay kèm nhận xét riêng).
    for (const t0 of bb.slice(-2)) {
      const t = gon(t0.replace(NGAY, "$1…"));
      if (!/(gửi|hẹn|hóng|trả bài)/i.test(t) || /\d/.test(t) || t.length < 12 || t.length > 90 || /^điều/i.test(t)) continue;
      that.ket.push({ q: t, n: c.id, ...nhan(t) });
      if (!/tập lại|sửa|chỉnh/i.test(t)) that.ket_qua.push({ q: t, n: c.id, ...nhan(t) });
    }
  }
  // File chọn tay: câu CHUYỂN Ý (đã lược chi tiết riêng bằng "…"; kiểm từng mảnh là chữ nguyên văn của ca đó) và các câu thật quản lý bảo BỎ.
  const bo = new Set();
  for (const d of readFileSync(F_CHON, "utf8").split("\n").filter((x) => x.trim() && !x.startsWith("#"))) {
    const [cho, ma, sl, ...r] = d.split("|").map((x) => x.trim()); const q = r.join("|").trim();
    if (cho === "bo") { bo.add(gon([ma, sl, ...r].filter(Boolean).join(" | "))); continue; }
    const ca = theoMa.get(ma), manh = q.split("…").map((x) => x.trim()).filter(Boolean);
    if (!that[cho] || !ca || !manh.length || !manh.every((m) => ca.bb.some((t) => t.includes(m)))) { console.log("   BỎ dòng chọn tay (ca không dùng được hoặc mảnh không khớp nguyên văn):", d); continue; }
    that[cho].push({ q, n: ma, ...(sl ? { sl } : {}), ...nhan(q) });
  }
  for (const cho of Object.keys(that)) {
    kho.buoc[cho] = [...new Map(that[cho].filter((x) => !bo.has(x.q)).map((x) => [x.q, { loai: "that", ...x }])).values()];
    console.log(`${cho}: ${kho.buoc[cho].length} câu thật (chỉ khi thân: ${kho.buoc[cho].filter((x) => x.than).length}, chỉ khi không xưng em: ${kho.buoc[cho].filter((x) => x.kinh).length})`);
  }
  if (bo.size) console.log(`đã bỏ theo file chọn: ${bo.size} câu`);
  luu(); console.log("đã ghi kho (mở / chuyển / kết: không có biến thể)");
} else if (viec === "dong") {
  // Biến thể cho MỌI dòng sổ thuốc có lời thầy (tủ của 16 lỗi + gửi lại, đáp học viên, cách tập phần mới, cho đi tiếp kèm lưu ý).
  const V = tuVung();
  const dongs = [];
  for (const l of SO_THUOC.loi) for (const g of ["nguyen_nhan", "tran_an", "vi_sao", "cach_tap", "lieu", "song_song"]) for (const d of l[g] || []) dongs.push({ nhom: `${l.ma}.${g}`, t: d.t });
  for (const k of ["gui_lai", "dap_hv", "quy_tac_bai_moi", "dat_luu_y"]) for (const d of SO_THUOC[k] || []) dongs.push({ nhom: k, t: d.t });
  const co = dongs.map((x) => ({ ...x, khoa: `${x.nhom}::${x.t}`, so: [...new Set(x.t.match(/\d+/g) || [])], that: loiThayCua(x.nhom, x.t).map((y) => y.q) })).filter((x) => x.that.length);
  // (1) lọc lại biến thể đang có theo luật hiện hành (luật siết thêm thì câu cũ không đạt bị loại); dòng không còn trong sổ thuốc thì bỏ
  const truoc = Object.values(kho.dong).reduce((n, v) => n + v.length, 0), boCu = {}, moi = {};
  for (const x of co) {
    const giu = [];
    for (const c of (kho.dong[x.khoa] || []).map((y) => y.q)) { const li = loc(c, { V, so: x.so, daCo: [...x.that, ...giu] }); if (li) boCu[li.split(":")[0]] = (boCu[li.split(":")[0]] || 0) + 1; else giu.push(c); }
    if (giu.length) moi[x.khoa] = giu.map((q) => ({ q, loai: "bien_the" }));
  }
  kho.dong = moi; luu();
  const sau = Object.values(kho.dong).reduce((n, v) => n + v.length, 0);
  console.log(`lọc lại biến thể cũ: ${truoc} → ${sau} câu · bị loại: ${JSON.stringify(boCu)}`);
  // (2) viết thêm cho dòng chưa đủ DU câu để xoay (câu thật + biến thể). DU = 6 để một câu dùng xong được nghỉ 5 học viên (DL-046).
  const DU = Number(process.argv[3]) || 6;
  const soCau = (x) => new Set([...x.that, ...(kho.dong[x.khoa] || []).map((c) => c.q)]).size;
  const can = co.filter((x) => soCau(x) < DU);
  console.log(`dòng có lời thầy: ${co.length}/${dongs.length} · chưa đủ ${DU} câu, phải viết thêm: ${can.length}`);
  let usd = 0, tong = 0; const bo = {};
  const lam = async (lo, thu) => {
    const p = `Bạn giúp mở rộng vốn câu cho tin nhắn sửa bài piano của thương hiệu Thầy Minh Piano. Mỗi MỤC có một Ý và câu thật thầy đã nhắn. Viết 5 câu BIẾN THỂ cho mỗi mục.
YÊU CẦU:
- Cùng ý với mục đó, không thêm ý mới, không bớt điều kiện. Con số trong Ý giữ NGUYÊN.
- Mỗi câu vào ý theo một cách KHÁC nhau (đổi trật tự ý, đổi từ nối, nêu việc trước rồi lý do sau hoặc ngược lại…). Ngoài thuật ngữ piano và con số, không dùng lại cụm 4 từ liền nào của câu thật hay của câu biến thể khác.
${LUAT}

${GIONG_MOI}

Riêng các câu biến thể này theo đúng phần YÊU CẦU ở trên (nghiêm, chuyên nghiệp, nhiều nhất một từ đệm mỗi câu), kể cả khi sổ giọng cho phép thoải mái hơn.

CÁC MỤC:
${lo.map((x, j) => `[m${j}] Ý: ${x.t}\n   Câu thật: ${x.that.slice(0, 3).map((q) => `“${q}”`).join(" | ")}`).join("\n")}

Trả về DUY NHẤT JSON: {${lo.map((_, j) => `"m${j}":["…"]`).join(",")}}`;
    let j = {}; try { const r = await goi(p); usd += r.usd; j = docJSON(r.text); } catch (e) { console.log(`   lượt ${thu}: AI lỗi (${String(e.message).slice(0, 60)}), bỏ qua, chạy lại lệnh để viết tiếp`); return; }
    lo.forEach((x, k) => {
      const giu = (kho.dong[x.khoa] || []).map((c) => c.q);
      for (const c of (Array.isArray(j["m" + k]) ? j["m" + k] : []).map(gon)) { const li = loc(c, { V, so: x.so, daCo: [...x.that, ...giu] }); if (li) { bo[li.split(":")[0]] = (bo[li.split(":")[0]] || 0) + 1; continue; } giu.push(c); tong++; }
      if (giu.length) kho.dong[x.khoa] = giu.map((q) => ({ q, loai: "bien_the" }));
    });
    luu();
  };
  // hai luồng gọi AI cùng lúc (đã thử 02/12: hai luồng thì bên bán AI vẫn trả lời kịp, năm luồng thì quá chậm)
  const los = []; for (let i = 0; i < can.length; i += 6) los.push(can.slice(i, i + 6));
  let vt = 0; const tho = async () => { while (vt < los.length) { const thu = ++vt; await lam(los[thu - 1], thu); } };
  await Promise.all([tho(), tho()]);
  const v = Object.values(kho.dong);
  console.log(`dòng có biến thể: ${v.length}/${co.length} · đủ ${DU} câu để xoay (thật + biến thể): ${co.filter((x) => soCau(x) >= DU).length}/${co.length} · viết thêm ${tong} câu, tổng ${v.reduce((n, y) => n + y.length, 0)} biến thể · câu mới bị loại: ${JSON.stringify(bo)} · $${usd.toFixed(3)}`);
} else if (viec === "mau") {
  const TEN = { mo: "MỞ", chuyen: "CHUYỂN Ý (khen → chê)", ket: "KẾT khi còn lỗi", ket_qua: "KẾT khi qua bài / đạt còn lưu ý" };
  const soBT = Object.values(kho.dong || {}).reduce((n, v) => n + v.length, 0);
  let s = `# Soát mẫu kho câu (bản Sửa bài, DL-045) · bản 2

Sửa theo lời ông 02/12 tối: câu **mở / chuyển ý / kết chỉ còn câu thật của Thầy Minh**, không còn biến thể AI viết; biến thể chỉ còn ở **thân bài** (nguyên nhân, lý do, cách tập, liều, gửi lại…) và đã lọc lại theo giọng nghiêm, chuyên nghiệp (không "ngó", "tám", không tiếng lóng, không "kkk", nhiều nhất một từ đệm mỗi câu).

Câu nào ông không muốn tool dùng thì nhắn mã câu (A3, B12…). Biến thể thân bài **chưa được dùng** trong tool cho tới khi ông bảo bật.

Dữ liệu riêng: không commit, không gửi ra ngoài.

## PHẦN A · Câu thật đang dùng cho mở / chuyển ý / kết

"…" là chỗ đã lược chi tiết của ca cũ (ngày hẹn, tên lỗi); tool điền theo ca đang viết. Mỗi lượt tool bốc 3 câu làm kiểu, AI viết theo nhịp đó.
`;
  let a = 0;
  for (const cho of ["mo", "chuyen", "ket", "ket_qua"]) {
    s += `\n### ${TEN[cho]}\n\n`;
    for (const x of kho.buoc[cho] || []) { a++; const nh = [x.than && "chỉ khi thân", x.kinh && "chỉ khi học viên không xưng em", x.sl === "mot" && "ca 1 lỗi", x.sl === "nhieu" && "ca từ 2 lỗi"].filter(Boolean).join(", "); s += `- A${a}. ${x.q}${nh ? `  _(${nh})_` : ""}\n`; }
  }
  s += `\n## PHẦN B · Biến thể thân bài (AI viết quanh lời thầy; kho có ${soBT} câu cho ${Object.keys(kho.dong || {}).length} dòng sổ thuốc)\n\nDưới đây là 12 dòng bốc ngẫu nhiên, mỗi dòng 3 biến thể, kèm câu thật để so.\n\n`;
  let b = 0;
  for (const [k, ds] of boc(Object.entries(kho.dong || {}).filter(([, v]) => v.length >= 3), 12)) {
    const [nhom, t] = k.split("::");
    s += `- **Ý:** ${t}\n  - Câu thật: ${loiThayCua(nhom, t).slice(0, 2).map((x) => `“${x.q}”`).join(" · ")}\n${boc(ds, 3).map((x) => { b++; return `  - B${b}. ${x.q}\n`; }).join("")}`;
  }
  const f = D + "so-thuoc/KHO_CAU_SOAT_MAU_02-12.md"; writeFileSync(f, s); console.log(`đã ghi ${a} câu thật và ${b} biến thể mẫu vào ${f}`);
} else console.log("Dùng: node scripts/so-thuoc/kho-cau/dung-kho.mjs buoc | dong | mau");
