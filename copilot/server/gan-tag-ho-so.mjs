// 13/12/2026 20:20 thầy duyệt ("Có, gắn giùm"): Tạo hồ sơ xong ⇒ MÁY GẮN TAG giùm Sales trên Page lớn.
// 20:27 thầy chốt lại: "chỉ cần gắn tag HỌC VIÊN thôi, những tag còn lại ko cần vì dù gì cũng sẽ bỏ" ⇒ máy chỉ gắn ĐÚNG MỘT tag HỌC VIÊN.
// Tag gói (8W / 12W / 20W) và tag Grade (CB - G1…) máy KHÔNG gắn, không gỡ.
// Phạm vi hẹp, có chốt chặn:
//  - Chỉ Sales / Quản lý đã đăng nhập; chỉ Page lớn; chỉ hội thoại VỪA tạo hồ sơ bằng nút Tạo hồ sơ (mã khoá + hội thoại khớp nhật ký tạo).
//  - Chỉ THÊM tag (action "add": thêm lại tag đã có thì tag vẫn còn, đã thử 21/11). Không bao giờ gỡ tag.
//  - Mã tag viết cứng ở đây. Không nhận mã tag từ tiện ích.
// BÍ THƯ 13/12 thêm: (1) đọc trước, hội thoại đã có tag thì KHÔNG gửi lệnh; (2) trước khi gắn, kiểm mã tag 144 trên Pancake có đúng tên "HỌC VIÊN" không,
//  lệch hoặc không đọc được thì dừng, báo; (3) lỗi thì báo "máy chưa gắn được, Sales gắn tay", máy không thử lại.
// 15/12 thầy: "Tag đồng hành ok. Nếu func tạo hồ sơ của sales cho máy tự đá cái tag khi chốt hồ sơ." ⇒ hồ sơ vừa tạo là khoá Đồng hành
//  (dấu `dongHanh` ghi lúc Tạo hồ sơ trong nhat-ky.jsonl, không nhận từ lệnh gắn tag) thì gắn thêm ĐÚNG MỘT tag Đồng hành (189), cùng các chốt chặn trên.
//  Danh sách mã khoá được huy hiệu ★ Đồng Hành (data-private/dong-hanh/duoc-len.json) máy KHÔNG ghi; khoá chưa có trong đó thì báo người bấm.
// Nhật ký: data-private/tao-ho-so/gan-tag.jsonl (ai bấm, hội thoại, mã khoá, tag đã gắn). Không log token.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";

