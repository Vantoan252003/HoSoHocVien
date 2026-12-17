"""Nạp dữ liệu thật từ sheet HỒ SƠ HỌC VIÊN vào bản thử giao diện.

Chỉ chạy trên máy Thầy Minh. File kết quả chứa thông tin học viên thật,
nên được ghi vào copilot/data-private/ (không lên git, không gửi cho ai).
Script chỉ in ra số đếm, không in tên / Gmail / ghi chú của học viên.

Cách chạy (cần openpyxl):
  python3 -I demo/nap-ho-so-that.py "HỒ SƠ HỌC VIÊN PIANO ONLINE 2026.xlsx" [thư-mục-openpyxl]
"""
import sys, os, json, re, datetime

if len(sys.argv) > 2:
    sys.path.insert(0, sys.argv[2])
import openpyxl
from openpyxl.utils import column_index_from_string as ci

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAU = os.path.join(GOC, 'demo', 'ho-so-hoc-vien-thu.html')
RA_DIR = os.path.join(GOC, 'copilot', 'data-private', 'ho-so-hoc-vien')
RA = os.path.join(RA_DIR, 'Ho-so-hoc-vien-DU-LIEU-THAT.html')
EPOCH = datetime.datetime(1970, 1, 1)


TAG_BL = {'LON': 136, 'NHO': 73}
CHU = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
MA_RE = re.compile(r'[A-Z]\d{5}')


def so_ma(m):
    """Mã khoá → số thứ tự: A00000 = 0, A99999 = 99999, B00000 = 100000…"""
    return CHU.index(m[0]) * 100000 + int(m[1:])


