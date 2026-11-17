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

/** Tách các buổi sửa bài bằng code: tin HV có clip → chuỗi trả lời của GV ngay sau đó. Trả 3 buổi gần nhất. */
export function phienGanNhat(list, soPhien = 3) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    if (list[i].vai !== "hv" || !list[i].clip) continue;
    let j = i + 1; while (j < list.length && list[j].vai === "hv") j++;
    const gv = []; let k = j; while (k < list.length && list[k].vai === "gv") gv.push(k++);
    if (gv.length) out.push({ hv: [i], gv });
  }
  return out.slice(-soPhien).map((p) => ({ ...p, ngay: list[p.gv[0]].t.slice(0, 10) }));
}

export function promptThe(list, gioiTinh) {
  const ps = phienGanNhat(list);
  const nhan = ["PHIÊN GẦN NHẤT", "PHIÊN TRƯỚC ĐÓ", "PHIÊN TRƯỚC NỮA"];
  const fmt = (i) => `m${i + 1} | ${list[i].t} | ${list[i].vai === "gv" ? "GV" : "HV"} | ${list[i].clip ? "[clip] " : ""}${list[i].text.replace(/\n+/g, " / ")}`;
  const phienText = ps.length ? [...ps].reverse().map((p, idx) => `### ${nhan[idx]} (${p.ngay})\n${[...p.hv, ...p.gv].map(fmt).join("\n")}`).join("\n\n") : "(Không tách được buổi sửa nào: chưa có lượt HV gửi clip rồi GV trả lời)";
  return promptTheGoc(list, gioiTinh, phienText);
}

