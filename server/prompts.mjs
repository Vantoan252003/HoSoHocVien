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
- Xưng "thầy", gọi người nhận theo đúng cặp xưng hô: ${card?.xung_ho?.cap || "theo lịch sử"}.${/Phụ huynh/.test(card?.xung_ho?.tep || "") ? ' Đang nói với phụ huynh về con; gọi phụ huynh là "mẹ"/"ba" theo lịch sử, nói về "bé".' : ""}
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
${ref ? `${ref.soTay}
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
 * @param ref { giong, caMau }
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
- Xưng "thầy", gọi theo cặp xưng hô: ${cap}. Viết tắt nhẹ (e, ko, đc) chỉ khi học viên xưng em.${/Phụ huynh/.test(card?.xung_ho?.tep || "") ? ' Đang nói với phụ huynh về con: gọi phụ huynh theo lịch sử, nói về "bé".' : ""}
- Hẹn đúng ngày GV chọn: ${h.thu} (${h.dm}). Viết kiểu thầy hay nhắn ("${h.thu === "Chủ nhật" ? "CN" : "T" + h.thu.slice(-1)}", "${h.thu} này"), không cần ghi ngày/tháng.
- Nếu GHI CHÚ GV có ghi gửi kèm hình hoặc clip hướng dẫn thì giới thiệu ngắn đúng chỗ ("em xem hình này nè"); không ghi thì không nhắc.
${form.khongDua ? "- Lượt này KHÔNG đùa." : "- Được đùa nhẹ về chính bài tập hoặc clip theo mục 3 của sổ giọng văn, nếu bối cảnh cho phép."}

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

/** Kiểm tra nháp bằng luật (Sổ tay v0.9 §11.1). Trả [[đạt?, mô tả], ...]. */
export function kiemTra(bubbles, card, hen) {
  const all = bubbles.join(" ").toLowerCase(); const res = [];
  const pron = String(card?.xung_ho?.cap || "").split(/[ –-]/)[0].toLowerCase();
  if (pron && pron !== "chưa") res.push([new RegExp(`(^|[^a-zà-ỹđ])${pron}([^a-zà-ỹđ]|$)`).test(all), `Gọi đúng “${pron}”`]);
  const h = ngayHen(Number(hen) || 3);
  const chu = { "thứ 2": "thứ hai", "thứ 3": "thứ ba", "thứ 4": "thứ tư", "thứ 5": "thứ năm", "thứ 6": "thứ sáu", "thứ 7": "thứ bảy" }[h.thu];
  res.push([all.includes(h.dm) || all.includes(h.thu.toLowerCase()) || (chu && all.includes(chu)) || (h.thu === "Chủ nhật" && all.includes("chủ nhật")), `Có hẹn ${h.thu} ${h.dm}`]);
  res.push([!/(\b[2-9]\d|\b\d{3,})\s*lần|bpm/.test(all), "Không bịa số lần tập, tốc độ"]);
  res.push([!/video riêng|quay riêng|tặng|miễn phí|bảo đảm|chắc chắn sẽ hết/.test(all), "Không hứa vượt thẩm quyền"]);
  res.push([bubbles.length >= 2 && bubbles.length <= 9, "Từ 2 đến 9 bong bóng"]); // 22/11: sổ giọng bản C viết 4–9 bong bóng ngắn
  return res;
}

/** Lấy JSON từ câu trả lời AI (chịu được chữ thừa xung quanh). */
export function docJSON(text) {
  const s = String(text); const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("AI không trả JSON");
  return JSON.parse(s.slice(a, b + 1));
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
