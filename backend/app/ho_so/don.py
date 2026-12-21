"""Đơn trên web Sales: địa chỉ giao hàng và GHI CHÚ ĐƠN có phân loại (thầy 19/12, câu 28; BÍ THƯ chốt).

Lời thầy: "lời dặn cần dc phân loại trong phần ghi chú chứ, nó giống như thay phần ghi chú bên sheet sales. Nó là kiểu chỗ giao tiếp
giữa sales và vận đơn. Cái này đc thì sales ko cần làm gì nhiều, nó tự vào ô phiếu chốt - tạo hồ sơ - và qua thẳng web sales
(thay cho sheet sales)."

BÍ THƯ chốt: 4 loại (Vận đơn / Thanh toán / Đơn-học / Khác); Sales và Quản lý xem, sửa; xoá mềm, có người và giờ; web nhận địa chỉ
giao hàng từ Tạo hồ sơ. Đây là mầm của web Sales thay sheet Sales.

Một đơn = một mã khoá tạo trên web (enrollments.created_via = web). Địa chỉ một dòng mỗi đơn (don_dia_chi), ghi chú nhiều dòng
(don_ghi_chu). Mỗi lần thêm, sửa, xoá, khôi phục ghi nhật ký (audit_log, action = don).
"""
from __future__ import annotations

import datetime as dt
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, ForeignKey, Integer, String, or_, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from ..core.db import Base, get_db
from ..core.models import _now
from . import models as M
from .deps import Me, require, today
from .rules import digits_query
from .write import done, log


# ---------------------------------------------------------------- Uỷ ban 31b (ĐẸP): lệnh sai dạng báo tiếng Việt
TIEN_TO = "/api/don"


def cau_sai_dang(loi: list[dict]) -> str:
    """Lỗi FastAPI tự bắt trước khi vào hàm (JSON hỏng, thân lệnh không phải đối tượng, mã không phải số) → một câu tiếng Việt.
    Lỗi trong ô đã có câu riêng ở từng hàm (kiem_dia_chi, _chu, _loai…)."""
    for e in loi:
        loc, kieu = tuple(e.get("loc") or ()), str(e.get("type") or "")
        if kieu == "json_invalid":
            return "Dữ liệu gửi lên hỏng, không đọc được."
        if loc[:1] == ("path",):
            return "Mã ghi chú phải là số." if loc[1:2] == ("gid",) else "Mã đơn phải là số."
        if loc[:1] == ("query",):
            return "Ô tìm hay bộ lọc sai dạng."
        if loc[:1] == ("body",) and len(loc) == 1:
            return "Lệnh gửi lên sai dạng."
    return "Dữ liệu gửi lên sai dạng."

VIEC = "don"
LOAI = {"van-don": "Vận đơn", "thanh-toan": "Thanh toán", "don-hoc": "Đơn-học", "khac": "Khác"}
Loai = Literal["van-don", "thanh-toan", "don-hoc", "khac"]
DIA_CHI_MAX, KHU_VUC_MAX = 400, 20
GHI_CHU_MAX = 1000  # gõ tay trên web; từ phiếu chốt tối đa 300 (ô ghiChu của phiếu)
GHI_CHU_PHIEU_MAX, GHI_CHU_PHIEU_SO = 300, 20
DS_MAX = 300

router = APIRouter(prefix="/api/don", tags=["Đơn"])
sales_ql = require("sales")  # Quản lý luôn qua (require)


class DonDiaChi(Base):
    __tablename__ = "don_dia_chi"
    enrollment_id: Mapped[int] = mapped_column(ForeignKey("enrollments.id", ondelete="CASCADE"), primary_key=True)
    dia_chi: Mapped[str] = mapped_column(String(DIA_CHI_MAX), default="")
    khu_vuc: Mapped[str] = mapped_column(String(KHU_VUC_MAX), default="")
    updated_by: Mapped[str] = mapped_column(String(80), default="")
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)


