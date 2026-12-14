// 15/12 thầy: phân công GV ngay trong Trợ lý, thành checklist của mỗi ca, thay tag và bot. File này giữ SỔ GIAO VIỆC và phần việc của màn hình.
// Luật ai làm gì trước nằm ở khung-phan-cong.mjs (khung của Dũng). Đổi luật thì đổi file đó, không sửa ở đây.
//
// KHÔNG TRÙNG: sổ xếp theo mã hội thoại, mỗi hội thoại một dòng, mỗi dòng một người giữ. Không có cách nào ghi hai người cho một học viên.
// Nguồn: bo-dem.json (máy quét Pancake mỗi 2 phút) + lịch trực (app Hồ sơ) + lời nhờ của Sales, CSKH, Quản lý. CHỈ ĐỌC Pancake, không gửi, không gắn tag.
// Tick: máy thấy GV trả lời trên Pancake. Không ai tự tick được.
// Chế độ (data-private/checklist/che-do.json): "thu" = chỉ Quản lý thấy, chưa giao ai thật; "that" + danh sách gv = những người đó dùng thật.
//   Bot Zalo còn giao cho ai thì KHÔNG được đưa người đó vào "that".
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import * as K from "./khung-phan-cong.mjs";

const duong = (f) => fileURLToPath(new URL("../data-private/" + f, import.meta.url));
const F_SO = duong("checklist/so.json"), F_CHE = duong("checklist/che-do.json"), F_DEM = duong("nhac-tra-bai/bo-dem.json");
const F_NOI = duong("ho-so-hoc-vien/noi-pancake.json"), F_THE = duong("ho-so-hoc-vien/the-hoc-vien.json");
const PHUT = 60e3, GIO = 3600e3, NGAY = 864e5, CONV = /^\d+_\d+$/;
const doc = (f, mac) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return mac; } };
const ghi = (f, o) => { fs.mkdirSync(duong("checklist"), { recursive: true }); fs.writeFileSync(f + ".tam", JSON.stringify(o)); fs.renameSync(f + ".tam", f); };
const chuoi = (s, n = 300) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

let so = null, dangChay = null, lanChay = 0, lau = [], truc = { ds: [], luc: 0, loi: null, nguon: null }, hong = 0;
const moSo = () => (so ??= { viec: {}, xong: [], ...doc(F_SO, {}) });
const luu = () => ghi(F_SO, so);
export const cheDo = () => ({ che: "thu", gv: [], dung: null, ...doc(F_CHE, {}) });
const ls = (v, ai, viec, them = "") => { (v.ls ??= []).push({ luc: Date.now(), ai, viec, ...(them && { them }) }); if (v.ls.length > 40) v.ls.splice(0, v.ls.length - 40);
  // Nhật ký từng ngày, để đối chiếu với bot và để Quản lý tra lại. Nằm trong data-private, không lên git.
  try { const t = new Date(Date.now() + 7 * GIO).toISOString(); fs.mkdirSync(duong("checklist"), { recursive: true }); fs.appendFileSync(duong(`checklist/nhat-ky-${t.slice(0, 10)}.jsonl`), JSON.stringify({ gio: t.slice(11, 19), conv: v.conv, ma: v.ma || null, loai: v.loai, tu: v.tu, ai, viec, them }) + "\n"); } catch {} };

// ---------------------------------------------------------------- tên trên Pancake → nhân sự
const chu = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().split(/\s+/).filter(Boolean);
const TEN_KHAC = { "thu nguyen": "Minh Thư" }; // tài khoản Pancake đặt khác tên trong danh sách nhân sự
export function laAi(tenPancake, ds) {
  const t = chu(tenPancake), khac = TEN_KHAC[t.join(" ")];
  return ds.find((p) => (khac ? p.ten === khac : p.vai === "gv" && chu(p.ten).every((x) => t.includes(x)))) || null;
}

