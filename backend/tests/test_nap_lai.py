"""Nạp cập nhật dữ liệu sheet (13/12): sheet mới vào được, việc sửa trên web không mất.

Dữ liệu giả, cơ sở dữ liệu SQLite trong bộ nhớ (không đụng MySQL).
Chạy: cd backend && .venv/bin/python -m pytest tests/test_nap_lai.py
"""
import copy
import datetime as dt

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker

import app.models_all  # noqa: F401
from app.core import models as CM
from app.core.db import Base
from app.ho_so import canh_dong_bo, nap_sheet
from app.ho_so import models as M
from app.ho_so.engine import current_rev
from app.ho_so.nap_lai import LoiNap, cap_nhat
from app.ho_so.rules import d2n

NOW = dt.datetime(2026, 12, 13, 8, 0)
N = d2n(dt.date(2026, 11, 1))


def hv(ma, gmail, fb="HV giả", goi="20W", sd=N, bl=(), them=(), aq=None, ten=""):
    # (ma, fb, gmail, goi, khoa, loai, rd, sd, fp, them, bl, aq, ar, at, gc, blgc, m_sheet, a_sheet, ten, lotrinh, gc_ten, nguon)
    return [ma, fb, gmail, goi, "NLCB GRADE 1", "Đăng ký", sd, sd, None, [list(x) for x in them], [list(x) for x in bl], aq, None, None,
            "", "", 10, None, ten, "", "", ""]


def sheet(*rows, gop=()):
    return {"ngay": N + 40, "maMax": 99, "hv": [list(r) for r in rows], "gop": [list(p) for p in gop],
            "pk": {r[0]: ["Tên Pancake giả", 0, "LON", ["0900000000"], "conv-" + r[0]] for r in rows}}


@pytest.fixture()
def db():
    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    s.add(CM.Staff(id="NS01", name="Người giả", role="gv", login_code_hash="x"))
    yield s
    s.close()


def goc():
    return sheet(
        hv("A00001", "mot@example.com", bl=[(N + 10, N + 20)], them=[("Nghỉ lễ", 3, "Tết")], aq=N + 150),
        hv("A00002", "hai@example.com"),
        hv("A00003", "ba@example.com"),
        hv("A00004", "bon@example.com"),
    )


def nap_dau(db, D):
    nap_sheet.nap_moi(db, D, None, "gia.html", NOW)
    db.commit()


def e_of(db, code):
    return db.scalar(select(M.Enrollment).where(M.Enrollment.code == code))


def dem(db, model, **kw):
    q = select(func.count()).select_from(model)
    for k, v in kw.items():
        q = q.where(getattr(model, k) == v)
    return db.scalar(q)


# ------------------------------------------------------------------ cùng sheet: không đổi gì
def test_sheet_khong_doi_thi_khong_doi(db):
    D = goc()
    nap_dau(db, D)
    rev = current_rev(db)
    kq = cap_nhat(db, copy.deepcopy(D), None, "gia.html", NOW)
    db.commit()
    assert "ho_so_doi" not in kq and "ho_so_them" not in kq and "ho_so_xoa" not in kq
    assert kq["ma_khoa"] == 4 and kq["hoc_vien"] == 4
    assert dem(db, M.Reservation) == 1 and dem(db, M.ExtraDay) == 1 and dem(db, M.Reminder) == 1
    assert current_rev(db) == rev + 1  # app tự thấy bản mới


