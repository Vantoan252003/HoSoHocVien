"""Luật gói đọc từ file chung copilot/data/luat-goi.json (theo bản gốc 12/12/2026: "mọi chỗ cần biết gói thì đọc file này, không viết cứng").

ngay = số ngày của gói, fp = ngày ưu đãi cố định cộng thêm, bl = gói được bảo lưu không. Tổng tuần = (ngay + fp) / 7.
goi_mac_dinh = gói dùng khi gặp tên gói lạ (giữ đúng cách cũ của web Hồ sơ).
Đường dẫn file: LUAT_GOI_FILE trong backend/.env (không ghi = file trong kho).
"""
from __future__ import annotations

import json
from pathlib import Path

from ..core.config import get_settings


def doc_luat(p: Path | None = None) -> dict:
    p = p or get_settings().luat_goi_path
    try:
        o = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        raise RuntimeError(f"Không đọc được luật gói {p}: {e}") from e
    if not isinstance(o.get("goi"), dict) or o.get("goi_mac_dinh") not in o["goi"]:
        raise RuntimeError(f"File luật gói {p} thiếu 'goi' hoặc 'goi_mac_dinh'")
    return o


def doi_ten(luat: dict) -> dict[str, dict]:
    """Đổi sang tên trường dùng trong backend: days, bonus, res, weeks (khoá N tuần trong tin nhắn), name."""
    out = {}
    for k, g in luat["goi"].items():
        days, bonus = int(g["ngay"]), int(g.get("fp") or 0)
        out[k] = {"days": days, "bonus": bonus, "res": bool(g.get("bl")), "weeks": (days + bonus) // 7, "name": g.get("ten") or k}
    return out


LUAT = doc_luat()
PACKAGES: dict[str, dict] = doi_ten(LUAT)
DEFAULT_PACKAGE: str = LUAT["goi_mac_dinh"]


def goi(code: str | None) -> dict:
    """Luật của một gói; tên lạ thì lấy gói mặc định (GOI[h.goi]||GOI[GOI_MD] bản gốc)."""
    return PACKAGES.get(code or "") or PACKAGES[DEFAULT_PACKAGE]
