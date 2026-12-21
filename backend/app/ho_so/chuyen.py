"""Chuyển hồ sơ học viên (thầy duyệt cả 12 đề xuất, 19/12/2026; đề xuất ở sổ chung BÍ THƯ: de-xuat-chuyen-ho-so-19-12.md).

Bốn kiểu, mã khoá GIỮ NGUYÊN ở mọi kiểu:
  - A  Đổi tài khoản: cùng một người đổi FB/Zalo (kể cả mất tài khoản). Làm ngay, có một bước xác nhận (như Đổi Gmail).
  - A2 Thêm nick phụ: cùng người, thêm hội thoại nhắn hộ. Không đổi gì khác.
  - B  Đổi người học trong nhà (phụ huynh ↔ con). Người trả tiền giữ.  ┐ Sales hoặc CSKH gửi yêu cầu, Quản lý duyệt mới có hiệu lực
  - C  Nhượng khoá cho người khác hẳn.                                  ┘ (Quản lý tự làm thì có hiệu lực ngay).
  Ca D (chuyển đổi học phí) KHÔNG thuộc module này (thầy duyệt điểm 12): việc đổi Gói của Sales.

B, C: khoá sang người học mới (bảng students). Gmail mới đã thuộc một học viên cũ thì khoá về người đó (người học đã từng học);
chưa có thì tạo người mới. Bảo lưu đã dùng, ngày cộng, hạn đi nguyên theo khoá (điểm 7). Tiến độ bài của người mới tính từ ngày chuyển
(điểm 6): phần trước ngày chuyển ở lại dòng thời gian của người cũ. Xưng hô chọn lại (điểm 13/12 của thầy: tệp, xưng hô chỉ sửa khi
chuyển nhượng).

Điều kiện và phí do Quản lý cài (bảng ho_so_cai_dat, khoá "chuyen"), không viết cứng (điểm 3, 4). Mặc định không chặn, phí 0đ.
Sau này quyền duyệt chuyển sang Giám đốc: chỉ sửa DUYET = require_ql dưới đây.
Có phí thì Sales thu qua phiếu chốt và biên lai như các khoản khác (phần Trợ lý, Sở Công Thương).

Khung Trợ lý dùng cùng các đường /api/enrollments/{eid}/chuyen… bằng phiên của người đang đăng nhập. Máy quét, thẻ Trợ lý đọc
GET /api/tro-ly/chuyen-ho-so (khoá Trợ lý): mỗi khoá đã chuyển, hội thoại mới, từ ngày nào (điểm 8, 9, 10 làm ở khung Trợ lý).
Nền tảng video (điểm 11): chỉ ghi việc cần báo bên IT, không dựng ở đây.
"""
from __future__ import annotations

import datetime as dt
import re
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from ..core import auth
from ..core.db import Base, get_db
from ..core.models import _now
from . import checks
from . import models as M
from .deps import Me, current_user, require, require_ql, today, world
from .engine import World
from .rules import GMAIL_RE, d2n, fmt, n2d, norm_phone
from .write import dat_xung_ho, done, enr_or_404, log

Loai = Literal["A", "A2", "B", "C"]
TEN = {"A": "Đổi tài khoản", "A2": "Thêm nick phụ", "B": "Đổi người học trong nhà", "C": "Nhượng khoá"}
CAN_DUYET = ("B", "C")
DUYET = require_ql  # sau này chuyển sang Giám đốc: chỉ sửa dòng này
LAM_NGAY = require("gv", "cskh", "sales")  # A, A2
GUI_YC = require("cskh", "sales")  # B, C
HOAN_TAC = dt.timedelta(seconds=30)  # web cho 10 giây; máy chủ chừa thêm cho đường truyền
VUA_CHUYEN = 14  # điểm 10: thẻ GV hiện "Khoá vừa chuyển" 14 ngày đầu
CHECK = ("bat-buoc", "neu-moi", "khong")
MAC_DINH = {  # điểm 3, 4, 5: Quản lý cài; ban đầu không chặn, phí 0đ; C bắt buộc Check trình độ, B nếu người học mới chưa từng học
    "B": {"phi": 0, "conToiThieu": 0, "lanToiDa": 0, "check": "neu-moi"},
    "C": {"phi": 0, "conToiThieu": 0, "lanToiDa": 0, "check": "bat-buoc"},
    "choDangBaoLuu": True,
    "choHetHanKichHoat": True,
}

