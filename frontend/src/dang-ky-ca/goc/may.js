// Bộ máy các tab Lịch làm, Kết quả / Kết quả đội, Vi phạm, Cấp bậc, bộ chọn ava, Hỏi nhanh và nốt nhạc trôi của Đăng ký ca.
// Chép nguyên mã bản gốc demo/dang-ky-ca-mo-phong.html (cùng tên hàm, cùng chữ, cùng cách tính) để giao diện y như bản gốc.
// Khác bản gốc:
//  - Dữ liệu lấy từ máy chủ (/api/ca/du-lieu, /api/ca/tuan, /api/ava) thay cho dữ liệu giả / lưu trong trình duyệt.
//  - Ghi (vi phạm, cấp bậc, ghi chú, ava, tăng ca) gửi lên máy chủ; máy chủ ghi nhật ký rồi giao diện tải lại.
//  - Đăng nhập, Đăng ký, Độ phủ, Đổi giờ, Thẩm quyền, Mã đăng nhập, Nhật ký, Quy trình do React vẽ (frontend/src/dang-ky-ca/pages).
//  - Cấp bậc theo kỳ lương, abNhan, làm tròn WU/giờ (bản gốc 03/12) nằm ở goc/ky-luong.js.
//  - Tuần đang xem đổi được (bản gốc chỉ có tuần 30/11 – 06/12).
/* Mã chép nguyên từ bản gốc, không theo luật viết của phần React. */
import { taoKyLuong, tron2, wgTron } from './ky-luong.js'
import { docNgay, hienNgay } from '../../core/lib/ngay'
import { moLich } from '../../core/lib/lich'
import { AVA_DA, AVA_DB, AVA_LUU, AVA_MAT, AVA_MAT_SHAPE, AVA_MAU_TOC, AVA_NEN, AVA_TOC, avaCoBan, avaDbDs, avaDbMau, avaDbNgauNhien, avaNenMacDinh, avaSvg, avaSvgCu, napAva } from '../../core/shell/avaVe.js'

// ---- nối với React ----
// H.goi(đường dẫn, nội dung) → Promise: ghi lên máy chủ (lỗi thì tự báo, trả null). H.lamMoi(): tải lại dữ liệu.
// H.diTab(mã tab): chuyển tab. H.doi(): báo React vẽ lại thanh trên (nhãn khoảng ngày, số việc Cấp bậc).
let H={goi:async()=>null,lamMoi:()=>{},diTab:()=>{},doi:()=>{},toast:()=>{}};
let app=null; // khung React đang cho máy này vẽ (null khi tab đang mở do React vẽ)
let NAP=false; // đã có dữ liệu từ máy chủ chưa
const appOn=(t,f,c)=>document.addEventListener(t,e=>{if(app&&e.target instanceof Node&&app.contains(e.target))f(e);},c);
let DK_DAU=28; // tuần đang xem trên web, tính từ 02/11 (bản gốc: chỉ tuần đăng ký 30/11 – 06/12)
let DAYS=[["T2","30/11"],["T3","01/12"],["T4","02/12"],["T5","03/12"],["T6","04/12"],["T7","05/12"],["CN","06/12"]];
let TUAN_ISO="2026-11-30";
const CA=[
  {ten:"Sáng",gio:"8–12h",slots:[8,9,10,11],can:2},
  {ten:"Trưa",gio:"12–16h",slots:[12,13,14,15],can:2},
  {ten:"Chiều",gio:"16–20h",slots:[16,17,18,19],can:3,chieu:true},
  {ten:"Tối",gio:"20–24h",slots:[20,21,22,23],can:3},
  {ten:"Khuya",gio:"0–3h rạng sáng",slots:[0,1,2],can:2},
];
const SLOTS=[];CA.forEach((c,ci)=>c.slots.forEach(h=>SLOTS.push({h,ci})));
const lbl=h=>`${String(h).padStart(2,"0")}–${String((h+1)%24).padStart(2,"0")}`;
const key=(d,s)=>d*100+s;


// ---- dữ liệu: máy chủ gửi về (napDuLieu, napTuan) ----
let ME=null; // người đang dùng (GV hoặc quản lý)
let NAMES=[]; // GV đang làm, theo thứ tự bảng nhân sự
const BAN_GV=false; // bản gốc có bản gửi GV test dùng tên giả; bản này luôn là bản thật
let QUAN_LY=[];
const TEN_GIA=["An","Bình","Chi","Dương","Giang","Hà","Khoa","Linh","Minh Anh","Ngọc","Phúc"];
let GOI={},ID={}; // tên → tên gọi ngắn (Hỏi nhanh hiểu "Huy", "Th.Vinh") · tên → mã nhân sự
let HAN=new Date(2026,10,29,20,0,0),HAN_TXT="20:00 Chủ Nhật 29/11";
function demTxt(){const ms=HAN-Date.now();if(ms<=0)return"đã quá hạn";const s=Math.floor(ms/1e3),d=Math.floor(s/86400),p=n=>String(n).padStart(2,"0");return`còn ${d?`<b>${d}</b> ngày `:""}<b>${p(Math.floor(s/3600)%24)}:${p(Math.floor(s/60)%60)}:${p(s%60)}</b>`;}
function seeded(seed){let x=seed;return()=>((x=(x*16807)%2147483647)/2147483647);}
const gv={}; // tên → lịch tuần đang xem {sel, tt, rieng, tang, yc, ycKQ}
const lichTrong=()=>({sel:new Set(),tt:"chua",rieng:new Map(),tang:new Set(),yc:null,ycKQ:null});
let weekLocked=false;
const TAC=[["sb","Sửa bài"],["check","Check trình độ"],["ts","Tâm sự"],["gd","Giải đáp / Xử lý vấn đề"],["bl","Xử lý bảo lưu"],["gtl","Gửi tài liệu"],["vp","Việc phụ"]];
const QUYEN={};
const CHECK=new Map(); // key(d,si) -> {n, muon}. Máy chủ xếp (theo mã Apps Script của thầy Minh, bản 16/11).
const WEB={}; // ngày (số ngày từ 02/11) → lịch web {gv, ck} của các tuần đã tải (cho Hôm nay / Ngày mai)
let WEB_XEM=false; // tuần đang xem có ai đăng ký trên web chưa (chưa thì Lịch làm dùng lưới giờ của sheet nếu có)
const dangTruc=(d,si)=>NAMES.filter(n=>gv[n]&&gv[n].tt!=="chua"&&gv[n].sel.has(key(d,si)));
const luotCheck=n=>[...CHECK.values()].filter(v=>v.n===n).length;
const gio=()=>{const t=new Date();return `${String(t.getHours()).padStart(2,"0")}:${String(t.getMinutes()).padStart(2,"0")}`;};

// ---- luật ----
// Hệ số dự kiến: đi theo thứ tự thời gian trong tuần; Ca Chiều x1.5 từ giờ đầu; phần giờ sau mốc 30h cộng 0.5 (không hồi tố).
// Giờ đổi / tăng ca quản lý đã duyệt kèm hệ số riêng thì tính đúng hệ số đó.
function heSo(sel,rieng){
  const order=[];for(let d=0;d<7;d++)SLOTS.forEach((s,si)=>{if(sel.has(key(d,si)))order.push([d,si]);});
  const m=new Map();let cum=0;
  for(const [d,si] of order){const k=key(d,si),base=CA[SLOTS[si].ci].chieu?1.5:1;const f=cum>=30?base+.5:base;const r=rieng&&rieng.get(k);m.set(k,{f:r??f,vuot:cum>=30,rieng:r!=null});cum++;}
  return m;
}
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const hsTxt=v=>v==="tu"?"hệ số tự tính":"x"+(+v).toFixed(1);
// Quản lý thêm GV vào giờ thiếu sau khi chốt (tăng ca). Dùng cho Hỏi nhanh (bảng Độ phủ do React vẽ). Máy chủ ghi và ghi nhật ký.
async function themTangCa(n,d,si,len,hs){
  const ks=[];for(let i=0;i<len;i++)ks.push(key(d,si+i));
  const txt=`${DAYS[d][0]} ${DAYS[d][1]} · ${khoangGio(ks.map(k=>SLOTS[k%100].h))}`;
  const r=await H.goi("/ca/tang-ca",{tuan:TUAN_ISO,sid:ID[n],k:key(d,si),len,hs});
  if(!r)return null;
  H.lamMoi();
  return{moi:r.moi,txt};
}
const dem=(d,si,ngoai)=>NAMES.reduce((n,x)=>n+(x!==ngoai&&gv[x].tt!=="chua"&&gv[x].sel.has(key(d,si))?1:0),0);

// ---- trạng thái giao diện ----
let role="login",qlTab="phu",gvTab="dk",lichMode="toi",kqSort="wu",laQL=null,day=0,ngayDoi;
const $=s=>document.querySelector(s);
const toast=t=>H.toast(t);
const pillTT={nhap:["nhap","Nháp, chưa gửi"],gui:["gui","Đã gửi"],chot:["chot","Đã chốt"],chua:["chua","Chưa mở lịch"]};
const pill=t=>`<span class="pill ${pillTT[t][0]}">${pillTT[t][1]}</span>`;

// ---- Vi phạm → khoản trừ (d) "Vi phạm" của PHIẾU LƯƠNG (ô G70, ghi chú E70) ----
// Nguồn: "NỘI QUY TEAM SỬA BÀI (2026)" bản DỰ THẢO (thầy gửi 28/11), Phần C. Bản chính thức đang viết dở, chưa có phần chế tài.
// Khi bản chính thức có chế tài: cập nhật NOI_QUY / MUC theo văn bản đó và đặt NOI_QUY_BAN="chinh-thuc".
const NOI_QUY_BAN="du-thao";
// C.II: Nhẹ / Trung bình = nhắc nhở lần đầu, tái phạm cùng mức thì phạt; Nghiêm trọng = phạt ngay. Phân bổ: 1/2 quỹ thưởng quý, 1/2 người phát hiện.
const MUC={nhe:{ten:"Nhẹ",phat:50000,ngay:false},tb:{ten:"Trung bình",phat:100000,ngay:false},ng:{ten:"Nghiêm trọng",phat:100000,ngay:true}};
const NOI_QUY=[
  {ma:"a1",muc:"nhe",ten:"Sai nhân xưng"},
  {ma:"a2",muc:"nhe",ten:"Tin nhắn diễn đạt cẩu thả, khó hiểu, thiếu chuyên nghiệp"},
  {ma:"a3",muc:"nhe",ten:"Dùng từ vùng miền ít phổ biến, tiếng lóng"},
  {ma:"b1",muc:"tb",ten:"Xử lý tin nhắn sai thứ tự từ dưới lên"},
  {ma:"b2",muc:"tb",ten:"Cố tình bỏ qua tin nhắn đơn giản, việc WU thấp"},
  {ma:"b3",muc:"tb",ten:"Tự ý chuyển giao case hoặc từ chối case hợp lệ"},
  {ma:"b4",muc:"tb",ten:"Sửa bài sơ sài, bỏ qua lỗi trọng tâm"},
  {ma:"b5",muc:"tb",ten:"Gửi tài liệu / bảo lưu sai quy trình"},
  {ma:"c1",muc:"ng",ten:"Tự ý bỏ ca khi chưa được quản lý duyệt",them:"Kèm chế tài bù WU (mục IV): quản lý tính riêng."},
  {ma:"c2",muc:"ng",ten:"Quên đánh dấu “Chưa đọc” làm tin trôi, không báo"},
  {ma:"c3",muc:"ng",ten:"Lời lẽ thô lỗ, thiếu tôn trọng khách hàng"},
  {ma:"c4",muc:"ng",ten:"Cấp quyền Editor cho học viên khi gửi tài liệu"},
  {ma:"c5",muc:"ng",ten:"Tự ý thêm, xoá, đổi tag học viên trên Pancake"},
  {ma:"c6",muc:"ng",ten:"Tự ý block học viên"},
];
const nqCua=ma=>NOI_QUY.find(x=>x.ma===ma);
const cheTai=t=>t>0?"Trừ "+tien(t):"Nhắc nhở";
const luatMuc=m=>MUC[m].ngay?`phạt ${tien(MUC[m].phat)} ngay lần đầu`:`nhắc nhở, tái phạm phạt ${tien(MUC[m].phat)}`;
// Lưu ở máy chủ, không xoá — chỉ "gỡ" kèm người gỡ (C.III: lịch sử giữ nguyên để theo dõi).
// GV chỉ nhận vi phạm của chính mình (không có người phát hiện) và PHAT_GV: khoản thưởng phát hiện của mình, máy chủ tính sẵn.
const VP=[];
let PHAT_GV=[];
// Tính mức xử lý theo lịch sử (C.III), luôn tính lại nên gỡ một lần nhắc thì lần sau tự thành "lần đầu":
// - cùng mức đã được nhắc → phạt; khác mức → xử theo mức mới; 3 tháng liền không vi phạm kể từ lần gần nhất → xoá lịch sử, tính lại từ đầu.
function xuLyGV(n,them){
  const ds=VP.concat(them||[]).filter(x=>x.gv===n&&!x.go).sort((x,y)=>x.ngay-y.ngay||x.id-y.id);
  let daNhac={},truoc=null;
  return ds.map(x=>{
    const d=ngayI(x.ngay);
    if(truoc){const h=new Date(truoc);h.setUTCMonth(h.getUTCMonth()+3);if(d>=h)daNhac={};}
    truoc=d;
    const q=nqCua(x.ma)||{muc:"nhe",ten:x.ma},m=MUC[q.muc];
    let tienTru,lan;
    if(m.ngay){tienTru=m.phat;lan=`mức ${m.ten}`;}
    else if(daNhac[q.muc]){tienTru=m.phat;lan=`tái phạm mức ${m.ten}`;}
    else{tienTru=0;lan=`lần đầu mức ${m.ten}, nhắc nhở`;}
    daNhac[q.muc]=1;
    return {...x,tien:tienTru,lan};
  });
}
const vpCua=(n,a,b)=>xuLyGV(n).filter(x=>x.ngay>=a&&x.ngay<=b);
const duKien=(n,ma,ngay)=>xuLyGV(n,[{id:Infinity,gv:n,ma,ngay}]).find(x=>x.id===Infinity);
const phanBo=x=>x.tien?`${tien(x.tien/2)} vào quỹ thưởng quý · ${tien(x.tien/2)} cho ${x.ph||"người phát hiện"}`:"";
let vpF={n:null,ma:null,ngay:null,ghi:"",ph:""};
function renderVP(){
  if(vpF.ngay==null)vpF.ngay=NGAY_CUOI;
  const nq=vpF.ma&&nqCua(vpF.ma),san=vpF.n&&nq,dk=san&&duKien(vpF.n,nq.ma,vpF.ngay);
  const ketQua=Object.fromEntries(NAMES.flatMap(n=>xuLyGV(n).map(x=>[x.id,x])));
  const ds=[...VP].sort((x,y)=>y.id-x.id).map(x=>ketQua[x.id]||{...x,tien:0,lan:""});
  const nhanDk=x=>{if(!vpF.n)return "";const r=duKien(vpF.n,x.ma,vpF.ngay);return r.tien?"Trừ "+tien(r.tien):"Nhắc nhở";};
  app.innerHTML=`
  <section class="card board" aria-label="Ghi vi phạm">
    <div class="board-head"><h2>Ghi vi phạm</h2></div>
    ${NOI_QUY_BAN!=="chinh-thuc"?'<p class="vp-mau">Điều khoản theo <b>bản dự thảo</b> Nội quy Team Sửa bài 2026, chưa ban hành.</p>':""}
    <div class="vp-buoc"><span class="vp-so">1</span><b>Giáo viên</b></div>
    <div class="vp-chips">${NAMES.map(n=>`<button class="chip ten-ava" data-vpn="${n}" aria-pressed="${vpF.n===n}">${ava(n,18)}${n}</button>`).join("")}</div>
    <div class="vp-buoc"><span class="vp-so">2</span><b>Điều khoản</b></div>
    ${Object.keys(MUC).map(m=>`<div class="vp-nhom vp-${m}"><b>${MUC[m].ten}</b> · ${luatMuc(m)}</div><div class="vp-dk">${NOI_QUY.filter(x=>x.muc===m).map(x=>`<button data-vpma="${x.ma}" aria-pressed="${vpF.ma===x.ma}"><span>${x.ten}</span><b>${nhanDk(x)}</b></button>`).join("")}</div>`).join("")}
    <div class="vp-buoc"><span class="vp-so">3</span><b>Ngày và bằng chứng</b></div>
    <div class="vp-cuoi">${oNhapNgay("vp-ngay",vpF.ngay,0,Math.min(SO_NGAY-1,HOM_NAY_I))}
      <select id="vp-ph" aria-label="Người phát hiện"><option value="">Người phát hiện</option>${[...NAMES,...QUAN_LY].filter((n,i,a)=>n!==vpF.n&&a.indexOf(n)===i).map(n=>`<option ${vpF.ph===n?"selected":""}>${n}</option>`).join("")}</select>
      <input type="text" id="vp-gc" maxlength="160" placeholder="Bằng chứng: link hội thoại, ảnh, mô tả ngắn" value="${esc(vpF.ghi)}"></div>
    ${dk?`<p class="vp-kq"><b>${vpF.n}</b> · ${nq.ten}<br><span class="muted">${dk.lan[0].toUpperCase()+dk.lan.slice(1)}${dk.tien?` · ${phanBo({...dk,ph:vpF.ph})}`:""}</span>${nq.them?`<br><span class="muted">${nq.them}</span>`:""}</p>`:""}
    <div class="vp-cuoi"><button class="btn pri" id="vp-ok" ${san?"":"disabled"}>${san?`Áp dụng: ${cheTai(dk.tien).toLowerCase()}`:"Chọn giáo viên và điều khoản"}</button></div>
  </section>
  <aside><section class="card panel"><h3>Đã ghi</h3>${ds.length?`<ul class="vp-ds">${ds.map(x=>{const q=nqCua(x.ma)||{ten:x.ma};return `<li class="${x.go?"go":""}"><div><b>${x.gv}</b> · ${thuI(x.ngay)} ${dmI(x.ngay)}<br><span class="muted">${q.ten}${x.lan?` · ${x.lan}`:""}${x.ghi?`<br>${esc(x.ghi)}`:""}${x.tien?`<br>${phanBo(x)}`:""}</span>${x.go?`<br><span class="muted">Đã gỡ bởi ${x.go}</span>`:""}</div><div class="vp-phai"><span class="vp-tru">${x.go?"Đã gỡ":x.tien?"−"+tien(x.tien):"Nhắc nhở"}</span>${x.go?"":`<button class="link-btn" data-vpgo="${x.id}">Gỡ</button>`}</div></li>`;}).join("")}</ul>`:'<p class="muted" style="margin:0">Chưa ghi vi phạm nào.</p>'}
    <p class="note" title="GV thấy khoản trừ trong tab Kết quả của mình, không thấy người phát hiện. Người phát hiện được cộng nửa tiền phạt vào thu nhập. Gỡ thì khoản trừ mất, nhật ký vẫn giữ.">Mọi vi phạm cần bằng chứng, GV có quyền giải trình (mục V).</p></section></aside>`;
}
// ---- Cấp bậc GV (thầy yêu cầu 28/11) ----
// Sheet chỉ chọn cấp bậc tay trên PHIẾU LƯƠNG mỗi kỳ (ô F2 → bảng CHÍNH SÁCH G10:I12), không lưu cấp bậc của từng GV. Web lưu cấp bậc từng người kèm THÁNG BẮT ĐẦU TÍNH.
// Hệ số nhân vào (a + b) của kỳ lương. Không chọn được tháng đã qua (không áp luật lương lùi về trước).
// Mỗi quý: từ ngày 1 tháng cuối quý, quản lý BẮT BUỘC xếp cấp bậc cho quý sau (giữ nguyên / thăng / hạ). Hạn là ngày cuối quý. Nhắc hiện ở mọi tab của quản lý tới khi chốt.
// Lưu ở máy chủ để giám đốc và quản lý cùng thấy (GV chỉ nhận cấp bậc của mình).
const CAP_DS=["Trainee","Junior","Senior"];
let KY_DATA="2026-11"; // kỳ lương của số đang xem (tab tháng của ngày gần nhất đã qua; datKQ đặt lại)
const CB_QUY_DAU="2027-1"; // quý đầu tiên bắt buộc xếp; quý đang chạy lúc bắt đầu dùng không tính trễ
const CB={ds:{},quy:{}};
let cbThuNgay=null,cbF={chon:{},tu:null,sua:null,suaCap:null,suaTu:null,ly:""};
const cbHomNay=()=>cbThuNgay||ngayI(Math.min(HOM_NAY_I,SO_NGAY-1));
const thangKey=d=>d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0");
const thangTxt=k=>k.slice(5)+"/"+k.slice(0,4);
const thangCong=(k,m)=>{const[n,t]=k.split("-").map(Number);return thangKey(new Date(Date.UTC(n,t-1+m,1)));};
const quyCua=d=>d.getUTCFullYear()+"-"+(Math.floor(d.getUTCMonth()/3)+1);
const quySau=k=>{const[n,q]=k.split("-").map(Number);return q===4?(n+1)+"-1":n+"-"+(q+1);};
const quyTxt=k=>{const[n,q]=k.split("-");return `Quý ${q}/${n}`;};
const quyThangDau=k=>{const[n,q]=k.split("-").map(Number);return n+"-"+String((q-1)*3+1).padStart(2,"0");};
const quyMo=k=>{const[n,q]=k.split("-").map(Number);return new Date(Date.UTC(n,(q-1)*3-1,1));};  // ngày 1 tháng cuối của quý trước
const quyHan=k=>{const[n,q]=k.split("-").map(Number);return new Date(Date.UTC(n,(q-1)*3,0));};    // ngày cuối của quý trước
const ngayTxt=d=>String(d.getUTCDate()).padStart(2,"0")+"/"+String(d.getUTCMonth()+1).padStart(2,"0")+"/"+d.getUTCFullYear();
const ngayGon=d=>d.getUTCFullYear()===new Date().getFullYear()?ngayTxt(d).slice(0,5):ngayTxt(d); // thầy 15/12: năm nay dd/mm, khác năm đủ năm
const soNgay=(a,b)=>Math.round((b-a)/864e5);
const thangNay=()=>{const t=thangKey(cbHomNay());return t<KY_DATA?KY_DATA:t;};
function capTai(n,thang){const ls=(CB.ds[n]||[]).filter(x=>x.tu<=thang).sort((a,b)=>a.tu<b.tu?-1:a.tu>b.tu?1:a.luc-b.luc);return ls.length?ls[ls.length-1]:null;}
const capSau=n=>(CB.ds[n]||[]).filter(x=>x.tu>thangNay()).sort((a,b)=>a.tu<b.tu?-1:1)[0]||null; // thay đổi đã hẹn trước
// 03/12: cấp bậc theo KỲ LƯƠNG của ngày đang xem, lương ngày + thưởng tuần nhân hệ số của chính kỳ đó (goc/ky-luong.js)
const {kyThang,kyCua,capKy,hsKy,hsCap,abNhan}=taoKyLuong({thangKey:d=>thangKey(d),ngayI:i=>ngayI(i),thangCua:i=>thangCua(i),soNgay:()=>SO_NGAY,capTai:(n,t)=>capTai(n,t),hsCua:c=>CAP_BAC[c],luongNgay:(n,i)=>luongNgay(n,i),thuongTuan:(n,w)=>thuongTuan(n,w),kqDen:()=>kqDen});
const doiTxt=(cu,moi)=>!moi?"":!cu?`Xếp ${moi}`:cu===moi?"Giữ nguyên":CAP_DS.indexOf(moi)>CAP_DS.indexOf(cu)?`Thăng lên ${moi}`:`Hạ xuống ${moi}`;
const nhanCap=(c,them="")=>c?`<span class="cap-bac ${c}${them}">${c}</span>`:`<span class="cap-bac chua${them}">Chưa xếp</span>`;
// Việc quản lý bắt buộc làm: xếp lần đầu (có GV chưa có cấp bậc), rồi từng quý tới kỳ mà chưa chốt.
// Thầy chốt 01/12 (khác bản gốc): "Kỳ xếp sau" là quý kế tiếp CHƯA chốt. Bản gốc luôn lấy quý sau quý hiện tại,
// nên chốt sớm Quý 1 trong tháng 12 rồi vẫn ghi "mở ngày 01/12" thay vì 01/03.
function quyChuaChot(nay){let k=quySau(quyCua(nay));for(let g=0;CB.quy[k]&&g<40;g++)k=quySau(k);return k;}
function cbViec(){
  const nay=cbHomNay(),ra=[],chua=NAMES.filter(n=>!(CB.ds[n]||[]).length);
  if(chua.length)ra.push({loai:"dau",chua});
  const kNay=quyCua(nay),kSau=quySau(kNay);
  for(let k=CB_QUY_DAU,g=0;k<=kSau&&g<40;k=quySau(k),g++){
    if(CB.quy[k])continue;
    if(k<=kNay)ra.push({loai:"quy",k,tre:soNgay(quyHan(k),nay)});
    else if(nay>=quyMo(k))ra.push({loai:"quy",k,tre:0,con:soNgay(nay,quyHan(k))});
  }
  return ra;
}
const cbTieuDe=v=>v.loai==="dau"?`Xếp cấp bậc lần đầu`:`Xếp cấp bậc ${quyTxt(v.k)}`;
const cbHanTxt=v=>v.loai==="dau"?`Chưa có cấp bậc cho ${v.chua.length} GV`:v.tre>0?`Trễ hạn ${v.tre} ngày (hạn ${ngayGon(quyHan(v.k))})`:`Hạn ${ngayGon(quyHan(v.k))} · còn ${v.con} ngày`;
function cbNhac(){ // nhắc bắt buộc ở đầu mọi tab của quản lý, không tắt được tới khi chốt
  const v=cbViec()[0];if(!v)return "";
  return `<div class="cb-nhac${v.tre>0?" tre":""}" role="alert"><span><b>${cbTieuDe(v)}</b> · ${cbHanTxt(v)}.</span><button class="btn sm pri" data-tab="cb">Xếp ngay</button></div>`;
}
function renderCB(){
  const vs=cbViec(),v=vs[0],nay=cbHomNay(),tNay=thangNay();
  const hienTai=n=>{const c=capTai(n,tNay),s=capSau(n);return `${nhanCap(c&&c.cap)}${c?` <span class="muted">từ ${thangTxt(c.tu)}</span>`:""}${s?`<br><span class="muted">→ ${s.cap} từ ${thangTxt(s.tu)}</span>`:""}`;};
  let chinh;
  if(v){
    const tu=v.loai==="dau"?(cbF.tu&&cbF.tu>=tNay?cbF.tu:tNay):(quyThangDau(v.k)<tNay?tNay:quyThangDau(v.k));
    const cuCua=n=>{const c=capTai(n,tu);return c&&c.cap;};
    const chon=n=>cbF.chon[n]||(v.loai==="quy"?cuCua(n):null);
    const du=NAMES.every(chon),soDoi=NAMES.filter(n=>chon(n)&&chon(n)!==cuCua(n)).length;
    chinh=`<section class="card board" aria-label="${cbTieuDe(v)}">
      <div class="board-head"><h2>${cbTieuDe(v)}</h2><span class="pill ${v.tre>0?"tre":"nhap"}">${cbHanTxt(v)}</span></div>
      <p class="note" style="margin:0 0 10px">${v.loai==="dau"?"Chọn cấp bậc cho từng GV và tháng bắt đầu tính.":`Áp dụng từ tháng ${thangTxt(tu)}${v.tre>0?" (đã trễ nên không tính lùi về các tháng đã qua)":""}. Mặc định là giữ nguyên, đổi người nào thì bấm cấp bậc mới.`}</p>
      ${v.loai==="dau"?`<label class="cb-tu">Tính từ tháng <select id="cb-tu">${Array.from({length:7},(_,i)=>thangCong(tNay,i)).map(t=>`<option value="${t}" ${t===tu?"selected":""}>${thangTxt(t)}</option>`).join("")}</select></label>`:""}
      <div class="cb-bang">${NAMES.map(n=>{const cu=cuCua(n),m=chon(n);return `<div class="cb-dong"><span class="ten-ava">${ava(n,22)}${n}</span><span>${nhanCap(cu)}</span>
        <div class="seg sm">${CAP_DS.map(c=>`<button data-cbc="${esc(n)}|${c}" aria-pressed="${m===c}">${c}</button>`).join("")}</div><span class="cb-doi ${m&&cu&&m!==cu?(CAP_DS.indexOf(m)>CAP_DS.indexOf(cu)?"len":"xuong"):""}">${doiTxt(cu,m)}</span></div>`;}).join("")}</div>
      <div class="vp-cuoi"><button class="btn pri" id="cb-chot" data-tu="${tu}" ${du?"":"disabled"}>${du?`Chốt ${v.loai==="dau"?"cấp bậc":quyTxt(v.k)}${v.loai==="quy"?` · ${soDoi?soDoi+" thay đổi":"giữ nguyên cả đội"}`:""}`:`Còn ${NAMES.filter(n=>!chon(n)).length} GV chưa chọn`}</button></div>
    </section>`;
  }else{
    const s=cbF.sua;
    chinh=`<section class="card board" aria-label="Cấp bậc giáo viên">
      <div class="board-head"><h2>Cấp bậc giáo viên</h2><span class="muted">Đã chốt đủ. Kỳ xếp sau mở ngày ${ngayGon(quyMo(quyChuaChot(nay)))}.</span></div>
      <div class="cb-bang" title="Đổi giữa quý khi cần (ví dụ thăng sớm). Chỉ chọn được từ tháng này trở đi, không tính lùi.">${NAMES.map(n=>s===n?`<div class="cb-dong sua"><span class="ten-ava">${ava(n,22)}${n}</span><div class="seg sm">${CAP_DS.map(c=>`<button data-cbs="${c}" aria-pressed="${cbF.suaCap===c}">${c}</button>`).join("")}</div>
          <select id="cb-sua-tu" aria-label="Tính từ tháng">${Array.from({length:7},(_,i)=>thangCong(tNay,i)).map(t=>`<option value="${t}" ${t===(cbF.suaTu||tNay)?"selected":""}>từ ${thangTxt(t)}</option>`).join("")}</select>
          <input type="text" id="cb-ly" maxlength="120" placeholder="Lý do (bắt buộc)" value="${esc(cbF.ly)}"><span><button class="btn sm pri" id="cb-luu" ${cbF.suaCap&&cbF.ly.trim()?"":"disabled"}>Lưu</button> <button class="btn sm ghost" id="cb-thoi">Quay lại</button></span></div>`
        :`<div class="cb-dong"><span class="ten-ava">${ava(n,22)}${n}</span><span>${hienTai(n)}</span><span></span><button class="btn sm ghost" data-cbsua="${esc(n)}">Đổi</button></div>`).join("")}</div>

    </section>`;
  }
  // Tiến độ từng quý: giám đốc nhìn vào là biết quản lý có giữ đúng hạn không.
  const kSau=quySau(quyCua(nay)),qs=[];for(let k=CB_QUY_DAU,g=0;k<=kSau&&g<40;k=quySau(k),g++)qs.push(k);if(!qs.length)qs.push(CB_QUY_DAU);
  const tienDo=qs.map(k=>{const x=CB.quy[k];let tt;
    if(x){const tre=Math.max(0,soNgay(quyHan(k),new Date(x.ngay)));tt=`<span class="pill ${tre?"tre":"xong"}">${tre?`Chốt trễ ${tre} ngày`:"Đã chốt đúng hạn"}</span><br><span class="muted">${x.ai} · ${ngayTxt(new Date(x.ngay))} · ${x.tom}</span>`;}
    else if(nay<quyMo(k))tt=`<span class="muted">Mở ngày ${ngayGon(quyMo(k))}, hạn ${ngayGon(quyHan(k))}</span>`;
    else{const tre=soNgay(quyHan(k),nay);tt=tre>0?`<span class="pill tre">Trễ ${tre} ngày, chưa chốt</span>`:`<span class="pill nhap">Đang mở · còn ${soNgay(nay,quyHan(k))} ngày</span>`;}
    return `<li><b>${quyTxt(k)}</b><br>${tt}</li>`;}).join("");
  const ls=NAMES.flatMap(n=>(CB.ds[n]||[]).map(x=>({n,...x}))).sort((a,b)=>b.luc-a.luc).slice(0,12);
  app.innerHTML=chinh+`<aside>
    <section class="card panel"><h3 title="Từ ngày 1 tháng cuối quý, quản lý xếp cấp bậc cho quý sau. Hạn là ngày cuối quý. Chưa chốt thì nhắc hiện ở mọi tab.">Tiến độ xếp theo quý</h3><ul class="cb-quy">${tienDo}</ul></section>
    <section class="card panel"><h3>Hệ số</h3><p class="note" style="margin:0">${CAP_DS.map(c=>`${c} x${so(CAP_BAC[c])}`).join(" · ")}, nhân vào (a + b) như phiếu lương. Thưởng ghi nhận và phát hiện vi phạm không nhân.</p></section>
    <section class="card panel"><h3>Lịch sử</h3>${ls.length?`<ul class="vp-ds">${ls.map(x=>`<li><div><b>${x.n}</b> · ${x.cap} từ ${thangTxt(x.tu)}<br><span class="muted">${x.ai} · ${ngayTxt(new Date(x.ngay))}${x.ly?` · ${esc(x.ly)}`:""}</span></div></li>`).join("")}</ul>`:'<p class="muted" style="margin:0">Chưa có.</p>'}</section>
  </aside>`;
}
function cbGhi(n,cap,tu,ly){(CB.ds[n]=CB.ds[n]||[]).push({cap,tu,ai:laQL,luc:Date.now(),ngay:+cbHomNay(),ly});}
document.addEventListener("click",e=>{
  if(role!=="ql"||qlTab!=="cb")return;
  const c=e.target.closest("[data-cbc]");if(c){const[n,cap]=c.dataset.cbc.split("|");cbF.chon[n]=cap;render();return;}
  if(e.target.closest("#cb-chot")){const v=cbViec()[0];if(!v)return;const tu=e.target.closest("#cb-chot").dataset.tu;
    const cu0=Object.fromEntries(NAMES.map(n=>{const x=capTai(n,tu);return [n,x&&x.cap];})),cuCua=n=>cu0[n]; // chụp cấp bậc cũ TRƯỚC khi ghi
    const chon=n=>cbF.chon[n]||(v.loai==="quy"?cuCua(n):null);
    if(!NAMES.every(chon))return;
    const doi=NAMES.filter(n=>chon(n)!==cuCua(n));
    doi.forEach(n=>cbGhi(n,chon(n),tu,v.loai==="dau"?"Xếp lần đầu":"Xếp "+quyTxt(v.k)));
    const len=doi.filter(n=>cuCua(n)&&CAP_DS.indexOf(chon(n))>CAP_DS.indexOf(cuCua(n))).length,xuong=doi.filter(n=>cuCua(n)&&CAP_DS.indexOf(chon(n))<CAP_DS.indexOf(cuCua(n))).length;
    const tom=v.loai==="dau"?`xếp ${doi.length} GV`:[len&&`${len} thăng`,xuong&&`${xuong} hạ`,`${NAMES.length-len-xuong} giữ nguyên`].filter(Boolean).join(" · ");
    if(v.loai==="quy")CB.quy[v.k]={ai:laQL,luc:Date.now(),ngay:+cbHomNay(),tom,ds:Object.fromEntries(NAMES.map(n=>[n,{cu:cuCua(n),moi:chon(n)}]))};
    H.goi("/ca/cap-bac/chot",{loai:v.loai,k:v.k||"",tu,chon:Object.fromEntries(NAMES.map(n=>[n,chon(n)])),ngay:+cbHomNay()}).then(()=>H.lamMoi());cbF={chon:{},tu:null,sua:null,suaCap:null,suaTu:null,ly:""};render();toast(`Đã chốt ${v.loai==="dau"?"cấp bậc":quyTxt(v.k)}.`);return;}
  const s=e.target.closest("[data-cbsua]");if(s){const n=s.dataset.cbsua,c=capTai(n,thangNay());cbF={...cbF,sua:n,suaCap:c&&c.cap,suaTu:thangNay(),ly:""};render();return;}
  const sc=e.target.closest("[data-cbs]");if(sc){cbF.suaCap=sc.dataset.cbs;render();return;}
  if(e.target.closest("#cb-thoi")){cbF.sua=null;render();return;}
  if(e.target.closest("#cb-luu")){const n=cbF.sua;if(!n||!cbF.suaCap||!cbF.ly.trim())return;const tu=cbF.suaTu||thangNay();cbGhi(n,cbF.suaCap,tu,cbF.ly.trim());H.goi("/ca/cap-bac/sua",{gv:n,cap:cbF.suaCap,tu,ly:cbF.ly.trim(),ngay:+cbHomNay()}).then(()=>H.lamMoi());cbF.sua=null;render();toast("Đã lưu cấp bậc.");return;}
});
document.addEventListener("change",e=>{if(e.target.id==="cb-tu"){cbF.tu=e.target.value;render();}else if(e.target.id==="cb-sua-tu"){cbF.suaTu=e.target.value;}});
document.addEventListener("input",e=>{if(e.target.id==="cb-ly"){cbF.ly=e.target.value;const b=$("#cb-luu");if(b)b.disabled=!(cbF.suaCap&&cbF.ly.trim());}});
// ---- Lịch làm ----
function doanGio(hs){ // [8,9,11] -> "8–10h, 11–12h"
  const out=[];let a=null,b=null;
  hs.forEach(h=>{if(a===null){a=b=h;}else if(h===(b+1)%24){b=h;}else{out.push([a,b]);a=b=h;}});
  if(a!==null)out.push([a,b]);
  return out.map(([x,y])=>`${x}–${(y+1)%24===0?24:(y+1)%24}h`).join(", ");
}
function bangCheck(){
  const ds=NAMES.filter(n=>QUYEN[n].check);
  return `<section class="card panel"><h3 title="Máy chỉ xếp cho GV đang trực giờ đó và đang bật quyền Check trình độ. Trực nhiều giờ thì gánh nhiều lượt hơn, theo tỉ lệ.">Lượt check trình độ</h3><div class="gv">${ds.map(n=>{const g=gv[n].tt==="chua"?0:gv[n].sel.size,l=luotCheck(n);
    return `<div class="gv-row"><span class="nm ten-ava">${ava(n,20)}${n}</span><span class="num muted">${g}h trực</span><span class="num"><b>${l}</b> lượt</span></div>`;}).join("")||'<p class="muted" style="margin:0">Chưa ai được bật quyền check.</p>'}</div></section>`;
}
const dai=(x,y)=>`${x%24}–${(y+1)%24||24}h`; // dải giờ x..y (giờ bắt đầu) -> "16–22h", cùng kiểu tên ca (Uỷ ban 15/12)
function khoangGio(hs){ // giờ bắt đầu theo thứ tự trong ngày -> "16–22h, 0–2h"
  const out=[];let a=null,b=null;
  hs.forEach(h=>{if(a===null){a=b=h;}else if(h===(b+1)%24){b=h;}else{out.push([a,b]);a=b=h;}});
  if(a!==null)out.push([a,b]);
  return out.map(([x,y])=>dai(x,y)).join(", ");
}
// Lịch của tôi: mỗi đoạn giờ liền nhau là một viên riêng, để không đọc nhầm "16–19h, 1–3h" thành một dải
function vienGio(hs,cls){const out=[];let a=null,b=null;
  hs.forEach(h=>{if(a===null){a=b=h;}else if(h===(b+1)%24){b=h;}else{out.push([a,b]);a=b=h;}});
  if(a!==null)out.push([a,b]);
  return out.map(([x,y])=>`<span class="vien ${cls}">${dai(x,y)}<small>${((y-x+24)%24)+1}h</small></span>`).join("");}
