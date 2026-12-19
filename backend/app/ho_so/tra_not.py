"""Trả nốt và Tạm dừng – nợ học phí (SCT bản giao mục 10, 19/12; BÍ THƯ duyệt).

Lời thầy 19/12 (nguyên văn): "khách ko trả nốt thì khoá bị suspend ngay tại khúc đó"; "Chỉ khách trả trước một phần học phí ko phải
diện cọc, mới dc học trước"; "trả nốt đủ, ko trừ tiền. Và 14 ngày đó coi là gap, ko ai nợ ai cái gì".

- Khách trả một phần: Trợ lý gửi daTra, conLai, hanTraNot lúc Tạo hồ sơ ⇒ bảng tra_not. Chỉ Sales và Quản lý xem.
- Tạm dừng – nợ học phí: chỉ Quản lý bấm Tạm dừng / Mở lại, mỗi lần ghi người và giờ. Khoá đứng yên: mở lại thì hạn kết thúc lùi
  đúng (ngày mở lại − ngày tạm dừng) ngày, ngày mở lại không tính (cùng cách tính với sổ Trợ lý). Không phải bảo lưu, không trừ 90 ngày.
  Tạm dừng thì video khoá như bảo lưu (engine.video_today / video_events), không xoá gì.
- Chính sách (Quản lý cài): số ngày hạn trả nốt mặc định, số ngày báo trước. Trợ lý đọc qua /api/tro-ly/tra-not-cai-dat.
- Ngày tính theo ngày Quản lý bấm trên web (web tự tính, Trợ lý không cần gửi từ/đến).
- Đã trả đủ (BÍ THƯ chốt 19/12): máy đối soát ACB (qua Trợ lý), Sales chốt hay Quản lý bấm. Còn lại = 0, ghi ai và lúc nào.
  Khoá đang tạm dừng mà trả đủ thì KHÔNG tự mở lại: chỉ hiện "đã trả đủ, chờ Quản lý mở lại".
"""
from __future__ import annotations

import datetime as dt
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core import auth
from ..core import models as CM
from ..core.db import get_db
from . import models as M
from .deps import Me, require, today, world
from .engine import Enr, World
from .rules import d2n, fmt, n2d
from .write import done, enr_or_404, log

router = APIRouter(prefix="/api", tags=["Trả nốt"])
ql = require()  # chỉ Quản lý (require cho Quản lý qua)
sales_ql = require("sales")

MAC_DINH = {"hanNgay": 30, "baoTruoc": 3}  # thầy: Sales chào "hiệu lực 30 ngày"; SCT: báo trước 3 ngày. Quản lý sửa được.
TIEN_MAX = 1_000_000_000
HOAN_TAC = dt.timedelta(minutes=10)  # nút Hoàn tác 10 giây trên giao diện; máy chủ cho tới 10 phút, đúng người vừa bấm


# ---------------------------------------------------------------- nhận từ Tạo hồ sơ
def kiem_tra_not(da_tra: object, con_lai: object, han: object) -> tuple[int, int, int] | None:
    """Không có conLai (hay bằng 0) ⇒ khách trả đủ, không ghi gì. Sai dạng ⇒ HTTPException 422 câu tiếng Việt."""
    if con_lai in (None, "", 0) and da_tra in (None, "", 0) and han in (None, ""):
        return None

    def so(v: object, ten: str) -> int:
        if isinstance(v, bool) or not isinstance(v, (int, float, str)) or v == "":
            raise HTTPException(422, f"{ten} phải là số đồng.")
        try:
            x = int(float(str(v).replace(".", "").replace(",", "").strip())) if isinstance(v, str) else int(v)
        except ValueError as exc:
            raise HTTPException(422, f"{ten} phải là số đồng.") from exc
        if x < 0 or x > TIEN_MAX:
            raise HTTPException(422, f"{ten} không hợp lệ.")
        return x

    c = so(con_lai if con_lai is not None else 0, "Còn lại")
    d = so(da_tra if da_tra is not None else 0, "Đã trả")
    if c == 0:
        return None
    if not isinstance(han, str) or not han.strip():
        raise HTTPException(422, "Thiếu hạn trả nốt.")
    try:
        h = d2n(dt.date.fromisoformat(han.strip()[:10]))
    except ValueError as exc:
        raise HTTPException(422, "Hạn trả nốt sai dạng ngày.") from exc
    return d, c, h


