"""Phụ thuộc dùng chung cho các API: người đang đăng nhập, "hôm nay", bộ dữ liệu."""
from __future__ import annotations

import datetime as dt
from dataclasses import dataclass
from zoneinfo import ZoneInfo

from fastapi import Depends, Header, HTTPException, Query
from sqlalchemy.orm import Session

from . import models as M
from .config import get_settings
from .db import get_db
from .domain.engine import World, get_world
from .domain.rules import d2n, from_iso
from .security import token_hash


@dataclass
class Me:
    id: str
    name: str
    role: str

    @property
    def label(self) -> str:  # ghi vào nhật ký: "Trần Huy · NS01"
        return f"{self.name} · {self.id}"

    @property
    def is_ql(self) -> bool:
        return self.role == "ql"


def real_today() -> int:
    return d2n(dt.datetime.now(ZoneInfo(get_settings().timezone)).date())


def today(ngay: str | None = Query(None, description="Xem thử một ngày khác (YYYY-MM-DD)")) -> int:
    if ngay and get_settings().allow_date_travel:
        try:
            return from_iso(ngay)
        except ValueError:
            raise HTTPException(400, "Ngày không đúng dạng YYYY-MM-DD")
    return real_today()


def world(db: Session = Depends(get_db)) -> World:
    return get_world(db)


def current_user(authorization: str | None = Header(None), db: Session = Depends(get_db)) -> Me:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Chưa đăng nhập")
    s = db.get(M.AuthSession, token_hash(authorization.split(" ", 1)[1].strip()))
    if not s or s.expires_at < dt.datetime.now():
        raise HTTPException(401, "Phiên đăng nhập đã hết, nhập lại mã")
    p = db.get(M.Staff, s.staff_id)
    if not p or not p.active or not p.role:
        raise HTTPException(401, "Tài khoản không còn dùng được")
    return Me(p.id, p.name, p.role)


def require(*roles: str):
    def dep(me: Me = Depends(current_user)) -> Me:
        if me.role != "ql" and me.role not in roles:
            raise HTTPException(403, "Việc này chưa mở cho vai của bạn")
        return me

    return dep


require_ql = require("ql")
