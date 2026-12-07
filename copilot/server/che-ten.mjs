// Che thông tin riêng của học viên trước khi đưa đoạn chat cho AI (anh Dũng duyệt chạy thử 05/12). Thà che thừa.
const L = "\\p{L}";
const THUONG = new Set("Dạ Da Vâng Vang Thầy Thày Thay Cô Co Em E Chị Chi Anh Con Mình Minh Bạn Ban Bác Cháu Ok Oke Okie Vậy Nay Hôm Hom Cảm Cám Cam On Ơn Xin Bài Bai Khi Nếu Neu Để De Còn Con Hay Với Và Mà Nhưng Thì Là Có Co Không Khong Sao Ủa À Ah Ừ Hi Hello Chào Chao Black Friday Je Commence Always With Me Sonatina Facebook Messenger Gmail Drive Google Youtube Zalo Khoá Khóa Grade Online Video Link File Clip Piano Pro Meet Fa Sol La Si Đô Rê Mi Sách Sach Tài Liệu Học Phí Thứ Hai Ba Tư Năm Sáu Bảy Chủ Nhật Sáng Trưa Chiều Tối Ngày Tuần Tháng Giờ".split(" "));
const MO = new Set("Dạ Da Vâng Vang Thầy Thay Cô Em Chị Mình Bạn Cháu Ok Cảm Cám Ơn On Xin Khi Nếu Để Và Mà Thì Có Không Sao Hi Hello Chào Hôm Nay Gửi Cho Của Bài".split(" "));
const DIA_CHI = new RegExp(`(?<![${L}])(phường|quận|huyện|xã|thôn|ấp|tỉnh|thành phố|chung cư|toà nhà|tòa nhà|căn hộ|block|kdc|khu đô thị|khu dân cư|khu phố|ngõ|ngách|hẻm|số nhà|địa chỉ|đ\\/c|đc:|dc:|sđt|sdt|người nhận|ng nhận|hà nội|ha noi|tp\\.? ?hcm|hcm|sài gòn|sai gon|đà nẵng|cần thơ|hải phòng|đồng nai|bình dương|long an|nha trang|lâm đồng|khánh hoà)(?![${L}])`, "giu");
const SO_NHA = /\b(số|so|căn|lô|lo)?\s*[a-z]?\d{1,4}([/-][a-z0-9]{1,5})+\b|\b\d{1,4}[a-z]?\s+(đường|duong|phố|pho)\b/i;
const boDau = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
export function cheTin(x, ten = "") {
  let s = String(x || "").replace(/\s+/g, " ").trim(); if (!s) return "";
  if (/stk|tài khoản|chủ tk|ngân hàng/i.test(s) && /\d{5,}/.test(s)) return "[thông tin chuyển khoản]";
  const dt = /(\+?84|0)([\s.-]?\d){8,10}/.test(s), dc = (s.match(DIA_CHI) || []).length;
  if (dt || dc >= 2 || (dc && /\d/.test(s)) || (SO_NHA.test(s) && /,/.test(s))) return /stk|tài khoản|chuyển khoản|ngân hàng/i.test(s) ? "[thông tin chuyển khoản]" : "[gửi địa chỉ / số điện thoại]";
  s = s.replace(/https?:\/\/\S+/g, (u) => /youtu/.test(u) ? "[link youtube]" : /drive|docs\.google/.test(u) ? "[link drive]" : "[link]").replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]").replace(/\d[\d .,-]{5,}\d/g, "[số]").replace(/\b[A-Z]\d{5}\b/g, "[mã]");
  for (const t of [ten, boDau(ten)]) if (t.length > 2) s = s.split(t).join("[tên]");
  for (const t of ten.split(/[^\p{L}]+/u)) if (t.length > 2 && !THUONG.has(t) && /^\p{Lu}/u.test(t)) s = s.replace(new RegExp(`(?<!\\p{L})${t.replace(/[^\p{L}]/gu, "\\$&")}(?!\\p{L})`, "gu"), "[tên]");
  // Từ 2 chữ viết hoa liền nhau trở lên: giữ chữ thường gặp ở đầu cụm (Dạ, Em, Thầy…), phần còn lại coi như tên riêng. Cả cụm đều là chữ thường gặp thì giữ.
  return s.replace(/(?<!\p{L})\p{Lu}\p{Ll}*(?: \p{Lu}\p{Ll}*)+(?!\p{L})/gu, (m) => { const w = m.split(" "); if (w.every((x) => THUONG.has(x))) return m; let i = 0; while (i < w.length && MO.has(w[i])) i++; return [...w.slice(0, i), i < w.length ? "[tên]" : ""].join(" ").trim(); }).replace(/(\[tên\]\s*){2,}/g, "[tên] ").trim();
}
