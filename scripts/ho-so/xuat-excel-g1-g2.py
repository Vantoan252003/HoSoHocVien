# 29/11: xuất file Excel báo cáo đổi tag/đổi sách G1 → G2 cho phòng Sales.
# Đọc: data-private/doi-tag-g1/{bao-cao.json, doi-tag.json, doi-tag-nhat-ky.json, sheet/online-q4-tu-22-11.txt}
# Chạy: python3 -I scripts/ho-so/xuat-excel-g1-g2.py   (từ thư mục copilot)
import sys, os, json, re
sys.path.insert(0, os.path.join(os.getcwd(), '.py-lib'))
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo

D = 'data-private/doi-tag-g1/'
OUT = os.path.abspath('../BAO_CAO_DOI_SACH_G1_G2_cho_Sales_29-11.xlsx')
b = json.load(open(D + 'bao-cao.json'))
dt = json.load(open(D + 'doi-tag.json'))
nk = json.load(open(D + 'doi-tag-nhat-ky.json'))
dot2 = {x['conv'] for x in dt if x.get('dot') == 'B 29/11'}
dot3 = {x['conv'] for x in dt if x.get('dot') == 'B-con-lai 29/11'}
da_doi = {c for c, v in nk.items() if v.get('ketQua') == 'đã đổi'}

# SĐT + Gmail của từng dòng sheet Sales (để Sales Ctrl+F tìm trong sheet)
LINES = open(D + 'sheet/online-q4-tu-22-11.txt', encoding='utf-8').read().splitlines()
def lien_he(i):
    line = LINES[i - 1]
    sdt = re.search(r'\b0\d{8,10}\b', line)
    gm = re.search(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+', line)
    return (sdt.group(0) if sdt else ''), (gm.group(0) if gm else '')

# Đơn chỉ trùng tên mà Gmail đã khớp người khác → không phải đơn của người này
dong_gmail = {}
for r in b['ds']:
    if 'Gmail' in r['cachKhop'] or 'SĐT' in r['cachKhop']:
        for s in r['sale']: dong_gmail[s['dong']] = r['conv']
for r in b['ds']:
    if r['cachKhop'] == ['trùng tên (cần kiểm)']:
        r['sale'] = [s for s in r['sale'] if dong_gmail.get(s['dong'], r['conv']) == r['conv']]
        if not r['sale']: r['cachKhop'] = []

def bai(r): return re.sub(r' \(\d{4}-\d\d-\d\d\)$', '', r['baiXa'] or '')
def ngay_bai(r):
    m = re.search(r'\((\d{4})-(\d\d)-(\d\d)\)$', r['baiXa'] or ''); return f'{m[3]}/{m[2]}/{m[1]}' if m else ''
def khop(r):
    c = r['cachKhop']
    return 'Chỉ trùng tên – CẦN KIỂM' if c == ['trùng tên (cần kiểm)'] else ' + '.join(c)
def dot(r):
    if r['nhom'] == 'A': return 'Đợt 1 – đã xong G1'
    if r['conv'] in dot2: return 'Đợt 2 – Passacaglia / CRB III'
    if r['conv'] in dot3: return 'Đợt 3 – Bài học 10–11'
    return ''
def tag_now(r): return 'CB-G2' if r['conv'] in da_doi else 'CB-G1'

VIEC = {
    'Đã lên đơn': (1, 'Báo kho ĐỔI sách G1 → G2 trước khi gửi'),
    'Lên lại': (2, 'Lên lại đơn với sách G2'),
    '(trống)': (2, 'Ghi rõ gửi sách G2 rồi mới lên đơn'),
    'Nợ sách': (3, 'Khi gửi thì gửi sách G2 (không gửi G1)'),
    'Đã giao': (4, 'Sách G1 đã tới tay – CHỜ THẦY chốt gửi bù hay đổi sách; trước mắt nhắn xin lỗi'),
    'Không GH': (5, 'Không giao hàng – không phải gửi sách'),
}
MUC = {1: '1 – Gấp nhất', 2: '2 – Gấp', 3: '3 – Khi gửi sách', 4: '4 – Chờ thầy', 5: '5 – Không cần'}

# ---------- style ----------
F = 'Arial'
H_FILL = PatternFill('solid', fgColor='1F3864')
MUC_FILL = {1: 'F8CBAD', 2: 'FFE699', 3: 'DDEBF7', 4: 'E2EFDA', 5: 'EDEDED'}
thin = Side(style='thin', color='BFBFBF')
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)

