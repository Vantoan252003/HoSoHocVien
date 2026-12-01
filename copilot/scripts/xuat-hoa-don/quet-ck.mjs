// Quét chuyển khoản vào TK công ty (ACB 1778888888, CONG TY TNHH GIAO DUC KIM LAN MUSIC) để xuất hoá đơn. CHỈ ĐỌC Pancake.
// Khung mặc định: 17:00 hôm qua → 17:00 hôm nay (giờ VN). Ca CK sau 17:00 thuộc báo cáo ngày mai.
// Quét 3 kênh: Page lớn, Page nhỏ, Zalo (bi-mat.local.env: PANCAKE_PAGE_<LON|NHO|ZALO>_ID/_TOKEN).
// Dùng:  node quet-ck.mjs                      (khung mặc định)
//        node quet-ck.mjs <từ ISO> <đến ISO>   (khung tuỳ chọn)
//        node quet-ck.mjs <quét từ> <quét đến> <kỳ từ> <kỳ đến> <ra.json>   (quét dần từng giờ — quet-dan.mjs gọi; không làm Excel)
// Bài học 23/11/2026:
//  - Lật trang danh sách hội thoại bằng last_conversation_id. Lật theo mốc giây (until) bị HỤT khi tool bắn tin
//    cập nhật hàng chục hội thoại trong cùng một giây (23/11: lấy được 6.029 / thực tế 14.649).
//  - Chỉ xét hội thoại Page đã gửi STK công ty bằng chữ (Thầy chốt 23/11). Ca ngoài bộ lọc này do email ACB bắt.
//  - Không đặt trần số hội thoại (cắt cụt = sót ca).
// Ra: data-private/xuat-hoa-don/<dd-mm-yyyy>.json + "XUAT HOA DON/BAO CAO XUAT HOA DON <dd-mm-yyyy>.xlsx".
// Ảnh đọc NGAY TRÊN MÁY (Vision macOS, scripts/ref-sua-bai/ocr-anh.js), không gửi ảnh đi đâu.
import { env } from "../../lib/ai.mjs";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const run = promisify(execFile);
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const OCR = join(ROOT, "scripts", "ref-sua-bai", "ocr-anh.js");
const OUT = join(ROOT, "data-private", "xuat-hoa-don"); mkdirSync(OUT, { recursive: true });
const DIR_ANH = join(OUT, "anh");
const GIA_KHOA = 2250000;
const KENH = [["LON", "Page lớn", 3], ["NHO", "Page nhỏ", 3], ["ZALO", "Zalo", 1]]; // [mã, tên, số luồng] — 28/11: Page nhỏ 1⇒3 luồng (đợt quảng cáo Black Friday 700–2.400 hội thoại/giờ)
const NGHI_MS = 500; // mỗi luồng ~2 lượt/giây
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function khungMacDinh() {
  const d = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const den = new Date(`${d}T17:00:00+07:00`);
  return [new Date(den.getTime() - 24 * 3600e3), den];
}
const [TU, DEN] = process.argv[3] ? [new Date(process.argv[2]), new Date(process.argv[3])] : khungMacDinh();
// Kỳ báo cáo (để xét "ảnh CK có trong kỳ không"); mặc định trùng khung quét. Quét dần thì khung quét chỉ là 1 giờ trong kỳ.
const [KY_TU, KY_DEN] = process.argv[5] ? [new Date(process.argv[4]), new Date(process.argv[5])] : [TU, DEN];
const RA_JSON = process.argv[6] || null;
const vn = (d) => { const x = new Date(d.getTime() + 7 * 3600e3); const p = (n) => String(n).padStart(2, "0"); return `${p(x.getUTCDate())}/${p(x.getUTCMonth() + 1)}/${x.getUTCFullYear()} ${p(x.getUTCHours())}:${p(x.getUTCMinutes())}`; };
const utc = (s) => new Date(String(s).replace(/(\.\d+)?$/, "Z"));
const ngayBaoCao = vn(KY_DEN).slice(0, 10).replace(/\//g, "-");
const strip = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
console.log(`Khung: ${vn(TU)} → ${vn(DEN)}`);

async function get(url) {
  for (let i = 1; i <= 5; i++) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(25000) }); const t = await r.text(); if (r.ok && t) { const j = JSON.parse(t); if (j.success !== false) return j; if (/access_token/i.test(j.message || "")) throw new Error("TOKEN"); } }
    catch (e) { if (e.message === "TOKEN") throw new Error("Token Pancake không hợp lệ"); }
    await sleep(1500 * i);
  }
  return null;
}

