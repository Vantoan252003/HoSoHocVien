"""14/12: mỗi đợt bảo lưu tối thiểu 7 ngày, khung "Đang bảo lưu mà đã gửi bài", hạn kích hoạt và xưng hô trên form Hồ sơ mới.

Tên, Gmail, mã khoá đều là giả; SQLite trong bộ nhớ (không đụng MySQL). Chạy: .venv/bin/python -m pytest tests/test_bao_luu_toi_thieu.py
"""
import copy
import datetime as dt
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

import app.models_all  # noqa: F401
from app.core import models as CM
from app.core.db import Base
from app.ho_so import models as M
from app.ho_so import nap_sheet, tro_ly, views, write
from app.ho_so.bot import Bot
from app.ho_so.checks import check_new
from app.ho_so.engine import World
from app.ho_so.nap_lai import cap_nhat
from app.ho_so.rules import RES_MIN, d2n, fmt, iso, n2d

NOW = dt.datetime(2026, 12, 14, 8, 0)
T = d2n(NOW.date())
N = d2n(dt.date(2026, 11, 1))  # ngày bắt đầu học, gói 20W ⇒ hết 18/04/2027
GV = SimpleNamespace(id="NS01", label="GV giả · Giáo viên", role="gv")
SALES = SimpleNamespace(id="NS16", label="Sales giả · Sales", role="sales")


def hv(ma, gmail, bl=(), sd=N):
    return [ma, "HV giả " + ma, gmail, "20W", "NLCB GRADE 1", "Đăng ký", N, sd, None, [], [list(b) for b in bl], None, None, None, "", "", 10, None, "", "", "", ""]


SHEET = {"ngay": T, "maMax": 99, "gop": [],
         "hv": [hv("A00001", "mot@example.com", bl=[(N + 5, N + 9)]),  # đợt 4 ngày đã có sẵn trên sheet
                hv("A00002", "hai@example.com"), hv("A00003", "ba@example.com")],
         "pk": {m: ["Tên giả", 0, "LON", [], "conv-" + m] for m in ("A00001", "A00002", "A00003")}}


@pytest.fixture()
def db():
    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    s.add(CM.Staff(id="NS01", name="Người giả", role="gv", login_code_hash="x"))
    nap_sheet.nap_moi(s, copy.deepcopy(SHEET), None, "gia.html", NOW)
    s.commit()
    yield s
    s.close()


def e_of(db, code):
    return db.scalar(select(M.Enrollment).where(M.Enrollment.code == code))


def dot(db, code):
    return list(db.scalars(select(M.Reservation).where(M.Reservation.enrollment_id == e_of(db, code).id).order_by(M.Reservation.start_on)))


def ngay(s, e, reason=""):
    return write.ResIn(s=iso(s), e=iso(e), reason=reason)


def them(db, code, s, e):
    return write.add_res(e_of(db, code).id, ngay(s, e), db, GV, World(db, 1), T)


def sua(db, rid, s, e):
    return write.edit_res(rid, ngay(s, e, "lý do giả"), db, GV, World(db, 1), T)


# ------------------------------------------------------------------ 1. tối thiểu 7 ngày
def test_6_ngay_thi_chan_7_ngay_thi_duoc(db):
    assert RES_MIN == 7
    k = write.check_res(e_of(db, "A00002").id, ngay(T, T + 6), GV, World(db, 1), T)
    assert "tối thiểu 7 ngày" in k["error"] and fmt(T + 7) in k["error"] and k["days"] is None
    with pytest.raises(HTTPException) as e:
        them(db, "A00002", T, T + 6)
    assert e.value.status_code == 422 and not dot(db, "A00002")
    them(db, "A00002", T, T + 7)
    assert [(r.end_on - r.start_on).days for r in dot(db, "A00002")] == [7]


