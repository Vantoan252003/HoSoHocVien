// TAG BẢO LƯU trên Pancake page lớn — ĐANG Ở CHẾ ĐỘ "CHỈ BÁO, KHÔNG LÀM".
// Diễn biến 02/12: thầy muốn tool CÓ KHẢ NĂNG tháo tag, nhưng "tạm thời đừng gắn tag bậy bạ, sẽ ảnh hưởng rất lớn đến vận hành hiện tại".
// Thầy duyệt bước đệm: máy chỉ GHI RA việc nó ĐỊNH làm ("định tháo tag của mã này, vì…"), CSKH vẫn tháo tay như cũ; thầy/quản lý so vài ngày, khớp thì mới bật thật.
//
// CHE_DO:
//   "tat"  : không chạy gì.
//   "bao"  : CHỈ ĐỌC Pancake (đọc danh sách hội thoại đang mang tag). KHÔNG có đường nào gọi lệnh đổi tag: doiTagThat() tự từ chối khi chưa ở "that".
//   "that" : gắn / tháo tag thật. CHỈ đổi sang khi thầy nói rõ.
// Luật máy dùng để quyết định (giống nhau ở "bao" và "that"): xem khối LUẬT 12/12 phía dưới (có đợt bảo lưu ĐANG chạy ⇔ có tag).
//   - Page nhỏ / chưa nối hội thoại ⇒ không đụng.
//   - ("that") tối đa TOI_DA người một lượt, quá thì không đổi tag của ai.
//   - Hồ sơ hiện tới máy chủ qua lượt đồng bộ sheet mỗi sáng / nút "Cập nhật từ sheet"; khi Hồ sơ có kho chung thì gọi xetTag ngay lúc lưu bảo lưu để gắn tức thì.
// Để so với thực tế, ở "bao" máy còn ghi: tag của người đó CÒN hay ĐÃ được tháo / gắn tay, những lần người tháo tag khi hồ sơ còn đợt đang chạy (tay),
// và những lần người gắn tag mà hồ sơ CHƯA có đợt đang chạy (ganTay: GV gắn trước, sheet ghi sau; hoặc quên nhập hồ sơ).
// Ghi data-private/ho-so-hoc-vien/tag-bao-luu.json (web Hồ sơ đọc): chỉ mã khoá, lúc, lý do. Không tên, không chữ tin.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";

