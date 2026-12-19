"""API của Đăng ký ca (/api/ca/…). GV chỉ đọc/ghi lịch của chính mình và số người trực từng giờ (không thấy tên);
quản lý thấy cả đội, chốt lịch, duyệt đổi giờ, thêm tăng ca, bật/tắt thẩm quyền. Mọi lần ghi đều vào nhật ký chung."""
from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..core import models as CM
from ..core.db import get_db
from ..core.deps import Me, current_staff, real_today, today
from ..core.ngay import n2d
from . import models as M
from .luat import (CA, HS_CHON, SLOTS, TAC, TAC_TEN, da_qua, han_gui, han_txt, hop_le, hs_txt, ca_txt, key, ngay_cua, ngay_txt,
                   phan_check, slot_cua, ten_tuan, thu_hai, tuan_dang_ky)

router = APIRouter(prefix="/api/ca", tags=["Đăng ký ca"])
VIEC_NHAT_KY = ("ca", "ca-xau", "dang-nhap", "dang-nhap-xau", "dang-xuat", "staff-code", "ava")


# ---------------------------------------------------------------- vai
def nguoi_ca(me: Me = Depends(current_staff)) -> Me:
    if not me.ca_role:
        raise HTTPException(403, f"Chào {me.name}. Bạn không có lịch ca ở công cụ này.")
    return me


def gv_ca(me: Me = Depends(nguoi_ca)) -> Me:
    if me.ca_role != "gv":
        raise HTTPException(403, "Việc này dành cho GV")
    return me


def ql_ca(me: Me = Depends(nguoi_ca)) -> Me:
    if me.ca_role != "ql":
        raise HTTPException(403, "Việc này chỉ quản lý làm được")
    return me


# ---------------------------------------------------------------- tiện
def bay_gio() -> dt.datetime:
    """Giờ máy chủ (bài kiểm ghim giờ ở đây)."""
    return dt.datetime.now()


def ghi(db: Session, T: int, me_label: str, viec: str, xau: bool = False) -> None:
    db.add(CM.AuditLog(at=dt.datetime.now(), day=n2d(T), actor=me_label, enrollment_code="", action="ca-xau" if xau else "ca", detail=viec))


def doc_tuan(tuan: str | None, T: int) -> dt.date:
    if not tuan:
        return tuan_dang_ky(n2d(T))
    try:
        return thu_hai(dt.date.fromisoformat(tuan[:10]))
    except ValueError:
        raise HTTPException(400, "Tuần không đúng dạng YYYY-MM-DD")


def ds_gv(db: Session) -> list[CM.Staff]:
    return list(db.scalars(select(CM.Staff).where(CM.Staff.shift_role == "gv", CM.Staff.active.is_(True)).order_by(CM.Staff.sort)))


def khoa(db: Session, w: dt.date) -> bool:
    x = db.get(M.CaWeek, w)
    return bool(x and x.locked_at)


def lich_cua(db: Session, w: dt.date) -> dict[str, M.CaReg]:
    return {r.staff_id: r for r in db.scalars(select(M.CaReg).where(M.CaReg.week == w))}


def sach(ks: list[int]) -> list[int]:
    out = sorted({int(k) for k in ks})
    if any(not hop_le(k) for k in out):
        raise HTTPException(400, "Có ô giờ không hợp lệ")
    return out


def luc_txt(t: dt.datetime | None, hom_nay: dt.date) -> str:
    if not t:
        return ""
    hm = t.strftime("%H:%M")
    if t.date() == hom_nay:
        return "Hôm nay " + hm
    if t.date() == hom_nay - dt.timedelta(days=1):
        return "Hôm qua " + hm
    return t.strftime("%d/%m ") + hm


def quyen_cua(db: Session, gvs: list[CM.Staff]) -> dict[str, dict[str, bool]]:
    q = {p.id: {k: k != "check" for k, _ in TAC} for p in gvs}
    for x in db.scalars(select(M.CaQuyen)):
        if x.staff_id in q and x.task in q[x.staff_id]:
            q[x.staff_id][x.task] = x.on
    return q