router = APIRouter(prefix="/api", tags=["Chuyển hồ sơ"])


class HoSoChuyen(Base):
    """Mỗi lần chuyển (hoặc yêu cầu chuyển) một mã khoá. Không xoá; rút, không duyệt, hoàn tác đều giữ dòng."""

    __tablename__ = "ho_so_chuyen"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    enrollment_id: Mapped[int] = mapped_column(ForeignKey("enrollments.id", ondelete="CASCADE"), index=True)
    loai: Mapped[str] = mapped_column(String(2))
    # cho · ok · no (Quản lý không duyệt) · rut (người gửi rút) · hoan-tac
    tt: Mapped[str] = mapped_column(String(10), default="cho", index=True)
    moi: Mapped[dict] = mapped_column(JSON)  # {fb, ten, gmail, sdt, conv, page, xung}
    cu: Mapped[dict | None] = mapped_column(JSON)  # chụp lúc có hiệu lực: {sid, fb, ten, gmail, sdt, conv, page, xung, gmailIds, sidMoiTao, tienDo}
    ly: Mapped[str] = mapped_column(String(300))
    phi: Mapped[int] = mapped_column(Integer, default=0)
    can_check: Mapped[bool] = mapped_column(default=False)
    con: Mapped[dict | None] = mapped_column(JSON)  # lúc gửi: {ngay, pct, dangBaoLuu, hetHanKichHoat, lan}
    sid_moi: Mapped[int | None] = mapped_column(Integer)
    ai_gui: Mapped[str] = mapped_column(String(80))
    ai_duyet: Mapped[str | None] = mapped_column(String(80))
    ly_ql: Mapped[str | None] = mapped_column(String(300))
    at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    hieu_luc_at: Mapped[dt.datetime | None] = mapped_column(DateTime)  # lúc có hiệu lực (A ngay; B, C khi duyệt)
    xu_ly_at: Mapped[dt.datetime | None] = mapped_column(DateTime)


class HoSoCaiDat(Base):
    """Cài đặt Quản lý sửa trên web (sau Giám đốc). Khoá "chuyen": điều kiện và phí chuyển hồ sơ."""

    __tablename__ = "ho_so_cai_dat"
    key: Mapped[str] = mapped_column(String(40), primary_key=True)
    value: Mapped[dict] = mapped_column(JSON)
    updated_by: Mapped[str | None] = mapped_column(String(80))
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now, onupdate=_now)


# ---------------------------------------------------------------- cài đặt
def cau_hinh(db: Session) -> dict:
    r = db.get(HoSoCaiDat, "chuyen")
    v = dict(r.value) if r else {}
    return {"B": {**MAC_DINH["B"], **(v.get("B") or {})}, "C": {**MAC_DINH["C"], **(v.get("C") or {})},
            "choDangBaoLuu": bool(v.get("choDangBaoLuu", True)), "choHetHanKichHoat": bool(v.get("choHetHanKichHoat", True))}


class MucIn(BaseModel):
    phi: int = 0
    conToiThieu: int = 0  # % thời lượng còn lại tối thiểu; 0 = không chặn
    lanToiDa: int = 0  # số lần chuyển (B, C) tối đa của một khoá; 0 = không giới hạn
    check: str = "neu-moi"


class CauHinhIn(BaseModel):
    B: MucIn
    C: MucIn
    choDangBaoLuu: bool = True
    choHetHanKichHoat: bool = True


@router.get("/chuyen/cau-hinh")
def xem_cau_hinh(db: Session = Depends(get_db), me: Me = Depends(current_user)):
    return cau_hinh(db)


