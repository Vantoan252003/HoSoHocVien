"""28/11: thẻ học viên cho khung Trợ lý trên Pancake (thầy: "bảo lưu xong phải điền note Pancake rất thủ công").
nap-ho-so-that.py gọi xuat(data, thu_muc) sau khi đã có data['hv'] và data['pk'] → ghi the-hoc-vien.json cho máy chủ Trợ lý đọc.
Tính hạn y hệt web Hồ sơ (ed, tla trong ho-so-hoc-vien-thu.html). Chỉ ghi file trong data-private, không in thông tin học viên.
Ngày = số ngày kể từ 01/01/1970 (giống web Hồ sơ)."""
import os, json

GOI = {'20W': {'ngay': 140, 'fp': 28, 'bl': True}, '12W': {'ngay': 84, 'fp': 14, 'bl': False}, '8W': {'ngay': 56, 'fp': 0, 'bl': False}}


def che(gm):
    # 28/11 thầy: khung Trợ lý chỉ đội dùng, cần thấy đủ Gmail (không che nữa). File vẫn chỉ nằm trong data-private.
    gm = (gm or '').strip()
    return gm if '@' in gm else ''


def xuat(data, thu_muc):
    the, theo_gm, da = {}, {}, set()
    for r in data['hv']:
        ma, fb, gmail, goi, khoa, loai, rd, sd, fp, them, bl, aq, ar, at, gc, blgc = r[:16]
        nguon = r[21] if len(r) > 21 else ''
        k = ma if ma not in da else ma + ' (' + goi + ')'  # giống napThat: mã dùng lại ở 2 gói
        da.add(k)
        g = GOI.get(goi, GOI['20W'])
        bl = sorted([list(x) for x in bl], key=lambda x: x[0])
        goc = None if sd is None else sd + g['ngay'] + (g['fp'] if fp is None else fp) + sum(x[1] for x in them)
        ed = None if goc is None else goc + (sum(e - s for s, e in bl) if g['bl'] else 0)
        the[k] = {'ma': ma.split(' ')[0].split('·')[0], 'goi': goi, 'khoa': khoa or '', 'loai': loai or '', 'rd': rd, 'sd': sd,
                  'goc': goc, 'ed': ed, 'blTinh': g['bl'], 'bl': bl, 'them': [[x[0], x[1]] for x in them],
                  'gh': at or '', 'blgc': (blgc or '')[:160], 'gm': che(gmail), 'nguon': nguon or ''}
        key = (gmail or '').strip().lower()
        if key:
            theo_gm.setdefault(key, []).append(k)
    for ds in theo_gm.values():
        ds.sort(key=lambda x: (the[x]['sd'] or the[x]['rd'] or 0))
        for x in ds:
            the[x]['cung'] = [y for y in ds if y != x]
    theo_conv = {}
    for ma, v in (data.get('pk') or {}).items():
        conv = v[4] if len(v) > 4 else None
        if conv and ma in the:
            theo_conv.setdefault(conv, []).append(ma)
    ra = {'ngay': data['ngay'], 'the': the, 'conv': theo_conv}
    f = os.path.join(thu_muc, 'the-hoc-vien.json')
    tam = f + '.tam'
    with open(tam, 'w', encoding='utf-8') as o:
        json.dump(ra, o, ensure_ascii=False, separators=(',', ':'))
    os.replace(tam, f)
    print('Thẻ học viên cho Trợ lý:', len(the), 'mã |', len(theo_conv), 'hội thoại nối sẵn |', os.path.getsize(f) // 1024, 'KB')
