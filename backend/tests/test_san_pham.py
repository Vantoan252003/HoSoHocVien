"""14/12: Sản phẩm & giá do quản lý sửa trên web, không viết cứng. Dữ liệu giả, SQLite trong bộ nhớ (không đụng MySQL)."""
import datetime as dt
import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, delete, select
from sqlalchemy.orm import sessionmaker

import app.models_all  # noqa: F401
from app.core.db import Base
from app.core.models import AuditLog
from app.ho_so import san_pham as S
from app.ho_so.deps import require_ql
from app.ho_so.rules import PACKAGES, d2n

T = d2n(dt.date(2026, 12, 14))
QL = SimpleNamespace(id="NS01", label="Quản lý giả · NS01", role="ql")


BAN_DAU = {"goi": {"20W": 3000, "12W": 2000, "8W": 1000, "99W": 1}, "sach": ["Sách Một", "Sách Hai"]}  # giá giả


@pytest.fixture()
def f_gia(tmp_path):
    f = tmp_path / "gia-ban-dau.json"
    f.write_text(json.dumps(BAN_DAU), encoding="utf-8")
    return f


@pytest.fixture()
def db(f_gia):
    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    S.nap_ban_dau(s, f_gia)
    yield s
    s.close()


def luu(db, **kw):
    return S.luu(S.SanPhamIn(**kw), db, QL, T)


def ma(db, ten):
    return db.scalar(select(S.Product).where(S.Product.name == ten)).id


def ban(db):
    return S.dang_ban(db, QL)


def test_gia_ban_dau_chi_nap_mot_lan(db, f_gia):
    assert ban(db)["goi"][:3] == [{"ma": "20W", "gia": 3000}, {"ma": "12W", "gia": 2000}, {"ma": "8W", "gia": 1000}]
    assert list(PACKAGES) == [g["ma"] for g in ban(db)["goi"]]
    assert ban(db)["sach"] == [{"ten": "Sách Một", "gia": None}, {"ten": "Sách Hai", "gia": None}]
    luu(db, id=ma(db, "20W"), kind="goi", price=3500)
    S.nap_ban_dau(db, f_gia)  # bật lại máy
    assert ban(db)["goi"][0] == {"ma": "20W", "gia": 3500} and len(S.tat_ca(db)) == 5 + len(PACKAGES)
    db.execute(delete(S.Product))  # xoá hết bảng cũng không nạp lại giá
    S.nap_ban_dau(db, f_gia)
    assert [g["gia"] for g in ban(db)["goi"]] == [None] * len(PACKAGES) and ban(db)["sach"] == []


def test_bang_da_co_san_ma_nhat_ky_trong_thi_khong_nap_lai(db, f_gia):
    """14/12: bản chạy thật lúc 12:06 đã nạp bảng nhưng không ghi nhật ký ⇒ bật bản mới không được đè giá, không thêm trùng sách."""
    db.get(S.Product, ma(db, "20W")).price = 3700
    db.execute(delete(AuditLog))
    db.commit()
    truoc = ban(db)
    for _ in range(2):  # bật lại hai lần
        S.nap_ban_dau(db, f_gia)
        assert ban(db) == truoc and len(S.tat_ca(db)) == 5 + len(PACKAGES)
    assert [x["text"] for x in S.xem(db, QL)["history"]] == ["Bảng giá đã có sẵn, không nạp lại giá ban đầu"]
    db.execute(delete(S.Product))  # sau đó xoá hết cũng không nạp lại
    S.nap_ban_dau(db, f_gia)
    assert [g["gia"] for g in ban(db)["goi"]] == [None] * len(PACKAGES) and ban(db)["sach"] == []


def test_khong_co_file_gia_thi_goi_chua_co_gia(tmp_path):
    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    s = sessionmaker(bind=eng, autoflush=False)()
    S.nap_ban_dau(s, tmp_path / "khong-co.json")
    assert [g["gia"] for g in ban(s)["goi"]] == [None] * len(PACKAGES)
    assert [x["text"][:15] for x in S.xem(s, QL)["history"]] == ["Tạo sẵn các món"]  # 15/12: chỉ có dòng tạo món, không nạp giá
    s.close()


def test_goi_moi_trong_luat_goi_co_dong_chua_gia(db, f_gia, monkeypatch):
    monkeypatch.setitem(PACKAGES, "TH24", {"days": 168, "bonus": 0, "res": False, "weeks": 24, "name": "giả"})
    S.nap_ban_dau(db, f_gia)
    assert ban(db)["goi"][-1]["gia"] is None and len(ban(db)["goi"]) == len(PACKAGES)


def test_them_sach_combo_va_doi_ten_sach_thi_combo_theo(db):
    luu(db, kind="sach", name="  Sách   giả ", price=900)
    i = ma(db, "Sách giả")
    luu(db, kind="combo", name="Combo giả", package="20W", price=2500, books=[i, i], bookPrice=500)
    luu(db, id=i, kind="sach", name="Sách giả 2", price=900)
    assert ban(db)["combo"] == [{"ten": "Combo giả", "goi": "20W", "tenGoi": None, "hocPhi": 2500, "tienSach": 500, "sach": ["Sách giả 2"]}]