@router.put("/chuyen/cau-hinh")
def sua_cau_hinh(body: CauHinhIn, db: Session = Depends(get_db), me: Me = Depends(DUYET), T: int = Depends(today)):
    for k in ("B", "C"):
        m = getattr(body, k)
        if not (0 <= m.phi <= 100_000_000) or not (0 <= m.conToiThieu <= 100) or not (0 <= m.lanToiDa <= 20) or m.check not in CHECK:
            raise HTTPException(422, f"Cài đặt kiểu {k} chưa hợp lệ.")
    cu = cau_hinh(db)
    v = body.model_dump()
    r = db.get(HoSoCaiDat, "chuyen") or HoSoCaiDat(key="chuyen", value={})
    r.value, r.updated_by = v, me.label
    db.merge(r)
    doi = [f"{k}: {cu[k]} → {v[k]}" for k in v if cu[k] != v[k]]
    if doi:
        log(db, T, me, "", "chuyen-cai-dat", "sửa điều kiện, phí chuyển hồ sơ: " + "; ".join(map(str, doi)))
    done(db)
    return cau_hinh(db)


# ---------------------------------------------------------------- kiểm
_CONV = re.compile(r"^\d{5,}_\d{5,}$")


def chuan_conv(v: str) -> str:
    """Nhận mã hội thoại Pancake (pageId_khách) hoặc đường dẫn có c_id=…."""
    s = (v or "").strip()
    m = re.search(r"[?&]c_id=([^&#\s]+)", s)
    if m:
        s = m.group(1).replace("%5F", "_").replace("%5f", "_")
    if s and not _CONV.match(s):
        raise HTTPException(422, "Mã hội thoại Pancake chưa đúng dạng (dán đường dẫn có c_id=… hoặc mã dạng số_số).")
    return s


class ChuyenIn(BaseModel):
    loai: Loai
    fb: str = ""
    ten: str = ""
    gmail: str = ""
    sdt: str = ""
    conv: str = ""
    page: str = "LON"
    xung: str = ""
    ly: str = ""


def _lan(db: Session, eid: int) -> int:
    return len(list(db.scalars(select(HoSoChuyen.id).where(HoSoChuyen.enrollment_id == eid, HoSoChuyen.loai.in_(CAN_DUYET), HoSoChuyen.tt == "ok"))))


def so_lieu(db: Session, w: World, h, T: int) -> dict:
    """Khoá còn bao nhiêu (điểm 3: Quản lý thấy lúc duyệt)."""
    e = h.end()
    if h.sd is None:
        ngay, pct = None, 100
    else:
        tong = max(1, e - h.sd)
        ngay = max(0, e - max(T, h.sd))
        pct = round(100 * ngay / tong)
    return {"ngay": ngay, "pct": pct, "dangBaoLuu": h.on_res(T), "hetHanKichHoat": h.het_han_kh(T), "lan": _lan(db, h.id),
            "trangThai": h.status(T)[0], "ketThuc": fmt(e) if e is not None else None}


