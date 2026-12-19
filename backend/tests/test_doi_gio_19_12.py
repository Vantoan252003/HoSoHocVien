"""19/12 thầy: GV không xin đổi giờ đã qua, Quản lý sửa được mọi giờ (bắt buộc lý do).
Đặc tả luat-doi-gio-19-12 (VKSND): mục 4.1.1, 4.2.2, 4.4 (không đè yêu cầu vào ca sớm). Phần đếm lượt chờ thầy chốt câu Q1–Q6.
Tên giả, SQLite trong bộ nhớ."""
import datetime as dt

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core import models as CM
from app.core.db import Base, get_db
from app.core.deps import Me, current_staff, today
from app.core.ngay import d2n
from app.dang_ky_ca import api
from app.dang_ky_ca import models as M
from app.dang_ky_ca.luat import SLOTS, da_qua, gio_bat_dau, key

W = dt.date(2026, 12, 14)  # T2
GV = Me("NS01", "GV giả NS01", None, "gv")
QL = Me("NS09", "QL giả", None, "ql")


def o(thu, h):
    return key(thu, next(i for i, x in enumerate(SLOTS) if x["h"] == h))


@pytest.fixture()
def may(monkeypatch):
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    db = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)()
    db.add(CM.Staff(id="NS01", name=GV.name, role="gv", shift_role="gv", login_code_hash="x", active=True))
    db.add(CM.Staff(id="NS09", name=QL.name, role="ql", shift_role="ql", login_code_hash="y", active=True))
    db.add(M.CaWeek(start=W, locked_at=dt.datetime(2026, 12, 13, 21), locked_by="QL giả · NS09"))
    s = [o(2, h) for h in (8, 9, 10)] + [o(3, 0)]
    db.add(M.CaReg(week=W, staff_id="NS01", sel=s, sel_gui=s, status="gui", rieng={str(o(2, 9)): 1.5}, tang=[o(2, 10)]))
    db.commit()
    app = FastAPI()
    app.include_router(api.router)
    ai = {"me": GV}
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_staff] = lambda: ai["me"]
    app.dependency_overrides[today] = lambda: d2n(dt.date(2026, 12, 16))
    luc = {"t": dt.datetime(2026, 12, 16, 9, 20)}  # T4 09:20
    monkeypatch.setattr(api, "bay_gio", lambda: luc["t"])
    yield TestClient(app), db, ai, luc
    db.close()


def test_gio_bat_dau_ca_khuya_sang_ngay_sau():
    assert gio_bat_dau(W, o(3, 0)) == dt.datetime(2026, 12, 18, 0)  # 0–1h đêm T5 = rạng sáng T6
    assert gio_bat_dau(W, o(6, 23)) == dt.datetime(2026, 12, 20, 23)
    assert gio_bat_dau(W, o(6, 2)) == dt.datetime(2026, 12, 21, 2)  # 2–3h đêm CN rơi vào T2 tuần sau
    assert da_qua(W, o(2, 8), dt.datetime(2026, 12, 16, 9, 0))
    assert not da_qua(W, o(2, 9), dt.datetime(2026, 12, 16, 9, 20))  # ô đang chạy dở: chờ thầy (Q8)
    assert not da_qua(W, o(6, 2), dt.datetime(2026, 12, 21, 1, 59))


def test_gv_khong_xin_doi_gio_da_qua(may):
    c, db, _, _ = may
    r = c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "bo": [o(2, 8)]})
    assert r.status_code == 409 and "đã qua" in r.json()["detail"]
    r = c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "them": [o(1, 20)]})  # T3 đã qua
    assert r.status_code == 409
    assert db.get(M.CaReg, (W, "NS01")).yc is None
    r = c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "bo": [o(3, 0)], "them": [o(4, 20)]})
    assert r.status_code == 200 and db.get(M.CaReg, (W, "NS01")).yc["bo"] == [o(3, 0)]


def test_xin_doi_khong_de_yeu_cau_vao_ca_som(may):
    c, db, _, _ = may
    r = db.get(M.CaReg, (W, "NS01"))
    r.yc = {"them": [o(4, 19)], "bo": [], "ly": "Vào ca sớm", "at": "2026-12-16T07:10", "nguon": "tro-ly"}
    db.commit()
    x = c.post("/api/ca/xin-doi", json={"tuan": W.isoformat(), "them": [o(4, 20)]})
    assert x.status_code == 409 and "vào ca sớm" in x.json()["detail"]
    assert db.get(M.CaReg, (W, "NS01")).yc["nguon"] == "tro-ly"


