"""Số doanh thu cho khung Giám đốc, tính từ file gộp (gop.py). Không đọc sheet, không đụng cơ sở dữ liệu.

Kỳ đang chạy luôn so với ĐÚNG SỐ NGÀY ấy của kỳ trước và của năm trước."""
from __future__ import annotations

import datetime as dt
import re
from pathlib import Path

from .gop import TEN_LOI, TEN_RA, cong_thang, doc_json
from .nguon_sheet import CHUA_GHI

MANG = ("O", "V", "S")
# Đợt Black Friday: ngày đầu, ngày cuối (tháng, ngày) và số ngày theo dõi sau đợt. Theo thiết kế 14/12.
BF_TU, BF_DEN, BF_SAU = (11, 22), (12, 2), 10
SO_COT = {"thang": 24, "quy": 12, "nam": 5}

D1 = dt.timedelta(days=1)
_nho: dict = {"mt": None, "o": None}


def nap(d: Path | None) -> dict | None:
    """File gộp (nhớ theo giờ sửa file). None = chưa có số."""
    if d is None:
        return None
    try:
        mt = (d / TEN_RA).stat().st_mtime
    except OSError:
        return None
    if _nho["mt"] != (str(d), mt):
        o = doc_json(d / TEN_RA)
        if o is None:
            return _nho["o"] if (_nho["mt"] or ("",))[0] == str(d) else None
        _nho["mt"], _nho["o"] = (str(d), mt), o
    return _nho["o"]


def tinh_trang(d: Path | None, o: dict | None) -> dict:
    """Số tới ngày nào, lượt đọc mới nhất có hỏng không."""
    loi = doc_json(d / TEN_LOI) if d else None
    return {"toi": o["toi"] if o else None, "taiLuc": o["taiLuc"] if o else None, "loi": (loi or {}).get("loi"), "loiLuc": (loi or {}).get("luc")}


def toi(o: dict) -> dt.date:
    return dt.date.fromisoformat(o["toi"])


# ------------------------------------------------------------------ khoảng ngày
def _trong(theo_ngay: dict, a: dt.date, b: dt.date):
    x, y = a.isoformat(), b.isoformat()
    return (v for n, v in theo_ngay.items() if x <= n <= y)


def _cong(cap) -> list[int]:
    n = t = 0
    for a, b in cap:
        n += a
        t += b
    return [n, t]


def tong(o: dict, a: dt.date, b: dt.date) -> dict:
    """Trong khoảng [a, b]: tổng, theo việc (O/V/S), khách mới và khách quay lại (Online + Video call). Mỗi số là [đơn, tiền]."""
    mang = {m: [0, 0] for m in MANG}
    loai = {"moi": [0, 0], "lai": [0, 0]}
    for v in _trong(o["ngay"], a, b):
        for k, (n, t) in v.items():
            for x in (mang[k[0]], *([loai[k[1:]]] if k[1:] else [])):
                x[0] += n
                x[1] += t
    return {"tong": _cong(mang.values()), "mang": mang, "loai": loai}


def co_so(o: dict, a: dt.date) -> bool:
    return a >= dt.date.fromisoformat(o["tu"]).replace(day=1)


