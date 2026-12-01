"""Rút sổ cái WU của Dũng (12 file SO_CAI_FINAL_WU_dd-mm-yyyy.xlsx, sheet SO_CAI_CHI_TIET) thành dữ liệu gọn theo GV,
để tab Kết quả của bản Đăng ký ca THẬT hiện "Sổ cái của bạn". Chỉ nhúng vào bản thật (nap-ho-so-that.py gọi), không vào bản demo.
Mỗi dòng: [ngày (0 = 02/11), ca (0 Sáng … 4 Khuya), loại việc, WU, trạng thái (0 Không đạt, 1 Đạt, 2 Đạt kèm nhắc),
           học viên, giờ GV làm, ghi chú của người chấm (đã bỏ nguồn/mã hội thoại/tên người tạo), mã lỗi, lời GV (chỉ dòng 0 và 2)].
Cần openpyxl: truyền thư mục chứa openpyxl như nap-ho-so-that.py (sys.argv[2]).
"""
import os, re, glob, json, datetime
GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THU_MUC = os.path.join(GOC, 'copilot', 'data-private', 'tu-dung', '2026-11-28', 'zip', 'so-cai')
NGAY_DAU = datetime.date(2026, 11, 2)
CA = ['Sáng', 'Trưa', 'Chiều', 'Tối', 'Khuya']
LOAI = ['Sửa bài', 'Check trình độ', 'Tâm sự', 'Giải đáp/Xử lý vấn đề', 'Bảo lưu', 'Gửi tài liệu', 'Râu ria']
TEN = {'Thư Nguyễn': 'Minh Thư', 'Huy Trần': 'Trần Huy'}  # sổ cái ghi khác tên ở web
BO = ('NGUỒN=', 'Page ', 'CID=', 'GIỜ_GV=', 'MÃ=', 'LUẬT=', 'LÀM THÊM SAU 0H')


def gon(g):
    gio = (re.search(r'GIỜ_GV=([0-9:–-]+)', g) or [None, ''])[1]
    the = re.findall(r'\[([A-Z0-9_, ]+)\]', g)
    ma = sorted({x.strip() for t in the for x in t.split(',') if x.strip()})
    g = re.sub(r'\[[A-Z0-9_, ]+\]', '', g)
    phan = [p.strip() for p in g.split(';')]
    phan = [p for p in phan if p and not p.startswith(BO)]
    t = '; '.join(phan)
    t = re.sub(r'\s*Flow [ABC]\.?\s*$', '', t).strip()
    t = re.sub(r'^Đạt kèm nhắc:\s*', '', t)
    t = re.sub(r'\s*→\s*Đạt kèm nhắc\.?$', '.', t)
    t = re.sub(r'\s+', ' ', t).strip(' ;')
    return gio, t, ma


def doc(thu_muc=THU_MUC):
    import openpyxl
    fs = sorted(glob.glob(os.path.join(thu_muc, 'SO_CAI_FINAL_WU_*.xlsx')))
    if not fs:
        return None
    gv, ngay = {}, set()
    for f in fs:
        rows = list(openpyxl.load_workbook(f, read_only=True, data_only=True)['SO_CAI_CHI_TIET'].iter_rows(values_only=True))
        h = [i for i, r in enumerate(rows) if r[0] == 'STT'][0]
        for r in rows[h + 1:]:
            if r[0] is None:
                continue
            d = (datetime.datetime.strptime(r[1], '%d/%m/%Y').date() - NGAY_DAU).days
            ngay.add(d)
            ten = TEN.get(r[2], r[2])
            gio, ghi, ma = gon(str(r[9] or ''))
            st = 0 if r[7] != 'Đạt' else (2 if 'NHAC' in ma else 1)
            ma = [m for m in ma if m != 'NHAC']
            hv = str(r[4] or '').strip()
            dong = [d, CA.index(r[3]), LOAI.index(r[5]), round(float(r[6] or 0), 2), st, hv, gio,
                    ghi if st != 1 else ghi[:110], ma]
            if st != 1:
                dong.append(str(r[8] or '').strip()[:600])
            gv.setdefault(ten, []).append(dong)
    return {'tu': min(ngay), 'den': max(ngay), 'nguon': 'Sổ cái Dũng chốt · luật V1.6', 'ca': CA, 'loai': LOAI, 'gv': gv}


def chen(html_ca, thu_muc=THU_MUC):
    d = doc(thu_muc)
    if not d:
        return html_ca, None
    js = json.dumps(d, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    moc = '<script>\n(function(){\n'
    assert html_ca.count(moc) == 1, 'Không tìm thấy chỗ chèn sổ cái'
    return html_ca.replace(moc, '<script>window.SO_CAI=' + js + ';</script>\n' + moc), d


if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:
        sys.path.insert(0, sys.argv[1])
    d = doc()
    tong = sum(x[3] for v in d['gv'].values() for x in v)
    print('Ngày', d['tu'], '→', d['den'], '| GV', len(d['gv']), '| dòng', sum(map(len, d['gv'].values())), '| WU', round(tong, 2))
    print('Không đạt', sum(1 for v in d['gv'].values() for x in v if x[4] == 0), '| kèm nhắc', sum(1 for v in d['gv'].values() for x in v if x[4] == 2))
    print('Cỡ JSON', len(json.dumps(d, ensure_ascii=False, separators=(',', ':'))) // 1024, 'KB')
