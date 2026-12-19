// 14/12 thầy gửi 3 hình note tay của CSKH: THANG CÂU NHẮC TRẢ BÀI (van-hanh/cskh/note-tay-nhac-tra-bai-14-12).
//   /new → /nt1 → /group → /nt2 → /nt3 → … (nt là dãy nữ trẻ; nat, ng, nag, te đi y như vậy). /new và /group chỉ có một bản, viết "mình", dùng chung mọi dãy.
//   - Chưa gửi bài: bắt đầu từ /new, mỗi lần nhắc lên một bậc.
//   - Đã gửi bài mà chưa nhận /group: câu kế là /group (bỏ qua /new, /nt1).
//   - Đã nhận /group: mỗi lần nhắc lên một bậc, có gửi bài hay không cũng vậy. Không lùi.
//   - 19/12 thầy duyệt (câu 10): hết câu 34 thì về câu 2 (CSKH về câu 2 ở 105/120 lần). Câu 35 không còn trong thang.
//   - 19/12 thầy (câu 11): nghỉ hơn 1 năm rồi học lại: "đi tiếp, nếu là mở miệng khoá cũ. Còn nếu là khoá mới, thì đi lại" (batDauLaiSauNghi).
// Dùng chung: máy quét (scripts/ho-so/nhac-tra-bai.mjs) nhận câu đã gửi, máy chủ (server/nhac-tra-bai.mjs) chọn câu kế.
import fs from "node:fs";

export const SO_CAU = 35;
const bo = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
/**
 * Đếm chữ nhân viên gọi học viên trong một tin, trên chữ CÒN DẤU (14/12). Trước đó đếm trên chữ đã bỏ dấu nên "chỉ" thành "chị", "ảnh" thành "anh", "còn" thành "con".
 * Tin gõ không dấu: "chi" không tính (chi phí, chi nhánh…). Cộng vào `dem` {chi, anh, em, con}.
 */