def bang(ws, ten_bang, tieu_de, ghi_chu, header, rows, widths, fill_col=None, link_col=None):
    ws['A1'] = tieu_de; ws['A1'].font = Font(name=F, size=14, bold=True, color='1F3864')
    ws['A2'] = ghi_chu; ws['A2'].font = Font(name=F, size=10, italic=True, color='595959')
    ws['A2'].alignment = Alignment(wrap_text=True, vertical='top')
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=len(header))
    ws.row_dimensions[2].height = 45
    R0 = 4
    for j, h in enumerate(header, 1):
        c = ws.cell(R0, j, h); c.font = Font(name=F, bold=True, color='FFFFFF'); c.fill = H_FILL
        c.alignment = Alignment(wrap_text=True, vertical='center'); c.border = BORDER
    ws.row_dimensions[R0].height = 32
    for i, row in enumerate(rows, R0 + 1):
        muc = row.pop() if fill_col else None
        for j, v in enumerate(row, 1):
            c = ws.cell(i, j, v); c.font = Font(name=F, size=10); c.border = BORDER
            c.alignment = Alignment(wrap_text=True, vertical='top')
            if link_col and j == link_col and v:
                c.hyperlink = v; c.value = 'Mở Pancake'; c.font = Font(name=F, size=10, color='0563C1', underline='single')
        if muc: ws.cell(i, fill_col).fill = PatternFill('solid', fgColor=MUC_FILL[muc])
    for j, w in enumerate(widths, 1): ws.column_dimensions[get_column_letter(j)].width = w
    ws.freeze_panes = ws.cell(R0 + 1, 3)
    if rows:
        t = Table(displayName=ten_bang, ref=f'A{R0}:{get_column_letter(len(header))}{R0 + len(rows)}')
        t.tableStyleInfo = TableStyleInfo(name='TableStyleLight1', showRowStripes=True)
        ws.add_table(t)
    ws.sheet_view.zoomScale = 110
    return R0, R0 + len(rows)

wb = Workbook()
ws0 = wb.active; ws0.title = 'Tóm tắt'

# ---------- Tab 1: việc theo đơn ----------
H1 = ['STT', 'Mức ưu tiên', 'Học viên (Pancake)', 'Tên trong sheet Sales', 'SĐT', 'Gmail', 'Mã khoá', 'Đợt', 'Bài xa nhất', 'Ngày chốt', 'Người chốt', 'Cột C – Tình trạng', 'Combo', 'Ghi chú sale', 'Khớp bằng', 'VIỆC CẦN LÀM', 'Tag hiện tại', 'Link']
r1 = []
for r in b['ds']:
    if not r['sale'] or r['conv'] not in da_doi: continue
    for s in r['sale']:
        muc, viec = VIEC.get(s['tinhTrang'], (2, 'Kiểm đơn, ghi gửi G2'))
        if khop(r).startswith('Chỉ'): viec += ' · đơn chỉ trùng TÊN, kiểm đúng người trước'
        sdt, gm = lien_he(s['dong'])
        r1.append([muc, MUC[muc], r['ten'], s['ten'], sdt, gm, ', '.join(r['ma'][:2]), dot(r), bai(r), s['ngay'], s['chot'], s['tinhTrang'], s['combo'], s['ghiChu'], khop(r), viec, tag_now(r), r['link'], muc])
r1.sort(key=lambda x: (x[0], x[9][-2:], x[9]))
for i, x in enumerate(r1, 1): x[0] = i
ws1 = wb.create_sheet('1. Việc theo đơn')
a1, z1 = bang(ws1, 'ViecTheoDon', 'VIỆC CẦN LÀM THEO ĐƠN (đơn từ 22/11)',
    'Mọi học viên đã đổi tag sang CB-G2 (Đợt 1–3) mà có đơn trong tab "ONLINE quý 4/2026" từ 22/11. Những đơn này phải là sách G2. '
    'Tìm đơn trong sheet bằng SĐT/Gmail. Màu cột B = mức ưu tiên.',
    H1, r1, [5, 15, 20, 20, 13, 26, 16, 22, 24, 9, 10, 14, 8, 16, 18, 42, 10, 12], fill_col=2, link_col=18)

