"""API các tab còn lại của Đăng ký ca: Lịch làm (ghi chú), Kết quả (số sheet + sổ cái), Vi phạm, Cấp bậc.

Phần tính lương, ghi nhận tuần, cấp bậc chạy ở giao diện, chép nguyên mã bản gốc (frontend/src/dang-ky-ca/goc/may.js).
Máy chủ chỉ giữ dữ liệu và lọc theo vai:
  - GV: chỉ sổ cái của mình, vi phạm của mình (không có người phát hiện), cấp bậc của mình,
        cộng khoản thưởng phát hiện vi phạm của mình (máy chủ tính sẵn, không lộ vi phạm của người khác).
  - Quản lý: thấy hết, kể cả ghi chú đã xoá.
Ngày gửi cho giao diện tính bằng số ngày kể từ 02/11/2026 (ngày 0 của sheet), như bản gốc.
"""
from __future__ import annotations

import datetime as dt
import re

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core import models as CM
from ..core.db import get_db
from ..core.deps import Me, today
from ..core.ngay import n2d
from . import models as M
from .api import ds_gv, ghi, ql_ca, nguoi_ca

router = APIRouter(prefix="/api/ca", tags=["Đăng ký ca"])
NGAY_DAU = dt.date(2026, 11, 2)  # ngày 0 = thứ Hai 02/11/2026 (NGAY_DAU của bản gốc)

# ---- Nội quy (bản dự thảo 2026, Phần C), chép từ bản gốc ----
MUC = {"nhe": ("Nhẹ", 50000, False), "tb": ("Trung bình", 100000, False), "ng": ("Nghiêm trọng", 100000, True)}
NOI_QUY = {
    "a1": ("nhe", "Sai nhân xưng"), "a2": ("nhe", "Tin nhắn diễn đạt cẩu thả, khó hiểu, thiếu chuyên nghiệp"),
    "a3": ("nhe", "Dùng từ vùng miền ít phổ biến, tiếng lóng"), "b1": ("tb", "Xử lý tin nhắn sai thứ tự từ dưới lên"),
    "b2": ("tb", "Cố tình bỏ qua tin nhắn đơn giản, việc WU thấp"), "b3": ("tb", "Tự ý chuyển giao case hoặc từ chối case hợp lệ"),
    "b4": ("tb", "Sửa bài sơ sài, bỏ qua lỗi trọng tâm"), "b5": ("tb", "Gửi tài liệu / bảo lưu sai quy trình"),
    "c1": ("ng", "Tự ý bỏ ca khi chưa được quản lý duyệt"), "c2": ("ng", "Quên đánh dấu “Chưa đọc” làm tin trôi, không báo"),
    "c3": ("ng", "Lời lẽ thô lỗ, thiếu tôn trọng khách hàng"), "c4": ("ng", "Cấp quyền Editor cho học viên khi gửi tài liệu"),
    "c5": ("ng", "Tự ý thêm, xoá, đổi tag học viên trên Pancake"), "c6": ("ng", "Tự ý block học viên"),
}
CAP_DS = ("Trainee", "Junior", "Senior")


def i_cua(d: dt.date) -> int:
    return (d - NGAY_DAU).days


def ngay_i(i: int) -> dt.date:
    return NGAY_DAU + dt.timedelta(days=i)


def ms(t: dt.datetime | None) -> int | None:
    return None if t is None else int(t.timestamp() * 1000)


def ms_ngay(d: dt.date) -> int:
    """Một ngày (không giờ) → ms lúc 0 giờ UTC, đúng cách trang (bản gốc) tính ngày: ngayI() và ngayTxt() đều theo UTC.
    Dùng 0 giờ giờ máy thì ở Việt Nam lùi về 17 giờ hôm trước theo UTC, trang hiện sớm một ngày."""
    return int(dt.datetime(d.year, d.month, d.day, tzinfo=dt.timezone.utc).timestamp() * 1000)


def tien(x: float) -> str:
    return f"{round(x):,}".replace(",", ".") + "đ"


def dm(d: dt.date) -> str:
    return d.strftime("%d/%m")


def cong_thang(d: dt.date, m: int) -> dt.date:
    """Như setUTCMonth của JS: ngày tràn sang tháng sau (30/11 + 3 tháng = 02/03)."""
    y, mm = divmod(d.month - 1 + m, 12)
    return dt.date(d.year + y, mm + 1, 1) + dt.timedelta(days=d.day - 1)


