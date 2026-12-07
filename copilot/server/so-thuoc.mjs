// 02/12/2026 (anh Dũng duyệt, founder cho đổi luật bản C): SỔ THUỐC cho phương án viết "Sổ thuốc" (ban "S").
// Tool gợi ý các dòng "thầy thường kê" theo từng loại lỗi; GV bấm chọn; AI CHỈ viết những dòng GV đã chọn (+ chữ GV gõ).
// Nguồn: server/so-thuoc.json (rút từ 163 ca REF + 241 phiên sửa bài của Tuấn Vinh). Mỗi dòng có mã nguồn để soát lại.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const SO_THUOC = JSON.parse(readFileSync(join(ROOT, "server", "so-thuoc.json"), "utf8"));

export const KET_QUA_S = {
  con_loi: { flow: 0, ten: "Còn lỗi: chưa qua, tập lại rồi gửi lại" },
  dat_luu_y: { flow: 1, ten: "Đạt, còn lưu ý: cho đi tiếp, các lưu ý sửa song song" },
  qua_bai: { flow: 2, ten: "Qua bài: hoàn thành, giao phần mới" },
};
/** Nhóm dòng hiện trên khung theo từng kết quả (giống formS ở extension/content.js). */
export const NHOM_THEO_KQ = { con_loi: ["nguyen_nhan", "vi_sao", "cach_tap", "lieu", "tran_an"], dat_luu_y: ["song_song", "vi_sao", "cach_tap", "lieu", "tran_an"], qua_bai: [] };
export const NHOM_DONG = { nguyen_nhan: "Nguyên nhân", vi_sao: "Vì sao phải sửa", cach_tap: "Cách tập", lieu: "Liều và điều kiện đi tiếp", song_song: "Cách nói sửa song song", tran_an: "Trấn an" };
/** 02/12 (anh Dũng duyệt kiểu A, DL-039): một lượt sửa bài đi đúng 6 bước Chào → Khen → Chê → Lý do phải tập → Sửa → Hẹn.
 *  Nhiều lỗi: chê HẾT các lỗi → lý do của các lỗi → cách sửa các lỗi (không đi trọn gói từng lỗi). */
export const BUOC = { chao: "Chào", khen: "Khen", che: "Chê", ly_do: "Lý do phải tập", sua: "Sửa", hen: "Hẹn" };
/** Nhóm dòng của từng lỗi nằm ở bước nào (giống NHOM_BUOC ở extension/content.js). */
export const NHOM_THEO_BUOC = { che: ["nguyen_nhan", "tran_an"], ly_do: ["vi_sao"], sua: ["song_song", "cach_tap", "lieu"] };

/** 02/12 (anh Dũng duyệt, DL-040): LỜI THẦY — câu NGUYÊN VĂN Thầy Minh / Tuấn Vinh / thầy Dũng đã nhắn khi nói đúng ý của từng dòng sổ.
 *  File nằm trong data-private (dữ liệu thật, không commit); máy không có file thì sổ chạy như cũ, chỉ có ý.
 *  Khoá: "<nhóm>::<chữ của dòng>", nhóm = "khung.cach_tap" | "khen" | "dap_hv" | "gui_lai" | "dat_luu_y" | "quy_tac_bai_moi". */
const LOI_THAY = (() => { try { return JSON.parse(readFileSync(join(ROOT, "data-private", "ref-sua-bai", "so-thuoc", "loi-thay.json"), "utf8")).dong || {}; } catch { return {}; } })();
const UU_TIEN = (n) => (String(n).startsWith("M") ? 0 : String(n).startsWith("TV") ? 1 : 2); // Thầy Minh → Tuấn Vinh → thầy Dũng
/** Lời thầy của một dòng: [{ q: câu nguyên văn, n: mã ca nguồn }], đã xếp theo ưu tiên. */
export const loiThayCua = (nhom, t) => (LOI_THAY[`${nhom}::${t}`] || []).slice().sort((a, b) => UU_TIEN(a.n) - UU_TIEN(b.n));
export const soDongCoLoiThay = () => Object.keys(LOI_THAY).length;

const chuan = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const timLoi = (ma) => SO_THUOC.loi.find((l) => l.ma === ma) || null;

// 02/12 (soát với sách tái bản lần 7): mỗi bài gắn mã danh mục data/giao-trinh/nlcb-7.json ⇒ Bài học, trang do CODE lấy từ danh mục.
const DANH_MUC = (() => { try { return JSON.parse(readFileSync(join(ROOT, "data", "giao-trinh", "nlcb-7.json"), "utf8")); } catch { return null; } })();
const viTriCua = (ma) => {
  const m = DANH_MUC?.muc.find((x) => x.ma === ma); if (!m) return null;
  const bh = m.bai_hoc && DANH_MUC.bai_hoc[m.bai_hoc];
  const tr = m.trang ? (m.trang[0] === m.trang[1] ? `Tr.${m.trang[0]}` : `Tr.${m.trang[0]}–${m.trang[1]}`) : null;
  return [bh ? `Bài học ${m.bai_hoc} (${bh.ten})` : null, tr].filter(Boolean).join(" · ") || null;
};
for (const b of SO_THUOC.bai) b.vi_tri = viTriCua(b.ma);
/** Tên bài GV gõ → mục trong bảng chỗ khó (khớp không dấu với tên và tên khác). Code tra, AI không tự điền.
 *  Trùng nhiều bài (vd "Passacaglia", "Cánh rừng buồn") ⇒ null: GV phải chọn đúng tên trong danh sách. */
