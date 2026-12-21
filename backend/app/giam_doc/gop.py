"""Gộp đơn Sales thành số theo ngày, ghi một file JSON cho khung Giám đốc.

File ra KHÔNG có tên, SĐT, Gmail khách: chỉ số đơn và số tiền theo ngày, cùng chỗ của đơn trong sheet (tên tab + số dòng)
cho hai danh sách cần xử lý. Chạy trong lượt nạp 15 phút (scripts/nap_lai.py), chỉ khi sheet đổi. Hỏng thì giữ file cũ."""
from __future__ import annotations

import datetime as dt
import json
import os
from collections import defaultdict
from collections.abc import Callable, Iterable
from pathlib import Path

from .nguon_sheet import CHUA_GHI, Don, LoiDoc, doc

BAN = 1
TEN_SHEET = "sales-legato.xlsx"
TEN_RA = "doanh-thu.json"
TEN_LOI = "loi.json"
DOI_GIAY = 120  # file vừa tải chưa đủ 2 phút thì đợi lượt sau
QUAY_LAI_THANG = 7  # khách quay lại trong 7 tháng

# Cột chia nhỏ: tên → (loại việc áp dụng, cách lấy)
CHIEU: dict[str, tuple[str, Callable[[Don], str]]] = {
    "kenh": ("OV", lambda d: d.kenh),
    "khuVuc": ("OV", lambda d: d.khu_vuc),
    "ai": ("OVS", lambda d: d.ai),
    "goi": ("O", lambda d: d.goi),
    "buoi": ("V", lambda d: d.goi),
    "gv": ("V", lambda d: d.gv),
    "tk": ("OVS", lambda d: d.tk),
    "giao": ("OVS", lambda d: d.giao),
}
CHUA_NHAN = {"Nợ sách", "Nợ", "Đã lên đơn", "Lên lại"}  # đã trả tiền, sách chưa tới tay


def cong_thang(d: dt.date, n: int) -> dt.date:
    """Cùng ngày n tháng sau (tháng ngắn hơn thì lấy ngày cuối tháng)."""
    t = d.year * 12 + d.month - 1 + n
    y, m = divmod(t, 12)
    cuoi = (dt.date(y + (m == 11), (m + 1) % 12 + 1, 1) - dt.timedelta(days=1)).day
    return dt.date(y, m + 1, min(d.day, cuoi))


def quy(d: dt.date) -> str:
    return f"{d.year}-Q{(d.month + 2) // 3}"


def _nhom_khach(ds: list[Don], toi: dt.date) -> list[dict]:
    """Khách mới của Online theo quý vào học: bao nhiêu người mua lại trong 7 tháng, trung bình mỗi người trả bao nhiêu.

    Nối các lần mua bằng SĐT hoặc Gmail. Không làm cho Video call: nhiều đơn không ghi SĐT."""
    cha: dict[str, str] = {}

    def goc(x: str) -> str:
        while cha.setdefault(x, x) != x:
            cha[x] = x = cha[cha[x]]
        return x

    for d in ds:
        for k in d.khach[1:]:
            cha[goc(k)] = goc(d.khach[0])
    mua: dict[str, list[Don]] = defaultdict(list)
    for d in ds:
        if d.khach and d.mang != "S" and d.ngay <= toi:
            mua[goc(d.khach[0])].append(d)
    nhom: dict[str, list[tuple[bool, int]]] = defaultdict(list)
    for x in mua.values():
        x.sort(key=lambda d: (d.ngay, d.loai != "moi"))
        dau = x[0]
        if dau.loai != "moi" or dau.mang != "O":
            continue
        han = cong_thang(dau.ngay, QUAY_LAI_THANG)
        trong = [d for d in x if d.ngay <= han]
        nhom[quy(dau.ngay)].append((any(d.loai == "lai" and d.ngay > dau.ngay for d in trong), sum(d.tien for d in trong)))
    out = []
    for q, v in sorted(nhom.items()):
        y, n = int(q[:4]), int(q[-1])
        cuoi = dt.date(y + (n == 4), n % 4 * 3 + 1, 1) - dt.timedelta(days=1)
        out.append({"quy": q, "khach": len(v), "quayLai": sum(a for a, _ in v), "tien": sum(t for _, t in v), "du": cong_thang(cuoi, QUAY_LAI_THANG) <= toi})
    return out


