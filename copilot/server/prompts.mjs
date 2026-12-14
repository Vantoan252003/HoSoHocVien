// Câu lệnh gửi AI + kiểm tra trước khi đưa nháp cho GV. Dựa trên Policy Registry v0.2 và Sổ tay v0.9.
const HOM_NAY = () => { const d = new Date(Date.now() + 7 * 3600e3); return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`; };

/** Lịch sử dạng văn bản; dùng mã ngắn m1..mN để tiết kiệm token. */
export function lichSu(list, toiDa = 160) {
  const tail = list.slice(-toiDa);
  return tail.map((m, i) => {
    const media = [m.clip && "[gửi clip video]", m.anh && "[gửi ảnh]", m.sticker && "[sticker]"].filter(Boolean).join(" ");
    return `m${list.length - tail.length + i + 1} | ${m.t} | ${m.vai === "gv" ? "GV (thầy)" : "HV"} | ${media}${media && m.text ? " " : ""}${m.text.replace(/\n+/g, " / ")}`;
  }).join("\n");
}

/** v0.2: ngày bắt đầu của phần lịch sử AI thật sự nhìn thấy (để nói rõ phạm vi, không để AI kết luận "chưa từng"). */
export const tuNgayAI = (list, toiDa = 160) => String(list.slice(-toiDa)[0]?.t || "").split(" ")[0];
// 19/11: khung chi tiết đổi được (toiDa). Phần cũ hơn khung: hoặc có BẢN TÓM SỰ CỐ (coTomCu) hoặc AI KHÔNG thấy gì.
const PHAM_VI = (list, toiDa = 160, coTomCu = false) => `PHẠM VI: lịch sử chi tiết dưới đây gồm ${Math.min(list.length, toiDa)} tin gần nhất, bắt đầu từ ${tuNgayAI(list, toiDa) || "(không rõ)"}. ${coTomCu
  ? "Phần trước ngày đó chỉ có BẢN TÓM ĐIỀU CẦN LƯU Ý CŨ bên dưới (không đầy đủ chi tiết)."
  : "Chuyện trước ngày đó bạn KHÔNG thấy"}: không được kết luận "chưa từng", "lần đầu", "chưa bao giờ".`;

// 19/11 (bản 2): khối CẦN LƯU Ý gộp sự cố dịch vụ + chuyện đời sống + bảo lưu + cột mốc/tin vui lớn, không giới hạn thời gian.
export const LOAI_LUU_Y = ["Phàn nàn dịch vụ", "Lỗi truy cập tài liệu/video", "Chờ phản hồi lâu", "Đòi quyền lợi/hoàn phí/gia hạn", "Thái độ bực bội/thất vọng", "Dọa bỏ học",
  "Sức khoẻ/tai nạn/nhập viện", "Tang/mất mát", "Gia đình/tình cảm", "Tâm lý/nản/áp lực", "Bảo lưu/tạm dừng", "Cột mốc/tin vui lớn", "Quay lại học/chuyển giai đoạn", "Khác"];
export const NHOM_DOI_SONG = new Set(["Sức khoẻ/tai nạn/nhập viện", "Tang/mất mát", "Gia đình/tình cảm", "Tâm lý/nản/áp lực", "Bảo lưu/tạm dừng", "Cột mốc/tin vui lớn", "Quay lại học/chuyển giai đoạn"]);
// Mục tích cực/chuyển trạng thái: không có "tình trạng xử lý".
export const LOAI_TICH_CUC = new Set(["Cột mốc/tin vui lớn", "Quay lại học/chuyển giai đoạn"]);
const MAU_LUU_Y = (ma) => `{"ngay":"dd/mm/yyyy","loai":"${LOAI_LUU_Y.join("|")}","tom_tat":"...","cach_xu_ly":"thầy đã làm gì, hoặc null","tinh_trang":"Đã xử lý xong|Chưa rõ đã xử lý|Đã qua|Còn ảnh hưởng|Chưa rõ|null","muc_do":"cao|vừa|nhẹ","goi_y":"... hoặc null","nguon":["${ma}1"]}`;
const LUAT_LUU_Y = (ma) => `  · CÂU HỎI GỐC: chuyện gì trong lịch sử sẽ khiến thầy NÊN NHẮN HOẶC PHỤC VỤ KHÁC ĐI ở lần tới, dù chuyện đó tốt hay xấu? Ghi MỌI chuyện như vậy, KHÔNG giới hạn thời gian:
    - Sự cố dịch vụ: HV phàn nàn về dịch vụ/thầy/thời gian chờ; lỗi mở link/Drive/video/tài liệu; đòi quyền lợi, hoàn phí, gia hạn; bực bội, thất vọng, mỉa mai; dọa bỏ học.
    - Đời sống: bệnh, mổ, tai nạn, gãy tay chân, nhập viện, chưa khỏi; tang, mất người thân; chia tay, ly hôn, chuyện gia đình; thai sản, sinh con; áp lực công việc/thi cử; buồn, nản kéo dài.
    - Bảo lưu/tạm dừng học.
    - Quay lại học/chuyển giai đoạn: vừa quay lại học sau thời gian dài, vừa hồi phục/khỏi bệnh, chuẩn bị thi hoặc tốt nghiệp, vừa lên Grade.
    - Cột mốc/tin vui lớn: thi đậu (nhất là sau nhiều lần trượt), hoàn thành Grade, biểu diễn, đạt giải, khoe thầy thành tích; cả tin vui lớn ngoài piano (cưới, sinh con, đỗ đại học, lên chức). Tiến bộ bình thường trong bài KHÔNG tính.
    - Đọc cả Ý NGẦM: HV không nói thẳng nhưng có dấu hiệu đáng kể (nhắc thoáng qua "nhà có chuyện", "dạo này mệt quá", giọng nản dần, im lâu rồi quay lại xin lỗi…). Ghi khi đủ căn cứ, phần nhận định dùng "có vẻ".
    - KHÔNG tính: lời than nhẹ về việc tập của chính HV ("khó quá", "tập mãi chưa được"), xã giao, cảm ơn.
  · tom_tat kể ĐÚNG điều HV nói, 1–2 câu, không tô nhẹ, không thêm. Các tin cùng một chuyện trong cùng đợt gộp thành MỘT mục. **Một đợt HV nhắn liền nhau (một lần tâm sự / góp ý dài) dù nói nhiều ý vẫn là MỘT mục**: chọn loại phản ánh điều quan trọng nhất cho cách thầy nhắn lần tới, gói các ý còn lại vào tom_tat. KHÔNG tách một đợt thành nhiều mục khác loại.
  · ngay = ngày của tin gốc quan trọng nhất (code sẽ tự đối chiếu lại theo mã nguồn).
  · tinh_trang: sự cố dịch vụ ⇒ "Đã xử lý xong" CHỈ khi HV xác nhận đã ổn, còn lại "Chưa rõ đã xử lý". Đời sống/bảo lưu ⇒ "Đã qua" khi chat cho thấy đã ổn hoặc đã học lại bình thường, "Còn ảnh hưởng" khi còn tiếp diễn, còn lại "Chưa rõ". Cột mốc/tin vui và Quay lại học/chuyển giai đoạn ⇒ null.
  · muc_do: cao = trải nghiệm tệ, dọa bỏ, đòi quyền lợi, biến cố sức khoẻ/tang/mất mát lớn, cột mốc rất lớn (vd đậu sau nhiều lần trượt); vừa = bực bội rõ, chuyện gia đình/tình cảm, nản kéo dài, tin vui đáng kể; nhẹ = báo lỗi kỹ thuật một lần, bảo lưu vì đi chơi.
  · goi_y: 1 câu cách thầy nên ứng xử ở lần nhắn tới (vd "hỏi thăm sức khoẻ trước khi vào bài", "chúc mừng cột mốc này"), hoặc null.
  · nguon: mã tin (${ma}…), tối đa 4, ưu tiên câu HV nói rõ nhất.
  · Ví dụ PHẢI ghi (dù HV nói nhẹ nhàng): "do có việc cá nhân nên mình xin off đàn tới 1/11" ⇒ Bảo lưu/tạm dừng; "hnay mình quay lại tập" sau một đợt nghỉ ⇒ Quay lại học/chuyển giai đoạn; "mình không thấy video bài tập" ⇒ Lỗi truy cập tài liệu/video (nhẹ); "tuần rồi em mổ ruột thừa" ⇒ Sức khoẻ; "em đậu rồi thầy ơi" ⇒ Cột mốc/tin vui lớn; "dạo này em hơi suy" ⇒ Tâm lý/nản/áp lực.`;

/** 19/11: các khối bối cảnh thêm — Ghi chú nội bộ Pancake (mã g1…) và bản tóm sự cố của phần lịch sử cũ. */
export const ghiChuText = (ghiChu) => (ghiChu || []).map((g, i) => `g${i + 1} | ${g.t} | ${g.nguoi} | ${g.text.replace(/\n+/g, " / ")}`).join("\n");
export const suCoCuText = (kho) => (kho?.suCo || []).map((x) => `- ${x.ngay} · ${x.loai} · ${x.tom_tat}${x.cach_xu_ly ? ` · thầy đã: ${x.cach_xu_ly}` : ""}${(x.tinh_trang ?? x.trang_thai) ? ` · ${x.tinh_trang ?? x.trang_thai}` : ""}`).join("\n");

/** Danh sách cũ có mã k… để AI cập nhật trạng thái (chỉ dùng trong câu lệnh làm thẻ). */
export const suCoCuTextMa = (kho) => (kho?.suCo || []).map((x, i) => `k${i + 1} | ${x.ngay} · ${x.loai} · ${x.tom_tat}${(x.tinh_trang ?? x.trang_thai) ? ` · ${x.tinh_trang ?? x.trang_thai}` : ""}`).join("\n");
export const TINH_TRANG_CAP_NHAT = new Set(["Đã qua", "Còn ảnh hưởng", "Đã xử lý xong"]);

/** Chuẩn hoá một mục CẦN LƯU Ý (AI trả); giữ đọc được dữ liệu cũ có trang_thai. */
export function chuanLuuY(x) {
  const loai = LOAI_LUU_Y.includes(x.loai) ? x.loai : (/bảo lưu|tạm dừng/i.test(x.loai || "") ? "Bảo lưu/tạm dừng" : /biến cố/i.test(x.loai || "") ? "Sức khoẻ/tai nạn/nhập viện" : "Khác");
  const tt = String(x.tinh_trang ?? x.trang_thai ?? "");
  const tinh_trang = LOAI_TICH_CUC.has(loai) ? null : /xử lý xong|^đã xử lý/i.test(tt) ? "Đã xử lý xong" : /đã qua/i.test(tt) ? "Đã qua" : /còn ảnh hưởng/i.test(tt) ? "Còn ảnh hưởng"
    : NHOM_DOI_SONG.has(loai) ? "Chưa rõ" : "Chưa rõ đã xử lý";
  return { ...x, loai, tinh_trang, muc_do: ["cao", "vừa", "nhẹ"].includes(x.muc_do) ? x.muc_do : "vừa", goi_y: x.goi_y || null };
}

/** Bước Viết nháp vẫn dùng card.can_luu_y: lấy từ danh sách CẦN LƯU Ý (chỉ chuyện đời sống/bảo lưu/tin vui, gần 45 ngày hoặc còn ảnh hưởng). */
export function canLuuYChoViet(dsLuuY, homNay = new Date(Date.now() + 7 * 3600e3)) {
  const ngayDate = (s) => { const m = String(s || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) : null; };
  const ung = (dsLuuY || []).filter((x) => NHOM_DOI_SONG.has(x.loai)).map((x) => ({ x, d: ngayDate(x.ngay) }))
    .filter(({ x, d }) => x.tinh_trang === "Còn ảnh hưởng" || (d && homNay.getTime() - d <= 45 * 864e5))
    .sort((a, b) => (b.d ?? 0) - (a.d ?? 0));
  const x = ung[0]?.x;
  return x ? { noi_dung: x.tom_tat, goi_y: x.goi_y || "", da_qua: x.tinh_trang === "Đã qua", nguon: x.nguon || [] } : null;
}

/** Xưng hô bằng CODE, không để AI đoán: đếm cách THẦY gọi học viên trong các tin gần nhất (đây là cách Trợ lý phải dùng),
 *  và cách HV tự xưng. Tệp theo SRC-12: thầy gọi em/bạn → trẻ; chị/cô → Nữ già; anh/chú → Nam già; mẹ/ba/bé → Trẻ em/Phụ huynh. */
export function xungHo(list, gioiTinh) {
  const tu = (s) => String(s).toLowerCase().split(/[^a-zà-ỹđ]+/i).filter(Boolean);
  const GOI = { em: "em", e: "em", bạn: "bạn", chị: "chị", cô: "cô", anh: "anh", chú: "chú", bác: "bác", mẹ: "mẹ", ba: "ba", bố: "ba", bé: "bé" };
  const goi = {}, nguonGoi = {}, tuXung = {};
  const gv = list.filter((m) => m.vai === "gv").slice(-40);
  for (const m of gv) { const seen = new Set(); for (const w of tu(m.text)) { const k = GOI[w]; if (k && !seen.has(k)) { seen.add(k); goi[k] = (goi[k] ?? 0) + 1; (nguonGoi[k] ??= []).push(m); } } }
  for (const m of list.filter((x) => x.vai === "hv").slice(-40)) { const ws = tu(m.text); for (const w of ["em", "mình", "chị", "anh", "con", "tớ", "cô", "chú"]) if (ws.includes(w)) tuXung[w] = (tuXung[w] ?? 0) + 1; }
  // Nhóm "phụ huynh": thầy nói với mẹ/ba về bé
  const ph = (goi.mẹ ?? 0) + (goi.ba ?? 0) >= 2 && (goi.bé ?? 0) >= 1;
  const ung = Object.entries(goi).filter(([k]) => !["bé", "mẹ", "ba"].includes(k)).sort((a, b) => b[1] - a[1]);
  const [chinh, soLan] = ph ? [(goi.mẹ ?? 0) >= (goi.ba ?? 0) ? "mẹ" : "ba", (goi.mẹ ?? 0) + (goi.ba ?? 0)] : (ung[0] ?? [null, 0]);
  if (!chinh || soLan < 2) return null; // không đủ căn cứ → để AI/ GV chọn
  const hvX = Object.entries(tuXung).sort((a, b) => b[1] - a[1])[0]?.[0];
  const gt = /^(f|female|nữ)/i.test(gioiTinh || "") ? "Nữ" : /^(m|male|nam)/i.test(gioiTinh || "") ? "Nam" : null;
  const tep = ph ? "Trẻ em/Phụ huynh" : ["chị", "cô"].includes(chinh) ? "Nữ già" : ["anh", "chú", "bác"].includes(chinh) ? "Nam già" : gt ? `${gt} trẻ` : "Trẻ (chưa rõ nam/nữ)";
  return {
    cap: ph ? `${chinh} – thầy · nói về “bé”` : `${chinh} – thầy`, tep,
    can_cu: `Thầy gọi “${chinh}” trong ${soLan}/${gv.length} tin gần nhất${hvX ? `; học viên tự xưng “${hvX}”` : ""}${!ph && gt && !["chị", "cô", "anh", "chú", "bác"].includes(chinh) ? `; nam/nữ lấy theo hồ sơ Pancake (${gt})` : ""}`,
    nguonTin: (nguonGoi[chinh] ?? []).slice(-3), tuCode: true,
  };
}

/** Tách các buổi sửa bài bằng code (v0.2).
 *  - Mọi tin HV liền nhau (nhiều clip, chữ, sticker) = MỘT lượt gửi. Lượt có ít nhất 1 clip mới là buổi sửa bài.
 *  - Phản hồi của thầy = các tin thầy sau lượt gửi; HV chen câu NGẮN (≤ 40 ký tự, không clip: "dạ", "ok thầy") không cắt buổi.
 *  - Buổi kết thúc khi HV gửi clip mới hoặc nhắn câu dài (chuyện khác). Không dùng ngưỡng thời gian (Quy cách V1.0, SB-02 / M01). */
const CHEN_NGAN = 40;
export function tachPhien(list) {
  const out = [];
  let i = 0;
  while (i < list.length) {
    if (list[i].vai !== "hv") { i++; continue; }
    let j = i; while (j < list.length && list[j].vai === "hv") j++;
    const hv = []; for (let x = i; x < j; x++) hv.push(x);
    if (!hv.some((x) => list[x].clip)) { i = j; continue; }
    const gv = [], chen = []; let k = j;
    while (k < list.length) {
      const m = list[k];
      if (m.vai === "gv") gv.push(k);
      else if (!m.clip && (m.text || "").length <= CHEN_NGAN) chen.push(k);
      else break;
      k++;
    }
    if (gv.length) {
      const cuoiGV = gv[gv.length - 1];
      out.push({ hv, gv, chen: chen.filter((x) => x < cuoiGV), ngay: list[gv[0]].t.slice(0, 10) });
      // Tin HV chen ở đuôi (sau tin thầy cuối) có thể mở đầu lượt gửi kế tiếp ⇒ quay lại xét từ đó.
      const sauGV = chen.filter((x) => x > cuoiGV);
      i = sauGV.length ? sauGV[0] : k;
    } else i = k;
  }
  return out;
}
export function phienGanNhat(list, soPhien = 3) { return tachPhien(list).slice(-soPhien); }

/** Kiểm nguồn thô (v0.2): KHÔNG chứng minh ý nghĩa, chỉ bắt trích sai thô.
 *  - Mục nào có mã nguồn nhưng không mã nào tồn tại ⇒ nguonYeu.
 *  - Lỗi cũ: ít nhất 1 câu nguồn phải chứa 1 từ khoá của tên lỗi (tên bài, "ô 12", "pedal"…) ⇒ nếu không, nguonYeu. */
const BO_QUA = new Set(["của", "và", "khi", "hơi", "còn", "chưa", "đang", "các", "những", "một", "cho", "với", "trong", "lúc", "này", "kia", "rất", "quá", "thì", "là", "bị", "lỗi", "bài", "đoạn", "chỗ", "cần", "nên", "chút"]);
const tuKhoa = (s) => String(s || "").normalize("NFC").toLowerCase().split(/[^0-9a-zà-ỹđ]+/i).filter((w) => (w.length >= 3 || /\d/.test(w)) && !BO_QUA.has(w));
export function kiemNguon(card, list) {
  const lay = (codes) => (codes || []).map((c) => list[Number(String(c).replace(/\D/g, "")) - 1]).filter(Boolean);
  for (const muc of [card.dang_tap, card.lan_truoc, card.can_luu_y]) {
    if (muc && Array.isArray(muc.nguon) && muc.nguon.length && !lay(muc.nguon).length) muc.nguonYeu = true;
  }
  // 19/11: sự cố trong khung chi tiết. Nguồn g… (ghi chú) không kiểm ở đây; nguồn m… phải tồn tại.
  card.su_co = Array.isArray(card.su_co) ? card.su_co.filter((x) => x && x.tom_tat).map(chuanLuuY) : [];
  for (const x of card.su_co) {
    const m = (x.nguon || []).filter((c) => /^m\d+$/.test(String(c)));
    if (!(x.nguon || []).length || (m.length && !lay(m).length && m.length === (x.nguon || []).length)) x.nguonYeu = true;
  }
  for (const e of card.loi_cu || []) {
    const tin = lay(e.nguon); const kw = tuKhoa(e.ten);
    const khop = tin.some((m) => { const t = m.text.normalize("NFC").toLowerCase(); return kw.some((w) => t.includes(w)); });
    if (!tin.length || (kw.length && !khop)) e.nguonYeu = true;
  }
  return card;
}

/** v0.2: manh mối tên bài do CODE dò. Đội hay viết tên bài IN HOA (JE COMMENCE, BÀI HỌC 11, BT LUYỆN QUÃNG 8)
 *  ⇒ lấy các cụm ≥2 chữ in hoa liền nhau (hoặc "TRANG n") trong tin của thầy, mới nhất trước. */
const IN_HOA = (w) => /\p{L}/u.test(w) && w === w.toUpperCase() && w.length >= 2;
const BO_HOA = new Set(["NHEN", "NHA", "NHÉ", "HEN", "HENG", "NGHEN", "EM", "THẦY", "OK", "OKIE"]);
export function manhMoiBai(list, toiDa = 6) {
  const out = [];
  for (let i = list.length - 1; i >= 0 && out.length < toiDa; i--) {
    const m = list[i]; if (m.vai !== "gv") continue;
    const cum = []; let cur = [];
    // Dấu câu ngắt cụm (chèn "" làm vách ngăn), khoảng trắng thì không.
    const tu = m.text.replace(/[,.;:!?()"“”/]+/g, " \u0000 ").split(/\s+/).map((w) => (w === "\u0000" ? "" : w));
    for (let k = 0; k <= tu.length; k++) {
      const w = tu[k];
      const so = w && /^\d+[a-z]?$/i.test(w) && cur.length; // số đi sau cụm in hoa: "BÀI HỌC 11", "TRANG 1"
      if (w && !BO_HOA.has(w) && (IN_HOA(w) || so)) cur.push(w);
      else { if (cur.length >= 2) cum.push(cur.join(" ")); cur = []; }
    }
    if (cum.length) out.push(`m${i + 1} (${m.t.split(" ")[0]}): ${[...new Set(cum)].join(" | ")}`);
  }
  return out;
}

// ===== v0.4 (DL-021): phân loại theo 7 nhóm tác vụ chính thức (Quy cách V1.0, mục II) + luồng con của GĐ/XLVĐ =====
// KHÔNG lưu WU ở đây: WU do Audit/Payroll tra từ bảng chính sách.
export const NHOM = { SUA_BAI: "Sửa bài", CHECK: "Check trình độ", TAM_SU: "Tâm sự", GD_XLVD: "Giải đáp / Xử lý vấn đề", BAO_LUU: "Bảo lưu", GUI_TL: "Gửi tài liệu", RAU_RIA: "Râu ria" };
export const LUONG = { GIAI_DAP: "Giải đáp", XU_LY_VAN_DE: "Xử lý vấn đề" };
const THU_TU = ["CHECK", "SUA_BAI", "TAM_SU", "BAO_LUU", "GD_XLVD", "GUI_TL", "RAU_RIA"];
const CHUA_CO = "Chưa có yêu cầu mới";

/** Nhãn cho ô "Phiên này" (danh sách ghép cũ, dùng tới khi có giao diện chọn nhiều việc). */
export function nhanPhien(viec) {
  const co = (n) => viec.some((v) => v.nhom === n);
  if (co("SUA_BAI")) return co("TAM_SU") ? "Sửa bài + Tâm sự" : co("GD_XLVD") ? `Sửa bài + ${NHOM.GD_XLVD}` : "Sửa bài";
  const dau = THU_TU.find(co);
  return dau ? NHOM[dau] : "Chưa rõ";
}

/** Áp các luật ĐÃ KHÓA trong Quy cách V1.0 lên gợi ý của AI. Chỉ sửa gợi ý và ghi lý do; thầy vẫn đổi được. */
export function apLuat(viecVao) {
  const ghiChu = [];
  const ghi = (s) => { if (!ghiChu.includes(s)) ghiChu.push(s); };
  let v = viecVao.map((x) => ({ ...x }));
  const co = (n) => v.some((x) => x.nhom === n);
  for (const x of v) {
    if (x.nhom === "GUI_TL" && x.dau_hieu === "KHAC_PHUC_TRUY_CAP") { x.nhom = "GD_XLVD"; x.luong = "XU_LY_VAN_DE"; ghi("GD-03: gửi lại link để khắc phục lỗi truy cập là Xử lý vấn đề, không phải Gửi tài liệu."); }
    if (x.dau_hieu === "SAU_DONG_NHAC" && x.nhom !== "RAU_RIA") { x.nhom = "RAU_RIA"; x.luong = null; ghi("RR-03: gửi 6 dòng nhạc theo lựa chọn là Râu ria."); }
    if (x.nhom === "GD_XLVD" && x.dau_hieu === "VAN_HANH_DON_GIAN") { x.nhom = "RAU_RIA"; x.luong = null; ghi("GD-01: hỏi xác nhận vận hành đơn giản là Râu ria."); }
  }
  if (co("SUA_BAI") && v.some((x) => x.nhom === "GD_XLVD" && x.dau_hieu === "LOI_DANG_SUA")) {
    v = v.filter((x) => !(x.nhom === "GD_XLVD" && x.dau_hieu === "LOI_DANG_SUA"));
    ghi("SB-03: câu hỏi về chính lỗi/bài đang sửa nằm trong Sửa bài, không tính Giải đáp riêng.");
  }
  if (co("CHECK") && v.some((x) => x.nhom === "SUA_BAI" || (x.nhom === "GD_XLVD" && x.dau_hieu === "NHAN_XET_DAU_VAO"))) {
    v = v.filter((x) => !(x.nhom === "SUA_BAI" || (x.nhom === "GD_XLVD" && x.dau_hieu === "NHAN_XET_DAU_VAO")));
    ghi("CK-02: nhận xét kỹ thuật trong video đầu vào là nội dung của Check, không tách Sửa bài/Giải đáp.");
  }
  if (co("BAO_LUU") && co("TAM_SU")) {
    v = v.filter((x) => x.nhom !== "TAM_SU");
    ghi("BL-02: Bảo lưu không ghép Tâm sự, phần đồng cảm nằm trong Bảo lưu. Nếu tâm sự đã xử lý xong rồi thầy mới đề nghị bảo lưu thì là hai phiên nối tiếp (BL-03): thầy chỉnh lại.");
  }
  // GD-02 và trùng lặp: cùng nhóm + cùng luồng thì gộp làm một.
  const gop = new Map();
  for (const x of v) {
    const k = x.nhom + "|" + (x.luong || "");
    const g = gop.get(k);
    if (g) { g.tom_tat = [g.tom_tat, x.tom_tat].filter(Boolean).join("; "); g.nguon = [...new Set([...(g.nguon || []), ...(x.nguon || [])])]; }
    else gop.set(k, x);
  }
  return { viec: [...gop.values()].sort((a, b) => THU_TU.indexOf(a.nhom) - THU_TU.indexOf(b.nhom)), ghiChu };
}

/** Chuẩn hoá + áp luật cho phien_moi. Đọc được cả thẻ cũ (chỉ có chuỗi tac_vu). Gọi nhiều lần không đổi kết quả. */
export function xuLyPhien(card) {
  const pm = card.phien_moi ?? {};
  if (pm.tac_vu === CHUA_CO) { card.phien_moi = { ...pm, viec: [] }; return card; }
  let viec = Array.isArray(pm.viec) ? pm.viec : null;
  if (!viec) { // thẻ lưu trước v0.4
    const t = String(pm.tac_vu || "");
    viec = [["SUA_BAI", /Sửa bài/], ["CHECK", /Check/], ["TAM_SU", /Tâm sự/], ["GD_XLVD", /Giải đáp|Xử lý/], ["BAO_LUU", /Bảo lưu/], ["GUI_TL", /Gửi tài liệu/], ["RAU_RIA", /Râu ria/]]
      .filter(([, re]) => re.test(t)).map(([nhom]) => ({ nhom, ...(nhom === "GD_XLVD" ? { luong: "GIAI_DAP" } : {}) }));
  }
  viec = viec.filter((x) => NHOM[x?.nhom]).map((x) => ({ ...x, luong: x.nhom === "GD_XLVD" ? (LUONG[x.luong] ? x.luong : "GIAI_DAP") : null }));
  const lp = apLuat(viec);
  card.phien_moi = { ...pm, viec: lp.viec, ghi_chu_luat: [...new Set([...(pm.ghi_chu_luat || []), ...lp.ghiChu])], tac_vu: nhanPhien(lp.viec) };
  return card;
}


// 23/11: mẫu JSON + luật của thẻ bối cảnh, dùng chung cho lúc làm thẻ từ đầu và lúc cập nhật dần.
const MAU_VA_LUAT_THE = "Trả về DUY NHẤT một JSON theo đúng mẫu:\n{\"xung_ho\":{\"cap\":\"chị – thầy\",\"tep\":\"Nữ trẻ|Nam trẻ|Nữ già|Nam già|Trẻ em/Phụ huynh|Chưa rõ\",\"can_cu\":\"...\",\"nguon\":[\"m1\"]},\n\"dang_tap\":{\"bai\":\"tên bài hoặc null\",\"trang\":\"tr.xx NLCB hoặc null nếu chat không nói\",\"bat_dau\":\"dd/mm hoặc null\",\"so_ngay\":0,\"so_phien\":0,\"nguon\":[\"m1\"]},\n\"lan_truoc\":{\"ngay\":\"dd/mm\",\"giao\":\"...\",\"khen\":\"... hoặc null\",\"nguon\":[\"m1\"]} hoặc null,\n\"loi_cu\":[{\"ten\":\"...\",\"so_phien_lap\":0,\"trang_thai\":\"đang theo dõi|lặp nhiều lần|GV đã xác nhận hết|chưa xác minh đã hết\",\"nguon\":[\"m1\"]}],\n\"canh_bao_lap\":\"... hoặc null\",\n\"phien_moi\":{\"viec\":[{\"nhom\":\"SUA_BAI|CHECK|TAM_SU|GD_XLVD|BAO_LUU|GUI_TL|RAU_RIA\",\"luong\":\"GIAI_DAP|XU_LY_VAN_DE|null\",\"dau_hieu\":\"LOI_DANG_SUA|VAN_HANH_DON_GIAN|SAU_DONG_NHAC|KHAC_PHUC_TRUY_CAP|NHAN_XET_DAU_VAO|null\",\"tom_tat\":\"một dòng: HV cần gì\",\"nguon\":[\"m1\"]}],\"ly_do\":\"...\"}}\nQuy tắc bắt buộc:\n- Chỉ dùng thông tin có trong chat. Mỗi mục ghi mã tin (m…) làm nguồn. Không có thông tin thì ghi null, KHÔNG đoán.\n- Tệp: HV xưng em/bạn thì Nữ trẻ hoặc Nam trẻ (giới tính theo hồ sơ ở mục DỮ LIỆU HỘI THOẠI NÀY; không có thì ghi \"Chưa rõ\", KHÔNG đoán theo tên); xưng chị/cô thì Nữ già; anh/chú thì Nam già; phụ huynh nhắn thay con thì Trẻ em/Phụ huynh.\n- QUAN TRỌNG VỀ THỜI GIAN: học viên đi qua nhiều bài theo thời gian. Chỉ những gì thuộc BÀI ĐANG TẬP mới là \"hiện tại\". Bài GV đã cho qua / HV đã xong là CHUYỆN CŨ, không đưa vào lỗi cũ.\n- dang_tap, lan_truoc, loi_cu: dựa CHỦ YẾU vào mục \"CÁC BUỔI SỬA GẦN NHẤT\" bên dưới (đã tách sẵn).\n  · dang_tap.bai = (các) bài/bài tập HV đang tập theo PHIÊN GẦN NHẤT; nhiều mục thì ghép bằng \" + \". Phải ghi TÊN BÀI THẬT (vd \"JE COMMENCE (tr.1): 10 ô cuối\"). Nếu phiên gần nhất chỉ nói chung chung (\"bài mới\", \"bài phần 1\", \"10 ô cuối của bài\"…) thì LẦN NGƯỢC các phiên trước và mục MANH MỐI TÊN BÀI để tìm tên bài GV giao gần nhất mà chưa cho qua. Chỉ ghi null khi cả lịch sử không có tên bài.\n  · bat_dau = ngày GV GIAO bài đó lần đầu (thường ở phiên cũ hơn), KHÔNG phải ngày phiên gần nhất. \"Giao bài mới\" nghĩa là GV bảo chuyển sang bài khác (\"qua bài\", \"mình tập bài X\"). Câu kiểu \"bài mới mình vỡ tốt\" là khen bài HV đang tập, KHÔNG phải giao bài mới.\n  · lan_truoc = PHIÊN GẦN NHẤT: GV giao gì, khen gì.\n  · loi_cu = chỉ lỗi GV nêu trong các buổi gần nhất VÀ thuộc bài vẫn đang tập (hoặc GV dặn rõ là tiếp tục để ý ở bài sau). Nếu ở phiên gần nhất GV cho qua bài và không nêu lỗi nào cần theo dõi → loi_cu = []. KHÔNG liệt kê lỗi của bài đã xong.\n  · trang_thai lỗi: \"GV đã xác nhận hết\" chỉ khi GV nói rõ; xuất hiện từ 3 buổi trở lên ghi \"lặp nhiều lần\"; còn lại \"đang theo dõi\". Tối đa 3 lỗi.\n- canh_bao_lap: nếu một lỗi kỹ thuật lặp từ 3 phiên trở lên, viết 1 câu đời thường gợi ý báo group case khó nếu lần này vẫn còn. Không có thì null.\n- phien_moi.viec: liệt kê MỌI việc thầy cần làm cho lượt yêu cầu MỚI NHẤT của HV (một lượt có thể có nhiều việc; nhiều câu hỏi cùng loại trong một lượt là MỘT việc). 7 nhóm:\n  · SUA_BAI: HV đang học gửi bài/clip nhờ đánh giá theo lộ trình. HV chỉ gửi clip, không nói gì ⇒ SUA_BAI.\n  · CHECK: video đầu vào để đánh giá năng lực, chỉ định điểm bắt đầu (người mới, chưa vào lộ trình).\n  · TAM_SU: biến cố, tâm lý đáng kể, mất động lực đáng kể, hoặc niềm vui lớn. Lời than nhẹ không tính.\n  · GD_XLVD + luong GIAI_DAP: câu hỏi kiến thức/học thuật cần giải thích (kể cả khi trả lời ngắn được), tư vấn ngoài bài (vd chọn đàn).\n  · GD_XLVD + luong XU_LY_VAN_DE: sự cố/trở ngại cần thầy làm thêm việc ngoài việc trả lời (chưa nhận mail/tài liệu, không mở được link, sai tài khoản, gửi nhầm…). Quy tắc: thầy phải làm thêm việc gì ngoài việc trả lời ⇒ XU_LY_VAN_DE.\n  · BAO_LUU: HV xin tạm dừng/gia hạn thời gian học, dù không dùng chữ \"bảo lưu\".\n  · GUI_TL: bàn giao video khoá học, quyền truy cập theo quy trình đăng ký (HV mới đăng ký/đóng phí).\n  · RAU_RIA: xã giao, cảm ơn, xác nhận vận hành đơn giản, chọn 6 dòng nhạc.\n  dau_hieu: chỉ ghi khi đúng, còn lại null. LOI_DANG_SUA = câu hỏi về chính lỗi/bài đang sửa; VAN_HANH_DON_GIAN = hỏi xác nhận vận hành đơn giản (vd Chủ nhật có gửi bài được không); SAU_DONG_NHAC = liên quan chọn/gửi 6 dòng nhạc; KHAC_PHUC_TRUY_CAP = cần gửi lại link/tài liệu vì không truy cập được; NHAN_XET_DAU_VAO = hỏi về nhận xét kỹ thuật của video đầu vào.\n  tom_tat: kể lại đúng điều HV nói/cần, KHÔNG gợi ý thầy nên xử lý thế nào. Bảo lưu và Tâm sự không ghép.\n- Tiếng Việt đời thường, ngắn gọn, không thuật ngữ kỹ thuật.\n";

export function promptThe(list, gioiTinh, ctx = {}) {
  const ps = phienGanNhat(list);
  const nhan = ["PHIÊN GẦN NHẤT", "PHIÊN TRƯỚC ĐÓ", "PHIÊN TRƯỚC NỮA"];
  const fmt = (i) => `m${i + 1} | ${list[i].t} | ${list[i].vai === "gv" ? "GV" : "HV"} | ${list[i].clip ? "[clip] " : ""}${list[i].text.replace(/\n+/g, " / ")}`;
  const phienText = ps.length ? [...ps].reverse().map((p, idx) => `### ${nhan[idx]} (${p.ngay})\n${[...p.hv, ...p.chen, ...p.gv].sort((a, b) => a - b).map(fmt).join("\n")}`).join("\n\n") : "(Không tách được buổi sửa nào: chưa có lượt HV gửi clip rồi GV trả lời)";
  return promptTheGoc(list, gioiTinh, phienText, ctx);
}

