"""29/11: gom kết quả quét CB-G1 (quet-g1-cuoi.mjs) → chia nhóm, đối chiếu sheet Sales LEGATO tab "ONLINE quý 42026" từ 22/11.
Đầu vào: data-private/doi-tag-g1/ket-qua.json, file xlsx Sales (tham số 1, mặc định data-private/doi-tag-g1/sheet/sales-legato.xlsx).
Đầu ra:  data-private/doi-tag-g1/doi-tag.json (danh sách sẽ đổi tag), bao-cao.json, và 2 file CSV ở thư mục gốc dự án.
Chạy: python3 -I copilot/scripts/ho-so/bao-cao-g1-cuoi.py [xlsx]
"""
import sys, os, json, re, csv, datetime, unicodedata, collections
GOC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
CP = os.path.join(GOC, 'copilot')
sys.path.insert(0, os.path.join(CP, '.py-lib'))
import openpyxl

D = os.path.join(CP, 'data-private', 'doi-tag-g1')
XLSX = sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'sheet', 'sales-legato.xlsx')
TU_NGAY = datetime.datetime(2026, 11, 22)
MOC_CU = '2025-01-01'   # bằng chứng cũ hơn mốc này ⇒ không tự đổi, để thầy xem

def bo_dau(s):
    s = unicodedata.normalize('NFD', str(s or '')).replace('đ', 'd').replace('Đ', 'D')
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()
def sdt_chuan(v):
    out = []
    for p in re.split(r'[/,;\n]| - ', str(v or '')):
        x = re.sub(r'[^\d+]', '', p).replace('+84', '0')
        if x.startswith('84') and len(x) == 11: x = '0' + x[2:]
        if len(x) == 9 and not x.startswith('0'): x = '0' + x
        if re.fullmatch(r'0\d{9,10}', x): out.append(x)
    return out

dm = json.load(open(os.path.join(CP, 'data', 'giao-trinh', 'nlcb-7.json')))
MUC = {m['ma']: m for m in dm['muc']}
def grade(ma):
    m = MUC.get(ma)
    if not m: return None
    if m.get('grade'): return m['grade']
    return dm['chuong'][str(dm['bai_hoc'][str(m['bai_hoc'])]['chuong'])]['grade']
CUOI = {'n7-30', 'n7-32', 'n7-34', 'n7-36', 'n7-dt-g1-lt'}
GAN = {'n7-24', 'n7-25', 'n7-26', 'n7-27', 'n7-28', 'n7-29'}
def loai(k):
    """→ 'CUOI' | 'G2' | 'GAN' | None"""
    if k.startswith('b:'):
        n = int(k[2:]); return 'G2' if n >= 13 else 'GAN' if n in (10, 11) else None
    mas = k[2:].split(',')
    if k.startswith('n:'):
        g1 = [m for m in mas if grade(m) == 1]
        if g1: mas = g1
    if any(m in CUOI for m in mas): return 'CUOI'
    if any(grade(m) == 2 for m in mas): return 'G2'
    if any(m in GAN for m in mas): return 'GAN'
    return None

KQ = json.load(open(os.path.join(D, 'ket-qua.json')))['ds']

# ---- sheet sales
SALE = []
F_TXT = os.path.join(D, 'sheet', 'online-q4-tu-22-11.txt')
if XLSX.endswith('.txt') or (len(sys.argv) <= 1 and os.path.exists(F_TXT)):
    # Bản đọc thẳng từ Google Sheet (tab "ONLINE quý 4/2026", 22/11 → nay), mỗi dòng: ngày chốt [tình trạng] tên phân-loại [sđt] [gmail] [ghi chú] khoá combo
    TT = ['Đã lên đơn', 'Đã giao', 'Nợ sách', 'Không GH', 'Lên lại']
    for i, line in enumerate(open(XLSX if XLSX.endswith('.txt') else F_TXT, encoding='utf-8'), start=1):
        line = line.strip()
        m = re.match(r'^(\d{1,2}/\d{1,2}) (\S+) (.*?) (Khách quay lại|Khách mới) ?(.*?) ?(NLCB|DCB|\S+) (\S+)$', line)
        if not m: print('Không đọc được dòng', i); continue
        ngay, chot, giua, pl, sau, khoa, combo = m.groups()
        tt = next((t for t in TT if giua.startswith(t + ' ')), '')
        ten = giua[len(tt):].strip() if tt else giua
        sdt_m = re.match(r'^(0\d{8,10}|-)\s*', sau); sdt = sdt_m.group(1) if sdt_m else ''
        sau2 = sau[sdt_m.end():] if sdt_m else sau
        gm = re.match(r'^([\w.+-]+@[\w-]+(?:\.[\w-]+)+)\s*', sau2)
        SALE.append({'dong': i, 'ngay': ngay, 'chot': chot, 'tinhTrang': tt or '(trống)', 'ten': ten, 'phanLoai': pl,
                     'sdt': sdt_chuan(sdt), 'gmail': [gm.group(1).lower()] if gm else [], 'ghiChu': (sau2[gm.end():] if gm else sau2).strip(),
                     'khoa': khoa, 'combo': combo})