function promptTheGoc(list, gioiTinh, phienText) {
  return `Bạn là trợ lý cho giáo viên sửa bài piano online của thương hiệu Thầy Minh Piano. Đọc lịch sử chat dưới đây giữa học viên (HV) và giáo viên (GV, xưng "thầy"). Hôm nay là ${HOM_NAY()}.
Trả về DUY NHẤT một JSON theo đúng mẫu:
{"xung_ho":{"cap":"chị – thầy","tep":"Nữ trẻ|Nam trẻ|Nữ già|Nam già|Trẻ em/Phụ huynh|Chưa rõ","can_cu":"...","nguon":["m1"]},
"dang_tap":{"bai":"tên bài hoặc null","trang":"tr.xx NLCB hoặc null nếu chat không nói","bat_dau":"dd/mm hoặc null","so_ngay":0,"so_phien":0,"nguon":["m1"]},
"lan_truoc":{"ngay":"dd/mm","giao":"...","khen":"... hoặc null","nguon":["m1"]} hoặc null,
"loi_cu":[{"ten":"...","so_phien_lap":0,"trang_thai":"đang theo dõi|lặp nhiều lần|GV đã xác nhận hết|chưa xác minh đã hết","nguon":["m1"]}],
"can_luu_y":{"noi_dung":"...","goi_y":"...","da_qua":false,"nguon":["m1"]} hoặc null,
"canh_bao_lap":"... hoặc null",
"phien_moi":{"tac_vu":"Sửa bài|Sửa bài + Tâm sự|Sửa bài + Giải đáp|Tâm sự|Giải đáp|Bảo lưu|Gửi tài liệu|Râu ria|Check trình độ|Chưa rõ","ly_do":"..."}}
Quy tắc bắt buộc:
- Chỉ dùng thông tin có trong chat. Mỗi mục ghi mã tin (m…) làm nguồn. Không có thông tin thì ghi null, KHÔNG đoán.
- Tệp: HV xưng em/bạn thì Nữ trẻ hoặc Nam trẻ (giới tính theo hồ sơ: ${gioiTinh || "không có"}; không có thì ghi "Chưa rõ", KHÔNG đoán theo tên); xưng chị/cô thì Nữ già; anh/chú thì Nam già; phụ huynh nhắn thay con thì Trẻ em/Phụ huynh.
- QUAN TRỌNG VỀ THỜI GIAN: học viên đi qua nhiều bài theo thời gian. Chỉ những gì thuộc BÀI ĐANG TẬP mới là "hiện tại". Bài GV đã cho qua / HV đã xong là CHUYỆN CŨ, không đưa vào lỗi cũ.
- dang_tap, lan_truoc, loi_cu: dựa CHỦ YẾU vào mục "CÁC BUỔI SỬA GẦN NHẤT" bên dưới (đã tách sẵn).
  · dang_tap.bai = (các) bài/bài tập GV giao ở PHIÊN GẦN NHẤT; nhiều mục thì ghép bằng " + ". Nếu ở phiên gần nhất GV giao bài MỚI thì so_phien = 0 và bat_dau = ngày phiên gần nhất.
  · lan_truoc = PHIÊN GẦN NHẤT: GV giao gì, khen gì.
  · loi_cu = chỉ lỗi GV nêu trong các buổi gần nhất VÀ thuộc bài vẫn đang tập (hoặc GV dặn rõ là tiếp tục để ý ở bài sau). Nếu ở phiên gần nhất GV cho qua bài và không nêu lỗi nào cần theo dõi → loi_cu = []. KHÔNG liệt kê lỗi của bài đã xong.
  · trang_thai lỗi: "GV đã xác nhận hết" chỉ khi GV nói rõ; xuất hiện từ 3 buổi trở lên ghi "lặp nhiều lần"; còn lại "đang theo dõi". Tối đa 3 lỗi.
- can_luu_y: chuyện đời sống đáng kể (bệnh, mổ, tang, thai sản, biến cố, tin vui lớn, nản bỏ học, bảo lưu vì lý do riêng). Chỉ ghi nếu xảy ra trong 45 ngày gần đây HOẶC vẫn đang ảnh hưởng. Nếu chuyện đã kết thúc (ví dụ đã hết bảo lưu, HV đã quay lại học bình thường) thì da_qua = true. Kể ngắn diễn tiến và thái độ HV; phần thái độ là nhận định nên dùng "có vẻ". Không có thì null.
- canh_bao_lap: nếu một lỗi kỹ thuật lặp từ 3 phiên trở lên, viết 1 câu đời thường gợi ý báo group case khó nếu lần này vẫn còn. Không có thì null.
- phien_moi: phân loại lượt yêu cầu MỚI NHẤT của HV. Bảo lưu + Tâm sự không bao giờ ghép; câu hỏi về chính lỗi đang sửa thuộc Sửa bài; câu hỏi ngoài bài là Giải đáp; HV kể chuyện buồn/nản đáng kể là Tâm sự; chỉ cảm ơn/xã giao là Râu ria.
- Tiếng Việt đời thường, ngắn gọn, không thuật ngữ kỹ thuật.

CÁC BUỔI SỬA GẦN NHẤT (đã tách sẵn, mới nhất trước):
${phienText}

TOÀN BỘ LỊCH SỬ GẦN ĐÂY (mã | ngày giờ VN | người gửi | nội dung), dùng cho xưng hô, chuyện đời sống, phân loại tin mới nhất:
${lichSu(list)}`;
}

export function promptHoi(list, gioiTinh, cauHoi) {
  return `Bạn trả lời câu hỏi của giáo viên về MỘT học viên, chỉ dựa trên lịch sử chat dưới đây. Hôm nay ${HOM_NAY()}.
Quy tắc: trả lời 1–3 câu, tiếng Việt đời thường; ghi mã tin (m…) làm nguồn. Không tìm thấy thì nói "Không thấy trong lịch sử chat" (không được nói là chưa từng có). Không viết tin nhắn gửi học viên (nếu được nhờ, nói: "Thầy dùng nút Viết câu trả lời bên dưới nhé"). Không nhận xét lỗi trong video (nói: "Em chưa xem được video, thầy xem clip giúp em").
Trả về DUY NHẤT JSON: {"tra_loi":"...","nguon":["m1"]}
Giới tính theo hồ sơ: ${gioiTinh || "không có"}
LỊCH SỬ CHAT:
${lichSu(list)}
CÂU HỎI: ${String(cauHoi).slice(0, 500)}`;
}