def xu_ly(ds: list[M.CaViPham]) -> list[tuple[M.CaViPham, int, str]]:
    """xuLyGV của bản gốc: mức xử lý theo lịch sử. Cùng mức đã nhắc → phạt; Nghiêm trọng → phạt ngay;
    3 tháng không vi phạm kể từ lần gần nhất → tính lại từ đầu."""
    ra, da_nhac, truoc = [], set(), None
    for x in sorted((x for x in ds if not x.go), key=lambda x: (x.ngay, x.id or 10**12)):
        if truoc and x.ngay >= cong_thang(truoc, 3):
            da_nhac = set()
        truoc = x.ngay
        muc = NOI_QUY.get(x.ma, ("nhe", x.ma))[0]
        ten, phat, ngay_lap_tuc = MUC[muc]
        if ngay_lap_tuc:
            t, lan = phat, f"mức {ten}"
        elif muc in da_nhac:
            t, lan = phat, f"tái phạm mức {ten}"
        else:
            t, lan = 0, f"lần đầu mức {ten}, nhắc nhở"
        da_nhac.add(muc)
        ra.append((x, t, lan))
    return ra


def vp_json(x: M.CaViPham, ten: str, day_du: bool) -> dict:
    o = {"id": x.id, "gv": ten, "ma": x.ma, "ngay": i_cua(x.ngay), "ghi": x.ghi or ""}
    if day_du:
        o |= {"ph": x.ph or "", "ai": x.ai, "luc": x.luc.strftime("%H:%M") if x.luc else "", "go": x.go}
    return o


# ---------------------------------------------------------------- đọc
@router.get("/du-lieu")
def du_lieu(db: Session = Depends(get_db), me: Me = Depends(nguoi_ca), T: int = Depends(today)):
    gvs = ds_gv(db)
    ten = {p.id: p.name for p in gvs}
    ql = me.ca_role == "ql"
    ds_ql = [p.name for p in db.scalars(select(CM.Staff).where(CM.Staff.shift_role == "ql", CM.Staff.active.is_(True)).order_by(CM.Staff.sort))]
    ca = db.get(M.CaNguon, "ca-that")
    sc = db.get(M.CaNguon, "so-cai")
    so_cai = None
    if sc:
        so_cai = dict(sc.data)
        if not ql:
            so_cai["gv"] = {me.name: so_cai.get("gv", {}).get(me.name, [])}
            so_cai.pop("lichSu", None)
    vp_all = list(db.scalars(select(M.CaViPham).order_by(M.CaViPham.id)))
    if ql:
        vp = [vp_json(x, ten.get(x.staff_id, x.staff_id), True) for x in vp_all if x.staff_id in ten]
        phat = []
    else:
        vp = [vp_json(x, me.name, False) for x in vp_all if x.staff_id == me.id and not x.go]
        phat = []
        for sid in ten:
            if sid == me.id:
                continue
            for x, t, _ in xu_ly([v for v in vp_all if v.staff_id == sid]):
                if t > 0 and x.ph == me.name:
                    phat.append({"id": x.id, "ngay": i_cua(x.ngay), "ma": x.ma, "tien": t})
    cb_ds: dict[str, list] = {}
    for x in db.scalars(select(M.CaCapBac).order_by(M.CaCapBac.id)):
        n = ten.get(x.staff_id)
        if n and (ql or x.staff_id == me.id):
            cb_ds.setdefault(n, []).append({"cap": x.cap, "tu": x.tu, "ai": x.ai, "luc": ms(x.luc), "ngay": ms_ngay(x.ngay), "ly": x.ly})
    cb_quy = {}
    if ql:
        for x in db.scalars(select(M.CaCapBacQuy)):
            cb_quy[x.k] = {"ai": x.ai, "luc": ms(x.luc), "ngay": ms_ngay(x.ngay), "tom": x.tom, "ds": x.ds}
    gc = []
    for x in db.scalars(select(M.CaGhiChu).order_by(M.CaGhiChu.id)):
        if x.xoa_luc and not ql:
            continue
        gc.append({"id": str(x.id), "i": i_cua(x.ngay), "h": x.h, "n": x.n, "ai": x.ai, "txt": x.txt, "luc": ms(x.luc),
                   "xoa": {"ai": x.xoa_ai, "luc": ms(x.xoa_luc)} if x.xoa_luc else None})
    return {
        "gvs": [{"id": p.id, "ten": p.name, "goi": p.short_name} for p in gvs], "ql": ds_ql, "homNayThat": i_cua(n2d(T)),
        "caThat": ca.data if ca else None, "soCai": so_cai,
        "vp": vp, "phat": phat, "cb": {"ds": cb_ds, "quy": cb_quy}, "gc": gc,
    }