def luu_tu_tao_ho_so(db: Session, eid: int, ai: str, x: tuple[int, int, int] | None) -> None:
    if x:
        db.add(M.TraNot(enrollment_id=eid, da_tra=x[0], con_lai=x[1], han=n2d(x[2]), created_by=ai))


def tien(n: int) -> str:
    return f"{n:,}đ".replace(",", ".")


def chu_tra_not(x: tuple[int, int, int]) -> str:
    return f"trả một phần: đã trả {tien(x[0])}, còn lại {tien(x[1])}, hạn trả nốt {fmt(x[2])}"


# ---------------------------------------------------------------- chính sách
class CaiDatIn(BaseModel):
    hanNgay: int = Field(ge=1, le=365)
    baoTruoc: int = Field(ge=0, le=60)


def cai_dat(db: Session) -> dict:
    r = db.get(M.TraNotCaiDat, "tra-not")
    v = dict(r.value) if r else {}
    return {**MAC_DINH, **{k: v[k] for k in MAC_DINH if isinstance(v.get(k), int)},
            "suaBy": r.updated_by if r else None, "suaAt": r.updated_at.isoformat(timespec="seconds") if r and r.updated_at else None}


@router.get("/tra-not/cai-dat")
def xem_cai_dat(db: Session = Depends(get_db), _me: Me = Depends(sales_ql)):
    return cai_dat(db)


@router.put("/tra-not/cai-dat")
def sua_cai_dat(body: CaiDatIn, db: Session = Depends(get_db), me: Me = Depends(ql), T: int = Depends(today)):
    cu = cai_dat(db)
    r = db.get(M.TraNotCaiDat, "tra-not")
    v = {"hanNgay": body.hanNgay, "baoTruoc": body.baoTruoc}
    if r:
        r.value, r.updated_by = v, me.label
    else:
        db.add(M.TraNotCaiDat(key="tra-not", value=v, updated_by=me.label))
    log(db, T, me, "", "tra-not", f"sửa chính sách trả nốt: hạn {cu['hanNgay']} → {body.hanNgay} ngày, báo trước {cu['baoTruoc']} → {body.baoTruoc} ngày")
    done(db)
    return cai_dat(db)


@router.get("/tro-ly/tra-not-cai-dat")
def tro_ly_cai_dat(req: Request, db: Session = Depends(get_db)):
    auth.kiem_khoa_tro_ly(req)
    c = cai_dat(db)
    return {"hanNgay": c["hanNgay"], "baoTruoc": c["baoTruoc"]}


# ---------------------------------------------------------------- tạm dừng / mở lại
class TamIn(BaseModel):
    lyDo: str = Field(default="", max_length=300)


class HoanTacIn(BaseModel):
    id: int
    buoc: Literal["tam", "mo"]


def _dang(h: Enr) -> tuple[int, int, int | None] | None:
    return next((x for x in h.tam if x[2] is None), None)


def chan_tam_dung(h: Enr, T: int) -> str:
    """Lý do không tạm dừng được hôm nay ("" = được). Dùng chung cho tam_dung() và tra-not-trang-thai (SCT 20/12: Trợ lý ẩn nút)."""
    if h.sd is None:
        return "Khoá chưa kích hoạt, chưa có gì để tạm dừng."
    if h.sd > T:
        return "Khoá chưa tới ngày bắt đầu học."
    if _dang(h):
        return "Khoá đang tạm dừng rồi."
    if h.on_res(T):
        return "Khoá đang bảo lưu. Hết bảo lưu mới tạm dừng được."
    e = h.end()
    if e is not None and T > e:
        return f"Khoá đã hết hạn ngày {fmt(e)}."
    if any(s <= T < en for _, s, en in h.tam if en is not None):
        return "Hôm nay đã nằm trong một đợt tạm dừng."
    return ""


def tam_dung(db: Session, w: World, h: Enr, me: Me, T: int, ly_do: str) -> dict:
    if ly := chan_tam_dung(h, T):
        raise HTTPException(409, ly)
    r = M.TamDungNo(enrollment_id=h.id, tu=n2d(T), ly_do=ly_do.strip(), tam_by=me.label)
    db.add(r)
    db.flush()
    log(db, T, me, h.code, "tam-dung", f"tạm dừng – nợ học phí từ {fmt(T)}" + (f" ({ly_do.strip()})" if ly_do.strip() else ""))
    done(db)
    return {"ok": True, "id": r.id, "tu": n2d(T).isoformat()}