// ---- 28/11 thầy: Lịch làm phải nhấn rõ HÔM NAY và NGÀY MAI như sheet Đăng ký ca ----
// Ngày theo đồng hồ máy (không theo lúc tải file). Số ngày tính từ 02/11: 0–27 lấy lưới giờ của sheet tháng 11 (CA_T.lich),
// 28–34 là tuần đang đăng ký 30/11–06/12 trên web.
const ngayThat=()=>{const d=new Date();return Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-NGAY_DAU)/864e5);};
const THU_NGAN=["CN","T2","T3","T4","T5","T6","T7"];
const nhanNgay=i=>{const d=new Date(NGAY_DAU+i*864e5);return `${THU_NGAN[d.getUTCDay()]} ${String(d.getUTCDate()).padStart(2,"0")}/${String(d.getUTCMonth()+1).padStart(2,"0")}`;};
function lichNgay(i){
  const d=i-DK_DAU,trong=d>=0&&d<DAYS.length;
  if(!trong||!WEB_XEM){ // ngoài tuần đang xem: lịch web của tuần đó nếu đã tải, không thì lưới giờ của sheet
    if(!trong&&WEB[i])return WEB[i];
    const x=CA_T&&CA_T.lich&&CA_T.lich[i];if(x)return {gv:x.gv||{},ck:Object.fromEntries(Object.entries(x.ck||{}).map(([h,n])=>[+h,{n}]))};
    if(!trong)return null;}
  const out={gv:{},ck:{}};
  NAMES.forEach(n=>{if(gv[n].tt==="chua")return;const hs=SLOTS.filter((s0,si)=>gv[n].sel.has(key(d,si))).map(x=>x.h);if(hs.length)out.gv[n]=hs;});
  SLOTS.forEach((s0,si)=>{const v=CHECK.get(key(d,si));if(v)out.ck[s0.h]={n:v.n,muon:v.muon};});
  return out;
}
const GIO_TT=h=>(h+16)%24; // thứ tự trong ngày làm việc: 8h đầu, 2h sáng hôm sau cuối
function oNgay(i,laNay,me,mode){
  const L=lichNgay(i),nhan=`<div class="hn-nhan">${laNay?"HÔM NAY":"NGÀY MAI"} · ${nhanNgay(i)}</div>`;
  if(!L)return `<div class="hn${laNay?" nay":""}">${nhan}<div class="ag-t off">Chưa có lịch trên web</div></div>`;
  const ckCua=n=>Object.entries(L.ck).filter(([h,v])=>v.n===n).map(([h])=>+h).sort((a,b)=>GIO_TT(a)-GIO_TT(b));
  if(mode==="toi"){
    const hs=(L.gv[me]||[]).slice().sort((a,b)=>GIO_TT(a)-GIO_TT(b)),ck=ckCua(me);
    return `<div class="hn${laNay?" nay":""}">${nhan}${hs.length?`<div class="vien-hang">${vienGio(hs,"lam")}</div>`:'<div class="ag-t off">Nghỉ</div>'}
      ${ck.length?`<div class="vien-hang" style="margin-top:6px"><span class="vien-nhan">Check trình độ</span>${vienGio(ck,"ck")}</div>`:""}</div>`;
  }
  const ds=Object.entries(L.gv).map(([n,hs])=>[n,hs.slice().sort((a,b)=>GIO_TT(a)-GIO_TT(b))]).sort((a,b)=>GIO_TT(a[1][0])-GIO_TT(b[1][0]));
  return `<div class="hn${laNay?" nay":""}">${nhan}${ds.length?ds.map(([n,hs])=>{const ck=ckCua(n);return `<div class="hn-gv${n===me?" me":""}"><span class="hn-ten">${ava(n,18)}${esc(n)}</span><span class="vien-hang">${vienGio(hs,"lam nho")}${ck.length?`<span class="vien-nhan">check</span>${vienGio(ck,"ck")}`:""}</span></div>`;}).join(""):'<div class="ag-t off">Chưa ai đăng ký</div>'}</div>`;
}
function homNayHtml(me,mode){
  const t=ngayThat();if(!lichNgay(t)&&!lichNgay(t+1))return "";
  return `<div class="hn-wrap">${oNgay(t,true,me,mode)}${oNgay(t+1,false,me,mode)}</div>`;
}
const nhanHN=d=>{const t=ngayThat(),i=DK_DAU+d;return i===t?"nay":i===t+1?"mai":"";};
// ---- 29/11 thầy: ghi chú trên Lịch cả đội ----
// Mỗi ngày có khung ghi chú dưới lịch. Trỏ vào tên GV ở giờ nào (kể cả chính mình) thì hiện ghi chú của giờ đó, bấm để ghi thêm.
// Ghi chú theo giờ cũng tự gom vào khung ghi chú của ngày. Ai ghi thì người đó xoá được; quản lý xoá được mọi ghi chú.
// Xoá = ẩn với GV nhưng vẫn lưu vết: quản lý thấy cả ghi chú đã xoá (ai xoá, lúc nào). Giao diện GV không nói gì về điều này.
// Lưu ở máy chủ để cả đội cùng thấy. GV không nhận ghi chú đã xoá.
const GC=[];
const toiLa=()=>role==="ql"?laQL:ME;
const gcGio=(i,h,n)=>GC.filter(x=>!x.xoa&&x.i===i&&x.h===h&&x.n===n);
const lucTxt=t=>{const d=new Date(t),p=v=>String(v).padStart(2,"0");return `${p(d.getDate())}/${p(d.getMonth()+1)} ${p(d.getHours())}:${p(d.getMinutes())}`;};
// 29/11 thầy: ghi giờ kiểu "Ca 20–21h Thứ 5", không ghi trơn "20-21"
const THU_DAI=["Chủ nhật","Thứ 2","Thứ 3","Thứ 4","Thứ 5","Thứ 6","Thứ 7"];
const caTxt=(i,h)=>`Ca ${h}–${(h+1)%24}h ${THU_DAI[new Date(NGAY_DAU+i*864e5).getUTCDay()]}`;
let gcNhap="",gcPop=null; // gcPop: {i,h,n,x,ghim,nhap}
function gcDong(x,choXoa,trongO){
  const duocXoa=choXoa&&!x.xoa&&(x.ai===toiLa()||role==="ql");
  return `<li class="gc-d${x.xoa?" da-xoa":""}">${ava(x.ai,20)}<div class="gc-b"><div class="gc-m"><b>${esc(x.ai)}</b>${x.h!=null&&!trongO?`<span class="gc-gio">${caTxt(x.i,x.h)}${x.n!==x.ai?` · ${esc(x.n)}`:""}</span>`:""}<span class="muted">${lucTxt(x.luc)}</span>${duocXoa?`<button type="button" class="gc-xoa" data-gc-xoa="${x.id}">Xoá</button>`:""}</div><div class="gc-t">${esc(x.txt)}</div>${x.xoa?`<div class="gc-xv">Đã xoá bởi ${esc(x.xoa.ai)} lúc ${lucTxt(x.xoa.luc)}</div>`:""}</div></li>`;
}
function gcKhung(i){
  const ds=GC.filter(x=>x.i===i&&!x.xoa).sort((a,b)=>a.luc-b.luc),daXoa=role==="ql"?GC.filter(x=>x.i===i&&x.xoa).sort((a,b)=>a.luc-b.luc):[];
  return `<section class="gc" aria-label="Ghi chú ngày ${nhanNgay(i)}"><div class="gc-dau"><b>Ghi chú</b><span class="muted">Cả đội trao đổi về lịch ở đây.</span></div>
    ${ds.length?`<ul class="gc-ds">${ds.map(x=>gcDong(x,true)).join("")}</ul>`:""}
    <form class="gc-f" id="gc-f" data-i="${i}"><textarea id="gc-o" rows="2" maxlength="500" placeholder="Viết ghi chú…">${esc(gcNhap)}</textarea><button class="btn sm pri" type="submit" id="gc-gui"${gcNhap.trim()?"":" disabled"}>Thêm</button></form>
    ${daXoa.length?`<details class="gc-ls"><summary>Ghi chú đã xoá (${daXoa.length})</summary><ul class="gc-ds">${daXoa.map(x=>gcDong(x,false)).join("")}</ul></details>`:""}</section>`;
}
const gcNeo=()=>gcPop&&[...document.querySelectorAll("[data-gc-o]")].find(e=>e.dataset.gcO===`${gcPop.i}|${gcPop.h}|${gcPop.n}`);
function gcDat(){ // đặt khung nổi ngay dưới (hoặc trên) tên đang trỏ
  const p=document.getElementById("gc-pop"),a=gcNeo();if(!p||p.hidden)return;
  if(!a){gcPop=null;p.hidden=true;return;}
  const r=a.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight;
  let top=r.bottom+6;if(top+h>innerHeight-8&&r.top-6-h>8)top=r.top-6-h;
  p.style.top=Math.max(8,top)+"px";p.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+"px";
}
function gcVePop(){
  let p=document.getElementById("gc-pop");
  if(!gcPop){if(p)p.hidden=true;return;}
  if(!p){p=document.createElement("div");p.id="gc-pop";p.className="gc-pop";p.setAttribute("role","dialog");p.setAttribute("aria-label","Ghi chú theo giờ");document.body.appendChild(p);}
  const {i,h,n,x,ghim}=gcPop,ds=gcGio(i,h,n);
  p.innerHTML=`<div class="gc-pd"><b>${esc(n)}</b> · ${caTxt(i,h)} ${nhanNgay(i).split(" ")[1]}${x?` <span class="muted">· ${esc(x)}</span>`:""}</div>
    ${ds.length?`<ul class="gc-ds">${ds.map(v=>gcDong(v,ghim,true)).join("")}</ul>`:""}
    ${ghim?`<form class="gc-f" id="gc-pf"><textarea id="gc-po" rows="2" maxlength="500" placeholder="Ghi chú cho giờ này…">${esc(gcPop.nhap||"")}</textarea><button class="btn sm pri" type="submit" id="gc-pgui"${(gcPop.nhap||"").trim()?"":" disabled"}>Thêm</button></form>`
      :`<div class="muted gc-ph">${ds.length?"Bấm để ghi thêm":"Chưa có ghi chú. Bấm để ghi"}</div>`}`;
  p.hidden=false;gcDat();
}
function gcThem(i,h,n,txt){
  txt=String(txt||"").trim();if(!txt)return false;
  GC.push({id:"moi-"+Date.now(),i,h,n,ai:toiLa(),txt:txt.slice(0,500),luc:Date.now()});H.goi("/ca/ghi-chu",{i,h,n,txt:txt.slice(0,500)}).then(()=>H.lamMoi());return true;
}
document.addEventListener("pointerover",e=>{
  if(gcPop&&gcPop.ghim)return;
  const a=e.target.closest&&e.target.closest("[data-gc-o]");
  if(a){const [i,h,n]=a.dataset.gcO.split("|");if(gcPop&&gcPop.i===+i&&gcPop.h===+h&&gcPop.n===n)return;gcPop={i:+i,h:+h,n,x:a.dataset.gcX||"",ghim:false};gcVePop();return;}
  if(gcPop&&!(e.target.closest&&e.target.closest("#gc-pop"))){gcPop=null;gcVePop();}
});
document.addEventListener("click",e=>{
  const xo=e.target.closest("[data-gc-xoa]");
  if(xo){const v=GC.find(x=>x.id===xo.dataset.gcXoa);if(v&&!v.xoa&&(v.ai===toiLa()||role==="ql")){v.xoa={ai:toiLa(),luc:Date.now()};H.goi("/ca/ghi-chu/xoa",{id:v.id}).then(()=>H.lamMoi());render();if(gcPop)gcVePop();toast("Đã xoá ghi chú.");}return;}
  const a=e.target.closest("[data-gc-o]");
  if(a){const [i,h,n]=a.dataset.gcO.split("|");gcPop={i:+i,h:+h,n,x:a.dataset.gcX||"",ghim:true,nhap:""};gcVePop();const o=document.getElementById("gc-po");if(o)o.focus();return;}
  if(gcPop&&gcPop.ghim&&!e.target.closest("#gc-pop")){gcPop=null;gcVePop();}
});
document.addEventListener("submit",e=>{
  if(e.target.id==="gc-pf"){e.preventDefault();if(gcPop&&gcThem(gcPop.i,gcPop.h,gcPop.n,gcPop.nhap)){gcPop.nhap="";render();gcVePop();const o=document.getElementById("gc-po");if(o)o.focus();toast("Đã thêm ghi chú.");}return;}
  if(e.target.id==="gc-f"){e.preventDefault();if(gcThem(+e.target.dataset.i,null,null,gcNhap)){gcNhap="";render();const o=document.getElementById("gc-o");if(o)o.focus();toast("Đã thêm ghi chú.");}}
});
document.addEventListener("input",e=>{
  if(e.target.id==="gc-o"){gcNhap=e.target.value;const b=document.getElementById("gc-gui");if(b)b.disabled=!gcNhap.trim();}
  else if(e.target.id==="gc-po"&&gcPop){gcPop.nhap=e.target.value;const b=document.getElementById("gc-pgui");if(b)b.disabled=!gcPop.nhap.trim();}
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&gcPop){gcPop=null;gcVePop();return;}
  if(e.key==="Enter"&&(e.metaKey||e.ctrlKey)&&(e.target.id==="gc-o"||e.target.id==="gc-po")){e.preventDefault();e.target.form.requestSubmit();}
});
addEventListener("scroll",()=>{if(gcPop)gcDat();},true);
addEventListener("resize",()=>{if(gcPop)gcDat();});
function renderLich(me){
  const mode=me?lichMode:"doi";
  const seg=me?`<div class="seg sm" role="group" aria-label="Xem lịch" style="margin-left:auto"><button data-lich="toi" aria-pressed="${mode==="toi"}">Của tôi</button><button data-lich="doi" aria-pressed="${mode==="doi"}">Cả đội</button></div>`:"";
  const trang=weekLocked?pill("chot"):'<span class="pill nhap">Dự kiến</span>';
  let body;
  if(mode==="toi"){
    const sel=gv[me].sel;let tong=0,ckTong=0;
    const rows=DAYS.map(([t,dm],d)=>{
      const hs=SLOTS.filter((s,si)=>sel.has(key(d,si))).map(s=>s.h);
      const ck=[],ckm=[];SLOTS.forEach((s,si)=>{const v=CHECK.get(key(d,si));if(v&&v.n===me)(v.muon?ckm:ck).push(s.h);});
      tong+=hs.length;ckTong+=ck.length+ckm.length;
      const hn=nhanHN(d);
      return `<div class="ag-row${hn?" hn-"+hn:""}"><div class="ag-d"><b>${t}</b><span class="num">${dm}</span>${hn?`<em>${hn==="nay"?"Hôm nay":"Ngày mai"}</em>`:""}</div><div>
        ${hs.length?`<div class="ag-t vien-hang">${vienGio(hs,"lam")}</div>`:'<div class="ag-t off">Nghỉ</div>'}
        ${ck.length||ckm.length?`<div class="ag-c vien-hang"><span class="vien-nhan">Check trình độ</span>${vienGio(ck,"ck")}${vienGio(ckm,"ck som")}</div>`:""}
      </div><div class="ag-h">${hs.length?hs.length+"h":""}</div></div>`;}).join("");
    body=`${homNayHtml(me,"toi")}<p class="sum">Tuần ${DAYS[0][1]} – ${DAYS[6][1]}: <b>${tong} giờ</b>${ckTong?` · phụ trách check <b>${ckTong} giờ</b>`:""}</p>${rows}`;
  }else{
    // 28/11 thầy: Cả đội không cần bảng riêng, chỉ gắn nhãn HÔM NAY / NGÀY MAI lên nút ngày.
    // Hôm nay, ngày mai còn nằm trong tháng 11 của sheet thì thêm nút ngày đó (xem số thật của sheet), chọn sẵn hôm nay.
    const tN=ngayThat(),ngSheet=[tN,tN+1].filter(i=>i>=0&&(i<DK_DAU||i>=DK_DAU+DAYS.length)&&lichNgay(i));
    if(ngayDoi===undefined)ngayDoi=ngSheet.includes(tN)?tN:null;
    if(ngayDoi!=null&&!ngSheet.includes(ngayDoi))ngayDoi=null;
    const tag=hn=>hn?`<i class="hn-tag${hn==="mai"?" mai":""}">${hn==="nay"?"HÔM NAY":"NGÀY MAI"}</i>`:"";
    const nutSheet=ngSheet.map(i=>{const hn=i===tN?"nay":"mai",[t,dm]=nhanNgay(i).split(" ");return `<button data-ngay="${i}" aria-pressed="${ngayDoi===i}" class="hn-${hn}">${tag(hn)}${t}<span class="num">${dm}</span></button>`;}).join("");
    const dsel=`<div class="dsel${ngSheet.length||DAYS.some((x,d)=>nhanHN(d))?" co-tag":""}" role="group" aria-label="Chọn ngày">${nutSheet}${nutSheet?'<span class="dsel-gach" aria-hidden="true"></span>':""}${DAYS.map(([t,dm],d)=>{const hn=nhanHN(d);return `<button data-day="${d}" aria-pressed="${ngayDoi==null&&d===day}"${hn?` class="hn-${hn}"`:""}>${tag(hn)}${t}<span class="num">${dm}</span></button>`;}).join("")}</div>`;
    // Lưới như sheet Đăng ký ca: hàng = giờ (gom theo ca), cột = từng GV, ô tô màu khi đăng ký (ghi hệ số), cuối hàng = có/cần + người check.
    const hsN=Object.fromEntries(NAMES.map(n=>[n,heSo(gv[n].sel,gv[n].rieng)]));
    const gioN=Object.fromEntries(NAMES.map(n=>[n,SLOTS.reduce((t,s,si)=>t+(gv[n].tt!=="chua"&&gv[n].sel.has(key(day,si))?1:0),0)]));
    let rows="";
    const LS=ngayDoi!=null?lichNgay(ngayDoi):null; // ngày của sheet tháng 11 (chỉ xem)
    if(LS)NAMES.forEach(n=>{gioN[n]=(LS.gv[n]||[]).length;});
    CA.forEach((c,ci)=>{
      rows+=`<tr class="lg-ca"><th colspan="${NAMES.length+3}">${c.ten} <span>${c.gio} · cần ${c.can}${c.chieu?" · x1.5":""}</span></th></tr>`;
      if(LS){SLOTS.forEach(s=>{if(s.ci!==ci)return;
        const ai=NAMES.filter(n=>(LS.gv[n]||[]).includes(s.h)),v=LS.ck[s.h],co=ai.length,thieu=c.can-co;
        const o=NAMES.map(n=>{if(!ai.includes(n))return `<td class="lg-o${n===me?" me":""}"></td>`;const ck=v&&v.n===n;
          const sg=gcGio(ngayDoi,s.h,n).length;
          return `<td class="lg-o${n===me?" me":""}"><span class="lg-v${ck?" ck":""}" data-gc-o="${ngayDoi}|${s.h}|${esc(n)}" data-gc-x="${ck?"check trình độ":""}">${ava(n,16)}<span>${n}</span>${sg?`<b class="gc-so">${sg}</b>`:""}</span></td>`;}).join("");
        rows+=`<tr><th class="lg-h">${lbl(s.h)}</th><td class="lg-dem${thieu>0?(co?" thieu":" trong"):""}">${co}/${c.can}</td>${o}<td class="lg-ck">${v?esc(v.n):'<span class="muted">—</span>'}</td></tr>`;});return;}
      SLOTS.forEach((s,si)=>{if(s.ci!==ci)return;
        const k=key(day,si),v=CHECK.get(k),co=dangTruc(day,si).length,thieu=c.can-co;
        const o=NAMES.map(n=>{const dk=gv[n].tt!=="chua"&&gv[n].sel.has(k);if(!dk)return `<td class="lg-o${n===me?" me":""}"></td>`;
          const f=(hsN[n].get(k)||{f:1}).f,tc=gv[n].tang&&gv[n].tang.has(k),ck=v&&v.n===n;
          const sg=gcGio(DK_DAU+day,s.h,n).length;
          return `<td class="lg-o${n===me?" me":""}"><span class="lg-v${tc?" tc":""}${ck?" ck":""}" data-gc-o="${DK_DAU+day}|${s.h}|${esc(n)}" data-gc-x="x${f.toFixed(1)}${tc?" · tăng ca":""}${ck?" · check trình độ":""}">${ava(n,16)}<span>${n}</span>${sg?`<b class="gc-so">${sg}</b>`:""}</span></td>`;}).join("");
        rows+=`<tr><th class="lg-h">${lbl(s.h)}</th><td class="lg-dem${thieu>0?(co?" thieu":" trong"):""}">${co}/${c.can}</td>${o}<td class="lg-ck">${v?esc(v.n)+(v.muon?' <span class="muted">(mượn)</span>':""):'<span class="muted">—</span>'}</td></tr>`;});
    });
    rows+=`<tr class="lg-tong"><th>Giờ</th><td></td>${NAMES.map(n=>`<td class="${n===me?"me":""}">${gioN[n]||""}</td>`).join("")}<td></td></tr>`;
    const chu=`<div class="lg-chu"><span><i class="lg-v"></i>Đăng ký</span><span><i class="lg-v ck"></i>Check trình độ</span><span><i class="lg-v tc"></i>Tăng ca</span><span class="lg-dem thieu">1/3</span>thiếu<span class="lg-dem trong">0/2</span>chưa ai</div>`;
    body=`${dsel}${chu}<div class="lg-wrap"><table class="lg"><thead><tr><th class="lg-h">Giờ</th><th>Có/cần</th>${NAMES.map(n=>`<th class="lg-ten${n===me?" me":""}">${ava(n,24)}<span>${n}</span></th>`).join("")}<th class="lg-ck">Check</th></tr></thead><tbody>${rows}</tbody></table></div>${gcKhung(ngayDoi!=null?ngayDoi:DK_DAU+day)}`;
  }
  const main=`<section class="card board" aria-label="Lịch làm"><div class="board-head"><h2>${mode==="toi"?"Lịch của "+me:"Lịch cả đội"}</h2>${trang}${seg}</div>${body}</section>`;
  const rong=mode==="toi"?"":" rong"; // Lịch cả đội: trải rộng hết màn hình cho đủ cột GV, đỡ kéo ngang
  app.innerHTML=me?`<div class="solo${rong}">${main}</div>`:`<div class="wrap2${rong}">${main}<aside>${bangCheck()}</aside></div>`;
}

// ---- Kết quả & Thi đua ----
// ---- Kết quả & thu nhập: làm đúng theo sheet Đăng ký ca (PHIẾU LƯƠNG + 7 bảng tính + khối "cao nhất" mỗi tuần) ----
// (a) Lương theo ca: mỗi ca trong ngày = số giờ ca × đơn giá theo WU/giờ CỦA CA ĐÓ. Cộng mọi ngày trong khoảng chọn.
// (b) Thưởng giờ: mỗi tuần ĐÃ XONG có Chủ Nhật nằm trong khoảng = giờ thưởng quy đổi × đơn giá theo WU/giờ CẢ TUẦN. Tuần đang chạy: "loading..." như sheet.
// (c) Thưởng ghi nhận tuần (sheet tab Tháng, cột EA–EE): Khối lượng cao nhất (WU) và Hiệu suất cao nhất (WU/giờ) được (WU ÷ 10) × WU/giờ × 1.000.
//     Thời lượng cao nhất (giờ): ghi nhận, sheet không có mức thưởng (thầy dặn không ghi "không kèm thưởng" trên giao diện). Tuần đang chạy: tạm tính; có người cao hơn thì tạm không cộng; hết Chủ Nhật thì chốt.
//     Thầy chốt 28/11: không dùng chữ "thi đua / giải / xếp hạng"; thưởng ghi nhận cộng thẳng, KHÔNG nhân cấp bậc; số tiền công khai cho cả đội.
// Tổng = làm tròn((a + b) × hệ số cấp bậc + (c) + cộng khác − trừ).
const BAC=[[0,2.99,0],[3,4.99,28000],[5,6.99,36000],[7,9.99,49000],[10,13.99,55000],[14,20,59000]];
const bacCua=x=>{let i=0;BAC.forEach((b,j)=>{if(x>=b[0])i=j;});return i;}; // không làm tròn WU/giờ trước khi tra bậc
const donGia=wg=>BAC[bacCua(wg)][2];
const CAP_BAC={Trainee:.85,Junior:1,Senior:1.2};
// 28/11: số tuần lấy theo sheet (tab Tháng 11 = 4 tuần, Tháng 12 = 5 tuần 30/11 → 03/01). Bản không có số thật: 4 tuần tháng 11.
let CA_T=null; // số của sheet (máy chủ: backend/scripts/nap_ca.py nạp). Chưa nạp thì dùng số giả như bản gốc.
let SO_TUAN=4,SO_NGAY=28;const NGAY_DAU=Date.UTC(2026,10,2); // ngày 0 = thứ Hai 02/11/2026
let THANG=[{ten:"Tháng 11",tu:0,den:27}];
const thangCua=i=>THANG.find(t=>i>=t.tu&&i<=t.den)||THANG[THANG.length-1];    // số thật từ sheet (nap-ca-that.py nhúng vào lúc đóng gói). Không có thì dùng số giả.
let HOM_NAY_I=26; // số giả: hôm nay là thứ Bảy 28/11. Số thật: ô TODAY của sheet lúc tải file.
let TUAN_CHAY=3; // tuần đang chạy, chốt khi hết Chủ Nhật
const xongTuan=w=>w<TUAN_CHAY||HOM_NAY_I>=SO_NGAY;
const ngayI=i=>new Date(NGAY_DAU+i*864e5);
const dmI=i=>{const d=ngayI(i);return String(d.getUTCDate()).padStart(2,"0")+"/"+String(d.getUTCMonth()+1).padStart(2,"0");};
const thuI=i=>DAYS[((i%7)+7)%7][0];
const isoI=i=>ngayI(i).toISOString().slice(0,10);
const iTuIso=v=>{const t=Date.parse(v+"T00:00:00Z");return isNaN(t)?null:Math.round((t-NGAY_DAU)/864e5);};
// 15/12 thầy: mọi ô ngày hiện ngày/tháng/năm. <input type="date"> theo ngôn ngữ trình duyệt (Chrome tiếng Anh ra tháng/ngày) ⇒ gõ ở ô chữ, nút 📅 mở lịch tự vẽ (core/lib/lich).
const iTuChu=v=>{const i=docNgay(v,true,isoI(HOM_NAY_I));return i?iTuIso(i):null;};
const oNhapNgay=(id,i,min,max)=>`<span class="ongay"><input type="text" inputmode="numeric" autocomplete="off" maxlength="10" id="${id}" value="${hienNgay(isoI(i))}" placeholder="dd/mm/yyyy"><button type="button" data-mo-lich="${id}"${min==null?"":` data-min="${isoI(min)}"`}${max==null?"":` data-max="${isoI(max)}"`} aria-label="Chọn trên lịch" title="Chọn trên lịch">📅</button></span>`;
appOn("click",e=>{const b=e.target.closest("[data-mo-lich]");if(!b)return;e.preventDefault();const id=b.dataset.moLich,o=document.getElementById(id),homNay=isoI(HOM_NAY_I);
  moLich({neo:b.parentElement,value:docNgay(o.value,true,homNay)||"",homNay,min:b.dataset.min,max:b.dataset.max,chon:v=>{const x=document.getElementById(id);if(x){x.value=hienNgay(v);x.dispatchEvent(new Event("change",{bubbles:true}));}}});});
