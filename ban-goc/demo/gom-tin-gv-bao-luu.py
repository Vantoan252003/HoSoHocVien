"""Gom các câu nhân viên dùng để báo ngày bảo lưu (đã ẩn tên, ngày, số). CHỈ ĐỌC file trong data-private."""
import json, re, os, collections, unicodedata
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'copilot', 'data-private', 'ho-so-hoc-vien')
def bo(s):
    s = unicodedata.normalize('NFD', s or '').replace('đ', 'd').replace('Đ', 'D')
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()
ra = json.load(open(os.path.join(D, 'tin-gv-bl-ketqua.json'), encoding='utf-8'))
def an(t, ten):
    for w in sorted(set((ten or '').split()), key=len, reverse=True):
        if len(w) >= 2: t = re.sub(r'(?<!\w)' + re.escape(w) + r'(?!\w)', '<TÊN>', t, flags=re.I)
    t = re.sub(r'\b\d{1,2}\s*[/\-.]\s*\d{1,2}(\s*[/\-.]\s*\d{2,4})?\b', '<NGÀY>', t)
    t = re.sub(r'\d+', '<SỐ>', t)
    return re.sub(r'[ \t]+', ' ', t).strip()
co, lech, mau, nguoi, dau = 0, collections.Counter(), collections.Counter(), collections.Counter(), collections.Counter()
for r in ra:
    hit = [m for m in r['tin'] if m['nv'] and 'bao luu' in bo(m['txt']) and 'het han bao luu' not in bo(m['txt'])]
    if not hit: continue
    co += 1
    for m in hit:
        lech[m['d'] - r['s']] += 1; nguoi[m['uid']] += 1
        a = an(m['txt'], r['ten']); mau[a] += 1; dau[a[:45]] += 1
print('đợt có tin nhân viên nói "bảo lưu" quanh ngày bắt đầu:', co, '/', len(ra))
print('lệch so với ngày bắt đầu:', dict(sorted(lech.items())))
print('số người gửi khác nhau:', len(nguoi))
print('\n== đầu câu hay gặp ==')
for k, v in dau.most_common(20): print(v, '|', k.replace('\n', ' ⏎ '))
print('\n== câu đầy đủ hay gặp ==')
for k, v in mau.most_common(25): print(v, '|', k.replace('\n', ' ⏎ ')[:400])
