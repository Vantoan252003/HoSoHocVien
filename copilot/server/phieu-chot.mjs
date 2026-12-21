// 13/12/2026 thầy duyệt ("sales bấm chốt mới thành phiếu, làm đi"): PHIẾU CHỐT ở Page nhỏ và Zalo, để bỏ bước chép tay sang sheet Sales.
//  - Ở Page nhỏ / Zalo: máy SOẠN phiếu đề xuất từ dữ liệu Pancake đã ghi nhận (SĐT, Gmail) + chép NGUYÊN tin khách gửi địa chỉ.
//    Sales xem lại, sửa nếu cần, bấm "Chốt" ⇒ thành phiếu tạm. Không bấm thì không có phiếu.
//  - Ở Page lớn: nút Tạo hồ sơ tự tìm phiếu: (1) trùng mã người dùng Facebook chung (global_id: cùng một người thì giống nhau ở 2 page),
//    (2) trùng Gmail, (3) trùng SĐT; không khớp thì đưa danh sách phiếu đang chờ (tên trùng lên đầu) cho Sales chọn.
// Chỉ ĐỌC Pancake: không gửi tin, không ghi chú, không đổi tag. Không tạo hồ sơ, không gửi tài liệu ở Page nhỏ / Zalo.
// Phiếu: data-private/tao-ho-so/phieu-chot.jsonl (mỗi lần chốt 1 dòng, dòng mới nhất của một hội thoại là bản hiện hành). Không log token.
import fs from "node:fs";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";
import { danhMuc, GOI_BAN } from "./tao-ho-so.mjs";
import { motGoi } from "./doan-goi.mjs";
import { doanXungHo } from "./ho-so-tu-pancake.mjs";
import { laDan, chuanGhiChu, ghiChuChuoi } from "./ghi-chu-don.mjs";
export { loaiGhiChu, chuanGhiChu, LOAI_GHI_CHU } from "./ghi-chu-don.mjs";

const D = new URL("../data-private/tao-ho-so/", import.meta.url);
const P = fileURLToPath(new URL("phieu-chot.jsonl", D));
const HAN_CHO = 30 * 864e5; // phiếu chờ quá 30 ngày thì thôi không đưa ra nữa
// 15/12 thầy chốt cách viết tiền cho cả hệ thống: 1.700.000đ.
const tienVN = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "đ";
const bo = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ").trim();
const bo2 = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d"); // như bo() nhưng giữ xuống dòng
const chu = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
const so9 = (s) => String(s ?? "").replace(/\D/g, "").slice(-9);
const GM = /[\w.+-]+@[\w-]+\.[\w.]*\w/g;

function docDong() { try { return fs.readFileSync(P, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } }
function them(o) { fs.mkdirSync(fileURLToPath(D), { recursive: true }); fs.appendFileSync(P, JSON.stringify(o) + "\n"); }
/** Bản hiện hành của từng phiếu (theo hội thoại nguồn) + dấu đã nối với hồ sơ nào. Phiếu đã huỷ không còn (dòng cũ vẫn giữ trong sổ). */
function hienHanh() {
  const m = new Map(), noi = new Map();
  for (const x of docDong()) {
    if (x.noi) noi.set(x.id, x);
    else if (x.huy) { for (const [c, p] of m) if (p.id === x.id) m.delete(c); }
    else if (x.id && x.conv) m.set(x.conv, x);
  }
  return [...m.values()].map((p) => ({ ...p, daNoi: noi.get(p.id) || null }));
}

/** Dòng huỷ mới nhất của phiếu (null = chưa huỷ). */
const dongHuy = (id, conv) => docDong().filter((x) => x.huy && x.id === id && x.conv === conv).pop() || null;
/** "19/12 11:40", giờ Việt Nam (cùng cách khung ghi giờ). */
const gioVN = (iso) => { const d = new Date(iso); if (Number.isNaN(+d)) return "";
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month} ${p.hour}:${p.minute}`; };

/** Hội thoại thuộc trang nào: LON / NHO / ZALO (Zalo cá nhân pzl_u_…; nhóm Zalo pzl_g_… không tính). */
export function trangCua(conv) {
  const c = String(conv || "");
  if (env.PANCAKE_PAGE_LON_ID && c.startsWith(env.PANCAKE_PAGE_LON_ID + "_")) return "LON";
  if (env.PANCAKE_PAGE_NHO_ID && c.startsWith(env.PANCAKE_PAGE_NHO_ID + "_")) return "NHO";
  if (/^pzl_u_\d+_\d+$/.test(c) && env.PANCAKE_PAGE_ZALO_ID) return "ZALO";
  return null;
}
const TEN_TRANG = { LON: "Page lớn", NHO: "Page nhỏ", ZALO: "Zalo" };
export const maTrang = () => ({ lon: env.PANCAKE_PAGE_LON_ID || "", nho: env.PANCAKE_PAGE_NHO_ID || "" });

async function docPancake(trang, conv, soTrang = 3) {
  const id = env[`PANCAKE_PAGE_${trang}_ID`], tk = env[`PANCAKE_PAGE_${trang}_TOKEN`];
  if (!id || !tk) throw new Error(`Máy chủ chưa có khoá ${TEN_TRANG[trang]}`);
  const f = globalThis.__PANCAKE_FETCH || fetch;
  let dau = null; const tin = new Map();
  for (let i = 0, count = 0; i < soTrang; i++) {
    const r = await f(`https://pages.fm/api/public_api/v1/pages/${encodeURIComponent(id)}/conversations/${encodeURIComponent(conv)}/messages?page_access_token=${encodeURIComponent(tk)}` + (count ? `&current_count=${count}` : ""),
      { headers: { accept: "application/json" }, signal: AbortSignal.timeout(25e3) }).catch(() => ({ ok: false, status: 0, json: async () => null }));
    const b = await r.json().catch(() => null);
    if (!r.ok || !b || b.success === false) { if (dau) break; throw new Error(r.status ? `Pancake báo lỗi (${r.status})` : "Không gọi được Pancake"); }
    dau ??= b;
    const arr = (Array.isArray(b.messages) ? b.messages : []).filter((m) => m?.id && !m.is_removed);
    const truoc = tin.size; for (const m of arr) tin.set(String(m.id), m);
    if (arr.length < 30 || tin.size === truoc) break;
    count += arr.length;
  }
  const ds = [...tin.values()].sort((a, b) => String(a.inserted_at).localeCompare(String(b.inserted_at))).map((m) => {
    const fr = m.from ?? {};
    return { id: String(m.id), at: String(m.inserted_at ?? ""), page: !!fr.uid || String(fr.id) === String(id), text: chu(m.original_message ?? m.message), diaChi: (m.attachments || []).some((a) => a?.type === "address") };
  });
  return { b: dau, tin: ds };
}

// ----- đọc từ dữ liệu Pancake đã ghi nhận -----
const dsSdt = (b) => { const cu = (b.customers || [])[0] || {};
  return [...new Set([...(b.conv_recent_phone_numbers || []), ...(b.recent_phone_numbers || []), ...(b.conv_phone_numbers || []), ...(cu.recent_phone_numbers || [])]
    .map((x) => String(typeof x === "string" ? x : x?.phone_number || x?.captured || "").replace(/[^\d+]/g, "")).filter((x) => x.length >= 9))]; };
const dsGmail = (b) => { const cu = (b.customers || [])[0] || {};
  return [...new Set([...(b.recent_emails || []), ...(cu.emails || [])].map((x) => String(typeof x === "string" ? x : x?.email || "").toLowerCase().trim()).filter((x) => x.includes("@")))]; };
const maFb = (b) => String(b.global_id || (b.customers || [])[0]?.global_id || "") || null;
const tenKhach = (b) => String((b.customers || [])[0]?.name || b.conv_from?.name || "").trim();

