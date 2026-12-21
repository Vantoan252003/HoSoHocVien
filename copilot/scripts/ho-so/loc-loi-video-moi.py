# 04/12: sau mỗi lượt quet-loi-video-chua-doc.mjs, in ra hội thoại tag HỌC VIÊN có tin CHƯA ĐỌC MỚI (sau mốc lượt trước)
# để đọc tay và lọc người báo lỗi video. Chỉ đọc. Dùng: python3 loc-loi-video-moi.py [--ghi-moc]
import json, re, sys, datetime, os
D = os.path.join(os.path.dirname(__file__), '..', '..', 'data-private', 'loi-video')
F = os.path.join(D, 'lap-04-12.json')
st = json.load(open(F)) if os.path.exists(F) else {'moc': '03/12/2026 22:50', 'daXuLy': [], 'luot': 0}
d = json.load(open(os.path.join(D, 'chua-doc.json')))
key = lambda t: datetime.datetime.strptime(t[:16], '%d/%m/%Y %H:%M')
moc = key(st['moc']); da = set(st['daXuLy']); sp = lambda s: re.sub(r'\s+', ' ', s)
n = 0
for x in d['ds']:
    moi = [m for m in x.get('chuaDoc', []) if key(m['t']) > moc]
    if not moi: continue
    txt = [m for m in moi if m['text'] not in ('[clip]', '[ảnh]')]
    if not txt: continue
    g = (x.get('gmailGhiChu') or x.get('gmailTin') or [''])[0]
    n += 1
    print(f"- {x['ten']} | {(x.get('ma') or ['?'])[0]} | {g or '(không có Gmail)'}{' | ĐÃ XỬ LÝ/ĐÃ Ở THƯ MỤC MỚI' if g in da else ''}{' *' if x.get('nghi') else ''}: " + ' ¦ '.join(f"{m['t'][11:16]} {sp(m['text'])[:160]}" for m in txt) + (' +ảnh' if any(m['text']=='[ảnh]' for m in moi) else ''))
print(f"--- lượt quét lúc {d['luc']}: {d['chuaDoc']} hội thoại chưa đọc, {n} hội thoại có tin mới sau {st['moc']}")
if '--ghi-moc' in sys.argv:
    t = datetime.datetime.fromisoformat(d['luc'].replace('Z', '+00:00')).astimezone(datetime.timezone(datetime.timedelta(hours=7)))
    st['moc'] = t.strftime('%d/%m/%Y %H:%M'); st['luot'] += 1
    json.dump(st, open(F, 'w'), ensure_ascii=False, indent=1); print('đã ghi mốc', st['moc'], '| lượt', st['luot'])