// ---------------------------------------------------------------- nguồn
/** Học viên đang chờ từ lúc nào, gửi những gì (chỉ tính sau `moc`). ev: sự kiện của bộ đệm. Câu nhắc mẫu và tin CSKH không tính là đã trả lời. */
export function dangCho(ev, moc = 0) {
  const x = [...(ev || [])].sort((a, b) => b.ms - a.ms), k = []; let tu = 0, gv = 0;
  for (const e of x) { if (e.ms <= moc) break; if (e.ai === "gv" && e.k !== "mau") { gv = e.ms; break; } if (e.ai === "hv") { tu = e.ms; k.push(e.k); } }
  return { tu, k, gv };
}
function hocVien() {
  const noi = doc(F_NOI, {}), the = doc(F_THE, {}).the || {}, T = Math.floor((Date.now() + 7 * GIO) / NGAY), ra = {};
  for (const [ma, x] of Object.entries(the)) {
    const n = noi[ma]; if (!n || n.page !== "LON" || x.sd == null || x.sd > T || T > x.ed) continue;
    if ((x.bl || []).some(([s, e]) => s <= T && T < e)) continue; // đang bảo lưu
    (ra[n.conv] ??= { ma, phuTrach: x.gvpt || null }); // gvpt: GV phụ trách, sẽ có khi sản phẩm mới chạy
  }
  return ra;
}