const CHU_GOI = { "chị": "chi", anh: "anh", em: "em", con: "con" };
export function demXung(txt, dem = { chi: 0, anh: 0, em: 0, con: 0 }) {
  for (const w of String(txt ?? "").replace(/<[^>]+>/g, " ").normalize("NFC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []) if (Object.hasOwn(CHU_GOI, w)) dem[CHU_GOI[w]]++;
  return dem;
}

export const phang = (s) => bo(s).replace(/<[^>]+>/g, " ").replace(/[^a-z0-9]+/g, " ").trim();

// Hai câu ngoài dãy số. Nhận theo phần giữa câu: CSKH có lúc đổi "Mình" thành "Con", gõ sót "/grou[" ở đầu, còn link nhóm thì đổi theo tháng.
const RE_NEW = /^(?:\S+ ){1,4}da xem duoc bai chua co gi kho khan noi thay ho tro/;
const RE_GROUP = /^(?:\S+ ){0,6}hien thay co mot group hoc tap/;

// Câu không xưng hô giống nhau giữa các dãy (vd câu 3, 12, 24…) ⇒ biết số câu, dãy thì đoán theo lần nhắc trước / xưng hô.
// 13/12: hồ sơ có cách gọi riêng ("Bom", "sr", "cô"…) ⇒ Trợ lý dùng dãy "em" rồi đổi chữ "em". Nhận lại câu đã đổi: chỗ "em" là 1–3 chữ bất kỳ.
let MAU = null, MAU_DOI = [];
function docMau() {
  MAU = JSON.parse(fs.readFileSync(new URL("../data-private/nhac-tra-bai/mau.json", import.meta.url))).ds.map(([s, i, dau]) => ({ s, i, dau: dau.slice(0, 30) }));
  MAU_DOI = MAU.filter((m) => (m.s === "nt" || m.s === "nat") && / em |^em /.test(m.dau)).map((m) => ({ ...m, re: new RegExp("^" + m.dau.replace(/(^| )em(?= )/g, "$1[a-z0-9]+(?: [a-z0-9]+){0,2}")) }));
}
/** Tin của lớp là câu nhắc mẫu nào: {k: "new"} · {k: "group"} · {i, ds} (câu số i của các dãy ds) · null. */
export function nhanMau(txt) {
  const p = phang(txt); if (p.length < 20) return null;
  if (RE_NEW.test(p)) return { k: "new" };
  if (RE_GROUP.test(p)) return { k: "group" };
  if (!MAU) docMau();
  let k = MAU.filter((m) => p.startsWith(m.dau)); if (!k.length) k = MAU_DOI.filter((m) => m.re.test(p)); if (!k.length) return null;
  return { i: k[0].i, ds: [...new Set(k.map((m) => m.s))] };
}

const ms = (utc) => Date.parse(String(utc).replace(/(\.\d+)?Z?$/, "Z"));
/** Gom mốc của thang từ TRỌN lịch sử một hội thoại (list của server/pancake.mjs layTinNhan). Chỉ giữ ngày và số câu, không giữ chữ. */
export function gomThang(list, luc = Date.now()) {
  const o = { luc, te: 0 }; // 19/12: te = lần cuối gửi câu chỉ dãy te mới có (0 = chưa từng), dấu hiệu trẻ em (lib/xung-ho.mjs coDauHieuTre)
  for (const m of list || []) {
    const t = ms(m.utc); if (!(t > 0)) continue;
    if (m.vai === "hv") { if (m.clip && t > (o.clip || 0)) o.clip = t; continue; }
    const k = nhanMau(m.text); if (!k) continue;
    if (k.k) { const f = k.k === "new" ? "nw" : "gr"; if (t > (o[f] || 0)) o[f] = t; }
    else { if (t > (o.nh?.ms || 0)) o.nh = { ms: t, i: k.i, ds: k.ds }; if (k.ds.length === 1 && k.ds[0] === "te" && t > o.te) o.te = t; }
  }
  return o;
}

/** Máy quét thường chỉ đọc 2–4 trang tin. Người chưa thấy câu số nào (hoặc mới thấy câu 1) ⇒ phải đọc trọn lịch sử một lần mới biết đang ở bậc nào. */
export const canDocThang = (o, t) => !!o && ((!o.tron && !(t && t.luc >= (o.t ?? o.doc ?? 0)) && (o.nh ? o.nh.i === 1 : !o.gc))
  || (o.xh === "con" && t?.te === undefined)); // 19/12: người xưng "con" phải biết đã từng nhận câu te chưa ⇒ đọc trọn một lần

/** Hội thoại có tin mới hơn lần đọc cuối (lượt đọc trước hỏng, hoặc lúc đó chưa mang tag) ⇒ đọc lại. capNhat = {conv: ms Pancake ghi có thay đổi}. */
export const canDocLai = (hoi, capNhat) => Object.keys(capNhat || {}).filter((c) => hoi[c]?.luc && capNhat[c] > hoi[c].luc);

const NGHI_LAU = 180 * 864e5;
export const CAU_CUOI = 34; // 19/12 thầy duyệt: sau câu 34 là câu 2
export const NGHI_HOC_LAI = 365; // ngày
/**
 * 19/12 thầy (câu 11): khoá đang học BẮT ĐẦU sau lần nhắc cuối hơn 1 năm ⇒ khoá mới ⇒ thang bắt đầu lại (/new hoặc /group).
 * Khoá bắt đầu trước lần nhắc cuối (mở lại khoá cũ, vd sau bảo lưu) ⇒ đi tiếp. nhacCuoi, batDau: số ngày.
 */
export const batDauLaiSauNghi = (nhacCuoi, batDau) => nhacCuoi != null && batDau != null && batDau - nhacCuoi > NGHI_HOC_LAI;
/**
 * Đang ở bậc nào. mau = câu số gần nhất {ms, i}; nw / gr / clip = lần cuối nhận /new, nhận /group, gửi bài (ms, 0 = chưa thấy).
 * Người nghỉ từ nửa năm rồi được CSKH bắt đầu lại bằng /new hoặc /group ⇒ đếm thang từ lần đó (CSKH tháng 6–11/2026: 12/12 ca).
 * Còn /group gửi xen giữa chừng thì số câu vẫn đi tiếp.
 */
export function bacThang({ mau = null, nw = 0, gr = 0, clip = 0 }) {
  const lai = mau && Math.max(nw, gr) - mau.ms >= NGHI_LAU, sau = (t) => t > (lai ? mau.ms : 0);
  return { so: mau && !lai ? mau.i : null, nw: sau(nw), gr: sau(gr), clip: sau(clip) };
}

/**
 * Câu kế tiếp. `so` = số câu nhắc gần nhất (null = chưa có câu số nào); nw / gr / clip = đã từng nhận /new, /group, đã từng gửi bài.
 * Trả { k: "new" | "group" | "", i, vi } — vi = một dòng "vì sao câu này" cho CSKH.
 */
export function cauKe({ so = null, nw = false, gr = false, clip = false, truoc = "" }) {
  const G = (lan) => ({ k: "group", i: 1, vi: clip ? "Đã gửi bài · chưa nhận /group" : `Chưa gửi bài · lần ${lan}` });
  if (so >= 2) return { k: "", i: so >= CAU_CUOI ? 2 : so + 1, vi: `Lần trước ${truoc || "câu " + so}` };
  if (gr) return { k: "", i: 2, vi: "Đã nhận /group" };
  if (so === 1) return G(3);
  if (clip) return G(1);
  if (nw) return { k: "", i: 1, vi: "Chưa gửi bài · lần 2" };
  return { k: "new", i: 1, vi: "Chưa gửi bài · lần 1" };
}
