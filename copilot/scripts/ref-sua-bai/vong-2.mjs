// 20/11/2026 · CHẤM MÙ VÒNG 2: bản C (ghi chú GV tự do + bối cảnh tool tự lấy + sổ giọng văn + 2 ca mẫu có nhãn).
// Ca lấy MỚI từ Pancake (chỉ đọc) bằng lay-ca-pancake.mjs: buổi sửa bài gần đây do Thầy Minh hoặc thầy Dũng trả lời.
// Mỗi ca 3 bản xáo X/Y/Z: C (model mặc định), C2 (cùng câu lệnh, model mạnh hơn), THẬT (lời thầy thật, giấu tên).
//   node scripts/ref-sua-bai/vong-2.mjs chon      → chọn 12 ca (6 Minh + 6 Dũng nếu đủ), xáo cố định
//   node scripts/ref-sua-bai/vong-2.mjs ghi-chu   → AI rút GHI CHÚ GV tự do từ lời thầy thật (chỉ chẩn đoán + thuốc + giao bài, không giọng)
//   node scripts/ref-sua-bai/vong-2.mjs viet      → viết C và C2
//   node scripts/ref-sua-bai/vong-2.mjs phieu     → phiếu chấm mù + khoá đáp án sha256
//   node scripts/ref-sua-bai/vong-2.mjs mo        → mở đáp án (sau khi founder chấm)
import fs from "node:fs";
import crypto from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { goiAI } from "../../lib/ai.mjs";
import { promptVietC, docJSON, tachPhien } from "../../server/prompts.mjs";
import { GIONG, chonCaMau, caMauText } from "../../server/ref-sua-bai.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DIR = join(ROOT, "data-private", "ref-sua-bai", "vong-2");
const MODEL_C2 = "nghi/gpt-6-astra";
const doc = (f) => JSON.parse(fs.readFileSync(join(DIR, f), "utf8"));
const ghi = (f, x) => fs.writeFileSync(join(DIR, f), typeof x === "string" ? x : JSON.stringify(x, null, 1));
const THU = { "chủ nhật": 0, cn: 0, t2: 1, "thứ 2": 1, "thứ hai": 1, t3: 2, "thứ 3": 2, "thứ ba": 2, t4: 3, "thứ 4": 3, "thứ tư": 3, t5: 4, "thứ 5": 4, "thứ năm": 4, t6: 5, "thứ 6": 5, "thứ sáu": 5, t7: 6, "thứ 7": 6, "thứ bảy": 6 };
function soNgayHen(text) {
  const ds = [...String(text).toLowerCase().matchAll(/(?<![\p{L}\d])(t[2-7]|cn|chủ nhật|thứ (?:[2-7]|hai|ba|tư|năm|sáu|bảy)|mai)(?![\p{L}\d])/gu)];
  const m = ds.at(-1); if (!m) return 3; if (m[1] === "mai") return 1;
  return ((THU[m[1]] - new Date(Date.now() + 7 * 3600e3).getUTCDay() + 7) % 7) || 7;
}
const ngan = (s, n) => (String(s).length > n ? String(s).slice(0, n) + "…" : String(s));
const thatChu = (ca) => ca.thatGV.filter((m) => m.text.trim()).map((m) => m.text.trim());

/** Bối cảnh tool tự lấy, chỉ từ tin TRƯỚC buổi này (không nhìn thấy lời thầy thật). */
function boiCanhCua(ca) {
  const ds = ca.truoc;
  const ps = tachPhien(ds);
  const p = ps.at(-1);
  const lanTruoc = p ? `(${p.ngay}) ` + p.gv.map((i) => ds[i].text.trim()).filter(Boolean).map((t) => ngan(t, 260)).join(" / ") : "";
  const tinGanDay = ds.slice(-18).map((m) => `${m.t.slice(0, 5)} | ${m.vai === "gv" ? "thầy" : "HV"} | ${m.clip ? "[clip] " : ""}${m.anh ? "[ảnh] " : ""}${ngan(m.text.replace(/\n+/g, " / "), 220)}`).join("\n");
  const hvVuaNhan = ca.luotHV.map((m) => `${m.clip ? "[clip] " : ""}${m.anh ? "[ảnh] " : ""}${m.text}`.trim()).filter(Boolean).join(" / ");
  return { lanTruoc: ngan(lanTruoc, 1400), tinGanDay, hvVuaNhan };
}

