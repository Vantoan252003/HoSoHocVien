// 20/11/2026 · Thử nghiệm A/B viết nháp sửa bài: A = câu lệnh hiện tại; B = A + SỔ TAY SỬA BÀI + 2–3 ca mẫu REF.
// Chạy trên 12 ca GIỮ KÍN (không dùng khi chưng cất sổ tay, không làm ca mẫu). Founder chấm mù X/Y.
//   node scripts/ref-sua-bai/ab-viet.mjs ghi-chu   → AI rút "ghi chú GV" ngắn từ lời thầy thật (đầu vào chung cho A và B)
//   node scripts/ref-sua-bai/ab-viet.mjs viet      → viết A và B cho từng ca
//   node scripts/ref-sua-bai/ab-viet.mjs phieu     → lập phiếu chấm mù (X/Y xáo theo seed), khoá đáp án bằng sha256
//   node scripts/ref-sua-bai/ab-viet.mjs mo        → (sau khi founder chấm) mở đáp án và đếm
import fs from "node:fs";
import crypto from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { goiAI } from "../../lib/ai.mjs";
import { promptViet, docJSON } from "../../server/prompts.mjs";
import { SO_TAY, chonCaMau, caMauText } from "../../server/ref-sua-bai.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DIR = join(ROOT, "data-private", "ref-sua-bai");
const AB = join(DIR, "thu-nghiem-ab");
const giuKin = JSON.parse(fs.readFileSync(join(AB, "GIU_KIN.json"), "utf8")).ca;
const docCa = (id) => JSON.parse(fs.readFileSync(join(DIR, "ca", id + ".json"), "utf8"));
const RAC = /^\[LINK\]$|\.MOV$|^drive\.google\.com$|^NOT ACTIVE$|^NTB$|^Hôm (qua|nay)$|^\d{1,2} Thg|^• Video$/i;
const THU = { "chủ nhật": 0, cn: 0, t2: 1, "thứ 2": 1, "thứ hai": 1, t3: 2, "thứ 3": 2, "thứ ba": 2, t4: 3, "thứ 4": 3, "thứ tư": 3, t5: 4, "thứ 5": 4, "thứ năm": 4, t6: 5, "thứ 6": 5, "thứ sáu": 5, t7: 6, "thứ 7": 6, "thứ bảy": 6 };
// Ngày hẹn trong lời thầy ("T5", "thứ 6", "mai") → số ngày kể từ hôm nay, để A và B hẹn cùng một ngày.
function soNgayHen(text) {
  // Lấy lần nhắc CUỐI (câu hẹn thường ở cuối lượt sửa), không phải lần đầu.
  const ds = [...String(text).toLowerCase().matchAll(/(?<![\p{L}\d])(t[2-7]|cn|chủ nhật|thứ (?:[2-7]|hai|ba|tư|năm|sáu|bảy)|mai)(?![\p{L}\d])/gu)];
  const m = ds.at(-1);
  if (!m) return 3;
  if (m[1] === "mai") return 1;
  const homNay = new Date(Date.now() + 7 * 3600e3).getUTCDay();
  return ((THU[m[1]] - homNay + 7) % 7) || 7;
}
const lam = (id) => {
  const c = docCa(id);
  const luot = c.luot.filter((x) => (x.vai === "thay" || x.vai === "hv") && !RAC.test(String(x.text).trim()));
  const thay = luot.filter((x) => x.vai === "thay").map((x) => x.text);
  const hv = luot.filter((x) => x.vai === "hv").map((x) => x.text).slice(-3).join(" / ");
  return { c, thay, hv };
};

const cmd = process.argv[2];

if (cmd === "ghi-chu") {
  const out = {};
  let tong = 0;
  for (const id of giuKin) {
    const { c, thay, hv } = lam(id);
    const prompt = `Đây là lời một giáo viên piano đã nhắn cho học viên sau khi xem clip. Hãy rút lại thành GHI CHÚ NGẮN như giáo viên tự gõ nhanh vào ô trước khi nhờ trợ lý viết (gạch ý, viết tắt được, KHÔNG văn hoa, KHÔNG câu đùa, KHÔNG lời chào). Giữ đúng vị trí (ô nhịp, giây, tay, ngón, nốt) và đúng bài giao tiếp theo.
LỜI GIÁO VIÊN:
${thay.map((t) => "- " + t).join("\n")}
Trả về DUY NHẤT JSON: {"flow":0|1|2,"khen":"...","loi_moi":"...","can_tap":"...","ghi_chu":"bài giao tiếp theo / lưu ý khác","bai":"tên bài đang tập nếu có, hoặc \\"\\""}
flow: 0 = chưa đạt, tập lại; 1 = đạt, qua bài nhưng còn lỗi nhỏ; 2 = đạt, không có lỗi.`;
    const r = await goiAI("tomTat", prompt, { maxTokens: 1200, choGiay: 150 });
    const j = docJSON(r.text);
    tong += r.usd;
    out[id] = { flow: Number(j.flow) || 0, khen: j.khen || "", loiMoi: j.loi_moi || "", canTap: j.can_tap || "", ghiChu: j.ghi_chu || "", bai: j.bai || "",
      hen: soNgayHen(thay.join(" ")), cap: `thầy – ${c.nhan_so_bo.goi_hoc_vien === "cô/chú" ? "cô" : c.nhan_so_bo.goi_hoc_vien === "mình" ? "chị" : c.nhan_so_bo.goi_hoc_vien}`, hv };
    console.log(`${id} · $${r.usd.toFixed(3)} · flow ${out[id].flow}`);
  }
  fs.writeFileSync(join(AB, "ghi-chu-gv.json"), JSON.stringify(out, null, 1));
  console.log(`Xong ghi chú · $${tong.toFixed(3)}`);
}