def mo_lai(db: Session, w: World, h: Enr, me: Me, T: int) -> dict:
    x = _dang(h)
    if not x:
        raise HTTPException(409, "Khoá không đang tạm dừng.")
    r = db.get(M.TamDungNo, x[0])
    so = T - x[1]
    r.den, r.mo_by, r.mo_at = n2d(T), me.label, CM._now()
    het_moi = (h.end() or 0) + so
    log(db, T, me, h.code, "tam-dung", f"mở lại: tạm dừng – nợ học phí từ {fmt(x[1])} tới {fmt(T)} ({so} ngày), hạn kết thúc mới {fmt(het_moi)}")
    done(db)
    return {"ok": True, "id": r.id, "tu": n2d(x[1]).isoformat(), "den": n2d(T).isoformat(), "soNgay": so, "hetMoi": n2d(het_moi).isoformat()}


def hoan_tac(db: Session, h: Enr, me: Me, T: int, body: HoanTacIn) -> dict:
    r = db.get(M.TamDungNo, body.id)
    if not r or r.enrollment_id != h.id:
        raise HTTPException(404, "Không thấy đợt tạm dừng.")
    luc, ai = (r.tam_at, r.tam_by) if body.buoc == "tam" else (r.mo_at, r.mo_by)
    if body.buoc == "tam" and r.den is not None:
        raise HTTPException(409, "Đợt này đã mở lại. Hoàn tác lần mở lại trước.")
    if body.buoc == "mo" and r.den is None:
        raise HTTPException(409, "Đợt này chưa mở lại.")
    if ai != me.label or luc is None or CM._now() - luc > HOAN_TAC:
        raise HTTPException(409, "Quá thời gian hoàn tác, hoặc không phải người vừa bấm.")
    if body.buoc == "tam":
        db.delete(r)
        log(db, T, me, h.code, "tam-dung", f"hoàn tác tạm dừng – nợ học phí từ {fmt(d2n(r.tu))}")
    else:
        r.den, r.mo_by, r.mo_at = None, None, None
        log(db, T, me, h.code, "tam-dung", f"hoàn tác mở lại, khoá tiếp tục tạm dừng từ {fmt(d2n(r.tu))}")
    done(db)
    return {"ok": True}


@router.post("/enrollments/{eid}/tam-dung")
def tam_dung_web(eid: int, body: TamIn, db: Session = Depends(get_db), me: Me = Depends(ql), w: World = Depends(world), T: int = Depends(today)):
    return tam_dung(db, w, enr_or_404(w, eid), me, T, body.lyDo)


@router.post("/enrollments/{eid}/mo-lai-tam-dung")
def mo_lai_web(eid: int, db: Session = Depends(get_db), me: Me = Depends(ql), w: World = Depends(world), T: int = Depends(today)):
    return mo_lai(db, w, enr_or_404(w, eid), me, T)


@router.post("/enrollments/{eid}/tam-dung/hoan-tac")
def hoan_tac_web(eid: int, body: HoanTacIn, db: Session = Depends(get_db), me: Me = Depends(ql), w: World = Depends(world), T: int = Depends(today)):
    return hoan_tac(db, enr_or_404(w, eid), me, T, body)


# ---------------------------------------------------------------- đã trả đủ
MAY_ACB = "máy đối soát ACB"


def tra_du(db: Session, h: Enr, ai: str, T: int, me: Me | None) -> dict:
    t = db.get(M.TraNot, h.id)
    if not t:
        raise HTTPException(404, "Khoá này không có khoản trả nốt.")
    if t.tra_du_at:
        raise HTTPException(409, f"Khoá này đã trả đủ lúc {t.tra_du_at:%H:%M %d/%m/%Y} ({t.tra_du_by}).")
    con = t.con_lai
    t.con_lai_cu, t.da_tra, t.con_lai, t.tra_du_at, t.tra_du_by = con, t.da_tra + con, 0, CM._now(), ai
    dang = _dang(h)
    db.add(M.AuditLog(day=n2d(T), actor=ai if me is None else me.label, enrollment_code=h.code, action="tra-not",
                      detail=f"đã trả đủ {tien(con)} còn lại" + (" (máy đối soát ACB)" if me is None else "")
                      + (", khoá đang tạm dừng, chờ Quản lý mở lại" if dang else "")))
    done(db)
    return {"ok": True, "conLai": 0, "daTra": t.da_tra, "dangTamDung": bool(dang)}