// ---- 1) danh sách hội thoại có cập nhật từ TU (lật trang bằng last_conversation_id) ----
async function danhSach(P, T) {
  const lat = async (tu, den) => {
    const m = new Map(); let last = "";
    for (let i = 0; i < 5000; i++) {
      await sleep(450);
      const j = await get(`https://pages.fm/api/public_api/v2/pages/${encodeURIComponent(P)}/conversations?since=${tu}&until=${den}${last ? `&last_conversation_id=${encodeURIComponent(last)}` : ""}&page_access_token=${encodeURIComponent(T)}`);
      // 24/11: mạng rớt ⇒ get() trả null; trước đây coi là "hết hội thoại" ⇒ phần quét 0 hội thoại mà vẫn tính là xong. Giờ báo LỖI để quét lại.
      if (j === null) throw new Error("không gọi được Pancake (mạng rớt?) khi lấy danh sách hội thoại");
      const c = (j?.conversations || []).filter((x) => x?.id); if (!c.length) break;
      const moi = c.filter((x) => !m.has(x.id)); for (const x of c) m.set(x.id, x); if (!moi.length) break;
      last = c.at(-1).id;
    }
    return m;
  };
  const batDau = Math.floor(Date.now() / 1000);
  const m = await lat(Math.floor(TU.getTime() / 1000), batDau + 60);
  for (const [k, v] of await lat(batDau - 120, Math.floor(Date.now() / 1000) + 60)) m.set(k, v); // hội thoại bị đẩy lên trong lúc lật
  return [...m.values()].filter((x) => x.type === "INBOX");
}