// ---------------------------------------------------------------- một vòng cập nhật
/** d: { truc(): {ds,nguon}, nhanSu(): [], tinMoi(conv): [{ms, gv, nguoi}] , log } */
export function capNhat(d, ep = false) {
  if (dangChay) return dangChay;
  if (!ep && Date.now() - lanChay < 10e3) return Promise.resolve();
  return (dangChay = vong(d).finally(() => { dangChay = null; lanChay = Date.now(); }));
}
async function vong(d) {
  const S = moSo(), dem = doc(F_DEM, {}), HV = hocVien();
  const t = await d.truc().catch(() => null);
  if (t?.ds) truc = { ds: t.ds.map((x) => ({ ...x, tu: Date.parse(x.tu + "+07:00"), den: Date.parse(x.den + "+07:00") })), luc: Date.now(), nguon: t.nguon, loi: null };
  else truc.loi = "Chưa hỏi được lịch trực";
  const ns = (await d.nhanSu()) || [];

  // 1) ai vừa được trả lời: đọc tên người trả lời (chỉ những hội thoại đang có trong sổ)
  const traLoi = {};
  for (const v of Object.values(S.viec)) {
    if (["xong", "khong"].includes(v.tt)) continue;
    const c = dangCho(dem.hoi?.[v.conv]?.ev), theoDoi = v.tay && !HV[v.conv];
    if (!theoDoi && !(c.gv > v.tu)) continue;
    if (Date.now() - (v.docLuc || 0) < 45e3) continue; v.docLuc = Date.now();
    const tin = await d.tinMoi(v.conv).catch(() => null);
    if (!tin) { v.docHong = (v.docHong || 0) + 1; if (v.docHong < 3 || theoDoi) continue; } else v.docHong = 0;
    const sau = (tin || []).filter((m) => m.gv && m.ms > v.tu);
    if (tin && !sau.length) continue;
    const ai = sau.map((m) => ({ m, p: laAi(m.nguoi, ns) })).filter((x) => x.p).at(-1);
    traLoi[v.conv] = { luc: sau.at(-1)?.ms || c.gv, ai: ai?.p || null, nguoi: ai?.p.ten || sau.at(-1)?.nguoi || null };
  }

  const now = Date.now(), che = cheDo();
  const CN = "Máy";
  for (const [conv, r] of Object.entries(traLoi)) {
    const v = S.viec[conv];
    if (!v || ["xong", "khong"].includes(v.tt) || r.luc <= v.tu || now - r.luc < K.YEN) continue;
    ls(v, CN, "thấy đã trả lời", r.nguoi || "");
    if (r.ai) S.xong.push({ conv, ten: v.ten, ma: v.ma || null, loai: v.loai, id: r.ai.id, luc: r.luc });
    Object.assign(v, { tt: "xong", xong: { luc: r.luc, id: r.ai?.id || null, ten: r.nguoi }, nguoiCu: r.ai?.id || v.nguoiCu || null });
    delete v.giu; delete v.chuyen; delete v.tay; delete v.tranh; delete v.gap;
  }
  S.xong = S.xong.filter((x) => now - x.luc < 2 * NGAY);

  // 2) việc mới từ Pancake
  lau = [];
  for (const [conv, h] of Object.entries(HV)) {
    const o = dem.hoi?.[conv], v = S.viec[conv], het = v && ["xong", "khong"].includes(v.tt);
    const c = dangCho(o?.ev, het ? (v.xong || v.khong).luc : 0), loai = c.tu && K.phanLoai(c.k);
    if (!loai) continue;
    if (!v && now - c.tu > K.QUA_LAU) { lau.push({ conv, ten: o.ten || h.ma, ma: h.ma, tu: c.tu }); continue; }
    if (!v || het) S.viec[conv] = { conv, ten: o.ten || h.ma, ma: h.ma, loai, tu: c.tu, phuTrach: h.phuTrach, nguoiCu: v?.nguoiCu || null, tt: "cho", ls: v?.ls || [] };
    else { Object.assign(v, { ma: h.ma, ten: o.ten || v.ten, phuTrach: h.phuTrach }); if (v.loai !== "check" && loai === "sua-bai") v.loai = loai; }
  }
  // Học viên không còn chờ nữa (xin nghỉ, hết khoá, đang bảo lưu…): rút khỏi sổ, trừ lời nhờ của người.
  for (const v of Object.values(S.viec)) if (["cho", "giu"].includes(v.tt) && !v.tay && !HV[v.conv]) delete S.viec[v.conv];
  for (const v of Object.values(S.viec)) if (["xong", "khong"].includes(v.tt) && now - (v.xong || v.khong).luc > 2 * NGAY) delete S.viec[v.conv];

  // 3) hết ca, quá hạn
  const gvs = Object.fromEntries(truc.ds.filter((g) => g.tu <= now && now < g.den).map((g) => [g.id, g]));
  for (const v of Object.values(S.viec)) {
    if (v.tt !== "giu") continue;
    if (!gvs[v.giu.id] && v.giu.hoi) { v.tt = "ql"; v.chuyen = v.giu.hoi; delete v.giu; continue; } // hết ca mà câu hỏi chưa ai đáp: Quản lý giữ
    if (!gvs[v.giu.id]) { ls(v, CN, "hết ca, trả lại hàng chờ", v.giu.ten); traLai(v); continue; }
    if (v.giu.hoi || now < v.giu.han) continue;
    if (K.quaHan(v) === "them") { v.giu.them = true; v.giu.han = now + K.HAN; ls(v, CN, "quá hạn, giữ thêm một lượt", v.giu.ten); }
    else { const id = v.giu.id; ls(v, CN, "quá hạn, chuyển người", v.giu.ten); traLai(v); v.tranh = [id]; }
  }
  // 4) giao
  const cu = !dem.lanCuoi || now / 1000 - dem.lanCuoi > 900; hong = cu ? 1 : 0;
  if (!che.dung && !cu && !truc.loi) giao(S, gvs, now);
  luu();
}
const traLai = (v) => { v.nguoiCu = v.nguoiCu || v.giu?.id || null; v.tt = "cho"; delete v.giu; };
const wu = (v) => K.LOAI[v.loai]?.wu ?? 0.3;
const dangGiu = (S, id) => Object.values(S.viec).filter((v) => v.tt === "giu" && v.giu.id === id);
const nang = (S, id) => dangGiu(S, id).filter((v) => !v.giu.hoi).reduce((s, v) => s + wu(v), 0);

