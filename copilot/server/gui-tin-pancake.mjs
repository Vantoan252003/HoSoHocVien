// 13/12/2026 thầy chốt: nút TẠO HỒ SƠ ⇒ máy soạn sẵn các tin cho học viên (đúng nhân xưng, đúng bài bắt đầu),
// Sales xem trước, bấm "Xác nhận" rồi "Gửi tự động" ⇒ MÁY GỬI qua Pancake. Học viên mới và gia hạn như nhau.
// Phạm vi hẹp, có chốt chặn:
//  - Chỉ Sales / Quản lý đã đăng nhập; chỉ Page lớn.
//  - Chỉ gửi vào hội thoại VỪA tạo hồ sơ bằng nút Tạo hồ sơ (mã khoá có trong nhật ký tạo hồ sơ, đúng hội thoại).
//  - Mỗi mã khoá chỉ gửi một lần (bấm 2 lần không ra 2 bộ tin). Lỗi giữa chừng ⇒ dừng, báo tin nào đã đi, KHÔNG tự gửi lại.
//  - Ảnh (gtl2, gtl4) lấy từ data-private/tao-ho-so/anh/<mã>.(jpg|png). Thiếu ảnh ⇒ máy không gửi tin đó, Sales gửi tay bằng phím tắt.
// Không log token, không log chữ tin (chỉ độ dài). Nhật ký: data-private/tao-ho-so/gui-tin.jsonl.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";

const D = new URL("../data-private/tao-ho-so/", import.meta.url);
const P_NK = fileURLToPath(new URL("gui-tin.jsonl", D));
const P_TAO = fileURLToPath(new URL("nhat-ky.jsonl", D));
const D_ANH = fileURLToPath(new URL("anh/", D));
const dangGui = new Set();
const ngu = (ms) => new Promise((r) => setTimeout(r, globalThis.__GUI_TIN_NGU ?? ms));

function docJsonl(p) { try { return fs.readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } }
function nhatKy(o) { try { fs.mkdirSync(fileURLToPath(D), { recursive: true }); fs.appendFileSync(P_NK, JSON.stringify({ luc: new Date().toISOString(), ...o }) + "\n"); } catch {} }

// Ảnh của một phím tắt: thư mục anh/<mã>/ (nhiều ảnh, theo tên 01, 02…) hoặc một file anh/<mã>.jpg|png.
// 13/12: lấy đúng ảnh phím tắt thật (gtl2: 1 ảnh, gtl4: 6 ảnh) từ các lần GV đã gửi trên Page lớn (khớp 17–18/18 hội thoại).
export function fileAnh(ma) {
  if (!/^[a-z0-9]{2,12}$/i.test(String(ma || ""))) return [];
  const anh = (f) => /\.(jpe?g|png)$/i.test(f);
  try { const d = D_ANH + ma + "/"; if (fs.statSync(d).isDirectory()) return fs.readdirSync(d).filter(anh).sort().slice(0, 10).map((f) => d + f); } catch {}
  for (const d of [".jpg", ".jpeg", ".png"]) { const p = D_ANH + ma + d; if (fs.existsSync(p)) return [p]; }
  return [];
}
export const coAnh = (ds = ["gtl2", "gtl4"]) => Object.fromEntries(ds.map((m) => [m, fileAnh(m).length > 0]));

async function goi(url, init) {
  const f = globalThis.__PANCAKE_FETCH || fetch;
  const r = await f(url, { ...init, signal: AbortSignal.timeout(60e3) }).catch(() => ({ ok: false, status: 0, json: async () => null }));
  const b = await r.json().catch(() => null);
  if (!r.ok || !b || b.success === false) throw new Error(r.status ? `Pancake báo lỗi (${r.status})` : "Không gọi được Pancake");
  return b;
}

/**
 * @param {{conv:string, ma:string, tin:Array<{ma:string, chu?:string, anh?:boolean}>}} b
 * @param {{ten:string,id:string,vai:string}} ai
 */