const cmd = process.argv[2];

if (cmd === "chon") {
  const u = doc("ung-vien.json");
  const lay = (a, n) => a.slice(0, n);
  let m = lay(u.MINH, 6), d = lay(u.DUNG, 6);
  if (m.length < 6) d = lay(u.DUNG, 12 - m.length); if (d.length < 6) m = lay(u.MINH, 12 - d.length);
  let s = 20261123; const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const ds = [...m, ...d]; for (let i = ds.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ds[i], ds[j]] = [ds[j], ds[i]]; }
  ghi("ca.json", ds.map((c, i) => ({ so: i + 1, ...c })));
  console.log(`Chọn ${ds.length} ca: Minh ${m.length}, Dũng ${d.length}`);
}

// 20/11 (founder: "chẳng phải ông có đống file hình REF, vốn dĩ đã có sẵn tên?"): Pancake không biết ai viết
// (165/400 buổi có tin không ghi tên – điểm mù Meta), còn ảnh REF thì đã biết (M = Thầy Minh, D = thầy Dũng).
// Chọn 12 ca REF: chưa từng lên phiếu chấm (không thuộc GIỮ KÍN vòng 1), không bị trích trong sổ giọng văn,
// có lượt học viên nhắn trước lời thầy, lời thầy ≥ 4 bong bóng, không có chỗ xoá tên/link trong lời thầy.
// Các ca này bị loại khỏi ca mẫu khi viết (boQua).
// M013 là ca tâm sự (không phải sửa bài), D026 lượt học viên chỉ còn tên đã xoá ⇒ bỏ.
const KHONG_HOP = ["M013", "D026"];
const TRICH_TRONG_SO_GIONG = [...KHONG_HOP, "M001", "M003", "M004", "M005", "M007", "M010", "M011", "M015", "M017", "M019", "M024", "M028", "M033", "M037", "D012"];
if (cmd === "chon-ref") {
  const REF = join(ROOT, "data-private", "ref-sua-bai");
  const giuKin = new Set(JSON.parse(fs.readFileSync(join(REF, "thu-nghiem-ab", "GIU_KIN.json"), "utf8")).ca);
  const RAC = /^\[LINK\]$|\.MOV$|^drive\.google\.com$|^NOT ACTIVE$|^NTB$|^Hôm (qua|nay)$|^\d{1,2} Thg|^• Video$|Xem thêm$|^NIB$/i;
  const ung = { M: [], D: [] };
  for (const f of fs.readdirSync(join(REF, "ca")).sort()) {
    const j = JSON.parse(fs.readFileSync(join(REF, "ca", f), "utf8"));
    if (giuKin.has(j.ca_id) || TRICH_TRONG_SO_GIONG.includes(j.ca_id) || j.canh_bao_ten || j.canh_bao_chu) continue;
    const l = j.luot.filter((x) => (x.vai === "thay" || x.vai === "hv") && !RAC.test(String(x.text).trim()) && (x.conf ?? 1) >= 0.6);
    // Lượt thầy cần chấm = khối thầy đầu tiên ngay sau một lượt học viên.
    const dau = l.findIndex((x, i) => x.vai === "thay" && i > 0 && l[i - 1].vai === "hv");
    if (dau < 0) continue;
    let cuoi = dau; while (cuoi + 1 < l.length && (l[cuoi + 1].vai === "thay" || String(l[cuoi + 1].text).length <= 40)) cuoi++;
    const thay = l.slice(dau, cuoi + 1).filter((x) => x.vai === "thay");
    if (thay.length < 4 || thay.some((x) => /\[|\]/.test(x.text))) continue;
    let h = dau; while (h > 0 && l[h - 1].vai === "hv") h--;
    const map = (x) => ({ t: "", vai: x.vai === "thay" ? "gv" : "hv", clip: false, anh: false, text: String(x.text).replace(/\s*\[HV\]/g, "") });
    ung[j.ca_id[0]].push({ refId: j.ca_id, convId: null, thay: j.ca_id[0] === "M" ? "MINH" : "DUNG", ngay: "",
      truoc: l.slice(0, h).map(map), luotHV: l.slice(h, dau).map(map), thatGV: thay.map((x) => ({ text: String(x.text) })) });
  }
  let s = 20261125; const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const xao = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
  const ds = xao([...xao(ung.M).slice(0, 6), ...xao(ung.D).slice(0, 6)]).map((c, i) => ({ so: i + 1, ...c }));
  ghi("ca.json", ds);
  console.log(`Đủ điều kiện: Minh ${ung.M.length}, Dũng ${ung.D.length} · chọn ${ds.map((c) => c.refId).join(", ")}`);
}