def gop(ds: Iterable[Don], luc_tai: dt.datetime) -> dict:
    """Số tới hết ngày liền trước ngày tải sheet (ngày tải còn dở nên chưa tính)."""
    ds = list(ds)
    tran = luc_tai.date() - dt.timedelta(days=1)
    du = [d for d in ds if d.ngay <= tran]
    if not du:
        raise LoiDoc("không có đơn nào tới ngày tải sheet")
    toi = max(d.ngay for d in du)
    ngay: dict = {}
    chieu: dict = {k: {} for k in CHIEU}
    for d in du:
        n = d.ngay.isoformat()
        o = ngay.setdefault(n, {}).setdefault(d.mang + d.loai, [0, 0])
        o[0] += 1
        o[1] += d.tien
        for k, (mang, lay) in CHIEU.items():
            if d.mang in mang:
                o = chieu[k].setdefault(lay(d), {}).setdefault(n, [0, 0])
                o[0] += 1
                o[1] += d.tien
    cho = lambda d: {"ngay": d.ngay.isoformat(), "mang": d.mang, "goi": d.goi, "ai": d.ai, "giao": d.giao, "tab": d.tab, "dong": d.dong}  # noqa: E731
    xep = sorted(du, key=lambda d: (d.ngay, d.tab, d.dong))
    return {
        "ban": BAN, "taiLuc": luc_tai.isoformat(timespec="seconds"), "tu": min(d.ngay for d in du).isoformat(), "toi": toi.isoformat(),
        "don": len(du), "ngay": dict(sorted(ngay.items())), "chieu": chieu, "nhomKhach": _nhom_khach(du, toi),
        "chuaNhan": [cho(d) for d in xep if d.giao in CHUA_NHAN], "chuaGhiGiao": [cho(d) for d in xep if d.giao == CHUA_GHI],
    }


# ------------------------------------------------------------------ file
def doc_json(p: Path) -> dict | None:
    try:
        o = json.loads(p.read_text(encoding="utf-8"))
        return o if isinstance(o, dict) else None
    except (OSError, ValueError):
        return None


def _ghi(p: Path, o: dict) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    tam = p.with_suffix(".tam")
    tam.write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    os.chmod(tam, 0o600)
    tam.replace(p)


def cap_nhat(sheet: Path, ra: Path, now: dt.datetime | None = None, ep: bool = False) -> str | None:
    """Gộp lại nếu sheet mới hơn lần trước. Trả một dòng cho log (chỉ số đếm); None = không có gì mới."""
    if not sheet.exists():
        return None
    now = now or dt.datetime.now()
    mt = sheet.stat().st_mtime
    cu, loi = doc_json(ra / TEN_RA), doc_json(ra / TEN_LOI)
    if not ep:
        if (cu and cu.get("ban") == BAN and cu.get("mtime") == mt) or (loi and loi.get("mtime") == mt) or now.timestamp() - mt < DOI_GIAY:
            return None
    try:
        o = gop(doc(sheet), dt.datetime.fromtimestamp(mt))
        if cu and cu.get("ban") == BAN and o["don"] < cu.get("don", 0) * 0.95:
            raise LoiDoc(f"sheet mới chỉ có {o['don']} đơn, lần trước {cu['don']}")
    except Exception as e:  # noqa: BLE001 — hỏng kiểu gì cũng giữ số cũ, không làm hỏng lượt nạp
        ly_do = str(e) if isinstance(e, LoiDoc) else type(e).__name__
        _ghi(ra / TEN_LOI, {"mtime": mt, "luc": now.isoformat(timespec="seconds"), "loi": ly_do})
        return f"doanh thu hỏng (giữ số cũ): {ly_do}"
    _ghi(ra / TEN_RA, {"mtime": mt, **o})
    (ra / TEN_LOI).unlink(missing_ok=True)
    return f"doanh thu gộp xong: {o['don']} đơn, số tới {o['toi']}"