// 15/12 Uỷ ban đợt 4: mọi câu trả lời kèm `da` (tin đã đi). Bị chặn trước khi gửi ⇒ `da: []` (chưa tin nào đi).
// Không kèm `da` chỉ khi không biết tin nào đã đi (đã gửi/gửi dở từ trước, hay đang có lượt gửi khác) ⇒ khung báo "chưa chắc".
export async function guiTin(b, ai) {
  const PAGE = env.PANCAKE_PAGE_LON_ID, TK = env.PANCAKE_PAGE_LON_TOKEN;
  const conv = String(b?.conv || ""), ma = String(b?.ma || "");
  const tin = Array.isArray(b?.tin) ? b.tin.slice(0, 12) : [];
  if (!ai || !["sales", "ql"].includes(ai.vai)) return { loi: "Chỉ Sales hoặc Quản lý đã đăng nhập mới được gửi", da: [] };
  if (!PAGE || !TK) return { loi: "Máy chủ chưa có khoá Page lớn", da: [] };
  if (!conv.startsWith(PAGE + "_")) return { loi: "Hội thoại không thuộc Page lớn, máy không gửi", da: [] };
  if (!/^[A-Z]\d{5}$/.test(ma)) return { loi: "Thiếu mã khoá", da: [] };
  // BÍ THƯ 13/12: chỉ gửi khi người đã bấm đủ 2 nút "Xác nhận" rồi "Gửi tự động".
  if (b?.xacNhan !== true || b?.nut !== "gui-tu-dong") return { loi: "Chưa bấm đủ 2 nút Xác nhận và Gửi tự động. Máy không gửi.", da: [] };
  if (!tin.length) return { loi: "Không có tin nào để gửi", da: [] };
  for (const t of tin) {
    if (t.anh) { if (!fileAnh(t.ma).length) return { loi: `Chưa có ảnh của /${t.ma} trên máy chủ`, da: [] }; }
    else if (!String(t.chu || "").trim() || String(t.chu).length > 2000) return { loi: `Tin /${t.ma} trống hoặc quá dài`, da: [] };
  }
  // Chốt chặn: hội thoại này vừa tạo hồ sơ mã này bằng nút Tạo hồ sơ.
  const taoLan = docJsonl(P_TAO).filter((x) => x.ma === ma && String(x.khoaTrung || "").startsWith(conv + "|")).pop();
  if (!taoLan) return { loi: "Không thấy hồ sơ vừa tạo cho hội thoại này. Máy không gửi.", da: [] };
  // Mã khoá xoá đi thì được cấp lại cho hồ sơ sau ⇒ chỉ tính các lần gửi SAU lần tạo hồ sơ gần nhất của mã này.
  const cu = docJsonl(P_NK).filter((x) => x.ma === ma && x.conv === conv && x.batDau && String(x.luc) >= String(taoLan.luc || ""));
  if (cu.length) return { loi: "Bộ tin của mã này đã gửi rồi (hoặc đã gửi dở). Máy không gửi lại; xem trên Pancake.", daGui: true };
  const khoa = conv + "|" + ma;
  if (dangGui.has(khoa)) return { loi: "Đang gửi, đợi chút." };
  dangGui.add(khoa);
  const base = `https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(PAGE)}`, tk = `page_access_token=${encodeURIComponent(TK)}`;
  const url = `${base}/conversations/${encodeURIComponent(conv)}/messages?${tk}`;
  const post = (body) => goi(url, { method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, body: JSON.stringify(body) });
  nhatKy({ batDau: true, ai: ai.id, conv, ma, soTin: tin.length });
  const da = [];
  try {
    for (const [i, t] of tin.entries()) {
      if (i) await ngu(1500);
      let r;
      if (t.anh) {
        const ids = [];
        for (const p of fileAnh(t.ma)) {
          const fd = new FormData();
          fd.append("file", new Blob([fs.readFileSync(p)], { type: /\.png$/i.test(p) ? "image/png" : "image/jpeg" }), t.ma + "-" + p.split("/").pop());
          const u = await goi(`${base}/upload_contents?${tk}`, { method: "POST", body: fd });
          if (!u.id) throw new Error("Pancake không nhận ảnh");
          ids.push(u.id); await ngu(500);
        }
        r = await post({ action: "reply_inbox", content_ids: ids }); // cả bộ ảnh đi chung một tin, như phím tắt thật
      } else r = await post({ action: "reply_inbox", message: String(t.chu) });
      da.push({ ma: t.ma, id: r?.id || r?.message?.id || null });
    }
    nhatKy({ xong: true, ai: ai.id, conv, ma, da });
    return { ok: true, da };
  } catch (e) {
    const loi = String(e.message || e).slice(0, 120);
    nhatKy({ loi, ai: ai.id, conv, ma, da });
    return { loi: `Tin ${da.length + 1}/${tin.length} chưa gửi được (${loi}).${da.length ? ` ${da.length} tin trước đã đi.` : ""} Máy dừng, không tự gửi lại; phần còn lại máy điền sẵn để gửi tay.`, da };
  } finally { dangGui.delete(khoa); }
}
