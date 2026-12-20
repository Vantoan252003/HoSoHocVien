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
from .ca_truc import tra_ve_json
from . import luat_sua as LS
from .luat import (CA, HET_LUOT, HS_CHON, SLOTS, TAC, TAC_TEN, da_qua, dang_chay, han_gui,
                   han_txt, hop_le, hs_txt, ca_txt, key, ngay_cua, ngay_txt, phan_check, slot_cua, ten_tuan, thu_hai, tuan_dang_ky)

router = APIRouter(prefix="/api/ca", tags=["Đăng ký ca"])
VIEC_NHAT_KY = ("ca", "ca-xau", "dang-nhap", "dang-nhap-xau", "dang-xuat", "staff-code", "ava", LS.VIEC)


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


# ---------------------------------------------------------------- lượt đổi giờ (thầy 19/12, Q0–Q13)
LUOT_TINH = ("tu-duyet", "cho", "ql-duyet", "tu-choi")  # Q4: từ chối vẫn trừ · Q5: rút không trừ · Q10: hoàn tác trả lượt
HOAN_TAC_TU_DUYET = dt.timedelta(seconds=30)  # web cho Hoàn tác 10 giây (Q10); máy chủ chừa thêm cho đường truyền


def dem_luot(db: Session, w: dt.date, sid: str) -> int:
    """Số lượt đã dùng trong tuần w (tuần của lịch bị đổi, T2→CN, Q1). Không cộng dồn sang tuần sau (Q6)."""
    return len(list(db.scalars(select(M.CaLuot.id).where(M.CaLuot.week == w, M.CaLuot.staff_id == sid, M.CaLuot.loai.in_(LUOT_TINH)))))


def luot_json(db: Session, w: dt.date, sid: str) -> dict:
    L = LS.doc(db)
    return {"da": dem_luot(db, w, sid), "tuDuyet": L["tuDuyet"], "toiDa": L["toiDa"], "moiLan": L["moiLan"]}


def doi_txt(w: dt.date, ks: list[int]) -> str:
    """Các ô ở nhiều ngày → "T4 16/12 · 9–10h, T5 17/12 · 20–22h"."""
    ngay: dict[int, list[int]] = {}
    for k in sorted(ks):
        ngay.setdefault(ngay_cua(k), []).append(k)
    return ", ".join(ca_txt(w, x) for x in ngay.values())


def phan_doi(w: dt.date, them: list[int], bo: list[int]) -> str:
    return "; ".join(([f"thêm {doi_txt(w, them)}"] if them else []) + ([f"bỏ {doi_txt(w, bo)}"] if bo else []))


def ap_doi(r: M.CaReg, them: list[int], bo: list[int], hs: str = "tu") -> None:
    """Đổi lịch như Quản lý Đồng ý: giờ bỏ mất luôn hệ số riêng và dấu tăng ca; giờ thêm theo hệ số hs."""
    sel, rieng, tang = set(r.sel or []), {int(k): v for k, v in (r.rieng or {}).items()}, set(r.tang or [])
    for k in bo:
        sel.discard(k)
        rieng.pop(k, None)
        tang.discard(k)
    for k in them:
        sel.add(k)
        if hs != "tu":
            rieng[k] = float(hs)
    r.sel, r.rieng, r.tang = sorted(sel), {str(k): v for k, v in rieng.items()}, sorted(tang)


def can_cua(k: int, can: list[int]) -> int:
    """can: số người cần mỗi ca đang áp (luat_sua.doc(db)["can"], Quản lý sửa được)."""
    return can[SLOTS[slot_cua(k)]["ci"]]