export const CHE_DO = "bao";
const D_HS = new URL("../data-private/ho-so-hoc-vien/", import.meta.url);
const P = fileURLToPath(new URL("tag-bao-luu.json", D_HS));
const P_MANG = fileURLToPath(new URL("../data-private/tag-bao-luu/mang.json", import.meta.url)); // ảnh chụp các hội thoại đang mang tag (để biết ai vừa được tháo tay)
export const TAG_BL = 136; // tag BẢO LƯU của page lớn
export const BAT_TU = Math.round(Date.UTC(2026, 11, 2) / 864e5); // 02/12/2026
const TOI_DA = 15, THU_LAI = 5, THEO_DOI = 14; // theo dõi "tag còn hay đã tháo" trong 14 ngày
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / 864e5);
const d2 = (n) => String(n).padStart(2, "0");
const fNg = (n) => { const d = new Date(n * 864e5); return `${d2(d.getUTCDate())}/${d2(d.getUTCMonth() + 1)}`; };
const docJ = (u, mac) => { try { return JSON.parse(fs.readFileSync(u)); } catch { return mac; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = () => env.PANCAKE_PAGE_LON_ID, tk = () => encodeURIComponent(env.PANCAKE_PAGE_LON_TOKEN);

// cho phép thay đường gọi Pancake khi chạy thử (tests)
const GOC = () => ({ ds: dsMangTagThat, thao: (c) => doiTagThat(c, "remove"), gan: (c) => doiTagThat(c, "add") });
let goi = GOC(), cheDo = CHE_DO;
export const _datGoi = (g, che) => { goi = g ? { ...GOC(), ...g } : GOC(); cheDo = che || CHE_DO; };

async function lay(u, opt) {
  for (let i = 1; i <= 4; i++) {
    await sleep(450);
    const r = await fetch(u, opt).catch(() => ({ status: 0 }));
    if (r.status === 429 || r.status >= 500 || r.status === 0) { await sleep(1500 * i); continue; }
    const b = await r.json().catch(() => null);
    if (!r.ok || b?.success === false) throw new Error(`HTTP ${r.status}`);
    return b;
  }
  throw new Error("Pancake không phản hồi");
}
// Các hội thoại page lớn đang mang tag BẢO LƯU (CHỈ ĐỌC).
async function dsMangTagThat() {
  const m = new Set(), TU = Math.floor(Date.UTC(2023, 0, 1) / 1000); let until = Math.floor(Date.now() / 1000) + 60, dung = 0;
  for (let lan = 0; lan < 60; lan++) {
    const b = await lay(`https://pages.fm/api/public_api/v2/pages/${page()}/conversations?tags=${TAG_BL}&since=${TU}&until=${until}&page_access_token=${tk()}`);
    const all = (b?.conversations ?? []).filter((c) => c?.id); if (!all.length) break;
    const moi = all.filter((c) => !m.has(c.id));
    for (const c of moi) if ((c.tags ?? []).map((t) => +(t?.id ?? t)).includes(TAG_BL)) m.add(c.id);
    if (!moi.length) { if (++dung > 3) break; until -= 1; continue; }
    dung = 0;
    until = Math.min(until - 1, Math.min(...all.map((c) => Math.floor(Date.parse(String(c.updated_at).replace(/(\.\d+)?$/, "Z")) / 1000))));
    if (until < TU) break;
  }
  return m;
}
// Lệnh DUY NHẤT ghi lên Pancake trong file này (gắn = "add", tháo = "remove"). Tự từ chối khi chưa ở chế độ "that".
async function doiTagThat(conv, action) {
  if (CHE_DO !== "that") throw new Error("máy đang ở chế độ chỉ báo, không đổi tag");
  if (action !== "add" && action !== "remove") throw new Error("lệnh tag lạ");
  const b = await lay(`https://pages.fm/api/public_api/v1/pages/${page()}/conversations/${encodeURIComponent(conv)}/tags?page_access_token=${tk()}`,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, tag_id: TAG_BL }) });
  const sau = (b?.data ?? b?.tags ?? []).map((t) => +(t?.id ?? t)).filter((x) => !isNaN(x));
  if (action === "remove" && sau.includes(TAG_BL)) throw new Error("tag vẫn còn sau khi tháo");
  if (action === "add" && sau.length && !sau.includes(TAG_BL)) throw new Error("chưa thấy tag sau khi gắn");
  return sau;
}

// LUẬT 12/12 (thầy chốt, thay luật 02/12 "chờ việc Hết bảo lưu xong mới tháo"):
//   "Tag TỰ ĐỘNG được gắn khi hồ sơ bảo lưu xuất hiện trong hồ sơ học (và đang diễn ra); ngược lại, tự động gỡ khi hồ sơ bảo lưu đã hết hạn."
//   ⇒ Hội thoại page lớn có ĐỢT BẢO LƯU ĐANG DIỄN RA (ngày nghỉ ≤ hôm nay < ngày học lại) ⇔ phải mang tag. Đợt chưa tới ngày nghỉ chưa tính.
//   - Có đợt đang chạy mà chưa có tag ⇒ định gắn.
//   - Có tag mà không còn đợt nào đang chạy (đợt đã hết, hoặc chỉ có đợt sắp tới) ⇒ định tháo.
//   - Có tag mà hồ sơ KHÔNG có đợt bảo lưu nào, hoặc người vừa gắn tag tay: có thể sheet chưa ghi kịp (hồ sơ tới máy chủ qua lượt đồng bộ sáng) ⇒ chờ CHO_HS giờ rồi mới định tháo.
const CHO_HS = 30 * 3600e3;
const dangChayDot = (ds, T) => ds.filter((b) => b.s <= T && T < b.e).sort((a, b) => b.e - a.e)[0];