export function timBai(ten) { return timBaiTrong(SO_THUOC.bai, ten); }
export function timBaiTrong(ds, ten) {
  const k = chuan(ten); if (k.length < 3) return null;
  const tenCua = (b) => [b.ten, ...(b.ten_khac || [])].map(chuan);
  const dung = ds.filter((b) => tenCua(b).includes(k));
  if (dung.length === 1) return dung[0];
  if (dung.length > 1) return null;
  const gan = ds.filter((b) => tenCua(b).some((t) => t.length >= 4 && (t.includes(k) || k.includes(t))));
  return gan.length === 1 ? gan[0] : null;
}
/** "cach_tap.2" → dòng trong lỗi. */
const dongCua = (loi, id) => { const [g, i] = String(id).split("."); return NHOM_DONG[g] && loi[g]?.[+i] ? { g, t: loi[g][+i].t } : null; };
const lay = (ds, ids) => (Array.isArray(ids) ? ids : []).map((i) => ds[+i]?.t).filter(Boolean);
const layMa = (ds, mas) => (Array.isArray(mas) ? mas : []).map((m) => ds.find((x) => x.ma === m)?.t).filter(Boolean);
const sach = (s, n = 300) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

/**
 * Nội dung GV đã chọn → chữ cho câu lệnh, XẾP THEO 6 BƯỚC (Chào → Khen → Chê → Lý do phải tập → Sửa → Hẹn, DL-039).
 * Trả { text, tatCa (để kiểm số liệu), loiText (để chọn ca mẫu), flow, trong, soLoiThay (số ý có kèm lời thầy, DL-040) }.
 * form: { kq, sLoi:[{ma, viTri, chon:["cach_tap.0", …]}], guiLai, guiLaiO, giao, giaoKhac, baiMoi, khoChon:[i], quyTac:[i], datLuuY:[i], khen, khenChon:[ma], dapHv:[ma], ghiChu }
 */