def so_nguoi(db: Session, w: dt.date, k: int) -> int:
    """Số GV đang có ô k, đếm như bảng Độ phủ."""
    gv = {p.id for p in ds_gv(db)}
    return sum(1 for sid, x in lich_cua(db, w).items() if sid in gv and k in (x.sel or []))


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
    L = LS.doc(db)
    han = han_gui(w, L["hanGio"])
    out = {
        "tuan": w.isoformat(), "ten": ten_tuan(w) + ("" if (w + dt.timedelta(days=6)).year == dt.date.today().year else f"/{(w + dt.timedelta(days=6)).year}"),  # thầy 15/12: năm nay không ghi năm
        "ngay": [ngay_txt(w, d) for d in range(7)], "han": han.isoformat(), "hanTxt": han_txt(w, L["hanGio"]),
        "quaHan": dt.datetime.now() > han,
        "khoa": lk, "tuanDk": tuan_dang_ky(hom_nay).isoformat(), "tuanNay": thu_hai(hom_nay).isoformat(),
        "soGv": len(gvs),
        "luat": {"can": L["can"], "toiDa": L["toiDa"], "moTa": LS.mo_ta(L)},  # BÍ THƯ 20/12: số người cần và câu "?" theo luật đang áp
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
        ns = db.scalar(select(M.CaNghiSom).where(M.CaNghiSom.week == w, M.CaNghiSom.staff_id == me.id, M.CaNghiSom.tt != "rut").order_by(M.CaNghiSom.id.desc()))
        out |= {"luot": luot_json(db, w, me.id), "nghiSom": _ns_json(ns, w, hom_nay) if ns else None}
        # Q12: bài của mình đã trả về giao lại. ĐẸP lượt 35: luôn là bài TUẦN NÀY, kể cả khi trang mở sẵn tuần sau
        out |= {"traVe": tra_ve_json(db, thu_hai(hom_nay), {me.id: me.name}, me.id)}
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
        "nghiSomCho": [{**_ns_json(x, w, hom_nay), "sid": x.staff_id, "n": ten.get(x.staff_id, x.staff_id), "thieu": thieu_neu_nghi(w, regs, ten, x, L["can"])}
                    for x in db.scalars(select(M.CaNghiSom).where(M.CaNghiSom.week == w, M.CaNghiSom.tt == "cho").order_by(M.CaNghiSom.id))],
        "thieuTuDuyet": thieu_tu_duyet(db, w, regs, ten, L["can"]),
        "luotGv": {ten[sid]: n for sid in ten if (n := dem_luot(db, w, sid))},
        # Q12: Checklist ca GV báo bài trả về khi GV hết ca, đổi giờ, nghỉ sớm. ĐẸP lượt 35: luôn là bài TUẦN NÀY (trang hay mở sẵn tuần sau)
        "traVe": tra_ve_json(db, thu_hai(hom_nay), ten),
    }
    return out


def thieu_neu_nghi(w: dt.date, regs: dict[str, M.CaReg], ten: dict[str, str], x: M.CaNghiSom, can: list[int]) -> list[dict]:
    """ĐẸP lượt 33 (BÍ THƯ 19/12): Quản lý đồng ý nghỉ sớm thì các giờ đó còn bao nhiêu người, đếm như Độ phủ (GV đang làm, mức cần
    của ca). Giờ nào dưới mức thì trả về để web hiện một dòng cảnh báo. Chỉ báo, không chặn."""
    out = []
    for k in x.ks:
        con = sum(1 for sid, r in regs.items() if sid in ten and sid != x.staff_id and k in (r.sel or []))
        if con < can_cua(k, can):
            out.append({"k": k, "txt": doi_txt(w, [k]), "con": con, "can": can_cua(k, can)})
    return out


