# Đóng gói bản thử Đăng ký ca gửi GV: bật BAN_GV, bỏ phần quản lý, thêm dòng "số liệu giả" và câu góp ý.
# Chạy: python3 demo/lam-ban-cho-gv.py  (từ thư mục dự án)
import os
SRC='demo/dang-ky-ca-mo-phong.html'
OUT='goi-cho-GV/Dang-ky-ca-ban-thu-GV.html'
s=open(SRC,encoding='utf-8').read()
def rep(a,b):
    global s
    assert s.count(a)==1,'khong khop: '+a[:80]; s=s.replace(a,b)
rep('const BAN_GV=false;','const BAN_GV=true;')
# 30/11: bỏ khối Xuất sổ cái cả team (chỉ quản lý)
import re
s,_n=re.subn(r'/\*XUAT_SO_CAI\*/.*?/\*HET_XUAT_SO_CAI\*/\n?','',s,flags=re.S)
assert _n==1 and 'function theXuatSC' not in s and 'data-xs-tai' not in s
rep('const LINK_HS="ho-so-hoc-vien-thu.html";','const LINK_HS="Ho-so-hoc-vien-ban-thu.html";')
rep('<div class="mock"><p>','<div class="mock"><p class="lon"><b>Số liệu giả, chỉ để thử giao diện.</b> ')
rep('<main id="app"></main>','''<main id="app"></main>
<section class="gopy" aria-label="Góp ý">
  <h2>Thử xong, nhắn thầy Minh hoặc Dũng 3 câu này nhé</h2>
  <ol>
    <li>Kéo chuột chọn giờ có nhanh và dễ hơn gõ trên sheet không?</li>
    <li>Màn Lịch làm có dễ thấy giờ mình trực và giờ mình phụ trách check không?</li>
    <li>Chỗ nào thấy rối, khó hiểu, hoặc thiếu so với sheet đang dùng?</li>
  </ol>
</section>''')
rep('.toast{','''.mock p.lon{font-size:14px;padding:10px 14px}
.gopy{max-width:820px;margin:0 auto 40px;padding:16px 20px;background:var(--surface);border:1px solid var(--line);border-radius:12px;margin-left:max(16px,calc((100% - 820px)/2));margin-right:max(16px,calc((100% - 820px)/2))}
.gopy h2{font-size:15px;margin:0 0 8px}
.gopy ol{margin:0;padding-left:20px;color:var(--fg-2);display:flex;flex-direction:column;gap:4px}
.toast{''')
head,rest=s.split('</style>\n\n<header')
out='<!doctype html>\n<html lang="vi"><head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<style>[hidden]{display:none!important}</style>\n'+head+'</style>\n</head><body>\n<header'+rest+'\n</body></html>\n'
os.makedirs('goi-cho-GV',exist_ok=True)
open(OUT,'w',encoding='utf-8').write(out)
print('Đã tạo',OUT)
# Bản thử Hồ sơ học viên gửi GV: cùng bộ mã đăng nhập, link sang bản Đăng ký ca gửi GV
hs=open('demo/ho-so-hoc-vien-thu.html',encoding='utf-8').read()
assert 'DU_LIEU_THAT=' not in hs, 'Bản gốc Hồ sơ có dữ liệu thật, dừng.'
hs=hs.replace("const LINK_CA='dang-ky-ca-mo-phong.html';","const LINK_CA='Dang-ky-ca-ban-thu-GV.html';",1)
open('goi-cho-GV/Ho-so-hoc-vien-ban-thu.html','w',encoding='utf-8').write(hs)
print('Đã tạo goi-cho-GV/Ho-so-hoc-vien-ban-thu.html')