def them_pancake(data):
    """Nếu đã chạy nối Pancake và thử tự dò: chèn tên Pancake, tag bảo lưu và kết quả dò vào bản web.
    Chỉ in số đếm."""
    f_noi = os.path.join(RA_DIR, 'noi-pancake.json')
    if not os.path.exists(f_noi):
        return
    noi = json.load(open(f_noi, encoding='utf-8'))
    can = {v['conv'] for v in noi.values()}
    ten, sdt_conv, theo_nguoi, nguoi_conv = {}, {}, {}, {}
    f_hoi = os.path.join(RA_DIR, 'pancake-hoi-thoai.json')
    if os.path.exists(f_hoi):
        pk_ma, sdt_conv, theo_nguoi, nguoi_conv = [], {}, {}, {}
        for c in json.load(open(f_hoi, encoding='utf-8')):
            if c['conv'] in can:
                ten[c['conv']] = c['ten'] or ''
            # SĐT gom theo người: mọi hội thoại (tin nhắn, bình luận) của cùng psid trên cùng Page
            sdt_conv[c['conv']] = c.get('sdt') or []
            k = (c['page'], c.get('psid')) if c.get('psid') else None
            nguoi_conv[c['conv']] = k
            if k:
                theo_nguoi.setdefault(k, []).extend(c.get('sdt') or [])
            pk_ma += [so_ma(m) for m in c['ma'] if MA_RE.fullmatch(m)]
        if pk_ma:
            data['maMax'] = max(data.get('maMax', -1), max(pk_ma))
            print('Mã lớn nhất trong ghi chú Pancake:', CHU[max(pk_ma) // 100000] + str(max(pk_ma) % 100000).zfill(5))
    def sdt(conv):
        ds = list(sdt_conv.get(conv, [])) + list(theo_nguoi.get(nguoi_conv.get(conv), []))
        return list(dict.fromkeys(ds))[:4]
    data['pk'] = {ma: [ten.get(v['conv'], ''), 1 if TAG_BL[v['page']] in (v['tags'] or []) else 0, v['page'], sdt(v['conv']), v['conv']]
                  for ma, v in noi.items()}
    print('Hồ sơ có SĐT từ Pancake:', sum(1 for x in data['pk'].values() if x[3]), '/', len(data['pk']))
    f_kq, f_viec = os.path.join(RA_DIR, 'thu-tu-dong-ketqua.json'), os.path.join(RA_DIR, 'thu-tu-dong-viec.json')
    if os.path.exists(f_kq) and os.path.exists(f_viec):
        kq = json.load(open(f_kq, encoding='utf-8'))
        viec = json.load(open(f_viec, encoding='utf-8'))
        data['den'] = [[t['ma'], t['loai'], t['D'], int(t['coTinNV']), int(t['khopTu']), t['ngayKhop'], int(t['banHangLoat'])]
                       for t in kq if t['docDuoc']]
        data['denTu'], data['denDen'] = min(t['D'] for t in viec), max(t['D'] for t in viec)
        data['denDoc'] = (datetime.datetime.fromtimestamp(os.path.getmtime(f_kq)) - EPOCH).days
        print('Pancake: nối', len(data['pk']), 'hồ sơ | kết quả dò', len(data['den']), 'việc')


def them_dx(data):
    """Đề xuất bảo lưu từ Pancake (scripts/ho-so/quet-de-xuat-bao-luu.mjs). Nhúng bản chụp; trang mở qua 127.0.0.1 tự đọc lại file mới mỗi phút."""
    f = os.path.join(RA_DIR, 'de-xuat-bl.json')
    if not os.path.exists(f):
        print('Đề xuất bảo lưu: chưa có de-xuat-bl.json'); return
    data['dx'] = json.load(open(f, encoding='utf-8'))
    print('Đề xuất bảo lưu: nhúng', len(data['dx']['ds']), 'học viên, đọc lúc', data['dx']['luc'][:16])


def them_td(data):
    """Tiến độ bài học từ Pancake (copilot/scripts/ho-so/tien-do-bai.mjs). Chỉ có tên bài + ngày, không có chữ tin nhắn. Trang mở qua 127.0.0.1 tự đọc lại file mới."""
    f = os.path.join(RA_DIR, 'tien-do.json')
    if not os.path.exists(f):
        print('Tiến độ bài: chưa có tien-do.json'); return
    data['td'] = json.load(open(f, encoding='utf-8'))
    print('Tiến độ bài: nhúng', len(data['td']['ma']), 'mã khoá, quét lúc', data['td']['luc'][:16])


def them_gh(data):
    """29/11: dấu hiệu gia hạn đọc từ Pancake (copilot/scripts/ho-so/gia-han-pancake.mjs): chỉ ngày + loại, không có chữ tin. Web tự kết luận Đã/Không gia hạn."""
    f = os.path.join(RA_DIR, 'gia-han.json')
    if not os.path.exists(f):
        print('Gia hạn: chưa có gia-han.json'); return
    data['gh'] = json.load(open(f, encoding='utf-8'))
    print('Gia hạn: nhúng dấu hiệu của', len(data['gh']['ma']), 'mã khoá, đọc lúc', data['gh']['luc'][:16])


def them_dh(data):
    """12/12 thầy: huy hiệu "được lên Khoá Đồng Hành". Chỉ nhúng mã khoá đã được thầy duyệt
    (copilot/data-private/dong-hanh/duoc-len.json). Web tự gom theo người và tự xét khoá nào còn hạn tới 01/01/2027."""
    f = os.path.join(GOC, 'copilot', 'data-private', 'dong-hanh', 'duoc-len.json')
    if not os.path.exists(f):
        print('Đồng Hành: chưa có duoc-len.json'); return
    d = json.load(open(f, encoding='utf-8'))
    data['dh'] = sorted({str(m).strip().upper() for m in d.get('ma') or [] if str(m).strip()})
    print('Đồng Hành: nhúng', len(data['dh']), 'mã khoá được lên' + ('' if d.get('duyet') else ' (danh sách chưa ghi ngày duyệt)'))


def them_gop(data):
    """28/11: cặp mã khoá cùng một học viên nhưng khác Gmail, đã xác minh bằng ghi chú Pancake (gop-hoc-vien.json). Web gộp vào một hồ sơ."""
    f = os.path.join(RA_DIR, 'gop-hoc-vien.json')
    if not os.path.exists(f):
        return
    cap = json.load(open(f, encoding='utf-8'))['cap']
    data['gop'] = [[c['a'], c['b']] for c in cap]
    print('Gộp học viên khác Gmail (xác minh qua Pancake):', len(cap), 'cặp')


def them_sales(data):
    """SĐT từ file Sales LEGATO (đã gom bằng demo/gom-sdt-sales.py), nối theo Gmail. Chỉ in số đếm."""
    f = os.path.join(RA_DIR, 'sdt-sales.json')
    if not os.path.exists(f):
        return
    sales = json.load(open(f, encoding='utf-8'))

    def gon(g):
        # Gmail bỏ qua dấu chấm, dấu cách, phần +..., và lỗi gõ đuôi (gmial, gmai.com, googlemail)
        g = re.sub(r'\s', '', g)
        if '@' not in g:
            return g
        u, d = g.split('@', 1)
        if d == 'googlemail.com' or d.startswith(('gmai', 'gmal', 'gmial')):
            d = 'gmail.com'
        return u.split('+')[0].replace('.', '') + '@' + d
    theo_gon = {}
    for g, ds in sales.items():
        theo_gon.setdefault(gon(g), []).extend(ds)
    gm = {(r[2] or '').strip().lower() for r in data['hv']} - {''}
    data['sdtS'] = {}
    lech = 0
    for g in gm:
        ds = sales.get(g)
        if not ds and theo_gon.get(gon(g)):
            ds, lech = theo_gon[gon(g)], lech + 1
        if ds:
            data['sdtS'][g] = list(dict.fromkeys(ds))[:4]
    print('Gmail khớp nhờ bỏ dấu chấm / sửa lỗi gõ đuôi:', lech)
    co_s = sum(1 for r in data['hv'] if (r[2] or '').strip().lower() in data['sdtS'])
    pk = data.get('pk', {})
    co_p = {r[0] for r in data['hv'] if pk.get(r[0]) and pk[r[0]][3]}
    chi_p = sum(1 for r in data['hv'] if r[0] in co_p and (r[2] or '').strip().lower() not in data['sdtS'])
    hai = [r for r in data['hv'] if r[0] in co_p and (r[2] or '').strip().lower() in data['sdtS']]
    khop = sum(1 for r in hai if set(pk[r[0]][3]) & set(data['sdtS'][(r[2] or '').strip().lower()]))
    print('SĐT Sales: Gmail khớp', len(data['sdtS']), '/', len(gm), '| hồ sơ có số Sales', co_s, '/', len(data['hv']))
    print('   chỉ có số Pancake:', chi_p, '| không có số nào:', len(data['hv']) - co_s - chi_p)
    print('   có cả hai nguồn:', len(hai), '| trong đó trùng ít nhất 1 số:', khop)


def ngay(v):
    if isinstance(v, datetime.datetime):
        return (v - EPOCH).days
    if isinstance(v, datetime.date):
        return (datetime.datetime(v.year, v.month, v.day) - EPOCH).days
    return None


def so(v):
    if isinstance(v, (int, float)):
        return int(v)
    if isinstance(v, str) and re.fullmatch(r'-?\d+', v.strip()):
        return int(v.strip())
    return 0


def chu(v):
    return v.strip() if isinstance(v, str) else ''


def ghi_chu_o(c):
    if c.comment and c.comment.text:
        return c.comment.text.strip().split('\n')[0][:40]
    return ''


def doc_so(duong_dan, nguon=''):
    """Đọc một sổ HỒ SƠ HỌC VIÊN (2026 hoặc sổ lưu trữ cũ, cùng cấu trúc cột). nguon = '' (sổ chính) hoặc năm sổ cũ."""
    wb = openpyxl.load_workbook(duong_dan, data_only=True)
    ngay_xuat = ngay(wb['Dữ liệu tổng quan']['AI1'].value)
    bl_ws = wb['Danh sách bảo lưu']
    DOT = [('I', 'J'), ('R', 'S'), ('AA', 'AB'), ('AJ', 'AK'), ('AS', 'AT'),
           ('BB', 'BC'), ('BK', 'BL'), ('BT', 'BU'), ('CC', 'CD')]
    THEM = [('Q', 'Nghỉ lễ'), ('R', 'Bảo trì'), ('S', 'Đền bù'), ('T', 'Tặng thêm')]
    out, dem = [], {'bo_qua_dong_trong': 0, 'bl_dot': 0, 'bl_dong_lech': 0}
    for goi in ('20W', '12W', '8W'):
        ws = wb[goi]
        for r in range(4, ws.max_row + 1):
            g = lambda c: ws.cell(r, ci(c))
            if all(g(c).value in (None, '') for c in ('B', 'D', 'J')):
                dem['bo_qua_dong_trong'] += 1
                continue
            them = []
            for c, loai in THEM:
                n = so(g(c).value)
                if n:
                    them.append([loai, n, ghi_chu_o(g(c)) or loai])
            bl, blgc = [], ''
            if goi == '20W':
                # Tab bảo lưu khớp với tab 20W theo số dòng; kiểm tra mã khoá cho chắc
                if chu(bl_ws.cell(r, ci('C')).value) != chu(g('G').value):
                    dem['bl_dong_lech'] += 1
                else:
                    for a, b in DOT:
                        s, e = ngay(bl_ws.cell(r, ci(a)).value), ngay(bl_ws.cell(r, ci(b)).value)
                        if s is not None and e is not None:
                            bl.append([s, e])
                    dem['bl_dot'] += len(bl)
                    blgc = chu(bl_ws.cell(r, ci('CL')).value)
            aq, ar = g('AQ').value, g('AR').value
            out.append([
                chu(g('G').value), chu(g('B').value) or chu(g('C').value), chu(g('D').value), goi,
                chu(g('H').value), chu(g('E').value), ngay(g('J').value), ngay(g('K').value),
                so(g('P').value), them, bl,
                -1 if chu(aq) == '-' else ngay(aq), -1 if chu(ar) == '-' else ngay(ar),
                chu(g('AT').value) or None, chu(g('AL').value), blgc,
                ngay(g('M').value), chu(g('A').value),
                chu(g('C').value), chu(g('I').value),
                (g('B').comment.text.strip().replace('\n', ' ')[:200] if g('B').comment and g('B').comment.text else ''),
                nguon,
            ])
    # Mọi mã có trong sheet, kể cả mã gõ sẵn ở dòng chưa dùng: mã mới phải lớn hơn tất cả
    ma_sheet = [so_ma(chu(wb[g].cell(r, ci('G')).value)) for g in ('20W', '12W', '8W')
                for r in range(4, wb[g].max_row + 1) if MA_RE.fullmatch(chu(wb[g].cell(r, ci('G')).value))]
    return out, ma_sheet, ngay_xuat, dem


def so_luu_tru():
    """Sổ cũ thầy đặt ở thư mục dự án, tên dạng "[Archive] HỒ SƠ HỌC VIÊN PIANO ONLINE 2024.xlsx" (28/11: sổ 2024)."""
    import glob
    ra = []
    for f in sorted(glob.glob(os.path.join(GOC, '[[]Archive[]] HỒ SƠ HỌC VIÊN*.xlsx'))):
        m = re.search(r'(20\d\d)\.xlsx$', f)
        if m:
            ra.append((f, m.group(1)))
    return ra


def main():
    out, ma_sheet, ngay_xuat, dem = doc_so(sys.argv[1])
    # 28/11 thầy: nạp thêm sổ lưu trữ cũ để học viên có đủ các lần đăng ký / gia hạn trước đó.
    # - Mã trùng y hệt (cùng Gmail) đã có trong sổ 2026: bỏ bản cũ.
    # - Mã cũ đã được dùng lại cho NGƯỜI KHÁC ở sổ 2026: giữ, đổi thành "A05978·2024" để không nhập nhằng với người đang dùng mã.
    theo_ma = {}
    for x in out:
        theo_ma.setdefault(x[0], set()).add((x[2] or '').strip().lower())
    for f, nam in so_luu_tru():
        cu, ma_cu, _, dem_cu = doc_so(f, nam)
        bo = doi = 0
        gm_moi = {(x[2] or '').strip().lower() for x in out} - {''}
        for x in cu:
            gm = (x[2] or '').strip().lower()
            if x[0] in theo_ma:
                if gm in theo_ma[x[0]]:
                    bo += 1
                    continue
                x[0] = x[0] + '·' + nam
                doi += 1
            out.append(x)
        ma_sheet += ma_cu
        noi = len({(x[2] or '').strip().lower() for x in cu} & gm_moi)
        print(f'Sổ {nam}: {len(cu)} lần đăng ký | bỏ {bo} bản trùng | {doi} mã đã dùng lại cho người khác (thêm ·{nam}) | {noi} học viên có cả ở sổ 2026')
        for k in dem:
            dem[k] += dem_cu[k]
    data = {'ngay': ngay_xuat, 'hv': out, 'maMax': max(ma_sheet)}
    print('Mã có trong sheet (kể cả gõ sẵn):', len(ma_sheet), '| lớn nhất:', CHU[max(ma_sheet) // 100000] + str(max(ma_sheet) % 100000).zfill(5))
    them_pancake(data)
    them_sales(data)
    them_dx(data)
    them_td(data)
    them_gh(data)
    them_gop(data)
    them_dh(data)
    import importlib.util as _iu
    _sp3 = _iu.spec_from_file_location('xuat_the_hv', os.path.join(GOC, 'demo', 'xuat-the-hv.py'))
    _m3 = _iu.module_from_spec(_sp3); _sp3.loader.exec_module(_m3)
    _m3.xuat(data, RA_DIR)  # 28/11: thẻ học viên cho khung Trợ lý trên Pancake
    js = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    html = open(MAU, encoding='utf-8').read()
    moc = '<script>\n/* ===== Ngày ===== */'
    assert html.count(moc) == 1, 'Không tìm thấy chỗ chèn dữ liệu trong bản thử'
    html = html.replace(moc, '<script>window.DU_LIEU_THAT=' + js + ';</script>\n' + moc)
    # 12/12 thầy: luật gói ở một file chung, web đọc window.LUAT_GOI (không viết cứng trong bản thử nữa)
    luat = json.load(open(os.path.join(GOC, 'copilot', 'data', 'luat-goi.json'), encoding='utf-8'))
    html = html.replace(moc, '<script>window.LUAT_GOI=' + json.dumps(luat, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';</script>\n' + moc)
    # 29/11 thầy: đơn Sales (sheet Sales LEGATO, demo/nap-don-sales.py) để web thấy "đã chốt mà chưa có hồ sơ".
    # Để trong khối riêng có dấu mốc: bộ gửi GV (lam-ban-gui-gv-that.py) cắt bỏ khối này.
    f_don = os.path.join(RA_DIR, 'don-sales.json')
    if os.path.exists(f_don):
        don = open(f_don, encoding='utf-8').read().replace('</', '<\\/')
        html = html.replace(moc, '<script>/*DON_SALES*/window.DON_SALES=' + don + ';/*HET_DON_SALES*/</script>\n' + moc)
        print('Đơn Sales: nhúng', len(json.loads(don.replace('<\\/', '</'))['ds']), 'đơn')
    else:
        print('Đơn Sales: chưa có don-sales.json')
    os.makedirs(RA_DIR, exist_ok=True)
    html = html.replace("const LINK_CA='dang-ky-ca-mo-phong.html';", "const LINK_CA='Dang-ky-ca.html';", 1)
    open(RA, 'w', encoding='utf-8').write(html)
    # Bản thử Đăng ký ca đặt cạnh, để bấm qua lại bằng cùng một mã đăng nhập
    ca = open(os.path.join(GOC, 'demo', 'dang-ky-ca-mo-phong.html'), encoding='utf-8').read()
    ca = ca.replace('const LINK_HS="ho-so-hoc-vien-thu.html";', 'const LINK_HS="Ho-so-hoc-vien-DU-LIEU-THAT.html";', 1)
    if '<meta charset' not in ca[:500]:
        ca = '<!doctype html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>Đăng ký ca</title>\n' + ca
    # Số thật của sheet Đăng ký ca (tab Tháng 11): giờ + WU từng ca, giờ thưởng từng tuần
    import importlib.util
    _sp = importlib.util.spec_from_file_location('nap_ca_that', os.path.join(GOC, 'demo', 'nap-ca-that.py'))
    _m = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(_m)
    if _m.file_moi_nhat():
        ca, _d = _m.chen(ca)
        print('Đăng ký ca: nạp số thật từ', _d['nguon'], '| tính tới hết ngày thứ', _d['homNay'], 'kể từ 02/11 |', len(_d['gv']), 'GV')
    # Sổ cái WU của Dũng (tab Kết quả: "Sổ cái của bạn"), 28/11
    _sp2 = importlib.util.spec_from_file_location('nap_so_cai', os.path.join(GOC, 'demo', 'nap-so-cai.py'))
    _m2 = importlib.util.module_from_spec(_sp2); _sp2.loader.exec_module(_m2)
    ca, _s = _m2.chen(ca)
    if _s:
        print('Sổ cái: nạp', sum(map(len, _s['gv'].values())), 'việc,', len(_s['gv']), 'GV, ngày thứ', _s['tu'], '→', _s['den'])
    open(os.path.join(RA_DIR, 'Dang-ky-ca.html'), 'w', encoding='utf-8').write(ca)
    print('Ngày xuất sheet:', (EPOCH + datetime.timedelta(days=ngay_xuat)).strftime('%d/%m/%Y'))
    print('Số hồ sơ nạp:', len(out), '| theo gói:',
          {k: sum(1 for x in out if x[3] == k) for k in ('20W', '12W', '8W')})
    print('Bỏ qua dòng trống:', dem['bo_qua_dong_trong'], '| đợt bảo lưu:', dem['bl_dot'],
          '| dòng bảo lưu lệch mã khoá (không nạp bảo lưu):', dem['bl_dong_lech'])
    print('Ghi ra:', os.path.relpath(RA, GOC), '|', round(os.path.getsize(RA) / 1e6, 2), 'MB')


if __name__ == '__main__':
    main()