def test_sua_con_6_ngay_thi_chan_va_chi_cach_xoa(db):
    them(db, "A00002", T - 3, T + 20)
    r = dot(db, "A00002")[0]
    k = write.check_res_edit(r.id, ngay(T - 3, T + 3), db, GV, World(db, 1))
    assert "chỉ còn 6 ngày" in k["error"] and "huỷ đợt" in k["error"] and "xoá đợt" in k["error"]
    with pytest.raises(HTTPException):
        sua(db, r.id, T - 3, T + 3)
    assert (r.end_on - r.start_on).days == 23
    sua(db, r.id, T - 3, T + 4)
    assert (dot(db, "A00002")[0].end_on - dot(db, "A00002")[0].start_on).days == 7


def test_dot_ngan_co_san_van_doc_sua_dai_ra_va_xoa_duoc(db):
    w = World(db, 1)
    h = w.by_code["A00001"]
    assert h.tla() == 4 and h.end() == N + 168 + 4  # vẫn cộng đủ ngày
    rid = h.res[0].id
    assert write.check_res_edit(rid, ngay(N + 5, N + 9), db, GV, w)["error"] == "Ngày chưa thay đổi."
    assert write.check_res_edit(rid, ngay(N + 5, N + 14), db, GV, w)["error"] is None
    write.delete_res(rid, write.ReasonIn(reason="nhập nhầm"), db, GV, w, T)
    assert not dot(db, "A00001")


def test_nap_lai_tu_sheet_khong_mat_dot_ngan(db):
    D = copy.deepcopy(SHEET)
    D["hv"][1] = hv("A00002", "hai@example.com", bl=[(N + 2, N + 5)])  # sheet mới ghi thêm một đợt 3 ngày
    cap_nhat(db, D, None, "gia.html", NOW)
    db.commit()
    assert [(r.end_on - r.start_on).days for r in dot(db, "A00001")] == [4]
    assert [(r.end_on - r.start_on).days for r in dot(db, "A00002")] == [3]


def test_hoi_nhanh_noi_muc_toi_thieu():
    assert "tối thiểu <b>7 ngày</b>" in Bot.quy_dinh_bl()


# ------------------------------------------------------------------ 2. đang bảo lưu mà đã gửi bài
def ms(day, gio=12):
    """Mốc gửi bài: ngày `day`, `gio` giờ Việt Nam."""
    return (day * 24 + gio - 7) * 3_600_000


def nap_bai(db, bai):
    tro_ly._load(db, "dx", {"luc": "2026-12-14T01:00:00.000Z", "soNgay": 3, "tuNgay": T - 2, "ds": [], "bai": bai})
    db.commit()
    return World(db, 1)


def test_chua_du_7_ngay_hoi_huy_du_7_ngay_ket_thuc(db):
    them(db, "A00002", T - 8, T + 10)
    them(db, "A00003", T - 8, T + 10)
    w = nap_bai(db, {"LON|conv-A00002": ms(T - 2), "LON|conv-A00003": ms(T - 1)})  # sau 6 ngày, sau 7 ngày
    ds = views.suggestions(db, w, T)["dangGui"]
    assert [(x["enrollment"]["code"], x["after"], x["cancel"]) for x in ds] == [("A00002", 6, True), ("A00003", 7, False)]
    assert ds[0]["key"] == f"conv-A00002|{T - 8}" and ds[0]["days"] == 18
    assert views.tab_counts(w, T, "gv", db)["bl"] == 2


def test_ngay_gui_bai_tinh_theo_gio_viet_nam(db):
    them(db, "A00002", T - 8, T + 10)
    w = nap_bai(db, {"LON|conv-A00002": ms(T - 1, 0.5)})  # 0 giờ 30 sáng ở Việt Nam, giờ quốc tế còn là hôm trước
    assert views.gui_bai_khi_bao_luu(w, T)[0]["sent"] == iso(T - 1)


@pytest.mark.parametrize("s, e, gui", [(T - 10, T, T - 1), (T - 8, T + 10, T - 9), (T + 1, T + 10, T)])
def test_khong_hien_khi_het_ky_hoac_gui_truoc_ky(db, s, e, gui):
    them(db, "A00002", s, e)
    assert views.gui_bai_khi_bao_luu(nap_bai(db, {"LON|conv-A00002": ms(gui)}), T) == []