// Lời thầy thật lấy từ ảnh còn lỗi đọc chữ ("thây", "minh", "lối") ⇒ lộ ngay bản nào là thật. Sửa ĐÚNG lỗi đọc ảnh, giữ nguyên mọi chữ khác;
// bản nào đổi quá 8% ký tự thì giữ bản gốc và báo.
if (cmd === "chuan-chu") {
  const ds = doc("ca.json"); let tong = 0;
  const giong = (a, b) => { const A = a.split(/\s+/), B = new Set(b.split(/\s+/)); return A.filter((w) => B.has(w)).length / Math.max(A.length, 1); };
  for (const ca of ds) {
    const goc = ca.thatGV.map((m) => m.goc ?? m.text);
    const prompt = `Các dòng dưới là tin nhắn tiếng Việt được đọc từ ẢNH CHỤP màn hình nên có lỗi nhận dạng chữ (sai dấu, nhầm ký tự: "thây"→"thầy", "minh"→"mình" khi nghĩa là "mình", "lối"→"lỗi", "chứt"→"chút", "rùi" giữ nguyên vì là văn nói). CHỈ sửa lỗi nhận dạng chữ. GIỮ NGUYÊN văn nói, từ đệm, viết tắt, chữ in hoa, emoji, dấu câu, cách xuống dòng, số dòng. Không thêm, không bớt, không viết lại câu.
${goc.map((t, i) => `${i + 1}. ${t}`).join("\n")}
Trả về DUY NHẤT JSON: {"dong":["...", "..."]} đúng ${goc.length} dòng.`;
    const r = await goiAI("tomTat", prompt, { maxTokens: 3000, choGiay: 150 }); tong += r.usd;
    let moi; try { moi = docJSON(r.text).dong; } catch { moi = null; }
    if (!Array.isArray(moi) || moi.length !== goc.length) { console.log(`${ca.so} giữ gốc (sai số dòng)`); continue; }
    let doi = 0;
    ca.thatGV = goc.map((t, i) => { const ok = giong(t.toLowerCase(), moi[i].toLowerCase()) >= 0.55 && Math.abs(moi[i].length - t.length) <= Math.max(6, t.length * 0.08);
      if (!ok) doi++; return { goc: t, text: ok ? moi[i] : t }; });
    console.log(`${ca.so} · ${ca.refId} · ${doi ? doi + " dòng giữ gốc vì đổi nhiều" : "ok"} · $${r.usd.toFixed(3)}`);
  }
  ghi("ca.json", ds); console.log(`Xong chuẩn chữ · $${tong.toFixed(3)}`);
}