if (cmd === "viet") {
  const gc = JSON.parse(fs.readFileSync(join(AB, "ghi-chu-gv.json"), "utf8"));
  const out = {};
  let tong = 0;
  for (const id of giuKin) {
    const g = gc[id];
    g.hen = soNgayHen(lam(id).thay.join(" "));
    const form = { flow: g.flow, khen: g.khen, loiMoi: g.loiMoi, canTap: g.canTap, ghiChu: g.ghiChu, hen: g.hen, tacVu: "Sửa bài", loiCu: [] };
    const card = { xung_ho: { cap: g.cap }, dang_tap: { bai: g.bai || "(chưa rõ)" }, lan_truoc: {} };
    const ds = chonCaMau({ flow: g.flow, loiText: [g.loiMoi, g.canTap].join(" "), cap: g.cap });
    const ref = { soTay: SO_TAY, caMau: caMauText(ds) };
    const [a, b] = await Promise.all([
      goiAI("vietNhap", promptViet(card, form, g.hv, null), { maxTokens: 2500, choGiay: 150 }),
      goiAI("vietNhap", promptViet(card, form, g.hv, ref), { maxTokens: 2500, choGiay: 150 }),
    ]);
    tong += a.usd + b.usd;
    out[id] = { A: docJSON(a.text).bubbles || [], B: docJSON(b.text).bubbles || [], caMau: ds.map((c) => c.id) };
    console.log(`${id} · A ${out[id].A.length} bong bóng · B ${out[id].B.length} bong bóng · mẫu ${out[id].caMau.join(",")} · $${(a.usd + b.usd).toFixed(3)}`);
  }
  fs.writeFileSync(join(AB, "nhap-ab.json"), JSON.stringify(out, null, 1));
  console.log(`Xong viết · $${tong.toFixed(3)}`);
}

if (cmd === "phieu") {
  const gc = JSON.parse(fs.readFileSync(join(AB, "ghi-chu-gv.json"), "utf8"));
  const nh = JSON.parse(fs.readFileSync(join(AB, "nhap-ab.json"), "utf8"));
  let s = 20261120; const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const dapAn = {};
  let md = `# CHẤM MÙ NHÁP SỬA BÀI (12 ca)\n\nMỗi ca có cùng ghi chú GV, hai bản nháp X và Y do Trợ lý viết. Một bản là cách viết hiện tại, một bản có học từ REF. Ông không biết bản nào là bản nào.\n\n**Ông chấm:** bản nào ra chất Thầy Minh Piano hơn (giọng, sự khéo, cách chỉ lỗi và giao thuốc), và có bản nào **không dám gửi** không.\nTrả lời trong chat theo mẫu: \`1 X\`, \`2 Y\`, \`3 ngang\`, … thêm "X không gửi được" nếu có.\n\n`;
  giuKin.forEach((id, i) => {
    const g = gc[id], n = nh[id];
    const xLaA = r() < 0.5;
    dapAn[i + 1] = { id, X: xLaA ? "A" : "B", Y: xLaA ? "B" : "A" };
    const X = xLaA ? n.A : n.B, Y = xLaA ? n.B : n.A;
    md += `---\n\n## ${i + 1}.\n\n**Học viên nhắn:** ${g.hv || "(chỉ gửi clip)"}\n\n**Ghi chú GV:** ${["Chưa đạt, tập lại", "Đạt, qua bài, còn lỗi nhỏ", "Đạt, không lỗi"][g.flow]} · Khen: ${g.khen || "(trống)"} · Lỗi: ${g.loiMoi || "(không)"} · Cần tập: ${g.canTap || "(không)"} · Ghi chú: ${g.ghiChu || "(không)"}\n\n`;
    md += `**Bản X**\n\n${X.map((b) => "> " + b.replace(/\n/g, "\n> ")).join("\n>\n")}\n\n**Bản Y**\n\n${Y.map((b) => "> " + b.replace(/\n/g, "\n> ")).join("\n>\n")}\n\n**Ông chấm:** X · Y · ngang · (không gửi được: …)\n\n`;
  });
  const dapAnStr = JSON.stringify(dapAn);
  const sha = crypto.createHash("sha256").update(dapAnStr).digest("hex");
  fs.writeFileSync(join(AB, "DAP_AN_KHOA.json"), dapAnStr);
  fs.writeFileSync(join(AB, "khoa.txt"), `Đáp án X/Y khoá lúc ${new Date().toISOString()} · sha256 ${sha}\n`);
  fs.writeFileSync(join(DIR, "CHAM_MU_NHAP_SUA_BAI.md"), md);
  console.log(`Phiếu: ${join(DIR, "CHAM_MU_NHAP_SUA_BAI.md")}\nKhoá đáp án sha256 ${sha}`);
}

if (cmd === "mo") {
  const dapAnStr = fs.readFileSync(join(AB, "DAP_AN_KHOA.json"), "utf8");
  const sha = crypto.createHash("sha256").update(dapAnStr).digest("hex");
  const khoa = fs.readFileSync(join(AB, "khoa.txt"), "utf8");
  console.log(khoa.includes(sha) ? `Đáp án nguyên vẹn (sha ${sha.slice(0, 12)}…)` : "CẢNH BÁO: đáp án đã bị sửa sau khi khoá!");
  console.log(JSON.stringify(JSON.parse(dapAnStr), null, 1));
}
