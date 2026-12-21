// 14/12/2026: phần máy chạy của khung phiếu mới: đọc Pancake (chỉ đọc) → AI trích lời GV → máy quyết tick → HTML, PDF A4, ảnh từng trang, file căn cứ.
// Máy chủ gọi qua server/phieu-danh-gia.mjs (vietKhungMoi). Xem CACH-AP-DUNG.md cùng thư mục.
import fs from "node:fs";
import { execFile } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { layTinNhan } from "../server/pancake.mjs";
import { goiAI } from "../lib/ai.mjs";
import { TUAN_GOI } from "../lib/luat-goi.mjs";
import { nhipKhoa } from "../lib/tra-bai-kem.mjs"; // mức trả bài kém: SỞ Y TẾ giữ
import { chonTin, promptKhung, docJSON, duyetKetQua, ghepPhieu, dungTrang, cachChia, canCu, ngayTin, CAO } from "./phieu-khung.mjs";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const JXA = fileURLToPath(new URL("../server/pdf-ra-anh.js", import.meta.url));
const lenh = (cmd, args, ms) => new Promise((ok, no) => execFile(cmd, args, { timeout: ms, maxBuffer: 20e6 }, (e, so) => (e ? no(e) : ok(String(so)))));

/** Đọc hội thoại + gọi AI. x = thẻ khoá (the-hoc-vien.json), conv = mã hội thoại Page lớn. JSON hỏng thì hỏi lại đúng một lần. */
export async function docHoiThoai({ ma, x, conv, ten, hom, kem = false }) {
  const den = Math.min(x.ed, hom), { list, meta } = await layTinNhan(conv, 1500);
  const info = { ma, ten: String(ten || meta?.name || x.fb || "Học viên").slice(0, 60), khoa: x.khoa || "NLCB", sd: x.sd, ed: x.ed, bl: x.bl || [], tuan: TUAN_GOI[x.goi] || "" };
  const soClip = list.filter((m) => m.vai === "hv" && m.clip && ngayTin(m.utc) >= x.sd && ngayTin(m.utc) <= den).length;
  const nhip = nhipKhoa(x, list, den);
  const { tin, bo } = chonTin(list, x.sd, den), g = { info, tin, boTin: bo, soClip, den, nhip, kem: !!kem, usd: 0, model: null, ai: { bai: [] } };
  if (g.kem) return g; // 14/12 thầy: trả bài kém thì không làm phiếu, khỏi gọi AI. 19/12: kém theo câu Nhắc 1 đã gửi (kemNhac2, lib/tra-bai-kem.mjs), máy chủ truyền vào
  if (tin.filter((m) => m.vai === "gv" && !m.truoc).length < 3) return g; // gần như không có lời GV: khỏi gọi AI
  const t0 = Date.now();
  for (let lan = 1; ; lan++) {
    const r = await goiAI("vietNhap", promptKhung(info, tin), { maxTokens: 9000, choGiay: 300 });
    g.usd += r.usd; g.model = r.modelThat || r.model; g.usage = r.usage;
    try { g.ai = docJSON(r.text); break; } catch (e) { if (lan >= 2) throw new Error("AI trả phiếu lỗi định dạng: " + e.message.slice(0, 60)); }
  }
  g.giay = Math.round((Date.now() - t0) / 1000);
  return g;
}

/** Từ kết quả đọc ⇒ ghi <goc>.html, .pdf, -1.png…; trả { p, kq, trang, cao } hoặc { loi }. tam = thư mục nháp của máy. */
export async function xuatPhieu(g, goc, tam) {
  const kq = duyetKetQua(g.ai, g.tin), p = ghepPhieu(g.info, kq, g);
  if (p.loi) return { loi: p.loi, kq };
  fs.mkdirSync(tam, { recursive: true });
  const chrome = (...a) => lenh(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-pdf-header-footer", "--virtual-time-budget=6000", "--user-data-dir=" + tam + ".chrome", ...a], 120e3);
  let chon, cao;
  for (const c of cachChia(p)) {
    const f = tam + "do-chieu-cao.html"; // file đo, lần sau ghi đè
    fs.writeFileSync(f, dungTrang(p, c, { do: true }));
    cao = /<title>H([\d-]+)/.exec(await chrome("--window-size=850,900", "--dump-dom", pathToFileURL(f).href))[1].split("-").map(Number); chon = c;
    if (Math.max(...cao) <= CAO) break;
  }
  if (Math.max(...cao) > CAO) return { loi: "Phiếu tràn khổ A4, không cách chia trang nào vừa.", kq };
  fs.writeFileSync(goc + ".html", dungTrang(p, chon));
  await chrome("--print-to-pdf=" + goc + ".pdf", pathToFileURL(goc + ".html").href);
  const anh = (await lenh("osascript", ["-l", "JavaScript", JXA, goc + ".pdf", goc, "2"], 90e3)).trim().split("\n").filter(Boolean);
  return { p, kq, trang: anh.length, cao };
}

/** Máy chủ gọi: viết một phiếu. D = data-private/phieu-danh-gia/, D_WEB = …/ho-so-hoc-vien/phieu/ (đường dẫn có / cuối). Không gửi ai. */
export async function vietKhungMoi({ ma, x, conv, ten, hom, kem: kemVao = false }, { D, D_WEB, ghi, log = () => {} }) {
  const g = await docHoiThoai({ ma, x, conv, ten, hom, kem: kemVao }), m = encodeURIComponent(ma), kem = g.kem;
  const r = kem ? { loi: "Nhắc 1 đã gửi câu B, không làm phiếu." } // 19/12 Uỷ ban: lý do theo luật mới (câu Nhắc 1), không phải số clip
    : await xuatPhieu(g, D_WEB + m + "-moi", D + "khung/"), luc = Date.now();
  ghi(D + m + ".json", JSON.stringify({ khung: 3, luc, info: g.info, soClip: g.soClip, nhip: g.nhip, soTin: g.tin.length, usd: g.usd, model: g.model, tin: g.tin, ai: g.ai, loi: r.loi || null }));
  if (r.loi) { log(`phiếu khung mới: không viết được 1 phiếu (${r.loi}), $${g.usd.toFixed(4)}`); return { loi: r.loi, usd: g.usd, luc, kem }; }
  ghi(D + m + "-can-cu.md", canCu(r.p, r.kq, g));
  let moi = {}; try { moi = JSON.parse(fs.readFileSync(D_WEB + "moi.json", "utf8")); } catch {}
  moi[ma] = { trang: r.trang, luc, thu: true }; // thu = bản thử: web hiện, Trợ lý chưa đưa cho CSKH. Thầy duyệt thì bỏ cờ này.
  ghi(D_WEB + "moi.json", JSON.stringify(moi));
  log(`phiếu khung mới: viết 1 phiếu (mẫu ${r.p.mau}, ${r.p.so[0][0]} bài, ${g.soClip} clip), $${g.usd.toFixed(4)}`);
  return { ok: true, trang: r.trang, usd: g.usd, luc };
}