// ----- khu vực từ tên tỉnh thành trong địa chỉ (lấy tên xuất hiện SAU CÙNG, vì tỉnh thường đứng cuối) -----
const MIEN = {
  "Miền Bắc": "ha noi|hai phong|quang ninh|bac ninh|bac giang|hai duong|hung yen|thai binh|nam dinh|ha nam|ninh binh|vinh phuc|phu tho|thai nguyen|bac kan|cao bang|lang son|tuyen quang|ha giang|lao cai|yen bai|lai chau|dien bien|son la|hoa binh|cau giay|dong da|hai ba trung|hoan kiem|thanh xuan|long bien|ha dong|tay ho|tu liem|hoang mai|gia lam|dong anh|thuy nguyen",
  "Miền Trung": "thanh hoa|nghe an|ha tinh|quang binh|quang tri|thua thien|hue|da nang|quang nam|quang ngai|binh dinh|phu yen|khanh hoa|nha trang|ninh thuan|binh thuan|kon tum|gia lai|dak lak|dac lac|daklak|dak nong|dac nong|lam dong|da lat|buon ma thuot|pleiku|quy nhon|tam ky|hoi an|vinh",
  "Miền Nam": "ho chi minh|hcm|tphcm|sai gon|thu duc|binh duong|dong nai|bien hoa|ba ria|vung tau|tay ninh|binh phuoc|long an|tien giang|ben tre|tra vinh|vinh long|dong thap|an giang|kien giang|phu quoc|can tho|hau giang|soc trang|bac lieu|ca mau|quan (?:1[0-2]|[1-9])|binh thanh|go vap|tan binh|tan phu|phu nhuan|binh tan|nha be|hoc mon|cu chi|binh chanh|di an|thuan an|thu dau mot|tran bien|my tho|rach gia|long xuyen",
};
export function khuVucTu(diaChi) {
  // "Nguyễn Huệ" (tên đường) không phải "Huế": tin có dấu thì "hue" phải là "huế"
  if (coDau(diaChi)) diaChi = String(diaChi).normalize("NFC").replace(/huệ/giu, "hoe");
  const t = bo(diaChi); let tot = null;
  for (const [mien, ds] of Object.entries(MIEN)) for (const m of t.matchAll(new RegExp(`(?<![a-z])(?:${ds})(?![a-z])`, "g"))) if (!tot || m.index >= tot.i) tot = { i: m.index, mien };
  return tot ? tot.mien : "";
}
const NUOC_NGOAI = /nuoc ngoai|dinh cu|du hoc|(?:\bo|ben|tai|song o|dang o) (?:my|uc|nhat|duc|canada|sing|singapore|han|han quoc|phap|dai loan|chau au|anh|ha lan|thuy si|new zealand|malaysia|thai lan|sec|ba lan|na uy|usa|us)(?![a-z])/;
const TIN_NGAN_HANG = /(?<![a-z])(stk|so tai khoan|ngan hang|chuyen khoan|vcb|acb|tcb|vib|bidv|vietcombank|techcombank|vietinbank|agribank|sacombank|tpbank|mbbank|mb bank)(?![a-z])/; // tin khách báo tài khoản / chuyển khoản không phải địa chỉ
// Uỷ ban lượt 32: tin khách nói chuyện tiền ("em cọc 500k còn lại chuyển nốt sau") không phải địa chỉ
// "Toà 2k", "Lô 5tr", "Kiot 10k" là tên chỗ, không phải tiền (Uỷ ban lượt 32 thử lại)
const TIN_TIEN = /(?<![a-z])(coc|tra not|chuyen not|dong not|thanh toan|tra gop)(?![a-z])|(?<![\d.,])(?<!(?:lo|kiot|kios|toa|block|lau|tang|can|nha|so) )\d+ ?(k|tr|trieu)(?![a-z])/;
const KHUC_TIN = /\s*(?:[,;]|[.:](?=\s)|\s[-–](?=\s))\s*/;
/** Khúc tin còn dáng địa chỉ: có từ địa chỉ, hoặc có số mà không phải "3 tháng", "2 tuần"… */
// khúc chỉ toàn số (số tài khoản "123456789") không phải địa chỉ: số nhà luôn đi kèm tên đường
const khucDiaChi = (khuc) => { const x = bo(khuc); return TU_DIA_CHI.test(x) || (/\d/.test(x) && /[a-z]/.test(x) && !/\d+ ?(thang|tuan|ngay|buoi|lan|hom)(?![a-z])/.test(x)); };
/** Uỷ ban lượt 32: tin CHỈ nói chuyện tiền thì không phải địa chỉ. Tin có cả địa chỉ thì giữ, phần tiền tachDanGiao cắt sang ghi chú. */
// lượt 32 thử lại lần 2: chuyện ngân hàng (chuyển khoản, STK, VCB…) cũng vậy — tin chỉ có thế thì bỏ, có địa chỉ kèm thì giữ địa chỉ
const laTien = (x) => TIN_TIEN.test(x) || TIN_NGAN_HANG.test(x);
const chiNoiTien = (text) => laTien(bo(text)) && !String(text).split(KHUC_TIN).some((k) => k.trim() && !laTien(bo(k)) && khucDiaChi(k));
const TU_DIA_CHI = /(?<![a-z])(phuong|quan|huyen|tinh|tp|thanh pho|xa|duong|so nha|ap|thon|khu pho|kp|chung cu|toa|ngo|ngach|hem|to dan pho|tdp)(?![a-z])/;
// 19/12 Uỷ ban lượt 26b: bỏ dấu thì "em tính" thành "tinh" (tỉnh), "xa" (xã)… ⇒ tin gõ CÓ DẤU thì so bằng chữ có dấu.
const TU_DIA_CHI_DAU = /(?<!\p{L})(phường|quận|huyện|tỉnh|tp|thành phố|xã|đường|số nhà|ấp|thôn|khu phố|kp|chung cư|tòa|toà|ngõ|ngách|hẻm|tổ dân phố|tdp)(?!\p{L})/u;
const coDau = (s) => /[à-ỹđ]/i.test(String(s ?? "").normalize("NFC"));
const coTuDiaChi = (text) => (coDau(text) ? TU_DIA_CHI_DAU.test(String(text).normalize("NFC").toLowerCase()) : TU_DIA_CHI.test(bo(text)));

// "3,060k", "3tr100", "2tr850", "2.800.000" ⇒ số đồng
export function tienTu(s) {
  const t = bo(s).replace(/\s/g, "");
  let m = /(\d+)tr(\d{0,3})/.exec(t); if (m) return Number(m[1]) * 1e6 + (m[2] ? Number(m[2].padEnd(3, "0")) * 1e3 : 0);
  m = /(\d{1,2})[.,](\d{3})k/.exec(t); if (m) return Number(m[1] + m[2]) * 1e3;
  m = /(\d{3,5})k/.exec(t); if (m) return Number(m[1]) * 1e3;
  m = /(\d{1,2})[.,](\d{3})[.,](\d{3})/.exec(t); if (m) return Number(m[1] + m[2] + m[3]);
  return 0;
}

