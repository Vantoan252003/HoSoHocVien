// CẢNH BÁO VẬN HÀNH – phần máy chủ (bản thử 28/11/2026).
// Tiện ích trong tab https://pancake.vn/robots.txt đọc Pancake (chỉ GET) mỗi 20 phút (từ 30/11) rồi gửi về đây; máy chủ chấm cảnh báo bằng luật (van-hanh-luat.mjs).
// Dữ liệu lưu ở data-private/van-hanh/ (không commit). Gửi ra ngoài máy chỉ có: bản tin Zalo, và đoạn chat ĐÃ CHE tên / SĐT / địa chỉ cho AI phân loại ca (05/12, DL-056).
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import * as L from "./van-hanh-luat.mjs";
import { trangVanHanh } from "./van-hanh-trang.mjs";
import { ZALO_MAC_DINH, taoBanTin, guiZalo, layTinMoi, xuLyLenh, maKhoa } from "./zalo-bao.mjs";
import { napHoSo, maHienTai } from "./ma-ho-so.mjs";
import { gopSo } from "./messenger-ban-giao.mjs";
import { docTag, pageId } from "./pancake.mjs";
import { ghiNhip } from "./bot-nghi.mjs";
import { hoanTra } from "./giao-luot.mjs";
import { docCa, traCa } from "./ai-doc-ca.mjs";
import { goiAI } from "../lib/ai.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = join(ROOT, "data-private", "van-hanh");
const DIR_LICH = join(DIR, "lich-ca"), DIR_CB = join(DIR, "canh-bao");
for (const d of [DIR, DIR_LICH, DIR_CB]) mkdirSync(d, { recursive: true });
const F_CFG = join(DIR, "cau-hinh.json"), F_KHO = join(DIR, "kho.json"), F_DG = join(DIR, "danh-gia.jsonl");
const docJ = (f, d) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return d; } };
const log = (s) => console.log(`[${new Date().toLocaleTimeString("vi-VN")}] vận hành: ${s}`);

// ---- cấu hình (sửa tay trong data-private/van-hanh/cau-hinh.json, không cần sửa code)
if (!existsSync(F_CFG)) writeFileSync(F_CFG, JSON.stringify({
  ghiChu: "Ngưỡng tính bằng phút. Sửa xong thì khởi động lại máy chủ (npm run chay).",
  sheetDangKyCa: "1B6YjUDFH9B0Exu8Q5tQo4uvsaiqzJ1YGgT6Yd6n-kiI", thongBaoMac: true, phutDoc: L.MAC_DINH.phutDoc, nguong: L.MAC_DINH.nguong,
}, null, 1));
const cfgFile = docJ(F_CFG, {});
const CFG = { ...L.MAC_DINH, ...cfgFile, nguong: { ...L.MAC_DINH.nguong, ...(cfgFile.nguong || {}) } };
// Zalo đang mất kết nối, không quét (QD-AUDIT-013). Pancake trả "không có quyền" cho trang Zalo và làm hỏng cả lượt đọc (28/11).
const PAGES = Object.keys(L.PAGE_TEN).filter((p) => !p.startsWith("pzl_"));

// ---- kho hội thoại (giữ 48 giờ, ghi đĩa sau mỗi lượt đọc để khởi động lại không mất)
const kho = L.taoKho();
for (const c of docJ(F_KHO, { convs: [] }).convs) {
  const cv = L.napHoiThoai(kho, c); cv.coMa = !!c.coMa || !!cv.ma; cv.docMa = c.docMa || null;
}
const luuKho = () => writeFileSync(F_KHO, JSON.stringify({ luc: Date.now(), convs: [...kho.convs.values()].map((cv) => ({
  pid: cv.pid, cid: cv.cid, hv: cv.hv, coMa: !!cv.coMa, cust: cv.cust || "", ma: cv.ma || null, maLuc: cv.maLuc || null, docMa: cv.docMa || null,
  tt: cv.tt ? { seen: cv.tt.seen, unread: cv.tt.unread, luc: cv.tt.luc, rsu: cv.tt.rsu.map((u) => ({ n: u.n, ts: u.ts })) } : null, msgs: L.tinCua(cv).map((m) => ({ id: m.id, at: m.ts, w: m.w, x: m.x, a: m.a })),
  notes: [...cv.notes.values()].map((n) => ({ at: n.ts, by: n.by, x: n.x })) })) }));

