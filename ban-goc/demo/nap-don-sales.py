"""29/11 thầy: "Đã chốt mà chưa có hồ sơ" — đọc đơn ONLINE trong sheet Sales LEGATO (CHỈ ĐỌC) để web Hồ sơ tự thấy
học viên đã trả tiền (nhất là khoá gia hạn Black Friday để "chưa kích hoạt") mà chưa ai tạo hồ sơ.
Đầu vào: copilot/data-private/ho-so-hoc-vien/sales-legato.xlsx (tiện ích Trợ lý tải mỗi sáng, hoặc thầy tải tay)
Đầu ra:  copilot/data-private/ho-so-hoc-vien/don-sales.json
  {luc, file, tu, tab:[...], ds:[[ngày(số ngày từ 1970), người chốt, tình trạng, tên, phân loại, sđt, gmail, thời lượng, mã dòng]]}
Chỉ lấy các tab "ONLINE quý Qyyyy" có đơn trong 270 ngày gần nhất. Chỉ in số đếm, không in tên / SĐT / Gmail.
Cách chạy: python3 -I demo/nap-don-sales.py [file.xlsx] [thư-mục-openpyxl]
"""
import sys, os, re, json, datetime
GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(GOC, 'copilot', 'data-private', 'ho-so-hoc-vien')
F = sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'sales-legato.xlsx')
sys.path.insert(0, sys.argv[2] if len(sys.argv) > 2 else os.path.join(GOC, 'copilot', '.py-lib'))
import openpyxl

SO_NGAY = 270
EPOCH = datetime.date(1970, 1, 1)
# Cột tab ONLINE: A Ngày (chỉ ghi ở dòng đầu mỗi ngày), B Người chốt, C Tình trạng, D Tên, E Phân loại, F SĐT, H Gmail, J Thời lượng
A, B, C, DT, E, SDT, H, J = 0, 1, 2, 3, 4, 5, 7, 9


def ngay(v):
    if isinstance(v, datetime.datetime):
        return v.date()
    if isinstance(v, datetime.date):
        return v
    if isinstance(v, str):
        m = re.match(r'\s*(\d{1,2})/(\d{1,2})/(\d{4})', v)
        if m:
            try:
                return datetime.date(int(m[3]), int(m[2]), int(m[1]))
            except ValueError:
                return None
    return None


def sdt(v):
    if v is None:
        return ''
    s = str(int(v)) if isinstance(v, (int, float)) else str(v)
    d = re.sub(r'\D', '', s.split('/')[0])
    if d.startswith('84') and len(d) == 11:
        d = '0' + d[2:]
    elif len(d) == 9 and d[0] in '35789':
        d = '0' + d
    return d


def chu(v):
    return re.sub(r'\s+', ' ', str(v)).strip() if v is not None else ''


def main():
    hom_nay = datetime.date.today()
    tu = hom_nay - datetime.timedelta(days=SO_NGAY)
    wb = openpyxl.load_workbook(F, read_only=True, data_only=True)
    tabs = []
    for ws in wb.worksheets:
        m = re.fullmatch(r'ONLINE quý ([1-4])(\d{4})', ws.title.strip())
        if not m:
            continue
        q, y = int(m[1]), int(m[2])
        het_quy = datetime.date(y + (q == 4), 1 if q == 4 else 3 * q + 1, 1)
        if het_quy > tu:
            tabs.append(ws)
    ds, bo = [], {'thieu_ngay': 0, 'cu': 0}
    for ws in tabs:
        hien = None
        for i, r in enumerate(ws.iter_rows(values_only=True), 1):
            r = list(r) + [None] * 12
            n = ngay(r[A])
            if n:
                hien = n
            if not any(r[B:J + 1]) or chu(r[B]) in ('Người chốt', '') and not r[H]:
                continue
            if chu(r[E]) not in ('Khách mới', 'Khách quay lại'):
                continue
            if hien is None:
                bo['thieu_ngay'] += 1
                continue
            if hien < tu:
                bo['cu'] += 1
                continue
            ds.append([(hien - EPOCH).days, chu(r[B]), chu(r[C]), chu(r[DT]), chu(r[E]), sdt(r[SDT]),
                       chu(r[H]).replace(' ', '').lower(), chu(r[J]), f'{ws.title.strip()}!{i}'])
    ds.sort(key=lambda x: x[0])
    ra = {'luc': datetime.datetime.fromtimestamp(os.path.getmtime(F)).isoformat(timespec='minutes'),
          'docLuc': datetime.datetime.now().isoformat(timespec='minutes'),
          'tu': (tu - EPOCH).days, 'tab': [w.title.strip() for w in tabs], 'ds': ds}
    out = os.path.join(D, 'don-sales.json')
    json.dump(ra, open(out + '.tam', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    os.replace(out + '.tam', out)
    qua = sum(1 for x in ds if x[4] == 'Khách quay lại')
    print(f'Đơn Sales: {len(ds)} đơn ({qua} khách quay lại) từ {len(tabs)} tab, bỏ {bo["thieu_ngay"]} dòng thiếu ngày; '
          f'thiếu Gmail {sum(1 for x in ds if "@" not in x[6])}; file sheet lúc {ra["luc"]}')


main()