function promptTheGoc(list, gioiTinh, phienText, { toiDa = 160, kho = null, ghiChu = [] } = {}) {
  return `Bạn là trợ lý cho giáo viên sửa bài piano online của thương hiệu Thầy Minh Piano. Đọc lịch sử chat dưới đây giữa học viên (HV) và giáo viên (GV, xưng "thầy"). Ngày hôm nay và giới tính theo hồ sơ nằm ở mục DỮ LIỆU HỘI THOẠI NÀY.
${MAU_VA_LUAT_THE}
===== DỮ LIỆU HỘI THOẠI NÀY =====
Hôm nay là ${HOM_NAY()}. Giới tính theo hồ sơ: ${gioiTinh || "không có"}.
${PHAM_VI(list, toiDa, !!kho)}

GHI CHÚ NỘI BỘ (Pancake, nhân viên viết; mã g…):
${ghiChuText(ghiChu) || "(không có)"}

ĐIỀU CẦN LƯU Ý (đã quét riêng trên TOÀN BỘ lịch sử; chỉ để hiểu bối cảnh):
${kho ? suCoCuText(kho) || "(không có gì cần lưu ý)" : "(chưa quét)"}

MANH MỐI TÊN BÀI (code dò các cụm IN HOA trong tin của thầy, mới nhất trước; có thể lẫn chữ không phải tên bài):
${manhMoiBai(list).join("\n") || "(không thấy)"}

CÁC BUỔI SỬA GẦN NHẤT (đã tách sẵn, mới nhất trước):
${phienText}

TOÀN BỘ LỊCH SỬ GẦN ĐÂY (mã | ngày giờ VN | người gửi | nội dung), dùng cho xưng hô, chuyện đời sống, sự cố, phân loại tin mới nhất:
${lichSu(list, toiDa)}`;
}

