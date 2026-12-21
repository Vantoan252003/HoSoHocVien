"""Hỏi nhanh của Hồ sơ học viên: chép theo botHoi / traLoi của bản gốc (demo/ho-so-hoc-vien-thu.html).

Không dùng AI: tra học viên theo mã khoá, tên, Gmail, SĐT; đếm theo câu hỏi (hết bảo lưu, hết hạn, bắt đầu học,
đăng ký mới, gia hạn, kèm hôm nay / ngày mai / tuần này / tháng này); chỉ cách làm trong tool.
Trả về đoạn HTML y chang bản gốc; nút trong đó mang data-act / data-bot để trang bấm được.
Danh sách dài nhớ theo từng người đăng nhập (để "Xem thêm", "còn ai nữa").
"""
from __future__ import annotations

import re
import threading
from html import escape

from .checks import res_block
from .engine import ACTIVE, Enr, World
from .rules import CODE_RE, PACKAGES, PHONE_RE, RES_MAX, RES_MIN, fmt, fmt_s, fold, make_day, month_start, n2d, norm_phone

# Tab của từng vai (giống frontend/src/ho-so/tabs.ts ROLE_TABS)
ROLE_TABS = {"cskh": ["viec", "tq", "bl", "moi", "hv"], "gv": ["moi", "bl", "hv"], "sales": ["moi", "hv"], "ql": ["duyet", "cong", "moi", "hv", "tq", "ns"]}

BOT_DUNG = set((
    "hoc vien hv ban ho so tra tim xem cho em minh oi a nhe nha giup voi cua la gi nao may con bao nhieu ngay luu het han khi nao "
    "dang ket thuc gia toi da quy dinh duoc dot the thi va hay khoa hoc goi hom nay tuan thang nay toi trong tong tat ca moi dang ky bat dau sap chua kich hoat hen "
    "cach lam sao nhu huong dan bam o dau duyet cho cong ghi chu sua anh chi thay co ad admin hoi biet muon can ai so luong dem list danh sach 20w 12w 8w w ai nhung liet ke nguoi se mai qua kia mot sau ket thuc"
).split(" "))
BOT_LO = 30
BOT_GOI = {"gv": ["Ai hết bảo lưu ngày mai?", "Bao nhiêu học viên đang bảo lưu?", "Quy định bảo lưu"],
           "cskh": ["Ai hết hạn tuần này?", "Ai hết bảo lưu hôm nay?", "Nhắc học viên thế nào?"],
           "ql": ["Đợt chờ duyệt", "Đăng ký mới tháng này", "Ai hết hạn tuần này?"]}

_lock = threading.Lock()
_state: dict[str, dict] = {}  # id người dùng → {"ds": {id: danh sách}, "cuoi": id, "n": số đếm}


def esc(s) -> str:
    return escape(str(s if s is not None else ""), quote=True)


