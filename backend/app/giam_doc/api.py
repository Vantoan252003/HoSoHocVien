"""/api/giam-doc/*: chỉ người có mã trong GIAM_DOC_IDS (.env) và đang có vai Quản lý. Quản lý khác, GV, CSKH, Sales đều 403."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..core.db import get_db
from ..core.deps import Me, current_staff, real_today
from ..ho_so.deps import world
from ..ho_so.engine import World
from ..ho_so.rules import iso
from . import hoc_vien, so_lieu


def la_giam_doc(me: Me) -> bool:
    return me.role == "ql" and me.id in get_settings().giam_doc_ma


def require_giam_doc(me: Me = Depends(current_staff)) -> Me:
    if not la_giam_doc(me):
        raise HTTPException(403, "Trang này chỉ Giám đốc xem được")
    return me


router = APIRouter(prefix="/api/giam-doc", tags=["Giám đốc"])
# Mọi đường có số đều nằm ở router này: quên gắn khoá cho một đường mới là không thể
kin = APIRouter(prefix="/api/giam-doc", tags=["Giám đốc"], dependencies=[Depends(require_giam_doc)])


def so() -> dict | None:
    return so_lieu.nap(get_settings().giam_doc_path)


def _tt(o: dict | None) -> dict:
    return so_lieu.tinh_trang(get_settings().giam_doc_path, o)


@router.get("/toi")
def toi(me: Me = Depends(current_staff)):
    """Người đang đăng nhập có khung Giám đốc không (để hiện nút). Không kèm số nào."""
    return {"giamDoc": la_giam_doc(me)}


@kin.get("/toan-canh")
def toan_canh(db: Session = Depends(get_db), w: World = Depends(world), o: dict | None = Depends(so)):
    T = real_today()
    mat = hoc_vien.can_de_mat(db, w, T, o)
    return {"homNay": iso(T), "so": _tt(o), "doanhThu": so_lieu.toan_canh(o) if o else None, "hocVien": hoc_vien.dem(w, T),
            "deMat": mat[: hoc_vien.TOI_DA], "deMatCon": max(0, len(mat) - hoc_vien.TOI_DA)}


@kin.get("/doanh-thu")
def doanh_thu(ky: Literal["thang", "quy", "nam"] = "thang", ma: str | None = None, o: dict | None = Depends(so)):
    return {"so": _tt(o), **(so_lieu.doanh_thu(o, ky, ma) if o else {"ky": ky, "ma": None})}


@kin.get("/hoc-vien")
def hoc_vien_(w: World = Depends(world), o: dict | None = Depends(so)):
    T = real_today()
    return {"homNay": iso(T), "so": _tt(o), **hoc_vien.dem(w, T), "lich": hoc_vien.lich_het_han(w, T), "nhomKhach": (o or {}).get("nhomKhach") or []}


@kin.get("/kiem-soat")
def kiem_soat(db: Session = Depends(get_db), w: World = Depends(world), o: dict | None = Depends(so)):
    T = real_today()
    return {"homNay": iso(T), "so": _tt(o), "deMat": hoc_vien.can_de_mat(db, w, T, o), "quanLy": hoc_vien.quan_ly_tu_quyet(db), "cskh": hoc_vien.cskh(w, T),
            "dayDu": so_lieu.do_day_du(o) if o else []}


@kin.get("/danh-sach/{ma}")
def danh_sach(ma: str, db: Session = Depends(get_db), w: World = Depends(world), o: dict | None = Depends(so)):
    if ma not in hoc_vien.MUC:
        raise HTTPException(404, "Không có danh sách này")
    return hoc_vien.danh_sach(db, w, real_today(), o, ma)
