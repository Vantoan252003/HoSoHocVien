"""15/12 thầy: checklist của GV nằm trong Trợ lý. Máy chủ Trợ lý cần biết GIỜ NÀY ai đang trực, ai trực check trình độ.

Chỉ đọc. Nguồn: lịch đã gửi trên web Đăng ký ca; tuần nào web chưa đủ người gửi thì đọc file sheet Đăng ký ca tải về mỗi sáng.
Ngày vận hành tính từ 3 giờ sáng: ca 0–3h thuộc ngày hôm trước, đúng thứ tự cột của sheet và của web.
"""
from __future__ import annotations

import datetime as dt
from pathlib import Path

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core import auth
from ..core import models as CM
from ..core.config import get_settings
from ..core.db import get_db
from . import models as M
from .luat import SLOTS, key, thu_hai

router = APIRouter(prefix="/api/tro-ly", tags=["Đăng ký ca"])
IT_NHAT = 3  # web có ít nhất chừng này người gửi lịch thì tuần đó lấy theo web
_nho: dict = {}  # file sheet đã đọc: {duong, sua, lich, dau}


def _sheet(ngan: dict[str, str]) -> tuple[dict, dt.date, str] | None:
    d = get_settings().tro_ly_dir.strip()
    fs = sorted(Path(d, "sheet-tai-ve").glob("DANG-KY-CA_*.xlsx")) if d else []
    if not fs:
        return None
    f = fs[-1]
    k = (str(f), f.stat().st_mtime)
    if _nho.get("k") != k:
        from scripts.nap_ca import NGAY_DAU_D, doc_ca  # nặng, chỉ nạp khi cần
        _nho.update(k=k, lich=doc_ca(str(f), ngan)["lich"], dau=NGAY_DAU_D)
    return _nho["lich"], _nho["dau"], f.stem[-12:]


def gio_lam(db: Session, ngay: dt.date, gvs: list[CM.Staff]) -> tuple[dict[str, set[int]], dict[int, str], str]:
    """(GV → các giờ làm, giờ → GV trực check, nguồn) của một ngày vận hành."""
    tuan, thu = thu_hai(ngay), ngay.weekday()
    regs = [r for r in db.scalars(select(M.CaReg).where(M.CaReg.week == tuan)) if r.sel_gui]
    ten = {p.id: p.name for p in gvs}
    if len(regs) >= IT_NHAT:
        lam = {ten[r.staff_id]: {s["h"] for i, s in enumerate(SLOTS) if key(thu, i) in set(r.sel_gui)} for r in regs if r.staff_id in ten}
        ck = {SLOTS[c.k % 100]["h"]: ten.get(c.staff_id, "") for c in db.scalars(select(M.CaCheck).where(M.CaCheck.week == tuan)) if c.k // 100 == thu}
        return lam, ck, "web"
    s = _sheet({p.name: p.short_name for p in gvs if p.short_name})
    if not s:
        return {}, {}, "trong"
    x = s[0].get((ngay - s[1]).days) or {"gv": {}, "ck": {}}
    return {n: set(h) for n, h in x["gv"].items()}, x["ck"], "sheet " + s[2]


def ca_luc(lam: dict[str, set[int]], ck: dict[int, str], luc: dt.datetime) -> list[dict]:
    """Ai đang trực lúc `luc`, kèm giờ bắt đầu và hết quãng làm liền mạch."""
    ngay = (luc - dt.timedelta(hours=3)).date()
    goc = dt.datetime.combine(ngay, dt.time())
    so = luc.hour + (24 if luc.date() > ngay else 0)  # 0–2h sáng = giờ 24–26 của ngày vận hành
    ra = []
    for ten, gio in lam.items():
        g = {h + 24 if h < 3 else h for h in gio}
        if so not in g:
            continue
        a = b = so
        while a - 1 in g:
            a -= 1
        while b + 1 in g:
            b += 1
        ra.append({"ten": ten, "tu": (goc + dt.timedelta(hours=a)).isoformat(), "den": (goc + dt.timedelta(hours=b + 1)).isoformat(),
                   "check": ck.get(luc.hour) == ten})
    return ra


@router.get("/ca-truc")
def ca_truc(req: Request, db: Session = Depends(get_db)):
    auth.kiem_khoa_tro_ly(req)
    gvs = list(db.scalars(select(CM.Staff).where(CM.Staff.shift_role == "gv", CM.Staff.active.is_(True))))
    luc = dt.datetime.now()
    lam, ck, nguon = gio_lam(db, (luc - dt.timedelta(hours=3)).date(), gvs)
    ids = {p.name: p.id for p in gvs}
    duoc = set(db.scalars(select(M.CaQuyen.staff_id).where(M.CaQuyen.task == "check", M.CaQuyen.on.is_(True))))
    return {"nguon": nguon, "luc": luc.isoformat(timespec="seconds"), "ds": [{"id": ids[x["ten"]], **x, "quyenCheck": ids[x["ten"]] in duoc} for x in ca_luc(lam, ck, luc) if x["ten"] in ids]}
