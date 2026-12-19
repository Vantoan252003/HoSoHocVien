"""API dùng chung: nhân sự & mã đăng nhập, dải thông báo. Một bảng nhân sự, một mã, dùng cho mọi công cụ."""
import datetime as dt
import json
import re
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import delete, func, select, text
from sqlalchemy.orm import Session

from . import models as M
from .config import get_settings
from .db import get_db
from .deps import Me, current_staff, require_ql_any, today
from .ngay import n2d
from .security import hash_code, new_code

router = APIRouter(prefix="/api", tags=["Dùng chung"])


@router.get("/staff")
def staff(db: Session = Depends(get_db), me: Me = Depends(require_ql_any)):
    return [{"id": p.id, "name": p.name, "role": p.role, "shiftRole": p.shift_role, "active": p.active}
            for p in db.scalars(select(M.Staff).order_by(M.Staff.sort))]


@router.post("/staff/{sid}/reset-code")
def reset_code(sid: str, db: Session = Depends(get_db), me: Me = Depends(require_ql_any), T: int = Depends(today)):
    p = db.get(M.Staff, sid)
    if not p:
        raise HTTPException(404, "Không thấy nhân sự")
    taken = {h for (h,) in db.execute(select(M.Staff.login_code_hash))}
    code = new_code(taken)
    p.login_code_hash = hash_code(code)
    db.execute(delete(M.AuthSession).where(M.AuthSession.staff_id == sid))
    db.add(M.AuditLog(at=dt.datetime.now(), day=n2d(T), actor=me.label, enrollment_code="", action="staff-code",
                      detail=f"cấp mã đăng nhập mới cho {p.name} · {p.id}"))
    db.commit()
    return {"code": code}


# ---------------------------------------------------------------- 19/12 thầy: vai Vận đơn, Kế toán (mở sẵn)
def them_vai(db: Session) -> None:
    """Cột staff.role trên MySQL là ENUM cũ (4 vai): thêm 2 giá trị vd, kt. Chỉ nới danh sách, không đụng dòng nào. SQLite không cần."""
    if db.bind.dialect.name != "mysql":
        return
    kieu = db.execute(text("SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() "
                           "AND TABLE_NAME = 'staff' AND COLUMN_NAME = 'role'")).scalar() or ""
    if "'vd'" not in kieu:
        db.execute(text("ALTER TABLE staff MODIFY role ENUM('gv','cskh','sales','ql','vd','kt') NULL"))
        db.commit()


class ThemIn(BaseModel):
    name: str = ""
    role: str = ""


@router.post("/staff")
def them_nguoi(body: ThemIn, db: Session = Depends(get_db), me: Me = Depends(require_ql_any), T: int = Depends(today)):
    """Quản lý thêm người vai Vận đơn hoặc Kế toán (chỉ hai vai này; vai khác vẫn thêm như cũ). Trả mã đăng nhập, hiện một lần."""
    ten = " ".join(str(body.name or "").split())
    if body.role not in M.VAI_RIENG:
        raise HTTPException(422, "Chỉ thêm được người vai Vận đơn hoặc Kế toán ở đây.")
    if not 2 <= len(ten) <= 60:
        raise HTTPException(422, "Nhập tên (2–60 ký tự).")
    if db.scalar(select(M.Staff).where(M.Staff.name == ten)):
        raise HTTPException(409, "Tên này đã có trong danh sách nhân sự.")
    so = [int(i[2:]) for i in db.scalars(select(M.Staff.id)) if re.fullmatch(r"NS\d+", i)]
    sid = f"NS{max(so, default=0) + 1:02d}"
    taken = {h for (h,) in db.execute(select(M.Staff.login_code_hash))}
    code = new_code(taken)
    sort = (db.scalar(select(func.max(M.Staff.sort))) or 0) + 1
    db.add(M.Staff(id=sid, name=ten, role=body.role, login_code_hash=hash_code(code), failed_logins=0, active=True, sort=sort))
    db.add(M.AuditLog(at=dt.datetime.now(), day=n2d(T), actor=me.label, enrollment_code="", action="staff-code",
                      detail=f"thêm {ten} · {sid} (vai {M.VAI_RIENG[body.role]}), cấp mã đăng nhập"))
    db.commit()
    return {"id": sid, "code": code}