def kiem(db: Session, w: World, h, body: ChuyenIn, T: int) -> dict:
    """Trả {error, warnings, phi, canCheck, con, nguoiMoi}. error None = gửi được."""
    k: dict = {"error": None, "warnings": [], "phi": 0, "canCheck": False, "con": so_lieu(db, w, h, T), "nguoiMoi": None, "loai": body.loai}
    fb, gm, ly = body.fb.strip(), body.gmail.strip(), body.ly.strip()
    if len(fb) > 120 or len(body.ten.strip()) > 120 or len(gm) > 160 or len(ly) > 300 or len(body.xung.strip()) > 20:
        k["error"] = "Có ô dài quá."
    elif gm and not GMAIL_RE.match(gm):
        k["error"] = "Gmail chưa đúng dạng."
    elif body.sdt.strip() and not re.fullmatch(r"0\d{8,10}", norm_phone(body.sdt)):
        k["error"] = "Số điện thoại chưa đúng dạng."
    elif body.page not in ("LON", "NHO", "ZALO"):
        k["error"] = "Trang Pancake chưa đúng."
    elif len(ly) < 3:
        k["error"] = "Cần ghi lý do (học viên báo thế nào)."
    if k["error"]:
        return k
    try:
        conv = chuan_conv(body.conv)
    except HTTPException as x:
        k["error"] = x.detail
        return k
    cho = db.scalar(select(HoSoChuyen).where(HoSoChuyen.enrollment_id == h.id, HoSoChuyen.tt == "cho"))
    if cho:
        k["error"] = f"Khoá {h.code} đang có yêu cầu {TEN[cho.loai].lower()} chờ Quản lý duyệt."
        return k
    if body.loai == "A2":
        if not conv:
            k["error"] = "Dán hội thoại của nick phụ."
        elif h.pk and h.pk[3] == conv:
            k["error"] = "Hội thoại này đang là hội thoại chính của khoá."
        return k
    if body.loai == "A":
        if not (fb or gm or conv or body.sdt.strip()):
            k["error"] = "Chưa nhập thông tin mới (tên FB, hội thoại, Gmail hoặc SĐT)."
        elif gm and gm.lower() != h.gmail.strip().lower() and any(x.sid != h.sid and x.gmail.strip().lower() == gm.lower() for x in w.E.values()):
            k["error"] = "Gmail này đang thuộc học viên khác. Cùng một người thì dùng Đổi Gmail (hai hồ sơ sẽ gộp)."
        return k
    # B, C
    if not fb:
        k["error"] = "Nhập tên FB của người học mới."
        return k
    if not gm:
        k["error"] = "Nhập Gmail của người học mới (để cấp quyền xem video)."
        return k
    if gm.lower() == h.gmail.strip().lower():
        k["error"] = "Gmail người học mới đang trùng Gmail người cũ. Cùng một người thì chọn Đổi tài khoản."
        return k
    t = next((x for x in w.E.values() if x.sid != h.sid and x.gmail.strip().lower() == gm.lower()), None)
    k["nguoiMoi"] = {"sid": t.sid, "fb": t.fb, "code": t.code} if t else None
    cfg = cau_hinh(db)
    m = cfg[body.loai]
    k["phi"] = int(m["phi"])
    k["canCheck"] = m["check"] == "bat-buoc" or (m["check"] == "neu-moi" and t is None)
    con = k["con"]
    if m["conToiThieu"] and con["pct"] < m["conToiThieu"]:
        k["error"] = f"Khoá chỉ còn {con['pct']}% thời lượng, dưới mức {m['conToiThieu']}% Quản lý đã cài."
    elif m["lanToiDa"] and con["lan"] >= m["lanToiDa"]:
        k["error"] = f"Khoá đã chuyển {con['lan']} lần, đã tới mức Quản lý cài."
    elif con["dangBaoLuu"] and not cfg["choDangBaoLuu"]:
        k["error"] = "Khoá đang bảo lưu. Quản lý đã cài: khoá đang bảo lưu không chuyển được."
    elif con["hetHanKichHoat"] and not cfg["choHetHanKichHoat"]:
        k["error"] = "Khoá đã hết hạn kích hoạt. Quản lý đã cài: không chuyển được."
    if t:
        k["warnings"].append(f"Gmail này đã có hồ sơ {t.code} ({t.fb}). Khoá sẽ về chung học viên đó.")
    if con["trangThai"] == "Đã hết hạn":
        k["warnings"].append("Khoá đã hết hạn.")
    return k


@router.post("/enrollments/{eid}/chuyen/kiem")
def kiem_chuyen(eid: int, body: ChuyenIn, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world),
                T: int = Depends(today)):
    return kiem(db, w, enr_or_404(w, eid), body, T)


