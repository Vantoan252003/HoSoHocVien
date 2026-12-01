// 20/11: THỬ NGHIỆM A/B CHEMISTRY (founder duyệt "Chạy thử nghiệm").
// Câu hỏi: Chemistry cần Reference đối chiếu có chiều sâu (bản B), hay AI đọc nghĩa + luật v0.5 (bản A) là đủ?
// - Bộ chấm: 36 ca blind đợt 1 (Claude đã xem nhãn ⇒ số tuyệt đối LẠC QUAN, chỉ dùng để SO A với B, không dùng nghiệm thu).
// - Reference của B chỉ lấy từ bộ HIỆU CHUẨN (không lấy ca đợt 1, không lấy ca giữ kín cho đợt 2).
// - CHỈ ĐỌC Pancake. Gọi AI qua lib/ai.mjs (có trần chi ngày + trần từng học viên). Dữ liệu ở data-private (không lên git).
// Dùng:
//   node scripts/chemistry-ab.mjs tai dot1|hieuchuan     → lưu bản chép tin nhắn (240 tin gần nhất) vào bộ đệm
//   node scripts/chemistry-ab.mjs goi-y-ref               → gợi ý ca hiệu chuẩn dễ nhầm để soạn Reference
//   node scripts/chemistry-ab.mjs soan-ref <đuôi mã…>     → AI soạn nháp Reference cho các ca hiệu chuẩn (biết màu founder)
//   node scripts/chemistry-ab.mjs khoa A|B                → khoá thiết kế (prompt + luật quyết định) bằng sha256 TRƯỚC khi chạy
//   node scripts/chemistry-ab.mjs chay A|B                → chấm 36 ca đợt 1
//   node scripts/chemistry-ab.mjs cham                    → so A/B với nhãn founder
import fs from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { goiAI, theoHoiThoai } from "../lib/ai.mjs";
import { layTinNhan } from "../server/pancake.mjs";
import { tachPhien } from "../server/prompts.mjs";
import { docKho, docLuuY, ngayTheoNguon } from "../server/lich-su-cu.mjs";

const KHO = "data-private/chemistry-nhan", BL = join(KHO, "blind"), OUT = join(KHO, "thu-nghiem-ab");
const CACHE = join(OUT, "cache"); fs.mkdirSync(CACHE, { recursive: true });
const lenh = process.argv[2], thamSo = process.argv.slice(3);
const docJ = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const sha = (s) => createHash("sha256").update(s).digest("hex");
const fileId = (id) => encodeURIComponent(id) + ".json";

// ---- tập ca ----
const dot1 = docJ(join(BL, "dang-chay.json")).ids;
const LOAI_KHOI_CHINH = ["377733953001639_26653288267700046" /* #32 khoá trên dữ liệu thiếu */];
const hieuChuan = fs.readdirSync(KHO).filter((f) => f.endsWith(".json")).map((f) => docJ(join(KHO, f)));
const giuKin = new Set((fs.existsSync(join(BL, "du-tru-dot-2", "NGHI_DO_2_DAY_DU.md")) ? fs.readFileSync(join(BL, "du-tru-dot-2", "NGHI_DO_2_DAY_DU.md"), "utf8") : "")
  .split("\n").filter((l) => /^\d+\. \[ \]/.test(l)).map((l) => l.match(/…(\d{8})/)?.[1]).filter(Boolean));
const daGanHC = new Set(hieuChuan.map((x) => x.convId.slice(-8)));
for (const s of daGanHC) giuKin.delete(s); // ca nghi đỏ founder ĐÃ gán là hiệu chuẩn; phần còn lại là GIỮ KÍN cho đợt 2

async function tai(id) {
  const f = join(CACHE, fileId(id));
  if (fs.existsSync(f)) return docJ(f);
  const { list, meta } = await layTinNhan(id, 240);
  const v = { id, luc: new Date().toISOString(), list, meta }; fs.writeFileSync(f, JSON.stringify(v)); return v;
}

