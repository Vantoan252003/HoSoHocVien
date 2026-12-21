// TAG BẢO LƯU trên Pancake page lớn: máy tự GẮN khi đợt bảo lưu đang chạy, tự GỠ khi đợt đã hết. Hai công tắc riêng, xem GAN_THAT và GO_THAT.
// Diễn biến: 02/12 thầy cho chạy "chỉ báo" để so · 12/12 thầy chốt luật (có đợt ĐANG chạy ⇔ có tag) · 14/12 thầy cho bật thật cả gắn lẫn gỡ (BÍ THƯ chuyển lời,
// "tới ngày hết bảo lưu là tag tự bị gỡ"). Chat CSKH nộp mã ở TẮT; BÍ THƯ bật 22:13, tắt lại 22:30 cùng tối: thầy "giai đoạn này máy ko nên đụng vô sửa, vì chưa thay đổi hệ thống vận hành bằng máy".
//
// Công tắc TẮT = chỉ báo: máy ghi việc nó ĐỊNH làm, không gọi lệnh đổi tag; doiTagThat() tự từ chối.
// Máy KHÔNG đụng:
//   - tag khác, page nhỏ, hội thoại chưa nối hồ sơ;
//   - ca lệch có từ trước lúc bật (ton.json, ghi ở lượt chạy thật đầu tiên), tới khi người duyệt từng ca (duyet.json) hoặc hồ sơ của người đó đổi;
//   - hội thoại mang tag mà hồ sơ không có đợt nào, hoặc người gắn lại tag sau khi đợt cũ đã hết: có thể quên nhập bảo lưu ⇒ đưa vào o.xem cho người xem;
//   - ai cũng không, khi: web Hồ sơ không trả lời · Pancake trả danh sách tag thiếu · một lượt quá TOI_DA người. Riêng GỠ: hồ sơ từ sheet cũ quá 1 ngày.
// Việc nhắc "Hết bảo lưu" tính từ hồ sơ, không dựa vào tag, nên gỡ tag không làm mất việc nhắc.
// Đợt bảo lưu lấy từ CẢ sheet LẪN web (bao-luu-web.mjs). Web lưu xong thì gọi baoLuuDoi ⇒ xét ngay đúng hội thoại đó; lượt quét 5 phút lo ngày bắt đầu, ngày hết.
// Ghi data-private/ho-so-hoc-vien/tag-bao-luu.json (web Hồ sơ đọc): chỉ mã khoá, lúc, lý do. Không tên, không chữ tin.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";
import { docWeb, ghiWeb } from "../lib/bao-luu-the.mjs";
import { danhDauDoi, donDoi, ghepDot, kiemDoi, layTuWeb } from "./bao-luu-web.mjs";