# ---------------------------------------------------------------- vi phạm (quản lý)
def gv_theo_ten(db: Session, n: str) -> CM.Staff:
    p = db.scalar(select(CM.Staff).where(CM.Staff.name == n, CM.Staff.shift_role == "gv"))
    if not p:
        raise HTTPException(400, "Không thấy giáo viên này")
    return p


class VpIn(BaseModel):
    gv: str
    ma: str
    ngay: int  # số ngày kể từ 02/11/2026
    ghi: str = ""
    ph: str = ""


@router.post("/vi-pham")
def them_vp(body: VpIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    p = gv_theo_ten(db, body.gv)
    if body.ma not in NOI_QUY:
        raise HTTPException(400, "Không có điều khoản này")
    d = ngay_i(body.ngay)
    if body.ngay < 0 or d > n2d(T):
        raise HTTPException(400, "Ngày vi phạm không hợp lệ")
    x = M.CaViPham(staff_id=p.id, ma=body.ma, ngay=d, ghi=body.ghi.strip()[:160], ph=body.ph.strip()[:60], ai=me.name, luc=dt.datetime.now())
    db.add(x)
    db.flush()
    t, lan = next((t, lan) for v, t, lan in xu_ly(list(db.scalars(select(M.CaViPham).where(M.CaViPham.staff_id == p.id)))) if v.id == x.id)
    che = "Trừ " + tien(t) if t > 0 else "Nhắc nhở"
    ghi(db, T, me.label, f'Ghi vi phạm "{NOI_QUY[body.ma][1]}" cho {p.name} ngày {dm(d)} · {lan} · {che}')
    db.commit()
    return {"ok": True, "tien": t, "lan": lan}


class GoIn(BaseModel):
    id: int


@router.post("/vi-pham/go")
def go_vp(body: GoIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    x = db.get(M.CaViPham, body.id)
    if not x:
        raise HTTPException(404, "Không thấy vi phạm này")
    if not x.go:
        p = db.get(CM.Staff, x.staff_id)
        x.go, x.go_luc = me.name, dt.datetime.now()
        ghi(db, T, me.label, f'Gỡ vi phạm "{NOI_QUY.get(x.ma, ("", x.ma))[1]}" của {p.name if p else x.staff_id} ngày {dm(x.ngay)}', True)
        db.commit()
    return {"ok": True}


# ---------------------------------------------------------------- cấp bậc (quản lý)
THANG = re.compile(r"^20\d\d-(0[1-9]|1[0-2])$")
QUY = re.compile(r"^20\d\d-[1-4]$")


def thang_txt(k: str) -> str:
    return k[5:] + "/" + k[:4]


def quy_txt(k: str) -> str:
    n, q = k.split("-")
    return f"Quý {q}/{n}"


def cap_tai(db: Session, sid: str, thang: str) -> str | None:
    ls = [x for x in db.scalars(select(M.CaCapBac).where(M.CaCapBac.staff_id == sid)) if x.tu <= thang]
    ls.sort(key=lambda x: (x.tu, x.luc, x.id))
    return ls[-1].cap if ls else None


class CbChotIn(BaseModel):
    loai: str  # dau = xếp lần đầu, quy = xếp quý
    k: str = ""  # quý (loai = quy)
    tu: str  # tháng bắt đầu tính
    chon: dict[str, str] = Field(default_factory=dict)  # {tên GV: cấp bậc}
    ngay: int | None = None  # ngày xếp (ms), nút "Thử: tới kỳ xếp quý" của bản gốc đặt ngày thử


def ngay_xep(v: int | None, T: int) -> dt.date:
    if v is None:
        return n2d(T)
    try:
        return dt.datetime.fromtimestamp(v / 1000, dt.timezone.utc).date()  # trang gửi 0 giờ UTC của ngày (ngayI)
    except (OverflowError, OSError, ValueError):
        raise HTTPException(400, "Ngày không hợp lệ")


@router.post("/cap-bac/chot")
def chot_cb(body: CbChotIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    if body.loai not in ("dau", "quy") or not THANG.match(body.tu) or (body.loai == "quy" and not QUY.match(body.k)):
        raise HTTPException(400, "Không chốt được")
    if body.loai == "quy" and db.get(M.CaCapBacQuy, body.k):
        raise HTTPException(409, f"{quy_txt(body.k)} đã chốt rồi")
    gvs = ds_gv(db)
    cu = {p.name: cap_tai(db, p.id, body.tu) for p in gvs}
    chon = {p.name: body.chon.get(p.name) or (cu[p.name] if body.loai == "quy" else None) for p in gvs}
    if any(c not in CAP_DS for c in chon.values()):
        raise HTTPException(400, "Còn GV chưa chọn cấp bậc")
    nay = ngay_xep(body.ngay, T)
    ly = "Xếp lần đầu" if body.loai == "dau" else "Xếp " + quy_txt(body.k)
    doi = [p for p in gvs if chon[p.name] != cu[p.name]]
    for p in doi:
        db.add(M.CaCapBac(staff_id=p.id, cap=chon[p.name], tu=body.tu, ai=me.name, luc=dt.datetime.now(), ngay=nay, ly=ly))
    idx = CAP_DS.index
    len_ = sum(1 for p in doi if cu[p.name] and idx(chon[p.name]) > idx(cu[p.name]))
    xuong = sum(1 for p in doi if cu[p.name] and idx(chon[p.name]) < idx(cu[p.name]))
    if body.loai == "dau":
        tom = f"xếp {len(doi)} GV"
    else:
        tom = " · ".join(x for x in (len_ and f"{len_} thăng", xuong and f"{xuong} hạ", f"{len(gvs) - len_ - xuong} giữ nguyên") if x)
        db.add(M.CaCapBacQuy(k=body.k, ai=me.name, luc=dt.datetime.now(), ngay=nay, tom=tom,
                             ds={p.name: {"cu": cu[p.name], "moi": chon[p.name]} for p in gvs}))
    tieu = "Xếp cấp bậc lần đầu" if body.loai == "dau" else "Xếp cấp bậc " + quy_txt(body.k)
    ghi(db, T, me.label, f"{tieu}: {tom}, tính từ {thang_txt(body.tu)}")
    db.commit()
    return {"ok": True}


class CbSuaIn(BaseModel):
    gv: str
    cap: str
    tu: str
    ly: str
    ngay: int | None = None


@router.post("/cap-bac/sua")
def sua_cb(body: CbSuaIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    p = gv_theo_ten(db, body.gv)
    ly = body.ly.strip()[:120]
    if body.cap not in CAP_DS or not THANG.match(body.tu) or not ly:
        raise HTTPException(400, "Chọn cấp bậc, tháng và ghi lý do")
    db.add(M.CaCapBac(staff_id=p.id, cap=body.cap, tu=body.tu, ai=me.name, luc=dt.datetime.now(), ngay=ngay_xep(body.ngay, T), ly=ly))
    ghi(db, T, me.label, f"Đổi cấp bậc {p.name}: {body.cap} từ {thang_txt(body.tu)} ({ly})")
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------- ghi chú Lịch cả đội (mọi người)
class GcIn(BaseModel):
    i: int
    h: int | None = None
    n: str | None = None
    txt: str


@router.post("/ghi-chu")
def them_gc(body: GcIn, db: Session = Depends(get_db), me: Me = Depends(nguoi_ca)):
    txt = body.txt.strip()[:500]
    if not txt or not -400 <= body.i <= 4000 or (body.h is not None and not 0 <= body.h <= 23):
        raise HTTPException(400, "Ghi chú trống")
    if (body.h is None) != (body.n is None) or (body.n and not db.scalar(select(CM.Staff.id).where(CM.Staff.name == body.n))):
        raise HTTPException(400, "Không ghi được")
    x = M.CaGhiChu(ngay=ngay_i(body.i), h=body.h, n=body.n, ai=me.name, txt=txt, luc=dt.datetime.now())
    db.add(x)
    db.commit()
    return {"ok": True, "id": str(x.id)}


class GcXoaIn(BaseModel):
    id: str


@router.post("/ghi-chu/xoa")
def xoa_gc(body: GcXoaIn, db: Session = Depends(get_db), me: Me = Depends(nguoi_ca)):
    x = db.get(M.CaGhiChu, int(body.id)) if body.id.isdigit() else None
    if not x or x.xoa_luc:
        raise HTTPException(404, "Không còn ghi chú này")
    if x.ai != me.name and me.ca_role != "ql":
        raise HTTPException(403, "Chỉ người ghi hoặc quản lý xoá được")
    x.xoa_ai, x.xoa_luc = me.name, dt.datetime.now()  # xoá = ẩn với GV, quản lý vẫn thấy
    db.commit()
    return {"ok": True}