else:
    wb = openpyxl.load_workbook(XLSX, read_only=True, data_only=True)
    ws = wb['ONLINE quý 42026']
    rows = list(ws.iter_rows(values_only=True))
    ngay = None
    for i, r in enumerate(rows[2:], start=3):
        if isinstance(r[0], datetime.datetime): ngay = r[0]
        if not r[3] or not ngay or ngay < TU_NGAY: continue
        SALE.append({'dong': i, 'ngay': ngay.strftime('%d/%m'), 'chot': r[1] or '', 'tinhTrang': (r[2] or '').strip() or '(trống)',
                     'ten': str(r[3]).strip(), 'phanLoai': r[4] or '', 'sdt': sdt_chuan(r[5]),
                     'gmail': [g.lower().strip('. ') for g in re.findall(r'[\w.+-]+@[\w-]+\.[\w.]+', str(r[7] or ''))],
                     'ghiChu': str(r[8] or '').strip(), 'khoa': r[10] or '', 'combo': r[11] or ''})
idx_g, idx_s, idx_t = collections.defaultdict(list), collections.defaultdict(list), collections.defaultdict(list)
for s in SALE:
    for g in s['gmail']: idx_g[g].append(s)
    for p in s['sdt']: idx_s[p].append(s)
    idx_t[bo_dau(s['ten'])].append(s)

def tim_sale(h):
    hit, cach = {}, set()
    for g in h.get('gmail', []):
        for s in idx_g.get(g.lower().strip('. '), []): hit[s['dong']] = s; cach.add('Gmail')
    for p in h.get('sdt', []):
        for s in idx_s.get(p, []): hit[s['dong']] = s; cach.add('SĐT')
    if not hit:
        for s in idx_t.get(bo_dau(h['ten']), []): hit[s['dong']] = s; cach.add('trùng tên (cần kiểm)')
    return sorted(hit.values(), key=lambda s: s['dong']), cach

def link(conv):
    pid, uid = conv.split('_', 1)
    return f'https://pancake.vn/{pid}?c_id={conv}'

out, doi = [], []
for conv, h in KQ.items():
    gv = [b for b in h['bang'] if b['vai'] == 'gv']
    hv = [b for b in h['bang'] if b['vai'] == 'hv' and b['k'] != 'than']
    ev = collections.defaultdict(list)
    for b in gv:
        l = loai(b['k'])
        if l: ev[l].append(b)
    hv_cuoi = [b for b in hv if loai(b['k']) in ('CUOI', 'G2')]
    moi = lambda bs: [b for b in bs if (b['den'] or '') >= MOC_CU]
    g2_moi = moi(ev['G2'])
    g2_ro = len({b['k'] for b in g2_moi}) >= 2 or sum(b['lan'] for b in g2_moi) >= 2
    if moi(ev['CUOI']):
        nhom, lydo = 'A', 'GV đã giao/sửa bài cuối Grade 1'
    elif g2_ro:
        nhom, lydo = 'A', 'GV đã giao/sửa bài Grade 2 sách cũ'
    elif hv_cuoi and (ev['GAN'] or ev['CUOI'] or ev['G2']):
        nhom, lydo = 'A', 'HV tự nói đang ở bài cuối G1, GV đã tới gần cuối'
    elif ev['CUOI'] or ev['G2'] or hv_cuoi:
        nhom, lydo = 'X', 'Có dấu hiệu nhưng cũ (trước 2025) hoặc chỉ một lần nhắc – thầy xem lại'
    elif ev['GAN']:
        nhom, lydo = 'B', 'Đang ở Bài học 10–11 (gần cuối, chưa tới Always With Me)'
    else:
        nhom, lydo = None, ''
    if not nhom and not h['than']: continue
    # bài xa nhất + ngày
    xa = None
    for l in ('G2', 'CUOI', 'GAN'):
        if ev[l]: xa = max(ev[l], key=lambda b: b['den']); break
    sale, cach = tim_sale(h)
    r = {'conv': conv, 'ten': h['ten'], 'nhom': nhom or 'C', 'lydo': lydo or 'Chỉ có lời HV hỏi/than về giáo trình',
         'baiXa': (xa['ten'] + f" ({xa['den']})") if xa else '', 'ma': h.get('ma', []),
         'than': h['than'], 'hvNoi': [b.get('trich', '') for b in hv_cuoi][-2:],
         'chuoi': ' → '.join(b['ten'] for b in sorted([b for l in ('GAN', 'CUOI', 'G2') for b in ev[l]], key=lambda b: b['tu'])[-6:]),
         'sale': [{k: s[k] for k in ('dong', 'ngay', 'chot', 'tinhTrang', 'ten', 'phanLoai', 'ghiChu', 'combo')} for s in sale],
         'cachKhop': sorted(cach), 'link': link(conv), 'loi': h.get('loi')}
    out.append(r)
    if r['nhom'] == 'A': doi.append({'conv': conv, 'ten': h['ten']})

