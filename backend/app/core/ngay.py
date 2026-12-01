"""Ngày dùng chung: bên trong tính bằng SỐ NGÀY kể từ 01/01/1970 (giống bản HTML cũ), cho gọn khi cộng trừ."""
from __future__ import annotations

import datetime as dt

EPOCH = dt.date(1970, 1, 1)


def d2n(d: dt.date | None) -> int | None:
    return None if d is None else (d - EPOCH).days


def n2d(n: int | None) -> dt.date | None:
    return None if n is None else EPOCH + dt.timedelta(days=n)


def iso(n: int | None) -> str | None:
    return None if n is None else n2d(n).isoformat()


def from_iso(s: str | None) -> int | None:
    if not s:
        return None
    return d2n(dt.date.fromisoformat(s[:10]))


def fmt(n: int | None) -> str:
    return "—" if n is None else n2d(n).strftime("%d/%m/%Y")


def fmt_s(n: int | None) -> str:
    return "—" if n is None else n2d(n).strftime("%d/%m")
