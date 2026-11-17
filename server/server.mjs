// Máy chủ Trợ lý Sửa Bài, chạy trên máy của quản lý (chỉ nghe 127.0.0.1). CHỈ ĐỌC Pancake, không gửi tin.
// Chạy: npm run chay
import http from "node:http";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { goiAI, env } from "../lib/ai.mjs";
import { layTinNhan, thuocPageLon } from "./pancake.mjs";
import { promptThe, promptHoi, promptViet, kiemTra, docJSON, xungHo } from "./prompts.mjs";

const PORT = Number(env.TRO_LY_PORT || 8787);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(ROOT, "data-private", "the-boi-canh"); mkdirSync(CACHE, { recursive: true });
const maskId = (id) => String(id).replace(/\d(?=\d{4})/g, "•");
const log = (s) => console.log(`[${new Date().toLocaleTimeString("vi-VN")}] ${s}`);

const tinCache = new Map(); // convId -> { at, data }  (giữ 2 phút trong bộ nhớ, không ghi đĩa)
async function tin(convId, force) {
  const c = tinCache.get(convId);
  if (!force && c && Date.now() - c.at < 120e3) return c.data;
  const data = await layTinNhan(convId);
  tinCache.set(convId, { at: Date.now(), data });
  return data;
}
function nguonChiTiet(list, codes) {
  const out = {};
  for (const code of new Set((codes || []).map(String))) {
    const i = Number(code.replace(/\D/g, "")) - 1; const m = list[i];
    if (m) out[code] = { t: m.t, vai: m.vai, text: (m.clip ? "[clip] " : "") + m.text.slice(0, 240) };
  }
  return out;
}
const allCodes = (card) => JSON.stringify(card).match(/"m\d+"/g)?.map((s) => s.replace(/"/g, "")) ?? [];

async function theBoiCanh(convId, force) {
  const { list, meta, latestId } = await tin(convId, force);
  const file = join(CACHE, encodeURIComponent(convId) + ".json");
  if (!force && existsSync(file)) {
    const saved = JSON.parse(readFileSync(file, "utf8"));
    if (saved.latestId === latestId) return { ...saved, tuBoNho: true };
  }
  const t0 = Date.now();
  const r = await goiAI("tomTat", promptThe(list, meta.gender), { maxTokens: 3000 });
  const card = docJSON(r.text);
  // Xưng hô: dùng kết quả đếm của code, ghi đè đoán của AI (AI từng gọi sai "chị" khi thầy gọi "em").
  const xh = xungHo(list, meta.gender);
  if (xh) card.xung_ho = { cap: xh.cap, tep: xh.tep, can_cu: xh.can_cu, nguon: xh.nguonTin.map((m) => "m" + (list.indexOf(m) + 1)), tuCode: true };
  else if (card.xung_ho) card.xung_ho.can_cu = "AI đoán, chưa đủ căn cứ: thầy kiểm tra lại";
  // Tin cuối là của thầy ⇒ chưa có yêu cầu mới (code kiểm, không để AI đoán).
  const cuoi = list.at(-1);
  if (cuoi?.vai === "gv") card.phien_moi = { tac_vu: "Chưa có yêu cầu mới", ly_do: `Tin cuối là của thầy (${cuoi.t}). Học viên chưa nhắn gì thêm.` };
  const out = { card, latestId, soTin: list.length, nguon: nguonChiTiet(list, allCodes(card)), hv: { gioiTinh: meta.gender ?? null },
    tinMoiNhat: [...list].reverse().find((m) => m.vai === "hv")?.text?.slice(0, 600) ?? "", luc: new Date().toISOString(),
    ai: { model: r.model, usd: r.usd, giay: Math.round((Date.now() - t0) / 100) / 10 } };
  writeFileSync(file, JSON.stringify(out));
  log(`thẻ bối cảnh ${maskId(convId)}: ${list.length} tin, ${out.ai.giay}s, $${r.usd.toFixed(5)}`);
  return out;
}

async function hoi(convId, cauHoi) {
  const { list, meta } = await tin(convId);
  const r = await goiAI("hoiNhanh", promptHoi(list, meta.gender, cauHoi), { maxTokens: 800 });
  const j = docJSON(r.text);
  log(`hỏi nhanh ${maskId(convId)}: $${r.usd.toFixed(5)}`);
  return { traLoi: j.tra_loi, nguon: nguonChiTiet(list, j.nguon) };
}

async function viet(convId, form) {
  const file = join(CACHE, encodeURIComponent(convId) + ".json");
  const saved = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  const r = await goiAI("vietNhap", promptViet(saved?.card, form, saved?.tinMoiNhat), { maxTokens: 2500 });
  const bubbles = (docJSON(r.text).bubbles || []).map(String).map((s) => s.trim()).filter(Boolean);
  if (!bubbles.length) throw new Error("AI chưa viết được, thử lại");
  log(`viết nháp ${maskId(convId)}: ${bubbles.length} bong bóng, $${r.usd.toFixed(5)}`);
  return { bubbles, kiemTra: kiemTra(bubbles, saved?.card, form.hen) };
}

const readBody = (req) => new Promise((ok, bad) => { let s = ""; req.on("data", (c) => { s += c; if (s.length > 1e5) req.destroy(); }); req.on("end", () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { bad(e); } }); });
const send = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(obj)); };

http.createServer(async (req, res) => {
  // Chỉ nhận lời gọi từ tiện ích (có header riêng). Trang web lạ không gửi được header này mà không qua preflight, và server không trả preflight.
  if (req.method === "OPTIONS") { res.writeHead(403); return res.end(); }
  if (req.headers["x-tro-ly"] !== "1") return send(res, 403, { loi: "Không phải tiện ích Trợ lý" });
  const url = new URL(req.url, "http://127.0.0.1");
  try {
    if (url.pathname === "/api/suc-khoe") return send(res, 200, { ok: true, model: env.AI_MODEL_TOM_TAT, page: "Page lớn" });
    const m = url.pathname.match(/^\/api\/hoi-thoai\/([^/]+)\/(the|hoi|viet)$/);
    if (!m) return send(res, 404, { loi: "Không có đường này" });
    const convId = decodeURIComponent(m[1]);
    if (!thuocPageLon(convId)) return send(res, 400, { loi: "Hội thoại không thuộc Page lớn (bản thử chỉ hỗ trợ Page lớn)" });
    if (m[2] === "the") return send(res, 200, await theBoiCanh(convId, url.searchParams.get("doc_lai") === "1"));
    const body = await readBody(req);
    if (m[2] === "hoi") return send(res, 200, await hoi(convId, body.cauHoi || ""));
    if (m[2] === "viet") return send(res, 200, await viet(convId, body.form || {}));
  } catch (e) {
    const msg = e.code === "het_han_muc_ngay" ? e.message : e.code === "tu_choi" ? "AI từ chối yêu cầu này" : String(e.message || e).slice(0, 200);
    log(`lỗi: ${msg}`);
    return send(res, 500, { loi: msg });
  }
}).listen(PORT, "127.0.0.1", () => log(`Trợ lý đang chạy tại http://127.0.0.1:${PORT} · model ${env.AI_MODEL_TOM_TAT} · chỉ đọc Pancake`));
