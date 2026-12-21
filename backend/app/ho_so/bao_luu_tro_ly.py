"""14/12 thầy: GV làm bảo lưu ngay trong khung Trợ lý, khỏi qua web. Mọi luật vẫn ở app, ở đây chỉ mở cửa cho máy chủ Trợ lý.

Cửa hẹp, chỉ cho bảo lưu: máy chủ Trợ lý trên cùng máy gửi khoá chung (x-tro-ly-khoa) kèm mã nhân sự của người đang đăng nhập khung Trợ lý
(x-tro-ly-nguoi). Không cấp phiên app, nên GV và CSKH không có thêm quyền nào khác ở đây. Lịch sử ghi đúng tên người đó.
Ghi thì gọi đúng hàm của web (write.py): cùng kiểm, cùng nhật ký, cùng báo tag.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..core import auth
from ..core import models as CM
from ..core.db import get_db
from . import checks, read, views, write
from .deps import Me, current_user, today, world
from .engine import World
from .rules import RES_MAX, RES_MIN, fmt, iso

router = APIRouter(prefix="/api", tags=["Bảo lưu"])
VAI = ("gv", "cskh", "ql")  # đúng những vai chốt được bảo lưu trên web


def nguoi_tro_ly(req: Request, db: Session = Depends(get_db)) -> Me:
    auth.kiem_khoa_tro_ly(req)
    p = db.get(CM.Staff, (req.headers.get("x-tro-ly-nguoi") or "").strip())
    if not p or not p.active or p.role not in VAI:
        raise HTTPException(403, "Người này không làm được bảo lưu")
    return Me(p.id, p.name, p.role, p.shift_role)


def xem(ma: str, w: World, T: int) -> dict:
    """Mọi thứ cần để làm bảo lưu cho một mã. Mã đã hết hạn mà học viên có khoá khác đang chạy ⇒ trả khoá đang chạy."""
    ma = ma.strip()
    goc = w.by_code.get(ma) or next((x for x in w.E.values() if x.base == ma), None)
    if not goc:
        raise HTTPException(404, f"Không thấy hồ sơ {ma}")

    def chay(x) -> bool:
        return x.sd is not None and x.sd <= T <= (x.end() or 0)

    h = goc if chay(goc) else max((x for x in w.same_person(goc).values() if chay(x)), key=lambda x: x.end(), default=goc)
    return {**mot_khoa(h, w, T, views.gui_bai_khi_bao_luu(w, T)), "maHoi": ma}


def mot_khoa(h, w: World, T: int, gui_bai: list[dict]) -> dict:
    rs = h.res_sorted()
    gb = next((x for x in gui_bai if any(b.id == x["resId"] for b in rs)), None)
    return {
        "id": h.id, "ma": h.code, "studentId": h.sid, "ten": h.fb, "goi": h.goi, "khoa": h.course, "trangThai": h.status(T)[0], "xungHo": w.salutation.get(h.sid),
        "batDau": iso(h.sd), "ketThuc": iso(h.end()), "ketThucChu": fmt(h.end()), "chan": checks.res_block(h, T), "homNay": iso(T),
        "daDung": h.tla(), "toiDa": RES_MAX, "toiThieu": RES_MIN,
        "dot": [{"id": b.id, "so": i + 1, "s": iso(b.s), "e": iso(b.e), "ngay": b.days, "trangThai": views.res_state(b, T)[0], "choDuyet": b.pending,
                 "nguoi": b.requested_by or "",  # 15/12 TRUNG ƯƠNG: khung báo "Hồ sơ đã có đợt này (do X lưu)"
                 "guiNgay": iso(b.requested_on) if b.requested_on is not None else "",  # 15/12 Uỷ ban đợt 4 mục 7: kết quả duyệt
                 "duyetBoi": b.approved_by or "", "duyetNgay": iso(b.approved_on) if b.approved_by and b.approved_on is not None else ""}
                for i, b in enumerate(rs)],
        "tuChoi": [{"s": iso(x["s"]), "e": iso(x["e"]), "ngay": x["e"] - x["s"], "boi": x["boi"], "ngayTuChoi": iso(x["ngay"]), "lyDo": x["lyDo"], "gui": x["gui"]}
                   for x in sorted(h.tu_choi, key=lambda x: (x["ngay"], x["id"]), reverse=True) if T - x["ngay"] <= 30],
        "guiBai": gb and {"dotId": gb["resId"], "ngayGui": gb["sent"], "sau": gb["after"], "nen": "huy" if gb["cancel"] else "ket-thuc"},
    }


class HoiThoaiIn(BaseModel):
    conv: str
    ma: list[str] = []


@router.post("/tro-ly/bao-luu/hoi-thoai")
def tl_hoi_thoai(body: HoiThoaiIn, db: Session = Depends(get_db), me: Me = Depends(nguoi_tro_ly), w: World = Depends(world), T: int = Depends(today)):
    """Mọi khoá của hội thoại đang mở (đúng thứ tự /pancake/find), kèm đề xuất bảo lưu của riêng hội thoại đó. Không trả Gmail, SĐT."""
    gb = views.gui_bai_khi_bao_luu(w, T)
    khoa = [mot_khoa(w.E[r["id"]], w, T, gb) for r in read.pancake_find(read.TimPK(conv=body.conv, ma=body.ma), me, w, T)["rows"]]
    ids = {k["id"] for k in khoa}
    dx = views.suggestions(db, w, T)
    return {"khoa": khoa, **{n: [x for x in dx.get(n) or [] if (x.get("enrollment") or {}).get("id") in ids] for n in ("xin", "xong", "dangGui")}}


@router.get("/bao-luu/{ma}")
def tra(ma: str, me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    return xem(ma, w, T)


@router.get("/tro-ly/bao-luu/{ma}")
def tl_tra(ma: str, me: Me = Depends(nguoi_tro_ly), w: World = Depends(world), T: int = Depends(today)):
    return xem(ma, w, T)


@router.post("/tro-ly/bao-luu/ho-so/{eid}/kiem")
def tl_kiem(eid: int, body: write.ResIn, me: Me = Depends(nguoi_tro_ly), w: World = Depends(world), T: int = Depends(today)):
    return write.check_res(eid, body, me, w, T)


@router.post("/tro-ly/bao-luu/ho-so/{eid}/chot")
def tl_chot(eid: int, body: write.ResIn, db: Session = Depends(get_db), me: Me = Depends(nguoi_tro_ly), w: World = Depends(world), T: int = Depends(today)):
    return write.add_res(eid, body, db, me, w, T)


@router.post("/tro-ly/bao-luu/dot/{rid}/kiem-sua")
def tl_kiem_sua(rid: int, body: write.ResIn, db: Session = Depends(get_db), me: Me = Depends(nguoi_tro_ly), w: World = Depends(world)):
    return write.check_res_edit(rid, body, db, me, w)


@router.post("/tro-ly/bao-luu/dot/{rid}/sua")
def tl_sua(rid: int, body: write.ResIn, db: Session = Depends(get_db), me: Me = Depends(nguoi_tro_ly), w: World = Depends(world), T: int = Depends(today)):
    return write.edit_res(rid, body, db, me, w, T)


@router.post("/tro-ly/bao-luu/dot/{rid}/xoa")
def tl_xoa(rid: int, body: write.ReasonIn, db: Session = Depends(get_db), me: Me = Depends(nguoi_tro_ly), w: World = Depends(world), T: int = Depends(today)):
    return write.delete_res(rid, body, db, me, w, T)
