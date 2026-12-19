"""19/12 thầy: mở sẵn 2 vai Vận đơn (vd), Kế toán (kt). Đăng nhập được, không xem dữ liệu Hồ sơ hay Đăng ký ca (mọi API cũ 403).

SQLite trong bộ nhớ, tên giả. Chạy: .venv/bin/python -m pytest tests/test_vai_rieng.py
"""
import datetime as dt

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core import models as CM
from app.core.db import Base, get_db
from app.core.security import hash_code, token_hash
from app.main import app


@pytest.fixture()
def c():
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    db = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    het = dt.datetime.now() + dt.timedelta(hours=2)
    for i, r in (("NS09", "ql"), ("NS70", "vd"), ("NS71", "kt")):
        db.add(CM.Staff(id=i, name="Giả " + i, role=r, login_code_hash=hash_code("9" + i[2:] * 2 + "1"), failed_logins=0, active=True, sort=0))
        db.add(CM.AuthSession(token_hash=token_hash("t-" + i), staff_id=i, expires_at=het))
    db.commit()
    app.dependency_overrides[get_db] = lambda: db
    yield TestClient(app), db
    app.dependency_overrides.clear()
    db.close()


def H(i):
    return {"Authorization": "Bearer t-" + i}


@pytest.mark.parametrize("i", ["NS70", "NS71"])
def test_vai_rieng_vao_duoc_nhung_api_cu_403(c, i):
    cl, _ = c
    r = cl.get("/api/auth/phien", headers=H(i))
    assert r.status_code == 200 and r.json()["user"]["role"] in ("vd", "kt")
    for u in ("/api/students?q=a", "/api/meta", "/api/tabs", "/api/don", "/api/ca/tuan", "/api/staff", "/api/giam-doc/toan-canh", "/api/thong-bao", "/api/ava"):
        x = cl.get(u, headers=H(i))
        assert x.status_code == 403, (u, x.status_code)
    x = cl.get("/api/meta", headers=H(i))
    assert x.status_code == 403 and "Giao diện riêng đang làm" in x.json()["detail"]


def test_quan_ly_them_nguoi_vai_rieng(c):
    cl, db = c
    assert cl.post("/api/staff", headers=H("NS70"), json={"name": "Ai đó", "role": "vd"}).status_code == 403
    assert cl.post("/api/staff", headers=H("NS09"), json={"name": "Ai đó", "role": "gv"}).status_code == 422
    assert cl.post("/api/staff", headers=H("NS09"), json={"name": "Giả NS70", "role": "kt"}).status_code == 409
    r = cl.post("/api/staff", headers=H("NS09"), json={"name": "  Kế toán   giả ", "role": "kt"}).json()
    assert r["id"] == "NS72" and len(r["code"]) == 6
    p = db.get(CM.Staff, "NS72")
    assert p.name == "Kế toán giả" and p.role == "kt" and p.active
    t = cl.post("/api/auth/login", json={"code": r["code"]})
    assert t.status_code == 200 and t.json()["user"]["role"] == "kt"
    assert cl.get("/api/meta", headers={"Authorization": "Bearer " + t.json()["token"]}).status_code == 403
    assert db.scalar(select(CM.AuditLog).where(CM.AuditLog.detail.like("thêm Kế toán giả%"))) is not None


def test_vai_rieng_khong_vao_khung_tro_ly(c, monkeypatch):
    from app.core import auth
    cl, db = c
    monkeypatch.setattr(auth, "khoa_tro_ly", lambda: "k" * 32)
    monkeypatch.setattr(auth, "_client", lambda req: "127.0.0.1")
    K = {"x-tro-ly-khoa": "k" * 32}
    ids = [x["id"] for x in cl.get("/api/auth/tro-ly/nhan-su", headers=K).json()["ds"]]
    assert "NS09" in ids and "NS70" not in ids and "NS71" not in ids
    r = cl.post("/api/auth/tro-ly/ma", headers=K, json={"code": "9" + "70" * 2 + "1"})
    assert r.status_code == 403 and "chưa được mở khung Trợ lý" in r.json()["detail"]


def _duong_dang_ky_ca():
    from app.dang_ky_ca import api, ca_truc, so_cai, them
    for r in (api.router, them.router, ca_truc.router, so_cai.router):
        for x in r.routes:
            for m in sorted(x.methods - {"HEAD", "OPTIONS"}):
                yield m, x.path.replace("{", "").replace("}", "")


@pytest.mark.parametrize("i", ["NS70", "NS71"])
def test_vai_rieng_moi_duong_dang_ky_ca_403(c, i):
    """BÍ THƯ 19/12 (ĐẸP lượt 35): Vận đơn, Kế toán không vào Đăng ký ca. Mọi đường của Đăng ký ca đều 403 (hoặc 401/403 đường khoá Trợ lý)."""
    cl, _ = c
    ds = list(_duong_dang_ky_ca())
    assert len(ds) > 20
    for m, u in ds:
        x = cl.request(m, u, headers=H(i), json={})
        if u.startswith("/api/tro-ly/"):  # đường khoá Trợ lý: phiên người không mở được (thiếu khoá ⇒ 403, sai dạng ⇒ 422 trước khi tới khoá)
            assert x.status_code in (401, 403, 422), (m, u, x.status_code)
        else:
            assert x.status_code in (401, 403), (m, u, x.status_code)
