"""Rút số THẬT của tab "Tháng 112026" trong file xlsx Đăng ký ca: giờ và WU từng ca, từng ngày, từng GV
(Bảng 1 FK:HB, Bảng 2 HC:IT), kèm số sheet tự tính (Bảng 7, khối thi đua) để web đối chiếu tới từng đồng.
Dùng: from nap_ca_that import doc_ca  (nap-ho-so-that.py gọi khi ghi Dang-ky-ca.html), hoặc chạy riêng để in bảng đối chiếu.
Không cần openpyxl: đọc thẳng XML trong file xlsx, lấy giá trị đã tính sẵn lúc tải file về.
"""
import zipfile, re, html, sys, os, glob, json
GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAB = 'Tháng 112026'
NGAY_DAU = 46328  # 02/11/2026 theo số ngày của sheet
TEN = {'Trần Huy': 'Huy', 'Thành Vinh': 'Th.Vinh', 'Đức Hiếu': 'Hiếu', 'Vĩnh Thiệu': 'Thiệu', 'Phú Trung': 'Trung',
       'Tuấn Vinh': 'T.Vinh', 'Minh Thư': 'Thư', 'Gia Hoà': 'Hoà', 'Xuân Nhiên': 'Nhiên', 'Công Nguyên': 'Nguyên', 'Ngọc Mỹ': 'Mỹ'}
# 29/11 thầy báo: đã nghỉ (kicked). Sheet còn tên thì bỏ qua lặng lẽ, không đếm là "chưa có trong danh sách".
DA_NGHI = {'Phương', 'Hằng'}

def file_moi_nhat():
    ds = glob.glob(os.path.join(GOC, 'Đăng ký ca - Team GV*.xlsx')) + glob.glob(os.path.expanduser('~/Desktop/Đăng ký ca - Team GV*.xlsx')) + glob.glob(os.path.expanduser('~/Downloads/Đăng ký ca - Team GV*.xlsx'))
    return max(ds, key=os.path.getmtime) if ds else None

def col(c):
    n = 0
    for ch in c: n = n * 26 + ord(ch) - 64
    return n
def ten_cot(n):
    s = ''
    while n: n, r = divmod(n - 1, 26); s = chr(65 + r) + s
    return s

def ds_tab(path):
    wb = zipfile.ZipFile(path).read('xl/workbook.xml').decode()
    return re.findall(r'<(?:\w+:)?sheet [^>]*name="([^"]+)"', wb)

def doc_o(path, tab=TAB):
    z = zipfile.ZipFile(path)
    ss = re.findall(r'<si>(.*?)</si>', z.read('xl/sharedStrings.xml').decode(), re.S)
    ss = [html.unescape(''.join(re.findall(r'<t[^>]*>(.*?)</t>', x, re.S))) for x in ss]
    wb = z.read('xl/workbook.xml').decode()
    rid = dict(re.findall(r'<(?:\w+:)?sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"', wb))[tab]
    rels = {}
    for m in re.finditer(r'<Relationship [^>]*>', z.read('xl/_rels/workbook.xml.rels').decode()):
        rels[re.search(r'Id="([^"]+)"', m.group(0)).group(1)] = re.search(r'Target="([^"]+)"', m.group(0)).group(1)
    t = rels[rid].lstrip('/'); t = t if t.startswith('xl/') else 'xl/' + t
    C = {}
    for c in re.finditer(r'<c r="([A-Z]+\d+)"([^>]*?)(?:/>|>(.*?)</c>)', z.read(t).decode(), re.S):
        r, attr, body = c.groups()
        v = re.search(r'<v>(.*?)</v>', body or '', re.S)
        if not v: continue
        val = v.group(1)
        if 't="s"' in attr: val = ss[int(val)]
        elif 't="str"' in attr or 't="e"' in attr: val = html.unescape(val)
        else:
            try: val = float(val)
            except ValueError: pass
        C[r] = val
    return C

def so(v):
    return v if isinstance(v, float) else 0.0