def cap_nhat_check(db: Session, w: dt.date, gvs: list[CM.Staff], regs: dict[str, M.CaReg], quyen: dict[str, dict[str, bool]]) -> dict[int, dict]:
    ten = {p.id: p.name for p in gvs}
    id_of = {p.name: p.id for p in gvs}
    lich = {ten[sid]: set(r.sel or []) for sid, r in regs.items() if sid in ten}
    q_check = {ten[sid] for sid, x in quyen.items() if x.get("check")}
    cu = {c.k: {"n": ten.get(c.staff_id, ""), "muon": c.muon} for c in db.scalars(select(M.CaCheck).where(M.CaCheck.week == w))}
    moi = phan_check(w, lich, q_check, cu)
    if moi != cu:
        db.execute(delete(M.CaCheck).where(M.CaCheck.week == w))
        db.add_all([M.CaCheck(week=w, k=k, staff_id=id_of[v["n"]], muon=v["muon"]) for k, v in moi.items()])
        db.commit()
    return moi


def reg_json(r: M.CaReg | None, hom_nay: dt.date) -> dict:
    if not r:
        return {"tt": "chua", "sel": [], "selGui": None, "guiLuc": "", "rieng": {}, "tang": [], "yc": None, "ycKq": None}
    yc = None
    if r.yc:
        yc = {**r.yc, "luc": luc_txt(dt.datetime.fromisoformat(r.yc["at"]), hom_nay) if r.yc.get("at") else ""}
    return {"tt": r.status, "sel": r.sel or [], "selGui": r.sel_gui, "guiLuc": luc_txt(r.gui_at, hom_nay),
            "rieng": {str(k): v for k, v in (r.rieng or {}).items()}, "tang": r.tang or [], "yc": yc, "ycKq": r.yc_kq}


# ---------------------------------------------------------------- xem
@router.get("/tuan")
def xem_tuan(tuan: str | None = Query(None), db: Session = Depends(get_db), me: Me = Depends(nguoi_ca), T: int = Depends(today)):
    w = doc_tuan(tuan, T)
    hom_nay = n2d(T)
    gvs = ds_gv(db)
    regs = lich_cua(db, w)
    lk = khoa(db, w)
    han = han_gui(w)
    out = {
        "tuan": w.isoformat(), "ten": ten_tuan(w) + ("" if (w + dt.timedelta(days=6)).year == dt.date.today().year else f"/{(w + dt.timedelta(days=6)).year}"),  # thầy 15/12: năm nay không ghi năm
        "ngay": [ngay_txt(w, d) for d in range(7)], "han": han.isoformat(), "hanTxt": han_txt(w),
        "quaHan": dt.datetime.now() > han,
        "khoa": lk, "tuanDk": tuan_dang_ky(hom_nay).isoformat(), "tuanNay": thu_hai(hom_nay).isoformat(),
        "soGv": len(gvs),
    }
    if me.ca_role == "gv":
        r = regs.get(me.id)
        dem: dict[int, int] = {}
        for sid, x in regs.items():
            if sid == me.id or sid not in {p.id for p in gvs}:
                continue
            for k in x.sel or []:
                dem[k] = dem.get(k, 0) + 1
        truoc = db.get(M.CaReg, (w - dt.timedelta(days=7), me.id))
        qy = quyen_cua(db, gvs)
        chk = cap_nhat_check(db, w, gvs, regs, qy)
        # Lịch cả đội (tab Lịch làm): GV thấy ai trực giờ nào như bản gốc, không thấy yêu cầu đổi giờ của người khác
        doi = [{"ten": p.name, "tt": (x := regs.get(p.id)) and x.status or "chua", "sel": x.sel if x else [],
                "rieng": {str(k): v for k, v in (x.rieng or {}).items()} if x else {}, "tang": x.tang if x else []} for p in gvs]
        out |= {"toi": reg_json(r, hom_nay), "dem": {str(k): v for k, v in dem.items()},
                "truoc": (truoc.sel_gui or truoc.sel or []) if truoc else [], "tenTruoc": ten_tuan(w - dt.timedelta(days=7)),
                "doi": doi, "check": {str(k): v for k, v in chk.items()}, "quyen": {me.name: qy.get(me.id, {})}}
        return out
    quyen = quyen_cua(db, gvs)
    chk = cap_nhat_check(db, w, gvs, regs, quyen)
    da = db.scalars(select(M.CaChange).where(M.CaChange.week == w).order_by(M.CaChange.id.desc()))
    ten = {p.id: p.name for p in gvs}
    out |= {
        "ds": [{"id": p.id, "ten": p.name, **reg_json(regs.get(p.id), hom_nay)} for p in gvs],
        "check": {str(k): v for k, v in chk.items()},
        "quyen": {ten[sid]: v for sid, v in quyen.items()},
        "daXuLy": [{"tm": luc_txt(x.at, hom_nay), "n": ten.get(x.staff_id, x.staff_id), "txt": x.txt} for x in da],
    }
    return out


