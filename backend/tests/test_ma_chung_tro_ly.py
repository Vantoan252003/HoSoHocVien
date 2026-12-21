"""14/12 thầy "Dùng chung mã": khung Trợ lý kiểm mã 6 số qua web Hồ sơ. Dữ liệu giả, SQLite trong bộ nhớ (không đụng MySQL)."""
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core import auth, ma_thu, security
from app.core import models as M
from app.core.db import Base, get_db

KHOA, H = "k" * 64, {"x-tro-ly-khoa": "k" * 64}


@pytest.fixture()
def may(monkeypatch):
    st = SimpleNamespace(login_max_fail=5, login_lock_minutes=15, session_hours=12, secret_key="khoa-gia", hien_ma_thu=False)
    for mod in (auth, security, ma_thu):
        monkeypatch.setattr(mod, "get_settings", lambda: st)
    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: KHOA)
    monkeypatch.setattr(auth, "_client", lambda req: "127.0.0.1")
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    db = sessionmaker(bind=eng, expire_on_commit=False)()
    for i, (ma, vai, tl, lam) in enumerate([("481516", "gv", None, True), ("234278", "sales", "sales", True), ("907315", "cskh", None, False), ("618033", None, None, True)], 1):
        db.add(M.Staff(id=f"NS0{i}", name=f"Người giả {i}", role=vai, shift_role="gv" if vai is None else None, assistant_role=tl, active=lam,
                       login_code_hash=security.hash_code(ma)))
    db.commit()
    app = FastAPI()
    app.include_router(auth.router)
    app.dependency_overrides[get_db] = lambda: db
    yield TestClient(app), db
    db.close()


def hoi(c, ma, h=H):
    return c.post("/api/auth/tro-ly/ma", json={"code": ma}, headers=h)


def test_dung_ma_thi_biet_nguoi_va_vai_khong_cap_phien_app(may):
    c, db = may
    r = hoi(c, "481516")
    assert r.status_code == 200 and (r.json()["id"], r.json()["vai"]) == ("NS01", "gv") and len(r.json()["dau"]) == 32
    assert hoi(c, "234278").json()["vai"] == "sales"
    assert not db.scalars(select(M.AuthSession)).all()
    nk = db.scalars(select(M.AuditLog)).all()
    assert len(nk) == 2 and all("481516" not in x.detail and "234278" not in x.detail for x in nk)


@pytest.mark.parametrize("h", [{}, {"x-tro-ly-khoa": "sai"}])
def test_khong_co_khoa_chung_thi_403(may, h):
    c, _ = may
    assert hoi(c, "481516", h).status_code == 403
    assert c.get("/api/auth/tro-ly/nhan-su", headers=h).status_code == 403


def test_nghi_lam_hoac_khong_co_vai_thi_khong_vao(may):
    c, _ = may
    assert hoi(c, "907315").status_code == 401  # đã nghỉ
    assert hoi(c, "618033").status_code == 403  # chưa được mở Trợ lý
    assert [x["id"] for x in c.get("/api/auth/tro-ly/nhan-su", headers=H).json()["ds"]] == ["NS01", "NS02"]


def test_sai_5_lan_thi_khoa_rieng_tro_ly_web_van_vao_duoc(may):
    c, _ = may
    assert [hoi(c, "111222").status_code for _ in range(5)] == [401] * 4 + [423]
    assert hoi(c, "481516").status_code == 423
    r = c.post("/api/auth/login", json={"code": "481516"})
    assert r.status_code == 200 and r.json()["user"]["id"] == "NS01"


def test_cap_ma_moi_thi_dau_doi_va_danh_sach_khong_lo_ban_bam(may):
    c, db = may
    cu = hoi(c, "481516").json()["dau"]
    p = db.get(M.Staff, "NS01")
    p.login_code_hash = security.hash_code("735291")
    db.commit()
    r = c.get("/api/auth/tro-ly/nhan-su", headers=H)
    moi = next(x for x in r.json()["ds"] if x["id"] == "NS01")["dau"]
    assert moi != cu and p.login_code_hash not in r.text and hoi(c, "735291").json()["dau"] == moi
