// 17/12 thầy: kích hoạt khoá học CHƯA KÍCH HOẠT ngay trong khung Trợ lý (GV, CSKH, Sales, Quản lý).
// Máy chủ này chỉ làm cầu nối an toàn giữa tiện ích và app Hồ sơ (/api/tro-ly/kich-hoat/*).
// Mọi luật hạn kích hoạt 6 tháng, trùng khoá và ngày hết hạn đều do app Hồ sơ tính (single source of truth).
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "../lib/ai.mjs";
import { boDauKichHoat, ghiDauKichHoat } from "../lib/dau-kich-hoat.mjs"; // SỞ Y TẾ 17/12: Việc hôm nay của CSKH bỏ dòng "Nhắc kích hoạt" ngay

const P_KHOA = fileURLToPath(new URL("../data-private/tro-ly/khoa-ho-so-app.txt", import.meta.url));
const APP = () => (globalThis.__HO_SO_APP || env.HO_SO_APP_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const goiFetch = (...a) => (globalThis.__APP_FETCH || fetch)(...a);
const CONV = /^\d+_\d+$/, NGAY = /^\d{4}-\d{2}-\d{2}$/;
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const cauLoi = (r, mac) => {
  const d = r?.b?.detail;
  return d === "Not Found" || d === "Method Not Allowed"
    ? "Web Hồ sơ chưa mở đường kích hoạt khoá cho Trợ lý. Khởi động lại web Hồ sơ."
    : typeof d === "string"
      ? d
      : mac;
};
class Loi extends Error {}
const can = (r, mac) => { if (!r.ok) throw new Loi(cauLoi(r, mac)); return r.b; };

async function app(ai, duong, body) {
  let khoa = ""; try { khoa = fs.readFileSync(P_KHOA, "utf8").trim(); } catch {}
  if (!khoa) throw new Loi("Máy chủ Trợ lý chưa có khoá nối app Hồ sơ");
  const r = await goiFetch(APP() + "/api/tro-ly/kich-hoat/" + duong, {
    method: "POST",
    headers: { "content-type": "application/json", "x-tro-ly-khoa": khoa, "x-tro-ly-nguoi": String(ai.id) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20e3),
  }).catch(() => null);
  if (!r) throw new Loi("Web Hồ sơ chưa trả lời. Thử lại sau ít phút.");
  return { ok: r.ok, status: r.status, b: await r.json().catch(() => ({})) };
}

async function hoiThoai(conv, ai, maCua) {
  const ma = (await Promise.resolve(maCua(conv)).catch(() => [])) || [];
  return can(await app(ai, "hoi-thoai", { conv, ma }), "Web Hồ sơ chưa tìm được học viên");
}

const khoaRa = (k) => ({
  id: k.id,
  sid: k.studentId,
  ma: k.ma,
  ten: k.ten,
  goi: k.goi,
  khoa: k.khoa || "",
  trangThai: k.trangThai,
  chuaKichHoat: !!k.chuaKichHoat,
  choPhepBaoLuu: k.choPhepBaoLuu !== false,
  xung: k.xungHo || "",
  rd: k.ngayDangKy || null,
  bd: k.batDau || null,
  het: k.ketThuc || null,
  hanKh: k.hanKichHoat || null,
  hanKhChu: k.hanKichHoatChu || "",
  tuChu: k.tuChu || "",
  deXuatNgay: k.deXuatNgay || null,
  // 18/12 thầy: "khoá quá 6 tháng chưa học thì chuyển sang 'Hết hạn kích hoạt', chỉ Quản lý mở lại được kèm lý do"
  hetHanKh: !!k.hetHanKichHoat,
  moLai: moLaiRa(k.moLai),
});
// Quản lý đã mở lại trên web: {ngay, ai, lyDo, han} (dạng SỞ XÂY DỰNG 18/12); thiếu thì null
const moLaiRa = (m) => (m && typeof m === "object" ? { ngay: m.ngay || null, ai: m.ai || "", lyDo: m.lyDo || "", han: m.han || null } : null);

export async function xem(b, ai, maCua = async () => []) {
  const conv = String(b?.conv || "");
  if (!CONV.test(conv)) return { loi: "Hội thoại này chưa hỗ trợ kích hoạt khoá" };
  const a = await hoiThoai(conv, ai, maCua);
  const khoa = (a.khoa || []).map(khoaRa);
  return { ngay: a.homNay || homNay(), khoa };
}

export async function thu(b, ai) {
  const eid = Number(b?.khoa);
  if (!eid) return { loi: "Chưa chọn khoá" };
  const sd = NGAY.test(b?.sd) ? b.sd : null;
  const k = can(await app(ai, `ho-so/${eid}/kiem`, { sd }), "Web Hồ sơ chưa tính được");
  return {
    loi: k.error || null,
    daKichHoat: !!k.daKichHoat,
    // 18/12: quá hạn thì web trả `error` (câu chặn nguyên văn), không còn cho qua bằng lý do
    hetHanKh: !!k.hetHanKichHoat,
    moLai: moLaiRa(k.moLai),
    canhBao: k.warnings || [],
    bd: k.batDau || null,
    bdChu: k.batDauChu || "",
    het: k.ketThuc || null,
    hetChu: k.ketThucChu || "",
    soNgay: k.soNgayHoc ?? null,
    hanKh: k.hanKichHoat || null,
    hanKhChu: k.hanKichHoatChu || "",
    tuChu: k.tuChu || "",
    goi: k.goi || "",
    choPhepBaoLuu: k.choPhepBaoLuu !== false,
    xung: k.xungHo || "",
    ma: k.ma || "",
  };
}

const dangGhi = new Map();
function motLan(eid, dau, f) {
  const c = dangGhi.get(eid);
  if (c) return c.dau === dau ? c.p : Promise.resolve({ loi: "Đang lưu một thay đổi khác của học viên này. Đợi vài giây." });
  const p = f().finally(() => dangGhi.delete(eid));
  dangGhi.set(eid, { dau, p });
  return p;
}

const VUA_LAM_MS = 2 * 60e3;
const vuaLam = new Map();
const khoaVuaLam = (ai, eid) => `${ai.id}|${eid}`;
function ghiVuaLam(ai, eid, sd) {
  for (const [k, v] of vuaLam) if (Date.now() - v.luc > VUA_LAM_MS) vuaLam.delete(k);
  vuaLam.set(khoaVuaLam(ai, eid), { luc: Date.now(), sd });
}
function layVuaLam(ai, eid) {
  const k = khoaVuaLam(ai, eid), v = vuaLam.get(k);
  if (!v || Date.now() - v.luc > VUA_LAM_MS) return null;
  vuaLam.delete(k);
  return v;
}

const KHAC_NGUOI = "Khoá này không phải của hội thoại đang mở. Chưa lưu gì. Bấm Tải lại.";
const CHUA_RO = "Web Hồ sơ chưa trả lời nên chưa biết đã lưu chưa. Bấm Tải lại để xem rồi hãy làm tiếp.";
const goiGhi = (ai, ...a) => app(ai, ...a).then((r) => (r.status >= 500 ? null : r), () => null);

async function dungNguoi(b, ai, maCua) {
  const conv = String(b?.conv || ""), eid = Number(b?.khoa);
  if (!CONV.test(conv) || !eid) throw new Loi(KHAC_NGUOI);
  const h = ((await hoiThoai(conv, ai, maCua)).khoa || []).map(khoaRa).find((k) => k.id === eid);
  if (!h) throw new Loi(KHAC_NGUOI);
  return h;
}

export function chot(b, ai, maCua = async () => [], log = () => {}) {
  const eid = Number(b?.khoa), sd = NGAY.test(b?.sd) ? b.sd : "", lyDo = String(b?.lyDo || "").trim().slice(0, 300);
  if (!eid) return Promise.resolve({ loi: "Chưa chọn khoá" });
  if (!sd) return Promise.resolve({ loi: "Chọn ngày bắt đầu hợp lệ (dd/mm/yyyy)." });
  return motLan(eid, `chot|${b?.conv}|${sd}`, async () => {
    const h = await dungNguoi(b, ai, maCua);
    if (!h.chuaKichHoat) {
      if (h.bd === sd) {
        ghiDauKichHoat(h.ma, h.bd, h.het, ai.id);
        return { ok: true, daCo: true, ma: h.ma, goi: h.goi, choPhepBaoLuu: h.choPhepBaoLuu, xung: h.xung, bd: h.bd, het: h.het };
      }
      return { loi: `Khoá ${h.ma} đã kích hoạt từ ${h.bd}.` };
    }
    const r = await goiGhi(ai, `ho-so/${eid}/chot`, { sd, reason: lyDo });
    if (r?.ok) {
      log(`kích hoạt khoá trong Trợ lý: ${ai.ten} kích hoạt ${h.ma} từ ${r.b.batDauChu} → ${r.b.ketThucChu}`);
      ghiVuaLam(ai, eid, sd);
      ghiDauKichHoat(r.b.ma || h.ma, r.b.batDau || sd, r.b.ketThuc || null, ai.id);
      return {
        ok: true,
        id: eid,
        ma: r.b.ma || h.ma,
        goi: r.b.goi || h.goi,
        choPhepBaoLuu: r.b.choPhepBaoLuu !== false,
        xung: r.b.xungHo || h.xung || "",
        bd: r.b.batDau,
        bdChu: r.b.batDauChu,
        het: r.b.ketThuc,
        hetChu: r.b.ketThucChu,
        soNgay: r.b.soNgayHoc ?? null,
      };
    }
    if (r) return { loi: cauLoi(r, "Web Hồ sơ không kích hoạt được") };
    // Mất kết nối giữa chừng: đọc lại xem đã lưu chưa
    const lai = await dungNguoi(b, ai, maCua).catch(() => null);
    if (lai && lai.bd === sd) {
      ghiVuaLam(ai, eid, sd);
      ghiDauKichHoat(lai.ma, lai.bd, lai.het, ai.id);
      return { ok: true, daCo: true, id: eid, ma: lai.ma, goi: lai.goi, choPhepBaoLuu: lai.choPhepBaoLuu, xung: lai.xung, bd: lai.bd, het: lai.het };
    }
    return { loi: CHUA_RO };
  });
}

export function hoanTac(b, ai, maCua = async () => [], log = () => {}) {
  const eid = Number(b?.khoa);
  if (!eid) return Promise.resolve({ loi: "Chưa chọn khoá" });
  return motLan(eid, `huy|${b?.conv}|${eid}`, async () => {
    const h = await dungNguoi(b, ai, maCua);
    const vua = layVuaLam(ai, eid);
    if (!vua || h.bd !== vua.sd) {
      return { loi: "Không hoàn tác được: khoá này không còn như lúc vừa kích hoạt hoặc đã quá 2 phút." };
    }
    const r = await goiGhi(ai, `ho-so/${eid}/huy`, { sd: vua.sd, reason: "Hoàn tác kích hoạt trong Trợ lý" });
    if (r?.ok) {
      log(`kích hoạt khoá trong Trợ lý: ${ai.ten} hoàn tác kích hoạt ${h.ma}`);
      boDauKichHoat(h.ma);
      return { ok: true, id: eid, ma: h.ma };
    }
    return { loi: r ? cauLoi(r, "Web Hồ sơ không hoàn tác được") : CHUA_RO };
  });
}

const VIEC = { xem, thu, chot, hoanTac };
// 19/12 thầy: "GV ko có quyền" kích hoạt khoá. Khung GV đã ẩn khối; ở đây chặn cả khi gọi thẳng (mọi đường, kể cả xem).
const VAI_KICH_HOAT = ["cskh", "sales", "ql"];
export const GV_KHONG_QUYEN = "GV không có quyền kích hoạt khoá. Kích hoạt khoá do CSKH, Sales hoặc Quản lý làm.";
export async function xuLyKichHoat(viec, b, ai, { maCua, log } = {}) {
  if (!ai || !ai.vai) return [401, { loi: "Đăng nhập khung Trợ lý rồi mới kích hoạt khoá được" }];
  if (!VAI_KICH_HOAT.includes(ai.vai)) {
    return [403, { loi: ai.vai === "gv" ? GV_KHONG_QUYEN : "Tài khoản này không có quyền kích hoạt khoá." }];
  }
  if (!Object.hasOwn(VIEC, viec)) return [404, { loi: "Không có đường này" }];
  try {
    const r = viec === "xem" ? await xem(b, ai, maCua) : viec === "thu" ? await thu(b, ai) : await VIEC[viec](b, ai, maCua, log);
    return [viec === "thu" || !r.loi ? 200 : 400, r];
  } catch (e) {
    if (e instanceof Loi) return [400, { loi: e.message }];
    log?.("kích hoạt khoá trong Trợ lý: lỗi " + String(e.message || e).slice(0, 80));
    return [400, { loi: "Trợ lý gặp lỗi, chưa rõ đã lưu chưa. Bấm Tải lại để xem." }];
  }
}