export const GAN_THAT = false; // 14/12 22:30 thầy: "giai đoạn này máy ko nên đụng vô sửa" ⇒ tắt, chờ thầy cho bật lại
export const GO_THAT = false; //  như trên
const D_HS = new URL("../data-private/ho-so-hoc-vien/", import.meta.url);
const P = fileURLToPath(new URL("tag-bao-luu.json", D_HS));
const P_MANG = fileURLToPath(new URL("../data-private/tag-bao-luu/mang.json", import.meta.url)); // ảnh chụp các hội thoại đang mang tag (để biết ai vừa được tháo tay)
const P_TON = fileURLToPath(new URL("../data-private/tag-bao-luu/ton.json", import.meta.url)); // các ca lệch có từ TRƯỚC lúc bật: máy không tự đụng
const P_DUYET = fileURLToPath(new URL("../data-private/tag-bao-luu/duyet.json", import.meta.url)); // {"<mã>": "gan" | "go"}: ca tồn đã được người duyệt
export const TAG_BL = 136; // tag BẢO LƯU của page lớn
export const BAT_TU = Math.round(Date.UTC(2026, 11, 2) / 864e5); // 02/12/2026
const TOI_DA = 15, THU_LAI = 5, THEO_DOI = 14, CU_TOI_DA = 1; // theo dõi "tag còn hay đã tháo" trong 14 ngày
const ngayVN = (ms) => Math.floor((ms + 7 * 3600e3) / 864e5);
const d2 = (n) => String(n).padStart(2, "0");
const fNg = (n) => { const d = new Date(n * 864e5); return `${d2(d.getUTCDate())}/${d2(d.getUTCMonth() + 1)}`; };
const docJ = (u, mac) => { try { return JSON.parse(fs.readFileSync(u)); } catch { return mac; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = () => env.PANCAKE_PAGE_LON_ID, tk = () => encodeURIComponent(env.PANCAKE_PAGE_LON_TOKEN);

// cho phép thay đường gọi Pancake khi chạy thử (tests)
const GOC = () => ({ ds: dsMangTagThat, thao: (c) => doiTagThat(c, "remove"), gan: (c) => doiTagThat(c, "add") });
let goi = GOC(), bat = { gan: GAN_THAT, go: GO_THAT };
export const _datGoi = (g, che) => { goi = g ? { ...GOC(), ...g } : GOC(); bat = che === "that" ? { gan: true, go: true } : che === "gan" ? { gan: true, go: false } : che === "go" ? { gan: false, go: true } : che === "tat" ? { gan: false, go: false } : { gan: GAN_THAT, go: GO_THAT }; };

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
// Lệnh DUY NHẤT ghi lên Pancake trong file này (gắn = "add", gỡ = "remove"), chỉ với tag BẢO LƯU của page lớn. Mỗi chiều tự từ chối khi công tắc của nó chưa bật.
async function doiTagThat(conv, action) {
  if (action !== "add" && action !== "remove") throw new Error("lệnh tag lạ");
  if (!(action === "add" ? GAN_THAT : GO_THAT)) throw new Error(`công tắc ${action === "add" ? "gắn" : "gỡ"} tag đang tắt`);
  const b = await lay(`https://pages.fm/api/public_api/v1/pages/${page()}/conversations/${encodeURIComponent(conv)}/tags?page_access_token=${tk()}`,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, tag_id: TAG_BL }) });
  const sau = (b?.data ?? b?.tags ?? []).map((t) => +(t?.id ?? t)).filter((x) => !isNaN(x));
  if (action === "remove" && sau.includes(TAG_BL)) throw new Error("tag vẫn còn sau khi tháo");
  if (action === "add" && sau.length && !sau.includes(TAG_BL)) throw new Error("chưa thấy tag sau khi gắn");
  return sau;
}

// LUẬT 12/12 (thầy chốt): "Tag TỰ ĐỘNG được gắn khi hồ sơ bảo lưu xuất hiện trong hồ sơ học (và đang diễn ra); ngược lại, tự động gỡ khi hồ sơ bảo lưu đã hết hạn."
//   ⇒ ĐANG DIỄN RA = ngày nghỉ ≤ hôm nay < ngày học lại. Đợt chưa tới ngày nghỉ chưa tính.
const CHO_HS = 30 * 3600e3; // người vừa gắn tag tay: chờ hồ sơ ghi kịp
const dangChayDot = (ds, T) => ds.filter((b) => b.s <= T && T < b.e).sort((a, b) => b.e - a.e)[0];
const doiCuoi = (hs, conv) => Math.max(0, ...(hs.cacMa.get(conv) || []).map((m) => hs.web.doi[m]?.luc || 0));

