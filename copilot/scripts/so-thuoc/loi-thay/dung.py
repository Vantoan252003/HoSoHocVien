# Dựng loi-thay.json từ file chọn câu (id | nguồn | câu trích). Mỗi mảnh câu (ngăn bằng " … ") PHẢI là nguyên văn trong ca nguồn.
# Dùng: python3 -I dung.py <copilot> <file chọn> [--ghi]
import sys, os, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kho import Kho, gon
K = Kho(sys.argv[1]); ghi = '--ghi' in sys.argv
dong = {i: (nhom, t, n) for i, nhom, t, n in K.dong()}
out = {}; loi = []; canh = []; dem = {'M': 0, 'TV': 0, 'THV': 0, 'D': 0}  # THV = ca đạt chuẩn của Thành Vinh (ca-gv.json)
CHI_FOUNDER = re.compile(r'bảo lưu|gia hạn|tặng|miễn phí|ưu đãi|giảm giá|hoàn (tiền|phí)|video riêng|quay riêng|sách mới|bản 8|tái bản|xin lỗi|sorry|thầy hứa', re.I)
for so, dong_ in enumerate(open(sys.argv[2], encoding='utf8'), 1):
    dong_ = dong_.rstrip('\n')
    if not dong_.strip() or dong_.lstrip().startswith('#'): continue
    p = dong_.split(' | ', 2)
    if len(p) != 3: loi.append('dòng %d: sai dạng' % so); continue
    id_, ng, q = p[0].strip(), p[1].strip(), gon(p[2])
    if id_ not in dong: loi.append('dòng %d: không có id %s' % (so, id_)); continue
    nhom, t, n = dong[id_]
    tho = K.nguon_tho(ng)
    if tho is None: loi.append('dòng %d: nguồn %s không đọc được (giữ kín / còn tên / không có)' % (so, ng)); continue
    ca = gon(' '.join(tho))
    for manh in q.split(' … '):
        if manh not in ca: loi.append('dòng %d (%s, %s): KHÔNG nguyên văn: «%s»' % (so, id_, ng, manh[:70]))
    if ng not in n: canh.append('dòng %d (%s): %s không nằm trong nguồn của dòng (%s)' % (so, id_, ng, ', '.join(n)))
    if '[HV]' in q or CHI_FOUNDER.search(q): loi.append('dòng %d (%s): có tên hoặc câu chỉ founder nói' % (so, id_))
    if len(q) > 260: canh.append('dòng %d (%s): dài %d ký tự' % (so, id_, len(q)))
    khoa = nhom + '::' + t
    out.setdefault(khoa, [])
    if len(out[khoa]) >= 3: loi.append('dòng %d (%s): quá 3 câu' % (so, id_)); continue
    out[khoa].append({'q': q, 'n': ng}); dem['M' if ng.startswith('M') else 'THV' if ng.startswith('THV') else 'TV' if ng.startswith('TV') else 'D'] += 1
co = set(out); tat = [(i, nhom + '::' + t) for i, (nhom, t, n) in dong.items()]
thieu = [i for i, k in tat if k not in co]
print('dòng có lời thầy: %d/%d · câu: %s' % (len(co), len(tat), dem))
print('dòng có lời Thầy Minh: %d · có Tuấn Vinh: %d' % (sum(1 for v in out.values() if any(x['n'].startswith('M') for x in v)), sum(1 for v in out.values() if any(x['n'].startswith('TV') for x in v))))
if '--thieu' in sys.argv: print('CHƯA CÓ:', ' '.join(thieu))
for x in canh: print('  lưu ý:', x)
for x in loi: print('  LỖI:', x)
if ghi and not loi:
    f = sys.argv[1] + '/data-private/ref-sua-bai/so-thuoc/loi-thay.json'
    json.dump({'phien_ban': '02/12/2026 · lời thật của thầy cho từng dòng sổ thuốc (DL-040)',
               'ghi_chu': 'Mỗi câu là NGUYÊN VĂN trong ca nguồn n (M = Thầy Minh, D = thầy Dũng, TV-mm-dd-nn = phiên sửa bài của Tuấn Vinh, thứ tự trong ngày theo 10_phien.json). Mảnh ngăn bằng " … " là lược bớt. Không có tên học viên. Dữ liệu thật: không commit.',
               'dong': out}, open(f, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print('đã ghi', f)
elif ghi: print('CHƯA GHI vì còn lỗi')