function ungVien(v, gvs, now, S) {
  const coCheck = Object.values(gvs).some((g) => g.check);
  const ds = Object.values(gvs).map((g) => ({ ...g, check: coCheck ? g.check : g.quyenCheck, giu: nang(S, g.id), suc: K.sucChua(g, now) }));
  let hop = ds.filter((g) => K.duocNhan(v, g));
  if (!hop.length && v.tranh) hop = ds.filter((g) => K.duocNhan({ ...v, tranh: [] }, g)); // chỉ còn đúng người vừa để quá hạn
  return hop;
}
function giao(S, gvs, now) {
  const cho = () => Object.values(S.viec).filter((v) => v.tt === "cho");
  const giaoCho = (v, g) => { v.tt = "giu"; v.giu = { id: g.id, ten: g.ten, luc: now, han: Math.min(now + K.HAN, g.den) }; ls(v, "Máy", "giao", g.ten); };
  // Ca gấp mà ai cũng kín: trả lại ca nhẹ nhất CHƯA MỞ của một người, lấy chỗ cho ca gấp. Không tính là bỏ.
  for (const v of cho().filter((x) => x.gap).sort((a, b) => a.tu - b.tu)) {
    const hop = ungVien(v, gvs, now, S).filter((g) => g.suc > 0); if (!hop.length) continue;
    const g = K.chonNguoi(v, hop.some((x) => x.giu + wu(v) <= x.suc + 0.01) ? hop.filter((x) => x.giu + wu(v) <= x.suc + 0.01) : hop);
    while (nang(S, g.id) + wu(v) > g.suc + 0.01) {
      const bo = dangGiu(S, g.id).filter((x) => !x.gap && !x.giu.mo && !x.giu.hoi).sort((a, b) => K.soSanh(b, a, g, now))[0]; if (!bo) break;
      ls(bo, "Máy", "nhường chỗ ca gấp", g.ten); traLai(bo);
    }
    if (nang(S, g.id) + wu(v) <= g.suc + 0.01) giaoCho(v, g);
  }
  // Mỗi vòng, người đang giữ ít nhất chọn việc đầu hàng của mình. Giao xong là ra khỏi hàng chờ nên không ai lấy trùng.
  for (let con = true; con; ) {
    con = false;
    for (const g of Object.values(gvs).sort((a, b) => nang(S, a.id) - nang(S, b.id))) {
      const v = cho().filter((x) => { const me = ungVien(x, gvs, now, S).find((y) => y.id === g.id); return me && me.giu + wu(x) <= me.suc + 0.01; }).sort((a, b) => K.soSanh(a, b, g, now))[0];
      if (!v) continue;
      const trong = ungVien(v, gvs, now, S).filter((x) => x.giu + wu(v) <= x.suc + 0.01);
      giaoCho(v, K.chonNguoi(v, trong)); con = true;
    }
  }
}
/** Phần "Kế tiếp": chia thử hàng chờ cho mọi người đang trực, mỗi việc chỉ hiện ở một người. Chỉ để xem trước. */
export function keTiep(S, gvs, now, moi = 3) {
  const ra = Object.fromEntries(Object.keys(gvs).map((id) => [id, []])), con = Object.values(S.viec).filter((v) => v.tt === "cho");
  for (let i = 0; i < moi; i++) for (const g of Object.values(gvs).sort((a, b) => a.id.localeCompare(b.id))) {
    const v = con.filter((x) => ungVien(x, gvs, now, S).some((y) => y.id === g.id)).sort((a, b) => K.soSanh(a, b, g, now))[0]; if (!v) continue;
    ra[g.id].push(v); con.splice(con.indexOf(v), 1);
  }
  return ra;
}

