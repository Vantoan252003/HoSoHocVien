"""17/12 thầy: kích hoạt khoá học CHƯA KÍCH HOẠT ngay trong khung Trợ lý (GV, CSKH, Sales, Quản lý), khỏi nhảy sang web Hồ sơ.

Cùng kiến trúc cửa hẹp như bao_luu_tro_ly.py: máy chủ Trợ lý gửi khoá chung (x-tro-ly-khoa) kèm mã nhân sự người đang đăng nhập
khung Trợ lý (x-tro-ly-nguoi). Mọi luật tính hạn kích hoạt, trùng khoá và ngày hết hạn đều dùng một nguồn sự thật ở checks.py + kich_hoat.py.
"""
from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..core import auth
from ..core import models as CM
from ..core.db import get_db
from . import checks, kich_hoat, models as M, read, write
from .deps import Me, today, world
from .write import KHONG_KICH_HOAT_GV
from .engine import Enr, World
from .rules import fmt, iso, n2d

router = APIRouter(prefix="/api", tags=["Kích hoạt"])
VAI = ("cskh", "sales", "ql")  # 19/12 thầy: "GV ko có quyền" kích hoạt khoá
HOAN_TAC_TOI_DA = dt.timedelta(minutes=10)  # Trợ lý cho hoàn tác 2 phút; máy chủ web chốt thêm 10 phút, đúng người vừa kích hoạt


def nguoi_tro_ly(req: Request, db: Session = Depends(get_db)) -> Me:
    auth.kiem_khoa_tro_ly(req)
    p = db.get(CM.Staff, (req.headers.get("x-tro-ly-nguoi") or "").strip())
    if p and p.active and p.role == "gv":
        raise HTTPException(403, KHONG_KICH_HOAT_GV)
    if not p or not p.active or p.role not in VAI:
        raise HTTPException(403, "Người này không có quyền kích hoạt khoá học")
    return Me(p.id, p.name, p.role, p.shift_role)


def de_xuat_ngay(w: World, h: Enr, T: int) -> int:
    """Mặc định hôm nay; nếu học viên còn khoá khác đang chạy tới ngày E >= hôm nay thì gợi ý E + 1 để khỏi trùng."""
    cu = [
        x.end()
        for x in w.same_person(h).values()
        if x.id != h.id and x.sd is not None and x.end() is not None and x.end() >= T
    ]
    return max(cu) + 1 if cu else T


def _mo_lai(h: Enr) -> dict | None:
    m = h.mo_lai
    return {"ngay": iso(m["ngay"]), "ai": m["ai"], "lyDo": m["lyDo"], "han": iso(m["han"])} if m else None


def tinh_kich_hoat(w: World, h: Enr, sd_str: str | None, T: int) -> dict:
    """Tính thử và kiểm luật khi kích hoạt khoá `h` với ngày bắt đầu `sd_str` (trống = ngày đề xuất).
    18/12 thầy: quá hạn kích hoạt thì KHÔNG ai kích hoạt được (bỏ kiểu ghi lý do rồi cho qua); chỉ Quản lý mở lại trên web."""
    tu = w.activate_from(h) if h.sd is None else None
    han = h.han_kh
    tu_chu = kich_hoat.tu_chu(h.rd, tu) if han is not None else ""
    g = h.pkg
    base = {
        "id": h.id,
        "ma": h.code,
        "ten": h.fb,
        "goi": h.goi,
        "khoa": h.course or "",
        "choPhepBaoLuu": bool(g["res"]),
        "xungHo": w.salutation.get(h.sid) or "",
        "hanKichHoat": iso(han),
        "hanKichHoatChu": fmt(han),
        "tuChu": tu_chu,
        "warnings": [],
        "error": None,
        "daKichHoat": False,
        "hetHanKichHoat": h.het_han_kh(T),
        "moLai": _mo_lai(h),
    }
    if h.sd is not None:
        return {
            **base,
            "daKichHoat": True,
            "error": f"Khoá {h.code} đã kích hoạt từ {fmt(h.sd)}.",
            "batDau": iso(h.sd),
            "batDauChu": fmt(h.sd),
            "ketThuc": iso(h.end()),
            "ketThucChu": fmt(h.end()),
        }
    sd = checks._day(sd_str) if sd_str else de_xuat_ngay(w, h, T)
    if sd is None:
        return {**base, "error": "Ngày bắt đầu chưa đúng định dạng."}
    if h.rd is not None and sd < h.rd:
        return {**base, "error": f"Ngày bắt đầu không được trước ngày đăng ký ({fmt(h.rd)})."}
    chan = checks.chan_kich_hoat(w, h, h.rd, sd, T)
    if chan:
        return {**base, "error": chan}
    ov = checks.overlap(w, sd, h.goi, h.gmail, h, None)
    if ov:
        return {**base, "error": ov}
    bonus = h.bonus if h.bonus is not None else g["bonus"]
    end_day = sd + g["days"] + bonus + sum(x.days for x in h.extras)
    return {
        **base,
        "batDau": iso(sd),
        "batDauChu": fmt(sd),
        "ketThuc": iso(end_day),
        "ketThucChu": fmt(end_day),
        "soNgayHoc": end_day - sd,
        "sdInt": sd,
        "endInt": end_day,
    }