export function noiDungS(form = {}) {
  const kq = KET_QUA_S[form.kq] ? form.kq : "con_loi";
  const out = [`KẾT QUẢ GV CHỌN: ${KET_QUA_S[kq].ten}`];
  // DL-040: ý nào có lời thầy thì đưa LỜI THẦY trước (tối đa 2 câu), ý để trong ngoặc cho AI đối chiếu: “câu thầy nói” (ý: …).
  const coLT = new Set();
  const noi = (nhom, t) => { const lt = loiThayCua(nhom, t).slice(0, 2); if (!lt.length) return t; coLT.add(`${nhom}::${t}`); return `${lt.map((x) => `“${x.q}”`).join(" / ")} (ý: ${t})`; };
  // BƯỚC 1 · CHÀO
  const dap = layMa(SO_THUOC.dap_hv, form.dapHv).map((t) => noi("dap_hv", t));
  out.push("BƯỚC 1 · CHÀO (ý GV chọn để đáp điều học viên vừa nói, nói bằng lời của mình):",
    ...(dap.length ? dap.map((t) => `- ${t}`) : ["- (GV không chọn: mở lời ngắn, bám vào điều học viên vừa nhắn hoặc vừa làm)"]));
  // BƯỚC 2 · KHEN
  const khen = [sach(form.khen) && `- Điểm tốt GV ghi: ${sach(form.khen)}`, ...layMa(SO_THUOC.khen, form.khenChon).map((t) => `- ${noi("khen", t)}`)].filter(Boolean);
  const khenTrong = { con_loi: "ghi nhận nỗ lực", dat_luu_y: "nói rõ là đạt, được đi tiếp", qua_bai: "chúc mừng hoàn thành bài/đoạn" }[kq];
  out.push("BƯỚC 2 · KHEN (chỉ khen đúng những điều này):", ...(khen.length ? khen : [`- (GV không chọn: ${khenTrong}; KHÔNG bịa lời khen kỹ thuật)`]));
  // BƯỚC 3–5 · CHÊ → LÝ DO PHẢI TẬP → SỬA. Chỉ lấy phần ĐANG HIỆN trên khung của kết quả GV chọn
  // (đổi kết quả giữa chừng thì lựa chọn cũ bị ẩn không được lọt vào).
  const dsLoi = kq === "qua_bai" ? [] : (Array.isArray(form.sLoi) ? form.sLoi : []).map((x) => ({ x, loi: timLoi(x?.ma) })).filter((y) => y.loi).slice(0, 4);
  const nhomDuoc = new Set(NHOM_THEO_KQ[kq]);
  const so = (i) => (kq === "con_loi" ? i + 1 + "." : String.fromCharCode(97 + i) + ")");
  /** Các dòng GV chọn của một lỗi thuộc một bước, vd ["Cách tập: …; …", "Liều và điều kiện đi tiếp: …"]. */
  const dongBuoc = (x, loi, buoc) => {
    const theoNhom = {};
    for (const id of Array.isArray(x.chon) ? x.chon : []) { const d = dongCua(loi, id); if (d && nhomDuoc.has(d.g)) (theoNhom[d.g] ??= []).push(noi(`${loi.ma}.${d.g}`, d.t)); }
    return NHOM_THEO_BUOC[buoc].filter((g) => theoNhom[g]).map((g) => `${NHOM_DONG[g]}: ${theoNhom[g].join("; ")}`);
  };
  const choDiTiep = kq === "dat_luu_y" ? (Array.isArray(form.datLuuY) ? form.datLuuY : []).map((i) => SO_THUOC.dat_luu_y[+i]).filter(Boolean) : [];
  const cdtSua = choDiTiep.filter((d) => d.buoc !== "hen").map((d) => noi("dat_luu_y", d.t)), cdtHen = choDiTiep.filter((d) => d.buoc === "hen").map((d) => noi("dat_luu_y", d.t));
  const tenSo = kq === "con_loi" ? "số ứng với lỗi ở bước 3" : "chữ ứng với lưu ý ở bước 3";
  if (dsLoi.length) {
    out.push(kq === "con_loi" ? "BƯỚC 3 · CHÊ — LỖI CẦN SỬA (theo thứ tự GV chọn, lỗi đầu là nặng nhất):" : "BƯỚC 3 · CHÊ NHẸ — LƯU Ý (a, b, c…): đã đạt, các điểm này sửa song song khi tập tiếp:",
      "(Tên nhóm lỗi chỉ để phân loại, KHÔNG đọc lại nguyên tên nhóm. Nói đúng tật GV ghi ở phần \"vị trí\"; GV không ghi rõ thì nói chung, không đoán biến thể.)");
    dsLoi.forEach(({ x, loi }, i) => {
      out.push(`${so(i)} ${loi.ten}${sach(x.viTri, 120) ? ` — vị trí: ${sach(x.viTri, 120)}` : " — vị trí: (GV không ghi, KHÔNG tự đặt vị trí)"}`);
      for (const d of dongBuoc(x, loi, "che")) out.push(`   · ${d}`);
    });
    const theo = (buoc) => dsLoi.map(({ x, loi }, i) => [so(i), dongBuoc(x, loi, buoc)]).filter(([, d]) => d.length).map(([s, d]) => `${s} ${d.join(" · ")}`);
    const lyDo = theo("ly_do"), sua = theo("sua");
    out.push(`BƯỚC 4 · LÝ DO PHẢI TẬP (vì sao phải sửa; ${tenSo}):`, ...(lyDo.length ? lyDo : ["- (GV không chọn dòng nào: bỏ bước này, KHÔNG tự nghĩ lý do)"]));
    out.push(kq === "con_loi" ? `BƯỚC 5 · SỬA (cách tập, liều và điều kiện đi tiếp; ${tenSo}):` : `BƯỚC 5 · SỬA (cách sửa song song khi tập phần mới; ${tenSo}):`,
      ...(sua.length || cdtSua.length ? sua : ["- (GV không chọn dòng nào: KHÔNG tự nghĩ cách tập)"]));
  } else if (kq === "qua_bai") out.push("BƯỚC 3–5 · CHÊ, LÝ DO PHẢI TẬP, SỬA: không có (qua bài, không chê và không bịa góp ý; trừ khi GHI CHÚ THÊM có ghi).");
  else out.push("BƯỚC 3–5 · CHÊ, LÝ DO PHẢI TẬP, SỬA: GV không bấm chọn; lấy từ GHI CHÚ THÊM CỦA GV ở dưới (nếu có) và xếp đúng thứ tự Chê → Lý do phải tập → Sửa.");
  if (cdtSua.length) out.push("   CÁCH CHO ĐI TIẾP KÈM LƯU Ý (GV chọn, nói ở bước 5):", ...cdtSua.map((t) => `   - ${t}`));
  // BƯỚC 6 · HẸN
  out.push("BƯỚC 6 · HẸN (ngày hẹn: theo dòng \"Hẹn đúng ngày GV chọn\" ở phần RANH GIỚI):");
  if (kq === "con_loi") {
    const gl = SO_THUOC.gui_lai.find((g) => g.ma === form.guiLai);
    if (gl) out.push(`- GỬI LẠI: ${noi("gui_lai", gl.t)}${sach(form.guiLaiO, 80) ? ` (${sach(form.guiLaiO, 80)})` : ""}`);
  } else {
    const g = SO_THUOC.giao.find((x) => x.ma === form.giao)?.t || sach(form.giaoKhac, 80);
    const bai = timBai(form.baiMoi);
    const tenBai = sach(form.baiMoi, 80);
    if (g || tenBai) out.push(`- GIAO TIẾP: ${[g, tenBai && `bài/đoạn: ${bai ? bai.ten : tenBai}`].filter(Boolean).join(" · ")}`);
    const kho = bai ? lay(bai.kho, form.khoChon) : [];
    if (kho.length) out.push("- BÁO TRƯỚC CHỖ KHÓ (GV chọn, lấy từ bảng chỗ khó; nói vì sao không đáng sợ nếu hợp):", ...kho.map((t) => `   - ${t}`));
    const qt = lay(SO_THUOC.quy_tac_bai_moi, form.quyTac).map((t) => noi("quy_tac_bai_moi", t));
    if (qt.length) out.push("- CÁCH TẬP PHẦN MỚI (GV chọn):", ...qt.map((t) => `   - ${t}`));
    for (const t of cdtHen) out.push(`- LẦN SAU GỬI: ${t}`);
  }
  if (sach(form.ghiChu, 1500)) out.push(`GHI CHÚ THÊM CỦA GV (cũng là nội dung được phép dùng; ý nào thuộc bước nào thì đặt vào đúng bước đó): ${sach(form.ghiChu, 1500)}`);
  const text = out.join("\n");
  const trong = !dsLoi.length && !sach(form.ghiChu) && !(kq !== "con_loi" && (form.giao || sach(form.giaoKhac) || sach(form.baiMoi)));
  return { text, tatCa: text, loiText: [dsLoi.map(({ loi }) => loi.ten).join(" "), sach(form.ghiChu)].join(" "), flow: KET_QUA_S[kq].flow, kq, trong, soLoiThay: coLT.size };
}

/** Gửi cho tiện ích: toàn bộ sổ (đã kèm mã nguồn để GV rê chuột xem). Danh sách lỗi tên "dsLoi": tiện ích coi trường "loi" là báo lỗi. */
/** 02/12 (anh Dũng duyệt, DL-044): câu đáp trong TỦ CHÀO nào KHỚP điều học viên vừa nhắn thì code dò bằng từ khoá (chữ không dấu) và bắt AI dùng.
 *  Thử trước khi làm: để AI tự chọn thì nó bỏ qua dòng "chững đàn" dù học viên than "tập mãi mà ko qua".
 *  DL-047 (02/12 tối): câu nào dò KHÔNG khớp thì không đưa cho AI nữa (trước đây đưa cả tủ, AI dùng nhầm câu "bận vậy mà…"). Dò hụt thì AI tự mở lời, không có câu của thầy. */
