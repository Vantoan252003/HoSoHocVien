"""Nối hồ sơ học viên (sheet) với hội thoại Pancake. CHỈ ĐỌC, chạy trên máy Thầy Minh.

Đầu vào (đều trong copilot/data-private/ho-so-hoc-vien/, không lên git):
  - Ho-so-hoc-vien-DU-LIEU-THAT.html  (do nap-ho-so-that.py tạo)
  - pancake-hoi-thoai.json            (do copilot/scripts/ho-so/quet-pancake-ho-so.mjs tạo)
Đầu ra: noi-pancake.json (mã khoá → hội thoại). Chỉ in số đếm.
"""
import json, os, re, sys, datetime, unicodedata, collections

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(GOC, 'copilot', 'data-private', 'ho-so-hoc-vien')
TAG_BL = {'LON': 136, 'NHO': 73}
HOM_NAY = (datetime.date.today() - datetime.date(1970, 1, 1)).days


def bo_dau(s):
    s = unicodedata.normalize('NFD', s or '').replace('đ', 'd').replace('Đ', 'D')
    return re.sub(r'\s+', ' ', ''.join(c for c in s if unicodedata.category(c) != 'Mn')).strip().lower()


def main():
    html = open(os.path.join(D, 'Ho-so-hoc-vien-DU-LIEU-THAT.html'), encoding='utf-8').read()
    m = re.search(r'window\.DU_LIEU_THAT=(\{.*?\});</script>', html, re.S)
    data = json.loads(m.group(1).replace('<\\/', '</'))
    hv = data['hv']  # [ma, fb, gmail, goi, khoa, loai, rd, sd, fp, them, bl, ...]
    pk = json.load(open(os.path.join(D, 'pancake-hoi-thoai.json'), encoding='utf-8'))
    # 30/11 thầy: hồ sơ nào cũng BẮT BUỘC có hội thoại ở page lớn. Cộng thêm hội thoại page lớn mới cập nhật
    # (thieu-ma-quet.json, máy soát mã quét từ 26/11) và mã thẻ học viên tự tìm thấy (noi-them.json).
    vi = {c['conv']: i for i, c in enumerate(pk)}
    def them_conv(cv, ma, gm):
        if cv in vi:
            c = pk[vi[cv]]; c['ma'] = list(dict.fromkeys(c['ma'] + ma)); c['gmail'] = list(dict.fromkeys(c['gmail'] + gm)); return
        vi[cv] = len(pk); pk.append({'page': 'LON', 'conv': cv, 'type': 'INBOX', 'updated_at': '', 'tags': [], 'ten': '', 'gender': None, 'psid': cv.split('_')[1], 'ma': ma, 'gmail': gm, 'sdt': []})
    for f, lay in (('thieu-ma-quet.json', lambda o: [(cv, x['ma'], x['gm']) for cv, x in o.get('conv', {}).items()]),
                   ('noi-them.json', lambda o: [(cv, ds, []) for cv, ds in o.items()])):
        if os.path.exists(os.path.join(D, f)):
            for cv, ma, gm in lay(json.load(open(os.path.join(D, f), encoding='utf-8'))): them_conv(cv, ma, gm)

    theo_ma, theo_gmail, theo_ten = collections.defaultdict(list), collections.defaultdict(list), collections.defaultdict(list)
    for i, c in enumerate(pk):
        for x in c['ma']:
            theo_ma[x].append(i)
        for g in c['gmail']:
            theo_gmail[g].append(i)
        if c['ten']:
            theo_ten[bo_dau(c['ten'])].append(i)
    ten_sheet = collections.Counter(bo_dau(r[1]) for r in hv if r[1])

    noi, cach = {}, collections.Counter()
    da_thay = set()
    for r in hv:
        ma, fb, gmail = r[0], r[1], (r[2] or '').lower()
        if ma in da_thay: ma = ma + ' (' + str(r[3]) + ')'  # giống web: mã dùng lại ở gói khác
        da_thay.add(r[0])
        lon = lambda c: [i for i in c if pk[i]['page'] == 'LON'] or c
        goc = ma.split(' ')[0]
        if goc != ma:
            # mã bị cấp trùng ở 2 khoá: web gọi khoá sau là "A03025 (12W)", ghi chú Pancake chỉ có "A03025".
            # Nối theo Gmail trước (đúng người), rồi mã + đúng tên FB. Không đoán bừa: thà để trống còn hơn nối nhầm người.
            c = lon(theo_gmail.get(gmail, [])) if gmail else []
            if c and len({pk[i]['psid'] or bo_dau(pk[i]['ten']) for i in c}) == 1:
                noi[ma] = (max([i for i in c if pk[i]['type'] == 'INBOX'] or c, key=lambda i: str(pk[i]['updated_at'])), 'gmail'); cach['mã trùng → Gmail'] += 1; continue
            c = [i for i in lon(theo_ma.get(goc, [])) if fb and bo_dau(pk[i]['ten']) == bo_dau(fb)]
            if c and len({pk[i]['psid'] or bo_dau(pk[i]['ten']) for i in c}) == 1:
                noi[ma] = (max([i for i in c if pk[i]['type'] == 'INBOX'] or c, key=lambda i: str(pk[i]['updated_at'])), 'mã'); cach['mã trùng → mã + tên FB'] += 1; continue
            cach['mã trùng → chưa nối'] += 1; continue
        c = lon(theo_ma.get(ma, []))
        if len(c) > 1:
            # Ghi chú gắn theo người: mọi hội thoại (tin nhắn, bình luận) của cùng người đều có mã.
            # Nhận là một người nếu cùng psid hoặc cùng tên; khác người thì chọn người trùng tên FB trong sheet.
            nguoi_k = {pk[i]['psid'] or bo_dau(pk[i]['ten']) for i in c}
            if len({bo_dau(pk[i]['ten']) for i in c}) > 1 and len(nguoi_k) > 1:
                c = [i for i in c if bo_dau(pk[i]['ten']) == bo_dau(fb)] or c
                if len({bo_dau(pk[i]['ten']) for i in c}) > 1:
                    cach['mã khoá ở nhiều người khác nhau → chưa nối'] += 1; c = []
            if c:
                hop = [i for i in c if pk[i]['type'] == 'INBOX'] or c
                c = [max(hop, key=lambda i: str(pk[i]['updated_at']))]
                if len(theo_ma[ma]) > 1: cach['mã khoá (chọn hội thoại tin nhắn mới nhất)'] += 1
                noi[ma] = (c[0], 'mã'); continue
        if len(c) == 1:
            noi[ma] = (c[0], 'mã'); cach['mã khoá'] += 1; continue
        c = lon(theo_gmail.get(gmail, [])) if gmail else []
        if len({pk[i]['psid'] or bo_dau(pk[i]['ten']) for i in c}) == 1 and len(c) > 1:
            c = [max([i for i in c if pk[i]['type'] == 'INBOX'] or c, key=lambda i: str(pk[i]['updated_at']))]
        if len(c) == 1:
            noi[ma] = (c[0], 'gmail'); cach['Gmail'] += 1; continue
        k = bo_dau(fb)
        c = lon(theo_ten.get(k, [])) if k else []
        if len(c) == 1 and ten_sheet[k] >= 1:
            noi[ma] = (c[0], 'tên'); cach['tên FB (trùng khít, duy nhất)'] += 1; continue
        if len(c) > 1:
            cach['tên trùng nhiều hội thoại → chưa nối'] += 1
        else:
            cach['không tìm thấy'] += 1

    # Theo người (gom Gmail)
    nguoi = collections.defaultdict(list)
    for r in hv:
        nguoi[(r[2] or '').strip().lower() or '#' + r[0]].append(r)
    nguoi_noi = sum(1 for ds in nguoi.values() if any(r[0] in noi for r in ds))

    # Bảo lưu: sheet vs tag
    T = HOM_NAY
    def dang_bl(r):
        return any(s <= T < e for s, e in r[10])
    def co_tag(i):
        c = pk[i]; return TAG_BL[c['page']] in c['tags']
    bl = collections.Counter()
    conv_da_noi = set()
    for r in hv:
        if r[0] not in noi:
            if dang_bl(r): bl['sheet đang BL nhưng chưa nối được Pancake'] += 1
            continue
        i = noi[r[0]][0]; conv_da_noi.add(i)
        if dang_bl(r):
            bl['sheet đang BL + có tag' if co_tag(i) else 'sheet đang BL + THIẾU tag'] += 1
    for i in conv_da_noi:
        if not co_tag(i): continue
        ds = [r for r in hv if r[0] in noi and noi[r[0]][0] == i]
        if any(dang_bl(r) for r in ds): continue
        if any(e <= T for r in ds for s, e in r[10]) and not any(s > T for r in ds for s, e in r[10]):
            bl['có tag, BL trong sheet đã hết → quên tháo tag?'] += 1
        elif any(s > T for r in ds for s, e in r[10]):
            bl['có tag, BL trong sheet chưa tới ngày'] += 1
        else:
            bl['có tag, sheet KHÔNG có bảo lưu → GV quên nhập?'] += 1
    tag_chua_noi = sum(1 for i, c in enumerate(pk) if TAG_BL[c['page']] in c['tags'] and i not in conv_da_noi)

    gioi = collections.Counter((pk[i]['gender'] or 'trống') for i in conv_da_noi)

    json.dump({ma: {'conv': pk[i]['conv'], 'page': pk[i]['page'], 'cach': cc, 'gender': pk[i]['gender'], 'tags': pk[i]['tags']}
               for ma, (i, cc) in noi.items()},
              open(os.path.join(D, 'noi-pancake.json'), 'w', encoding='utf-8'), ensure_ascii=False)

    print('Hội thoại Pancake:', len(pk), '| theo page:', dict(collections.Counter(c['page'] for c in pk)))
    print('Hồ sơ trong sheet:', len(hv), '| nối được:', len(noi), f'({len(noi) * 100 // len(hv)}%)')
    for k, v in cach.most_common():
        print('  ', k, v)
    print('Người (gom Gmail):', len(nguoi), '| nối được:', nguoi_noi, f'({nguoi_noi * 100 // len(nguoi)}%)')
    print('Bảo lưu tính tới hôm nay', (datetime.date(1970, 1, 1) + datetime.timedelta(days=T)).strftime('%d/%m/%Y'), '(sheet xuất 17/11):')
    for k, v in bl.most_common():
        print('  ', k, v)
    print('   hội thoại có tag BẢO LƯU mà không nối được hồ sơ nào:', tag_chua_noi)
    print('Giới tính Pancake ở các hội thoại đã nối:', dict(gioi))


if __name__ == '__main__':
    main()