// SĐT khách gõ trong tin (0… hoặc +84…, 10–11 số, cho phép cách / chấm / gạch giữa các số) ⇒ dạng 0xxxxxxxxx.
const SDT_TIN = /(?<![\d+])(?:\+?84|0)(?:[ .-]?\d){8,10}(?!\d)/g;
export const sdtTrong = (text) => (String(text ?? "").match(SDT_TIN) || []).map((x) => x.replace(/\D/g, "").replace(/^84/, "0")).filter((x) => x.length >= 10 && x.length <= 11);
// 14/12: dòng chỉ có câu chào / báo gửi ("E gửi thầy", "dạ thông tin của em ạ") không phải địa chỉ. Chỉ bỏ khi CẢ DÒNG là câu đó.
const LOI_CHAO = /^(da |vang |ok )*(((e|em|c|chi|a|anh|minh|toi|con|chau|co|chu) )?(xin )?(gui|goi) (lai )?(thay|co|ad|shop|page|thong tin|tt)( thong tin| tt)?|(chao|alo) (thay|co|ad|shop|page)|thong tin( cua)? (e|em|c|chi|a|anh|minh|toi|con|chau)( day)?)( (a|nha|nhe|nhen|ne|day|thay))*$/;
// 19/12 Uỷ ban lượt 26c: chữ thừa ở đầu và cuối tin địa chỉ ("Dạ, địa chỉ 45 …", "À thầy, địa chỉ nhà em là …", "Em ở 12 …", "nhà em: 12/3 …",
// "Giao về: Xóm 2 …"; "… nha thầy", "… ạ") ⇒ bỏ khi điền và khi chấm điểm. Chỉ bỏ phần mở đầu khi ngay sau đó là số nhà hay xóm/thôn/ấp/ngõ….
const MO_DAU = /^\s*(?:(?:dạ|vâng|ok|okay|à|ạ|ừ|(?:thầy|cô|anh|chị|ad)\s+ơi|thầy|cô)[\s,.!]+)*(?:(?:địa\s*chỉ|đ\/c|đc)(?:\s+(?:nhà|nhận sách|nhận|giao))?(?:\s+(?:của\s+)?(?:em|mình|chị|anh|con|cháu|tôi))?(?:\s+(?:là|ở))?|nhà\s+(?:em|mình|chị|anh|con|cháu|tôi)(?:\s+(?:ở|là))?|(?:em|mình|chị|anh|con|cháu|tôi)\s+(?:ở\s+tại|ở|tại)|(?:giao|gửi)\s+(?:về|tới|đến))?\s*[:\-,]?\s*(?=(?:số\s+)?\d|(?:xóm|thôn|ấp|khu|tổ|ngõ|ngách|hẻm|kiệt|đường|phường|xã)(?!\p{L}))/iu;
// Uỷ ban lượt 27: chỉ cắt khi là CHỮ ĐỨNG RIÊNG (trước nó có khoảng trắng hoặc dấu câu) — không cắt "Thanh Hoá", "Chợ Cá", "Phú Hạ", "Văn Xá"
const CUOI_TIN = /[\s,.!]+(?:nha|nhé|nhen|nghen|ạ|á)(?:\s+(?:thầy|cô|ad|anh|chị))?[\s.!]*$/iu;
const boMoDau = (dong) => dong.replace(MO_DAU, "");
/** Bỏ chữ thừa ở đầu dòng đầu và cuối dòng cuối của tin. */
export function lamSachDiaChi(text) {
  const dong = String(text ?? "").replace(/\r/g, "").split("\n");
  const i = dong.findIndex((d) => d.trim());
  if (i >= 0) dong[i] = boMoDau(dong[i]);
  for (let j = dong.length - 1; j >= 0; j--) if (dong[j].trim()) { dong[j] = dong[j].replace(CUOI_TIN, ""); break; }
  return dong.join("\n");
}
/** Uỷ ban lượt 27b: bỏ SĐT, Gmail TRƯỚC rồi mới bỏ chữ mở đầu, để tin gộp ("Cô ơi sđt …, đ/c 45 …", "Dạ sdt …, gmail …, địa chỉ 45 …")
 *  cũng ra "45 …". Dấu chấm cuối tin bỏ luôn ("…, Thanh Hoá."). Dùng cho ô Địa chỉ và để chấm điểm tin địa chỉ. */
export const oDiaChi = (text) => lamSachDiaChi(gonDiaChi(text)).replace(/[\s.]+$/, "").trim();
/** Tin địa chỉ của khách ⇒ bỏ SĐT, Gmail và nhãn đi kèm ("sđt:", "email:"), giữ nguyên phần còn lại (tên người nhận, ghi chú nhận hàng).
 *  19/12 Uỷ ban lượt 26: "Dạ 88/14C …" ⇒ "88/14C …" (bỏ "Dạ / Vâng / Ok" đứng ngay trước số nhà). */
export function gonDiaChi(text) {
  return String(text ?? "").replace(/\r/g, "")
    .replace(/(?:(?:e-?mail|gmail|mail)\s*(?:của\s+\S+\s*)?[:\-]?\s*)?[\w.+-]+@[\w-]+\.[\w.]*\w/gi, " ")
    .replace(/(?:(?:s[đd]t|đt|dt|số\s*điện\s*thoại|điện\s*thoại|phone|tel)\s*[:\-]?\s*)?(?<![\d+])(?:\+?84|0)(?:[ .-]?\d){8,10}(?!\d)/gi, " ")
    .replace(/(^|[\n,;])\s*(?:địa\s*chỉ|đ\/c|đc|dc)\s*[:\-]\s*/gi, "$1")
    .split("\n").map((d) => d.replace(/\s+/g, " ").replace(/^[\s,.;:\-–|/]+|[\s,;:\-–|/]+$/g, "").replace(/^(?:dạ|vâng|okay|ok)\s+(?=\d)/iu, "")).filter((d) => d && !LOI_CHAO.test(bo(d))).join(", ")
    .replace(/\s+,/g, ",").replace(/(,\s*){2,}/g, ", ").replace(/\(\s*\)/g, "").trim().slice(0, 400);
}

/** tin: tin của khách, cũ → mới. Trả câu dặn, nối bằng "; ". */
export const danGiao = (tin) => danGiaoDong(tin).join("; ").slice(0, 300);
/** Như danGiao nhưng trả từng câu. */
export function danGiaoDong(tin) {
  const ra = [];
  tin.forEach((t, i) => {
    if (!laDan(t.text)) return;
    let cau = gonDiaChi(t.text);
    // khách gõ dở rồi gõ lại trọn câu ở tin sau ("…, tôi ko có" ⇒ "tôi ko có nhà") ⇒ bỏ khúc dở
    const cat = cau.lastIndexOf(","), khuc = cat > 0 ? bo(cau.slice(cat + 1)) : "";
    if (khuc && tin.slice(i + 1, i + 5).some((m) => bo(m.text).startsWith(khuc))) cau = cau.slice(0, cat).trim();
    if (cau && !ra.includes(cau)) ra.push(cau);
  });
  return ra;
}

/** Câu 28: lời dặn giao nhận khách viết chung tin địa chỉ ("…, Quận 3, giao giờ hành chính", "(người nhận: Lan)") ⇒ tách khỏi ô Địa chỉ.
 *  Chỉ tách khúc là lời dặn mà không có chữ địa chỉ. Tên đơn vị cũ/mới ("Quận 5 cũ", "nay là phường …") và mốc chỉ đường giữ ở Địa chỉ. */
export function tachDanGiao(diaChi) {
  const goc = String(diaChi ?? ""), dan = [];
  // dặn giao hàng, hoặc chuyện tiền ("em cọc 500k còn lại chuyển nốt sau") ⇒ cắt khỏi địa chỉ, đưa sang ghi chú (máy tự xếp loại Thanh toán)
  const lay = (khuc) => { const t = khuc.replace(/\s+/g, " ").trim(); if (!t || !(laDan(t) || laTien(bo(t))) || coTuDiaChi(t)) return false; if (!dan.includes(t)) dan.push(t); return true; };
  // khúc = phần giữa hai dấu ngăn (phẩy, chấm phẩy, chấm hay hai chấm có cách sau, gạch có cách hai bên). Bỏ khúc dặn cùng dấu ngăn của nó,
  // phần còn lại giữ nguyên từng chữ, từng dấu ("TP. HCM" vẫn là "TP. HCM").
  const p = goc.replace(/\(([^()]*)\)/g, (all, trong) => (lay(trong) ? " " : all)).split(/(\s*(?:[,;]|[.:](?=\s)|\s[-–](?=\s))\s*)/);
  const giu = [];
  for (let i = 0; i < p.length; i += 2) if (!lay(p[i])) giu.push(giu.length ? p[i - 1] : "", p[i]);
  if (!dan.length) return { diaChi: goc, dan };
  return { diaChi: giu.join("").replace(/\s+/g, " ").replace(/\s+([,.])/g, "$1").replace(/^[\s,.;:\-–]+|[\s,.;:\-–]+$/g, "").trim(), dan };
}