/** Đọc hồ sơ: đợt bảo lưu theo hội thoại page lớn (một người có thể có nhiều mã khoá); k = số đợt theo thứ tự sheet, như việc Hết bảo lưu. */
function docHS(T) {
  const tep = docJ(new URL("the-hoc-vien.json", D_HS), {}), the = tep.the || {}, noi = docJ(new URL("noi-pancake.json", D_HS), {}), web = docWeb();
  const sheetCua = (ma) => the[ma]?.blg || the[ma]?.bl || [];
  if (donDoi(web, sheetCua)) ghiWeb(web);
  const convCua = (ma) => { const n = noi[ma] || noi[ma.split(" ")[0]]; return n && n.page === "LON" ? n.conv : null; };
  const theoConv = new Map(), maCua = new Map(), cacMa = new Map();
  for (const ma of new Set([...Object.keys(the), ...Object.keys(web.ds || {}), ...Object.keys(web.doi)])) {
    const c = convCua(ma); if (!c) continue;
    const dot = ghepDot(ma, sheetCua(ma), web);
    if (!cacMa.has(c)) cacMa.set(c, []); cacMa.get(c).push(ma);
    if (!maCua.has(c) || dot.length) maCua.set(c, ma);
    if (dot.length) { if (!theoConv.has(c)) theoConv.set(c, []); for (const { k, s, e } of dot) theoConv.get(c).push({ ma, k, s, e }); }
  }
  const dong = Date.parse(docJ(new URL("dong-bo.json", D_HS), {}).lanCuoi || ""); // lượt tải sheet gần nhất
  const ngay = Math.min(tep.ngay ?? 0, isNaN(dong) ? Infinity : ngayVN(dong));
  return { convCua, sheetCua, theoConv, maCua, cacMa, web, ngay, cu: T - ngay > CU_TOI_DA };
}

/**
 * Luật cho MỘT hội thoại. Trả { viec: "gan" | "go", id, ton, ma, D, e, ly } · { xem: ly, tay, e } · { cho: 1 } · { dung: 1 } · {}.
 * ep = web vừa báo sửa / xoá đúng người này: khỏi xét dấu "người gắn tay".
 */
function yKien(conv, co, { T, luc, hs, o, ep }) {
  const ma = hs.maCua.get(conv), ds = hs.theoConv.get(conv) || [], dot = dangChayDot(ds, T); if (!ma) return {};
  if (dot) return co ? { dung: 1 } : { viec: "gan", id: `${dot.ma}|gan@${dot.s}`, ton: `gan|${dot.ma}|${dot.s}`, ma: dot.ma, D: dot.s, e: dot.e, ly: `hồ sơ có đợt bảo lưu đang chạy ${fNg(dot.s)}–${fNg(dot.e)}` };
  if (!co) return {};
  const cac = hs.cacMa.get(conv), het = ds.filter((b) => b.e <= T).sort((a, b) => b.e - a.e)[0], toi = ds.filter((b) => b.s > T).sort((a, b) => a.s - b.s)[0];
  const huy = Math.max(0, ...cac.map((m) => hs.web.doi[m]?.huy || 0).filter((h) => luc - h < 14 * 864e5)), x = o.xem[conv];
  const tay = ep ? 0 : Math.max(0, ...o.ganTay.filter((t) => !t.khop && cac.includes(t.ma)).map((t) => t.luc));
  if (tay && luc - tay < CHO_HS) return { cho: 1 };
  const sauDo = toi ? `; đợt sau bắt đầu ${fNg(toi.s)}, máy gắn lại hôm đó` : "";
  if (het && !ep && !(huy > tay) && ((tay && ngayVN(tay) >= het.e) || (x?.tay && x.e === het.e)))
    return { xem: `đợt cũ đã hết ${fNg(het.e)}, sau đó có người gắn lại tag mà hồ sơ chưa có đợt mới`, tay: 1, e: het.e, ma: het.ma };
  if (huy && huy > tay && !toi && (!het || ngayVN(huy) >= het.e)) return { viec: "go", id: `${ma}|huy@${ngayVN(huy)}`, ton: het ? `go|${conv}|${het.e}` : null, ma, D: ngayVN(huy), ly: "đợt bảo lưu đã huỷ trong hồ sơ" };
  if (het) return { viec: "go", id: `${het.ma}|bl${het.k}`, ton: `go|${conv}|${het.e}`, ma: het.ma, D: het.e, ly: `đợt bảo lưu đã hết, học lại từ ${fNg(het.e)}${sauDo}` };
  if (toi) return {}; // gắn sớm, vài ngày nữa là đúng ⇒ để yên
  if (!o.thay[conv]) o.thay[conv] = luc;
  return luc - o.thay[conv] < CHO_HS ? { cho: 1 } : { xem: `hội thoại mang tag mà hồ sơ không có đợt bảo lưu nào (thấy từ ${fNg(ngayVN(o.thay[conv]))})`, ma };
}