# ---------------------------------------------------------------- áp dụng
def _tien_do_cuoi(db: Session, h) -> dict | None:
    """Bài gần nhất đọc được tới lúc chuyển (giữ trong lịch sử người cũ, điểm 6)."""
    p = db.scalar(select(M.ProgressEvent).where(M.ProgressEvent.enrollment_code.in_([h.code, h.base])).order_by(M.ProgressEvent.last_on.desc()).limit(1))
    if not p:
        return None
    kind, v = p.ref[0], p.ref[2:]
    if kind == "b":
        x = db.scalar(select(M.CurriculumLesson).where(M.CurriculumLesson.no == v))
        ten = f"Bài học {v}" + (f": {x.name}" if x else "")
    else:
        ten = ", ".join(it.name for it in (db.get(M.CurriculumItem, m) for m in v.split(",")) if it) or p.ref
    return {"ref": p.ref, "ten": ten, "ngay": p.last_on.isoformat()}


def ap_dung(db: Session, w: World, x: HoSoChuyen, me: Me, T: int) -> None:
    """Cho yêu cầu có hiệu lực. Chụp thông tin cũ vào x.cu để hoàn tác và để người cũ còn xem lại được."""
    h = w.E[x.enrollment_id]
    e = db.get(M.Enrollment, x.enrollment_id)
    s_cu = db.get(M.Student, e.student_id)
    mo = x.moi
    cu = {"sid": e.student_id, "fb": e.fb_name, "ten": e.full_name, "gmail": e.gmail, "sdt": e.phone,
          "conv": h.pk[3] if h.pk else "", "page": h.pk[2] if h.pk else "", "xung": s_cu.salutation if s_cu else None, "gmailIds": []}
    if x.loai == "A":
        if mo.get("fb"):
            e.fb_name = mo["fb"]
        if mo.get("sdt"):
            e.phone = mo["sdt"]
        gm = mo.get("gmail") or ""
        if gm and gm.lower() != e.gmail.strip().lower():
            kg = checks.check_gmail(w, h, gm, x.ly, T)
            ids = kg.get("targetIds") or [e.id]
            cu["gmailIds"] = [[i, db.get(M.Enrollment, i).gmail] for i in ids]
            for i in ids:
                db.get(M.Enrollment, i).gmail = gm
            db.add(M.GmailChange(enrollment_id=e.id, old_gmail=cu["gmail"], new_gmail=gm, reason=f"Chuyển hồ sơ (đổi tài khoản): {x.ly}"[:300],
                                 changed_by=me.label, day=n2d(T)))
    elif x.loai in CAN_DUYET:
        cu["tienDo"] = _tien_do_cuoi(db, h)
        gm = mo["gmail"]
        t = next((y for y in w.E.values() if y.sid != h.sid and y.gmail.strip().lower() == gm.lower()), None)
        if t:
            sid = t.sid
        else:
            s = M.Student(created_at=dt.datetime.now())
            db.add(s)
            db.flush()
            sid = s.id
            cu["sidMoiTao"] = sid
        s_moi = db.get(M.Student, sid)
        cu["xungMoiTruoc"] = s_moi.salutation
        e.student_id = sid
        e.fb_name, e.full_name, e.gmail, e.phone = mo["fb"], mo.get("ten") or "", gm, mo.get("sdt") or ""
        db.add(M.GmailChange(enrollment_id=e.id, old_gmail=cu["gmail"], new_gmail=gm, reason=f"Chuyển hồ sơ ({TEN[x.loai].lower()}): {x.ly}"[:300],
                             changed_by=me.label, day=n2d(T)))
        if mo.get("xung"):
            dat_xung_ho(db, T, me, sid, mo["xung"], e.code)
        x.sid_moi = sid
    x.cu, x.tt, x.hieu_luc_at = cu, "ok", dt.datetime.now()


def _mo_ta(x: HoSoChuyen) -> str:
    mo, cu = x.moi, x.cu or {}
    if x.loai == "A2":
        return f"thêm nick phụ (hội thoại {mo.get('conv')})"
    phan = []
    if mo.get("fb") and mo.get("fb") != cu.get("fb"):
        phan.append(f"FB {cu.get('fb') or '—'} → {mo['fb']}")
    if mo.get("gmail") and mo.get("gmail") != cu.get("gmail"):
        phan.append(f"Gmail {cu.get('gmail') or '—'} → {mo['gmail']}")
    if mo.get("conv"):
        phan.append("hội thoại mới")
    if mo.get("sdt"):
        phan.append(f"SĐT {mo['sdt']}")
    return TEN[x.loai].lower() + (": " + ", ".join(phan) if phan else "")