class DonGhiChu(Base):
    __tablename__ = "don_ghi_chu"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    enrollment_id: Mapped[int] = mapped_column(ForeignKey("enrollments.id", ondelete="CASCADE"), index=True)
    loai: Mapped[str] = mapped_column(String(12))
    body: Mapped[str] = mapped_column(String(GHI_CHU_MAX))
    created_by: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    updated_by: Mapped[str | None] = mapped_column(String(80))
    updated_at: Mapped[dt.datetime | None] = mapped_column(DateTime)
    deleted_by: Mapped[str | None] = mapped_column(String(80))
    deleted_at: Mapped[dt.datetime | None] = mapped_column(DateTime)


# ---------------------------------------------------------------- nhận từ Tạo hồ sơ
class GhiChuVao(BaseModel):
    loai: Loai = "khac"
    noiDung: str = Field(default="", max_length=GHI_CHU_PHIEU_MAX)


def chuan_ghi_chu(v: object) -> list[GhiChuVao]:
    """Phiếu chốt chưa tách loại thì gửi một chuỗi: xếp vào loại Khác, Sales tự đổi loại sau."""
    if v is None or v == "":
        return []
    if isinstance(v, str):
        v = [{"loai": "khac", "noiDung": v}]
    if not isinstance(v, list):
        raise HTTPException(422, "Ghi chú đơn sai dạng.")
    if len(v) > GHI_CHU_PHIEU_SO:
        raise HTTPException(422, f"Ghi chú đơn tối đa {GHI_CHU_PHIEU_SO} dòng.")
    try:
        ds = [x if isinstance(x, GhiChuVao) else GhiChuVao.model_validate(x) for x in v]
    except Exception as exc:  # pydantic: loại lạ, chữ quá dài
        raise HTTPException(422, "Ghi chú đơn sai dạng: loại phải là Vận đơn, Thanh toán, Đơn-học hoặc Khác; mỗi dòng tối đa 300 ký tự.") from exc
    return [x for x in ds if x.noiDung.strip()]


def kiem_dia_chi(dia_chi: object, khu_vuc: object) -> tuple[str, str]:
    if not isinstance(dia_chi, (str, type(None))) or not isinstance(khu_vuc, (str, type(None))):
        raise HTTPException(422, "Địa chỉ và khu vực phải là chữ.")
    d, k = (dia_chi or "").strip(), (khu_vuc or "").strip()
    if len(d) > DIA_CHI_MAX:
        raise HTTPException(422, f"Địa chỉ tối đa {DIA_CHI_MAX} ký tự.")
    if len(k) > KHU_VUC_MAX:
        raise HTTPException(422, f"Khu vực tối đa {KHU_VUC_MAX} ký tự.")
    return d, k


def luu_tu_tao_ho_so(db: Session, eid: int, ai: str, dia_chi: str, khu_vuc: str, ghi_chu: list[GhiChuVao]) -> None:
    """Gọi trong create() sau khi có id hồ sơ, cùng một lần commit. Không có gì thì không ghi dòng nào."""
    if dia_chi or khu_vuc:
        db.add(DonDiaChi(enrollment_id=eid, dia_chi=dia_chi, khu_vuc=khu_vuc, updated_by=ai))
    for g in ghi_chu:
        db.add(DonGhiChu(enrollment_id=eid, loai=g.loai, body=g.noiDung.strip(), created_by=ai))


# ---------------------------------------------------------------- xem
def _gio(t: dt.datetime | None) -> str | None:
    return t.isoformat(timespec="seconds") if t else None


def _gc(g: DonGhiChu) -> dict:
    return {"id": g.id, "loai": g.loai, "noiDung": g.body, "by": g.created_by, "at": _gio(g.created_at),
            "suaBy": g.updated_by, "suaAt": _gio(g.updated_at), "xoaBy": g.deleted_by, "xoaAt": _gio(g.deleted_at)}


