import datetime as dt
import hashlib
import hmac
import math
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models as M
from .config import get_settings
from .db import get_db
from .deps import Me, current_staff, real_today, today
from .ngay import iso, n2d
from .security import hash_code, new_token, token_hash

router = APIRouter(prefix="/api/auth", tags=["Đăng nhập"])


class LoginIn(BaseModel):
    code: str


def _client(req: Request) -> str:
    return (req.client.host if req.client else "?")[:64]


def _ghi(db: Session, ai: str, viec: str, chu: str) -> None:
    db.add(M.AuditLog(at=dt.datetime.now(), day=n2d(real_today()), actor=ai, enrollment_code="", action=viec, detail=chu))


def _bao_khoa(st, sec: int):
    # Câu y bản gốc (renderLogin); Retry-After = số giây còn lại để màn đăng nhập đếm ngược từng giây.
    raise HTTPException(423, f"Nhập sai {st.login_max_fail} lần liền nên tạm khoá. Thử lại sau {sec // 60}:{sec % 60:02d}.",
                        headers={"Retry-After": str(sec)})


def _kiem_ma(body: LoginIn, key: str, db: Session, noi: str = "") -> tuple[M.Staff, M.LoginAttempt]:
    """Tìm người theo mã 6 số, đếm lần sai theo `key` và khoá tạm. Dùng chung cho web và khung Trợ lý."""
    st = get_settings()
    now = dt.datetime.now()
    att = db.get(M.LoginAttempt, key) or M.LoginAttempt(client=key, fails=0)
    if att.locked_until and att.locked_until > now:
        _bao_khoa(st, math.ceil((att.locked_until - now).total_seconds()))
    code = (body.code or "").strip()
    if not (len(code) == 6 and code.isdigit()):
        raise HTTPException(400, "Mã gồm đủ 6 số.")
    p = db.scalar(select(M.Staff).where(M.Staff.login_code_hash == hash_code(code), M.Staff.active.is_(True)))
    if not p:
        att.fails = (att.fails or 0) + 1
        msg = f"Mã không đúng. Còn {st.login_max_fail - att.fails} lần thử trước khi bị khoá {st.login_lock_minutes} phút."
        khoa = att.fails >= st.login_max_fail
        if khoa:
            att.fails, att.locked_until = 0, now + dt.timedelta(minutes=st.login_lock_minutes)
            _ghi(db, "Không rõ ai", "dang-nhap-xau", f"Nhập sai mã {st.login_max_fail} lần liền{noi}, khoá {st.login_lock_minutes} phút")
        db.merge(att)
        db.commit()
        if khoa:  # như bản gốc: lần sai cuối là khoá ngay, màn đăng nhập đếm ngược luôn
            _bao_khoa(st, st.login_lock_minutes * 60)
        raise HTTPException(401, msg)
    return p, att


@router.post("/login")
def login(body: LoginIn, req: Request, db: Session = Depends(get_db)):
    st = get_settings()
    now = dt.datetime.now()
    p, att = _kiem_ma(body, _client(req), db)
    if not (p.role or p.shift_role):
        raise HTTPException(403, f"Chào {p.name}. Bạn chưa được mở công cụ nào.")
    att.fails, att.locked_until = 0, None
    db.merge(att)
    tok = new_token()
    db.add(M.AuthSession(token_hash=token_hash(tok), staff_id=p.id, expires_at=now + dt.timedelta(hours=st.session_hours)))
    db.execute(M.AuthSession.__table__.delete().where(M.AuthSession.expires_at < now))
    _ghi(db, f"{p.name} · {p.id}", "dang-nhap", "Đăng nhập")
    db.commit()
    return {"token": tok, "user": {"id": p.id, "name": p.name, "role": p.role, "shiftRole": p.shift_role}}


TRO_LY_GIO = 2  # phiên app cấp cho máy chủ Trợ lý sống 2 giờ (Trợ lý tự xin lại khi hết)


class TroLyIn(BaseModel):
    staffId: str


def khoa_tro_ly() -> str | None:
    """Khoá chung với máy chủ Trợ lý (cùng máy): <thư mục data-private Trợ lý>/tro-ly/khoa-ho-so-app.txt. Không có file = tắt cửa này."""
    st = get_settings()
    p = Path(st.tro_ly_khoa_file) if st.tro_ly_khoa_file else (Path(st.tro_ly_dir).parent / "tro-ly" / "khoa-ho-so-app.txt" if st.tro_ly_dir else None)
    try:
        k = p.read_text(encoding="utf-8").strip() if p else ""
    except OSError:
        return None
    return k if len(k) >= 32 else None


def kiem_khoa_tro_ly(req: Request) -> None:
    """Chỉ cho máy chủ Trợ lý trên cùng máy, có đúng khoá chung. Không đúng ⇒ 403."""
    if _client(req) not in ("127.0.0.1", "::1"):
        raise HTTPException(403, "Không phải máy chủ Trợ lý")
    k, gui = khoa_tro_ly(), req.headers.get("x-tro-ly-khoa", "")
    if not k or not hmac.compare_digest(k.encode(), gui.encode()):
        raise HTTPException(403, "Không phải máy chủ Trợ lý")


