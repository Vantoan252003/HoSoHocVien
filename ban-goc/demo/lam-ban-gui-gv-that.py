"""Gói bộ gửi GV test: giống bản thầy Minh đang xem (Hồ sơ dữ liệu thật + Đăng ký ca tên thật), trừ phần quản lý: không có mã quản lý.
Thầy chốt 28/11: GV đã có quyền xem các dữ liệu này trong sheet nên được gửi bản thật.
Chạy SAU nap-ho-so-that.py:  python3 demo/lam-ban-gui-gv-that.py   (từ thư mục dự án)
Ra: copilot/data-private/gui-GV/Ban-thu-GV-dd-mm.html (MỘT file gộp cả 2 công cụ; 2 file lẻ để kiểm tra). Thư mục data-private không đưa lên git.
"""
import os, shutil, zipfile, datetime
GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NGUON = os.path.join(GOC, 'copilot', 'data-private', 'ho-so-hoc-vien')
RA = os.path.join(GOC, 'copilot', 'data-private', 'gui-GV')
FILE = ['Ho-so-hoc-vien-DU-LIEU-THAT.html', 'Dang-ky-ca.html']
os.makedirs(RA, exist_ok=True)
for f in FILE:
    shutil.copy2(os.path.join(NGUON, f), os.path.join(RA, f))
hs = open(os.path.join(RA, FILE[0]), encoding='utf-8').read()
ca = open(os.path.join(RA, FILE[1]), encoding='utf-8').read()
# 29/11: bộ gửi GV KHÔNG có đơn Sales (sheet Sales LEGATO: SĐT, người chốt). Cắt khối DON_SALES của bản Hồ sơ.
import re as _re
hs_ql = hs  # bản quản lý giữ đơn Sales
hs, _n = _re.subn(r'<script>/\*DON_SALES\*/.*?/\*HET_DON_SALES\*/</script>\n?', '', hs, flags=_re.S)
assert 'DON_SALES=' not in hs, 'Còn đơn Sales trong bộ gửi GV'
open(os.path.join(RA, FILE[0]), 'w', encoding='utf-8').write(hs)
assert 'window.DU_LIEU_THAT=' in hs and "LINK_CA='Dang-ky-ca.html'" in hs, 'Hồ sơ chưa nạp dữ liệu thật hoặc link sai'
assert 'LINK_HS="Ho-so-hoc-vien-DU-LIEU-THAT.html"' in ca, 'Đăng ký ca link sai'
# 28/11 thầy chốt: bộ gửi GV ẨN mã quản lý, để GV không đăng nhập vai quản lý (thấy chi phí, thu nhập cả đội, ghi vi phạm).
# Bỏ danh sách quản lý: màn đăng nhập không còn mã Thầy Minh / Dũng, gõ mã quản lý cũng không vào được vai quản lý.
QL_CU = 'const QUAN_LY=BAN_GV?[]:["Thầy Minh","Dũng"];'
assert ca.count(QL_CU) == 1, 'Không tìm thấy danh sách quản lý trong Dang-ky-ca.html'
ca_ql = ca  # bản quản lý (thầy Minh, Dũng) giữ nguyên vai quản lý
ca = ca.replace(QL_CU, 'const QUAN_LY=[]; // bộ gửi GV: không có vai quản lý')
# 30/11 thầy: "Xuất sổ cái cả team" chỉ dành cho quản lý. Bộ gửi GV cắt bỏ cả khối mã (không có nút, không có cách xuất sổ cái người khác).
ca, _n = _re.subn(r'/\*XUAT_SO_CAI\*/.*?/\*HET_XUAT_SO_CAI\*/\n?', '', ca, flags=_re.S)
assert _n == 1 and 'theXuatSC' in ca and 'function theXuatSC' not in ca and 'data-xs-tai' not in ca, 'Chưa cắt được khối Xuất sổ cái khỏi bộ gửi GV'
open(os.path.join(RA, FILE[1]), 'w', encoding='utf-8').write(ca)
# 28/11 thầy: GV test bị rối vì zip có 2 file. Gộp thành MỘT file html: thanh trên có 2 nút "Đăng ký ca" / "Hồ sơ học viên",
# mỗi công cụ chạy trong khung riêng (iframe srcdoc, cùng nguồn với trang mẹ nên đăng nhập dùng chung như cũ).
import json
def nhung(html):
    return json.dumps(html, ensure_ascii=False).replace('</', '<\\/').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
