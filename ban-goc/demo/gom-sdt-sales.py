"""Gom SĐT từ file Sales LEGATO (các tab ONLINE) theo Gmail. CHỈ ĐỌC, chạy trên máy Thầy Minh.
Đầu vào: copilot/data-private/ho-so-hoc-vien/sales-legato.xlsx (Thầy tải về từ Google Sheet)
Đầu ra:  copilot/data-private/ho-so-hoc-vien/sdt-sales.json  {gmail: [sđt mới nhất trước]}
Chỉ in số đếm, không in tên / SĐT / Gmail.
Cách chạy: python3 -I demo/gom-sdt-sales.py [thư-mục-openpyxl]
"""
import sys, os, re, json, datetime, collections
if len(sys.argv) > 1:
    sys.path.insert(0, sys.argv[1])
import openpyxl

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(GOC, 'copilot', 'data-private', 'ho-so-hoc-vien')
COT_NGAY, COT_SDT, COT_GMAIL = 0, 5, 7


def tach_sdt(v):
    """Một ô có thể chứa nhiều số, có dấu cách/chấm, thiếu số 0 đầu, hoặc +84."""
    if v is None:
        return [], 0
    s = str(int(v)) if isinstance(v, (int, float)) else str(v)
    ra, hong = [], 0
    for tok in re.split(r'[/,;|\n]|\s-\s|hoặc|hoac', s):
        d = re.sub(r'\D', '', tok)
        if not d:
            continue
        if d.startswith('84') and len(d) == 11:
            d = '0' + d[2:]
        elif len(d) == 9 and d[0] in '35789':
            d = '0' + d
        if re.fullmatch(r'0\d{9}', d):
            ra.append(d)
        else:
            hong += 1
    return ra, hong


def main():
    wb = openpyxl.load_workbook(os.path.join(D, 'sales-legato.xlsx'), read_only=True, data_only=True)
    tabs = [n for n in wb.sheetnames if n.upper().startswith('ONLINE')]
    theo = collections.defaultdict(list)  # gmail -> [(ngày, sđt)]
    dem = collections.Counter()
    for n in tabs:
        for r in wb[n].iter_rows(min_row=3, max_col=8, values_only=True):
            gm = str(r[COT_GMAIL] or '').strip().lower()
            ds, hong = tach_sdt(r[COT_SDT])
            if not gm and not ds:
                continue
            dem['dòng có dữ liệu'] += 1
            dem['ô SĐT không đọc được'] += hong
            if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', gm):
                dem['dòng không có Gmail hợp lệ'] += 1
                continue
            if not ds:
                dem['dòng có Gmail nhưng không có SĐT'] += 1
                continue
            ngay = r[COT_NGAY]
            k = ngay.toordinal() if isinstance(ngay, (datetime.date, datetime.datetime)) else 0
            for x in ds:
                theo[gm].append((k, x))
    ra = {}
    for gm, ds in theo.items():
        ds.sort(key=lambda t: -t[0])
        ra[gm] = list(dict.fromkeys(x for _, x in ds))
    json.dump(ra, open(os.path.join(D, 'sdt-sales.json'), 'w', encoding='utf-8'))
    print('Tab ONLINE:', len(tabs))
    for k, v in dem.most_common():
        print('  ', k, v)
    print('Gmail có SĐT:', len(ra), '| có từ 2 số trở lên:', sum(1 for v in ra.values() if len(v) > 1))


if __name__ == '__main__':
    main()