const KHOP_DAP = {
  tre_ban: /\b(gui|tra bai|nop bai) (hoi |bai )?(tre|muon)\b|\btre (qua|roi|hen)\b|(?<!thay )\bban (qua|viec|lam|ron)\b/,
  than_kho: /\bkho (qua|the|ghe|vay|kinh)\b/,
  quay_nhieu: /\bquay (may|ca|hon|\d+) (chuc|tram|lan)\b|\bquay (hoai|mai|di quay lai)\b/,
  ngai_camera: /\b(bat may|quay) (la|thi) (vap|run|sai)\b|\bcu quay la\b|\bquay\b.{0,40}\btam ly\b|\btam ly\b.{0,20}\bquay\b/,
  tap_100: /\b(tram|100) lan\b/,
  quay_lai: /\b(moi quay lai|nghi (om|benh|le|tet)|bi (om|benh)|di cong tac|moi khoi|khoe lai|het (om|benh) roi)\b|\b(e|em|chi|anh|minh|toi) (da )?(khoe|khoi) (lai |hon |benh |om )?roi\b/,
  hoc_cham: /\b(hoc cham|cham hieu|tiep thu cham)\b/,
  chung_dan: /\b(mai|hoai)\b.{0,30}\b(ko|khong|k|hong|chua|chang)\b.{0,20}\b(qua|duoc|dc|xong|thuoc|troi)\b|\b(ko|khong|chua)\b.{0,15}\bqua (duoc|noi)\b|\bket (hoai|mai)\b|\bbe tac\b|\b(ko|khong) tien bo\b|\b(ma|nhung) van (ko|khong|k|hong|chua) (dc|duoc|qua|xong)\b/,
  so_ap_luc: /\b(ap luc|cang thang|tuoi gia|lon tuoi|so (danh|dan|hoc))\b/,
};
// 02/12 tối (DL-047): từ nay câu chào nào dò KHÔNG khớp thì không đưa cho AI nữa, nên dò thêm trên chữ CÓ DẤU cho hai tình huống hay gặp nhất
// ("bận", "trễ", "khó" bỏ dấu thì lẫn với "bạn", "trẻ", "kho"). Không bắt "thầy bận", "thầy có bận không".
const KHOP_DAP_DAU = {
  tre_ban: /(^|[^\p{L}])(em|e|chị|c|anh|a|mình|tôi|con|cháu|tuần này|dạo này|hôm nay|nay|việc|do|vì|tại)\s+(hơi |khá |rất |đang |cũng |lại )?bận(?![\p{L}])(?!\s+(không|ko|k|hông)(?![\p{L}]))|(?<!thầy )(?<![\p{L}])bận\s+(quá|việc|rộn|lắm|học|thi|làm|con|nên|mà|suốt)(?![\p{L}])|(gửi|trả bài|nộp|quay)[^.!?\n]{0,20}(trễ|muộn)(?![\p{L}])|(?<![\p{L}])(trễ|muộn)\s+(quá|rồi|hẹn|mất)(?![\p{L}])/u,
  than_kho: /(thấy|hơi|khá|rất|quá|đúng là|sao|bài này|đoạn này|đoạn sau|chỗ này|khúc này|phần này)\s+(hơi |khá |rất )?khó(?![\p{L}])(?!\s+chịu)|(?<![\p{L}])khó\s+(quá|thế|ghê|vậy|kinh|thật|lắm|nhằn)(?![\p{L}])/u,
};
/** Mã các câu đáp (dap_hv) khớp điều học viên vừa nhắn. */
export const dapKhop = (hvVuaNhan) => {
  const k = chuan(hvVuaNhan), d = String(hvVuaNhan || "").toLowerCase().replace(/\s+/g, " ");
  return k ? SO_THUOC.dap_hv.map((x) => x.ma).filter((ma) => KHOP_DAP[ma]?.test(k) || KHOP_DAP_DAU[ma]?.test(d)) : [];
};

/** 02/12 tối (anh Dũng duyệt "Sửa phần khen", DL-048): ĐIỂM TỐT GV bấm ở bản Sửa bài, để lời khen cụ thể thay cho câu khen chung chung.
 *  Đếm 02/12 trên 40 nháp học viên bịa: 55% nháp có câu kiểu "đi đúng hướng", "giữ được nhịp học", "đáng ghi nhận"; lời thầy thật chỉ 5–13% số ca.
 *  AI không xem clip nên điểm tốt về kỹ thuật phải do GV bấm. Mã trùng một dòng SO_THUOC.khen thì lấy chữ và lời thầy của dòng đó. */
export const DIEM_TOT = [
  { ma: "nhip_deu", nhan: "Nhịp đều", t: "giữ nhịp đều, tốc độ ổn định" },
  { ma: "dung_not", nhan: "Đúng nốt", t: "đúng nốt, đúng hết nốt" },
  { ma: "troi_chay", nhan: "Trôi chảy", t: "đàn trôi chảy, liền mạch, ít vấp" },
  { ma: "tay_dep", nhan: "Tay đẹp", t: "thế tay đẹp: ngón cong, cổ tay ổn" },
  { ma: "thuoc_bai", nhan: "Thuộc bài", t: "thuộc bài, không phải dò nốt" },
  { ma: "ghep_tay", nhan: "Ghép tay khớp", t: "hai tay ghép khớp nhau" },
  { ma: "sac_thai", nhan: "Có sắc thái", t: "có sắc thái: to nhỏ, ngân nghỉ rõ" },
  { ma: "tien_bo", nhan: "Tiến bộ rõ", t: "tiến bộ rõ so với lần trả bài trước" },
  { ma: "vuot_giao", nhan: "Tập vượt phần giao" }, { ma: "tu_phat_hien", nhan: "Tự nhận ra lỗi" }, { ma: "cho_kho", nhan: "Qua được chỗ khó" },
  { ma: "chu_dong_cham", nhan: "Chủ động đàn chậm" }, { ma: "doc_not", nhan: "Vừa đàn vừa đọc nốt" },
].map((d) => ({ ...d, t: d.t || SO_THUOC.khen.find((k) => k.ma === d.ma)?.t || d.nhan }));

