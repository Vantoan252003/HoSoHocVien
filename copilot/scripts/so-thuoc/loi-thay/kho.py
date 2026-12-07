# Kho câu gốc của thầy cho sổ thuốc: ca REF (phiếu ca ĐÃ XOÁ TÊN) + phiên sửa bài của Tuấn Vinh 16–30/11 (xoá tên học viên TẠI MÁY trước khi in).
# Không đọc: 12 ca giữ kín vòng 1, 12 ca chấm mù vòng 2, ca còn cảnh báo tên, và mọi dữ liệu trước 16/11.
import json, os, re, unicodedata

def chuan(s):
    s = unicodedata.normalize('NFD', str(s).lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').replace('đ', 'd')
    return re.sub(r'[^a-z0-9#]+', ' ', s).strip()

def gon(s):  # gom khoảng trắng (để so nguyên văn)
    return re.sub(r'\s+', ' ', str(s)).strip()

class Kho:
    def __init__(self, copilot):
        self.R = copilot
        self.SO = json.load(open(copilot + '/server/so-thuoc.json', encoding='utf8'))
        D = copilot + '/data-private/ref-sua-bai/'
        self.D = D
        self.cam = set(json.load(open(D + 'thu-nghiem-ab/GIU_KIN.json', encoding='utf8'))['ca']) | set(c['refId'] for c in json.load(open(D + 'vong-2/ca.json', encoding='utf8')) if c.get('refId'))
        self.W = copilot + '/data-private/audit-pancake/tool/work/'
        self._tv = {}

    # ---- danh sách dòng của sổ: (id để gõ, nhóm, chữ, nguồn)
    def dong(self):
        out = []
        for l in self.SO['loi']:
            for g in ['nguyen_nhan', 'tran_an', 'vi_sao', 'song_song', 'cach_tap', 'lieu']:
                for i, x in enumerate(l[g]): out.append(('%s.%s.%d' % (l['ma'], g, i), '%s.%s' % (l['ma'], g), x['t'], x.get('n') or []))
        for k in ['dap_hv', 'khen', 'gui_lai', 'dat_luu_y', 'quy_tac_bai_moi']:
            for i, x in enumerate(self.SO[k]): out.append(('%s.%d' % (k, i), k, x['t'], x.get('n') or []))
        return out

    # ---- nguồn → danh sách bong bóng của thầy (đã xoá tên)
    def ref(self, ma):
        if ma in self.cam: return None
        f = self.D + 'ca/' + ma + '.json'
        if not os.path.exists(f): return None
        j = json.load(open(f, encoding='utf8'))
        if j.get('canh_bao_ten'): return None
        return [gon(x['text']) for x in j['luot'] if x.get('vai') == 'thay' and gon(x.get('text'))]

    def _ngay(self, d):
        if d not in self._tv:
            if not re.fullmatch(r'2026-11-(1[6-9]|2\d|30)', d): raise Exception('ngoài khung 16–30/11: ' + d)
            p = json.load(open(self.W + d + '/10_phien.json', encoding='utf8'))
            kl = json.load(open(self.W + d + '/30_ket_luan.json', encoding='utf8'))
            self._tv[d] = [x for x in p if x['gv'] == 'Tuấn Vinh' and any(k['tac_vu'] == 'Sửa bài' for k in kl.get(x['id'], []))]
        return self._tv[d]

    def tv_tho(self, ma):  # nguyên văn (chỉ dùng để SO, không in)
        _, mm, dd, nn = ma.split('-')
        ds = self._ngay('2026-%s-%s' % (mm, dd)); i = int(nn) - 1
        if i < 0 or i >= len(ds): return None, None
        p = ds[i]
        return p, [gon(b['x']) for b in p['body'] if b['w'] == 'Tuấn Vinh' and gon(b.get('x'))]

    def tv(self, ma):  # đã xoá tên học viên
        p, bb = self.tv_tho(ma)
        if p is None: return None
        return [xoa_ten(b, p.get('hv') or '') for b in bb]

    def gv_tho(self, ma):
        """Ca đạt chuẩn của GV khác trên Pancake (vd THV-mm-dd-hhmm = Thành Vinh): tra theo sid ghi trong ca-gv.json. Trả (phiên, [bong bóng nguyên văn])."""
        reg = json.load(open(self.D + 'so-thuoc/ca-gv.json', encoding='utf8'))['ca'].get(ma)
        if not reg: return None, None
        d = reg['ngay']
        if not re.fullmatch(r'2026-11-(1[3-9]|2\d|30)|2026-12-01', d): raise Exception('ngoài khung 13/11–01/12: ' + d)
        p = [x for x in json.load(open(self.W + d + '/10_phien.json', encoding='utf8')) if x['id'] == reg['sid']]
        if not p: return None, None
        return p[0], [gon(b['x']) for b in p[0]['body'] if b['w'] == reg['w'] and gon(b.get('x'))]

    def nguon(self, ma):
        if ma.startswith('THV-'):
            p, bb = self.gv_tho(ma)
            return None if p is None else [xoa_ten(b, p.get('hv') or '') for b in bb]
        if ma.startswith('TV-'): return self.tv(ma)
        if ma.startswith('SACH'): return None
        return self.ref(ma)

    def nguon_tho(self, ma):  # để kiểm nguyên văn
        if ma.startswith('THV-'): return self.gv_tho(ma)[1]
        if ma.startswith('TV-'): return self.tv_tho(ma)[1]
        return self.ref(ma)

THUONG = set('mai an hai thu hoa tay ba bay nam sau tam chin muoi xuan ha dong dao le ly kim ngoc phuc loc tho hanh thao tu van ky yen binh tinh tien hien hau duc tai tri cuong manh giang son hai long phuong quy thanh trung nhan nghia tin vui hong tham vang bac sang toi chieu'.split())
XUNG = set('em e chi anh co chu ban be chao hi hello da con chau me bo'.split())
SAU = set('oi ne a nhe nha nhen hen a'.split())
NHAC = set('fa sol do re mi la si cn bt t2 t3 t4 t5 t6 t7 ok kq pedal metronome staccato legato'.split())

def xoa_ten(text, hv):
    ten = set(t for t in chuan(hv).split() if len(t) >= 2)
    text = re.sub(r'https?://\S+|www\.\S+|\S+@\S+\.\S+', '[LINK]', text)
    text = re.sub(r'(?<!\d)\d{8,}(?!\d)', '[SỐ]', text)
    tok = re.split(r'(\s+)', text)
    chu = [i for i, t in enumerate(tok) if t.strip()]
    for k, i in enumerate(chu):
        w = tok[i]; lo = re.sub(r'^\W+|\W+$', '', w, flags=re.U); c = chuan(lo)
        if not c: continue
        truoc = chuan(tok[chu[k - 1]]) if k > 0 else ''
        sau = chuan(tok[chu[k + 1]]) if k + 1 < len(chu) else ''
        hoa = lo[:1].isupper()
        xoa = False
        if c in ten:
            if hoa or truoc in XUNG or sau in SAU or (c not in THUONG and len(c) >= 3): xoa = True
        elif hoa and k > 0 and truoc in XUNG and c not in NHAC and not tok[chu[k - 1]].rstrip().endswith(('.', '!', '?', ':')) and len(c) >= 2 and not lo.isupper():
            xoa = True  # "bé Na", "chị Lan": tên người không có trong trường hv
        if xoa: tok[i] = w.replace(lo, '[HV]')
    return ''.join(tok)

BO = set('la va thi ma cua cho de nen khi neu vi con cac nhung mot nay do rat hon cung lai roi da se dang duoc khong chua hay hoac o tren duoi vao ra len xuong voi tu den minh em thay cai thi cung nhe nha nhen ne hen a ko dc'.split())
def tu(t): return [x for x in chuan(t).split() if len(x) > 1 and x not in BO]

def cau(b):  # tách một bong bóng thành các câu (giữ nguyên văn)
    return [s.strip() for s in re.split(r'(?<=[.!?…])\s+|\s+\|\s+', b) if s.strip()]

def ung_vien(t, bb, toi_da=1, dai=230):
    """Các đoạn nguyên văn khớp nhất với ý t trong danh sách bong bóng bb."""
    w = tu(t); out = []
    if not w or not bb: return out
    for b in bb:
        cs = cau(b)
        for i, s in enumerate(cs):
            st = set(chuan(s).split()); d = sum(1 for x in w if x in st) / len(w)
            doan = s
            j = i + 1
            while len(doan) < 90 and j < len(cs): doan += ' ' + cs[j]; j += 1
            if len(doan) < 60 and i > 0: doan = cs[i - 1] + ' ' + doan
            out.append((d, doan[:dai]))
    out.sort(key=lambda x: -x[0])
    kq = []; da = set()
    for d, s in out:
        if s in da or d < 0.2: continue
        kq.append((d, s)); da.add(s)
        if len(kq) >= toi_da: break
    return kq