appOn("change",e=>{const d=e.target;
  if(d.parentElement&&d.parentElement.classList.contains("ongay")&&iTuChu(d.value)==null)d.classList.add("sai");});
const tenTuan=w=>`${dmI(w*7)}–${dmI(w*7+6)}`;
const KQN={}; // tên → mỗi ngày 5 ca [{gio,wu}]
const gioNgay=(n,i)=>KQN[n][i].reduce((s,x)=>s+x.gio,0);
const wuNgay=(n,i)=>KQN[n][i].reduce((s,x)=>s+x.wu,0);
const luongNgay=(n,i)=>KQN[n][i].reduce((s,x)=>s+(x.gio&&x.wu>0?x.gio*donGia(x.wu/x.gio):0),0);
const thieuWU=(n,a,b)=>{let c=0;for(let i=a;i<=b;i++)KQN[n][i].forEach(x=>{if(x.gio>0&&!(x.wu>0))c++;});return c;}; // dấu "!" của sheet: có giờ mà chưa nhập WU
function thuongTuan(n,w){ // giờ thưởng quy đổi theo thứ tự thời gian trong tuần: Ca Chiều x1.5 từ giờ đầu, sau mốc 30h cộng 0.5 (không hồi tố)
  let cum=0,gioThuong=0,gio=0,wu=0;
  for(let i=w*7;i<w*7+7;i++)KQN[n][i].forEach((x,ci)=>{for(let h=0;h<x.gio;h++){const f=(CA[ci].chieu?1.5:1)+(cum>=30?.5:0);gioThuong+=f-1;cum++;}gio+=x.gio;wu+=x.wu;});
  if(CA_T&&CA_T.dy&&CA_T.dy[n]&&CA_T.dy[n][w]!=null&&xongTuan(w))gioThuong=CA_T.dy[n][w]; // tháng 11: giờ thưởng theo mã hệ số GV gõ trên sheet (luật cũ, không hồi tố)
  const wg=gio?wu/gio:0;return{gio,wu,wg,gioThuong,dg:donGia(wg),tien:gioThuong*donGia(wg)};
}
// Ghi nhận tuần, chép theo sheet: lấy MAX, hoà thì người đứng trước trong danh sách (FILTER…,1).
const GIAI=[["wu","Khối lượng cao nhất"],["hs","Hiệu suất cao nhất"]];
const tenGiai=k=>k==="wu"?"Khối lượng cao nhất":k==="hs"?"Hiệu suất cao nhất":"Thời lượng cao nhất";
const tenNgan=k=>k==="wu"?"Khối lượng":k==="hs"?"Hiệu suất":"Thời lượng";
// WU/giờ cả tuần theo cột EC của sheet: chỉ cộng các ngày liền nhau từ thứ Hai đã qua VÀ đủ WU cả 5 ca; gặp ngày chưa đủ là dừng. Làm tròn 2 số lẻ.
function wgEC(n,w){let g=0,u=0;for(let i=w*7;i<w*7+7;i++){const gi=gioNgay(n,i),du=CA_T&&CA_T.du&&CA_T.du[n]?CA_T.du[n][i]==="1":KQN[n][i].every(x=>!x.gio||x.wu>0);
  if(!(i<HOM_NAY_I&&(gi===0||du)))break;g+=gi;u+=wuNgay(n,i);}return wgTron(u,g);}
