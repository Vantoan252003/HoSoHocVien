"""Các API chỉ đọc."""
import json
from pathlib import Path

from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models as M
from ..core import auth
from ..core.config import get_settings
from ..core.db import get_db
from .deps import Me, current_user, real_today, require_ql, today, world
from . import checks, tro_ly, views
from .engine import World
from .rules import COURSES, DEFAULT_PACKAGE, EXTRA_KINDS, PACKAGES, RES_MAX, STUDY_PATHS, iso

router = APIRouter(prefix="/api", tags=["Xem"])
PHIM = json.loads((Path(__file__).resolve().parent / "phim_tat.json").read_text(encoding="utf-8"))


@router.get("/meta")
def meta(me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    return {
        "user": {"id": me.id, "name": me.name, "role": me.role},
        "today": iso(T), "realToday": iso(real_today()), "allowDateTravel": get_settings().allow_date_travel,
        "packages": [{"code": k, **v} for k, v in PACKAGES.items()], "defaultPackage": DEFAULT_PACKAGE, "courses": COURSES, "studyPaths": STUDY_PATHS,
        "extraKinds": EXTRA_KINDS, "resMax": RES_MAX, "templates": PHIM,
        "troLy": tro_ly.status(),
        "snapshot": {"sheetDay": iso(w.TS), "source": (w.snap.get("main") or {}).get("nguon"), "loadedAt": (w.snap.get("main") or {}).get("nap_luc")},
    }


@router.get("/tabs")
def tabs(db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    return views.tab_counts(w, T, me.role, db)


@router.get("/tasks")
def tasks(db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    holds = {k for (k,) in db.execute(select(M.VideoHold.task_key))}
    return views.task_board(w, T, holds)


@router.get("/nhac-tra-bai")
def nhac_tra_bai(me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    """Nhắc trả bài (máy chủ Trợ lý dựng). Kèm học viên ứng với từng mã gốc để bấm sang hồ sơ."""
    o = tro_ly.nhac_tra_bai()
    if not o:
        return None
    by_base: dict[str, dict] = {}
    for h in w.E.values():
        s = w.summary(h, T)
        by_base.setdefault(s["baseCode"], s)
    ds = [{**x, "hv": next((by_base[m] for m in (x.get("ma") or []) if m in by_base), None)} for x in (o.get("ds") or [])]
    return {**o, "ds": ds}


@router.get("/tag-bao-luu")
def tag_bao_luu(me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    """Ô tag Bảo lưu: chế độ chỉ báo ("bao") hoặc máy đang làm thật ("that"). null = máy chủ Trợ lý chưa ghi file."""
    from . import tag_bao_luu as tg

    return tg.hop(w.by_code, lambda h: w.summary(h, T))


@router.get("/dong-bo")
def dong_bo(me: Me = Depends(current_user), db: Session = Depends(get_db)):
    """Cảnh báo đồng bộ sheet (dong-bo.json của máy chủ Trợ lý) + nạp sheet mới vào app (13/12). Chỉ quản lý thấy."""
    from . import canh_dong_bo

    return {"canh": canh_dong_bo.canh() + canh_dong_bo.canh_nap(db) if me.role == "ql" else []}


@router.get("/search")
def search(q: str = Query(""), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    return [{**w.summary(h, T), "gmail": h.gmail} for h in w.search(q)]


@router.get("/students")
def students(
    q: str = "", status: str = "all", goi: str = "all", course: str = "all", sort: str = "het", offset: int = 0, limit: int = Query(40, le=500),
    me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today),
):
    return views.people_list(w, T, {"q": q, "status": status, "goi": goi, "course": course, "sort": sort, "offset": offset, "limit": limit})


@router.get("/students/{sid}")
def student(sid: int, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    d = views.person_detail(db, w, sid, T, me.label, me.role)
    if not d:
        raise HTTPException(404, "Không thấy học viên")
    return d


@router.get("/enrollments/by-code/{code}")
def by_code(code: str, me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    h = w.by_code.get(code) or next((x for x in w.E.values() if x.base == code), None)
    if not h:
        raise HTTPException(404, f"Không thấy hồ sơ {code}")
    return w.summary(h, T)


@router.get("/enrollments/recent")
def recent(me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    return views.recent(w, T)


@router.get("/overview")
def overview(me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    return views.overview(w, T)


@router.get("/suggestions")
def suggestions(db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    return views.suggestions(db, w, T)


@router.get("/approvals")
def approvals(db: Session = Depends(get_db), me: Me = Depends(require_ql), w: World = Depends(world), T: int = Depends(today)):
    return views.approvals(db, w, T)


@router.get("/bulk-batches")
def batches(db: Session = Depends(get_db), me: Me = Depends(require_ql)):
    return [{"id": b.id, "kind": b.kind, "days": b.days, "reason": b.reason, "by": b.created_by, "on": b.created_on.isoformat(), "count": b.count}
            for b in db.scalars(select(M.BulkBatch).where(M.BulkBatch.undone_at.is_(None)).order_by(M.BulkBatch.id.desc()))]


@router.get("/missing-codes")
def missing_codes(me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    """Khoá mà Trợ lý soát thấy thiếu mã trên Pancake (máy soát 30 phút/lần, chỉ đọc), như hopThieuMa bản gốc:
    "thieu" = hội thoại có rồi nhưng ghi chú chưa có mã; còn lại = chưa tìm được hội thoại."""
    L = tro_ly.live()
    rows = []
    for code, x in L["tm"].items():
        h = w.by_code.get(code) or next((e for e in w.E.values() if e.base == code), None)
        if not h:
            continue
        rows.append({**w.summary(h, T), "tt": x.get("tt"), "conv": x.get("conv"), "page": x.get("page"), "rd": iso(h.rd),
                     "note": checks.pancake_note_line(h.base), "how": x.get("cach")})
    rows.sort(key=lambda r: r["rd"] or "", reverse=True)
    rows.sort(key=lambda r: 0 if r["tt"] == "thieu" else 1)  # thiếu mã trước, rồi mới đăng ký trước
    return {"read": (L["meta"].get("tm") or {}).get("luc"), "count": (L["meta"].get("tm") or {}).get("dem"), "rows": rows}


class TimPK(BaseModel):
    conv: str = ""
    ma: list[str] = []
    gmail: list[str] = []


@router.post("/pancake/find")
def pancake_find(body: TimPK, me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    """Hồ sơ ứng với một hội thoại Pancake (timTheoPK bản gốc): theo hội thoại / mã khoá, không có thì theo Gmail. Khoá hết hạn muộn nhất trước."""
    codes = set(body.ma) | {e.base for e in w.by_conv.get(body.conv, [])} if body.conv else set(body.ma)
    hs = [h for h in w.E.values() if h.base in codes]
    how = "hội thoại / mã khoá"
    if not hs and body.gmail:
        g = {x.strip().lower() for x in body.gmail}
        hs = [h for h in w.E.values() if h.gmail.strip().lower() in g]
        how = "Gmail"
    # 13/12 thầy: ghi chú Pancake chỉ còn mã, không còn ngày ⇒ khoá cũ chọn theo HỒ SƠ. Lấy đủ khoá của (các) học viên vừa tìm thấy
    # (ghi chú có thể thiếu mã mới nhất), khoá hết hạn muộn nhất đứng đầu.
    sids = {h.sid for h in hs}
    hs = sorted((h for h in w.E.values() if h.sid in sids), key=checks.thu_tu_khoa_cu, reverse=True)
    return {"how": how, "rows": [{**w.summary(h, T), "end": iso(h.end()), "rd": iso(h.rd), "gmail": h.gmail, "fullName": h.full_name, "studyPath": h.study_path, "course": h.course,
                                  "phone": (w.phones(h) or [""])[0], "resBlock": checks.res_block(h, T)} for h in hs]}


@router.get("/phieu/{name}")
def phieu_file(name: str, me: Me = Depends(current_user)):
    """Ảnh / PDF / HTML phiếu đánh giá cuối khoá mà máy chủ Trợ lý đã viết (chỉ đọc)."""
    from fastapi.responses import FileResponse

    from . import tro_ly

    p = tro_ly.phieu_file(name)
    if p is None:
        raise HTTPException(404, "Chưa có phiếu này")
    return FileResponse(p, headers={"cache-control": "private, max-age=300"})


class HoiNhanh(BaseModel):
    q: str = ""
    them: int | None = None  # "Xem thêm" của một danh sách đã đưa ra
    the: int | None = None  # bấm một tên trong "Có N học viên khớp"
    vai: str | None = None  # Quản lý đang xem theo vai khác


@router.post("/hoi-nhanh")
def hoi_nhanh(body: HoiNhanh, me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    """Hỏi nhanh (botHoi bản gốc): tra học viên, đếm số liệu, chỉ cách làm. Không dùng AI, không gửi dữ liệu đi đâu."""
    from .bot import ROLE_TABS, Bot

    vai = body.vai if me.role == "ql" and body.vai in ROLE_TABS else me.role
    b = Bot(w, T, vai, me.id)
    try:
        if body.them is not None:
            html = b.them(body.them)
        elif body.the is not None:
            html = b.the_sid(body.the) or "Không còn hồ sơ này."
        elif not body.q.strip():
            html = b.chao()
        else:
            html = b.tra_loi(body.q.strip()[:200])
    except Exception:  # noqa: BLE001 — như bản gốc: lỗi thì báo một câu, không làm hỏng trang
        import logging

        logging.getLogger("hoi_nhanh").exception("hoi-nhanh")
        html = "Có lỗi khi tra. Thử lại hoặc hỏi cách khác."
    return {"html": html}


@router.get("/the-hv")
def the_hv(me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    """Thẻ học viên cho khung Trợ lý trên Pancake (theCua bản gốc). Trang gửi thẻ đổi sang tiện ích; không ghi gì vào Pancake."""
    from .rules import REG_LABEL

    ren = w.renewals(T)
    out = {}
    for h in w.E.values():
        gm = (h.gmail or "").strip()
        out[h.code] = {
            "ma": h.base, "goi": h.goi, "khoa": h.course if h.course and h.course != "—" else "", "loai": REG_LABEL.get(h.reg_type, ""),
            "rd": h.rd, "sd": h.sd, "goc": h.end_without_res(), "ed": h.end(), "blTinh": h.pkg["res"],
            "bl": sorted([r.s, r.e] for r in h.res if not r.pending), "td": [[s, e] for _, s, e in h.tam], "them": [[x.kind, x.days] for x in h.extras],
            "gh": (ren.get(h.id) or (None, ""))[0] or "", "blgc": (h.sheet_res_note or "")[:160], "gm": gm if gm.find("@") > 0 else "",
            "nguon": h.legacy_book or "",
            # 04/12 (xuat-the-hv.py): máy chủ tự tính Việc hôm nay của CSKH ⇒ thêm tên, tên Pancake, ngày sheet ghi đã nhắc 1/2
            "fb": h.fb or "", "tpk": (h.pk[0] if h.pk else "") or "",
            "n1": next((d for k, (d, src, _) in h.rem.items() if k.startswith("l1@") and src == "sheet"), None),
            "n2": next((d for k, (d, src, _) in h.rem.items() if k.startswith("l2@") and src == "sheet"), None),
        }
        blg = [[r.s, r.e] for r in sorted(h.res, key=lambda r: r.id) if not r.pending]  # thứ tự như sheet (bl0, bl1…)
        if blg != out[h.code]["bl"]:
            out[h.code]["blg"] = blg
    return {"ngay": w.TS, "the": out}


@router.get("/tro-ly/xung-ho")
def tro_ly_xung_ho(req: Request, db: Session = Depends(get_db)):
    """13/12 thầy: tin CSKH của Trợ lý theo xưng hô đã lưu trong hồ sơ. Chỉ đọc: {mã khoá: chữ}, bỏ ô trống.
    Cửa giữa hai máy chủ trên cùng máy (khoá chung như /api/auth/tro-ly), không cấp phiên của nhân viên nào."""
    auth.kiem_khoa_tro_ly(req)
    rows = db.execute(select(M.Enrollment.code, M.Student.salutation).join(M.Student, M.Enrollment.student_id == M.Student.id)
                      .where(M.Student.salutation.is_not(None), M.Student.salutation != ""))
    return {"ok": True, "ds": {code: x for code, x in rows}}


@router.get("/tro-ly/dong-hanh")
def tro_ly_dong_hanh(req: Request, db: Session = Depends(get_db)):
    """15/12: huy hiệu "★ Đồng Hành" cho Trợ lý, để Trợ lý đọc từ app chứ không tự tính lại.
    Chỉ đọc: mọi mã khoá của mọi người đang có huy hiệu (cùng tập người với nút lọc "★ Đồng Hành" trên web, views.people_list).
    Chưa có danh sách duyệt thì ds rỗng, huy hiệu tắt êm như web. Không tên, Gmail, SĐT. Cửa giữa hai máy chủ như trên."""
    auth.kiem_khoa_tro_ly(req)
    from . import dong_hanh
    from .engine import get_world

    ma = dong_hanh.ma_duoc_len()
    if not ma:
        return {"ok": True, "ds": []}
    return {"ok": True, "ds": sorted(h.code for ds in get_world(db).P.values() if dong_hanh.khoa_dh(ds, ma) for h in ds)}


@router.get("/tro-ly/het-han-kich-hoat")
def tro_ly_het_han_kich_hoat(req: Request, w: World = Depends(world), T: int = Depends(today)):
    """18/12 (SGD đề nghị): khoá "Hết hạn kích hoạt" cho ô trạng thái thẻ Trợ lý. Phải đọc từ app vì dấu Quản lý mở lại
    chỉ có ở đây (xuat-the-hv.py đọc cửa này ghi vào the-hoc-vien.json). Chỉ đọc: ds = {mã khoá: hạn kích hoạt yyyy-mm-dd} khoá đang
    hết hạn, chưa mở lại; moLai = {mã: hạn} khoá chưa kích hoạt Quản lý đã mở lại; mã không có = không hết hạn. Không tên, Gmail, SĐT. Cửa giữa hai máy chủ như trên."""
    auth.kiem_khoa_tro_ly(req)
    return {"ok": True, "ds": {h.code: iso(h.han_kh) for h in w.E.values() if h.het_han_kh(T)},
            # 18/12 BÍ THƯ: kèm cờ đã mở lại (khoá chưa kích hoạt, Quản lý đã mở lại) cho thẻ học viên
            "moLai": {h.code: iso(h.han_kh) for h in w.E.values() if h.sd is None and h.mo_lai is not None}}


@router.get("/tro-ly/bao-luu")
def tro_ly_bao_luu(req: Request, db: Session = Depends(get_db)):
    """14/12: các đợt bảo lưu ĐÃ CHỐT trong hồ sơ, cho Trợ lý xét tag (gồm cả đợt chỉ nhập trên web, sheet không có).
    Chỉ đọc: {mã khoá: [[ngày nghỉ, ngày học lại, nguồn], …]}. nguồn 1 = nhập hoặc sửa trên web, sheet ghi chồng ngày thì theo web
    (cùng điều kiện với nap_lai.py); 0 = chép từ sheet. Mã không có trong danh sách = không có đợt nào. Cửa giữa hai máy chủ như trên."""
    auth.kiem_khoa_tro_ly(req)
    ds: dict[str, list] = {}
    for code, s, e, nguon, sua in db.execute(select(M.Enrollment.code, M.Reservation.start_on, M.Reservation.end_on, M.Reservation.source, M.Reservation.edited)
                                 .join(M.Reservation, M.Reservation.enrollment_id == M.Enrollment.id)
                                 .where(M.Reservation.status == "approved").order_by(M.Reservation.start_on, M.Reservation.id)):
        ds.setdefault(code, []).append([s.isoformat(), e.isoformat(), 1 if nguon == "web" or sua else 0])
    return {"ok": True, "ds": ds}
