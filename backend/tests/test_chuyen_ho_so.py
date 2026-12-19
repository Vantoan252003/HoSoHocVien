"""19/12 thầy duyệt cả 12 đề xuất Chuyển hồ sơ (de-xuat-chuyen-ho-so-19-12.md): A đổi tài khoản, A2 nick phụ, B trong nhà, C nhượng khoá.

Tên, Gmail, mã khoá, hội thoại đều là giả; SQLite trong bộ nhớ. Chạy: .venv/bin/python -m pytest tests/test_chuyen_ho_so.py
"""
import datetime as dt
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core import auth
from app.core import models as CM
from app.core.db import Base
from app.ho_so import chuyen, models as M, nap_lai, nap_sheet, views, write
from app.ho_so.engine import World
from app.ho_so.rules import d2n, iso

NOW = dt.datetime(2026, 12, 19, 8, 0)
T = d2n(NOW.date())
SALES = SimpleNamespace(id="NS16", name="Sales giả", label="Sales giả · Sales", role="sales")
QL = SimpleNamespace(id="NS99", name="QL giả", label="QL giả · Quản lý", role="ql")
GV = SimpleNamespace(id="NS01", name="GV giả", label="GV giả · GV", role="gv")
_rev = [1]


@pytest.fixture()
def db():
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    s.add(CM.Staff(id="NS01", name="Người giả", role="gv", login_code_hash="x"))
    nap_sheet.nap_moi(s, {"ngay": T, "maMax": 99, "gop": [], "hv": [], "pk": {}}, None, "gia.html", NOW)
    s.commit()
    yield s
    s.close()


@pytest.fixture(autouse=True)
def _gio_co_dinh(monkeypatch):
    """chuyen.py ghi giờ thật (dt.datetime.now()) mà bài kiểm cố định NOW 19/12 ⇒ chạy sau nửa đêm thì lệch ngày (20/12 hỏng 2 bài). Cố định giờ trong chuyen.py."""
    class _DT(dt.datetime):
        @classmethod
        def now(cls, tz=None):
            return NOW
    monkeypatch.setattr(chuyen, "dt", SimpleNamespace(datetime=_DT, date=dt.date, timedelta=dt.timedelta))


def W(db):
    _rev[0] += 1
    return World(db, _rev[0])


def tao(db, fb="Khách cũ", gmail="cu@example.com", sd=T - 30):
    r = write.create(write.NewIn(regType="first", fb=fb, gmail=gmail, goi="20W", rd=iso(sd), sd=iso(sd)), db, SALES, W(db), T)
    return db.scalar(select(M.Enrollment).where(M.Enrollment.code == r["code"]))


def gui(db, e, me=SALES, **kw):
    body = chuyen.ChuyenIn(**{"loai": "C", "fb": "Người nhận", "gmail": "nhan@example.com", "ly": "học viên báo nhượng khoá", **kw})
    return chuyen.chuyen(e.id, body, db, me, W(db), T)


def test_a_doi_tai_khoan_lam_ngay_va_hoan_tac(db):
    e = tao(db)
    r = gui(db, e, me=GV, loai="A", fb="FB mới", gmail="", conv="https://pancake.vn/x?c_id=111111_222222", ly="mất tài khoản cũ")
    assert r["hieuLuc"]
    w = W(db)
    h = w.by_code[e.code]
    assert h.fb == "FB mới" and h.pk[3] == "111111_222222" and e.code in w.conv_codes["111111_222222"] and h.sid == e.student_id
    chuyen.hoan_tac(r["id"], db, GV, W(db), T)
    assert W(db).by_code[e.code].fb == "Khách cũ" and W(db).by_code[e.code].pk is None


def test_a_gmail_cua_hoc_vien_khac_thi_chan(db):
    e = tao(db)
    tao(db, fb="Người khác", gmail="khac@example.com")
    with pytest.raises(HTTPException) as x:
        gui(db, e, loai="A", fb="", gmail="khac@example.com")
    assert x.value.status_code == 422 and "Đổi Gmail" in x.value.detail


def test_a2_nick_phu_chi_them_hoi_thoai(db):
    e = tao(db)
    gui(db, e, loai="A2", fb="", gmail="", conv="333333_444444", ly="mẹ nhắn hộ")
    w = W(db)
    assert e.code in w.conv_codes["333333_444444"] and w.by_code[e.code].fb == "Khách cũ" and w.by_code[e.code].pk is None
    with pytest.raises(HTTPException):
        gui(db, e, loai="A2", fb="", gmail="", conv="", ly="mẹ nhắn hộ")  # phải có hội thoại