# ---------- Tab 2: đã nhận sách G1 ----------
H2 = ['STT', 'Học viên (Pancake)', 'Tên trong sheet Sales', 'SĐT', 'Gmail', 'Mã khoá', 'Bài xa nhất', 'Ngày bài', 'Ngày chốt', 'Cột C – Tình trạng', 'Khớp bằng', 'Tag hiện tại', 'VIỆC CẦN LÀM', 'Link']
r2 = []
for r in b['ds']:
    if r['conv'] in da_doi:
        for s in r['sale']:
            if s['tinhTrang'] != 'Đã giao': continue
            sdt, gm = lien_he(s['dong'])
            tinh = 'đã xong G1' if r['nhom'] == 'A' else 'sắp xong G1'
            r2.append([0, r['ten'], s['ten'], sdt, gm, ', '.join(r['ma'][:2]), bai(r), ngay_bai(r), s['ngay'], s['tinhTrang'], khop(r), tag_now(r),
                       f'HV {tinh} nhưng đã nhận sách G1 → nhắn xin lỗi; CHỜ THẦY chốt gửi bù G2 miễn phí hay đổi sách', r['link']])
for i, x in enumerate(r2, 1): x[0] = i
ws2 = wb.create_sheet('2. Đã nhận sách G1')
bang(ws2, 'DaNhanG1', 'ĐÃ NHẬN SÁCH G1 NHƯNG ĐÃ / SẮP XONG G1',
    'Đơn "Đã giao" của học viên đã đổi sang CB-G2 (đã xong hoặc sắp xong G1) nhưng đã nhận sách G1. Chưa xử lý gửi bù hay đổi sách: chờ thầy chốt.',
    H2, r2, [5, 20, 20, 13, 26, 16, 26, 11, 9, 13, 18, 10, 48, 12], link_col=14)

# ---------- Tab 3: danh sách đã đổi tag ----------
H3 = ['STT', 'Học viên (Pancake)', 'Mã khoá', 'Đợt', 'Bài xa nhất', 'Ngày bài', 'Lộ trình gần đây', 'Có đơn từ 22/11?', 'Cột C – Tình trạng', 'Tag hiện tại', 'Nếu HV hỏi sách / gia hạn', 'Link']
r3 = []
for r in b['ds']:
    if r['conv'] not in da_doi: continue
    r3.append([0, r['ten'], ', '.join(r['ma'][:2]), dot(r), bai(r), ngay_bai(r), r['chuoi'], 'Có' if r['sale'] else 'Không',
               ', '.join(s['tinhTrang'] for s in r['sale']), tag_now(r), 'Gửi sách G2', r['link']])
r3.sort(key=lambda x: (x[3], x[1]))
for i, x in enumerate(r3, 1): x[0] = i
ws3 = wb.create_sheet('3. Đã đổi sang G2')
a3, z3 = bang(ws3, 'DaDoiG2', f'TOÀN BỘ HỌC VIÊN ĐÃ ĐỔI TAG CB-G1 → CB-G2 ({len(r3)} người)',
    'Đã đổi trên Page lớn ngày 29/11. Đợt 1: GV đã giao/sửa bài cuối G1 (Seaside Town, Secret Garden, Always With Me) hoặc bài G2. '
    'Đợt 2 (thầy duyệt): Passacaglia Q8 / Cánh Rừng Buồn III, có đơn chưa giao. Đợt 3 (thầy duyệt): toàn bộ học viên còn lại ở Bài học 10–11. '
    'Ai trong danh sách này hỏi sách hoặc gia hạn → gửi G2.',
    H3, r3, [5, 22, 16, 30, 28, 11, 60, 10, 16, 10, 16, 12], link_col=12)