// ---- mã khoá theo hồ sơ học viên (Bản quản lý mới nhất). Hội thoại có trong hồ sơ = học viên cũ, không phải khách mới.
const DIR_BQL = join(ROOT, "data-private", "ban-quan-ly");
let hoSo = { bang: null, file: null, luc: 0, loi: null };
function napLaiHoSo(epBuoc = false) {
  let moi = 0; try { moi = Math.max(...readdirSync(DIR_BQL).filter((f) => /^Ban-quan-ly-.*\.html$/.test(f)).map((f) => statSync(join(DIR_BQL, f)).mtimeMs)); } catch {}
  if (!epBuoc && hoSo.bang && moi <= hoSo.luc) return;
  const r = napHoSo(DIR_BQL);
  if (r.loi) { hoSo.loi = r.loi; log("hồ sơ học viên: " + r.loi); return; }
  hoSo = { bang: r.bang, file: r.file, luc: r.luc, loi: null };
  for (const cv of kho.convs.values()) if (r.bang.theoCid.has(cv.cid)) cv.coMa = true;
  log(`hồ sơ học viên: ${r.bang.soMa} mã, ${r.bang.soHoiThoai} hội thoại Pancake (${r.file})`);
}
napLaiHoSo(true);
setInterval(() => napLaiHoSo(), 30 * 60e3).unref();
const traMa = (cv) => (cv ? maHienTai(hoSo.bang, cv.cid, maKhoa(cv)) : null);

// ---- lịch ca theo ngày (đọc từ sheet Đăng ký ca qua tiện ích)
const lich = {};
for (const f of readdirSync(DIR_LICH)) if (f.endsWith(".json")) lich[f.slice(0, 10)] = docJ(join(DIR_LICH, f), null);
const tt = { lease: null, dongBo: { batDau: null, xong: null, soHoiThoai: 0, loi: [], dang: null }, lichLuc: 0, lichLoi: null, lichNguon: null };
try { const s = docJ(join(DIR, "trang-thai.json"), null); if (s) { tt.dongBo = { ...tt.dongBo, ...s.dongBo, dang: null }; tt.lichLuc = s.lichLuc || 0; tt.lichNguon = s.lichNguon || null; } } catch {}
const luuTT = () => writeFileSync(join(DIR, "trang-thai.json"), JSON.stringify({ dongBo: tt.dongBo, lichLuc: tt.lichLuc, lichNguon: tt.lichNguon }));