/**
 * 23/11 (founder duyệt "bộ nhớ"): CẬP NHẬT DẦN thẻ bối cảnh. Không đọc lại 240 tin: AI nhận THẺ CŨ (mã nguồn đã đổi theo
 * danh sách tin hiện tại) + vài tin ngay trước + CÁC TIN MỚI, rồi trả lại thẻ đầy đủ cùng mẫu. Code vẫn kiểm xưng hô,
 * đếm ngày/phiên, kiểm nguồn như lúc làm từ đầu. Thẻ cập nhật dần được viết lại từ đầu định kỳ (xem server.mjs).
 * @param tuViTri vị trí (0-based) của tin mới đầu tiên trong `list`
 */
export function promptCapNhatThe(theCu, list, tuViTri, gioiTinh, { ghiChu = [] } = {}) {
  const fmt = (i) => `m${i + 1} | ${list[i].t} | ${list[i].vai === "gv" ? "GV" : "HV"} | ${list[i].clip ? "[clip] " : ""}${list[i].anh ? "[ảnh] " : ""}${String(list[i].text).replace(/\n+/g, " / ").slice(0, 900)}`;
  const truoc = []; for (let i = Math.max(0, tuViTri - 15); i < tuViTri; i++) truoc.push(fmt(i));
  const moi = []; for (let i = tuViTri; i < list.length; i++) moi.push(fmt(i));
  return `Bạn là trợ lý cho giáo viên sửa bài piano online của thương hiệu Thầy Minh Piano. Bạn đang giữ THẺ BỐI CẢNH của một học viên (HV), làm từ lịch sử chat trước đây. Từ lúc đó đã có THÊM TIN MỚI. Việc của bạn: CẬP NHẬT thẻ cho đúng với tin mới, rồi trả lại thẻ ĐẦY ĐỦ.
${MAU_VA_LUAT_THE}
Quy tắc khi cập nhật:
- Mục nào tin mới KHÔNG làm thay đổi thì giữ NGUYÊN như thẻ cũ, kể cả mã nguồn.
- Tin mới có GV trả lời một buổi sửa (giao bài, khen, nêu lỗi) ⇒ VIẾT LẠI lan_truoc theo đúng buổi đó (giao, khen, nguồn lấy từ tin mới), kể cả khi cùng ngày với lan_truoc cũ: buổi sau thay buổi trước; dang_tap đổi nếu GV cho qua hoặc giao bài khác; loi_cu bỏ lỗi của bài đã qua, thêm lỗi GV vừa nêu, lỗi cũ GV nói đã hết thì ghi "GV đã xác nhận hết".
- phien_moi LUÔN tính lại theo lượt yêu cầu MỚI NHẤT của HV trong tin mới.
- Mã nguồn chỉ dùng mã có trong thẻ cũ hoặc trong hai khối tin dưới đây. Không bịa mã.

===== DỮ LIỆU =====
Hôm nay là ${HOM_NAY()}. Giới tính theo hồ sơ: ${gioiTinh || "không có"}.
GHI CHÚ NỘI BỘ (Pancake, nhân viên viết; mã g…):
${ghiChuText(ghiChu) || "(không có)"}

THẺ CŨ (JSON):
${JSON.stringify(theCu)}

VÀI TIN NGAY TRƯỚC (đã có trong thẻ cũ, chỉ để hiểu mạch):
${truoc.join("\n") || "(không có)"}

TIN MỚI (mã | ngày giờ VN | người gửi | nội dung):
${moi.join("\n")}`;
}

export function promptHoi(list, gioiTinh, cauHoi, { toiDa = 160, kho = null, ghiChu = [] } = {}) {
  return `Bạn trả lời câu hỏi của giáo viên về MỘT học viên, chỉ dựa trên lịch sử chat dưới đây. Hôm nay ${HOM_NAY()}.
Quy tắc: trả lời 1–3 câu, tiếng Việt đời thường; ghi mã tin (m…) hoặc mã ghi chú (g…) làm nguồn. Câu hỏi về chuyện cũ: xem cả ĐIỀU CẦN LƯU Ý CŨ và TÓM LƯỢC CŨ (nói rõ "theo bản tóm phần chat cũ"). Không tìm thấy thì nói "Không thấy" (không được nói là chưa từng có; phạm vi đã đọc sẽ được ghi thêm tự động). Không viết tin nhắn gửi học viên (nếu được nhờ, nói: "Thầy dùng nút Viết câu trả lời bên dưới nhé"). Không nhận xét lỗi trong video (nói: "Em chưa xem được video, thầy xem clip giúp em").
${PHAM_VI(list, toiDa, !!kho)}
Trả về DUY NHẤT JSON: {"tra_loi":"...","nguon":["m1"]}
GHI CHÚ NỘI BỘ (Pancake):
${ghiChuText(ghiChu) || "(không có)"}
ĐIỀU CẦN LƯU Ý CŨ (tóm từ chat trước khung chi tiết):
${kho ? suCoCuText(kho) || "(không có gì cần lưu ý)" : "(chưa đọc phần cũ)"}
TÓM LƯỢC CŨ:
${(kho?.tomLuoc || []).map((x) => `- ${x}`).join("\n") || "(không có)"}
Giới tính theo hồ sơ: ${gioiTinh || "không có"}
LỊCH SỬ CHAT:
${lichSu(list, toiDa)}
CÂU HỎI: ${String(cauHoi).slice(0, 500)}`;
}

const THU = { 0: "Chủ nhật", 1: "thứ 2", 2: "thứ 3", 3: "thứ 4", 4: "thứ 5", 5: "thứ 6", 6: "thứ 7" };
export function ngayHen(n) {
  const d = new Date(Date.now() + 7 * 3600e3 + n * 864e5);
  return { thu: THU[d.getUTCDay()], dm: `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}` };
}

/**
 * @param ref (20/11, tuỳ chọn) { soTay, caMau } — SỔ TAY SỬA BÀI chưng cất từ REF + 2–3 ca mẫu thật gần nhất.
 *        Không truyền ⇒ câu lệnh y như cũ (bản A khi chấm mù).
 */
export function promptViet(card, form, tinMoiNhat, ref = null) {
  const flows = ["Chưa đạt, sửa lại đoạn đang tập rồi gửi lại", "Đạt, cho qua bài/đoạn mới nhưng nhắc lỗi nhỏ cần theo dõi", "Đạt, cho qua bài, không có lỗi cần sửa"];
  const h = ngayHen(Number(form.hen) || 3);
  const t = String(form.tacVu || "Sửa bài");
  const olds = (form.loiCu || []).map((x) => `- ${x.ten}: ${x.trangThai}`).join("\n") || "(không có)";
  return `Bạn viết tin nhắn trả lời học viên piano online, theo giọng Thầy Minh Piano. Giáo viên (GV) đã xem clip và quyết định nội dung; bạn chỉ diễn đạt lại thành lời nhắn tự nhiên.
GIỌNG THẦY MINH: có nghề nhưng không phô nghề; ấm, thẳng thắn, tử tế; văn nói, câu ngắn vừa; không giọng quảng cáo, không giáo điều, không khen sáo.
QUY TẮC CỨNG:
- Xưng "thầy", gọi người nhận theo đúng cặp xưng hô: ${card?.xung_ho?.cap || "theo lịch sử"}.${/Phụ huynh/.test(card?.xung_ho?.tep || "") ? card.xung_ho.goi ? goiPhuHuynh(card.xung_ho.goi) : ' Đang nói với phụ huynh về con; gọi phụ huynh là "mẹ"/"ba" theo lịch sử, nói về "bé".' : ""}
- Viết tắt nhẹ (e, ko, đc, nha) chỉ khi học viên xưng em; với chị/anh/cô/chú/phụ huynh viết đầy đủ, lịch sự.
${ref ? "- 3 đến 8 bong bóng ngắn theo KHUNG trong sổ tay (mở → khen cụ thể → lỗi → vì sao → thuốc → giao bài → hẹn). Không tiêu đề, không gạch đầu dòng; được đánh số lỗi \"1. 2.\" khi có từ 2 lỗi." : "- 2 đến 5 bong bóng chat, mỗi bong bóng một nhịp: hỏi han/khen → lỗi → cách tập → hẹn. Không tiêu đề, không đánh số, không gạch đầu dòng."}
- Chỉ khen đúng điều GV ghi. GV để trống phần khen thì chỉ ghi nhận nỗ lực, không bịa lời khen kỹ thuật.
- Không viết như đã tự xem video; nguyên nhân lỗi nếu nói thì dùng "có thể", "thường là".
- Không bịa số lần tập, tốc độ BPM, tên clip Gallery; không hứa gửi video riêng, bảo lưu, ưu đãi hay quyền lợi.
- Tối đa 3 lỗi trọng tâm. Không bịa lỗi khi GV chọn "Đạt, qua bài".
- Hẹn đúng ngày GV chọn: ${h.thu} (${h.dm}).
${card?.can_luu_y ? `- CHUYỆN CẦN LƯU Ý: ${card.can_luu_y.noi_dung} Gợi ý: ${card.can_luu_y.goi_y || ""} Nếu chưa được hỏi thăm sau chuyện này thì bong bóng đầu xử lý phần con người trước, ngắn gọn, không khơi lại chi tiết.` : ""}
${/Tâm sự/.test(t) ? "- Phiên có phần TÂM SỰ: phản hồi cảm xúc thật, tháo áp lực trước, rồi mới nói chuyện tập; không ép tiến độ." : ""}
${/Giải đáp/.test(t) ? "- Phiên có phần GIẢI ĐÁP/XỬ LÝ: trả lời câu hỏi hoặc báo cách xử lý vấn đề thành một bong bóng riêng, đúng ý GV, không thêm thông tin hay cam kết GV không nói." : ""}
${ref?.giongKhac ? `${ref.giongKhac}
` : ""}${ref ? `${ref.soTay}
${ref.giong ? `
${ref.giong}
(Sổ giọng văn ở trên là giọng và cách khéo; khi khác sổ tay thì theo SỔ GIỌNG VĂN. Mọi chẩn đoán, vị trí, số ô, tên bài, cách tập vẫn CHỈ lấy từ THÔNG TIN GV NHẬP.)
` : ""}
CA MẪU THẬT (gần nhất với buổi này): học KHUNG, cách chỉ lỗi, cách giải thích, cách giao thuốc và giọng văn. KHÔNG chép nguyên câu; KHÔNG lấy vị trí lỗi, tên bài, số ô, ngày hẹn của ca mẫu — những thứ đó chỉ lấy từ THÔNG TIN GV NHẬP. ${ref.giong ? "Đùa chỉ theo mục 3 của sổ giọng văn, khi bối cảnh cho phép." : "Câu đùa trong ca mẫu chỉ để thấy nhịp; lượt này KHÔNG đùa."}
${ref.caMau}
` : ""}THÔNG TIN GV NHẬP:
- Bài này: ${flows[Number(form.flow) || 0]}
- Khen: ${form.khen || "(để trống)"}
- Lỗi cũ:
${olds}
- Lỗi mới: ${form.loiMoi || "(không)"}
- Cần tập: ${form.canTap || "(không)"}
${form.extra ? `- Ý chính phần ${/Tâm sự/.test(t) ? "tâm sự" : "giải đáp"}: ${form.extra}` : ""}
- Ghi chú thêm: ${form.ghiChu || "(không)"}
BỐI CẢNH: đang tập ${card?.dang_tap?.bai || "(chưa rõ)"}; lần trước giao: ${card?.lan_truoc?.giao || "(chưa rõ)"}.
TIN MỚI NHẤT CỦA HỌC VIÊN: ${tinMoiNhat || "[chỉ gửi clip]"}
Trả về DUY NHẤT JSON: {"bubbles":["...","..."]}`;
}

