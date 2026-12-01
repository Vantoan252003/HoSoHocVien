"""Phụ thuộc riêng của Hồ sơ học viên: người có vai ở Hồ sơ, kiểm vai, bộ dữ liệu trong bộ nhớ (World)."""
from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from ..core.db import get_db
from ..core.deps import Me, current_staff, real_today, today  # noqa: F401
from .engine import World, get_world


def world(db: Session = Depends(get_db)) -> World:
    return get_world(db)


def current_user(me: Me = Depends(current_staff)) -> Me:
    """Người dùng Hồ sơ học viên (có vai ở Hồ sơ)."""
    if not me.role:
        raise HTTPException(403, "Bạn chưa được mở Hồ sơ học viên.")
    return me


def require(*roles: str):
    def dep(me: Me = Depends(current_user)) -> Me:
        if me.role != "ql" and me.role not in roles:
            raise HTTPException(403, "Việc này chưa mở cho vai của bạn")
        return me

    return dep


require_ql = require("ql")