const docO = () => { const o = docJ(P, {}); o.ds ||= {}; o.ls ||= []; o.tay ||= []; o.ganTay ||= []; o.thay ||= {}; o.xem ||= {}; o.cho ||= {}; return o; };
const TEN = { gan: { lam: "gắn", kq: "gan", dinh: "dinhgan" }, go: { lam: "gỡ", kq: "thao", dinh: "dinh" } };

/** Pancake trả danh sách tag có vẻ thiếu (ít hơn 80% lần trước, chưa lặp lại) ⇒ không quyết gì theo nó. */
function thieuTag(mang, anhCu, o) {
  const n = anhCu?.ds?.length || 0, thieu = n >= 20 && mang.size < n * 0.8 && !(o.nghi && Math.abs(o.nghi - mang.size) <= 3);
  if (thieu) o.nghi = mang.size; else delete o.nghi;
  return thieu;
}

/** Làm MỘT việc thật. Đọc lại hồ sơ ngay trước khi gọi lệnh; hồ sơ vừa đổi thì thôi. Trả "xong" | "doi" | "loi". */
async function lamMot(conv, v, o, { T, ep, ngay }) {
  const r = await layTuWeb(), hs = docHS(T);
  const lai = r.loi || (v.viec === "go" && hs.cu) ? {} : yKien(conv, v.viec === "go", { T, luc: Date.now(), hs, o, ep });
  if (lai.viec !== v.viec || lai.id !== v.id || lai.D !== v.D) return "doi";
  const t = TEN[v.viec];
  try {
    await (v.viec === "gan" ? goi.gan(conv) : goi.thao(conv));
    o.ds[v.id] = { kq: t.kq, luc: Date.now(), D: v.D, ...(v.e ? { e: v.e } : {}), ly: `Máy đã ${t.lam} tag Bảo lưu (${v.ly})` };
    o.ls.push({ luc: Date.now(), ma: v.ma, k: v.id.split("|")[1], viec: `Máy ${t.lam} tag Bảo lưu: ${v.ly}`, ...(ngay ? { ngay: 1 } : {}) });
    delete o.cho[conv]; delete o.xem[conv]; delete o.thay[conv];
    if (v.viec === "go") for (const m of hs.cacMa.get(conv)) for (const id of Object.keys(o.ds)) if (id.startsWith(m + "|gan@")) delete o.ds[id]; // chốt lại đợt cũ thì gắn lại được
    return "xong";
  } catch {
    const lan = (o.ds[v.id]?.kq === "loi" ? o.ds[v.id].lan || 0 : 0) + 1;
    o.ds[v.id] = { kq: "loi", luc: Date.now(), D: v.D, viec: v.viec, lan, ly: lan >= THU_LAI ? `Máy chưa ${t.lam} được tag, cần ${t.lam} tay trên Pancake` : `Máy chưa ${t.lam} được tag, sẽ thử lại` };
    return "loi";
  }
}