/**
 * 20/11 · BẢN C (sau chấm mù vòng 1, founder duyệt "Duyệt cả hai"). Khác bản A/B:
 *  - GV gõ GHI CHÚ TỰ DO (chẩn đoán + thuốc + giao bài); AI KHÔNG tự chẩn đoán, KHÔNG tự kê thuốc.
 *  - Tool tự mang BỐI CẢNH: lần trước thầy dặn gì, lỗi đang theo dõi, chuyện cần lưu ý, tin gần đây, học viên vừa nhắn.
 *  - Giọng: SỔ GIỌNG VĂN (nền thầy Dũng + gia vị Thầy Minh, cặp "Đừng viết → Viết") + 2 ca mẫu có ghi rõ học gì.
 *  - Được đùa nhẹ về chính bài tập (trừ khi khongDua).
 * Xem docs/copilot/RANH_GIOI_AI_GV_SUA_BAI.md.
 * @param boiCanh { lanTruoc, tinGanDay, hvVuaNhan, luuY } — chữ đã soạn sẵn
 * @param ref { giong, caMau, vietTat? } — vietTat (02/12, sổ giọng mới) thay câu luật viết tắt mặc định
 */
export function promptVietC(card, form, boiCanh = {}, ref = {}) {
  const ketQua = ["Chưa đạt: tập lại rồi gửi lại", "Đạt: cho qua bài/đoạn mới, còn lỗi nhỏ nhắc theo dõi", "Đạt: cho qua bài, không có lỗi cần sửa"][Number(form.flow) || 0];
  const h = ngayHen(Number(form.hen) || 3);
  const cap = card?.xung_ho?.cap || "theo lịch sử";
  const loiCu = (card?.loi_cu || []).map((x) => `- ${x.ten} (${x.trang_thai || "đang theo dõi"})`).join("\n");
  return `Bạn viết tin nhắn sửa bài gửi học viên piano online, thay mặt giáo viên (GV) của thương hiệu Thầy Minh Piano. GV đã xem clip và quyết định nội dung trong GHI CHÚ GV. Việc của bạn là phần KHÉO: câu mở bám vào học viên, nối với lần trước, thứ tự, giải thích vì sao, và giọng văn.

RANH GIỚI (bắt buộc):
- Chẩn đoán và thuốc CHỈ lấy từ GHI CHÚ GV: không thêm lỗi, vị trí, số lần tập, tốc độ, cách tập, hay chỗ khó của bài mới mà GV không ghi. Bạn không xem clip.
- Không hứa bảo lưu, gia hạn, tặng ngày, video riêng, bỏ bài, sách mới.
- Xưng "thầy", gọi theo cặp xưng hô: ${cap}. ${ref.vietTat || "Viết tắt nhẹ (e, ko, đc) chỉ khi học viên xưng em."}${/Phụ huynh/.test(card?.xung_ho?.tep || "") ? card.xung_ho.goi ? goiPhuHuynh(card.xung_ho.goi) : ' Đang nói với phụ huynh về con: gọi phụ huynh theo lịch sử, nói về "bé".' : ""}
- Hẹn đúng ngày GV chọn: ${h.thu} (${h.dm}). Viết kiểu thầy hay nhắn ("${h.thu === "Chủ nhật" ? "CN" : "T" + h.thu.slice(-1)}", "${h.thu} này"), không cần ghi ngày/tháng.
- Nếu GHI CHÚ GV có ghi gửi kèm hình hoặc clip hướng dẫn thì giới thiệu ngắn đúng chỗ ("em xem hình này nè"); không ghi thì không nhắc.
${form.khongDua ? "- Lượt này KHÔNG đùa." : "- Được đùa nhẹ về chính bài tập hoặc clip theo mục ĐÙA của sổ giọng văn, nếu bối cảnh cho phép."}

${ref.giong || ""}

${ref.caMau ? `CA MẪU THẬT (học GIỌNG và CÁCH CHỌN, không chép câu; không lấy lỗi, tên bài, số ô, ngày của ca mẫu):\n${ref.caMau}\n` : ""}
===== BUỔI SỬA BÀI NÀY =====
KẾT QUẢ GV CHỌN: ${ketQua}
GHI CHÚ GV (GV gõ nhanh; đây là toàn bộ chẩn đoán và thuốc được phép dùng):
${String(form.ghiChuGV || "").trim() || "(trống)"}

BỐI CẢNH TOOL TỰ LẤY (để mở lời, nối lần trước và chọn giọng; KHÔNG phải nguồn chẩn đoán mới):
- Đang tập: ${card?.dang_tap?.bai || "(chưa rõ)"}
- Lần trước thầy đã dặn:
${boiCanh.lanTruoc || "(không thấy)"}
- Lỗi đang theo dõi:
${loiCu || "(không có)"}
- Chuyện cần lưu ý về học viên:
${boiCanh.luuY || "(không có)"}
- Tin gần đây (cũ → mới):
${boiCanh.tinGanDay || "(không có)"}
HỌC VIÊN VỪA NHẮN KÈM CLIP: ${boiCanh.hvVuaNhan || "[chỉ gửi clip]"}

Trả về DUY NHẤT JSON: {"bubbles":["...","..."]}`;
}

/**
 * 02/12 · PHƯƠNG ÁN "SỔ THUỐC" (ban "S"). Founder cho đổi luật bản C: tool gợi ý các dòng thầy thường kê (server/so-thuoc.json),
 * GV bấm chọn, AI viết đúng những dòng đó cho thật sâu (nguyên nhân, vì sao, cách tập, liều, điều kiện, gửi gì) theo 1 trong 3 khung:
 * Còn lỗi / Đạt, còn lưu ý / Qua bài. 02/12 (anh Dũng duyệt kiểu A, DL-039): cả 3 khung đi đúng 6 bước
 * Chào → Khen → Chê → Lý do phải tập → Sửa → Hẹn; nhiều lỗi thì chê hết → lý do → sửa; AI ghi bước của từng bong bóng. AI vẫn KHÔNG tự chẩn đoán, không thêm cách tập hay con số ngoài dòng GV chọn.
 * @param noiDung chữ do noiDungS() (server/so-thuoc.mjs) soạn từ lựa chọn của GV
 */
const KHUNG_S = {
  con_loi: `KHUNG "CÒN LỖI" (chưa qua bài) — 6 BƯỚC, bắt buộc ĐÚNG THỨ TỰ, không đảo, không quay lại bước trước:
1. CHÀO: phản ứng với điều học viên vừa nhắn hoặc vừa làm (mục BƯỚC 1).
2. KHEN: ghi nhận đúng điều đã làm được (mục BƯỚC 2). Khen xong mới được chê.
3. CHÊ: nêu HẾT các lỗi, lỗi nặng nhất trước và nói rõ nó nặng nhất; mỗi lỗi nói rõ vị trí GV ghi, kèm nguyên nhân và lời trấn an nếu GV có chọn. Bước này CHƯA nói cách sửa.
4. LÝ DO PHẢI TẬP: vì sao phải sửa các lỗi vừa nêu (mục BƯỚC 4), nói bằng lời đời thường, gắn với hành trình chứ không trách.
5. SỬA: cách tập từng bước + liều và điều kiện đi tiếp (mục BƯỚC 5), lần lượt theo thứ tự lỗi; mỗi lỗi nhắc ngắn là đang sửa chỗ nào, nói cụ thể để học viên làm theo được ngay.
6. HẸN: nói rõ lần sau gửi gì (dòng GỬI LẠI), rồi hẹn ngày. KHÔNG nói là qua bài.`,
  dat_luu_y: `KHUNG "ĐẠT, CÒN LƯU Ý" — 6 BƯỚC, bắt buộc ĐÚNG THỨ TỰ, không đảo, không quay lại bước trước:
1. CHÀO: phản ứng với điều học viên vừa nhắn hoặc vừa làm (mục BƯỚC 1).
2. KHEN: khen cụ thể phần đã đạt (mục BƯỚC 2) và nói rõ là đạt, được đi tiếp. Khen xong mới được chê.
3. CHÊ (nhẹ tay): nêu HẾT các lưu ý a, b, c kèm vị trí GV ghi và lời trấn an nếu GV có chọn. Bước này CHƯA nói cách sửa.
4. LÝ DO PHẢI TẬP: vì sao nên sửa các lưu ý đó (mục BƯỚC 4).
5. SỬA: cách sửa song song khi tập phần mới (mục BƯỚC 5); nói rõ KHÔNG bắt quay lại bài này.
6. HẸN: giao phần tiếp theo (dòng GIAO TIẾP) + báo trước chỗ khó + cách tập phần mới nếu có; lần sau gửi gì nếu GV có chọn; rồi hẹn ngày.`,
  qua_bai: `KHUNG "QUA BÀI" — bắt buộc ĐÚNG THỨ TỰ (không có bước Chê, Lý do phải tập, Sửa):
1. CHÀO: phản ứng với điều học viên vừa nhắn hoặc vừa làm (mục BƯỚC 1).
2. KHEN: khen cụ thể (mục BƯỚC 2), chúc mừng hoàn thành bài/đoạn. KHÔNG bịa lỗi, không chê gì.
6. HẸN: giao bài/đoạn mới đúng số ô GV chọn (dòng GIAO TIẾP); báo trước chỗ khó GV chọn và vì sao không đáng sợ; cách tập phần mới; rồi hẹn ngày.
(Chỉ khi GHI CHÚ THÊM CỦA GV có góp ý thì nói góp ý đó sau bước Khen, theo thứ tự Chê → Lý do phải tập → Sửa.)`,
};
/** 02/12 (anh Dũng duyệt, DL-040): nháp phải mang CÁCH NÓI của Thầy Minh / Tuấn Vinh chứ không chép câu tóm ý của sổ.
 *  Đã thử: dặn "đừng chép" hoặc để lời thầy bên cạnh ý đều không ăn thua; chỉ khi lời thầy là nội dung chính, ý nằm trong ngoặc thì AI mới viết ra giọng thầy. */