class Bot:
    def __init__(self, w: World, T: int, role: str, uid: str):
        self.w, self.T, self.role = w, T, role
        with _lock:
            self.st = _state.setdefault(uid, {"ds": {}, "cuoi": 0, "n": 0})

    # ---------------------------------------------------------- tiện ích
    def co_tab(self, k: str) -> bool:
        return k in ROLE_TABS.get(self.role, [])

    def nut_tab(self, k: str, ten: str) -> str:
        return f'<button class="btn phu sm" data-act="tab" data-v="{k}">{esc(ten)}</button>' if self.co_tab(k) else ""

    def pill(self, h: Enr) -> str:
        t, c = h.status(self.T)
        return f'<span class="pill p-{c}">{esc(t)}</span>'

    def people(self) -> dict[int, dict]:
        if not hasattr(self, "_pp"):
            self._pp = {p["sid"]: p for p in self.w.people(self.T)}
        return self._pp

    @staticmethod
    def dang_bl(h: Enr, T: int):
        return next((r for r in h.res if not r.pending and r.s <= T < r.e), None)

    # ---------------------------------------------------------- thẻ một học viên (botThe)
    def the(self, p: dict) -> str:
        T = self.T
        c, e = p["cur"], p["e"]
        g = c.pkg
        dl = []
        if c.het_han_kh(T):
            dl.append(f"Hết hạn kích hoạt ngày <b>{fmt(c.han_kh)}</b>, cần Quản lý mở lại.")
        elif c.sd is None:
            dl.append("Chưa kích hoạt khoá học.")
        elif c.sd > T:
            dl.append(f"Hẹn bắt đầu học <b>{fmt(c.sd)}</b>.")
        else:
            dl.append(f"Kết thúc khoá <b>{fmt(e)}</b> · " + (f"còn {e - T} ngày" if e > T else "hết hạn hôm nay" if e == T else f"đã hết hạn {T - e} ngày trước") + ".")
        dang = self.dang_bl(c, T)
        if dang:
            dl.append(f"Đang bảo lưu tới <b>{fmt(dang.e)}</b>.")
        if g["res"] and c.sd is not None:
            cho = sum(1 for r in c.res if r.pending)
            dl.append(f"Bảo lưu đã dùng {c.tla()}/{RES_MAX} ngày · {len(c.res)} đợt" + (f" · {cho} đợt chờ duyệt" if cho else "") + f". Còn được {max(0, RES_MAX - c.tla())} ngày.")
        elif not g["res"]:
            dl.append(f"Gói {c.goi} không có bảo lưu.")
        if len(p["ds"]) > 1:
            dl.append(f"Đã đăng ký {len(p['ds'])} lần.")
        nut = [f'<button class="btn phu sm" data-act="xem" data-sid="{p["sid"]}">Mở hồ sơ</button>']
        if self.co_tab("bl") and not res_block(c, T):
            nut.append(f'<button class="btn mau sm" data-mau="bl" data-act="dibl" data-ma="{esc(c.code)}">Bảo lưu</button>')
        if self.co_tab("moi"):
            nut.append(f'<button class="btn mau sm" data-mau="moi" data-act="dighgh" data-id="{c.id}" data-sid="{p["sid"]}">Gia hạn</button>')
        return (f'<div class="bot-the"><div><b>{esc(p["fb"])}</b> {self.pill(c)}</div><div class="meta">{esc(c.goi)} · {esc(c.course or "—")} · {esc(c.code)}</div>'
                + "".join(f"<div>{x}</div>" for x in dl) + f'<div class="bot-nut-ls">{"".join(nut)}</div></div>')

    def the_sid(self, sid: int) -> str | None:
        p = self.people().get(sid)
        return self.the(p) if p else None

    # ---------------------------------------------------------- tra học viên (botTra)
    def tra(self, q: str, chi_ten: bool = False) -> str | None:
        E = list(self.w.E.values())
        if CODE_RE.match(q):
            hs = [h for h in E if h.base == q]
        elif chi_ten:
            hs = [h for h in E if q in fold(" ".join([h.fb, h.full_name, h.gmail]))][:6]
        else:
            hs = self.w.search(q, 6)
        if not hs:
            return None
        pp = self.people()
        ps = [pp[s] for s in dict.fromkeys(h.sid for h in hs) if s in pp]
        if len(ps) == 1:
            return self.the(ps[0])
        return (f"Có {len(ps)} học viên khớp. Bấm để xem:<div class=\"bot-ds\">"
                + "<br>".join(f'<button class="lk" data-bot="the" data-g="{p["sid"]}">{esc(p["fb"])}</button> <span class="meta">{esc(p["cur"].code)} · {esc(p["tt"])}</span>' for p in ps)
                + "</div>")

    # ---------------------------------------------------------- khoảng ngày trong câu (botKhung)
    def khung(self, k: str):
        T = self.T

        def nhan(a, b, t):
            return (a, b, t + (f" ({fmt_s(a)})" if a == b else f" ({fmt_s(a)}–{fmt_s(b)})"))

        if re.search(r"hom nay", k):
            return nhan(T, T, "hôm nay")
        if re.search(r"ngay mai|\bmai\b", k):
            return nhan(T + 1, T + 1, "ngày mai")
        if re.search(r"hom qua", k):
            return nhan(T - 1, T - 1, "hôm qua")
        if re.search(r"ngay kia|\bmot\b", k):
            return nhan(T + 2, T + 2, "ngày kia")
        if re.search(r"tuan (nay|toi|sau)|7 ngay|trong tuan", k):
            return nhan(T + 1, T + 7, "trong 7 ngày tới")
        if re.search(r"thang nay", k):
            d = n2d(T)
            y, m = d.year, d.month
            return nhan(month_start(T), make_day(y + 1 if m == 12 else y, 1 if m == 12 else m + 1, 1) - 1, "tháng này")
        return None

    # ---------------------------------------------------------- danh sách (botDanhSach / botThem)
    def dong(self, ds: list) -> str:
        return "<br>".join(f'<button class="lk" data-act="xem" data-sid="{h.sid}">{esc(h.fb)}</button> <span class="meta">{esc(h.code)}{esc(x)}</span>' for h, x in ds)

    def nut_them(self, i: int) -> str:
        d = self.st["ds"].get(i)
        if not d:
            return ""
        con = len(d["ds"]) - d["da"]
        if con <= 0:
            return ""
        return f'<button class="chip" data-bot="them" data-id="{i}">' + (f"Xem thêm {BOT_LO} người (còn {con})" if con > BOT_LO else f"Xem {con} người còn lại") + "</button>"

    def them(self, i: int, het_luon: bool = False) -> str:
        d = self.st["ds"].get(i)
        if not d:
            return "Danh sách cũ đã đóng. Hỏi lại câu trước để em đếm lại nhé."
        if d["da"] >= len(d["ds"]):
            return f"Đã hiện đủ {len(d['ds'])} {esc(d['tieuDe'])}."
        tu = d["da"]
        lo = d["ds"][tu:len(d["ds"]) if het_luon else tu + BOT_LO]
        d["da"] += len(lo)
        nut = self.nut_them(i)
        return (f'<div class="meta">{esc(d["tieuDe"])}: người {tu + 1}–{d["da"]} trên {len(d["ds"])}</div><div class="bot-ds">{self.dong(lo)}</div>'
                + (f'<div class="bot-nut-ls">{nut}</div>' if nut else '<div class="meta">Đã hiện đủ.</div>'))

    def danh_sach(self, ds: list, tieu_de: str, nut: str | None = None) -> str:
        N = 8
        theo_goi = [(g, sum(1 for h, _ in ds if h.goi == g)) for g in PACKAGES]
        theo_goi = [x for x in theo_goi if x[1]]
        hien = ds[:N]
        with _lock:
            self.st["n"] += 1
            i = self.st["n"]
            self.st["ds"][i] = {"ds": ds, "tieuDe": tieu_de, "da": len(hien)}
            self.st["cuoi"] = i
            for k in list(self.st["ds"]):
                if k < i - 10:
                    del self.st["ds"][k]
        return (f'<b class="bot-so">{len(ds)}</b> {esc(tieu_de)}'
                + (f'<div class="meta">{" · ".join(f"{g} {n}" for g, n in theo_goi)}</div>' if len(theo_goi) > 1 else "")
                + (f'<div class="bot-ds">{self.dong(hien)}</div>' if hien else "")
                + f'<div class="bot-nut-ls">{self.nut_them(i)}{nut if nut is not None else self.nut_tab("tq", "Mở Tổng quan")}</div>')

    # ---------------------------------------------------------- đếm (botDem)
    def dem(self, k: str) -> str | None:
        T = self.T
        E = list(self.w.E.values())

        def het_bl(h, a, b):
            x = next((r for r in h.res if not r.pending and a <= r.e <= b), None)
            return x.e if x else None

        def het_han(h, a, b):
            e = h.end()
            return e if h.sd is not None and h.sd <= T and a <= e <= b else None

        SU_KIEN = [
            (r"het (han )?bao luu|bao luu (ket thuc|het)|hoc lai", "hết bảo lưu", het_bl),
            (r"het han|ket thuc khoa|het khoa", "hết hạn khoá", het_han),
            (r"bat dau hoc|vao hoc|bat dau(?!.*bao luu)", "bắt đầu học", lambda h, a, b: h.sd if h.sd is not None and a <= h.sd <= b else None),
            (r"gia han", "gia hạn", lambda h, a, b: h.rd if h.renewal and h.rd is not None and a <= h.rd <= b else None),
            (r"dang ky|ho so moi|hoc vien moi", "đăng ký mới", lambda h, a, b: h.rd if not h.renewal and h.rd is not None and a <= h.rd <= b else None),
        ]

        def nghi_toi(h):
            b = self.dang_bl(h, T)
            return " · nghỉ tới " + fmt_s(b.e) if b else ""

        TINH_TRANG = [
            (r"cho duyet", "học viên có đợt bảo lưu chờ Quản lý duyệt", lambda h: any(r.pending for r in h.res), ("duyet", "Mở Chờ duyệt"), None),
            (r"sap het han", "học viên sắp hết hạn (còn 10 ngày trở xuống)", lambda h: h.status(T)[0] == "Sắp hết hạn", None, None),
            (r"dang bao luu", "học viên đang bảo lưu", lambda h: h.on_res(T), None, nghi_toi),
            (r"chua kich hoat", "hồ sơ chưa kích hoạt", lambda h: h.sd is None, None, None),
            (r"hen ngay hoc|sap vao hoc|chua bat dau", "học viên đã hẹn ngày học", lambda h: h.status(T)[0] == "Đã hẹn ngày học", None, None),
            (r"dang hoc", "học viên đang học (tính cả sắp hết hạn, đang bảo lưu)", lambda h: h.status(T)[0] in ACTIVE, None, None),
        ]
        kh = self.khung(k)
        sk = next((x for x in SU_KIEN if re.search(x[0], k)), None)
        tt = next((x for x in TINH_TRANG if re.search(x[0], k)), None)
        if sk and (kh or not tt) and not (sk[1] == "hết hạn khoá" and not kh and re.search(r"sap", k)):
            a, b, nhan = kh or (T, T, f"hôm nay ({fmt_s(T)})")
            ds = sorted(((h, sk[2](h, a, b)) for h in E), key=lambda x: (x[1] if x[1] is not None else 0, x[0].id))
            ds = [(h, "" if a == b else " · " + fmt_s(d)) for h, d in ds if d is not None]
            return self.danh_sach(ds, f"học viên {sk[1]} {nhan}")
        if tt:
            ds = sorted((h for h in E if tt[2](h)), key=lambda h: (h.end() if h.end() is not None else 0, h.id))
            ngay = tt[4] or (lambda h: " · hết khoá " + fmt_s(h.end()) if h.sd is not None and h.sd <= T else "")
            return self.danh_sach([(h, ngay(h)) for h in ds], tt[1], self.nut_tab(*tt[3]) if tt[3] else None)
        return None

    # ---------------------------------------------------------- chỉ cách làm (CACH)
    def cach(self, k: str) -> str | None:
        r = self.role
        if re.search(r"bao luu", k):
            if self.co_tab("bl"):
                return (f"Bảo lưu:<ol><li>Vào tab <b>Bảo lưu</b>.</li><li>Gõ mã khoá, tên Facebook hoặc Gmail rồi chọn học viên. Học viên vừa nhắn xin bảo lưu trên Pancake có sẵn ở mục <b>Đề xuất từ Pancake</b>.</li>"
                        f"<li>Chọn ngày bắt đầu, rồi số ngày hoặc ngày kết thúc. Mỗi đợt tối thiểu {RES_MIN} ngày. Máy tự tính ngày hết khoá mới.</li><li>Bấm <b>Chốt bảo lưu</b>, chép tin gửi học viên.</li></ol>Tổng quá {RES_MAX} ngày thì đợt đó chờ Quản lý duyệt."
                        f'<div class="bot-nut-ls">{self.nut_tab("bl", "Mở tab Bảo lưu")}</div>')
            if r == "ql":
                return f'GV hoặc CSKH làm bảo lưu ở tab Bảo lưu. Đợt nào làm tổng quá {RES_MAX} ngày thì về tab <b>Chờ duyệt</b> để Quản lý duyệt hoặc từ chối.<div class="bot-nut-ls">{self.nut_tab("duyet", "Mở Chờ duyệt")}</div>'
            return "Bảo lưu do GV hoặc CSKH làm. Tình trạng bảo lưu xem ở trang học viên."
        if re.search(r"gia han|dang ky moi|ho so moi|tao ho so", k):
            if self.co_tab("moi"):
                return ("Hồ sơ mới / Gia hạn:<ol><li>Vào tab <b>Hồ sơ mới / Gia hạn</b>, chọn <b>Đăng ký lần đầu</b> hoặc <b>Gia hạn</b>.</li><li>Điền Facebook, Gmail, gói, khoá học, ngày đăng ký. Mã khoá máy tự cấp.</li><li>Bấm lưu.</li></ol>"
                        "Nhanh hơn: mở trang học viên rồi bấm <b>Gia hạn</b>, thông tin cũ điền sẵn. Đang mở Pancake thì bấm nút Hồ sơ trên khung Trợ lý."
                        f'<div class="bot-nut-ls">{self.nut_tab("moi", "Mở Hồ sơ mới / Gia hạn")}</div>')
            return "Việc này chưa mở cho vai của bạn."
        if re.search(r"cong ngay|tang ngay|nghi le|bao tri|den bu", k):
            if r == "ql":
                return f'Cộng ngày: cho nhiều học viên một lúc (nghỉ lễ, bảo trì) thì vào tab <b>Cộng ngày hàng loạt</b>. Cho một học viên thì mở trang học viên, bấm <b>+ Cộng ngày</b>.<div class="bot-nut-ls">{self.nut_tab("cong", "Mở Cộng ngày hàng loạt")}</div>'
            return "Chỉ Quản lý cộng ngày được. Mở trang học viên, bấm <b>+ Cộng ngày học</b> ở lần đăng ký cần cộng rồi <b>Gửi đề nghị</b>; ngày cộng thêm áp dụng sau khi Quản lý duyệt."
        if re.search(r"sua ho so|doi ngay|sua ngay|sai thong tin|doi gmail|doi khoa", k):
            return "Mở trang học viên, bấm <b>Sửa hồ sơ</b> ngay dưới tên. Mọi lần sửa đều được ghi lại."
        if re.search(r"ghi chu", k):
            return "Mở trang học viên, bấm <b>Ghi chú</b> ngay dưới tên, gõ rồi bấm <b>Thêm ghi chú</b>. Ghi chú có tên người ghi và ngày, không xoá được."
        if re.search(r"nhac|soan tin|tin nhan|pancake", k):
            if r == "cskh":
                return ("Nhắc học viên: vào tab <b>Việc hôm nay</b>, bấm <b>Soạn tin</b>, chép rồi dán vào Pancake. Máy tự đọc Pancake để đánh dấu đã nhắc; chưa thấy thì bấm <b>Đánh dấu tay</b>."
                        f'<div class="bot-nut-ls">{self.nut_tab("viec", "Mở Việc hôm nay")}</div>')
            if r == "gv":
                return ("Học viên nhắn xin bảo lưu trên Pancake sẽ tự hiện ở tab Bảo lưu, mục <b>Đề xuất từ Pancake</b>. Đang mở hội thoại thì bấm nút Hồ sơ trên khung Trợ lý để điền sẵn."
                        f'<div class="bot-nut-ls">{self.nut_tab("bl", "Mở tab Bảo lưu")}</div>')
            return "Nhắc học viên do CSKH làm ở tab Việc hôm nay. Đề xuất bảo lưu từ Pancake hiện ở tab Bảo lưu của GV và CSKH."
        if re.search(r"ma dang nhap|quen ma|doi ma|cap ma|mat khau|dang nhap", k):
            if r == "ql":
                return f'Cấp lại mã 6 số ở tab <b>Nhân sự &amp; mã</b>. Mã cũ hết dùng ngay.<div class="bot-nut-ls">{self.nut_tab("ns", "Mở Nhân sự & mã")}</div>'
            return "Quên hoặc lộ mã thì báo Quản lý cấp mã mới. Một mã dùng được cho cả Hồ sơ và Đăng ký ca."
        return None

    @staticmethod
    def quy_dinh_bl() -> str:
        co = ", ".join(f"<b>{k}</b>" for k, v in PACKAGES.items() if v["res"])  # 15/12: đọc luật gói (DH cũng được)
        return (f"Bảo lưu:<ul><li>Chỉ gói {co} được bảo lưu.</li><li>Mỗi đợt tối thiểu <b>{RES_MIN} ngày</b>.</li><li>Tổng tối đa <b>{RES_MAX} ngày</b>, chia bao nhiêu đợt cũng được. Quá {RES_MAX} ngày thì cần Quản lý duyệt.</li>"
                "<li>Học viên chưa bắt đầu học hoặc đã hết hạn thì chưa bảo lưu được.</li></ul>Gõ mã khoá để xem học viên còn bao nhiêu ngày.")

    @staticmethod
    def quy_dinh_goi() -> str:
        return "Số ngày của từng gói:<ul>" + "".join(
            f"<li><b>{g}</b>: {x['days']} ngày" + (f" + {x['bonus']} ngày ưu đãi" if x["bonus"] else "") + (", được bảo lưu" if x["res"] else "") + "</li>" for g, x in PACKAGES.items()) + "</ul>"

    def goi_y(self) -> str:
        return '<div class="bot-goi">' + "".join(f'<button class="chip" data-bot="hoi" data-v="{esc(t)}">{esc(t)}</button>' for t in BOT_GOI.get(self.role, BOT_GOI["cskh"])) + "</div>"

    def chao(self) -> str:
        return f"Em tra được học viên (gõ mã khoá, tên Facebook, Gmail hoặc SĐT), đếm số liệu, và chỉ cách làm trong tool.{self.goi_y()}"

    # ---------------------------------------------------------- trả lời (traLoi)
    def tra_loi(self, q: str) -> str:
        k = re.sub(r"\s+", " ", re.sub(r"[?!.,;:()]", " ", fold(q))).strip()
        ma = (re.search(r"\b[A-Z]\d{5}\b", q.upper()) or [None])[0]
        mail = (re.search(r"[\w.+-]+@[\w.-]+\.[a-z]{2,}", q, re.I) or [None])[0]
        so = norm_phone((re.search(r"(?:\+?84|0)[\d\s.\-]{8,12}\d", q) or [""])[0])
        if ma or mail or PHONE_RE.match(so):
            x = ma or mail or so
            return self.tra(x) or f"Không thấy học viên nào có {esc(x)}."
        if re.match(r"^(chao|hi|hello|alo|xin chao|help|giup)\b", k):
            return self.chao()
        if re.search(r"cach|lam sao|the nao|nhu nao|o dau|huong dan|bam gi|lam gi|bang cach", k):
            c = self.cach(k)
            if c:
                return c
        cuoi = self.st["cuoi"]
        if cuoi and cuoi in self.st["ds"] and re.search(r"\b(nua|con lai|con ai|nhung ai|nhung nguoi|xem them|xem tiep|tiep theo|tat ca|toan bo|day du|xem het|het luon|liet ke het|ca danh sach)\b", k):
            if not self._dem_thu(k):
                return self.them(cuoi, bool(re.search(r"tat ca|toan bo|day du|xem het|het luon|liet ke het|ca danh sach", k)))
        ten = " ".join(w for w in k.split(" ") if w and w not in BOT_DUNG and not re.match(r"^\d{1,2}$", w))
        if len(ten) >= 3 and (" " + ten + " ") in (" " + k + " ") and not (re.search(r"\bai\b", k) and " " not in ten):
            r = self.tra(ten, True)
            if r:
                return r
        if re.search(r"bao luu", k) and re.search(r"quy dinh|toi da|duoc (bao nhieu|may)|bao nhieu (ngay|dot)|may (ngay|dot)|luat", k):
            return self.quy_dinh_bl()
        if re.search(r"20w|12w|8w|goi", k) and re.search(r"bao nhieu ngay|may ngay|uu dai|quy dinh", k):
            return self.quy_dinh_goi()
        d = self.dem(k)
        if d:
            return d
        if re.search(r"\bai\b|bao nhieu|danh sach|liet ke|\bmay (nguoi|hoc vien|ho so)", k):
            return ("Em chưa đếm được câu này. Em đếm được: hết bảo lưu, hết hạn, bắt đầu học, đăng ký mới, gia hạn (kèm hôm nay / ngày mai / tuần này / tháng này), "
                    f"đang bảo lưu, sắp hết hạn, chờ duyệt.{self.goi_y()}")
        c = self.cach(k)
        if c:
            return c
        if len(k.split(" ")) <= 3 and len(k) >= 2:
            r = self.tra(k, True)
            if r:
                return r
        return f"Em chưa hiểu câu này" + (f' và không thấy học viên nào khớp "{esc(ten)}"' if len(ten) >= 3 else "") + f". Thử hỏi:{self.goi_y()}"

    def _dem_thu(self, k: str) -> bool:
        """botDem có trả lời câu này không (bản gốc gọi botDem để thử; ở đây thử rồi bỏ danh sách vừa nhớ)."""
        n0, ds0, c0 = self.st["n"], dict(self.st["ds"]), self.st["cuoi"]
        ok = self.dem(k) is not None
        self.st["n"], self.st["ds"], self.st["cuoi"] = n0, ds0, c0
        return ok
