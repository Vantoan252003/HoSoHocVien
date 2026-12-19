"""19/12 thầy (câu 28), BÍ THƯ chốt: địa chỉ giao hàng + ghi chú đơn 4 loại đi từ Tạo hồ sơ lên web Sales; Sales, QL sửa; xoá mềm.

Tên, Gmail, mã khoá đều là giả; SQLite trong bộ nhớ (không đụng MySQL). Chạy: .venv/bin/python -m pytest tests/test_don_ghi_chu.py
"""
import datetime as dt
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core import models as CM
from app.core.db import Base
from app.ho_so import deps, don, nap_sheet, write
from app.ho_so.engine import World
from app.ho_so.rules import d2n, iso

NOW = dt.datetime(2026, 12, 19, 8, 0)
T = d2n(NOW.date())
SALES = SimpleNamespace(id="NS16", name="Sales giả", label="Sales giả · Sales", role="sales")
QL = SimpleNamespace(id="NS99", name="QL giả", label="QL giả · Quản lý", role="ql")
CSKH = SimpleNamespace(id="NS20", name="CSKH giả", label="CSKH giả · CSKH", role="cskh")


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


def form(**kw):
    return {"regType": "first", "fb": "Khách giả", "gmail": "moi@example.com", "goi": "20W", "rd": iso(T), "sd": None, **kw}


def tao(db, rev=1, **kw):
    return write.create(write.NewIn(**form(**kw)), db, SALES, World(db, rev), T)


def ds(db, **kw):
    return don.ds_don(q=kw.get("q", ""), loai=kw.get("loai", ""), ma=kw.get("ma", ""), db=db, _me=SALES)["ds"]


def test_tao_ho_so_kem_dia_chi_va_ghi_chu(db):
    r = tao(db, diaChi="12 Đường Giả, Phường Giả", khuVuc="HCM",
            ghiChu=[{"loai": "van-don", "noiDung": "giao sau 17h"}, {"loai": "thanh-toan", "noiDung": "cọc 500.000đ"}, {"loai": "khac", "noiDung": "  "}])
    d = ds(db)
    assert len(d) == 1 and d[0]["code"] == r["code"]
    assert d[0]["diaChi"] == "12 Đường Giả, Phường Giả" and d[0]["khuVuc"] == "HCM" and d[0]["diaChiBy"] == SALES.label
    assert [(g["loai"], g["noiDung"], g["by"]) for g in d[0]["ghiChu"]] == [("van-don", "giao sau 17h", SALES.label), ("thanh-toan", "cọc 500.000đ", SALES.label)]


def test_tro_ly_cu_gui_chuoi_thi_vao_loai_khac(db):
    tao(db, ghiChu="gọi trước khi giao")
    assert [(g["loai"], g["noiDung"]) for g in ds(db)[0]["ghiChu"]] == [("khac", "gọi trước khi giao")]


def test_khong_gui_gi_thi_khong_ghi_dong_nao(db):
    tao(db)
    d = ds(db)[0]
    assert d["diaChi"] == "" and d["ghiChu"] == [] and db.scalar(select(don.DonDiaChi)) is None


def test_ghi_chu_sai_dang_bao_loi_truoc_khi_tao(db):
    k = write.check_new(write.NewIn(**form(ghiChu=[{"loai": "giao-hang", "noiDung": "x"}])), db, SALES, World(db, 1), T)
    assert "ghiChu" in k["errors"]
    with pytest.raises(HTTPException) as e:
        tao(db, ghiChu=[{"loai": "khac", "noiDung": "x" * 301}])
    assert e.value.status_code == 422
    with pytest.raises(HTTPException):
        tao(db, diaChi="x" * 401)
    assert ds(db) == []  # không tạo hồ sơ nào


def test_sua_xoa_mem_khoi_phuc(db):
    r = tao(db, ghiChu=[{"loai": "van-don", "noiDung": "giao sau 17h"}])
    eid = ds(db)[0]["id"]
    don.sua_dia_chi(eid, don.DiaChiIn(diaChi="Số 1 Đường Giả", khuVuc="HN"), db, QL, T)
    gid = don.them_ghi_chu(eid, don.GhiChuIn(loai="don-hoc", noiDung="mua thêm sách"), db, SALES, T)["id"]
    g0 = ds(db)[0]["ghiChu"][0]["id"]
    assert don.sua_ghi_chu(g0, don.GhiChuIn(loai="van-don", noiDung="giao sau 18h"), db, QL, T)["changed"]
    don.xoa_ghi_chu(gid, don.XoaIn(), db, SALES, T)
    d = ds(db)[0]
    assert d["diaChi"] == "Số 1 Đường Giả" and d["diaChiBy"] == QL.label
    sua, xoa = d["ghiChu"]
    assert sua["noiDung"] == "giao sau 18h" and sua["suaBy"] == QL.label and sua["by"] == SALES.label
    assert xoa["xoaBy"] == SALES.label and xoa["xoaAt"]  # xoá mềm: còn dòng, có người và giờ
    assert ds(db, loai="don-hoc") == []  # lọc theo loại không tính ghi chú đã xoá
    with pytest.raises(HTTPException):
        don.sua_ghi_chu(gid, don.GhiChuIn(loai="khac", noiDung="y"), db, SALES, T)
    don.xoa_ghi_chu(gid, don.XoaIn(hoanTac=True), db, SALES, T)
    assert ds(db, loai="don-hoc")[0]["code"] == r["code"]
    nk = [a.detail for a in db.scalars(select(CM.AuditLog).where(CM.AuditLog.action == "don"))]
    assert len(nk) == 5 and nk[-1].startswith("khôi phục ghi chú đơn")