// 14/12 thầy: hồ sơ đổi thì xét NGAY đúng hội thoại của mã đó (web báo sau khi lưu; Trợ lý cũng gọi thẳng hàm này).
//   them / duyet ⇒ chỉ gắn. sua / xoa ⇒ gắn hoặc gỡ. Đợt tương lai ⇒ lượt quét gắn đúng ngày bắt đầu.
//   Trả: gan | go (đã làm) · dinhGan | dinhGo (công tắc tắt, chỉ ghi ý định) · san (đã đúng) · hen (ngày sẽ gắn) · khong · bo · qua · cho · loi.
export async function baoLuuDoi(b, log = () => {}) {
  const d = kiemDoi(b); if (d.loi) return d;
  for (let i = 0; dangChay && i < 600; i++) await sleep(300);
  if (dangChay) return { cho: "lượt quét đang chạy" };
  dangChay = true;
  try {
    const luc = Date.now(), T = ngayVN(luc), ep = d.viec === "sua" || d.viec === "xoa", r = await layTuWeb();
    if (ep && !r.loi) danhDauDoi(d.ma, docHS(T).sheetCua(d.ma));
    const hs = docHS(T), conv = hs.convCua(d.ma); if (!conv) return { bo: "chưa nối hội thoại page lớn" };
    const o = docO(), de = (ly, tra) => { o.cho[conv] = { luc, ep: ep ? 1 : 0 }; ghi(o); log(`tag bảo lưu: hồ sơ vừa đổi nhưng ${ly}, để lượt quét kế`); return tra; };
    if (r.loi) return de(`chưa đọc được web (${r.loi})`, { cho: r.loi });
    const ds = hs.theoConv.get(conv) || [], toi = ds.filter((x) => x.s > T).sort((x, y) => x.s - y.s)[0], khac = toi ? { hen: toi.s } : { khong: "không có đợt đang chạy" };
    if (!dangChayDot(ds, T) && !ep) return khac;
    let mang; try { mang = await goi.ds(); } catch { return de("Pancake chưa trả lời", { cho: "Pancake chưa trả lời" }); }
    if (thieuTag(mang, docJ(P_MANG, null), o)) return de("Pancake trả danh sách tag thiếu", { cho: "Pancake trả danh sách tag thiếu" });
    const v = yKien(conv, mang.has(conv), { T, luc, hs, o, ep });
    if (v.dung) return { san: true };
    if (!v.viec) return khac;
    if (v.viec === "go" && hs.cu) return de("hồ sơ từ sheet đã cũ quá 1 ngày", { cho: "hồ sơ từ sheet đã cũ" });
    const t = TEN[v.viec];
    if (!bat[v.viec]) {
      if (o.ds[v.id]?.kq !== t.dinh) { o.ds[v.id] = { kq: t.dinh, luc, D: v.D, ...(v.e ? { e: v.e } : {}), ly: `Máy định ${t.lam} tag Bảo lưu (${v.ly})`, con: v.viec === "go" }; ghi(o); log(`tag bảo lưu (chỉ báo, không đổi tag): hồ sơ vừa đổi, máy định ${t.lam} 1`); }
      return v.viec === "gan" ? { dinhGan: 1 } : { dinhGo: 1 };
    }
    if (o.ls.filter((x) => x.ngay && luc - x.luc < 3600e3).length >= TOI_DA) return de(`đã đổi tag ngay ${TOI_DA} người trong 60 phút`, { qua: TOI_DA });
    const kq = await lamMot(conv, v, o, { T, ep, ngay: 1 });
    if (kq === "doi") return de("hồ sơ lại vừa đổi", { cho: "hồ sơ vừa đổi" });
    if (kq === "loi") return de(`chưa ${t.lam} được tag`, { loi: 1 });
    ghi(o); log(`tag bảo lưu: hồ sơ vừa đổi, máy ${t.lam} 1 tag`);
    return v.viec === "gan" ? { gan: 1 } : { go: 1 };
  } finally { dangChay = false; }
}