// ---- code khoanh vùng (không kết luận màu) ----
const ngan = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };
function banChep(list) {
  const L = []; let clip = 0;
  const xa = () => { if (clip) { L.push(`   [HV gửi ${clip} clip/link bài]`); clip = 0; } };
  for (const m of list) {
    if (m.vai === "hv" && m.clip && !(m.text || "").replace(/https?:\S+/g, "").trim()) { clip++; continue; }
    xa();
    const ai = m.vai === "hv" ? "HV" : "GV";
    const nd = [m.like ? "[sticker LIKE]" : m.sticker ? "[sticker]" : "", m.anh ? "[ảnh]" : "", m.clip ? "[clip/link]" : "",
      ngan(m.text, m.vai === "hv" ? 450 : 220)].filter(Boolean).join(" ");
    if (nd) L.push(`${m.t.slice(0, 10)} ${ai}: ${nd}`);
  }
  xa(); return L.join("\n");
}
function sanSang(id, c) {
  const list = c.list, phien = tachPhien(list);
  const hvChu = list.filter((m) => m.vai === "hv" && !m.clip && (m.text || "").trim().length > 0).length;
  const kho = docKho(id), ly = docLuuY(id);
  const luuY = [...(kho?.suCo ?? []), ...(ly?.ds ?? [])].map(ngayTheoNguon)
    .sort((a, b) => String(a.lucGoc || "").localeCompare(String(b.lucGoc || "")))
    .map((x) => `- ${x.ngay} · ${x.loai} · mức ${x.muc_do || "?"} · ${x.tinh_trang || x.trang_thai || ""}: ${ngan(x.tom_tat, 260)}`);
  const ghiChu = (c.meta.ghiChu || []).slice(-6).map((n) => `- ${n.t.slice(0, 10)}: ${ngan(n.text, 200)}`);
  return { soPhien: phien.length, hvChu, soLike: list.filter((m) => m.like).length, tu: list[0]?.t?.slice(0, 10), den: list.at(-1)?.t?.slice(0, 10),
    tomCu: kho?.tomLuoc ? ngan(kho.tomLuoc, 900) : "", luuY, ghiChu, banChep: banChep(list) };
}

// ---- prompt ----
const LUAT_V05 = fs.readFileSync(new URL("./chemistry-luat-v05.txt", import.meta.url), "utf8");
const REF_B = join(OUT, "REFERENCE_B.md");
function prompt(id, s, banB) {
  const ref = banB ? `\n\n## REFERENCE ĐỐI CHIẾU (founder đã xác nhận; ca thật khác học viên đang chấm)\n${fs.readFileSync(REF_B, "utf8")}` : "";
  return `${LUAT_V05}${ref}

## DỮ LIỆU HỌC VIÊN CẦN CHẤM
Code đếm sẵn (chắc chắn): ${s.soPhien} phiên sửa bài (HV gửi clip, thầy nhận xét) · ${s.hvChu} tin chữ của HV · ${s.soLike} sticker LIKE · khung tin: ${s.tu} → ${s.den} (240 tin gần nhất).
${s.tomCu ? `Tóm tắt phần lịch sử CŨ hơn khung tin (AI tóm trước đó): ${s.tomCu}\n` : ""}Khối CẦN LƯU Ý trên TOÀN BỘ lịch sử (AI tóm trước đó, có thể sai mức độ; lời phàn nàn ngoài khung tin chỉ còn bản tóm):
${s.luuY.join("\n") || "- (không có mục nào)"}
Ghi chú nội bộ Pancake (nhân viên viết):
${s.ghiChu.join("\n") || "- (không có)"}

Bản chép 240 tin gần nhất (cũ → mới; tin thầy cắt ngắn):
${s.banChep}

## TRẢ LỜI
Chỉ trả về MỘT khối JSON, không chữ nào khác:
{"mau":"xanh|vang|do|chua_ro","chac":"cao|vua|thap",
 "phep_thu_goc":{"co_the":true|false,"cau_personal":"câu personal thầy có thể nói (nếu CÓ THỂ), hoặc rỗng","tin_goc":"trích tin HV làm chất liệu, hoặc rỗng"},
 "phan_nan":[{"ngay":"dd/mm/yyyy","trich":"trích câu HV hoặc tóm tắt nếu ngoài khung","thien_chi":"con|mat","commit_sau":"con|khong|chua_ro","bang_chung_sau":"trích tin sau đó"}],
 "do_bat_luc":"dd/mm/yyyy hoặc rỗng","phuc_hoi":"đếm phiên xanh đúng chất sau mốc đỏ, hoặc rỗng",
 "du_lieu_toi_thieu":true|false,
 "can_cu":["trích tin gốc 1","trích tin gốc 2"],
 "ly_do":"2-3 câu: vì sao màu này, vì sao KHÔNG phải màu kề bên"}`;
}
const layJSON = (t) => { const a = t.indexOf("{"), b = t.lastIndexOf("}"); return JSON.parse(t.slice(a, b + 1)); };

// ---- lệnh ----
if (lenh === "tai") {
  const ids = thamSo[0] === "hieuchuan" ? hieuChuan.map((x) => x.convId).filter((id) => !dot1.includes(id)) : dot1;
  let i = 0; for (const id of ids) { await tai(id); if (++i % 10 === 0) console.log(`… ${i}/${ids.length}`); }
  console.log(`Đã lưu ${ids.length} bản chép.`);
}