def doc_ca(path=None):
    """28/11: đọc MỌI tab tháng từ tháng 11 trở đi (Tháng 112026, Tháng 122026, ...), nối thành một dãy ngày liền
    kể từ 02/11/2026. Tab tháng 11 có 4 tuần, tháng 12 có 5 tuần (30/11 → 03/01). Mỗi tuần 38 dòng như nhau."""
    path = path or file_moi_nhat()
    tabs = []
    for t in ds_tab(path):
        m = re.fullmatch(r'Tháng (\d{1,2})/?(20\d\d)', t)  # 01/12: sheet đổi tên tab thành "Tháng 12/2026", nhận cả kiểu cũ "Tháng 122026"
        if not m: continue
        C = doc_o(path, t)
        a4 = C.get('A4')
        if not isinstance(a4, float) or a4 < NGAY_DAU: continue
        so_tuan = 0
        while isinstance(C.get('A' + str(4 + 38 * so_tuan)), float): so_tuan += 1
        tabs.append((int(a4), t, int(m.group(1)), C, so_tuan))
    tabs.sort()
    assert tabs and tabs[0][0] == NGAY_DAU, 'Không thấy tab Tháng 11/2026'
    hom_nay = int(so(tabs[0][3].get('FG1'))) - NGAY_DAU  # ô TODAY của sheet lúc tải file
    W = (tabs[-1][0] - NGAY_DAU) // 7 + tabs[-1][4]  # tổng số tuần
    N = W * 7
    gv, dy, du, kiem, giai, lich, thang, bo_qua = {}, {}, {}, [], [], {}, [], set()
    ngan = {v: k for k, v in TEN.items()}
    GIO = [8, 9, 10, 11, None, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1, 2]
    for a4, tab, so_thang, C, so_tuan in tabs:
        w0 = (a4 - NGAY_DAU) // 7
        thang.append({'ten': 'Tháng %d' % so_thang, 'tu': w0 * 7, 'den': (w0 + so_tuan) * 7 - 1, 'tuan': [w0, w0 + so_tuan - 1]})
        for wl in range(so_tuan):
            w = w0 + wl
            for i in range(12):
                r = 6 + 38 * wl + i
                ten = C.get('DV' + str(r))
                if not isinstance(ten, str) or not ten.strip(): continue
                if ten.strip() not in TEN:
                    if ten.strip() not in DA_NGHI: bo_qua.add(ten.strip())
                    continue
                n = ten.strip()  # 28/11: web dùng luôn họ tên của sheet (tên đệm + tên)
                ds = gv.setdefault(n, [[[0, 0] for _ in range(5)] for _ in range(N)])
                dd = du.setdefault(n, ['0'] * N)
                for d in range(7):
                    for ci in range(5):
                        g = so(C.get(ten_cot(col('FL') + 6 * d + ci) + str(r)))
                        u = so(C.get(ten_cot(col('HD') + 6 * d + ci) + str(r)))
                        ds[w * 7 + d][ci] = [g, round(u, 2)]
                    # cột EC của sheet: một ngày 'xong' khi đủ 5 ô WU là số (COUNT(HD:HH)=5)
                    dd[w * 7 + d] = '1' if all(isinstance(C.get(ten_cot(col('HD') + 6 * d + ci) + str(r)), float) for ci in range(5)) else '0'
                # giờ thưởng theo mã hệ số GV gõ: CHỈ luật tháng 11 (không hồi tố); tháng sau web tự tính
                dy.setdefault(n, [None] * W)[w] = so(C.get('DY' + str(r))) if so_thang == 11 else None
                kiem.append({'n': n, 'w': w, 'a': C.get('PA' + str(r)), 'gioThuong': C.get('PC' + str(r)), 'b': C.get('PF' + str(r))})
            b = 19 + 38 * wl
            giai.append({'w': w, 'wu': [C.get('EB' + str(b)), C.get('EE' + str(b + 1))], 'hs': [C.get('EB' + str(b + 3)), C.get('EE' + str(b + 4))]})
            # Lưới đăng ký theo giờ (Lịch làm): dòng 5 = tên GV, dòng 6–25 = giờ 8h…3h (dòng 10 nghỉ trưa);
            # mỗi ngày 16 cột từ C: 12 cột GV, cột thứ 13 = GV phụ trách check.
            for d in range(7):
                c0 = col('C') + 16 * d
                ten_cot_gv = {}
                for j in range(12):
                    t = str(C.get(ten_cot(c0 + j) + str(5 + 38 * wl)) or '').strip()
                    if t and t not in ngan and t not in DA_NGHI: bo_qua.add(t)
                    ten_cot_gv[c0 + j] = ngan.get(t)
                ngay = {'gv': {}, 'ck': {}}
                for k, h in enumerate(GIO):
                    if h is None: continue
                    r = 6 + 38 * wl + k
                    for cc, n in ten_cot_gv.items():
                        v = C.get(ten_cot(cc) + str(r))
                        if n and isinstance(v, str) and v.strip().lower().startswith('x'):
                            ngay['gv'].setdefault(n, []).append(h)
                    ck = ngan.get(str(C.get(ten_cot(c0 + 12) + str(r)) or '').strip())
                    if ck: ngay['ck'][h] = ck
                lich[w * 7 + d] = ngay
    return {'nguon': os.path.basename(path), 'homNay': hom_nay, 'soTuan': W, 'thang': thang, 'gv': gv, 'dy': dy,
            'du': {k: ''.join(v) for k, v in du.items()}, 'kiem': kiem, 'giai': giai, 'lich': lich, 'boQua': sorted(bo_qua)}

def chen(html_ca, path=None):
    """Nhúng số thật vào bản Đăng ký ca (chỉ số giờ/WU theo ca; số đối chiếu không nhúng)."""
    d = doc_ca(path)
    nhung = {'nguon': d['nguon'], 'homNay': d['homNay'], 'soTuan': d['soTuan'], 'thang': d['thang'], 'gv': d['gv'], 'dy': d['dy'], 'du': d['du'], 'lich': d['lich']}
    js = json.dumps(nhung, ensure_ascii=False, separators=(',', ':'))
    moc = '<script>\n(function(){\n'
    assert html_ca.count(moc) == 1, 'Không tìm thấy chỗ chèn số ca thật'
    return html_ca.replace(moc, '<script>window.CA_THAT=' + js + ';</script>\n' + moc), d

if __name__ == '__main__':
    d = doc_ca(sys.argv[1] if len(sys.argv) > 1 else None)
    print('Nguồn:', d['nguon'], '| ô TODAY của sheet: ngày thứ', d['homNay'], 'tính từ 02/11')
    print('GV:', len(d['gv']), '| tuần:', d['soTuan'], '|', ', '.join('%s %d–%d' % (t['ten'], t['tu'], t['den']) for t in d['thang']))
    if d['boQua']: print('Tên trên sheet chưa có trong danh sách nhân sự (bỏ qua):', len(d['boQua']))
    for k in d['kiem']:
        if k['w'] < 2: print(k)
    for g in d['giai']: print(g)