NUT = "javascript:void(parent.chuyen&&parent.chuyen('{}'))"
def gop(hs, ca, nhan, ten_file, thu_muc):
  hs1 = hs.replace("LINK_CA='Dang-ky-ca.html'", "LINK_CA=\"" + NUT.format('ca') + "\"")
  ca1 = ca.replace('LINK_HS="Ho-so-hoc-vien-DU-LIEU-THAT.html"', "LINK_HS=\"" + NUT.format('hs') + "\"")
  assert hs1 != hs and ca1 != ca
  mot = KHUNG.replace('NHAN', nhan).replace('CA_HTML', nhung(ca1)).replace('HS_HTML', nhung(hs1))
  os.makedirs(thu_muc, exist_ok=True)
  for cu in os.listdir(thu_muc):
    if cu.startswith(ten_file.split('-dd')[0]) and (cu.endswith('.zip') or cu.endswith('.html')): os.remove(os.path.join(thu_muc, cu))
  ra = os.path.join(thu_muc, ten_file.replace('dd-mm', datetime.date.today().strftime('%d-%m')))
  open(ra, 'w', encoding='utf-8').write(mot)
  print('Đã gộp 1 file', os.path.relpath(ra, GOC), '|', round(os.path.getsize(ra) / 1e6, 2), 'MB')
ngay = datetime.date.today().strftime('%d/%m')
KHUNG = """<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NHAN</title><style>
:root{--bg:#f6f7f9;--fg:#1d2330;--fg2:#6b7280;--line:#e3e6eb;--on:#1d2330;--onfg:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#14171c;--fg:#e8eaee;--fg2:#9aa1ad;--line:#2a2f38;--on:#e8eaee;--onfg:#14171c}}
html,body{margin:0;height:100%;background:var(--bg);color:var(--fg);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
body{display:flex;flex-direction:column}
.thanh{display:flex;align-items:center;gap:6px;padding:8px 12px;border-bottom:1px solid var(--line);flex:none;flex-wrap:wrap}
.thanh button{font:inherit;font-size:14px;font-weight:600;padding:7px 14px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--fg);cursor:pointer}
.thanh button.on{background:var(--on);color:var(--onfg);border-color:var(--on)}
.thanh span{margin-left:auto;font-size:12px;color:var(--fg2)}
iframe{flex:1;width:100%;border:0;display:none}iframe.on{display:block}
</style></head><body>
<div class="thanh"><button data-t="ca" class="on">Đăng ký ca</button><button data-t="hs">Hồ sơ học viên</button><span>NHAN · NGAY</span></div>
<iframe id="f-ca" class="on" title="Đăng ký ca"></iframe><iframe id="f-hs" title="Hồ sơ học viên"></iframe>
<script>
const APP={ca:CA_HTML,hs:HS_HTML};
function chuyen(t){
  const f=document.getElementById('f-'+t);
  if(!f.srcdoc)f.srcdoc=APP[t];
  else if(f.dataset.cu==='1'){f.srcdoc='';f.srcdoc=APP[t];} // nạp lại để nhận đăng nhập mới từ khung kia
  document.querySelectorAll('iframe').forEach(x=>x.classList.toggle('on',x===f));
  document.querySelectorAll('.thanh button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  document.querySelectorAll('iframe').forEach(x=>{if(x!==f&&x.srcdoc)x.dataset.cu='1';});f.dataset.cu='0';
}
document.querySelector('.thanh').addEventListener('click',e=>{const b=e.target.closest('button');if(b)chuyen(b.dataset.t);});
chuyen('ca');
</script></body></html>"""
KHUNG = KHUNG.replace('NGAY', ngay)
gop(hs, ca, 'Bản thử cho GV', 'Ban-thu-GV-dd-mm.html', RA)
# 28/11 thầy: bản quản lý gộp 1 file để gửi Dũng test (có vai quản lý: chi phí, cấp bậc, vi phạm, thu nhập cả đội). Thầy tự gửi.
gop(hs_ql, ca_ql, 'Bản quản lý', 'Ban-quan-ly-dd-mm.html', os.path.join(GOC, 'copilot', 'data-private', 'gui-quan-ly'))