if (cmd === "ghi-chu") {
  const ds = doc("ca.json"); const out = {}; let tong = 0;
  for (const ca of ds) {
    const prompt = `Đây là lời một giáo viên piano nhắn cho học viên sau khi xem clip. Hãy rút ra GHI CHÚ GV: những gì giáo viên sẽ gõ nhanh cho trợ lý, như nói với đồng nghiệp.
CHỈ GIỮ quyết định chuyên môn: kết quả (qua hay tập lại); điều làm tốt về kỹ thuật; từng lỗi kèm vị trí (ô, giây, tay, ngón, nốt); lỗi nào nặng nhất nếu giáo viên nói; cách tập (thuốc) đúng như giáo viên kê; giao bài gì, bao nhiêu ô; chỗ khó của bài mới nếu giáo viên có nói; trả lời câu hỏi của học viên nếu có (chỉ ý chính); nếu giáo viên có gửi kèm hình hoặc clip hướng dẫn (vd "xem hình này", "đây em xem nha") thì ghi "(gửi kèm hình/clip hướng dẫn: về cái gì)".
BỎ HẾT phần giọng văn: lời chào, câu đùa, lời khen kiểu cảm thán, so sánh văn vẻ, lời động viên, câu hẹn. Gạch đầu dòng, viết tắt được, tối đa 90 chữ. KHÔNG thêm gì giáo viên không nói.
LỜI GIÁO VIÊN:
${thatChu(ca).map((t) => "- " + t).join("\n")}
Trả về DUY NHẤT JSON: {"flow":0|1|2,"ghi_chu":"...","bai":"tên bài đang tập nếu rõ, hoặc \\"\\"","cap":"cặp xưng hô, vd: thầy – em / thầy – chị / thầy – anh / thầy – cô / thầy – bé (phụ huynh)"}
flow: 0 = chưa đạt, tập lại; 1 = cho qua bài/đoạn mới nhưng còn nhắc lỗi; 2 = cho qua, không lỗi.`;
    const r = await goiAI("tomTat", prompt, { maxTokens: 1200, choGiay: 150 });
    const j = docJSON(r.text); tong += r.usd;
    out[ca.so] = { flow: Number(j.flow) || 0, ghiChuGV: String(j.ghi_chu || ""), bai: j.bai || "", cap: j.cap || "", hen: soNgayHen(thatChu(ca).join(" ")) };
    console.log(`${ca.so} · ${ca.thay} · flow ${out[ca.so].flow} · $${r.usd.toFixed(3)}`);
  }
  ghi("ghi-chu-gv.json", out); console.log(`Xong ghi chú · $${tong.toFixed(3)}`);
}

if (cmd === "viet") {
  const ds = doc("ca.json"), gc = doc("ghi-chu-gv.json"); const out = {}; let tong = 0;
  for (const ca of ds) {
    const g = gc[ca.so];
    const form = { flow: g.flow, hen: g.hen, ghiChuGV: g.ghiChuGV, khongDua: false };
    const card = { xung_ho: { cap: g.cap, tep: /bé|phụ huynh/i.test(g.cap) ? "Trẻ em/Phụ huynh" : "" }, dang_tap: { bai: g.bai || "" }, loi_cu: [] };
    const mau = chonCaMau({ flow: g.flow, loiText: g.ghiChuGV, cap: g.cap }, { soMinh: 1, soDung: 1, boQua: ds.map((c) => c.refId).filter(Boolean) });
    const ref = { giong: GIONG, caMau: caMauText(mau, { banC: true }) };
    const p = promptVietC(card, form, { ...boiCanhCua(ca), luuY: "(chưa quét trong thử nghiệm này)" }, ref);
    const [a, b] = await Promise.all([
      goiAI("vietNhap", p, { maxTokens: 3000, choGiay: 180 }),
      goiAI("vietNhap", p, { maxTokens: 3000, choGiay: 180, model: MODEL_C2 }),
    ]);
    tong += a.usd + b.usd;
    const bb = (r) => { try { return docJSON(r.text).bubbles || []; } catch { return ["(lỗi định dạng)"]; } };
    out[ca.so] = { C: bb(a), C2: bb(b), mau: mau.map((c) => c.id), modelThat: [a.modelThat, b.modelThat], usd: [a.usd, b.usd] };
    console.log(`${ca.so} · C ${out[ca.so].C.length} bb · C2 ${out[ca.so].C2.length} bb · mẫu ${out[ca.so].mau} · $${(a.usd + b.usd).toFixed(3)} · chạy ${a.modelThat} / ${b.modelThat}`);
  }
  ghi("nhap.json", out); console.log(`Xong viết · $${tong.toFixed(3)}`);
}