if (lenh === "thu") { // chạy thử 1 ca HIỆU CHUẨN (không phải đợt 1) để kiểm prompt trước khi khoá
  const x = hieuChuan.find((h) => h.convId.endsWith(thamSo[0]));
  if (!x || dot1.includes(x.convId)) throw new Error("Chỉ thử trên ca hiệu chuẩn ngoài đợt 1.");
  const c = await tai(x.convId), s = sanSang(x.convId, c), p = prompt(x.convId, s, false);
  console.log(`prompt ${p.length} ký tự · founder: ${x.mau}`);
  if (thamSo[1] === "in") { console.log(p.slice(-3500)); process.exit(0); }
  const out = await theoHoiThoai(x.convId, () => goiAI("tomTat", p, { maxTokens: 3000 }));
  console.log(`$${out.usd.toFixed(3)} · ${out.model}\n${out.text}`);
}

if (lenh === "goi-y-ref") {
  const ids = hieuChuan.filter((x) => !dot1.includes(x.convId) && !giuKin.has(x.convId.slice(-8)));
  const CUOI = /haha|hihi|hehe|kkk|=\)\)|:\)\)|🤣|😂|😆|😝|😜|🤪|😁|lol/i, CAM_ON = /(cảm ơn|cám ơn|thank).{0,40}(nhiều|lắm|rất|quá|vô cùng|!{2,}|❤|🥰|😍)/i;
  const r = [];
  for (const x of ids) {
    const c = await tai(x.convId); const hv = c.list.filter((m) => m.vai === "hv" && !m.clip), N = Math.max(1, hv.length);
    const diem = (hv.filter((m) => CUOI.test(m.text)).length + hv.filter((m) => CAM_ON.test(m.text)).length) / N * 100 + 2 * hv.filter((m) => m.sticker && !m.like).length / N * 100;
    const pn = [...(docKho(x.convId)?.suCo ?? []), ...(docLuuY(x.convId)?.ds ?? [])].filter((y) => /Phàn nàn|Chờ phản hồi|Đòi quyền|bực bội|Dọa bỏ/.test(y.loai || "")).length;
    r.push({ duoi: x.convId.slice(-8), ten: c.meta.name, mau: x.mau, lyDo: x.lyDo, diem: Math.round(diem), pn, soTin: hv.length });
  }
  for (const m of ["xanh", "vang", "do"]) { console.log(`\n== ${m}`); r.filter((x) => x.mau === m).sort((a, b) => a.diem - b.diem).forEach((x) => console.log(`${x.duoi} ${x.ten} · điểm xanh ${x.diem} · ${x.pn} mục phàn nàn · ${x.soTin} tin HV${x.lyDo ? " · LÝ DO: " + x.lyDo : ""}`)); }
}

if (lenh === "soan-ref") {
  const ra = [];
  for (const duoi of thamSo) {
    const x = hieuChuan.find((h) => h.convId.endsWith(duoi)); if (!x) { console.log("không thấy", duoi); continue; }
    if (dot1.includes(x.convId) || giuKin.has(duoi)) throw new Error("Không được lấy ca đợt 1 / ca giữ kín làm Reference: " + duoi);
    const c = await tai(x.convId), s = sanSang(x.convId, c);
    const p = `${LUAT_V05}

## VIỆC CẦN LÀM: SOẠN MỘT "REFERENCE ĐỐI CHIẾU"
Founder ĐÃ XÁC NHẬN học viên này là: ${x.mau.toUpperCase()}${x.lyDo ? ` (founder ghi: "${x.lyDo}")` : ""}.
Không được đổi màu. Đọc dữ liệu và viết reference NGẮN (tối đa 120 chữ) theo đúng mẫu, chỉ dựa trên tin có thật, trích nguyên văn ngắn:
- Màu: …
- Bằng chứng quyết định: 1–3 trích tin gốc (kèm ngày)
- Vì sao KHÔNG phải màu kề bên: …
- Mốc thời gian (nếu từng đỏ rồi hồi phục, hoặc phàn nàn rồi vẫn commit): …
Không ghi tên học viên.

## DỮ LIỆU
${s.soPhien} phiên · ${s.hvChu} tin chữ HV · ${s.soLike} LIKE
CẦN LƯU Ý:\n${s.luuY.join("\n") || "- (không)"}
Bản chép:\n${s.banChep}`;
    const out = await theoHoiThoai(x.convId, () => goiAI("tomTat", p, { maxTokens: 2500 }));
    ra.push(`### Ref …${duoi} (${x.mau})\n${out.text}\n`);
    console.log(`…${duoi} xong · $${out.usd.toFixed(3)}`);
  }
  fs.writeFileSync(join(OUT, "REFERENCE_B_NHAP.md"), ra.join("\n"));
  console.log("Ghi data-private/chemistry-nhan/thu-nghiem-ab/REFERENCE_B_NHAP.md");
}