json.dump(doi, open(os.path.join(D, 'doi-tag.json'), 'w'), ensure_ascii=False)
json.dump({'luc': datetime.datetime.now().isoformat(), 'tongQuet': len(KQ), 'sale': len(SALE), 'ds': out}, open(os.path.join(D, 'bao-cao.json'), 'w'), ensure_ascii=False)
c = collections.Counter(r['nhom'] for r in out)
print('Đã quét:', len(KQ), '| nhóm:', dict(c), '| dòng sale từ 22/11:', len(SALE))
print('Nhóm A có trong sale:', sum(1 for r in out if r['nhom'] == 'A' and r['sale']),
      '| tình trạng:', dict(collections.Counter(r['sale'][-1]['tinhTrang'] for r in out if r['nhom'] == 'A' and r['sale'])))

# ---- xuất CSV cho thầy (Excel mở được)
def viec(r):
    s = r['sale'][-1] if r['sale'] else None
    if r['nhom'] == 'A':
        if not s: return 'Đổi tag G2. Không thấy đơn từ 22/11 ⇒ chưa có sách mới để gửi; nếu HV đòi sách thì gửi G2'
        t = bo_dau(s['tinhTrang'])
        if 'len don' in t: return 'GẤP: đơn đã lên, chưa giao ⇒ báo kho đổi sách G1 → G2 trước khi gửi'
        if 'da giao' in t: return 'Sách G1 ĐÃ GIAO ⇒ xin lỗi HV + gửi bù/đổi sang G2 (ghi tab ĐỔI SÁCH)'
        if 'no sach' in t: return 'Đang nợ sách ⇒ khi gửi thì gửi G2, sửa ghi chú đơn'
        if 'khong gh' in t: return 'Không giao hàng ⇒ chỉ đổi tag, không cần gửi sách'
        return 'Cột C trống ⇒ sales ghi rõ gửi sách G2 trước khi lên đơn'
    if r['nhom'] == 'X': return 'Thầy/GV mở hội thoại xem lại rồi quyết'
    if r['nhom'] == 'B': return 'Chưa đổi tag. GV hỏi HV đang ở bài nào; nếu sắp xong G1 thì tạm giữ sách G1 hoặc hỏi ý thầy'
    return 'CSKH trả lời câu hỏi về giáo trình mới'
TEN_NHOM = {'A': 'A. Đã tới cuối G1 / qua G2 → ĐỔI TAG', 'X': 'X. Có dấu hiệu, cần xem lại', 'B': 'B. Gần cuối G1 (Bài 10–11)', 'C': 'C. Chỉ hỏi/than về giáo trình'}
thu = {'A': 0, 'X': 1, 'B': 2, 'C': 3}
ngay_file = datetime.date.today().strftime('%d-%m')
f_csv = os.path.join(GOC, f'bao-cao-doi-tag-G1-G2-{ngay_file}.csv')
with open(f_csv, 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.writer(f)
    w.writerow(['Nhóm', 'Tên Pancake', 'Mã khoá', 'Lý do', 'Bài xa nhất GV đã giao (ngày)', 'Các bài gần đây', 'HV nói', 'Có trong sale từ 22/11?', 'Khớp bằng',
                'STT đơn (22/11→)', 'Ngày chốt', 'Người chốt', 'Cột C – Tình trạng', 'Combo sách', 'Ghi chú sale', 'Việc cần làm', 'Link Pancake'])
    for r in sorted(out, key=lambda r: (thu[r['nhom']], r['ten'])):
        s = r['sale'][-1] if r['sale'] else {}
        hv = ' | '.join([t['trich'][:160].replace('\n', ' ') for t in r['than']] + [x[:160].replace('\n', ' ') for x in r['hvNoi']])
        w.writerow([TEN_NHOM[r['nhom']], r['ten'], ', '.join(r['ma']), r['lydo'], r['baiXa'], r['chuoi'], hv, 'Có' if s else 'Không', ', '.join(r['cachKhop']),
                    ', '.join(str(x['dong']) for x in r['sale']), s.get('ngay', ''), s.get('chot', ''), s.get('tinhTrang', ''), s.get('combo', ''), s.get('ghiChu', ''), viec(r), r['link']])
print('CSV:', f_csv)