/** 03/12 (anh Dũng đồng ý, DL-049): lỗi KỸ THUẬT GỐC về tay (ngón, cổ tay, thế tay) được ưu tiên sửa trước.
 *  Khi GV bấm từ 2 lỗi ở kết quả "Còn lỗi" và trong đó có lỗi về tay mà lỗi bấm đầu không phải lỗi về tay, tool đưa lỗi về tay lên làm LỖI CHÍNH.
 *  GV đổi được: form.loiChinh = mã lỗi GV tự đặt làm lỗi chính (khi đó tool không tự xếp nữa). BẢN SAO ở extension/content.js (LOI_TAY, xepLoiTi). */
export const LOI_TAY = ["gay_ngon", "co_tay", "chia_ngon", "gong_tay"];
/** ds: [{ ma, ... }] theo thứ tự GV bấm. Trả { ds (đã xếp), chinh: mã lỗi chính | null, tuDua: tool tự đưa lỗi về tay lên đầu }. */
export function xepLoi(ds, loiChinh = "") {
  const a = [...(ds || [])];
  if (a.length < 2) return { ds: a, chinh: a[0]?.ma ?? null, tuDua: false };
  const dua = (i) => { const [x] = a.splice(i, 1); a.unshift(x); };
  const iGV = a.findIndex((x) => x.ma === loiChinh);
  if (loiChinh && iGV >= 0) { dua(iGV); return { ds: a, chinh: a[0].ma, tuDua: false }; }
  const iTay = a.findIndex((x) => LOI_TAY.includes(x.ma));
  if (iTay > 0 && !LOI_TAY.includes(a[0].ma)) { dua(iTay); return { ds: a, chinh: a[0].ma, tuDua: true }; }
  return { ds: a, chinh: a[0].ma, tuDua: false };
}

/**
 * 02/12 (anh Dũng duyệt, DL-041) · BẢN "1 CHẠM": GV chỉ cho BỆNH (bấm lỗi + ghi vị trí), không tick dòng nào.
 * Code đưa cả TỦ THUỐC của đúng các lỗi đó (mỗi dòng: “lời thầy” (ý: …), có mã dòng) để AI TỰ KÊ nguyên nhân, lý do, cách tập, liều.
 * Chỗ khó của bài mới vẫn do code tra bảng; bài không có trong bảng thì không có gì để nhắc.
 * form: { kq, sLoi:[{ma, viTri}], loiChinh (mã lỗi GV tự đặt làm lỗi chính, DL-049), clipGhi:[ghi nhận GV gõ cho từng clip, DL-049], khen, khenChon:[mã điểm tốt GV bấm, DL-048], loiCu:[{ten}], tLoiCu:{i:"con"|"het"}, giao, giaoKhac, baiMoi, ghiChu }
 * opts.soClip: số clip học viên gửi ở lượt này (máy chủ đếm từ tin nhắn); opts.clipGallery: clip Gallery GV đã tick (máy chủ tra, DL-049).
 * Trả { text, tatCa, loiText, flow, kq, trong, loiCu:[{ten, tt}], dapKhop, soLoi, cauDua (các câu lời thầy / biến thể đã đưa vào tủ khi xoay), cauTheoMa (mã dòng → câu đã đưa) }.
 */
