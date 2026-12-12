// Cấp bậc theo KỲ LƯƠNG và cách làm tròn của sheet, theo bản gốc demo/dang-ky-ca-mo-phong.html sửa 03/12/2026 (chép tới bản 12/12).
// Cùng tên hàm, cùng cách tính bản gốc. may.js gọi taoKyLuong(...) một lần, đưa vào các hàm / số của nó.
/* Mã chép nguyên từ bản gốc, không theo luật viết của phần React. */

// m: chỗ nối với may.js. Gọi lười (hàm) vì may.js khai báo các thứ này SAU chỗ gọi taoKyLuong.
//  thangKey(d) · ngayI(i) · thangCua(i) · soNgay() = SO_NGAY · capTai(n,thang) · hsCua(cap) = CAP_BAC[cap] · luongNgay(n,i) · thuongTuan(n,w) · kqDen()
export function taoKyLuong(m){
  // 03/12: cấp bậc tính theo KỲ LƯƠNG của ngày đang xem (tab tháng của sheet chứa ngày đó), không còn cố định tháng 11.
  // Kỳ tháng 12 = 30/11 → 03/01 nên lấy tháng ở GIỮA kỳ để ra "2026-12".
  const kyThang=t=>m.thangKey(m.ngayI(Math.floor((t.tu+t.den)/2)));
  const kyCua=i=>kyThang(m.thangCua(Math.max(0,Math.min(m.soNgay()-1,i))));
  const capKy=(n,i)=>m.capTai(n,kyCua(i));
  const hsKy=(n,i)=>m.hsCua((capKy(n,i)||{}).cap||"Junior");
  const hsCap=n=>hsKy(n,m.kqDen()); // hệ số của kỳ chứa ngày cuối khoảng đang xem
  // (a + b) × cấp bậc của khoảng a..b: lương mỗi ngày và thưởng mỗi tuần nhân hệ số của chính kỳ lương đó (khoảng tự chọn vắt qua 2 kỳ vẫn đúng).
  function abNhan(n,k,a,b){const mp=new Map(),cong=(i,x)=>{const h=hsKy(n,i);mp.set(h,(mp.get(h)||0)+x);};for(let i=a;i<=b;i++)cong(i,m.luongNgay(n,i));k.tuanTinh.forEach(w=>cong(w*7+6,m.thuongTuan(n,w).tien));let s=0;mp.forEach((x,h)=>{s+=x*h;});return s;}
  return{kyThang,kyCua,capKy,hsKy,hsCap,abNhan};
}

// 03/12: làm tròn WU/giờ trên số nguyên (WU × 100) để 7,035 ra 7,04 như ROUND của sheet; trước đó số thực cho 7,03.
// Dùng ở wgEC, wgXong (bản gốc viết thẳng trong hai hàm đó).
export const wgTron=(u,g)=>g?Math.round(Math.round(u*100)/g)/100:0;
// so2 của bản gốc (03/12 thêm 1e-6 để số kiểu 7,035 làm tròn lên như sheet)
export const tron2=x=>Math.round(x*100+1e-6)/100;
