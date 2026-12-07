# In ứng viên câu gốc cho các dòng có tiền tố cho trước. Dùng: python3 -I xem.py <copilot> <tiền tố id, vd khung.> [số ứng viên mỗi nguồn]
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kho import Kho, ung_vien
K = Kho(sys.argv[1]); tt = sys.argv[2].split(','); so = int(sys.argv[3]) if len(sys.argv) > 3 else 1
uu = lambda m: 0 if m.startswith('M') else 1 if m.startswith('TV') else 2
for id_, nhom, t, n in K.dong():
    if not any(id_.startswith(x) for x in tt): continue
    print('\n## %s | %s' % (id_, t))
    ng = sorted(n, key=uu)
    for m in ng[:4]:
        bb = K.nguon(m)
        if bb is None: print('  %s: (không đọc)' % m); continue
        uv = ung_vien(t, bb, so)
        if not uv: print('  %s: (không thấy câu khớp)' % m); continue
        for d, s in uv: print('  %s (%.2f) %s' % (m, d, s))
