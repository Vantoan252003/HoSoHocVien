"""Các API ghi. Mọi lần ghi: kiểm tra lại ở máy chủ → ghi → ghi nhật ký → tăng số phiên bản dữ liệu."""
from __future__ import annotations

import datetime as dt
import logging
import re
import unicodedata
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from . import models as M
from ..core.db import get_db
from .deps import Me, current_user, real_today, require, require_ql, today, world
from . import checks, san_pham, tro_ly
from .engine import World, bump_rev
from .rules import CODE_RE, DEFAULT_PACKAGE, EXTRA_KINDS, PACKAGES, REG_LABEL, RES_MAX, d2n, fmt, fmt_s, n2d, norm_phone

router = APIRouter(prefix="/api", tags=["Ghi"])
Kind = Literal["Nghỉ lễ", "Bảo trì", "Đền bù", "Tặng thêm"]


def log(db: Session, T: int, me: Me, code: str, action: str, detail: str) -> None:
    db.add(M.AuditLog(day=n2d(T), actor=me.label, enrollment_code=code or "", action=action, detail=detail))


def done(db: Session) -> None:
    bump_rev(db)
    db.commit()


def enr_or_404(w: World, eid: int):
    h = w.E.get(eid)
    if not h:
        raise HTTPException(404, "Không thấy hồ sơ")
    return h


def merge_students(db: Session, src: int, dst: int) -> None:
    if src == dst:
        return
    db.execute(update(M.Enrollment).where(M.Enrollment.student_id == src).values(student_id=dst))
    s = db.get(M.Student, src)
    d = db.get(M.Student, dst)
    if s and d and not d.salutation and s.salutation:
        d.salutation = s.salutation
    db.flush()
    if s:
        db.delete(s)


# ================================================================ hồ sơ mới / gia hạn
class NewIn(BaseModel):
    regType: Literal["first", "renewal"] = "first"
    previousId: int | None = None
    fb: str = ""
    gmail: str = ""
    fullName: str = ""
    phone: str = ""
    goi: str = DEFAULT_PACKAGE
    course: str | None = None
    studyPath: str = ""
    rd: str | None = None
    sd: str | None = None
    salutation: str | None = None  # 13/12: Sales chọn xưng hô lúc Tạo hồ sơ ⇒ ghi vào students.salutation (không gửi = giữ nguyên)
    mon: int | None = None  # 15/12: món đã chọn trong bảng Sản phẩm & giá (goi = gói món đó tính ngày theo)
    # 19/12 thầy (câu 28): phiếu chốt gửi kèm địa chỉ giao hàng và ghi chú đơn có loại ⇒ web Sales (don.py). Trống thì không gửi.
    # ghiChu: [{"loai": "van-don"|"thanh-toan"|"don-hoc"|"khac", "noiDung": "…"}]; Trợ lý bản cũ gửi một chuỗi ⇒ loại Khác.
    # Uỷ ban lượt 31: nhận mọi dạng, don.py kiểm và báo lỗi tiếng Việt (pydantic báo tiếng Anh)
    diaChi: Any = ""
    khuVuc: Any = ""
    ghiChu: Any = None
    # 19/12 SCT mục 10: khách trả một phần học phí (học ngay, nợ phần sau). Trả đủ thì không gửi. tra_not.py kiểm, báo tiếng Việt.
    daTra: Any = None
    conLai: Any = None
    hanTraNot: Any = None


def _kiem_moi(db: Session, w: World, body: NewIn, T: int) -> dict:
    """check_new + luật 15/12: hồ sơ mới chỉ được gói chưa nghỉ hưu, hay món đang bán."""
    k = checks.check_new(w, body.model_dump(), T)
    if "goi" not in k["errors"]:
        x = san_pham.loi_goi_moi(db, body.goi, body.mon)
        if x:
            k["errors"]["goi"] = x
    from . import don  # don.py dùng log/done của tệp này

    try:
        k["diaChi"] = don.kiem_dia_chi(body.diaChi, body.khuVuc)
    except HTTPException as exc:
        k["errors"]["diaChi"] = exc.detail
    try:
        k["ghiChu"] = don.chuan_ghi_chu(body.ghiChu)
    except HTTPException as exc:
        k["errors"]["ghiChu"] = exc.detail
    from . import tra_not

    try:
        k["traNot"] = tra_not.kiem_tra_not(body.daTra, body.conLai, body.hanTraNot)
    except HTTPException as exc:
        k["errors"]["traNot"] = exc.detail
    return k


def _check_new_out(k: dict) -> dict:
    return {"errors": k["errors"], "warnings": k["warnings"], "code": k["code"], "preview": k["preview"]}


def _sid_cua_ho_so_moi(w: World, body: NewIn, k: dict) -> int | None:
    """Học viên mà hồ sơ mới sẽ gắn vào (cùng cách chọn với create): gia hạn ⇒ người của hồ sơ cũ; còn lại ⇒ theo Gmail."""
    prev = k.get("prev")
    return prev.sid if body.regType == "renewal" and prev else checks.sid_of_gmail(w, body.gmail)


# 19/12 thầy: "GV ko có quyền" kích hoạt khoá. Kích hoạt = điền ngày bắt đầu cho khoá chưa có (Trợ lý, sửa hồ sơ, tạo hồ sơ kèm ngày bắt đầu).
KHONG_KICH_HOAT_GV = "GV không có quyền kích hoạt khoá học. Báo CSKH, Sales hoặc Quản lý kích hoạt."  # Uỷ ban lượt 34 (ĐẸP)


def gv_kich_hoat(me: Me, sd_cu: int | None, sd_moi: int | None) -> bool:
    """19/12 thầy "GV ko có quyền"; BÍ THƯ chốt sau Uỷ ban lượt 34: xoá hay đổi ngày bắt đầu đã có cũng là huỷ / kích hoạt lại ⇒ GV
    không điền, không xoá, không đổi ngày bắt đầu. Các ô khác GV vẫn sửa."""
    return me.role == "gv" and sd_moi != sd_cu