@router.get("")
def ds_don(q: str = "", loai: str = "", ma: str = "", db: Session = Depends(get_db), _me: Me = Depends(sales_ql)):
    """Đơn tạo trên web, mới nhất trước. loai: chỉ đơn có ghi chú (chưa xoá) loại đó. ma: đúng một mã khoá (mở từ hồ sơ)."""
    if loai and loai not in LOAI:
        raise HTTPException(422, "Loại ghi chú không có.")
    st = select(M.Enrollment).where(M.Enrollment.created_via == "web")
    if ma.strip():
        st = st.where(or_(M.Enrollment.code == ma.strip(), M.Enrollment.base_code == ma.strip()))
    elif q.strip():
        k = f"%{q.strip()}%"
        so = digits_query(q)  # Uỷ ban lượt 31: "0900 000 000", "+84900000000" ⇒ 0900000000, giống tab Học viên
        st = st.where(or_(M.Enrollment.code.like(k), M.Enrollment.fb_name.like(k), M.Enrollment.full_name.like(k), M.Enrollment.gmail.like(k),
                          M.Enrollment.phone.like(k), *([M.Enrollment.phone.like(f"%{so}%")] if len(so) >= 6 else [])))
    if loai:
        st = st.where(M.Enrollment.id.in_(select(DonGhiChu.enrollment_id).where(DonGhiChu.loai == loai, DonGhiChu.deleted_at.is_(None))))
    es = list(db.scalars(st.order_by(M.Enrollment.id.desc()).limit(DS_MAX + 1)))
    ids = [e.id for e in es[:DS_MAX]]
    dc = {d.enrollment_id: d for d in db.scalars(select(DonDiaChi).where(DonDiaChi.enrollment_id.in_(ids)))} if ids else {}
    gc: dict[int, list[DonGhiChu]] = {}
    if ids:
        for g in db.scalars(select(DonGhiChu).where(DonGhiChu.enrollment_id.in_(ids)).order_by(DonGhiChu.id)):
            gc.setdefault(g.enrollment_id, []).append(g)
    tn = {t.enrollment_id: t for t in db.scalars(select(M.TraNot).where(M.TraNot.enrollment_id.in_(ids)))} if ids else {}  # 19/12 SCT mục 10
    ds = []
    for e in es[:DS_MAX]:
        d = dc.get(e.id)
        t = tn.get(e.id)
        ds.append({
            "id": e.id, "code": e.code, "studentId": e.student_id, "fb": e.fb_name, "goi": e.package_code, "regType": e.reg_type,
            "rd": e.registered_on.isoformat() if e.registered_on else None, "createdBy": e.created_by or "",
            "diaChi": d.dia_chi if d else "", "khuVuc": d.khu_vuc if d else "", "diaChiBy": d.updated_by if d else "", "diaChiAt": _gio(d.updated_at) if d else None,
            "ghiChu": [_gc(g) for g in gc.get(e.id, [])],
            "traNot": t.json() if t else None,
        })
    return {"loai": LOAI, "ds": ds, "conNua": len(es) > DS_MAX}


# ---------------------------------------------------------------- sửa
def _don(db: Session, eid: int) -> M.Enrollment:
    e = db.get(M.Enrollment, eid)
    if not e or e.created_via != "web":
        raise HTTPException(404, "Không thấy đơn này.")
    return e


class DiaChiIn(BaseModel):
    # ĐẸP Uỷ ban 19/12: bắt buộc gửi đủ hai trường (thân {} từng xoá trắng địa chỉ). Xoá thì gửi chuỗi rỗng rõ ràng.
    diaChi: Any
    khuVuc: Any


@router.put("/{eid}/dia-chi")
def sua_dia_chi(eid: int, body: DiaChiIn, db: Session = Depends(get_db), me: Me = Depends(sales_ql), T: int = Depends(today)):
    e = _don(db, eid)
    d, k = kiem_dia_chi(body.diaChi, body.khuVuc)
    cu = db.get(DonDiaChi, eid)
    if cu and cu.dia_chi == d and cu.khu_vuc == k:
        return {"ok": True, "changed": False}
    if not cu:
        if not d and not k:
            return {"ok": True, "changed": False}
        cu = DonDiaChi(enrollment_id=eid)
        db.add(cu)
    truoc = f"{cu.dia_chi or '(trống)'}{' · ' + cu.khu_vuc if cu.khu_vuc else ''}"
    cu.dia_chi, cu.khu_vuc, cu.updated_by, cu.updated_at = d, k, me.label, _now()
    log(db, T, me, e.code, VIEC, f"sửa địa chỉ đơn {e.code}: {truoc} → {d or '(trống)'}{' · ' + k if k else ''}")
    done(db)
    return {"ok": True, "changed": True}