@router.post("/tro-ly")
def login_tro_ly(body: TroLyIn, req: Request, db: Session = Depends(get_db)):
    """13/12 thầy chốt TẠO HỒ SƠ một bấm trong tiện ích: máy chủ Trợ lý (đã kiểm mã đăng nhập Trợ lý của người bấm)
    xin một phiên app cho ĐÚNG người đó, để hồ sơ ghi tên người tạo thật. Chỉ nhận khi có khoá chung; chỉ vai Sales / Quản lý."""
    kiem_khoa_tro_ly(req)
    p = db.get(M.Staff, (body.staffId or "").strip())
    if not p or not p.active or p.role not in ("sales", "ql"):
        raise HTTPException(403, "Người này không được tạo hồ sơ từ Trợ lý")
    now = dt.datetime.now()
    tok = new_token()
    db.add(M.AuthSession(token_hash=token_hash(tok), staff_id=p.id, expires_at=now + dt.timedelta(hours=TRO_LY_GIO)))  # phiên ngắn
    _ghi(db, f"{p.name} · {p.id}", "dang-nhap", "Đăng nhập qua Trợ lý (Tạo hồ sơ)")
    db.commit()
    return {"token": tok, "user": {"id": p.id, "name": p.name, "role": p.role}}


def _vai_tro_ly(p: M.Staff) -> str | None:
    """Vai ở khung Trợ lý. 19/12: Vận đơn, Kế toán chưa có khung Trợ lý (giao diện riêng đang làm), trừ khi được gán vai Trợ lý riêng."""
    return p.assistant_role or (p.role if p.role not in M.VAI_RIENG else None)


def _nguoi_tro_ly(p: M.Staff) -> dict:
    """Người + vai ở khung Trợ lý. `dau` đổi khi người đó được cấp mã mới, nên phiên Trợ lý cũ tự hết; không suy ra được mã."""
    return {"id": p.id, "ten": p.name, "vai": _vai_tro_ly(p),
            "dau": hmac.new(get_settings().secret_key.encode(), f"tro-ly:{p.id}:{p.login_code_hash}".encode(), hashlib.sha256).hexdigest()[:32]}


@router.post("/tro-ly/ma")
def kiem_ma_tro_ly(body: LoginIn, req: Request, db: Session = Depends(get_db)):
    """14/12 thầy "Dùng chung mã": khung Trợ lý không giữ mã nào, gửi mã người dùng vừa gõ sang đây để hỏi đó là ai.
    Không cấp phiên app. Đếm lần sai riêng, để gõ sai ở Trợ lý không khoá luôn web."""
    kiem_khoa_tro_ly(req)
    p, att = _kiem_ma(body, "tro-ly", db, " ở khung Trợ lý")
    if not _vai_tro_ly(p):
        raise HTTPException(403, f"Chào {p.name}. Bạn chưa được mở khung Trợ lý.")
    att.fails, att.locked_until = 0, None
    db.merge(att)
    _ghi(db, f"{p.name} · {p.id}", "dang-nhap", "Đăng nhập khung Trợ lý")
    db.commit()
    return _nguoi_tro_ly(p)


@router.get("/tro-ly/nhan-su")
def nhan_su_tro_ly(req: Request, db: Session = Depends(get_db)):
    """Người đang làm và được mở khung Trợ lý, để máy chủ Trợ lý kiểm phiên đã lưu. Không có mã."""
    kiem_khoa_tro_ly(req)
    ds = db.scalars(select(M.Staff).where(M.Staff.active.is_(True)).order_by(M.Staff.sort, M.Staff.id))
    return {"ds": [_nguoi_tro_ly(p) for p in ds if _vai_tro_ly(p)]}


@router.post("/logout")
def logout(req: Request, db: Session = Depends(get_db), me: Me = Depends(current_staff)):
    auth = req.headers.get("authorization", "")
    s = db.get(M.AuthSession, token_hash(auth.split(" ", 1)[1].strip()))
    if s:
        db.delete(s)
        _ghi(db, me.label, "dang-xuat", "Đăng xuất")
        db.commit()
    return {"ok": True}


@router.get("/me")
def whoami(me: Me = Depends(current_staff)):
    return {"id": me.id, "name": me.name, "role": me.role, "shiftRole": me.ca_role}


@router.get("/phien")
def phien(me: Me = Depends(current_staff), T: int = Depends(today)):
    """Phiên dùng chung cho mọi công cụ: ai đang đăng nhập (vai ở từng công cụ) và hôm nay."""
    return {
        "user": {"id": me.id, "name": me.name, "role": me.role, "shiftRole": me.ca_role},
        "today": iso(T), "realToday": iso(real_today()), "allowDateTravel": get_settings().allow_date_travel,
    }
