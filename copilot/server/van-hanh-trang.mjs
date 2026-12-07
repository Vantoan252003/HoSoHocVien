// Trang "Vận hành hôm nay" (http://127.0.0.1:8787/van-hanh). Chỉ chạy trên máy này. Tự làm mới mỗi phút.
// Không có nút mở hội thoại: mở hội thoại trên giao diện Pancake sẽ đánh dấu đã đọc (CLAUDE.md luật 2).
export const trangVanHanh = () => `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vận hành hôm nay</title>
<style>
:root{--bg:#f4f5f2;--card:#fff;--fg:#1c211b;--fg2:#5b6359;--line:#dde1da;--acc:#0F6E56;--gap:#b3261e;--gap-bg:#fbe9e7;--cao:#9a5b00;--cao-bg:#fdf0d8;--vua:#2c64a8;--vua-bg:#e6eef9;--thap:#5b6359;--thap-bg:#eef0ec;--ok:#1d7a46}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#121512;--card:#1b1f1b;--fg:#e6e9e4;--fg2:#a2aa9f;--line:#2d332c;--acc:#5fc4a2;--gap:#ff8a80;--gap-bg:#3a1a18;--cao:#f0b55a;--cao-bg:#33280f;--vua:#8db7ef;--vua-bg:#182436;--thap:#a2aa9f;--thap-bg:#232822;--ok:#6fd39a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
header{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);padding:12px 16px;z-index:2}
.w{max-width:1100px;margin:0 auto}h1{font-size:18px;margin:0 0 4px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--fg2);margin:22px 0 8px}
.meta{color:var(--fg2);font-size:12.5px}.meta b{color:var(--fg)}.warn{background:var(--cao-bg);color:var(--cao);padding:8px 12px;border-radius:8px;margin-top:8px;font-weight:600}
main{padding:0 16px 40px}.truc{display:flex;flex-wrap:wrap;gap:6px}.chip{background:var(--card);border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:12.5px}
.chip.im{border-color:var(--cao);color:var(--cao)}.card{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--line);border-radius:10px;padding:10px 12px;margin:8px 0}
.card.gap{border-left-color:var(--gap)}.card.cao{border-left-color:var(--cao)}.card.vua{border-left-color:var(--vua)}.card.thap{border-left-color:var(--thap)}
.tag{display:inline-block;font-size:11px;font-weight:700;border-radius:6px;padding:1px 7px;margin-right:6px;vertical-align:1px}
.tag.gap{background:var(--gap-bg);color:var(--gap)}.tag.cao{background:var(--cao-bg);color:var(--cao)}.tag.vua{background:var(--vua-bg);color:var(--vua)}.tag.thap{background:var(--thap-bg);color:var(--thap)}
.t{font-weight:600}.d{color:var(--fg2);font-size:13px;margin-top:2px;overflow-wrap:anywhere}.ds{margin:6px 0 0;padding-left:18px;font-size:13px;color:var(--fg2)}
.row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:8px}.row .sp{flex:1}.cid{font:11px ui-monospace,Menlo,monospace;color:var(--fg2)}
button{font:inherit;font-size:12.5px;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:8px;padding:3px 10px;cursor:pointer;min-height:28px}
button:hover{border-color:var(--fg2)}button.on{background:var(--acc);border-color:var(--acc);color:#fff}
details summary{cursor:pointer;color:var(--fg2);margin:6px 0}.empty{color:var(--fg2);font-style:italic}
table{border-collapse:collapse;font-size:13px}td,th{border-bottom:1px solid var(--line);padding:4px 10px;text-align:left}
footer{color:var(--fg2);font-size:12px;margin-top:28px}
</style></head><body>
<header><div class="w"><h1>Vận hành hôm nay</h1><div class="meta" id="meta">Đang tải…</div><div id="canh"></div></div></header>
<main class="w">
<h2>Đang trực giờ này</h2><div class="truc" id="truc"></div>
<div id="ds"></div>
<details id="khet"><summary>Cảnh báo đã hết trong ngày</summary><div id="het"></div></details>
<h2>Đánh giá tuần thử</h2><div id="tk"></div>
<footer>Chỉ đọc Pancake (GET), không gửi tin, không gọi AI, dữ liệu nằm trên máy này. Không mở hội thoại từ trang này: muốn xem thì tìm học viên trên Pancake như bình thường.
Cảnh báo chỉ để quản lý hỏi han, không gắn lương hay vi phạm. Ngưỡng sửa ở <code>copilot/data-private/van-hanh/cau-hinh.json</code>.</footer>
</main>
<script>
const H={"X-Tro-Ly":"1","content-type":"application/json"};
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const NHOM=[["gap","Gấp"],["tin-troi","Tin trôi: đã xem mà chưa ai trả lời"],["gv-im","GV đang trong giờ đăng ký mà im lặng"],["ca-doi","Cả trang im lặng"],["gio-trong","Giờ không ai trực"],["hv-cho","Học viên chờ quá ngưỡng"],["ton-dem","Tồn từ lúc không ai trực"],["thieu-hen","Nghi thiếu hẹn (cuối phiên)"],["sales-cho","Chờ Sales"]];
const MUC={gap:"Gấp",cao:"Cao",vua:"Vừa",thap:"Thấp"};
const TEN_LOAI=Object.fromEntries(NHOM);
const mo=new Set();
function the(c){
  const dg=c.danhGia?.kq;
  const nut=k=>'<button data-id="'+esc(c.id)+'" data-kq="'+k+'" class="'+(dg===k?"on":"")+'">'+({dung:"Đúng",sai:"Sai",bo:"Bỏ qua"}[k])+'</button>';
  const ds=c.ds?'<ul class="ds">'+c.ds.slice(0,30).map(x=>'<li>'+esc(x.hv)+' · '+esc(x.page)+' · '+x.phut+'′'+(x.clip?' · '+x.clip+' clip':'')+' — '+esc(x.tom)+'</li>').join("")+'</ul>':'';
  return '<div class="card '+c.muc+'"><div class="t"><span class="tag '+c.muc+'">'+MUC[c.muc]+'</span>'+esc(c.tieuDe)+'</div><div class="d">'+esc(c.chiTiet||"")+'</div>'+ds+
   '<div class="row">'+(c.page?'<span class="cid">'+esc(c.page)+(c.cid?' · '+esc(c.cid):'')+'</span>':'')+'<span class="sp"></span><span class="meta">Thấy từ '+(c.lanDau?new Date(c.lanDau).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"}):"")+'</span>'+nut("dung")+nut("sai")+nut("bo")+'</div></div>';
}
async function tai(){
  let s; try{ s=await fetch("/api/van-hanh/tinh-trang",{headers:H}).then(r=>r.json()); }catch(e){ document.getElementById("meta").textContent="Máy chủ Trợ lý chưa chạy. Mở Terminal: cd copilot && npm run chay"; return; }
  const db=s.dongBo, gio=new Date(s.bayGio).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"});
  document.getElementById("meta").innerHTML="Ngày vận hành <b>"+s.ngay.split("-").reverse().slice(0,2).join("/")+"</b> · bây giờ <b>"+gio+"</b> · lần đọc Pancake gần nhất: <b>"+(db.xong?db.cachPhut+" phút trước":"chưa có")+"</b>"+(db.soHoiThoai?" ("+db.soHoiThoai+" hội thoại mới cập nhật)":"")+" · lịch ca: <b>"+(s.lich.co?"có":"chưa có")+"</b>"+(s.lich.check?" · phụ trách check trình độ giờ này: <b>"+esc(s.lich.check)+"</b>":"");
  const canh=[];
  if(!db.xong||db.cachPhut>s.phutDoc*2+5) canh.push("Chưa đọc được Pancake "+(db.xong?db.cachPhut+" phút":"lần nào")+". Mở Chrome, để một tab https://pancake.vn/robots.txt (đã đăng nhập Pancake) và không đóng tab đó.");
  if(db.dang) canh.push("Đang đọc Pancake…");
  if(!s.lich.co) canh.push("Chưa có lịch ca hôm nay"+(s.lich.loi?": "+s.lich.loi:"")+". Luật GV im lặng / giờ trống tạm tắt.");
  if(db.loi&&db.loi.length) canh.push("Lần đọc trước có "+db.loi.length+" lỗi: "+db.loi.slice(0,2).join("; "));
  document.getElementById("canh").innerHTML=canh.map(x=>'<div class="warn">'+esc(x)+'</div>').join("");
  document.getElementById("truc").innerHTML=s.dangTruc==null?'<span class="empty">Chưa có lịch ca.</span>':s.dangTruc.length?s.dangTruc.map(t=>{const im=s.canhBao.some(c=>c.loai==="gv-im"&&c.gv===t.gv);return '<span class="chip'+(im?" im":"")+'">'+esc(t.gv)+(t.check?" · check":"")+" · tin cuối "+(t.cuoiTxt||"–")+'</span>';}).join(""):'<span class="empty">Giờ này không ai đăng ký trực.</span>';
  let h="";
  for(const [k,ten] of NHOM){
    const ds=s.canhBao.filter(c=>c.loai===k); if(!ds.length) continue;
    const xem=mo.has(k)?ds:ds.slice(0,8);
    h+='<h2>'+esc(ten)+' · '+ds.length+'</h2>'+xem.map(the).join("")+(ds.length>xem.length?'<button data-mo="'+k+'">Xem thêm '+(ds.length-xem.length)+'</button>':'');
  }
  document.getElementById("ds").innerHTML=h||'<h2>Cảnh báo</h2><p class="empty">Không có cảnh báo nào.</p>';
  document.getElementById("het").innerHTML=s.daHet.length?s.daHet.map(c=>'<div class="d">'+new Date(c.het).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})+' · '+esc(TEN_LOAI[c.loai]||c.loai)+' · '+esc(c.tieuDe)+(c.danhGia?' · đã đánh giá: '+({dung:"Đúng",sai:"Sai",bo:"Bỏ qua"}[c.danhGia.kq]):'')+'</div>').join(""):'<p class="empty">Chưa có.</p>';
  const tk=Object.entries(s.thongKe);
  document.getElementById("tk").innerHTML=tk.length?'<table><tr><th>Loại</th><th>Đúng</th><th>Sai</th><th>Bỏ qua</th></tr>'+tk.map(([k,v])=>'<tr><td>'+esc(TEN_LOAI[k]||k)+'</td><td>'+v.dung+'</td><td>'+v.sai+'</td><td>'+v.bo+'</td></tr>').join("")+'</table>':'<p class="empty">Chưa có đánh giá. Bấm Đúng / Sai / Bỏ qua trên từng cảnh báo để cuối tuần chỉnh ngưỡng.</p>';
}
document.addEventListener("click",async e=>{
  const b=e.target.closest("button"); if(!b) return;
  if(b.dataset.mo){mo.add(b.dataset.mo);return tai();}
  if(b.dataset.kq){b.disabled=true;await fetch("/api/van-hanh/danh-gia",{method:"POST",headers:H,body:JSON.stringify({id:b.dataset.id,kq:b.dataset.kq})});tai();}
});
tai(); setInterval(tai,60e3);
</script></body></html>`;
