// 30/11 thầy: màn duyệt Nhắc trả bài phải đưa CHỨNG CỨ để CSKH duyệt mà không cần mở Pancake.
// Bộ dấu hiệu dùng chung: máy quét (chỉ ghi MÃ dấu hiệu + ngày, không ghi chữ) và máy chủ (đọc trực tiếp 5 tin cuối để tô đúng chữ).
// Bản đầu dựa trên nghiên cứu "câu may đo" 30/11 (CSKH tự viết thay câu mẫu sau ≥5 ngày im). Sửa danh sách ở đây là đủ cho cả hai bên.

// 01/12 (quét nhiều năm): việc nhắc gửi từ HAI tài khoản Pancake. "Củ Cải Trắng" 2024 → 7/2026; "Nguyễn T. Kim Hồng" từ 8/2026 (2.470 câu mẫu riêng tháng 11).
// Trước đây máy chỉ nhận tên đầu ⇒ lượt nhắc của tài khoản sau bị ghi là "GV". Thêm tài khoản CSKH mới thì thêm vào đây.
export const TK_CSKH = new Set(["Củ Cải Trắng", "Nguyễn T. Kim Hồng"]);
export const laCSKH = (ten) => TK_CSKH.has(String(ten ?? ""));
// 13/12: tin MÁY gửi qua API Pancake (luồng Tạo hồ sơ của Sales: gtl1–4, txn) mang tên "Public API" và vẫn có uid như người.
// Vẫn tính là tương tác (mốc 5 ngày), nhưng KHÔNG phải người nhắc trả bài ⇒ không tính "câu riêng", không cộng số lần nhắc.
export const TK_MAY = new Set(["Public API"]);
export const laTinMay = (ten) => TK_MAY.has(String(ten ?? ""));

export const boDau = (s) => String(s ?? "").normalize("NFC").replace(/<[^>]+>/g, " ")
  .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