export function noiDungT(form = {}, hvVuaNhan = "", { xoay = false, rnd = Math.random, bienThe = null, tranh = null, tuoi = null, soClip = 0, clipGallery = [] } = {}) {
  const kq = KET_QUA_S[form.kq] ? form.kq : "con_loi";
  const out = [`KẾT QUẢ GV CHỌN: ${KET_QUA_S[kq].ten}`];
  // DL-045 (xoay = true khi viết thật): để hai học viên cùng lỗi không nhận hai tin giống nhau,
  //   (1) mỗi dòng bốc MỘT câu trong các câu lời thầy của dòng đó (câu Thầy Minh được bốc gấp đôi; có biến thể đã bật thì bốc cả biến thể);
  //   (2) mỗi nhóm của một lỗi chỉ đưa khoảng 60% số dòng (ít nhất 2), nên đơn AI kê mỗi lượt một khác.
  // xoay = false: như cũ (câu lời thầy đầu tiên, đủ mọi dòng) để test và soát.
  //   (3) câu đang nghỉ (tranh: danh sách câu, hoặc hàm q → true/false từ server/nho-cau.mjs) thì lượt này không bốc;
  //       mọi câu của dòng đều đang nghỉ thì lấy câu LÂU NHẤT chưa dùng (tuoi(q) nhỏ nhất), DL-046.
  const cauDua = [], cauTheoMa = {}, biChan = typeof tranh === "function" ? tranh : ((s) => (q) => s.has(q))(new Set(tranh || []));
  const cauCua = (nhom, t) => {
    const that = loiThayCua(nhom, t);
    if (!xoay) return that[0]?.q;
    const tatCa = [...that.flatMap((x) => (String(x.n).startsWith("M") ? [x.q, x.q] : [x.q])), ...((bienThe ? bienThe(nhom, t) : []) || []).map((x) => x.q)];
    let ro = tatCa.filter((q) => !biChan(q));
    if (!ro.length && tatCa.length) { const tu = (q) => (tuoi ? tuoi(q) : 0), cuNhat = Math.min(...tatCa.map(tu)); ro = tatCa.filter((q) => tu(q) === cuNhat); }
    const q = ro.length ? ro[Math.floor(rnd() * ro.length)] : undefined;
    if (q) cauDua.push(q);
    return q;
  };
  const dong = (nhom, d, ma) => { const q = cauCua(nhom, d.t); if (q && xoay) cauTheoMa[ma] = q; return `   - [${ma}] ${q ? `“${q}” (ý: ${d.t})` : d.t}`; };
  const giuLai = (ds) => { // ds: [chỉ số dòng]; giữ nguyên thứ tự
    if (!xoay || ds.length <= 2) return ds;
    const a = [...ds], bo = ds.length - Math.max(2, Math.ceil(ds.length * 0.6));
    for (let k = 0; k < bo; k++) a.splice(Math.floor(rnd() * a.length), 1);
    return a;
  };
  // DL-048: khen theo ĐIỂM TỐT GV bấm (tối đa 4) và điều GV gõ. Không có gì thì KHÔNG khen kỹ thuật, KHÔNG khen chung chung.
  const diemTot = [...new Set(Array.isArray(form.khenChon) ? form.khenChon : [])].map((ma) => DIEM_TOT.find((d) => d.ma === ma)).filter(Boolean).slice(0, 4), khenGo = sach(form.khen);
  if (diemTot.length || khenGo) out.push("KHEN · ĐIỂM TỐT GV THẤY TRONG CLIP (khen ĐÚNG các điểm này bằng câu của riêng lượt này: gắn vào bài, đoạn học viên đang tập và nói ngắn vì sao điểm đó có ích; không lặp lại nguyên chữ của mục; không thêm điểm tốt khác):",
    ...diemTot.map((d) => { const st = SO_THUOC.khen.find((k) => k.ma === d.ma); return st ? dong("khen", st, `khen.${d.ma}`) : `   - [khen.${d.ma}] ${d.nhan.toLowerCase()}`; }),
    ...(khenGo ? [`   - GV ghi thêm: ${khenGo}`] : []));
  else out.push('KHEN: (GV không bấm, không ghi điểm tốt nào. KHÔNG khen kỹ thuật và KHÔNG khen chung chung kiểu "đi đúng hướng", "giữ được nhịp học", "đáng ghi nhận", "có cố gắng", "tốt lắm". Bước Khen chỉ là MỘT câu nêu sự việc nối lần trước: học viên đã trả phần nào so với phần được giao. Không có gì để nối thì bỏ bước Khen. Riêng lỗi lần trước GV xác nhận ĐÃ HẾT ở mục dưới thì vẫn khen đích danh.)');
  // Lỗi lần trước: chỉ được nhắc khi GV vừa bấm xác nhận còn / hết (AI không xem clip).
  const loiCu = (Array.isArray(form.loiCu) ? form.loiCu : []).map((e, i) => ({ ten: sach(e?.ten, 120), tt: ["con", "het"].includes(form.tLoiCu?.[i]) ? form.tLoiCu[i] : null })).filter((e) => e.ten).slice(0, 6);
  const daXN = loiCu.filter((e) => e.tt);
  out.push("LỖI LẦN TRƯỚC GV VỪA XÁC NHẬN:", ...(daXN.length ? daXN.map((e) => `- ${e.ten}: ${e.tt === "het" ? "ĐÃ HẾT (khen đích danh ở bước Khen)" : "VẪN CÒN (nhắc lại nhẹ nhàng, không trách)"}`)
    : ["- (GV chưa xác nhận lỗi cũ nào: KHÔNG nói lỗi lần trước đã sửa được hay vẫn còn)"]));
  const dsBam = kq === "qua_bai" ? [] : (Array.isArray(form.sLoi) ? form.sLoi : []).map((x) => ({ x, loi: timLoi(x?.ma), ma: x?.ma })).filter((y) => y.loi).slice(0, 4);
  // DL-049: "Còn lỗi" có từ 2 lỗi thì lỗi về tay (kỹ thuật gốc) lên làm lỗi chính, trừ khi GV tự đặt lỗi chính. Các kết quả khác giữ thứ tự GV bấm.
  const xep = kq === "con_loi" ? xepLoi(dsBam, sach(form.loiChinh, 40)) : { ds: dsBam, chinh: dsBam[0]?.ma ?? null, tuDua: false }, dsLoi = xep.ds;
  if (dsLoi.length) {
    out.push(kq === "con_loi" ? `BỆNH GV CHỈ + TỦ THUỐC CỦA TỪNG LỖI (LỖI 1 là lỗi chính, nặng nhất${xep.tuDua ? ": đây là lỗi về TAY, tức kỹ thuật gốc, nên tool xếp lên trước; nói rõ sửa lỗi này TRƯỚC rồi mới tới các lỗi sau" : ""}; bạn tự chọn dòng trong tủ):` : "LƯU Ý GV CHỈ + TỦ THUỐC (đã đạt; các điểm này sửa song song khi tập tiếp; bạn tự chọn dòng trong tủ):",
      "(Tên nhóm lỗi chỉ để phân loại, KHÔNG đọc lại nguyên tên nhóm. Nói đúng tật GV ghi ở phần vị trí.)");
    dsLoi.forEach(({ x, loi }, i) => {
      out.push(`${kq === "con_loi" ? `LỖI ${i + 1}` : `LƯU Ý ${String.fromCharCode(97 + i)}`} [mã: ${loi.ma}] ${loi.ten} — GV ghi vị trí: ${sach(x.viTri, 120) || "(không ghi: KHÔNG tự đặt vị trí)"}`);
      for (const b of ["che", "ly_do", "sua"]) for (const g of NHOM_THEO_BUOC[b]) if (NHOM_THEO_KQ[kq].includes(g) && (loi[g] || []).length) {
        out.push(`  ${NHOM_DONG[g]}:`, ...giuLai(loi[g].map((_, j) => j)).map((j) => dong(`${loi.ma}.${g}`, loi[g][j], `${loi.ma}.${g}.${j}`)));
      }
    });
  }
  // DL-049 (anh Dũng đồng ý 03/12): học viên gửi NHIỀU CLIP một lượt thì mỗi clip GV có ghi nhận phải có một câu ghi nhận riêng.
  const clipGhi = (Array.isArray(form.clipGhi) ? form.clipGhi : []).map((g) => sach(g, 200)).slice(0, 6), nClip = Math.max(Number(soClip) || 0, clipGhi.length);
  const coGhiClip = nClip >= 2 && clipGhi.some(Boolean);
  if (coGhiClip) out.push(`HỌC VIÊN GỬI ${nClip} CLIP Ở LƯỢT NÀY · GV GHI NHẬN TỪNG CLIP (theo thứ tự gửi). Mỗi clip GV có ghi phải có MỘT câu ghi nhận RIÊNG, gọi rõ "clip 1 / clip đầu", "clip 2 / clip thứ hai"…: điều tốt thì đặt ở bước Khen, điều chưa ổn thì đặt ở bước Chê. Không gộp các clip vào một câu chung; chỉ nói điều GV ghi:`,
    ...Array.from({ length: nClip }, (_, i) => `   - Clip ${i + 1}: ${clipGhi[i] || "(GV không ghi: KHÔNG tự nhận xét riêng clip này)"}`));
  else if (nClip >= 2) out.push(`HỌC VIÊN GỬI ${nClip} CLIP Ở LƯỢT NÀY: GV không ghi nhận riêng từng clip, nên KHÔNG tự chia nhận xét theo clip và không tự nói clip nào tốt hơn clip nào.`);
  // DL-049, luật 10: clip Gallery do GV tick, link do CODE chèn vào chỗ dấu [[CLIP n]]. AI chỉ viết câu mời xem.
  const clipG = (Array.isArray(clipGallery) ? clipGallery : []).slice(0, 2);
  if (clipG.length) out.push(`CLIP HƯỚNG DẪN GV GỬI KÈM (GV đã chọn trong Gallery của thầy Minh; tool tự chèn link). ${kq === "qua_bai" ? "Ở bước HẸN, sau khi giao phần mới và nói cách tập (trước câu hẹn ngày)" : "Ở bước SỬA, ngay sau cách tập của lỗi liên quan (clip của bài mới thì đặt ở bước HẸN, chỗ nói về bài đó)"}, viết MỘT bong bóng ngắn mời học viên xem clip rồi tập theo, và đặt ĐÚNG dấu của clip ở cuối bong bóng đó. Mỗi clip một bong bóng riêng. BẮT BUỘC có đủ dấu của từng clip. KHÔNG tự gõ link, không tả nội dung clip ngoài tên ghi dưới đây, không nói là clip quay riêng cho học viên:`,
    ...clipG.map((c, i) => `   - Dấu [[CLIP ${i + 1}]] · clip hướng dẫn về: ${sach(c.nhan || c.van_de, 80)}${c.van_de && c.van_de !== c.nhan ? ` (${sach(c.van_de, 160)})` : ""}`));
  else out.push("CLIP HƯỚNG DẪN: (GV không chọn clip nào. KHÔNG nhắc tới clip hướng dẫn, KHÔNG gõ link nào.)");
  // DL-044: dòng nào code dò thấy khớp lời học viên vừa nhắn thì đánh dấu ★ và bắt AI dùng.
  const khop = dapKhop(hvVuaNhan);
  // DL-047: CHỈ đưa câu chào mà code đã dò thấy khớp lời học viên. Trước đây đưa cả 9 câu và dặn "chỉ dùng câu khớp";
  // đo 02/12 thấy AI vẫn viết "bận vậy mà vẫn dành thời gian…" cho học viên chỉ nhắn "em gửi bài ạ".
  if (khop.length) out.push("TỦ CHÀO (tool đã dò thấy các dòng ★ này KHỚP điều học viên vừa nhắn: PHẢI dùng ở bước Chào):",
    ...SO_THUOC.dap_hv.filter((d) => khop.includes(d.ma)).map((d) => dong("dap_hv", d, `dap_hv.${d.ma}`).replace("   - ", "   ★ ")));
  else out.push("TỦ CHÀO: (không có dòng nào: tool không dò thấy điều gì trong tin học viên vừa nhắn khớp với tủ. Tự mở lời bám đúng tin nhắn; KHÔNG nói học viên bận, gửi trễ, nản, sợ, quay nhiều lần… khi học viên không tự nói vậy)");
  if (kq === "con_loi") out.push("TỦ GỬI LẠI (chọn 1 dòng hợp nhất; không có lý do khác thì chỉ gửi lại đoạn đang sửa):", ...SO_THUOC.gui_lai.map((d) => dong("gui_lai", d, `gui_lai.${d.ma}`)));
  else {
    const g = SO_THUOC.giao.find((x) => x.ma === form.giao)?.t || sach(form.giaoKhac, 80);
    const bai = timBai(form.baiMoi), tenBai = sach(form.baiMoi, 80);
    if (g || tenBai) out.push(`GIAO TIẾP (GV chọn): ${[g, tenBai && `bài/đoạn: ${bai ? bai.ten : tenBai}`].filter(Boolean).join(" · ")}`);
    if (bai?.kho?.length) out.push("BẢNG CHỖ KHÓ CỦA BÀI MỚI (tool tra; nhắc trước 1–2 chỗ và nói vì sao không đáng sợ):", ...bai.kho.map((d, j) => `   - [kho.${j}] ${d.t}`));
    out.push("TỦ CÁCH TẬP PHẦN MỚI (chọn 1–2 dòng):", ...SO_THUOC.quy_tac_bai_moi.map((d, j) => dong("quy_tac_bai_moi", d, `quy_tac.${j}`)));
    if (kq === "dat_luu_y") out.push("TỦ CHO ĐI TIẾP KÈM LƯU Ý (chọn 1–2 dòng):", ...SO_THUOC.dat_luu_y.map((d, j) => dong("dat_luu_y", d, `dat_luu_y.${j}`)));
  }
  if (sach(form.ghiChu, 1500)) out.push(`GHI CHÚ THÊM CỦA GV (là lời GV, được phép dùng; ý nào thuộc bước nào thì đặt vào đúng bước đó): ${sach(form.ghiChu, 1500)}`);
  const text = out.join("\n");
  const trong = !dsLoi.length && !sach(form.ghiChu) && !(kq !== "con_loi" && (form.giao || sach(form.giaoKhac) || sach(form.baiMoi)));
  return { text, tatCa: text, loiText: [dsLoi.map(({ loi }) => loi.ten).join(" "), sach(form.ghiChu)].join(" "), flow: KET_QUA_S[kq].flow, kq, trong, loiCu, dapKhop: khop, soLoi: dsLoi.length, cauDua, cauTheoMa, coKhen: diemTot.length > 0 || !!khenGo,
    loiChinh: kq === "con_loi" && dsLoi.length >= 2 ? { ma: xep.chinh, ten: dsLoi[0].loi.ten, tuDua: xep.tuDua } : null, thuTuLoi: dsLoi.map((y) => y.ma), // DL-049
    clipGhi: nClip >= 2 ? Array.from({ length: nClip }, (_, i) => clipGhi[i] || "") : null, soClip: nClip };
}