def hoan_tac_tra_du(db: Session, h: Enr, ai: str, T: int, me: Me | None) -> dict:
    t = db.get(M.TraNot, h.id)
    if not t or not t.tra_du_at:
        raise HTTPException(409, "Khoá này chưa ghi đã trả đủ.")
    if t.tra_du_by != ai or CM._now() - t.tra_du_at > HOAN_TAC:
        raise HTTPException(409, "Quá thời gian hoàn tác, hoặc không phải người vừa bấm.")
    con = t.con_lai_cu or 0
    t.da_tra, t.con_lai, t.con_lai_cu, t.tra_du_at, t.tra_du_by = t.da_tra - con, con, None, None, None
    db.add(M.AuditLog(day=n2d(T), actor=ai if me is None else me.label, enrollment_code=h.code, action="tra-not",
                      detail=f"hoàn tác đã trả đủ, còn lại {tien(con)}"))
    done(db)
    return {"ok": True, "conLai": con}


@router.post("/enrollments/{eid}/tra-du")
def tra_du_web(eid: int, db: Session = Depends(get_db), me: Me = Depends(sales_ql), w: World = Depends(world), T: int = Depends(today)):
    return tra_du(db, enr_or_404(w, eid), me.label, T, me)


@router.post("/enrollments/{eid}/tra-du/hoan-tac")
def hoan_tac_tra_du_web(eid: int, db: Session = Depends(get_db), me: Me = Depends(sales_ql), w: World = Depends(world), T: int = Depends(today)):
    return hoan_tac_tra_du(db, enr_or_404(w, eid), me.label, T, me)


class TraDuIn(BaseModel):
    ma: str = Field(min_length=1, max_length=20)
    cach: Literal["ngan-hang", "bam", "hoan-tac"]  # ngan-hang: máy đối soát ACB; bam: Sales / Quản lý bấm trên Trợ lý


def _theo_ma(w: World, ma: str) -> Enr:
    h = w.by_code.get(ma.strip()) or next((x for x in w.E.values() if x.base == ma.strip()), None)
    if not h:
        raise HTTPException(404, "Không thấy mã khoá này trên web Hồ sơ.")
    return h


@router.post("/tro-ly/tra-du")
def tro_ly_tra_du(body: TraDuIn, req: Request, db: Session = Depends(get_db), w: World = Depends(world), T: int = Depends(today)):
    """Trợ lý báo khách đã trả đủ. cach=ngan-hang: máy tự xác nhận tiền về, không cần người. bam / hoan-tac: x-tro-ly-nguoi là Sales
    hoặc Quản lý; hoàn tác đúng người (hay đúng máy) vừa ghi, trong 10 phút."""
    auth.kiem_khoa_tro_ly(req)
    h = _theo_ma(w, body.ma)
    p = db.get(CM.Staff, (req.headers.get("x-tro-ly-nguoi") or "").strip())
    if body.cach == "ngan-hang" or (body.cach == "hoan-tac" and not p):
        if body.cach == "ngan-hang":
            return tra_du(db, h, MAY_ACB, T, None)
        return hoan_tac_tra_du(db, h, MAY_ACB, T, None)
    if not p or not p.active or p.role not in ("sales", "ql"):
        raise HTTPException(403, "Chỉ Sales hoặc Quản lý ghi được đã trả đủ.")
    me = Me(p.id, p.name, p.role, p.shift_role)
    return tra_du(db, h, me.label, T, me) if body.cach == "bam" else hoan_tac_tra_du(db, h, me.label, T, me)


MA_TOI_DA = 200