def ky_cua(loai: str, d: dt.date) -> tuple[dt.date, dt.date]:
    """(ngày đầu, ngày cuối) của tháng / quý / năm chứa ngày d."""
    n = {"thang": 1, "quy": 3, "nam": 12}[loai]
    a = dt.date(d.year, (d.month - 1) // n * n + 1, 1)
    return a, cong_thang(a, n) - D1


def ten_ky(loai: str, a: dt.date) -> str:
    return {"thang": f"Tháng {a.month}/{a.year}", "quy": f"Quý {(a.month + 2) // 3}/{a.year}", "nam": f"Năm {a.year}"}[loai]


def so_sanh(o: dict, loai: str, a: dt.date) -> dict:
    """Kỳ bắt đầu ngày a (tính tới ngày có số) so với kỳ trước và cùng kỳ năm trước, cùng số ngày."""
    cuoi = ky_cua(loai, a)[1]
    b = min(cuoi, toi(o))
    tron = b == cuoi
    ra = {"nay": {"a": a, "b": b}}
    for k, lui in (("truoc", {"thang": 1, "quy": 3, "nam": 12}[loai]), ("namTruoc", 12)):
        if k == "truoc" and loai == "nam":
            continue
        a2 = cong_thang(a, -lui)
        ra[k] = {"a": a2, "b": ky_cua(loai, a2)[1] if tron else cong_thang(b, -lui)}
    return {"ten": ten_ky(loai, a), "tron": tron, **{k: {"tu": x["a"].isoformat(), "den": x["b"].isoformat(), **tong(o, x["a"], x["b"])} for k, x in ra.items() if co_so(o, x["a"])}}


def chuoi(o: dict, loai: str) -> list[dict]:
    """Các kỳ gần nhất, cũ trước mới sau; kỳ cuối có thể còn dở."""
    a, out = ky_cua(loai, toi(o))[0], []
    while len(out) < SO_COT[loai] and co_so(o, a):
        cuoi = ky_cua(loai, a)[1]
        x = tong(o, a, min(cuoi, toi(o)))
        out.append({"ma": a.isoformat(), "ten": ten_ky(loai, a), "tong": x["tong"], "mang": x["mang"], "do": cuoi > toi(o)})
        a = cong_thang(a, -{"thang": 1, "quy": 3, "nam": 12}[loai])
    return out[::-1]


def chia(o: dict, chieu: str, a: dt.date, b: dt.date, truoc: tuple[dt.date, dt.date] | None) -> list[dict]:
    """Một cách chia (kênh, người chốt…): mỗi dòng [đơn, tiền] kỳ này và cùng kỳ năm trước, nhiều tiền đứng trước, "Chưa ghi" luôn cuối."""
    out = []
    for ten, theo in o["chieu"].get(chieu, {}).items():
        nay = _cong(_trong(theo, a, b))
        cu = _cong(_trong(theo, *truoc)) if truoc else None
        if nay[0] or (cu and cu[0]):
            out.append({"ten": ten, "nay": nay, "namTruoc": cu})
    return sorted(out, key=lambda x: (x["ten"] == CHUA_GHI, -x["nay"][1], -(x["namTruoc"] or [0, 0])[1]))


def loai_tk(ten: str) -> str:
    """Tài khoản công ty / cá nhân / cách khác (ví, tiền mặt, trả góp…)."""
    if "kim lan music" in ten.lower():
        return "congTy"
    return "caNhan" if re.fullmatch(r"[A-Z]+( [A-Z][a-z]*){2,}", ten) else "khac"


# ------------------------------------------------------------------ từng trang
def toan_canh(o: dict) -> dict:
    t = toi(o)
    nam = [x for x in (tong_thang(o, t.year - 1), tong_thang(o, t.year))]
    return {"thang": so_sanh(o, "thang", ky_cua("thang", t)[0]), "nam": so_sanh(o, "nam", ky_cua("nam", t)[0]),
            "theoThang": {"namTruoc": nam[0], "namNay": nam[1]}}


def tong_thang(o: dict, nam: int) -> dict:
    """12 tháng của một năm; tháng chưa tới hoặc chưa có số là None. `do` = tháng đang chạy."""
    t, out = toi(o), []
    for m in range(1, 13):
        a = dt.date(nam, m, 1)
        out.append(tong(o, a, min(ky_cua("thang", a)[1], t))["tong"] if a <= t and co_so(o, a) else None)
    return {"nam": nam, "thang": out, "do": t.month if t.year == nam and ky_cua("thang", t)[1] > t else None}


def black_friday(o: dict) -> dict | None:
    """Đợt gần nhất đã bắt đầu so với đợt năm trước, từng ngày; kèm 10 ngày sau đợt. Đợt đang chạy thì so cùng số ngày."""
    t = toi(o)
    nam = t.year if t >= dt.date(t.year, *BF_TU) else t.year - 1
    if not co_so(o, dt.date(nam - 1, *BF_TU)):
        return None
    dot = (dt.date(nam, *BF_DEN) - dt.date(nam, *BF_TU)).days + 1
    co = min((t - dt.date(nam, *BF_TU)).days + 1, dot + BF_SAU)
    out = {}
    for k, y in (("nay", nam), ("namTruoc", nam - 1)):
        a = dt.date(y, *BF_TU)
        ngay = [tong(o, a + D1 * i, a + D1 * i)["tong"] for i in range(co)]
        out[k] = {"nam": y, "ngay": ngay, "dot": _cong(ngay[:dot]), "sau": _cong(ngay[dot:]) if co > dot else None}
    return {"tu": dt.date(nam, *BF_TU).isoformat(), "soNgayDot": dot, "coNgay": co, **out}


def doanh_thu(o: dict, loai: str, ma: str | None) -> dict:
    ds = chuoi(o, loai)
    if ma not in {x["ma"] for x in ds}:
        ma = ds[-1]["ma"]
    ss = so_sanh(o, loai, dt.date.fromisoformat(ma))
    kh = lambda k: (dt.date.fromisoformat(ss[k]["tu"]), dt.date.fromisoformat(ss[k]["den"])) if k in ss else None  # noqa: E731
    a, b = kh("nay")
    ct = {k: chia(o, k, a, b, kh("namTruoc")) for k in ("kenh", "ai", "khuVuc", "goi", "buoi", "gv", "tk")}
    for x in ct["tk"]:
        x["loai"] = loai_tk(x["ten"])
    return {"ky": loai, "ma": ma, "chuoi": ds, "soSanh": ss, "chia": ct, "blackFriday": black_friday(o)}


def do_day_du(o: dict, so_thang: int = 6) -> list[dict]:
    """Mấy tháng gần đây: bao nhiêu đơn thiếu khu vực, thiếu nguồn, thiếu tình trạng giao."""
    a, out = ky_cua("thang", toi(o))[0], []
    while len(out) < so_thang and co_so(o, a):
        b = min(ky_cua("thang", a)[1], toi(o))
        thieu = {k: _cong(_trong(o["chieu"].get(c, {}).get(CHUA_GHI, {}), a, b))[0] for k, c in (("khuVuc", "khuVuc"), ("nguon", "kenh"), ("giao", "giao"))}
        out.append({"thang": f"{a.month}/{a.year}", "don": tong(o, a, b)["tong"][0], **thieu})
        a = cong_thang(a, -1)
    return out
