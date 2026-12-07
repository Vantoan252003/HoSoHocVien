// 23/11/2026 · BỘ ĐO PHÂN LOẠI TÁC VỤ ("Phiên này / Cần làm") trên ca thật có nhãn của quản lý.
// Trình tự bắt buộc: CHẤM (chỉ đọc DE.json) → KHOÁ sha256 kết quả → SO (mới đọc DAP_AN.json).
//   node scripts/do-phan-loai.mjs cham [thuMuc]   # gọi AI, tốn ~0,01–0,03 USD mỗi ca
//   node scripts/do-phan-loai.mjs so   [thuMuc]
// thuMuc mặc định: data-private/ref-sua-bai/nguon-22-11/do-phan-loai (DE.json, DAP_AN.json; tin nhắn lấy từ ../raw.json).
// Mỗi ca cắt lịch sử NGAY TRƯỚC tin đầu tiên của Thầy Minh / thầy Dũng trong ngày vận hành, tức đúng lúc thầy mở thẻ.
// Giới hạn: không có phần tóm chat cũ (kho) như máy chủ thật; có Ghi chú Pancake. Không gọi Pancake (dùng dữ liệu đã kéo, chỉ đọc).
import fs from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { goiAI } from "../lib/ai.mjs";
import { promptThe, docJSON, xuLyPhien, NHOM } from "../server/prompts.mjs";
import { vnTime, LINK_CLIP } from "../server/pancake.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const [lenh, thuMuc = join(ROOT, "data-private/ref-sua-bai/nguon-22-11/do-phan-loai")] = process.argv.slice(2);
const KET_QUA = join(thuMuc, "DU_DOAN.json"), KHOA = join(thuMuc, "DU_DOAN.sha256");
const khongDau = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
const laThay = (ten) => /hoang minh|quoc dung/.test(khongDau(ten));
const ep = (iso) => new Date(String(iso).replace(/(\.\d+)?$/, "Z")).getTime() / 1000;
const TU = Date.UTC(2026, 10, 20, 20) / 1000; // 03:00 21/11 giờ VN (ngày vận hành của nguồn 22/11)

/** Tin đã kéo (raw.json) → dạng tin của máy chủ (layTinNhan). */
const sangDangMayChu = (m, i) => ({ id: "r" + i, utc: m.utc, t: vnTime(m.utc), vai: m.gv ? "gv" : "hv", nguoi: m.gv ? m.nguoi : "HV",
  clip: m.att.includes("video") || (!m.gv && LINK_CLIP.test(m.text)), anh: m.att.includes("photo"), sticker: m.att.includes("sticker"), like: false, text: m.text });

if (lenh === "cham") {
  if (fs.existsSync(KHOA)) throw new Error("Đã có DU_DOAN.sha256: bộ này đã chấm và khoá. Muốn chấm lại thì dùng thư mục mới.");
  const de = JSON.parse(fs.readFileSync(join(thuMuc, "DE.json"), "utf8"));
  const raw = new Map(JSON.parse(fs.readFileSync(join(thuMuc, "..", "raw.json"), "utf8")).map((c) => [c.cid, c]));
  const out = []; let usd = 0;
  for (const { id, cid } of de) {
    const c = raw.get(cid);
    const cat = c.list.findIndex((m) => ep(m.utc) >= TU && m.gv && laThay(m.nguoi));
    const list = c.list.slice(0, cat).map(sangDangMayChu);
    const ghiChu = (c.notes || []).map((n) => ({ t: "", nguoi: n.by || "nhân viên", text: n.text }));
    try {
      const r = await goiAI("tomTat", promptThe(list, c.gender, { ghiChu }), { maxTokens: 3500 });
      usd += r.usd;
      const card = xuLyPhien(docJSON(r.text));
      out.push({ id, nhom: (card.phien_moi?.viec || []).map((v) => v.nhom), tac_vu: card.phien_moi?.tac_vu, ly_do: card.phien_moi?.ly_do || "" });
      console.log(id, "→", card.phien_moi?.tac_vu, `($${r.usd.toFixed(4)})`);
    } catch (e) { out.push({ id, loi: String(e.message).slice(0, 200) }); console.log(id, "LỖI", e.message); }
  }
  const text = JSON.stringify(out, null, 1);
  fs.writeFileSync(KET_QUA, text);
  const h = createHash("sha256").update(text).digest("hex");
  fs.writeFileSync(KHOA, h + "\n");
  console.log(`Đã chấm ${out.length} ca, $${usd.toFixed(3)}. Khoá sha256 = ${h.slice(0, 16)}…  Giờ mới được chạy "so".`);
} else if (lenh === "so") {
  const text = fs.readFileSync(KET_QUA, "utf8");
  const h = createHash("sha256").update(text).digest("hex");
  if (h + "\n" !== fs.readFileSync(KHOA, "utf8")) throw new Error("Kết quả chấm đã bị sửa sau khi khoá. Không so.");
  const du = new Map(JSON.parse(text).map((x) => [x.id, x]));
  const da = JSON.parse(fs.readFileSync(join(thuMuc, "DAP_AN.json"), "utf8"));
  const dem = { khop: 0, motPhan: 0, sai: 0, loi: 0 }; const bang = [];
  const nhamLan = {};
  for (const a of da) {
    const d = du.get(a.id) || { loi: "không có kết quả" };
    if (d.loi) { dem.loi++; bang.push([a.id, a.ten, a.nhan.join("+"), "LỖI", ""]); continue; }
    const ds = new Set(d.nhom), dn = new Set(a.nhan);
    const giao = [...dn].filter((x) => ds.has(x)).length;
    const kq = giao === dn.size && ds.size === dn.size ? "khop" : giao > 0 ? "motPhan" : "sai";
    dem[kq]++;
    if (kq !== "khop") { const k = `${a.nhan.map((x) => NHOM[x]).join("+")} → ${d.tac_vu}`; nhamLan[k] = (nhamLan[k] || 0) + 1; }
    bang.push([a.id, a.ten, a.nhan.map((x) => NHOM[x]).join(" + "), d.tac_vu, kq === "khop" ? "✓" : kq === "motPhan" ? "~" : "✗"]);
  }
  const n = da.length - dem.loi;
  const md = [`# Đo phân loại tác vụ: ${n} ca (khoá ${h.slice(0, 16)}…)`, "",
    `Khớp đủ ${dem.khop}/${n} · khớp một phần ${dem.motPhan} · sai ${dem.sai}${dem.loi ? ` · lỗi ${dem.loi}` : ""}`, "",
    "| Ca | Học viên | Nhãn quản lý | Tool | |", "|---|---|---|---|---|", ...bang.map((r) => `| ${r.join(" | ")} |`), "",
    "Nhầm lẫn:", ...Object.entries(nhamLan).sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${k}: ${v}`)].join("\n");
  fs.writeFileSync(join(thuMuc, "KET_QUA_DO.md"), md);
  console.log(md);
} else {
  console.log("Dùng: node scripts/do-phan-loai.mjs cham|so [thuMuc]");
}