def thieu_tu_duyet(db: Session, w: dt.date, regs: dict[str, M.CaReg], ten: dict[str, str], can: list[int]) -> list[dict]:
    """Q11 (a): lần tự duyệt bỏ giờ làm giờ đó thiếu người thì vẫn duyệt, Quản lý thấy ở Độ phủ. Chỉ giờ chưa tới và vẫn còn thiếu."""
    luc = bay_gio()
    out, thay = [], set()
    for x in db.scalars(select(M.CaLuot).where(M.CaLuot.week == w, M.CaLuot.loai == "tu-duyet", M.CaLuot.thieu.is_not(None)).order_by(M.CaLuot.id)):
        for k in x.thieu or []:
            co = sum(1 for sid, r in regs.items() if sid in ten and k in (r.sel or []))
            if k in thay or da_qua(w, k, luc) or co >= can_cua(k, can):
                continue
            thay.add(k)
            out.append({"k": k, "n": ten.get(x.staff_id, x.staff_id), "txt": doi_txt(w, [k]), "co": co, "can": can_cua(k, can)})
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
        tre = dt.datetime.now() > han_gui(w, LS.doc(db)["hanGio"])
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
    """Thầy 19/12: mỗi lần bấm Gửi = một lượt. Lượt 1–3 của tuần web tự duyệt, lịch đổi ngay (Q11 a: thiếu người vẫn duyệt,
    Quản lý thấy cảnh báo ở Độ phủ). Lượt 4–6 chờ Quản lý. Hết 6 thì không gửi được (Q9). Một lần gửi tối đa 8 thay đổi (Q2).
    Sửa yêu cầu đang chờ không tính thêm lượt."""
    w = doc_tuan(body.tuan, T)
    if not khoa(db, w):
        raise HTTPException(409, "Lịch chưa chốt, sửa thẳng trên lưới được.")
    r = db.get(M.CaReg, (w, me.id))
    if r is None:
        r = M.CaReg(week=w, staff_id=me.id, sel=[], status="gui", rieng={}, tang=[])
        db.add(r)
    if r.yc and r.yc.get("nguon") == "tro-ly":  # đặc tả 19/12 mục 4.4: không đè yêu cầu vào ca sớm đang chờ
        raise HTTPException(409, "Đang có yêu cầu vào ca sớm chờ Quản lý duyệt. Duyệt xong mới xin đổi giờ được.")
    co = set(r.sel or [])
    them = [k for k in sach(body.them) if k not in co]
    bo = [k for k in sach(body.bo) if k in co]
    if not them and not bo:
        raise HTTPException(400, "Chưa đổi giờ nào.")
    L = LS.doc(db)  # luật đang áp lúc gửi (Quản lý sửa được, không hồi tố)
    if len(them) + len(bo) > L["moiLan"]:
        raise HTTPException(422, f"Một lần gửi tối đa {L['moiLan']} thay đổi (đang có {len(them) + len(bo)}). Bỏ bớt rồi gửi, phần còn lại gửi lần sau.")
    luc = bay_gio()
    if any(da_qua(w, k, luc) for k in them + bo):  # thầy 19/12: giờ đã qua (kể cả ô đang chạy, Q8) chỉ Quản lý sửa
        raise HTTPException(409, "Có giờ đã qua hoặc đang chạy. Giờ đó chỉ Quản lý sửa được.")
    ly = body.ly.strip()[:300]
    phan = phan_doi(w, them, bo)
    cu = db.get(M.CaLuot, r.yc["luot"]) if r.yc and r.yc.get("luot") else None
    if r.yc and cu is None:  # yêu cầu chờ duyệt có từ trước khi đếm lượt: thành lượt chờ, không tự duyệt đè lên
        cu = M.CaLuot(week=w, staff_id=me.id, loai="cho", at=dt.datetime.now())
        db.add(cu)
        db.flush()
    if cu and cu.loai == "cho":  # Sửa yêu cầu đang chờ: vẫn là lượt đó, không tính thêm
        cu.them, cu.bo, cu.ly = them, bo, ly
        r.yc = {"them": them, "bo": bo, "ly": ly, "at": dt.datetime.now().isoformat(timespec="minutes"), "luot": cu.id}
        ghi(db, T, me.label, f"Sửa yêu cầu đổi giờ: {phan}")
        db.commit()
        return {"ok": True, "tuDuyet": False}
    n = dem_luot(db, w, me.id)
    if n >= L["toiDa"]:
        raise HTTPException(409, HET_LUOT)
    if n < L["tuDuyet"]:
        truoc = {"sel": list(r.sel or []), "rieng": dict(r.rieng or {}), "tang": list(r.tang or [])}
        ap_doi(r, them, bo)
        db.flush()
        thieu = [k for k in bo if so_nguoi(db, w, k) < can_cua(k, L["can"])]
        x = M.CaLuot(week=w, staff_id=me.id, loai="tu-duyet", them=them, bo=bo, ly=ly, truoc=truoc, thieu=thieu or None, at=dt.datetime.now())
        db.add(x)
        db.flush()
        r.yc, r.yc_kq = None, {"tt": "ok", "ai": "Tự duyệt", "tuDuyet": True, "luot": x.id}
        db.add(M.CaChange(week=w, staff_id=me.id, txt=f"Tự duyệt (lượt {n + 1}/{L['toiDa']}): {phan}"[:200]))
        ghi(db, T, me.label, f"Đổi giờ, tự duyệt (lượt {n + 1}/{L['toiDa']}): {phan}" + (f" · làm thiếu người {doi_txt(w, thieu)}" if thieu else ""))
        db.commit()
        return {"ok": True, "tuDuyet": True, "luot": x.id, "txt": phan}
    x = M.CaLuot(week=w, staff_id=me.id, loai="cho", them=them, bo=bo, ly=ly, at=dt.datetime.now())
    db.add(x)
    db.flush()
    r.yc = {"them": them, "bo": bo, "ly": ly, "at": dt.datetime.now().isoformat(timespec="minutes"), "luot": x.id}
    r.yc_kq = None
    ghi(db, T, me.label, f"Xin đổi giờ (lượt {n + 1}/{L['toiDa']}, chờ Quản lý duyệt): {phan}")
    db.commit()
    return {"ok": True, "tuDuyet": False}