def khong_vai_rieng(me: Me = Depends(current_staff)) -> Me:
    """19/12: Vận đơn, Kế toán chưa dùng chung thông báo, ảnh đại diện của đội (giao diện riêng đang làm)."""
    if me.role in M.VAI_RIENG and not me.ca_role:
        raise HTTPException(403, f"Vai {M.VAI_RIENG[me.role]} chưa mở phần này. Giao diện riêng đang làm.")
    return me


@router.get("/thong-bao")
def thong_bao(me: Me = Depends(khong_vai_rieng)):
    """Dải thông báo đầu trang của cả hai công cụ: thong-bao.json cạnh hai web (máy chủ Trợ lý ghi). Chưa có thì rỗng."""
    d = get_settings().tro_ly_dir.strip()
    f = Path(d) / "thong-bao.json" if d else None
    try:
        j = json.loads(f.read_text(encoding="utf-8")) if f and f.is_file() else None
    except (OSError, ValueError):
        j = None
    ds = j.get("ds") if isinstance(j, dict) else None
    if not isinstance(ds, list):
        return {"ds": []}
    keep = ("id", "ai", "luc", "txt", "muc")
    return {"ds": [{k: x.get(k) for k in keep} for x in ds if isinstance(x, dict) and x.get("txt")][:50]}


# ---------------------------------------------------------------- Ava (mỗi người tự chọn, cả đội cùng thấy)
_GIA_TRI = re.compile(r"^#?[A-Za-z0-9]{1,24}$")
_KHOA_CO_BAN = {"gt", "da", "toc", "mtoc", "mat", "mt", "nen", "kieu", "p", "m"}


def _ava_sach(c: object) -> dict | None:
    """Chỉ nhận đúng dạng ava của bản gốc. Mọi giá trị là chữ/số ngắn (vd "#cfe2ff", "variant03") vì sẽ vẽ vào SVG."""
    if c is None:
        return None
    if not isinstance(c, dict) or len(json.dumps(c)) > 2000 or not set(c) <= _KHOA_CO_BAN:
        raise HTTPException(400, "Ava không đúng dạng")
    out: dict = {}
    for k, v in c.items():
        if k in ("p", "m"):
            if not isinstance(v, dict) or len(v) > 20:
                raise HTTPException(400, "Ava không đúng dạng")
            out[k] = {}
            for kk, vv in v.items():
                if not _GIA_TRI.match(str(kk)) or (vv is not None and not (isinstance(vv, str) and _GIA_TRI.match(vv))):
                    raise HTTPException(400, "Ava không đúng dạng")
                out[k][kk] = vv
        elif isinstance(v, str) and _GIA_TRI.match(v):
            out[k] = v
        else:
            raise HTTPException(400, "Ava không đúng dạng")
    return out


@router.get("/ava")
def ds_ava(db: Session = Depends(get_db), me: Me = Depends(khong_vai_rieng)):
    ten = {p.id: p.name for p in db.scalars(select(M.Staff).where(M.Staff.active.is_(True)))}
    return {ten[x.staff_id]: x.cfg for x in db.scalars(select(M.StaffAva)) if x.staff_id in ten}


class AvaIn(BaseModel):
    cfg: dict | None = None


@router.post("/ava")
def luu_ava(body: AvaIn, db: Session = Depends(get_db), me: Me = Depends(khong_vai_rieng), T: int = Depends(today)):
    c = _ava_sach(body.cfg)
    x = db.get(M.StaffAva, me.id)
    if c is None:
        if x:
            db.delete(x)
    else:
        db.merge(M.StaffAva(staff_id=me.id, cfg=c))
        db.add(M.AuditLog(at=dt.datetime.now(), day=n2d(T), actor=me.label, enrollment_code="", action="ava", detail="Đổi ava"))
    db.commit()
    return {"ok": True}
