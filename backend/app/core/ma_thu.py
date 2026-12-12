"""Ô "Bản thử: mã của từng người" ở màn đăng nhập Hồ sơ và Đăng ký ca (như renderLogin của bản gốc).

Máy chỉ giữ mã ở dạng băm, nên mã gốc lấy từ file ma-dang-nhap.txt (scripts/import_html.py tạo lúc nạp dữ liệu,
mỗi dòng: "NS01  Tên  123456"). Chỉ hiện người còn làm và mã còn khớp mã đang dùng (ai đã được cấp mã mới thì không hiện).
Chỉ chạy khi HIEN_MA_THU=true (bản thử) và chỉ trả lời máy này (127.0.0.1); bản thật trả 404 như không có đường này.
"""
from __future__ import annotations

import re

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models as M
from .config import get_settings
from .db import get_db
from .security import hash_code

router = APIRouter(prefix="/api/auth", tags=["Đăng nhập"])

DONG = re.compile(r"^\s*(\S+)\s+(.+?)\s+(\d{6})\s*$")
MAY_NAY = {"127.0.0.1", "::1", "localhost", "testclient"}


def doc_file(chu: str) -> dict[str, str]:
    """Mã nhân sự → mã 6 số, đọc từ nội dung file ma-dang-nhap.txt (bỏ dòng đầu và dòng không đúng mẫu)."""
    out = {}
    for line in chu.splitlines():
        m = DONG.match(line)
        if m:
            out[m.group(1)] = m.group(3)
    return out


@router.get("/ma-thu")
def ma_thu(req: Request, db: Session = Depends(get_db)):
    st = get_settings()
    if not st.hien_ma_thu or (req.client.host if req.client else "") not in MAY_NAY:
        raise HTTPException(404, "Not Found")
    try:
        ma = doc_file(st.ma_thu_path.read_text(encoding="utf-8"))
    except OSError:
        return {"ds": []}
    ds = []
    for s in db.scalars(select(M.Staff).where(M.Staff.active.is_(True)).order_by(M.Staff.sort, M.Staff.id)):
        c = ma.get(s.id)
        if c and hash_code(c) == s.login_code_hash:
            ds.append({"ten": s.name, "vai": s.role, "vaiCa": s.shift_role, "ma": c})
    return {"ds": ds}