def mot_khoa(h: Enr, w: World, T: int) -> dict:
    tu = w.activate_from(h) if h.sd is None else None
    han = h.han_kh
    de_xuat = de_xuat_ngay(w, h, T) if h.sd is None else h.sd
    return {
        "id": h.id,
        "ma": h.code,
        "studentId": h.sid,
        "ten": h.fb,
        "goi": h.goi,
        "khoa": h.course or "",
        "trangThai": h.status(T)[0],
        "chuaKichHoat": h.sd is None,
        "choPhepBaoLuu": bool(h.pkg["res"]),
        "xungHo": w.salutation.get(h.sid) or "",
        "ngayDangKy": iso(h.rd),
        "batDau": iso(h.sd),
        "ketThuc": iso(h.end()),
        "hanKichHoat": iso(han),
        "hanKichHoatChu": fmt(han),
        "tuChu": kich_hoat.tu_chu(h.rd, tu) if han is not None else "",
        "hetHanKichHoat": h.het_han_kh(T),
        "moLai": _mo_lai(h),
        "deXuatNgay": iso(de_xuat),
        "homNay": iso(T),
    }


class HoiThoaiIn(BaseModel):
    conv: str
    ma: list[str] = []


class KichHoatIn(BaseModel):
    sd: str | None = None
    reason: str = ""


@router.post("/tro-ly/kich-hoat/hoi-thoai")
def tl_hoi_thoai(body: HoiThoaiIn, me: Me = Depends(nguoi_tro_ly), w: World = Depends(world), T: int = Depends(today)):
    khoa = [mot_khoa(w.E[r["id"]], w, T) for r in read.pancake_find(read.TimPK(conv=body.conv, ma=body.ma), me, w, T)["rows"]]
    return {"homNay": iso(T), "khoa": khoa}


@router.post("/tro-ly/kich-hoat/ho-so/{eid}/kiem")
def tl_kiem(eid: int, body: KichHoatIn, me: Me = Depends(nguoi_tro_ly), w: World = Depends(world), T: int = Depends(today)):
    k = tinh_kich_hoat(w, write.enr_or_404(w, eid), body.sd, T)
    k.pop("sdInt", None)
    k.pop("endInt", None)
    return k


@router.post("/tro-ly/kich-hoat/ho-so/{eid}/chot")
def tl_chot(eid: int, body: KichHoatIn, db: Session = Depends(get_db), me: Me = Depends(nguoi_tro_ly), w: World = Depends(world), T: int = Depends(today)):
    h = write.enr_or_404(w, eid)
    k = tinh_kich_hoat(w, h, body.sd, T)
    if k["error"]:
        raise HTTPException(422, k["error"])
    reason = body.reason.strip()[:300]
    e = db.get(M.Enrollment, eid)
    if not e:
        raise HTTPException(404, "Không thấy hồ sơ.")
    e.start_on = n2d(k["sdInt"])
    # giống sửa ngày bắt đầu trên web (write.edit): bỏ dấu "đã nhắc học"; dấu nhắc kích hoạt (kh@…) là lịch sử, giữ
    db.execute(delete(M.Reminder).where(M.Reminder.enrollment_id == eid, M.Reminder.task_key == "hoc"))
    ghi = f"kích hoạt khoá {h.code}: {k['batDauChu']} → {k['ketThucChu']}" + (f" ({reason})" if reason else "")
    write.log(db, T, me, h.code, "activate", ghi)
    write.done(db)
    k.pop("sdInt", None)
    k.pop("endInt", None)
    return {"ok": True, **k}


@router.post("/tro-ly/kich-hoat/ho-so/{eid}/huy")
def tl_huy(eid: int, body: KichHoatIn, db: Session = Depends(get_db), me: Me = Depends(nguoi_tro_ly), w: World = Depends(world), T: int = Depends(today)):
    h = write.enr_or_404(w, eid)
    if h.sd is None:
        return {"ok": True, "id": h.id, "ma": h.code}
    if body.sd and iso(h.sd) != body.sd:
        raise HTTPException(409, "Ngày bắt đầu đã bị thay đổi bởi người khác, không hoàn tác được.")
    if h.res:
        raise HTTPException(422, "Khoá này đã có đợt bảo lưu, không hoàn tác kích hoạt được.")
    # 17/12 SỞ XÂY DỰNG soát: cửa này xoá ngày bắt đầu, nên chỉ mở cho đúng lần kích hoạt vừa làm trong Trợ lý:
    # việc gần nhất trên ngày bắt đầu của khoá là "activate" của chính người này, trong 10 phút.
    cuoi = db.scalar(select(CM.AuditLog).where(CM.AuditLog.enrollment_code == h.code, CM.AuditLog.action.in_(("activate", "activate_undo", "edit")))
                     .order_by(CM.AuditLog.id.desc()).limit(1))
    if not cuoi or cuoi.action != "activate" or cuoi.actor != me.label or dt.datetime.now() - cuoi.at > HOAN_TAC_TOI_DA:
        raise HTTPException(409, "Chỉ người vừa kích hoạt trong Trợ lý mới hoàn tác được, trong 10 phút. Muốn đổi ngày thì sửa hồ sơ trên web.")
    e = db.get(M.Enrollment, eid)
    if not e:
        raise HTTPException(404, "Không thấy hồ sơ.")
    e.start_on = None
    reason = body.reason.strip()[:300]
    write.log(db, T, me, h.code, "activate_undo", f"hoàn tác kích hoạt khoá {h.code}" + (f" ({reason})" if reason else ""))
    write.done(db)
    return {"ok": True, "id": h.id, "ma": h.code}