class HoanTacDoiIn(BaseModel):
    tuan: str
    luot: int


QL_VUA_SUA = "Quản lý vừa sửa lịch này, không hoàn tác được. Nhắn Quản lý nếu cần đổi lại."


@router.post("/hoan-tac-doi")
def hoan_tac_doi(body: HoanTacDoiIn, db: Session = Depends(get_db), me: Me = Depends(gv_ca), T: int = Depends(today)):
    """Q10 thầy: "cho 10 giây hoàn tác". Trả lịch về đúng như trước lần tự duyệt và trả lượt. Lịch đã đổi thêm sau đó thì thôi."""
    w = doc_tuan(body.tuan, T)
    x = db.get(M.CaLuot, body.luot)
    r = db.get(M.CaReg, (w, me.id))
    if not x or not r or x.staff_id != me.id or x.week != w or x.loai != "tu-duyet" or not x.truoc:
        raise HTTPException(409, "Không còn gì để hoàn tác.")
    if dt.datetime.now() - x.at > HOAN_TAC_TU_DUYET:
        raise HTTPException(409, "Đã quá thời gian Hoàn tác.")
    cu = db.scalar(select(M.CaLuot).where(M.CaLuot.week == w, M.CaLuot.staff_id == me.id).order_by(M.CaLuot.id.desc()))
    if cu is None or cu.id != x.id or r.yc:
        raise HTTPException(409, "Lịch đã đổi thêm sau lần đó, không hoàn tác được.")
    # Uỷ ban lượt 33 (BÍ THƯ 19/12): chỉ trả lại đúng các ô GV vừa đổi; giờ Quản lý thêm ở ô khác giữ nguyên.
    # Quản lý đã sửa chính các ô đó (thêm lại, bỏ, đổi hệ số, tăng ca) sau lần đổi thì không hoàn tác.
    sel, rieng, tang = set(r.sel or []), {str(k): v for k, v in (r.rieng or {}).items()}, set(r.tang or [])
    t_sel, t_rieng, t_tang = set(x.truoc["sel"]), {str(k): v for k, v in x.truoc["rieng"].items()}, set(x.truoc["tang"])
    sau_luot = lambda k: ((k in x.them), t_rieng.get(str(k)) if k in x.them else None, k in x.them and k in t_tang)  # noqa: E731
    if any((k in sel, rieng.get(str(k)), k in tang) != sau_luot(k) for k in [*x.them, *x.bo]):
        raise HTTPException(409, QL_VUA_SUA)
    for k in [*x.them, *x.bo]:
        sel.discard(k), rieng.pop(str(k), None), tang.discard(k)
        if k in t_sel:
            sel.add(k)
        if str(k) in t_rieng:
            rieng[str(k)] = t_rieng[str(k)]
        if k in t_tang:
            tang.add(k)
    r.sel, r.rieng, r.tang = sorted(sel), rieng, sorted(tang)
    x.loai = "hoan-tac"
    r.yc_kq = None
    phan = phan_doi(w, x.them, x.bo)
    db.add(M.CaChange(week=w, staff_id=me.id, txt=f"Hoàn tác lần tự duyệt: {phan}"[:200]))
    ghi(db, T, me.label, f"Hoàn tác đổi giờ tự duyệt, trả lượt: {phan}")
    db.commit()
    return {"ok": True}