def test_dot_cho_duyet_va_hoi_thoai_la_thi_bo_qua(db):
    db.add(M.Reservation(enrollment_id=e_of(db, "A00002").id, start_on=n2d(T - 8), end_on=n2d(T + 10), status="pending", source="web"))
    db.commit()
    assert views.gui_bai_khi_bao_luu(nap_bai(db, {"LON|conv-A00002": ms(T - 2), "LON|conv-la": ms(T)}), T) == []


def test_hai_hoi_thoai_chi_hien_mot_dong_lay_lan_gui_moi_nhat(db):
    them(db, "A00002", T - 9, T + 10)
    w = nap_bai(db, {"NHO|conv-nho": ms(T - 1), "LON|conv-A00002": ms(T - 5)})
    w.conv_codes["conv-nho"].add("A00002")  # cùng một học viên, có thêm hội thoại ở page nhỏ
    ds = views.gui_bai_khi_bao_luu(w, T)
    assert [(x["sent"], x["cancel"]) for x in ds] == [(iso(T - 1), False)]


def test_huy_ky_hoac_ket_thuc_hom_nay_thi_het_hien(db):
    them(db, "A00002", T - 8, T + 10)
    them(db, "A00003", T - 5, T + 10)
    bai = {"LON|conv-A00002": ms(T), "LON|conv-A00003": ms(T)}
    sua(db, dot(db, "A00002")[0].id, T - 8, T)
    write.delete_res(dot(db, "A00003")[0].id, write.ReasonIn(reason="đồng ý huỷ đợt"), db, GV, World(db, 1), T)
    assert views.gui_bai_khi_bao_luu(nap_bai(db, bai), T) == []


def test_chua_co_lan_quet_thi_khong_loi(db):
    assert views.gui_bai_khi_bao_luu(World(db, 1), T) == []


# ------------------------------------------------------------------ 3. hạn kích hoạt trên form
def form(**kw):
    return {"regType": "first", "fb": "Khách giả", "gmail": "moi@example.com", "goi": "20W", "rd": iso(T), "sd": None, **kw}


def test_gia_han_som_tinh_tu_ngay_het_khoa_cu_giong_luc_da_luu(db):
    cu = e_of(db, "A00002")
    f = form(regType="renewal", previousId=cu.id, gmail="hai@example.com")
    w = World(db, 1)
    cau = check_new(w, f, T)["preview"]["hints"][0]
    r = write.create(write.NewIn(**f), db, SALES, w, T)
    w = World(db, 2)
    han, tu = w.activation(w.by_code[r["code"]])
    assert tu == N + 168 and fmt(han) in cau and "ngày hết hạn khoá cũ 18/04" in cau


def test_gmail_da_co_ho_so_thi_cung_tinh_tu_khoa_cu(db):
    assert "ngày hết hạn khoá cũ 18/04" in check_new(World(db, 1), form(gmail="Hai@example.com"), T)["preview"]["hints"][0]


def test_khach_moi_tinh_tu_ngay_dang_ky(db):
    cau = check_new(World(db, 1), form(), T)["preview"]["hints"][0]
    assert "14/06/2027" in cau and "ngày đăng ký 14/12" in cau


# ------------------------------------------------------------------ 4. xưng hô trên form (dữ liệu đúng như web gửi)
def test_de_trong_van_luu_va_giu_chu_cu_doi_thi_moi_ghi(db):
    cu = e_of(db, "A00003")
    write.set_salutation(cu.student_id, write.SalutIn(value="chị"), db, GV, T)
    f = {**form(regType="renewal", previousId=cu.id, gmail="ba@example.com"), "xungCu": None}
    assert write.check_new(write.NewIn(**f), db, SALES, World(db, 1), T)["salutation"] == "chị"
    write.create(write.NewIn(**f, salutation=None), db, SALES, World(db, 1), T)
    assert db.get(M.Student, cu.student_id).salutation == "chị"
    write.create(write.NewIn(**f, salutation="Bom"), db, SALES, World(db, 2), T)
    assert db.get(M.Student, cu.student_id).salutation == "Bom"
    r = write.create(write.NewIn(**form(), salutation=None), db, SALES, World(db, 3), T)
    assert not db.get(M.Student, r["studentId"]).salutation
