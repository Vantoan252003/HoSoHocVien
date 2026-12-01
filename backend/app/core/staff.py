"""API dùng chung: nhân sự & mã đăng nhập, dải thông báo. Một bảng nhân sự, một mã, dùng cho mọi công cụ."""
import datetime as dt
import json
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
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


@router.get("/thong-bao")
def thong_bao(me: Me = Depends(current_staff)):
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