// ---------------------------------------------------------------- cho màn hình
const gon = (v, gv, now) => ({ conv: v.conv, ten: v.ten, ma: v.ma || null, loai: K.LOAI[v.loai]?.ten || v.loai, nhom: K.nhom(v, gv, now).ma, tu: v.tu, han: v.giu?.han || null, hoi: !!v.giu?.hoi, ghi: v.tay ? `${v.tay.ai} nhờ${v.tay.ghi ? ": " + v.tay.ghi : ""}` : "" });
const gonChuyen = (v) => ({ conv: v.conv, ten: v.ten, ma: v.ma || null, loai: K.LOAI[v.loai]?.ten || v.loai, tu: v.tu, kieu: v.tt === "giu" ? "hoi" : v.tt, ai: (v.giu?.hoi || v.chuyen).ai, luc: (v.giu?.hoi || v.chuyen).luc, ghi: (v.giu?.hoi || v.chuyen).ghi });
export function xem(b, ai) {
  const S = moSo(), now = Date.now(), che = cheDo(), ql = ai.vai === "ql", that = che.che === "that";
  if (!ql && !that) return { an: true };
  if (ai.vai === "gv" && !che.gv.includes(ai.id)) return { an: true };
  const ra = { thu: !that, dung: che.dung, cu: !!hong, loi: truc.loi };
  const moi = CONV.test(b.conv || "") ? S.viec[b.conv] : null;
  if (moi) ra.moi = { tt: moi.tt, id: moi.giu?.id || null, ten: moi.giu?.ten || null, han: moi.giu?.han || null };
  if (ai.vai === "sales" || ai.vai === "cskh") { ra.chuyen = ai.vai === "sales" ? Object.values(S.viec).filter((v) => v.tt === "sales").map(gonChuyen) : []; return ra; }
  const gvs = Object.fromEntries(truc.ds.filter((g) => g.tu <= now && now < g.den).map((g) => [g.id, g]));
  if (ql) {
    ra.gvs = Object.values(gvs).map((g) => ({ id: g.id, ten: g.ten }));
    ra.chuyen = Object.values(S.viec).filter((v) => v.tt === "ql" || v.tt === "sales" || v.giu?.hoi).map(gonChuyen).sort((a, b) => a.luc - b.luc);
    ra.cho = Object.values(S.viec).filter((v) => v.tt === "cho").length;
    ra.lau = [...lau].sort((a, b) => b.tu - a.tu);
  }
  const g = gvs[ql ? b.gv || ra.gvs[0]?.id : ai.id];
  if (!g) return { ...ra, ca: null };
  ra.ca = { id: g.id, ten: g.ten, tu: g.tu, den: g.den, dich: Math.round(((g.den - g.tu) / GIO) * K.WU_MOI_GIO) };
  ra.giu = dangGiu(S, g.id).sort((a, c) => K.soSanh(a, c, g, now)).map((v) => gon(v, g, now));
  ra.ke = keTiep(S, gvs, now)[g.id].map((v) => gon(v, g, now));
  // Một học viên nhắn qua nhắn lại trong ca chỉ tính một lần cho mỗi loại việc.
  const xong = [...new Map(S.xong.filter((x) => x.id === g.id && x.luc >= g.tu).sort((a, c) => a.luc - c.luc).map((x) => [x.conv + x.loai, x])).values()].reverse();
  ra.xong = xong.map((x) => ({ conv: x.conv, ten: x.ten, ma: x.ma, loai: K.LOAI[x.loai]?.ten || x.loai, luc: x.luc }));
  ra.ca.wu = Math.round(xong.reduce((s, v) => s + wu(v), 0) * 10) / 10;
  return ra;
}