# ------------------------------------------------------------------ sửa trên web được giữ
def test_giu_moi_sua_tren_web(db):
    nap_dau(db, goc())
    e1, e2 = e_of(db, "A00001"), e_of(db, "A00002")
    # người dùng làm trên web
    e1.gmail = "moi-tren-web@example.com"
    db.add(M.GmailChange(enrollment_id=e1.id, old_gmail="mot@example.com", new_gmail=e1.gmail, reason="HV đổi", changed_by="GV", day=NOW.date()))
    db.add(M.Note(enrollment_id=e2.id, body="ghi chú web", author="GV", day=NOW.date()))
    db.add(M.Reservation(enrollment_id=e2.id, start_on=dt.date(2026, 12, 1), end_on=dt.date(2026, 12, 15), source="web"))
    db.add(M.ExtraDay(enrollment_id=e2.id, kind="Đền bù", days=2, reason="web", source="web"))
    db.add(M.Reminder(enrollment_id=e2.id, task_key="hoc", done_on=NOW.date(), source="manual", marked_by="CSKH"))
    db.add(M.VideoHold(task_key="het@A00002@2026-12-20", marked_by="CSKH"))
    db.add(M.SuggestionDismissal(conversation_id="conv-x", dismissed_by="GV"))
    db.add(M.ReleasedCode(code="A00777", released_on=NOW.date()))
    sres = db.scalar(select(M.Reservation).where(M.Reservation.enrollment_id == e1.id, M.Reservation.source == "sheet"))
    sres.end_on, sres.edited = dt.date(2026, 11, 25), True  # sửa đợt bảo lưu từ sheet trên web
    db.commit()

    D = goc()
    D["hv"][0][2] = "sheet-doi@example.com"  # sheet cũng đổi Gmail mã 1 → web đã sửa, giữ web
    D["hv"][0][1] = "Tên FB mới"  # ô web chưa sửa → lấy sheet
    D["hv"][1][1] = "FB mã 2 mới"
    cap_nhat(db, D, None, "gia.html", NOW)
    db.commit()

    e1, e2 = e_of(db, "A00001"), e_of(db, "A00002")
    assert e1.gmail == "moi-tren-web@example.com" and e1.fb_name == "Tên FB mới"
    assert e2.fb_name == "FB mã 2 mới"
    assert dem(db, M.Note) == 1 and dem(db, M.GmailChange) == 1
    assert dem(db, M.Reservation, source="web") == 1 and dem(db, M.ExtraDay, source="web") == 1
    assert dem(db, M.Reminder, source="manual") == 1
    assert dem(db, M.VideoHold) == 1 and dem(db, M.SuggestionDismissal) == 1 and dem(db, M.ReleasedCode) == 1
    assert dem(db, CM.Staff) == 1
    r = db.scalar(select(M.Reservation).where(M.Reservation.enrollment_id == e1.id, M.Reservation.source == "sheet"))
    assert r.edited and r.end_on == dt.date(2026, 11, 25)  # đợt đã sửa trên web không bị đè, không nhân đôi
    assert dem(db, M.Reservation, enrollment_id=e1.id) == 1


# ------------------------------------------------------------------ sheet thêm/bớt bảo lưu, cộng ngày, ngày bắt đầu
def test_ap_phan_sheet_doi(db):
    nap_dau(db, goc())
    e1 = e_of(db, "A00001")
    bl_id = db.scalar(select(M.Reservation.id).where(M.Reservation.enrollment_id == e1.id))
    db.add(M.Reminder(enrollment_id=e1.id, task_key=f"bl:{bl_id}", done_on=NOW.date(), source="manual", marked_by="CSKH"))
    db.commit()

    D = goc()
    D["hv"][0][10] = [[N + 30, N + 37]]  # đổi đợt bảo lưu trên sheet
    D["hv"][0][9] = []  # bỏ cộng ngày
    D["hv"][2][7] = N + 5  # mã 3 đổi ngày bắt đầu
    kq = cap_nhat(db, D, None, "gia.html", NOW)
    db.commit()

    rs = db.scalars(select(M.Reservation).where(M.Reservation.enrollment_id == e1.id)).all()
    assert [(r.start_on, r.end_on) for r in rs] == [(dt.date(2026, 12, 1), dt.date(2026, 12, 8))]
    assert dem(db, M.Reminder, task_key=f"bl:{bl_id}") == 0  # dấu nhắc của đợt cũ đi theo đợt cũ
    assert dem(db, M.ExtraDay, enrollment_id=e1.id) == 0
    assert e_of(db, "A00003").start_on == dt.date(2026, 11, 6)
    assert kq["bao_luu_bot"] == 1 and kq["bao_luu_them"] == 1 and kq["cong_ngay_bot"] == 1