const LUAT_QUYET_DINH = `Luật quyết định (chốt trước khi chạy): so trên 36 ca chính của đợt 1 (bỏ #11 không phải học viên, bỏ #32 dữ liệu thiếu).
B khớp hơn A từ 3 ca trở lên ⇒ làm Reference đối chiếu (quy mô nhỏ). Chênh 2 ca ⇒ không làm Reference sâu, chỉ thêm 2–3 cặp đối chiếu vào văn bản framework. Chênh ≤ 1 ca hoặc B kém hơn ⇒ bỏ Reference, đi blind đợt 2 bằng bản A.
⚪ của AI tính là không khớp; báo riêng tỷ lệ ⚪. Báo riêng lỗi 🔴→🟢, 🔴→🟡, 🟡→🟢.`;

if (lenh === "khoa") {
  const ban = thamSo[0]; if (!["A", "B"].includes(ban)) throw new Error("khoa A|B");
  const fK = join(OUT, `khoa-${ban}.txt`); if (fs.existsSync(fK)) throw new Error("Bản này đã khoá.");
  const noiDung = JSON.stringify({ ban, luat: LUAT_V05, ref: ban === "B" ? fs.readFileSync(REF_B, "utf8") : null, mauPrompt: prompt("ID", { soPhien: 0, hvChu: 0, soLike: 0, tu: "", den: "", tomCu: "", luuY: [], ghiChu: [], banChep: "" }, false), luatQuyetDinh: LUAT_QUYET_DINH, scriptSha: sha(fs.readFileSync(new URL(import.meta.url), "utf8")) });
  fs.writeFileSync(join(OUT, `thiet-ke-${ban}.json`), noiDung);
  fs.writeFileSync(fK, `Bản ${ban} · khoá lúc ${new Date().toISOString()} · sha256 ${sha(noiDung)}\n`);
  console.log(fs.readFileSync(fK, "utf8"));
}

if (lenh === "chay") {
  const ban = thamSo[0]; if (!fs.existsSync(join(OUT, `khoa-${ban}.txt`))) throw new Error(`Chưa khoá thiết kế bản ${ban}.`);
  const dir = join(OUT, ban); fs.mkdirSync(dir, { recursive: true });
  let i = 0, usd = 0;
  for (const id of dot1) {
    i++; const f = join(dir, fileId(id)); if (fs.existsSync(f)) continue;
    try {
      const c = await tai(id), s = sanSang(id, c);
      const out = await theoHoiThoai(id, () => goiAI("tomTat", prompt(id, s, ban === "B"), { maxTokens: 3000 }));
      usd += out.usd; let kq; try { kq = layJSON(out.text); } catch { kq = { mau: "loi_json", tho: out.text.slice(0, 2000) }; }
      fs.writeFileSync(f, JSON.stringify({ id, ban, luc: new Date().toISOString(), model: out.model, usd: out.usd, kq }, null, 1));
      console.log(`[${i}/${dot1.length}] …${id.slice(-5)} · $${out.usd.toFixed(3)} · ${kq.mau === "loi_json" ? "LỖI JSON" : "ok"}`); // không in màu ra màn hình
    } catch (e) { console.log(`[${i}/${dot1.length}] …${id.slice(-5)} LỖI: ${String(e.message).slice(0, 120)}`); }
  }
  console.log(`Xong bản ${ban} · chi lượt này ≈ $${usd.toFixed(2)}`);
}

if (lenh === "cham") {
  const nhan = Object.fromEntries(fs.readdirSync(join(BL, "dot-1")).map((f) => { const d = docJ(join(BL, "dot-1", f)); return [d.convId, d.mau]; }));
  const khongHV = dot1.find((id) => id.endsWith("90812640")); // #11 founder: chưa chốt đơn
  const chinh = dot1.filter((id) => !LOAI_KHOI_CHINH.includes(id) && id !== khongHV);
  const M = ["xanh", "vang", "do", "chua_ro"];
  for (const ban of ["A", "B"]) {
    const dir = join(OUT, ban); if (!fs.existsSync(dir)) continue;
    const du = Object.fromEntries(chinh.map((id) => [id, fs.existsSync(join(dir, fileId(id))) ? docJ(join(dir, fileId(id))).kq.mau : "thieu"]));
    const khop = chinh.filter((id) => du[id] === nhan[id]).length;
    console.log(`\n=== BẢN ${ban}: khớp ${khop}/${chinh.length} = ${(100 * khop / chinh.length).toFixed(0)}% · AI ⚪ ${chinh.filter((id) => du[id] === "chua_ro").length} · thiếu/lỗi ${chinh.filter((id) => !M.includes(du[id])).length}`);
    console.log("Founder \\ AI   " + M.join("  "));
    for (const a of ["xanh", "vang", "do"]) console.log(`${a.padEnd(14)} ${M.map((b) => chinh.filter((id) => nhan[id] === a && du[id] === b).length).join("     ")}`);
  }
}