def test_c_nhuong_khoa_sales_gui_quan_ly_duyet(db, monkeypatch):
    e = tao(db)
    sid_cu = e.student_id
    with pytest.raises(HTTPException) as x:
        gui(db, e, me=GV)  # GV không gửi B, C
    assert x.value.status_code == 403
    r = gui(db, e, xung="chị", sdt="0911 111 111", conv="555555_666666")
    assert not r["hieuLuc"] and W(db).by_code[e.code].sid == sid_cu
    a = views.approvals(db, W(db), T)
    assert [c["loai"] for c in a["chuyen"]] == ["C"] and a["chuyen"][0]["canCheck"] and 0 < a["chuyen"][0]["con"]["pct"] < 100 and a["chuyen"][0]["con"]["ngay"] > 0
    assert views.tab_counts(W(db), T, "ql", db)["duyet"] == 1
    with pytest.raises(HTTPException):
        gui(db, e, loai="B")  # đang có yêu cầu chờ
    kq = chuyen.duyet(r["id"], db, QL, W(db), T)
    w = W(db)
    h = w.by_code[e.code]
    assert h.sid == kq["sid"] != sid_cu and h.fb == "Người nhận" and h.gmail == "nhan@example.com" and h.phone == "0911111111"
    assert w.salutation[h.sid] == "chị" and h.pk[3] == "555555_666666"
    g = db.scalar(select(M.GmailChange).where(M.GmailChange.enrollment_id == e.id))
    assert g.old_gmail == "cu@example.com" and g.reason.startswith("Chuyển hồ sơ (nhượng khoá)")
    # người cũ vẫn mở được, thấy khoá đã chuyển đi
    cu = views.person_detail(db, w, sid_cu, T, "x")
    assert cu["daChuyenHet"] and cu["chuyenDi"][0]["code"] == e.code and cu["chuyenDi"][0]["fbMoi"] == "Người nhận"
    moi = views.person_detail(db, w, h.sid, T, "x")
    assert moi["enrollments"][0]["vuaChuyen"] == iso(T) and moi["enrollments"][0]["chuyen"][0]["tt"] == "ok"
    monkeypatch.setattr(auth, "kiem_khoa_tro_ly", lambda req: None)
    tl = chuyen.cho_tro_ly(None, db, w, T)["ds"]
    assert tl == [{"ma": e.code, "phu": [], "lan": [{"loai": "C", "ten": "Nhượng khoá", "tu": iso(T), "convCu": None, "convMoi": "555555_666666",
                                                     "page": "LON", "fbCu": "Khách cũ", "fbMoi": "Người nhận", "canCheck": True, "vuaChuyen": True}]}]
    assert e.id in nap_lai._codes_touched_on_web(db)


def test_b_ve_hoc_vien_da_co_va_khong_can_check(db):
    e = tao(db)
    con = tao(db, fb="Con", gmail="con@example.com")
    r = gui(db, e, me=QL, loai="B", fb="Con", gmail="con@example.com", ly="mẹ nhường khoá cho con")
    assert r["hieuLuc"] and r["sid"] == con.student_id  # Quản lý tự làm: có hiệu lực ngay
    x = db.get(chuyen.HoSoChuyen, r["id"])
    assert not x.can_check and x.ai_duyet == QL.label
    assert {h.code for h in W(db).person(con.student_id)} == {e.code, con.code}


def test_dieu_kien_va_phi_quan_ly_cai(db):
    e = tao(db, sd=T - 120)  # 20W = 140 ngày: còn 20 ngày ~ 14%
    chuyen.sua_cau_hinh(chuyen.CauHinhIn(B=chuyen.MucIn(phi=200000, check="khong"), C=chuyen.MucIn(conToiThieu=50, phi=500000, check="bat-buoc")),
                        db, QL, T)
    k = chuyen.kiem(db, W(db), W(db).by_code[e.code], chuyen.ChuyenIn(loai="C", fb="A", gmail="a@example.com", ly="nhượng"), T)
    assert "dưới mức 50%" in k["error"] and k["phi"] == 500000
    k = chuyen.kiem(db, W(db), W(db).by_code[e.code], chuyen.ChuyenIn(loai="B", fb="A", gmail="a@example.com", ly="trong nhà"), T)
    assert k["error"] is None and k["phi"] == 200000 and not k["canCheck"]
    with pytest.raises(HTTPException):
        chuyen.sua_cau_hinh(chuyen.CauHinhIn(B=chuyen.MucIn(check="tuy"), C=chuyen.MucIn()), db, QL, T)


def test_tu_choi_rut_hoan_tac_b(db):
    e = tao(db)
    r = gui(db, e)
    with pytest.raises(HTTPException):
        chuyen.tu_choi(r["id"], chuyen.LyIn(ly=""), db, QL, T)
    chuyen.tu_choi(r["id"], chuyen.LyIn(ly="chưa đủ giấy tờ"), db, QL, T)
    assert db.get(chuyen.HoSoChuyen, r["id"]).tt == "no"
    r = gui(db, e)
    with pytest.raises(HTTPException):
        chuyen.rut(r["id"], db, GV, T)  # không phải người gửi
    chuyen.rut(r["id"], db, SALES, T)
    r = gui(db, e, me=QL, loai="C")
    sid_moi = db.get(chuyen.HoSoChuyen, r["id"]).sid_moi
    chuyen.hoan_tac(r["id"], db, QL, W(db), T)
    assert db.get(M.Enrollment, e.id).student_id == e.student_id and db.get(M.Student, sid_moi) is None
    assert db.scalar(select(M.GmailChange).where(M.GmailChange.enrollment_id == e.id)) is None
    r = gui(db, e, me=QL, loai="C")
    db.get(chuyen.HoSoChuyen, r["id"]).hieu_luc_at -= dt.timedelta(minutes=1)
    db.commit()
    with pytest.raises(HTTPException) as x:
        chuyen.hoan_tac(r["id"], db, QL, W(db), T)
    assert x.value.status_code == 409


def test_tien_do_nguoi_moi_tinh_tu_ngay_chuyen(db):
    e = tao(db)
    db.add(M.CurriculumItem(code="m1", name="Bài cũ", location="", lesson_no=None))
    db.add(M.ProgressEvent(enrollment_code=e.code, first_on=NOW.date() - dt.timedelta(days=10), last_on=NOW.date() - dt.timedelta(days=9), days=2, ref="m:m1"))
    db.commit()
    r = gui(db, e, me=QL)
    x = db.get(chuyen.HoSoChuyen, r["id"])
    assert x.cu["tienDo"] == {"ref": "m:m1", "ten": "Bài cũ", "ngay": iso(T - 9)}
    w = W(db)
    assert w.chuyen_nguoi[e.id] == T
    cu = views.person_detail(db, w, x.cu["sid"], T, "x")
    assert cu["chuyenDi"][0]["tienDo"]["ten"] == "Bài cũ"