/** Mã dòng AI báo đã chọn ở bản 1 chạm → lựa chọn theo dạng form Sổ thuốc (để GV mở sang Sổ thuốc chỉnh tay). Mã lạ, mã của lỗi GV không bấm thì bỏ. */
export function chonTuMa(ds, form = {}) {
  const kq = KET_QUA_S[form.kq] ? form.kq : "con_loi";
  const maLoi = new Set((Array.isArray(form.sLoi) ? form.sLoi : []).map((x) => x?.ma));
  const out = { sLoi: {}, dapHv: [], guiLai: null, quyTac: [], datLuuY: [], khoChon: [] };
  const them = (arr, v) => { if (!arr.includes(v)) arr.push(v); };
  for (const m of new Set((Array.isArray(ds) ? ds : []).map((x) => String(x).trim().replace(/^\[|\]$/g, "")))) {
    const p = m.split(".");
    if (p.length === 3 && maLoi.has(p[0]) && NHOM_THEO_KQ[kq].includes(p[1]) && timLoi(p[0])?.[p[1]]?.[+p[2]] && /^\d+$/.test(p[2])) them(out.sLoi[p[0]] ??= [], `${p[1]}.${+p[2]}`);
    else if (p.length === 2 && p[0] === "dap_hv" && SO_THUOC.dap_hv.some((d) => d.ma === p[1])) them(out.dapHv, p[1]);
    else if (p.length === 2 && p[0] === "gui_lai" && kq === "con_loi" && SO_THUOC.gui_lai.some((d) => d.ma === p[1])) out.guiLai ??= p[1];
    else if (p.length === 2 && p[0] === "quy_tac" && kq !== "con_loi" && SO_THUOC.quy_tac_bai_moi[+p[1]] && /^\d+$/.test(p[1])) them(out.quyTac, String(+p[1]));
    else if (p.length === 2 && p[0] === "dat_luu_y" && kq === "dat_luu_y" && SO_THUOC.dat_luu_y[+p[1]] && /^\d+$/.test(p[1])) them(out.datLuuY, String(+p[1]));
    else if (p.length === 2 && p[0] === "kho" && kq !== "con_loi" && timBai(form.baiMoi)?.kho?.[+p[1]] && /^\d+$/.test(p[1])) them(out.khoChon, String(+p[1]));
  }
  return out;
}

