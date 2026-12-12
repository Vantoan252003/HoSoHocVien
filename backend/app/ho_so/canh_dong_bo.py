"""Cảnh báo đồng bộ sheet cho quản lý, theo bản gốc 06/12/2026 (taiCanh, ganTB).

Máy chủ Trợ lý ghi dong-bo.json cạnh web (lý do tải sheet hỏng, hoặc quá 26 giờ chưa đồng bộ) vào mục "canh".
Quản lý thấy các dòng này màu đỏ đứng đầu dải THÔNG BÁO. Không có file = không có cảnh báo.
"""
from __future__ import annotations

import json

from . import tro_ly

_cache: dict = {"mt": None, "canh": []}


def canh() -> list[dict]:
    d = tro_ly.folder()
    if d is None:
        return []
    p = d / "dong-bo.json"
    try:
        mt = p.stat().st_mtime
    except OSError:
        return []
    if mt != _cache["mt"]:
        try:
            o = json.loads(p.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return _cache["canh"]
        ds = o.get("canh") if isinstance(o, dict) else None
        _cache.update(mt=mt, canh=[{"txt": str(x.get("txt") or ""), "muc": "gap"} for x in (ds or []) if isinstance(x, dict) and x.get("txt")])
    return _cache["canh"]