@router.post("/enrollments/check")
def check_new(body: NewIn, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    k = _kiem_moi(db, w, body, T)
    if gv_kich_hoat(me, None, k.get("sd")):
        k["errors"]["sd"] = KHONG_KICH_HOAT_GV
    sid = _sid_cua_ho_so_moi(w, body, k)
    # xưng hô đã có của người này (gia hạn / Gmail cũ) ⇒ khung Tạo hồ sơ điền sẵn, ưu tiên hơn máy đoán
    return {**_check_new_out(k), "salutation": (w.salutation.get(sid) if sid is not None else None) or None}


@router.post("/enrollments")
def create(body: NewIn, db: Session = Depends(get_db), me: Me = Depends(require("gv", "cskh", "sales")), w: World = Depends(world), T: int = Depends(today)):
    k = _kiem_moi(db, w, body, T)
    if gv_kich_hoat(me, None, k.get("sd")):
        raise HTTPException(403, KHONG_KICH_HOAT_GV)
    if k["errors"]:
        raise HTTPException(422, {"message": "Còn ô chưa đúng.", "errors": k["errors"]})
    xung = chuan_xung_ho(body.salutation) if (body.salutation or "").strip() else None  # sai dạng ⇒ 422 TRƯỚC khi tạo gì
    prev = k["prev"]
    if body.regType == "renewal" and prev:
        sid = prev.sid
    else:
        sid = checks.sid_of_gmail(w, body.gmail)
    if sid is None:
        s = M.Student()
        db.add(s)
        db.flush()
        sid = s.id
    code = k["code"]
    e = M.Enrollment(
        code=code, base_code=code, student_id=sid, fb_name=body.fb.strip(), full_name=body.fullName.strip(), gmail=body.gmail.strip(),
        phone=norm_phone(body.phone), package_code=body.goi, course_name=body.course or None, study_path=body.studyPath or "",
        reg_type=body.regType, registered_on=n2d(k["rd"]), start_on=n2d(k["sd"]), bonus_days=None,
        previous_enrollment_id=prev.id if prev and body.regType == "renewal" else None, created_via="web", created_by=me.label,
    )
    db.add(e)
    db.flush()
    from . import don, tra_not

    don.luu_tu_tao_ho_so(db, e.id, me.label, *k["diaChi"], k["ghiChu"])
    tra_not.luu_tu_tao_ho_so(db, e.id, me.label, k.get("traNot"))
    db.execute(delete(M.ReleasedCode).where(M.ReleasedCode.code == code))
    log(db, T, me, code, "create", f"tạo hồ sơ {code} ({REG_LABEL[body.regType].lower()}, gói {body.goi}{_ten_mon(db, body.mon)})"
        + (f", {tra_not.chu_tra_not(k['traNot'])}" if k.get("traNot") else ""))
    if xung:
        dat_xung_ho(db, T, me, sid, xung, code)
    done(db)
    return {"id": e.id, "code": code, "studentId": sid, "pancakeNote": (k["preview"] or {}).get("pancakeNote", "")}


def _ten_mon(db: Session, mon: int | None) -> str:
    p = db.get(san_pham.Product, mon) if mon is not None else None
    return f", gói {p.name}" if p else ""


# ================================================================ sửa hồ sơ
class EditIn(BaseModel):
    fb: str
    gmail: str | None = None
    phone: str = ""
    fullName: str = ""
    studyPath: str = ""
    course: str | None = None
    rd: str | None = None
    sd: str | None = None
    note: str = ""


def _edit_out(k):
    return {kk: v for kk, v in k.items() if kk in ("error", "changes", "warnings", "endOldText", "endNewText", "noChange")}


@router.post("/enrollments/{eid}/check-edit")
def check_edit(eid: int, body: EditIn, me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    h = enr_or_404(w, eid)
    k = checks.check_edit(w, h, body.model_dump(), T)
    if not k.get("error") and gv_kich_hoat(me, h.sd, k.get("sd")):
        k["error"] = KHONG_KICH_HOAT_GV
    return _edit_out(k)


@router.patch("/enrollments/{eid}")
def edit(eid: int, body: EditIn, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    h = enr_or_404(w, eid)
    k = checks.check_edit(w, h, body.model_dump(), T)
    if k["error"]:
        raise HTTPException(422, k["error"])
    if gv_kich_hoat(me, h.sd, k.get("sd")):
        raise HTTPException(403, KHONG_KICH_HOAT_GV)
    e = db.get(M.Enrollment, eid)
    if k["sd"] != h.sd:
        db.execute(delete(M.Reminder).where(M.Reminder.enrollment_id == eid, M.Reminder.task_key == "hoc"))
    e.fb_name, e.phone, e.full_name, e.study_path = k["fb"], k["phone"], body.fullName.strip(), body.studyPath or ""
    e.gmail, e.course_name, e.registered_on, e.start_on = k["gmail"], body.course or None, n2d(k["rd"]), n2d(k["sd"])
    if k.get("mergeInto"):
        merge_students(db, h.sid, k["mergeInto"])
    log(db, T, me, h.code, "edit", f"sửa hồ sơ {h.code}: {'; '.join(k['changes'])}" + (f" ({body.note.strip()})" if body.note.strip() else ""))
    done(db)
    return {"ok": True, "endNew": k["endNewText"], "studentId": k.get("mergeInto") or h.sid}


# ================================================================ mở lại khoá hết hạn kích hoạt (18/12)
class MoLaiIn(BaseModel):
    reason: str = Field(default="", max_length=300)


@router.post("/enrollments/{eid}/mo-kich-hoat")
def reopen_activation(eid: int, body: MoLaiIn, db: Session = Depends(get_db), me: Me = Depends(require_ql), w: World = Depends(world),
                      T: int = Depends(today)):
    """18/12 thầy: khoá "Hết hạn kích hoạt" chỉ Quản lý mở lại, bắt buộc lý do. Mở lại xong khoá về "Chưa kích hoạt",
    kích hoạt như thường, không tính hạn mới."""
    h = enr_or_404(w, eid)
    reason = body.reason.strip()
    if len(reason) < 3:
        raise HTTPException(422, "Cần ghi lý do mở lại.")
    if not h.het_han_kh(T):
        raise HTTPException(409, "Khoá này không ở trạng thái Hết hạn kích hoạt.")
    db.add(M.ActivationReopen(enrollment_id=eid, deadline_on=n2d(h.han_kh), reopened_by=me.label, reopened_on=n2d(T), reason=reason))
    log(db, T, me, h.code, "activate-reopen", f"mở lại kích hoạt khoá {h.code} (hết hạn kích hoạt ngày {fmt(h.han_kh)}): {reason}")
    done(db)
    return {"ok": True}


MO_LAI_HOAN_TAC = dt.timedelta(seconds=30)  # web cho Hoàn tác 10 giây; máy chủ chừa thêm cho đường truyền


@router.post("/enrollments/{eid}/mo-kich-hoat/hoan-tac")
def undo_reopen_activation(eid: int, db: Session = Depends(get_db), me: Me = Depends(require_ql), w: World = Depends(world), T: int = Depends(today)):
    """18/12 BÍ THƯ: nút Mở lại ghi thật vào CSDL ⇒ xác nhận đỏ + 10 giây Hoàn tác. Chỉ đúng người vừa mở, khoá chưa kích hoạt."""
    h = enr_or_404(w, eid)
    r = db.scalar(select(M.ActivationReopen).where(M.ActivationReopen.enrollment_id == eid))
    if not r:
        return {"ok": True}
    if r.reopened_by != me.label or dt.datetime.now() - r.created_at > MO_LAI_HOAN_TAC or h.sd is not None:
        raise HTTPException(409, "Đã quá thời gian Hoàn tác, hoặc khoá đã được kích hoạt.")
    db.delete(r)
    log(db, T, me, h.code, "activate-reopen-undo", f"hoàn tác mở lại kích hoạt khoá {h.code}")
    done(db)
    return {"ok": True}


# ================================================================ đổi Gmail
class GmailIn(BaseModel):
    new: str
    reason: str


@router.post("/enrollments/{eid}/check-gmail")
def check_gmail(eid: int, body: GmailIn, me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    k = checks.check_gmail(w, enr_or_404(w, eid), body.new, body.reason, T)
    k.pop("targetIds", None)
    return k


@router.post("/enrollments/{eid}/gmail")
def change_gmail(eid: int, body: GmailIn, db: Session = Depends(get_db), me: Me = Depends(require("gv")), w: World = Depends(world), T: int = Depends(today)):
    c = enr_or_404(w, eid)
    k = checks.check_gmail(w, c, body.new, body.reason, T)
    if k["error"] is not None:
        raise HTTPException(422, k["error"] or "Nhập Gmail mới.")
    new, old = body.new.strip(), c.gmail.strip()
    db.execute(update(M.Enrollment).where(M.Enrollment.id.in_(k["targetIds"])).values(gmail=new))
    db.add(M.GmailChange(enrollment_id=c.id, old_gmail=old, new_gmail=new, reason=body.reason.strip(), changed_by=me.label, day=n2d(T)))
    if k.get("mergeInto"):
        merge_students(db, c.sid, k["mergeInto"])
    log(db, T, me, c.code, "gmail", f"đổi Gmail {c.code}: {old or '—'} → {new} ({body.reason.strip()})"
        + (" · cấp quyền Gmail mới, gỡ Gmail cũ" if k["grant"] else " · gỡ Gmail cũ"))
    done(db)
    return {"ok": True, "count": len(k["targetIds"]), "studentId": k.get("mergeInto") or c.sid}


# ================================================================ ghi chú, xưng hô
class NoteIn(BaseModel):
    body: str = Field(min_length=1, max_length=4000)


@router.post("/enrollments/{eid}/notes")
def add_note(eid: int, body: NoteIn, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    enr_or_404(w, eid)
    if not body.body.strip():
        raise HTTPException(422, "Gõ ghi chú trước đã.")
    db.add(M.Note(enrollment_id=eid, body=body.body.strip(), author=me.label, day=n2d(T)))
    done(db)
    return {"ok": True}


# 13/12 thầy: xưng hô là trình đơn thả xuống + mục "Khác" gõ tay ("Bom" là dùng được ngay). Lưu theo NGƯỜI ở students.salutation,
# không tạo kho riêng. Một cửa ghi duy nhất (dat_xung_ho) cho Sales lúc Tạo hồ sơ, CSKH ở trang Việc, và màn GV sửa xưng hô sau này.
XUNG_HO_TOI_DA = 20
# Danh xưng quen gõ hoa ("Chị") ⇒ lưu chữ thường, vì câu mẫu tra theo "chị", "em"… Tên riêng và "Sr" giữ nguyên chữ người gõ.
DANH_XUNG = {"cô", "chú", "anh", "chị", "em", "bạn", "bác", "con", "cha", "mẹ", "ba", "bố", "má", "sơ", "sư cô", "sư thầy", "thầy", "ông", "bà",
             "dì", "cậu", "mợ", "thím", "dượng"}
_XUNG_HO_HOP_LE = re.compile(r"[^\W\d_][\w .'\-]*")  # bắt đầu bằng chữ; chỉ gồm chữ, số, dấu cách, chấm, nháy, gạch


def chuan_xung_ho(v) -> str:
    """Cắt khoảng trắng thừa, chặn rỗng, giới hạn độ dài. Giữ nguyên hoa thường của tên riêng ("Bom", "Sr")."""
    x = " ".join(unicodedata.normalize("NFC", str(v or "")).split())
    if not x:
        raise HTTPException(422, "Chưa chọn cách xưng hô.")
    if len(x) > XUNG_HO_TOI_DA:
        raise HTTPException(422, f"Xưng hô dài quá {XUNG_HO_TOI_DA} ký tự.")
    if "_" in x or not _XUNG_HO_HOP_LE.fullmatch(x):
        raise HTTPException(422, "Xưng hô chỉ gồm chữ (vd anh, sư cô, Sr, Bom).")
    return x.lower() if x.lower() in DANH_XUNG else x


def dat_xung_ho(db: Session, T: int, me: Me, sid: int, value, code: str = "") -> bool:
    """Ghi xưng hô cho một học viên. Có đổi thì ghi nhật ký (ai, lúc nào, từ gì sang gì) và trả True; không đổi thì không ghi gì."""
    s = db.get(M.Student, sid)
    if not s:
        raise HTTPException(404, "Không thấy học viên")
    moi, cu = chuan_xung_ho(value), s.salutation or ""
    if moi == cu:
        return False
    s.salutation = moi
    log(db, T, me, code, "salutation", f"đổi xưng hô học viên #{sid}: {('“' + cu + '”') if cu else 'chưa có'} → “{moi}”")
    return True


class SalutIn(BaseModel):
    value: str


@router.post("/students/{sid}/salutation")
def set_salutation(sid: int, body: SalutIn, db: Session = Depends(get_db), me: Me = Depends(current_user), T: int = Depends(today)):
    code = db.scalar(select(M.Enrollment.code).where(M.Enrollment.student_id == sid).order_by(M.Enrollment.id.desc()).limit(1)) or ""
    doi = dat_xung_ho(db, T, me, sid, body.value, code)
    if doi:
        done(db)
    return {"ok": True, "value": db.get(M.Student, sid).salutation, "changed": doi}


# ================================================================ bảo lưu
class ResIn(BaseModel):
    s: str | None = None
    e: str | None = None
    reason: str = ""


def _bao_tro_ly(db: Session, h, viec: str, me: Me, T: int, dau: int | None = None) -> str | None:
    """14/12: bảo lưu đã lưu xong (sau done) thì báo Trợ lý lo tag. Hỏng gì ở đây cũng không được làm hỏng việc lưu.
    Trả dòng nhắc làm tay cho người vừa lưu, hoặc None khi Trợ lý đã nhận. dau: ngày bắt đầu đợt vừa chốt."""
    try:
        dot = db.execute(select(M.Reservation.start_on, M.Reservation.end_on)
                         .where(M.Reservation.enrollment_id == h.id, M.Reservation.status == "approved").order_by(M.Reservation.start_on)).all()
        if tro_ly.bao_luu_doi(h.code, viec, [[s.isoformat(), e.isoformat()] for s, e in dot], me.label):
            return None
    except Exception:  # noqa: BLE001
        logging.getLogger("tro_ly").exception("báo bảo lưu sang Trợ lý")
    if viec in ("sua", "xoa"):
        return "Đã lưu, nhưng chưa báo được Trợ lý. Kiểm lại tag Bảo lưu trên Pancake."
    return "Đã lưu, nhưng chưa báo được Trợ lý. Gắn tay tag Bảo lưu trên Pancake" + (f" vào ngày {fmt_s(dau)}." if dau is not None and dau > T else ".")


def _dot_dang_co(db: Session, eid: int) -> list[M.Reservation]:
    """Khoá hồ sơ rồi đọc lại các đợt đang có: hai lần bấm Chốt sát nhau phải chờ nhau, lần sau thấy đợt lần trước vừa lưu."""
    db.execute(select(M.Enrollment.id).where(M.Enrollment.id == eid).with_for_update())
    return list(db.scalars(select(M.Reservation).where(M.Reservation.enrollment_id == eid).with_for_update().execution_options(populate_existing=True)))


def _res_out(k):
    return {kk: v for kk, v in k.items() if kk not in ("s", "e", "res")}


@router.post("/enrollments/{eid}/check-reservation")
def check_res(eid: int, body: ResIn, me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    return _res_out(checks.check_reservation(enr_or_404(w, eid), body.s, body.e, T))


@router.post("/enrollments/{eid}/reservations")
def add_res(eid: int, body: ResIn, db: Session = Depends(get_db), me: Me = Depends(require("gv", "cskh")), w: World = Depends(world), T: int = Depends(today)):
    h = enr_or_404(w, eid)
    co = _dot_dang_co(db, eid)
    s, e = checks._day(body.s), checks._day(body.e)
    if s is not None and e is not None:
        cu = next((x for x in co if x.start_on == n2d(s) and x.end_on == n2d(e)), None)
        if cu:  # đúng đợt này đã lưu rồi (bấm hai lần, gửi lại vì mất mạng): không tạo thêm, trả kết quả như lần đầu
            cho = cu.status == "pending"
            nhac = None if cho else _bao_tro_ly(db, h, "them", me, T, s)
            het = (h.end() or 0) + (0 if cho or any(x.id == cu.id for x in h.res) else e - s)
            return {"ok": True, "id": cu.id, "pending": cho, "endNew": fmt(het + (e - s) if cho else het), "days": e - s, "daCo": True, "nhacTag": nhac}
        biet = {x.id for x in h.res}
        chong = next((x for x in co if x.id not in biet and n2d(s) < x.end_on and x.start_on < n2d(e)), None)
        if chong:
            raise HTTPException(422, f"Trùng với đợt {chong.start_on:%d/%m}–{chong.end_on:%d/%m} vừa được lưu.")
    k = checks.check_reservation(h, body.s, body.e, T)
    if k["error"] or k["days"] is None:
        raise HTTPException(422, k["error"] or "Chọn đủ hai ngày.")
    if k["over"] and not body.reason.strip():
        raise HTTPException(422, f"Vượt {RES_MAX} ngày: cần ghi lý do để quản lý duyệt.")
    r = M.Reservation(enrollment_id=eid, start_on=n2d(k["s"]), end_on=n2d(k["e"]), status="pending" if k["over"] else "approved",
                      reason=body.reason.strip(), requested_by=me.label, requested_on=n2d(T), locked_on=None if k["over"] else n2d(T), source="web")
    db.add(r)
    log(db, T, me, h.code, "reservation", f"{'gửi duyệt' if k['over'] else 'chốt'} bảo lưu {fmt_s(k['s'])}–{fmt_s(k['e'])} ({k['days']} ngày)"
        + (f": {body.reason.strip()}" if body.reason.strip() else ""))
    done(db)
    # đợt chờ duyệt chưa có hiệu lực: duyệt xong mới báo
    nhac = None if k["over"] else _bao_tro_ly(db, h, "them", me, T, k["s"])
    return {"ok": True, "id": r.id, "pending": k["over"], "endNew": k["endNewText"], "days": k["days"], "nhacTag": nhac}


@router.post("/reservations/{rid}/check-edit")
def check_res_edit(rid: int, body: ResIn, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world)):
    r = db.get(M.Reservation, rid)
    if not r:
        raise HTTPException(404, "Không thấy đợt bảo lưu")
    return _res_out(checks.check_res_edit(enr_or_404(w, r.enrollment_id), rid, body.s, body.e))


@router.patch("/reservations/{rid}")
def edit_res(rid: int, body: ResIn, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    r = db.get(M.Reservation, rid)
    if not r:
        raise HTTPException(404, "Không thấy đợt bảo lưu")
    h = enr_or_404(w, r.enrollment_id)
    k = checks.check_res_edit(h, rid, body.s, body.e)
    if k["error"]:
        raise HTTPException(422, k["error"])
    if not body.reason.strip():
        raise HTTPException(422, "Cần lý do sửa.")
    old = (fmt_s(k["res"].s), fmt_s(k["res"].e))
    r.start_on, r.end_on, r.edited = n2d(k["s"]), n2d(k["e"]), True
    log(db, T, me, h.code, "reservation-edit", f"sửa bảo lưu đợt {k['index']}: {old[0]}–{old[1]} → {fmt_s(k['s'])}–{fmt_s(k['e'])} ({body.reason.strip()})")
    done(db)
    nhac = _bao_tro_ly(db, h, "sua", me, T) if r.status == "approved" else None
    return {"ok": True, "endNew": k["endNewText"], "nhacTag": nhac}


class ReasonIn(BaseModel):
    reason: str = Field(min_length=1, max_length=500)


@router.post("/reservations/{rid}/delete")
def delete_res(rid: int, body: ReasonIn, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    r = db.get(M.Reservation, rid)
    if not r:
        raise HTTPException(404, "Không thấy đợt bảo lưu")
    h = enr_or_404(w, r.enrollment_id)
    days, cho = (r.end_on - r.start_on).days, r.status == "pending"
    db.execute(delete(M.Reminder).where(M.Reminder.enrollment_id == h.id, M.Reminder.task_key == f"bl:{rid}"))
    db.delete(r)
    log(db, T, me, h.code, "reservation-delete", f"xoá bảo lưu {r.start_on:%d/%m}–{r.end_on:%d/%m} ({days} ngày"
        + (", đang chờ duyệt" if cho else "") + f"): {body.reason.strip()}")
    done(db)
    nhac = None if cho else _bao_tro_ly(db, h, "xoa", me, T)
    # chỉ báo ngày kết thúc khi nó đổi (bản gốc: ed(h)!==e0)
    e = h.end()
    new_end = None if cho or not h.pkg["res"] or e is None or not days else e - days
    return {"ok": True, "endNew": None if new_end is None else fmt(new_end), "nhacTag": nhac}


@router.post("/reservations/{rid}/approve")
def approve_res(rid: int, db: Session = Depends(get_db), me: Me = Depends(require_ql), w: World = Depends(world), T: int = Depends(today)):
    r = db.get(M.Reservation, rid)
    if not r or r.status != "pending":
        raise HTTPException(404, "Đợt này không còn chờ duyệt")
    h = enr_or_404(w, r.enrollment_id)
    days = (r.end_on - r.start_on).days
    r.status, r.locked_on, r.approved_by, r.approved_on = "approved", n2d(T), me.label, n2d(T)
    idx = next((i + 1 for i, b in enumerate(h.res_sorted()) if b.id == rid), "?")
    log(db, T, me, h.code, "reservation-approve", f"duyệt bảo lưu vượt quyền đợt {idx}: {r.start_on:%d/%m}–{r.end_on:%d/%m}, tổng {h.tla() + days}/{RES_MAX} ngày")
    done(db)
    nhac = _bao_tro_ly(db, h, "duyet", me, T, d2n(r.start_on))
    return {"ok": True, "nhacTag": nhac, "endNew": fmt((h.end() or 0) + days), "s": r.start_on.isoformat(), "e": r.end_on.isoformat(),
            "newEndIso": n2d((h.end() or 0) + days).isoformat(), "enrollmentId": h.id,
            "salutation": (db.get(M.Student, h.sid).salutation if h.sid else None)}  # để soạn tin báo học viên (hangVua bản gốc)


@router.post("/reservations/{rid}/reject")
def reject_res(rid: int, body: ReasonIn, db: Session = Depends(get_db), me: Me = Depends(require_ql), w: World = Depends(world), T: int = Depends(today)):
    r = db.get(M.Reservation, rid)
    if not r or r.status != "pending":
        raise HTTPException(404, "Đợt này không còn chờ duyệt")
    h = enr_or_404(w, r.enrollment_id)
    log(db, T, me, h.code, "reservation-reject", f"không duyệt bảo lưu {r.start_on:%d/%m}–{r.end_on:%d/%m} ({(r.end_on - r.start_on).days} ngày): {body.reason.strip()}")
    db.add(M.ReservationRejection(enrollment_id=r.enrollment_id, start_on=r.start_on, end_on=r.end_on, requested_by=r.requested_by,
                                  requested_on=r.requested_on, rejected_by=me.label, rejected_on=n2d(T), reason=body.reason.strip()[:500]))
    db.delete(r)
    done(db)
    return {"ok": True}


# ================================================================ cộng ngày (một học viên) + đề nghị
class ExtraIn(BaseModel):
    kind: Kind
    days: int
    reason: str
    confirmNoDuplicate: bool = False


@router.post("/enrollments/{eid}/check-extra")
def check_extra(eid: int, body: ExtraIn, me: Me = Depends(current_user), w: World = Depends(world)):
    h = enr_or_404(w, eid)
    k = checks.check_extra(h, body.days, body.reason)
    k["pendingCount"] = h.pending_requests
    return k


@router.post("/enrollments/{eid}/extra-days")
def add_extra(eid: int, body: ExtraIn, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    h = enr_or_404(w, eid)
    k = checks.check_extra(h, body.days, body.reason)
    if k["error"]:
        raise HTTPException(422, k["error"])
    if h.pending_requests and not body.confirmNoDuplicate:
        raise HTTPException(422, "Mã này đang có đề nghị chờ duyệt: tick xác nhận không trùng trước khi gửi.")
    if not me.is_ql:
        db.add(M.ExtraDayRequest(enrollment_id=eid, kind=body.kind, days=k["days"], reason=body.reason.strip(), requested_by=me.label,
                                 requested_by_id=me.id, requested_on=n2d(T)))
        done(db)
        return {"ok": True, "request": True}
    db.add(M.ExtraDay(enrollment_id=eid, kind=body.kind, days=k["days"], reason=body.reason.strip(), added_on=n2d(T), added_by=me.label, source="web"))
    log(db, T, me, h.code, "extra", f"cộng {k['days']} ngày {body.kind.lower()} ({body.reason.strip()}): kết thúc {k['endOldText']} → {k['endNewText']}")
    done(db)
    return {"ok": True, "request": False, "endNew": k["endNewText"]}


@router.post("/extra-days/{xid}/delete")
def remove_extra(xid: int, db: Session = Depends(get_db), me: Me = Depends(require_ql), w: World = Depends(world), T: int = Depends(today)):
    x = db.get(M.ExtraDay, xid)
    if not x or x.source != "web":
        raise HTTPException(404, "Chỉ bỏ được ngày cộng trên web")
    h = enr_or_404(w, x.enrollment_id)
    log(db, T, me, h.code, "extra-delete", f"bỏ {x.days} ngày {x.kind.lower()} đã cộng ({x.reason})")
    db.delete(x)
    done(db)
    e = h.end()  # thế giới đọc trước lúc xoá: trừ ngày vừa bỏ; chưa có ngày bắt đầu thì "—" như fmt bản gốc
    return {"ok": True, "endNew": fmt(None if e is None else e - x.days)}


class ReqEditIn(BaseModel):
    kind: Kind
    days: int
    reason: str


def _own_pending(db: Session, rid: int, me: Me) -> M.ExtraDayRequest:
    r = db.get(M.ExtraDayRequest, rid)
    if not r or r.status != "pending":
        raise HTTPException(409, "Đề nghị này quản lý đã xử lý, không sửa được nữa.")
    if r.requested_by != me.label:
        raise HTTPException(403, "Chỉ người gửi mới sửa / thu hồi được.")
    return r


@router.patch("/requests/{rid}")
def edit_request(rid: int, body: ReqEditIn, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    r = _own_pending(db, rid, me)
    k = checks.check_extra(enr_or_404(w, r.enrollment_id), body.days, body.reason)
    if k["error"]:
        raise HTTPException(422, k["error"])
    r.kind, r.days, r.reason, r.edited_on = body.kind, k["days"], body.reason.strip(), n2d(T)
    done(db)
    return {"ok": True}


@router.post("/requests/{rid}/withdraw")
def withdraw_request(rid: int, db: Session = Depends(get_db), me: Me = Depends(current_user), T: int = Depends(today)):
    r = _own_pending(db, rid, me)
    r.status, r.handled_by, r.handled_on = "withdrawn", me.label, n2d(T)
    done(db)
    return {"ok": True}


@router.post("/requests/{rid}/approve")
def approve_request(rid: int, db: Session = Depends(get_db), me: Me = Depends(require_ql), w: World = Depends(world), T: int = Depends(today)):
    r = db.get(M.ExtraDayRequest, rid)
    if not r or r.status != "pending":
        raise HTTPException(409, "Đề nghị này đã được xử lý.")
    h = enr_or_404(w, r.enrollment_id)
    e0 = h.end()
    db.add(M.ExtraDay(enrollment_id=h.id, kind=r.kind, days=r.days, reason=r.reason, added_on=n2d(T), added_by=r.requested_by, approved_by=me.label, source="web"))
    r.status, r.handled_by, r.handled_on = "approved", me.label, n2d(T)
    log(db, T, me, h.code, "extra-approve", f"duyệt cộng {r.days} ngày {r.kind.lower()} ({r.reason}) theo đề nghị của {r.requested_by.split(' · ')[0]}: "
        f"kết thúc {fmt(e0)} → {fmt((e0 or 0) + r.days)}")
    done(db)
    return {"ok": True, "endNew": fmt((e0 or 0) + r.days)}


@router.post("/requests/{rid}/reject")
def reject_request(rid: int, body: ReasonIn, db: Session = Depends(get_db), me: Me = Depends(require_ql), T: int = Depends(today)):
    r = db.get(M.ExtraDayRequest, rid)
    if not r or r.status != "pending":
        raise HTTPException(409, "Đề nghị này đã được xử lý.")
    r.status, r.reject_reason, r.handled_by, r.handled_on = "rejected", body.reason.strip(), me.label, n2d(T)
    done(db)
    return {"ok": True}


# ================================================================ xoá hồ sơ (cần quản lý duyệt)
@router.post("/enrollments/{eid}/deletion-request")
def ask_delete(eid: int, body: ReasonIn, db: Session = Depends(get_db), me: Me = Depends(current_user), w: World = Depends(world), T: int = Depends(today)):
    h = enr_or_404(w, eid)
    if h.deletion:
        raise HTTPException(409, "Hồ sơ này đã có đề nghị xoá đang chờ duyệt.")
    db.add(M.DeletionRequest(enrollment_id=eid, code=h.code, reason=body.reason.strip(), requested_by=me.label, requested_on=n2d(T)))
    log(db, T, me, h.code, "delete-request", f"đề nghị xoá hồ sơ {h.code}, lý do: {body.reason.strip()}")
    done(db)
    return {"ok": True}


@router.post("/deletion-requests/{did}/approve")
def approve_delete(did: int, db: Session = Depends(get_db), me: Me = Depends(require_ql), w: World = Depends(world), T: int = Depends(today)):
    r = db.get(M.DeletionRequest, did)
    if not r or r.status != "pending" or not r.enrollment_id:
        raise HTTPException(409, "Đề nghị này đã được xử lý.")
    h = enr_or_404(w, r.enrollment_id)
    sid = h.sid
    db.execute(update(M.Enrollment).where(M.Enrollment.previous_enrollment_id == h.id).values(previous_enrollment_id=None))
    db.execute(delete(M.Enrollment).where(M.Enrollment.id == h.id))
    if CODE_RE.match(h.base) and not db.get(M.ReleasedCode, h.base):
        db.add(M.ReleasedCode(code=h.base, released_on=n2d(T)))
    r.status, r.handled_by, r.handled_on, r.enrollment_id = "approved", me.label, n2d(T), None
    db.flush()
    left = db.scalar(select(M.Enrollment.id).where(M.Enrollment.student_id == sid).limit(1))
    if not left:
        db.execute(delete(M.Student).where(M.Student.id == sid))
    log(db, T, me, h.code, "delete", f"duyệt xoá hồ sơ {h.code} (đề nghị của {r.requested_by}, lý do: {r.reason})")
    done(db)
    return {"ok": True, "releasedCode": h.base}


@router.post("/deletion-requests/{did}/reject")
def reject_delete(did: int, db: Session = Depends(get_db), me: Me = Depends(require_ql), T: int = Depends(today)):
    r = db.get(M.DeletionRequest, did)
    if not r or r.status != "pending":
        raise HTTPException(409, "Đề nghị này đã được xử lý.")
    r.status, r.handled_by, r.handled_on = "rejected", me.label, n2d(T)
    log(db, T, me, r.code, "delete-reject", f"không duyệt xoá hồ sơ {r.code} (đề nghị của {r.requested_by})")
    done(db)
    return {"ok": True}


# ================================================================ việc CSKH
class TaskIn(BaseModel):
    enrollmentId: int
    key: str


class LeaveIn(TaskIn):
    reason: str = Field(min_length=1, max_length=200)


def _tro_ly_mark(w: World, body: TaskIn, kq: str, me: Me, lydo: str = "") -> tuple[bool, str]:
    """Gửi dấu về máy chủ Trợ lý (cùng chỗ bản cũ lưu). Trả (đã nhận?, lý do nếu không nhận)."""
    if tro_ly.folder() is None:
        return False, "chưa nối Trợ lý"
    h = enr_or_404(w, body.enrollmentId)
    r = tro_ly.nhac_tay(h.code, tro_ly.old_key(h, body.key), kq, me.label, lydo)
    return (False, r["loi"]) if r.get("loi") else (True, "")


@router.post("/tasks/mark")
def mark(body: TaskIn, db: Session = Depends(get_db), me: Me = Depends(require("cskh")), w: World = Depends(world), T: int = Depends(today)):
    enr_or_404(w, body.enrollmentId)
    why = "đang xem ngày khác"
    if T == real_today():
        ok, why = _tro_ly_mark(w, body, "da", me)
        if ok:
            tro_ly.refresh(db, force=True)
            return {"ok": True, "via": "tro-ly"}
    old = db.scalar(select(M.Reminder).where(M.Reminder.enrollment_id == body.enrollmentId, M.Reminder.task_key == body.key))
    if old:
        old.done_on, old.source, old.marked_by = n2d(T), "manual", me.label
    else:
        db.add(M.Reminder(enrollment_id=body.enrollmentId, task_key=body.key, done_on=n2d(T), source="manual", marked_by=me.label))
    done(db)
    return {"ok": True, "via": "local", "note": f"Trợ lý chưa nhận dấu ({why}): đã lưu ở bản mới, bản cũ không thấy."}


@router.post("/tasks/undo")
def undo(body: TaskIn, db: Session = Depends(get_db), me: Me = Depends(require("cskh")), w: World = Depends(world), T: int = Depends(today)):
    if T == real_today():
        _tro_ly_mark(w, body, "hoan", me)
        tro_ly.refresh(db, force=True)
    db.execute(delete(M.Reminder).where(M.Reminder.enrollment_id == body.enrollmentId, M.Reminder.task_key == body.key, M.Reminder.source == "manual"))
    done(db)
    return {"ok": True}


@router.post("/tasks/leave")
def leave(body: LeaveIn, db: Session = Depends(get_db), me: Me = Depends(require("cskh")), w: World = Depends(world), T: int = Depends(today)):
    """Để lại người này hôm nay (có lý do). Không tính là xong: vẫn nằm trong việc tồn."""
    if T != real_today():
        raise HTTPException(422, "Chỉ để lại được cho hôm nay thật.")
    ok, why = _tro_ly_mark(w, body, "bo", me, body.reason.strip())
    if not ok:
        raise HTTPException(503, f"Trợ lý chưa nhận ({why}) nên chưa lưu được.")
    tro_ly.refresh(db, force=True)
    return {"ok": True}


class HoldIn(BaseModel):
    key: str


@router.post("/video-holds")
def hold(body: HoldIn, db: Session = Depends(get_db), me: Me = Depends(require("cskh"))):
    db.merge(M.VideoHold(task_key=body.key, marked_by=me.label))
    db.commit()
    return {"ok": True}


@router.post("/video-holds/undo")
def unhold(body: HoldIn, db: Session = Depends(get_db), me: Me = Depends(require("cskh"))):
    db.execute(delete(M.VideoHold).where(M.VideoHold.task_key == body.key))
    db.commit()
    return {"ok": True}


# ================================================================ đề xuất bảo lưu từ Pancake
@router.post("/suggestions/{conv}/dismiss")
def dismiss(conv: str, db: Session = Depends(get_db), me: Me = Depends(require("gv", "cskh"))):
    db.merge(M.SuggestionDismissal(conversation_id=conv, dismissed_by=me.label))
    db.commit()
    return {"ok": True}


@router.post("/suggestions/{conv}/restore")
def restore(conv: str, db: Session = Depends(get_db), me: Me = Depends(require("gv", "cskh"))):
    db.execute(delete(M.SuggestionDismissal).where(M.SuggestionDismissal.conversation_id == conv))
    db.commit()
    return {"ok": True}


# ================================================================ cộng ngày hàng loạt
class BulkIn(BaseModel):
    kind: Kind = "Nghỉ lễ"
    days: int | None = None
    reason: str = ""
    mode: Literal["range", "codes"] = "range"
    from_: str | None = Field(None, alias="from")
    to: str | None = None
    packages: list[str] = list(PACKAGES)
    skipReserved: bool = False
    codes: str = ""
    limit: int = 40

    model_config = {"populate_by_name": True}


def _bulk_pick(w: World, b: BulkIn) -> dict:
    return checks.pick_bulk(w, {"mode": b.mode, "from": b.from_, "to": b.to, "packages": b.packages, "skipReserved": b.skipReserved,
                                "codes": b.codes, "reason": b.reason})


@router.post("/bulk/check")
def bulk_check(body: BulkIn, me: Me = Depends(require_ql), w: World = Depends(world), T: int = Depends(today)):
    r = _bulk_pick(w, body)
    n = body.days if body.days and 1 <= body.days <= 365 else None
    return {
        "error": r["error"], "count": len(r["targets"]), "days": n,
        "rows": [{**w.summary(h, T), "end": h.end() and n2d(h.end()).isoformat(), "endNew": n and n2d(h.end() + n).isoformat()} for h in r["targets"][: body.limit]],
        "dup": len(r["dup"]), "missing": r["missing"], "inactive": [h.code for h in r["inactive"]],
    }


@router.post("/bulk")
def bulk_apply(body: BulkIn, db: Session = Depends(get_db), me: Me = Depends(require_ql), w: World = Depends(world), T: int = Depends(today)):
    r = _bulk_pick(w, body)
    if r["error"] or not r["targets"]:
        raise HTTPException(422, r["error"] or "Không có học viên nào.")
    if not body.days or not 1 <= body.days <= 365 or not body.reason.strip():
        raise HTTPException(422, "Cần số ngày (1–365) và lý do.")
    b = M.BulkBatch(kind=body.kind, days=body.days, reason=body.reason.strip(), created_by=me.label, created_on=n2d(T), count=len(r["targets"]))
    db.add(b)
    db.flush()
    db.execute(M.ExtraDay.__table__.insert(), [
        {"enrollment_id": h.id, "kind": body.kind, "days": body.days, "reason": body.reason.strip(), "added_on": n2d(T), "added_by": me.label,
         "batch_id": b.id, "source": "web"} for h in r["targets"]
    ])
    db.execute(M.AuditLog.__table__.insert(), [
        {"at": dt.datetime.now(), "day": n2d(T), "actor": me.label, "enrollment_code": h.code, "action": "bulk",
         "detail": f"cộng {body.days} ngày {body.kind.lower()} hàng loạt ({body.reason.strip()})"} for h in r["targets"]
    ])
    done(db)
    return {"ok": True, "count": len(r["targets"]), "batchId": b.id}


@router.post("/bulk/{bid}/undo")
def bulk_undo(bid: int, db: Session = Depends(get_db), me: Me = Depends(require_ql), w: World = Depends(world), T: int = Depends(today)):
    b = db.get(M.BulkBatch, bid)
    if not b or b.undone_at:
        raise HTTPException(404, "Không thấy đợt cộng này")
    ids = [eid for (eid,) in db.execute(select(M.ExtraDay.enrollment_id).where(M.ExtraDay.batch_id == bid))]
    db.execute(delete(M.ExtraDay).where(M.ExtraDay.batch_id == bid))
    b.undone_at = dt.datetime.now()
    if ids:
        db.execute(M.AuditLog.__table__.insert(), [
            {"at": dt.datetime.now(), "day": n2d(T), "actor": me.label, "enrollment_code": w.E[i].code if i in w.E else "", "action": "bulk-undo",
             "detail": f"hoàn tác cộng {b.days} ngày {b.kind.lower()} hàng loạt ({b.reason})"} for i in ids
        ])
    done(db)
    return {"ok": True, "count": len(ids)}


_ = EXTRA_KINDS  # danh sách loại cộng ngày nằm ở rules.py
