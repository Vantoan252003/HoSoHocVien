"""15/12 thầy: checklist của GV nằm trong Trợ lý. Máy chủ Trợ lý cần biết GIỜ NÀY ai đang trực, ai trực check trình độ.

Chỉ đọc. Nguồn: lịch đã gửi trên web Đăng ký ca; tuần nào web chưa đủ người gửi thì đọc file sheet Đăng ký ca tải về mỗi sáng.
Ngày vận hành tính từ 3 giờ sáng: ca 0–3h thuộc ngày hôm trước, đúng thứ tự cột của sheet và của web.
"""
from __future__ import annotations

import datetime as dt
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core import auth
from ..core import models as CM
from ..core.config import get_settings
from ..core.db import get_db
from ..core.deps import real_today
from . import models as M
from .luat import SLOTS, key, thu_hai

VAO_SOM_TOI_DA = 6  # thầy 16/12: vào ca sớm tối đa 6 tiếng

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
    # 16/12: tuần đã chốt thì đọc `sel` (lịch chính thức, gồm giờ quản lý duyệt đổi và tăng ca, đúng như lưới cả đội và phân check);
    # tuần chưa chốt thì `sel` còn là nháp, đọc lần gửi gần nhất `sel_gui`.
    wk = db.get(M.CaWeek, tuan)
    chot = bool(wk and wk.locked_at)
    regs = [(r, r.sel if chot else r.sel_gui) for r in db.scalars(select(M.CaReg).where(M.CaReg.week == tuan))]
    regs = [(r, s) for r, s in regs if s]
    ten = {p.id: p.name for p in gvs}
    if len(regs) >= IT_NHAT:
        lam = {ten[r.staff_id]: {x["h"] for i, x in enumerate(SLOTS) if key(thu, i) in set(s)} for r, s in regs if r.staff_id in ten}
        ck = {SLOTS[c.k % 100]["h"]: ten.get(c.staff_id, "") for c in db.scalars(select(M.CaCheck).where(M.CaCheck.week == tuan)) if c.k // 100 == thu}
        return lam, ck, "web"
    s = _sheet({p.name: p.short_name for p in gvs if p.short_name})
    if not s:
        return {}, {}, "trong"
    x = s[0].get((ngay - s[1]).days) or {"gv": {}, "ck": {}}
    return {n: set(h) for n, h in x["gv"].items()}, x["ck"], "sheet " + s[2]


def _quang(g: set[int]) -> list[tuple[int, int]]:
    """Các quãng làm liền mạch [a, b] (giờ của ngày vận hành, 24–26 = 0–2h sáng hôm sau)."""
    ra, hs = [], sorted(g)
    for h in hs:
        if ra and ra[-1][1] == h - 1:
            ra[-1][1] = h
        else:
            ra.append([h, h])
    return [(a, b) for a, b in ra]


def ca_luc(lam: dict[str, set[int]], ck: dict[int, str], luc: dt.datetime) -> list[dict]:
    """Ai đang trực lúc `luc`, kèm giờ bắt đầu và hết quãng làm liền mạch."""
    return ca_ngay(lam, ck, luc)[0]


def ca_ngay(lam: dict[str, set[int]], ck: dict[int, str], luc: dt.datetime) -> tuple[list[dict], list[dict]]:
    """(đang trực lúc `luc`, các quãng còn lại trong ngày vận hành bắt đầu sau `luc`). 16/12: Trợ lý cần ca sắp tới để đếm ngược vào ca."""
    ngay = (luc - dt.timedelta(hours=3)).date()
    goc = dt.datetime.combine(ngay, dt.time())
    so = luc.hour + (24 if luc.date() > ngay else 0)  # 0–2h sáng = giờ 24–26 của ngày vận hành
    dang, sap = [], []
    for ten, gio in lam.items():
        for a, b in _quang({h + 24 if h < 3 else h for h in gio}):
            x = {"ten": ten, "tu": (goc + dt.timedelta(hours=a)).isoformat(), "den": (goc + dt.timedelta(hours=b + 1)).isoformat()}
            if a <= so <= b:
                dang.append({**x, "check": ck.get(luc.hour) == ten})
            elif a > so:
                sap.append({**x, "check": ck.get(a % 24) == ten})
    sap.sort(key=lambda x: (x["tu"], x["ten"]))
    return dang, sap


KE_NGAY = 14  # thầy 16/12 14:27: "ông luon cho đếm ngược tới thời điểm vào ca tiếp tới"; tìm hôm nay và 14 ngày vận hành sau


def ca_ke(db: Session, gvs: list[CM.Staff], luc: dt.datetime, so_ngay: int = KE_NGAY) -> list[dict]:
    """Mỗi GV một ca kế tiếp: quãng làm liền mạch đầu tiên BẮT ĐẦU sau giờ hiện tại (giờ đang làm dở không tính), từ hôm nay tới
    hết `so_ngay` ngày vận hành sau. Mỗi ngày đọc cùng nguồn như ca trực (web nếu tuần đủ người gửi, không thì sheet buổi sáng);
    tuần chưa chốt thì là lần gửi gần nhất, còn đổi được; ngày nào đọc hỏng thì bỏ qua ngày đó. Không có ca thì GV không có dòng.
    Trả id, ten, tu, den (SỞ GIÁO DỤC xin 16/12; Trợ lý chỉ đưa GV dòng của chính người đó)."""
    ids = {p.name: p.id for p in gvs}
    con, ra = set(ids), []
    hom_nay = (luc - dt.timedelta(hours=3)).date()
    for i in range(so_ngay + 1):
        ngay = hom_nay + dt.timedelta(days=i)
        try:
            lam, _, _ = gio_lam(db, ngay, gvs)
        except Exception:  # noqa: BLE001 — một ngày đọc hỏng (vd file sheet lỗi) không làm mất cả danh sách
            continue
        moc = luc if i == 0 else dt.datetime.combine(ngay, dt.time(3))  # 3 giờ sáng = đầu ngày vận hành, chưa có ca nào
        for x in ca_ngay(lam, {}, moc)[1]:
            if x["ten"] in con:
                con.discard(x["ten"])
                ra.append({"id": ids[x["ten"]], "ten": x["ten"], "tu": x["tu"], "den": x["den"]})
        if not con:
            break
    return sorted(ra, key=lambda x: (x["tu"], x["id"]))


def tra_ca_truc(db: Session, luc: dt.datetime) -> dict:
    gvs = list(db.scalars(select(CM.Staff).where(CM.Staff.shift_role == "gv", CM.Staff.active.is_(True))))
    lam, ck, nguon = gio_lam(db, (luc - dt.timedelta(hours=3)).date(), gvs)
    ids = {p.name: p.id for p in gvs}
    duoc = set(db.scalars(select(M.CaQuyen.staff_id).where(M.CaQuyen.task == "check", M.CaQuyen.on.is_(True))))
    dang, sap = ca_ngay(lam, ck, luc)
    goi = lambda ds: [{"id": ids[x["ten"]], **x, "quyenCheck": ids[x["ten"]] in duoc} for x in ds if x["ten"] in ids]  # noqa: E731
    ke = [{**x, "quyenCheck": x["id"] in duoc} for x in ca_ke(db, gvs, luc)]
    return {"nguon": nguon, "luc": luc.isoformat(timespec="seconds"), "ds": goi(dang), "sap": goi(sap), "ke": ke}


@router.get("/ca-truc")
def ca_truc(req: Request, db: Session = Depends(get_db)):
    auth.kiem_khoa_tro_ly(req)
    return tra_ca_truc(db, dt.datetime.now())


# ---------------------------------------------------------------- 16/12 vào ca sớm (thầy): hơn 45 phút thì xin thêm giờ, quản lý duyệt
# bằng luồng "Yêu cầu đổi giờ" có sẵn (BÍ THƯ chốt). Trợ lý gửi thay GV đã đăng nhập Trợ lý; yêu cầu ghi nguồn "tro-ly".
class XinThemGioIn(BaseModel):
    sid: str
    tu: str  # lúc GV bấm
    den: str  # giờ vào ca
    ly: str = ""


def _gv(db: Session, sid: str) -> CM.Staff:
    p = db.get(CM.Staff, (sid or "").strip())
    if not p or not p.active or p.shift_role != "gv":
        raise HTTPException(404, "Không thấy GV này trong Đăng ký ca.")
    return p


def _gio(s: str) -> dt.datetime:
    try:
        return dt.datetime.fromisoformat(s.strip()).replace(tzinfo=None)
    except ValueError:
        raise HTTPException(400, "Giờ không đúng dạng.")


def o_them(tu: dt.datetime, den: dt.datetime) -> tuple[dt.date, list[int], dt.datetime, dt.datetime]:
    """(tuần, các ô giờ thêm, giờ bắt đầu, giờ vào ca) đã làm tròn. Đăng ký ca tính theo ô 1 tiếng tròn.
    Thầy 16/12: "tính tròn dưới tròn trên theo mốc :30": lúc bấm phút từ 30 trở lên thì tròn lên giờ sau, dưới 30 thì tròn xuống
    (12:20 → 12:00, 12:30 và 12:50 → 13:00). Giờ vào ca làm tròn lên. Chỉ lấy ô liền trước giờ vào ca, cùng ngày vận hành."""
    den = den.replace(minute=0, second=0, microsecond=0) + (dt.timedelta(hours=1) if den.minute or den.second else dt.timedelta())
    tu = tu.replace(minute=0, second=0, microsecond=0) + (dt.timedelta(hours=1) if tu.minute >= 30 else dt.timedelta())
    if den - tu > dt.timedelta(hours=VAO_SOM_TOI_DA):
        raise HTTPException(400, f"Vào ca sớm tối đa {VAO_SOM_TOI_DA} tiếng.")
    ngay = (den - dt.timedelta(hours=3, minutes=1)).date()  # ngày vận hành của giờ ngay trước giờ vào ca
    o, h = [], den - dt.timedelta(hours=1)
    while h >= tu:
        si = next((i for i, x in enumerate(SLOTS) if x["h"] == h.hour), None)
        if si is None or (h - dt.timedelta(hours=3)).date() != ngay:
            break
        o.append(key(ngay.weekday(), si))
        h -= dt.timedelta(hours=1)
    if not o:
        raise HTTPException(400, "Không có giờ đăng ký nào trước giờ vào ca để xin thêm.")
    return thu_hai(ngay), sorted(o), h + dt.timedelta(hours=1), den


@router.post("/xin-them-gio")
def xin_them_gio(body: XinThemGioIn, req: Request, db: Session = Depends(get_db)):
    auth.kiem_khoa_tro_ly(req)
    from .api import ghi, khoa  # api.py nạp sau ca_truc trong main
    p = _gv(db, body.sid)
    tu, den = _gio(body.tu), _gio(body.den)
    if den <= tu:
        raise HTTPException(400, "Giờ vào ca phải sau lúc bắt đầu.")
    w, them, tu_r, den_r = o_them(tu, den)
    if not khoa(db, w):
        raise HTTPException(409, "Lịch tuần này chưa chốt, chưa xin thêm giờ được.")
    r = db.get(M.CaReg, (w, p.id))
    if not r or not r.sel:
        raise HTTPException(409, "Lịch đã chốt chưa có ca nào của GV này trong tuần.")
    co = set(r.sel)
    gio_vao = den_r.hour
    si_vao = next((i for i, x in enumerate(SLOTS) if x["h"] == gio_vao), None)
    if si_vao is None or key(((den_r - dt.timedelta(hours=3)).date()).weekday(), si_vao) not in co:
        raise HTTPException(409, f"Lịch đã chốt không có ca bắt đầu lúc {den_r:%H:%M}.")
    if r.yc:
        raise HTTPException(409, "Đang có một yêu cầu đổi giờ chờ Quản lý duyệt.")
    them = [k for k in them if k not in co]
    if not them:
        raise HTTPException(409, "Các giờ này đã có trong lịch.")
    ly = body.ly.strip()
    r.yc = {"them": them, "bo": [], "ly": ("Vào ca sớm: " + ly if ly else "Vào ca sớm")[:300], "at": dt.datetime.now().isoformat(timespec="minutes"),
            "nguon": "tro-ly", "tu": tu_r.isoformat(), "den": den_r.isoformat()}
    r.yc_kq = None
    ghi(db, real_today(), f"{p.name} · {p.id}", f"Xin thêm giờ vào ca sớm qua Trợ lý: {tu_r:%H:%M}–{den_r:%H:%M} ({len(them)}h)")
    db.commit()
    return {"ok": True, "tu": tu_r.isoformat(), "den": den_r.isoformat()}


@router.get("/them-gio")
def them_gio(req: Request, sid: str = Query(...), db: Session = Depends(get_db)):
    """Yêu cầu đổi giờ của GV ở tuần đang chạy: yc còn chờ, hoặc kq lần quyết gần nhất {tt, ai, ly}. nguon "tro-ly" = vào ca sớm."""
    auth.kiem_khoa_tro_ly(req)
    p = _gv(db, sid)
    w = thu_hai((dt.datetime.now() - dt.timedelta(hours=3)).date())
    r = db.get(M.CaReg, (w, p.id))
    kq = r.yc_kq if r and r.yc_kq else None
    return {"yc": r.yc if r and r.yc else None, "kq": {"ly": "", **kq} if kq else None}