@router.post("/rut-doi")
def rut_doi(body: TuanIn, db: Session = Depends(get_db), me: Me = Depends(gv_ca), T: int = Depends(today)):
    """Q5: rút trước khi Quản lý xử lý thì không trừ lượt."""
    w = doc_tuan(body.tuan, T)
    r = db.get(M.CaReg, (w, me.id))
    if r and r.yc:
        x = db.get(M.CaLuot, r.yc["luot"]) if r.yc.get("luot") else None
        if x and x.loai == "cho":
            x.loai = "rut"
        r.yc = None
        ghi(db, T, me.label, "Rút yêu cầu đổi giờ")
        db.commit()
    return {"ok": True}


# ---------------------------------------------------------------- xin nghỉ sớm (đề xuất BÍ THƯ cho Q8)
class NghiSomIn(BaseModel):
    tuan: str
    ks: list[int]
    ly: str = ""


def _ns_json(x: M.CaNghiSom, w: dt.date, hom_nay: dt.date) -> dict:
    return {"id": x.id, "ks": x.ks, "txt": doi_txt(w, x.ks), "ly": x.ly, "tt": x.tt, "ai": x.ai, "lyQl": x.ly_ql, "luc": luc_txt(x.at, hom_nay)}


@router.post("/xin-nghi-som")
def xin_nghi_som(body: NghiSomIn, db: Session = Depends(get_db), me: Me = Depends(gv_ca), T: int = Depends(today)):
    """GV đang trong ca xin nghỉ sớm: ô đầu là ô đang chạy, các ô sau phải liền nhau, cùng ngày, đang có trong lịch.
    Bắt buộc lý do. Chờ Quản lý duyệt. Không tính lượt đổi giờ."""
    w = doc_tuan(body.tuan, T)
    if not khoa(db, w):
        raise HTTPException(409, "Lịch chưa chốt.")
    r = db.get(M.CaReg, (w, me.id))
    ks = sach(body.ks)
    luc = bay_gio()
    if not r or not ks or any(k not in (r.sel or []) for k in ks):
        raise HTTPException(400, "Chỉ xin nghỉ sớm được ở giờ đang có trong lịch.")
    if not dang_chay(w, ks[0], luc):
        raise HTTPException(409, "Xin nghỉ sớm chỉ dùng khi đang trong giờ làm. Giờ chưa tới thì bấm Xin đổi giờ.")
    if any(b != a + 1 for a, b in zip(ks, ks[1:])):
        raise HTTPException(400, "Các giờ nghỉ phải liền nhau.")
    ly = body.ly.strip()[:300]
    if len(ly) < 3:
        raise HTTPException(422, "Cần ghi lý do xin nghỉ sớm.")
    if db.scalar(select(M.CaNghiSom).where(M.CaNghiSom.week == w, M.CaNghiSom.staff_id == me.id, M.CaNghiSom.tt == "cho")):
        raise HTTPException(409, "Đang có một lần xin nghỉ sớm chờ Quản lý duyệt.")
    db.add(M.CaNghiSom(week=w, staff_id=me.id, ks=ks, ly=ly, at=dt.datetime.now()))
    ghi(db, T, me.label, f"Xin nghỉ sớm {doi_txt(w, ks)} · lý do: {ly}")
    db.commit()
    return {"ok": True}


class NghiSomIdIn(BaseModel):
    tuan: str
    id: int


@router.post("/rut-nghi-som")
def rut_nghi_som(body: NghiSomIdIn, db: Session = Depends(get_db), me: Me = Depends(gv_ca), T: int = Depends(today)):
    x = db.get(M.CaNghiSom, body.id)
    if x and x.staff_id == me.id and x.tt == "cho":
        x.tt = "rut"
        ghi(db, T, me.label, "Rút yêu cầu nghỉ sớm")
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
    x = db.get(M.CaLuot, r.yc["luot"]) if r.yc.get("luot") else None
    if x and x.loai == "cho":
        x.loai = "ql-duyet" if body.ok else "tu-choi"  # Q4: từ chối vẫn trừ lượt
    if body.ok:
        y = r.yc
        ap_doi(r, y["them"], y["bo"], body.hs)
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


class DuyetNghiSomIn(BaseModel):
    tuan: str
    id: int
    ok: bool
    ly: str = ""