// ---- 2) đọc tin khách trong khung ----
// 25/11: Page nhắn khách "thầy nhận được học phí rồi" ngay sau khi tiền về ⇒ dấu hiệu ghép rất mạnh (vd Amy To: tiền 01:00, Page báo 01:06).
const XAC_NHAN = /(nhận được|đã nhận|nhận đủ)\s*(học phí|tiền|hp|rồi)/i;
const STK = /1778\s?888\s?8?88|KIM\s*LAN\s*MUSIC|KIM\s*LÂN\s*MUSIC/i;
const NOI_CK = /(đã|da|mới|vừa|vua)\s*(ck|chuyển khoản|chuyen khoan|chuyển tiền|chuyen tien|thanh toán|đóng tiền|gửi tiền)|(ck|chuyển khoản|chuyển tiền|chuyển) (rồi|xong)/i;
// 25/11: "Để chị nhờ em chị chuyển khoản rồi thầy gởi sách..." / "Chuyển khoản xong khi nào bắt đầu đc" là Ý ĐỊNH / CÂU HỎI, chưa CK ⇒ không tính.
const Y_DINH = /(^|[\s,.])(nhờ|sẽ|se|định|nếu|neu|khi nào|khi nao|bao giờ|bao gio|lát nữa|chút nữa|tí nữa|mai)([\s,.!?]|$)|^\s*để\s|\?/i;
// 25/11: ảnh Wise/Remitly "Payment in progress… expect your transfer to arrive" có chữ "Success" nhưng tiền CHƯA về (Daniel Nguyen).
const CHUA_XONG = /in progress|we expect|arrive within|will arrive|processing|pending|đang xử lý|đang chờ|chờ xử lý|invalid|không hợp lệ|thất bại|không thành công|failed|unsuccessful/i;
// 24/11: VPBank ghi "2 250 000" (cách bằng dấu cách) ⇒ nhận cả dấu cách làm dấu ngăn nghìn
const TIEN = /(?:[+-]\s?)?(?:VND\s*)?\b(\d{1,3}(?:[., ]\d{3}){1,3}|\d{6,9}(?=(?:[.,]00)?\s*(?:VND|VNĐ|đ|₫)))\b\s*(?:VND|VNĐ|đ|₫)?/gi; // 27/11: thêm số liền không dấu chấm "7900000.00 VND" (Remitly)
const NGAY = /(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/, GIO = /\b(\d{1,2}):(\d{2})(?::\d{2})?\b/;

async function docAnh(id, t, j, url) {
  const dir = join(DIR_ANH, encodeURIComponent(id)); mkdirSync(dir, { recursive: true });
  const f = join(dir, `${t.getTime()}-${j}.jpg`), o = f + ".json";
  if (!existsSync(f)) { const r = await fetch(url); if (!r.ok) throw new Error("tải ảnh " + r.status); writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
  if (!existsSync(o)) await run("osascript", ["-l", "JavaScript", OCR, f, o], { timeout: 60000 });
  const lines = JSON.parse(readFileSync(o)).dong.map((d) => d.text); const all = lines.join("\n");
  const tien = [...all.matchAll(TIEN)].map((x) => +x[1].replace(/[., ]/g, "")).filter((n) => n >= 100000 && n <= 100000000);
  const dongDu = lines.find((l) => NGAY.test(l) && GIO.test(l)); let gd = null;
  if (dongDu || NGAY.test(all)) {
    const n = (dongDu || all).match(NGAY), g = (dongDu || "").match(GIO);
    const d = new Date(`${n[3]}-${n[2].padStart(2, "0")}-${n[1].padStart(2, "0")}T${g ? g[1].padStart(2, "0") + ":" + g[2] : "00:00"}:00+07:00`);
    if (!isNaN(d)) gd = { d, coGio: !!g };
  }
  return { file: f, text: all, cty: /KIM\s*LAN|KIM\s*LÂN|177\s?888\s?8|GIAO\s*DUC\s*KIM/i.test(all), thanhCong: /thành công|thanh cong|success|hoàn tất|giao dịch thành|chuyển tiền thành|delivered|deposited|completed|has been sent|erfolgreich|abgeschlossen|gesendet|überwiesen/i.test(all) && !CHUA_XONG.test(all),
    tien: [...new Set(tien)], gd, laBienLai: tien.length > 0 && /(VND|VNĐ|₫|chuyển|giao dịch|tài khoản|ngân hàng|bank)/i.test(all) };
}

const BO_QUA = new Set(["pzl_g_687778379196899118_5473004040073945681"]); // Group kế toán: chính nơi gửi báo cáo, không phải khách
async function xetHoiThoai(P, T, c, kenh) {
  if (BO_QUA.has(c.id) || /kế toán/i.test(c.from?.name || c.ten || "")) return [];
  let ms = [];
  for (let trang = 0; trang < 6; trang++) { // đọc lùi tới khi chạm đầu khung và thấy tin STK (tối đa 180 tin)
    await sleep(NGHI_MS);
    const b = await get(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(P)}/conversations/${encodeURIComponent(c.id)}/messages?page_access_token=${encodeURIComponent(T)}${trang ? `&current_count=${ms.length}` : ""}`);
    if (!b && !trang) throw new Error("không đọc được tin (mạng rớt?)");
    if (!b) break; if (!trang) c._b = b;
    const arr = (b.messages || []).filter((m) => m?.id); ms = [...new Map([...ms, ...arr].map((m) => [m.id, m])).values()];
    // 25/11: chạm đầu khung nhưng CHƯA thấy tin STK ⇒ đọc lùi thêm (STK hay gửi vài giờ trước, khách nhắn nhiều thì tin STK bị đẩy ra khỏi 30 tin mới nhất)
    if (arr.length < 30 || (Math.min(...arr.map((m) => utc(m.inserted_at).getTime())) < TU.getTime() && ms.some((m) => STK.test(strip(m.original_message ?? m.message))))) break;
  }
  const b = c._b; if (!b) return [];
  const L = ms.sort((x, y) => String(x.inserted_at).localeCompare(String(y.inserted_at))).map((m) => { const f = m.from || {};
    return { t: utc(m.inserted_at), page: !!f.uid || f.id === P || f.name === "Thầy Minh Piano", text: strip(m.original_message ?? m.message), anh: (m.attachments || []).filter((a) => a?.type === "photo" || a?.type === "document").map((a) => a.url).filter(Boolean) }; });
  const khach = L.filter((m) => !m.page && m.t >= TU && m.t <= DEN);
  const coSTK = L.some((m) => m.page && STK.test(m.text));
  const stkTrongKhung = L.filter((m) => m.page && STK.test(m.text) && m.t >= TU && m.t <= DEN);
  // 25/11: tin STK cuối cùng Page gửi là TK cá nhân (vd 5163396 LE DUONG BICH NGOC gửi Daniel 17:14) ⇒ lời "đã nhận học phí" sau đó có thể là tiền vào TK đó
  const stkMoiNhat = L.filter((m) => m.page && /STK:?\s*\d{4,}/i.test(m.text)).at(-1);
  const stkCaNhan = !!stkMoiNhat && !STK.test(stkMoiNhat.text);
  const xacNhan = L.filter((m) => m.page && XAC_NHAN.test(m.text) && m.t >= TU && m.t <= DEN).map((m) => m.t.getTime());
  if (!khach.length && !stkTrongKhung.length && !xacNhan.length) return [];
  // 23/11 (Thầy chốt): CHỈ xét khách đã được Page gửi STK công ty bằng chữ. Kiểm trên 4 ca sót ngày 23/11: cả 4 đều có tin STK
  // trong 30 tin gần nhất ⇒ sót là do lỗi lật trang, không phải do bộ lọc. Khách tự CK không qua STK thì email ACB bắt.
  if (!coSTK) return [];
  const stkCuoi = L.filter((m) => m.page && STK.test(m.text)).at(-1);
  const tenCK = stkCuoi ? (stkCuoi.text.match(/Nội dung CK:?\s*([^\n_]+)/i) || [])[1]?.trim() : null;
  const base = { kenh, hoiThoai: c.id, ten: tenCK || b.conv_from?.name || c.from?.name, tenFB: b.conv_from?.name || c.from?.name,
    sdt: [...new Set([...(b.conv_phone_numbers || []), ...(b.recent_phone_numbers || [])].map((s) => String(s).replace(/^\+84/, "0")))].join(" / "), ...(xacNhan.length ? { xacNhan } : {}), ...(stkCaNhan ? { stkCaNhan } : {}) };
  const anhs = [];
  for (const m of khach) for (const [j, u] of m.anh.entries()) { try { anhs.push({ m, ...(await docAnh(c.id, m.t, j, u)) }); } catch (e) { anhs.push({ m, loi: String(e.message) }); } }
  const tot = anhs.find((a) => a.laBienLai && a.cty && a.thanhCong && a.tien.length);
  const khac = anhs.find((a) => a.laBienLai && a.cty && a.tien.length) || (coSTK && anhs.find((a) => a.laBienLai && a.tien.length));
  const noiCK = khach.filter((m) => NOI_CK.test(m.text) && !Y_DINH.test(m.text));
  const ocr = (a) => (a?.text || "").replace(/\s+/g, " ").slice(0, 600);
  const tienChon = (a) => (a.tien.includes(GIA_KHOA) ? GIA_KHOA : a.tien[0]);
  if (tot) {
    // 24/11: 1 khách có thể gửi NHIỀU ảnh CK (Hoàng Thuý Hạnh: 2.250.000 + 550.000) ⇒ mỗi ảnh tốt 1 dòng (bỏ ảnh trùng tiền + giờ)
    const daCo = new Set(), dongs = [];
    for (const a of anhs.filter((a) => a.laBienLai && a.cty && a.thanhCong && a.tien.length)) {
      const gd = a.gd?.d || a.m.t, k = `${tienChon(a)}|${a.gd?.coGio ? gd.getTime() : a.m.t.getTime()}`; if (daCo.has(k)) continue; daCo.add(k);
      const trong = gd >= KY_TU && gd <= KY_DEN;
      dongs.push({ ...base, tien: tienChon(a), tienAnh: a.tien, lucMs: gd.getTime(), ocr: ocr(a), luc: vn(gd) + (a.gd?.coGio ? "" : " (giờ gửi ảnh)"), anh: a.file, do: !trong,
        ghiChu: !trong ? `CẦN XEM THỦ CÔNG: ảnh ghi giao dịch ${vn(gd)}, NGOÀI khung (khách gửi ảnh lúc ${vn(a.m.t)}). Kiểm tra đã xuất ở báo cáo trước chưa.`
          : (tienChon(a) !== GIA_KHOA ? `Số tiền ${tienChon(a).toLocaleString("vi-VN")} khác giá khoá 24W, kiểm tra tên khoá.` : "") });
    }
    return dongs;
  }
  if (khac) {
    const gd = khac.gd?.d || khac.m.t;
    // tkKhac: biên lai chuyển THÀNH CÔNG nhưng người nhận không phải công ty (vd 96241 NGUYEN DAN PHUONG) — Thầy chốt 25/11 chỉ xét TK công ty
    return [{ ...base, tien: tienChon(khac), tienAnh: khac.tien, lucMs: gd.getTime(), ocr: ocr(khac), luc: vn(gd), anh: khac.file, do: true, ...(!khac.cty && khac.thanhCong ? { tkKhac: true } : {}),
      ghiChu: `CẦN XEM THỦ CÔNG: có ảnh chuyển tiền nhưng ${khac.cty ? "" : "KHÔNG thấy người nhận Kim Lân Music; "}${khac.thanhCong ? "" : "không thấy chữ \"thành công\"; "}đối chiếu sao kê.` }];
  }
  if (coSTK && noiCK.length) {
    const m = noiCK.at(-1);
    return [{ ...base, tien: GIA_KHOA, lucMs: m.t.getTime(), chiNhan: true, luc: vn(m.t) + " (giờ nhắn)", do: true,
      ghiChu: `CẦN XEM THỦ CÔNG: chỉ nhắn "${m.text.replace(/\s+/g, " ").slice(0, 80)}", KHÔNG có ảnh chuyển khoản đọc được. Số tiền là giá khoá, chưa đối chiếu sao kê.` }];
  }
  // Đã được gửi STK nhưng chưa gửi ảnh/chưa báo CK: không vào Excel, chỉ làm danh sách ứng viên để dò tiền vào chưa rõ chủ.
  const moc = (stkTrongKhung.at(-1) || khach.at(-1) || { t: new Date(xacNhan[0]) }).t;
  return [{ ...base, ungVien: true, lucMs: moc.getTime(), luc: vn(moc) }];
}

async function quetKenh([ma, ten, soLuong]) {
  const P = env[`PANCAKE_PAGE_${ma}_ID`], T = env[`PANCAKE_PAGE_${ma}_TOKEN`];
  if (!P || !T) return { ma, ten, loi: "chưa có mã trang/token trong bi-mat.local.env", rows: [] };
  try {
    // THỬ (25/11): CHI_HOI_THOAI="id1,id2" ⇒ chỉ xét các hội thoại này, bỏ bước lấy danh sách (để kiểm sửa lỗi nhanh)
    const chi = (process.env.CHI_HOI_THOAI || "").split(",").filter((x) => x && (ma === "ZALO" ? x.startsWith("pzl") : x.startsWith(P + "_")));
    const ds = process.env.CHI_HOI_THOAI ? chi.map((id) => ({ id, from: {} })) : await danhSach(P, T); console.log(`${ten}: ${ds.length} hội thoại có cập nhật`);
    // 28/11 (Thầy: "chỉ cần những ai đã được gửi STK"): SỔ SỐ TIN mỗi hội thoại. Hội thoại chỉ tăng ĐÚNG 1 tin so với lần đọc trước,
    // và tin cuối là tin MÁY TỰ GỬI (quảng cáo hàng loạt: last_sent_by không có uid/admin_name), không phải STK / "đã nhận học phí"
    // ⇒ giữa 2 lần quét khách không nhắn gì, không có ảnh CK mới ⇒ bỏ qua, không mở. Có tin khách / nhân viên / chưa có trong sổ ⇒ đọc như cũ.
    const fSo = join(OUT, "dan", `so-hoi-thoai-${ma}.json`);
    const so = (() => { try { return JSON.parse(readFileSync(fSo, "utf8")); } catch { return {}; } })();
    const tuDong = (x) => { const s = x.last_sent_by || {}; return s.id === P && !s.uid && !s.admin_name; };
    const boQuaDuoc = (x) => typeof x.message_count === "number" && typeof so[x.id] === "number" && x.message_count === so[x.id] + 1
      && tuDong(x) && !STK.test(x.snippet || "") && !XAC_NHAN.test(x.snippet || "");
    const kiemBoQua = !!process.env.KIEM_BO_QUA; // THỬ: vẫn đọc cả hội thoại "bỏ qua được" để kiểm không sót
    const boQua = kiemBoQua ? [] : ds.filter(boQuaDuoc), docDs = kiemBoQua ? ds : ds.filter((x) => !boQuaDuoc(x));
    const seBoQua = new Set(ds.filter(boQuaDuoc).map((x) => x.id));
    if (boQua.length || kiemBoQua) console.log(`${ten}: bỏ qua ${seBoQua.size} hội thoại chỉ có thêm 1 tin máy tự gửi (quảng cáo)${kiemBoQua ? " — CHẾ ĐỘ KIỂM: vẫn đọc" : ""}`);
    const daDoc = new Set(boQua.map((x) => x.id));
    const rows = []; let i = 0, xong = 0, soLoi = 0;
    await Promise.all(Array.from({ length: soLuong }, async () => {
      while (i < docDs.length) { const c = docDs[i++]; try { const r = await xetHoiThoai(P, T, c, ten); rows.push(...r); daDoc.add(c.id);
          if (kiemBoQua && seBoQua.has(c.id) && r.length) console.log(`${ten}: KIỂM BỎ QUA — SAI: hội thoại ${c.id} bị bỏ qua nhưng có ${r.length} dòng`); } catch (e) { soLoi++; console.log(ten, "lỗi 1 hội thoại:", e.message); }
        if (++xong % 1000 === 0) console.log(`${ten}: ${xong}/${docDs.length}`); }
    }));
    if (!process.env.CHI_HOI_THOAI) { let moi = {}; try { moi = JSON.parse(readFileSync(fSo, "utf8")); } catch {}
      // chỉ ghi sổ hội thoại KHÔNG có gì mới sau giờ cuối lượt này (DEN): tin sau DEN thuộc lượt sau, phải để lượt sau đọc
      const capNhat = (x) => Date.parse(String(x.updated_at || "").replace(/(\.\d+)?$/, "Z")) <= DEN.getTime();
      for (const x of ds) if (daDoc.has(x.id) && typeof x.message_count === "number" && capNhat(x)) moi[x.id] = x.message_count;
      writeFileSync(fSo, JSON.stringify(moi)); }
    // có hội thoại đọc lỗi ⇒ cả kênh tính là LỖI (phần này sẽ được quét lại; 17h không gửi kế toán khi còn lỗi)
    return { ma, ten, soHoiThoai: ds.length, boQua: seBoQua.size, rows, ...(soLoi ? { loi: `${soLoi} hội thoại đọc lỗi (mạng?)` } : {}) };
  } catch (e) { return { ma, ten, loi: e.message, rows: [] }; }
}

const ketKenh = await Promise.all(KENH.map(quetKenh));
const tatCa = ketKenh.flatMap((k) => k.rows);
const dong = tatCa.filter((r) => !r.ungVien), ungVien = tatCa.filter((r) => r.ungVien);
const khoa = (s) => { const [d, t] = s.split(" "); return d.split("/").reverse().join("") + (t || ""); };
dong.sort((a, b) => (a.do - b.do) || khoa(a.luc).localeCompare(khoa(b.luc)));
const ket = { tu: vn(KY_TU), den: vn(KY_DEN), tuMs: KY_TU.getTime(), denMs: KY_DEN.getTime(), quetTuMs: TU.getTime(), quetDenMs: DEN.getTime(), ngay: ngayBaoCao, kenh: ketKenh.map(({ rows, ...k }) => k), dong, ungVien };
if (RA_JSON) { writeFileSync(RA_JSON, JSON.stringify(ket, null, 1)); }
else {
  const fJson = join(OUT, `${ngayBaoCao}.json`); writeFileSync(fJson, JSON.stringify(ket, null, 1));
  // File chỉ-Pancake để soát nội bộ; báo cáo chính thức do lam-bao-cao.mjs làm sau khi đối chiếu ngân hàng.
  const fXlsx = join(OUT, `pancake-${ngayBaoCao}.xlsx`);
  await run("python3", [join(HERE, "lam-excel.py"), fJson, fXlsx], { env: { ...process.env, PYTHONPATH: join(HERE, "py") } });
}
for (const k of ket.kenh) console.log(`${k.ten}: ${k.loi ? "LỖI " + k.loi : (k.boQua ? `bỏ qua ${k.boQua} quảng cáo / ` : "") + k.soHoiThoai + " hội thoại"}`);
console.log(`XONG | xanh: ${dong.filter((d) => !d.do).length} | đỏ: ${dong.filter((d) => d.do).length} | ra: ${RA_JSON || join(OUT, `${ngayBaoCao}.json`)}`);