def test_loc_va_tim(db):
    a = tao(db, ghiChu=[{"loai": "thanh-toan", "noiDung": "trả nốt 200.000đ"}])
    tao(db, 2, gmail="hai@example.com", fb="Người Khác", ghiChu=[{"loai": "van-don", "noiDung": "người nhận là mẹ"}])
    assert [x["code"] for x in ds(db, loai="thanh-toan")] == [a["code"]]
    assert [x["fb"] for x in ds(db, q="Người Khác")] == ["Người Khác"]
    assert [x["code"] for x in ds(db, ma=a["code"])] == [a["code"]]
    with pytest.raises(HTTPException):
        ds(db, loai="la")


def test_chi_sales_va_quan_ly(db):
    dep = deps.require("sales")
    assert dep(me=SALES) is SALES and dep(me=QL) is QL
    with pytest.raises(HTTPException) as e:
        dep(me=CSKH)
    assert e.value.status_code == 403


# ------------------------------------------------------------------ Uỷ ban lượt 31 (VƯỚNG 1, 2)
def test_sai_dang_bao_tieng_viet(db):
    for kw in ({"ghiChu": {"loai": "khac"}}, {"ghiChu": 5}, {"diaChi": 12}, {"khuVuc": ["x"]}):
        k = write.check_new(write.NewIn(**form(**kw)), db, SALES, World(db, 1), T)
        assert set(k["errors"]) & {"ghiChu", "diaChi"}, kw
        with pytest.raises(HTTPException) as e:
            tao(db, **kw)
        assert e.value.status_code == 422 and "sai dạng" in str(e.value.detail) or "phải là chữ" in str(e.value.detail), e.value.detail
    assert ds(db) == []
    r = tao(db)
    eid = db.scalar(select(write.M.Enrollment.id).where(write.M.Enrollment.code == r["code"]))
    for body in ({"loai": "khac", "noiDung": ""}, {"loai": "la", "noiDung": "x"}, {"loai": "khac", "noiDung": 5}, {"loai": None, "noiDung": "x"}):
        with pytest.raises(HTTPException) as e:
            don.them_ghi_chu(eid, don.GhiChuIn(**body), db, SALES, T)
        assert e.value.status_code == 422
    with pytest.raises(HTTPException):
        don.sua_dia_chi(eid, don.DiaChiIn(diaChi=7, khuVuc=""), db, SALES, T)


def test_tim_sdt_chuan_hoa(db):
    tao(db, phone="0900000000")
    assert len(ds(db, q="0900 000 000")) == 1 and len(ds(db, q="+84900000000")) == 1 and len(ds(db, q="0900.000.000")) == 1
    assert ds(db, q="0911111111") == []


def test_lenh_sai_dang_bao_tieng_viet_qua_may_chu(db):
    """Uỷ ban 31b (ĐẸP): JSON hỏng, thân lệnh không phải đối tượng, mã không phải số: báo tiếng Việt, không lộ chữ tiếng Anh."""
    from fastapi.testclient import TestClient

    from app.core.db import get_db
    from app.core.deps import Me, current_staff
    from app.main import app
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_staff] = lambda: Me("NS21", "Sales giả", "sales", None)
    try:
        c = TestClient(app)
        r = c.post("/api/don/1/ghi-chu", content="{hỏng", headers={"content-type": "application/json"})
        assert (r.status_code, r.json()["detail"]) == (422, "Dữ liệu gửi lên hỏng, không đọc được.")
        r = c.post("/api/don/1/ghi-chu", json=["không", "phải", "đối tượng"])
        assert (r.status_code, r.json()["detail"]) == (422, "Lệnh gửi lên sai dạng.")
        r = c.patch("/api/don/ghi-chu/abc", json={"loai": "khac", "noiDung": "x"})
        assert r.json()["detail"] == "Mã ghi chú phải là số."
        r = c.put("/api/don/abc/dia-chi", json={"diaChi": "x"})
        assert r.json()["detail"] == "Mã đơn phải là số."
        # ĐẸP Uỷ ban 19/12: thân {} (hay thiếu một trường) không còn xoá trắng địa chỉ
        for body in ({}, {"diaChi": "x"}, {"khuVuc": "HN"}):
            r = c.put("/api/don/1/dia-chi", json=body)
            assert (r.status_code, r.json()["detail"]) == (422, "Dữ liệu gửi lên sai dạng."), body
        r = c.post("/api/don/ghi-chu/1/xoa", json="chuỗi")
        assert r.json()["detail"] == "Lệnh gửi lên sai dạng."
        # Đường khác giữ dạng cũ (danh sách lỗi)
        assert isinstance(c.post("/api/enrollments/check", json=[1]).json()["detail"], list)
    finally:
        app.dependency_overrides.clear()