if (cmd === "phieu") {
  const ds = doc("ca.json"), gc = doc("ghi-chu-gv.json"), nh = doc("nhap.json");
  let s = 20261124; const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const dapAn = {};
  const khoi = (arr) => arr.map((b) => "> " + String(b).replace(/\n/g, "\n> ")).join("\n>\n");
  let md = `# CHẤM MÙ VÒNG 2: NHÁP SỬA BÀI (${ds.length} ca mới từ Pancake)

Mỗi ca có **3 bản X, Y, Z**. Một bản là **lời thầy thật** đã gửi học viên (giấu tên người viết), hai bản do Trợ lý viết từ cùng ghi chú GV. Ông không biết bản nào là bản nào.

**Ông chấm từng bản một câu:** \`ngay\` (gửi được ngay), \`nhẹ\` (sửa nhẹ rồi gửi), \`không\` (không gửi được).
Bản nào không phải \`ngay\` thì ghi thêm chữ cái cho chỗ hỏng: **G** = giọng, **S** = sư phạm (sai thuốc, sai ưu tiên, bịa), **C** = cá nhân hoá (không bám học viên).

Mẫu trả lời trong chat: \`1X ngay, 1Y nhẹ G, 1Z không GS, 2X …\`. Không cần viết lý do; ca nào ông muốn nói thêm thì cứ nói.

`;
  for (const ca of ds) {
    const g = gc[ca.so], n = nh[ca.so], bc = boiCanhCua(ca);
    const ban = [["C", n.C], ["C2", n.C2], ["THAT", thatChu(ca)]];
    for (let i = ban.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ban[i], ban[j]] = [ban[j], ban[i]]; }
    dapAn[ca.so] = { convId: ca.convId, thay: ca.thay, X: ban[0][0], Y: ban[1][0], Z: ban[2][0] };
    md += `---\n\n## ${ca.so}.\n\n**Học viên vừa nhắn:** ${bc.hvVuaNhan || "(chỉ gửi clip)"}\n\n**${ca.convId ? "Lần trước thầy dặn (tool tự lấy)" : "Đoạn chat trước đó trong ảnh"}:** ${ngan(bc.lanTruoc || (ca.truoc.length ? ca.truoc.map((m) => (m.vai === "gv" ? "thầy: " : "HV: ") + m.text).join(" / ") : "(không có)"), 500)}\n\n**Ghi chú GV:** ${["Chưa đạt, tập lại", "Qua bài, còn lỗi nhỏ", "Qua bài, không lỗi"][g.flow]}. ${g.ghiChuGV.replace(/\n+/g, " · ")}\n\n`;
    ["X", "Y", "Z"].forEach((k, i) => { md += `**Bản ${k}**\n\n${khoi(ban[i][1])}\n\n`; });
    md += `**Ông chấm:** ${ca.so}X … · ${ca.so}Y … · ${ca.so}Z …\n\n`;
  }
  const str = JSON.stringify(dapAn); const sha = crypto.createHash("sha256").update(str).digest("hex");
  ghi("DAP_AN_KHOA.json", str); ghi("khoa.txt", `Đáp án X/Y/Z khoá lúc ${new Date().toISOString()} · sha256 ${sha}\n`);
  ghi("CHAM_MU_VONG_2.md", md);
  console.log(`Phiếu: ${join(DIR, "CHAM_MU_VONG_2.md")}\nKhoá đáp án sha256 ${sha}`);
}

if (cmd === "mo") {
  const str = fs.readFileSync(join(DIR, "DAP_AN_KHOA.json"), "utf8"); const sha = crypto.createHash("sha256").update(str).digest("hex");
  console.log(fs.readFileSync(join(DIR, "khoa.txt"), "utf8").includes(sha) ? `Đáp án nguyên vẹn (sha ${sha.slice(0, 12)}…)` : "CẢNH BÁO: đáp án đã bị sửa sau khi khoá!");
  console.log(JSON.stringify(JSON.parse(str), null, 1));
}