let dangChay = false;
/** Lượt quét. thu = chạy thử chỉ đọc: trả các mã sẽ gắn / gỡ, không gọi lệnh, không ghi file tag-bao-luu.json. */
export async function xetTag(log = () => {}, { thu = false } = {}) {
  if (dangChay) return null; dangChay = true;
  try {
    const that = bat.gan || bat.go, luc = Date.now(), T = ngayVN(luc), web = await layTuWeb(), hs = docHS(T), o = docO(), canh = [];
    const anhCu = docJ(P_MANG, null), mang = await goi.ds(); // CHỈ ĐỌC
    if (thieuTag(mang, anhCu, o)) { // thấy ít hẳn đi ⇒ chờ lượt sau xác nhận, không quyết gì
      if (thu) return { thieu: mang.size };
      if (that) o.canh = [{ txt: "Pancake vừa trả danh sách tag Bảo lưu thiếu. Máy chưa gắn hay gỡ của ai, sẽ đọc lại." }];
      ghi(o); log(`tag bảo lưu: Pancake trả thiếu (${mang.size}/${anhCu.ds.length} hội thoại), để lượt sau`); return { thieu: mang.size, thao: 0, gan: 0 };
    }
    const dangChayMa = (c) => dangChayDot(hs.theoConv.get(c) || [], T);
    // so ảnh chụp lần trước với lần này TRƯỚC khi quyết định: người tháo / gắn tay có khớp luật không
    let tayMoi = 0;
    if (Array.isArray(anhCu?.ds)) {
      const cu = new Set(anhCu.ds), mayLam = (ma) => o.ls.some((x) => x.ma === ma && x.luc >= anhCu.luc - 60e3);
      for (const c of anhCu.ds) if (!mang.has(c)) {
        const ma = hs.maCua.get(c); if (!ma || mayLam(ma) || o.tay.some((t) => t.ma === ma && luc - t.luc < 864e5)) continue;
        const khop = !dangChayMa(c); o.tay.push({ luc, ma, ...(khop ? { khop: 1 } : {}) }); if (!khop) tayMoi++;
      }
      for (const c of mang) if (!cu.has(c)) {
        const ma = hs.maCua.get(c); if (!ma || mayLam(ma) || o.ganTay.some((t) => t.ma === ma && luc - t.luc < 864e5)) continue;
        o.ganTay.push({ luc, ma, ...(dangChayMa(c) ? { khop: 1 } : {}) });
      }
    }
    // người gắn trước, hồ sơ có đợt đang chạy sau ⇒ khớp; người tháo khi đợt đã hết (ngày học lại tới sau) ⇒ khớp
    for (const t of o.ganTay) if (!t.khop) { const c = hs.convCua(t.ma); if (c && dangChayMa(c)) t.khop = 1; }
    for (const t of o.tay) if (!t.khop) { const c = hs.convCua(t.ma); if (c && !dangChayMa(c) && !mang.has(c)) t.khop = 1; }

    // ý kiến cho từng hội thoại có đợt bảo lưu hoặc đang mang tag
    const viec = [], xemCu = o.xem; let choHS = 0;
    const yk = new Map(); for (const conv of new Set([...hs.theoConv.keys(), ...mang])) yk.set(conv, yKien(conv, mang.has(conv), { T, luc, hs, o, ep: !!o.cho[conv]?.ep }));
    o.xem = {};
    for (const [conv, v] of yk) {
      if (v.cho) choHS++;
      if (v.xem) o.xem[conv] = { ma: v.ma, luc: xemCu[conv]?.luc || luc, ly: v.xem, ...(v.tay ? { tay: 1, e: v.e } : {}) };
      if (v.viec) viec.push({ conv, ...v }); else delete o.cho[conv];
    }
    for (const c of Object.keys(o.thay)) if (!mang.has(c) || hs.theoConv.has(c)) delete o.thay[c];

    // lượt chạy thật ĐẦU TIÊN của mỗi chiều: mọi ca lệch đang có là "cũ", chỉ ghi lại, không đụng
    const vuaDoi = (v) => !!o.cho[v.conv] && (v.viec === "gan" || !!o.cho[v.conv].ep); // web vừa báo đổi mà lúc đó chưa làm được
    const ton = docJ(P_TON, { da: {}, ds: {} }), duyet = docJ(P_DUYET, {}); let tonMoi = 0;
    for (const ch of ["gan", "go"]) if ((bat[ch] || thu) && !ton.da[ch]) {
      ton.da[ch] = luc; for (const v of viec) if (v.viec === ch && v.ton && !vuaDoi(v)) { ton.ds[v.ton] = { ma: v.ma, luc }; tonMoi++; }
    }
    if (tonMoi && !thu) log(`tag bảo lưu: ${tonMoi} ca lệch có từ trước lúc bật, máy không tự đụng`);
    if (that && !thu) { fs.mkdirSync(fileURLToPath(new URL("../data-private/tag-bao-luu/", import.meta.url)), { recursive: true }); fs.writeFileSync(P_TON + ".tam", JSON.stringify(ton)); fs.renameSync(P_TON + ".tam", P_TON); }
    const laTon = (v) => { const t = ton.ds[v.ton]; return !!t && !vuaDoi(v) && duyet[v.ma] !== v.viec && doiCuoi(hs, v.conv) <= t.luc; };

    let dinh = 0, dinhGan = 0, soTon = 0; const lam = [];
    for (const v of viec) {
      const c = o.ds[v.id], t = TEN[v.viec];
      if (!bat[v.viec] && !thu) {
        if (c?.kq !== t.dinh) { v.viec === "go" ? dinh++ : dinhGan++; o.ds[v.id] = { kq: t.dinh, luc, D: v.D, ...(v.e ? { e: v.e } : {}), ly: `Máy định ${t.lam} tag Bảo lưu (${v.ly})`, con: v.viec === "go" }; }
        continue;
      }
      if (laTon(v)) { soTon++; continue; }
      if (c?.kq === "loi" && c.D === v.D && c.lan >= THU_LAI) continue; // đã báo người làm tay
      if (v.viec === "gan" && c?.kq === "gan" && !o.cho[v.conv]) continue; // máy gắn rồi mà người tháo ⇒ theo người
      if (v.viec === "go" && c?.kq === "thao" && c.D === v.D) { o.xem[v.conv] = { ma: v.ma, luc: xemCu[v.conv]?.luc || luc, ly: `máy đã gỡ tag (đợt hết ${fNg(v.D)}) rồi có người gắn lại` }; continue; }
      lam.push(v);
    }
    const chayDuoc = (v) => !web.loi && !(v.viec === "go" && hs.cu);
    if (thu) return { gan: lam.filter((v) => v.viec === "gan").map((v) => v.ma), go: lam.filter((v) => v.viec === "go").map((v) => v.ma), ton: viec.filter(laTon).map((v) => ({ ma: v.ma, viec: v.viec, conv: v.conv, D: v.D, ly: v.ly })), xem: Object.entries(o.xem).map(([conv, x]) => ({ ma: x.ma, conv, ly: x.ly })), moiGan: [...yk].filter(([, v]) => v.cho).map(([conv]) => ({ ma: hs.maCua.get(conv), conv })), choHS, mang: mang.size, webLoi: web.loi || null, sheetCu: hs.cu };

    // theo dõi 14 ngày: tag của những người máy đã có ý kiến còn hay đã được tháo / gắn tay; ý định không còn đúng thì bỏ
    for (const [id, x] of Object.entries(o.ds)) {
      if (!["dinh", "giu", "dinhgan"].includes(x.kq) || x.het || ngayVN(x.luc) < T - THEO_DOI) continue;
      const c = hs.convCua(id.split("|")[0]); if (!c) continue; const con = mang.has(c), dang = dangChayMa(c);
      if (x.kq === "dinhgan") { if (!x.con && con) x.lucCo = luc; x.con = con; if (!con && !dang) x.het = 1; } // hết đợt mà chưa ai gắn ⇒ thôi theo dõi
      else if (x.kq === "giu") { x.con = con; if (!dang) x.het = 1; } // ý định cũ (luật 02/12)
      else { if (x.con && !con) x.lucHet = luc; x.con = con; if (con && yk.get(c)?.viec !== "go") x.kq = "bo"; } // tag lại đúng, hoặc chuyển sang người xem ⇒ máy bỏ ý định gỡ
    }
    fs.mkdirSync(fileURLToPath(new URL("../data-private/tag-bao-luu/", import.meta.url)), { recursive: true }); fs.writeFileSync(P_MANG, JSON.stringify({ luc, ds: [...mang] }));

    let thao = 0, gan = 0, loi = 0, qua = 0;
    if (that) {
      if (web.loi) canh.push({ txt: `Chưa đọc được bảo lưu trên web Hồ sơ (${web.loi}). Máy chưa gắn hay gỡ tag Bảo lưu của ai.` });
      if (bat.go && hs.cu) canh.push({ txt: `Hồ sơ từ sheet dừng ở ngày ${fNg(hs.ngay)}. Máy chưa gỡ tag Bảo lưu của ai.` });
      let tu = lam.filter((v) => chayDuoc(v) && duyet[v.ma] !== v.viec); const da = lam.filter((v) => chayDuoc(v) && duyet[v.ma] === v.viec);
      if (tu.length > TOI_DA) { qua = tu.length; tu = []; canh.push({ txt: `Có ${qua} người cần gắn hoặc gỡ tag Bảo lưu trong một lượt, quá ${TOI_DA}. Máy chưa làm cho ai, cần người kiểm.` }); log(`tag bảo lưu: ${qua} người cần gắn / gỡ trong một lượt, quá ${TOI_DA} ⇒ máy KHÔNG đổi tag của ai, chờ kiểm lại`); }
      for (const v of [...tu, ...da].slice(0, TOI_DA)) {
        const kq = await lamMot(v.conv, v, o, { T, ep: !!o.cho[v.conv]?.ep });
        if (kq === "xong") v.viec === "gan" ? gan++ : thao++; else if (kq === "loi") loi++;
      }
      const hong = Object.entries(o.ds).filter(([, x]) => x.kq === "loi" && x.lan >= THU_LAI && ngayVN(x.luc) >= T - 3);
      for (const ch of ["gan", "go"]) { const m = hong.filter(([id, x]) => x.viec === ch && viec.some((v) => v.id === id)).map(([id]) => id.split("|")[0]); if (m.length) canh.push({ txt: `Máy chưa ${TEN[ch].lam} được tag Bảo lưu, cần làm tay: ${m.join(", ")}.` }); }
    }
    o.canh = canh; o.ton = soTon;
    ghi(o, mang.size);
    if (thao || gan || loi) log(`tag bảo lưu: máy gỡ ${thao} tag, gắn ${gan} tag${loi ? `, lỗi ${loi}` : ""}`);
    if (dinh || dinhGan || tayMoi) log(`tag bảo lưu (chỉ báo): máy định gỡ ${dinh}, định gắn ${dinhGan}${tayMoi ? `, người vừa tháo tay khi còn đang bảo lưu ${tayMoi}` : ""}`);
    return { thao, gan, loi, dinh, dinhGan, choHS, tayMoi, ton: soTon, xem: Object.keys(o.xem).length, ...(qua ? { qua } : {}) };
  } finally { dangChay = false; }
}
/** Dòng đỏ cho quản lý (khung Trợ lý, cùng chỗ với cảnh báo đồng bộ sheet). */
export const canhTag = () => docJ(P, {}).canh || [];
function ghi(o, soMang) {
  const T = ngayVN(Date.now());
  for (const [id, x] of Object.entries(o.ds)) if (ngayVN(x.luc) < T - 60) delete o.ds[id]; // giữ 60 ngày
  for (const [c, l] of Object.entries(o.cho || {})) if (ngayVN(l?.luc || 0) < T - 14) delete o.cho[c];
  o.tay = (o.tay || []).filter((t) => ngayVN(t.luc) >= T - 30); o.ganTay = (o.ganTay || []).filter((t) => ngayVN(t.luc) >= T - 30); o.ls = (o.ls || []).slice(-2000);
  o.luc = Date.now(); o.bat = BAT_TU; o.cheDo = bat.gan || bat.go ? "that" : "bao"; o.congTac = { ...bat }; if (soMang != null) o.mang = soMang;
  fs.writeFileSync(P + ".tam", JSON.stringify(o)); fs.renameSync(P + ".tam", P);
}

// 07:00–22:30. Chỉ báo: 10 phút một lần (mỗi lần vài lượt đọc danh sách tag). Thật: 5 phút một lần.
export function batTagBaoLuu(log = () => {}) {
  const lan = async () => { const g = new Date(Date.now() + 7 * 3600e3), h = g.getUTCHours() + g.getUTCMinutes() / 60; if (h < 7 || h > 22.5) return; try { await xetTag(log); } catch (e) { log("tag bảo lưu: lỗi " + String(e.message || e).slice(0, 80)); } };
  setTimeout(lan, 150e3).unref?.(); setInterval(lan, (GAN_THAT || GO_THAT ? 5 : 10) * 60e3).unref?.();
  log(`tag bảo lưu: gắn ${GAN_THAT ? "THẬT" : "chỉ báo"}, gỡ ${GO_THAT ? "THẬT" : "chỉ báo"}`);
}