// muc: "do" = không nên gửi câu mẫu vui, "vang" = xem qua rồi quyết.
// goi: câu gợi ý ({b} = cách gọi học viên: em/chị/anh/con; {B} viết hoa đầu câu). null = không gợi ý câu, chỉ gợi ý việc.
// viec: nút gợi ý thêm: tam14 = Tạm ngưng 14 ngày, ngung = Ngưng nhắc, demai = Để mai, bao_gv = báo GV.
export const DAU_HIEU = [
  { ma: "tang_su", nhan: "Gia đình có tang", muc: "do", viec: "tam14",
    re: /\b(qua doi|mat roi|vua mat|da mat|tu tran|dam tang|dam ma|dam hieu|le tang|nha co tang|co tang|chiu tang|de tang|chia buon|thanh kinh chia buon|vieng|moi mat|mat (bo|me|ba|ong|chong|vo|con|anh|chi|em|cha|ba noi|ba ngoai|ong noi|ong ngoai)|(bo|me|cha|ong|ba|chong|vo|ong noi|ong ngoai|ba noi|ba ngoai)( (em|minh|toi|con|chau))?( (moi|vua|da))? mat(?! (ngu|viec|tien|ket noi|mang|song|dien|hut|tap trung|thoi gian|cong|dien thoai)))\b/,
    goi: "Thầy rất tiếc khi biết tin buồn của gia đình {b}. {B} cứ lo việc nhà trước, khi nào thấy ổn thì mình quay lại tập, thầy vẫn ở đây chờ {b} nha." },
  { ma: "om_benh", nhan: "Ốm / nằm viện", muc: "do", viec: "tam14",
    re: /\b(nam vien|nhap vien|xuat vien|benh vien|phau thuat|di mo|bi mo|moi mo|ca mo|bi om|dang om|om qua|om nang|om liet|bi benh|benh nang|bi sot|sot cao|tai nan|gay tay|gay chan|bong gan|chan thuong|dau tay|dau lung|covid|cum a|sot xuat huyet|dieu tri|truyen dich|hoa tri|ung thu|kham benh)\b/,
    goi: "Dạo này {b} đã khoẻ hơn chưa? {B} cứ nghỉ ngơi cho khoẻ hẳn rồi tập lại, thầy vẫn chờ bài của {b} nha." },
  { ma: "sinh_con", nhan: "Mang thai / sinh con / con nhỏ ốm", muc: "do", viec: "tam14",
    re: /\b(sinh con|sinh em be|sinh be|moi sinh|sap sinh|di de|o cu|mang thai|mang bau|co bau|bau bi|thai nghen|be om|con om|chau om|be bi om|con bi om)\b/,
    goi: "Dạo này {b} và gia đình vẫn ổn chứ? Khi nào {b} có chút thời gian thì tập nhẹ vài phút rồi gửi thầy nghe nha, không vội đâu." },
  { ma: "chan_ap_luc", nhan: "Mệt / áp lực / muốn dừng", muc: "do", viec: null,
    re: /\b(ap luc|stress|cang thang|tram cam|met moi qua|kiet suc|chan qua|nan qua|buon qua|khong theo (duoc|kip)|muon dung hoc|muon nghi hoc|xin nghi hoc|bo hoc|dung hoc|khong hoc nua|khong muon hoc)\b/,
    goi: "Thầy thấy dạo này {b} hơi mệt. Mình không cần tập nhiều đâu, mỗi ngày 5 phút thôi cũng được, có gì vướng {b} cứ nhắn thầy nha." },
  { ma: "phien_nhac", nhan: "Đã tỏ ra khó chịu khi bị nhắc", muc: "do", viec: "ngung",
    re: /\b(dung nhac|thoi nhac|khong can nhac|dung nhan tin|nhac hoai|nhac nhieu qua|nhac lien tuc|lam phien|phien qua|bot nhac|dung lam phien|khong can nhan)\b/, goi: null },
  { ma: "khieu_nai", nhan: "Phàn nàn / hoàn tiền", muc: "do", viec: null,
    re: /\b(hoan tien|tra lai tien|khieu nai|that vong|khong hai long|lua dao|phan nan|khong xung dang)\b/, goi: null },
  { ma: "ban_xa", nhan: "Bận / thi cử / đi xa", muc: "vang", viec: null,
    re: /\b(on thi|thi cu|mua thi|dang thi|sap thi|thi hoc ky|thi cuoi ky|thi dai hoc|cong tac|di xa|chuyen nha|ve que|du lich|ban ron|ban qua troi|dang ban|ban viec|cuoi nam ban|deadline)\b/,
    goi: "Dạo này {b} bận quá phải không? Khi nào rảnh {b} tập lại vài phút rồi gửi thầy nghe thử nha." },
  // nghiên cứu 30/11: 8/150 lần gửi câu mẫu rơi vào lúc HV đang chờ GV trả lời hoặc vướng kỹ thuật
  { ma: "ky_thuat", nhan: "Đang vướng kỹ thuật / chờ trả lời", muc: "vang", viec: "bao_gv",
    re: /\b(khong (xem|mo|vao|tai|nghe|gui) duoc|chua (xem|mo|vao|tai|gui) duoc|bi loi|loi (video|link|file)|link (loi|hong)|khong co quyen|chua nhan duoc (tai lieu|video|link)|dan bi (venh|hong|loi)|mat tieng|khong ra tieng)\b/, goi: null },
  { ma: "da_hen", nhan: "Học viên đã hẹn gửi bài", muc: "vang", viec: "demai",
    re: /\b((em|e|minh|toi|con|chi|c|anh|a) (se|xin phep|hua) (gui|nop|quay)|(mai|toi nay|cuoi tuan|tuan sau|vai hom nua|it hom nua) (em|e|minh|toi|con|chi|c|anh)? ?(se )?(gui|nop)|de (em|e|minh|con) tap (them|lai|ky)|(em|e|minh|con) dang tap)\b/,
    goi: "{B} tập tới đâu rồi, xong đoạn nào thì gửi thầy nghe thử nha." },
];
const THEO_MA = Object.fromEntries(DAU_HIEU.map((d) => [d.ma, d]));
export const dauHieu = (ma) => THEO_MA[ma] || null;

// Tìm dấu hiệu trong một tin (chữ đã có dấu). Trả [{ma, tu, den}] (vị trí trên chữ gốc) — máy quét chỉ lấy ma.
export function timDauHieu(txt) {
  const goc = String(txt ?? "").normalize("NFC");
  // bỏ dấu từng ký tự, giữ đúng độ dài để tô được đúng chữ gốc (emoji ⇒ khoảng trắng cùng độ dài)
  let phang = ""; for (const c of goc) { const b = boDau(c); phang += b.length === 1 ? b + " ".repeat(c.length - 1) : " ".repeat(c.length); }
  const ra = [];
  for (const d of DAU_HIEU) { const m = d.re.exec(phang); if (m) ra.push({ ma: d.ma, tu: m.index, den: m.index + m[0].length }); }
  return ra;
}

export function cauGoi(ma, xh) {
  const d = THEO_MA[ma]; if (!d?.goi) return null;
  const b = { chi: "chị" }[xh] || xh || "em"; // xh: chữ đã lưu trong hồ sơ ("Bom", "sr"…) hoặc mã máy đoán
  return d.goi.replaceAll("{b}", b).replaceAll("{B}", b[0].toUpperCase() + b.slice(1));
}
