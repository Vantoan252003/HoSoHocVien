"""Huy hiệu "★ Đồng Hành": học viên được lên Khoá Đồng Hành từ 01/01/2027, theo bản gốc 12/12/2026 (khoaDH, duocDH, huyHieuDH, dhTai).

Luật thầy chốt 02/12: "Ai đc tư vấn về gói đồng hành rồi chốt, thì người đó lên!"
- Gắn theo NGƯỜI (cùng Gmail): chỉ cần một mã khoá của người đó nằm trong danh sách.
- Phủ khoá còn hạn tới 01/01/2027 ("subs y nguyên") và khoá chưa kích hoạt ("khoá đó cũng hưởng đồng hành").
Danh sách mã khoá do thầy duyệt: copilot/data-private/dong-hanh/duoc-len.json (đường dẫn DONG_HANH_FILE trong .env).
Máy chủ Trợ lý ghi lại mỗi sáng dong-hanh.json cạnh web (thư mục TRO_LY_DIR): có thì dùng bản này (như dhTai bản gốc).
Không có file nào = tắt êm (không ai có huy hiệu). Chỉ đọc mã khoá, không có tên hay Gmail.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Iterable, Protocol

from ..core.config import get_settings
from . import tro_ly
from .rules import make_day

NGAY_DH = make_day(2027, 1, 1)

_cache: dict = {"key": None, "ma": frozenset()}


class _Hs(Protocol):
    base: str
    sd: int | None

    def end(self) -> int | None: ...


def _mt(p: Path | None) -> float:
    try:
        return p.stat().st_mtime if p else 0.0
    except OSError:
        return 0.0


def _doc(p: Path | None) -> list:
    if not p:
        return []
    try:
        o = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    ds = o.get("ma") if isinstance(o, dict) else None
    return ds if isinstance(ds, list) else []


def chuan(ds: Iterable) -> frozenset[str]:
    return frozenset(s for s in (str(m).strip().upper() for m in ds) if s)


def ma_duoc_len() -> frozenset[str]:
    """Các mã khoá (mã gốc 6 ký tự) được lên Đồng Hành. Đọc lại khi file đổi."""
    s = get_settings()
    goc = s.dong_hanh_path
    if goc is None and s.dong_hanh_file is not None:  # ghi rỗng trong .env = tắt
        return frozenset()
    d = tro_ly.folder()
    song = d / "dong-hanh.json" if d else None
    key = (str(goc), _mt(goc), str(song), _mt(song))
    if key != _cache["key"]:
        ds = _doc(song) or _doc(goc)
        _cache.update(key=key, ma=chuan(ds))
    return _cache["ma"]


def khoa_dh(ds: list[_Hs], ma: frozenset[str] | None = None, ngay: int = NGAY_DH) -> list[_Hs]:
    """khoaDH: các khoá của một người được hưởng Đồng Hành (rỗng = người này không được lên)."""
    ma = ma_duoc_len() if ma is None else ma
    if not ma or not any(h.base in ma for h in ds):
        return []
    return [h for h in ds if h.sd is None or (h.end() or 0) >= ngay]