def test_dau_nhac_tay_khong_bi_de(db):
    nap_dau(db, goc())
    e2 = e_of(db, "A00002")
    db.add(M.Reminder(enrollment_id=e2.id, task_key="l1@2027-04-18", done_on=NOW.date(), source="manual", marked_by="CSKH"))
    db.commit()
    D = goc()
    D["hv"][1][11] = N + 160  # sheet ghi đã nhắc lần 1 cùng việc
    cap_nhat(db, D, None, "gia.html", NOW)
    db.commit()
    rs = db.scalars(select(M.Reminder).where(M.Reminder.enrollment_id == e2.id)).all()
    assert [(r.task_key, r.source) for r in rs] == [("l1@2027-04-18", "manual")]


# ------------------------------------------------------------------ mã mới, mã sheet bỏ, mã đã xoá trên web
def test_ma_moi_va_ma_bo(db):
    nap_dau(db, goc())
    e4 = e_of(db, "A00004")
    db.add(M.Note(enrollment_id=e4.id, body="có ghi chú", author="GV", day=NOW.date()))
    db.add(M.DeletionRequest(enrollment_id=None, code="A00009", reason="trùng", requested_by="GV", requested_on=NOW.date(), status="approved"))
    db.commit()
    sid1 = e_of(db, "A00001").student_id

    D = goc()
    del D["hv"][2:4]  # sheet bỏ mã 3 (chưa ai đụng) và mã 4 (có ghi chú)
    D["hv"].append(hv("A00005", "MOT@example.com", goi="12W"))  # gia hạn, cùng Gmail mã 1
    D["hv"].append(hv("A00006", "sau@example.com"))
    D["hv"].append(hv("A00009", "chin@example.com"))  # đã duyệt xoá trên web
    D = sheet(*D["hv"])
    kq = cap_nhat(db, D, None, "gia.html", NOW)
    db.commit()

    assert e_of(db, "A00003") is None and e_of(db, "A00004") is not None
    assert e_of(db, "A00005").student_id == sid1
    assert e_of(db, "A00006") is not None and e_of(db, "A00009") is None
    assert kq["ho_so_them"] == 2 and kq["ho_so_xoa"] == 1 and kq["giu_ma_sheet_bo_vi_co_sua_web"] == 1
    assert kq["bo_qua_ma_da_xoa_tren_web"] == 1
    assert dem(db, M.Student) == 4  # 1, 2, 4, 6 (mã 3 xoá kéo học viên của nó; mã 5 về học viên của mã 1)
    codes = set(db.scalars(select(M.PancakeLink.enrollment_code)))
    assert codes == {"A00001", "A00002", "A00005", "A00006"}  # dữ liệu máy quét thay theo bản mới, chỉ mã đang có


# ------------------------------------------------------------------ chặn file hỏng
def test_sheet_thieu_nhieu_thi_khong_nap(db):
    nap_dau(db, goc())
    D = goc()
    D["hv"] = D["hv"][:1]
    with pytest.raises(LoiNap):
        cap_nhat(db, D, None, "gia.html", NOW)
    db.rollback()
    assert dem(db, M.Enrollment) == 4


def test_chua_co_ban_truoc_van_dung(db):
    """Cơ sở dữ liệu nạp trước 13/12 (chưa có sheet_baselines): lấy phần đang có làm mốc."""
    nap_dau(db, goc())
    db.query(M.SheetBaseline).delete()
    db.commit()
    D = goc()
    D["hv"][1][1] = "FB đổi"
    kq = cap_nhat(db, D, None, "gia.html", NOW)
    db.commit()
    assert kq["ho_so_doi"] == 1 and e_of(db, "A00002").fb_name == "FB đổi"
    assert dem(db, M.SheetBaseline) == 4 and dem(db, M.Reservation) == 1