@router.post("/enrollments/{eid}/chuyen")
def chuyen(eid: int, body: ChuyenIn, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world),
           T: int = Depends(today)):
    h = enr_or_404(w, eid)
    if body.loai in CAN_DUYET:
        GUI_YC(me)
    else:
        LAM_NGAY(me)
    k = kiem(db, w, h, body, T)
    if k["error"]:
        raise HTTPException(422, k["error"])
    moi = {"fb": body.fb.strip(), "ten": body.ten.strip(), "gmail": body.gmail.strip(), "sdt": norm_phone(body.sdt) if body.sdt.strip() else "",
           "conv": chuan_conv(body.conv), "page": body.page, "xung": body.xung.strip()}
    if moi["xung"]:
        from .write import chuan_xung_ho
        moi["xung"] = chuan_xung_ho(moi["xung"])
    x = HoSoChuyen(enrollment_id=h.id, loai=body.loai, tt="cho", moi=moi, ly=body.ly.strip(), phi=k["phi"], can_check=k["canCheck"],
                   con=k["con"], ai_gui=me.label, at=dt.datetime.now())
    db.add(x)
    db.flush()
    ngay = body.loai not in CAN_DUYET or me.role == "ql"
    if ngay:
        ap_dung(db, w, x, me, T)
        if body.loai in CAN_DUYET:
            x.ai_duyet, x.xu_ly_at = me.label, x.hieu_luc_at
        log(db, T, me, h.code, "chuyen", f"chuyển hồ sơ {h.code}, {_mo_ta(x)} · lý do: {x.ly}" + (f" · phí {x.phi:,}đ".replace(",", ".") if x.phi else ""))
    else:
        log(db, T, me, h.code, "chuyen", f"gửi yêu cầu {TEN[x.loai].lower()} {h.code} sang {moi['fb']} ({moi['gmail']}), chờ Quản lý duyệt · lý do: {x.ly}")
    done(db)
    return {"ok": True, "id": x.id, "hieuLuc": ngay, "sid": x.sid_moi or h.sid}


