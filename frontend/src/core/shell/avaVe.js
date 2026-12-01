// Vẽ ava nhân sự, dùng chung cho Hồ sơ học viên và Đăng ký ca. Chép nguyên khối NHAN_SU_CHUNG (phần ava) của bản gốc
// demo/dang-ky-ca-mo-phong.html. Thư viện DiceBear 9.2.2 (mã MIT; các kiểu Notionists, Lorelei, Open Peeps, Thumbs đều CC0).
/* Mã chép nguyên từ bản gốc, không theo luật viết của phần React. */
import { createAvatar } from '@dicebear/core'
import { lorelei, notionists, openPeeps, thumbs } from '@dicebear/collection'
const DICEBEAR={createAvatar,kieu:{notionists,lorelei,openPeeps,thumbs}};
// ---- Ava: mỗi GV tự chọn mặt của mình (thầy muốn 28/11, "giống trong game") ----
// Vẽ bằng SVG ghép từ vài lựa chọn, không dùng ảnh. Chưa chọn thì hiện chữ cái đầu. Không bao giờ tự đoán giới tính từ tên.
// Bản mới: lưu ở máy chủ (/api/ava) để cả đội cùng thấy, ở cả Hồ sơ học viên và Đăng ký ca.
export const AVA_DA={trang:["Trắng","#f6dcc8","#e6c1a6"],vang:["Vàng","#ebc394","#d6a874"],den:["Đen","#8a5a3c","#6f452d"]};
export const AVA_TOC={nam:[["ngan","Rẽ ngôi"],["vuot","Vuốt dựng"],["mai","Mái thưa"]],nu:[["dai","Dài"],["bui","Búi cao"],["bob","Bob mái bằng"]]};
export const AVA_MAU_TOC={den:["Đen","#1f1916"],nau:["Nâu","#5b3a24"],do:["Nâu đỏ","#8a3f22"],vang:["Vàng","#c9963f"]};
export const AVA_MAT={kinh:"Kính râm",xanh:"Mắt xanh",den:"Mắt đen",nau:"Mắt nâu"};
export const AVA_MAT_MAU={xanh:"#2f7bd8",den:"#1c1c1e",nau:"#7a4524"};
export const AVA_MAT_SHAPE={tron:"Tròn",dai:"Dài",vuong:"Vuông"};
export const AVA_NEN=["#cfe2ff","#ffd8c4","#d3efcd","#ead8ff","#fff0b3","#cdecee"];
export const AVA_LUU={}; // tên → ava đã chọn. Máy chủ gửi về (napAva), cả hai công cụ đọc chung.
export function napAva(ds){for(const k of Object.keys(AVA_LUU))delete AVA_LUU[k];Object.assign(AVA_LUU,ds||{});_avaDbNho.clear();}
export const avaNenMacDinh=n=>AVA_NEN[[...String(n)].reduce((a,c)=>a+c.charCodeAt(0),0)%AVA_NEN.length];
// 28/11: thêm các kiểu ava vẽ sẵn của DiceBear (thư viện nhúng trong thẻ <script> DICEBEAR, các kiểu đều CC0).
// Ava lưu dạng {kieu, p:{bộ phận: biến thể|null}, m:{màu}, nen}. Không có kieu = kiểu "Cơ bản" tự vẽ như cũ.
// phan: [tên bộ phận, nhãn, có thể tắt?]; mau: [tên màu, nhãn]; tat: phần ngẫu nhiên của thư viện, tắt hẳn để ava không tự đổi.
export const AVA_DB={
  notionists:{ten:"Nét bút",mod:"notionists",phan:[["hair","Tóc"],["brows","Lông mày"],["eyes","Mắt"],["nose","Mũi"],["lips","Miệng"],["beard","Râu",1],["glasses","Kính",1],["body","Áo"]],mau:[],tat:{gestureProbability:0,bodyIconProbability:0}},
  lorelei:{ten:"Nét mảnh",mod:"lorelei",phan:[["hair","Tóc"],["head","Khuôn mặt"],["eyebrows","Lông mày"],["eyes","Mắt"],["nose","Mũi"],["mouth","Miệng"],["glasses","Kính",1],["earrings","Bông tai",1],["beard","Râu",1],["freckles","Tàn nhang",1],["hairAccessories","Hoa cài tóc",1]],mau:[],tat:{}},
  openPeeps:{ten:"Vẽ tay",mod:"openPeeps",phan:[["head","Tóc"],["face","Biểu cảm"],["facialHair","Râu",1],["accessories","Kính",1]],mau:[["skinColor","Màu da"],["headContrastColor","Màu tóc"],["clothingColor","Màu áo"]],tat:{maskProbability:0}},
  thumbs:{ten:"Khối vui",mod:"thumbs",phan:[["face","Khuôn mặt"],["eyes","Mắt"],["mouth","Miệng"]],mau:[["shapeColor","Màu khối"]],tat:{}}
};
const avaDbMod=k=>AVA_DB[k]?DICEBEAR.kieu[AVA_DB[k].mod]:null;
// các biến thể của một bộ phận / các màu, lấy thẳng từ thư viện, xếp theo số
export const avaDbDs=(k,ph)=>{const m=avaDbMod(k);const v=m&&m.schema.properties[ph];return v&&v.items&&v.items.enum?[...v.items.enum].sort((a,b)=>a.localeCompare(b,"en",{numeric:true})):[];};
export const avaDbMau=(k,ph)=>{const m=avaDbMod(k);const v=m&&m.schema.properties[ph];return v&&Array.isArray(v.default)?v.default:[];};
const _avaDbNho=new Map();
export function avaDbSvg(c){
  const st=AVA_DB[c.kieu],m=avaDbMod(c.kieu);if(!m)return null;
  const key=JSON.stringify(c);if(_avaDbNho.has(key))return _avaDbNho.get(key);
  const o={seed:"gv",radius:0,randomizeIds:true,backgroundColor:[String(c.nen||"#cfe2ff").replace("#","")],...st.tat};
  for(const [ph,,tat] of st.phan){const v=(c.p||{})[ph];if(v){o[ph]=[v];if(tat)o[ph+"Probability"]=100;}else if(tat)o[ph+"Probability"]=0;}
  for(const [k] of st.mau){const v=(c.m||{})[k];if(v)o[k]=[v];}
  let svg;try{svg=DICEBEAR.createAvatar(m,o).toString();}catch(_){svg=null;}
  _avaDbNho.set(key,svg);return svg;
}
// ngẫu nhiên một bộ ava cho một kiểu (phần có thể tắt: khoảng 1/4 là bật)
export function avaDbNgauNhien(k,nen){
  const st=AVA_DB[k],r=a=>a[Math.floor(Math.random()*a.length)],p={},m={};
  for(const [ph,,tat] of st.phan){const ds=avaDbDs(k,ph);p[ph]=ds.length&&(!tat||Math.random()<.25)?r(ds):null;}
  for(const [mk] of st.mau){const ds=avaDbMau(k,mk);if(ds.length)m[mk]=r(ds);}
  return {kieu:k,p,m,nen};
}
export function avaSvg(c){
  if(c&&c.kieu){const x=avaDbSvg(c);if(x)return x;c={nen:c.nen};}
  return avaSvgCu(c);
}
export function avaSvgCu(c){
  const [,da,daT]=AVA_DA[c.da]||AVA_DA.vang,toc=(AVA_MAU_TOC[c.mtoc]||AVA_MAU_TOC.den)[1],mat=c.mat||"den",mt=c.mt||"tron";
  const dau=mt==="vuong"?`<rect x="17" y="14" width="30" height="33" rx="10" fill="${da}"/>`:mt==="dai"?`<ellipse cx="32" cy="30" rx="13" ry="17" fill="${da}"/>`:`<ellipse cx="32" cy="30" rx="15" ry="16" fill="${da}"/>`;
  const tai=mt==="dai"?[19,45]:[17,47];
  // Tóc vẽ thành khối trùm qua chỏm đầu (đỉnh tóc y≈8–10, đỉnh đầu y≈14) để không lộ chỏm. sau = phần tóc sau đầu, truoc = phần trùm + mái.
  const sau={
    dai:`<path d="M12 33C9 5 55 5 52 33L54 60C44 63 20 63 10 60Z" fill="${toc}"/>`,
    bob:`<path d="M12.5 33C10 5 54 5 51.5 33L52 45C48 47.5 16 47.5 12 45Z" fill="${toc}"/>`,
    bui:`<circle cx="32" cy="7.5" r="7.5" fill="${toc}"/><path d="M25 12.5C28 10.8 36 10.8 39 12.5" stroke="#000" stroke-opacity=".18" stroke-width="1.4" fill="none"/>`}[c.toc]||"";
  const truoc={
    ngan:`<path d="M15.5 30C13 4 51 4 48.5 30L47 30C46.5 24 43 20.5 37 20C30 19.6 22.5 20.6 19.5 23.5C18 25 17.2 27.3 17 30Z" fill="${toc}"/><path d="M37 20C33 14 27 12 21 13" stroke="#000" stroke-opacity=".16" stroke-width="1.2" fill="none"/>`,
    vuot:`<path d="M15.5 30C13 8 21 3 33 3.5C45 4 52 12 48.5 30L47 30C46.5 24 43 21 37.5 20.5C31 20 24 20.5 19.5 24C18 25.5 17.2 27.5 17 30Z" fill="${toc}"/><path d="M19 19C20 7 34 0 46 7C47.5 8 48.5 10 48.6 12C42 7 31 8 19 19Z" fill="${toc}"/><path d="M24 13C29 8 37 7 43 9" stroke="#fff" stroke-opacity=".18" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
    mai:`<path d="M15.5 31C13 4 51 4 48.5 31L47.6 31C47.2 28 46.6 26.2 45.6 25L42 26.2L38.6 24.6L35 26.4L31.4 24.6L27.8 26.4L24.2 24.6L20.6 26.2L18.4 25C17.5 26.5 17.1 28.5 17 31Z" fill="${toc}"/>`,
    dai:`<path d="M14.5 34C12 4 52 4 49.5 34C48 27 45 22 39.5 19.8C36.5 18.8 33.8 19.2 32 21.5C30.2 19.2 27.5 18.8 24.5 19.8C19 22 16 27 14.5 34Z" fill="${toc}"/>`,
    bui:`<path d="M16 29C14 7 50 7 48 29C46.5 23.5 42 20.5 32 20.5S17.5 23.5 16 29Z" fill="${toc}"/><path d="M24 15C27 12.5 37 12.5 40 15" stroke="#000" stroke-opacity=".15" stroke-width="1.1" fill="none"/>`,
    bob:`<path d="M15.5 30C13.5 4 50.5 4 48.5 30C48.2 27.5 47.6 25.8 47 24.8C40 23 24 23 17 24.8C16.4 25.8 15.8 27.5 15.5 30Z" fill="${toc}"/>`}[c.toc==="cua"?"mai":c.toc]||"";
  const mat2=mat==="kinh"?`<rect x="20.5" y="27.5" width="10" height="6.5" rx="3" fill="#141619"/><rect x="33.5" y="27.5" width="10" height="6.5" rx="3" fill="#141619"/><path d="M30.5 30h3" stroke="#141619" stroke-width="1.6"/><path d="M22.5 29.5l3 0" stroke="#fff" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>`
    :`<path d="M23 26.2h5.5M35.5 26.2H41" stroke="${toc}" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="25.8" cy="31" rx="3.4" ry="2.9" fill="#fff"/><ellipse cx="38.2" cy="31" rx="3.4" ry="2.9" fill="#fff"/><circle cx="25.8" cy="31.2" r="2.1" fill="${AVA_MAT_MAU[mat]}"/><circle cx="38.2" cy="31.2" r="2.1" fill="${AVA_MAT_MAU[mat]}"/><circle cx="26.5" cy="30.2" r=".75" fill="#fff"/><circle cx="38.9" cy="30.2" r=".75" fill="#fff"/>`;
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${c.nen||"#cfe2ff"}"/>${sau}<path d="M8 66C10 51 21 47 32 47S54 51 56 66Z" fill="#3c4a5e"/><rect x="27.5" y="39" width="9" height="10" rx="3" fill="${daT}"/><circle cx="${tai[0]}" cy="31" r="3.2" fill="${daT}"/><circle cx="${tai[1]}" cy="31" r="3.2" fill="${daT}"/>${dau}${truoc}${mat2}<path d="M28 38.5Q32 41.8 36 38.5" stroke="#8a3b2e" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;
}
// Vẽ ava cho một tên (dùng ở cả 2 công cụ). chuCai=true: chỉ hiện chữ cái đầu (vd bản gửi GV tên giả).
export const escAva = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
export const chuAva = ten => { const w = String(ten).replace(/^Thầy /, '').trim().split(/\s+/); const cuoi = w[w.length - 1] || ''; return /^\d+$/.test(cuoi) ? w[0] : cuoi; };
export function avaCoBan(ten, px = 22, chuCai = false) {
  const c = !chuCai && AVA_LUU[ten];
  if (!c) return `<span class="ava ava-chu" style="width:${px}px;height:${px}px;font-size:${Math.round(px * .44)}px;background:${avaNenMacDinh(ten)}" aria-hidden="true">${escAva([...chuAva(ten)][0] || '?')}</span>`;
  return `<span class="ava" style="width:${px}px;height:${px}px">${avaSvg(c)}</span>`;
}