// WU/giờ cho bảng cả đội ở khoảng không trọn 1 tuần: chỉ cộng ngày đã qua VÀ đủ WU (cùng luật "xong" của cột EC), để nhãn khớp Ghi nhận tuần.
function wgXong(n,a,b){let g=0,u=0;for(let i=a;i<=Math.min(b,HOM_NAY_I-1);i++){const gi=gioNgay(n,i);if(!gi)continue;const du=CA_T&&CA_T.du&&CA_T.du[n]?CA_T.du[n][i]==="1":KQN[n][i].every(x=>!x.gio||x.wu>0);if(du){g+=gi;u+=wuNgay(n,i);}}return wgTron(u,g);}
const DONG_HANG_TIEN="chia"; // thầy chốt 28/11: đồng hạng ở mục có tiền thì CHIA ĐỀU
const laDau=(gk,n)=>!!(gk&&gk.ds.some(x=>x.ai===n));
function giaiTuan(w){
  const st={};NAMES.forEach(n=>{const t=thuongTuan(n,w);st[n]={gio:t.gio,wu:Math.round(t.wu*100)/100,wg:wgEC(n,w)};}); // WU = tổng đã nhập (cột EB), WU/giờ = cột EC
  // Đồng hạng (thầy chốt 28/11): bằng nhau thì hiện ĐỦ mọi người. Sheet gốc chỉ lấy người đứng đầu danh sách (INDEX(FILTER(...),1)) — web không theo chỗ đó.
  // Mục có tiền, đồng hạng (DONG_HANG_TIEN="chia"): lấy mức thưởng cao nhất trong nhóm (WU × WU/giờ × 100) rồi chia đều cho số người. "du" = ai nấy nhận đủ phần mình.
  const nhat=(ds,f)=>{const m=Math.max(0,...ds.map(f));return m>0?ds.filter(n=>f(n)===m):[];};
  const ra={chot:xongTuan(w),st};
  ra.gioDs=nhat(NAMES.filter(n=>st[n].gio>0),n=>st[n].gio);ra.gio=ra.gioDs[0]||null; // Thời lượng: chỉ cần có giờ (cột DY20)
  GIAI.forEach(([k])=>{const ai=nhat(NAMES.filter(n=>st[n].gio>0&&st[n].wu>0),k==="wu"?n=>st[n].wu:n=>st[n].wg);
    const quy=Math.max(0,...ai.map(n=>st[n].wu*st[n].wg*100));
    const ds=ai.map(n=>({ai:n,wu:st[n].wu,wg:st[n].wg,chia:ai.length>1&&DONG_HANG_TIEN==="chia"?ai.length:0,tien:ai.length>1&&DONG_HANG_TIEN==="chia"?quy/ai.length:st[n].wu*st[n].wg*100}));
    ra[k]=ds.length?{...ds[0],ds}:null;}); // tiền = (WU ÷ 10) × WU/giờ × 1.000 của sheet
  return ra;
}
function kqKhoang(n,a,b){
  let gio=0,wu=0,luong=0;for(let i=a;i<=b;i++){gio+=gioNgay(n,i);wu+=wuNgay(n,i);luong+=luongNgay(n,i);}
  const tuanTinh=[],tuanBo=[],tuanCho=[],motNgay=a===b;
  if(!motNgay)for(let w=Math.floor(a/7);w<=Math.floor(b/7);w++){const cn=w*7+6;if(cn<a||cn>b)tuanBo.push(w);else if(!xongTuan(w))tuanCho.push(w);else tuanTinh.push(w);}
  const thuong=tuanTinh.reduce((s,w)=>s+thuongTuan(n,w).tien,0);
  const giai=[];[...tuanTinh,...tuanCho].forEach(w=>{const g=giaiTuan(w);GIAI.forEach(([k])=>{const x=g[k]&&g[k].ds.find(y=>y.ai===n);if(x)giai.push({w,k,chot:g.chot,...x});});});
  const giaiChot=giai.filter(x=>x.chot).reduce((s,x)=>s+x.tien,0),giaiTam=giai.filter(x=>!x.chot).reduce((s,x)=>s+x.tien,0);
  const vp=vpCua(n,a,b),tru=vp.reduce((s,x)=>s+x.tien,0); // (d) khấu trừ vi phạm: theo NGÀY vi phạm nằm trong khoảng
  // (e) thưởng phát hiện vi phạm: 1/2 tiền phạt của lỗi mình phát hiện (Nội quy dự thảo C.II), cộng thẳng, không nhân cấp bậc. Thầy chốt 28/11.
  const phat=(role==="gv"?(n===ME?PHAT_GV:[]):NAMES.filter(g=>g!==n).flatMap(g=>xuLyGV(g)).filter(x=>x.ph===n&&x.tien>0)).filter(x=>x.ngay>=a&&x.ngay<=b).sort((x,y)=>x.ngay-y.ngay),thuongPH=phat.reduce((s,x)=>s+x.tien/2,0);
  return{gio,wu:Math.round(wu*10)/10,wg:gio?wu/gio:0,luong,thuong,tuanTinh,tuanBo,tuanCho,giai,giaiChot,giaiTam,motNgay,vp,tru,phat,thuongPH};
}
let KHOANG=[["homqua","Hôm qua"],["nay","Tuần này"],["tuan","Tuần trước"],["thang",thangCua(Math.max(0,HOM_NAY_I-1)).ten],["tuy","Tự chọn"]];
let NGAY_CUOI=Math.max(0,HOM_NAY_I-1); // ngày gần nhất đã qua
let kqKieu="nay",kqTu=TUAN_CHAY*7,kqDen=TUAN_CHAY*7+6,kqVuaMo=false,kqTongTruoc=null;
// Nạp số (bản gốc tính một lần lúc mở file). Nạp lại thì giữ khoảng đang xem nếu còn hợp lệ.
let _kqDaNap=false;
function datKQ(C){
  CA_T=C;
  SO_TUAN=CA_T&&CA_T.soTuan?CA_T.soTuan:4;SO_NGAY=SO_TUAN*7;
  THANG=CA_T&&CA_T.thang&&CA_T.thang.length?CA_T.thang:[{ten:"Tháng 11",tu:0,den:27}];
  HOM_NAY_I=CA_T?Math.max(0,Math.min(SO_NGAY,CA_T.homNay)):26;
  TUAN_CHAY=Math.min(SO_TUAN-1,Math.floor(HOM_NAY_I/7));
  for(const k of Object.keys(KQN))delete KQN[k];
if(CA_T)NAMES.forEach(n=>{const g=CA_T.gv[n];KQN[n]=Array.from({length:SO_NGAY},(_,i)=>CA.map((_,ci)=>{const x=g&&i<HOM_NAY_I?g[i][ci]:[0,0];return{gio:x[0],wu:x[1]};}));});
else{const r=seeded(23112026);NAMES.forEach(n=>{
  KQN[n]=Array.from({length:SO_NGAY},()=>CA.map(()=>({gio:0,wu:0})));
  const wgGoc=4.2+r()*4.6;
  for(let w=0;w<SO_TUAN;w++){
    const wgT=n==="Đức Hiếu"&&w===TUAN_CHAY?9.4:wgGoc; // bản thử: Hiếu đang dẫn Hiệu suất tuần này để xem hiệu ứng
    let con=n==="Ngọc Mỹ"&&w>=SO_TUAN-2?0:18+Math.floor(r()*26),guard=0;
    if(w===TUAN_CHAY)con=n==="Đức Hiếu"?14:Math.round(con*5/7);
    while(con>0&&guard++<200){
      const d=w*7+Math.floor(r()*7);let p=r(),ci=0;const wt=[.2,.2,.24,.26,.1];while(p>wt[ci]){p-=wt[ci];ci++;}ci=Math.min(ci,4);
      if(d>=HOM_NAY_I)continue;
      const o=KQN[n][d][ci],trong=CA[ci].slots.length-o.gio;if(trong<=0)continue;
      const g=Math.min(con,trong,1+Math.floor(r()*3));o.gio+=g;con-=g;
      o.wu=Math.round((o.wu+g*Math.max(2.5,wgT+(r()-.5)*3))*10)/10;
    }
  }});}
  KHOANG=[["homqua","Hôm qua"],["nay","Tuần này"],["tuan","Tuần trước"],["thang",thangCua(Math.max(0,HOM_NAY_I-1)).ten],["tuy","Tự chọn"]];
  NGAY_CUOI=Math.max(0,HOM_NAY_I-1);
  {const t=thangCua(NGAY_CUOI);KY_DATA=thangKey(ngayI(t.tu+7));}
  if(!_kqDaNap||kqDen>=SO_NGAY||["nay","tuan","homqua","thang"].includes(kqKieu)){datKhoang(kqKieu==="tuy"||kqKieu==="ngay"||kqKieu==="tuanx"?"nay":kqKieu);}
  _kqDaNap=true;
}
function datKhoang(k){kqKieu=k;if(k==="homqua"){kqTu=kqDen=NGAY_CUOI;}else if(k==="nay"){kqTu=TUAN_CHAY*7;kqDen=kqTu+6;}else if(k==="tuan"){kqTu=(TUAN_CHAY-1)*7;kqDen=kqTu+6;}else if(k==="thang"){const t=thangCua(NGAY_CUOI);kqTu=t.tu;kqDen=t.den;}}
const nhanKhoang=()=>kqTu===kqDen?`${thuI(kqTu)} ${ngayGon(ngayI(kqTu))}`:`${dmI(kqTu)} – ${ngayGon(ngayI(kqDen))}`; // thầy 15/12: năm nay không ghi năm
function chonNgay(i){kqTu=kqDen=i;kqKieu=i===NGAY_CUOI?"homqua":"ngay";}
function datTuan(w){kqTu=w*7;kqDen=w*7+6;kqKieu=w===TUAN_CHAY?"nay":w===TUAN_CHAY-1?"tuan":"tuanx";}
// Dải 7 ngày: hiện khi đang xem một tuần hoặc một ngày. Bấm một ngày để xem riêng ngày đó; mũi tên lùi/tới 1 ngày (khi xem ngày) hoặc 1 tuần.
function daiNgay(me){
  if(Math.floor(kqTu/7)!==Math.floor(kqDen/7))return "";
  const w=Math.floor(kqTu/7),mot=kqTu===kqDen,wuCua=i=>me?wuNgay(me,i):NAMES.reduce((s,n)=>s+wuNgay(n,i),0);
  const lui=mot?kqTu<=0:w<=0,toi=mot?kqTu>=NGAY_CUOI:w>=TUAN_CHAY;
  return `<div class="ngay-dai" role="group" aria-label="Chọn ngày"><button class="mui" data-ngdi="-1" ${lui?"disabled":""} aria-label="${mot?"Ngày trước":"Tuần trước"}">‹</button><div class="ngay-ds">${Array.from({length:7},(_,j)=>{const i=w*7+j,chua=i>=HOM_NAY_I;
    return `<button class="ng${!mot?" trong-tuan":""}" data-ng="${i}" aria-pressed="${mot&&kqTu===i}" ${chua?"disabled":""} title="${chua?(i===HOM_NAY_I?"Hôm nay, chưa tính":"Chưa tới"):"Xem riêng ngày này"}"><span>${thuI(i)}</span><b>${dmI(i).slice(0,2)}<span class="thg">${dmI(i).slice(2)}</span></b><small>${chua?(i===HOM_NAY_I?"hôm nay":"–"):so(Math.round(wuCua(i)*10)/10)+" WU"}</small></button>`;}).join("")}</div><button class="mui" data-ngdi="1" ${toi?"disabled":""} aria-label="${mot?"Ngày sau":"Tuần sau"}">›</button></div>`;
}
function chonKhoang(me){
  return `<div class="khoang" role="group" aria-label="Khoảng thời gian">
    <div class="seg sm">${KHOANG.map(([k,t])=>`<button data-kh="${k}" aria-pressed="${kqKieu===k}">${t}</button>`).join("")}</div>
    ${kqKieu==="tuy"?`<label>Từ ${oNhapNgay("kq-tu",kqTu,0,SO_NGAY-1)}</label><label>đến ${oNhapNgay("kq-den",kqDen,0,SO_NGAY-1)}</label>`:`<span class="muted num">${nhanKhoang()} · ${kqDen-kqTu+1} ngày</span>`}
  ${daiNgay(me)}</div><p class="note" style="margin:8px 0 0">${CA_T?`Số sheet tới hết ${ngayGon(ngayI(HOM_NAY_I-1))}.${role==="ql"?" Đăng ký trên web chưa ghi vào sheet.":""}`:"Cách tính mới có từ 02/11/2026. Hôm nay và những ngày chưa qua chưa tính."}</p>`;
}
const tien=x=>Math.round(x).toLocaleString("vi-VN")+"đ";
const so=x=>x.toLocaleString("vi-VN");
const so2=x=>tron2(x).toLocaleString("vi-VN");
const CHOT_TXT=w=>`chốt khi hết Chủ Nhật ${dmI(w*7+6)}`;
function cachTinh(n,k){
  const cbx=capKy(n,kqDen),capBac=cbx?cbx.cap:"Junior",hs=CAP_BAC[capBac],capNhan=cbx?capBac:"chưa xếp, tạm tính Junior";
  const tuanA=[];for(let w=Math.floor(kqTu/7);w<=Math.floor(kqDen/7);w++){
    const ngay=[];for(let i=Math.max(kqTu,w*7);i<=Math.min(kqDen,w*7+6);i++)if(gioNgay(n,i))ngay.push(i);
    if(!ngay.length)continue;
    const tong=ngay.reduce((s,i)=>s+luongNgay(n,i),0),gio=ngay.reduce((s,i)=>s+gioNgay(n,i),0);
    tuanA.push(`<details class="ct-tuan"><summary><span>Ca trong tuần ${tenTuan(w)}: ${gio} giờ</span><span>${tien(tong)}</span></summary>
      ${ngay.map(i=>`<div class="ct-ngay"><span>${thuI(i)} ${dmI(i)}: ${KQN[n][i].map((x,ci)=>!x.gio?"":x.wu>0?`${CA[ci].ten} ${x.gio}h × ${tien(donGia(x.wu/x.gio))} <span class="muted">(${so2(x.wu/x.gio)} WU/giờ)</span>`:`${CA[ci].ten} ${x.gio}h <b class="thieu">! chưa có WU</b>`).filter(Boolean).join(" · ")}</span><span>${tien(luongNgay(n,i))}</span></div>`).join("")}</details>`);}
  const tuanB=k.tuanTinh.map(w=>{const t=thuongTuan(n,w);return `<div><span>Tuần ${tenTuan(w)}: ${so(Math.round(t.gioThuong*10)/10)} giờ thưởng${CA_T?" (theo mã hệ số trên sheet)":""} × ${tien(t.dg)} <span class="muted">(cả tuần ${so2(t.wg)} WU/giờ)</span></span><span>${tien(t.tien)}</span></div>`;}).join("");
  const cho=k.tuanCho.map(w=>`<div class="muted"><span>Tuần ${tenTuan(w)} đang chạy: thưởng giờ ${CHOT_TXT(w)}.</span><span>loading...</span></div>`).join("");
  const bo=k.motNgay?`<div class="muted"><span>Xem theo ngày chỉ gồm lương theo ca. Thưởng giờ và thưởng ghi nhận tính theo tuần, bấm Tuần này hoặc Tuần trước để xem.</span></div>`:k.tuanBo.length?`<div class="muted"><span>Thưởng của tuần ${k.tuanBo.map(tenTuan).join(", ")} chưa tính vì Chủ Nhật của tuần nằm ngoài khoảng đã chọn (giống phiếu lương).</span></div>`:"";
  const giai=k.giai.map(g=>`<div><span>Tuần ${tenTuan(g.w)} · <span class="ten-gn" data-gn="${g.k}">${tenGiai(g.k)}</span>: ${so(g.wu)} WU × ${so2(g.wg)} WU/giờ × 100đ <span class="muted">(${g.chot?"đã chốt":"tạm tính, "+CHOT_TXT(g.w)})</span></span><span>${tien(g.tien)}</span></div>`).join("");
  return `<div class="ct-dau"><span>(a) Lương theo ca: giờ của ca × đơn giá theo WU/giờ của chính ca đó</span><b>${tien(k.luong)}</b></div>${tuanA.join("")||'<div class="muted"><span>Không có ca nào.</span></div>'}
    ${k.motNgay?`${bo}<div class="ct-dau"><span>(a) × hệ số cấp bậc ${capNhan} x${so(hs)}</span><b>${tien(Math.round(abNhan(n,k,kqTu,kqDen)))}</b></div>`:`
    <div class="ct-dau"><span>(b) Thưởng giờ: giờ thưởng của tuần × đơn giá theo WU/giờ cả tuần</span><b>${tien(k.thuong)}</b></div>${tuanB||(cho||k.motNgay?"":'<div class="muted"><span>Không có tuần nào đã xong trong khoảng này.</span></div>')}${cho}${bo}
    <div class="ct-dau"><span>(a + b) × hệ số cấp bậc ${capNhan} x${so(hs)}</span><b>${tien(Math.round(abNhan(n,k,kqTu,kqDen)))}</b></div>
    <div class="ct-dau"><span>(c) Thưởng ghi nhận tuần: cộng thẳng, không nhân cấp bậc</span><b>${tien(k.giaiChot+k.giaiTam)}</b></div>${giai||(k.motNgay?"":'<div class="muted"><span>Khoảng này chưa có khoản thưởng ghi nhận.</span></div>')}`}
    <div class="ct-dau"><span>(d) Khấu trừ vi phạm: theo điều khoản Nội quy, quản lý ghi</span><b>${k.tru?"−"+tien(k.tru):tien(0)}</b></div>${k.vp.map(x=>{const q=nqCua(x.ma)||{ten:x.ma};return `<div><span>${thuI(x.ngay)} ${dmI(x.ngay)} · ${q.ten} (${x.lan})</span><span>${x.tien?"−"+tien(x.tien):"nhắc nhở"}</span></div>`;}).join("")||'<div class="muted"><span>Không có vi phạm trong khoảng này.</span></div>'}
    ${k.phat.length?`<div class="ct-dau"><span>(e) Thưởng phát hiện vi phạm: nửa tiền phạt, cộng thẳng</span><b>+${tien(k.thuongPH)}</b></div>${k.phat.map(x=>`<div><span>${thuI(x.ngay)} ${dmI(x.ngay)} · ${(nqCua(x.ma)||{ten:x.ma}).ten}</span><span>+${tien(x.tien/2)}</span></div>`).join("")}`:""}
    <div class="ct-dau"><span>Tổng = (a + b) × cấp bậc + c${k.phat.length?" + e":""} − d</span><b>${tien(Math.round(abNhan(n,k,kqTu,kqDen)+k.giaiChot+k.giaiTam+k.thuongPH-k.tru))}</b></div>
    <div class="muted"><span>${cbx?`Cấp bậc ${capBac} tính từ tháng ${thangTxt(cbx.tu)}.`:"Quản lý chưa xếp cấp bậc nên tạm tính Junior x1,0."} Khoản cộng / trừ khác do quản lý nhập ở phiếu lương. Lương chính thức theo phiếu lương cuối tháng.</span></div>`;
}
const tenHien=(n,me)=>BAN_GV&&me?(n===me?n:TEN_GIA[NAMES.indexOf(n)]):n; // thầy 15/12: không xưng "bạn", hiện đúng tên
// ---- Ký hiệu nhạc trôi trên nền màn Kết quả (thầy 28/11, bản thử). 16 hình (thêm 28/11: khuông nhạc, nốt tròn, dấu lặng đơn, liên 3, hợp âm chùm 3, dấu to dần <, dấu nhỏ dần >): nốt móc đơn, khoá Sol, khoá Fa, 4 nốt móc kép nối nhau,
// + (28/11) dấu mắt ngỗng, khoá Đô, dãy 12 nốt hoa mỹ uốn cong, dấu thăng, dấu giáng.
// Nhẹ: mỗi khung chỉ cộng vị trí cho 9 hình SVG; dãy nốt hoa mỹ có tính cách (xem hoaTinh). Trôi chậm, chạm cạnh màn hình thì nảy lại; giữ chuột kéo rồi thả để quăng.
// Bấm vào: dãy 4 nốt móc kép uốn lượn như sóng (thanh nối cong theo), các hình khác lắc nhẹ. Nằm sau các thẻ.
// Máy bật "giảm chuyển động" thì đứng yên, vẫn kéo được.
const NHAC_CHAM=matchMedia("(prefers-reduced-motion: reduce)").matches,NHAC_TOC=NHAC_CHAM?0:55;
const DEN="#141414",VIEN="var(--not-vien)";
const NHAC_HINH=[
  {k:"khuong",w:160,h:80,ve:khuongVe,vb:"0 -4 160 88",them:8,cham:.55,nhip:2.4},
  {k:"moc",w:36,h:54,svg:`<svg viewBox="0 0 36 54" width="36" height="54"><path d="M23 4V39" stroke="${VIEN}" stroke-width="5.2" stroke-linecap="round"/><path d="M23 4C24.5 11 34.5 14.5 33 27.5C32.4 22.5 28.5 18.2 23 17.4Z" fill="${DEN}" stroke="${VIEN}" stroke-width="1.5" stroke-linejoin="round"/><path d="M23 4V39" stroke="${DEN}" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="13" cy="41" rx="10.5" ry="7.4" transform="rotate(-22 13 41)" fill="${DEN}" stroke="${VIEN}" stroke-width="1.6"/></svg>`},
  {k:"sol",h:92,chu:"\u{1D11E}"},
  {k:"fa",h:62,chu:"\u{1D122}"},
  {k:"kep",w:104,h:62,ve:kepVe,vb:"0 -6 104 74",them:12},
  {k:"mat",w:56,h:36,svg:`<svg viewBox="0 0 60 38" width="56" height="36"><path d="M3 33C3 3 57 3 57 33C51 18 9 18 3 33Z" fill="${DEN}" stroke="${VIEN}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="30" cy="29" r="4.6" fill="${DEN}" stroke="${VIEN}" stroke-width="1.5"/></svg>`},
  {k:"do",h:66,chu:"\u{1D121}"},
  {k:"hoa",w:176,h:58,ve:hoaVe,vb:"0 -14 176 76",them:18},
  {k:"thang",w:32,h:52,svg:`<svg viewBox="0 0 32 52" width="32" height="52"><path d="M11 5V47M21 3V45" stroke="${VIEN}" stroke-width="5.4" stroke-linecap="round"/><path d="M11 5V47M21 3V45" stroke="${DEN}" stroke-width="2.6" stroke-linecap="round"/><path d="M3 19L29 12V19L3 26ZM3 34L29 27V34L3 41Z" fill="${DEN}" stroke="${VIEN}" stroke-width="1.5" stroke-linejoin="round"/></svg>`},
  {k:"giang",w:28,h:52,svg:`<svg viewBox="0 0 28 52" width="28" height="52"><path d="M7 3V48" stroke="${VIEN}" stroke-width="5.4" stroke-linecap="round"/><path fill-rule="evenodd" d="M7 30C13 21 25 21 24 30C23 38 14 44 7 49ZM7 34C11 28 18 28 17.5 32C17 36 12 40 7 44Z" fill="${DEN}" stroke="${VIEN}" stroke-width="1.5" stroke-linejoin="round"/><path d="M7 3V48" stroke="${DEN}" stroke-width="2.6" stroke-linecap="round"/></svg>`},
  {k:"tron",w:36,h:25,quay:16,svg:`<svg viewBox="0 0 40 28" width="36" height="25"><path fill-rule="evenodd" d="M20 3C30 3 37 8 37 14C37 20 30 25 20 25C10 25 3 20 3 14C3 8 10 3 20 3ZM16 7.5C12.5 8.5 12.5 13 14.5 17C16.5 21 21 22 24 20.5C27.5 19.5 27.5 15 25.5 11C23.5 7 19 6.5 16 7.5Z" fill="${DEN}" stroke="${VIEN}" stroke-width="1.6"/></svg>`},
  {k:"lang",w:26,h:43,svg:`<svg viewBox="0 0 28 46" width="26" height="43"><path d="M8.6 14.6C5 14.6 3.6 9.6 7.4 7.2C10.8 5.4 13.4 8.6 13.6 11.6C17 11.4 20 8.6 22 5L12.5 41" stroke="${VIEN}" stroke-width="5.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8.6" cy="10.2" r="4.4" fill="${DEN}" stroke="${VIEN}" stroke-width="1.5"/><path d="M11.4 11.8C16.6 11.8 20 8.6 22 5L12.5 41" stroke="${DEN}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`},
  {k:"lien3",w:66,h:68,svg:`<svg viewBox="0 -14 74 76" width="66" height="68"><path d="M18.6 14L62.6 9" stroke="${VIEN}" stroke-width="8.6" stroke-linecap="round"/>${[10,32,54].map((x,i)=>`<path d="M${x+8.6} ${14-i*2.5}V47" stroke="${VIEN}" stroke-width="5" stroke-linecap="round"/>`).join("")}${[10,32,54].map((x,i)=>`<path d="M${x+8.6} ${14-i*2.5}V47" stroke="${DEN}" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="${x}" cy="49" rx="9.6" ry="6.8" transform="rotate(-22 ${x} 49)" fill="${DEN}" stroke="${VIEN}" stroke-width="1.5"/>`).join("")}<path d="M18.6 14L62.6 9" stroke="${DEN}" stroke-width="5" stroke-linecap="round"/><text x="40.6" y="0" text-anchor="middle" font-size="17" font-style="italic" font-weight="700" font-family="Georgia,'Times New Roman',serif" fill="${DEN}" stroke="${VIEN}" stroke-width="3.4" paint-order="stroke">3</text></svg>`},
  {k:"chum",w:34,h:72,svg:`<svg viewBox="0 0 34 72" width="34" height="72"><path d="M22.6 5V60" stroke="${VIEN}" stroke-width="5" stroke-linecap="round"/><path d="M22.6 5V60" stroke="${DEN}" stroke-width="2.4" stroke-linecap="round"/>${[61,47.5,34].map(y=>`<ellipse cx="14" cy="${y}" rx="9.6" ry="6.6" transform="rotate(-22 14 ${y})" fill="${DEN}" stroke="${VIEN}" stroke-width="1.5"/>`).join("")}</svg>`},
  {k:"cresc",w:120,h:44,ve:sacVe,vb:"0 0 120 44",them:0,luon:true},
  {k:"dim",w:120,h:44,ve:sacVe,vb:"0 0 120 44",them:0,luon:true},
];
const NHAC=[];let nhacT=0;
function kepVe(o){ // 4 nốt móc kép: đầu nốt, thân, 2 thanh nối; uốn theo sóng khi o.song > 0
  const X=[14,38,62,86],dy=X.map((_,i)=>o.song*Math.sin(o.pha+i*1.1)),top=X.map((x,i)=>12+dy[i]*1.25);
  const tron=(d)=>{let p=`M${X[0]+8.6} ${top[0]+d}`;for(let i=1;i<4;i++){const mx=(X[i-1]+X[i])/2+8.6,my=(top[i-1]+top[i])/2+d;p+=` Q${X[i-1]+8.6} ${top[i-1]+d} ${mx} ${my}`;}return p+` T${X[3]+8.6} ${top[3]+d}`;};
  let g="";
  for(const d of [0,8])g+=`<path d="${tron(d)}" stroke="${VIEN}" stroke-width="7.6" fill="none" stroke-linecap="round"/>`;
  X.forEach((x,i)=>{g+=`<path d="M${x+8.6} ${top[i]}V${48+dy[i]}" stroke="${VIEN}" stroke-width="5" stroke-linecap="round"/>`;});
  X.forEach((x,i)=>{g+=`<path d="M${x+8.6} ${top[i]}V${48+dy[i]}" stroke="${DEN}" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="${x}" cy="${50+dy[i]}" rx="9.6" ry="6.8" transform="rotate(-22 ${x} ${50+dy[i]})" fill="${DEN}" stroke="${VIEN}" stroke-width="1.5"/>`;});
  for(const d of [0,8])g+=`<path d="${tron(d)}" stroke="${DEN}" stroke-width="4.6" fill="none" stroke-linecap="round"/>`;
  o.g.innerHTML=g;
}
function sacVe(o){ // dấu to dần "<" / nhỏ dần ">" như vòi voi: duỗi dài, mở miệng dần rồi thu lại; ngắn thì cong cuộn như vòi
  const p=.5-.5*Math.cos(o.tho||0),q=o.k==="cresc"?p:1-p,L=30+q*84,M=3+q*16,b=(1-q)*9,X=x=>o.k==="cresc"?x:120-x;
  const nhanh=s=>`M${X(3)} 22Q${X(3+L*.55)} ${(22+s*M*.35+b).toFixed(1)} ${X(3+L).toFixed(1)} ${(22+s*M+b*.4).toFixed(1)}`;
  const ds=[nhanh(-1),nhanh(1)];let g="";
  ds.forEach(d=>{g+=`<path d="${d}" stroke="${VIEN}" stroke-width="5.4" fill="none" stroke-linecap="round"/>`;});
  ds.forEach(d=>{g+=`<path d="${d}" stroke="${DEN}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;});
  o.g.innerHTML=g;
}
function khuongVe(o){ // khuông 5 dòng uốn lượn như dải lụa, chỉ dài như khúc bánh (vừa 2–3 khoá Sol); 2 vạch nhịp ở hai đầu
  const W=o.w,G=15,n=12,yAt=(j,i)=>12+j*G+Math.sin(o.pha+i*.55)*o.song*.9-Math.sin(i*Math.PI/n)*4;
  const dong=j=>{let p="";for(let i=0;i<=n;i++)p+=(i?"L":"M")+(2+i*(W-4)/n).toFixed(1)+" "+yAt(j,i).toFixed(1);return p;};
  const vach=i=>`M${(2+i*(W-4)/n).toFixed(1)} ${yAt(0,i).toFixed(1)}L${(2+i*(W-4)/n).toFixed(1)} ${yAt(4,i).toFixed(1)}`;
  let g="";const ds=[0,1,2,3,4].map(dong).concat([vach(0),vach(n)]);
  ds.forEach(d=>{g+=`<path d="${d}" stroke="${VIEN}" stroke-width="4.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;});
  ds.forEach(d=>{g+=`<path d="${d}" stroke="${DEN}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;});
  o.g.innerHTML=g;
}
function hoaVe(o){ // 12 nốt hoa mỹ nhỏ: 2 thanh nối, gạch chéo ở thân đầu; cả dãy uốn cong như vòm, bấm thì lượn sóng
  const n=12,X=[...Array(n)].map((_,i)=>8+i*14),dy=X.map((_,i)=>-11*Math.sin(Math.PI*i/(n-1))+o.song*Math.sin(o.pha+i*.75)),top=dy.map(d=>6+d);
  const tron=(d)=>{let p=`M${X[0]+4.2} ${top[0]+d}`;for(let i=1;i<n;i++){const mx=(X[i-1]+X[i])/2+4.2,my=(top[i-1]+top[i])/2+d;p+=` Q${X[i-1]+4.2} ${top[i-1]+d} ${mx} ${my}`;}return p+` T${X[n-1]+4.2} ${top[n-1]+d}`;};
  const F=o.mau||DEN;let g="";
  for(const d of [0,5])g+=`<path d="${tron(d)}" stroke="${VIEN}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  X.forEach((x,i)=>{g+=`<path d="M${x+4.2} ${top[i]}V${30+dy[i]}" stroke="${VIEN}" stroke-width="3.8" stroke-linecap="round"/>`;});
  g+=`<path d="M${X[0]-3} ${24+dy[0]}L${X[0]+11} ${12+dy[0]}" stroke="${VIEN}" stroke-width="3.8" stroke-linecap="round"/>`;
  X.forEach((x,i)=>{g+=`<path d="M${x+4.2} ${top[i]}V${30+dy[i]}" stroke="${F}" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="${x}" cy="${31+dy[i]}" rx="4.8" ry="3.4" transform="rotate(-22 ${x} ${31+dy[i]})" fill="${F}" stroke="${VIEN}" stroke-width="1.2"/>`;});
  for(const d of [0,5])g+=`<path d="${tron(d)}" stroke="${F}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
  g+=`<path d="M${X[0]-3} ${24+dy[0]}L${X[0]+11} ${12+dy[0]}" stroke="${F}" stroke-width="1.6" stroke-linecap="round"/>`;
  o.g.innerHTML=g;
}
// Tính cách dãy nốt hoa mỹ (thầy 28/11): hiền nhưng dễ nổi nóng. Thằng nào va vào thì nổi nóng (đỏ lên, lượn gấp), đuổi theo đúng thằng đó,
// lúc lao nhanh lúc chậm lại, thằng bị đuổi thì chạy. Đuổi kịp thì cụng: loé vài vạch, hai bên văng ra. Tối đa 3 lần cụng hoặc 10 giây thì nguôi,
// nguôi rồi nghỉ 15 giây mới nổi nóng lại, nên mỗi lúc chỉ có 1 trận. Các hình khác vẫn đi xuyên qua nhau như cũ.
const HOA_GIAN="#c8401f";
const nhacHop=o=>{const sx=o.w*.16,sy=o.h*.16;return[o.x+sx,o.y+sy,o.x+o.w-sx,o.y+o.h-sy];};
const nhacCham=(a,b)=>{const p=nhacHop(a),q=nhacHop(b);return p[0]<q[2]&&p[2]>q[0]&&p[1]<q[3]&&p[3]>q[1];};
const nhacTam=o=>[o.x+o.w/2,o.y+o.h/2];
function nhacLoe(x,y,mau=HOA_GIAN,co=1){const d=document.createElement("div");d.className="nhac-loe";d.setAttribute("aria-hidden","true");
  d.innerHTML=`<svg viewBox="-20 -20 40 40" width="${40*co}" height="${40*co}">${[0,1,2,3,4,5,6,7].map(i=>{const g=i*Math.PI/4+.2,r1=i%2?7:5,r2=i%2?13:18;return `<path d="M${(Math.cos(g)*r1).toFixed(1)} ${(Math.sin(g)*r1).toFixed(1)}L${(Math.cos(g)*r2).toFixed(1)} ${(Math.sin(g)*r2).toFixed(1)}" stroke="${mau}" stroke-width="2.6" stroke-linecap="round"/>`;}).join("")}</svg>`;
  d.style.left=(x-20*co)+"px";d.style.top=(y-20*co)+"px";document.body.appendChild(d);
  d.animate([{transform:"scale(.4)",opacity:1},{transform:"scale(1.35)",opacity:0}],{duration:420,easing:"ease-out",fill:"forwards"});setTimeout(()=>d.remove(),460);}
function hoaTinh(h,dt){
  h.nghi=Math.max(0,h.nghi-dt);h.cho=Math.max(0,h.cho-dt);
  if(h.ham)return; // đang trượt trong đường hầm < >
  if(h.tam==="hien"){
    if(h.nghi>0||h.keo)return;
    const x=NHAC.find(o=>o!==h&&o.k!=="khuong"&&!o.ket&&nhacCham(h,o));if(!x)return; // khuông không tính là chọc
    h.tam="gian";h.dich=x;h.tg=0;h.cung=0;h.mau=HOA_GIAN;h.cho=.45; // bị chọc: nổi nóng, khựng lại 1 nhịp rồi đuổi
    const [ax,ay]=nhacTam(h),[bx,by]=nhacTam(x),d=Math.hypot(bx-ax,by-ay)||1;
    const li=x.k==="fa";if(!x.keo){const v=li?60:260;x.vx=(bx-ax)/d*v;x.vy=(by-ay)/d*v;}h.vx=-(bx-ax)/d*(li?220:120);h.vy=-(by-ay)/d*(li?220:120);
    return;}
  h.tg+=dt;h.song=Math.max(h.song,5);h.pha+=dt*6;
  if(h.tg>10||h.cung>=3||h.can){h.can=false;h.tam="hien";h.mau=null;h.nghi=15;[h,h.dich].forEach(o=>{const v=Math.hypot(o.vx,o.vy);if(v<NHAC_TOC){const g=v?Math.atan2(o.vy,o.vx):Math.random()*6.28;o.vx=Math.cos(g)*NHAC_TOC;o.vy=Math.sin(g)*NHAC_TOC;}});h.dich=null;h.ve(h);return;} // nguôi: cả hai trôi lại bình thường
  const x=h.dich;if(h.cho>0||h.keo)return;
  const [ax,ay]=nhacTam(h),[bx,by]=nhacTam(x),dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy)||1,k=Math.min(1,dt*3);
  const toc=240+130*Math.sin(h.tg*3.2); // lúc lao nhanh lúc chậm lại
  h.vx+=(dx/d*toc-h.vx)*k;h.vy+=(dy/d*toc-h.vy)*k;
  if(!x.keo&&d<320){const c=Math.min(1,dt*1.2);x.vx+=(dx/d*100-x.vx)*c;x.vy+=(dy/d*100-x.vy)*c;} // bị đuổi thì chạy
  if(nhacCham(h,x)){h.cung++;h.cho=.7;nhacLoe((ax+bx)/2,(ay+by)/2); // cụng: hai bên văng ra
    const li=x.k==="fa";if(!x.keo){const v=li?90:620;x.vx=dx/d*v;x.vy=dy/d*v;}const vh=li?650:420;h.vx=-dx/d*vh;h.vy=-dy/d*vh;x.lac=1;h.song=9;}
}
// Tính cách các hình khác (thầy 28/11):
// - Khoá Sol: đại ca. Thấy dãy nốt hoa mỹ đang đuổi ai thì lao vào giữa can; chạm được dãy nốt là nó nguôi ngay.
// - Khoá Fa: lì. Bị cụng chỉ nhích nhẹ, dãy nốt dội ngược ra xa; dính khuông cũng thoát nhanh.
// - Dấu thăng & dấu giáng: oan gia, lượn vòng quanh nhau, 6–13 giây lại lao vào nhau; chạm nhau thì đẩy nhau ra.
// - Dấu mắt ngỗng: lười, thỉnh thoảng đứng im "ngân" vài giây (phập phồng nhẹ) rồi mới trôi tiếp.
// - Dấu < và >: đường hầm phóng to / thu nhỏ (xem hamTinh).
// - Khuông nhạc: như tơ nhện. Con nào chạm vào là dính lại, giãy một hồi (2–4 giây) rồi mới thoát; tối đa 3 con dính một lúc.
//   Kéo con đang dính ra bằng tay thì thoát ngay. Vừa thoát thì 3 giây không dính lại.
// Đường hầm < > (thầy 28/11): con nào lọt vào đầu nhọn của dấu < thì trượt theo lòng dấu, to dần thành khổng lồ, đi một lúc rồi "bùm" về cỡ cũ.
// Dấu > ngược lại: lọt vào miệng rộng thì trượt về đầu nhọn, nhỏ xíu lại, rồi bùm về như cũ. Mỗi dấu nuốt 1 con một lúc; vừa bùm xong 4 giây không vào lại.
const HAM_TO=2.3,HAM_NHO=.4,HAM_MAU="#e0a526";
function hamTinh(dt){
  for(const s of NHAC){if(!s.luon)continue;
    const p=.5-.5*Math.cos(s.tho||0),q=s.k==="cresc"?p:1-p,L=30+q*84,cy=s.y+22,nhon=s.k==="cresc"?s.x+3:s.x+117,mieng=s.k==="cresc"?s.x+3+L:s.x+117-L;
    s.hamVao=[s.k==="cresc"?nhon:mieng,cy];s.hamRa=[s.k==="cresc"?mieng:nhon,cy];
    if(s.dang||s.keo||s.ket||(s.k==="dim"&&q<.45))continue;
    const [vx,vy]=s.hamVao,r=s.k==="cresc"?24:30;
    const x=NHAC.find(o=>!o.luon&&o.k!=="khuong"&&!o.keo&&!o.ket&&!o.ham&&!o.to&&!(o.hamNghi>0)&&Math.hypot(nhacTam(o)[0]-vx,nhacTam(o)[1]-vy)<r);
    if(x){x.ham={s,t:0};s.dang=x;x.vx=x.vy=0;}
  }
  for(const o of NHAC){
    if(o.hamNghi>0)o.hamNghi-=dt;
    if(o.ham){const h=o.ham,s=h.s,to=s.k==="cresc";
      if(o.keo){o.ham=null;s.dang=null;o.co=1;o.hamNghi=2;continue;} // kéo ra giữa chừng thì về cỡ cũ
      h.t+=dt/1.1;const e=Math.min(1,h.t),f=e*e*(3-2*e),[ax,ay]=s.hamVao,[bx,by]=s.hamRa;
      o.x=ax+(bx-ax)*f-o.w/2;o.y=ay+(by-ay)*f-o.h/2;o.vx=o.vy=0;o.co=1+((to?HAM_TO:HAM_NHO)-1)*f;
      if(e>=1){o.ham=null;s.dang=null;o.to={muc:o.co,con:3.5+Math.random()*2.5};o.vx=to?140:110;o.vy=(Math.random()-.5)*60;}
      continue;}
    const t=o.to;if(!t)continue;
    if(!t.bum){t.con-=dt;if(t.con<=0){t.bum=.3;const [cx,cy]=nhacTam(o);nhacLoe(cx,cy,HAM_MAU,t.muc>1?2.4:1);}}
    else{t.bum-=dt;const k=Math.max(0,t.bum/.3);o.co=1+(t.muc*(t.muc>1?1.12:.7)-1)*k*k; // bùm: phồng / co thêm một nhịp rồi về cỡ cũ
      if(t.bum<=0){o.co=1;o.to=null;o.hamNghi=4;}}
  }
}
function nhacTinhCach(dt){
  const T=k=>NHAC.find(o=>o.k===k),tu=o=>o&&!o.keo&&!o.ket&&!o.ham;
  hamTinh(dt);
  const h=T("hoa");if(h)hoaTinh(h,dt);
  const s=T("sol");
  if(h&&tu(s)&&h.tam==="gian"&&h.dich!==s&&h.dich){const [ax,ay]=nhacTam(h),[bx,by]=nhacTam(h.dich),[sx,sy]=nhacTam(s),mx=(ax+bx)/2-sx,my=(ay+by)/2-sy,d=Math.hypot(mx,my)||1,k=Math.min(1,dt*2.5);
    s.vx+=(mx/d*210-s.vx)*k;s.vy+=(my/d*210-s.vy)*k;
    if(nhacCham(s,h)){h.can=true;s.lac=1;s.vx*=-.4;s.vy*=-.4;}}
  const a=T("thang"),b=T("giang");
  if(tu(a)&&tu(b)){const [ax,ay]=nhacTam(a),[bx,by]=nhacTam(b),dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d;
    a.oan=(a.oan??5+Math.random()*5)-dt;
    if(nhacCham(a,b)){a.vx=-ux*230;a.vy=-uy*230;b.vx=ux*230;b.vy=uy*230;a.lac=b.lac=1;a.oan=6+Math.random()*7;}
    else if(a.oan<=0){const c=Math.min(1,dt*3);a.vx+=(ux*190-a.vx)*c;a.vy+=(uy*190-a.vy)*c;b.vx+=(-ux*190-b.vx)*c;b.vy+=(-uy*190-b.vy)*c;} // lâu lâu lao vào nhau
    else{const hut=d>170?.75:d<90?-.5:0,c=Math.min(1,dt*.9);
      const dv=(o,sg)=>{const tx=(ux*hut-uy*.8)*sg*75,ty=(uy*hut+ux*.8)*sg*75;o.vx+=(tx-o.vx)*c;o.vy+=(ty-o.vy)*c;};
      if(Math.hypot(a.vx,a.vy)<NHAC_TOC*2.2)dv(a,1);if(Math.hypot(b.vx,b.vy)<NHAC_TOC*2.2)dv(b,-1);}}
  const m=T("mat");
  if(tu(m)&&!m.to){m.lu=(m.lu??6+Math.random()*6)-dt;
    if(m.ngan>0){m.ngan-=dt;m.vx*=Math.exp(-6*dt);m.vy*=Math.exp(-6*dt);m.co=1+.07*Math.sin(m.ngan*5);
      if(m.ngan<=0){const g=Math.random()*6.28;m.vx=Math.cos(g)*NHAC_TOC;m.vy=Math.sin(g)*NHAC_TOC;m.co=1;m.lu=7+Math.random()*8;}}
    else if(m.lu<=0)m.ngan=2.5+Math.random()*2;}
  const kh=T("khuong");if(!kh)return;
  kh.song=Math.max(kh.song,2.2);
  if(NHAC.filter(o=>o.ket).length<3)for(const o of NHAC){if(o===kh||o.ket||o.keo||o.ham||o.thoat>0)continue;
    if(nhacCham(o,kh)){o.ket={dx:o.x-kh.x,dy:o.y-kh.y,con:o.k==="fa"?1.2:2.2+Math.random()*2,lac:0};o.vx=o.vy=0;kh.song=7;break;}}
  for(const o of NHAC){if(o.thoat>0)o.thoat-=dt;const k=o.ket;if(!k)continue;
    if(o.keo){o.ket=null;o.thoat=2;continue;}
    k.con-=dt;k.lac-=dt;if(o.ve)o.song=Math.max(o.song,6);
    if(k.lac<=0){o.lac=1;k.lac=.6+Math.random()*.4;kh.song=Math.max(kh.song,5);} // giãy
    if(k.con<=0){const [ax,ay]=nhacTam(kh),[bx,by]=nhacTam(o);let dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy);if(d<1){const g=Math.random()*6.28;dx=Math.cos(g);dy=Math.sin(g);d=1;}
      o.vx=dx/d*340;o.vy=dy/d*340;o.ket=null;o.thoat=3;kh.song=9;}} // thoát: bật ra, khuông rung
}
function nhacTao(){
  NHAC_HINH.forEach((h,i)=>{
    const d=document.createElement("div");d.className="nhac-bay";d.setAttribute("aria-hidden","true");d.title="Kéo thả hoặc bấm thử";
    const g0=Math.random()*Math.PI*2,o={...h,el:d,x:40+Math.random()*Math.max(100,innerWidth-260),y:60+Math.random()*Math.max(100,innerHeight-200),vx:Math.cos(g0)*NHAC_TOC,vy:Math.sin(g0)*NHAC_TOC,goc:0,lac:0,song:0,pha:0,keo:null};
    if(h.chu){ // khoá Sol / Fa: dùng ký hiệu nhạc của máy, đo khung chữ rồi đặt vừa hình
      d.innerHTML=`<svg width="10" height="${h.h}"><text x="0" y="0" font-size="80" font-family="'Apple Symbols','Segoe UI Symbol','Noto Music','Bravura',serif" fill="${DEN}" stroke="${VIEN}" stroke-width="4.6" paint-order="stroke" stroke-linejoin="round">${h.chu}</text></svg>`;
    }else if(h.ve){d.innerHTML=`<svg viewBox="${h.vb}" width="${h.w}" height="${h.h+h.them}"><g></g></svg>`;o.g=d.querySelector("g");o.h=h.h+h.them;h.ve(o);}
    else d.innerHTML=h.svg;
    document.body.appendChild(d);
    if(h.chu){const sv=d.querySelector("svg"),t=sv.querySelector("text"),b=t.getBBox(),pad=4;sv.setAttribute("viewBox",`${b.x-pad} ${b.y-pad} ${b.width+pad*2} ${b.height+pad*2}`);o.w=Math.round(h.h*(b.width+pad*2)/(b.height+pad*2))||40;sv.setAttribute("width",o.w);}
    d.addEventListener("pointerdown",e=>{e.preventDefault();try{d.setPointerCapture(e.pointerId);}catch(_){}o.keo={dx:e.clientX-o.x,dy:e.clientY-o.y,ds:[[e.clientX,e.clientY,performance.now()]]};o.song=Math.max(o.song,7);o.lac=1;d.classList.add("dang-keo");});
    d.addEventListener("pointermove",e=>{const k=o.keo;if(!k)return;o.x=e.clientX-k.dx;o.y=e.clientY-k.dy;k.ds.push([e.clientX,e.clientY,performance.now()]);if(k.ds.length>6)k.ds.shift();});
    const tha=()=>{const k=o.keo;if(!k)return;o.keo=null;d.classList.remove("dang-keo");
      const a=k.ds[0],b=k.ds[k.ds.length-1],dt=Math.max(16,b[2]-a[2])/1000;let vx=(b[0]-a[0])/dt,vy=(b[1]-a[1])/dt;
      const v=Math.hypot(vx,vy),max=1800;if(v>max){vx*=max/v;vy*=max/v;}
      if(Math.hypot(vx,vy)<20){const g=Math.random()*Math.PI*2;vx=Math.cos(g)*NHAC_TOC;vy=Math.sin(g)*NHAC_TOC;}
      o.vx=vx;o.vy=vy;};
    d.addEventListener("pointerup",tha);d.addEventListener("pointercancel",tha);
    if(h.k==="hoa"){o.tam="hien";o.nghi=4;o.cho=0;}
    if(h.cham){o.vx*=h.cham;o.vy*=h.cham;}o.thoat=3;o.co=1;o.xoay=0;
    NHAC.push(o);
  });
}
function nhacChay(t){
  requestAnimationFrame(nhacChay);
  const hien=(role==="gv"&&gvTab==="kq")||(role==="ql"&&qlTab==="td");
  document.body.classList.toggle("co-not",hien);
  const dt=nhacT?Math.min(.05,(t-nhacT)/1000):0;nhacT=t;
  if(!hien)return;if(!NHAC.length)nhacTao();
  if(!NHAC_CHAM)nhacTinhCach(dt);
  const kh=NHAC.find(o=>o.k==="khuong");
  for(const o of NHAC){
    const W=innerWidth-o.w,H=innerHeight-o.h;
    if(o.ket&&!o.keo&&kh){o.x=kh.x+o.ket.dx+Math.sin(t/45+o.w)*2.4;o.y=kh.y+o.ket.dy+Math.cos(t/60+o.h)*1.6;} // đang dính khuông: đi theo khuông, run run
    else if(!o.keo){
      const v=Math.hypot(o.vx,o.vy);
      if(v>NHAC_TOC+1){const m=Math.max(NHAC_TOC,v*Math.exp(-1.6*dt))/v;o.vx*=m;o.vy*=m;} // quăng mạnh thì chậm dần về tốc độ trôi
      o.x+=o.vx*dt;o.y+=o.vy*dt;
      if(o.x<0){o.x=0;o.vx=Math.abs(o.vx);}else if(o.x>W){o.x=W;o.vx=-Math.abs(o.vx);}
      if(o.y<0){o.y=0;o.vy=Math.abs(o.vy);}else if(o.y>H){o.y=H;o.vy=-Math.abs(o.vy);}
    }else{o.x=Math.max(0,Math.min(W,o.x));o.y=Math.max(0,Math.min(H,o.y));}
    o.goc+=(Math.max(-14,Math.min(14,o.vx/14))-o.goc)*Math.min(1,dt*4); // nghiêng nhẹ theo hướng bay
    let lac=0;if(o.lac>0){o.lac=Math.max(0,o.lac-dt*.9);lac=Math.sin((1-o.lac)*24)*10*o.lac;} // bấm vào: lắc nhẹ rồi dừng
    if(o.quay)o.xoay+=o.quay*dt*(o.vx<0?-1:1); // nốt tròn lăn theo hướng trôi
    if(o.luon)o.tho=(o.tho||0)+dt*1.5; // dấu < > co giãn liên tục, khoảng 4 giây một nhịp
    if(o.ve&&(o.song>0||o.luon)){if(o.song>0){o.pha+=dt*(o.nhip||7);if(!o.keo)o.song=Math.max(0,o.song-dt*2.6);}o.ve(o);} // dãy móc kép / nốt hoa mỹ uốn lượn, giữ chuột thì lượn mãi
    o.el.style.transform=`translate3d(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px,0) rotate(${(o.goc+(o.ve?0:lac)+o.xoay).toFixed(1)}deg)${o.co!==1?` scale(${o.co.toFixed(3)})`:""}`;
  }
}
requestAnimationFrame(nhacChay);

// ---- Ava: lõi vẽ (avaSvg, AVA_*) nằm trong khối NHAN_SU_CHUNG để Hồ sơ học viên dùng chung. Ở đây chỉ còn bộ chọn. ----
// ava(n, cỡ, me): bản gửi GV tên giả thì người khác chỉ hiện chữ cái tên giả
function ava(n,px=22,me){
  const gia=BAN_GV&&me&&n!==me;
  return avaCoBan(gia?TEN_GIA[NAMES.indexOf(n)]||"?":n,px,gia);
}
let avaF=null;
// 28/11: bộ chọn có thêm các kiểu DiceBear (AVA_DB trong khối dùng chung). avaF.k = kiểu đang chọn ("" = Cơ bản),
// avaF.cu = lựa chọn kiểu Cơ bản, avaF.theo[k] = lựa chọn từng kiểu DiceBear (đổi qua lại không mất), avaF.nen = màu nền chung.
function moAva(ai){
  const luu=AVA_LUU[ai]||{};if(luu.toc==="cua")luu.toc="mai";
  const nen=luu.nen||avaNenMacDinh(ai),theo={};
  Object.keys(AVA_DB).forEach(k=>{theo[k]=luu.kieu===k?{...luu,p:{...luu.p},m:{...luu.m}}:avaDbNgauNhien(k,nen);});
  avaF={ai,k:luu.kieu&&AVA_DB[luu.kieu]?luu.kieu:"",nen,theo,cu:{gt:"nam",da:"vang",toc:"ngan",mtoc:"den",mat:"den",mt:"tron",...(luu.kieu?{}:luu)}};
  veAva();
}
const avaHienTai=()=>avaF.k?{...avaF.theo[avaF.k],nen:avaF.nen}:{...avaF.cu,nen:avaF.nen};
const avaLuaChon=(k,ph,tat)=>{const ds=avaDbDs(k,ph);return tat?[null,...ds]:ds;};
function veAva(){
  let hop=document.getElementById("ava-hop");
  if(!avaF){if(hop)hop.remove();return;}
  if(!hop){hop=document.createElement("div");hop.id="ava-hop";document.body.appendChild(hop);}
  const c=avaF.cu,nen=avaF.nen,thu=o=>avaSvgCu({...c,nen,...o});
  const nut=(k,v,nhan,anh)=>`<button type="button" data-avk="${k}" data-avv="${v}" aria-pressed="${c[k]===v}">${anh?`<span class="ava" style="width:40px;height:40px">${anh}</span>`:""}<span>${nhan}</span></button>`;
  const kieu=[["","Cơ bản",avaSvgCu({...c,nen})],...Object.entries(AVA_DB).map(([k,st])=>[k,st.ten,avaSvg({...avaF.theo[k],nen})])]
    .map(([k,t,anh])=>`<button type="button" class="ava-kieu" data-avkieu="${k}" aria-pressed="${avaF.k===k}"><span class="ava" style="width:48px;height:48px">${anh}</span><span>${t}</span></button>`).join("");
  let than;
  if(!avaF.k){
    than=`<div class="ava-muc"><b>Giới tính</b><div>${nut("gt","nam","Nam")}${nut("gt","nu","Nữ")}</div></div>
    <div class="ava-muc"><b>Màu da</b><div>${Object.entries(AVA_DA).map(([k,[t,m]])=>`<button type="button" data-avk="da" data-avv="${k}" aria-pressed="${c.da===k}"><i class="ava-o" style="background:${m}"></i><span>${t}</span></button>`).join("")}</div></div>
    <div class="ava-muc"><b>Kiểu tóc</b><div>${AVA_TOC[c.gt].map(([k,t])=>nut("toc",k,t,thu({toc:k}))).join("")}</div></div>
    <div class="ava-muc"><b>Màu tóc</b><div>${Object.entries(AVA_MAU_TOC).map(([k,[t,m]])=>`<button type="button" data-avk="mtoc" data-avv="${k}" aria-pressed="${c.mtoc===k}"><i class="ava-o" style="background:${m}"></i><span>${t}</span></button>`).join("")}</div></div>
    <div class="ava-muc"><b>Mắt</b><div>${Object.entries(AVA_MAT).map(([k,t])=>nut("mat",k,t,thu({mat:k}))).join("")}</div></div>
    <div class="ava-muc"><b>Khuôn mặt</b><div>${Object.entries(AVA_MAT_SHAPE).map(([k,t])=>nut("mt",k,t,thu({mt:k}))).join("")}</div></div>`;
  }else{
    const k=avaF.k,st=AVA_DB[k],x=avaF.theo[k];
    const dong=st.phan.map(([ph,nhan,tat])=>{const ds=avaLuaChon(k,ph,tat);if(ds.length<2)return "";const v=(x.p||{})[ph]??null,i=Math.max(0,ds.indexOf(v)),so=tat?ds.length-1:ds.length;
      return `<div class="ava-bp"><span>${nhan}</span><button type="button" data-avbp="${ph}" data-avh="-1" aria-label="${nhan} trước">‹</button><em>${v==null?"Không":`${tat?i:i+1}/${so}`}</em><button type="button" data-avbp="${ph}" data-avh="1" aria-label="${nhan} sau">›</button></div>`;}).join("");
    const mau=st.mau.map(([mk,nhan])=>{const ds=avaDbMau(k,mk);if(ds.length<2)return "";return `<div class="ava-muc"><b>${nhan}</b><div>${ds.map(v=>`<button type="button" class="ava-mau" data-avmau="${mk}" data-avv="${v}" aria-pressed="${(x.m||{})[mk]===v}" aria-label="${nhan}"><i class="ava-o" style="background:#${v}"></i></button>`).join("")}</div></div>`;}).join("");
    than=`<div class="ava-muc"><b>Từng phần <button type="button" class="btn sm ghost" id="ava-ngau">Đổi ngẫu nhiên</button></b><div class="ava-bps">${dong}</div></div>${mau}`;
  }
  hop.innerHTML=`<div class="ava-nen" data-ava-dong="1"></div><div class="ava-khung" role="dialog" aria-modal="true" aria-label="Chọn ava">
    <div class="ava-dau"><span class="ava" style="width:88px;height:88px">${avaSvg(avaHienTai())}</span><div><b>${esc(avaF.ai)}</b></div></div>
    <div class="ava-muc"><b>Kiểu ava</b><div class="ava-kieus">${kieu}</div></div>
    ${than}
    <div class="ava-muc"><b>Màu nền</b><div>${AVA_NEN.map(m=>`<button type="button" class="ava-mau" data-avk="nen" data-avv="${m}" aria-pressed="${nen===m}" aria-label="Màu nền"><i class="ava-o" style="background:${m}"></i></button>`).join("")}</div></div>
    <div class="ava-cuoi">${AVA_LUU[avaF.ai]?'<button type="button" class="btn sm ghost" id="ava-bo">Bỏ ava</button>':""}<span style="flex:1"></span><button type="button" class="btn" data-ava-dong="1">Quay lại</button><button type="button" class="btn pri" id="ava-luu">Lưu</button></div></div>`;
}
document.addEventListener("click",e=>{
  const mo=e.target.closest("[data-ava-mo]");if(mo){e.preventDefault();moAva(mo.dataset.avaMo);return;}
  if(!avaF)return;
  if(e.target.closest("[data-ava-dong]")){avaF=null;veAva();return;}
  const kv=e.target.closest("[data-avkieu]");if(kv){avaF.k=kv.dataset.avkieu;veAva();return;}
  const bp=e.target.closest("[data-avbp]");if(bp){const k=avaF.k,ph=bp.dataset.avbp,tat=!!AVA_DB[k].phan.find(x=>x[0]===ph)[2],ds=avaLuaChon(k,ph,tat),x=avaF.theo[k];x.p=x.p||{};
    const i=Math.max(0,ds.indexOf(x.p[ph]??null)),n=ds.length;x.p[ph]=ds[(i+ +bp.dataset.avh+n)%n];veAva();return;}
  const mv=e.target.closest("[data-avmau]");if(mv){const x=avaF.theo[avaF.k];x.m={...x.m,[mv.dataset.avmau]:mv.dataset.avv};veAva();return;}
  if(e.target.closest("#ava-ngau")){avaF.theo[avaF.k]=avaDbNgauNhien(avaF.k,avaF.nen);veAva();return;}
  const o=e.target.closest("[data-avk]");if(o){const k=o.dataset.avk,v=o.dataset.avv;if(k==="nen")avaF.nen=v;else{avaF.cu[k]=v;if(k==="gt")avaF.cu.toc=AVA_TOC[v][0][0];}veAva();return;}
  if(e.target.closest("#ava-luu")){const c=avaHienTai();AVA_LUU[avaF.ai]=c;H.goi("/ava",{cfg:c}).then(r=>{if(r)toast("Đã lưu ava.");H.lamMoi();});avaF=null;veAva();render();return;}
  if(e.target.closest("#ava-bo")){delete AVA_LUU[avaF.ai];H.goi("/ava",{cfg:null}).then(()=>H.lamMoi());avaF=null;veAva();render();return;}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&avaF){avaF=null;veAva();}});

const VUONG_MIEN=`<svg class="vm-i" viewBox="0 0 16 12" aria-hidden="true"><path d="M1.2 3.2l3.6 2.9L8 .9l3.2 5.2 3.6-2.9-1.4 7.1H2.6z" fill="currentColor"/><rect x="2.6" y="10.6" width="10.8" height="1.4" rx=".5" fill="currentColor"/></svg>`;
function theGiai(R,me,k){ // ai được ghi nhận mỗi tuần trong khoảng. Số tiền công khai cho cả đội (thầy chốt 28/11).
  const ws=[...k.tuanTinh,...k.tuanCho];if(!ws.length)return "";
  // ds = mảng tên; đồng hạng thì hiện đủ, nối bằng dấu phẩy.
  const nguoi=x=>`<span class="gt-ng">${ava(x,18,me)} <b>${tenHien(x,me)}</b></span>`;
  const dong=(gk,ten,ds,tienTxt)=>`<div class="gt-dong" data-gn="${gk}"><span><i class="dot"></i><span class="ten-gn">${ten}</span>: ${ds.length?ds.map(nguoi).join(", ")+(ds.length>1?' <span class="muted">(đồng hạng)</span>':""):'<span class="muted">chưa có</span>'}</span><span>${tienTxt}</span></div>`;
  return `<section class="card board" aria-label="Ghi nhận tuần">
    <div class="board-head"><h2>Ghi nhận tuần</h2><span class="muted">Thưởng = WU × WU/giờ × 100đ</span></div>
    ${ws.map(w=>{const g=giaiTuan(w);return `<div class="gt-tuan"><div class="gt-dau"><b>Tuần ${tenTuan(w)}</b>${g.chot?'<span class="badge xong">Đã chốt</span>':`<span class="badge tam">Tạm tính · ${CHOT_TXT(w)}</span>`}</div>
      ${GIAI.map(([gk,t])=>{const x=g[gk];if(!x)return dong(gk,t,[],"");
        // Mục có tiền: mỗi người đồng hạng một dòng, vì WU/giờ (và tiền) có thể khác nhau.
        return x.ds.map((y,i)=>dong(gk,i?"":t,[y.ai],`<span class="muted">${so(y.wu)} WU · ${so2(y.wg)} WU/giờ</span> · ${g.chot?"":"tạm "}${tien(y.tien)}${y.chia?` <span class="muted">(chia ${y.chia})</span>`:""}`)).join("")
          .replace(/<span class="ten-gn"><\/span>: /g,'<span class="ten-gn muted">cùng hạng</span>: ');}).join("")}
      ${dong("gio","Thời lượng cao nhất",g.gioDs,g.gio?`<span class="muted">${g.st[g.gio].gio} giờ${g.gioDs.length>1?" mỗi người":""}</span>`:"")}</div>`;}).join("")}
  </section>`;
}
// Bản thử: nhớ ghi nhận tuần này lần trước để báo khi có người cao hơn.
const GIU={doc(me){try{return JSON.parse(sessionStorage.getItem("giai-giu-"+me)||"[]");}catch(_){return [];}},ghi(me,v){try{sessionStorage.setItem("giai-giu-"+me,JSON.stringify(v));}catch(_){}}};
let matNgoi=[];
function theChiPhi(R,cp){
  const cong=f=>NAMES.reduce((s,n)=>s+f(R[n]),0);
  const a=cong(k=>k.luong),b=cong(k=>k.thuong),c=cong(k=>k.giaiChot+k.giaiTam),e=cong(k=>k.thuongPH),d=cong(k=>k.tru);
  const tong=NAMES.reduce((s,n)=>s+cp(n),0),wu=cong(k=>k.wu),gio=cong(k=>k.gio);
  const cho=thieuWU?NAMES.reduce((s,n)=>s+thieuWU(n,kqTu,Math.min(kqDen,HOM_NAY_I-1)),0):0;
  const r0=R[NAMES[0]],tam=r0.tuanCho.length||c&&NAMES.some(n=>R[n].giaiTam)||cho;
  const dong=(t,v,dau="")=>v?`<div><span>${t}</span><b>${dau}${tien(v)}</b></div>`:"";
  return `<section class="card board cp-the" aria-label="Chi phí giáo viên">
    <div class="board-head"><h2>Chi phí giáo viên</h2><span class="muted num">${nhanKhoang()}</span>${tam?'<span class="pill nhap">Tạm tính</span>':""}</div>
    <div class="cp-so"><div><b class="num">${tien(tong)}</b><span>tổng chi</span></div><div><b class="num">${wu?tien(Math.round(tong/wu)):"–"}</b><span>mỗi WU</span></div><div><b class="num">${gio?tien(Math.round(tong/gio)):"–"}</b><span>mỗi giờ</span></div></div>
    <div class="cp-ke">${dong("Lương theo ca (a)",a)}${dong("Thưởng giờ (b)",b)}${NAMES.some(n=>hsCap(n)!==1)?`<div class="muted"><span>(a + b) đã nhân cấp bậc từng người</span></div>`:""}${dong("Ghi nhận tuần (c)",c,"+")}${dong("Phát hiện vi phạm (e)",e,"+")}${dong("Trừ vi phạm (d)",d,"−")}</div>
    ${tam?`<p class="note" style="margin:0">${[r0.tuanCho.length?`Thưởng giờ tuần ${r0.tuanCho.map(tenTuan).join(", ")} chưa tính, chốt khi hết Chủ Nhật`:"",cho?`${cho} ca chưa nhập WU nên chưa có lương`:""].filter(Boolean).join(". ")}.</p>`:""}
  </section>`;
}
// ---- Cột phải Kết quả (thầy 28/11, bản thử A+B) ----
// A. Sổ cái của bạn: sổ cái WU THẬT của Dũng (window.SO_CAI, chỉ có ở bản thật, nap-so-cai.py nhúng). Đạt / Đạt kèm nhắc / Không đạt + lý do.
// B. Nhận xét theo ngày: điểm và "Nên phát huy" là MẪU (chưa có tool chấm điểm); "Cần xem lại" và "soi lại hôm trước" lấy từ sổ cái thật.
// 14/12: phần MẪU (mức, đường lên xuống, "Nên phát huy", câu "Lần sau" soạn sẵn) chỉ Quản lý thấy, có nhãn "mẫu". GV chỉ thấy phần lấy từ sổ cái thật,
//   tới khi có nhận xét thật của Dũng. Mở lại cho GV thì phải có dữ liệu thật trước.
// Chỉ GV đó và quản lý thấy. Không so giữa các GV.
const xemMau=()=>role==="ql";
const scToi=()=>`<span class="muted sc-toi">Dữ liệu đến ${dmI(SC.den)}</span>`;
let SC=null; // sổ cái WU (máy chủ nạp; GV chỉ nhận sổ cái của mình)
let scNgay=null,scAi=null,scLoc="loai",scKhung="tuan",scMoc=null; // sổ cái xem theo 1 ngày / 1 tuần lịch (T2–CN) / tháng (thầy 28/11)
const SC_MA={K3:"Chưa chỉ chỗ sai",THIEU_FRAMEWORK:"Thiếu cách tập",THIEU_HEN:"Thiếu hẹn bài tiếp",SAI_QUY_TRINH:"Sai quy trình"};
const SC_SAU={K3:"Chỉ đúng ô, đúng chỗ khựng, kèm một cách tập để học viên tự sửa.",THIEU_FRAMEWORK:"Thêm mốc tự kiểm, ví dụ: 3 lần liền không khựng thì sang đoạn sau.",THIEU_HEN:"Luôn chốt phần tiếp theo và ngày gửi lại bài.",SAI_QUY_TRINH:"Làm đủ bước theo quy trình; việc của Sales thì chuyển Sales."};
const SC_ST=["Không đạt","Đạt","Đạt, kèm nhắc"];
const scCua=n=>SC&&SC.gv[n]||[];
const scTrong=(n,tu,den)=>scCua(n).filter(x=>x[0]>=tu&&x[0]<=den);
const scHash=s=>{let h=2166136261;for(const ch of s){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967296;};
// điểm MẪU theo ngày: số giả ổn định theo (GV, ngày), trừ nhẹ khi sổ cái có việc bị loại/nhắc
function scDiem(n,d){const r=scTrong(n,d,d);if(!r.length)return null;
  let v=7.2+scHash(n+"|"+d)*1.8;
  v-=r.filter(x=>x[4]===0).length*.5+r.filter(x=>x[4]===2).length*.2;return Math.max(5,Math.min(9.6,Math.round(v*10)/10));}
// 28/11 thầy: không hiện điểm số (đã quá nhiều số), chỉ hiện mức chữ: F · D · C · B- · B · B+ · A- · A · A+ · S · SS · SSS+.
// Ngưỡng tạm (thang 10 bên dưới vẫn giữ để tool chấm điểm sau này quy ra mức); thầy chỉnh ngưỡng ở đây.
const MUC_NX=[[9.8,"SSS+"],[9.5,"SS"],[9,"S"],[8.5,"A+"],[8,"A"],[7.5,"A-"],[7,"B+"],[6.5,"B"],[6,"B-"],[5,"C"],[4,"D"],[-1,"F"]];
const mucNX=v=>MUC_NX.find(([nguong])=>v>=nguong)[1];
// Mỗi mức một dáng riêng (thầy 28/11: "visually phải talk"): F–C trầm, B xanh dương, A xanh lá, S vàng có sáng, SS vàng ánh kim, SSS+ cầu vồng.
const LOP_NX={"F":"f","D":"d","C":"c","B-":"b1","B":"b2","B+":"b3","A-":"a1","A":"a2","A+":"a3","S":"s1","SS":"s2","SSS+":"s3"};
const mucHtml=(v,nho)=>{const m=mucNX(v),goc=m.replace(/[+-]$/,""),duoi=m.slice(goc.length);return `<b class="muc m-${LOP_NX[m]}${nho?" nho":""}" title="Mức ${m}">${goc}${duoi?`<i>${duoi==="-"?"−":"+"}</i>`:""}</b>`;};
const mauNX=v=>`var(--m-${LOP_NX[mucNX(v)]})`;
const bacNX=v=>MUC_NX.length-1-MUC_NX.findIndex(([nguong])=>v>=nguong); // 0 = F … 11 = SSS+, cho đường lên xuống
// 15/12 thầy: "khi GV đạt điểm A+ trở lên thì đống note phía sau hoàn toàn đổi theo màu đc thể hiện theo chữ rank, cho tới SSS+ … kiểu luxury, hân hoan hơn"
const LUX_NX=new Set(["a3","s1","s2","s3"]);
const NX_MAU=[
  ["T3","Rõ bệnh, rõ thuốc","Ô 7 tay trái em nhấc sớm, giữ đủ 2 phách nốt trắng rồi mới chuyển nhé.","Chỉ đúng ô và cách sửa, học viên làm theo được ngay."],
  ["T5","Khen có căn cứ","Đoạn cuối em thay pedal rất sạch, không còn nhoè tiếng nữa.","Khen gắn với động tác cụ thể nên học viên tin và nhớ."],
  ["T1","Nối với lần trước","Lần trước thầy dặn cổ tay, lần này em giữ cổ tay mềm hơn hẳn rồi.","Nhắc đúng điều đã dặn phiên trước, học viên thấy mình được theo sát."],
  ["T2","Nhận ra nỗ lực","Tuần này em bận mà vẫn gửi đủ bài, thầy quý tinh thần này lắm.","Ghi nhận nỗ lực thật, không khen chung chung."],
  ["T7","Thuốc sắc","Tập 2 ô này chậm một nửa, 3 lần liền không khựng thì ghép cả dòng.","Có mốc để học viên tự kiểm và biết khi nào sang bước sau."],
  ["T8","Gỡ rào cản","Em quay nghiêng từ bên phải để thầy thấy được tay trái nhé.","Giúp lần gửi bài sau dễ sửa hơn."]];
const scNgayTxt=d=>`${thuI(d)} ${dmI(d)}`;
const scMaChip=m=>m.map(x=>`<span class="sc-ma">${SC_MA[x]||x}</span>`).join("");
function scVan(x,loi){ // một việc bị loại / kèm nhắc
  return `<div class="sc-v"><div class="sc-v-dau"><span>${scNgayTxt(x[0])} · ${SC.ca[x[1]]}${x[6]?" "+x[6]:""} · ${SC.loai[x[2]]}${x[5]?` · <span class="sc-hv">${esc(x[5])}</span>`:""}</span><span class="sc-st s${x[4]}">${SC_ST[x[4]]}</span></div>
    <div class="sc-ly">${esc(x[7]||"")}</div>${x[8].length?`<div>${scMaChip(x[8])}</div>`:""}
    ${loi!==false&&x[9]?`<details class="sc-loi"><summary>Lời đã viết</summary><p>${esc(x[9])}</p></details>`:""}</div>`;}
function theNhanXet(n){
  if(!SC)return "";
  const ngays=[...new Set(scCua(n).map(x=>x[0]))].sort((a,b)=>a-b);
  if(!ngays.length)return `<section class="card board nx"><div class="board-head"><h2>Nhận xét theo ngày</h2></div><p class="muted" style="margin:0">Sổ cái ${dmI(SC.tu)}–${dmI(SC.den)} chưa có việc nào của ${esc(n)}.</p></section>`;
  const d=ngays.includes(scNgay)?scNgay:ngays[ngays.length-1];
  const r=scTrong(n,d,d),mau=xemMau(),diem=scDiem(n,d);
  const caCo=[...new Set(r.map(x=>x[1]))].sort();
  const diemCa=caCo.map(c=>`<span class="nx-ca">${SC.ca[c]} ${mucHtml(Math.max(5,Math.min(9.8,Math.round((diem+(scHash(n+d+"c"+c)-.5)*.8)*10)/10)),true)}</span>`).join("");
  const lop=LOP_NX[mucNX(diem)],lux=mau&&LUX_NX.has(lop)?` lux lux-${lop}`:"";
  // đường điểm: tối đa 14 ngày gần nhất có việc
  const dd=ngays.slice(-14),ds0=dd.map(x=>scDiem(n,x)),vs=ds0.map(bacNX),W=300,H=54,px=i=>dd.length<2?W/2:8+i*(W-16)/(dd.length-1),py=v=>H-8-v/11*(H-16);
  const duong=`<svg class="nx-duong" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${vs.map((v,i)=>px(i)+","+py(v)).join(" ")}" fill="none" stroke="${lux?"var(--lx)":"var(--accent)"}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>${vs.map((v,i)=>`<circle cx="${px(i)}" cy="${py(v)}" r="${dd[i]===d?4:2.6}" fill="${mauNX(ds0[i])}"${dd[i]===d?' stroke="var(--fg)" stroke-width="1.2"':""}/>`).join("")}</svg>`;
  const chon=`<div class="nx-ngay">${dd.map((x,i)=>`<button data-scngay="${x}" aria-pressed="${x===d}"><small>${thuI(x)}</small>${dmI(x).slice(0,2)}</button>`).join("")}</div>`;
  const k=Math.floor(scHash(n+"#"+d)*NX_MAU.length),hay=[NX_MAU[k],NX_MAU[(k+2)%NX_MAU.length]];
  const can=r.filter(x=>x[4]!==1).sort((a,b)=>a[4]-b[4]).slice(0,2);
  const sau=x=>{const m=x[8].find(y=>SC_SAU[y]);return m?SC_SAU[m]:"Nêu chỗ cụ thể (ô, tay, phách) thay vì nhận xét chung.";};
  // soi lại: lỗi của ngày làm trước đó, hôm nay còn lặp không (từ sổ cái thật)
  const iTruoc=ngays.indexOf(d)-1,truoc=iTruoc>=0?scTrong(n,ngays[iTruoc],ngays[iTruoc]).filter(x=>x[4]!==1):[];
  const maTruoc=[...new Set(truoc.flatMap(x=>x[8].length?x[8]:["_"]))];
  const lap=maTruoc.filter(m=>r.some(x=>x[4]!==1&&(m==="_"?!x[8].length:x[8].includes(m))));
  const soi=truoc.length?`<div class="nx-soi"><span class="muted">Soi lại ${scNgayTxt(ngays[iTruoc])}:</span> ${maTruoc.map(m=>`<span class="${lap.includes(m)?"lap":"het"}">${m==="_"?"bị nhắc":SC_MA[m]||m} ${lap.includes(m)?"· còn lặp":"· hôm nay không lặp ✓"}</span>`).join("")}</div>`:"";
  const nhanMau='<span class="pill" style="background:var(--warn-bg);color:var(--warn-fg)">Mẫu, chưa có dữ liệu thật</span>';
  return `<section class="card board nx${lux}" aria-label="Nhận xét theo ngày">
    <div class="board-head"><h2>Nhận xét theo ngày</h2>${scToi()}</div>
    ${chon}
    ${mau?`<h3 class="nx-h">Mức ${nhanMau}</h3>
    <div class="nx-diem"><div>${mucHtml(diem)}<span>${scNgayTxt(d)}</span></div><span class="nx-cas">${diemCa}</span></div>
    ${duong}
    <h3 class="nx-h hay">Nên phát huy ${nhanMau}</h3>
    ${hay.map(([t,ten,q,v])=>`<div class="nx-m"><span class="nx-tt">${t} · ${ten}</span><q>${q}</q><span class="muted">${v}</span></div>`).join("")}`:""}
    <h3 class="nx-h can">Cần xem lại · ${scNgayTxt(d)}</h3>
    ${can.length?can.map(x=>`<div class="nx-m">${x[9]?`<q>${esc(x[9].length>150?x[9].slice(0,150)+"…":x[9])}</q>`:""}<span class="muted">${esc(x[7])}</span>${mau?`<span class="nx-sau"><b>Lần sau:</b> ${sau(x)} <span class="muted">(câu mẫu)</span></span>`:""}</div>`).join(""):`<p class="muted" style="margin:0">Ngày này không có việc bị loại hay bị nhắc. ${r.length} việc đều đạt.</p>`}
    ${soi}
    ${mau?`<p class="note">Giáo viên không thấy các phần có nhãn mẫu. "Cần xem lại" lấy từ sổ cái thật.</p>`:""}
  </section>`;
}
function scThangLich(i){const d=ngayI(i),y=d.getUTCFullYear(),mo=d.getUTCMonth(),I=(yy,mm,dd)=>Math.round((Date.UTC(yy,mm,dd)-NGAY_DAU)/864e5);
  return {tu:I(y,mo,1),den:I(y,mo+1,0),ten:"Tháng "+(mo+1)+(y!==new Date().getFullYear()?"/"+y:"")};}
function theSoCai(n){
  if(!SC)return `<section class="card board sc"><div class="board-head"><h2>Sổ cái</h2></div><p class="muted" style="margin:0">Chưa có sổ cái.</p></section>`;
  const m=scMoc==null?SC.den:Math.max(SC.tu,Math.min(SC.den,scMoc));
  const tl=scThangLich(m); // 19/12 BÍ THƯ: tháng của sổ cái cắt theo lịch (01 → cuối tháng) như thẻ Xuất sổ cái, không theo tuần của sheet
  const [kTu,kDen]=scKhung==="ngay"?[m,m]:scKhung==="tuan"?[Math.floor(m/7)*7,Math.floor(m/7)*7+6]:[tl.tu,tl.den];
  const tu=Math.max(kTu,SC.tu),den=Math.min(kDen,SC.den); // chỉ đếm những ngày sổ cái đã có
  const r=scTrong(n,tu,den);
  const nhan=scKhung==="ngay"?scNgayTxt(m):scKhung==="tuan"?"Tuần "+tenTuan(Math.floor(m/7)):tl.ten;
  const buoc=scKhung==="ngay"?1:7,lui=kTu>SC.tu,toi=kDen<SC.den;
  const moLui=scKhung==="thang"?kTu-1:m-buoc,moToi=scKhung==="thang"?kDen+1:m+buoc;
  const khung=`<div class="sc-khung"><div class="seg sm" role="group" aria-label="Khung thời gian sổ cái">${[["ngay","Ngày"],["tuan","Tuần"],["thang","Tháng"]].map(([k,t])=>`<button data-sck="${k}" aria-pressed="${scKhung===k}">${t}</button>`).join("")}</div>
    <div class="sc-di"><button data-scdi="${moLui}" ${lui?"":"disabled"} aria-label="Trước">‹</button><b class="num">${nhan}</b><button data-scdi="${Math.min(SC.den,moToi)}" ${toi?"":"disabled"} aria-label="Sau">›</button></div></div>
    ${tu>kTu||den<kDen?`<p class="muted" style="margin:0 0 8px">Sổ cái hiện có ${dmI(SC.tu)}–${dmI(SC.den)}, số dưới đây tính ${tu===den?dmI(tu):dmI(tu)+"–"+dmI(den)}.</p>`:""}`;
  const dat=r.filter(x=>x[4]),loai=r.filter(x=>!x[4]),nhac=r.filter(x=>x[4]===2);
  const wu=r.reduce((s,x)=>s+x[3],0),soCa=new Set(r.map(x=>x[0]*5+x[1])).size;
  let wuSheet=0;if(tu<=den)for(let i=tu;i<=den;i++)(KQN[n]?.[i]||[]).forEach(c=>wuSheet+=c.wu);
  const lech=Math.round((wuSheet-wu)*100)/100;
  const theoLoai=SC.loai.map((t,i)=>{const a=r.filter(x=>x[2]===i);return a.length?`<tr><td>${t}</td><td>${a.length}</td><td>${a.filter(x=>x[4]).length}</td><td>${so2(a.reduce((s,x)=>s+x[3],0))}</td></tr>`:"";}).join("");
  const can=r.filter(x=>x[4]!==1).sort((a,b)=>b[0]-a[0]||a[4]-b[4]);
  const ngays=[...new Set(r.map(x=>x[0]))].sort((a,b)=>b-a);
  const theoNgay=ngays.map(d=>{const a=r.filter(x=>x[0]===d),l=a.filter(x=>!x[4]).length;
    return `<details class="sc-ng"${ngays.length===1?" open":""}><summary><span>${scNgayTxt(d)}</span><span class="muted">${a.length} việc · ${so2(a.reduce((s,x)=>s+x[3],0))} WU${l?` · <span class="sc-st s0">${l} bị loại</span>`:""}</span></summary>
      ${[...new Set(a.map(x=>x[1]))].sort().map(c=>{const b=a.filter(x=>x[1]===c);return `<div class="sc-ca"><b>${SC.ca[c]}</b><span class="muted">${b.length} việc · ${so2(b.reduce((s,x)=>s+x[3],0))} WU</span></div>
        ${b.map(x=>`<div class="sc-d"><span class="muted num">${(x[6]||"").split(/[–-]/)[0]}</span><span>${SC.loai[x[2]]}${x[5]?` · <span class="sc-hv">${esc(x[5])}</span>`:""}</span><span class="num${x[4]===0?" sc-st s0":x[4]===2?" sc-st s2":""}">${x[4]===0?"0":so2(x[3])}</span></div>`).join("")}`;}).join("")}</details>`;}).join("");
  return `<section class="card board sc" aria-label="Sổ cái">
    <div class="board-head"><h2>${BAN_GV||role==="gv"?"Sổ cái":"Sổ cái · "+esc(n)}</h2>${scToi()}</div>
    ${khung}
    ${r.length?`<div class="sc-so"><div><b>${so(r.length)}</b><span>việc</span></div><div><b>${soCa}</b><span>ca</span></div><div><b class="ok">${so(dat.length)}</b><span>đạt WU</span></div><div><b class="${loai.length?"loai":""}">${loai.length}</b><span>bị loại</span></div></div>
    <div class="sc-wu"><span>WU sổ cái <b class="num">${so2(wu)}</b></span><span>WU tính lương <b class="num">${so2(wuSheet)}</b></span><span class="${Math.abs(lech)<.01?"ok":"lech"}">${Math.abs(lech)<.01?"Khớp ✓":(lech>0?"Sheet nhiều hơn ":"Sheet ít hơn ")+so2(Math.abs(lech))}</span></div>
    <table class="sc-loai"><thead><tr><th>Loại việc</th><th>Việc</th><th>Đạt</th><th>WU</th></tr></thead><tbody>${theoLoai}</tbody></table>
    <div class="seg sc-seg" role="group" aria-label="Xem"><button data-scloc="loai" aria-pressed="${scLoc==="loai"}">Bị loại & nhắc · ${can.length}</button><button data-scloc="ngay" aria-pressed="${scLoc==="ngay"}">Từng ngày</button></div>
    ${scLoc==="loai"?(can.length?can.map(x=>scVan(x)).join(""):'<p class="muted" style="margin:0">Không có việc bị loại hay bị nhắc trong khoảng này.</p>'):theoNgay}
    <p class="note">${nhac.length?`${nhac.length} việc "đạt, kèm nhắc" vẫn được tính WU. `:""}Nguồn: ${SC.nguon}. Thắc mắc dòng nào thì báo quản lý.</p>`
    :`<p class="muted" style="margin:0">Không có việc nào trong ${scKhung==="ngay"?"ngày":scKhung==="tuan"?"tuần":"tháng"} này.</p>`}
  </section>`;
}
/*XUAT_SO_CAI*/
// 30/11 thầy: QUẢN LÝ xuất sổ cái CẢ TEAM theo khoảng ngày tự chọn, lưu file Excel hoặc PDF. Chỉ vai quản lý thấy.
// Bộ gửi GV (lam-ban-gui-gv-that.py, lam-ban-cho-gv.py) cắt bỏ cả khối này. Chạy hoàn toàn trên máy, không cần mạng:
// Excel tự đóng gói (.xlsx = zip các file XML), PDF dùng In / Lưu PDF của trình duyệt như phiếu lương.
const XS={tu:null,den:null,gv:"",kieu:"xlsx"};
const xsP2=v=>String(v).padStart(2,"0");
const xsI=(y,m,d)=>Math.round((Date.UTC(y,m,d)-NGAY_DAU)/864e5);
function xsNhanh(k){const n=new Date(),y=n.getFullYear(),m=n.getMonth(),t=xsI(y,m,n.getDate());
  if(k==="tuan"){const a=t-(((t%7)+7)%7);return [a,a+6];} // tuần lịch T2–CN
  if(k==="truoc")return [xsI(y,m-1,1),xsI(y,m,0)];
  return [xsI(y,m,1),xsI(y,m+1,0)];}
if(XS.tu==null)[XS.tu,XS.den]=xsNhanh("thang");
const dmyI=i=>dmI(i)+"/"+ngayI(i).getUTCFullYear();
const xsTenGV=()=>SC?Object.keys(SC.gv).sort((a,b)=>((NAMES.indexOf(a)+1)||999)-((NAMES.indexOf(b)+1)||999)||a.localeCompare(b,"vi")):[];
const xsKQ=st=>st===0?"Không đạt":st===2?"Đạt, kèm nhắc":"Đạt";
const xsMa=m=>m.map(x=>SC_MA[x]||x).join(", ");
const xsLam=v=>Math.round(v*100)/100;
function xsTong(a){return {viec:a.length,dat:a.filter(o=>o.x[4]).length,nhac:a.filter(o=>o.x[4]===2).length,khong:a.filter(o=>!o.x[4]).length,
  wu:xsLam(a.reduce((s,o)=>s+o.x[3],0)),ca:new Set(a.map(o=>o.n+"|"+(o.x[0]*5+o.x[1]))).size,ngay:new Set(a.map(o=>o.x[0])).size};}
function xsDuLieu(){
  const ten=xsTenGV(),ds=XS.gv&&ten.includes(XS.gv)?[XS.gv]:ten,r=[];
  ds.forEach(n=>scTrong(n,XS.tu,XS.den).forEach(x=>r.push({n,x})));
  r.sort((a,b)=>a.x[0]-b.x[0]||ten.indexOf(a.n)-ten.indexOf(b.n)||a.x[1]-b.x[1]||String(a.x[6]).localeCompare(String(b.x[6])));
  const theoGV=ds.map(n=>({ten:n,...xsTong(r.filter(o=>o.n===n))})).filter(g=>g.viec);
  const theoLoai=SC.loai.map((t,i)=>({ten:t,...xsTong(r.filter(o=>o.x[2]===i))})).filter(g=>g.viec);
  return {r,tong:xsTong(r),theoGV,theoLoai,khong:r.filter(o=>!o.x[4]),nhanGV:XS.gv&&ten.includes(XS.gv)?XS.gv:`Cả team (${theoGV.length} GV)`,
    khoang:`${dmyI(XS.tu)} – ${dmyI(XS.den)}`,luc:(()=>{const d=new Date();return `${xsP2(d.getHours())}:${xsP2(d.getMinutes())} ngày ${xsP2(d.getDate())}/${xsP2(d.getMonth()+1)}/${d.getFullYear()}`;})()};
}
const xsKhongDau=s=>String(s).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/đ/g,"d").replace(/Đ/g,"D").replace(/[^A-Za-z0-9 _-]/g,"").replace(/\s+/g," ").trim();
const xsTenFile=()=>`So cai ${XS.gv?xsKhongDau(XS.gv):"ca team"} ${dmI(XS.tu).replace("/","-")} den ${dmI(XS.den).replace("/","-")}-${ngayI(XS.den).getUTCFullYear()}`;
function theXuatSC(){
  if(!SC||role!=="ql"||BAN_GV||!QUAN_LY.length)return "";
  const ten=xsTenGV(),D=xsDuLieu(),t=D.tong;
  const nut=[["tuan","Tuần này"],["thang","Tháng này"],["truoc","Tháng trước"]].map(([k,nh])=>{const [a,b]=xsNhanh(k);return `<button data-xs-nhanh="${k}" aria-pressed="${XS.tu===a&&XS.den===b}">${nh}</button>`;}).join("");
  const ngoai=XS.tu<SC.tu||XS.den>SC.den;
  return `<section class="card board xs" aria-label="Xuất sổ cái cả team">
    <div class="board-head"><h2>Xuất sổ cái cả team</h2></div>
    <div class="xs-hang"><div class="seg sm" role="group" aria-label="Chọn nhanh">${nut}</div></div>
    <div class="xs-hang"><label>Từ ${oNhapNgay("xs-tu",XS.tu)}</label><label>đến ${oNhapNgay("xs-den",XS.den)}</label></div>
    <div class="xs-hang"><select id="xs-gv" aria-label="Giáo viên"><option value="">Cả team</option>${ten.map(n=>`<option ${n===XS.gv?"selected":""}>${esc(n)}</option>`).join("")}</select>
      <div class="seg sm" role="group" aria-label="Loại file"><button data-xs-kieu="xlsx" aria-pressed="${XS.kieu==="xlsx"}">Excel</button><button data-xs-kieu="pdf" aria-pressed="${XS.kieu==="pdf"}">PDF</button></div></div>
    <div class="xs-cuoi"><span class="muted">${t.viec?`${so(t.viec)} việc · ${so2(t.wu)} WU${t.khong?` · <span class="xs-loai">${t.khong} không đạt</span>`:""}`:"Khoảng này chưa có việc nào"}</span>
      <button class="btn pri sm" data-xs-tai="1" ${t.viec?"":"disabled"}>${XS.kieu==="pdf"?"Xuất PDF":"Tải Excel"}</button></div>
    ${ngoai?`<p class="note">Sổ cái hiện có ${dmI(SC.tu)}–${dmI(SC.den)}.</p>`:""}
  </section>`;
}
// ---- Excel: tự đóng gói .xlsx (không cần thư viện, chạy ngoại tuyến) ----
const XS_CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const xsCrc=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=XS_CRC[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
function xsZip(files,type){const enc=new TextEncoder(),phan=[],muc=[];let off=0;
  for(const f of files){const ten=enc.encode(f[0]),d=enc.encode(f[1]),crc=xsCrc(d);
    const h=new DataView(new ArrayBuffer(30));[[0,0x04034b50,4],[4,20,2],[6,0x0800,2],[8,0,2],[10,0,2],[12,0x21,2],[14,crc,4],[18,d.length,4],[22,d.length,4],[26,ten.length,2],[28,0,2]].forEach(([o,v,n])=>n===4?h.setUint32(o,v,true):h.setUint16(o,v,true));
    const c=new DataView(new ArrayBuffer(46));[[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x0800,2],[10,0,2],[12,0,2],[14,0x21,2],[16,crc,4],[20,d.length,4],[24,d.length,4],[28,ten.length,2],[30,0,2],[32,0,2],[34,0,2],[36,0,2],[38,0,4],[42,off,4]].forEach(([o,v,n])=>n===4?c.setUint32(o,v,true):c.setUint16(o,v,true));
    phan.push(new Uint8Array(h.buffer),ten,d);muc.push(new Uint8Array(c.buffer),ten);off+=30+ten.length+d.length;}
  const dai=muc.reduce((s,x)=>s+x.length,0),e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,dai,true);e.setUint32(16,off,true);
  return new Blob([...phan,...muc,new Uint8Array(e.buffer)],{type});}
const xsX=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g,"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const xsCot=i=>{let s="";i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;};
// Kiểu ô: 0 thường · 1 đầu bảng · 2 số 0,00 · 3 chữ đậm · 4 số 0,00 đậm · 5 chữ xuống dòng · 6 tiêu đề · 7 số nguyên · 8 số nguyên đậm · 9 phần trăm
function xsSheet(sh){
  const hang=sh.hang.map((r,ri)=>`<row r="${ri+1}">${r.map((o,ci)=>{if(o==null||o==="")return "";const [v,s]=Array.isArray(o)?o:[o,typeof o==="number"?(Number.isInteger(o)?7:2):0];
    const ref=xsCot(ci)+(ri+1),st=s?` s="${s}"`:"";return typeof v==="number"?`<c r="${ref}"${st}><v>${v}</v></c>`:`<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${xsX(v)}</t></is></c>`;}).join("")}</row>`).join("");
  const dau=sh.dau;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"${sh.chon?' tabSelected="1"':""}>${dau?`<pane ySplit="${dau}" topLeftCell="A${dau+1}" activePane="bottomLeft" state="frozen"/>`:""}</sheetView></sheetViews><cols>${sh.rong.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${hang}</sheetData>${sh.loc?`<autoFilter ref="${sh.loc}"/>`:""}</worksheet>`;}
function xsExcel(D){
  const H=a=>a.map(x=>[x,1]),t=D.tong,pt=(a,b)=>b?[Math.round(a/b*1000)/1000,9]:"";
  const tq={ten:"Tổng quan",rong:[24,46],chon:1,hang:[[["SỔ CÁI CẢ TEAM",6]],[],
    ["Khoảng thời gian",D.khoang],["Giáo viên",D.nhanGV],["Tổng WU",[t.wu,4]],["Số việc",[t.viec,8]],
    ["Đạt",[t.dat,7]],...(t.nhac?[["  trong đó đạt, kèm nhắc",[t.nhac,7]]]:[]),["Không đạt",[t.khong,7]],["Tỷ lệ đạt",pt(t.dat,t.viec)],[],
    ["Nguồn",SC.nguon],["Sổ cái hiện có",`${dmyI(SC.tu)} – ${dmyI(SC.den)}`],["Xuất lúc",D.luc],[],
    [["Việc Không đạt có WU = 0. Việc đạt, kèm nhắc vẫn tính WU.",5]]]};
  const bang=(ten,cot1,ds)=>({ten,rong:[26,10,10,12,12,12,10,10],dau:1,
    hang:[H([cot1,"Số việc","Đạt","Kèm nhắc","Không đạt","WU","Tỷ lệ đạt",...(cot1==="Giáo viên"?["Số ca"]:[])]),
      ...ds.map(g=>[g.ten,g.viec,g.dat,g.nhac,g.khong,[g.wu,2],pt(g.dat,g.viec),...(cot1==="Giáo viên"?[g.ca]:[])]),
      [["Tổng",3],[t.viec,8],[t.dat,8],[t.nhac,8],[t.khong,8],[t.wu,4],pt(t.dat,t.viec),...(cot1==="Giáo viên"?[[t.ca,8]]:[])]]});
  const kd={ten:"Không đạt",rong:[11,16,8,12,22,20,56,22,60],dau:1,loc:`A1:I${D.khong.length+1}`,
    hang:[H(["Ngày","Giáo viên","Ca","Giờ","Học viên","Loại việc","Lý do","Mã lỗi","Lời GV"]),
      ...D.khong.map(({n,x})=>[dmyI(x[0]),n,SC.ca[x[1]],x[6]||"",x[5]||"",SC.loai[x[2]],[x[7]||"",5],xsMa(x[8]),[x[9]||"",5]])]};
  const ct={ten:"Chi tiết",rong:[7,11,6,16,8,12,22,20,8,14,22,56,50],dau:1,loc:`A1:M${D.r.length+1}`,
    hang:[H(["STT","Ngày","Thứ","Giáo viên","Ca","Giờ","Học viên","Loại việc","WU","Kết quả","Mã lỗi","Ghi chú người chấm","Lời GV"]),
      ...D.r.map(({n,x},i)=>[i+1,dmyI(x[0]),thuI(x[0]),n,SC.ca[x[1]],x[6]||"",x[5]||"",SC.loai[x[2]],[x[3],2],xsKQ(x[4]),xsMa(x[8]),x[7]||"",x[9]||""])]};
  const ds=[tq,bang("Theo GV","Giáo viên",D.theoGV),bang("Theo loại việc","Loại việc",D.theoLoai),kd,ct];
  const ws=ds.map((s,i)=>[`xl/worksheets/sheet${i+1}.xml`,xsSheet(s)]);
  const loc=ds.map((s,i)=>s.loc?`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${s.ten}'!$${s.loc.replace(":",":$").replace(/([A-Z]+)(\d+)/g,"$1$$$2")}</definedName>`:"").join("");
  return xsZip([
    ["[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${ds.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${ds.map((s,i)=>`<sheet name="${xsX(s.ten)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets>${loc?`<definedNames>${loc}</definedNames>`:""}</workbook>`],
    ["xl/_rels/workbook.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${ds.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}<Relationship Id="rId${ds.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3EFE9"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...ws],"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
function xsTai(blob,ten){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=ten;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},5000);}
// ---- PDF: trang in giấy trắng, In / Lưu PDF (giống Xuất phiếu cả đội) ----
function xsBaoHTML(D){
  const t=D.tong,pt=(a,b)=>b?(Math.round(a/b*1000)/10).toLocaleString("vi-VN")+"%":"–";
  const bang=(cot1,ds,coCa)=>`<div class="bang-cuon"><table><thead><tr><th>${cot1}</th><th class="s">Số việc</th><th class="s">Đạt</th><th class="s">Kèm nhắc</th><th class="s">Không đạt</th><th class="s">WU</th><th class="s">Tỷ lệ đạt</th>${coCa?'<th class="s">Số ca</th>':""}</tr></thead><tbody>
    ${ds.map(g=>`<tr><td>${esc(g.ten)}</td><td class="s">${so(g.viec)}</td><td class="s">${so(g.dat)}</td><td class="s">${g.nhac||""}</td><td class="s${g.khong?" kd":""}">${g.khong||""}</td><td class="s">${so2(g.wu)}</td><td class="s">${pt(g.dat,g.viec)}</td>${coCa?`<td class="s">${g.ca}</td>`:""}</tr>`).join("")}
    <tr class="tong"><td>Tổng</td><td class="s">${so(t.viec)}</td><td class="s">${so(t.dat)}</td><td class="s">${t.nhac||""}</td><td class="s">${t.khong||""}</td><td class="s">${so2(t.wu)}</td><td class="s">${pt(t.dat,t.viec)}</td>${coCa?`<td class="s">${t.ca}</td>`:""}</tr></tbody></table></div>`;
  const kd=D.khong.length?`<div class="bang-cuon"><table><thead><tr><th>Ngày</th><th>Giáo viên</th><th>Ca · giờ</th><th>Học viên</th><th>Loại việc</th><th>Lý do</th></tr></thead><tbody>
    ${D.khong.map(({n,x})=>`<tr><td>${dmI(x[0])}</td><td>${esc(n)}</td><td>${SC.ca[x[1]]}${x[6]?" "+esc(x[6]):""}</td><td>${esc(x[5]||"")}</td><td>${SC.loai[x[2]]}</td><td class="ly">${esc(x[7]||"")}${x[8].length?`<div class="loi">Mã lỗi: ${esc(xsMa(x[8]))}</div>`:""}</td></tr>`).join("")}</tbody></table></div>`:'<p class="ly">Không có việc nào Không đạt trong khoảng này.</p>';
  const ct=`<div class="bang-cuon"><table class="ct"><thead><tr><th class="s">#</th><th>Ngày</th><th>Giáo viên</th><th>Ca · giờ</th><th>Học viên</th><th>Loại việc</th><th>Kết quả</th><th class="s">WU</th></tr></thead><tbody>
    ${D.r.map(({n,x},i)=>`<tr><td class="s">${i+1}</td><td>${thuI(x[0])} ${dmI(x[0])}</td><td>${esc(n)}</td><td>${SC.ca[x[1]]}${x[6]?" "+esc(x[6]):""}</td><td>${esc(x[5]||"")}</td><td>${SC.loai[x[2]]}</td><td class="${x[4]===0?"kd":x[4]===2?"nh":""}">${xsKQ(x[4])}</td><td class="s">${so2(x[3])}</td></tr>`).join("")}</tbody></table></div>`;
  return `<article class="scx-bao"><h1>Sổ cái ${XS.gv?esc(D.nhanGV):"cả team"}</h1><p class="scx-phu">${D.khoang} · ${esc(D.nhanGV)}</p>
    <div class="scx-so"><div><b>${so2(t.wu)}</b><span>Tổng WU</span></div><div><b>${so(t.viec)}</b><span>Số việc</span></div><div><b>${so(t.dat)}</b><span>Đạt${t.nhac?` (${t.nhac} kèm nhắc)`:""}</span></div><div class="${t.khong?"khong":""}"><b>${t.khong}</b><span>Không đạt</span></div></div>
    <h2>Theo giáo viên</h2>${bang("Giáo viên",D.theoGV,true)}
    <h2>Theo loại việc</h2>${bang("Loại việc",D.theoLoai,false)}
    <h2>Không đạt · ${D.khong.length} việc</h2>${kd}
    <h2>Chi tiết từng việc · ${so(t.viec)} việc</h2>${ct}
    <div class="scx-cuoi">Xuất từ web Đăng ký ca lúc ${D.luc}. Nguồn: ${esc(SC.nguon)}, sổ cái hiện có ${dmyI(SC.tu)} – ${dmyI(SC.den)}. Việc Không đạt có WU = 0; việc đạt, kèm nhắc vẫn tính WU.</div></article>`;
}
function xsXuat(nut){
  if(!SC||role!=="ql"||BAN_GV)return;
  const D=xsDuLieu();if(!D.r.length)return;
  if(XS.kieu==="xlsx"){xsTai(xsExcel(D),xsTenFile()+".xlsx");toast(`Đã tải ${xsTenFile()}.xlsx (${so(D.r.length)} việc).`);return;}
  dongPhieu();phieuMo=nut||null;
  const lop=document.createElement("div");lop.id="phieu-lop";lop.setAttribute("role","dialog");lop.setAttribute("aria-modal","true");lop.setAttribute("aria-label","Sổ cái cả team");
  lop.innerHTML=`<div class="phieu-nut" style="max-width:1060px"><span class="l"><b>Sổ cái ${XS.gv?esc(XS.gv):"cả team"} · ${D.khoang}</b>Bấm In / Lưu PDF, chọn "Lưu dưới dạng PDF" để lưu file về máy.</span><button class="btn" data-pin="1">In / Lưu PDF</button><button class="btn ghost" data-pdong="1">Đóng</button></div>${xsBaoHTML(D)}`;
  document.body.appendChild(lop);document.body.classList.add("in-phieu");
  phieuTitle=document.title;document.title=xsTenFile();
  lop.addEventListener("click",e=>{if(e.target.closest("[data-pin]"))window.print();else if(e.target.closest("[data-pdong]")||e.target===lop)dongPhieu();});
  lop.querySelector("[data-pin]").focus();
}
appOn("click",e=>{
  const n=e.target.closest("[data-xs-nhanh]");if(n){[XS.tu,XS.den]=xsNhanh(n.dataset.xsNhanh);render();return;}
  const k=e.target.closest("[data-xs-kieu]");if(k){XS.kieu=k.dataset.xsKieu;render();return;}
  const t=e.target.closest("[data-xs-tai]");if(t&&!t.disabled)xsXuat(t);});
appOn("change",e=>{const id=e.target.id;
  if(id==="xs-tu"||id==="xs-den"){const v=iTuChu(e.target.value);if(v==null)return;if(id==="xs-tu"){XS.tu=v;if(XS.den<v)XS.den=v;}else{XS.den=v;if(XS.tu>v)XS.tu=v;}render();}
  else if(id==="xs-gv"){XS.gv=e.target.value;render();}});
/*HET_XUAT_SO_CAI*/
/*NHAP_SO_CAI*/
// 17/12 thầy: Quản lý nhập file Excel sổ cái audit KQ WU hàng ngày ngay trên web (gộp theo ngày hoặc thay toàn bộ).
const NS={cheDo:"gop",files:[],xem:null,dang:false,loi:"",kq:"",xoaIdx:-1,keo:false,lsMo:false}; // lsMo: giữ mục Lịch sử mở qua mỗi lần vẽ lại (trước bấm Xoá là mục đóng lại, giấu nút xác nhận)
function nsBytesToB64(buf){
  const u=new Uint8Array(buf);let bin="";const CHUNK=0x8000;
  for(let i=0;i<u.length;i+=CHUNK)bin+=String.fromCharCode.apply(null,u.subarray(i,i+CHUNK));
  return btoa(bin);
}
async function nsDocFiles(fileList){
  const ds=[...fileList||[]].filter(f=>f&&/\.xlsx$/i.test(f.name));
  if(!ds.length){NS.loi="Chỉ nhận file Excel đuôi .xlsx (vd SO_CAI_FINAL_WU_*.xlsx).";render();return;}
  if(ds.length>31){NS.loi="Tối đa 31 file mỗi lần nhập.";render();return;}
  NS.dang=true;NS.loi="";NS.kq="";NS.xem=null;render();
  try{
    NS.files=await Promise.all(ds.map(async f=>({name:f.name,content_b64:nsBytesToB64(await f.arrayBuffer())})));
  }catch{
    NS.dang=false;NS.loi="Không đọc được file Excel vừa chọn.";render();return;
  }
  await nsXemTruoc();
}
async function nsXemTruoc(){
  if(!NS.files.length)return;
  NS.dang=true;NS.loi="";render();
  const r=await H.goi("/ca/so-cai/xem-truoc",{files:NS.files,cheDo:NS.cheDo});
  NS.dang=false;
  if(!r||!r.ok){NS.xem=null;NS.loi="Chưa nhận file này, chưa nhập gì. Lý do (dòng nào sai) hiện ở thông báo vừa bật lên.";render();return;}
  NS.xem=r;NS.loi="";render();
}
async function nsXacNhan(){
  if(!NS.files.length||NS.dang)return;
  NS.dang=true;NS.loi="";render();
  const r=await H.goi("/ca/so-cai/nhap",{files:NS.files,cheDo:NS.cheDo});
  NS.dang=false;
  if(!r||!r.ok){render();return;}
  NS.kq=`Đã nhập ${r.daNhapNgay} · ${so(r.soViec)} việc · ${so2(r.tongWu)} WU.`;
  NS.files=[];NS.xem=null;NS.xoaIdx=-1;
  toast(NS.kq);
  H.lamMoi();
  render();
}
async function nsXoaNgay(ngays){
  if(!ngays||!ngays.length||NS.dang)return;
  NS.dang=true;NS.loi="";render();
  const r=await H.goi("/ca/so-cai/xoa-ngay",{ngays});
  NS.dang=false;NS.xoaIdx=-1;
  if(!r||!r.ok){render();return;}
  NS.kq=""; // Uỷ ban lượt 28: xoá xong thì tắt dòng "Đã nhập…" của lần nhập trước
  toast(`Đã xoá ${so(r.daXoa)} việc khỏi sổ cái.`);
  H.lamMoi();
  render();
}
// 19/12 BÍ THƯ (sổ nợ A9): một lượt nhập chỉ còn giữ những ngày chưa bị lượt mới hơn nhập lại (gộp), thay toàn bộ hay xoá.
// Nút Xoá của lượt cũ chỉ xoá các ngày đó, không đụng ngày lượt sau đã ghi đè.
function nsConGiu(ds){
  const daCo=new Set();let thay=false;
  return ds.map(it=>{
    const goc=Array.isArray(it.ngays)?it.ngays:[];
    const con=thay?[]:goc.filter(d=>!daCo.has(d));
    goc.forEach(d=>daCo.add(d));
    if(it.cheDo==="thay")thay=true;
    return con;
  });
}
// Các ngày thật, gom ngày liền nhau: "09/11–14/11, 27/11–18/12".
function nsKhoang(ngays){
  const ds=[...new Set(ngays)].sort((a,b)=>a-b),doan=[];
  ds.forEach(d=>{const c=doan[doan.length-1];if(c&&d===c[1]+1)c[1]=d;else doan.push([d,d]);});
  return doan.map(([a,b])=>a===b?dmI(a):`${dmI(a)}–${dmI(b)}`).join(", ");
}
function theNhapSC(){
  if(role!=="ql"||BAN_GV)return "";
  // Uỷ ban lượt 28: giữa khoảng có ngày chưa nhập thì ghi rõ ngày thiếu
  const scCo=new Set();if(SC)Object.values(SC.gv).forEach(rs=>rs.forEach(r=>scCo.add(r[0])));
  const scThieu=[];if(SC)for(let d=SC.tu;d<=SC.den;d++)if(!scCo.has(d))scThieu.push(d);
  const trang=SC?`<span class="muted sc-toi">Hiện có ${dmI(SC.tu)}–${dmI(SC.den)}${scThieu.length?` · <b class="ns-thieu">thiếu ${esc(nsKhoang(scThieu))}</b>`:""}</span>`:'<span class="muted sc-toi">Chưa có sổ cái</span>';
  const modeSeg=`<div class="xs-hang"><div class="seg sm" role="group" aria-label="Cách nhập sổ cái"><button data-ns-mode="gop" aria-pressed="${NS.cheDo==="gop"}" title="Chỉ thay đúng các ngày có trong file mới, giữ nguyên mọi ngày khác">Gộp theo ngày</button><button data-ns-mode="thay" aria-pressed="${NS.cheDo==="thay"}" title="Xoá sổ cái cũ và thay hoàn toàn bằng file mới">Thay toàn bộ</button></div></div>`;
  const drop=`<label class="ns-drop${NS.keo?" on":""}" id="ns-drop" for="ns-file">
    <input type="file" id="ns-file" accept=".xlsx" multiple hidden ${NS.dang?"disabled":""}>
    <b>${NS.dang?"Đang đọc file Excel…":"Chọn hoặc kéo thả Excel sổ cái (.xlsx)"}</b>
    <span class="muted">Hỗ trợ nhập 1 ngày hoặc nhiều file SO_CAI_FINAL_WU_*.xlsx cùng lúc</span>
  </label>`;
  let xemHtml="";
  if(NS.xem){
    const x=NS.xem;
    const chips=[
      x.ngayMoi&&x.ngayMoi.length?`<span class="ns-tag moi">+ Mới: ${esc(x.ngayMoi.join(", "))}</span>`:"",
      x.ngayGhiDe&&x.ngayGhiDe.length?`<span class="ns-tag de">Ghi đè: ${esc(x.ngayGhiDe.join(", "))}</span>`:"",
    ].filter(Boolean).join("");
    const cb=(x.canhBao||[]).length?`<ul class="ns-cb">${x.canhBao.map(t=>`<li>${esc(t)}</li>`).join("")}</ul>`:"";
    const bang=(x.theoGv||[]).length?`<details class="ns-gv"><summary>Chi tiết theo GV (${x.theoGv.length} người)</summary><table class="sc-loai"><thead><tr><th>GV</th><th>Việc</th><th>Đạt</th><th>Kèm nhắc</th><th>K.đạt</th><th>WU</th></tr></thead><tbody>${x.theoGv.map(g=>`<tr><td>${esc(g.ten)}</td><td>${g.viec}</td><td>${g.dat-g.nhac}</td><td>${g.nhac||"–"}</td><td class="${g.khong?"ns-kd":""}">${g.khong||"–"}</td><td>${so2(g.wu)}</td></tr>`).join("")}</tbody></table></details>`:"";
    xemHtml=`<div class="ns-xem">
      <div class="ns-xem-dau"><b>${x.files.length} file · ${x.soNgay} ngày: ${esc(x.ngayTxt||(x.soNgay===1?x.ngayTu:`${x.ngayTu} – ${x.ngayDen}`))}</b>${chips?`<div class="ns-tags">${chips}</div>`:""}</div>
      <div class="sc-so ns-so"><div><b>${so(x.soViec)}</b><span>việc</span></div><div><b class="ok">${so(x.soDat-x.soNhac)}</b><span>đạt</span></div><div><b>${so(x.soNhac)}</b><span>kèm nhắc</span></div><div><b class="${x.soKhong?"loai":""}">${x.soKhong}</b><span>k.đạt</span></div><div><b>${so2(x.tongWu)}</b><span>WU</span></div></div>
      ${cb}${bang}
      <div class="xs-cuoi"><button class="btn ghost sm" data-ns-huy="1" ${NS.dang?"disabled":""}>Huỷ</button><button class="btn ${NS.cheDo==="thay"?"danger":"pri"} sm" data-ns-luu="1" ${NS.dang?"disabled":""}>${NS.dang?"Đang lưu…":NS.cheDo==="thay"?"Xác nhận thay toàn bộ":"Xác nhận nhập"}</button></div>
    </div>`;
  }
  const lsDs=SC&&Array.isArray(SC.lichSu)?SC.lichSu:[],conGiu=nsConGiu(lsDs);
  const ls=lsDs.length?`<details class="ns-ls"${NS.lsMo||NS.xoaIdx>=0?" open":""}><summary>Lịch sử nhập gần đây (${lsDs.length})</summary><div class="ns-ls-list">${lsDs.slice(0,10).map((it,idx)=>{
    const laXoa=it.cheDo==="xoa",goc=Array.isArray(it.ngays)?it.ngays:[],con=conGiu[idx],mat=goc.filter(d=>!con.includes(d));
    const nutXoa=!laXoa&&con.length
      ?(NS.xoaIdx===idx?`<button class="ns-xoa-xn" data-ns-xoa-ok="${idx}" ${NS.dang?"disabled":""}>Xoá ${esc(nsKhoang(con))}?</button><button class="ns-xoa-huy" data-ns-xoa-huy="1">Quay lại</button>`:`<button class="ns-xoa" data-ns-xoa="${idx}" title="Xoá khỏi sổ cái các ngày lượt này còn giữ (${esc(nsKhoang(con))})">Xoá</button>`)
      :"";
    const tenFile=it.files&&it.files.length?(it.files.length===1?esc(it.files[0]):`${it.files.length} file`):"";
    const ghiDe=!laXoa&&mat.length?`<div class="muted">${con.length?"":"Không còn ngày nào: "}lần sau đã thay hoặc xoá ${esc(nsKhoang(mat))}</div>`:"";
    return `<div class="ns-ls-item"><div><b>${esc(goc.length?nsKhoang(goc):it.ngayTxt||"")}</b> <span class="muted">· ${laXoa?`xoá ${so(Math.abs(it.soViec||0))} việc`:`${so(it.soViec||0)} việc · ${so2(it.tongWu||0)} WU`}</span><div class="muted">${esc(it.luc||"")} · ${esc(it.ai||"")}${tenFile?` · ${tenFile}`:""}</div>${ghiDe}</div><div class="ns-ls-act">${nutXoa}</div></div>`;
  }).join("")}</div></details>`:"";
  return `<section class="card board xs ns" aria-label="Nhập sổ cái audit WU">
    <div class="board-head"><h2>Nhập sổ cái audit WU</h2>${trang}</div>
    ${modeSeg}
    ${drop}
    ${NS.loi?`<p class="ns-loi" role="alert">${esc(NS.loi)}</p>`:""}
    ${NS.kq&&!NS.xem?`<p class="ns-ok" role="status">${esc(NS.kq)}</p>`:""}
    ${xemHtml}
    ${ls}
  </section>`;
}
appOn("click",e=>{
  // Uỷ ban lượt 28: gập Lịch sử thì huỷ luôn hộp "Xoá …?" (trước gập rồi bấm chỗ khác là mục tự mở lại, hộp vẫn chờ)
  const lsS=e.target.closest(".ns-ls > summary");if(lsS){e.preventDefault();NS.lsMo=!lsS.parentElement.open;if(!NS.lsMo)NS.xoaIdx=-1;render();return;}
  const m=e.target.closest("[data-ns-mode]");if(m){const v=m.dataset.nsMode;if(v!==NS.cheDo){NS.cheDo=v;if(NS.files.length)nsXemTruoc();else render();}return;}
  if(e.target.closest("[data-ns-huy]")){NS.files=[];NS.xem=null;NS.loi="";render();return;}
  if(e.target.closest("[data-ns-luu]")){nsXacNhan();return;}
  const x=e.target.closest("[data-ns-xoa]");if(x){NS.xoaIdx=Number(x.dataset.nsXoa);render();return;}
  if(e.target.closest("[data-ns-xoa-huy]")){NS.xoaIdx=-1;render();return;}
  const xok=e.target.closest("[data-ns-xoa-ok]");if(xok){const con=nsConGiu(SC?.lichSu||[])[Number(xok.dataset.nsXoaOk)]||[];if(con.length)nsXoaNgay(con);return;}
});
// Uỷ ban lượt 28: Esc hoặc bấm ra ngoài thì đóng hộp "Xoá …?"
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&NS.xoaIdx>=0&&!NS.dang){NS.xoaIdx=-1;render();}});
document.addEventListener("click",e=>{if(NS.xoaIdx>=0&&!NS.dang&&!(e.target.closest&&e.target.closest(".ns-xoa,.ns-xoa-xn,.ns-xoa-huy,.ns-ls > summary"))){NS.xoaIdx=-1;render();}});
appOn("change",e=>{
  if(e.target&&e.target.id==="ns-file"&&e.target.files&&e.target.files.length){
    const fs=e.target.files;
    nsDocFiles(fs);
    e.target.value="";
  }
});
appOn("dragover",e=>{
  const z=e.target.closest&&e.target.closest("#ns-drop");if(!z)return;
  e.preventDefault();if(!NS.keo){NS.keo=true;z.classList.add("on");}
});
appOn("dragleave",e=>{
  const z=e.target.closest&&e.target.closest("#ns-drop");if(!z)return;
  if(NS.keo&&!z.contains(e.relatedTarget)){NS.keo=false;z.classList.remove("on");}
});
appOn("drop",e=>{
  const z=e.target.closest&&e.target.closest("#ns-drop");if(!z)return;
  e.preventDefault();NS.keo=false;z.classList.remove("on");
  if(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files.length)nsDocFiles(e.dataTransfer.files);
});
/*HET_NHAP_SO_CAI*/
function cotPhai(me){
  if(me)return `<aside class="kq-phai">${theNhanXet(me)}${theSoCai(me)}</aside>`;
  const ds=NAMES.filter(n=>scCua(n).length);const n=ds.includes(scAi)?scAi:ds[0];
  const ns=typeof theNhapSC==="function"?theNhapSC():"";
  const xs=typeof theXuatSC==="function"?theXuatSC():""; // quản lý: xuất sổ cái cả team (bộ gửi GV không có)
  if(!SC||!n)return `<aside class="kq-phai">${ns}${xs}${theSoCai(NAMES[0])}</aside>`;
  return `<aside class="kq-phai">${ns}${xs}<section class="card board sc-chon"><label class="muted">Xem nhận xét và sổ cái của <select id="sc-ai">${ds.map(x=>`<option ${x===n?"selected":""}>${esc(x)}</option>`).join("")}</select></label></section>${theNhanXet(n)}${theSoCai(n)}</aside>`;
}
function renderKQ(me){
  const R={};NAMES.forEach(n=>R[n]=kqKhoang(n,kqTu,kqDen));
  const ds=NAMES.filter(n=>R[n].gio>0);
  const top=f=>{const m=Math.max(...ds.map(f));return m>0?ds.filter(n=>f(n)===m):[];}; // đồng hạng → tất cả
  const huy={};const gan=(n,t)=>{(huy[n]=huy[n]||[]).push(t);};
  // Nhãn cạnh tên tính giống Ghi nhận tuần (thầy chốt 28/11): trọn 1 tuần → lấy đúng người của giaiTuan; khoảng khác → WU/giờ chỉ tính ngày đã đủ WU.
  const tronTuan=kqTu%7===0&&kqDen===kqTu+6,gT=tronTuan?giaiTuan(kqTu/7):null;
  const wgB=n=>gT?gT.st[n].wg:wgXong(n,kqTu,kqDen);
  const dau3={};if(ds.length){
    if(gT){dau3.wu=gT.wu?gT.wu.ds.map(x=>x.ai):[];dau3.wg=gT.hs?gT.hs.ds.map(x=>x.ai):[];dau3.gio=gT.gioDs;}
    else{dau3.wu=top(n=>R[n].wu);dau3.wg=top(wgB);dau3.gio=top(n=>R[n].gio);}
    dau3.wu.forEach(n=>gan(n,"wu"));dau3.wg.forEach(n=>gan(n,"hs"));dau3.gio.forEach(n=>gan(n,"gio"));}
  // Chi phí GV (chỉ quản lý thấy): cùng công thức phiếu lương = ROUND((a+b)×cấp bậc + c + e − d), giống "Thu nhập tạm tính" GV thấy.
  // Đối chiếu sheet: (a) = cột PA, (b) = PF, (a+b) = PI, tổng đội từng tuần ở dòng 19 (+38 mỗi tuần).
  const cp=n=>{const k=R[n];return Math.round(abNhan(n,k,kqTu,kqDen)+k.giaiChot+k.giaiTam+k.thuongPH-k.tru);};
  const sortF={gio:n=>R[n].gio,wu:n=>R[n].wu,wg:wgB,cp}[kqSort]||(n=>R[n].wu);
  const xep=[...ds].sort((a,b)=>sortF(b)-sortF(a)),phQL=!me&&role==="ql"&&kqKieu==="thang";
  const GN_COT={wu:"wu",wg:"hs",gio:"gio"};
  const th=(k,t)=>`<th><button data-sort="${k}" aria-pressed="${kqSort===k}"><i class="dot" data-gn="${GN_COT[k]}"></i>${t}${kqSort===k?" ↓":""}</button></th>`;
  const o=(n,c,v)=>`<td${(dau3[c]||[]).includes(n)?` class="dau" data-gn="${GN_COT[c]}"`:""}>${v}</td>`;
  const bang=`<section class="card board" aria-label="Kết quả cả đội">
    <div class="board-head"><h2>Kết quả cả đội</h2><span class="muted num">${nhanKhoang()}</span>${phQL&&ds.length?`<button class="btn sm xuat-ca" data-phieu="ca" title="Mở phiếu lương của ${ds.length} giáo viên có giờ làm, in / lưu thành 1 file PDF">Xuất phiếu cả đội (${ds.length})</button><button class="btn sm ghost" data-phieu-rieng="1" ${PH_RIENG.dang?"disabled":""} title="Máy lưu phiếu của từng giáo viên thành file PDF riêng vào 1 thư mục">${PH_RIENG.dang?`Đang lưu ${ds.length} phiếu…`:"Mỗi GV 1 file"}</button>`:""}</div>
    ${phQL&&PH_RIENG.kq?`<p class="ph-kq${PH_RIENG.kq.loi?" loi":""}" role="status">${esc(PH_RIENG.kq.loi||`Đã lưu ${PH_RIENG.kq.so} file PDF vào thư mục ${PH_RIENG.kq.thuMuc}, máy đã mở thư mục.${PH_RIENG.kq.hong?` Chưa lưu được: ${PH_RIENG.kq.hong}.`:""}`)}</p>`:""}
    ${ds.length?`<div style="overflow-x:auto"><table class="board-t"><thead><tr><th>#</th><th>Giáo viên</th>${th("wu","WU")}${th("wg","WU/giờ")}${th("gio","Giờ")}${me?"":`<th><button data-sort="cp" aria-pressed="${kqSort==="cp"}">Thu nhập${kqSort==="cp"?" ↓":""}</button></th>`}${phQL?"<th><span class=\"sr\">Phiếu lương</span></th>":""}</tr></thead>
    <tbody>${xep.map((n,i)=>`<tr class="${n===me?"me":""}"><td>${i+1}</td><td><span class="ten-ava">${ava(n,22,me)}${tenHien(n,me)}</span>${(huy[n]||[]).map(x=>`<span class="badge vm" data-gn="${x}">${VUONG_MIEN}${tenNgan(x)}</span>`).join("")}</td>${o(n,"wu",so(R[n].wu))}${o(n,"wg",wgB(n)?so2(wgB(n)):"–")}${o(n,"gio",R[n].gio)}${me?"":`<td class="cp">${tien(cp(n))}</td>`}${phQL?`<td><button class="lk-phieu" data-phieu="${esc(n)}" title="Phiếu lương ${thangCua(kqTu).ten.toLowerCase()} của ${esc(n)}">Phiếu</button></td>`:""}</tr>`).join("")}</tbody></table></div><p class="note" style="margin:8px 0 0">WU/giờ chỉ tính ngày đã nhập đủ WU, giống Ghi nhận tuần.</p>`:'<p class="muted" style="margin:0">Không ai có giờ làm trong khoảng này.</p>'}
  </section>`;
  const dau=`<section class="card board khoang-c" aria-label="Chọn khoảng thời gian">${chonKhoang(me)}</section>`;
  const giaiCard=theGiai(R,me,R[me||NAMES[0]]);
  if(!me){app.innerHTML=`<div class="solo kq2"><div class="kq-trai">${dau}${theChiPhi(R,cp)}${giaiCard}${bang}</div>${cotPhai(null)}</div>`;return;}
  const k=R[me],motTuan=kqTu%7===0&&kqDen===kqTu+6;
  // ghi nhận tuần này so với lần trước
  const gNay=giaiTuan(TUAN_CHAY),dangGiu=GIAI.filter(([g])=>laDau(gNay[g],me)).map(([g])=>({k:g,tien:gNay[g].ds.find(x=>x.ai===me).tien}));
  if(kqVuaMo){const cu=GIU.doc(me);matNgoi=cu.filter(x=>!dangGiu.some(y=>y.k===x.k));GIU.ghi(me,dangGiu);}
  let bac="";
  if(k.gio&&motTuan&&kqTu/7<TUAN_CHAY){const t=thuongTuan(me,kqTu/7),b=bacCua(t.wg),next=BAC[b+1];
    const pct=next?Math.max(4,Math.min(100,(t.wg-BAC[b][0])/(next[0]-BAC[b][0])*100)):100;
    bac=`<div class="bac-l"><span>WU/giờ cả tuần: Bậc ${b+1} · <b>${tien(t.dg)}/giờ</b> <span class="muted">(dùng tính thưởng giờ)</span></span><span class="muted">${next?`Còn ${so2(next[0]-t.wg)} WU/giờ lên bậc ${b+2} (${tien(next[2])}/giờ)`:"Bậc cao nhất"}</span></div><div class="bac-bar"><span style="width:${pct}%"></span></div>`;}
  else if(k.gio)bac=`<p class="note" style="margin:0">Mỗi ca tính đơn giá theo WU/giờ của chính ca đó. Thưởng giờ tính theo WU/giờ cả tuần${k.tuanCho.length?`, tuần này ${CHOT_TXT(TUAN_CHAY)}`:""}.</p>`;
  const tong=Math.round(abNhan(me,k,kqTu,kqDen)+k.giaiChot+k.giaiTam+k.thuongPH-k.tru); // = ROUND((a+b)*k+c+e-d) của phiếu lương
  const chip=k.giai.map((g,i)=>`<span class="giai${g.chot?"":" tam"}" data-gn="${g.k}" data-giai="${i}" data-tien="${Math.round(g.tien)}"><span>${tenGiai(g.k)}<small> · tuần ${tenTuan(g.w)} · ${g.chot?"đã chốt":"tạm tính"}</small></span><b>+${tien(g.tien)}</b></span>`).join("");
  const mat=matNgoi.length?`<div class="mat-ngoi" role="status">Tuần này đã có người cao hơn ở ${matNgoi.map(x=>tenGiai(x.k)).join(" và ")}. Khoản ${matNgoi.map(x=>tien(x.tien)).join(" + ")} tạm thời không cộng vào. Nếu hết Chủ Nhật ${dmI(TUAN_CHAY*7+6)} lại cao nhất thì khoản này được cộng lại.</div>`:"";
  const cuaToi=`<section class="card board" aria-label="Kết quả của tôi">
    <div class="board-head"><h2>Kết quả của ${esc(me)}</h2><span class="muted num">${nhanKhoang()}</span>${(()=>{const c=capKy(me,kqDen);return `<span class="cap-goc" title="${c?`Cấp bậc tính lương kỳ ${thangTxt(kyCua(kqDen))} · từ tháng ${thangTxt(c.tu)} · hệ số x${so(CAP_BAC[c.cap])}`:"Quản lý chưa xếp cấp bậc"}">${nhanCap(c&&c.cap)}</span>`;})()}</div>
    <div class="kq-big"><div><b>${so(k.wu)}</b><span>WU</span></div><div><b class="vang">${wgB(me)?so2(wgB(me)):"–"}</b><span>WU/giờ</span></div><div><b>${k.gio}</b><span>giờ</span></div></div>
    ${k.gio?bac:'<p class="muted" style="margin:0">Không có giờ làm trong khoảng này.</p>'}
    ${(()=>{const t=thieuWU(me,kqTu,Math.min(kqDen,HOM_NAY_I-1));return t?`<div class="mat-ngoi" style="background:var(--warn-bg);color:var(--warn-fg)">Có ${t} ca đã làm nhưng quản lý chưa nhập WU (dấu ! trên sheet). Lương các ca này chưa tính.</div>`:"";})()}
    ${chip||mat?`<div class="giai-ds">${chip}</div>${mat}`:""}
    ${k.phat.length?`<div class="ph-gv"><span>Phát hiện vi phạm · ${k.phat.length} lần</span><b>+${tien(k.thuongPH)}</b></div>`:""}
    ${k.vp.length?`<div class="vp-gv" role="note"><div class="vp-gv-dau"><b>Vi phạm</b><span class="vp-tru">${k.tru?"−"+tien(k.tru):"Nhắc nhở"}</span></div>${k.vp.map(x=>{const q=nqCua(x.ma)||{ten:x.ma};return `<div class="vp-gv-dong"><span>${thuI(x.ngay)} ${dmI(x.ngay)} · ${q.ten}<br><span class="muted">${x.lan[0].toUpperCase()+x.lan.slice(1)}${x.ghi?` · ${esc(x.ghi)}`:""}</span></span><span>${x.tien?"−"+tien(x.tien):"Nhắc nhở"}</span></div>`;}).join("")}</div>`:""}
    <div class="tn"><span class="l">Thu nhập tạm tính<small>Chỉ người này và quản lý thấy${k.giaiTam?" · có thưởng ghi nhận tạm tính, chưa chốt":""}</small></span><b id="tn-tong" data-tong="${tong}">${tien(tong)}</b>
      <details><summary>Xem cách tính</summary>${cachTinh(me,k)}</details>${kqKieu==="thang"?`<button class="btn sm xuat" data-phieu="1" title="Xem và in / lưu PDF phiếu lương ${thangCua(kqTu).ten.toLowerCase()}">Xuất phiếu lương</button>`:""}</div>
  </section>`;
  app.innerHTML=`<div class="solo kq2"><div class="kq-trai">${dau}${cuaToi}${giaiCard}${bang}</div>${cotPhai(me)}</div>`;
  if(kqVuaMo){kqVuaMo=false;const lost=matNgoi.reduce((s,x)=>s+x.tien,0),truoc=kqTongTruoc;matNgoi=[];setTimeout(()=>hieuUngTien(lost,truoc),60);}
  kqTongTruoc=tong;
}
// ---- 29/11 thầy: XUẤT PHIẾU LƯƠNG. Nút chỉ hiện khi GV xem thu nhập theo THÁNG. Phiếu theo đúng mẫu tab PHIẾU LƯƠNG của sheet:
// đầu phiếu (công ty, bộ phận, tên, cấp bậc, kỳ, tổng) · bảng từng ngày (a) · thưởng giờ theo tuần (b) · thu nhập khác (c) · khấu trừ (d)
// · TỔNG = làm tròn((a+b)×k + c − d). (c) gồm thưởng ghi nhận tuần + thưởng phát hiện vi phạm (cộng thẳng, không nhân cấp bậc), giống "Thu nhập tạm tính".
// 29/11 thầy: KHÔNG có kế toán lập phiếu, máy tự lập giùm GV → không ghi "Phòng kế toán" ở đâu cả. BHXH / thuế, cấn trừ khác giữ dòng 0đ như sheet.
// Tháng chưa xong hoặc còn khoản chưa chốt: đóng dấu TẠM TÍNH. Có số phiếu, số tiền bằng chữ, chỗ GV ký xác nhận.
// Xuất = In / Lưu PDF của trình duyệt (tên file lấy theo tiêu đề trang).
const CONG_TY=["Công ty TNHH Giáo Dục Kim Lân Music","MST: 0316297332"];
// Số tiền bằng chữ (kiểu hoá đơn): 3.968.000 → "Ba triệu chín trăm sáu mươi tám nghìn đồng"
function tienChu(n){
  n=Math.round(n);if(!n)return "Không đồng";
  const S=["không","một","hai","ba","bốn","năm","sáu","bảy","tám","chín"],DV=["","nghìn","triệu","tỷ"];
  const ba=(x,du)=>{const tr=Math.floor(x/100),ch=Math.floor(x%100/10),dv=x%10,r=[];
    if(du||tr)r.push(S[tr],"trăm");
    if(ch>1){r.push(S[ch],"mươi");if(dv===1)r.push("mốt");else if(dv===5)r.push("lăm");else if(dv)r.push(S[dv]);}
    else if(ch===1){r.push("mười");if(dv===5)r.push("lăm");else if(dv)r.push(S[dv]);}
    else if(dv){if(du||tr)r.push("linh");r.push(S[dv]);}
    return r;};
  let a=Math.abs(n),nh=[],i=0;while(a>0){nh.push([a%1000,i]);a=Math.floor(a/1000);i++;}
  const ra=[];nh.reverse().forEach(([x,j],k)=>{if(!x)return;ra.push(...ba(x,k>0),DV[j]);});
  const s=(n<0?"âm ":"")+ra.filter(Boolean).join(" ");return s.charAt(0).toUpperCase()+s.slice(1)+" đồng";
}
const maPhieu=(me,nam,thg)=>`PL-${nam}${String(thg).padStart(2,"0")}-${String(me).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/đ/gi,"D").replace(/[^A-Za-z0-9]/g,"").toUpperCase()}`;
function phieuHTML(me){
  const t=thangCua(kqTu),k=kqKhoang(me,t.tu,t.den),kyK=kyThang(t),cbx=capTai(me,kyK),cap=cbx?cbx.cap:"Junior",hs=CAP_BAC[cap];
  const nam=+kyK.slice(0,4),kyTxt=`${t.ten}/${nam}`,thieu=thieuWU(me,t.tu,Math.min(t.den,HOM_NAY_I-1));
  const tam=HOM_NAY_I<=t.den||k.tuanCho.length>0||k.giaiTam>0||thieu>0;
  const ngay=[];for(let i=t.tu;i<=t.den;i++){const chua=i>=HOM_NAY_I,g=gioNgay(me,i),u=wuNgay(me,i),l=luongNgay(me,i),th=KQN[me][i].some(x=>x.gio>0&&!(x.wu>0));
    ngay.push(`<tr class="${chua||!g?"mo":""}"><td>${thuI(i)} ${dmI(i)}</td><td>${chua?"–":g||"–"}</td><td>${chua||!g?"–":so(Math.round(u*10)/10)}${th?' <span class="chu">!</span>':""}</td><td>${g&&!chua?so2(u/g):"–"}</td><td>${g&&!chua?tien(l/g):"–"}</td><td>${g&&!chua?tien(l):"–"}</td></tr>`);}
  const tuan=[];for(let w=Math.floor(t.tu/7);w<=Math.floor(t.den/7);w++){if(w*7+6<t.tu||w*7+6>t.den)continue;
    if(xongTuan(w)){const x=thuongTuan(me,w);tuan.push(`<tr${x.gioThuong?"":' class="mo"'}><td>CN ${dmI(w*7+6)} <span class="ghi">tuần ${tenTuan(w)}</span></td><td>${so(Math.round(x.gioThuong*10)/10)}</td><td>${x.gio?so2(x.wg):"–"}</td><td>${tien(x.dg)}</td><td>${tien(x.tien)}</td></tr>`);}
    else tuan.push(`<tr class="mo"><td>CN ${dmI(w*7+6)} <span class="ghi">tuần ${tenTuan(w)}</span></td><td colspan="3" class="p-nd"><span class="chu">Chờ chốt</span> · tính khi hết Chủ Nhật ${dmI(w*7+6)}</td><td>–</td></tr>`);}
  const c=[...k.giai.map(g=>[`Thưởng ghi nhận · ${tenGiai(g.k)} · tuần ${tenTuan(g.w)}`,g.chot?"":"tạm tính",g.tien]),
    ...k.phat.map(x=>[`Thưởng phát hiện vi phạm · ${dmI(x.ngay)} · ${(nqCua(x.ma)||{ten:x.ma}).ten}`,"",x.tien/2])];
  const tc=c.reduce((s,x)=>s+x[2],0),a=k.luong,b=k.thuong,d=k.tru,tong=Math.round((a+b)*hs+tc-d);
  const vpGhi=k.vp.map(x=>`${dmI(x.ngay)} ${(nqCua(x.ma)||{ten:x.ma}).ten}${x.tien?" −"+tien(x.tien):" (nhắc nhở)"}`).join(" · ");
  const p2=v=>String(v).padStart(2,"0"),nd=new Date(),homNay=`${p2(nd.getDate())}/${p2(nd.getMonth()+1)}/${nd.getFullYear()}`; // ngày lập phiếu = hôm nay thật (sheet: TODAY())
  const soPhieu=maPhieu(me,nam,+kyK.slice(5));
  return `<article class="phieu" aria-label="Phiếu lương ${esc(me)} ${kyTxt}">
    <div class="p-dau"><div class="p-ct"><b>${CONG_TY[0]}</b>${CONG_TY[1]}</div><h1>PHIẾU LƯƠNG${tam?"<small>Tạm tính · chưa chốt tháng</small>":""}</h1><div class="p-ngay">Số phiếu: <b>${esc(soPhieu)}</b><br>Ngày lập phiếu: <b>${homNay}</b>${tam?'<br><span class="tam">TẠM TÍNH</span>':""}</div></div>
    <div class="p-tt"><span>Bộ phận:</span><b>Phòng đào tạo - GV sửa bài Piano online</b><span></span><span></span>
      <span>Tên GV:</span><b>${esc(me)}</b><span></span><span></span>
      <span>Cấp bậc:</span><b>${cbx?cap:"Chưa xếp (tạm tính Junior)"} · hệ số x${so(hs)}</b><span></span><span></span>
      <span>Kỳ lương:</span><b>${kyTxt} · ${dmI(t.tu)} – ${dmI(t.den)}/${ngayI(t.den).getUTCFullYear()}</b><span>Tổng thu nhập:</span><span class="p-tong">${tien(tong)}</span></div>
    <h2>Thu nhập theo ngày (a)</h2>
    <div class="bang dai"><table><thead><tr><th>Ngày</th><th>Số giờ làm</th><th>Tổng WU</th><th>WU/giờ trung bình</th><th>Đơn giá bình quân</th><th>Thu nhập gốc (a)</th></tr></thead>
      <tbody>${ngay.join("")}<tr class="p-sum"><td>TỔNG (a)</td><td>${k.gio}</td><td>${so(k.wu)}</td><td>${k.gio?so2(k.wg):"–"}</td><td>${k.gio?tien(a/k.gio):"–"}</td><td>${tien(a)}</td></tr></tbody></table></div>
    ${thieu?`<p class="ghi" style="margin:4px 0 0"><span class="chu">!</span> ${thieu} ca đã làm nhưng quản lý chưa nhập WU, lương các ca này chưa tính.</p>`:""}
    <h2>Thưởng giờ theo tuần (b)</h2>
    <div class="bang"><table><thead><tr><th>Tuần kết thúc</th><th>Giờ thưởng</th><th>WU/giờ trung bình</th><th>Đơn giá áp dụng</th><th>Thu nhập thưởng (b)</th></tr></thead>
      <tbody>${tuan.join("")||'<tr class="mo"><td colspan="5" class="p-nd">Không có tuần nào</td></tr>'}<tr class="p-sum"><td>TỔNG (b)</td><td colspan="3"></td><td>${tien(b)}</td></tr></tbody></table></div>
    <h2>Thu nhập khác (c)</h2>
    <div class="bang"><table><thead><tr><th>Nội dung</th><th>Thu nhập khác (c)</th></tr></thead>
      <tbody>${c.map(x=>`<tr><td>${esc(x[0])}${x[1]?` <span class="chu">· ${x[1]}</span>`:""}</td><td>${tien(x[2])}</td></tr>`).join("")||'<tr class="mo"><td>Không có</td><td>0đ</td></tr>'}<tr class="p-sum"><td>TỔNG (c)</td><td>${tien(tc)}</td></tr></tbody></table></div>
    <h2>Khấu trừ (d)</h2>
    <div class="bang"><table><thead><tr><th>Nội dung</th><th>Khấu trừ (d)</th></tr></thead>
      <tbody><tr class="mo"><td>Nghĩa vụ BHXH / Thuế TNCN</td><td>0đ</td></tr>
      <tr${d?"":' class="mo"'}><td>Vi phạm${vpGhi?`<span class="ghi">${esc(vpGhi)}</span>`:""}</td><td>${d?"−"+tien(d):"0đ"}</td></tr>
      <tr class="mo"><td>Cấn trừ khác</td><td>0đ</td></tr><tr class="p-sum"><td>TỔNG (d)</td><td>${d?"−"+tien(d):"0đ"}</td></tr></tbody></table></div>
    <div class="p-khoi">
    <div class="p-cuoi"><div><b>TỔNG THU NHẬP</b><span class="chu-so">Bằng chữ: ${tienChu(tong)}</span></div><span class="tong">${tien(tong)}</span>
      <div class="cach">Cách tính: <b>(a + b) × k + c − d</b>, k là hệ số cấp bậc (${cbx?cap:"Junior"}: k = ${so(hs)})<br>= (${tien(a)} + ${tien(b)}) × ${so(hs)} + ${tien(tc)} − ${tien(d)}, làm tròn tới đồng</div></div>
    <p class="p-nhac">* Quý Thầy Cô vui lòng kiểm tra kỹ từng mục trong phiếu lương trước khi ký xác nhận.</p>
    <div class="p-chan"><div class="ky">Người lập phiếu<i>(ký, ghi rõ họ tên)</i><b>Thầy Minh</b></div><div class="ky">Giáo viên xác nhận<i>(ký, ghi rõ họ tên)</i><b>${esc(me)}</b></div></div>
    <div class="p-luu">Xuất từ web Đăng ký ca lúc ${p2(nd.getHours())}:${p2(nd.getMinutes())} ngày ${homNay}, số liệu ${CA_T?`từ sheet Đăng ký ca, tính tới hết ngày ${dmI(HOM_NAY_I-1)}`:"bản thử"}.${tam?" Phiếu còn tạm tính: số tiền có thể đổi khi quản lý nhập thêm WU hoặc chốt tuần, chốt thưởng.":""}</div>
    </div>
  </article>`;
}
let phieuTitle=null;
// 29/11 thầy: "Mỗi GV 1 file" — web dựng sẵn trang phiếu của từng GV (đúng số trên máy này), nhờ tiện ích Trợ lý chuyển cho máy chủ
// in ra PDF riêng vào copilot/data-private/phieu-luong/<năm-tháng>/. Chỉ để quản lý lưu, không gửi GV (GV tự xuất phiếu của mình).
let TRO_LY_CO=false;const PH_RIENG={dang:false,kq:null};
window.addEventListener("message",e=>{if(e.source!==window||!e.data)return;if(e.data.type==="tro-ly-co")TRO_LY_CO=true;
  if(e.data.type==="phieu-luong-kq"&&e.data.id===PH_RIENG.id){const k=e.data.kq||{loi:"Không có trả lời"};PH_RIENG.dang=false;PH_RIENG.kq=typeof k.loi==="string"?{loi:k.loi}:{so:k.so,thuMuc:k.thuMuc,hong:Array.isArray(k.loi)&&k.loi.length?k.loi.join(", "):""};if(qlTab==="td")render();}});
try{window.postMessage({type:"hoi-tro-ly"},location.origin);}catch(_){}
function trangPhieu(n){const css=[...document.querySelectorAll("style")].map(x=>x.textContent).join("\n");
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Phiếu lương ${esc(n)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap"><style>${css}</style></head><body class="in-phieu"><div id="phieu-lop">${phieuHTML(n)}</div></body></html>`;}
function luuRieng(){
  if(PH_RIENG.dang)return;
  if(!TRO_LY_CO||!/^https?:$/.test(location.protocol)){PH_RIENG.kq={loi:"Nút này cần mở web trên máy có tiện ích Trợ lý và máy chủ Trợ lý đang chạy. Có thể dùng Xuất phiếu cả đội, hoặc bấm Phiếu ở từng dòng."};render();return;}
  const ds=NAMES.filter(n=>kqKhoang(n,kqTu,kqDen).gio>0);if(!ds.length)return;
  const t=thangCua(kqTu),thang=kyThang(t);
  PH_RIENG.dang=true;PH_RIENG.kq=null;PH_RIENG.id="pl"+Date.now();render();
  window.postMessage({type:"phieu-luong",id:PH_RIENG.id,d:{thang,ds:ds.map(n=>({ten:n,html:trangPhieu(n)}))}},location.origin);
  const id=PH_RIENG.id;setTimeout(()=>{if(PH_RIENG.dang&&PH_RIENG.id===id){PH_RIENG.dang=false;PH_RIENG.kq={loi:"Máy chủ Trợ lý chưa trả lời. Kiểm tra máy chủ đang chạy rồi thử lại."};if(qlTab==="td")render();}},180e3);
}
// 29/11 thầy: quản lý xuất phiếu từng GV (nút "Phiếu" ở bảng Kết quả cả đội) hoặc HÀNG LOẠT (nút "Xuất phiếu cả đội"):
// mọi phiếu nằm chung 1 lớp, mỗi GV bắt đầu trang mới → In / Lưu PDF ra 1 file gồm phiếu của cả đội.
let phieuMo=null;
function moPhieu(ds,nut){
  dongPhieu();phieuMo=nut||null;ds=[].concat(ds);const t=thangCua(kqTu),nam=+kyThang(t).slice(0,4),mot=ds.length===1;
  const loiNhan=role==="gv"?"Chỉ người này và quản lý thấy. ":mot?`Phiếu của ${esc(ds[0])}. `:`${ds.length} phiếu, mỗi giáo viên một trang mới. `;
  const lop=document.createElement("div");lop.id="phieu-lop";lop.setAttribute("role","dialog");lop.setAttribute("aria-modal","true");lop.setAttribute("aria-label","Phiếu lương");
  lop.innerHTML=`<div class="phieu-nut"><span class="l"><b>Phiếu lương ${t.ten.toLowerCase()}/${nam}${mot?"":" · cả đội"}</b>${loiNhan}Bấm In / Lưu PDF, chọn "Lưu dưới dạng PDF" để có ${mot?"file":"1 file gồm tất cả phiếu"}.</span><button class="btn" data-pin="1">In / Lưu PDF</button><button class="btn ghost" data-pdong="1">Đóng</button></div>${ds.map(phieuHTML).join("")}`;
  document.body.appendChild(lop);document.body.classList.add("in-phieu");
  phieuTitle=document.title;document.title=`Phieu luong ${mot?ds[0]:"ca doi"} ${t.ten} ${nam}`;
  lop.addEventListener("click",e=>{if(e.target.closest("[data-pin]"))window.print();else if(e.target.closest("[data-pdong]")||e.target===lop)dongPhieu();});
  lop.querySelector("[data-pin]").focus();
}
function dongPhieu(){const l=document.getElementById("phieu-lop");if(!l)return;l.remove();document.body.classList.remove("in-phieu");if(phieuTitle!=null){document.title=phieuTitle;phieuTitle=null;}const n=phieuMo&&document.body.contains(phieuMo)?phieuMo:document.querySelector("[data-phieu]");phieuMo=null;n?.focus();}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.getElementById("phieu-lop"))dongPhieu();});
// Hiệu ứng: số thưởng bay từ ô ghi nhận vào "Thu nhập tạm tính", rồi tổng đếm lên. Có người cao hơn: "−số tiền" rơi ra khỏi tổng.
function hieuUngTien(lost,truoc){
  const tongEl=$("#tn-tong");if(!tongEl)return;const tong=+tongEl.dataset.tong;
  const chips=[...document.querySelectorAll(".giai[data-tien]")];
  const giam=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(giam)return;
  if(!chips.length&&!lost){if(truoc!=null&&truoc!==tong){const t0=Date.now();const b=()=>{if(!tongEl.isConnected)return;const p=Math.min(1,(Date.now()-t0)/500),e=1-Math.pow(1-p,3);tongEl.textContent=tien(truoc+(tong-truoc)*e);if(p<1)setTimeout(b,16);else tongEl.textContent=tien(tong);};b();}return;}
  const dem=(tu,den,ms)=>{const t0=Date.now();const b=()=>{if(!tongEl.isConnected)return;const p=Math.min(1,(Date.now()-t0)/ms),e=1-Math.pow(1-p,3);tongEl.textContent=tien(tu+(den-tu)*e);if(p<1)setTimeout(b,16);else tongEl.textContent=tien(den);};b();};
  setTimeout(()=>{if(tongEl.isConnected)tongEl.textContent=tien(tong);},4000); // chốt chặn: số cuối luôn đúng
  const nay=()=>{tongEl.animate([{transform:"scale(1)"},{transform:"scale(1.12)"},{transform:"scale(1)"}],{duration:380,easing:"ease-out"});};
  if(lost&&!chips.length){tongEl.textContent=tien(tong+lost);const r=tongEl.getBoundingClientRect(),f=document.createElement("div");f.className="bay tru";f.textContent="−"+tien(lost);document.body.appendChild(f);
    f.style.left=r.left+"px";f.style.top=r.top+"px";f.animate([{transform:"translateY(0)",opacity:1},{transform:"translateY(34px)",opacity:0}],{duration:1100,easing:"ease-in",fill:"forwards"});setTimeout(()=>f.remove(),1150);
    setTimeout(()=>dem(tong+lost,tong,700),250);return;}
  const cong=chips.reduce((s,c)=>s+ +c.dataset.tien,0);let hien=tong-cong;
  if(truoc!=null&&truoc!==hien)dem(truoc,hien,420);else tongEl.textContent=tien(hien); // đổi khoảng: đếm từ số cũ sang số mới, rồi tiền ghi nhận bay vào
  const dich=tongEl.getBoundingClientRect();
  chips.forEach((c,i)=>{const r=c.getBoundingClientRect(),f=document.createElement("div");f.className="bay";f.style.color=getComputedStyle(c).color;f.textContent="+"+tien(+c.dataset.tien);document.body.appendChild(f);
    f.style.left=r.left+r.width-f.offsetWidth+"px";f.style.top=r.top+"px";
    const dx=dich.left+dich.width-f.offsetWidth-(r.left+r.width-f.offsetWidth),dy=dich.top-r.top;
    c.animate([{opacity:1},{opacity:.45},{opacity:1}],{duration:900,delay:i*320});
    f.animate([{transform:"translate(0,0) scale(1)",opacity:0},{transform:"translate(0,-14px) scale(1.08)",opacity:1,offset:.22},{transform:`translate(${dx}px,${dy}px) scale(.7)`,opacity:.9}],{duration:900,delay:200+i*320,easing:"cubic-bezier(.55,0,.25,1)",fill:"forwards"});
    setTimeout(()=>{f.remove();const tu=hien;hien+= +c.dataset.tien;dem(tu,hien,450);nay();},1100+i*320);
  });
}
// ---- vẽ (bản gốc: render) ----
// 16/12 Uỷ ban (ô gõ): dữ liệu tuần nạp lại 60–120 giây một lần thì vẽ lại cả trang; ô đang gõ phải giữ con trỏ.
// Chữ đã lưu mỗi lần gõ nên vẽ lại vẫn đúng chữ; chỉ cần đặt lại con trỏ. Đang ghép chữ (bộ gõ tiếng Việt) thì hoãn vẽ tới khi ghép xong.
let ghepDo=false,veHoan=false;
document.addEventListener("compositionstart",()=>{ghepDo=true;},true);
document.addEventListener("compositionend",()=>{ghepDo=false;if(veHoan){veHoan=false;setTimeout(render,0);}},true);
const oGo=a=>a instanceof HTMLTextAreaElement||(a instanceof HTMLInputElement&&/^(text|search|tel|email|url|number|)$/.test(a.type));
function render(){
  const a=document.activeElement,giu=oGo(a)&&a.id?{a,id:a.id,s:a.selectionStart,e:a.selectionEnd,top:a.scrollTop}:null;
  if(giu&&ghepDo){veHoan=true;return;}
  H.doi();
  if(!app)return;
  if(role==="gv"){if(gvTab==="lich")renderLich(ME);else if(gvTab==="kq")renderKQ(ME);}
  else if(qlTab==="lich")renderLich(null);else if(qlTab==="td")renderKQ(null);else if(qlTab==="vp")renderVP();else if(qlTab==="cb")renderCB();
  if(role==="ql"&&qlTab!=="cb"){const nh=cbNhac();if(nh)app.insertAdjacentHTML("afterbegin",nh);}
  if(giu&&!giu.a.isConnected){const b=document.getElementById(giu.id);if(oGo(b)){b.focus({preventScroll:true});const n=b.value.length;try{b.setSelectionRange(Math.min(giu.s??n,n),Math.min(giu.e??n,n));}catch(_){}b.scrollTop=giu.top;}}
}

appOn("click",e=>{
  const tb=e.target.closest(".cb-nhac [data-tab]");if(tb){H.diTab(tb.dataset.tab);return;}
  const dn=e.target.closest("[data-ngay]");if(dn){ngayDoi=+dn.dataset.ngay;render();return;}
  const dd=e.target.closest("[data-day]");if(dd){day=+dd.dataset.day;ngayDoi=null;render();return;}
  const lm=e.target.closest("[data-lich]");if(lm){lichMode=lm.dataset.lich;render();return;}
  const st=e.target.closest("[data-sort]");if(st){kqSort=st.dataset.sort;render();return;}
  const sn=e.target.closest("[data-scngay]");if(sn){scNgay=+sn.dataset.scngay;render();return;}
  const sl=e.target.closest("[data-scloc]");if(sl){scLoc=sl.dataset.scloc;render();return;}
  const sk=e.target.closest("[data-sck]");if(sk){scKhung=sk.dataset.sck;render();return;}
  const sd=e.target.closest("[data-scdi]");if(sd&&!sd.disabled){scMoc=+sd.dataset.scdi;render();return;}
  const ng=e.target.closest("[data-ng]");if(ng){chonNgay(+ng.dataset.ng);kqVuaMo=true;render();return;}
  const ngdi=e.target.closest("[data-ngdi]");if(ngdi){const d=+ngdi.dataset.ngdi;if(kqTu===kqDen)chonNgay(Math.max(0,Math.min(NGAY_CUOI,kqTu+d)));else datTuan(Math.max(0,Math.min(TUAN_CHAY,Math.floor(kqTu/7)+d)));kqVuaMo=true;render();return;}
  const vpn=e.target.closest("[data-vpn]");if(vpn){vpF.n=vpF.n===vpn.dataset.vpn?null:vpn.dataset.vpn;render();return;}
  const vpma=e.target.closest("[data-vpma]");if(vpma){vpF.ma=vpF.ma===vpma.dataset.vpma?null:vpma.dataset.vpma;render();return;}
  if(e.target.closest("#vp-ok")){const q=nqCua(vpF.ma);if(!vpF.n||!q)return;const dk=duKien(vpF.n,q.ma,vpF.ngay),f=vpF;
    VP.push({id:Date.now(),gv:f.n,ma:q.ma,ngay:f.ngay,ghi:f.ghi.trim(),ph:f.ph,ai:laQL,luc:gio()});
    H.goi("/ca/vi-pham",{gv:f.n,ma:q.ma,ngay:f.ngay,ghi:f.ghi.trim(),ph:f.ph}).then(r=>{if(r)toast(`Đã ghi cho ${f.n}: ${cheTai(dk.tien).toLowerCase()}.`);H.lamMoi();});
    vpF={n:null,ma:null,ngay:vpF.ngay,ghi:"",ph:""};render();return;}
  const vpgo=e.target.closest("[data-vpgo]");if(vpgo){const x=VP.find(v=>v.id===+vpgo.dataset.vpgo);if(x){x.go=laQL;
    H.goi("/ca/vi-pham/go",{id:x.id}).then(r=>{if(r)toast("Đã gỡ. Khoản trừ không còn tính.");H.lamMoi();});render();}return;}
  if(e.target.closest("[data-phieu-rieng]")){luuRieng();return;}
  {const ph=e.target.closest("[data-phieu]");if(ph){const v=ph.dataset.phieu;if(role!=="ql")moPhieu(ME,ph);else if(v==="ca"){const ds=NAMES.filter(n=>kqKhoang(n,kqTu,kqDen).gio>0);if(ds.length)moPhieu(ds,ph);}else if(NAMES.includes(v))moPhieu(v,ph);return;}}
  const kh=e.target.closest("[data-kh]");if(kh){datKhoang(kh.dataset.kh);kqVuaMo=true;render();return;}
});
appOn("input",e=>{if(e.target.id==="vp-gc")vpF.ghi=e.target.value;});
appOn("change",e=>{if(e.target.id==="sc-ai"){scAi=e.target.value;scNgay=null;render();return;}if(e.target.id==="vp-ngay"){const v=iTuChu(e.target.value);if(v!=null)vpF.ngay=Math.max(0,Math.min(HOM_NAY_I,v));render();return;}if(e.target.id==="vp-ph"){vpF.ph=e.target.value;render();return;}if(e.target.id==="kq-tu"||e.target.id==="kq-den"){const v=iTuChu(e.target.value);if(v==null)return;const c=x=>Math.max(0,Math.min(SO_NGAY-1,x));
    if(e.target.id==="kq-tu")kqTu=c(v);else kqDen=c(v);if(kqTu>kqDen)[kqTu,kqDen]=[kqDen,kqTu];kqVuaMo=true;render();return;}});
// ---- Hỏi nhanh cho quản lý: gõ lệnh để thêm GV tăng ca, xem ai trực, giờ nào thiếu. Chạy trên máy, không gọi AI. (GV có bản riêng: traLoiGV)
const BOT={mo:false,ls:[],ai:""};
const boDau=x=>String(x||"").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/đ/g,"d").replace(/Đ/g,"D").toLowerCase();
const THU_CHU={hai:0,ba:1,tu:2,nam:3,sau:4,bay:5};
function docThu(k){
  let m=k.match(/(?:^|\s)(?:t|thu)\s?([2-7])(?=\s|$)/);if(m)return +m[1]-2;
  if(/(?:^|\s)cn(?=\s|$)|chu nhat/.test(k))return 6;
  m=k.match(/(?:^|\s)thu (hai|ba|tu|nam|sau|bay)(?=\s|$)/);if(m)return THU_CHU[m[1]];
  m=k.match(/(\d{1,2})\/(\d{1,2})/);if(m){const i=DAYS.findIndex(x=>x[1]===m[1].padStart(2,"0")+"/"+m[2].padStart(2,"0"));if(i>=0)return i;}
  return null;
}
const boThu=k=>k.replace(/(?:^|\s)(?:t|thu)\s?([2-7]|hai|ba|tu|nam|sau|bay)(?=\s|$)/g," ").replace(/(?:^|\s)cn(?=\s|$)|chu nhat/g," ").replace(/\d{1,2}\/\d{1,2}/g," ");
function docGio(k){ // -> {tu, den} giờ đồng hồ, den là giờ kết thúc
  k=boThu(k).replace(/x\s?\d(?:[.,]\d)?/g," ");
  let m=k.match(/(\d{1,2})(?::\d\d|h\d{0,2}|\s?gio)?\s*(?:-|–|den|toi|->)\s*(\d{1,2})/);if(m)return{tu:+m[1],den:+m[2]};
  m=k.match(/(\d{1,2})(?::00|h|\s?gio)(?!\d)/);if(m){const t=k.match(/(\d)\s?(?:tieng|gio dong ho)/);return{tu:+m[1],den:(+m[1]+(t?+t[1]:1))%24};}
  return null;
}
function docHs(k){const m=k.match(/x\s?(1(?:[.,]5)?|2)(?:[.,]0)?(?![\d.,])/);return m?String(+m[1].replace(",",".")):"tu";}
function timGV(k){
  const kk=" "+boThu(k)+" ";
  // Hiểu cả họ tên ("Thành Vinh"), tên ("Vinh" → hỏi lại 2 người) và tên gọi cũ ("Th.Vinh").
  const kieu=t=>new RegExp("\\s"+boDau(t).replace(/\./g,"\\.?\\s?")+"\\s");
  const ra=NAMES.filter(n=>{return [n,n.split(" ").pop(),GOI[n]].filter(Boolean).some(t=>kieu(t).test(kk));});
  return ra.length===1?{n:ra[0]}:ra.length?{mo:ra}:{};
}
function slotTu(tu,den){ // giờ đồng hồ -> các ô liền nhau trong một ngày ca (8h sáng tới 3h rạng sáng)
  const len=((den-tu)+24)%24||24,out=[];
  for(let i=0;i<len;i++){const h=(tu+i)%24,si=SLOTS.findIndex(s=>s.h===h);if(si<0)return null;out.push(si);}
  for(let i=1;i<out.length;i++)if(out[i]!==out[i-1]+1)return null;
  return out;
}
const goiYBot=()=>`<div class="bot-goi">${["thêm Huy T5 20-22h x1.5","ai trực T3 17h","T4 thiếu giờ nào"].map(t=>`<button class="chip" data-hoi="${t}">${t}</button>`).join("")}</div>`;
const chaoBot=()=>`Máy làm được 3 việc, gõ như nói chuyện:<ul><li><b>Thêm GV tăng ca</b> (sau khi chốt): tên + thứ + giờ, thêm hệ số nếu muốn.</li><li><b>Xem ai trực</b> một giờ.</li><li><b>Giờ nào thiếu người</b> trong một ngày hoặc cả tuần.</li></ul>${goiYBot()}`;
function traLoiCa(q){
  const k=boDau(q).replace(/[?!,;]/g," ").replace(/\s+/g," ").trim();
  if(!k||/^(chao|hi|hello|help|giup|huong dan)\b/.test(k))return chaoBot();
  const d=docThu(k),g=docGio(k);
  if(/them|tang ca|bo sung|xep|add|cho .* lam/.test(k)){
    const r=timGV(k);
    if(r.mo)return`Thêm ai: ${r.mo.join(" hay ")}? Gõ lại đúng tên.`;
    if(!r.n)return`Máy chưa thấy tên GV. Ví dụ: <i>thêm Huy T5 20-22h x1.5</i>.`;
    if(d===null)return`Thêm ${r.n} vào thứ mấy? Ví dụ: <i>thêm ${r.n} T5 20-22h</i>.`;
    if(!g)return`Thêm ${r.n} ${DAYS[d][0]} mấy giờ? Ví dụ: <i>20-22h</i>.`;
    const ss=slotTu(g.tu,g.den);
    if(!ss)return`Khung ${g.tu}h–${g.den}h không nằm trong giờ ca (8h sáng tới 3h rạng sáng), hoặc bị đứt quãng.`;
    if(!weekLocked)return`Lịch chưa chốt nên GV vẫn tự đăng ký. Chốt lịch xong máy mới thêm tăng ca được.`;
    const hs=docHs(k),co=ss.filter(si=>gv[r.n].sel.has(key(d,si))).length;
    if(co===ss.length)return`${r.n} đã có đủ các giờ này rồi.`;
    const txt=`${DAYS[d][0]} ${DAYS[d][1]} · ${khoangGio(ss.map(si=>SLOTS[si].h))}`;
    const doPhu=ss.map(si=>`${lbl(SLOTS[si].h)}: ${dem(d,si)}/${CA[SLOTS[si].ci].can}`).join(" · ");
    return`Thêm <b>${r.n}</b> vào <b>${txt}</b>, ${hsTxt(hs)}.${co?` (${co} giờ ${r.n} đã có sẵn, bỏ qua.)`:""}<div class="muted">Hiện tại: ${doPhu}</div><div class="bot-nut-ls"><button class="btn pri sm" data-botok="${r.n}|${d}|${ss[0]}|${ss.length}|${hs}">Thêm vào lịch</button><button class="btn sm" data-botno="1">Quay lại</button></div>`;
  }
  if(/thieu/.test(k)){
    const ngay=d===null?[0,1,2,3,4,5,6]:[d];
    // Gom giờ liền nhau cùng số người còn thiếu thành một đoạn, rồi xếp theo mức: chưa có ai → thiếu nhiều → thiếu ít
    const ds=ngay.map(dd=>{
      const doan=[];SLOTS.forEach((s,si)=>{const n=dem(dd,si),c=CA[s.ci].can;if(n>=c)return;const thieu=c-n,o=n===0?0:thieu,cuoi=doan[doan.length-1];
        if(cuoi&&cuoi.o===o&&cuoi.thieu===thieu&&cuoi.den===si-1)cuoi.den=si;else doan.push({o,thieu,tu:si,den:si});});
      if(!doan.length)return "";
      const muc=[...new Set(doan.map(x=>x.o===0?"0":"t"+x.thieu))].sort((a,b)=>a==="0"?-1:b==="0"?1:b.slice(1)-a.slice(1));
      return `<div class="bt-ngay"><b>${DAYS[dd][0]} ${DAYS[dd][1]}</b>${muc.map(m=>{const ds2=doan.filter(x=>(x.o===0?"0":"t"+x.thieu)===m);
        return `<div class="bt-dong"><span class="bt-nhan ${m==="0"?"trong":""}">${m==="0"?"Chưa có ai":"Thiếu "+m.slice(1)+" người"}</span>${ds2.map(x=>`<span class="vien">${dai(SLOTS[x.tu].h,SLOTS[x.den].h)}</span>`).join("")}</div>`;}).join("")}</div>`;}).join("");
    return ds?`${d===null?"Cả tuần còn thiếu người ở các giờ sau:":"Còn thiếu người ở các giờ sau:"}${ds}`:`${d===null?"Cả tuần":DAYS[d][0]} không thiếu giờ nào.`;
  }
  if(/ai|truc|lam/.test(k)&&d!==null&&g){
    const si=SLOTS.findIndex(s=>s.h===g.tu);if(si<0)return`${g.tu}h không có ca.`;
    const ds=dangTruc(d,si);return`${DAYS[d][0]} ${DAYS[d][1]} · ${lbl(SLOTS[si].h)}: <b>${ds.length}/${CA[SLOTS[si].ci].can}</b> người${ds.length?": "+ds.join(", "):""}.`;
  }
  return`Máy chưa hiểu câu này.${goiYBot()}`;
}
// ---- Hỏi nhanh cho GV (thầy 28/11): hỏi về thu nhập, kết quả, WU/giờ, lịch làm, check trình độ, vi phạm, sổ cái.
// Chỉ trả lời về CHÍNH người đang đăng nhập, lấy đúng số trên các tab. Chạy trên máy, không gọi AI, không gửi dữ liệu đi đâu.
const TT_TXT={chua:"chưa đăng ký",nhap:"đang nháp, chưa gửi",gui:"đã gửi",chot:"đã chốt"};
const goiYGV=()=>`<div class="bot-goi">${["thu nhập tuần này","sao tuần này thấp hơn","ca nào chưa có WU","WU/giờ của mình bậc mấy","lịch tuần sau của mình","mình có lượt check nào","vi phạm của mình","việc nào bị loại"].map(t=>`<button class="chip" data-hoi="${t}">${t}</button>`).join("")}</div>`;
const chaoGV=()=>`Chào ${esc(ME)}. Máy trả lời về số của chính ${esc(ME)}, lấy đúng như trên các tab:<ul><li><b>Thu nhập, kết quả</b>: tuần này, tuần trước, hôm qua, tháng, hoặc một ngày (vd 20/11).</li><li><b>WU/giờ, bậc thưởng</b>, ca chưa có WU, ghi nhận tuần, cấp bậc.</li><li><b>Lịch làm</b>, đổi giờ, lượt <b>check trình độ</b>.</li><li><b>Vi phạm</b> và <b>việc bị loại</b> trong sổ cái.</li></ul>${goiYGV()}`;
const diBot=(tab,nhan)=>`<div class="bot-nut-ls"><button class="btn sm" data-botdi="${tab}">${nhan}</button></div>`;
function khoangHoi(k){
  if(/hom qua/.test(k))return[NGAY_CUOI,NGAY_CUOI,"hôm qua ("+thuI(NGAY_CUOI)+" "+dmI(NGAY_CUOI)+")"];
  const m=k.match(/(\d{1,2})\/(\d{1,2})\b/);if(m){const t=Date.UTC(+m[2]>=11?2026:2027,+m[2]-1,+m[1]),i=Math.round((t-NGAY_DAU)/864e5);if(i>=0&&i<SO_NGAY)return[i,i,thuI(i)+" "+dmI(i)];}
  if(/thang/.test(k)){const t=thangCua(NGAY_CUOI);return[t.tu,t.den,t.ten.toLowerCase()+" ("+dmI(t.tu)+"–"+dmI(t.den)+")"];}
  if(/tuan truoc|tuan roi/.test(k)&&TUAN_CHAY>0)return[(TUAN_CHAY-1)*7,(TUAN_CHAY-1)*7+6,"tuần trước ("+tenTuan(TUAN_CHAY-1)+")"];
  return[TUAN_CHAY*7,TUAN_CHAY*7+6,"tuần này ("+tenTuan(TUAN_CHAY)+")"];
}
const tongTN=(n,k,a,b)=>Math.round(abNhan(n,k,a,b)+k.giaiChot+k.giaiTam+k.thuongPH-k.tru);
function gvThuNhap(k0){
  const [a,b,nhan]=khoangHoi(k0),k=kqKhoang(ME,a,b),t=tongTN(ME,k,a,b),ch=thieuWU(ME,a,Math.min(b,HOM_NAY_I-1));
  const dong=(x,v,dau="")=>v?`<li>${x}: <b>${dau}${tien(v)}</b></li>`:"";
  return `Thu nhập tạm tính ${nhan}: <b>${tien(t)}</b><ul>${dong("Lương theo ca",k.luong)}${dong("Thưởng giờ",k.thuong)}${hsKy(ME,b)!==1?`<li>Nhân hệ số cấp bậc x${so(hsKy(ME,b))}</li>`:""}${dong("Ghi nhận tuần",k.giaiChot+k.giaiTam,"+")}${dong("Phát hiện vi phạm",k.thuongPH,"+")}${dong("Trừ vi phạm",k.tru,"−")}</ul>
    ${k.gio?`${so(k.wu)} WU · ${k.gio} giờ.`:"Khoảng này không có giờ làm."}${k.tuanCho.length?` Thưởng giờ tuần ${k.tuanCho.map(tenTuan).join(", ")} chưa tính, ${CHOT_TXT(k.tuanCho[0])}.`:""}${k.motNgay?" Xem theo ngày chỉ có lương theo ca.":""}${ch?` <b>${ch} ca</b> chưa có WU nên chưa có lương (hỏi "ca nào chưa có WU").`:""}
    <div class="muted">Lương chính thức theo phiếu lương cuối tháng.</div>${diBot("kq","Mở Kết quả")}`;
}
function gvSoSanh(){
  if(TUAN_CHAY<1)return "Chưa có tuần trước để so.";
  const w=TUAN_CHAY,nay=HOM_NAY_I-w*7; // số ngày đã qua của tuần này
  const A=kqKhoang(ME,w*7,w*7+Math.max(0,nay-1)),B=kqKhoang(ME,(w-1)*7,(w-1)*7+Math.max(0,nay-1)),Bf=kqKhoang(ME,(w-1)*7,(w-1)*7+6);
  const ly=[];
  if(A.gio<B.gio)ly.push(`ít giờ hơn: <b>${A.gio}</b> giờ so với ${B.gio} giờ cùng kỳ tuần trước`);
  const wa=A.gio?A.wu/A.gio:0,wb=B.gio?B.wu/B.gio:0;if(wa&&wb&&wa<wb-.05)ly.push(`WU/giờ thấp hơn: <b>${so2(wa)}</b> so với ${so2(wb)}, đơn giá mỗi ca theo WU/giờ nên giảm theo`);
  const ch=thieuWU(ME,w*7,HOM_NAY_I-1);if(ch)ly.push(`<b>${ch} ca</b> chưa có WU nên chưa có lương`);
  if(A.tru)ly.push(`trừ vi phạm <b>−${tien(A.tru)}</b>`);
  ly.push(`tuần này đang chạy nên chưa có <b>thưởng giờ</b> (tuần trước cả tuần là ${tien(Bf.thuong)}), ${CHOT_TXT(w)}`);
  return `So ${nay} ngày đầu tuần này với ${nay} ngày đầu tuần trước: tạm tính <b>${tien(tongTN(ME,A,w*7,w*7+Math.max(0,nay-1)))}</b> so với ${tien(tongTN(ME,B,(w-1)*7,(w-1)*7+Math.max(0,nay-1)))}. Lý do chính:<ul>${ly.map(x=>`<li>${x}</li>`).join("")}</ul>${diBot("kq","Mở Kết quả")}`;
}
function gvChuaWU(){
  const ds=[];for(let i=0;i<HOM_NAY_I;i++)KQN[ME][i].forEach((x,ci)=>{if(x.gio>0&&!(x.wu>0))ds.push(`${thuI(i)} ${dmI(i)} · ${CA[ci].ten} (${x.gio} giờ)`);});
  return ds.length?`Có <b>${ds.length} ca</b> đã làm nhưng quản lý chưa nhập WU (dấu ! trên sheet):<ul>${ds.map(x=>`<li>${x}</li>`).join("")}</ul>Lương các ca này chưa tính, nhập WU xong là tự cộng. Nếu ca nào lâu chưa có thì nhắn quản lý.`:"Mọi ca đã làm đều có WU rồi.";
}
function gvBac(){
  const w=TUAN_CHAY,t=thuongTuan(ME,w),wg=wgEC(ME,w)||t.wg,b=bacCua(wg),nx=BAC[b+1];
  return `WU/giờ tuần này: <b>${so2(wg)}</b> → Bậc ${b+1}, đơn giá <b>${tien(BAC[b][2])}/giờ</b>.${nx?` Còn <b>${so2(nx[0]-wg)}</b> WU/giờ nữa lên bậc ${b+2} (${tien(nx[2])}/giờ).`:" Đây là bậc cao nhất."}
    <div class="muted" style="margin-top:6px">Bảng bậc: ${BAC.map((x,i)=>`${so(x[0])}+ → ${tien(x[2])}`).join(" · ")}. Lương mỗi ca tính theo WU/giờ của chính ca đó; thưởng giờ tính theo WU/giờ cả tuần.</div>`;
}
function gvGhiNhan(){
  const ra=[];[TUAN_CHAY-1,TUAN_CHAY].filter(w=>w>=0).forEach(w=>{const g=giaiTuan(w);const co=[...GIAI.map(([k])=>laDau(g[k],ME)?`${tenGiai(k)} +${tien(g[k].ds.find(x=>x.ai===ME).tien)}`:""),g.gioDs.includes(ME)?"Thời lượng cao nhất":""].filter(Boolean);
    const st=g.st[ME];ra.push(`<li>Tuần ${tenTuan(w)} (${g.chot?"đã chốt":"tạm tính"}): ${co.length?`<b>${co.join(", ")}</b>`:"chưa có ghi nhận"} · ${esc(ME)} ${so(st.wu)} WU, ${so2(st.wg)} WU/giờ, ${st.gio} giờ</li>`);});
  return `Ghi nhận tuần:<ul>${ra.join("")}</ul><div class="muted">Thưởng ghi nhận = WU × WU/giờ × 100đ, cộng thẳng không nhân cấp bậc. Đồng hạng thì chia đều.</div>`;
}
function gvCapBac(){const c=capKy(ME,NGAY_CUOI);return c?`Cấp bậc: <b>${c.cap}</b> (hệ số x${so(CAP_BAC[c.cap])}), tính từ tháng ${thangTxt(c.tu)}. Hệ số nhân vào lương theo ca và thưởng giờ.`:`Quản lý chưa xếp cấp bậc nên đang tạm tính <b>Junior x1,0</b>. Trainee x0,85 · Junior x1,0 · Senior x1,2.`;}
function nhomGio(sis){const ra=[];sis.sort((a,b)=>a-b).forEach(s=>{const l=ra[ra.length-1];if(l&&s===l[1]+1)l[1]=s;else ra.push([s,s]);});return ra.map(([a,b])=>dai(SLOTS[a].h,SLOTS[b].h)).join(", ");}
function gvLich(k){
  const g=gv[ME],tt=weekLocked?"chot":g.tt,ngay=DAYS.map((d,i)=>{const s=[...g.sel].filter(x=>Math.floor(x/100)===i).map(x=>x%100);return s.length?`<li>${d[0]} ${d[1]}: ${nhomGio(s)}</li>`:"";}).join("");
  let t=`Lịch tuần ${DAYS[0][1]}–${DAYS[6][1]} của ${esc(ME)}: <b>${g.sel.size} giờ</b>, ${TT_TXT[tt]||tt}.${ngay?`<ul>${ngay}</ul>`:""}`;
  if(tt==="chot")t+=` Lịch đã chốt. Muốn đổi giờ thì gửi <b>yêu cầu đổi giờ</b> ở tab Đăng ký, quản lý duyệt.${g.yc?" Đang có 1 yêu cầu chờ duyệt.":""}`;
  else t+=` Hạn gửi: <b>${HAN_TXT}</b> (${demTxt().replace(/<\/?b>/g,"")}). Gửi rồi vẫn sửa và gửi lại được tới hạn.`;
  return t+diBot("dk","Mở Đăng ký");
}
function gvCheck(){
  if(!QUYEN[ME].check)return `Chưa được bật quyền <b>Check trình độ</b> nên máy không xếp lượt check. Muốn nhận thì báo quản lý bật ở mục Thẩm quyền.`;
  const ds=[...CHECK].filter(([,v])=>v.n===ME).map(([k,v])=>[Math.floor(k/100),k%100,v.muon]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const theoNgay=DAYS.map((d,i)=>{const s=ds.filter(x=>x[0]===i);const t=s.filter(x=>!x[2]).map(x=>x[1]),m=s.filter(x=>x[2]).map(x=>x[1]);return s.length?`<li>${d[0]} ${d[1]}: ${[t.length?nhomGio(t):"",m.length?nhomGio(m)+" (giờ không ai bật Check trực, mượn sang)":""].filter(Boolean).join(" · ")}</li>`:"";}).join("");
  return `${ds.length?`Tuần ${DAYS[0][1]}–${DAYS[6][1]} có <b>${ds.length} lượt</b> check trình độ:<ul>${theoNgay}</ul>`:"Tuần này máy chưa xếp lượt check nào."}<div class="muted">Máy chỉ xếp cho người đang trực giờ đó và đang bật quyền Check. Trực nhiều giờ thì nhận nhiều lượt hơn theo tỉ lệ. Lịch đổi thì lượt check xếp lại.</div>${diBot("lich","Mở Lịch làm")}`;
}
function gvViPham(){
  const ds=xuLyGV(ME).sort((a,b)=>b.ngay-a.ngay);
  const luat=`<div class="muted" style="margin-top:6px">Luật: mức Nhẹ và Trung bình lần đầu chỉ nhắc nhở, tái phạm cùng mức mới trừ tiền (${tien(MUC.nhe.phat)} / ${tien(MUC.tb.phat)}); mức Nghiêm trọng trừ ${tien(MUC.ng.phat)} ngay. 3 tháng liền không vi phạm thì tính lại từ đầu. GV có quyền giải trình: nhắn quản lý, nếu được gỡ thì khoản trừ mất.</div>`;
  return (ds.length?`Có <b>${ds.length}</b> lần vi phạm đang tính:<ul>${ds.map(x=>{const q=nqCua(x.ma)||{ten:x.ma};return `<li>${thuI(x.ngay)} ${dmI(x.ngay)} · ${q.ten} · ${x.lan}: <b>${x.tien?"−"+tien(x.tien):"nhắc nhở"}</b>${x.ghi?` <span class="muted">(${esc(x.ghi)})</span>`:""}</li>`;}).join("")}</ul>`:"Không có vi phạm nào.")+luat;
}
function gvSoCai(k){
  if(!SC)return "Bản này chưa nạp sổ cái. Bản thật có sổ cái 15–26/11 của Dũng.";
  const r=scCua(ME),l=r.filter(x=>x[4]===0),nh=r.filter(x=>x[4]===2);
  if(!r.length)return `Sổ cái ${dmI(SC.tu)}–${dmI(SC.den)} chưa có việc nào.`;
  const gan=[...l,...(/nhac/.test(k)?nh:[])].sort((a,b)=>b[0]-a[0]).slice(0,3);
  return `Sổ cái ${dmI(SC.tu)}–${dmI(SC.den)}: có <b>${so(r.length)}</b> việc, <b>${l.length}</b> bị loại (không tính WU), ${nh.length} đạt kèm nhắc (vẫn tính WU).${gan.length?`<ul>${gan.map(x=>`<li>${scNgayTxt(x[0])} · ${SC.ca[x[1]]} · ${SC.loai[x[2]]}: ${esc(x[7])}</li>`).join("")}</ul>`:""}${l.length>3?"Xem đủ danh sách ở Kết quả → Sổ cái.":""}${diBot("kq","Mở Sổ cái")}`;
}
function traLoiGV(q){
  const k=boDau(q).replace(/[?!,;]/g," ").replace(/\s+/g," ").trim();
  if(!k||/^(chao|hi|hello|help|giup|huong dan)\b/.test(k))return chaoGV();
  if(/bi loai|khong dat|so cai|loai viec|dat kem nhac|bi nhac/.test(k))return gvSoCai(k);
  if(/vi pham|bi phat|phat tien|bi tru|tru tien|noi quy|giai trinh|khau tru/.test(k))return gvViPham();
  if(/chua (nhap|co) wu|thieu wu|dau !|chua tinh|chua co luong/.test(k))return gvChuaWU();
  if(/check|kiem tra trinh do/.test(k))return gvCheck();
  if(/ghi nhan|cao nhat|vuong mien|giai/.test(k))return gvGhiNhan();
  if(/cap bac|he so|junior|senior|trainee/.test(k))return gvCapBac();
  if(/bac|wu\/gio|wu gio|wu tren gio|hieu suat|don gia|thuong gio/.test(k))return gvBac();
  if(/(sao|tai sao|vi sao).*(thap|it|giam|hut)|thap hon|giam|it hon/.test(k))return gvSoSanh();
  if(/ai|truc/.test(k)&&docThu(k)!==null&&docGio(k)){const d=docThu(k),g=docGio(k),si=SLOTS.findIndex(s=>s.h===g.tu);if(si<0)return`${g.tu}h không có ca.`;const ds=dangTruc(d,si);return`${DAYS[d][0]} ${DAYS[d][1]} · ${lbl(SLOTS[si].h)}: <b>${ds.length}/${CA[SLOTS[si].ci].can}</b> người${ds.length?": "+ds.join(", "):""}.`;}
  if(/thu nhap|luong|tien|bao nhieu|kiem duoc|phieu|wu|ket qua|gio lam/.test(k))return gvThuNhap(k);
  if(/lich|dang ky|tuan sau|doi gio|ca cua|nghi|han/.test(k))return gvLich(k);
  return `Máy chưa hiểu câu này. Thử một trong các câu dưới, hoặc nhắn quản lý nếu là chuyện riêng.${goiYGV()}`;
}
function veBot(){const el=$("#bot-ls");el.innerHTML=BOT.ls.map(m=>`<div class="bot-m ${m.ai}">${m.html}</div>`).join("");el.scrollTop=el.scrollHeight;}
function botHoi(q){q=String(q||"").trim();if(!q)return;BOT.ls.push({ai:"ban",html:esc(q)});let t;try{t=role==="gv"?traLoiGV(q):traLoiCa(q);}catch(e){t="Có lỗi, thử lại.";}BOT.ls.push({ai:"tra",html:t});veBot();}
function botMo(mo){BOT.mo=mo;$("#bot").hidden=!mo;$("#botNut").setAttribute("aria-expanded",mo);if(mo){$("#bot-o").placeholder=role==="gv"?"VD: sao tuần này thu nhập thấp hơn?":"VD: thêm Huy T5 20-22h x1.5";if(!BOT.ls.length)BOT.ls.push({ai:"tra",html:role==="gv"?chaoGV():chaoBot()});veBot();$("#bot-o").focus();}}
function ganBot(){ // bản gốc gắn một lần lúc mở trang; bản này gắn mỗi lần vào Đăng ký ca
$("#botNut").addEventListener("click",()=>botMo(!BOT.mo));
$("#bot-dong").addEventListener("click",()=>botMo(false));
$("#bot-f").addEventListener("submit",e=>{e.preventDefault();const o=$("#bot-o");botHoi(o.value);o.value="";});
$("#bot").addEventListener("keydown",e=>{if(e.key==="Escape")botMo(false);});
$("#bot").addEventListener("click",e=>{
  const h=e.target.closest("[data-hoi]");if(h){botHoi(h.dataset.hoi);return;}
  const di=e.target.closest("[data-botdi]");if(di){const t=di.dataset.botdi;if(t==="lich")lichMode="toi";H.diTab(t);return;}
  const ok=e.target.closest("[data-botok]");if(ok){const [n,d,si,len,hs]=ok.dataset.botok.split("|");ok.closest(".bot-nut-ls").remove();
    themTangCa(n,+d,+si,+len,hs).then(r=>{BOT.ls.push({ai:"tra",html:!r?"Chưa thêm được, thử lại.":r.moi?`Đã thêm <b>${n}</b> vào ${r.txt} (${hsTxt(hs)}). Ghi vào Nhật ký rồi.`:`${n} đã có sẵn các giờ này.`});veBot();});return;}
  if(e.target.closest("[data-botno]")){e.target.closest(".bot-nut-ls").remove();BOT.ls.push({ai:"tra",html:"Dạ, không thêm."});veBot();}
});
}
document.addEventListener("keydown",e=>{if(e.key!=="/"||e.ctrlKey||e.metaKey||e.altKey||(role!=="ql"&&role!=="gv"))return;if(e.target.closest&&e.target.closest("input,textarea,select"))return;e.preventDefault();botMo(true);});

// ---- nối với React ----
const BOT_HTML=`<button id="botNut" class="bot-nut" type="button" aria-controls="bot" aria-expanded="false" title="Phím tắt: /" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>Hỏi nhanh<kbd class="bot-kbd" aria-hidden="true">/</kbd></button>
<section id="bot" class="bot" role="dialog" aria-label="Hỏi nhanh" hidden>
  <div class="bot-dau"><div><b>Hỏi nhanh</b></div><button id="bot-dong" class="bot-x" type="button" aria-label="Đóng">×</button></div>
  <div id="bot-ls" class="bot-ls" aria-live="polite"></div>
  <form id="bot-f" class="bot-f"><input id="bot-o" autocomplete="off" placeholder="VD: thêm Huy T5 20-22h x1.5" aria-label="Câu lệnh"><button class="btn pri" type="submit">Gửi</button></form>
</section>`;
/** Mở Đăng ký ca: gắn người đang dùng, dựng nút Hỏi nhanh. Trả hàm dọn khi rời Đăng ký ca. */
export function batMay(h,{ten,vai}){
  H=h;role=vai;ME=vai==="gv"?ten:null;laQL=vai==="ql"?ten:null;
  const vo=document.createElement("div");vo.id="bot-vo";vo.innerHTML=BOT_HTML;document.body.appendChild(vo);
  ganBot();
  const ai=role==="ql"?"ql":"gv:"+ME;if(BOT.ai!==ai){BOT.ai=ai;BOT.ls=[];}
  $("#botNut").hidden=false;
  return()=>{BOT.mo=false;vo.remove();avaF=null;veAva();gcPop=null;gcVePop();dongPhieu();role="login";ME=laQL=null;app=null;document.body.classList.remove("co-not");};
}
/** Tab đang mở (mã tab của bản gốc) và khung vẽ: el = null khi tab do React vẽ. */
export function moTab(el,tab){
  const cu=role==="ql"?qlTab:gvTab;
  if(role==="ql")qlTab=tab;else gvTab=tab;
  if(tab!==cu){if(tab==="kq")kqVuaMo=true;gcPop=null;gcVePop();}
  app=el;if(el&&NAP)render();
}
export function napDuLieu(d){
  NAMES=d.gvs.map(x=>x.ten);QUAN_LY=d.ql;GOI=Object.fromEntries(d.gvs.map(x=>[x.ten,x.goi]));ID=Object.fromEntries(d.gvs.map(x=>[x.ten,x.id]));
  NAMES.forEach(n=>{if(!gv[n])gv[n]=lichTrong();if(!QUYEN[n])QUYEN[n]=Object.fromEntries(TAC.map(([k])=>[k,k!=="check"]));});
  VP.length=0;VP.push(...d.vp);PHAT_GV=d.phat||[];
  CB.ds=d.cb.ds||{};CB.quy=d.cb.quy||{};
  GC.length=0;GC.push(...d.gc);
  SC=d.soCai||null;
  datKQ(d.caThat||null);
  NAP=true;render();
}
const lichTu=x=>({sel:new Set(x.sel||[]),tt:x.tt||"chua",rieng:new Map(Object.entries(x.rieng||{}).map(([k,v])=>[+k,v])),tang:new Set(x.tang||[]),yc:x.yc||null,ycKQ:x.ycKq||null});
/** Lịch một tuần từ /api/ca/tuan. xem = tuần đang xem ở thanh trên; tuần khác chỉ dùng cho Hôm nay / Ngày mai của Lịch làm. */
export function napTuan(q,xem){
  if(!q)return;
  if(q.luat&&Array.isArray(q.luat.can))q.luat.can.forEach((n,i)=>{if(CA[i])CA[i].can=n;}); // BÍ THƯ 20/12: số người cần do Quản lý sửa, lấy từ máy chủ
  const i0=Math.round((Date.parse(q.tuan+"T00:00:00Z")-NGAY_DAU)/864e5);
  const lich={};(q.ds||q.doi||[]).forEach(x=>{lich[x.ten]=lichTu(x);});
  if(q.toi&&ME)lich[ME]=lichTu(q.toi);
  const chk=new Map(Object.entries(q.check||{}).map(([k,v])=>[+k,{n:v.n,muon:v.muon}]));
  const co=Object.values(lich).some(x=>x.tt!=="chua"&&x.sel.size);
  for(let d=0;d<7;d++){
    if(!co){delete WEB[i0+d];continue;}
    const out={gv:{},ck:{}};
    Object.entries(lich).forEach(([n,x])=>{if(x.tt==="chua")return;const hs=SLOTS.filter((s0,si)=>x.sel.has(key(d,si))).map(s=>s.h);if(hs.length)out.gv[n]=hs;});
    SLOTS.forEach((s0,si)=>{const v=chk.get(key(d,si));if(v)out.ck[s0.h]={n:v.n,muon:v.muon};});
    WEB[i0+d]=out;
  }
  if(!xem){if(NAP)render();return;}
  DK_DAU=i0;TUAN_ISO=q.tuan;DAYS=Array.from({length:7},(_,d)=>[["T2","T3","T4","T5","T6","T7","CN"][d],dmI(i0+d)]);
  for(const k of Object.keys(gv))delete gv[k];Object.assign(gv,lich);NAMES.forEach(n=>{if(!gv[n])gv[n]=lichTrong();});
  CHECK.clear();chk.forEach((v,k)=>CHECK.set(k,v));
  weekLocked=!!q.khoa;HAN=new Date(q.han);HAN_TXT=q.hanTxt;WEB_XEM=co;
  if(q.quyen)Object.entries(q.quyen).forEach(([n,v])=>{QUYEN[n]=v;});
  if(NAP)render();
}
export { napAva, nhanKhoang };
/** Số việc Cấp bậc quản lý phải làm (số đỏ trên tab), và dải nhắc ở đầu các tab khác của quản lý */
export const soViecCB=()=>NAP&&role==="ql"?cbViec().length:0;
export const nhacCB=()=>NAP&&role==="ql"?cbNhac():"";
/** Thêm vào danh sách tin hệ thống của dải Thông báo: chỉ khi tab Kết quả đang là số giả (chưa nạp sheet) */
export function tinMock(){
  if(!NAP)return "";
  if(CA_T)return ""; // 15/12 Uỷ ban: số thật thì thôi dải loa; ngày "tới hết" đã ở tab Kết quả
  return "Chưa nạp số của sheet Đăng ký ca: tab Kết quả đang là SỐ GIẢ.";
}
export const laKhoangKq=t=>t==="kq"||t==="td";
/** Nút "Mở" ở tab Quy trình của GV (data-qtmo bản gốc 02/12): Lịch làm mở ở "Của tôi", Kết quả như vừa mở tab */
export function moTuQuyTrinh(t){if(t==="lich")lichMode="toi";if(t==="kq")kqVuaMo=true;H.diTab(t);}