# ---------- Tab 4: HV hỏi về giáo trình mới ----------
H5 = ['STT', 'Học viên (Pancake)', 'Mã khoá', 'Ngày hỏi', 'HV hỏi / than (trích)', 'Có đơn từ 22/11?', 'Ngày chốt', 'Cột C – Tình trạng', 'SĐT', 'Gmail', 'Việc cần làm', 'Link']
r5 = []
for r in b['ds']:
    if r['nhom'] != 'C': continue
    th = sorted(r['than'], key=lambda t: t['d'])
    last = th[-1] if th else {'d': '', 'trich': ''}
    s = r['sale'][0] if r['sale'] else {}
    sdt, gm = lien_he(s['dong']) if s else ('', '')
    d = last['d']; d = f'{d[8:10]}/{d[5:7]}/{d[:4]}' if d else ''
    r5.append([0, r['ten'], ', '.join(r['ma'][:2]), d, last['trich'][:300], 'Có' if s else 'Không', s.get('ngay', ''), s.get('tinhTrang', ''), sdt, gm,
               'Chờ thầy chốt câu trả lời chung rồi CSKH/Sales trả lời cùng một kiểu', r['link']])
r5.sort(key=lambda x: x[3][-4:] + x[3][3:5] + x[3][:2], reverse=True)
for i, x in enumerate(r5, 1): x[0] = i
ws5 = wb.create_sheet('4. HV hỏi giáo trình')
bang(ws5, 'HoiGiaoTrinh', 'HỌC VIÊN HỎI / THAN VỀ GIÁO TRÌNH MỚI (chưa thấy tiến độ bài)',
    'Hay gặp: "giáo trình mới học lại từ đầu hay học tiếp?", "gia hạn thì học sách cũ hay sách mới?". Giữ G1. Chưa trả lời theo mẫu chung.',
    H5, r5, [5, 22, 16, 11, 60, 10, 9, 13, 13, 26, 36, 12], link_col=12)

# ---------- Tóm tắt ----------
T1, T3 = "'1. Việc theo đơn'", "'3. Đã đổi sang G2'"
ws0['A1'] = 'BÁO CÁO ĐỔI SÁCH G1 → G2 – GỬI PHÒNG SALES'; ws0['A1'].font = Font(name=F, size=16, bold=True, color='1F3864')
ws0['A2'] = 'Ngày 29/11/2026 · Nguồn: Pancake Page lớn (tag CB-G1) + sheet Sales tab "ONLINE quý 4/2026", đơn từ 22/11 → 29/11. Chỉ đọc sheet, không sửa.'
ws0['A2'].font = Font(name=F, size=10, italic=True, color='595959')

ws0['A4'] = 'Vì sao có báo cáo này'; ws0['A4'].font = Font(name=F, size=12, bold=True)
ly_do = [
    'Nhiều học viên tag CB-G1 đã học tới cuối Grade 1 sách cũ nhưng lại được gửi sách GRADE 1 mới → học viên than phiền.',
    'Sách G1 mới kết thúc giống sách cũ (Seaside Town → Song From a Secret Garden → đề thi Always With Me). Ai đã tới các bài này là đã xong G1.',
    f'Đã quét 1.872 hội thoại tag CB-G1 và đổi {len(r3)} người sang CB-G2: Đợt 1 – đã xong G1; Đợt 2 – Passacaglia Q8 / Cánh Rừng Buồn III; Đợt 3 – còn lại ở Bài học 10–11 (Đợt 2–3 thầy duyệt).',
]
for i, t in enumerate(ly_do, 5):
    ws0.cell(i, 1, '• ' + t).font = Font(name=F, size=10)

ws0['A9'] = 'Số liệu'; ws0['A9'].font = Font(name=F, size=12, bold=True)
so = [
    ('Học viên đã đổi tag sang CB-G2', f'=COUNTA({T3}!B{a3+1}:B{z3})'),
    ('   trong đó Đợt 1 – đã xong G1', f'=COUNTIF({T3}!D{a3+1}:D{z3},"Đợt 1*")'),
    ('   trong đó Đợt 2 – Passacaglia / CRB III', f'=COUNTIF({T3}!D{a3+1}:D{z3},"Đợt 2*")'),
    ('   trong đó Đợt 3 – Bài học 10–11', f'=COUNTIF({T3}!D{a3+1}:D{z3},"Đợt 3*")'),
    ('Đơn cần xử lý (tab 1)', f'=COUNTA({T1}!C{a1+1}:C{z1})'),
    ('   Mức 1 – Đã lên đơn: đổi sách trước khi gửi', f'=COUNTIF({T1}!L{a1+1}:L{z1},"Đã lên đơn")'),
    ('   Mức 2 – Lên lại / cột C trống', f'=COUNTIF({T1}!L{a1+1}:L{z1},"Lên lại")+COUNTIF({T1}!L{a1+1}:L{z1},"(trống)")'),
    ('   Mức 3 – Nợ sách', f'=COUNTIF({T1}!L{a1+1}:L{z1},"Nợ sách")'),
    ('   Mức 4 – Đã giao (chờ thầy)', f'=COUNTIF({T1}!L{a1+1}:L{z1},"Đã giao")'),
    ('Đã nhận sách G1 mà đã / sắp xong G1 (tab 2)', f"=COUNTA('2. Đã nhận sách G1'!B5:B{4+len(r2)})" if r2 else 0),
    ('HV hỏi / than về giáo trình mới (tab 4)', f"=COUNTA('4. HV hỏi giáo trình'!B5:B{4+len(r5)})" if r5 else 0),
]
for i, (k, v) in enumerate(so, 10):
    ws0.cell(i, 1, k).font = Font(name=F, size=10, bold=not k.startswith('   '))
    c = ws0.cell(i, 2, v); c.font = Font(name=F, size=10, bold=True); c.alignment = Alignment(horizontal='center'); c.border = BORDER