let dangChay = false;
export async function xetTag(log = () => {}, { thu = false } = {}) {
  if (cheDo === "tat") return { tat: true };
  if (dangChay) return null; dangChay = true;
  try {
    const that = cheDo === "that", luc = Date.now(), T = ngayVN(luc);
    const the = docJ(new URL("the-hoc-vien.json", D_HS), { the: {} }).the || {}, noi = docJ(new URL("noi-pancake.json", D_HS), {});
    const o = docJ(P, {}); o.ds ||= {}; o.ls ||= []; o.tay ||= []; o.ganTay ||= []; o.thay ||= {};
    const noiCua = (ma) => noi[ma] || noi[ma.split(" ")[0]], convCua = (ma) => { const n = noiCua(ma); return n && n.page === "LON" ? n.conv : null; };
    // đợt bảo lưu theo hội thoại (một người có thể có nhiều mã khoá); k = số đợt theo thứ tự sheet (04/12), như việc Hết bảo lưu
    const theoConv = new Map(), maCua = new Map();
    for (const [ma, x] of Object.entries(the)) {
      const c = convCua(ma); if (!c) continue; if (!maCua.has(c) || x.bl?.length) maCua.set(c, ma);
      const dot = x.blg || x.bl || [];
      if (dot.length) { if (!theoConv.has(c)) theoConv.set(c, []); dot.forEach(([s, e], k) => theoConv.get(c).push({ ma, k, s, e })); }
    }
    const anhCu = docJ(P_MANG, null);
    const mang = await goi.ds(); // CHỈ ĐỌC
    // so ảnh chụp lần trước với lần này TRƯỚC khi quyết định (bỏ qua khi lượt đọc có vẻ thiếu): người tháo / gắn tay có khớp luật không
    let tayMoi = 0;
    if (Array.isArray(anhCu?.ds) && mang.size >= anhCu.ds.length * 0.8) {
      const cu = new Set(anhCu.ds);
      for (const c of anhCu.ds) if (!mang.has(c)) {
        const ma = maCua.get(c); if (!ma || o.tay.some((t) => t.ma === ma && luc - t.luc < 864e5)) continue;
        const khop = !dangChayDot(theoConv.get(c) || [], T); o.tay.push({ luc, ma, ...(khop ? { khop: 1 } : {}) }); if (!khop) tayMoi++;
      }
      for (const c of mang) if (!cu.has(c)) {
        const ma = maCua.get(c); if (!ma || o.ganTay.some((t) => t.ma === ma && luc - t.luc < 864e5)) continue;
        o.ganTay.push({ luc, ma, ...(dangChayDot(theoConv.get(c) || [], T) ? { khop: 1 } : {}) });
      }
    }
    const lam = [], lamGan = []; let dinh = 0, dinhGan = 0, choHS = 0;
    const thuLai = (c) => c.kq === "loi" && (c.lan || 0) < THU_LAI;
    // GẮN: có đợt đang chạy mà chưa mang tag
    for (const [conv, ds] of theoConv) {
      const dot = dangChayDot(ds, T); if (!dot || mang.has(conv)) continue;
      const id = dot.ma + "|gan@" + dot.s, c = o.ds[id], ly = `hồ sơ có đợt bảo lưu đang chạy ${fNg(dot.s)}–${fNg(dot.e)}`;
      if (!that) { if (c?.kq !== "dinhgan") { dinhGan++; o.ds[id] = { kq: "dinhgan", luc, D: dot.s, e: dot.e, ly: `Máy định gắn tag Bảo lưu (${ly})`, con: false }; } continue; }
      if (c && c.kq !== "dinhgan" && !thuLai(c)) continue;
      lamGan.push({ id, ma: dot.ma, conv, D: dot.s, e: dot.e, ly });
    }
    // THÁO: mang tag mà không còn đợt nào đang chạy
    for (const conv of mang) {
      const ma = maCua.get(conv); if (!ma) continue; // chưa nối hồ sơ / page nhỏ ⇒ không đụng
      const ds = theoConv.get(conv) || [];
      if (dangChayDot(ds, T)) { delete o.thay[conv]; continue; }
      // người vừa gắn tag (trong CHO_HS giờ) mà hồ sơ chưa có đợt đang chạy: chờ sheet ghi kịp, chưa định tháo
      if (o.ganTay.some((t) => t.ma === ma && !t.khop && luc - t.luc < CHO_HS)) { choHS++; continue; }
      const het = ds.filter((b) => b.e <= T).sort((a, b) => b.e - a.e)[0], toi = ds.filter((b) => b.s > T).sort((a, b) => a.s - b.s)[0];
      let id, ly, D = null;
      if (het) { id = `${het.ma}|bl${het.k}`; D = het.e; ly = `đợt bảo lưu đã hết, học lại từ ${fNg(het.e)}`; delete o.thay[conv]; }
      else if (toi) { id = `${toi.ma}|cho@${toi.s}`; D = toi.s; ly = `đợt bảo lưu chưa bắt đầu`; delete o.thay[conv]; }
      else {
        // hồ sơ chưa có đợt nào: chờ sheet ghi kịp
        if (!o.thay[conv]) o.thay[conv] = luc;
        if (luc - o.thay[conv] < CHO_HS) { choHS++; continue; }
        id = `${ma}|treo`; ly = `hội thoại mang tag mà hồ sơ không có đợt bảo lưu nào (thấy từ ${fNg(ngayVN(o.thay[conv]))})`;
      }
      if (toi && het) ly += `; đợt sau bắt đầu ${fNg(toi.s)}, máy gắn lại hôm đó`; else if (toi) ly += `, bắt đầu ${fNg(toi.s)}; máy gắn hôm đó`;
      const c = o.ds[id];
      if (!that) { if (c?.kq !== "dinh") { dinh++; o.ds[id] = { kq: "dinh", luc, D, ly: `Máy định tháo tag Bảo lưu (${ly})`, con: true }; } continue; }
      if (c && c.kq !== "dinh" && c.kq !== "san" && !thuLai(c)) continue;
      lam.push({ id, ma: id.split("|")[0], k: id.split("|")[1], conv, D, ly });
    }
    for (const c of Object.keys(o.thay)) if (!mang.has(c)) delete o.thay[c];
    // theo dõi 14 ngày: tag của những người máy đã có ý kiến còn hay đã được tháo / gắn tay; ý định không còn đúng thì bỏ
    for (const [id, x] of Object.entries(o.ds)) {
      if (!["dinh", "giu", "dinhgan"].includes(x.kq) || x.het || ngayVN(x.luc) < T - THEO_DOI) continue;
      const ma = id.split("|")[0], c = convCua(ma); if (!c) continue; const con = mang.has(c), dang = dangChayDot(theoConv.get(c) || [], T);
      if (x.kq === "dinhgan") { if (!x.con && con) x.lucCo = luc; x.con = con; if (!con && !dang) x.het = 1; } // hết đợt mà chưa ai gắn ⇒ thôi theo dõi
      else if (x.kq === "giu") { x.con = con; if (!dang) x.het = 1; } // ý định cũ (luật 02/12)
      else { if (x.con && !con) x.lucHet = luc; x.con = con; if (dang && con) x.kq = "bo"; } // đợt mới bắt đầu, tag lại đúng ⇒ máy bỏ ý định tháo
    }
    // người gắn trước, hồ sơ có đợt đang chạy sau ⇒ khớp; người tháo khi đợt đã hết (ngày học lại tới sau) ⇒ khớp
    for (const t of o.ganTay) if (!t.khop) { const c = convCua(t.ma); if (c && dangChayDot(theoConv.get(c) || [], T)) t.khop = 1; }
    for (const t of o.tay) if (!t.khop) { const c = convCua(t.ma); if (c && !dangChayDot(theoConv.get(c) || [], T) && !mang.has(c)) t.khop = 1; }

    if (thu) return { dinh, dinhGan, choHS, se: lam.map((v) => v.ma), seGan: lamGan.map((v) => v.ma), mang: mang.size };
    if (!anhCu || mang.size >= (anhCu.ds?.length || 0) * 0.8) { fs.mkdirSync(fileURLToPath(new URL("../data-private/tag-bao-luu/", import.meta.url)), { recursive: true }); fs.writeFileSync(P_MANG, JSON.stringify({ luc, ds: [...mang] })); }

    let thao = 0, gan = 0, loi = 0;
    if (that) {
      const soConv = new Set(lam.map((v) => v.conv)).size + lamGan.length;
      if (soConv > TOI_DA) { log(`tag bảo lưu: ${soConv} người cần gắn / tháo trong một lượt, quá ${TOI_DA} ⇒ máy KHÔNG đổi tag của ai, chờ kiểm lại`); ghi(o, mang.size); return { thao: 0, gan: 0, qua: soConv }; }
      for (const v of lam) {
        try {
          await goi.thao(v.conv); thao++;
          o.ds[v.id] = { kq: "thao", luc: Date.now(), D: v.D, ly: `Máy đã tháo tag Bảo lưu (${v.ly})` };
          o.ls.push({ luc: Date.now(), ma: v.ma, k: v.k, viec: `Máy tháo tag Bảo lưu: ${v.ly}` });
        } catch (e) {
          loi++; const lan = (o.ds[v.id]?.lan || 0) + 1;
          o.ds[v.id] = { kq: "loi", luc: Date.now(), D: v.D, lan, ly: lan >= THU_LAI ? "Máy chưa tháo được tag, cần tháo tay trên Pancake" : "Máy chưa tháo được tag, sẽ thử lại" };
        }
      }
      for (const v of lamGan) {
        try {
          await goi.gan(v.conv); gan++;
          o.ds[v.id] = { kq: "gan", luc: Date.now(), D: v.D, e: v.e, ly: `Máy đã gắn tag Bảo lưu (${v.ly})` };
          o.ls.push({ luc: Date.now(), ma: v.ma, k: "gan@" + v.D, viec: `Máy gắn tag Bảo lưu: ${v.ly}` });
        } catch (e) {
          loi++; const lan = (o.ds[v.id]?.lan || 0) + 1;
          o.ds[v.id] = { kq: "loi", luc: Date.now(), D: v.D, e: v.e, lan, ly: lan >= THU_LAI ? "Máy chưa gắn được tag, cần gắn tay trên Pancake" : "Máy chưa gắn được tag, sẽ thử lại" };
        }
      }
    }
    ghi(o, mang.size);
    if (thao || gan || loi) log(`tag bảo lưu: máy tháo ${thao} tag, gắn ${gan} tag${loi ? `, lỗi ${loi}` : ""}`);
    else if (dinh || dinhGan || tayMoi) log(`tag bảo lưu (chỉ báo, không đổi tag): máy định tháo ${dinh}, định gắn ${dinhGan}${tayMoi ? `, người vừa tháo tay khi còn đang bảo lưu ${tayMoi}` : ""}`);
    return { thao, gan, loi, dinh, dinhGan, choHS, tayMoi };
  } finally { dangChay = false; }
}
function ghi(o, soMang) {
  const T = ngayVN(Date.now());
  for (const [id, x] of Object.entries(o.ds)) if (ngayVN(x.luc) < T - 60) delete o.ds[id]; // giữ 60 ngày
  o.tay = (o.tay || []).filter((t) => ngayVN(t.luc) >= T - 30); o.ganTay = (o.ganTay || []).filter((t) => ngayVN(t.luc) >= T - 30); o.ls = (o.ls || []).slice(-2000);
  o.luc = Date.now(); o.bat = BAT_TU; o.cheDo = cheDo; if (soMang != null) o.mang = soMang;
  fs.writeFileSync(P + ".tam", JSON.stringify(o)); fs.renameSync(P + ".tam", P);
}

// 07:00–22:30. Chỉ báo: 10 phút một lần (mỗi lần vài lượt đọc danh sách tag). Thật: 5 phút một lần.
export function batTagBaoLuu(log = () => {}) {
  if (CHE_DO === "tat") return;
  const lan = async () => { const g = new Date(Date.now() + 7 * 3600e3), h = g.getUTCHours() + g.getUTCMinutes() / 60; if (h < 7 || h > 22.5) return; try { await xetTag(log); } catch (e) { log("tag bảo lưu: lỗi " + String(e.message || e).slice(0, 80)); } };
  setTimeout(lan, 150e3).unref?.(); setInterval(lan, (CHE_DO === "that" ? 5 : 10) * 60e3).unref?.();
  log(CHE_DO === "bao" ? "tag bảo lưu: chế độ CHỈ BÁO (chỉ đọc Pancake, không đổi tag)" : "tag bảo lưu: chế độ tháo thật");
}