const kemLT = (nhom, ds) => (ds || []).map((d) => { const lt = loiThayCua(nhom, d.t); return lt.length ? { ...d, lt } : d; });
export const soThuocChoTienIch = () => ({ phien_ban: SO_THUOC.phien_ban, nhom: NHOM_DONG, ket_qua: Object.fromEntries(Object.entries(KET_QUA_S).map(([k, v]) => [k, v.ten])),
  dsLoi: SO_THUOC.loi.map((l) => ({ ...l, ...Object.fromEntries(Object.keys(NHOM_DONG).map((g) => [g, kemLT(`${l.ma}.${g}`, l[g])])) })),
  gui_lai: kemLT("gui_lai", SO_THUOC.gui_lai), giao: SO_THUOC.giao, quy_tac_bai_moi: kemLT("quy_tac_bai_moi", SO_THUOC.quy_tac_bai_moi), dat_luu_y: kemLT("dat_luu_y", SO_THUOC.dat_luu_y),
  khen: kemLT("khen", SO_THUOC.khen), dap_hv: kemLT("dap_hv", SO_THUOC.dap_hv), bai: SO_THUOC.bai, soLoiThay: soDongCoLoiThay(),
  diemTot: DIEM_TOT.map(({ ma, nhan, t }) => ({ ma, nhan, t })) }); // DL-048: nút điểm tốt của bản Sửa bài
