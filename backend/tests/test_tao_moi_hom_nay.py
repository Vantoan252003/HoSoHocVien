"""14/12 thầy: nút lọc "Tạo mới hôm nay" ở trang Học viên, mọi vai thấy cùng danh sách, cùng số.

Dữ liệu giả, SQLite trong bộ nhớ (không đụng MySQL). Chạy: .venv/bin/python -m pytest tests/test_tao_moi_hom_nay.py
"""
import datetime as dt

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core.db import Base, get_db
from app.core.deps import Me, current_staff
from app.ho_so import models as M
from app.ho_so import read
from app.ho_so.deps import world
from app.ho_so.engine import World

NAY, QUA = dt.date(2026, 12, 14), dt.date(2026, 12, 13)


@pytest.fixture()
def db():
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    yield s
    s.close()


def them(db, ma, sid, via="web", luc=None, rd=NAY, loai="first", goi="20W", ai="Người giả · NS01"):
    if not db.get(M.Student, sid):
        db.add(M.Student(id=sid))
        db.flush()
    db.add(M.Enrollment(code=ma, base_code=ma, student_id=sid, fb_name=f"HV giả {sid}", full_name="", gmail=f"hv{sid}@example.com", phone="",
                        package_code=goi, course_name="NLCB GRADE 1", study_path="", reg_type=loai, registered_on=rd, start_on=rd,
                        created_via=via, created_by=ai if via == "web" else "sheet", created_at=luc or dt.datetime(2026, 12, 14, 9, 0)))
    db.commit()


def goi_api(db, role="cskh", ngay=NAY, **loc):
    app = FastAPI()
    app.include_router(read.router)
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_staff] = lambda: Me("NS09", "Ai đó", role)
    app.dependency_overrides[world] = lambda: World(db, 1)
    duong = next(r.path for r in read.router.routes if r.path.endswith("/students"))
    r = TestClient(app).get(duong, params={"ngay": ngay.isoformat(), **loc})
    assert r.status_code == 200, r.text
    return r.json()


def ma(d):
    return [x["code"] for p in d["rows"] for x in p["made"]]


def test_web_hom_nay_moi_nhat_len_dau(db):
    them(db, "A00001", 1, luc=dt.datetime(2026, 12, 14, 9, 5))
    them(db, "A00002", 2, luc=dt.datetime(2026, 12, 14, 15, 30))
    them(db, "A00003", 3, luc=dt.datetime(2026, 12, 13, 23, 59))  # tạo hôm qua, ngày đăng ký ghi hôm nay ⇒ không tính
    d = goi_api(db, status="moi")
    assert (d["newToday"], d["matched"], ma(d)) == (2, 2, ["A00002", "A00001"])
    assert d["rows"][0]["made"] == [{"code": "A00002", "at": "15:30", "by": "Người giả", "renewal": False}]
    assert ma(goi_api(db, status="moi", sort="ten")) == ["A00002", "A00001"]


def test_sheet_theo_ngay_dang_ky_khong_theo_gio_nap(db):
    them(db, "A00001", 1, via="sheet", rd=QUA)  # đăng ký hôm qua, nạp hôm nay
    them(db, "A00002", 2, via="sheet", rd=NAY)
    them(db, "A00003", 3, via="sheet", rd=None)
    them(db, "A00004", 4, luc=dt.datetime(2026, 12, 14, 8, 0))
    d = goi_api(db, status="moi")
    assert (d["newToday"], ma(d)) == (2, ["A00004", "A00002"])  # dòng không có giờ xếp sau
    assert d["rows"][1]["made"] == [{"code": "A00002", "at": None, "by": None, "renewal": False}]


def test_gia_han_tinh_va_hien_ma_moi(db):
    them(db, "A00001", 1, via="sheet", rd=dt.date(2026, 10, 1))  # khoá cũ còn chạy ⇒ vẫn là khoá hiện tại của dòng
    them(db, "A00009", 1, loai="renewal", luc=dt.datetime(2026, 12, 14, 10, 0))
    d = goi_api(db, status="moi")
    assert d["newToday"] == len(d["rows"]) == 1
    assert d["rows"][0]["made"] == [{"code": "A00009", "at": "10:00", "by": "Người giả", "renewal": True}]


def test_doi_ngay_dang_xem(db):
    them(db, "A00001", 1, luc=dt.datetime(2026, 12, 13, 20, 0), rd=QUA)
    them(db, "A00002", 2)
    assert ma(goi_api(db, status="moi", ngay=QUA)) == ["A00001"]
    assert ma(goi_api(db, status="moi", ngay=NAY)) == ["A00002"]
    d = goi_api(db, status="moi", ngay=dt.date(2026, 12, 15))
    assert (d["newToday"], d["rows"]) == (0, [])


def test_bon_vai_cung_danh_sach_cung_so(db):
    them(db, "A00001", 1, ai="Sales giả · Sales")
    them(db, "A00002", 2, ai="Giáo viên giả · NS02")
    d = [goi_api(db, role=v, status="moi") for v in ("cskh", "gv", "ql", "sales")]
    assert d[0]["newToday"] == 2 and all(x == d[0] for x in d)


def test_dung_chung_o_tim_loc_goi_va_loc_khac_khong_doi(db):
    them(db, "A00001", 1)
    them(db, "A00002", 2, goi="12W")
    them(db, "A00003", 3, via="sheet", rd=QUA)
    assert ma(goi_api(db, status="moi", goi="12W")) == ["A00002"]
    assert ma(goi_api(db, status="moi", q="hv1@")) == ["A00001"]
    assert goi_api(db, status="moi", course="Khoá khác")["rows"] == []
    d = goi_api(db)
    assert (d["total"], d["matched"], d["newToday"]) == (3, 3, 2) and all(p["made"] is None for p in d["rows"])