// 14/12 soát nghiệm thu: một hội thoại trước đây chỉ lập được MỘT phiếu suốt đời (khách cũ chốt lần hai bị chặn).
// Phiếu đã dùng + Sales lại xin thông tin / báo học phí / gửi số tài khoản SAU lúc dùng ⇒ lượt chốt mới, được lập phiếu mới. Không có dấu hiệu mới thì vẫn khoá.
const laHoi = (t) => /xin thong tin|sdt, dia chi|so dien thoai.*dia chi/.test(bo(t.text)), laTong = (t) => /tong hoc phi/.test(bo(t.text)), laStk = (t) => /ten chu tai khoan/.test(bo(t.text));
const gioUtc = (s) => Date.parse(String(s).replace(/(\.\d+)?Z?$/, "Z")); // giờ Pancake là UTC, không có "Z"
const luotMoi = (cu, pg) => !!cu?.daNoi && pg.some((t) => (laHoi(t) || laTong(t) || laStk(t)) && gioUtc(t.at) > Date.parse(cu.daNoi.luc));

/** Soạn phiếu đề xuất cho một hội thoại Page nhỏ / Zalo. Không lưu gì. */
export async function deXuat(b, ai) {
  if (!ai || !["sales", "ql"].includes(ai.vai)) return { loi: "Chỉ Sales hoặc Quản lý đã đăng nhập mới dùng được" };
  const conv = String(b?.conv || ""), trang = trangCua(conv);
  if (trang === "LON") return { trang };
  if (!trang) return { loi: /^pzl_g_/.test(conv) ? "Đây là nhóm Zalo, không lập phiếu chốt." : "Hội thoại không thuộc Page nhỏ hay Zalo." };
  let d; try { d = await docPancake(trang, conv); } catch (e) { return { loi: String(e.message || e) }; }
  const { b: goc, tin } = d, kh = tin.filter((t) => !t.page), pg = tin.filter((t) => t.page);
  const sdtPc = dsSdt(goc), gmailPc = dsGmail(goc);
  const hoi = pg.filter(laHoi).pop();
  const nuocNgoai = kh.some((t) => NUOC_NGOAI.test(bo(t.text))) || pg.some((t) => /nuoc ngoai chua tien nhan sach|gui ban mem pdf/.test(bo(t.text)));
  // Tin địa chỉ: tin Pancake đã bắt SĐT (m_id) hoặc đánh dấu address, hoặc tin khách có chữ địa chỉ; ưu tiên sau câu Sales xin thông tin. Chép NGUYÊN tin.
  const mBat = new Set((goc.conv_recent_phone_numbers || []).map((x) => String(x?.m_id || "")).filter(Boolean));
  // 13/12 20:57 thầy thử Zalo: khách gõ địa chỉ gọn kiểu "số nhà tên đường, tên khu, tphcm" (không có chữ phường/quận/đường) mà máy bỏ sót
  // ⇒ nhận thêm: có tên tỉnh thành, hoặc mở đầu bằng "số nhà + tên đường".
  const SO_NHA = /(^|\n)\s*(?:so\s*)?\d+[\w/-]*[ ,]+[a-z]{2,}/;
  // 19/12 thầy thử Page nhỏ: khách gửi địa chỉ một tin riêng, không chữ "địa chỉ", không chữ phường/đường, không tên tỉnh, kiểu
  // "số/hẻm + tên đường, tên phường" ⇒ chỉ được 2 điểm (số nhà) nên bị bỏ, ô Địa chỉ trống. Nhận thêm, chỉ khi tin mở đầu bằng
  // một SỐ NHÀ THẬT (12, 12B, 12/3, 12/3A, 120/5/2; không phải ngày 20/12, giờ 7h30, tiền 2tr8) và không phải câu nói chuyện:
  //  - số nhà kiểu hẻm (có "/" hoặc chữ cái a–e): +2;
  //  - tin trả lời sau câu xin thông tin, "số nhà + tên đường (≥ 2 chữ), phần sau": +1.
  // Uỷ ban lượt 26: bản đầu bắt nhầm "7h30 tối em rảnh, …", "12 tuổi rồi thầy, …", "5A Bé học lớp này, …" vào ô Địa chỉ.
  const laNgay = (so) => { const p = so.split("/"); // 20/12, 5/1/2027: ngày tháng, không phải số nhà
    return p.length >= 2 && p.length <= 3 && p.every((x) => /^\d+$/.test(x)) && +p[0] >= 1 && +p[0] <= 31 && +p[1] >= 1 && +p[1] <= 12; };
  // chữ ngay sau con số cho thấy đó là giờ, tuổi, số buổi, tiền… chứ không phải tên đường
  const DON_VI = /^(tuoi|buoi|gio|h|phut|tieng|lan|thang|tuan|ngay|bai|clip|video|cuon|quyen|trieu|tr|k|nghin|ngan|dong|lop|nguoi|be|hoc|sang|trua|chieu|toi|dem|mai|ky|khoa|goi|thu|diem)$/;
  // Uỷ ban lượt 26c: chữ này đứng đầu thì KHÔNG phải tên đường dù viết hoa ("8 Giờ Tối", "5 Ngón Tay", "2 Đứa Nhỏ", "3 Chị Em", "32 Tuổi").
  // Cô, Mai, Kỳ, Học… vẫn có thể là tên đường (Cô Giang, Mai Hắc Đế, Kỳ Đồng, Học Lạc) nên không nằm đây. Có dấu thì so chữ có dấu.
  const CHU_CHAC = /^(tuổi|buổi|giờ|phút|tiếng|lần|tháng|tuần|ngày|năm|bài|cuốn|quyển|nghìn|ngàn|triệu|điểm|ngón|tay|đứa|chị|em|anh|con|bé|chú|nốt|hợp|cái|bạn|clip|video)$/iu;
  const CHU_CHAC_KD = /^(tuoi|buoi|gio|phut|tieng|thang|tuan|ngay|bai|cuon|quyen|nghin|ngan|trieu|diem|ngon|tay|dua|em|be|clip|video)$/i;
  const chuChac = (w) => (coDau(w) ? CHU_CHAC.test(String(w).normalize("NFC")) : CHU_CHAC_KD.test(w));
  // chữ nói chuyện: tin có từ 2 chữ này trở lên là câu nói, không phải địa chỉ
  const CHU_NOI = /(?<![a-z])(em|be|thay|co|minh|toi|anh|chi|con|chau|hoc|ranh|duoc|khong|ko|k|nha|nhe|nhen|a|ha|roi|luon|oi|gui|goi|chuyen|cam on|lam|giup|giu|xep|muon|biet|thoi|lop|tuoi|buoi|gio|khoa|tien|hen|nhung|nhu|la|vay|nay|sao|tinh|ship|dat|xiu|cho|nua)(?![a-z])/g;
  // Uỷ ban lượt 26b: tên đường viết hoa từ 2 chữ (Cô Giang, Kỳ Đồng, Mai Hắc Đế, Học Lạc, Bến Em) là TÊN, không tính là chữ nói chuyện
  const TEN_RIENG = /\p{Lu}\p{Ll}*(?:\s+\p{Lu}\p{Ll}*)+/gu;
  const laCau = (goc) => (bo(String(goc).normalize("NFC").replace(TEN_RIENG, (cum) => (chuChac(cum.split(/\s+/)[0]) ? cum : " "))).match(CHU_NOI) || []).length >= 2;
  const DAU_TIN = /^\s*(?:(?:dạ|da|vâng|vang|ok|okay|số|so)\s+)?/iu;
  // c: một khúc của tin, giữ dấu và chữ hoa. Trả số nhà nếu khúc mở đầu bằng số nhà thật.
  const soNhaDau = (c) => {
    const m = new RegExp(DAU_TIN.source + "(\\d{1,5}[a-eA-E]?(?:\\/\\d{1,5}[a-eA-E]?)*)[ ,]+(\\p{L}+)(\\s+\\p{L}+)?", "iu").exec(c);
    if (!m) return null;
    // "Kỳ Đồng", "Mai Hắc Đế": hai chữ viết hoa liền ⇒ tên đường, không phải đơn vị; "12/3 Lê Thử" là số hẻm, "20/12 em …" là ngày
    const ten = /^\p{Lu}/u.test(m[2]) && !!m[3] && /^\s+\p{Lu}/u.test(m[3]) && !chuChac(m[2]);
    if (laNgay(m[1]) && !ten) return null;
    return ten || (!DON_VI.test(bo(m[2])) && !chuChac(m[2])) ? m : null;
  };
  // Uỷ ban lượt 26b: địa chỉ kèm lời dặn ("…, Bến Giả. Giao sau 17h giúp em", "… (sau 5h chiều …)", "Giao giờ hành chính: 45 …",
  // "7h30 em ở nhà, 12/3 Lê Thử, …") ⇒ xét từng khúc (cắt ở dấu chấm, hai chấm, chấm phẩy, ngoặc, xuống dòng; và từ mỗi dấu phẩy về sau).
  const khucCua = (text) => String(text ?? "").replace(/\r/g, "").split(/\n|[.;:](?=\s|$)|[()]/).flatMap((k) => {
    // 26c: thêm khúc đầu tin tới một dấu phẩy ("12A Lê Thử, Bến Giả" trong "12A Lê Thử, Bến Giả, sau 6h tối mới có người nhận")
    const phan = k.split(","); return [...phan.map((_, i) => phan.slice(i).join(",").trim()), ...phan.slice(2).map((_, i) => phan.slice(0, i + 2).join(",").trim())]; }).filter(Boolean);
  const khucDc = (text) => khucCua(text).filter((c) => soNhaDau(c) && !laCau(c));
  // số kiểu ngày (12/5 Lê Lợi) vẫn là số nhà nhưng không được điểm hẻm: một mình "12/5 Lê Lợi" chưa đủ chắc (luật 13/12)
  const soHem = (text) => khucDc(text).some((c) => { const so = soNhaDau(c)[1]; return /[/a-e]/i.test(so) && !laNgay(so); });
  const phanDc = (text) => khucDc(text).some((c) => new RegExp(DAU_TIN.source + "\\d[\\w/]*\\s+\\p{L}+\\s+\\p{L}+[^,\\n]*,\\s*\\S", "iu").test(c));
  // Uỷ ban lượt 26c: "Em là Nguyễn Thị Giả, 32 Tuổi, Hà Nội" ⇒ có tên tỉnh nhưng là câu giới thiệu: tên tỉnh chỉ được điểm khi tin
  // không phải câu nói chuyện, hoặc còn dấu hiệu địa chỉ khác (chữ phường/xã/ngõ…, số nhà).
  const diemDc = (t) => { const sach = oDiaChi(t.text), coChu = coTuDiaChi(t.text), coSo = khucDc(sach).length > 0;
    return (t.diaChi ? 4 : 0) + (coChu ? 3 : 0) + (khuVucTu(t.text) && (coChu || coSo || !laCau(sach)) ? 3 : 0) + (coSo ? 2 : 0) + (soHem(sach) ? 2 : 0)
      + (hoi && t.at >= hoi.at && phanDc(sach) ? 1 : 0) + (mBat.has(t.id) ? 2 : 0) + Math.min(2, t.text.length / 80); };
  const ung = kh.filter((t) => (!hoi || t.at >= hoi.at) && t.text && !/^\s*[\w.+-]+@[\w.-]+\s*$/.test(t.text) && !/^[\d\s.+-]+$/.test(t.text) && !chiNoiTien(t.text)) // tin chỉ có Gmail hoặc chỉ có số thì không phải địa chỉ
    .map((t) => ({ t, diem: diemDc(t) })).filter((x) => x.diem >= 3).sort((a, b) => b.diem - a.diem || b.t.at.localeCompare(a.t.at));
  // 13/12 21:21 thầy: máy "điền dư". (a) Ô địa chỉ không chép lại SĐT, Gmail (đã có ô riêng). (b) SĐT, Gmail phải là cái khách VỪA GỬI trong tin thông tin,
  // không phải số cũ trong lịch sử Pancake. Thứ tự: trong tin địa chỉ ⇒ trong các tin khách sau câu xin thông tin ⇒ Pancake ghi nhận. Số cũ chỉ là gợi ý (tối đa 3).
  const tinDc = ung.length ? ung[0].t : null;
  const cuaSo = (hoi ? kh.filter((t) => t.at >= hoi.at) : kh.slice(-12)).slice().reverse(); // tin khách trong lượt chốt, mới → cũ
  const uuTien = [...(tinDc ? [tinDc] : []), ...cuaSo.filter((t) => t !== tinDc)];
  const sdtTin = [...new Set(uuTien.flatMap((t) => sdtTrong(t.text)))], gmailTin = [...new Set(uuTien.flatMap((t) => (t.text.match(GM) || []).map((g) => g.toLowerCase())))];
  const sdtTuTin = sdtTin.length > 0 || sdtPc.length <= 1; // false = chỉ có số cũ, nhiều số ⇒ không tự điền, để Sales chọn
  const khac9 = new Set(sdtTin.map(so9));
  const sdt = [...sdtTin, ...sdtPc.filter((x) => !khac9.has(so9(x))).slice(0, sdtTin.length ? 3 : 4)];
  const gmail = [...gmailTin, ...gmailPc.filter((g) => !gmailTin.includes(g)).slice(0, 3)];
  // 26c: chữ thừa đầu/cuối chỉ bỏ ở ô Địa chỉ, ô Ghi chú giữ nguyên chữ khách. Câu 28: lời dặn trong tin địa chỉ sang Ghi chú.
  const dc = tachDanGiao(tinDc ? oDiaChi(tinDc.text) : ""), diaChi = dc.diaChi;
  const ghiChuDong = chuanGhiChu([...dc.dan, ...danGiaoDong(cuaSo.slice().reverse().filter((t) => t !== tinDc))].map((noiDung) => ({ noiDung })));
  const ghiChu = ghiChuChuoi(ghiChuDong);
  // Tiền + sách + tài khoản nhận: đọc từ câu Sales báo tổng học phí và câu gửi số tài khoản (đề xuất, Sales xem lại).
  const tong = pg.filter(laTong).pop();
  const thanhTien = tong ? tienTu((/tong hoc phi[^0-9]*([\d.,]+ ?k|\d+ ?tr ?\d*|[\d.,]{7,})/.exec(bo(tong.text)) || [])[1] || "") : 0;
  const mSach = tong ? /sach (\d{2,3}) ?k?(?![\d])/.exec(bo(tong.text)) : null;
  // 13/12 21:40 thầy: phiếu phải có GÓI và tự ra tiền. Đọc gói + học phí từ chính câu Sales báo ("… bao gồm khoá đặc biệt 6 tháng 2800 + sách 260").
  const xt = tong ? bo(tong.text) : "";
  // 15/12: gói đoán theo luật gói chung (tên khoá, số tuần / tháng), không liệt kê gói ở đây. Khung đổi mã gói ra món bằng bảng giá.
  const goiDoan = !xt || /videocall|video ?call|truc tiep|offline/.test(xt) ? "" : motGoi(xt);
  const goi = GOI_BAN().includes(goiDoan) ? goiDoan : "";
  const mPhi = xt ? /khoa[^+]*?(\d[\d.,]{2,6}) ?k?\s*(?:\+|va)\s*sach/.exec(xt) : null;
  const hocPhi = mPhi ? ((n) => (n && n < 100000 ? n * 1e3 : n))(Number(mPhi[1].replace(/[.,]/g, ""))) : 0;
  const khacNlcb = !!xt && /videocall|video ?call|truc tiep|offline/.test(xt); // lớp videocall / trực tiếp không thuộc Tạo hồ sơ NLCB
  const pdf = (tong && /pdf/.test(bo(tong.text))) || (nuocNgoai && pg.some((t) => /pdf|ban mem/.test(bo(t.text))));
  const stk = pg.filter(laStk).pop();
  let nganHang = "";
  if (stk) { const chuTk = bo((/ten chu tai khoan:?\s*([^\n]+?)(?:\s+ngan hang|\n|$)/i.exec(bo(stk.text)) || [])[1] || "");
    if (chuTk) nganHang = (danhMuc().nganHang || []).find((n) => { const x = bo(n).replace(/^(acb|vib|tcb|vcb|mb)\s+/, ""); return x.length > 5 && (chuTk.includes(x) || x.includes(chuTk)); }) || ""; }
  // 14/12 12:37 thầy: chọn xưng hô ngay trên phiếu. Máy chỉ đoán (cùng cách đoán của form Tạo hồ sơ), Sales xác nhận trên phiếu.
  const xungHo = doanXungHo((Array.isArray(goc.notes) ? goc.notes : []).filter((n) => n && !n.removed_at).map((n) => chu(n.message)).join("\n"),
    pg.slice(-40).map((t) => t.text), goc.gender ?? (goc.customers || [])[0]?.gender);
  let cu = hienHanh().find((p) => p.conv === conv) || null;
  if (luotMoi(cu, pg)) cu = null; // lượt chốt mới ⇒ soạn phiếu mới
  return {
    trang, nguon: TEN_TRANG[trang], conv, ten: tenKhach(goc), coMaFb: !!maFb(goc),
    dauChot: !!(hoi || stk || tong), // Sales đã xin thông tin / báo học phí / gửi số tài khoản
    deXuat: { sdt, sdtTuTin, gmail, xungHo, diaChi, khuVuc: nuocNgoai ? "Nước ngoài" : khuVucTu(diaChi), nuocNgoai,
      goi, hocPhi, khacNlcb, sach: "", coSach: !!mSach, banPdf: !!pdf, // 13/12 21:34 thầy: sách là hộp chọn nhiều mục ⇒ máy không đoán tên sách, Sales chọn; máy chỉ báo "có tiền sách" và "bản PDF"
      tienSach: mSach ? Number(mSach[1]) * 1e3 : 0, thanhTien, nganHang, ghiChu, ghiChuDong },
    hanTraNotGoc: hanTraNotGoc(), // 19/12: Sales chọn Cọc / Trả một phần ⇒ ô Hạn trả nốt điền sẵn ngày này (Quản lý cài số ngày)
    daChot: cu ? { id: cu.id, luc: cu.luc, nguoi: cu.nguoi?.ten || "", phieu: phieuHienThi(cu), daNoi: !!cu.daNoi, maHoSo: cu.daNoi?.ma || "" } : null, // 19/12: "✓ Đã tạo hồ sơ A0xxxx" ở Page nhỏ
  };
}