@router.post("/duyet-nghi-som")
def duyet_nghi_som(body: DuyetNghiSomIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    """Đồng ý: bỏ các giờ đó khỏi lịch GV (như Quản lý sửa lịch), không trừ lượt. Từ chối: lịch giữ nguyên, GV thấy lý do."""
    w = doc_tuan(body.tuan, T)
    x = db.get(M.CaNghiSom, body.id)
    p = db.get(CM.Staff, x.staff_id) if x else None
    if not x or x.week != w or x.tt != "cho" or not p:
        raise HTTPException(404, "Không còn yêu cầu này")
    ly = body.ly.strip()[:300]
    x.tt, x.ai, x.ly_ql, x.xu_ly_at = ("ok" if body.ok else "no"), me.name, ly or None, dt.datetime.now()
    txt = doi_txt(w, x.ks)
    if body.ok:
        r = db.get(M.CaReg, (w, x.staff_id))
        if r:
            ap_doi(r, [], [k for k in x.ks if k in (r.sel or [])])
        kq = f"Nghỉ sớm, {me.name} đồng ý: bỏ {txt}"
    else:
        kq = f"Nghỉ sớm, {me.name} từ chối: {txt}" + (f" · {ly}" if ly else "")
    db.add(M.CaChange(week=w, staff_id=x.staff_id, txt=kq[:200]))
    ghi(db, T, me.label, f"{'Đồng ý' if body.ok else 'Từ chối'} cho {p.name} nghỉ sớm {txt}" + (f": {ly}" if ly else ""))
    db.commit()
    return {"ok": True, "ten": p.name}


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


# ---------------------------------------------------------------- luật Quản lý sửa được (BÍ THƯ chốt 20/12)
def _ghi_luat(db: Session, T: int, me: Me):
    return lambda viec: db.add(CM.AuditLog(at=dt.datetime.now(), day=n2d(T), actor=me.label, enrollment_code="", action=LS.VIEC, detail=viec))


@router.get("/luat")
def xem_luat(db: Session = Depends(get_db), me: Me = Depends(nguoi_ca)):
    """Luật đang áp + câu mô tả. Mọi vai đọc được; lịch sử và quyền sửa chỉ Quản lý (Giám đốc có vai ql ở Đăng ký ca)."""
    L = LS.doc(db)
    out = {"luat": L, "macDinh": LS.MAC_DINH, "moTa": LS.mo_ta(L), "ca": [c["ten"] for c in CA], "sua": me.ca_role == "ql"}
    if me.ca_role == "ql":
        hom_nay = n2d(real_today())
        out |= {"gioiHan": LS.GIOI_HAN, "lichSu": LS.lich_su(db, lambda t: luc_txt(t, hom_nay))}
    return out


@router.post("/luat/xem-truoc")
def xem_truoc_luat(body: LS.LuatIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    """Câu mô tả theo số mới, chưa lưu. Hạn mới đã qua thì chỉ cảnh báo, không chặn (BÍ THƯ 20/12 d)."""
    moi = LS.kiem(body)
    w = tuan_dang_ky(n2d(T))
    canh = []
    if not khoa(db, w) and bay_gio() > han_gui(w, moi["hanGio"]) and moi["hanGio"] != LS.doc(db)["hanGio"]:
        canh.append(f"Hạn gửi lịch tuần {ten_tuan(w)} sẽ là {han_txt(w, moi['hanGio'])}, đã qua. GV gửi từ giờ sẽ bị ghi là gửi trễ.")
    return {"moTa": LS.mo_ta(moi), "doi": LS.doi_txt(LS.doc(db), moi), "canhBao": canh}


@router.post("/luat/sua")
def sua_luat(body: LS.LuatIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    """Áp ngay từ lúc xác nhận, không hồi tố. Có Hoàn tác 10 giây (người vừa sửa)."""
    doi = LS.luu(db, me.label, LS.kiem(body), _ghi_luat(db, T, me))
    db.commit()
    return {"ok": True, "doi": doi}


@router.post("/luat/hoan-tac")
def hoan_tac_luat(db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    LS.hoan_tac(db, me.label, _ghi_luat(db, T, me))
    db.commit()
    return {"ok": True}


_ = CA  # các ca nằm ở luat.py
