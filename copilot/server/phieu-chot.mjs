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
import { doanXungHo } from "./ho-so-tu-pancake.mjs";

const D = new URL("../data-private/tao-ho-so/", import.meta.url);
const P = fileURLToPath(new URL("phieu-chot.jsonl", D));
const HAN_CHO = 30 * 864e5; // phiếu chờ quá 30 ngày thì thôi không đưa ra nữa
const bo = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ").trim();
const bo2 = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d"); // như bo() nhưng giữ xuống dòng
const chu = (s) => String(s ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
const so9 = (s) => String(s ?? "").replace(/\D/g, "").slice(-9);
const GM = /[\w.+-]+@[\w-]+\.[\w.]*\w/g;

function docDong() { try { return fs.readFileSync(P, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } }
function them(o) { fs.mkdirSync(fileURLToPath(D), { recursive: true }); fs.appendFileSync(P, JSON.stringify(o) + "\n"); }
/** Bản hiện hành của từng phiếu (theo hội thoại nguồn) + dấu đã nối với hồ sơ nào. */
function hienHanh() {
  const m = new Map(), noi = new Map();
  for (const x of docDong()) { if (x.noi) noi.set(x.id, x); else if (x.id && x.conv) m.set(x.conv, x); }
  return [...m.values()].map((p) => ({ ...p, daNoi: noi.get(p.id) || null }));
}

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
  const t = bo(diaChi); let tot = null;
  for (const [mien, ds] of Object.entries(MIEN)) for (const m of t.matchAll(new RegExp(`(?<![a-z])(?:${ds})(?![a-z])`, "g"))) if (!tot || m.index >= tot.i) tot = { i: m.index, mien };
  return tot ? tot.mien : "";
}
const NUOC_NGOAI = /nuoc ngoai|dinh cu|du hoc|(?:\bo|ben|tai|song o|dang o) (?:my|uc|nhat|duc|canada|sing|singapore|han|han quoc|phap|dai loan|chau au|anh|ha lan|thuy si|new zealand|malaysia|thai lan|sec|ba lan|na uy|usa|us)(?![a-z])/;
const TIN_NGAN_HANG = /(?<![a-z])(stk|so tai khoan|ngan hang|chuyen khoan|vcb|acb|tcb|vib|bidv|vietcombank|techcombank|vietinbank|agribank|sacombank|tpbank|mbbank|mb bank)(?![a-z])/; // tin khách báo tài khoản / chuyển khoản không phải địa chỉ
const TU_DIA_CHI = /(?<![a-z])(phuong|quan|huyen|tinh|tp|thanh pho|xa|duong|so nha|ap|thon|khu pho|kp|chung cu|toa|ngo|ngach|hem|to dan pho|tdp)(?![a-z])/;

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
/** Tin địa chỉ của khách ⇒ bỏ SĐT, Gmail và nhãn đi kèm ("sđt:", "email:"), giữ nguyên phần còn lại (tên người nhận, ghi chú nhận hàng). */
export function gonDiaChi(text) {
  return String(text ?? "").replace(/\r/g, "")
    .replace(/(?:(?:e-?mail|gmail|mail)\s*(?:của\s+\S+\s*)?[:\-]?\s*)?[\w.+-]+@[\w-]+\.[\w.]*\w/gi, " ")
    .replace(/(?:(?:s[đd]t|đt|dt|số\s*điện\s*thoại|điện\s*thoại|phone|tel)\s*[:\-]?\s*)?(?<![\d+])(?:\+?84|0)(?:[ .-]?\d){8,10}(?!\d)/gi, " ")
    .replace(/(^|[\n,;])\s*(?:địa\s*chỉ|đ\/c|đc|dc)\s*[:\-]\s*/gi, "$1")
    .split("\n").map((d) => d.replace(/\s+/g, " ").replace(/^[\s,.;:\-–|/]+|[\s,;:\-–|/]+$/g, "")).filter((d) => d && !LOI_CHAO.test(bo(d))).join(", ")
    .replace(/\s+,/g, ",").replace(/(,\s*){2,}/g, ", ").replace(/\(\s*\)/g, "").trim().slice(0, 400);
}

// 14/12 thầy: khách dặn về giao nhận ("yêu cầu ko gửi trong giờ hành chính") ⇒ tự đưa vào ô Ghi chú của phiếu, giữ nguyên chữ khách. Câu hỏi và chuyện tiền, clip, bài tập thì bỏ.
const DAN_GIAO = new RegExp([
  "gio hanh chinh",
  "(giao|ship|gui|nhan)( hang| sach| do)?( cho| giup)?( em| minh| toi| chi| anh| co| chu)?( vao| trong| luc)? ?(buoi|ngoai gio|cuoi tuan|chu nhat|thu (bay|[2-7])(?!\\d)|(sau|truoc) \\d+ ?(h|g|gio))",
  "(goi|nt|nhan tin|alo|bao)( tin| dien)?( cho)?( em| minh| toi| chi| anh| co| chu)? truoc",
  "nguoi nhan|(nhan|lay) (giup|ho)(?![a-z])|(gui|de)( o| cho| lai)? ?(bao ve|le tan|hang xom)",
  "(khong|ko|k|hong|hok) (co (ai )?(o )?|ai o |o )nha(?![a-z])",
].map((x) => `(?<![a-z])(?:${x})`).join("|"));
const KHONG_PHAI_DAN = /\?|khi nao|bao gio|bao lau|may ngay|(?<![a-z])(clip|video|bai tap|tra bai|chuyen khoan|ck|stk)(?![a-z])/;
// Bỏ dấu thì "nhắn thầy" thành "nhận thay", chữ đệm "nha" thành "nhà" ⇒ tin gõ có dấu thì tách hai chữ này ra trước.
const boDan = (s) => { const t = String(s ?? "").normalize("NFC"); return bo(/[à-ỹđ]/i.test(t) ? t.replace(/(?<!\p{L})nha(?!\p{L})/giu, " ").replace(/nhắn/giu, "nt") : t); };
/** tin: tin của khách, cũ → mới. Trả câu dặn, nối bằng "; ". */
export function danGiao(tin) {
  const ra = [];
  tin.forEach((t, i) => {
    const x = boDan(t.text);
    if (!x || x.length > 220 || !DAN_GIAO.test(x) || KHONG_PHAI_DAN.test(x)) return;
    let cau = gonDiaChi(t.text);
    // khách gõ dở rồi gõ lại trọn câu ở tin sau ("…, tôi ko có" ⇒ "tôi ko có nhà") ⇒ bỏ khúc dở
    const cat = cau.lastIndexOf(","), khuc = cat > 0 ? bo(cau.slice(cat + 1)) : "";
    if (khuc && tin.slice(i + 1, i + 5).some((m) => bo(m.text).startsWith(khuc))) cau = cau.slice(0, cat).trim();
    if (cau && !ra.includes(cau)) ra.push(cau);
  });
  return ra.join("; ").slice(0, 300);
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
  const diemDc = (t) => { const x = bo(t.text), nhieuDong = t.text.replace(/\r/g, "");
    return (t.diaChi ? 4 : 0) + (TU_DIA_CHI.test(x) ? 3 : 0) + (khuVucTu(t.text) ? 3 : 0) + (SO_NHA.test(bo2(nhieuDong)) ? 2 : 0) + (mBat.has(t.id) ? 2 : 0) + Math.min(2, t.text.length / 80); };
  const ung = kh.filter((t) => (!hoi || t.at >= hoi.at) && t.text && !/^\s*[\w.+-]+@[\w.-]+\s*$/.test(t.text) && !/^[\d\s.+-]+$/.test(t.text) && !TIN_NGAN_HANG.test(bo(t.text))) // tin chỉ có Gmail hoặc chỉ có số thì không phải địa chỉ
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
  const diaChi = tinDc ? gonDiaChi(tinDc.text) : "";
  const ghiChu = danGiao(cuaSo.slice().reverse().filter((t) => t !== tinDc)); // lời dặn nằm chung tin địa chỉ thì đã có ở ô Địa chỉ
  // Tiền + sách + tài khoản nhận: đọc từ câu Sales báo tổng học phí và câu gửi số tài khoản (đề xuất, Sales xem lại).
  const tong = pg.filter(laTong).pop();
  const thanhTien = tong ? tienTu((/tong hoc phi[^0-9]*([\d.,]+ ?k|\d+ ?tr ?\d*|[\d.,]{7,})/.exec(bo(tong.text)) || [])[1] || "") : 0;
  const mSach = tong ? /sach (\d{2,3}) ?k?(?![\d])/.exec(bo(tong.text)) : null;
  // 13/12 21:40 thầy: phiếu phải có GÓI và tự ra tiền. Đọc gói + học phí từ chính câu Sales báo ("… bao gồm khoá đặc biệt 6 tháng 2800 + sách 260").
  const xt = tong ? bo(tong.text) : "";
  // 15/12: khoá Đồng hành / Tự học (luật gói chung DH, TH) đọc trước; mã không có trong luật gói thì bỏ. Khung đổi mã gói ra món bằng bảng giá.
  const goiDoan = !xt || /videocall|video ?call|truc tiep|offline/.test(xt) ? "" : /khoa dong hanh/.test(xt) ? "DH" : /khoa tu hoc/.test(xt) ? "TH" : /(?<!\d)8 ?(w|t|tuan)(?![a-z])/.test(xt) ? "8W" : /(?<!\d)12 ?(w|t|tuan)(?![a-z])/.test(xt) ? "12W" : /dac biet|6 thang|(?<!\d)2[04] ?(w|t|tuan)(?![a-z])/.test(xt) ? "20W" : "";
  const goi = GOI_BAN.includes(goiDoan) ? goiDoan : "";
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
      tienSach: mSach ? Number(mSach[1]) * 1e3 : 0, thanhTien, nganHang, ghiChu },
    daChot: cu ? { id: cu.id, luc: cu.luc, nguoi: cu.nguoi?.ten || "", phieu: cu.phieu, daNoi: !!cu.daNoi } : null,
  };
}