/** Sales bấm "Chốt" ⇒ lưu phiếu tạm (bấm lại = sửa phiếu, giữ nguyên mã phiếu). */
export async function chot(b, ai) {
  if (!ai || !["sales", "ql"].includes(ai.vai)) return { loi: "Chỉ Sales hoặc Quản lý đã đăng nhập mới chốt được" };
  const conv = String(b?.conv || ""), trang = trangCua(conv);
  if (trang !== "NHO" && trang !== "ZALO") return { loi: "Phiếu chốt chỉ lập ở Page nhỏ hoặc Zalo." };
  const p = b?.phieu || {}, s = (x, n = 200) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const phieu = { sdt: s(p.sdt, 20), gmail: s(p.gmail, 120).toLowerCase(), xung: s(p.xung).normalize("NFC"), diaChi: s(p.diaChi, 400), khuVuc: s(p.khuVuc, 20), nuocNgoai: !!p.nuocNgoai,
    goi: GOI_BAN().includes(p.goi) ? p.goi : "", hocPhi: Math.max(0, Number(p.hocPhi) || 0),
    // 15/12: món trong bảng Sản phẩm & giá (Tự học, Sửa bài, Đồng hành…). Page lớn lấy lại để Tạo hồ sơ đúng món.
    mon: Number.isInteger(Number(p.mon)) && Number(p.mon) > 0 && GOI_BAN().includes(p.goi) ? Number(p.mon) : null, monTen: "",
    combo: s(p.combo, 60), sach: s(p.sach, 160), tienSach: Math.max(0, Number(p.tienSach) || 0), thanhTien: Number(p.thanhTien) || 0, nganHang: s(p.nganHang, 80),
    ghiChuDong: chuanGhiChu(p.ghiChuDong, p.ghiChu), ghiChu: "" };
  phieu.ghiChu = ghiChuChuoi(phieu.ghiChuDong);
  if (phieu.mon) phieu.monTen = s(p.monTen, 60);
  // Cùng luật chữ với web Hồ sơ (write.chuan_xung_ho). Khung bắt buộc chọn; máy chủ vẫn nhận phiếu trống xưng hô vì khung bản cũ chưa có ô này.
  if (phieu.xung && !/^\p{L}[\p{L}\p{M}\p{N} .'-]{0,19}$/u.test(phieu.xung)) return { loi: "Xưng hô chỉ gồm chữ, tối đa 20 ký tự (vd anh, sư cô, Sr, Bom)." };
  if (phieu.gmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(phieu.gmail)) return { loi: "Gmail chưa đúng dạng." };
  if (!phieu.sdt && !phieu.gmail) return { loi: "Phiếu cần ít nhất SĐT hoặc Gmail của khách." };
  // BÍ THƯ 13/12: số ghi vào phiếu phải ĐÚNG con số Sales nhìn thấy lúc bấm. Thành tiền = học phí + tiền sách; khung gửi số khác thì chặn, không tự sửa.
  if (phieu.hocPhi) {
    const tong = phieu.hocPhi + phieu.tienSach;
    if (phieu.thanhTien && phieu.thanhTien !== tong) return { loi: `Thành tiền trên khung (${tienVN(phieu.thanhTien)}) không bằng học phí + tiền sách (${tienVN(tong)}). Máy không lưu, tải lại khung rồi chốt lại.` };
    phieu.thanhTien = tong;
  }
  // 19/12 thầy + BÍ THƯ: khách cọc / trả một phần ⇒ phiếu nhớ đã trả, còn lại, hạn trả nốt (danh sách + thẻ việc ở tra-not.mjs).
  // Cọc = giữ chỗ, chưa học, chưa tạo hồ sơ tới khi trả đủ. Trả một phần = tạo hồ sơ, học ngay, còn nợ phần sau.
  // Hạn trống = ngày chốt + số ngày Quản lý cài (tính lúc đọc danh sách, không ghi cứng ở đây).
  let goc, tin; try { ({ b: goc, tin } = await docPancake(trang, conv)); } catch (e) { return { loi: String(e.message || e) }; } // đọc cùng số trang với deXuat
  let cu = hienHanh().find((x) => x.conv === conv);
  if (luotMoi(cu, tin.filter((t) => t.page))) cu = null; // mã phiếu mới, phiếu cũ giữ nguyên trong sổ
  // 19/12 Uỷ ban lượt 26c bước 5: hai Sales cùng mở một phiếu, người sau bấm Chốt thì ĐÈ lên phiếu người trước (đổi người chốt, mất ghi chú).
  // Khung gửi kèm "nen" = phiếu nó đang thấy lúc mở ({id, luc}, chưa chốt thì id ""). Phiếu trong sổ đã khác ⇒ không lưu, báo ai làm, lúc nào.
  // Khung bản cũ không gửi "nen" thì giữ cách cũ.
  if (b?.nen && typeof b.nen === "object") {
    const nenId = String(b.nen.id || ""), nenLuc = String(b.nen.luc || "");
    if (cu && (cu.id !== nenId || cu.luc !== nenLuc)) return { loi: `${cu.nguoi?.ten || "Người khác"} đã chốt phiếu này lúc ${gioVN(cu.luc)}. Xem lại phiếu, cần đổi thì bấm Sửa phiếu.`, doiLai: true };
    if (!cu && nenId) { const h = dongHuy(nenId, conv); if (h) return { loi: `${h.ten || "Người khác"} đã huỷ phiếu này lúc ${gioVN(h.luc)}. Xem lại rồi chốt lại nếu cần.`, doiLai: true }; }
  }
  if (cu?.daNoi) return { loi: `Phiếu này đã dùng để tạo hồ sơ ${cu.daNoi.ma || ""} ở Page lớn, không sửa được nữa.` };
  // Uỷ ban VƯỚNG 2 (20/12): Sales mở Sửa phiếu TRƯỚC khi hạn được đổi trên thẻ, không đụng ô hạn, rồi Lưu ⇒ giữ hạn vừa đổi.
  // Sales gõ hạn khác ở ô hạn thì lần ghi đó (mới hơn) thắng như cũ.
  // BÍ THƯ 20/12: giữ hạn mới và báo một dòng "Hạn đã đổi thành dd/mm/yyyy".
  let bao = "";
  if (cu && ["coc", "mot-phan"].includes(p.thanhToan) && String(p.hanTraNot || "") === String(cu.phieu?.hanTraNot || "") && hanTraNotCua(cu) !== (cu.phieu?.hanTraNot || hanTraNotCua({ ...cu, id: "" }))) {
    p.hanTraNot = hanTraNotCua(cu);
    bao = `Hạn đã đổi thành ${p.hanTraNot.slice(8, 10)}/${p.hanTraNot.slice(5, 7)}/${p.hanTraNot.slice(0, 4)}`;
  }
  const tt = thanhToanVao(p, phieu.thanhTien, cu ? [cu.phieu?.hanTraNot, hanTraNotCua(cu)] : []); // sửa phiếu: hạn cũ đã qua mà không đổi thì vẫn nhận
  if (tt.loi) return { loi: tt.loi };
  Object.assign(phieu, tt.phieu);
  phieu.ghiChuDong = dongThanhToan(phieu.ghiChuDong, phieu);
  phieu.ghiChu = ghiChuChuoi(phieu.ghiChuDong);
  // giờ chốt dùng để nhận ra phiếu đã đổi (chặn chốt đè) ⇒ luôn mới hơn lần chốt trước, kể cả hai lần trong cùng một phần nghìn giây
  const bayGio = Math.max(Date.now(), cu ? Date.parse(cu.luc) + 1 || 0 : 0);
  const dong = { id: cu?.id || crypto.randomBytes(6).toString("hex"), luc: new Date(bayGio).toISOString(), nguoi: { id: ai.id, ten: ai.ten }, trang, nguon: TEN_TRANG[trang], conv,
    ten: tenKhach(goc), maFb: maFb(goc), phieu };
  them(dong);
  return { ok: true, id: dong.id, luc: dong.luc, sua: !!cu, ...(bao ? { bao } : {}) };
}

// Cài đặt trả nốt do Quản lý sửa (tra-not.mjs lưu). Để ở đây để phiếu chốt đưa được hạn mặc định mà không nhập vòng.
const CAI_DAT_TN = new URL("../data-private/tao-ho-so/tra-not-cai-dat.json", import.meta.url);
export const CAI_DAT_GOC = { hanNgay: 30, baoTruoc: 3 };
export function caiDatTraNot() {
  try { return { ...CAI_DAT_GOC, ...JSON.parse(fs.readFileSync(CAI_DAT_TN, "utf8")) }; } catch { return { ...CAI_DAT_GOC }; }
}
/** Hạn trả nốt mặc định (yyyy-mm-dd) cho phiếu chốt hôm nay. */
export const hanTraNotGoc = () => new Date(Date.parse(homNayVN() + "T00:00:00Z") + caiDatTraNot().hanNgay * 864e5).toISOString().slice(0, 10);
const DIEN_TT = ["du", "mot-phan", "coc"];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const homNayVN = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const dm = (iso) => (ISO.test(iso || "") ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");
/** Ô Thanh toán của phiếu. Khung bản cũ không gửi ⇒ "du" (như trước). */
export function thanhToanVao(p, thanhTien, hanCu = []) {
  const dien = DIEN_TT.includes(p?.thanhToan) ? p.thanhToan : "du";
  if (dien === "du") return { phieu: { thanhToan: "du", daTra: 0, conLai: 0, hanTraNot: "" } };
  const ten = dien === "coc" ? "Cọc" : "Trả một phần";
  const daTra = Math.max(0, Math.round(Number(p.daTra) || 0)), tong = Number(thanhTien) || 0;
  if (!tong) return { loi: `${ten}: cần Thành tiền để tính phần còn lại.` };
  if (!daTra) return { loi: `${ten}: chưa ghi số tiền khách đã trả.` };
  if (daTra >= tong) return { loi: `${ten}: số đã trả (${tienVN(daTra)}) phải nhỏ hơn Thành tiền (${tienVN(tong)}). Trả đủ thì chọn "Đủ".` };
  const han = String(p.hanTraNot || "").trim();
  if (han && !ISO.test(han)) return { loi: "Hạn trả nốt chưa đúng ngày." };
  if (han && han < homNayVN() && ![].concat(hanCu).includes(han)) return { loi: "Hạn trả nốt đã qua. Chọn ngày từ hôm nay trở đi." };
  return { phieu: { thanhToan: dien, daTra, conLai: tong - daTra, hanTraNot: han } };
}
// dòng ghi chú loại Thanh toán máy tự viết; chốt lại thì thay dòng cũ, dòng Sales tự gõ giữ nguyên
const DONG_TT_MAY = /^(Cọc|Trả trước) [\d.]+đ, còn [\d.]+đ(, hạn \d\d\/\d\d)?$/;
function dongThanhToan(dong, phieu) {
  const giu = (dong || []).filter((d) => !DONG_TT_MAY.test(d.noiDung));
  if (phieu.thanhToan === "du") return giu;
  const noiDung = `${phieu.thanhToan === "coc" ? "Cọc" : "Trả trước"} ${tienVN(phieu.daTra)}, còn ${tienVN(phieu.conLai)}${phieu.hanTraNot ? `, hạn ${dm(phieu.hanTraNot)}` : ""}`;
  return chuanGhiChu([{ loai: "thanh-toan", noiDung }, ...giu]);
}
/** Sổ thao tác trả nốt (tra-not.mjs ghi: trả đủ, bỏ cọc, đổi hạn, tạm dừng…). */
export function soTraNot() {
  try { return fs.readFileSync(fileURLToPath(new URL("tra-not.jsonl", D)), "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; }
}
// "mo-khoan" = web hoàn tác "đã trả đủ" ⇒ khoản mở lại (cùng luật với tra-not.mjs)
const dongTraNot = (so, id) => { const d = so.filter((x) => x.phieu === id && ["tra-du", "bo-coc", "mo-khoan"].includes(x.viec)).pop(); return d && d.viec !== "mo-khoan" ? d : null; };
/** Phiếu còn chờ Page lớn nhận: 30 ngày từ lúc chốt. Cọc: còn chờ tới khi trả đủ (rồi 30 ngày từ lúc trả đủ); bỏ cọc thì thôi. */
function mocCho(p, so) { // mốc tính "đã chờ bao lâu"; Infinity = thôi chờ
  if (p.phieu?.thanhToan !== "coc") return Date.parse(p.luc);
  const d = dongTraNot(so, p.id);
  return !d ? Date.now() : d.viec === "tra-du" ? Date.parse(d.luc) : -Infinity;
}
const conCho = (p, so) => Date.now() - mocCho(p, so) < HAN_CHO;
/** Hạn trả nốt đang có hiệu lực của phiếu (yyyy-mm-dd). Uỷ ban lượt 36 VƯỚNG 2: một nguồn duy nhất cho thẻ, Page lớn và web —
 *  cái nào ghi SAU thì thắng: "Đổi hạn" trên thẻ, hay Sales chốt lại phiếu với ô Hạn trả nốt mới. Phiếu không ghi hạn ⇒ ngày chốt + số ngày cài đặt. */
export function hanTraNotCua(ph, so = soTraNot()) {
  const p = ph?.phieu || {};
  const goc = p.hanTraNot || new Date(Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(Date.parse(ph?.luc) || Date.now())) + "T00:00:00Z") + caiDatTraNot().hanNgay * 864e5).toISOString().slice(0, 10);
  const doi = so.filter((x) => x.phieu === ph?.id && x.viec === "doi-han" && x.han).pop();
  return doi && Date.parse(doi.luc) > Date.parse(ph.luc) ? doi.han : goc;
}
/** Phiếu đưa ra khung: hạn trả nốt và dòng ghi chú Thanh toán theo hạn đang có hiệu lực (đã "Đổi hạn" thì ngày mới). Sổ phiếu giữ nguyên. */
function phieuHienThi(ph) {
  const p = ph.phieu;
  if (!["coc", "mot-phan"].includes(p?.thanhToan)) return p;
  const han = hanTraNotCua(ph);
  if (han === p.hanTraNot) return p;
  return { ...p, hanTraNot: han, ghiChuDong: dongThanhToan(p.ghiChuDong, { ...p, hanTraNot: han }), ghiChu: ghiChuChuoi(dongThanhToan(p.ghiChuDong, { ...p, hanTraNot: han })) };
}
/** Cọc chưa trả đủ ⇒ chưa tạo hồ sơ (câu báo); còn lại ⇒ "". */
export function chanTaoHoSo(ph, so = soTraNot()) {
  const p = ph?.phieu;
  if (p?.thanhToan !== "coc" || !(Number(p.conLai) > 0) || dongTraNot(so, ph.id)) return "";
  const han = hanTraNotCua(ph, so);
  return `Khách mới cọc ${tienVN(p.daTra)}, còn ${tienVN(p.conLai)} (hạn ${dm(han)}). Cọc chưa học, trả đủ rồi mới tạo hồ sơ.`;
}
/** Mọi phiếu hiện hành (module trả nốt đọc). */
export const phieuHienHanh = () => hienHanh();

/** 19/12 thầy: "việc tạo phiếu chốt có thể nên có khả năng cancel dc. Vì lỡ tạo bậy cũng chẳng biết phải làm gì để ctrl+z",
 *  rồi "bỏ phần hoàn tác 10 giây của phiếu đi, chỉ cần có quyền cancel phiếu nếu muốn là dc".
 *  Huỷ phiếu = xoá mềm: thêm một dòng "huỷ", dòng cũ giữ nguyên trong sổ; phiếu ra khỏi khung Page nhỏ và ô tìm phiếu Page lớn.
 *  Phiếu đã dùng để tạo hồ sơ thì không huỷ được. */
export function huy(b, ai) {
  if (!ai || !["sales", "ql"].includes(ai.vai)) return { loi: "Chỉ Sales hoặc Quản lý đã đăng nhập mới huỷ được phiếu" };
  const id = String(b?.id || ""), conv = String(b?.conv || "");
  const cu = hienHanh().find((p) => p.id === id && p.conv === conv);
  if (!cu) {
    // Uỷ ban lượt 26c: người khác huỷ trước ⇒ báo rõ ai, lúc nào (khung đọc lại, không coi là lỗi)
    const h = dongHuy(id, conv);
    if (h) return { loi: `${h.ten || "Người khác"} đã huỷ phiếu này lúc ${gioVN(h.luc)}.`, daHuy: true };
    return { loi: "Không còn phiếu này. Bấm Đọc lại." };
  }
  if (cu.daNoi) return { loi: `Phiếu này đã dùng để tạo hồ sơ ${cu.daNoi.ma || ""}, không huỷ được.` };
  them({ huy: true, id, conv, ai: ai.id, ten: ai.ten || "", luc: new Date().toISOString() });
  return { ok: true };
}

const gon = (p, cach) => ({ id: p.id, luc: p.luc, nguon: p.nguon, nguoi: p.nguoi?.ten || "", ten: p.ten, cach, phieu: phieuHienThi(p), choTraDu: chanTaoHoSo(p) });

/** Ở Page lớn: tìm phiếu của khách này. Trả { khop } (chắc) hoặc { cho: [...] } (Sales chọn). */
export async function tim(b, ai) {
  if (!ai || !["sales", "ql"].includes(ai.vai)) return { loi: "Chỉ Sales hoặc Quản lý đã đăng nhập mới dùng được" };
  const conv = String(b?.conv || "");
  if (trangCua(conv) !== "LON") return { loi: "Chỉ tìm phiếu khi đang ở Page lớn." };
  const so = soTraNot();
  const cho = hienHanh().filter((p) => !p.daNoi && conCho(p, so));
  if (!cho.length) return { cho: [] };
  let goc = {}; try { goc = (await docPancake("LON", conv, 1)).b; } catch {}
  const ma = maFb(goc), gm = new Set([...(Array.isArray(b?.gmail) ? b.gmail : []), ...dsGmail(goc)].map((x) => String(x).toLowerCase().trim()).filter(Boolean));
  const sdt = new Set([...(Array.isArray(b?.sdt) ? b.sdt : []), ...dsSdt(goc)].map(so9).filter((x) => x.length === 9));
  // BÍ THƯ 13/12: chỉ tự nhận khi ĐÚNG MỘT phiếu khớp chắc (mã Facebook / Gmail / SĐT). Nhiều phiếu cùng khớp, hoặc chỉ trùng tên ⇒ không tự nhận, Sales chọn.
  for (const [cach, ds] of [["mã Facebook", ma ? cho.filter((p) => p.maFb && p.maFb === ma) : []], ["Gmail", cho.filter((p) => p.phieu.gmail && gm.has(p.phieu.gmail))], ["SĐT", cho.filter((p) => p.phieu.sdt && sdt.has(so9(p.phieu.sdt)))]]) {
    if (ds.length === 1) return { khop: gon(ds[0], cach) };
    if (ds.length > 1) return { cho: ds.sort((a, b) => b.luc.localeCompare(a.luc)).slice(0, 6).map((p) => gon(p, "trùng " + cach)), nhieu: true };
  }
  const ten = bo(b?.ten || tenKhach(goc));
  const ds = cho.filter((p) => Date.now() - mocCho(p, so) < 14 * 864e5 && !(ma && p.maFb && p.maFb !== ma && p.trang === "NHO")) // khác mã Facebook ⇒ chắc chắn không phải người này
    .sort((a, b) => (bo(b.ten) === ten) - (bo(a.ten) === ten) || b.luc.localeCompare(a.luc)).slice(0, 6);
  return { cho: ds.map((p) => gon(p, bo(p.ten) === ten ? "trùng tên" : "")) };
}

/** Phiếu hiện hành theo mã phiếu (máy chủ dùng để lấy nguồn + người chốt cho đơn Sales, không tin số liệu từ tiện ích). */
export const theoId = (id) => hienHanh().find((p) => p.id === String(id || "")) || null;

/** Tạo hồ sơ xong ⇒ đánh dấu phiếu đã dùng (không đưa ra lần nữa). */
export function danhDauNoi(id, convLon, ma, ai) {
  if (!id || !hienHanh().some((p) => p.id === id && !p.daNoi)) return false;
  them({ noi: true, id: String(id), convLon: String(convLon || ""), ma: String(ma || ""), ai: ai?.id || "", luc: new Date().toISOString() });
  return true;
}