// ---- cảnh báo: giữ lịch sử trong ngày (lần đầu thấy, lần cuối, đã hết lúc nào, đánh giá)
const fCB = (ngay) => join(DIR_CB, ngay + ".json");
let cbNgay = L.ngayVH(Date.now()), cbDs = docJ(fCB(cbNgay), {});
let canhBaoHienTai = [];
function chamCanhBao(now = Date.now()) {
  const ngay = L.ngayVH(now);
  if (ngay !== cbNgay) { cbNgay = ngay; cbDs = docJ(fCB(ngay), {}); }
  const ds = L.tinhCanhBao(kho, lich, now, CFG);
  const moi = [];
  for (const c of ds) {
    const cu = cbDs[c.id];
    if (!cu) moi.push(c);
    cbDs[c.id] = { ...c, lanDau: cu?.lanDau ?? now, lanCuoi: now, het: null, danhGia: cu?.danhGia ?? null };
  }
  const con = new Set(ds.map((c) => c.id));
  for (const [id, c] of Object.entries(cbDs)) if (!con.has(id) && !c.het) c.het = now;
  writeFileSync(fCB(ngay), JSON.stringify(cbDs));
  canhBaoHienTai = ds;
  const gap = moi.filter((c) => c.muc === "gap" || c.loai === "gv-im" || c.loai === "ca-doi" || c.loai === "gio-trong");
  if (gap.length && CFG.thongBaoMac) thongBao(`${gap.length} cảnh báo mới cần xem`, gap.map((c) => c.loai === "gv-im" ? "GV im lặng" : c.loai === "ca-doi" ? "Cả trang im lặng" : c.loai === "gio-trong" ? "Giờ không ai trực" : "Học viên chờ").filter((v, i, a) => a.indexOf(v) === i).join(", "));
  return { tong: ds.length, moi: moi.length };
}
// Thông báo góc màn hình Mac: chỉ số lượng và loại, không ghi tên học viên.
function thongBao(tieuDe, noiDung) {
  if (process.platform !== "darwin") return;
  const q = (s) => String(s).replace(/["\\]/g, "");
  execFile("osascript", ["-e", `display notification "${q(noiDung)}" with title "Vận hành" subtitle "${q(tieuDe)}"`], () => {});
}

// ---- bản tin Zalo mỗi 20 phút + sau mỗi lượt đọc (DL-035; 30/11: chỉ ghim HV chờ quá 6 giờ, giao người, soát lại). Bật/tắt: cau-hinh.json → "zalo": { "bat": true } (không cần khởi động lại).
const F_ZST = join(DIR, "zalo-trang-thai.json"), F_ENV = join(ROOT, "..", "bi-mat.local.env"), F_GV = join(DIR, "giao-viec.jsonl");
function zaloCfg() {
  const z = { ...ZALO_MAC_DINH, ...(docJ(F_CFG, {}).zalo || {}) };
  if (!z.chatId) { const ch = docJ(join(DIR, "zalo-chat.json"), {}); z.chatId = Object.keys(ch).find((k) => ch[k]?.loai === "GROUP") || null; }
  return z;
}
function zaloToken() { // không bao giờ in ra
  if (process.env.ZALO_BOT_TOKEN) return process.env.ZALO_BOT_TOKEN.trim();
  try { const d = readFileSync(F_ENV, "utf8").split("\n").filter((l) => l.startsWith("ZALO_BOT_TOKEN=")).pop(); return d ? d.slice(15).trim() || null : null; } catch { return null; }
}
let zst = docJ(F_ZST, { viec: {} });
// ---- 01/12: sổ bàn giao đọc từ 2 nhóm Messenger nội bộ (tiện ích đọc mỗi lượt Pancake; chỉ đọc, không gửi)
const F_MSG = join(DIR, "messenger.json");
let soMsg = docJ(F_MSG, {});
const MSG_MAC_DINH = { bat: true, nhom: [{ id: "1072823101762200", ten: "Team CSKH & GV (Online)" }, { id: "5526387677426788", ten: "Team GV & Sales Online" }] };
const msgCfg = () => ({ ...MSG_MAC_DINH, ...(docJ(F_CFG, {}).messenger || {}) });
const luuZ = () => writeFileSync(F_ZST, JSON.stringify(zst));
const zinfo = { lanGui: null, loi: null, dang: false, tomTat: null };
function duTinh(now) { // dựng bản tin trên bản sao trạng thái
  const st = JSON.parse(JSON.stringify(zst));
  // 03/12: đầu bản tin ghi mốc của lượt đọc (08:00, 08:30…) để đối soát, không ghi phút gửi thật (thường trễ 1–3 phút).
  const K = CFG.phutDoc * 60e3, moc = tt.dongBo.mocLuot ?? tt.dongBo.xong;
  const nhanLuc = moc ? Math.floor(moc / K) * K : now;
  return { st, b: taoBanTin({ ds: canhBaoHienTai, kho, lich, now, nhanLuc, cfg: CFG, z: zaloCfg(), st, ghi: true, traMa, docLuc: tt.dongBo.xong || null, banGiao: soMsg, laHV, nghi: soNghi, aiDoc: zaloCfg().aiDoc === false ? null : (cv) => traCa(soAI, cv, CFG) }) };
}
// ---- 05/12 (anh Dũng duyệt, DL-056): AI đọc cả đoạn chat để phân loại ca, trước mỗi bản tin. Tắt: zalo.aiDoc = false (không cần khởi động lại).
const F_AI = join(DIR, "ai-doc-ca", "so.json");
mkdirSync(dirname(F_AI), { recursive: true });
const soAI = docJ(F_AI, { ca: {} });
let dangDocAI = false;
async function docCaAI(z) {
  if (dangDocAI || z.aiDoc === false) return;
  dangDocAI = true;
  try {
    const r = await docCa({ kho, cfg: CFG, laHV, goiAI, so: soAI, tranUsd: z.aiNgayUsd ?? 3 });
    writeFileSync(F_AI, JSON.stringify(soAI));
    if (r.tong) log(`AI đọc ca: ${r.xong}/${r.tong} trong ${r.giay}s, hôm nay $${r.usd.toFixed(2)}${r.loi ? " | lỗi: " + r.loi : ""}`);
  } catch (e) { log("AI đọc ca lỗi, dùng cách dò chữ: " + String(e.message).slice(0, 120)); } finally { dangDocAI = false; }
}
// ---- 03/12 (anh Dũng duyệt): khung giờ bot nghỉ vì máy ngủ / máy chủ tắt (server/bot-nghi.mjs)
const F_NGHI = join(DIR, "bot-nghi.json");
const soNghi = docJ(F_NGHI, {});
const nhipTho = () => { ghiNhip(soNghi, Date.now()); try { writeFileSync(F_NGHI, JSON.stringify(soNghi)); } catch { /* nhịp sau ghi lại */ } };
nhipTho(); setInterval(nhipTho, 30e3).unref();
// ---- 03/12 (anh Dũng): tag HỌC VIÊN trên Pancake (page lớn), đọc lại sau mỗi lượt đọc, trước khi dựng bản tin. Chỉ GET.
const F_TAG = join(DIR, "tag-hv.json");
let tagHV = docJ(F_TAG, {}); // mã hội thoại → { hv, luc }
const laHV = (cid) => tagHV[cid]?.hv ?? null; // null = chưa đọc được tag
async function capNhatTag(now = Date.now()) {
  const cids = [...kho.convs.values()].filter((cv) => cv.pid === pageId && L.phanTichCho(cv, CFG)).map((cv) => cv.cid);
  if (!cids.length) return;
  let hen; const qua = new Promise((_, hong) => { hen = setTimeout(() => hong(new Error("quá 60 giây")), 60e3); });
  try {
    const m = await Promise.race([docTag(cids), qua]), moi = {};
    for (const cid of cids) { if (m.has(cid)) moi[cid] = { hv: m.get(cid).includes("HỌC VIÊN"), luc: now }; else if (tagHV[cid]) moi[cid] = tagHV[cid]; }
    tagHV = moi; writeFileSync(F_TAG, JSON.stringify(tagHV));
    const thieu = cids.length - m.size; if (thieu) log(`tag HỌC VIÊN: ${thieu}/${cids.length} hội thoại chưa đọc được tag (giữ, không bỏ)`);
  } catch (e) { log("tag HỌC VIÊN đọc KHÔNG được, dùng tag lần trước: " + String(e.message).slice(0, 100)); }
  finally { clearTimeout(hen); }
}
capNhatTag(); // khởi động lại thì đọc tag luôn, không đợi lượt đọc kế tiếp
// 03/12 (anh Dũng): đọc 30′/lần, bắt đầu đúng :00 và :30. Bản tin chỉ dựng ngay sau mỗi lượt đọc; lượt chạy theo đồng hồ chỉ còn
// để báo "chưa đọc được Pancake" khi dữ liệu cũ (tiện ích đứng), tránh gửi đúp lúc :00/:30 (trước đây 12:00:14 và 12:00:33).
const duLieuCu = (now, z) => !tt.dongBo.xong || now - tt.dongBo.xong > z.duLieuCu * 60e3;
async function chayBanTin(now = Date.now(), theoDongHo = false) {
  const z = zaloCfg(); if (!z.bat || zinfo.dang) return;
  if (theoDongHo && !duLieuCu(now, z)) return;
  if (!theoDongHo) { await docCaAI(z); now = Date.now(); if (zinfo.dang) return; } // đọc cả trong giờ im để 08:00 có sẵn kết quả
  const gio = L.vn(now).getUTCHours();
  if (gio >= z.gioIm[0] && gio < z.gioIm[1]) return; // giờ im lặng (hết ca thật)
  const tok = zaloToken(); if (!tok || !z.chatId) { zinfo.loi = "Thiếu mã bot hoặc mã nhóm Zalo"; return; }
  zinfo.dang = true;
  try {
    const cu = !tt.dongBo.xong || now - tt.dongBo.xong > z.duLieuCu * 60e3;
    if (cu) { // dữ liệu cũ: không nhắc lung tung, chỉ báo 1 lần
      if (!zst.baoCu) {
        const r = await guiZalo(tok, z.chatId, `⚠️ Tool chưa đọc được Pancake từ ${tt.dongBo.xong ? L.hhmm(tt.dongBo.xong) : "đầu phiên"}. Bản tin tạm dừng, đọc lại được sẽ báo.`);
        if (r.ok) { zst.baoCu = now; luuZ(); zinfo.loi = null; } else zinfo.loi = r.loi;
      }
      return;
    }
    if (zst.baoCu) {
      const r = await guiZalo(tok, z.chatId, `✅ Tool đã đọc lại được Pancake lúc ${L.hhmm(tt.dongBo.xong)}. Bản tin chạy tiếp.`);
      if (r.ok) { zst.baoCu = null; zst.moc = now; luuZ(); } // chạy lại sau khi mất dữ liệu: việc tồn quá 3 giờ chỉ đếm
    }
    const { st, b } = duTinh(now);
    if (b.text) {
      // 03/12: giao theo lượt gửi mỗi GV một bong bóng. Bong bóng nào gửi hỏng (đã thử lại) thì trả ca trong đó về hàng chờ.
      let duoc = 0, loi = null;
      for (const g of b.bong || [{ text: b.text }]) {
        let r = await guiZalo(tok, z.chatId, g.text, g.styles);
        if (!r.ok && b.bong) { await new Promise((ok) => setTimeout(ok, 3000)); r = await guiZalo(tok, z.chatId, g.text, g.styles); }
        if (r.ok) duoc++; else { loi = r.loi; hoanTra(st, g, now); }
      }
      if (loi) log(`Zalo gửi KHÔNG được ${duoc ? "một phần" : ""}: ` + loi);
      if (!duoc) { zinfo.loi = loi; return; }
      soNghi.baoDen = now; // khung nghỉ đã lên bản tin, không báo lại
      zinfo.lanGui = now; zinfo.loi = null; zinfo.tomTat = `${b.soMoi} mới, ${b.soNhac} nhắc, ${b.soLeo} quá ${z.leo}′, ${b.soSoat || 0} đã soát`;
      // 30/11: sổ giao việc (ai được giao, ai trả lời, đúng người không) để cuối ngày/cuối tuần xem lại. Chỉ ở máy.
      log(`Zalo: gửi bản tin (${zinfo.tomTat})`);
    }
    // Sổ ghi cả khi lượt này không có gì để gửi (ca tự khép lại, giờ trống).
    for (const k of b.ketQua || []) appendFileSync(F_GV, JSON.stringify(k) + "\n");
    if (b.trong) appendFileSync(join(DIR, "gio-trong.jsonl"), JSON.stringify(b.trong) + "\n");
    zst = { ...st, baoCu: zst.baoCu ?? null }; luuZ();
  } finally { zinfo.dang = false; await xuLyHangLenh(); }
}

// ---- lệnh GV trả lời trong nhóm ("nhận 12", "xong 12", "chuyển Hiếu 12"). Chỉ nhận từ đúng nhóm đã cấu hình.
// Không lưu nội dung tin nhắn trong nhóm, chỉ xử lý lệnh rồi bỏ.
const hangLenh = [];
async function xuLyHangLenh() {
  while (hangLenh.length && !zinfo.dang) {
    const { text, nguoi, chatId } = hangLenh.shift();
    const z = zaloCfg(), tok = zaloToken();
    if (!tok || chatId !== z.chatId) continue;
    const tl = xuLyLenh(text, zst, CFG, Date.now(), nguoi, z);
    if (!tl) continue;
    luuZ();
    log(`Zalo: lệnh từ nhóm → ${tl.split("\n")[0].slice(0, 80)}`);
    const r = await guiZalo(tok, z.chatId, tl);
    if (!r.ok) zinfo.loi = r.loi;
  }
}
async function ngheZalo() {
  for (;;) {
    const z = zaloCfg(), tok = zaloToken();
    if (!z.bat || !tok || !z.chatId) { await new Promise((ok) => setTimeout(ok, 60e3)); continue; }
    const { ds, loi } = await layTinMoi(tok);
    if (loi) { zinfo.loiNghe = loi; await new Promise((ok) => setTimeout(ok, 15e3)); continue; }
    zinfo.loiNghe = null;
    for (const u of ds) {
      const m = u?.message; if (!m?.text || !m.chat?.id) continue;
      hangLenh.push({ text: String(m.text).slice(0, 300), nguoi: String(m.from?.display_name || "").slice(0, 60), chatId: m.chat.id });
    }
    await xuLyHangLenh();
  }
}
ngheZalo().catch((e) => log("Zalo nghe lỗi: " + String(e.message).slice(0, 160)));
let zKhung = Math.floor(Date.now() / (zaloCfg().phut * 60e3));
setInterval(() => {
  const now = Date.now(), k = Math.floor(now / (zaloCfg().phut * 60e3));
  if (k === zKhung) return; zKhung = k;
  chayBanTin(now, true).catch((e) => log("Zalo lỗi: " + String(e.message).slice(0, 160)));
}, 30e3).unref();

// ---- đọc thân request lớn (máy chủ chính chỉ nhận 100 KB)
const docThan = (req, max = 8e6) => new Promise((ok, bad) => {
  let s = ""; req.on("data", (c) => { s += c; if (s.length > max) { bad(new Error("Gói dữ liệu quá lớn")); req.destroy(); } });
  req.on("end", () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { bad(e); } });
});

function tinhTrang(now = Date.now()) {
  const ngay = L.ngayVH(now), dauNgay = L.mocGio(ngay, 3);
  const dsHet = Object.values(cbDs).filter((c) => c.het && c.lanDau >= dauNgay - 6 * 3600e3);
  const tk = {};
  for (const l of existsSync(F_DG) ? readFileSync(F_DG, "utf8").trim().split("\n").filter(Boolean) : []) {
    try { const j = JSON.parse(l); const o = (tk[j.loai] ||= { dung: 0, sai: 0, bo: 0 }); if (o[j.kq] != null) o[j.kq]++; } catch {}
  }
  const truc = L.dangTruc(kho, lich, now, CFG);
  return {
    bayGio: now, ngay, gio: L.gioVH(now), nguong: CFG.nguong, phutDoc: CFG.phutDoc,
    goiCuoi: tt.goiCuoi ? { tab: tt.goiCuoi.tab, cachGiay: Math.round((now - tt.goiCuoi.luc) / 1000) } : null,
    dongBo: { ...tt.dongBo, cachPhut: tt.dongBo.xong ? Math.round((now - tt.dongBo.xong) / 60e3) : null, soHoiThoaiKho: kho.convs.size },
    lich: { co: !!lich[ngay], luc: tt.lichLuc || null, loi: tt.lichLoi, nguon: tt.lichNguon, check: lich[ngay]?.check?.[L.gioVH(now)] ?? null },
    dangTruc: truc?.map((t) => ({ ...t, cuoiTxt: t.cuoi ? (t.cuoi < dauNgay ? "hôm qua " : "") + L.hhmm(t.cuoi) : null })) ?? null,
    canhBao: canhBaoHienTai.map((c) => ({ ...c, lanDau: cbDs[c.id]?.lanDau, danhGia: cbDs[c.id]?.danhGia ?? null, tuTxt: L.hhmm(c.tu) })),
    daHet: dsHet.sort((a, b) => b.het - a.het).slice(0, 40).map((c) => ({ id: c.id, loai: c.loai, muc: c.muc, tieuDe: c.tieuDe, lanDau: c.lanDau, het: c.het, danhGia: c.danhGia })),
    thongKe: tk,
    hoSo: { file: hoSo.file, loi: hoSo.loi, soMa: hoSo.bang?.soMa ?? 0 },
    zalo: { bat: zaloCfg().bat, lanGui: zinfo.lanGui, loi: zinfo.loi, loiNghe: zinfo.loiNghe || null, tomTat: zinfo.tomTat },
  };
}

/** Trả true nếu đã xử lý request. Trang /van-hanh không cần header; các /api/van-hanh/* cần header X-Tro-Ly như phần còn lại. */
export async function xuLyVanHanh(req, res, url, send) {
  if (req.method === "GET" && url.pathname === "/van-hanh") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "x-frame-options": "DENY", "cache-control": "no-store", "content-security-policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:" });
    res.end(trangVanHanh()); return true;
  }
  if (!url.pathname.startsWith("/api/van-hanh/")) return false;
  if (req.headers["x-tro-ly"] !== "1") { send(res, 403, { loi: "Không phải tiện ích Trợ lý" }); return true; }
  const p = url.pathname.slice("/api/van-hanh/".length), now = Date.now();

  if (p === "tinh-trang" && req.method === "GET") { send(res, 200, tinhTrang(now)); return true; }
  const body = req.method === "POST" ? await docThan(req) : {};

  // Tab robots.txt xin lượt đọc. Chỉ 1 tab được đọc (giữ lượt 3 phút kể từ lần hỏi cuối).
  if (p === "luot") {
    const tab = String(body.tab || "");
    tt.goiCuoi = { tab, luc: now }; // để biết phần nền tiện ích còn hỏi lượt không
    if (tt.lease && tt.lease.tab !== tab && now - tt.lease.luc < 3 * 60e3) { send(res, 200, { duoc: false, lyDo: "Một tab robots.txt khác đang đọc" }); return true; }
    tt.lease = { tab, luc: now };
    // Lượt đang chạy chỉ chặn lượt mới khi vẫn còn gửi dữ liệu trong 4 phút gần nhất (lượt bị ngắt giữa chừng thì bỏ qua).
    const dangDo = tt.dongBo.dang && now - (tt.dongBo.dangLuc || tt.dongBo.dang) < 4 * 60e3;
    // 03/12 (anh Dũng): mỗi khung phutDoc (30′) đọc 1 lần, bắt đầu ngay đầu khung (:00, :30) để tiện đối soát.
    // Khung đã có lượt đọc xong (tính theo lúc NHẬN lượt) thì chờ khung sau; lượt hỏng thì đọc lại trong khung.
    const K = CFG.phutDoc * 60e3, mocCu = tt.dongBo.mocLuot ?? tt.dongBo.xong;
    const can = !dangDo && (!mocCu || Math.floor(now / K) > Math.floor(mocCu / K));
    // Đọc từ lần trước − 10 phút (gối đầu). Lần đầu: 12 giờ trước.
    const since = new Date((tt.dongBo.batDau ? tt.dongBo.batDau - 10 * 60e3 : now - 12 * 3600e3)).toISOString().slice(0, 19);
    const ngay = L.ngayVH(now), mai = L.ngayVH(now + 864e5);
    const canLich = !tt.lichLuc || now - tt.lichLuc > 60 * 60e3 || !lich[ngay] || (L.gioVH(now) >= 20 && !lich[mai]);
    const thang = (ms) => { const d = L.vn(ms); return `Tháng ${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`; };
    // Hội thoại HV còn chờ: đọc lại trạng thái đã xem / chưa đọc mỗi lượt (trạng thái này đổi mà Pancake không đổi updated_at).
    const theoDoi = can ? [...kho.convs.values()].filter((cv) => L.phanTichCho(cv, CFG)).sort((a, b) => (a.tt?.luc ?? 0) - (b.tt?.luc ?? 0)).slice(0, 300).map((cv) => {
      // 30/11: gửi kèm mốc tin cuối đang giữ (UTC) để tiện ích đọc lại tin nhắn nếu Pancake có cập nhật mới hơn.
      const ms = L.tinCua(cv), cuoi = ms.length ? new Date(ms[ms.length - 1].ts).toISOString().slice(0, 19) : null;
      const a = L.phanTichCho(cv, CFG), tuCho = a ? new Date(a.tCho).toISOString().slice(0, 19) : cuoi;
      return [cv.pid, cv.cid, cuoi, cv.cust || "", tuCho];
    }) : [];
    // HV đang chờ mà chưa thấy mã khoá: nhờ tiện ích đọc lại Ghi chú (mỗi hội thoại thử lại sau 6 giờ, tối đa 60/lượt).
    if (can) tt.dongBo.xin = now; // lượt đọc bắt đầu (Messenger rồi Pancake); lượt xong thì dongBo được dựng lại, mất mốc này
    const canMa = can ? [...kho.convs.values()].filter((cv) => !cv.ma && !hoSo.bang?.theoCid.has(cv.cid) && cv.cust && now - (cv.docMa || 0) > 6 * 3600e3 && L.phanTichCho(cv, CFG))
      .slice(0, 60).map((cv) => { cv.docMa = now; return [cv.pid, cv.cid, cv.cust]; }) : [];
    send(res, 200, { duoc: true, can, since, pages: PAGES, phutDoc: CFG.phutDoc, lanCuoi: tt.dongBo.xong, theoDoi, canMa,
      messenger: can && msgCfg().bat ? msgCfg().nhom : null,
      lich: canLich ? { sheetId: cfgFile.sheetDangKyCa || "1B6YjUDFH9B0Exu8Q5tQo4uvsaiqzJ1YGgT6Yd6n-kiI", tabs: [...new Set([thang(now), thang(now + 7 * 864e5)])] } : null });
    return true;
  }
  if (p === "du-lieu") {
    if (body.batDau && !tt.dongBo.dang) tt.dongBo.dang = now;
    if (body.batDau) tt.dongBo.dangLuc = now;
    for (const c of body.phan || []) {
      if (!c?.cid || !PAGES.includes(String(c.pid))) continue;
      const cv = L.napHoiThoai(kho, c);
      if ((c.notes || []).some((n) => /\b[A-Z]\d{5}\b/.test(String(n.x ?? "")))) cv.coMa = true;
      if (hoSo.bang?.theoCid.has(cv.cid)) cv.coMa = true;
    }
    for (const u of body.capNhatTT || []) { const cv = kho.convs.get(u?.cid); if (cv && u.tt) cv.tt = L.docTT(u.tt); }
    if (body.xong && body.thatBai) {
      tt.dongBo = { ...tt.dongBo, dang: null, loi: (body.loi || []).slice(0, 5), loiLuc: now }; luuTT();
      log(`đọc Pancake KHÔNG được: ${(body.loi || []).join("; ").slice(0, 200)}`);
      send(res, 200, { ok: false }); return true;
    }
    if (body.xong) {
      L.donKho(kho, now);
      // Lượt đọc ra 0 hội thoại: không dời mốc đọc (có thể do chưa có phiên đăng nhập), lượt sau đọc lại từ mốc cũ.
      const rong = !(body.soHoiThoai > 0);
      tt.dongBo = { mocLuot: tt.dongBo.xin ?? now, dangLuc: null, batDau: rong && tt.dongBo.batDau ? tt.dongBo.batDau : (Date.parse(String(body.batDau) + "Z") || now), xong: now, soHoiThoai: body.soHoiThoai ?? 0, loi: (body.loi || []).slice(0, 10), dang: null, giay: body.giay ?? null };
      luuKho(); luuTT();
      const r = chamCanhBao(now);
      // 30/11: mỗi lượt đọc xong thì dựng bản tin luôn (ghim mới + soát lại việc đã giao), không đợi mốc đồng hồ.
      setTimeout(() => capNhatTag().then(() => chayBanTin(Date.now())).catch((e) => log("Zalo lỗi: " + String(e.message).slice(0, 160))), 2000);
      log(`đọc xong ${tt.dongBo.soHoiThoai} hội thoại (${tt.dongBo.giay ?? "?"} giây), ${r.tong} cảnh báo, ${r.moi} mới${tt.dongBo.loi.length ? `, ${tt.dongBo.loi.length} lỗi` : ""}`);
      send(res, 200, { ok: true, ...r }); return true;
    }
    send(res, 200, { ok: true }); return true;
  }
  if (p === "lich-ca") {
    let soNgay = 0; const loi = [], kieuDoc = [];
    // 02/12: ưu tiên bảng HTML (đúng chữ trong ô). CSV gviz làm mất tên ở cột phần lớn là số → chỉ dùng khi tab đó không có HTML.
    for (const tab of new Set([...Object.keys(body.html || {}), ...Object.keys(body.csv || {})])) {
      let ds = body.html?.[tab] ? L.docLichHTML(String(body.html[tab]), tab, CFG) : {}, kieu = "HTML";
      if (!Object.keys(ds).length && body.csv?.[tab]) { ds = L.docLichCSV(String(body.csv[tab]), tab, CFG); kieu = "CSV, có thể thiếu tên"; }
      if (!Object.keys(ds).length) { loi.push(`${tab}: không đọc được (chưa đăng nhập Google trong Chrome, hoặc tên tab khác)`); continue; }
      kieuDoc.push(`${tab} (${kieu})`);
      for (const [ngay, v] of Object.entries(ds)) {
        if (Math.abs(Date.parse(ngay) - now) > 10 * 864e5) continue; // chỉ giữ quanh hôm nay
        lich[ngay] = v; writeFileSync(join(DIR_LICH, ngay + ".json"), JSON.stringify(v)); soNgay++;
      }
    }
    tt.lichLuc = soNgay ? now : tt.lichLuc; tt.lichLoi = loi.length ? loi.join("; ") : null; tt.lichNguon = soNgay ? `Sheet Đăng ký ca · ${kieuDoc.join(", ")}` : tt.lichNguon;
    luuTT();
    log(`lịch ca: ${soNgay} ngày · ${kieuDoc.join(", ") || "—"}${loi.length ? " · " + loi.join("; ") : ""}`);
    if (soNgay && tt.dongBo.xong) chamCanhBao(now); // chưa đọc Pancake lần nào thì chưa chấm (kho trống sẽ báo nhầm GV im lặng)
    send(res, 200, { soNgay, loi }); return true;
  }
  if (p === "danh-gia") {
    const c = cbDs[body.id]; const kq = ["dung", "sai", "bo"].includes(body.kq) ? body.kq : null;
    if (!c || !kq) { send(res, 400, { loi: "Không thấy cảnh báo hoặc kết quả lạ" }); return true; }
    c.danhGia = { kq, ghiChu: String(body.ghiChu || "").slice(0, 300), luc: now };
    writeFileSync(fCB(cbNgay), JSON.stringify(cbDs));
    appendFileSync(F_DG, JSON.stringify({ luc: now, id: c.id, loai: c.loai, muc: c.muc, kq, ghiChu: c.danhGia.ghiChu, tieuDe: c.tieuDe }) + "\n");
    send(res, 200, { ok: true }); return true;
  }
  // Xem trước bản tin Zalo kế tiếp (không gửi, không đổi trạng thái).
  if (p === "messenger" && req.method === "POST") {
    // Tiện ích gửi các khối tin đọc được của 1 nhóm: { ten, khoi: [{ moc, dong, tim }] }. Chỉ lưu chữ cần để khớp tên + việc.
    const ten = String(body.ten || body.id || "").slice(0, 80), khoi = Array.isArray(body.khoi) ? body.khoi.slice(0, 400) : [];
    if (!ten) { send(res, 400, { loi: "thiếu tên nhóm" }); return true; }
    gopSo(soMsg, ten, khoi, now, CFG.sales || L.MAC_DINH.sales);
    writeFileSync(F_MSG, JSON.stringify(soMsg));
    send(res, 200, { ok: true, so: soMsg[ten].tin.length }); return true;
  }
  if (p === "zalo-xem" && req.method === "GET") {
    const z = zaloCfg();
    send(res, 200, { bat: z.bat, coMaBot: !!zaloToken(), coNhom: !!z.chatId, text: duTinh(now).b.text }); return true;
  }
  if (p === "cham-lai") { chamCanhBao(now); send(res, 200, tinhTrang(now)); return true; }
  send(res, 404, { loi: "Không có đường này" }); return true;
}

// Chấm lại mỗi phút (thời gian chờ tăng dần dù chưa có lượt đọc mới).
setInterval(() => { try { if (tt.dongBo.xong) chamCanhBao(); } catch (e) { log("lỗi chấm: " + e.message); } }, 60e3).unref();
// 01/12: chấm ngay khi khởi động. Trước đây danh sách cảnh báo rỗng tới phút đầu tiên → bản tin gửi lúc đó tưởng mọi ca đã xong.
try { if (tt.dongBo.xong) chamCanhBao(); } catch (e) { log("lỗi chấm: " + e.message); }
