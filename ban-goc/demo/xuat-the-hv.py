"""28/11: thẻ học viên cho khung Trợ lý trên Pancake (thầy: "bảo lưu xong phải điền note Pancake rất thủ công").
nap-ho-so-that.py gọi xuat(data, thu_muc) sau khi đã có data['hv'] và data['pk'] → ghi the-hoc-vien.json cho máy chủ Trợ lý đọc.
Tính hạn y hệt web Hồ sơ (ed, tla trong ho-so-hoc-vien-thu.html). Chỉ ghi file trong data-private, không in thông tin học viên.
Ngày = số ngày kể từ 01/01/1970 (giống web Hồ sơ)."""
import os, json, urllib.request

# 12/12 thầy: luật gói ở một file chung (copilot/data/luat-goi.json), không viết cứng ở đây nữa
_LUAT = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'copilot', 'data', 'luat-goi.json'), encoding='utf-8'))
GOI, GOI_MD = _LUAT['goi'], _LUAT['goi_mac_dinh']


def che(gm):
    # 28/11 thầy: khung Trợ lý chỉ đội dùng, cần thấy đủ Gmail (không che nữa). File vẫn chỉ nằm trong data-private.
    gm = (gm or '').strip()
    return gm if '@' in gm else ''


def doc_het_han(thu_muc):
    """18/12 BÍ THƯ duyệt (SGD đề nghị): khoá "Hết hạn kích hoạt" lấy từ app Hồ sơ, vì dấu Quản lý mở lại chỉ có trong CSDL app.
    Cửa chỉ đọc /api/tro-ly/het-han-kich-hoat (khoá chung như dong-bo-dong-hanh.mjs). Không đọc được thì trả None: thẻ giữ như cũ."""
    try:
        with open(os.path.join(os.path.dirname(thu_muc), 'tro-ly', 'khoa-ho-so-app.txt'), encoding='utf-8') as f:
            khoa = f.read().strip()
        app = (os.environ.get('HO_SO_APP_URL') or 'http://127.0.0.1:8000').rstrip('/')
        req = urllib.request.Request(app + '/api/tro-ly/het-han-kich-hoat', headers={'x-tro-ly-khoa': khoa})
        with urllib.request.urlopen(req, timeout=10) as r:
            x = json.load(r)
        return {'het': x.get('ds') or {}, 'moLai': x.get('moLai') or {}}
    except Exception as e:  # noqa: BLE001 — không in khoá, chỉ báo không đọc được
        print('Thẻ học viên: chưa đọc được khoá hết hạn kích hoạt từ app Hồ sơ (' + type(e).__name__ + '), thẻ không có ô này lần này')
        return None


def _so_ngay(iso):
    import datetime
    return (datetime.date.fromisoformat(iso) - datetime.date(1970, 1, 1)).days


def xuat(data, thu_muc, het_han=False):
    """het_han: kết quả doc_het_han (bài kiểm truyền thẳng); False = tự đọc từ app."""
    if het_han is False:
        het_han = doc_het_han(thu_muc)
    the, theo_gm, da = {}, {}, set()
    for r in data['hv']:
        ma, fb, gmail, goi, khoa, loai, rd, sd, fp, them, bl, aq, ar, at, gc, blgc = r[:16]
        nguon = r[21] if len(r) > 21 else ''
        k = ma if ma not in da else ma + ' (' + goi + ')'  # giống napThat: mã dùng lại ở 2 gói
        da.add(k)
        g = GOI.get(goi, GOI[GOI_MD])
        blg = [list(x) for x in bl]  # thứ tự như sheet: web Hồ sơ đánh số đợt (bl0, bl1…) theo thứ tự này
        bl = sorted(blg, key=lambda x: x[0])
        goc = None if sd is None else sd + g['ngay'] + (g['fp'] if fp is None else fp) + sum(x[1] for x in them)
        ed = None if goc is None else goc + (sum(e - s for s, e in bl) if g['bl'] else 0)
        the[k] = {'ma': ma.split(' ')[0].split('·')[0], 'goi': goi, 'khoa': khoa or '', 'loai': loai or '', 'rd': rd, 'sd': sd,
                  'goc': goc, 'ed': ed, 'blTinh': g['bl'], 'bl': bl, 'them': [[x[0], x[1]] for x in them],
                  'gh': at or '', 'blgc': (blgc or '')[:160], 'gm': che(gmail), 'nguon': nguon or '',
                  # 04/12: máy chủ tự tính Việc hôm nay của CSKH (không cần mở web Hồ sơ) ⇒ cần thêm tên, ngày sheet ghi đã nhắc 1/2
                  'fb': fb or '', 'tpk': ((data.get('pk') or {}).get(k) or [''])[0] or '', 'n1': aq, 'n2': ar, **({'blg': blg} if blg != bl else {})}
        # 18/12: Hết hạn kích hoạt (app tính, gồm hạn tính từ khoá cũ): hkHet = đang hết hạn, chưa mở lại; hkMoLai = Quản lý đã mở lại.
        # hk = hạn kích hoạt (số ngày như rd, sd). Khoá đã có ngày bắt đầu thì không xét.
        if het_han and sd is None:
            if k in het_han['het']:
                the[k].update(hkHet=True, hk=_so_ngay(het_han['het'][k]))
            elif k in het_han['moLai']:
                the[k].update(hkMoLai=True, hk=_so_ngay(het_han['moLai'][k]))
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
    ra = {'ngay': data['ngay'], 'the': the, 'conv': theo_conv, 'gop': data.get('gop') or []}
    f = os.path.join(thu_muc, 'the-hoc-vien.json')
    tam = f + '.tam'
    with open(tam, 'w', encoding='utf-8') as o:
        json.dump(ra, o, ensure_ascii=False, separators=(',', ':'))
    os.replace(tam, f)
    print('Thẻ học viên cho Trợ lý:', len(the), 'mã |', len(theo_conv), 'hội thoại nối sẵn |',
          (str(sum(1 for x in the.values() if x.get('hkHet'))) + ' hết hạn kích hoạt') if het_han else 'chưa có ô hết hạn kích hoạt', '|',
          os.path.getsize(f) // 1024, 'KB')