def trang_thai(db: Session, w: World, T: int, ds: list[str]) -> dict:
    """SCT 19/12: thẻ Trả nốt của Trợ lý khớp với web (Đã trả đủ bấm trên web, Tạm dừng / Mở lại, hạn). Mã không có ⇒ null."""
    out: dict[str, dict | None] = {}
    for m in ds:
        h = w.by_code.get(m) or next((x for x in w.E.values() if x.base == m), None)
        if not h:
            out[m] = None
            continue
        t = db.get(M.TraNot, h.id)
        # BÍ THƯ 20/12 (Uỷ ban VƯỚNG thẻ Trả nốt), dạng SCT xin: đợt đang dừng, đợt gần nhất đã mở lại, lý do không tạm dừng được. Chỉ đọc.
        ds_td = list(db.scalars(select(M.TamDungNo).where(M.TamDungNo.enrollment_id == h.id).order_by(M.TamDungNo.tu.desc(), M.TamDungNo.id.desc())))
        dang = next((r for r in ds_td if r.den is None), None)
        mo = next((r for r in ds_td if r.den is not None), None)
        het = h.end()
        out[m] = {"coTraNot": bool(t), "conLai": t.con_lai if t else 0, "daTra": t.da_tra if t else 0,
                  "hanTraNot": t.han.isoformat() if t else None, "dangTamDung": h.on_tam(T),
                  "traDu": {"luc": t.tra_du_at.isoformat(timespec="seconds"), "ai": t.tra_du_by} if t and t.tra_du_at else None,
                  "tamDung": {"id": dang.id, "tu": dang.tu.isoformat(), "ai": dang.tam_by,
                              "luc": dang.tam_at.isoformat(timespec="seconds") if dang.tam_at else None} if dang else None,
                  "moLaiCuoi": {"id": mo.id, "tu": mo.tu.isoformat(), "den": mo.den.isoformat(), "soNgay": (mo.den - mo.tu).days,
                                "hetMoi": n2d(het).isoformat() if het is not None else None, "ai": mo.mo_by,
                                "luc": mo.mo_at.isoformat(timespec="seconds") if mo.mo_at else None} if mo else None,
                  "chanTamDung": chan_tam_dung(h, T)}
    return out


@router.get("/tro-ly/tra-not-trang-thai")
def tro_ly_trang_thai(req: Request, ma: str = "", db: Session = Depends(get_db), w: World = Depends(world), T: int = Depends(today)):
    """Khoá chung. ma = "A01234,A05678" (tối đa 200 mã một lần)."""
    auth.kiem_khoa_tro_ly(req)
    ds = list(dict.fromkeys(x.strip() for x in ma.split(",") if x.strip()))
    if len(ds) > MA_TOI_DA:
        raise HTTPException(422, f"Tối đa {MA_TOI_DA} mã một lần.")
    return trang_thai(db, w, T, ds)


# ---------------------------------------------------------------- Trợ lý (thẻ Trả nốt): khoá chung + mã nhân sự Quản lý
class TroLyIn(BaseModel):
    ma: str = Field(min_length=1, max_length=20)
    viec: Literal["tam", "mo", "hoan-tac-tam", "hoan-tac-mo"]
    lyDo: str = Field(default="", max_length=300)
    id: int | None = None  # hoàn tác: id đợt (Trợ lý nhận ở lần tạm dừng / mở lại)


def ql_tro_ly(req: Request, db: Session = Depends(get_db)) -> Me:
    auth.kiem_khoa_tro_ly(req)
    p = db.get(CM.Staff, (req.headers.get("x-tro-ly-nguoi") or "").strip())
    if not p or not p.active or p.role != "ql":
        raise HTTPException(403, "Chỉ Quản lý được tạm dừng hay mở lại khoá học.")
    return Me(p.id, p.name, p.role, p.shift_role)


@router.post("/tro-ly/tam-dung")
def tro_ly_tam_dung(body: TroLyIn, db: Session = Depends(get_db), me: Me = Depends(ql_tro_ly), w: World = Depends(world), T: int = Depends(today)):
    h = _theo_ma(w, body.ma)
    if body.viec == "tam":
        return tam_dung(db, w, h, me, T, body.lyDo)
    if body.viec == "mo":
        return mo_lai(db, w, h, me, T)
    if body.id is None:
        raise HTTPException(422, "Thiếu id đợt tạm dừng để hoàn tác.")
    return hoan_tac(db, h, me, T, HoanTacIn(id=body.id, buoc="tam" if body.viec == "hoan-tac-tam" else "mo"))