@router.get("/nhat-ky")
def nhat_ky(db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    hom_nay = n2d(real_today())
    rows = db.scalars(select(CM.AuditLog).where(CM.AuditLog.action.in_(VIEC_NHAT_KY)).order_by(CM.AuditLog.id.desc()).limit(300))
    return [{"tm": luc_txt(x.at, hom_nay), "ai": x.actor.split(" · ")[0], "viec": viec_txt(x), "xau": x.action.endswith("-xau")} for x in rows]


def viec_txt(x: CM.AuditLog) -> str:
    """Dòng nhật ký theo lời bản gốc Đăng ký ca (Hồ sơ ghi việc cấp mã theo lời của Hồ sơ)."""
    if x.action == "staff-code" and x.detail.startswith("cấp mã đăng nhập mới cho "):
        return "Cấp mã mới cho " + x.detail.removeprefix("cấp mã đăng nhập mới cho ").split(" · ")[0]
    return x.detail


# ---------------------------------------------------------------- GV ghi lịch
class LuuIn(BaseModel):
    tuan: str
    sel: list[int] = Field(default_factory=list)
    gui: bool = False  # Gửi đăng ký / Gửi lại
    nhap: bool = False  # bấm Lưu nháp (ghi nhật ký); không có = máy tự lưu lúc đang chọn


@router.post("/luu")
def luu(body: LuuIn, db: Session = Depends(get_db), me: Me = Depends(gv_ca), T: int = Depends(today)):
    w = doc_tuan(body.tuan, T)
    if khoa(db, w):
        raise HTTPException(409, "Lịch tuần này đã chốt. Cần đổi thì bấm Xin đổi giờ.")
    sel = sach(body.sel)
    r = db.get(M.CaReg, (w, me.id)) or M.CaReg(week=w, staff_id=me.id, sel=[], status="nhap", rieng={}, tang=[])
    r.sel = sel
    if body.gui:
        tre = dt.datetime.now() > han_gui(w)
        ghi(db, T, me.label, f"{'Gửi lại' if r.sel_gui is not None else 'Gửi'} đăng ký ({len(sel)} giờ){' · gửi trễ' if tre else ''}", tre)
        r.status, r.sel_gui, r.gui_at = "gui", sel, dt.datetime.now()
    else:
        if r.status == "gui" and sel != (r.sel_gui or []):
            r.status = "nhap"
        if body.nhap:
            ghi(db, T, me.label, f"Lưu nháp ({len(sel)} giờ)")
    db.merge(r)
    db.commit()
    return {"ok": True, "tt": r.status, "guiLuc": luc_txt(r.gui_at, n2d(T))}


class TuanIn(BaseModel):
    tuan: str


@router.post("/huy-sua")
def huy_sua(body: TuanIn, db: Session = Depends(get_db), me: Me = Depends(gv_ca), T: int = Depends(today)):
    w = doc_tuan(body.tuan, T)
    r = db.get(M.CaReg, (w, me.id))
    if r and r.sel_gui is not None:
        r.sel, r.status = list(r.sel_gui), "gui"
        db.commit()
    return {"ok": True}


class XinDoiIn(BaseModel):
    tuan: str
    them: list[int] = Field(default_factory=list)
    bo: list[int] = Field(default_factory=list)
    ly: str = ""


@router.post("/xin-doi")
def xin_doi(body: XinDoiIn, db: Session = Depends(get_db), me: Me = Depends(gv_ca), T: int = Depends(today)):
    w = doc_tuan(body.tuan, T)
    if not khoa(db, w):
        raise HTTPException(409, "Lịch chưa chốt, sửa thẳng trên lưới được.")
    r = db.get(M.CaReg, (w, me.id)) or M.CaReg(week=w, staff_id=me.id, sel=[], status="gui", rieng={}, tang=[])
    if r.yc and r.yc.get("nguon") == "tro-ly":  # đặc tả 19/12 mục 4.4: không đè yêu cầu vào ca sớm đang chờ
        raise HTTPException(409, "Đang có yêu cầu vào ca sớm chờ Quản lý duyệt. Duyệt xong mới xin đổi giờ được.")
    co = set(r.sel or [])
    them = [k for k in sach(body.them) if k not in co]
    bo = [k for k in sach(body.bo) if k in co]
    if not them and not bo:
        raise HTTPException(400, "Chưa đổi giờ nào.")
    luc = bay_gio()
    if any(da_qua(w, k, luc) for k in them + bo):  # thầy 19/12: giờ đã qua chỉ Quản lý sửa
        raise HTTPException(409, "Có giờ đã qua. Giờ đã qua chỉ Quản lý sửa được.")
    r.yc = {"them": them, "bo": bo, "ly": body.ly.strip()[:300], "at": dt.datetime.now().isoformat(timespec="minutes")}
    r.yc_kq = None
    db.merge(r)
    ghi(db, T, me.label, f"Xin đổi giờ: thêm {len(them)}h, bỏ {len(bo)}h")
    db.commit()
    return {"ok": True}


@router.post("/rut-doi")
def rut_doi(body: TuanIn, db: Session = Depends(get_db), me: Me = Depends(gv_ca), T: int = Depends(today)):
    w = doc_tuan(body.tuan, T)
    r = db.get(M.CaReg, (w, me.id))
    if r and r.yc:
        r.yc = None
        ghi(db, T, me.label, "Rút yêu cầu đổi giờ")
        db.commit()
    return {"ok": True}


# ---------------------------------------------------------------- quản lý
@router.post("/chot")
def chot(body: TuanIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    w = doc_tuan(body.tuan, T)
    x = db.get(M.CaWeek, w) or M.CaWeek(start=w)
    if x.locked_at:
        return {"ok": True}
    x.locked_at, x.locked_by = dt.datetime.now(), me.label
    db.merge(x)
    ghi(db, T, me.label, f"Chốt lịch tuần {ten_tuan(w)}")
    db.commit()
    return {"ok": True}


class DuyetIn(BaseModel):
    tuan: str
    sid: str
    ok: bool
    hs: str = "tu"
    ly: str = ""  # 16/12: lý do từ chối, người xin thấy


@router.post("/duyet-doi")
def duyet_doi(body: DuyetIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    w = doc_tuan(body.tuan, T)
    r = db.get(M.CaReg, (w, body.sid))
    p = db.get(CM.Staff, body.sid)
    if not r or not r.yc or not p:
        raise HTTPException(404, "Không còn yêu cầu này")
    if body.hs not in HS_CHON:
        raise HTTPException(400, "Hệ số không hợp lệ")
    if not body.ok and r.yc.get("nguon") == "tro-ly" and not body.ly.strip():  # 16/12 BÍ THƯ: từ chối vào ca sớm thì GV phải thấy lý do
        raise HTTPException(400, "Ghi lý do từ chối. GV thấy lý do này trong Trợ lý.")
    n = p.name
    if body.ok:
        y = r.yc
        sel, rieng, tang = set(r.sel or []), {int(k): v for k, v in (r.rieng or {}).items()}, set(r.tang or [])
        for k in y["bo"]:
            sel.discard(k)
            rieng.pop(k, None)
            tang.discard(k)
        for k in y["them"]:
            sel.add(k)
            if body.hs != "tu":
                rieng[k] = float(body.hs)
        r.sel, r.rieng, r.tang = sorted(sel), {str(k): v for k, v in rieng.items()}, sorted(tang)
        txt = f"Đồng ý: thêm {len(y['them'])}h, bỏ {len(y['bo'])}h" + (f", {hs_txt(body.hs)}" if y["them"] else "")
        r.yc_kq = {"tt": "ok", "ai": me.name, "f": None if body.hs == "tu" else float(body.hs)}
        ghi(db, T, me.label, f"{txt} cho {n}")
    else:
        txt = "Từ chối"
        ly = body.ly.strip()[:300]
        r.yc_kq = {"tt": "no", "ai": me.name, "ly": ly}
        ghi(db, T, me.label, f"Từ chối yêu cầu đổi giờ của {n}" + (f": {ly}" if ly else ""))
    if r.yc.get("nguon"):  # 16/12: kết quả yêu cầu từ Trợ lý (vào ca sớm) mang theo nguồn và giờ, để Trợ lý báo đúng yêu cầu
        r.yc_kq = {**r.yc_kq, "nguon": r.yc["nguon"], "tu": r.yc.get("tu"), "den": r.yc.get("den")}
    r.yc = None
    db.add(M.CaChange(week=w, staff_id=body.sid, txt=txt))
    db.commit()
    return {"ok": True, "ten": n}


class TangCaIn(BaseModel):
    tuan: str
    sid: str
    k: int
    len: int = Field(1, ge=1, le=4)
    hs: str = "tu"
    ly: str = ""  # BÍ THƯ 19/12 (vá lượt 29): thêm tăng ca vào giờ đã qua phải có lý do, như Sửa lịch


@router.post("/tang-ca")
def tang_ca(body: TangCaIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    w = doc_tuan(body.tuan, T)
    if not khoa(db, w):
        raise HTTPException(409, "Chốt lịch tuần rồi mới thêm tăng ca.")
    p = db.get(CM.Staff, body.sid)
    if not p or p.shift_role != "gv" or body.hs not in HS_CHON:
        raise HTTPException(400, "Không thêm được")
    d, si = ngay_cua(body.k), slot_cua(body.k)
    if not hop_le(body.k) or si + body.len > len(SLOTS):
        raise HTTPException(400, "Giờ không hợp lệ")
    ks = [key(d, si + i) for i in range(body.len)]
    ly = body.ly.strip()[:300]
    qua = any(da_qua(w, k, bay_gio()) for k in ks)
    if qua and len(ly) < 3:
        raise HTTPException(422, "Có giờ đã qua: cần ghi lý do thêm tăng ca.")
    r = db.get(M.CaReg, (w, p.id)) or M.CaReg(week=w, staff_id=p.id, sel=[], status="gui", rieng={}, tang=[])
    sel, tang, rieng = set(r.sel or []), set(r.tang or []), dict(r.rieng or {})
    moi = [k for k in ks if k not in sel]
    for k in moi:
        sel.add(k)
        tang.add(k)
        if body.hs != "tu":
            rieng[str(k)] = float(body.hs)
    r.sel, r.tang, r.rieng = sorted(sel), sorted(tang), rieng
    if r.status != "gui":
        r.status = "gui"
    txt = ca_txt(w, ks)
    if moi:
        ghi(db, T, me.label, f"Thêm {p.name} tăng ca {txt} ({len(moi)}h, {hs_txt(body.hs)})" + (f" · lý do: {ly}" if qua else ""))
    db.merge(r)
    db.commit()
    return {"moi": len(moi), "txt": txt}


class QlSuaIn(BaseModel):
    tuan: str
    sid: str
    them: list[int] = Field(default_factory=list)
    bo: list[int] = Field(default_factory=list)
    ly: str = ""
    hs: str = "tu"  # hệ số cho giờ thêm
    tang: bool = False  # chỉ dùng khi Hoàn tác: trả lại dấu tăng ca của giờ vừa bỏ
    hoanTac: bool = False


QL_SUA_HOAN_TAC = dt.timedelta(seconds=30)  # web cho Hoàn tác 10 giây; máy chủ chừa thêm cho đường truyền


@router.post("/ql-sua")
def ql_sua(body: QlSuaIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    """Thầy 19/12: "KHÔNG có quyền yêu cầu xin đổi giờ đã là quá khứ (Quản lý dc sửa)". Quản lý thêm hoặc bỏ giờ của GV
    ở mọi giờ, kể cả giờ đã qua, bắt buộc lý do. Ghi "Đã xử lý" và nhật ký kèm tên Quản lý và lý do.
    Hoàn tác (10 giây trên web) chỉ trả lại đúng lần bỏ giờ vừa làm của chính Quản lý đó."""
    w = doc_tuan(body.tuan, T)
    if not khoa(db, w):
        raise HTTPException(409, "Lịch chưa chốt, GV tự sửa trên lưới.")
    p = db.get(CM.Staff, body.sid)
    if not p or p.shift_role != "gv" or body.hs not in HS_CHON:
        raise HTTPException(400, "Không sửa được")
    ly = body.ly.strip()[:300]
    if body.hoanTac:
        cu = db.scalar(select(M.CaChange).where(M.CaChange.week == w, M.CaChange.staff_id == p.id).order_by(M.CaChange.id.desc()))
        if not cu or not cu.txt.startswith(f"{me.name} bỏ ") or bay_gio() - cu.at > QL_SUA_HOAN_TAC or body.bo:
            raise HTTPException(409, "Đã quá thời gian Hoàn tác.")
    elif len(ly) < 3:
        raise HTTPException(422, "Cần ghi lý do sửa lịch.")
    r = db.get(M.CaReg, (w, p.id)) or M.CaReg(week=w, staff_id=p.id, sel=[], status="gui", rieng={}, tang=[])
    sel, tang, rieng = set(r.sel or []), set(r.tang or []), {int(k): v for k, v in (r.rieng or {}).items()}
    them = [k for k in sach(body.them) if k not in sel]
    bo = [k for k in sach(body.bo) if k in sel]
    if not them and not bo:
        raise HTTPException(409, "Lịch đã đúng như vậy rồi.")
    if len({ngay_cua(k) for k in them + bo}) > 1:
        raise HTTPException(400, "Mỗi lần sửa một ngày.")
    for k in bo:
        sel.discard(k)
        tang.discard(k)
        rieng.pop(k, None)
    for k in them:
        sel.add(k)
        if body.hs != "tu":
            rieng[k] = float(body.hs)
        if body.tang:
            tang.add(k)
    r.sel, r.tang, r.rieng = sorted(sel), sorted(tang), {str(k): v for k, v in rieng.items()}
    if r.status != "gui":
        r.status = "gui"
    phan = ([f"thêm {ca_txt(w, them)}"] if them else []) + ([f"bỏ {ca_txt(w, bo)}"] if bo else [])
    if body.hoanTac:
        txt = f"{me.name} hoàn tác: {', '.join(phan)}"
    else:
        txt = f"{me.name} {', '.join(phan)}" + (f" ({hs_txt(body.hs)})" if them else "") + f" · lý do: {ly}"
    db.merge(r)
    db.add(M.CaChange(week=w, staff_id=p.id, txt=txt[:200]))
    ghi(db, T, me.label, f"Sửa lịch {p.name}: {txt.removeprefix(me.name + ' ')}")  # nhật ký đã có tên Quản lý ở cột người làm
    db.commit()
    return {"ok": True, "ten": p.name, "txt": ", ".join(phan)}


class QuyenIn(BaseModel):
    sid: str
    task: str
    on: bool


@router.post("/quyen")
def doi_quyen(body: QuyenIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    p = db.get(CM.Staff, body.sid)
    if not p or body.task not in TAC_TEN:
        raise HTTPException(400, "Không đổi được")
    db.merge(M.CaQuyen(staff_id=p.id, task=body.task, on=body.on))
    ghi(db, T, me.label, f"{'Bật' if body.on else 'Tắt'} quyền {TAC_TEN[body.task]} của {p.name}")
    db.commit()
    return {"ok": True}


_ = CA  # các ca nằm ở luat.py
