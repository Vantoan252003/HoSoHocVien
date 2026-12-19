"""BÍ THƯ 19/12, việc tồn của thầy: "Thêm module LỊCH SỬ ADD/KICK QUYỀN XEM VIDEOS (trong hồ sơ)".

Lịch theo hồ sơ (chưa phải nhật ký cấp/gỡ thật, không đụng Drive): mốc Bật/Tắt máy tính từ hồ sơ + CSKH bấm Giữ lại / Không cấp.
Tên, mã khoá đều giả; SQLite trong bộ nhớ.
"""
import datetime as dt

from sqlalchemy import select

from app.ho_so import models as M, tra_not, views
from app.ho_so.engine import World
from app.ho_so.rules import d2n, fmt, iso, n2d
from test_tra_not import CSKH, QL, QL2, T, dang_hoc, db, tao  # noqa: F401  (db là fixture)


def test_lich_su_quyen_xem_video_theo_ho_so(db):
    eid = dang_hoc(db, bat_dau=T - 10)  # đăng ký T−20, hẹn học T−10 (xa ⇒ máy cấp đúng ngày bắt đầu)
    tra_not.tam_dung(db, World(db, 2), World(db, 2).E[eid], QL, T - 5, "chưa trả nốt")
    tra_not.mo_lai(db, World(db, 3), World(db, 3).E[eid], QL2, T - 2)
    e = db.get(M.Enrollment, eid)
    db.add(M.VideoHold(task_key=f"het@{e.code}@{iso(T - 1)}", marked_by=CSKH.label))  # Giữ lại ⇒ vẫn bật
    db.add(M.VideoHold(task_key=f"bd@{e.code}@{iso(T - 10)}", marked_by=CSKH.label))  # Không cấp ⇒ vẫn tắt
    db.add(M.VideoHold(task_key=f"het@A99999@{iso(T - 1)}", marked_by="Người khác"))  # khoá khác: không lẫn vào
    db.commit()
    sid = db.scalar(select(M.Enrollment.student_id).where(M.Enrollment.id == eid))
    ls = views.person_detail(db, World(db, 4), sid, T, CSKH.label, "cskh")["lichVideo"]
    assert [(x["ngay"], x["bat"], x["ai"]) for x in ls] == [
        (iso(T - 1), True, CSKH.label),
        (iso(T - 2), True, QL2.label),
        (iso(T - 5), False, QL.label),
        (iso(T - 10), False, CSKH.label),
        (iso(T - 10), True, "Tự động"),
    ]
    assert ls[0]["lyDo"] == f"Giữ lại, không gỡ khi hết hạn ({e.code})" and ls[0]["cskh"]
    assert ls[1]["lyDo"] == f"Mở lại sau tạm dừng – nợ học phí ({e.code})"
    assert ls[2]["lyDo"].startswith("Tạm dừng – nợ học phí từ")
    assert ls[3]["lyDo"] == f"Không cấp khi bắt đầu học ({e.code})"
    assert all(x["ngay"] <= iso(T) for x in ls)  # mốc hết hạn sau này chưa hiện


def _hoc(db, rd, sd, **kw):
    r = tao(db, rd=iso(rd), **kw)
    e = db.scalar(select(M.Enrollment).where(M.Enrollment.code == r["code"]))
    if sd is not None:
        e.start_on = n2d(sd)
    db.commit()
    return e


def _lich(db, e):
    return views.person_detail(db, World(db, 9), e.student_id, T, CSKH.label, "cskh")["lichVideo"]


def test_khong_gia_han_khoa_giu_tai_khoan_1_nam_roi_tu_xoa(db):
    """Thầy 19/12: hết hạn không gia hạn ⇒ khoá (standby) 1 năm, rồi tài khoản tự xoá; dòng tự xoá là dự kiến, đứng trên cùng."""
    e = _hoc(db, T - 410, T - 400)
    ls = _lich(db, e)
    het = next(x for x in ls if x["lyDo"].startswith("Hết hạn"))
    xoa = views.mot_nam_sau(d2n(dt.date.fromisoformat(het["ngay"])))
    assert het["lyDo"].endswith(f"khoá, giữ tài khoản tới {fmt(xoa)}") and not het["bat"] and not het["duKien"]
    assert ls[0] == {"ngay": iso(xoa), "bat": False, "ai": "Tự động", "cskh": False, "duKien": True,
                     "lyDo": "Tự xoá tài khoản xem video (1 năm sau hết hạn, nếu không gia hạn)"}
    assert [x["bat"] for x in ls[1:]] == [False, True]  # hết hạn, bắt đầu học


