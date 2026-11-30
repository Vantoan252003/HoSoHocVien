# 29/11: 1 bảng duy nhất, dễ đọc cho Sales: ai đã đổi tag sang G2, ai đang có đơn chờ ship sách.
# Chạy từ thư mục copilot: python3 -I scripts/ho-so/xuat-ds-g2-cho-sales.py
import sys, os, json, re
sys.path.insert(0, os.path.join(os.getcwd(), '.py-lib'))
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

D = 'data-private/doi-tag-g1/'
OUT = os.path.abspath('../DS_DOI_SANG_G2_cho_Sales_29-11.xlsx')
b = json.load(open(D + 'bao-cao.json'))
nk = json.load(open(D + 'doi-tag-nhat-ky.json'))
tagds = {x['conv']: x for x in json.load(open(D + 'ds-tag-g1.json'))}
da_doi = {c for c, v in nk.items() if v.get('ketQua') == 'đã đổi'}
LINES = open(D + 'sheet/online-q4-tu-22-11.txt', encoding='utf-8').read().splitlines()
CHO_SHIP = {'Đã lên đơn', 'Lên lại', 'Nợ sách', '(trống)'}

# Đơn chỉ trùng tên mà Gmail/SĐT đã khớp người khác → bỏ
cua = {}
for r in b['ds']:
    if set(r['cachKhop']) & {'Gmail', 'SĐT'}:
        for s in r['sale']: cua[s['dong']] = r['conv']
def lien_he_sheet(i):
    line = LINES[i - 1]
    sdt = re.search(r'\b0\d{8,10}\b', line); gm = re.search(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+', line)
    return (sdt.group(0) if sdt else ''), (gm.group(0) if gm else '')

rows = []
for r in b['ds']:
    if r['conv'] not in da_doi: continue
    don = [s for s in r['sale'] if cua.get(s['dong'], r['conv']) == r['conv'] and s['tinhTrang'] in CHO_SHIP]
    t = tagds.get(r['conv'], {})
    sdt = ', '.join(t.get('sdt', [])[:1]); gm = ', '.join(t.get('gmail', [])[:1])
    if don:
        s = don[-1]
        s_sdt, s_gm = lien_he_sheet(s['dong'])
        if r['cachKhop'] != ['trùng tên (cần kiểm)']: sdt, gm = s_sdt or sdt, s_gm or gm  # trùng tên: giữ liên hệ Pancake của chính HV
        chu = 'Chờ ship – GỬI SÁCH G2'
        if r['cachKhop'] == ['trùng tên (cần kiểm)']: chu += ' (chỉ trùng tên, kiểm lại)'
        rows.append((0, r['ten'], sdt, gm, chu, s['ngay'], s['tinhTrang']))
    else:
        rows.append((1, r['ten'], sdt, gm, '', '', ''))
rows.sort(key=lambda x: (x[0], x[1].lower()))
n_ship = sum(1 for x in rows if x[0] == 0)

F = 'Arial'
wb = Workbook(); ws = wb.active; ws.title = 'Đã đổi sang G2'
ws['A1'] = f'HỌC VIÊN ĐÃ ĐỔI TAG CB-G1 → CB-G2 ({len(rows)} người)'
ws['A1'].font = Font(name=F, size=15, bold=True, color='1F3864')
ws['A2'] = f'Tô VÀNG = {n_ship} người đang có đơn chờ ship trong sheet Sales → gửi sách G2, không gửi G1.   Còn lại: chưa có đơn chờ ship; nếu học viên hỏi sách thì gửi G2.'
ws['A2'].font = Font(name=F, size=11, bold=True, color='7F6000')
ws.merge_cells('A1:G1'); ws.merge_cells('A2:G2')
ws.row_dimensions[2].height = 22

H = ['STT', 'Học viên', 'SĐT', 'Gmail', 'Đơn chờ ship?', 'Ngày chốt', 'Cột C hiện tại']
thin = Side(style='thin', color='BFBFBF'); BD = Border(left=thin, right=thin, top=thin, bottom=thin)
for j, h in enumerate(H, 1):
    c = ws.cell(4, j, h); c.font = Font(name=F, bold=True, color='FFFFFF', size=11)
    c.fill = PatternFill('solid', fgColor='1F3864'); c.alignment = Alignment(vertical='center', horizontal='center'); c.border = BD
ws.row_dimensions[4].height = 24
VANG = PatternFill('solid', fgColor='FFE699')
for i, x in enumerate(rows, 1):
    vals = [i, *x[1:]]
    for j, v in enumerate(vals, 1):
        c = ws.cell(4 + i, j, v); c.border = BD
        c.font = Font(name=F, size=11, bold=(x[0] == 0 and j in (2, 5)))
        c.alignment = Alignment(vertical='center', horizontal='center' if j in (1, 6) else 'left')
        if x[0] == 0: c.fill = VANG
    ws.row_dimensions[4 + i].height = 20
for col, w in zip('ABCDEFG', [6, 28, 14, 32, 42, 11, 16]): ws.column_dimensions[col].width = w
ws.freeze_panes = 'C5'
ws.auto_filter.ref = f'A4:G{4 + len(rows)}'
ws.sheet_view.showGridLines = False; ws.sheet_view.zoomScale = 115
wb.save(OUT)
print(OUT, len(rows), 'chờ ship:', n_ship)
for x in rows[:n_ship]: print(' ', x[1], '|', x[4], '|', x[6], '|', x[2], x[3])