const THU = { 0: "Chủ nhật", 1: "thứ 2", 2: "thứ 3", 3: "thứ 4", 4: "thứ 5", 5: "thứ 6", 6: "thứ 7" };
export function ngayHen(n) {
  const d = new Date(Date.now() + 7 * 3600e3 + n * 864e5);
  return { thu: THU[d.getUTCDay()], dm: `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}` };
}

export function promptViet(card, form, tinMoiNhat) {
  const flows = ["Chưa đạt, sửa lại đoạn đang tập rồi gửi lại", "Đạt, cho qua bài/đoạn mới nhưng nhắc lỗi nhỏ cần theo dõi", "Đạt, cho qua bài, không có lỗi cần sửa"];
  const h = ngayHen(Number(form.hen) || 3);
  const t = String(form.tacVu || "Sửa bài");
  const olds = (form.loiCu || []).map((x) => `- ${x.ten}: ${x.trangThai}`).join("\n") || "(không có)";
  return `Bạn viết tin nhắn trả lời học viên piano online, theo giọng Thầy Minh Piano. Giáo viên (GV) đã xem clip và quyết định nội dung; bạn chỉ diễn đạt lại thành lời nhắn tự nhiên.
GIỌNG THẦY MINH: có nghề nhưng không phô nghề; ấm, thẳng thắn, tử tế; văn nói, câu ngắn vừa; không giọng quảng cáo, không giáo điều, không khen sáo.
QUY TẮC CỨNG:
- Xưng "thầy", gọi người nhận theo đúng cặp xưng hô: ${card?.xung_ho?.cap || "theo lịch sử"}.${/Phụ huynh/.test(card?.xung_ho?.tep || "") ? ' Đang nói với phụ huynh về con; gọi phụ huynh là "mẹ"/"ba" theo lịch sử, nói về "bé".' : ""}
- Viết tắt nhẹ (e, ko, đc, nha) chỉ khi học viên xưng em; với chị/anh/cô/chú/phụ huynh viết đầy đủ, lịch sự.
- 2 đến 5 bong bóng chat, mỗi bong bóng một nhịp: hỏi han/khen → lỗi → cách tập → hẹn. Không tiêu đề, không đánh số, không gạch đầu dòng.
- Chỉ khen đúng điều GV ghi. GV để trống phần khen thì chỉ ghi nhận nỗ lực, không bịa lời khen kỹ thuật.
- Không viết như đã tự xem video; nguyên nhân lỗi nếu nói thì dùng "có thể", "thường là".
- Không bịa số lần tập, tốc độ BPM, tên clip Gallery; không hứa gửi video riêng, bảo lưu, ưu đãi hay quyền lợi.
- Tối đa 3 lỗi trọng tâm. Không bịa lỗi khi GV chọn "Đạt, qua bài".
- Hẹn đúng ngày GV chọn: ${h.thu} (${h.dm}).
${card?.can_luu_y ? `- CHUYỆN CẦN LƯU Ý: ${card.can_luu_y.noi_dung} Gợi ý: ${card.can_luu_y.goi_y || ""} Nếu chưa được hỏi thăm sau chuyện này thì bong bóng đầu xử lý phần con người trước, ngắn gọn, không khơi lại chi tiết.` : ""}
${/Tâm sự/.test(t) ? "- Phiên có phần TÂM SỰ: phản hồi cảm xúc thật, tháo áp lực trước, rồi mới nói chuyện tập; không ép tiến độ." : ""}
${/Giải đáp/.test(t) ? "- Phiên có phần GIẢI ĐÁP: trả lời câu hỏi ngoài bài thành một bong bóng riêng, đúng ý GV, không thêm thông tin GV không nói." : ""}
THÔNG TIN GV NHẬP:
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
  res.push([bubbles.length >= 2 && bubbles.length <= 5, "Từ 2 đến 5 bong bóng"]);
  return res;
}

/** Lấy JSON từ câu trả lời AI (chịu được chữ thừa xung quanh). */
export function docJSON(text) {
  const s = String(text); const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("AI không trả JSON");
  return JSON.parse(s.slice(a, b + 1));
}