class GhiChuIn(BaseModel):
    # Uỷ ban lượt 31: nhận mọi dạng rồi tự kiểm, để lỗi là tiếng Việt
    loai: Any = None
    noiDung: Any = ""


def _chu(t: object) -> str:
    if not isinstance(t, str):
        raise HTTPException(422, "Ghi chú phải là chữ.")
    t = t.strip()
    if not t:
        raise HTTPException(422, "Gõ ghi chú trước đã.")
    if len(t) > GHI_CHU_MAX:
        raise HTTPException(422, f"Ghi chú tối đa {GHI_CHU_MAX} ký tự.")
    return t


def _loai(v: object) -> str:
    if v not in LOAI:
        raise HTTPException(422, "Loại ghi chú phải là Vận đơn, Thanh toán, Đơn-học hoặc Khác.")
    return str(v)


@router.post("/{eid}/ghi-chu")
def them_ghi_chu(eid: int, body: GhiChuIn, db: Session = Depends(get_db), me: Me = Depends(sales_ql), T: int = Depends(today)):
    e = _don(db, eid)
    loai = _loai(body.loai)
    g = DonGhiChu(enrollment_id=eid, loai=loai, body=_chu(body.noiDung), created_by=me.label)
    db.add(g)
    log(db, T, me, e.code, VIEC, f"thêm ghi chú đơn {e.code} ({LOAI[loai]}): {g.body}")
    done(db)
    return {"ok": True, "id": g.id}


def _gc_or_404(db: Session, gid: int) -> tuple[DonGhiChu, M.Enrollment]:
    g = db.get(DonGhiChu, gid)
    if not g:
        raise HTTPException(404, "Không thấy ghi chú này.")
    return g, _don(db, g.enrollment_id)


@router.patch("/ghi-chu/{gid}")
def sua_ghi_chu(gid: int, body: GhiChuIn, db: Session = Depends(get_db), me: Me = Depends(sales_ql), T: int = Depends(today)):
    g, e = _gc_or_404(db, gid)
    if g.deleted_at:
        raise HTTPException(409, "Ghi chú này đã xoá. Khôi phục rồi mới sửa được.")
    loai, t = _loai(body.loai), _chu(body.noiDung)
    if g.loai == loai and g.body == t:
        return {"ok": True, "changed": False}
    truoc = f"({LOAI.get(g.loai, g.loai)}) {g.body}"
    g.loai, g.body, g.updated_by, g.updated_at = loai, t, me.label, _now()
    log(db, T, me, e.code, VIEC, f"sửa ghi chú đơn {e.code}: {truoc} → ({LOAI[loai]}) {t}")
    done(db)
    return {"ok": True, "changed": True}


class XoaIn(BaseModel):
    hoanTac: Any = False


@router.post("/ghi-chu/{gid}/xoa")
def xoa_ghi_chu(gid: int, body: XoaIn, db: Session = Depends(get_db), me: Me = Depends(sales_ql), T: int = Depends(today)):
    """Xoá mềm: dòng vẫn còn, ghi người và giờ xoá. hoanTac = khôi phục (nút Hoàn tác, hay Khôi phục trong mục Đã xoá)."""
    g, e = _gc_or_404(db, gid)
    if not isinstance(body.hoanTac, bool):
        raise HTTPException(422, "Lệnh xoá ghi chú sai dạng.")
    if body.hoanTac:
        if not g.deleted_at:
            return {"ok": True, "changed": False}
        g.deleted_by, g.deleted_at = None, None
        log(db, T, me, e.code, VIEC, f"khôi phục ghi chú đơn {e.code} ({LOAI.get(g.loai, g.loai)}): {g.body}")
    else:
        if g.deleted_at:
            return {"ok": True, "changed": False}
        g.deleted_by, g.deleted_at = me.label, _now()
        log(db, T, me, e.code, VIEC, f"xoá ghi chú đơn {e.code} ({LOAI.get(g.loai, g.loai)}): {g.body}")
    done(db)
    return {"ok": True, "changed": True}