r = 10 + len(so) + 1

ws0.cell(r, 1, 'Việc Sales cần làm').font = Font(name=F, size=12, bold=True); r += 1
viec = [
    ('Mức 1', 'Đơn "Đã lên đơn": báo kho đổi sách G1 → G2 TRƯỚC KHI GỬI. Làm ngay hôm nay.', 1),
    ('Mức 2', 'Đơn "Lên lại" hoặc cột C trống: lên lại đơn / ghi rõ gửi sách G2.', 2),
    ('Mức 3', 'Đơn "Nợ sách": khi gửi thì gửi G2, không gửi G1.', 3),
    ('Mức 4', 'Đơn "Đã giao" (tab 2): nhắn xin lỗi học viên. Gửi bù hay đổi sách: CHỜ THẦY chốt.', 4),
    ('Luôn luôn', 'Học viên ở tab 3 hỏi sách hoặc gia hạn → gửi G2. Đơn mới: kiểm tag Pancake (CB-G2 = gửi sách G2).', 5),
    ('Lưu ý', 'Đơn ghi "Chỉ trùng tên – CẦN KIỂM": kiểm đúng người (SĐT/Gmail) trước khi xử lý.', 5),
]
for k, t, m in viec:
    a = ws0.cell(r, 1, k); a.font = Font(name=F, size=10, bold=True); a.fill = PatternFill('solid', fgColor=MUC_FILL[m]); a.border = BORDER
    c = ws0.cell(r, 2, t); c.font = Font(name=F, size=10); c.alignment = Alignment(wrap_text=True, vertical='top'); c.border = BORDER
    r += 1
r += 1
ws0.cell(r, 1, 'Đang chờ thầy chốt').font = Font(name=F, size=12, bold=True); r += 1
for t in ['Học viên đã nhận sách G1 mà đã / sắp xong G1: gửi bù G2 miễn phí, hay đổi sách (gửi trả G1)?',
          'Câu trả lời chung cho học viên hỏi "giáo trình mới học lại từ đầu hay học tiếp?" (tab 4).']:
    ws0.cell(r, 1, '• ' + t).font = Font(name=F, size=10); r += 1
r += 1
ws0.cell(r, 1, 'Các tab').font = Font(name=F, size=12, bold=True); r += 1
for t in ['1. Việc theo đơn – từng đơn cần xử lý, xếp theo mức ưu tiên',
          '2. Đã nhận sách G1 – đơn đã giao của người đã / sắp xong G1',
          f'3. Đã đổi sang G2 – toàn bộ {len(r3)} học viên đã đổi tag',
          '4. HV hỏi giáo trình – câu hỏi của học viên về sách mới (chưa đổi tag)']:
    ws0.cell(r, 1, '• ' + t).font = Font(name=F, size=10); r += 1
ws0.column_dimensions['A'].width = 48; ws0.column_dimensions['B'].width = 95
for rr in range(5, 8): ws0.merge_cells(start_row=rr, start_column=1, end_row=rr, end_column=2)
ws0.sheet_view.showGridLines = False

wb.save(OUT)
print(OUT)
print('tab1', len(r1), 'tab2', len(r2), 'tab3', len(r3), 'tab4', len(r5))