const CHUYEN = { hoi: "hỏi ý, vẫn giữ ca", ql: "chuyển Quản lý", sales: "chuyển Sales", khong: "không cần trả lời" };
/** GV không làm được ca đang giữ. Lý do luôn bắt buộc, Quản lý xem được. */
export function thoat(b, ai) {
  const v = moSo().viec[b.conv], ghiChu = chuoi(b.ghi);
  if (!CHUYEN[b.kieu]) return { loi: "Chưa chọn cách xử lý" };
  if (!v || v.tt !== "giu" || (ai.vai !== "ql" && v.giu.id !== ai.id)) return { loi: "Ca này không còn trong danh sách của bạn" };
  if (ghiChu.length < 3) return { loi: "Ghi lý do ngắn" };
  const x = { ai: v.giu.ten, id: v.giu.id, luc: Date.now(), ghi: ghiChu };
  ls(v, ai.ten, CHUYEN[b.kieu], ghiChu);
  if (b.kieu === "hoi") v.giu.hoi = x;
  else if (b.kieu === "khong") { v.tt = "khong"; v.khong = x; delete v.giu; delete v.tay; }
  else { v.tt = b.kieu; v.chuyen = x; delete v.giu; }
  luu(); return { ok: true };
}
/** Quản lý / Sales nhận ca GV chuyển: "tra" = trả lại cho GV kèm lời dặn, "xong" = đã lo xong. */
export function nhan(b, ai) {
  const v = moSo().viec[b.conv], duoc = v && (ai.vai === "ql" ? v.tt === "ql" || v.tt === "sales" || v.giu?.hoi : ai.vai === "sales" && v.tt === "sales");
  if (!duoc) return { loi: "Ca này đã được xử lý" };
  const ghiChu = chuoi(b.ghi);
  ls(v, ai.ten, b.kq === "tra" ? "trả lại GV" : "đã xử lý", ghiChu);
  if (b.kq !== "tra") { v.tt = "khong"; v.khong = { ai: ai.ten, luc: Date.now(), ghi: ghiChu || "đã xử lý" }; delete v.giu; delete v.chuyen; delete v.tay; }
  else {
    if (ghiChu) v.tay = { ai: ai.ten, luc: Date.now(), ghi: ghiChu };
    if (v.giu) { delete v.giu.hoi; v.giu.han = Date.now() + K.HAN; } else { v.nguoiCu = v.chuyen.id; v.tt = "cho"; delete v.chuyen; }
  }
  luu(); return { ok: true };
}
/** Sales, CSKH, Quản lý nhờ GV: check trình độ, hoặc một ca gấp. Ca đang có người giữ thì vẫn của người đó, chỉ lên gấp. */
export function nho(b, ai, d) {
  if (!CONV.test(b.conv || "") || (d?.pageLon && !d.pageLon(b.conv))) return { loi: "Chỉ nhờ được với hội thoại ở Page lớn" };
  if (!["check", "gap"].includes(b.viec)) return { loi: "Chưa chọn việc cần nhờ" };
  const S = moSo(), now = Date.now(), tay = { ai: ai.ten, luc: now, ghi: chuoi(b.ghi) }; let v = S.viec[b.conv];
  if (!v || ["xong", "khong"].includes(v.tt)) v = S.viec[b.conv] = { conv: b.conv, ten: chuoi(b.ten, 80) || "Học viên", ma: v?.ma || null, loai: b.viec === "check" ? "check" : "xu-ly", tu: now, nguoiCu: v?.nguoiCu || null, tt: "cho", ls: v?.ls || [] };
  else if (["ql", "sales"].includes(v.tt)) { v.tt = "cho"; delete v.chuyen; }
  else if (b.viec === "check" && v.tt === "cho") v.loai = "check";
  v.tay = tay; if (b.viec === "gap") v.gap = true;
  ls(v, ai.ten, b.viec === "check" ? "nhờ check trình độ" : "nhờ gấp", tay.ghi);
  luu(); return { ok: true, dangGiu: v.giu?.ten || null };
}
export function mo(b, ai) { const v = moSo().viec[b.conv]; if (v?.tt === "giu" && (v.giu.id === ai.id)) { v.giu.mo ??= Date.now(); luu(); } return { ok: true }; }
export function dung(b, ai) { const c = cheDo(); c.dung = b.dung ? { ai: ai.ten, luc: Date.now() } : null; ghi(F_CHE, c); return { ok: true }; }

/** Một cửa cho /api/checklist/*. Trả [mã, nội dung]. */
export async function xuLy(viec, b, ai, d) {
  if (!ai) return [401, { loi: "Đăng nhập Trợ lý trước" }];
  if (viec === "xem") { if (cheDo().che === "that" || ai.vai === "ql") { const c = capNhat(d).catch((e) => d.log?.("checklist: lỗi " + String(e.message || e).slice(0, 80))); if (!lanChay) await c; } return [200, xem(b, ai)]; }
  const quyen = { thoat: ["gv", "ql"], mo: ["gv", "ql"], nhan: ["ql", "sales"], nho: ["sales", "cskh", "ql"], dung: ["ql"] }[viec];
  if (!quyen) return [404, { loi: "Không có việc này" }];
  if (!quyen.includes(ai.vai) || (ai.vai !== "ql" && cheDo().che !== "that")) return [403, { loi: "Bạn chưa dùng được phần này" }];
  if (dangChay) await dangChay;
  const r = { thoat, mo, nhan, nho, dung }[viec](b, ai, d);
  if (r.ok && viec !== "mo") { d.log?.(`checklist: ${ai.ten} ${viec} ${b.kieu || b.kq || b.viec || ""}`); await capNhat(d, true); }
  return [r.loi ? 400 : 200, r];
}