# ------------------------------------------------------------------ cảnh báo cho quản lý
def test_canh_bao_nap_hong(db, monkeypatch):
    monkeypatch.setattr(canh_dong_bo.tro_ly, "folder", lambda: None)
    assert canh_dong_bo.canh_nap(db, NOW) == []
    db.add(M.DataSnapshot(key="nap_lai", value={"luc_ok": "2026-12-12T07:15:00", "loi": "bản sheet mới chỉ có 3 mã", "loi_luc": "2026-12-13T07:15:00"}))
    db.commit()
    ds = canh_dong_bo.canh_nap(db, NOW)
    assert len(ds) == 1 and "hỏng lúc 07:15 13/12" in ds[0]["txt"] and "07:15 12/12" in ds[0]["txt"]


def test_canh_bao_chua_nap(db, monkeypatch, tmp_path):
    f = tmp_path / "Ho-so-hoc-vien-DU-LIEU-THAT.html"
    f.write_text("x")
    moc = dt.datetime(2026, 12, 13, 7, 30).timestamp()
    import os
    os.utime(f, (moc, moc))
    monkeypatch.setattr(canh_dong_bo.tro_ly, "folder", lambda: tmp_path)
    db.add(M.DataSnapshot(key="nap_lai", value={"mtime_ok": moc - 86400, "luc_ok": "2026-12-12T07:40:00"}))
    db.commit()
    assert canh_dong_bo.canh_nap(db, dt.datetime(2026, 12, 13, 9, 0)) == []  # mới 1,5 giờ: chưa báo
    assert "chưa được nạp" in canh_dong_bo.canh_nap(db, dt.datetime(2026, 12, 13, 11, 0))[0]["txt"]


# ------------------------------------------------------------------ hồ sơ tạo trên web (Sales bấm Tạo hồ sơ, 13/12)
def tao_tren_web(db, code, gmail, goi="12W", sid=None):
    if sid is None:
        s = M.Student()
        db.add(s)
        db.flush()
        sid = s.id
    e = M.Enrollment(code=code, base_code=code, student_id=sid, fb_name="FB web", full_name="Tên web", gmail=gmail, phone="0911111111",
                     package_code=goi, course_name="NLCB GRADE 1", study_path="", reg_type="first", registered_on=dt.date(2026, 12, 13),
                     start_on=dt.date(2026, 12, 14), bonus_days=None, created_via="web", created_by="Sales 1")
    db.add(e)
    db.commit()
    return e


def test_ho_so_web_chua_co_tren_sheet_khong_bi_xoa(db):
    nap_dau(db, goc())
    tao_tren_web(db, "A00010", "muoi@example.com")
    for _ in range(2):  # nạp nhiều lần vẫn còn
        kq = cap_nhat(db, goc(), None, "gia.html", NOW)
        db.commit()
        assert e_of(db, "A00010") is not None and "ho_so_xoa" not in kq
    assert dem(db, M.Enrollment) == 5


def test_sheet_co_them_dung_ma_web_thi_khong_tao_trung_va_giu_web(db):
    nap_dau(db, goc())
    e = tao_tren_web(db, "A00010", "muoi@example.com")
    db.add(M.Reservation(enrollment_id=e.id, start_on=dt.date(2026, 12, 20), end_on=dt.date(2026, 12, 27), source="web"))
    db.add(M.ExtraDay(enrollment_id=e.id, kind="Nghỉ lễ", days=3, reason="Tết (bấm hàng loạt)", source="web"))
    db.commit()

    D = goc()
    r = hv("A00010", "khac-tren-sheet@example.com", fb="FB sheet", goi="20W", sd=d2n(dt.date(2026, 12, 15)),
           bl=[(d2n(dt.date(2026, 12, 20)), d2n(dt.date(2026, 12, 27)))], them=[("Nghỉ lễ", 3, "Tết")])
    r[14] = "ghi chú trên sheet"
    D["hv"].append(r)
    D = sheet(*D["hv"])
    kq = cap_nhat(db, D, None, "gia.html", NOW)
    db.commit()

    assert dem(db, M.Enrollment, code="A00010") == 1 and dem(db, M.Enrollment) == 5
    e = e_of(db, "A00010")
    assert e.created_via == "web"
    assert (e.gmail, e.fb_name, e.package_code, e.start_on) == ("muoi@example.com", "FB web", "12W", dt.date(2026, 12, 14))  # giữ web
    assert e.sheet_note == "ghi chú trên sheet"  # ô thuần sheet thì lấy
    assert dem(db, M.Reservation, enrollment_id=e.id) == 1  # đợt bảo lưu không nhân đôi
    assert dem(db, M.ExtraDay, enrollment_id=e.id) == 1  # cộng ngày không nhân đôi
    assert kq["ho_so_web_gap_tren_sheet"] == 1 and kq["bao_luu_da_co"] == 1 and kq["cong_ngay_da_co"] == 1

    # lần sau: sheet thêm một lần nghỉ lễ 3 ngày nữa ⇒ thêm (dòng web đã khớp lần trước không khớp lại)
    D["hv"][-1][9] = [["Nghỉ lễ", 3, "Tết"], ["Nghỉ lễ", 3, "30/4"]]
    kq = cap_nhat(db, D, None, "gia.html", NOW)
    db.commit()
    assert dem(db, M.ExtraDay, enrollment_id=e.id) == 2 and kq["cong_ngay_them"] == 1
    # lần sau nữa không đổi gì
    kq = cap_nhat(db, copy.deepcopy(D), None, "gia.html", NOW)
    db.commit()
    assert dem(db, M.ExtraDay, enrollment_id=e.id) == 2 and dem(db, M.Reservation, enrollment_id=e.id) == 1 and "ho_so_doi" not in kq