const D = new URL("../data-private/tao-ho-so/", import.meta.url);
const P_NK = fileURLToPath(new URL("gan-tag.jsonl", D));
const P_TAO = fileURLToPath(new URL("nhat-ky.jsonl", D));
export const TAG = { HOC_VIEN: { id: 144, ten: "HỌC VIÊN" }, DONG_HANH: { id: 189, ten: "Đồng hành" } };
const P_DH = fileURLToPath(new URL("../data-private/dong-hanh/duoc-len.json", import.meta.url));
const ngu = (ms) => new Promise((r) => setTimeout(r, globalThis.__GUI_TIN_NGU ?? ms));
const docJsonl = (p) => { try { return fs.readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const nhatKy = (o) => { try { fs.mkdirSync(fileURLToPath(D), { recursive: true }); fs.appendFileSync(P_NK, JSON.stringify({ luc: new Date().toISOString(), ...o }) + "\n"); } catch {} };

/** Tag máy gắn cho hồ sơ vừa tạo (mới lẫn gia hạn): HỌC VIÊN; khoá Đồng hành thì thêm Đồng hành. */
export const tagCho = (dongHanh = false) => ({ gan: dongHanh ? [TAG.HOC_VIEN, TAG.DONG_HANH] : [TAG.HOC_VIEN], deLai: [] });
/** Mã khoá đã có trong danh sách huy hiệu Đồng hành chưa (chỉ đọc). Không đọc được file ⇒ null (không biết). */
function trongDsDH(ma) {
  try { const o = JSON.parse(fs.readFileSync(P_DH, "utf8")); return Array.isArray(o?.ma) ? o.ma.map((x) => String(x).trim().toUpperCase()).includes(ma) : null; } catch { return null; }
}

const chuan = (x) => String(x ?? "").normalize("NFC").replace(/\s+/g, " ").trim().toUpperCase();
async function lay(url, init) {
  const f = globalThis.__PANCAKE_FETCH || fetch;
  const r = await f(url, { ...init, headers: { accept: "application/json", ...(init?.body ? { "content-type": "application/json" } : {}) }, signal: AbortSignal.timeout(25e3) }).catch(() => ({ ok: false, status: 0, json: async () => null }));
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || j.success === false) throw new Error(r.status ? `Pancake báo lỗi (${r.status})` : "Không gọi được Pancake");
  return j;
}
/** Mã tag viết cứng có còn đúng tên trên Pancake không (chỉ đọc). */
async function kiemMaTag(base, tk, t) {
  const j = await lay(`${base}/tags?${tk}`);
  const ds = Array.isArray(j.tags) ? j.tags : Array.isArray(j.data) ? j.data : [];
  const x = ds.find((y) => +y?.id === t.id);
  if (!x) throw new Error(`không thấy tag mã ${t.id} trên Pancake`);
  if (chuan(x.text ?? x.name) !== chuan(t.ten)) throw new Error(`tag mã ${t.id} trên Pancake tên là "${String(x.text ?? x.name).trim()}", không phải "${t.ten}"`);
}
/** Hội thoại đã mang tag này chưa (chỉ đọc): dò danh sách hội thoại có tag, cập nhật trong 3 ngày gần đây. Không chắc ⇒ false (lệnh add thêm lại cũng không sao). */
async function daCoTag(base, tk, conv, t) {
  const tu = Math.floor(Date.now() / 1000) - 3 * 86400; let until = Math.floor(Date.now() / 1000) + 60; const thay = new Set();
  for (let i = 0; i < 6; i++) {
    const j = await lay(`${base.replace("/v1/", "/v2/")}/conversations?tags=${t.id}&since=${tu}&until=${until}&${tk}`);
    const all = (j.conversations ?? []).filter((c) => c?.id);
    if (all.some((c) => c.id === conv && (c.tags ?? []).map((x) => +(x?.id ?? x)).includes(t.id))) return true;
    const moi = all.filter((c) => !thay.has(c.id)); if (!moi.length) break;
    for (const c of moi) thay.add(c.id);
    until = Math.min(until - 1, ...all.map((c) => Math.floor(Date.parse(String(c.updated_at).replace(/(\.\d+)?Z?$/, "Z")) / 1000)).filter((x) => !isNaN(x)));
    if (until < tu) break;
  }
  return false;
}

/** Hai bước CHỈ ĐỌC ở trên, mở ra để kiểm tay trên Pancake thật mà không gắn gì. */
export const chiDoc = { kiemMaTag, daCoTag };

/** @param {{conv:string, ma:string}} b */
export async function ganTag(b, ai) {
  const PAGE = env.PANCAKE_PAGE_LON_ID, TK = env.PANCAKE_PAGE_LON_TOKEN;
  const conv = String(b?.conv || ""), ma = String(b?.ma || "");
  if (!ai || !["sales", "ql"].includes(ai.vai)) return { loi: "Chỉ Sales hoặc Quản lý đã đăng nhập mới được gắn tag" };
  if (!PAGE || !TK) return { loi: "Máy chủ chưa có khoá Page lớn" };
  // 15/12 thầy: chỉ Page lớn. ngoaiPageLon ⇒ tiện ích không hiện dòng tag, không bảo Sales gắn tay.
  if (!conv.startsWith(PAGE + "_")) return { loi: "Hội thoại không thuộc Page lớn, máy không gắn tag", ngoaiPageLon: true };
  if (!/^[A-Z]\d{5}$/.test(ma)) return { loi: "Thiếu mã khoá" };
  const taoLuc = docJsonl(P_TAO).filter((x) => x.ma === ma && String(x.khoaTrung || "").startsWith(conv + "|")).pop();
  if (!taoLuc) return { loi: "Không thấy hồ sơ vừa tạo cho hội thoại này. Máy không gắn tag." };
  const dongHanh = taoLuc.dongHanh === true; // ghi lúc Tạo hồ sơ; lệnh gắn tag không tự xin được tag này
  const { gan, deLai } = tagCho(dongHanh);
  const base = `https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(PAGE)}`, tk = `page_access_token=${encodeURIComponent(TK)}`;
  const da = [], coSan = [];
  try {
    for (const t of gan) {
      await kiemMaTag(base, tk, t);
      if (await daCoTag(base, tk, conv, t).catch(() => false)) { coSan.push(t.ten); continue; }
      await ngu(400);
      const j = await lay(`${base}/conversations/${encodeURIComponent(conv)}/tags?${tk}`, { method: "POST", body: JSON.stringify({ action: "add", tag_id: t.id }) });
      const sau = (j.data ?? j.tags ?? []).map((x) => +(x?.id ?? x)).filter((x) => !isNaN(x));
      if (sau.length && !sau.includes(t.id)) throw new Error(`chưa thấy tag ${t.ten} sau khi gắn`);
      da.push(t.ten);
    }
    const dsDH = dongHanh ? trongDsDH(ma) : true;
    // 15/12 thầy "lược hết… minimal": only what Sales must know or do. List unreadable ⇒ say nothing (the morning read adds it anyway).
    const baoDH = taoLuc.dongHanh === null
      ? "Chưa rõ có phải gói Đồng hành. Nếu phải, gắn tay tag Đồng hành."
      : dsDH === false ? "Huy hiệu Đồng hành hiện trên web Hồ sơ từ sáng mai." : "";
    nhatKy({ ok: true, ai: ai.id, conv, ma, da, coSan, ...(dongHanh ? { dongHanh, dsDH } : {}) });
    return { ok: true, da, coSan, deLai, ...(baoDH ? { baoDH } : {}) };
  } catch (e) {
    const loi = String(e.message || e).slice(0, 160);
    nhatKy({ loi, ai: ai.id, conv, ma, da });
    const con = gan.map((t) => t.ten).filter((t) => !da.includes(t) && !coSan.includes(t));
    return { loi: `Máy chưa gắn được tag ${con.join(", ")} (${loi}). Sales gắn tay.`, da, coSan, deLai }; // không tự thử lại
  }
}