def test_combo_chon_theo_goi_dang_ban(db):
    """19/12 BÍ THƯ: combo Sửa bài phải chọn 20W, web báo "20W đã ngừng bán" dù Sửa bài vẫn bán. Gói của combo nay theo gói đang bán."""
    from app.ho_so.luat_goi import LUAT
    sua_bai = LUAT["sap_mo"]["SUA_BAI"]["ten"]
    luu(db, id=ma(db, sua_bai), kind="mon", name=sua_bai, package="20W", price=2800)
    luu(db, id=ma(db, "20W"), kind="goi", price=3000, active=False)  # 20W nghỉ hưu, chỉ còn bán qua Sửa bài
    luu(db, id=ma(db, "12W"), kind="goi", price=2000, active=False)
    i = ma(db, "Sách Một")
    goi_ban = S.xem(db, QL)["goiBan"]
    assert {"ma": "20W", "ten": sua_bai} in goi_ban and "12W" not in [g["ma"] for g in goi_ban]
    luu(db, kind="combo", name="Sửa bài + sách giả", package="20W", price=2800, books=[i], bookPrice=300)
    c = next(x for x in S.xem(db, QL)["items"] if x["kind"] == "combo")
    assert c["warning"] == ""
    assert ban(db)["combo"] == [{"ten": "Sửa bài + sách giả", "goi": "20W", "tenGoi": sua_bai, "hocPhi": 2800, "tienSach": 300, "sach": ["Sách Một"]}]
    nk = db.scalars(select(AuditLog).where(AuditLog.detail.like("Combo Sửa bài + sách giả%"))).one()
    assert f"{sua_bai} (20W)" in nk.detail
    with pytest.raises(HTTPException) as e:  # combo mới không chọn được gói đã nghỉ hưu
        luu(db, kind="combo", name="Combo cũ", package="12W", price=1)
    assert "không còn bán" in e.value.detail
    # Món Sửa bài cũng ngừng bán thì combo theo 20W báo cho Quản lý và Sales không thấy
    luu(db, id=ma(db, sua_bai), kind="mon", name=sua_bai, package="20W", price=2800, active=False)
    c = next(x for x in S.xem(db, QL)["items"] if x["kind"] == "combo")
    assert "20W đã ngừng bán" in c["warning"] and ban(db)["combo"] == []
    # Combo đã lưu giữ nguyên gói cũ thì vẫn sửa giá được
    cid = c["id"]
    assert luu(db, id=cid, kind="combo", name="Sửa bài + sách giả", package="20W", price=2900, books=[i], bookPrice=300)["changed"]


def test_ngung_ban_mon_trong_combo_thi_an_combo_va_bao_quan_ly(db):
    i = ma(db, "Sách Một")
    luu(db, kind="combo", name="Combo giả", package="12W", price=1, books=[i])
    luu(db, id=i, kind="sach", name="Sách Một", active=False)
    assert ban(db)["combo"] == [] and "Sách Một" not in [x["ten"] for x in ban(db)["sach"]]
    c = next(x for x in S.xem(db, QL)["items"] if x["kind"] == "combo")
    assert "Sách Một đã ngừng bán" in c["warning"]


def test_nhat_ky_ghi_gia_cu_gia_moi_va_khong_doi_thi_khong_ghi(db):
    i = ma(db, "8W")
    luu(db, id=i, kind="goi", price=1800)
    assert luu(db, id=i, kind="goi", price=1800)["changed"] is False
    nk = list(db.scalars(select(AuditLog).where(AuditLog.action == "san-pham", AuditLog.actor != "máy")))  # bỏ dòng máy nạp giá, tạo món
    assert [(x.actor, x.detail) for x in nk] == [(QL.label, "Gói 8W: giá 1.000đ → 1.800đ")]
    assert S.xem(db, QL)["history"][0]["by"] == QL.label


@pytest.mark.parametrize("kw, cau", [
    (dict(kind="goi", name="99W", price=1), "luật gói"),
    (dict(kind="sach", name=" "), "Chưa có tên"),
    (dict(kind="sach", name="sách một"), "Đã có"),
    (dict(kind="sach", name="A + B"), "dấu +"),
    (dict(kind="sach", name="A", price=-1), "Giá chưa đúng"),
    (dict(kind="combo", name="C", package="99W", price=1), "Chưa chọn gói"),
    (dict(kind="combo", name="C", package="20W"), "học phí"),
    (dict(kind="combo", name="C", package="20W", price=1, books=[999]), "không còn trong danh mục"),
    (dict(kind="combo", name="C", package="20W", price=1, bookPrice=5), "phải chọn sách"),
])
def test_chan_nhap_sai(db, kw, cau):
    with pytest.raises(HTTPException) as e:
        luu(db, **kw)
    assert cau in e.value.detail
    assert {x.actor for x in db.scalars(select(AuditLog))} == {"máy"}  # chỉ có dòng máy nạp giá ban đầu, tạo món


def test_chi_quan_ly_duoc_sua():
    with pytest.raises(HTTPException) as e:
        require_ql(SimpleNamespace(role="sales"))
    assert e.value.status_code == 403