def test_qua_1_nam_khong_gia_han_da_tu_xoa(db):
    e = _hoc(db, T - 700, T - 690)
    ls = _lich(db, e)
    assert ls[0]["lyDo"] == "Tự xoá tài khoản xem video (đủ 1 năm sau hết hạn, không gia hạn)" and not ls[0]["duKien"]
    assert ls[0]["ngay"] <= iso(T)


def test_co_gia_han_khong_hien_tu_xoa(db):
    """Gia hạn trong 1 năm ⇒ mở lại tài khoản cũ: không có dòng tự xoá (cả khi khoá gia hạn đã học lẫn chưa kích hoạt)."""
    cu = _hoc(db, T - 410, T - 400)
    moi = _hoc(db, T - 30, T - 20, regType="renewal", previousId=cu.id)
    ls = _lich(db, cu)
    assert not any("Tự xoá" in x["lyDo"] for x in ls)
    assert any(x["lyDo"].startswith("Hết hạn") and "giữ tài khoản tới" in x["lyDo"] for x in ls)  # khoảng trống trước gia hạn vẫn ghi
    assert ls[0]["bat"] and moi.code in ls[0]["lyDo"]  # gia hạn bắt đầu thì bật lại
    # Gia hạn đã đăng ký mà chưa học: vẫn không xoá
    db.delete(moi)
    db.commit()
    _hoc(db, T - 5, None, regType="renewal", previousId=cu.id, gmail=cu.gmail)
    assert not any("Tự xoá" in x["lyDo"] for x in _lich(db, cu))


def test_dang_bao_luu_khoa_khong_xoa(db):
    """Bảo lưu: khoá xem, không xoá; hết bảo lưu tự mở (dòng bật nằm sau hôm nay nên chưa hiện)."""
    e = _hoc(db, T - 40, T - 30)
    db.add(M.Reservation(enrollment_id=e.id, start_on=n2d(T - 10), end_on=n2d(T + 20), status="approved", reason="giả", requested_by=CSKH.label))
    db.commit()
    ls = _lich(db, e)
    assert not any("Tự xoá" in x["lyDo"] or "giữ tài khoản" in x["lyDo"] for x in ls)
    assert not ls[0]["bat"] and ls[0]["lyDo"].startswith("Bảo lưu đợt 1") and not ls[0]["duKien"]


def test_chot_khoa_va_tam_dung_cung_ngay_la_da_khoa(db):
    """8128 thử 19/12: chốt khoá rồi Quản lý tạm dừng ngay trong ngày ⇒ đã khoá, dòng tạm dừng đứng trên."""
    r = tao(db, rd=iso(T))
    e = db.scalar(select(M.Enrollment).where(M.Enrollment.code == r["code"]))
    e.start_on = n2d(T - 5)
    db.commit()
    tra_not.tam_dung(db, World(db, 2), World(db, 2).E[e.id], QL, T, "")
    w = World(db, 3)
    assert w.video_state(e.student_id, T) == "off"
    ls = _lich(db, e)
    assert ls[0]["lyDo"].startswith("Tạm dừng") and not ls[0]["bat"]


def test_chot_khoa_ghi_dung_nguoi_tao_va_khac_nam_ghi_du_nam(db):
    """Uỷ ban ĐẸP 20/12: dòng "Chốt khoá" ghi người tạo hồ sơ thật (không luôn "Sales"); tạm dừng năm khác ghi đủ năm."""
    r = tao(db, rd=iso(T))
    e = db.scalar(select(M.Enrollment).where(M.Enrollment.code == r["code"]))
    e.start_on, e.created_by = n2d(T - 5), QL.label
    db.commit()
    tra_not.tam_dung(db, World(db, 4), World(db, 4).E[e.id], QL, T, "")
    ls = _lich(db, e)
    chot = [x for x in ls if x["lyDo"].startswith("Chốt khoá")]
    assert chot and chot[0]["ai"] == QL.label
    sau = views.person_detail(db, World(db, 5), e.student_id, T + 400, CSKH.label, "cskh")["lichVideo"]
    tam = [x for x in sau if x["lyDo"].startswith("Tạm dừng")]
    assert tam and f"từ {fmt(T)}" in tam[0]["lyDo"]