@router.post("/chuyen/{xid}/hoan-tac")
def hoan_tac(xid: int, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    """10 giây Hoàn tác sau khi chuyển có hiệu lực (người vừa làm). Trả mọi ô về như trước."""
    x = db.get(HoSoChuyen, xid)
    if not x or x.tt != "ok" or not x.cu or not x.hieu_luc_at:
        raise HTTPException(409, "Không còn gì để hoàn tác.")
    if (x.ai_duyet or x.ai_gui) != me.label:
        raise HTTPException(403, "Chỉ người vừa làm mới hoàn tác được.")
    if dt.datetime.now() - x.hieu_luc_at > HOAN_TAC:
        raise HTTPException(409, "Đã quá thời gian Hoàn tác.")
    sau = db.scalar(select(HoSoChuyen.id).where(HoSoChuyen.enrollment_id == x.enrollment_id, HoSoChuyen.id > x.id, HoSoChuyen.tt == "ok"))
    if sau:
        raise HTTPException(409, "Khoá đã chuyển tiếp sau lần này, không hoàn tác được.")
    e = db.get(M.Enrollment, x.enrollment_id)
    cu = x.cu
    if x.loai == "A":
        e.fb_name, e.phone = cu["fb"], cu["sdt"]
        for i, g in cu.get("gmailIds") or []:
            y = db.get(M.Enrollment, i)
            if y:
                y.gmail = g
    elif x.loai in CAN_DUYET:
        e.student_id, e.fb_name, e.full_name, e.gmail, e.phone = cu["sid"], cu["fb"], cu["ten"], cu["gmail"], cu["sdt"]
        db.flush()
        s = db.get(M.Student, x.sid_moi) if x.sid_moi else None
        if s:
            if cu.get("sidMoiTao") == s.id and not db.scalar(select(M.Enrollment.id).where(M.Enrollment.student_id == s.id).limit(1)):
                db.delete(s)
            else:
                s.salutation = cu.get("xungMoiTruoc")
    if x.loai != "A2":
        g = db.scalar(select(M.GmailChange).where(M.GmailChange.enrollment_id == e.id, M.GmailChange.reason.like("Chuyển hồ sơ%"))
                      .order_by(M.GmailChange.id.desc()).limit(1))
        if g and g.day == n2d(T):
            db.delete(g)
    x.tt = "hoan-tac"
    log(db, T, me, e.code, "chuyen", f"hoàn tác chuyển hồ sơ {e.code} ({TEN[x.loai].lower()})")
    done(db)
    return {"ok": True, "sid": cu["sid"]}


class LyIn(BaseModel):
    ly: str = ""


@router.post("/chuyen/{xid}/rut")
def rut(xid: int, db: Session = Depends(get_db), me: Me = Depends(current_user), T: int = Depends(today)):
    x = db.get(HoSoChuyen, xid)
    if not x or x.tt != "cho":
        raise HTTPException(409, "Yêu cầu này không còn chờ duyệt.")
    if x.ai_gui != me.label and me.role != "ql":
        raise HTTPException(403, "Chỉ người gửi mới rút được.")
    x.tt, x.xu_ly_at = "rut", dt.datetime.now()
    e = db.get(M.Enrollment, x.enrollment_id)
    log(db, T, me, e.code if e else "", "chuyen", f"rút yêu cầu {TEN[x.loai].lower()}")
    done(db)
    return {"ok": True}


@router.post("/chuyen/{xid}/duyet")
def duyet(xid: int, db: Session = Depends(get_db), me: Me = Depends(DUYET), w: World = Depends(world), T: int = Depends(today)):
    x = db.get(HoSoChuyen, xid)
    if not x or x.tt != "cho":
        raise HTTPException(409, "Yêu cầu này không còn chờ duyệt.")
    h = enr_or_404(w, x.enrollment_id)
    gm = x.moi.get("gmail", "")
    if gm.lower() == h.gmail.strip().lower():
        raise HTTPException(409, "Gmail người học mới nay đã trùng Gmail của khoá. Không duyệt được, yêu cầu gửi lại.")
    ap_dung(db, w, x, me, T)
    x.ai_duyet, x.xu_ly_at = me.label, x.hieu_luc_at
    log(db, T, me, h.code, "chuyen", f"duyệt {_mo_ta(x)} ({h.code}), {x.ai_gui} gửi · lý do: {x.ly}" + (f" · phí {x.phi:,}đ".replace(",", ".") if x.phi else ""))
    done(db)
    return {"ok": True, "id": x.id, "sid": x.sid_moi}


@router.post("/chuyen/{xid}/tu-choi")
def tu_choi(xid: int, body: LyIn, db: Session = Depends(get_db), me: Me = Depends(DUYET), T: int = Depends(today)):
    x = db.get(HoSoChuyen, xid)
    if not x or x.tt != "cho":
        raise HTTPException(409, "Yêu cầu này không còn chờ duyệt.")
    ly = body.ly.strip()[:300]
    if len(ly) < 3:
        raise HTTPException(422, "Ghi lý do không duyệt (người gửi thấy).")
    x.tt, x.ai_duyet, x.ly_ql, x.xu_ly_at = "no", me.label, ly, dt.datetime.now()
    e = db.get(M.Enrollment, x.enrollment_id)
    log(db, T, me, e.code if e else "", "chuyen", f"không duyệt {TEN[x.loai].lower()}: {ly}")
    done(db)
    return {"ok": True}


# ---------------------------------------------------------------- đọc
def dong_json(x: HoSoChuyen, w: World, T: int) -> dict:
    h = w.E.get(x.enrollment_id)
    return {"id": x.id, "loai": x.loai, "ten": TEN[x.loai], "tt": x.tt, "moi": x.moi, "cu": x.cu, "ly": x.ly, "phi": x.phi, "canCheck": x.can_check,
            "con": x.con, "aiGui": x.ai_gui, "aiDuyet": x.ai_duyet, "lyQl": x.ly_ql, "at": x.at.isoformat(timespec="seconds"),
            "hieuLuc": x.hieu_luc_at.isoformat(timespec="seconds") if x.hieu_luc_at else None,
            "enrollment": w.summary(h, T) if h else None}


def cua_khoa(db: Session, ids: list[int]) -> dict[int, list[HoSoChuyen]]:
    out: dict[int, list[HoSoChuyen]] = {i: [] for i in ids}
    for x in db.scalars(select(HoSoChuyen).where(HoSoChuyen.enrollment_id.in_(ids)).order_by(HoSoChuyen.id)):
        out[x.enrollment_id].append(x)
    return out


def cho_duyet(db: Session, w: World, T: int) -> list[dict]:
    return [dong_json(x, w, T) for x in db.scalars(select(HoSoChuyen).where(HoSoChuyen.tt == "cho").order_by(HoSoChuyen.id)) if x.enrollment_id in w.E]


def da_hieu_luc(db: Session) -> list[HoSoChuyen]:
    return list(db.scalars(select(HoSoChuyen).where(HoSoChuyen.tt == "ok").order_by(HoSoChuyen.hieu_luc_at, HoSoChuyen.id)))


def ngay_chuyen_nguoi(db: Session) -> dict[int, dt.date]:
    """Khoá đã chuyển người học (B, C) → ngày có hiệu lực gần nhất. Tiến độ bài trước ngày này không tính cho người mới (điểm 6)."""
    out: dict[int, dt.date] = {}
    for x in da_hieu_luc(db):
        if x.loai in CAN_DUYET and x.hieu_luc_at:
            out[x.enrollment_id] = x.hieu_luc_at.date()
    return out


@router.get("/tro-ly/chuyen-ho-so")
def cho_tro_ly(req: Request, db: Session = Depends(get_db), w: World = Depends(world), T: int = Depends(today)):
    """Cho máy quét và thẻ Trợ lý (khoá Trợ lý). Mỗi khoá đã chuyển: hội thoại đọc từ nay (mới), hội thoại cũ, từ ngày nào; nick phụ.
    Máy quét: khoá đã chuyển thì chỉ đọc hội thoại mới từ ngày chuyển. Thẻ GV: "Khoá vừa chuyển" khi vuaChuyen."""
    auth.kiem_khoa_tro_ly(req)
    out: dict[str, dict] = {}
    for x in da_hieu_luc(db):
        h = w.E.get(x.enrollment_id)
        if not h:
            continue
        d = out.setdefault(h.code, {"ma": h.code, "phu": [], "lan": []})
        ngay = x.hieu_luc_at.date()
        if x.loai == "A2":
            d["phu"].append({"conv": x.moi.get("conv"), "page": x.moi.get("page"), "tu": ngay.isoformat()})
            continue
        d["lan"].append({"loai": x.loai, "ten": TEN[x.loai], "tu": ngay.isoformat(), "convCu": (x.cu or {}).get("conv") or None,
                         "convMoi": x.moi.get("conv") or None, "page": x.moi.get("page"), "fbCu": (x.cu or {}).get("fb"), "fbMoi": x.moi.get("fb"),
                         "canCheck": x.can_check, "vuaChuyen": x.loai in CAN_DUYET and T - d2n(ngay) < VUA_CHUYEN})
    return {"ds": list(out.values())}


@router.get("/enrollments/{eid}/chuyen")
def lich_su_khoa(eid: int, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    enr_or_404(w, eid)
    return {"ds": [dong_json(x, w, T) for x in cua_khoa(db, [eid])[eid]], "loai": TEN}