const CACH_NOI_S = `CÁCH NÓI (quan trọng ngang RANH GIỚI):
- Nhiều ý GV chọn được đưa dưới dạng LỜI THẦY trong ngoặc kép “…”: đó là câu thật Thầy Minh, thầy Tuấn Vinh, thầy Dũng đã nhắn cho học viên khác khi nói đúng ý đó. Tin nhắn của bạn phải nghe như chính các câu đó: giữ từ ngữ, từ đệm, nhịp câu, hình ảnh của lời thầy; chỉ sửa cho khớp ca này và nối các câu cho liền mạch. Có 2 câu thì chọn 1 hoặc trộn.
- Phần "(ý: …)" đi sau lời thầy cho biết phải đủ nội dung gì (vị trí, con số, điều kiện). KHÔNG dùng câu chữ của phần ý. Lời thầy có chi tiết mà phần ý không có (thêm bước, thêm số lần, thêm điều kiện) thì KHÔNG mang sang.
- Chi tiết riêng của ca cũ trong lời thầy KHÔNG mang sang: tên bài, số ô, phút giây, tay nào, ngón nào, cách xưng hô (chị, anh, cô, con, bạn). Xưng hô, vị trí, con số lấy theo ca này. Dấu "…" trong lời thầy là chỗ đã lược bớt.
- Ý nào chưa có lời thầy (chỉ có chữ thường) thì nói theo đúng kiểu của các lời thầy quanh nó; không viết kiểu sổ tay, không nối ý bằng dấu chấm phẩy.
- Từ đệm cuối câu theo mục 10 của sổ giọng: khoảng 2/3 số bong bóng có từ đệm (nè, nha, nhé, nhen, hen, đó, á, luôn), đổi từ giữa các bong bóng. "ạ" chỉ khi gọi chị / anh / cô / chú; học viên xưng em thì không dùng "ạ".
- Từ làm rõ bệnh, rõ thuốc theo mục 11 của sổ giọng: chỉ bệnh bằng "thầy thấy… đang bị…"; vì sao bằng "vì… / là do…" (không nói "nguyên nhân là", "lý do là"); hậu quả bằng "về sau… / mai mốt…"; vào thuốc bằng "giờ mình… / em thử… / thay vì…"; từng bước "đầu tiên… sau đó… rồi mới…"; liều bằng "… lần đúng liên tục", "khi nào… thì mới…"; nhấn bằng "nhớ / chú ý / chỉ cần / nhất là…".
`;
/** 02/12 (DL-039): các bước của một lượt sửa bài, đúng thứ tự. AI ghi bước của từng bong bóng vào "p". BẢN SAO ở extension/content.js. */
export const THU_TU_BUOC = ["chao", "khen", "che", "ly_do", "sua", "hen"];
export const TEN_BUOC = { chao: "Chào", khen: "Khen", che: "Chê", ly_do: "Lý do", sua: "Sửa", hen: "Hẹn" };
/** Bong bóng AI trả về (chuỗi, hoặc {p: bước, t: chữ}) → { bubbles: [chữ], buoc: [mã bước | null] }, đã bỏ bong bóng rỗng. */
export function tachBuoc(ds) {
  const bubbles = [], buoc = [];
  for (const b of Array.isArray(ds) ? ds : []) {
    const t = String((b && typeof b === "object" ? b.t ?? b.text : b) ?? "").trim(); if (!t) continue;
    const p = b && typeof b === "object" ? String(b.p ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
    bubbles.push(t); buoc.push(THU_TU_BUOC.includes(p) ? p : null);
  }
  return { bubbles, buoc };
}
/** Kiểm thứ tự bước (kiểu A: chê hết → lý do → sửa ⇒ bước chỉ được đi tới, không quay lại). Trả [đạt?, mô tả] hoặc null nếu không có nhãn bước. */
export function kiemThuTu(buoc) {
  const ds = (Array.isArray(buoc) ? buoc : []).map((p, i) => ({ p, i })).filter((x) => THU_TU_BUOC.includes(x.p));
  if (!ds.length) return null;
  let cao = ds[0];
  for (const x of ds) {
    if (THU_TU_BUOC.indexOf(x.p) < THU_TU_BUOC.indexOf(cao.p)) return [false, `Sai thứ tự: bong bóng ${x.i + 1} (${TEN_BUOC[x.p]}) nằm sau bong bóng ${cao.i + 1} (${TEN_BUOC[cao.p]})`];
    cao = x;
  }
  return [true, "Đúng thứ tự Chào → Khen → Chê → Lý do → Sửa → Hẹn"];
}
export function promptVietS(card, form, noiDung, boiCanh = {}, ref = {}) {
  const kq = KHUNG_S[form.kq] ? form.kq : "con_loi";
  const h = ngayHen(Number(form.hen) || 3);
  const cap = card?.xung_ho?.cap || "theo lịch sử";
  const loiCu = (card?.loi_cu || []).map((x) => `- ${x.ten} (${x.trang_thai || "đang theo dõi"})`).join("\n");
  return `Bạn viết tin nhắn sửa bài gửi học viên piano online, thay mặt giáo viên (GV) của thương hiệu Thầy Minh Piano. GV đã xem clip và CHỌN nội dung trong mục NỘI DUNG GV CHỌN (lấy từ sổ thuốc của Thầy Minh và các thầy giỏi nhất). Việc của bạn: biến các dòng đó thành tin nhắn của một người thầy thật — sâu, cụ thể, có vì sao, có cách tập làm theo được ngay, có liều và điều kiện đi tiếp — đúng giọng văn.

RANH GIỚI (bắt buộc):
- Mọi chẩn đoán, vị trí, nguyên nhân, cách tập, số lần, tốc độ CHỈ lấy từ NỘI DUNG GV CHỌN. Không thêm lỗi, vị trí, cách tập hay con số khác. Bạn không xem clip.
- PHẢI dùng hết các dòng GV chọn (diễn đạt lại tự nhiên, được gộp các dòng CÙNG một bước; KHÔNG đổi thứ tự các bước), không liệt kê máy móc như biên bản.
- Mỗi bong bóng một ý, ngắn như tin nhắn thật (khoảng 30–150 ký tự). TỐI ĐA 10 bong bóng, đếm lại trước khi trả. Sắp vượt 10 thì gộp theo thứ tự: lời trấn an vào bong bóng chê của lỗi đó; liều vào bong bóng cách tập của lỗi đó; rồi mới gộp các lỗi của cùng một bước vào một bong bóng (đánh số "1. 2." hoặc "a, b").
- Câu "đa số học viên…" chỉ nói khi có trong dòng GV chọn, và không tự thêm con số phần trăm.
- Không hứa bảo lưu, gia hạn, tặng ngày, video riêng, bỏ bài, sách mới. Không xin lỗi thay thầy.
- Xưng "thầy", gọi theo cặp xưng hô: ${cap}. ${ref.vietTat || "Viết tắt nhẹ (ko, đc) chỉ khi học viên xưng em."}${/Phụ huynh/.test(card?.xung_ho?.tep || "") ? card.xung_ho.goi ? goiPhuHuynh(card.xung_ho.goi) : ' Đang nói với phụ huynh về con: gọi phụ huynh theo lịch sử, nói về "bé".' : ""}
- Hẹn đúng ngày GV chọn: ${h.thu} (${h.dm}). Viết kiểu thầy hay nhắn ("${h.thu === "Chủ nhật" ? "CN" : "T" + h.thu.slice(-1)}", "${h.thu} này"), không cần ghi ngày/tháng.
- Video, hình hướng dẫn: chỉ nhắc khi GV có ghi.
- Dùng từ của đội (mục TỪ NGỮ CỦA ĐỘI trong sổ giọng): việc luyện đàn nói "tập" (tập lại, tập tiếp, tập 4 ô), không nói "làm lại / làm tiếp / làm bài"; "trả bài" chứ không "nộp bài".
${form.khongDua ? "- Lượt này KHÔNG đùa." : "- Được đùa nhẹ về chính bài tập hoặc clip theo mục ĐÙA của sổ giọng văn, nếu bối cảnh cho phép."}

${ref.loiThay ? CACH_NOI_S + "\n" : ""}${KHUNG_S[kq]}

${ref.giong || ""}

${ref.caMau ? `CA MẪU THẬT (học GIỌNG và CÁCH CHỌN, không chép câu; không lấy lỗi, tên bài, số ô, ngày của ca mẫu):\n${ref.caMau}\n` : ""}
===== NỘI DUNG GV CHỌN (toàn bộ nội dung chuyên môn được phép dùng) =====
${noiDung}

BỐI CẢNH TOOL TỰ LẤY (để mở lời, nối lần trước và chọn giọng; KHÔNG phải nguồn chẩn đoán mới):
- Đang tập: ${card?.dang_tap?.bai || "(chưa rõ)"}${card?.dang_tap?.so_ngay ? ` · đã ${card.dang_tap.so_ngay} ngày, ${card.dang_tap.so_phien ?? "?"} lần sửa ở bài này` : ""}
- Lần trước thầy đã dặn:
${boiCanh.lanTruoc || "(không thấy)"}
- Lỗi đang theo dõi:
${loiCu || "(không có)"}
- Chuyện cần lưu ý về học viên:
${boiCanh.luuY || "(không có)"}
- Tin gần đây (cũ → mới):
${boiCanh.tinGanDay || "(không có)"}
HỌC VIÊN VỪA NHẮN KÈM CLIP: ${boiCanh.hvVuaNhan || "[chỉ gửi clip]"}

Trả về DUY NHẤT JSON: {"bubbles":[{"p":"chao","t":"..."},{"p":"khen","t":"..."}]}
"p" là bước của bong bóng, một trong: chao | khen | che | ly_do | sua | hen. Mỗi bong bóng thuộc đúng MỘT bước; các bong bóng xếp đúng thứ tự bước của khung.`;
}

/**
 * 02/12 (anh Dũng duyệt, DL-041) · BẢN "1 CHẠM". GV chỉ cho BỆNH (bấm lỗi + ghi vị trí) và xác nhận lỗi cũ còn / hết;
 * AI TỰ KÊ nguyên nhân, lý do, cách tập, liều từ tủ thuốc của các lỗi đó (noiDungT ở server/so-thuoc.mjs) và được sáng tạo thêm.
 * Đích: thành tố 1 (nối đúng phiên trước), 2 (cảm xúc), 3 (rõ bệnh, rõ thuốc). AI vẫn KHÔNG xem clip: không thêm lỗi, không thêm vị trí.
 * Trả JSON có "ke" (đơn AI kê, kèm mã dòng đã chọn) để GV soát và mở sang Sổ thuốc chỉnh tay.
 */
const KHUNG_T = {
  con_loi: `KHUNG 6 BƯỚC · CÒN LỖI (đúng thứ tự, không đảo): 1. CHÀO → 2. KHEN → 3. CHÊ (nêu HẾT các lỗi, lỗi nặng nhất trước, kèm nguyên nhân; lời trấn an đặt NGAY trong bong bóng chê; chưa nói cách sửa) → 4. LÝ DO PHẢI TẬP → 5. SỬA (cách tập + liều, lần lượt từng lỗi) → 6. HẸN (lần sau gửi gì, câu tin tưởng, ngày hẹn). KHÔNG nói là qua bài.`,
  dat_luu_y: `KHUNG 6 BƯỚC · ĐẠT, CÒN LƯU Ý (đúng thứ tự, không đảo): 1. CHÀO → 2. KHEN (khen phần đã đạt, nói rõ là đạt, được đi tiếp) → 3. CHÊ nhẹ (nêu HẾT các lưu ý a, b, c; chưa nói cách sửa) → 4. LÝ DO PHẢI TẬP → 5. SỬA (sửa song song khi tập phần mới; nói rõ KHÔNG bắt quay lại bài này) → 6. HẸN (giao phần tiếp theo, báo trước 1–2 chỗ khó nếu có bảng, cách tập phần mới, câu tin tưởng, ngày hẹn).`,
  qua_bai: `KHUNG · QUA BÀI (đúng thứ tự): 1. CHÀO → 2. KHEN (chúc mừng hoàn thành bài/đoạn; KHÔNG bịa lỗi, không chê gì) → 6. HẸN (giao bài/đoạn mới, báo trước 1–2 chỗ khó nếu có bảng và vì sao không đáng sợ, cách tập phần mới, câu tin tưởng, ngày hẹn). Không có bước Chê, Lý do, Sửa, trừ khi GHI CHÚ THÊM CỦA GV có góp ý.`,
};
/** 02/12 (anh Dũng duyệt, DL-045): giọng của nháp theo MỨC THÂN. Nguồn mức thân do server/sua-bai-t.mjs quyết:
 *  GV bấm chọn → nhãn Chemistry quản lý đã gán (chỉ đọc; xanh = thân, vàng = lịch sự, đỏ = nghiêm) → AI tự xét qua tin nhắn. */
const MUC_THAN_T = {
  than: `GIỌNG LƯỢT NÀY: THÂN. Được gần gũi hơn với học trò thân: có thể "kkk" một hai chỗ, đùa nhẹ theo chính điều học viên từng kể trong tin nhắn (chỉ lấy trong bối cảnh, không bịa). Thân nhưng vẫn là lời một người thầy chuyên nghiệp, đứng đắn: KHÔNG tiếng lóng ("ngó", "tám", "chém gió"…), không nhân hoá bài nhạc cho dễ thương; kéo dài chữ thì theo đúng dòng "Kéo dài chữ" ở mục CÁCH NÓI. Vẫn đủ các bước và đủ thuốc.`,
  lich_su: `GIỌNG LƯỢT NÀY: LỊCH SỰ, CÒN KHOẢNG CÁCH. Ấm, có từ đệm, nhưng KHÔNG tiếng lóng, KHÔNG "kkk", không đùa, không đùa về chuyện riêng của học viên. Tin nhắn gửi kèm có tâm sự thì vẫn đáp lại tử tế, đúng điều học viên viết (mục CÂU CHÀO).`,
  cang: `GIỌNG LƯỢT NÀY: NGHIÊM. Quan hệ đang căng: tôn trọng, gọn, đi thẳng vào việc; KHÔNG đùa, KHÔNG tiếng lóng, KHÔNG "kkk" hay "^^"; nói rõ thầy sẽ theo sát. Tin nhắn gửi kèm có tâm sự thì ghi nhận ngắn gọn, tôn trọng, rồi vào việc.`,
  tu_xet: `GIỌNG LƯỢT NÀY: BẠN TỰ XÉT qua "Tin gần đây". Học viên có CHỦ ĐỘNG đùa với thầy, kể chuyện riêng, dùng "kkk / haha" với thầy không? Có bằng chứng rõ thì nói gần gũi hơn như với học trò thân (có thể "kkk" một hai chỗ, đùa nhẹ theo chuyện học viên kể; vẫn là lời một người thầy chuyên nghiệp, không tiếng lóng). Chỉ lịch sự theo công thức (cảm ơn, ạ, emoji) thì KHÔNG tính là thân: giữ ấm, không lóng, không đùa. Có dấu hiệu bực hoặc mỉa với thầy / trung tâm thì nghiêm túc, không đùa (cang); học viên buồn, nản, mệt, tâm sự thì KHÔNG phải căng: giữ mức lịch sự, ấm. Không chắc thì giữ mức lịch sự. Ghi mức bạn chọn vào "muc_than" (than | lich_su | cang) và lý do một câu vào "vi_sao".`,
};
/** 02/12 (DL-045): "mỗi lượt một kiểu" để hai học viên không nhận hai tin giống nhau. kieu = { nuoc: [2], mo: [], chuyen: [], ket: [] } do server/kho-cau.mjs bốc.
 *  Đo 02/12: câu mẫu cố định trong câu lệnh ("thầy ví dụ nhé", "tập kiểu này vài hôm…", câu hóng bài) bị AI chép lại ở mọi nháp ⇒ ở đây chỉ TẢ nước đi, không cho câu mẫu cố định.
 *  03/12 (anh Dũng "Gỡ cả hai", DL-049 mục 5): "thầy ví dụ nhé" là câu nên dùng (anh đã xác nhận với Thầy Minh) ⇒ gỡ khỏi danh sách câu quen tay bị cấm,
 *  được dùng ngay trước một ví dụ làm mẫu, tối đa 1 lần (lời Thầy thật: "thầy ví dụ nhé, thầy là em sẽ tiến hành ô 6-11, lặp lại 10 lần…"). Cùng lúc gỡ lời cấm
 *  "không nối nhiều ý bằng dấu chấm phẩy" ở bản Sửa bài (anh chốt giữ ";" và "–"). Câu lệnh bản Sổ thuốc (promptVietS) chưa đụng tới. */
function khoiKieuT(kieu, coLoi) {
  const cau = (ds) => ds.map((x) => `“${x}”`).join(" | ");
  if (!kieu?.nuoc?.length) return `CÁCH DẪN DẮT (chỗ được sáng tạo; chọn 2 trong các cách sau, đừng lần nào cũng dùng đủ):
${coLoi ? `- một câu hỏi lại để kéo học viên vào cuộc, hỏi về đúng chỗ GV ghi;
- một đoạn kể từng bước như đang ngồi cạnh học viên, áp cách tập vào đúng vị trí GV ghi;
- một hình ảnh ví von đời thường do bạn tự nghĩ, hợp với lỗi này;
- một câu nói trước điều học viên sẽ thấy sau vài hôm tập đúng cách (không hứa chắc).` : `- một câu mừng thật lòng, nói rõ mừng vì điều gì;
- một đoạn kể từng bước cách bắt đầu phần mới như đang ngồi cạnh học viên;
- một hình ảnh ví von đời thường do bạn tự nghĩ cho phần mới.`}
- Câu kết nói riêng cho học viên này, đặt ở bước HẸN.`;
  return `MỖI LƯỢT MỘT KIỂU (để hai học viên không nhận hai tin giống nhau):
- Lượt này dùng đúng 2 nước đi sau, không dùng nước khác: (a) ${kieu.nuoc[0]}; (b) ${kieu.nuoc[1] || kieu.nuoc[0]}.
${kieu.gocKhen ? `- Góc KHEN của lượt này (GV đã bấm điểm tốt): ${kieu.gocKhen}.\n` : ""}${kieu.mo?.length ? `- Kiểu MỞ của lượt này: học nhịp và cách vào chuyện của các câu sau (không chép nguyên câu; đổi xưng hô cho khớp học viên này; chỗ “…” thì điền theo ca này; không lấy chi tiết riêng như tên bài, số ô, ngày): ${cau(kieu.mo)}\n` : ""}${kieu.chuyen?.length ? `- Kiểu CHUYỂN từ khen sang chê của lượt này: ${cau(kieu.chuyen)}\n` : ""}${kieu.ket?.length ? `- Kiểu KẾT của lượt này (ngày hẹn vẫn theo RANH GIỚI): ${cau(kieu.ket)}\n` : ""}- Không dùng các câu quen tay của máy: "tập kiểu này vài hôm", "thầy hóng", "em có để ý", trừ khi chúng nằm trong các câu ở trên.
- "thầy ví dụ nhé" là câu của thầy, ĐƯỢC dùng, nhưng chỉ đặt NGAY TRƯỚC một ví dụ làm mẫu cụ thể (thầy làm thử cho học viên thấy: đoạn nào, mấy lần, tốc độ ra sao) và tối đa 1 lần trong cả tin. Lượt nào không có ví dụ làm mẫu thì không dùng.
- Số bong bóng theo ca: một lỗi 7–9, từ hai lỗi 9–12. Đừng lần nào cũng viết đủ 12.
- Câu kết nói riêng cho học viên này, đặt ở bước HẸN.`;
}
export function promptVietT(card, form, noiDung, boiCanh = {}, ref = {}) {
  const kq = KHUNG_T[form.kq] ? form.kq : "con_loi";
  const h = ngayHen(Number(form.hen) || 3);
  const cap = card?.xung_ho?.cap || "theo lịch sử";
  const xungEm = /^\s*(em|e)\b/i.test(cap);
  const coLoi = kq !== "qua_bai";
  const kem = boiCanh.kem || tinKem(boiCanh.hvKem ?? boiCanh.hvVuaNhan); // DL-047: lượt này học viên có nhắn kèm điều gì khác bình thường không
  const goi = nhomGoi(card); // DL-049: kéo dài chữ chỉ với học viên trẻ
  return `Bạn viết tin nhắn sửa bài gửi học viên piano online, thay mặt giáo viên (GV) của thương hiệu Thầy Minh Piano. GV đã xem clip và chỉ cho bạn biết BỆNH: loại lỗi và vị trí (mục NỘI DUNG GV CHO). Việc của bạn: tự KÊ ĐƠN đầy đủ từ tủ thuốc và viết thành tin nhắn của một người thầy thật — nối đúng lần trước, có cảm xúc, rõ bệnh, rõ thuốc.

RANH GIỚI (bắt buộc):
- BỆNH chỉ lấy từ GV: đúng các lỗi và vị trí GV ghi. Bạn KHÔNG xem clip nên không thêm lỗi khác, không thêm ô nhịp, tay, ngón, nốt, phút giây mà GV không ghi. (Được chia nhỏ đúng đoạn GV ghi, lấy thêm 1 ô liền trước hoặc liền sau khi cách tập cần.)
- NGUYÊN NHÂN: chọn nguyên nhân hợp nhất với vị trí GV ghi và bối cảnh. Không đủ căn cứ để chắc thì nói "thường là do…", đừng khẳng định như đã thấy tận mắt.
- THUỐC do bạn kê: mỗi lỗi chọn 1–3 cách tập hợp nhất trong tủ, kèm liều và điều kiện đi tiếp. ĐƯỢC SÁNG TẠO thêm (ví von, mẹo nhỏ, cách chia đoạn) miễn đúng sư phạm piano và học viên làm theo được ngay. Số lần, số phút lấy trong tủ thuốc; không dùng BPM.
- KHEN chỉ theo mục KHEN của NỘI DUNG GV CHO (điểm tốt GV bấm hoặc ghi) và lỗi lần trước GV xác nhận ĐÃ HẾT. GV không cho điểm tốt nào thì KHÔNG khen kỹ thuật và KHÔNG khen chung chung ("đi đúng hướng", "giữ được nhịp học", "đáng ghi nhận", "có cố gắng"…): bước Khen chỉ nêu sự việc nối lần trước, hoặc bỏ. Lỗi cũ GV chưa xác nhận: KHÔNG nói đã sửa được hay vẫn còn.
- Chỗ khó của bài mới chỉ lấy trong BẢNG CHỖ KHÓ (nếu có). Không có bảng thì không tự tả bài mới.
- Không hứa bảo lưu, gia hạn, tặng ngày, video riêng, bỏ bài, sách mới. Không xin lỗi thay thầy. Câu báo trước thành quả không được hứa chắc.
- Xưng "thầy", gọi theo cặp xưng hô: ${cap}. ${ref.vietTat || "Viết tắt nhẹ (ko, đc) chỉ khi học viên xưng em."}${xungEm ? ' Học viên xưng em: KHÔNG mở câu bằng "dạ".' : ""}${/Phụ huynh/.test(card?.xung_ho?.tep || "") ? card.xung_ho.goi ? goiPhuHuynh(card.xung_ho.goi) : ' Đang nói với phụ huynh về con: gọi phụ huynh theo lịch sử, nói về "bé".' : ""}
- Hẹn đúng ngày GV chọn: ${h.thu} (${h.dm}). Viết kiểu thầy hay nhắn ("${h.thu === "Chủ nhật" ? "CN" : "T" + h.thu.slice(-1)}", "${h.thu} này"), không cần ghi ngày/tháng.
- Việc luyện đàn nói "tập" (tập lại, tập tiếp), không nói "làm lại / làm tiếp / làm bài"; "trả bài" chứ không "nộp bài".
${form.khongDua ? "- Lượt này KHÔNG đùa, dù mục GIỌNG LƯỢT NÀY cho phép." : "- Đùa hay không, dùng tiếng lóng hay không: theo mục GIỌNG LƯỢT NÀY ở dưới."}

NỐI LẦN TRƯỚC (học viên phải thấy thầy nhớ mình):
- Dựa vào "Lần trước thầy đã dặn", "Ghi chú ghim" và mục LỖI LẦN TRƯỚC GV VỪA XÁC NHẬN: lỗi cũ đã hết thì khen đích danh; còn thì nói thẳng mà không trách; phần lần trước giao thì nhắc lại đúng.
- Không chào như người lạ nếu đã học lâu. Không giả vờ nhớ điều không có trong bối cảnh.

CÂU CHÀO (bám sát TIN NHẮN GỬI KÈM của học viên ở lượt này):
- Lượt KHÁC BÌNH THƯỜNG là khi học viên không chỉ gửi bài mà còn viết thêm: tâm sự, kể hoàn cảnh, than khó, khoe niềm vui, hỏi han, xin lỗi… Tool đã dò lượt này: ${kem.khac ? `KHÁC BÌNH THƯỜNG (${kem.lyDo})` : `bình thường (${kem.lyDo})`}.
${kem.khac ? `- Vì vậy bước CHÀO phải ĐÁP LẠI chính tin nhắn gửi kèm TRƯỚC khi nói chuyện bài vở, bằng 1–2 bong bóng: đáp từng ý chính theo thứ tự học viên viết. Mỗi ý là LỜI CỦA THẦY đáp lại (ghi nhận, chia sẻ, trả lời), có nhắc chi tiết học viên nêu để học viên thấy thầy đã đọc kỹ; KHÔNG chép lại nguyên câu của học viên. Học viên kể chuyện buồn, mệt, nản thì ghi nhận trước rồi mới động viên; khoe vui thì mừng cùng; hỏi về cách tập thì trả lời ngắn nếu câu trả lời có trong bối cảnh hoặc tủ thuốc; câu hỏi cần THẦY QUYẾT (giảm bớt bài, đổi lộ trình, nghỉ, lịch học) hoặc chuyện ngoài bài (mua đàn, học phí, bảo lưu…) thì chỉ ghi nhận và nói thầy sẽ trả lời riêng. (Lời dặn cho bạn, đừng viết ra tin nhắn: bạn không tự trả lời, không tự quyết thay thầy.)
- KHÔNG đáp chung chung kiểu "thầy hiểu mà", không lảng sang bài ngay, không thêm điều học viên không viết, không khuyên chuyện ngoài việc học đàn.
- Dòng ★ của TỦ CHÀO (nếu có) là lời thầy cho đúng tình huống học viên vừa nêu: dùng nó trong phần đáp.` : `- Vì vậy chào ngắn theo kiểu MỞ của lượt này rồi nối việc lần trước đã giao. KHÔNG gán hoàn cảnh cho học viên (bận, gửi trễ, nản, mệt…).`}
- Tin nhắn gửi kèm lượt này đi TRƯỚC. Chuyện cũ trong lịch sử (lần trước học viên ốm, bận…) nếu cần nối thì để sau, và không thay cho phần đáp tin nhắn gửi kèm.
- Ghi vào "chao_theo" để GV soát: "loai" là tin_kem (câu chào đáp tin nhắn gửi kèm) | binh_thuong; "can_cu" CHÉP NGUYÊN VĂN một đoạn ngắn (tối đa 15 từ) của tin nhắn gửi kèm mà câu chào đáp lại (binh_thuong thì để rỗng). Tool sẽ dò lại đoạn chép này.

CẢM XÚC (học viên phải thấy thầy nhìn ra mình):
- Thấy được nỗ lực và hoàn cảnh của học viên từ tin vừa nhắn và lịch sử; mở lời bám đúng điều đó (nói bằng sự việc cụ thể, không bằng câu khen chung chung).
- Dòng trong TỦ CHÀO có dấu ★ là tool đã dò thấy KHỚP điều học viên vừa nhắn: PHẢI dùng ở bước Chào, nói bằng cách nói của lời thầy. TỦ CHÀO không có dòng nào thì KHÔNG gán hoàn cảnh cho học viên (bận, gửi trễ, nản, sợ, quay nhiều lần…): chỉ nhắc điều học viên tự nói trong tin nhắn hoặc có trong lịch sử. Học viên than tập mãi không được thì gọi tên trạng thái và gỡ lỗi khỏi học viên TRƯỚC, rồi mới chỉ cách. Không tự kể "bản thân thầy cũng từng…".
- Khen thật và cụ thể, không tâng bốc rỗng, không lạnh. Khen được điều gì thì nói luôn VÌ SAO điều đó đúng (mục 12 của sổ giọng).
- Cảm xúc rải suốt tin nhắn, không chỉ ở câu chào: lúc chê có một câu đứng về phía học viên; lúc giao thuốc có câu tin là học viên làm được.
- Học viên đang nản, buồn, bực hoặc có chuyện khó (xem "Chuyện cần lưu ý"): đỡ cảm xúc trước, giảm liều, không đùa.

${MUC_THAN_T[ref.mucThan] || MUC_THAN_T.tu_xet}

${khoiKieuT(ref.kieu, coLoi)}

${coLoi ? `RÕ BỆNH, RÕ THUỐC (đọc xong học viên biết mình bị gì, vì sao, tập thế nào, tới đâu thì đạt):
- Mỗi lỗi: bị gì và ở đâu → vì sao bị (nguyên nhân gốc) → để lâu thì sao (hậu quả trên hành trình) → cách tập từng bước → liều và điều kiện đi tiếp.
- Cấm chỉ nói chung chung kiểu "tập thêm", "chậm lại", "chú ý hơn".
- Liều phải có ĐIỀU KIỆN đi tiếp: không nói trơn "tập 20 lần cả bài"; nói "… lần đúng liên tục ở tốc độ chậm rồi mới…", "tập chậm tới khi 4 ô trơn tru thì…".
- Có từ 2 lỗi: nói rõ sửa lỗi nào TRƯỚC và VÌ SAO (lỗi gốc kéo theo lỗi kia), theo mục 12 của sổ giọng.
- Xếp ưu tiên: lỗi nào sửa trước, lỗi nào sửa song song.
` : `RÕ ĐƯỜNG ĐI TIẾP: nói rõ giao gì, bắt đầu thế nào, tới đâu thì gửi. Không mâu thuẫn giữa qua bài và yêu cầu trả lại.
`}
${KHUNG_T[kq]}
- Mỗi bong bóng một ý, ngắn như tin nhắn thật (30–150 ký tự). TỐI ĐA 12 bong bóng, đếm lại trước khi trả.

CÁCH NÓI:
- Mỗi dòng trong tủ là LỜI THẦY trong ngoặc kép “…” (câu thật Thầy Minh, thầy Tuấn Vinh, thầy Dũng đã nhắn cho học viên khác), theo sau là "(ý: …)". Dòng nào bạn chọn thì nói bằng CÁCH NÓI của lời thầy: giữ từ ngữ, từ đệm, nhịp câu, hình ảnh; chỉ sửa cho khớp ca này. KHÔNG dùng câu chữ của phần ý.
- Ngoài các dòng đã chọn, bạn ĐƯỢC thêm câu của riêng mình cho cảm xúc, ví von, dẫn dắt, miễn nghe vẫn là một người thầy đang nhắn tin: ấm, đời thường, có nè/nhen/hen/á. Tươi và sáng tạo được, biên bản thì không.
- Chi tiết riêng của ca cũ trong lời thầy (tên bài, số ô, phút giây, chị/anh/cô/con) KHÔNG mang sang.${xungEm ? "" : ` Câu trong tủ và trong kho viết sẵn với "em": học viên này KHÔNG gọi là em, nên đổi hết "em" sang đúng cách gọi (${goiCua(card) || cap.split(/[ –-]/)[0]}) trước khi dùng.`}
- Từ đệm cuối câu theo mục 10 của sổ giọng: khoảng 2/3 số bong bóng có từ đệm (nè, nha, nhé, nhen, hen, đó, á, luôn), đổi từ giữa các bong bóng. "ạ" chỉ khi gọi chị / anh / cô / chú; học viên xưng em thì không dùng "ạ".
- Kéo dài chữ ("nhennnn", "nhaaa"): ${GOI_TRE.includes(goi) ? "chỉ hợp với học viên trẻ như học viên này, và chỉ khi giọng lượt này là THÂN, không khí đang vui; tối đa 1 lần trong cả tin. Giọng lịch sự hoặc nghiêm thì không dùng." : `KHÔNG dùng ở lượt này${GOI_LON.includes(goi) ? ` (học viên gọi là "${goi}": với anh, chị, cô, chú thì thầy không kéo dài chữ)` : " (chưa chắc tuổi học viên)"}.`}
- Từ làm rõ bệnh, rõ thuốc theo mục 11 của sổ giọng: chỉ bệnh bằng "thầy thấy… đang bị…"; vì sao bằng "vì… / là do…" (không nói "nguyên nhân là", "lý do là"); hậu quả bằng "về sau… / mai mốt…"; vào thuốc bằng "giờ mình… / em thử… / thay vì…"; từng bước "đầu tiên… sau đó… rồi mới…"; liều bằng "… lần đúng liên tục", "khi nào… thì mới…"; nhấn bằng "nhớ / chú ý / chỉ cần / nhất là…".

${ref.giong || ""}

${ref.caMau ? `CA MẪU THẬT (học GIỌNG, CẢM XÚC và CÁCH DẪN DẮT, không chép câu; không lấy lỗi, tên bài, số ô, ngày của ca mẫu):\n${ref.caMau}\n` : ""}
===== NỘI DUNG GV CHO + TỦ THUỐC (bạn tự chọn dòng trong tủ) =====
${noiDung}

BỐI CẢNH TOOL TỰ LẤY (để nối lần trước, mở lời và chọn giọng; KHÔNG phải nguồn chẩn đoán mới):
- Đang tập: ${card?.dang_tap?.bai || "(chưa rõ)"}${card?.dang_tap?.so_ngay ? ` · đã ${card.dang_tap.so_ngay} ngày, ${card.dang_tap.so_phien ?? "?"} lần sửa ở bài này` : ""}
- Lần trước thầy đã dặn:
${boiCanh.lanTruoc || "(không thấy)"}
- Ghi chú ghim gần nhất của GV trên Pancake:
${boiCanh.ghiChu || "(không có)"}
- Chuyện cần lưu ý về học viên:
${boiCanh.luuY || "(không có)"}
- Tin gần đây (cũ → mới):
${boiCanh.tinGanDay || "(không có)"}
TIN NHẮN HỌC VIÊN GỬI KÈM CLIP Ở LƯỢT NÀY (nguyên văn; tool dò: ${kem.khac ? "KHÁC BÌNH THƯỜNG, câu chào phải bám sát" : "bình thường"}):
${boiCanh.hvKem || boiCanh.hvVuaNhan || "[chỉ gửi clip]"}

Trả về DUY NHẤT JSON: {${(ref.mucThan || "tu_xet") === "tu_xet" ? '"muc_than":"than | lich_su | cang","vi_sao":"…",' : ""}"chao_theo":{"loai":"tin_kem | binh_thuong","can_cu":"…"},"ke":[{"ma":"mã lỗi","nguyen_nhan":"…","cach_tap":["…"],"lieu":"…","dong":["mã dòng đã chọn trong tủ"]}],"dong_khac":["mã dòng tủ chào / gửi lại / cách tập phần mới / cho đi tiếp / chỗ khó đã dùng"],"bubbles":[{"p":"chao","t":"..."}]}
"ke" là đơn bạn đã kê cho từng lỗi GV chỉ, ghi gọn để GV soát (qua bài thì "ke" rỗng). "p" là bước của bong bóng, một trong: chao | khen | che | ly_do | sua | hen; các bong bóng xếp đúng thứ tự bước.`;
}

/** 02/12 (DL-041): AI hay tự khen "lỗi lần trước đã sửa được" dù không ai xác nhận (dặn trong câu lệnh không đủ) ⇒ kiểm bằng code.
 *  loiCu: [{ten, tt: "het" | "con" | null}] (tt = điều GV vừa bấm). coKhen: GV có gõ ô Khen. Trả [đạt?, mô tả] hoặc null khi không có gì để kiểm.
 *  BẢN SAO ở extension/content.js. */
export function kiemLoiCu(bubbles, loiCu, coKhen = false) {
  if (!Array.isArray(loiCu)) return null;
  const SUA = /(sửa|fix|chỉnh|khắc phục) (được|đc|dc|đúng|xong|rồi)|đã (sửa|fix|hết|ổn|đúng)|hết (rồi|hẳn)|ko còn|không còn/;
  const TRUOC = /lần trước|video trước|clip trước|hôm trước|phiên trước|bữa trước|thầy (đã )?(dặn|nhắc)/;
  // 02/12 khuya (DL-048): chỉ tính là "khen lỗi cũ đã sửa" khi câu có nhắc tới lỗi hoặc có động từ sửa; câu nêu kết quả lần trước ("lần trước mình đã ổn 8 ô đầu") thì không.
  const NOI_LOI = /lỗi|chỗ sai|chỗ cũ|chỗ (lần|hôm|bữa) trước|vấn đề|tật|(sửa|fix|chỉnh|khắc phục) (được|đc|dc|đúng|xong|rồi)|đã (sửa|fix|khắc phục)/;
  const chuaXN = loiCu.filter((e) => e && e.ten && e.tt !== "het"), coHet = loiCu.some((e) => e?.tt === "het"); // chưa xác nhận, hoặc thầy bấm Còn
  const khoa = (ten) => { const t = String(ten).toLowerCase(); return [...new Set([...(t.match(/(đô|rê|mi|fa|sol|la|si)\s?[#b]/g) || []), ...(t.match(/ô\s?\d+(\s?[-–]\s?\d+)?/g) || [])])].map((x) => x.replace(/\s+/g, " ")); };
  for (const [i, b] of bubbles.entries()) {
    const t = String(b).toLowerCase(); if (!SUA.test(t)) continue;
    for (const e of chuaXN) if (khoa(e.ten).some((k) => t.includes(k))) return [false, `Bong bóng ${i + 1} nói lỗi cũ “${e.ten}” đã sửa, nhưng thầy ${e.tt === "con" ? "bấm Còn" : "chưa bấm Hết"}`];
    if (TRUOC.test(t) && NOI_LOI.test(t) && !coHet && !coKhen) return [false, `Bong bóng ${i + 1} khen lỗi lần trước đã sửa, nhưng thầy chưa xác nhận`];
  }
  return [true, "Không tự khen lỗi cũ đã sửa"];
}

const ngan = (s, n) => (String(s).length > n ? String(s).slice(0, n) + "…" : String(s));
/** 02/12 tối (anh Dũng, DL-047): lượt trả bài KHÁC BÌNH THƯỜNG = học viên không chỉ gửi bài mà còn nhắn kèm điều gì đó (tâm sự, kể hoàn cảnh,
 *  than khó, khoe vui, hỏi han…). Khi đó câu chào phải BÁM SÁT chính tin nhắn gửi kèm. Lời anh Dũng: "không phải lạ, mà khác bình thường, kiểu như
 *  không chỉ là sửa bài mà học viên còn tâm sự gì chẳng hạn, thì bám sát vào tin nhắn gửi kèm của học viên". (Bản làm đầu tiên hiểu nhầm thành
 *  "đi tìm chuyện lạ trong lịch sử": sốt ở phiên trước, ghi chú ghim, vắng lâu; đã gỡ.) Code dò trước vì chỉ dặn bằng lời thì AI hay bỏ sót.
 *  Dò trên chữ có dấu (bỏ dấu thì "thi" lẫn "thì", "ốm" lẫn "ôm"). */
const CHUYEN_RIENG = [
  ["sức khoẻ", /(?<![\p{L}])(ốm|sốt|cúm|bị cảm|cảm cúm|cảm lạnh|(bị|đang|mới|vừa|khỏi|hết|đổ|mắc) bệnh|bệnh (viện|nặng|rồi|suốt|mấy)|mệt|đau (tay|ngón|cổ tay|lưng|vai|cổ|đầu|bụng|họng|mắt)|nằm viện|nhập viện|đi viện|vào viện|mổ|phẫu thuật|covid|tai nạn|gãy (tay|chân)|bong gân|trật khớp)(?![\p{L}])/u],
  ["việc lớn", /(?<![\p{L}])(ôn thi|mùa thi|kỳ thi|kì thi|đi thi|sắp thi|thi xong|thi (cuối|giữa|học) (kỳ|kì)|thi (đại học|tốt nghiệp|cử)|công tác|tăng ca|deadline|chuyển nhà|dọn nhà|về quê|du lịch|đám cưới|sinh em bé|mới sinh|chăm (con|mẹ|bố|ba|ông|bà|chồng|vợ)|con (ốm|bệnh|sốt)|đám tang|nhà có tang)(?![\p{L}])/u],
  ["đàn, thiết bị", /(đàn|phím|pedal|điện thoại)[^.!?\n]{0,25}(hỏng|hư|kẹt|liệt|trục trặc|vỡ|đang sửa|mang đi sửa)|(?<![\p{L}])(chờ thợ|đổi đàn|mua đàn mới|chưa có đàn|mượn đàn)(?![\p{L}])/u],
  ["tâm trạng", /(?<![\p{L}])(nản|chán học|muốn (bỏ|dừng|nghỉ học)|bỏ cuộc|áp lực|stress|buồn(?! (cười|ngủ))|khóc|tủi|vui (quá|lắm|ghê)|mừng (quá|lắm)|tự hào|tâm sự)(?![\p{L}])/u],
  ["nghỉ tập", /(?<![\p{L}])(nghỉ tập|chưa tập được|(không|ko|k) tập được|bỏ tập|lâu (rồi|quá) (không|ko|chưa) (tập|đàn))(?![\p{L}])/u],
];
/** Tên loại chuyện riêng mà đoạn chữ nhắc tới (sức khoẻ, việc lớn, đàn hỏng, tâm trạng, nghỉ tập), hoặc null. */
export const loaiChuyenRieng = (text) => { const t = String(text || "").toLowerCase().normalize("NFC"); return CHUYEN_RIENG.find(([, re]) => re.test(t))?.[0] ?? null; };
const GUI_BAI_THUONG = /^(dạ |thầy ơi )?(em|e|chị|c|anh|a|con|cháu|mình|tôi)?\s*(xin )?(gửi|nộp|trả)\s+(lại )?(bài|thầy|clip|video)[\p{L}\s]{0,20}$/u;
/** Tin nhắn học viên gửi kèm clip ở lượt này có KHÁC BÌNH THƯỜNG không.
 *  Trả { chu: chữ học viên viết (đã bỏ dấu [clip]), khac, thuong: chỉ là lời gửi bài thông thường, lyDo }. dapKhop: mã câu chào tool đã dò khớp. */
export function tinKem(hvVuaNhan, dapKhop = []) {
  const chu = String(hvVuaNhan || "").replace(/\[(clip|ảnh)\]/g, " ").replace(/\s+/g, " ").replace(/^(\s*\/\s*)+|(\s*\/\s*)+$/g, "").replace(/(\s*\/\s*){2,}/g, " / ").trim();
  const tran = chu.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (!tran) return { chu: "", khac: false, thuong: true, lyDo: "học viên chỉ gửi clip, không viết gì" };
  if (GUI_BAI_THUONG.test(tran)) return { chu, khac: false, thuong: true, lyDo: "chỉ là lời gửi bài thông thường" };
  const loai = loaiChuyenRieng(chu);
  if (loai) return { chu, khac: true, thuong: false, lyDo: `học viên có nhắc chuyện ${loai}` };
  if ((dapKhop || []).length) return { chu, khac: true, thuong: false, lyDo: "học viên nêu tình huống có câu đáp trong tủ chào" };
  if (/\?/.test(chu)) return { chu, khac: true, thuong: false, lyDo: "học viên có hỏi" };
  if (tran.length >= 40) return { chu, khac: true, thuong: false, lyDo: "học viên viết dài hơn một lời gửi bài" };
  return { chu, khac: false, thuong: false, lyDo: "lời nhắn ngắn, không có gì ngoài việc gửi bài" };
}

/**
 * 02/12: bối cảnh cho bản C lấy từ chat thật (cùng cách với boiCanhCua của chấm mù vòng 2).
 * - Lượt đang trả lời = khối tin học viên liền nhau CUỐI CÙNG. Nếu thầy đã trả lời khối đó (vd đang thử trên hội thoại test)
 *   thì bỏ phần thầy trả lời, để AI không nhìn thấy lời thầy thật.
 * - Lần trước = buổi sửa gần nhất TRƯỚC khối đó; tin gần đây = 18 tin ngay trước khối đó.
 * - Chuyện cần lưu ý = chuyện đời sống/tin vui bước viết vẫn dùng (card.can_luu_y) + tối đa 2 sự cố dịch vụ "Chưa rõ đã xử lý" trong 30 ngày.
 */
export function boiCanhVietC(list, saved = {}, homNay = Date.now() + 7 * 3600e3) {
  let cuoi = list.length - 1; while (cuoi >= 0 && list[cuoi].vai !== "hv") cuoi--;
  let dau = cuoi; while (dau > 0 && list[dau - 1].vai === "hv") dau--;
  const truoc = cuoi >= 0 ? list.slice(0, dau) : list;
  const luot = cuoi >= 0 ? list.slice(dau, cuoi + 1) : [];
  const p = tachPhien(truoc).at(-1);
  const lanTruoc = p ? `(${p.ngay}) ` + p.gv.map((i) => truoc[i].text.trim()).filter(Boolean).map((t) => ngan(t, 260)).join(" / ") : "";
  const dong = (m) => `${m.t.slice(0, 5)} | ${m.vai === "gv" ? "thầy" : "HV"} | ${m.clip ? "[clip] " : ""}${m.anh ? "[ảnh] " : ""}${ngan(m.text.replace(/\n+/g, " / "), 220)}`;
  const hvVuaNhan = luot.map((m) => `${m.clip ? "[clip] " : ""}${m.anh ? "[ảnh] " : ""}${m.text}`.trim()).filter(Boolean).join(" / ");
  const ngayMs = (s) => { const m = String(s || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) : null; };
  const cl = saved?.card?.can_luu_y;
  const suCo = (saved?.suCoCu || []).filter((x) => !NHOM_DOI_SONG.has(x.loai) && x.tinh_trang === "Chưa rõ đã xử lý" && ngayMs(x.ngay) !== null && homNay - ngayMs(x.ngay) <= 30 * 864e5).slice(-2);
  const luuY = [cl && `- ${cl.noi_dung}${cl.da_qua ? " (đã qua)" : ""}${cl.goi_y ? ` · nên: ${cl.goi_y}` : ""}`, ...suCo.map((x) => `- ${x.ngay} · ${x.loai} · ${x.tom_tat}`)].filter(Boolean).join("\n");
  // 02/12 tối (DL-047): hvKem = tin nhắn gửi kèm bản ĐỦ (tới 2500 ký tự) cho bản Sửa bài, để câu chào bám sát khi học viên tâm sự dài.
  // 03/12 (DL-049): soClip = số clip học viên gửi trong lượt đang trả lời (tin có nhiều video thì đếm đủ).
  return { lanTruoc: ngan(lanTruoc, 1400), tinGanDay: truoc.slice(-18).map(dong).join("\n"), hvVuaNhan: ngan(hvVuaNhan, 800), hvKem: ngan(hvVuaNhan, 2500), luuY,
    soClip: luot.reduce((n, m) => n + (m.soClip ?? (m.clip ? 1 : 0)), 0) };
}

/** 02/12 (anh Dũng): từ của đội — thầy thật nói "tập lại/tập tiếp…" hơn 370 lần, "làm lại/làm tiếp…" chỉ 3 lần; không nói "nộp bài",
 *  "máy đếm nhịp", "đoạn nhạc số…". Trả danh sách gợi ý đổi từ cho chữ (đã viết thường). BẢN SAO ở extension/content.js. */
export function doiTuDoi(all) {
  const out = [];
  for (const m of String(all).matchAll(/(^|[^a-zà-ỹđ])làm (lại|tiếp|bài|đoạn|thêm|xong|hết|\d+)/g)) out.push(`“làm ${m[2]}” → “tập ${m[2]}”`);
  if (/nộp bài/.test(all)) out.push("“nộp bài” → “trả bài”");
  if (/máy đếm nhịp/.test(all)) out.push("“máy đếm nhịp” → “metronome”");
  if (/đoạn nhạc số/.test(all)) out.push("“đoạn nhạc số…” → “ô nhịp…”");
  // 02/12 (DL-044, đếm trên lời thầy): "đúng cao độ" Thầy Minh và Tuấn Vinh 0% số phiên; "Q8", "heng" chỉ một GV dùng.
  if (/(đúng|chuẩn) (hết )?cao độ/.test(all)) out.push("“đúng cao độ” → “đúng nốt”");
  if (/(^|[^a-zà-ỹđ0-9])q8([^a-zà-ỹđ0-9]|$)/.test(all)) out.push("“Q8” → “quãng 8”");
  if (/(^|[^a-zà-ỹđ])n?heng+([^a-zà-ỹđ]|$)/.test(all)) out.push("“heng” → “hen”");
  // 02/12 tối (anh Dũng soát mẫu DL-045: "đừng dùng ngó, tám, trông rất không chuyên nghiệp"): tiếng lóng thì đổi sang từ của người thầy.
  // "tám" chỉ bắt nghĩa nói chuyện (tám chuyện, tám chút, ngồi tám…), không bắt số tám (tám ô, quãng tám).
  if (/(^|[^a-zà-ỹđ])(ngó|nghía)([^a-zà-ỹđ]|$)/.test(all)) out.push("“ngó / nghía” → “xem”");
  if (/(^|[^a-zà-ỹđ])tám (chuyện|chút|nhẹ|xíu|tí|một chút|về bài|với (em|thầy|mình|chị|anh))|(^|[^a-zà-ỹđ])(ngồi|cùng|để) tám([^a-zà-ỹđ]|$)|buôn chuyện|chém gió/.test(all)) out.push("“tám / buôn chuyện / chém gió” → “trao đổi”");
  return [...new Set(out)];
}

/** 03/12 (anh Dũng, DL-049): "kéo dài chữ chỉ nên xuất hiện với học viên trẻ, không nên xuất hiện với các chị hay các anh".
 *  GOI_TRE / GOI_LON: chữ đầu của cặp xưng hô (do code đếm, xungHo). "mẹ", "ba" là đang nói với phụ huynh. BẢN SAO ở extension/content.js. */
export const GOI_TRE = ["em", "bạn", "bé", "con", "cháu"];
export const GOI_LON = ["chị", "anh", "cô", "chú", "bác", "mẹ", "ba"];
/** 13/12 (thầy Minh: xưng hô một nguồn, lấy từ hồ sơ, xem xung-ho-the.mjs). Cách gọi học viên, NGUYÊN chữ đã lưu ("chị Liên", "sư cô", "Bom");
 *  hồ sơ trống thì chữ đầu của cap do máy đếm, như cũ. */
export const goiCua = (card) => card?.xung_ho?.goi || String(card?.xung_ho?.cap || "").split(/[ –-]/)[0].toLowerCase();
/** Chữ đầu, để xét GOI_TRE / GOI_LON ("chị Liên" ⇒ "chị"). Hồ sơ ghi "con" ⇒ "": người lớn cũng có thể xưng con, không suy ra là trẻ. */
export const nhomGoi = (card) => { const x = goiCua(card).split(/[ –-]/)[0].toLowerCase(); return card?.xung_ho?.goi && x === "con" ? "" : x; };
/** Hội thoại có phụ huynh mà hồ sơ đã chốt cách gọi ⇒ theo hồ sơ, không bảo AI gọi "mẹ"/"ba" theo lịch sử nữa. */
const goiPhuHuynh = (goi) => ` Hội thoại này có phụ huynh nhắn thay: vẫn gọi người nhận đúng “${goi}” như hồ sơ, nếu nhắc tới con của họ thì gọi "bé".`;
/** Chữ bị kéo dài trong đoạn văn ("nhennnn", "nhaaa", "ơiii"): một chữ cái lặp từ 3 lần liền. "kkk" là tiếng cười, không tính; link không tính. Trả chữ đầu tiên thấy, hoặc null. */
export const keoDaiChu = (text) => String(text || "").replace(/https?:\/\/\S+/g, " ").split(/[^\p{L}]+/u)
  .find((w) => !/^[IVX]+$/.test(w) && /([a-jl-z])\1{2,}/.test(w.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""))) || null;

/** 03/12 (anh Dũng đồng ý, DL-049): số clip học viên gửi trong LƯỢT đang chờ trả lời (khối tin học viên liền nhau cuối cùng). list xếp cũ → mới. */
export function soClipLuot(list) {
  let cuoi = (list || []).length - 1; while (cuoi >= 0 && list[cuoi].vai !== "hv") cuoi--;
  let n = 0; for (let i = cuoi; i >= 0 && list[i].vai === "hv"; i--) n += list[i].soClip ?? (list[i].clip ? 1 : 0);
  return n;
}
/** Nháp có câu ghi nhận RIÊNG cho clip thứ i (1, 2, 3…) không: "clip 1", "clip đầu", "video thứ hai", "clip cuối" (clip cuối = clip thứ n). BẢN SAO ở extension. */
export function nhacClip(all, i, n) {
  const CACH = { 1: "1|một|đầu|đầu tiên|thứ nhất|thứ 1", 2: "2|hai|thứ hai|thứ 2|sau", 3: "3|ba|thứ ba|thứ 3", 4: "4|bốn|thứ tư|thứ 4", 5: "5|năm|thứ năm|thứ 5", 6: "6|sáu|thứ sáu|thứ 6" };
  const re = new RegExp(`(clip|video|bài)( số)? (${CACH[i] || i}${i === n ? "|cuối" : ""})([^a-zà-ỹđ0-9]|$)`);
  return re.test(String(all).toLowerCase());
}

/** 02/12: từ đệm cuối câu của đội (mục 10 sổ giọng mới). BẢN SAO ở extension/content.js. */
const TU_DEM = /(^|[^a-zà-ỹđ])(nè|nha|nhé|nhen|nhe|hen|đó|á|luôn|ạ|nghen)([^a-zà-ỹđ]|$)/;
/** Kiểm tra nháp bằng luật (Sổ tay v0.9 §11.1). Trả [[đạt?, mô tả], ...].
 *  02/12: hẹn nhận cả kiểu thầy hay nhắn ("T5", "CN"). Bản C (opts.ban "C" / "C+"): cho 3–10 bong bóng; số lần tập và BPM
 *  có sẵn trong GHI CHÚ GV là của GV, không tính là bịa. opts.buoc (bản Sổ thuốc): nhãn bước của từng bong bóng ⇒ kiểm thêm thứ tự.
 *  BẢN SAO ở extension/content.js: sửa chỗ này thì sửa cả bên đó. */
/** 02/12 tối (DL-048): câu khen chung chung. Chỉ báo khi GV chưa cho điểm tốt nào (không bấm, không gõ, không có lỗi cũ đã hết) và câu nằm ở bước Khen. BẢN SAO ở extension. */
export const KHEN_CHUNG = /đi đúng hướng|giữ được nhịp (học|tập|luyện)|đáng (ghi nhận|quý|khen|trân trọng)|giữ được việc (tập|học)|có cố gắng|chịu khó|tinh thần (này|học|tập)|rất tốt|tốt lắm|giỏi|tuyệt vời|xuất sắc/;
/** 03/12 (DL-049) thêm: clipGhi (ghi nhận GV gõ cho từng clip khi học viên gửi nhiều clip), linkDuoc (link clip Gallery GV đã tick; link khác là link lạ). */
export function kiemTra(bubbles, card, hen, { ban = "A", ghiChuGV = "", buoc = null, loiCu = null, coKhen = false, giong = null, chao = null, clipGhi = null, linkDuoc = null, cauThat = false } = {}) {
  // 03/12: link (clip Gallery do code chèn) không tham gia các luật dò chữ, để mã trong link không bị đọc nhầm thành từ.
  const nguyen = bubbles.join(" "), all = nguyen.toLowerCase().replace(/https?:\/\/\S+/g, " "); const res = [];
  const goi = goiCua(card), pron = goi.toLowerCase(), nhom = nhomGoi(card); // 13/12: dò nguyên chữ trong hồ sơ; nhom = chữ đầu
  // 02/12: "e" là viết tắt hợp lệ của "em" (luật viết tắt cho học viên xưng em).
  if (pron && pron !== "chưa") res.push([new RegExp(`(^|[^a-zà-ỹđ])(${pron === "em" ? "em|e" : pron.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})([^a-zà-ỹđ]|$)`).test(all), `Gọi đúng “${goi}”`]);
  // 02/12 tối (DL-047): học viên gọi là chị / anh / cô / chú / bác mà nháp còn gọi "em" (AI chép câu trong kho mà quên đổi cách gọi). "em bé" không tính. BẢN SAO ở extension.
  if (ban === "T" && ["chị", "anh", "cô", "chú", "bác"].includes(nhom)) res.push([!/(^|[^a-zà-ỹđ])em(?! bé)([^a-zà-ỹđ]|$)/.test(all), `Học viên gọi là “${goi}”: nháp không được gọi “em”`]);
  const h = ngayHen(Number(hen) || 3);
  const chu = { "thứ 2": "thứ hai", "thứ 3": "thứ ba", "thứ 4": "thứ tư", "thứ 5": "thứ năm", "thứ 6": "thứ sáu", "thứ 7": "thứ bảy" }[h.thu];
  const tat = new RegExp(`(^|[^a-zà-ỹđ0-9])${h.thu === "Chủ nhật" ? "cn" : "t" + h.thu.slice(-1)}([^a-zà-ỹđ0-9]|$)`);
  res.push([all.includes(h.dm) || all.includes(h.thu.toLowerCase()) || (chu && all.includes(chu)) || (h.thu === "Chủ nhật" && all.includes("chủ nhật")) || tat.test(all), `Có hẹn ${h.thu} ${h.dm}`]);
  const gc = String(ghiChuGV).toLowerCase(), soGV = new Set(gc.match(/\d+/g) || []);
  const biaSo = [...all.matchAll(/(?<!\d)(\d+)\s*lần/g)].some(([, n]) => Number(n) >= 20 && !soGV.has(n)) || (/bpm/.test(all) && !/bpm/.test(gc));
  res.push([!biaSo, "Không bịa số lần tập, tốc độ"]);
  res.push([!/video riêng|quay riêng|tặng|miễn phí|bảo đảm|chắc chắn sẽ hết|thầy hứa/.test(all), "Không hứa vượt thẩm quyền"]);
  const doiTu = doiTuDoi(all);
  res.push([!doiTu.length, doiTu.length ? `Đổi từ: ${doiTu.join("; ")}` : "Dùng từ của đội (tập, trả bài…)"]);
  const soLink = ban === "T" ? (linkDuoc || []).length : 0; // 03/12: bong bóng link clip Gallery do code chèn không tính vào trần 12
  const [it, nhieu] = ban === "A" ? [2, 9] : ban === "T" ? [3, 12 + soLink] : [3, 10]; // 02/12 (DL-041): bản 1 chạm cho tới 12 bong bóng; bản A 2–9 (thầy 22/11: sổ giọng bản C viết 4–9 bong bóng ngắn)
  res.push([bubbles.length >= it && bubbles.length <= nhieu, `Từ ${it} đến ${nhieu} bong bóng`]);
  // 02/12 (anh Dũng): từ đệm cuối câu — đếm trên lời thầy thật: Thầy Minh 67% bong bóng có từ đệm, Tuấn Vinh 77% ⇒ nháp phải từ một nửa trở lên.
  //   "ạ" thầy chỉ dùng với chị / anh / cô / chú; với học viên xưng em gần như 0%. Áp cho các bản dùng sổ giọng mới (C+, Sổ thuốc, 1 chạm).
  if (["C+", "S", "T"].includes(ban)) {
    const coDem = bubbles.filter((b) => TU_DEM.test(String(b).toLowerCase())).length;
    if (!cauThat) res.push([coDem * 2 >= bubbles.length, `Từ đệm (nè, nha, nhen…) ở ${coDem}/${bubbles.length} bong bóng${coDem * 2 >= bubbles.length ? "" : ", cần từ một nửa"}`]);
    if (pron === "em") res.push([!/(^|[^a-zà-ỹđ])ạ([^a-zà-ỹđ]|$)/.test(all), "Học viên xưng em: không dùng “ạ”"]);
  }
  // 02/12 (DL-039): bản Sổ thuốc có nhãn bước ⇒ kiểm thứ tự Chào → Khen → Chê → Lý do → Sửa → Hẹn.
  const tt = Array.isArray(buoc) && buoc.length === bubbles.length ? kiemThuTu(buoc) : null;
  if (tt) res.push(tt);
  // 02/12 (DL-041): bản 1 chạm — không tự khen lỗi cũ đã sửa khi GV chưa xác nhận.
  if (ban === "T" && Array.isArray(buoc) && buoc.length === bubbles.length && !coKhen && !(loiCu || []).some((e) => e.tt === "het")) {
    const m = bubbles.filter((_, i) => buoc[i] === "khen").map((t) => String(t).toLowerCase().match(KHEN_CHUNG)?.[0]).find(Boolean);
    res.push([!m, m ? `Khen chung chung (“${m}”) khi thầy chưa bấm điểm tốt nào: bấm điểm tốt hoặc bỏ câu này` : "Không khen chung chung khi thầy chưa bấm điểm tốt"]);
  }
  const lc = ban === "T" ? kiemLoiCu(bubbles, loiCu, coKhen) : null;
  if (lc) res.push(lc);
  // 02/12 (DL-045): giọng lịch sự hoặc nghiêm (theo mức thân) thì không "kkk", ":)))", "haha".
  if (ban === "T" && (giong === "lich_su" || giong === "cang")) res.push([!/(^|[^a-zà-ỹđ])(kk+|haha+|hihi+)([^a-zà-ỹđ]|$)|:\)\)/.test(all), `Giọng ${giong === "cang" ? "nghiêm" : "lịch sự"}: không “kkk”, không đùa`]);
  // DL-047: câu chào bám tin nhắn gửi kèm (server/sua-bai-t.mjs → canCuChao). (a) đoạn AI trích phải có thật trong tin nhắn gửi kèm;
  // (b) tool dò thấy lượt khác bình thường mà câu chào vẫn chào bình thường thì báo. BẢN SAO ở extension.
  if (ban === "T" && chao && chao.loai === "tin_kem") res.push([!!chao.khop, chao.khop ? "Câu chào đáp đúng tin nhắn học viên gửi kèm" : "Câu chào trích điều không có trong tin nhắn học viên gửi kèm: thầy soát lại"]);
  if (ban === "T" && chao && chao.loai === "binh_thuong" && chao.kemKhac) res.push([false, "Học viên có nhắn kèm điều khác bình thường nhưng câu chào chưa đáp lại: thầy soát lại"]);
  // 03/12 (anh Dũng, DL-049): kéo dài chữ chỉ với học viên trẻ. Học viên gọi là anh / chị / cô / chú / bác (hoặc phụ huynh) mà nháp kéo dài chữ thì báo. BẢN SAO ở extension.
  if (ban === "T" && GOI_LON.includes(nhom)) { const kd = keoDaiChu(nguyen); res.push([!kd, `Học viên gọi là “${goi}”: không kéo dài chữ${kd ? ` (“${kd}”)` : ""}`]); }
  // 03/12 (DL-049): học viên gửi nhiều clip, GV ghi nhận clip nào thì nháp phải có câu ghi nhận riêng cho clip đó. BẢN SAO ở extension.
  if (ban === "T" && Array.isArray(clipGhi) && clipGhi.length >= 2) {
    const coGhi = clipGhi.map((g, i) => (String(g || "").trim() ? i + 1 : 0)).filter(Boolean), thieu = coGhi.filter((i) => !nhacClip(all, i, clipGhi.length));
    if (coGhi.length) res.push([!thieu.length, thieu.length ? `Học viên gửi ${clipGhi.length} clip: nháp chưa có câu ghi nhận riêng cho clip ${thieu.join(", ")}` : `Có ghi nhận riêng cho từng clip thầy ghi (${coGhi.length}/${clipGhi.length} clip)`]);
  }
  // 03/12 (DL-049, luật 10): link trong nháp chỉ được là link clip Gallery GV đã tick (code chèn). Link khác là AI tự gõ hoặc dán nhầm. BẢN SAO ở extension.
  if (ban === "T") { const duoc = new Set(linkDuoc || []), la = [...new Set(nguyen.match(/https?:\/\/[^\s)]+/g) || [])].filter((l) => !duoc.has(l.replace(/[.,;]+$/, "")));
    if (la.length || duoc.size) res.push([!la.length, la.length ? `Nháp có link không phải clip thầy chọn trong Gallery: ${la[0].slice(0, 60)}` : `Link clip đúng là clip thầy chọn trong Gallery (${duoc.size})`]); }
  return res;
}

/** Lấy JSON từ câu trả lời AI (chịu được chữ thừa xung quanh). */
export function docJSON(text) {
  const s = String(text); const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("AI không trả JSON");
  try { return JSON.parse(s.slice(a, b + 1)); }
  catch (e) {
    // 02/12: AI đôi khi quên dấu "]" của mảng bubbles ⇒ vớt các chuỗi trong mảng bubbles thay vì báo lỗi cả lượt viết.
    const m = s.slice(a).match(/"bubbles"\s*:\s*\[([\s\S]*)/);
    // 02/12 (DL-039): bản Sổ thuốc trả bong bóng dạng {"p": bước, "t": chữ} ⇒ vớt theo cặp trước.
    const cap = m ? [...m[1].matchAll(/\{\s*"p"\s*:\s*"([^"]*)"\s*,\s*"t"\s*:\s*"((?:[^"\\]|\\.)*)"/g)].map((x) => ({ p: x[1], t: JSON.parse(`"${x[2]}"`) })) : [];
    if (cap.length) return { bubbles: cap };
    const ds = m ? [...m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((x) => JSON.parse(`"${x[1]}"`)) : [];
    if (ds.length) return { bubbles: ds };
    throw e;
  }
}


/** 19/11: tóm một đoạn lịch sử CŨ (ngoài khung chi tiết) thành sự cố + tóm lược. Mã tin c1… tính từ `dau` để ghép nhiều đoạn. */
const KHOI_GOI_Y = (ma) => (ma.length ? `\nCODE ĐÁNH DẤU CÁC TIN SAU CẦN XEM KỸ (có thể không phải gì; nếu đúng là chuyện cần lưu ý thì PHẢI ghi, nếu không thì bỏ qua): ${ma.join(", ")}\n` : "");

export function promptLichSuCu(doan, dau = 0, ghiChu = [], goiY = []) {
  const dong = doan.map((m, i) => {
    const media = [m.clip && "[gửi clip video]", m.anh && "[gửi ảnh]", m.sticker && "[sticker]"].filter(Boolean).join(" ");
    return `c${dau + i + 1} | ${m.t} | ${m.vai === "gv" ? "GV (thầy)" : "HV"} | ${media}${media && m.text ? " " : ""}${m.text.replace(/\n+/g, " / ")}`;
  }).join("\n");
  return `Bạn đọc một đoạn lịch sử chat CŨ giữa học viên piano online (HV) và giáo viên (GV, xưng "thầy") của Thầy Minh Piano, để giáo viên sau này không bị bất ngờ (cả chuyện xấu lẫn tin vui lớn).
Trả về DUY NHẤT JSON:
{"su_co":[${MAU_LUU_Y("c")}],
"tom_luoc":"2–3 câu: giai đoạn này HV học bài gì, nhịp gửi bài, thái độ chung"}
Quy tắc:
- su_co = danh sách CẦN LƯU Ý trong đoạn chat này. Không có thì [].
${LUAT_LUU_Y("c")}
- Chỉ dùng thông tin trong đoạn chat. Không đoán.${KHOI_GOI_Y(goiY)}
${ghiChu.length ? `GHI CHÚ NỘI BỘ (để hiểu bối cảnh, không trích làm nguồn):\n${ghiChuText(ghiChu)}\n` : ""}ĐOẠN CHAT CŨ (mã | ngày giờ VN | người gửi | nội dung):
${dong}`;
}

/** 19/11 (bản 3): lượt quét CẦN LƯU Ý RIÊNG, chuyên một việc (câu lệnh làm thẻ ôm nhiều việc nên hay bỏ sót).
 *  Chỉ quét tin MỚI (mã n…) kể từ lần quét trước; vài tin trước đó làm ngữ cảnh (mã x…, không trích);
 *  danh sách đã có (mã k…) để KHÔNG ghi trùng và để cập nhật trạng thái khi có bằng chứng. */
export function promptQuetLuuY(daCo, nguCanh, moi, ghiChu = [], goiY = []) {
  const dong = (ds, ma) => ds.map((m, i) => {
    const media = [m.clip && "[gửi clip video]", m.anh && "[gửi ảnh]", m.sticker && "[sticker]"].filter(Boolean).join(" ");
    return `${ma}${i + 1} | ${m.t} | ${m.vai === "gv" ? "GV (thầy)" : "HV"} | ${media}${media && m.text ? " " : ""}${m.text.replace(/\n+/g, " / ")}`;
  }).join("\n");
  return `Bạn rà các tin nhắn MỚI giữa học viên piano online (HV) và giáo viên (GV, xưng "thầy") của Thầy Minh Piano, để giáo viên không bị bất ngờ (cả chuyện xấu lẫn tin vui lớn).
Trả về DUY NHẤT JSON:
{"su_co":[${MAU_LUU_Y("n")}],
"cap_nhat_cu":[{"ma":"k1","tinh_trang":"Đã qua|Còn ảnh hưởng|Đã xử lý xong","nguon":["n1"]}]}
Quy tắc:
- su_co = các mục CẦN LƯU Ý MỚI xuất hiện trong phần TIN MỚI. KHÔNG ghi lại mục đã có trong DANH SÁCH ĐÃ CÓ (cùng chuyện, cùng đợt). Không có thì [].
${LUAT_LUU_Y("n")}
- cap_nhat_cu: CHỈ khi TIN MỚI có câu cho thấy một mục k… đã khép lại (HV nói đã khỏe/đã ổn; sự cố dịch vụ chỉ "Đã xử lý xong" khi HV xác nhận) hoặc rõ ràng vẫn đang tiếp diễn. Bắt buộc có nguồn n…. Không chắc thì KHÔNG ghi. Không có thì [].
- Chỉ dùng thông tin trong chat. Không đoán.
===== DỮ LIỆU =====
Hôm nay là ${HOM_NAY()}.${KHOI_GOI_Y(goiY)}
${ghiChu.length ? `GHI CHÚ NỘI BỘ (Pancake, để hiểu bối cảnh):\n${ghiChuText(ghiChu)}\n` : ""}DANH SÁCH ĐÃ CÓ (mã k…):
${daCo.map((x, i) => `k${i + 1} | ${x.ngay} · ${x.loai} · ${x.tom_tat}${x.tinh_trang ? ` · ${x.tinh_trang}` : ""}`).join("\n") || "(chưa có)"}
NGỮ CẢNH (tin ngay trước phần mới, chỉ để hiểu, KHÔNG trích làm nguồn):
${dong(nguCanh, "x") || "(không có)"}
TIN MỚI (mã | ngày giờ VN | người gửi | nội dung):
${dong(moi, "n")}`;
}