def test_ho_so_web_o_trong_thi_lay_sheet(db):
    nap_dau(db, goc())
    e = tao_tren_web(db, "A00010", "muoi@example.com")
    e.full_name = ""
    db.commit()
    D = goc()
    D["hv"].append(hv("A00010", "muoi@example.com", ten="Họ tên trên sheet"))
    cap_nhat(db, sheet(*D["hv"]), None, "gia.html", NOW)
    db.commit()
    assert e_of(db, "A00010").full_name == "Họ tên trên sheet"


# ------------------------------------------------------------------ 19/12 Chuyển hồ sơ: nạp sheet không gom ngược, không đè
def test_khoa_da_chuyen_nguoi_khong_bi_nap_de(db):
    from types import SimpleNamespace

    from app.ho_so import chuyen
    from app.ho_so.engine import World

    nap_dau(db, goc())
    e1 = e_of(db, "A00001")
    sid_cu = e1.student_id
    QL = SimpleNamespace(id="NS99", name="QL giả", label="QL giả · Quản lý", role="ql")
    T = d2n(NOW.date())
    r = chuyen.chuyen(e1.id, chuyen.ChuyenIn(loai="C", fb="Người nhận", gmail="nhan@example.com", ly="nhượng khoá"), db, QL, World(db, 900), T)
    sid_moi = r["sid"]
    D = goc()  # sheet vẫn ghi FB, Gmail người cũ ở A00001
    D["hv"].append(hv("A00005", "mot@example.com", goi="12W"))  # người cũ gia hạn bằng Gmail cũ
    D = sheet(*D["hv"], gop=[("A00001", "A00005")])
    cap_nhat(db, D, None, "gia.html", NOW)
    db.commit()
    e1 = e_of(db, "A00001")
    assert e1.student_id == sid_moi and e1.gmail == "nhan@example.com" and e1.fb_name == "Người nhận"
    assert e_of(db, "A00005").student_id == sid_cu


def test_nap_lai_chay_ngam_khong_tao_bang():
    """BÍ THƯ 20/12 (sổ nợ SXD mục 1, bước 1): scripts/nap_lai.py chạy từ cây đang sửa mỗi 15 phút trên CSDL thật,
    nên không được gọi create_all (19/12 model viết dở đã thành bảng thật). Bảng mới chỉ sinh khi khởi động lại máy chủ."""
    import ast
    from pathlib import Path
    cay = ast.parse((Path(__file__).resolve().parents[1] / "scripts" / "nap_lai.py").read_text(encoding="utf-8"))
    goi = [n.lineno for n in ast.walk(cay) if isinstance(n, ast.Attribute) and n.attr in ("create_all", "create")]
    assert goi == [], f"nap_lai.py gọi tạo bảng ở dòng {goi}"