def test_ql_sua_gio_da_qua_bat_buoc_ly_do(may):
    c, db, ai, _ = may
    ai["me"] = QL
    base = {"tuan": W.isoformat(), "sid": "NS01", "bo": [o(2, 8)]}
    assert c.post("/api/ca/ql-sua", json=base).status_code == 422
    ai["me"] = GV
    assert c.post("/api/ca/ql-sua", json={**base, "ly": "Mất điện"}).status_code == 403
    ai["me"] = QL
    x = c.post("/api/ca/ql-sua", json={**base, "ly": "Mất điện giữa ca"})
    assert x.status_code == 200
    r = db.get(M.CaReg, (W, "NS01"))
    assert o(2, 8) not in r.sel and r.yc is None
    ch = db.query(M.CaChange).one()
    assert ch.txt.startswith("QL giả bỏ T4 16/12 · 8–9h") and "Mất điện giữa ca" in ch.txt
    # thêm giờ đã qua, hệ số x1.0
    x = c.post("/api/ca/ql-sua", json={"tuan": W.isoformat(), "sid": "NS01", "them": [o(1, 20), o(1, 21)], "hs": "1", "ly": "Làm bù có báo"})
    assert x.status_code == 200
    r = db.get(M.CaReg, (W, "NS01"))
    assert {o(1, 20), o(1, 21)} <= set(r.sel) and r.rieng[str(o(1, 20))] == 1.0 and o(1, 20) not in r.tang
    assert c.post("/api/ca/ql-sua", json={"tuan": W.isoformat(), "sid": "NS01", "them": [o(4, 20), o(5, 20)], "ly": "abc"}).status_code == 400


def test_ql_hoan_tac_tra_dung_he_so_va_tang_ca(may):
    c, db, ai, luc = may
    ai["me"] = QL
    k = o(2, 10)  # giờ tăng ca
    assert c.post("/api/ca/ql-sua", json={"tuan": W.isoformat(), "sid": "NS01", "bo": [k], "ly": "Nhầm"}).status_code == 200
    db.query(M.CaChange).one().at = luc["t"]
    db.commit()
    luc["t"] += dt.timedelta(seconds=8)
    x = c.post("/api/ca/ql-sua", json={"tuan": W.isoformat(), "sid": "NS01", "them": [k], "tang": True, "hoanTac": True})
    assert x.status_code == 200
    r = db.get(M.CaReg, (W, "NS01"))
    assert k in r.sel and k in r.tang
    assert db.query(M.CaChange).order_by(M.CaChange.id.desc()).first().txt.startswith("QL giả hoàn tác: thêm")
    # quá giờ, hoặc lần trước không phải bỏ giờ: không cho Hoàn tác (không có lý do)
    luc["t"] += dt.timedelta(minutes=5)
    x = c.post("/api/ca/ql-sua", json={"tuan": W.isoformat(), "sid": "NS01", "them": [o(4, 8)], "hoanTac": True})
    assert x.status_code == 409


def test_ql_sua_can_lich_da_chot(may):
    c, db, ai, _ = may
    ai["me"] = QL
    db.query(M.CaWeek).delete()
    db.commit()
    x = c.post("/api/ca/ql-sua", json={"tuan": W.isoformat(), "sid": "NS01", "bo": [o(2, 8)], "ly": "Mất điện"})
    assert x.status_code == 409


def test_tang_ca_gio_da_qua_bat_buoc_ly_do(may):
    """BÍ THƯ 19/12 (vá lượt 29): Tăng ca vào giờ đã qua phải có lý do như Sửa lịch; giờ chưa tới giữ như cũ."""
    c, db, ai, _ = may
    ai["me"] = QL
    qua = {"tuan": W.isoformat(), "sid": "NS01", "k": o(1, 20), "len": 1}
    x = c.post("/api/ca/tang-ca", json=qua)
    assert x.status_code == 422 and "lý do" in x.json()["detail"]
    assert c.post("/api/ca/tang-ca", json={**qua, "ly": "ab"}).status_code == 422
    # khối 2 giờ vắt qua lúc này (9h đã qua, 10h chưa tới, đang 09:20 T4): tính là có giờ đã qua
    assert c.post("/api/ca/tang-ca", json={"tuan": W.isoformat(), "sid": "NS01", "k": o(2, 8), "len": 3}).status_code == 422
    assert c.post("/api/ca/tang-ca", json={**qua, "ly": "Thiếu người, đã báo nhóm"}).json()["moi"] == 1
    r = db.get(M.CaReg, (W, "NS01"))
    assert o(1, 20) in r.sel and o(1, 20) in r.tang
    # giờ chưa tới: không cần lý do
    assert c.post("/api/ca/tang-ca", json={"tuan": W.isoformat(), "sid": "NS01", "k": o(5, 20), "len": 1}).json()["moi"] == 1
    nk = [a.detail for a in db.query(CM.AuditLog).order_by(CM.AuditLog.id)]
    assert nk[0].endswith("· lý do: Thiếu người, đã báo nhóm") and "lý do" not in nk[1]


def test_nhat_ky_sua_lich_khong_lap_ten_quan_ly(may):
    c, db, ai, _ = may
    ai["me"] = QL
    assert c.post("/api/ca/ql-sua", json={"tuan": W.isoformat(), "sid": "NS01", "bo": [o(2, 8)], "ly": "Mất điện giữa ca"}).status_code == 200
    a = db.query(CM.AuditLog).one()
    assert a.detail.startswith("Sửa lịch GV giả NS01: bỏ T4 16/12") and "QL giả" not in a.detail
    assert db.query(M.CaChange).one().txt.startswith("QL giả bỏ")  # mục Đã xử lý vẫn ghi tên người sửa