/** Sales bấm "Chốt" ⇒ lưu phiếu tạm (bấm lại = sửa phiếu, giữ nguyên mã phiếu). */
export async function chot(b, ai) {
  if (!ai || !["sales", "ql"].includes(ai.vai)) return { loi: "Chỉ Sales hoặc Quản lý đã đăng nhập mới chốt được" };
  const conv = String(b?.conv || ""), trang = trangCua(conv);
  if (trang !== "NHO" && trang !== "ZALO") return { loi: "Phiếu chốt chỉ lập ở Page nhỏ hoặc Zalo." };
  const p = b?.phieu || {}, s = (x, n = 200) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const phieu = { sdt: s(p.sdt, 20), gmail: s(p.gmail, 120).toLowerCase(), xung: s(p.xung).normalize("NFC"), diaChi: s(p.diaChi, 400), khuVuc: s(p.khuVuc, 20), nuocNgoai: !!p.nuocNgoai,
    goi: GOI_BAN.includes(p.goi) ? p.goi : "", hocPhi: Math.max(0, Number(p.hocPhi) || 0),
    // 15/12: món trong bảng Sản phẩm & giá (Tự học, Sửa bài, Đồng hành…). Page lớn lấy lại để Tạo hồ sơ đúng món.
    mon: Number.isInteger(Number(p.mon)) && Number(p.mon) > 0 && GOI_BAN.includes(p.goi) ? Number(p.mon) : null, monTen: "",
    combo: s(p.combo, 60), sach: s(p.sach, 160), tienSach: Math.max(0, Number(p.tienSach) || 0), thanhTien: Number(p.thanhTien) || 0, nganHang: s(p.nganHang, 80), ghiChu: s(p.ghiChu, 300) };
  if (phieu.mon) phieu.monTen = s(p.monTen, 60);
  // Cùng luật chữ với web Hồ sơ (write.chuan_xung_ho). Khung bắt buộc chọn; máy chủ vẫn nhận phiếu trống xưng hô vì khung bản cũ chưa có ô này.
  if (phieu.xung && !/^\p{L}[\p{L}\p{M}\p{N} .'-]{0,19}$/u.test(phieu.xung)) return { loi: "Xưng hô chỉ gồm chữ, tối đa 20 ký tự (vd anh, sư cô, Sr, Bom)." };
  if (phieu.gmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(phieu.gmail)) return { loi: "Gmail chưa đúng dạng." };
  if (!phieu.sdt && !phieu.gmail) return { loi: "Phiếu cần ít nhất SĐT hoặc Gmail của khách." };
  // BÍ THƯ 13/12: số ghi vào phiếu phải ĐÚNG con số Sales nhìn thấy lúc bấm. Thành tiền = học phí + tiền sách; khung gửi số khác thì chặn, không tự sửa.
  if (phieu.hocPhi) {
    const tong = phieu.hocPhi + phieu.tienSach;
    if (phieu.thanhTien && phieu.thanhTien !== tong) return { loi: `Thành tiền trên khung (${phieu.thanhTien.toLocaleString("en-US")} đ) không bằng học phí + tiền sách (${tong.toLocaleString("en-US")} đ). Máy không lưu, tải lại khung rồi chốt lại.` };
    phieu.thanhTien = tong;
  }
  let goc, tin; try { ({ b: goc, tin } = await docPancake(trang, conv)); } catch (e) { return { loi: String(e.message || e) }; } // đọc cùng số trang với deXuat
  let cu = hienHanh().find((x) => x.conv === conv);
  if (luotMoi(cu, tin.filter((t) => t.page))) cu = null; // mã phiếu mới, phiếu cũ giữ nguyên trong sổ
  if (cu?.daNoi) return { loi: `Phiếu này đã dùng để tạo hồ sơ ${cu.daNoi.ma || ""} ở Page lớn, không sửa được nữa.` };
  const dong = { id: cu?.id || crypto.randomBytes(6).toString("hex"), luc: new Date().toISOString(), nguoi: { id: ai.id, ten: ai.ten }, trang, nguon: TEN_TRANG[trang], conv,
    ten: tenKhach(goc), maFb: maFb(goc), phieu };
  them(dong);
  return { ok: true, id: dong.id, luc: dong.luc, sua: !!cu };
}

const gon = (p, cach) => ({ id: p.id, luc: p.luc, nguon: p.nguon, nguoi: p.nguoi?.ten || "", ten: p.ten, cach, phieu: p.phieu });

/** Ở Page lớn: tìm phiếu của khách này. Trả { khop } (chắc) hoặc { cho: [...] } (Sales chọn). */
export async function tim(b, ai) {
  if (!ai || !["sales", "ql"].includes(ai.vai)) return { loi: "Chỉ Sales hoặc Quản lý đã đăng nhập mới dùng được" };
  const conv = String(b?.conv || "");
  if (trangCua(conv) !== "LON") return { loi: "Chỉ tìm phiếu khi đang ở Page lớn." };
  const cho = hienHanh().filter((p) => !p.daNoi && Date.now() - Date.parse(p.luc) < HAN_CHO);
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
  const ds = cho.filter((p) => Date.now() - Date.parse(p.luc) < 14 * 864e5 && !(ma && p.maFb && p.maFb !== ma && p.trang === "NHO")) // khác mã Facebook ⇒ chắc chắn không phải người này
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
