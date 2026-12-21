"""Cảnh báo đồng bộ sheet cho quản lý, theo bản gốc 06/12/2026 (taiCanh, ganTB).

Máy chủ Trợ lý ghi dong-bo.json cạnh web (lý do tải sheet hỏng, hoặc quá 26 giờ chưa đồng bộ) vào mục "canh".
Quản lý thấy các dòng này màu đỏ đứng đầu dải THÔNG BÁO. Không có file = không có cảnh báo.
"""
from __future__ import annotations

import datetime as dt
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


# ---------------------------------------------------------------- 13/12: nạp dữ liệu sheet mới vào app (scripts/nap_lai.py)
TRE_GIO = 3  # file dữ liệu mới hơn lần nạp được quá 3 giờ (ngoài 01–07h) = lượt nạp tự động không chạy


def _gio(iso: str | None) -> str:
    try:
        return dt.datetime.fromisoformat(iso).strftime("%H:%M %d/%m")
    except (TypeError, ValueError):
        return "?"


def canh_nap(db, now: dt.datetime | None = None) -> list[dict]:
    """Dòng đỏ cho quản lý: lần nạp gần nhất hỏng, hoặc có dữ liệu sheet mới mà app chưa nạp."""
    from . import models as M

    now = now or dt.datetime.now()
    s = db.get(M.DataSnapshot, "nap_lai")
    if s is None:
        return []
    tt = s.value or {}
    if tt.get("loi") and (tt.get("loi_luc") or "") > (tt.get("luc_ok") or ""):
        return [{"txt": f"Nạp dữ liệu sheet mới vào app hỏng lúc {_gio(tt.get('loi_luc'))}: {tt['loi']}. "
                        f"App vẫn giữ dữ liệu lần nạp {_gio(tt.get('luc_ok'))}.", "muc": "gap"}]
    d = tro_ly.folder()
    if d is not None and not (1 <= now.hour < 7):
        try:
            mt = (d / "Ho-so-hoc-vien-DU-LIEU-THAT.html").stat().st_mtime
        except OSError:
            return []
        if mt - float(tt.get("mtime_ok") or 0) > TRE_GIO * 3600 and now.timestamp() - mt > TRE_GIO * 3600:
            return [{"txt": f"Dữ liệu sheet dựng lúc {dt.datetime.fromtimestamp(mt):%H:%M %d/%m} chưa được nạp vào app "
                            f"(lần nạp gần nhất {_gio(tt.get('luc_ok'))}). Lượt nạp tự động có thể đã dừng.", "muc": "gap"}]
    return []
